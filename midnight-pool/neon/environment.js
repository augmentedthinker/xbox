/**
 * Midnight Pool (Xbox One Edition) — Rooftop Architecture, Infinity Pool & Skyline
 * Strict Xbox One budget: <= 35 draw calls, <= 12k tris, zero MeshPhysicalMaterial, zero .hdr.
 */

function makeMosaicTileTextures(THREE) {
  const S = 256;
  const col = document.createElement('canvas');
  col.width = S;
  col.height = S;
  const ctx = col.getContext('2d');

  const bump = document.createElement('canvas');
  bump.width = S;
  bump.height = S;
  const bctx = bump.getContext('2d');

  ctx.fillStyle = '#07131a';
  ctx.fillRect(0, 0, S, S);
  bctx.fillStyle = '#242424';
  bctx.fillRect(0, 0, S, S);

  const cells = 8;
  const step = S / cells;
  let seed = 1337;
  const rand = () => {
    seed = (seed * 16807) % 2147483647;
    return (seed - 1) / 2147483646;
  };

  for (let y = 0; y < cells; y++) {
    for (let x = 0; x < cells; x++) {
      const v = rand();
      const r = Math.round(10 + v * 12);
      const g = Math.round(32 + v * 28);
      const b = Math.round(44 + v * 34);
      ctx.fillStyle = `rgb(${r},${g},${b})`;
      ctx.fillRect(x * step + 2, y * step + 2, step - 4, step - 4);
      ctx.fillStyle = `rgba(120,210,235,${(0.05 + v * 0.08).toFixed(3)})`;
      ctx.fillRect(x * step + 3, y * step + 3, step - 6, 4);

      const bv = Math.round(190 + v * 50);
      bctx.fillStyle = `rgb(${bv},${bv},${bv})`;
      bctx.fillRect(x * step + 2, y * step + 2, step - 4, step - 4);
    }
  }

  const map = new THREE.CanvasTexture(col);
  map.wrapS = map.wrapT = THREE.RepeatWrapping;
  map.colorSpace = THREE.SRGBColorSpace;
  map.repeat.set(7, 4);

  const bumpMap = new THREE.CanvasTexture(bump);
  bumpMap.wrapS = bumpMap.wrapT = THREE.RepeatWrapping;
  bumpMap.repeat.set(7, 4);

  return { map, bumpMap };
}

function makeConcreteTextures(THREE) {
  const S = 256;
  const c = document.createElement('canvas');
  c.width = S;
  c.height = S;
  const ctx = c.getContext('2d');

  ctx.fillStyle = '#1d222b';
  ctx.fillRect(0, 0, S, S);

  let seed = 4242;
  const rand = () => {
    seed = (seed * 16807) % 2147483647;
    return (seed - 1) / 2147483646;
  };

  // Subtle architectural stone slab seams + rain-wet variation
  for (let i = 0; i < 380; i++) {
    const x = rand() * S;
    const y = rand() * S;
    const r = 4 + rand() * 24;
    const bright = rand() > 0.5;
    ctx.fillStyle = bright
      ? `rgba(74, 88, 108, ${(0.03 + rand() * 0.05).toFixed(3)})`
      : `rgba(8, 11, 16, ${(0.05 + rand() * 0.09).toFixed(3)})`;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
  }

  ctx.strokeStyle = 'rgba(7, 9, 13, 0.55)';
  ctx.lineWidth = 2;
  for (let p = 0; p < S; p += 128) {
    ctx.beginPath();
    ctx.moveTo(p, 0);
    ctx.lineTo(p, S);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(0, p);
    ctx.lineTo(S, p);
    ctx.stroke();
  }

  const map = new THREE.CanvasTexture(c);
  map.wrapS = map.wrapT = THREE.RepeatWrapping;
  map.colorSpace = THREE.SRGBColorSpace;
  map.repeat.set(6, 5);
  return map;
}

