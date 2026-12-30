import * as THREE from '../lib/three.module.min.js';
import { buildConservatory } from './room.js?v=2';
import { buildPropsAndFoliage, buildExplorer } from './props.js?v=2';
import { createConservatoryAudio } from './audio.js?v=2';

const IS_XBOX = /xbox/i.test(navigator.userAgent || '');
const nextFrame = () => new Promise((r) => requestAnimationFrame(() => r()));

const TEXTURE_KEYS = [
  'stone_wall',
  'oak_planks',
  'terracotta',
  'wood_table',
  'cast_iron',
  'rug',
  'leather',
  'trough_stone',
];

const ROOM_BOUNDS = { minX: -3.72, maxX: 3.72, minZ: -3.96, maxZ: 3.98 };
const CAM_BOUNDS = { minX: -3.86, maxX: 3.86, minZ: -4.16, maxZ: 4.16, minY: 0.45, maxY: 4.75 };
const PLAYER_RADIUS = 0.34;
const TROUGH_POS = new THREE.Vector3(3.05, 0.72, 0.75);

// DOM references
const canvas = document.getElementById('scene-canvas');
const loaderEl = document.getElementById('loader');
const loaderFill = document.getElementById('loader-fill');
const hudTop = document.getElementById('hud-top');
const gamepadPill = document.getElementById('gamepad-pill');
const btnCamera = document.getElementById('btn-camera');
const btnCameraLabel = document.getElementById('btn-camera-label');
const btnConcept = document.getElementById('btn-concept');
const btnAudio = document.getElementById('btn-audio');
const btnAudioLabel = document.getElementById('btn-audio-label');
const btnHelp = document.getElementById('btn-help');
const zoomIndicator = document.getElementById('zoom-indicator');
const interactPrompt = document.getElementById('interact-prompt');
const interactPromptText = document.getElementById('interact-prompt-text');
const inspectCard = document.getElementById('inspect-card');
const inspectTitle = document.getElementById('inspect-title');
const inspectDetail = document.getElementById('inspect-detail');
const inspectClose = document.getElementById('inspect-close');
const conceptModal = document.getElementById('concept-modal');
const conceptClose = document.getElementById('concept-close');
const helpModal = document.getElementById('help-modal');
const helpClose = document.getElementById('help-close');
const qHigh = document.getElementById('q-high');
const qBalanced = document.getElementById('q-balanced');
const touchControls = document.getElementById('touch-controls');
const touchStickBase = document.getElementById('touch-stick-base');
const touchStickKnob = document.getElementById('touch-stick-knob');

// Renderer setup (Photoreal ACES Filmic + lean Xbox-Edge-safe shadows)
const renderer = new THREE.WebGLRenderer({
  canvas,
  antialias: !IS_XBOX,
  powerPreference: 'high-performance',
});
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.08;
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFShadowMap;
if (IS_XBOX) {
  // Bake static skylight/arch shadows once, and only refresh periodically while walking
  renderer.shadowMap.autoUpdate = false;
  renderer.shadowMap.needsUpdate = true;
}

let qualityMode = IS_XBOX ? 'balanced' : 'high';
function applyQuality(mode) {
  qualityMode = mode;
  const maxDpr = IS_XBOX ? 1.0 : (mode === 'high' ? 1.5 : 1.0);
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, maxDpr));
  renderer.setSize(window.innerWidth, window.innerHeight, false);
  qHigh.classList.toggle('active', mode === 'high');
  qBalanced.classList.toggle('active', mode === 'balanced');
}
applyQuality(qualityMode);

// Scene & Camera
const scene = new THREE.Scene();
scene.background = new THREE.Color(0xcab596);
scene.fog = new THREE.FogExp2(0xd8c3a0, 0.0115);

const camera = new THREE.PerspectiveCamera(48, window.innerWidth / window.innerHeight, 0.08, 130);

// Audio manager
const audio = createConservatoryAudio();
let audioUnlocked = false;
function ensureAudioUnlocked() {
  if (!audioUnlocked) {
    audioUnlocked = true;
    try {
      audio.unlock();
    } catch (_) {
      // Safe fallback in headless browsers
    }
  }
}

// Progress tracker
let loadedAssets = 0;
const totalAssets = TEXTURE_KEYS.length * 3 + 2;
function bumpProgress(label) {
  loadedAssets++;
  const pct = Math.min(82, Math.round((loadedAssets / totalAssets) * 82));
  loaderFill.style.width = `${Math.max(10, pct)}%`;
  if (label) {
    const sub = loaderEl.querySelector('.loader-sub');
    if (sub) sub.textContent = label;
  }
}

