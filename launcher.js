/**
 * Living Room Launcher — Xbox Controller & Keyboard Navigation
 */
(function () {
  'use strict';

  const CATALOG = window.LIVING_ROOM_CATALOG || [];
  if (!CATALOG.length) return;

  const STORAGE_KEY = 'livingRoomLauncher.lastId';

  const shellEl = document.getElementById('app-shell');
  const ambientEl = document.getElementById('ambient-bg');
  const heroSlotEl = document.getElementById('hero-slot');
  const gridEl = document.getElementById('exp-grid');
  const modalEl = document.getElementById('controls-modal');
  const veilEl = document.getElementById('launch-veil');
  const padPillEl = document.getElementById('pad-pill');
  const padStatusEl = document.getElementById('pad-status');

  const benchIdx = Math.max(0, CATALOG.findIndex((item) => item.bench));
  const ordered = [
    CATALOG[benchIdx],
    ...CATALOG.filter((_, i) => i !== benchIdx)
  ];

  let selectedIdx = 0;
  let lastGridCol = 0;
  let modalOpen = false;
  let launching = false;
  let audioCtx = null;

  function playTone(freq, duration = 0.048, gainVal = 0.036) {
    try {
      const Ctx = window.AudioContext || window.webkitAudioContext;
      if (!Ctx) return;
      if (!audioCtx) audioCtx = new Ctx();
      if (audioCtx.state === 'suspended') audioCtx.resume().catch(() => {});
      const osc = audioCtx.createOscillator();
      const gain = audioCtx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(freq, audioCtx.currentTime);
      gain.gain.setValueAtTime(gainVal, audioCtx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.0001, audioCtx.currentTime + duration);
      osc.connect(gain);
      gain.connect(audioCtx.destination);
      osc.start();
      osc.stop(audioCtx.currentTime + duration);
    } catch (_) {}
  }

  function escapeHtml(str) {
    return String(str)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  function render() {
    const hero = ordered[0];
    heroSlotEl.innerHTML = `
      <button class="hero-card" data-idx="0" type="button"
        style="--card-accent: ${hero.accent}; --card-glow: ${hero.glow};">
        <div class="hero-media">
          <img src="${hero.coverUrl}" alt="${escapeHtml(hero.title)}"
            style="object-position: ${hero.objectPosition || '50% 50%'};">
        </div>
        <div class="hero-body">
          <div class="hero-eyebrow">
            <span class="bench-pill">${escapeHtml(hero.badge || 'On the Bench')}</span>
            <span class="meta-tag">${escapeHtml(hero.platforms)}</span>
          </div>
          <h1 class="hero-title">${escapeHtml(hero.title)}</h1>
          <p class="hero-desc">${escapeHtml(hero.heroSummary || hero.description)}</p>
          <div class="hero-cta-row">
            <span class="cta-primary">
              <span class="chip chip-a">A</span>
              <span>Launch Experience</span>
            </span>
            <span class="cta-secondary" data-open-controls="0">
              <span class="chip chip-x">X</span>
              <span>Controls</span>
            </span>
          </div>
        </div>
        <div class="accent-strip"></div>
      </button>
    `;

    const rest = ordered.slice(1);
    document.getElementById('shelf-count').textContent = `${ordered.length} Experiences Ready`;

    gridEl.innerHTML = rest.map((item, offset) => {
      const idx = offset + 1;
      return `
        <button class="exp-card" data-idx="${idx}" type="button"
          style="--card-accent: ${item.accent}; --card-glow: ${item.glow}; --img-scale: ${item.coverScale || 1};">
          <img class="exp-img" src="${item.coverUrl}" alt="${escapeHtml(item.title)}"
            style="object-position: ${item.objectPosition || '50% 50%'};">
          <div class="exp-scrim"></div>
          <div class="exp-top">
            <span class="exp-tag">${escapeHtml(item.category)}</span>
            <span class="exp-launch-pill">
              <span class="chip chip-a">A</span>
              <span>Launch</span>
            </span>
          </div>
          <div class="exp-bottom">
            <div class="exp-title">${escapeHtml(item.title)}</div>
            <div class="exp-sub">${escapeHtml(item.subtitle)}</div>
          </div>
          <div class="accent-strip"></div>
        </button>
      `;
    }).join('');

    getAllCards().forEach((card) => {
      const idx = Number(card.dataset.idx);
      card.addEventListener('mouseenter', () => {
        if (!modalOpen && !launching) select(idx);
      });
      card.addEventListener('click', (e) => {
        if (e.target.closest('[data-open-controls]')) {
          e.stopPropagation();
          select(idx, true);
          openModal();
          return;
        }
        select(idx, true);
        launchSelected();
      });
    });
  }

  function getAllCards() {
    return Array.from(document.querySelectorAll('[data-idx]'));
  }

  function getGridCols() {
    const cards = Array.from(gridEl.querySelectorAll('.exp-card'));
    if (cards.length < 2) return 1;
    const y0 = cards[0].getBoundingClientRect().top;
    let cols = 1;
    for (let i = 1; i < cards.length; i++) {
      if (Math.abs(cards[i].getBoundingClientRect().top - y0) < 20) cols++;
      else break;
    }
    return cols;
  }

  function select(idx, silent = false) {
    const next = (idx + ordered.length) % ordered.length;
    if (!silent && next !== selectedIdx) playTone(next === 0 ? 480 : 410);
    selectedIdx = next;

    if (selectedIdx > 0) {
      const cols = Math.max(1, getGridCols());
      lastGridCol = (selectedIdx - 1) % cols;
    }

    const item = ordered[selectedIdx];
    try { sessionStorage.setItem(STORAGE_KEY, item.id); } catch (_) {}

    getAllCards().forEach((el) => {
      const isSelected = Number(el.dataset.idx) === selectedIdx;
      el.classList.toggle('selected', isSelected);
      if (isSelected && window.innerWidth <= 960) {
        el.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
      }
    });

    document.documentElement.style.setProperty('--active-accent', item.accent);
    document.documentElement.style.setProperty('--active-glow', item.glow);
    ambientEl.style.background = item.bgTint;

    document.getElementById('dock-title').textContent = item.title;
    document.getElementById('dock-sub').textContent = `${item.platforms} · ${item.subtitle}`;
    document.getElementById('dock-hints').innerHTML = (item.quickHints || []).map(([k, label]) => `
      <span class="hint-item">
        <span class="hint-key">${escapeHtml(k)}</span>
        <span>${escapeHtml(label)}</span>
      </span>
    `).join('');
  }

  function moveHorizontal(dir) {
    select(selectedIdx + dir);
  }

  function moveVertical(dir) {
    const cols = Math.max(1, getGridCols());
    if (dir > 0) {
      // Down
      if (selectedIdx === 0) {
        const target = Math.min(ordered.length - 1, 1 + Math.min(lastGridCol, cols - 1));
        select(target);
      } else {
        const next = selectedIdx + cols;
        if (next < ordered.length) select(next);
      }
    } else {
      // Up
      if (selectedIdx === 0) return;
      const prev = selectedIdx - cols;
      if (prev >= 1) select(prev);
      else select(0);
    }
  }

  function openModal() {
    const item = ordered[selectedIdx];
    document.getElementById('modal-title').textContent = item.title;
    document.getElementById('modal-meta').textContent = `${item.category} · ${item.platforms}`;
    document.getElementById('modal-desc').textContent = item.description;
    document.getElementById('modal-makers').textContent = `Built by ${item.makers}`;
    document.getElementById('modal-rows').innerHTML = (item.controls || []).map(([action, binding]) => `
      <div class="modal-row">
        <span>${escapeHtml(action)}</span>
        <strong>${escapeHtml(binding)}</strong>
      </div>
    `).join('');
    modalOpen = true;
    modalEl.classList.add('open');
    playTone(520, 0.05, 0.03);
    resetPadEdges();
  }

  function closeModal() {
    modalOpen = false;
    modalEl.classList.remove('open');
    playTone(320, 0.045, 0.03);
    resetPadEdges();
  }

  function launchSelected() {
    if (launching) return;
    const item = ordered[selectedIdx];
    if (!item || !item.url) return;
    launching = true;
    modalOpen = false;
    modalEl.classList.remove('open');

    playTone(560, 0.075, 0.042);
    setTimeout(() => playTone(840, 0.11, 0.038), 55);

    document.getElementById('veil-title').textContent = item.title;
    veilEl.classList.add('active');

    setTimeout(() => {
      window.location.href = item.url;
    }, 180);
  }

  function toggleFullscreen() {
    if (!document.fullscreenElement) {
      (shellEl.requestFullscreen || document.documentElement.requestFullscreen).call(shellEl).catch(() => {});
    } else {
      document.exitFullscreen().catch(() => {});
    }
  }

  function updateFsLabel() {
    document.getElementById('fs-label').textContent = document.fullscreenElement ? 'Exit Fullscreen' : 'Fullscreen';
  }

  // UI Buttons
  document.getElementById('btn-controls').addEventListener('click', openModal);
  document.getElementById('btn-fs').addEventListener('click', toggleFullscreen);
  document.getElementById('btn-dock-launch').addEventListener('click', launchSelected);
  document.getElementById('btn-modal-close').addEventListener('click', closeModal);
  document.getElementById('btn-modal-launch').addEventListener('click', launchSelected);
  modalEl.addEventListener('click', (e) => {
    if (e.target === modalEl) closeModal();
  });
  document.addEventListener('fullscreenchange', updateFsLabel);

  // Keyboard support
  window.addEventListener('keydown', (e) => {
    if (launching) return;
    if (modalOpen) {
      if (e.key === 'Escape' || e.key === 'Backspace' || e.key === 'b' || e.key === 'B') {
        e.preventDefault();
        closeModal();
      } else if (e.key === 'Enter' || e.key === ' ') {
        e.preventDefault();
        launchSelected();
      }
      return;
    }

    if (e.key === 'ArrowRight' || e.key === 'd' || e.key === 'D') { e.preventDefault(); moveHorizontal(1); }
    else if (e.key === 'ArrowLeft' || e.key === 'a' || e.key === 'A') { e.preventDefault(); moveHorizontal(-1); }
    else if (e.key === 'ArrowDown' || e.key === 's' || e.key === 'S') { e.preventDefault(); moveVertical(1); }
    else if (e.key === 'ArrowUp' || e.key === 'w' || e.key === 'W') { e.preventDefault(); moveVertical(-1); }
    else if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); launchSelected(); }
    else if (e.key === 'x' || e.key === 'X' || e.key === 'i' || e.key === 'I') { e.preventDefault(); openModal(); }
    else if (e.key === 'f' || e.key === 'F' || e.key === 'y' || e.key === 'Y') { e.preventDefault(); toggleFullscreen(); }
  });

  // Xbox Gamepad Polling
  let prevPad = { LEFT: true, RIGHT: true, UP: true, DOWN: true, A: true, B: true, X: true, Y: true, LB: true, RB: true };
  let lastRepeat = 0;

  function resetPadEdges() {
    prevPad = { LEFT: true, RIGHT: true, UP: true, DOWN: true, A: true, B: true, X: true, Y: true, LB: true, RB: true };
  }

  function isBtnDown(gp, idx) {
    const b = gp.buttons && gp.buttons[idx];
    if (!b) return false;
    return typeof b === 'number' ? b > 0.45 : Boolean(b.pressed || b.value > 0.5);
  }

  function getValidPads() {
    if (!navigator.getGamepads) return [];
    const raw = navigator.getGamepads();
    const out = [];
    for (let i = 0; i < raw.length; i++) {
      const gp = raw[i];
      if (gp && gp.connected !== false && gp.buttons && gp.buttons.length >= 8) out.push(gp);
    }
    return out;
  }

  function cleanPadName(raw) {
    if (!raw) return 'Xbox Controller';
    const l = raw.toLowerCase();
    if (l.includes('series') || l.includes('0b12') || l.includes('0b13')) return 'Xbox Series';
    if (l.includes('one') || l.includes('02ea') || l.includes('02fd')) return 'Xbox One';
    if (l.includes('360') || l.includes('028e')) return 'Xbox 360';
    if (l.includes('xbox') || l.includes('xinput')) return 'Xbox Pad';
    return raw.replace(/\s*\(.*?\)\s*/g, ' ').trim().slice(0, 18) || 'Controller';
  }

  function pollGamepad() {
    const pads = getValidPads();
    if (pads.length >= 2) {
      padPillEl.classList.add('online');
      padStatusEl.textContent = `1P ${cleanPadName(pads[0].id)} · 2P Ready`;
    } else if (pads.length === 1) {
      padPillEl.classList.add('online');
      padStatusEl.textContent = `${cleanPadName(pads[0].id)} Connected`;
    } else {
      padPillEl.classList.remove('online');
      padStatusEl.textContent = 'Ready for Xbox Controller';
    }

    if (!launching && pads.length > 0 && document.hasFocus()) {
      const gp = pads[0];
      const axX = gp.axes[0] || 0;
      const axY = gp.axes[1] || 0;
      const cur = {
        LEFT: isBtnDown(gp, 14) || axX < -0.4,
        RIGHT: isBtnDown(gp, 15) || axX > 0.4,
        UP: isBtnDown(gp, 12) || axY < -0.4,
        DOWN: isBtnDown(gp, 13) || axY > 0.4,
        A: isBtnDown(gp, 0),
        B: isBtnDown(gp, 1),
        X: isBtnDown(gp, 2),
        Y: isBtnDown(gp, 3),
        LB: isBtnDown(gp, 4),
        RB: isBtnDown(gp, 5)
      };

      const now = performance.now();
      if (modalOpen) {
        if (cur.B && !prevPad.B) closeModal();
        else if (cur.A && !prevPad.A) launchSelected();
      } else {
        if (cur.LEFT && (!prevPad.LEFT || now - lastRepeat > 205)) { moveHorizontal(-1); lastRepeat = now; }
        else if (cur.RIGHT && (!prevPad.RIGHT || now - lastRepeat > 205)) { moveHorizontal(1); lastRepeat = now; }
        else if (cur.UP && (!prevPad.UP || now - lastRepeat > 205)) { moveVertical(-1); lastRepeat = now; }
        else if (cur.DOWN && (!prevPad.DOWN || now - lastRepeat > 205)) { moveVertical(1); lastRepeat = now; }

        if (cur.LB && !prevPad.LB) select(0);
        if (cur.RB && !prevPad.RB) moveHorizontal(1);
        if (cur.A && !prevPad.A) launchSelected();
        if (cur.X && !prevPad.X) openModal();
        if (cur.Y && !prevPad.Y) toggleFullscreen();
      }

      prevPad = cur;
    }

    requestAnimationFrame(pollGamepad);
  }

  // Handle Xbox Edge Back-button bfcache restores cleanly
  window.addEventListener('pageshow', () => {
    launching = false;
    veilEl.classList.remove('active');
    resetPadEdges();
  });

  window.addEventListener('focus', resetPadEdges);

  // Boot
  render();
  let startIdx = 0;
  try {
    const savedId = sessionStorage.getItem(STORAGE_KEY);
    if (savedId) {
      const found = ordered.findIndex((item) => item.id === savedId);
      if (found >= 0) startIdx = found;
    }
  } catch (_) {}
  select(startIdx, true);
  updateFsLabel();
  pollGamepad();
})();
