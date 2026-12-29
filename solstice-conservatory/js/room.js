import * as THREE from '../lib/three.module.min.js';

/**
 * Build a BoxGeometry with undistorted world-meter planar UVs + uv1 for aoMap,
 * so sills, plinths, steps, and rails never stretch textures horizontally.
 */
function makeWorldBox(w, h, d, metersPerRepeat = 1.55) {
  const geom = new THREE.BoxGeometry(w, h, d);
  const pos = geom.attributes.position;
  const norm = geom.attributes.normal;
  const uv = geom.attributes.uv;
  const s = 1 / metersPerRepeat;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    const z = pos.getZ(i);
    const nx = Math.abs(norm.getX(i));
    const ny = Math.abs(norm.getY(i));
    if (nx > 0.6) uv.setXY(i, z * s, y * s);
    else if (ny > 0.6) uv.setXY(i, x * s, z * s);
    else uv.setXY(i, x * s, y * s);
  }
  uv.needsUpdate = true;
  ensureUV2(geom);
  return geom;
}

/**
 * Lightweight static BufferGeometry merger (zero external deps) to batch hundreds
 * of static mullions/trusses into 1-2 draw calls for smooth Xbox Edge performance.
 */
function mergeBufferGeoms(geoms) {
  let totalVerts = 0;
  let totalIndices = 0;
  for (const g of geoms) {
    totalVerts += g.attributes.position.count;
    totalIndices += g.index ? g.index.count : g.attributes.position.count;
  }
  const positions = new Float32Array(totalVerts * 3);
  const normals = new Float32Array(totalVerts * 3);
  const uvs = new Float32Array(totalVerts * 2);
  const indices = new Uint32Array(totalIndices);

  let vOffset = 0;
  let iOffset = 0;
  for (const g of geoms) {
    const pos = g.attributes.position;
    const norm = g.attributes.normal;
    const uv = g.attributes.uv;
    positions.set(pos.array, vOffset * 3);
    if (norm) normals.set(norm.array, vOffset * 3);
    if (uv) uvs.set(uv.array, vOffset * 2);
    if (g.index) {
      const idx = g.index.array;
      for (let k = 0; k < idx.length; k++) indices[iOffset + k] = idx[k] + vOffset;
      iOffset += idx.length;
    } else {
      for (let k = 0; k < pos.count; k++) indices[iOffset + k] = vOffset + k;
      iOffset += pos.count;
    }
    vOffset += pos.count;
    g.dispose();
  }
  const merged = new THREE.BufferGeometry();
  merged.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  merged.setAttribute('normal', new THREE.BufferAttribute(normals, 3));
  merged.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
  merged.setAttribute('uv1', new THREE.BufferAttribute(uvs, 2));
  merged.setIndex(new THREE.BufferAttribute(indices, 1));
  return merged;
}

/**
 * Batch all static meshes inside a group that share targetMat into a single merged mesh.
 */
function batchGroupByMaterial(root, targetMat, { castShadow = true, receiveShadow = true } = {}) {
  root.updateMatrixWorld(true);
  const toRemove = [];
  const geoms = [];
  const invRoot = root.matrixWorld.clone().invert();
  root.traverse((obj) => {
    if (obj.isMesh && obj.material === targetMat && obj.geometry) {
      const g = obj.geometry.clone();
      const relMat = invRoot.clone().multiply(obj.matrixWorld);
      g.applyMatrix4(relMat);
      geoms.push(g);
      toRemove.push(obj);
    }
  });
  if (!geoms.length) return;
  for (const m of toRemove) {
    if (m.parent) m.parent.remove(m);
  }
  const merged = new THREE.Mesh(mergeBufferGeoms(geoms), targetMat);
  merged.castShadow = castShadow;
  merged.receiveShadow = receiveShadow;
  root.add(merged);
}

/**
 * Ensures geometry has uv1 (Three.js r151+ / r185 aoMap channel) for real ambient occlusion.
 */
function ensureUV2(geom) {
  if (geom.attributes.uv && !geom.attributes.uv1) {
    geom.setAttribute('uv1', geom.attributes.uv);
  }
  return geom;
}

/**
 * Clone a shared PBR texture set with independent repeat scaling.
 */
function cloneTexSet(texSet, repX, repY) {
  const cloneOne = (t) => {
    if (!t) return null;
    const c = t.clone();
    c.needsUpdate = true;
    c.wrapS = THREE.RepeatWrapping;
    c.wrapT = THREE.RepeatWrapping;
    c.repeat.set(repX, repY);
    return c;
  };
  return {
    map: cloneOne(texSet.map),
    normalMap: cloneOne(texSet.normalMap),
    armMap: cloneOne(texSet.armMap),
  };
}

/**
 * Build a masonry wall slab with real arched window/door openings extruded cleanly
 * so every window reveal has genuine 3D stone depth catching raking sunlight.
 */
function createArchedWallGeometry(width, wallHeight, peakHeight, depth, openings) {
  const shape = new THREE.Shape();
  const hw = width / 2;
  shape.moveTo(-hw, 0);
  shape.lineTo(hw, 0);
  shape.lineTo(hw, wallHeight);
  if (peakHeight > wallHeight) {
    // Gentle vaulted conservatory arch gable
    shape.quadraticCurveTo(0, peakHeight + (peakHeight - wallHeight) * 0.45, -hw, wallHeight);
  } else {
    shape.lineTo(-hw, wallHeight);
  }
  shape.closePath();

  for (const op of openings) {
    const hole = new THREE.Path();
    const ox = op.x;
    const ow = op.w / 2;
    const y0 = op.y0;
    const springY = op.springY;
    const archR = op.archR ?? ow;
    hole.moveTo(ox - ow, y0);
    hole.lineTo(ox + ow, y0);
    hole.lineTo(ox + ow, springY);
    // Gentle segmental or semicircular arch
    if (Math.abs(archR - ow) < 0.01) {
      hole.absarc(ox, springY, ow, 0, Math.PI, false);
    } else {
      hole.quadraticCurveTo(ox, springY + archR, ox - ow, springY);
    }
    hole.closePath();
    shape.holes.push(hole);
  }

  const geom = new THREE.ExtrudeGeometry(shape, {
    depth,
    bevelEnabled: true,
    bevelThickness: 0.018,
    bevelSize: 0.015,
    bevelSegments: 2,
    curveSegments: 24,
  });

  // Normalize planar UVs to meters (1 UV unit ≈ 2.2m of stone masonry)
  const pos = geom.attributes.position;
  const norm = geom.attributes.normal;
  const uv = geom.attributes.uv;
  const scale = 1 / 2.2;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    const z = pos.getZ(i);
    const nx = Math.abs(norm.getX(i));
    const ny = Math.abs(norm.getY(i));
    if (nx > 0.6) {
      uv.setXY(i, z * scale, y * scale);
    } else if (ny > 0.6) {
      uv.setXY(i, x * scale, z * scale);
    } else {
      uv.setXY(i, x * scale, y * scale);
    }
  }
  uv.needsUpdate = true;
  geom.translate(0, 0, -depth / 2);
  ensureUV2(geom);
  return geom;
}

/**
 * Create a wrought-iron arched mullioned window with glass panes and stone sill.
 */
