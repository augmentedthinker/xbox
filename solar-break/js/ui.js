import { FIGHTERS, ARENAS } from './fighters.js';

const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const list = data => Array.isArray(data) ? data : Object.values(data || {});
const clamp = v => Math.max(0, Math.min(100, Number(v) || 0));
const CSS = `
.sb-ui{position:absolute;inset:0;color:#fff5de;font-family:system-ui,sans-serif;pointer-events:none;overflow:hidden;--sun:#ffb23e;--ice:#55e6ef;font-weight:650}
.sb-ui *{box-sizing:border-box}.sb-ui button{font:inherit;color:inherit;cursor:pointer;pointer-events:auto}.sb-ui button:focus-visible{outline:3px solid white;outline-offset:3px}.sb-ui .sb-panel{position:absolute;inset:0;display:flex;flex-direction:column;justify-content:center;align-items:center;padding:3%;background:linear-gradient(120deg,#090f20f0,#18162ad9 60%,#4c2019cc);pointer-events:auto;overflow:auto}
.sb-ui h1,.sb-ui h2,.sb-ui h3,.sb-ui p{margin:0}.sb-ui .sb-kicker{color:var(--sun);letter-spacing:.22em;text-transform:uppercase;font-size:clamp(10px,1.3vw,20px)}.sb-ui h1{font-size:clamp(38px,8vw,116px);line-height:.9;letter-spacing:-.075em;font-style:italic;text-shadow:5px 5px #a7361d}.sb-ui h1 span{color:var(--sun)}.sb-ui h2{font-size:clamp(23px,3.4vw,46px);text-transform:uppercase;font-style:italic}.sb-ui .sb-sub{color:#c7d1dd;margin:12px 0 22px;font-size:clamp(12px,1.6vw,23px)}
.sb-ui .sb-menu{display:grid;gap:8px;width:min(540px,85%)}.sb-ui .sb-choice{border:1px solid #a8bed34d;background:#111b2edc;padding:12px 22px;text-align:left;border-radius:3px;transition:background .1s;min-height:44px}.sb-ui .sb-choice small{display:block;font-size:.65em;color:#b4c4d6;margin-top:2px}.sb-ui .sb-choice.sb-active,.sb-ui .sb-choice:hover{background:#50331d;border-color:var(--sun);box-shadow:inset 5px 0 var(--sun)}.sb-ui .sb-choice.sb-active:before{content:'› ';color:var(--sun)}.sb-ui .sb-hint{color:#bfcddd;font-size:clamp(10px,1.3vw,18px);margin-top:18px;text-align:center}.sb-ui kbd{font-family:inherit;color:white;background:#35435c;padding:2px 6px;border-radius:4px;white-space:nowrap}.sb-ui .sb-footer{margin-top:14px;font-size:clamp(9px,1vw,14px);color:#a5b2c7;text-align:center}
.sb-ui .sb-select{justify-content:flex-start;padding-top:3%;gap:12px}.sb-ui .sb-select-grid{width:min(1100px,96%);display:grid;grid-template-columns:1fr 1fr;gap:12px}.sb-ui .sb-fighter{position:relative;min-width:0;background:linear-gradient(145deg,#1d273b,#080e1d);border:2px solid var(--fighter);padding:15px;overflow:hidden}.sb-ui .sb-fighter:after{content:attr(data-letter);position:absolute;right:0;top:0;opacity:.06;line-height:1;font-weight:950;font-size:150px;pointer-events:none}.sb-ui .sb-fighter h3{font-size:clamp(23px,3vw,46px);color:var(--fighter);font-style:italic}.sb-ui .sb-fighter .sb-tag{color:#ced8e8;font-size:clamp(10px,1.2vw,18px)}.sb-ui .sb-player{font-size:clamp(11px,1.3vw,20px);letter-spacing:.1em;margin-bottom:8px}.sb-ui .sb-stat{display:flex;align-items:center;gap:8px;font-size:clamp(10px,1vw,15px);margin-top:6px}.sb-ui .sb-stat span{width:56px}.sb-ui .sb-stat i{display:block;width:55%;height:6px;background:#374258}.sb-ui .sb-stat b{display:block;height:100%;background:var(--fighter)}.sb-ui .sb-select .sb-menu{width:min(1100px,96%);grid-template-columns:1fr 1fr;gap:7px}.sb-ui .sb-select .sb-choice{padding:8px 14px;font-size:clamp(11px,1.5vw,21px)}.sb-ui .sb-controls{width:min(1100px,96%);background:#070d1bbb;border:1px solid #46516a;padding:10px 14px;color:#c6d3e1;font-size:clamp(10px,1.1vw,16px);line-height:1.65}.sb-ui .sb-controls strong{color:#ffca70}.sb-ui .sb-vs{display:grid;grid-template-columns:1fr auto 1fr;align-items:center;gap:4%;width:95%;text-align:center}.sb-ui .sb-vs strong{font-size:clamp(45px,9vw,140px);color:var(--sun);font-style:italic}.sb-ui .sb-vs h2{font-size:clamp(28px,5vw,80px)}
.sb-ui .sb-hud{position:absolute;top:3%;left:3%;right:3%;display:grid;grid-template-columns:1fr 90px 1fr;gap:16px}.sb-ui .sb-hud-side{min-width:0}.sb-ui .sb-hud-side.sb-right{text-align:right}.sb-ui .sb-name{font-size:clamp(13px,2vw,29px);font-style:italic;text-shadow:2px 2px black}.sb-ui .sb-hp{height:clamp(12px,2.5vw,32px);background:#1c1020;border:2px solid #fff1ca;position:relative;transform:skew(-12deg);overflow:hidden;box-shadow:0 3px 0 #0008}.sb-ui .sb-right .sb-hp{transform:skew(12deg)}.sb-ui .sb-hp i{position:absolute;inset:0 auto 0 0;display:block;width:100%;background:linear-gradient(#ffd78b,#f0842d)}.sb-ui .sb-right .sb-hp i{left:auto;right:0;background:linear-gradient(#a7ffff,#2bbed7)}.sb-ui .sb-hp i.sb-trail,.sb-ui .sb-right .sb-hp i.sb-trail{background:#f14154}.sb-ui .sb-meter{margin-top:8px;width:65%;height:12px;background:#101826;border:1px solid #677385;position:relative}.sb-ui .sb-right .sb-meter{margin-left:auto}.sb-ui .sb-meter i{display:block;height:100%;background:linear-gradient(90deg,#bd60ff,#ffb942);width:0}.sb-ui .sb-meter span{position:absolute;top:13px;left:0;font-size:clamp(9px,1vw,15px);color:#f6cfff}.sb-ui .sb-right .sb-meter span{left:auto;right:0}.sb-ui .sb-meter.sb-max{box-shadow:0 0 16px #ffe166;animation:sbPulse .7s infinite alternate}.sb-ui .sb-pips{margin-top:7px;letter-spacing:5px;color:#ffce64;font-size:18px}.sb-ui .sb-timer{text-align:center;font-size:clamp(28px,4.5vw,60px);font-weight:950;font-style:italic;line-height:1}.sb-ui .sb-timer small{display:block;font:700 clamp(8px,1vw,14px) system-ui;color:#c9c4be;margin-top:5px}.sb-ui .sb-timer.sb-danger{color:#ff6549;animation:sbPulse .5s infinite alternate}.sb-ui .sb-fight-tools{position:absolute;bottom:3%;left:3%;display:flex;gap:8px}.sb-ui .sb-fight-tools button{border:1px solid #a3b7d366;background:#0a1224bb;border-radius:3px;padding:6px 10px;font-size:clamp(10px,1.2vw,17px)}.sb-ui .sb-banner{position:absolute;top:39%;left:2%;right:2%;text-align:center;font-size:clamp(35px,7vw,100px);font-style:italic;font-weight:950;color:#ffe3a1;text-shadow:4px 4px #9b281e,0 0 40px #f6431d}.sb-ui .sb-combo{position:absolute;top:29%;left:5%;font-size:clamp(16px,3vw,42px);font-weight:950;font-style:italic;text-shadow:3px 3px #000}.sb-ui .sb-combo.sb-right{left:auto;right:5%;text-align:right}.sb-ui .sb-combo small{display:block;color:#ffd071;font-size:.55em;letter-spacing:.08em}.sb-ui .sb-pause{background:#060b18eb;gap:14px}.sb-ui .sb-moves{max-width:1000px;width:96%;display:grid;grid-template-columns:1fr 1fr;gap:12px}.sb-ui .sb-moves article{background:#182236;padding:12px;border:1px solid #59657a}.sb-ui .sb-moves h3{color:#ffbf56;font-size:clamp(16px,2vw,28px);margin-bottom:8px}.sb-ui .sb-moves p{font-size:clamp(11px,1.3vw,19px);line-height:1.7}.sb-ui .sb-quote{max-width:800px;text-align:center;margin:18px;font-size:clamp(16px,2.5vw,34px);font-style:italic;color:#f9d797}.sb-ui .sb-error{color:#ffc281;font-size:14px;min-height:20px}
@keyframes sbPulse{to{filter:brightness(1.5)}}@media(prefers-reduced-motion:reduce){.sb-ui *{animation:none!important;transition:none!important}}@media(max-width:600px){.sb-ui .sb-panel{padding:14px;justify-content:flex-start}.sb-ui .sb-panel:not(.sb-select){padding-top:12%}.sb-ui .sb-select{gap:8px}.sb-ui .sb-fighter{padding:9px}.sb-ui .sb-hud{grid-template-columns:1fr 46px 1fr;gap:8px}.sb-ui .sb-menu{width:95%}.sb-ui .sb-choice{padding:9px 12px}.sb-ui .sb-controls{line-height:1.5}.sb-ui .sb-sub{margin:12px 0}.sb-ui .sb-moves{grid-template-columns:1fr}.sb-ui .sb-vs{gap:8px}.sb-ui .sb-footer{font-size:9px}}`;

