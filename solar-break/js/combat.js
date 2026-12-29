// SOLAR BREAK — Core 2D Arcade Combat Engine
// Owned by Neon (Captain · Filament)

import { FIGHTERS, getFighterById } from './fighters.js';

export const STAGE_LEFT = 90;
export const STAGE_RIGHT = 1190;
export const GROUND_Y = 605;
const GRAVITY = 0.92;
const ROUND_SECONDS = 99;

let nextProjectileId = 1;

export function createFighterState(slot, fighterId) {
  const config = getFighterById(fighterId);
  return {
    slot,
    id: config.id,
    config,
    x: slot === 0 ? 390 : 890,
    y: 0,
    vx: 0,
    vy: 0,
    facing: slot === 0 ? 1 : -1,
    hp: config.stats.maxHp,
    maxHp: config.stats.maxHp,
    trailHp: config.stats.maxHp,
    meter: 0,
    roundsWon: 0,
    action: 'idle',
    actionTimer: 0,
    moveKey: null,
    moveFrame: 0,
    moveHasHit: false,
    multiHitsLanded: 0,
    comboCount: 0,
    comboTimer: 0,
    hitFlash: 0,
    invulnFrames: 0,
    crouching: false,
    blocking: false,
    dashCooldown: 0,
    lastDir: 0,
    doubleTapTimer: 0,
    afterimages: [],
    hurtbox: { x: 0, y: 0, w: 72, h: 150 },
    activeHitbox: null
  };
}

export function createInitialState() {
  return {
    screen: 'title',
    mode: 'arcade',
    difficulty: 'arcade',
    arenaId: 'rooftop-kiln',
    arcadeLadder: [],
    arcadeIndex: 0,
    round: 1,
    roundTimer: ROUND_SECONDS,
    roundTickFrames: 0,
    phase: 'intro',
    phaseTimer: 0,
    bannerText: '',
    hitStop: 0,
    superFlash: { active: false, timer: 0, slot: 0, fighterId: 'kaze', moveName: '' },
    shake: 0,
    slowMo: 0,
    slowMoTick: 0,
    cameraX: 640,
    cameraZoom: 1,
    fighters: [createFighterState(0, 'kaze'), createFighterState(1, 'volt')],
    projectiles: [],
    particles: [],
    floatingTexts: [],
    paused: false,
    winnerSlot: null,
    time: 0,
    gamepadsConnected: 0
  };
}

export class CombatEngine {
  constructor(sound) {
    this.sound = sound;
  }

  sfx(name, opts) {
    if (this.sound && typeof this.sound.playSfx === 'function') {
      this.sound.playSfx(name, opts);
    }
  }

  startMatch(state, { mode, p1Id, p2Id, arenaId, difficulty }) {
    state.mode = mode || 'cpu';
    state.difficulty = difficulty || 'arcade';
    state.arenaId = arenaId || 'rooftop-kiln';
    state.paused = false;
    state.winnerSlot = null;
    state.round = 1;

    if (state.mode === 'arcade') {
      const others = FIGHTERS.map(f => f.id).filter(id => id !== p1Id);
      state.arcadeLadder = others;
      state.arcadeIndex = 0;
      p2Id = others[0] || 'volt';
    } else {
      state.arcadeLadder = [];
      state.arcadeIndex = 0;
    }

    state.fighters = [createFighterState(0, p1Id), createFighterState(1, p2Id)];
    this.startRound(state, true);
  }

  startNextArcadeStage(state) {
    state.arcadeIndex += 1;
    const p1Id = state.fighters[0].id;
    const nextOpp = state.arcadeLadder[state.arcadeIndex];
    if (!nextOpp) return false;
    state.arenaId = state.arcadeIndex % 2 === 0 ? 'rooftop-kiln' : 'thunder-citadel';
    state.round = 1;
    state.winnerSlot = null;
    state.fighters = [createFighterState(0, p1Id), createFighterState(1, nextOpp)];
    this.startRound(state, true);
    return true;
  }