function buildArchedWindow({ w, y0, springY, archR, ironMat, glassMat, stoneMat, cols = 3, rows = 4, hasSill = true }) {
  const g = new THREE.Group();
  const hw = w / 2;
  const hStraight = springY - y0;
  const frameT = 0.045;
  const mullionT = 0.022;
  const frameD = 0.065;

  // Outer vertical stiles & bottom rail
  const vStile = new THREE.BoxGeometry(frameT, hStraight, frameD);
  const leftStile = new THREE.Mesh(vStile, ironMat);
  leftStile.position.set(-hw + frameT / 2, y0 + hStraight / 2, 0);
  leftStile.castShadow = true;
  leftStile.receiveShadow = true;
  g.add(leftStile);

  const rightStile = leftStile.clone();
  rightStile.position.x = hw - frameT / 2;
  g.add(rightStile);

  const botRail = new THREE.Mesh(new THREE.BoxGeometry(w, frameT * 1.2, frameD), ironMat);
  botRail.position.set(0, y0 + frameT * 0.6, 0);
  botRail.castShadow = true;
  g.add(botRail);

  // Transom bar at arch springline
  const transom = new THREE.Mesh(new THREE.BoxGeometry(w, frameT * 0.9, frameD), ironMat);
  transom.position.set(0, springY, 0);
  transom.castShadow = true;
  g.add(transom);

  // Curved iron arch rim
  const archPts = [];
  const segs = 22;
  for (let i = 0; i <= segs; i++) {
    const t = i / segs;
    const x = -hw + w * t;
    const archY = Math.abs(archR - hw) < 0.01
      ? springY + Math.sqrt(Math.max(0, hw * hw - x * x))
      : springY + archR * (1 - Math.pow(x / hw, 2));
    archPts.push(new THREE.Vector3(x, archY, 0));
  }
  const archCurve = new THREE.CatmullRomCurve3(archPts);
  const archTube = new THREE.Mesh(new THREE.TubeGeometry(archCurve, 24, frameT * 0.55, 8, false), ironMat);
  archTube.castShadow = true;
  g.add(archTube);

  // Vertical mullions extending cleanly into arch
  for (let c = 1; c < cols; c++) {
    const mx = -hw + (w * c) / cols;
    const topY = Math.abs(archR - hw) < 0.01
      ? springY + Math.sqrt(Math.max(0, hw * hw - mx * mx))
      : springY + archR * (1 - Math.pow(mx / hw, 2));
    const mh = topY - y0;
    const m = new THREE.Mesh(new THREE.BoxGeometry(mullionT, mh, frameD * 0.65), ironMat);
    m.position.set(mx, y0 + mh / 2, 0);
    m.castShadow = true;
    g.add(m);
  }

  // Horizontal muntin bars
  for (let r = 1; r < rows; r++) {
    const my = y0 + (hStraight * r) / rows;
    const m = new THREE.Mesh(new THREE.BoxGeometry(w - frameT, mullionT, frameD * 0.65), ironMat);
    m.position.set(0, my, 0);
    m.castShadow = true;
    g.add(m);
  }

  // Glass pane matching the arched silhouette
  const glassShape = new THREE.Shape();
  glassShape.moveTo(-hw + 0.02, y0 + 0.02);
  glassShape.lineTo(hw - 0.02, y0 + 0.02);
  glassShape.lineTo(hw - 0.02, springY);
  if (Math.abs(archR - hw) < 0.01) {
    glassShape.absarc(0, springY, hw - 0.02, 0, Math.PI, false);
  } else {
    glassShape.quadraticCurveTo(0, springY + archR - 0.02, -hw + 0.02, springY);
  }
  glassShape.closePath();
  const glassMesh = new THREE.Mesh(new THREE.ShapeGeometry(glassShape, 20), glassMat);
  glassMesh.position.z = 0.005;
  g.add(glassMesh);

  // Deep weathered stone window sill (world-meter planar UVs -> zero stretching!)
  if (hasSill) {
    const sillGeom = makeWorldBox(w + 0.16, 0.095, 0.50, 1.35);
    const sill = new THREE.Mesh(sillGeom, stoneMat);
    sill.position.set(0, y0 - 0.04, 0.05);
    sill.castShadow = true;
    sill.receiveShadow = true;
    g.add(sill);
  }

  return g;
}

/**
 * Build the tall arched double terrace doors with radial fanlight and heavy brass slide-bar lock.
 */
