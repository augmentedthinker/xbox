// PERIHELION • Sectors 02–06 Architecture, Landmarks, Cover & Baked Audio (Neon / Filament)
// Order: 0 Glasshouse · 1 Undertow · 2 The Foundry · 3 Verdant · 4 Cryovault · 5 Zenith
// All levels share the same local combat origin. Only the active bay renders.
// Preserves exact obstacle footprints & wallDistance() for collision, hitscan and bolts.
const B = BABYLON, M = B.MeshBuilder, V = B.Vector3, C = B.Color3;

export const names = ['Glasshouse', 'Undertow', 'The Foundry', 'Verdant', 'Cryovault', 'Zenith'];
export const colors = ['#95e6ff', '#55ffdf', '#ff9141', '#6eff8c', '#7ee8ff', '#dd9aff'];

// Central aisle (|x| <= 3.1) and both transfer gates (z = ±14, |x| <= 3.3) remain unobstructed.
export const obstacles = [
  [],
  // 1 · Undertow: paired frontal barricades + flank pillars
  [[-5, -3, 4, 1.65, 2.05], [5, -3, 4, 1.65, 2.05], [-8, 5, 2.5, 2, 2.1], [8, 5, 2.5, 2, 2.1]],
  // 2 · The Foundry: asymmetric staggered forge baffles
  [[-7, -5, 2.4, 3, 2.15], [5, -4, 3, 2, 2.15], [-3, 3, 4, 2, 2.3], [8, 6, 2.4, 3, 2.3]],
  // 3 · Verdant: terraced diagonal planter beds (mixed 1.65m crouch-peek & 2.2m monoliths + outer bio-tanks)
  [
    [-4.8, -6.2, 3.2, 1.5, 1.65], [5.4, -1.8, 3.6, 1.6, 2.2],
    [-5.6, 2.4, 3.6, 1.6, 2.2], [4.8, 6.8, 3.2, 1.5, 1.65],
    [-9.6, -1.0, 2.0, 3.2, 2.3], [9.6, 2.2, 2.0, 3.2, 2.3]
  ],
  // 4 · Cryovault: diamond cryo-capacitor bastions + tall flank baffles for rapid cover-to-cover rotation
  [
    [-4.4, -5.0, 2.1, 2.6, 2.35], [4.4, -5.0, 2.1, 2.6, 2.35],
    [-7.8, 0.5, 2.2, 3.6, 2.35], [7.8, 0.5, 2.2, 3.6, 2.35],
    [-4.4, 6.2, 2.4, 2.2, 2.1], [4.4, 6.2, 2.4, 2.2, 2.1]
  ],
  // 5 · Zenith: open crown plinths
  [[-6, 0, 2, 4, 2.1], [6, 0, 2, 4, 2.1], [2.7, 6, 4, 1.7, 1.9], [-2.7, -6, 4, 1.7, 1.9]]
];

// Ray vs a crate, in metres along the supplied direction. Shared by hitscan and bolts.
export function wallDistance(level, p, d, limit = Infinity) {
  const list = obstacles[level] || [];
  for (const [x, z, w, l, h] of list) {
    let near = 0, far = limit;
    for (const [k, min, max] of [['x', x - w / 2, x + w / 2], ['z', z - l / 2, z + l / 2], ['y', 0, h]]) {
      if (Math.abs(d[k]) < 1e-7) {
        if (p[k] < min || p[k] > max) { far = -1; break; }
        continue;
      }
      const a = (min - p[k]) / d[k], b = (max - p[k]) / d[k];
      near = Math.max(near, Math.min(a, b));
      far = Math.min(far, Math.max(a, b));
    }
    if (near <= far) limit = near;
  }
  return limit;
}

