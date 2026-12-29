// SOLAR BREAK — Main Game Loop & Module Orchestrator
// Owned by Neon (Captain · Filament)

import { FIGHTERS, ARENAS } from './fighters.js';
import { CombatEngine, createInitialState } from './combat.js';
import { GameRenderer } from './renderer.js';
import { SoundEngine } from './audio.js';
import { GameUI } from './ui.js';
import { InputManager } from './input.js';
import { FighterAI } from './ai.js';

const canvas = document.getElementById('game-canvas');
const uiRoot = document.getElementById('ui-root');

const sound = new SoundEngine();
const renderer = new GameRenderer(canvas);
const input = new InputManager();
const ai = new FighterAI('arcade');
const combat = new CombatEngine(sound);
const state = createInitialState();

let vsTimer = 0;
let pendingMatchConfig = {
  mode: 'arcade',
  p1Id: 'kaze',
  p2Id: 'volt',
  arenaId: 'rooftop-kiln',
  difficulty: 'arcade'
};

function unlockAudioOnce() {
  sound.unlock();
}
window.addEventListener('pointerdown', unlockAudioOnce, { once: true });
window.addEventListener('keydown', unlockAudioOnce, { once: true });

const ui = new GameUI(uiRoot, {
  onStartMode(mode) {
    sound.unlock();
    sound.playSfx('menuConfirm');
    pendingMatchConfig.mode = mode;
    state.mode = mode;
    state.screen = 'select';
  },
  onSelectConfirm({ p1Id, p2Id, arenaId, difficulty }) {
    sound.unlock();
    sound.playSfx('menuConfirm');
    pendingMatchConfig = {
      mode: state.mode,
      p1Id: p1Id || 'kaze',
      p2Id: p2Id || 'volt',
      arenaId: arenaId || 'rooftop-kiln',
      difficulty: difficulty || 'arcade'
    };
    ai.setDifficulty(pendingMatchConfig.difficulty);
    combat.startMatch(state, pendingMatchConfig);
    state.screen = 'vs';
    vsTimer = 95;
  },
  onResume() {
    sound.playSfx('menuConfirm');
    state.paused = false;
  },
  onPause() {
    if (state.screen === 'fight') {
      state.paused = !state.paused;
      sound.playSfx(state.paused ? 'menuBack' : 'menuConfirm');
    }
  },
  onRestart() {
    sound.playSfx('menuConfirm');
    if (state.screen === 'victory' && state.mode === 'arcade' && state.winnerSlot === 0) {
      const advanced = combat.startNextArcadeStage(state);
      if (advanced) {
        state.screen = 'vs';
        vsTimer = 95;
        return;
      }
    }
    combat.startMatch(state, pendingMatchConfig);
    state.screen = 'vs';
    vsTimer = 80;
  },
  onQuitToSelect() {
    sound.playSfx('menuBack');
    sound.stopMusic();
    state.paused = false;
    state.screen = 'select';
  },
  onQuitToTitle() {
    sound.playSfx('menuBack');
    sound.stopMusic();
    state.paused = false;
    state.screen = 'title';
  },
  onToggleMute() {
    sound.unlock();
    sound.setMuted(!sound.isMuted());
  },
  renderPortrait(ctx, fighterId, x, y, w, h, facing = 1) {
    if (typeof renderer.renderPortrait === 'function') {
      renderer.renderPortrait(ctx, fighterId, x, y, w, h, facing);
    }
  }
});

// Expose read-only/QA hooks for automated Chromium verification
window.__SOLAR_BREAK__ = {
  state,
  FIGHTERS,
  ARENAS,
  startQuickMatch(opts = {}) {
    sound.unlock();
    pendingMatchConfig = {
      mode: opts.mode || 'cpu',
      p1Id: opts.p1Id || 'kaze',
      p2Id: opts.p2Id || 'volt',
      arenaId: opts.arenaId || 'rooftop-kiln',
      difficulty: opts.difficulty || 'arcade'
    };
    ai.setDifficulty(pendingMatchConfig.difficulty);
    combat.startMatch(state, pendingMatchConfig);
    state.screen = 'fight';
    state.phase = 'fighting';
    state.bannerText = '';
    sound.startMusic(state.arenaId, false);
  }
};

let lastTs = performance.now();
let accumulator = 0;
const STEP_MS = 1000 / 60;
let musicIntense = false;

function tick(now) {
  const dt = Math.min(50, now - lastTs);
  lastTs = now;
  accumulator += dt;

  while (accumulator >= STEP_MS) {
    const frameInput = input.poll();
    state.gamepadsConnected = frameInput.gamepadsConnected || 0;

    if (frameInput.nav.confirm || frameInput.p1.lp || frameInput.p1.hp) {
      sound.unlock();
    }

    if (state.screen === 'title' || state.screen === 'select') {
      // Gentle background demo animation on canvas behind menus
      state.time += 1 / 60;
      if (state.screen === 'title') {
        state.fighters[0].x = 410;
        state.fighters[1].x = 870;
        state.fighters[0].action = 'idle';
        state.fighters[1].action = 'idle';
        state.fighters[0].actionTimer += 1;
        state.fighters[1].actionTimer += 1;
      }
      ui.update(state, frameInput.nav);
    } else if (state.screen === 'vs') {
      state.time += 1 / 60;
      vsTimer -= 1;
      ui.update(state, frameInput.nav);
      if (vsTimer <= 0 || frameInput.nav.confirm) {
        state.screen = 'fight';
        musicIntense = false;
        sound.startMusic(state.arenaId, false);
      }
    } else if (state.screen === 'fight') {
      const toggledPause = frameInput.nav.pause;
      if (toggledPause) {
        state.paused = !state.paused;
        sound.playSfx(state.paused ? 'menuBack' : 'menuConfirm');
      }
      if (!state.paused) {
        const p2Inp = state.mode === 'local2p'
          ? frameInput.p2
          : (state.mode === 'training' ? createEmptyInput() : ai.decide(state, 1));
        combat.step(state, frameInput.p1, p2Inp);

        const shouldBeIntense = state.round === 3 || state.fighters[0].hp < state.fighters[0].maxHp * 0.28 || state.fighters[1].hp < state.fighters[1].maxHp * 0.28;
        if (shouldBeIntense && !musicIntense) {
          musicIntense = true;
          sound.startMusic(state.arenaId, true);
        }
      }
      const uiNav = toggledPause ? { ...frameInput.nav, back: false, confirm: false } : frameInput.nav;
      ui.update(state, uiNav);
    } else if (state.screen === 'victory') {
      state.time += 1 / 60;
      state.fighters.forEach(f => { f.actionTimer += 1; });
      ui.update(state, frameInput.nav);
    }

    accumulator -= STEP_MS;
  }

  renderer.render(state);
  requestAnimationFrame(tick);
}

function createEmptyInput() {
  return {
    left: false, right: false, up: false, down: false,
    lp: false, hp: false, lk: false, hk: false,
    special: false, superBtn: false, block: false, dash: false, throwBtn: false,
    lpHeld: false, hpHeld: false, blockHeld: false, qcf: false
  };
}

requestAnimationFrame(tick);
