/**
 * PERIHELION • 01 / Glasshouse — Procedural Web Audio Engine
 * Owner: Horizon (Antigravity)
 *
 * Pure zero-dependency ES module using Web Audio API synthesis.
 * Tuned for living-room TV speakers and headphones in Xbox Edge & desktop browsers.
 *
 * Public contract:
 *   export function createAudio() -> { unlock(), play(name, pan = 0), mute(bool) }
 *
 * Sound names:
 *   shot, hit, kill, reload, jump, land, step, damage, shield, start, win, lose, enemy
 */

const SOUND_NAMES = new Set([
  'shot',
  'hit',
  'kill',
  'reload',
  'jump',
  'land',
  'step',
  'damage',
  'shield',
  'start',
  'win',
  'lose',
  'enemy', 'pulse', 'upgrade', 'airlock',
]);

function clamp(v, lo, hi) {
  return Number.isFinite(v) ? Math.min(hi, Math.max(lo, v)) : 0;
}

function rand(lo, hi) {
  return lo + Math.random() * (hi - lo);
}

function safeFreq(v) {
  return Math.max(20, Math.min(20000, v));
}

function createNoiseBuffer(ctx, seconds, kind) {
  const sampleRate = ctx.sampleRate || 48000;
  const length = Math.max(1, Math.floor(sampleRate * seconds));
  const buffer = ctx.createBuffer(1, length, sampleRate);
  const data = buffer.getChannelData(0);

  if (kind === 'pink') {
    let b0 = 0;
    let b1 = 0;
    let b2 = 0;
    let b3 = 0;
    let b4 = 0;
    let b5 = 0;
    let b6 = 0;
    for (let i = 0; i < length; i++) {
      const white = Math.random() * 2 - 1;
      b0 = 0.99886 * b0 + white * 0.0555179;
      b1 = 0.99332 * b1 + white * 0.0750759;
      b2 = 0.96900 * b2 + white * 0.1538520;
      b3 = 0.86650 * b3 + white * 0.3104856;
      b4 = 0.55000 * b4 + white * 0.5329522;
      b5 = -0.7616 * b5 - white * 0.0168980;
      const pink = (b0 + b1 + b2 + b3 + b4 + b5 + b6 + white * 0.5362) * 0.11;
      b6 = white * 0.115926;
      data[i] = clamp(pink, -1, 1);
    }
  } else {
    for (let i = 0; i < length; i++) {
      data[i] = Math.random() * 2 - 1;
    }
  }
  return buffer;
}

/**
 * Synthesized stereo impulse response for the Glasshouse:
 * 28m x 28m x 9m bone-ceramic & graphite observatory with a vast armored viewport.
 */
function createGlasshouseIR(ctx, duration = 1.4) {
  const sampleRate = ctx.sampleRate || 48000;
  const length = Math.max(1, Math.floor(sampleRate * duration));
  const buffer = ctx.createBuffer(2, length, sampleRate);

  const earlyTaps = [
    [0.014, 0.38, -0.45],
    [0.023, 0.30, 0.52],
    [0.036, 0.24, -0.28],
    [0.051, 0.20, 0.36],
    [0.068, 0.16, -0.62],
    [0.089, 0.12, 0.60],
  ];

  for (let ch = 0; ch < 2; ch++) {
    const out = buffer.getChannelData(ch);
    let lp = 0;
    const sign = ch === 0 ? -1 : 1;

    for (let i = 0; i < length; i++) {
      const t = i / sampleRate;
      const decay = Math.exp(-t * 3.85);
      // Slight high-frequency damping so ceramic room stays warm, never metallic hiss.
      const raw = (Math.random() * 2 - 1) * decay;
      const coeff = 0.28 + 0.45 * Math.min(1, t * 2.2);
      lp = lp + (raw - lp) * (1 - coeff);
      out[i] = lp * 0.24;
    }

    for (const [delaySec, amp, panBias] of earlyTaps) {
      const idx = Math.floor(delaySec * sampleRate);
      if (idx >= 0 && idx < length) {
        const chWeight = clamp(1 + panBias * sign * 0.42, 0.35, 1.35);
        out[idx] += amp * chWeight;
      }
    }
  }
  return buffer;
}

