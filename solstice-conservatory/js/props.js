// SOLSTICE · Room 01: The Sunlit Conservatory
// Module: js/props.js — Hero Props, Botanical Foliage, Water Feature & Explorer
// Owner: Helium (Atrium) · Zero external deps · Three.js r185

import * as THREE from '../lib/three.module.min.js';

// ---------------------------------------------------------------------------
// Deterministic RNG (mulberry32) so every layout/frond is repeatable & crisp
// ---------------------------------------------------------------------------
function makeRng(seed) {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function clamp(v, lo, hi) {
  return v < lo ? lo : v > hi ? hi : v;
}

function lerp(a, b, t) {
  return a + (b - a) * t;
}

// ---------------------------------------------------------------------------
// Texture & PBR Helpers (never mutate shared textures passed in by main.js)
// ---------------------------------------------------------------------------
function cloneTex(tex, repeatX = 1, repeatY = 1, isColor = false) {
  if (!tex) return null;
  const c = tex.clone();
  c.wrapS = THREE.RepeatWrapping;
  c.wrapT = THREE.RepeatWrapping;
  c.repeat.set(repeatX, repeatY);
  if (isColor) c.colorSpace = THREE.SRGBColorSpace;
  c.needsUpdate = true;
  return c;
}

function makeCanvasTex(canvas, { isColor = false, repeat = [1, 1], wrap = THREE.RepeatWrapping, anisotropy = 8 } = {}) {
  const t = new THREE.CanvasTexture(canvas);
  t.wrapS = wrap;
  t.wrapT = wrap;
  t.repeat.set(repeat[0], repeat[1]);
  t.anisotropy = anisotropy;
  if (isColor) t.colorSpace = THREE.SRGBColorSpace;
  t.needsUpdate = true;
  return t;
}

function ensureUV1(geo) {
  if (geo && geo.attributes && geo.attributes.uv && !geo.attributes.uv1) {
    geo.setAttribute('uv1', geo.attributes.uv);
  }
  return geo;
}

function makePBR(entry, opts = {}) {
  const {
    repeatX = 1,
    repeatY = 1,
    color = 0xffffff,
    roughness = 0.85,
    metalness = 0.0,
    normalScale = 1.0,
    aoIntensity = 0.7,
    bumpScale = 0.0,
    side = THREE.FrontSide,
    clearcoat = 0.0,
    clearcoatRoughness = 0.2,
    useArmRoughness = false,
    useArmMetalness = false,
    vertexColors = false,
  } = opts;

  const map = entry?.map ? cloneTex(entry.map, repeatX, repeatY, true) : null;
  const normalMap = entry?.normalMap ? cloneTex(entry.normalMap, repeatX, repeatY, false) : null;
  const armMap = entry?.armMap ? cloneTex(entry.armMap, repeatX, repeatY, false) : null;

  const params = {
    color,
    roughness: useArmRoughness && armMap ? 1.0 : roughness,
    metalness: useArmMetalness && armMap ? 1.0 : metalness,
    side,
    vertexColors,
  };
  if (map) params.map = map;
  if (normalMap) {
    params.normalMap = normalMap;
    params.normalScale = new THREE.Vector2(normalScale, normalScale);
  }
  if (armMap) {
    params.aoMap = armMap;
    params.aoMapIntensity = aoIntensity;
    if (useArmRoughness) params.roughnessMap = armMap;
    if (useArmMetalness) params.metalnessMap = armMap;
  }
  if (bumpScale > 0 && !normalMap) {
    params.bumpScale = bumpScale;
  }

  // Lean MeshStandardMaterial (avoids heavy MeshPhysicalMaterial clearcoat D3D11 FXC shader stalls on Xbox Edge)
  if (clearcoat > 0) {
    params.roughness = Math.max(0.08, (params.roughness ?? 0.5) * (1 - clearcoat * 0.35));
    params.envMapIntensity = (params.envMapIntensity ?? 1.0) + clearcoat * 0.35;
  }
  return new THREE.MeshStandardMaterial(params);
}

// Edge-dilate RGBA canvas so mipmapped alpha cutouts never bleed dark fringes
function dilateAlphaRGB(imgData, w, h, passes = 8) {
  const src = imgData.data;
  const tmp = new Uint8ClampedArray(src.length);
  const dirs = [-1, 1, -w, w, -w - 1, -w + 1, w - 1, w + 1];
  for (let p = 0; p < passes; p++) {
    tmp.set(src);
    let changed = 0;
    for (let y = 1; y < h - 1; y++) {
      for (let x = 1; x < w - 1; x++) {
        const i = (y * w + x) * 4;
        if (tmp[i + 3] > 20) continue;
        let r = 0, g = 0, b = 0, cnt = 0;
        for (let d = 0; d < 8; d++) {
          const ni = (y * w + x + dirs[d]) * 4;
          if (tmp[ni + 3] > 20) {
            r += tmp[ni];
            g += tmp[ni + 1];
            b += tmp[ni + 2];
            cnt++;
          }
        }
        if (cnt > 0) {
          src[i] = r / cnt;
          src[i + 1] = g / cnt;
          src[i + 2] = b / cnt;
          src[i + 3] = 24;
          changed++;
        }
      }
    }
    if (!changed) break;
  }
}

// Build Sobel tangent-space normal map from a scalar height Float32Array
function heightToNormalCanvas(heights, w, h, strength = 2.6) {
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');
  const out = ctx.createImageData(w, h);
  const d = out.data;
  const at = (x, y) => heights[clamp(y, 0, h - 1) * w + clamp(x, 0, w - 1)];
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const tl = at(x - 1, y - 1), tc = at(x, y - 1), tr = at(x + 1, y - 1);
      const ml = at(x - 1, y), mr = at(x + 1, y);
      const bl = at(x - 1, y + 1), bc = at(x, y + 1), br = at(x + 1, y + 1);
      const dx = (tr + 2 * mr + br) - (tl + 2 * ml + bl);
      const dy = (bl + 2 * bc + br) - (tl + 2 * tc + tr);
      let nx = -dx * strength;
      let ny = dy * strength;
      let nz = 1.0;
      const inv = 1.0 / Math.hypot(nx, ny, nz);
      nx *= inv; ny *= inv; nz *= inv;
      const idx = (y * w + x) * 4;
      d[idx] = Math.round((nx * 0.5 + 0.5) * 255);
      d[idx + 1] = Math.round((ny * 0.5 + 0.5) * 255);
      d[idx + 2] = Math.round((nz * 0.5 + 0.5) * 255);
      d[idx + 3] = 255;
    }
  }
  ctx.putImageData(out, 0, 0);
  return canvas;
}

// ---------------------------------------------------------------------------
// Procedural Texture Generators
// ---------------------------------------------------------------------------

// 1. Lush emerald conservatory sword fern PBR atlas (alpha cutout + edge dilation)
function buildFernTextures() {
  const W = 256, H = 512;
  const colorCanvas = document.createElement('canvas');
  colorCanvas.width = W; colorCanvas.height = H;
  const ctx = colorCanvas.getContext('2d');
  ctx.clearRect(0, 0, W, H);

  const roughCanvas = document.createElement('canvas');
  roughCanvas.width = W; roughCanvas.height = H;
  const rctx = roughCanvas.getContext('2d');
  rctx.fillStyle = 'rgb(108,108,108)';
  rctx.fillRect(0, 0, W, H);

  const hField = new Float32Array(W * H);
  const rng = makeRng(44112);

  // Pinna pairs (alternating western sword fern silhouette with basal auricle lobes)
  const pairs = 26;
  const cx = W * 0.5;
  const baseY = H * 0.96;
  const tipY = H * 0.04;

  // Draw pinnae first so rachis sits slightly over base
  for (let i = 0; i < pairs; i++) {
    const t = i / (pairs - 1); // 0 = base, 1 = tip
    const env = Math.pow(Math.sin(Math.pow(t, 0.72) * Math.PI * 0.985), 0.65);
    const maxLen = (W * 0.44) * Math.max(0.11, env) * (0.94 + rng() * 0.12);
    const maxWid = (13 - t * 7) * (0.85 + 0.3 * env);

    for (const side of [-1, 1]) {
      const yOffset = side > 0 ? -4.5 : 0;
      const py = lerp(baseY, tipY, t) + yOffset;
      const sweep = lerp(-0.18, 0.52, t) + (rng() - 0.5) * 0.05;
      const tipX = cx + side * Math.cos(sweep) * maxLen;
      const tipYp = py - Math.sin(sweep) * maxLen;

      // Construct serrated pinna polygon with classic sword-fern basal "hilt" lobe
      const steps = 10;
      ctx.save();
      ctx.beginPath();
      ctx.moveTo(cx + side * 2, py + maxWid * 0.22);
      // Lower edge
      for (let s = 1; s <= steps; s++) {
        const u = s / steps;
        const along = lerp(0, 1, u);
        const w = maxWid * Math.sin(Math.pow(along, 0.58) * Math.PI) * 0.52;
        const serrate = s < steps ? (s % 2 === 0 ? 1.12 : 0.88) : 0;
        const bx = lerp(cx + side * 2, tipX, along);
        const by = lerp(py, tipYp, along);
        const nx = Math.sin(sweep) * side;
        const ny = Math.cos(sweep);
        ctx.lineTo(bx + nx * w * serrate, by + ny * w * serrate);
      }
      // Upper edge with prominent basal auricle lobe near u = 0.14
      for (let s = steps - 1; s >= 0; s--) {
        const u = s / steps;
        const wBase = maxWid * Math.sin(Math.pow(u, 0.52) * Math.PI) * 0.52;
        const auricle = Math.exp(-Math.pow((u - 0.13) / 0.085, 2)) * maxWid * 0.42;
        const serrate = s > 0 && s < steps ? (s % 2 === 0 ? 1.14 : 0.86) : 1.0;
        const bx = lerp(cx + side * 2, tipX, u);
        const by = lerp(py, tipYp, u);
        const nx = -Math.sin(sweep) * side;
        const ny = -Math.cos(sweep);
        ctx.lineTo(bx + nx * (wBase * serrate + auricle), by + ny * (wBase * serrate + auricle));
      }
      ctx.closePath();

      // Sunlit conservatory emerald gradient (richer, warmer near tip)
      const grad = ctx.createLinearGradient(cx, py, tipX, tipYp);
      const hueShift = rng() * 10 - 5;
      const r0 = Math.round(clamp(32 + t * 22 + hueShift * 0.5, 22, 85));
      const g0 = Math.round(clamp(78 + t * 38 + hueShift, 60, 145));
      const b0 = Math.round(clamp(28 + t * 14, 18, 60));
      const r1 = Math.round(clamp(54 + t * 34 + hueShift, 40, 118));
      const g1 = Math.round(clamp(124 + t * 44 + hueShift, 92, 185));
      const b1 = Math.round(clamp(36 + t * 18, 24, 72));
      grad.addColorStop(0.0, `rgb(${r0},${g0},${b0})`);
      grad.addColorStop(0.55, `rgb(${Math.round((r0 + r1) * 0.52)},${Math.round((g0 + g1) * 0.54)},${Math.round((b0 + b1) * 0.5)})`);
      grad.addColorStop(1.0, `rgb(${r1},${g1},${b1})`);
      ctx.fillStyle = grad;
      ctx.fill();

      // Central midrib vein on each pinna
      ctx.strokeStyle = `rgba(${r1 + 26},${g1 + 30},${b1 + 14},0.65)`;
      ctx.lineWidth = lerp(2.2, 0.9, t);
      ctx.beginPath();
      ctx.moveTo(cx + side * 2, py);
      ctx.lineTo(tipX, tipYp);
      ctx.stroke();

      // Subtle lateral sub-veins
      ctx.strokeStyle = `rgba(${r0 + 20},${g0 + 30},${b0 + 8},0.32)`;
      ctx.lineWidth = 0.8;
      for (let v = 1; v < 7; v++) {
        const vu = v / 7;
        const bx = lerp(cx + side * 2, tipX, vu);
        const by = lerp(py, tipYp, vu);
        const vw = maxWid * Math.sin(vu * Math.PI) * 0.42;
        ctx.beginPath();
        ctx.moveTo(bx, by);
        ctx.lineTo(bx + side * vw * 0.35, by - vw * 0.65);
        ctx.moveTo(bx, by);
        ctx.lineTo(bx + side * vw * 0.32, by + vw * 0.55);
        ctx.stroke();
      }
      ctx.restore();

      // Waxy glossy sheen variance in roughness map
      rctx.save();
      rctx.strokeStyle = `rgb(${Math.round(80 + rng() * 36)},${Math.round(80 + rng() * 36)},${Math.round(80 + rng() * 36)})`;
      rctx.lineWidth = maxWid * 0.5;
      rctx.beginPath();
      rctx.moveTo(cx + side * 2, py);
      rctx.lineTo(tipX, tipYp);
      rctx.stroke();
      rctx.restore();
    }
  }

  // Tapered rachis (central stem)
  ctx.save();
  for (let y = baseY + 18; y >= tipY; y -= 2) {
    const t = 1 - (y - tipY) / (baseY - tipY + 18);
    const half = lerp(5.8, 1.1, t);
    const rc = Math.round(lerp(56, 78, t));
    const gc = Math.round(lerp(66, 128, t));
    const bc = Math.round(lerp(30, 38, t));
    ctx.fillStyle = `rgb(${rc},${gc},${bc})`;
    ctx.fillRect(cx - half, y, half * 2, 2.5);
  }
  ctx.restore();

  // Compute alpha + height field for crisp normal map BEFORE edge dilation zeroes alpha
  const img = ctx.getImageData(0, 0, W, H);
  const alphaMask = new Uint8Array(W * H);
  for (let y = 0; y < H; y++) {
    for (let x = 0; x < W; x++) {
      const i = (y * W + x) * 4;
      const a = img.data[i + 3];
      alphaMask[y * W + x] = a;
      // Height proportional to green luminance + center ridge for curved pinnae relief
      const lum = (img.data[i] * 0.3 + img.data[i + 1] * 0.58 + img.data[i + 2] * 0.12) / 255;
      const stemBump = Math.exp(-Math.pow((x - cx) / 7, 2)) * 0.35;
      hField[y * W + x] = a > 30 ? (lum * 0.65 + stemBump) : 0;
    }
  }
  const colorCopy = ctx.createImageData(W, H);
  colorCopy.data.set(img.data);
  dilateAlphaRGB(colorCopy, W, H, 2);
  // Restore original alpha mask so cutout shape stays razor-sharp
  for (let p = 0; p < W * H; p++) {
    colorCopy.data[p * 4 + 3] = alphaMask[p];
  }
  ctx.putImageData(colorCopy, 0, 0);

  const normCanvas = heightToNormalCanvas(hField, W, H, 2.8);
  return {
    map: makeCanvasTex(colorCanvas, { isColor: true, wrap: THREE.ClampToEdgeWrapping }),
    normalMap: makeCanvasTex(normCanvas, { isColor: false, wrap: THREE.ClampToEdgeWrapping }),
    roughnessMap: makeCanvasTex(roughCanvas, { isColor: false, wrap: THREE.ClampToEdgeWrapping }),
  };
}

