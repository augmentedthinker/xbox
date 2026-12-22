import {wallDistance} from './rooms.js?v=10'
// PERIHELION • 09 — Combat System (6 sectors, 18 waves, +30% bolt damage, anti-deadlock Regent)
// Wave director, four distinct solar-observatory drone archetypes with expressive visors/faces,
// multi-stage charge & damage tells, dodgeable plasma bolts, hitscan magnetism, and instanced FX.

export function createCombat(scene) {
  const B = globalThis.BABYLON;
  if (!B) throw new Error("BABYLON global is required before createCombat(scene).");

  // Six sectors, 18 waves. Regent appears strictly in index 5 (Zenith) Wave 3.
  // Every wave caps simultaneous hostiles at <= 8.
  const routes = [
    ['ssss', 'ststs', 'swttws'],       // 0 Glasshouse (15) — clear solar arc, learn counters & strafing
    ['stwts', 'wttssw', 'twswtwt'],    // 1 Undertow   (18) — barrier crossfire & twin Warden lanes
    ['stwtts', 'wsttswt', 'twtwtws'],  // 2 Foundry    (20) — rear flank ambushes & triple Warden push
    ['tsswtt', 'swtwsts', 'wtwsstwt'], // 3 Verdant    (21) — elevated canopy sweeps & 8-drone pincer
    ['wtstwst', 'ttwtwtw', 'wtwttwst'],// 4 Cryovault  (22) — layered Warden phalanx & flanking suppression
    ['wtstwt', 'wtwtwtw', 'tsrst'],    // 5 Zenith     (18) — honor guard gauntlet + Regent boss finale
  ].map(bay => bay.map(row => Array.from(row, c => ({ s: 'scout', t: 'striker', w: 'warden', r: 'regent' })[c])));
  let level = 0, WAVE_PLANS = routes[0], TOTAL_HOSTILES = 15;

  // Observatory safe flight volume (walls at ±14, floor 0, ceiling 9).
  const BOUNDS = { minX: -11.8, maxX: 11.8, minZ: -11.6, maxZ: 11.4, minY: 1.55, maxY: 6.1 };
  const BOLT_LIMITS = { x: 13.85, z: 13.85, minY: 0.08, maxY: 8.85 };

  // Palette aligned with Glasshouse & four-sector read: crisp ceramic, deep obsidian faces, vivid accents.
  const COL = {
    bone: new B.Color4(0.94, 0.915, 0.87, 1),
    boneWarm: new B.Color4(0.96, 0.90, 0.78, 1),
    boneShade: new B.Color4(0.76, 0.74, 0.70, 1),
    obsidian: new B.Color4(0.055, 0.068, 0.09, 1),
    graphite: new B.Color4(0.135, 0.155, 0.19, 1),
    graphiteMid: new B.Color4(0.24, 0.275, 0.33, 1),
    steel: new B.Color4(0.46, 0.51, 0.58, 1),
    orange: new B.Color4(1.0, 0.35, 0.10, 1),
    crimson: new B.Color4(0.96, 0.18, 0.26, 1),
    amber: new B.Color4(1.0, 0.68, 0.18, 1),
    gold: new B.Color4(0.96, 0.80, 0.38, 1),
    ice: new B.Color4(0.42, 0.91, 1.0, 1),
    violet: new B.Color4(0.68, 0.45, 0.98, 1),
    hotWhite: new B.Color4(1.0, 0.98, 0.94, 1),
    darkCollar: new B.Color4(0.09, 0.05, 0.06, 1),
  };

  // --- Shared Materials (created once, zero per-frame allocations) ---
  const matHull = new B.StandardMaterial("peri_combat_hull", scene);
  matHull.diffuseColor = new B.Color3(1, 1, 1);
  // Crisp emissive lift keeps bone ceramic & dark visors legible even when backlit by the +Z star.
  matHull.emissiveColor = new B.Color3(0.27, 0.28, 0.32);
  matHull.specularColor = new B.Color3(0.66, 0.63, 0.58);
  matHull.specularPower = 40;
  matHull.backFaceCulling = true;

  function makeUnlitMat(name, r, g, b, alpha = 1) {
    const m = new B.StandardMaterial(name, scene);
    m.disableLighting = true;
    m.emissiveColor = new B.Color3(r, g, b);
    m.diffuseColor = new B.Color3(0, 0, 0);
    m.specularColor = new B.Color3(0, 0, 0);
    if (alpha < 1) m.alpha = alpha;
    return m;
  }

  // Distinct per-archetype idle optic/face materials so silhouettes read instantly at a glance
  const matCoreScout = makeUnlitMat("peri_core_ice", 0.36, 0.92, 1.0);
  const matCoreStriker = makeUnlitMat("peri_core_striker", 1.0, 0.24, 0.46);
  const matCoreWarden = makeUnlitMat("peri_core_warden", 0.62, 0.86, 1.0);
  const matCoreRegent = makeUnlitMat("peri_core_regent", 0.82, 0.52, 1.0);
  const matCoreRegentRage = makeUnlitMat("peri_core_regent_rage", 1.0, 0.20, 0.14);

  // Universal combat state materials (same visual language across every sector & drone)
  const matCoreCharge = makeUnlitMat("peri_core_charge", 1.0, 0.48, 0.08);
  const matCoreImminent = makeUnlitMat("peri_core_imminent", 1.0, 0.92, 0.55);
  const matCoreDamaged = makeUnlitMat("peri_core_damaged", 1.0, 0.28, 0.12);
  const matCoreFlash = makeUnlitMat("peri_core_flash", 1.0, 1.0, 1.0);
  const matCoreStun = makeUnlitMat("peri_core_stun", 0.32, 0.94, 1.0);

  const matTelegraph = makeUnlitMat("peri_telegraph", 1.0, 0.50, 0.10, 0.88);
  const matTelegraphHot = makeUnlitMat("peri_telegraph_hot", 1.0, 0.94, 0.68, 0.98);
  const matTelegraphCone = makeUnlitMat("peri_telegraph_cone", 1.0, 0.42, 0.08, 0.30);
  const matTelegraphConeHot = makeUnlitMat("peri_telegraph_cone_hot", 1.0, 0.88, 0.46, 0.48);

  const matCrownOuter = makeUnlitMat("peri_crown_outer", 0.72, 0.86, 1.0);
  const matCrownMid = makeUnlitMat("peri_crown_mid", 1.0, 0.44, 0.12);
  const matCrownRage = makeUnlitMat("peri_crown_rage", 1.0, 0.16, 0.12);

  const matBolt = makeUnlitMat("peri_bolt_unlit", 1.0, 1.0, 1.0);
  const matTrailCyan = makeUnlitMat("peri_trail_cyan", 0.34, 0.94, 1.0, 0.82);
  matTrailCyan.alphaMode = B.Engine.ALPHA_ADD;
  const matTrailCrimson = makeUnlitMat("peri_trail_crimson", 1.0, 0.24, 0.48, 0.84);
  matTrailCrimson.alphaMode = B.Engine.ALPHA_ADD;
  const matTrailAmber = makeUnlitMat("peri_trail_amber", 1.0, 0.62, 0.14, 0.88);
  matTrailAmber.alphaMode = B.Engine.ALPHA_ADD;
  const matTrailViolet = makeUnlitMat("peri_trail_violet", 0.94, 0.42, 1.0, 0.88);
  matTrailViolet.alphaMode = B.Engine.ALPHA_ADD;
  const matPulsePop = makeUnlitMat("peri_pulse_pop", 0.45, 0.96, 1.0, 0.90);
  matPulsePop.alphaMode = B.Engine.ALPHA_ADD;
  const matSpark = makeUnlitMat("peri_spark_unlit", 1.0, 0.62, 0.18);
  const matSparkRage = makeUnlitMat("peri_spark_rage", 1.0, 0.28, 0.20);
  const matSmoke = makeUnlitMat("peri_smoke_unlit", 0.12, 0.12, 0.15, 0.56);
  const matShock = makeUnlitMat("peri_shock_unlit", 1.0, 0.78, 0.36, 0.72);
  matShock.alphaMode = B.Engine.ALPHA_ADD;
  const matShockRage = makeUnlitMat("peri_shock_rage", 1.0, 0.28, 0.22, 0.76);
  matShockRage.alphaMode = B.Engine.ALPHA_ADD;
  const matShockCyan = makeUnlitMat("peri_shock_cyan", 0.38, 0.94, 1.0, 0.78);
  matShockCyan.alphaMode = B.Engine.ALPHA_ADD;
  const matShockCrimson = makeUnlitMat("peri_shock_crimson", 1.0, 0.26, 0.46, 0.78);
  matShockCrimson.alphaMode = B.Engine.ALPHA_ADD;
  const matShockViolet = makeUnlitMat("peri_shock_violet", 0.88, 0.46, 1.0, 0.82);
  matShockViolet.alphaMode = B.Engine.ALPHA_ADD;

  // --- Geometry Baking Helpers (vertex-colored merged master templates) ---
  function paintMesh(mesh, color4) {
    const positions = mesh.getVerticesData(B.VertexBuffer.PositionKind);
    if (!positions) return mesh;
    const count = positions.length / 3;
    const colors = new Float32Array(count * 4);
    for (let i = 0; i < count; i++) {
      const o = i * 4;
      colors[o] = color4.r;
      colors[o + 1] = color4.g;
      colors[o + 2] = color4.b;
      colors[o + 3] = color4.a;
    }
    mesh.setVerticesData(B.VertexBuffer.ColorKind, colors, true);
    return mesh;
  }

  function configureNonInteractive(mesh) {
    mesh.isPickable = false;
    mesh.checkCollisions = false;
    return mesh;
  }

  function mergeTemplate(name, parts, material, useVertexColors = true) {
    for (const p of parts) p.computeWorldMatrix(true);
    const merged = B.Mesh.MergeMeshes(parts, true, true, undefined, false, false);
    merged.name = name;
    merged.material = material;
    merged.useVertexColors = useVertexColors;
    merged.alwaysSelectAsActiveMesh = false;
    configureNonInteractive(merged);
    merged.setEnabled(false);
    return merged;
  }

  // Helper to orient a cylinder along +Z easily
  function zCyl(opts, x, y, z, col, parts) {
    const m = B.MeshBuilder.CreateCylinder("p", opts, scene);
    m.rotation.x = Math.PI * 0.5;
    m.position.set(x, y, z);
    parts.push(paintMesh(m, col));
    return m;
  }

  function box(w, h, d, x, y, z, rx, ry, rz, col, parts) {
    const m = B.MeshBuilder.CreateBox("p", { width: w, height: h, depth: d }, scene);
    m.position.set(x, y, z);
    if (rx || ry || rz) m.rotation.set(rx, ry, rz);
    parts.push(paintMesh(m, col));
    return m;
  }

  // =========================================================================
  // 1. SCOUT — "Heliostat Moth" (round owl/cyclops face, swept bunny/antenna ears)
  // =========================================================================
  function buildScoutHullTemplate() {
    const parts = [];
    // Crisp spherical-egg bone carapace with slightly arched crest
    const helm = B.MeshBuilder.CreateSphere("p", { diameterX: 0.92, diameterY: 0.68, diameterZ: 0.88, segments: 12 }, scene);
    helm.position.set(0, 0.04, -0.02);
    parts.push(paintMesh(helm, COL.bone));

    // Dark recessed obsidian faceplate so the single cyclops lens pops hard
    const mask = B.MeshBuilder.CreateSphere("p", { diameterX: 0.72, diameterY: 0.42, diameterZ: 0.34, segments: 10 }, scene);
    mask.position.set(0, 0.02, 0.33);
    parts.push(paintMesh(mask, COL.obsidian));

    // Clean graphite helmet brow framing the dark visor (replaces boxy tan bar)
    box(0.62, 0.06, 0.22, 0, 0.23, 0.30, 0.16, 0, 0, COL.graphiteMid, parts);
    // Subtle chin sensor lip
    box(0.36, 0.065, 0.20, 0, -0.19, 0.30, -0.14, 0, 0, COL.graphiteMid, parts);

    // Expressive protruding optic bezel ring
    zCyl({ diameterTop: 0.32, diameterBottom: 0.38, height: 0.18, tessellation: 14 }, 0, 0.02, 0.41, COL.graphiteMid, parts);

    // Retaining rings, a recessed aperture and paired glints in the optic.
    for(const [diameter,z,c] of [[.308,.496,COL.steel],[.281,.505,COL.obsidian],[.265,.509,COL.ice]]){
      zCyl({diameter,height:.012,tessellation:24},0,.02,z,c,parts);
    }
    zCyl({diameter:.119,height:.019,tessellation:24},0,.02,.57,COL.obsidian,parts);
    zCyl({diameter:.052,height:.006,tessellation:12},.034,.055,.582,COL.hotWhite,parts);
    zCyl({diameter:.018,height:.006,tessellation:10},-.019,-.011,.582,COL.ice,parts);
    for (const side of [-1,1]){
      zCyl({diameter:.096,height:.034,tessellation:12},side*.435,-.1,.31,COL.steel,parts);
      zCyl({diameter:.07,height:.04,tessellation:12},side*.435,-.1,.316,COL.obsidian,parts);
      zCyl({diameter:.043,height:.044,tessellation:12},side*.435,-.1,.318,COL.amber,parts);
      for(let j=0;j<4;j++)box(.011,.04,.016,side*(.177+.031*j),.24,.412,.16,0,0,j===0?COL.orange:COL.obsidian,parts);
      for(let j=0;j<3;j++)box(.06,.015,.096,side*(.281+.008*j),.46+j*.033,-.08-j*.009,-.26,0,-side*.24,COL.steel,parts);
      box(.10,.061,.116,side*.343,.696,-.148,-.26,0,-side*.24,COL.ice,parts);
      box(.25,.018,.35,side*.572,.065,-.08,.08,side*.26,-side*.24,COL.graphite,parts);
      for(let j=0;j<4;j++)box(.021,.019,.28,side*(.5+.042*j),.094-j*.009,-.074,.08,side*.26,-side*.24,COL.steel,parts);
      box(.19,.02,.105,side*.61,-.04,.022,.08,side*.26,-side*.24,COL.orange,parts);
    }
    // Swept moth/ear wings + tall tilted radar antennae for instant "Scout" silhouette
    for (const side of [-1, 1]) {
      box(0.46, 0.085, 0.48, side * 0.56, 0.02, -0.08, 0.08, side * 0.26, -side * 0.24, COL.boneShade, parts);
      box(0.14, 0.10, 0.40, side * 0.78, 0.06, -0.13, 0.08, side * 0.26, -side * 0.24, COL.ice, parts);
      // Cheek sensor pod
      box(0.12, 0.12, 0.26, side * 0.42, -0.10, 0.18, 0, side * 0.2, 0, COL.graphite, parts);
      // Upright curved-feel antenna ear
      box(0.055, 0.44, 0.09, side * 0.28, 0.46, -0.08, -0.26, 0, -side * 0.24, COL.graphiteMid, parts);
      box(0.075, 0.11, 0.11, side * 0.34, 0.66, -0.14, -0.26, 0, -side * 0.24, COL.orange, parts);
    }

    // Small rear thruster pod
    zCyl({ diameterTop: 0.34, diameterBottom: 0.24, height: 0.28, tessellation: 10 }, 0, -0.04, -0.46, COL.graphite, parts);
    return mergeTemplate("peri_tpl_scout_hull", parts, matHull);
  }

  function buildScoutVisorTemplate() {
    // Expressive large cyclops lens + subtle twin side cheek pips
    const parts = [];
    const eye = B.MeshBuilder.CreateSphere("p", { diameterX: 0.24, diameterY: 0.24, diameterZ: 0.14, segments: 10 }, scene);
    eye.position.set(0, 0.02, 0.50);
    parts.push(eye);
    for (const side of [-1, 1]) {
      const pip = B.MeshBuilder.CreateBox("p", { width: 0.10, height: 0.045, depth: 0.06 }, scene);
      pip.position.set(side * 0.24, -0.02, 0.44);
      pip.rotation.z = side * 0.22;
      parts.push(pip);
    }
    return mergeTemplate("peri_tpl_scout_visor", parts, matCoreScout, false);
  }

  function buildScoutRingTemplate() {
    const parts = [];
    // Hover-gimbal halo mounted cleanly below the faceplate so the cyclops visor stays 100% open
    const torus = B.MeshBuilder.CreateTorus("p", { diameter: 1.56, thickness: 0.042, tessellation: 28 }, scene);
    torus.position.y = -0.34;
    torus.rotation.x = 0.14;
    parts.push(paintMesh(torus, COL.graphiteMid));

    for (let i = 0; i < 4; i++) {
      const ang = (i * Math.PI) / 2;
      const node = B.MeshBuilder.CreateBox("p", { width: 0.10, height: 0.10, depth: 0.10 }, scene);
      node.position.set(Math.cos(ang) * 0.78, -0.34 - Math.sin(ang) * 0.78 * Math.sin(0.14), Math.sin(ang) * 0.78 * Math.cos(0.14));
      node.rotation.z = Math.PI * 0.25;
      parts.push(paintMesh(node, i % 2 === 0 ? COL.ice : COL.orange));
    }
    return mergeTemplate("peri_tpl_scout_ring", parts, matHull);
  }

  // =========================================================================
  // 2. STRIKER — "Corona Mantis" (angular scowl face, swept razor V-wings, twin mandibles)
  // =========================================================================
  function buildStrikerHullTemplate() {
    const parts = [];
    // Narrow armored arrowhead torso
    const nose = B.MeshBuilder.CreateCylinder("p", { diameterTop: 0.14, diameterBottom: 0.62, height: 1.12, tessellation: 4 }, scene);
    nose.rotation.x = Math.PI * 0.5;
    nose.rotation.z = Math.PI * 0.25;
    nose.scaling.set(1.15, 1.0, 0.72);
    nose.position.set(0, 0.04, -0.02);
    parts.push(paintMesh(nose, COL.bone));

    // Recessed obsidian angry visor faceplate
    box(0.58, 0.24, 0.32, 0, 0.02, 0.28, 0.16, 0, 0, COL.obsidian, parts);
    // Sharp overhanging V-brow hood for unmistakable hunter scowl
    for (const side of [-1, 1]) {
      box(0.38, 0.085, 0.38, side * 0.19, 0.15, 0.30, 0.12, -side * 0.18, -side * 0.36, COL.bone, parts);
      // Forward predator mandible / twin cannon lance
      box(0.11, 0.13, 0.76, side * 0.29, -0.14, 0.34, 0.06, -side * 0.08, 0, COL.graphite, parts);
      box(0.06, 0.07, 0.28, side * 0.29, -0.12, 0.66, 0.06, -side * 0.08, 0, COL.crimson, parts);

      // Swept high dihedral razor wing blades (distinct tall V silhouette!)
      box(0.84, 0.07, 0.40, side * 0.56, 0.18, -0.14, -0.14, -side * 0.42, side * 0.52, COL.bone, parts);
      box(0.76, 0.08, 0.11, side * 0.54, 0.20, 0.05, -0.14, -side * 0.42, side * 0.52, COL.orange, parts);
      // Lower counter-blade fang
      box(0.46, 0.055, 0.28, side * 0.40, -0.22, -0.06, 0.12, -side * 0.28, -side * 0.44, COL.graphiteMid, parts);
    }

    // Center jaw spine
    box(0.24, 0.18, 0.48, 0, -0.16, 0.12, -0.14, 0, 0, COL.graphite, parts);
    // Dorsal dorsal fin crest
    box(0.08, 0.34, 0.58, 0, 0.26, -0.22, -0.35, 0, 0, COL.crimson, parts);

    return mergeTemplate("peri_tpl_striker_hull", parts, matHull);
  }

  function buildStrikerVisorTemplate() {
    // Fierce angled twin slit optics (scowling chevron eyes!) + tiny central nose spark
    const parts = [];
    for (const side of [-1, 1]) {
      const slit = B.MeshBuilder.CreateBox("p", { width: 0.24, height: 0.072, depth: 0.10 }, scene);
      slit.position.set(side * 0.16, 0.03, 0.46);
      slit.rotation.set(0, -side * 0.16, -side * 0.36);
      parts.push(slit);
    }
    const core = B.MeshBuilder.CreateBox("p", { width: 0.09, height: 0.11, depth: 0.11 }, scene);
    core.position.set(0, -0.06, 0.47);
    core.rotation.z = Math.PI * 0.25;
    parts.push(core);
    return mergeTemplate("peri_tpl_striker_visor", parts, matCoreStriker, false);
  }

  function buildStrikerRingTemplate() {
    // Turbine blade-ring mounted cleanly behind the fuselage so it never clips the V-brow
    const parts = [];
    const ring = B.MeshBuilder.CreateTorus("p", { diameter: 1.24, thickness: 0.048, tessellation: 24 }, scene);
    ring.rotation.x = Math.PI * 0.5;
    ring.position.z = -0.34;
    parts.push(paintMesh(ring, COL.crimson));
    for (let i = 0; i < 4; i++) {
      const a = (i * Math.PI) / 2;
      const fin = B.MeshBuilder.CreateBox("p", { width: 0.08, height: 0.22, depth: 0.14 }, scene);
      fin.position.set(Math.cos(a) * 0.64, Math.sin(a) * 0.64, -0.34);
      fin.rotation.z = a + Math.PI * 0.5;
      parts.push(paintMesh(fin, i % 2 === 0 ? COL.orange : COL.graphiteMid));
    }
    return mergeTemplate("peri_tpl_striker_ring", parts, matHull);
  }

  // =========================================================================
  // 3. WARDEN — "Perihelion Lantern Sentinel" (broad shoulder shields, stern tri-optic face)
  // =========================================================================
  function buildWardenHullTemplate() {
    const parts = [];
    // Tall octagonal armored monolith torso
    const crown = B.MeshBuilder.CreateCylinder("p", { diameterTop: 0.62, diameterBottom: 1.18, height: 0.40, tessellation: 8 }, scene);
    crown.position.y = 0.42;
    parts.push(paintMesh(crown, COL.bone));

    const mid = B.MeshBuilder.CreateCylinder("p", { diameter: 0.94, height: 0.52, tessellation: 8 }, scene);
    parts.push(paintMesh(mid, COL.obsidian));

    const chin = B.MeshBuilder.CreateCylinder("p", { diameterTop: 1.12, diameterBottom: 0.54, height: 0.36, tessellation: 8 }, scene);
    chin.position.y = -0.38;
    parts.push(paintMesh(chin, COL.boneShade));

    // Broad armored command brow & notched crest (cleanly above the tri-optic visor)
    box(0.88, 0.11, 0.26, 0, 0.23, 0.44, 0, 0, 0, COL.orange, parts);
    box(0.26, 0.26, 0.30, 0, 0.62, 0.08, -0.14, 0, 0, COL.bone, parts);
    box(0.10, 0.30, 0.20, 0, 0.70, 0.16, -0.14, 0, 0, COL.gold, parts);

    // Lower furnace jaw grille
    for (let j = -1; j <= 1; j++) {
      box(0.08, 0.18, 0.18, j * 0.16, -0.28, 0.45, 0, 0, 0, COL.graphiteMid, parts);
    }

    // Four monumental floating shield pylons bracketing the body (wide square sentinel read!)
    for (const sx of [-1, 1]) {
      for (const sz of [-1, 1]) {
        const px = sx * (sz > 0 ? 0.86 : 0.68);
        const pz = sz * 0.36;
        box(0.24, 0.92, 0.32, px, 0, pz, 0, sx * sz * 0.26, -sx * 0.08, sz > 0 ? COL.bone : COL.graphiteMid, parts);
        box(0.28, 0.12, 0.36, px, 0.34, pz, 0, sx * sz * 0.26, -sx * 0.08, COL.orange, parts);
        box(0.28, 0.10, 0.36, px, -0.34, pz, 0, sx * sz * 0.26, -sx * 0.08, COL.graphite, parts);
      }
    }

    return mergeTemplate("peri_tpl_warden_hull", parts, matHull);
  }

  function buildWardenVisorTemplate() {
    // Calm stern horizontal triad of glowing optics + lower furnace slit mouth
    const parts = [];
    for (let j = -1; j <= 1; j++) {
      const eye = B.MeshBuilder.CreateBox("p", { width: j === 0 ? 0.22 : 0.15, height: j === 0 ? 0.14 : 0.10, depth: 0.12 }, scene);
      eye.position.set(j * 0.26, 0.06, 0.50);
      eye.rotation.y = j * 0.14;
      parts.push(eye);
    }
    const mouth = B.MeshBuilder.CreateBox("p", { width: 0.44, height: 0.085, depth: 0.10 }, scene);
    mouth.position.set(0, -0.14, 0.50);
    parts.push(mouth);
    return mergeTemplate("peri_tpl_warden_visor", parts, matCoreWarden, false);
  }

  function buildWardenRingTemplate() {
    // Sovereign upper halo + lower stabilizer pedestal keep the tri-optic face 100% unobstructed
    const parts = [];
    const outer = B.MeshBuilder.CreateTorus("p", { diameter: 2.28, thickness: 0.068, tessellation: 32 }, scene);
    outer.position.y = -0.62;
    parts.push(paintMesh(outer, COL.graphiteMid));

    const crownHalo = B.MeshBuilder.CreateTorus("p", { diameter: 1.56, thickness: 0.055, tessellation: 28 }, scene);
    crownHalo.position.y = 0.72;
    parts.push(paintMesh(crownHalo, COL.orange));

    for (let i = 0; i < 6; i++) {
      const a = (i * Math.PI) / 3;
      const pip = B.MeshBuilder.CreateBox("p", { width: 0.15, height: 0.15, depth: 0.15 }, scene);
      pip.position.set(Math.cos(a) * 1.14, -0.62, Math.sin(a) * 1.14);
      parts.push(paintMesh(pip, i % 2 === 0 ? COL.gold : COL.bone));
    }
    return mergeTemplate("peri_tpl_warden_ring", parts, matHull);
  }

  // =========================================================================
  // 4. REGENT (BOSS) — "Solar Sovereign" (dedicated winged cathedral hull & masked face!)
  // =========================================================================
  function buildRegentHullTemplate() {
    const parts = [];
    // Tall monumental core torso
    const core = B.MeshBuilder.CreateCylinder("p", { diameterTop: 1.85, diameterBottom: 1.35, height: 2.0, tessellation: 8 }, scene);
    parts.push(paintMesh(core, COL.graphite));

    // Upper bone-and-gold chest armor collar
    const chest = B.MeshBuilder.CreateCylinder("p", { diameterTop: 2.55, diameterBottom: 1.95, height: 0.95, tessellation: 8 }, scene);
    chest.position.y = 0.95;
    parts.push(paintMesh(chest, COL.boneWarm));

    // Lower cathedral keel
    const keel = B.MeshBuilder.CreateCylinder("p", { diameterTop: 1.85, diameterBottom: 0.52, height: 1.45, tessellation: 8 }, scene);
    keel.position.y = -1.45;
    parts.push(paintMesh(keel, COL.boneShade));

    // Deep obsidian sovereign faceplate mask + fierce angled armored brow horns
    box(1.52, 1.32, 0.68, 0, 0.22, 0.90, 0.06, 0, 0, COL.obsidian, parts);
    // Tapered angular crown crest framing the sovereign eyes
    for (const side of [-1, 1]) {
      box(0.86, 0.24, 0.44, side * 0.48, 0.64, 1.06, 0.08, -side * 0.14, -side * 0.26, COL.boneWarm, parts);
      box(0.78, 0.10, 0.26, side * 0.46, 0.54, 1.24, 0.08, -side * 0.14, -side * 0.26, COL.gold, parts);
      // Swept sculpted cheek plates narrowing toward the chin
      box(0.30, 1.38, 0.62, side * 0.84, 0.14, 0.78, 0.06, -side * 0.24, side * 0.16, COL.boneWarm, parts);
      box(0.14, 1.44, 0.26, side * 0.98, 0.14, 0.94, 0.06, -side * 0.24, side * 0.16, COL.gold, parts);

      // Swept seraphic cathedral wings (connected via shoulder struts)
      for (let w = 0; w < 3; w++) {
        const spanX = 1.95 + w * 0.68;
        const wingY = 0.85 - w * 0.54;
        const wingZ = -0.35 - w * 0.20;
        const len = 1.95 - w * 0.26;
        box(len, 0.40 - w * 0.04, 0.26, side * spanX, wingY, wingZ, 0.08, -side * (0.28 + w * 0.06), side * (0.34 - w * 0.18), w === 1 ? COL.graphiteMid : COL.boneWarm, parts);
        box(len * 0.88, 0.12, 0.30, side * spanX, wingY + 0.17, wingZ + 0.02, 0.08, -side * (0.28 + w * 0.06), side * (0.34 - w * 0.18), w === 0 ? COL.gold : COL.orange, parts);
      }

      // Twin heavy artillery pods flanking lower jaw
      zCyl({ diameterTop: 0.42, diameterBottom: 0.54, height: 1.55, tessellation: 10 }, side * 1.48, -0.52, 0.72, COL.graphiteMid, parts);
      zCyl({ diameterTop: 0.48, diameterBottom: 0.48, height: 0.22, tessellation: 10 }, side * 1.48, -0.52, 1.46, COL.orange, parts);
    }

    // Sharp sunburst solar halo spikes behind the brow (no boxy fries!)
    for (let k = -3; k <= 3; k++) {
      const ang = k * 0.36;
      const len = 1.48 - Math.abs(k) * 0.18;
      const spike = B.MeshBuilder.CreateCylinder("p", { diameterTop: 0.05, diameterBottom: 0.30, height: len, tessellation: 4 }, scene);
      spike.position.set(Math.sin(ang) * (1.28 + len * 0.36), 1.05 + Math.cos(ang) * (0.72 + len * 0.36), -0.18 - Math.abs(k) * 0.05);
      spike.rotation.z = -ang;
      spike.rotation.x = -0.18;
      parts.push(paintMesh(spike, Math.abs(k) % 2 === 0 ? COL.gold : COL.orange));
    }

    return mergeTemplate("peri_tpl_regent_hull", parts, matHull);
  }

  function buildRegentVisorTemplate() {
    // Sovereign mask: fierce slanted dual eyes + glowing crown gem + furnace jaw bars
    const parts = [];
    for (const side of [-1, 1]) {
      const eye = B.MeshBuilder.CreateBox("p", { width: 0.56, height: 0.16, depth: 0.18 }, scene);
      eye.position.set(side * 0.40, 0.28, 1.25);
      eye.rotation.set(0, -side * 0.14, -side * 0.30);
      parts.push(eye);
    }
    const third = B.MeshBuilder.CreateBox("p", { width: 0.22, height: 0.28, depth: 0.20 }, scene);
    third.position.set(0, 0.70, 1.26);
    third.rotation.z = Math.PI * 0.25;
    parts.push(third);
    const mouth = B.MeshBuilder.CreateBox("p", { width: 0.86, height: 0.18, depth: 0.18 }, scene);
    mouth.position.set(0, -0.20, 1.25);
    parts.push(mouth);
    return mergeTemplate("peri_tpl_regent_visor", parts, matCoreRegent, false);
  }

  function buildRegentRingTemplate() {
    // Dedicated armored celestial astrolabe ring (wide enough to frame the cathedral wings cleanly)
    const parts = [];
    const outer = B.MeshBuilder.CreateTorus("p", { diameter: 7.4, thickness: 0.14, tessellation: 44 }, scene);
    outer.position.y = -2.25;
    parts.push(paintMesh(outer, COL.graphiteMid));

    const inner = B.MeshBuilder.CreateTorus("p", { diameter: 4.8, thickness: 0.11, tessellation: 38 }, scene);
    inner.position.y = 2.65;
    parts.push(paintMesh(inner, COL.gold));

    for (let i = 0; i < 8; i++) {
      const a = (i * Math.PI) / 4;
      box(0.32, 0.42, 0.28, Math.cos(a) * 3.7, -2.25, Math.sin(a) * 3.7, 0, -a, 0, i % 2 === 0 ? COL.orange : COL.boneWarm, parts);
    }
    return mergeTemplate("peri_tpl_regent_ring", parts, matHull);
  }

  // 5. Distinct Vivid Enemy Ordnance Templates (Local +Z forward along velocity)
  // 5a. Scout — Ion Plasma Lance (cyan-white needle, dark contrast ring, swept tail fins, wake)
  function buildScoutBoltTemplate() {
    const parts = [];
    // Hot glowing plasma lance core + bright tip
    zCyl({ diameterTop: 0.05, diameterBottom: 0.16, height: 0.78, tessellation: 10 }, 0, 0, 0.14, COL.hotWhite, parts);
    const tip = B.MeshBuilder.CreateSphere("p", { diameter: 0.24, segments: 8 }, scene);
    tip.position.z = 0.46;
    parts.push(paintMesh(tip, COL.ice));
    // Contrast obsidian collar keeps the dart legible against bright cyan disco beams & window
    const collar = B.MeshBuilder.CreateTorus("p", { diameter: 0.34, thickness: 0.055, tessellation: 14 }, scene);
    collar.rotation.x = Math.PI * 0.5;
    collar.position.z = 0.26;
    parts.push(paintMesh(collar, COL.obsidian));
    // Crisp swept cyan stabilizer fins
    for (let i = 0; i < 4; i++) {
      const a = (i * Math.PI) / 2;
      box(0.045, 0.24, 0.44, Math.cos(a) * 0.13, Math.sin(a) * 0.13, -0.08, 0, 0, a + Math.PI * 0.5, COL.ice, parts);
    }
    // Tapered energized wake spine
    zCyl({ diameterTop: 0.11, diameterBottom: 0.025, height: 0.82, tessellation: 8 }, 0, 0, -0.58, COL.ice, parts);
    return mergeTemplate("peri_tpl_bolt_scout", parts, matBolt);
  }

  // 5b. Striker — Mantis Razor Needle (crimson-magenta dart, orange edges, sleek streak)
  function buildStrikerBoltTemplate() {
    const parts = [];
    zCyl({ diameterTop: 0.04, diameterBottom: 0.15, height: 1.02, tessellation: 8 }, 0, 0, 0.18, COL.hotWhite, parts);
    zCyl({ diameterTop: 0.02, diameterBottom: 0.22, height: 0.40, tessellation: 6 }, 0, 0, 0.56, COL.crimson, parts);
    const collar = B.MeshBuilder.CreateTorus("p", { diameter: 0.36, thickness: 0.058, tessellation: 12 }, scene);
    collar.rotation.x = Math.PI * 0.5;
    collar.position.z = 0.30;
    parts.push(paintMesh(collar, COL.darkCollar));
    // Wide razor X-fins with safety-orange leading edge trim
    for (let i = 0; i < 2; i++) {
      const ang = (i * Math.PI) / 2 + Math.PI * 0.25;
      box(0.56, 0.045, 0.62, 0, 0, -0.06, 0, 0, ang, COL.crimson, parts);
      box(0.48, 0.052, 0.14, 0, 0, 0.20, 0, 0, ang, COL.orange, parts);
    }
    zCyl({ diameterTop: 0.12, diameterBottom: 0.02, height: 0.96, tessellation: 6 }, 0, 0, -0.72, COL.crimson, parts);
    return mergeTemplate("peri_tpl_bolt_striker", parts, matBolt);
  }

  // 5c. Warden — Finned Armored Plasma Torpedo / Rocket
  function buildWardenMissileTemplate() {
    const parts = [];
    // Sleek sculpted nosecone warhead (sharp needle tip — zero protruding ball)
    zCyl({ diameterTop: 0.10, diameterBottom: 0.30, height: 0.34, tessellation: 12 }, 0, 0, 0.60, COL.orange, parts);
    zCyl({ diameterTop: 0.018, diameterBottom: 0.10, height: 0.18, tessellation: 10 }, 0, 0, 0.85, COL.hotWhite, parts);
    // Armored cylindrical fuselage with bright hazard bands for high-contrast readability
    zCyl({ diameterTop: 0.30, diameterBottom: 0.30, height: 0.82, tessellation: 12 }, 0, 0, 0.04, COL.obsidian, parts);
    zCyl({ diameterTop: 0.33, diameterBottom: 0.33, height: 0.12, tessellation: 12 }, 0, 0, 0.36, COL.gold, parts);
    zCyl({ diameterTop: 0.33, diameterBottom: 0.33, height: 0.10, tessellation: 12 }, 0, 0, -0.08, COL.amber, parts);
    // Flared exhaust nozzle bell
    zCyl({ diameterTop: 0.24, diameterBottom: 0.32, height: 0.18, tessellation: 10 }, 0, 0, -0.44, COL.steel, parts);
    // Four swept cruciform stabilizer fins with blazing orange tip caps
    for (let i = 0; i < 4; i++) {
      const a = (i * Math.PI) / 2;
      const ca = Math.cos(a), sa = Math.sin(a);
      box(0.052, 0.28, 0.38, ca * 0.24, sa * 0.24, -0.19, 0, 0, a + Math.PI * 0.5, COL.boneShade, parts);
      box(0.058, 0.075, 0.30, ca * 0.36, sa * 0.36, -0.25, 0, 0, a + Math.PI * 0.5, COL.orange, parts);
    }
    // Blazing layered thruster plume cone
    zCyl({ diameterTop: 0.24, diameterBottom: 0.035, height: 0.82, tessellation: 10 }, 0, 0, -0.90, COL.amber, parts);
    zCyl({ diameterTop: 0.13, diameterBottom: 0.02, height: 0.48, tessellation: 8 }, 0, 0, -0.73, COL.hotWhite, parts);
    return mergeTemplate("peri_tpl_bolt_warden", parts, matBolt);
  }

  // 5d. Regent — Sovereign Finned Cruise Missile (boss salvo showpiece!)
  function buildRegentMissileTemplate() {
    const parts = [];
    // Multi-stage crimson-and-gold armored warhead cone + sharp incandescent needle cap
    zCyl({ diameterTop: 0.14, diameterBottom: 0.38, height: 0.44, tessellation: 12 }, 0, 0, 0.80, COL.crimson, parts);
    zCyl({ diameterTop: 0.022, diameterBottom: 0.14, height: 0.24, tessellation: 10 }, 0, 0, 1.13, COL.hotWhite, parts);
    zCyl({ diameterTop: 0.40, diameterBottom: 0.40, height: 0.11, tessellation: 12 }, 0, 0, 0.56, COL.gold, parts);
    // Heavy armored obsidian fuselage with violet containment rails & rear gold collar
    zCyl({ diameterTop: 0.36, diameterBottom: 0.36, height: 1.02, tessellation: 12 }, 0, 0, 0.02, COL.obsidian, parts);
    zCyl({ diameterTop: 0.40, diameterBottom: 0.40, height: 0.11, tessellation: 12 }, 0, 0, -0.14, COL.violet, parts);
    zCyl({ diameterTop: 0.40, diameterBottom: 0.40, height: 0.10, tessellation: 12 }, 0, 0, -0.44, COL.gold, parts);
    // Nozzle bell
    zCyl({ diameterTop: 0.29, diameterBottom: 0.38, height: 0.22, tessellation: 12 }, 0, 0, -0.58, COL.steel, parts);
    // Forward angled canards + wide rear delta warhead fins
    for (let i = 0; i < 4; i++) {
      const a = (i * Math.PI) / 2 + Math.PI * 0.25;
      const ca = Math.cos(a), sa = Math.sin(a);
      box(0.048, 0.18, 0.24, ca * 0.24, sa * 0.24, 0.34, 0, 0, a + Math.PI * 0.5, COL.gold, parts);
    }
    for (let i = 0; i < 4; i++) {
      const a = (i * Math.PI) / 2;
      const ca = Math.cos(a), sa = Math.sin(a);
      box(0.062, 0.38, 0.48, ca * 0.32, sa * 0.32, -0.27, 0, 0, a + Math.PI * 0.5, COL.crimson, parts);
      box(0.068, 0.095, 0.36, ca * 0.49, sa * 0.49, -0.35, 0, 0, a + Math.PI * 0.5, COL.amber, parts);
    }
    // Roaring violet-to-amber-to-white plasma exhaust plume
    zCyl({ diameterTop: 0.30, diameterBottom: 0.035, height: 1.12, tessellation: 10 }, 0, 0, -1.19, COL.violet, parts);
    zCyl({ diameterTop: 0.20, diameterBottom: 0.025, height: 0.72, tessellation: 8 }, 0, 0, -0.98, COL.amber, parts);
    zCyl({ diameterTop: 0.11, diameterBottom: 0.02, height: 0.44, tessellation: 8 }, 0, 0, -0.83, COL.hotWhite, parts);
    return mergeTemplate("peri_tpl_bolt_regent", parts, matBolt);
  }

  // 6. Upgraded Multi-part 3D Telegraph Reticle (ring + 4 crisp inward aperture ticks)
  function buildTelegraphTemplate() {
    const parts = [];
    const ring = B.MeshBuilder.CreateTorus("p", { diameter: 0.96, thickness: 0.048, tessellation: 24 }, scene);
    ring.rotation.x = Math.PI * 0.5;
    parts.push(ring);
    for (let i = 0; i < 4; i++) {
      const a = (i * Math.PI) / 2;
      const tick = B.MeshBuilder.CreateBox("p", { width: 0.065, height: 0.18, depth: 0.05 }, scene);
      tick.position.set(Math.cos(a) * 0.40, Math.sin(a) * 0.40, 0);
      tick.rotation.z = a + Math.PI * 0.5;
      parts.push(tick);
    }
    return mergeTemplate("peri_tpl_telegraph", parts, matTelegraph, false);
  }

  // Forward aiming lance cone so players spot a charging drone even from oblique angles
  function buildTelegraphConeTemplate() {
    const cone = B.MeshBuilder.CreateCylinder(
      "peri_tpl_tel_cone",
      { diameterTop: 0.05, diameterBottom: 0.52, height: 2.3, tessellation: 10 },
      scene
    );
    cone.rotation.x = -Math.PI * 0.5;
    cone.position.z = 1.15;
    cone.bakeCurrentTransformIntoVertices();
    cone.material = matTelegraphCone;
    configureNonInteractive(cone);
    cone.setEnabled(false);
    return cone;
  }

  const tplHull = {
    scout: buildScoutHullTemplate(),
    striker: buildStrikerHullTemplate(),
    warden: buildWardenHullTemplate(),
    regent: buildRegentHullTemplate(),
  };
  const tplVisor = {
    scout: buildScoutVisorTemplate(),
    striker: buildStrikerVisorTemplate(),
    warden: buildWardenVisorTemplate(),
    regent: buildRegentVisorTemplate(),
  };
  const tplRing = {
    scout: buildScoutRingTemplate(),
    striker: buildStrikerRingTemplate(),
    warden: buildWardenRingTemplate(),
    regent: buildRegentRingTemplate(),
  };

  const tplBolt = {
    scout: buildScoutBoltTemplate(),
    striker: buildStrikerBoltTemplate(),
    warden: buildWardenMissileTemplate(),
    regent: buildRegentMissileTemplate(),
  };

  function makeTrailTemplate(name, size, len, mat) {
    const m = B.MeshBuilder.CreateBox(name, { width: size, height: size, depth: len }, scene);
    m.material = mat;
    configureNonInteractive(m);
    m.setEnabled(false);
    return m;
  }

  const tplTrail = {
    scout: makeTrailTemplate("peri_tpl_tr_scout", 0.085, 0.58, matTrailCyan),
    striker: makeTrailTemplate("peri_tpl_tr_striker", 0.095, 0.68, matTrailCrimson),
    warden: makeTrailTemplate("peri_tpl_tr_warden", 0.135, 0.72, matTrailAmber),
    regent: makeTrailTemplate("peri_tpl_tr_regent", 0.165, 0.84, matTrailViolet),
    pulse: makeTrailTemplate("peri_tpl_tr_pulse", 0.10, 0.34, matPulsePop),
  };

  const shockMatByKind = {
    scout: matShockCyan,
    striker: matShockCrimson,
    warden: matShock,
    regent: matShockViolet,
    pulse: matShockCyan,
    rage: matShockRage,
  };

  const tplTelegraph = buildTelegraphTemplate();
  const tplTelegraphCone = buildTelegraphConeTemplate();

  // Damage & destruction FX templates
  const tplArmorShard = mergeTemplate(
    "peri_tpl_shard",
    [
      paintMesh(B.MeshBuilder.CreateBox("p", { width: 0.24, height: 0.06, depth: 0.18 }, scene), COL.bone),
      paintMesh((() => {
        const trim = B.MeshBuilder.CreateBox("p", { width: 0.09, height: 0.068, depth: 0.18 }, scene);
        trim.position.x = 0.08;
        return trim;
      })(), COL.orange),
    ],
    matHull
  );

  const tplSpark = B.MeshBuilder.CreateBox("peri_tpl_spark", { width: 0.08, height: 0.08, depth: 0.30 }, scene);
  tplSpark.material = matSpark;
  configureNonInteractive(tplSpark);
  tplSpark.setEnabled(false);

  const tplSparkRage = B.MeshBuilder.CreateBox("peri_tpl_spark_rage", { width: 0.09, height: 0.09, depth: 0.34 }, scene);
  tplSparkRage.material = matSparkRage;
  configureNonInteractive(tplSparkRage);
  tplSparkRage.setEnabled(false);

  const tplSmoke = B.MeshBuilder.CreateBox("peri_tpl_smoke", { width: 0.18, height: 0.18, depth: 0.18 }, scene);
  tplSmoke.material = matSmoke;
  configureNonInteractive(tplSmoke);
  tplSmoke.setEnabled(false);

  const tplShock = B.MeshBuilder.CreateSphere("peri_tpl_shock", { diameter: 0.96, segments: 12 }, scene);
  tplShock.material = matShock;
  configureNonInteractive(tplShock);
  tplShock.setEnabled(false);

  // Hollow crisp shockwave ring for projectile & pulse impacts (reads like plasma energy, never a flat disc)
  const tplImpRing = B.MeshBuilder.CreateTorus(
    "peri_tpl_imp_ring",
    { diameter: 0.92, thickness: 0.085, tessellation: 22 },
    scene
  );
  tplImpRing.rotation.x = Math.PI * 0.5;
  tplImpRing.bakeCurrentTransformIntoVertices();
  tplImpRing.material = matShockCyan;
  configureNonInteractive(tplImpRing);
  tplImpRing.setEnabled(false);

  // Archetype tuning table (Build 08 damage values restored: 14 / 13 / 16 / 17)
  const ARCHETYPES = {
    scout: {
      hp: 3,
      hitRadius: 0.82,
      visualRadius: 0.52,
      coreZ: 0.52,
      telScale: 0.95,
      speed: 2.55,
      weaveX: 2.8,
      weaveY: 0.55,
      weaveZ: 1.45,
      cooldownMin: 2.15,
      cooldownMax: 3.1,
      telegraphDur: 0.78,
      boltSpeed: 11.8,
      boltDamage: 14,
      idleMat: matCoreScout,
    },
    striker: {
      hp: 3,
      hitRadius: 0.85,
      visualRadius: 0.55,
      coreZ: 0.50,
      telScale: 1.05,
      speed: 3.65,
      weaveX: 4.2,
      weaveY: 0.75,
      weaveZ: 1.9,
      cooldownMin: 2.25,
      cooldownMax: 3.25,
      telegraphDur: 0.70,
      boltSpeed: 13.0,
      boltDamage: 13,
      idleMat: matCoreStriker,
    },
    warden: {
      hp: 4,
      hitRadius: 1.04,
      visualRadius: 0.74,
      coreZ: 0.56,
      telScale: 1.38,
      speed: 1.95,
      weaveX: 2.2,
      weaveY: 0.42,
      weaveZ: 1.1,
      cooldownMin: 2.75,
      cooldownMax: 3.7,
      telegraphDur: 0.82,
      boltSpeed: 12.2,
      boltDamage: 16,
      idleMat: matCoreWarden,
    },
    regent: {
      hp: 88,
      hitRadius: 2.05,
      visualRadius: 1.68,
      coreZ: 1.36,
      telScale: 2.5,
      speed: 4.3,
      weaveX: 6.0,
      weaveY: 1.45,
      weaveZ: 1.1,
      cooldownMin: 0.84,
      cooldownMax: 1.04,
      telegraphDur: 0.58,
      boltSpeed: 12.2,
      boltDamage: 17,
      idleMat: matCoreRegent,
    },
  };

  // --- Deterministic-friendly PRNG seeded on reset ---
  let rngState = 0x51f15e;
  function rand() {
    rngState = (rngState * 1664525 + 1013904223) >>> 0;
    return rngState / 4294967296;
  }
  function randRange(min, max) {
    return min + (max - min) * rand();
  }

  // --- Live Combat State ---
  let active = false;
  let wave = 0;
  let kills = 0;
  let won = false;
  let matchTime = 0;
  let waveDelayTimer = 0;
  let globalFireGap = 0;
  let bossReinforceTimer = 0;
  let nextId = 1;

  const drones = [];
  const bolts = [];
  const fx = [];

  const tmpVecA = new B.Vector3();
  const tmpVecB = new B.Vector3();
  const tmpPlayerFallback = new B.Vector3(0, 1.65, -10);

  function clamp(v, lo, hi) {
    return v < lo ? lo : v > hi ? hi : v;
  }

  function spawnFxBurst(center, shardCount, sparkCount, withShock, rage = false, smokeCount = 0) {
    if (fx.length > 165) {
      const drop = fx.splice(0, fx.length - 120);
      for (const item of drop) item.mesh.dispose();
    }

    for (let i = 0; i < shardCount; i++) {
      const m = tplArmorShard.createInstance("peri_fx_sh_" + nextId++);
      configureNonInteractive(m);
      m.position.copyFrom(center);
      const s = randRange(0.75, 1.4);
      m.scaling.set(s, s, s);
      m.rotation.set(randRange(0, 6.28), randRange(0, 6.28), randRange(0, 6.28));
      const theta = randRange(0, Math.PI * 2);
      const up = randRange(1.2, 4.9);
      const spd = randRange(2.4, 6.8);
      fx.push({
        kind: "shard",
        mesh: m,
        vel: new B.Vector3(Math.cos(theta) * spd, up, Math.sin(theta) * spd),
        rotVel: new B.Vector3(randRange(-9, 9), randRange(-9, 9), randRange(-9, 9)),
        age: 0,
        life: randRange(0.45, 0.80),
        baseScale: s,
      });
    }

    for (let i = 0; i < sparkCount; i++) {
      const m = (rage ? tplSparkRage : tplSpark).createInstance("peri_fx_sp_" + nextId++);
      configureNonInteractive(m);
      m.position.copyFrom(center);
      const theta = randRange(0, Math.PI * 2);
      const elev = randRange(-0.6, 0.85);
      const spd = randRange(5.0, 12.8);
      const vel = new B.Vector3(
        Math.cos(theta) * Math.cos(elev) * spd,
        Math.sin(elev) * spd + 1.2,
        Math.sin(theta) * Math.cos(elev) * spd
      );
      m.lookAt(center.add(vel));
      fx.push({
        kind: "spark",
        mesh: m,
        vel,
        rotVel: null,
        age: 0,
        life: randRange(0.18, 0.36),
        baseScale: randRange(0.75, 1.35),
      });
    }

    for (let i = 0; i < smokeCount; i++) {
      const m = tplSmoke.createInstance("peri_fx_sm_" + nextId++);
      configureNonInteractive(m);
      m.position.set(
        center.x + randRange(-0.22, 0.22),
        center.y + randRange(-0.18, 0.18),
        center.z + randRange(-0.22, 0.22)
      );
      m.rotation.set(randRange(0, 6.28), randRange(0, 6.28), 0);
      fx.push({
        kind: "smoke",
        mesh: m,
        vel: new B.Vector3(randRange(-0.5, 0.5), randRange(1.2, 2.2), randRange(-0.5, 0.5)),
        rotVel: new B.Vector3(randRange(-2, 2), randRange(-2, 2), 0),
        age: 0,
        life: randRange(0.38, 0.68),
        baseScale: randRange(0.85, 1.55),
      });
    }

    if (withShock) {
      const shock = tplShock.clone("peri_fx_shock_" + nextId++);
      shock.material = rage ? matShockRage : matShock;
      configureNonInteractive(shock);
      shock.setEnabled(true);
      shock.position.copyFrom(center);
      shock.scaling.setAll(rage ? 0.65 : 0.35);
      fx.push({
        kind: "shock",
        mesh: shock,
        vel: null,
        rotVel: null,
        age: 0,
        life: rage ? 0.42 : 0.28,
        baseScale: rage ? 2.4 : 1.0,
      });
    }
  }

  function computeWaveAnchor(index, count, waveNum, playerPos, type, typeSlot = 0) {
    const t = count <= 1 ? 0.5 : index / (count - 1);
    const spreadX = waveNum === 1 ? 8.6 : waveNum === 2 ? 10.2 : 10.8;
    let x = (t - 0.5) * 2 * spreadX + randRange(-0.65, 0.65);
    let z;
    if (waveNum === 1) {
      z = 4.2 + Math.sin(t * Math.PI) * 3.8 + randRange(-0.6, 0.8);
    } else if (waveNum === 2) {
      z = 1.8 + (index % 2 === 0 ? 4.8 : 1.2) + randRange(-0.9, 1.1);
    } else {
      const row = index % 3;
      z = (row === 0 ? 7.6 : row === 1 ? 3.2 : -0.8) + randRange(-0.9, 0.9);
    }
    let y = 2.45 + (index % 3) * 0.85 + randRange(-0.22, 0.28);

    // Distinct tactical sector formations
    if (level === 1) {
      // Undertow: wide wings framing the paired cover barriers
      x = clamp(x * 1.18, -11.0, 11.0);
      y = Math.max(3.3, y + 0.48);
    } else if (level === 2) {
      // Foundry: rear ambushers punish tunnel vision
      y = Math.max(3.3, y + 0.65);
      if (waveNum > 1 && index % 3 === 0 && playerPos.z > -6) z = -9.0;
    } else if (level === 3) {
      // Verdant: wide alternating canopy arc (high/low tiers spread cleanly across sightlines)
      const highTier = index % 2 === 0;
      y = highTier ? 5.05 + randRange(-0.2, 0.35) : 3.25 + randRange(-0.15, 0.25);
      x = (t - 0.5) * 20.4 + randRange(-0.35, 0.35);
      z = highTier ? 6.4 - Math.abs(t - 0.5) * 2.6 : 1.6 + Math.abs(t - 0.5) * 2.8;
      if (waveNum === 3 && type === 'scout' && playerPos.z > -6) z = -8.4;
    } else if (level === 4) {
      // Cryovault: disciplined Warden phalanx + staggered wide Striker orbit + rear Scouts
      y = Math.max(3.35, y + 0.85);
      if (type === 'warden') {
        z = 5.6 + randRange(-0.6, 0.9);
        x = (typeSlot - 1) * 5.2 + randRange(-0.4, 0.4);
        y = 3.9 + (typeSlot % 2) * 0.65;
      } else if (type === 'striker') {
        const flankSide = typeSlot % 2 === 0 ? -1 : 1;
        const flankRow = Math.floor(typeSlot / 2);
        x = flankSide * (flankRow === 0 ? 10.6 : 8.6);
        y = flankRow === 0 ? 4.95 : 3.35;
        z = flankRow === 0 ? 4.6 : 0.4;
      } else if (waveNum > 1 && playerPos.z > -6) {
        z = -8.2 + randRange(-0.6, 0.8);
      }
    } else if (level === 5) {
      // Zenith: high orbital crescent & symmetric Regent throne escort
      y = Math.max(3.45, 3.8 + (index % 3) * 0.65);
      if (waveNum === 3) {
        const escortSlots = [
          new B.Vector3(-9.6, 4.5, 2.2),
          new B.Vector3(-5.8, 3.55, 4.6),
          new B.Vector3(0, 5.1, 7.0),
          new B.Vector3(5.8, 3.55, 4.6),
          new B.Vector3(9.6, 4.5, 2.2),
        ];
        if (index < escortSlots.length) return escortSlots[index].clone();
      } else {
        const arc = (t - 0.5) * Math.PI * (waveNum === 2 ? 1.15 : 0.92);
        x = Math.sin(arc) * 10.4;
        z = 1.6 + Math.cos(arc) * 6.8;
        if (waveNum === 2 && index % 3 === 0 && playerPos.z > -6) z = -8.8;
      }
    }

    const dx = x - playerPos.x;
    const dz = z - playerPos.z;
    const horiz = Math.hypot(dx, dz);
    if (horiz < 8.5) {
      const pushAngle = horiz > 0.01 ? Math.atan2(dx, dz) : (t - 0.5) * 1.6;
      x = playerPos.x + Math.sin(pushAngle) * 9.2;
      z = playerPos.z + Math.cos(pushAngle) * 9.2;
      if (z < BOUNDS.minZ + 1.5) z = Math.min(BOUNDS.maxZ - 1.0, playerPos.z + 9.2);
    }

    return new B.Vector3(
      clamp(x, BOUNDS.minX + 0.8, BOUNDS.maxX - 0.8),
      clamp(y, BOUNDS.minY + 0.5, BOUNDS.maxY - 0.6),
      clamp(z, BOUNDS.minZ + 1.0, BOUNDS.maxZ - 0.6)
    );
  }

  function spawnDrone(type, anchor, playerPos, fireTimer, hpOverride = null) {
    const boss = type === 'regent';
    // Cap scaling at old Zenith (index 3) so Sectors 4 & 5 stay crisp rather than spongey.
    const scaleLvl = Math.min(level, 3);
    const base = ARCHETYPES[type];
    const spec = boss
      ? { ...base, boltSpeed: base.boltSpeed * (1 + 0.047 * scaleLvl) }
      : {
          ...base,
          hp: hpOverride ?? (base.hp + Math.ceil(scaleLvl * 0.6)),
          boltSpeed: base.boltSpeed * (1 + 0.047 * scaleLvl),
          cooldownMin: base.cooldownMin - 0.1 * scaleLvl,
          cooldownMax: base.cooldownMax - 0.13 * scaleLvl,
          speed: base.speed * (1 + 0.085 * scaleLvl),
        };
    const id = nextId++;

    const root = new B.TransformNode((boss ? "peri_drone_regent_" : "peri_drone_") + id, scene);
    root.position.copyFrom(anchor);
    root.scaling.setAll(0.28);

    const hull = tplHull[type].createInstance("peri_hull_" + id);
    configureNonInteractive(hull);
    hull.parent = root;

    // Dedicated per-drone visor/face mesh so each drone flashes & telegraphs independently
    const visor = tplVisor[type].clone("peri_core_" + id);
    configureNonInteractive(visor);
    visor.setEnabled(true);
    visor.material = spec.idleMat;
    visor.parent = hull;

    const ring = tplRing[type].createInstance("peri_ring_" + id);
    configureNonInteractive(ring);
    ring.parent = root;

    // Upgraded 3D telegraph crosshair + forward aiming cone
    const telegraph = tplTelegraph.clone("peri_tel_" + id);
    configureNonInteractive(telegraph);
    telegraph.setEnabled(false);
    telegraph.parent = root;
    telegraph.position.set(0, 0, spec.coreZ + 0.14);

    const telCone = tplTelegraphCone.clone("peri_telcone_" + id);
    configureNonInteractive(telCone);
    telCone.setEnabled(false);
    telCone.parent = root;
    telCone.position.set(0, 0, spec.coreZ);

    // Boss crown rings widened to orbit AROUND the sovereign hull cleanly (zero face clipping!)
    const crowns = [];
    if (boss) {
      for (let j = 0; j < 3; j++) {
        const crown = B.MeshBuilder.CreateTorus(
          "peri_crown_" + id + "_" + j,
          { diameter: 5.4 + j * 0.68, thickness: 0.095, tessellation: 44 },
          scene
        );
        crown.material = j === 1 ? matCrownMid : matCrownOuter;
        configureNonInteractive(crown);
        crown.parent = root;
        crown.position.z = -0.35;
        crown.rotation.x = Math.PI * 0.5;
        crown.rotation.y = (j - 1) * 0.55;
        crowns.push(crown);
      }
    }

    const lookTarget = new B.Vector3(playerPos.x, anchor.y - 0.2, playerPos.z);
    root.lookAt(lookTarget);

    drones.push({
      id,
      type,
      spec,
      hp: spec.hp,
      maxHp: spec.hp,
      root,
      hull,
      ring,
      core: visor,
      telegraph,
      telCone,
      crowns,
      anchor,
      vel: new B.Vector3(0, 0, 0),
      knockVel: new B.Vector3(0, 0, 0),
      phase: randRange(0, Math.PI * 2),
      freqX: randRange(0.75, 1.18),
      freqY: randRange(1.25, 1.85),
      freqZ: randRange(0.55, 0.92),
      age: 0,
      ringAngle: randRange(0, Math.PI * 2),
      ringSpeed: type === "striker" ? 5.2 : type === "warden" ? 1.8 : type === "regent" ? 1.45 : 2.7,
      flashTimer: 0,
      stunTimer: 0,
      recoilZ: 0,
      squash: 0,
      flinchPitch: 0,
      woundedRoll: 0,
      smokeTimer: randRange(0.15, 0.45),
      enraged: false,
      fireTimer,
      chargeTimer: 0,
      charging: false,
      burstRemaining: 0,
      burstGap: 0,
    });

    spawnFxBurst(anchor, 0, 5, false);
  }

  function spawnWave(waveNum, playerPos) {
    const plan = WAVE_PLANS[waveNum - 1];
    if (!plan) return;
    const openingGrace = waveNum === 1 ? 2.55 : 1.15;
    const seen = { scout: 0, striker: 0, warden: 0, regent: 0 };

    for (let i = 0; i < plan.length; i++) {
      const type = plan[i];
      const slot = seen[type]++;
      const anchor = type === 'regent'
        ? new B.Vector3(0, 5.1, 7.0)
        : computeWaveAnchor(i, plan.length, waveNum, playerPos, type, slot);
      const fireTimer = openingGrace + i * 0.34 + randRange(0.05, 0.32);
      spawnDrone(type, anchor, playerPos, fireTimer);
    }
  }

  // Regent summons light supply escorts so players can never deadlock on scarce ammo
  // after clearing the opening escorts before finishing the boss.
  function spawnBossReinforcements(types, playerPos) {
    if (drones.length >= 8) return 0;
    const allowed = types.slice(0, 8 - drones.length);
    for (let i = 0; i < allowed.length; i++) {
      const side = i % 2 === 0 ? -1 : 1;
      let x = side * randRange(7.4, 10.6);
      let z = randRange(1.2, 6.8);
      if (Math.hypot(x - playerPos.x, z - playerPos.z) < 7.5) {
        z = playerPos.z > 0 ? -7.2 : 6.2;
      }
      const anchor = new B.Vector3(
        clamp(x, BOUNDS.minX + 0.8, BOUNDS.maxX - 0.8),
        randRange(3.45, 4.9),
        clamp(z, BOUNDS.minZ + 1.0, BOUNDS.maxZ - 0.6)
      );
      const t = allowed[i];
      // Lower HP on summoned resupply units keeps Kestrel ammo economy net-positive.
      const resupplyHp = t === 'scout' ? 3 : 4;
      spawnDrone(t, anchor, playerPos, 1.35 + i * 0.45, resupplyHp);
      TOTAL_HOSTILES += 1;
    }
    return allowed.length;
  }

  function disposeDrone(d) {
    if (d.crowns) {
      for (const c of d.crowns) c.dispose();
    }
    d.telCone.dispose();
    d.telegraph.dispose();
    d.core.dispose();
    d.ring.dispose();
    d.hull.dispose();
    d.root.dispose();
  }

  function clearBolts() {
    while (bolts.length > 0) {
      bolts.pop().mesh.dispose();
    }
  }

  function clear() {
    active = false;
    wave = 0;
    kills = 0;
    won = false;
    matchTime = 0;
    waveDelayTimer = 0;
    globalFireGap = 0;
    bossReinforceTimer = 0;

    while (drones.length > 0) disposeDrone(drones.pop());
    clearBolts();
    while (fx.length > 0) fx.pop().mesh.dispose();
  }

  let practice = false;
  function reset(training = false, sector = 0) {
    level = Math.max(0, Math.min(routes.length - 1, Number.isInteger(sector) ? sector : 0));
    WAVE_PLANS = routes[level];
    TOTAL_HOSTILES = WAVE_PLANS.reduce((n, w) => n + w.length, 0);
    playerVel.setAll(0);
    practice = training;
    prevPlayerPos = null;
    clear();
    rngState = 0x67a55b01 + level;
    active = true;
    wave = 1;
    kills = 0;
    won = false;
    matchTime = 0;
    waveDelayTimer = 0;
    globalFireGap = 0;
    bossReinforceTimer = 0;
    spawnWave(1, tmpPlayerFallback);
  }

  function spawnTrailNode(pos, dir, kind) {
    if (fx.length > 180) {
      const drop = fx.splice(0, fx.length - 135);
      for (const item of drop) item.mesh.dispose();
    }
    const missile = kind === "warden" || kind === "regent";
    const backOffset = kind === "regent" ? 1.15 : kind === "warden" ? 0.86 : 0.62;
    const tailPos = pos.subtract(dir.scale(backOffset));

    const tr = (tplTrail[kind] || tplTrail.scout).createInstance("peri_fx_tr_" + nextId++);
    configureNonInteractive(tr);
    tr.position.copyFrom(tailPos);
    tr.lookAt(pos);
    fx.push({
      kind: "trail",
      mesh: tr,
      vel: dir.scale(missile ? -0.9 : -0.4),
      rotVel: null,
      age: 0,
      life: kind === "regent" ? 0.30 : kind === "warden" ? 0.25 : 0.17,
      baseScale: 1.0,
    });

    if (missile) {
      const sm = tplSmoke.createInstance("peri_fx_sm_" + nextId++);
      configureNonInteractive(sm);
      sm.position.set(
        tailPos.x + randRange(-0.08, 0.08),
        tailPos.y + randRange(-0.08, 0.08),
        tailPos.z + randRange(-0.08, 0.08)
      );
      sm.rotation.set(randRange(0, 6.28), randRange(0, 6.28), 0);
      fx.push({
        kind: "smoke",
        mesh: sm,
        vel: new B.Vector3(randRange(-0.4, 0.4), randRange(0.45, 1.05), randRange(-0.4, 0.4)),
        rotVel: new B.Vector3(randRange(-3, 3), randRange(-3, 3), 0),
        age: 0,
        life: kind === "regent" ? 0.44 : 0.36,
        baseScale: kind === "regent" ? 1.15 : 0.88,
      });
    }
  }

  function spawnProjectileImpact(pos, kind, reason = "wall") {
    if (fx.length > 170) {
      const drop = fx.splice(0, fx.length - 125);
      for (const item of drop) item.mesh.dispose();
    }
    const missile = kind === "warden" || kind === "regent";
    const isPulse = reason === "pulse";
    const isPlayer = reason === "player";
    const shockKey = isPulse ? "pulse" : kind;

    // Color-matched hollow expanding plasma shock ring so wall, player & pulse hits read crisply
    const shock = tplImpRing.clone("peri_fx_imp_" + nextId++);
    shock.material = shockMatByKind[shockKey] || matShock;
    configureNonInteractive(shock);
    shock.setEnabled(true);
    shock.position.copyFrom(pos);
    shock.rotation.set(randRange(-0.5, 0.5), randRange(-0.5, 0.5), randRange(0, 6.28));
    const scaleMul = isPulse ? (missile ? 1.15 : 0.72) : isPlayer ? 0.75 : (kind === "regent" ? 1.25 : kind === "warden" ? 0.95 : 0.56);
    shock.scaling.setAll(0.24 * scaleMul);
    fx.push({
      kind: "shock",
      mesh: shock,
      vel: null,
      rotVel: new B.Vector3(0, 0, isPulse ? 4.5 : 2.5),
      age: 0,
      life: isPulse ? 0.28 : missile ? 0.30 : 0.20,
      baseScale: scaleMul,
    });

    const sparkTpl = isPulse ? tplTrail.pulse : (kind === "striker" || kind === "regent") ? tplSparkRage : tplSpark;
    const sparkCount = isPulse ? (missile ? 5 : 3) : missile ? 7 : isPlayer ? 5 : 4;
    for (let i = 0; i < sparkCount; i++) {
      const m = sparkTpl.createInstance("peri_fx_sp_" + nextId++);
      configureNonInteractive(m);
      m.position.copyFrom(pos);
      const theta = randRange(0, Math.PI * 2);
      const elev = randRange(-0.6, 0.85);
      const spd = randRange(4.0, missile ? 11.5 : 8.2);
      const vel = new B.Vector3(
        Math.cos(theta) * Math.cos(elev) * spd,
        Math.sin(elev) * spd + (missile ? 1.4 : 0.6),
        Math.sin(theta) * Math.cos(elev) * spd
      );
      m.lookAt(pos.add(vel));
      fx.push({
        kind: "spark",
        mesh: m,
        vel,
        rotVel: null,
        age: 0,
        life: randRange(0.14, missile ? 0.30 : 0.22),
        baseScale: isPulse ? 0.72 : randRange(0.75, missile ? 1.25 : 0.95),
      });
    }

    if (missile && !isPulse) {
      const puffs = kind === "regent" ? 3 : 2;
      for (let i = 0; i < puffs; i++) {
        const sm = tplSmoke.createInstance("peri_fx_sm_" + nextId++);
        configureNonInteractive(sm);
        sm.position.set(
          pos.x + randRange(-0.18, 0.18),
          pos.y + randRange(-0.14, 0.18),
          pos.z + randRange(-0.18, 0.18)
        );
        sm.rotation.set(randRange(0, 6.28), randRange(0, 6.28), 0);
        fx.push({
          kind: "smoke",
          mesh: sm,
          vel: new B.Vector3(randRange(-0.9, 0.9), randRange(1.0, 2.4), randRange(-0.9, 0.9)),
          rotVel: new B.Vector3(randRange(-3, 3), randRange(-3, 3), 0),
          age: 0,
          life: randRange(0.36, 0.58),
          baseScale: kind === "regent" ? 1.55 : 1.2,
        });
      }
    }
  }

  function launchBolt(origin, dir, speed, damageAmt, kind, sourcePos) {
    const boltKind = tplBolt[kind] ? kind : "scout";
    const missile = boltKind === "warden" || boltKind === "regent";
    const mesh = tplBolt[boltKind].createInstance("peri_bolt_" + nextId++);
    configureNonInteractive(mesh);
    mesh.position.copyFrom(origin);
    mesh.lookAt(origin.add(dir));

    // Ignition flash & tiny exhaust puff on launch so missiles visibly fire off the drone
    spawnTrailNode(origin, dir, boltKind);
    if (missile) {
      spawnFxBurst(origin, 0, 3, false, boltKind === "regent", 1);
    }

    bolts.push({
      mesh,
      kind: boltKind,
      pos: origin.clone(),
      vel: dir.scale(speed),
      dir: dir.clone(),
      damage: damageAmt,
      radius: boltKind === "regent" ? 0.28 : boltKind === "warden" ? 0.26 : boltKind === "striker" ? 0.21 : 0.20,
      roll: randRange(0, Math.PI * 2),
      trailTimer: missile ? 0.02 : 0.035,
      age: 0,
      maxLife: 4.2,
      sourcePos: sourcePos.clone(),
    });
  }

  function fireDroneWeapon(d, playerPos, playerVelHint) {
    const muzzle = d.root.position.clone();
    const toPlayer = playerPos.subtract(muzzle);
    toPlayer.y -= 0.22;
    const dist = Math.max(0.5, toPlayer.length());
    const baseDir = toPlayer.scale(1 / dist);
    const muzzlePos = muzzle.add(baseDir.scale(d.spec.coreZ + 0.26));

    // Expressive weapon kick on the drone hull
    d.recoilZ = d.type === "regent" ? -0.34 : -0.20;
    d.flinchPitch = d.type === "striker" ? 0.16 : 0.12;
    d.squash = 0.08;

    if (d.type === "warden" || d.type === "regent") {
      const up = B.Vector3.Up();
      let right = B.Vector3.Cross(up, baseDir);
      if (right.lengthSquared() < 1e-4) right = new B.Vector3(1, 0, 0);
      else right.normalize();

      const angles = d.type === "regent"
        ? (d.hp < 44 ? [-0.48,-0.32,-0.16,0,0.16,0.32,0.48] : [-0.4,-0.2,0,0.2,0.4])
        : [-0.235, 0, 0.235];
      for (const a of angles) {
        const ca = Math.cos(a), sa = Math.sin(a);
        const fanDir = baseDir.scale(ca).add(right.scale(sa)).normalize();
        launchBolt(muzzlePos, fanDir, d.spec.boltSpeed, d.spec.boltDamage, d.type, muzzle);
      }
    } else if (d.type === "striker") {
      const tFlight = dist / d.spec.boltSpeed;
      const aimPoint = new B.Vector3(
        playerPos.x + playerVelHint.x * tFlight * 0.22,
        playerPos.y - 0.22,
        playerPos.z + playerVelHint.z * tFlight * 0.22
      );
      const dir = aimPoint.subtract(muzzlePos).normalize();
      launchBolt(muzzlePos, dir, d.spec.boltSpeed, d.spec.boltDamage, "striker", muzzle);
    } else {
      launchBolt(muzzlePos, baseDir, d.spec.boltSpeed, d.spec.boltDamage, "scout", muzzle);
    }
  }

  function boltHitsPlayer(p0, p1, boltRadius, playerEye) {
    const capTopY = playerEye.y + 0.12;
    const capBotY = Math.max(0.15, playerEye.y - 1.32);
    const hitR = 0.36 + boltRadius;
    const hitRSq = hitR * hitR;

    const seg = p1.subtract(p0);
    for (let s = 0; s <= 2; s++) {
      const f = s * 0.5;
      const sx = p0.x + seg.x * f;
      const sy = p0.y + seg.y * f;
      const sz = p0.z + seg.z * f;
      const cy = clamp(sy, capBotY, capTopY);
      const dx = sx - playerEye.x;
      const dy = sy - cy;
      const dz = sz - playerEye.z;
      if (dx * dx + dy * dy + dz * dz <= hitRSq) return true;
    }
    return false;
  }

  let prevPlayerPos = null;
  const playerVel = new B.Vector3(0, 0, 0);

  function update(dt, player, damage, music) {
    const bass = music?.bass || 0;
    const air = music?.air || 0;
    const hit = music?.hit || 0;
    matCoreScout.emissiveColor.set(0.32 + 0.30 * hit, 0.90 + 0.08 * air, 1.0);
    matCoreStriker.emissiveColor.set(1.0, 0.20 + 0.22 * hit, 0.44 + 0.20 * air);
    matCoreWarden.emissiveColor.set(0.58 + 0.30 * air, 0.86 - 0.14 * bass, 1.0);
    matCoreRegent.emissiveColor.set(0.78 + 0.22 * hit, 0.48 + 0.20 * air, 1.0);
    matCoreRegentRage.emissiveColor.set(1.0, 0.18 + 0.28 * hit, 0.10 + 0.10 * bass);

    const stateOut = () => ({
      wave,
      kills,
      total: TOTAL_HOSTILES,
      won,
      between: !won && waveDelayTimer > 0,
      boss: drones.find(d => d.type === 'regent')?.hp || 0,
    });
    if (!active) return stateOut();

    const step = clamp(Number.isFinite(dt) ? dt : 0, 0, 0.1);
    const eye = player || tmpPlayerFallback;

    if (prevPlayerPos && step > 1e-4) {
      const vx = clamp((eye.x - prevPlayerPos.x) / step, -12, 12);
      const vz = clamp((eye.z - prevPlayerPos.z) / step, -12, 12);
      playerVel.x = playerVel.x * 0.7 + vx * 0.3;
      playerVel.z = playerVel.z * 0.7 + vz * 0.3;
      prevPlayerPos.copyFrom(eye);
    } else if (!prevPlayerPos) {
      prevPlayerPos = eye.clone();
    }

    if (step <= 0) return stateOut();

    matchTime += step;
    if (globalFireGap > 0) globalFireGap = Math.max(0, globalFireGap - step);

    // Wave transition director
    if (!won && drones.length === 0) {
      if (wave < WAVE_PLANS.length) {
        waveDelayTimer += step;
        if (waveDelayTimer >= 2.2) {
          waveDelayTimer = 0;
          wave += 1;
          spawnWave(wave, eye);
        }
      } else {
        won = true;
        clearBolts();
      }
    }

    // Anti-deadlock Regent resupply loop: when the boss stands alone (zero escorts),
    // summon a fresh escort pair after a short solo window so limited-ammo players
    // always have enemies to kill for ammo/health drops (<= 8 simultaneous drones).
    const livingBoss = !won && !practice ? drones.find(d => d.type === 'regent') : null;
    if (livingBoss && drones.length === 1) {
      bossReinforceTimer += step;
      const delay = livingBoss.enraged ? 4.2 : 5.5;
      if (bossReinforceTimer >= delay) {
        bossReinforceTimer = 0;
        spawnBossReinforcements(livingBoss.enraged ? ['scout', 'striker'] : ['scout', 'scout'], eye);
      }
    } else {
      bossReinforceTimer = 0;
    }

    // Update active drones
    for (let i = 0; i < drones.length; i++) {
      const d = drones[i];
      const spec = d.spec;
      d.age += step;

      // Warp-in scale curve (full authored scale on Regent too — no 2.55x stretch!)
      const arrive = d.age < 0.28 ? 0.28 + (d.age / 0.28) * 0.72 : 1.0;
      d.root.scaling.setAll(arrive);

      // Smooth Lissajous hover + archetype personality motion
      const t = d.age + d.phase;
      const bossSpeedMul = d.enraged ? 1.24 : 1.0;
      const goalX = clamp(d.anchor.x + Math.sin(t * d.freqX * bossSpeedMul) * spec.weaveX, BOUNDS.minX, BOUNDS.maxX);
      const goalY = clamp(d.anchor.y + Math.sin(t * d.freqY * 1.3) * spec.weaveY, BOUNDS.minY, BOUNDS.maxY);
      const goalZ = clamp(d.anchor.z + Math.cos(t * d.freqZ) * spec.weaveZ, BOUNDS.minZ, BOUNDS.maxZ);

      let steerX = (goalX - d.root.position.x) * 2.2;
      let steerY = (goalY - d.root.position.y) * 2.6;
      let steerZ = (goalZ - d.root.position.z) * 2.2;

      for (let j = 0; j < drones.length; j++) {
        if (i === j) continue;
        const o = drones[j];
        const rx = d.root.position.x - o.root.position.x;
        const ry = d.root.position.y - o.root.position.y;
        const rz = d.root.position.z - o.root.position.z;
        const distSq = rx * rx + ry * ry + rz * rz;
        if (distSq < 6.25 && distSq > 1e-4) {
          const dist = Math.sqrt(distSq);
          const push = ((2.5 - dist) / dist) * 4.5;
          steerX += rx * push;
          steerY += ry * push * 0.5;
          steerZ += rz * push;
        }
      }

      const pdx = d.root.position.x - eye.x;
      const pdz = d.root.position.z - eye.z;
      const pHoriz = Math.hypot(pdx, pdz);
      if (pHoriz < 4.5 && pHoriz > 1e-3) {
        const repel = ((4.5 - pHoriz) / pHoriz) * 7.0;
        steerX += pdx * repel;
        steerZ += pdz * repel;
      }

      const maxSpd = spec.speed * bossSpeedMul;
      const steerLen = Math.hypot(steerX, steerY, steerZ);
      if (steerLen > maxSpd) {
        const k = maxSpd / steerLen;
        steerX *= k;
        steerY *= k;
        steerZ *= k;
      }

      const blend = Math.min(1, step * 4.2);
      d.vel.x += (steerX - d.vel.x) * blend;
      d.vel.y += (steerY - d.vel.y) * blend;
      d.vel.z += (steerZ - d.vel.z) * blend;

      d.root.position.x = clamp(d.root.position.x + (d.vel.x + d.knockVel.x) * step, BOUNDS.minX, BOUNDS.maxX);
      d.root.position.y = clamp(d.root.position.y + (d.vel.y + d.knockVel.y) * step, BOUNDS.minY, BOUNDS.maxY);
      d.root.position.z = clamp(d.root.position.z + (d.vel.z + d.knockVel.z) * step, BOUNDS.minZ, BOUNDS.maxZ);

      if (level) d.root.position.y = Math.max(d.type === "regent" ? 4.1 : 3.02, d.root.position.y);

      const knockDecay = Math.exp(-step * 9.5);
      d.knockVel.scaleInPlace(knockDecay);
      d.flinchPitch *= knockDecay;
      d.recoilZ *= Math.exp(-step * 11.0);
      d.squash *= Math.exp(-step * 12.0);
      if (d.stunTimer > 0) d.stunTimer = Math.max(0, d.stunTimer - step);

      // Face player cleanly
      tmpVecA.set(eye.x, eye.y - 0.15, eye.z);
      d.root.lookAt(tmpVecA);

      // Progressive damage state: wounded drones cant sideways & emit intermittent smoke/sparks!
      const damaged = d.type === "regent" ? d.hp < 44 : d.hp === 1 || (d.maxHp >= 4 && d.hp <= 2);
      if (damaged) {
        d.woundedRoll = Math.sin(d.age * 7.5 + d.phase) * 0.14 + (d.id % 2 ? 0.14 : -0.14);
        d.smokeTimer -= step;
        if (d.smokeTimer <= 0) {
          d.smokeTimer = d.type === "regent" ? randRange(0.14, 0.26) : randRange(0.28, 0.52);
          spawnFxBurst(d.root.position, 0, d.type === "regent" ? 2 : 1, false, d.type === "regent", 1);
        }
      } else {
        d.woundedRoll *= Math.exp(-step * 6.0);
      }

      // Expressive archetype posture & banking roll
      const toEyeX = eye.x - d.root.position.x;
      const toEyeZ = eye.z - d.root.position.z;
      const hLen = Math.max(0.01, Math.hypot(toEyeX, toEyeZ));
      const rightX = toEyeZ / hLen;
      const rightZ = -toEyeX / hLen;
      const latSpeed = d.vel.x * rightX + d.vel.z * rightZ;

      const bankScale = d.type === "striker" ? 0.15 : d.type === "scout" ? 0.12 : 0.06;
      const idleTilt = d.type === "scout" ? Math.sin(d.age * 2.1 + d.phase) * 0.09 : 0;
      const aggroPitch = d.type === "striker" ? 0.16 : d.type === "regent" && d.enraged ? 0.12 : 0;
      const chargePull = d.charging ? -0.18 * clamp(1 - d.chargeTimer / spec.telegraphDur, 0, 1) : 0;

      d.hull.rotation.z = clamp(-latSpeed * bankScale + idleTilt + d.woundedRoll, -0.52, 0.52);
      d.hull.rotation.x = d.flinchPitch + aggroPitch + (d.stunTimer > 0 ? -0.28 : 0);
      d.hull.position.z = d.recoilZ + chargePull;
      d.hull.scaling.set(1 + d.squash * 0.7, 1 - d.squash * 0.65, 1 - d.squash * 0.5);

      // Gyroscopic ring rotation & Regent crown animation
      const spinMult = d.flashTimer > 0 ? 4.2 : d.stunTimer > 0 ? -2.2 : d.charging ? 3.2 : d.enraged ? 1.8 : 1.0;
      d.ringAngle += d.ringSpeed * spinMult * step * (1 + air * 1.4 + hit * 1.6);
      const voice = music?.bands[(d.id * 5) % 32] || 0;
      d.ring.scaling.setAll(1 + 0.14 * bass + 0.09 * voice);
      if (d.type === "striker") {
        // Spin cleanly in-plane behind the fuselage like a predator turbine halo
        d.ring.rotation.y = 0;
        d.ring.rotation.z = d.ringAngle;
      } else {
        d.ring.rotation.y = d.ringAngle;
        if (d.type === "warden" || d.type === "regent") {
          d.ring.rotation.z = Math.sin(d.ringAngle * 0.6) * (d.type === "warden" ? 0.06 : 0.24);
        }
      }
      if (d.crowns && d.crowns.length > 0) {
        const rageSpin = d.enraged ? 2.4 : 1.0;
        for (let j = 0; j < d.crowns.length; j++) {
          const c = d.crowns[j];
          c.rotation.z += step * rageSpin * (j % 2 ? -1.4 : 1.1);
          c.rotation.y = (j - 1) * 0.72 + Math.sin(d.age * (d.enraged ? 3.6 : 1.6) + j) * 0.26;
          if (d.enraged) c.material = j === 1 ? matCoreFlash : matCrownRage;
        }
      }

      // Multi-stage weapon telegraph & firing cadence
      let imminent = false;
      if (!won && !practice) {
        if (d.burstRemaining > 0) {
          imminent = true;
          d.burstGap -= step;
          if (d.burstGap <= 0) {
            d.burstRemaining -= 1;
            d.burstGap = 0.22;
            fireDroneWeapon(d, eye, playerVel);
          }
        } else if (d.charging) {
          d.chargeTimer -= step;
          const p = clamp(1 - d.chargeTimer / spec.telegraphDur, 0, 1);
          imminent = p > 0.68;
          d.telegraph.setEnabled(true);
          d.telCone.setEnabled(true);

          const ringScale = spec.telScale * (1.75 - p * 1.12);
          d.telegraph.scaling.set(ringScale, ringScale, 1);
          d.telegraph.rotation.z = p * Math.PI * 1.5;
          d.telegraph.material = imminent ? matTelegraphHot : matTelegraph;

          const coneScale = (d.type === "regent" ? 2.1 : 1.0) * (0.45 + p * 0.85);
          d.telCone.scaling.set(coneScale * (1.2 - p * 0.6), coneScale * (1.2 - p * 0.6), coneScale * 1.15);
          d.telCone.material = imminent ? matTelegraphConeHot : matTelegraphCone;

          if (d.chargeTimer <= 0) {
            d.charging = false;
            d.telegraph.setEnabled(false);
            d.telCone.setEnabled(false);
            fireDroneWeapon(d, eye, playerVel);
            if (d.type === "striker") {
              d.burstRemaining = 1;
              d.burstGap = 0.22;
            }
            d.fireTimer = randRange(spec.cooldownMin, spec.cooldownMax);
          }
        } else {
          d.telegraph.setEnabled(false);
          d.telCone.setEnabled(false);
          d.fireTimer -= step;
          if (d.fireTimer <= 0 && globalFireGap <= 0 && matchTime >= 2.45) {
            d.charging = true;
            d.chargeTimer = spec.telegraphDur;
            globalFireGap = wave === 3 ? (Math.min(level, 3) >= 3 ? 0.30 : 0.32) : 0.42;
          }
        }
      } else {
        d.telegraph.setEnabled(false);
        d.telCone.setEnabled(false);
      }

      d.root.charging = d.charging;
      // Expressive visor/face color priority:
      // white hit-flash > pulse stun > imminent fire flash > orange charge > wounded flicker > archetype idle
      if (d.flashTimer > 0) {
        d.flashTimer = Math.max(0, d.flashTimer - step);
        d.core.material = matCoreFlash;
      } else if (d.stunTimer > 0) {
        d.core.material = Math.sin(d.age * 45) > 0 ? matCoreStun : matCoreFlash;
      } else if (imminent) {
        d.core.material = matCoreImminent;
      } else if (d.charging || d.burstRemaining > 0) {
        d.core.material = matCoreCharge;
      } else if (damaged && Math.sin(d.age * 16 + d.phase) > 0.25) {
        d.core.material = d.type === "regent" ? matCoreRegentRage : matCoreDamaged;
      } else {
        d.core.material = d.enraged ? matCoreRegentRage : spec.idleMat;
      }
    }

    // Update enemy plasma bolts & finned missiles with energized trails and rich impacts
    for (let i = bolts.length - 1; i >= 0; i--) {
      const b = bolts[i];
      b.age += step;
      tmpVecA.copyFrom(b.pos);
      b.pos.addInPlace(b.vel.scale(step));

      if (level && wallDistance(level, tmpVecA, b.vel, step + 1e-6) <= step) {
        spawnProjectileImpact(b.pos, b.kind, "wall");
        b.mesh.dispose();
        bolts.splice(i, 1);
        continue;
      }
      if (!won && boltHitsPlayer(tmpVecA, b.pos, b.radius, eye)) {
        if (matchTime >= 4.0 && typeof damage === "function") {
          damage(b.damage, b.sourcePos.clone());
        }
        spawnProjectileImpact(b.pos, b.kind, "player");
        b.mesh.dispose();
        bolts.splice(i, 1);
        continue;
      }
      if (
        b.age >= b.maxLife ||
        Math.abs(b.pos.x) >= BOLT_LIMITS.x ||
        Math.abs(b.pos.z) >= BOLT_LIMITS.z ||
        b.pos.y <= BOLT_LIMITS.minY ||
        b.pos.y >= BOLT_LIMITS.maxY
      ) {
        spawnProjectileImpact(b.pos, b.kind, "wall");
        b.mesh.dispose();
        bolts.splice(i, 1);
        continue;
      }

      // Energized flight trail cadence (denser smoky fire wake on finned missiles)
      b.trailTimer -= step;
      if (b.trailTimer <= 0) {
        spawnTrailNode(b.pos, b.dir, b.kind);
        b.trailTimer = b.kind === "regent" ? 0.036 : b.kind === "warden" ? 0.044 : 0.052;
      }

      b.mesh.position.copyFrom(b.pos);
      b.roll += step * (b.kind === "regent" ? 6.5 : b.kind === "warden" ? 5.2 : 11.5);
      b.mesh.rotation.z = b.roll;
      // Subtle exhaust pulse on missiles so they stay electric against disco washes
      if (b.kind === "warden" || b.kind === "regent") {
        const pulseScale = 1.0 + Math.sin(b.age * 36) * 0.06;
        b.mesh.scaling.set(1.0, 1.0, pulseScale);
      }
    }

    // Update transient debris shards, sparks, energized trails, smoke, and shockwaves
    for (let i = fx.length - 1; i >= 0; i--) {
      const item = fx[i];
      item.age += step;
      if (item.age >= item.life) {
        item.mesh.dispose();
        fx.splice(i, 1);
        continue;
      }
      const u = item.age / item.life;
      if (item.kind === "shard") {
        item.vel.y -= 12.5 * step;
        item.mesh.position.x += item.vel.x * step;
        item.mesh.position.y = Math.max(0.05, item.mesh.position.y + item.vel.y * step);
        item.mesh.position.z += item.vel.z * step;
        item.mesh.rotation.x += item.rotVel.x * step;
        item.mesh.rotation.y += item.rotVel.y * step;
        item.mesh.rotation.z += item.rotVel.z * step;
        item.mesh.scaling.setAll(item.baseScale * (1 - u * 0.85));
      } else if (item.kind === "spark") {
        item.mesh.position.addInPlace(item.vel.scale(step));
        const shrink = item.baseScale * (1 - u);
        item.mesh.scaling.set(shrink, shrink, shrink * (1.2 - u * 0.5));
      } else if (item.kind === "trail") {
        item.mesh.position.addInPlace(item.vel.scale(step));
        const s = item.baseScale * (1 - u);
        item.mesh.scaling.set(Math.max(0.02, s * 0.9), Math.max(0.02, s * 0.9), Math.max(0.05, 1.0 - u * 0.55));
      } else if (item.kind === "smoke") {
        item.mesh.position.addInPlace(item.vel.scale(step));
        item.mesh.rotation.x += item.rotVel.x * step;
        item.mesh.rotation.y += item.rotVel.y * step;
        const grow = item.baseScale * (0.7 + u * 1.1) * (1 - u * 0.65);
        item.mesh.scaling.setAll(Math.max(0.02, grow));
      } else if (item.kind === "shock") {
        item.mesh.scaling.setAll(0.35 + u * 2.25 * item.baseScale);
        if (item.rotVel) item.mesh.rotation.z += item.rotVel.z * step;
      }
    }

    return stateOut();
  }

  function selectDrone(origin, direction, skip = null) {
    if (!active || won || drones.length === 0 || !origin || !direction) return null;

    const dirLen = direction.length();
    if (dirLen < 1e-6) return null;
    const dir = direction.scale(1 / dirLen);

    const occlusion = wallDistance(level, origin, dir);
    let bestIndex = -1;
    let bestScore = Infinity;
    let bestClosest = null;

    for (let i = 0; i < drones.length; i++) {
      const d = drones[i];
      if (skip && typeof skip.has === 'function' && skip.has(d)) continue;
      const center = d.root.position;
      tmpVecB.copyFrom(center).subtractInPlace(origin);
      const t = B.Vector3.Dot(tmpVecB, dir);
      if (t <= 0.15 || t > 48 || t > occlusion || (level && wallDistance(level, origin, tmpVecB) < 1)) continue;

      const closest = origin.add(dir.scale(t));
      const perpDist = B.Vector3.Distance(center, closest);

      const assistCone = Math.min(0.88, t * 0.088);
      const effectiveRadius = d.spec.hitRadius + assistCone;
      if (perpDist > effectiveRadius) continue;

      const directBonus = perpDist <= d.spec.hitRadius ? 0 : 3.5;
      const normMiss = perpDist / effectiveRadius;
      const score = directBonus + t * 0.35 + normMiss * 6.0;

      if (score < bestScore) {
        bestScore = score;
        bestIndex = i;
        bestClosest = closest;
      }
    }

    if (bestIndex < 0) return null;
    return { drone: drones[bestIndex], bestIndex, bestClosest, dir };
  }

  function sight(origin, direction) {
    const r = selectDrone(origin, direction);
    return r ? { charging: r.drone.charging && r.drone.type !== 'regent', type: r.drone.type, hp: r.drone.hp, max: r.drone.spec.hp } : null;
  }

  function pulse() {
    const count = bolts.length;
    for (const b of bolts) {
      spawnProjectileImpact(b.pos, b.kind, "pulse");
    }
    clearBolts();
    for (const d of drones) {
      d.charging = false;
      d.burstRemaining = 0;
      d.telegraph.setEnabled(false);
      d.telCone.setEnabled(false);
      d.fireTimer = Math.max(1.75, d.fireTimer);
      d.flashTimer = 0.16;
      d.stunTimer = 0.65;
      d.flinchPitch = -0.38;
      d.recoilZ = -0.28;
    }
    return count;
  }

  function shoot(origin, direction, power = 1, skip = null) {
    const result = selectDrone(origin, direction, skip);
    if (!result) return null;
    const { drone: target, bestIndex, bestClosest, dir } = result;
    if (skip && typeof skip.add === 'function') skip.add(target);
    const center = target.root.position;

    const radial = bestClosest.subtract(center);
    const rLen = radial.length();
    const shellR = target.spec.visualRadius * 0.86;
    if (rLen > shellR && rLen > 1e-4) radial.scaleInPlace(shellR / rLen);
    const impactPoint = center.add(radial).subtract(dir.scale(target.spec.visualRadius * 0.42));

    // One counter per charge, even when several rays hit in one shot.
    const counter = target.charging && target.type !== 'regent';
    if (counter) {
      target.charging = false;
      target.telegraph.setEnabled(false);
      target.telCone.setEnabled(false);
      target.stunTimer = 0.48;
      target.fireTimer = Math.max(1.25, target.fireTimer);
    }
    const basePower = Number.isFinite(power) ? Math.max(0, power) : 1;
    target.hp -= basePower + (counter ? 1 : 0);
    const killed = target.hp <= 0;

    if (killed) {
      kills += 1;
      const boomPos = center.clone();
      const wasBoss = target.type === "regent";
      disposeDrone(target);
      drones.splice(bestIndex, 1);
      spawnFxBurst(boomPos, wasBoss ? 22 : 12, wasBoss ? 24 : 15, true, wasBoss, wasBoss ? 6 : 2);

      if (kills >= TOTAL_HOSTILES && wave >= WAVE_PLANS.length && drones.length === 0) {
        won = true;
        clearBolts();
      }
    } else {
      target.flashTimer = 0.11;
      target.flinchPitch = -0.28;
      target.recoilZ = target.type === "regent" ? -0.14 : -0.24;
      target.squash = target.type === "regent" ? 0.06 : 0.14;
      target.knockVel.addInPlace(dir.scale(target.type === "regent" ? 0.12 : 3.4));
      target.knockVel.y += 0.45;
      // Dramatic Phase 2 Enrage transition on the Regent (+ emergency supply escorts)!
      if (!practice && target.type === "regent" && !target.enraged && target.hp < 44) {
        target.enraged = true;
        spawnFxBurst(center, 10, 18, true, true, 4);
        if (drones.length <= 6) {
          spawnBossReinforcements(['scout', 'striker'], prevPlayerPos || tmpPlayerFallback);
          bossReinforceTimer = 0;
        }
      } else if (target.type === "regent" && !target.enraged && target.hp < 44) {
        target.enraged = true;
        spawnFxBurst(center, 10, 18, true, true, 4);
      }
      spawnFxBurst(impactPoint, basePower >= 2 ? 3 : 2, basePower >= 2 ? 9 : 6, false, target.enraged, target.hp === 1 ? 1 : 0);
    }

    return { point: impactPoint, counter, killed, type: target.type };
  }

  // An idle Scout shares the live geometry without entering the simulation.
  const model = new B.TransformNode('attract', scene);
  const shell = tplHull.scout.createInstance('attract-hull');
  const rotor = tplRing.scout.createInstance('attract-rotor');
  const eye = tplVisor.scout.clone('attract-eye');
  shell.parent = rotor.parent = model;
  eye.parent = shell;
  eye.material = matCoreScout;
  eye.setEnabled(true);
  model.setEnabled(false);
  function showcase(t, aspect) {
    model.setEnabled(t !== null && aspect >= 1.25);
    if (!model.isEnabled()) return;
    // Camera looks down the deck, framed against the eclipse.
    model.scaling.setAll(Math.min(.86,aspect*.49));
    model.position.set(4.61 + 0.085*Math.sin(t*.81), 1.88 + 0.075*Math.sin(1.63*t), -3.7);
    model.rotation.set(.08 + .065*Math.sin(t), Math.PI + .47 + .16*Math.sin(t*.65), -.14 + .065*Math.sin(t*1.25));
    rotor.rotation.y = t * .7;
    shell.rotation.z = .06*Math.cos(t*.87);
  }
  return { reset, update, shoot, clear, pulse, sight, showcase };
}