// Build a lightweight LDR golden-hour sky environment map (avoids 1.5MB float HDR / HalfFloatType hangs on Xbox Edge)
function buildGoldenHourEnvMap() {
  try {
    const c = document.createElement('canvas');
    c.width = 256;
    c.height = 128;
    const ctx = c.getContext('2d');
    const g = ctx.createLinearGradient(0, 0, 0, 128);
    g.addColorStop(0.0, '#6a89a8');
    g.addColorStop(0.32, '#c8b496');
    g.addColorStop(0.52, '#f8d294');
    g.addColorStop(0.62, '#a8845c');
    g.addColorStop(1.0, '#3a2d21');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 256, 128);
    // Warm golden sun disk in upper east-northeast sky
    const sun = ctx.createRadialGradient(184, 46, 2, 184, 46, 44);
    sun.addColorStop(0.0, 'rgba(255, 246, 214, 1.0)');
    sun.addColorStop(0.35, 'rgba(255, 216, 148, 0.85)');
    sun.addColorStop(1.0, 'rgba(255, 200, 120, 0.0)');
    ctx.fillStyle = sun;
    ctx.fillRect(0, 0, 256, 128);

    const envCanvasTex = new THREE.CanvasTexture(c);
    envCanvasTex.mapping = THREE.EquirectangularReflectionMapping;
    envCanvasTex.colorSpace = THREE.SRGBColorSpace;
    const pmrem = new THREE.PMREMGenerator(renderer);
    const envRT = pmrem.fromEquirectangular(envCanvasTex);
    scene.environment = envRT.texture;
    scene.environmentIntensity = 0.72;
    pmrem.dispose();
    envCanvasTex.dispose();
  } catch (_) {
    // Graceful fallback: directional + hemisphere sunlight still illuminates the room cleanly
  }
}

// Load Poly Haven 512px PBR texture sets in gentle batches with per-file timeout so Edge never stalls
async function loadAllAssets() {
  const texLoader = new THREE.TextureLoader();
  const maxAniso = IS_XBOX ? 2 : Math.min(4, renderer.capabilities.getMaxAnisotropy());

  const loadTex = (url, isSRGB) =>
    new Promise((resolve) => {
      let settled = false;
      const done = (tex) => {
        if (settled) return;
        settled = true;
        clearTimeout(timer);
        bumpProgress();
        resolve(tex);
      };
      const timer = setTimeout(() => done(null), 6500);
      texLoader.load(
        url,
        (tex) => {
          tex.wrapS = THREE.RepeatWrapping;
          tex.wrapT = THREE.RepeatWrapping;
          tex.anisotropy = maxAniso;
          if (isSRGB) tex.colorSpace = THREE.SRGBColorSpace;
          done(tex);
        },
        undefined,
        () => done(null)
      );
    });

  const textures = {};
  const tasks = [];
  for (const key of TEXTURE_KEYS) {
    textures[key] = {};
    tasks.push(() => loadTex(`textures/${key}_diff.jpg?v=2`, true).then((t) => { textures[key].map = t; }));
    tasks.push(() => loadTex(`textures/${key}_nor_gl.jpg?v=2`, false).then((t) => { textures[key].normalMap = t; }));
    tasks.push(() => loadTex(`textures/${key}_arm.jpg?v=2`, false).then((t) => { textures[key].armMap = t; }));
  }

  // Run in batches of 6 and yield a frame between batches so Xbox Edge UI stays responsive
  for (let i = 0; i < tasks.length; i += 6) {
    await Promise.all(tasks.slice(i, i + 6).map((fn) => fn()));
    await nextFrame();
  }

  const skyTex = await loadTex('textures/exterior_sky_hd.jpg?v=2', true);
  if (skyTex) {
    skyTex.mapping = THREE.EquirectangularReflectionMapping;
    scene.background = skyTex;
    scene.backgroundBlurriness = 0.0;
    scene.backgroundIntensity = 1.04;
    if (scene.backgroundRotation) scene.backgroundRotation.y = 1.35;
  }

  buildGoldenHourEnvMap();
  bumpProgress();
  return textures;
}

// Player & Camera State (spawns matching concept.jpg composition!)
const state = {
  pos: new THREE.Vector3(-0.35, 0, 1.95),
  playerYaw: 0.08, // Facing north (-Z) slightly angled toward doors
  camYaw: 0.06,
  camPitch: 0.04,
  camMode: 'third', // 'third' | 'first'
  zoomAmount: 0, // 0..1 smooth focus zoom
  speed: 0,
  stepPhase: 0,
  activeInteractable: null,
  activeCardId: null,
  gamepadConnected: false,
  ready: false,
};

// Keyboard / Mouse / Touch input buffers
const keys = new Set();
let pointerDragging = false;
let lastPointerX = 0;
let lastPointerY = 0;
let mouseRightDown = false;
let wheelZoom = 0;
const touchMove = { x: 0, y: 0, id: null };
let touchLookId = null;
let touchLookLastX = 0;
let touchLookLastY = 0;

// Gamepad button edge detector
const prevButtons = new Array(20).fill(false);