function buildSealedTerraceDoors({ ironMat, brassMat, glassMat }) {
  const root = new THREE.Group();
  const doorW = 2.40;
  const hw = doorW / 2;
  const springY = 2.44;
  const archR = 0.78;

  // Outer perimeter iron frame
  const stileGeom = new THREE.BoxGeometry(0.065, springY, 0.09);
  const leftFrame = new THREE.Mesh(stileGeom, ironMat);
  leftFrame.position.set(-hw + 0.032, springY / 2, 0);
  leftFrame.castShadow = true;
  root.add(leftFrame);

  const rightFrame = leftFrame.clone();
  rightFrame.position.x = hw - 0.032;
  root.add(rightFrame);

  const transom = new THREE.Mesh(new THREE.BoxGeometry(doorW, 0.075, 0.095), ironMat);
  transom.position.set(0, springY, 0);
  transom.castShadow = true;
  root.add(transom);

  // Arched fanlight outer rim + radial sunburst bars
  const archPts = [];
  for (let i = 0; i <= 24; i++) {
    const t = i / 24;
    const x = -hw + doorW * t;
    const y = springY + archR * (1 - Math.pow(x / hw, 2));
    archPts.push(new THREE.Vector3(x, y, 0));
  }
  const archCurve = new THREE.CatmullRomCurve3(archPts);
  const archRim = new THREE.Mesh(new THREE.TubeGeometry(archCurve, 28, 0.038, 10, false), ironMat);
  archRim.castShadow = true;
  root.add(archRim);

  // Inner concentric semicircle + 7 radial fanlight spokes
  const innerPts = [];
  for (let i = 0; i <= 16; i++) {
    const a = (Math.PI * i) / 16;
    innerPts.push(new THREE.Vector3(Math.cos(a) * 0.42, springY + Math.sin(a) * 0.28, 0));
  }
  const innerRim = new THREE.Mesh(
    new THREE.TubeGeometry(new THREE.CatmullRomCurve3(innerPts), 18, 0.018, 8, false),
    ironMat
  );
  innerRim.castShadow = true;
  root.add(innerRim);

  for (let k = 1; k <= 7; k++) {
    const a = (Math.PI * k) / 8;
    const dx = Math.cos(a);
    const dy = Math.sin(a);
    // Intersect ray from (0, springY) with parabola y = springY + archR*(1 - (x/hw)^2)
    let len = 0.72;
    for (let s = 0.25; s <= 1.3; s += 0.02) {
      const px = dx * s;
      const py = dy * s;
      const cap = archR * (1 - Math.pow(px / hw, 2));
      if (Math.abs(px) >= hw - 0.03 || py >= cap) {
        len = s;
        break;
      }
    }
    const spoke = new THREE.Mesh(new THREE.BoxGeometry(0.02, len, 0.045), ironMat);
    spoke.position.set(dx * (len * 0.5), springY + dy * (len * 0.5), 0);
    spoke.rotation.z = a - Math.PI / 2;
    spoke.castShadow = true;
    root.add(spoke);
  }

  // Fanlight glass
  const fanShape = new THREE.Shape();
  fanShape.moveTo(-hw + 0.03, springY + 0.02);
  fanShape.lineTo(hw - 0.03, springY + 0.02);
  fanShape.quadraticCurveTo(0, springY + archR * 1.98, -hw + 0.03, springY + 0.02);
  const fanGlass = new THREE.Mesh(new THREE.ShapeGeometry(fanShape, 20), glassMat);
  fanGlass.position.z = 0.005;
  root.add(fanGlass);

  // Two hinged door leaves (pivot subtly during rattle)
  const leavesGroup = new THREE.Group();
  root.add(leavesGroup);

  const leafW = hw - 0.075;
  const leafH = springY - 0.05;
  const kickH = 0.56;

  for (const side of [-1, 1]) {
    const leaf = new THREE.Group();
    const cx = side * (leafW / 2 + 0.015);
    leaf.position.set(cx, 0, 0);

    // Outer leaf stiles & rails
    const stL = new THREE.Mesh(new THREE.BoxGeometry(0.055, leafH, 0.068), ironMat);
    stL.position.set(-leafW / 2 + 0.027, leafH / 2 + 0.02, 0);
    stL.castShadow = true;
    leaf.add(stL);

    const stR = stL.clone();
    stR.position.x = leafW / 2 - 0.027;
    leaf.add(stR);

    const topR = new THREE.Mesh(new THREE.BoxGeometry(leafW, 0.055, 0.068), ironMat);
    topR.position.set(0, leafH, 0);
    topR.castShadow = true;
    leaf.add(topR);

    // Solid bottom iron kickplate panel with recessed molding
    const kick = new THREE.Mesh(new THREE.BoxGeometry(leafW - 0.04, kickH, 0.048), ironMat);
    kick.position.set(0, kickH / 2 + 0.02, 0);
    kick.castShadow = true;
    kick.receiveShadow = true;
    leaf.add(kick);

    const kickRail = new THREE.Mesh(new THREE.BoxGeometry(leafW, 0.055, 0.074), ironMat);
    kickRail.position.set(0, kickH + 0.03, 0);
    kickRail.castShadow = true;
    leaf.add(kickRail);

    // 3×5 mullion grid above kickplate
    const glassBot = kickH + 0.055;
    const glassTop = leafH - 0.025;
    const glassH = glassTop - glassBot;
    for (let c = 1; c < 3; c++) {
      const mx = -leafW / 2 + (leafW * c) / 3;
      const bar = new THREE.Mesh(new THREE.BoxGeometry(0.019, glassH, 0.042), ironMat);
      bar.position.set(mx, glassBot + glassH / 2, 0);
      bar.castShadow = true;
      leaf.add(bar);
    }
    for (let r = 1; r < 5; r++) {
      const my = glassBot + (glassH * r) / 5;
      const bar = new THREE.Mesh(new THREE.BoxGeometry(leafW - 0.05, 0.019, 0.042), ironMat);
      bar.position.set(0, my, 0);
      bar.castShadow = true;
      leaf.add(bar);
    }

    const pane = new THREE.Mesh(new THREE.PlaneGeometry(leafW - 0.06, glassH), glassMat);
    pane.position.set(0, glassBot + glassH / 2, 0.004);
    leaf.add(pane);

    leavesGroup.add(leaf);
  }

  // Heavy tarnished brass locking slide-bar + riveted iron brackets
  const lockGroup = new THREE.Group();
  lockGroup.position.set(0, 1.24, 0.068);

  const lockBar = new THREE.Mesh(new THREE.BoxGeometry(0.84, 0.092, 0.046), brassMat);
  lockBar.castShadow = true;
  lockBar.receiveShadow = true;
  lockGroup.add(lockBar);

  // Brass end caps & center vertical clasp plate
  for (const sx of [-0.43, 0.43]) {
    const cap = new THREE.Mesh(new THREE.BoxGeometry(0.055, 0.135, 0.062), brassMat);
    cap.position.x = sx;
    cap.castShadow = true;
    lockGroup.add(cap);
  }
  const centerClasp = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.24, 0.072), brassMat);
  centerClasp.position.set(0.02, -0.01, 0.01);
  centerClasp.castShadow = true;
  lockGroup.add(centerClasp);

  // Heavy iron staple brackets bolted to the door stiles
  for (const sx of [-0.26, 0.26]) {
    const bracket = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.17, 0.08), ironMat);
    bracket.position.set(sx, 0, -0.005);
    bracket.castShadow = true;
    lockGroup.add(bracket);
  }

  // Brass bolt pin, keyhole socket (Chapter 2 counterweight hook) & hanging ring
  const keyRecess = new THREE.Mesh(
    new THREE.BoxGeometry(0.036, 0.054, 0.016),
    new THREE.MeshStandardMaterial({ color: 0x161310, roughness: 0.9, metalness: 0.4 })
  );
  keyRecess.position.set(0.02, -0.02, 0.042);
  lockGroup.add(keyRecess);

  const ring = new THREE.Mesh(new THREE.TorusGeometry(0.042, 0.01, 10, 20), brassMat);
  ring.position.set(0.02, -0.145, 0.028);
  ring.castShadow = true;
  lockGroup.add(ring);

  root.add(lockGroup);

  return { root, leavesGroup, lockGroup };
}

/**
 * Build the vaulted cast-iron arches, pilasters, spandrel rings, and glass skylight roof.
 */
