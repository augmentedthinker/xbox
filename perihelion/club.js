// PERIHELION • 10 — Music-Synced Nightclub Lighting (Helium / Atrium)
// Exports createClub(scene) -> (frame, t, on) => void matching music.js field callback.
// Mounts physical moving-head spotlight fixtures onto real structural anchors in all 6 sectors:
//   0 Glasshouse · 1 Undertow · 2 The Foundry · 3 Verdant · 4 Cryovault · 5 Zenith
// Sweeping volumetric cones, soft Gaussian floor pools, and subtle peak laser fans keep center
// combat sightlines crisp and complement Build 09's baked-in architectural meters.

export function createClub(scene) {
  const B = globalThis.BABYLON
  if (!B || !scene) return () => {}

  const clamp = (v, a, b) => (v < a ? a : v > b ? b : v)
  const unit = v => clamp(v, 0, 1)

  // --- Shared procedural soft-spot texture for additive floor pools (solid #000 base!) ---
  const poolTex = new B.DynamicTexture('peri_club_pool_tex', 128, scene, false)
  const pCtx = poolTex.getContext()
  pCtx.fillStyle = '#000'
  pCtx.fillRect(0, 0, 128, 128)
  const pg = pCtx.createRadialGradient(64, 64, 0, 64, 64, 62)
  pg.addColorStop(0.00, 'rgba(255,255,255,1.0)')
  pg.addColorStop(0.24, 'rgba(255,255,255,0.62)')
  pg.addColorStop(0.56, 'rgba(255,255,255,0.22)')
  pg.addColorStop(0.76, 'rgba(255,255,255,0.08)')
  pg.addColorStop(0.84, 'rgba(255,255,255,0.18)') // crisp subtle disco halo ring
  pg.addColorStop(1.00, 'rgba(0,0,0,0)')
  pCtx.fillStyle = pg
  pCtx.fillRect(0, 0, 128, 128)
  poolTex.update()

  // --- Shared vertical-fade volumetric cone texture (solid #000 base -> zero grey rim!) ---
  const beamTex = new B.DynamicTexture('peri_club_beam_tex', { width: 64, height: 128 }, scene, false)
  const bCtx = beamTex.getContext()
  bCtx.fillStyle = '#000'
  bCtx.fillRect(0, 0, 64, 128)
  const bg = bCtx.createLinearGradient(0, 0, 0, 128)
  bg.addColorStop(0.00, 'rgba(0,0,0,1.0)')
  bg.addColorStop(0.18, 'rgba(255,255,255,0.12)')
  bg.addColorStop(0.52, 'rgba(255,255,255,0.38)')
  bg.addColorStop(0.86, 'rgba(255,255,255,0.78)')
  bg.addColorStop(1.00, 'rgba(255,255,255,1.0)')
  bCtx.fillStyle = bg
  bCtx.fillRect(0, 0, 64, 128)
  beamTex.update()

  // --- Shared opaque fixture housing materials ---
  const matClamp = new B.StandardMaterial('peri_club_clamp_mat', scene)
  matClamp.diffuseColor = B.Color3.FromHexString('#1e2633')
  matClamp.specularColor = B.Color3.FromHexString('#586a80')
  matClamp.specularPower = 52
  matClamp.backFaceCulling = true

  const matHead = new B.StandardMaterial('peri_club_head_mat', scene)
  matHead.diffuseColor = B.Color3.FromHexString('#11161f')
  matHead.specularColor = B.Color3.FromHexString('#6b7e96')
  matHead.specularPower = 64
  matHead.backFaceCulling = true

  // Shared lamp-head template (local +Z faces lens forward)
  function buildHeadTemplate() {
    const parts = []
    const can = B.MeshBuilder.CreateCylinder('can', { diameterTop: 0.24, diameterBottom: 0.30, height: 0.42, tessellation: 10 }, scene)
    can.rotation.x = Math.PI * 0.5
    parts.push(can)
    const shroud = B.MeshBuilder.CreateCylinder('shroud', { diameterTop: 0.33, diameterBottom: 0.29, height: 0.14, tessellation: 10 }, scene)
    shroud.rotation.x = Math.PI * 0.5
    shroud.position.z = 0.24
    parts.push(shroud)
    const yokeL = B.MeshBuilder.CreateBox('yl', { width: 0.055, height: 0.09, depth: 0.28 }, scene)
    yokeL.position.set(-0.18, 0.02, -0.06)
    parts.push(yokeL)
    const yokeR = B.MeshBuilder.CreateBox('yr', { width: 0.055, height: 0.09, depth: 0.28 }, scene)
    yokeR.position.set(0.18, 0.02, -0.06)
    parts.push(yokeR)
    for (const p of parts) p.computeWorldMatrix(true)
    const merged = B.Mesh.MergeMeshes(parts, true, true, undefined, false, false)
    merged.name = 'peri_club_head_tpl'
    merged.material = matHead
    merged.isPickable = false
    merged.checkCollisions = false
    merged.setEnabled(false)
    return merged
  }
  const tplHead = buildHeadTemplate()

  // Unit volumetric cone template: apex at z = 0 (lens), opens to unit radius at z = 1 (floor)
  function buildBeamTemplate() {
    const c = B.MeshBuilder.CreateCylinder(
      'peri_club_beam_tpl',
      { diameterTop: 0.16, diameterBottom: 2.0, height: 1.0, tessellation: 12, cap: B.Mesh.NO_CAP },
      scene
    )
    // Shift so top (narrow lens end) sits at y = 0, bottom (wide floor end) sits at y = -1, then rotate to +Z
    c.position.y = -0.5
    c.bakeCurrentTransformIntoVertices()
    c.rotation.x = -Math.PI * 0.5
    c.bakeCurrentTransformIntoVertices()
    c.isPickable = false
    c.checkCollisions = false
    c.setEnabled(false)
    return c
  }
  const tplBeam = buildBeamTemplate()

  // Unit soft pool template lying flat on XZ floor (circular disc = zero square corners ever!)
  const tplPool = B.MeshBuilder.CreateDisc('peri_club_pool_tpl', { radius: 1.0, tessellation: 28 }, scene)
  tplPool.rotation.x = Math.PI * 0.5
  tplPool.bakeCurrentTransformIntoVertices()
  tplPool.isPickable = false
  tplPool.checkCollisions = false
  tplPool.setEnabled(false)

  // Thin additive laser accent ray template: starts at z = 0, stretches to z = 1
  const tplLaser = B.MeshBuilder.CreateBox('peri_club_laser_tpl', { width: 0.026, height: 0.026, depth: 1.0 }, scene)
  tplLaser.position.z = 0.5
  tplLaser.bakeCurrentTransformIntoVertices()
  tplLaser.isPickable = false
  tplLaser.checkCollisions = false
  tplLaser.setEnabled(false)

  // --- Per-sector fixture anchors (matched to real details.js & rooms.js geometry) ---
  function spireAnchors() {
    const list = []
    for (const j of [2, 6, 10, 14, 18, 22]) {
      const a = j * Math.PI / 12
      const x = 18 * Math.sin(a)
      const z = 18 * Math.cos(a)
      if (Math.abs(x) < 3) continue
      const side = x < 0 ? -1 : 1
      list.push({
        x: x - Math.sin(a) * 0.72,
        y: 7.45,
        z: z - Math.cos(a) * 0.72,
        side,
        baseX: side * 6.0,
        baseZ: clamp(z * 0.55, -8.5, 8.5),
        mount: 'spire',
        band: (list.length * 5) % 28 + 2,
      })
    }
    return list
  }

  const SECTOR_SPECS = [
    // 0 · Glasshouse — clamped under y=7.72 cross-trusses at x=±10.2, z=-5, 0, 5
    {
      name: 'glasshouse',
      palette: [[0.56, 0.24, 1.00], [0.16, 0.86, 1.00], [1.00, 0.28, 0.72]],
      poolAlpha: 0.34,
      beamAlpha: 0.145,
      laserAlpha: 0.24,
      anchors: [-5, 0, 5].flatMap((z, zi) => [-1, 1].map(side => ({
        x: side * 10.2, y: 7.52, z, side,
        baseX: side * 6.2, baseZ: z + (zi - 1) * 1.1,
        mount: 'truss', band: 3 + zi * 9 + (side > 0 ? 3 : 0),
      }))),
    },
    // 1 · Undertow — bolted onto z=-5.6, 0, 5.6 vaulted steel arch girders
    {
      name: 'undertow',
      palette: [[0.10, 0.96, 0.88], [0.14, 0.54, 1.00], [0.44, 0.26, 1.00]],
      poolAlpha: 0.32,
      beamAlpha: 0.14,
      laserAlpha: 0.20,
      anchors: [-5.6, 0, 5.6].flatMap((z, zi) => [-1, 1].map(side => ({
        x: side * 8.2, y: 10.48, z, side,
        baseX: side * 6.1, baseZ: z * 0.85,
        mount: 'arch', band: 2 + zi * 8 + (side > 0 ? 4 : 0),
      }))),
    },
    // 2 · The Foundry — mounted high on outer ceiling girders (clears y=8.55 crane & ±6 turbines!)
    {
      name: 'foundry',
      palette: [[1.00, 0.24, 0.10], [1.00, 0.56, 0.14], [0.88, 0.14, 0.52]],
      poolAlpha: 0.26,
      beamAlpha: 0.115,
      laserAlpha: 0.18,
      anchors: [-10, 0, 10].flatMap((z, zi) => [-1, 1].map(side => ({
        x: side * 10.8, y: 9.28, z, side,
        baseX: side * 5.8, baseZ: z * 0.72,
        mount: 'girder', band: 2 + zi * 9 + (side > 0 ? 3 : 0),
      }))),
    },
    // 3 · Verdant — clamped onto x=±7.8, y=10.7 longitudinal greenhouse irrigation pipes
    {
      name: 'verdant',
      palette: [[0.22, 1.00, 0.52], [0.86, 1.00, 0.36], [0.18, 0.90, 0.84]],
      poolAlpha: 0.30,
      beamAlpha: 0.135,
      laserAlpha: 0.20,
      anchors: [-5.6, 0, 5.6].flatMap((z, zi) => [-1, 1].map(side => ({
        x: side * 7.8, y: 10.42, z, side,
        baseX: side * 5.6, baseZ: z * 0.82,
        mount: 'pipe', band: 3 + zi * 9 + (side > 0 ? 2 : 0),
      }))),
    },
    // 4 · Cryovault — bolted onto y=10.6 titanium ceiling ribs (clears y=9.5 cryo coils!)
    {
      name: 'cryovault',
      palette: [[0.18, 0.86, 1.00], [0.36, 0.38, 1.00], [0.76, 0.26, 1.00]],
      poolAlpha: 0.32,
      beamAlpha: 0.14,
      laserAlpha: 0.22,
      anchors: [-8, 0, 8].flatMap((z, zi) => [-1, 1].map(side => ({
        x: side * 9.4, y: 10.24, z, side,
        baseX: side * 6.0, baseZ: z * 0.80,
        mount: 'rib', band: 2 + zi * 9 + (side > 0 ? 4 : 0),
      }))),
    },
    // 5 · Zenith — clamped onto outer orbital spires at radius 18 (zero floating fixtures!)
    {
      name: 'zenith',
      palette: [[0.62, 0.32, 1.00], [1.00, 0.78, 0.36], [0.22, 0.84, 1.00]],
      poolAlpha: 0.34,
      beamAlpha: 0.14,
      laserAlpha: 0.24,
      anchors: spireAnchors(),
    },
  ]

  // Build each sector's bracket housings + moving heads + cones + pools + lasers
  const sectorBanks = SECTOR_SPECS.map((spec, zIdx) => {
    const root = new B.TransformNode(`peri_club_zone_${zIdx}`, scene)
    const clampParts = []
    const lamps = []
    const lasers = []

    spec.anchors.forEach((a, idx) => {
      // Real structural bracket linking moving head to the room's ceiling/arch/pipe/spire
      const stem = B.MeshBuilder.CreateCylinder('stem', { diameter: 0.11, height: 0.30, tessellation: 8 }, scene)
      stem.position.set(a.x, a.y + 0.17, a.z)
      clampParts.push(stem)
      const plate = B.MeshBuilder.CreateBox('plate', { width: 0.42, height: 0.08, depth: 0.42 }, scene)
      plate.position.set(a.x, a.y + 0.31, a.z)
      clampParts.push(plate)
      if (a.mount === 'spire') {
        // Horizontal collar arm connecting spot cleanly to the spire shaft
        const dx = Math.sin(Math.atan2(a.x, a.z))
        const dz = Math.cos(Math.atan2(a.x, a.z))
        const arm = B.MeshBuilder.CreateBox('arm', { width: 0.22, height: 0.16, depth: 0.75 }, scene)
        arm.position.set(a.x + dx * 0.36, a.y + 0.18, a.z + dz * 0.36)
        arm.rotation.y = Math.atan2(dx, dz)
        clampParts.push(arm)
      }

      // Per-lamp additive materials (1 lens, 1 beam, 1 pool -> clean independent color & intensity)
      const lensMat = new B.StandardMaterial(`peri_club_lens_${zIdx}_${idx}`, scene)
      lensMat.disableLighting = true
      lensMat.emissiveColor = new B.Color3(0.18, 0.24, 0.32)
      lensMat.diffuseColor = new B.Color3(0, 0, 0)

      const beamMat = new B.StandardMaterial(`peri_club_bm_${zIdx}_${idx}`, scene)
      beamMat.disableLighting = true
      beamMat.opacityTexture = beamTex
      beamMat.opacityTexture.getAlphaFromRGB = true
      beamMat.emissiveColor = new B.Color3(0.5, 0.5, 1)
      beamMat.diffuseColor = new B.Color3(0, 0, 0)
      beamMat.backFaceCulling = false
      beamMat.alpha = 0
      beamMat.alphaMode = B.Engine.ALPHA_ADD
      beamMat.disableDepthWrite = true

      const poolMat = new B.StandardMaterial(`peri_club_pm_${zIdx}_${idx}`, scene)
      poolMat.disableLighting = true
      poolMat.opacityTexture = poolTex
      poolMat.opacityTexture.getAlphaFromRGB = true
      poolMat.emissiveColor = new B.Color3(0.5, 0.5, 1)
      poolMat.diffuseColor = new B.Color3(0, 0, 0)
      poolMat.alpha = 0
      poolMat.alphaMode = B.Engine.ALPHA_ADD
      poolMat.disableDepthWrite = true

      // Pivoting head node mounted at anchor
      const pivot = new B.TransformNode(`peri_club_piv_${zIdx}_${idx}`, scene)
      pivot.parent = root
      pivot.position.set(a.x, a.y, a.z)

      const head = tplHead.createInstance(`peri_club_hd_${zIdx}_${idx}`)
      head.parent = pivot
      head.setEnabled(true)

      const lens = B.MeshBuilder.CreateCylinder(`peri_club_ln_${zIdx}_${idx}`, { diameter: 0.24, height: 0.04, tessellation: 10 }, scene)
      lens.rotation.x = Math.PI * 0.5
      lens.position.z = 0.29
      lens.material = lensMat
      lens.parent = pivot
      lens.isPickable = false

      const beam = tplBeam.clone(`peri_club_cone_${zIdx}_${idx}`)
      beam.material = beamMat
      beam.parent = pivot
      beam.position.z = 0.30
      beam.isPickable = false
      beam.setEnabled(false)

      const pool = tplPool.clone(`peri_club_pool_${zIdx}_${idx}`)
      pool.material = poolMat
      pool.parent = root
      pool.position.set(a.baseX, 0.042, a.baseZ)
      pool.isPickable = false
      pool.setEnabled(false)

      lamps.push({ anchor: a, idx, pivot, lensMat, beam, beamMat, pool, poolMat })

      // Subtle laser fan accents on the two forwardmost fixtures (idx >= 2)
      if (idx === 2 || idx === 3 || idx === 4 || idx === 5) {
        const lMat = new B.StandardMaterial(`peri_club_lm_${zIdx}_${idx}`, scene)
        lMat.disableLighting = true
        lMat.emissiveColor = new B.Color3(0.5, 0.7, 1)
        lMat.diffuseColor = new B.Color3(0, 0, 0)
        lMat.alpha = 0
        lMat.alphaMode = B.Engine.ALPHA_ADD
        lMat.disableDepthWrite = true
        const rays = [0, 1].map(ri => {
          const ray = tplLaser.clone(`peri_club_ray_${zIdx}_${idx}_${ri}`)
          ray.material = lMat
          ray.parent = root
          ray.position.set(a.x, a.y - 0.06, a.z)
          ray.isPickable = false
          ray.setEnabled(false)
          return ray
        })
        lasers.push({ anchor: a, idx, lMat, rays })
      }
    })

    if (clampParts.length) {
      for (const p of clampParts) p.computeWorldMatrix(true)
      const clamps = B.Mesh.MergeMeshes(clampParts, true, true, undefined, false, false)
      clamps.name = `peri_club_clamps_${zIdx}`
      clamps.material = matClamp
      clamps.parent = root
      clamps.isPickable = false
      clamps.checkCollisions = false
      clamps.freezeWorldMatrix()
    }

    root.setEnabled(false)
    return { spec, root, lamps, lasers }
  })

  // Scratch vectors (zero per-frame allocations)
  const tmpTarget = new B.Vector3()
  const tmpLens = new B.Vector3()
  const tmpRayEnd = new B.Vector3()
  const tmpRgb = [0, 0, 0]

  function blendPalette(pal, phase) {
    const n = pal.length
    const p = ((phase % n) + n) % n
    const i0 = Math.floor(p)
    const i1 = (i0 + 1) % n
    const f = p - i0
    const a = pal[i0], b = pal[i1]
    tmpRgb[0] = a[0] + (b[0] - a[0]) * f
    tmpRgb[1] = a[1] + (b[1] - a[1]) * f
    tmpRgb[2] = a[2] + (b[2] - a[2]) * f
    return tmpRgb
  }

  let activeZone = -1

  return function updateClub(frame, t = 0, on = false) {
    const z = clamp((frame?.zone ?? 0) | 0, 0, sectorBanks.length - 1)
    if (z !== activeZone) {
      for (let i = 0; i < sectorBanks.length; i++) {
        sectorBanks[i].root.setEnabled(i === z)
      }
      activeZone = z
    }

    const bank = sectorBanks[z]
    const gain = frame?.gain ?? 0
    const live = !!(on && frame && gain > 0.01)

    const pulse = live ? unit(frame.pulse || 0) : 0
    const mid = live ? unit(frame.mid || 0) : 0
    const air = live ? unit(frame.air || 0) : 0
    const bass = live ? unit(frame.bass || 0) : 0
    const level = live ? unit(frame.level || 0) : 0
    const bands = frame?.bands

    // Update moving-head spotlights, volumetric cones & soft floor pools
    for (let i = 0; i < bank.lamps.length; i++) {
      const l = bank.lamps[i]
      const a = l.anchor

      if (!live) {
        // Fixtures stay cleanly mounted and gently idle/aimed downward with dim standby lens
        tmpTarget.set(a.baseX, 0.042, a.baseZ)
        l.pivot.lookAt(tmpTarget)
        l.lensMat.emissiveColor.set(0.08, 0.11, 0.15)
        l.beam.setEnabled(false)
        l.pool.setEnabled(false)
        continue
      }

      const bVal = bands && bands.length ? unit(bands[a.band % bands.length] || 0) : mid
      const energy = unit(0.18 + bVal * 0.56 + pulse * 0.52 + level * 0.18)
      const scaleGain = unit(gain)

      // Smooth nightclub choreography favoring outer/side lanes so center combat stays crisp!
      const ph = t * 0.72 + i * 1.38 + z * 0.65
      const tx = clamp(a.baseX + Math.sin(ph) * 3.1 * -a.side + Math.cos(ph * 0.57) * 1.5, -10.8, 10.8)
      const tz = clamp(a.baseZ + Math.cos(ph * 0.78) * 3.4, -10.5, 10.8)
      tmpTarget.set(tx, 0.042, tz)

      l.pivot.lookAt(tmpTarget)
      tmpLens.set(a.x, a.y, a.z)
      const dist = B.Vector3.Distance(tmpLens, tmpTarget)

      const col = blendPalette(bank.spec.palette, t * 0.24 + i * 0.62 + (frame.tint || 0) * 1.4)
      const r = col[0], g = col[1], b = col[2]

      l.lensMat.emissiveColor.set(0.22 + r * energy * 0.85, 0.22 + g * energy * 0.85, 0.24 + b * energy * 0.85)

      const poolRad = 1.24 + mid * 0.52 + pulse * 0.80
      l.beam.setEnabled(true)
      l.beam.scaling.set(poolRad * 0.66, poolRad * 0.66, Math.max(0.5, dist - 0.30))
      l.beamMat.emissiveColor.set(r, g, b)
      l.beamMat.alpha = bank.spec.beamAlpha * 1.45 * (0.28 + energy * 0.78) * scaleGain

      l.pool.setEnabled(true)
      l.pool.position.set(tx, 0.042, tz)
      l.pool.scaling.setAll(poolRad)
      l.poolMat.emissiveColor.set(r, g, b)
      l.poolMat.alpha = bank.spec.poolAlpha * 1.28 * (0.24 + energy * 0.84) * scaleGain
    }

    // Subtle crisp laser fan accents during energetic phrases
    const laserStrength = live ? unit((pulse * 0.85 + level * 0.35 + air * 0.30 - 0.14) * 1.25) * unit(gain) : 0
    for (let i = 0; i < bank.lasers.length; i++) {
      const ls = bank.lasers[i]
      if (!live || laserStrength <= 0.03) {
        for (const r of ls.rays) r.setEnabled(false)
        continue
      }
      const a = ls.anchor
      const col = blendPalette(bank.spec.palette, t * 0.35 + ls.idx * 0.85 + 0.5)
      ls.lMat.emissiveColor.set(col[0], col[1], col[2])
      ls.lMat.alpha = bank.spec.laserAlpha * laserStrength * (0.7 + 0.3 * bass)
      for (let ri = 0; ri < ls.rays.length; ri++) {
        const ray = ls.rays[ri]
        const lp = t * 1.05 + ls.idx * 1.1 + ri * 0.42
        const ex = clamp(a.side * (3.6 + 3.4 * Math.sin(lp)), -11.4, 11.4)
        const ez = clamp(a.baseZ + (ri ? 1 : -1) * (2.6 + 1.8 * Math.cos(lp * 0.7)), -11.2, 11.2)
        tmpRayEnd.set(ex, 0.05, ez)
        tmpLens.set(a.x, a.y - 0.06, a.z)
        const dist = B.Vector3.Distance(tmpLens, tmpRayEnd)
        ray.position.copyFrom(tmpLens)
        ray.scaling.set(1, 1, dist)
        ray.lookAt(tmpRayEnd)
        ray.setEnabled(true)
      }
    }
  }
}