  startRound(state, resetRounds = false) {
    state.roundTimer = ROUND_SECONDS;
    state.roundTickFrames = 0;
    state.phase = 'intro';
    state.phaseTimer = 95;
    state.bannerText = state.round === 3 ? 'FINAL ROUND' : `ROUND ${state.round}`;
    state.hitStop = 0;
    state.shake = 0;
    state.slowMo = 0;
    state.superFlash.active = false;
    state.projectiles = [];
    state.particles = [];
    state.floatingTexts = [];
    state.cameraX = 640;
    state.cameraZoom = 1;

    state.fighters.forEach((f, idx) => {
      const keptRounds = resetRounds ? 0 : f.roundsWon;
      const keptMeter = resetRounds ? (state.mode === 'training' ? 100 : 0) : Math.min(100, f.meter + 15);
      f.x = idx === 0 ? 390 : 890;
      f.y = 0;
      f.vx = 0;
      f.vy = 0;
      f.facing = idx === 0 ? 1 : -1;
      f.hp = f.maxHp;
      f.trailHp = f.maxHp;
      f.meter = keptMeter;
      f.roundsWon = keptRounds;
      f.action = 'idle';
      f.actionTimer = 0;
      f.moveKey = null;
      f.moveFrame = 0;
      f.moveHasHit = false;
      f.multiHitsLanded = 0;
      f.comboCount = 0;
      f.comboTimer = 0;
      f.hitFlash = 0;
      f.invulnFrames = 0;
      f.crouching = false;
      f.blocking = false;
      f.afterimages = [];
      f.activeHitbox = null;
      this.updateHurtbox(f);
    });

    this.sfx('roundStart', { round: state.round });
  }

  step(state, p1Input, p2Input) {
    state.time += 1 / 60;
    if (state.paused) return;

    // Decay screen shake
    if (state.shake > 0) state.shake = Math.max(0, state.shake * 0.85 - 0.15);

    // Super Flash freeze
    if (state.superFlash.active) {
      state.superFlash.timer -= 1;
      this.updateParticles(state);
      if (state.superFlash.timer <= 0) {
        state.superFlash.active = false;
      }
      return;
    }

    // Slow motion on KO
    if (state.slowMo > 0) {
      state.slowMo -= 1;
      state.slowMoTick = (state.slowMoTick + 1) % 3;
      if (state.slowMoTick !== 0) {
        this.updateParticles(state);
        return;
      }
    }

    // Hit-stop freeze frames (keeps impact meaty!)
    if (state.hitStop > 0) {
      state.hitStop -= 1;
      this.updateParticles(state);
      return;
    }

    // Phase state machine
    if (state.phase === 'intro') {
      state.phaseTimer -= 1;
      if (state.phaseTimer === 34) {
        state.bannerText = 'FIGHT!';
        this.sfx('fight');
      }
      if (state.phaseTimer <= 0) {
        state.phase = 'fighting';
        state.bannerText = '';
      }
      this.updateCamera(state);
      this.updateParticles(state);
      return;
    }

    if (state.phase === 'ko' || state.phase === 'roundEnd') {
      state.phaseTimer -= 1;
      for (const f of state.fighters) {
        this.stepPassivePhysics(f);
        this.updateTrailHp(f);
      }
      this.updateParticles(state);
      this.updateFloatingTexts(state);
      this.updateCamera(state);

      if (state.phase === 'ko' && state.phaseTimer <= 0) {
        const [f0, f1] = state.fighters;
        if (f0.roundsWon >= 2 || f1.roundsWon >= 2) {
          state.phase = 'matchEnd';
          state.winnerSlot = f0.roundsWon >= 2 ? 0 : 1;
          state.fighters[state.winnerSlot].action = 'victory';
          state.fighters[1 - state.winnerSlot].action = 'defeat';
          state.screen = 'victory';
          this.sfx('victory');
        } else {
          state.round += 1;
          this.startRound(state, false);
        }
      }
      return;
    }

    if (state.phase !== 'fighting') return;

    // Countdown timer (disabled in training mode)
    if (state.mode !== 'training') {
      state.roundTickFrames += 1;
      if (state.roundTickFrames >= 60) {
        state.roundTickFrames = 0;
        state.roundTimer = Math.max(0, state.roundTimer - 1);
        if (state.roundTimer === 0) {
          this.finishRoundByTimeout(state);
          return;
        }
      }
    } else {
      // Training mode auto-refill when idle
      for (const f of state.fighters) {
        if (f.action === 'idle' && f.hp < f.maxHp) {
          f.hp = Math.min(f.maxHp, f.hp + 8);
          f.trailHp = f.hp;
        }
        if (f.meter < 100) f.meter = Math.min(100, f.meter + 0.35);
      }
    }

    const inputs = [p1Input, p2Input];

    // Step both fighters
    for (let i = 0; i < 2; i++) {
      const f = state.fighters[i];
      const opp = state.fighters[1 - i];
      this.stepFighter(state, f, opp, inputs[i]);
    }

    // Pushbox separation so fighters don't overlap on the ground
    this.resolvePushboxes(state.fighters[0], state.fighters[1]);

    // Auto-face opponent when grounded and idle/walking/crouching/blocking
    for (let i = 0; i < 2; i++) {
      const f = state.fighters[i];
      const opp = state.fighters[1 - i];
      if (f.y === 0 && (f.action === 'idle' || f.action === 'walk' || f.action === 'crouch' || f.action === 'block')) {
        if (Math.abs(opp.x - f.x) > 8) {
          f.facing = opp.x >= f.x ? 1 : -1;
        }
      }
      this.updateHurtbox(f);
    }

    // Resolve melee attacks & throws
    this.resolveCombatHits(state);

    // Step & resolve projectiles/beams
    this.stepProjectiles(state);

    // Smooth damage trails, particles, floating text, camera
    for (const f of state.fighters) {
      this.updateTrailHp(f);
    }
    this.updateParticles(state);
    this.updateFloatingTexts(state);
    this.updateCamera(state);
  }

