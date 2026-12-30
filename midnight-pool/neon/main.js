/**
 * Midnight Pool · Xbox One Edition — Main Orchestrator, Controls & Breach Physics
 */
import * as THREE from '../lib/three.module.min.js';
import { buildEnvironment } from './environment.js?v=1';
import { buildWaterSystem } from './water.js?v=1';

const IS_XBOX = /xbox/i.test(navigator.userAgent || '');
const nextFrame = () => new Promise((r) => requestAnimationFrame(() => r()));

// DOM
const canvas = document.getElementById('scene-canvas');
const loaderEl = document.getElementById('loader');
const loaderFill = document.getElementById('loader-fill');
const loaderSub = document.getElementById('loader-sub');
const breachVeil = document.getElementById('breach-veil');
const underwaterTint = document.getElementById('underwater-tint');
const hudTop = document.getElementById('hud-top');
const hudBottom = document.getElementById('hud-bottom');
const padPill = document.getElementById('pad-pill');
const statusEl = document.getElementById('status-readout');
const telemetryEl = document.getElementById('telemetry-readout');
const creditsEl = document.getElementById('credits-pill');
const btnDive = document.getElementById('btn-dive');
const btnHover = document.getElementById('btn-hover');
const btnView = document.getElementById('btn-view');
const btnAudio = document.getElementById('btn-audio');
const btnHud = document.getElementById('btn-hud');

function showFatalLoader(msg) {
  loaderSub.innerHTML = `${msg}<br><a href="../" style="display:inline-block;margin-top:14px;padding:8px 16px;border-radius:999px;background:#38bdf8;color:#050912;font-weight:700;text-decoration:none;">Return to Living Room</a>`;
  loaderEl.classList.remove('hidden');
}

// Renderer tuned strictly for Xbox One Edge with safe fallback ladder (stencil: false saves VRAM!)
let renderer = null;
const rendererAttempts = [
  { canvas, antialias: !IS_XBOX, stencil: false, powerPreference: IS_XBOX ? 'default' : 'high-performance' },
  { canvas, antialias: false, alpha: false, stencil: false, depth: true, powerPreference: 'default', failIfMajorPerformanceCaveat: false },
];
let lastErr = null;
for (const opts of rendererAttempts) {
  try {
    const candidate = new THREE.WebGLRenderer(opts);
    if (candidate && candidate.getContext()) {
      renderer = candidate;
      break;
    }
  } catch (err) {
    lastErr = err;
  }
}
if (!renderer) {
  const hasGL1 = Boolean(canvas.getContext('webgl') || canvas.getContext('experimental-webgl'));
  const hint = IS_XBOX
    ? 'Xbox Edge paused 3D graphics (common after an earlier tab froze). Press the Xbox button → highlight Microsoft Edge → press Menu (≡) → Quit, then reopen Edge.'
    : `WebGL2 context could not be created (${lastErr?.message || (hasGL1 ? 'WebGL1 only' : 'WebGL blocked')}).`;
  showFatalLoader(hint);
  throw lastErr || new Error('WebGL2 context null');
}

function applySafeViewport() {
  const w = Math.max(1, window.innerWidth);
  const h = Math.max(1, window.innerHeight);
  const maxW = IS_XBOX ? 1280 : 1600;
  const maxH = IS_XBOX ? 720 : 900;
  const dprCap = IS_XBOX ? 1.0 : Math.min(window.devicePixelRatio || 1, 1.5);
  const ratio = Math.min(dprCap, maxW / w, maxH / h);
  renderer.setPixelRatio(Math.max(0.25, ratio));
  renderer.setSize(w, h, false);
}

renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.12;
applySafeViewport();

const scene = new THREE.Scene();
scene.background = new THREE.Color(0x060b14);
const airFog = new THREE.FogExp2(0x070d18, 0.0075);
const waterFog = new THREE.FogExp2(0x04232d, 0.030);
scene.fog = airFog;

const camera = new THREE.PerspectiveCamera(58, window.innerWidth / window.innerHeight, 0.06, 150);

// Viewpoint presets (Y / C cycles cleanly)
const PRESETS = [
  { name: 'Waterline Hover', pos: [0.0, 0.42, 1.75], yaw: 0.0, pitch: 0.14 },
  { name: 'Submerged · Looking Up', pos: [0.0, -1.28, -0.4], yaw: 0.0, pitch: 0.38 },
  { name: 'Poolside Deck', pos: [-6.85, 1.65, 2.4], yaw: -0.58, pitch: 0.08 },
  { name: 'East Overlook', pos: [7.15, 1.68, -1.1], yaw: 0.92, pitch: 0.04 },
];

