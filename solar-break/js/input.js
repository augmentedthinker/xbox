/**
 * SOLAR BREAK — Input Manager (`js/input.js`)
 *
 * Handles Xbox Edge / standard HTML5 Gamepad input, P1 & P2 keyboard fallbacks,
 * edge-triggered attack & menu navigation state, double-tap dash, Throw chord
 * detection (LP + LK), and a 14-frame quarter-circle-forward (QCF) motion detector.
 */

const DEADZONE = 0.32;
const QCF_WINDOW_FRAMES = 14;
const DOUBLE_TAP_WINDOW_FRAMES = 15;
const THROW_CHORD_WINDOW_FRAMES = 3;
const TRIGGER_THRESHOLD = 0.35;

const P1_KEY_MAP = {
  KeyA: 'left',
  KeyD: 'right',
  KeyW: 'up',
  Space: 'up',
  KeyS: 'down',
  KeyJ: 'lp',
  KeyK: 'hp',
  KeyU: 'lk',
  KeyI: 'hk',
  KeyO: 'special',
  KeyL: 'superBtn',
  ShiftLeft: 'block',
  KeyH: 'block',
  KeyQ: 'dash',
  KeyE: 'throwBtn',
};

const P2_KEY_MAP = {
  ArrowLeft: 'left',
  ArrowRight: 'right',
  ArrowUp: 'up',
  ArrowDown: 'down',
  Comma: 'lp',
  Numpad1: 'lp',
  Period: 'hp',
  Numpad2: 'hp',
  Slash: 'lk',
  Numpad4: 'lk',
  Semicolon: 'hk',
  Numpad5: 'hk',
  Quote: 'special',
  Numpad6: 'special',
  BracketLeft: 'superBtn',
  Numpad3: 'superBtn',
  BracketRight: 'block',
  ShiftRight: 'block',
  Numpad0: 'block',
  Backslash: 'dash',
  NumpadDecimal: 'dash',
  NumpadAdd: 'throwBtn',
};

const NAV_PREVENT_CODES = new Set([
  'Space',
  'ArrowUp',
  'ArrowDown',
  'ArrowLeft',
  'ArrowRight',
]);

function createEmptyPlayerInput() {
  return {
    left: false,
    right: false,
    up: false,
    down: false,
    lp: false,
    hp: false,
    lk: false,
    hk: false,
    special: false,
    superBtn: false,
    block: false,
    dash: false,
    throwBtn: false,
    lpHeld: false,
    hpHeld: false,
    blockHeld: false,
    qcf: false,
  };
}

function createSlotTracker() {
  return {
    prevButtons: {
      lp: false,
      hp: false,
      lk: false,
      hk: false,
      special: false,
      superBtn: false,
      dash: false,
      throwBtn: false,
    },
    lpPressAge: 99,
    lkPressAge: 99,
    dirHistory: [], // Array of { left, right, down } up to QCF_WINDOW_FRAMES
    tapState: {
      left: { prevHeld: false, releasedSinceFirst: false, age: 99 },
      right: { prevHeld: false, releasedSinceFirst: false, age: 99 },
    },
  };
}

function readGamepadButton(pad, idx, analogThreshold = 0.5) {
  const btn = pad?.buttons?.[idx];
  if (!btn) return false;
  return Boolean(btn.pressed || (typeof btn.value === 'number' && btn.value > analogThreshold));
}

function readGamepadState(pad) {
  if (!pad) return null;
  const axX = typeof pad.axes?.[0] === 'number' ? pad.axes[0] : 0;
  const axY = typeof pad.axes?.[1] === 'number' ? pad.axes[1] : 0;

  return {
    left: readGamepadButton(pad, 14) || axX < -DEADZONE,
    right: readGamepadButton(pad, 15) || axX > DEADZONE,
    up: readGamepadButton(pad, 12) || axY < -DEADZONE,
    down: readGamepadButton(pad, 13) || axY > DEADZONE,
    lp: readGamepadButton(pad, 2), // X
    hp: readGamepadButton(pad, 3), // Y
    lk: readGamepadButton(pad, 0), // A
    hk: readGamepadButton(pad, 1), // B
    block: readGamepadButton(pad, 4), // LB
    special: readGamepadButton(pad, 5), // RB
    dash: readGamepadButton(pad, 6, TRIGGER_THRESHOLD), // LT
    superBtn: readGamepadButton(pad, 7, TRIGGER_THRESHOLD), // RT
    pause: readGamepadButton(pad, 9), // Start
    back: readGamepadButton(pad, 1), // B
    confirm: readGamepadButton(pad, 0), // A
  };
}