  stepFighter(state, f, opp, inp) {
    f.actionTimer += 1;
    if (f.hitFlash > 0) f.hitFlash -= 1;
    if (f.invulnFrames > 0) f.invulnFrames -= 1;
    if (f.dashCooldown > 0) f.dashCooldown -= 1;
    if (f.doubleTapTimer > 0) f.doubleTapTimer -= 1;
    if (f.comboTimer > 0) {
      f.comboTimer -= 1;
      if (f.comboTimer === 0) f.comboCount = 0;
    }

    // Decay afterimages
    for (let i = f.afterimages.length - 1; i >= 0; i--) {
      f.afterimages[i].alpha -= 0.08;
      if (f.afterimages[i].alpha <= 0) f.afterimages.splice(i, 1);
    }

    const dirX = (inp.right ? 1 : 0) - (inp.left ? 1 : 0);
    const holdingBack = dirX !== 0 && dirX === -f.facing;
    const holdingForward = dirX !== 0 && dirX === f.facing;
    const wantBlock = (inp.blockHeld || inp.block || holdingBack) && f.y === 0;

    // Knockdown / Wakeup
    if (f.action === 'knockdown') {
      this.applyGravityAndFloor(state, f);
      f.vx *= 0.86;
      if (f.y === 0 && f.actionTimer >= 34) {
        f.action = 'wakeup';
        f.actionTimer = 0;
        f.invulnFrames = 14;
      }
      return;
    }

    if (f.action === 'wakeup') {
      f.vx *= 0.8;
      if (f.actionTimer >= 12) {
        f.action = 'idle';
        f.actionTimer = 0;
      }
      return;
    }

    // Hitstun / Blockstun
    if (f.action === 'hitstun' || f.action === 'block') {
      f.blocking = f.action === 'block';
      this.applyGravityAndFloor(state, f);
      f.vx *= 0.84;
      if (f.actionTimer <= 0) {
        // Guard against negative; stun uses actionTimer counting DOWN when set? No, we store stunDuration in f.stunFrames
      }
      if (f.actionTimer >= (f.stunFrames || 12)) {
        f.action = f.y < 0 ? 'jump' : 'idle';
        f.actionTimer = 0;
        f.blocking = false;
      }
      return;
    }

    // Dash
    if (f.action === 'dash') {
      if (f.actionTimer % 2 === 0) this.pushAfterimage(f, 0.55);
      this.applyGravityAndFloor(state, f);
      if (f.actionTimer >= 11) {
        f.vx *= 0.4;
        f.action = 'idle';
        f.actionTimer = 0;
      }
      return;
    }

    // Active Attack or Super
    if (f.action === 'attack' || f.action === 'super') {
      const move = f.config.moves[f.moveKey];
      f.moveFrame += 1;
      const total = move.startup + move.active + move.recovery;

      // Cancel window: light/heavy normals can cancel into specials or super on hit!
      if (f.moveHasHit && move.cancelable && f.action === 'attack') {
        if (inp.superBtn && f.meter >= 100) {
          this.startSuper(state, f, opp);
          return;
        }
        const cancelSpecial = this.pickSpecialKey(inp, holdingForward);
        if (cancelSpecial) {
          this.startAttack(state, f, opp, cancelSpecial);
          return;
        }
        if ((f.moveKey === 'lp' || f.moveKey === 'lk') && (inp.hp || inp.hk)) {
          this.startAttack(state, f, opp, inp.hp ? 'hp' : 'hk');
          return;
        }
      }

      // Trigger special effects right as active frames begin
      if (f.moveFrame === move.startup) {
        if (move.type === 'projectile') {
          this.spawnProjectile(state, f, move);
        } else if (move.type === 'beam') {
          this.spawnBeam(state, f, move);
        } else if (move.type === 'teleport') {
          this.pushAfterimage(f, 0.8);
          this.spawnParticles(state, f.x, GROUND_Y + f.y - 75, f.config.colors.aura, 12, 'spark');
          const destX = clamp(opp.x + opp.facing * -88, STAGE_LEFT + 20, STAGE_RIGHT - 20);
          f.x = destX;
          f.facing = opp.x >= f.x ? 1 : -1;
          this.sfx('teleport');
          this.spawnParticles(state, f.x, GROUND_Y + f.y - 75, f.config.colors.secondary, 14, 'ring');
        } else if (move.type === 'antiair') {
          f.vy = move.riseVy || -15;
          f.vx = f.facing * (move.lungeVx || 5);
          this.sfx('whooshHeavy');
        } else if (move.type === 'rush' || move.type === 'slash' || move.type === 'barrage' || move.type === 'meteor') {
          f.vx = f.facing * (move.lungeVx || 14);
          if (move.type === 'meteor') f.vy = -12.5;
          this.sfx('whooshHeavy');
        }
      }

      if (f.action === 'super' && f.moveFrame % 3 === 0) {
        this.pushAfterimage(f, 0.7);
      }

      // Compute active melee hitbox
      if (
        f.moveFrame >= move.startup &&
        f.moveFrame < move.startup + move.active &&
        move.type !== 'projectile' &&
        move.type !== 'beam'
      ) {
        const reach = move.rangeX || 110;
        const height = move.rangeY || 80;
        const hx = f.facing === 1 ? f.x + 12 : f.x - 12 - reach;
        const hy = GROUND_Y + f.y - (move.height === 'low' ? 68 : 132);
        f.activeHitbox = { x: hx, y: hy, w: reach, h: height };
      } else {
        f.activeHitbox = null;
      }

      this.applyGravityAndFloor(state, f);
      if (f.y === 0) f.vx *= 0.82;

      if (f.moveFrame >= total) {
        f.action = f.y < 0 ? 'jump' : 'idle';
        f.actionTimer = 0;
        f.moveKey = null;
        f.moveFrame = 0;
        f.activeHitbox = null;
      }
      return;
    }

    // Free movement / attack triggers
    f.crouching = inp.down && f.y === 0;
    f.blocking = wantBlock;

    // 1. Super Move
    if (inp.superBtn && f.meter >= 100) {
      this.startSuper(state, f, opp);
      return;
    }

    // 2. Throw
    if (inp.throwBtn && f.y === 0) {
      this.startAttack(state, f, opp, 'throwMove');
      return;
    }

    // 3. Specials (1-button RB + direction OR classic QCF + attack!)
    const specialKey = this.pickSpecialKey(inp, holdingForward);
    if (specialKey) {
      this.startAttack(state, f, opp, specialKey);
      return;
    }

    // 4. Normal Attacks
    if (inp.hp) { this.startAttack(state, f, opp, 'hp'); return; }
    if (inp.hk) { this.startAttack(state, f, opp, 'hk'); return; }
    if (inp.lp) { this.startAttack(state, f, opp, 'lp'); return; }
    if (inp.lk) { this.startAttack(state, f, opp, 'lk'); return; }

    // 5. Dash button
    if (inp.dash && f.y === 0 && f.dashCooldown === 0) {
      const dashDir = dirX !== 0 ? dirX : f.facing;
      f.vx = dashDir * f.config.stats.dashSpeed;
      f.action = 'dash';
      f.actionTimer = 0;
      f.dashCooldown = 22;
      f.invulnFrames = 5;
      this.sfx('dash');
      this.spawnParticles(state, f.x, GROUND_Y - 6, '#e2e8f0', 6, 'dust');
      return;
    }

    // 6. Jump
    if (inp.up && f.y === 0) {
      f.vy = f.config.stats.jumpVel;
      f.vx = dirX * f.config.stats.walkSpeed * 1.08;
      f.action = 'jump';
      f.actionTimer = 0;
      f.crouching = false;
      this.sfx('jump');
      this.spawnParticles(state, f.x, GROUND_Y - 4, '#cbd5e1', 7, 'dust');
      return;
    }

    // 7. Walk / Crouch / Idle
    if (f.y === 0) {
      if (f.crouching) {
        f.vx *= 0.72;
        f.action = 'crouch';
      } else if (dirX !== 0) {
        const backPenalty = holdingBack ? 0.82 : 1.0;
        f.vx = dirX * f.config.stats.walkSpeed * backPenalty;
        f.action = 'walk';
      } else {
        f.vx *= 0.72;
        f.action = 'idle';
      }
    } else {
      // Slight air control
      if (dirX !== 0) f.vx = clamp(f.vx + dirX * 0.25, -9, 9);
      f.action = 'jump';
    }

    this.applyGravityAndFloor(state, f);
  }

