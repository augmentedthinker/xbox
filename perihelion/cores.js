// PERIHELION 10 • Five Contra-Style Weapons & Recognizable 3D Gun Pickups (Neon / Filament)
// Order: 0 Kestrel (infinite base), 1 Rapid (mint), 2 Spread (cyan fan),
//        3 Laser (magenta lance), 4 Nova (orange heavy cannon).
export const weapons = [
  { name:'KESTREL',color:'#c3f7ff',tag:'KR-10',capacity:30,rate:7,power:1,pack:0,rays:[0] },
  { name:'RAPID',color:'#53ffbf',tag:'RAPID',capacity:36,rate:16,power:1,pack:12,rays:[0] },
  { name:'SPREAD',color:'#45dbff',tag:'SPR-5',capacity:10,rate:3.35,power:1,pack:3,rays:[0,-1,1,-2,2] },
  { name:'LASER',color:'#ff66f0',tag:'LASER',capacity:8,rate:3.2,power:4,pack:2,rays:[0] },
  { name:'NOVA',color:'#ff8a36',tag:'NOVA',capacity:4,rate:1.55,power:7,pack:1,rays:[0] },
];

export const drops = {
  rapid:  { color: '#53ffbf', icon: 'R',   name: 'RAPID'  },
  spread: { color: '#45dbff', icon: 'S',   name: 'SPREAD' },
  laser:  { color: '#ff66f0', icon: 'L',   name: 'LASER'  },
  nova:   { color: '#ff8a36', icon: 'N',   name: 'NOVA'   },
  ammo:   { color: '#ffca54', icon: '▮▮▮', name: 'AMMO'   },
  med:    { color: '#ff637f', icon: '✚',   name: 'HULL'   },
};

const gunKinds = ['rapid', 'spread', 'laser', 'nova'];