function detectQcfDirection(history, dirKey) {
  const len = history.length;
  if (len < 3) return false;

  let sawDown = false;
  let sawDiagonal = false;

  for (let i = 0; i < len; i++) {
    const h = history[i];
    const forward = h[dirKey];
    const down = h.down;

    if (!sawDown) {
      if (down && !forward) {
        sawDown = true;
      }
    } else if (!sawDiagonal) {
      if (down && forward) {
        sawDiagonal = true;
      } else if (!down && !forward) {
        // Returned to neutral before diagonal; keep waiting for a fresh down
        sawDown = false;
      }
    } else {
      if (!down && forward) {
        return true;
      }
    }
  }

  return false;
}

export class InputManager {
  constructor() {
    this._keys = new Set();
    this._trackers = [createSlotTracker(), createSlotTracker()];
    this._prevNav = {
      up: false,
      down: false,
      left: false,
      right: false,
      confirm: false,
      back: false,
      pause: false,
      p2Left: false,
      p2Right: false,
      p2Confirm: false,
    };
    this._facings = [null, null];
    this._destroyed = false;

    this._onKeyDown = (e) => {
      if (e.target && (e.target.tagName === 'INPUT' || e.target.tagName === 'TEXTAREA')) {
        return;
      }
      if (NAV_PREVENT_CODES.has(e.code)) {
        e.preventDefault();
      }
      this._keys.add(e.code);
    };

    this._onKeyUp = (e) => {
      this._keys.delete(e.code);
    };

    this._onBlur = () => {
      this._keys.clear();
    };

    if (typeof window !== 'undefined') {
      window.addEventListener('keydown', this._onKeyDown);
      window.addEventListener('keyup', this._onKeyUp);
      window.addEventListener('blur', this._onBlur);
    }
  }

  /**
   * Optional facing hint (1 or -1 per slot) so QCF only triggers toward the opponent.
   * When unset, QCF detects either left or right quarter-circle-forward.
   */
  setFacings(p1Facing, p2Facing) {
    this._facings[0] = p1Facing === 1 || p1Facing === -1 ? p1Facing : null;
    this._facings[1] = p2Facing === 1 || p2Facing === -1 ? p2Facing : null;
  }

  destroy() {
    if (this._destroyed) return;
    this._destroyed = true;
    if (typeof window !== 'undefined') {
      window.removeEventListener('keydown', this._onKeyDown);
      window.removeEventListener('keyup', this._onKeyUp);
      window.removeEventListener('blur', this._onBlur);
    }
  }

  _readKeyboardSlot(keyMap) {
    const raw = {
      left: false,
      right: false,
      up: false,
      down: false,
      lp: false,
      hp: false,
      lk: false,
      hk: false,
      special: false,
      superBtn: false,
      block: false,
      dash: false,
      throwBtn: false,
    };

    for (const code of this._keys) {
      const action = keyMap[code];
      if (action) raw[action] = true;
    }
    return raw;
  }

  _getConnectedGamepads() {
    if (typeof navigator === 'undefined' || typeof navigator.getGamepads !== 'function') {
      return [];
    }
    const list = navigator.getGamepads();
    if (!list) return [];
    const connected = [];
    for (let i = 0; i < list.length; i++) {
      const pad = list[i];
      if (pad && pad.connected !== false) {
        connected.push(pad);
      }
    }
    return connected;
  }