  pickSpecialKey(inp, holdingForward) {
    if (inp.special) {
      if (inp.up) return 'spUp';
      if (holdingForward) return 'spForward';
      return 'spNeutral';
    }
    if (inp.qcf && (inp.lp || inp.hp || inp.lk || inp.hk)) {
      if (inp.hp || inp.hk) return 'spForward';
      return 'spNeutral';
    }
    return null;
  }

  startAttack(state, f, opp, moveKey) {
    const move = f.config.moves[moveKey];
    if (!move) return;
    f.action = 'attack';
    f.actionTimer = 0;
    f.moveKey = moveKey;
    f.moveFrame = 0;
    f.moveHasHit = false;
    f.multiHitsLanded = 0;
    f.activeHitbox = null;
    if (move.invuln) f.invulnFrames = move.invuln;
    if (f.y === 0 && move.type !== 'rush') f.vx *= 0.35;
    if (moveKey === 'lp' || moveKey === 'lk') this.sfx('whooshLight');
    else if (moveKey === 'hp' || moveKey === 'hk') this.sfx('whooshHeavy');
  }

  startSuper(state, f, opp) {
    const move = f.config.moves.superMove;
    f.meter = 0;
    f.action = 'super';
    f.actionTimer = 0;
    f.moveKey = 'superMove';
    f.moveFrame = 0;
    f.moveHasHit = false;
    f.multiHitsLanded = 0;
    f.invulnFrames = move.startup + 12;
    f.activeHitbox = null;
    f.vx = 0;
    if (opp.x !== f.x) f.facing = opp.x >= f.x ? 1 : -1;

    state.superFlash = {
      active: true,
      timer: 32,
      slot: f.slot,
      fighterId: f.id,
      moveName: move.name
    };
    state.shake = 12;
    this.sfx('superFlash');
    this.spawnParticles(state, f.x, GROUND_Y + f.y - 80, f.config.colors.aura, 24, 'ring');
    this.spawnFloatingText(state, f.x, GROUND_Y + f.y - 175, move.name, f.config.colors.secondary, 1.35);
  }