// 2. Broadleaf conservatory tropical leaf PBR (for back-left tall potted plant in concept.jpg)
function buildBroadLeafTextures() {
  const W = 128, H = 256;
  const cc = document.createElement('canvas'); cc.width = W; cc.height = H;
  const ctx = cc.getContext('2d');
  ctx.clearRect(0, 0, W, H);
  const hField = new Float32Array(W * H);

  ctx.save();
  ctx.beginPath();
  ctx.moveTo(W * 0.5, H * 0.96);
  ctx.bezierCurveTo(W * 0.04, H * 0.72, W * 0.05, H * 0.25, W * 0.5, H * 0.04);
  ctx.bezierCurveTo(W * 0.95, H * 0.25, W * 0.96, H * 0.72, W * 0.5, H * 0.96);
  ctx.closePath();

  const grad = ctx.createLinearGradient(0, H, 0, 0);
  grad.addColorStop(0.0, '#234a1f');
  grad.addColorStop(0.45, '#376f2a');
  grad.addColorStop(1.0, '#5a9437');
  ctx.fillStyle = grad;
  ctx.fill();

  ctx.clip();
  // Ribbed lateral veins
  ctx.strokeStyle = 'rgba(130, 184, 88, 0.34)';
  ctx.lineWidth = 2.6;
  for (let i = 0; i < 12; i++) {
    const y = lerp(H * 0.9, H * 0.14, i / 11);
    ctx.beginPath();
    ctx.moveTo(W * 0.5, y);
    ctx.quadraticCurveTo(W * 0.26, y - 16, W * 0.06, y - 52);
    ctx.moveTo(W * 0.5, y);
    ctx.quadraticCurveTo(W * 0.74, y - 16, W * 0.94, y - 52);
    ctx.stroke();
  }
  // Center midrib
  ctx.strokeStyle = 'rgba(148, 198, 96, 0.65)';
  ctx.lineWidth = 5.5;
  ctx.beginPath();
  ctx.moveTo(W * 0.5, H * 0.98);
  ctx.lineTo(W * 0.5, H * 0.06);
  ctx.stroke();
  ctx.restore();

  const img = ctx.getImageData(0, 0, W, H);
  const alphaMask = new Uint8Array(W * H);
  for (let y = 0; y < H; y++) {
    for (let x = 0; x < W; x++) {
      const i = (y * W + x) * 4;
      alphaMask[y * W + x] = img.data[i + 3];
      const rib = Math.exp(-Math.pow((x - W * 0.5) / 8, 2)) * 0.4;
      const lat = Math.sin((y - Math.abs(x - W * 0.5) * 0.55) * 0.22) * 0.08;
      hField[y * W + x] = img.data[i + 3] > 20 ? 0.5 + rib + lat : 0;
    }
  }
  const dil = ctx.createImageData(W, H); dil.data.set(img.data);
  dilateAlphaRGB(dil, W, H, 2);
  for (let p = 0; p < W * H; p++) dil.data[p * 4 + 3] = alphaMask[p];
  ctx.putImageData(dil, 0, 0);

  return {
    map: makeCanvasTex(cc, { isColor: true, wrap: THREE.ClampToEdgeWrapping }),
    normalMap: makeCanvasTex(heightToNormalCanvas(hField, W, H, 2.2), { isColor: false, wrap: THREE.ClampToEdgeWrapping }),
  };
}

// 3. Three-lobed glossy English ivy leaf texture (for climbing vines & low pot)
function buildIvyLeafTexture() {
  const S = 64;
  const cc = document.createElement('canvas'); cc.width = S; cc.height = S;
  const ctx = cc.getContext('2d');
  ctx.clearRect(0, 0, S, S);

  ctx.save();
  ctx.beginPath();
  ctx.moveTo(S * 0.5, S * 0.88);
  ctx.quadraticCurveTo(S * 0.22, S * 0.92, S * 0.14, S * 0.72);
  ctx.quadraticCurveTo(S * 0.08, S * 0.56, S * 0.12, S * 0.44);
  ctx.quadraticCurveTo(S * 0.28, S * 0.42, S * 0.34, S * 0.36);
  ctx.quadraticCurveTo(S * 0.42, S * 0.16, S * 0.5, S * 0.08);
  ctx.quadraticCurveTo(S * 0.58, S * 0.16, S * 0.66, S * 0.36);
  ctx.quadraticCurveTo(S * 0.72, S * 0.42, S * 0.88, S * 0.44);
  ctx.quadraticCurveTo(S * 0.92, S * 0.56, S * 0.86, S * 0.72);
  ctx.quadraticCurveTo(S * 0.78, S * 0.92, S * 0.5, S * 0.88);
  ctx.closePath();

  const grad = ctx.createRadialGradient(S * 0.5, S * 0.62, 6, S * 0.5, S * 0.52, S * 0.48);
  grad.addColorStop(0.0, '#1f441c');
  grad.addColorStop(0.55, '#2f5d24');
  grad.addColorStop(1.0, '#44792d');
  ctx.fillStyle = grad;
  ctx.fill();

  // Pale palmate ivy veins
  ctx.strokeStyle = 'rgba(154, 194, 118, 0.55)';
  ctx.lineWidth = 2.0;
  ctx.beginPath();
  ctx.moveTo(S * 0.5, S * 0.82); ctx.lineTo(S * 0.5, S * 0.14);
  ctx.moveTo(S * 0.5, S * 0.72); ctx.lineTo(S * 0.18, S * 0.50);
  ctx.moveTo(S * 0.5, S * 0.72); ctx.lineTo(S * 0.82, S * 0.50);
  ctx.moveTo(S * 0.5, S * 0.76); ctx.lineTo(S * 0.28, S * 0.74);
  ctx.moveTo(S * 0.5, S * 0.76); ctx.lineTo(S * 0.72, S * 0.74);
  ctx.stroke();
  ctx.restore();

  const img = ctx.getImageData(0, 0, S, S);
  const alphaMask = new Uint8Array(S * S);
  for (let p = 0; p < S * S; p++) alphaMask[p] = img.data[p * 4 + 3];
  dilateAlphaRGB(img, S, S, 2);
  for (let p = 0; p < S * S; p++) img.data[p * 4 + 3] = alphaMask[p];
  ctx.putImageData(img, 0, 0);

  return makeCanvasTex(cc, { isColor: true, wrap: THREE.ClampToEdgeWrapping });
}

// 4. Aged sepia cartographic parchment map (valley ruins & conservatory plan!)
function buildParchmentMapTexture() {
  const W = 1024, H = 768;
  const cc = document.createElement('canvas'); cc.width = 512; cc.height = 384;
  const ctx = cc.getContext('2d');
  ctx.scale(0.5, 0.5);
  const rng = makeRng(77188);

  // Base aged vellum
  const bg = ctx.createRadialGradient(W * 0.48, H * 0.48, 80, W * 0.5, H * 0.5, W * 0.65);
  bg.addColorStop(0.0, '#e5d4b0');
  bg.addColorStop(0.65, '#d7bf93');
  bg.addColorStop(1.0, '#b59563');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, W, H);

  // Subtle tea-stain blotches & paper fibers
  for (let i = 0; i < 48; i++) {
    const x = rng() * W, y = rng() * H, r = 24 + rng() * 90;
    const g = ctx.createRadialGradient(x, y, 2, x, y, r);
    g.addColorStop(0, `rgba(128, 92, 48, ${0.03 + rng() * 0.06})`);
    g.addColorStop(1, 'rgba(128, 92, 48, 0)');
    ctx.fillStyle = g;
    ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fill();
  }

  // Double neatline border
  ctx.strokeStyle = 'rgba(72, 49, 28, 0.72)';
  ctx.lineWidth = 5; ctx.strokeRect(36, 36, W - 72, H - 72);
  ctx.lineWidth = 1.6; ctx.strokeRect(48, 48, W - 96, H - 96);

  // Latitude/longitude rhumb lines
  ctx.strokeStyle = 'rgba(84, 58, 34, 0.16)';
  ctx.lineWidth = 1;
  for (let x = 120; x < W - 60; x += 96) {
    ctx.beginPath(); ctx.moveTo(x, 48); ctx.lineTo(x, H - 48); ctx.stroke();
  }
  for (let y = 120; y < H - 60; y += 96) {
    ctx.beginPath(); ctx.moveTo(48, y); ctx.lineTo(W - 48, y); ctx.stroke();
  }

  // Valley contour lines
  ctx.strokeStyle = 'rgba(86, 59, 32, 0.45)';
  for (let c = 0; c < 6; c++) {
    ctx.lineWidth = c % 2 === 0 ? 1.8 : 1.0;
    ctx.beginPath();
    const rx = 210 + c * 42, ry = 130 + c * 28;
    for (let a = 0; a <= 64; a++) {
      const ang = (a / 64) * Math.PI * 2;
      const wob = Math.sin(ang * 3 + c) * 18 + Math.cos(ang * 5 - c) * 10;
      const px = W * 0.48 + Math.cos(ang) * (rx + wob);
      const py = H * 0.50 + Math.sin(ang) * (ry + wob * 0.7);
      if (a === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
    }
    ctx.stroke();
  }

  // River / stone terrace path winding north
  ctx.strokeStyle = 'rgba(66, 92, 98, 0.58)';
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.moveTo(140, H - 90);
  ctx.bezierCurveTo(320, H - 260, 440, 320, 620, 210);
  ctx.bezierCurveTo(730, 145, 810, 120, 910, 110);
  ctx.stroke();

  // Conservatory footprint sketch right at center-south
  ctx.save();
  ctx.translate(W * 0.42, H * 0.58);
  ctx.strokeStyle = 'rgba(54, 34, 18, 0.85)';
  ctx.lineWidth = 2.6;
  ctx.strokeRect(-44, -52, 88, 104);
  ctx.fillStyle = 'rgba(138, 96, 52, 0.22)';
  ctx.fillRect(-44, -52, 88, 104);
  // Arch tick lines
  ctx.beginPath();
  ctx.moveTo(-44, 0); ctx.lineTo(44, 0);
  ctx.moveTo(-20, -52); ctx.arc(0, -52, 20, Math.PI, 0);
  ctx.stroke();
  ctx.restore();

  // Compass rose (upper right)
  ctx.save();
  ctx.translate(820, 240);
  ctx.strokeStyle = 'rgba(64, 41, 20, 0.78)';
  ctx.lineWidth = 2;
  ctx.beginPath(); ctx.arc(0, 0, 62, 0, Math.PI * 2); ctx.stroke();
  ctx.beginPath(); ctx.arc(0, 0, 52, 0, Math.PI * 2); ctx.stroke();
  for (let i = 0; i < 8; i++) {
    const ang = (i / 8) * Math.PI * 2;
    const len = i % 2 === 0 ? 74 : 44;
    ctx.save(); ctx.rotate(ang);
    ctx.beginPath(); ctx.moveTo(0, -len); ctx.lineTo(8, 0); ctx.lineTo(0, -8); ctx.closePath();
    ctx.fillStyle = 'rgba(62, 39, 19, 0.8)'; ctx.fill();
    ctx.beginPath(); ctx.moveTo(0, -len); ctx.lineTo(-8, 0); ctx.lineTo(0, -8); ctx.closePath();
    ctx.stroke();
    ctx.restore();
  }
  ctx.fillStyle = '#3b2412';
  ctx.font = 'bold 26px Georgia, serif';
  ctx.textAlign = 'center';
  ctx.fillText('N', 0, -84);
  ctx.restore();

  // Elegant cartographic title
  ctx.fillStyle = 'rgba(62, 38, 19, 0.82)';
  ctx.font = 'italic 32px Georgia, serif';
  ctx.textAlign = 'left';
  ctx.fillText('Solstice Terrace', 84, 108);
  ctx.font = '18px Georgia, serif';
  ctx.fillText('Conservatory & Lower Valley · Survey IV', 86, 136);

  return makeCanvasTex(cc, { isColor: true, wrap: THREE.ClampToEdgeWrapping });
}

// 5. Engraved brass degree scale ring texture (for armillary sphere)
function buildBrassScaleTexture() {
  const W = 512, H = 64;
  const cc = document.createElement('canvas'); cc.width = W; cc.height = H;
  const ctx = cc.getContext('2d');
  ctx.fillStyle = '#b9934b';
  ctx.fillRect(0, 0, W, H);
  ctx.fillStyle = '#3c2b12';
  for (let i = 0; i < 72; i++) {
    const x = (i / 72) * W;
    const h = i % 6 === 0 ? 28 : i % 3 === 0 ? 18 : 10;
    ctx.fillRect(x, 0, 1.5, h);
    ctx.fillRect(x, H - h * 0.5, 1.2, h * 0.5);
  }
  return makeCanvasTex(cc, { isColor: true, repeat: [2, 1] });
}

// 6. Weathered terracotta clay texture (warm clay base + mineral efflorescence + damp bottom)
function buildTerracottaPotTexture() {
  const W = 256, H = 256;
  const cc = document.createElement('canvas'); cc.width = W; cc.height = H;
  const ctx = cc.getContext('2d');
  const rng = makeRng(8842);

  const grad = ctx.createLinearGradient(0, 0, 0, H);
  grad.addColorStop(0.0, '#b86c45');
  grad.addColorStop(0.45, '#a35634');
  grad.addColorStop(0.78, '#874528');
  grad.addColorStop(1.0, '#62311c');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, W, H);

  // Chalky mineral salts & subtle mossy aging patches
  for (let i = 0; i < 160; i++) {
    const x = rng() * W, y = rng() * H;
    const rx = 6 + rng() * 28, ry = 3 + rng() * 14;
    if (rng() < 0.72) {
      ctx.fillStyle = `rgba(220, 200, 178, ${0.04 + rng() * 0.11})`;
    } else {
      ctx.fillStyle = `rgba(68, 86, 44, ${0.06 + rng() * 0.12})`;
    }
    ctx.beginPath(); ctx.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2); ctx.fill();
  }
  // Fine horizontal potter's wheel ridges
  for (let y = 0; y < H; y += 4) {
    ctx.fillStyle = `rgba(0,0,0,${0.02 + rng() * 0.03})`;
    ctx.fillRect(0, y, W, 1.5);
  }

  return makeCanvasTex(cc, { isColor: true, wrap: THREE.RepeatWrapping });
}

// 7. Hammered copper bump map (subtle hand-forged dimples)
function buildHammeredCopperBump() {
  const S = 256;
  const cc = document.createElement('canvas'); cc.width = S; cc.height = S;
  const ctx = cc.getContext('2d');
  const rng = makeRng(2194);
  ctx.fillStyle = '#808080';
  ctx.fillRect(0, 0, S, S);
  for (let i = 0; i < 420; i++) {
    const x = rng() * S, y = rng() * S, r = 4 + rng() * 10;
    const g = ctx.createRadialGradient(x, y, 0, x, y, r);
    g.addColorStop(0.0, 'rgba(205,205,205,0.28)');
    g.addColorStop(0.7, 'rgba(110,110,110,0.18)');
    g.addColorStop(1.0, 'rgba(128,128,128,0)');
    ctx.fillStyle = g;
    ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fill();
  }
  return makeCanvasTex(cc, { isColor: false, repeat: [2, 2] });
}

