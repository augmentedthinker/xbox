/**
 * Multi-Console Xbox-First Dual Controller Engine
 * Supports NES (Nestopia), SNES Fighter & Adventure (Snes9x), and Sega Genesis (Genesis Plus GX)
 *
 * - Automatically active on load for Xbox 360 / One / Series X|S / Standard Gamepads (1P & 2P)
 * - Filters ghost/virtual <8-button devices so the real Xbox controller always takes P1
 * - Bridges D-Pad AND Left Analog Stick with SOCD neutral cleaning
 * - NES Contra Turbo-Fire on Y (~15Hz clean pulse)
 * - Built-in Xbox Quick Menu chord: Hold BACK + START (350ms) OR press L3 + R3
 * - Cleanly terminates EmulatorJS's built-in GamepadHandler loop (zero double-inputs)
 */
(function () {
  'use strict';

  // RetroPad / EmulatorJS simulateInput button indices
  const RP = {
    A: 0,       // NES A · SNES A · Genesis C
    X: 1,       // SNES X
    SELECT: 2,  // Select / Mode
    START: 3,   // Start
    UP: 4,
    DOWN: 5,
    LEFT: 6,
    RIGHT: 7,
    B: 8,       // NES B · SNES B · Genesis B
    Y: 9,       // SNES Y · Genesis A
    L: 10,      // SNES L
    R: 11       // SNES R
  };

  const PROFILES = {
    nes: {
      defaultLayout: 'natural',
      layouts: {
        natural: {
          name: 'Xbox Natural',
          short: 'A Jump · X/B Fire · Y Turbo',
          buttons: {
            A: [0],          // Xbox A -> NES A (Jump)
            B: [2, 1],       // Xbox X or B -> NES B (Fire)
            SELECT: [8],     // Back / View
            START: [9]       // Start / Menu
          },
          turboButtons: {
            B: [3]           // Xbox Y -> Rapid-fire NES B
          }
        },
        classic: {
          name: 'Classic Nintendo',
          short: 'B Jump · A Fire · Y Turbo',
          buttons: {
            A: [1],          // Xbox B -> NES A (Jump)
            B: [0, 2],       // Xbox A or X -> NES B (Fire)
            SELECT: [8],
            START: [9]
          },
          turboButtons: {
            B: [3]
          }
        }
      }
    },

    'snes-fighter': {
      defaultLayout: 'modern',
      layouts: {
        modern: {
          name: 'Xbox 6-Button',
          short: 'X·Y·RB Punches / A·B·RT Kicks',
          buttons: {
            Y: [2],          // X -> Light Punch
            X: [3],          // Y -> Medium Punch
            L: [5, 4],       // RB (or LB) -> Heavy Punch
            B: [0],          // A -> Light Kick
            A: [1],          // B -> Medium Kick
            R: [7, 6],       // RT (or LT) -> Heavy Kick
            SELECT: [8],
            START: [9]
          }
        },
        classic: {
          name: 'Classic SNES',
          short: 'X·Y·LB Punches / A·B·RB Kicks',
          buttons: {
            Y: [2],
            X: [3],
            L: [4, 6],
            B: [0],
            A: [1],
            R: [5, 7],
            SELECT: [8],
            START: [9]
          }
        }
      }
    },

    'snes-adventure': {
      defaultLayout: 'diamond',
      layouts: {
        diamond: {
          name: 'SNES Diamond (1:1)',
          short: 'X Sword · A Dash · B Act · Y Item',
          buttons: {
            Y: [2],          // Xbox X (left) -> SNES Y (Sword)
            B: [0],          // Xbox A (bottom) -> SNES B (Dash / Lift)
            A: [1],          // Xbox B (right) -> SNES A (Interact / Run)
            X: [3],          // Xbox Y (top) -> SNES X (Map / Item)
            L: [4, 6],
            R: [5, 7],
            SELECT: [8],
            START: [9]
          }
        }
      }
    },

    genesis: {
      defaultLayout: 'three-btn',
      layouts: {
        'three-btn': {
          name: 'Genesis 3-Button',
          short: 'X·A·B Jump / Spin Dash · START Pause',
          buttons: {
            Y: [2],          // Xbox X -> Genesis A (index 9)
            B: [0],          // Xbox A -> Genesis B (index 8)
            A: [1],          // Xbox B -> Genesis C (index 0)
            X: [3],          // Xbox Y -> Genesis X / Extra
            SELECT: [8],     // Back -> Mode
            START: [9]       // Start -> Start
          }
        }
      }
    },

    sms: {
      defaultLayout: 'natural',
      layouts: {
        natural: {
          name: 'SMS Natural',
          short: 'A Btn 2 · X/B Btn 1 · Y Turbo · START Pause',
          buttons: {
            A: [0],          // Xbox A -> SMS Button 2 (Jump / Secondary)
            B: [2, 1],       // Xbox X or B -> SMS Button 1 (Fire / Start)
            START: [9],      // Start -> Console Pause
            SELECT: [8]
          },
          turboButtons: {
            B: [3]           // Xbox Y -> Turbo Button 1 (great for shmups!)
          }
        },
        classic: {
          name: 'SMS Classic 1/2',
          short: 'A Btn 1 · B Btn 2 · Y Turbo · START Pause',
          buttons: {
            B: [0, 2],       // Xbox A or X -> SMS Button 1
            A: [1],          // Xbox B -> SMS Button 2
            START: [9],
            SELECT: [8]
          },
          turboButtons: {
            B: [3]
          }
        }
      }
    }
  };

  class XboxArcadeController {
    constructor(options = {}) {
      this.profileKey = options.profile && PROFILES[options.profile] ? options.profile : 'snes-adventure';
      this.profile = PROFILES[this.profileKey];

      const storedLayout = localStorage.getItem(`xbox_layout_${this.profileKey}`);
      this.layoutKey = (storedLayout && this.profile.layouts[storedLayout])
        ? storedLayout
        : this.profile.defaultLayout;

      this.deadzone = 0.30;
      this.swapped = false;
      this.menuOpen = false;

      this.onStatusChange = options.onStatusChange || (() => {});
      this.onMenuToggle = options.onMenuToggle || (() => {});
      this.onMenuNav = options.onMenuNav || (() => {});

      this.prevState = [this._emptyState(), this._emptyState()];
      this.prevMenuNav = { UP: false, DOWN: false, LEFT: false, RIGHT: false, A: false, B: false };
      this.lastNavRepeat = 0;

      // Menu chord state (Back+Start held 350ms, or L3+R3 click)
      this.chordStartAt = 0;
      this.chordFired = false;
      this.stickChordDown = false;

      this.assignedIndices = [null, null];
      this.connectedIds = ['', ''];
      this.ejsGamepadTerminated = false;
      this.audioUnlocked = false;
      this.rafId = null;

      window.addEventListener('gamepadconnected', () => this.refreshAssignments());
      window.addEventListener('gamepaddisconnected', () => this.refreshAssignments());
    }

    _emptyState() {
      return {
        UP: 0, DOWN: 0, LEFT: 0, RIGHT: 0,
        Y: 0, X: 0, L: 0, B: 0, A: 0, R: 0,
        SELECT: 0, START: 0
      };
    }

    hasMultipleLayouts() {
      return Object.keys(this.profile.layouts).length > 1;
    }

    getLayout() {
      return this.profile.layouts[this.layoutKey];
    }

    toggleLayout() {
      const keys = Object.keys(this.profile.layouts);
      if (keys.length < 2) return;
      const next = keys[(keys.indexOf(this.layoutKey) + 1) % keys.length];
      this.layoutKey = next;
      try { localStorage.setItem(`xbox_layout_${this.profileKey}`, next); } catch (_) {}
      this.releaseAll();
      this.onStatusChange(this.getStatus());
    }

    setMenuOpen(open) {
      const next = Boolean(open);
      if (this.menuOpen === next) return;
      this.menuOpen = next;
      if (next) this.releaseAll();
      this.prevMenuNav = { UP: true, DOWN: true, LEFT: true, RIGHT: true, A: true, B: true };
    }

    swapPlayers() {
      this.swapped = !this.swapped;
      this.releaseAll();
      this.refreshAssignments();
    }

    getRawGamepads() {
      if (!navigator.getGamepads) return [];
      const list = navigator.getGamepads();
      const active = [];
      for (let i = 0; i < list.length; i++) {
        const gp = list[i];
        if (gp && gp.connected !== false && gp.buttons && gp.buttons.length >= 8) {
          active.push(gp);
        }
      }
      return active;
    }

    refreshAssignments() {
      const pads = this.getRawGamepads();
      let p1 = pads[0] || null;
      let p2 = pads[1] || null;

      if (this.swapped && p1 && p2) {
        [p1, p2] = [p2, p1];
      } else if (this.swapped && p1 && !p2) {
        this.swapped = false;
      }

      const nextIndices = [p1 ? p1.index : null, p2 ? p2.index : null];
      const nextIds = [p1 ? this._cleanName(p1.id) : '', p2 ? this._cleanName(p2.id) : ''];

      if (
        nextIndices[0] !== this.assignedIndices[0] ||
        nextIndices[1] !== this.assignedIndices[1] ||
        nextIds[0] !== this.connectedIds[0] ||
        nextIds[1] !== this.connectedIds[1]
      ) {
        this.releaseAll();
        this.assignedIndices = nextIndices;
        this.connectedIds = nextIds;
        this.onStatusChange(this.getStatus());
      }
    }

    _cleanName(raw) {
      if (!raw) return 'Xbox Controller';
      const lower = raw.toLowerCase();
      if (lower.includes('360') || lower.includes('028e')) return 'Xbox 360';
      if (lower.includes('series') || lower.includes('0b12') || lower.includes('0b13')) return 'Xbox Series';
      if (lower.includes('one') || lower.includes('02ea') || lower.includes('02fd')) return 'Xbox One';
      if (lower.includes('xbox') || lower.includes('xinput')) return 'Xbox Pad';
      return raw.replace(/\s*\(.*?\)\s*/g, ' ').trim().slice(0, 20) || 'Gamepad';
    }

    getStatus() {
      return {
        profileKey: this.profileKey,
        layoutKey: this.layoutKey,
        layout: this.getLayout(),
        swapped: this.swapped,
        players: [
          { slot: 0, connected: this.assignedIndices[0] !== null, name: this.connectedIds[0] },
          { slot: 1, connected: this.assignedIndices[1] !== null, name: this.connectedIds[1] }
        ]
      };
    }

    _takeOwnershipFromEmulatorJS() {
      if (this.ejsGamepadTerminated) return;
      if (window.EJS_emulator && window.EJS_emulator.gamepad && typeof window.EJS_emulator.gamepad.terminate === 'function') {
        window.EJS_emulator.gamepad.terminate();
        this.ejsGamepadTerminated = true;
      }
    }

    _unlockAudio() {
      if (this.audioUnlocked) return;
      if (window.EJS_emulator && window.EJS_emulator.audioContext) {
        if (window.EJS_emulator.audioContext.state === 'suspended') {
          window.EJS_emulator.audioContext.resume().catch(() => {});
        }
        this.audioUnlocked = true;
      }
    }

    _isPressed(gp, btnIdx) {
      const btn = gp.buttons[btnIdx];
      if (!btn) return false;
      if (typeof btn === 'number') return btn > 0.25;
      if (btnIdx === 6 || btnIdx === 7) return btn.pressed || btn.value > 0.25;
      return Boolean(btn.pressed || btn.value > 0.5);
    }

    _readDirections(gp) {
      const axX = gp.axes[0] || 0;
      const axY = gp.axes[1] || 0;
      const dz = this.deadzone;
      let UP = (this._isPressed(gp, 12) || axY < -dz) ? 1 : 0;
      let DOWN = (this._isPressed(gp, 13) || axY > dz) ? 1 : 0;
      let LEFT = (this._isPressed(gp, 14) || axX < -dz) ? 1 : 0;
      let RIGHT = (this._isPressed(gp, 15) || axX > dz) ? 1 : 0;
      if (LEFT && RIGHT) { LEFT = 0; RIGHT = 0; }
      if (UP && DOWN) { UP = 0; DOWN = 0; }
      return { UP, DOWN, LEFT, RIGHT };
    }

    _readPlayerState(gp, now) {
      const s = this._emptyState();
      if (!gp) return s;

      const dirs = this._readDirections(gp);
      s.UP = dirs.UP; s.DOWN = dirs.DOWN; s.LEFT = dirs.LEFT; s.RIGHT = dirs.RIGHT;

      const layout = this.getLayout();
      for (const [rpBtn, indices] of Object.entries(layout.buttons)) {
        for (let i = 0; i < indices.length; i++) {
          if (this._isPressed(gp, indices[i])) {
            s[rpBtn] = 1;
            break;
          }
        }
      }

      // Optional turbo pulse (e.g., Y rapid fire in Contra at ~15Hz)
      if (layout.turboButtons) {
        const turboOn = (Math.floor(now / 34) % 2) === 0;
        for (const [rpBtn, indices] of Object.entries(layout.turboButtons)) {
          if (s[rpBtn]) continue;
          for (let i = 0; i < indices.length; i++) {
            if (this._isPressed(gp, indices[i])) {
              s[rpBtn] = turboOn ? 1 : 0;
              break;
            }
          }
        }
      }

      return s;
    }

    _sendInput(playerSlot, rpBtn, value) {
      const gm = window.EJS_emulator && window.EJS_emulator.gameManager;
      if (gm && typeof gm.simulateInput === 'function') {
        try {
          gm.simulateInput(playerSlot, RP[rpBtn], value);
        } catch (_) {}
      }
    }

    releaseAll() {
      for (let p = 0; p < 2; p++) {
        const prev = this.prevState[p];
        for (const btn of Object.keys(prev)) {
          if (prev[btn] !== 0) {
            prev[btn] = 0;
            this._sendInput(p, btn, 0);
          }
        }
      }
    }

    _checkMenuChord(gp, now) {
      if (!gp) return false;

      // Chord 1: Hold Back (8) + Start (9) for 350ms
      const backStart = this._isPressed(gp, 8) && this._isPressed(gp, 9);
      if (backStart) {
        if (!this.chordStartAt) this.chordStartAt = now;
        if (!this.chordFired && (now - this.chordStartAt) >= 350) {
          this.chordFired = true;
          this.onMenuToggle();
          return true;
        }
      } else {
        this.chordStartAt = 0;
        this.chordFired = false;
      }

      // Chord 2: Click L3 (10) + R3 (11) together
      const sticks = this._isPressed(gp, 10) && this._isPressed(gp, 11);
      if (sticks && !this.stickChordDown) {
        this.stickChordDown = true;
        this.onMenuToggle();
        return true;
      } else if (!sticks) {
        this.stickChordDown = false;
      }
      return false;
    }

    _handleMenuNavigation(gp, now) {
      if (!gp) return;
      const dirs = this._readDirections(gp);
      const cur = {
        UP: Boolean(dirs.UP),
        DOWN: Boolean(dirs.DOWN),
        LEFT: Boolean(dirs.LEFT),
        RIGHT: Boolean(dirs.RIGHT),
        A: this._isPressed(gp, 0) || this._isPressed(gp, 9),
        B: this._isPressed(gp, 1) || this._isPressed(gp, 8)
      };

      for (const dir of ['UP', 'DOWN', 'LEFT', 'RIGHT']) {
        if (cur[dir] && (!this.prevMenuNav[dir] || now - this.lastNavRepeat > 185)) {
          this.onMenuNav(dir);
          this.lastNavRepeat = now;
        }
      }
      if (cur.A && !this.prevMenuNav.A) this.onMenuNav('CONFIRM');
      if (cur.B && !this.prevMenuNav.B) this.onMenuNav('BACK');
      this.prevMenuNav = cur;
    }

    tick() {
      const now = performance.now();
      this._takeOwnershipFromEmulatorJS();
      this.refreshAssignments();

      const raw = navigator.getGamepads ? navigator.getGamepads() : [];
      const p1Idx = this.assignedIndices[0];
      const p1Pad = p1Idx !== null ? raw[p1Idx] : null;

      if (p1Pad) {
        this._checkMenuChord(p1Pad, now);
      }

      if (this.menuOpen) {
        this._handleMenuNavigation(p1Pad, now);
        this.rafId = requestAnimationFrame(() => this.tick());
        return;
      }

      for (let p = 0; p < 2; p++) {
        const idx = this.assignedIndices[p];
        if (idx === null) continue;
        const gp = raw[idx];
        if (!gp || !gp.connected) continue;

        const next = this._readPlayerState(gp, now);
        const prev = this.prevState[p];

        for (const btn of Object.keys(next)) {
          if (next[btn] !== prev[btn]) {
            if (next[btn] === 1) this._unlockAudio();
            prev[btn] = next[btn];
            this._sendInput(p, btn, next[btn]);
          }
        }
      }

      this.rafId = requestAnimationFrame(() => this.tick());
    }

    start() {
      if (this.rafId !== null) return;
      this.refreshAssignments();
      this.onStatusChange(this.getStatus());
      this.tick();
    }

    stop() {
      if (this.rafId !== null) {
        cancelAnimationFrame(this.rafId);
        this.rafId = null;
      }
      this.releaseAll();
    }
  }

  window.XboxArcadeController = XboxArcadeController;
})();