function applyDeadzone(v, dz = 0.14) {
  if (Math.abs(v) < dz) return 0;
  const s = (Math.abs(v) - dz) / (1 - dz);
  return Math.sign(v) * (s * s * 0.65 + s * 0.35);
}

function readXboxGamepad() {
  const pads = navigator.getGamepads ? navigator.getGamepads() : [];
  let pad = null;
  for (const p of pads) {
    if (p && p.connected) {
      pad = p;
      break;
    }
  }
  if (!pad) {
    if (state.gamepadConnected) {
      state.gamepadConnected = false;
      gamepadPill.hidden = true;
    }
    return null;
  }

  if (!state.gamepadConnected) {
    state.gamepadConnected = true;
    gamepadPill.hidden = false;
  }

  const pressed = (idx) => Boolean(pad.buttons[idx] && pad.buttons[idx].pressed);
  const justPressed = (idx) => pressed(idx) && !prevButtons[idx];

  const lx = applyDeadzone(pad.axes[0] || 0, 0.15);
  const ly = applyDeadzone(pad.axes[1] || 0, 0.15);
  const rx = applyDeadzone(pad.axes[2] || 0, 0.14);
  const ry = applyDeadzone(pad.axes[3] || 0, 0.14);

  // D-pad fallback movement
  const dRight = pressed(15) ? 1 : 0;
  const dLeft = pressed(14) ? -1 : 0;
  const dDown = pressed(13) ? 1 : 0;
  const dUp = pressed(12) ? -1 : 0;

  const ltVal = pad.buttons[6] ? pad.buttons[6].value : 0;

  const out = {
    moveX: Math.abs(lx) > 0.01 ? lx : dRight + dLeft,
    moveY: Math.abs(ly) > 0.01 ? ly : dDown + dUp,
    lookX: rx,
    lookY: ry,
    slowStroll: pressed(4), // LB
    zoom: ltVal,
    interact: justPressed(0), // A
    back: justPressed(1), // B
    toggleQuality: justPressed(2), // X (works cleanly inside Controls modal!)
    toggleCam: justPressed(3), // Y
    dpadLeft: justPressed(14),
    dpadRight: justPressed(15),
    toggleConcept: justPressed(5), // RB
    toggleAudio: justPressed(8), // View / Back
    toggleHelp: justPressed(9), // Menu / Start
  };

  for (let i = 0; i < prevButtons.length; i++) {
    prevButtons[i] = pressed(i);
  }
  return out;
}

// Circle-vs-AABB collision solver so player glides smoothly around desk, trough, pots & crates
function resolveCollisions(pos, colliders) {
  pos.x = THREE.MathUtils.clamp(pos.x, ROOM_BOUNDS.minX, ROOM_BOUNDS.maxX);
  pos.z = THREE.MathUtils.clamp(pos.z, ROOM_BOUNDS.minZ, ROOM_BOUNDS.maxZ);

  for (let pass = 0; pass < 2; pass++) {
    for (const box of colliders) {
      const cx = THREE.MathUtils.clamp(pos.x, box.minX, box.maxX);
      const cz = THREE.MathUtils.clamp(pos.z, box.minZ, box.maxZ);
      const dx = pos.x - cx;
      const dz = pos.z - cz;
      const distSq = dx * dx + dz * dz;
      if (distSq < PLAYER_RADIUS * PLAYER_RADIUS) {
        const dist = Math.sqrt(distSq);
        if (dist > 0.0001) {
          const push = PLAYER_RADIUS - dist;
          pos.x += (dx / dist) * push;
          pos.z += (dz / dist) * push;
        } else {
          // Inside box center fallback: push along shallowest axis
          const dl = Math.abs(pos.x - box.minX);
          const dr = Math.abs(box.maxX - pos.x);
          const dt = Math.abs(pos.z - box.minZ);
          const db = Math.abs(box.maxZ - pos.z);
          const m = Math.min(dl, dr, dt, db);
          if (m === dl) pos.x = box.minX - PLAYER_RADIUS;
          else if (m === dr) pos.x = box.maxX + PLAYER_RADIUS;
          else if (m === dt) pos.z = box.minZ - PLAYER_RADIUS;
          else pos.z = box.maxZ + PLAYER_RADIUS;
        }
      }
    }
    pos.x = THREE.MathUtils.clamp(pos.x, ROOM_BOUNDS.minX, ROOM_BOUNDS.maxX);
    pos.z = THREE.MathUtils.clamp(pos.z, ROOM_BOUNDS.minZ, ROOM_BOUNDS.maxZ);
  }
}

