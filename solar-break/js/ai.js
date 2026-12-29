/**
 * SOLAR BREAK — Fighter CPU AI (`js/ai.js`)
 *
 * Challenging yet fair arcade AI across three difficulty tiers:
 *   - 'rookie':   readable 18-frame reaction delay, light pressure, occasional blocks & chains
 *   - 'arcade':   10-frame reaction delay, real footsies, anti-airs, 2-3 hit chains, smart blocks
 *   - 'champion': 6-frame reaction delay, sharp whiff punishes, consistent confirms & Supers
 *
 * Uses delayed perception snapshots so the CPU never performs unfair frame-1 input reading.
 */

const STAGE_LEFT = 90;
const STAGE_RIGHT = 1190;

const DIFFICULTY_PROFILES = {
  rookie: {
    reactionFrames: 18,
    blockChance: 0.30,
    antiAirChance: 0.16,
    chainChance: 0.25,
    superChance: 0.38,
    whiffPunishChance: 0.18,
    throwChance: 0.15,
    jumpInChance: 0.14,
    projectileJumpChance: 0.15,
    attackIntervalMin: 26,
    attackIntervalMax: 46,
    aggression: 0.42,
  },
  arcade: {
    reactionFrames: 10,
    blockChance: 0.68,
    antiAirChance: 0.62,
    chainChance: 0.68,
    superChance: 0.78,
    whiffPunishChance: 0.58,
    throwChance: 0.45,
    jumpInChance: 0.26,
    projectileJumpChance: 0.45,
    attackIntervalMin: 13,
    attackIntervalMax: 26,
    aggression: 0.66,
  },
  champion: {
    reactionFrames: 6,
    blockChance: 0.86,
    antiAirChance: 0.86,
    chainChance: 0.90,
    superChance: 0.95,
    whiffPunishChance: 0.85,
    throwChance: 0.68,
    jumpInChance: 0.32,
    projectileJumpChance: 0.72,
    attackIntervalMin: 7,
    attackIntervalMax: 16,
    aggression: 0.82,
  },
};

const ARCHETYPE_PREFS = {
  kaze: {
    preferredRange: 185,
    zoneFreq: 0.42,
    dashFreq: 0.32,
    superRange: 440,
  },
  volt: {
    preferredRange: 140,
    zoneFreq: 0.34,
    dashFreq: 0.58,
    superRange: 760,
  },
  mortar: {
    preferredRange: 115,
    zoneFreq: 0.12,
    dashFreq: 0.24,
    superRange: 250,
  },
  lyra: {
    preferredRange: 235,
    zoneFreq: 0.54,
    dashFreq: 0.45,
    superRange: 460,
  },
};

const ATTACK_KEYS = ['lp', 'hp', 'lk', 'hk', 'special', 'superBtn', 'dash', 'throwBtn'];

