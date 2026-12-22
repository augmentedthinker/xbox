import iron from './iron-data.js?v=4'
import afterburn from './afterburn-data.js?v=10'
import icebreaker from './icebreaker-data.js?v=10'
import {createClub} from './club.js?v=10'

const B = BABYLON
const decode = s => Uint8Array.from(atob(s), c => c.charCodeAt(0))
const unit = x => Math.min(1, Math.max(0, x))
const array = () => new Float32Array(32)

function analyze(score){
const bank = decode(score.bands), power = decode(score.rms), attack = decode(score.flux)
// Derive broad pools of light from the recording's accents. Select local
// maxima and leave space between peaks, even during busy percussion.
const envelope = new Float32Array(power.length)
const drive = power.map((v, i) => {
  let low = 0, prior = 0
  for (let k = 0; k < 6; k++) {
    low += bank[i * 32 + k]
    prior += bank[Math.max(0, i - 3) * 32 + k]
  }
  return Math.min(255, .62 * attack[i] + .15 * v + .11 * Math.max(0, low - prior))
})
const accents = Array.from(drive.keys()).sort((i, j) => drive[j] - drive[i])
const occupied = new Uint8Array(power.length)
for (const i of accents) {
  if (occupied[i] || drive[i] < 32) continue
  const size = .49 + .51 * unit((drive[i] - 32) / 132)
  for (let j = -10; j <= 14; j++) {
    const k = i + j
    if (k < 0 || k >= power.length) continue
    if (Math.abs(j) <= 9) occupied[k] = 1
    const u = j < 0 ? j / 3.6 : j / 10
    envelope[k] = Math.max(envelope[k], size * Math.exp(-u * u * 2))
  }
}

return {score,bank,power,attack,envelope}
}

const songs=[
  ['Afterburn','afterburn.m4a',afterburn],
  ['Icebreaker','icebreaker.m4a',icebreaker],
  ['More Than Iron','more-than-iron.m4a',iron]
].map(([title,file,data])=>({title,file,...analyze(data)}))

// Smooth around the recording clock, never the simulation clock.
export function soundtrack(scene) {
  const song = document.createElement('audio')
  let index=0
  song.preload='auto'; song.src=songs[index].file
  const club=createClub(scene)
  const field = makeField(scene)
  const frame = { bands: array(), bass: 0, mid: 0, air: 0, hit: 0, level: 0, pulse: 0, tint: 0, gain: 0, zone: 0 }
  let enabled = true, wants = false, blocked = false, failed = false, previous = -1
  song.addEventListener('error', () => { failed = true })

  function next(){
    index=(index+1)%songs.length
    previous=-1
    blocked=failed=false
    song.src=songs[index].file
    if(wants)play()
  }
  song.addEventListener('ended',next)
  function play() {
    wants = true
    if (!enabled || !song.paused || failed) return
    blocked = false
    song.play().catch(e => { if (e.name === 'NotAllowedError') blocked = true })
  }
  function pause() { wants = false; song.pause() }
  function volume(value) {
    enabled = value > 0; song.volume = value
    if (!enabled) song.pause()
    else if (wants) play()
  }

  function update(dt, amount, zone = 0) {
    frame.zone = zone
    const {bank,power,attack,score,envelope}=songs[index]
    const t = song.currentTime
    const on = enabled && !song.paused && song.readyState >= 2 && amount > 0
    const n = Math.min(power.length - 2, Math.floor(t * score.fps))
    const frac = unit(t * score.fps - n)
    const read = (a, i, stride = 1) => (a[i] * (1 - frac) + a[i + stride] * frac) / 255
    let phrase = 1
    for (const p of score.phrases) if (t >= p.time) phrase = p.motion
    const strength = on ? amount * phrase : 0
    const step = previous < 0 || Math.abs(previous - t) > .4 ? 1 : Math.min(.1, dt)
    const up = 1 - Math.exp(-step * 26), down = 1 - Math.exp(-step * 8)
    const follow = (old, value) => old + (value - old) * (old < value ? up : down)
    let bass = 0, mid = 0, air = 0
    for (let i = 0; i < 32; i++) {
      const v = read(bank, 32 * n + i, 32)
      frame.bands[i] = follow(frame.bands[i], v * strength)
      if (i < 6) bass += v
      else if (i < 20) mid += v
      else air += v
    }
    frame.bass = follow(frame.bass, unit(bass / 3.6) * strength)
    frame.mid = follow(frame.mid, unit((mid / 14 - .1) * 2.45) * strength)
    frame.air = follow(frame.air, unit(air / 8) * strength)
    frame.level = follow(frame.level, read(power, n) * strength)
    frame.hit = follow(frame.hit, unit((read(attack, n) - .18) * 1.55) * strength)
    frame.gain = amount
    const peak = envelope[n] * (1 - frac) + envelope[n + 1] * frac
    frame.pulse = on ? amount * unit(.87 * peak + .13 * frame.bass) : 0
    frame.tint = .5 + (on ? .5 * amount * Math.sin(t * .46 + .6 * Math.sin(t * .17)) : 0)
    previous = t
    field(frame, t, on)
    club(frame,t,on)
    return frame
  }

  return {
    play, pause, volume, update, next,
    get title(){return songs[index].title},
    get prompt() {
      return enabled && wants ? (failed ? 'Music unavailable' : blocked ? 'Select the game with the browser cursor to enable audio.' : '') : ''
    }
  }
}

