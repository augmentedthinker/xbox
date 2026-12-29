/* Sunny / Sol · procedural environmental sound and foley; no music or assets. */
export function createConservatoryAudio() {
  let ctx, master, ambience, waterGain, waterFilter, waterPan, noise;
  let muted = false, failed = false, pending, stride = 0, drip = 0;
  let distance = 5, pan = 0, lastStep = -Infinity;
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const ready = () => ctx && ctx.state === 'running' && !muted;
  const tune = (param, value, tau = .15) => param.setTargetAtTime(value, ctx.currentTime, tau);

  function noiseSource() {
    const source = ctx.createBufferSource();
    source.buffer = noise;
    return source;
  }

  // Each temporary voice stops itself and releases its graph, including after mute.
  function burst(freq, q, duration, volume, delay = 0, type = 'bandpass', output = master) {
    const start = ctx.currentTime + delay;
    const source = noiseSource(), filter = ctx.createBiquadFilter(), gain = ctx.createGain();
    filter.type = type;
    filter.frequency.value = freq;
    filter.Q.value = q;
    gain.gain.setValueAtTime(.00001, start);
    gain.gain.exponentialRampToValueAtTime(Math.max(.00002, volume), start + .006);
    gain.gain.exponentialRampToValueAtTime(.00001, start + duration);
    source.connect(filter).connect(gain).connect(output);
    source.onended = () => { source.disconnect(); filter.disconnect(); gain.disconnect(); };
    source.start(start, Math.random() * 2);
    source.stop(start + duration + .02);
  }

  function tone(freq, duration, volume, delay = 0, endFreq = freq, output = master, type = 'sine') {
    const start = ctx.currentTime + delay;
    const source = ctx.createOscillator(), gain = ctx.createGain();
    source.type = type;
    source.frequency.setValueAtTime(freq, start);
    source.frequency.exponentialRampToValueAtTime(Math.max(20, endFreq), start + duration);
    gain.gain.setValueAtTime(.00001, start);
    gain.gain.exponentialRampToValueAtTime(Math.max(.00002, volume), start + .004);
    gain.gain.exponentialRampToValueAtTime(.00001, start + duration);
    source.connect(gain).connect(output);
    source.onended = () => { source.disconnect(); gain.disconnect(); };
    source.start(start);
    source.stop(start + duration + .02);
  }

  function setup() {
    const Constructor = globalThis.AudioContext || globalThis.webkitAudioContext;
    if (!Constructor) { failed = true; return; }
    ctx = new Constructor();
    master = ctx.createGain();
    master.gain.value = muted ? 0 : .6;
    const limiter = ctx.createDynamicsCompressor();
    limiter.threshold.value = -14;
    limiter.knee.value = 12;
    limiter.ratio.value = 8;
    master.connect(limiter).connect(ctx.destination);
    noise = ctx.createBuffer(1, ctx.sampleRate * 4, ctx.sampleRate);
    const samples = noise.getChannelData(0);
    for (let i = 0; i < samples.length; i++) samples[i] = Math.random() * 2 - 1;

    ambience = ctx.createGain();
    ambience.gain.value = 1;
    ambience.connect(master);
    const air = noiseSource(), airFilter = ctx.createBiquadFilter(), airGain = ctx.createGain();
    air.loop = true;
    airFilter.type = 'lowpass'; airFilter.frequency.value = 430;
    airGain.gain.value = .018;
    air.connect(airFilter).connect(airGain).connect(ambience);
    // Slow, irregular-feeling breath, below the water and footsteps.
    const breath = ctx.createOscillator(), depth = ctx.createGain();
    breath.frequency.value = .071; depth.gain.value = .006;
    breath.connect(depth).connect(airGain.gain);
    breath.start(); air.start();

    const water = noiseSource();
    water.loop = true;
    waterFilter = ctx.createBiquadFilter();
    waterFilter.type = 'bandpass'; waterFilter.Q.value = .65; waterFilter.frequency.value = 1800;
    waterGain = ctx.createGain(); waterGain.gain.value = .012;
    waterPan = typeof ctx.createStereoPanner === 'function' ? ctx.createStereoPanner() : ctx.createGain();
    water.connect(waterFilter).connect(waterGain).connect(waterPan).connect(ambience);
    water.start();
  }

  function unlock() {
    if (failed) return Promise.resolve();
    if (pending) return pending;
    try {
      if (!ctx) setup();
      if (!ctx) return Promise.resolve();
      pending = Promise.resolve(ctx.resume()).catch(() => {}).finally(() => { pending = undefined; });
      return pending;
    } catch (_) {
      // Unsupported/blocked contexts are silent; unlock never rejects into the game.
      failed = true;
      if (ctx) { try { Promise.resolve(ctx.close()).catch(() => {}); } catch (_) {} }
      return Promise.resolve();
    }
  }

  function setMuted(value) {
    muted = !!value;
    if (ctx && master && !failed && ctx.state !== 'closed') tune(master.gain, muted ? 0 : .6, .025);
  }

  function playFootstep(surface = 'oak') {
    if (!ready() || ctx.currentTime - lastStep < .105) return;
    lastStep = ctx.currentTime;
    const r = .92 + Math.random() * .16;
    if (surface === 'rug') {
      burst(320 * r, .6, .13, .095);
      tone(65 * r, .09, .045, 0, 43);
    } else if (surface === 'terracotta') {
      tone(165 * r, .075, .12, 0, 95);
      burst(2200 * r, 1.1, .055, .14);
      burst(1100, .8, .065, .055, .065);
    } else {
      tone(104 * r, .14, .14, 0, 62);
      tone(235 * r, .055, .04);
      burst(730 * r, .8, .075, .10);
    }
  }

  function playInteract(kind) {
    if (!ready()) return;
    switch (kind) {
      case 'door':
        for (let i = 0; i < 4; i++) {
          tone(310 + i * 67, .16, .06, i * .065, 270 + i * 35);
          burst(1500, 2, .055, .11, i * .065);
        }
        tone(77, .85, .095, .1, 51, master, 'triangle');
        burst(190, 3, .8, .14, .1);
        break;
      case 'brass':
        // Inharmonic resonances of a struck metal object, not a musical phrase.
        [571, 883, 1397, 2131].forEach((f, i) => tone(f, 1.1 - i * .16, .07 / (i + 1)));
        burst(3400, .8, .025, .045);
        break;
      case 'water':
        burst(1300, .5, .5, .23);
        burst(2900, .7, .23, .075, .08);
        [0, .09, .21, .35].forEach((t, i) => tone(660 - i * 83, .12, .055 / (i + 1), t, 250 - i * 30));
        break;
      case 'paper':
        [0, .085, .19, .31].forEach((t, i) => burst(1900 + i * 400, .5, .11, i % 2 ? .10 : .16, t));
        burst(420, .7, .13, .06, .39);
        break;
      case 'copper':
        [231, 497, 823, 1267].forEach((f, i) => tone(f, .65 - i * .10, .12 / (i + 1)));
        burst(1200, 1, .045, .11);
        break;
      default: break;
    }
  }

  function update(dt, playerPos, troughPos = { x: 3.05, z: .75 }, speed = 0, surface = 'oak') {
    if (!ready()) { stride = 0; return; }
    const step = clamp(Number.isFinite(dt) ? dt : 0, 0, .1);
    const x = Number.isFinite(playerPos?.x) ? playerPos.x : 0;
    const z = Number.isFinite(playerPos?.z) ? playerPos.z : 0;
    const tx = Number.isFinite(troughPos?.x) ? troughPos.x : 3.05;
    const tz = Number.isFinite(troughPos?.z) ? troughPos.z : .75;
    distance = Math.hypot(tx - x, tz - z);
    const proximity = 1 / (1 + .38 * distance * distance);
    tune(waterGain.gain, .009 + proximity * .095);
    tune(waterFilter.frequency, 850 + proximity * 2350);
    // World-X stereo cue: this API has no camera heading. Distance stays accurate.
    pan = clamp((tx - x) / 6, -.75, .75);
    if (waterPan.pan) tune(waterPan.pan, pan);
    const hidden = typeof document !== 'undefined' && document.hidden;
    tune(ambience.gain, hidden ? 0 : 1, .2);
    if (hidden) { stride = 0; return; }
    drip -= step;
    if (drip <= 0) {
      drip = .09 + Math.random() * .29;
      tone(1150 + Math.random() * 750, .05 + Math.random() * .07,
        .008 + proximity * .022, 0, 450 + Math.random() * 260, waterPan);
    }
    const velocity = clamp(Number.isFinite(speed) ? speed : 0, 0, 12);
    if (velocity < .12) { stride = 0; return; }
    stride += velocity * step;
    if (stride >= .86) { stride %= .86; playFootstep(surface); }
  }

  return { unlock, setMuted, isMuted: () => muted, update, playFootstep, playInteract };
}