function createEmptyInput() {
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

function createSlotBrain() {
  return {
    obsQueue: [],
    intent: 'approach',
    intentTimer: 0,
    attackCooldown: 12,
    blockTimer: 0,
    blockCrouch: false,
    threatCheckedKey: null,
    antiAirChecked: false,
    chainMoveKey: null,
    chainDone: false,
    airAttackUsed: false,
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
  };
}

export class FighterAI {
  constructor(difficulty = 'arcade') {
    this.difficulty = DIFFICULTY_PROFILES[difficulty] ? difficulty : 'arcade';
    this._brains = [createSlotBrain(), createSlotBrain()];
  }

  setDifficulty(difficulty) {
    this.difficulty = DIFFICULTY_PROFILES[difficulty] ? difficulty : 'arcade';
  }

  _randRange(min, max) {
    return min + Math.floor(Math.random() * (max - min + 1));
  }

  _setDir(input, dirSign, toward) {
    if (toward) {
      if (dirSign >= 0) input.right = true;
      else input.left = true;
    } else {
      if (dirSign >= 0) input.left = true;
      else input.right = true;
    }
  }

  _finalizeButtons(brain, input) {
    for (const key of ATTACK_KEYS) {
      const want = Boolean(input[key]);
      input[key] = want && !brain.prevButtons[key];
      brain.prevButtons[key] = want;
    }
    input.lpHeld = input.lp;
    input.hpHeld = input.hp;
    input.blockHeld = Boolean(input.block);
    return input;
  }

  _findIncomingProjectile(state, self, oppSlot) {
    const projectiles = state?.projectiles;
    if (!Array.isArray(projectiles) || projectiles.length === 0) return null;

    let closest = null;
    let closestDist = Infinity;

    for (let i = 0; i < projectiles.length; i++) {
      const p = projectiles[i];
      if (!p || p.ownerSlot !== oppSlot) continue;
      const dx = p.x - self.x;
      const headingTowardSelf = (dx > 0 && p.vx < 0) || (dx < 0 && p.vx > 0) || p.type === 'beam';
      if (!headingTowardSelf) continue;

      const absDx = Math.abs(dx);
      if (absDx < closestDist) {
        closestDist = absDx;
        closest = { proj: p, dist: absDx };
      }
    }
    return closest;
  }

  decide(state, slot = 1) {
    const brain = this._brains[slot === 0 ? 0 : 1];
    const input = createEmptyInput();

    if (!state || state.paused || state.phase !== 'fighting') {
      brain.obsQueue.length = 0;
      brain.blockTimer = 0;
      return this._finalizeButtons(brain, input);
    }

    const self = state.fighters?.[slot];
    const oppSlot = slot === 0 ? 1 : 0;
    const opp = state.fighters?.[oppSlot];

    if (!self || !opp) {
      return this._finalizeButtons(brain, input);
    }

    const profile = DIFFICULTY_PROFILES[this.difficulty] || DIFFICULTY_PROFILES.arcade;
    const prefs = ARCHETYPE_PREFS[self.id] || ARCHETYPE_PREFS.kaze;

    // 1. Push current opponent observation into reaction-delay buffer
    const incomingProj = this._findIncomingProjectile(state, self, oppSlot);
    if (brain.obsQueue.length === 0) {
      for (let i = 0; i < profile.reactionFrames; i++) {
        brain.obsQueue.push({
          x: opp.x,
          y: opp.y,
          action: 'idle',
          crouching: false,
          moveKey: null,
          moveFrame: 0,
          moveHasHit: false,
          invulnFrames: 0,
          oppMoveHeight: 'mid',
          projDist: Infinity,
          projType: null,
        });
      }
    }
    brain.obsQueue.push({
      x: opp.x,
      y: opp.y,
      action: opp.action,
      crouching: Boolean(opp.crouching),
      moveKey: opp.moveKey,
      moveFrame: opp.moveFrame || 0,
      moveHasHit: Boolean(opp.moveHasHit),
      invulnFrames: opp.invulnFrames || 0,
      oppMoveHeight: opp.config?.moves?.[opp.moveKey]?.height || 'mid',
      projDist: incomingProj ? incomingProj.dist : Infinity,
      projType: incomingProj ? incomingProj.proj.type : null,
    });
    while (brain.obsQueue.length > profile.reactionFrames + 1) {
      brain.obsQueue.shift();
    }
    const perceivedOpp = brain.obsQueue[0];

    const dx = opp.x - self.x;
    const dist = Math.abs(dx);
    const perceivedDist = Math.abs(perceivedOpp.x - self.x);
    const dirToOpp = dx >= 0 ? 1 : -1;

    // Reset per-jump air attack flag on ground
    if (self.y >= 0) {
      brain.airAttackUsed = false;
    }

    // Reset chain tracker when leaving an attack or switching move
    if (self.action !== 'attack') {
      brain.chainMoveKey = null;
      brain.chainDone = false;
    } else if (brain.chainMoveKey !== self.moveKey) {
      brain.chainMoveKey = self.moveKey;
      brain.chainDone = false;
    }

    if (brain.attackCooldown > 0) brain.attackCooldown -= 1;
    if (brain.intentTimer > 0) brain.intentTimer -= 1;
    if (brain.blockTimer > 0) brain.blockTimer -= 1;

    // Do not try to act during hitstun/knockdown (except occasional wakeup guard on higher tiers)
    if (self.action === 'hitstun' || self.action === 'knockdown') {
      return this._finalizeButtons(brain, input);
    }

    if (self.action === 'wakeup') {
      if (perceivedDist < 170 && Math.random() < profile.blockChance * 0.7) {
        input.block = true;
        this._setDir(input, dirToOpp, false);
      }
      return this._finalizeButtons(brain, input);
    }

    // 2. Active combo / special / super hit-confirm chains
    if (self.action === 'attack') {
      const moveCfg = self.config?.moves?.[self.moveKey];
      const isCancelable = moveCfg ? moveCfg.cancelable !== false : true;
      if (isCancelable && self.moveHasHit && !brain.chainDone && (self.moveFrame || 0) >= 3) {
        brain.chainDone = true;
        const canSuper = self.meter >= 100 && dist <= prefs.superRange && perceivedOpp.invulnFrames <= 0;
        if (canSuper && Math.random() < profile.superChance) {
          input.superBtn = true;
          return this._finalizeButtons(brain, input);
        }
        if (Math.random() < profile.chainChance) {
          if (self.moveKey === 'lp' || self.moveKey === 'lk') {
            if (Math.random() < 0.58) {
              input.hp = true;
            } else if (dist < 135) {
              input.hk = true;
            } else {
              this._setDir(input, dirToOpp, true);
              input.special = true;
            }
          } else if (self.moveKey === 'hp' || self.moveKey === 'hk') {
            this._setDir(input, dirToOpp, true);
            input.special = true;
          }
        }
      }
      return this._finalizeButtons(brain, input);
    }

    // 3. Airborne attack during jump-ins
    if (self.y < -25) {
      if (!brain.airAttackUsed && dist < 175 && (self.vy || 0) > -2) {
        brain.airAttackUsed = true;
        if (Math.random() < 0.65) {
          input.hk = true;
        } else {
          input.lk = true;
        }
      }
      this._setDir(input, dirToOpp, true);
      return this._finalizeButtons(brain, input);
    }

    // 4. Smart reactive blocking against delayed opponent threats & projectiles
    const oppThreat =
      (perceivedOpp.action === 'attack' || perceivedOpp.action === 'super') &&
      perceivedDist < 220;
    const projClose = perceivedOpp.projDist < 175;

    if (oppThreat || projClose) {
      const threatKey = projClose
        ? `proj:${perceivedOpp.projType}`
        : `atk:${perceivedOpp.moveKey}:${Math.floor(perceivedOpp.moveFrame / 8)}`;

      if (brain.threatCheckedKey !== threatKey) {
        brain.threatCheckedKey = threatKey;
        if (Math.random() < profile.blockChance) {
          brain.blockTimer = projClose ? 16 : 14;
          brain.blockCrouch = !projClose && (perceivedOpp.crouching || perceivedOpp.oppMoveHeight === 'low');
        }
      }
    } else {
      brain.threatCheckedKey = null;
    }

    if (brain.blockTimer > 0) {
      input.block = true;
      if (brain.blockCrouch) input.down = true;
      this._setDir(input, dirToOpp, false);
      return this._finalizeButtons(brain, input);
    }

    // Jump over far incoming projectiles sometimes instead of eating chip damage
    if (perceivedOpp.projDist >= 180 && perceivedOpp.projDist <= 420 && perceivedOpp.projType !== 'beam') {
      if (brain.attackCooldown === 0 && Math.random() < profile.projectileJumpChance * 0.25) {
        input.up = true;
        this._setDir(input, dirToOpp, true);
        brain.attackCooldown = 18;
        return this._finalizeButtons(brain, input);
      }
    }

    // 5. Anti-air punish when opponent jumps in (using delayed observation)
    if (perceivedOpp.y < -42 && perceivedDist < 220) {
      if (!brain.antiAirChecked) {
        brain.antiAirChecked = true;
        if (brain.attackCooldown <= 4 && Math.random() < profile.antiAirChance) {
          if (self.id === 'mortar') {
            input.hp = true;
          } else {
            input.up = true;
            input.special = true;
          }
          brain.attackCooldown = this._randRange(profile.attackIntervalMin, profile.attackIntervalMax);
          return this._finalizeButtons(brain, input);
        }
      }
    } else {
      brain.antiAirChecked = false;
    }

    // 6. Exciting Super trigger when meter reaches 100%
    if (
      self.meter >= 100 &&
      brain.attackCooldown === 0 &&
      dist <= prefs.superRange &&
      perceivedOpp.action !== 'knockdown' &&
      perceivedOpp.invulnFrames <= 0
    ) {
      const oppVulnerable =
        perceivedOpp.action === 'attack' ||
        perceivedOpp.action === 'walk' ||
        perceivedOpp.action === 'jump';
      if (oppVulnerable && Math.random() < profile.superChance * 0.55) {
        input.superBtn = true;
        brain.attackCooldown = 28;
        return this._finalizeButtons(brain, input);
      }
    }

    // 7. Whiff punish if opponent swung and missed nearby
    if (
      perceivedOpp.action === 'attack' &&
      !perceivedOpp.moveHasHit &&
      perceivedOpp.moveFrame >= 10 &&
      perceivedDist < 210 &&
      brain.attackCooldown === 0 &&
      Math.random() < profile.whiffPunishChance
    ) {
      if (dist < 125) {
        input.hp = true;
      } else {
        this._setDir(input, dirToOpp, true);
        input.special = true;
      }
      brain.attackCooldown = this._randRange(profile.attackIntervalMin, profile.attackIntervalMax);
      return this._finalizeButtons(brain, input);
    }

    // 8. Corner escape check
    const nearLeftCorner = self.x < STAGE_LEFT + 95;
    const nearRightCorner = self.x > STAGE_RIGHT - 95;
    const cornered = (nearLeftCorner && opp.x > self.x) || (nearRightCorner && opp.x < self.x);
    if (cornered && dist < 170 && brain.intentTimer === 0 && Math.random() < 0.45) {
      if (self.id === 'lyra') {
        input.up = true;
        input.special = true; // teleport / mirage escape
      } else {
        input.up = true;
        this._setDir(input, dirToOpp, true); // jump out over opponent
      }
      brain.intentTimer = 18;
      brain.attackCooldown = 14;
      return this._finalizeButtons(brain, input);
    }

    // 9. Footsies & spacing intent selection
    if (brain.intentTimer === 0) {
      const r = Math.random();
      if (dist > prefs.preferredRange + 95) {
        if (r < prefs.zoneFreq && self.id !== 'mortar') {
          brain.intent = 'zone';
          brain.intentTimer = this._randRange(14, 24);
        } else if (r < prefs.zoneFreq + prefs.dashFreq) {
          brain.intent = 'dashIn';
          brain.intentTimer = 12;
        } else {
          brain.intent = 'approach';
          brain.intentTimer = this._randRange(16, 28);
        }
      } else if (dist < 95) {
        if (r < profile.aggression) {
          brain.intent = 'pressure';
          brain.intentTimer = this._randRange(12, 20);
        } else {
          brain.intent = 'retreat';
          brain.intentTimer = this._randRange(10, 18);
        }
      } else {
        // Sweet-spot footsie range
        if (r < 0.45) {
          brain.intent = 'footsie';
          brain.intentTimer = this._randRange(14, 24);
        } else if (r < 0.45 + profile.aggression * 0.45) {
          brain.intent = 'approach';
          brain.intentTimer = this._randRange(12, 20);
        } else {
          brain.intent = 'retreat';
          brain.intentTimer = this._randRange(10, 16);
        }
      }
    }

    // Apply movement for current intent
    if (brain.intent === 'approach' || brain.intent === 'pressure') {
      if (dist > 78) this._setDir(input, dirToOpp, true);
    } else if (brain.intent === 'retreat') {
      this._setDir(input, dirToOpp, false);
    } else if (brain.intent === 'footsie') {
      // Micro-walk toward/away around preferred range
      if (dist > prefs.preferredRange + 20) {
        this._setDir(input, dirToOpp, true);
      } else if (dist < prefs.preferredRange - 25) {
        this._setDir(input, dirToOpp, false);
      }
    } else if (brain.intent === 'dashIn' && brain.attackCooldown === 0) {
      this._setDir(input, dirToOpp, true);
      input.dash = true;
      brain.intent = 'approach';
      brain.attackCooldown = 14;
      return this._finalizeButtons(brain, input);
    }

    // 10. Offensive move selection when cooldown permits
    if (brain.attackCooldown === 0 && perceivedOpp.action !== 'knockdown') {
      const roll = Math.random();

      // Point-blank (< 90px): Throw, fast LP/LK, or low kick
      if (dist < 90) {
        if (
          (perceivedOpp.action === 'block' || self.id === 'mortar') &&
          roll < profile.throwChance
        ) {
          input.throwBtn = true;
        } else if (roll < 0.42) {
          input.lp = true;
        } else if (roll < 0.70) {
          input.down = true;
          input.lk = true;
        } else if (roll < 0.88) {
          input.hp = true;
        } else {
          input.lk = true;
        }
        brain.attackCooldown = this._randRange(profile.attackIntervalMin, profile.attackIntervalMax);
        return this._finalizeButtons(brain, input);
      }

      // Close-mid range (90..195px): Pokes, heavies, rush specials, occasional jump-in
      if (dist <= 195) {
        if (roll < profile.jumpInChance * 0.45) {
          input.up = true;
          this._setDir(input, dirToOpp, true);
        } else if (roll < 0.36) {
          input.lk = true;
        } else if (roll < 0.62) {
          input.hk = true;
        } else if (roll < 0.82) {
          input.hp = true;
        } else {
          this._setDir(input, dirToOpp, true);
          input.special = true;
        }
        brain.attackCooldown = this._randRange(profile.attackIntervalMin, profile.attackIntervalMax);
        return this._finalizeButtons(brain, input);
      }

      // Mid-far range (> 195px): Zone with projectile or close gap
      if (brain.intent === 'zone' || (roll < prefs.zoneFreq && self.id !== 'mortar')) {
        input.special = true; // spNeutral projectile/orb
        brain.attackCooldown = this._randRange(
          profile.attackIntervalMin + 8,
          profile.attackIntervalMax + 14
        );
        return this._finalizeButtons(brain, input);
      }
    }

    return this._finalizeButtons(brain, input);
  }
}