function buildIronVaultAndSkylight({ ironMat, glassMat }) {
  const g = new THREE.Group();
  const halfW = 4.02;
  const wallH = 3.55;
  const peakY = 5.22;
  const bayZs = [-4.22, -0.05, 3.68];

  for (const z of bayZs) {
    const truss = new THREE.Group();
    truss.position.z = z;

    // Left & right fluted iron pilasters with capitals & plinth bases
    for (const side of [-1, 1]) {
      const px = side * halfW;
      const col = new THREE.Mesh(new THREE.BoxGeometry(0.15, wallH, 0.17), ironMat);
      col.position.set(px, wallH / 2, 0);
      col.castShadow = true;
      col.receiveShadow = true;
      truss.add(col);

      const base = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.24, 0.24), ironMat);
      base.position.set(px, 0.12, 0);
      base.receiveShadow = true;
      truss.add(base);

      const cap = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.14, 0.24), ironMat);
      cap.position.set(px, wallH - 0.05, 0);
      cap.castShadow = true;
      truss.add(cap);

      // Decorative pierced Victorian iron spandrel ring in the upper arch corner
      const spRing = new THREE.Mesh(new THREE.TorusGeometry(0.16, 0.024, 8, 18), ironMat);
      spRing.position.set(side * (halfW - 0.28), wallH + 0.14, 0);
      spRing.castShadow = true;
      truss.add(spRing);
    }

    // Lower curved arch rib
    const lowerPts = [];
    const upperPts = [];
    const segs = 28;
    for (let i = 0; i <= segs; i++) {
      const t = i / segs;
      const x = -halfW + halfW * 2 * t;
      const normX = x / halfW;
      const archY = wallH + (peakY - wallH) * (1 - normX * normX);
      lowerPts.push(new THREE.Vector3(x, archY, 0));
      upperPts.push(new THREE.Vector3(x, archY + 0.22 - 0.06 * (1 - normX * normX), 0));
    }

    const lowerRib = new THREE.Mesh(
      new THREE.TubeGeometry(new THREE.CatmullRomCurve3(lowerPts), 32, 0.052, 8, false),
      ironMat
    );
    lowerRib.castShadow = true;
    truss.add(lowerRib);

    const upperRib = new THREE.Mesh(
      new THREE.TubeGeometry(new THREE.CatmullRomCurve3(upperPts), 32, 0.044, 8, false),
      ironMat
    );
    upperRib.castShadow = true;
    truss.add(upperRib);

    // Web struts tying lower and upper iron flanges together
    for (let i = 2; i < segs - 1; i += 3) {
      const a = lowerPts[i];
      const b = upperPts[i];
      const mid = a.clone().add(b).multiplyScalar(0.5);
      const len = a.distanceTo(b);
      const strut = new THREE.Mesh(new THREE.BoxGeometry(0.03, len, 0.04), ironMat);
      strut.position.copy(mid);
      strut.castShadow = true;
      truss.add(strut);
    }

    g.add(truss);
  }

  // Longitudinal skylight purlins & mullions casting crisp roof shadow bands
  const purlinNormXs = [-0.95, -0.72, -0.48, -0.24, 0, 0.24, 0.48, 0.72, 0.95];
  for (const nx of purlinNormXs) {
    const x = nx * halfW;
    const y = wallH + (peakY - wallH) * (1 - nx * nx) + 0.14;
    const isRidge = nx === 0;
    const purlin = new THREE.Mesh(
      new THREE.BoxGeometry(isRidge ? 0.11 : 0.045, isRidge ? 0.11 : 0.055, 9.1),
      ironMat
    );
    purlin.position.set(x, y, 0);
    purlin.castShadow = true;
    g.add(purlin);
  }

  // Intermediate thin glazing bars running across the glass vault
  for (let z = -3.4; z <= 3.6; z += 0.92) {
    if (Math.abs(z - -0.05) < 0.22) continue;
    const pts = [];
    for (let i = 0; i <= 18; i++) {
      const nx = -1 + (2 * i) / 18;
      pts.push(new THREE.Vector3(nx * halfW, wallH + (peakY - wallH) * (1 - nx * nx) + 0.16, z));
    }
    const bar = new THREE.Mesh(
      new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 20, 0.017, 6, false),
      ironMat
    );
    bar.castShadow = true;
    g.add(bar);
  }

  // Curved glass vault skylight shell
  const roofCurve = new THREE.QuadraticBezierCurve3(
    new THREE.Vector3(-halfW - 0.1, wallH + 0.16, 0),
    new THREE.Vector3(0, peakY + (peakY - wallH) * 0.45 + 0.16, 0),
    new THREE.Vector3(halfW + 0.1, wallH + 0.16, 0)
  );
  const roofPts = roofCurve.getPoints(24);
  const roofPositions = [];
  const roofUVs = [];
  const roofIndices = [];
  const z0 = -4.55;
  const z1 = 4.55;
  for (let i = 0; i < roofPts.length; i++) {
    const p = roofPts[i];
    const u = i / (roofPts.length - 1);
    roofPositions.push(p.x, p.y, z0, p.x, p.y, z1);
    roofUVs.push(u, 0, u, 1);
    if (i < roofPts.length - 1) {
      const a = i * 2;
      const b = a + 1;
      const c = a + 2;
      const d = a + 3;
      roofIndices.push(a, b, c, b, d, c);
    }
  }
  const roofGeom = new THREE.BufferGeometry();
  roofGeom.setAttribute('position', new THREE.Float32BufferAttribute(roofPositions, 3));
  roofGeom.setAttribute('uv', new THREE.Float32BufferAttribute(roofUVs, 2));
  roofGeom.setIndex(roofIndices);
  roofGeom.computeVertexNormals();
  const roofGlass = new THREE.Mesh(roofGeom, glassMat);
  g.add(roofGlass);

  return g;
}

/**
 * Build the exterior sunlit stone terrace balustrade, misty terraced valley,
 * distant ruined stone arches, and cypress/olive trees visible through the glass.
 */