  spawnProjectile(state, f, move) {
    state.projectiles.push({
      id: nextProjectileId++,
      ownerSlot: f.slot,
      x: f.x + f.facing * 56,
      y: GROUND_Y + f.y - 84,
      vx: f.facing * (move.projSpeed || 12),
      vy: 0,
      facing: f.facing,
      radius: move.projRadius || 26,
      width: (move.projRadius || 26) * 2,
      height: (move.projRadius || 26) * 2,
      color: f.config.colors.primary,
      secondary: f.config.colors.secondary,
      type: move.projType || 'orb',
      damage: move.damage,
      chip: move.chip || 12,
      hitstun: move.hitstun || 18,
      blockstun: move.blockstun || 12,
      knockbackX: move.knockbackX || 9,
      knockbackY: move.knockbackY || -2,
      life: 95,
      maxLife: 95,
      hitCooldown: 0
    });
    this.sfx('projectile');
  }

  spawnBeam(state, f, move) {
    const bw = move.beamWidth || 960;
    const bh = move.beamHeight || 114;
    state.projectiles.push({
      id: nextProjectileId++,
      ownerSlot: f.slot,
      x: f.x + f.facing * 52,
      y: GROUND_Y + f.y - 88,
      vx: 0,
      vy: 0,
      facing: f.facing,
      radius: bh * 0.5,
      width: bw,
      height: bh,
      color: f.config.colors.primary,
      secondary: f.config.colors.secondary,
      type: 'beam',
      damage: Math.round(move.damage / (move.hits || 6)),
      chip: Math.round((move.chip || 45) / (move.hits || 6)),
      hitstun: 28,
      blockstun: 16,
      knockbackX: 4.5,
      knockbackY: -2.0,
      knockdown: true,
      hitsLeft: move.hits || 7,
      life: move.active || 34,
      maxLife: move.active || 34,
      hitCooldown: 0
    });
    state.shake = 16;
    this.sfx('beam');
  }

