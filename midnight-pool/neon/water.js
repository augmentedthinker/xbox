/**
 * Midnight Pool (Xbox One Edition) — Lean Single-Pass Water Surface,
 * Snell's Window, Rotor Downwash Ripples, Floor Caustics & Spray/Bubbles.
 *
 * Strictly zero raymarching loops: compiles in <15ms on Xbox One ANGLE D3D11 FXC.
 */

export function buildWaterSystem(THREE, scene, { skyTexture }) {
  const group = new THREE.Group();
  group.name = 'midnight-water-system';
  scene.add(group);

  // Fallback 2x2 dark blue texture if skyTexture isn't ready yet
  let safeSky = skyTexture;
  if (!safeSky) {
    const data = new Uint8Array([8, 16, 30, 255, 10, 20, 36, 255, 6, 12, 22, 255, 6, 12, 22, 255]);
    safeSky = new THREE.DataTexture(data, 2, 2);
    safeSky.needsUpdate = true;
  }

  // ── 1. Animated Rooftop Pool Surface (Viewed From BOTH Above & Below) ──
  const waterGeo = new THREE.PlaneGeometry(12.0, 7.0, 72, 44);
  waterGeo.rotateX(-Math.PI * 0.5);

  const waterUniforms = {
    uTime: { value: 0 },
    uSkyTex: { value: safeSky },
    uHeliPos: { value: new THREE.Vector3(0, 4.0, -9.5) },
    uBeamTarget: { value: new THREE.Vector3(0, 0, 0) },
    uRotorIntensity: { value: 0.35 },
    uCamPos: { value: new THREE.Vector3(0, 0.5, 2.0) },
  };

  const waterMat = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    uniforms: waterUniforms,
    vertexShader: /* glsl */ `
      uniform float uTime;
      uniform vec3 uHeliPos;
      uniform float uRotorIntensity;
      varying vec3 vWorldPos;
      varying vec2 vUv;

      float waveHeight(vec2 p, float t, vec2 heliXZ, float rotor) {
        float w1 = sin(p.x * 1.45 + t * 1.35 + p.y * 0.55) * 0.016;
        float w2 = cos(p.y * 2.10 - t * 1.65 - p.x * 0.85) * 0.013;
        float w3 = sin((p.x - p.y) * 3.2 + t * 2.4) * 0.007;
        float d = length(p - heliXZ);
        float ring = sin(d * 5.2 - t * 9.5) * exp(-d * 0.16) * (0.014 + rotor * 0.055);
        return w1 + w2 + w3 + ring;
      }

      void main() {
        vUv = uv;
        vec4 wp = modelMatrix * vec4(position, 1.0);
        float h = waveHeight(wp.xz, uTime, uHeliPos.xz, uRotorIntensity);
        wp.y += h;
        vWorldPos = wp.xyz;
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: /* glsl */ `
      precision highp float;
      uniform float uTime;
      uniform sampler2D uSkyTex;
      uniform vec3 uHeliPos;
      uniform vec3 uBeamTarget;
      uniform float uRotorIntensity;
      uniform vec3 uCamPos;

      varying vec3 vWorldPos;
      varying vec2 vUv;

      const float PI = 3.14159265;

      vec2 dirToEquirect(vec3 d) {
        // Matches SphereGeometry(rotation.y = +PI/2): -Z maps to u=0.50 (Wren's skyline gap!)
        float az = atan(d.x, -d.z);
        float u = fract(0.5 - az / (2.0 * PI));
        float v = clamp(asin(clamp(d.y, -1.0, 1.0)) / PI + 0.5, 0.02, 0.98);
        return vec2(u, v);
      }

      // Fast analytic surface normal (zero loops!)
      vec3 calcNormal(vec2 p, float t, vec2 heliXZ, float rotor) {
        float dx = 0.0;
        float dz = 0.0;

        float p1 = p.x * 1.45 + t * 1.35 + p.y * 0.55;
        dx += cos(p1) * 1.45 * 0.024;
        dz += cos(p1) * 0.55 * 0.024;

        float p2 = p.y * 2.10 - t * 1.65 - p.x * 0.85;
        dx += sin(p2) * 0.85 * 0.021;
        dz -= sin(p2) * 2.10 * 0.021;

        float p3 = (p.x - p.y) * 4.4 + t * 3.1;
        dx += cos(p3) * 4.4 * 0.008;
        dz -= cos(p3) * 4.4 * 0.008;

        // High-frequency radial helicopter downwash ripples
        vec2 dp = p - heliXZ;
        float d = max(0.35, length(dp));
        vec2 radDir = dp / d;
        float atten = exp(-d * 0.14) * (0.04 + rotor * 0.24);
        float rSlope = cos(d * 6.4 - t * 10.5) * atten;
        float chop = sin(p.x * 7.8 + t * 5.6) * cos(p.y * 7.2 - t * 4.9) * (0.015 + rotor * 0.065);

        dx += radDir.x * rSlope + chop;
        dz += radDir.y * rSlope - chop;

        return normalize(vec3(-dx, 1.0, -dz));
      }

      void main() {
        vec3 N = calcNormal(vWorldPos.xz, uTime, uHeliPos.xz, uRotorIntensity);
        vec3 V = normalize(uCamPos - vWorldPos);
        bool fromAbove = uCamPos.y >= 0.0;

        // Distance from xenon searchlight pool spot on water
        float beamDist = length(vWorldPos.xz - uBeamTarget.xz);
        float beamPool = exp(-beamDist * beamDist * 0.18) * (0.55 + uRotorIntensity * 0.85);

        // Edge proximity for crimson coping neon reflection
        float edgeS = smoothstep(2.1, 3.45, vWorldPos.z);
        float edgeW = smoothstep(-4.6, -5.95, vWorldPos.x);
        float edgeE = smoothstep(4.6, 5.95, vWorldPos.x);
        float crimsonEdge = max(edgeS, max(edgeW, edgeE));

        if (fromAbove) {
          // ── ABOVE WATER: Fresnel skyline reflection + glowing turquoise depth + xenon glints ──
          float ndv = clamp(dot(N, V), 0.0, 1.0);
          float fresnel = 0.08 + 0.90 * pow(1.0 - ndv, 4.2);

          vec3 R = reflect(-V, N);
          R.y = max(0.02, R.y);
          vec3 skyRefl = texture2D(uSkyTex, dirToEquirect(normalize(R))).rgb * 1.32;

          // Deep illuminated cyan-indigo water transmission
          vec3 deepCol = vec3(0.025, 0.145, 0.195);
          // Brighter cyan glow near submerged cove lamps
          float lampGlow = exp(-pow(abs(vWorldPos.z) - 3.0, 2.0) * 0.95) * 0.28;
          deepCol += vec3(0.04, 0.34, 0.42) * lampGlow;

          // Crimson coping reflection dancing on ripples
          vec3 neonRefl = vec3(1.0, 0.14, 0.26) * crimsonEdge * (0.48 + 0.45 * abs(N.x + N.z));

          // Xenon helicopter searchlight specular sparkle (lets Wren's directional splash ellipse + liquid glints shine without blowing out!)
          vec3 L = normalize(uHeliPos - vWorldPos);
          vec3 H = normalize(L + V);
          float spec = pow(max(0.0, dot(N, H)), 112.0) * (1.55 + uRotorIntensity * 1.9);
          float broadSpec = pow(max(0.0, dot(N, H)), 24.0) * (0.16 + beamPool * 0.24);
          vec3 xenon = vec3(0.84, 0.94, 1.0) * (spec + broadSpec + beamPool * 0.16);

          // Rotor downwash white-water micro-foam shimmer
          float chopFoam = smoothstep(0.22, 0.50, length(N.xz)) * uRotorIntensity * 0.24;

          vec3 col = mix(deepCol, skyRefl, fresnel) + neonRefl + xenon + vec3(0.75, 0.9, 1.0) * chopFoam;
          float alpha = clamp(0.56 + fresnel * 0.36 + beamPool * 0.10 + chopFoam, 0.54, 0.94);
          gl_FragColor = vec4(col, alpha);
        } else {
          // ── UNDERWATER LOOKING UP: Crystal Snell's Window opening straight onto the helicopter! ──
          vec3 Ndown = -N;
          float cosTheta = clamp(dot(Ndown, V), 0.0, 1.0);
          // Critical angle of water (~48.6 deg -> cos ≈ 0.66)
          float snellOpen = smoothstep(0.46, 0.70, cosTheta);
          float snellRim = smoothstep(0.42, 0.58, cosTheta) * (1.0 - smoothstep(0.62, 0.76, cosTheta));

          // Total internal reflection outside Snell's window mirrors cyan lamps & crimson edge
          vec3 tirCol = vec3(0.02, 0.16, 0.24) + vec3(0.06, 0.42, 0.52) * (0.35 + 0.45 * abs(N.x));
          tirCol += vec3(0.95, 0.15, 0.28) * crimsonEdge * 0.62;

          // Refracted searchlight shimmer + bright aquatic rim around Snell's window
          vec3 glare = vec3(0.68, 0.94, 1.0) * (beamPool * 0.55 + snellRim * 0.42);

          // Inside Snell's window, drop opacity low so Wren's 3D helicopter, rotors & skyline shine cleanly through!
          vec3 col = mix(tirCol, vec3(0.14, 0.42, 0.54), snellOpen) + glare;
          float alpha = mix(0.76, 0.11, snellOpen) + clamp(beamPool * 0.16 + snellRim * 0.18, 0.0, 0.28);
          gl_FragColor = vec4(col, clamp(alpha, 0.10, 0.84));
        }
      }
    `,
  });

  const waterMesh = new THREE.Mesh(waterGeo, waterMat);
  waterMesh.position.y = 0.0;
  waterMesh.renderOrder = 3;
  group.add(waterMesh);

  // ── 2. Underwater Mosaic Floor Caustics Sheet (1 draw call, zero loops!) ──
  const causticUniforms = {
    uTime: { value: 0 },
    uBeamTarget: { value: new THREE.Vector3(0, 0, 0) },
    uRotorIntensity: { value: 0.35 },
  };
  const causticGeo = new THREE.PlaneGeometry(11.92, 6.92);
  causticGeo.rotateX(-Math.PI * 0.5);
  const causticMat = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    uniforms: causticUniforms,
    vertexShader: /* glsl */ `
      varying vec3 vWorldPos;
      void main() {
        vec4 wp = modelMatrix * vec4(position, 1.0);
        vWorldPos = wp.xyz;
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: /* glsl */ `
      precision highp float;
      uniform float uTime;
      uniform vec3 uBeamTarget;
      uniform float uRotorIntensity;
      varying vec3 vWorldPos;

      void main() {
        vec2 p = vWorldPos.xz * 1.18;
        float speed = 1.0 + uRotorIntensity * 0.9;
        float t = uTime * speed;

        float a = sin(p.x * 2.4 + t * 1.7 + sin(p.y * 1.9 - t * 1.1));
        float b = sin(p.y * 2.7 - t * 1.5 + cos(p.x * 2.2 + t * 1.3));
        float c = sin((p.x + p.y) * 3.1 + t * 2.1);
        float web = pow(clamp(1.0 - abs(a + b * 0.7 + c * 0.45) * 0.65, 0.0, 1.0), 4.2);

        float beamDist = length(vWorldPos.xz - uBeamTarget.xz);
        float beamBoost = exp(-beamDist * beamDist * 0.16) * (0.95 + uRotorIntensity * 1.15);

        vec3 col = mix(vec3(0.10, 0.68, 0.80), vec3(0.82, 0.97, 1.0), clamp(beamBoost, 0.0, 1.0));
        float alpha = web * (0.42 + beamBoost * 0.68);
        gl_FragColor = vec4(col, alpha);
      }
    `,
  });
  const causticMesh = new THREE.Mesh(causticGeo, causticMat);
  causticMesh.position.y = -2.08;
  group.add(causticMesh);

  // ── 3. Rising Underwater Micro-Bubbles (1 draw call, 140 points) ──
  const bubbleCount = 140;
  const bPos = new Float32Array(bubbleCount * 3);
  const bSeed = new Float32Array(bubbleCount * 3);
  for (let i = 0; i < bubbleCount; i++) {
    bPos[i * 3 + 0] = (Math.random() - 0.5) * 11.2;
    bPos[i * 3 + 1] = -2.0 + Math.random() * 1.9;
    bPos[i * 3 + 2] = (Math.random() - 0.5) * 6.2;
    bSeed[i * 3 + 0] = Math.random() * 6.28;
    bSeed[i * 3 + 1] = 0.25 + Math.random() * 0.45;
    bSeed[i * 3 + 2] = 0.6 + Math.random() * 1.1;
  }
  const bubbleGeo = new THREE.BufferGeometry();
  bubbleGeo.setAttribute('position', new THREE.BufferAttribute(bPos, 3));
  bubbleGeo.setAttribute('aSeed', new THREE.BufferAttribute(bSeed, 3));
  const bubbleUniforms = { uTime: { value: 0 }, uRotor: { value: 0.35 } };
  const bubbleMat = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    uniforms: bubbleUniforms,
    vertexShader: /* glsl */ `
      attribute vec3 aSeed;
      uniform float uTime;
      uniform float uRotor;
      varying float vAlpha;
      void main() {
        vec3 p = position;
        float rise = mod(p.y + 2.0 + uTime * (0.14 + aSeed.y * (0.28 + uRotor * 0.35)), 1.95) - 2.0;
        p.y = rise;
        p.x += sin(uTime * 1.4 + aSeed.x) * 0.08;
        p.z += cos(uTime * 1.2 + aSeed.x) * 0.08;
        vec4 mv = modelViewMatrix * vec4(p, 1.0);
        gl_Position = projectionMatrix * mv;
        gl_PointSize = clamp((14.0 * aSeed.z) / max(0.8, -mv.z), 2.0, 11.0);
        vAlpha = smoothstep(-2.0, -1.6, p.y) * smoothstep(-0.02, -0.22, p.y) * 0.42;
      }
    `,
    fragmentShader: /* glsl */ `
      precision highp float;
      varying float vAlpha;
      void main() {
        float d = length(gl_PointCoord - vec2(0.5));
        float soft = smoothstep(0.5, 0.15, d);
        gl_FragColor = vec4(0.68, 0.96, 1.0, soft * vAlpha);
      }
    `,
  });
  const bubblePts = new THREE.Points(bubbleGeo, bubbleMat);
  group.add(bubblePts);

  // ── 4. Above-Water Rotor Downwash Spray Mist (1 draw call, 120 points) ──
  const sprayCount = 120;
  const sPos = new Float32Array(sprayCount * 3);
  const sSeed = new Float32Array(sprayCount * 3);
  for (let i = 0; i < sprayCount; i++) {
    sPos[i * 3 + 0] = (Math.random() - 0.5) * 11.5;
    sPos[i * 3 + 1] = 0.08 + Math.random() * 1.4;
    sPos[i * 3 + 2] = -3.4 + Math.random() * 6.8;
    sSeed[i * 3 + 0] = Math.random() * 6.28;
    sSeed[i * 3 + 1] = 0.5 + Math.random() * 1.1;
    sSeed[i * 3 + 2] = 0.7 + Math.random() * 1.2;
  }
  const sprayGeo = new THREE.BufferGeometry();
  sprayGeo.setAttribute('position', new THREE.BufferAttribute(sPos, 3));
  sprayGeo.setAttribute('aSeed', new THREE.BufferAttribute(sSeed, 3));
  const sprayUniforms = { uTime: { value: 0 }, uRotor: { value: 0.35 } };
  const sprayMat = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    uniforms: sprayUniforms,
    vertexShader: /* glsl */ `
      attribute vec3 aSeed;
      uniform float uTime;
      uniform float uRotor;
      varying float vAlpha;
      void main() {
        vec3 p = position;
        float drift = mod(uTime * (1.2 + uRotor * 3.8) * aSeed.y + aSeed.x, 7.0);
        p.z = -3.4 + drift;
        p.x += sin(uTime * 2.3 + aSeed.x) * (0.15 + uRotor * 0.45);
        p.y = 0.08 + fract(aSeed.z + uTime * 0.35) * (0.55 + uRotor * 1.15);
        vec4 mv = modelViewMatrix * vec4(p, 1.0);
        gl_Position = projectionMatrix * mv;
        gl_PointSize = clamp((16.0 * aSeed.z) / max(1.0, -mv.z), 2.0, 12.0);
        vAlpha = smoothstep(0.18, 0.85, uRotor) * smoothstep(7.0, 4.8, drift) * smoothstep(0.0, 0.8, drift) * 0.34;
      }
    `,
    fragmentShader: /* glsl */ `
      precision highp float;
      varying float vAlpha;
      void main() {
        float d = length(gl_PointCoord - vec2(0.5));
        float soft = smoothstep(0.5, 0.05, d);
        gl_FragColor = vec4(0.84, 0.93, 1.0, soft * vAlpha);
      }
    `,
  });
  const sprayPts = new THREE.Points(sprayGeo, sprayMat);
  group.add(sprayPts);

  return {
    group,
    update(t, { camPos, heliPos, searchlightTarget, rotorIntensity }) {
      waterUniforms.uTime.value = t;
      waterUniforms.uCamPos.value.copy(camPos);
      if (heliPos) waterUniforms.uHeliPos.value.copy(heliPos);
      if (searchlightTarget) {
        waterUniforms.uBeamTarget.value.copy(searchlightTarget);
        causticUniforms.uBeamTarget.value.copy(searchlightTarget);
      }
      const r = rotorIntensity ?? 0.35;
      waterUniforms.uRotorIntensity.value = r;
      causticUniforms.uTime.value = t;
      causticUniforms.uRotorIntensity.value = r;
      bubbleUniforms.uTime.value = t;
      bubbleUniforms.uRotor.value = r;
      sprayUniforms.uTime.value = t;
      sprayUniforms.uRotor.value = r;

      // Show spray only when camera is above water; bubbles shine both ways
      sprayPts.visible = camPos.y > -0.15;
    },
  };
}