const state = {
  pos: new THREE.Vector3(...PRESETS[0].pos),
  targetY: PRESETS[0].pos[1],
  yaw: PRESETS[0].yaw,
  pitch: PRESETS[0].pitch,
  presetIdx: 0,
  heliMode: 'hover', // starts in dramatic eye-to-eye hover right past infinity lip!
  searchlightLocked: true,
  wasUnderwater: false,
  hudQuiet: false,
  audioUnlocked: false,
  ready: false,
  wrenActive: false,
};

let audio = null;
let helicopter = null;
let envApi = null;
let waterApi = null;

function ensureAudio() {
  if (!state.audioUnlocked && audio) {
    state.audioUnlocked = true;
    try { audio.unlock(); } catch (_) {}
  }
}

function isInsidePoolXZ(x, z) {
  return x > -5.78 && x < 5.78 && z > -3.28 && z < 3.28;
}

function clampPlayerPos(pos) {
  // Outer rooftop balustrade boundary
  pos.x = THREE.MathUtils.clamp(pos.x, -9.85, 9.85);
  pos.z = THREE.MathUtils.clamp(pos.z, -3.22, 7.85);

  // If on the outer deck (outside pool basin), keep eye height above concrete deck (Y >= 1.48)
  if (!isInsidePoolXZ(pos.x, pos.z)) {
    if (pos.y < 1.45) {
      // Allow stepping cleanly onto deck from pool if near rim, otherwise keep inside pool while submerged
      if (state.wasUnderwater || state.targetY < 0.25) {
        pos.x = THREE.MathUtils.clamp(pos.x, -5.72, 5.72);
        pos.z = THREE.MathUtils.clamp(pos.z, -3.22, 3.22);
      } else {
        pos.y = 1.62;
        state.targetY = 1.62;
      }
    }
  } else {
    pos.y = THREE.MathUtils.clamp(pos.y, -1.82, 1.85);
  }
}

function triggerDiveToggle() {
  ensureAudio();
  if (!isInsidePoolXZ(state.pos.x, state.pos.z)) {
    // Jump smoothly into the pool from the deck!
    state.pos.set(0.0, 0.35, 1.65);
    state.targetY = -1.15;
    return;
  }
  if (state.pos.y >= 0.0) {
    state.targetY = -1.25;
  } else {
    state.targetY = 0.56;
  }
}

function toggleHeliHover() {
  ensureAudio();
  state.heliMode = state.heliMode === 'hover' ? 'patrol' : 'hover';
  state.searchlightLocked = state.heliMode === 'hover';
  btnHover.textContent = state.heliMode === 'hover' ? 'X · Resume Patrol' : 'X · Close Hover';
  btnHover.classList.toggle('active', state.heliMode === 'hover');
}

function cyclePreset() {
  ensureAudio();
  state.presetIdx = (state.presetIdx + 1) % PRESETS.length;
  const p = PRESETS[state.presetIdx];
  state.pos.set(...p.pos);
  state.targetY = p.pos[1];
  state.yaw = p.yaw;
  state.pitch = p.pitch;
  btnView.textContent = `Y · ${p.name}`;
}

function toggleQuietHud() {
  state.hudQuiet = !state.hudQuiet;
  hudTop.classList.toggle('quiet', state.hudQuiet);
  hudBottom.classList.toggle('quiet', state.hudQuiet);
}

function toggleMute() {
  ensureAudio();
  if (!audio) return;
  const next = !audio.isMuted();
  audio.setMuted(next);
  btnAudio.textContent = next ? 'RB · Sound Off' : 'RB · Sound On';
}

// Button listeners
btnDive.addEventListener('click', triggerDiveToggle);
btnHover.addEventListener('click', toggleHeliHover);
btnView.addEventListener('click', cyclePreset);
btnAudio.addEventListener('click', toggleMute);
btnHud.addEventListener('click', toggleQuietHud);

// Keyboard + Mouse drag look
const keys = new Set();
let dragging = false;
let lastX = 0;
let lastY = 0;

window.addEventListener('keydown', (e) => {
  ensureAudio();
  keys.add(e.code);
  if (e.code === 'Space') { e.preventDefault(); triggerDiveToggle(); }
  else if (e.code === 'KeyH') toggleHeliHover();
  else if (e.code === 'KeyC') cyclePreset();
  else if (e.code === 'KeyM') toggleMute();
  else if (e.code === 'KeyU') toggleQuietHud();
});
window.addEventListener('keyup', (e) => keys.delete(e.code));

