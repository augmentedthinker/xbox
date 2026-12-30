/**
 * Fallback Web Audio Spatial Engine (used only if wren/READY.json is absent).
 * Synthesizes 3D helicopter rotor thump + turbine + night air + underwater muffle & breach splash.
 */
export function createMidnightAudio() {
  let ctx = null;
  let masterGain = null;
  let airFilter = null;
  let heliPanner = null;
  let rotorGain = null;
  let rotorLfo = null;
  let subGain = null;
  let airAmbGain = null;
  let muted = false;
  let unlocked = false;

  function makeNoiseBuffer(audioCtx, seconds = 2.0) {
    const len = Math.floor(audioCtx.sampleRate * seconds);
    const buf = audioCtx.createBuffer(1, len, audioCtx.sampleRate);
    const d = buf.getChannelData(0);
    let last = 0;
    for (let i = 0; i < len; i++) {
      const white = Math.random() * 2 - 1;
      last = (last + 0.06 * white) / 1.06;
      d[i] = last * 3.2;
    }
    return buf;
  }

  function unlock() {
    if (unlocked) {
      if (ctx && ctx.state === 'suspended') ctx.resume().catch(() => {});
      return;
    }
    const Ctx = window.AudioContext || window.webkitAudioContext;
    if (!Ctx) return;
    ctx = new Ctx();
    unlocked = true;

    masterGain = ctx.createGain();
    masterGain.gain.value = muted ? 0.0 : 0.78;
    masterGain.connect(ctx.destination);

    // Master water-surface lowpass filter (sweeps 320 Hz submerged <-> 18000 Hz open night air)
    airFilter = ctx.createBiquadFilter();
    airFilter.type = 'lowpass';
    airFilter.frequency.value = 18000;
    airFilter.Q.value = 0.85;
    airFilter.connect(masterGain);

    // 3D spatial panner for helicopter
    heliPanner = ctx.createPanner();
    heliPanner.panningModel = 'HRTF';
    heliPanner.distanceModel = 'inverse';
    heliPanner.refDistance = 5;
    heliPanner.maxDistance = 60;
    heliPanner.rolloffFactor = 1.1;
    heliPanner.connect(airFilter);

    // Helicopter rotor wash + rhythmic blade thump
    const noiseBuf = makeNoiseBuffer(ctx, 2.5);
    const rotorNoise = ctx.createBufferSource();
    rotorNoise.buffer = noiseBuf;
    rotorNoise.loop = true;

    const rotorBp = ctx.createBiquadFilter();
    rotorBp.type = 'bandpass';
    rotorBp.frequency.value = 140;
    rotorBp.Q.value = 0.9;

    rotorGain = ctx.createGain();
    rotorGain.gain.value = 0.45;

    const modGain = ctx.createGain();
    modGain.gain.value = 0.55;
    rotorLfo = ctx.createOscillator();
    rotorLfo.type = 'sine';
    rotorLfo.frequency.value = 11.2; // authentic 2-blade/4-blade thump cadence
    const lfoDepth = ctx.createGain();
    lfoDepth.gain.value = 0.42;
    rotorLfo.connect(lfoDepth);
    lfoDepth.connect(modGain.gain);
    rotorLfo.start();

    // Subtle turbine whine
    const turbine = ctx.createOscillator();
    turbine.type = 'sawtooth';
    turbine.frequency.value = 390;
    const turbFilter = ctx.createBiquadFilter();
    turbFilter.type = 'bandpass';
    turbFilter.frequency.value = 780;
    turbFilter.Q.value = 4.0;
    const turbGain = ctx.createGain();
    turbGain.gain.value = 0.032;
    turbine.connect(turbFilter);
    turbFilter.connect(turbGain);
    turbGain.connect(heliPanner);
    turbine.start();

    rotorNoise.connect(rotorBp);
    rotorBp.connect(modGain);
    modGain.connect(rotorGain);
    rotorGain.connect(heliPanner);
    rotorNoise.start();

    // Night rooftop air + water lap
    const airSrc = ctx.createBufferSource();
    airSrc.buffer = noiseBuf;
    airSrc.loop = true;
    const airHp = ctx.createBiquadFilter();
    airHp.type = 'bandpass';
    airHp.frequency.value = 620;
    airHp.Q.value = 0.7;
    airAmbGain = ctx.createGain();
    airAmbGain.gain.value = 0.08;
    airSrc.connect(airHp);
    airHp.connect(airAmbGain);
    airAmbGain.connect(airFilter);
    airSrc.start();

    // Submerged hydrophone stillness drone (bypass airFilter so underwater has warm depth)
    const subOsc = ctx.createOscillator();
    subOsc.type = 'sine';
    subOsc.frequency.value = 62;
    subGain = ctx.createGain();
    subGain.gain.value = 0.0;
    subOsc.connect(subGain);
    subGain.connect(masterGain);
    subOsc.start();
  }

  function triggerBreach(goingUnderwater) {
    if (!ctx || muted) return;
    const now = ctx.currentTime;
    const src = ctx.createBufferSource();
    src.buffer = makeNoiseBuffer(ctx, 0.45);
    const bp = ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.setValueAtTime(goingUnderwater ? 950 : 380, now);
    bp.frequency.exponentialRampToValueAtTime(goingUnderwater ? 220 : 1850, now + 0.36);
    bp.Q.value = 1.1;
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.001, now);
    g.gain.linearRampToValueAtTime(0.32, now + 0.04);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.42);
    src.connect(bp);
    bp.connect(g);
    g.connect(masterGain);
    src.start(now);
    src.stop(now + 0.44);
  }

  return {
    unlock,
    setMuted(m) {
      muted = Boolean(m);
      if (masterGain && ctx) {
        masterGain.gain.setTargetAtTime(muted ? 0.0 : 0.78, ctx.currentTime, 0.05);
      }
    },
    isMuted() {
      return muted;
    },
    triggerBreach,
    update(dt, params) {
      if (!ctx || !unlocked) return;
      const now = ctx.currentTime;
      const underwater = params.camY < 0.0;

      // Instant acoustic shift across Y = 0
      const targetFreq = underwater ? 290 : 18000;
      airFilter.frequency.setTargetAtTime(targetFreq, now, 0.045);

      const subTarget = underwater ? 0.12 : 0.0;
      subGain.gain.setTargetAtTime(subTarget, now, 0.08);

      const r = params.rotorIntensity ?? 0.4;
      rotorGain.gain.setTargetAtTime(0.28 + r * 0.62, now, 0.12);
      airAmbGain.gain.setTargetAtTime(underwater ? 0.015 : (0.07 + r * 0.14), now, 0.1);
      rotorLfo.frequency.setTargetAtTime(10.5 + r * 3.0, now, 0.2);

      // Update 3D listener & helicopter panner
      if (params.headPos && ctx.listener.positionX) {
        ctx.listener.positionX.setTargetAtTime(params.headPos.x, now, 0.03);
        ctx.listener.positionY.setTargetAtTime(params.headPos.y, now, 0.03);
        ctx.listener.positionZ.setTargetAtTime(params.headPos.z, now, 0.03);
        if (params.headForward && params.headUp) {
          ctx.listener.forwardX.setTargetAtTime(params.headForward.x, now, 0.03);
          ctx.listener.forwardY.setTargetAtTime(params.headForward.y, now, 0.03);
          ctx.listener.forwardZ.setTargetAtTime(params.headForward.z, now, 0.03);
          ctx.listener.upX.setTargetAtTime(params.headUp.x, now, 0.03);
          ctx.listener.upY.setTargetAtTime(params.headUp.y, now, 0.03);
          ctx.listener.upZ.setTargetAtTime(params.headUp.z, now, 0.03);
        }
      }
      if (params.heliPos && heliPanner.positionX) {
        heliPanner.positionX.setTargetAtTime(params.heliPos.x, now, 0.05);
        heliPanner.positionY.setTargetAtTime(params.heliPos.y, now, 0.05);
        heliPanner.positionZ.setTargetAtTime(params.heliPos.z, now, 0.05);
      }
    },
  };
}