// --- Architectural Fixture Bank Builder (2 draw calls per room: 1 housing + 1 vertex-colored LED bank) ---
function createFixtureBank(scene, name, housingHex, specHex, specPow = 48) {
  const root = new B.TransformNode(`peri_eq_root_${name}`, scene)
  const housingParts = []
  const cellParts = []
  const cells = [] // { start, count, colIdx, segIdx, totalSegs, mode }

  const housingMat = new B.StandardMaterial(`peri_eq_frame_${name}`, scene)
  housingMat.diffuseColor = B.Color3.FromHexString(housingHex)
  housingMat.specularColor = B.Color3.FromHexString(specHex)
  housingMat.specularPower = specPow
  housingMat.backFaceCulling = true

  // Unlit vertex-colored cell mesh (Babylon multiplies vertexColor * emissiveColor when disableLighting=true!)
  const cellMat = new B.StandardMaterial(`peri_eq_cells_${name}`, scene)
  cellMat.disableLighting = true
  cellMat.diffuseColor = new B.Color3(0, 0, 0)
  cellMat.emissiveColor = new B.Color3(1, 1, 1)
  cellMat.specularColor = new B.Color3(0, 0, 0)
  cellMat.backFaceCulling = true

  let totalVerts = 0
  let cellMesh = null
  let colorBuf = null

  function addHousing(w, h, d, x, y, z, rx = 0, ry = 0, rz = 0) {
    const m = B.MeshBuilder.CreateBox('p', { width: w, height: h, depth: d }, scene)
    m.position.set(x, y, z)
    if (rx || ry || rz) m.rotation.set(rx, ry, rz)
    housingParts.push(m)
    return m
  }

  function addCell(w, h, d, x, y, z, rx, ry, rz, bandIdx, segIdx, totalSegs, mode = 'bar') {
    const m = B.MeshBuilder.CreateBox('c', { width: w, height: h, depth: d }, scene)
    m.position.set(x, y, z)
    if (rx || ry || rz) m.rotation.set(rx, ry, rz)
    const count = m.getTotalVertices()
    cells.push({ start: totalVerts, count, bandIdx, segIdx, totalSegs, mode })
    totalVerts += count
    cellParts.push(m)
    return m
  }

  function finalize() {
    if (housingParts.length) {
      for (const p of housingParts) p.computeWorldMatrix(true)
      const hMesh = B.Mesh.MergeMeshes(housingParts, true, true, undefined, false, false)
      hMesh.name = `peri_eq_housing_${name}`
      hMesh.material = housingMat
      hMesh.parent = root
      hMesh.isPickable = false
      hMesh.checkCollisions = false
      hMesh.freezeWorldMatrix()
      housingParts.length = 0
    }
    if (cellParts.length) {
      for (const c of cellParts) c.computeWorldMatrix(true)
      cellMesh = B.Mesh.MergeMeshes(cellParts, true, true, undefined, false, false)
      cellMesh.name = `peri_eq_leds_${name}`
      cellMesh.material = cellMat
      cellMesh.useVertexColors = true
      cellMesh.parent = root
      cellMesh.isPickable = false
      cellMesh.checkCollisions = false
      cellMesh.freezeWorldMatrix()
      colorBuf = new Float32Array(totalVerts * 4)
      cellMesh.setVerticesData(B.VertexBuffer.ColorKind, colorBuf, true)
      cellParts.length = 0
    }
    root.setEnabled(false)
  }

  function paintCells(evalFn) {
    if (!cellMesh || !colorBuf) return
    for (let i = 0; i < cells.length; i++) {
      const c = cells[i]
      const [r, g, b] = evalFn(c)
      const end = c.start + c.count
      for (let v = c.start; v < end; v++) {
        const o = v * 4
        colorBuf[o] = r
        colorBuf[o + 1] = g
        colorBuf[o + 2] = b
        colorBuf[o + 3] = 1
      }
    }
    cellMesh.updateVerticesData(B.VertexBuffer.ColorKind, colorBuf)
  }

  return { root, addHousing, addCell, finalize, paintCells }
}