function buildExteriorVista(stoneMat, troughStoneMat) {
  const ext = new THREE.Group();

  // Exterior stone terrace slab right beyond the north doors & flanking windows (world-space UVs)
  const terrace = new THREE.Mesh(makeWorldBox(14, 0.35, 5.2, 2.2), troughStoneMat);
  terrace.position.set(0, -0.18, -7.1);
  terrace.receiveShadow = true;
  ext.add(terrace);

  // Carved stone balustrade railing split by a central gateway opening (X in [-1.15, 1.15])
  // leading out onto descending Chapter 2 stone steps!
  const railZ = -9.1;
  for (const side of [-1, 1]) {
    const segLen = 5.25;
    const segCx = side * (1.15 + segLen / 2);
    const topRail = new THREE.Mesh(makeWorldBox(segLen, 0.14, 0.30, 1.4), troughStoneMat);
    topRail.position.set(segCx, 0.96, railZ);
    topRail.castShadow = true;
    topRail.receiveShadow = true;
    ext.add(topRail);

    const botPlinth = new THREE.Mesh(makeWorldBox(segLen, 0.16, 0.34, 1.4), troughStoneMat);
    botPlinth.position.set(segCx, 0.08, railZ);
    ext.add(botPlinth);
  }

  // Batched turned stone balusters (1 single InstancedMesh draw call!)
  const balusterProfile = [
    new THREE.Vector2(0.068, 0.0),
    new THREE.Vector2(0.055, 0.12),
    new THREE.Vector2(0.082, 0.32),
    new THREE.Vector2(0.048, 0.56),
    new THREE.Vector2(0.068, 0.76),
  ];
  const balusterGeom = new THREE.LatheGeometry(balusterProfile, 10);
  const balXs = [];
  for (let x = -6.1; x <= 6.1; x += 0.48) {
    if (Math.abs(x) < 1.38) continue;
    balXs.push(x);
  }
  const balInst = new THREE.InstancedMesh(balusterGeom, troughStoneMat, balXs.length);
  balInst.castShadow = true;
  balInst.receiveShadow = true;
  const dummy = new THREE.Object3D();
  balXs.forEach((bx, idx) => {
    dummy.position.set(bx, 0.16, railZ);
    dummy.rotation.set(0, 0, 0);
    dummy.scale.set(1, 1, 1);
    dummy.updateMatrix();
    balInst.setMatrixAt(idx, dummy.matrix);
  });
  balInst.instanceMatrix.needsUpdate = true;
  ext.add(balInst);

  // Carved stone gate piers framing the Chapter 2 terrace stair opening + corner piers
  for (const px of [-6.4, -1.22, 1.22, 6.4]) {
    const isGate = Math.abs(px) < 2;
    const pierH = isGate ? 1.28 : 1.12;
    const pier = new THREE.Mesh(makeWorldBox(0.44, pierH, 0.44, 1.3), troughStoneMat);
    pier.position.set(px, pierH / 2, railZ);
    pier.castShadow = true;
    pier.receiveShadow = true;
    ext.add(pier);
    const cap = new THREE.Mesh(makeWorldBox(0.54, 0.09, 0.54, 1.3), troughStoneMat);
    cap.position.set(px, pierH + 0.045, railZ);
    ext.add(cap);
  }

  // Descending weathered limestone terrace steps beyond the central balustrade opening (Chapter 2 path!)
  for (let s = 0; s < 5; s++) {
    const step = new THREE.Mesh(makeWorldBox(2.25, 0.22, 0.52, 1.5), troughStoneMat);
    step.position.set(0, -0.14 - s * 0.21, -9.42 - s * 0.48);
    step.receiveShadow = true;
    ext.add(step);
  }
  // Low flanking stepped parapet walls along the descending stair
  for (const side of [-1, 1]) {
    const cheek = new THREE.Mesh(makeWorldBox(0.32, 0.92, 2.5, 1.4), troughStoneMat);
    cheek.position.set(side * 1.24, -0.32, -10.45);
    cheek.rotation.x = 0.34;
    ext.add(cheek);
  }

  // True extruded arched limestone aqueduct ruins in mid-ground (zero flat Boxhenge pillars!)
  const buildArchedAqueductRuin = (cx, cy, cz, rotY) => {
    const r = new THREE.Group();
    r.position.set(cx, cy, cz);
    r.rotation.y = rotY;
    const wallGeom = createArchedWallGeometry(7.2, 5.2, 5.2, 0.72, [
      { x: -1.75, w: 1.9, y0: 0.0, springY: 2.85, archR: 0.95 },
      { x: 1.75, w: 1.9, y0: 0.0, springY: 2.85, archR: 0.95 },
    ]);
    const ruinMesh = new THREE.Mesh(wallGeom, stoneMat);
    ruinMesh.receiveShadow = true;
    r.add(ruinMesh);
    // Weathered broken coping blocks along the top
    const cope = new THREE.Mesh(makeWorldBox(4.4, 0.24, 0.84, 1.5), troughStoneMat);
    cope.position.set(-0.9, 5.3, 0);
    r.add(cope);
    return r;
  };
  ext.add(buildArchedAqueductRuin(-6.2, -2.6, -15.5, 0.32));
  ext.add(buildArchedAqueductRuin(7.4, -2.4, -17.2, -0.36));

  // Subtle warm golden-hour atmospheric glow low on the horizon behind the balustrade
  const glowCanvas = document.createElement('canvas');
  glowCanvas.width = 512;
  glowCanvas.height = 512;
  const ctx = glowCanvas.getContext('2d');
  const grad = ctx.createRadialGradient(290, 210, 12, 270, 230, 260);
  grad.addColorStop(0, 'rgba(255, 236, 188, 0.44)');
  grad.addColorStop(0.4, 'rgba(255, 206, 136, 0.18)');
  grad.addColorStop(1, 'rgba(255, 206, 136, 0.0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 512, 512);
  const glowTex = new THREE.CanvasTexture(glowCanvas);
  glowTex.colorSpace = THREE.SRGBColorSpace;
  const hazePlane = new THREE.Mesh(
    new THREE.PlaneGeometry(46, 18),
    new THREE.MeshBasicMaterial({
      map: glowTex,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      opacity: 0.42,
    })
  );
  hazePlane.position.set(3.8, 4.6, -24);
  ext.add(hazePlane);

  return ext;
}

/**
 * Create soft volumetric golden-hour sunbeam shafts slanting from the windows & skylight.
 */
function buildSunbeams() {
  const group = new THREE.Group();
  const beamMat = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    blending: THREE.AdditiveBlending,
    uniforms: {
      uTime: { value: 0 },
      uColor: { value: new THREE.Color(0xffdca0) },
      uOpacity: { value: 0.068 },
    },
    vertexShader: `
      varying vec2 vUv;
      varying vec3 vNormalView;
      varying vec3 vViewPos;
      void main() {
        vUv = uv;
        vec4 mvPosition = modelViewMatrix * vec4(position, 1.0);
        vViewPos = -mvPosition.xyz;
        vNormalView = normalize(normalMatrix * normal);
        gl_Position = projectionMatrix * mvPosition;
      }
    `,
    fragmentShader: `
      uniform float uTime;
      uniform vec3 uColor;
      uniform float uOpacity;
      varying vec2 vUv;
      varying vec3 vNormalView;
      varying vec3 vViewPos;
      void main() {
        float edge = pow(abs(dot(normalize(vNormalView), normalize(vViewPos))), 1.35);
        float verticalFade = smoothstep(0.0, 0.24, vUv.y) * smoothstep(1.0, 0.22, vUv.y);
        float shimmer = 0.88 + 0.12 * sin(vUv.x * 12.0 + uTime * 0.22 + vUv.y * 4.0);
        float alpha = edge * verticalFade * shimmer * uOpacity;
        gl_FragColor = vec4(uColor, alpha);
      }
    `,
  });

  const configs = [
    // From north-east arched window slanting onto floor & center
    { pos: [1.75, 2.1, -2.65], rot: [0.46, 0.08, 0.44], rTop: 0.65, rBot: 1.55, h: 4.8 },
    // From center arched terrace doors fanlight
    { pos: [-0.35, 1.95, -2.45], rot: [0.50, 0.04, 0.40], rTop: 0.95, rBot: 2.05, h: 5.0 },
    // From east tall window onto cartographer's desk & oak planks
    { pos: [1.85, 2.25, 0.35], rot: [0.18, 0.0, 0.62], rTop: 0.72, rBot: 1.75, h: 5.2 },
    // From overhead skylight vault
    { pos: [0.1, 3.15, -0.35], rot: [0.22, 0.0, 0.42], rTop: 1.25, rBot: 2.35, h: 5.4 },
  ];

  for (const c of configs) {
    const geom = new THREE.CylinderGeometry(c.rTop, c.rBot, c.h, 18, 1, true);
    const mesh = new THREE.Mesh(geom, beamMat);
    mesh.position.set(...c.pos);
    mesh.rotation.set(...c.rot);
    group.add(mesh);
  }

  return { group, material: beamMat };
}

/**
 * Create slow-drifting sunlit golden dust motes floating inside the conservatory.
 */