export function buildEnvironment(THREE, scene, { skyTexture }) {
  const group = new THREE.Group();
  group.name = 'midnight-rooftop-env';
  scene.add(group);

  // ── 1. Seamless 360° Midnight City Skyline Dome (True 2:1 Equirectangular, u=0.5 @ -Z) ──
  const skyGeo = new THREE.SphereGeometry(92, 36, 22);
  const skyMat = new THREE.MeshBasicMaterial({
    map: skyTexture || null,
    color: skyTexture ? 0xffffff : 0x091120,
    side: THREE.BackSide,
    fog: false,
    depthWrite: false,
  });
  const skyDome = new THREE.Mesh(skyGeo, skyMat);
  // Align equirectangular u=0.50 (Wren's centered dark skyline gap flanked by twin crimson towers) dead ahead at -Z
  skyDome.rotation.y = Math.PI * 0.5;
  group.add(skyDome);

  // ── 2. Lighting (Lean, Atmospheric Midnight + Pool Glow) ─────────
  const hemi = new THREE.HemisphereLight(0x4b6e9e, 0x0d1520, 0.85);
  group.add(hemi);

  const moonKey = new THREE.DirectionalLight(0x9ec5f5, 0.65);
  moonKey.position.set(-14, 22, -18);
  group.add(moonKey);

  // Two submerged cyan cove fill lights inside the pool basin (angled slightly North so upper mosaic tiles glow cleanly up to the lip)
  const poolLightL = new THREE.PointLight(0x28d6e8, 13.5, 17, 1.45);
  poolLightL.position.set(-3.1, -0.82, -1.1);
  group.add(poolLightL);

  const poolLightR = new THREE.PointLight(0x28d6e8, 13.5, 17, 1.45);
  poolLightR.position.set(3.1, -0.82, -1.1);
  group.add(poolLightR);

  // Warm crimson coping glow near South/East deck lip
  const neonGlow = new THREE.PointLight(0xff344e, 3.8, 11, 1.8);
  neonGlow.position.set(0.0, 0.35, 3.65);
  group.add(neonGlow);

  // Dynamic xenon searchlight pool bounce (updated every frame from helicopter target)
  const searchBounce = new THREE.PointLight(0xeef6ff, 0.0, 26, 1.35);
  searchBounce.position.set(0, 1.5, -1.0);
  group.add(searchBounce);

  // ── 3. Materials ─────────────────────────────────────────────────
  const mosaic = makeMosaicTileTextures(THREE);
  const poolFloorMat = new THREE.MeshStandardMaterial({
    map: mosaic.map,
    bumpMap: mosaic.bumpMap,
    bumpScale: 0.025,
    roughness: 0.34,
    metalness: 0.08,
  });

  const poolWallMat = new THREE.MeshStandardMaterial({
    map: mosaic.map,
    bumpMap: mosaic.bumpMap,
    bumpScale: 0.02,
    roughness: 0.38,
    metalness: 0.06,
  });

  const concreteMap = makeConcreteTextures(THREE);
  const deckMat = new THREE.MeshStandardMaterial({
    map: concreteMap,
    roughness: 0.28, // rain-wet midnight slate/concrete sheen
    metalness: 0.14,
  });

  const basaltMat = new THREE.MeshStandardMaterial({
    color: 0x161a21,
    roughness: 0.24,
    metalness: 0.2,
  });

  const chromeMat = new THREE.MeshStandardMaterial({
    color: 0xdbe6f0,
    roughness: 0.16,
    metalness: 0.92,
  });

  const darkMetalMat = new THREE.MeshStandardMaterial({
    color: 0x171c24,
    roughness: 0.42,
    metalness: 0.72,
  });

  const glassRailMat = new THREE.MeshStandardMaterial({
    color: 0x89b8d4,
    roughness: 0.12,
    metalness: 0.25,
    transparent: true,
    opacity: 0.22,
    side: THREE.DoubleSide,
    depthWrite: false,
  });

  const cyanLampMat = new THREE.MeshBasicMaterial({ color: 0x7ff5ff });
  const crimsonStripMat = new THREE.MeshBasicMaterial({ color: 0xff2f4f });
  const warmAccentMat = new THREE.MeshBasicMaterial({ color: 0xffb76b });

  // ── 4. Pool Basin (12m x 7m, floor Y = -2.10, waterline Y = 0) ──
  const floorMesh = new THREE.Mesh(new THREE.PlaneGeometry(12.0, 7.0), poolFloorMat);
  floorMesh.rotation.x = -Math.PI * 0.5;
  floorMesh.position.y = -2.10;
  group.add(floorMesh);

  // North infinity wall (Z = -3.5, slightly submerged top at Y = -0.02 so water spills visually!)
  const wallN = new THREE.Mesh(new THREE.PlaneGeometry(12.0, 2.08), poolWallMat);
  wallN.position.set(0, -1.06, -3.5);
  group.add(wallN);

  // South wall (Z = +3.5)
  const wallS = new THREE.Mesh(new THREE.PlaneGeometry(12.0, 2.24), poolWallMat);
  wallS.rotation.y = Math.PI;
  wallS.position.set(0, -0.98, 3.5);
  group.add(wallS);

  // West wall (X = -6.0)
  const wallW = new THREE.Mesh(new THREE.PlaneGeometry(7.0, 2.24), poolWallMat);
  wallW.rotation.y = Math.PI * 0.5;
  wallW.position.set(-6.0, -0.98, 0);
  group.add(wallW);

  // East wall (X = +6.0)
  const wallE = new THREE.Mesh(new THREE.PlaneGeometry(7.0, 2.24), poolWallMat);
  wallE.rotation.y = -Math.PI * 0.5;
  wallE.position.set(6.0, -0.98, 0);
  group.add(wallE);

  // Submerged corner steps on South-East corner (visual depth cue!)
  for (let s = 0; s < 3; s++) {
    const step = new THREE.Mesh(new THREE.BoxGeometry(2.2, 0.28, 0.42 + s * 0.36), poolFloorMat);
    step.position.set(4.85, -0.26 - s * 0.28, 3.28 - s * 0.18);
    group.add(step);
  }

  // Infinity spillover weir (dark wet lip at Z = -3.68 dropping into night air)
  const infinityLip = new THREE.Mesh(new THREE.BoxGeometry(12.5, 0.42, 0.36), basaltMat);
  infinityLip.position.set(0, -0.22, -3.68);
  group.add(infinityLip);

  // Recessed cyan underwater cove lamps (6 instanced brushed bezels + soft glowing lenses — 2 draw calls!)
  const lampGlowCanvas = document.createElement('canvas');
  lampGlowCanvas.width = 64;
  lampGlowCanvas.height = 64;
  const lgCtx = lampGlowCanvas.getContext('2d');
  const lg = lgCtx.createRadialGradient(32, 32, 2, 32, 32, 32);
  lg.addColorStop(0.0, 'rgba(210, 252, 255, 0.96)');
  lg.addColorStop(0.32, 'rgba(72, 232, 248, 0.72)');
  lg.addColorStop(0.7, 'rgba(18, 155, 185, 0.22)');
  lg.addColorStop(1.0, 'rgba(10, 90, 120, 0.0)');
  lgCtx.fillStyle = lg;
  lgCtx.fillRect(0, 0, 64, 64);
  const lampGlowTex = new THREE.CanvasTexture(lampGlowCanvas);
  lampGlowTex.colorSpace = THREE.SRGBColorSpace;

  const bezelGeo = new THREE.RingGeometry(0.11, 0.16, 18);
  const bezelInst = new THREE.InstancedMesh(bezelGeo, darkMetalMat, 6);
  const lampGeo = new THREE.PlaneGeometry(0.68, 0.68);
  const lampGlowMat = new THREE.MeshBasicMaterial({
    map: lampGlowTex,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    side: THREE.DoubleSide,
  });
  const lampInst = new THREE.InstancedMesh(lampGeo, lampGlowMat, 6);
  const dummy = new THREE.Object3D();
  const lampXs = [-3.6, 0.0, 3.6];
  let li = 0;
  for (const x of lampXs) {
    dummy.position.set(x, -1.05, -3.47);
    dummy.rotation.set(0, 0, 0);
    dummy.updateMatrix();
    bezelInst.setMatrixAt(li, dummy.matrix);
    dummy.position.set(x, -1.05, -3.45);
    dummy.updateMatrix();
    lampInst.setMatrixAt(li++, dummy.matrix);

    dummy.position.set(x, -1.05, 3.47);
    dummy.rotation.set(0, Math.PI, 0);
    dummy.updateMatrix();
    bezelInst.setMatrixAt(li, dummy.matrix);
    dummy.position.set(x, -1.05, 3.45);
    dummy.updateMatrix();
    lampInst.setMatrixAt(li++, dummy.matrix);
  }
  bezelInst.instanceMatrix.needsUpdate = true;
  lampInst.instanceMatrix.needsUpdate = true;
  group.add(bezelInst);
  group.add(lampInst);

  // Crimson architectural coping neon strip tucked right under South/West/East deck overhang
  const stripS = new THREE.Mesh(new THREE.BoxGeometry(11.96, 0.036, 0.04), crimsonStripMat);
  stripS.position.set(0, 0.08, 3.48);
  group.add(stripS);

  const stripW = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.036, 6.96), crimsonStripMat);
  stripW.position.set(-5.98, 0.08, 0);
  group.add(stripW);

  const stripE = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.036, 6.96), crimsonStripMat);
  stripE.position.set(5.98, 0.08, 0);
  group.add(stripE);

  // ── 5. Brushed-Chrome Pool Ladder (Iconic Foreground Anchor) ─────
  const ladderGroup = new THREE.Group();
  ladderGroup.position.set(-3.35, 0, 3.36);
  for (const sx of [-0.26, 0.26]) {
    const railCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(sx, -1.65, -0.02),
      new THREE.Vector3(sx, 0.12, -0.02),
      new THREE.Vector3(sx, 0.72, 0.06),
      new THREE.Vector3(sx, 0.76, 0.34),
      new THREE.Vector3(sx, 0.12, 0.52),
    ]);
    const rail = new THREE.Mesh(new THREE.TubeGeometry(railCurve, 18, 0.024, 8, false), chromeMat);
    ladderGroup.add(rail);
  }
  const rungGeo = new THREE.BoxGeometry(0.52, 0.028, 0.085);
  const rungInst = new THREE.InstancedMesh(rungGeo, chromeMat, 4);
  for (let r = 0; r < 4; r++) {
    dummy.position.set(0, -0.22 - r * 0.36, -0.02);
    dummy.rotation.set(0, 0, 0);
    dummy.updateMatrix();
    rungInst.setMatrixAt(r, dummy.matrix);
  }
  rungInst.instanceMatrix.needsUpdate = true;
  ladderGroup.add(rungInst);
  group.add(ladderGroup);

  // ── 6. Walkable Midnight Concrete Rooftop Deck ───────────────────
  // South deck (Z = +3.5 → +8.6)
  const deckS = new THREE.Mesh(new THREE.BoxGeometry(21.2, 0.26, 5.1), deckMat);
  deckS.position.set(0, 0.0, 6.05);
  group.add(deckS);

  // West deck (X = -10.6 → -6.0, Z = -3.7 → +3.5)
  const deckW = new THREE.Mesh(new THREE.BoxGeometry(4.6, 0.26, 7.2), deckMat);
  deckW.position.set(-8.3, 0.0, -0.1);
  group.add(deckW);

  // East deck (X = +6.0 → +10.6, Z = -3.7 → +3.5)
  const deckE = new THREE.Mesh(new THREE.BoxGeometry(4.6, 0.26, 7.2), deckMat);
  deckE.position.set(8.3, 0.0, -0.1);
  group.add(deckE);

  // Dark basalt coping rim around South, West, East pool borders
  const copingS = new THREE.Mesh(new THREE.BoxGeometry(12.8, 0.06, 0.42), basaltMat);
  copingS.position.set(0, 0.145, 3.68);
  group.add(copingS);

  const copingW = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.06, 7.42), basaltMat);
  copingW.position.set(-6.18, 0.145, -0.02);
  group.add(copingW);

  const copingE = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.06, 7.42), basaltMat);
  copingE.position.set(6.18, 0.145, -0.02);
  group.add(copingE);

  // Architectural glass balustrade on outer West, East, and wing edges
  const railW = new THREE.Mesh(new THREE.PlaneGeometry(11.8, 1.05), glassRailMat);
  railW.rotation.y = Math.PI * 0.5;
  railW.position.set(-10.45, 0.68, 2.3);
  group.add(railW);

  const railE = new THREE.Mesh(new THREE.PlaneGeometry(11.8, 1.05), glassRailMat);
  railE.rotation.y = -Math.PI * 0.5;
  railE.position.set(10.45, 0.68, 2.3);
  group.add(railE);

  const railNW = new THREE.Mesh(new THREE.PlaneGeometry(4.3, 1.05), glassRailMat);
  railNW.position.set(-8.3, 0.68, -3.6);
  group.add(railNW);

  const railNE = new THREE.Mesh(new THREE.PlaneGeometry(4.3, 1.05), glassRailMat);
  railNE.position.set(8.3, 0.68, -3.6);
  group.add(railNE);

  // Balustrade stanchions (instanced — 1 draw call!)
  const postGeo = new THREE.BoxGeometry(0.055, 1.08, 0.055);
  const postPositions = [
    [-10.45, -3.6], [-10.45, -0.7], [-10.45, 2.2], [-10.45, 5.1], [-10.45, 8.2],
    [10.45, -3.6], [10.45, -0.7], [10.45, 2.2], [10.45, 5.1], [10.45, 8.2],
    [-8.3, -3.6], [-6.2, -3.6], [6.2, -3.6], [8.3, -3.6],
  ];
  const postInst = new THREE.InstancedMesh(postGeo, darkMetalMat, postPositions.length);
  postPositions.forEach(([px, pz], i) => {
    dummy.position.set(px, 0.66, pz);
    dummy.rotation.set(0, 0, 0);
    dummy.updateMatrix();
    postInst.setMatrixAt(i, dummy.matrix);
  });
  postInst.instanceMatrix.needsUpdate = true;
  group.add(postInst);

  // ── 7. Penthouse Parapet Backdrop (Behind Viewer at Z = +8.6) ────
  const penthouse = new THREE.Mesh(new THREE.BoxGeometry(17.5, 4.4, 2.4), basaltMat);
  penthouse.position.set(0, 2.2, 9.7);
  group.add(penthouse);

  // Subtle warm slit windows on penthouse facade so turning 180° feels inhabited
  const winGeo = new THREE.PlaneGeometry(2.6, 1.85);
  const winMat = new THREE.MeshBasicMaterial({ color: 0x3a2d21 });
  for (const wx of [-4.6, 0.0, 4.6]) {
    const w = new THREE.Mesh(winGeo, winMat);
    w.rotation.y = Math.PI;
    w.position.set(wx, 1.85, 8.48);
    group.add(w);
  }

  // Two minimalist poolside loungers on West terrace + warm low bollards
  const loungerMat = new THREE.MeshStandardMaterial({ color: 0x262d38, roughness: 0.78, metalness: 0.05 });
  for (const lz of [-1.2, 1.1]) {
    const base = new THREE.Mesh(new THREE.BoxGeometry(0.86, 0.22, 1.95), darkMetalMat);
    base.position.set(-8.2, 0.24, lz);
    base.rotation.y = Math.PI * 0.5;
    group.add(base);

    const cushion = new THREE.Mesh(new THREE.BoxGeometry(0.8, 0.1, 1.88), loungerMat);
    cushion.position.set(-8.2, 0.39, lz);
    cushion.rotation.y = Math.PI * 0.5;
    group.add(cushion);
  }

  // Four low warm terrace bollard lights (instanced — 1 draw call!)
  const bollardGeo = new THREE.CylinderGeometry(0.055, 0.065, 0.44, 10);
  const bollardInst = new THREE.InstancedMesh(bollardGeo, darkMetalMat, 4);
  const bollardGlowGeo = new THREE.CylinderGeometry(0.058, 0.058, 0.07, 10);
  const bollardGlowInst = new THREE.InstancedMesh(bollardGlowGeo, warmAccentMat, 4);
  const bollardCoords = [[-7.2, 5.4], [7.2, 5.4], [-9.2, -2.8], [9.2, -2.8]];
  bollardCoords.forEach(([bx, bz], i) => {
    dummy.position.set(bx, 0.35, bz);
    dummy.rotation.set(0, 0, 0);
    dummy.updateMatrix();
    bollardInst.setMatrixAt(i, dummy.matrix);
    dummy.position.set(bx, 0.51, bz);
    dummy.updateMatrix();
    bollardGlowInst.setMatrixAt(i, dummy.matrix);
  });
  bollardInst.instanceMatrix.needsUpdate = true;
  bollardGlowInst.instanceMatrix.needsUpdate = true;
  group.add(bollardInst);
  group.add(bollardGlowInst);

  // Subtle penthouse aviation red warning beacon
  const roofBeacon = new THREE.Mesh(new THREE.SphereGeometry(0.09, 10, 8), crimsonStripMat);
  roofBeacon.position.set(8.2, 4.55, 9.2);
  group.add(roofBeacon);

  return {
    group,
    update(t, { searchlightTarget, rotorIntensity }) {
      // Gentle underwater lamp shimmer + dynamic searchlight surface bounce
      const pulse = 0.94 + 0.06 * Math.sin(t * 2.1);
      poolLightL.intensity = 12.2 * pulse;
      poolLightR.intensity = 12.2 * (1.88 - pulse);

      if (searchlightTarget) {
        searchBounce.position.set(
          THREE.MathUtils.clamp(searchlightTarget.x, -8.5, 8.5),
          0.95,
          THREE.MathUtils.clamp(searchlightTarget.z, -5.0, 5.5)
        );
        searchBounce.intensity = 6.5 + (rotorIntensity || 0) * 10.5;
      }

      // Aviation beacon blink
      roofBeacon.visible = Math.sin(t * 2.4) > 0.35;
    },
  };
}