// 8. Soft circular steam / dust wisp sprite
function buildSoftWispTexture() {
  const S = 128;
  const cc = document.createElement('canvas'); cc.width = S; cc.height = S;
  const ctx = cc.getContext('2d');
  const g = ctx.createRadialGradient(S * 0.5, S * 0.5, 4, S * 0.5, S * 0.5, S * 0.5);
  g.addColorStop(0.0, 'rgba(255, 250, 240, 0.55)');
  g.addColorStop(0.45, 'rgba(245, 240, 230, 0.22)');
  g.addColorStop(1.0, 'rgba(245, 240, 230, 0.0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, S, S);
  return makeCanvasTex(cc, { isColor: true, wrap: THREE.ClampToEdgeWrapping });
}

// 9. Woven vintage wool rug border enhancement (blends cleanly over Poly Haven rug)
function buildRugPatternTexture(baseImg) {
  const W = 512, H = 768;
  const cc = document.createElement('canvas'); cc.width = W; cc.height = H;
  const ctx = cc.getContext('2d');
  ctx.fillStyle = '#5c4b3c';
  ctx.fillRect(0, 0, W, H);
  if (baseImg && baseImg.width > 0) {
    ctx.globalAlpha = 0.55;
    for (let y = 0; y < H; y += 256) {
      for (let x = 0; x < W; x += 256) ctx.drawImage(baseImg, x, y, 256, 256);
    }
    ctx.globalAlpha = 1.0;
  }
  // Vintage muted kilim border bands matching concept.jpg's warm earth tones
  ctx.strokeStyle = 'rgba(138, 102, 74, 0.55)'; ctx.lineWidth = 34;
  ctx.strokeRect(26, 26, W - 52, H - 52);
  ctx.strokeStyle = 'rgba(54, 42, 34, 0.65)'; ctx.lineWidth = 8;
  ctx.strokeRect(48, 48, W - 96, H - 96);
  ctx.strokeStyle = 'rgba(168, 138, 102, 0.42)'; ctx.lineWidth = 10;
  ctx.strokeRect(66, 66, W - 132, H - 132);
  // Subtle geometric diamond motifs inside border
  ctx.fillStyle = 'rgba(168, 132, 92, 0.25)';
  for (let i = 0; i < 6; i++) {
    const cx = W * 0.5;
    const cy = 128 + i * 102;
    ctx.beginPath();
    ctx.moveTo(cx, cy - 34); ctx.lineTo(cx + 68, cy);
    ctx.lineTo(cx, cy + 34); ctx.lineTo(cx - 68, cy);
    ctx.closePath(); ctx.fill();
  }
  return makeCanvasTex(cc, { isColor: true, wrap: THREE.ClampToEdgeWrapping });
}

// 10. Animated water ripple normal canvas (non-orthogonal organic wave harmonics — zero grid waffle!)
function buildWaterNormalMap() {
  const S = 128;
  const h = new Float32Array(S * S);
  // Seven non-orthogonal tileable integer-frequency wave vectors for organic rippling water
  const waves = [
    [2, 1, 0.26, 0.4],
    [-1, 3, 0.22, 1.7],
    [3, -2, 0.17, 2.9],
    [4, 3, 0.12, 0.8],
    [-3, -4, 0.10, 4.1],
    [5, -1, 0.08, 2.2],
    [-2, 6, 0.06, 5.0],
  ];
  for (let y = 0; y < S; y++) {
    for (let x = 0; x < S; x++) {
      const u = (x / S) * Math.PI * 2;
      const v = (y / S) * Math.PI * 2;
      const warpX = Math.sin(v * 2 + 0.7) * 0.35 + Math.cos(u - v * 2) * 0.2;
      const warpY = Math.cos(u * 2 - 0.5) * 0.35 + Math.sin(u * 2 + v) * 0.2;
      let val = 0;
      for (let w = 0; w < waves.length; w++) {
        const [kx, ky, amp, ph] = waves[w];
        val += Math.sin((u + warpX) * kx + (v + warpY) * ky + ph) * amp;
      }
      h[y * S + x] = val;
    }
  }
  return makeCanvasTex(heightToNormalCanvas(h, S, S, 1.15), { isColor: false, repeat: [2, 3] });
}

// 11. Tailored waxed-canvas cloth diffuse + weave/fold bump & hair-strand maps (for explorer)
function buildCanvasWeaveBump() {
  const S = 256;
  const cc = document.createElement('canvas'); cc.width = S; cc.height = S;
  const ctx = cc.getContext('2d');
  ctx.fillStyle = '#808080';
  ctx.fillRect(0, 0, S, S);
  // Subtle vertical tailored drape folds & seam shading
  for (let x = 0; x < S; x++) {
    const fold = Math.sin((x / S) * Math.PI * 6) * 14 + Math.cos((x / S) * Math.PI * 10 + 0.8) * 7;
    const v = Math.round(clamp(128 + fold, 95, 162));
    ctx.fillStyle = `rgb(${v},${v},${v})`;
    ctx.fillRect(x, 0, 1, S);
  }
  // Fine waxed-canvas twill weave
  for (let y = 0; y < S; y += 2) {
    ctx.fillStyle = y % 4 === 0 ? 'rgba(175,175,175,0.22)' : 'rgba(85,85,85,0.22)';
    ctx.fillRect(0, y, S, 1);
  }
  for (let x = 0; x < S; x += 2) {
    ctx.fillStyle = x % 4 === 0 ? 'rgba(168,168,168,0.18)' : 'rgba(92,92,92,0.18)';
    ctx.fillRect(x, 0, 1, S);
  }
  return makeCanvasTex(cc, { isColor: false, repeat: [3, 3] });
}

function buildCoatColorMap() {
  const S = 256;
  const cc = document.createElement('canvas'); cc.width = S; cc.height = S;
  const ctx = cc.getContext('2d');
  const rng = makeRng(8081);
  // Warm weathered olive-waxed canvas with vertical tailored panel folds & subtle seam AO
  const grad = ctx.createLinearGradient(0, 0, 0, S);
  grad.addColorStop(0.0, '#444b37');
  grad.addColorStop(0.45, '#3b4130');
  grad.addColorStop(1.0, '#2e3325');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, S, S);
  for (let x = 0; x < S; x += 2) {
    const shade = Math.sin((x / S) * Math.PI * 8) * 9 + (rng() - 0.5) * 6;
    ctx.fillStyle = shade > 0 ? `rgba(255,244,215,${(shade / 260).toFixed(3)})` : `rgba(12,15,10,${(-shade / 180).toFixed(3)})`;
    ctx.fillRect(x, 0, 2, S);
  }
  // Center back tailored princess seams
  for (const sx of [S * 0.25, S * 0.5, S * 0.75]) {
    ctx.fillStyle = 'rgba(18,22,15,0.28)';
    ctx.fillRect(sx - 1, 0, 2, S);
  }
  return makeCanvasTex(cc, { isColor: true, repeat: [1, 1] });
}

function buildHairStrandMap() {
  const S = 256;
  const cc = document.createElement('canvas'); cc.width = S; cc.height = S;
  const ctx = cc.getContext('2d');
  const rng = makeRng(3147);
  ctx.fillStyle = '#3b291d';
  ctx.fillRect(0, 0, S, S);
  for (let i = 0; i < 420; i++) {
    const x = rng() * S;
    const tone = rng();
    ctx.strokeStyle = tone > 0.65 ? 'rgba(96,68,46,0.42)' : tone < 0.3 ? 'rgba(26,17,11,0.5)' : 'rgba(68,47,33,0.38)';
    ctx.lineWidth = 1 + rng() * 1.6;
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.bezierCurveTo(x + (rng() - 0.5) * 14, S * 0.33, x + (rng() - 0.5) * 14, S * 0.66, x + (rng() - 0.5) * 10, S);
    ctx.stroke();
  }
  return makeCanvasTex(cc, { isColor: true, repeat: [2, 1] });
}

// ---------------------------------------------------------------------------
// Geometry Builders: Sculpted Frond, Terracotta Pot, Turned Leg, Fern Cluster
// ---------------------------------------------------------------------------

function makeFrondGeometry(length, width, arch, fold, twist, ripple, rngSeed) {
  const segX = 2, segY = 10;
  const geo = new THREE.PlaneGeometry(width, length, segX, segY);
  const pos = geo.attributes.position;
  const uv = geo.attributes.uv;
  const colors = new Float32Array(pos.count * 3);
  const tmpColor = new THREE.Color();

  for (let i = 0; i < pos.count; i++) {
    const ox = pos.getX(i);
    const oy = pos.getY(i);
    // v = 0 at base (stipe), v = 1 at tip
    const v = uv.getY(i);
    const u = ox / (width * 0.5); // -1 .. +1

    const taper = 1.0 - 0.16 * v * v;
    const xBase = ox * taper;
    const yBase = v * length;

    // Parabolic arch outward (+Z local) and gentle droop at tip
    const zArch = Math.pow(v, 1.48) * arch * length;
    const yDroop = -Math.pow(v, 2.3) * arch * length * 0.52;
    const vFold = Math.abs(u) * fold * (0.28 + 0.72 * v);
    const rip = Math.sin(v * Math.PI * 3.0 + rngSeed) * ripple * Math.abs(u);

    // Subtle axial twist
    const tw = twist * v;
    const ct = Math.cos(tw), st = Math.sin(tw);
    const lx = xBase * ct - vFold * st;
    const lz = zArch + xBase * st + vFold * ct + rip;
    const ly = yBase + yDroop;

    pos.setXYZ(i, lx, ly, lz);

    // Ambient occlusion darker near crown center, warm sunlit emerald at tips
    const ao = lerp(0.58, 1.04, Math.pow(v, 0.75));
    const tipWarm = Math.pow(v, 1.8) * 0.1;
    tmpColor.setRGB(
      clamp(ao + tipWarm * 0.75, 0, 1.15),
      clamp(ao + tipWarm * 0.5, 0, 1.15),
      clamp(ao - tipWarm * 0.25, 0, 1.05)
    );
    colors[i * 3] = tmpColor.r;
    colors[i * 3 + 1] = tmpColor.g;
    colors[i * 3 + 2] = tmpColor.b;
  }

  geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  geo.computeVertexNormals();
  return geo;
}

function buildTerracottaPot(radiusTop, height, potMat, soilMat, hasSaucer = true) {
  const g = new THREE.Group();
  const rBase = radiusTop * 0.68;

  if (hasSaucer) {
    const sPts = [
      new THREE.Vector2(0.0, 0.0),
      new THREE.Vector2(rBase * 1.08, 0.0),
      new THREE.Vector2(rBase * 1.22, 0.036),
      new THREE.Vector2(rBase * 1.15, 0.04),
      new THREE.Vector2(rBase * 0.96, 0.012),
      new THREE.Vector2(0.0, 0.012),
    ];
    const sGeo = new THREE.LatheGeometry(sPts, 24);
    const saucer = new THREE.Mesh(sGeo, potMat);
    saucer.castShadow = true; saucer.receiveShadow = true;
    g.add(saucer);
  }

  const y0 = hasSaucer ? 0.012 : 0.0;
  const pts = [
    new THREE.Vector2(0.0, y0),
    new THREE.Vector2(rBase, y0),
    new THREE.Vector2(rBase * 1.04, y0 + height * 0.12),
    new THREE.Vector2(radiusTop * 0.93, y0 + height * 0.78),
    new THREE.Vector2(radiusTop * 1.05, y0 + height * 0.80),
    new THREE.Vector2(radiusTop * 1.08, y0 + height * 0.96),
    new THREE.Vector2(radiusTop * 1.01, y0 + height),
    new THREE.Vector2(radiusTop * 0.86, y0 + height),
    new THREE.Vector2(radiusTop * 0.82, y0 + height * 0.82),
    new THREE.Vector2(0.0, y0 + height * 0.78),
  ];
  const potGeo = new THREE.LatheGeometry(pts, 28);
  const pot = new THREE.Mesh(potGeo, potMat);
  pot.castShadow = true; pot.receiveShadow = true;
  g.add(pot);

  // Dark rich potting soil mound recessed just below the rim
  const soilGeo = new THREE.SphereGeometry(radiusTop * 0.86, 18, 10, 0, Math.PI * 2, 0, Math.PI * 0.45);
  soilGeo.scale(1, 0.24, 1);
  const soil = new THREE.Mesh(soilGeo, soilMat);
  soil.position.y = y0 + height * 0.87;
  soil.receiveShadow = true;
  g.add(soil);

  g.userData.soilTopY = y0 + height * 0.92;
  return g;
}

function buildSwordFernCrown(frondCount, sizeScale, fernMat, rng) {
  const g = new THREE.Group();
  const baseGeoA = makeFrondGeometry(0.62 * sizeScale, 0.24 * sizeScale, 0.64, 0.022, 0.14, 0.012, rng() * 10);
  const baseGeoB = makeFrondGeometry(0.48 * sizeScale, 0.20 * sizeScale, 0.42, 0.020, -0.12, 0.010, rng() * 10);

  const innerCount = Math.floor(frondCount * 0.34);
  const outerCount = frondCount - innerCount;
  const outerInst = new THREE.InstancedMesh(baseGeoA, fernMat, Math.max(1, outerCount));
  const innerInst = new THREE.InstancedMesh(baseGeoB, fernMat, Math.max(1, innerCount));
  outerInst.castShadow = true;
  outerInst.receiveShadow = true;
  innerInst.castShadow = false;
  innerInst.receiveShadow = true;

  const dummy = new THREE.Object3D();
  dummy.rotation.order = 'YXZ';
  let oi = 0, ii = 0;
  for (let i = 0; i < frondCount; i++) {
    const outer = i >= innerCount;
    const ringFrac = outer
      ? (i - innerCount) / Math.max(1, outerCount)
      : i / Math.max(1, innerCount);
    const angle = ringFrac * Math.PI * 2 + (outer ? 0.32 : 0) + (rng() - 0.5) * 0.28;
    const s = outer ? (0.86 + rng() * 0.32) : (0.68 + rng() * 0.24);
    dummy.scale.set(s, s, s);
    dummy.rotation.set(
      outer ? (0.36 + rng() * 0.28) : (0.10 + rng() * 0.18),
      angle,
      (rng() - 0.5) * 0.12
    );
    dummy.position.set(Math.sin(angle) * 0.02 * sizeScale, 0, Math.cos(angle) * 0.02 * sizeScale);
    dummy.updateMatrix();
    if (outer) outerInst.setMatrixAt(oi++, dummy.matrix);
    else innerInst.setMatrixAt(ii++, dummy.matrix);
  }
  outerInst.instanceMatrix.needsUpdate = true;
  innerInst.instanceMatrix.needsUpdate = true;
  g.add(outerInst, innerInst);
  return g;
}

function buildBroadLeafPlant(count, heightScale, leafMat, stemMat, rng) {
  const g = new THREE.Group();
  const leafGeo = new THREE.PlaneGeometry(0.28 * heightScale, 0.52 * heightScale, 2, 6);
  const pos = leafGeo.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const v = leafGeo.attributes.uv.getY(i);
    const u = pos.getX(i) / (0.14 * heightScale);
    pos.setZ(i, Math.pow(v, 1.45) * 0.18 * heightScale + Math.abs(u) * 0.02 * heightScale);
    pos.setY(i, v * 0.52 * heightScale - Math.pow(v, 2.2) * 0.09 * heightScale);
  }
  leafGeo.computeVertexNormals();

  for (let i = 0; i < count; i++) {
    const ang = (i / count) * Math.PI * 2 + (rng() - 0.5) * 0.35;
    const stemH = (0.32 + rng() * 0.42) * heightScale;
    const lean = 0.20 + rng() * 0.28;
    const stemPivot = new THREE.Group();
    stemPivot.rotation.y = ang;
    const curve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0, 0, 0),
      new THREE.Vector3(0, stemH * 0.55, stemH * lean * 0.35),
      new THREE.Vector3(0, stemH, stemH * lean),
    ]);
    const stem = new THREE.Mesh(new THREE.TubeGeometry(curve, 6, 0.011 * heightScale, 6, false), stemMat);
    stem.castShadow = true;
    stemPivot.add(stem);

    const leaf = new THREE.Mesh(leafGeo, leafMat);
    leaf.position.set(0, stemH, stemH * lean);
    leaf.rotation.x = 0.32 + rng() * 0.35;
    const ls = 0.78 + rng() * 0.38;
    leaf.scale.set(ls, ls, ls);
    leaf.castShadow = true;
    leaf.receiveShadow = true;
    stemPivot.add(leaf);
    g.add(stemPivot);
  }
  return g;
}