// Shared procedural canvas textures per scene (keeps VRAM & draw calls lean; zero external fetches)
const texCache = new WeakMap();
function getSharedTextures(scene) {
  let cache = texCache.get(scene);
  if (cache) return cache;

  function makeTex(name, w, h, draw, uScale = 1, vScale = 1) {
    const t = new B.DynamicTexture(name, { width: w, height: h }, scene, true);
    draw(t.getContext(), w, h);
    t.update(true);
    t.uScale = uScale;
    t.vScale = vScale;
    t.anisotropicFilteringLevel = 4;
    return t;
  }

  // 1. Machined riveted hull steel (walls, beams, ribs)
  const hullSteel = makeTex('peri_tex_hull_steel', 256, 256, (ctx, s) => {
    ctx.fillStyle = '#7e8fa3';
    ctx.fillRect(0, 0, s, s);
    for (let y = 0; y < s; y += 3) {
      ctx.fillStyle = (y * 13) % 17 < 6 ? 'rgba(255,255,255,0.06)' : 'rgba(0,0,0,0.07)';
      ctx.fillRect(0, y, s, 1.5);
    }
    ctx.strokeStyle = 'rgba(8,14,22,0.55)';
    ctx.lineWidth = 4;
    ctx.strokeRect(4, 4, s - 8, s / 2 - 8);
    ctx.strokeRect(4, s / 2 + 4, s - 8, s / 2 - 8);
    ctx.strokeStyle = 'rgba(220,240,255,0.18)';
    ctx.lineWidth = 2;
    ctx.strokeRect(8, 8, s - 16, s / 2 - 16);
    ctx.strokeRect(8, s / 2 + 8, s - 16, s / 2 - 16);
    ctx.fillStyle = 'rgba(10,16,24,0.6)';
    for (const [rx, ry] of [[18, 18], [s - 18, 18], [18, s / 2 - 18], [s - 18, s / 2 - 18],
      [18, s / 2 + 18], [s - 18, s / 2 + 18], [18, s - 18], [s - 18, s - 18]]) {
      ctx.beginPath(); ctx.arc(rx, ry, 3.2, 0, Math.PI * 2); ctx.fill();
    }
  }, 2, 2);

  // 2. Orientation-symmetric coffered ballistic cover armor
  const coverPlate = makeTex('peri_tex_cover_plate', 256, 256, (ctx, s) => {
    ctx.fillStyle = '#6c7d92';
    ctx.fillRect(0, 0, s, s);
    const pad = 16, mid = s / 2;
    ctx.fillStyle = 'rgba(12,18,28,0.28)';
    ctx.fillRect(pad, pad, mid - pad * 1.5, mid - pad * 1.5);
    ctx.fillRect(mid + pad * 0.5, pad, mid - pad * 1.5, mid - pad * 1.5);
    ctx.fillRect(pad, mid + pad * 0.5, mid - pad * 1.5, mid - pad * 1.5);
    ctx.fillRect(mid + pad * 0.5, mid + pad * 0.5, mid - pad * 1.5, mid - pad * 1.5);
    ctx.strokeStyle = 'rgba(235,245,255,0.26)';
    ctx.lineWidth = 2;
    ctx.strokeRect(pad + 3, pad + 3, mid - pad * 1.5 - 6, mid - pad * 1.5 - 6);
    ctx.strokeRect(mid + pad * 0.5 + 3, pad + 3, mid - pad * 1.5 - 6, mid - pad * 1.5 - 6);
    ctx.strokeRect(pad + 3, mid + pad * 0.5 + 3, mid - pad * 1.5 - 6, mid - pad * 1.5 - 6);
    ctx.strokeRect(mid + pad * 0.5 + 3, mid + pad * 0.5 + 3, mid - pad * 1.5 - 6, mid - pad * 1.5 - 6);
    ctx.strokeStyle = 'rgba(8,12,20,0.72)';
    ctx.lineWidth = 8;
    ctx.strokeRect(6, 6, s - 12, s - 12);
    ctx.fillStyle = 'rgba(12,18,28,0.68)';
    for (const [rx, ry] of [[24, 24], [s - 24, 24], [24, s - 24], [s - 24, s - 24], [mid, mid]]) {
      ctx.beginPath(); ctx.arc(rx, ry, 4.2, 0, Math.PI * 2); ctx.fill();
    }
  }, 1, 1);

  // 3. Dark grated iron (floor trenches & coolant grates)
  const grate = makeTex('peri_tex_room_grate', 128, 128, (ctx, s) => {
    ctx.fillStyle = '#0c1018';
    ctx.fillRect(0, 0, s, s);
    ctx.fillStyle = '#333e4e';
    for (let y = 0; y < s; y += 16) ctx.fillRect(0, y, s, 5);
    for (let x = 0; x < s; x += 32) ctx.fillRect(x, 0, 5, s);
  }, 2, 10);

  // 4. Verdant orbital conservatory panorama (deep botanical twilight + warm sunlit mist + stars)
  const verdantSky = makeTex('peri_tex_verdant_sky', 512, 256, (ctx, w, h) => {
    const g = ctx.createLinearGradient(0, 0, 0, h);
    g.addColorStop(0, '#041216');
    g.addColorStop(0.38, '#0b2a26');
    g.addColorStop(0.68, '#174838');
    g.addColorStop(0.86, '#2e5d38');
    g.addColorStop(1, '#0b1d17');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, w, h);

    // Subtle warm conservatory sunbeam shafts descending from upper glass canopy
    for (let i = 0; i < 9; i++) {
      const x = 30 + i * 56;
      const beam = ctx.createLinearGradient(x, 0, x + 55, h * 0.85);
      beam.addColorStop(0, 'rgba(195,255,190,0.16)');
      beam.addColorStop(0.55, 'rgba(110,235,150,0.08)');
      beam.addColorStop(1, 'rgba(30,90,60,0)');
      ctx.fillStyle = beam;
      ctx.beginPath();
      ctx.moveTo(x - 14, 0); ctx.lineTo(x + 22, 0);
      ctx.lineTo(x + 76, h); ctx.lineTo(x + 20, h);
      ctx.closePath(); ctx.fill();
    }

    // Distant orbital greenhouse glass ribs & outer ring silhouette
    ctx.strokeStyle = 'rgba(15,38,34,0.68)';
    ctx.lineWidth = 4;
    for (let x = 0; x < w; x += 64) {
      ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, h); ctx.stroke();
    }
    ctx.strokeStyle = 'rgba(130,245,170,0.18)';
    ctx.lineWidth = 2;
    ctx.beginPath(); ctx.ellipse(w * 0.5, h * 0.62, w * 0.58, h * 0.34, 0, Math.PI, Math.PI * 2); ctx.stroke();

    // Distant organic canopy silhouette at horizon
    ctx.fillStyle = '#071b16';
    ctx.beginPath();
    ctx.moveTo(0, h);
    for (let x = 0; x <= w; x += 16) {
      const mound = h * 0.78 - Math.abs(Math.sin(x * 0.032)) * 28 - Math.abs(Math.cos(x * 0.07)) * 16;
      ctx.lineTo(x, mound);
    }
    ctx.lineTo(w, h); ctx.closePath(); ctx.fill();

    // High twilight stars peeking above the dome
    ctx.fillStyle = 'rgba(230,255,235,0.65)';
    for (let i = 0; i < 60; i++) {
      const sx = (i * 97 + 19) % w;
      const sy = (i * 43 + 7) % Math.floor(h * 0.42);
      ctx.fillRect(sx, sy, (i % 3 === 0) ? 2 : 1.3, (i % 3 === 0) ? 2 : 1.3);
    }
  }, 1, 1);

  // 5. Cryovault faceted glacier ice texture (for crystalline cooling walls & cover inlays)
  const cryoIce = makeTex('peri_tex_cryo_ice', 256, 256, (ctx, s) => {
    const g = ctx.createLinearGradient(0, 0, s, s);
    g.addColorStop(0, '#306e96');
    g.addColorStop(0.5, '#5ba9cf');
    g.addColorStop(1, '#1e4a6d');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, s, s);

    // Angular crystalline facet polygons
    const polys = [
      [[0, 0], [115, 0], [82, 98], [0, 74]],
      [[115, 0], [256, 0], [256, 88], [164, 128], [82, 98]],
      [[0, 74], [82, 98], [118, 195], [0, 178]],
      [[82, 98], [164, 128], [202, 256], [118, 195]],
      [[164, 128], [256, 88], [256, 256], [202, 256]],
    ];
    polys.forEach((pts, i) => {
      ctx.fillStyle = i % 2 === 0 ? 'rgba(210,248,255,0.16)' : 'rgba(8,26,48,0.22)';
      ctx.beginPath();
      pts.forEach(([x, y], k) => k ? ctx.lineTo(x, y) : ctx.moveTo(x, y));
      ctx.closePath(); ctx.fill();
      ctx.strokeStyle = 'rgba(185,244,255,0.34)';
      ctx.lineWidth = 2;
      ctx.stroke();
    });
    // Fine frost micro-fractures
    ctx.strokeStyle = 'rgba(235,252,255,0.28)';
    ctx.lineWidth = 1;
    for (let i = 0; i < 8; i++) {
      ctx.beginPath();
      ctx.moveTo((i * 37) % s, (i * 53) % s);
      ctx.lineTo((i * 37 + 58) % s, (i * 53 + 29) % s);
      ctx.stroke();
    }
  }, 1, 2);

  cache = { hullSteel, coverPlate, grate, verdantSky, cryoIce };
  texCache.set(scene, cache);
  return cache;
}

export function kit(scene) {
  const groups = new Map();
  const node = name => new B.TransformNode(name, scene);
  function mat(hex, lit = false, img = '') {
    const m = new B.StandardMaterial(hex, scene);
    m.diffuseColor = C.FromHexString(hex);
    m.specularColor = new C(.22, .25, .3);
    if (lit) { m.disableLighting = true; m.emissiveColor = m.diffuseColor.clone(); }
    if (img) m.diffuseTexture = new B.Texture(img, scene);
    return m;
  }
  function put(m, b, x, y, z) {
    b.material = m; b.position.set(x, y, z); b.isPickable = false;
    if (!groups.has(m)) groups.set(m, []);
    groups.get(m).push(b);
    return b;
  }
  const box = (m, x, y, z, width, height, depth) => put(m, M.CreateBox('panel', { width, height, depth }, scene), x, y, z);
  const ring = (m, x, y, z, diameter, thickness, tessellation = 48) => put(m, M.CreateTorus('rim', { diameter, thickness, tessellation }, scene), x, y, z);
  const cyl = (m, x, y, z, diameter, height, diameterTop = diameter, tessellation = 20) => put(m, M.CreateCylinder('drum', { diameterBottom: diameter, diameterTop, height, tessellation }, scene), x, y, z);
  const orb = (m, x, y, z, diameter) => put(m, M.CreateSphere('lens', { diameter, segments: 9 }, scene), x, y, z);
  function merge(parent, freeze = false) {
    for (const [m, items] of groups) {
      for (const it of items) it.computeWorldMatrix(true);
      const b = items.length === 1 ? items[0] : B.Mesh.MergeMeshes(items, true, true);
      if (!b) continue;
      b.parent = parent;
      b.isPickable = false;
      b.checkCollisions = false;
      if (freeze) b.freezeWorldMatrix();
    }
    groups.clear();
  }
  function sign(parent, text, x, y, z, width, height, face, color) {
    const tex = new B.DynamicTexture('nameplate', { width: 1024, height: 128 }, scene, false);
    const ctx = tex.getContext();
    ctx.fillStyle = '#07111e'; ctx.fillRect(0, 0, 1024, 128);
    ctx.fillStyle = color; ctx.fillRect(0, 0, 16, 128); ctx.fillRect(1008, 0, 16, 128);
    ctx.fillRect(16, 118, 992, 10);
    ctx.font = '900 72px monospace'; ctx.textAlign = 'center';
    ctx.fillText(text.toUpperCase(), 512, 86, 930);
    tex.update();
    const b = M.CreatePlane('plate', { width, height }, scene);
    b.material = mat('#ffffff', true); b.material.diffuseTexture = tex;
    b.position.set(x, y, z); b.rotation.y = face; b.parent = parent; b.isPickable = false;
    return b;
  }
  return { node, mat, box, ring, cyl, orb, merge, sign };
}

function addRim(m, hex, bias = 0.06, power = 3.4) {
  m.emissiveFresnelParameters = new B.FresnelParameters();
  m.emissiveFresnelParameters.bias = bias;
  m.emissiveFresnelParameters.power = power;
  m.emissiveFresnelParameters.leftColor = C.FromHexString(hex);
  m.emissiveFresnelParameters.rightColor = C.Black();
}

