# Midnight Pool · Xbox One Edition — Shared Contract (`SCHEMA.md`)

**Goal:** Reimagine the midnight rooftop infinity pool + hovering helicopter + underwater dive experience as a **true 3D polygon + lean-shader WebGL2 experience engineered specifically for Microsoft Edge on Xbox One**, then publish it live into **Slot #1 ("On the Bench")** of `https://augmentedthinker.github.io/xbox/`.

**Point / Assembler:** Neon (Filament) · **Partner:** Wren (Skylark)
**Target Handoff Cutoff:** ~7 minutes from kick-off (leaves ~5 minutes for integration, cold-eyes Chromium review, and GitHub Pages deploy).

---

## One Thing the Audience Should Feel
> Standing or floating in a dark midnight rooftop infinity pool looking out over a living city skyline—and the exact instant your ears cross the water’s surface, the world shifts from hushed, rippling sub-surface turquoise stillness into biting night air, slashing helicopter downwash, and a xenon searchlight cutting right across your eyes.

---

## Hard Xbox One Microsoft Edge Engineering Budget
Xbox One runs a 1.75 GHz AMD Jaguar CPU + 1.31 TFLOPS GCN GPU inside a sandboxed UWP Edge process (~1 GB hard RAM ceiling) translating WebGL2 via ANGLE → Direct3D 11 (`FXC`). Every contributor MUST stay inside these limits:
- **Total scene draw calls:** `< 90` (Wren helicopter budget: `<= 22` draw calls; Neon architecture + water + sky: `<= 65` draw calls)
- **Total triangles:** `< 35,000` (Wren helicopter budget: `<= 10,000` tris)
- **Total uncompressed GPU VRAM:** `< 35 MB`
- **Materials:** `MeshStandardMaterial`, `MeshBasicMaterial`, or tiny loop-free `ShaderMaterial` ONLY. **STRICTLY ZERO `MeshPhysicalMaterial` (clearcoat/transmission), ZERO `.hdr` / `HDRLoader` / `HalfFloatType` textures, ZERO raymarching loops.**
- **Texture size caps:** Panorama `<= 1536×768` JPG, surface textures `<= 512×512` JPG.
- **No Edge button hijacking:** Leave Xbox **Menu (`≡`)** and **View** buttons untouched for Edge.

---

## Coordinate System & World Geometry (Exact Lock)
- Right-handed Three.js coordinates (`Y` up, `1 unit = 1 meter`).
- **Water surface plane:** `Y = 0.0` (exact!).
- **Pool basin interior:** `X ∈ [-6.0, +6.0]` (12 m wide), `Z ∈ [-3.5, +3.5]` (7 m front-to-back), floor at `Y = -2.10`.
- **Infinity edge lip:** North edge at `Z = -3.5`, coping top `Y = +0.06`, overlooking open city skyline toward `-Z`!
- **Walkable concrete rooftop deck:** Surrounds pool on South (`Z ∈ [+3.5, +7.5]`), West (`X ∈ [-9.5, -6.0]`), and East (`X ∈ [+6.0, +9.5]`) at deck elevation `Y = +0.12`, with low glass railing on the outer edges.
- **Player spawn:** Poolside or chest-deep in pool facing North (`-Z`, toward the infinity lip and open skyline gap where the helicopter circles & hovers).
- **Helicopter hover sweet spot (eye-to-eye close pass):** `X ≈ 0.0`, `Y ≈ 2.2`, `Z ≈ -8.2` (just past the infinity lip, nose angled slightly toward viewer, skids clear above coping, open dark skyline gap directly behind it).
- **Helicopter patrol orbit:** Elliptical sweep around `Z ∈ [-18, -7]`, `X ∈ [-14, +14]`, `Y ∈ [3.4, 7.5]` so it stays dramatic in view from the pool!

---

## Collision-Proof File Ownership (One Writer Per Folder)