// Smoothly pull 3rd-person camera inward along pivot->desired ray so it never clips walls OR interior props
function clampCameraInsideRoom(pivot, desired, colliders = []) {
  const dir = desired.clone().sub(pivot);
  let tMax = 1.0;

  if (dir.x < -0.0001) tMax = Math.min(tMax, (CAM_BOUNDS.minX - pivot.x) / dir.x);
  if (dir.x > 0.0001) tMax = Math.min(tMax, (CAM_BOUNDS.maxX - pivot.x) / dir.x);
  if (dir.z < -0.0001) tMax = Math.min(tMax, (CAM_BOUNDS.minZ - pivot.z) / dir.z);
  if (dir.z > 0.0001) tMax = Math.min(tMax, (CAM_BOUNDS.maxZ - pivot.z) / dir.z);
  if (dir.y < -0.0001) tMax = Math.min(tMax, (CAM_BOUNDS.minY - pivot.y) / dir.y);
  if (dir.y > 0.0001) tMax = Math.min(tMax, (CAM_BOUNDS.maxY - pivot.y) / dir.y);

  // Ray-vs-AABB slab check against solid tall props (desk, trough, crates) when camera dips below prop height
  const pad = 0.14;
  for (const box of colliders) {
    const minX = box.minX - pad;
    const maxX = box.maxX + pad;
    const minZ = box.minZ - pad;
    const maxZ = box.maxZ + pad;
    const maxY = 1.25;
    if (desired.y > maxY && pivot.y > maxY) continue;
    let tEnter = 0.0;
    let tExit = tMax;
    if (Math.abs(dir.x) < 1e-5) {
      if (pivot.x < minX || pivot.x > maxX) continue;
    } else {
      const tx1 = (minX - pivot.x) / dir.x;
      const tx2 = (maxX - pivot.x) / dir.x;
      tEnter = Math.max(tEnter, Math.min(tx1, tx2));
      tExit = Math.min(tExit, Math.max(tx1, tx2));
    }
    if (Math.abs(dir.z) < 1e-5) {
      if (pivot.z < minZ || pivot.z > maxZ) continue;
    } else {
      const tz1 = (minZ - pivot.z) / dir.z;
      const tz2 = (maxZ - pivot.z) / dir.z;
      tEnter = Math.max(tEnter, Math.min(tz1, tz2));
      tExit = Math.min(tExit, Math.max(tz1, tz2));
    }
    if (tExit >= Math.max(0.05, tEnter) && tEnter > 0.05 && tEnter < tMax) {
      tMax = Math.min(tMax, tEnter * 0.92);
    }
  }

  tMax = THREE.MathUtils.clamp(tMax, 0.16, 1.0);
  return pivot.clone().addScaledVector(dir, tMax);
}

// UI toggles
function isModalOpen() {
  return !conceptModal.hidden || !helpModal.hidden;
}

function setCameraMode(mode) {
  state.camMode = mode === 'first' ? 'first' : 'third';
  btnCameraLabel.textContent = state.camMode === 'first' ? '1st Person' : '3rd Person';
  btnCamera.classList.toggle('active', state.camMode === 'first');
}

function toggleConceptModal(force) {
  const show = force !== undefined ? force : conceptModal.hidden;
  conceptModal.hidden = !show;
  if (show) helpModal.hidden = true;
  btnConcept.classList.toggle('active', show);
}

function toggleHelpModal(force) {
  const show = force !== undefined ? force : helpModal.hidden;
  helpModal.hidden = !show;
  if (show) conceptModal.hidden = true;
  btnHelp.classList.toggle('active', show);
}

function showInspectCard(item) {
  state.activeCardId = item.id;
  inspectTitle.textContent = item.title || item.label;
  inspectDetail.textContent = item.detail || '';
  inspectCard.hidden = false;
}

function hideInspectCard() {
  state.activeCardId = null;
  inspectCard.hidden = true;
}

function toggleAudio() {
  ensureAudioUnlocked();
  const nextMuted = !audio.isMuted();
  audio.setMuted(nextMuted);
  btnAudioLabel.textContent = nextMuted ? 'Muted' : 'Sound On';
  btnAudio.classList.toggle('active', nextMuted);
}

// Bind DOM controls
btnCamera.addEventListener('click', () => {
  ensureAudioUnlocked();
  setCameraMode(state.camMode === 'third' ? 'first' : 'third');
});
btnConcept.addEventListener('click', () => {
  ensureAudioUnlocked();
  toggleConceptModal();
});
conceptClose.addEventListener('click', () => toggleConceptModal(false));
btnHelp.addEventListener('click', () => {
  ensureAudioUnlocked();
  toggleHelpModal();
});
helpClose.addEventListener('click', () => toggleHelpModal(false));
btnAudio.addEventListener('click', toggleAudio);
inspectClose.addEventListener('click', hideInspectCard);
qHigh.addEventListener('click', () => applyQuality('high'));
qBalanced.addEventListener('click', () => applyQuality('balanced'));

