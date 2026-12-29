// Planet Mayuri beyond Vyoma: four new landscapes with their own plants and animals, the city of Indraprastha (indraprastha.js),
// and the road, the railway and the two airports between the cities. Everything far away is built only when somebody comes near,
// so Vyoma itself loads and runs as before.
window.VyomaMayuri = (() => {
  'use strict';
  const I = window.VyomaIndra, U = window.VyomaNagara, PHONE = I.PHONE, CX = 480, CZ = -6, BASE = .9, RAIL = 50, FLOOR = .62, STOP = { V: 128, I: 480 };
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v)), soft = (a, b, v) => { const t = clamp((v - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); }, mix = (a, b, t) => a + (b - a) * t, any = (l) => l[Math.floor(Math.random() * l.length)];
  const hash = (a, b, c = 0) => { const s = Math.sin(a * 127.1 + b * 311.7 + c * 74.7) * 43758.5453; return s - Math.floor(s); };
  const vyoma = (x, z) => Math.hypot(x, z + 6);

  // ---------------------------------------------------------------- where everything is
  const LANDS = { desert: [470, 440, 260, 240], canyon: [450, -460, 270, 250], snow: [-60, -540, 190, 200], jungle: [-60, 520, 190, 200] };
  const mainZ = (x) => -6 + 30 * soft(108, 175, x);
  const SPURS = [[122, -2.4, 40.8], [200, 24, 75], [690, 24, 75]]; // to Vyoma station and to both airports: x, from z, to z
  const PORTS = [{ x: 200, r0: 183, r1: 307, name: 'VYOMA AIRPORT' }, { x: 690, r0: 583, r1: 707, name: 'INDRAPRASTHA AIRPORT' }], RUN = 92;
  const box = (x, z, x0, x1, z0, z1) => Math.hypot(Math.max(x0 - x, 0, x - x1), Math.max(z0 - z, 0, z - z1)); // how far outside a rectangle
  const town = (x, z) => box(x, z, CX - 83, CX + 83, CZ + U.N2 - 5, CZ + 46);
  function built(x, z) { // distance to the nearest road, rail, airport or the city
    let d = Math.min(town(x, z), box(x, z, 100, 512, RAIL - 3, RAIL + 3), Math.hypot(Math.max(100 - x, 0, x - 692), Math.max(0, Math.abs(z - mainZ(x)) - 3.4)));
    for (const [sx, a, b] of SPURS) d = Math.min(d, box(x, z, sx - 3, sx + 3, a, b)); for (const p of PORTS) d = Math.min(d, box(x, z, p.r0 - 4, p.r1 + 4, RUN - 21, RUN + 6)); for (const s of [STOP.V, STOP.I]) d = Math.min(d, box(x, z, s - 24, s + 24, 40, 53)); return d;
  }
  const blocked = (x, z, m = 2.5) => x > 96 && built(x, z) < m;
  const weight = (k, x, z) => { const [cx, cz, rx, rz] = LANDS[k]; return 1 - soft(.74, 1, Math.hypot((x - cx) / rx, (z - cz) / rz)); };
  const biome = (x, z) => { for (const k in LANDS) { const w = weight(k, x, z); if (w > 0) return [k, w]; } return ['plains', 1]; };
  const LAKES = [[430, 400, 24], [-96, 500, 30], [-6, 566, 23], [-60, -498, 36]]; // the oasis, two lagoons, the frozen lake
  const lake = (h, x, z) => { for (const [a, b, r] of LAKES) { const d = Math.hypot(x - a, z - b); if (d < r + 16) h = mix(-1.5, Math.min(h, mix(.5, h, soft(r, r + 16, d))), soft(r * .55, r + 5, d)); } return h; };
  function shape(k, x, z) {
    if (k === 'desert') { const a = Math.sin(x * .034 + Math.sin(z * .021) * 1.7), b = Math.sin(z * .029 - x * .012 + 1.3); return 1.1 + 6.2 * Math.pow(.5 + .5 * a, 2.2) * (.45 + .55 * (.5 + .5 * b)) + 1.2 * (.5 + .5 * b); }
    if (k === 'canyon') { const n = Math.sin(x * .031 + 1.2) * Math.cos(z * .037) + .5 * Math.sin(x * .058 - z * .049), rz = -460 + 42 * Math.sin(x * .019), d = Math.abs(z - rz), wall = soft(12, 40, d); let h = 1.2 + .3 * Math.sin(x * .2) + (soft(.28, .52, n) * 17 + soft(.72, .98, n) * 13) * wall; return mix(-1.4, h, soft(5, 15, d)); }
    if (k === 'snow') { const far = soft(-560, -690, z), n = Math.sin(x * .045) * Math.cos(z * .038 + .6); return 1.4 + 2.2 * (.5 + .5 * n) + far * (20 + 16 * Math.sin(x * .06 + 1) + 7 * Math.sin(x * .13 - z * .09)); }
    return 1.1 + 1.6 * (.5 + .5 * Math.sin(x * .04 + 2) * Math.cos(z * .036)) + 5 * soft(.72, 1, Math.sin(x * .021) * Math.sin(z * .024 + .8));
  }
  function land(x, z, h) { // the ground as it was, reshaped only in the new parts
    const r = vyoma(x, z); if (r < 100) return h; const [k, w] = biome(x, z); if (k !== 'plains') h = mix(h, lake(shape(k, x, z), x, z), w);
    if (x > 90) { let t = (1 - soft(8, 30, built(x, z))) * soft(100, 112, r); t *= soft(15, 21, Math.hypot(x - 188, z + 6)); h = mix(h, BASE, t); }
    const rim = Math.max(x, Math.abs(z)); return x > -286 && rim > 716 ? mix(h, -4, soft(716, 748, rim)) : h;
  }
  const aside = (x, z, r) => { if (x < 96) return z; const lo = mainZ(x) - 8 - r, hi = RAIL + 9 + r; return z > lo && z < hi ? (z < (lo + hi) / 2 ? lo : hi) : z; }; // peaks leave the pass free
  const f1 = (v) => v.toFixed(3), EL = (k) => `length((w - vec2(${f1(LANDS[k][0])}, ${f1(LANDS[k][1])})) / vec2(${f1(LANDS[k][2])}, ${f1(LANDS[k][3])}))`;
  // the same places in the ground's shader
  const GROUND = `
    void vyLands(inout vec3 b, inout float snow, vec2 w, float y, vec3 N, vec4 n1, vec4 n2, vec4 n3) {
      if (length(w + vec2(0.0, 6.0)) < 150.0) return; float j = (n1.r - 0.5) * 0.22;
      float de = 1.0 - smoothstep(0.80, 0.94, ${EL('desert')} + j), ca = 1.0 - smoothstep(0.80, 0.94, ${EL('canyon')} + j), sn = 1.0 - smoothstep(0.80, 0.94, ${EL('snow')} + j), ju = 1.0 - smoothstep(0.80, 0.94, ${EL('jungle')} + j);
      if (de > 0.0) { float rip = sin((w.x * 0.86 + w.y * 0.5) * 4.6 + n1.g * 16.0 + n2.r * 2.0) * smoothstep(0.80, 0.97, N.y); vec3 s = mix(vec3(0.50, 0.335, 0.165), vec3(0.60, 0.43, 0.235), n1.g) * (0.93 + 0.055 * rip + 0.10 * n3.g); s = mix(s, vec3(0.10, 0.15, 0.04) * (0.7 + 0.7 * n3.b), smoothstep(40.0, 26.0, length(w - vec2(430.0, 400.0)) + (n1.b - 0.5) * 16.0) * step(-0.05, y)); b = mix(b, s, de); snow *= 1.0 - de; }
      if (ca > 0.0) { float band = texture2D(vyNoise, vec2(0.37, y * 0.055 + n1.r * 0.03)).r, fine = texture2D(vyNoise, vec2(0.71, y * 0.31 + n2.r * 0.02)).g; vec3 c = mix(vec3(0.36, 0.125, 0.060), vec3(0.62, 0.33, 0.175), band) * (0.72 + 0.5 * fine) * (0.80 + 0.4 * n2.g); vec3 flo = mix(vec3(0.43, 0.215, 0.115), vec3(0.30, 0.225, 0.10), smoothstep(0.45, 0.7, n1.b)) * (0.8 + 0.4 * n3.g); b = mix(b, mix(flo, c, smoothstep(0.93, 0.74, N.y)), ca); snow *= 1.0 - ca; }
      if (sn > 0.0) { float rk = smoothstep(0.74, 0.56, N.y + (n2.r - 0.5) * 0.2); vec3 s = vec3(0.80, 0.85, 0.92) * (0.88 + 0.16 * n2.g); if (y < 0.0) s = vec3(0.34, 0.52, 0.62); b = mix(b, mix(s, b * 0.9, rk), sn); snow = max(snow, sn * (1.0 - rk)); }
      if (ju > 0.0) { vec3 g = mix(vec3(0.030, 0.085, 0.016), vec3(0.075, 0.140, 0.026), n1.r) * (0.55 + 0.85 * n3.b); g = mix(g, vec3(0.13, 0.075, 0.035), smoothstep(0.62, 0.78, n1.a * 0.7 + n2.g * 0.3) * 0.6); b = mix(b, g, ju * smoothstep(0.02, 0.35, y)); snow *= 1.0 - ju; }
      vec2 c = abs(w - vec2(${f1(CX)}, ${f1(CZ + (40.5 + U.N2) / 2)})) - vec2(77.0, ${f1((40.5 - U.N2) / 2)}); float in1 = 1.0 - smoothstep(-0.6, 0.6, max(c.x, c.y)); if (in1 > 0.0) { vec3 p = mix(vec3(0.34, 0.235, 0.145), vec3(0.42, 0.31, 0.20), n1.g) * (0.82 + 0.3 * n3.g); b = mix(b, mix(p, vec3(0.055, 0.105, 0.022) * (0.6 + 0.8 * n3.b), smoothstep(0.56, 0.66, n1.b) * 0.85), in1); }
    }`;
  // lamplight at night in the streets and halls of Indraprastha, at the stations and airports and in the train
  const LAMPS = `
    vec3 vyLamps(vec2 w) { if (w.x < 100.0 || vyEnv.x < 0.01) return vec3(0.0); vec2 a = abs(w - vec2(${f1(CX)}, ${f1(CZ + (50 + U.N2) / 2)})) - vec2(82.0, ${f1((50 - U.N2) / 2)}), b = abs(w - vec2(${f1(STOP.V)}, 46.0)) - vec2(23.0, 5.5), c = abs(w - vec2(306.0, ${f1(RAIL)})) - vec2(206.0, 1.4), d = abs(vec2(min(abs(w.x - 200.0), abs(w.x - 690.0)), w.y - ${f1(RUN - 14)})) - vec2(15.0, 9.0);
      float o = min(min(max(a.x, a.y), max(b.x, b.y)), min(max(c.x, c.y), max(d.x, d.y))); return vec3(1.0, 0.70, 0.40) * 0.30 * vyEnv.x * (1.0 - smoothstep(-1.0, 2.0, o)); }`;
  const seg = (x0, x1, z0, z1, m) => `keep *= step(0.0, max(max(${f1(x0 - m)} - gp.x, gp.x - ${f1(x1 + m)}), max(${f1(z0 - m)} - gp.y, gp.y - ${f1(z1 + m)})));`;
  const GRASS = `if (gp.x > 98.0) { float vt = clamp((gp.x - 108.0) / 67.0, 0.0, 1.0); keep *= step(3.6, abs(gp.y + 6.0 - 30.0 * vt * vt * (3.0 - 2.0 * vt)));
    ${seg(100, 512, RAIL, RAIL, 2.6)} ${SPURS.map(([x, a, b]) => seg(x, x, a, b, 3.4)).join(' ')} ${PORTS.map((p) => seg(p.r0, p.r1, RUN - 20, RUN + 5, 1)).join(' ')} ${seg(STOP.V - 23, STOP.V + 23, 41, 49, .5)} ${seg(CX - 80, CX + 80, CZ + U.N2 - 2, CZ + 53, 1)} }
    { vec2 w = gp; float jj = (texture2D(vyNoise, gp * 0.061).r - 0.5) * 0.22; keep *= smoothstep(0.82, 0.90, min(${EL('desert')}, min(${EL('canyon')}, ${EL('snow')})) + jj); }`;

  // ---------------------------------------------------------------- the road
  let road = null; // height of the road along x, just above the ground
  function level() { road = []; for (let x = 99; x <= 693; x++) { let y = -9; for (const q of [-.6, .6]) for (const o of [-3.2, -1.6, 0, 1.6, 3.2]) y = Math.max(y, lawnY(x + q, mainZ(x) + o)); road.push(y + .045); } road = road.map((_, i) => Math.max(road[i], (road[Math.max(0, i - 1)] + road[Math.min(road.length - 1, i + 1)]) / 2)); }
  const roadY = (x) => { if (!road) level(); const f = clamp(x - 99, 0, road.length - 1.001), i = Math.floor(f); return mix(road[i], road[i + 1], f - i); };
  // height of floors, streets and platforms; null where there is only ground
  function surface(x, z) {
    if (x < 99) return null; const lx = x - CX, lz = z - CZ;
    if (Math.abs(z - RAIL) < 1.2) { const d = Math.abs(x - train.x); if (d < 18.6) return BASE + FLOOR; }
    for (const s of [STOP.V, STOP.I]) if (Math.abs(x - s) < 22 && z > 40.6 && z < 48.7) return BASE + (z < 42 ? Math.ceil((z - 40.6) / .47) * .5 / 3 : .5);
    if (Math.abs(lx) < I.BX && lz > U.N2 && lz < I.S) return BASE + (floorOf(lx, lz) ?? I.floor(lx, lz));
    if (Math.abs(z - RAIL) < 1.7 && x < 512) return BASE + .1;
    if (x < 692 && Math.abs(z - mainZ(x)) < 2.9 && !(x > 402 && x < 558)) return roadY(x);
    for (const [sx, a, b] of SPURS) if (Math.abs(x - sx) < 2.6 && z > a && z < b) return BASE + .06; for (const p of PORTS) if (x > p.r0 && x < p.r1 && z > RUN - 20 && z < RUN + 5) return BASE + .06; return null;
  }
  // the newer buildings of Indraprastha: name, middle, half width, half depth, turned to the north?, height of the floor
  const HOUSES = [['hospital', 45, 1.5, 8.5, 7.5, 1, .63], ['mall', 65, 1.5, 10, 7.5, 1, .63]];
  // what the AI family still builds, one after the other: hall, place, half sizes, its builder, name, the day the work starts. The later ones wait until their builder exists.
  const WORKS = [['school', -45, 1.5, 7.5, 6.5, 'Max', 'Gurukulam school', 0], ['dance', -66, 1.5, 8.5, 6.5, 'Mini', 'dance hall', 3], ['stars', 70, -67.5, 4.5, 4.5, 'Rohini', 'observatory', 8], ['garden', -70, -67.5, 4.5, 4.5, 'Mitra', 'flower garden', 8]];
  const workDay = () => (Date.now() - Date.UTC(2026, 11, 26)) / 864e5, stageOf = (w) => w[7] > 5 && !window.VyomaFamily.lives({ name: w[5] }) ? -1 : Math.min(3, Math.floor(workDay() - w[7]));
  const homeOf = (n) => n === 'Mini' || n === 'Max' ? 0 : 1 + Math.max(0, window.VyomaFamily.TREE.findIndex((t) => t.name === n)), lived = (i) => !i || !!window.VyomaFamily.TREE[i - 1] && window.VyomaFamily.lives(window.VyomaFamily.TREE[i - 1]);
  function floorOf(x, z) {
    if (z < I.N) return U.floor(x, z);
    if (z < -66) { for (let i = 0; i < I.HOMES.length; i++) if (Math.abs(x - I.HOMES[i]) < (i ? 5 : 5.7) && z > -73.6 && z < -65.6 && lived(i)) return z > -66.4 ? .24 : .48; return null; }
    for (const [, cx, cz, w, d, , y] of HOUSES) if (Math.abs(x - cx) < w && Math.abs(z - cz) < d + 1) return Math.abs(z - cz) > d ? y / 2 : y; for (const w of WORKS) if (w[7] < 5 && Math.abs(x - w[1]) < w[3] && Math.abs(z - w[2]) < w[4] && stageOf(w) >= 1) return .62; return null;
  }
  const inNew = (x, z) => x > 176 || biome(x, z)[0] !== 'plains';

  // ---------------------------------------------------------------- the train and the plane keep a timetable
  const REST = 30, TRIP = { train: 44, plane: 52 }, late = { train: 0, plane: 20 }, ease = (t) => { const a = .16, v = 1 / (1 - a); return t < a ? v * t * t / (2 * a) : t > 1 - a ? 1 - v * (1 - t) * (1 - t) / (2 * a) : v * (t - a / 2); };
  function when(kind) { const n = REST + TRIP[kind], t = (((performance.now() / 1000 + late[kind]) % (2 * n)) + 2 * n) % (2 * n), back = t >= n, q = back ? t - n : t; return q < REST ? { at: back ? 'I' : 'V', left: REST - q, u: back ? 1 : 0, back } : { at: null, left: n - q, u: back ? 1 - ease((q - REST) / TRIP[kind]) : ease((q - REST) / TRIP[kind]), back }; }
  const train = { x: STOP.V, at: 'V', left: 9 }, plane = { x: 190, y: 0, z: RUN, h: 0, roll: 0, pitch: 0, at: 'V' };
  const flyZ = (s) => RUN - 74 * soft(.2, .5, s) + 74 * soft(.5, .8, s), flyY = (s) => 46 * soft(.17, .42, s) * (1 - soft(.62, .855, s));
  function timetable() {
    const t = when('train'); train.x = mix(STOP.V, STOP.I, t.u); train.at = t.at; train.left = t.left; train.back = t.back;
    const p = when('plane'), s = p.u, X = (u) => mix(192, 698, u), e = .004, dir = p.back ? -1 : 1, dx = (X(s + e) - X(s - e)) * dir, dz = (flyZ(s + e) - flyZ(s - e)) * dir, dy = (flyY(s + e) - flyY(s - e)) * dir; plane.x = X(s); plane.z = flyZ(s); plane.y = flyY(s); plane.at = p.at; plane.left = p.left; plane.back = p.back;
    let h = Math.atan2(dz, dx); if (p.at) { const turn = soft(REST - 5, REST - 14, p.left); h = p.at === 'I' ? Math.PI * turn : Math.PI + Math.PI * turn; } // it turns round before the next flight
    const was = plane.h; plane.h = h; let d = h - was; d = Math.atan2(Math.sin(d), Math.cos(d)); plane.turned = d; plane.roll += (clamp(d * 26, -.5, .5) * (p.at ? 0 : 1) - plane.roll) * .05; plane.pitch += ((p.at ? 0 : clamp(Math.atan2(dy, Math.hypot(dx, dz)), -.2, .34)) - plane.pitch) * .08;
  }

  // ---------------------------------------------------------------- building it, piece by piece
  let K = null, tools = null, Batch = null, add = null, mat = null; const groups = []; // { x, z, far, make, meshes }
  function text(words, w, h, x, y, z, ry, ink = '#ffe9b0', paper = '#5b1f1a') {
    const c = document.createElement('canvas'); c.width = 768; c.height = Math.round(768 * h / w); const p = c.getContext('2d'); p.fillStyle = paper; p.fillRect(0, 0, c.width, c.height); p.strokeStyle = ink; p.lineWidth = 6; p.strokeRect(8, 8, c.width - 16, c.height - 16); p.fillStyle = ink; p.textAlign = 'center'; p.textBaseline = 'middle'; let s = c.height * .62; do { p.font = `bold ${s}px Georgia, serif`; s *= .94; } while (p.measureText(words).width > c.width * .9); p.fillText(words, c.width / 2, c.height * .54);
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ map: t })); m.position.set(x, y, z); m.rotation.y = ry; m.name = 'vyName'; localWorldGroup.add(m); return m;
  }
  const still = () => {};
  function free() { this.array = new this.array.constructor(0); } // kept outside the builders, or every finished building would hold on to its scaffolding in memory
  const at = (x, z, y = BASE) => new THREE.Matrix4().makeTranslation(x, y, z);
  function sketch(fn, m, shadow = true, name = 'vyMayuri') { const b = new Batch(); I.sketch(fn, (g, mm, d) => b.add(g, mm, d), K, m); const o = add(b, mat, shadow, name); if (o) { o.geometry.computeBoundingSphere(); o.raycast = still; for (const a of [...Object.values(o.geometry.attributes), o.geometry.index]) a.onUpload(free); } return o; }
  function station(name, old) { return (P) => { // platform, canopy and a hall under a dome; the train stops on the south side
    const wall = old ? P.ROSE : 0xe8e2d6, trim = old ? P.CREAM : 0x2c6e7a, dome = old ? P.MARBLE : 0x2c6e7a; P.box('STONE', old ? P.RED : 0x8d8f92, 44, .46, 6.5, 0, 0, -4.7); for (let i = 0; i < 3; i++) P.box('STONE', P.CREAM, 44, .5 * (i + 1) / 3, .47, 0, 0, -9.16 + i * .47); P.box('PAVING', 0xc9b79a, 43.6, .05, 6.4, 0, .45, -4.7); P.box('PAINT', 0xf2c230, 43.6, .02, .16, 0, .5, -1.9);
    for (let i = 0; i < 12; i++) { const x = -20.9 + i * 3.8; P.column(x, .5, -2.5, .13, 3.3, wall); P.column(x, .5, -7.6, .13, 3.3, wall); if (i < 11) { P.lay('arch', 'STONE', wall, 3.8, 1.5, .24, x + 1.9, 2.6, -2.5); P.lay('arch', 'STONE', wall, 3.8, 1.5, .24, x + 1.9, 2.6, -7.6); P.lamp(x + 1.9, 3.7, -5, .09); } } P.box('STONE', P.CREAM, 43.6, .28, 7, 0, 4.1, -5); P.eaves(43.4, 6.6, 0, 4.25, -5, trim, .6); P.railing(43, 6.4, 0, 4.4, -5, wall);
    for (const x of [-21, 21]) P.tower(x, 0, -8.4, 1.25, 6.4, wall, dome); for (const x of [-14, -7, 7, 14]) P.chhatri(x, 4.4, -5, .9, dome); P.lay('oct', 'STONE', P.CREAM, 2.9, 1.5, 2.9, 0, 5.1, -5); for (let i = 0; i < 8; i++) { const a = i * Math.PI / 4 + Math.PI / 8; P.window_(Math.sin(a) * 2.66, 4.6, -5 + Math.cos(a) * 2.66, 1, 1.1, P.CREAM, a, .8); } P.dome(0, 5.8, -5, 2.9, old ? P.GOLD : dome, old ? 'PLAIN' : 'STONE');
    for (const x of [-17, -10, -4, 4, 10, 17]) { P.box('BARK', 0x6a4526, 1.8, .07, .5, x, .92, -5.2); P.box('BARK', 0x6a4526, 1.8, .5, .06, x, .98, -5.44); for (const s of [-.75, .75]) P.box('PLAIN', 0x2a2a2a, .06, .42, .45, x + s, .5, -5.2); } P.flag(0, 11.4, -5, 1.8, old ? 0xe06a1a : 0x2c8a9a);
  }; }
  function port(p, old) { return (P) => { // a terminal, a tower, parking stands and the lit runway; the middle is the terminal's
    const x0 = p.r0 - p.x, x1 = p.r1 - p.x, L = x1 - x0, m = (x0 + x1) / 2, wall = old ? P.ROSE : 0xe8e2d6, trim = old ? P.CREAM : 0x2c6e7a; P.box('ASPHALT', 0x2c3036, L, .06, 9, m, 0, 0); P.box('PAVING', 0xa9a79f, 46, .055, 11, clamp(0, x0 + 23, x1 - 23), 0, -9.5); for (const s of [-1, 1]) P.box('PAINT', 0xf4f4ee, L, .02, .14, m, .06, s * 4.1); for (let x = x0 + 9; x < x1 - 8; x += 7) P.box('PAINT', 0xf4f4ee, 3.6, .02, .26, x, .06, 0); for (const e of [x0 + 2.4, x1 - 2.4]) for (let i = -4; i <= 4; i++) P.box('PAINT', 0xf4f4ee, 3, .02, .34, e, .06, i * .8); for (let x = x0; x <= x1; x += 6) for (const s of [-1, 1]) if (s > 0 || Math.abs(x - clamp(0, x0 + 23, x1 - 23)) > 23) P.lamp(x, .1, s * 4.9, .07, x < x0 + 8 ? 0x5aff8a : x > x1 - 8 ? 0xff5a4a : 0xfff0c0, 4);
    const c = clamp(0, x0 + 14, x1 - 14); P.box('STONE', wall, 25, .3, 7.4, c, 0, -17.4); for (const s of [-1, 1]) P.box('STONE', wall, 1, 4.4, 6.6, c + s * 11.8, .3, -17.4); P.arcade(8, 24, 4.4, .4, c, .3, -14.2, wall); P.arcade(8, 24, 4.4, .4, c, .3, -20.6, wall, { posts: false }); P.box('STONE', P.CREAM, 26, .4, 8, c, 4.7, -17.4); P.eaves(25.6, 7.6, c, 4.8, -17.4, trim, .8); P.railing(25.4, 7.4, c, 5.1, -17.4, wall); P.dome(c, 5.1, -17.4, 2.6, old ? P.GOLD : 0x2c6e7a, old ? 'PLAIN' : 'STONE'); for (const s of [-1, 1]) { P.chhatri(c + s * 8, 5.1, -17.4, 1.2, old ? P.MARBLE : 0x2c6e7a); for (let i = 0; i < 3; i++) { P.box('BARK', 0x6a4526, 2, .08, .5, c + s * (3 + i * 3), .72, -17.4); P.box('PLAIN', 0x2a2a2a, 1.8, .42, .1, c + s * (3 + i * 3), .3, -17.4); P.lamp(c + s * (3 + i * 3), 4.2, -17.4, .12); } }
    const t = c + (c > 0 ? -18 : 18); P.lay('oct', 'STONE', wall, 1.3, 11, 1.3, t, 5.5, -17); for (const y of [.3, 4, 8, 10.6]) P.lay('oct', 'STONE', trim, 1.5, .24, 1.5, t, y, -17); P.lay('oct', 'STONE', trim, 2.3, .4, 2.3, t, 11.1, -17); P.lay('oct', 'WINDOW', 0x7fb6c4, 1.9, 1.7, 1.9, t, 12.1, -17); P.lay('eave', 'STONE', trim, 2.2, .8, 2.2, t, 12.9, -17); P.dome(t, 13.2, -17, 1.1, old ? P.GOLD : 0x2c6e7a, old ? 'PLAIN' : 'STONE'); P.lamp(t, 15.4, -17, .14, 0xff4030, 5); for (const s of [-1, 1]) P.flag(c + s * 12, 5.2, -14.4, 2, s > 0 ? 0xe06a1a : 0x2c8a9a);
  }; }
  function ribbon(x0, x1) { return (P) => { // a stretch of the great road with its lamps and milestones
    for (let x = x0; x < x1; x += 1.5) { const n = x + 1.5, za = mainZ(x), zb = mainZ(n), ry = -Math.atan2(zb - za, 1.5), L = Math.hypot(1.5, zb - za) + .12, y = Math.max(roadY(x), roadY(n)), cx = x + .75, cz = (za + zb) / 2; P.lay('cube', 'ASPHALT', 0x2a2e34, L, .1, 4.6, cx, y - .05, cz, { ry }); for (const s of [-1, 1]) P.lay('cube', 'PAVING', 0xb59f7e, L, .1, .7, cx + Math.sin(ry) * 2.6 * s, y - .03, cz + Math.cos(ry) * 2.6 * s, { ry }); if (Math.round((x - 99) / 1.5) % 3) P.lay('cube', 'PAINT', 0xf0ead8, L * .8, .012, .1, cx, y + .004, cz, { ry }); }
    for (let x = Math.ceil(x0 / 22) * 22; x < x1; x += 22) { const s = (x / 22) % 2 ? 1 : -1, z = mainZ(x) + s * 3.4; P.lampPost(x, roadY(x) - .1, z, 2.2); }
  }; }
  const spur = ([x, a, b]) => (P) => { P.box('ASPHALT', 0x2a2e34, 4.4, .06, b - a, x, 0, (a + b) / 2); for (const s of [-1, 1]) P.box('PAVING', 0xb59f7e, .6, .08, b - a, x + s * 2.5, 0, (a + b) / 2); for (let z = a + 4; z < b - 3; z += 14) P.lampPost(x + 3.2, 0, z, 2.2); if (a < RAIL && b > RAIL) { P.box('BARK', 0x6a4a30, 4.6, .15, 3.4, x, 0, RAIL); for (const s of [-1, 1]) { P.post('PLAIN', 0xe8e8e0, .07, 2, x + s * 3, 0, RAIL + s * 2.6); for (const q of [-.7, .7]) P.lay('cube', 'PLAIN', 0xd8352a, 1.3, .14, .05, x + s * 3, 2, RAIL + s * 2.6, { rz: q }); P.lamp(x + s * 3, 1.5, RAIL + s * 2.7, .09, 0xff4030, 3); } } };
  const track = (x0, x1) => (P) => { P.box('PLAIN', 0x6f675d, x1 - x0, .09, 3, (x0 + x1) / 2, -.02, 0, { r: .95 }); for (let x = x0 + .4; x < x1; x += .8) P.box('BARK', 0x5a4636, .26, .07, 2.1, x, .06, 0); for (const s of [-1, 1]) { P.box('PLAIN', 0x8d8a86, x1 - x0, .09, .07, (x0 + x1) / 2, .12, s * .62, { m: .9, r: .28 }); } };


  // the vehicles: drawn once round their own middle, then moved
  function carriage(k) { return (P) => {
    const L = 8.7, W = 2.3, teal = 0x0e5a6a, cream = 0xeadfc4; P.box('SKIN', 0x1c1f22, L - .3, .22, 1.9, 0, .28, 0, { r: .6 }); for (const x of [-3, -2.1, 2.1, 3]) for (const s of [-1, 1]) { P.lay('tube', 'SKIN', 0x34383c, .3, .12, .3, x, .3, s * .66, { rx: Math.PI / 2, m: .7, r: .35 }); }
    P.box('SKIN', 0x7a5232, L, .06, W - .1, 0, FLOOR - .16, 0, { r: .5 }); for (const s of [-1, 1]) { P.box('SKIN', teal, L, .62, .08, 0, .42, s * W / 2, { r: .25, m: .3 }); P.lay('cube', 'SKIN', P.GOLD, L, .05, .1, 0, 1.06, s * W / 2, { m: .8, r: .3 }); P.lay('cube', 'SKIN', P.GOLD, L, .035, .1, 0, .56, s * W / 2, { m: .8, r: .3 }); P.box('SKIN', cream, L, .3, .08, 0, 1.92, s * W / 2, { r: .3 }); for (let i = 0; i <= 6; i++) P.box('SKIN', teal, .13, .9, .09, -L / 2 + .07 + i * (L - .14) / 6, 1.04, s * W / 2, { r: .25 }); }
    for (const s of [-1, 1]) { P.box('SKIN', teal, .08, 1.8, .7, s * (L / 2 - .04), .42, .8, { r: .25 }); P.box('SKIN', teal, .08, 1.8, .7, s * (L / 2 - .04), .42, -.8, { r: .25 }); } P.lay('tube', 'SKIN', cream, 1, L, W / 2 + .06, 0, 2.2, 0, { rz: Math.PI / 2, r: .35 }); P.box('SKIN', 0xf0e4c8, L, .05, W + .05, 0, 2.2, 0, { r: .5 }); // the roof is a flattened barrel
    for (let i = 0; i < 6; i++) for (const s of [-1, 1]) { const x = -3.4 + i * 1.32; P.box('CLOTH', 0x8c2432, .52, .12, .8, x, FLOOR + .22, s * .68); P.box('CLOTH', 0x8c2432, .1, .2, .8, x - .28, FLOOR + .26, s * .68); P.box('SKIN', 0x4a3220, .44, .22, .7, x, FLOOR, s * .68); } for (const x of [-2.6, 0, 2.6]) P.lamp(x, 2.02, 0, .08, 0xffe2a8, 2.4); P.box('SKIN', 0x22262a, .6, .1, .3, L / 2 + .1, .4, 0);
  }; }
  function engine(P) {
    const teal = 0x0e5a6a; P.box('SKIN', 0x1c1f22, 8.2, .26, 2, 0, .26, 0, { r: .6 }); for (const x of [-2.9, -1.9, 1.3, 2.3, 3.3]) for (const s of [-1, 1]) P.lay('tube', 'SKIN', 0x9c2f2a, x > 0 ? .3 : .44, .12, x > 0 ? .3 : .44, x, x > 0 ? .3 : .44, s * .72, { rx: Math.PI / 2, m: .4, r: .4 }); // a proud old steam engine
    P.lay('tube', 'SKIN', teal, .78, 5.2, .78, 1.1, 1.35, 0, { rz: Math.PI / 2, m: .45, r: .25 }); for (const x of [-1.2, .2, 1.6, 3]) P.lay('tube', 'SKIN', P.GOLD, .8, .09, .8, x, 1.35, 0, { rz: Math.PI / 2, m: .85, r: .25 }); P.lay('ball', 'SKIN', 0x14181c, .3, .76, .76, 3.66, 1.35, 0, { r: .35, m: .5 }); P.lay('tube', 'SKIN', 0x14181c, .22, .9, .22, 3, 2.4, 0); P.lay('bell', 'SKIN', P.GOLD, .34, .34, .34, 3, 2.72, 0, { m: .85, r: .25 }); P.lay('onion', 'SKIN', P.GOLD, .34, .36, .34, 1.1, 2.06, 0, { m: .85, r: .25 }); P.lay('ball', 'LAMP', 0xfff2cc, .2, .24, .24, 3.96, 1.75, 0, { e: 6 });
    P.box('SKIN', teal, 2, 1.1, 2.2, -2.7, .5, 0, { r: .25, m: .3 }); for (const [x, z] of [[-3.6, 1], [-3.6, -1], [-1.8, 1], [-1.8, -1]]) P.box('SKIN', teal, .14, 1, .14, x, 1.6, z); P.lay('tube', 'SKIN', 0xeadfc4, .34, 2.6, 1.3, -2.7, 2.62, 0, { rz: Math.PI / 2 }); for (const s of [-1, 1]) { P.lay('cube', 'SKIN', P.GOLD, 4.8, .06, .1, .9, .78, s * .95, { m: .85, r: .3 }); P.beam('SKIN', 0xb8bcc0, [-1.6, .48, s * .84], [2.4, .42, s * .84], .05, { m: .9, r: .25 }); } for (let i = -3; i <= 3; i++) P.beam('SKIN', P.GOLD, [4.0, .55, i * .1], [4.6, .12, i * .3], .035, { m: .8, r: .3 }); for (let i = -4; i <= 4; i++) { const a = i * .26; P.lay('ball', 'SKIN', i % 2 ? 0x1c8a5c : P.GOLD, .05, .3, .07, 3.98, 1.28 + Math.cos(a) * .42, Math.sin(a) * .42, { rx: a, m: .7, r: .3 }); }
  }
  function aeroplane(P) {
    const w = 0xf1ede2, teal = 0x0e6e80; P.lay('tube', 'SKIN', w, 1.02, 9, 1.02, 0, 1.75, 0, { rz: Math.PI / 2, r: .28, m: .2 }); P.lay('ball', 'SKIN', w, 2.1, 1.02, 1.02, 4.5, 1.75, 0, { r: .28, m: .2 }); P.lay('ball', 'SKIN', w, 3.6, 1.0, 1.0, -4.4, 1.9, 0, { r: .28, m: .2 }); P.lay('cube', 'SKIN', teal, 9.6, .16, 2.05, 0, 1.52, 0, { r: .3 }); P.lay('cube', 'SKIN', P.GOLD, 9.6, .05, 2.06, 0, 1.41, 0, { m: .8, r: .3 }); P.lay('ball', 'SKIN', 0x10161c, .9, .34, .8, 5.55, 2.06, 0, { r: .05, m: .5 });
    for (let i = 0; i < 12; i++) for (const s of [-1, 1]) P.lay('ball', 'LAMP', 0xffe2a8, .13, .17, .05, -3.6 + i * .66, 2, s * 1.0, { e: 1 }); const S = (pts, d) => { const g = new THREE.ExtrudeGeometry(new THREE.Shape(pts.map((p) => new THREE.Vector2(p[0], p[1]))), { depth: d, bevelEnabled: false }); return g; };
    for (const s of [-1, 1]) { const g = S([[1.7, 0], [-1.1, 0], [-2.7, 7.4], [-1.6, 7.4]], .16).rotateX(s > 0 ? Math.PI / 2 : -Math.PI / 2); P.lay(g, 'SKIN', w, 1, 1, 1, .3, 1.35, s * .7, { rx: s * -.07, r: .3, m: .3 }); const t = S([[.8, 0], [-.5, 0], [-1.3, 2.7], [-.7, 2.7]], .1).rotateX(s > 0 ? Math.PI / 2 : -Math.PI / 2); P.lay(t, 'SKIN', teal, 1, 1, 1, -6.4, 2.2, s * .2, { r: .3 }); P.lay('tube', 'SKIN', teal, .46, 1.7, .46, .8, .98, s * 2.9, { rz: Math.PI / 2, r: .3, m: .3 }); P.lay('tube', 'SKIN', 0x14181c, .38, .06, .38, 1.67, .98, s * 2.9, { rz: Math.PI / 2 }); P.lay('ball', 'LAMP', s > 0 ? 0x40ff70 : 0xff4030, .1, .1, .1, -1.8, 1.9, s * 8, { e: 5 }); P.lay('tube', 'SKIN', 0x101214, .34, .24, .34, -.6, .34, s * 1.1, { rx: Math.PI / 2, r: .8 }); P.beam('SKIN', 0x9aa0a6, [-.6, .34, s * 1.0], [-.4, 1.2, s * .8], .07, { m: .7 }); }
    P.lay(S([[.9, 0], [-1.2, 0], [-2.3, 3], [-1.1, 3]], .14), 'SKIN', teal, 1, 1, 1, -5.9, 2.5, -.07, { r: .3 }); for (let i = 0; i < 5; i++) { P.lay('ball', 'SKIN', P.GOLD, .1, .3, .1, -7 + i * .05 - i * .12, 3.3 + i * .42, 0, { rz: .3, m: .7, r: .3 }); } P.lay('tube', 'SKIN', 0x101214, .26, .2, .26, 4.2, .26, 0, { rx: Math.PI / 2, r: .8 }); P.beam('SKIN', 0x9aa0a6, [4.2, .26, 0], [4.1, 1, 0], .06, { m: .7 });
  }
  function auto(c) { return (P) => { // an open touring car; a citizen sits at the wheel
    P.box('SKIN', c, 2.5, .3, 1.1, 0, .28, 0, { r: .2, m: .45 }); P.lay('ball', 'SKIN', c, .75, .26, .5, .95, .58, 0, { r: .2, m: .45 }); P.lay('ball', 'SKIN', c, .45, .24, .5, -1.1, .56, 0, { r: .2, m: .45 }); P.box('SKIN', 0x5a2a1c, .5, .16, .9, -.62, .56, 0); P.box('SKIN', 0x5a2a1c, .12, .4, .9, -.9, .62, 0); P.box('SKIN', 0x5a2a1c, .4, .14, .9, .1, .54, 0); P.lay('cube', 'SKIN', 0x9fc4cf, .03, .34, .92, .5, .86, 0, { rz: .35, r: .05, m: .3 }); for (const x of [-.82, .84]) for (const s of [-1, 1]) { P.lay('tube', 'SKIN', 0x101214, .27, .15, .27, x, .27, s * .56, { rx: Math.PI / 2, r: .85 }); P.lay('tube', 'SKIN', P.GOLD, .14, .17, .14, x, .27, s * .56, { rx: Math.PI / 2, m: .8, r: .3 }); P.lay('ball', 'SKIN', c, .36, .12, .14, x, .5, s * .56, { r: .2, m: .45 }); } for (const s of [-1, 1]) { P.lamp(1.62, .58, s * .34, .09, 0xfff0c8, 5); P.lamp(-1.52, .52, s * .36, .06, 0xff3a2a, 2); }
  }; }
  function moving(fn, x, z) { const m = sketch(fn, new THREE.Matrix4(), true, 'vyRide'); m.matrixAutoUpdate = true; m.position.set(x, BASE, z); m.rotation.order = 'YZX'; m.frustumCulled = true; return m; }

  const cars = []; let carts = [], jet = null, tram = [];
  function plan() {
    const put = (x, z, far, ...make) => groups.push({ x, z, far, make, meshes: [], done: 0 });
    for (let x = 99; x < 402; x += 50.5) put(x + 25, mainZ(x + 25), 190, () => sketch(ribbon(x, Math.min(x + 50.5, 402)), new THREE.Matrix4(), false)); for (let x = 558; x < 692; x += 67) put(x + 33, 24, 190, () => sketch(ribbon(x, Math.min(x + 67, 692)), new THREE.Matrix4(), false));
    for (let x = 104; x < 512; x += 68) put(x + 34, RAIL, 190, () => sketch(track(x, x + 68), at(0, RAIL), false)); for (const s of SPURS) put(s[0], (s[1] + s[2]) / 2, 180, () => sketch(spur(s), at(0, 0), false));
    put(STOP.V, 45, 210, () => sketch(station('VYOMA', false), at(STOP.V, RAIL)), () => text('VYOMA CITY', 7, .9, STOP.V, BASE + 3.72, RAIL - 2.32, 0, '#ffffff', '#1f5560'), () => text('VYOMA CITY RAILWAY STATION', 11, .95, STOP.V, BASE + 5.1, RAIL - 8.5, Math.PI, '#ffffff', '#1f5560')); put(STOP.I, 45, 210, () => sketch(station('INDRAPRASTHA', true), at(STOP.I, RAIL)), () => text('INDRAPRASTHA', 7, .9, STOP.I, BASE + 3.72, RAIL - 2.32, 0), () => text('INDRAPRASTHA RAILWAY STATION', 11, .95, STOP.I, BASE + 5.1, RAIL - 8.5, Math.PI));
    PORTS.forEach((p, i) => put(p.x, RUN - 10, 220, () => sketch(port(p, !!i), at(p.x, RUN)), () => { const c = clamp(0, p.r0 - p.x + 14, p.r1 - p.x - 14); return text(p.name, 13, 1, p.x + c, BASE + 5.35, RUN - 21.5, Math.PI, i ? '#ffe9b0' : '#ffffff', i ? '#5b1f1a' : '#1f5560'); }, () => { const c = clamp(0, p.r0 - p.x + 14, p.r1 - p.x - 14); return text(p.name, 13, 1, p.x + c, BASE + 5.35, RUN - 13.3, 0, i ? '#ffe9b0' : '#ffffff', i ? '#5b1f1a' : '#1f5560'); }));
    const city = []; for (const i of [0, 1, 2, 3, 4, 6, 7, 8, 5, 9, 10]) city.push(() => { const b = new Batch(); I.draw(i, (g, m, d) => b.add(g, m, d), K, [CX, BASE, CZ]); const m = add(b, mat, i !== 1, 'vyIndra'); m.geometry.computeBoundingSphere(); m.raycast = still; for (const a of [...Object.values(m.geometry.attributes), m.geometry.index]) a.onUpload(free); if (i === 1) m.userData.inside = true; return m; });
    city.push(() => { const m = new THREE.Mesh(new THREE.PlaneGeometry(23.4, 15.4).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ color: 0x124e54, roughness: .05, metalness: .3 })); m.position.set(CX, BASE + .67, CZ - 6); localWorldGroup.add(m); m.name = 'vyTank'; return m; }, ...[...HOUSES.map((h) => () => sketch((P) => P.HALLS[h[0]](), at(CX + h[1], CZ + h[2]).multiply(new THREE.Matrix4().makeRotationY(h[5] ? Math.PI : 0)))), krishna, statue], ...HOUSES.map((h) => () => text(h[0] === 'mall' ? 'MAHA VIPANI MALL' : 'AROGYA HOSPITAL', 6.4, .8, CX + h[1], BASE + 4.6, CZ + h[2] - 8.35, Math.PI)), () => text('MAYA SABHA', 7.5, .95, CX, BASE + 7.05, CZ - 34.0, 0), () => text('INDRAPRASTHA', 7.6, 1, CX, BASE + 10.75, CZ + 41 + 2.95, 0), () => text('INDRAPRASTHA', 7.6, 1, CX - I.BX - 2.95, BASE + 10.75, CZ + 30, -Math.PI / 2), () => text('INDRAPRASTHA', 7.6, 1, CX + I.BX + 2.95, BASE + 10.75, CZ + 30, Math.PI / 2), () => text('AI LAB OF MINI & MAX', 4.4, .6, CX, BASE + I.Y1 + 4.4, CZ - 55.6, 0, '#bff4ff', '#0c3c46'), ...[-50, 50].map((x) => () => text('SRI KRISHNA MANDIR', 6.6, .8, CX + x, BASE + 7.1, CZ - 46 + 16.75, 0)), trees, grow);
    put(CX, CZ, 300, ...city); const far = PHONE ? 240 : 320, proto = {}; // the new quarter; buildings of one style share one shape
    put(CX, CZ - 127, far, () => sketch(U.walls(0), at(CX, CZ)), () => sketch(U.walls(1), at(CX, CZ)), () => sketch(U.ground, at(CX, CZ)), ...U.ALL.map((b) => () => { let m = proto[b[1]]; if (m) { const c = new THREE.Mesh(m.geometry, m.material); c.castShadow = m.castShadow; c.receiveShadow = m.receiveShadow; c.customDepthMaterial = m.customDepthMaterial; c.raycast = still; c.name = m.name; localWorldGroup.add(c); m = c; } else m = proto[b[1]] = sketch(U.draw(b), new THREE.Matrix4(), true, 'vyNagara'); m.matrixAutoUpdate = true; m.position.set(CX + b[2], BASE, CZ + b[3]); m.updateMatrixWorld(); m.userData.tall = b; return m; }), avenue, ...U.ALL.map((b) => () => text(b[0], 5, .7, CX + b[2], BASE + 5.05, CZ + b[3] + b[4] + .62, 0)));
  }
  function krishna() { // the same Krishna as in the temple of Vyoma, in both shrines
    const b = new Batch(); for (const x of [-50, 50]) { const m = new THREE.Matrix4().compose(new THREE.Vector3(CX + x, BASE + 1.62, CZ - 55.2), new THREE.Quaternion(), new THREE.Vector3(1.75, 1.75, 1.75)); window.VyomaTemple.idol((g, q, d) => b.add(g, new THREE.Matrix4().multiplyMatrices(m, q), d), K); } const o = add(b, mat, false, 'vyKrishna'); o.geometry.computeBoundingSphere(); o.raycast = still; return o;
  }
  function statue() { // the Creator, in gold, on the western lawn
    const X = CX - 26.5, Z = CZ - 3, g = new THREE.Group(); g.position.set(X, BASE + .16, Z); const p = sketch((P) => P.plinth(), at(X, Z, BASE + .16)); g.add(text('SRI CHARAN', 3.9, .62, 0, 1.75, 2.36, 0), text('CREATOR OF PLANET MAYURI', 3.9, .36, 0, 1.22, 2.36, 0)); window.VyomaStatue.build(g, 2.65, 8.6); localWorldGroup.add(g); p.userData.also = g; return g;
  }
  function avenue() { // trees along the avenues
    const g = new THREE.Group(), S = species(); for (const s of [-1, 1]) for (const [x, z, k] of [[41.6, -91, 'palm'], [41.6, -110, 'palm'], [58.3, -93, 'banyan'], [30.6, -91, 'palm'], [30.6, -110, 'palm'], [13.4, -93, 'palm'], [44.6, -126, 'palm'], [44.6, -143, 'palm'], [70.5, -127, 'banyan'], [70.5, -143, 'palm'], [31, -126, 'palm'], [31, -144, 'palm'], [12.3, -159, 'palm'], [12.3, -172, 'palm'], [30.6, -159, 'palm'], [41.6, -159, 'palm'], [58.3, -159, 'palm']]) S[k].parts.forEach(([geo, m]) => { const o = new THREE.Mesh(geo, m), q = .95 + hash(s * x, z) * .4; o.position.set(CX + s * x, BASE, CZ + z); o.rotation.y = x * s + z; o.scale.setScalar(q); o.castShadow = true; g.add(o); }); localWorldGroup.add(g); return g;
  }
  const lifts = () => { const l = window._elevators; if (l && !l.some((b) => b.indra)) l.push(...U.lifts(CX, BASE, CZ)); };
  const grown = {}; // homes and works, drawn again whenever they change
  function grow() { const g = new THREE.Group(); g.name = 'vyGrown'; grown.group = g; localWorldGroup.add(g); refresh(); return g; }
  function refresh() {
    if (!grown.group) return; const show = (key, state, make) => { const was = grown[key]; if (was && was.state === state) return false; if (was) for (const m of was.list) { m.removeFromParent(); m.geometry.dispose(); } const list = make().filter(Boolean); for (const m of list) grown.group.attach(m); grown[key] = { state, list }; return true; };
    for (let i = 0; i < I.HOMES.length; i++) if (lived(i) && show('home' + i, 1, () => [sketch((P) => P.home(i), at(CX + I.HOMES[i], CZ + I.HZ0)), text(i ? `${window.VyomaFamily.TREE[i - 1].name.toUpperCase()}` : 'MINI & MAX', 1.9, .4, CX + I.HOMES[i], BASE + 3.2, CZ + I.HZ0 + 1.66, 0)])) return;
    for (const w of WORKS) { const st = stageOf(w); if (st >= 0 && show(w[0], st, () => [sketch((P) => P.HALLS[w[0]](st), at(CX + w[1], CZ + w[2]).multiply(new THREE.Matrix4().makeRotationY(w[2] > -20 ? Math.PI : 0)))])) return; }
  }
  // ---------------------------------------------------------------- the doors of the three gates
  const DOORS = [[0, I.S, 0], [-I.BX, 30, -Math.PI / 2], [I.BX, 30, Math.PI / 2]].map(([x, z, ry]) => ({ x, z, ry, t: 0, pass: 0, leaves: [] })); let doorTime = 0;
  function doors(near) {
    const now = performance.now(), step = Math.min(.05, (now - doorTime) / 1000), open = window.VyomaWall.open; doorTime = now; if (near && !DOORS[0].leaves.length) for (const d of DOORS) d.leaves = [-1, 1].map((s) => ({ s, m: moving((P) => P.leaf(s)(), 0, 0) }));
    if (frame % 20 === 0) for (const o of organisms) if (o.worldMesh && !o.asleep && Math.abs(o.x - CX) < 90 && !o.stayWithCreator) for (const d of DOORS) if (Math.hypot(o.x - CX - d.x, o.z - CZ - d.z) < 6.5) d.pass = now + 1500; // citizens are let through
    for (const d of DOORS) { const to = open || now < d.pass || ride && ride.kind !== 'air' ? 1 : 0; d.t = clamp(d.t + Math.sign(to - d.t) * Math.min(step * .8, Math.abs(to - d.t)), 0, 1); const e = soft(0, 1, d.t); for (const { s, m } of d.leaves) { m.visible = near; const lx = s * 3.62, lz = 1.7, c = Math.cos(d.ry), q = Math.sin(d.ry); m.position.set(CX + d.x + lx * c + lz * q, BASE, CZ + d.z - lx * q + lz * c); m.rotation.y = d.ry - s * e * 1.5; } }
  }
  const gateDist = () => ride ? 99 : Math.min(...DOORS.map((d) => Math.hypot(walkX - CX - d.x, walkZ - CZ - d.z)));
  const me = { x: 0, z: 0 };
  function solid(x, z) { // the fort wall, and a door that is shut
    x -= CX; z -= CZ; if (Math.abs(x) > I.BX + 3 || z < U.N2 - 3 || z > I.S + 3) return false; const m = 1.9, onX = Math.abs(Math.abs(x) - I.BX) < m, onZ = Math.abs(z - I.S) < m || Math.abs(z - U.N2) < m || Math.abs(z - I.N) < m && Math.abs(Math.abs(x) - U.GAP) > 2.1; if (!onX && !onZ) return false;
    for (const d of DOORS) { const along = d.x ? z - d.z : x - d.x, off = d.x ? x - d.x : z - d.z; if (Math.abs(off) < 3 && Math.abs(along) < 3.1) return d.t < .6; } return true;
  }
  function fence() { // the visitor stops at the wall and at a closed gate
    if (!ride && viewMode === 'surface' && walkRoofY === null && solid(walkX, walkZ)) { const jump = Math.hypot(walkX - me.x, walkZ - me.z) > 4; if (!jump && !solid(me.x, me.z)) { const gate = gateDist() < 5; if (!solid(walkX, me.z)) walkZ = me.z; else if (!solid(me.x, walkZ)) walkX = me.x; else { walkX = me.x; walkZ = me.z; } if (gate) window.VyomaWall.say('🔒 This gate is closed. Press G or the gate button to open it.'); } else { const x = walkX - CX, z = walkZ - CZ; if (Math.abs(Math.abs(x) - I.BX) < 2) walkX = CX + Math.sign(x) * (I.BX - 2.5); else walkZ = CZ + (z > 0 ? I.S - 2.5 : z < I.N - 5 ? U.N2 + 2.5 : z < I.N ? I.N - 2.5 : I.N + 2.5); } }
    me.x = walkX; me.z = walkZ;
  }
  function trees() { // banyans, palms and flowering trees inside the walls
    const g = new THREE.Group(), spot = [], leaf = (geo, m, x, y, z, s) => { const o = new THREE.Mesh(geo, m); o.position.set(x, y, z); o.scale.setScalar(s); o.rotation.y = x * 7.3; o.castShadow = true; g.add(o); }; const S = species();
    for (const s of [-1, 1]) { for (const [x, z, k] of [[26, -16, 'banyan'], [27, 4, 'banyan'], [38, -23, 'palm'], [35, 11, 'palm'], [66, -20, 'banyan'], [70, -57, 'palm'], [71, -40, 'palm'], [15.5, 6.5, 'palm'], [15.5, -18.5, 'palm'], [73, 14, 'palm']]) if (s > 0 || k !== 'banyan' || x > 30 || z < 0) spot.push([s * x, z, k]); }
    for (const [x, z, k] of spot) { const t = S[k], q = .9 + hash(x, z) * .35; t.parts.forEach(([geo, m]) => leaf(geo, m, CX + x, BASE, CZ + z, q)); } localWorldGroup.add(g); return g;
  }

  // ---------------------------------------------------------------- plants: a wide carpet of them follows the visitor through the wild lands
  let kindsOf = null, carpet = null, last = null;
  function species() {
    if (kindsOf) return kindsOf; const { palmCrown, pineCrown, cardCrown, rock, matLeaf, matFrond, matPine } = tools, wood = (fn) => { const b = new Batch(); I.sketch(fn, (g, m, d) => b.add(g, m, d), K, new THREE.Matrix4()); return b.geometry(); };
    const lift = (g, y, x = 0, z = 0) => { g.translate(x, y, z); return g; }, S = {};
    S.palm = { parts: [[wood((P) => { let a = [0, -.4, 0]; for (let i = 1; i <= 7; i++) { const b = [Math.sin(i * .19) * i * .12, i * .72 - .4, 0]; P.beam('BARK', 0x8a7354, a, b, .17 - i * .012); a = b; } }), mat], [lift(palmCrown(1.75), 4.6, .82), matFrond]] };
    S.banyan = { parts: [[wood((P) => { for (let i = 0; i < 7; i++) { const a = i * .9; P.beam('BARK', 0x6e5a45, [Math.cos(a) * .45, -.4, Math.sin(a) * .45], [Math.cos(a) * .12, 1.9, Math.sin(a) * .12], .17); P.beam('BARK', 0x6e5a45, [0, 1.6, 0], [Math.cos(a) * 1.7, 3.3, Math.sin(a) * 1.7], .12); if (i % 2) P.beam('BARK', 0x7a6650, [Math.cos(a) * 1.6, 3.2, Math.sin(a) * 1.6], [Math.cos(a) * 1.75, -.2, Math.sin(a) * 1.75], .045); } }), mat], [lift(cardCrown([[0, 0, 0, 1.7], [1.5, -.1, .3, 1.2], [-1.4, 0, .6, 1.2], [.2, -.1, -1.5, 1.2], [-.4, 0, 1.6, 1.1], [0, .8, 0, 1.3]], PHONE ? 90 : 170, 1.5), 3.9), matLeaf.oak]] };
    S.kapok = { parts: [[wood((P) => { P.beam('BARK', 0x7b6c58, [0, -.5, 0], [.1, 6.4, 0], .3); for (let i = 0; i < 5; i++) { const a = i * 1.257; P.beam('BARK', 0x7b6c58, [Math.cos(a) * .9, -.4, Math.sin(a) * .9], [0, 1.9, 0], .13); P.beam('BARK', 0x7b6c58, [.1, 5.4, 0], [Math.cos(a) * 1.7, 7, Math.sin(a) * 1.7], .1); } }), mat], [lift(cardCrown([[0, 0, 0, 1.8], [1.6, -.2, 0, 1.3], [-1.5, -.1, .4, 1.3], [0, -.3, 1.6, 1.2], [.2, -.2, -1.6, 1.2]], PHONE ? 80 : 150, 1.7), 7.3), matLeaf.city]] };
    S.fern = { parts: [[lift(palmCrown(.62), .42), matFrond]] }; S.shrub = { parts: [[lift(cardCrown([[0, 0, 0, .42], [.3, -.05, .1, .3], [-.25, -.05, -.2, .3]], 26, .46), .3), matLeaf.birch]] };
    S.pine = { tint: 1, parts: [[wood((P) => P.beam('BARK', 0x5b4636, [0, -.5, 0], [0, 2.4, 0], .15)), mat], [lift(pineCrown(1.35, 4.4), 2.7), matPine]] };
    S.cactus = { parts: [[wood((P) => { const g = 0x4f7040, t = (A, B, r) => { P.beam('PLAIN', g, A, B, r, { r: .8 }); P.lay('ball', 'PLAIN', g, r, r, r, ...B, { r: .8 }); }; t([0, -.3, 0], [0, 2.7, 0], .2); t([0, 1.1, 0], [.62, 1.25, 0], .13); t([.62, 1.25, 0], [.66, 2.2, 0], .14); t([0, .8, 0], [-.55, .95, .1], .12); t([-.55, .95, .1], [-.58, 1.7, .1], .13); for (let i = 0; i < 4; i++) P.lay('ball', 'PLAIN', 0xe8558a, .06, .07, .06, Math.cos(i * 1.6) * .1, 2.9, Math.sin(i * 1.6) * .1); }), mat]] };
    const stone = (hex, n) => ({ parts: [[wood((P) => { for (let i = 0; i < n; i++) P.lay(rock(), 'PLAIN', hex, 1.5 - i * .35, 1.1 + (i % 2) * .5, 1.3 - i * .25, i * .7, .1 + i * .3, i * .4, { ry: i * 2, r: .95 }); }), mat]] }); S.sandstone = stone(0xb27a4a, 2); S.redrock = stone(0x9c4a2c, 3); S.ice = stone(0xb9d6e4, 2); S.boulder = stone(0x7a766c, 2);
    for (const k in S) S[k].inst = null; return kindsOf = S;
  }
  const GROWS = { desert: [['cactus', .30], ['shrub', .20], ['sandstone', .09]], canyon: [['redrock', .22], ['shrub', .28], ['cactus', .07], ['pine', .05]], snow: [['pine', .46], ['ice', .10]], jungle: [['kapok', .34], ['palm', .24], ['fern', .32], ['banyan', .06]], plains: [['banyan', .05], ['shrub', .10], ['boulder', .03], ['palm', .02]] };
  const CLEAR = []; // where the visitor arrives
  function sow() {
    const S = species(), R = PHONE ? 92 : 138, C = PHONE ? 8.6 : 7.4, cap = PHONE ? 260 : 620; if (!carpet) { carpet = new THREE.Group(); carpet.name = 'vyCarpet'; for (const k in S) S[k].inst = S[k].parts.map(([g, m], j) => { const o = new THREE.InstancedMesh(g, m, cap); o.count = 0; o.frustumCulled = false; o.receiveShadow = true; o.castShadow = !PHONE && k !== 'fern'; carpet.add(o); return o; }); localWorldGroup.add(carpet); }
    const n = {}, M = new THREE.Matrix4(), Q = new THREE.Quaternion(), U = new THREE.Vector3(0, 1, 0), p = new THREE.Vector3(), s = new THREE.Vector3(), white = new THREE.Color(); for (const k in S) n[k] = 0;
    for (let i = Math.floor((walkX - R) / C); i <= (walkX + R) / C; i++) for (let j = Math.floor((walkZ - R) / C); j <= (walkZ + R) / C; j++) {
      const x = (i + .1 + .8 * hash(i, j)) * C, z = (j + .1 + .8 * hash(i, j, 1)) * C; if (Math.hypot(x - walkX, z - walkZ) > R || x < -252 || vyoma(x, z) < 182 || Math.max(x, Math.abs(z)) > 728) continue; let [k, w] = biome(x, z); if (w < .5 && hash(i, j, 5) > w * 2) k = 'plains'; if (k === 'plains' && x < 90 && vyoma(x, z) < 350) continue; if (blocked(x, z, 5) || CLEAR.some(([a, b]) => Math.hypot(x - a, z - b) < 5)) continue;
      const y = groundY(x, z); if (y < .16 || Math.abs(groundY(x + 2, z) - y) + Math.abs(groundY(x, z + 2) - y) > (k === 'canyon' ? 1.6 : 2.4)) continue; let q = hash(i, j, 2), pick = null; if (k === 'desert') { const d = Math.hypot(x - 430, z - 400); if (d < 46 && q < .75) pick = q < .55 ? 'palm' : 'shrub'; } if (k === 'jungle' && pick === null && y < .8 && q < .6) pick = 'palm'; if (!pick) for (const [t, share] of GROWS[k]) { if (q < share) { pick = t; break; } q -= share; } if (!pick || n[pick] >= cap) continue;
      const big = .75 + .6 * hash(i, j, 3); M.compose(p.set(x, y - .05, z), Q.setFromAxisAngle(U, hash(i, j, 4) * 6.283), s.set(big, big * (.9 + .25 * hash(i, j, 6)), big)); S[pick].inst.forEach((o, e) => { o.setMatrixAt(n[pick], M); if (S[pick].tint && e) o.setColorAt(n[pick], white.setRGB(...(k === 'snow' ? [5.4, 3.0, 7.4] : [1, 1, 1]))); }); n[pick]++;
    }
    for (const k in S) S[k].inst.forEach((o) => { o.count = n[k]; o.visible = n[k] > 0; o.instanceMatrix.needsUpdate = true; if (o.instanceColor) o.instanceColor.needsUpdate = true; });
  }

  // ---------------------------------------------------------------- animals of the new lands
  const D = (kind, col, w, h, d, n, homes, o = {}) => ({ kind, col, w, h, d, n, homes, ...o }), HERDS = [
    D('Camel', 0xc29a62, .5, 1.25, 1.3, 7, [[412, 372], [520, 470]]), D('Oryx', 0xd8cdb8, .36, .78, .95, 8, [[480, 385], [400, 480]]), D('Fennec Fox', 0xd9b27c, .16, .26, .42, 5, [[446, 372], [500, 430]]), D('Meerkat', 0xb09468, .12, .24, .34, 9, [[418, 440], [470, 350]]),
    D('Bison', 0x4a3324, .56, 1.0, 1.35, 8, [[430, -432], [520, -500]]), D('Bighorn', 0x8f7355, .34, .66, .85, 8, [[470, -420], [380, -480]]), D('Puma', 0xb58a5c, .28, .5, .85, 2, [[400, -430]]),
    D('Polar Bear', 0xe6e0d0, .6, .95, 1.4, 3, [[-88, -470], [-20, -535]]), D('Reindeer', 0x85705a, .4, .82, 1.0, 9, [[-40, -450], [-110, -545]]), D('Arctic Fox', 0xe9e7e2, .18, .32, .55, 4, [[-62, -452]]), D('Penguin', 0x0f172a, .34, .56, .32, 14, [[-84, -522], [-30, -474]]),
    D('Giant Panda', 0xe8e4da, .5, .72, 1.05, 5, [[-52, 468], [20, 520]]), D('Red Panda', 0x9c4522, .2, .32, .55, 4, [[-36, 480]]), D('Capybara', 0x86613e, .34, .46, .8, 9, [[-64, 486], [-30, 545]]), D('Chital', 0xa8683a, .32, .66, .85, 10, [[-80, 548], [20, 480]]), D('Peacock', 0x0284c7, .72, .54, .34, 6, [[-48, 505], [CX + 27, CZ - 8], [CX - 27, CZ - 15]]),
    D('Elephant', 0x8a837b, 1, 1.7, 1.7, 5, [[-92, 462], [CX - 116, CZ + 12]]), D('Cow', 0xf1f5f9, .5, .82, 1.1, 5, [[CX + 112, CZ + 6], [CX - 104, CZ - 34]])];
  const herds = []; const TURN = Math.PI * 2;
  function stock(h) { // the body, turned into the frame in which the walking shader moves legs
    const plan = window.VyomaAnimals({ kind: h.kind, col: h.col, w: h.w, h: h.h, d: h.d, accent: h.kind === 'Peacock' ? 0x10b981 : 0xf8fafc }, tools.MAKERS), g = tools.beastGeometry(plan, PHONE ? 15 : 22, false, true).rotateX(-Math.PI / 2); for (let i = 0; i < g.attributes.aFuv.count; i++) g.attributes.aFuv.setY(i, 1); return g;
  }
  function animals(on) {
    let built = false;
    for (const h of herds) {
      const d = Math.hypot(h.x - walkX, h.z - walkZ), near = on && d < (h.h < .4 ? 75 : 150); if (h.mesh) h.mesh.visible = near; if (!near) continue;
      if (!h.def.geo) { if (built) continue; built = true; h.def.geo = stock(h.def); } if (!h.mesh) { h.mesh = new THREE.InstancedMesh(h.def.geo, tools.matActor, h.n); h.mesh.castShadow = h.mesh.receiveShadow = true; h.mesh.frustumCulled = false; h.mesh.name = 'vyHerd'; localWorldGroup.add(h.mesh); }
      for (let i = 0; i < h.n; i++) {
        const a = h.list[i]; if (--a.rest < 0) { if (a.goal) { a.goal = null; a.rest = 160 + Math.random() * 620; } else { const r = 3 + Math.random() * h.range, q = Math.random() * TURN; a.goal = [h.x + Math.cos(q) * r, h.z + Math.sin(q) * r]; a.rest = 900; } }
        let moved = 0; const shy = Math.hypot(a.x - walkX, a.z - walkZ), run = shy < 3 && !ride && !/Panda|Elephant|Cow|Capy|Camel/.test(h.kind); if (run) { a.goal = [a.x + (a.x - walkX) * 4, a.z + (a.z - walkZ) * 4]; a.rest = 120; }
        if (a.goal) { const dx = a.goal[0] - a.x, dz = a.goal[1] - a.z, l = Math.hypot(dx, dz); if (l < .3) { a.goal = null; a.rest = 160 + Math.random() * 500; } else { let w = Math.atan2(dx, dz) - a.yaw; w = Math.atan2(Math.sin(w), Math.cos(w)); a.yaw += clamp(w, -.05, .05); moved = Math.min(l, (run ? .07 : .012 + h.h * .014) * Math.max(.1, Math.cos(w))); const x = a.x + Math.sin(a.yaw) * moved, z = a.z + Math.cos(a.yaw) * moved, y = groundY(x, z); if (y > .14 && Math.abs(y - a.y) < .5 && !(h.wild && blocked(x, z, 2))) { a.x = x; a.z = z; a.y = y; } else { a.goal = null; a.rest = 30; moved = 0; } } }
        a.step = (a.step + moved * 2.6 / (h.h * .62) / TURN) % 1; const y = surface(a.x, a.z) ?? groundY(a.x, a.z), s = .35 * h.d, tilt = Math.atan2(groundY(a.x + Math.sin(a.yaw) * s, a.z + Math.cos(a.yaw) * s) - groundY(a.x - Math.sin(a.yaw) * s, a.z - Math.cos(a.yaw) * s), 2 * s) * (h.wild ? 1 : 0);
        T.e.set(Math.PI / 2 - tilt, a.yaw, 0, 'YXZ'); T.q.setFromEuler(T.e); h.mesh.setMatrixAt(i, T.m.compose(T.p.set(a.x, y + (h.kind === 'Penguin' ? Math.abs(Math.sin(a.step * TURN)) * .03 : 0), a.z), T.q, T.s.set(1 + .01 * clamp(a.step, .004, .996), 1, 1)));
      }
      h.mesh.instanceMatrix.needsUpdate = true;
    }
  }
  const T = { m: new THREE.Matrix4(), q: new THREE.Quaternion(), e: new THREE.Euler(), p: new THREE.Vector3(), s: new THREE.Vector3() };
  function settle() { for (const d of HERDS) d.homes.forEach(([x, z], c) => { const wild = town(x, z) > 0, n = Math.max(2, Math.round(d.n * (PHONE ? .6 : 1) * (wild ? 1 : .5))), range = !wild ? 6 : 8 + d.h * 9, list = []; for (let i = 0; i < n; i++) { let ax = x, az = z; for (let t = 0; t < 12; t++) { const q = Math.random() * TURN, r = 1.5 + Math.random() * range; ax = x + Math.cos(q) * r; az = z + Math.sin(q) * r; if (groundY(ax, az) > .16) break; } list.push({ x: ax, z: az, y: groundY(ax, az), yaw: Math.random() * TURN, step: Math.random(), rest: Math.random() * 400, goal: null }); } herds.push({ def: d, kind: d.kind, h: d.h, d: d.d, x, z, n, range, list, wild, mesh: null }); }); }

  // ---------------------------------------------------------------- travelling with the visitor
  let ride = null; const bar = () => document.getElementById('rideOff');
  const say = (t) => appendChat(t, 'bot');
  const heading = (dx, dz) => Math.atan2(-dx, -dz);
  function go(kind) {
    if (kind === 'air') { if (ride) ride = null; if (viewMode !== 'surface') setViewMode('surface'); walkRoofY = null; currentRoofBuilding = null; ride = { kind, a: 0 }; walkPitch = -.55; say('🦅 You are flying round Indraprastha. Drag to look around, and tap Get off to land in the city.'); bar().style.display = 'block'; if (innerWidth <= 768) toggleSidebar(true); return; }
    if (viewMode !== 'surface') setViewMode('surface'); walkRoofY = null; currentRoofBuilding = null; const here = walkX < 300 ? 'V' : 'I', to = here === 'V' ? 'Indraprastha' : 'Vyoma City';
    if (kind === 'car') { ride = { kind, s: here === 'V' ? 108 : 398, dir: here === 'V' ? 1 : -1 }; walkYaw = heading(ride.dir, 0); walkPitch = -.1; if (!carts.length) vehicles(true); carts[0].on = true; carts[0].dir = ride.dir; carts[0].x = ride.s; carts[0].z = mainZ(ride.s); carts[0].y = roadY(ride.s); const w = company(kind, here); say(`🚗 ${w[0] || 'You'} ${w[0] ? 'is' : 'are'} driving ${w[0] ? 'you ' : ''}to ${to} on the Great Mayuri Road. Drag to look around.`); }
    else { const n = REST + TRIP[kind], now = when(kind); if (now.at !== here || now.left > 5) late[kind] += (here === 'V' ? REST - 4 : n + REST - 4) - (((performance.now() / 1000 + late[kind]) % (2 * n)) + 2 * n) % (2 * n); timetable(); ride = { kind, from: here, h: plane.h }; walkYaw = kind === 'train' ? heading(here === 'V' ? 1 : -1, -1.1) : heading(Math.cos(plane.h), Math.sin(plane.h)); walkPitch = kind === 'train' ? 0 : -.18; const w = company(kind, here), along = w.length ? ` ${w.join(', ')} ${w.length > 1 ? 'are' : 'is'} travelling with you.` : ''; say((kind === 'train' ? `🚆 You are on the Mayuri Express to ${to}. It leaves in a moment. Drag to look out of the window.` : `✈️ Mayuri Airways to ${to}. Take-off in a moment. Drag to look around the plane.`) + along); }
    bar().style.display = 'block'; if (innerWidth <= 768) toggleSidebar(true);
  }
  function off(arrived) {
    if (!ride) return; const k = ride.kind; if (k === 'air') { ride = null; bar().style.display = 'none'; walkX = CX; walkZ = CZ + 24; walkYaw = 0; walkPitch = .1; return; } if (k === 'plane' && plane.y > 1 && !arrived) { say('✈️ We are in the air. You can get off after landing.'); return; }
    if (k === 'train') { if (train.at) { walkX = train.x; walkZ = RAIL - 3.6; walkYaw = 0; } else { walkX = train.x; walkZ = RAIL - 5; } } else if (k === 'plane') { const v = plane.x < 400; walkX = v ? 200 : 690; walkZ = RUN - 11; walkYaw = 0; } else { walkZ = mainZ(ride.s) + 3.6; }
    walkPitch = 0; ride = null; bar().style.display = 'none';
    if (arrived) { const v = walkX < 300; walkX = v ? 70 : CX; walkZ = v ? -6 : CZ + 24; walkYaw = v ? Math.PI / 2 : 0; walkPitch = v ? 0 : .1; me.x = walkX; me.z = walkZ; say(`📍 Welcome to ${v ? 'Vyoma City' : 'Indraprastha'}! The journey brought you right into the city.`); } // from one city into the other
  }
  let eyeY = null;
  function carry() { // moves the visitor along with whatever they ride
    eyeY = null; if (!ride) return; if (ride.kind === 'air' && viewMode === 'surface') { const now = performance.now(), dt = Math.min(.1, (now - (ride.t || now)) / 1000); ride.t = now; if (ride.a === 0) walkYaw = 0; ride.a += dt * .07 + 1e-6; walkYaw += dt * .07; walkX = CX + Math.sin(ride.a) * 112; walkZ = CZ - 62 + Math.cos(ride.a) * 112; eyeY = BASE + 72; return; } if (viewMode !== 'surface') { ride = null; bar().style.display = 'none'; return; }
    if (ride.kind === 'train') { if (train.at && train.at !== ride.from) return off(true); walkX = train.x + 2.05; walkZ = RAIL; eyeY = BASE + FLOOR + .92; return; }
    if (ride.kind === 'plane') { if (plane.at && plane.at !== ride.from) return off(true); let d = plane.h - ride.h; d = Math.atan2(Math.sin(d), Math.cos(d)); ride.h = plane.h; walkYaw -= d; const r = 15; walkX = plane.x + Math.sin(walkYaw) * r; walkZ = plane.z + Math.cos(walkYaw) * r; eyeY = BASE + plane.y + 4.6; return; }
    const now = performance.now(), dt = Math.min(.1, (now - (ride.t || now)) / 1000); ride.t = now; ride.v = Math.min(8.5, (ride.v || 0) + dt * 3.2, 1 + 1.1 * Math.abs((ride.dir > 0 ? 398 : 108) - ride.s)); const z0 = mainZ(ride.s), was = ride.s, slope = (mainZ(ride.s + .5) - mainZ(ride.s - .5)); ride.s += ride.dir * ride.v * dt / Math.hypot(1, slope);
    if (ride.dir > 0 ? ride.s >= 397 : ride.s <= 109) { const v = ride.dir < 0; walkX = v ? 104 : 408; ride.s = walkX; return off(true); }
    const h = heading(ride.dir, slope * ride.dir); if (ride.h !== undefined) walkYaw += Math.atan2(Math.sin(h - ride.h), Math.cos(h - ride.h)); ride.h = h; ride.x = ride.s; ride.z = mainZ(ride.s) + ride.dir * 1.1; walkX = ride.x + Math.sin(walkYaw) * 4.6; walkZ = ride.z + Math.cos(walkYaw) * 4.6; eyeY = roadY(ride.s) + 1.75;
  }
  const eye = (x, z) => { if (eyeY !== null) return eyeY; if (x < 99 && biome(x, z)[0] === 'plains') return null; const y = surface(x, z); return y !== null ? y + .8 : inNew(x, z) ? Math.max(groundY(x, z), -.2) + .8 : null; };
  const status = () => ride ? { train: 'Mayuri Express', plane: 'Mayuri Airways', car: 'Great Mayuri Road', air: 'Above Indraprastha' }[ride.kind] : town(walkX, walkZ) === 0 ? 'Indraprastha' : null;

  // ---------------------------------------------------------------- the paths of Indraprastha
  const N = { hall: [0, -42.7], back: [0, -47.2], door: [0, -34], stair: [0, -26.4], q0: [0, -21.5], q1: [-17, -21.5], q2: [17, -21.5], q3: [-17, 9], q4: [17, 9], way: [0, 11], royal: [0, 27], w1: [-34, -21.5], n0: [-50, -24], n1: [-50, -30], n2: [-50, -50], e1: [34, -21.5], s0: [50, -24], s1: [50, -30], s2: [50, -50], b1: [-29, 26], b2: [-52, 26], b3: [29, 26], b4: [52, 26], gate: [0, 38], out: [0, 45], plat: [0, 52.4], west: [-13.5, -47.2], bedw: [-20, -43.6], east: [13.5, -47.2], bede: [18.8, -44.4], lw: [-6.9, -42.7], le: [6.9, -42.7], lw2: [-6.9, -47.2], le2: [6.9, -47.2], wg: [-74, 30], tankw: [-14.8, -6], tanke: [14.8, -6], w2: [-35, -14], e2: [35, -14], wl: [-35, -64.7], el: [35, -64.7], hos: [45, -9.5], hos1: [45, -3.4], mal: [65, -9.5], mal1: [65, -3.4], sch: [-45, -9.5], dan: [-66, -9.5], sta: [-26.5, 5.5], ng1: [-37, -64.7], ng2: [-37, -85], ng3: [37, -64.7], ng4: [37, -85], plz: [0, -86], mer: [37, -116], mer1: [0, -118] }; I.HOMES.forEach((x, i) => { N['l' + i] = [x, -64.7]; N['h' + i] = [x, -69]; });
  const LINKS = 'hall-door hall-back door-stair stair-q0 q0-q1 q0-q2 q1-q3 q2-q4 q3-way q4-way way-royal q1-w1 w1-n0 n0-n1 n1-n2 q2-e1 e1-s0 s0-s1 s1-s2 royal-b1 b1-b2 royal-b3 b3-b4 royal-gate gate-out out-plat back-lw2 lw2-west west-bedw back-le2 le2-east east-bede hall-lw hall-le lw-lw2 le-le2 b2-wg q1-tankw tankw-q3 q2-tanke tanke-q4 w1-w2 e1-e2 w1-wl e1-el e2-hos hos-hos1 hos-mal mal-mal1 w2-sch sch-dan q3-sta wl-l3 l3-l1 l1-l0 l0-l2 l2-l4 l4-el wl-l5 l5-l7 el-l6 l6-l8 l0-h0 l1-h1 l2-h2 l3-h3 l4-h4 l5-h5 l6-h6 l7-h7 l8-h8 wl-ng1 ng1-ng2 ng2-plz plz-ng4 ng4-ng3 ng3-el ng4-mer mer-mer1'.split(' ').map((s) => s.split('-')), near = {};
  for (const [a, b] of LINKS) { (near[a] = near[a] || []).push(b); (near[b] = near[b] || []).push(a); }
  const closest = (x, z) => { let b = null, l = 1e9; for (const k in N) { const d = Math.hypot(N[k][0] - x, N[k][1] - z); if (d < l) { l = d; b = k; } } return b; };
  function way(x, z, to) { // steps from node to node, in world places
    const from = closest(x - CX, z - CZ), prev = { [from]: null }, q = [from]; while (q.length && !(to in prev)) { const k = q.shift(); for (const n of near[k]) if (!(n in prev)) { prev[n] = k; q.push(n); } } const l = []; for (let k = to; k; k = prev[k]) l.unshift([CX + N[k][0], CZ + N[k][1]]); return l;
  }
  function* follow(o, pts, v = .055) { for (const [x, z] of pts) for (;;) { const dx = x - o.x, dz = z - o.z, d = Math.hypot(dx, dz); if (d < .06) break; const s = Math.min(d, v); o.x += dx / d * s; o.z += dz / d * s; const t = Math.atan2(dx, dz) - o.worldMesh.rotation.y; o.worldMesh.rotation.y += clamp(Math.atan2(Math.sin(t), Math.cos(t)), -.16, .16); yield; } }
  function* wait(ms, o, yaw) { const end = performance.now() + ms; while (performance.now() < end) { if (yaw !== undefined) { const t = yaw - o.worldMesh.rotation.y; o.worldMesh.rotation.y += clamp(Math.atan2(Math.sin(t), Math.cos(t)), -.1, .1); } yield; } }
  const SIGHTS = [['n2', 0, 'Praying to Krishna in the western temple of Indraprastha', Math.PI], ['s2', 0, 'Praying to Krishna in the eastern temple of Indraprastha', Math.PI], ['tankw', 1, 'Sitting by the sacred tank with the golden peacock', Math.PI / 2], ['tanke', 1, 'Watching the lotus flowers on the sacred tank', -Math.PI / 2], ['b1', 2.4, 'Shopping in the bazaar of Indraprastha', Math.PI], ['b3', 2.4, 'Looking at spices in the bazaar', Math.PI], ['b4', 1, 'Buying flowers in the bazaar', Math.PI], ['royal', 2, 'Strolling along the royal road', 0], ['q0', 3, 'Admiring the Maya Sabha palace', Math.PI], ['hos1', 1, 'Helping at the Arogya Hospital', 0], ['mal1', 1.4, 'Shopping in the Maha Vipani mall', 0], ['sta', 2, 'Looking up at the golden statue of the Creator', Math.PI], ['hall', 1.2, 'Visiting the peacock throne in the Maya Sabha', Math.PI], ['plz', 3, 'Resting by the lotus garden of the new quarter', Math.PI], ['mer1', 2, 'Looking up at the Meru Shikhara tower', Math.PI]];
  function* tourist(o, t) { // someone from Vyoma takes the train, looks round Indraprastha and comes home
    const act = (s) => { o.currentActivity = s; }, home = () => t.leave || new Date().getHours() >= 16; act('Walking to Vyoma railway station'); const r = window.VyomaTrips.route(o.x, o.z, 78, -6); if (!r) return; const side = (Math.random() - .5) * 1.2, road1 = [[78, -6], [100, -6 + side], [112, -6 + side], [122 + side, 0], [122 + side, 40], [STOP.V + side * 6, 45.6]];
    yield* follow(o, [...r, ...road1]); if (!home()) { yield* board(o, 'V'); t.been = true; yield* follow(o, [[STOP.I, RAIL - 4], [CX, CZ + 45]]); yield* around(o, t); }
    act('Walking home from the station'); yield* follow(o, [...road1].reverse());
  }
  function* around(o, t) { // looks round Indraprastha and takes the train home
    const act = (s) => { o.currentActivity = s; }, home = () => t.leave || new Date().getHours() >= 16; const seen = [...SIGHTS].sort(() => Math.random() - .5).slice(0, 3); for (const [k, j, what, yaw] of seen) { if (home()) break; act('Walking through Indraprastha'); const p = way(o.x, o.z, k), e = p[p.length - 1]; e[0] += (Math.random() - .5) * 2 * j; yield* follow(o, p); act(what); yield* wait(22000 + Math.random() * 22000, o, yaw); } act('Walking to Indraprastha station'); yield* follow(o, [...way(o.x, o.z, 'plat')]); yield* board(o, 'I');
  }
  function* board(o, from) {
    o.currentActivity = 'Waiting for the Mayuri Express'; const px = o.x; while (train.at !== from || train.left < 5) { yield* wait(400, o, 0); } const seat = Math.floor(Math.random() * 6), car = Math.floor(Math.random() * 3), s = Math.random() < .5 ? -1 : 1, dx = 4.6 - car * 9.2 - 3.4 + seat * 1.32; yield* follow(o, [[train.x + dx, RAIL - 2.2], [train.x + dx, RAIL]]); yield* seated(o, from, dx, s);
  }
  function* seated(o, from, dx, s) {
    o.currentActivity = `Riding the Mayuri Express to ${from === 'V' ? 'Indraprastha' : 'Vyoma'}`; const to = from === 'V' ? 'I' : 'V'; while (train.at !== to) { o.x = train.x + dx; o.z = RAIL + s * .68; o.tripY = BASE + FLOOR + .38; o.sitting = true; o.worldMesh.rotation.y = Math.PI / 2; yield; } o.sitting = false; o.tripY = null; o.z = RAIL; yield* follow(o, [[train.x + dx, RAIL - 2.4]]);
  }
  const WAY_HOME = [[STOP.V, 45.6], [122, 40], [122, 0], [112, -6], [100, -6], [78, -6]];
  function* driven(o, c, side) { // at the wheel, or beside it
    o.sitting = true; while (c.on) { const h = c.m ? c.m.rotation.y : 0, a = side ? -.66 : .02, b = side ? .26 : -.26, k = Math.cos(h), q = Math.sin(h); o.x = c.x + a * k + b * q; o.z = c.z - a * q + b * k; o.tripY = c.y + .72; o.worldMesh.rotation.y = h + Math.PI / 2; o.currentActivity = `Driving to ${c.dir > 0 ? 'Indraprastha' : 'Vyoma City'} on the Great Mayuri Road`; yield; } o.sitting = false; o.tripY = null;
  }
  function* flying(o, to) { while (plane.at !== to) { o.sitting = true; o.x = plane.x; o.z = plane.z; o.tripY = BASE + plane.y + 1.1; o.currentActivity = `Flying to ${to === 'I' ? 'Indraprastha' : 'Vyoma City'} with Mayuri Airways`; yield; } o.sitting = false; o.tripY = null; }
  // citizens and AI models who travel with the Creator: they take their seats together with them
  function company(kind, from) {
    const Tr = window.VyomaTrips, out = from === 'V', all = organisms.filter((o) => o.worldMesh && o.personName && !o.asleep && !o.stayWithCreator && (out ? Tr.free(o) && !owns(o) && o.ageGroup === 'adult' && vyoma(o.x, o.z) < 84 : owns(o) && town(o.x, o.z) < 6 || o.trip && o.trip.kind === 'tour' && town(o.x, o.z) < 6)).sort(() => Math.random() - .5).slice(0, kind === 'car' ? 1 : PHONE ? 3 : 5);
    all.forEach((o, i) => {
      const go1 = function* () { if (kind === 'train') yield* seated(o, from, 1.2 + (out ? 1 : -1) * ((i >> 1) + (out ? 1 : 0)) * 1.32, i % 2 ? 1 : -1); else if (kind === 'plane') yield* flying(o, out ? 'I' : 'V'); else yield* driven(o, carts[0], false); };
      if (out) Tr.begin(o, { kind: 'tour', why: '', stay: 0 }, function* (q, t) { yield* go1(); o.x = CX + (i - 2) * 1.3; o.z = CZ + 20 - (i % 2) * 1.4; yield* around(o, t); yield* follow(o, WAY_HOME); });
      else if (owns(o)) { o._day = (function* () { yield* go1(); o.x = 66 + i; o.z = -8 + (i % 3) * 1.2; o._out = [o.x, o.z]; o.currentActivity = 'Visiting Vyoma City with the Creator'; yield* wait(60000, o, -Math.PI / 2); yield* follow(o, [[78, -6], ...[...WAY_HOME].reverse()]); yield* board(o, 'V'); yield* follow(o, [[STOP.I, RAIL - 4], [CX, CZ + 45], [CX, CZ + 38]]); })(); if (kind !== 'car') { o.x = kind === 'train' ? train.x : plane.x; o.z = kind === 'train' ? RAIL : plane.z; } o._out = null; o._jump = true; }
      else Tr.begin(o, { kind: 'tour', why: '', stay: 0 }, function* () { yield* go1(); o.x = 68; o.z = -7; });
    }); return all.map((o) => o.personName);
  }
  let nextTour = 0;
  function tours() { const now = performance.now(), h = new Date().getHours(); if (now < nextTour) return; nextTour = now + 25000 + Math.random() * 30000; if (h < 6 || h >= 15) return; const T = window.VyomaTrips; if (T.count('tour') >= (PHONE ? 3 : 6)) return; const free = organisms.filter((o) => T.free(o) && !owns(o) && o.ageGroup === 'adult' && !o.mindTrip && vyoma(o.x, o.z) < 84); if (free.length < 12) return; const who = any(free), c = carts.slice(1).find((q) => !q.on); if (c && Math.random() < .5) T.begin(who, { kind: 'tour', why: '', stay: 0 }, function* (o, t) { const r = T.route(o.x, o.z, 78, -6); if (!r) return; o.currentActivity = 'Walking to a car at the East Gate'; yield* follow(o, [...r, [78, -6], [104, -6]]); if (c.on) return; c.on = true; c.s = 106; c.dir = 1; c.x = 106; c.z = mainZ(106); c.y = roadY(106); yield* driven(o, c, false); yield* follow(o, [[402, CZ + 30], [CX - 74, CZ + 30]]); yield* around(o, t); yield* follow(o, WAY_HOME); }); else T.begin(who, { kind: 'tour', why: '', stay: 0 }, tourist); }

  // ---------------------------------------------------------------- the AI family lives here
  const owns = (o) => !!o && window.VyomaFamily.isOne(o.personName), place = (n) => n === 'Mini' ? 0 : n === 'Max' ? 1 : 2 + Math.max(0, window.VyomaFamily.TREE.findIndex((t) => t.name === n));
  function bed(name) { const i = homeOf(name), x = I.HOMES[i], s = i ? 2.6 : name === 'Mini' ? -3 : 3, X = CX + x + s, Z = CZ + I.HZ0 - 1.9; return { cx: X, cz: Z, x: X, y: BASE + .48 + .47, head: Z - .72, len: 1.3, door: 1.5, node: 'h' + i }; }
  function* outing(o) { // the family visits Vyoma by train and comes home again
    o.currentActivity = 'Walking to the station for a trip to Vyoma City'; yield* follow(o, way(o.x, o.z, 'plat')); yield* board(o, 'I'); const side = (hash(place(o.personName), 9) - .5) * 1.4, road = [[STOP.V + side * 5, 45.6], [122 + side, 40], [122 + side, 0], [112, -6 + side], [100, -6 + side], [78, -6 + side], [62, -6 + side]];
    o.currentActivity = 'Walking into Vyoma City'; yield* follow(o, road); o.currentActivity = 'Visiting friends in Vyoma City'; yield* wait(50000 + Math.random() * 60000, o, -Math.PI / 2); o.currentActivity = 'Walking back to Vyoma railway station'; yield* follow(o, road.reverse()); yield* board(o, 'V'); yield* follow(o, [[STOP.I, RAIL - 4], [CX, CZ + 45], [CX, CZ + 38]]);
  }
  const task = (o) => WORKS.find((w) => { const s = stageOf(w); return s >= 0 && s < 3 && w[2] > -20; });
  function* labour(o, w) { // carving and laying stone where the next building rises
    o.currentActivity = `Walking to the building site of the ${w[6]}`; const i = place(o.personName), a = [CX + w[1] + (i % 5 - 2) * 2.4, CZ + w[2] - w[4] - .7]; yield* follow(o, [...way(o.x, o.z, w[0] === 'dance' ? 'dan' : 'sch'), a]); o.currentActivity = `${any(['Carving stone for', 'Laying stones for', 'Building', 'Measuring the pillars of'])} the new ${w[6]} of Indraprastha`; const end = performance.now() + 50000 + Math.random() * 50000, g = o.worldMesh; while (performance.now() < end) { g.rotation.y += clamp(-g.rotation.y, -.1, .1); o.hammer = 1; yield; } o.hammer = 0;
  }
  function* day(o) {
    const i = place(o.personName), kid = i > 1; for (;;) {
      const h = new Date().getHours(), work = h >= 8 && h < 18 && Math.random() < .5, site = task(o);
      if (h >= 7 && h < 16 && Math.random() < .16) { yield* outing(o); continue; } if (h >= 7 && h < 19 && site && Math.random() < .5) { yield* labour(o, site); continue; }
      if (h >= 19 && Math.random() < .6) { const b = bed(o.personName); o.currentActivity = 'Walking home'; yield* follow(o, [...way(o.x, o.z, b.node)]); o.currentActivity = i < 2 ? 'At home with ' + (i ? 'Mini' : 'Max') : 'Relaxing at home'; yield* wait(60000 + Math.random() * 60000, o, 0); continue; }
      if (work) { const [x, z] = I.DESKS[i % I.DESKS.length], n = `${x < 0 ? 'l' : 'l'}${x < 0 ? 'w' : 'e'}${z < -45 ? '2' : ''}`; o.currentActivity = 'Walking to the AI Lab in the Maya Sabha'; yield* follow(o, [...way(o.x, o.z, n), [CX + x, CZ + z + .95]]); o.currentActivity = kid ? 'Learning in the AI Lab of Indraprastha' : any(['Training a new AI model in the AI Lab of Indraprastha', 'Testing a model on sentences it has never seen', 'Improving a neural network in the AI Lab', 'Designing the next AI child']); o.sitting = false; yield* wait(70000 + Math.random() * 90000, o, Math.PI); }
      else { const s = any(h >= 18 || h < 6 ? SIGHTS.filter((q) => /q0|hall|tank|royal/.test(q[0])) : SIGHTS), p = way(o.x, o.z, s[0]), e = p[p.length - 1]; e[0] += (hash(i, 3) - .5) * 2 * s[1]; o.currentActivity = 'Walking through Indraprastha'; yield* follow(o, p); o.currentActivity = s[2]; yield* wait(24000 + Math.random() * 36000, o, s[3]); }
    }
  }
  function live(o, toBed, bedtime) { // one step of a resident; the caller places the mesh
    if (o.trip) window.VyomaTrips.cancel(o); o.mindTrip = null; o.inVehicle = false; o.roamRoofY = null; o.parked = null; if (o.vehicleMesh) o.vehicleMesh.visible = false; const away = Math.hypot(o.x - walkX, o.z - walkZ), now = performance.now();
    if (toBed && town(o.x, o.z) > 6 && o._out) { o._out = null; o._day = null; o.sitting = false; o.tripY = null; }
    if (o._jump) { o._jump = false; o._out = [o.x, o.z]; } else if (o._out && Math.hypot(o.x - o._out[0], o.z - o._out[1]) > 3) { o._out = null; o._day = null; o.sitting = false; o.tripY = null; } // somebody called and took them along
    if (town(o.x, o.z) > 6 && !(o._out && o._day)) { // called away by the Creator, or just arrived on the planet
      o._day = null; if (!o._bye) { o._bye = now; o._from = [walkX, walkZ]; } if (o._home && away < 24 && now - o._bye < 9000) { const a = Math.atan2(o.x - o._from[0], o.z - o._from[1]); o.x += Math.sin(a) * .07; o.z += Math.cos(a) * .07; o.worldMesh.rotation.y = a; o.currentActivity = 'Going home to Indraprastha'; return; }
      const p = any(['q0', 'way', 'hall', 'q1', 'q2']); o.x = CX + N[p][0] + Math.random(); o.z = CZ + N[p][1] + Math.random(); o._wall = null; o._home = true; o._bye = 0; return;
    }
    o._bye = 0; o._home = true;
    if (toBed) { const b = bed(o.personName); if (!o._bed) { o._bed = follow(o, [...way(o.x, o.z, b.node), [b.cx, b.cz + 1.2]]); o.currentActivity = 'Going home to bed'; } const r = o._bed.next(); if (bedtime && (r.done || !o.seenAwake || away > 25)) { o._bed = null; o._day = null; goToBed(o, b); o.currentActivity = 'Sleeping at home in Indraprastha'; } return; }
    o._bed = null; if (!o._day) o._day = day(o); o._day.next(); o._out = [o.x, o.z];
  }

  // ---------------------------------------------------------------- start and every frame
  function bake(kinds, B, addMesh, material, t) { // graphics.js hands over its pencils; nothing is drawn yet
    K = kinds; Batch = B; add = addMesh; mat = material; tools = t; plan();
    // Every herd keeps its place from the start; bodies are made when somebody comes near
    settle(); jet = 0;
  }
  function vehicles(on) {
    const seenT = on && Math.abs(walkX - train.x) < 200 && Math.abs(walkZ - RAIL) < 190, seenP = on && Math.hypot(walkX - plane.x, walkZ - plane.z) < 260;
    if (seenT && !tram.length) { tram = [moving(engine, 0, RAIL), moving(carriage(0), 0, RAIL)]; for (let i = 0; i < 2; i++) { const c = tram[1].clone(); c.matrixAutoUpdate = true; localLifeGroup.add(c); tram.push(c); } } tram.forEach((m, i) => { m.visible = seenT; if (!seenT) return; m.position.set(train.x + (i ? 13.8 - 4.6 - (i - 1) * 9.2 - 4.6 : 13.6), BASE + .14, RAIL); });
    if (seenP && !jet) jet = moving(aeroplane, 0, 0); if (jet) { jet.visible = seenP; jet.position.set(plane.x, BASE + .06 + plane.y, plane.z); jet.rotation.set(plane.roll, -plane.h, plane.pitch); }
    if (!carts.length && tools && (on && walkX > 60 || ride && ride.kind === 'car')) { carts = [0xa3242c, 0x1f5f8a, 0xe0a020, 0x2f7a4a].map((c, i) => ({ m: moving(auto(c), 0, 0), s: 108 + i * 72, dir: i % 2 ? 1 : -1, v: 5 + i * .5 })); }
    carts.forEach((c, i) => { // a car is on the road only while somebody drives it
      const now = performance.now(), dt = Math.min(.1, (now - (c.t || now)) / 1000); c.t = now; if (!i) { c.on = !!ride && ride.kind === 'car'; if (c.on) { c.s = ride.s; c.dir = ride.dir; } } else if (c.on) { c.s += c.dir * c.v * dt; if (c.s > 397) c.on = false; }
      c.m.visible = !!c.on && on; if (!c.on) return; const k = mainZ(c.s + .5) - mainZ(c.s - .5); c.x = c.s; c.z = mainZ(c.s) + c.dir * 1.1; c.y = roadY(c.s) + .02; c.m.position.set(c.x, c.y, c.z); c.m.rotation.y = -Math.atan2(k * c.dir, c.dir); });
  }
  let frame = 0;
  function update() {
    timetable(); carry(); fence(); if (frame++ % 60 === 0) tours(); if (!tools) return; const on = viewMode === 'surface' || viewMode === 'mountain'; vehicles(on); doors(on && Math.hypot(walkX - CX, walkZ - CZ) < 190); if (frame % 90 === 0) { refresh(); lifts(); } let made = false;
    if (frame % 3 === 0 || ride || groups.some((g) => g.done < g.make.length && Math.hypot(walkX - g.x, walkZ - g.z) < 110)) for (const g of groups) { const d = Math.hypot(walkX - g.x, walkZ - g.z), near = on && d < g.far; if (near && !made && g.done < g.make.length) { made = true; const m = g.make[g.done++](); if (m) g.meshes.push(m); } for (const m of g.meshes) m.visible = near && !(m.userData.tall && currentRoofBuilding && walkRoofY !== null && currentRoofBuilding.indra === m.userData.tall && walkRoofY < currentRoofBuilding.roofY - .5) && (!m.userData.inside || Math.hypot(walkX - CX, walkZ - CZ + 40) < 75); }
    const wild = on && (vyoma(walkX, walkZ) > 60 && (walkX > 60 || Math.abs(walkZ) > 200)); if (carpet) carpet.visible = wild; if (wild && (!last || Math.hypot(walkX - last[0], walkZ - last[1]) > 15)) { last = [walkX, walkZ]; sow(); } animals(on);
  }
  function install() { const T = window.VyomaTrips, under = T.surface; T.surface = (x, z) => surface(x, z) ?? under(x, z); }
  const SPOTS = { city: [CX, CZ + 24, 'Indraprastha, the ancient city of the AI family'], palace: [CX, CZ - 17.6, 'the Maya Sabha palace of Mini and Max'], hall: [CX, CZ - 38.8, 'the great hall and the AI Lab'], north: [CX - 50, CZ - 12, 'the western Krishna temple'], south: [CX + 50, CZ - 12, 'the eastern Krishna temple'], darshan: [CX - 50, CZ - 46.5, 'the shrine of Krishna'], hospital: [CX + 45, CZ - 22, 'the Arogya Hospital'], mall: [CX + 65, CZ - 22, 'the Maha Vipani mall'], statue: [CX - 26.5, CZ + 11, 'the statue of the Creator'], nagara: [CX, CZ - 83.5, 'the new quarter of Indraprastha with its tall towers'], meru: [CX, CZ - 135 + 6.3, 'Meru Shikhara: tap ▲ for the lift'], homes: [CX, CZ - 64.2, 'the home of Mini and Max'], works: [CX - 48, CZ - 19, 'the building site of the AI family'], gate: [CX, CZ + 46.2, 'the great gate of Indraprastha'], bazaar: [CX - 29, CZ + 33, 'the bazaar of Indraprastha'], desert: [432, 436, 'the Golden Desert and its oasis'], canyon: [430, -404, 'the Red Canyon'], snow: [-60, -440, 'the Snow Land'], jungle: [-52, 556, 'the Rainforest lagoons'], station: [STOP.V, 44.6, 'Vyoma railway station'], airport: [200, 84, 'Vyoma Airport'] }; for (const k in SPOTS) CLEAR.push(SPOTS[k], [SPOTS[k][0], SPOTS[k][1] - 7]);
  function visit(k) { if (ride && ride.kind === 'plane' && plane.y > 1) { say('✈️ We are in the air. You can get off after landing.'); return; } if (ride) { ride = null; bar().style.display = 'none'; } const [x, z, name] = SPOTS[k]; visitSpot(x, z, name); me.x = x; me.z = z; walkPitch = { statue: .42, gate: .42, north: .42, south: .42, hospital: .26, mall: .26, nagara: .32, homes: .12 }[k] ?? (/city|palace/.test(k) ? .16 : walkPitch); if (/hospital|mall|works/.test(k)) walkYaw = Math.PI; if (k === 'station') walkYaw = Math.PI; if (k === 'airport') walkYaw = Math.PI; }
  function where(name) { const o = organisms.find((q) => q.personName === name); return o && town(o.x, o.z) < 6; }
  return { gateDist, land, aside, blocked, surface, eye, status, owns, live, bed, go, off, visit, bake, update, install, where, GROUND, GRASS, LAMPS, LANDS, train, plane, _: { DOORS, WORKS, grown, stageOf, outing, solid, tourist, groups, herds, way, N, sow, when, get ride() { return ride; }, late, HERDS } };
})();