function buildDustMotes(count = 260) {
  const positions = new Float32Array(count * 3);
  const seeds = new Float32Array(count * 3);
  for (let i = 0; i < count; i++) {
    positions[i * 3 + 0] = (Math.random() - 0.5) * 7.4;
    positions[i * 3 + 1] = 0.45 + Math.random() * 4.1;
    positions[i * 3 + 2] = (Math.random() - 0.5) * 7.8;
    seeds[i * 3 + 0] = Math.random() * Math.PI * 2;
    seeds[i * 3 + 1] = 0.35 + Math.random() * 0.75;
    seeds[i * 3 + 2] = 0.6 + Math.random() * 1.4;
  }

  const geom = new THREE.BufferGeometry();
  geom.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  geom.setAttribute('aSeed', new THREE.BufferAttribute(seeds, 3));

  const mat = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    uniforms: {
      uTime: { value: 0 },
      uPixelRatio: { value: Math.min(window.devicePixelRatio || 1, 2) },
    },
    vertexShader: `
      attribute vec3 aSeed;
      uniform float uTime;
      uniform float uPixelRatio;
      varying float vAlpha;
      void main() {
        vec3 p = position;
        float t = uTime * 0.25 * aSeed.y + aSeed.x;
        p.x += sin(t * 0.9) * 0.16;
        p.y += mod(uTime * 0.035 * aSeed.y + aSeed.x, 3.8) - 1.9;
        p.y = clamp(p.y, 0.35, 4.65);
        p.z += cos(t * 0.75) * 0.14;
        vec4 mvPosition = modelViewMatrix * vec4(p, 1.0);
        gl_Position = projectionMatrix * mvPosition;
        gl_PointSize = (18.0 * aSeed.z * uPixelRatio) / max(1.0, -mvPosition.z);
        // Brighter in sunlit diagonal core
        float sunZone = smoothstep(3.8, -1.5, p.z) * smoothstep(-3.8, 2.2, p.x);
        float twinkle = 0.55 + 0.45 * sin(uTime * 1.1 * aSeed.y + aSeed.x * 3.0);
        vAlpha = (0.16 + 0.42 * sunZone) * twinkle;
      }
    `,
    fragmentShader: `
      varying float vAlpha;
      void main() {
        float d = length(gl_PointCoord - vec2(0.5));
        float soft = smoothstep(0.5, 0.08, d);
        gl_FragColor = vec4(1.0, 0.91, 0.72, soft * vAlpha);
      }
    `,
  });

  const points = new THREE.Points(geom, mat);
  return { points, material: mat };
}

/**
 * Main Conservatory builder exported by js/room.js.
 */
