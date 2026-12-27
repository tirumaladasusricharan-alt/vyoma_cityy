// Water: waves that roll in, break and run up the sand, spray blown off the crests, and living fountains.
window.VyomaSea = (() => {
  'use strict';
  const PHONE = /Mobi|Android|iPhone|iPad/i.test(navigator.userAgent), WEST = -284, LEVEL = -0.25;
  // One swell every ST seconds, SL apart, steeper as the water gets shallow; the shore line is near x = -288
  const GLSL = `
    const float SL = 9.0, ST = 4.6;
    float seaShift(float z) { return sin(z * 0.045) * 1.6 + sin(z * 0.017 + 1.3) * 2.4 + sin(z * 0.13) * 0.35; }
    float seaVary(float n, float z) { n = mod(n, 97.0); return 0.66 + 0.24 * sin(z * 0.11 + n * 2.4) + 0.10 * sin(z * 0.31 - n * 1.7); }
    float seaTall(float x) { return mix(0.13, 0.46, smoothstep(-320.0, -296.0, x)) * (1.0 - 0.88 * smoothstep(-295.0, -288.5, x)) * (1.0 - 0.6 * smoothstep(-360.0, -420.0, x)); }
    vec4 seaWave(vec2 p, float t) { // height, how near a crest, foam left behind it, distance ahead of it
      float P = (p.x - seaShift(p.y)) / SL - t / ST, n = floor(P), q = P - n, a = q * SL, b = (1.0 - q) * SL, s = smoothstep(-308.0, -295.0, p.x);
      float va = seaVary(n, p.y), vb = seaVary(n + 1.0, p.y), wa = mix(2.3, 0.62, s), wb = mix(2.7, 1.7, s);
      float c = max(exp(-a * a / (wa * wa)) * va, exp(-b * b / (wb * wb)) * vb);
      float R = (-288.5 - seaShift(p.y)) / SL - t / ST, up = 0.5 + 0.5 * cos(6.2832 * (R + 0.10));
      float h = c * seaTall(p.x) + 0.13 * up * up * smoothstep(-294.0, -288.0, p.x) + 0.022 * sin(p.y * 0.9 + p.x * 0.5 + t * 1.3) + 0.016 * sin(p.x * 1.4 - p.y * 0.6 - t * 1.9);
      return vec4(h, c, exp(-b / 2.4) * vb, a);
    }`;
  const uCalm = { value: 1 }; // no waves on ice or on molten ground

  function material(base) { // the city's water, with waves
    const m = base(), before = m.onBeforeCompile;
    m.onBeforeCompile = (s, r) => {
      before(s, r); s.uniforms.uCalm = uCalm;
      s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>\n attribute float aBed; varying float vBed; uniform vec4 vyHor; uniform float uCalm; ${GLSL}`)
        .replace('#include <begin_vertex>', '#include <begin_vertex>\n transformed.y += seaWave(position.xz, vyHor.w).x * uCalm; vBed = aBed;');
      s.fragmentShader = s.fragmentShader.replace('varying vec3 vWPos;', `varying vec3 vWPos; varying float vBed; uniform float uCalm; ${GLSL}
        float vyFoam = 0.0;
        float seaLace(vec2 p) { vec2 i = floor(p), f = fract(p); float a = 9.0, b = 9.0; for (int y = -1; y <= 1; y++) for (int x = -1; x <= 1; x++) { vec2 g = vec2(float(x), float(y)), o = fract(sin(vec2(dot(i + g, vec2(127.1, 311.7)), dot(i + g, vec2(269.5, 183.3)))) * 43758.5453);
          float d = length(g + 0.5 + 0.42 * sin(vyHor.w * 0.9 + 6.2831 * o) - f); if (d < a) { b = a; a = d; } else if (d < b) b = d; } return 1.0 - smoothstep(0.02, 0.42, b - a); }`)
        .replace('#include <normal_fragment_maps>', '#include <normal_fragment_maps>')
        .replace('diffuseColor.rgb = mix(vec3(0.012, 0.075, 0.085), diffuseColor.rgb, max(vyHot, vyIce));', `
          { vec4 w = seaWave(vWPos.xz, vyHor.w); float deep = max(0.0, vWPos.y - vBed), br = smoothstep(-300.0, -295.5, vWPos.x), far = 1.0 / (1.0 + length(vViewPosition) * 0.012);
            vec3 c = mix(vec3(0.050, 0.235, 0.220), vec3(0.012, 0.075, 0.085), smoothstep(0.1, 2.4, deep)) + vec3(0.004, 0.085, 0.075) * w.y * smoothstep(-316.0, -297.0, vWPos.x);
            float mask = max(max(smoothstep(0.42, 0.74, w.y) * br * 1.15, w.z * br * 0.95), (1.0 - smoothstep(0.03, 0.20, deep)) * 0.92);
            mask = max(mask, smoothstep(0.62, 0.84, w.y) * 0.34 * (1.0 - br) * smoothstep(-330.0, -300.0, vWPos.x));
            if (mask > 0.03) { vec2 p = vWPos.xz + vec2(-vyHor.w * 0.25, 0.0); float l = mix(0.45, seaLace(p * 2.1) * 0.62 + seaLace(p * 5.3 + 3.7) * 0.38, far); vyFoam = smoothstep(1.02 - mask, 1.42 - mask, l + 0.18) * smoothstep(0.0, 0.18, mask) * uCalm; }
            c = mix(c, vec3(0.80, 0.86, 0.88), vyFoam);
            diffuseColor.a = mix(mix(0.42, 0.95, smoothstep(0.0, 1.0, deep)), 0.95, vyFoam) * smoothstep(0.0, 0.035, deep);
            diffuseColor.rgb = mix(c, diffuseColor.rgb, max(vyHot, vyIce)); }`)
        .replace('normal = normalize(mat3(viewMatrix) * normalize(vec3(b.x * 0.10 * far, 1.0, b.y * 0.10 * far)));', `
            float e = 0.12, h0 = seaWave(p, t).x; vec2 sl = vec2(seaWave(p + vec2(e, 0.0), t).x - h0, seaWave(p + vec2(0.0, e), t).x - h0) / e * uCalm * far;
            normal = normalize(mat3(viewMatrix) * normalize(vec3(b.x * 0.10 * far - sl.x, 1.0, b.y * 0.10 * far - sl.y)));`)
        .replace('roughnessFactor = 0.05 + 0.16 * (1.0 - far);', 'roughnessFactor = mix(0.05 + 0.16 * (1.0 - far), 0.85, vyFoam);');
    };
    m.customProgramCacheKey = () => 'vySea'; return m;
  }

  function build(U, head, base) {
    const flat = surfWater.geometry.clone().rotateX(-Math.PI / 2), xs = [], zs = [], fine = PHONE ? 1.0 : .55; // the sheet that was there keeps the ponds and the river
    flat.dispose(); surfWater.geometry = new THREE.PlaneGeometry(750 - WEST, 1500).translate((750 + WEST) / 2, 0, 0);
    for (let x = WEST; x > -326; x -= fine) xs.push(x); for (let x = -326; x > -420; x -= fine * 3.4) xs.push(x); for (let x = -420; x >= -752; x -= 23.75) xs.push(x);
    const dz = PHONE ? 5.625 : 3.75; for (let z = -750; z < -562.5; z += 18.75) zs.push(z); for (let z = -562.5; z <= 562.5; z += dz) zs.push(z); for (let z = 581.25; z <= 750; z += 18.75) zs.push(z);
    const pos = [], nor = [], bed = [], idx = [], W = xs.length; for (const z of zs) for (const x of xs) { pos.push(x, 0, z); nor.push(0, 1, 0); bed.push(lawnY(x, z)); }
    for (let j = 0; j < zs.length - 1; j++) for (let i = 0; i < W - 1; i++) { const a = j * W + i; idx.push(a, a + 1, a + W, a + 1, a + W + 1, a + W); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); g.setAttribute('aBed', new THREE.Float32BufferAttribute(bed, 1)); g.setIndex(idx);
    const sea = new THREE.Mesh(g, material(base)); sea.position.y = LEVEL; sea.name = 'vySea'; sea.receiveShadow = true;
    sea.onBeforeRender = () => { const c = surfWater.material.color; sea.material.color.copy(c); uCalm.value = c.r > .45 ? 0 : 1; }; localWorldGroup.add(sea);

    // drops and mist torn off the breaking crests, always along the stretch of beach you are looking at
    const N = PHONE ? 1100 : 3200, r = new Float32Array(N * 4), p = new Float32Array(N * 3); for (let i = 0; i < r.length; i++) r[i] = Math.random();
    const s = new THREE.BufferGeometry(); s.setAttribute('position', new THREE.BufferAttribute(p, 3)); s.setAttribute('aRnd', new THREE.BufferAttribute(r, 4));
    const spray = new THREE.Points(s, new THREE.ShaderMaterial({ uniforms: Object.assign({ uCalm }, U), transparent: true, depthWrite: false,
      vertexShader: `${head} uniform float uCalm; attribute vec4 aRnd; varying float vA; ${GLSL} void main() {
        float t = vyHor.w, z = cameraPosition.z + mod(aRnd.x * 110.0 - cameraPosition.z, 110.0) - 55.0, XA = -299.0, sh = seaShift(z);
        float u = fract((sh - XA) / SL + t / ST), u0 = mix(0.18, 0.98, aRnd.y), age = fract(u - u0) * ST, mist = step(0.80, aRnd.w), life = mix(0.55 + 0.55 * aRnd.z, 1.5, mist);
        float xb = XA + u0 * SL, n = floor((xb - sh) / SL - (t - age) / ST + 0.5), v = seaVary(n, z);
        vec3 q = vec3(xb + (SL / ST) * age * mix(1.15, 0.75, mist) + (aRnd.z - 0.3) * 0.7 * age, ${LEVEL.toFixed(2)} + seaTall(xb) * v + mix((0.45 + 1.25 * fract(aRnd.w * 7.0)) * age - 2.3 * age * age, 0.10 * age, mist), z + (fract(aRnd.w * 13.0) - 0.5) * 0.8 * age);
        vA = (age < life && q.y > ${(LEVEL + .02).toFixed(2)} && cameraPosition.x < -215.0 ? 1.0 : 0.0) * (1.0 - age / life) * smoothstep(0.50, 0.72, v) * mix(0.75, 0.10, mist) * uCalm;
        vec4 mv = viewMatrix * vec4(q, 1.0); gl_Position = vA > 0.0 ? projectionMatrix * mv : vec4(2.0, 2.0, 2.0, 1.0); gl_PointSize = clamp(vyCam.w * mix(0.025 + 0.045 * aRnd.z, 0.55, mist) / -mv.z, 1.5, 120.0); }`,
      fragmentShader: `${head} varying float vA; void main() { float d = length(gl_PointCoord - 0.5) * 2.0; if (d > 1.0) discard; gl_FragColor = vec4(vyHor.rgb * 0.95 + vyGlow.rgb * vySun.w * 0.20 + vec3(0.04), (1.0 - d * d) * vA); }` }));
    spray.frustumCulled = false; spray.renderOrder = 3; localWorldGroup.add(spray);
  }

  // Fountains: a plume from the top, a curtain falling off the bowl, drops jumping where it lands, a little mist
  let drops = null;
  const mat = {};
  function water(U, head, small) {
    return mat[small] = mat[small] || new THREE.ShaderMaterial({ uniforms: U, transparent: true, depthWrite: false,
      vertexShader: `${head} attribute vec4 aRnd; varying float vA; varying float vK; void main() {
        float k = aRnd.w, a = aRnd.y * 6.2832, w = vyHor.w, z = aRnd.z; vec3 d = vec3(cos(a), 0.0, sin(a)), p; float size;
        if (k < 0.42) { float t = fract(w * 0.80 + aRnd.x), T = t * 1.02; p = d * (0.03 + 0.42 * z * z) * T + vec3(0.0, (2.55 + 0.65 * sin(aRnd.x * 40.0)) * T - 3.05 * T * T, 0.0); vA = (1.0 - t * 0.55) * 0.42; vK = 0.0; size = 0.050 + 0.045 * z; }
        else if (k < 0.78) { float t = fract(w * 1.85 + aRnd.x), T = t * 0.52; p = d * (0.555 + 0.30 * T + 0.02 * z) + vec3(0.0, -0.01 - 2.6 * T * T, 0.0); vA = 0.40; vK = 0.0; size = 0.045 + 0.035 * z; }
        else if (k < 0.95) { float t = fract(w * 2.3 + aRnd.x), T = t * 0.42; p = d * (0.70 + (z - 0.45) * 0.42 * t) + vec3(0.0, -0.71 + (0.7 + 0.5 * z) * T - 2.7 * T * T, 0.0); vA = step(-0.735, p.y) * 0.62 * (1.0 - t); vK = 1.0; size = 0.020 + 0.026 * z; }
        else { float t = fract(w * 0.35 + aRnd.x); p = d * (0.50 + 0.35 * z) + vec3(0.0, -0.62 + 0.45 * t, 0.0); vA = 0.055 * sin(3.1416 * t); vK = 1.0; size = 0.42; }
        ${small ? 'if (k >= 0.42) vA = 0.0;' : ''}
        vec4 mv = modelViewMatrix * vec4(p, 1.0); float s = length(modelMatrix[1].xyz); gl_Position = vA > 0.0 ? projectionMatrix * mv : vec4(2.0, 2.0, 2.0, 1.0); gl_PointSize = clamp(vyCam.w * size * s / -mv.z, 1.5, 90.0); }`,
      fragmentShader: `${head} varying float vA; varying float vK; void main() { vec2 q = (gl_PointCoord - 0.5) * mix(vec2(6.0, 2.0), vec2(2.0), vK); float d = length(q); if (d > 1.0) discard;
        gl_FragColor = vec4(vyHor.rgb * 0.95 + vyGlow.rgb * vySun.w * 0.20 + vec3(0.22, 0.17, 0.11) * vyEnv.w, (1.0 - d * d) * vA); }` });
  }
  function jet(U, head, parent, x, y, z, s = 1) {
    if (!drops) { const N = PHONE ? 420 : 1100, r = new Float32Array(N * 4); for (let i = 0; i < r.length; i++) r[i] = Math.random(); drops = new THREE.BufferGeometry(); drops.setAttribute('position', new THREE.BufferAttribute(new Float32Array(N * 3), 3)); drops.setAttribute('aRnd', new THREE.BufferAttribute(r, 4)); drops.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 1.4); }
    const m = new THREE.Points(drops, water(U, head, s < 1)); m.position.set(x, y, z); m.scale.setScalar(s); m.renderOrder = 3; parent.add(m); return m;
  }
  // Rings running over the pools
  function pool(m, spots) {
    const c = spots.slice(0, 4); while (c.length < 4) c.push([1e4, 0, 1e4]);
    m.onBeforeCompile = (s) => {
      s.uniforms.uWell = { value: c.map(q => new THREE.Vector2(q[0], q[2])) };
      s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\n varying vec3 vWPos;').replace('#include <begin_vertex>', '#include <begin_vertex>\n vWPos = (modelMatrix * vec4(transformed, 1.0)).xyz;');
      s.fragmentShader = s.fragmentShader.replace('#include <fog_pars_fragment>', '#include <fog_pars_fragment>\n varying vec3 vWPos; uniform vec2 uWell[4];')
        .replace('#include <normal_fragment_maps>', `{ vec2 p = vWPos.xz, n = (texture2D(vyNrm, p * 0.55 + vyHor.w * 0.05).xy + texture2D(vyNrm, p.yx * 0.9 - vyHor.w * 0.07).xy - 1.0) * 0.30;
          for (int i = 0; i < 4; i++) { vec2 d = p - uWell[i]; float l = length(d); if (l < 1.2) n += d / (l + 0.01) * sin(abs(l - 0.70) * 46.0 - vyHor.w * 10.0) * 0.17 * exp(-abs(l - 0.70) * 4.0); }
          if (abs(vWPos.y) < 90.0) normal = normalize(mat3(viewMatrix) * normalize(vec3(n.x, 1.0, n.y))); }`);
    };
    m.customProgramCacheKey = () => 'vyPool2'; return m;
  }
  return { build, jet, pool };
})();
