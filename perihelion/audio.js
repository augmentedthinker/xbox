/**
 * PERIHELION • 08 — Procedural Web Audio Engine
 * Owner: Horizon (Antigravity)
 *
 * Pure zero-dependency ES module using Web Audio API synthesis.
 * Tuned to cut cleanly through Sunny's "More Than Iron" soundtrack on living-room
 * TV speakers and headphones in Xbox Edge & desktop browsers.
 *
 * Public contract:
 *   export function createAudio() -> {
 *     unlock(),
 *     play(name, pan = 0, tierOrChain = undefined),
 *     shot(tier = 0, pan = 0),
 *     mute(bool)
 *   }
 *
 * Weapons in rack order: Kestrel, Rapid, Spread, Laser, Nova.
 *
 * Sound names:
 *   shot, hit, kill, reload, jump, land, step, damage, shield, start, win, lose,
 *   charge, enemy, pulse, upgrade, airlock (plus aliases shot0..shot4, kestrel, rapid, spread, laser, nova)
 */

const SOUND_NAMES = new Set([
  'shot',
  'shot0',
  'shot1',
  'shot2',
  'shot3', 'shot4', 'spread', 'laser',
  'kestrel',
  'rapid',
  'trident',
  'nova',
  'ammo',
  'repair',
  'charge',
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
  'enemy',
  'pulse',
  'upgrade',
  'airlock',
]);

const TIER_ALIASES = {
  shot0: 0,
  shot1: 1,
  shot2: 2,
  shot3: 3,
  kestrel: 0,
  rapid: 1,
  trident: 2,
  spread: 2, laser: 3, nova: 4, shot4: 4,
};

// Musical interval multipliers for 2.5s kill-streak chime escalation (x1 .. x6+)
const STREAK_RATIOS = [1.0, 1.12246, 1.25992, 1.49831, 1.68179, 2.0];

function clamp(v, lo, hi) {
  return Number.isFinite(v) ? Math.min(hi, Math.max(lo, v)) : 0;
}

function clampTier(t, fallback = 0) {
  if (!Number.isFinite(t)) return fallback;
  return Math.max(0, Math.min(4, Math.trunc(t)));
}

function rand(lo, hi) {
  return lo + Math.random() * (hi - lo);
}

function safeFreq(v) {
  return Math.max(20, Math.min(20000, v));
}

function createSaturationCurve(drive = 1.24) {
  const n = 2048;
  const curve = new Float32Array(n);
  const norm = Math.tanh(drive) || 1;
  for (let i = 0; i < n; i++) {
    const x = (i * 2) / (n - 1) - 1;
    curve[i] = Math.tanh(x * drive) / norm;
  }
  return curve;
}

/**
 * Transparent true-peak soft ceiling limiter curve: linear below |x| = 0.65,
 * smoothly asymptoting to ±0.96 so simultaneous 15 rps multi-voice transients
 * never overshoot 1.0 before masterGain.
 */
