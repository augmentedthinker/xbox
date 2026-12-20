import {wallDistance} from './rooms.js?v=7'
// PERIHELION • 01 / Glasshouse — Combat System (Carbon · Vault)
// Wave director, procedural solar-observatory drones, dodgeable plasma bolts,
// controller-first hitscan bullet magnetism, and low-draw-call instanced FX.

export function createCombat(scene) {
  const B = globalThis.BABYLON;
  if (!B) throw new Error("BABYLON global is required before createCombat(scene).");

  const routes = [
    ['ssss','stwts','tswtwst'],
    ['ststs','wttssw','ttwswtt'],
    ['stwtts','wsttswt','twwttwt'],
    ['wtstwt','wtwtwtw','tsrst']
  ].map(bay=>bay.map(row=>Array.from(row,c=>({s:'scout',t:'striker',w:'warden',r:'regent'})[c])))
  let level=0, WAVE_PLANS=routes[0], TOTAL_HOSTILES=16

  // Observatory safe flight volume (walls at ±14, floor 0, ceiling 9).
  const BOUNDS = { minX: -11.8, maxX: 11.8, minZ: -11.6, maxZ: 11.4, minY: 1.55, maxY: 6.1 };
  const BOLT_LIMITS = { x: 13.85, z: 13.85, minY: 0.08, maxY: 8.85 };

  // Palette aligned with Glasshouse brief: bone ceramic, graphite, safety orange, ice blue.
  const COL = {
    bone: new B.Color4(0.925, 0.902, 0.863, 1),
    boneShade: new B.Color4(0.79, 0.765, 0.72, 1),
    graphite: new B.Color4(0.145, 0.165, 0.195, 1),
    graphiteMid: new B.Color4(0.235, 0.265, 0.31, 1),
    orange: new B.Color4(1.0, 0.365, 0.12, 1),
    amber: new B.Color4(1.0, 0.64, 0.18, 1),
    ice: new B.Color4(0.46, 0.91, 1.0, 1),
    hotWhite: new B.Color4(1.0, 0.98, 0.94, 1),
    darkCollar: new B.Color4(0.12, 0.08, 0.09, 1),
  };

  // --- Shared Materials (created once, zero per-frame allocations) ---
  const matHull = new B.StandardMaterial("peri_combat_hull", scene);
  matHull.diffuseColor = new B.Color3(1, 1, 1);
  // Subtle ambient/emissive lift keeps bone & graphite crisp when backlit by the +Z star.
  matHull.emissiveColor = new B.Color3(0.23, 0.24, 0.27);
  matHull.specularColor = new B.Color3(0.52, 0.5, 0.46);
  matHull.specularPower = 38;
  matHull.backFaceCulling = true;

  function makeUnlitMat(name, r, g, b, alpha = 1) {
    const m = new B.StandardMaterial(name, scene);
    m.disableLighting = true;
    m.emissiveColor = new B.Color3(r, g, b);
    m.diffuseColor = new B.Color3(0, 0, 0);
    m.specularColor = new B.Color3(0, 0, 0);
    if (alpha < 1) {
      m.alpha = alpha;
    }
    return m;
  }

  const matCoreIce = makeUnlitMat("peri_core_ice", 0.42, 0.9, 1.0);
  const matCoreWarden = makeUnlitMat("peri_core_warden", 0.62, 0.95, 1.0);
  const matCoreCharge = makeUnlitMat("peri_core_charge", 1.0, 0.4, 0.1);
  const matCoreFlash = makeUnlitMat("peri_core_flash", 1.0, 1.0, 1.0);
  const matTelegraph = makeUnlitMat("peri_telegraph", 1.0, 0.46, 0.14, 0.78);
  const matBolt = makeUnlitMat("peri_bolt_unlit", 1.0, 1.0, 1.0);
  const matSpark = makeUnlitMat("peri_spark_unlit", 1.0, 0.56, 0.18);
  const matShock = makeUnlitMat("peri_shock_unlit", 1.0, 0.74, 0.36, 0.72);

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

  function mergeTemplate(name, parts, material) {
    for (const p of parts) {
      p.computeWorldMatrix(true);
    }
    const merged = B.Mesh.MergeMeshes(parts, true, true, undefined, false, false);
    merged.name = name;
    merged.material = material;
    merged.useVertexColors = true;
    merged.alwaysSelectAsActiveMesh = false;
    configureNonInteractive(merged);
    merged.setEnabled(false);
    return merged;
  }

  // 1. Heliostat Scout Hull & Ring
  function buildScoutHullTemplate() {
    const parts = [];
    // Upper bone-ceramic carapace dome
    const dome = B.MeshBuilder.CreateSphere("p", { diameterX: 0.96, diameterY: 0.42, diameterZ: 0.9, segments: 12 }, scene);
    dome.position.y = 0.06;
    parts.push(paintMesh(dome, COL.bone));

    // Graphite mid-chassis & recessed optic brow
    const corePod = B.MeshBuilder.CreateCylinder("p", { diameterTop: 0.64, diameterBottom: 0.46, height: 0.28, tessellation: 12 }, scene);
    corePod.position.y = -0.06;
    parts.push(paintMesh(corePod, COL.graphite));

    // Forward dark optic barrel collar (+Z local forward)
    const snout = B.MeshBuilder.CreateCylinder("p", { diameterTop: 0.34, diameterBottom: 0.38, height: 0.28, tessellation: 12 }, scene);
    snout.rotation.x = Math.PI * 0.5;
    snout.position.set(0, -0.01, 0.32);
    parts.push(paintMesh(snout, COL.graphiteMid));

    // Twin swept ceramic cheek cowls + safety-orange wingtips
    for (const side of [-1, 1]) {
      const wing = B.MeshBuilder.CreateBox("p", { width: 0.42, height: 0.1, depth: 0.56 }, scene);
      wing.position.set(side * 0.5, 0.01, -0.04);
      wing.rotation.z = -side * 0.22;
      wing.rotation.y = side * 0.18;
      parts.push(paintMesh(wing, COL.boneShade));

      const tip = B.MeshBuilder.CreateBox("p", { width: 0.12, height: 0.11, depth: 0.44 }, scene);
      tip.position.set(side * 0.72, 0.05, -0.07);
      tip.rotation.z = -side * 0.22;
      tip.rotation.y = side * 0.18;
      parts.push(paintMesh(tip, COL.orange));
    }

    // Ventral stabilizer keel
    const keel = B.MeshBuilder.CreateBox("p", { width: 0.1, height: 0.24, depth: 0.38 }, scene);
    keel.position.set(0, -0.24, -0.08);
    parts.push(paintMesh(keel, COL.graphite));

    return mergeTemplate("peri_tpl_scout_hull", parts, matHull);
  }

  function buildScoutRingTemplate() {
    const parts = [];
    const torus = B.MeshBuilder.CreateTorus("p", { diameter: 1.24, thickness: 0.055, tessellation: 24 }, scene);
    torus.rotation.x = 0.28;
    parts.push(paintMesh(torus, COL.graphiteMid));

    for (let i = 0; i < 4; i++) {
      const ang = (i * Math.PI) / 2;
      const node = B.MeshBuilder.CreateBox("p", { width: 0.11, height: 0.09, depth: 0.11 }, scene);
      node.position.set(Math.cos(ang) * 0.62, Math.sin(ang) * 0.62 * Math.sin(0.28), Math.sin(ang) * 0.62 * Math.cos(0.28));
      parts.push(paintMesh(node, i % 2 === 0 ? COL.orange : COL.ice));
    }
    return mergeTemplate("peri_tpl_scout_ring", parts, matHull);
  }

  // 2. Corona Striker Hull & Ring (sleek canted delta interceptor)
  function buildStrikerHullTemplate() {
    const parts = [];
    const spine = B.MeshBuilder.CreateCylinder("p", { diameterTop: 0.18, diameterBottom: 0.56, height: 1.05, tessellation: 6 }, scene);
    spine.rotation.x = Math.PI * 0.5;
    spine.position.set(0, 0.03, -0.05);
    parts.push(paintMesh(spine, COL.bone));

    const belly = B.MeshBuilder.CreateBox("p", { width: 0.44, height: 0.22, depth: 0.72 }, scene);
    belly.position.set(0, -0.08, 0.02);
    parts.push(paintMesh(belly, COL.graphite));

    for (const side of [-1, 1]) {
      // Swept dihedral delta blade
      const blade = B.MeshBuilder.CreateBox("p", { width: 0.66, height: 0.075, depth: 0.46 }, scene);
      blade.position.set(side * 0.48, 0.06, -0.08);
      blade.rotation.z = side * 0.32;
      blade.rotation.y = -side * 0.34;
      parts.push(paintMesh(blade, COL.bone));

      // Safety-orange leading edge chevron
      const edge = B.MeshBuilder.CreateBox("p", { width: 0.58, height: 0.082, depth: 0.11 }, scene);
      edge.position.set(side * 0.47, 0.065, 0.12);
      edge.rotation.z = side * 0.32;
      edge.rotation.y = -side * 0.34;
      parts.push(paintMesh(edge, COL.orange));

      // Underslung graphite pulse pod
      const pod = B.MeshBuilder.CreateCylinder("p", { diameter: 0.12, height: 0.56, tessellation: 8 }, scene);
      pod.rotation.x = Math.PI * 0.5;
      pod.position.set(side * 0.22, -0.15, 0.18);
      parts.push(paintMesh(pod, COL.graphiteMid));
    }

    return mergeTemplate("peri_tpl_striker_hull", parts, matHull);
  }

  function buildStrikerRingTemplate() {
    const parts = [];
    const ring = B.MeshBuilder.CreateTorus("p", { diameter: 0.96, thickness: 0.05, tessellation: 20 }, scene);
    ring.rotation.z = Math.PI * 0.5;
    parts.push(paintMesh(ring, COL.orange));

    const inner = B.MeshBuilder.CreateTorus("p", { diameter: 0.78, thickness: 0.04, tessellation: 18 }, scene);
    inner.rotation.x = Math.PI * 0.5;
    parts.push(paintMesh(inner, COL.graphiteMid));
    return mergeTemplate("peri_tpl_striker_ring", parts, matHull);
  }

  // 3. Perihelion Warden Hull & Dual Gyro Halo (command solar sentinel, 4 HP)
  function buildWardenHullTemplate() {
    const parts = [];
    const crown = B.MeshBuilder.CreateCylinder("p", { diameterTop: 0.72, diameterBottom: 1.24, height: 0.36, tessellation: 8 }, scene);
    crown.position.y = 0.24;
    parts.push(paintMesh(crown, COL.bone));

    const chin = B.MeshBuilder.CreateCylinder("p", { diameterTop: 1.18, diameterBottom: 0.62, height: 0.34, tessellation: 8 }, scene);
    chin.position.y = -0.24;
    parts.push(paintMesh(chin, COL.boneShade));

    const coreHousing = B.MeshBuilder.CreateCylinder("p", { diameter: 0.88, height: 0.34, tessellation: 12 }, scene);
    parts.push(paintMesh(coreHousing, COL.graphite));

    const visorFrame = B.MeshBuilder.CreateBox("p", { width: 0.68, height: 0.12, depth: 0.22 }, scene);
    visorFrame.position.set(0, 0.14, 0.42);
    parts.push(paintMesh(visorFrame, COL.orange));

    // Four symmetrical solar-collector shield vanes
    for (let i = 0; i < 4; i++) {
      const ang = (i * Math.PI) / 2 + Math.PI * 0.25;
      const vane = B.MeshBuilder.CreateBox("p", { width: 0.22, height: 0.62, depth: 0.36 }, scene);
      vane.position.set(Math.cos(ang) * 0.68, 0, Math.sin(ang) * 0.68);
      vane.rotation.y = -ang;
      parts.push(paintMesh(vane, i < 2 ? COL.bone : COL.graphiteMid));

      const trim = B.MeshBuilder.CreateBox("p", { width: 0.08, height: 0.56, depth: 0.09 }, scene);
      trim.position.set(Math.cos(ang) * 0.82, 0, Math.sin(ang) * 0.82);
      trim.rotation.y = -ang;
      parts.push(paintMesh(trim, COL.orange));
    }

    return mergeTemplate("peri_tpl_warden_hull", parts, matHull);
  }

  function buildWardenRingTemplate() {
    const parts = [];
    const outer = B.MeshBuilder.CreateTorus("p", { diameter: 1.66, thickness: 0.065, tessellation: 28 }, scene);
    outer.rotation.x = 0.38;
    parts.push(paintMesh(outer, COL.graphiteMid));

    const cross = B.MeshBuilder.CreateTorus("p", { diameter: 1.48, thickness: 0.05, tessellation: 24 }, scene);
    cross.rotation.z = 0.45;
    cross.rotation.x = -0.35;
    parts.push(paintMesh(cross, COL.orange));

    for (let i = 0; i < 6; i++) {
      const a = (i * Math.PI) / 3;
      const pip = B.MeshBuilder.CreateBox("p", { width: 0.13, height: 0.13, depth: 0.13 }, scene);
      pip.position.set(Math.cos(a) * 0.83, Math.sin(a) * 0.83 * Math.sin(0.38), Math.sin(a) * 0.83 * Math.cos(0.38));
      parts.push(paintMesh(pip, i % 2 === 0 ? COL.amber : COL.bone));
    }
    return mergeTemplate("peri_tpl_warden_ring", parts, matHull);
  }

  // 4. High-visibility Dodgeable Plasma Bolt Templates (white core + orange fins + dark contrast collar)
  function buildBoltTemplate(name, shroudColor, finColor, scale = 1) {
    const parts = [];
    const needle = B.MeshBuilder.CreateCylinder(
      "p",
      { diameterTop: 0.07 * scale, diameterBottom: 0.17 * scale, height: 0.78 * scale, tessellation: 8 },
      scene
    );
    needle.rotation.x = Math.PI * 0.5;
    needle.position.z = 0.06 * scale;
    parts.push(paintMesh(needle, COL.hotWhite));

    const head = B.MeshBuilder.CreateSphere("p", { diameter: 0.28 * scale, segments: 8 }, scene);
    head.position.z = 0.24 * scale;
    parts.push(paintMesh(head, shroudColor));

    // Contrast collar ensures crisp readability even directly in front of the blazing +Z solar disc.
    const collar = B.MeshBuilder.CreateTorus(
      "p",
      { diameter: 0.34 * scale, thickness: 0.055 * scale, tessellation: 14 },
      scene
    );
    collar.rotation.x = Math.PI * 0.5;
    collar.position.z = 0.12 * scale;
    parts.push(paintMesh(collar, COL.darkCollar));

    for (let i = 0; i < 2; i++) {
      const fin = B.MeshBuilder.CreateBox(
        "p",
        { width: 0.42 * scale, height: 0.045 * scale, depth: 0.86 * scale },
        scene
      );
      fin.rotation.z = (i * Math.PI) / 2;
      fin.position.z = -0.1 * scale;
      parts.push(paintMesh(fin, finColor));
    }

    return mergeTemplate(name, parts, matBolt);
  }

  const tplHull = {
    scout: buildScoutHullTemplate(),
    striker: buildStrikerHullTemplate(),
    warden: buildWardenHullTemplate(),
  };
  const tplRing = {
    scout: buildScoutRingTemplate(),
    striker: buildStrikerRingTemplate(),
    warden: buildWardenRingTemplate(),
  };

  const tplBoltStd = buildBoltTemplate("peri_tpl_bolt_std", COL.orange, COL.orange, 1.0);
  const tplBoltHeavy = buildBoltTemplate("peri_tpl_bolt_hvy", COL.amber, COL.orange, 1.18);

  const tplCoreBase = B.MeshBuilder.CreateSphere("peri_tpl_core", { diameter: 0.3, segments: 10 }, scene);
  configureNonInteractive(tplCoreBase);
  tplCoreBase.setEnabled(false);

  const tplTelegraphRing = B.MeshBuilder.CreateTorus(
    "peri_tpl_telegraph",
    { diameter: 0.72, thickness: 0.045, tessellation: 20 },
    scene
  );
  tplTelegraphRing.rotation.x = Math.PI * 0.5;
  tplTelegraphRing.material = matTelegraph;
  configureNonInteractive(tplTelegraphRing);
  tplTelegraphRing.setEnabled(false);

  // Armor debris shard & glowing plasma spark templates (1 draw call each via instances)
  const tplArmorShard = mergeTemplate(
    "peri_tpl_shard",
    [
      paintMesh(B.MeshBuilder.CreateBox("p", { width: 0.22, height: 0.06, depth: 0.16 }, scene), COL.bone),
      paintMesh(
        (() => {
          const trim = B.MeshBuilder.CreateBox("p", { width: 0.08, height: 0.065, depth: 0.16 }, scene);
          trim.position.x = 0.08;
          return trim;
        })(),
        COL.orange
      ),
    ],
    matHull
  );

  const tplSpark = B.MeshBuilder.CreateBox("peri_tpl_spark", { width: 0.075, height: 0.075, depth: 0.28 }, scene);
  tplSpark.material = matSpark;
  configureNonInteractive(tplSpark);
  tplSpark.setEnabled(false);

  const tplShock = B.MeshBuilder.CreateSphere("peri_tpl_shock", { diameter: 0.9, segments: 10 }, scene);
  tplShock.material = matShock;
  configureNonInteractive(tplShock);
  tplShock.setEnabled(false);

  // Archetype tuning table
  const ARCHETYPES = {
    scout: {
      hp: 3,
      hitRadius: 0.8,
      visualRadius: 0.5,
      coreZ: 0.38,
      coreScale: 0.95,
      speed: 2.55,
      weaveX: 2.8,
      weaveY: 0.55,
      weaveZ: 1.45,
      cooldownMin: 2.15,
      cooldownMax: 3.1,
      telegraphDur: 0.56,
      boltSpeed: 11.8,
      boltDamage: 14,
      idleMat: matCoreIce,
    },
    striker: {
      hp: 3,
      hitRadius: 0.82,
      visualRadius: 0.5,
      coreZ: 0.36,
      coreScale: 0.88,
      speed: 3.65,
      weaveX: 4.2,
      weaveY: 0.75,
      weaveZ: 1.9,
      cooldownMin: 2.25,
      cooldownMax: 3.25,
      telegraphDur: 0.52,
      boltSpeed: 13.0,
      boltDamage: 13,
      idleMat: matCoreIce,
    },
    warden: {
      hp: 4,
      hitRadius: 1.0,
      visualRadius: 0.66,
      coreZ: 0.44,
      coreScale: 1.32,
      speed: 1.95,
      weaveX: 2.2,
      weaveY: 0.42,
      weaveZ: 1.1,
      cooldownMin: 2.75,
      cooldownMax: 3.7,
      telegraphDur: 0.68,
      boltSpeed: 12.2,
      boltDamage: 16,
      idleMat: matCoreWarden,
    },
  };

  // --- Deterministic-friendly PRNG seeded on reset so runs feel lively yet reproducible ---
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

  function spawnFxBurst(center, shardCount, sparkCount, withShock) {
    // Cap total concurrent FX particles to keep draw/CPU overhead tiny.
    if (fx.length > 96) {
      const drop = fx.splice(0, fx.length - 64);
      for (const item of drop) item.mesh.dispose();
    }

    for (let i = 0; i < shardCount; i++) {
      const m = tplArmorShard.createInstance("peri_fx_sh_" + nextId++);
      configureNonInteractive(m);
      m.position.copyFrom(center);
      const s = randRange(0.75, 1.35);
      m.scaling.set(s, s, s);
      m.rotation.set(randRange(0, 6.28), randRange(0, 6.28), randRange(0, 6.28));
      const theta = randRange(0, Math.PI * 2);
      const up = randRange(1.2, 4.8);
      const spd = randRange(2.4, 6.8);
      fx.push({
        kind: "shard",
        mesh: m,
        vel: new B.Vector3(Math.cos(theta) * spd, up, Math.sin(theta) * spd),
        rotVel: new B.Vector3(randRange(-9, 9), randRange(-9, 9), randRange(-9, 9)),
        age: 0,
        life: randRange(0.45, 0.78),
        baseScale: s,
      });
    }

    for (let i = 0; i < sparkCount; i++) {
      const m = tplSpark.createInstance("peri_fx_sp_" + nextId++);
      configureNonInteractive(m);
      m.position.copyFrom(center);
      const theta = randRange(0, Math.PI * 2);
      const elev = randRange(-0.6, 0.85);
      const spd = randRange(5.0, 12.5);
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
        life: randRange(0.18, 0.34),
        baseScale: randRange(0.75, 1.3),
      });
    }

    if (withShock) {
      const shock = tplShock.clone("peri_fx_shock_" + nextId++);
      configureNonInteractive(shock);
      shock.setEnabled(true);
      shock.position.copyFrom(center);
      shock.scaling.setAll(0.35);
      fx.push({
        kind: "shock",
        mesh: shock,
        vel: null,
        rotVel: null,
        age: 0,
        life: 0.26,
        baseScale: 1,
      });
    }
  }

  function computeWaveAnchor(index, count, waveNum, playerPos) {
    // Frame Wave 1 cleanly across the +Z solar observation window; widen flanks in Waves 2 & 3.
    const t = count <= 1 ? 0.5 : index / (count - 1);
    const spreadX = waveNum === 1 ? 8.6 : waveNum === 2 ? 10.2 : 10.8;
    let x = (t - 0.5) * 2 * spreadX + randRange(-0.7, 0.7);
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

    // Keep fair spawn distance (>= 8.5m horizontally) from player's current position.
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

  function spawnWave(waveNum, playerPos) {
    const plan = WAVE_PLANS[waveNum - 1];
    if (!plan) return;

    for (let i = 0; i < plan.length; i++) {
      const type = plan[i];
      const boss=type==='regent'
      const base=ARCHETYPES[boss?'warden':type]
      const spec={...base,hp:base.hp+Math.ceil(level*.6),boltSpeed:base.boltSpeed*(1+.047*level),
        cooldownMin:base.cooldownMin-.1*level,cooldownMax:base.cooldownMax-.13*level,
        speed:base.speed*(1+.085*level)}
      if(boss)Object.assign(spec,{hp:88,hitRadius:1.9,visualRadius:1.55,weaveX:6,weaveY:1.45,
        speed:4.3,cooldownMin:.84,cooldownMax:1.04,telegraphDur:.54,boltDamage:17})
      const anchor = computeWaveAnchor(i, plan.length, waveNum, playerPos);
      if(level>0){
        anchor.y=Math.max(3.3,anchor.y+.48*level)
        if(level===1)anchor.x=clamp(anchor.x*1.2,-11,11)
        if(level>=2&&waveNum>1&&i%3===0&&playerPos.z>-6)anchor.z=-9
        if(boss)anchor.set(0,5.1,7)
      }
      const id = nextId++;

      const root = new B.TransformNode("peri_drone_" + id, scene);
      root.position.copyFrom(anchor);
      root.scaling.setAll(0.28);

      const hull = tplHull[boss?"warden":type].createInstance("peri_hull_" + id);
      configureNonInteractive(hull);
      hull.parent = root;

      const ring = tplRing[boss?"warden":type].createInstance("peri_ring_" + id);
      configureNonInteractive(ring);
      ring.parent = root;

      const core = tplCoreBase.clone("peri_core_" + id);
      configureNonInteractive(core);
      core.setEnabled(true);
      core.material = spec.idleMat;
      core.parent = root;
      core.position.set(0, 0, spec.coreZ);
      core.scaling.setAll(spec.coreScale);

      const telegraph = tplTelegraphRing.clone("peri_tel_" + id);
      configureNonInteractive(telegraph);
      telegraph.setEnabled(false);
      telegraph.parent = root;
      telegraph.position.set(0, 0, spec.coreZ + 0.14);

      if(boss){
        for(let j=0;j<3;j++){
          const crown=B.MeshBuilder.CreateTorus("crown",{diameter:1.47+j*.18,thickness:.033,tessellation:40},scene)
          crown.material=j===1?matCoreCharge:matCoreWarden
          crown.parent=root;crown.rotation.x=Math.PI*.5;crown.rotation.y=(j-1)*.8
        }
      }
      // Face player on arrival
      const lookTarget = new B.Vector3(playerPos.x, anchor.y - 0.2, playerPos.z);
      root.lookAt(lookTarget);

      // Enforce 4.0s opening grace naturally via staggered initial fire timers, plus hard damage gate.
      const openingGrace = waveNum === 1 ? 2.55 : 1.15;
      const fireTimer = openingGrace + i * 0.34 + randRange(0.05, 0.32);

      drones.push({
        id,
        type,
        spec,
        hp: spec.hp,
        maxHp: spec.hp,
        root,
        hull,
        ring,
        core,
        telegraph,
        anchor,
        vel: new B.Vector3(0, 0, 0),
        knockVel: new B.Vector3(0, 0, 0),
        phase: randRange(0, Math.PI * 2),
        freqX: randRange(0.75, 1.18),
        freqY: randRange(1.25, 1.85),
        freqZ: randRange(0.55, 0.92),
        age: 0,
        ringAngle: randRange(0, Math.PI * 2),
        ringSpeed: type === "striker" ? 4.4 : type === "warden" ? 1.9 : 2.6,
        flashTimer: 0,
        flinchPitch: 0,
        fireTimer,
        chargeTimer: 0,
        charging: false,
        burstRemaining: 0,
        burstGap: 0,
      });

      spawnFxBurst(anchor, 0, 5, false);
    }
  }

  function disposeDrone(d) {
    d.telegraph.dispose();
    d.core.dispose();
    d.ring.dispose();
    d.hull.dispose();
    d.root.dispose();
  }

  function clearBolts() {
    while (bolts.length > 0) {
      const b = bolts.pop();
      b.mesh.dispose();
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

    while (drones.length > 0) {
      disposeDrone(drones.pop());
    }
    clearBolts();
    while (fx.length > 0) {
      fx.pop().mesh.dispose();
    }
  }

  let practice = false;
  function reset(training = false, sector=0) {
    level=sector
    WAVE_PLANS=routes[level]
    TOTAL_HOSTILES=WAVE_PLANS.reduce((n,w)=>n+w.length,0)
    playerVel.setAll(0)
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
    spawnWave(1, tmpPlayerFallback);
  }

  function launchBolt(origin, dir, speed, damageAmt, heavy, sourcePos) {
    const tpl = heavy ? tplBoltHeavy : tplBoltStd;
    const mesh = tpl.createInstance("peri_bolt_" + nextId++);
    configureNonInteractive(mesh);
    mesh.position.copyFrom(origin);
    mesh.lookAt(origin.add(dir));

    bolts.push({
      mesh,
      pos: origin.clone(),
      vel: dir.scale(speed),
      dir: dir.clone(),
      damage: damageAmt,
      radius: heavy ? 0.24 : 0.2,
      roll: randRange(0, Math.PI * 2),
      age: 0,
      maxLife: 4.2,
      sourcePos: sourcePos.clone(),
    });
  }

  function fireDroneWeapon(d, playerPos, playerVelHint) {
    const muzzle = d.root.position.clone();
    const toPlayer = playerPos.subtract(muzzle);
    // Aim at upper chest so crouching or lateral strafing cleanly evades incoming fire.
    toPlayer.y -= 0.22;
    const dist = Math.max(0.5, toPlayer.length());
    const baseDir = toPlayer.scale(1 / dist);
    const muzzlePos = muzzle.add(baseDir.scale(d.spec.coreZ + 0.22));

    if (d.type === "warden"||d.type==="regent") {
      // 3-bolt horizontal fan with generous dodge lanes (~13.5 deg spacing)
      const up = B.Vector3.Up();
      let right = B.Vector3.Cross(up, baseDir);
      if (right.lengthSquared() < 1e-4) right = new B.Vector3(1, 0, 0);
      else right.normalize();

      const angles = d.type==="regent"?(d.hp<44?[-.48,-.32,-.16,0,.16,.32,.48]:[-.4,-.2,0,.2,.4]):[-0.235, 0, 0.235];
      for (const a of angles) {
        const ca = Math.cos(a);
        const sa = Math.sin(a);
        const fanDir = baseDir.scale(ca).add(right.scale(sa)).normalize();
        launchBolt(muzzlePos, fanDir, d.spec.boltSpeed, d.spec.boltDamage, true, muzzle);
      }
    } else if (d.type === "striker") {
      // Subtle 22% partial lead on Striker shots to reward active lateral weave
      const tFlight = dist / d.spec.boltSpeed;
      const aimPoint = new B.Vector3(
        playerPos.x + playerVelHint.x * tFlight * 0.22,
        playerPos.y - 0.22,
        playerPos.z + playerVelHint.z * tFlight * 0.22
      );
      const dir = aimPoint.subtract(muzzlePos).normalize();
      launchBolt(muzzlePos, dir, d.spec.boltSpeed, d.spec.boltDamage, false, muzzle);
    } else {
      launchBolt(muzzlePos, baseDir, d.spec.boltSpeed, d.spec.boltDamage, false, muzzle);
    }
  }

  // Swept segment vs vertical player torso capsule so high-dt frames never tunnel bolts.
  function boltHitsPlayer(p0, p1, boltRadius, playerEye) {
    const capTopY = playerEye.y + 0.12;
    const capBotY = Math.max(0.15, playerEye.y - 1.32);
    const hitR = 0.36 + boltRadius;
    const hitRSq = hitR * hitR;

    const seg = p1.subtract(p0);
    // Sample 3 points along frame segment (fast & exact for sub-1.5m frame steps)
    for (let s = 0; s <= 2; s++) {
      const f = s * 0.5;
      const sx = p0.x + seg.x * f;
      const sy = p0.y + seg.y * f;
      const sz = p0.z + seg.z * f;
      const cy = clamp(sy, capBotY, capTopY);
      const dx = sx - playerEye.x;
      const dy = sy - cy;
      const dz = sz - playerEye.z;
      if (dx * dx + dy * dy + dz * dz <= hitRSq) {
        return true;
      }
    }
    return false;
  }

  let prevPlayerPos = null;
  const playerVel = new B.Vector3(0, 0, 0);

  function update(dt, player, damage, music) {
    const bass = music?.bass || 0;
    const air = music?.air || 0;
    const hit = music?.hit || 0;
    matCoreIce.emissiveColor.set(.42+.41*hit, .9-.27*bass, 1);
    matCoreWarden.emissiveColor.set(.62+.32*air, .95-.29*hit, 1);
    const stateOut = () => ({ wave, kills, total: TOTAL_HOSTILES, won, between:!won&&waveDelayTimer>0,
      boss:drones.find(d=>d.type==='regent')?.hp||0 });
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

    // Update active drones
    for (let i = 0; i < drones.length; i++) {
      const d = drones[i];
      const spec = d.spec;
      d.age += step;

      // Warp-in scale curve (instant hitbox, smooth 0.28s visual arrival)
      const arrive = d.age < 0.28 ? 0.28 + (d.age / 0.28) * 0.72 : 1.0;
      d.root.scaling.setAll(arrive*(d.type==="regent"?2.55:1));

      // Smooth figure-8 / Lissajous hover around anchor + mutual drone repulsion
      const t = d.age + d.phase;
      const goalX = clamp(d.anchor.x + Math.sin(t * d.freqX) * spec.weaveX, BOUNDS.minX, BOUNDS.maxX);
      const goalY = clamp(d.anchor.y + Math.sin(t * d.freqY * 1.3) * spec.weaveY, BOUNDS.minY, BOUNDS.maxY);
      const goalZ = clamp(d.anchor.z + Math.cos(t * d.freqZ) * spec.weaveZ, BOUNDS.minZ, BOUNDS.maxZ);

      let steerX = (goalX - d.root.position.x) * 2.2;
      let steerY = (goalY - d.root.position.y) * 2.6;
      let steerZ = (goalZ - d.root.position.z) * 2.2;

      // Keep drones from stacking onto the same sightline or crowding the player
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

      const maxSpd = spec.speed;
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

      // Apply velocity + decaying bullet-hit knockback
      d.root.position.x = clamp(d.root.position.x + (d.vel.x + d.knockVel.x) * step, BOUNDS.minX, BOUNDS.maxX);
      d.root.position.y = clamp(d.root.position.y + (d.vel.y + d.knockVel.y) * step, BOUNDS.minY, BOUNDS.maxY);
      d.root.position.z = clamp(d.root.position.z + (d.vel.z + d.knockVel.z) * step, BOUNDS.minZ, BOUNDS.maxZ);

      if(level)d.root.position.y=Math.max(d.type==="regent"?3.9:3.02,d.root.position.y)
      const knockDecay = Math.exp(-step * 9.5);
      d.knockVel.scaleInPlace(knockDecay);
      d.flinchPitch *= knockDecay;

      // Orient toward player with dynamic strafe banking & hit-flinch pitch
      tmpVecA.set(eye.x, eye.y - 0.15, eye.z);
      d.root.lookAt(tmpVecA);

      // Compute lateral velocity in drone's horizontal frame for expressive banking roll
      const toEyeX = eye.x - d.root.position.x;
      const toEyeZ = eye.z - d.root.position.z;
      const hLen = Math.max(0.01, Math.hypot(toEyeX, toEyeZ));
      const rightX = toEyeZ / hLen;
      const rightZ = -toEyeX / hLen;
      const latSpeed = d.vel.x * rightX + d.vel.z * rightZ;
      d.hull.rotation.z = clamp(-latSpeed * 0.11, -0.42, 0.42);
      d.hull.rotation.x = d.flinchPitch;

      // Gyroscopic ring rotation accelerates while charging or under hit flash
      const spinMult = d.flashTimer > 0 ? 3.8 : d.charging ? 2.8 : 1.0;
      d.ringAngle += d.ringSpeed * spinMult * step * (1 + air*1.7 + hit*2.2);
      d.ring.rotation.y = d.ringAngle;
      const voice = music?.bands[(d.id * 5) % 32] || 0;
      d.ring.scaling.setAll(1 + .29*bass + .22*voice);
      if (!d.charging && !d.burstRemaining) {
        d.core.scaling.setAll(spec.coreScale * (1 + .38*voice + .34*hit));
      }
      if (d.type === "warden") {
        d.ring.rotation.z = Math.sin(d.ringAngle * 0.6) * 0.25;
      }

      // Weapon telegraph & firing cadence (first bolt launches ~3.2s, arrives > 4.4s)
      if (!won && !practice) {
        if (d.burstRemaining > 0) {
          d.burstGap -= step;
          if (d.burstGap <= 0) {
            d.burstRemaining -= 1;
            d.burstGap = 0.22;
            fireDroneWeapon(d, eye, playerVel);
          }
        } else if (d.charging) {
          d.chargeTimer -= step;
          const p = clamp(1 - d.chargeTimer / spec.telegraphDur, 0, 1);
          d.telegraph.setEnabled(true);
          const ringScale = 1.45 - p * 0.95;
          d.telegraph.scaling.set(ringScale, ringScale, 1);
          d.core.scaling.setAll(spec.coreScale * (1 + p * 0.72));

          if (d.chargeTimer <= 0) {
            d.charging = false;
            d.telegraph.setEnabled(false);
            d.core.scaling.setAll(spec.coreScale);
            fireDroneWeapon(d, eye, playerVel);
            if (d.type === "striker") {
              d.burstRemaining = 1; // rapid 2-bolt double-tap on Strikers
              d.burstGap = 0.22;
            }
            d.fireTimer = randRange(spec.cooldownMin, spec.cooldownMax);
          }
        } else {
          d.fireTimer -= step;
          if (d.fireTimer <= 0 && globalFireGap <= 0 && matchTime >= 2.45) {
            d.charging = true;
            d.chargeTimer = spec.telegraphDur;
            globalFireGap = wave === 3 ? 0.32 : 0.42;
          }
        }
      }

      // Core material state: white hit-flash > safety-orange charge telegraph > cool ice/warden idle
      if (d.flashTimer > 0) {
        d.flashTimer = Math.max(0, d.flashTimer - step);
        d.core.material = matCoreFlash;
      } else if (d.charging || d.burstRemaining > 0) {
        d.core.material = matCoreCharge;
      } else {
        d.core.material = spec.idleMat;
      }
    }

    // Update enemy plasma bolts
    for (let i = bolts.length - 1; i >= 0; i--) {
      const b = bolts[i];
      b.age += step;
      tmpVecA.copyFrom(b.pos);
      b.pos.addInPlace(b.vel.scale(step));

      if(level&&wallDistance(level,tmpVecA,b.vel,step+1e-6)<=step){
        spawnFxBurst(b.pos,0,3,false);b.mesh.dispose();bolts.splice(i,1);continue
      }
      // Check player hit (strictly honoring "No player damage first 4s")
      if (!won && boltHitsPlayer(tmpVecA, b.pos, b.radius, eye)) {
        if (matchTime >= 4.0 && typeof damage === "function") {
          damage(b.damage, b.sourcePos.clone());
        }
        spawnFxBurst(b.pos, 0, 4, false);
        b.mesh.dispose();
        bolts.splice(i, 1);
        continue;
      }

      // Room boundary or lifetime despawn
      if (
        b.age >= b.maxLife ||
        Math.abs(b.pos.x) >= BOLT_LIMITS.x ||
        Math.abs(b.pos.z) >= BOLT_LIMITS.z ||
        b.pos.y <= BOLT_LIMITS.minY ||
        b.pos.y >= BOLT_LIMITS.maxY
      ) {
        spawnFxBurst(b.pos, 0, 3, false);
        b.mesh.dispose();
        bolts.splice(i, 1);
        continue;
      }

      b.mesh.position.copyFrom(b.pos);
      b.roll += step * 11.0;
      b.mesh.rotation.z = b.roll;
    }

    // Update transient debris shards, sparks, and shockwaves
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
      } else if (item.kind === "shock") {
        item.mesh.scaling.setAll(0.35 + u * 2.15);
      }
    }

    return stateOut();
  }

  function selectDrone(origin, direction) {
    if (!active || won || drones.length === 0 || !origin || !direction) return null;

    const dirLen = direction.length();
    if (dirLen < 1e-6) return null;
    const dir = direction.scale(1 / dirLen);

    // Controller-first hitscan with generous angular bullet magnetism (~5 deg cone + hull envelope)
    const occlusion=wallDistance(level,origin,dir)
    let bestIndex = -1;
    let bestScore = Infinity;
    let bestClosest = null;

    for (let i = 0; i < drones.length; i++) {
      const d = drones[i];
      const center = d.root.position;
      tmpVecB.copyFrom(center).subtractInPlace(origin);
      const t = B.Vector3.Dot(tmpVecB, dir);
      if (t <= 0.15 || t > 48 || t>occlusion || (level&&wallDistance(level,origin,tmpVecB)<1)) continue;

      const closest = origin.add(dir.scale(t));
      const perpDist = B.Vector3.Distance(center, closest);

      // Generous controller aim assist: generous physical hit sphere + distance-scaled magnetism cone
      const assistCone = Math.min(0.88, t * 0.088);
      const effectiveRadius = d.spec.hitRadius + assistCone;
      if (perpDist > effectiveRadius) continue;

      // Prefer direct hull hits first, then front-most + closest-to-crosshair targets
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

  // Query the same aim cone for the reticle as for the shot.
  function sight(origin, direction) {
    const r = selectDrone(origin, direction);
    return r ? {type:r.drone.type, hp:r.drone.hp, max:r.drone.spec.hp} : null;
  }

  function pulse() {
    const count = bolts.length;
    clearBolts();
    for(const d of drones) {
      d.charging = false;
      d.burstRemaining = 0;
      d.telegraph.setEnabled(false);
      d.core.scaling.setAll(d.spec.coreScale);
      d.fireTimer = Math.max(1.7, d.fireTimer);
      d.flashTimer = .24;
      d.flinchPitch = -.36;
    }
    return count;
  }

  function shoot(origin, direction) {
    const result = selectDrone(origin, direction);
    if(!result) return null;
    const {drone: target, bestIndex, bestClosest, dir} = result;
    const center = target.root.position;

    // Snap impact point onto the drone's visible front shell so hit-sparks always land on armor
    const radial = bestClosest.subtract(center);
    const rLen = radial.length();
    const shellR = target.spec.visualRadius * 0.86;
    if (rLen > shellR && rLen > 1e-4) {
      radial.scaleInPlace(shellR / rLen);
    }
    const impactPoint = center.add(radial).subtract(dir.scale(target.spec.visualRadius * 0.42));

    target.hp -= 1;
    const killed = target.hp <= 0;

    if (killed) {
      kills += 1;
      const boomPos = center.clone();
      disposeDrone(target);
      drones.splice(bestIndex, 1);
      spawnFxBurst(boomPos, 11, 14, true);

      // Check instant final-kill victory so no stray bolt can hurt the player post-win
      if (kills >= TOTAL_HOSTILES && wave >= WAVE_PLANS.length && drones.length === 0) {
        won = true;
        clearBolts();
      }
    } else {
      target.flashTimer = 0.085;
      target.flinchPitch = -0.26;
      target.knockVel.addInPlace(dir.scale(target.type==="regent"?.12:3.3));
      target.knockVel.y += 0.45;
      if (target.charging && target.type!=="regent") {
        target.chargeTimer = Math.min(target.spec.telegraphDur, target.chargeTimer + 0.07);
      }
      spawnFxBurst(impactPoint, 2, 5, false);
    }

    return { point: impactPoint, killed, type: target.type };
  }

  return { reset, update, shoot, clear, pulse, sight };
}