  resolveCombatHits(state) {
    for (let i = 0; i < 2; i++) {
      const atk = state.fighters[i];
      const def = state.fighters[1 - i];
      if (!atk.activeHitbox || !atk.moveKey) continue;
      if (def.invulnFrames > 0 || def.action === 'knockdown') continue;

      const move = atk.config.moves[atk.moveKey];
      const maxHits = move.hits || 1;
      if (atk.multiHitsLanded >= maxHits) continue;

      // Multi-hit spacing for supers
      if (maxHits > 1 && atk.multiHitsLanded > 0) {
        const interval = Math.max(3, Math.floor(move.active / maxHits));
        if ((atk.moveFrame - move.startup) % interval !== 0) continue;
      }

      if (rectsOverlap(atk.activeHitbox, def.hurtbox)) {
        const isThrow = atk.moveKey === 'throwMove';
        const isSuper = atk.action === 'super';
        const isLastHit = atk.multiHitsLanded + 1 >= maxHits;
        const perHitDamage = maxHits > 1 ? Math.round(move.damage / maxHits) : move.damage;
        const perHitChip = maxHits > 1 ? Math.round((move.chip || 0) / maxHits) : (move.chip || 0);

        atk.moveHasHit = true;
        atk.multiHitsLanded += 1;

        this.applyHit(state, atk, def, {
          damage: perHitDamage,
          chip: perHitChip,
          hitstun: move.hitstun || 18,
          blockstun: move.blockstun || 12,
          knockbackX: isLastHit ? (move.knockbackX || 10) : 3.0,
          knockbackY: isLastHit ? (move.knockbackY || 0) : -1.5,
          knockdown: isLastHit && !!move.knockdown,
          height: move.height || 'mid',
          unblockable: isThrow,
          heavy: isSuper || isThrow || atk.moveKey === 'hp' || atk.moveKey === 'hk' || atk.moveKey.startsWith('sp'),
          meterGain: isSuper ? 0 : (move.meterGain || 8),
          hitX: (atk.activeHitbox.x + atk.activeHitbox.w * 0.5 + def.x) * 0.5,
          hitY: def.hurtbox.y + def.hurtbox.h * 0.42
        });
      }
    }
  }

  stepProjectiles(state) {
    for (let i = state.projectiles.length - 1; i >= 0; i--) {
      const p = state.projectiles[i];
      p.life -= 1;
      if (p.hitCooldown > 0) p.hitCooldown -= 1;

      if (p.type !== 'beam') {
        p.x += p.vx;
        p.y += p.vy;
      }

      const def = state.fighters[1 - p.ownerSlot];
      const atk = state.fighters[p.ownerSlot];

      const box = p.type === 'beam'
        ? {
            x: p.facing === 1 ? p.x : p.x - p.width,
            y: p.y - p.height * 0.5,
            w: p.width,
            h: p.height
          }
        : {
            x: p.x - p.radius,
            y: p.y - p.radius,
            w: p.radius * 2,
            h: p.radius * 2
          };

      if (def.invulnFrames === 0 && def.action !== 'knockdown' && p.hitCooldown === 0 && rectsOverlap(box, def.hurtbox)) {
        const isLastBeamHit = p.type === 'beam' && p.hitsLeft <= 1;
        this.applyHit(state, atk, def, {
          damage: p.damage,
          chip: p.chip,
          hitstun: p.hitstun,
          blockstun: p.blockstun,
          knockbackX: p.type === 'beam' ? (isLastBeamHit ? 16 : 4) : p.knockbackX,
          knockbackY: p.type === 'beam' ? (isLastBeamHit ? -9 : -1.5) : p.knockbackY,
          knockdown: p.type === 'beam' ? isLastBeamHit : false,
          height: 'mid',
          unblockable: false,
          heavy: true,
          meterGain: p.type === 'beam' ? 0 : 7,
          hitX: def.x,
          hitY: p.y
        });

        if (p.type === 'beam') {
          p.hitsLeft -= 1;
          p.hitCooldown = 4;
        } else {
          state.projectiles.splice(i, 1);
          continue;
        }
      }

      if (p.life <= 0 || p.x < -80 || p.x > 1360) {
        state.projectiles.splice(i, 1);
      }
    }
  }

