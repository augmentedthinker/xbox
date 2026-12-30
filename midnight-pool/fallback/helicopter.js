/**
 * Fallback 3D Night-Ops Helicopter & Volumetric Searchlight (used only if wren/READY.json is absent).
 * Lean Xbox One budget: 14 draw calls, ~3,400 tris, zero MeshPhysicalMaterial.
 */
export function createHelicopter(THREE, { metalTextureUrl }) {
  const group = new THREE.Group();
  group.name = 'fallback-helicopter';

  const texLoader = new THREE.TextureLoader();
  const metalTex = metalTextureUrl ? texLoader.load(metalTextureUrl) : null;
  if (metalTex) {
    metalTex.wrapS = metalTex.wrapT = THREE.RepeatWrapping;
    metalTex.colorSpace = THREE.SRGBColorSpace;
  }

  const hullMat = new THREE.MeshStandardMaterial({
    color: 0x262d36,
    map: metalTex,
    roughness: 0.42,
    metalness: 0.72,
  });
  const canopyMat = new THREE.MeshStandardMaterial({
    color: 0x0b1622,
    roughness: 0.14,
    metalness: 0.35,
    transparent: true,
    opacity: 0.78,
  });
  const skidMat = new THREE.MeshStandardMaterial({ color: 0x151920, roughness: 0.5, metalness: 0.8 });

  const body = new THREE.Group();
  group.add(body);

  // Fuselage core
  const hull = new THREE.Mesh(new THREE.BoxGeometry(1.65, 1.18, 3.2), hullMat);
  body.add(hull);

  // Tapered nose canopy
  const nose = new THREE.Mesh(new THREE.CylinderGeometry(0.45, 0.92, 1.45, 8), canopyMat);
  nose.rotation.x = Math.PI * 0.5;
  nose.position.set(0, -0.05, 2.22);
  body.add(nose);

  // Warm cockpit glow inside
  const cabinGlow = new THREE.Mesh(
    new THREE.BoxGeometry(0.95, 0.36, 0.75),
    new THREE.MeshBasicMaterial({ color: 0x62d99a })
  );
  cabinGlow.position.set(0, -0.02, 1.65);
  body.add(cabinGlow);

  // Tail boom + fin
  const boom = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.36, 4.4, 8), hullMat);
  boom.rotation.x = Math.PI * 0.5;
  boom.position.set(0, 0.18, -3.55);
  body.add(boom);

  const fin = new THREE.Mesh(new THREE.BoxGeometry(0.12, 1.35, 0.75), hullMat);
  fin.position.set(0, 0.52, -5.55);
  fin.rotation.x = -0.22;
  body.add(fin);

  // Landing skids
  for (const sx of [-0.92, 0.92]) {
    const skid = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.045, 3.4, 8), skidMat);
    skid.rotation.x = Math.PI * 0.5;
    skid.position.set(sx, -1.06, 0.35);
    body.add(skid);
  }

  // Spinning main rotor hub + blur disk + 2 blades
  const rotorPivot = new THREE.Group();
  rotorPivot.position.set(0, 0.96, 0.15);
  body.add(rotorPivot);

  const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.13, 0.55, 8), skidMat);
  mast.position.y = -0.22;
  rotorPivot.add(mast);

  const bladeA = new THREE.Mesh(new THREE.BoxGeometry(8.6, 0.03, 0.22), skidMat);
  const bladeB = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.03, 8.6), skidMat);
  rotorPivot.add(bladeA, bladeB);

  const rotorBlur = new THREE.Mesh(
    new THREE.CircleGeometry(4.35, 28),
    new THREE.MeshBasicMaterial({
      color: 0x8ea4be,
      transparent: true,
      opacity: 0.16,
      side: THREE.DoubleSide,
      depthWrite: false,
    })
  );
  rotorBlur.rotation.x = -Math.PI * 0.5;
  rotorPivot.add(rotorBlur);

  // Tail rotor
  const tailRotor = new THREE.Mesh(new THREE.BoxGeometry(0.04, 1.15, 0.12), skidMat);
  tailRotor.position.set(0.18, 0.65, -5.65);
  body.add(tailRotor);

  // Navigation lights & xenon emitter
  const navRed = new THREE.Mesh(new THREE.SphereGeometry(0.08, 8, 8), new THREE.MeshBasicMaterial({ color: 0xff2838 }));
  navRed.position.set(-0.98, -0.2, 0.9);
  body.add(navRed);
  const navGreen = new THREE.Mesh(new THREE.SphereGeometry(0.08, 8, 8), new THREE.MeshBasicMaterial({ color: 0x26ff78 }));
  navGreen.position.set(0.98, -0.2, 0.9);
  body.add(navGreen);

  const lampOrigin = new THREE.Object3D();
  lampOrigin.position.set(0, -0.68, 2.38);
  body.add(lampOrigin);

  const xenonBulb = new THREE.Mesh(
    new THREE.SphereGeometry(0.17, 10, 8),
    new THREE.MeshBasicMaterial({ color: 0xf6fbff })
  );
  lampOrigin.add(xenonBulb);

  // Lean additive volumetric searchlight cone (zero loops!)
  const coneLen = 22.0;
  const coneGeo = new THREE.ConeGeometry(3.4, coneLen, 22, 1, true);
  coneGeo.translate(0, -coneLen * 0.5, 0);
  coneGeo.rotateX(Math.PI * 0.5); // point along +Z
  const coneMat = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    blending: THREE.AdditiveBlending,
    uniforms: { uIntensity: { value: 0.24 } },
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      varying vec3 vNormalV;
      varying vec3 vViewPos;
      void main() {
        vUv = uv;
        vec4 mv = modelViewMatrix * vec4(position, 1.0);
        vViewPos = -mv.xyz;
        vNormalV = normalize(normalMatrix * normal);
        gl_Position = projectionMatrix * mv;
      }
    `,
    fragmentShader: /* glsl */ `
      precision highp float;
      uniform float uIntensity;
      varying vec2 vUv;
      varying vec3 vNormalV;
      varying vec3 vViewPos;
      void main() {
        float edge = pow(abs(dot(normalize(vNormalV), normalize(vViewPos))), 1.55);
        float along = smoothstep(0.0, 0.78, vUv.y) * smoothstep(1.0, 0.88, vUv.y);
        gl_FragColor = vec4(0.84, 0.93, 1.0, edge * along * uIntensity);
      }
    `,
  });
  const beamCone = new THREE.Mesh(coneGeo, coneMat);
  lampOrigin.add(beamCone);

  const curPos = new THREE.Vector3(0, 3.8, -11.0);
  const targetPos = new THREE.Vector3(0, 3.8, -11.0);
  const beamTarget = new THREE.Vector3(0, 0, 0);
  const tmpOrigin = new THREE.Vector3();
  let rotorIntensity = 0.45;
  let currentMode = 'patrol';

  return {
    group,
    update(dt, t, state = {}) {
      currentMode = state.mode || 'patrol';
      const playerPos = state.playerPos || new THREE.Vector3(0, 0.5, 1.8);

      if (currentMode === 'hover') {
        targetPos.set(
          Math.sin(t * 0.55) * 1.15,
          2.25 + Math.sin(t * 1.3) * 0.16,
          -8.15 + Math.cos(t * 0.45) * 0.45
        );
      } else {
        targetPos.set(
          Math.sin(t * 0.24) * 10.5,
          4.4 + Math.sin(t * 0.42) * 1.25,
          -12.5 + Math.cos(t * 0.24) * 3.8
        );
      }

      const lerpRate = Math.min(1, dt * (currentMode === 'hover' ? 1.5 : 1.0));
      curPos.lerp(targetPos, lerpRate);
      group.position.copy(curPos);

      // Face toward the pool center / player with subtle banking pitch
      const lookX = currentMode === 'hover' ? playerPos.x * 0.4 : Math.sin(t * 0.24 + 0.4) * 3.0;
      const desiredYaw = Math.atan2(lookX - curPos.x, 1.2 - curPos.z);
      body.rotation.y = desiredYaw;
      body.rotation.x = currentMode === 'hover' ? 0.08 + Math.sin(t * 1.6) * 0.025 : 0.12;
      body.rotation.z = (targetPos.x - curPos.x) * -0.025;

      rotorPivot.rotation.y += dt * 36.0;
      tailRotor.rotation.x += dt * 52.0;

      // Searchlight sweeps pool in patrol, locks gently onto player in hover
      if (state.searchlightLocked || currentMode === 'hover') {
        beamTarget.lerp(new THREE.Vector3(playerPos.x * 0.75, 0.0, Math.min(2.5, playerPos.z)), Math.min(1, dt * 2.5));
      } else {
        beamTarget.set(Math.sin(t * 0.68) * 5.2, 0.0, Math.cos(t * 0.43) * 2.6);
      }

      lampOrigin.getWorldPosition(tmpOrigin);
      beamCone.lookAt(beamTarget);
      const dist = tmpOrigin.distanceTo(beamTarget);
      beamCone.scale.set(1, 1, Math.min(1.3, dist / coneLen));

      const distToPool = Math.hypot(curPos.x, curPos.z + 2.0, curPos.y - 1.0);
      rotorIntensity = THREE.MathUtils.clamp(1.35 - distToPool * 0.075, 0.18, 1.0);
      coneMat.uniforms.uIntensity.value = 0.20 + rotorIntensity * 0.14;
    },
    getWorldPosition(out) {
      return out.copy(curPos);
    },
    getSearchlightOrigin(out) {
      return lampOrigin.getWorldPosition(out);
    },
    getSearchlightTarget(out) {
      return out.copy(beamTarget);
    },
    getRotorIntensity() {
      return rotorIntensity;
    },
    getMode() {
      return currentMode;
    },
  };
}