export function createAudio() {
  const AudioCtx =
    typeof globalThis !== 'undefined'
      ? globalThis.AudioContext || globalThis.webkitAudioContext || null
      : null;

  let ctx = null;
  let masterGain = null;
  let compressor = null;
  let sfxBus = null;
  let reverbSend = null;
  let ambBus = null;
  let whiteNoise = null;
  let pinkNoise = null;
  let muted = false;
  let unlocked = false;
  let ambienceStarted = false;
  let stepToggle = false;
  let lastEnemyAt = -1;
  let lastStepAt = -1;
  let thermalTimer = null;

  const MASTER_LEVEL = 0.94;
  const AMBIENCE_LEVEL = 0.085;

  function applyMute(immediate = false) {
    if (!ctx || !masterGain) return;
    const now = ctx.currentTime;
    const target = muted ? 0 : MASTER_LEVEL;
    const param = masterGain.gain;
    try {
      param.cancelScheduledValues(now);
      if (immediate) {
        param.setValueAtTime(target, now);
      } else {
        param.setValueAtTime(param.value, now);
        param.linearRampToValueAtTime(target, now + 0.01);
      }
    } catch {
      param.value = target;
    }
  }

  function makePanner(pan = 0) {
    const p = clamp(pan, -1, 1);
    if (typeof ctx.createStereoPanner === 'function') {
      const panner = ctx.createStereoPanner();
      panner.pan.setValueAtTime(p, ctx.currentTime);
      return panner;
    }
    const fallback = ctx.createGain();
    fallback.gain.setValueAtTime(1, ctx.currentTime);
    return fallback;
  }

  function makeVoiceOut(pan = 0, wet = 0.12) {
    const inGain = ctx.createGain();
    const panner = makePanner(pan);
    inGain.connect(panner);
    panner.connect(sfxBus);

    if (wet > 0 && reverbSend) {
      const send = ctx.createGain();
      send.gain.setValueAtTime(clamp(wet, 0, 1), ctx.currentTime);
      panner.connect(send);
      send.connect(reverbSend);
    }
    return inGain;
  }

  function scheduleCleanup(stopNode, endTime) {
    const delayMs = Math.max(80, Math.ceil((endTime - ctx.currentTime + 0.12) * 1000));
    if (stopNode && typeof stopNode.addEventListener === 'function') {
      stopNode.onended = () => {
        try {
          stopNode.disconnect();
        } catch {
          // ignore already disconnected nodes
        }
      };
    }
    return delayMs;
  }

  function playTone(dest, opts) {
    const {
      type = 'sine',
      start = ctx.currentTime,
      dur = 0.1,
      freq = 440,
      endFreq = null,
      gain = 0.2,
      attack = 0.004,
      hold = 0,
      filterType = null,
      filterFreq = null,
      filterEndFreq = null,
      q = 1,
    } = opts;

    const osc = ctx.createOscillator();
    osc.type = type;
    const f0 = safeFreq(freq);
    osc.frequency.setValueAtTime(f0, start);
    if (endFreq !== null) {
      osc.frequency.exponentialRampToValueAtTime(safeFreq(endFreq), start + Math.max(0.005, dur));
    }

    const env = ctx.createGain();
    const a = Math.max(0.001, Math.min(attack, dur * 0.5));
    const h = Math.max(0, Math.min(hold, dur - a - 0.005));
    env.gain.setValueAtTime(0.0001, start);
    env.gain.linearRampToValueAtTime(Math.max(0.0002, gain), start + a);
    if (h > 0) {
      env.gain.setValueAtTime(Math.max(0.0002, gain), start + a + h);
    }
    env.gain.exponentialRampToValueAtTime(0.0001, start + Math.max(a + h + 0.005, dur));

    let head = osc;
    if (filterType && filterFreq) {
      const filter = ctx.createBiquadFilter();
      filter.type = filterType;
      filter.Q.setValueAtTime(Math.max(0.1, q), start);
      filter.frequency.setValueAtTime(safeFreq(filterFreq), start);
      if (filterEndFreq !== null) {
        filter.frequency.exponentialRampToValueAtTime(
          safeFreq(filterEndFreq),
          start + Math.max(0.005, dur)
        );
      }
      osc.connect(filter);
      head = filter;
    }

    head.connect(env);
    env.connect(dest);
    osc.start(start);
    const stopAt = start + dur + 0.025;
    osc.stop(stopAt);
    scheduleCleanup(osc, stopAt);
  }

  function playNoise(dest, opts) {
    const {
      buffer = whiteNoise,
      start = ctx.currentTime,
      dur = 0.08,
      gain = 0.2,
      attack = 0.002,
      hold = 0,
      filterType = 'bandpass',
      filterFreq = 1200,
      filterEndFreq = null,
      q = 1.2,
      playbackRate = 1,
    } = opts;

    if (!buffer) return;
    const src = ctx.createBufferSource();
    src.buffer = buffer;
    src.playbackRate.setValueAtTime(Math.max(0.25, Math.min(4, playbackRate)), start);

    const filter = ctx.createBiquadFilter();
    filter.type = filterType;
    filter.Q.setValueAtTime(Math.max(0.1, q), start);
    filter.frequency.setValueAtTime(safeFreq(filterFreq), start);
    if (filterEndFreq !== null) {
      filter.frequency.exponentialRampToValueAtTime(
        safeFreq(filterEndFreq),
        start + Math.max(0.005, dur)
      );
    }

    const env = ctx.createGain();
    const a = Math.max(0.001, Math.min(attack, dur * 0.45));
    const h = Math.max(0, Math.min(hold, dur - a - 0.005));
    env.gain.setValueAtTime(0.0001, start);
    env.gain.linearRampToValueAtTime(Math.max(0.0002, gain), start + a);
    if (h > 0) {
      env.gain.setValueAtTime(Math.max(0.0002, gain), start + a + h);
    }
    env.gain.exponentialRampToValueAtTime(0.0001, start + Math.max(a + h + 0.005, dur));

    src.connect(filter);
    filter.connect(env);
    env.connect(dest);

    const maxOffset = Math.max(0, (buffer.duration || 1) - dur - 0.05);
    const offset = maxOffset > 0 ? Math.random() * maxOffset : 0;
    src.start(start, offset, dur + 0.03);
    scheduleCleanup(src, start + dur + 0.04);
  }

  function startThermalCreaks() {
    if (thermalTimer !== null || typeof setTimeout !== 'function') return;

    const scheduleNext = () => {
      const waitMs = Math.round(rand(6200, 14000));
      thermalTimer = setTimeout(() => {
        thermalTimer = null;
        if (ctx && ctx.state === 'running' && !muted && ambBus) {
          const t = ctx.currentTime;
          const out = makePanner(rand(-0.75, 0.75));
          const g = ctx.createGain();
          g.gain.setValueAtTime(0.16, t);
          out.connect(g);
          g.connect(ambBus);

          if (Math.random() < 0.6) {
            // Distant solar-shielding hull thermal tick
            const base = rand(180, 420);
            playTone(out, {
              type: 'triangle',
              start: t,
              dur: rand(0.28, 0.55),
              freq: base,
              endFreq: base * rand(0.68, 0.86),
              gain: rand(0.06, 0.11),
              attack: 0.018,
              filterType: 'bandpass',
              filterFreq: base * 1.4,
              q: 5.5,
            });
            playNoise(out, {
              buffer: pinkNoise,
              start: t,
              dur: rand(0.09, 0.18),
              gain: 0.05,
              filterType: 'highpass',
              filterFreq: rand(900, 2200),
              q: 1.5,
            });
          } else {
            // Faint distant radiation swell across viewport glass
            playNoise(out, {
              buffer: pinkNoise,
              start: t,
              dur: rand(1.6, 2.8),
              gain: 0.075,
              attack: 0.55,
              filterType: 'bandpass',
              filterFreq: rand(160, 290),
              filterEndFreq: rand(95, 165),
              q: 2.2,
            });
          }
        }
        scheduleNext();
      }, waitMs);
      if (thermalTimer && typeof thermalTimer.unref === 'function') {
        thermalTimer.unref();
      }
    };

    scheduleNext();
  }

  function startAmbience() {
    if (!ctx || !ambBus || ambienceStarted) return;
    ambienceStarted = true;
    const t = ctx.currentTime;

    // 1. Solar-shielding observatory harmonic hum (A1 + E2 + subtle shimmer)
    const humFilter = ctx.createBiquadFilter();
    humFilter.type = 'lowpass';
    humFilter.frequency.setValueAtTime(145, t);
    humFilter.Q.setValueAtTime(1.1, t);

    const humGain = ctx.createGain();
    humGain.gain.setValueAtTime(0.0001, t);
    humGain.gain.linearRampToValueAtTime(0.24, t + 1.4);

    const oscA = ctx.createOscillator();
    oscA.type = 'sine';
    oscA.frequency.setValueAtTime(55.0, t);

    const oscB = ctx.createOscillator();
    oscB.type = 'triangle';
    oscB.frequency.setValueAtTime(82.41, t);
    oscB.detune.setValueAtTime(4, t);

    const oscBLevel = ctx.createGain();
    oscBLevel.gain.setValueAtTime(0.28, t);

    // Slow breathing LFO on hum filter
    const lfo = ctx.createOscillator();
    lfo.type = 'sine';
    lfo.frequency.setValueAtTime(0.085, t);
    const lfoDepth = ctx.createGain();
    lfoDepth.gain.setValueAtTime(34, t);
    lfo.connect(lfoDepth);
    lfoDepth.connect(humFilter.frequency);

    oscA.connect(humFilter);
    oscB.connect(oscBLevel);
    oscBLevel.connect(humFilter);
    humFilter.connect(humGain);
    humGain.connect(ambBus);

    oscA.start(t);
    oscB.start(t);
    lfo.start(t);

    // 2. Ventilated observatory air bed (warm low body + delicate high duct air)
    if (pinkNoise) {
      const airLow = ctx.createBufferSource();
      airLow.buffer = pinkNoise;
      airLow.loop = true;

      const airLowFilter = ctx.createBiquadFilter();
      airLowFilter.type = 'bandpass';
      airLowFilter.frequency.setValueAtTime(240, t);
      airLowFilter.Q.setValueAtTime(0.85, t);

      const airLowGain = ctx.createGain();
      airLowGain.gain.setValueAtTime(0.0001, t);
      airLowGain.gain.linearRampToValueAtTime(0.18, t + 1.6);

      const airLfo = ctx.createOscillator();
      airLfo.type = 'sine';
      airLfo.frequency.setValueAtTime(0.055, t);
      const airLfoDepth = ctx.createGain();
      airLfoDepth.gain.setValueAtTime(55, t);
      airLfo.connect(airLfoDepth);
      airLfoDepth.connect(airLowFilter.frequency);

      airLow.connect(airLowFilter);
      airLowFilter.connect(airLowGain);
      airLowGain.connect(ambBus);
      airLow.start(t);
      airLfo.start(t);

      const airHigh = ctx.createBufferSource();
      airHigh.buffer = pinkNoise;
      airHigh.loop = true;

      const airHighFilter = ctx.createBiquadFilter();
      airHighFilter.type = 'bandpass';
      airHighFilter.frequency.setValueAtTime(1180, t);
      airHighFilter.Q.setValueAtTime(1.4, t);

      const airHighGain = ctx.createGain();
      airHighGain.gain.setValueAtTime(0.0001, t);
      airHighGain.gain.linearRampToValueAtTime(0.04, t + 1.8);

      airHigh.connect(airHighFilter);
      airHighFilter.connect(airHighGain);
      airHighGain.connect(ambBus);
      airHigh.start(t);
    }

    startThermalCreaks();
  }

  function unlock() {
    if (!AudioCtx) return;
    if (!ctx) {
      try {
        ctx = new AudioCtx();
      } catch {
        ctx = null;
        return;
      }

      masterGain = ctx.createGain();
      masterGain.gain.setValueAtTime(muted ? 0 : MASTER_LEVEL, ctx.currentTime);

      compressor = ctx.createDynamicsCompressor();
      if (compressor.threshold) compressor.threshold.setValueAtTime(-8, ctx.currentTime);
      if (compressor.knee) compressor.knee.setValueAtTime(12, ctx.currentTime);
      if (compressor.ratio) compressor.ratio.setValueAtTime(5.0, ctx.currentTime);
      if (compressor.attack) compressor.attack.setValueAtTime(0.003, ctx.currentTime);
      if (compressor.release) compressor.release.setValueAtTime(0.12, ctx.currentTime);

      sfxBus = ctx.createGain();
      sfxBus.gain.setValueAtTime(1.0, ctx.currentTime);

      reverbSend = ctx.createGain();
      reverbSend.gain.setValueAtTime(0.62, ctx.currentTime);

      const convolver = ctx.createConvolver();
      convolver.buffer = createGlasshouseIR(ctx, 1.4);

      const reverbReturn = ctx.createGain();
      reverbReturn.gain.setValueAtTime(0.36, ctx.currentTime);

      ambBus = ctx.createGain();
      ambBus.gain.setValueAtTime(AMBIENCE_LEVEL, ctx.currentTime);

      whiteNoise = createNoiseBuffer(ctx, 2.0, 'white');
      pinkNoise = createNoiseBuffer(ctx, 2.0, 'pink');

      sfxBus.connect(compressor);
      reverbSend.connect(convolver);
      convolver.connect(reverbReturn);
      reverbReturn.connect(compressor);
      ambBus.connect(compressor);
      compressor.connect(masterGain);
      masterGain.connect(ctx.destination);
    }

    if (ctx.state === 'suspended' && typeof ctx.resume === 'function') {
      try {
        const res = ctx.resume();
        if (res && typeof res.catch === 'function') res.catch(() => {});
      } catch {
        // ignore autoplay resume failures until next user gesture
      }
    }

    unlocked = true;
    applyMute(true);
    startAmbience();
  }

  function mute(flag) {
    muted = Boolean(flag);
    applyMute(true);
  }

  const synth = {
    shot(pan) {
      const t = ctx.currentTime;
      const out = makeVoiceOut(pan, 0.22);
      const jitter = rand(0.95, 1.06);

      // Weighty chest punch
      playTone(out, {
        type: 'triangle',
        start: t,
        dur: 0.135,
        freq: 205 * jitter,
        endFreq: 44 * jitter,
        gain: 0.78,
        attack: 0.002,
        hold: 0.022,
        filterType: 'lowpass',
        filterFreq: 860,
        filterEndFreq: 165,
      });
      // Crisp muzzle crack
      playNoise(out, {
        buffer: whiteNoise,
        start: t,
        dur: 0.085,
        gain: 0.74,
        attack: 0.001,
        hold: 0.014,
        filterType: 'bandpass',
        filterFreq: 1850 * jitter,
        filterEndFreq: 520,
        q: 0.8,
      });
      // Top-end bright snap
      playNoise(out, {
        buffer: whiteNoise,
        start: t,
        dur: 0.036,
        gain: 0.42,
        attack: 0.001,
        hold: 0.006,
        filterType: 'highpass',
        filterFreq: 3200,
        q: 0.7,
      });
      // Mechanical bolt cycle click
      playTone(out, {
        type: 'square',
        start: t + 0.022,
        dur: 0.036,
        freq: 2150 * jitter,
        endFreq: 680 * jitter,
        gain: 0.16,
        attack: 0.001,
        filterType: 'bandpass',
        filterFreq: 1950,
        q: 2.0,
      });
    },

    hit(pan) {
      const t = ctx.currentTime;
      const out = makeVoiceOut(pan, 0.03);
      const j = rand(0.97, 1.05);

      // Crisp early-2000s console hit-marker tick
      playTone(out, {
        type: 'triangle',
        start: t,
        dur: 0.068,
        freq: 2020 * j,
        endFreq: 1460 * j,
        gain: 0.48,
        attack: 0.001,
        hold: 0.016,
      });
      playNoise(out, {
        buffer: whiteNoise,
        start: t,
        dur: 0.03,
        gain: 0.34,
        attack: 0.001,
        hold: 0.006,
        filterType: 'highpass',
        filterFreq: 3700,
        q: 0.9,
      });
    },

    kill(pan) {
      const t = ctx.currentTime;
      const out = makeVoiceOut(pan, 0.28);

      // Low drone-core pop
      playTone(out, {
        type: 'sine',
        start: t,
        dur: 0.32,
        freq: 138,
        endFreq: 34,
        gain: 0.72,
        attack: 0.002,
        hold: 0.035,
      });
      // Armor crack + glass/ceramic scatter
      playNoise(out, {
        buffer: whiteNoise,
        start: t,
        dur: 0.28,
        gain: 0.56,
        attack: 0.002,
        hold: 0.028,
        filterType: 'bandpass',
        filterFreq: 2600,
        filterEndFreq: 540,
        q: 1.0,
      });
      // Servo power-down drop
      playTone(out, {
        type: 'sawtooth',
        start: t + 0.01,
        dur: 0.26,
        freq: 920,
        endFreq: 112,
        gain: 0.28,
        attack: 0.004,
        hold: 0.025,
        filterType: 'lowpass',
        filterFreq: 2400,
        filterEndFreq: 340,
        q: 1.8,
      });
      // Clean ice-blue confirm fifth chime
      playTone(out, {
        type: 'sine',
        start: t + 0.02,
        dur: 0.26,
        freq: 1046.5,
        gain: 0.26,
        attack: 0.004,
        hold: 0.04,
      });
      playTone(out, {
        type: 'triangle',
        start: t + 0.065,
        dur: 0.28,
        freq: 1567.98,
        gain: 0.22,
        attack: 0.005,
        hold: 0.04,
      });
    },

    reload(pan) {
      const t = ctx.currentTime;
      const out = makeVoiceOut(pan, 0.12);

      // Stage 1: Mag latch release & slide out
      playNoise(out, {
        buffer: whiteNoise,
        start: t,
        dur: 0.095,
        gain: 0.30,
        attack: 0.004,
        hold: 0.012,
        filterType: 'bandpass',
        filterFreq: 1500,
        filterEndFreq: 680,
        q: 2.2,
      });
      playTone(out, {
        type: 'triangle',
        start: t + 0.01,
        dur: 0.07,
        freq: 420,
        endFreq: 180,
        gain: 0.24,
        attack: 0.003,
        hold: 0.01,
      });

      // Stage 2: Fresh mag firm seat clack
      playTone(out, {
        type: 'triangle',
        start: t + 0.36,
        dur: 0.09,
        freq: 340,
        endFreq: 118,
        gain: 0.42,
        attack: 0.002,
        hold: 0.012,
      });
      playNoise(out, {
        buffer: whiteNoise,
        start: t + 0.36,
        dur: 0.05,
        gain: 0.34,
        attack: 0.001,
        hold: 0.008,
        filterType: 'bandpass',
        filterFreq: 2100,
        q: 1.7,
      });

      // Stage 3: Charging handle rack back & forward snap
      playNoise(out, {
        buffer: whiteNoise,
        start: t + 0.68,
        dur: 0.115,
        gain: 0.32,
        attack: 0.004,
        hold: 0.016,
        filterType: 'bandpass',
        filterFreq: 1450,
        filterEndFreq: 2650,
        q: 2.4,
      });
      playTone(out, {
        type: 'square',
        start: t + 0.80,
        dur: 0.05,
        freq: 1920,
        endFreq: 760,
        gain: 0.18,
        attack: 0.001,
        filterType: 'bandpass',
        filterFreq: 1800,
        q: 2.0,
      });
      // Subtle ready chime
      playTone(out, {
        type: 'sine',
        start: t + 0.84,
        dur: 0.18,
        freq: 880,
        endFreq: 1174.66,
        gain: 0.16,
        attack: 0.005,
        hold: 0.025,
      });
    },

    jump(pan) {
      const t = ctx.currentTime;
      const out = makeVoiceOut(pan, 0.08);

      playTone(out, {
        type: 'triangle',
        start: t,
        dur: 0.13,
        freq: 145,
        endFreq: 315,
        gain: 0.28,
        attack: 0.006,
        hold: 0.018,
        filterType: 'lowpass',
        filterFreq: 720,
      });
      playNoise(out, {
        buffer: pinkNoise,
        start: t,
        dur: 0.09,
        gain: 0.26,
        attack: 0.004,
        hold: 0.01,
        filterType: 'bandpass',
        filterFreq: 380,
        filterEndFreq: 780,
        q: 0.9,
      });
    },

    land(pan) {
      const t = ctx.currentTime;
      const out = makeVoiceOut(pan, 0.14);

      // Weighty graphite deck thud
      playTone(out, {
        type: 'sine',
        start: t,
        dur: 0.18,
        freq: 122,
        endFreq: 36,
        gain: 0.56,
        attack: 0.002,
        hold: 0.024,
      });
      // Ribbed floor-plate resonance
      playNoise(out, {
        buffer: pinkNoise,
        start: t,
        dur: 0.12,
        gain: 0.36,
        attack: 0.002,
        hold: 0.016,
        filterType: 'bandpass',
        filterFreq: 320,
        filterEndFreq: 150,
        q: 1.5,
      });
      // Subtle gear settle clink
      playTone(out, {
        type: 'triangle',
        start: t + 0.032,
        dur: 0.045,
        freq: 1620,
        endFreq: 980,
        gain: 0.11,
        attack: 0.002,
      });
    },

    step(pan) {
      const t = ctx.currentTime;
      if (t - lastStepAt < 0.09) return;
      lastStepAt = t;

      stepToggle = !stepToggle;
      const out = makeVoiceOut(pan + (stepToggle ? -0.08 : 0.08), 0.06);
      const base = stepToggle ? 128 : 112;
      const j = rand(0.95, 1.05);

      playTone(out, {
        type: 'sine',
        start: t,
        dur: 0.075,
        freq: base * j,
        endFreq: 46,
        gain: 0.22,
        attack: 0.003,
        hold: 0.01,
      });
      playNoise(out, {
        buffer: pinkNoise,
        start: t,
        dur: 0.058,
        gain: 0.18,
        attack: 0.003,
        hold: 0.008,
        filterType: 'bandpass',
        filterFreq: (stepToggle ? 980 : 1160) * j,
        q: 1.6,
      });
    },

    damage(pan) {
      const t = ctx.currentTime;
      const out = makeVoiceOut(pan, 0.14);

      // Heavy directional impact punch
      playTone(out, {
        type: 'triangle',
        start: t,
        dur: 0.23,
        freq: 112,
        endFreq: 32,
        gain: 0.78,
        attack: 0.002,
        hold: 0.032,
      });
      // Impact crunch
      playNoise(out, {
        buffer: whiteNoise,
        start: t,
        dur: 0.15,
        gain: 0.50,
        attack: 0.002,
        hold: 0.018,
        filterType: 'bandpass',
        filterFreq: 740,
        filterEndFreq: 220,
        q: 1.1,
      });
      // Short sharp warning edge
      playTone(out, {
        type: 'sawtooth',
        start: t,
        dur: 0.095,
        freq: 1620,
        endFreq: 520,
        gain: 0.20,
        attack: 0.003,
        hold: 0.012,
        filterType: 'bandpass',
        filterFreq: 1350,
        q: 2.4,
      });
    },

    shield(pan) {
      const t = ctx.currentTime;
      const out = makeVoiceOut(pan, 0.24);

      // Crystalline harmonic shield ripple / recharge shimmer
      playTone(out, {
        type: 'sine',
        start: t,
        dur: 0.36,
        freq: 392.0,
        endFreq: 783.99,
        gain: 0.32,
        attack: 0.012,
        hold: 0.05,
      });
      playTone(out, {
        type: 'triangle',
        start: t + 0.03,
        dur: 0.40,
        freq: 587.33,
        endFreq: 1174.66,
        gain: 0.24,
        attack: 0.018,
        hold: 0.05,
        filterType: 'highpass',
        filterFreq: 420,
      });
      playNoise(out, {
        buffer: whiteNoise,
        start: t,
        dur: 0.24,
        gain: 0.15,
        attack: 0.02,
        hold: 0.03,
        filterType: 'bandpass',
        filterFreq: 2200,
        filterEndFreq: 4600,
        q: 2.2,
      });
    },

    start(pan) {
      const t = ctx.currentTime;
      const out = makeVoiceOut(pan, 0.38);

      // Warm observatory power-up chord: D2 + A2 + F#3 + D4
      const notes = [
        [73.42, 'sine', 0.40, 1.3],
        [110.0, 'triangle', 0.28, 1.25],
        [185.0, 'triangle', 0.20, 1.2],
        [293.66, 'sine', 0.18, 1.15],
      ];
      for (const [freq, type, gain, dur] of notes) {
        playTone(out, {
          type,
          start: t,
          dur,
          freq: freq * 0.96,
          endFreq: freq,
          gain,
          attack: 0.14,
          hold: 0.22,
          filterType: 'lowpass',
          filterFreq: 320,
          filterEndFreq: 2200,
        });
      }
      // Ice-blue telemetry ping
      playTone(out, {
        type: 'sine',
        start: t + 0.22,
        dur: 0.36,
        freq: 1174.66,
        gain: 0.22,
        attack: 0.008,
        hold: 0.04,
      });
      playTone(out, {
        type: 'sine',
        start: t + 0.34,
        dur: 0.50,
        freq: 1760.0,
        gain: 0.18,
        attack: 0.008,
        hold: 0.06,
      });
    },

    win(pan) {
      const t = ctx.currentTime;
      const out = makeVoiceOut(pan, 0.40);

      // Warm low root anchor
      playTone(out, {
        type: 'sine',
        start: t,
        dur: 2.15,
        freq: 73.42,
        gain: 0.36,
        attack: 0.05,
        hold: 0.55,
      });
      // Ascending clear D-major resolution
      const arp = [
        [0.00, 293.66, 0.68, 0.26],
        [0.11, 369.99, 0.72, 0.24],
        [0.22, 440.00, 0.88, 0.26],
        [0.34, 587.33, 1.48, 0.30],
        [0.50, 659.25, 1.58, 0.22],
        [0.64, 880.00, 1.68, 0.24],
      ];
      for (const [offset, freq, dur, gain] of arp) {
        playTone(out, {
          type: 'triangle',
          start: t + offset,
          dur,
          freq,
          gain,
          attack: 0.015,
          hold: 0.09,
          filterType: 'lowpass',
          filterFreq: 2600,
        });
        playTone(out, {
          type: 'sine',
          start: t + offset,
          dur: dur * 0.9,
          freq: freq * 2,
          gain: gain * 0.28,
          attack: 0.02,
          hold: 0.06,
        });
      }
    },

    lose(pan) {
      const t = ctx.currentTime;
      const out = makeVoiceOut(pan, 0.40);

      // Gravity/turbine spin-down
      playTone(out, {
        type: 'sawtooth',
        start: t,
        dur: 1.85,
        freq: 146.83,
        endFreq: 38.0,
        gain: 0.32,
        attack: 0.04,
        hold: 0.25,
        filterType: 'lowpass',
        filterFreq: 680,
        filterEndFreq: 95,
      });
      // Somber descending D-minor sigh
      const notes = [
        [0.00, 440.00, 0.68, 0.25],
        [0.24, 349.23, 0.75, 0.25],
        [0.52, 293.66, 1.28, 0.28],
      ];
      for (const [offset, freq, dur, gain] of notes) {
        playTone(out, {
          type: 'triangle',
          start: t + offset,
          dur,
          freq,
          endFreq: freq * 0.97,
          gain,
          attack: 0.03,
          hold: 0.14,
          filterType: 'lowpass',
          filterFreq: 1200,
          filterEndFreq: 320,
        });
      }
    },

    airlock(pan) {
      const out=makeVoiceOut(pan,.32), start=ctx.currentTime;
      playNoise(out,{start,dur:.78,attack:.06,hold:.12,gain:.19,filterFreq:3500,filterEndFreq:470,q:.7});
      playTone(out,{type:'triangle',start,dur:.7,attack:.04,hold:.18,gain:.24,freq:84,endFreq:183});
      playNoise(out,{start:start+.67,dur:.19,gain:.4,filterFreq:530,filterEndFreq:85,q:2.4});
    },
    upgrade(pan) {
      const out=makeVoiceOut(pan,.33), now=ctx.currentTime;
      [440,660,880,1320].forEach((freq,i)=>playTone(out,{
        type:'sine',start:now+i*.068,dur:.28,freq,endFreq:freq,
        gain:.31,attack:.004,hold:.05,filterType:'lowpass',filterFreq:3300,filterEndFreq:1800,q:1
      }));
    },
    pulse(pan) {
      const t = ctx.currentTime;
      const out = makeVoiceOut(pan, .44);
      for(const f of [195, 392, 587]) {
        playTone(out, { type:'sine', start:t, dur:.76, freq:f, endFreq:f*.25,
          gain:.22, attack:.008, hold:.04, filterType:'lowpass', filterFreq:1800, filterEndFreq:420, q:1 });
      }
      playNoise(out, { buffer:whiteNoise, start:t, dur:.58, gain:.2, attack:.02, hold:.05,
        filterType:'bandpass', filterFreq:4200, filterEndFreq:250, q:2 });
    },
    enemy(pan) {
      const t = ctx.currentTime;
      if (t - lastEnemyAt < 0.065) return;
      lastEnemyAt = t;

      const out = makeVoiceOut(pan, 0.18);
      const j = rand(0.92, 1.09);

      // Readable hostile drone plasma-bolt launch
      playTone(out, {
        type: 'sawtooth',
        start: t,
        dur: 0.16,
        freq: 1520 * j,
        endFreq: 260 * j,
        gain: 0.42,
        attack: 0.002,
        hold: 0.022,
        filterType: 'lowpass',
        filterFreq: 3600,
        filterEndFreq: 620,
        q: 2.0,
      });
      playNoise(out, {
        buffer: whiteNoise,
        start: t,
        dur: 0.068,
        gain: 0.28,
        attack: 0.001,
        hold: 0.008,
        filterType: 'highpass',
        filterFreq: 2200,
        q: 0.8,
      });
    },
  };

  function play(name, pan = 0) {
    if (!SOUND_NAMES.has(name)) return;
    if (!unlocked || !ctx || muted) return;
    if (ctx.state === 'suspended' && typeof ctx.resume === 'function') {
      try {
        const res = ctx.resume();
        if (res && typeof res.catch === 'function') res.catch(() => {});
      } catch {
        // wait for next user gesture
      }
    }
    const fn = synth[name];
    if (!fn) return;
    try {
      fn(clamp(pan, -1, 1));
    } catch {
      // never interrupt gameplay loop on audio scheduling error
    }
  }

  return { unlock, play, mute };
}
