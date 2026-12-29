// SOLAR BREAK — Team Neon Canvas 2D Renderer
// Owner: Helium (Atrium)
// Pure zero-dependency ES module · 1280×720 logical resolution · 60fps safe

const WORLD_W = 1280;
const WORLD_H = 720;
const GROUND_Y = 605;

const DEFAULT_PALETTES = {
  kaze: {
    primary: '#f26430',
    secondary: '#ffd166',
    accent: '#ff9f43',
    aura: '#ff6b35',
    skin: '#f0c7a5',
    dark: '#1b131d',
    trim: '#3a1f28',
    eye: '#ffe07d'
  },
  volt: {
    primary: '#2de2e6',
    secondary: '#fff3b0',
    accent: '#63f5ff',
    aura: '#24d2ff',
    skin: '#e8c1a0',
    dark: '#0d1b2f',
    trim: '#163554',
    eye: '#99fbff'
  },
  mortar: {
    primary: '#d97724',
    secondary: '#ff4d4d',
    accent: '#ffbe55',
    aura: '#ff5c33',
    skin: '#c48f6e',
    dark: '#1e1413',
    trim: '#4a2b20',
    eye: '#ffdf6b'
  },
  lyra: {
    primary: '#b86bff',
    secondary: '#ff7eb6',
    accent: '#e0aaff',
    aura: '#c77dff',
    skin: '#ecc5b4',
    dark: '#1c0f2b',
    trim: '#3c1f5e',
    eye: '#ffaad4'
  }
};

function clamp(v, min, max) {
  return v < min ? min : v > max ? max : v;
}

function lerp(a, b, t) {
  return a + (b - a) * t;
}

function easeOutCubic(t) {
  const k = 1 - clamp(t, 0, 1);
  return 1 - k * k * k;
}

function seededRandom(seed) {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

function paletteFor(fighterId, config) {
  const base = DEFAULT_PALETTES[fighterId] || DEFAULT_PALETTES.kaze;
  const c = config && config.colors ? config.colors : null;
  if (!c) return base;
  return {
    primary: c.primary || base.primary,
    secondary: c.secondary || base.secondary,
    accent: c.accent || base.accent,
    aura: c.aura || base.aura,
    skin: c.skin || base.skin,
    dark: c.dark || base.dark,
    trim: base.trim,
    eye: c.secondary || base.eye
  };
}

// Tapered capsule limb helper (gives true comic/arcade weight instead of stick lines)
function drawCapsule(ctx, x1, y1, x2, y2, r1, r2, fill, stroke = '#0c0812', strokeW = 2.6) {
  const dx = x2 - x1;
  const dy = y2 - y1;
  const len = Math.hypot(dx, dy);
  if (len < 0.001) {
    ctx.beginPath();
    ctx.arc(x1, y1, Math.max(r1, r2), 0, Math.PI * 2);
    ctx.fillStyle = fill;
    ctx.fill();
    if (strokeW > 0) {
      ctx.lineWidth = strokeW;
      ctx.strokeStyle = stroke;
      ctx.stroke();
    }
    return;
  }
  const nx = -dy / len;
  const ny = dx / len;
  const angle = Math.atan2(dy, dx);

  ctx.beginPath();
  ctx.moveTo(x1 + nx * r1, y1 + ny * r1);
  ctx.lineTo(x2 + nx * r2, y2 + ny * r2);
  ctx.arc(x2, y2, r2, angle + Math.PI / 2, angle - Math.PI / 2, true);
  ctx.lineTo(x1 - nx * r1, y1 - ny * r1);
  ctx.arc(x1, y1, r1, angle - Math.PI / 2, angle + Math.PI / 2, true);
  ctx.closePath();

  ctx.fillStyle = fill;
  ctx.fill();
  if (strokeW > 0) {
    ctx.lineWidth = strokeW;
    ctx.lineJoin = 'round';
    ctx.strokeStyle = stroke;
    ctx.stroke();
  }
}

// Quick highlight stripe inside a limb for cel-shaded crispness
function drawLimbHighlight(ctx, x1, y1, x2, y2, color, width = 2.2, offset = -0.35, radius = 10) {
  const dx = x2 - x1;
  const dy = y2 - y1;
  const len = Math.hypot(dx, dy);
  if (len < 2) return;
  const nx = (-dy / len) * radius * offset;
  const ny = (dx / len) * radius * offset;
  ctx.beginPath();
  ctx.moveTo(lerp(x1, x2, 0.16) + nx, lerp(y1, y2, 0.16) + ny);
  ctx.lineTo(lerp(x1, x2, 0.82) + nx, lerp(y1, y2, 0.82) + ny);
  ctx.strokeStyle = color;
  ctx.lineWidth = width;
  ctx.lineCap = 'round';
  ctx.stroke();
}

function drawPolygon(ctx, pts, fill, stroke = '#0c0812', strokeW = 2.4) {
  if (!pts.length) return;
  ctx.beginPath();
  ctx.moveTo(pts[0][0], pts[0][1]);
  for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i][0], pts[i][1]);
  ctx.closePath();
  if (fill) {
    ctx.fillStyle = fill;
    ctx.fill();
  }
  if (strokeW > 0 && stroke) {
    ctx.lineWidth = strokeW;
    ctx.lineJoin = 'round';
    ctx.strokeStyle = stroke;
    ctx.stroke();
  }
}

function drawGlowCircle(ctx, x, y, r, innerColor, outerAlpha = 0) {
  const g = ctx.createRadialGradient(x, y, 0, x, y, r);
  g.addColorStop(0, innerColor);
  g.addColorStop(1, `rgba(0,0,0,${outerAlpha})`);
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.fill();
}

function drawSlashArc(ctx, cx, cy, rx, ry, startA, endA, color, coreColor, thickness = 18, alpha = 1) {
  ctx.save();
  ctx.globalAlpha *= alpha;
  ctx.translate(cx, cy);
  ctx.globalCompositeOperation = 'lighter';

  const steps = 18;
  const outer = [];
  const inner = [];
  for (let i = 0; i <= steps; i++) {
    const t = i / steps;
    const a = lerp(startA, endA, t);
    const taper = Math.sin(t * Math.PI);
    const w = thickness * (0.2 + 0.95 * taper);
    outer.push([Math.cos(a) * (rx + w * 0.5), Math.sin(a) * (ry + w * 0.5)]);
    inner.unshift([Math.cos(a) * (rx - w * 0.5), Math.sin(a) * (ry - w * 0.5)]);
  }
  drawPolygon(ctx, outer.concat(inner), color, null, 0);

  // Hot white inner core
  const outer2 = [];
  const inner2 = [];
  for (let i = 0; i <= steps; i++) {
    const t = i / steps;
    const a = lerp(startA, endA, t);
    const taper = Math.sin(t * Math.PI);
    const w = thickness * 0.36 * taper;
    outer2.push([Math.cos(a) * (rx + w), Math.sin(a) * (ry + w)]);
    inner2.unshift([Math.cos(a) * (rx - w), Math.sin(a) * (ry - w)]);
  }
  drawPolygon(ctx, outer2.concat(inner2), coreColor, null, 0);
  ctx.restore();
}

function drawKatana(ctx, x, y, angle, len, bladeColor, glowColor, alpha = 1) {
  ctx.save();
  ctx.globalAlpha *= alpha;
  ctx.translate(x, y);
  ctx.rotate(angle);

  // Soft blade aura
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  ctx.fillStyle = glowColor;
  ctx.globalAlpha *= 0.38;
  ctx.beginPath();
  ctx.moveTo(14, -7);
  ctx.quadraticCurveTo(len * 0.6, -12, len + 8, -4);
  ctx.lineTo(len, 6);
  ctx.quadraticCurveTo(len * 0.5, 4, 14, 5);
  ctx.closePath();
  ctx.fill();
  ctx.restore();

  // Hilt
  drawCapsule(ctx, -18, 0, 12, 0, 3.8, 3.5, '#2b1b24', '#0c0812', 2);
  // Diamond wrap ticks
  ctx.strokeStyle = '#ffd166';
  ctx.lineWidth = 1.6;
  for (let i = -12; i < 8; i += 6) {
    ctx.beginPath();
    ctx.moveTo(i, -2.5);
    ctx.lineTo(i + 3, 2.5);
    ctx.stroke();
  }
  // Tsuba guard
  drawPolygon(ctx, [[11, -10], [16, -8], [16, 8], [11, 10]], '#ffd166', '#0c0812', 2);

  // Gently curved obsidian-solar glass blade
  ctx.beginPath();
  ctx.moveTo(16, -3.6);
  ctx.quadraticCurveTo(len * 0.58, -7.2, len, -8);
  ctx.lineTo(len - 7, 1.5);
  ctx.quadraticCurveTo(len * 0.54, 1.8, 16, 3.2);
  ctx.closePath();
  ctx.fillStyle = bladeColor;
  ctx.fill();
  ctx.lineWidth = 2;
  ctx.strokeStyle = '#0c0812';
  ctx.stroke();

  // Specular edge glint
  ctx.beginPath();
  ctx.moveTo(20, -1.6);
  ctx.quadraticCurveTo(len * 0.56, -4.6, len - 3, -6.2);
  ctx.strokeStyle = '#fff5d6';
  ctx.lineWidth = 1.8;
  ctx.stroke();

  ctx.restore();
}