// ---------------------------------------------------------------------------
// Export 1: buildPropsAndFoliage(scene, textures)
// ---------------------------------------------------------------------------
export function buildPropsAndFoliage(scene, textures = {}) {
  const rng = makeRng(20261229);
  const root = new THREE.Group();
  root.name = 'solstice-props-and-foliage';
  scene.add(root);

  const colliders = [];
  const interactables = [];
  const animatedFronds = [];

  // Shared PBR Materials
  const brassMat = new THREE.MeshStandardMaterial({
    color: 0xc9a04c,
    roughness: 0.27,
    metalness: 0.91,
  });
  const agedBrassMat = new THREE.MeshStandardMaterial({
    color: 0x9b7938,
    roughness: 0.38,
    metalness: 0.85,
  });
  const bronzeMat = new THREE.MeshStandardMaterial({
    color: 0x4b4235,
    roughness: 0.44,
    metalness: 0.78,
  });
  const brassScaleTex = buildBrassScaleTexture();
  const brassScaleMat = new THREE.MeshStandardMaterial({
    map: brassScaleTex,
    roughness: 0.28,
    metalness: 0.90,
  });

  const copperBump = buildHammeredCopperBump();
  const copperMat = new THREE.MeshStandardMaterial({
    color: 0xc97045,
    roughness: 0.24,
    metalness: 0.92,
    bumpMap: copperBump,
    bumpScale: 0.008,
  });

  const deskWoodMat = makePBR(textures.wood_table, {
    repeatX: 1.4, repeatY: 2.2, color: 0xb99672, roughness: 0.62, metalness: 0.02, normalScale: 1.1, aoIntensity: 0.8,
  });
  const deskWoodDarkMat = makePBR(textures.wood_table, {
    repeatX: 1.0, repeatY: 1.0, color: 0x8d6c4d, roughness: 0.68, metalness: 0.02, normalScale: 1.0, aoIntensity: 0.85,
  });
  const crateWoodMat = makePBR(textures.wood_table, {
    repeatX: 1.2, repeatY: 0.8, color: 0x9e7d5a, roughness: 0.86, metalness: 0.0, normalScale: 1.15, aoIntensity: 0.9,
  });
  const leatherMat = makePBR(textures.leather, {
    repeatX: 1.2, repeatY: 1.2, color: 0x6f472d, roughness: 0.56, metalness: 0.03, normalScale: 1.2, aoIntensity: 0.85,
  });
  const ironNailMat = new THREE.MeshStandardMaterial({
    color: 0x2f2d2c, roughness: 0.58, metalness: 0.72,
  });

  const troughStoneMat = makePBR(textures.trough_stone, {
    repeatX: 1.8, repeatY: 1.2, color: 0xbcb6aa, roughness: 0.84, metalness: 0.0, normalScale: 1.35, aoIntensity: 0.85,
  });
  const troughWetMat = makePBR(textures.trough_stone, {
    repeatX: 1.6, repeatY: 1.0, color: 0x4f554f, roughness: 0.34, metalness: 0.04, normalScale: 1.25, aoIntensity: 0.95,
    clearcoat: 0.45, clearcoatRoughness: 0.22,
  });

  const potTex = buildTerracottaPotTexture();
  const terracottaPotMat = new THREE.MeshStandardMaterial({
    map: potTex,
    roughness: 0.86,
    metalness: 0.0,
    bumpMap: potTex,
    bumpScale: 0.004,
  });
  const soilMat = new THREE.MeshStandardMaterial({
    color: 0x2b1e15, roughness: 0.98, metalness: 0.0,
  });

  const fernTex = buildFernTextures();
  const fernMat = new THREE.MeshStandardMaterial({
    map: fernTex.map,
    normalMap: fernTex.normalMap,
    normalScale: new THREE.Vector2(0.85, 0.85),
    roughnessMap: fernTex.roughnessMap,
    roughness: 0.72,
    metalness: 0.0,
    alphaTest: 0.38,
    side: THREE.DoubleSide,
    vertexColors: true,
  });

  const broadTex = buildBroadLeafTextures();
  const broadLeafMat = new THREE.MeshStandardMaterial({
    map: broadTex.map,
    normalMap: broadTex.normalMap,
    normalScale: new THREE.Vector2(0.7, 0.7),
    roughness: 0.38,
    metalness: 0.0,
    alphaTest: 0.38,
    side: THREE.DoubleSide,
  });

  const ivyLeafTex = buildIvyLeafTexture();
  const ivyLeafMat = new THREE.MeshStandardMaterial({
    map: ivyLeafTex,
    roughness: 0.46,
    metalness: 0.0,
    alphaTest: 0.42,
    side: THREE.DoubleSide,
  });
  const vineStemMat = new THREE.MeshStandardMaterial({
    color: 0x3b3526, roughness: 0.9, metalness: 0.0,
  });
  const plantStemMat = new THREE.MeshStandardMaterial({
    color: 0x355825, roughness: 0.65, metalness: 0.0,
  });

  const wispTex = buildSoftWispTexture();

  // =========================================================================
  // 1. LEFT VIGNETTE — Woven Rug & Cartographer's Desk
  // =========================================================================

  // Woven Wool Rug (X ∈ [-3.9, -1.35], Z ∈ [-1.3, 2.35])
  const rugW = 2.55, rugD = 3.65;
  const rugTex = buildRugPatternTexture(textures.rug?.map?.image);
  const rugMat = new THREE.MeshStandardMaterial({
    map: rugTex,
    normalMap: textures.rug?.normalMap ? cloneTex(textures.rug.normalMap, 4, 6, false) : null,
    normalScale: new THREE.Vector2(0.65, 0.65),
    roughness: 0.94,
    metalness: 0.0,
  });
  const rugGeo = ensureUV1(new THREE.BoxGeometry(rugW, 0.014, rugD));
  const rugMesh = new THREE.Mesh(rugGeo, rugMat);
  rugMesh.position.set(-2.625, 0.007, 0.525);
  rugMesh.receiveShadow = true;
  root.add(rugMesh);

  // Subtle cotton fringe strips along north & south ends of the rug
  const fringeMat = new THREE.MeshStandardMaterial({ color: 0xbfb298, roughness: 0.95 });
  const fringeGeo = new THREE.BoxGeometry(0.016, 0.006, 0.095);
  const fringeCount = 68;
  const fringeInst = new THREE.InstancedMesh(fringeGeo, fringeMat, fringeCount * 2);
  const fDummy = new THREE.Object3D();
  for (let i = 0; i < fringeCount; i++) {
    const fx = -3.86 + (i / (fringeCount - 1)) * (rugW - 0.08);
    // North edge
    fDummy.position.set(fx, 0.004, -1.345 + (rng() - 0.5) * 0.014);
    fDummy.rotation.y = (rng() - 0.5) * 0.16;
    fDummy.updateMatrix();
    fringeInst.setMatrixAt(i, fDummy.matrix);
    // South edge
    fDummy.position.set(fx, 0.004, 2.395 + (rng() - 0.5) * 0.014);
    fDummy.rotation.y = (rng() - 0.5) * 0.16;
    fDummy.updateMatrix();
    fringeInst.setMatrixAt(fringeCount + i, fDummy.matrix);
  }
  fringeInst.receiveShadow = true;
  root.add(fringeInst);

  // Cartographer's Desk (X = -2.65, Z = 0.55, 1.10m wide × 2.12m long × 0.80m tall)
  const deskGroup = new THREE.Group();
  deskGroup.position.set(-2.65, 0.0, 0.55);
  deskGroup.name = 'cartographers-desk';
  root.add(deskGroup);

  const dW = 1.10, dL = 2.12, dH = 0.80, topThick = 0.056;
  const floorOnRugY = 0.014;

  // Tabletop slab with subtle chamfered skirt lip underneath
  const tableTop = new THREE.Mesh(ensureUV1(new THREE.BoxGeometry(dW, topThick, dL)), deskWoodMat);
  tableTop.position.set(0, dH - topThick * 0.5, 0);
  tableTop.castShadow = true; tableTop.receiveShadow = true;
  deskGroup.add(tableTop);

  // Edge molding strip under the overhang
  const topLip = new THREE.Mesh(ensureUV1(new THREE.BoxGeometry(dW - 0.04, 0.022, dL - 0.04)), deskWoodDarkMat);
  topLip.position.set(0, dH - topThick - 0.011, 0);
  topLip.castShadow = true; topLip.receiveShadow = true;
  deskGroup.add(topLip);

  // Apron frame
  const apronH = 0.135;
  const apronW = dW - 0.12;
  const apronL = dL - 0.14;
  const apron = new THREE.Mesh(ensureUV1(new THREE.BoxGeometry(apronW, apronH, apronL)), deskWoodDarkMat);
  apron.position.set(0, dH - topThick - apronH * 0.5 - 0.012, 0);
  apron.castShadow = true; apron.receiveShadow = true;
  deskGroup.add(apron);

  // Three recessed drawers on east (+X, player-facing) side of desk apron
  const drawerY = dH - topThick - apronH * 0.5 - 0.012;
  const drawerDefs = [
    { z: -0.60, l: 0.46, pull: 'knob' },
    { z: 0.0, l: 0.62, pull: 'drop' },
    { z: 0.60, l: 0.46, pull: 'knob' },
  ];
  for (const d of drawerDefs) {
    const face = new THREE.Mesh(ensureUV1(new THREE.BoxGeometry(0.02, apronH - 0.032, d.l)), deskWoodMat);
    face.position.set(apronW * 0.5 + 0.008, drawerY, d.z);
    face.castShadow = true; face.receiveShadow = true;
    deskGroup.add(face);
    if (d.pull === 'drop') {
      const plate = new THREE.Mesh(new THREE.BoxGeometry(0.01, 0.032, 0.095), agedBrassMat);
      plate.position.set(apronW * 0.5 + 0.021, drawerY, d.z);
      deskGroup.add(plate);
      const bail = new THREE.Mesh(new THREE.TorusGeometry(0.022, 0.005, 8, 16, Math.PI), brassMat);
      bail.position.set(apronW * 0.5 + 0.03, drawerY - 0.004, d.z);
      bail.rotation.y = Math.PI * 0.5;
      bail.rotation.x = Math.PI;
      deskGroup.add(bail);
    } else {
      const knob = new THREE.Mesh(new THREE.SphereGeometry(0.016, 12, 10), brassMat);
      knob.position.set(apronW * 0.5 + 0.03, drawerY, d.z);
      deskGroup.add(knob);
    }
  }

  // Turned oak legs (LatheGeometry matching concept.jpg!)
  const legH = dH - topThick - 0.012 - floorOnRugY;
  const legProfile = [
    new THREE.Vector2(0.028, 0.0),
    new THREE.Vector2(0.044, 0.02),
    new THREE.Vector2(0.046, 0.055),
    new THREE.Vector2(0.031, 0.085),
    new THREE.Vector2(0.038, 0.11),
    new THREE.Vector2(0.028, 0.14),
    new THREE.Vector2(0.040, 0.28),
    new THREE.Vector2(0.052, 0.39),
    new THREE.Vector2(0.048, 0.46),
    new THREE.Vector2(0.034, 0.51),
    new THREE.Vector2(0.048, 0.54),
    new THREE.Vector2(0.048, legH),
  ];
  const legLatheGeo = new THREE.LatheGeometry(legProfile, 16);
  const legTopBlockGeo = ensureUV1(new THREE.BoxGeometry(0.098, apronH + 0.022, 0.098));
  const legOffsets = [
    [-apronW * 0.5 + 0.045, -apronL * 0.5 + 0.05],
    [apronW * 0.5 - 0.045, -apronL * 0.5 + 0.05],
    [-apronW * 0.5 + 0.045, apronL * 0.5 - 0.05],
    [apronW * 0.5 - 0.045, apronL * 0.5 - 0.05],
  ];
  for (const [lx, lz] of legOffsets) {
    const leg = new THREE.Mesh(legLatheGeo, deskWoodDarkMat);
    leg.position.set(lx, floorOnRugY, lz);
    leg.castShadow = true; leg.receiveShadow = true;
    deskGroup.add(leg);
    const blk = new THREE.Mesh(legTopBlockGeo, deskWoodDarkMat);
    blk.position.set(lx, drawerY, lz);
    blk.castShadow = true; blk.receiveShadow = true;
    deskGroup.add(blk);
  }

  // Lower H-stretcher rails for crisp carpenter joinery
  const stretchY = floorOnRugY + 0.13;
  const sideRailGeo = ensureUV1(new THREE.BoxGeometry(apronW - 0.10, 0.042, 0.044));
  const nRail = new THREE.Mesh(sideRailGeo, deskWoodDarkMat);
  nRail.position.set(0, stretchY, -apronL * 0.5 + 0.05);
  nRail.castShadow = true; nRail.receiveShadow = true;
  deskGroup.add(nRail);
  const sRail = new THREE.Mesh(sideRailGeo, deskWoodDarkMat);
  sRail.position.set(0, stretchY, apronL * 0.5 - 0.05);
  sRail.castShadow = true; sRail.receiveShadow = true;
  deskGroup.add(sRail);
  const midRail = new THREE.Mesh(ensureUV1(new THREE.BoxGeometry(0.052, 0.036, apronL - 0.12)), deskWoodDarkMat);
  midRail.position.set(0, stretchY, 0);
  midRail.castShadow = true; midRail.receiveShadow = true;
  deskGroup.add(midRail);

  colliders.push({
    minX: -2.65 - dW * 0.5 - 0.03,
    maxX: -2.65 + dW * 0.5 + 0.03,
    minZ: 0.55 - dL * 0.5 - 0.03,
    maxZ: 0.55 + dL * 0.5 + 0.03,
  });

  // --- Antique Brass Armillary Sphere (X = -2.65, Z = -0.15, Y = 0.80) ---
  const armGroup = new THREE.Group();
  armGroup.position.set(-2.65, dH, -0.15);
  armGroup.name = 'brass-armillary-sphere';
  root.add(armGroup);

  const armBasePts = [
    new THREE.Vector2(0.0, 0.0),
    new THREE.Vector2(0.115, 0.0),
    new THREE.Vector2(0.112, 0.02),
    new THREE.Vector2(0.088, 0.035),
    new THREE.Vector2(0.082, 0.058),
    new THREE.Vector2(0.036, 0.075),
    new THREE.Vector2(0.028, 0.13),
    new THREE.Vector2(0.044, 0.152),
    new THREE.Vector2(0.020, 0.168),
    new THREE.Vector2(0.0, 0.17),
  ];
  const armBase = new THREE.Mesh(new THREE.LatheGeometry(armBasePts, 24), agedBrassMat);
  armBase.castShadow = true; armBase.receiveShadow = true;
  armGroup.add(armBase);

  const sphereCenterY = 0.355;
  const sphereR = 0.185;

  // Four curved support cradle arms rising to the horizon ring
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * Math.PI * 2 + Math.PI * 0.25;
    const armCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(Math.cos(a) * 0.032, 0.135, Math.sin(a) * 0.032),
      new THREE.Vector3(Math.cos(a) * 0.145, 0.195, Math.sin(a) * 0.145),
      new THREE.Vector3(Math.cos(a) * 0.205, sphereCenterY - 0.01, Math.sin(a) * 0.205),
    ]);
    const arm = new THREE.Mesh(new THREE.TubeGeometry(armCurve, 12, 0.0065, 8, false), agedBrassMat);
    arm.castShadow = true;
    armGroup.add(arm);
  }

  // Stationary outer horizon ring with degree ticks
  const horizonRing = new THREE.Mesh(new THREE.CylinderGeometry(sphereR + 0.026, sphereR + 0.026, 0.018, 42, 1, true), brassScaleMat);
  horizonRing.position.y = sphereCenterY;
  horizonRing.material = brassScaleMat.clone();
  horizonRing.material.side = THREE.DoubleSide;
  horizonRing.castShadow = true;
  armGroup.add(horizonRing);
  const horizonLip = new THREE.Mesh(new THREE.TorusGeometry(sphereR + 0.024, 0.006, 8, 42), brassMat);
  horizonLip.rotation.x = Math.PI * 0.5;
  horizonLip.position.y = sphereCenterY + 0.008;
  armGroup.add(horizonLip);

  // Rotating gimbal assembly (spins gently; accelerates on interact!)
  const armOuter = new THREE.Group();
  armOuter.position.y = sphereCenterY;
  armOuter.rotation.z = 0.408; // 23.4° axial tilt
  armGroup.add(armOuter);

  const meridian = new THREE.Mesh(new THREE.TorusGeometry(sphereR, 0.0085, 10, 44), brassMat);
  meridian.castShadow = true;
  armOuter.add(meridian);

  // Polar axis rod + turned finials
  const axisRod = new THREE.Mesh(new THREE.CylinderGeometry(0.0045, 0.0045, sphereR * 2.48, 8), agedBrassMat);
  axisRod.castShadow = true;
  armOuter.add(axisRod);
  const northFinial = new THREE.Mesh(new THREE.ConeGeometry(0.011, 0.042, 8), brassMat);
  northFinial.position.y = sphereR * 1.28;
  armOuter.add(northFinial);

  // Inner spinning rings (equatorial, ecliptic band, colure)
  const armInner = new THREE.Group();
  armOuter.add(armInner);

  const eqRing = new THREE.Mesh(new THREE.TorusGeometry(sphereR * 0.86, 0.007, 8, 40), brassMat);
  eqRing.rotation.x = Math.PI * 0.5;
  eqRing.castShadow = true;
  armInner.add(eqRing);

  const ecliptic = new THREE.Mesh(new THREE.CylinderGeometry(sphereR * 0.82, sphereR * 0.82, 0.028, 36, 1, true), brassScaleMat);
  ecliptic.material = brassScaleMat.clone();
  ecliptic.material.side = THREE.DoubleSide;
  ecliptic.rotation.z = 0.41;
  ecliptic.castShadow = true;
  armInner.add(ecliptic);

  const armCore = new THREE.Group();
  armInner.add(armCore);
  const colure = new THREE.Mesh(new THREE.TorusGeometry(sphereR * 0.66, 0.0055, 8, 32), agedBrassMat);
  colure.rotation.y = Math.PI * 0.5;
  armCore.add(colure);
  const colure2 = new THREE.Mesh(new THREE.TorusGeometry(sphereR * 0.66, 0.0055, 8, 32), agedBrassMat);
  colure2.rotation.x = Math.PI * 0.25;
  armCore.add(colure2);
  const centerOrb = new THREE.Mesh(new THREE.SphereGeometry(0.036, 18, 14), brassMat);
  centerOrb.castShadow = true;
  armCore.add(centerOrb);

  let armSpinVel = 0.0;

  interactables.push({
    id: 'armillary',
    label: 'Brass Armillary Sphere',
    detail: 'Engraved with solstice declinations; the rings still turn smoothly on old oiled pins.',
    pos: new THREE.Vector3(-2.65, dH + 0.32, -0.15),
    radius: 1.45,
    audioKind: 'brass',
    onInteract() {
      armSpinVel = Math.min(armSpinVel + 4.8, 8.2);
    },
  });

  // --- Unrolled Parchment Map with Curled Scroll Ends ---
  const mapTex = buildParchmentMapTexture();
  const parchmentMat = new THREE.MeshStandardMaterial({
    map: mapTex, roughness: 0.90, metalness: 0.0, side: THREE.DoubleSide,
  });
  const scrollPaperMat = new THREE.MeshStandardMaterial({
    map: mapTex, color: 0xebdcb8, roughness: 0.92, metalness: 0.0, side: THREE.DoubleSide,
  });
  const mapGroup = new THREE.Group();
  mapGroup.position.set(-2.60, dH + 0.005, 0.58);
  mapGroup.rotation.y = 0.06;
  root.add(mapGroup);

  const flatW = 0.56, flatL = 0.68;
  const mapGeo = new THREE.PlaneGeometry(flatW, flatL, 16, 12);
  const mPos = mapGeo.attributes.position;
  for (let i = 0; i < mPos.count; i++) {
    const x = mPos.getX(i), y = mPos.getY(i);
    // Subtle natural paper curl upward at corners
    const curl = Math.pow(Math.abs(x) / (flatW * 0.5), 2.8) * 0.014 * Math.pow(Math.abs(y) / (flatL * 0.5), 1.6);
    const wave = Math.sin(x * 8 + y * 5) * 0.002;
    mPos.setZ(i, curl + wave);
  }
  mapGeo.computeVertexNormals();
  const mapSheet = new THREE.Mesh(mapGeo, parchmentMat);
  mapSheet.rotation.x = -Math.PI * 0.5;
  mapSheet.receiveShadow = true;
  mapGroup.add(mapSheet);

  // Curled rolled ends at north & south edges
  const scrollGeo = new THREE.CylinderGeometry(0.030, 0.032, flatW + 0.03, 18, 1, true);
  const sNorth = new THREE.Mesh(scrollGeo, scrollPaperMat);
  sNorth.rotation.z = Math.PI * 0.5;
  sNorth.position.set(0, 0.030, -flatL * 0.5 - 0.01);
  sNorth.castShadow = true; sNorth.receiveShadow = true;
  mapGroup.add(sNorth);
  const sSouth = new THREE.Mesh(scrollGeo, scrollPaperMat);
  sSouth.rotation.z = Math.PI * 0.5;
  sSouth.position.set(0, 0.026, flatL * 0.5 + 0.008);
  sSouth.castShadow = true; sSouth.receiveShadow = true;
  mapGroup.add(sSouth);

  // Spare tied parchment scroll beside map
  const spareScroll = new THREE.Group();
  spareScroll.position.set(-2.36, dH + 0.028, 0.42);
  spareScroll.rotation.y = -0.22;
  const spCyl = new THREE.Mesh(new THREE.CylinderGeometry(0.026, 0.028, 0.56, 14), scrollPaperMat);
  spCyl.rotation.x = Math.PI * 0.5;
  spCyl.castShadow = true; spCyl.receiveShadow = true;
  spareScroll.add(spCyl);
  const twineMat = new THREE.MeshStandardMaterial({ color: 0x5c3c24, roughness: 0.92 });
  const band = new THREE.Mesh(new THREE.TorusGeometry(0.028, 0.004, 6, 18), twineMat);
  spareScroll.add(band);
  root.add(spareScroll);

  // Brass map weights & small brass desk bell
  const weightGeo = new THREE.CylinderGeometry(0.028, 0.031, 0.024, 18);
  const wt1 = new THREE.Mesh(weightGeo, brassMat);
  wt1.position.set(-2.82, dH + 0.014, 0.84); wt1.castShadow = true; root.add(wt1);
  const wt2 = new THREE.Mesh(weightGeo, agedBrassMat);
  wt2.position.set(-2.40, dH + 0.014, 0.78); wt2.castShadow = true; root.add(wt2);

  // Turned brass desk bell (matches concept.jpg right between map and armillary!)
  const bellPts = [
    new THREE.Vector2(0.0, 0.0),
    new THREE.Vector2(0.044, 0.0),
    new THREE.Vector2(0.038, 0.014),
    new THREE.Vector2(0.024, 0.038),
    new THREE.Vector2(0.012, 0.068),
    new THREE.Vector2(0.016, 0.078),
    new THREE.Vector2(0.0, 0.088),
  ];
  const deskBell = new THREE.Mesh(new THREE.LatheGeometry(bellPts, 20), brassMat);
  deskBell.position.set(-2.55, dH, 0.14);
  deskBell.castShadow = true;
  root.add(deskBell);

  // --- Leather-Bound Field Journal (foreground of desk, matching concept.jpg!) ---
  const journal = new THREE.Group();
  journal.position.set(-2.44, dH + 0.021, 1.24);
  journal.rotation.y = 0.24;
  const coverGeo = ensureUV1(new THREE.BoxGeometry(0.24, 0.040, 0.31));
  const jCover = new THREE.Mesh(coverGeo, leatherMat);
  jCover.castShadow = true; jCover.receiveShadow = true;
  journal.add(jCover);
  const pagesMat = new THREE.MeshStandardMaterial({ color: 0xe4d6b5, roughness: 0.88 });
  const jPages = new THREE.Mesh(new THREE.BoxGeometry(0.224, 0.030, 0.294), pagesMat);
  jPages.position.x = 0.008;
  journal.add(jPages);
  // Spine ribs
  for (let r = -2; r <= 2; r++) {
    const rib = new THREE.Mesh(new THREE.BoxGeometry(0.022, 0.043, 0.012), agedBrassMat);
    rib.position.set(-0.118, 0, r * 0.056);
    journal.add(rib);
  }
  // Crimson ribbon marker peeking out
  const ribbonMat = new THREE.MeshStandardMaterial({ color: 0x7e2524, roughness: 0.85, side: THREE.DoubleSide });
  const ribbon = new THREE.Mesh(new THREE.PlaneGeometry(0.014, 0.095), ribbonMat);
  ribbon.rotation.x = -Math.PI * 0.5;
  ribbon.position.set(0.03, -0.017, 0.185);
  journal.add(ribbon);
  root.add(journal);

  // --- Glass Inkwell & Feather Quill ---
  const inkGroup = new THREE.Group();
  inkGroup.position.set(-2.90, dH, 0.20);
  const inkGlassMat = new THREE.MeshStandardMaterial({
    color: 0x182226, roughness: 0.08, metalness: 0.22,
    transparent: true, opacity: 0.86, envMapIntensity: 1.4,
  });
  const inkBody = new THREE.Mesh(new THREE.CylinderGeometry(0.024, 0.028, 0.042, 8), inkGlassMat);
  inkBody.position.y = 0.021; inkBody.castShadow = true; inkGroup.add(inkBody);
  const inkNeck = new THREE.Mesh(new THREE.CylinderGeometry(0.015, 0.017, 0.018, 10), agedBrassMat);
  inkNeck.position.y = 0.046; inkGroup.add(inkNeck);
  const quillCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0, 0.04, 0),
    new THREE.Vector3(0.022, 0.12, -0.015),
    new THREE.Vector3(0.058, 0.21, -0.042),
  ]);
  const quillShaft = new THREE.Mesh(new THREE.TubeGeometry(quillCurve, 8, 0.0028, 6, false), pagesMat);
  inkGroup.add(quillShaft);
  // Tapered feathered quill vane with alpha barbs (no raw rectangle!)
  const vaneCanvas = document.createElement('canvas');
  vaneCanvas.width = 64; vaneCanvas.height = 192;
  const vctx = vaneCanvas.getContext('2d');
  vctx.clearRect(0, 0, 64, 192);
  vctx.fillStyle = '#ece3d0';
  vctx.beginPath();
  vctx.moveTo(32, 6);
  vctx.bezierCurveTo(56, 44, 58, 128, 34, 186);
  vctx.bezierCurveTo(10, 128, 10, 46, 32, 6);
  vctx.fill();
  vctx.strokeStyle = 'rgba(130,115,92,0.38)';
  vctx.lineWidth = 1.5;
  for (let by = 24; by < 176; by += 9) {
    vctx.beginPath(); vctx.moveTo(32, by); vctx.lineTo(10, by - 8); vctx.stroke();
    vctx.beginPath(); vctx.moveTo(32, by); vctx.lineTo(54, by - 8); vctx.stroke();
  }
  const vaneTex = makeCanvasTex(vaneCanvas, { isColor: true, wrap: THREE.ClampToEdgeWrapping });
  const vaneMat = new THREE.MeshStandardMaterial({
    map: vaneTex, transparent: true, alphaTest: 0.3, roughness: 0.85, side: THREE.DoubleSide,
  });
  const vane = new THREE.Mesh(new THREE.PlaneGeometry(0.032, 0.125), vaneMat);
  vane.position.set(0.042, 0.165, -0.03);
  vane.rotation.set(-0.22, 0.4, -0.35);
  inkGroup.add(vane);
  root.add(inkGroup);

  // --- Small Brass Compass / Magnifier at far-west corner ---
  const compBase = new THREE.Mesh(new THREE.CylinderGeometry(0.046, 0.048, 0.018, 22), agedBrassMat);
  compBase.position.set(-2.96, dH + 0.009, 1.05);
  compBase.castShadow = true;
  root.add(compBase);
  const compDial = new THREE.Mesh(new THREE.CylinderGeometry(0.038, 0.038, 0.004, 22), pagesMat);
  compDial.position.set(-2.96, dH + 0.019, 1.05);
  root.add(compDial);

  // --- Glazed Ceramic Mug with Faint Rising Warm Steam ---
  const mugGroup = new THREE.Group();
  mugGroup.position.set(-2.30, dH, -0.30);
  const mugMat = new THREE.MeshStandardMaterial({
    color: 0xa4947e, roughness: 0.22, metalness: 0.04, envMapIntensity: 1.1,
  });
  const mugPts = [
    new THREE.Vector2(0.0, 0.0),
    new THREE.Vector2(0.040, 0.0),
    new THREE.Vector2(0.046, 0.026),
    new THREE.Vector2(0.044, 0.095),
    new THREE.Vector2(0.047, 0.108),
    new THREE.Vector2(0.038, 0.108),
    new THREE.Vector2(0.036, 0.020),
    new THREE.Vector2(0.0, 0.020),
  ];
  const mugBody = new THREE.Mesh(new THREE.LatheGeometry(mugPts, 20), mugMat);
  mugBody.castShadow = true; mugBody.receiveShadow = true;
  mugGroup.add(mugBody);
  const mugHandle = new THREE.Mesh(new THREE.TorusGeometry(0.028, 0.0065, 8, 16, Math.PI * 1.25), mugMat);
  mugHandle.position.set(0.042, 0.056, 0);
  mugHandle.rotation.z = -Math.PI * 0.62;
  mugGroup.add(mugHandle);
  const teaSurf = new THREE.Mesh(new THREE.CircleGeometry(0.037, 16), new THREE.MeshStandardMaterial({ color: 0x3b2416, roughness: 0.12 }));
  teaSurf.rotation.x = -Math.PI * 0.5;
  teaSurf.position.y = 0.088;
  mugGroup.add(teaSurf);
  root.add(mugGroup);

  // Soft rising steam sprites above the mug
  const steamWisps = [];
  for (let i = 0; i < 4; i++) {
    const sMat = new THREE.SpriteMaterial({
      map: wispTex, transparent: true, opacity: 0.22, depthWrite: false, color: 0xfff8eb,
    });
    const sp = new THREE.Sprite(sMat);
    sp.position.set(-2.30, dH + 0.13 + i * 0.07, -0.30);
    sp.scale.set(0.09, 0.11, 1);
    root.add(sp);
    steamWisps.push({ sp, mat: sMat, phase: i * 0.25 });
  }

  interactables.push({
    id: 'desk',
    label: "Cartographer's Desk",
    detail: 'A surveyed chart of Solstice Terrace, weighed down with brass beside a leather journal and warm tea.',
    pos: new THREE.Vector3(-2.50, dH + 0.14, 0.65),
    radius: 1.55,
    audioKind: 'paper',
    onInteract() {},
  });

  // =========================================================================
  // 2. RIGHT VIGNETTE — Carved Stone Water Trough & Bronze Spout
  // =========================================================================
  const troughX = 3.05, troughZ = 0.75;
  const trW = 1.24, trL = 2.16, trH = 0.74;
  const wallT = 0.14;
  const troughGroup = new THREE.Group();
  troughGroup.position.set(troughX, 0, troughZ);
  troughGroup.name = 'stone-water-trough';
  root.add(troughGroup);

  // Outer carved walls (4 thick stone slabs + wide beveled projecting lip rim!)
  const plinth = new THREE.Mesh(ensureUV1(new THREE.BoxGeometry(trW - 0.08, 0.10, trL - 0.08)), troughStoneMat);
  plinth.position.y = 0.05;
  plinth.castShadow = true; plinth.receiveShadow = true;
  troughGroup.add(plinth);

  const sideH = trH - 0.18;
  const sideY = 0.10 + sideH * 0.5;
  // West (facing player) & East walls
  for (const sx of [-1, 1]) {
    const wMesh = new THREE.Mesh(ensureUV1(new THREE.BoxGeometry(wallT, sideH, trL - 0.04)), troughStoneMat);
    wMesh.position.set(sx * (trW * 0.5 - wallT * 0.5), sideY, 0);
    wMesh.castShadow = true; wMesh.receiveShadow = true;
    troughGroup.add(wMesh);
    // Projecting beveled rim cap
    const rim = new THREE.Mesh(ensureUV1(new THREE.BoxGeometry(wallT + 0.06, 0.09, trL + 0.06)), troughStoneMat);
    rim.position.set(sx * (trW * 0.5 - wallT * 0.5), trH - 0.045, 0);
    rim.castShadow = true; rim.receiveShadow = true;
    troughGroup.add(rim);
  }
  // North & South end walls
  for (const sz of [-1, 1]) {
    const eMesh = new THREE.Mesh(ensureUV1(new THREE.BoxGeometry(trW - wallT * 2 + 0.02, sideH, wallT)), troughStoneMat);
    eMesh.position.set(0, sideY, sz * (trL * 0.5 - wallT * 0.5));
    eMesh.castShadow = true; eMesh.receiveShadow = true;
    troughGroup.add(eMesh);
    const rimE = new THREE.Mesh(ensureUV1(new THREE.BoxGeometry(trW + 0.04, 0.09, wallT + 0.06)), troughStoneMat);
    rimE.position.set(0, trH - 0.045, sz * (trL * 0.5 - wallT * 0.5));
    rimE.castShadow = true; rimE.receiveShadow = true;
    troughGroup.add(rimE);
  }

  // Dark damp mossy interior basin lining & floor
  const innerW = trW - wallT * 2;
  const innerL = trL - wallT * 2;
  const basinFloor = new THREE.Mesh(ensureUV1(new THREE.BoxGeometry(innerW + 0.02, 0.14, innerL + 0.02)), troughWetMat);
  basinFloor.position.y = 0.14;
  basinFloor.receiveShadow = true;
  troughGroup.add(basinFloor);
  for (const sx of [-1, 1]) {
    const liner = new THREE.Mesh(ensureUV1(new THREE.PlaneGeometry(innerL, 0.56)), troughWetMat);
    liner.position.set(sx * (innerW * 0.5 - 0.004), 0.45, 0);
    liner.rotation.y = sx > 0 ? -Math.PI * 0.5 : Math.PI * 0.5;
    troughGroup.add(liner);
  }

  // Rippling dark reflective water surface (animated normal scroll + subtle vertex wave)
  const waterY = 0.60;
  const waterNormTex = buildWaterNormalMap();
  const waterGeo = new THREE.PlaneGeometry(innerW - 0.01, innerL - 0.01, 24, 34);
  const waterBasePos = new Float32Array(waterGeo.attributes.position.array);
  const waterMat = new THREE.MeshStandardMaterial({
    color: 0x162624,
    roughness: 0.06,
    metalness: 0.24,
    normalMap: waterNormTex,
    normalScale: new THREE.Vector2(0.32, 0.32),
    transparent: true,
    opacity: 0.90,
    envMapIntensity: 1.5,
  });
  const waterMesh = new THREE.Mesh(waterGeo, waterMat);
  waterMesh.rotation.x = -Math.PI * 0.5;
  waterMesh.position.y = waterY;
  waterMesh.receiveShadow = true;
  troughGroup.add(waterMesh);

  // Bronze wall spout mounted into east stone wall (X = 4.18) pouring into basin
  const spoutGroup = new THREE.Group();
  spoutGroup.position.set(4.18 - troughX, 0.98, 0.0);
  troughGroup.add(spoutGroup);

  const flange = new THREE.Mesh(new THREE.CylinderGeometry(0.085, 0.095, 0.032, 16), bronzeMat);
  flange.rotation.z = Math.PI * 0.5;
  flange.position.x = -0.01;
  flange.castShadow = true;
  spoutGroup.add(flange);

  const pipeCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0.0, 0.0, 0.0),
    new THREE.Vector3(-0.34, 0.0, 0.0),
    new THREE.Vector3(-0.62, -0.01, 0.0),
    new THREE.Vector3(-0.74, -0.05, 0.0),
    new THREE.Vector3(-0.78, -0.10, 0.0),
  ]);
  const pipeMesh = new THREE.Mesh(new THREE.TubeGeometry(pipeCurve, 18, 0.022, 12, false), bronzeMat);
  pipeMesh.castShadow = true;
  spoutGroup.add(pipeMesh);

  // Small decorative stopcock wheel above the pipe
  const valveStem = new THREE.Mesh(new THREE.CylinderGeometry(0.009, 0.009, 0.065, 8), agedBrassMat);
  valveStem.position.set(-0.26, 0.045, 0);
  spoutGroup.add(valveStem);
  const valveWheel = new THREE.Mesh(new THREE.TorusGeometry(0.042, 0.006, 8, 16), agedBrassMat);
  valveWheel.rotation.x = Math.PI * 0.5;
  valveWheel.position.set(-0.26, 0.075, 0);
  spoutGroup.add(valveWheel);

  // Animated shimmering parabolic pouring stream!
  const impactLocalX = 0.24; // world X = 3.29
  const streamCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(4.18 - troughX - 0.78, 0.88, 0),
    new THREE.Vector3(impactLocalX + 0.09, 0.81, 0),
    new THREE.Vector3(impactLocalX + 0.03, 0.71, 0),
    new THREE.Vector3(impactLocalX, waterY - 0.01, 0),
  ]);
  const streamMat = new THREE.MeshStandardMaterial({
    color: 0xe6f6fa,
    emissive: 0x4b7078,
    emissiveIntensity: 0.34,
    roughness: 0.06,
    metalness: 0.16,
    transparent: true,
    opacity: 0.78,
    normalMap: cloneTex(waterNormTex, 1.5, 4.0, false),
    normalScale: new THREE.Vector2(0.55, 0.55),
    envMapIntensity: 1.4,
  });
  const streamOuter = new THREE.Mesh(new THREE.TubeGeometry(streamCurve, 18, 0.014, 10, false), streamMat);
  troughGroup.add(streamOuter);
  const streamCoreMat = new THREE.MeshBasicMaterial({
    color: 0xf4fbfd, transparent: true, opacity: 0.55,
  });
  const streamCore = new THREE.Mesh(new THREE.TubeGeometry(streamCurve, 14, 0.006, 8, false), streamCoreMat);
  troughGroup.add(streamCore);

  // Expanding splash ripple rings on the water surface
  const splashRings = [];
  for (let i = 0; i < 3; i++) {
    const rMat = new THREE.MeshBasicMaterial({
      color: 0xdff2f5, transparent: true, opacity: 0.36, side: THREE.DoubleSide, depthWrite: false,
    });
    const ring = new THREE.Mesh(new THREE.RingGeometry(0.035, 0.052, 24), rMat);
    ring.rotation.x = -Math.PI * 0.5;
    ring.position.set(impactLocalX, waterY + 0.005, 0);
    troughGroup.add(ring);
    splashRings.push({ ring, mat: rMat, phase: i / 3 });
  }

  // Soft translucent splash spray mist droplets bursting at stream impact (zero opaque hailstones!)
  const dropCount = 12;
  const dropGeo = new THREE.SphereGeometry(0.0052, 5, 4);
  const dropMat = new THREE.MeshBasicMaterial({
    color: 0xdcf0f4, transparent: true, opacity: 0.34, depthWrite: false,
  });
  const drops = [];
  for (let i = 0; i < dropCount; i++) {
    const dm = new THREE.Mesh(dropGeo, dropMat);
    dm.castShadow = false;
    dm.position.set(impactLocalX, waterY + 0.02, 0);
    troughGroup.add(dm);
    drops.push({
      mesh: dm,
      phase: i / dropCount,
      ang: (rng() * Math.PI * 2),
      spd: 0.13 + rng() * 0.16,
      hgt: 0.065 + rng() * 0.075,
    });
  }

  let troughSplashBoost = 0.0;

  colliders.push({
    minX: troughX - trW * 0.5 - 0.05,
    maxX: troughX + trW * 0.5 + 0.05,
    minZ: troughZ - trL * 0.5 - 0.05,
    maxZ: troughZ + trL * 0.5 + 0.05,
  });

  interactables.push({
    id: 'trough',
    label: 'Stone Water Trough',
    detail: 'Cool rain-fed spring water pours continuously from the bronze spout over moss-darkened limestone.',
    pos: new THREE.Vector3(troughX - 0.25, 0.80, troughZ),
    radius: 1.75,
    audioKind: 'water',
    onInteract() {
      troughSplashBoost = 1.0;
    },
  });

  // =========================================================================
  // 3. Hammered Copper Watering Can (X = 2.05, Z = -0.75)
  // =========================================================================
  const canGroup = new THREE.Group();
  canGroup.position.set(2.05, 0.0, -0.75);
  canGroup.rotation.y = -0.72;
  canGroup.name = 'copper-watering-can';
  root.add(canGroup);

  const canPts = [
    new THREE.Vector2(0.0, 0.0),
    new THREE.Vector2(0.135, 0.0),
    new THREE.Vector2(0.138, 0.015),
    new THREE.Vector2(0.122, 0.22),
    new THREE.Vector2(0.128, 0.236),
    new THREE.Vector2(0.118, 0.242),
    new THREE.Vector2(0.095, 0.242),
    new THREE.Vector2(0.095, 0.225),
  ];
  const canBody = new THREE.Mesh(new THREE.LatheGeometry(canPts, 24), copperMat);
  canBody.castShadow = true; canBody.receiveShadow = true;
  canGroup.add(canBody);

  // Rolled brass rim ring & rear strap band
  const canCollar = new THREE.Mesh(new THREE.TorusGeometry(0.123, 0.008, 8, 24), agedBrassMat);
  canCollar.rotation.x = Math.PI * 0.5; canCollar.position.y = 0.234;
  canGroup.add(canCollar);

  // Long graceful spout + brass rose head
  const canSpoutCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0.115, 0.065, 0),
    new THREE.Vector3(0.24, 0.145, 0),
    new THREE.Vector3(0.36, 0.265, 0),
    new THREE.Vector3(0.42, 0.325, 0),
  ]);
  const canSpout = new THREE.Mesh(new THREE.TubeGeometry(canSpoutCurve, 14, 0.019, 10, false), copperMat);
  canSpout.castShadow = true;
  canGroup.add(canSpout);
  const rose = new THREE.Mesh(new THREE.CylinderGeometry(0.044, 0.020, 0.042, 16), brassMat);
  rose.position.set(0.438, 0.34, 0);
  rose.rotation.z = -0.82;
  rose.castShadow = true;
  canGroup.add(rose);

  // Overhead carry arch & curved rear pour handle
  const carryCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(-0.11, 0.235, 0),
    new THREE.Vector3(-0.08, 0.415, 0),
    new THREE.Vector3(0.04, 0.43, 0),
    new THREE.Vector3(0.15, 0.30, 0),
  ]);
  const carryHandle = new THREE.Mesh(new THREE.TubeGeometry(carryCurve, 14, 0.009, 8, false), copperMat);
  carryHandle.castShadow = true;
  canGroup.add(carryHandle);

  const rearCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(-0.118, 0.205, 0),
    new THREE.Vector3(-0.225, 0.175, 0),
    new THREE.Vector3(-0.232, 0.085, 0),
    new THREE.Vector3(-0.128, 0.048, 0),
  ]);
  const rearHandle = new THREE.Mesh(new THREE.TubeGeometry(rearCurve, 12, 0.0095, 8, false), copperMat);
  rearHandle.castShadow = true;
  canGroup.add(rearHandle);

  interactables.push({
    id: 'watering_can',
    label: 'Hammered Copper Watering Can',
    detail: 'Still heavy with cool water and beaded with mist from the morning pour.',
    pos: new THREE.Vector3(2.05, 0.34, -0.75),
    radius: 1.25,
    audioKind: 'copper',
    onInteract() {},
  });

  // =========================================================================
  // 4. Stacked Wooden Botanical Crates (X = 3.15, Z = -2.55)
  // =========================================================================
  function buildSlattedCrate(w, h, d) {
    const cg = new THREE.Group();
    const postGeo = ensureUV1(new THREE.BoxGeometry(0.045, h, 0.045));
    for (const sx of [-1, 1]) {
      for (const sz of [-1, 1]) {
        const p = new THREE.Mesh(postGeo, crateWoodMat);
        p.position.set(sx * (w * 0.5 - 0.025), h * 0.5, sz * (d * 0.5 - 0.025));
        p.castShadow = true; p.receiveShadow = true;
        cg.add(p);
      }
    }
    // Bottom planks
    const bot = new THREE.Mesh(ensureUV1(new THREE.BoxGeometry(w - 0.02, 0.022, d - 0.02)), crateWoodMat);
    bot.position.y = 0.015; bot.receiveShadow = true;
    cg.add(bot);
    // Horizontal side slats with airy gaps so golden light filters through
    const slats = 3;
    const slatH = (h - 0.09) / slats;
    const slatGeoZ = ensureUV1(new THREE.BoxGeometry(w, slatH, 0.022));
    const slatGeoX = ensureUV1(new THREE.BoxGeometry(0.022, slatH, d));
    for (let i = 0; i < slats; i++) {
      const sy = 0.055 + slatH * 0.5 + i * (slatH + 0.026);
      for (const sz of [-1, 1]) {
        const s = new THREE.Mesh(slatGeoZ, crateWoodMat);
        s.position.set(0, sy, sz * (d * 0.5 - 0.011));
        s.castShadow = true; s.receiveShadow = true;
        cg.add(s);
      }
      for (const sx of [-1, 1]) {
        const s = new THREE.Mesh(slatGeoX, crateWoodMat);
        s.position.set(sx * (w * 0.5 - 0.011), sy, 0);
        s.castShadow = true; s.receiveShadow = true;
        cg.add(s);
      }
    }
    return cg;
  }

  const crateGroup = new THREE.Group();
  crateGroup.position.set(3.15, 0.0, -2.55);
  crateGroup.name = 'botanical-crates';
  root.add(crateGroup);

  const botCrate = buildSlattedCrate(0.86, 0.44, 0.68);
  botCrate.rotation.y = 0.06;
  crateGroup.add(botCrate);

  const topCrate = buildSlattedCrate(0.76, 0.36, 0.56);
  topCrate.position.set(-0.02, 0.44, -0.02);
  topCrate.rotation.y = -0.22;
  crateGroup.add(topCrate);

  // Fitted top deck planks on upper crate so seedling pots rest squarely with zero float
  for (let p = -1; p <= 1; p++) {
    const lid = new THREE.Mesh(ensureUV1(new THREE.BoxGeometry(0.76, 0.022, 0.165)), crateWoodMat);
    lid.position.set(0, 0.352, p * 0.185);
    lid.castShadow = true; lid.receiveShadow = true;
    topCrate.add(lid);
  }

  // Small terracotta seedling pots resting on the upper crate top deck (matching concept.jpg!)
  const cratePot1 = buildTerracottaPot(0.11, 0.17, terracottaPotMat, soilMat, false);
  cratePot1.position.set(-0.18, 0.363, 0.02);
  const cp1Fern = buildSwordFernCrown(11, 0.56, fernMat, rng);
  cp1Fern.position.y = cratePot1.userData.soilTopY;
  cratePot1.add(cp1Fern);
  topCrate.add(cratePot1);
  animatedFronds.push({ obj: cp1Fern, phase: 0.4 });

  const cratePot2 = buildTerracottaPot(0.095, 0.14, terracottaPotMat, soilMat, false);
  cratePot2.position.set(0.15, 0.363, -0.04);
  const cp2Plant = buildBroadLeafPlant(6, 0.52, broadLeafMat, plantStemMat, rng);
  cp2Plant.position.y = cratePot2.userData.soilTopY;
  cratePot2.add(cp2Plant);
  topCrate.add(cratePot2);

  colliders.push({
    minX: 3.15 - 0.50,
    maxX: 3.15 + 0.50,
    minZ: -2.55 - 0.44,
    maxZ: -2.55 + 0.44,
  });

  // =========================================================================
  // 5. Lush Potted Emerald Sword Ferns & Tropical Conservatory Plants
  // =========================================================================
  const potPlacements = [
    // Foreground right lush fern framing lower-right like concept.jpg
    { x: 3.30, z: 2.40, r: 0.30, h: 0.46, type: 'fern', count: 24, scale: 1.16, collide: true },
    // Foreground right low trailing ivy pot tucked by trough corner
    { x: 2.52, z: 2.44, r: 0.17, h: 0.25, type: 'ivy_pot', count: 16, scale: 0.68, collide: false },
    // Back-right grand sword fern pot behind watering can
    { x: 2.45, z: -2.10, r: 0.28, h: 0.44, type: 'fern', count: 22, scale: 1.10, collide: true },
    // Companion small terracotta pot beside back-right fern
    { x: 1.98, z: -1.78, r: 0.14, h: 0.22, type: 'fern', count: 12, scale: 0.58, collide: false },
    // Back-left tall broadleaf plant (matches concept.jpg next to north-left window!)
    { x: -2.00, z: -3.40, r: 0.25, h: 0.42, type: 'broad', count: 11, scale: 1.38, collide: true },
    // Mid-left sword fern near west window
    { x: -3.20, z: -2.20, r: 0.24, h: 0.38, type: 'fern', count: 18, scale: 0.96, collide: true },
    // Small north-east corner pot tucked beside crates
    { x: 2.28, z: -3.65, r: 0.20, h: 0.31, type: 'fern', count: 14, scale: 0.80, collide: false },
  ];

  // Shared ivy leaf geometry for instanced trailing pots + climbing vines
  const ivyCardGeo = new THREE.PlaneGeometry(0.115, 0.115);
  const ivyLeafMatrices = [];
  const ivyLeafColors = [];
  const ivyTmp = new THREE.Object3D();
  const cTmp = new THREE.Color();

  function addIvyLeafCluster(center, dirBias, spread, count) {
    for (let i = 0; i < count; i++) {
      const rx = (rng() - 0.5) * spread;
      const ry = (rng() - 0.5) * spread * 0.85;
      const rz = (rng() - 0.5) * spread;
      ivyTmp.position.set(center.x + rx, center.y + ry, center.z + rz);
      ivyTmp.lookAt(
        ivyTmp.position.x + dirBias.x + (rng() - 0.5) * 1.1,
        ivyTmp.position.y + dirBias.y + (rng() - 0.5) * 0.8,
        ivyTmp.position.z + dirBias.z + (rng() - 0.5) * 1.1
      );
      ivyTmp.rotateZ((rng() - 0.5) * 1.4);
      const s = 0.65 + rng() * 0.82;
      ivyTmp.scale.set(s, s, s);
      ivyTmp.updateMatrix();
      ivyLeafMatrices.push(ivyTmp.matrix.clone());
      const shade = 0.62 + rng() * 0.45;
      cTmp.setRGB(shade * 0.92, shade * 1.06, shade * 0.86);
      ivyLeafColors.push(cTmp.clone());
    }
  }

  for (const p of potPlacements) {
    const pg = buildTerracottaPot(p.r, p.h, terracottaPotMat, soilMat, true);
    pg.position.set(p.x, 0, p.z);
    pg.rotation.y = rng() * Math.PI * 2;
    root.add(pg);

    if (p.type === 'fern') {
      const crown = buildSwordFernCrown(p.count, p.scale, fernMat, rng);
      crown.position.y = pg.userData.soilTopY;
      pg.add(crown);
      animatedFronds.push({ obj: crown, phase: rng() * Math.PI * 2 });
    } else if (p.type === 'broad') {
      const plant = buildBroadLeafPlant(p.count, p.scale, broadLeafMat, plantStemMat, rng);
      plant.position.y = pg.userData.soilTopY;
      pg.add(plant);
      animatedFronds.push({ obj: plant, phase: rng() * Math.PI * 2 });
    } else if (p.type === 'ivy_pot') {
      // Overflowing mound & draping trails of ivy in world space
      const topW = new THREE.Vector3(p.x, pg.userData.soilTopY + 0.05, p.z);
      addIvyLeafCluster(topW, new THREE.Vector3(0, 1, 0), 0.34, 42);
      for (let t = 0; t < 4; t++) {
        const ang = (t / 4) * Math.PI * 2 + 0.4;
        const dropPts = [
          new THREE.Vector3(p.x + Math.cos(ang) * 0.08, pg.userData.soilTopY, p.z + Math.sin(ang) * 0.08),
          new THREE.Vector3(p.x + Math.cos(ang) * (p.r + 0.07), p.h * 0.72, p.z + Math.sin(ang) * (p.r + 0.07)),
          new THREE.Vector3(p.x + Math.cos(ang) * (p.r + 0.14), 0.04, p.z + Math.sin(ang) * (p.r + 0.14)),
        ];
        const dc = new THREE.CatmullRomCurve3(dropPts);
        root.add(new THREE.Mesh(new THREE.TubeGeometry(dc, 8, 0.004, 5, false), vineStemMat));
        for (let k = 0; k < 6; k++) {
          addIvyLeafCluster(dc.getPoint(k / 5), new THREE.Vector3(Math.cos(ang), 0.3, Math.sin(ang)), 0.10, 4);
        }
      }
    }

    if (p.collide) {
      colliders.push({
        minX: p.x - p.r - 0.08,
        maxX: p.x + p.r + 0.08,
        minZ: p.z - p.r - 0.08,
        maxZ: p.z + p.r + 0.08,
      });
    }
  }

  // =========================================================================
  // 6. Climbing Ivy Vines framing Sealed Terrace Doors (Z=-4.38) & Arches
  // =========================================================================
  const vineDefs = [
    // Left jamb climbing up and curving gently over the terrace door arch
    {
      pts: [
        [-1.34, 0.05, -4.34], [-1.36, 1.05, -4.36], [-1.29, 2.08, -4.37],
        [-1.24, 2.95, -4.36], [-0.92, 3.36, -4.36], [-0.36, 3.55, -4.37], [0.18, 3.58, -4.36],
      ],
      dir: [0.3, 0.15, 1.0],
      leavesPerStep: 8,
    },
    // Right jamb rising cleanly and draping back toward arch peak
    {
      pts: [
        [1.34, 0.05, -4.34], [1.38, 0.92, -4.36], [1.31, 1.98, -4.37],
        [1.26, 2.88, -4.36], [0.96, 3.34, -4.36], [0.46, 3.52, -4.36],
      ],
      dir: [-0.3, 0.15, 1.0],
      leavesPerStep: 8,
    },
    // North-west corner cast-iron pilaster rising onto overhead vault arch
    {
      pts: [
        [-4.00, 0.40, -4.28], [-3.98, 1.75, -4.26], [-3.96, 3.10, -4.22],
        [-3.72, 3.92, -3.95], [-3.05, 4.46, -3.35], [-2.22, 4.82, -2.60],
      ],
      dir: [0.7, -0.1, 0.7],
      leavesPerStep: 7,
    },
    // North-east corner cast-iron pilaster & overhanging ceiling glass vine
    {
      pts: [
        [4.02, 0.65, -4.28], [4.00, 1.92, -4.26], [3.95, 3.25, -4.22],
        [3.68, 3.98, -3.90], [2.95, 4.52, -3.22], [2.15, 4.86, -2.42],
      ],
      dir: [-0.7, -0.1, 0.7],
      leavesPerStep: 8,
    },
    // West arch framing window mid-room
    {
      pts: [
        [-4.04, 1.45, -0.18], [-4.02, 2.55, -0.12], [-3.95, 3.58, -0.08],
        [-3.52, 4.18, -0.05], [-2.86, 4.62, -0.04],
      ],
      dir: [1.0, -0.15, 0.1],
      leavesPerStep: 6,
    },
    // East arch framing window above trough
    {
      pts: [
        [4.04, 1.38, -0.12], [4.01, 2.48, -0.15], [3.94, 3.56, -0.10],
        [3.48, 4.20, -0.06], [2.80, 4.65, -0.05],
      ],
      dir: [-1.0, -0.15, 0.1],
      leavesPerStep: 6,
    },
    // Trailing ceiling swag along north-west glass bay (like concept.jpg top-left!)
    {
      pts: [
        [-3.88, 3.92, -3.45], [-3.55, 4.22, -2.62], [-3.18, 4.48, -1.85], [-2.75, 4.68, -1.10],
      ],
      dir: [0.5, -0.8, 0.2],
      leavesPerStep: 6,
    },
  ];

  for (const vd of vineDefs) {
    const vPts = vd.pts.map(([x, y, z]) => new THREE.Vector3(x, y, z));
    const vCurve = new THREE.CatmullRomCurve3(vPts);
    const stem = new THREE.Mesh(new THREE.TubeGeometry(vCurve, 22, 0.011, 6, false), vineStemMat);
    root.add(stem);

    const dirVec = new THREE.Vector3(vd.dir[0], vd.dir[1], vd.dir[2]).normalize();
    const samples = 24;
    for (let s = 0; s <= samples; s++) {
      const pt = vCurve.getPoint(s / samples);
      addIvyLeafCluster(pt, dirVec, 0.24, vd.leavesPerStep);
    }
  }

  // Build single batched InstancedMesh for ALL ivy leaves (1 draw call!)
  const ivyInst = new THREE.InstancedMesh(ivyCardGeo, ivyLeafMat, ivyLeafMatrices.length);
  for (let i = 0; i < ivyLeafMatrices.length; i++) {
    ivyInst.setMatrixAt(i, ivyLeafMatrices[i]);
    ivyInst.setColorAt(i, ivyLeafColors[i]);
  }
  ivyInst.instanceMatrix.needsUpdate = true;
  if (ivyInst.instanceColor) ivyInst.instanceColor.needsUpdate = true;
  ivyInst.castShadow = false;
  ivyInst.receiveShadow = true;
  root.add(ivyInst);

  // =========================================================================
  // Update Loop for Live Props & Foliage
  // =========================================================================
  const waterPosAttr = waterGeo.attributes.position;

  function update(dt, t) {
    const cDt = Math.min(dt, 0.1);

    // 1. Armillary sphere gentle drift + smooth damped interact spin
    armSpinVel *= Math.exp(-cDt * 0.95);
    const baseRate = 0.14;
    armInner.rotation.y += (baseRate + armSpinVel) * cDt;
    armOuter.rotation.y += (baseRate * 0.28 + armSpinVel * 0.35) * cDt;
    armCore.rotation.x += (baseRate * 0.55 + armSpinVel * 0.62) * cDt;

    // 2. Gentle warm ceramic mug steam rising & fading
    for (const w of steamWisps) {
      const cyc = (t * 0.34 + w.phase) % 1.0;
      w.sp.position.y = dH + 0.11 + cyc * 0.28;
      w.sp.position.x = -2.30 + Math.sin(t * 1.4 + w.phase * 12) * 0.022 * cyc;
      w.sp.position.z = -0.30 + Math.cos(t * 1.1 + w.phase * 9) * 0.018 * cyc;
      const sc = lerp(0.065, 0.18, cyc);
      w.sp.scale.set(sc, sc * 1.25, 1);
      w.mat.opacity = Math.sin(cyc * Math.PI) * 0.19;
    }

    // 3. Water trough rippling surface, scrolling stream, splash rings & droplets
    troughSplashBoost = Math.max(0, troughSplashBoost - cDt * 0.85);
    waterNormTex.offset.x = (t * 0.05) % 1;
    waterNormTex.offset.y = (t * 0.085) % 1;
    if (streamMat.normalMap) {
      streamMat.normalMap.offset.y = -(t * 2.1) % 1;
    }
    const waveAmp = 0.0045 + troughSplashBoost * 0.010;
    for (let i = 0; i < waterPosAttr.count; i++) {
      const px = waterBasePos[i * 3];
      const py = waterBasePos[i * 3 + 1];
      const dist = Math.hypot(px - impactLocalX, py);
      const ripple = Math.sin(dist * 18.0 - t * 6.8) * Math.exp(-dist * 1.8) * waveAmp;
      waterPosAttr.setZ(i, ripple);
    }
    waterPosAttr.needsUpdate = true;
    waterGeo.computeVertexNormals();

    for (const sr of splashRings) {
      const cyc = (t * 1.15 + sr.phase) % 1.0;
      const scale = 0.65 + cyc * (4.6 + troughSplashBoost * 2.5);
      sr.ring.scale.set(scale, scale, 1);
      sr.mat.opacity = (1.0 - cyc) * (0.34 + troughSplashBoost * 0.25);
    }

    for (const dp of drops) {
      const cyc = (t * 1.9 + dp.phase) % 1.0;
      const r = cyc * dp.spd * (1.0 + troughSplashBoost * 0.8);
      const arcY = 4.0 * cyc * (1.0 - cyc) * dp.hgt * (1.0 + troughSplashBoost * 0.9);
      dp.mesh.position.set(impactLocalX + Math.cos(dp.ang) * r, waterY + 0.01 + arcY, Math.sin(dp.ang) * r);
    }

    // 4. Subtle sunlit glasshouse breeze on ferns & potted plants
    for (const af of animatedFronds) {
      af.obj.rotation.z = Math.sin(t * 0.85 + af.phase) * 0.014;
      af.obj.rotation.x = Math.cos(t * 0.62 + af.phase * 1.3) * 0.009;
    }
  }

  return { colliders, interactables, update };
}