  applyHit(state, atk, def, hit) {
    const blocked = !hit.unblockable && def.blocking && def.y === 0 && !(hit.height === 'low' && !def.crouching);

    if (blocked) {
      const chipDmg = hit.chip || 0;
      def.hp = Math.max(1, def.hp - chipDmg); // Chip doesn't normally kill on normals
      def.action = 'block';
      def.actionTimer = 0;
      def.stunFrames = hit.blockstun;
      def.vx = atk.facing * hit.knockbackX * 0.65;
      atk.meter = Math.min(100, atk.meter + Math.round(hit.meterGain * 0.5));
      def.meter = Math.min(100, def.meter + 5);
      state.hitStop = 3;
      state.shake = Math.max(state.shake, 3);
      this.sfx('block');
      this.spawnParticles(state, hit.hitX, hit.hitY, '#60efff', 10, 'block');
      return;
    }

    // Combo scaling so combos stay exciting without instant 1-touch death
    atk.comboCount += 1;
    atk.comboTimer = 46;
    const scale = Math.max(0.55, 1 - (atk.comboCount - 1) * 0.08);
    const dmg = Math.max(8, Math.round(hit.damage * scale));

    def.hp = Math.max(0, def.hp - dmg);
    def.hitFlash = 6;
    def.activeHitbox = null;
    def.moveKey = null;
    def.blocking = false;
    def.vx = atk.facing * (hit.knockbackX / def.config.stats.weight);
    if (hit.knockbackY < 0) def.vy = hit.knockbackY / def.config.stats.weight;

    atk.meter = Math.min(100, atk.meter + hit.meterGain);
    def.meter = Math.min(100, def.meter + Math.round(hit.meterGain * 0.75) + 4);

    if (hit.unblockable) {
      this.sfx('throw');
      this.spawnFloatingText(state, hit.hitX, hit.hitY - 35, 'THROW!', '#ffd166', 1.05);
    } else {
      this.sfx(hit.heavy ? 'hitHeavy' : 'hitLight');
    }

    this.spawnParticles(
      state,
      hit.hitX,
      hit.hitY,
      hit.heavy ? atk.config.colors.secondary : '#ffffff',
      hit.heavy ? 18 : 10,
      'spark'
    );

    if (atk.comboCount >= 3) {
      this.sfx('combo', { count: atk.comboCount });
    }

    state.hitStop = hit.heavy ? 6 : 3;
    state.shake = Math.max(state.shake, hit.heavy ? 10 : 4);

    if (def.hp <= 0) {
      def.action = 'knockdown';
      def.actionTimer = 0;
      def.vy = -12.5;
      def.vx = atk.facing * 14;
      this.finishRoundByKO(state, atk.slot);
      return;
    }

    if (hit.knockdown) {
      def.action = 'knockdown';
      def.actionTimer = 0;
    } else {
      def.action = 'hitstun';
      def.actionTimer = 0;
      def.stunFrames = hit.hitstun;
    }
  }

  finishRoundByKO(state, winnerSlot) {
    const winner = state.fighters[winnerSlot];
    winner.roundsWon += 1;
    state.phase = 'ko';
    state.phaseTimer = 115;
    state.slowMo = 42;
    state.shake = 18;
    state.bannerText = winner.hp === winner.maxHp ? 'PERFECT K.O.!' : 'K.O.!';
    this.sfx('ko');
  }

  finishRoundByTimeout(state) {
    const [f0, f1] = state.fighters;
    const r0 = f0.hp / f0.maxHp;
    const r1 = f1.hp / f1.maxHp;
    const winnerSlot = r0 >= r1 ? 0 : 1;
    state.fighters[winnerSlot].roundsWon += 1;
    state.phase = 'ko';
    state.phaseTimer = 100;
    state.bannerText = 'TIME OVER';
    this.sfx('ko');
  }

  stepPassivePhysics(f) {
    f.x = clamp(f.x + f.vx, STAGE_LEFT, STAGE_RIGHT);
    f.vx *= 0.88;
    if (f.y < 0 || f.vy < 0) {
      f.y += f.vy;
      f.vy += GRAVITY;
      if (f.y >= 0) {
        f.y = 0;
        f.vy = 0;
      }
    }
    this.updateHurtbox(f);
  }