export class GameUI {
  constructor(rootEl, callbacks = {}) {
    this.root = rootEl;
    this.cb = callbacks;
    this.roster = list(FIGHTERS);
    this.arenas = list(ARENAS);
    this.choice = 0;
    this.picks = [0, 1];
    this.locks = [false, false];
    this.arena = 0;
    this.difficulty = 1;
    this.muted = false;
    this.moveList = false;
    this.key = '';
    this.root.classList.add('sb-ui');
    this.root.innerHTML = `<style>${CSS}</style><div class="sb-content"></div>`;
    this.content = this.root.querySelector('.sb-content');
    this.root.addEventListener('click', e => {
      const b = e.target.closest('button[data-action]');
      if (!b || !this.root.contains(b)) return;
      if (b.dataset.index != null) this.choice = Number(b.dataset.index);
      this.act(b.dataset.action, Number(b.dataset.value || 0));
    });
  }
  call(name, value) { this.cb[name]?.(value); }
  fighter(i) { return this.roster[((i % this.roster.length) + this.roster.length) % this.roster.length] || {}; }
  button(label, action, index, sub = '', value = 0) {
    return `<button type="button" class="sb-choice ${this.choice === index ? 'sb-active' : ''}" data-action="${action}" data-index="${index}" data-value="${value}" ${this.choice === index ? 'aria-current="true"' : ''}>${label}${sub ? `<small>${sub}</small>` : ''}</button>`;
  }
  update(state, nav = {}) {
    this.state = state;
    const key = `${state.screen}:${!!state.paused}`;
    if (key !== this.key) {
      const previous = this.key;
      this.key = key;
      this.choice = 0;
      this.moveList = false;
      if (state.screen === 'select' && !previous.startsWith('select')) this.locks = [false, false];
      this.render();
    }
    if (state.screen === 'fight' && !state.paused) { this.hud(state); return; }
    if (state.screen === 'vs') return;
    let changed = false;
    const count = state.screen === 'title' ? 5 : state.screen === 'select' ? 6 : state.screen === 'victory' ? 3 : 6;
    if (nav.up || nav.down) { this.choice = (this.choice + (nav.down ? 1 : -1) + count) % count; changed = true; }
    if (state.screen === 'select') {
      if (nav.left || nav.right) { this.adjust(nav.right ? 1 : -1); changed = true; }
      if (nav.p2Left || nav.p2Right) { this.picks[1] = (this.picks[1] + (nav.p2Right ? 1 : -1) + this.roster.length) % this.roster.length; this.locks[1] = false; changed = true; }
      if (nav.p2Confirm) { this.locks[1] = true; changed = true; }
    }
    if (nav.back) {
      if (state.screen === 'select') this.call('onQuitToTitle');
      else if (state.paused && this.moveList) { this.moveList = false; changed = true; }
      else if (state.paused) this.call('onResume');
    } else if (nav.confirm) {
      const actions = state.screen === 'title' ? ['arcade','cpu','local2p','training','mute'] : state.screen === 'select' ? ['pick0','pick1','arena','difficulty','begin','title'] : state.screen === 'victory' ? ['restart','select','title'] : ['resume','moves','restart','mute','select','title'];
      this.act(actions[this.choice]); changed = true;
    }
    if (changed && this.state === state) this.render();
  }
  adjust(delta) {
    if (this.choice < 2) { const i = this.choice; this.picks[i] = (this.picks[i] + delta + this.roster.length) % this.roster.length; this.locks[i] = false; }
    if (this.choice === 2) this.arena = (this.arena + delta + this.arenas.length) % this.arenas.length;
    if (this.choice === 3) this.difficulty = (this.difficulty + delta + 3) % 3;
  }
  act(action, value) {
    if (!action) return;
    if (['arcade','cpu','local2p','training'].includes(action)) this.call('onStartMode', action);
    else if (action === 'pick0' || action === 'pick1') { const i = Number(action.slice(-1)); this.locks[i] = true; this.choice = (i === 0 && this.state?.mode !== 'local2p') ? 4 : (i === 0 ? 1 : 4); }
    else if (action === 'cycle0' || action === 'cycle1') { this.choice = Number(action.slice(-1)); this.adjust(value || 1); }
    else if (action === 'arena' || action === 'difficulty') { this.choice = action === 'arena' ? 2 : 3; this.adjust(1); }
    else if (action === 'begin') {
      // Start also locks the CPU choice; both people must explicitly lock in local play.
      if (this.state.mode === 'local2p' && !this.locks.every(Boolean)) { this.notice = 'Lock both fighters before starting.'; this.render(); return; }
      this.notice = '';
      this.call('onSelectConfirm', {p1Id:this.fighter(this.picks[0]).id,p2Id:this.fighter(this.picks[1]).id,arenaId:this.arenas[this.arena]?.id || 'rooftop-kiln',difficulty:['rookie','arcade','champion'][this.difficulty]});
    } else if (action === 'resume') this.call('onResume');
    else if (action === 'restart') this.call('onRestart');
    else if (action === 'select') this.call('onQuitToSelect');
    else if (action === 'title') this.call('onQuitToTitle');
    else if (action === 'pause') this.call('onPause');
    else if (action === 'mute') { this.muted = !this.muted; this.call('onToggleMute'); }
    else if (action === 'moves') this.moveList = !this.moveList;
    this.render();
  }
  controls() { return `<div class="sb-controls"><strong>XBOX</strong> Stick / D-pad move · ↑ jump · ↓ crouch · X light punch · Y heavy punch · A light kick · B heavy kick · LB block · RB special (direction changes move) · LT dash · RT super · Start pause<br><strong>P1 KEYBOARD</strong> WASD move · J / K punches · U / I kicks · O special · L super · H / Shift block · Space jump<br><strong>P2 KEYBOARD</strong> Arrows move · , . (or Num 1/2) punches · / ; (or Num 4/5) kicks · ' (Num 6) special · [ (Num 3) super. Menu: ↑↓ row · ←→ change · Enter / A confirm · Esc / B back.</div>`; }
  card(i) {
    const f = this.fighter(this.picks[i]);
    const stats = f.stats || {};
    const value = key => { const n = Number(stats[key]) || 5; return clamp(n <= 10 ? n * 10 : n); };
    return `<article class="sb-fighter" style="--fighter:${esc(f.colors?.primary || '#ffbe4a')}" data-letter="${esc(f.name?.[0])}"><div style="display:flex;gap:12px;align-items:center"><canvas class="sb-portrait" data-portrait="${esc(f.id)}" data-facing="${i ? -1 : 1}" width="110" height="110" style="width:76px;height:76px;border:2px solid var(--fighter);background:#090d1a;flex:none;border-radius:3px"></canvas><div style="min-width:0;flex:1"><div class="sb-player">${i ? (this.state.mode === 'local2p' ? 'PLAYER 2' : 'CPU RIVAL') : 'PLAYER 1'} · ${this.locks[i] ? '✓ LOCKED' : 'CHOOSE YOUR FIGHTER'}</div><h3>${esc(f.name)}</h3><p class="sb-tag">${esc(f.title)} · ${esc(f.archetype)}</p></div></div>${['power','speed','range'].map(k => `<div class="sb-stat"><span>${k.toUpperCase()}</span><i><b style="width:${value(k)}%"></b></i></div>`).join('')}<div style="display:flex;gap:8px;margin-top:10px"><button class="sb-choice" aria-label="Previous fighter for player ${i+1}" data-action="cycle${i}" data-value="-1">◀</button><button class="sb-choice" data-action="pick${i}" data-index="${i}">${this.locks[i] ? 'LOCKED ✓' : 'LOCK IN'}</button><button class="sb-choice" aria-label="Next fighter for player ${i+1}" data-action="cycle${i}" data-value="1">▶</button></div></article>`;
  }
  render() {
    const s = this.state; if (!s) return;
    let html = '';
    if (s.screen === 'title') html = `<section class="sb-panel"><p class="sb-kicker">TEAM NEON PRESENTS · ORIGINAL ARCADE COMBAT</p><h1>SOLAR <span>BREAK</span></h1><p class="sb-sub">Four fighters. Two arenas. One last spark.</p><div class="sb-menu">${this.button('1P ARCADE','arcade',0,'Climb the ladder · rivals grow stronger')}${this.button('1P VS CPU','cpu',1,'Choose your opponent and difficulty')}${this.button('2P LOCAL','local2p',2,'Two controllers or shared keyboard')}${this.button('TRAINING','training',3,'Learn your moves with no time pressure')}${this.button(`SOUND ${this.muted ? 'OFF' : 'ON'}`,'mute',4)}</div><p class="sb-hint">↑ ↓ / D-pad navigate · <kbd>A / Enter</kbd> select</p><p class="sb-footer">Christopher + Neon · Helium · Sunny / Sol · Hydrogen<br>Controller input activates after a button press. Xbox console verification pending.</p></section>`;
    else if (s.screen === 'select') html = `<section class="sb-panel sb-select"><p class="sb-kicker">${esc(s.mode === 'local2p' ? 'COUCH VERSUS' : s.mode === 'training' ? 'TRAINING LAB' : s.mode === 'arcade' ? 'ARCADE LADDER' : 'VERSUS CPU')}</p><h2>Choose your spark</h2><div class="sb-select-grid">${this.card(0)}${this.card(1)}</div><div class="sb-menu">${this.button(`P1 · ${esc(this.fighter(this.picks[0]).name)} ${this.locks[0] ? '✓' : '↔'}`,'pick0',0)}${this.button(`P2 · ${esc(this.fighter(this.picks[1]).name)} ${this.locks[1] ? '✓' : '↔'}`,'pick1',1)}${this.button(`ARENA · ${esc(this.arenas[this.arena]?.name || this.arenas[this.arena]?.title || 'ROOFTOP KILN')}`,'arena',2,'← → change · click cycles')}${this.button(`DIFFICULTY · ${['ROOKIE','ARCADE','CHAMPION'][this.difficulty]}`,'difficulty',3,'← → change · click cycles')}${this.button('ENTER THE ARENA →','begin',4)}${this.button('BACK TO TITLE','title',5)}</div><p class="sb-error" role="status">${esc(this.notice || '')}</p>${this.controls()}</section>`;
    else if (s.screen === 'vs') html = `<section class="sb-panel"><p class="sb-kicker">${esc(this.arenas.find(a => a.id === s.arenaId)?.name || s.arenaId)}</p><div class="sb-vs"><div style="display:flex;flex-direction:column;align-items:center;gap:10px"><canvas class="sb-portrait" data-portrait="${esc(s.fighters?.[0]?.id || this.fighter(this.picks[0]).id)}" data-facing="1" width="180" height="180" style="width:140px;height:140px;border:3px solid ${esc(s.fighters?.[0]?.config?.colors?.primary || '#ffb23e')};background:#090d1a;border-radius:4px"></canvas><h2>${esc(s.fighters?.[0]?.config?.name || this.fighter(this.picks[0]).name)}</h2><p>${esc(s.fighters?.[0]?.config?.title)}</p></div><strong>VS</strong><div style="display:flex;flex-direction:column;align-items:center;gap:10px"><canvas class="sb-portrait" data-portrait="${esc(s.fighters?.[1]?.id || this.fighter(this.picks[1]).id)}" data-facing="-1" width="180" height="180" style="width:140px;height:140px;border:3px solid ${esc(s.fighters?.[1]?.config?.colors?.primary || '#55e6ef')};background:#090d1a;border-radius:4px"></canvas><h2>${esc(s.fighters?.[1]?.config?.name || this.fighter(this.picks[1]).name)}</h2><p>${esc(s.fighters?.[1]?.config?.title)}</p></div></div><p class="sb-sub">${s.mode === 'local2p' ? 'PLAYER 1 vs PLAYER 2' : 'A new challenger is waiting'}</p></section>`;
    else if (s.screen === 'fight') {
      html = `<div class="sb-hud">${this.hudSide(0)}<div class="sb-timer" data-timer>99<small>ROUND ${s.round || 1}</small></div>${this.hudSide(1)}</div><div class="sb-banner" data-banner></div><div class="sb-combo" data-combo="0"></div><div class="sb-combo sb-right" data-combo="1"></div><div class="sb-fight-tools"><button data-action="pause">Ⅱ PAUSE / MOVES</button><button data-action="mute">SOUND ${this.muted ? 'OFF' : 'ON'}</button></div>`;
      if (s.paused) html += `<section class="sb-panel sb-pause" role="dialog" aria-modal="true" aria-label="Pause and moves"><h2>${this.moveList ? 'Move list' : 'Paused'}</h2>${this.moveList ? this.moves(s) : ''}<div class="sb-menu">${this.button('RESUME','resume',0)}${this.button(this.moveList ? 'HIDE MOVE LIST' : 'MOVE LIST & CONTROLS','moves',1)}${this.button('RESTART MATCH','restart',2)}${this.button(`SOUND ${this.muted ? 'OFF' : 'ON'}`,'mute',3)}${this.button('CHARACTER SELECT','select',4)}${this.button('TITLE SCREEN','title',5)}</div></section>`;
    } else if (s.screen === 'victory') {
      const winner = s.fighters?.[s.winnerSlot];
      html = `<section class="sb-panel"><p class="sb-kicker">${s.winnerSlot == null ? 'EVENLY MATCHED' : 'VICTORY'}</p><h2>${esc(winner?.config?.name || 'DRAW')}${winner ? ' WINS' : ''}</h2><blockquote class="sb-quote">${esc(winner?.config?.winQuotes?.[0] || 'The next round is yours to write.')}</blockquote><div class="sb-menu">${this.button(s.mode === 'arcade' ? 'CONTINUE / REMATCH' : 'REMATCH','restart',0)}${this.button('CHARACTER SELECT','select',1)}${this.button('TITLE SCREEN','title',2)}</div><p class="sb-hint">D-pad / ↑ ↓ navigate · A / Enter confirm</p></section>`;
    }
    this.content.innerHTML = html;
    if (typeof this.cb.renderPortrait === 'function') {
      this.content.querySelectorAll('canvas[data-portrait]').forEach(c => {
        const ctx = c.getContext('2d');
        if (ctx) this.cb.renderPortrait(ctx, c.dataset.portrait, 0, 0, c.width, c.height, Number(c.dataset.facing || 1));
      });
    }
    if (s.screen === 'fight') this.hud(s);
  }
  hudSide(i) { return `<div class="sb-hud-side ${i ? 'sb-right' : ''}" data-side="${i}"><div class="sb-name"></div><div class="sb-hp" role="progressbar" aria-label="Player ${i+1} health" aria-valuemin="0" aria-valuemax="100"><i class="sb-trail"></i><i class="sb-life"></i></div><div class="sb-pips"></div><div class="sb-meter" role="progressbar" aria-label="Player ${i+1} super meter" aria-valuemin="0" aria-valuemax="100"><i></i><span>SUPER</span></div></div>`; }
  hud(s) {
    (s.fighters || []).forEach((f, i) => {
      const el = this.content.querySelector(`[data-side="${i}"]`); if (!el) return;
      const hp = clamp(f.hp / (f.maxHp || f.config?.stats?.maxHp || 1000) * 100);
      el.querySelector('.sb-name').textContent = `${i ? (s.mode === 'local2p' ? 'P2' : 'CPU') : 'P1'} · ${f.config?.name || f.id.toUpperCase()}`;
      el.querySelector('.sb-life').style.width = `${hp}%`;
      el.querySelector('.sb-trail').style.width = `${clamp((f.trailHp ?? f.hp) / (f.maxHp || 1000) * 100)}%`;
      el.querySelector('.sb-hp').setAttribute('aria-valuenow', Math.round(hp));
      el.querySelector('.sb-pips').textContent = '●'.repeat(Math.min(2, Math.max(0, f.roundsWon || 0))) + '○'.repeat(Math.max(0, 2-(f.roundsWon || 0)));
      const meter = el.querySelector('.sb-meter');
      meter.classList.toggle('sb-max', f.meter >= 100); meter.setAttribute('aria-valuenow', Math.round(clamp(f.meter)));
      meter.querySelector('i').style.width = `${clamp(f.meter)}%`; meter.querySelector('span').textContent = f.meter >= 100 ? 'MAX! · RT SUPER' : `SUPER ${Math.round(clamp(f.meter))}%`;
      const combo = this.content.querySelector(`[data-combo="${i}"]`), n = f.comboCount || 0;
      const label = n >= 12 ? 'SOLAR BREAK!' : n >= 8 ? 'CATASTROPHIC!' : n >= 5 ? 'RELENTLESS!' : n >= 3 ? 'BLAZING!' : 'TWO-HIT LINK';
      const text = n >= 2 && (f.comboTimer == null || f.comboTimer > 0) ? `${n} HITS<small>${label}</small>` : '';
      if (combo.innerHTML !== text) combo.innerHTML = text;
    });
    const timer = this.content.querySelector('[data-timer]');
    if (timer) { const t = s.mode === 'training' ? '∞' : String(Math.max(0, Math.ceil(s.roundTimer ?? 99))).padStart(2,'0'); const markup = `${t}<small>${s.round === 3 ? 'FINAL ROUND' : `ROUND ${s.round || 1}`}</small>`; if (timer.innerHTML !== markup) timer.innerHTML = markup; timer.classList.toggle('sb-danger', s.mode !== 'training' && s.roundTimer <= 10); }
    const banner = this.content.querySelector('[data-banner]'); if (banner) banner.textContent = s.bannerText || '';
  }
  moves(s) {
    return `<div class="sb-moves">${(s.fighters || []).map(f => `<article><h3>${esc(f.config?.name)}</h3>${[['lp','X / J','Light punch'],['hp','Y / K','Heavy punch'],['lk','A / U','Light kick'],['hk','B / I','Heavy kick'],['spNeutral','RB / O','Special'],['spForward','Forward + RB / O','Forward special'],['spUp','Up + RB / O','Rising special'],['superMove','RT / L · full meter','Super'],['throwMove','Close + punch & kick','Throw']].map(([key, input, fallback]) => `<p><b>${esc(input)}</b> · ${esc(f.config?.moves?.[key]?.name || fallback)}</p>`).join('')}</article>`).join('')}</div>${this.controls()}`;
  }
}
