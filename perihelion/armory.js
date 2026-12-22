// PERIHELION 10 • Five Distinct First-Person Weapons (Neon / Filament)
// Order: 0 Kestrel (carbine), 1 Rapid (rotary SMG), 2 Spread (wide cyan fan),
//        3 Laser (magenta rail-lance), 4 Nova (orange heavy plasma cannon).
// Receiver coordinates are metres, +Z toward the muzzle. Vertex colours keep
// every active weapon down to 2–3 opaque draw calls (alloy + emissive fibres).
const { MeshBuilder: M, Mesh, TransformNode, StandardMaterial, Color3: C, Vector3: V } = BABYLON;

export function armory(scene, camera) {
  const node = (name, parent) => {
    const n = new TransformNode(name, scene);
    n.parent = parent;
    return n;
  };
  const gun = node('Kestrel', camera);

  const black = '0b101a', steel = '697888', rim = 'c3d1da', ink = '222c38',
    bone = 'e1dbcc', red = 'ff591c', gold = 'e79b43', slate = '364456',
    copper = 'c96a2b', darkTeal = '17353d', plum = '381c3f';

  const metal = new StandardMaterial('satin alloy', scene);
  metal.specularColor = new C(.31, .35, .40);
  metal.specularPower = 38;
  metal.emissiveColor = new C(.235, .255, .285);

  const light = new StandardMaterial('fibre', scene);
  light.disableLighting = true;
  light.emissiveColor = C.FromHexString('#c3f7ff');

  const parts = [], fibres = [];
  function add(m, c, x, y, z) {
    m.position.set(x, y, z);
    if (c) {
      const color = C.FromHexString('#' + c);
      const data = new Float32Array(4 * m.getTotalVertices());
      for (let i = 0; i < data.length; i += 4) {
        data[i] = color.r; data[i + 1] = color.g; data[i + 2] = color.b; data[i + 3] = 1;
      }
      m.setVerticesData('color', data);
      parts.push(m);
    } else {
      fibres.push(m);
    }
    return m;
  }
  function box(c, x, y, z, width, height, depth, roll = 0) {
    const m = add(M.CreateBox('plate', { width, height, depth }, scene), c, x, y, z);
    m.rotation.z = roll;
    return m;
  }
  function tube(c, x, y, z, r, length, n = 14) {
    const m = add(M.CreateCylinder('collar', { diameter: 2 * r, height: length, tessellation: n }, scene), c, x, y, z);
    m.rotation.x = Math.PI / 2;
    return m;
  }
  function ring(c, x, y, z, diameter, thickness, n = 22) {
    const m = add(M.CreateTorus('optic', { diameter, thickness, tessellation: n }, scene), c, x, y, z);
    m.rotation.x = Math.PI / 2;
    return m;
  }
  function batch(parent) {
    for (const [list, material] of [[parts, metal], [fibres, light]]) {
      if (!list.length) continue;
      for (const item of list) item.computeWorldMatrix(true);
      const m = Mesh.MergeMeshes(list, true, true);
      if (!m) { list.length = 0; continue; }
      m.parent = parent;
      m.material = material;
      m.isPickable = false;
      m.renderingGroupId = 1;
      list.length = 0;
    }
  }
  // Eight machined faces with a small turned lip at each end.
  function shell(c, x, y, z, w, h, l, ch = .009) {
    const a = w / 2, b = h / 2, d = ch;
    const edge = [[-a + d, b], [a - d, b], [a, b - d], [a, -b + d], [a - d, -b], [-a + d, -b], [-a, -b + d], [-a, b - d]];
    const pathArray = edge.map(([u, v]) =>
      [[-l / 2, .93], [-l / 2 + .004, 1], [l / 2 - .004, 1], [l / 2, .93]].map(([s, k]) => new V(u * k, v * k, s))
    );
    const m = M.CreateRibbon('housing', { pathArray, closeArray: true, sideOrientation: Mesh.DOUBLESIDE }, scene);
    m.convertToFlatShadedMesh();
    add(m, c, x, y, z);
    box(c, x, y, z, w - 2 * d, h * .93, l);
    box(c, x, y, z, w * .93, h - 2 * d, l);
  }
  function bolt(x, y, z, r = .006) {
    tube(black, x, y, z, r, .004, 10);
    tube(steel, x, y, z - .002, r * .77, .003, 6);
    box(black, x, y, z - .004, r * .98, r * .24, .001, .74);
  }

  // ---------------------------------------------------------------------------
  // SHARED REAR RECEIVER, COUNTER HOUSING & OFF-HAND ARM (leaves z > .40 for each gun)
  // ---------------------------------------------------------------------------
  shell(ink, 0, -.026, .285, .152, .176, .34, .022);
  shell(black, 0, .04, .28, .140, .068, .34, .012);
  for (let i = 0; i < 12; i++) box(steel, 0, .078, .155 + i * .021, .079, .009, .012);
  for (const s of [-1, 1]) {
    box(black, s * .084, -.032, .29, .014, .031, .31);
    box(steel, s * .058, .102, .277, .014, .027, .046);
    bolt(s * .058, .102, .251);
  }
  // Digital ammo counter housing (world.js mounts display plane at (0, .106, .245))
  shell(ink, 0, .105, .303, .114, .057, .104);
  box(black, 0, .106, .25, .105, .044, .006);
  box(steel, 0, .132, .306, .091, .004, .074);
  box(null, 0, .133, .268, .011, .003, .003);
  // Off-hand sleeve, cuff & gloved fingers
  tube(black, -.119, -.148, .351, .073, .34);
  tube(red, -.119, -.148, .446, .075, .018);
  for (let i = 0; i < 4; i++) box(ink, -.09, -.078, .50 + i * .035, .059, .104, .033, -.36);
  batch(gun);

  // Reciprocating rear breech block
  const cell = node('breech', gun);
  shell(steel, 0, .032, .161, .1, .092, .154);
  box(ink, 0, .079, .153, .088, .004, .131);
  for (let j = 0; j < 7; j++) box(j === 0 ? red : black, 0, .082, .101 + j * .017, .078, .004, .009);
  for (const s of [-1, 1]) box(null, s * .042, .082, .154, .003, .003, .10);
  batch(cell);

  // ---------------------------------------------------------------------------
  // FIVE DISTINCT WEAPON ASSEMBLIES (kits[0..4] + animated moving sub-assemblies)
  // Every sight leaves the central ADS window x ∈ [-.045, .045], y ∈ [.138, .195] open.
  // ---------------------------------------------------------------------------
  const kits = [];
  const movers = [];

  // === 0 · KESTREL (Ice-blue precision carbine — bone ceramic + orange shroud) ===
  {
    const kit = node('weapon_0_kestrel', gun);
    const mover = node('mover_0', kit);
    shell(ink, 0, -.024, .54, .148, .168, .28, .022);
    shell(black, 0, .04, .50, .138, .068, .24, .012);
    for (let i = 0; i < 10; i++) box(steel, 0, .078, .405 + i * .021, .079, .009, .012);
    for (const s of [-1, 1]) {
      shell(bone, s * .066, .019, .287, .047, .109, .316, .012);
      box(rim, s * .065, .074, .284, .021, .002, .292);
      for (let j = 0; j < 7; j++) box(black, s * .089, .022, .19 + j * .024, .005, .047, .012).rotation.x = -.42;
      for (const z of [.372, .406]) box(red, s * .09, .019, z, .003, .091, .02);
      // Classic open reflex sight with orange canted ears
      box(black, s * .055, .145, .327, .012, .066, .055);
      box(steel, s * .055, .146, .298, .011, .062, .006);
      box(null, s * .055, .147, .291, .003, .033, .003);
      box(ink, s * .05, .185, .325, .011, .026, .052, s * .49);
      box(red, s * .046, .193, .325, .0115, .008, .053, s * .49);
      bolt(s * .055, .173, .291, .0045);
    }
    // Single rifled induction barrel
    tube(black, 0, 0, .77, .043, .35);
    for (let i = 0; i < 9; i++) tube(i === 7 ? red : steel, 0, 0, .745 + .019 * i, .046, .009);
    tube(black, 0, 0, .925, .052, .048, 10);
    tube(null, 0, 0, .915, .053, .006);
    batch(kit);

    // Recoiling safety-orange fore-end cheek shrouds
    for (const s of [-1, 1]) {
      shell(red, s * .062, .011, .565, .048, .11, .236);
      box(black, s * .062, .067, .565, .026, .003, .184);
      for (let j = 0; j < 6; j++) box(j === 1 ? null : steel, s * .062, .069, .493 + j * .028, .022, .004, .012);
    }
    batch(mover);
    kit.setEnabled(false);
    kits.push(kit);
    movers.push(mover);
  }

  // === 1 · RAPID (Mint rotary 4-barrel gatling SMG + slotted radiator fins) ===
  {
    const kit = node('weapon_1_rapid', gun);
    const rotor = node('mover_1_rotor', kit);
    rotor.position.set(0, .008, .74);

    // Compact dark-teal & graphite receiver body + angled under-slung drum magazine
    shell(darkTeal, 0, -.022, .52, .148, .155, .32, .02);
    tube(ink, 0, -.12, .52, .078, .14, 16);
    tube(gold, 0, -.12, .52, .081, .022, 16);
    tube(null, 0, -.12, .448, .045, .006, 16);

    for (const s of [-1, 1]) {
      // Aggressive canted mint heat-sink radiator fins along both flanks
      shell(slate, s * .076, .016, .34, .042, .104, .34, .01);
      shell(black, s * .092, .014, .54, .042, .096, .48, .01);
      for (let j = 0; j < 12; j++) {
        const z = .33 + j * .036;
        box(j < 3 ? gold : steel, s * .092, .052, z, .048, .046, .014, -s * .24);
        box(null, s * .092, .076, z, .024, .005, .009, -s * .24);
      }
      // Low wide speed-bracket reflex sight (mint corners)
      box(black, s * .060, .140, .325, .010, .052, .045);
      box(null, s * .060, .146, .299, .004, .028, .004);
      box(steel, s * .048, .172, .325, .026, .009, .045);
      box(null, s * .048, .172, .299, .016, .004, .004);
    }
    // Perforated outer cooling collar around the rotary barrel cluster
    ring(steel, 0, .008, .66, .122, .014, 16);
    ring(gold, 0, .008, .82, .124, .014, 16);
    ring(null, 0, .008, .85, .120, .007, 16);
    batch(kit);

    // Spinning 4-barrel gatling cluster (local origin at (0, .008, .74))
    tube(ink, 0, 0, -.02, .016, .42, 8);
    for (let b = 0; b < 4; b++) {
      const a = b * Math.PI * .5 + Math.PI * .25;
      const bx = Math.cos(a) * .034, by = Math.sin(a) * .034;
      tube(black, bx, by, .02, .015, .44, 10);
      tube(steel, bx, by, .225, .018, .024, 10);
    }
    // Front & mid barrel clamp discs that visibly spin!
    tube(gold, 0, 0, .14, .052, .018, 12);
    tube(steel, 0, 0, -.04, .052, .018, 12);
    for (let b = 0; b < 4; b++) {
      const a = b * Math.PI * .5;
      box(null, Math.cos(a) * .048, Math.sin(a) * .048, .14, .012, .012, .022);
    }
    batch(rotor);
    kit.setEnabled(false);
    kits.push(kit);
    movers.push(rotor);
  }

  // === 2 · SPREAD (Cyan wide-fan triple-choke Contra scatter cannon) ===
  {
    const kit = node('weapon_2_spread', gun);
    const mover = node('mover_2_choke', kit);

    // Wide winged bone-ceramic receiver flaring horizontally
    shell(ink, 0, -.02, .50, .185, .162, .30, .022);
    shell(slate, 0, .035, .52, .22, .082, .26, .014);
    for (const s of [-1, 1]) {
      // Swept bone wing-fairings
      shell(bone, s * .108, .015, .45, .072, .114, .42, .014);
      box(black, s * .108, .074, .46, .042, .006, .34);
      box(null, s * .108, .078, .46, .014, .005, .31);
      // Rear cyan charge vents visible on shoulders
      for (let j = 0; j < 3; j++) box(null, s * .108, .038 - .02 * j, .236, .042, .008, .006);
      // Wide panoramic wing-sight framing the horizontal spread cone
      box(black, s * .076, .142, .325, .012, .056, .048);
      box(bone, s * .070, .174, .325, .030, .012, .048, -s * .28);
      box(null, s * .072, .146, .299, .004, .034, .004);
      box(null, s * .058, .168, .299, .022, .004, .004);
    }
    batch(kit);

    // Recoiling wide horizontal triple-barrel fan choke (x = -.112, 0, +.112 matches world.js!)
    for (const ox of [-.112, 0, .112]) {
      const len = ox === 0 ? .36 : .31;
      const zc = ox === 0 ? .76 : .735;
      tube(black, ox, .018, zc, .035, len, 10);
      tube(steel, ox, .018, zc + len * .42, .041, .038, 8);
      tube(null, ox, .018, zc + len * .35, .042, .008, 10);
    }
    // Horizontal armored fan-choke manifold bridge linking all 3 emitters
    shell(ink, 0, .018, .70, .285, .074, .075, .012);
    box(bone, 0, .058, .70, .265, .010, .055);
    box(null, 0, .018, .742, .26, .014, .008);
    // Flared cyan scatter-guard side vanes
    for (const s of [-1, 1]) {
      box(steel, s * .156, .018, .82, .014, .086, .14, s * .18);
      box(null, s * .162, .018, .83, .006, .062, .10, s * .18);
    }
    batch(mover);
    kit.setEnabled(false);
    kits.push(kit);
    movers.push(mover);
  }

  // === 3 · LASER (Magenta coherent rail-laser lance with crystal core & condenser rings) ===
  {
    const kit = node('weapon_3_laser', gun);
    const mover = node('mover_3_prongs', kit);

    // Streamlined dark-plum & bone rail chassis
    shell(plum, 0, -.018, .48, .134, .146, .34, .02);
    shell(bone, 0, .026, .46, .122, .052, .32, .01);
    for (const s of [-1, 1]) {
      shell(ink, s * .066, .012, .34, .034, .096, .30, .01);
      box(null, s * .085, .016, .36, .005, .014, .24);
    }
    // Precision circular ring-collimator optic (leaves clear central circle around y = .162)
    ring(black, 0, .162, .322, .112, .014, 24);
    ring(steel, 0, .162, .306, .104, .007, 24);
    ring(null, 0, .162, .302, .096, .0035, 24);
    // Subtle precision side pips on the ring sight
    for (const s of [-1, 1]) {
      box(black, s * .062, .132, .322, .014, .032, .042);
      box(null, s * .044, .162, .302, .012, .003, .004);
    }
    // Exposed glowing magenta focusing crystal core running down the central spine
    tube(null, 0, .018, .73, .020, .48, 8);
    // 3 Suspended magnetic lens condenser rings orbiting the coherent core
    for (const cz of [.58, .74, .90]) {
      ring(ink, 0, .018, cz, .108, .015, 16);
      ring(null, 0, .018, cz, .086, .006, 16);
    }
    batch(kit);

    // Elongated twin parallel magnetic rail-prongs extending past the condenser rings
    for (const s of [-1, 1]) {
      shell(black, s * .068, .018, .74, .028, .062, .56, .007);
      box(bone, s * .078, .038, .73, .014, .018, .50);
      box(null, s * .053, .018, .75, .006, .018, .52);
      // Sleek tapered rail tips
      box(steel, s * .064, .018, 1.03, .020, .036, .07);
      box(null, s * .056, .018, 1.04, .008, .014, .05);
    }
    batch(mover);
    kit.setEnabled(false);
    kits.push(kit);
    movers.push(mover);
  }

  // === 4 · NOVA (Orange heavy siege plasma cannon — oversized barrel & twin capacitors) ===
  {
    const kit = node('weapon_4_nova', gun);
    const mover = node('mover_4_cannon', kit);

    // Heavy armored siege chassis with broad shouldered orange capacitor drums
    shell(ink, 0, -.022, .48, .178, .185, .36, .024);
    shell(copper, 0, .045, .44, .168, .072, .26, .014);
    for (const s of [-1, 1]) {
      // Twin massive side-mounted cylindrical plasma capacitor drums
      tube(black, s * .126, .005, .47, .068, .44, 12);
      tube(copper, s * .126, .005, .258, .062, .032, 12);
      tube(null, s * .126, .005, .236, .044, .008, 16);
      tube(black, s * .126, .005, .230, .026, .008, 12);
      for (let j = 0; j < 6; j++) {
        const z = .31 + j * .068;
        tube(j % 2 === 0 ? gold : steel, s * .126, .005, z, .073, .022, 12);
        tube(null, s * .126, .005, z + .022, .070, .008, 16);
      }
      // Heavy top protective roll-cage bars
      box(steel, s * .115, .084, .49, .018, .020, .44);
      // Heavy dual-pillar armored launcher sight with orange warning chevrons
      box(black, s * .068, .150, .325, .018, .074, .064);
      box(copper, s * .068, .186, .325, .022, .016, .066);
      box(null, s * .068, .152, .290, .006, .038, .006);
      bolt(s * .068, .176, .290, .005);
    }
    // Inner glowing furnace core barrel visible inside recoiling heavy sleeve
    tube(null, 0, .008, .74, .048, .46, 12);
    batch(kit);

    // Massive recoiling outer plasma mortar sleeve & flared muzzle bell
    tube(black, 0, .008, .75, .076, .42, 12);
    for (let j = 0; j < 5; j++) {
      const z = .58 + j * .072;
      tube(j === 4 ? copper : steel, 0, .008, z, .084, .024, 12);
      tube(null, 0, .008, z + .024, .079, .010, 14);
    }
    // Flared heavy cannon muzzle crown
    tube(ink, 0, .008, .96, .092, .065, 10);
    ring(copper, 0, .008, .988, .172, .018, 14);
    ring(null, 0, .008, .992, .148, .008, 14);
    batch(mover);
    kit.setEnabled(false);
    kits.push(kit);
    movers.push(mover);
  }

  let tier = 0;
  let spin = 0;
  const kicks = [.016, .020, .046, .024, .058];

  function select(i, color) {
    tier = Math.max(0, Math.min(kits.length - 1, i | 0));
    if (color) light.emissiveColor = C.FromHexString(color);
    kits.forEach((k, j) => k.setEnabled(tier === j));
  }

  function cycle(kick, tilt) {
    cell.position.z = -.045 * kick - .07 * tilt;
    cell.position.y = .035 * tilt;
    const m = movers[tier];
    if (m) {
      if (tier === 1) {
        // Rapid: spin rotary gatling barrel cluster when firing + tight kick
        if (kick > .12) spin += kick * .42;
        m.rotation.z = spin;
        m.position.z = .74 - kick * kicks[1];
      } else {
        m.position.z = -kick * (kicks[tier] || .02);
      }
    }
    // Extra warm heat glow on Nova heavy cannon recoil
    const heat = tier === 4 ? .28 : .22;
    metal.emissiveColor.set(.19 + kick * heat, .21 + kick * .15, .25 + kick * .09);
  }

  select(0, '#c3f7ff');
  return { gun, select, cycle };
}
