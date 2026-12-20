// PERIHELION • 01 / Glasshouse — Architectural Detailing (Neon / Filament)
// Adds opaque, merged architectural details inside the ±14m × 9m firing observatory:
// ceiling trusses, side/rear wall bays & pilasters, perimeter framing for the +Z window
// (leaving x ∈ [-12, 12], y ∈ [1, 8] completely open), floor markings, and diegetic signage.
// Zero lights, zero floor obstacles, zero z-fighting, ~13 draw calls total.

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

  // ---------------------------------------------------------------------------
  // 1. MATERIALS (100% opaque, tuned for bone ceramic / graphite / safety orange / ice blue)
  // ---------------------------------------------------------------------------
  function makeStdMat(name, hexDiff, hexSpec, specPower, hexEmissive = null) {
    const mat = new B.StandardMaterial(name, scene);
    mat.diffuseColor = B.Color3.FromHexString(hexDiff);
    mat.specularColor = B.Color3.FromHexString(hexSpec);
    mat.specularPower = specPower;
    if (hexEmissive) {
      mat.emissiveColor = B.Color3.FromHexString(hexEmissive);
    }
    mat.backFaceCulling = true;
    return mat;
  }

  function makeCeramicPanelMaterial() {
    const mat = new B.StandardMaterial('mat_peri_ceramic_paneled', scene);
    const tex = new B.DynamicTexture('tex_peri_ceramic_panel', { width: 512, height: 512 }, scene, true);
    const ctx = tex.getContext();

    // Base warm bone ceramic
    ctx.fillStyle = '#e3dcd0';
    ctx.fillRect(0, 0, 512, 512);

    // Subtle tonal panel blocks
    ctx.fillStyle = '#ddd5c7';
    ctx.fillRect(14, 14, 484, 224);
    ctx.fillStyle = '#e7e0d4';
    ctx.fillRect(14, 254, 234, 244);
    ctx.fillRect(264, 254, 234, 244);

    // Recessed panel seams
    ctx.strokeStyle = '#9e978b';
    ctx.lineWidth = 4;
    ctx.strokeRect(14, 14, 484, 224);
    ctx.strokeRect(14, 254, 234, 244);
    ctx.strokeRect(264, 254, 234, 244);

    // Inner bevel highlights
    ctx.strokeStyle = '#f3eee4';
    ctx.lineWidth = 2;
    ctx.strokeRect(18, 18, 476, 216);
    ctx.strokeRect(18, 258, 226, 236);
    ctx.strokeRect(268, 258, 226, 236);

    // Corner rivets / technical fasteners
    ctx.fillStyle = '#7f7a70';
    const rivets = [
      [30, 30], [482, 30], [30, 222], [482, 222],
      [30, 270], [232, 270], [30, 482], [232, 482],
      [280, 270], [482, 270], [280, 482], [482, 482],
    ];
    for (const [rx, ry] of rivets) {
      ctx.beginPath();
      ctx.arc(rx, ry, 4.5, 0, Math.PI * 2);
      ctx.fill();
    }

    // Subtle industrial stencil band
    ctx.fillStyle = '#c4bbb0';
    ctx.fillRect(36, 198, 140, 10);
    ctx.fillStyle = '#e85a1b';
    ctx.fillRect(36, 198, 28, 10);

    tex.update(true);
    tex.anisotropicFilteringLevel = 4;

    mat.diffuseTexture = tex;
    mat.specularColor = B.Color3.FromHexString('#3b3934');
    mat.specularPower = 36;
    mat.backFaceCulling = true;
    return mat;
  }

  function makeSignMaterial(name, width, height, drawFn, emissiveScale = 0.52) {
    const tex = new B.DynamicTexture(`tex_${name}`, { width, height }, scene, true);
    const ctx = tex.getContext();
    drawFn(ctx, width, height);
    tex.update(true);
    tex.anisotropicFilteringLevel = 4;

    const mat = new B.StandardMaterial(`mat_${name}`, scene);
    mat.diffuseTexture = tex;
    mat.emissiveTexture = tex;
    mat.emissiveColor = new B.Color3(emissiveScale, emissiveScale, emissiveScale);
    mat.specularColor = B.Color3.FromHexString('#1e2228');
    mat.specularPower = 48;
    mat.backFaceCulling = true;
    return mat;
  }

  const materials = {
    bone: makeStdMat('mat_peri_bone', '#e4ddd0', '#3a3731', 32),
    ceramicPanel: makeCeramicPanelMaterial(),
    graphite: makeStdMat('mat_peri_graphite', '#2c313b', '#525a68', 48),
    graphiteDark: makeStdMat('mat_peri_graphite_dark', '#181c22', '#2d333d', 36),
    orange: makeStdMat('mat_peri_orange', '#e85a1b', '#4d2b1c', 28, '#2b0e04'),
    floorBone: makeStdMat('mat_peri_floor_bone', '#dfd7c8', '#2c2a26', 24, '#181613'),
    emissiveAmber: makeStdMat('mat_peri_emit_amber', '#ffd6a6', '#000000', 8, '#f0a25a'),
    emissiveIce: makeStdMat('mat_peri_emit_ice', '#8de0ff', '#000000', 8, '#55c4f5'),
  };

  // ---------------------------------------------------------------------------
  // 2. CEILING TRUSSES & OVERHEAD STRUCTURE (y = 6.5 .. 8.96, zero lights)
  // ---------------------------------------------------------------------------
  const ribZs = [-10, -5, 0, 5, 10];
  for (let i = 0; i < ribZs.length; i++) {
    const z = ribZs[i];
    // Top and bottom chords spanning x = -13.9 .. +13.9
    makeBox('graphite', `truss_top_${i}`, 27.8, 0.16, 0.28, 0, 8.86, z);
    makeBox('graphite', `truss_bot_${i}`, 27.2, 0.18, 0.34, 0, 7.72, z);

    // Vertical web posts & Warren diagonal struts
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

    // Wall-to-ceiling diagonal knee haunches (above y = 6.45, clear of play space)
    makeStrutXY('graphite', `haunch_l_${i}`, -13.78, 6.45, -12.35, 7.74, z, 0.24, 0.38);
    makeStrutXY('graphite', `haunch_r_${i}`, 13.78, 6.45, 12.35, 7.74, z, 0.24, 0.38);

    // Safety-orange gusset collars on bottom chord
    makeBox('orange', `truss_gus_c_${i}`, 0.62, 0.22, 0.38, 0, 7.72, z);
    makeBox('orange', `truss_gus_l_${i}`, 0.38, 0.22, 0.38, -6.0, 7.72, z);
    makeBox('orange', `truss_gus_r_${i}`, 0.38, 0.22, 0.38, 6.0, 7.72, z);
  }

  // Longitudinal ceiling spine girders & recessed light-cove housings
  for (const sx of [-6.0, 6.0]) {
    makeBox('graphite', `spine_${sx}`, 0.30, 0.42, 27.6, sx, 8.46, 0);
    // Recessed dark cove baffle beside each spine
    makeBox('graphiteDark', `cove_housing_${sx}`, 0.56, 0.10, 26.4, sx * 0.62, 8.91, 0);
    // Warm amber emissive diffuser strips (pure emissive, no Light objects)
    for (const cz of [-11.5, -7.5, -2.5, 2.5, 7.5, 11.5]) {
      makeBox('emissiveAmber', `cove_strip_${sx}_${cz}`, 0.34, 0.04, 3.6, sx * 0.62, 8.84, cz);
    }
  }

  // Outer longitudinal ice-blue ceiling guide strips leading eye to the +Z window
  for (const gx of [-10.2, 10.2]) {
    makeBox('graphiteDark', `guide_track_${gx}`, 0.26, 0.08, 26.2, gx, 8.92, 0);
    makeBox('emissiveIce', `guide_strip_${gx}`, 0.10, 0.04, 25.4, gx, 8.86, 0);
  }

  // ---------------------------------------------------------------------------
  // 3. SIDE WALLS (x = ±14, hugged tightly within 0.42m — no floor obstacles)
  // ---------------------------------------------------------------------------
  const bayCenters = [-12.0, -7.5, -2.5, 2.5, 7.5, 12.0];
  const bayWidths = [3.1, 4.1, 4.1, 4.1, 4.1, 3.1];

  for (const side of [-1, 1]) {
    const tag = side < 0 ? 'L' : 'R';
    const wallX = side * 14.0;
    const inward = -side; // points into room

    // Continuous base plinth & lower graphite armor wainscot
    makeBox('graphiteDark', `plinth_${tag}`, 0.18, 0.34, 27.6, wallX + inward * 0.09, 0.18, 0);
    makeBox('graphite', `wainscot_${tag}`, 0.10, 0.84, 27.6, wallX + inward * 0.05, 0.77, 0);
    // Safety-orange horizontal rail above wainscot
    makeBox('orange', `rail_orange_${tag}`, 0.14, 0.09, 27.4, wallX + inward * 0.07, 1.24, 0);

    // Upper cornice beam & continuous ice-blue horizon accent line
    makeBox('graphiteDark', `datum_trough_${tag}`, 0.14, 0.22, 27.4, wallX + inward * 0.07, 4.96, 0);
    makeBox('emissiveIce', `datum_ice_${tag}`, 0.06, 0.05, 26.8, wallX + inward * 0.15, 4.96, 0);
    makeBox('graphite', `cornice_${tag}`, 0.28, 0.24, 27.6, wallX + inward * 0.14, 7.56, 0);

    // Twin horizontal conduit pipes along upper mechanical zone (y = 5.45, 5.82)
    makeCyl('graphite', `pipe_a_${tag}`, 0.14, 27.2, wallX + inward * 0.18, 5.45, 0, Math.PI * 0.5, 0, 0, 8);
    makeCyl('graphite', `pipe_b_${tag}`, 0.10, 27.2, wallX + inward * 0.16, 5.82, 0, Math.PI * 0.5, 0, 0, 8);

    // Bone ceramic inset bulkhead panels in each architectural bay
    for (let b = 0; b < bayCenters.length; b++) {
      const bz = bayCenters[b];
      const bw = bayWidths[b];
      // Lower-to-mid ceramic panel (y = 1.36 .. 4.78)
      makeBox('ceramicPanel', `bay_pan_${tag}_${b}`, 0.08, 3.42, bw, wallX + inward * 0.06, 3.07, bz);
      // Upper ceramic acoustic frieze behind conduits (y = 6.18 .. 7.36)
      makeBox('bone', `bay_up_${tag}_${b}`, 0.08, 1.18, bw, wallX + inward * 0.06, 6.77, bz);
      // Recessed vertical graphite louvers inside upper frieze
      for (const lz of [-0.9, 0, 0.9]) {
        if (Math.abs(lz) < bw * 0.38) {
          makeBox('graphiteDark', `baffle_${tag}_${b}_${lz}`, 0.14, 0.96, 0.16, wallX + inward * 0.12, 6.77, bz + lz);
        }
      }
    }

    // 5 Heavy Vertical Pilasters aligning with the ceiling trusses
    for (let i = 0; i < ribZs.length; i++) {
      const pz = ribZs[i];
      // Main pilaster shaft (projects 0.34m from wall, clear of center)
      makeBox('graphite', `pilaster_${tag}_${i}`, 0.34, 7.66, 0.52, wallX + inward * 0.17, 3.85, pz);
      // Stepped bone-ceramic front cap on upper half of pilaster
      makeBox('bone', `pilaster_cap_${tag}_${i}`, 0.08, 2.8, 0.30, wallX + inward * 0.37, 3.35, pz);
      // Safety-orange collar band
      makeBox('orange', `pilaster_band_${tag}_${i}`, 0.40, 0.14, 0.56, wallX + inward * 0.20, 1.72, pz);
      // Small amber accent pip high on pilaster
      makeBox('emissiveAmber', `pilaster_pip_${tag}_${i}`, 0.06, 0.42, 0.12, wallX + inward * 0.36, 6.15, pz);
    }
  }

  // ---------------------------------------------------------------------------
  // 4. FRONT +Z OBSERVATION WINDOW FRAME (z = +14; x ∈ [-12, 12], y ∈ [1, 8] OPEN!)
  // ---------------------------------------------------------------------------
  // Lower armored sill (strictly below y = 0.99)
  makeBox('graphite', 'win_sill_main', 27.8, 0.94, 0.34, 0, 0.49, 13.81);
  makeBox('bone', 'win_sill_fascia', 24.0, 0.46, 0.08, 0, 0.52, 13.62);
  makeBox('orange', 'win_sill_lip', 24.4, 0.08, 0.38, 0, 0.94, 13.79);
  // Subtle ice-blue calibration pips along sill
  for (let tx = -10; tx <= 10; tx += 2.5) {
    makeBox('emissiveIce', `win_tick_${tx}`, 0.36, 0.04, 0.04, tx, 0.80, 13.57);
  }

  // Upper armored header (strictly above y = 8.02)
  makeBox('graphite', 'win_hdr_main', 27.8, 0.90, 0.42, 0, 8.51, 13.77);
  makeBox('bone', 'win_hdr_fascia', 24.2, 0.32, 0.08, 0, 8.48, 13.54);
  makeBox('orange', 'win_hdr_trim', 24.4, 0.07, 0.44, 0, 8.07, 13.76);

  // Left & right corner piers (strictly outside x ∈ [-12, 12]: centered at ±13.02, width 1.92 -> inner edge ±12.06)
  for (const side of [-1, 1]) {
    const tag = side < 0 ? 'L' : 'R';
    makeBox('graphite', `win_pier_${tag}`, 1.92, 8.92, 0.44, side * 13.02, 4.48, 13.76);
    makeBox('bone', `win_pier_face_${tag}`, 1.24, 6.40, 0.08, side * 13.02, 4.50, 13.52);
    makeBox('orange', `win_pier_accent_${tag}`, 0.14, 6.80, 0.48, side * 12.14, 4.50, 13.74);
  }

  // ---------------------------------------------------------------------------
  // 5. REAR -Z BULKHEAD & SEALED AIRLOCK (z = -14)
  // ---------------------------------------------------------------------------
  // Base plinth & upper header duct across rear wall
  makeBox('graphiteDark', 'rear_plinth', 27.6, 0.34, 0.18, 0, 0.18, -13.90);
  makeBox('graphite', 'rear_upper_duct', 27.6, 1.55, 0.46, 0, 8.15, -13.75);
  makeBox('emissiveIce', 'rear_datum_ice_l', 9.7, 0.05, 0.06, -8.65, 4.96, -13.84);
  makeBox('emissiveIce', 'rear_datum_ice_r', 9.7, 0.05, 0.06, 8.65, 4.96, -13.84);

  // Flanking ceramic wall panels on rear bulkhead
  for (const side of [-1, 1]) {
    const tag = side < 0 ? 'L' : 'R';
    makeBox('ceramicPanel', `rear_pan_inner_${tag}`, 4.2, 3.6, 0.08, side * 6.0, 2.8, -13.92);
    makeBox('ceramicPanel', `rear_pan_outer_${tag}`, 4.2, 3.6, 0.08, side * 11.2, 2.8, -13.92);
    makeBox('bone', `rear_pan_upper_${tag}`, 9.4, 2.1, 0.08, side * 8.6, 6.2, -13.92);
    // Vertical rear pilasters
    makeBox('graphite', `rear_pil_a_${tag}`, 0.48, 7.36, 0.34, side * 3.65, 3.70, -13.81);
    makeBox('graphite', `rear_pil_b_${tag}`, 0.48, 7.36, 0.34, side * 8.6, 3.70, -13.81);
  }

  // Sealed Airlock 01 central blast door relief (x ∈ [-3.2, +3.2], y ∈ [0.02, 4.25])
  makeBox('graphiteDark', 'airlock_recess', 6.2, 4.16, 0.14, 0, 2.10, -13.91);
  // Left & right blast door leaves with clean center seam
  makeBox('bone', 'airlock_leaf_l', 2.88, 3.86, 0.14, -1.52, 2.02, -13.80);
  makeBox('bone', 'airlock_leaf_r', 2.88, 3.86, 0.14, 1.52, 2.02, -13.80);
  // Heavy graphite frame & crossbars
  makeBox('graphite', 'airlock_lintel', 6.8, 0.36, 0.36, 0, 4.22, -13.80);
  makeBox('graphite', 'airlock_rib_l', 2.5, 0.24, 0.10, -1.52, 2.02, -13.70);
  makeBox('graphite', 'airlock_rib_r', 2.5, 0.24, 0.10, 1.52, 2.02, -13.70);
  // Safety-orange hydraulic lock bars
  makeBox('orange', 'airlock_lock_top', 1.4, 0.14, 0.14, 0, 2.86, -13.68);
  makeBox('orange', 'airlock_lock_bot', 1.4, 0.14, 0.14, 0, 1.18, -13.68);
  makeBox('emissiveAmber', 'airlock_status_l', 0.14, 0.60, 0.08, -3.28, 2.30, -13.76);
  makeBox('emissiveAmber', 'airlock_status_r', 0.14, 0.60, 0.08, 3.28, 2.30, -13.76);

  // ---------------------------------------------------------------------------
  // 6. FLOOR MARKINGS (Opaque, flat y = 0.012, zero z-fighting, zero obstacles)
  // ---------------------------------------------------------------------------
  const fy = 0.012;
  const fh = 0.008;

  // Perimeter safety frame at ±12.6m
  makeBox('floorBone', 'fl_perim_n', 25.4, fh, 0.14, 0, fy, 12.6);
  makeBox('floorBone', 'fl_perim_s', 25.4, fh, 0.14, 0, fy, -12.6);
  makeBox('floorBone', 'fl_perim_w', 0.14, fh, 25.1, -12.6, fy, 0);
  makeBox('floorBone', 'fl_perim_e', 0.14, fh, 25.1, 12.6, fy, 0);

  // Safety-orange corner brackets on the perimeter
  for (const sx of [-1, 1]) {
    for (const sz of [-1, 1]) {
      makeBox('orange', `fl_cor_x_${sx}_${sz}`, 1.8, fh, 0.20, sx * 11.7, fy + 0.002, sz * 12.6);
      makeBox('orange', `fl_cor_z_${sx}_${sz}`, 0.20, fh, 1.8, sx * 12.6, fy + 0.002, sz * 11.7);
    }
  }

  // Player spawn / Firing Line box at z = -10.0
  makeBox('orange', 'fl_fire_line_main', 16.0, fh, 0.16, 0, fy, -10.0);
  makeBox('floorBone', 'fl_fire_line_sub', 16.0, fh, 0.07, 0, fy, -9.65);
  // Spawn pad L-brackets around (0, -10)
  for (const sx of [-1, 1]) {
    makeBox('emissiveIce', `fl_spawn_pip_${sx}`, 0.75, fh, 0.08, sx * 1.4, fy + 0.002, -10.0);
    makeBox('floorBone', `fl_spawn_side_${sx}`, 0.09, fh, 1.6, sx * 2.2, fy, -10.0);
  }

  // Transverse range distance lines at z = -5, 0, +5, +10
  for (const rz of [-5, 0, 5, 10]) {
    // Segmented left & right range bars leaving central sightline crisp
    makeBox('floorBone', `fl_rng_l_${rz}`, 8.6, fh, 0.08, -6.5, fy, rz);
    makeBox('floorBone', `fl_rng_r_${rz}`, 8.6, fh, 0.08, 6.5, fy, rz);
    // Safety-orange range ticks at x = ±2.2 and ±10.8
    makeBox('orange', `fl_tick_il_${rz}`, 0.45, fh, 0.16, -2.2, fy + 0.002, rz);
    makeBox('orange', `fl_tick_ir_${rz}`, 0.45, fh, 0.16, 2.2, fy + 0.002, rz);
    makeBox('orange', `fl_tick_ol_${rz}`, 0.55, fh, 0.16, -10.8, fy + 0.002, rz);
    makeBox('orange', `fl_tick_or_${rz}`, 0.55, fh, 0.16, 10.8, fy + 0.002, rz);
  }

  // Central sightline dashes pointing toward the dying sun (+Z)
  for (let dz = -8.5; dz <= 11.5; dz += 2.0) {
    makeBox('emissiveIce', `fl_center_${dz}`, 0.10, fh, 0.90, 0, fy, dz);
  }

  // ---------------------------------------------------------------------------
  // 7. MERGE OPAQUE ARCHITECTURAL BUCKETS (8 draw calls total)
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
  // 8. DIEGETIC SIGNAGE & FLOOR STENCIL PLAQUES (5 draw calls total)
  // ---------------------------------------------------------------------------
  function finalizeSignMesh(mesh, mat) {
    mesh.material = mat;
    mesh.parent = root;
    mesh.isPickable = false;
    mesh.checkCollisions = false;
    mesh.freezeWorldMatrix();
    mergedMeshes.push(mesh);
  }

  // 8a. Front Window Header Banner (z = +13.48, y = 8.48 — strictly above y = 8 window opening)
  const matHeaderSign = makeSignMaterial('peri_sign_header', 1024, 128, (ctx, w, h) => {
    ctx.fillStyle = '#181c22';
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
  }, 0.62);

  const headerSign = B.MeshBuilder.CreatePlane('peri_sign_header', { width: 10.4, height: 0.76 }, scene);
  headerSign.position.set(0, 8.48, 13.48);
  // Default CreatePlane faces -Z (into room from +Z wall)
  finalizeSignMesh(headerSign, matHeaderSign);

  // 8b. Rear Airlock Header Sign (z = -13.60, y = 4.74, faces +Z into room)
  const matAirlockSign = makeSignMaterial('peri_sign_airlock', 1024, 192, (ctx, w, h) => {
    ctx.fillStyle = '#191d24';
    ctx.fillRect(0, 0, w, h);
    // Hazard diagonal stripes on left & right margins
    ctx.save();
    ctx.fillStyle = '#e85a1b';
    for (let x = -40; x < 140; x += 36) {
      ctx.beginPath();
      ctx.moveTo(x, h);
      ctx.lineTo(x + 18, h);
      ctx.lineTo(x + 56, 0);
      ctx.lineTo(x + 38, 0);
      ctx.closePath();
      ctx.fill();
    }
    for (let x = w - 160; x < w + 40; x += 36) {
      ctx.beginPath();
      ctx.moveTo(x, h);
      ctx.lineTo(x + 18, h);
      ctx.lineTo(x + 56, 0);
      ctx.lineTo(x + 38, 0);
      ctx.closePath();
      ctx.fill();
    }
    ctx.restore();

    ctx.fillStyle = '#191d24';
    ctx.fillRect(130, 0, w - 260, h);
    ctx.strokeStyle = '#e85a1b';
    ctx.lineWidth = 6;
    ctx.strokeRect(134, 6, w - 268, h - 12);

    ctx.fillStyle = '#e4ddd0';
    ctx.font = '700 56px "Segoe UI", system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('AIRLOCK 01  //  SEALED', w * 0.5, h * 0.42);

    ctx.fillStyle = '#e85a1b';
    ctx.font = '700 22px monospace';
    ctx.fillText('LIVE-FIRE PROTOCOL ACTIVE  •  CLEAR RANGE BEFORE DECOMPRESSION', w * 0.5, h * 0.78, 710);
  }, 0.55);

  const airlockSign = B.MeshBuilder.CreatePlane('peri_sign_airlock', { width: 6.2, height: 0.92 }, scene);
  airlockSign.position.set(0, 4.74, -13.60);
  airlockSign.rotation.y = Math.PI;
  finalizeSignMesh(airlockSign, matAirlockSign);

  // 8c. Side-Wall Telemetry Boards (Left & Right at z = -2.5, y = 2.85 — merged into 1 draw call)
  const matTelemetry = makeSignMaterial('peri_sign_telemetry', 1024, 512, (ctx, w, h) => {
    ctx.fillStyle = '#141920';
    ctx.fillRect(0, 0, w, h);
    ctx.strokeStyle = '#475364';
    ctx.lineWidth = 8;
    ctx.strokeRect(10, 10, w - 20, h - 20);

    // Header strip
    ctx.fillStyle = '#202834';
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

    // Left diagram: stylized dying sun & station orbit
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

    // Station blip on outer ring
    ctx.fillStyle = '#6fd2ff';
    ctx.beginPath();
    ctx.arc(cx + 104, cy - 101, 10, 0, Math.PI * 2);
    ctx.fill();
    ctx.font = '600 20px monospace';
    ctx.textAlign = 'left';
    ctx.fillText('STN-01', cx + 122, cy - 96);

    // Right readout bars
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
  }, 0.58);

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

  // 8d. Side-Wall Bay Number & Range Plaques (4-cell UV atlas -> 1 draw call for all 8 side plaques!)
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

      ctx.fillStyle = '#1b2028';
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
  }, 0.50);

  const rangePlaques = [];
  const plaqueDefs = [
    { z: -7.5, cell: 0 },
    { z: 2.5, cell: 2 },
    { z: 7.5, cell: 3 },
  ];
  // UV rectangles [u0, v0, u1, v1] for 2x2 atlas (with invertY=true, v=1 is canvas top, v=0 is canvas bottom)
  const cellUVs = [
    [0.01, 0.51, 0.49, 0.99], // top-left: BAY 01 / 05M
    [0.51, 0.51, 0.99, 0.99], // top-right: BAY 02 / 10M
    [0.01, 0.01, 0.49, 0.49], // bottom-left: BAY 03 / 15M
    [0.51, 0.01, 0.99, 0.49], // bottom-right: BAY 04 / 20M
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

  // 8e. Opaque Stenciled Floor Stencil Plate at Firing Line (y = 0.018, faces +Y, 1 draw call)
  const matFloorStencil = makeSignMaterial('peri_floor_stencil', 1024, 256, (ctx, w, h) => {
    ctx.fillStyle = '#20252d';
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
  }, 0.38);

  const floorPlaque = B.MeshBuilder.CreatePlane('peri_floor_plaque', { width: 4.8, height: 1.2 }, scene);
  floorPlaque.position.set(0, 0.018, -8.75);
  floorPlaque.rotation.x = Math.PI * 0.5;
  finalizeSignMesh(floorPlaque, matFloorStencil);
}
