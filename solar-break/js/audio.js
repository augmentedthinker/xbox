// Original SOLAR BREAK procedural score and foley.
// Sunny / Sol · gpt-6.1-sol · requested Web Audio workflow; no sampled music.
export class SoundEngine {
  constructor() {
    this.ctx = null;
    this.muted = false;
    this.wanted = null;
    this.timer = null;
    this.voices = new Set();
    this.lastSfx = new Map();
    this.step = 0;
    this.next = 0;
    this.visibilityHandler = () => {
      if (document.hidden) this.halt();
      else if (this.wanted && !this.muted) this.begin();
    };
    document.addEventListener('visibilitychange', this.visibilityHandler);
  }
  unlock() {
    try {
      if (!this.ctx) {
        const Context = globalThis.AudioContext || globalThis.webkitAudioContext;
        if (!Context) return Promise.resolve(false);
        this.ctx = new Context({latencyHint:'interactive'});
        const c = this.ctx;
        this.master = c.createGain();
        this.master.gain.value = this.muted ? 0 : .72;
        const limiter = c.createDynamicsCompressor();
        limiter.threshold.value = -12; limiter.knee.value = 8; limiter.ratio.value = 12;
        limiter.attack.value = .002; limiter.release.value = .12;
        this.music = c.createGain(); this.music.gain.value = .26;
        this.sfx = c.createGain(); this.sfx.gain.value = .7;
        this.music.connect(this.master); this.sfx.connect(this.master);
        this.master.connect(limiter); limiter.connect(c.destination);
        this.noiseBuffer = c.createBuffer(1, c.sampleRate, c.sampleRate);
        const samples = this.noiseBuffer.getChannelData(0);
        let seed = 0x534f4c;
        for (let i = 0; i < samples.length; i++) { seed = (1664525 * seed + 1013904223) >>> 0; samples[i] = seed / 2147483648 - 1; }
      }
      return this.ctx.resume().then(() => { if (this.wanted && !this.muted) this.begin(); return this.ctx.state === 'running'; }).catch(() => false);
    } catch { return Promise.resolve(false); }
  }
  setMuted(muted) {
    this.muted = !!muted;
    if (this.master) this.master.gain.setTargetAtTime(this.muted ? 0 : .72, this.ctx.currentTime, .018);
    if (this.muted) this.halt(); else if (this.wanted) this.begin();
  }
  isMuted() { return this.muted; }
  startMusic(arenaId, intense = false) {
    const id = `${arenaId}:${!!intense}`;
    if (this.wanted?.id === id && this.timer) return;
    this.halt();
    this.wanted = {id, arenaId, intense:!!intense};
    this.step = 0;
    this.begin();
  }
  stopMusic() { this.wanted = null; this.halt(); }
  halt() {
    if (this.timer) clearInterval(this.timer);
    this.timer = null;
    for (const v of this.voices) if (v.bus === this.music) { try { v.source.stop(); } catch {} }
  }
  begin() {
    if (!this.ctx || this.ctx.state !== 'running' || this.muted || document.hidden || !this.wanted || this.timer) return;
    this.next = this.ctx.currentTime + .035;
    const tick = () => {
      if (!this.wanted || this.muted || document.hidden || this.ctx.state !== 'running') { this.halt(); return; }
      if (this.next < this.ctx.currentTime - .15) this.next = this.ctx.currentTime + .02;
      let scheduled = 0;
      while (this.next < this.ctx.currentTime + .13 && scheduled++ < 8) {
        this.scoreStep(this.step++, this.next);
        this.next += 60 / (this.wanted.intense ? 154 : 126) / 4;
      }
    };
    tick(); this.timer = setInterval(tick, 30);
  }
  remember(source, nodes, bus) {
    const entry = {source, bus}; this.voices.add(entry);
    source.onended = () => { this.voices.delete(entry); for (const node of [source, ...nodes]) { try { node.disconnect(); } catch {} } };
  }
  tone(freq, at, duration, volume = .2, type = 'sine', bus = this.sfx, endFreq = null, pan = 0) {
    if (!this.ctx || this.voices.size > 110) return;
    const c = this.ctx, source = c.createOscillator(), gain = c.createGain();
    source.type = type; source.frequency.setValueAtTime(Math.max(16,freq),at);
    if (endFreq != null) source.frequency.exponentialRampToValueAtTime(Math.max(16,endFreq),at + duration);
    gain.gain.setValueAtTime(.0001,at); gain.gain.exponentialRampToValueAtTime(Math.max(.0002,volume),at + .004);
    gain.gain.exponentialRampToValueAtTime(.0001,at + duration);
    source.connect(gain);
    const nodes = [gain];
    if (c.createStereoPanner && pan) { const p = c.createStereoPanner(); p.pan.value = Math.max(-1,Math.min(1,pan)); gain.connect(p); p.connect(bus); nodes.push(p); }
    else gain.connect(bus);
    this.remember(source,nodes,bus); source.start(at); source.stop(at + duration + .015);
  }
  noise(at, duration, volume = .2, frequency = 1800, type = 'bandpass', bus = this.sfx, endFreq = null) {
    if (!this.ctx || this.voices.size > 110) return;
    const c = this.ctx, source = c.createBufferSource(), gain = c.createGain(), filter = c.createBiquadFilter();
    source.buffer = this.noiseBuffer; source.loop = true;
    filter.type = type; filter.Q.value = .8; filter.frequency.setValueAtTime(frequency,at);
    if (endFreq) filter.frequency.exponentialRampToValueAtTime(endFreq,at + duration);
    gain.gain.setValueAtTime(.0001,at); gain.gain.exponentialRampToValueAtTime(Math.max(.0002,volume),at+.003); gain.gain.exponentialRampToValueAtTime(.0001,at+duration);
    source.connect(filter); filter.connect(gain); gain.connect(bus);
    this.remember(source,[filter,gain],bus); source.start(at); source.stop(at+duration+.02);
  }
  scoreStep(step, at) {
    // An original 8-bar rhythm/harmony cycle. Arena changes register and voicing.
    const {arenaId,intense} = this.wanted;
    const storm = arenaId === 'thunder-citadel', bar = Math.floor(step / 16) % 8, beat = step % 16;
    const roots = storm ? [38,38,43,41,38,45,41,36] : [33,33,40,38,33,36,38,31];
    const root = roots[bar], hz = midi => 440 * 2 ** ((midi-69)/12), bus = this.music;
    if ([0,6,8,11].includes(beat) || intense && beat === 14) {
      this.tone(145,at,.17,.63,'sine',bus,42);
      this.noise(at,.025,.12,3600,'highpass',bus);
    }
    if (beat === 4 || beat === 12) {
      this.noise(at,.13,.32,1900,'bandpass',bus,650);
      this.tone(185,at,.07,.17,'triangle',bus,95);
      this.noise(at+.014,.08,.12,4800,'highpass',bus);
    }
    if (beat % 2 === 0 || intense || bar === 7 && beat > 11) this.noise(at,.035,.065 + (beat % 4 === 2 ? .035 : 0),6700,'highpass',bus);
    if ([0,3,6,8,10,14].includes(beat)) {
      const interval = beat === 14 ? 7 : beat === 10 ? 12 : 0;
      this.tone(hz(root+interval),at,.16,.23,'sawtooth',bus,hz(root+interval-.06));
      this.tone(hz(root-12+interval),at,.2,.16,'sine',bus);
    }
    if ([2,7,13].includes(beat)) {
      const voicing = storm ? [12,19,26] : [12,15,22];
      voicing.forEach((n,i) => this.tone(hz(root+n),at+i*.009,.18,.052,'triangle',bus,null,(i-1)*.45));
    }
    // Sparse metallic replies leave headroom for impact sounds.
    if (bar % 2 && [5,10,15].includes(beat)) {
      const offset = [19,26,15][[5,10,15].indexOf(beat)];
      this.tone(hz(root+offset+12),at,.11,.047,'square',bus,null,storm ? .4 : -.4);
    }
    if (bar === 7 && beat >= 12) this.noise(at,.045,.13,2200 + beat*180,'bandpass',bus);
  }
  playSfx(name, opts = {}) {
    if (!this.ctx || this.ctx.state !== 'running' || this.muted || document.hidden) return;
    const at = this.ctx.currentTime + .002;
    if (at - (this.lastSfx.get(name) ?? -100) < .024) return;
    this.lastSfx.set(name, at);
    const pan = Number.isFinite(opts.pan) ? opts.pan : Number.isFinite(opts.x) ? (opts.x/640-1)*.65 : 0;
    const t = (f,d,v=.2,type='sine',end=null,delay=0) => this.tone(f,at+delay,d,v,type,this.sfx,end,pan);
    const n = (d,v=.2,f=1800,type='bandpass',end=null,delay=0) => this.noise(at+delay,d,v,f,type,this.sfx,end);
    switch (name) {
      case 'menuMove': t(620,.045,.08,'square',460); break;
      case 'menuConfirm': t(450,.09,.13,'triangle'); t(900,.13,.12,'triangle',null,.055); break;
      case 'menuBack': t(380,.1,.1,'triangle',170); break;
      case 'whooshLight': n(.075,.16,2800,'bandpass',700); break;
      case 'whooshHeavy': n(.15,.27,3600,'bandpass',260); t(130,.1,.13,'triangle',55); break;
      case 'hitLight': t(170,.09,.45,'sine',52); n(.065,.37,1350,'bandpass',450); break;
      case 'hitHeavy': t(105,.23,.7,'sine',31); t(260,.08,.2,'triangle',70); n(.16,.52,1800,'lowpass',180); n(.025,.22,5200,'highpass'); break;
      case 'block': [870,1327,2249].forEach((f,i) => t(f,.09+i*.025,.13,'sine',f*.82)); n(.045,.15,3800,'highpass'); break;
      case 'throw': n(.12,.28,1100,'lowpass',180); t(135,.24,.6,'sine',34); break;
      case 'jump': n(.09,.1,600,'bandpass',2300); t(180,.075,.1,'triangle',410); break;
      case 'land': n(.09,.2,700,'lowpass',180); t(75,.1,.23,'sine',35); break;
      case 'dash': n(.16,.25,3600,'bandpass',450); break;
      case 'projectile': t(140,.32,.26,'sawtooth',600); n(.36,.29,650,'bandpass',4000); break;
      case 'beam': t(65,.65,.31,'sawtooth',180); t(71,.6,.17,'sawtooth',210); n(.7,.4,1000,'bandpass',3800); break;
      case 'teleport': t(1100,.16,.16,'sine',90); t(180,.14,.14,'triangle',1200,.12); n(.17,.12,6200,'highpass'); break;
      case 'superFlash': t(70,.8,.65,'sine',22); t(1300,.35,.17,'sawtooth',90); n(.55,.4,6000,'bandpass',160); break;
      case 'ko': t(120,.75,.55,'sine',24); n(.55,.36,2600,'lowpass',120); [440,330,207.65].forEach((f,i)=>t(f,.4,.17,'sawtooth',f*.96,i*.18)); break;
      case 'roundStart': [230,345,460].forEach((f,i)=>t(f,.15,.15,'triangle',null,i*.12)); break;
      case 'fight': t(90,.25,.44,'sine',34); n(.2,.3,3200,'bandpass',340); t(660,.16,.16,'square',330); break;
      case 'victory': [261.63,392,466.16,523.25,698.46].forEach((f,i)=>t(f,.35,.14,'triangle',null,i*.12)); break;
      case 'combo': t(650 + Math.min(16,opts.count || 2)*35,.12,.12,'triangle',1100); break;
      default: break;
    }
  }
  destroy() {
    this.stopMusic();
    document.removeEventListener('visibilitychange',this.visibilityHandler);
    for (const v of this.voices) { try { v.source.stop(); } catch {} }
    this.ctx?.close().catch(() => {});
  }
}
