// PERIHELION • 01 / Glasshouse — Architectural Detailing (Neon / Filament)
// Textured bone-ceramic & brushed-graphite observatory interior + exterior solar
// framing landmarks, overhead gantry & baffles, floor range markings, diegetic signage,
// and a subtle warm solar rim light. Leaves +Z window (x ∈ [-12, 12], y ∈ [1, 8])
// and -Z rear airlock (x ∈ [-3.3, 3.3], y ∈ [0, 5.2]) completely unobstructed.
// Preserves mat_peri_emit_amber, mat_peri_emit_ice, and mat_peri_floor_bone for music.js.

export function detail(scene) {
  const B = globalThis.BABYLON;
  if (!B || !scene) return;

  const root = new B.TransformNode('perihelion_details_root', scene);
  const buckets = new Map();

  function addToBucket(key, mesh) {
    let list = buckets.get(key);
    if (!list) {
      list = [];
      buckets.set(key, list);
    }
    list.push(mesh);
    return mesh;
  }

  function makeBox(key, name, w, h, d, x, y, z, rx = 0, ry = 0, rz = 0) {
    const m = B.MeshBuilder.CreateBox(name, { width: w, height: h, depth: d }, scene);
    m.position.set(x, y, z);
    if (rx || ry || rz) m.rotation.set(rx, ry, rz);
    return addToBucket(key, m);
  }

  function makeCyl(key, name, diameter, height, x, y, z, rx = 0, ry = 0, rz = 0, tess = 10) {
    const m = B.MeshBuilder.CreateCylinder(
      name,
      { diameter, height, tessellation: tess },
      scene
    );
    m.position.set(x, y, z);
    if (rx || ry || rz) m.rotation.set(rx, ry, rz);
    return addToBucket(key, m);
  }

  function makeStrutXY(key, name, x1, y1, x2, y2, z, thickness, depth) {
    const dx = x2 - x1;
    const dy = y2 - y1;
    const len = Math.hypot(dx, dy);
    const angle = Math.atan2(dy, dx);
    return makeBox(key, name, len, thickness, depth, (x1 + x2) * 0.5, (y1 + y2) * 0.5, z, 0, 0, angle);
  }

  function makeStrutYZ(key, name, x, y1, z1, y2, z2, width, thickness) {
    const dy = y2 - y1;
    const dz = z2 - z1;
    const len = Math.hypot(dy, dz);
    const angle = Math.atan2(dy, dz);
    return makeBox(key, name, width, thickness, len, x, (y1 + y2) * 0.5, (z1 + z2) * 0.5, -angle, 0, 0);
  }

  // ---------------------------------------------------------------------------
  // 1. PROCEDURAL TEXTURES & MATERIALS (Opaque, crisp relief, low GPU overhead)
  // ---------------------------------------------------------------------------
  function addSubtleFresnel(mat, hexTint, bias = 0.08, power = 3.2) {
    mat.emissiveFresnelParameters = new B.FresnelParameters();
    mat.emissiveFresnelParameters.bias = bias;
    mat.emissiveFresnelParameters.power = power;
    mat.emissiveFresnelParameters.leftColor = B.Color3.FromHexString(hexTint);
    mat.emissiveFresnelParameters.rightColor = B.Color3.Black();
  }

  function makeStdMat(name, hexDiff, hexSpec, specPower, hexEmissive = null) {
    const mat = new B.StandardMaterial(name, scene);
    mat.diffuseColor = B.Color3.FromHexString(hexDiff);
    mat.specularColor = B.Color3.FromHexString(hexSpec);
    mat.specularPower = specPower;
    if (hexEmissive) mat.emissiveColor = B.Color3.FromHexString(hexEmissive);
    mat.backFaceCulling = true;
    return mat;
  }

  function makeBrushedGraphiteMaterial(name, baseHex, seamHex, specHex, fresnelHex) {
    const mat = new B.StandardMaterial(name, scene);
    const tex = new B.DynamicTexture(`tex_${name}`, { width: 256, height: 256 }, scene, true);
    const ctx = tex.getContext();
    ctx.fillStyle = baseHex;
    ctx.fillRect(0, 0, 256, 256);

    // Subtle machined horizontal brushing
    for (let y = 0; y < 256; y += 3) {
      const shade = (y * 17) % 19 < 7 ? 'rgba(255,255,255,0.035)' : 'rgba(0,0,0,0.055)';
      ctx.fillStyle = shade;
      ctx.fillRect(0, y, 256, 1.5);
    }

    // Structural plate seams & fastener rivets
    ctx.strokeStyle = seamHex;
    ctx.lineWidth = 3;
    ctx.strokeRect(4, 4, 248, 120);
    ctx.strokeRect(4, 132, 248, 120);
    ctx.strokeStyle = 'rgba(180,205,230,0.12)';
    ctx.lineWidth = 1.5;
    ctx.strokeRect(7, 7, 242, 114);
    ctx.strokeRect(7, 135, 242, 114);

    ctx.fillStyle = 'rgba(0,0,0,0.45)';
    for (const [rx, ry] of [[18, 18], [238, 18], [18, 110], [238, 110], [18, 146], [238, 146], [18, 238], [238, 238]]) {
      ctx.beginPath();
      ctx.arc(rx, ry, 3, 0, Math.PI * 2);
      ctx.fill();
    }
    tex.update(true);
    tex.uScale = 2;
    tex.vScale = 2;
    tex.anisotropicFilteringLevel = 4;

    mat.diffuseTexture = tex;
    mat.specularColor = B.Color3.FromHexString(specHex);
    mat.specularPower = 54;
    mat.backFaceCulling = true;
    if (fresnelHex) addSubtleFresnel(mat, fresnelHex, 0.05, 3.6);
    return mat;
  }

  function makeCeramicPanelMaterial() {
    const mat = new B.StandardMaterial('mat_peri_ceramic_paneled', scene);
    const tex = new B.DynamicTexture('tex_peri_ceramic_panel', { width: 512, height: 512 }, scene, true);
    const ctx = tex.getContext();

    // Base warm bone ceramic with subtle vertical architectural shading (darker near base for readability)
    const bgGrad = ctx.createLinearGradient(0, 0, 0, 512);
    bgGrad.addColorStop(0, '#cfc8bc');
    bgGrad.addColorStop(0.55, '#beb6a8');
    bgGrad.addColorStop(1, '#9c968d');
    ctx.fillStyle = bgGrad;
    ctx.fillRect(0, 0, 512, 512);

    // Subtle tonal sub-panels
    ctx.fillStyle = 'rgba(255,250,242,0.16)';
    ctx.fillRect(14, 14, 484, 218);
    ctx.fillStyle = 'rgba(25,32,42,0.08)';
    ctx.fillRect(14, 248, 234, 250);
    ctx.fillRect(264, 248, 234, 250);

    // Recessed ventilation grille band in lower right sub-panel
    ctx.fillStyle = '#333b46';
    ctx.fillRect(290, 396, 182, 68);
    ctx.fillStyle = '#181e26';
    for (let gy = 404; gy <= 454; gy += 10) {
      ctx.fillRect(298, gy, 166, 5);
    }

    // Recessed panel seams
    ctx.strokeStyle = '#6f6a62';
    ctx.lineWidth = 4;
    ctx.strokeRect(14, 14, 484, 218);
    ctx.strokeRect(14, 248, 234, 250);
    ctx.strokeRect(264, 248, 234, 250);

    // Inner bevel highlights
    ctx.strokeStyle = 'rgba(255,252,244,0.45)';
    ctx.lineWidth = 2;
    ctx.strokeRect(18, 18, 476, 210);
    ctx.strokeRect(18, 252, 226, 242);
    ctx.strokeRect(268, 252, 226, 242);

    // Fastener rivets
    ctx.fillStyle = '#5c5851';
    const rivets = [
      [30, 30], [482, 30], [30, 216], [482, 216],
      [30, 264], [232, 264], [30, 482], [232, 482],
      [280, 264], [482, 264], [280, 482], [482, 482],
    ];
    for (const [rx, ry] of rivets) {
      ctx.beginPath();
      ctx.arc(rx, ry, 4.5, 0, Math.PI * 2);
      ctx.fill();
    }

    // Industrial calibration bar (orientation-clean geometric accent, no sideways text on ±X walls)
    ctx.fillStyle = '#8b857b';
    ctx.fillRect(36, 192, 164, 10);
    ctx.fillStyle = '#e85a1b';
    ctx.fillRect(36, 192, 34, 10);
    ctx.fillStyle = '#5a6878';
    ctx.fillRect(36, 272, 110, 6);
    ctx.fillRect(36, 286, 68, 6);

    tex.update(true);
    tex.anisotropicFilteringLevel = 4;

    mat.diffuseTexture = tex;
    mat.specularColor = B.Color3.FromHexString('#4c4a45');
    mat.specularPower = 42;
    mat.backFaceCulling = true;
    addSubtleFresnel(mat, '#2b3e52', 0.04, 3.8);
    return mat;
  }

  function makeGrateMaterial() {
    const mat = new B.StandardMaterial('mat_peri_grate', scene);
    const tex = new B.DynamicTexture('tex_peri_grate', { width: 256, height: 256 }, scene, true);
    const ctx = tex.getContext();
    ctx.fillStyle = '#0c121b';
    ctx.fillRect(0, 0, 256, 256);
    ctx.fillStyle = '#2d3745';
    for (let y = 0; y < 256; y += 16) ctx.fillRect(0, y, 256, 6);
    for (let x = 0; x < 256; x += 32) ctx.fillRect(x, 0, 6, 256);
    ctx.fillStyle = '#e85a1b';
    ctx.fillRect(0, 0, 256, 5);
    ctx.fillRect(0, 251, 256, 5);
    tex.update(true);
    tex.uScale = 1;
    tex.vScale = 12;
    mat.diffuseTexture = tex;
    mat.specularColor = B.Color3.FromHexString('#4a5868');
    mat.specularPower = 48;
    mat.backFaceCulling = true;
    return mat;
  }

  function makeSignMaterial(name, width, height, drawFn, emissiveScale = 0.56) {
    const tex = new B.DynamicTexture(`tex_${name}`, { width, height }, scene, true);
    const ctx = tex.getContext();
    drawFn(ctx, width, height);
    tex.update(true);
    tex.anisotropicFilteringLevel = 4;

    const mat = new B.StandardMaterial(`mat_${name}`, scene);
    mat.diffuseTexture = tex;
    mat.emissiveTexture = tex;
    mat.emissiveColor = new B.Color3(emissiveScale, emissiveScale, emissiveScale);
    mat.specularColor = B.Color3.FromHexString('#26303c');
    mat.specularPower = 54;
    mat.backFaceCulling = true;
    return mat;
  }

  const materials = {
    bone: makeStdMat('mat_peri_bone', '#cbc4b6', '#46433d', 36),
    ceramicPanel: makeCeramicPanelMaterial(),
    graphite: makeBrushedGraphiteMaterial('mat_peri_graphite', '#2a323e', '#141922', '#647285', '#1d3247'),
    graphiteDark: makeBrushedGraphiteMaterial('mat_peri_graphite_dark', '#151b24', '#0b0e14', '#384352', null),
    grate: makeGrateMaterial(),
    orange: makeStdMat('mat_peri_orange', '#e85a1b', '#5e3422', 32, '#2d0f04'),
    floorBone: makeStdMat('mat_peri_floor_bone', '#d8d0c1', '#312f2a', 28, '#181613'),
    emissiveAmber: makeStdMat('mat_peri_emit_amber', '#ffd6a6', '#000000', 8, '#f0a25a'),
    emissiveIce: makeStdMat('mat_peri_emit_ice', '#8de0ff', '#000000', 8, '#55c4f5'),
  };

  // Subtle warm grazing key near the observation sill so trusses & ceramic relief
  // remain sculptural even when the reactive music wash dips between accents.
  const solarRim = new B.PointLight('peri_glass_rim', new B.Vector3(0, 6.4, 11.4), scene);
  solarRim.diffuse = B.Color3.FromHexString('#ffb478');
  solarRim.specular = B.Color3.FromHexString('#ffd2a8');
  solarRim.intensity = 0.55;
  solarRim.range = 22;
  solarRim.parent = root;

  // ---------------------------------------------------------------------------
  // 2. CEILING TRUSSES, SOLAR BAFFLES & OVERHEAD GANTRY (y = 6.45 .. 8.96)
  // ---------------------------------------------------------------------------
  const ribZs = [-10, -5, 0, 5, 10];
  for (let i = 0; i < ribZs.length; i++) {
    const z = ribZs[i];
    makeBox('graphite', `truss_top_${i}`, 27.8, 0.16, 0.28, 0, 8.86, z);
    makeBox('graphite', `truss_bot_${i}`, 27.2, 0.18, 0.34, 0, 7.72, z);

    const xs = [-12, -9, -6, -3, 0, 3, 6, 9, 12];
    for (let j = 0; j < xs.length; j++) {
      makeBox('graphite', `truss_v_${i}_${j}`, 0.12, 1.06, 0.18, xs[j], 8.29, z);
      if (j < xs.length - 1) {
        const xA = xs[j];
        const xB = xs[j + 1];
        const up = j % 2 === 0;
        makeStrutXY(
          'graphite',
          `truss_d_${i}_${j}`,
          xA,
          up ? 7.78 : 8.80,
          xB,
          up ? 8.80 : 7.78,
          z,
          0.11,
          0.16
        );
      }
    }

    makeStrutXY('graphite', `haunch_l_${i}`, -13.78, 6.45, -12.35, 7.74, z, 0.24, 0.38);
    makeStrutXY('graphite', `haunch_r_${i}`, 13.78, 6.45, 12.35, 7.74, z, 0.24, 0.38);

    // Safety-orange structural collars & range-axis beacon housings on lower chord
    makeBox('orange', `truss_gus_c_${i}`, 0.68, 0.24, 0.40, 0, 7.72, z);
    makeBox('emissiveIce', `truss_pip_c_${i}`, 0.36, 0.05, 0.44, 0, 7.62, z);
    makeBox('orange', `truss_gus_l_${i}`, 0.38, 0.22, 0.38, -6.0, 7.72, z);
    makeBox('orange', `truss_gus_r_${i}`, 0.38, 0.22, 0.38, 6.0, 7.72, z);

    // Machined harmonic light-baffle pods tucked along the lower chord (x = ±3.0, clear of gussets)
    for (const side of [-1, 1]) {
      const px = side * 3.0;
      makeBox('graphiteDark', `truss_pod_${i}_${side}`, 4.2, 0.14, 0.38, px, 7.58, z);
      makeBox('graphite', `truss_pod_lip_f_${i}_${side}`, 4.26, 0.06, 0.06, px, 7.53, z + 0.19);
      makeBox('graphite', `truss_pod_lip_b_${i}_${side}`, 4.26, 0.06, 0.06, px, 7.53, z - 0.19);
      for (const d of [-1.05, 0, 1.05]) {
        makeBox('graphite', `truss_pod_div_${i}_${side}_${d}`, 0.06, 0.11, 0.34, px + d, 7.56, z);
      }
    }
  }

  // Central overhead instrument monorail running down the firing axis (y = 8.25)
  makeBox('graphiteDark', 'rail_center_spine', 0.42, 0.22, 26.8, 0, 8.28, 0);
  makeBox('bone', 'rail_center_cap', 0.20, 0.06, 26.4, 0, 8.15, 0);

  // Angled overhead solar glare-baffle louvers near the +Z window (y = 8.12 .. 8.72)
  for (let bz = 10.8; bz <= 12.8; bz += 0.65) {
    makeBox('graphiteDark', `baffle_sun_${bz}`, 22.8, 0.06, 0.34, 0, 8.38, bz, 0.42, 0, 0);
  }

  // Longitudinal ceiling spine girders & recessed light-cove housings
  for (const sx of [-6.0, 6.0]) {
    makeBox('graphite', `spine_${sx}`, 0.30, 0.42, 27.6, sx, 8.46, 0);
    makeBox('graphiteDark', `cove_housing_${sx}`, 0.56, 0.10, 26.4, sx * 0.62, 8.91, 0);
    for (const cz of [-11.5, -7.5, -2.5, 2.5, 7.5, 11.5]) {
      makeBox('emissiveAmber', `cove_strip_${sx}_${cz}`, 0.34, 0.04, 3.6, sx * 0.62, 8.84, cz);
    }
  }

  // Outer longitudinal ice-blue ceiling guide strips
  for (const gx of [-10.2, 10.2]) {
    makeBox('graphiteDark', `guide_track_${gx}`, 0.26, 0.08, 26.2, gx, 8.92, 0);
    makeBox('emissiveIce', `guide_strip_${gx}`, 0.10, 0.04, 25.4, gx, 8.86, 0);
  }

  // ---------------------------------------------------------------------------
  // 3. SIDE WALLS (x = ±14, architectural bays, cross-bracing & conduits)
  // ---------------------------------------------------------------------------
  const bayCenters = [-12.0, -7.5, -2.5, 2.5, 7.5, 12.0];
  const bayWidths = [3.1, 4.1, 4.1, 4.1, 4.1, 3.1];

  for (const side of [-1, 1]) {
    const tag = side < 0 ? 'L' : 'R';
    const wallX = side * 14.0;
    const inward = -side;

    // Continuous base plinth & armored lower wainscot
    makeBox('graphiteDark', `plinth_${tag}`, 0.22, 0.34, 27.6, wallX + inward * 0.11, 0.18, 0);
    makeBox('graphite', `wainscot_${tag}`, 0.12, 0.84, 27.6, wallX + inward * 0.06, 0.77, 0);
    makeBox('orange', `rail_orange_${tag}`, 0.16, 0.09, 27.4, wallX + inward * 0.08, 1.24, 0);

    // Upper cornice beam & continuous ice-blue horizon accent line
    makeBox('graphiteDark', `datum_trough_${tag}`, 0.16, 0.22, 27.4, wallX + inward * 0.08, 4.96, 0);
    makeBox('emissiveIce', `datum_ice_${tag}`, 0.06, 0.05, 26.8, wallX + inward * 0.17, 4.96, 0);
    makeBox('graphite', `cornice_${tag}`, 0.30, 0.26, 27.6, wallX + inward * 0.15, 7.56, 0);

    // Twin horizontal conduit pipes along upper mechanical zone + clamp collars
    makeCyl('graphite', `pipe_a_${tag}`, 0.15, 27.2, wallX + inward * 0.20, 5.45, 0, Math.PI * 0.5, 0, 0, 8);
    makeCyl('graphite', `pipe_b_${tag}`, 0.11, 27.2, wallX + inward * 0.17, 5.84, 0, Math.PI * 0.5, 0, 0, 8);

    for (let b = 0; b < bayCenters.length; b++) {
      const bz = bayCenters[b];
      const bw = bayWidths[b];
      makeBox('ceramicPanel', `bay_pan_${tag}_${b}`, 0.08, 3.42, bw, wallX + inward * 0.06, 3.07, bz);
      makeBox('bone', `bay_up_${tag}_${b}`, 0.08, 1.18, bw, wallX + inward * 0.06, 6.77, bz);

      // Upper mechanical diagonal brace framing the acoustic frieze
      if (bw > 3.5) {
        makeStrutYZ('graphiteDark', `brace_a_${tag}_${b}`, wallX + inward * 0.16, 6.18, bz - 1.6, 7.36, bz, 0.10, 0.10);
        makeStrutYZ('graphiteDark', `brace_b_${tag}_${b}`, wallX + inward * 0.16, 7.36, bz, 6.18, bz + 1.6, 0.10, 0.10);
      }

      for (const lz of [-0.9, 0, 0.9]) {
        if (Math.abs(lz) < bw * 0.38) {
          makeBox('graphiteDark', `baffle_${tag}_${b}_${lz}`, 0.14, 0.96, 0.16, wallX + inward * 0.12, 6.77, bz + lz);
        }
      }
    }

    // 5 Heavy Vertical Pilasters with recessed acoustic light-meter housings (music.js drives cells)
    for (let i = 0; i < ribZs.length; i++) {
      const pz = ribZs[i];
      makeBox('graphite', `pilaster_${tag}_${i}`, 0.36, 7.66, 0.54, wallX + inward * 0.18, 3.85, pz);
      makeBox('graphiteDark', `pilaster_boot_${tag}_${i}`, 0.44, 1.25, 0.66, wallX + inward * 0.22, 0.64, pz);
      makeBox('orange', `pilaster_band_${tag}_${i}`, 0.42, 0.14, 0.58, wallX + inward * 0.21, 1.72, pz);
      makeBox('emissiveAmber', `pilaster_pip_${tag}_${i}`, 0.06, 0.42, 0.12, wallX + inward * 0.38, 6.15, pz);

      // Machined recessed meter bezel frame (y = 2.00 .. 5.80, 8 cell bays separated by louver fins)
      const hx = wallX + inward * 0.42;
      makeBox('graphiteDark', `pil_meter_back_${tag}_${i}`, 0.08, 3.92, 0.42, hx - inward * 0.03, 3.90, pz);
      makeBox('graphite', `pil_meter_cap_b_${tag}_${i}`, 0.16, 0.09, 0.46, hx, 1.94, pz);
      makeBox('graphite', `pil_meter_cap_t_${tag}_${i}`, 0.16, 0.09, 0.46, hx, 5.86, pz);
      makeBox('graphite', `pil_meter_jaw_n_${tag}_${i}`, 0.14, 3.84, 0.06, hx, 3.90, pz + 0.20);
      makeBox('graphite', `pil_meter_jaw_s_${tag}_${i}`, 0.14, 3.84, 0.06, hx, 3.90, pz - 0.20);
      for (let s = 1; s < 8; s++) {
        const sy = 2.00 + s * (3.80 / 8);
        makeBox('graphiteDark', `pil_meter_slat_${tag}_${i}_${s}`, 0.13, 0.045, 0.36, hx, sy, pz);
      }
    }

    // Flush floor grated service channels along outer wall edges (outside movement bounds)
    makeBox('grate', `fl_grate_${tag}`, 0.92, 0.012, 24.4, side * 13.18, 0.012, 0);
  }

  // ---------------------------------------------------------------------------
  // 4. FRONT +Z OBSERVATION WINDOW FRAME & EXTERIOR SOLAR COLLECTOR LANDMARKS
  //    Strictly leaves x ∈ [-12, 12], y ∈ [1, 8] completely OPEN!
  // ---------------------------------------------------------------------------
  // Lower armored sill (strictly below y = 0.99) with recessed spectrum console trough
  makeBox('graphite', 'win_sill_main', 27.8, 0.94, 0.38, 0, 0.49, 13.80);
  makeBox('bone', 'win_sill_fascia', 24.0, 0.68, 0.08, 0, 0.49, 13.62);
  makeBox('orange', 'win_sill_lip', 24.4, 0.08, 0.42, 0, 0.94, 13.78);
  // Machined sill spectrometer trough (pulled clear of world.js z=13.425 coal sill, strictly below y=0.88!)
  makeBox('graphiteDark', 'sill_eq_back', 23.2, 0.56, 0.08, 0, 0.48, 13.38);
  makeBox('graphite', 'sill_eq_bot', 23.4, 0.08, 0.16, 0, 0.19, 13.33);
  makeBox('graphite', 'sill_eq_top', 23.4, 0.07, 0.16, 0, 0.77, 13.33);
  makeBox('orange', 'sill_eq_mid', 0.26, 0.56, 0.18, 0, 0.48, 13.32);
  for (const side of [-1, 1]) {
    makeBox('graphite', `sill_eq_end_${side}`, 0.22, 0.64, 0.18, side * 11.62, 0.48, 13.32);
    // Dividers for 8 recessed vertical lens columns per side (16 total)
    for (let k = 0; k <= 8; k++) {
      const dx = side * (0.45 + k * 1.38);
      makeBox('graphiteDark', `sill_eq_fin_${side}_${k}`, 0.075, 0.50, 0.14, dx, 0.48, 13.31);
    }
  }
  for (let tx = -10; tx <= 10; tx += 2.5) {
    makeBox('emissiveIce', `win_tick_${tx}`, 0.36, 0.035, 0.04, tx, 0.85, 13.39);
  }

  // Upper armored header (strictly above y = 8.02)
  makeBox('graphite', 'win_hdr_main', 27.8, 0.90, 0.46, 0, 8.51, 13.75);
  makeBox('bone', 'win_hdr_fascia', 24.2, 0.32, 0.08, 0, 8.48, 13.51);
  makeBox('orange', 'win_hdr_trim', 24.4, 0.07, 0.48, 0, 8.07, 13.74);

  // Left & right corner piers + recessed heliostat sensor consoles (|x| >= 12.14, outside play bounds)
  for (const side of [-1, 1]) {
    const tag = side < 0 ? 'L' : 'R';
    makeBox('graphite', `win_pier_${tag}`, 1.92, 8.92, 0.48, side * 13.02, 4.48, 13.75);
    makeBox('bone', `win_pier_face_${tag}`, 1.24, 6.40, 0.08, side * 13.02, 4.50, 13.49);
    makeBox('orange', `win_pier_accent_${tag}`, 0.14, 6.80, 0.52, side * 12.14, 4.50, 13.73);

    // Compact corner solar spectrometer stanchion tucked at (side*13.05, z=12.95)
    makeBox('graphiteDark', `spec_base_${tag}`, 0.72, 1.12, 0.52, side * 13.12, 0.56, 13.08);
    makeBox('graphite', `spec_head_${tag}`, 0.64, 0.24, 0.48, side * 13.10, 1.20, 13.04, 0.35, side * -0.28, 0);
    makeBox('emissiveIce', `spec_scr_${tag}`, 0.48, 0.04, 0.30, side * 13.08, 1.32, 13.00, 0.35, side * -0.28, 0);

    // Exterior deep-parallax observatory catwalk & thermal shield booms outside +Z glass
    // Positioned below y=0.6 or wide at |x|>=15 so central sun & drone sightlines stay 100% crisp
    makeBox('graphiteDark', `ext_catwalk_${tag}`, 6.5, 0.32, 2.2, side * 15.2, -0.35, 17.5);
    makeBox('graphite', `ext_boom_${tag}`, 0.68, 13.0, 0.85, side * 15.8, 4.5, 19.8, 0, 0, side * -0.14);
    makeBox('orange', `ext_beacon_${tag}`, 0.32, 1.6, 0.32, side * 15.1, 7.2, 19.6);
    makeBox('emissiveAmber', `ext_lamp_${tag}`, 0.22, 0.22, 0.22, side * 15.1, 8.2, 19.6);
    // Angled exterior solar shield fins in mid-ground
    for (let k = 0; k < 4; k++) {
      makeBox('graphiteDark', `ext_fin_${tag}_${k}`, 0.28, 3.6, 1.6, side * (16.4 + k * 1.6), 1.4 + k * 1.4, 23.0 + k * 1.2, 0.12, side * 0.25, side * -0.18);
    }
  }
  // Low exterior horizon rail beneath window sill (adds deep parallax when jumping/looking down)
  makeBox('graphiteDark', 'ext_sill_gantry', 26.0, 0.24, 0.45, 0, 0.12, 18.2);
  makeBox('orange', 'ext_sill_mark_l', 1.4, 0.14, 0.50, -8.5, 0.24, 18.2);
  makeBox('orange', 'ext_sill_mark_r', 1.4, 0.14, 0.50, 8.5, 0.24, 18.2);

  // ---------------------------------------------------------------------------
  // 5. REAR -Z BULKHEAD (z = -14, leaving central airlock x ∈ [-3.3, 3.3] clear)
  // ---------------------------------------------------------------------------
  makeBox('graphite', 'rear_upper_duct', 27.6, 1.55, 0.46, 0, 8.15, -13.75);
  makeBox('emissiveIce', 'rear_datum_ice_l', 9.7, 0.05, 0.06, -8.65, 4.96, -13.84);
  makeBox('emissiveIce', 'rear_datum_ice_r', 9.7, 0.05, 0.06, 8.65, 4.96, -13.84);

  for (const side of [-1, 1]) {
    const tag = side < 0 ? 'L' : 'R';
    makeBox('ceramicPanel', `rear_pan_inner_${tag}`, 4.2, 3.6, 0.08, side * 6.0, 2.8, -13.92);
    makeBox('ceramicPanel', `rear_pan_outer_${tag}`, 4.2, 3.6, 0.08, side * 11.2, 2.8, -13.92);
    makeBox('bone', `rear_pan_upper_${tag}`, 9.4, 2.1, 0.08, side * 8.6, 6.2, -13.92);
    makeBox('graphite', `rear_pil_a_${tag}`, 0.48, 7.36, 0.34, side * 3.65, 3.70, -13.81);
    makeBox('graphite', `rear_pil_b_${tag}`, 0.48, 7.36, 0.34, side * 8.6, 3.70, -13.81);
  }

  // ---------------------------------------------------------------------------
  // 6. FLOOR MARKINGS (Opaque, flat y = 0.012, zero z-fighting, zero obstacles)
  // ---------------------------------------------------------------------------
  const fy = 0.012;
  const fh = 0.008;

  makeBox('floorBone', 'fl_perim_n', 25.4, fh, 0.14, 0, fy, 12.6);
  makeBox('floorBone', 'fl_perim_s', 25.4, fh, 0.14, 0, fy, -12.6);
  makeBox('floorBone', 'fl_perim_w', 0.14, fh, 25.1, -12.6, fy, 0);
  makeBox('floorBone', 'fl_perim_e', 0.14, fh, 25.1, 12.6, fy, 0);

  for (const sx of [-1, 1]) {
    for (const sz of [-1, 1]) {
      makeBox('orange', `fl_cor_x_${sx}_${sz}`, 1.8, fh, 0.20, sx * 11.7, fy + 0.002, sz * 12.6);
      makeBox('orange', `fl_cor_z_${sx}_${sz}`, 0.20, fh, 1.8, sx * 12.6, fy + 0.002, sz * 11.7);
    }
  }

  makeBox('orange', 'fl_fire_line_main', 16.0, fh, 0.16, 0, fy, -10.0);
  makeBox('floorBone', 'fl_fire_line_sub', 16.0, fh, 0.07, 0, fy, -9.65);
  for (const sx of [-1, 1]) {
    makeBox('emissiveIce', `fl_spawn_pip_${sx}`, 0.75, fh, 0.08, sx * 1.4, fy + 0.002, -10.0);
    makeBox('floorBone', `fl_spawn_side_${sx}`, 0.09, fh, 1.6, sx * 2.2, fy, -10.0);
  }

  for (const rz of [-5, 0, 5, 10]) {
    makeBox('floorBone', `fl_rng_l_${rz}`, 8.6, fh, 0.08, -6.5, fy, rz);
    makeBox('floorBone', `fl_rng_r_${rz}`, 8.6, fh, 0.08, 6.5, fy, rz);
    makeBox('orange', `fl_tick_il_${rz}`, 0.45, fh, 0.16, -2.2, fy + 0.002, rz);
    makeBox('orange', `fl_tick_ir_${rz}`, 0.45, fh, 0.16, 2.2, fy + 0.002, rz);
    makeBox('orange', `fl_tick_ol_${rz}`, 0.55, fh, 0.16, -10.8, fy + 0.002, rz);
    makeBox('orange', `fl_tick_or_${rz}`, 0.55, fh, 0.16, 10.8, fy + 0.002, rz);
  }

  for (let dz = -8.5; dz <= 11.5; dz += 2.0) {
    makeBox('emissiveIce', `fl_center_${dz}`, 0.10, fh, 0.90, 0, fy, dz);
  }

  // ---------------------------------------------------------------------------
  // 7. MERGE OPAQUE ARCHITECTURAL BUCKETS (9 draw calls total)
  // ---------------------------------------------------------------------------
  const mergedMeshes = [];
  for (const [key, list] of buckets.entries()) {
    if (!list.length) continue;
    for (const m of list) m.computeWorldMatrix(true);
    const merged = B.Mesh.MergeMeshes(list, true, true, undefined, false, false);
    if (!merged) continue;
    merged.name = `perihelion_detail_${key}`;
    merged.material = materials[key];
    merged.parent = root;
    merged.isPickable = false;
    merged.checkCollisions = false;
    merged.freezeWorldMatrix();
    mergedMeshes.push(merged);
  }

  // ---------------------------------------------------------------------------
  // 8. DIEGETIC SIGNAGE & FLOOR STENCIL PLAQUES (4 draw calls total)
  // ---------------------------------------------------------------------------
  function finalizeSignMesh(mesh, mat) {
    mesh.material = mat;
    mesh.parent = root;
    mesh.isPickable = false;
    mesh.checkCollisions = false;
    mesh.freezeWorldMatrix();
    mergedMeshes.push(mesh);
  }

  const matHeaderSign = makeSignMaterial('peri_sign_header', 1024, 128, (ctx, w, h) => {
    ctx.fillStyle = '#141922';
    ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = '#e85a1b';
    ctx.fillRect(0, 0, 26, h);
    ctx.fillRect(w - 26, 0, 26, h);
    ctx.fillStyle = '#6fd2ff';
    ctx.fillRect(26, h - 8, w - 52, 8);

    ctx.fillStyle = '#e4ddd0';
    ctx.font = '700 44px "Segoe UI", system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('PERIHELION  //  BAY 01 · GLASSHOUSE', w * 0.5, h * 0.44);

    ctx.fillStyle = '#8de0ff';
    ctx.font = '600 20px monospace';
    ctx.fillText('ORBITAL SOLAR OBSERVATORY  •  LIVE-FIRE CALIBRATION RANGE', w * 0.5, h * 0.80);
  }, 0.64);

  const headerSign = B.MeshBuilder.CreatePlane('peri_sign_header', { width: 10.4, height: 0.76 }, scene);
  headerSign.position.set(0, 8.48, 13.45);
  finalizeSignMesh(headerSign, matHeaderSign);

  const matTelemetry = makeSignMaterial('peri_sign_telemetry', 1024, 512, (ctx, w, h) => {
    ctx.fillStyle = '#11161d';
    ctx.fillRect(0, 0, w, h);
    ctx.strokeStyle = '#475364';
    ctx.lineWidth = 8;
    ctx.strokeRect(10, 10, w - 20, h - 20);

    // Subtle scanline texture
    ctx.fillStyle = 'rgba(140,220,255,0.03)';
    for (let y = 24; y < h - 24; y += 8) ctx.fillRect(20, y, w - 40, 2);

    ctx.fillStyle = '#1d2532';
    ctx.fillRect(22, 22, w - 44, 64);
    ctx.fillStyle = '#e85a1b';
    ctx.fillRect(22, 22, 18, 64);
    ctx.fillStyle = '#e4ddd0';
    ctx.font = '700 32px monospace';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillText('SOLAR TELEMETRY // PERIHELION-01', 56, 55);
    ctx.fillStyle = '#6fd2ff';
    ctx.textAlign = 'right';
    ctx.fillText('RANGE ONLINE', w - 44, 55);

    const cx = 230;
    const cy = 285;
    ctx.strokeStyle = '#2c3d52';
    ctx.lineWidth = 3;
    for (const r of [145, 110, 78]) {
      ctx.beginPath();
      ctx.arc(cx, cy, r, 0, Math.PI * 2);
      ctx.stroke();
    }
    const grad = ctx.createRadialGradient(cx, cy, 8, cx, cy, 62);
    grad.addColorStop(0, '#fff2d6');
    grad.addColorStop(0.55, '#f07b2c');
    grad.addColorStop(1, '#8c280c');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(cx, cy, 62, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = '#6fd2ff';
    ctx.beginPath();
    ctx.arc(cx + 104, cy - 101, 10, 0, Math.PI * 2);
    ctx.fill();
    ctx.font = '600 20px monospace';
    ctx.textAlign = 'left';
    ctx.fillText('STN-01', cx + 122, cy - 96);

    const labels = [
      ['CORONA FLUX', 0.84, '#e85a1b'],
      ['WINDOW SHIELD', 0.96, '#6fd2ff'],
      ['BAY GRAVITY', 0.72, '#6fd2ff'],
      ['DEFENSE GRID', 0.62, '#e85a1b'],
    ];
    for (let i = 0; i < labels.length; i++) {
      const [label, val, col] = labels[i];
      const by = 140 + i * 82;
      ctx.fillStyle = '#cfd6de';
      ctx.font = '600 22px monospace';
      ctx.textAlign = 'left';
      ctx.fillText(label, 450, by);
      ctx.fillStyle = '#232c38';
      ctx.fillRect(450, by + 18, 510, 26);
      ctx.fillStyle = col;
      ctx.fillRect(450, by + 18, Math.round(510 * val), 26);
    }

    ctx.fillStyle = '#8fa4b8';
    ctx.font = '600 18px monospace';
    ctx.fillText('DECK 28M × 28M  |  APERTURE 24M × 7M  |  CLEARANCE 9M', 450, h - 38);
  }, 0.56);

  const telL = B.MeshBuilder.CreatePlane('tel_l', { width: 3.3, height: 1.65 }, scene);
  telL.position.set(-13.86, 2.95, -2.5);
  telL.rotation.y = -Math.PI * 0.5;
  telL.computeWorldMatrix(true);

  const telR = B.MeshBuilder.CreatePlane('tel_r', { width: 3.3, height: 1.65 }, scene);
  telR.position.set(13.86, 2.95, -2.5);
  telR.rotation.y = Math.PI * 0.5;
  telR.computeWorldMatrix(true);

  const telMerged = B.Mesh.MergeMeshes([telL, telR], true, true, undefined, false, false);
  if (telMerged) {
    telMerged.name = 'peri_sign_telemetry';
    finalizeSignMesh(telMerged, matTelemetry);
  }

  const matRangeAtlas = makeSignMaterial('peri_sign_range_atlas', 1024, 512, (ctx, w, h) => {
    const cells = [
      { code: 'BAY 01', dist: '05M', sub: 'FIRING DECK' },
      { code: 'BAY 02', dist: '10M', sub: 'MID RANGE' },
      { code: 'BAY 03', dist: '15M', sub: 'ENGAGEMENT' },
      { code: 'BAY 04', dist: '20M', sub: 'OBSERVATORY' },
    ];
    const cw = w * 0.5;
    const ch = h * 0.5;
    for (let i = 0; i < 4; i++) {
      const col = i % 2;
      const row = Math.floor(i / 2);
      const ox = col * cw;
      const oy = row * ch;
      const c = cells[i];

      ctx.fillStyle = '#171c24';
      ctx.fillRect(ox + 6, oy + 6, cw - 12, ch - 12);
      ctx.fillStyle = '#e85a1b';
      ctx.fillRect(ox + 6, oy + 6, 24, ch - 12);
      ctx.fillStyle = '#6fd2ff';
      ctx.fillRect(ox + 30, oy + ch - 18, cw - 36, 12);

      ctx.fillStyle = '#9aa8b6';
      ctx.font = '700 28px monospace';
      ctx.textAlign = 'left';
      ctx.textBaseline = 'top';
      ctx.fillText(c.code, ox + 48, oy + 24);

      ctx.fillStyle = '#e4ddd0';
      ctx.font = '800 96px "Segoe UI", system-ui, sans-serif';
      ctx.textBaseline = 'middle';
      ctx.fillText(c.dist, ox + 48, oy + ch * 0.56);

      ctx.fillStyle = '#6fd2ff';
      ctx.font = '700 22px monospace';
      ctx.textAlign = 'right';
      ctx.fillText(c.sub, ox + cw - 28, oy + 36);
    }
  }, 0.48);

  const rangePlaques = [];
  const plaqueDefs = [
    { z: -7.5, cell: 0 },
    { z: 2.5, cell: 2 },
    { z: 7.5, cell: 3 },
  ];
  const cellUVs = [
    [0.01, 0.51, 0.49, 0.99],
    [0.51, 0.51, 0.99, 0.99],
    [0.01, 0.01, 0.49, 0.49],
    [0.51, 0.01, 0.99, 0.49],
  ];
  for (const side of [-1, 1]) {
    for (const def of plaqueDefs) {
      const p = B.MeshBuilder.CreatePlane(
        `rng_${side}_${def.z}`,
        { width: 2.1, height: 1.05 },
        scene
      );
      const [u0, v0, u1, v1] = cellUVs[def.cell];
      const uvs = p.getVerticesData(B.VertexBuffer.UVKind);
      if (uvs) {
        const remapped = new Float32Array(uvs.length);
        for (let k = 0; k < uvs.length; k += 2) {
          remapped[k] = u0 + uvs[k] * (u1 - u0);
          remapped[k + 1] = v0 + uvs[k + 1] * (v1 - v0);
        }
        p.setVerticesData(B.VertexBuffer.UVKind, remapped);
      }
      p.position.set(side * 13.86, 3.65, def.z);
      p.rotation.y = side < 0 ? -Math.PI * 0.5 : Math.PI * 0.5;
      p.computeWorldMatrix(true);
      rangePlaques.push(p);
    }
  }
  const rangeMerged = B.Mesh.MergeMeshes(rangePlaques, true, true, undefined, false, false);
  if (rangeMerged) {
    rangeMerged.name = 'peri_sign_range_markers';
    finalizeSignMesh(rangeMerged, matRangeAtlas);
  }

  const matFloorStencil = makeSignMaterial('peri_floor_stencil', 1024, 256, (ctx, w, h) => {
    ctx.fillStyle = '#1c222b';
    ctx.fillRect(0, 0, w, h);
    ctx.strokeStyle = '#e85a1b';
    ctx.lineWidth = 10;
    ctx.strokeRect(10, 10, w - 20, h - 20);

    ctx.fillStyle = '#e85a1b';
    ctx.fillRect(28, 28, 120, h - 56);
    ctx.fillStyle = '#181c22';
    ctx.font = '800 72px "Segoe UI", system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('01', 88, h * 0.52);

    ctx.fillStyle = '#e4ddd0';
    ctx.font = '800 46px "Segoe UI", system-ui, sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText('FIRING LINE  //  GLASSHOUSE', 176, h * 0.41, 810);

    ctx.fillStyle = '#6fd2ff';
    ctx.font = '700 23px monospace';
    ctx.fillText('LIVE-FIRE RANGE  •  SECTOR 01  •  OBSERVATION DECK +Z', 176, h * 0.76, 810);
  }, 0.36);

  const floorPlaque = B.MeshBuilder.CreatePlane('peri_floor_plaque', { width: 4.8, height: 1.2 }, scene);
  floorPlaque.position.set(0, 0.018, -8.75);
  floorPlaque.rotation.x = Math.PI * 0.5;
  finalizeSignMesh(floorPlaque, matFloorStencil);

  return root;
}