  applyGravityAndFloor(state, f) {
    f.x = clamp(f.x + f.vx, STAGE_LEFT, STAGE_RIGHT);
    const wasAir = f.y < 0;
    f.y += f.vy;
    if (f.y < 0) {
      f.vy += GRAVITY;
    } else {
      f.y = 0;
      f.vy = 0;
      if (wasAir) {
        this.sfx('land');
        this.spawnParticles(state, f.x, GROUND_Y - 2, '#cbd5e1', 5, 'dust');
        if (f.action === 'jump') {
          f.action = 'idle';
          f.actionTimer = 0;
        }
      }
    }
  }

  resolvePushboxes(a, b) {
    if (Math.abs(a.y - b.y) > 95) return;
    const minDist = 66;
    const dx = b.x - a.x;
    const dist = Math.abs(dx);
    if (dist < minDist) {
      const push = (minDist - dist) * 0.5;
      const dir = dx >= 0 ? 1 : -1;
      a.x = clamp(a.x - dir * push, STAGE_LEFT, STAGE_RIGHT);
      b.x = clamp(b.x + dir * push, STAGE_LEFT, STAGE_RIGHT);
    }
  }

  updateHurtbox(f) {
    const h = f.crouching ? 102 : 154;
    const w = f.id === 'mortar' ? 88 : 70;
    f.hurtbox = {
      x: f.x - w * 0.5,
      y: GROUND_Y + f.y - h,
      w,
      h
    };
  }

  updateTrailHp(f) {
    if (f.trailHp > f.hp) {
      f.trailHp = Math.max(f.hp, f.trailHp - Math.max(2.5, (f.trailHp - f.hp) * 0.08));
    } else {
      f.trailHp = f.hp;
    }
  }

  pushAfterimage(f, alpha = 0.6) {
    f.afterimages.push({
      x: f.x,
      y: f.y,
      facing: f.facing,
      action: f.action,
      moveKey: f.moveKey,
      alpha
    });
    if (f.afterimages.length > 7) f.afterimages.shift();
  }

  spawnParticles(state, x, y, color, count, kind) {
    for (let i = 0; i < count; i++) {
      const ang = Math.random() * Math.PI * 2;
      const spd = kind === 'dust' ? 1.5 + Math.random() * 3.5 : 3 + Math.random() * 9.5;
      state.particles.push({
        x,
        y,
        vx: Math.cos(ang) * spd,
        vy: Math.sin(ang) * spd - (kind === 'dust' ? 1.5 : 0),
        size: kind === 'ring' ? 18 + Math.random() * 24 : 3 + Math.random() * 6,
        color,
        life: kind === 'dust' ? 18 : 22,
        maxLife: kind === 'dust' ? 18 : 22,
        kind
      });
    }
  }

  spawnFloatingText(state, x, y, text, color, scale = 1) {
    state.floatingTexts.push({
      x: clamp(x, 180, 1100),
      y: Math.max(120, y),
      text,
      color,
      life: 44,
      maxLife: 44,
      scale
    });
  }

  updateParticles(state) {
    for (let i = state.particles.length - 1; i >= 0; i--) {
      const p = state.particles[i];
      p.x += p.vx;
      p.y += p.vy;
      p.vx *= 0.92;
      p.vy *= 0.92;
      p.life -= 1;
      if (p.life <= 0) state.particles.splice(i, 1);
    }
  }

  updateFloatingTexts(state) {
    for (let i = state.floatingTexts.length - 1; i >= 0; i--) {
      const t = state.floatingTexts[i];
      t.y -= 0.9;
      t.life -= 1;
      if (t.life <= 0) state.floatingTexts.splice(i, 1);
    }
  }

  updateCamera(state) {
    const [a, b] = state.fighters;
    const midX = (a.x + b.x) * 0.5;
    const dist = Math.abs(a.x - b.x);
    const targetZoom = clamp(1.12 - dist / 2400, 0.95, 1.1);
    state.cameraX += (clamp(midX, 480, 800) - state.cameraX) * 0.12;
    state.cameraZoom += (targetZoom - state.cameraZoom) * 0.08;
  }
}

function rectsOverlap(a, b) {
  return a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y;
}

function clamp(v, lo, hi) {
  return Math.max(lo, Math.min(hi, v));
}