// Keyboard listeners
window.addEventListener('keydown', (e) => {
  if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(e.code)) {
    e.preventDefault();
  }
  ensureAudioUnlocked();
  keys.add(e.code);

  if (e.repeat) return;
  if (e.code === 'Escape') {
    if (!conceptModal.hidden) toggleConceptModal(false);
    else if (!helpModal.hidden) toggleHelpModal(false);
    else if (!inspectCard.hidden) hideInspectCard();
    else toggleHelpModal(true);
  } else if (e.code === 'KeyV') {
    if (!isModalOpen()) setCameraMode(state.camMode === 'third' ? 'first' : 'third');
  } else if (e.code === 'KeyC') {
    toggleConceptModal();
  } else if (e.code === 'KeyM') {
    toggleAudio();
  } else if (e.code === 'KeyE' || e.code === 'Enter') {
    if (!isModalOpen()) triggerActiveInteract();
  }
});

window.addEventListener('keyup', (e) => {
  keys.delete(e.code);
});

// Mouse look (drag OR pointer-lock optional) + Right-click focus zoom
canvas.addEventListener('contextmenu', (e) => e.preventDefault());
canvas.addEventListener('pointerdown', (e) => {
  ensureAudioUnlocked();
  if (e.pointerType === 'touch') {
    if (touchLookId === null) {
      touchLookId = e.pointerId;
      touchLookLastX = e.clientX;
      touchLookLastY = e.clientY;
    }
    return;
  }
  if (e.button === 2) {
    mouseRightDown = true;
    return;
  }
  if (e.button === 0) {
    pointerDragging = true;
    lastPointerX = e.clientX;
    lastPointerY = e.clientY;
  }
});

window.addEventListener('pointermove', (e) => {
  if (e.pointerType === 'touch') {
    if (e.pointerId === touchLookId) {
      const dx = e.clientX - touchLookLastX;
      const dy = e.clientY - touchLookLastY;
      touchLookLastX = e.clientX;
      touchLookLastY = e.clientY;
      state.camYaw -= dx * 0.0052;
      state.camPitch = THREE.MathUtils.clamp(state.camPitch - dy * 0.0042, -0.58, 0.78);
    }
    return;
  }
  if (pointerDragging && !isModalOpen()) {
    const dx = e.clientX - lastPointerX;
    const dy = e.clientY - lastPointerY;
    lastPointerX = e.clientX;
    lastPointerY = e.clientY;
    state.camYaw -= dx * 0.0042;
    const minP = state.camMode === 'first' ? -1.1 : -0.52;
    const maxP = state.camMode === 'first' ? 1.08 : 0.72;
    state.camPitch = THREE.MathUtils.clamp(state.camPitch - dy * 0.0036, minP, maxP);
  }
});

window.addEventListener('pointerup', (e) => {
  if (e.pointerId === touchLookId) touchLookId = null;
  if (e.button === 2) mouseRightDown = false;
  if (e.button === 0) pointerDragging = false;
});

canvas.addEventListener(
  'wheel',
  (e) => {
    e.preventDefault();
    wheelZoom = THREE.MathUtils.clamp(wheelZoom - e.deltaY * 0.0012, 0, 1);
  },
  { passive: false }
);

// Touch virtual stick for phones/tablets
if (window.matchMedia && window.matchMedia('(pointer: coarse)').matches) {
  touchControls.hidden = false;
  touchStickBase.addEventListener('pointerdown', (e) => {
    e.stopPropagation();
    ensureAudioUnlocked();
    touchMove.id = e.pointerId;
    touchStickBase.setPointerCapture(e.pointerId);
    updateTouchStick(e);
  });
  touchStickBase.addEventListener('pointermove', (e) => {
    if (e.pointerId === touchMove.id) updateTouchStick(e);
  });
  const resetStick = (e) => {
    if (e.pointerId === touchMove.id) {
      touchMove.id = null;
      touchMove.x = 0;
      touchMove.y = 0;
      touchStickKnob.style.transform = 'translate(-50%, -50%)';
    }
  };
  touchStickBase.addEventListener('pointerup', resetStick);
  touchStickBase.addEventListener('pointercancel', resetStick);
}

function updateTouchStick(e) {
  const rect = touchStickBase.getBoundingClientRect();
  const cx = rect.left + rect.width / 2;
  const cy = rect.top + rect.height / 2;
  const maxR = rect.width * 0.36;
  let dx = e.clientX - cx;
  let dy = e.clientY - cy;
  const len = Math.hypot(dx, dy);
  if (len > maxR) {
    dx = (dx / len) * maxR;
    dy = (dy / len) * maxR;
  }
  touchMove.x = dx / maxR;
  touchMove.y = dy / maxR;
  touchStickKnob.style.transform = `translate(calc(-50% + ${dx}px), calc(-50% + ${dy}px))`;
}

// Resize handler
window.addEventListener('resize', () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  applyQuality(qualityMode);
});

// Active scene references populated after load
let allColliders = [];
let allInteractables = [];
let roomApi = null;
let propsApi = null;
let explorerApi = null;

function triggerActiveInteract() {
  if (!state.activeInteractable) return;
  const item = state.activeInteractable;
  if (typeof item.onInteract === 'function') item.onInteract();
  if (item.audioKind) {
    try {
      audio.playInteract(item.audioKind);
    } catch (_) {}
  }
  showInspectCard(item);
}

