/* Vyoma City 3D: visual layer (rendering only).
 *
 * Loaded after three.min.js and before the main script in index.html, which calls
 * VyomaGraphics.render() where it used to call renderer.render(scene, camera).
 * Nothing in here changes simulation state, controls, UI or layout: it re-dresses the
 * existing scene (materials, lights, sky, water, foliage), batches the thousands of small
 * static meshes into a few draw calls, and runs the HDR post-processing chain.
 *
 * Quality adapts to the measured frame rate. To pin a level for testing, open the page
 * with ?gfx=0 (best) ... ?gfx=4 (fastest).
 */
(function () {
  'use strict';
  const query = new URLSearchParams(location.search).get('gfx');
  if (typeof THREE === 'undefined') return;

  // Safety net for weak devices: if the browser died or lost its graphics chip while starting, the next
  // visit tries a lighter version of the same look, and after that the lightest one. There is no other look.
  // Open the page with ?gfx=debug to see what this device is doing, or ?gfx=reset to try again from scratch.
  const PHONE = window.VYOMA_PHONE;
  const KEY = 'vyomaGfx3', note = { get() { try { return JSON.parse(localStorage.getItem(KEY)) || {}; } catch (e) { return {}; } }, set(v) { try { localStorage.setItem(KEY, JSON.stringify(v)); return true; } catch (e) { return false; } } };
  if (query === 'reset') note.set({});
  const past = note.get(), auto = query === null || query === 'info' || query === 'debug' || query === 'reset';
  const tries = auto && past.until > Date.now() ? Math.min(2, past.tries || 0) : 0, LITE = tries > 0, TINY = tries > 1;
  const infoBox = (text) => { // a small tag on the left edge, clear of the controls; tap it for the details
    const d = document.createElement('div'), tag = document.createElement('span'), more = document.createElement('div');
    d.style.cssText = 'position:fixed;left:0;top:45%;z-index:9999;max-width:70vw;padding:3px 7px;border-radius:0 6px 6px 0;background:#000a;color:#8f8;font:10px monospace;cursor:pointer'; more.style.cssText = 'display:none;white-space:pre-wrap;margin-top:4px';
    d.append(tag, more); d.onclick = () => { more.style.display = more.style.display === 'none' ? 'block' : 'none'; };
    d.say = (t) => { tag.textContent = 'graphics'; more.textContent = t; }; d.say(text); document.body.appendChild(d); return d;
  };
  let gaveUp = false, settled = !auto;
  const failNote = (why) => note.set({ tries: Math.min(2, tries + 1), until: Date.now() + 36e5, why: String(why).slice(0, 600) });
  function settle() { if (!settled && !gaveUp) { settled = true; note.set(tries ? past : {}); } } // started fine, or the person simply left
  if (auto && PHONE) {
    failNote('the page closed while starting' + (LITE ? ' (light version)' : ''));
    addEventListener('pagehide', settle);
    document.addEventListener('visibilitychange', () => { if (document.hidden) settle(); });
  }
  const AGAIN = 'vyomaAgain'; let reloads = 0; try { reloads = (JSON.parse(sessionStorage.getItem(AGAIN)) || []).filter((t) => t > Date.now() - 3e5).length; } catch (e) { reloads = 9; }
  function reload() { try { sessionStorage.setItem(AGAIN, JSON.stringify([...(JSON.parse(sessionStorage.getItem(AGAIN)) || []), Date.now()].slice(-9))); } catch (e) { /* private window */ } location.reload(); }
  function sorry() { // nothing lighter is left: say so and offer another try
    const d = document.createElement('div'); d.style.cssText = 'position:absolute;inset:0;z-index:5;display:flex;flex-direction:column;gap:14px;align-items:center;justify-content:center;padding:24px;text-align:center;color:#eaf2fb;font:600 16px system-ui,sans-serif;background:linear-gradient(#2f5f9a,#a9c4dc)';
    d.textContent = 'The 3D city could not start. Close other apps or tabs, then try again.'; const b = document.createElement('button'); b.textContent = 'Try again'; b.style.cssText = 'padding:12px 22px;border:0;border-radius:10px;background:#0ea5e9;color:#fff;font:600 16px system-ui,sans-serif'; b.onclick = () => location.reload(); d.append(b); renderer.domElement.after(d);
  }
  function giveUp(why) { // reload into the next lighter version
    if (gaveUp) return; gaveUp = true; console.warn('The graphics stopped, starting a lighter version:', why); G.failed = true;
    if (auto) failNote(why); if (auto && reloads < 4) reload(); else sorry();
  }
  function lost() { // a phone takes the graphics chip away from a page in the background: that is no fault, the city simply starts again when the person returns
    if (gaveUp) return; if (!settled && !document.hidden) return giveUp('graphics context lost'); gaveUp = true; G.failed = true;
    const back = () => { if (!document.hidden) { if (reloads < 4) reload(); else sorry(); } }; if (document.hidden) document.addEventListener('visibilitychange', back); else back();
  }

  // ---------------------------------------------------------------------------
  // Shared uniforms. Plain {x,y,z,w} objects are kept by reference when three.js
  // clones a material's uniforms, so updating one object here updates every shader.
  // ---------------------------------------------------------------------------
  const v4 = (x = 0, y = 0, z = 0, w = 0) => ({ x, y, z, w });
  const U = {
    vyCam: { value: v4(1, 1, 1, 1) },     // tan(half fov) x, y, render width, render height
    vySun: { value: v4(0, 1, 0, 1) },     // sun direction, glow strength
    vyMoon: { value: v4(0, 1, 0, 0) },    // moon direction, visibility
    vyZen: { value: v4() },               // zenith colour, cloud cover
    vyHor: { value: v4() },               // horizon colour, time in seconds
    vyGlow: { value: v4() },              // sun colour, rain wetness
    vyEnv: { value: v4(0, 0, 0, 1) }      // night factor, share of lit windows, -, street lighting on
  };
  const setV = (u, c, w) => { u.value.x = c.r ?? c.x ?? c[0]; u.value.y = c.g ?? c.y ?? c[1]; u.value.z = c.b ?? c.z ?? c[2]; if (w !== undefined) u.value.w = w; };

  const CITY = { x: 0, z: -6, size: 228, res: 1300 };

  function dataTexture(data, size, repeat) {
    const t = new THREE.DataTexture(data, size, size, THREE.RGBAFormat);
    t.wrapS = t.wrapT = repeat ? THREE.RepeatWrapping : THREE.ClampToEdgeWrapping;
    t.magFilter = THREE.LinearFilter;
    t.minFilter = repeat ? THREE.LinearMipmapLinearFilter : THREE.LinearFilter;
    t.generateMipmaps = !!repeat;
    t.anisotropy = repeat ? 4 : 1;
    t.needsUpdate = true;
    t.clone = function () { return this; }; // keep one shared copy across all materials
    return t;
  }

  // Private generator: never consumes Math.random(), so the simulation's own sequence is untouched.
  let seedState = 90210;
  const rnd = () => { seedState = (seedState * 16807) % 2147483647; return seedState / 2147483647; };

  // Tileable gradient noise (4 independent channels) and a matching normal map.
  const NOISE = (function () {
    const S = 256, out = new Uint8Array(S * S * 4), f = [];
    for (let c = 0; c < 4; c++) {
      const acc = new Float32Array(S * S);
      let amp = 1;
      for (let cells = 5; cells <= 80; cells *= 2, amp *= 0.56) {
        const ga = new Float32Array(cells * cells).map(() => rnd() * 6.2832), gx = ga.map(Math.cos), gy = ga.map(Math.sin), st = cells / S;
        for (let y = 0; y < S; y++) {
          const v = y * st, y0 = v | 0, fy = v - y0, sy = fy * fy * fy * (fy * (fy * 6 - 15) + 10), r0 = y0 * cells, r1 = ((y0 + 1) % cells) * cells;
          for (let x = 0; x < S; x++) {
            const u = x * st, x0 = u | 0, fx = u - x0, sx = fx * fx * fx * (fx * (fx * 6 - 15) + 10), x1 = (x0 + 1) % cells;
            const a = gx[r0 + x0] * fx + gy[r0 + x0] * fy, b = gx[r0 + x1] * (fx - 1) + gy[r0 + x1] * fy;
            const d = gx[r1 + x0] * fx + gy[r1 + x0] * (fy - 1), e = gx[r1 + x1] * (fx - 1) + gy[r1 + x1] * (fy - 1);
            acc[y * S + x] += amp * ((a + (b - a) * sx) * (1 - sy) + (d + (e - d) * sx) * sy);
          }
        }
      }
      let v2 = 0; for (const v of acc) v2 += v * v;
      const k = 0.2 / Math.sqrt(v2 / acc.length); // same contrast in every channel: mean .5, deviation .2
      for (let i = 0; i < acc.length; i++) { acc[i] = Math.max(0, Math.min(1, 0.5 + acc[i] * k)); out[i * 4 + c] = acc[i] * 255; }
      f.push(acc);
    }
    const nrm = new Uint8Array(S * S * 4), h = f[0];
    for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) {
      const dx = h[y * S + (x + 1) % S] - h[y * S + (x + S - 1) % S];
      const dy = h[((y + 1) % S) * S + x] - h[((y + S - 1) % S) * S + x], i = (y * S + x) * 4;
      nrm[i] = 127.5 - Math.max(-1, Math.min(1, dx * 6)) * 127; nrm[i + 1] = 127.5 - Math.max(-1, Math.min(1, dy * 6)) * 127;
      nrm[i + 2] = 255; nrm[i + 3] = 255;
    }
    return { tex: dataTexture(out, S, true), nrm: dataTexture(nrm, S, true), raw: f };
  })();
  U.vyDeep = { value: { x: 0, y: 1, z: 0, w: 1 } }; // the visitor is under water: on, how murky, sea or lake, daylight
  U.vyNoise = { value: NOISE.tex };
  U.vyNrm = { value: NOISE.nrm };
  const FLORA = window.VyomaFlora; U.vyDet = { value: FLORA.detail };
  const lampData = new Uint8Array(CITY.res * CITY.res * 4);
  U.vyLamp = { value: dataTexture(lampData, CITY.res, false) };   // rgb: baked street light, a: indoors
  const maskData = new Uint8Array(CITY.res * CITY.res * 4);
  U.vyMask = { value: dataTexture(maskData, CITY.res, false) };   // r: ground covered by road/building

  // ---------------------------------------------------------------------------
  // GLSL shared by every fogged material: sky colour, aerial haze, street lighting
  // ---------------------------------------------------------------------------
  const GLSL_UNIFORMS = `
    uniform vec4 vyCam, vySun, vyMoon, vyZen, vyHor, vyGlow, vyEnv, vyDeep;
    uniform sampler2D vyNoise, vyNrm, vyLamp, vyMask, vyDet;`; // vyDet: close-up pictures of meadow, road, rock and bark (flora.js)
  const GLSL_SKY = `
    vec3 vySkyBase(vec3 d) {
      float h = max(d.y, 0.0);
      vec3 c = mix(vyZen.rgb, vyHor.rgb, exp(-h * mix(2.3, 4.8, smoothstep(0.08, 0.45, vySun.y))));
      float s = max(dot(d, vySun.xyz), 0.0);
      c += vyGlow.rgb * vySun.w * (0.055 * pow(s, 5.0) * exp(-h * 2.2) + 0.10 * pow(s, 48.0));
      return c;
    }`;
  const GLSL_HASH = `
    float vyHash(vec2 p) { p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }`;

  const SC = THREE.ShaderChunk;
  SC.fog_pars_fragment = SC.fog_pars_fragment + `
  #ifdef USE_FOG
    ${GLSL_UNIFORMS}
    ${GLSL_SKY}
    ${window.VyomaUnder.WATER}
  #endif`;
  SC.fog_fragment = `
  #ifdef USE_FOG
    float fogFactor = 1.0 - exp(-fogDensity * fogDensity * vFogDepth * vFogDepth);
    vec3 vyDir = normalize(vec3((gl_FragCoord.xy / vyCam.zw * 2.0 - 1.0) * vyCam.xy, -1.0)) * mat3(viewMatrix);
    ${window.VyomaUnder.FOG} gl_FragColor.rgb = mix(gl_FragColor.rgb, vySkyBase(vec3(vyDir.x, max(vyDir.y, 0.015), vyDir.z)), fogFactor);
  #endif`;
  // Street lamps and room lights are baked into one top-down light map, so a whole city of
  // lamps costs a single texture read instead of dozens of real-time lights.
  SC.lights_fragment_maps = SC.lights_fragment_maps + `
  #if defined(RE_IndirectDiffuse) && defined(USE_FOG)
  {
    vec3 vyW = cameraPosition - vViewPosition * mat3(viewMatrix);
    vec2 vyUv = (vyW.xz - vec2(${CITY.x.toFixed(1)}, ${CITY.z.toFixed(1)})) / ${CITY.size.toFixed(1)} + 0.5;
    if (vyUv.x > 0.0 && vyUv.x < 1.0 && vyUv.y > 0.0 && vyUv.y < 1.0) {
      vec4 vyL = texture2D(vyLamp, vyUv);
      float vyUp = normal.x * viewMatrix[1].x + normal.y * viewMatrix[1].y + normal.z * viewMatrix[1].z;
      float vyIn = smoothstep(0.35, 0.75, vyL.a) * (1.0 - smoothstep(1.9, 2.2, vyW.y));
      vec3 vyQ = vyL.rgb * vyL.rgb * 12.0; irradiance += vyQ / (1.0 + 0.13 * vyQ) * vyEnv.w * (0.62 + 0.38 * vyUp) * (1.0 - smoothstep(1.4, 5.2, vyW.y));
      #ifdef STANDARD
        iblIrradiance *= 1.0 - 0.72 * vyIn; radiance *= 1.0 - 0.75 * vyIn;
      #endif
      irradiance += vec3(1.0, 0.83, 0.62) * (1.25 + 0.5 * vyUp) * vyIn;
    }
  }
  #endif`;
  for (const k of ['physical', 'standard', 'basic', 'lambert', 'phong', 'points', 'sprite']) {
    if (THREE.ShaderLib[k]) Object.assign(THREE.ShaderLib[k].uniforms, U);
  }

  // ---------------------------------------------------------------------------
  // City surface shader: one material draws every static surface in the city. A per-vertex
  // "kind" picks the look (glass facade, stone, brick, asphalt, paving, tiles, ...).
  // ---------------------------------------------------------------------------
  const K = { PLAIN: 0, PANEL: 1, CURTAIN: 2, WINDOW: 3, ASPHALT: 4, PAVING: 5, PAINT: 6, LAMP: 7, TILE: 8, LAWN: 9, BRICK: 10, STONE: 11, DOME: 12, BARK: 13, SKIN: 14, ROCK: 15, FLOOR: 16, STUCCO: 17,
    FUR: 18, STRIPE: 19, SPOT: 20, GIRAFFE: 21, COW: 22, HIDE: 23, FEATHER: 24, SLICK: 25, CLOTH: 26, HAIR: 27, FACE: 28 };

  // the meadow at two sizes, so it never repeats in rows; and the dents of a surface read from its picture
  const DENT = `
    float vyMeadow(vec2 w) { return texture2D(vyDet, w * 0.8).r * 0.62 + texture2D(vyDet, mat2(0.28, -0.96, 0.96, 0.28) * w * 0.31).r * 0.38; }
    vec2 vyDent(vec2 p, vec4 c) { ${PHONE ? 'return vec2(0.0);' : 'float a = dot(texture2D(vyDet, p), c); return vec2(a - dot(texture2D(vyDet, p + vec2(0.004, 0.0)), c), a - dot(texture2D(vyDet, p + vec2(0.0, 0.004)), c));'} }`;

  // How animals move. The step comes from the distance travelled (hidden in a small widening, see pace in wild.js), so a foot
  // stays where it was put down. Each foot lands at its own moment, knees bend, the back sways, the chest breathes, the head
  // nods and looks around, and grazers lower their necks to the ground when they stand.
  const ANIMAL_PARS = `
    attribute vec4 aNeck; attribute vec4 aHead;
    vec2 vyTurn(vec2 v, float a) { float c = cos(a), s = sin(a); return vec2(v.x * c - v.y * s, v.x * s + v.y * c); } // (up, ahead) turned downwards`;
  const ANIMAL_MOVE = `
    if (aSurf.w > 17.5 && aSurf.w < 25.5) {
      vec3 q = aMisc.xyz, D = vec3(0.0);
      #ifdef USE_INSTANCING
        vec3 here = instanceMatrix[3].xyz; float gk = (length(instanceMatrix[0].xyz) / aFuv.y - 1.0) / 0.003, who = float(gl_InstanceID);
      #else
        vec3 here = modelMatrix[3].xyz; float gk = (length(modelMatrix[0].xyz) - 1.0) / 0.003, who = here.x * 0.35 + here.z * 0.27;
      #endif
      float lev = floor(gk), amp = clamp(lev / 8.0, 0.0, 1.0), run = clamp((lev - 8.0) / 4.0, 0.0, 1.0), eat = clamp((lev - 12.0) / 8.0, 0.0, 1.0), cyc = fract(gk), T = vyHor.w, big = aNeck.x, high = clamp(q.y / max(big, 0.001), 0.0, 1.0); if (eat > 0.0) { amp = 0.0; run = 0.0; }
      if (aMisc.w > 0.001) {
        float G = aMisc.w, t = clamp(1.0 - q.y / G, 0.0, 1.0), duty = mix(0.62, 0.38, run), f, l = 0.0, u = 0.0;
        float p = fract(cyc + (run > 0.4 ? (q.z > 0.0 ? 0.0 : 0.43) + (q.x > 0.0 ? 0.08 : 0.0) : aFuv.x));
        if (p < duty) f = 1.0 - 2.0 * p / duty; else { u = (p - duty) / (1.0 - duty); f = -1.0 + 2.0 * u * u * (3.0 - 2.0 * u); l = sin(u * 3.14159); }
        D.z = (f * mix(0.42, 0.68, run) * pow(t, 1.35) + l * (4.0 * t * (1.0 - t) * 0.12 - (1.0 - u) * t * t * t * 0.16)) * G * amp; // the stride, the bent knee, the trailing foot
        D.y = l * mix(0.14, 0.19, run) * G * amp * t * t;
      } else if (aMisc.w < -0.001) {
        float o = max(0.0, abs(q.x) + aMisc.w);
        D.y = o * sin(T * 11.0 + here.x * 2.0 + here.z) * 0.85;
      } else D.x = q.x * 0.028 * sin(T * mix(1.7, 5.0, run) + who * 2.4) * smoothstep(0.35, 0.7, high); // breath
      if (aSurf.y < -0.5 && aSurf.z > 0.0) D.x += aSurf.z * aSurf.z * big * (0.16 * sin(T * 1.9 + who * 3.1) * (0.4 + 0.6 * sin(T * 0.37 + who)) + 0.10 * amp * sin(cyc * 6.28318)); // a living tail
      float vyBend = 0.0; if (aSurf.y < -0.5 && aSurf.z < -0.01) {
        if (aSurf.z > -1.5) { // the trunk: two soft joints. It swings with the stride; at rest it reaches for grass, curls to the mouth, hangs, or is raised to smell the wind
          float t = -aSurf.z, s = aFuv.x, k = T / 7.5 + who * 0.37, u = fract(k), turn = fract(floor(k) * 0.381 + who * 0.17), idle = (1.0 - amp) * (1.0 - run);
          float reach = smoothstep(0.02, 0.20, u) - smoothstep(0.34, 0.50, u), mouth = smoothstep(0.38, 0.54, u) - smoothstep(0.76, 0.95, u), smell = smoothstep(0.05, 0.30, u) - smoothstep(0.62, 0.92, u), eats = step(turn, 0.68), sniffs = step(0.86, turn);
          float a1 = idle * (eats * (-0.10 * reach - 0.28 * mouth) - sniffs * 1.05 * smell + 0.05 * sin(T * 0.9 + who)) + amp * 0.10 * sin(cyc * 12.56637 + 0.9);
          float a2 = idle * (eats * (-0.95 * reach + 0.85 * mouth + 0.16 * reach * sin(T * 3.1 + who)) - sniffs * (0.75 + 0.18 * sin(T * 1.7)) * smell + 0.14 * sin(T * 0.7 + who * 1.9)) + amp * 0.17 * sin(cyc * 12.56637 + 0.1);
          float side = (idle * (0.16 * sin(T * 0.53 + who * 2.3) * (1.0 - eats * mouth) + 0.07 * sin(T * 1.3 + who)) + amp * 0.13 * sin(cyc * 6.28318 - 0.5)) * t * t;
          float w1 = smoothstep(0.0, 0.42, t), w2 = smoothstep(0.30, 0.95, t); vec2 B = aHead.xy + vec2(-0.15, 0.21) * s, M = B + vec2(-0.30, 0.02) * s, g = vyTurn(q.yz - M, a2 * w2) + M; g = vyTurn(g - B, a1 * w1) + B;
          vec3 to = vec3(q.x + side * s, g.x, g.y); D += to - q; q = to; vyBend = a1 * w1 + a2 * w2;
        } else { float e = -aSurf.z - 2.0, f = max(0.0, sin(T * 0.31 + who * 2.1)) * (1.0 - run); D.z -= e * big * (0.10 * sin(T * 2.6 + who) * f + 0.05 * sin(T * 0.8 + who)); D.x += sign(q.x) * e * big * 0.05 * f * sin(T * 2.6 + who + 0.9); } // ears fan the heat away
      }
      D.y -= cos(cyc * 12.56637) * amp * big * mix(0.012, 0.0, run) * high; D.x += sin(cyc * 6.28318) * amp * big * mix(0.022, 0.0, run) * high;
      if (aNeck.z > 0.001) {
        float w = min(aNeck.z, 1.0), h = max(aNeck.z - 1.0, 0.0), idle = 1.0 - amp, down = aNeck.w > 0.0 ? smoothstep(-0.45, 0.15, sin(T * 0.21 + who * 1.9)) * idle * idle : 0.0; down = max(down, eat); float deep = abs(aNeck.w), back = h * down * aHead.z;
        float a = down * deep + amp * cos(cyc * 12.56637 + 0.8) * 0.07 + down * sin(T * 2.3 + who) * 0.035 + run * 0.10, yaw = w * sin(T * 0.43 + who * 1.3) * sin(T * 0.17 + who * 2.1) * mix(0.18, 0.75, idle) * (1.0 - down * 0.7);
        vec2 r = vyTurn(q.yz - aHead.xy, -back) + aHead.xy - aNeck.xy; r = vyTurn(r, w * a) + vyTurn(aHead.xy - aNeck.xy, w * a) * (aHead.w - 1.0) * down * w; float cy = cos(yaw), sy = sin(yaw);
        vec3 to = vec3(q.x * cy + r.y * sy, r.x + aNeck.x, r.y * cy - q.x * sy + aNeck.y); D += to - q;
        #ifdef STANDARD
          float na = w * a - back + vyBend;
          #ifdef USE_INSTANCING
            vec3 li = vec3(length(instanceMatrix[0].xyz), length(instanceMatrix[1].xyz), length(instanceMatrix[2].xyz)), an = vec3(objectNormal.x / li.x, -objectNormal.z / li.z, objectNormal.y / li.y);
          #else
            vec3 an = objectNormal;
          #endif
          vec2 nr = vyTurn(an.yz, na); an = vec3(an.x * cy + nr.y * sy, nr.x, nr.y * cy - an.x * sy);
          #ifdef USE_INSTANCING
            objectNormal = vec3(an.x * li.x, an.z * li.y, -an.y * li.z); vNormal = normalize(normalMatrix * (mat3(instanceMatrix) * vec3(an.x / li.x, an.z / li.y, -an.y / li.z)));
          #else
            objectNormal = an; vNormal = normalize(normalMatrix * an);
          #endif
        #endif
      }
      #ifdef USE_INSTANCING
        float hs = fract(sin(who * 12.9898) * 43758.5453), size = hs < 0.14 ? 0.62 : 0.90 + 0.16 * hs; if (abs(aFuv.y - 1.0) < 1e-4) { float age = (length(instanceMatrix[1].xyz) - 1.0) * 1000.0; if (age > 0.5) size = 0.40 + 0.03 * floor(age + 0.5); } D += (vec3(position.x * length(instanceMatrix[0].xyz), -position.z * length(instanceMatrix[2].xyz), position.y * length(instanceMatrix[1].xyz)) + D) * (size - 1.0); // the hair shrinks with its owner: calves, cows and bulls
        #ifdef STANDARD
          vColor.rgb *= vec3(0.80, 0.78, 0.76) + vec3(0.36, 0.36, 0.34) * fract(hs * 7.31);
        #endif
        transformed += vec3(D.x / length(instanceMatrix[0].xyz), D.z / length(instanceMatrix[1].xyz), -D.y / length(instanceMatrix[2].xyz));
      #else
        transformed += D;
      #endif
    }`;
  const SURF_VERT_PARS = `
    attribute vec4 aSurf; attribute vec4 aMisc; attribute vec2 aFuv;
    varying vec4 vSurf; varying vec4 vMisc; varying vec2 vFuv; varying vec3 vWPos; varying vec3 vWNrm; uniform vec4 vyHor; ${ANIMAL_PARS}`;
  const SURF_VERT = `
${ANIMAL_MOVE}
    vSurf = aSurf; vMisc = aMisc; vFuv = aFuv;
    vec4 vyP = vec4(transformed, 1.0); vec3 vyN = objectNormal;
    #ifdef USE_INSTANCING
      mat3 vyI = mat3(instanceMatrix); vyP = instanceMatrix * vyP; vyN = vyI * (vyN / vec3(dot(vyI[0], vyI[0]), dot(vyI[1], vyI[1]), dot(vyI[2], vyI[2])));
    #endif
    vWPos = (modelMatrix * vyP).xyz;
    vWNrm = mat3(modelMatrix) * vyN;`;
  const SURF_FRAG_PARS = `
    varying vec4 vSurf; varying vec4 vMisc; varying vec2 vFuv; varying vec3 vWPos; varying vec3 vWNrm;
    ${GLSL_HASH}
    float vyR, vyM; vec3 vyE; vec2 vyBump;
    float vyLine(float x, float w) { float a = fwidth(x) + 1e-4; return 1.0 - smoothstep(w, w + a, abs(x)); }
    // Parallax "room behind the glass": intersects the view ray with a virtual box per window.
    vec3 vyRoom(vec2 f, vec2 size, vec3 rd, vec2 id, vec3 tint, float lit, float far) {
      vec3 ro = vec3(f, 0.0); rd = vec3(rd.xy / size, max(rd.z, 0.04) / 0.85);
      vec2 ta = (step(0.0, rd.xy) - ro.xy) / (rd.xy + vec2(1e-5));
      float tz = 1.0 / rd.z, t = min(min(ta.x, ta.y), tz);
      vec3 p = ro + rd * t;
      float h1 = vyHash(id + 3.1), h2 = vyHash(id + 7.7);
      vec3 wall = mix(vec3(0.62, 0.56, 0.48), vec3(0.42, 0.47, 0.52), h1);
      vec3 c = wall;
      if (t == ta.y) c = rd.y > 0.0 ? vec3(0.8) : vec3(0.23, 0.16, 0.11);
      else if (t == tz) {
        c = wall * 0.85;
        c = mix(c, vec3(0.16, 0.13, 0.11), step(p.y, 0.2 + 0.28 * h2) * step(abs(p.x - 0.3 - 0.4 * h1), 0.24));
        c = mix(c, mix(vec3(0.5, 0.2, 0.14), vec3(0.15, 0.32, 0.4), h2), step(abs(p.y - 0.64), 0.12) * step(abs(p.x - 0.5 + 0.2 * h2), 0.12));
      }
      float lamp = 0.35 + 0.95 / (1.0 + 5.0 * dot(p - vec3(0.5, 0.95, 0.5), p - vec3(0.5, 0.95, 0.5)));
      vec3 blind = vec3(0.75, 0.7, 0.62) * 0.55;
      c = mix(c * lamp, blind, step(0.72, h2) * step(1.0 - 0.75 * h1, f.y));
      c = mix(c, wall * 0.62, far);
      return c * mix(vec3(0.10, 0.12, 0.14) * (1.0 - vyEnv.x), tint * 1.5, lit);
    }
    void vyGlass(inout vec3 A, vec2 uv, vec2 bay, vec3 N, vec3 V, vec3 tint, float frame) {
      vec2 id = floor(uv / bay), f = fract(uv / bay);
      vec3 T = abs(N.x) > abs(N.z) ? vec3(0.0, 0.0, 1.0) : vec3(1.0, 0.0, 0.0);
      float far = smoothstep(0.25, 0.9, fwidth(uv.x / bay.x) + fwidth(uv.y / bay.y));
      id += floor(vMisc.z * 97.0);
      float lit = step(vyHash(id + 11.3), vyEnv.y) * vyEnv.x;
      vec3 room = vyRoom(f, bay, vec3(dot(V, T), V.y, dot(V, -N)), id, tint, lit, far);
      float fres = pow(1.0 - clamp(dot(-V, N), 0.0, 1.0), 4.0);
      float pane = vyHash(id + 5.0);
      vec3 coat = vMisc.z < 0.40 ? vec3(0.15, 0.25, 0.36) : vMisc.z < 0.72 ? vec3(0.17, 0.28, 0.31) : vec3(0.27, 0.25, 0.22);
      A = coat * (0.82 + 0.36 * pane); vyR = 0.04 + 0.05 * pane; vyM = 0.90;
      vyE = room * (1.0 - frame) * (1.0 - fres);
      vyBump = (vec2(pane, vyHash(id + 9.0)) - 0.5) * 0.034;
      A = mix(A, vec3(0.16, 0.165, 0.17), frame); vyR = mix(vyR, 0.45, frame); vyM = mix(vyM, 0.4, frame);
    }
    ${DENT}
    void vySurface(inout vec3 A) {
      int k = int(vSurf.w + 0.5);
      vec3 N = normalize(vWNrm), aN = abs(N), V = normalize(vWPos - cameraPosition);
      vyR = vSurf.x; vyM = vSurf.y; vyE = vec3(0.0); vyBump = vec2(0.0);
      if (k == ${K.SKIN}) { vyE = A * vSurf.z; return; }
      if (k >= ${K.FUR}) {
        vec3 o = vMisc.xyz; float z = vSurf.z;
        vec4 a1 = texture2D(vyNoise, o.zy * 0.55 + o.x * 0.21), a2 = texture2D(vyNoise, vec2(o.z * 0.9 + o.x * 0.5, o.y * 2.6 + o.x));
        float rim = pow(1.0 - clamp(dot(-V, N), 0.0, 1.0), 3.0);
        vec2 fb = texture2D(vyNrm, vec2(o.z * 1.7 + o.x, o.y * 4.5 + o.x * 1.3)).xy * 2.0 - 1.0;
        vyM = 0.0; vyR = 0.92;
        if (vSurf.y < -0.5) { // a photographed coat: only the lie of the hair, the soft rim of fur and dusty feet are added
          float near = 1.0 - smoothstep(0.0015, 0.006, fwidth(o.y) + fwidth(o.z)); vec4 h1 = texture2D(vyDet, vec2((o.y + abs(o.x) * 0.7) * 7.0, o.z * 2.4 + o.y * 0.6)); A *= 1.02 + 0.22 * a1.r; A *= mix(1.0, 0.72 + 0.56 * h1.a, near * 0.8); A *= mix(0.80, 1.05, smoothstep(-0.7, 0.5, N.y)); A = mix(A, vec3(0.20, 0.15, 0.095), 0.20 * smoothstep(0.12, 0.0, o.y));
          vyR = 0.80; vyBump = fb * 0.16 * near; vyE = A * rim * 0.30 * vyHor.rgb; return; }
        if (k == ${K.FACE}) { 
          // skin: pores and fine creases that catch the light, blood under the surface, a soft oily sheen and down at the edges
          vec2 sp = vec2(o.x + o.z * 0.8, o.y + o.z * 0.3); float sf = 1.0 - smoothstep(0.0008, 0.0040, fwidth(sp.x) + fwidth(sp.y));
          vec2 pore = (texture2D(vyNrm, sp * 34.0).xy + texture2D(vyNrm, sp.yx * 71.0).xy) - 1.0; float mot = texture2D(vyNoise, sp * 5.5).g;
          A *= 0.93 + 0.14 * mot; A = mix(A, A * vec3(1.10, 0.90, 0.86), smoothstep(0.45, 0.75, a1.r) * 0.6); A *= 1.0 - 0.16 * sf * clamp(length(pore) - 0.25, 0.0, 1.0);
          vyE = A * (vec3(0.13, 0.038, 0.020) + rim * vec3(0.24, 0.13, 0.09)) * (vyHor.rgb + 0.1); vyR = 0.40 + 0.20 * texture2D(vyNoise, sp * 11.0).b; vyBump = pore * 0.16 * sf; return; }
        if (k == ${K.CLOTH}) { 
          float seen = 1.0 - smoothstep(0.002, 0.007, fwidth(o.x) + fwidth(o.y) + fwidth(o.z)), ax = atan(o.x, o.z) * 0.075;
          if (z > 0.5 && z < 1.5) A *= mix(0.80, (0.62 + 0.38 * step(0.32, fract(ax * 62.0))) * (0.62 + 0.38 * step(0.32, fract(o.y * 62.0))) + 0.08, seen); // checks
          else if (z > 1.5 && z < 2.5) A = mix(A, A * 0.45 + 0.30, step(0.74, fract(o.y * 38.0)) * seen); // stripes
          else if (z > 2.5) { vec2 g = vec2(ax, o.y) * 78.0; g.x += 0.5 * mod(floor(g.y), 2.0); A = mix(A, A * 0.25 + 0.55, (1.0 - smoothstep(0.17, 0.25, length(fract(g) - 0.5))) * seen); } // small print
          A *= 0.92 + 0.16 * texture2D(vyNoise, o.zy * 1.6 + o.x * 1.1).g; vyBump = (texture2D(vyNrm, vec2(o.z + o.x, o.y * 0.55) * 1.1).xy * 2.0 - 1.0) * 0.15; vyR = 0.88; return; }
        if (k == ${K.HAIR}) { float st = texture2D(vyNoise, vec2((o.x + o.z) * 7.0, o.y * 0.5)).b; float s2 = texture2D(vyNoise, vec2((o.x + o.z) * 31.0, o.y * 1.3)).g; st = st * 0.5 + s2 * 0.5; A *= 0.45 + 1.1 * st; vyR = 0.46 + 0.2 * st; vyBump = vec2(st - 0.5) * 0.45;
          vec3 T = vec3(0.0, -1.0, 0.0) + N * N.y; T /= max(length(T), 0.05); vec3 Hh = normalize(normalize(vec3(0.35, 0.85, 0.40)) - V); float th = dot(T, Hh) + (s2 - 0.5) * 0.22, band = pow(max(0.0, 1.0 - th * th), 22.0); // the bright ring hair shows under the sky
          vyE = (A * 1.5 + 0.012) * band * 0.45 * vyHor.rgb; return; }
        if (k == ${K.STRIPE}) {
          float q = sin(o.z * 46.0 + (a1.g - 0.5) * 9.0 + o.y * 5.0);
          A = mix(A, vec3(0.018, 0.014, 0.012), smoothstep(0.30, 0.55, q + (a1.b - 0.5) * 1.2) * z);
        } else if (k == ${K.SPOT}) {
          vec2 g = vec2(o.z + o.x * 0.35, o.y + abs(o.x) * 0.8) * 17.0; vec2 c = floor(g), f = fract(g) - 0.5;
          f += (vec2(vyHash(c), vyHash(c + 9.1)) - 0.5) * 0.45;
          A = mix(A, vec3(0.022, 0.017, 0.014), (1.0 - smoothstep(0.17, 0.27, length(f))) * z);
        } else if (k == ${K.GIRAFFE} || k == ${K.COW}) {
          if (k == ${K.COW}) A = mix(A, A.r > 0.35 ? vec3(0.030, 0.024, 0.021) : vec3(0.62, 0.57, 0.50), smoothstep(0.50, 0.53, texture2D(vyNoise, o.zy * 0.28 + o.x * 0.22).g) * z);
          else {
            vec2 g = vec2(o.z + o.x * 0.5, o.y) * 7.5; float d1 = 9.0, d2 = 9.0;
            for (int i = -1; i <= 1; i++) for (int j = -1; j <= 1; j++) { vec2 c = floor(g) + vec2(float(i), float(j)); float d = length(g - c - 0.5 - 0.7 * (vec2(vyHash(c), vyHash(c + 4.7)) - 0.5)); if (d < d1) { d2 = d1; d1 = d; } else if (d < d2) d2 = d; }
            A = mix(A, vec3(0.23, 0.095, 0.035), smoothstep(0.07, 0.15, d2 - d1) * z);
          }
        } else if (k == ${K.HIDE}) {
          float w1 = abs(texture2D(vyNoise, vec2(o.z * 0.5 + o.x, o.y * 1.5)).r - 0.5) * 2.0;
          float w3 = abs(texture2D(vyNoise, vec2(o.z * 1.3 + o.x * 1.1, o.y * 5.2)).g - 0.5) * 2.0, fold = smoothstep(0.0, 0.22, w3); A *= 0.80 + 0.32 * a1.g; A *= (0.90 + 0.10 * smoothstep(0.0, 0.10, w1)) * (0.84 + 0.16 * fold); A = mix(A, vec3(0.21, 0.155, 0.10), 0.30 * smoothstep(0.45, 0.0, o.y) + 0.10 * a2.r); vyBump = fb * 0.40 + vec2(0.0, fold - 0.5) * 0.18; vyR = 0.92; return;
        } else if (k == ${K.FEATHER}) {
          A *= 0.72 + 0.55 * texture2D(vyNoise, vec2(o.x * 2.0 + o.y, o.z * 8.0)).g; vyE = A * rim * 0.25 * vyHor.rgb; vyBump = fb * 0.25; vyR = 0.7; return;
        } else if (k == ${K.SLICK} && vSurf.x < 0.1) { vyR = 0.05; vyE = A * 0.05 * vyHor.rgb; return; } // a wet, living eye
        if (k == ${K.SLICK}) { A *= 0.8 + 0.35 * a1.r; vyR = 0.42; return; }
        A *= (0.80 + 0.38 * a2.g) * (0.86 + 0.28 * a1.r) * mix(0.86, 1.06, smoothstep(-0.6, 0.5, N.y)) * (0.66 + 0.68 * mix(0.5, mix(texture2D(vyDet, vec2((o.y + abs(o.x) * 0.7) * 3.1, o.z * 1.5 + o.y * 0.4)).a * 0.55 + texture2D(vyDet, vec2((o.y + abs(o.x) * 0.7) * 9.0, o.z * 3.4 + o.y)).a * 0.45, texture2D(vyDet, vec2((o.z + o.x) * 7.0, o.y * 2.2)).a, vSurf.y), 0.62)); // softer patches, darker underneath
        A = mix(A, vec3(0.20, 0.15, 0.095), 0.28 * smoothstep(0.16, 0.0, o.y)); // dust on the feet
        // single hairs, lying back along the body; they fade out before they could shimmer
        vec2 hp = mix(vec2(o.z * 3.2 + o.x, (o.y + abs(o.x) * 0.7) * 17.0), vec2(o.y * 3.2, (o.z + o.x) * 17.0), step(0.5, vSurf.y)); float hf = 1.0 - smoothstep(0.02, 0.10, fwidth(hp.y));
        A *= 1.0 + (texture2D(vyNoise, hp).b - 0.5) * 0.9 * hf; fb = mix(fb, texture2D(vyNrm, hp * vec2(1.0, 0.6)).xy * 2.0 - 1.0, 0.5 * hf);
        vyE = A * rim * 0.55 * vyHor.rgb; vyBump = fb * 0.50;
        return;
      }
      bool up = aN.y > 0.6;
      vec2 w = up ? vWPos.xz : (aN.x > aN.z ? vWPos.zy : vWPos.xy);
      vec4 n1 = texture2D(vyNoise, w * 0.09), n2 = texture2D(vyNoise, w * 0.61);
      vec2 nb = texture2D(vyNrm, w * 0.9).xy * 2.0 - 1.0;
      float wall = up ? 0.0 : 1.0;
      float grime = mix(1.0, mix(0.66, 1.0, smoothstep(0.0, 0.55, vWPos.y + n1.g * 0.5 - 0.2)), wall);
      float streak = mix(1.0, 0.86 + 0.2 * texture2D(vyNoise, vec2(w.x * 0.8, w.y * 0.035)).b, wall);
      if (k == ${K.WINDOW}) {
        if (up) { A = vec3(0.16); vyR = 0.7; vyM = 0.2; }
        else {
          float n = max(1.0, floor(vMisc.x * 2.0 / 0.5 + 0.5));
          vec2 bay = vec2(vMisc.x * 2.0 / n, vMisc.y * 2.0);
          vec2 uv = vFuv + vMisc.xy, e = min(fract(uv / bay), 1.0 - fract(uv / bay)) * bay;
          float a = fwidth(uv.x) + fwidth(uv.y) + 1e-4;
          vyGlass(A, uv, bay, N, V, mix(vec3(1.0, 0.70, 0.38), vec3(0.72, 0.87, 1.0), step(A.r, A.b)), 1.0 - smoothstep(0.016, 0.016 + a, min(e.x, e.y)));
        }
      } else if (k == ${K.CURTAIN}) {
        if (up) { A = vec3(0.2) * (0.7 + 0.5 * n2.r); vyR = 0.9; vyM = 0.0; }
        else {
          float n = max(2.0, floor(vMisc.x * 2.0 / 0.42 + 0.5));
          vec2 bay = vec2(vMisc.x * 2.0 / n, 0.625);
          vec2 uv = vec2(vFuv.x + vMisc.x, vWPos.y + 0.05), f = fract(uv / bay);
          vec2 e = min(f, 1.0 - f) * bay;
          float a = fwidth(uv.x) + fwidth(uv.y) + 1e-4;
          float fr = 1.0 - smoothstep(0.018, 0.018 + a, e.x);
          float sp = 1.0 - smoothstep(0.17, 0.17 + a, f.y * bay.y);
          vec3 base = A;
          vyGlass(A, uv, bay, N, V, vec3(1.0, 0.76, 0.5), max(fr, sp));
          A = mix(A, base * (0.8 + 0.4 * n2.g), max(fr, sp) * 0.9);
          vyR = mix(vyR, 0.34, sp); vyM = mix(vyM, 0.5, max(fr, sp));
        }
      } else if (k == ${K.PANEL} || k == ${K.STUCCO} || k == ${K.BRICK}) {
        if (k == ${K.PANEL} && !up) {
          // Three modern facade types, picked per building: precast panels, vertical fins, smooth render with floor lines
          float st = fract(vMisc.z * 7.31), ny = 1.0 - smoothstep(0.25, 0.9, fwidth(vWPos.y / 0.36));
          vec2 p = vec2(vFuv.x, vWPos.y);
          if (st < 0.42) {
            vec2 q = p / vec2(1.12, 0.72);
            float j = max(vyLine(fract(q.x + 0.5) - 0.5, 0.004), vyLine(fract(q.y) - 0.5, 0.007));
            A *= (0.965 + 0.07 * vyHash(floor(q + vec2(0.5, 0.0)) + vMisc.z)) * (1.0 - 0.30 * j * ny);
          } else if (st < 0.74) {
            float fx = fract(p.x / 0.15), fin = smoothstep(0.28, 0.36, abs(fx - 0.5)), nx = 1.0 - smoothstep(0.2, 0.7, fwidth(p.x / 0.15));
            A *= mix(0.94, mix(0.72, 1.06, fin), nx) * (1.0 + 0.12 * step(fract(p.y / 0.72), 0.15)); vyBump.x += (fx - 0.5) * 0.5 * (1.0 - fin) * nx;
          } else A *= 1.0 - 0.26 * vyLine(fract(p.y / 0.72) - 0.5, 0.010) * ny;
        } else if (k == ${K.BRICK} && !up) {
          vec2 q = w / vec2(0.15, 0.05); q.x += 0.5 * mod(floor(q.y), 2.0);
          vec2 f = fract(q), b = min(f, 1.0 - f) * vec2(0.15, 0.05);
          float near = 1.0 - smoothstep(0.2, 0.8, fwidth(q.y));
          float m = 1.0 - smoothstep(0.003, 0.0055, min(b.x, b.y));
          A *= mix(1.0, 0.72 + 0.5 * vyHash(floor(q)), near);
          A = mix(A, vec3(0.42, 0.39, 0.35), m * 0.75 * near); vyBump += vec2(0.0, m * 0.2 * near);
        }
        A *= (0.82 + 0.3 * n1.r) * (0.9 + 0.2 * n2.g) * (0.86 + 0.28 * texture2D(vyDet, w * 1.3).g) * streak * grime;
        { // sun, rain and years: faded paint, runs of dirt, old repairs, hairline cracks, damp and moss near the ground
          float lm = dot(A, vec3(0.30, 0.59, 0.11)); A = mix(vec3(lm) * vec3(1.06, 1.0, 0.90), A, 0.52) * 0.90; A = A / (1.0 + 0.30 * A);
          if (!up) {
            float run = texture2D(vyNoise, vec2(w.x * 0.50, w.y * 0.045 + 0.3)).g * 0.65 + texture2D(vyNoise, vec2(w.x * 1.7, w.y * 0.10)).r * 0.35, old = texture2D(vyNoise, w * 0.17 + 0.21).a, wet = smoothstep(0.95, 0.10, vWPos.y + (n2.g - 0.5) * 0.9 - 0.15 * n1.b);
            A *= 1.0 - 0.34 * smoothstep(0.48, 0.74, run); A *= 1.0 + 0.13 * (smoothstep(0.56, 0.585, old) - smoothstep(0.40, 0.375, old)); A = mix(A, A * vec3(0.50, 0.53, 0.42), 0.72 * wet);
            float ck = 1.0 - smoothstep(0.0, 0.007 + fwidth(w.x) * 0.6, abs(texture2D(vyNoise, w * 0.21 + 0.02 * n2.rg).b - 0.5)); A *= 1.0 - 0.38 * ck * smoothstep(0.56, 0.70, n1.a) * (1.0 - smoothstep(0.01, 0.05, fwidth(w.x)));
          } else A *= 0.74 + 0.40 * n2.r;
        }
        vyR = max(vyR, 0.72) + 0.12 * n2.b; vyM = 0.0; vyBump += nb * 0.05 + vyDent(w * 1.3, vec4(0.0, 1.0, 0.0, 0.0)) * 0.10;
      } else if (k == ${K.ASPHALT}) {
        vec2 r = mat2(0.80, 0.60, -0.60, 0.80) * w;
        float grain = texture2D(vyDet, w * 0.95).g * 0.7 + texture2D(vyDet, r * 2.3).g * 0.3;
        A = vec3(0.068, 0.067, 0.066) * (0.80 + 0.40 * n1.r) * (0.40 + 1.20 * grain) * (0.84 + 0.32 * texture2D(vyNoise, r * 0.021).g);
        float cr = 1.0 - smoothstep(0.0, 0.010, abs(texture2D(vyNoise, r * 0.11 + 0.013 * n2.rg).g - 0.5));
        A *= 1.0 - 0.45 * cr * smoothstep(0.60, 0.72, texture2D(vyNoise, r * 0.034).b);
        A *= 1.0 - 0.28 * smoothstep(0.66, 0.67, texture2D(vyNoise, w * 0.031 + 0.37).b);
        vyR = 0.90 - 0.16 * n1.a - 0.12 * smoothstep(0.6, 0.9, grain); vyM = 0.0; vyBump = vyDent(w * 0.95, vec4(0.0, 1.0, 0.0, 0.0)) * 0.45;
      } else if (k == ${K.PAVING} || k == ${K.FLOOR}) {
        float s = k == ${K.PAVING} ? 0.4 : 0.35;
        vec2 f = fract(w / s), b = min(f, 1.0 - f) * s;
        float far = 1.0 - smoothstep(0.15, 0.6, fwidth(w.x / s) + fwidth(w.y / s));
        float j = (1.0 - smoothstep(0.006, 0.012, min(b.x, b.y))) * far;
        if (k == ${K.PAVING}) { A = vec3(0.25, 0.24, 0.225) * (0.7 + 0.55 * n1.r) * (0.85 + 0.3 * n2.g); A *= 0.70 + 0.60 * texture2D(vyDet, w * 1.7).g; vyR = 0.84; vyBump = nb * 0.10; }
        else { A *= 0.82 + 0.22 * n1.g; vyR = 0.28; vyBump = nb * 0.012; }
        A *= mix(1.0, 0.86 + 0.26 * vyHash(floor(w / s)), far) * (1.0 - 0.5 * j); vyM = 0.0;
      } else if (k == ${K.PAINT}) {
        float worn = smoothstep(0.30, 0.62, n2.r * 0.6 + texture2D(vyNoise, w * 2.3).g * 0.5);
        A = mix(vec3(0.07), A * 0.78, 0.35 + 0.65 * worn); vyR = 0.62; vyBump = nb * 0.08;
      } else if (k == ${K.LAMP}) {
        vyE = A * vSurf.z * mix(0.22, 1.0, vyEnv.x); A *= 0.5; vyR = 0.4;
      } else if (k == ${K.TILE}) {
        vec2 q = vec2(vFuv.x / 0.11, vWPos.y / 0.075); q.x += 0.5 * mod(floor(q.y), 2.0);
        float near = 1.0 - smoothstep(0.3, 1.0, fwidth(q.x) + fwidth(q.y));
        vec2 f = fract(q);
        A *= (0.75 + 0.4 * n1.g) * mix(1.0, (0.72 + 0.4 * vyHash(floor(q))) * (0.55 + 0.45 * smoothstep(0.0, 0.3, f.y)), near);
        { float lm = dot(A, vec3(0.30, 0.59, 0.11)); A = mix(vec3(lm) * vec3(1.10, 0.98, 0.84), A, 0.55) * 0.92; A = mix(A, vec3(0.115, 0.118, 0.075) * (0.6 + 0.8 * n2.r), 0.55 * smoothstep(0.50, 0.72, n1.r * 0.6 + n2.b * 0.45)); A *= 0.80 + 0.35 * texture2D(vyNoise, w * 0.05).g; } // weather and lichen on the tiles
        vyR = 0.78; vyM = 0.0; vyBump = vec2((f.x - 0.5) * 0.35, 0.12) * near;
      } else if (k == ${K.LAWN}) {
        A = mix(vec3(0.060, 0.115, 0.024), vec3(0.135, 0.170, 0.042), n1.r * 0.8 + 0.2 * n2.g) * (0.22 + 1.56 * vyMeadow(w));
        vyR = 0.95; vyM = 0.0; vyBump = nb * 0.15 + vyDent(w * 0.8, vec4(1.0, 0.0, 0.0, 0.0)) * 0.5;
      } else if (k == ${K.STONE}) {
        vec2 q = w / vec2(0.42, 0.21); q.x += 0.5 * mod(floor(q.y), 2.0);
        vec2 f = fract(q), b = min(f, 1.0 - f) * vec2(0.42, 0.21);
        float j = (1.0 - smoothstep(0.004, 0.011, min(b.x, b.y))) * wall;
        A *= (0.74 + 0.42 * n1.r) * (0.84 + 0.3 * n2.r) * (0.94 + 0.12 * vyHash(floor(q))) * (1.0 - 0.32 * j) * grime * (0.72 + 0.56 * texture2D(vyDet, w * 1.1).b);
        { // carved stone that has stood in sun and rain for an age: dark runs, pale wear, moss at the foot, softened colour
          float lm = dot(A, vec3(0.30, 0.59, 0.11)), run = texture2D(vyNoise, vec2(w.x * 0.42, w.y * 0.05)).g * 0.65 + texture2D(vyNoise, vec2(w.x * 1.5, w.y * 0.11)).r * 0.35;
          A = mix(vec3(lm) * vec3(1.10, 1.0, 0.84), A, 0.66); A = A / (1.0 + 0.34 * A); A *= 1.0 - 0.22 * smoothstep(0.50, 0.76, run) * wall; A *= 0.90 + 0.24 * smoothstep(0.50, 0.66, texture2D(vyNoise, w * 0.15 + 0.4).a);
          A = mix(A, A * vec3(0.50, 0.55, 0.40), 0.60 * smoothstep(1.1, 0.0, vWPos.y + (n2.g - 0.5) * 1.1));
        }
        vyR = max(vyR, 0.6) + 0.1 * n2.a; vyM = 0.0; vyBump = nb * 0.10 + vyDent(w * 1.1, vec4(0.0, 0.0, 1.0, 0.0)) * 0.5; vyE = A * vec3(1.0, 0.66, 0.34) * vSurf.z * vyEnv.x; // floodlit at night
      } else if (k == ${K.DOME}) {
        vec2 q = vec2(atan(N.z, N.x) * 3.82, N.y * 5.0);
        float l = max(vyLine(fract(q.x) - 0.5, 0.05), vyLine(fract(q.y) - 0.5, 0.05));
        A = mix(vec3(0.10, 0.15, 0.17), vec3(0.5), l); vyR = mix(0.06, 0.4, l); vyM = 0.6;
        vyE = vec3(1.0, 0.78, 0.5) * 0.30 * vyEnv.x * (1.0 - l);
      } else if (k == ${K.BARK}) {
        vec2 q = vec2(w.x * 1.9, w.y * 0.85); float b = texture2D(vyDet, q).a;
        A *= (0.25 + 1.45 * b) * (0.8 + 0.4 * n1.r); A = mix(A, vec3(0.06, 0.085, 0.03), 0.35 * smoothstep(0.55, 0.75, n2.r) * step(N.y, 0.9)); vyR = 0.95; vyBump = vyDent(q, vec4(0.0, 0.0, 0.0, 1.0)) * 1.1;
      } else if (k == ${K.ROCK}) { // weathered stone, moss where rain stays
        float b = texture2D(vyDet, w * 0.55).b, c = texture2D(vyDet, w * 2.1 + 0.3).b; A *= (0.30 + 1.4 * b) * (0.70 + 0.6 * c) * (0.75 + 0.5 * n1.r);
        A = mix(A, vec3(0.075, 0.095, 0.035) * (0.5 + b), 0.55 * smoothstep(0.35, 0.85, N.y) * smoothstep(0.48, 0.66, n1.g) * step(A.b * 1.02, A.g + 0.02) * step(A.r, A.g * 1.35)); vyR = 0.93; vyM = 0.0; vyBump = vyDent(w * 0.55, vec4(0.0, 0.0, 1.0, 0.0)) * 1.1 + vyDent(w * 2.1 + 0.3, vec4(0.0, 0.0, 1.0, 0.0)) * 0.5;
      } else {
        A *= (0.88 + 0.2 * n1.g) * (0.94 + 0.12 * n2.r) * mix(1.0, grime, 0.5);
        vyE = A * vSurf.z; vyBump = nb * 0.03 * (1.0 - vyM);
        if (vyM > 0.3) vyR += 0.12 * (n2.b - 0.5);
      }
      if (up && vyGlow.w > 0.01 && N.y > 0.0) {
        float pud = smoothstep(0.52, 0.68, texture2D(vyNoise, vWPos.xz * 0.055).r) * vyGlow.w;
        A *= 1.0 - 0.45 * vyGlow.w; vyR = mix(vyR, mix(0.34, 0.03, pud), vyGlow.w); vyBump *= 1.0 - pud;
      }
    }`;
  const BUMP_WORLD = `
    {
      vec3 wn = normalize(vWNrm); vec3 an = abs(wn);
      vec3 T = an.y > 0.6 ? vec3(1.0, 0.0, 0.0) : (an.x > an.z ? vec3(0.0, 0.0, 1.0) : vec3(1.0, 0.0, 0.0));
      vec3 B = an.y > 0.6 ? vec3(0.0, 0.0, 1.0) : vec3(0.0, 1.0, 0.0);
      normal = normalize(normal + mat3(viewMatrix) * (T * vyBump.x + B * vyBump.y));
    }`;

  function surfaceMaterial(opts, fur) {
    const m = new THREE.MeshStandardMaterial(Object.assign({ vertexColors: true, roughness: 1, metalness: 0 }, opts));
    m.onBeforeCompile = (s) => {
      s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>' + SURF_VERT_PARS)
        .replace('#include <begin_vertex>', '#include <begin_vertex>' + SURF_VERT);
      s.fragmentShader = s.fragmentShader.replace('#include <fog_pars_fragment>', '#include <fog_pars_fragment>' + SURF_FRAG_PARS + window.VyomaMayuri.LAMPS)
        .replace('#include <color_fragment>', '#include <color_fragment>\n vySurface(diffuseColor.rgb);')
        .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = clamp(vyR, 0.03, 1.0);')
        .replace('#include <metalnessmap_fragment>', 'float metalnessFactor = vyM;')
        .replace('#include <normal_fragment_maps>', BUMP_WORLD)
        .replace('#include <emissivemap_fragment>', 'totalEmissiveRadiance += vyE + diffuseColor.rgb * vyLamps(vWPos.xz);');
    };
    if (fur) { const base = m.onBeforeCompile; m.onBeforeCompile = (s) => { base(s); s.fragmentShader = s.fragmentShader.replace('#include <normal_fragment_begin>', '#include <normal_fragment_begin>\n normal = normalize(vNormal);').replace('#include <alphatest_fragment>', '{ vec2 d = fwidth(vMapUv) * 512.0; diffuseColor.a *= 1.0 + 0.16 * max(0.0, log2(max(d.x, d.y))); }\n#include <alphatest_fragment>'); }; }
    m.customProgramCacheKey = () => fur ? 'vyFur' : 'vySurface';
    return m;
  }
  const matCity = surfaceMaterial();
  const matPaint = surfaceMaterial({ polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -4 });
  const blank = new THREE.DataTexture(new Uint8Array([255, 255, 255, 255]), 1, 1); blank.colorSpace = THREE.SRGBColorSpace; blank.needsUpdate = true;
  const matFur = surfaceMaterial({ side: THREE.DoubleSide, map: FLORA.map('tuft'), alphaTest: 0.42 }, true);
  const matActor = surfaceMaterial({ side: THREE.DoubleSide, map: blank }); // the plain white picture lets painted faces share this shader: a second one would freeze the page while it compiles

  // ---------------------------------------------------------------------------
  // Geometry batching
  // ---------------------------------------------------------------------------
  const _v = new THREE.Vector3(), _n = new THREE.Vector3(), _nm = new THREE.Matrix3();
  class Batch { // grows typed arrays, so a whole city can be put together without filling the computer's memory
    constructor(keepUv) { this.keepUv = keepUv; this.nv = 0; this.ni = 0; this.room = 256; this.i = new Uint32Array(1024); this.p = new Float32Array(768); this.n = new Float32Array(768); this.f = new Float32Array(512); if (!keepUv) { this.c = new Float32Array(768); this.s = new Float32Array(1024); this.m = new Float32Array(1024); } }
    grow(v, ix) {
      const more = (a, n) => { const b = new a.constructor(n); b.set(a); return b; };
      if (this.nv + v > this.room) { const r = this.room = Math.max(Math.ceil(this.room * 1.7), this.nv + v); this.p = more(this.p, r * 3); this.n = more(this.n, r * 3); this.f = more(this.f, r * 2); if (!this.keepUv) { this.c = more(this.c, r * 3); this.s = more(this.s, r * 4); this.m = more(this.m, r * 4); } }
      if (this.ni + ix > this.i.length) this.i = more(this.i, Math.max(Math.ceil(this.i.length * 1.7), this.ni + ix));
    }
    add(geo, matrix, d) {
      const pos = geo.attributes.position, nor = geo.attributes.normal, uv = geo.attributes.uv, shade = geo.attributes.shade, base = this.nv, N = pos.count, ix = geo.index, cnt = ix ? ix.count : N;
      this.grow(N, cnt); const P = this.p, Q = this.n, FF = this.f, CC = this.c, SS = this.s, MM = this.m, plain = !pos.isInterleavedBufferAttribute && !nor.isInterleavedBufferAttribute && !pos.normalized && !nor.normalized, A = pos.array, B = nor.array, e = matrix.elements; _nm.getNormalMatrix(matrix); const w = _nm.elements;
      let x0 = 1e9, y0 = 1e9, z0 = 1e9, x1 = -1e9, y1 = -1e9, z1 = -1e9;
      for (let i = 0; i < N; i++) {
        const x = plain ? A[i * 3] : pos.getX(i), y = plain ? A[i * 3 + 1] : pos.getY(i), z = plain ? A[i * 3 + 2] : pos.getZ(i), X = e[0] * x + e[4] * y + e[8] * z + e[12], Y = e[1] * x + e[5] * y + e[9] * z + e[13], Z = e[2] * x + e[6] * y + e[10] * z + e[14], j = (base + i) * 3;
        P[j] = X; P[j + 1] = Y; P[j + 2] = Z; if (X < x0) x0 = X; if (X > x1) x1 = X; if (Y < y0) y0 = Y; if (Y > y1) y1 = Y; if (Z < z0) z0 = Z; if (Z > z1) z1 = Z;
      }
      const cx = (x0 + x1) / 2, cy = (y0 + y1) / 2, cz = (z0 + z1) / 2, hx = (x1 - x0) / 2, hy = (y1 - y0) / 2, hz = (z1 - z0) / 2;
      for (let i = 0; i < N; i++) {
        const x = plain ? B[i * 3] : nor.getX(i), y = plain ? B[i * 3 + 1] : nor.getY(i), z = plain ? B[i * 3 + 2] : nor.getZ(i), v = base + i, j = v * 3; let a = w[0] * x + w[3] * y + w[6] * z, b = w[1] * x + w[4] * y + w[7] * z, c = w[2] * x + w[5] * y + w[8] * z; const l = Math.sqrt(a * a + b * b + c * c) || 1; a /= l; b /= l; c /= l;
        Q[j] = a; Q[j + 1] = b; Q[j + 2] = c; if (this.keepUv) { FF[v * 2] = uv.getX(i); FF[v * 2 + 1] = uv.getY(i); continue; }
        const px = P[j] - cx, py = P[j + 1] - cy, pz = P[j + 2] - cz, ax = Math.abs(a), ay = Math.abs(b), az = Math.abs(c), k = v * 4; let hu, hv;
        if (ay > ax && ay > az) { FF[v * 2] = px; FF[v * 2 + 1] = pz; hu = hx; hv = hz; } else if (ax > az) { FF[v * 2] = pz; FF[v * 2 + 1] = py; hu = hz; hv = hy; } else { FF[v * 2] = px; FF[v * 2 + 1] = py; hu = hx; hv = hy; }
        const sh = shade ? shade.getX(i) : 1; CC[j] = d.color.r * sh; CC[j + 1] = d.color.g * sh; CC[j + 2] = d.color.b * sh; SS[k] = d.rough; SS[k + 1] = d.metal; SS[k + 2] = d.emi || 0; SS[k + 3] = d.kind; MM[k] = hu; MM[k + 1] = hv; MM[k + 2] = d.seed || 0; MM[k + 3] = 0;
      }
      const I = this.i, o = this.ni; for (let i = 0; i < cnt; i++) I[o + i] = base + (ix ? ix.array[i] : i); this.nv += N; this.ni += cnt;
    }
    get empty() { return this.ni === 0; }
    geometry() {
      const g = new THREE.BufferGeometry(), F = (a, n) => new THREE.BufferAttribute(a.slice(0, this.nv * n), n);
      g.setAttribute('position', F(this.p, 3)); g.setAttribute('normal', F(this.n, 3));
      if (this.keepUv) g.setAttribute('uv', F(this.f, 2));
      else { g.setAttribute('aFuv', F(this.f, 2)); g.setAttribute('color', F(this.c, 3)); g.setAttribute('aSurf', F(this.s, 4)); g.setAttribute('aMisc', F(this.m, 4)); }
      g.setIndex(new THREE.BufferAttribute(this.i.slice(0, this.ni), 1));
      g.computeBoundingSphere();
      return g;
    }
  }

  // Pull the cartoon-bright palette towards believable paint, stone and plaster.
  const _hsl = {};
  function natural(color, sat, lo, hi) {
    const c = color.clone(); c.getHSL(_hsl);
    return c.setHSL(_hsl.h, _hsl.s * sat, Math.min(hi, Math.max(lo, _hsl.l)));
  }

  const WINDOW_HEX = new Set([0xfef08a, 0x7dd3fc, 0xbae6fd, 0xe0f2fe]);
  // Decide how one original mesh should look. Returns null to leave the mesh exactly as it is.
  function describe(mesh, size, seed, inBuilding) {
    const m = mesh.material, g = mesh.geometry;
    if (Array.isArray(m) || !m.color || !g.attributes.normal) return null;
    if (mesh.userData.look) return { kind: K[mesh.userData.look], color: m.color, rough: 0.88, metal: 0, emi: 0, seed }; // says itself what it is made of
    const hex = m.color.getHex(), box = g.type === 'BoxGeometry', P = g.parameters || {};
    const d = (kind, color, rough = 0.8, metal = 0, emi = 0) => ({ kind, color, rough, metal, emi, seed });
    if (m.isMeshBasicMaterial) {
      if (m.map) return null;
      if (m.transparent) return box && hex === 0x38bdf8 ? d(K.WINDOW, m.color) : null;
      if (box && WINDOW_HEX.has(hex)) return d(K.WINDOW, m.color);
      if (!box && hex === 0x7dd3fc) return d(K.DOME, m.color);
      if (!inBuilding && box && (hex === 0xfacc15 || hex === 0xe2e8f0 || hex === 0xf8fafc)) return d(K.PAINT, natural(m.color, 0.85, 0, 0.8));
      if (hex === 0x1e293b || hex === 0x0f172a) return d(K.PLAIN, m.color, 0.35);
      if (hex === 0x22d3ee) return d(K.LAMP, new THREE.Color(0.35, 0.45, 0.5), 0.3, 0.6, 0.35);
      if (hex === 0xf97316) return d(K.PLAIN, m.color, 0.8);
      return d(K.LAMP, natural(m.color, 0.95, 0, 1), 0.4, 0, g.type === 'SphereGeometry' ? 5 : 1.5);
    }
    if (!m.isMeshStandardMaterial) return null;
    if (m.map) {
      const r = m.map.repeat;
      if (r.x === 3 && r.y === 6) return d(K.CURTAIN, natural(m.color, 0.45, 0.17, 0.27), 0.3, 0.5);
      return null;
    }
    if (m.transparent) return m.emissiveIntensity > 0.3 && box ? d(K.WINDOW, new THREE.Color(0xfef08a)) : null;
    const flat = size.y < 0.075, R = m.roughness, M = m.metalness;
    if (box && hex === 0x1e293b && flat && Math.min(size.x, size.z) > 1) return d(K.ASPHALT, m.color, 0.9);
    if (box && hex === 0x64748b && flat) return d(K.PAVING, m.color, 0.85);
    if (box && (hex === 0x22c55e || hex === 0x16a34a) && size.x > 4) return d(K.LAWN, m.color, 0.95);
    if (hex === 0xf59e0b && R === 0.8) return d(K.STONE, new THREE.Color(0xd0a468), 0.8);
    if (hex === 0xd6b36a) return d(K.STONE, new THREE.Color(0xcdae78), 0.85);
    if (hex === 0xf8fafc && M === 0.12) return d(K.PLAIN, new THREE.Color(0xc9c2b4), 0.3, 0);
    if (g.type === 'ConeGeometry' && P.radialSegments === 4 && P.radius > 1) return d(K.TILE, natural(m.color, 0.5, 0.2, 0.36), 0.8);
    if (hex === 0xb45309 && R === 0.85) return d(K.BRICK, new THREE.Color(0x8a4a30), 0.85);
    if (hex === 0x991b1b) return d(K.TILE, natural(m.color, 0.5, 0.2, 0.34), 0.8);
    const isWall = m.emissiveIntensity === 0.22 && m.emissive.getHex() === hex;
    const isBody = inBuilding && box && size.y > 0.8 && size.x > 1.3 && size.z > 1.3;
    if (isWall || isBody) {
      m.color.getHSL(_hsl);
      const pick = (seed * 7919) % 1;
      if (_hsl.l < 0.65 && _hsl.h > 0.5 && _hsl.h < 0.7) return d(K.PANEL, new THREE.Color(_hsl.s > 0.6 ? (_hsl.l > 0.45 ? 0x7d90a6 : 0x566a82) : [0xb9af9d, 0x8f9499, 0xab967d, 0xc9c2b4, 0x7a8591][Math.floor(pick * 5)]), 0.75);
      if (_hsl.l < 0.55 && (_hsl.h < 0.12 || _hsl.h > 0.9)) return d(K.BRICK, natural(m.color, 0.55, 0.26, 0.4), 0.85);
      if (pick > 0.66) return d(K.BRICK, natural(m.color, 0.45, 0.3, 0.62), 0.85);
      return d(K.STUCCO, natural(m.color, 0.42, 0.3, 0.74), 0.82);
    }
    if (inBuilding && box && P.height === 0.08 && size.x > 1.9 && size.z > 1.9) return d(K.FLOOR, natural(m.color, 0.5, 0.35, 0.62), 0.3);
    if (inBuilding && box && size.x > 2 && size.z > 1.9 && size.y < 0.3) return d(K.PANEL, natural(m.color, 0.4, 0.28, 0.5), 0.85);
    const e = m.emissiveIntensity > 0.3 ? 0 : 0;
    return d(K.PLAIN, natural(m.color, 0.72, 0.04, 0.82), R, M > 0.35 ? M : 0, e);
  }

  const _box = new THREE.Box3(), _size = new THREE.Vector3(), _inv = new THREE.Matrix4(), _rel = new THREE.Matrix4();
  function sizeOf(geo, matrix) {
    if (!geo.boundingBox) geo.computeBoundingBox();
    return _box.copy(geo.boundingBox).applyMatrix4(matrix).getSize(_size);
  }

  // ---------------------------------------------------------------------------
  // Foliage
  // ---------------------------------------------------------------------------
  let matLeaf, matFrond, matPine, matGrass, matMeadow, meadow;
  const windUniform = { value: 0 };
  function leafTexture(frond, fine) {
    const S = fine ? 512 : 256, c = document.createElement('canvas'); c.width = c.height = S;
    const x = c.getContext('2d');
    const leaf = (px, py, len, wid, ang, l) => {
      x.save(); x.translate(px, py); x.rotate(ang);
      const g = x.createLinearGradient(0, -wid, 0, wid);
      g.addColorStop(0, `rgb(${l * 0.94 | 0},${l},${l * 0.74 | 0})`); g.addColorStop(1, `rgb(${l * 0.62 | 0},${l * 0.72 | 0},${l * 0.5 | 0})`);
      x.fillStyle = g; x.beginPath(); x.moveTo(0, 0); x.quadraticCurveTo(len * 0.45, -wid, len, 0); x.quadraticCurveTo(len * 0.45, wid, 0, 0); x.fill(); x.restore();
    };
    if (frond) {
      for (let i = 0; i < 46; i++) for (const s of [-1, 1]) {
        const t = i / 46; leaf(6 + t * 238, S / 2, 112 * Math.sin(Math.PI * Math.min(1, t * 0.92 + 0.1)) + 10, 5, s * (1.15 - t * 0.55), 150 + rnd() * 80);
      }
    } else {
      for (let i = 0; i < (fine ? 640 : 150); i++) {
        const a = rnd() * 6.283, r = Math.sqrt(rnd()) * (fine ? 222 : 92);
        leaf(S / 2 + Math.cos(a) * r, S / 2 + Math.sin(a) * r, 24 + rnd() * 16, 7 + rnd() * 4, a + (rnd() - 0.5) * 2.2, 165 + rnd() * 90);
      }
    }
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4;
    return t;
  }
  function foliageMaterial(color, map, sway) {
    const m = new THREE.MeshStandardMaterial({ color, map, vertexColors: true, roughness: 0.78, side: THREE.DoubleSide, alphaTest: 0.38 });
    m.onBeforeCompile = (s) => {
      s.uniforms.vyWind = windUniform;
      s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\n uniform float vyWind;')
        .replace('#include <begin_vertex>', `#include <begin_vertex>
          { vec3 o = vec3(0.0);
            #ifdef USE_INSTANCING
              o = instanceMatrix[3].xyz;
            #endif
            float ph = vyWind * 1.3 + dot(o.xz, vec2(0.21, 0.17)), gust = 0.55 + 1.9 * pow(0.5 + 0.5 * sin(vyWind * 0.55 - dot(o.xz, vec2(0.050, 0.031))), 3.0) + 1.5 * smoothstep(0.80, 0.97, 0.5 + 0.5 * sin(vyWind * 0.11));
            transformed.x += 0.9 * gust * ${sway.toFixed(3)} * max(position.y + 0.6, 0.0);
            transformed.x += (sin(ph + position.y * 2.0) * 0.5 + sin(ph * 2.7 + position.z * 9.0) * 0.22) * gust * ${sway.toFixed(3)} * max(position.y + 0.6, 0.0); }`);
      s.fragmentShader = s.fragmentShader
        .replace('#include <alphatest_fragment>', `{ vec2 d = fwidth(vMapUv) * 512.0; diffuseColor.a *= 1.0 + 0.20 * max(0.0, log2(max(d.x, d.y))); }\n#include <alphatest_fragment>`)
        .replace('#include <normal_fragment_begin>', '#include <normal_fragment_begin>\n normal = normalize(vNormal);')
        .replace('#include <emissivemap_fragment>', `{ vec3 vd = normalize(-vViewPosition) * mat3(viewMatrix);
            totalEmissiveRadiance += diffuseColor.rgb * vec3(1.15, 1.1, 0.5) * vyGlow.rgb * (0.030 + 0.16 * pow(max(dot(vd, vySun.xyz), 0.0), 3.0)) * vySun.w; }`);
    };
    m.customProgramCacheKey = () => 'vyLeaf' + sway;
    return m;
  }
  function cardCrown(blobs, count, size) {
    const p = [], n = [], uv = [], c = [], ix = [], q = new THREE.Quaternion(), e = new THREE.Euler(), cen = new THREE.Vector3(), dir = new THREE.Vector3(), nn = new THREE.Vector3(), v = new THREE.Vector3();
    const mid = new THREE.Vector3(); let wt = 0;
    blobs.forEach(b => { const w = b[3] ** 2; mid.x += b[0] * w; mid.y += b[1] * w; mid.z += b[2] * w; wt += w; }); mid.multiplyScalar(1 / wt);
    for (let i = 0; i < count; i++) {
      let t = rnd() * wt, b = blobs[0];
      for (const k of blobs) { t -= k[3] ** 2; if (t <= 0) { b = k; break; } }
      const u = rnd() * 2 - 1, a = rnd() * 6.283, s = Math.sqrt(1 - u * u), rr = 0.6 + 0.4 * Math.sqrt(rnd());
      dir.set(s * Math.cos(a), u, s * Math.sin(a));
      cen.set(b[0] + dir.x * b[3] * rr, b[1] + dir.y * b[3] * rr * (b[4] || 0.85), b[2] + dir.z * b[3] * rr);
      nn.copy(cen).sub(mid).normalize().lerp(dir, 0.45).normalize();
      e.set(rnd() * 6.283, rnd() * 6.283, rnd() * 6.283); q.setFromEuler(e);
      const sz = size * (0.75 + rnd() * 0.5), k = p.length / 3, ao = (0.58 + 0.42 * ((rr - 0.6) / 0.4)) * (0.80 + 0.20 * nn.y) * (0.82 + rnd() * 0.36);
      for (const [x, y] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) {
        v.set(x * sz * 0.5, y * sz * 0.5, 0).applyQuaternion(q).add(cen);
        p.push(v.x, v.y, v.z); n.push(nn.x, nn.y, nn.z); uv.push((x + 1) / 2, (y + 1) / 2); c.push(ao, ao, ao);
      }
      ix.push(k, k + 1, k + 2, k, k + 2, k + 3);
    }
    return leafGeometry(p, n, uv, c, ix);
  }
  function leafGeometry(p, n, uv, c, ix) {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(n, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setAttribute('color', new THREE.Float32BufferAttribute(c, 3)); g.setIndex(ix);
    return g;
  }
  function palmCrown(radius) {
    const p = [], n = [], uv = [], c = [], ix = [];
    const FR = PHONE ? 15 : 22; for (let f = 0; f < FR; f++) {
      const a = f / FR * 12.566 + rnd() * 0.3, up = 0.25 + rnd() * 0.75, ca = Math.cos(a), sa = Math.sin(a), k = p.length / 3;
      for (let s = 0; s <= 5; s++) {
        const t = s / 5, r = radius * 1.35 * t, y = 0.1 + radius * (up * t - 1.15 * t * t), w = radius * 0.23;
        for (const e of [-1, 1]) { p.push(ca * r - sa * w * e, y - 0.12 * t, sa * r + ca * w * e); n.push(ca * 0.4, 0.85, sa * 0.4); uv.push(t, e * 0.5 + 0.5); const l = 0.55 + 0.45 * t; c.push(l, l, l); }
        if (s < 5) { const i = k + s * 2; ix.push(i, i + 1, i + 3, i, i + 3, i + 2); }
      }
    }
    return leafGeometry(p, n, uv, c, ix);
  }
  function pineCrown(r, h) { // whorls of drooping branches round the trunk, narrowing to a tip
    const p = [], n = [], uv = [], c = [], ix = [], LAY = PHONE ? 13 : 18;
    const card = (pts, w, wx, wy, wz, nx, ny, nz, dark) => {
      const k = p.length / 3; pts.forEach((q, i) => { const t = i / (pts.length - 1), l = dark + (1 - dark) * t; for (const e of [-1, 1]) { p.push(q[0] + wx * w * e, q[1] + wy * w * e, q[2] + wz * w * e); n.push(nx, ny, nz); uv.push(.03 + t * .95, e * .5 + .5); c.push(l, l, l); } if (i) { const j = k + i * 2 - 2; ix.push(j, j + 1, j + 3, j, j + 3, j + 2); } });
    };
    for (let l = 0; l < LAY; l++) {
      const t = l / (LAY - 1), y = -h * .46 + t * h * 1.02, R = r * 1.12 * (1 - t * .90), num = Math.round(10 - 5 * t);
      for (let i = 0; i < num; i++) {
        const a = i / num * 6.283 + l * 1.9 + rnd() * .5, ca = Math.cos(a), sa = Math.sin(a), q = R * (.86 + rnd() * .26), dr = .18 + .24 * (1 - t), roll = ((i + l) % 3 - 1) * .85;
        card([[ca * q * .04, y + q * .12, sa * q * .04], [ca * q * .55, y - q * dr * .25, sa * q * .55], [ca * q, y - q * dr, sa * q]], q * .33, -sa * Math.cos(roll), Math.sin(roll), ca * Math.cos(roll), ca * .62, .62, sa * .62, .30);
      }
    }
    for (const a of [0, 1.57]) card([[0, h * .40, 0], [0, h * .52, 0], [0, h * .70, 0]], r * .13, Math.cos(a), 0, Math.sin(a), .2, .9, .2, .7);
    return leafGeometry(p, n, uv, c, ix);
  }

  // ---------------------------------------------------------------------------
  // Terrain, mountains, water, sky
  // ---------------------------------------------------------------------------
  function terrainMaterial() {
    const m = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.95 });
    m.onBeforeCompile = (s) => {
      s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\n varying vec3 vWPos; varying vec3 vWNrm;')
        .replace('#include <begin_vertex>', '#include <begin_vertex>\n vWPos = (modelMatrix * vec4(transformed, 1.0)).xyz; vWNrm = mat3(modelMatrix) * objectNormal;');
      s.fragmentShader = s.fragmentShader.replace('#include <fog_pars_fragment>', `#include <fog_pars_fragment>
        varying vec3 vWPos; varying vec3 vWNrm; float vyR; vec2 vyBump;
        ${window.VyomaMayuri.GROUND}
        ${DENT}
        void vyGround(inout vec3 A) {
          vec3 N = normalize(vWNrm); vec2 w = vWPos.xz;
          vec2 r = mat2(0.80, 0.60, -0.60, 0.80) * w;
          vec4 n0 = texture2D(vyNoise, r * 0.011), n1 = texture2D(vyNoise, w * 0.061 + n0.rg * 0.2), n2 = texture2D(vyNoise, r * 0.53), n3 = texture2D(vyNoise, w * 2.3);
          n3.b = clamp(0.5 + (vyMeadow(w) - 0.5) * 2.1, 0.0, 1.4); n3.g = mix(n3.g, texture2D(vyDet, w * 0.8).g, 0.7); // blades and pebbles instead of a blur
          vec2 side = N.y > 0.80 ? w : abs(N.x) > abs(N.z) ? vWPos.zy : vWPos.xy; // flat stone is seen from above
          vec4 c1 = texture2D(vyNoise, side * vec2(0.045, 0.03)), c2 = texture2D(vyNoise, side * 0.33);
          float green = smoothstep(0.0, 0.05, A.g - max(A.r, A.b)), hot = step(A.g * 2.2, A.r), sand = (1.0 - green) * step(A.b * 1.35, A.r) * (1.0 - hot);
          vec3 lush = mix(vec3(0.060, 0.110, 0.022), vec3(0.115, 0.150, 0.036), n1.r), dry = mix(vec3(0.25, 0.215, 0.085), vec3(0.18, 0.165, 0.060), n1.g);
          vec3 grass = mix(lush, dry, smoothstep(0.42, 0.72, n0.r * 0.7 + n1.b * 0.35) * smoothstep(108.0, 132.0, length(w + vec2(0.0, 6.0))));
          grass = mix(grass, vec3(0.115, 0.085, 0.052), smoothstep(0.66, 0.78, n1.a * 0.75 + n2.g * 0.28) * 0.75);
          grass *= 0.62 + 0.75 * n3.b;
          vec3 rock = mix(vec3(0.17, 0.155, 0.14), vec3(0.33, 0.31, 0.285), c1.r) * (0.55 + 0.75 * c2.g);
          rock *= 0.72 + 0.35 * texture2D(vyNoise, vec2(side.x * 0.02, side.y * 0.22)).b; { vec2 s2 = mat2(0.83, -0.56, 0.56, 0.83) * side; float big = smoothstep(9.0, 20.0, vWPos.y); rock *= (0.35 + 1.3 * mix(texture2D(vyDet, side * 0.11).b, texture2D(vyDet, s2 * 0.029).b * 0.6 + texture2D(vyDet, side * 0.071 + 0.3).b * 0.4, big)) * (0.55 + 0.9 * texture2D(vyDet, side * 0.43 + 0.2).b); rock = mix(rock, rock * vec3(0.84, 0.90, 1.02), big); }
          vec3 base = mix(A * (0.72 + 0.5 * n2.r), grass, green);
          base = mix(base, vec3(0.37, 0.295, 0.19) * (0.82 + 0.3 * n2.r) * (0.85 + 0.3 * n3.g), sand);
          float slate = (1.0 - green) * (1.0 - hot) * step(A.r, A.b) * step(A.r, 0.4);
          base = mix(base, mix(dry * (0.62 + 0.75 * n3.b), rock * 1.05, smoothstep(0.40, 0.62, n1.r * 0.6 + n2.b * 0.45)), slate);
          float shore = max(smoothstep(-260.0, -270.0, w.x + (n1.r - 0.5) * 10.0), 0.85 * (1.0 - smoothstep(-0.06, 0.24, vWPos.y + (n1.g - 0.5) * 0.22)) * step(113.4, length(w + vec2(0.0, 6.0)))) * (1.0 - hot) * step(A.r, 0.4);
          base = mix(base, mix(vec3(0.37, 0.295, 0.19), vec3(0.17, 0.135, 0.09), 1.0 - smoothstep(-0.26, 0.02, vWPos.y)) * (0.82 + 0.3 * n2.r) * (0.86 + 0.28 * n3.g), shore);
          sand = max(sand, shore);
          float alive = (1.0 - hot) * (1.0 - sand) * step(A.r, 0.8);
          float alt = vWPos.y + (n1.r - 0.5) * 5.0;
          float rk = max(smoothstep(0.86, 0.68, N.y + (n2.r - 0.5) * 0.14), smoothstep(4.0, 7.0, alt)) * alive;
          base = mix(base, rock, rk);
          float snow = smoothstep(7.5, 10.5, alt) * smoothstep(0.34, 0.56, N.y + (texture2D(vyNoise, vec2(side.x * 0.021, side.y * 0.0075)).g - 0.5) * 0.55 + (texture2D(vyNoise, side * 0.083).r - 0.5) * 0.16 + 0.12 * smoothstep(26.0, 46.0, alt)) * (1.0 - hot);
          if (w.x > 250.0) { // bare crags and gullies on the peaks around Indraprastha
            float cr = abs(texture2D(vyNoise, vec2(side.x * 0.016, side.y * 0.007)).g - 0.5) * 2.2 + abs(texture2D(vyNoise, side * 0.047 + 0.3).r - 0.5) * 0.8;
            snow *= smoothstep(0.24, 0.40, cr + (N.y - 0.62) * 0.55);
          }
          base = mix(base, vec3(0.80, 0.84, 0.90) * (0.9 + 0.14 * n2.g), snow);
          vyLands(base, snow, w, vWPos.y, N, n1, n2, n3);
          A = base; vyR = mix(0.95, 0.55, snow) ;
          vyBump = ((texture2D(vyNrm, r * 0.37).xy * 2.0 - 1.0) * 0.34 + (texture2D(vyNrm, w * 1.7).xy * 2.0 - 1.0) * 0.34) * (1.0 - 0.75 * snow);
          vyBump *= 0.6; if (rk > 0.0) vyBump += ((texture2D(vyNrm, side * 0.16).xy * 2.0 - 1.0) * 0.6 + (vWPos.y > 14.0 ? vyDent(mat2(0.83, -0.56, 0.56, 0.83) * side * 0.037, vec4(0.0, 0.0, 1.0, 0.0)) : vyDent(side * 0.11, vec4(0.0, 0.0, 1.0, 0.0))) * 1.2) * rk * (1.0 - 0.6 * snow); else if (green > 0.5) vyBump += vyDent(w * 0.8, vec4(1.0, 0.0, 0.0, 0.0)) * 0.5;
          A *= 1.0 - 0.35 * vyGlow.w; vyR = mix(vyR, 0.55, vyGlow.w);
        }`)
        .replace('#include <color_fragment>', (window.VyomaWall ? window.VyomaWall.CUT : '') + '\n#include <color_fragment>\n vyGround(diffuseColor.rgb);')
        .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = vyR;')
        .replace('#include <normal_fragment_maps>', BUMP_WORLD);
    };
    m.customProgramCacheKey = () => 'vyTerrain';
    return m;
  }
  function waterMaterial() {
    const m = new THREE.MeshStandardMaterial({ color: 0x0ea5e9, roughness: 0.05, metalness: 0.0, transparent: true, opacity: 0.94 });
    m.onBeforeCompile = (s) => {
      s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\n varying vec3 vWPos;')
        .replace('#include <begin_vertex>', '#include <begin_vertex>\n vWPos = (modelMatrix * vec4(transformed, 1.0)).xyz;');
      s.fragmentShader = s.fragmentShader.replace('#include <fog_pars_fragment>', '#include <fog_pars_fragment>\n varying vec3 vWPos;')
        .replace('#include <color_fragment>', `#include <color_fragment>
          float vyHot = step(diffuseColor.b * 2.0, diffuseColor.r), vyIce = step(0.55, diffuseColor.r) * (1.0 - vyHot);
          diffuseColor.rgb = mix(vec3(0.012, 0.075, 0.085), diffuseColor.rgb, max(vyHot, vyIce));`)
        .replace('#include <normal_fragment_maps>', `
          { float t = vyHor.w; vec2 p = vWPos.xz;
            vec2 b = (texture2D(vyNrm, p * 0.045 + vec2(t * 0.010, t * 0.006)).xy + texture2D(vyNrm, p.yx * 0.11 - vec2(t * 0.014, -t * 0.009)).xy + texture2D(vyNrm, p * 0.37 + vec2(-t * 0.03, t * 0.022)).xy * 0.7) * 2.0 - 2.7;
            float far = 1.0 / (1.0 + length(vViewPosition) * 0.018);
            normal = normalize(mat3(viewMatrix) * normalize(vec3(b.x * 0.10 * far, 1.0, b.y * 0.10 * far)));
            roughnessFactor = 0.05 + 0.16 * (1.0 - far); }`);
    };
    m.customProgramCacheKey = () => 'vyWater';
    return m;
  }

  const fsTri = new THREE.BufferGeometry();
  fsTri.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 3, -1, 0, -1, 3, 0], 3));
  const skyMat = new THREE.ShaderMaterial({
    uniforms: Object.assign({ uEnvPass: { value: 0 } }, U),
    depthWrite: false, depthFunc: THREE.LessEqualDepth, side: THREE.DoubleSide, fog: false, toneMapped: false,
    vertexShader: `varying vec3 vDir; void main() {
      vDir = vec3(position.x / projectionMatrix[0][0], position.y / projectionMatrix[1][1], -1.0) * mat3(viewMatrix);
      gl_Position = vec4(position.xy, 1.0, 1.0); }`,
    fragmentShader: `${GLSL_UNIFORMS} ${GLSL_SKY}
      uniform float uEnvPass; varying vec3 vDir;
      float dens(vec2 p) {
        vec4 a = texture2D(vyNoise, p * 0.06 + vec2(vyHor.w * 0.00045, 0.0)), b = texture2D(vyNoise, p * 0.23 + vec2(vyHor.w * 0.0008, 0.1));
        return a.r * 0.68 + b.g * 0.22 + texture2D(vyNoise, p * 0.9).b * 0.10;
      }
      void main() {
        vec3 d = normalize(vDir);
        vec3 c = vySkyBase(d);
        float s = max(dot(d, vySun.xyz), 0.0);
        if (uEnvPass < 0.5) c += vyGlow.rgb * vySun.w * 14.0 * smoothstep(0.99955, 0.99985, s);
        c += vyGlow.rgb * vySun.w * 0.30 * pow(s, 420.0);
        if (vyMoon.w > 0.0) {
          float m = dot(d, vyMoon.xyz);
          vec3 x = normalize(cross(vec3(0.0, 1.0, 0.0), vyMoon.xyz)), y = cross(vyMoon.xyz, x);
          vec2 q = vec2(dot(d, x), dot(d, y)) * 28.0;
          float disc = smoothstep(0.99925, 0.99933, m);
          float mare = texture2D(vyNoise, q * 0.12 + 0.2).r * 0.7 + texture2D(vyNoise, q * 0.5).g * 0.3;
          c += vec3(0.9, 0.95, 1.05) * vyMoon.w * (disc * (0.55 + 1.25 * smoothstep(0.3, 0.62, mare)) + 0.05 * pow(max(m, 0.0), 900.0) + 0.018 * pow(max(m, 0.0), 60.0));
        }
        if (d.y > 0.015) {
          vec2 p = d.xz / (d.y + 0.10) * 2.1;
          float cover = vyZen.w, e = dens(p);
          float a = smoothstep(1.0 - cover, 1.0 - cover + 0.24, e) * smoothstep(0.015, 0.16, d.y);
          if (a > 0.002) {
            float shade = clamp((e - dens(p + normalize(vySun.xz + 1e-4) * 0.42)) * 3.2 + 0.62, 0.0, 1.0);
            vec3 lit = vyGlow.rgb * vySun.w * (0.28 + 0.35 * pow(s, 6.0)) + vyHor.rgb * 0.5;
            vec3 col = mix(vyZen.rgb * 0.7 + vyHor.rgb * 0.34, lit, shade * (1.0 - 0.35 * smoothstep(0.1, 0.4, e - 1.0 + cover)));
            c = mix(c, col, a * 0.93);
          }
        }
        if (d.y < 0.0) c = mix(c, uEnvPass > 0.5 ? vyHor.rgb * 0.24 + vec3(0.02, 0.022, 0.018) * vyGlow.rgb * vySun.w : vyHor.rgb, smoothstep(0.0, uEnvPass > 0.5 ? -0.06 : -0.3, d.y));
        gl_FragColor = vec4(c, 1.0);
      }`
  });

  // Colour script over the day: hour, zenith, horizon, sun colour, exposure, night factor.
  const DAY = [
    [0.0, [.0022, .0042, .0115], [.0105, .0150, .0290], [0, 0, 0], 1.55, 1], [5.0, [.0022, .0042, .0115], [.0120, .0160, .0300], [0, 0, 0], 1.55, 1],
    [5.8, [.020, .036, .095], [.30, .16, .13], [.5, .20, .09], 1.30, .7], [6.6, [.085, .155, .34], [.74, .46, .30], [2.3, 1.25, .62], 1.05, .15],
    [7.3, [.092, .200, .48], [.98, .72, .48], [4.6, 2.9, 1.5], 1.10, 0], [8.4, [.085, .250, .66], [.66, .74, .80], [5.0, 3.9, 2.7], 1.10, 0], [12.0, [.060, .205, .64], [.45, .65, .92], [6.1, 5.4, 4.4], 1.02, 0],
    [15.5, [.064, .208, .62], [.49, .65, .87], [6.1, 5.0, 3.6], 1.05, 0], [16.5, [.090, .190, .44], [1.02, .70, .40], [5.9, 3.6, 1.65], 1.12, 0], [17.1, [.100, .172, .38], [1.20, .66, .29], [5.4, 2.75, 1.02], 1.15, .06],
    [17.7, [.100, .150, .33], [1.25, .56, .22], [4.0, 1.75, .62], 1.15, .25], [18.4, [.048, .064, .18], [.78, .27, .13], [.9, .30, .10], 1.22, .75],
    [19.3, [.0060, .0105, .035], [.045, .032, .050], [0, 0, 0], 1.5, 1], [24.0, [.0022, .0042, .0115], [.0105, .0150, .0290], [0, 0, 0], 1.55, 1]
  ];
  function dayState(h) {
    let i = 0; while (i < DAY.length - 2 && DAY[i + 1][0] <= h) i++;
    const a = DAY[i], b = DAY[i + 1], t = Math.max(0, Math.min(1, (h - a[0]) / (b[0] - a[0]))), mix = (p, q) => p + (q - p) * t;
    return { zen: a[1].map((v, k) => mix(v, b[1][k])), hor: a[2].map((v, k) => mix(v, b[2][k])), sun: a[3].map((v, k) => mix(v, b[3][k])), exp: mix(a[4], b[4]), night: mix(a[5], b[5]) };
  }

  // ---------------------------------------------------------------------------
  // Post-processing: HDR + depth -> ambient occlusion + bloom -> filmic grade
  // ---------------------------------------------------------------------------
  const FS_VERT = 'varying vec2 vUv; void main() { vUv = position.xy * 0.5 + 0.5; gl_Position = vec4(position.xy, 0.0, 1.0); }';
  const pass = (frag, uniforms, extra) => new THREE.ShaderMaterial(Object.assign({ vertexShader: FS_VERT, fragmentShader: 'varying vec2 vUv;' + frag, uniforms, depthTest: false, depthWrite: false, toneMapped: false, fog: false }, extra));
  const LINZ = 'float linZ(float d) { return uNF.x * uNF.y / (uNF.y - d * (uNF.y - uNF.x)); }';
  const val = (v) => ({ value: v });
  const pAO = pass(`uniform sampler2D tDepth; uniform vec2 uNF, uTan, uRes; ${LINZ}
    vec3 P(vec2 uv) { float z = linZ(textureLod(tDepth, uv, 0.0).r); return vec3((uv * 2.0 - 1.0) * uTan * z, -z); }
    void main() {
      vec3 p = P(vUv); float z = -p.z;
      if (z > 90.0) { gl_FragColor = vec4(1.0, z, 0.0, 1.0); return; }
      vec2 px = 1.0 / uRes;
      vec3 r = P(vUv + vec2(px.x, 0.0)) - p, l = p - P(vUv - vec2(px.x, 0.0)), u = P(vUv + vec2(0.0, px.y)) - p, b = p - P(vUv - vec2(0.0, px.y));
      vec3 n = normalize(cross(abs(r.z) < abs(l.z) ? r : l, abs(u.z) < abs(b.z) ? u : b));
      float rad = 0.62, sr = min(rad / (z * uTan.y) * 0.5, 0.16), occ = 0.0;
      float rot = 6.2831 * fract(52.9829189 * fract(dot(floor(gl_FragCoord.xy), vec2(0.06711056, 0.00583715))));
      for (int i = 0; i < 9; i++) {
        float t = (float(i) + 0.5) / 9.0, a = rot + float(i) * 2.39996;
        vec3 v = P(vUv + vec2(cos(a) * uTan.y / uTan.x, sin(a)) * sr * t) - p;
        float d = dot(v, v);
        occ += max(0.0, dot(v, n) - 0.012 - 0.0022 * z) / (d + 0.015) * max(0.0, 1.0 - d / (rad * rad)) * rad;
      }
      gl_FragColor = vec4(clamp(1.0 - occ * 0.36, 0.0, 1.0), z, 0.0, 1.0);
    }`, { tDepth: val(null), uNF: val(new THREE.Vector2()), uTan: val(new THREE.Vector2()), uRes: val(new THREE.Vector2()) });
  const pBlur = pass(`uniform sampler2D tIn; uniform vec2 uStep; void main() {
      vec2 c = texture2D(tIn, vUv).rg; float s = c.r, w = 1.0;
      for (int i = -3; i <= 3; i++) { if (i == 0) continue; vec2 t = textureLod(tIn, vUv + uStep * float(i), 0.0).rg; float k = exp(-abs(t.g - c.g) * 14.0 / (1.0 + c.g * 0.25)) * (1.0 - abs(float(i)) * 0.18); s += t.r * k; w += k; }
      gl_FragColor = vec4(s / w, c.g, 0.0, 1.0); }`, { tIn: val(null), uStep: val(new THREE.Vector2()) });
  const pDown = pass(`uniform sampler2D tIn; uniform vec2 uPx; uniform float uFirst;
    vec3 S(vec2 o) { vec3 c = min(texture2D(tIn, vUv + o * uPx).rgb, vec3(24.0)); if (uFirst > 0.0) { float l = max(c.r, max(c.g, c.b)); c *= max(l - uFirst, 0.0) / (l + 0.6); } return c; }
    void main() { gl_FragColor = vec4((S(vec2(-1.0)) + S(vec2(1.0, -1.0)) + S(vec2(-1.0, 1.0)) + S(vec2(1.0))) * 0.25, 1.0); }`, { tIn: val(null), uPx: val(new THREE.Vector2()), uFirst: val(0) });
  const pUp = pass(`uniform sampler2D tIn; uniform vec2 uPx; void main() { vec3 c = texture2D(tIn, vUv).rgb * 2.0;
      for (int i = 0; i < 4; i++) { float a = 0.7854 + 1.5708 * float(i); c += textureLod(tIn, vUv + vec2(cos(a), sin(a)) * 1.5 * uPx, 0.0).rgb; } gl_FragColor = vec4(c / 6.0 * 0.85, 1.0); }`,
    { tIn: val(null), uPx: val(new THREE.Vector2()) }, { blending: THREE.AdditiveBlending, transparent: true });
  const pFinal = pass(`uniform sampler2D tHdr, tBloom, tAo; uniform vec4 uMix; uniform vec3 uFx; uniform vec2 uPx;
    vec3 film(vec3 c) {
      const mat3 I = mat3(0.59719, 0.07600, 0.02840, 0.35458, 0.90834, 0.13383, 0.04823, 0.01566, 0.83777);
      const mat3 O = mat3(1.60475, -0.10208, -0.00327, -0.53108, 1.10813, -0.07276, -0.07367, -0.00605, 1.07602);
      c = I * c; c = (c * (c + 0.0245786) - 0.000090537) / (c * (0.983729 * c + 0.4329510) + 0.238081); return clamp(O * c, 0.0, 1.0); }
    vec3 hdr(vec2 u) { return texture2D(tHdr, u).rgb; }
    float lum(vec3 c) { float l = dot(c, vec3(0.3, 0.59, 0.11)) * uMix.x; return l / (1.0 + l); }
    void main() {
      vec3 c = hdr(vUv);
      if (uFx.y > 0.5) { // cheap edge smoothing when multisampling is off
        float n = lum(hdr(vUv + vec2(0.0, uPx.y))), s = lum(hdr(vUv - vec2(0.0, uPx.y))), e = lum(hdr(vUv + vec2(uPx.x, 0.0))), w = lum(hdr(vUv - vec2(uPx.x, 0.0)));
        vec2 g = vec2(n - s, w - e); float r = max(max(n, s), max(e, w)) - min(min(n, s), min(e, w));
        if (r > 0.06) { vec2 d = normalize(g + 1e-5) * uPx; c = 0.4 * c + 0.3 * (hdr(vUv + d * 0.75) + hdr(vUv - d * 0.75)); }
      }
      if (uMix.z > 0.0) { float ao = mix(1.0, texture2D(tAo, vUv).r, uMix.z); float l = dot(c, vec3(0.33)); c *= mix(vec3(ao), vec3(1.0), clamp(l * 0.28, 0.0, 0.6)) ; }
      c += texture2D(tBloom, vUv).rgb * uMix.y;
      c = film(c * uMix.x / 0.6);
      c = pow(c, vec3(1.0 / 2.2));
      float l = dot(c, vec3(0.299, 0.587, 0.114));
      c = mix(vec3(l), c, 1.0 - 0.07 * uFx.x);
      c += uFx.x * mix(vec3(-0.010, 0.002, 0.014), vec3(0.014, 0.004, -0.016), smoothstep(0.15, 0.75, l));
      vec2 v = vUv - 0.5; c *= 1.0 - uFx.x * 0.24 * smoothstep(0.35, 0.95, length(v * vec2(1.1, 1.0)));
      c += (fract(sin(dot(gl_FragCoord.xy + uFx.z, vec2(12.9898, 78.233))) * 43758.5453) - 0.5) * 0.012;
      gl_FragColor = vec4(c, 1.0);
    }`, { tHdr: val(null), tBloom: val(null), tAo: val(null), uMix: val(new THREE.Vector4()), uFx: val(new THREE.Vector3()), uPx: val(new THREE.Vector2()) });

  // ---------------------------------------------------------------------------
  // Quality levels, best to fastest
  // ---------------------------------------------------------------------------
  const LEVELS = [
    { scale: 1.5, msaa: 4, shadow: 2048, every: 1, ao: 1, grass: 1, env: 1 },
    { scale: 1.2, msaa: 4, shadow: 2048, every: 1, ao: 1, grass: 1, env: 1 },
    { scale: 1.0, msaa: 2, shadow: 2048, every: 2, ao: 1, grass: 0.7, env: 1 },
    { scale: 0.85, msaa: 0, shadow: 1024, every: 3, ao: 1, grass: 0.4, env: 1 },
    { scale: 0.66, msaa: 0, shadow: 1024, every: 5, ao: 0, grass: PHONE ? 0 : 0.35, env: 1 }
  ];

  const G = { level: 2, pinned: false, ready: false, failed: false, stats: {} };
  const fsCam = new THREE.Camera(), fsMesh = new THREE.Mesh(fsTri, pFinal), fsScene = new THREE.Scene();
  fsMesh.frustumCulled = false; fsScene.add(fsMesh);
  let rt = null, aoA, aoB, chain = [], rtKey = '';
  const fog = new THREE.FogExp2(0x808080, 0.004);
  let skyMesh, skyScene, pmrem, envRT, envKey = '', frame = 0, lightTarget, grass, halos, spray, bakedLife = null;
  const seen = new WeakSet(), people = [], animals = [], forest = [], trimMeshes = [];

  function runPass(mat, target) { fsMesh.material = mat; renderer.setRenderTarget(target); renderer.render(fsScene, fsCam); }

  function allocate(w, h, L) {
    const key = [w, h, L.msaa, L.ao].join();
    if (key === rtKey) return;
    rtKey = key;
    [rt, aoA, aoB, ...chain].forEach(t => { if (t) { if (t.depthTexture) t.depthTexture.dispose(); t.dispose(); } });
    const gl = renderer.getContext(), hdr = gl.getExtension('EXT_color_buffer_float') || gl.getExtension('EXT_color_buffer_half_float'), o = { type: hdr ? THREE.HalfFloatType : THREE.UnsignedByteType, depthBuffer: false, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter };
    rt = new THREE.WebGLRenderTarget(w, h, Object.assign({}, o, { depthBuffer: true, samples: L.msaa }));
    rt.depthTexture = new THREE.DepthTexture(w, h, THREE.UnsignedIntType);
    const hw = Math.max(1, w >> 1), hh = Math.max(1, h >> 1);
    aoA = L.ao ? new THREE.WebGLRenderTarget(hw, hh, o) : null; aoB = L.ao ? aoA.clone() : null;
    chain = [];
    for (let i = 0, cw = hw, ch = hh; i < 5; i++, cw = Math.max(2, cw >> 1), ch = Math.max(2, ch >> 1)) chain.push(new THREE.WebGLRenderTarget(cw, ch, o));
  }

  // ---------------------------------------------------------------------------
  // Scene dressing
  // ---------------------------------------------------------------------------
  function collect(root, matrix, skip, fn) {
    for (const c of root.children) {
      if (skip.has(c)) continue;
      c.updateMatrix();
      const m = new THREE.Matrix4().multiplyMatrices(matrix, c.matrix);
      if (c.isMesh && !c.isInstancedMesh) fn(c, m, root);
      if (c.children.length) collect(c, m, skip, fn);
    }
  }

  let plantedTrees = null, plantedTick = 0;
  function isLeafTree(g) { return g.children.some(c => c.material === window._pixLeafMats.oak); }

  function splat(data, x, z, r, rgb, a) {
    const s = CITY.res / CITY.size, px = (x - CITY.x) * s + CITY.res / 2, pz = (z - CITY.z) * s + CITY.res / 2, pr = r * s;
    for (let j = Math.max(0, pz - pr | 0); j < Math.min(CITY.res, pz + pr); j++) for (let i = Math.max(0, px - pr | 0); i < Math.min(CITY.res, px + pr); i++) {
      const d = Math.hypot(i + 0.5 - px, j + 0.5 - pz) / pr; if (d >= 1) continue;
      const f = (1 - d * d) ** 2 / (1 + 9 * d * d), k = (j * CITY.res + i) * 4;
      for (let c = 0; c < 3; c++) data[k + c] = Math.min(255, data[k + c] + rgb[c] * f * 255);
      if (a) data[k + 3] = Math.max(data[k + 3], Math.min(255, a * (1 - d) * 510));
    }
  }
  function rect(data, ch, x, z, w, d, v) {
    const s = CITY.res / CITY.size, ox = CITY.res / 2 - CITY.x * s, oz = CITY.res / 2 - CITY.z * s;
    for (let j = Math.max(0, Math.round((z - d / 2) * s + oz)); j < Math.min(CITY.res, Math.round((z + d / 2) * s + oz)); j++)
      for (let i = Math.max(0, Math.round((x - w / 2) * s + ox)); i < Math.min(CITY.res, Math.round((x + w / 2) * s + ox)); i++) data[(j * CITY.res + i) * 4 + ch] = v;
  }

  function* bakeCity() {
    const botSet = new Set((window._buildingBots || []).map(b => b.mesh));
    const dyn = new Set(); organisms.forEach(o => { dyn.add(o.worldMesh); if (o.vehicleMesh) dyn.add(o.vehicleMesh); for (const k in o.vehicles || {}) dyn.add(o.vehicles[k]); });
    cityAnimals.forEach(a => dyn.add(a.mesh)); dyn.add(window._gCloudInst);
    const settle = new Set(settlements), chunks = new Map(), trims = new Map(), paint = new Batch(), water = new Batch(true), signs = [], trees = [], bulbs = [], jets = [], dead = [];
    const roots = localLifeGroup.children.slice();
    for (const g of roots) {
      yield; seen.add(g);
      if (dyn.has(g)) continue;
      if (g.isGroup && isLeafTree(g)) { trees.push(g); continue; }
      g.updateMatrix();
      const inB = settle.has(g), seed = Math.abs(Math.sin(g.position.x * 12.9 + g.position.z * 78.2) * 43758.5) % 1;
      const key = g.isGroup ? Math.round(g.position.x / 27) + ',' + Math.round((g.position.z + 6) / 27) : 'roads';
      if (!chunks.has(key)) chunks.set(key, new Batch());
      const out = chunks.get(key);
      const parts = [], visit = (mesh, mat, parent) => {
        const m = mesh.material, sz = sizeOf(mesh.geometry, mat).clone(), P = mesh.geometry.parameters || {};
        const wx = mat.elements[12], wy = mat.elements[13], wz = mat.elements[14];
        if (m.isMeshBasicMaterial && m.transparent && mesh.geometry.type === 'CircleGeometry') { dead.push([parent, mesh]); return; } // painted light pools -> real light map
        if (m.isMeshBasicMaterial && m.transparent && m.color.getHex() === 0x38bdf8 && mesh.geometry.type === 'CylinderGeometry') { water.add(mesh.geometry, mat); dead.push([parent, mesh]); return; }
        if (m.isMeshBasicMaterial && m.transparent && m.color.getHex() === 0xbae6fd && mesh.geometry.type === 'ConeGeometry') { jets.push([wx, wy, wz]); dead.push([parent, mesh]); return; }
        if (m.isMeshBasicMaterial && m.map && m.map.image && m.map.image.width === 256 && m.map.image.height === 56) { signs.push([mesh, mat, parent]); return; }
        if (window.VyomaFacades && m.isMeshStandardMaterial && m.color.getHex() === 0xfacc15 && m.metalness === 0.4 && Math.max(sz.x, sz.y) > 3) { window.VyomaFacades.truss(wx, wy, wz, sz.x, sz.y, sz.z, K, (geo, mt, dd) => out.add(geo, mt, dd)); dead.push([parent, mesh]); return; }
        const d = describe(mesh, sz, seed, inB);
        if (!d) return;
        parts.push({ kind: d.kind, color: d.color, x: wx, y: wy, z: wz, sx: sz.x, sy: sz.y, sz: sz.z, box: mesh.geometry.type === 'BoxGeometry', wall: m.emissiveIntensity === 0.22 });
        if (m.isMeshBasicMaterial && m.color.getHex() === 0xfde68a && P.radius === 0.13) bulbs.push([wx, wy, wz, 1]);
        else if (m.isMeshBasicMaterial && m.color.getHex() === 0xef4444 && mesh.geometry.type === 'SphereGeometry') bulbs.push([wx, wy, wz, 0]);
        if (d.kind === K.PAINT) paint.add(mesh.geometry, mat, d); else out.add(mesh.geometry, mat, d);
        if ((d.kind === K.ASPHALT || d.kind === K.PAVING) && !mesh.userData.look) rect(maskData, 0, wx, wz, sz.x + 0.1, sz.z + 0.1, 255);
        dead.push([parent, mesh]);
      };
      if (g.isMesh) visit(g, g.matrix, localLifeGroup); else collect(g, g.matrix, botSet, visit);
      if (inB && window.VyomaFacades && !TINY) window.VyomaFacades.dress(parts, g.position.x, g.position.z, seed, K, (geo, mat, d) => { if (!trims.has(g)) trims.set(g, new Batch()); trims.get(g).add(geo, mat, d); });
    }
    yield;

    // Park trees: same spots and sizes, real canopies
    const barkCol = new THREE.Color(0x6b5238), im = new THREE.Matrix4();
    const crownA = FLORA.crown('city', PHONE ? .55 : 1, 0, !PHONE);
    const treeInst = new THREE.InstancedMesh(crownA, matLeaf.city, Math.max(1, trees.length));
    const woodInst = new THREE.InstancedMesh(stemGeometry('city', PHONE ? .022 : .012, PHONE ? 6 : 9, 0, 0x6b5238), matCity, Math.max(1, trees.length)); woodInst.castShadow = woodInst.receiveShadow = true; woodInst.frustumCulled = false; woodInst.name = 'vyStems'; localLifeGroup.add(woodInst); seen.add(woodInst);
    trees.forEach((t, i) => {
      const sc = (t.children.find(c => c.material === window._pixLeafMats.oak).geometry.parameters.radius) / 0.68, yaw = i * 2.4;
      im.makeRotationY(yaw).scale(new THREE.Vector3(sc, sc, sc)).setPosition(t.position); treeInst.setMatrixAt(i, im);
      const key = Math.round(t.position.x / 27) + ',' + Math.round((t.position.z + 6) / 27);
      if (!chunks.has(key)) chunks.set(key, new Batch());
      woodInst.setMatrixAt(i, im);
      rect(maskData, 0, t.position.x, t.position.z, 0.3, 0.3, 255);
      localLifeGroup.remove(t);
    });
    { // trees that citizens plant later, and those of their own buildings: the same real trees, standing wherever an anchor stands
      const MAX = PHONE ? 60 : 160, leaf = new THREE.InstancedMesh(crownA, matLeaf.city, MAX), wood = new THREE.InstancedMesh(woodInst.geometry, matCity, MAX), q = new THREE.Vector3();
      for (const m of [leaf, wood]) { m.count = 0; m.castShadow = m.receiveShadow = true; m.frustumCulled = false; m.name = 'vyPlanted'; m.raycast = () => {}; localLifeGroup.add(m); seen.add(m); }
      const anchors = window._vyTrees || (window._vyTrees = []); plantedTrees = () => { let n = 0; for (const a of anchors) { let r = a; while (r.parent && r.visible) r = r.parent; if (r !== scene || n >= MAX) continue; a.updateWorldMatrix(true, false); q.setFromMatrixPosition(a.matrixWorld); im.copy(a.matrixWorld); leaf.setMatrixAt(n, im); wood.setMatrixAt(n++, im); } leaf.count = wood.count = n; leaf.instanceMatrix.needsUpdate = wood.instanceMatrix.needsUpdate = true; }; plantedTrees();
    }
    treeInst.castShadow = treeInst.receiveShadow = true; treeInst.frustumCulled = false; treeInst.name = 'vyTrees';
    localLifeGroup.add(treeInst); seen.add(treeInst);

    const addMesh = (batch, mat, shadow, name) => {
      if (batch.empty) return null;
      const mesh = new THREE.Mesh(batch.geometry(), mat); mesh.castShadow = shadow; mesh.receiveShadow = true; mesh.matrixAutoUpdate = false; mesh.name = name; for (const k of ['p', 'n', 'f', 'c', 's', 'm', 'i']) batch[k] = null; // the builder's own copy is not needed any more
     
      if (name === 'vyCity' || name === 'vyTrim') { mesh.geometry.computeBoundingBox(); mesh.raycast = () => {}; const free = function () { this.array = new this.array.constructor(0); }; for (const a of [...Object.values(mesh.geometry.attributes), mesh.geometry.index]) a.onUpload(free); } // the graphics chip keeps its own copy
      localLifeGroup.add(mesh); seen.add(mesh); return mesh;
    };
    yield; for (const [k, b] of chunks) { addMesh(b, matCity, k !== 'roads', 'vyCity'); yield; }
    trimMeshes.length = 0; trims.forEach((b, g) => { const m = addMesh(b, matCity, true, 'vyTrim'); if (m) { m.geometry.computeBoundingBox(); m.userData.at = g.position; trimMeshes.push(m); } });
    addMesh(paint, matPaint, false, 'vyPaint');
    addMesh(water, window.VyomaSea.pool(new THREE.MeshStandardMaterial({ color: 0x1c5a66, roughness: 0.06, metalness: 0.15 }), jets), false, 'vyPool');

    // All building signs share one atlas, so ~90 boards draw in a single call
    if (signs.length) {
      const cols = 4, rows = Math.ceil(signs.length / cols), cv = document.createElement('canvas'); cv.width = 1024; cv.height = Math.min(4096, rows * 56);
      const cx = cv.getContext('2d'), sb = new Batch(true);
      signs.forEach(([mesh, mat, parent], i) => {
        const cX = (i % cols) * 256, cY = Math.floor(i / cols) * 56; cx.drawImage(mesh.material.map.image, cX, cY);
        const from = sb.nv * 2; sb.add(mesh.geometry, mat);
        for (let j = from; j < sb.nv * 2; j += 2) { sb.f[j] = (cX + sb.f[j] * 256) / cv.width; sb.f[j + 1] = 1 - (cY + (1 - sb.f[j + 1]) * 56) / cv.height; }
        dead.push([parent, mesh]);
      });
      const st = new THREE.CanvasTexture(cv); st.anisotropy = 8; st.generateMipmaps = true; st.colorSpace = signs[0][0].material.map.colorSpace;
      addMesh(sb, new THREE.MeshBasicMaterial({ map: st }), false, 'vySigns').receiveShadow = false;
    }
    dead.forEach(([p, m]) => p.remove(m));

    if (window.VyomaFacades) { // more street lamps, so the outer avenues are lit as well as the centre
      const b = new Batch(), clear = (x, z) => !window.VyomaHomes.doorway(x, z) && window._cityBuildingFootprints.every(f => Math.hypot(x - f.x, z - f.z) > f.r * .8 + .25);
      const near = (x, z, d) => bulbs.some(q => q[3] && Math.hypot(q[0] - x, q[2] - z) < d);
      window.VyomaFacades.lampSpots().forEach(([x, z, dx, dz]) => { if (clear(x, z) && !near(x + dx * .34, z + dz * .34, 5)) { window.VyomaFacades.lamp(x, z, dx, dz, K, (g, m, d) => b.add(g, m, d)); bulbs.push([x + dx * .34, 2.29, z + dz * .34, 1]); } });
      addMesh(b, matCity, true, 'vyLamps');
    }
    if (window.VyomaWall) window.VyomaWall.bake(K, Batch, addMesh, bulbs, matCity); // the city wall and its gates
    if (window.VyomaTemple) window.VyomaTemple.bake(K, Batch, addMesh, bulbs, matCity, { melt, ball, limb }); // the grand temple
    if (window.VyomaGrowth) window.VyomaGrowth.bake(K, Batch, addMesh, bulbs, matCity); // malls, casinos, theatres and the farmyard
    window.VyomaMayuri.bake(K, Batch, addMesh, matCity, { palmCrown, pineCrown, cardCrown, rock: rockGeometry, matLeaf, matFrond, matPine, beastGeometry, matActor, matFur, MAKERS, animalShade }); // the rest of planet Mayuri
    // Light map: street lamps, shop-front spill, rooms, shrine and statue lights
    bulbs.forEach(b => { if (b[3]) splat(lampData, b[0], b[2], 8.6, [.86, .69, .48]); });
    (window._buildingBots || []).forEach((b) => {
      const w = Math.max(2.1, b.roamR / 0.22), d = b.baseOz / 0.14;
      rect(lampData, 3, b.bx, b.bz, w, d, 255); rect(maskData, 0, b.bx, b.bz, w + 0.25, d + 0.25, 255); rect(maskData, 0, b.bx, b.bz + d / 2 + 0.3, 1.2, 0.6, 255);
      const name = String(b.building || '');
      const tint = /SALON/i.test(name) ? [.62, .22, .42] : /MALL|TECH|CLINIC|HOSPITAL/i.test(name) ? [.36, .46, .58] : [.46, .35, .22];
      splat(lampData, b.bx, b.bz + d / 2 + 0.7, 2.6, tint);
    });
    localLifeGroup.children.forEach((g) => { const r = g.userData.room; if (r) { rect(lampData, 3, g.position.x, g.position.z, r, r, 255); rect(maskData, 0, g.position.x, g.position.z, r + .5, r + .5, 255); splat(lampData, g.position.x, g.position.z + r / 2 + .7, 2.6, [.46, .35, .22]); } });
    const pts = []; localLifeGroup.traverse(o => { if (o.isPointLight) pts.push(o); });
    pts.forEach((p) => { const e = p.getWorldPosition(new THREE.Vector3()); splat(lampData, e.x, e.z, p.distance < 5 ? 2.2 : 4.2, [.7, .5, .28], p.distance < 5 ? 0.9 : 0); p.parent.remove(p); });
    window._cityBuildingFootprints.forEach(f => { if (f.r === 1.8) rect(maskData, 0, f.x, f.z, 2.3, 2.3, 255); });
    rect(maskData, 0, -10.5, -14, 2.9, 3.4, 255);
    if (window.VyomaTemple) { const { foot: f, hall: h } = window.VyomaTemple; rect(maskData, 0, f.x, f.z, f.w + .3, f.d + .3, 255); rect(lampData, 3, ...h, 255); splat(lampData, 0, -8.2, 3.4, [.7, .5, .28]); }
    if (window.VyomaGrowth) window.VyomaGrowth.ground((x, z, w, d) => rect(maskData, 0, x, z, w, d, 255), (x, z, w, d) => rect(lampData, 3, x, z, w, d, 255), (x, z, r, c) => splat(lampData, x, z, r, c));
    U.vyLamp.value.needsUpdate = true; U.vyMask.value.needsUpdate = true;

    buildHalos(bulbs); buildSpray(jets); buildGrass(); buildMeadow();
    bakedLife = localLifeGroup;
  }

  function radialTexture() {
    const c = document.createElement('canvas'); c.width = c.height = 64; const x = c.getContext('2d'), g = x.createRadialGradient(32, 32, 0, 32, 32, 32);
    for (let i = 0; i <= 16; i++) { const t = i / 16; g.addColorStop(t, `rgba(255,255,255,${((1 - t) ** 2 / (1 + 16 * t * t)).toFixed(4)})`); }
    x.fillStyle = g; x.fillRect(0, 0, 64, 64); return new THREE.CanvasTexture(c);
  }
  function streakTexture() {
    const c = document.createElement('canvas'); c.width = c.height = 32; const x = c.getContext('2d'), g = x.createLinearGradient(0, 0, 0, 32);
    g.addColorStop(0, 'rgba(255,255,255,0)'); g.addColorStop(.6, 'rgba(255,255,255,.8)'); g.addColorStop(1, 'rgba(255,255,255,0)'); x.fillStyle = g; x.fillRect(14.6, 0, 2.8, 32); const t = new THREE.CanvasTexture(c); t.generateMipmaps = false; t.minFilter = THREE.LinearFilter; return t; // no smaller copies: they would wash the thin streak away
  }
  function buildHalos(bulbs) {
    const g = new THREE.BufferGeometry(), p = [], c = [];
    bulbs.forEach(b => { p.push(b[0], b[1], b[2]); c.push(...(b[3] ? [1, .68, .34] : [1, .12, .08])); });
    g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(c, 3));
    halos = new THREE.Points(g, new THREE.PointsMaterial({ size: 1.25, map: radialTexture(), vertexColors: true, transparent: true, opacity: 0.5, blending: THREE.AdditiveBlending, depthWrite: false, fog: false }));
    halos.frustumCulled = false; localLifeGroup.add(halos); seen.add(halos);
  }
  function buildSpray(jets) {
    if (!jets.length) return;
    jets.forEach(j => seen.add(window.VyomaSea.jet(U, GLSL_UNIFORMS, localLifeGroup, j[0], j[1] - 0.3, j[2])));
  }
  function buildMeadow() {
    const N = PHONE ? 5200 : 30000, T = PHONE ? 30 : 50, p = [], nrm = [], col = [], off = [];
    const uv = [], ix = []; for (let c = 0; c < 2; c++) { const a = c * 1.57, k = p.length / 3; for (const [x, y] of [[-.5, 0], [.5, 0], [.5, 1], [-.5, 1]]) { p.push(Math.cos(a) * x, y, Math.sin(a) * x); nrm.push(Math.cos(a) * x * .5, 1, Math.sin(a) * x * .5); uv.push(x + .5, y); const l = y ? 1.12 : .42; col.push(l, l, l); } ix.push(k, k + 1, k + 2, k, k + 2, k + 3); }
    const g = new THREE.InstancedBufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nrm, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
    for (let i = 0; i < N; i++) off.push(rnd() * T, rnd() * T, rnd(), rnd());
    g.setAttribute('aOff', new THREE.InstancedBufferAttribute(new Float32Array(off), 4)); g.instanceCount = N; g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(ix);
    const hts = new Float32Array(161 * 161); for (let i = 0; i < hts.length; i++) hts[i] = sPos.getY(i);
    const terr = new THREE.DataTexture(hts, 161, 161, THREE.RedFormat, THREE.FloatType); terr.needsUpdate = true;
    matMeadow = new THREE.MeshStandardMaterial({ map: FLORA.map('meadow'), alphaTest: 0.36, vertexColors: true, roughness: 0.85, side: THREE.DoubleSide });
    const way = new Float32Array(256); for (let i = 0; i < 256; i++) way[i] = window.VyomaTrips.zAt(-40 - i); // middle line of the beach road
    const wayTex = new THREE.DataTexture(way, 256, 1, THREE.RedFormat, THREE.FloatType); wayTex.needsUpdate = true;
    matMeadow.onBeforeCompile = (s) => {
      s.uniforms.vyTerr = { value: terr }; s.uniforms.vyWay = { value: wayTex };
      s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>\n attribute vec4 aOff; uniform vec4 vyHor; uniform sampler2D vyMask, vyNoise, vyTerr, vyWay;
        float vyH(vec2 p) { // same triangles as the visible terrain
          if (length(p + vec2(0.0, 6.0)) < 86.0) return 0.06;
          vec2 g = clamp((p + 750.0) / 9.375, 0.0, 159.999); ivec2 i = ivec2(g); vec2 f = g - vec2(i);
          float a = texelFetch(vyTerr, i, 0).r, b = texelFetch(vyTerr, i + ivec2(1, 0), 0).r, c = texelFetch(vyTerr, i + ivec2(0, 1), 0).r, d = texelFetch(vyTerr, i + ivec2(1, 1), 0).r;
          return f.x + f.y <= 1.0 ? a + f.x * (b - a) + f.y * (c - a) : d + (1.0 - f.x) * (c - d) + (1.0 - f.y) * (b - d);
        }`)
        .replace('#include <begin_vertex>', `
          vec2 gp = aOff.xy + floor((cameraPosition.xz - aOff.xy) / ${T.toFixed(1)} + 0.5) * ${T.toFixed(1)};
          float gd = length(gp - cameraPosition.xz), keep = 1.0 - smoothstep(${(T * 0.3).toFixed(1)}, ${(T * 0.49).toFixed(1)}, gd);
          keep *= step(texture2D(vyMask, (gp - vec2(${CITY.x.toFixed(1)}, ${CITY.z.toFixed(1)})) / ${CITY.size.toFixed(1)} + 0.5).r, 0.1) * (1.0 - step(108.4, length(gp + vec2(0.0, 6.0))) * (1.0 - step(length(gp + vec2(0.0, 6.0)), 900.0)));
          ${window.VyomaMayuri.GRASS}
          if (gp.x < -79.0 && gp.x > -269.0) keep *= step(2.95, abs(gp.y - texelFetch(vyWay, ivec2(int(-40.0 - gp.x + 0.5), 0), 0).r));
          { float rr = length(gp + vec2(0.0, 6.0)); keep *= 1.0 - step(114.0, rr) * step(rr, 123.4); keep *= 1.0 - step(108.4, rr) * step(rr, 106.4) * step(min(abs(gp.x), abs(gp.y + 6.0)), 2.7); } // not in the river or on the bridges
          float hy = vyH(gp), town = step(length(gp + vec2(0.0, 6.0)), 84.9);
          keep *= (1.0 - town) * step(124.0, length(gp + vec2(0.0, 6.0))) * step(0.26, hy) * step(hy, 6.5) * step(-258.0, gp.x);
          vec4 g0 = texture2D(vyNoise, mat2(0.80, 0.60, -0.60, 0.80) * gp * 0.011), g1 = texture2D(vyNoise, gp * 0.061 + g0.rg * 0.2);
          float dry = smoothstep(0.42, 0.72, g0.r * 0.7 + g1.b * 0.35) * smoothstep(108.0, 132.0, length(gp + vec2(0.0, 6.0)));
          keep *= 1.0 - 0.85 * smoothstep(0.50, 0.60, g1.a * 0.75 + 0.14) * (1.0 - town);
          vec4 fl = texture2D(vyNoise, gp * 0.031), f2 = texture2D(vyNoise, gp * 0.083 + 0.4); float cell = aOff.w < 0.72 ? 0.0 : 1.0; // where the flowers grow: in drifts, as in a real meadow
          if (fl.r + (f2.g - 0.5) * 0.5 > 0.66 && aOff.w < 0.42) cell = 2.0; else if (fl.g + (f2.b - 0.5) * 0.5 > 0.57 && aOff.w < 0.6) cell = 3.0;
          keep *= smoothstep(0.30, 0.44, f2.r + fl.b * 0.35 - 0.12); keep *= step(0.06, keep);
          float gh = (cell == 2.0 ? 0.50 : cell == 3.0 ? 0.36 : 0.42) * (0.72 + 0.5 * f2.a + 0.3 * fract(aOff.z * 7.3)), ga = aOff.z * 6.2831;
          vMapUv = vec2((uv.x * 0.98 + 0.01 + cell) * 0.25, uv.y * 0.985 + 0.004);
          vec3 transformed = vec3(position.x * cos(ga) - position.z * sin(ga), position.y * mix(0.35, 1.0, keep), position.x * sin(ga) + position.z * cos(ga)) * gh * step(0.05, keep);
          { float gu = 0.5 + 1.7 * pow(0.5 + 0.5 * sin(vyHor.w * 0.9 - dot(gp, vec2(0.11, 0.07))), 3.0); transformed.x += (sin(vyHor.w * 1.3 + gp.x * 0.5 + gp.y * 0.35) * 0.045 * gu + sin(vyHor.w * 3.1 + gp.x * 1.7) * 0.016 * gu + 0.10 * gu) * position.y * min(1.0, 0.4 + position.y); transformed.y -= 0.02 * gu * position.y; }
          transformed += vec3(gp.x, hy - 0.065 - 0.5 * step(keep, 0.05), gp.y);
          vColor.rgb *= mix(vec3(1.0), vec3(1.5, 1.2, 0.85), dry * 0.5) * (0.82 + 0.36 * g1.g) * (cell == 2.0 ? vec3(0.66, 0.60, 0.74) : cell == 1.0 ? vec3(0.84, 0.82, 0.66) : vec3(0.74, 0.86, 0.56));`);
      s.fragmentShader = s.fragmentShader.replace('#include <normal_fragment_begin>', '#include <normal_fragment_begin>\n normal = normalize(vNormal);').replace('#include <alphatest_fragment>', '{ vec2 d = fwidth(vMapUv) * vec2(2048.0, 512.0); diffuseColor.a *= 1.0 + 0.24 * max(0.0, log2(max(d.x, d.y))); }\n#include <alphatest_fragment>');
    };
    matMeadow.customProgramCacheKey = () => 'vyMeadow';
    meadow = new THREE.Mesh(g, matMeadow); meadow.frustumCulled = false; meadow.receiveShadow = true; meadow.userData.max = N; meadow.name = 'vyMeadow'; localWorldGroup.add(meadow); seen.add(meadow);
  }

  function buildGrass() {
    const N = PHONE ? 6000 : 15000, T = 22, p = [], nrm = [], col = [], off = [];
    for (let b = 0; b < 9; b++) {
      const a = b * 2.4, r = 0.015 + 0.052 * rnd(), x = Math.cos(a) * r, z = Math.sin(a) * r, h = 0.055 + rnd() * 0.06, d = rnd() * 6.28, w = 0.0065, lx = Math.cos(d + 1.57) * h * 0.45, lz = Math.sin(d + 1.57) * h * 0.45;
      p.push(x - Math.cos(d) * w, 0, z - Math.sin(d) * w, x + Math.cos(d) * w, 0, z + Math.sin(d) * w, x + lx, h, z + lz);
      for (let k = 0; k < 3; k++) nrm.push(lx * 2, 1, lz * 2); const l = 0.75 + rnd() * 0.5; col.push(.35 * l, .35 * l, .35 * l, .35 * l, .35 * l, .35 * l, l, l, l);
    }
    const g = new THREE.InstancedBufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nrm, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
    for (let i = 0; i < N; i++) off.push(rnd() * T, rnd() * T, rnd(), rnd());
    g.setAttribute('aOff', new THREE.InstancedBufferAttribute(new Float32Array(off), 4)); g.instanceCount = N;
    const hts = new Float32Array(161 * 161); for (let i = 0; i < hts.length; i++) hts[i] = sPos.getY(i);
    const terr = new THREE.DataTexture(hts, 161, 161, THREE.RedFormat, THREE.FloatType); terr.needsUpdate = true;
    matGrass = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.85, side: THREE.DoubleSide });
    const way = new Float32Array(256); for (let i = 0; i < 256; i++) way[i] = window.VyomaTrips.zAt(-40 - i); // middle line of the beach road
    const wayTex = new THREE.DataTexture(way, 256, 1, THREE.RedFormat, THREE.FloatType); wayTex.needsUpdate = true;
    matGrass.onBeforeCompile = (s) => {
      s.uniforms.vyTerr = { value: terr }; s.uniforms.vyWay = { value: wayTex };
      s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>\n attribute vec4 aOff; uniform vec4 vyHor; uniform sampler2D vyMask, vyNoise, vyTerr, vyWay;
        float vyH(vec2 p) { // same triangles as the visible terrain
          if (length(p + vec2(0.0, 6.0)) < 86.0) return 0.06;
          vec2 g = clamp((p + 750.0) / 9.375, 0.0, 159.999); ivec2 i = ivec2(g); vec2 f = g - vec2(i);
          float a = texelFetch(vyTerr, i, 0).r, b = texelFetch(vyTerr, i + ivec2(1, 0), 0).r, c = texelFetch(vyTerr, i + ivec2(0, 1), 0).r, d = texelFetch(vyTerr, i + ivec2(1, 1), 0).r;
          return f.x + f.y <= 1.0 ? a + f.x * (b - a) + f.y * (c - a) : d + (1.0 - f.x) * (c - d) + (1.0 - f.y) * (b - d);
        }`)
        .replace('#include <begin_vertex>', `
          vec2 gp = aOff.xy + floor((cameraPosition.xz - aOff.xy) / ${T.toFixed(1)} + 0.5) * ${T.toFixed(1)};
          float gd = length(gp - cameraPosition.xz), keep = 1.0 - smoothstep(${(T * 0.3).toFixed(1)}, ${(T * 0.49).toFixed(1)}, gd);
          keep *= step(texture2D(vyMask, (gp - vec2(${CITY.x.toFixed(1)}, ${CITY.z.toFixed(1)})) / ${CITY.size.toFixed(1)} + 0.5).r, 0.1) * (1.0 - step(108.4, length(gp + vec2(0.0, 6.0))) * (1.0 - step(length(gp + vec2(0.0, 6.0)), 900.0)));
          ${window.VyomaMayuri.GRASS}
          if (gp.x < -79.0 && gp.x > -269.0) keep *= step(2.95, abs(gp.y - texelFetch(vyWay, ivec2(int(-40.0 - gp.x + 0.5), 0), 0).r));
          { float rr = length(gp + vec2(0.0, 6.0)); keep *= 1.0 - step(114.0, rr) * step(rr, 123.4); keep *= 1.0 - step(108.4, rr) * step(rr, 106.4) * step(min(abs(gp.x), abs(gp.y + 6.0)), 2.7); } // not in the river or on the bridges
          float hy = vyH(gp), town = step(length(gp + vec2(0.0, 6.0)), 84.9);
          keep *= max(town, step(0.22, hy) * step(hy, 3.9) * step(-261.0, gp.x));
          vec4 g0 = texture2D(vyNoise, mat2(0.80, 0.60, -0.60, 0.80) * gp * 0.011), g1 = texture2D(vyNoise, gp * 0.061 + g0.rg * 0.2);
          float dry = smoothstep(0.42, 0.72, g0.r * 0.7 + g1.b * 0.35) * smoothstep(108.0, 132.0, length(gp + vec2(0.0, 6.0)));
          keep *= 1.0 - 0.85 * smoothstep(0.50, 0.60, g1.a * 0.75 + 0.14) * (1.0 - town);
          float gh = 0.45 + 0.9 * texture2D(vyNoise, gp * 0.09).r + 0.35 * aOff.w, ga = aOff.z * 6.2831;
          vec3 transformed = vec3(position.x * cos(ga) - position.z * sin(ga), position.y * gh, position.x * sin(ga) + position.z * cos(ga)) * keep * 1.25;
          { float gu = 0.5 + 1.6 * pow(0.5 + 0.5 * sin(vyHor.w * 1.1 - dot(gp, vec2(0.16, 0.10))), 3.0); transformed.x += (sin(vyHor.w * 1.7 + gp.x * 0.8 + gp.y * 0.6) * 0.10 * gu + 0.13 * gu) * position.y; }
          transformed += vec3(gp.x, hy - 0.006 - 0.2 * step(keep, 0.01), gp.y);
          vColor.rgb *= 2.5 * mix(mix(vec3(0.060, 0.112, 0.022), vec3(0.115, 0.150, 0.034), g1.r), mix(vec3(0.25, 0.215, 0.085), vec3(0.18, 0.165, 0.060), g1.g), dry);`);
      s.fragmentShader = s.fragmentShader.replace('#include <normal_fragment_begin>', '#include <normal_fragment_begin>\n normal = normalize(vNormal);');
    };
    matGrass.customProgramCacheKey = () => 'vyGrass';
    grass = new THREE.Mesh(g, matGrass); grass.frustumCulled = false; grass.receiveShadow = true; grass.userData.max = N;
    localLifeGroup.add(grass); seen.add(grass);
  }

  // ---------------------------------------------------------------------------
  // Living things. The originals are dozens of separate balls and tubes; here the same parts
  // become distance fields that are blended and re-meshed (surface nets) into one smooth skin.
  // ---------------------------------------------------------------------------
  // Hand-placed parts for people: ball (ellipsoid) and limb (tapered tube between two points)
  const ID = [1, 0, 0, 0, 1, 0, 0, 0, 1];
  const ball = (slot, x, y, z, a, b, c, cut) => ({ t: 0, slot, x, y, z, a, b, c, e: ID, cut });
  function limb(slot, A, B, r0, r1, sz) {
    const q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), new THREE.Vector3(B[0] - A[0], B[1] - A[1], B[2] - A[2]).normalize()), e = new THREE.Matrix4().makeRotationFromQuaternion(q).elements;
    return { t: 1, slot, x: (A[0] + B[0]) / 2, y: (A[1] + B[1]) / 2, z: (A[2] + B[2]) / 2, e: [e[0], e[1], e[2], e[4], e[5], e[6], e[8], e[9], e[10]], r0, r1, hh: Math.hypot(B[0] - A[0], B[1] - A[1], B[2] - A[2]) / 2, yc: 0, sx: 1, sz: sz || 1 };
  }
  const radiusOf = (p) => p.t === 0 ? Math.min(p.a, p.b, p.c) : p.t === 1 ? Math.max(p.r0, p.r1) * Math.min(p.sx, p.sz) : Math.max(...p.tab) * Math.min(p.sx, p.sz);
  const reach = (p) => p.round ? p.hh + Math.max(p.r0, p.r1) : p.t === 0 ? Math.max(p.a, p.b, p.c) : Math.hypot(p.hh + Math.abs(p.yc), (p.t === 1 ? Math.max(p.r0, p.r1) : Math.max(...p.tab)) * Math.max(p.sx, p.sz));
  function dist(o, X, Y, Z) {
    const dx = X - o.x, dy = Y - o.y, dz = Z - o.z, e = o.e;
    const x = e[0] * dx + e[1] * dy + e[2] * dz, y = e[3] * dx + e[4] * dy + e[5] * dz, z = e[6] * dx + e[7] * dy + e[8] * dz;
    let d;
    if (o.t === 0) {
      const a = x / o.a, b = y / o.b, c = z / o.c, k0 = Math.sqrt(a * a + b * b + c * c), k1 = Math.sqrt((a / o.a) ** 2 + (b / o.b) ** 2 + (c / o.c) ** 2);
      d = k1 > 1e-9 ? k0 * (k0 - 1) / k1 : -Math.min(o.a, o.b, o.c);
      if (o.cut) d = Math.max(d, o.cut[3] - (o.cut[0] * X + o.cut[1] * Y + o.cut[2] * Z));
      return d;
    }
    const yy = y - o.yc, u = Math.max(0, Math.min(1, (yy + o.hh) / (2 * o.hh)));
    let r; if (o.t === 1) r = o.r0 + (o.r1 - o.r0) * u; else { const f = u * 24, i = Math.min(23, f | 0); r = o.tab[i] + (o.tab[i + 1] - o.tab[i]) * (f - i); }
    if (o.round && Math.abs(yy) > o.hh) return Math.hypot(x, Math.abs(yy) - o.hh, z) - r; // rounded ends: no ridge where a muscle starts
    const ra = Math.max(r * o.sx, 1e-4), rc = Math.max(r * o.sz, 1e-4), a = x / ra, c = z / rc, k0 = Math.sqrt(a * a + c * c), k1 = Math.sqrt((a / ra) ** 2 + (c / rc) ** 2), q = Math.abs(yy) - o.hh;
    d = k1 > 1e-9 ? k0 * (k0 - 1) / k1 : -Math.min(ra, rc);
    return q <= 0 ? Math.max(d, q) : d > 0 ? Math.sqrt(d * d + q * q) : q;
  }
  function melt(parts, h, k) {
    const lo = [1e9, 1e9, 1e9], hi = [-1e9, -1e9, -1e9], pad = 5 * k + 1.5 * h;
    parts.forEach((p) => { // a box that fits each part closely, along the way it points: thin legs need very little room
      p.R = reach(p); const r = p.t === 0 ? 0 : p.t === 1 ? Math.max(p.r0, p.r1) : Math.max(...p.tab), a = p.t === 0 ? p.a : r * p.sx, b = p.t === 0 ? p.b : p.hh + Math.abs(p.yc) + (p.round ? r : 0), c = p.t === 0 ? p.c : r * p.sz, e = p.e; p.B = [0, 1, 2].map((i) => Math.min(p.R, Math.abs(e[i]) * a + Math.abs(e[3 + i]) * b + Math.abs(e[6 + i]) * c));
      [p.x, p.y, p.z].forEach((v, i) => { lo[i] = Math.min(lo[i], v - p.B[i]); hi[i] = Math.max(hi[i], v + p.B[i]); });
    });
    const L = lo.map(v => v - 2 * k - 2 * h), n = hi.map((v, i) => Math.ceil((v + 2 * k + 2 * h - L[i]) / h) + 1), nx = n[0], nxy = n[0] * n[1], F = new Float32Array(nxy * n[2]);
    for (const p of parts) {
      const c = [p.x, p.y, p.z], a = c.map((v, i) => Math.max(0, Math.floor((v - p.B[i] - pad - L[i]) / h))), b = c.map((v, i) => Math.min(n[i] - 1, Math.ceil((v + p.B[i] + pad - L[i]) / h)));
      for (let z = a[2]; z <= b[2]; z++) for (let y = a[1]; y <= b[1]; y++) for (let x = a[0], i = z * nxy + y * nx + x; x <= b[0]; x++, i++) F[i] += Math.exp(Math.min(50, -dist(p, L[0] + x * h, L[1] + y * h, L[2] + z * h) / k));
    }
    for (let i = 0; i < F.length; i++) F[i] = F[i] > 1e-9 ? -k * Math.log(F[i]) : 20 * k;
    const cell = new Int32Array(F.length).fill(-1), pos = [], ix = [], off = [0, 1, nx, nx + 1, nxy, nxy + 1, nxy + nx, nxy + nx + 1], g = new Float32Array(8);
    for (let z = 0; z < n[2] - 1; z++) for (let y = 0; y < n[1] - 1; y++) for (let x = 0, i = z * nxy + y * nx; x < nx - 1; x++, i++) {
      let mask = 0; for (let j = 0; j < 8; j++) { g[j] = F[i + off[j]]; if (g[j] < 0) mask |= 1 << j; }
      if (mask === 0 || mask === 255) continue;
      let sx = 0, sy = 0, sz = 0, c = 0;
      for (let a = 0; a < 8; a++) for (let b = 1; b < 8; b <<= 1) { if (a & b) continue; const A = g[a], B = g[a | b]; if ((A < 0) === (B < 0)) continue; const t = A / (A - B); sx += (a & 1) + (b === 1 ? t : 0); sy += (a >> 1 & 1) + (b === 2 ? t : 0); sz += (a >> 2 & 1) + (b === 4 ? t : 0); c++; }
      cell[i] = pos.length / 3; pos.push(L[0] + (x + sx / c) * h, L[1] + (y + sy / c) * h, L[2] + (z + sz / c) * h);
    }
    const st = [1, nx, nxy];
    for (let z = 1; z < n[2] - 1; z++) for (let y = 1; y < n[1] - 1; y++) for (let x = 1; x < nx - 1; x++) {
      const i = z * nxy + y * nx + x, A = F[i] < 0;
      for (let a = 0; a < 3; a++) {
        if (A === (F[i + st[a]] < 0)) continue;
        const u = st[(a + 1) % 3], v = st[(a + 2) % 3], q = [cell[i - u - v], cell[i - v], cell[i], cell[i - u]];
        if (q.includes(-1)) continue;
        if (A) ix.push(q[0], q[1], q[2], q[0], q[2], q[3]); else ix.push(q[0], q[2], q[1], q[0], q[3], q[2]);
      }
    }
    const nrm = [], top = [], mix = [], E = h * 0.2; // exact normals from the field, plus which part each vertex belongs to
    for (let i = 0; i < pos.length; i += 3) {
      for (let it = 0; it < 2; it++) {
        const X = pos[i], Y = pos[i + 1], Z = pos[i + 2]; let S = 0, gx = 0, gy = 0, gz = 0, best = 0, bw = -1, w2 = 0, c0 = 0, c1 = 0, c2 = 0, cz = 0;
        for (let j = 0; j < parts.length; j++) {
          const p = parts[j], R = p.B; if (Math.abs(X - p.x) > R[0] + pad || Math.abs(Y - p.y) > R[1] + pad || Math.abs(Z - p.z) > R[2] + pad) continue;
          const d = dist(p, X, Y, Z), w = Math.exp(Math.min(50, -d / k)); if (w < 1e-5) continue;
          S += w; gx += w * (dist(p, X + E, Y, Z) - d); gy += w * (dist(p, X, Y + E, Z) - d); gz += w * (dist(p, X, Y, Z + E) - d);
          if (w > bw) { bw = w; best = j; }
          if (p.color) { const q = w * w * w; w2 += q; c0 += q * p.color.r; c1 += q * p.color.g; c2 += q * p.color.b; cz += q * (p.amt || 0); }
        }
        const l = Math.hypot(gx, gy, gz) || 1, d = S > 0 ? -k * Math.log(S) : 0;
        if (it === 0) { const s = Math.max(-h, Math.min(h, d)) / l; pos[i] -= gx * s; pos[i + 1] -= gy * s; pos[i + 2] -= gz * s; }
        else { nrm.push(gx / l, gy / l, gz / l); top.push(best); if (w2) mix.push(c0 / w2, c1 / w2, c2 / w2, cz / w2); }
      }
    }
    return { pos, nrm, ix, top, mix };
  }
  class ActorBatch { // bodies are small: plain lists will do
    constructor() { this.p = []; this.n = []; this.c = []; this.s = []; this.m = []; this.f = []; this.i = []; }
    get empty() { return this.i.length === 0; }
    geometry() { const g = new THREE.BufferGeometry(), F = (a, n) => new THREE.BufferAttribute(new Float32Array(a), n); g.setAttribute('position', F(this.p, 3)); g.setAttribute('normal', F(this.n, 3)); g.setAttribute('aFuv', F(this.f, 2)); g.setAttribute('color', F(this.c, 3)); g.setAttribute('aSurf', F(this.s, 4)); g.setAttribute('aMisc', F(this.m, 4)); g.setIndex(new THREE.BufferAttribute(new Uint32Array(this.i), 1)); return g; }
    raw(r, kind, rough, f) { // f(i, x, y, z, nx, ny, nz) -> [r, g, b, pattern amount, gait, phase]
      const base = this.p.length / 3;
      for (let i = 0; i < r.pos.length / 3; i++) {
        const x = r.pos[i * 3], y = r.pos[i * 3 + 1], z = r.pos[i * 3 + 2], a = r.nrm[i * 3], b = r.nrm[i * 3 + 1], c = r.nrm[i * 3 + 2], o = f(i, x, y, z, a, b, c);
        this.p.push(x, y, z); this.n.push(a, b, c); this.c.push(o[0], o[1], o[2]); this.s.push(rough, 0, o[3], kind); this.m.push(x, y, z, o[4]); this.f.push(o[5], 0);
      }
      for (const i of r.ix) this.i.push(base + i);
    }
    crisp(geo, matrix, kind, rough, f) {
      const pos = [], nrm = [], P = geo.attributes.position, N = geo.attributes.normal; _nm.getNormalMatrix(matrix);
      for (let i = 0; i < P.count; i++) { _v.fromBufferAttribute(P, i).applyMatrix4(matrix); pos.push(_v.x, _v.y, _v.z); _n.fromBufferAttribute(N, i).applyMatrix3(_nm).normalize(); nrm.push(_n.x, _n.y, _n.z); }
      this.raw({ pos, nrm, ix: geo.index ? Array.from(geo.index.array) : pos.map((_, i) => i).slice(0, P.count) }, kind, rough, f);
    }
  }
  const at = (x, y, z, sx = 1, sy = sx, sz = sx, rx = 0) => new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, 0, 0)), new THREE.Vector3(sx, sy, sz));

  // --- Citizens ------------------------------------------------------------
  // Their bodies, faces, hair and clothes come from people.js; here the colours the simulation chose are read off its simple figures.
  const folk = window.VyomaPeople({ THREE, K, melt, ball, limb, dist, ActorBatch, surfaceMaterial, matActor, natural });
  function dressPerson(g) {
    const C = {}, keep = []; let female = false, glasses = false, plaid = null;
    for (const c of g.children) {
      if (!c.isMesh) { keep.push(c); continue; }
      const P = c.geometry.parameters || {}, col = c.material.color;
      if (c.geometry === window._humanTorsoGeo) C.shirt = natural(col, .78, .05, .72).multiplyScalar(.82);
      else if (c.geometry === window._humanLimbGeo) C.pants = natural(col, .55, .05, .7);
      else if (c.geometry.type === 'SphereGeometry' && P.radius === .104) C.skin = natural(col, .78, .08, .72);
      else if (c.geometry.type === 'SphereGeometry' && P.radius === .111) C.hair = natural(col, .70, .03, .42);
      else if (c.geometry.type === 'SphereGeometry' && P.radius === .038) C.shoe = natural(col, .6, .05, .7);
      else if (c.geometry.type === 'TorusGeometry' && P.radius === .022) glasses = true;
      else if (c.material.map) { female = true; plaid = c.material; }
    }
    if (!C.shirt || !C.skin || !C.hair) return;
    Object.assign(C, { white: new THREE.Color(0xd9d6cf), belt: new THREE.Color(0x15110e), sole: new THREE.Color(0xc9c6be) });
    const o = organisms.find(x => x.worldMesh === g);
    const rec = folk.dress(g, o, { C, female, glasses, plaid });
    keep.forEach(k => g.add(k)); people.push(rec);
  }
  const pool = {}; const shared = (k, f) => pool[k] || (pool[k] = f());

  // --- Animals ---------------------------------------------------------------
  // The anatomy comes from animals.js; here the muscles are melted into one skin, the head twice as fine as the body,
  // and eyes, ears, horns and feathers are set exactly on its surface.
  const _e = new THREE.Euler(), _q = new THREE.Quaternion();
  // The muscles under the coat: shoulder blade, upper arm, ribs, hollow flank, hip and thigh, placed from the animal's own legs
  function muscles(g, o) {
    const legs = o.body.filter(p => p.leg), top = (f) => legs.filter(p => f(p.z)).sort((a, b) => b.y - a.y)[0], A = top(z => z > 0), B = top(z => z < 0); if (!A || !B || !(A.z - B.z > .05)) return;
    const S = A.z - B.z, P = g.attributes.position, N = g.attributes.normal, C = g.attributes.color, K0 = g.attributes.aNeck, yf = A.y, yh = B.y, amp = S * .044, top0 = Math.max(yf, yh), d = new Float32Array(P.count), skinned = g.attributes.aSurf;
    // [z, y, half length, half height, tilt, strength]: positive swells, negative is the groove between two muscles
    const F = [[A.z - .02 * S, yf + .05 * S, .075, .19, -.30, 1], [A.z - .13 * S, yf - .04 * S, .085, .11, .35, .85], [A.z - .075 * S, yf + .02 * S, .020, .15, -.25, -.75], [A.z - .235 * S, yf + .04 * S, .040, .20, -.12, -.70], [A.z + .10 * S, yf - .02 * S, .07, .11, .2, .55],
      [B.z + .05 * S, yh + .10 * S, .15, .10, .25, .8], [B.z - .02 * S, yh - .04 * S, .12, .17, -.15, .8], [B.z - .055 * S, yh - .01 * S, .018, .18, .22, -.7], [B.z + .215 * S, yh + .01 * S, .060, .14, -.35, -.9], [B.z + .13 * S, yh - .10 * S, .05, .12, -.3, .4]].map(([z, y, a, b, t, k]) => [z, y, a * S, b * S, Math.cos(t), Math.sin(t), k]);
    for (let i = 0; i < P.count; i++) {
      const kind = Math.round(skinned.getW(i)); if (kind < 18 || kind > 22) continue; // eyes, horns and hooves stay as they are
      const y = P.getY(i), z = P.getZ(i), side = Math.min(1, Math.abs(N.getX(i)) * 1.5); let v = 0;
      for (const [cz, cy, a, b, c, s, k] of F) { const dz = z - cz, dy = y - cy, p = (dz * c + dy * s) / a, q = (dy * c - dz * s) / b, r = p * p + q * q; if (r < 6) v += k * Math.exp(-r); }
      const mid = (z - B.z) / S; if (mid > .34 && mid < .80 && y > yf - .12 * S) v += .13 * Math.sin(mid * 62 + (y - top0) / S * 5) * Math.sin((mid - .34) / .46 * 3.1416); // ribs
      if (z > A.z + .12 * S) v *= Math.max(0, 1 - (z - A.z - .12 * S) / (.12 * S)); d[i] = v * side;
    }
    for (let i = 0; i < P.count; i++) if (d[i]) { const v = d[i] * amp; P.setXYZ(i, P.getX(i) + N.getX(i) * v, P.getY(i) + N.getY(i) * v, P.getZ(i) + N.getZ(i) * v); const l = Math.max(.62, Math.min(1.16, 1 + d[i] * (d[i] < 0 ? .50 : .14))); C.setXYZ(i, C.getX(i) * l, C.getY(i) * l, C.getZ(i) * l); }
    const old = N.array.slice(); g.computeVertexNormals(); const M = g.attributes.normal; for (let i = 0; i < M.count; i++) if (!d[i]) M.setXYZ(i, old[i * 3], old[i * 3 + 1], old[i * 3 + 2]);
  }
  // Real bodies: animals scanned and modelled by artists (beasts.js, credits.html), standing in the same frame and marked with the same
  // legs, neck and tail, so they walk, graze, breathe and hunt exactly like the built ones.
  const REAL = window.VyomaBeasts || {}, WHO = [[/^Dog/, 'dog'], [/^Cat$/, 'cat'], [/^Rabbit/, 'rabbitb'], [/^Cow/, 'cow'], [/^Irish/, 'elk'], [/^Giant Panda/, 'panda'], [/^Red Panda/, 'redpanda'], [/^Giant Ground/, 'sloth'], [/^Deer|^Chital/, 'deer'], [/^Reindeer/, 'reindeer'], [/^Arctic Fox/, 'arctic'], [/^Fennec/, 'fennec'], [/^Fox/, 'fox'], [/^Wolf/, 'wolf'], [/^Dire/, 'direwolf'], [/^Polar/, 'polar'], [/^(Short-faced )?Bear/, 'bear'], [/^Tiger/, 'tiger'], [/^(Cave )?Lion/, 'lion'], [/^Puma/, 'puma'], [/^Snow Leopard/, 'snow'], [/^Cheetah/, 'cheetah'], [/^Asian Elephant/, 'asian'], [/^Zebra/, 'zebra'], [/^Elephant/, 'elephant'], [/^Rhinoceros/, 'rhino'], [/^Giraffe/, 'giraffe'], [/^Mountain Goat/, 'goat'], [/^Bighorn/, 'ibex'], [/^Hippo/, 'hippob'], [/^Gazelle/, 'gazelle'], [/^Oryx/, 'oryx'], [/^Wildebeest/, 'wilde'], [/^Bison/, 'bison'], [/^Woolly Mammoth/, 'mammoth'], [/^Mastodon/, 'mastodon'], [/^Woolly Rhino/, 'woolly'], [/^Sabre/, 'sabre']];
  const DYE = { mammoth: [.34, .45, .66], mastodon: [.44, .54, .70] }, EARS = {}, TINT = { asian: [.86, .79, .74] }; // mammoth, mastodon and Asian elephant have skulls and backs of their own (v in beasts.js)
  const TUSK = [1, 1, 1], HORN = [.50, .37, .25]; // tusks, fangs and antlers: thickness, how flat, colour, then the line they follow
  const IVORY = { mammoth: [[.040, 1, TUSK, [.075, .64, .72], [.10, .57, .92], [.17, .40, 1.10], [.25, .27, 1.30], [.24, .31, 1.50], [.13, .46, 1.60]]], mastodon: [[.038, 1, TUSK, [.075, .58, .80], [.10, .51, 1.02], [.15, .41, 1.30], [.18, .38, 1.50], [.16, .44, 1.68]]], sabre: [[.015, 1, TUSK, [.034, .78, 1.005], [.037, .69, 1.03], [.034, .60, 1.005]]],
    elk: [[.032, 1, HORN, [.05, 1.34, .57], [.20, 1.46, .55], [.38, 1.52, .56], [.56, 1.62, .58]], [.135, .16, HORN, [.34, 1.50, .55], [.52, 1.60, .58], [.70, 1.76, .58], [.80, 1.96, .55]], ...[[.40, 1.56, .40, 1.86], [.52, 1.66, .55, 2.02], [.64, 1.78, .70, 2.14], [.76, 1.90, .88, 2.20], [.80, 1.84, 1.06, 2.06], [.70, 1.68, .98, 1.80]].map(([a, b, c, d]) => [.024, 1, HORN, [a, b, .58], [(a + c) / 2 + .02, (b + d) / 2, .61], [c, d, .58]])] };
  const DARK = { // black legs, shoulders, ears and eyes of the giant panda; the dark legs and belly of the red one
    panda: (x, y, z, leg, J) => leg || z > J[0][1] - .30 && z < J[0][1] + .02 && y < 1.1 || y > .94 && Math.abs(x) > .07 && z > J[1][1] - .10 || Math.hypot(Math.abs(x) - .075, (y - J[1][0] + .01) * .8, z - J[1][1] - .12) < .045, redpanda: (x, y, z, leg) => leg || y < .52 && z > -.5 };
  const realOf = (d) => { const w = WHO.find(([r]) => r.test(d.kind || '')); let k = w && w[1]; if (k === 'cow') k = new THREE.Color(d.col).getHSL({}).l > .6 ? 'cowc' : 'cowb'; return k && REAL[k] ? k : null; };
  if (window.VyomaAnimals && !window.VyomaAnimals.real) { const plan = window.VyomaAnimals; const LIKE = { Zebra: 'Deer', 'Asian Elephant': 'Elephant' }; window.VyomaAnimals = (d, M) => { const e = window.VyomaEvolve && window.VyomaEvolve.of(d.kind), o = plan(e ? { ...d, kind: e.base } : LIKE[d.kind] ? { ...d, kind: LIKE[d.kind] } : d, M), k = o && realOf(e ? { kind: e.base, col: 0x451a03 } : d); if (k) { o.real = k; o.evo = e; o.maned = d.kind === 'Lion' && !d.young; o.young = !!d.young; o.tail = null; } return o; }; window.VyomaAnimals.real = true; }
  const coats = {}, bytes = (s, T) => { const b = atob(s), a = new Uint8Array(b.length); for (let i = 0; i < a.length; i++) a[i] = b.charCodeAt(i); return new T(a.buffer); };
  function coatOf(k) {
    if (coats[k]) return coats[k]; const t = new THREE.Texture(), im = new Image(); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = PHONE ? 2 : 8;
    const m = surfaceMaterial({ side: THREE.DoubleSide, map: blank }); im.onload = () => { t.image = im; t.needsUpdate = true; m.map = t; }; im.src = 'data:image/webp;base64,' + REAL[k].tex; return coats[k] = m;
  }
  function realBody(o, div, far) {
    const R = REAL[o.real], D = R.of ? REAL[R.of] : R, E = D.lod[far ? 2 : div > 30 ? 0 : 1] || D.lod[1], own = R.v && R.v[D.lod.indexOf(E)] || E; let p = bytes(own.p, Int16Array); const m = bytes(own.m, Int8Array), u = bytes(E.u, Uint16Array), f = bytes(E.f, Uint8Array), n = E.n, F = (k) => new Float32Array(n * k);
    const s = Math.max(...o.body.filter(q => !q.leg).map(q => q.t === 0 ? q.y + q.b : q.y + q.r0)), P = F(3), N = F(3), U = F(2), C = F(3).fill(1), S = F(4), M = F(4), A = F(2), J0 = R.nk || D.nk, W = o.evo && window.VyomaEvolve.shape(o.evo, J0, D.G), G = (W ? W.G : D.G) * s, J = W ? W.J : J0, tint = TINT[o.real];
    const cs = R.of ? R.c && R.c[D.lod.indexOf(E)] : E.c, c = cs ? bytes(cs, Uint8Array) : null, sink = o.real === 'hippob' ? .40 * s : 0, coat = c ? F(3) : null, coatOwn = c, q = new THREE.Color();
    if (o.young || W) p = p.slice();
    function infant(i) { // the young have no antlers or tusks yet, a bigger head and shorter snout
      let x = p[i * 3] / 8000, y = p[i * 3 + 1] / 8000, z = p[i * 3 + 2] / 8000; const leg = f[i] & 7, body = R.of || o.real;
      if (!leg && body === 'deer' && y > 1.335) { x *= .1; y = 1.28; z = .60; }
      if (!leg && body === 'elephant' && Math.abs(x) > .088 && y < .66 && z > .80) { x = Math.sign(x) * .088; y = Math.max(.52, Math.min(.62, y)); z = .80; }
      if (!leg && !(f[i] >> 3)) { const k = Math.max(0, Math.min(1, (z - J0[1][1] + .12) / .2)) * .16; x *= 1 + k; y += (y - J0[1][0]) * k; z += (z - J0[1][1]) * k * .5; }
      p[i * 3] = x * 8000; p[i * 3 + 1] = y * 8000; p[i * 3 + 2] = z * 8000;
    }
    const nose = (D === REAL.elephant) && bytes(E.p, Int16Array), LINE = [[.74, .80], [.58, .84], [.42, .82], [.28, .75], [.22, .64], [.30, .52], [.36, .46]]; // the middle of the trunk, from the brow to the tip
    const trunkAt = (x, y, z) => { if (Math.abs(x) > .088 || z < .40) return 0; let best = .115, at = 0; for (let k = 0; k < 6; k++) { const [a, b] = LINE[k], c = LINE[k + 1][0] - a, d = LINE[k + 1][1] - b, t = Math.max(0, Math.min(1, ((y - a) * c + (z - b) * d) / (c * c + d * d))), q = Math.hypot(y - a - c * t, z - b - d * t); if (q < best) { best = q; at = (k + t) / 6; } } return at; };
    if (/^(wolf|direwolf)$/.test(o.real)) { let top = 0; for (let i = 0; i < n; i++) top = Math.max(top, p[i * 3 + 1]); // small round ears, a broad skull and a thick neck: a wolf, not a shepherd dog
      for (let i = 0; i < n; i++) { if (f[i] & 7) continue; const y = p[i * 3 + 1] / top, z = p[i * 3 + 2] / top; if (f[i] >> 3) continue; const bump = (v, a, b) => Math.max(0, 1 - Math.abs(v - a) / b); if (y > .865 && z > .36 && z < .53) { const e = (y - .865) / .135; p[i * 3 + 1] = (.865 + (y - .865) * .50) * top; p[i * 3 + 2] += (.43 - z) * .25 * e * top; p[i * 3] *= 1 + .12 * (1 - e); } const w = bump(z, .30, .24) * Math.min(1, Math.max(0, (y - .42) / .15)) * (y > .865 ? 0 : 1); p[i * 3] *= 1 + .30 * w; if (y < .72) p[i * 3 + 1] -= .035 * w * top; } }
    if (DYE[o.real] && nose) for (const side of [-1, 1]) { const own = [], root = [0, 0, 0]; let c0 = 0; for (let i = 0; i < n; i++) if (!(f[i] & 7) && nose[i * 3 + 1] < 5280 && nose[i * 3 + 2] > 6450 && nose[i * 3] * side > (nose[i * 3 + 2] > 7300 ? 0 : 720)) { own.push(i); if (nose[i * 3 + 2] < 6850) { c0++; for (let k = 0; k < 3; k++) root[k] += p[i * 3 + k]; } } if (c0) for (const i of own) { p[i * 3] = root[0] / c0 * .9; p[i * 3 + 1] = root[1] / c0 + 160; p[i * 3 + 2] = root[2] / c0 - 300; } } // the scan's own small tusks go: these two carry great ones
    for (let i = 0; i < n; i++) {
      if (o.young) infant(i); else if (W && o.evo.bare && !(f[i] & 7) && p[i * 3 + 1] > 10680) { p[i * 3] *= .1; p[i * 3 + 1] = 10240; p[i * 3 + 2] = 4800; } // no antlers
      let hue = null; if (W) { const a = p[i * 3] / 8000, b = p[i * 3 + 1] / 8000, c = p[i * 3 + 2] / 8000, l = f[i] & 7, v = W.move(a, b, c, l, f[i] >> 3); if (cs) q.setRGB(coatOwn[i * 3] / 255, coatOwn[i * 3 + 1] / 255, coatOwn[i * 3 + 2] / 255, THREE.SRGBColorSpace); else q.setRGB(.3, .2, .12); hue = W.paint(a, b, c, l, [q.r, q.g, q.b]); for (let k = 0; k < 3; k++) p[i * 3 + k] = v[k] * 8000; C.set(hue, i * 3); }
      if (o.real === 'fox' && c) { // the red fox: orange back, white throat, belly, cheeks and tail tip, black stockings and ear backs
        const x = Math.abs(p[i * 3] / 8000), y = p[i * 3 + 1] / 8000, z = p[i * 3 + 2] / 8000, l = f[i] & 7, tl = (f[i] >> 3) / 31, st = (a, b, v) => { const t = Math.max(0, Math.min(1, (v - a) / (b - a))); return t * t * (3 - 2 * t); }; q.setRGB(c[i * 3] / 255, c[i * 3 + 1] / 255, c[i * 3 + 2] / 255, THREE.SRGBColorSpace);
        const own = [q.r, q.g, q.b], lum = (q.r + q.g + q.b) / 3, wv = .02 * Math.sin(x * 60 + z * 37) + .015 * Math.sin(z * 83), white = tl ? st(.74, .86, tl + wv) : l ? 0 : Math.max(st(.60, .50, y + wv) * st(.60, .2, Math.abs(z) * .8), st(.42, .58, z) * st(.86, .74, y + wv), st(.80, .90, z) * st(1.09, 1.03, y + wv)), dark = l ? st(.34, .20, y + wv) : tl ? 0 : st(1.27, 1.33, y) * st(1.0, .9, z), d = Math.max(.78, Math.min(1.25, Math.sqrt(lum / .07)));
        if (lum > .012 || l) hue = own.map((v, k) => { let t = [.46, .150, .034][k] * (1.05 - .22 * st(.72, .95, y)); t += ([.74, .69, .61][k] - t) * white; t += ([.022, .018, .016][k] - t) * dark; return Math.min(30, t * d / Math.max(v, .012)); }); if (hue) C.set(hue, i * 3); }
      for (let k = 0; k < 3; k++) { P[i * 3 + k] = p[i * 3 + k] / 8000 * s; N[i * 3 + k] = m[i * 3 + k] / 127; } U[i * 2] = u[i * 2] / 65535; U[i * 2 + 1] = u[i * 2 + 1] / 65535;
      if (EARS[o.real]) { // mammoths had small ears: the cold north would freeze big ones
        const X = P[i * 3] / s, Y = P[i * 3 + 1] / s, Z = P[i * 3 + 2] / s, out = Math.abs(X) - (Y > .99 ? .13 : .19 + Math.max(0, .607 - Z) * .2), w = Z > .25 && Z < .66 && Y > .62 ? Math.min(1, Math.max(0, out / .035)) * (1 - EARS[o.real]) : 0;
        if (w > 0) { P[i * 3] += (Math.sign(X) * .19 - X) * w * s; P[i * 3 + 1] += (.90 - Y) * w * s; P[i * 3 + 2] += (.58 - Z) * w * s; } }
      if (tint) C.set(tint, i * 3); const leg = f[i] & 7, tail = (f[i] >> 3) / 31, y = P[i * 3 + 1] / s, z = P[i * 3 + 2] / s;
      let part = tail; if (nose && !leg && !tail) { const X = nose[i * 3] / 8000, Y = nose[i * 3 + 1] / 8000, Z = nose[i * 3 + 2] / 8000, t = trunkAt(X, Y, Z), e = Math.abs(X) > .19 && Y > .6 && Z > .25 && Z < .66 ? Math.min(1, (Math.abs(X) - .19) / .2) : 0; part = t > .02 ? -t : e ? -2 - e : 0; } S.set([.9, -1, part, K.FUR], i * 4); M.set([P[i * 3], P[i * 3 + 1], P[i * 3 + 2], leg ? G : 0], i * 4); A[i * 2] = leg ? (leg % 2 ? 0 : .5) + (leg < 3 ? .25 : 0) : part < 0 && part > -1.5 ? s : 0;
      if (coat) { q.setRGB(c[i * 3] / 255, c[i * 3 + 1] / 255, c[i * 3 + 2] / 255, THREE.SRGBColorSpace); const y0 = DYE[o.real]; if (y0) { q.r *= y0[0]; q.g *= y0[1]; q.b *= y0[2]; C.set(y0, i * 3); } coat.set(hue ? [q.r * hue[0], q.g * hue[1], q.b * hue[2]] : [q.r, q.g, q.b], i * 3); }
      if (DARK[o.real] && DARK[o.real](P[i * 3] / s, y, z, leg, J)) { C[i * 3] = .05; C[i * 3 + 1] = C[i * 3 + 2] = .045; if (coat) coat.set([.014, .012, .011], i * 3); }
      P[i * 3 + 1] -= sink; if (o.maned && !leg) { const d = Math.hypot(y - J[1][0] + .10, (z - J[1][1] + .10) * 1.05), w = z > J[1][1] + .07 && y > J[2][0] - .16 || d > .46 || z < J[0][1] - .22 ? 0 : Math.min(1, (.46 - d) * 9); if (w > 0) { const v = [.30, .17, .10]; for (let k = 0; k < 3; k++) C[i * 3 + k] = 1 + (v[k] - 1) * w; if (w > .35 && coat) coat.set([.085, .040, .018], i * 3); } }
    }
    const g = new THREE.BufferGeometry(), set = (k, a, e) => g.setAttribute(k, new THREE.BufferAttribute(a, e)); set('position', P, 3); set('normal', N, 3); set('uv', U, 2); set('color', C, 3); set('aSurf', S, 4); set('aMisc', M, 4); set('aFuv', A, 2); g.setIndex(new THREE.BufferAttribute(bytes(E.i, Uint16Array), 1));
    for (const h of !o.young && IVORY[o.real] || []) { horns(g, h, s, g.userData.coat ? g.userData.coat.array : coat); } g.userData.bushy = /^(wolf|direwolf)$/.test(o.real) ? 1.45 : /^(fox|arctic)$/.test(o.real) ? 1.05 : 0; g.userData.woolly = !!(o.evo && o.evo.wool) || /^(mammoth|mastodon|woolly|sloth)$/.test(o.real);
    bend(g, { p: J[0].map(v => v * s), j: J[1].map(v => v * s), m: J[2].map(v => v * s), r: D.r * s, graze: o.real === 'giraffe' ? .35 : D.z === 1 ? true : D.z || false }); g.userData.mat = coatOf(o.real); g.userData.coat = g.userData.coat || coat && new THREE.BufferAttribute(coat, 3); return g;
  }
  function horns(g, [r, flat, tint, ...line], s, coat) {
    const n0 = g.attributes.position.count, add = { position: [], normal: [], uv: [], color: [], aSurf: [], aMisc: [], aFuv: [] }, ix = [...g.index.array]; let n = n0;
    for (const side of [-1, 1]) { const t = new THREE.TubeGeometry(new THREE.CatmullRomCurve3(line.map(([x, y, z]) => new THREE.Vector3(x * side, y, z))), 14, r, 7), p = t.attributes.position, N = t.attributes.normal, mid = new THREE.Vector3();
      for (let i = 0; i < p.count; i++) { const ring = i / 8 | 0, k = 1 - .88 * Math.pow(ring / 14, 1.4); mid.set(p.getX(i) - N.getX(i) * r, p.getY(i) - N.getY(i) * r, p.getZ(i) - N.getZ(i) * r); const q = [mid.x + N.getX(i) * r * k, mid.y + N.getY(i) * r * k, mid.z + N.getZ(i) * r * k * flat].map(v => v * s); add.position.push(...q); add.normal.push(N.getX(i), N.getY(i), N.getZ(i)); add.uv.push(.006, .994); add.color.push(...tint); add.aSurf.push(.9, 0, 0, K.SLICK); add.aMisc.push(...q, 0); add.aFuv.push(0, 0); }
      for (const i of t.index.array) ix.push(i + n); n += p.count; }
    for (const k in add) { const a = g.attributes[k], v = new Float32Array(n * a.itemSize); v.set(a.array); v.set(add[k], n0 * a.itemSize); g.setAttribute(k, new THREE.BufferAttribute(v, a.itemSize)); }
    g.setIndex(ix); if (coat) { const v = new Float32Array(n * 3).fill(.6); v.set(coat); g.userData.coat = new THREE.BufferAttribute(v, 3); }
  }
  function bend(g, n) {
    const M = g.attributes.aMisc, N = new Float32Array(M.count * 4), J = new Float32Array(M.count * 4);
    if (n) {
      const ly = n.j[0] - n.p[0], lz = n.j[1] - n.p[1], ll = ly * ly + lz * lz; const nl = Math.sqrt(ll), my = n.m[0] - n.j[0], mz = n.m[1] - n.j[1], sn = Math.hypot(my, mz), droop = Math.atan2(-my, mz), want = n.graze ? 1.2 : .95, floor = n.p[0] * (n.graze ? .05 : .16);
      let b = .6, long = 1; for (; b < 1.3; b += .05) { long = (n.p[0] - floor - sn * Math.sin(want)) / (nl * Math.sin(b)); if (long < 1.35) break; } long = Math.max(1, Math.min(1.6, long)); // the neck reaches ahead and down, a little stretched, until the mouth is at the grass
      let deep = Math.atan2(ly, lz) + b, turnBack = deep - (want - droop); if (n.graze === .35) { deep = .30; turnBack = .12; long = 1; } // elephants and giraffes only bow: the trunk and the tongue do the rest if (!n.graze) deep = -deep;
      for (let i = 0; i < M.count; i++) {
        const y = M.getY(i), z = M.getZ(i), leg = M.getW(i) > .001, t = ((y - n.p[0]) * ly + (z - n.p[1]) * lz) / ll, fwd = Math.max(0, Math.min(1, (z - n.p[1] + n.r) / (n.r * 1.6))), u = Math.max(0, Math.min(1, (t + .05) / .95)), w = leg ? 0 : u * u * (3 - 2 * u) * fwd, h = w > .8 ? Math.max(0, Math.min(1, (t - .85) / .35)) : 0;
        N[i * 4] = n.p[0]; N[i * 4 + 1] = n.p[1]; N[i * 4 + 2] = h > 0 ? 1 + h : w; N[i * 4 + 3] = deep; J.set([n.j[0], n.j[1], turnBack, long], i * 4);
      }
    }
    g.setAttribute('aNeck', new THREE.BufferAttribute(N, 4)); g.setAttribute('aHead', new THREE.BufferAttribute(J, 4)); return g;
  }
  function beastGeometry(o, div, far, withTail) {
    if (o.real) return realBody(o, div, far);
    const b = new ActorBatch(), extent = (list) => {
      const lo = [1e9, 1e9, 1e9], hi = [-1e9, -1e9, -1e9]; list.forEach(p => { const r = reach(p) * .8; [p.x, p.y, p.z].forEach((v, i) => { lo[i] = Math.min(lo[i], v - r); hi[i] = Math.max(hi[i], v + r); }); });
      return list.length ? Math.max(...hi.map((v, i) => v - lo[i])) : .2;
    };
    // body, head and every leg get a grid of their own, fine enough for their own thickness: slim legs stay slim and apart
    const trunk = o.body.filter(p => !p.leg), L = extent([...o.body, ...o.head]), h = extent(trunk.length ? trunk : o.body) / div, kr = Math.max(h * .5, o.k), legs = {};
    if (trunk.length) o.body.forEach(p => { if (p.leg) { const id = (p.x > 0 ? 1 : 0) + (p.z > 0 ? 2 : 0); (legs[id] = legs[id] || []).push(p); } });
    const thin = (p) => p.t === 0 ? Math.min(p.a, p.b, p.c) : Math.min(p.r0, p.r1);
    const thick = (p, h0) => { // nothing may be thinner than the grid can show
      const r = h0 * .8, q = { ...p }; if (q.t === 0) { q.a = Math.max(q.a, r); q.b = Math.max(q.b, r); q.c = Math.max(q.c, r); } else { const f = Math.max(1, r / (Math.max(q.r0, q.r1) * Math.min(q.sx, q.sz))); q.r0 = Math.max(q.r0 * Math.min(f, 2), r); q.r1 = Math.max(q.r1, r * .8); } return q;
    };
    const phase = (x, z) => o.biped ? (x > 0 ? 0 : .5) : (x > 0 ? 0 : .5) + (z > 0 ? .25 : 0), skin = (src, h0, shift) => {
      if (!src.length) return []; const parts = src.map(p => thick(p, h0)), r = melt(parts, h0, Math.max(h0 * .5, Math.min(o.k, kr)));
      b.raw(r, K[o.coat], .9, (i, x, y, z, nx, ny) => {
        const q = i * 4, part = parts[r.top[i]], w = o.belly && !part.leg ? Math.max(0, Math.min(1, (-ny - .20) * 1.7)) * o.belly[0] : 0, sh = .84 + .16 * Math.max(0, ny), B = o.belly ? o.belly[1] : null, pt = o.paint && o.paint(x, y, z);
        const c = [0, 1, 2].map(j => { const v = pt ? [pt.r, pt.g, pt.b][j] : r.mix[q + j]; return (w ? v + ([B.r, B.g, B.b][j] - v) * w : v) * sh; });
        return [c[0], c[1], c[2], r.mix[q + 3] * (1 - w), part.leg ? o.gait : 0, phase(x, z)];
      });
      if (shift) for (let i = b.p.length - r.pos.length; i < b.p.length; i += 3) { b.p[i] += shift[0]; b.p[i + 1] += shift[1]; b.p[i + 2] += shift[2]; }
      return parts;
    };
    let face;
    skin(trunk.length ? [...trunk, ...o.body.filter(p => p.leg && p.t === 1 && thin(p) > h * .9)] : o.body, h); // thighs also belong to the body, so they flow into it
    Object.values(legs).forEach(l => skin(l, Math.max(extent(l) / (far ? 12 : div > 30 ? 40 : 24), Math.min(h, Math.min(...l.map(thin)) * (far ? 1.6 : div > 30 ? 1.1 : 1.4)))));
    face = skin(o.head, Math.min(h, extent(o.head) / (far ? Math.min(div, 11) : div)));
    if (o.snapAll) face = face.concat(o.body);
    const field = (x, y, z) => { let s = 0; for (const p of face) s += Math.exp(Math.min(50, -dist(p, x, y, z) / o.k)); return s; };
    const put = (c, at) => {
      if (far && (c.fine || Math.max(...c.scale) < L * .02 && c.geo.type === 'SphereGeometry')) return;
      const s = c.scale, p = c.pos.slice();
      if (c.snap) { // walk outwards from inside the head until the skin is reached
        const d = new THREE.Vector3(...c.snap.dir).normalize(), f = c.snap.from, st = L * .002; let t = 0; while (t < L * .5 && field(f[0] + d.x * t, f[1] + d.y * t, f[2] + d.z * t) > 1) t += st;
        t -= c.snap.sink * s[1]; p[0] = f[0] + d.x * t; p[1] = f[1] + d.y * t; p[2] = f[2] + d.z * t;
      }
      if (c.push) c.push.forEach((v, i) => { p[i] += v; }); if (at) at.forEach((v, i) => { p[i] += v; });
      const m = new THREE.Matrix4().compose(new THREE.Vector3(...p), _q.setFromEuler(_e.set(...(c.rot || [0, 0, 0]))), new THREE.Vector3(...s)), A = c.color, T = c.tip;
      b.crisp(c.geo, m, K[c.kind] || K.HIDE, .4, (i, x, y, z) => { const w = T ? Math.max(0, Math.min(1, (Math.abs(x) - c.edge) / (c.edge * .35))) : 0; return [A.r + (T ? (T.r - A.r) * w : 0), A.g + (T ? (T.g - A.g) * w : 0), A.b + (T ? (T.b - A.b) * w : 0), 0, c.leg ? o.gait : c.wing ? o.wing : 0, phase(x, z)]; });
    };
    o.crisp.forEach(c => put(c));
    if (withTail && o.tail) { const T = o.tail; if (T.parts.length) skin(T.parts, Math.max(L / 60, h * .4), T.at); (T.crisp || []).forEach(c => put(c, T.at)); }
    const g = b.geometry(), M = g.attributes.aMisc, W = g.attributes.position; if (!far && !o.biped) muscles(g, o); { const s = g.attributes.aSurf, hip = Math.max(.001, ...o.body.filter(p => p.leg).map(p => p.y)); for (let i = 0; i < M.count; i++) if (M.getW(i) > .001 && s.getW(i) < 23) s.setY(i, Math.max(0, Math.min(1, (hip * .95 - W.getY(i)) / (hip * .25)))); } /* on the legs the hair runs downwards */ if (withTail) for (let i = 0; i < M.count; i++) M.setXYZ(i, W.getX(i), W.getY(i), W.getZ(i)); // the tail belongs to the same body
    const N = new Float32Array(M.count * 4), J = new Float32Array(M.count * 4), n = o.neck;
    if (n) { // how far every point is along the neck, and how deep this animal has to bend to reach the grass
      const ly = n.j[0] - n.p[0], lz = n.j[1] - n.p[1], ll = ly * ly + lz * lz; const nl = Math.sqrt(ll), my = n.m[0] - n.j[0], mz = n.m[1] - n.j[1], sn = Math.hypot(my, mz), droop = Math.atan2(-my, mz), want = n.graze ? 1.2 : .95, floor = n.p[0] * (n.graze ? .05 : .16);
      let b = .6, long = 1; for (; b < 1.3; b += .05) { long = (n.p[0] - floor - sn * Math.sin(want)) / (nl * Math.sin(b)); if (long < 1.35) break; } long = Math.max(1, Math.min(1.6, long)); // the neck reaches ahead and down, a little stretched, until the mouth is at the grass
      let deep = Math.atan2(ly, lz) + b, turnBack = deep - (want - droop); if (n.graze === .35) { deep = .30; turnBack = .12; long = 1; } // elephants and giraffes only bow: the trunk and the tongue do the rest if (!n.graze) deep = -deep;
      for (let i = 0; i < M.count; i++) {
        const y = M.getY(i), z = M.getZ(i), leg = M.getW(i) > .001, t = ((y - n.p[0]) * ly + (z - n.p[1]) * lz) / ll, fwd = Math.max(0, Math.min(1, (z - n.p[1] + n.r) / (n.r * 1.6))), u = Math.max(0, Math.min(1, (t + .05) / .95)), w = leg ? 0 : u * u * (3 - 2 * u) * fwd, h = w > .8 ? Math.max(0, Math.min(1, (t - .85) / .35)) : 0;
        N[i * 4] = n.p[0]; N[i * 4 + 1] = n.p[1]; N[i * 4 + 2] = h > 0 ? 1 + h : w; N[i * 4 + 3] = deep; J.set([n.j[0], n.j[1], turnBack, long], i * 4);
      }
    }
    g.setAttribute('aNeck', new THREE.BufferAttribute(N, 4)); g.setAttribute('aHead', new THREE.BufferAttribute(J, 4)); return g;
  }
  function tailGeometry(o) { return beastGeometry({ ...o, neck: null, body: o.tail.parts, head: [], crisp: o.tail.crisp || [], belly: null, paint: null, k: o.k * .6 }, 26, false, false); }
  const animalShade = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking }); // the shadow walks and grazes with the animal
  animalShade.onBeforeCompile = (s) => { s.uniforms.vyHor = U.vyHor; s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec4 aSurf; attribute vec4 aMisc; attribute vec2 aFuv; uniform vec4 vyHor;' + ANIMAL_PARS).replace('#include <begin_vertex>', '#include <begin_vertex>' + ANIMAL_MOVE); };
  const animalCache = new Map(), MAKERS = { ball, limb };
  const seaShape = {};
  function dressAnimal(a) {
    if (a.dressed || !window.VyomaAnimals) return; a.dressed = true;
    const g = a.mesh, def = g.userData.def; if (!def) return;
    const sea = { Whale: 'bluewhale', Shark: 'greatwhite', Dolphin: 'dolphin' }[def.kind], skin = sea && window.VyomaDeep && window.VyomaUnder.skin(); // seen from above, the same bodies as under water
    if (skin) { const m = new THREE.Mesh(seaShape[sea] = seaShape[sea] || window.VyomaDeep.shape(sea), skin); m.scale.setScalar(def.w); m.castShadow = false; m.receiveShadow = true; m.raycast = () => {}; g.add(m); return; }
    const key = def.kind + def.col + '/' + def.w + (def.young ? 'y' : ''); let e = animalCache.get(key);
    if (!e) {
      const o = window.VyomaAnimals(def, MAKERS); if (!o) return;
      const make = (div, far) => beastGeometry(o, div, far, false);
      e = [null, make(TINY ? 11 : LITE ? 13 : PHONE ? 15 : 18, false), make(TINY ? 9 : PHONE || LITE ? 12 : 13, true)]; e.detail = () => e[0] || (e[0] = make(LITE ? 14 : PHONE ? 24 : 38, false)); // close-up body is built on first approach
      e.kind = def.kind; e.h = def.h; e.tail = o.tail ? { geo: tailGeometry(o), at: o.tail.at } : null; animalCache.set(key, e);
    }
    const tail = a.tail;
    const lod = e.map((geo, i) => { const m = new THREE.Mesh(geo || e[1], e[1].userData.mat || matActor); m.receiveShadow = true; m.customDepthMaterial = animalShade; m.visible = i === 1; g.add(m); return m; });
    if (e.tail) { const t = tail || new THREE.Mesh(); t.geometry = e.tail.geo; t.material = matActor; t.position.set(...e.tail.at); t.rotation.set(0, 0, 0); t.scale.set(1, 1, 1); t.receiveShadow = true; if (!tail) { g.add(t); if (!a.isBird) a.tail = t; } }
    else if (tail) { g.remove(tail); a.tail = null; }
    g.userData.closeUp = e.detail; animals.push({ g, lod, e });
  }

  // Outer herds: every animal is still placed by the simulation through the torso's instance matrix; the loose
  // spheres and tubes around it are fused into one furred body, drawn in that same frame.
  function dressHerds() {
    if (window.VyomaAnimals) _outerHerds.forEach((h) => {
      const O = new THREE.Matrix4(), P = new THREE.Vector3(), Q = new THREE.Quaternion(), S = new THREE.Vector3(), M = new THREE.Matrix4();
      h.bInst.getMatrixAt(0, O); O.decompose(P, Q, S); if (!(S.x > 0)) return;
      const m0 = h.members[0], legH = h.sp.h * .52, F = new THREE.Matrix4().makeRotationY(m0.yaw ?? Math.atan2(m0.vx, m0.vz)).setPosition(P.x, P.y - legH, P.z), Fi = F.clone().invert(), plan = window.VyomaAnimals({ kind: h.sp.name, col: h.sp.col, w: h.sp.w, h: h.sp.h, d: h.sp.d }, MAKERS);
      const into = O.clone().invert().multiply(F), qn = Q.clone().invert().multiply(new THREE.Quaternion().setFromRotationMatrix(F));
      h.vy = (PHONE ? [14, 8] : [LITE ? 22 : 28, 9]).map((div) => {
        const geo = beastGeometry(plan, div, div < 20, true), P0 = geo.attributes.position, N0 = geo.attributes.normal;
        for (let i = 0; i < P0.count; i++) { // animal frame -> torso instance frame
          _v.fromBufferAttribute(P0, i).applyMatrix4(into); P0.setXYZ(i, _v.x, _v.y, _v.z);
          _n.fromBufferAttribute(N0, i).applyQuaternion(qn).multiply(S).normalize(); N0.setXYZ(i, _n.x, _n.y, _n.z); geo.attributes.aFuv.setY(i, h.sp.d * .92);
        }
        return geo;
      });
      h.bInst.geometry = h.vy[1]; h.bInst.material = h.vy[1].userData.mat || matActor; h.bInst.customDepthMaterial = animalShade; h.bInst.receiveShadow = true;
    });
  }

  function dressVehicle(g) {
    if (g.userData.kind && g.userData.kind !== 'car' || g.userData.dressed) return; g.userData.dressed = true;
    const body = g.children.find(c => c.isMesh && c.material.metalness > 0.6);
    const b = new Batch(), I = new THREE.Matrix4(), add = (geo, d, x = 0, y = 0, z = 0, rx = 0) => b.add(geo, I.makeRotationX(rx).setPosition(x, y, z), d);
    const d = (hex, rough, metal = 0, kind = K.SKIN, emi = 0) => ({ kind, color: new THREE.Color(hex), rough, metal, emi });
    const col = natural(body ? body.material.color : new THREE.Color(0x335577), 0.75, 0.12, 0.42), paint = { kind: K.SKIN, color: col, rough: 0.22, metal: 0.55 };
    const s = new THREE.Shape(); // side profile, nose towards +x before rotation
    s.moveTo(-.70, .12); s.lineTo(-.72, .30); s.quadraticCurveTo(-.70, .37, -.60, .375); s.lineTo(-.36, .37); s.lineTo(-.34, .24); s.lineTo(.20, .24); s.lineTo(.22, .355);
    s.quadraticCurveTo(.50, .345, .66, .285); s.quadraticCurveTo(.73, .25, .72, .13); s.lineTo(.56, .11); s.absarc(.43, .11, .155, 0, Math.PI, false); s.lineTo(-.27, .11); s.absarc(-.43, .11, .155, 0, Math.PI, false); s.lineTo(-.70, .12);
    const ext = new THREE.ExtrudeGeometry(s, { depth: .60, bevelEnabled: true, bevelThickness: .05, bevelSize: .03, bevelSegments: 3, curveSegments: 10 }); ext.translate(0, 0, -.30); ext.rotateY(-Math.PI / 2); ext.scale(1, 1, .92);
    add(ext, paint);
    const box = (x, y, z) => new THREE.BoxGeometry(x, y, z);
    add(box(.60, .02, 1.28), d(0x0a0b0c, .9), 0, .09, 0); add(box(.22, .24, .07), d(0x2a1d16, .7), -.15, .37, -.20, -.15); add(box(.22, .24, .07), d(0x2a1d16, .7), .15, .37, -.20, -.15);
    add(box(.50, .03, .02), d(0xb8bcc0, .2, .9), 0, .17, .742); add(box(.36, .07, .02), d(0x08090a, .5), 0, .20, .738);
    for (const x of [-.25, .25]) { add(box(.15, .05, .04), d(0xfff2d0, .2, 0, K.SKIN, 2.2), x, .25, .715); add(box(.15, .04, .03), d(0xd01810, .3, 0, K.SKIN, .9), x, .30, -.755); }
    const tyre = new THREE.CylinderGeometry(.128, .128, .10, 20).rotateZ(Math.PI / 2), rim = new THREE.CylinderGeometry(.078, .078, .108, 10).rotateZ(Math.PI / 2);
    for (const x of [-.315, .315]) for (const z of [-.43, .43]) { add(tyre, d(0x0c0c0d, .92), x, .128, z); add(rim, d(0xa9adb2, .25, .9), x, .128, z); }
    const glass = new THREE.Mesh(box(.60, .20, .015), new THREE.MeshStandardMaterial({ color: 0x20303a, roughness: .04, metalness: .3, transparent: true, opacity: .42 })); glass.position.set(0, .45, .24); glass.rotation.x = -.6;
    while (g.children.length) g.remove(g.children[0]);
    const m = new THREE.Mesh(b.geometry(), matActor); m.castShadow = m.receiveShadow = true; g.add(m, glass);
  }

  // Structures that the agents build while the city runs get the same treatment as they appear.
  function dressNew() {
    const vehicles = new Map(); organisms.forEach(o => { if (o.vehicleMesh) vehicles.set(o.vehicleMesh, o); for (const k in o.vehicles || {}) vehicles.set(o.vehicles[k], o); });
    const persons = new Set(organisms.map(o => o.worldMesh)), beasts = new Set(cityAnimals.map(a => a.mesh));
    if (animals.length) cityAnimals.forEach(a => { if (!a.dressed) dressAnimal(a); }); // newly arrived animals
    for (const g of localLifeGroup.children.slice()) {
      if (seen.has(g)) continue;
      seen.add(g);
      if (vehicles.has(g)) dressVehicle(g);
      else if (persons.has(g)) dressPerson(g);
      else if (g.isGroup && !beasts.has(g)) {
        const b = new Batch(), dead = []; g.updateMatrix();
        collect(g, new THREE.Matrix4(), new Set(), (mesh, mat, parent) => { const d = describe(mesh, sizeOf(mesh.geometry, mat).clone(), (g.position.x * 0.37 + 9) % 1, true); if (d) { b.add(mesh.geometry, mat, d); dead.push([parent, mesh]); } });
        dead.forEach(([p, m]) => p.remove(m));
        if (!b.empty) { const m = new THREE.Mesh(b.geometry(), matCity); m.receiveShadow = true; m.castShadow = !g.userData.inner; g.add(m); }
        if (g.userData.inner) continue; // furniture inside a room that is already on the maps
        const room = g.userData.room; // a citizens' building you can walk into: light it like the other rooms
        rect(maskData, 0, g.position.x, g.position.z, room ? room + .5 : 2, room ? room + .5 : 2, 255); U.vyMask.value.needsUpdate = true;
        if (room) { rect(lampData, 3, g.position.x, g.position.z, room, room, 255); U.vyLamp.value.needsUpdate = true; }
      }
    }
  }

  function dressWorld() {
    surfTerrain.material = terrainMaterial(); surfTerrain.receiveShadow = true;
    surfWater.material = waterMaterial(); window.VyomaSea.build(U, GLSL_UNIFORMS, waterMaterial); window.VyomaUnder.build(U, GLSL_UNIFORMS, GLSL_SKY); window.VyomaSea.spring = (g, x, y, z, s) => window.VyomaSea.jet(U, GLSL_UNIFORMS, g, x, y, z, s);
    marineParticles.visible = false; // sits under opaque ground, never on screen
    if (window._gCloudInst) window._gCloudInst.visible = false; // replaced by the cloud layer in the sky
    const soft = radialTexture();
    mountainSnowPoints.material.map = soft; mountainSnowPoints.material.size = .34; mountainSnowPoints.material.needsUpdate = true;
    globalRainPoints.material.map = streakTexture(); globalRainPoints.material.size = 1.15; globalRainPoints.material.opacity = .78; globalRainPoints.material.color.set(0xa9bccb); globalRainPoints.material.needsUpdate = true;
    dressHerds();
    const gone = [], mtn = [], trees = ['oak', null, 'maple', 'birch', null]; // the order in which the forest was planted
    localWorldGroup.children.forEach((o) => {
      if (o.isGroup && o.children.length === 2 && o.children.every(c => c.geometry && c.geometry.type === 'ConeGeometry' && c.geometry.parameters.radialSegments === 7)) { mtn.push(o); gone.push(o); }
      else if (o.isMesh && o.geometry.type === 'DodecahedronGeometry') { const R = (o.geometry.parameters.radius || .5) * 1.9; o.geometry = stoneGeometry(0x8a857b, R); o.material = matCity; o.receiveShadow = true; }
      else if (o.isInstancedMesh) {
        const P = o.geometry.parameters || {}, lm = window._pixLeafMats, t = o.geometry.type;
        if (o.material === lm.oak || o.material === lm.maple || o.material === lm.birch) {
          if (P.radius > 0.95) { const r = P.radius, nm = o.material === lm.oak ? 'oak' : o.material === lm.maple ? 'maple' : 'birch'; o.geometry = FLORA.crown(nm, PHONE ? .14 : .2, nm === 'oak' ? 2.35 : 2.25, false); o.material = matLeaf[nm]; nearer(o, FLORA.crown(nm, PHONE ? .55 : 1, nm === 'oak' ? 2.35 : 2.25, !PHONE)); forest.push(o); } else gone.push(o);
        } else if (o.material === lm.pine) { if (P.radius > 1) { o.geometry = pineCrown(P.radius, P.height * 1.36); o.material = matPine; forest.push(o); } else gone.push(o); }
        else if (o.material === lm.palm) { if (t === 'ConeGeometry') { o.geometry = palmCrown(P.radius); o.material = matFrond; forest.push(o); } else gone.push(o); }
        else if (t === 'ConeGeometry' && P.radialSegments === 5) { // plains tufts
          const p = [], n = [], uv = [], c = [], ix = [];
          for (let b = 0; b < 16; b++) { const a = rnd() * 6.28, r = rnd() * .2, h = .3 + rnd() * .4, dx = Math.cos(a), dz = Math.sin(a), k = p.length / 3; p.push(dx * r - dz * .014, -.24, dz * r + dx * .014, dx * r + dz * .014, -.24, dz * r - dx * .014, dx * (r + h * .4), h - .24, dz * (r + h * .4)); for (let q = 0; q < 3; q++) { n.push(dx * .4, .9, dz * .4); uv.push(0, 0); } c.push(.4, .4, .4, .4, .4, .4, 1, 1, 1); ix.push(k, k + 1, k + 2); }
          o.geometry = leafGeometry(p, n, uv, c, ix); o.material = new THREE.MeshStandardMaterial({ color: 0x8d8a45, vertexColors: true, roughness: .9, side: THREE.DoubleSide }); o.receiveShadow = true;
        } else if (t === 'DodecahedronGeometry') { o.geometry = stoneGeometry(0x8f897e, 1.05); o.material = matCity; o.receiveShadow = true; }
        else if (t === 'CylinderGeometry' && (o.material === window._pixBarkMat || o.material === window._pixBirchMat)) { const nm = trees.shift(); const hex = nm === 'birch' ? 0xcfcac0 : 0x6b5238; o.geometry = nm ? stemGeometry(nm, .085, 5, .95, hex) : trees.length ? trunkGeometry(hex) : palmStem(); if (nm) nearer(o, stemGeometry(nm, PHONE ? .045 : .024, PHONE ? 6 : 9, .95, hex)); o.material = matCity; o.receiveShadow = true; forest.push(o); }
      }
    });
    if (mtn.length) buildMountains(mtn);
    gone.forEach(o => localWorldGroup.remove(o));
    skySun.visible = false; localWorldGroup.remove(skySun, skyMoon); // sun and moon are drawn by the sky, lined up with the light
    skyMesh = new THREE.Mesh(fsTri, skyMat); skyMesh.frustumCulled = false; skyMesh.renderOrder = 500; localWorldGroup.add(skyMesh);
    skyScene = new THREE.Scene(); const sm = new THREE.Mesh(fsTri, skyMat.clone()); Object.assign(sm.material.uniforms, U); sm.material.uniforms.uEnvPass = { value: 1 }; sm.frustumCulled = false; skyScene.add(sm);
    pmrem = new THREE.PMREMGenerator(renderer);
  }
  function stemGeometry(name, fine, sides, down, hex) { const b = new Batch(); b.add(FLORA.wood(name, fine, sides, down), new THREE.Matrix4(), { kind: K.BARK, color: new THREE.Color(hex), rough: .95, metal: 0, seed: 0 }); return b.geometry(); }
  function stoneGeometry(hex, size) { const b = new Batch(); b.add(FLORA.rock(), new THREE.Matrix4().makeScale(size, size, size), { kind: K.ROCK, color: new THREE.Color(hex), rough: .95, metal: 0, seed: 0 }); return b.geometry(); }
  // A forest tree within reach of the eye is drawn in full, the same tree further off with a tenth of the leaves
  function palmStem() { // a bare trunk ringed by old leaf scars, a little thicker at the foot
    const b = new Batch(), d = { kind: K.BARK, color: new THREE.Color(0x85735c), rough: .95, metal: 0, seed: 0 }, pts = [], N = 15; for (let i = 0; i <= N * 2; i++) { const t = i / (N * 2); pts.push(new THREE.Vector2(.105 + .10 * Math.exp(-t * 7) - .03 * t + (i % 2 ? .012 : 0), -1 + t * 2.72)); }
    const g = new THREE.LatheGeometry(pts, 9), p = g.attributes.position; for (let i = 0; i < p.count; i++) { const t = (p.getY(i) + 1) / 2.72; p.setX(i, p.getX(i) + .16 * Math.sin(t * 2.6) * (1 - t)); } g.computeVertexNormals(); b.add(g, new THREE.Matrix4(), d); return b.geometry();
  }
  const woods = []; let woodsAt = null;
  function nearer(far, geo) { const o = new THREE.InstancedMesh(geo, far.material, 70); o.count = 0; o.frustumCulled = false; o.receiveShadow = o.castShadow = true; o.name = 'vyNear'; woods.push({ far, near: o, all: far.instanceMatrix.array.slice(0, far.count * 16), n: far.count }); localWorldGroup.add(o); seen.add(o); }
  window.VyomaLeaves = (all) => { // every leafy tree: where it stands, how low and high its leaves hang, how wide they spread
    const l = [], m = new THREE.Matrix4(); for (const o of forest) { if (!o.isInstancedMesh || !all && (o.material === matPine || o.material === matFrond)) continue; const w = woods.find((q) => q.far === o), A = w ? w.all : o.instanceMatrix.array, n = w ? w.n : o.count; o.geometry.computeBoundingBox(); const b = o.geometry.boundingBox; for (let i = 0; i < n; i++) { m.fromArray(A, i * 16); const e = m.elements, s = Math.hypot(e[4], e[5], e[6]); l.push({ pine: o.material === matPine, x: e[12], z: e[14], lo: e[13] + b.min.y * s, hi: e[13] + b.max.y * s, r: Math.min(b.max.x, -b.min.x) * Math.hypot(e[0], e[1], e[2]) }); } } return l;
  };
  function sortWoods(x, z) {
    if (woodsAt && Math.hypot(x - woodsAt[0], z - woodsAt[1]) < 4) return; woodsAt = [x, z]; const R = PHONE ? 26 : 42;
    for (const w of woods) { let a = 0, b = 0; w.near.material = w.far.material; for (let i = 0; i < w.n; i++) { const e = i * 16, close = a < 70 && Math.hypot(w.all[e + 12] - x, w.all[e + 14] - z) < R, t = close ? w.near : w.far, k = (close ? a++ : b++) * 16; for (let j = 0; j < 16; j++) t.instanceMatrix.array[k + j] = w.all[e + j]; } w.near.count = a; w.far.count = b; w.near.instanceMatrix.needsUpdate = w.far.instanceMatrix.needsUpdate = true; }
  }
  function rockGeometry() {
    return FLORA.rock();
  }
  function trunkGeometry(hex) {
    const b = new Batch(), d = { kind: K.BARK, color: new THREE.Color(hex), rough: .95, metal: 0, seed: 0 };
    const limb = (r0, r1, A, B) => { const a = new THREE.Vector3(...A), e = new THREE.Vector3(...B), q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), e.clone().sub(a).normalize()); b.add(new THREE.CylinderGeometry(r1, r0, a.distanceTo(e), 7, 1, true), new THREE.Matrix4().compose(a.add(e).multiplyScalar(.5), q, new THREE.Vector3(1, 1, 1)), d); };
    limb(.30, .18, [0, -1.0, 0], [0, -.70, 0]); limb(.19, .12, [0, -.74, 0], [.03, .18, .01]); limb(.12, .05, [.03, .16, .01], [-.04, 1.2, -.03]); limb(.06, .015, [.02, .05, 0], [.55, 1.1, .2]); limb(.06, .015, [.02, .15, 0], [-.5, 1.15, .28]); limb(.05, .015, [0, .3, 0], [.1, 1.25, -.55]);
    return b.geometry();
  }
  // One unbroken range round the valley, drawn from the very ground people and animals walk on (VyomaRange), fine enough for its ridges
  function buildMountains() {
    const SEG = PHONE ? 420 : 1180, ROW = PHONE ? 28 : 78, R0 = 154, R1 = 228, p = [], c = [], ix = [], F = window.VyomaRange, on = [];
    for (let q = 0; q <= ROW; q++) for (let a = 0; a <= SEG; a++) { const r = R0 + (R1 - R0) * q / ROW, t = a % SEG / SEG * 6.2832, x = Math.cos(t) * r, z = -6 + Math.sin(t) * r, f = F(x, z); on.push(f > .02); p.push(x, groundY(x, z) - .12 * Math.max(0, 1 - f * 4), z); c.push(.13, .17, .25); }
    for (let q = 0; q < ROW; q++) for (let a = 0; a < SEG; a++) { const i = q * (SEG + 1) + a, j = i + SEG + 1; if (on[i] || on[i + 1] || on[j] || on[j + 1]) ix.push(i, i + 1, j, i + 1, j + 1, j); }
    const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); geo.setAttribute('color', new THREE.Float32BufferAttribute(c, 3)); geo.setIndex(ix); geo.computeVertexNormals();
    const m = new THREE.Mesh(geo, surfTerrain.material); m.name = 'vyMountains'; localWorldGroup.add(m);
    const P = surfGeo.attributes.position, I = Array.from(surfGeo.index.array), k = [], up = (i) => F(P.getX(i), P.getZ(i)) > .8; for (let i = 0; i < I.length; i += 3) if (!(up(I[i]) && up(I[i + 1]) && up(I[i + 2]))) k.push(I[i], I[i + 1], I[i + 2]); surfGeo.setIndex(k); // the coarse ground inside the range is not needed twice
  }

  // Orbit and deep-space views. The simulation still colours the globe (sea, land, ice, lava); those colours are
  // read through a warped lookup so coastlines look natural, with relief, cloud bands, sea glint and city lights.
  const planetData = new Uint8Array(96 * 97 * 4), planetTex = new THREE.DataTexture(planetData, 96, 97, THREE.RGBAFormat);
  planetTex.wrapS = THREE.RepeatWrapping; planetTex.magFilter = planetTex.minFilter = THREE.LinearFilter;
  let planetVersion = -1;
  const towns = Array.from({ length: 17 }, () => new THREE.Vector4(0, 0, 0, 0)); // where people live: Vyoma City and the cities its citizens founded (direction, reach of its lights)
  function syncPlanet() {
    const far = window._autoPlanetCities || []; towns.forEach((t, i) => { const c = i ? far[i - 1] : null, d = i ? c && c.dir : bestLandDir; if (d) t.set(d.x, d.y, d.z, i ? .10 : .19); else t.set(0, 0, 0, 0); });
    const c = planetGeo.attributes.color; if (c.version === planetVersion) return; planetVersion = c.version;
    for (let y = 0; y < 97; y++) for (let x = 0; x < 96; x++) { const i = y * 97 + x, k = (y * 96 + x) * 4; planetData[k] = Math.sqrt(c.getX(i)) * 255; planetData[k + 1] = Math.sqrt(c.getY(i)) * 255; planetData[k + 2] = Math.sqrt(c.getZ(i)) * 255; planetData[k + 3] = 255; }
    planetTex.needsUpdate = true;
  }
  function dressSpace() {
    const GL = `
      varying vec3 vP0; varying vec2 vP1; uniform sampler2D tPlanet; uniform vec4 vyTowns[17];
      #ifndef USE_FOG
        uniform sampler2D vyNoise; uniform vec4 vyHor;
      #endif
      float pSea, pHgt, pGrn, pCld; vec3 pD;
      vec4 tri(vec3 d, float s) { vec3 b = pD * pD; return texture2D(vyNoise, d.yz * s) * b.x + texture2D(vyNoise, d.zx * s + 0.31) * b.y + texture2D(vyNoise, d.xy * s + 0.67) * b.z; }`;
    planetMat.vertexColors = false;
    planetMat.onBeforeCompile = (s) => {
      s.uniforms.tPlanet = { value: planetTex }; s.uniforms.vyTowns = { value: towns };
      s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\n varying vec3 vP0; varying vec2 vP1;').replace('#include <begin_vertex>', '#include <begin_vertex>\n vP0 = position; vP1 = uv;');
      s.fragmentShader = s.fragmentShader.replace('#include <fog_pars_fragment>', '#include <fog_pars_fragment>' + GL)
        .replace('#include <color_fragment>', `{
          pD = normalize(vP0); vec4 a = tri(pD, 0.42), b = tri(pD, 1.5), c = tri(pD, 5.2);
          vec2 w = (a.rg - 0.5) * 0.050 + (b.ba - 0.5) * 0.050 + (c.rg - 0.5) * 0.018; w.x /= max(0.25, sqrt(1.0 - pD.y * pD.y));
          vec3 q = texture2D(tPlanet, vec2(vP1.x + 0.5 / 96.0 + w.x, ((1.0 - vP1.y) * 96.0 + 0.5) / 97.0 + w.y)).rgb; q *= q;
          float pale = smoothstep(0.30, 0.45, q.r);
          pSea = smoothstep(1.25, 2.2, q.b / (q.r + 0.004)) * (1.0 - pale); pGrn = (1.0 - pSea) * smoothstep(1.2, 1.9, q.g / (q.r + 0.004)) * (1.0 - pale);
          vec3 veg = mix(vec3(0.028, 0.070, 0.018), vec3(0.15, 0.14, 0.055), smoothstep(0.42, 0.64, a.b * 0.6 + b.r * 0.4));
          veg = mix(veg, vec3(0.36, 0.26, 0.145), smoothstep(0.55, 0.68, a.a * 0.7 + b.g * 0.3));
          vec3 sea = mix(vec3(0.004, 0.018, 0.050), vec3(0.012, 0.095, 0.125), smoothstep(0.03, 0.10, q.g));
          q = mix(mix(q, veg, pGrn) * (0.66 + 0.68 * c.g), sea, pSea);
          pHgt = (b.r * 0.6 + c.g * 0.4) * (1.0 - pSea);
          float t = vyHor.w * 0.0011; pCld = smoothstep(0.50, 0.70, tri(pD + vec3(t, 0.0, -t), 0.75).g * 0.58 + tri(pD + vec3(b.r * 0.10), 2.3).r * 0.42);
          diffuseColor.rgb = mix(q, vec3(0.78), pCld * 0.82); }`)
        .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = mix(0.95, 0.30, pSea * (1.0 - pCld));')
        .replace('#include <normal_fragment_maps>', `{ vec3 dx = dFdx(-vViewPosition), dy = dFdy(-vViewPosition), r1 = cross(dy, normal), r2 = cross(normal, dx); float dt = dot(dx, r1), hh = pHgt * 0.045 + pCld * 0.03;
          #if NUM_DIR_LIGHTS > 0
            float day = smoothstep(0.0, 0.30, dot(normal, directionalLights[0].direction)); dt = dt == 0.0 ? 1e-6 : dt; r1 *= day; r2 *= day; // no glints on the dark side
          #endif
          normal = normalize(abs(dt) * normal - sign(dt) * (dFdx(hh) * r1 + dFdy(hh) * r2)); }`)
        .replace('#include <emissivemap_fragment>', `#if NUM_DIR_LIGHTS > 0
          float lit = 0.0; for (int i = 0; i < 17; i++) if (vyTowns[i].w > 0.0) lit = max(lit, 1.0 - smoothstep(0.35, 1.0, distance(pD, vyTowns[i].xyz) / vyTowns[i].w)); // the rest of the planet is wild and dark
          totalEmissiveRadiance += vec3(1.0, 0.64, 0.28) * 3.2 * pow(clamp(tri(pD, 8.0).r * 1.22, 0.0, 1.0), 9.0) * lit * (1.0 - pSea) * (1.0 - pCld) * smoothstep(0.08, -0.14, dot(normal, directionalLights[0].direction));
        #endif`);
    };
    planetMat.customProgramCacheKey = () => 'vyPlanet'; planetMat.needsUpdate = true; syncPlanet();
    const cv = (w, h, f) => { const c = document.createElement('canvas'); c.width = w; c.height = h; f(c.getContext('2d')); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t; };
    const blob = (x, px, py, r, a, rgb) => { const g = x.createRadialGradient(px, py, 0, px, py, r); g.addColorStop(0, `rgba(${rgb},${a})`); g.addColorStop(1, `rgba(${rgb},0)`); x.fillStyle = g; x.fillRect(px - r, py - r, 2 * r, 2 * r); };
    matCloud.map = cv(128, 128, (x) => { for (let i = 0; i < 90; i++) { const a = rnd() * 6.283, r = Math.sqrt(rnd()) * 40; blob(x, 64 + Math.cos(a) * r, 64 + Math.sin(a) * r * .7, 8 + rnd() * 14, .30, '255,255,255'); } });
    matCloud.opacity = .85; matCloud.depthWrite = false; matCloud.side = THREE.DoubleSide; matCloud.needsUpdate = true;
    const sheet = new THREE.PlaneGeometry(1.5, 1.5).rotateX(-Math.PI / 2); cloudsGroup.children.forEach((c) => { if (c.geometry === geoCloud) c.geometry = sheet; });
    moonMesh.material.map = cv(512, 256, (x) => {
      x.fillStyle = '#a9a7a2'; x.fillRect(0, 0, 512, 256);
      for (let i = 0; i < 22; i++) blob(x, rnd() * 512, 60 + rnd() * 136, 20 + rnd() * 46, .34, '70,70,74');
      for (let i = 0; i < 170; i++) { const px = rnd() * 512, py = 14 + rnd() * 228, r = 1.5 + rnd() ** 4 * 15; blob(x, px, py, r * 1.9, .30, '235,233,228'); blob(x, px + r * .2, py + r * .2, r, .55, '84,83,82'); }
    });
    moonMesh.material.color.setScalar(1); moonMesh.material.needsUpdate = true;
    spaceSunCore.material.color.setRGB(15, 12.2, 8); spaceSunGlow.material.opacity = 0;
    const glow = new THREE.Sprite(new THREE.SpriteMaterial({ map: radialTexture(), color: new THREE.Color(2.6, 1.5, .65), blending: THREE.AdditiveBlending, transparent: true, opacity: .6, depthWrite: false })); glow.scale.setScalar(30); spaceSun.add(glow);
  }

  function* init() { // runs in short slices so the page stays responsive
    const gl = renderer.getContext(), ext = gl.getExtension('WEBGL_debug_renderer_info'), gpu = ext ? String(gl.getParameter(ext.UNMASKED_RENDERER_WEBGL)) : '';
    if (!renderer.capabilities.isWebGL2) throw new Error('WebGL 2 is not supported here');
    G.level = PHONE ? 4 : /SwiftShader|Basic Render|llvmpipe/i.test(gpu) ? 4 : /Intel|UHD|Iris|Mali|Adreno/i.test(gpu) && !/Arc/i.test(gpu) ? 2 : 1;
    if (query !== null && LEVELS[+query]) { G.level = +query; G.pinned = true; }
    G.gpu = gpu;
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.5));
    renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap; renderer.shadowMap.autoUpdate = false;
    const leaf = FLORA.map('leaf'), fine = FLORA.map('fine');
    matLeaf = { city: foliageMaterial(0x93b04c, leaf, .02), oak: foliageMaterial(0x8dab4a, fine, .02), maple: foliageMaterial(0xd08f42, fine, .02), birch: foliageMaterial(0xb0bf5a, fine, .025) };
    matFrond = foliageMaterial(0x7f9a44, FLORA.map('frond'), .05); matPine = foliageMaterial(0x5d7f4e, FLORA.map('pine'), .012);
    yield;
    for (const o of organisms.slice()) { dressPerson(o.worldMesh); yield; }
    for (const a of cityAnimals.slice()) { dressAnimal(a); yield; }
    organisms.forEach(o => { if (o.vehicleMesh) { dressVehicle(o.vehicleMesh); seen.add(o.vehicleMesh); } });
    yield; yield* bakeCity(); yield; dressWorld(); yield; dressSpace();
    sunLight.castShadow = true; sunLight.shadow.bias = -0.0004; sunLight.shadow.normalBias = 0.022; sunLight.shadow.radius = 2.2;
    lightTarget = sunLight.target; scene.add(lightTarget);
    camera.near = 0.05; camera.updateProjectionMatrix(); // more depth precision: stops road markings flickering far away
    if (LITE) { G.level = LEVELS.length - 1; G.pinned = true; } else if (PHONE) ceiling = 3; // phones never climb to the heavy levels
    if (!PHONE && !LITE) for (const o of [new THREE.Mesh(), new THREE.InstancedMesh(undefined, undefined, 1)]) { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute([0, 0, 0, 0, .001, 0, .001, 0, 0], 3)); for (const [k, n] of [['normal', 3], ['uv', 2], ['color', 3], ['aSurf', 4], ['aMisc', 4], ['aFuv', 2], ['aNeck', 4], ['aHead', 4]]) g.setAttribute(k, new THREE.Float32BufferAttribute(new Float32Array(n * 3).fill(1), n)); if (o.isInstancedMesh) o.setMatrixAt(0, new THREE.Matrix4()); o.geometry = g; o.material = matFur; o.frustumCulled = false; o.receiveShadow = true; o.position.y = -40; localWorldGroup.add(o); seen.add(o); } // fur is made ready while the page loads, not at the first animal
    G.ready = true;
  }

  // ---------------------------------------------------------------------------
  // Per-frame update
  // ---------------------------------------------------------------------------
  const _d = new THREE.Vector3(), _c = new THREE.Color(), _right = new THREE.Vector3(), _up = new THREE.Vector3(), _ctr = new THREE.Vector3(), _fwd = new THREE.Vector3();
  let wet = 0, cloud = 0.45;
  // What the wind carries past the eye: pollen and dust that catch the low sun, loose leaves and petals, fireflies after dark
  let air = null;
  function drift(wet) {
    if (!air) {
      const N = PHONE ? 260 : 1100, p = new Float32Array(N * 3).map(() => Math.random()), k = new Float32Array(N * 2); for (let i = 0; i < N; i++) { k[i * 2] = i % 14 === 0 ? 1 : i % 9 === 0 ? 2 : 0; k[i * 2 + 1] = Math.random(); }
      const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(p, 3)); g.setAttribute('aKind', new THREE.BufferAttribute(k, 2));
      const m = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { vyHor: U.vyHor, vySun: U.vySun, vyGlow: U.vyGlow, vyEnv: U.vyEnv, px: { value: 700 } },
        vertexShader: `attribute vec2 aKind; uniform vec4 vyHor, vySun, vyGlow, vyEnv; uniform float px; varying vec4 vC; varying vec2 vK;
          void main() {
            float t = vyHor.w, h = aKind.y; bool leaf = aKind.x > 0.5 && aKind.x < 1.5, fly = aKind.x > 1.5; vec3 box = leaf ? vec3(26.0, 7.0, 26.0) : vec3(15.0, 6.0, 15.0), q = position * box;
            float blow = smoothstep(0.80, 0.97, 0.5 + 0.5 * sin(t * 0.11)); // a gust about once a minute: only then do leaves leave the trees
            if (leaf) q += vec3(t * (2.1 + 1.1 * h) + sin(t * 0.55) * 1.2, -t * (0.22 + 0.16 * h) + 0.25 * sin(t * 1.9 + h * 40.0), 0.6 * sin(t * 1.1 + h * 50.0));
            else if (fly) q += vec3(sin(t * 0.5 + h * 60.0), 0.4 * sin(t * 0.8 + h * 30.0), cos(t * 0.43 + h * 80.0));
            else q += vec3(t * (0.20 + 0.15 * h) + 0.3 * sin(t * 0.6 + h * 30.0), 0.25 * sin(t * 0.4 + h * 70.0), 0.25 * cos(t * 0.5 + h * 20.0));
            vec3 w = mod(q - cameraPosition, box) - box * 0.5, n = abs(w) / box; float d = length(w), edge = (1.0 - smoothstep(0.36, 0.5, n.x)) * (1.0 - smoothstep(0.36, 0.5, n.z)) * smoothstep(0.35, 1.0, d), dry = 1.0 - vyGlow.w;
            float into = pow(max(dot(w / d, vySun.xyz), 0.0), 4.0), low = 1.0 - smoothstep(0.15, 0.62, vySun.y); w += cameraPosition; vK = aKind;
            if (leaf) { vec3 c = h < 0.4 ? vec3(0.42, 0.26, 0.05) : h < 0.7 ? vec3(0.20, 0.27, 0.05) : vec3(0.72, 0.42, 0.52); vC = vec4(c * (0.18 * vyGlow.rgb * (0.6 + into * 1.4) + 0.25 * vyHor.rgb), edge * dry * smoothstep(h * 0.6, h * 0.6 + 0.3, blow)); }
            else if (fly) vC = vec4(1.8, 2.1, 0.5, edge * smoothstep(0.55, 0.95, sin(t * (1.3 + h) + h * 90.0)) * vyEnv.w * dry * step(w.y, 2.6) * step(0.3, w.y));
            else vC = vec4(vyGlow.rgb * (0.10 + 0.55 * into) + vyHor.rgb * 0.10, edge * (0.16 + 0.60 * low * (0.35 + into)) * vySun.w * dry);
            vec4 mv = viewMatrix * vec4(w, 1.0); gl_Position = projectionMatrix * mv; gl_PointSize = clamp((leaf ? 0.075 + 0.05 * h : fly ? 0.020 : 0.012 + 0.018 * h * h) * px / max(-mv.z, 0.2), 1.0, fly ? 7.0 : 26.0);
          }`,
        fragmentShader: `varying vec4 vC; varying vec2 vK; uniform vec4 vyHor;
          void main() {
            vec2 p = gl_PointCoord - 0.5; float a;
            if (vK.x > 0.5 && vK.x < 1.5) { float r = vyHor.w * (1.2 + vK.y) + vK.y * 40.0, c = cos(r), s = sin(r); p = mat2(c, -s, s, c) * p; p.y /= 0.25 + 0.75 * abs(sin(r * 0.7)); a = step(abs(p.y), 0.24 * (1.0 - 4.0 * p.x * p.x)); }
            else a = 1.0 - smoothstep(vK.x > 1.5 ? 0.0 : 0.1, 0.5, length(p));
            if (a * vC.a < 0.01) discard; gl_FragColor = vec4(vC.rgb, a * vC.a);
            #include <tonemapping_fragment>
            #include <colorspace_fragment>
          }` });
      air = new THREE.Points(g, m); air.frustumCulled = false; air.name = 'vyAir'; air.renderOrder = 5; scene.add(air); seen.add(air);
    }
    air.material.uniforms.px.value = renderer.domElement.height * .9; air.visible = viewMode !== 'mountain' && walkRoofY === null && camera.position.y > .2 && !window.VyomaMayuri.high() && wet < .6 && planetTemp > 0 && planetTemp < 150;
  }
  // The sun keeps real hours: its rising and setting are worked out for today's date (Indian latitude, the viewer's own time zone), and the golden hour falls just after the one and just before the other
  function sunHour(now, h) {
    const n = (now - new Date(now.getFullYear(), 0, 0)) / 864e5, b = (n - 81) * 2 * Math.PI / 365, dec = .4091 * Math.sin(b), eot = (9.87 * Math.sin(2 * b) - 7.53 * Math.cos(b) - 1.5 * Math.sin(b)) / 60, half = Math.acos(-Math.tan(.304) * Math.tan(dec)) * 12 / Math.PI + .06, india = now.getTimezoneOffset() === -330, noon = 12 - eot + (india ? .25 : 0), rise = noon - half, set = noon + half;
    return h < rise ? h / rise * 6.1 : h < set ? 6.1 + (h - rise) / (set - rise) * 12 : 18.1 + (h - set) / (24 - set) * 5.9;
  }
  function updateOutdoor(L) {
    const now = new Date(), clock = now.getHours() + now.getMinutes() / 60 + now.getSeconds() / 3600, h = sunHour(now, clock), s = dayState(h), ang = (h - 6) / 24 * Math.PI * 2;
    const raining = !!window._isGlobalRaining; wet += ((raining ? 1 : 0) - wet) * 0.02; if (wet < 0.002) wet = 0;
    const wantCloud = raining ? 0.95 : 0.40 + 0.18 * Math.min(1, (window._realVspClouds ?? 45) / 100); cloud += (wantCloud - cloud) * 0.02;
    if (wet > 0) { const g = s.hor.reduce((a, b) => a + b) / 3; s.hor = s.hor.map(v => v + (g * 0.62 - v) * wet * .85); const z = s.zen.reduce((a, b) => a + b) / 3; s.zen = s.zen.map(v => v + (z * 0.95 - v) * wet * .8); }
    if (planetTemp > 150) { s.zen = [.10, .018, .006]; s.hor = [.55, .13, .03]; } else if (planetTemp <= 0) { s.zen = [.22, .30, .42]; s.hor = [.62, .68, .76]; }
    const sunUp = Math.max(0, 1 - s.night * 1.05), dry = 1 - wet * .8;
    _d.set(Math.cos(ang), Math.max(0.05, Math.sin(ang)), 0.8).normalize();
    setV(U.vySun, _d, dry * (s.sun[0] > 0 ? 1 : 0)); setV(U.vyZen, s.zen, cloud); setV(U.vyHor, s.hor, performance.now() / 1000 % 10000); setV(U.vyGlow, s.sun, wet);
    const moonUp = Math.max(0, Math.min(1, (s.night - .55) / .4)); const ma = (h + 6) % 24 / 12 * Math.PI; // 18h -> 0, 6h -> PI
    const mx = Math.cos(ma) * .55; U.vyMoon.value = Object.assign(U.vyMoon.value, (() => { const v = new THREE.Vector3(mx, .30 + .22 * Math.abs(Math.sin(ma)), -1).normalize(); return { x: v.x, y: v.y, z: v.z }; })(), { w: moonUp * dry });
    U.vyEnv.value.x = s.night; U.vyEnv.value.w = Math.max(0, Math.min(1, (s.night - .1) / .5)) ; U.vyEnv.value.y = h > 23 || h < 5 ? .22 : .5;

    scene.background = null; fog.density = viewMode === 'mountain' || window.VyomaMayuri.high() ? .0012 : (s.night > .6 ? .0060 : .0036) * (1 + wet * 1.6); _c.setRGB(...s.hor); fog.color.copy(_c); scene.fog = fog;
    rimLight.intensity = 0; hemiLight.intensity = 0;
    const moonlit = sunUp < .02;
    if (moonlit) { _d.set(U.vyMoon.value.x, U.vyMoon.value.y * 1.5, U.vyMoon.value.z).normalize(); sunLight.color.setRGB(.50, .64, 1); sunLight.intensity = .58 * dry; }
    else { const m = Math.max(...s.sun, .001); sunLight.color.setRGB(s.sun[0] / m, s.sun[1] / m, s.sun[2] / m); sunLight.intensity = m * (1 - wet * .86); }

    // Shadow frustum follows the viewer, snapped to texels so shadow edges do not crawl
    const half = viewMode === 'mountain' ? 70 : 26, cam = sunLight.shadow.camera;
    camera.getWorldDirection(_fwd); _fwd.y = 0; _fwd.normalize();
    _ctr.copy(camera.position).addScaledVector(_fwd, viewMode === 'mountain' ? 90 : 15); _ctr.y = 2;
    _right.crossVectors(new THREE.Vector3(0, 1, 0), _d).normalize(); _up.crossVectors(_d, _right);
    const tx = half * 2 / L.shadow, a = _ctr.dot(_right), b = _ctr.dot(_up);
    _ctr.addScaledVector(_right, Math.round(a / tx) * tx - a).addScaledVector(_up, Math.round(b / tx) * tx - b);
    const due = frame % L.every === 0;
    if (due) G.shadowCtr = _ctr.clone();
    sunLight.target.position.copy(G.shadowCtr || _ctr); sunLight.position.copy(sunLight.target.position).addScaledVector(_d, 75);
    if (cam.right !== half || sunLight.shadow.mapSize.x !== L.shadow) {
      cam.left = cam.bottom = -half; cam.right = cam.top = half; cam.near = 1; cam.far = 160; cam.updateProjectionMatrix();
      if (sunLight.shadow.mapSize.x !== L.shadow) { sunLight.shadow.mapSize.set(L.shadow, L.shadow); if (sunLight.shadow.map) { sunLight.shadow.map.dispose(); sunLight.shadow.map = null; } }
      renderer.shadowMap.needsUpdate = true;
    }
    if (due) renderer.shadowMap.needsUpdate = true;

    // Image-based lighting from the actual sky; refreshed only when the light has visibly changed
    const key = [Math.round(h * 12), Math.round(wet * 4), Math.round(planetTemp > 150 ? 1 : planetTemp <= 0 ? 2 : 0)].join();
    if (key !== envKey) { envKey = key; const old = envRT; envRT = pmrem.fromScene(skyScene, 0, 0.1, 100); scene.environment = envRT.texture; if (old) old.dispose(); }

    if (halos) { halos.material.opacity = .55 * U.vyEnv.value.w; halos.visible = U.vyEnv.value.w > .02; }
    if (meadow) { meadow.visible = L.grass > 0 && G.green && viewMode === 'surface' && walkRoofY === null && Math.hypot(camera.position.x, camera.position.z + 6) > (PHONE ? 109 : 99); meadow.geometry.instanceCount = Math.round(meadow.userData.max * Math.max(.6, L.grass)); }
    if (grass) { if (frame % 60 === 1) { const gc = surfGeo.attributes.color, gi = (gc.count - 1) / 2; G.green = gc.getY(gi) > gc.getX(gi) * 1.3; } grass.visible = L.grass > 0 && G.green && viewMode === 'surface' && walkRoofY === null; grass.geometry.instanceCount = grass.userData.max * L.grass; }
    starPoints.material.opacity = .62 * s.night * dry; starPoints.material.size = 1.7 * U.vyCam.value.w / 720;
    windUniform.value = U.vyHor.value.w; drift(wet); if (plantedTrees && ++plantedTick % 45 === 0) plantedTrees();
    return s.exp * (1 + .22 * s.night);
  }
  let ahead = null, building = null; // bodies made ahead of time, and the close-up face being made now
  function updateActors() {
    const now = performance.now() / 1000, ex = camera.position.x, ez = camera.position.z;
    for (const r of people) folk.pose(r, now, (r.g.position.x - ex) ** 2 + (r.g.position.z - ez) ** 2 < 81);
    if (building) for (const t = performance.now(); building && performance.now() - t < 6;) if (building.next().done) building = null; // a few thousandths of a second per frame
    if (frame % 12) return;
    const cx = camera.position.x, cz = camera.position.z, near = (g, d) => (g.position.x - cx) ** 2 + (g.position.z - cz) ** 2 < d * d;
    const lod = (r, d) => { const n = near(r.g, d), c = near(r.g, 24); r.hi.forEach(m => { m.visible = n; m.castShadow = c; }); r.lo.forEach(m => { m.visible = !n; m.castShadow = c; }); };
    if (compiled && !building) { ahead = ahead || folk.prepare(organisms.filter(o => o.stage >= 4)); ahead.next(); }
    if (!building) { // the nearest person gets the next close-up face
      const far2 = (r) => (r.g.position.x - cx) ** 2 + (r.g.position.z - cz) ** 2, next = people.filter(r => !r.face && r.g.visible && far2(r) < 81).sort((a, b) => far2(a) - far2(b))[0];
      if (next) building = folk.detail(next);
    }
    people.forEach((r) => {
      const close = r.face && near(r.g, G.level > 2 ? 4.5 : 7), cast = near(r.g, 24), sit = r.g.userData.sitting || (r.g.userData.chair && r.g.userData.job); r.hi.forEach(m => { m.visible = close; m.castShadow = cast && !m.userData.light; }); r.lo.forEach(m => { m.visible = !close; m.castShadow = cast; });
      if (r.cloth && sit) r.cloth.forEach(m => { m.visible = false; }); if (r.skirt) r.skirt.castShadow = cast;
    });
    let budget = 1; // at most one new close-up body per update
    animals.forEach((r) => {
      const d2 = (r.g.position.x - cx) ** 2 + (r.g.position.z - cz) ** 2, want = d2 < 12 * 12 ? 0 : d2 < 48 * 48 ? 1 : 2;
      if (want === 0 && !r.e[0] && r.g.visible && budget-- > 0) r.e.detail();
      const pick = want === 0 && !r.e[0] ? 1 : want; if (pick === 0) { r.lod[0].geometry = r.e[0]; if (!PHONE && !LITE && !r.furred) { r.furred = true; r.e[0].userData.tall = r.e.h; if (r.e.fur === undefined) r.e.fur = FLORA.fur(r.e[0], 12000, FLORA.coat(r.e.kind, r.e.h), /Lion/.test(r.e.kind)); if (r.e.fur) { const m = new THREE.Mesh(r.e.fur, matFur); m.receiveShadow = true; r.lod[0].add(m); } } }
      r.lod.forEach((m, i) => { m.visible = i === pick; m.castShadow = d2 < 24 * 24; });
    });
    const away = Math.hypot(cx, cz + 6);
    trimMeshes.forEach((m) => { // facade detail: finer than a pixel further away, and out of the way while you are upstairs inside that building
      const p = m.userData.at, b = m.geometry.boundingBox, d = Math.hypot(p.x - cx, p.z - cz), upstairs = walkRoofY !== null && camera.position.y < b.max.y - 1.2 && Math.abs(cx - p.x) < (b.max.x - b.min.x) / 2 - .25 && Math.abs(cz - p.z) < (b.max.z - b.min.z) / 2 - .25;
      m.visible = d < (PHONE ? 32 : 64) && viewMode === 'surface' && !upstairs; m.castShadow = d < 20;
    });
    sortWoods(cx, cz); forest.forEach((m) => { m.castShadow = away > 44 && viewMode === 'surface' && !PHONE; }); woods.forEach((w) => { w.near.visible = w.near.count > 0; if (w.near.count) w.far.castShadow = false; });
    _outerHerds.forEach((h) => { if (h.vy) { h.bInst.geometry = h.vy[away > 120 ? 0 : 1]; h.bInst.castShadow = away > 120 && viewMode === 'surface'; } }); // herds graze 170+ units out
    (window._buildingBots || []).forEach(b => { b.mesh.visible = (b.bx - cx) ** 2 + (b.bz - cz) ** 2 < 14 * 14; });
  }

  // Frame-rate governor: drops a level when frames run long, and cautiously climbs back.
  let lastT = 0, spent = 0, times = [], goodRuns = 0, cooldown = 90, ceiling = 0;
  function govern() {
    const t = performance.now(), dt = t - lastT; lastT = t;
    if (dt > 1500 || document.hidden) { times.length = 0; spent = 0; cooldown = 60; return; }
    if (cooldown > 0) { cooldown -= Math.max(1, dt / 16); return; } // counted in time, so a slow computer is helped just as soon
    times.push(dt); spent += dt;
    if (times.length < 50 && !(spent > 1600 && times.length > 7)) return;
    times.sort((a, b) => a - b); const med = times[times.length >> 1]; times.length = 0; spent = 0; G.stats.ms = med;
    if (G.pinned || timeScale > 5) return; // 20x/50x time-lapse is CPU-bound: lowering visuals would not help
    if (med > 26 && G.level < LEVELS.length - 1) { G.level = Math.min(LEVELS.length - 1, G.level + (med > 60 ? 2 : 1)); ceiling = G.level; cooldown = 40; goodRuns = 0; }
    else if (med < 18.5 && G.level > ceiling) { if (++goodRuns >= 4) { G.level--; goodRuns = 0; cooldown = 40; } }
    else goodRuns = 0;
  }

  const _sz = new THREE.Vector2();
  let shown = 0, info = null, wait = null, starting = null, compiling = false, compiled = false;
  function draw() {
    if (!G.ready) {
      if (!starting) {
        wait = document.createElement('div'); wait.innerHTML = '<div style="text-align:center">Preparing the city…<div style="width:220px;height:6px;margin:14px auto 10px;border-radius:3px;background:#ffffff33;overflow:hidden"><div id="vyLoad" style="width:5%;height:100%;background:#fde68a;transition:width .4s"></div></div><div id="vyLoadNote" style="font-weight:400;font-size:13px;opacity:.85;min-height:18px"></div></div>'; const w0 = performance.now(), grow = setInterval(() => { const b = document.getElementById('vyLoad'), t = (performance.now() - w0) / 1000; if (!b) return clearInterval(grow); b.style.width = Math.round(96 * (1 - Math.exp(-t / 7))) + '%'; if (t > 5) document.getElementById('vyLoadNote').textContent = 'The first visit after an update takes a little longer.'; }, 400); // removed as soon as the first picture is ready
        wait.style.cssText = 'position:absolute;inset:0;display:flex;align-items:center;justify-content:center;pointer-events:none;color:#dbe9f7;font:600 16px system-ui,sans-serif;background:linear-gradient(#2f5f9a,#a9c4dc)';
        renderer.domElement.after(wait);
        starting = init(); G.stats.t0 = performance.now(); renderer.debug.onShaderError = (gl, prog, vs, fs) => giveUp((gl.getShaderInfoLog(vs) || '') + (gl.getShaderInfoLog(fs) || '') + (gl.getProgramInfoLog(prog) || ''));
        renderer.domElement.addEventListener('webglcontextlost', lost);
        return;
      }
      for (const t = performance.now(); performance.now() - t < 110;) if (starting.next().done) break;
      if (!G.ready) return;
      G.stats.init = performance.now() - G.stats.t0;
    }
    frame++; if (compiled) govern();
    if (compiled && ++shown === 40) settle(); // running well
    if (query === 'debug' && shown % 30 === 1) { info = info || infoBox(''); info.say(`${TINY ? 'Lightest version' : LITE ? 'Light version' : 'Full version'}, level ${G.level}, ${Math.round(G.stats.ms || 0)} ms\n${G.gpu}\n${past.why ? 'Earlier problem: ' + past.why : ''}`); }
    const L = LEVELS[G.level], outdoor = (viewMode === 'surface' || viewMode === 'mountain') && !microActive;
    if (frame % 20 === 1) { if (bakedLife && localLifeGroup.children.length === 0) { people.length = animals.length = 0; } dressNew(); }
    renderer.getSize(_sz);
    const k = Math.min(LITE ? .5 : L.scale, window.devicePixelRatio || 1), w = Math.max(2, Math.round(_sz.x * k)), h = Math.max(2, Math.round(_sz.y * k));
    allocate(w, h, L);
    const ty = Math.tan(camera.fov * Math.PI / 360); U.vyCam.value.x = ty * camera.aspect; U.vyCam.value.y = ty; U.vyCam.value.z = w; U.vyCam.value.w = h;
    camera.updateMatrixWorld();
    let exposure = 1.22;
    if (outdoor) { updateActors(); exposure = updateOutdoor(L); } else { rimLight.intensity = 1.1; sunLight.target.position.set(0, 0, 0); U.vyHor.value.w = performance.now() / 1000 % 10000; syncPlanet(); scene.environment = null; envKey = ''; starPoints.material.opacity = .94; starPoints.material.size = 3.2; }
    sunLight.castShadow = outdoor && !LITE;
    if (!compiled) { // let the graphics driver build the shaders in the background instead of freezing the page
      if (!compiling) {
        compiling = true; const jobs = []; renderer.setRenderTarget(rt); // first what is in the picture, the rest while the city is already on the screen
        const view = new THREE.Frustum().setFromProjectionMatrix(new THREE.Matrix4().multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse)), first = { traverse: (f) => scene.traverseVisible((o) => { if (!o.material || !o.frustumCulled || o.isSprite || view.intersectsObject(o)) f(o); }), traverseVisible: () => {} };
        jobs.push(renderer.compileAsync(first, camera, scene));
        for (const [m, t] of [[pDown, chain[0]], [pUp, chain[0]], [pAO, aoA], [pBlur, aoA], [pFinal, null]]) { if (t === undefined || (!t && m !== pFinal)) continue; fsMesh.material = m; renderer.setRenderTarget(t); jobs.push(renderer.compileAsync(fsScene, fsCam)); }
        renderer.setRenderTarget(null);
        const go = () => { if (!compiled) { compiled = true; G.stats.ready = performance.now() - G.stats.t0; setTimeout(() => { const t = renderer.getRenderTarget(); renderer.setRenderTarget(rt); renderer.compileAsync(scene, camera).catch(() => {}); renderer.setRenderTarget(t); }, 300); } };
        Promise.all(jobs).then(go, go); setTimeout(go, 60000);
      }
      return;
    }

    renderer.setRenderTarget(rt); renderer.setClearColor(0x000000, 1); renderer.info.autoReset = false; renderer.info.reset(); renderer.render(scene, camera);
    G.stats.calls = renderer.info.render.calls; G.stats.tris = renderer.info.render.triangles;
    const ao = L.ao && outdoor;
    if (ao) {
      pAO.uniforms.tDepth.value = rt.depthTexture; pAO.uniforms.uNF.value.set(camera.near, camera.far); pAO.uniforms.uTan.value.set(ty * camera.aspect, ty); pAO.uniforms.uRes.value.set(aoA.width, aoA.height); runPass(pAO, aoA);
      pBlur.uniforms.tIn.value = aoA.texture; pBlur.uniforms.uStep.value.set(1 / aoA.width, 0); runPass(pBlur, aoB);
      pBlur.uniforms.tIn.value = aoB.texture; pBlur.uniforms.uStep.value.set(0, 1 / aoA.height); runPass(pBlur, aoA);
    }
    let src = rt;
    chain.forEach((t, i) => { pDown.uniforms.tIn.value = src.texture; pDown.uniforms.uPx.value.set(.5 / src.width, .5 / src.height).multiplyScalar(i ? 2 : 1.4); pDown.uniforms.uFirst.value = i ? 0 : .9 / exposure; runPass(pDown, t); src = t; });
    renderer.autoClear = false;
    for (let i = chain.length - 1; i > 0; i--) { pUp.uniforms.tIn.value = chain[i].texture; pUp.uniforms.uPx.value.set(1 / chain[i].width, 1 / chain[i].height); runPass(pUp, chain[i - 1]); }
    renderer.autoClear = true;
    const f = pFinal.uniforms; f.tHdr.value = rt.texture; f.tBloom.value = chain[0].texture; f.tAo.value = ao ? aoA.texture : null;
    f.uMix.value.set(exposure, outdoor ? .16 : .10, ao ? .85 : 0, 0); f.uFx.value.set(outdoor ? 1 : 0, L.msaa ? 0 : 1, frame % 64); f.uPx.value.set(1 / w, 1 / h);
    runPass(pFinal, null);
    if (wait) { wait.remove(); wait = null; }
  }

  window.VyomaGraphics = {
    state: G, levels: LEVELS,
    render() {
      if (!G.failed) {
        try { draw(); } catch (e) { giveUp(e); }
      }
    }
  };
})();