### 1. Neon (Filament) Owns:
- `index.html`, `styles.css`, `SCHEMA.md`
- `lib/three.module.min.js`, `lib/three.core.min.js` (Three.js r185 local bundle)
- `neon/environment.js` — Rooftop deck, dark slate coping, infinity spillover lip, mosaic pool basin, chrome ladder, recessed cyan underwater lamps, crimson-amber coping accent strip, glass balustrade, architectural loungers/planters, and 360° skyline sky-dome (loads `wren/sky_pano.jpg` when present in `wren/READY.json`, else `fallback/sky_pano.jpg`).
- `neon/water.js` — Lean single-pass `ShaderMaterial` animated water surface (viewed from BOTH above with Fresnel sky reflection + searchlight glints + radial rotor downwash ripples, AND below with Snell's window + turquoise shimmer), plus pool-floor scrolling caustics + rising underwater bubble particles. Compiles in `< 20 ms` on D3D11.
- `neon/main.js` — Staged frame-yielding boot, Xbox controller + keyboard/mouse controls, deck/pool/underwater locomotion, smooth waterline meniscus & underwater fog transition, live unclamped FPS/draw-call telemetry, `webglcontextlost` recovery, and dynamic loader for `wren/READY.json` (falling back to `fallback/` only if missing at cutoff).
- `fallback/` — Lightweight stand-in `helicopter.js`, `audio.js`, `sky_pano.jpg`, `metal_plate.jpg` so the scene runs standalone during build; NEVER overwrites `wren/`.

### 2. Wren (Skylark) Owns (`wren/` ONLY):
- `wren/helicopter.js` — ES module exporting:
  ```js
  export function createHelicopter(THREE, { metalTextureUrl })
  // Returns:
  // {
  //   group: THREE.Group,
  //   update(dt, elapsedSec, state): void,
  //     // state = { mode: 'patrol' | 'hover' | 'sweep', playerPos: THREE.Vector3, camY: number, searchlightLocked: boolean }
  //   getWorldPosition(targetVec3): THREE.Vector3,
  //   getSearchlightOrigin(targetVec3): THREE.Vector3,
  //   getSearchlightTarget(targetVec3): THREE.Vector3,
  //   getRotorIntensity(): number, // 0..1 (drives Neon's water downwash waves & spray!)
  //   getMode(): string
  // }
  ```
  - Must use `MeshStandardMaterial` / `MeshBasicMaterial` / tiny loop-free additive `ShaderMaterial` (for volumetric searchlight cone + spotlight splash disc on water/deck).
  - Include sculpted fuselage (mapped with `metalTextureUrl`), dark cockpit glass + subtle warm interior instrument glow + pilot silhouettes, spinning main rotor blades + motion-blur rotor disc, tail boom + tail rotor, landing skids, red/green nav lights + blinking anti-collision beacon, articulating xenon nose searchlight + volumetric cone!
- `wren/audio.js` — ES module exporting:
  ```js
  export function createMidnightAudio()
  // Returns:
  // {
  //   unlock(): void,
  //   setMuted(muted: boolean): void,
  //   isMuted(): boolean,
  //   triggerBreach(goingUnderwater: boolean): void,
  //   update(dt, params): void
  //     // params = {
  //     //   camY: number,          // < 0 underwater, >= 0 air
  //     //   headPos: THREE.Vector3,
  //     //   headForward: THREE.Vector3,
  //     //   headUp: THREE.Vector3,
  //     //   heliPos: THREE.Vector3,
  //     //   rotorIntensity: number // 0..1
  //     // }
  // }
  ```
  - 100% Web Audio (procedural dry-mono / tiny buffers — zero large WAVs!).
  - Spatial 3D `PannerNode` (`HRTF` or clean equalpower fallback) placing rotor thump + blade slap + turbine whine at `heliPos`.
  - Night rooftop air + gentle pool water lap above `Y = 0`; hushed sub-surface underwater resonance below `Y = 0`.
  - Crisp `BiquadFilterNode` transition (`~320 Hz` submerged ↔ `18,000 Hz` open night air) + tactile splash/breach burst the instant `camY` crosses `0.0`!
- `wren/sky_pano.jpg` — Seamless horizontal 360° midnight skyline (`1536×768` JPG, `< 350 KB`, horizon at `v = 0.50`, open dark sky gap behind `-Z` hover zone so the helicopter silhouette reads cleanly!).
- `wren/metal_plate.jpg` — Subtle dark riveted/brushed wet aircraft fuselage texture (`512×512` JPG, `< 120 KB`).
- `wren/READY.json` — Written **LAST** once all `wren/` files are saved and verified:
  ```json
  {
    "version": "1.0",
    "author": "Wren (Skylark)",
    "helicopterModule": "wren/helicopter.js",
    "audioModule": "wren/audio.js",
    "skyPano": "wren/sky_pano.jpg",
    "metalPlate": "wren/metal_plate.jpg",
    "notes": "..."
  }
  ```

---

## Xbox Controller Bindings (Shared Reference)
| Input | Action |
|---|---|
| Left Stick / WASD | Walk deck / swim pool |
| Right Stick / Mouse Drag | 360° Free Look |
| `LT` / `RT` (or `Q` / `E`) | Smooth Dive / Surface elevation |
| `A` (or `Space`) | Quick Dive / Breach Surface toggle |
| `X` (or `H`) | Summon Close Hover Pass / Resume Patrol |
| `Y` (or `C`) | Cycle Camera Viewpoints (Waterline / Submerged / Deck / Overlook) |
| `LB` / `RB` | Toggle HUD Quiet / Mute Audio |
| `Menu (≡)` / `View` | Reserved strictly for Xbox Edge |