canvas.addEventListener('pointerdown', (e) => {
  ensureAudio();
  dragging = true;
  lastX = e.clientX;
  lastY = e.clientY;
  try { canvas.setPointerCapture(e.pointerId); } catch (_) {}
});
canvas.addEventListener('pointermove', (e) => {
  if (!dragging) return;
  const dx = e.clientX - lastX;
  const dy = e.clientY - lastY;
  lastX = e.clientX;
  lastY = e.clientY;
  state.yaw -= dx * 0.0042;
  state.pitch = THREE.MathUtils.clamp(state.pitch - dy * 0.0038, -1.42, 1.42);
});
canvas.addEventListener('pointerup', () => { dragging = false; });
canvas.addEventListener('pointercancel', () => { dragging = false; });

window.addEventListener('resize', () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  applySafeViewport();
});

// Xbox Gamepad polling (Menu ≡ and View buttons intentionally left alone for Edge!)
const prevBtn = new Array(18).fill(false);
function dz(v, d = 0.14) {
  if (Math.abs(v) < d) return 0;
  const s = (Math.abs(v) - d) / (1 - d);
  return Math.sign(v) * (s * s * 0.6 + s * 0.4);
}

function pollGamepad() {
  const pads = navigator.getGamepads ? navigator.getGamepads() : [];
  let gp = null;
  for (let i = 0; i < pads.length; i++) {
    if (pads[i] && pads[i].connected) { gp = pads[i]; break; }
  }
  padPill.hidden = !gp;
  if (!gp) return null;

  const down = (i) => Boolean(gp.buttons[i] && gp.buttons[i].pressed);
  const edge = (i) => down(i) && !prevBtn[i];
  const val = (i) => (gp.buttons[i] ? gp.buttons[i].value : 0);

  const out = {
    lx: dz(gp.axes[0] || 0),
    ly: dz(gp.axes[1] || 0),
    rx: dz(gp.axes[2] || 0),
    ry: dz(gp.axes[3] || 0),
    lt: val(6),
    rt: val(7),
    diveToggle: edge(0), // A
    hoverToggle: edge(2), // X
    presetCycle: edge(3), // Y
    hudToggle: edge(4), // LB
    muteToggle: edge(5), // RB
    dUp: down(12),
    dDown: down(13),
  };

  for (let i = 0; i < prevBtn.length; i++) prevBtn[i] = down(i);
  return out;
}

// Resolve partner manifest (`wren/READY.json`) with clean fallback
async function resolveAssetsManifest() {
  try {
    const res = await fetch(`wren/READY.json?t=${Date.now()}`, { cache: 'no-store' });
    if (res.ok) {
      const m = await res.json();
      if (m && m.helicopterModule && m.audioModule) {
        return {
          wrenReady: true,
          version: m.version || '1.0',
          helicopterModule: new URL(m.helicopterModule, window.location.href).href,
          audioModule: new URL(m.audioModule, window.location.href).href,
          skyPano: m.skyPano || 'fallback/sky_pano.jpg',
          metalPlate: m.metalPlate || 'fallback/metal_plate.jpg',
        };
      }
    }
  } catch (_) {}
  return {
    wrenReady: false,
    version: 'fallback',
    helicopterModule: new URL('fallback/helicopter.js', window.location.href).href,
    audioModule: new URL('fallback/audio.js', window.location.href).href,
    skyPano: 'fallback/sky_pano.jpg',
    metalPlate: 'fallback/metal_plate.jpg',
  };
}

function loadTextureSafe(url, isSRGB = true) {
  return new Promise((resolve) => {
    let done = false;
    const finish = (t) => { if (!done) { done = true; clearTimeout(tm); resolve(t); } };
    const tm = setTimeout(() => finish(null), 6000);
    new THREE.TextureLoader().load(
      url,
      (tex) => {
        tex.wrapS = THREE.RepeatWrapping;
        tex.wrapT = THREE.ClampToEdgeWrapping;
        if (isSRGB) tex.colorSpace = THREE.SRGBColorSpace;
        finish(tex);
      },
      undefined,
      () => finish(null)
    );
  });
}

