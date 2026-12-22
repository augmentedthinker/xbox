// PERIHELION • Sectors 02–04 Architecture, Landmarks & Tactical Cover (Neon / Filament)
// All levels share the same local combat origin. Only the active bay renders.
// Preserves exact obstacle footprints & wallDistance() for collision, hitscan and bolts.
const B = BABYLON, M = B.MeshBuilder, V = B.Vector3, C = B.Color3;
export const names = ['Glasshouse', 'Undertow', 'The Foundry', 'Zenith'];
export const colors = ['#95e6ff', '#55ffdf', '#ff9141', '#dd9aff'];
export const obstacles = [
  [],
  [[-5, -3, 4, 1.65, 2.05], [5, -3, 4, 1.65, 2.05], [-8, 5, 2.5, 2, 2.1], [8, 5, 2.5, 2, 2.1]],
  [[-7, -5, 2.4, 3, 2.15], [5, -4, 3, 2, 2.15], [-3, 3, 4, 2, 2.3], [8, 6, 2.4, 3, 2.3]],
  [[-6, 0, 2, 4, 2.1], [6, 0, 2, 4, 2.1], [2.7, 6, 4, 1.7, 1.9], [-2.7, -6, 4, 1.7, 1.9]]
];

// Ray vs a crate, in metres along the supplied direction. Shared by hitscan and bolts.
export function wallDistance(level, p, d, limit = Infinity) {
  for (const [x, z, w, l, h] of obstacles[level]) {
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

// Shared procedural canvas textures per scene (keeps VRAM & draw calls lean)
const texCache = new WeakMap();
function getSharedTextures(scene) {
  let cache = texCache.get(scene);
  if (cache) return cache;

  function makeTex(name, size, draw, uScale = 1, vScale = 1) {
    const t = new B.DynamicTexture(name, { width: size, height: size }, scene, true);
    draw(t.getContext(), size);
    t.update(true);
    t.uScale = uScale;
    t.vScale = vScale;
    t.anisotropicFilteringLevel = 4;
    return t;
  }

  // 1. Machined riveted hull steel (walls, beams, ribs)
  const hullSteel = makeTex('peri_tex_hull_steel', 256, (ctx, s) => {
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

  // 2. Ballistic cover barrier plating (orientation-symmetric coffered armor for all box faces)
  const coverPlate = makeTex('peri_tex_cover_plate', 256, (ctx, s) => {
    ctx.fillStyle = '#6c7d92';
    ctx.fillRect(0, 0, s, s);
    // Symmetric beveled armor coffer grid (reads crisply on both ±X and ±Z faces)
    const pad = 16, mid = s / 2;
    ctx.fillStyle = 'rgba(12,18,28,0.28)';
    ctx.fillRect(pad, pad, mid - pad * 1.5, mid - pad * 1.5);
    ctx.fillRect(mid + pad * 0.5, pad, mid - pad * 1.5, mid - pad * 1.5);
    ctx.fillRect(pad, mid + pad * 0.5, mid - pad * 1.5, mid - pad * 1.5);
    ctx.fillRect(mid + pad * 0.5, mid + pad * 0.5, mid - pad * 1.5, mid - pad * 1.5);
    // Inner metallic highlight bevels
    ctx.strokeStyle = 'rgba(235,245,255,0.26)';
    ctx.lineWidth = 2;
    ctx.strokeRect(pad + 3, pad + 3, mid - pad * 1.5 - 6, mid - pad * 1.5 - 6);
    ctx.strokeRect(mid + pad * 0.5 + 3, pad + 3, mid - pad * 1.5 - 6, mid - pad * 1.5 - 6);
    ctx.strokeRect(pad + 3, mid + pad * 0.5 + 3, mid - pad * 1.5 - 6, mid - pad * 1.5 - 6);
    ctx.strokeRect(mid + pad * 0.5 + 3, mid + pad * 0.5 + 3, mid - pad * 1.5 - 6, mid - pad * 1.5 - 6);
    // Heavy outer structural frame & corner bolts
    ctx.strokeStyle = 'rgba(8,12,20,0.72)';
    ctx.lineWidth = 8;
    ctx.strokeRect(6, 6, s - 12, s - 12);
    ctx.fillStyle = 'rgba(12,18,28,0.68)';
    for (const [rx, ry] of [[24, 24], [s - 24, 24], [24, s - 24], [s - 24, s - 24], [mid, mid]]) {
      ctx.beginPath(); ctx.arc(rx, ry, 4.2, 0, Math.PI * 2); ctx.fill();
    }
  }, 1, 1);

  // 3. Dark grated iron (Foundry magma trenches & Undertow drain strips)
  const grate = makeTex('peri_tex_room_grate', 128, (ctx, s) => {
    ctx.fillStyle = '#0c1018';
    ctx.fillRect(0, 0, s, s);
    ctx.fillStyle = '#333e4e';
    for (let y = 0; y < s; y += 16) ctx.fillRect(0, y, s, 5);
    for (let x = 0; x < s; x += 32) ctx.fillRect(x, 0, 5, s);
  }, 2, 10);

  cache = { hullSteel, coverPlate, grate };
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
  const cyl = (m, x, y, z, diameter, height, diameterTop = diameter) => put(m, M.CreateCylinder('drum', { diameterBottom: diameter, diameterTop, height, tessellation: 20 }, scene), x, y, z);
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

  // Sector-tuned base materials with shared procedural texture & subtle rim-light separation
  const night = mat(['', '#0c1a27', '#111014', '#101428'][level]);
  night.diffuseTexture = tex.hullSteel;
  night.specularPower = 44;

  const steel = mat(['', '#3f6277', '#4a474c', '#586280'][level]);
  steel.diffuseTexture = tex.hullSteel;
  steel.specularColor = new C(.36, .42, .48);
  steel.specularPower = 52;
  addRim(steel, ['', '#1d6b75', '#6e3214', '#4d3a82'][level], 0.05, 3.5);

  const coverMat = mat(['', '#5d8b9e', '#666b7a', '#969fb8'][level]);
  coverMat.diffuseTexture = tex.coverPlate;
  coverMat.specularColor = new C(.38, .42, .48);
  coverMat.specularPower = 48;
  addRim(coverMat, ['', '#2ca0ae', '#6882a0', '#7c62b5'][level], 0.08, 3.0);

  const bone = mat(['', '#b9d6dc', '#c9c2b8', '#dcd6e8'][level]);
  bone.specularPower = 38;

  const black = mat(['', '#050c14', '#08080c', '#070914'][level]);
  const grateMat = mat(['', '#3a6270', '#5a4338', '#48506e'][level]);
  grateMat.diffuseTexture = tex.grate;

  const primary = mat(colors[level], true);
  const secondary = mat(['', '#408cff', '#ff4726', '#67dfff'][level], true);
  const gold = mat('#ffe2a4', true);
  // Muted tactical floor strip so arena deck stays readable without competing with combat FX
  const floorAccent = mat(['', '#258a82', '#9e4d22', '#6a55a8'][level], true);

  const floor = M.CreateGround('arena', { width: 28, height: 28 }, scene);
  floor.material = mat(['', '#b8e8eb', '#cfb8aa', '#d2d4f0'][level], false, 'deck.jpg');
  floor.material.specularColor = new C(.26, .3, .36);
  floor.material.specularPower = 42;
  floor.parent = root;
  floor.isPickable = false;

  // Sector-specific overhead accent PointLight (parented to root; auto-disabled when sector inactive)
  const sectorLight = new B.PointLight(
    `peri_sector_light_${level}`,
    level === 1 ? new V(0, 9.2, 0) : level === 2 ? new V(0, 8.6, 0) : new V(0, 10.2, 2),
    scene
  );
  sectorLight.diffuse = C.FromHexString(['', '#48f0de', '#ff9447', '#cbb2ff'][level]);
  sectorLight.specular = C.FromHexString(['', '#99fff5', '#ffd0a0', '#eef2ff'][level]);
  sectorLight.intensity = level === 1 ? 0.62 : level === 2 ? 0.56 : 0.68;
  sectorLight.range = 28;
  sectorLight.parent = root;

  // ---------------------------------------------------------------------------
  // PERIMETER BULKHEADS & STRUCTURAL RIBS
  // ---------------------------------------------------------------------------
  for (const side of [-1, 1]) {
    const observation = level !== 2;
    const crown = level === 3 && side === 1;
    if (crown) {
      box(night, 0, .5, 14, 28, 1, .56);
      box(steel, 0, 1.02, 13.78, 28, .10, .36);
      box(gold, 0, 1.08, 13.68, 28, .05, .12);
      // Corner crown obelisk piers framing the open cosmic vista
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
      // Foundry lower/mid walls deliberately kept dark soot-iron so orange bolts pop crisply!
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

    // Side sills & heavy rhythmic columns
    box(night, side * 14, .56, 0, .54, 1.15, 28);
    box(secondary, side * 13.65, 1.09, 0, .10, .05, 28);
    for (let j = -3; j <= 3; j++) {
      box(steel, side * 13.68, 5.6, j * 4, .56, 11.3, .42);
      box(black, side * 13.52, .65, j * 4, .68, 1.25, .60);
      box(primary, side * 13.34, 2.3, j * 4, .07, 2.25, .11);
    }
    // Side lane floor guide dashes & outer deck grates
    for (let j = -6; j <= 6; j++) {
      box(floorAccent, side * 2.7, .016, j * 2, .05, .010, 1.72);
    }
    box(grateMat, side * 12.1, .015, 0, 1.9, .012, 24.6);
  }

  // ---------------------------------------------------------------------------
  // SECTOR-STYLED BALLISTIC COVER STRUCTURES (strictly matching obstacles[level]!)
  // ---------------------------------------------------------------------------
  for (const [x, z, w, l, h] of obstacles[level]) {
    // Solid core body strictly inside [w, h, l]
    box(black, x, h * .5, z, w - .04, h - .02, l - .04);
    box(coverMat, x, h * .49, z, w, h * .76, l);
    // Top cap rim (crisp silhouette edge at head/chest height for peaking!)
    box(steel, x, h - .10, z, w, .16, l);
    box(primary, x, h - .04, z, w * .88, .055, l * .88);

    // Armored corner posts
    for (const a of [-1, 1]) {
      for (const b of [-1, 1]) {
        box(bone, x + (w / 2 - .12) * a, h * .49, z + (l / 2 - .12) * b, .24, h * .96, .24);
      }
    }

    // Sector-specific architectural cover motif (flush within footprint)
    if (level === 1) {
      // Undertow: twin recessed ballast pressure cylinders & aqua pressure gauge bands
      const acrossX = w >= l;
      const count = 2;
      for (let k = 0; k < count; k++) {
        const off = (k ? 1 : -1) * (acrossX ? w * .22 : l * .22);
        const cx = acrossX ? x + off : x;
        const cz = acrossX ? z : z + off;
        cyl(steel, cx, h * .52, cz, Math.min(w, l) * .54, h * .82);
        ring(secondary, cx, h * .64, cz, Math.min(w, l) * .56, .045, 20);
      }
    } else if (level === 2) {
      // Foundry: angled cast-iron heat-sink blast fins & cool-steel cap ribs (contrasts orange bolts!)
      for (let j = -2; j <= 2; j++) {
        const fin = box(black, x + j * (w * .16), h * .48, z, .14, h * .54, l + .02);
        fin.rotation.z = -.24;
      }
      box(bone, x, h - .17, z, w + .01, .06, l + .01);
    } else {
      // Zenith: fluted ivory observatory plinth with golden crown rail & central crystal strip
      box(gold, x, h - .14, z, w + .02, .05, l + .02);
      box(secondary, x, h * .48, z, w + .02, .12, l * .34);
      box(secondary, x, h * .48, z, w * .34, .12, l + .02);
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

  // ---------------------------------------------------------------------------
  // SECTOR 02 · UNDERTOW (Abyssal Pressure Gallery)
  // ---------------------------------------------------------------------------
  if (level === 1) {
    backdrop(mat('#a8f4ff', true, 'undertow.jpg'));

    // Diegetic sector nameplate high in the vaulted arch (clear breathing room above exit gate)
    sign(root, '02 / UNDERTOW · ABYSSAL DECK', 0, 7.65, 13.45, 7.8, .82, 0, colors[1]);

    // Central flush inlaid pressure-hatch deck ring (flat at y = 0.012, zero trip curb)
    ring(floorAccent, 0, .012, 0, 9.6, .08, 48).scaling.y = 0.14;
    ring(steel, 0, .012, 0, 10.1, .20, 48).scaling.y = 0.08;

    // Side-wall vertical hydro-ballast glass columns & riveted collar flanges (flush at ±13.45)
    const ballastGlow = mat('#32ffd0', true);
    ballastGlow.alpha = 0.42;
    for (const side of [-1, 1]) {
      for (const z of [-8, 0, 8]) {
        cyl(ballastGlow, side * 13.42, 4.4, z, .48, 6.6);
        for (const y of [1.4, 4.4, 7.4]) {
          ring(steel, side * 13.42, y, z, .58, .09, 18);
        }
      }
      // Exterior abyssal floodlight pylons outside the pressure glass (deep parallax!)
      for (const z of [-10, 10]) {
        cyl(black, side * 20.5, 4.5, z, 1.1, 16);
        box(steel, side * 19.6, 7.8, z, 1.4, .55, .9);
        orb(primary, side * 19.0, 7.6, z, .62);
      }
    }

    // Ribbed vaulted pressure ceiling & overhead observation domes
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

    // Translucent bioluminescent medusae drifting around the exterior abyss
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

    // Rising deep-sea bubble curtains outside the glass (1 draw call, zero arena clutter!)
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
  // SECTOR 03 · THE FOUNDRY (Orbital Plasma Forge)
  // ---------------------------------------------------------------------------
  } else if (level === 2) {
    // High-contrast molten accent kept above eye level & in narrow outer slits so
    // orange enemy plasma bolts stay super legible across the mid-arena!
    const fire = mat('#ff5d14', true);
    const emberDim = mat('#b8380c', true);

    // Proudly mounted in front of the furnace louvers (z = 12.92) with solid backing so zero z-clipping
    box(black, 0, 7.65, 13.02, 8.5, .96, .14);
    sign(root, '03 / THE FOUNDRY · TURBINE CORE', 0, 7.65, 12.92, 8.2, .82, 0, colors[2]);

    for (const side of [-1, 1]) {
      box(black, side * 14.5, 6, 0, .6, 13, 29);
      // Narrow molten furnace slots kept upper-wall (y = 5.4..10.4) to preserve combat contrast below
      for (let i = -6; i <= 6; i++) {
        box(emberDim, side * 13.93, 2.2, i * 2, .08, 3.6, .16);
        box(fire, side * 13.91, 7.6, i * 2, .13, 5.4, .32);
        box(steel, side * 13.84, 6, i * 2 + .31, .20, 12, .18);
      }
      // High slag-furnace upper windows on ±Z walls
      for (let j of [-1, 1]) {
        box(night, j * 7, 8.6, side * 14, 14, 5, .54);
        for (let i = 0; i < 7; i++) box(fire, j * (1 + i * 2), 8.6, side * 13.52, 1.35, 3.3, .46);
        for (let k = 0; k < 6; k++) box(black, j * 7, 6.8 + k * .62, side * 13.18, 14, .16, .20);
      }
      // Overhead coolant / molten feed manifolds
      for (let j = -2; j <= 2; j++) {
        const x = side * (6 + j * .25);
        cyl(steel, x, 10.1, 0, .30, 27).rotation.x = Math.PI / 2;
      }
      // Sub-floor glowing forge channels recessed under the outer grates (|x| = 12.1)
      box(emberDim, side * 12.1, .006, 0, 1.35, .008, 24.0);
      // Twin massive furnace turbine housings
      for (const z of [-6, 6]) {
        for (const [diam, m] of [[8.2, steel], [7.6, fire], [7.0, black], [2.3, gold]]) {
          ring(m, side * 13.13, 5.5, z, diam, .25, 36).rotation.z = Math.PI / 2;
        }
      }
    }
    // Central flush inlaid foundry deck inspection ring (sized inside cover clearance, flat y)
    ring(steel, 0, .012, 0, 6.2, .18, 36).scaling.y = 0.08;
    ring(floorAccent, 0, .014, 0, 5.8, .07, 36).scaling.y = 0.14;

    box(black, 0, 11.2, 0, 30, .55, 30);
    for (let i = -3; i <= 3; i++) box(steel, 0, 9.6, i * 4, 28, .58, .72);
    merge(root, true);

    // Overhead traversing forge crane bridge (high at y = 8.45 — dramatic motion, zero interference!)
    const crane = node('crane'); crane.parent = root;
    box(steel, 0, 8.55, 0, 26.8, .42, .85);
    box(black, 0, 8.20, 0, 26.2, .18, .48);
    box(gold, 0, 8.38, .46, 8.4, .09, .06);
    box(gold, 0, 8.38, -.46, 8.4, .09, .06);
    // Suspended trolley carriage
    box(night, 3.2, 7.95, 0, 2.2, .52, 1.15);
    box(primary, 3.2, 7.66, 0, .7, .08, .7);
    merge(crane);
    motion.push(t => { crane.position.z = Math.sin(t * 0.22) * 8.5; });

    // Four rotating twin furnace impellers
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

    // Rising forge embers confined near the side-wall vents (1 draw call)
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
  // SECTOR 04 · ZENITH (Open Celestial Crown — Boss Arena)
  // ---------------------------------------------------------------------------
  } else {
    backdrop(mat('#ffffff', true, 'zenith.jpg'));
    const sky = M.CreatePlane('star roof', { width: 110, height: 110 }, scene);
    sky.rotation.x = -Math.PI / 2; sky.position.y = 32; sky.parent = root;
    sky.material = mat('#aaaaff', true, 'zenith.jpg'); sky.material.backFaceCulling = false;
    sky.isPickable = false; sky.freezeWorldMatrix();

    sign(root, '04 / ZENITH · ORBITAL CROWN', 0, 5.7, -13.45, 7.6, .82, Math.PI, colors[3]);

    // Grand Celestial Astrolabe Floor Compass (flat at y = 0.012..0.018 — clear boss-fight orientation!)
    for (let i = 0; i < 3; i++) {
      ring(i === 1 ? secondary : gold, 0, .013, 0, 8 + i * .42, .055, 64);
    }
    ring(floorAccent, 0, .013, 0, 16.4, .065, 64);
    for (let k = 0; k < 12; k++) {
      const a = k * Math.PI / 6;
      const tick = box(k % 3 === 0 ? gold : floorAccent, Math.sin(a) * 6.1, .014, Math.cos(a) * 6.1, .08, .012, k % 3 === 0 ? 3.8 : 1.6);
      tick.rotation.y = a;
    }

    // Outer orbital spire colonnade with sculpted crown capitals & gold beacon finials
    for (let j = 0; j < 24; j++) {
      const a = j * Math.PI / 12;
      const x = 18 * Math.sin(a), z = 18 * Math.cos(a);
      if (Math.abs(x) < 3) continue;
      const height = 8.5 + 5.2 * Math.abs(Math.cos(3 * a));
      cyl(steel, x, height / 2, z, 1.24, height, .24);
      ring(bone, x, height * .68, z, 1.15, .10, 16);
      orb(gold, x, height + .15, z, .42);
    }

    // Sculpted outward buttress ribs anchoring the deck to the outer spire ring
    for (const side of [-1, 1]) {
      for (const z of [-8, 0, 8]) {
        const rib = box(steel, side * 15.8, 2.2, z, 3.8, .38, .48);
        rib.rotation.z = side * .46;
        const accent = box(primary, side * 15.8, 2.42, z, 3.4, .08, .18);
        accent.rotation.z = side * .46;
      }
    }
    merge(root, true);

    // Rotating celestial armillary rings overhead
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

    // High-altitude orbiting solar-mirror collector wings (y = 12.6, well above combat horizon!)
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