export class GameRenderer {
  constructor(canvas) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d', { alpha: false });
    this._lastTime = 0;
    this._initProceduralAssets();
  }

  _initProceduralAssets() {
    const rng = seededRandom(20261228);

    // Rooftop Kiln skyline (far & mid layers)
    this.kilnFarBuildings = [];
    let bx = -120;
    while (bx < WORLD_W + 180) {
      const w = 48 + Math.floor(rng() * 88);
      const h = 140 + Math.floor(rng() * 210);
      const hasSpire = rng() > 0.65;
      const neonColor = rng() > 0.45 ? '#ff7043' : (rng() > 0.5 ? '#ffd166' : '#ff4f81');
      const windows = [];
      for (let wy = 24; wy < h - 22; wy += 16) {
        for (let wx = 10; wx < w - 12; wx += 14) {
          if (rng() > 0.52) windows.push({ x: wx, y: wy, c: rng() > 0.25 ? '#ffca7a' : '#ff7b54' });
        }
      }
      this.kilnFarBuildings.push({ x: bx, w, h, hasSpire, neonColor, windows });
      bx += w + 8 + Math.floor(rng() * 18);
    }

    this.kilnMidBuildings = [];
    let mx = -140;
    while (mx < WORLD_W + 200) {
      const w = 72 + Math.floor(rng() * 120);
      const h = 90 + Math.floor(rng() * 135);
      const hasRoofSign = rng() > 0.5;
      const signColor = rng() > 0.5 ? '#ff5938' : '#ffb84d';
      const signW = 28 + Math.floor(rng() * 42);
      const windows = [];
      for (let wy = 18; wy < h - 18; wy += 18) {
        for (let wx = 12; wx < w - 14; wx += 18) {
          if (rng() > 0.42) windows.push({ x: wx, y: wy, c: rng() > 0.35 ? '#ffd89a' : '#2de2e6' });
        }
      }
      this.kilnMidBuildings.push({ x: mx, w, h, hasRoofSign, signColor, signW, windows });
      mx += w + 12 + Math.floor(rng() * 24);
    }

    // Drifting ambient kiln embers
    this.kilnEmbers = [];
    for (let i = 0; i < 42; i++) {
      this.kilnEmbers.push({
        x: rng() * WORLD_W,
        y: rng() * (GROUND_Y + 40),
        speedY: 18 + rng() * 34,
        speedX: 12 + rng() * 24,
        phase: rng() * Math.PI * 2,
        size: 1.4 + rng() * 2.6,
        color: rng() > 0.4 ? '#ff9f43' : '#ffd166'
      });
    }

    // Puddle specs on rooftop deck
    this.kilnPuddles = [
      { x: 260, y: 636, w: 190, h: 16 },
      { x: 640, y: 650, w: 260, h: 20 },
      { x: 990, y: 634, w: 210, h: 17 },
      { x: 450, y: 682, w: 180, h: 13 },
      { x: 850, y: 686, w: 195, h: 14 }
    ];

    // Thunder Citadel stars/cloud bands & rain streaks
    this.stormClouds = [];
    for (let i = 0; i < 16; i++) {
      this.stormClouds.push({
        x: rng() * (WORLD_W + 300) - 150,
        y: 40 + rng() * 230,
        rx: 120 + rng() * 190,
        ry: 32 + rng() * 48,
        speed: 8 + rng() * 18,
        shade: 0.25 + rng() * 0.35
      });
    }

    this.rainDrops = [];
    for (let i = 0; i < 95; i++) {
      this.rainDrops.push({
        x: rng() * (WORLD_W + 240) - 120,
        y: rng() * WORLD_H,
        len: 20 + rng() * 32,
        speed: 860 + rng() * 340,
        alpha: 0.14 + rng() * 0.26
      });
    }

    this.citadelSpires = [
      { x: 160, w: 72, h: 310 },
      { x: 310, w: 48, h: 240 },
      { x: 490, w: 86, h: 390 },
      { x: 640, w: 118, h: 450 },
      { x: 790, w: 82, h: 375 },
      { x: 965, w: 54, h: 255 },
      { x: 1110, w: 76, h: 320 }
    ];

    // Reusable lightning bolt seed slots
    this.lightningBolts = [];
    for (let b = 0; b < 3; b++) {
      const segs = [];
      let cx = 0;
      let cy = 0;
      for (let s = 0; s < 10; s++) {
        const nx = cx + (rng() - 0.5) * 66;
        const ny = cy + 34 + rng() * 22;
        segs.push({ x1: cx, y1: cy, x2: nx, y2: ny, branch: rng() > 0.62 ? { dx: (rng() - 0.5) * 68, dy: 28 + rng() * 34 } : null });
        cx = nx;
        cy = ny;
      }
      this.lightningBolts.push(segs);
    }

    // Lantern positions for rooftop-kiln
    this.lanterns = [130, 290, 465, 640, 815, 990, 1150];
  }

  render(state) {
    const ctx = this.ctx;
    if (!ctx || !state) return;

    const t = typeof state.time === 'number' ? state.time : performance.now() / 1000;
    this._lastTime = t;

    const cameraX = typeof state.cameraX === 'number' ? state.cameraX : WORLD_W / 2;
    const cameraZoom = typeof state.cameraZoom === 'number' ? clamp(state.cameraZoom, 0.92, 1.28) : 1.0;
    const shake = typeof state.shake === 'number' ? state.shake : 0;
    const shakeX = shake > 0.1 ? Math.sin(t * 73.1) * shake * 1.4 : 0;
    const shakeY = shake > 0.1 ? Math.cos(t * 91.7) * shake * 1.1 : 0;

    ctx.save();
    // Background fill prevents any edge flash during shake
    ctx.fillStyle = state.arenaId === 'thunder-citadel' ? '#070a18' : '#160b24';
    ctx.fillRect(0, 0, WORLD_W, WORLD_H);

    // Subtle parallax camera transform
    const camOffsetX = (WORLD_W / 2 - cameraX) * 0.45;
    ctx.translate(WORLD_W / 2 + shakeX, WORLD_H * 0.54 + shakeY);
    ctx.scale(cameraZoom, cameraZoom);
    ctx.translate(-WORLD_W / 2 + camOffsetX, -WORLD_H * 0.54);

    // 1. Arena background & floor
    if (state.arenaId === 'thunder-citadel') {
      this._renderThunderCitadel(ctx, t, state);
    } else {
      this._renderRooftopKiln(ctx, t, state);
    }

    // 2. Dim arena sharply during Super Flash or lightly during KO slow-mo
    const sf = state.superFlash;
    if (sf && sf.active) {
      ctx.fillStyle = 'rgba(8, 4, 18, 0.72)';
      ctx.fillRect(-200, -160, WORLD_W + 400, WORLD_H + 320);
      this._renderSuperBackdropRays(ctx, sf, t);
    } else if (state.phase === 'ko' || state.slowMo > 0) {
      ctx.fillStyle = 'rgba(18, 6, 16, 0.28)';
      ctx.fillRect(-200, -160, WORLD_W + 400, WORLD_H + 320);
    }

    // 3. Fighters, shadows, and afterimages
    const fighters = Array.isArray(state.fighters) ? state.fighters : [];
    const sorted = fighters.slice().sort((a, b) => {
      const aAtk = a && (a.action === 'super' || a.action === 'attack') ? 1 : 0;
      const bAtk = b && (b.action === 'super' || b.action === 'attack') ? 1 : 0;
      return aAtk - bAtk;
    });

    // Contact shadows first (always beneath everyone)
    for (const f of sorted) {
      if (f) this._renderShadow(ctx, f);
    }

    // Afterimages
    for (const f of sorted) {
      if (f && Array.isArray(f.afterimages)) {
        for (const ghost of f.afterimages) {
          this._renderAfterimage(ctx, f, ghost);
        }
      }
    }

    // Fighters
    for (const f of sorted) {
      if (f) this._renderFighter(ctx, f, t, state.arenaId);
    }

    // 4. Projectiles & beams
    if (Array.isArray(state.projectiles)) {
      for (const p of state.projectiles) {
        if (p) this._renderProjectile(ctx, p, t);
      }
    }

    // 5. Particles (sparks, blocks, dust, embers, rings, slashes)
    if (Array.isArray(state.particles)) {
      for (const pt of state.particles) {
        if (pt) this._renderParticle(ctx, pt);
      }
    }

    // 6. Floating combat text (world space)
    if (Array.isArray(state.floatingTexts)) {
      for (const ft of state.floatingTexts) {
        if (ft) this._renderFloatingText(ctx, ft);
      }
    }

    // Foreground rain overlay for Thunder Citadel (thin angled sheets)
    if (state.arenaId === 'thunder-citadel' && !(sf && sf.active)) {
      this._renderRainOverlay(ctx, t, 0.55);
    }

    ctx.restore();

    // 7. Screen-space atmosphere vignette & Super Flash portrait cut-in
    this._renderVignette(ctx, state);
    if (sf && sf.active) {
      this._renderSuperFlashOverlay(ctx, sf, t);
    }
  }

  // ============================================================
  // ARENA 1: ROOFTOP KILN (Dusk Neon Rooftop)
  // ============================================================
  _renderRooftopKiln(ctx, t, state) {
    const camX = (typeof state.cameraX === 'number' ? state.cameraX : WORLD_W / 2) - WORLD_W / 2;

    // Sky gradient: twilight violet -> crimson -> amber kiln glow
    const sky = ctx.createLinearGradient(0, -40, 0, GROUND_Y);
    sky.addColorStop(0.0, '#120922');
    sky.addColorStop(0.28, '#2d1236');
    sky.addColorStop(0.56, '#7b263d');
    sky.addColorStop(0.80, '#d25b32');
    sky.addColorStop(1.0, '#f5a552');
    ctx.fillStyle = sky;
    ctx.fillRect(-200, -140, WORLD_W + 400, GROUND_Y + 150);

    // Subtle twilight stars near zenith
    ctx.fillStyle = 'rgba(255, 240, 210, 0.55)';
    for (let i = 0; i < 24; i++) {
      const sx = ((i * 197 + 63) % WORLD_W);
      const sy = ((i * 89 + 21) % 150) + 16;
      const tw = 0.45 + 0.55 * Math.sin(t * 2.1 + i * 1.7);
      ctx.globalAlpha = tw * 0.55;
      ctx.fillRect(sx, sy, 2.2, 2.2);
    }
    ctx.globalAlpha = 1;

    // Giant low dusk sun disk shining majestically above the skyline
    const sunX = WORLD_W * 0.5 - camX * 0.08;
    const sunY = 326;
    drawGlowCircle(ctx, sunX, sunY, 360, 'rgba(255, 166, 77, 0.42)', 0);
    const sunGrad = ctx.createLinearGradient(sunX, sunY - 128, sunX, sunY + 128);
    sunGrad.addColorStop(0, '#fff4bf');
    sunGrad.addColorStop(0.45, '#ffae42');
    sunGrad.addColorStop(1, '#e84338');
    ctx.fillStyle = sunGrad;
    ctx.beginPath();
    ctx.arc(sunX, sunY, 128, 0, Math.PI * 2);
    ctx.fill();

    // Subtle atmospheric horizon bands across lower sun
    ctx.fillStyle = 'rgba(162, 48, 52, 0.34)';
    for (let b = 0; b < 4; b++) {
      const by = sunY + 32 + b * 22;
      const bh = 4 + b * 2.5;
      ctx.fillRect(sunX - 132, by, 264, bh);
    }

    // Soft drifting sunset clouds
    ctx.fillStyle = 'rgba(255, 145, 92, 0.16)';
    for (let i = 0; i < 6; i++) {
      const cx = ((i * 270 + t * (6 + i * 1.6)) % (WORLD_W + 320)) - 160;
      const cy = 128 + (i % 3) * 64;
      ctx.beginPath();
      ctx.ellipse(cx, cy, 115 + (i % 2) * 45, 16, 0, 0, Math.PI * 2);
      ctx.fill();
    }

    // Far city skyline
    ctx.save();
    ctx.translate(-camX * 0.12, 0);
    for (const b of this.kilnFarBuildings) {
      const top = GROUND_Y - 108 - b.h;
      ctx.fillStyle = '#241129';
      ctx.fillRect(b.x, top, b.w, b.h + 120);
      if (b.hasSpire) {
        ctx.fillRect(b.x + b.w * 0.48, top - 34, 3, 34);
        ctx.fillStyle = b.neonColor;
        ctx.beginPath();
        ctx.arc(b.x + b.w * 0.495, top - 34, 2.5 + 0.8 * Math.sin(t * 3 + b.x), 0, Math.PI * 2);
        ctx.fill();
      }
      // Subtle sunset rim on building edge facing sun
      ctx.fillStyle = 'rgba(255, 152, 82, 0.22)';
      ctx.fillRect(b.x + (b.x < sunX ? b.w - 3 : 0), top, 3, b.h);
      // Warm windows
      for (const win of b.windows) {
        ctx.fillStyle = win.c;
        ctx.globalAlpha = 0.28 + 0.14 * Math.sin(t * 1.1 + b.x + win.y);
        ctx.fillRect(b.x + win.x, top + win.y, 6, 8);
      }
      ctx.globalAlpha = 1;
    }
    ctx.restore();

    // Distant elevated monorail viaduct & gliding illuminated train
    const railY = 392;
    ctx.fillStyle = '#1b0d20';
    ctx.fillRect(-160, railY, WORLD_W + 320, 12);
    ctx.fillStyle = 'rgba(255, 174, 92, 0.28)';
    ctx.fillRect(-160, railY, WORLD_W + 320, 2);
    for (let px = -40; px < WORLD_W + 120; px += 170) {
      ctx.fillStyle = '#180b1d';
      ctx.fillRect(px - camX * 0.18, railY + 12, 16, 110);
    }

    // Animated monorail car moving continuously across horizon
    const trainSpan = WORLD_W + 760;
    const trainX = ((t * 145) % trainSpan) - 420;
    const trainLen = 310;
    // Soft glow wake behind train
    const wakeGrad = ctx.createLinearGradient(trainX - 80, railY, trainX, railY);
    wakeGrad.addColorStop(0, 'rgba(255, 180, 90, 0)');
    wakeGrad.addColorStop(1, 'rgba(255, 200, 120, 0.35)');
    ctx.fillStyle = wakeGrad;
    ctx.fillRect(trainX - 80, railY - 12, 80, 8);
    // Train body
    drawPolygon(ctx, [
      [trainX, railY - 2],
      [trainX + trainLen - 18, railY - 2],
      [trainX + trainLen + 10, railY - 8],
      [trainX + trainLen - 10, railY - 20],
      [trainX + 6, railY - 20]
    ], '#2c172e', '#0d0713', 1.5);
    // Glowing passenger windows
    ctx.fillStyle = '#ffdf9a';
    for (let wx = trainX + 18; wx < trainX + trainLen - 28; wx += 24) {
      ctx.fillRect(wx, railY - 15, 16, 7);
    }
    // Headlight beam cone
    const headGrad = ctx.createLinearGradient(trainX + trainLen, railY - 10, trainX + trainLen + 95, railY - 4);
    headGrad.addColorStop(0, 'rgba(255, 244, 196, 0.55)');
    headGrad.addColorStop(1, 'rgba(255, 244, 196, 0)');
    ctx.fillStyle = headGrad;
    ctx.beginPath();
    ctx.moveTo(trainX + trainLen + 4, railY - 11);
    ctx.lineTo(trainX + trainLen + 95, railY - 22);
    ctx.lineTo(trainX + trainLen + 95, railY + 2);
    ctx.closePath();
    ctx.fill();

    // Mid-layer buildings & neon signage
    ctx.save();
    ctx.translate(-camX * 0.25, 0);
    for (const b of this.kilnMidBuildings) {
      const top = GROUND_Y - 72 - b.h;
      ctx.fillStyle = '#180d1e';
      ctx.fillRect(b.x, top, b.w, b.h + 85);
      // Warm rim highlight
      ctx.fillStyle = 'rgba(255, 128, 64, 0.25)';
      ctx.fillRect(b.x, top, b.w, 2.5);
      if (b.hasRoofSign) {
        const pulse = 0.72 + 0.28 * Math.sin(t * 2.7 + b.x * 0.05);
        ctx.fillStyle = '#140819';
        ctx.fillRect(b.x + 12, top - 28, b.signW, 22);
        ctx.strokeStyle = b.signColor;
        ctx.globalAlpha = pulse;
        ctx.lineWidth = 2;
        ctx.strokeRect(b.x + 12, top - 28, b.signW, 22);
        // Clean geometric sign bars (no garbled letters)
        ctx.fillStyle = b.signColor;
        ctx.fillRect(b.x + 18, top - 21, b.signW - 12, 3);
        ctx.fillRect(b.x + 18, top - 14, (b.signW - 12) * 0.65, 3);
        ctx.globalAlpha = 1;
      }
      for (const win of b.windows) {
        ctx.fillStyle = win.c;
        ctx.globalAlpha = 0.34;
        ctx.fillRect(b.x + win.x, top + win.y, 8, 10);
      }
      ctx.globalAlpha = 1;
    }
    ctx.restore();

    // Kiln exhaust vents puffing sunlit mist behind the parapet
    for (const vx of [210, 1070]) {
      for (let s = 0; s < 3; s++) {
        const age = (t * 0.42 + s * 0.33) % 1;
        const px = vx + Math.sin(t + s * 2) * 18 + age * 40;
        const py = 505 - age * 110;
        ctx.fillStyle = `rgba(255, 198, 148, ${(1 - age) * 0.14})`;
        ctx.beginPath();
        ctx.arc(px, py, 20 + age * 38, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    // Rooftop low parapet & ornate kiln railing behind ground line
    const paraY = GROUND_Y - 68;
    ctx.fillStyle = '#241424';
    ctx.fillRect(-160, paraY, WORLD_W + 320, 72);
    ctx.fillStyle = '#402236';
    ctx.fillRect(-160, paraY, WORLD_W + 320, 8);
    // Glowing amber strip along parapet edge
    ctx.fillStyle = 'rgba(255, 152, 68, 0.55)';
    ctx.fillRect(-160, paraY + 8, WORLD_W + 320, 2);

    // Traditional-neon posts + curved torii frame at far left & right edges
    for (const px of [90, 320, 640, 960, 1190]) {
      ctx.fillStyle = '#1b0f1e';
      ctx.fillRect(px - 8, paraY - 12, 16, 82);
      ctx.fillStyle = '#ff8a4c';
      ctx.globalAlpha = 0.5;
      ctx.fillRect(px - 2, paraY - 6, 4, 66);
      ctx.globalAlpha = 1;
    }

    // Overhead catenary wire & gently swaying paper lanterns
    ctx.strokeStyle = '#180c1c';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(-40, 128);
    ctx.quadraticCurveTo(WORLD_W * 0.5, 212, WORLD_W + 40, 128);
    ctx.stroke();

    for (let i = 0; i < this.lanterns.length; i++) {
      const lx = this.lanterns[i];
      const u = (lx + 40) / (WORLD_W + 80);
      const wireY = (1 - u) * (1 - u) * 128 + 2 * (1 - u) * u * 212 + u * u * 128;
      const sway = Math.sin(t * 1.45 + i * 0.9) * 0.14;
      const ly = wireY + 26;

      ctx.save();
      ctx.translate(lx, wireY);
      ctx.rotate(sway);
      // Hanging cord
      ctx.strokeStyle = '#241222';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo(0, 12);
      ctx.stroke();

      // Warm lantern halo
      const flick = 0.85 + 0.15 * Math.sin(t * 5.2 + i * 2.3);
      drawGlowCircle(ctx, 0, 28, 62 * flick, `rgba(255, 138, 60, ${0.28 * flick})`, 0);

      // Paper lantern body
      ctx.fillStyle = i % 2 === 0 ? '#ff6434' : '#ff9f43';
      ctx.beginPath();
      ctx.ellipse(0, 28, 16, 20, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#1b0d1b';
      ctx.lineWidth = 1.8;
      ctx.stroke();

      // Bright inner candle core
      ctx.fillStyle = `rgba(255, 240, 180, ${0.72 * flick})`;
      ctx.beginPath();
      ctx.ellipse(0, 29, 9, 12, 0, 0, Math.PI * 2);
      ctx.fill();

      // Ribs & caps
      ctx.strokeStyle = 'rgba(42, 16, 22, 0.55)';
      ctx.lineWidth = 1.1;
      for (const ry of [21, 28, 35]) {
        ctx.beginPath();
        ctx.moveTo(-14, ry);
        ctx.lineTo(14, ry);
        ctx.stroke();
      }
      ctx.fillStyle = '#1b0d1b';
      ctx.fillRect(-8, 8, 16, 5);
      ctx.fillRect(-7, 46, 14, 4);
      // Tassel
      ctx.fillStyle = '#ffd166';
      ctx.fillRect(-2, 50, 4, 12);
      ctx.restore();
      void ly;
    }

    // Wet stone-tile rooftop deck (foreground floor)
    const floorGrad = ctx.createLinearGradient(0, GROUND_Y - 4, 0, WORLD_H + 80);
    floorGrad.addColorStop(0, '#3a1f33');
    floorGrad.addColorStop(0.18, '#261426');
    floorGrad.addColorStop(0.65, '#190d1b');
    floorGrad.addColorStop(1, '#0e0712');
    ctx.fillStyle = floorGrad;
    ctx.fillRect(-200, GROUND_Y - 4, WORLD_W + 400, WORLD_H - GROUND_Y + 120);

    // Crisp illuminated ground line for clear fighter spacing
    ctx.fillStyle = '#ff9f43';
    ctx.globalAlpha = 0.65;
    ctx.fillRect(-160, GROUND_Y - 2, WORLD_W + 320, 3);
    ctx.globalAlpha = 1;

    // Perspective stone tile grid lines
    ctx.strokeStyle = 'rgba(255, 160, 96, 0.14)';
    ctx.lineWidth = 1.4;
    for (let i = -8; i <= 8; i++) {
      const topX = WORLD_W / 2 + i * 95;
      const botX = WORLD_W / 2 + i * 165;
      ctx.beginPath();
      ctx.moveTo(topX, GROUND_Y);
      ctx.lineTo(botX, WORLD_H + 60);
      ctx.stroke();
    }
    for (const rowY of [GROUND_Y + 26, GROUND_Y + 58, GROUND_Y + 96]) {
      ctx.beginPath();
      ctx.moveTo(-160, rowY);
      ctx.lineTo(WORLD_W + 160, rowY);
      ctx.stroke();
    }

    // Stage boundary neon markers at x = 90 and x = 1190
    for (const bx of [90, 1190]) {
      ctx.fillStyle = 'rgba(255, 130, 56, 0.35)';
      ctx.fillRect(bx - 3, GROUND_Y - 2, 6, 120);
    }

    // Shimmering rain puddles reflecting dusk sun & lanterns
    for (let i = 0; i < this.kilnPuddles.length; i++) {
      const pd = this.kilnPuddles[i];
      ctx.save();
      ctx.beginPath();
      ctx.ellipse(pd.x, pd.y, pd.w * 0.5, pd.h * 0.5, 0, 0, Math.PI * 2);
      ctx.fillStyle = 'rgba(255, 145, 78, 0.14)';
      ctx.fill();
      ctx.clip();
      // Shimmer bands inside puddle
      const shim = Math.sin(t * 2.8 + i * 1.9) * 14;
      ctx.fillStyle = 'rgba(255, 224, 150, 0.22)';
      ctx.fillRect(pd.x - 42 + shim, pd.y - 4, 84, 3);
      ctx.fillStyle = 'rgba(255, 110, 82, 0.18)';
      ctx.fillRect(pd.x - 68 - shim * 0.6, pd.y + 3, 120, 2.5);
      // Reflect nearest fighter glow softly
      for (const f of (state.fighters || [])) {
        if (!f) continue;
        if (Math.abs(f.x - pd.x) < pd.w * 0.65) {
          const pal = paletteFor(f.id, f.config);
          drawGlowCircle(ctx, f.x, pd.y, 48, `${pal.primary}44`, 0);
        }
      }
      ctx.restore();
    }

    // Drifting ambient kiln embers
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    for (const e of this.kilnEmbers) {
      const ey = (GROUND_Y + 40 - ((t * e.speedY + e.y) % (GROUND_Y + 80)));
      const ex = (e.x + t * e.speedX + Math.sin(t * 2.1 + e.phase) * 28) % (WORLD_W + 40) - 20;
      const alpha = 0.28 + 0.38 * Math.sin(t * 3.8 + e.phase);
      ctx.globalAlpha = clamp(alpha, 0.12, 0.72);
      ctx.fillStyle = e.color;
      ctx.beginPath();
      ctx.arc(ex, ey, e.size, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  // ============================================================
  // ARENA 2: THUNDER CITADEL (Storm Bridge)
  // ============================================================
  _renderThunderCitadel(ctx, t, state) {
    const camX = (typeof state.cameraX === 'number' ? state.cameraX : WORLD_W / 2) - WORLD_W / 2;

    // Periodic lightning flash envelope (dramatic, never strobing harshly)
    const cycle = t % 5.4;
    let flash = 0;
    if (cycle > 1.2 && cycle < 1.38) flash = 0.72 * (1 - Math.abs(cycle - 1.27) / 0.11);
    else if (cycle > 1.42 && cycle < 1.56) flash = 0.45 * (1 - Math.abs(cycle - 1.48) / 0.08);
    else if (cycle > 3.9 && cycle < 4.06) flash = 0.62 * (1 - Math.abs(cycle - 3.96) / 0.1);
    flash = clamp(flash, 0, 0.75);

    // Storm sky
    const sky = ctx.createLinearGradient(0, -40, 0, GROUND_Y);
    sky.addColorStop(0.0, '#050814');
    sky.addColorStop(0.38, '#0f1c3a');
    sky.addColorStop(0.75, '#1b355e');
    sky.addColorStop(1.0, '#2a587c');
    ctx.fillStyle = sky;
    ctx.fillRect(-200, -140, WORLD_W + 400, GROUND_Y + 150);

    // Distant storm horizon bloom
    drawGlowCircle(ctx, WORLD_W * 0.5, 420, 420, `rgba(45, 226, 230, ${0.14 + flash * 0.25})`, 0);

    // Rolling volumetric cloud banks
    for (const c of this.stormClouds) {
      const cx = ((c.x + t * c.speed) % (WORLD_W + 420)) - 210;
      ctx.fillStyle = `rgba(14, 24, 48, ${c.shade})`;
      ctx.beginPath();
      ctx.ellipse(cx, c.y, c.rx, c.ry, 0, 0, Math.PI * 2);
      ctx.fill();
      if (flash > 0.05) {
        ctx.fillStyle = `rgba(180, 235, 255, ${flash * 0.14})`;
        ctx.beginPath();
        ctx.ellipse(cx, c.y + 8, c.rx * 0.85, c.ry * 0.55, 0, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    // Forked lightning bolt when active
    if (flash > 0.12) {
      const boltIdx = Math.floor(t / 1.8) % this.lightningBolts.length;
      const anchorX = boltIdx === 0 ? 360 : boltIdx === 1 ? 920 : 640;
      ctx.save();
      ctx.translate(anchorX - camX * 0.1, 10);
      ctx.globalCompositeOperation = 'lighter';
      for (const pass of [
        { width: 9, color: `rgba(45, 226, 230, ${flash * 0.55})` },
        { width: 2.8, color: `rgba(235, 252, 255, ${flash})` }
      ]) {
        ctx.strokeStyle = pass.color;
        ctx.lineWidth = pass.width;
        ctx.lineCap = 'round';
        ctx.beginPath();
        for (const seg of this.lightningBolts[boltIdx]) {
          ctx.moveTo(seg.x1, seg.y1);
          ctx.lineTo(seg.x2, seg.y2);
          if (seg.branch) {
            ctx.moveTo(seg.x2, seg.y2);
            ctx.lineTo(seg.x2 + seg.branch.dx, seg.y2 + seg.branch.dy);
          }
        }
        ctx.stroke();
      }
      ctx.restore();
    }

    // Distant gothic-futurist citadel spires
    ctx.save();
    ctx.translate(-camX * 0.14, 0);
    for (const sp of this.citadelSpires) {
      const base = GROUND_Y - 56;
      const top = base - sp.h;
      drawPolygon(ctx, [
        [sp.x - sp.w * 0.55, base],
        [sp.x - sp.w * 0.34, top + 65],
        [sp.x - sp.w * 0.12, top + 20],
        [sp.x, top],
        [sp.x + sp.w * 0.12, top + 20],
        [sp.x + sp.w * 0.34, top + 65],
        [sp.x + sp.w * 0.55, base]
      ], '#0d1528', '#1f365c', 1.4);
      // Glowing vertical energy slits
      const slitAlpha = 0.35 + 0.25 * Math.sin(t * 2.4 + sp.x * 0.02);
      ctx.fillStyle = `rgba(45, 226, 230, ${slitAlpha})`;
      ctx.fillRect(sp.x - 3, top + 85, 6, sp.h - 140);
      if (sp.x === 640) {
        // Grand central beacon
        drawGlowCircle(ctx, sp.x, top + 34, 72, 'rgba(45, 226, 230, 0.38)', 0);
        ctx.fillStyle = '#d9fcff';
        ctx.beginPath();
        ctx.arc(sp.x, top + 34, 8, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    ctx.restore();

    // Suspension bridge cables sweeping dramatically to twin foreground pylons
    ctx.strokeStyle = '#182b47';
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.moveTo(150, 220);
    ctx.quadraticCurveTo(WORLD_W * 0.5, 495, 1130, 220);
    ctx.stroke();
    ctx.strokeStyle = 'rgba(45, 226, 230, 0.32)';
    ctx.lineWidth = 1.6;
    for (let sx = 240; sx <= 1040; sx += 80) {
      const u = (sx - 150) / (1130 - 150);
      const cy = (1 - u) * (1 - u) * 220 + 2 * (1 - u) * u * 495 + u * u * 220;
      ctx.beginPath();
      ctx.moveTo(sx, cy);
      ctx.lineTo(sx, GROUND_Y - 38);
      ctx.stroke();
    }

    // Twin pulsing energy pylons flanking the arena
    for (const side of [-1, 1]) {
      const px = side === -1 ? 150 : 1130;
      const base = GROUND_Y - 8;
      const pulse = 0.65 + 0.35 * Math.sin(t * 4.2 + (side === 1 ? Math.PI : 0));

      // Upward energy beam shaft
      const shaftGrad = ctx.createLinearGradient(px, 60, px, base - 340);
      shaftGrad.addColorStop(0, 'rgba(45, 226, 230, 0)');
      shaftGrad.addColorStop(1, `rgba(45, 226, 230, ${0.28 * pulse})`);
      ctx.fillStyle = shaftGrad;
      ctx.fillRect(px - 22, 0, 44, base - 330);

      // Pylon steel tower
      drawPolygon(ctx, [
        [px - 42, base],
        [px - 24, base - 360],
        [px + 24, base - 360],
        [px + 42, base]
      ], '#121d33', '#2d4b75', 2);

      // Pulsing core strip
      ctx.fillStyle = `rgba(45, 226, 230, ${0.55 + 0.35 * pulse})`;
      ctx.fillRect(px - 6, base - 340, 12, 300);

      // Rotating energy rings around pylon crown
      for (let r = 0; r < 3; r++) {
        const ry = base - 310 + r * 44;
        const rx = 38 + Math.sin(t * 3 + r) * 5;
        ctx.strokeStyle = r === 1 ? `rgba(255, 243, 176, ${0.65 * pulse})` : `rgba(45, 226, 230, ${0.8 * pulse})`;
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.ellipse(px, ry, rx, 9, 0, 0, Math.PI * 2);
        ctx.stroke();
      }
      drawGlowCircle(ctx, px, base - 355, 68 * pulse, 'rgba(45, 226, 230, 0.45)', 0);
      ctx.fillStyle = '#fff8cf';
      ctx.beginPath();
      ctx.arc(px, base - 355, 11, 0, Math.PI * 2);
      ctx.fill();
    }

    // Bridge back parapet & iron railing
    ctx.fillStyle = '#111b30';
    ctx.fillRect(-160, GROUND_Y - 52, WORLD_W + 320, 56);
    ctx.fillStyle = '#203759';
    ctx.fillRect(-160, GROUND_Y - 52, WORLD_W + 320, 8);
    ctx.fillStyle = 'rgba(45, 226, 230, 0.48)';
    ctx.fillRect(-160, GROUND_Y - 44, WORLD_W + 320, 2);

    // Rain-slicked storm bridge stone/steel deck
    const deck = ctx.createLinearGradient(0, GROUND_Y - 4, 0, WORLD_H + 80);
    deck.addColorStop(0, '#1c324f');
    deck.addColorStop(0.22, '#101d33');
    deck.addColorStop(0.75, '#091120');
    deck.addColorStop(1, '#050912');
    ctx.fillStyle = deck;
    ctx.fillRect(-200, GROUND_Y - 4, WORLD_W + 400, WORLD_H - GROUND_Y + 120);

    // Ground horizon line & glowing center conduit
    ctx.fillStyle = '#2de2e6';
    ctx.globalAlpha = 0.72 + flash * 0.25;
    ctx.fillRect(-160, GROUND_Y - 2, WORLD_W + 320, 3);
    ctx.globalAlpha = 1;

    // Perspective steel bridge plates
    ctx.strokeStyle = 'rgba(110, 220, 245, 0.16)';
    ctx.lineWidth = 1.6;
    for (let i = -8; i <= 8; i++) {
      ctx.beginPath();
      ctx.moveTo(WORLD_W / 2 + i * 95, GROUND_Y);
      ctx.lineTo(WORLD_W / 2 + i * 170, WORLD_H + 60);
      ctx.stroke();
    }
    // Pulsing floor energy conduit racing toward center
    const pulseX = (t * 280) % 520;
    ctx.fillStyle = 'rgba(45, 226, 230, 0.35)';
    ctx.fillRect(640 - pulseX - 50, GROUND_Y + 16, 50, 3);
    ctx.fillRect(640 + pulseX, GROUND_Y + 16, 50, 3);
    // Center emblem
    ctx.strokeStyle = 'rgba(45, 226, 230, 0.42)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.ellipse(640, GROUND_Y + 42, 74, 15, 0, 0, Math.PI * 2);
    ctx.stroke();

    // Subtle rain splash ticks along floor surface
    ctx.strokeStyle = 'rgba(190, 245, 255, 0.34)';
    ctx.lineWidth = 1.2;
    for (let i = 0; i < 20; i++) {
      const rx = ((i * 97 + Math.floor(t * 28) * 19) % WORLD_W);
      const ry = GROUND_Y + 12 + ((i * 43) % 92);
      const s = 4 + ((t * 18 + i) % 5);
      ctx.beginPath();
      ctx.ellipse(rx, ry, s * 1.6, s * 0.42, 0, 0, Math.PI * 2);
      ctx.stroke();
    }

    // Background rain sheet
    this._renderRainOverlay(ctx, t, 0.38);
  }

  _renderRainOverlay(ctx, t, opacityScale = 0.5) {
    ctx.save();
    ctx.strokeStyle = 'rgba(185, 235, 255, 0.55)';
    ctx.lineWidth = 1.25;
    for (const d of this.rainDrops) {
      const y = (d.y + t * d.speed) % (WORLD_H + 140) - 70;
      const x = (d.x - t * d.speed * 0.22) % (WORLD_W + 240);
      const wx = x < -120 ? x + WORLD_W + 240 : x;
      ctx.globalAlpha = d.alpha * opacityScale;
      ctx.beginPath();
      ctx.moveTo(wx, y);
      ctx.lineTo(wx - d.len * 0.22, y + d.len);
      ctx.stroke();
    }
    ctx.restore();
  }

  // ============================================================
  // SHADOW & AFTERIMAGE
  // ============================================================
  _renderShadow(ctx, f) {
    const height = Math.max(0, -f.y);
    const scale = clamp(1 - height / 340, 0.35, 1.0);
    const baseRx = f.id === 'mortar' ? 68 : f.id === 'lyra' ? 42 : 50;
    ctx.save();
    ctx.fillStyle = `rgba(5, 3, 10, ${0.56 * scale})`;
    ctx.beginPath();
    ctx.ellipse(f.x, GROUND_Y + 4, baseRx * scale, 12 * scale, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  _renderAfterimage(ctx, f, ghost) {
    if (!ghost || ghost.alpha <= 0.02) return;
    const pal = paletteFor(f.id, f.config);
    ctx.save();
    ctx.globalAlpha = clamp(ghost.alpha * 0.42, 0, 0.5);
    ctx.globalCompositeOperation = 'lighter';
    this._drawArticulatedFighter(
      ctx,
      {
        ...f,
        x: ghost.x,
        y: ghost.y,
        facing: ghost.facing ?? f.facing,
        action: ghost.action || f.action,
        moveKey: ghost.moveKey ?? null,
        moveFrame: ghost.moveFrame || 6,
        actionTimer: ghost.actionTimer || 0,
        hitFlash: 0,
        _silhouetteColor: pal.primary
      },
      this._lastTime,
      true
    );
    ctx.restore();
  }

  // ============================================================
  // FIGHTERS (Pose Solver + Stylized Articulated Cel Rig)
  // ============================================================
  _renderFighter(ctx, f, t, arenaId) {
    const pal = paletteFor(f.id, f.config);
    const sx = f.x;
    const sy = GROUND_Y + f.y;

    // Dramatic energy aura behind fighter when using super / high meter / Volt storm
    const isSuper = f.action === 'super';
    const isSpecial = f.action === 'attack' && f.moveKey && (f.moveKey.startsWith('sp') || f.moveKey === 'superMove');
    const meterFull = f.meter >= 100;
    if (isSuper || isSpecial || meterFull || f.id === 'volt' && f.action === 'victory') {
      this._renderFighterAura(ctx, sx, sy, pal, isSuper ? 1.0 : isSpecial ? 0.65 : 0.28, f.id, t);
    }

    this._drawArticulatedFighter(ctx, f, t, false, arenaId);

    // Diegetic guard shield when blocking
    if (f.action === 'block' || f.blocking) {
      const shieldX = sx + f.facing * (f.id === 'mortar' ? 56 : 46);
      const shieldY = sy - (f.crouching ? 62 : 94);
      const pulse = 0.8 + 0.2 * Math.sin(t * 22);
      const hitBoost = f.hitFlash > 0 ? 1.0 : 0.0;
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      ctx.translate(shieldX, shieldY);
      ctx.scale(f.facing, 1);
      // Glowing curved hexagonal shield arc
      ctx.strokeStyle = hitBoost > 0 ? '#ffffff' : pal.secondary;
      ctx.lineWidth = 4.5 + hitBoost * 3;
      ctx.globalAlpha = 0.72 * pulse + hitBoost * 0.28;
      ctx.beginPath();
      ctx.ellipse(0, 0, 22 + hitBoost * 6, 52 + hitBoost * 6, 0, -Math.PI * 0.52, Math.PI * 0.52);
      ctx.stroke();

      ctx.fillStyle = hitBoost > 0 ? 'rgba(255,255,255,0.4)' : `${pal.primary}44`;
      ctx.beginPath();
      ctx.ellipse(-6, 0, 20, 48, 0, -Math.PI * 0.5, Math.PI * 0.5);
      ctx.fill();
      ctx.restore();
    }
  }

  _renderFighterAura(ctx, x, y, pal, intensity, fighterId, t) {
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    const h = fighterId === 'mortar' ? 210 : 185;
    const w = fighterId === 'mortar' ? 92 : 70;

    drawGlowCircle(ctx, x, y - h * 0.48, w * (1.2 + intensity * 0.45), `${pal.aura}${Math.round(clamp(intensity * 115, 0, 180)).toString(16).padStart(2, '0')}`, 0);

    // Rising DBZ-style jagged flame tongues
    const tongues = intensity > 0.7 ? 11 : 6;
    for (let i = 0; i < tongues; i++) {
      const ang = (i / tongues) * Math.PI - Math.PI;
      const spread = Math.cos(ang) * w * 0.72;
      const flick = Math.sin(t * 24 + i * 2.1);
      const flameH = h * (0.48 + 0.46 * intensity) + flick * 26;
      const bx = x + spread * (0.65 + intensity * 0.3);
      ctx.fillStyle = i % 2 === 0 ? pal.aura : pal.secondary;
      ctx.globalAlpha = 0.24 * intensity;
      ctx.beginPath();
      ctx.moveTo(bx - 16, y + 4);
      ctx.quadraticCurveTo(bx - 8 + flick * 8, y - flameH * 0.55, bx + spread * 0.12, y - flameH);
      ctx.quadraticCurveTo(bx + 12 + flick * 6, y - flameH * 0.48, bx + 16, y + 4);
      ctx.closePath();
      ctx.fill();
    }

    // Electric arcs for Volt or full-intensity Supers
    if (fighterId === 'volt' || intensity > 0.8) {
      ctx.strokeStyle = '#e8fbff';
      ctx.lineWidth = 2.2;
      ctx.globalAlpha = 0.75 * intensity;
      for (let k = 0; k < 3; k++) {
        const ax = x + Math.sin(t * 31 + k * 2.7) * w * 0.65;
        const ay = y - 35 - ((t * 260 + k * 55) % (h * 0.75));
        ctx.beginPath();
        ctx.moveTo(ax, ay + 24);
        ctx.lineTo(ax + (k % 2 ? 12 : -12), ay + 10);
        ctx.lineTo(ax + (k % 2 ? -6 : 6), ay);
        ctx.stroke();
      }
    }

    // Base shockwave ring
    if (intensity > 0.55) {
      const rp = (t * 2.6) % 1;
      ctx.strokeStyle = pal.secondary;
      ctx.globalAlpha = (1 - rp) * 0.65 * intensity;
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.ellipse(x, y + 2, 34 + rp * 95, 10 + rp * 18, 0, 0, Math.PI * 2);
      ctx.stroke();
    }
    ctx.restore();
  }

  _solvePose(f, t) {
    const id = f.id || 'kaze';
    const act = f.action || 'idle';
    const mk = f.moveKey || '';
    const mf = typeof f.moveFrame === 'number' ? f.moveFrame : 0;
    const at = typeof f.actionTimer === 'number' ? f.actionTimer : 0;

    // Proportions per fighter (anchor = (0,0) at feet between stance)
    const isMortar = id === 'mortar';
    const isLyra = id === 'lyra';
    const hipYBase = isMortar ? -78 : isLyra ? -86 : -82;

    // Default neutral guard pose (in fighter-local space facing +X)
    const p = {
      hipX: 0,
      hipY: hipYBase,
      torsoLean: isMortar ? 8 : isLyra ? 2 : 5,
      torsoLen: isMortar ? 56 : isLyra ? 46 : 50,
      headTilt: 0,
      bodyRot: 0,
      bodyOffsetY: 0,
      // Local positions relative to (0,0) feet:
      fFoot: [22, 0],
      bFoot: [-22, 0],
      fKnee: [26, -42],
      bKnee: [-18, -42],
      fHand: [36, -108],
      bHand: [10, -102],
      fElbow: [18, -94],
      bElbow: [-14, -92],
      slashArc: null,
      weaponAngle: -0.65,
      weaponHand: 'f',
      hideWeapon: false
    };

    const breathe = Math.sin(t * (id === 'lyra' ? 4.4 : id === 'mortar' ? 2.6 : 3.6));

    if (act === 'idle') {
      p.hipY += breathe * 3.5;
      if (id === 'kaze') {
        p.fHand = [34, -102 + breathe * 3];
        p.bHand = [-14, -108 + breathe * 2];
        p.weaponAngle = -2.45;
      } else if (id === 'volt') {
        p.hipY += Math.abs(Math.sin(t * 7.2)) * 2.5 - 1.5;
        p.fHand = [38, -116 + breathe * 4];
        p.bHand = [14, -106 - breathe * 3];
        p.torsoLean = 9;
      } else if (id === 'mortar') {
        p.fFoot = [28, 0];
        p.bFoot = [-28, 0];
        p.fHand = [46, -98 + breathe * 4];
        p.bHand = [-26, -104 + breathe * 4];
        p.torsoLean = 12;
      } else if (id === 'lyra') {
        p.hipY += breathe * 5;
        p.fFoot = [16, 0];
        p.bFoot = [-20, -2];
        p.fHand = [38, -124 + breathe * 5];
        p.bHand = [-32, -116 - breathe * 4];
        p.torsoLean = -2;
      }
      return p;
    }

    if (act === 'walk') {
      const cy = t * (id === 'mortar' ? 6.5 : 10.5) * (f.vx * f.facing >= 0 ? 1 : -1);
      const s = Math.sin(cy);
      const c = Math.cos(cy);
      p.hipY += Math.abs(c) * 4;
      p.fFoot = [s * 28 + 4, Math.min(0, -c * 14)];
      p.bFoot = [-s * 28 - 4, Math.min(0, c * 14)];
      p.fKnee = [p.fFoot[0] * 0.6 + 10, -40 + p.fFoot[1] * 0.4];
      p.bKnee = [p.bFoot[0] * 0.6 + 6, -40 + p.bFoot[1] * 0.4];
      p.fHand = [32 - s * 14, -108 + c * 6];
      p.bHand = [4 + s * 14, -104 - c * 6];
      p.torsoLean = f.vx * f.facing >= 0 ? 11 : -4;
      p.weaponAngle = -2.2 + s * 0.18;
      return p;
    }

    if (act === 'crouch') {
      p.hipY = isMortar ? -50 : -52;
      p.torsoLean = 16;
      p.fFoot = [26, 0];
      p.bFoot = [-24, 0];
      p.fKnee = [34, -28];
      p.bKnee = [-10, -26];
      p.fHand = [32, -74];
      p.bHand = [8, -72];
      p.weaponAngle = -0.2;
      return p;
    }

    if (act === 'jump') {
      const rising = (f.vy || 0) < 0;
      p.hipY += rising ? -6 : 2;
      p.torsoLean = rising ? 12 : -6;
      p.fFoot = rising ? [22, -26] : [26, -8];
      p.bFoot = rising ? [-26, -12] : [-20, -24];
      p.fKnee = [30, rising ? -60 : -46];
      p.bKnee = [-12, rising ? -46 : -54];
      p.fHand = rising ? [36, -138] : [40, -118];
      p.bHand = rising ? [-24, -118] : [-28, -134];
      p.weaponAngle = rising ? -1.4 : -0.4;
      return p;
    }

    if (act === 'dash') {
      const dir = (f.vx || 0) * f.facing >= 0 ? 1 : -1;
      p.torsoLean = dir * 24;
      p.hipY += 6;
      p.fFoot = [36 * dir, -6];
      p.bFoot = [-36 * dir, -14];
      p.fHand = [dir > 0 ? 44 : -24, -102];
      p.bHand = [dir > 0 ? -38 : 34, -96];
      p.weaponAngle = dir > 0 ? -2.85 : -0.35;
      return p;
    }

    if (act === 'block') {
      p.torsoLean = -8;
      p.hipY += 6;
      p.fFoot = [24, 0];
      p.bFoot = [-28, 0];
      p.fHand = [26, -126];
      p.bHand = [20, -106];
      p.fElbow = [28, -96];
      p.bElbow = [14, -92];
      p.weaponAngle = -1.75;
      return p;
    }

    if (act === 'hitstun') {
      const wobble = Math.sin(at * 1.9) * 4;
      p.torsoLean = -22 + wobble;
      p.headTilt = -0.35;
      p.hipX = -6;
      p.hipY += 4;
      p.fFoot = [14, 0];
      p.bFoot = [-28, 0];
      p.fHand = [14, -134];
      p.bHand = [-34, -118];
      p.weaponAngle = -2.9;
      return p;
    }

    if (act === 'knockdown') {
      p.bodyRot = -Math.PI * 0.48;
      p.bodyOffsetY = -18;
      p.fFoot = [16, 0];
      p.bFoot = [-14, -12];
      p.fHand = [22, -96];
      p.bHand = [-26, -108];
      p.weaponAngle = -0.4;
      return p;
    }

    if (act === 'wakeup') {
      const rise = clamp(at / 18, 0, 1);
      p.hipY = lerp(-40, hipYBase, rise);
      p.torsoLean = lerp(28, 6, rise);
      p.fHand = [lerp(36, 36, rise), lerp(-18, -108, rise)];
      p.bHand = [lerp(-18, 10, rise), lerp(-56, -102, rise)];
      return p;
    }

    if (act === 'defeat') {
      p.hipY = -36;
      p.torsoLean = 26;
      p.headTilt = 0.4;
      p.fFoot = [14, 0];
      p.bFoot = [-28, 0];
      p.fKnee = [26, -24];
      p.bKnee = [-16, -8];
      p.fHand = [26, -22];
      p.bHand = [-14, -68];
      p.weaponAngle = 0.45;
      return p;
    }

    if (act === 'victory') {
      if (id === 'kaze') {
        p.torsoLean = -3;
        p.fHand = [4, -106];
        p.bHand = [-18, -100];
        p.weaponAngle = -2.95;
      } else if (id === 'volt') {
        p.torsoLean = -6;
        p.fHand = [48, -158 + Math.sin(t * 8) * 4];
        p.bHand = [-32, -148];
      } else if (id === 'mortar') {
        p.torsoLean = -10;
        p.fHand = [54, -162];
        p.bHand = [-52, -162];
      } else {
        p.torsoLean = -5;
        p.fFoot = [12, 0];
        p.bFoot = [-22, -8];
        p.fHand = [42, -146];
        p.bHand = [-40, -138];
      }
      return p;
    }

    // ---- ATTACK & SUPER POSES ----
    if (act === 'attack' || act === 'super') {
      const mCfg = f.config && f.config.moves ? f.config.moves[mk] : null;
      const startup = mCfg ? (mCfg.startup || 6) : 6;
      const active = mCfg ? (mCfg.active || 6) : 6;
      const recovery = mCfg ? (mCfg.recovery || 12) : 12;

      let phase = 'active';
      let u = 1;
      if (mf < startup) {
        phase = 'startup';
        u = startup > 0 ? mf / startup : 1;
      } else if (mf >= startup + active) {
        phase = 'recovery';
        u = recovery > 0 ? 1 - clamp((mf - startup - active) / recovery, 0, 1) : 0;
      }

      const pal = paletteFor(id, f.config);
      const ext = phase === 'startup' ? -0.35 * u : phase === 'active' ? 1.0 : easeOutCubic(u);

      if (mk === 'lp') {
        p.torsoLean = 14 * ext + 4;
        p.fHand = [lerp(14, 86, clamp(ext + 0.2, 0, 1)), -122];
        p.fElbow = [lerp(0, 44, clamp(ext + 0.2, 0, 1)), -118];
        p.bHand = [-10, -108];
        p.weaponAngle = -0.1;
        if (phase === 'active') {
          p.slashArc = { cx: 36, cy: -120, rx: 56, ry: 22, a0: -0.7, a1: 0.55, c: pal.secondary, th: 10 };
        }
      } else if (mk === 'hp') {
        p.torsoLean = phase === 'startup' ? -16 * u : 24 * ext;
        p.fFoot = [34, 0];
        p.fHand = phase === 'startup'
          ? [-22, -138]
          : [lerp(0, isMortar ? 112 : 98, ext), -114];
        p.fElbow = phase === 'startup' ? [-18, -110] : [50, -118];
        p.bHand = [-26, -100];
        p.weaponAngle = phase === 'startup' ? -2.2 : 0.08;
        if (phase === 'active') {
          p.slashArc = { cx: 48, cy: -110, rx: isMortar ? 88 : 92, ry: 48, a0: -1.15, a1: 0.85, c: pal.primary, th: 20 };
        }
      } else if (mk === 'lk') {
        p.torsoLean = -12 * ext;
        p.fFoot = [lerp(24, 84, clamp(ext + 0.15, 0, 1)), lerp(0, -68, clamp(ext + 0.15, 0, 1))];
        p.fKnee = [lerp(24, 48, clamp(ext + 0.15, 0, 1)), -62];
        p.bFoot = [-14, 0];
        p.fHand = [12, -112];
        p.bHand = [-22, -102];
        if (phase === 'active') {
          p.slashArc = { cx: 32, cy: -68, rx: 64, ry: 24, a0: -0.4, a1: 0.65, c: pal.secondary, th: 12 };
        }
      } else if (mk === 'hk') {
        p.torsoLean = -24 * ext;
        p.hipY -= 6 * Math.max(0, ext);
        p.fFoot = [lerp(18, 96, clamp(ext + 0.15, 0, 1)), lerp(-10, -118, clamp(ext + 0.15, 0, 1))];
        p.fKnee = [48, -96];
        p.bFoot = [-18, 0];
        p.fHand = [-10, -108];
        p.bHand = [-34, -92];
        if (phase === 'active') {
          p.slashArc = { cx: 38, cy: -102, rx: 78, ry: 44, a0: -1.25, a1: 0.45, c: pal.accent, th: 18 };
        }
      } else if (mk === 'spNeutral') {
        // Projectile thrust (dual palm or blade flick)
        p.torsoLean = phase === 'startup' ? -14 : 20;
        p.fHand = phase === 'startup' ? [-18, -108] : [76, -114];
        p.bHand = phase === 'startup' ? [-26, -98] : [64, -106];
        p.weaponAngle = -0.02;
        if (phase === 'active') {
          p.slashArc = { cx: 56, cy: -110, rx: 52, ry: 44, a0: -0.9, a1: 0.9, c: pal.accent, th: 16 };
        }
      } else if (mk === 'spForward') {
        // Dynamic lunge/rush strike
        p.torsoLean = 28;
        p.hipY += 6;
        p.fFoot = [38, -8];
        p.bFoot = [-40, -14];
        p.fHand = [104, -112];
        p.bHand = [-26, -102];
        p.weaponAngle = 0.04;
        if (phase === 'active') {
          p.slashArc = { cx: 60, cy: -108, rx: 94, ry: 34, a0: -0.75, a1: 0.75, c: pal.primary, th: 24 };
        }
      } else if (mk === 'spUp') {
        // Rising anti-air / uppercut / mirage teleport flare
        p.torsoLean = -8;
        p.fKnee = [30, -76];
        p.fFoot = [26, -42];
        p.bFoot = [-14, -6];
        p.fHand = [48, -178];
        p.bHand = [-20, -96];
        p.weaponAngle = -1.38;
        if (phase === 'active') {
          p.slashArc = { cx: 24, cy: -118, rx: 66, ry: 92, a0: -2.0, a1: 0.35, c: pal.secondary, th: 24 };
        }
      } else if (mk === 'throwMove') {
        p.torsoLean = 22;
        p.fHand = [72, -124];
        p.bHand = [58, -100];
        if (phase === 'active') {
          p.slashArc = { cx: 48, cy: -112, rx: 62, ry: 48, a0: -1.1, a1: 1.0, c: '#ffe066', th: 16 };
        }
      } else if (act === 'super' || mk === 'superMove') {
        // Signature Super Move finishes!
        if (id === 'volt') {
          // Kamehameha-style dual palm forward blast
          p.torsoLean = 22;
          p.fFoot = [36, 0];
          p.bFoot = [-36, 0];
          p.fHand = [74, -112];
          p.bHand = [64, -106];
          p.slashArc = { cx: 74, cy: -110, rx: 46, ry: 52, a0: -1.2, a1: 1.2, c: '#99fbff', th: 22 };
        } else if (id === 'kaze') {
          // Cross-screen solar glass cleave
          p.torsoLean = 26;
          p.fFoot = [44, 0];
          p.bFoot = [-40, 0];
          p.fHand = [96, -108];
          p.bHand = [-28, -126];
          p.weaponAngle = -0.18;
          p.slashArc = { cx: 64, cy: -110, rx: 128, ry: 68, a0: -1.45, a1: 1.05, c: '#ffd166', th: 32 };
        } else if (id === 'mortar') {
          // Overhead seismic furnace slam
          p.torsoLean = 28;
          p.hipY += 12;
          p.fHand = [88, -44];
          p.bHand = [70, -48];
          p.slashArc = { cx: 78, cy: -28, rx: 112, ry: 42, a0: -Math.PI, a1: 0.2, c: '#ff4d4d', th: 28 };
        } else {
          // Lyra spinning prism barrage
          p.torsoLean = Math.sin(t * 28) * 14;
          p.hipY -= 14;
          p.fFoot = [28, -28];
          p.bFoot = [-30, -18];
          p.fHand = [58, -138 + Math.sin(t * 26) * 24];
          p.bHand = [-58, -126 - Math.sin(t * 26) * 24];
          p.slashArc = { cx: 0, cy: -102, rx: 108, ry: 82, a0: t * 9, a1: t * 9 + 4.4, c: '#ff7eb6', th: 20 };
        }
      }
      return p;
    }

    return p;
  }

  _drawArticulatedFighter(ctx, f, t, isSilhouette = false, arenaId = 'rooftop-kiln') {
    const id = f.id || 'kaze';
    const pal = paletteFor(id, f.config);
    // Preserve silhouette on blocked hits (only the guard shield flashes!)
    const isBlocking = f.action === 'block' || f.blocking;
    const hitFlash = (f.hitFlash || 0) > 0 && !isSilhouette && !isBlocking;
    const silColor = f._silhouetteColor || pal.primary;
    const fillOrSil = (col) => (isSilhouette ? silColor : hitFlash ? '#fff2e2' : col);
    const strokeCol = isSilhouette ? 'transparent' : '#0b0712';
    const sw = isSilhouette ? 0 : 2.6;

    const p = this._solvePose(f, t);

    const isMortar = id === 'mortar';
    const isLyra = id === 'lyra';
    const scaleBody = isMortar ? 1.18 : 1.14;
    const thighR = isMortar ? 18 : isLyra ? 11.5 : 13.5;
    const calfR = isMortar ? 16 : isLyra ? 9.5 : 11.5;
    const armR = isMortar ? 16 : isLyra ? 8.5 : 10.5;
    const foreR = isMortar ? 18 : isLyra ? 7.8 : 10;

    // Arena rim-light tint
    const rimCol = arenaId === 'thunder-citadel' ? '#7cf7ff' : '#ffcb7d';

    ctx.save();
    ctx.translate(f.x, GROUND_Y + f.y + p.bodyOffsetY);
    ctx.scale((f.facing || 1) * scaleBody, scaleBody);
    if (p.bodyRot) ctx.rotate(p.bodyRot);

    const hipX = p.hipX;
    const hipY = p.hipY;
    const leanRad = (p.torsoLean * Math.PI) / 180;
    const shX = hipX + Math.sin(leanRad) * p.torsoLen;
    const shY = hipY - Math.cos(leanRad) * p.torsoLen;
    const headX = shX + Math.sin(leanRad) * (isMortar ? 20 : 22);
    const headY = shY - Math.cos(leanRad) * (isMortar ? 18 : 22);

    // ---- 1. Behind-body flowing cloth / accessories ----
    if (!isSilhouette) {
      if (id === 'kaze') {
        this._drawFlowingRibbon(ctx, shX - 6, shY + 2, -1, 58, 11, pal.primary, t, f.vx || 0, f.facing || 1);
        this._drawFlowingRibbon(ctx, shX - 2, shY + 8, -1, 42, 7, pal.secondary, t + 0.9, f.vx || 0, f.facing || 1);
      } else if (id === 'lyra') {
        this._drawFlowingRibbon(ctx, shX - 6, shY + 6, -1, 78, 9, pal.primary, t, f.vx || 0, f.facing || 1);
        this._drawFlowingRibbon(ctx, shX - 4, shY + 12, -1, 68, 7, pal.secondary, t + 1.3, f.vx || 0, f.facing || 1);
        // Back orbiting prism ring
        ctx.save();
        ctx.translate(shX - 36, shY - 8 + Math.sin(t * 4) * 8);
        ctx.rotate(t * 2.2);
        ctx.strokeStyle = pal.accent;
        ctx.lineWidth = 3.2;
        ctx.beginPath();
        ctx.ellipse(0, 0, 22, 9, 0.3, 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();
      } else if (id === 'mortar') {
        // Twin furnace smokestacks behind shoulders
        for (const ox of [-18, 2]) {
          drawPolygon(ctx, [
            [shX + ox - 7, shY + 4],
            [shX + ox - 9, shY - 30],
            [shX + ox + 9, shY - 30],
            [shX + ox + 7, shY + 4]
          ], fillOrSil('#3c2620'), strokeCol, 2.2);
          if (!hitFlash) {
            ctx.fillStyle = '#ff6b35';
            ctx.fillRect(shX + ox - 6, shY - 26, 12, 4);
            // Tiny rising exhaust smoke puffs
            const puff = (t * 1.4 + ox * 0.1) % 1;
            ctx.fillStyle = `rgba(255, 160, 100, ${(1 - puff) * 0.34})`;
            ctx.beginPath();
            ctx.arc(shX + ox - puff * 18, shY - 36 - puff * 28, 6 + puff * 12, 0, Math.PI * 2);
            ctx.fill();
          }
        }
      } else if (id === 'volt') {
        // Flowing electric waist sash
        this._drawFlowingRibbon(ctx, hipX - 6, hipY + 2, -1, 46, 8, pal.secondary, t * 1.3, f.vx || 0, f.facing || 1);
      }
    }

    // ---- 2. Back Leg ----
    const bKneeX = lerp(hipX - 8, p.bFoot[0], 0.5) + 6;
    const bKneeY = lerp(hipY, p.bFoot[1], 0.5) - 6;
    drawCapsule(ctx, hipX - 6, hipY, bKneeX, bKneeY, thighR, thighR * 0.85, fillOrSil(pal.dark), strokeCol, sw);
    drawCapsule(ctx, bKneeX, bKneeY, p.bFoot[0], p.bFoot[1] - 6, calfR, calfR * 0.72, fillOrSil(pal.trim), strokeCol, sw);
    drawPolygon(ctx, [
      [p.bFoot[0] - 11, p.bFoot[1] - 10],
      [p.bFoot[0] + 15, p.bFoot[1] - 6],
      [p.bFoot[0] + 18, p.bFoot[1] + 2],
      [p.bFoot[0] - 13, p.bFoot[1] + 2]
    ], fillOrSil(pal.dark), strokeCol, sw);

    // ---- 3. Back Arm ----
    const bShX = shX - (isMortar ? 18 : 10);
    const bShY = shY + 4;
    const bElX = lerp(bShX, p.bHand[0], 0.5) - 4;
    const bElY = lerp(bShY, p.bHand[1], 0.5) + 8;
    drawCapsule(ctx, bShX, bShY, bElX, bElY, armR, armR * 0.88, fillOrSil(isMortar ? '#543225' : pal.trim), strokeCol, sw);
    drawCapsule(ctx, bElX, bElY, p.bHand[0], p.bHand[1], foreR, foreR * 0.92, fillOrSil(isMortar ? pal.primary : pal.skin), strokeCol, sw);
    if (isMortar) {
      drawCapsule(ctx, p.bHand[0] - 4, p.bHand[1], p.bHand[0] + 10, p.bHand[1] + 2, 16, 14, fillOrSil(pal.primary), strokeCol, sw);
    }

    // ---- 4. Front Leg ----
    const fKneeX = p.fKnee ? p.fKnee[0] : lerp(hipX + 8, p.fFoot[0], 0.5) + 8;
    const fKneeY = p.fKnee ? p.fKnee[1] : lerp(hipY, p.fFoot[1], 0.5) - 4;
    drawCapsule(ctx, hipX + 6, hipY, fKneeX, fKneeY, thighR, thighR * 0.86, fillOrSil(id === 'kaze' ? '#241826' : pal.dark), strokeCol, sw);
    drawCapsule(ctx, fKneeX, fKneeY, p.fFoot[0], p.fFoot[1] - 6, calfR, calfR * 0.74, fillOrSil(id === 'volt' ? pal.primary : id === 'lyra' ? pal.primary : pal.trim), strokeCol, sw);
    // Boot
    drawPolygon(ctx, [
      [p.fFoot[0] - 12, p.fFoot[1] - 10],
      [p.fFoot[0] + 16, p.fFoot[1] - 6],
      [p.fFoot[0] + 20, p.fFoot[1] + 2],
      [p.fFoot[0] - 13, p.fFoot[1] + 2]
    ], fillOrSil(id === 'mortar' ? pal.primary : pal.dark), strokeCol, sw);

    if (!isSilhouette && !hitFlash) {
      drawLimbHighlight(ctx, hipX + 6, hipY, fKneeX, fKneeY, `${rimCol}55`, 2.6, 0.45, thighR);
    }

    // ---- 5. Skirt / Hakama / Belt flap ----
    if (id === 'kaze') {
      drawPolygon(ctx, [
        [hipX - 20, hipY - 4],
        [hipX + 20, hipY - 4],
        [hipX + 30, hipY + 34],
        [hipX - 2, hipY + 26],
        [hipX - 32, hipY + 36]
      ], fillOrSil('#221624'), strokeCol, sw);
      if (!isSilhouette && !hitFlash) {
        ctx.fillStyle = pal.primary;
        ctx.fillRect(hipX - 18, hipY - 6, 36, 9);
      }
    } else if (id === 'lyra') {
      drawPolygon(ctx, [
        [hipX - 16, hipY - 2],
        [hipX + 16, hipY - 2],
        [hipX + 32, hipY + 32],
        [hipX + 6, hipY + 22],
        [hipX - 10, hipY + 30],
        [hipX - 30, hipY + 24]
      ], fillOrSil(pal.primary), strokeCol, sw);
      if (!isSilhouette && !hitFlash) {
        ctx.strokeStyle = pal.secondary;
        ctx.lineWidth = 2.4;
        ctx.beginPath();
        ctx.moveTo(hipX - 30, hipY + 24);
        ctx.lineTo(hipX + 32, hipY + 32);
        ctx.stroke();
      }
    }

    // ---- 6. Torso ----
    const topW = isMortar ? 38 : isLyra ? 20 : 25;
    const botW = isMortar ? 28 : isLyra ? 14 : 18;
    drawPolygon(ctx, [
      [shX - topW, shY],
      [shX + topW, shY],
      [hipX + botW, hipY + 4],
      [hipX - botW, hipY + 4]
    ], fillOrSil(id === 'volt' ? pal.trim : id === 'mortar' ? '#3d241b' : pal.dark), strokeCol, sw);

    // Signature torso chest detail
    if (!isSilhouette && !hitFlash) {
      if (id === 'kaze') {
        // Asymmetrical vermilion haori sash
        drawPolygon(ctx, [
          [shX - topW + 2, shY + 2],
          [shX + 4, shY + 2],
          [hipX - 2, hipY + 2],
          [hipX - botW + 2, hipY + 2]
        ], pal.primary, null, 0);
        // Golden chest band
        ctx.strokeStyle = pal.secondary;
        ctx.lineWidth = 3.2;
        ctx.beginPath();
        ctx.moveTo(shX + 12, shY + 4);
        ctx.lineTo(hipX - 10, hipY - 2);
        ctx.stroke();
      } else if (id === 'volt') {
        // Gold V-collar & glowing chest arc core
        drawPolygon(ctx, [
          [shX - 18, shY + 2],
          [shX + 18, shY + 2],
          [shX + 4, shY + 34],
          [shX - 4, shY + 34]
        ], pal.primary, '#0c0812', 1.8);
        ctx.fillStyle = pal.secondary;
        ctx.beginPath();
        ctx.arc(shX + 4, shY + 18, 6.5, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#ffffff';
        ctx.beginPath();
        ctx.arc(shX + 4, shY + 18, 3.2, 0, Math.PI * 2);
        ctx.fill();
      } else if (id === 'mortar') {
        // Bronze furnace plate + molten core grate
        drawPolygon(ctx, [
          [shX - 24, shY + 6],
          [shX + 26, shY + 6],
          [hipX + 18, hipY - 6],
          [hipX - 18, hipY - 6]
        ], pal.primary, '#0c0812', 2.2);
        ctx.fillStyle = '#ff4d4d';
        ctx.fillRect(shX - 12, shY + 18, 24, 14);
        ctx.fillStyle = '#ffe07d';
        ctx.fillRect(shX - 8, shY + 21, 16, 8);
      } else if (id === 'lyra') {
        drawPolygon(ctx, [
          [shX - 14, shY + 2],
          [shX + 14, shY + 2],
          [hipX + 10, hipY - 2],
          [hipX - 10, hipY - 2]
        ], pal.dark, '#0c0812', 1.5);
        ctx.fillStyle = pal.secondary;
        ctx.beginPath();
        ctx.moveTo(shX + 2, shY + 10);
        ctx.lineTo(shX + 10, shY + 22);
        ctx.lineTo(shX + 2, shY + 34);
        ctx.lineTo(shX - 6, shY + 22);
        ctx.closePath();
        ctx.fill();
      }
      // Belt
      ctx.fillStyle = pal.secondary;
      ctx.fillRect(hipX - botW, hipY - 4, botW * 2, 7);
    }

    // ---- 7. Head & Signature Headgear ----
    ctx.save();
    ctx.translate(headX, headY);
    if (p.headTilt) ctx.rotate(p.headTilt);

    if (id === 'mortar') {
      // Horned bronze furnace helm
      drawPolygon(ctx, [
        [-19, -16], [19, -16], [24, 6], [16, 18], [-16, 18], [-22, 6]
      ], fillOrSil(pal.primary), strokeCol, sw);
      if (!isSilhouette && !hitFlash) {
        // Glowing visor slit
        ctx.fillStyle = '#0c0812';
        ctx.fillRect(-4, -3, 24, 9);
        ctx.fillStyle = '#ffdf6b';
        ctx.fillRect(2, -1, 16, 5);
        // Swept side horns
        drawPolygon(ctx, [[-12, -14], [-30, -34], [-4, -18]], '#f5e1c0', '#0c0812', 2);
        drawPolygon(ctx, [[12, -14], [30, -30], [6, -18]], '#f5e1c0', '#0c0812', 2);
      }
    } else {
      // Head
      ctx.beginPath();
      ctx.arc(0, 0, isLyra ? 15 : 16, 0, Math.PI * 2);
      ctx.fillStyle = fillOrSil(pal.skin);
      ctx.fill();
      if (sw > 0) {
        ctx.lineWidth = sw;
        ctx.strokeStyle = strokeCol;
        ctx.stroke();
      }

      if (!isSilhouette && !hitFlash) {
        // Fierce eye glint facing forward
        ctx.fillStyle = '#0c0812';
        ctx.fillRect(3, -5, 10, 5);
        ctx.fillStyle = pal.eye;
        ctx.fillRect(6, -4, 6, 3);

        if (id === 'kaze') {
          // Wide pointed sedge kasa ronin hat!
          drawPolygon(ctx, [
            [-36, -6],
            [0, -28],
            [38, -6],
            [18, -2],
            [-18, -2]
          ], '#2b1b24', '#0c0812', 2.4);
          ctx.strokeStyle = pal.primary;
          ctx.lineWidth = 3;
          ctx.beginPath();
          ctx.moveTo(-32, -6);
          ctx.lineTo(34, -6);
          ctx.stroke();
          // Vermilion brim band
          ctx.fillStyle = pal.secondary;
          ctx.beginPath();
          ctx.arc(0, -24, 3.6, 0, Math.PI * 2);
          ctx.fill();
        } else if (id === 'volt') {
          // Wild spiky electric DBZ hair!
          drawPolygon(ctx, [
            [-18, -2], [-28, -14], [-14, -18], [-22, -32],
            [-4, -24], [6, -38], [12, -22], [28, -28], [18, -12], [22, -4], [0, -10]
          ], pal.secondary, '#0c0812', 2.2);
          ctx.fillStyle = pal.primary;
          ctx.fillRect(-16, -9, 31, 5);
        } else if (id === 'lyra') {
          // Sweeping plum hair + glowing crescent mirage tiara
          drawPolygon(ctx, [
            [-18, -2], [-14, -18], [4, -20], [18, -10], [14, -2], [2, -10], [-14, 18], [-24, 14]
          ], '#2a1340', '#0c0812', 2);
          ctx.strokeStyle = pal.secondary;
          ctx.lineWidth = 3;
          ctx.beginPath();
          ctx.arc(0, -14, 15, -Math.PI * 0.9, -Math.PI * 0.1);
          ctx.stroke();
          ctx.fillStyle = '#fff0f7';
          ctx.beginPath();
          ctx.moveTo(4, -26);
          ctx.lineTo(9, -17);
          ctx.lineTo(4, -12);
          ctx.lineTo(-1, -17);
          ctx.closePath();
          ctx.fill();
        }
      }
    }
    ctx.restore();

    // ---- 8. Front Arm + Shoulder Pauldron + Weapon ----
    const fShX = shX + (isMortar ? 18 : 10);
    const fShY = shY + 4;
    const fElX = p.fElbow ? p.fElbow[0] : lerp(fShX, p.fHand[0], 0.5) - 6;
    const fElY = p.fElbow ? p.fElbow[1] : lerp(fShY, p.fHand[1], 0.5) + 10;

    drawCapsule(ctx, fShX, fShY, fElX, fElY, armR, armR * 0.88, fillOrSil(isMortar ? '#5c3424' : pal.trim), strokeCol, sw);
    drawCapsule(ctx, fElX, fElY, p.fHand[0], p.fHand[1], foreR, foreR * 0.94, fillOrSil(id === 'volt' ? pal.primary : isMortar ? pal.primary : pal.skin), strokeCol, sw);

    // Shoulder armor accent
    if (!isSilhouette && (id === 'mortar' || id === 'kaze')) {
      drawPolygon(ctx, [
        [fShX - (isMortar ? 18 : 12), fShY - 12],
        [fShX + (isMortar ? 20 : 12), fShY - 8],
        [fShX + (isMortar ? 16 : 10), fShY + (isMortar ? 16 : 8)],
        [fShX - (isMortar ? 14 : 8), fShY + (isMortar ? 12 : 6)]
      ], hitFlash ? '#ffffff' : pal.primary, strokeCol, 2.2);
    }

    // Fist / oversized hydraulic gauntlet
    if (isMortar) {
      drawCapsule(ctx, p.fHand[0] - 4, p.fHand[1], p.fHand[0] + 14, p.fHand[1] + 2, 19, 17, fillOrSil(pal.primary), strokeCol, sw);
      if (!isSilhouette && !hitFlash) {
        ctx.fillStyle = '#ffdf6b';
        ctx.fillRect(p.fHand[0] + 4, p.fHand[1] - 8, 8, 16);
      }
    } else if (id === 'kaze' && !p.hideWeapon && !isSilhouette) {
      drawKatana(ctx, p.fHand[0], p.fHand[1], p.weaponAngle, 86, hitFlash ? '#ffffff' : pal.secondary, pal.primary, 1);
    } else if (id === 'lyra' && !isSilhouette) {
      // Glowing prism ring held at hand
      ctx.save();
      ctx.translate(p.fHand[0] + 4, p.fHand[1]);
      ctx.rotate(t * 4.5);
      ctx.strokeStyle = pal.secondary;
      ctx.lineWidth = 3.2;
      ctx.beginPath();
      ctx.arc(0, 0, 14, 0, Math.PI * 2);
      ctx.stroke();
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.moveTo(0, -16);
      ctx.lineTo(16, 0);
      ctx.lineTo(0, 16);
      ctx.lineTo(-16, 0);
      ctx.closePath();
      ctx.stroke();
      ctx.restore();
    } else if (id === 'volt' && !isSilhouette) {
      // Crackling energy knuckle glow
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      drawGlowCircle(ctx, p.fHand[0] + 4, p.fHand[1], 22, 'rgba(45, 226, 230, 0.52)', 0);
      ctx.restore();
    }

    // ---- 9. Active Move Slash Arc ----
    if (p.slashArc && !isSilhouette) {
      const sa = p.slashArc;
      drawSlashArc(ctx, sa.cx, sa.cy, sa.rx, sa.ry, sa.a0, sa.a1, sa.c, '#ffffff', sa.th, 0.92);
    }

    ctx.restore();
  }

  _drawFlowingRibbon(ctx, x, y, dir, len, width, color, t, vx, facing) {
    const drag = clamp(-(vx * facing) * 0.08, -28, 38);
    ctx.beginPath();
    const segs = 6;
    const top = [];
    const bot = [];
    for (let i = 0; i <= segs; i++) {
      const u = i / segs;
      const px = x + dir * (len * u) - drag * u * 0.4;
      const wave = Math.sin(t * 9.5 - u * 4.2) * (6 + u * 12);
      const py = y + wave + u * 14;
      const half = width * (1 - u * 0.72) * 0.5;
      top.push([px, py - half]);
      bot.unshift([px, py + half]);
    }
    drawPolygon(ctx, top.concat(bot), color, '#0c0812', 1.6);
  }

  // ============================================================
  // PROJECTILES & BEAMS
  // ============================================================
  _renderProjectile(ctx, p, t) {
    const px = p.x;
    const py = p.y;
    const color = p.color || '#2de2e6';
    const secondary = p.secondary || '#fff3b0';
    const dir = p.facing ? (p.facing >= 0 ? 1 : -1) : ((p.vx || 0) >= 0 ? 1 : -1);

    ctx.save();
    ctx.globalCompositeOperation = 'lighter';

    if (p.type === 'beam') {
      const bw = p.width || 960;
      const halfH = (p.height || 114) * 0.5;
      const startX = px;
      const endX = px + dir * bw;
      const pulse = 0.88 + 0.12 * Math.sin(t * 48);

      // Wide outer sheath matching exact hitbox height
      const beamGrad = ctx.createLinearGradient(startX, py - halfH * 1.25, startX, py + halfH * 1.25);
      beamGrad.addColorStop(0, 'rgba(0,0,0,0)');
      beamGrad.addColorStop(0.22, color);
      beamGrad.addColorStop(0.5, '#ffffff');
      beamGrad.addColorStop(0.78, color);
      beamGrad.addColorStop(1, 'rgba(0,0,0,0)');

      ctx.fillStyle = beamGrad;
      ctx.fillRect(Math.min(startX, endX), py - halfH * 1.25 * pulse, Math.abs(bw), halfH * 2.5 * pulse);

      // Bright inner spine
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(Math.min(startX, endX), py - halfH * 0.34 * pulse, Math.abs(bw), halfH * 0.68 * pulse);

      // Muzzle charge flare & end flare (crisp core, never obscures fighter's head)
      drawGlowCircle(ctx, startX, py, halfH * 1.15 * pulse, secondary, 0);
      drawGlowCircle(ctx, endX, py, halfH * 1.1 * pulse, color, 0);
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.ellipse(startX + dir * 10, py, halfH * 0.36, halfH * 0.62, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
      return;
    }

    const r = p.radius || 22;

    if (p.type === 'wave') {
      // Crescent flying slash wave (Kaze / Lyra)
      ctx.translate(px, py);
      ctx.scale(dir, 1);
      drawGlowCircle(ctx, 0, 0, r * 2.1, `${color}55`, 0);
      drawSlashArc(ctx, -10, 0, r * 1.15, r * 1.75, -1.25, 1.25, color, '#ffffff', r * 0.65, 1);
      ctx.restore();
      return;
    }

    if (p.type === 'ring') {
      // Spinning prism chakram ring
      ctx.translate(px, py);
      ctx.rotate(t * 14 * dir);
      drawGlowCircle(ctx, 0, 0, r * 2.1, `${color}55`, 0);
      ctx.strokeStyle = color;
      ctx.lineWidth = 7;
      ctx.beginPath();
      ctx.arc(0, 0, r, 0, Math.PI * 2);
      ctx.stroke();
      ctx.strokeStyle = secondary;
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(0, -r * 1.2);
      ctx.lineTo(r * 1.2, 0);
      ctx.lineTo(0, r * 1.2);
      ctx.lineTo(-r * 1.2, 0);
      ctx.closePath();
      ctx.stroke();
      ctx.restore();
      return;
    }

    // Default 'orb': layered glowing plasma sphere with comet wake
    const tailGrad = ctx.createLinearGradient(px - dir * r * 3.6, py, px, py);
    tailGrad.addColorStop(0, 'rgba(0,0,0,0)');
    tailGrad.addColorStop(1, color);
    ctx.fillStyle = tailGrad;
    ctx.beginPath();
    ctx.moveTo(px, py - r * 0.9);
    ctx.lineTo(px - dir * r * 3.6, py);
    ctx.lineTo(px, py + r * 0.9);
    ctx.closePath();
    ctx.fill();

    drawGlowCircle(ctx, px, py, r * 2.2, `${color}88`, 0);
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.arc(px, py, r, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = secondary;
    ctx.beginPath();
    ctx.arc(px + dir * r * 0.14, py, r * 0.65, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(px + dir * r * 0.22, py - r * 0.1, r * 0.34, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  // ============================================================
  // PARTICLES
  // ============================================================
  _renderParticle(ctx, pt) {
    const life = pt.life ?? 0;
    const maxLife = Math.max(0.001, pt.maxLife ?? 1);
    const t = clamp(life / maxLife, 0, 1);
    if (t <= 0) return;

    const py = pt.y;
    const sz = (pt.size || 6) * (pt.kind === 'dust' ? 1.6 - t * 0.6 : t);
    const color = pt.color || '#ffd166';

    ctx.save();
    ctx.globalAlpha = pt.kind === 'dust' ? t * 0.45 : pt.kind === 'ring' ? t * 0.42 : t;

    if (pt.kind === 'ring') {
      ctx.globalCompositeOperation = 'lighter';
      ctx.strokeStyle = color;
      ctx.lineWidth = Math.max(1.5, 6 * t);
      ctx.beginPath();
      ctx.arc(pt.x, py, (pt.size || 28) * (1.8 - t * 1.4), 0, Math.PI * 2);
      ctx.stroke();
    } else if (pt.kind === 'block') {
      ctx.globalCompositeOperation = 'lighter';
      ctx.translate(pt.x, py);
      ctx.strokeStyle = color;
      ctx.lineWidth = 3 * t;
      const r = (pt.size || 18) * (1.4 - t * 0.7);
      ctx.beginPath();
      for (let i = 0; i < 6; i++) {
        const a = (i / 6) * Math.PI * 2;
        if (i === 0) ctx.moveTo(Math.cos(a) * r, Math.sin(a) * r);
        else ctx.lineTo(Math.cos(a) * r, Math.sin(a) * r);
      }
      ctx.closePath();
      ctx.stroke();
    } else if (pt.kind === 'spark' || pt.kind === 'slash') {
      ctx.globalCompositeOperation = 'lighter';
      const ang = Math.atan2(pt.vy || 0, pt.vx || 1);
      ctx.translate(pt.x, py);
      ctx.rotate(ang);
      const len = pt.kind === 'slash' ? sz * 4.5 : sz * 3.1;
      const wid = pt.kind === 'slash' ? sz * 0.8 : sz * 0.55;
      drawPolygon(ctx, [
        [len, 0], [0, -wid], [-len * 0.5, 0], [0, wid]
      ], color, null, 0);
      drawPolygon(ctx, [
        [len * 0.65, 0], [0, -wid * 0.45], [-len * 0.25, 0], [0, wid * 0.45]
      ], '#ffffff', null, 0);
    } else if (pt.kind === 'ember') {
      ctx.globalCompositeOperation = 'lighter';
      ctx.fillStyle = color;
      ctx.beginPath();
      ctx.arc(pt.x, py, Math.max(1.2, sz), 0, Math.PI * 2);
      ctx.fill();
    } else {
      // 'dust'
      ctx.fillStyle = color || '#d6c1b2';
      ctx.beginPath();
      ctx.arc(pt.x, py, Math.max(2, sz * 1.6), 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  // ============================================================
  // FLOATING COMBAT TEXT
  // ============================================================
  _renderFloatingText(ctx, ft) {
    const life = ft.life ?? 0;
    const maxLife = Math.max(0.001, ft.maxLife ?? 1);
    const t = clamp(life / maxLife, 0, 1);
    const pop = t > 0.8 ? 1 + (1 - (1 - t) / 0.2) * 0.35 : 1;
    const scale = (ft.scale || 1) * pop;
    const py = ft.y;

    ctx.save();
    ctx.globalAlpha = clamp(t * 1.6, 0, 1);
    ctx.translate(ft.x, py);
    ctx.scale(scale, scale);
    ctx.font = 'italic 900 28px "Impact", "Arial Black", system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.lineWidth = 6;
    ctx.lineJoin = 'round';
    ctx.strokeStyle = '#0c0612';
    ctx.strokeText(String(ft.text || ''), 0, 0);
    ctx.fillStyle = ft.color || '#ffe066';
    ctx.fillText(String(ft.text || ''), 0, 0);
    ctx.restore();
  }

  // ============================================================
  // SUPER FLASH DRAMATIC CUT-IN & VIGNETTE
  // ============================================================
  _renderSuperBackdropRays(ctx, sf, t) {
    const pal = paletteFor(sf.fighterId);
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    ctx.translate(WORLD_W / 2, WORLD_H / 2);
    for (let i = 0; i < 16; i++) {
      const a = (i / 16) * Math.PI * 2 + t * 2.2;
      ctx.fillStyle = i % 2 === 0 ? `${pal.primary}38` : `${pal.secondary}26`;
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo(Math.cos(a) * 900, Math.sin(a) * 900);
      ctx.lineTo(Math.cos(a + 0.14) * 900, Math.sin(a + 0.14) * 900);
      ctx.closePath();
      ctx.fill();
    }
    ctx.restore();
  }

  _renderSuperFlashOverlay(ctx, sf, t) {
    const pal = paletteFor(sf.fighterId);
    const isP2 = sf.slot === 1;
    const facing = isP2 ? -1 : 1;
    const timer = typeof sf.timer === 'number' ? sf.timer : 18;
    const slide = easeOutCubic(clamp((32 - timer) / 8, 0, 1));
    const exitFade = timer < 5 ? clamp(timer / 5, 0, 1) : 1;

    ctx.save();
    ctx.globalAlpha = exitFade;
    // Diagonal dark anime cut-in banner slicing across mid-screen
    ctx.beginPath();
    ctx.moveTo(0, 215);
    ctx.lineTo(WORLD_W, 180);
    ctx.lineTo(WORLD_W, 470);
    ctx.lineTo(0, 505);
    ctx.closePath();
    ctx.save();
    ctx.clip();

    const bandGrad = ctx.createLinearGradient(0, 180, WORLD_W, 500);
    bandGrad.addColorStop(0, '#0a0414');
    bandGrad.addColorStop(0.5, pal.dark);
    bandGrad.addColorStop(1, '#08030e');
    ctx.fillStyle = bandGrad;
    ctx.fillRect(0, 175, WORLD_W, 335);

    // High-speed horizontal kinetic lines
    ctx.fillStyle = pal.primary;
    for (let i = 0; i < 18; i++) {
      const ly = 190 + i * 18;
      const lx = ((i * 213 + t * 1800) % (WORLD_W + 400)) - 200;
      ctx.globalAlpha = 0.25 + (i % 3) * 0.16;
      ctx.fillRect(lx, ly, 160 + (i % 4) * 50, i % 4 === 0 ? 4 : 2);
    }
    ctx.globalAlpha = 1;

    // Dramatic fighter bust portrait inside band
    const portW = 360;
    const portH = 340;
    const slideOff = (1 - slide) * 140;
    const portX = isP2 ? WORLD_W - portW - 40 + slideOff : 40 - slideOff;
    this.renderPortrait(ctx, sf.fighterId, portX, 170, portW, portH, facing);

    // Explosive move title text opposite portrait
    const textX = isP2 ? 380 : WORLD_W - 380;
    ctx.translate(textX, 342);
    ctx.rotate(-0.045);
    ctx.font = 'italic 900 58px "Impact", "Arial Black", system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    const title = String(sf.moveName || 'SOLAR BREAK!').toUpperCase();
    ctx.lineWidth = 10;
    ctx.lineJoin = 'round';
    ctx.strokeStyle = '#07030c';
    ctx.strokeText(title, 0, 0);
    ctx.fillStyle = pal.secondary;
    ctx.fillText(title, 0, 0);
    ctx.lineWidth = 3;
    ctx.strokeStyle = pal.primary;
    ctx.strokeText(title, 0, 0);
    ctx.restore();

    // Glowing razor borders along top & bottom of diagonal band
    ctx.strokeStyle = pal.secondary;
    ctx.lineWidth = 6;
    ctx.beginPath();
    ctx.moveTo(0, 215);
    ctx.lineTo(WORLD_W, 180);
    ctx.moveTo(0, 505);
    ctx.lineTo(WORLD_W, 470);
    ctx.stroke();

    ctx.restore();
  }

  _renderVignette(ctx, state) {
    const koMode = state.phase === 'ko' || state.slowMo > 0;
    const vig = ctx.createRadialGradient(
      WORLD_W / 2, WORLD_H / 2, WORLD_W * 0.32,
      WORLD_W / 2, WORLD_H / 2, WORLD_W * 0.64
    );
    vig.addColorStop(0, 'rgba(0,0,0,0)');
    vig.addColorStop(1, koMode ? 'rgba(130, 18, 28, 0.56)' : 'rgba(6, 4, 14, 0.42)');
    ctx.fillStyle = vig;
    ctx.fillRect(0, 0, WORLD_W, WORLD_H);
  }

  // ============================================================
  // REUSABLE ARCADE PORTRAIT BUST (Select, VS Splash, Super Cut-In)
  // High-contrast cel-shaded anime 3/4-profile illustrations
  // ============================================================
  renderPortrait(ctx, fighterId, x, y, w, h, facing = 1) {
    if (!ctx) return;
    const id = fighterId || 'kaze';
    const pal = paletteFor(id);

    ctx.save();
    ctx.beginPath();
    ctx.rect(x, y, w, h);
    ctx.clip();

    // Rich diagonal arcade backdrop with radial energy bloom
    const bg = ctx.createLinearGradient(x, y, x + w, y + h);
    bg.addColorStop(0, '#0b0614');
    bg.addColorStop(0.5, pal.trim);
    bg.addColorStop(1, pal.primary);
    ctx.fillStyle = bg;
    ctx.fillRect(x, y, w, h);

    // Kinetic speed-line accent shards behind portrait
    ctx.fillStyle = `${pal.secondary}22`;
    drawPolygon(ctx, [[x + w * 0.04, y + h], [x + w * 0.44, y], [x + w * 0.60, y], [x + w * 0.22, y + h]], `${pal.secondary}22`, null, 0);
    ctx.fillStyle = `${pal.primary}28`;
    drawPolygon(ctx, [[x + w * 0.36, y + h], [x + w * 0.78, y], [x + w * 0.88, y], [x + w * 0.48, y + h]], `${pal.primary}28`, null, 0);

    // Normalized square space centered on head/shoulders
    const s = Math.min(w, h);
    ctx.translate(x + w * 0.5, y + h * 0.56);
    ctx.scale((facing >= 0 ? 1 : -1) * (s / 220), s / 220);

    // Soft rim glow behind silhouette
    drawGlowCircle(ctx, -4, -18, 96, `${pal.secondary}5c`, 0);

    const ink = '#090510';

    if (id === 'kaze') {
      // Diagonal glowing katana resting across back shoulder
      drawKatana(ctx, -78, 56, -0.82, 168, pal.secondary, pal.primary, 0.95);
      // Haori shoulders with layered angular fold
      drawPolygon(ctx, [[-102, 130], [-74, 34], [-22, 18], [26, 20], [78, 36], [102, 130]], '#1a1120', ink, 4.2);
      drawPolygon(ctx, [[-74, 34], [-34, 24], [-4, 130], [-92, 130]], pal.primary, ink, 3.2);
      drawPolygon(ctx, [[-34, 24], [-10, 20], [8, 130], [-14, 130]], '#ff9f43', null, 0);
      // Shoulder plate
      drawPolygon(ctx, [[-86, 48], [-54, 28], [-44, 62], [-78, 76]], '#351c29', ink, 3);
      ctx.strokeStyle = pal.secondary; ctx.lineWidth = 2.6;
      ctx.beginPath(); ctx.moveTo(-82, 54); ctx.lineTo(-50, 38); ctx.stroke();

      // Neck & sharp anime jawline
      drawPolygon(ctx, [[-16, 4], [18, 4], [22, 46], [-22, 46]], '#d6a481', ink, 3);
      drawPolygon(ctx, [[-26, -34], [34, -34], [36, 4], [16, 28], [-6, 26], [-28, 6]], pal.skin, ink, 3.6);
      // Cheekbone cel-shadow
      drawPolygon(ctx, [[-26, -26], [-2, -22], [-10, 24], [-28, 6]], '#cf9a77', null, 0);

      // Moody brim shadow across eyes + fierce glowing amber irises
      drawPolygon(ctx, [[-32, -32], [38, -32], [36, -4], [-28, -2]], 'rgba(18, 10, 24, 0.72)', null, 0);
      drawPolygon(ctx, [[8, -14], [32, -19], [28, -10], [10, -8]], '#100816', null, 0);
      drawPolygon(ctx, [[13, -13], [28, -16], [26, -11], [14, -10]], pal.secondary, null, 0);
      ctx.fillStyle = '#ffffff'; ctx.fillRect(21, -15, 4, 3);
      drawPolygon(ctx, [[-18, -15], [-2, -12], [-4, -7], [-16, -9]], '#100816', null, 0);
      drawPolygon(ctx, [[-15, -13], [-5, -11], [-6, -8], [-14, -9]], pal.secondary, null, 0);

      // Billowing layered crimson scarf covering chin
      drawPolygon(ctx, [[-52, 8], [40, 12], [48, 36], [12, 54], [-58, 48]], pal.primary, ink, 3.6);
      drawPolygon(ctx, [[-48, 26], [34, 24], [42, 42], [-40, 46]], '#c84220', null, 0);
      ctx.strokeStyle = pal.secondary; ctx.lineWidth = 2.6;
      ctx.beginPath(); ctx.moveTo(-48, 18); ctx.quadraticCurveTo(0, 24, 42, 18); ctx.stroke();

      // Dramatic wide tilted sedge kasa hat with weave lines & rim glow (shifted slightly up so fierce glowing eyes gleam cleanly)
      drawPolygon(ctx, [[-116, -32], [2, -98], [116, -36], [42, -22], [-42, -20]], '#211322', ink, 4.4);
      drawPolygon(ctx, [[2, -98], [116, -36], [42, -22], [4, -24]], '#382034', null, 0);
      ctx.strokeStyle = 'rgba(255, 168, 92, 0.32)'; ctx.lineWidth = 1.6;
      for (let i = -3; i <= 3; i++) {
        ctx.beginPath(); ctx.moveTo(2, -94); ctx.lineTo(2 + i * 32, -28); ctx.stroke();
      }
      ctx.strokeStyle = pal.primary; ctx.lineWidth = 5;
      ctx.beginPath(); ctx.moveTo(-108, -32); ctx.quadraticCurveTo(0, -18, 108, -36); ctx.stroke();
      // Gold top ornament & dangling vermilion tassel
      ctx.fillStyle = pal.secondary; ctx.beginPath(); ctx.arc(2, -94, 6, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = pal.primary; ctx.lineWidth = 3;
      ctx.beginPath(); ctx.moveTo(96, -32); ctx.lineTo(100, 12); ctx.stroke();
    } else if (id === 'volt') {
      // Back electric lightning spikes
      ctx.strokeStyle = '#99fbff'; ctx.lineWidth = 3;
      ctx.beginPath(); ctx.moveTo(-78, -20); ctx.lineTo(-56, -42); ctx.lineTo(-68, -62); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(74, -4); ctx.lineTo(54, -28); ctx.lineTo(66, -54); ctx.stroke();

      // Athletic jacket/gi collar & glowing chest arc core
      drawPolygon(ctx, [[-98, 130], [-72, 32], [-24, 14], [26, 16], [76, 36], [100, 130]], '#0e223d', ink, 4.2);
      drawPolygon(ctx, [[-72, 32], [-26, 14], [-8, 128], [-58, 128]], '#16355a', null, 0);
      drawPolygon(ctx, [[-38, 22], [0, 98], [38, 24], [18, 20], [0, 62], [-18, 18]], pal.primary, ink, 3);
      drawGlowCircle(ctx, 0, 56, 20, '#99fbffaa', 0);
      ctx.fillStyle = '#ffffff'; ctx.beginPath(); ctx.arc(0, 56, 7.5, 0, Math.PI * 2); ctx.fill();

      // Neck & sharp athletic jawline
      drawPolygon(ctx, [[-18, 0], [18, 0], [22, 42], [-22, 42]], '#d3a582', ink, 3);
      drawPolygon(ctx, [[-30, -34], [32, -32], [38, 2], [18, 28], [-8, 26], [-32, 4]], pal.skin, ink, 3.6);
      // Cel-shadow under jaw & left cheek
      drawPolygon(ctx, [[-30, -28], [-8, -22], [-12, 24], [-32, 4]], '#cfa07d', null, 0);

      // Sharp fierce DBZ eyes & slanted brows
      drawPolygon(ctx, [[4, -20], [34, -28], [32, -21], [6, -15]], '#141c2b', null, 0);
      drawPolygon(ctx, [[8, -14], [31, -18], [28, -8], [10, -7]], '#ffffff', ink, 2);
      ctx.fillStyle = '#00a8c6'; ctx.fillRect(19, -15, 7, 7);
      ctx.fillStyle = '#061421'; ctx.fillRect(21, -13, 3.5, 3.5);
      ctx.fillStyle = '#ffffff'; ctx.fillRect(18, -15, 3, 2.5);

      drawPolygon(ctx, [[-24, -18], [-4, -15], [-5, -10], [-22, -13]], '#141c2b', null, 0);
      drawPolygon(ctx, [[-20, -12], [-6, -10], [-7, -4], [-19, -6]], '#ffffff', ink, 1.8);
      ctx.fillStyle = '#00a8c6'; ctx.fillRect(-13, -11, 5, 5);

      // Confident smirk + nose tick
      ctx.strokeStyle = '#6b422a'; ctx.lineWidth = 2.4;
      ctx.beginPath(); ctx.moveTo(14, -4); ctx.lineTo(18, 3); ctx.lineTo(12, 5); ctx.stroke();
      ctx.strokeStyle = '#24140e'; ctx.lineWidth = 3;
      ctx.beginPath(); ctx.moveTo(0, 14); ctx.quadraticCurveTo(14, 16, 26, 9); ctx.stroke();

      // Wild multi-layered golden/cyan DBZ hair locks!
      drawPolygon(ctx, [
        [-42, -8], [-82, -24], [-50, -44], [-78, -84], [-28, -66],
        [-14, -114], [12, -74], [48, -106], [42, -56], [84, -68],
        [52, -32], [68, -12], [32, -26], [14, -8], [-4, -30], [-22, -14], [-34, 4]
      ], pal.secondary, ink, 4);
      // Inner cyan energy streak shading along hair locks
      drawPolygon(ctx, [[-42, -12], [-66, -28], [-32, -40], [-48, -70], [-14, -52], [4, -92], [10, -44], [-18, -32]], '#e5d47a', null, 0);
      drawPolygon(ctx, [[-26, -34], [18, -38], [28, -24], [-18, -22]], pal.primary, null, 0);
      // Forehead bangs framing face
      drawPolygon(ctx, [[-20, -34], [-10, -10], [-2, -32]], pal.secondary, ink, 2.2);
      drawPolygon(ctx, [[12, -36], [26, -12], [32, -34]], pal.secondary, ink, 2.2);
    } else if (id === 'mortar') {
      // Twin massive furnace smokestacks behind shoulders
      drawPolygon(ctx, [[-82, 42], [-96, -54], [-64, -58], [-50, 38]], '#38221b', ink, 3.8);
      drawPolygon(ctx, [[82, 42], [96, -54], [64, -58], [50, 38]], '#38221b', ink, 3.8);
      ctx.fillStyle = '#ff6b35'; ctx.fillRect(-88, -42, 26, 8); ctx.fillRect(62, -42, 26, 8);

      // Broad riveted bronze pauldrons & furnace chest
      drawPolygon(ctx, [[-110, 130], [-96, 26], [-32, 8], [32, 8], [96, 26], [110, 130]], '#3c241b', ink, 4.5);
      drawPolygon(ctx, [[-86, 130], [-66, 30], [66, 30], [86, 130]], pal.primary, ink, 4);
      drawPolygon(ctx, [[-66, 30], [-26, 30], [-42, 130], [-86, 130]], '#b85c16', null, 0);
      // Molten furnace grate core
      ctx.fillStyle = '#180c0a'; ctx.fillRect(-34, 54, 68, 42);
      ctx.fillStyle = '#ff4d4d'; ctx.fillRect(-26, 62, 52, 26);
      ctx.fillStyle = '#ffdf6b'; ctx.fillRect(-16, 68, 32, 14);
      for (const gx of [-12, 0, 12]) { ctx.fillStyle = '#180c0a'; ctx.fillRect(gx - 2, 54, 4, 42); }

      // Angular armored furnace helm with brow plate & jaw vents
      drawPolygon(ctx, [[-50, -52], [50, -52], [60, -8], [44, 34], [0, 44], [-44, 34], [-60, -8]], pal.primary, ink, 4.5);
      drawPolygon(ctx, [[-50, -52], [-10, -52], [-22, 38], [-44, 34], [-60, -8]], '#b05614', null, 0);
      // Heavy brow ridge & deep visor slit
      drawPolygon(ctx, [[-56, -24], [56, -24], [48, -6], [-48, -6]], '#2b1915', ink, 3.2);
      drawPolygon(ctx, [[-12, -16], [48, -19], [44, -2], [-8, -2]], '#09040a', null, 0);
      drawPolygon(ctx, [[-2, -13], [40, -15], [36, -6], [0, -6]], '#ffdf6b', null, 0);
      // Chin exhaust vents
      ctx.fillStyle = '#180d0b';
      for (let vy = 10; vy <= 26; vy += 8) ctx.fillRect(-12, vy, 38, 4);
      // Huge curved ivory/bronze horns
      drawPolygon(ctx, [[-36, -42], [-86, -98], [-58, -80], [-14, -48]], '#f5e1c0', ink, 3.8);
      drawPolygon(ctx, [[36, -42], [86, -94], [58, -76], [14, -48]], '#f5e1c0', ink, 3.8);
    } else {
      // LYRA — Mirage Dancer (elegant angular 3/4 portrait, flowing silk hair, prism rings)
      ctx.strokeStyle = `${pal.accent}cc`; ctx.lineWidth = 4.5;
      ctx.beginPath(); ctx.ellipse(-4, -12, 82, 26, -0.35, 0, Math.PI * 2); ctx.stroke();
      ctx.strokeStyle = `${pal.secondary}99`; ctx.lineWidth = 2.5;
      ctx.beginPath(); ctx.ellipse(4, -20, 68, 22, 0.35, 0, Math.PI * 2); ctx.stroke();

      // Long sweeping back silk hair locks
      drawPolygon(ctx, [[-56, -24], [-34, -64], [38, -56], [54, -8], [46, 128], [-66, 128], [-74, 24]], '#26113c', ink, 3.8);

      // Regal dancer collar & prism brooch
      drawPolygon(ctx, [[-76, 130], [-52, 36], [-20, 22], [20, 22], [56, 36], [78, 130]], pal.dark, ink, 4);
      drawPolygon(ctx, [[-52, 36], [0, 56], [56, 36], [28, 72], [0, 64], [-28, 72]], pal.primary, ink, 2.8);
      drawPolygon(ctx, [[0, 48], [16, 74], [0, 102], [-16, 74]], pal.secondary, ink, 2.6);
      drawPolygon(ctx, [[0, 58], [8, 74], [0, 90], [-8, 74]], '#fff0f7', null, 0);

      // Slender neck & sculpted anime face
      drawPolygon(ctx, [[-12, 2], [12, 2], [15, 42], [-15, 42]], '#d8ae9c', ink, 2.8);
      drawPolygon(ctx, [[-26, -34], [28, -32], [30, 0], [10, 24], [-8, 22], [-28, -2]], pal.skin, ink, 3.4);
      drawPolygon(ctx, [[-26, -28], [-8, -22], [-12, 20], [-28, -2]], '#d5ab99', null, 0);

      // Luminous violet-rose expressive eyes & eyelashes
      drawPolygon(ctx, [[4, -15], [26, -18], [24, -8], [6, -7]], '#ffffff', ink, 2.2);
      ctx.fillStyle = pal.secondary; ctx.fillRect(13, -15, 8, 7);
      ctx.fillStyle = '#2c0f40'; ctx.fillRect(15, -13, 4, 4);
      ctx.fillStyle = '#ffffff'; ctx.fillRect(12, -16, 3.5, 3);
      ctx.strokeStyle = ink; ctx.lineWidth = 3.2;
      ctx.beginPath(); ctx.moveTo(2, -16); ctx.quadraticCurveTo(16, -22, 30, -18); ctx.stroke();

      drawPolygon(ctx, [[-20, -15], [-4, -13], [-5, -7], [-18, -8]], '#ffffff', ink, 1.8);
      ctx.fillStyle = pal.secondary; ctx.fillRect(-13, -13, 6, 5);

      // Confident slight smile
      ctx.strokeStyle = '#733852'; ctx.lineWidth = 2.6;
      ctx.beginPath(); ctx.moveTo(2, 11); ctx.quadraticCurveTo(12, 14, 21, 9); ctx.stroke();

      // Framed bangs + crescent mirage tiara & diamond gem
      drawPolygon(ctx, [[-40, -14], [-34, -56], [8, -62], [44, -40], [38, -12], [18, -32], [2, -18], [-12, -32], [-30, 8]], '#32164f', ink, 3.4);
      ctx.strokeStyle = pal.secondary; ctx.lineWidth = 5;
      ctx.beginPath(); ctx.arc(2, -46, 34, -Math.PI * 0.88, -Math.PI * 0.12); ctx.stroke();
      drawPolygon(ctx, [[10, -76], [22, -56], [10, -36], [-2, -56]], '#fff0f7', ink, 2.4);
      drawPolygon(ctx, [[10, -68], [16, -56], [10, -44], [4, -56]], pal.secondary, null, 0);
      // Prism earring glint
      drawPolygon(ctx, [[-26, 6], [-20, 18], [-26, 30], [-32, 18]], pal.accent, ink, 1.6);
    }

    // Subtle crisp inset frame border
    ctx.restore();
    ctx.save();
    ctx.strokeStyle = `${pal.secondary}66`;
    ctx.lineWidth = 2;
    ctx.strokeRect(x + 1, y + 1, w - 2, h - 2);
    ctx.restore();
  }
}