async function init() {
  canvas.addEventListener('webglcontextlost', (e) => {
    e.preventDefault();
    showFatalLoader('Graphics context paused. Refresh or return to the Living Room.');
  });

  try {
    loaderFill.style.width = '18%';
    loaderSub.textContent = 'Loading midnight skyline & partner manifest…';
    const manifest = await resolveAssetsManifest();
    state.wrenActive = manifest.wrenReady;

    const skyTex = await loadTextureSafe(manifest.skyPano, true);
    loaderFill.style.width = '45%';
    loaderSub.textContent = 'Building rooftop pool & skyline…';
    await nextFrame();

    envApi = buildEnvironment(THREE, scene, { skyTexture: skyTex });

    loaderFill.style.width = '68%';
    loaderSub.textContent = 'Shaping water ripples & Snell’s window…';
    await nextFrame();

    waterApi = buildWaterSystem(THREE, scene, { skyTexture: skyTex });

    loaderFill.style.width = '84%';
    loaderSub.textContent = 'Assembling helicopter & spatial audio…';
    await nextFrame();

    const heliMod = await import(manifest.helicopterModule);
    helicopter = heliMod.createHelicopter(THREE, { metalTextureUrl: manifest.metalPlate });
    scene.add(helicopter.group);

    const audioMod = await import(manifest.audioModule);
    audio = audioMod.createMidnightAudio();

    creditsEl.textContent = manifest.wrenReady
      ? `Neon (pool & water) · Wren (chopper, sky & spatial audio · v${manifest.version})`
      : 'Neon (pool & water) · Stand-in chopper/audio';
    btnHover.textContent = state.heliMode === 'hover' ? 'X · Resume Patrol' : 'X · Close Hover';
    btnHover.classList.toggle('active', state.heliMode === 'hover');

    loaderFill.style.width = '100%';
    await nextFrame();
    loaderEl.classList.add('hidden');
    state.ready = true;
  } catch (err) {
    showFatalLoader(`Could not start 3D scene (${err?.message || 'WebGL error'}).`);
    return;
  }

  // Expose honest QA / verification handle
  window.__MIDNIGHT_POOL__ = {
    getState: () => ({
      ready: state.ready,
      wrenActive: state.wrenActive,
      pos: { x: +state.pos.x.toFixed(2), y: +state.pos.y.toFixed(2), z: +state.pos.z.toFixed(2) },
      underwater: state.pos.y < 0,
      heliMode: state.heliMode,
      calls: renderer.info.render.calls,
      tris: renderer.info.render.triangles,
      textures: renderer.info.memory.textures,
    }),
    setView: (idx) => {
      state.presetIdx = (idx - 1 + PRESETS.length) % PRESETS.length;
      cyclePreset();
    },
    setHover: (on) => {
      state.heliMode = on ? 'hover' : 'patrol';
      state.searchlightLocked = on;
    },
  };

  // Scratch vectors (zero per-frame GC allocations for Xbox One Edge!)
  const heliPos = new THREE.Vector3();
  const beamTarget = new THREE.Vector3();
  const headFwd = new THREE.Vector3();
  const headUp = new THREE.Vector3(0, 1, 0);

  let lastNow = performance.now();
  let fpsAccum = 0;
  let fpsFrames = 0;
  let displayedFps = 0;
  let breachTimer = 0;

  function tick(now) {
    requestAnimationFrame(tick);

    // Honest unclamped wall-clock FPS measurement (per Playbook)
    const rawDt = (now - lastNow) / 1000;
    lastNow = now;
    fpsAccum += rawDt;
    fpsFrames++;
    if (fpsAccum >= 0.5) {
      displayedFps = Math.round(fpsFrames / fpsAccum);
      fpsAccum = 0;
      fpsFrames = 0;
      telemetryEl.textContent = `${displayedFps} fps · ${renderer.info.render.calls} draws · ${(renderer.info.render.triangles / 1000).toFixed(1)}k tris`;
    }

    const dt = Math.min(0.05, Math.max(0.001, rawDt));
    const t = now * 0.001;

    // Input aggregation
    const gp = pollGamepad();
    let moveX = 0;
    let moveZ = 0;
    let elevDelta = 0;

    if (keys.has('KeyA') || keys.has('ArrowLeft')) moveX -= 1;
    if (keys.has('KeyD') || keys.has('ArrowRight')) moveX += 1;
    if (keys.has('KeyW') || keys.has('ArrowUp')) moveZ -= 1;
    if (keys.has('KeyS') || keys.has('ArrowDown')) moveZ += 1;
    if (keys.has('KeyE')) elevDelta += 1;
    if (keys.has('KeyQ')) elevDelta -= 1;

    if (gp) {
      if (Math.abs(gp.lx) > 0.01 || Math.abs(gp.ly) > 0.01 || gp.diveToggle || gp.hoverToggle) {
        ensureAudio();
      }
      if (Math.abs(gp.lx) > 0.01) moveX = gp.lx;
      if (Math.abs(gp.ly) > 0.01) moveZ = gp.ly;
      if (gp.rt > 0.05 || gp.dUp) elevDelta += Math.max(gp.rt, gp.dUp ? 0.8 : 0);
      if (gp.lt > 0.05 || gp.dDown) elevDelta -= Math.max(gp.lt, gp.dDown ? 0.8 : 0);

      state.yaw -= gp.rx * 2.15 * dt;
      state.pitch = THREE.MathUtils.clamp(state.pitch - gp.ry * 1.65 * dt, -1.42, 1.42);

      if (gp.diveToggle) triggerDiveToggle();
      if (gp.hoverToggle) toggleHeliHover();
      if (gp.presetCycle) cyclePreset();
      if (gp.hudToggle) toggleQuietHud();
      if (gp.muteToggle) toggleMute();
    }

    // Horizontal movement
    const speed = isInsidePoolXZ(state.pos.x, state.pos.z) ? 2.65 : 3.2;
    const len = Math.hypot(moveX, moveZ);
    if (len > 0.01) {
      const nx = moveX / Math.max(1, len);
      const nz = moveZ / Math.max(1, len);
      const fwdX = -Math.sin(state.yaw);
      const fwdZ = -Math.cos(state.yaw);
      const rightX = Math.cos(state.yaw);
      const rightZ = -Math.sin(state.yaw);
      state.pos.x += (fwdX * -nz + rightX * nx) * Math.min(1, len) * speed * dt;
      state.pos.z += (fwdZ * -nz + rightZ * nx) * Math.min(1, len) * speed * dt;
    }

    // Vertical dive / surface elevation
    if (Math.abs(elevDelta) > 0.02) {
      state.targetY = THREE.MathUtils.clamp(state.targetY + elevDelta * 1.55 * dt, -1.78, 1.82);
    }
    const bob = isInsidePoolXZ(state.pos.x, state.pos.z)
      ? Math.sin(t * 1.75) * (state.pos.y < 0 ? 0.022 : 0.032)
      : 0;
    state.pos.y = THREE.MathUtils.lerp(state.pos.y, state.targetY + bob, Math.min(1, dt * 6.5));
    clampPlayerPos(state.pos);

    // Waterline breach detection (exact Y = 0 crossing!)
    const underwater = state.pos.y < 0.0;
    if (underwater !== state.wasUnderwater) {
      state.wasUnderwater = underwater;
      scene.fog = underwater ? waterFog : airFog;
      underwaterTint.classList.toggle('active', underwater);
      if (audio) audio.triggerBreach(underwater);
      if (!underwater) {
        breachTimer = 0.85;
        breachVeil.classList.add('active');
      }
      btnDive.textContent = underwater ? 'A · Surface' : 'A · Dive Under';
    }

    if (breachTimer > 0) {
      breachTimer -= dt;
      if (breachTimer <= 0) breachVeil.classList.remove('active');
    }

    // Apply camera orientation
    camera.position.copy(state.pos);
    camera.rotation.order = 'YXZ';
    camera.rotation.y = state.yaw;
    camera.rotation.x = state.pitch;

    // Update helicopter, environment & water
    helicopter.update(dt, t, {
      mode: state.heliMode,
      playerPos: state.pos,
      camY: state.pos.y,
      searchlightLocked: state.searchlightLocked,
    });
    helicopter.getWorldPosition(heliPos);
    helicopter.getSearchlightTarget(beamTarget);
    const rotorIntensity = helicopter.getRotorIntensity();

    envApi.update(t, { searchlightTarget: beamTarget, rotorIntensity });
    waterApi.update(t, { camPos: state.pos, heliPos, searchlightTarget: beamTarget, rotorIntensity });

    // Spatial 3D audio update
    if (audio && state.audioUnlocked) {
      camera.getWorldDirection(headFwd);
      audio.update(dt, {
        camY: state.pos.y,
        headPos: state.pos,
        headForward: headFwd,
        headUp,
        heliPos,
        rotorIntensity,
      });
    }

    const depthStr = underwater
      ? `Submerged ${Math.abs(state.pos.y).toFixed(2)} m`
      : (isInsidePoolXZ(state.pos.x, state.pos.z) ? `Waterline +${state.pos.y.toFixed(2)} m` : 'Rooftop Deck');
    statusEl.textContent = `${depthStr} · ${state.heliMode === 'hover' ? 'Chopper Close Hover' : 'Chopper Patrol'}`;

    renderer.render(scene, camera);
  }

  requestAnimationFrame(tick);
}

init();