// Each 3D pickup faces the player (local -Z toward player, +X right, +Y up)
// so gun silhouettes read in crisp arcade side-profile from across the arena.
export function createCores(scene) {
  const B = BABYLON, M = B.MeshBuilder;
  const mat = new B.StandardMaterial('supplies', scene);
  mat.disableLighting = true;
  mat.emissiveColor = B.Color3.White();

  function template(kind) {
    const parts = [];
    const accent = drops[kind].color;
    const coal = '#102235', slate = '#33465a', bone = '#e6e2d5', white = '#f4ffff', gold = '#ffbf54';

    function paint(m, color, x, y, z) {
      const c = B.Color3.FromHexString(color);
      const data = new Float32Array(4 * m.getTotalVertices());
      for (let j = 0; j < data.length; j += 4) data.set([c.r, c.g, c.b, 1], j);
      m.setVerticesData('color', data);
      m.position.set(x, y, z);
      parts.push(m);
      return m;
    }
    const plate = (color, x, y, z, width, height, depth, rz = 0) => {
      const m = paint(M.CreateBox('cell', { width, height, depth }, scene), color, x, y, z);
      if (rz) m.rotation.z = rz;
      return m;
    };
    const barrel = (color, x, y, z, diameter, length, tess = 10) => {
      const m = paint(M.CreateCylinder('tube', { diameter, height: length, tessellation: tess }, scene), color, x, y, z);
      m.rotation.z = Math.PI * .5;
      return m;
    };

    // Subtle glowing backing halo for weapon drops so each 3D gun silhouette pops against dark or bright walls
    function gunHalo() {
      const h = paint(M.CreateTorus('halo', { diameter: 1.38, thickness: .034, tessellation: 28 }, scene), accent, 0, .02, .14);
      h.rotation.x = Math.PI * .5;
    }

    if (kind === 'rapid') {
      // RAPID (Mint · R): Compact rotary SMG with oversized under-drum & twin radiator barrels
      gunHalo();
      plate(coal, -.12, .06, 0, .64, .24, .18);         // receiver body
      plate(slate, -.36, -.16, 0, .14, .28, .13, .22);  // pistol grip
      plate(bone, -.44, .06, 0, .18, .20, .15);         // compact rear stock
      // Oversized mint drum magazine underneath
      const drum = paint(M.CreateCylinder('drum', { diameter: .38, height: .22, tessellation: 14 }, scene), coal, .02, -.20, 0);
      drum.rotation.x = Math.PI * .5;
      const drumCap = paint(M.CreateCylinder('drumCap', { diameter: .27, height: .24, tessellation: 14 }, scene), accent, .02, -.20, 0);
      drumCap.rotation.x = Math.PI * .5;
      // Twin stacked rotary barrels + mint cooling fins
      barrel(slate, .38, .12, 0, .095, .44, 10);
      barrel(slate, .38, .00, 0, .095, .44, 10);
      barrel(white, .60, .06, 0, .13, .06, 10);
      for (let i = 0; i < 4; i++) plate(accent, .22 + i * .10, .19, 0, .045, .09, .19);
      plate(accent, -.08, .08, -.10, .42, .07, .03);
      plate(white, .10, .24, 0, .12, .07, .09);         // top speed sight

    } else if (kind === 'spread') {
      // SPREAD (Cyan · S): Wide flared triple-choke scatter cannon with fanned emitters
      gunHalo();
      plate(coal, -.16, .04, 0, .62, .26, .20);         // chunky receiver
      plate(bone, -.46, .00, 0, .28, .24, .17, -.12);   // angled shotgun stock
      plate(slate, -.26, -.16, 0, .14, .24, .14, .24);  // grip
      plate(bone, .12, -.11, 0, .34, .13, .21);         // tactical pump fore-end
      // Wide fanned 3-nozzle choke array screaming SPREAD!
      barrel(slate, .28, .06, 0, .14, .34, 8);
      plate(coal, .48, .06, 0, .18, .44, .26);          // flared choke bell
      for (const dy of [-.15, 0, .15]) {
        const tip = barrel(accent, .59, .06 + dy, 0, .10, .18, 8);
        tip.rotation.z = Math.PI * .5 + dy * 1.4;
        plate(white, .66, .06 + dy * 1.25, -.02, .05, .06, .08);
      }
      plate(accent, -.10, .08, -.11, .46, .08, .03);
      plate(accent, .04, .22, 0, .22, .06, .16);        // wide panoramic wing sight

    } else if (kind === 'laser') {
      // LASER (Magenta · L): Sleek elongated twin-prong rail-lance with glowing crystal core
      gunHalo();
      plate(coal, -.24, .02, 0, .54, .22, .16);         // sleek rear chassis
      plate(bone, -.48, .04, 0, .22, .16, .14);         // precision buttstock
      plate(slate, -.30, -.16, 0, .12, .24, .12, .22);  // angled grip
      // Exposed bright magenta coherent crystal core in the center
      barrel(accent, .22, .05, 0, .11, .78, 8);
      barrel(white, .26, .05, 0, .05, .86, 8);
      // Long parallel upper & lower magnetic focusing prongs
      plate(bone, .24, .18, 0, .74, .065, .14);
      plate(slate, .24, -.08, 0, .74, .065, .14);
      // 3 Condenser focus rings along the beam axis
      for (const rx of [.08, .32, .54]) {
        const cRing = paint(M.CreateTorus('cond', { diameter: .25, thickness: .032, tessellation: 16 }, scene), accent, rx, .05, 0);
        cRing.rotation.z = Math.PI * .5;
      }
      // Precision circular collimator scope ring on top (facing player in XY plane)
      const scope = paint(M.CreateTorus('scope', { diameter: .16, thickness: .028, tessellation: 14 }, scene), white, -.16, .22, 0);
      scope.rotation.x = Math.PI * .5;

    } else if (kind === 'nova') {
      // NOVA (Orange · N): Heavy oversized plasma siege cannon with twin capacitor drums
      gunHalo();
      plate(coal, -.20, .04, 0, .64, .34, .24);         // heavy armored body
      plate(slate, -.44, -.16, 0, .16, .28, .16, .18);  // heavy grip
      // Massive heavy main plasma cannon tube + flared orange mortar bell
      barrel(coal, .24, .06, 0, .28, .62, 10);
      barrel(gold, .12, .06, 0, .31, .08, 10);
      barrel(accent, .28, .06, 0, .31, .08, 10);
      barrel(coal, .54, .06, 0, .34, .14, 10);
      barrel(accent, .60, .06, 0, .35, .035, 10);
      barrel(white, .62, .06, 0, .20, .05, 10);
      // Twin bulky top & bottom orange plasma capacitor cells
      barrel(accent, -.02, .25, 0, .14, .44, 10);
      barrel(accent, .04, -.17, 0, .15, .42, 10);
      plate(white, -.14, .06, -.13, .36, .10, .03);
      plate(gold, -.26, .24, 0, .18, .08, .18);

    } else if (kind === 'med') {
      plate(coal, 0, 0, 0, .94, .69, .29);
      plate(accent, 0, 0, -.146, .89, .64, .03);
      plate(white, 0, 0, -.17, .50, .15, .04);
      plate(white, 0, 0, -.17, .15, .50, .04);
      for (const s of [-1, 1]) {
        plate(coal, s * .15, .37, 0, .055, .13, .14);
        plate(white, s * .38, 0, -.17, .026, .31, .035);
      }
      plate(white, 0, .439, 0, .36, .044, .13);

    } else {
      // AMMO: 3 golden-tipped battery/shell cells in dark tactical rack
      plate(coal, 0, -.10, 0, .87, .57, .34);
      for (const x of [-.26, 0, .26]) {
        plate(accent, x, .087, 0, .16, .59, .23);
        plate(coal, x, .22, -.12, .164, .033, .038);
        plate(white, x, .402, 0, .095, .07, .115);
        plate(accent, x, 0, -.18, .14, .39, .04);
        plate(white, x, -.269, -.18, .14, .045, .04);
      }
      plate(accent, 0, -.383, 0, .92, .061, .38);
    }

    for (const p of parts) p.computeWorldMatrix(true);
    const mesh = B.Mesh.MergeMeshes(parts, true, true);
    mesh.material = mat;
    mesh.isPickable = false;
    mesh.name = kind + ' emblem';
    mesh.setEnabled(false);

    // Distinct landing beacon ring (slightly wider + double-ring feel on weapon pickups)
    const ringParts = [];
    const outer = M.CreateTorus('landing', { diameter: gunKinds.includes(kind) ? 1.56 : 1.44, thickness: .038, tessellation: 32 }, scene);
    outer.position.set(0, .055, 0);
    const rc = B.Color3.FromHexString(accent);
    const rd = new Float32Array(4 * outer.getTotalVertices());
    for (let j = 0; j < rd.length; j += 4) rd.set([rc.r, rc.g, rc.b, 1], j);
    outer.setVerticesData('color', rd);
    ringParts.push(outer);
    if (gunKinds.includes(kind)) {
      const inner = M.CreateTorus('landing_in', { diameter: 1.18, thickness: .022, tessellation: 28 }, scene);
      inner.position.set(0, .055, 0);
      const id = new Float32Array(4 * inner.getTotalVertices());
      for (let j = 0; j < id.length; j += 4) id.set([1, 1, 1, 1], j);
      inner.setVerticesData('color', id);
      ringParts.push(inner);
    }
    for (const rp of ringParts) rp.computeWorldMatrix(true);
    const ring = ringParts.length === 1 ? ringParts[0] : B.Mesh.MergeMeshes(ringParts, true, true);
    ring.material = mat;
    ring.isPickable = false;
    ring.setEnabled(false);
    return { mesh, ring };
  }

  const pool = [];
  for (const kind in drops) {
    const { mesh, ring } = template(kind);
    const copies = gunKinds.includes(kind) ? 3 : 4;
    for (let i = 0; i < copies; i++) {
      const root = new B.TransformNode('pickup-' + kind, scene);
      const icon = mesh.createInstance(kind), base = ring.createInstance('landing');
      icon.parent = base.parent = root;
      icon.setEnabled(true);
      base.setEnabled(true);
      root.setEnabled(false);
      pool.push({ root, kind, pos: root.position, ...drops[kind], model: icon });
    }
  }

  function drop(pos, kind = 'rapid') {
    const group = pool.filter(s => s.kind === kind);
    if (!group.length) return;
    const s = group.find(x => !x.root.isEnabled()) || group.reduce((a, b) => a.age > b.age ? a : b);
    s.pos.set(pos.x, 0, pos.z);
    s.age = 0;
    s.height = Math.min(4, pos.y);
    s.model.position.y = s.height;
    s.root.setEnabled(true);
  }

  function clear() {
    for (const s of pool) s.root.setEnabled(false);
  }

  function update(p, yaw, dt, collect, needed) {
    const active = [];
    let best, score = Infinity;
    for (const s of pool) {
      if (!s.root.isEnabled()) continue;
      s.age += dt;
      const dx = s.pos.x - p.x, dz = s.pos.z - p.z, d = Math.hypot(dx, dz);
      s.model.position.y = Math.max(.96 + .085 * Math.sin(3.7 * s.age), s.height - 10 * s.age * s.age);
      s.model.rotation.y = Math.atan2(dx, dz);
      s.model.rotation.z = .055 * Math.sin(2.5 * s.age);
      const priority = needed(s.kind);
      s.priority = priority;
      if (!priority) { active.push(s); continue; }
      if (d < 1.83 && s.model.position.y < 2.2 && collect(s.kind, s.pos)) {
        s.root.setEnabled(false);
        continue;
      }
      active.push(s);
      if (d / priority < score) {
        score = d / priority;
        const turn = Math.atan2(dx, dz) - yaw;
        const arrow = ['↑', '↗', '→', '↘', '↓', '↙', '←', '↖'][(Math.round(turn * 4 / Math.PI) % 8 + 8) % 8];
        best = { kind: s.kind, color: s.color, label: arrow + '　' + s.icon + ' ' + s.name + '　' + Math.ceil(d) + ' M' };
      }
    }
    return { active, best };
  }

  function crowded(x, z) {
    return pool.some(s => s.root.isEnabled() && Math.hypot(s.pos.x - x, s.pos.z - z) < 1.34);
  }

  return { drop, update, clear, crowded };
}