function makeField(scene) {
  const amber = scene.getMaterialByName('mat_peri_emit_amber')
  const ice = scene.getMaterialByName('mat_peri_emit_ice')
  const floor = scene.getMaterialByName('mat_peri_floor_bone')
  const sky = scene.getMeshByName('corona')

  // Save crisp resting Glasshouse emissives so Lights Off & Title reset cleanly
  const restAmber = amber ? amber.emissiveColor.clone() : null
  const restIce = ice ? ice.emissiveColor.clone() : null
  const restFloor = floor ? floor.emissiveColor.clone() : null

  // =========================================================================
  // A. GLASSHOUSE (zone 0) — Solar Eclipse Corona Rim (integrated with sun!)
  // =========================================================================
  const coronaMesh = new B.Mesh('resonance', scene)
  const coronaMat = new B.StandardMaterial('aurora', scene)
  coronaMat.disableLighting = true
  coronaMat.emissiveColor = new B.Color3(1, 1, 1)
  coronaMat.backFaceCulling = false
  coronaMat.alpha = .88
  coronaMat.alphaMode = B.Engine.ALPHA_ADD
  coronaMat.disableDepthWrite = true
  coronaMesh.material = coronaMat
  coronaMesh.isPickable = false
  coronaMesh.alwaysSelectAsActiveMesh = false
  const coronaPos = new Float32Array(192 * 4 * 3)
  const coronaCol = new Float32Array(192 * 4 * 4)
  const coronaIdx = []
  for (let i = 0; i < 192 * 4; i += 4) coronaIdx.push(i, i + 1, i + 2, i, i + 2, i + 3)
  let coronaReady = false
  coronaMesh.setEnabled(false)

  // =========================================================================
  // B. GLASSHOUSE (zone 0) — Cells seated inside details.js machined housings
  // =========================================================================
  const glassEq = createFixtureBank(scene, 'glasshouse', '#141a22', '#4a586a', 52)
  // 10 recessed pilaster light-meters (z = -10, -5, 0, 5, 10; 8 stacked cells each)
  const glassZs = [-10, -5, 0, 5, 10]
  const glassBands = [23, 15, 9, 12, 19] // active melodic & bass bands so pillars dance right from spawn!
  for (const side of [-1, 1]) {
    const inward = -side
    const cx = side * 14.0 + inward * 0.44
    for (let zi = 0; zi < glassZs.length; zi++) {
      const pz = glassZs[zi]
      for (let s = 0; s < 8; s++) {
        const sy = 2.00 + (s + 0.5) * (3.80 / 8)
        glassEq.addCell(0.14, 0.39, 0.33, cx, sy, pz, 0, 0, 0, glassBands[zi], s, 8, 'pil')
      }
    }
  }
  // 16 recessed window-sill spectrometer columns (x = ±(1.14..10.80), y = 0.24..0.72, 5 stacked cells)
  for (const side of [-1, 1]) {
    for (let k = 0; k < 8; k++) {
      const sx = side * (1.14 + k * 1.38)
      const band = Math.min(31, 4 + k * 3)
      for (let s = 0; s < 5; s++) {
        const sy = 0.24 + (s + 0.5) * (0.48 / 5)
        glassEq.addCell(1.12, 0.072, 0.07, sx, sy, 13.32, 0, 0, 0, band, s, 5, 'sill')
      }
    }
  }
  // 10 overhead truss harmonic baffle lamps (x = ±3.0, z = -10,-5,0,5,10; 4 segments each)
  for (let zi = 0; zi < glassZs.length; zi++) {
    const pz = glassZs[zi]
    for (const side of [-1, 1]) {
      for (let s = 0; s < 4; s++) {
        const lx = side * 3.0 + (-1.575 + s * 1.05)
        glassEq.addCell(0.92, 0.065, 0.24, lx, 7.51, pz, 0, 0, 0, Math.min(31, glassBands[zi] + s * 2), s, 4, 'truss')
      }
    }
  }
  glassEq.finalize()

  // =========================================================================
  // C. UNDERTOW (zone 1) — Riveted Hydro-Resonator Towers & Vault Arch Ribs
  //    (Avoids z = -8, 0, 8 ballast columns; bolts cleanly onto z = -12,-4,4,12 pilasters!)
  // =========================================================================
  const underEq = createFixtureBank(scene, 'undertow', '#162733', '#528096', 54)
  const underZs = [-12, -4, 4, 12]
  const underBands = [24, 4, 8, 28]
  for (const side of [-1, 1]) {
    const inward = -side
    const fx = side * 13.28
    for (let zi = 0; zi < underZs.length; zi++) {
      const pz = underZs[zi]
      // Physical dark pressure-gauge housing bolted flush against pilaster
      underEq.addHousing(0.24, 4.46, 0.56, fx - inward * 0.08, 3.65, pz)
      underEq.addHousing(0.32, 0.16, 0.66, fx, 1.44, pz)
      underEq.addHousing(0.32, 0.16, 0.66, fx, 5.86, pz)
      underEq.addHousing(0.22, 4.30, 0.08, fx, 3.65, pz + 0.26)
      underEq.addHousing(0.22, 4.30, 0.08, fx, 3.65, pz - 0.26)
      for (let s = 1; s < 7; s++) {
        const sy = 1.56 + s * (4.18 / 7)
        underEq.addHousing(0.24, 0.07, 0.54, fx, sy, pz)
      }
      for (let s = 0; s < 7; s++) {
        const sy = 1.56 + (s + 0.5) * (4.18 / 7)
        underEq.addCell(0.10, 0.48, 0.36, fx + inward * 0.06, sy, pz, 0, 0, 0, underBands[zi], s, 7, 'tower')
      }
    }
    // Low front window-sill hydro depth gauges (strictly below y = 1.0, clear of ±3.18 piers!)
    underEq.addHousing(7.0, 0.52, 0.18, side * 8.1, 0.52, 13.50)
    for (let k = 0; k < 5; k++) {
      const gx = side * (5.2 + k * 1.45)
      underEq.addHousing(0.08, 0.48, 0.22, gx - side * 0.66, 0.52, 13.48)
      for (let s = 0; s < 4; s++) {
        const sy = 0.31 + (s + 0.5) * (0.42 / 4)
        underEq.addCell(1.18, 0.07, 0.08, gx, sy, 13.42, 0, 0, 0, k * 6, s, 4, 'sill')
      }
    }
  }
  // Vaulted ceiling arch indicator ribs tucked inside the arch beams (z = -5.6, 0, 5.6)
  for (let zi = 0; zi < 3; zi++) {
    const az = (-1 + zi) * 5.6
    for (const side of [-1, 1]) {
      underEq.addHousing(5.8, 0.18, 0.46, side * 4.4, 10.66, az)
      for (let s = 0; s < 4; s++) {
        const ax = side * (2.2 + s * 1.4)
        underEq.addCell(1.22, 0.07, 0.26, ax, 10.56, az, 0, 0, 0, 2 + zi * 8 + s * 2, s, 4, 'arch')
      }
    }
  }
  underEq.finalize()

  // =========================================================================
  // D. THE FOUNDRY (zone 2) — Industrial Furnace Load Columns & Upper Frieze
  //    (Mounted ONLY on clear pilasters z = -12, 0, 12 — zero overlap with ±6 turbines!)
  // =========================================================================
  const forgeEq = createFixtureBank(scene, 'foundry', '#191518', '#5c4944', 44)
  const forgeZs = [-12, 0, 12]
  const forgeBands = [20, 2, 24]
  for (const side of [-1, 1]) {
    const inward = -side
    const fx = side * 13.26
    for (let zi = 0; zi < forgeZs.length; zi++) {
      const pz = forgeZs[zi]
      forgeEq.addHousing(0.28, 4.56, 0.64, fx - inward * 0.08, 3.85, pz)
      forgeEq.addHousing(0.38, 0.20, 0.78, fx, 1.56, pz)
      forgeEq.addHousing(0.38, 0.20, 0.78, fx, 6.14, pz)
      forgeEq.addHousing(0.26, 4.42, 0.10, fx, 3.85, pz + 0.30)
      forgeEq.addHousing(0.26, 4.42, 0.10, fx, 3.85, pz - 0.30)
      for (let s = 1; s < 8; s++) {
        const sy = 1.70 + s * (4.30 / 8)
        forgeEq.addHousing(0.28, 0.075, 0.60, fx, sy, pz)
      }
      for (let s = 0; s < 8; s++) {
        const sy = 1.70 + (s + 0.5) * (4.30 / 8)
        forgeEq.addCell(0.11, 0.42, 0.42, fx + inward * 0.07, sy, pz, 0, 0, 0, forgeBands[zi], s, 8, 'tower')
      }
    }
  }
  // Upper ±Z slag-window furnace pressure bars (y = 6.38, clear of all combat & turbines!)
  for (const zSide of [-1, 1]) {
    const fz = zSide * 13.20
    const zIn = -zSide
    for (const xSide of [-1, 1]) {
      forgeEq.addHousing(7.8, 0.48, 0.22, xSide * 8.4, 6.38, fz)
      for (let k = 0; k < 6; k++) {
        const bx = xSide * (5.2 + k * 1.28)
        forgeEq.addHousing(0.09, 0.44, 0.26, bx - xSide * 0.62, 6.38, fz + zIn * 0.02)
        for (let s = 0; s < 3; s++) {
          const by = 6.20 + (s + 0.5) * (0.36 / 3)
          forgeEq.addCell(1.06, 0.085, 0.09, bx, by, fz + zIn * 0.14, 0, 0, 0, k * 5, s, 3, 'frieze')
        }
      }
    }
  }
  forgeEq.finalize()

  // =========================================================================
  // E. ZENITH (zone 5) — Orbital Spire Collars, Chime Pylons & Parapet Trough
  // =========================================================================
  const zenithEq = createFixtureBank(scene, 'zenith', '#1a1c30', '#706896', 58)
  // 12 outer orbital spire harmonic collars matching rooms.js (radius = 18, skip |x| < 3)
  let spireIdx = 0
  for (let j = 0; j < 24; j++) {
    if (j % 2 !== 0) continue
    const a = j * Math.PI / 12
    const x = 18 * Math.sin(a), z = 18 * Math.cos(a)
    if (Math.abs(x) < 3) continue
    const faceY = a + Math.PI
    const band = Math.min(31, spireIdx * 3)
    spireIdx++
    // Vertical brushed cuff bolted to inner face of the spire
    zenithEq.addHousing(0.86, 4.30, 0.44, x - Math.sin(a) * 0.42, 4.05, z - Math.cos(a) * 0.42, 0, faceY, 0)
    for (let s = 0; s < 6; s++) {
      const sy = 2.15 + (s + 0.5) * (3.80 / 6)
      zenithEq.addCell(0.62, 0.48, 0.16, x - Math.sin(a) * 0.62, sy, z - Math.cos(a) * 0.62, 0, faceY, 0, band, s, 6, 'spire')
    }
  }
  // 6 side parapet chime pylons mounted onto side pilasters (z = -8, 0, 8)
  const zenZs = [-8, 0, 8]
  const zenBands = [20, 4, 24]
  for (const side of [-1, 1]) {
    const inward = -side
    const fx = side * 13.28
    for (let zi = 0; zi < zenZs.length; zi++) {
      const pz = zenZs[zi]
      zenithEq.addHousing(0.24, 3.60, 0.52, fx - inward * 0.08, 3.15, pz)
      zenithEq.addHousing(0.32, 0.14, 0.60, fx, 1.35, pz)
      zenithEq.addHousing(0.32, 0.14, 0.60, fx, 4.95, pz)
      for (let s = 0; s < 6; s++) {
        const sy = 1.55 + (s + 0.5) * (3.20 / 6)
        zenithEq.addCell(0.10, 0.42, 0.34, fx + inward * 0.06, sy, pz, 0, 0, 0, zenBands[zi], s, 6, 'pylon')
      }
    }
  }
  // Open-crown front parapet recessed harmonic trough (strictly below y = 1.02 gold rail!)
  zenithEq.addHousing(22.6, 0.52, 0.22, 0, 0.52, 13.56)
  for (const side of [-1, 1]) {
    for (let k = 0; k < 8; k++) {
      const bx = side * (1.0 + k * 1.38)
      zenithEq.addHousing(0.08, 0.48, 0.26, bx - side * 0.66, 0.52, 13.54)
      for (let s = 0; s < 4; s++) {
        const by = 0.30 + (s + 0.5) * (0.44 / 4)
        zenithEq.addCell(1.12, 0.08, 0.09, bx, by, 13.45, 0, 0, 0, k * 4, s, 4, 'sill')
      }
    }
  }
  zenithEq.finalize()

  // Reusable RGB scratch tuple (zero per-frame allocations)
  const rgb = [0, 0, 0]
  function setRGB(r, g, b) { rgb[0] = r; rgb[1] = g; rgb[2] = b; return rgb }

  // Wide musical band sampler: blends adjacent FFT bins + subtle level/hit lift + soft gamma
  // so pillars respond visibly from the soft t=1..8s intro AND slam cleanly on full beats.
  function sampleBand(bands, level, hit, bandIdx) {
    const lo = Math.max(0, bandIdx - 2)
    const hi = Math.min(31, bandIdx + 2)
    let sum = 0, peak = 0, n = 0
    for (let i = lo; i <= hi; i++) {
      const b = bands[i]
      sum += b
      if (b > peak) peak = b
      n++
    }
    const blended = (sum / n) * 0.45 + peak * 0.55 + level * 0.16 + hit * 0.14
    return Math.pow(unit(blended), 0.72)
  }

  function meterLit(bandVal, segIdx, totalSegs, pulse, active) {
    if (!active) return 0
    const level = Math.min(1, bandVal * 1.12 + pulse * 0.24)
    const threshold = segIdx / totalSegs
    const step = 1 / totalSegs
    return unit((level - threshold) / (step * 0.68))
  }

  function render(s, t, on) {
    const z = s.zone | 0
    const react = on && s.gain > 0

    // Gate EVERY room's fixtures strictly by active zone (3 Verdant & 4 Cryovault skipped cleanly!)
    coronaMesh.setEnabled(react && z === 0 && !!sky)
    glassEq.root.setEnabled(z === 0)
    underEq.root.setEnabled(z === 1)
    forgeEq.root.setEnabled(z === 2)
    zenithEq.root.setEnabled(z === 5)

    // Keep Glasshouse resting emissives calm & subtle (no harsh neon floor strobes)
    if (z === 0 && amber && ice && floor) {
      if (react) {
        const p = s.pulse
        amber.emissiveColor.set(.48 + .44 * p, .28 + .26 * s.mid, .14 + .22 * p)
        ice.emissiveColor.set(.14 + .22 * s.hit, .44 + .38 * p, .64 + .30 * s.air)
        floor.emissiveColor.set(.06 + .08 * p, .07 + .06 * s.air, .09 + .10 * p)
      } else if (restAmber && restIce && restFloor) {
        amber.emissiveColor.copyFrom(restAmber)
        ice.emissiveColor.copyFrom(restIce)
        floor.emissiveColor.copyFrom(restFloor)
      }
    }

    const { bass, mid, air, bands, level, pulse } = s

    // 0 · Glasshouse Solar Corona Rim + Integrated Meter Banks
    if (z === 0) {
      if (react && sky) {
        let count = 0
        const x0 = sky.position.x + 207 * (.04 - .37 * 415 / 3072)
        const y0 = sky.position.y - 86 * (.09 - .19 * 415 / 1280)
        const radius = 207 * .765 * 415 / 3072
        function pt(x, y, zz, r, g, b) {
          const i = count++
          coronaPos[i * 3] = x; coronaPos[i * 3 + 1] = y; coronaPos[i * 3 + 2] = zz
          coronaCol[i * 4] = r; coronaCol[i * 4 + 1] = g; coronaCol[i * 4 + 2] = b; coronaCol[i * 4 + 3] = 1
        }
        function rim(i, outer) {
          const a = i * Math.PI / 96, cs = Math.cos(a), sn = Math.sin(a)
          const k = Math.abs(96 - i) / 3, j = Math.floor(k) % 32
          const f = bands[j] + (bands[(j + 1) % 32] - bands[j]) * (k % 1)
          const wave = .5 + .5 * Math.sin(a * 11 + t * 1.4 + Math.sin(a * 5 - t))
          const extent = .7 + level * 2.8 + bass * 2.8 + f * (1.8 + wave * 6.0) + pulse * (2.6 + wave * 3.2)
          const r = radius + (outer ? extent : -.04)
          const q = outer ? 0 : (.18 + .46 * f + .18 * level + .40 * pulse)
          pt(x0 + cs * r, y0 + sn * r, 118.96, q * (.76 + .22 * s.tint), q * (.28 + .28 * mid), q * (.68 - .28 * s.tint))
        }
        for (let i = 0; i < 192; i++) {
          rim(i, false); rim(i + 1, false); rim(i + 1, true); rim(i, true)
        }
        if (!coronaReady) {
          coronaReady = true
          coronaMesh.setVerticesData('position', coronaPos, true)
          coronaMesh.setVerticesData('color', coronaCol, true, 4)
          coronaMesh.setIndices(coronaIdx)
        } else {
          coronaMesh.updateVerticesData('position', coronaPos)
          coronaMesh.updateVerticesData('color', coronaCol)
        }
      }

      glassEq.paintCells(c => {
        if (!react) {
          // Subtle calm observatory glass baseline when Lights Off or title screen
          if (c.mode === 'truss') return setRGB(.26, .38, .50)
          if (c.segIdx === 0) return setRGB(.20, .42, .56)
          return setRGB(.09, .12, .16)
        }
        const v = sampleBand(bands, level, s.hit, c.bandIdx)
        const lit = c.mode === 'truss'
          ? unit(.28 + v * .74 + pulse * .28)
          : meterLit(v, c.segIdx, c.totalSegs, pulse, true)
        if (lit <= 0.01) return setRGB(.07, .10, .14)
        const top = c.segIdx / Math.max(1, c.totalSegs - 1)
        if (c.mode === 'truss') return setRGB((.18 + .32 * s.tint) * lit, (.48 + .22 * mid) * lit, (.78 + .20 * air) * lit)
        // Cool cerulean base -> crisp alabaster-ice mid -> warm solar-amber peak
        if (top > 0.72) return setRGB((.96) * lit, (.56 + .28 * pulse) * lit, (.22) * lit)
        return setRGB((.16 + .38 * top) * lit, (.66 + .24 * top) * lit, (1.0 - .18 * top) * lit)
      })
      return
    }

    // 1 · Undertow Hydro-Resonators
    if (z === 1) {
      underEq.paintCells(c => {
        if (!react) {
          if (c.mode === 'arch') return setRGB(.12, .30, .36)
          return c.segIdx === 0 ? setRGB(.12, .38, .40) : setRGB(.05, .12, .16)
        }
        const v = sampleBand(bands, level, s.hit, c.bandIdx)
        const lit = c.mode === 'arch'
          ? unit(.26 + v * .74 + pulse * .30)
          : meterLit(v, c.segIdx, c.totalSegs, pulse, true)
        if (lit <= 0.01) return setRGB(.05, .11, .15)
        const top = c.segIdx / Math.max(1, c.totalSegs - 1)
        return setRGB((.08 + .24 * top) * lit, (.72 + .26 * (1 - top * .2)) * lit, (.78 + .22 * air) * lit)
      })
      return
    }

    // 2 · Foundry Industrial Furnace Load Columns
    if (z === 2) {
      forgeEq.paintCells(c => {
        if (!react) {
          if (c.mode === 'frieze') return setRGB(.32, .12, .05)
          return c.segIdx === 0 ? setRGB(.30, .11, .04) : setRGB(.10, .05, .04)
        }
        const v = sampleBand(bands, level, s.hit, c.bandIdx)
        const lit = meterLit(v, c.segIdx, c.totalSegs, pulse, true)
        if (lit <= 0.01) return setRGB(.10, .05, .04)
        const top = c.segIdx / Math.max(1, c.totalSegs - 1)
        // Deep ember base -> bright amber -> crisp white-gold top (keeps orange bolts clear below!)
        return setRGB((.85 + .15 * top) * lit, (.18 + .66 * top) * lit, (.04 + .32 * Math.max(0, top - .55)) * lit)
      })
      return
    }

    // 5 · Zenith Celestial Spire Collars & Parapet Trough
    if (z === 5) {
      zenithEq.paintCells(c => {
        if (!react) {
          return c.segIdx === 0 ? setRGB(.30, .22, .46) : setRGB(.10, .08, .16)
        }
        const v = sampleBand(bands, level, s.hit, c.bandIdx)
        const lit = meterLit(v, c.segIdx, c.totalSegs, pulse, true)
        if (lit <= 0.01) return setRGB(.09, .07, .15)
        const top = c.segIdx / Math.max(1, c.totalSegs - 1)
        if (top > 0.72) return setRGB(1.0 * lit, .86 * lit, .52 * lit)
        return setRGB((.46 + .36 * s.tint) * lit, (.32 + .30 * air) * lit, (.98) * lit)
      })
    }
  }

  return render
}