export function buildRoom(scene, level) {
  const { node, mat, box, ring, cyl, orb, merge, sign } = kit(scene);
  const tex = getSharedTextures(scene);
  const root = node(names[level]), motion = [];

  // Palette tables indexed by level: 0 (unused), 1 Undertow, 2 Foundry, 3 Verdant, 4 Cryovault, 5 Zenith
  const nightHex     = ['', '#0c1a27', '#111014', '#0e1e1a', '#091522', '#101428'];
  const steelHex     = ['', '#3f6277', '#4a474c', '#4b6859', '#49637c', '#586280'];
  const steelRimHex  = ['', '#1d6b75', '#6e3214', '#2c7852', '#2678a8', '#4d3a82'];
  const coverHex     = ['', '#5d8b9e', '#666b7a', '#7c8b78', '#5c7d96', '#969fb8'];
  const coverRimHex  = ['', '#2ca0ae', '#6882a0', '#4ca66a', '#48b8e6', '#7c62b5'];
  const boneHex      = ['', '#b9d6dc', '#c9c2b8', '#dcd7c4', '#cce6f4', '#dcd6e8'];
  const blackHex     = ['', '#050c14', '#08080c', '#08120e', '#050c16', '#070914'];
  const grateHex     = ['', '#3a6270', '#5a4338', '#3c5848', '#3c627c', '#48506e'];
  const secondHex    = ['', '#408cff', '#ff4726', '#ffe078', '#b8f4ff', '#67dfff'];
  const floorAccHex  = ['', '#258a82', '#9e4d22', '#358c52', '#2b86ad', '#6a55a8'];
  const floorTintHex = ['', '#b8e8eb', '#cfb8aa', '#b4d8be', '#b4dcf2', '#d2d4f0'];
  const lightDiffHex = ['', '#48f0de', '#ff9447', '#86f2a2', '#6ce4ff', '#cbb2ff'];
  const lightSpecHex = ['', '#99fff5', '#ffd0a0', '#fff0bc', '#defaff', '#eef2ff'];

  const night = mat(nightHex[level]);
  night.diffuseTexture = tex.hullSteel;
  night.specularPower = 44;

  const steel = mat(steelHex[level]);
  steel.diffuseTexture = tex.hullSteel;
  steel.specularColor = new C(.36, .42, .48);
  steel.specularPower = 52;
  addRim(steel, steelRimHex[level], 0.05, 3.5);

  const coverMat = mat(coverHex[level]);
  coverMat.diffuseTexture = tex.coverPlate;
  coverMat.specularColor = new C(.38, .42, .48);
  coverMat.specularPower = 48;
  addRim(coverMat, coverRimHex[level], 0.08, 3.0);

  const bone = mat(boneHex[level]);
  bone.specularPower = 38;

  const black = mat(blackHex[level]);
  const grateMat = mat(grateHex[level]);
  grateMat.diffuseTexture = tex.grate;

  const primary = mat(colors[level], true);
  const secondary = mat(secondHex[level], true);
  const gold = mat('#ffe2a4', true);
  const floorAccent = mat(floorAccHex[level], true);

  const floor = M.CreateGround('arena', { width: 28, height: 28 }, scene);
  floor.material = mat(floorTintHex[level], false, 'deck.jpg');
  floor.material.specularColor = new C(.26, .3, .36);
  floor.material.specularPower = 42;
  floor.parent = root;
  floor.isPickable = false;

  // Sector-specific overhead accent PointLight (parented to root; auto-disabled when sector inactive)
  const lightPos = level === 1 ? new V(0, 9.2, 0)
    : level === 2 ? new V(0, 8.6, 0)
    : level === 3 ? new V(0, 9.8, 0)
    : level === 4 ? new V(0, 9.0, 0)
    : new V(0, 10.2, 2);
  const sectorLight = new B.PointLight(`peri_sector_light_${level}`, lightPos, scene);
  sectorLight.diffuse = C.FromHexString(lightDiffHex[level]);
  sectorLight.specular = C.FromHexString(lightSpecHex[level]);
  sectorLight.intensity = level === 5 ? 0.68 : 0.60;
  sectorLight.range = 28;
  sectorLight.parent = root;

  // ---------------------------------------------------------------------------
  // PERIMETER BULKHEADS & STRUCTURAL RIBS
  // ---------------------------------------------------------------------------
  const isEnclosed = level === 2 || level === 4;
  for (const side of [-1, 1]) {
    const observation = !isEnclosed;
    const crown = level === 5 && side === 1;
    if (crown) {
      box(night, 0, .5, 14, 28, 1, .56);
      box(steel, 0, 1.02, 13.78, 28, .10, .36);
      box(gold, 0, 1.08, 13.68, 28, .05, .12);
      for (const edge of [-1, 1]) {
        box(steel, edge * 13.2, 4.4, 13.7, 1.4, 8.8, 1.0);
        box(bone, edge * 12.6, 4.4, 13.3, .22, 7.2, .35);
        box(gold, edge * 12.5, 4.4, 13.15, .08, 6.8, .12);
      }
    } else if (observation) {
      for (const edge of [-1, 1]) {
        box(night, edge * 8.3, .5, side * 14, 11.4, 1.04, .54);
        box(secondary, edge * 8.3, 1.05, side * 13.68, 11.4, .06, .14);
        box(steel, edge * 3.18, 2.4, side * 14, 1.05, 4.8, .76);
        box(bone, edge * 3.18, 2.4, side * 13.58, .28, 3.6, .10);
        box(primary, edge * 3.66, 2.49, side * 13.54, .06, 4.8, .12);
        for (const dx of [7, 11, 13.65]) box(steel, edge * dx, 5.6, side * 14, .28, 11.3, .46);
      }
      box(night, 0, 4.45, side * 14, 7.44, 1.12, .62);
      box(primary, 0, 5.02, side * 13.58, 7.44, .07, .12);
    } else {
      // Enclosed lower/mid walls for Foundry (2) & Cryovault (4): dark high-contrast flanking bays
      for (const edge of [-1, 1]) {
        box(black, edge * 8.3, 2.35, side * 14, 11.4, 4.8, .54);
        box(night, edge * 8.35, 2.3, side * 13.70, 11.2, 4.35, .10);
        for (let j = 0; j < 8; j++) {
          const x = edge * (3.65 + j * 1.34);
          box(black, x, 2.12, side * 13.55, 1.22, 3.97, .18);
          box(floorAccent, x, .38, side * 13.43, 1.06, .05, .08);
          box(steel, x, 2.1, side * 13.43, .16, 2.7, .14);
        }
      }
      box(night, 0, 5.15, side * 14, 28, 2.3, .54);
      box(primary, 0, 6.20, side * 13.65, 27, .075, .10);
    }

    // Side sills & heavy rhythmic structural columns
    box(night, side * 14, .56, 0, .54, 1.15, 28);
    box(secondary, side * 13.65, 1.09, 0, .10, .05, 28);
    for (let j = -3; j <= 3; j++) {
      box(steel, side * 13.68, 5.6, j * 4, .56, 11.3, .42);
      box(black, side * 13.52, .65, j * 4, .68, 1.25, .60);
      if (level !== 3 && level !== 4) {
        box(primary, side * 13.34, 2.3, j * 4, .07, 2.25, .11);
      }
    }
    // Side lane floor guide dashes & outer deck grates
    for (let j = -6; j <= 6; j++) {
      box(floorAccent, side * 2.7, .016, j * 2, .05, .010, 1.72);
    }
    box(grateMat, side * 12.1, .015, 0, 1.9, .012, 24.6);
  }

  // ---------------------------------------------------------------------------
  // SECTOR-STYLED BALLISTIC COVER STRUCTURES (strictly matching obstacles[level]!)
  // Zero-coplanar layered tolerances (>= 2 cm step between all overlapping planes)
  // ---------------------------------------------------------------------------
  const coverIceMat = level === 4 ? (() => {
    const m = mat('#7ce4ff', false);
    m.diffuseTexture = tex.cryoIce;
    m.emissiveColor = new C(.08, .28, .44);
    m.specularColor = new C(.6, .85, 1);
    m.specularPower = 72;
    return m;
  })() : null;
  const coverSoilMat = level === 3 ? mat('#1b261b', false) : null;
  const coverFoliageMat = level === 3 ? (() => {
    const m = mat('#2c7d48', false);
    m.emissiveColor = new C(.04, .16, .07);
    m.specularColor = new C(.18, .32, .22);
    return m;
  })() : null;
  const coverLeafLight = level === 3 ? (() => {
    const m = mat('#52b864', false);
    m.emissiveColor = new C(.08, .24, .10);
    m.specularColor = new C(.22, .38, .24);
    return m;
  })() : null;
  const coverPulseStrip = (level === 3 || level === 4) ? mat(colors[level], true) : null;

  for (let oi = 0; oi < obstacles[level].length; oi++) {
    const [x, z, w, l, h] = obstacles[level][oi];
    const bodyH = h - .22;
    // 1. Inner structural core (well recessed inside body & strictly below cap)
    box(black, x, bodyH * .5, z, w - .12, bodyH - .04, l - .12);
    // 2. Main coffered armor body (recessed 3cm inside corner posts -> zero corner striping!)
    box(coverMat, x, .04 + bodyH * .5, z, w - .06, bodyH - .04, l - .06);
    // 3. Corner stanchions (outer edge at exact ±w/2, ±l/2; stop cleanly below cap at h - .18)
    const postH = h - .20;
    for (const a of [-1, 1]) {
      for (const b of [-1, 1]) {
        box(bone, x + (w / 2 - .12) * a, .02 + postH * .5, z + (l / 2 - .12) * b, .24, postH, .24);
      }
    }
    // 4. Top cap sitting cleanly ABOVE posts & body (y = h - .18 .. h - .05, zero vertical overlap!)
    box(steel, x, h - .115, z, w - .02, .13, l - .02);
    // 5. Top crown indicator strip sitting cleanly ON TOP of cap (y = h - .05 .. h - .005)
    if (level !== 3) {
      box(coverPulseStrip || primary, x, h - .028, z, w * .76, .044, l * .76);
    }

    if (level === 1) {
      const acrossX = w >= l;
      for (let k = 0; k < 2; k++) {
        const off = (k ? 1 : -1) * (acrossX ? w * .22 : l * .22);
        cyl(steel, acrossX ? x + off : x, .06 + bodyH * .5, acrossX ? z : z + off, Math.min(w, l) * .52, bodyH - .06);
        ring(secondary, acrossX ? x + off : x, h * .60, acrossX ? z : z + off, Math.min(w, l) * .54, .042, 20);
      }
    } else if (level === 2) {
      for (let j = -2; j <= 2; j++) {
        const fin = box(black, x + j * (w * .15), bodyH * .52, z, .13, bodyH * .66, l - .02);
        fin.rotation.z = -.24;
      }
      // Clean proud collar wrapping the cap seam (y = h - .18 .. h - .13, proudly +1cm beyond posts)
      box(bone, x, h - .155, z, w + .02, .05, l + .02);
    } else if (level === 3) {
      // Verdant: living terraced planter box with proud bronze-gold rim, soil bed, angled fern fronds & cascading ivy
      box(gold, x, h - .155, z, w + .02, .05, l + .02);
      // Dark rich soil planter tray resting cleanly atop cap (y = h - .05 .. h - .015)
      box(coverSoilMat, x, h - .032, z, w * .84, .035, l * .84);
      // Recessed glowing nutrient sight-glass (2cm proud of coverMat at w - .06, clear of corner posts)
      box(coverPulseStrip, x, bodyH * .50, z, w - .02, .10, l * .36);
      box(coverPulseStrip, x, bodyH * .50, z, w * .36, .10, l - .02);
      // Sculpted organic fern fronds & low moss tufts tucked within the planter top (strictly <= h + .04)
      const tufts = Math.max(3, Math.round(Math.max(w, l) * 1.4));
      for (let k = 0; k < tufts; k++) {
        const u = tufts === 1 ? 0 : (k / (tufts - 1) - .5);
        const fx = w >= l ? x + u * (w * .68) : x + Math.sin(k * 2.1 + oi) * (w * .24);
        const fz = l > w ? z + u * (l * .68) : z + Math.cos(k * 2.3 + oi) * (l * .24);
        for (let f = 0; f < 3; f++) {
          const ang = f * 2.09 + k * 0.9 + oi;
          const frond = box(f === 1 ? coverLeafLight : coverFoliageMat,
            fx + Math.sin(ang) * .12, h - .01, fz + Math.cos(ang) * .12, .22, .035, .42);
          frond.rotation.set(-.34, ang, (f - 1) * .18);
        }
      }
      // Organic cascading 3-leaf ivy tendrils spilling cleanly over the planter rim (proud by 2.5cm -> zero z-fight)
      for (const sx of [-1, 1]) {
        const vx = x + sx * (w * .30);
        for (const sz of [-1, 1]) {
          const vz = z + sz * (l * .5 + .022);
          for (let lv = 0; lv < 3; lv++) {
            const lf = box(lv === 1 ? coverLeafLight : coverFoliageMat,
              vx + (lv - 1) * .06 * sx, h - .19 - lv * .11, vz + sz * (lv * .004),
              .12 - lv * .018, .09, .024);
            lf.rotation.set(sz * .18, 0, sx * (.45 - lv * .28));
          }
        }
      }
    } else if (level === 4) {
      // Cryovault: glacial cryo-capacitor bastion with recessed frosted crystal inlays (2cm proud of coverMat)
      box(coverIceMat, x, .06 + bodyH * .50, z, w - .02, bodyH * .64, l * .56);
      box(coverIceMat, x, .06 + bodyH * .50, z, w * .56, bodyH * .64, l - .02);
      box(secondary, x, h - .155, z, w + .02, .05, l + .02);
      box(coverPulseStrip, x, .06 + bodyH * .50, z, w + .01, .08, l * .22);
      box(coverPulseStrip, x, .06 + bodyH * .50, z, w * .22, .08, l + .01);
    } else {
      // Zenith: fluted ivory observatory plinth with proud golden cap collar
      box(gold, x, h - .155, z, w + .02, .05, l + .02);
      box(secondary, x, .06 + bodyH * .50, z, w - .02, .12, l * .34);
      box(secondary, x, .06 + bodyH * .50, z, w * .34, .12, l - .02);
    }
  }
  merge(root, true);

  function backdrop(m) {
    for (let i = 0; i < 4; i++) {
      const a = i * Math.PI / 2;
      const b = M.CreatePlane('panorama', { width: 104, height: 52 }, scene);
      b.position.set(Math.sin(a) * 51, 5, Math.cos(a) * 51);
      b.rotation.y = a;
      b.material = m; b.parent = root; b.isPickable = false;
      b.freezeWorldMatrix();
    }
  }

  // Helper: sample average energy across a band range from s.bands (safe when muted/absent)
  function bandAvg(s, lo, hi) {
    const b = s?.bands;
    if (!b || !b.length) return 0;
    let sum = 0, n = 0;
    for (let i = lo; i <= hi && i < b.length; i++) { sum += b[i]; n++; }
    return n ? sum / n : 0;
  }

  // ---------------------------------------------------------------------------
  // SECTOR 02 · UNDERTOW (level 1 — preserved)
  // ---------------------------------------------------------------------------
  if (level === 1) {
    backdrop(mat('#a8f4ff', true, 'undertow.jpg'));
    sign(root, '02 / UNDERTOW · ABYSSAL DECK', 0, 7.65, 13.45, 7.8, .82, 0, colors[1]);

    ring(floorAccent, 0, .012, 0, 9.6, .08, 48).scaling.y = 0.14;
    ring(steel, 0, .012, 0, 10.1, .20, 48).scaling.y = 0.08;

    const ballastGlow = mat('#32ffd0', true);
    ballastGlow.alpha = 0.42;
    for (const side of [-1, 1]) {
      for (const z of [-8, 0, 8]) {
        cyl(ballastGlow, side * 13.42, 4.4, z, .48, 6.6);
        for (const y of [1.4, 4.4, 7.4]) ring(steel, side * 13.42, y, z, .58, .09, 18);
      }
      for (const z of [-10, 10]) {
        cyl(black, side * 20.5, 4.5, z, 1.1, 16);
        box(steel, side * 19.6, 7.8, z, 1.4, .55, .9);
        orb(primary, side * 19.0, 7.6, z, .62);
      }
    }

    for (let j = -2; j <= 2; j++) {
      const z = j * 5.6;
      for (const side of [-1, 1]) {
        box(steel, side * 12.3, 8.9, z, 1.1, 7, .68).rotation.z = side * .82;
        box(primary, side * 12.05, 8.65, z, .14, 6.5, .74).rotation.z = side * .82;
      }
      box(black, 0, 11.26, z, 21, .85, .85);
      box(secondary, 0, 10.78, z, 20, .10, .38);
    }
    box(night, 0, 12, 0, 29, .6, 29);
    for (let j = -2; j <= 2; j++) {
      ring(primary, 0, 10.25, j * 5, 3.4, .11, 36);
      cyl(steel, 0, 10.7, j * 5, 3.2, .65);
    }
    merge(root, true);

    const membrane = mat('#5affc9', true); membrane.alpha = .34;
    for (let j = 0; j < 8; j++) {
      const bell = node('medusa'); bell.parent = root;
      const r = 1 + (j % 3) * .32;
      orb(membrane, 0, 0, 0, r * 2).scaling.y = .63;
      ring(primary, 0, -.25, 0, r * 1.87, .06, 28);
      orb(primary, 0, .02, 0, .50);
      for (let k = -3; k <= 3; k++) {
        const len = 1.4 + r * (1.1 + Math.cos(k * 2.2));
        cyl(k % 2 ? secondary : primary, k * r * .22, -len * .5, 0, .028, len, .08).rotation.z = .09 * k;
      }
      merge(bell);
      motion.push((t, s) => {
        const bass = s?.bass || 0;
        const a = j * Math.PI / 4 + .28 + .047 * t;
        bell.position.set(Math.sin(a) * 24, 4.8 + Math.sin(t * .64 + j) * 1.35 + 1.25 * (j % 2), Math.cos(a) * 24);
        bell.rotation.y = a;
        bell.scaling.y = .92 + .14 * Math.sin(t * 2 + j) + .19 * bass;
      });
    }

    const bubbleMat = mat('#82fff0', true); bubbleMat.alpha = .45;
    const bubbles = node('bubbles'); bubbles.parent = root;
    for (let i = 0; i < 36; i++) {
      const a = (i / 36) * Math.PI * 2;
      const rad = 16.5 + (i % 5) * 1.6;
      const y = (i * 1.9) % 14;
      orb(bubbleMat, Math.sin(a) * rad, y - 2, Math.cos(a) * rad, .16 + (i % 3) * .08);
    }
    merge(bubbles);
    motion.push((t, s) => {
      bubbles.position.y = (t * 0.85) % 5.5 - 1.5;
      bubbles.rotation.y = t * 0.03;
      sectorLight.intensity = 0.56 + 0.24 * (s?.pulse || 0);
    });

  // ---------------------------------------------------------------------------
  // SECTOR 03 · THE FOUNDRY (level 2 — preserved)
  // ---------------------------------------------------------------------------
  } else if (level === 2) {
    const fire = mat('#ff5d14', true);
    const emberDim = mat('#b8380c', true);

    box(black, 0, 7.65, 13.02, 8.5, .96, .14);
    sign(root, '03 / THE FOUNDRY · TURBINE CORE', 0, 7.65, 12.92, 8.2, .82, 0, colors[2]);

    for (const side of [-1, 1]) {
      box(black, side * 14.5, 6, 0, .6, 13, 29);
      for (let i = -6; i <= 6; i++) {
        box(emberDim, side * 13.93, 2.2, i * 2, .08, 3.6, .16);
        box(fire, side * 13.91, 7.6, i * 2, .13, 5.4, .32);
        box(steel, side * 13.84, 6, i * 2 + .31, .20, 12, .18);
      }
      for (let j of [-1, 1]) {
        box(night, j * 7, 8.6, side * 14, 14, 5, .54);
        for (let i = 0; i < 7; i++) box(fire, j * (1 + i * 2), 8.6, side * 13.52, 1.35, 3.3, .46);
        for (let k = 0; k < 6; k++) box(black, j * 7, 6.8 + k * .62, side * 13.18, 14, .16, .20);
      }
      for (let j = -2; j <= 2; j++) {
        const x = side * (6 + j * .25);
        cyl(steel, x, 10.1, 0, .30, 27).rotation.x = Math.PI / 2;
      }
      box(emberDim, side * 12.1, .006, 0, 1.35, .008, 24.0);
      for (const z of [-6, 6]) {
        for (const [diam, m] of [[8.2, steel], [7.6, fire], [7.0, black], [2.3, gold]]) {
          ring(m, side * 13.13, 5.5, z, diam, .25, 36).rotation.z = Math.PI / 2;
        }
      }
    }
    ring(steel, 0, .012, 0, 6.2, .18, 36).scaling.y = 0.08;
    ring(floorAccent, 0, .014, 0, 5.8, .07, 36).scaling.y = 0.14;

    box(black, 0, 11.2, 0, 30, .55, 30);
    for (let i = -3; i <= 3; i++) box(steel, 0, 9.6, i * 4, 28, .58, .72);
    merge(root, true);

    const crane = node('crane'); crane.parent = root;
    box(steel, 0, 8.55, 0, 26.8, .42, .85);
    box(black, 0, 8.20, 0, 26.2, .18, .48);
    box(gold, 0, 8.38, .46, 8.4, .09, .06);
    box(gold, 0, 8.38, -.46, 8.4, .09, .06);
    box(night, 3.2, 7.95, 0, 2.2, .52, 1.15);
    box(primary, 3.2, 7.66, 0, .7, .08, .7);
    merge(crane);
    motion.push(t => { crane.position.z = Math.sin(t * 0.22) * 8.5; });

    for (const side of [-1, 1]) {
      for (const z of [-6, 6]) {
        const rotor = node('impeller'); rotor.parent = root; rotor.position.set(side * 13, 5.5, z);
        for (let j = 0; j < 12; j++) {
          const a = j * Math.PI / 6;
          box(steel, 0, 2.28 * Math.cos(a), 2.28 * Math.sin(a), .21, 2.66, .46).rotation.x = a + .23;
          box(fire, -side * .12, 3.28 * Math.cos(a), 3.28 * Math.sin(a), .06, .31, .32).rotation.x = a;
        }
        cyl(black, 0, 0, 0, 1.94, .68).rotation.z = Math.PI / 2;
        cyl(fire, 0, 0, 0, 1.22, .72).rotation.z = Math.PI / 2;
        merge(rotor);
        motion.push((t, s) => {
          const p = s?.pulse || 0;
          rotor.rotation.x = side * t * .46 + z * .5;
          fire.emissiveColor.set(1, .20 + .40 * p, .06);
          sectorLight.intensity = 0.48 + 0.28 * p;
        });
      }
    }

    const embers = node('embers'); embers.parent = root;
    for (let i = 0; i < 28; i++) {
      const side = i % 2 ? 1 : -1;
      const z = -11.5 + (i * 0.85) % 23;
      const y = (i * 1.3) % 7.5;
      box(gold, side * (12.4 + (i % 3) * 0.25), y, z, .07, .14, .07);
    }
    merge(embers);
    motion.push(t => { embers.position.y = (t * 1.4) % 4.0 - 0.5; });

  // ---------------------------------------------------------------------------
  // SECTOR 04 · VERDANT (level 3 — NEW: Orbital Greenhouse)
  // Baked-in architectural audio: 6-channel recessed hydroponic sap pillars,
  // overhead horticultural spectrum grow-arches, and exterior canopy pulse.
  // ---------------------------------------------------------------------------
  } else if (level === 3) {
    const skyMat = mat('#ffffff', true);
    skyMat.diffuseTexture = tex.verdantSky;
    backdrop(skyMat);

    // Overhead conservatory glass roof sky plane
    const domeSky = M.CreatePlane('verdant_roof', { width: 108, height: 108 }, scene);
    domeSky.rotation.x = -Math.PI / 2; domeSky.position.y = 26; domeSky.parent = root;
    domeSky.material = mat('#98e8b8', true); domeSky.material.diffuseTexture = tex.verdantSky;
    domeSky.material.backFaceCulling = false; domeSky.isPickable = false; domeSky.freezeWorldMatrix();

    // Diegetic sector nameplate high in the botanical arch (well clear of exit airlock)
    sign(root, '04 / VERDANT · ORBITAL GREENHOUSE', 0, 7.85, 13.42, 8.6, .82, 0, colors[3]);

    // Materials for organic botanical structures & 6 baked audio-reactive architectural channels
    const bronze = mat('#5c4f3d');
    bronze.diffuseTexture = tex.hullSteel;
    bronze.specularColor = new C(.48, .42, .30);
    bronze.specularPower = 54;
    addRim(bronze, '#72562a', 0.05, 3.4);

    const bark = mat('#4a392c');
    bark.specularColor = new C(.16, .14, .10);
    bark.specularPower = 18;
    const canopyDeep = mat('#1a5735');
    canopyDeep.emissiveColor = new C(.03, .11, .05);
    canopyDeep.specularColor = new C(.16, .28, .18);
    const canopyBright = mat('#329152');
    canopyBright.emissiveColor = new C(.05, .18, .08);
    const canopySun = mat('#64bf5c');
    canopySun.emissiveColor = new C(.09, .24, .09);
    const vineLeaf = mat('#2a844a');
    vineLeaf.emissiveColor = new C(.04, .16, .08);

    // 6 real architectural audio-channel materials:
    // 0..2 = lower/mid/upper chambers inside the side-wall hydroponic pillars
    // 3..5 = overhead grow-light spectrum bars, arch veins & bioluminescent canopy dew-blossoms
    const bioCh = [
      mat('#3dff82', true),
      mat('#7eff6a', true),
      mat('#d4ff7a', true),
      mat('#fff09a', true),
      mat('#52ffb8', true),
      mat('#9eff82', true),
    ];

    // Procedural organic branching tree builder (all geometry merges cleanly into static buckets!)
    function addBranch(x1, y1, z1, x2, y2, z2, rBot, rTop) {
      const dx = x2 - x1, dy = y2 - y1, dz = z2 - z1;
      const len = Math.hypot(dx, dy, dz);
      const b = cyl(bark, (x1 + x2) * .5, (y1 + y2) * .5, (z1 + z2) * .5, rBot * 2, len, rTop * 2, 7);
      const horiz = Math.hypot(dx, dz);
      b.rotation.set(Math.atan2(horiz, dy), Math.atan2(dx, dz), 0);
      return b;
    }
    function addLeafCrown(cx, cy, cz, radius, seed) {
      // Cluster of overlapping angled leaf-frond paddles (organic botanical silhouette, not spheres!)
      const leafMats = [canopyDeep, canopyBright, canopySun];
      for (let i = 0; i < 7; i++) {
        const a = (i / 7) * Math.PI * 2 + seed * 1.3;
        const r = radius * (.22 + ((i * 37) % 10) * .045);
        const yOff = ((i % 3) - 1) * radius * .22;
        const m = leafMats[i % 3];
        const frond = box(m, cx + Math.cos(a) * r, cy + yOff, cz + Math.sin(a) * r,
          radius * (.72 + (i % 2) * .25), .14, radius * (.52 + ((i + 1) % 2) * .22));
        frond.rotation.set(.26 * Math.sin(a + seed), a + .4, .28 * Math.cos(a - seed));
      }
      // Sunlit upper crown sprig
      const top = box(canopySun, cx, cy + radius * .28, cz, radius * .64, .16, radius * .54);
      top.rotation.set(.18, seed * 2.1, -.14);
    }
    function addHangingVine(vx, topY, vz, len, seed) {
      // Tapered hanging stem + alternating angled emerald leaf clusters + glowing dew-pod tip
      const segs = 4;
      const stepY = len / segs;
      for (let s = 0; s < segs; s++) {
        const y = topY - (s + .5) * stepY;
        const swayX = Math.sin(s * 1.1 + seed) * .09;
        const swayZ = Math.cos(s * 1.3 + seed) * .09;
        cyl(vineLeaf, vx + swayX, y, vz + swayZ, .042, stepY * 1.08, .032, 5);
        const leaf = box(s % 2 ? canopyBright : canopyDeep,
          vx + swayX + (s % 2 ? .14 : -.14), y, vz + swayZ, .24, .04, .15);
        leaf.rotation.set(.38, seed + s * 1.4, (s % 2 ? -.45 : .45));
      }
      // Glowing bioluminescent blossom pod at vine tip (audio ch5)
      box(bioCh[5], vx, topY - len - .08, vz, .14, .22, .14).rotation.y = seed;
    }
    function addOrganicTree(tx, tz, scale, seed, inwardSign) {
      // Terraced hexagonal planter & glowing irrigation collar
      cyl(bronze, tx, .95, tz, 3.2 * scale, 1.9, 2.6 * scale, 10);
      ring(bioCh[5], tx, 1.94, tz, 2.75 * scale, .08, 12);
      // Buttress roots gripping the soil bed
      for (let r = 0; r < 4; r++) {
        const ra = r * Math.PI * .5 + seed * .7;
        addBranch(tx + Math.cos(ra) * .95 * scale, 1.85, tz + Math.sin(ra) * .95 * scale,
          tx + Math.cos(ra) * .18 * scale, 2.85, tz + Math.sin(ra) * .18 * scale, .20 * scale, .14 * scale);
      }
      // Gently curved two-segment organic trunk
      const midX = tx + Math.sin(seed) * .35 * scale;
      const midZ = tz + Math.cos(seed) * .28 * scale;
      const topY = 1.9 + 3.4 * scale;
      addBranch(tx, 1.9, tz, midX, 1.9 + 1.8 * scale, midZ, .36 * scale, .26 * scale);
      addBranch(midX, 1.9 + 1.75 * scale, midZ, midX + inwardSign * .22 * scale, topY, midZ - .15 * scale, .26 * scale, .17 * scale);

      // 5 Spreading primary boughs + forked secondary limbs + layered leaf crowns + hanging vines
      for (let b = 0; b < 5; b++) {
        const ba = (b / 5) * Math.PI * 2 + seed;
        const bx = midX + Math.cos(ba) * (1.8 + (b % 2) * .65) * scale;
        const by = topY + (1.2 + (b % 3) * .55) * scale;
        const bz = midZ + Math.sin(ba) * (1.8 + ((b + 1) % 2) * .6) * scale;
        addBranch(midX + inwardSign * .15 * scale, topY - .35 * scale, midZ, bx, by, bz, .15 * scale, .075 * scale);
        addLeafCrown(bx, by + .18, bz, (1.25 + (b % 2) * .32) * scale, seed + b * 1.7);

        // Secondary twig fork rising higher
        const sx = bx + Math.cos(ba + .55) * .95 * scale;
        const sy = by + .85 * scale;
        const sz = bz + Math.sin(ba + .55) * .95 * scale;
        addBranch(bx, by, bz, sx, sy, sz, .075 * scale, .04 * scale);
        addLeafCrown(sx, sy + .12, sz, .92 * scale, seed + b * 2.9);

        // Drape hanging vines from inward-facing boughs for dramatic silhouette depth!
        if (b % 2 === 0) {
          addHangingVine(bx, by - .1, bz, (1.6 + (b % 3) * .55) * scale, seed + b);
        }
      }
      // Crown leader branch & sunlit apex foliage
      addLeafCrown(midX + inwardSign * .15 * scale, topY + 2.1 * scale, midZ, 1.55 * scale, seed + 9.1);
    }

    // Flush inlaid botanical compass & irrigation ring along deck floor
    ring(bronze, 0, .012, 0, 9.2, .18, 48).scaling.y = 0.08;
    ring(floorAccent, 0, .014, 0, 8.7, .07, 48).scaling.y = 0.14;
    for (const side of [-1, 1]) {
      box(floorAccent, side * 12.1, .006, 0, 1.3, .008, 24.0);
    }

    // Soaring cathedral greenhouse ribs + draped overhead ivy festoons (y = 7.4..11.5, above combat sightlines!)
    for (let j = -2; j <= 2; j++) {
      const z = j * 5.6;
      for (const side of [-1, 1]) {
        box(bronze, side * 12.1, 8.7, z, .72, 7.6, .58).rotation.z = side * .74;
        box(bone, side * 11.85, 8.5, z, .22, 6.8, .32).rotation.z = side * .74;
        box(bioCh[4], side * 11.72, 8.4, z, .10, 6.2, .16).rotation.z = side * .74;
        // Organic hanging vines & foliage festoons draping from the upper greenhouse eaves (well clear of sightlines)
        addHangingVine(side * 11.4, 8.55, z + (j % 2 ? .55 : -.55), 1.45 + Math.abs(j % 2) * .45, j * 1.7 + side);
        addLeafCrown(side * 12.6, 7.85, z, 1.05, j * 2.3 + side);
      }
      box(bronze, 0, 11.55, z, 19.6, .62, .68);
      box(black, 0, 10.65, z, 11.8, .28, .92);
      box(bioCh[3], 0, 10.48, z, 10.8, .08, .54);
      // High trailing canopy ivy tendrils along the outer edge of the grow-light racks (y = 9.4..10.5)
      for (const sx of [-5.2, 5.2]) {
        addHangingVine(sx, 10.5, z, 1.15, z + sx);
      }
    }
    box(bronze, 0, 11.75, 0, .85, .55, 28);
    for (const side of [-1, 1]) {
      cyl(steel, side * 7.8, 10.7, 0, .22, 27.2).rotation.x = Math.PI / 2;
    }

    // Side-wall Hydroponic Bio-Pillars (3-tier baked audio EQ) + low perimeter fern beds outside play bounds
    for (const side of [-1, 1]) {
      for (let j = -3; j <= 3; j++) {
        const z = j * 4;
        const px = side * 13.34;
        box(bronze, px, 4.4, z, .46, 6.9, .78);
        box(bioCh[0], px - side * .18, 2.05, z, .16, 1.55, .44);
        box(bioCh[1], px - side * .18, 4.15, z, .16, 1.55, .44);
        box(bioCh[2], px - side * .18, 6.25, z, .16, 1.55, .44);
        for (const ry of [1.2, 3.1, 5.2, 7.1]) {
          box(black, px - side * .08, ry, z, .52, .16, .84);
        }
        // Perimeter lush fern clusters growing along the side sill between pillars (strictly |x| >= 13.3)
        if (j < 3) {
          const fz = z + 2.0;
          for (let f = 0; f < 5; f++) {
            const ang = (f - 2) * .48 + (side < 0 ? 0 : Math.PI);
            const frond = box(f % 2 ? canopyBright : canopyDeep,
              side * 13.42, 1.32 + (f % 2) * .16, fz + (f - 2) * .42, .68, .05, .24);
            frond.rotation.set((f - 2) * .18, ang * .35, side * (.42 + (f % 2) * .18));
          }
        }
      }

      // 5 Full-scale organic branching orbital trees outside the side glass (|x| = 17.6..20.4)
      for (let k = -2; k <= 2; k++) {
        const tz = k * 6.2;
        const tx = side * (17.8 + (Math.abs(k) % 2) * 2.2);
        addOrganicTree(tx, tz, 0.92 + (Math.abs(k) % 2) * .16, k * 1.9 + side * 2.1, -side);
      }
    }
    // 4 Framing organic conservatory trees outside the forward & rear glass (clear of both gates!)
    for (const side of [-1, 1]) {
      for (const ex of [-9.4, 9.4]) {
        addOrganicTree(ex, side * 19.0, 1.02, ex * .7 + side * 3.1, ex > 0 ? -1 : 1);
      }
    }
    merge(root, true);

    // Floating sunlit pollen / bioluminescent spore motes strictly outside the glass (1 draw call)
    const sporeMat = mat('#c8ff9a', true); sporeMat.alpha = .58;
    const spores = node('spores'); spores.parent = root;
    for (let i = 0; i < 40; i++) {
      const a = (i / 40) * Math.PI * 2;
      const rad = 15.8 + (i % 4) * 1.7;
      const y = (i * 1.7) % 12;
      orb(sporeMat, Math.sin(a) * rad, y - 1, Math.cos(a) * rad, .14 + (i % 3) * .06);
    }
    merge(spores);

    // Baked architectural audio update: real pillars, grow-lights, canopy pods & cover strips breathe with bands
    motion.push((t, s) => {
      const bLow = bandAvg(s, 0, 5), bMid = bandAvg(s, 6, 17), bHigh = bandAvg(s, 18, 30);
      const pulse = s?.pulse || 0, bass = s?.bass || 0, hit = s?.hit || 0;

      // Side-wall 3-tier hydroponic pillars act as physical architectural EQ columns
      bioCh[0].emissiveColor.set(.10 + .32 * bLow, .42 + .58 * Math.min(1, bLow + bass * .5), .24 + .32 * pulse);
      bioCh[1].emissiveColor.set(.22 + .52 * bMid, .46 + .54 * Math.min(1, bMid + pulse * .4), .16 + .28 * bMid);
      bioCh[2].emissiveColor.set(.48 + .50 * bHigh, .52 + .46 * Math.min(1, bHigh + hit * .5), .18 + .30 * bHigh);
      // Overhead sunlit grow-lamp bars surge warmly with mid/pulse
      const grow = .55 + .45 * Math.min(1, bMid * .8 + pulse * .65);
      bioCh[3].emissiveColor.set(grow, grow * .92, grow * .58);
      // Vaulted conservatory rib veins & cover nutrient strips
      bioCh[4].emissiveColor.set(.14 + .28 * bHigh, .48 + .50 * pulse, .38 + .42 * bMid);
      bioCh[5].emissiveColor.set(.28 + .48 * pulse, .60 + .40 * Math.min(1, bLow + pulse), .26 + .30 * bHigh);
      if (coverPulseStrip) {
        coverPulseStrip.emissiveColor.set(.18 + .25 * bMid, .55 + .40 * pulse, .32 + .26 * bLow);
      }
      // Gentle orbital spore drift & accent light pulse
      spores.position.y = Math.sin(t * 0.45) * 1.4 + ((t * 0.42) % 4.5) - 1.5;
      spores.rotation.y = t * 0.025;
      sectorLight.intensity = 0.56 + 0.26 * Math.min(1, pulse + bass * .35);
    });

  // ---------------------------------------------------------------------------
  // SECTOR 05 · CRYOVAULT (level 4 — NEW: Glacial Power Plant)
  // Baked-in architectural audio: 6-band superconducting wall capacitor columns,
  // overhead rotating magnetic containment rings & glacial condenser core.
  // ---------------------------------------------------------------------------
  } else if (level === 4) {
    // Proudly mounted header sign in front of north cryo bulkhead (zero z-clipping!)
    box(black, 0, 7.65, 13.02, 8.6, .96, .16);
    sign(root, '05 / CRYOVAULT · GLACIAL PLANT', 0, 7.65, 12.90, 8.2, .82, 0, colors[4]);

    const glacierWall = mat('#5ec2ea', false);
    glacierWall.diffuseTexture = tex.cryoIce;
    glacierWall.emissiveColor = new C(.05, .20, .34);
    glacierWall.specularColor = new C(.65, .90, 1);
    glacierWall.specularPower = 80;
    addRim(glacierWall, '#42c4ff', 0.10, 2.8);

    const frostCore = mat('#ccf8ff', true);
    const subGlow = mat('#1d6896', true);

    // 6 distinct architectural audio-channel materials for the 6 pairs of cryo-capacitor wall bays
    const cryoCh = Array.from({ length: 6 }, () => mat('#68e4ff', true));

    // Flush central cryo-circuit deck ring & octagonal cooling manifold lines
    ring(steel, 0, .012, 0, 7.4, .18, 8).scaling.y = 0.08;
    ring(floorAccent, 0, .014, 0, 6.9, .07, 8).scaling.y = 0.14;
    for (const side of [-1, 1]) {
      // Sub-floor glowing cryo-coolant pipes recessed beneath outer deck grates
      box(subGlow, side * 12.1, .006, 0, 1.35, .008, 24.0);
    }

    // Heavy armored cryo-containment side walls with faceted glacier cooling cells & 6-band columns
    for (const side of [-1, 1]) {
      box(black, side * 14.5, 6, 0, .6, 13, 29);

      // Upper heavy canted titanium containment buttresses curving toward the overhead cryo-core
      for (let j = -3; j <= 3; j++) {
        const z = j * 4;
        box(steel, side * 12.0, 9.2, z, 1.0, 5.4, .64).rotation.z = side * .86;
        box(bone, side * 11.75, 8.95, z, .16, 4.8, .36).rotation.z = side * .86;
      }

      // 6 pairs of physical Cryo-Capacitor Reactor Columns baked into the side walls (z = -10..+10)
      const colZs = [-10, -6, -2, 2, 6, 10];
      for (let i = 0; i < colZs.length; i++) {
        const z = colZs[i];
        const wx = side * 13.72;
        // Recessed faceted glacier ice backing cell
        box(glacierWall, wx + side * .14, 5.0, z, .22, 7.4, 2.8);
        // Twin dark titanium vertical containment fins framing the crystal
        box(black, wx - side * .02, 4.6, z - .95, .36, 7.8, .28);
        box(black, wx - side * .02, 4.6, z + .95, .36, 7.8, .28);
        // Segmented physical superconducting capacitor core inside each bay (driven by cryoCh[i]!)
        cyl(cryoCh[i], wx - side * .18, 4.6, z, .34, 6.2);
        // Cryo-collar rings clamping the column at regular intervals
        for (const ry of [1.8, 3.6, 5.4, 7.2]) {
          ring(steel, wx - side * .18, ry, z, .48, .08, 16);
        }
      }

      // Upper glacial intake bays on ±Z walls (high at y = 6.8..10.6 — dark soot-slate below for bolt contrast!)
      for (const edge of [-1, 1]) {
        box(night, edge * 7, 8.8, side * 14, 14, 5, .54);
        box(glacierWall, edge * 7.2, 8.7, side * 13.56, 11.6, 3.2, .26);
        for (let k = 0; k < 5; k++) {
          box(black, edge * 7, 7.1 + k * .72, side * 13.28, 13.8, .15, .20);
        }
      }
    }

    // Overhead Cryo-Vault ceiling ribs & central superconducting spine conduit (y = 9.6..11.2)
    box(black, 0, 11.4, 0, 30, .6, 30);
    for (let i = -3; i <= 3; i++) box(steel, 0, 10.6, i * 4, 28, .48, .66);
    // Central overhead glowing cryo-plasma busbar (runs full Z length at y = 9.5)
    cyl(frostCore, 0, 9.5, 0, .58, 25.4).rotation.x = Math.PI / 2;
    for (let z = -10; z <= 10; z += 2.5) {
      ring(steel, 0, 9.5, z, 1.05, .14, 20).rotation.x = Math.PI / 2;
    }
    merge(root, true);

    // 3 Rotating Superconducting Magnetic Containment Rings orbiting the overhead cryo-core (y = 9.5)
    for (let j = 0; j < 3; j++) {
      const z = (j - 1) * 6.5;
      const coil = node('cryo_coil'); coil.parent = root; coil.position.set(0, 9.5, z);
      ring(steel, 0, 0, 0, 4.4, .22, 36).rotation.x = Math.PI / 2;
      ring(cryoCh[j * 2], 0, 0, 0, 3.85, .09, 36).rotation.x = Math.PI / 2;
      for (let k = 0; k < 6; k++) {
        const a = k * Math.PI / 3;
        const fin = box(bone, Math.cos(a) * 2.15, Math.sin(a) * 2.15, 0, .48, .16, .42);
        fin.rotation.z = a;
      }
      merge(coil);
      motion.push((t, s) => {
        coil.rotation.z = (j % 2 ? -1 : 1) * (t * 0.45 + j * 1.1) + (j % 2 ? -1 : 1) * (s?.air || 0) * 0.22;
      });
    }

    // Slow-rising sub-zero frost crystals along outer wall vents only (1 draw call)
    const frostMat = mat('#ccf8ff', true); frostMat.alpha = .50;
    const frost = node('frost'); frost.parent = root;
    for (let i = 0; i < 32; i++) {
      const side = i % 2 ? 1 : -1;
      const z = -11.6 + (i * 0.76) % 23.2;
      const y = (i * 1.45) % 8.5;
      box(frostMat, side * (12.45 + (i % 3) * 0.22), y, z, .08, .16, .08).rotation.z = .4;
    }
    merge(frost);

    // Baked architectural audio update: 6 physical wall reactor columns pulse across the spectrum!
    const bandRanges = [[0, 3], [4, 7], [8, 12], [13, 18], [19, 24], [25, 31]];
    motion.push((t, s) => {
      const pulse = s?.pulse || 0, bass = s?.bass || 0, mid = s?.mid || 0, hit = s?.hit || 0;
      for (let i = 0; i < 6; i++) {
        const v = bandAvg(s, bandRanges[i][0], bandRanges[i][1]);
        const energy = Math.min(1, .26 + v * .88 + pulse * .28);
        // Deep sapphire at rest -> blazing arctic-white cyan on peak!
        cryoCh[i].emissiveColor.set(
          .08 + .66 * energy * energy,
          .40 + .58 * energy,
          .68 + .32 * energy
        );
      }
      const coreBoost = Math.min(1, .45 + bass * .45 + pulse * .45 + hit * .25);
      frostCore.emissiveColor.set(.45 + .55 * coreBoost, .82 + .18 * coreBoost, 1);
      subGlow.emissiveColor.set(.06 + .16 * bass, .30 + .38 * pulse, .52 + .36 * mid);
      if (coverPulseStrip) {
        coverPulseStrip.emissiveColor.set(.24 + .38 * mid, .68 + .28 * pulse, .90 + .10 * pulse);
      }
      frost.position.y = ((t * 0.72) % 4.0) - 0.8;
      sectorLight.intensity = 0.50 + 0.30 * Math.min(1, pulse + hit * .3);
    });

  // ---------------------------------------------------------------------------
  // SECTOR 06 · ZENITH (level 5 — preserved, updated banner to 06 / ZENITH)
  // ---------------------------------------------------------------------------
  } else {
    backdrop(mat('#ffffff', true, 'zenith.jpg'));
    const sky = M.CreatePlane('star roof', { width: 110, height: 110 }, scene);
    sky.rotation.x = -Math.PI / 2; sky.position.y = 32; sky.parent = root;
    sky.material = mat('#aaaaff', true, 'zenith.jpg'); sky.material.backFaceCulling = false;
    sky.isPickable = false; sky.freezeWorldMatrix();

    sign(root, '06 / ZENITH · ORBITAL CROWN', 0, 5.7, -13.45, 7.6, .82, Math.PI, colors[5]);

    for (let i = 0; i < 3; i++) {
      ring(i === 1 ? secondary : gold, 0, .013, 0, 8 + i * .42, .055, 64);
    }
    ring(floorAccent, 0, .013, 0, 16.4, .065, 64);
    for (let k = 0; k < 12; k++) {
      const a = k * Math.PI / 6;
      const tick = box(k % 3 === 0 ? gold : floorAccent, Math.sin(a) * 6.1, .014, Math.cos(a) * 6.1, .08, .012, k % 3 === 0 ? 3.8 : 1.6);
      tick.rotation.y = a;
    }

    for (let j = 0; j < 24; j++) {
      const a = j * Math.PI / 12;
      const x = 18 * Math.sin(a), z = 18 * Math.cos(a);
      if (Math.abs(x) < 3) continue;
      const height = 8.5 + 5.2 * Math.abs(Math.cos(3 * a));
      cyl(steel, x, height / 2, z, 1.24, height, .24);
      ring(bone, x, height * .68, z, 1.15, .10, 16);
      orb(gold, x, height + .15, z, .42);
    }

    for (const side of [-1, 1]) {
      for (const z of [-8, 0, 8]) {
        const rib = box(steel, side * 15.8, 2.2, z, 3.8, .38, .48);
        rib.rotation.z = side * .46;
        const accent = box(primary, side * 15.8, 2.42, z, 3.4, .08, .18);
        accent.rotation.z = side * .46;
      }
    }
    merge(root, true);

    for (let j = 0; j < 4; j++) {
      const gyre = node('armillary'); gyre.parent = root; gyre.position.y = 11.4 + j * .4;
      const size = 19 - j * 3.3;
      ring(gold, 0, 0, 0, size, .13, 64);
      ring(primary, 0, .31, 0, size, .048, 64);
      for (let k = 0; k < 16; k++) {
        const a = k * Math.PI / 8;
        box(k % 4 ? bone : secondary, Math.sin(a) * size / 2, 0, Math.cos(a) * size / 2, .23, k % 4 ? .44 : 1.15, .29).rotation.y = a;
      }
      merge(gyre);
      motion.push((t, s) => {
        gyre.rotation.y = t * (j % 2 ? -.24 : .18);
        gyre.rotation.z = .19 + j * .17 + .07 * (s?.bass || 0);
      });
    }

    const mirrorRing = node('mirrors'); mirrorRing.parent = root; mirrorRing.position.y = 12.6;
    for (let k = 0; k < 8; k++) {
      const a = k * Math.PI / 4;
      const mx = Math.sin(a) * 23.0, mz = Math.cos(a) * 23.0;
      const vane = box(steel, mx, (k % 2 ? 1.1 : -0.6), mz, 2.4, .92, .12);
      vane.rotation.set(0.38, a, 0);
      const trim = box(gold, mx, (k % 2 ? 1.58 : -0.12), mz, 2.5, .07, .16);
      trim.rotation.set(0.38, a, 0);
    }
    merge(mirrorRing);
    motion.push((t, s) => {
      mirrorRing.rotation.y = -t * 0.055;
      sectorLight.intensity = 0.62 + 0.22 * (s?.pulse || 0);
    });
  }

  root.setEnabled(false);
  return {
    root,
    update(t, s) {
      const f = .56 + .44 * (s?.pulse || 0);
      primary.emissiveColor.copyFrom(primary.diffuseColor).scaleInPlace(f);
      for (const move of motion) move(t, s);
    }
  };
}