  _buildPlayerInput(slotIdx, keyMap, padState) {
    const kb = this._readKeyboardSlot(keyMap);
    const tracker = this._trackers[slotIdx];

    const raw = {
      left: kb.left || Boolean(padState?.left),
      right: kb.right || Boolean(padState?.right),
      up: kb.up || Boolean(padState?.up),
      down: kb.down || Boolean(padState?.down),
      lp: kb.lp || Boolean(padState?.lp),
      hp: kb.hp || Boolean(padState?.hp),
      lk: kb.lk || Boolean(padState?.lk),
      hk: kb.hk || Boolean(padState?.hk),
      special: kb.special || Boolean(padState?.special),
      superBtn: kb.superBtn || Boolean(padState?.superBtn),
      block: kb.block || Boolean(padState?.block),
      dash: kb.dash || Boolean(padState?.dash),
      throwBtn: kb.throwBtn,
    };

    // Cancel opposing horizontal directions cleanly
    if (raw.left && raw.right) {
      raw.left = false;
      raw.right = false;
    }

    const out = createEmptyPlayerInput();
    out.left = raw.left;
    out.right = raw.right;
    out.up = raw.up;
    out.down = raw.down;
    out.block = raw.block;
    out.lpHeld = raw.lp;
    out.hpHeld = raw.hp;
    out.blockHeld = raw.block;

    // Edge-triggered attack buttons
    const edgeButtons = ['lp', 'hp', 'lk', 'hk', 'special', 'superBtn', 'dash', 'throwBtn'];
    for (const btn of edgeButtons) {
      out[btn] = raw[btn] && !tracker.prevButtons[btn];
      tracker.prevButtons[btn] = raw[btn];
    }

    // Track LP/LK press age for chorded Throw (LP + LK within 3 frames)
    tracker.lpPressAge = out.lp ? 0 : Math.min(99, tracker.lpPressAge + 1);
    tracker.lkPressAge = out.lk ? 0 : Math.min(99, tracker.lkPressAge + 1);
    if (
      (out.lp && tracker.lkPressAge <= THROW_CHORD_WINDOW_FRAMES && raw.lk) ||
      (out.lk && tracker.lpPressAge <= THROW_CHORD_WINDOW_FRAMES && raw.lp)
    ) {
      out.throwBtn = true;
    }

    // Double-tap Left or Right to trigger Dash
    for (const dir of ['left', 'right']) {
      const tap = tracker.tapState[dir];
      const held = raw[dir];
      tap.age = Math.min(99, tap.age + 1);

      if (held && !tap.prevHeld) {
        if (tap.releasedSinceFirst && tap.age <= DOUBLE_TAP_WINDOW_FRAMES) {
          out.dash = true;
          tap.releasedSinceFirst = false;
          tap.age = 99;
        } else {
          tap.releasedSinceFirst = false;
          tap.age = 0;
        }
      } else if (!held && tap.prevHeld) {
        if (tap.age <= DOUBLE_TAP_WINDOW_FRAMES) {
          tap.releasedSinceFirst = true;
        }
      }
      tap.prevHeld = held;
    }

    // 14-frame QCF history
    tracker.dirHistory.push({ left: raw.left, right: raw.right, down: raw.down });
    if (tracker.dirHistory.length > QCF_WINDOW_FRAMES) {
      tracker.dirHistory.shift();
    }

    const qcfRight = detectQcfDirection(tracker.dirHistory, 'right');
    const qcfLeft = detectQcfDirection(tracker.dirHistory, 'left');
    const facing = this._facings[slotIdx];
    if (facing === 1) {
      out.qcf = qcfRight;
    } else if (facing === -1) {
      out.qcf = qcfLeft;
    } else {
      out.qcf = qcfRight || qcfLeft;
    }

    return out;
  }

  poll() {
    const pads = this._getConnectedGamepads();
    const pad0 = pads[0] ? readGamepadState(pads[0]) : null;
    const pad1 = pads[1] ? readGamepadState(pads[1]) : null;

    const p1 = this._buildPlayerInput(0, P1_KEY_MAP, pad0);
    const p2 = this._buildPlayerInput(1, P2_KEY_MAP, pad1);

    // Raw held navigation signals (combined across P1 KB/Pad0 and natural menu keys)
    const rawNav = {
      up: this._keys.has('KeyW') || this._keys.has('ArrowUp') || Boolean(pad0?.up),
      down: this._keys.has('KeyS') || this._keys.has('ArrowDown') || Boolean(pad0?.down),
      left: this._keys.has('KeyA') || Boolean(pad0?.left),
      right: this._keys.has('KeyD') || Boolean(pad0?.right),
      confirm:
        this._keys.has('Enter') ||
        this._keys.has('Space') ||
        this._keys.has('KeyJ') ||
        Boolean(pad0?.confirm),
      back:
        this._keys.has('Escape') ||
        this._keys.has('Backspace') ||
        Boolean(pad0?.back),
      pause:
        this._keys.has('Escape') ||
        Boolean(pad0?.pause) ||
        Boolean(pad1?.pause),
      p2Left: this._keys.has('ArrowLeft') || Boolean(pad1?.left),
      p2Right: this._keys.has('ArrowRight') || Boolean(pad1?.right),
      p2Confirm:
        this._keys.has('Comma') ||
        this._keys.has('Numpad1') ||
        this._keys.has('NumpadEnter') ||
        Boolean(pad1?.confirm),
    };

    const nav = {};
    for (const key of Object.keys(rawNav)) {
      nav[key] = rawNav[key] && !this._prevNav[key];
      this._prevNav[key] = rawNav[key];
    }

    return {
      p1,
      p2,
      nav,
      gamepadsConnected: pads.length,
    };
  }
}
