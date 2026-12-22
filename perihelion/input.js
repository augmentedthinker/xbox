export function createInput(canvas) {
  const doc = canvas.ownerDocument;
  const win = doc.defaultView;
  const keys = new Set();
  const edges = new Set();
  const mouse = new Set();
  const controller = new AbortController();
  const options = { signal: controller.signal };
  let mouseX = 0, mouseY = 0;
  let padIndex = -1, previous = 0;
  // Keep the last sampled buttons through focus changes. A held button
  // must not turn into a fresh press just because Edge hid the page.
  let interrupted = false;
  let lookDeadZone = 0.12, moveDeadZone = 0.15;

  function clearDesktop() {
    keys.clear();
    mouse.clear();
    edges.clear();
    mouseX = mouseY = 0;
  }
  function reset() {
    clearDesktop();
    interrupted = true;
  }
  win.addEventListener('blur', reset, options);
  doc.addEventListener('visibilitychange', reset, options);
  win.addEventListener('keydown', e => {
    if (e.isComposing || e.altKey || e.ctrlKey || e.metaKey ||
        e.target?.matches?.('input,textarea,select,[contenteditable=true]')) return;
    if (!e.repeat && !keys.has(e.code)) edges.add(e.code);
    keys.add(e.code);
    if (doc.pointerLockElement === canvas &&
        ['Space','Tab','ArrowLeft','ArrowRight','ArrowUp','ArrowDown'].includes(e.code)) e.preventDefault();
  }, options);
  win.addEventListener('keyup', e => keys.delete(e.code), options);
  canvas.addEventListener('contextmenu', e => e.preventDefault(), options);
  canvas.addEventListener('mousedown', e => mouse.add(e.button), options);
  win.addEventListener('mouseup', e => mouse.delete(e.button), options);
  doc.addEventListener('pointerlockchange', () => {
    mouseX = mouseY = 0;
    if (doc.pointerLockElement !== canvas) mouse.clear();
  }, options);
  doc.addEventListener('mousemove', e => {
    if (doc.pointerLockElement === canvas) {
      mouseX += e.movementX;
      mouseY += e.movementY;
    }
  }, options);

  function stick(axes, offset, inner, exponent) {
    const x = axes[offset] || 0, y = axes[offset + 1] || 0;
    const length = Math.hypot(x, y);
    if (length <= inner) return [0, 0];
    const gain = ((Math.min(1, length) - inner) / (1 - inner)) ** exponent / length;
    return [x * gain, y * gain];
  }

  function read(dt) {
    let pad;
    // Xbox Edge can keep hasFocus() false after a browser fullscreen switch.
    // Keep reading the visible page's controller so recovery is possible.
    if (!doc.hidden) {
      try {
        const pads = Array.from(win.navigator.getGamepads?.() || [])
          .filter(p => p && p.connected && p.mapping === 'standard');
        pad = pads.find(p => p.index === padIndex) ?? pads[0];
      } catch { /* The browser may restrict gamepad access. Keyboard still works. */ }
    } else reset();
    let held = 0;
    for (let i = 0; i < Math.min(17, pad?.buttons.length || 0); i++) {
      if (pad.buttons[i]?.pressed || pad.buttons[i]?.value >= 0.5) held |= 1 << i;
    }
    // An activation press can expose the controller for the first time. Accept A there.
    let pressed = 0;
    if (pad) {
      pressed = held & ~(interrupted || pad.index === padIndex ? previous : 0);
      previous = held;
      padIndex = pad.index;
      interrupted = false;
    } else if (padIndex >= 0) {
      interrupted = true;
    }
    const axes = pad?.axes ?? [];
    const [side, forward] = stick(axes, 0, moveDeadZone, 1);
    const [turn, tilt] = stick(axes, 2, lookDeadZone, 1.65);
    const x = side + Number(keys.has('KeyD') || keys.has('ArrowRight')) - Number(keys.has('KeyA') || keys.has('ArrowLeft'));
    const z = -forward + Number(keys.has('KeyW') || keys.has('ArrowUp')) - Number(keys.has('KeyS') || keys.has('ArrowDown'));
    const length = Math.max(1, Math.hypot(x, z));
    const seconds = Math.max(0, Math.min(dt, 0.1));
    const down = i => !!(held & (1 << i));
    const edge = i => !!(pressed & (1 << i));
    // Edge owns View and Menu. Ignore any simultaneous button edges it
    // exposes when switching display or controller modes.
    const browserControl = down(8) || down(9);
    const frame = {
      x: x / length, z: z / length,
      yaw: mouseX * 0.002 + turn * seconds * 3.2,
      pitch: mouseY * 0.002 + tilt * seconds * 2.3,
      fire: mouse.has(0) || down(7), aim: mouse.has(2) || down(6),
      jump: edges.has('Space') || edge(0),
      crouch: keys.has('KeyC') || keys.has('ControlLeft') || down(1),
      sprint: keys.has('ShiftLeft') || keys.has('ShiftRight') || down(10),
      swap: !browserControl && (edge(3)||edges.has('KeyE')),
      sidearm: !browserControl && (edge(5)||edges.has('KeyG')),
      choose: [1,2,3,4,5].findIndex(i=>edges.has('Digit'+i)),
      nextSong: !browserControl && (edge(15)||edges.has('KeyM')),
      reload: edges.has('KeyR') || edge(2),
      pause: !browserControl && (edge(13) || (!pad && edges.has('Tab'))),
      confirm: !browserControl && edge(0),
      browserControl,
      connected: !!pad,
      padLook: !!(turn || tilt) && !mouseX && !mouseY,
      padEdges: browserControl ? 0 : pressed,
      pulse: edge(4) || edges.has('KeyQ'),
    };
    edges.clear();
    mouseX = mouseY = 0;
    return frame;
  }

  return {
    read, reset,
    setDeadZones(move, look) {
      if (Number.isFinite(move)) moveDeadZone = Math.max(0, Math.min(0.9, move));
      if (Number.isFinite(look)) lookDeadZone = Math.max(0, Math.min(0.9, look));
    },
    dispose() { controller.abort(); reset(); }
  };
}