function createCeilingCurve() {
  const n = 4096;
  const curve = new Float32Array(n);
  const knee = 0.65;
  const limit = 0.96;
  const span = limit - knee;
  for (let i = 0; i < n; i++) {
    const x = (i * 2) / (n - 1) - 1;
    const ax = Math.abs(x);
    if (ax <= knee) {
      curve[i] = x;
    } else {
      const excess = (ax - knee) / span;
      const shaped = knee + span * Math.tanh(excess);
      curve[i] = x < 0 ? -shaped : shaped;
    }
  }
  return curve;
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
 * Synthesized stereo impulse response for Perihelion's station bays:
 * crisp early wall reflections + controlled high-damped decay so rapid 15 rps
 * weapon fire stays punchy rather than washing out against the soundtrack.
 */
function createStationIR(ctx, duration = 1.15) {
  const sampleRate = ctx.sampleRate || 48000;
  const length = Math.max(1, Math.floor(sampleRate * duration));
  const buffer = ctx.createBuffer(2, length, sampleRate);

  const earlyTaps = [
    [0.012, 0.36, -0.46],
    [0.021, 0.29, 0.52],
    [0.034, 0.22, -0.30],
    [0.048, 0.18, 0.38],
    [0.065, 0.14, -0.60],
    [0.084, 0.10, 0.58],
  ];

  for (let ch = 0; ch < 2; ch++) {
    const out = buffer.getChannelData(ch);
    let lp = 0;
    const sign = ch === 0 ? -1 : 1;

    for (let i = 0; i < length; i++) {
      const t = i / sampleRate;
      const decay = Math.exp(-t * 4.35);
      const raw = (Math.random() * 2 - 1) * decay;
      const coeff = 0.30 + 0.46 * Math.min(1, t * 2.4);
      lp = lp + (raw - lp) * (1 - coeff);
      out[i] = lp * 0.22;
    }

    for (const [delaySec, amp, panBias] of earlyTaps) {
      const idx = Math.floor(delaySec * sampleRate);
      if (idx >= 0 && idx < length) {
        const chWeight = clamp(1 + panBias * sign * 0.44, 0.35, 1.35);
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
  let ceilingLimiter = null;
  let compressor = null;
  let saturator = null;
  let sfxBus = null;
  let reverbSend = null;
  let ambBus = null;
  let whiteNoise = null;
  let pinkNoise = null;
  let muted = false;
  let unlocked = false;
  let ambienceStarted = false;
  let stepToggle = false;
  let rapidToggle = false;
  let activeTier = 0;
  let lastEnemyAt = -1;
  let lastStepAt = -1;
  let lastHitAt = -1;
  let lastKillAt = -10;
  let killStreak = 0;
  let thermalTimer = null;

  // Leaves clean browser/TV mixer headroom alongside "More Than Iron" (<audio> @ 0.45-0.72)
  const MASTER_LEVEL = 0.88;
  // Restrained station air bed so "More Than Iron" owns the musical low-mids cleanly
  const AMBIENCE_LEVEL = 0.045;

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

  /**
   * Per-voice output bus with deterministic zero-leak subgraph disconnect
   * once all attached oscillators/noise sources finish playing.
   */
  function makeVoiceOut(pan = 0, wet = 0.12) {
    const inGain = ctx.createGain();
    const panner = makePanner(pan);
    let send = null;
    inGain.connect(panner);
    panner.connect(sfxBus);

    if (wet > 0 && reverbSend) {
      send = ctx.createGain();
      send.gain.setValueAtTime(clamp(wet, 0, 1), ctx.currentTime);
      panner.connect(send);
      send.connect(reverbSend);
    }

    let activeSources = 0;
    inGain.__trackSource = (sourceNode) => {
      activeSources += 1;
      if (sourceNode) {
        sourceNode.onended = () => {
          try {
            sourceNode.disconnect();
          } catch {
            // ignore
          }
          activeSources -= 1;
          if (activeSources <= 0) {
            try {
              inGain.disconnect();
              panner.disconnect();
              if (send) send.disconnect();
            } catch {
              // ignore
            }
          }
        };
      }
    };

    return inGain;
  }

  function attachCleanup(dest, sourceNode) {
    if (dest && typeof dest.__trackSource === 'function') {
      dest.__trackSource(sourceNode);
    } else if (sourceNode) {
      sourceNode.onended = () => {
        try {
          sourceNode.disconnect();
        } catch {
          // ignore
        }
      };
    }
  }

  function playTone(dest, opts) {
    const {
      type = 'sine',
      start = ctx.currentTime,
      dur = 0.1,
      freq = 440,
      midFreq = null,
      midTime = 0.35,
      endFreq = null,
      detune = 0,
      gain = 0.2,
      attack = 0.002,
      hold = 0,
      filterType = null,
      filterFreq = null,
      filterEndFreq = null,
      q = 1,
    } = opts;

    const osc = ctx.createOscillator();
    osc.type = type;
    if (detune) osc.detune.setValueAtTime(detune, start);

    const f0 = safeFreq(freq);
    const totalDur = Math.max(0.005, dur);
    osc.frequency.setValueAtTime(f0, start);
    if (midFreq !== null) {
      const tMid = start + clamp(midTime, 0.05, 0.9) * totalDur;
      osc.frequency.exponentialRampToValueAtTime(safeFreq(midFreq), tMid);
    }
    if (endFreq !== null) {
      osc.frequency.exponentialRampToValueAtTime(safeFreq(endFreq), start + totalDur);
    }

    const env = ctx.createGain();
    const a = Math.max(0.0008, Math.min(attack, totalDur * 0.5));
    const h = Math.max(0, Math.min(hold, totalDur - a - 0.004));
    env.gain.setValueAtTime(0.0001, start);
    env.gain.linearRampToValueAtTime(Math.max(0.0002, gain), start + a);
    if (h > 0) {
      env.gain.setValueAtTime(Math.max(0.0002, gain), start + a + h);
    }
    env.gain.exponentialRampToValueAtTime(0.0001, start + Math.max(a + h + 0.004, totalDur));

    let head = osc;
    if (filterType && filterFreq) {
      const filter = ctx.createBiquadFilter();
      filter.type = filterType;
      filter.Q.setValueAtTime(Math.max(0.1, q), start);
      filter.frequency.setValueAtTime(safeFreq(filterFreq), start);
      if (filterEndFreq !== null) {
        filter.frequency.exponentialRampToValueAtTime(safeFreq(filterEndFreq), start + totalDur);
      }
      osc.connect(filter);
      head = filter;
    }

    head.connect(env);
    env.connect(dest);
    attachCleanup(dest, osc);

    osc.start(start);
    osc.stop(start + totalDur + 0.02);
  }

  function playNoise(dest, opts) {
    const {
      buffer = whiteNoise,
      start = ctx.currentTime,
      dur = 0.08,
      gain = 0.2,
      attack = 0.0015,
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

    const totalDur = Math.max(0.005, dur);
    const filter = ctx.createBiquadFilter();
    filter.type = filterType;
    filter.Q.setValueAtTime(Math.max(0.1, q), start);
    filter.frequency.setValueAtTime(safeFreq(filterFreq), start);
    if (filterEndFreq !== null) {
      filter.frequency.exponentialRampToValueAtTime(safeFreq(filterEndFreq), start + totalDur);
    }

    const env = ctx.createGain();
    const a = Math.max(0.0008, Math.min(attack, totalDur * 0.45));
    const h = Math.max(0, Math.min(hold, totalDur - a - 0.004));
    env.gain.setValueAtTime(0.0001, start);
    env.gain.linearRampToValueAtTime(Math.max(0.0002, gain), start + a);
    if (h > 0) {
      env.gain.setValueAtTime(Math.max(0.0002, gain), start + a + h);
    }
    env.gain.exponentialRampToValueAtTime(0.0001, start + Math.max(a + h + 0.004, totalDur));

    src.connect(filter);
    filter.connect(env);
    env.connect(dest);
    attachCleanup(dest, src);

    const maxOffset = Math.max(0, (buffer.duration || 1) - totalDur - 0.05);
    const offset = maxOffset > 0 ? Math.random() * maxOffset : 0;
    src.start(start, offset, totalDur + 0.025);
  }

  function startThermalCreaks() {
    if (thermalTimer !== null || typeof setTimeout !== 'function') return;

    const scheduleNext = () => {
      const waitMs = Math.round(rand(7000, 15000));
      thermalTimer = setTimeout(() => {
        thermalTimer = null;
        if (ctx && ctx.state === 'running' && !muted && ambBus) {
          const t = ctx.currentTime;
          const out = makePanner(rand(-0.75, 0.75));
          const g = ctx.createGain();
          g.gain.setValueAtTime(0.15, t);
          out.connect(g);
          g.connect(ambBus);

          let pending = 0;
          out.__trackSource = (node) => {
            pending += 1;
            node.onended = () => {
              try {
                node.disconnect();
              } catch {
                // ignore
              }
              pending -= 1;
              if (pending <= 0) {
                try {
                  out.disconnect();
                  g.disconnect();
                } catch {
                  // ignore
                }
              }
            };
          };

          if (Math.random() < 0.6) {
            const base = rand(210, 460);
            playTone(out, {
              type: 'triangle',
              start: t,
              dur: rand(0.24, 0.48),
              freq: base,
              endFreq: base * rand(0.70, 0.88),
              gain: rand(0.05, 0.10),
              attack: 0.018,
              filterType: 'bandpass',
              filterFreq: base * 1.4,
              q: 5.5,
            });
            playNoise(out, {
              buffer: pinkNoise,
              start: t,
              dur: rand(0.08, 0.16),
              gain: 0.045,
              filterType: 'highpass',
              filterFreq: rand(1100, 2400),
              q: 1.5,
            });
          } else {
            playNoise(out, {
              buffer: pinkNoise,
              start: t,
              dur: rand(1.4, 2.5),
              gain: 0.065,
              attack: 0.5,
              filterType: 'bandpass',
              filterFreq: rand(220, 360),
              filterEndFreq: rand(120, 200),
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

    // Subtle ventilated hull air + restrained 73.42 Hz (D2) station harmonic so it
    // never clashes tonally or muddies the low-mids when "More Than Iron" plays.
    const humFilter = ctx.createBiquadFilter();
    humFilter.type = 'lowpass';
    humFilter.frequency.setValueAtTime(135, t);
    humFilter.Q.setValueAtTime(1.0, t);

    const humGain = ctx.createGain();
    humGain.gain.setValueAtTime(0.0001, t);
    humGain.gain.linearRampToValueAtTime(0.18, t + 1.4);

    const oscA = ctx.createOscillator();
    oscA.type = 'sine';
    oscA.frequency.setValueAtTime(73.42, t);

    const lfo = ctx.createOscillator();
    lfo.type = 'sine';
    lfo.frequency.setValueAtTime(0.075, t);
    const lfoDepth = ctx.createGain();
    lfoDepth.gain.setValueAtTime(26, t);
    lfo.connect(lfoDepth);
    lfoDepth.connect(humFilter.frequency);

    oscA.connect(humFilter);
    humFilter.connect(humGain);
    humGain.connect(ambBus);

    oscA.start(t);
    lfo.start(t);

    if (pinkNoise) {
      const airHigh = ctx.createBufferSource();
      airHigh.buffer = pinkNoise;
      airHigh.loop = true;

      const airHighFilter = ctx.createBiquadFilter();
      airHighFilter.type = 'bandpass';
      airHighFilter.frequency.setValueAtTime(1280, t);
      airHighFilter.Q.setValueAtTime(1.3, t);

      const airHighGain = ctx.createGain();
      airHighGain.gain.setValueAtTime(0.0001, t);
      airHighGain.gain.linearRampToValueAtTime(0.055, t + 1.6);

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

      // Fast-transient punch compressor: 6ms attack lets weapon cracks & hit markers
      // snap cleanly over the soundtrack before clamping multi-explosion peaks.
      compressor = ctx.createDynamicsCompressor();
      if (compressor.threshold) compressor.threshold.setValueAtTime(-5.5, ctx.currentTime);
      if (compressor.knee) compressor.knee.setValueAtTime(10, ctx.currentTime);
      if (compressor.ratio) compressor.ratio.setValueAtTime(4.2, ctx.currentTime);
      if (compressor.attack) compressor.attack.setValueAtTime(0.006, ctx.currentTime);
      if (compressor.release) compressor.release.setValueAtTime(0.095, ctx.currentTime);

      if (typeof ctx.createWaveShaper === 'function') {
        saturator = ctx.createWaveShaper();
        saturator.curve = createSaturationCurve(1.24);
        saturator.oversample = '2x';

        ceilingLimiter = ctx.createWaveShaper();
        ceilingLimiter.curve = createCeilingCurve();
        ceilingLimiter.oversample = '2x';
      }

      sfxBus = ctx.createGain();
      sfxBus.gain.setValueAtTime(1.0, ctx.currentTime);

      reverbSend = ctx.createGain();
      reverbSend.gain.setValueAtTime(0.50, ctx.currentTime);

      const convolver = ctx.createConvolver();
      convolver.buffer = createStationIR(ctx, 1.15);

      const reverbReturn = ctx.createGain();
      reverbReturn.gain.setValueAtTime(0.30, ctx.currentTime);

      ambBus = ctx.createGain();
      ambBus.gain.setValueAtTime(AMBIENCE_LEVEL, ctx.currentTime);

      whiteNoise = createNoiseBuffer(ctx, 2.0, 'white');
      pinkNoise = createNoiseBuffer(ctx, 2.0, 'pink');

      if (saturator) {
        sfxBus.connect(saturator);
        saturator.connect(compressor);
      } else {
        sfxBus.connect(compressor);
      }
      reverbSend.connect(convolver);
      convolver.connect(reverbReturn);
      reverbReturn.connect(compressor);
      ambBus.connect(compressor);
      if (ceilingLimiter) {
        compressor.connect(ceilingLimiter);
        ceilingLimiter.connect(masterGain);
      } else {
        compressor.connect(masterGain);
      }
      masterGain.connect(ctx.destination);
    }

    if (ctx.state === 'suspended' && typeof ctx.resume === 'function') {
      try {
        const res = ctx.resume();
        if (res && typeof res.catch === 'function') res.catch(() => {});
      } catch {
        // wait for next user gesture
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

  // ---------------------------------------------------------------------------
  // FIVE WEAPON SIGNATURES
  // ---------------------------------------------------------------------------

  // Tier 0: KESTREL (KR-09) — Precision Rail-Induction Carbine (9 rps)
  // Crisp kinetic slug punch, bright 4.2 kHz muzzle crack, mechanical breech clack, cyan coil ring.
  function fireKestrel(pan) {
    const t = ctx.currentTime;
    const out = makeVoiceOut(pan, 0.18);
    const j = rand(0.96, 1.05);

    // 1. Tight rail-slug chest punch (clears inside 110ms for clean 9 rps articulation)
    playTone(out, {
      type: 'triangle',
      start: t,
      dur: 0.105,
      freq: 235 * j,
      endFreq: 48 * j,
      gain: 0.84,
      attack: 0.0012,
      hold: 0.018,
      filterType: 'lowpass',
      filterFreq: 980,
      filterEndFreq: 175,
    });
    // 2. High-pressure dry muzzle crack cutting above song mids
    playNoise(out, {
      buffer: whiteNoise,
      start: t,
      dur: 0.075,
      gain: 0.76,
      attack: 0.001,
      hold: 0.012,
      filterType: 'bandpass',
      filterFreq: 2150 * j,
      filterEndFreq: 640,
      q: 0.85,
    });
    // 3. Ultra-fast top transient snap (4.1 kHz)
    playNoise(out, {
      buffer: whiteNoise,
      start: t,
      dur: 0.024,
      gain: 0.50,
      attack: 0.0008,
      hold: 0.004,
      filterType: 'highpass',
      filterFreq: 3800,
      q: 0.75,
    });
    // 4. Reciprocating breech-cell mechanical click (+19 ms)
    playTone(out, {
      type: 'square',
      start: t + 0.019,
      dur: 0.032,
      freq: 2420 * j,
      endFreq: 820 * j,
      gain: 0.20,
      attack: 0.001,
      filterType: 'bandpass',
      filterFreq: 2200,
      q: 2.2,
    });
    // 5. Subtle ice-blue induction rail overtone
    playTone(out, {
      type: 'sine',
      start: t + 0.003,
      dur: 0.048,
      freq: 2760 * j,
      endFreq: 1780 * j,
      gain: 0.14,
      attack: 0.001,
      hold: 0.008,
    });
  }

  // Tier 1: RAPID — High-Cycle Mint-Plasma Accelerator (14 rps = 71ms period)
  // Razor-tight 54ms envelope, bright upper-mid laser-capacitor zip, alternating cooling-fin snap.
  function fireRapid(pan) {
    const t = ctx.currentTime;
    rapidToggle = !rapidToggle;
    const microPan = clamp(pan + (rapidToggle ? -0.10 : 0.10), -1, 1);
    const out = makeVoiceOut(microPan, 0.09);
    const j = rand(0.97, 1.06) * (rapidToggle ? 1.03 : 0.98);

    // 1. Tight high-cycle punch (52ms — zero low-end buildup at 14 rps)
    playTone(out, {
      type: 'triangle',
      start: t,
      dur: 0.052,
      freq: 290 * j,
      endFreq: 86 * j,
      gain: 0.54,
      attack: 0.0009,
      hold: 0.008,
    });
    // 2. Signature bright mint-plasma accelerator chirp (high resonant whip)
    playTone(out, {
      type: 'sawtooth',
      start: t,
      dur: 0.052,
      freq: 2680 * j,
      endFreq: 560 * j,
      gain: 0.62,
      attack: 0.0008,
      hold: 0.009,
      filterType: 'lowpass',
      filterFreq: 6800,
      filterEndFreq: 1350,
      q: 3.6,
    });
    // 3. Crisp 14-fin rotary cooling vent snap
    playNoise(out, {
      buffer: whiteNoise,
      start: t,
      dur: 0.026,
      gain: 0.58,
      attack: 0.0008,
      hold: 0.004,
      filterType: 'bandpass',
      filterFreq: 4100 * j,
      filterEndFreq: 2200,
      q: 1.4,
    });
    // 4. High harmonic accelerator sparkle
    playTone(out, {
      type: 'sine',
      start: t,
      dur: 0.036,
      freq: 3680 * j,
      endFreq: 2320 * j,
      gain: 0.24,
      attack: 0.0008,
    });
  }

  // Tier 2: TRIDENT (TRI-3) — Tri-Beam Stereo Arc Splitter (14 rps, 3 rays)
  // Center dual-chamber bark + wide micro-staggered left/right electric arc cracks & triad whip.
  function fireSpread(pan) {
    const t = ctx.currentTime;
    const centerOut = makeVoiceOut(pan, 0.14);
    const leftOut = makeVoiceOut(clamp(pan - 0.72, -1, 1), 0.11);
    const rightOut = makeVoiceOut(clamp(pan + 0.72, -1, 1), 0.11);
    const j = rand(0.96, 1.05);

    // 1. Center dual-shroud magnetic punch
    playTone(centerOut, {
      type: 'sine',
      start: t,
      dur: 0.082,
      freq: 196 * j,
      endFreq: 46 * j,
      gain: 0.68,
      attack: 0.001,
      hold: 0.014,
    });
    playTone(centerOut, {
      type: 'sawtooth',
      start: t,
      dur: 0.064,
      freq: 560 * j,
      endFreq: 138 * j,
      gain: 0.36,
      attack: 0.001,
      hold: 0.009,
      filterType: 'lowpass',
      filterFreq: 3100,
      filterEndFreq: 560,
      q: 2.1,
    });

    // 2. Three-prong staggered stereo arc-splitter whips (Center 0ms, Left +5ms, Right +11ms)
    const prongs = [
      [centerOut, 0.000, 1174.66 * j, 0.28],
      [leftOut, 0.005, 1567.98 * j, 0.38],
      [rightOut, 0.011, 1975.53 * j, 0.38],
    ];
    for (const [bus, delay, fStart, level] of prongs) {
      playTone(bus, {
        type: 'sawtooth',
        start: t + delay,
        dur: 0.058,
        freq: fStart,
        endFreq: fStart * 0.26,
        gain: level,
        attack: 0.0008,
        hold: 0.008,
        filterType: 'bandpass',
        filterFreq: fStart * 1.4,
        filterEndFreq: 720,
        q: 2.3,
      });
      playNoise(bus, {
        buffer: whiteNoise,
        start: t + delay,
        dur: 0.036,
        gain: 0.40,
        attack: 0.0008,
        hold: 0.005,
        filterType: 'highpass',
        filterFreq: 3100,
        q: 1.1,
      });
    }
  }

  // Tier 3: NOVA — Five-Way Singularity Scatter Cannon (15 rps, 5 rays)
  // Deep sub-gravity cannon thump, saturated plasma roar, wide stereo violet chorus scatter.
  function fireNova(pan) {
    const t = ctx.currentTime;
    const centerOut = makeVoiceOut(pan, 0.19);
    const leftOut = makeVoiceOut(clamp(pan - 0.86, -1, 1), 0.16);
    const rightOut = makeVoiceOut(clamp(pan + 0.86, -1, 1), 0.16);
    const j = rand(0.96, 1.05);

    // 1. Sub-harmonic singularity core impact (tight 96ms gravity drop)
    playTone(centerOut, {
      type: 'sine',
      start: t,
      dur: 0.096,
      freq: 152 * j,
      endFreq: 35 * j,
      gain: 0.84,
      attack: 0.001,
      hold: 0.019,
    });
    // 2. Heavy saturated plasma-cannon roar
    playTone(centerOut, {
      type: 'sawtooth',
      start: t,
      dur: 0.082,
      freq: 265 * j,
      endFreq: 58 * j,
      gain: 0.50,
      attack: 0.0012,
      hold: 0.014,
      filterType: 'lowpass',
      filterFreq: 2600,
      filterEndFreq: 310,
      q: 2.3,
    });
    playNoise(centerOut, {
      buffer: pinkNoise,
      start: t,
      dur: 0.070,
      gain: 0.54,
      attack: 0.001,
      hold: 0.012,
      filterType: 'bandpass',
      filterFreq: 1180 * j,
      filterEndFreq: 360,
      q: 0.9,
    });

    // 3. Wide 5-way stereo violet-plasma flare wings
    const wings = [
      [leftOut, 0.004, 1318.5 * j, -22],
      [rightOut, 0.010, 1396.9 * j, 24],
    ];
    for (const [bus, delay, freq, detune] of wings) {
      playTone(bus, {
        type: 'sawtooth',
        start: t + delay,
        dur: 0.084,
        freq,
        endFreq: 295 * j,
        detune,
        gain: 0.44,
        attack: 0.001,
        hold: 0.012,
        filterType: 'bandpass',
        filterFreq: 2550,
        filterEndFreq: 580,
        q: 1.8,
      });
      playNoise(bus, {
        buffer: whiteNoise,
        start: t + delay,
        dur: 0.056,
        gain: 0.44,
        attack: 0.0008,
        hold: 0.008,
        filterType: 'highpass',
        filterFreq: 2450,
        q: 0.95,
      });
    }

    // 4. Regal high singularity ring shimmer
    playTone(centerOut, {
      type: 'triangle',
      start: t + 0.004,
      dur: 0.064,
      freq: 2637 * j,
      endFreq: 1568 * j,
      gain: 0.20,
      attack: 0.001,
      hold: 0.010,
    });
  }

  function fireLaser(pan){
    const out=makeVoiceOut(pan,.17),start=ctx.currentTime
    for(const ratio of [1,1.012,2]){
      playTone(out,{type:'sine',start,dur:.24,freq:1900*ratio,endFreq:290*ratio,gain:.19/ratio,attack:.002,hold:.026})
    }
    playTone(out,{type:'triangle',start,dur:.16,freq:355,endFreq:65,gain:.46,attack:.002,hold:.019})
  }
  const WEAPON_VOICES = [fireKestrel, fireRapid, fireSpread, fireLaser, fireNova];

  const synth = {
    shot(pan, tierArg) {
      if (Number.isFinite(tierArg)) {
        activeTier = clampTier(tierArg, activeTier);
      }
      WEAPON_VOICES[activeTier](pan);
    },

    // Off-screen charge warning. Short rising doublet, panned toward the shooter.
    charge(pan) {
      const out = makeVoiceOut(pan * 0.84, 0.045);
      const start = ctx.currentTime;
      for (let i = 0; i < 2; i++) {
        playTone(out, {
          type: 'sine', start: start + i * 0.073, dur: 0.089,
          freq: i ? 1080 : 810, endFreq: i ? 1450 : 1080,
          gain: 0.27, attack: 0.006, hold: 0.012,
        });
      }
    },

    hit(pan) {
      const t = ctx.currentTime;
      if (t - lastHitAt < 0.028) return;
      lastHitAt = t;

      // Very dry (wet 0.02) dual-transient hitmarker at 2.8-4.8 kHz so armor hits
      // cut razor-cleanly through "More Than Iron" even during rapid fire.
      const out = makeVoiceOut(pan, 0.02);
      const j = rand(0.97, 1.05);

      // Primary tactical armor tick
      playTone(out, {
        type: 'triangle',
        start: t,
        dur: 0.048,
        freq: 3050 * j,
        endFreq: 1940 * j,
        gain: 0.80,
        attack: 0.0008,
        hold: 0.011,
      });
      // Crisp 4.6 kHz transient click
      playNoise(out, {
        buffer: whiteNoise,
        start: t,
        dur: 0.022,
        gain: 0.62,
        attack: 0.0008,
        hold: 0.004,
        filterType: 'highpass',
        filterFreq: 4200,
        q: 0.9,
      });
      // Secondary +13ms precision harmonic confirmation pip
      playTone(out, {
        type: 'sine',
        start: t + 0.013,
        dur: 0.038,
        freq: 3820 * j,
        endFreq: 2720 * j,
        gain: 0.44,
        attack: 0.0008,
        hold: 0.006,
      });
    },

    kill(pan, chain) {
      const t = ctx.currentTime;
      // Game time stops on pause. Use the actual chain for pauses and multi-kills.
      killStreak = Number.isInteger(chain) ? clamp(chain, 1, 6)
        : t - lastKillAt <= 2.5 ? Math.min(6, killStreak + 1) : 1;
      lastKillAt = t;
      const ratio = STREAK_RATIOS[killStreak - 1] || 1.0;

      const out = makeVoiceOut(pan, 0.24);

      // 1. Visceral drone-core implosion thump
      playTone(out, {
        type: 'sine',
        start: t,
        dur: 0.28,
        freq: 168,
        endFreq: 34,
        gain: 0.88,
        attack: 0.0012,
        hold: 0.032,
      });
      // 2. Saturated mid-armor fracture crunch
      playTone(out, {
        type: 'sawtooth',
        start: t + 0.004,
        dur: 0.21,
        freq: 620,
        endFreq: 86,
        gain: 0.42,
        attack: 0.002,
        hold: 0.022,
        filterType: 'lowpass',
        filterFreq: 2600,
        filterEndFreq: 280,
        q: 1.9,
      });
      // 3. Bright ceramic & spark shatter burst
      playNoise(out, {
        buffer: whiteNoise,
        start: t,
        dur: 0.24,
        gain: 0.66,
        attack: 0.0012,
        hold: 0.025,
        filterType: 'bandpass',
        filterFreq: 2950,
        filterEndFreq: 640,
        q: 0.95,
      });
      // 4. Streak-escalating D-centered confirmation fifth chime (D6 -> A6 scaled by streak)
      const root = 1174.66 * ratio;
      playTone(out, {
        type: 'sine',
        start: t + 0.018,
        dur: 0.24,
        freq: root,
        gain: 0.34,
        attack: 0.003,
        hold: 0.038,
      });
      playTone(out, {
        type: 'triangle',
        start: t + 0.058,
        dur: 0.28,
        freq: Math.min(7200, root * 1.4983),
        gain: 0.30,
        attack: 0.004,
        hold: 0.045,
      });
      if (killStreak >= 3) {
        // High crystalline streak sparkle on x3+ chains
        playTone(out, {
          type: 'sine',
          start: t + 0.095,
          dur: 0.26,
          freq: Math.min(8400, root * 2.0),
          gain: 0.22,
          attack: 0.003,
          hold: 0.035,
        });
      }
    },

    reload(pan) {
      const t = ctx.currentTime;
      const out = makeVoiceOut(pan, 0.11);
      // Synchronized to game.js's exact 1.36s reload duration & current weapon tier!
      const tierPitch = [1.0, 1.18, 1.08, 1.36, 0.88][activeTier];

      // Stage 1 (0.00s): Breech latch release & spent cell eject slide
      playNoise(out, {
        buffer: whiteNoise,
        start: t,
        dur: 0.095,
        gain: 0.28,
        attack: 0.002,
        hold: 0.014,
        filterType: 'bandpass',
        filterFreq: 1750,
        filterEndFreq: 720,
        q: 2.0,
      });
      playTone(out, {
        type: 'triangle',
        start: t + 0.008,
        dur: 0.075,
        freq: 480 * tierPitch,
        endFreq: 175,
        gain: 0.22,
        attack: 0.002,
        hold: 0.012,
      });

      // Stage 2 (0.48s): Fresh power cell firm magnetic seat clack
      playTone(out, {
        type: 'triangle',
        start: t + 0.48,
        dur: 0.09,
        freq: 370 * tierPitch,
        endFreq: 112,
        gain: 0.36,
        attack: 0.0015,
        hold: 0.015,
      });
      playNoise(out, {
        buffer: whiteNoise,
        start: t + 0.48,
        dur: 0.052,
        gain: 0.32,
        attack: 0.001,
        hold: 0.009,
        filterType: 'bandpass',
        filterFreq: 2350,
        q: 1.6,
      });

      // Stage 3 (0.94s): Tier-colored capacitor spool-up & fore-end chamber cycle
      playTone(out, {
        type: activeTier >= 2 ? 'sawtooth' : 'sine',
        start: t + 0.94,
        dur: 0.28,
        freq: 320 * tierPitch,
        endFreq: (960 + activeTier * 220) * tierPitch,
        gain: 0.17,
        attack: 0.015,
        hold: 0.06,
        filterType: 'lowpass',
        filterFreq: 2600,
      });

      // Stage 4 (1.22s - 1.35s): Final breech lock snap + live-trigger ready chime at ~1.34s
      playNoise(out, {
        buffer: whiteNoise,
        start: t + 1.21,
        dur: 0.07,
        gain: 0.30,
        attack: 0.0015,
        hold: 0.012,
        filterType: 'bandpass',
        filterFreq: 1900,
        filterEndFreq: 3100,
        q: 2.2,
      });
      playTone(out, {
        type: 'square',
        start: t + 1.26,
        dur: 0.042,
        freq: 2240 * tierPitch,
        endFreq: 860,
        gain: 0.17,
        attack: 0.001,
        filterType: 'bandpass',
        filterFreq: 2100,
        q: 2.0,
      });
      playTone(out, {
        type: 'sine',
        start: t + 1.28,
        dur: 0.14,
        freq: 1174.66 * tierPitch,
        endFreq: 1567.98 * tierPitch,
        gain: 0.22,
        attack: 0.003,
        hold: 0.03,
      });
    },

    jump(pan) {
      const t = ctx.currentTime;
      const out = makeVoiceOut(pan, 0.08);

      playTone(out, {
        type: 'triangle',
        start: t,
        dur: 0.13,
        freq: 150,
        endFreq: 330,
        gain: 0.32,
        attack: 0.005,
        hold: 0.018,
        filterType: 'lowpass',
        filterFreq: 780,
      });
      playNoise(out, {
        buffer: pinkNoise,
        start: t,
        dur: 0.09,
        gain: 0.28,
        attack: 0.003,
        hold: 0.01,
        filterType: 'bandpass',
        filterFreq: 420,
        filterEndFreq: 860,
        q: 0.9,
      });
    },

    land(pan) {
      const t = ctx.currentTime;
      const out = makeVoiceOut(pan, 0.12);

      playTone(out, {
        type: 'sine',
        start: t,
        dur: 0.17,
        freq: 128,
        endFreq: 36,
        gain: 0.60,
        attack: 0.0018,
        hold: 0.024,
      });
      playNoise(out, {
        buffer: pinkNoise,
        start: t,
        dur: 0.11,
        gain: 0.38,
        attack: 0.002,
        hold: 0.015,
        filterType: 'bandpass',
        filterFreq: 350,
        filterEndFreq: 160,
        q: 1.5,
      });
      playTone(out, {
        type: 'triangle',
        start: t + 0.03,
        dur: 0.045,
        freq: 1680,
        endFreq: 1020,
        gain: 0.13,
        attack: 0.002,
      });
    },

    step(pan) {
      const t = ctx.currentTime;
      if (t - lastStepAt < 0.09) return;
      lastStepAt = t;

      stepToggle = !stepToggle;
      const out = makeVoiceOut(pan + (stepToggle ? -0.08 : 0.08), 0.05);
      const base = stepToggle ? 132 : 116;
      const j = rand(0.95, 1.05);

      playTone(out, {
        type: 'sine',
        start: t,
        dur: 0.072,
        freq: base * j,
        endFreq: 46,
        gain: 0.24,
        attack: 0.0025,
        hold: 0.01,
      });
      playNoise(out, {
        buffer: pinkNoise,
        start: t,
        dur: 0.055,
        gain: 0.20,
        attack: 0.0025,
        hold: 0.008,
        filterType: 'bandpass',
        filterFreq: (stepToggle ? 1040 : 1220) * j,
        q: 1.6,
      });
    },

    damage(pan) {
      const t = ctx.currentTime;
      // Strong dry stereo localization so off-axis hits tell you immediately which way to turn
      const out = makeVoiceOut(pan, 0.10);

      // 1. Heavy directional kinetic thud
      playTone(out, {
        type: 'triangle',
        start: t,
        dur: 0.22,
        freq: 126,
        endFreq: 31,
        gain: 0.88,
        attack: 0.0015,
        hold: 0.032,
      });
      // 2. Shield/hull impact crack
      playNoise(out, {
        buffer: whiteNoise,
        start: t,
        dur: 0.14,
        gain: 0.62,
        attack: 0.0012,
        hold: 0.018,
        filterType: 'bandpass',
        filterFreq: 960,
        filterEndFreq: 250,
        q: 1.0,
      });
      // 3. High-urgency tactical warning bite (cuts cleanly above song vocals/synths)
      playTone(out, {
        type: 'sawtooth',
        start: t,
        dur: 0.085,
        freq: 2380,
        endFreq: 760,
        gain: 0.30,
        attack: 0.0015,
        hold: 0.014,
        filterType: 'bandpass',
        filterFreq: 1950,
        q: 2.2,
      });
      playTone(out, {
        type: 'square',
        start: t + 0.055,
        dur: 0.065,
        freq: 1860,
        endFreq: 920,
        gain: 0.20,
        attack: 0.0015,
        filterType: 'bandpass',
        filterFreq: 1650,
        q: 2.4,
      });
    },

    shield(pan) {
      const t = ctx.currentTime;
      const out = makeVoiceOut(pan, 0.22);

      // Crisp overshield seal initiate + bright harmonic recharge sweep
      playTone(out, {
        type: 'sine',
        start: t,
        dur: 0.08,
        freq: 1174.66,
        endFreq: 1567.98,
        gain: 0.26,
        attack: 0.002,
        hold: 0.015,
      });
      playTone(out, {
        type: 'sine',
        start: t + 0.02,
        dur: 0.36,
        freq: 440.0,
        endFreq: 880.0,
        gain: 0.38,
        attack: 0.012,
        hold: 0.05,
      });
      playTone(out, {
        type: 'triangle',
        start: t + 0.05,
        dur: 0.40,
        freq: 659.25,
        endFreq: 1318.51,
        gain: 0.30,
        attack: 0.016,
        hold: 0.05,
        filterType: 'highpass',
        filterFreq: 480,
      });
      playNoise(out, {
        buffer: whiteNoise,
        start: t + 0.02,
        dur: 0.24,
        gain: 0.20,
        attack: 0.018,
        hold: 0.03,
        filterType: 'bandpass',
        filterFreq: 2400,
        filterEndFreq: 5200,
        q: 2.2,
      });
    },

    start(pan) {
      const t = ctx.currentTime;
      killStreak = 0;
      const out = makeVoiceOut(pan, 0.34);

      const notes = [
        [73.42, 'sine', 0.42, 1.2],
        [110.0, 'triangle', 0.30, 1.15],
        [185.0, 'triangle', 0.22, 1.1],
        [293.66, 'sine', 0.20, 1.05],
      ];
      for (const [freq, type, gain, dur] of notes) {
        playTone(out, {
          type,
          start: t,
          dur,
          freq: freq * 0.96,
          endFreq: freq,
          gain,
          attack: 0.12,
          hold: 0.20,
          filterType: 'lowpass',
          filterFreq: 360,
          filterEndFreq: 2400,
        });
      }
      playTone(out, {
        type: 'sine',
        start: t + 0.20,
        dur: 0.34,
        freq: 1174.66,
        gain: 0.26,
        attack: 0.006,
        hold: 0.04,
      });
      playTone(out, {
        type: 'sine',
        start: t + 0.32,
        dur: 0.46,
        freq: 1760.0,
        gain: 0.22,
        attack: 0.006,
        hold: 0.06,
      });
    },

    win(pan) {
      const t = ctx.currentTime;
      const out = makeVoiceOut(pan, 0.38);

      playTone(out, {
        type: 'sine',
        start: t,
        dur: 2.1,
        freq: 73.42,
        gain: 0.40,
        attack: 0.04,
        hold: 0.55,
      });
      const arp = [
        [0.00, 293.66, 0.68, 0.28],
        [0.11, 369.99, 0.72, 0.26],
        [0.22, 440.00, 0.88, 0.28],
        [0.34, 587.33, 1.45, 0.32],
        [0.50, 659.25, 1.55, 0.24],
        [0.64, 880.00, 1.65, 0.28],
      ];
      for (const [offset, freq, dur, gain] of arp) {
        playTone(out, {
          type: 'triangle',
          start: t + offset,
          dur,
          freq,
          gain,
          attack: 0.012,
          hold: 0.09,
          filterType: 'lowpass',
          filterFreq: 2800,
        });
        playTone(out, {
          type: 'sine',
          start: t + offset,
          dur: dur * 0.9,
          freq: freq * 2,
          gain: gain * 0.3,
          attack: 0.018,
          hold: 0.06,
        });
      }
    },

    lose(pan) {
      const t = ctx.currentTime;
      const out = makeVoiceOut(pan, 0.36);

      playTone(out, {
        type: 'sawtooth',
        start: t,
        dur: 1.8,
        freq: 146.83,
        endFreq: 38.0,
        gain: 0.36,
        attack: 0.035,
        hold: 0.25,
        filterType: 'lowpass',
        filterFreq: 720,
        filterEndFreq: 95,
      });
      const notes = [
        [0.00, 440.00, 0.68, 0.28],
        [0.24, 349.23, 0.75, 0.28],
        [0.52, 293.66, 1.28, 0.30],
      ];
      for (const [offset, freq, dur, gain] of notes) {
        playTone(out, {
          type: 'triangle',
          start: t + offset,
          dur,
          freq,
          endFreq: freq * 0.97,
          gain,
          attack: 0.028,
          hold: 0.14,
          filterType: 'lowpass',
          filterFreq: 1300,
          filterEndFreq: 320,
        });
      }
    },

    airlock(pan) {
      const start = ctx.currentTime;
      const out = makeVoiceOut(pan, 0.28);
      // Pneumatic pressure vent + servo bulkhead slide + heavy magnetic seal thud
      playNoise(out, {
        buffer: whiteNoise,
        start,
        dur: 0.76,
        attack: 0.04,
        hold: 0.14,
        gain: 0.26,
        filterType: 'bandpass',
        filterFreq: 3600,
        filterEndFreq: 480,
        q: 0.8,
      });
      playTone(out, {
        type: 'triangle',
        start,
        dur: 0.68,
        attack: 0.03,
        hold: 0.18,
        gain: 0.30,
        freq: 86,
        endFreq: 196,
      });
      playTone(out, {
        type: 'sine',
        start: start + 0.66,
        dur: 0.22,
        attack: 0.002,
        hold: 0.025,
        gain: 0.56,
        freq: 132,
        endFreq: 38,
      });
      playNoise(out, {
        buffer: pinkNoise,
        start: start + 0.66,
        dur: 0.18,
        gain: 0.44,
        filterType: 'bandpass',
        filterFreq: 580,
        filterEndFreq: 95,
        q: 2.0,
      });
    },

    ammo(pan) {
      const out = makeVoiceOut(pan, .07);
      const start = ctx.currentTime;
      for (let i=0; i<3; i++) {
        playTone(out, { type:'triangle', start:start+.052*i, dur:.103, freq:660+i*220,
          endFreq:550+i*220, gain:.33, attack:.002, hold:.012 });
      }
    },
    repair(pan) {
      const out = makeVoiceOut(pan, .2);
      const start = ctx.currentTime;
      for (const [i,freq] of [392,587.33,783.99].entries()) {
        playTone(out, { type:'sine', start:start+.095*i, dur:.28, freq,
          endFreq:freq, gain:.38, attack:.012, hold:.06 });
      }
    },
    upgrade(pan, tier) {
      const now = ctx.currentTime;
      activeTier = clampTier(tier, Math.min(4, activeTier + 1));
      const out = makeVoiceOut(pan, 0.30);

      // Magnetic core absorption thump + tier-escalating crystalline power-up chord
      playTone(out, {
        type: 'sine',
        start: now,
        dur: 0.26,
        freq: 110,
        endFreq: 220,
        gain: 0.44,
        attack: 0.004,
        hold: 0.05,
      });
      const baseScale = [1.0, 1.0, 1.122, 1.5, 1.26][activeTier];
      [440, 659.25, 880, 1318.51, 1760].forEach((freq, i) => {
        if (i === 4 && activeTier < 3) return;
        playTone(out, {
          type: i % 2 ? 'triangle' : 'sine',
          start: now + i * 0.062,
          dur: 0.32,
          freq: freq * baseScale,
          endFreq: freq * baseScale,
          gain: 0.36,
          attack: 0.003,
          hold: 0.055,
          filterType: 'lowpass',
          filterFreq: 4200,
          filterEndFreq: 2200,
          q: 1,
        });
      });
    },

    pulse(pan) {
      const t = ctx.currentTime;
      const centerOut = makeVoiceOut(pan, 0.38);
      const leftOut = makeVoiceOut(clamp(pan - 0.6, -1, 1), 0.32);
      const rightOut = makeVoiceOut(clamp(pan + 0.6, -1, 1), 0.32);

      // 1. Instant capacitor trigger snap
      playTone(centerOut, {
        type: 'sawtooth',
        start: t,
        dur: 0.065,
        freq: 2800,
        endFreq: 190,
        gain: 0.48,
        attack: 0.001,
        hold: 0.008,
        filterType: 'lowpass',
        filterFreq: 5200,
        filterEndFreq: 600,
      });
      // 2. Full-room sub-magnetic shockwave dome
      for (const f of [146.83, 293.66, 440.0]) {
        playTone(centerOut, {
          type: 'sine',
          start: t,
          dur: 0.72,
          freq: f,
          endFreq: f * 0.26,
          gain: 0.34,
          attack: 0.004,
          hold: 0.045,
          filterType: 'lowpass',
          filterFreq: 2200,
          filterEndFreq: 380,
          q: 1.1,
        });
      }
      // 3. Stereo expanding cyan EMP air-sweep + bolt-siphon harmonic shimmer
      playNoise(leftOut, {
        buffer: whiteNoise,
        start: t + 0.01,
        dur: 0.48,
        gain: 0.30,
        attack: 0.012,
        hold: 0.05,
        filterType: 'bandpass',
        filterFreq: 650,
        filterEndFreq: 4800,
        q: 2.2,
      });
      playNoise(rightOut, {
        buffer: whiteNoise,
        start: t + 0.018,
        dur: 0.48,
        gain: 0.30,
        attack: 0.012,
        hold: 0.05,
        filterType: 'bandpass',
        filterFreq: 4600,
        filterEndFreq: 520,
        q: 2.2,
      });
      playTone(centerOut, {
        type: 'triangle',
        start: t + 0.06,
        dur: 0.42,
        freq: 880,
        endFreq: 1760,
        gain: 0.22,
        attack: 0.015,
        hold: 0.05,
      });
    },

    enemy(pan) {
      const t = ctx.currentTime;
      if (t - lastEnemyAt < 0.058) return;
      lastEnemyAt = t;

      // Distinct hostile plasma-bolt whip positioned above/outside player rifle timbre
      // with tight dry stereo panning so flanking shots pop clearly over the song.
      const out = makeVoiceOut(pan, 0.09);
      const j = rand(0.93, 1.08);

      playTone(out, {
        type: 'sawtooth',
        start: t,
        dur: 0.145,
        freq: 2480 * j,
        midFreq: 860 * j,
        midTime: 0.28,
        endFreq: 250 * j,
        gain: 0.56,
        attack: 0.0012,
        hold: 0.018,
        filterType: 'lowpass',
        filterFreq: 4800,
        filterEndFreq: 680,
        q: 2.6,
      });
      playNoise(out, {
        buffer: whiteNoise,
        start: t,
        dur: 0.048,
        gain: 0.38,
        attack: 0.0008,
        hold: 0.006,
        filterType: 'bandpass',
        filterFreq: 3400 * j,
        filterEndFreq: 1400,
        q: 1.4,
      });
    },
  };

  function resumeIfNeeded() {
    if (ctx && ctx.state === 'suspended' && typeof ctx.resume === 'function') {
      try {
        const res = ctx.resume();
        if (res && typeof res.catch === 'function') res.catch(() => {});
      } catch {
        // wait for next user gesture
      }
    }
  }

  function shot(tier = 0, pan = 0) {
    if (!unlocked || !ctx || muted) return;
    resumeIfNeeded();
    try {
      synth.shot(clamp(pan, -1, 1), clampTier(tier, 0));
    } catch {
      // never interrupt gameplay loop on audio scheduling error
    }
  }

  function play(name, pan = 0, tierOrChain = undefined) {
    if (!SOUND_NAMES.has(name)) return;
    if (!unlocked || !ctx || muted) return;
    resumeIfNeeded();

    try {
      if (Object.prototype.hasOwnProperty.call(TIER_ALIASES, name)) {
        synth.shot(clamp(pan, -1, 1), TIER_ALIASES[name]);
        return;
      }

      if (name === 'shot') {
        // Support play('shot', pan, tierOrChain), play('shot', { tier, pan }),
        // and play('shot', 2|3) where >1 is unambiguously a weapon tier index.
        if (pan && typeof pan === 'object') {
          synth.shot(clamp(pan.pan ?? 0, -1, 1), clampTier(pan.tier, activeTier));
        } else if (tierOrChain !== undefined) {
          synth.shot(clamp(pan, -1, 1), clampTier(tierOrChain, activeTier));
        } else if (Number.isInteger(pan) && pan >= 2 && pan <= 3) {
          synth.shot(0, pan);
        } else {
          synth.shot(clamp(pan, -1, 1), undefined);
        }
        return;
      }

      if (name === 'upgrade') return synth.upgrade(clamp(pan,-1,1),tierOrChain);
      if (name === 'kill') return synth.kill(clamp(pan, -1, 1), tierOrChain);
      const fn = synth[name];
      if (fn) fn(clamp(pan, -1, 1));
    } catch {
      // never interrupt gameplay loop on audio scheduling error
    }
  }

  return { unlock, play, shot, mute };
}