export function buildConservatory(scene, textures) {
  const roomGroup = new THREE.Group();
  roomGroup.name = 'SolsticeConservatory';
  scene.add(roomGroup);

  // --- PBR Materials ---
  const stoneTex = cloneTexSet(textures.stone_wall, 1, 1);
  const stoneMat = new THREE.MeshStandardMaterial({
    color: 0xf4ece0,
    map: stoneTex.map,
    normalMap: stoneTex.normalMap,
    normalScale: new THREE.Vector2(1.12, 1.12),
    aoMap: stoneTex.armMap,
    aoMapIntensity: 0.72,
    roughnessMap: stoneTex.armMap,
    roughness: 0.92,
    metalness: 0.02,
  });

  const troughStoneTex = cloneTexSet(textures.trough_stone, 1, 1);
  const troughStoneMat = new THREE.MeshStandardMaterial({
    color: 0xd8d0c0,
    map: troughStoneTex.map,
    normalMap: troughStoneTex.normalMap,
    normalScale: new THREE.Vector2(0.85, 0.85),
    aoMap: troughStoneTex.armMap,
    aoMapIntensity: 0.65,
    roughnessMap: troughStoneTex.armMap,
    roughness: 0.88,
    metalness: 0.02,
  });

  const oakTex = cloneTexSet(textures.oak_planks, 2.3, 4.1);
  const oakFloorMat = new THREE.MeshStandardMaterial({
    color: 0xcca886,
    map: oakTex.map,
    normalMap: oakTex.normalMap,
    normalScale: new THREE.Vector2(1.1, 1.1),
    aoMap: oakTex.armMap,
    aoMapIntensity: 0.85,
    roughnessMap: oakTex.armMap,
    roughness: 0.74,
    metalness: 0.04,
  });

  const terraTex = cloneTexSet(textures.terracotta, 2.3, 6.4);
  const terraFloorMat = new THREE.MeshStandardMaterial({
    color: 0xf7e6da,
    map: terraTex.map,
    normalMap: terraTex.normalMap,
    normalScale: new THREE.Vector2(1.15, 1.15),
    aoMap: terraTex.armMap,
    aoMapIntensity: 0.74,
    roughnessMap: terraTex.armMap,
    roughness: 0.78,
    metalness: 0.03,
  });

  const ironTex = cloneTexSet(textures.cast_iron, 1.5, 1.5);
  const ironMat = new THREE.MeshStandardMaterial({
    color: 0x262b2e,
    map: ironTex.map,
    normalMap: ironTex.normalMap,
    normalScale: new THREE.Vector2(0.65, 0.65),
    roughnessMap: ironTex.armMap,
    roughness: 0.46,
    metalness: 0.84,
  });

  const brassMat = new THREE.MeshStandardMaterial({
    color: 0xc2994c,
    normalMap: ironTex.normalMap,
    normalScale: new THREE.Vector2(0.28, 0.28),
    roughness: 0.30,
    metalness: 0.92,
  });

  const glassMat = new THREE.MeshPhysicalMaterial({
    color: 0xfff8ec,
    transparent: true,
    opacity: 0.20,
    roughness: 0.12,
    metalness: 0.05,
    reflectivity: 0.85,
    clearcoat: 0.9,
    clearcoatRoughness: 0.10,
    side: THREE.DoubleSide,
    depthWrite: false,
  });

  // --- Split Floor: Oak Planks (left/center) + Damp Glossy Terracotta Tiles (right) ---
  const oakGeom = ensureUV2(new THREE.PlaneGeometry(5.35, 9.2));
  const oakFloor = new THREE.Mesh(oakGeom, oakFloorMat);
  oakFloor.rotation.x = -Math.PI / 2;
  oakFloor.position.set(-1.625, 0, 0);
  oakFloor.receiveShadow = true;
  roomGroup.add(oakFloor);

  const terraGeom = ensureUV2(new THREE.PlaneGeometry(3.25, 9.2));
  const terraFloor = new THREE.Mesh(terraGeom, terraFloorMat);
  terraFloor.rotation.x = -Math.PI / 2;
  terraFloor.position.set(2.675, 0.001, 0);
  terraFloor.receiveShadow = true;
  roomGroup.add(terraFloor);

  // Subtle weathered iron-and-brass floor seam strip at X = 1.05
  const seamStrip = new THREE.Mesh(new THREE.BoxGeometry(0.055, 0.008, 9.0), ironMat);
  seamStrip.position.set(1.05, 0.003, 0);
  seamStrip.receiveShadow = true;
  roomGroup.add(seamStrip);

  // Glossy damp water-splash sheen on the terracotta tiles beside the stone trough
  const splashSheen = new THREE.Mesh(
    new THREE.CircleGeometry(1.15, 28),
    new THREE.MeshPhysicalMaterial({
      color: 0x704230,
      transparent: true,
      opacity: 0.22,
      roughness: 0.08,
      metalness: 0.08,
      clearcoat: 1.0,
      clearcoatRoughness: 0.05,
      depthWrite: false,
    })
  );
  splashSheen.rotation.x = -Math.PI / 2;
  splashSheen.position.set(2.18, 0.004, 0.88);
  splashSheen.receiveShadow = true;
  roomGroup.add(splashSheen);

  // --- Architectural Limestone Walls with Real Deep Arched Reveals ---
  const wallDepth = 0.38;

  // North Wall (Z = -4.5) — Center sealed arched terrace doors + 2 flanking tall arched windows
  const northWallGeom = createArchedWallGeometry(8.8, 3.65, 5.35, wallDepth, [
    { x: 0, w: 2.40, y0: 0, springY: 2.44, archR: 0.78 },
    { x: -2.88, w: 1.38, y0: 0.72, springY: 2.66, archR: 0.44 },
    { x: 2.88, w: 1.38, y0: 0.72, springY: 2.66, archR: 0.44 },
  ]);
  const northWall = new THREE.Mesh(northWallGeom, stoneMat);
  northWall.position.set(0, 0, -4.5);
  northWall.castShadow = true;
  northWall.receiveShadow = true;
  roomGroup.add(northWall);

  // North flanking arched windows
  for (const wx of [-2.88, 2.88]) {
    const win = buildArchedWindow({
      w: 1.38, y0: 0.72, springY: 2.66, archR: 0.44,
      ironMat, glassMat, stoneMat: troughStoneMat, cols: 3, rows: 5,
    });
    win.position.set(wx, 0, -4.5);
    roomGroup.add(win);
  }

  // Center Sealed Terrace Doors (The Future Exit!)
  const terraceDoors = buildSealedTerraceDoors({ ironMat, brassMat, glassMat });
  terraceDoors.root.position.set(0, 0, -4.46);
  roomGroup.add(terraceDoors.root);

  // Stone threshold step under the sealed terrace doors (world-space UVs)
  const threshold = new THREE.Mesh(makeWorldBox(2.65, 0.055, 0.56, 1.4), troughStoneMat);
  threshold.position.set(0, 0.025, -4.45);
  threshold.receiveShadow = true;
  roomGroup.add(threshold);

  // West Wall (X = -4.2) — 2 tall arched windows
  const westWallGeom = createArchedWallGeometry(9.2, 3.65, 3.65, wallDepth, [
    { x: -1.70, w: 1.72, y0: 0.72, springY: 2.74, archR: 0.52 },
    { x: 1.85, w: 1.72, y0: 0.72, springY: 2.74, archR: 0.52 },
  ]);
  const westWall = new THREE.Mesh(westWallGeom, stoneMat);
  westWall.rotation.y = Math.PI / 2;
  westWall.position.set(-4.2, 0, 0);
  westWall.castShadow = true;
  westWall.receiveShadow = true;
  roomGroup.add(westWall);

  for (const wz of [-1.70, 1.85]) {
    const win = buildArchedWindow({
      w: 1.72, y0: 0.72, springY: 2.74, archR: 0.52,
      ironMat, glassMat, stoneMat: troughStoneMat, cols: 4, rows: 5,
    });
    win.rotation.y = Math.PI / 2;
    win.position.set(-4.2, 0, -wz);
    roomGroup.add(win);
  }

  // East Wall (X = +4.2) — 2 tall arched windows
  const eastWallGeom = createArchedWallGeometry(9.2, 3.65, 3.65, wallDepth, [
    { x: -1.85, w: 1.72, y0: 0.72, springY: 2.74, archR: 0.52 },
    { x: 1.70, w: 1.72, y0: 0.72, springY: 2.74, archR: 0.52 },
  ]);
  const eastWall = new THREE.Mesh(eastWallGeom, stoneMat);
  eastWall.rotation.y = -Math.PI / 2;
  eastWall.position.set(4.2, 0, 0);
  eastWall.castShadow = true;
  eastWall.receiveShadow = true;
  roomGroup.add(eastWall);

  for (const wz of [-1.85, 1.70]) {
    const win = buildArchedWindow({
      w: 1.72, y0: 0.72, springY: 2.74, archR: 0.52,
      ironMat, glassMat, stoneMat: troughStoneMat, cols: 4, rows: 5,
    });
    win.rotation.y = -Math.PI / 2;
    win.position.set(4.2, 0, wz);
    roomGroup.add(win);
  }

  // South Back Wall (Z = +4.5) — Solid warm limestone gable + recessed architectural alcove + 2 warm brass/iron wall sconces
  const southWallGeom = createArchedWallGeometry(8.8, 3.65, 5.35, wallDepth, []);
  const southWall = new THREE.Mesh(southWallGeom, stoneMat);
  southWall.position.set(0, 0, 4.5);
  southWall.castShadow = true;
  southWall.receiveShadow = true;
  roomGroup.add(southWall);

  // Grounded carved-stone alcove niche on south back wall (arched stone recess matching arch curve + pilasters + shelf!)
  const alcoveShape = new THREE.Shape();
  alcoveShape.moveTo(-1.12, 0.12);
  alcoveShape.lineTo(1.12, 0.12);
  alcoveShape.lineTo(1.12, 2.34);
  alcoveShape.absarc(0, 2.34, 1.12, 0, Math.PI, false);
  alcoveShape.closePath();
  const alcoveGeom = new THREE.ShapeGeometry(alcoveShape, 24);
  const aPos = alcoveGeom.attributes.position;
  const aUv = alcoveGeom.attributes.uv;
  for (let i = 0; i < aPos.count; i++) {
    aUv.setXY(i, aPos.getX(i) / 2.2, aPos.getY(i) / 2.2);
  }
  aUv.needsUpdate = true;
  ensureUV2(alcoveGeom);
  const alcoveBackMat = stoneMat.clone();
  alcoveBackMat.color = new THREE.Color(0x8e7e69);
  const southAlcoveBack = new THREE.Mesh(alcoveGeom, alcoveBackMat);
  southAlcoveBack.position.set(0, 0, 4.29);
  southAlcoveBack.rotation.y = Math.PI;
  southAlcoveBack.receiveShadow = true;
  roomGroup.add(southAlcoveBack);

  for (const px of [-1.15, 1.15]) {
    const pil = new THREE.Mesh(makeWorldBox(0.26, 2.32, 0.28, 1.3), troughStoneMat);
    pil.position.set(px, 1.16, 4.22);
    pil.castShadow = true;
    pil.receiveShadow = true;
    roomGroup.add(pil);
    const cap = new THREE.Mesh(makeWorldBox(0.34, 0.12, 0.34, 1.3), troughStoneMat);
    cap.position.set(px, 2.32, 4.22);
    roomGroup.add(cap);
  }

  const southShelf = new THREE.Mesh(makeWorldBox(2.55, 0.13, 0.38, 1.3), troughStoneMat);
  southShelf.position.set(0, 1.12, 4.16);
  southShelf.castShadow = true;
  southShelf.receiveShadow = true;
  roomGroup.add(southShelf);

  const southBackArch = new THREE.Mesh(new THREE.TorusGeometry(1.15, 0.095, 10, 24, Math.PI), troughStoneMat);
  southBackArch.position.set(0, 2.34, 4.22);
  roomGroup.add(southBackArch);

  // Warm iron-and-amber wall sconces flanking the south wall
  const sconceGlowMat = new THREE.MeshStandardMaterial({
    color: 0xffd28c,
    emissive: 0xffa84a,
    emissiveIntensity: 2.4,
    roughness: 0.25,
  });
  for (const sx of [-2.25, 2.25]) {
    const sconce = new THREE.Group();
    sconce.position.set(sx, 2.18, 4.24);
    const plate = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.30, 0.05), ironMat);
    sconce.add(plate);
    const arm = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.04, 0.22), ironMat);
    arm.position.set(0, -0.02, -0.11);
    sconce.add(arm);
    const glass = new THREE.Mesh(new THREE.CylinderGeometry(0.065, 0.05, 0.18, 12), sconceGlowMat);
    glass.position.set(0, 0.08, -0.20);
    sconce.add(glass);
    const cap = new THREE.Mesh(new THREE.ConeGeometry(0.095, 0.08, 12), ironMat);
    cap.position.set(0, 0.20, -0.20);
    sconce.add(cap);
    roomGroup.add(sconce);
  }
  const southWarmBounce = new THREE.PointLight(0xffb56b, 1.35, 6.5, 1.8);
  southWarmBounce.position.set(0, 2.35, 3.6);
  roomGroup.add(southWarmBounce);

  // Low limestone skirting plinth wrapping all four interior walls (world-space UVs!)
  const plinthData = [
    { pos: [-2.75, 0.11, -4.26], size: [3.1, 0.22, 0.12] },
    { pos: [2.75, 0.11, -4.26], size: [3.1, 0.22, 0.12] },
    { pos: [0, 0.11, 4.26], size: [8.4, 0.22, 0.12] },
    { pos: [-3.96, 0.11, 0], size: [0.12, 0.22, 8.6] },
    { pos: [3.96, 0.11, 0], size: [0.12, 0.22, 8.6] },
  ];
  for (const p of plinthData) {
    const m = new THREE.Mesh(makeWorldBox(p.size[0], p.size[1], p.size[2], 1.35), troughStoneMat);
    m.position.set(...p.pos);
    m.receiveShadow = true;
    roomGroup.add(m);
  }

  // --- Vaulted Iron Frame & Glass Skylight ---
  const vault = buildIronVaultAndSkylight({ ironMat, glassMat });
  roomGroup.add(vault);

  // Batch static wrought-iron trusses, purlins, window mullions & door outer frames into 1 draw call!
  // (Keep terraceDoors.leavesGroup unbatched so the door leaves still rattle cleanly on interact!)
  roomGroup.remove(terraceDoors.leavesGroup);
  batchGroupByMaterial(roomGroup, ironMat, { castShadow: true, receiveShadow: true });
  terraceDoors.root.add(terraceDoors.leavesGroup);
  batchGroupByMaterial(terraceDoors.leavesGroup, ironMat, { castShadow: true, receiveShadow: true });

  // --- Exterior Sunlit Ruined Valley Vista ---
  const exterior = buildExteriorVista(stoneMat, troughStoneMat);
  roomGroup.add(exterior);

  // --- Golden-Hour Sunlight & Atmospheric Rig ---
  // Key directional sun streaming diagonally from high right-north through the arched windows & skylight
  const sunLight = new THREE.DirectionalLight(0xffd48e, 5.15);
  sunLight.position.set(9.5, 11.2, -11.5);
  sunLight.target.position.set(-0.9, 0.4, 0.6);
  sunLight.castShadow = true;
  sunLight.shadow.mapSize.set(2048, 2048);
  sunLight.shadow.camera.near = 3.0;
  sunLight.shadow.camera.far = 30.0;
  sunLight.shadow.camera.left = -7.2;
  sunLight.shadow.camera.right = 7.2;
  sunLight.shadow.camera.top = 7.2;
  sunLight.shadow.camera.bottom = -7.2;
  sunLight.shadow.bias = -0.00045;
  sunLight.shadow.normalBias = 0.022;
  roomGroup.add(sunLight);
  roomGroup.add(sunLight.target);

  // Cool sky-blue vs warm oak/stone indirect bounce hemisphere (balanced for richer shadow drama)
  const hemiLight = new THREE.HemisphereLight(0xb2cce8, 0x6b4e35, 0.46);
  roomGroup.add(hemiLight);

  // Gentle warm sunlight bounce from the sunlit floor upward onto the stone walls & underside of desk
  const floorBounce = new THREE.PointLight(0xffc780, 1.95, 10.5, 1.5);
  floorBounce.position.set(-0.2, 1.15, -0.8);
  roomGroup.add(floorBounce);

  // Soft golden-hour interior bounce illuminating the backlit north limestone arch & climbing ivy
  const northBounce = new THREE.PointLight(0xf3d09c, 2.15, 9.5, 1.6);
  northBounce.position.set(0.0, 2.55, -2.55);
  roomGroup.add(northBounce);

  // Volumetric golden sunbeams & drifting sunlit dust motes
  const sunbeams = buildSunbeams();
  roomGroup.add(sunbeams.group);

  const dust = buildDustMotes(260);
  roomGroup.add(dust.points);

  // --- Door Rattle Animation State ---
  let rattleTimer = 0;
  function triggerDoorRattle() {
    rattleTimer = 0.65;
  }

  // --- Colliders (room perimeter walls are enforced in player movement, plus door/sill buffers) ---
  const colliders = [];

  // --- Room-Level Interactable: The Sealed Future Exit ---
  const interactables = [
    {
      id: 'terrace-doors',
      label: 'Test the Brass Lock-Bar',
      title: 'The Terrace Threshold',
      detail:
        'Heavy wrought-iron doors bolted fast by a tarnished brass slide-bar. Through the sunlit glass, a stone balustrade overlooks terraced hills and ruined aqueduct arches—sealed from the outside for now, waiting for the counterweight key.',
      pos: new THREE.Vector3(0, 1.25, -4.1),
      radius: 1.85,
      audioKind: 'door',
      onInteract() {
        triggerDoorRattle();
      },
    },
  ];

  function floorSurfaceAt(x, z) {
    // Under the woven wool rug on the left
    if (x >= -3.85 && x <= -1.35 && z >= -1.25 && z <= 2.35) {
      return 'rug';
    }
    return x >= 1.05 ? 'terracotta' : 'oak';
  }

  function update(dt, t) {
    sunbeams.material.uniforms.uTime.value = t;
    dust.material.uniforms.uTime.value = t;

    // Gentle living pulse on south sconces
    southWarmBounce.intensity = 1.32 + Math.sin(t * 4.3) * 0.06 + Math.sin(t * 7.1) * 0.03;

    // Damped metallic rattle on the sealed brass bar & doors when tested
    if (rattleTimer > 0) {
      rattleTimer = Math.max(0, rattleTimer - dt);
      const decay = rattleTimer / 0.65;
      const shake = Math.sin(rattleTimer * 52.0) * decay;
      terraceDoors.lockGroup.position.x = shake * 0.018;
      terraceDoors.lockGroup.rotation.z = shake * 0.035;
      terraceDoors.leavesGroup.position.z = Math.abs(shake) * 0.016;
    } else {
      terraceDoors.lockGroup.position.x = 0;
      terraceDoors.lockGroup.rotation.z = 0;
      terraceDoors.leavesGroup.position.z = 0;
    }
  }

  return {
    colliders,
    interactables,
    update,
    triggerDoorRattle,
    floorSurfaceAt,
    sunLight,
  };
}