// Smooth shortest-angle lerp
function lerpAngle(a, b, t) {
  let diff = ((b - a + Math.PI * 3) % (Math.PI * 2)) - Math.PI;
  return a + diff * t;
}

// Main boot (staged with frame yields + error recovery so Xbox Edge UI never freezes)
async function init() {
  const setLoaderStep = (pct, msg) => {
    loaderFill.style.width = `${pct}%`;
    const sub = loaderEl.querySelector('.loader-sub');
    if (sub && msg) sub.textContent = msg;
  };

  canvas.addEventListener('webglcontextlost', (e) => {
    e.preventDefault();
    const sub = loaderEl.querySelector('.loader-sub');
    if (sub) sub.textContent = 'WebGL graphics context was interrupted. Press Back or reload to retry.';
    loaderEl.classList.remove('hidden');
  });

  try {
    const textures = await loadAllAssets();

    setLoaderStep(86, 'Raising limestone arches & skylight…');
    await nextFrame();
    roomApi = buildConservatory(scene, textures);

    setLoaderStep(92, 'Placing ferns, brass desk & water trough…');
    await nextFrame();
    propsApi = buildPropsAndFoliage(scene, textures);

    setLoaderStep(96, 'Preparing explorer & camera…');
    await nextFrame();
    explorerApi = buildExplorer(textures);

    explorerApi.group.position.copy(state.pos);
    explorerApi.group.rotation.y = state.playerYaw;
    scene.add(explorerApi.group);

    allColliders = [...roomApi.colliders, ...propsApi.colliders];
    allInteractables = [...roomApi.interactables, ...propsApi.interactables];
  } catch (err) {
    const sub = loaderEl.querySelector('.loader-sub');
    if (sub) sub.textContent = `Could not start 3D scene (${err?.message || 'WebGL error'}). Use Back to return to Living Room.`;
    return;
  }

  // Expose QA & verification API for headless Chromium & Carbon's independent critique
  window.__SOLSTICE__ = {
    getState: () => ({
      ready: state.ready,
      pos: { x: +state.pos.x.toFixed(3), y: +state.pos.y.toFixed(3), z: +state.pos.z.toFixed(3) },
      playerYaw: +state.playerYaw.toFixed(3),
      camYaw: +state.camYaw.toFixed(3),
      camPitch: +state.camPitch.toFixed(3),
      camMode: state.camMode,
      zoomAmount: +state.zoomAmount.toFixed(2),
      surface: roomApi.floorSurfaceAt(state.pos.x, state.pos.z),
      activeInteractable: state.activeInteractable ? state.activeInteractable.id : null,
      interactables: allInteractables.map((it) => ({
        id: it.id,
        label: it.label,
        pos: { x: +it.pos.x.toFixed(2), y: +it.pos.y.toFixed(2), z: +it.pos.z.toFixed(2) },
      })),
      gamepadConnected: state.gamepadConnected,
      qualityMode,
      collidersCount: allColliders.length,
      renderCalls: renderer.info.render.calls,
      triangles: renderer.info.render.triangles,
    }),
    setCameraMode: (m) => setCameraMode(m),
    setZoom: (v) => {
      wheelZoom = THREE.MathUtils.clamp(v, 0, 1);
    },
    teleport: (x, z, camYaw = state.camYaw, camPitch = state.camPitch, playerYaw = camYaw) => {
      state.pos.set(x, 0, z);
      resolveCollisions(state.pos, allColliders);
      state.camYaw = camYaw;
      state.camPitch = camPitch;
      state.playerYaw = playerYaw;
      explorerApi.group.position.copy(state.pos);
      explorerApi.group.rotation.y = state.playerYaw;
    },
    triggerInteract: () => triggerActiveInteract(),
    toggleConcept: (v) => toggleConceptModal(v),
    toggleHelp: (v) => toggleHelpModal(v),
  };

  state.ready = true;
  loaderFill.style.width = '100%';
  loaderEl.classList.add('hidden');

  let lastTime = performance.now();
  let frameCount = 0;
  const smoothCamPos = new THREE.Vector3(-0.05, 1.65, 4.05);
  const smoothLookAt = new THREE.Vector3(-0.15, 1.38, -2.5);

  function frame(now) {
    requestAnimationFrame(frame);
    const dt = Math.min(0.05, (now - lastTime) / 1000);
    lastTime = now;
    const t = now / 1000;

    const gp = readXboxGamepad();
    if (gp) {
      if (
        Math.abs(gp.moveX) > 0.05 ||
        Math.abs(gp.moveY) > 0.05 ||
        gp.interact ||
        gp.toggleCam ||
        gp.toggleConcept
      ) {
        ensureAudioUnlocked();
      }
      if (gp.toggleHelp) toggleHelpModal();
      if (gp.toggleConcept) toggleConceptModal();
      if (gp.toggleAudio) toggleAudio();
      if (gp.back) {
        if (!conceptModal.hidden) toggleConceptModal(false);
        else if (!helpModal.hidden) toggleHelpModal(false);
        else if (!inspectCard.hidden) hideInspectCard();
      }
      if (!helpModal.hidden) {
        if (gp.toggleQuality || gp.dpadLeft || gp.dpadRight) {
          applyQuality(qualityMode === 'high' ? 'balanced' : 'high');
        }
      }
      if (!isModalOpen()) {
        if (gp.toggleCam) setCameraMode(state.camMode === 'third' ? 'first' : 'third');
        if (gp.interact) triggerActiveInteract();
      }
    }

    // Input aggregation (only move/look when modals are closed)
    let moveX = 0;
    let moveY = 0;
    let slowStroll = keys.has('ShiftLeft') || keys.has('ShiftRight');
    let targetZoom = mouseRightDown ? 1 : wheelZoom;

    if (!isModalOpen()) {
      if (keys.has('KeyA') || keys.has('ArrowLeft')) moveX -= 1;
      if (keys.has('KeyD') || keys.has('ArrowRight')) moveX += 1;
      if (keys.has('KeyW') || keys.has('ArrowUp')) moveY -= 1;
      if (keys.has('KeyS') || keys.has('ArrowDown')) moveY += 1;

      if (Math.abs(touchMove.x) > 0.05 || Math.abs(touchMove.y) > 0.05) {
        moveX += touchMove.x;
        moveY += touchMove.y;
      }

      if (gp) {
        if (Math.abs(gp.moveX) > 0.01) moveX = gp.moveX;
        if (Math.abs(gp.moveY) > 0.01) moveY = gp.moveY;
        if (gp.slowStroll) slowStroll = true;
        if (gp.zoom > 0.06) targetZoom = Math.max(targetZoom, gp.zoom);

        const lookSpeed = state.zoomAmount > 0.4 ? 1.25 : 2.05;
        state.camYaw -= gp.lookX * lookSpeed * dt;
        const minP = state.camMode === 'first' ? -1.1 : -0.52;
        const maxP = state.camMode === 'first' ? 1.08 : 0.72;
        state.camPitch = THREE.MathUtils.clamp(state.camPitch - gp.lookY * lookSpeed * 0.78 * dt, minP, maxP);
      }

      // Paired keyboard look-yaw fallback (Q left / R right)
      if (keys.has('KeyQ')) state.camYaw += 1.45 * dt;
      if (keys.has('KeyR')) state.camYaw -= 1.45 * dt;
    }

    // Smooth camera-relative locomotion
    const mag = Math.min(1, Math.hypot(moveX, moveY));
    const maxSpeed = slowStroll ? 1.25 : 2.25;
    let turnRate = 0;

    if (mag > 0.01) {
      const nx = moveX / Math.max(1, Math.hypot(moveX, moveY));
      const ny = moveY / Math.max(1, Math.hypot(moveX, moveY));
      // Camera forward on XZ plane (-sin(yaw), -cos(yaw))
      const fwdX = -Math.sin(state.camYaw);
      const fwdZ = -Math.cos(state.camYaw);
      const rightX = Math.cos(state.camYaw);
      const rightZ = -Math.sin(state.camYaw);

      const dirX = fwdX * -ny + rightX * nx;
      const dirZ = fwdZ * -ny + rightZ * nx;
      const dirLen = Math.hypot(dirX, dirZ) || 1;
      const vx = (dirX / dirLen) * mag * maxSpeed;
      const vz = (dirZ / dirLen) * mag * maxSpeed;

      state.pos.x += vx * dt;
      state.pos.z += vz * dt;
      resolveCollisions(state.pos, allColliders);

      state.speed = THREE.MathUtils.lerp(state.speed, mag * maxSpeed, Math.min(1, dt * 10));

      const targetPlayerYaw = Math.atan2(-vx, -vz);
      const prevYaw = state.playerYaw;
      state.playerYaw = lerpAngle(state.playerYaw, targetPlayerYaw, Math.min(1, dt * 9.5));
      turnRate = (state.playerYaw - prevYaw) / Math.max(dt, 0.001);
    } else {
      state.speed = THREE.MathUtils.lerp(state.speed, 0, Math.min(1, dt * 10));
      if (state.camMode === 'first') {
        state.playerYaw = lerpAngle(state.playerYaw, state.camYaw, Math.min(1, dt * 12));
      }
    }

    const surface = roomApi.floorSurfaceAt(state.pos.x, state.pos.z);

    // Track stride phase for subtle 1st-person head-bob (audio.update drives stride footsteps cleanly)
    if (state.speed > 0.25) {
      state.stepPhase += state.speed * dt * 1.15;
    }

    // Quiet HUD slightly while actively walking so the sunlit conservatory breathes
    hudTop.classList.toggle('quiet', state.speed > 0.45 && !isModalOpen());

    // Find nearest interactable
    let nearest = null;
    let nearestDist = Infinity;
    for (const it of allInteractables) {
      const d = Math.hypot(state.pos.x - it.pos.x, state.pos.z - it.pos.z);
      if (d <= it.radius && d < nearestDist) {
        nearest = it;
        nearestDist = d;
      }
    }
    state.activeInteractable = nearest;

    if (nearest && !isModalOpen() && state.activeCardId !== nearest.id) {
      interactPromptText.textContent = nearest.label;
      interactPrompt.hidden = false;
    } else {
      interactPrompt.hidden = true;
    }

    // Auto-dismiss inspect card if player walks well away from it
    if (state.activeCardId && (!nearest || nearest.id !== state.activeCardId)) {
      const cardItem = allInteractables.find((it) => it.id === state.activeCardId);
      if (cardItem && Math.hypot(state.pos.x - cardItem.pos.x, state.pos.z - cardItem.pos.z) > cardItem.radius + 0.9) {
        hideInspectCard();
      }
    }

    // Smooth zoom FOV transition
    state.zoomAmount = THREE.MathUtils.lerp(state.zoomAmount, targetZoom, Math.min(1, dt * 9));
    const targetFov = THREE.MathUtils.lerp(state.camMode === 'first' ? 54 : 46, 26, state.zoomAmount);
    if (Math.abs(camera.fov - targetFov) > 0.02) {
      camera.fov = targetFov;
      camera.updateProjectionMatrix();
    }
    zoomIndicator.hidden = state.zoomAmount < 0.25 || isModalOpen();

    // Update explorer transform & animation
    explorerApi.group.position.copy(state.pos);
    explorerApi.group.rotation.y = state.playerYaw;
    explorerApi.update(dt, t, {
      speed: state.speed,
      maxSpeed: 2.25,
      turnRate,
      isMoving: state.speed > 0.12,
      lookTarget: nearest ? nearest.pos : null,
    });

    // Update camera (3rd-person over-the-shoulder vs 1st-person close-inspect)
    const sinY = Math.sin(state.camYaw);
    const cosY = Math.cos(state.camYaw);
    const cosP = Math.cos(state.camPitch);
    const sinP = Math.sin(state.camPitch);

    if (state.camMode === 'first') {
      explorerApi.setVisible(false);
      const eyePos = new THREE.Vector3(state.pos.x, 1.58 + Math.sin(state.stepPhase * Math.PI * 2) * (state.speed > 0.2 ? 0.018 : 0), state.pos.z);
      const lookDir = new THREE.Vector3(-sinY * cosP, sinP, -cosY * cosP);
      const targetPos = eyePos;
      const targetLook = eyePos.clone().addScaledVector(lookDir, 4.0);
      smoothCamPos.lerp(targetPos, Math.min(1, dt * 18));
      smoothLookAt.lerp(targetLook, Math.min(1, dt * 18));
      camera.position.copy(smoothCamPos);
      camera.lookAt(smoothLookAt);
    } else {
      // Right-shoulder framing matching concept.jpg (explorer sits slightly left of center!)
      const shoulder = 0.42;
      const pivot = new THREE.Vector3(
        state.pos.x + cosY * shoulder,
        1.52,
        state.pos.z - sinY * shoulder
      );
      const boomDist = THREE.MathUtils.lerp(2.28, 1.45, state.zoomAmount);
      const desiredCam = new THREE.Vector3(
        pivot.x + sinY * cosP * boomDist,
        pivot.y - sinP * boomDist + 0.14,
        pivot.z + cosY * cosP * boomDist
      );
      const safeCam = clampCameraInsideRoom(pivot, desiredCam, allColliders);
      const camToPlayer = safeCam.distanceTo(new THREE.Vector3(state.pos.x, 1.48, state.pos.z));
      explorerApi.setVisible(camToPlayer > 0.72);

      const lookAhead = new THREE.Vector3(
        pivot.x - sinY * cosP * 5.0,
        pivot.y + sinP * 3.8 - 0.08,
        pivot.z - cosY * cosP * 5.0
      );

      smoothCamPos.lerp(safeCam, Math.min(1, dt * 12));
      smoothLookAt.lerp(lookAhead, Math.min(1, dt * 12));
      camera.position.copy(smoothCamPos);
      camera.lookAt(smoothLookAt);
    }

    // Update world animations & ambient audio
    roomApi.update(dt, t);
    propsApi.update(dt, t);
    try {
      audio.update(dt, state.pos, TROUGH_POS, state.speed, surface);
    } catch (_) {}

    frameCount++;
    if (IS_XBOX && (frameCount <= 2 || (state.speed > 0.08 && frameCount % 3 === 0))) {
      renderer.shadowMap.needsUpdate = true;
    }
    renderer.render(scene, camera);
  }

  requestAnimationFrame(frame);
}

init();