// ---------------------------------------------------------------------------
// Export 2: buildExplorer(textures)
// Realistic ~1.72m explorer facing -Z (matches concept.jpg!)
// Left (-X): brown leather cross-body satchel. Right (+X): warm brass pocket lantern.
// ---------------------------------------------------------------------------
export function buildExplorer(textures = {}) {
  const group = new THREE.Group();
  group.name = 'solstice-explorer';

  const weaveBump = buildCanvasWeaveBump();
  const coatColorTex = buildCoatColorMap();
  const hairStrandTex = buildHairStrandMap();
  const coatMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    map: coatColorTex, // weathered olive waxed-canvas with tailored panel folds & seam AO
    roughness: 0.86,
    metalness: 0.02,
    bumpMap: weaveBump,
    bumpScale: 0.008,
  });
  const coatDarkMat = new THREE.MeshStandardMaterial({
    color: 0x2c3024,
    roughness: 0.88,
    metalness: 0.02,
    bumpMap: weaveBump,
    bumpScale: 0.006,
  });
  const trouserMat = new THREE.MeshStandardMaterial({
    color: 0x39332b, // dark olive-umber field trousers
    roughness: 0.88,
    metalness: 0.02,
    bumpMap: weaveBump,
    bumpScale: 0.004,
  });
  const bootMat = makePBR(textures.leather, {
    repeatX: 1, repeatY: 1, color: 0x3d2a1d, roughness: 0.56, metalness: 0.04, normalScale: 0.9,
  });
  const satchelMat = makePBR(textures.leather, {
    repeatX: 1, repeatY: 1, color: 0x5c3721, roughness: 0.52, metalness: 0.04, normalScale: 1.0,
  });
  const brassMat = new THREE.MeshStandardMaterial({
    color: 0xc99f49, roughness: 0.25, metalness: 0.92,
  });
  const skinMat = new THREE.MeshStandardMaterial({
    color: 0xc59777, roughness: 0.78, metalness: 0.0,
  });
  const hairMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    map: hairStrandTex,
    bumpMap: hairStrandTex,
    bumpScale: 0.007,
    roughness: 0.86,
    metalness: 0.02,
  });

  // Hip root (allows natural stride bob + subtle pelvic twist)
  const hipPivot = new THREE.Group();
  hipPivot.position.y = 0.89;
  group.add(hipPivot);

  // --- Articulated Legs & Worn Leather Lace-Up Boots ---
  function buildLeg(side) {
    const legHip = new THREE.Group();
    legHip.position.set(side * 0.105, 0.0, 0.0);

    // Upper thigh
    const thigh = new THREE.Mesh(new THREE.CylinderGeometry(0.088, 0.072, 0.43, 14), trouserMat);
    thigh.position.y = -0.21;
    thigh.scale.set(0.95, 1.0, 1.04);
    thigh.castShadow = true; thigh.receiveShadow = true;
    legHip.add(thigh);

    // Knee pivot
    const knee = new THREE.Group();
    knee.position.y = -0.43;
    legHip.add(knee);
    const kneeCap = new THREE.Mesh(new THREE.SphereGeometry(0.072, 12, 10), trouserMat);
    kneeCap.scale.set(0.95, 0.9, 1.0);
    knee.add(kneeCap);

    // Lower shin
    const shin = new THREE.Mesh(new THREE.CylinderGeometry(0.070, 0.056, 0.30, 14), trouserMat);
    shin.position.y = -0.15;
    shin.castShadow = true; shin.receiveShadow = true;
    knee.add(shin);

    // Worn leather ankle boot (resting flush at Y = 0.0 -> local knee Y = -0.46)
    const bootShaft = new THREE.Mesh(new THREE.CylinderGeometry(0.060, 0.056, 0.145, 14), bootMat);
    bootShaft.position.y = -0.34;
    bootShaft.castShadow = true; bootShaft.receiveShadow = true;
    knee.add(bootShaft);

    const sole = new THREE.Mesh(new THREE.BoxGeometry(0.105, 0.030, 0.255), new THREE.MeshStandardMaterial({ color: 0x201812, roughness: 0.92 }));
    sole.position.set(0, -0.445, -0.045);
    sole.castShadow = true;
    knee.add(sole);

    const vamp = new THREE.Mesh(new THREE.SphereGeometry(0.054, 14, 10), bootMat);
    vamp.scale.set(0.96, 0.72, 1.75);
    vamp.position.set(0, -0.405, -0.075);
    vamp.castShadow = true;
    knee.add(vamp);

    const heel = new THREE.Mesh(new THREE.BoxGeometry(0.095, 0.065, 0.095), bootMat);
    heel.position.set(0, -0.405, 0.025);
    heel.castShadow = true;
    knee.add(heel);

    hipPivot.add(legHip);
    return { legHip, knee };
  }

  const leftLeg = buildLeg(-1);
  const rightLeg = buildLeg(1);

  // --- Mid-thigh Field Coat Skirt with authentic Center Back Vent! ---
  const skirtPivot = new THREE.Group();
  skirtPivot.position.y = 0.03;
  hipPivot.add(skirtPivot);

  const skirtPts = [
    new THREE.Vector2(0.245, -0.31),
    new THREE.Vector2(0.232, -0.18),
    new THREE.Vector2(0.205, -0.05),
    new THREE.Vector2(0.195, 0.06),
  ];
  const skirtGeo = new THREE.LatheGeometry(skirtPts, 20);
  skirtGeo.scale(1.06, 1.0, 0.78);
  const skirt = new THREE.Mesh(skirtGeo, coatMat);
  skirt.castShadow = true; skirt.receiveShadow = true;
  skirtPivot.add(skirt);

  // Dark vertical center back vent pleat matching concept.jpg
  const vent = new THREE.Mesh(new THREE.BoxGeometry(0.014, 0.25, 0.018), coatDarkMat);
  vent.position.set(0, -0.17, 0.168);
  skirtPivot.add(vent);

  // --- Torso / Tailored Waxed-Canvas Field Coat ---
  const spinePivot = new THREE.Group();
  spinePivot.position.y = 0.06;
  hipPivot.add(spinePivot);

  const torsoPts = [
    new THREE.Vector2(0.182, -0.02),
    new THREE.Vector2(0.176, 0.09),  // waist
    new THREE.Vector2(0.198, 0.24),  // lower ribcage
    new THREE.Vector2(0.228, 0.39),  // broad chest/lats
    new THREE.Vector2(0.214, 0.47),  // shoulders slope
    new THREE.Vector2(0.088, 0.50),  // collar opening
  ];
  const torsoGeo = new THREE.LatheGeometry(torsoPts, 22);
  torsoGeo.scale(1.04, 1.0, 0.68);
  const torso = new THREE.Mesh(torsoGeo, coatMat);
  torso.castShadow = true; torso.receiveShadow = true;
  spinePivot.add(torso);

  // Structured stand/turn-down coat collar
  const collar = new THREE.Mesh(new THREE.CylinderGeometry(0.088, 0.104, 0.062, 18, 1, true), coatDarkMat);
  collar.material = coatDarkMat.clone();
  collar.material.side = THREE.DoubleSide;
  collar.position.set(0, 0.505, 0.008);
  collar.castShadow = true;
  spinePivot.add(collar);

  // Flat tailored waxed-canvas waist belt band (replaces round inner-tube torus!)
  const belt = new THREE.Mesh(new THREE.CylinderGeometry(0.186, 0.192, 0.042, 24), coatDarkMat);
  belt.scale.set(1.04, 1.0, 0.70);
  belt.position.y = 0.075;
  belt.castShadow = true;
  spinePivot.add(belt);

  // Front waist belt brass buckle (-Z) & rear waist button tabs (+Z)
  const fBuckle = new THREE.Mesh(new THREE.BoxGeometry(0.048, 0.042, 0.016), brassMat);
  fBuckle.position.set(0, 0.075, -0.135);
  spinePivot.add(fBuckle);
  for (const sx of [-1, 1]) {
    const tab = new THREE.Mesh(new THREE.BoxGeometry(0.055, 0.032, 0.014), coatDarkMat);
    tab.position.set(sx * 0.11, 0.075, 0.134);
    spinePivot.add(tab);
    const btn = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.008, 0.008, 10), brassMat);
    btn.rotation.x = Math.PI * 0.5;
    btn.position.set(sx * 0.125, 0.075, 0.143);
    spinePivot.add(btn);
  }

  // --- Articulated Arms & Hands (tailored raglan shoulder seam, zero blocky pauldrons) ---
  function buildArm(side) {
    const shoulder = new THREE.Group();
    shoulder.position.set(side * 0.205, 0.408, 0.0);

    const cap = new THREE.Mesh(new THREE.SphereGeometry(0.060, 14, 12), coatMat);
    cap.scale.set(0.86, 0.84, 0.82);
    cap.castShadow = true;
    shoulder.add(cap);

    const upper = new THREE.Mesh(new THREE.CylinderGeometry(0.056, 0.047, 0.28, 12), coatMat);
    upper.position.y = -0.14;
    upper.castShadow = true; upper.receiveShadow = true;
    shoulder.add(upper);

    const elbow = new THREE.Group();
    elbow.position.y = -0.28;
    elbow.rotation.x = -0.22; // relaxed slight bend forward (-Z)
    shoulder.add(elbow);

    const fore = new THREE.Mesh(new THREE.CylinderGeometry(0.046, 0.039, 0.26, 12), coatMat);
    fore.position.y = -0.13;
    fore.castShadow = true; fore.receiveShadow = true;
    elbow.add(fore);

    const cuff = new THREE.Mesh(new THREE.CylinderGeometry(0.043, 0.042, 0.034, 12), coatDarkMat);
    cuff.position.y = -0.248;
    elbow.add(cuff);

    const hand = new THREE.Mesh(new THREE.SphereGeometry(0.036, 10, 8), skinMat);
    hand.scale.set(0.76, 1.25, 0.95);
    hand.position.set(0, -0.295, -0.008);
    hand.castShadow = true;
    elbow.add(hand);

    shoulder.rotation.z = side * 0.10;
    spinePivot.add(shoulder);
    return { shoulder, elbow };
  }

  const leftArm = buildArm(-1);
  const rightArm = buildArm(1);
  rightArm.shoulder.rotation.z = 0.24; // clean clearance around warm hip lantern so right hand never burns out!

  // --- Sculpted Neck, Head & Layered Dark-Brown Hair (~1.72m peak!) ---
  const headPivot = new THREE.Group();
  headPivot.position.set(0, 0.495, 0.0);
  spinePivot.add(headPivot);

  const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.052, 0.060, 0.095, 14), skinMat);
  neck.position.y = 0.036;
  neck.castShadow = true;
  headPivot.add(neck);

  const cranium = new THREE.Mesh(new THREE.SphereGeometry(0.100, 18, 16), skinMat);
  cranium.scale.set(0.88, 1.10, 0.98);
  cranium.position.set(0, 0.142, -0.008);
  cranium.castShadow = true;
  headPivot.add(cranium);

  // Subtle nose & ears so silhouette reads natural from 3/4 and profile angles
  const nose = new THREE.Mesh(new THREE.ConeGeometry(0.015, 0.042, 7), skinMat);
  nose.rotation.x = -Math.PI * 0.44;
  nose.position.set(0, 0.130, -0.108);
  headPivot.add(nose);
  for (const sx of [-1, 1]) {
    const ear = new THREE.Mesh(new THREE.SphereGeometry(0.021, 8, 8), skinMat);
    ear.scale.set(0.45, 1.1, 0.8);
    ear.position.set(sx * 0.088, 0.136, 0.006);
    headPivot.add(ear);
  }

  // Layered dark-brown hair (neatly tousled nape & crown matching concept.jpg!)
  const hairCap = new THREE.Mesh(new THREE.SphereGeometry(0.106, 18, 14, 0, Math.PI * 2, 0, Math.PI * 0.62), hairMat);
  hairCap.scale.set(0.92, 1.04, 1.04);
  hairCap.position.set(0, 0.154, 0.004);
  hairCap.rotation.x = 0.24;
  hairCap.castShadow = true;
  headPivot.add(hairCap);

  const napeHair = new THREE.Mesh(new THREE.CylinderGeometry(0.086, 0.065, 0.090, 14, 1, false, -Math.PI * 0.55, Math.PI * 1.1), hairMat);
  napeHair.position.set(0, 0.104, 0.022);
  napeHair.castShadow = true;
  headPivot.add(napeHair);

  // Subtle layered hair tufts for crisp light catch on top/back
  for (let i = 0; i < 6; i++) {
    const ang = -0.9 + (i / 5) * 1.8;
    const tuft = new THREE.Mesh(new THREE.SphereGeometry(0.032, 8, 7), hairMat);
    tuft.scale.set(1.2, 0.60, 1.35);
    tuft.position.set(Math.sin(ang) * 0.058, 0.220 - Math.abs(ang) * 0.014, Math.cos(ang) * 0.032 - 0.018);
    tuft.rotation.y = ang * 0.4;
    headPivot.add(tuft);
  }

  // --- Brown Leather Cross-Body Satchel (Right shoulder +X -> Left hip -X, snug flush on coat!) ---
  const strapCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0.115, 0.485, 0.01),  // over top of right shoulder cleanly
    new THREE.Vector3(0.088, 0.41, 0.145),  // flush against upper back
    new THREE.Vector3(0.005, 0.29, 0.148),  // flush across mid back
    new THREE.Vector3(-0.105, 0.16, 0.138), // flush on lower back
    new THREE.Vector3(-0.215, 0.02, 0.072), // down toward left hip bag
  ]);
  const strapBack = new THREE.Mesh(new THREE.TubeGeometry(strapCurve, 22, 0.018, 6, false), satchelMat);
  strapBack.scale.set(1, 1, 0.42);
  strapBack.position.z = 0.074;
  strapBack.castShadow = true;
  spinePivot.add(strapBack);

  const strapFrontCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0.125, 0.47, -0.04),
    new THREE.Vector3(0.02, 0.30, -0.145),
    new THREE.Vector3(-0.155, 0.11, -0.135),
    new THREE.Vector3(-0.225, 0.02, -0.04),
  ]);
  const strapFront = new THREE.Mesh(new THREE.TubeGeometry(strapFrontCurve, 16, 0.018, 6, false), satchelMat);
  strapFront.scale.set(1, 1, 0.45);
  strapFront.position.z = -0.072;
  spinePivot.add(strapFront);

  // Brass strap buckle snug on upper-back strap
  const strapBuckle = new THREE.Mesh(new THREE.BoxGeometry(0.044, 0.026, 0.014), brassMat);
  strapBuckle.position.set(0.035, 0.345, 0.150);
  strapBuckle.rotation.z = -0.78;
  spinePivot.add(strapBuckle);

  // Gusseted saddlebag hanging against left hip (-X)
  const satchelPivot = new THREE.Group();
  satchelPivot.position.set(-0.245, -0.03, 0.025);
  satchelPivot.rotation.z = 0.10;
  satchelPivot.rotation.y = 0.18;
  hipPivot.add(satchelPivot);

  const bagBody = new THREE.Mesh(ensureUV1(new THREE.BoxGeometry(0.10, 0.24, 0.26)), satchelMat);
  bagBody.castShadow = true; bagBody.receiveShadow = true;
  satchelPivot.add(bagBody);
  const bagFlap = new THREE.Mesh(ensureUV1(new THREE.BoxGeometry(0.112, 0.135, 0.268)), satchelMat);
  bagFlap.position.set(-0.008, 0.06, 0);
  bagFlap.castShadow = true;
  satchelPivot.add(bagFlap);
  for (const bz of [-0.075, 0.075]) {
    const strap = new THREE.Mesh(new THREE.BoxGeometry(0.018, 0.16, 0.022), bootMat);
    strap.position.set(-0.064, 0.0, bz);
    satchelPivot.add(strap);
    const bkl = new THREE.Mesh(new THREE.BoxGeometry(0.022, 0.024, 0.028), brassMat);
    bkl.position.set(-0.064, -0.055, bz);
    satchelPivot.add(bkl);
  }

  // --- Warm Glowing Brass Pocket Lantern (Right Hip +X, matches concept.jpg!) ---
  const lanternPivot = new THREE.Group();
  lanternPivot.position.set(0.205, 0.06, 0.105);
  hipPivot.add(lanternPivot);

  // Small brass hook from belt loop
  const lHook = new THREE.Mesh(new THREE.TorusGeometry(0.014, 0.0035, 6, 12), brassMat);
  lanternPivot.add(lHook);

  const lBody = new THREE.Group();
  lBody.position.y = -0.105;
  lanternPivot.add(lBody);

  // Bottom oil font & upper domed vent hood
  const lBase = new THREE.Mesh(new THREE.CylinderGeometry(0.044, 0.048, 0.036, 14), brassMat);
  lBase.position.y = -0.056; lBase.castShadow = true;
  lBody.add(lBase);
  const lCap = new THREE.Mesh(new THREE.CylinderGeometry(0.026, 0.046, 0.032, 14), brassMat);
  lCap.position.y = 0.054; lCap.castShadow = true;
  lBody.add(lCap);
  const lRing = new THREE.Mesh(new THREE.TorusGeometry(0.022, 0.0035, 6, 12), brassMat);
  lRing.position.y = 0.084;
  lBody.add(lRing);

  // Four vertical brass guard wires
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * Math.PI * 2 + Math.PI * 0.25;
    const wire = new THREE.Mesh(new THREE.CylinderGeometry(0.0032, 0.0032, 0.095, 6), brassMat);
    wire.position.set(Math.cos(a) * 0.042, 0, Math.sin(a) * 0.042);
    lBody.add(wire);
  }

  // Glowing glass globe & warm amber flame core
  const glassMat = new THREE.MeshStandardMaterial({
    color: 0xffdf99,
    emissive: 0xffa838,
    emissiveIntensity: 2.1,
    roughness: 0.16,
    transparent: true,
    opacity: 0.88,
  });
  const globe = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.032, 0.076, 14), glassMat);
  lBody.add(globe);

  const flameMat = new THREE.MeshBasicMaterial({ color: 0xfff3c4 });
  const flame = new THREE.Mesh(new THREE.SphereGeometry(0.015, 10, 8), flameMat);
  flame.scale.set(0.75, 1.45, 0.75);
  flame.position.y = -0.005;
  lBody.add(flame);

  // Real warm PointLight illuminating coat, trousers, and nearby oak floor!
  // Warm golden hip-lantern glow (tamed & shifted slightly outward so right hand never clips to 255 white!)
  const lanternLight = new THREE.PointLight(0xffb252, 0.68, 3.2, 2.0);
  lanternLight.position.set(0.08, -0.02, 0.09);
  lanternLight.castShadow = false;
  lBody.add(lanternLight);

  // Soft amber halo sprite around lantern globe
  const haloMat = new THREE.SpriteMaterial({
    map: buildSoftWispTexture(),
    color: 0xffbe5c,
    transparent: true,
    opacity: 0.42,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });
  const halo = new THREE.Sprite(haloMat);
  halo.scale.set(0.32, 0.34, 1);
  lBody.add(halo);

  // --- Explorer Animation State ---
  let walkPhase = 0.0;
  let moveBlend = 0.0;
  let pendulumZ = 0.0;
  let pendulumX = 0.0;
  let headYaw = 0.0;
  let headPitch = 0.0;
  const _localTarget = new THREE.Vector3();

  function setVisible(bool) {
    group.visible = !!bool;
    lanternLight.visible = !!bool;
  }

  function update(dt, t, state = {}) {
    const cDt = Math.min(dt, 0.1);
    const speed = state.speed || 0;
    const maxSpeed = state.maxSpeed || 2.6;
    const turnRate = state.turnRate || 0;
    const isMoving = state.isMoving ?? (speed > 0.06);
    const targetBlend = isMoving ? clamp(speed / maxSpeed, 0.18, 1.0) : 0.0;
    moveBlend = lerp(moveBlend, targetBlend, clamp(cDt * 8.0, 0, 1));

    if (moveBlend > 0.01) {
      walkPhase += cDt * (5.2 + moveBlend * 3.8);
    }

    // Subtle idle breathing vs. natural walk stride
    const breath = Math.sin(t * 1.9);
    const stride = Math.sin(walkPhase);
    const strideOpp = Math.sin(walkPhase + Math.PI);
    const bob = Math.abs(Math.sin(walkPhase)) * 0.036 * moveBlend;

    hipPivot.position.y = 0.89 + bob + breath * 0.004 * (1 - moveBlend);
    hipPivot.rotation.y = stride * 0.07 * moveBlend;
    spinePivot.rotation.y = -stride * 0.08 * moveBlend;
    spinePivot.rotation.x = -0.025 * moveBlend + breath * 0.008;

    // Legs & knees
    const legAmp = 0.44 * moveBlend;
    leftLeg.legHip.rotation.x = stride * legAmp;
    rightLeg.legHip.rotation.x = strideOpp * legAmp;
    leftLeg.knee.rotation.x = -Math.max(0, -Math.cos(walkPhase)) * 0.56 * moveBlend;
    rightLeg.knee.rotation.x = -Math.max(0, -Math.cos(walkPhase + Math.PI)) * 0.56 * moveBlend;

    // Opposite arms swing gently
    const armAmp = 0.30 * moveBlend;
    leftArm.shoulder.rotation.x = strideOpp * armAmp;
    rightArm.shoulder.rotation.x = stride * armAmp * 0.55; // keep lantern arm calmer
    leftArm.elbow.rotation.x = -0.20 - Math.max(0, strideOpp) * 0.18 * moveBlend;
    rightArm.elbow.rotation.x = -0.24 - Math.max(0, stride) * 0.10 * moveBlend;

    // Trailing skirt & satchel bounce
    skirtPivot.rotation.x = 0.05 * moveBlend + stride * 0.03 * moveBlend;
    satchelPivot.rotation.z = 0.10 + Math.abs(stride) * 0.05 * moveBlend;
    satchelPivot.rotation.x = stride * 0.07 * moveBlend;

    // Lantern pendulum inertia & warm candle flicker
    const targetPZ = clamp(-turnRate * 0.12, -0.24, 0.24) + Math.sin(t * 2.1) * 0.03;
    const targetPX = clamp(moveBlend * 0.18, 0, 0.22) + Math.sin(walkPhase * 2) * 0.05 * moveBlend;
    pendulumZ = lerp(pendulumZ, targetPZ, clamp(cDt * 6.0, 0, 1));
    pendulumX = lerp(pendulumX, targetPX, clamp(cDt * 6.5, 0, 1));
    lanternPivot.rotation.z = pendulumZ;
    lanternPivot.rotation.x = pendulumX;

    const flicker = 1.0 + Math.sin(t * 11.3) * 0.06 + Math.sin(t * 23.7) * 0.035;
    lanternLight.intensity = 0.68 * flicker;
    glassMat.emissiveIntensity = 2.0 * flicker;
    haloMat.opacity = 0.38 * flicker;
    flame.scale.set(0.75, 1.38 + Math.sin(t * 14.0) * 0.16, 0.75);

    // Optional gentle head look-at (facing -Z local forward!)
    let targetYaw = 0.0, targetPitch = 0.0;
    if (state.lookTarget) {
      _localTarget.copy(state.lookTarget);
      group.worldToLocal(_localTarget);
      const dx = _localTarget.x;
      const dy = _localTarget.y - 1.56;
      const dz = -_localTarget.z; // forward is -Z
      if (dz > 0.25) {
        targetYaw = clamp(Math.atan2(-dx, dz), -0.60, 0.60);
        targetPitch = clamp(Math.atan2(dy, Math.hypot(dx, dz)), -0.32, 0.32);
      }
    } else {
      targetYaw = Math.sin(t * 0.55) * 0.04 * (1 - moveBlend);
    }
    headYaw = lerp(headYaw, targetYaw, clamp(cDt * 4.5, 0, 1));
    headPitch = lerp(headPitch, targetPitch, clamp(cDt * 4.5, 0, 1));
    headPivot.rotation.y = headYaw;
    headPivot.rotation.x = headPitch;
  }

  return { group, lanternLight, setVisible, update };
}
