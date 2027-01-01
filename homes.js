// Homes: every citizen's house grows into the free ground around it and has real rooms inside:
// a living room with a kitchen, a bedroom, a bathroom and, where the house is wide enough, a room for what its owner loves.
// A bunch of real leaves the size of a ball of radius 1: every leaf folded along its middle and seen from both sides.
window.VyomaLeafy = (() => { let g = null; return () => {
  if (g) return g; const P = [], N = [], S = [], I = [], V = (x, y, z) => new THREE.Vector3(x, y, z), n = matchMedia('(pointer: coarse)').matches ? 30 : 46; let q = 7; const R = () => (q = (q * 16807) % 2147483647) / 2147483647;
  for (let i = 0; i < n; i++) {
    const y = 1 - 1.75 * (i + .5) / n, r = Math.sqrt(Math.max(0, 1 - y * y)), a = i * 2.39996 + R() * .5, out = V(Math.cos(a) * r, y, Math.sin(a) * r), dir = out.clone().add(V((R() - .5) * .7, .35, (R() - .5) * .7)).normalize(), side = V(0, 1, 0).cross(dir); if (side.lengthSq() < .01) side.set(1, 0, 0); side.normalize(); side.applyAxisAngle(dir, (R() - .5) * 1.5); const up = dir.clone().cross(side).normalize(); if (up.dot(out) + up.y < 0) up.negate();
    const root = out.clone().multiplyScalar(.28 + R() * .2), L = .62 + R() * .22, w = .15 + R() * .07, b = P.length / 3, tone = .72 + R() * .5, at = (t, s, h, k) => { const p = root.clone().addScaledVector(dir, L * t).addScaledVector(side, w * s).addScaledVector(up, h); P.push(p.x, p.y, p.z); const m = up.clone().addScaledVector(side, s * .5).addScaledVector(out, .6).normalize(); N.push(m.x, m.y, m.z); S.push(tone * k); };
    at(0, 0, 0, .5); at(.42, -1, .05, .95); at(.48, 0, -.01, .8); at(.42, 1, .05, .95); at(1, 0, -.12, 1.2);
    for (const [x, y, z] of [[0, 2, 1], [0, 3, 2], [1, 2, 4], [2, 3, 4]]) I.push(b + x, b + y, b + z, b + x, b + z, b + y);
  }
  g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array(P.length / 3 * 2), 2)); g.setAttribute('shade', new THREE.Float32BufferAttribute(S, 1)); g.setIndex(I); return g;
}; })();
(() => {
  'use strict';
  const MAXW = 5.8, MAXD = 5.2, H = 1.85, WALL = 0.06, UP = 1.4; // UP: height of the upper storey
  const scale = (w, d) => Math.max(1, Math.min(w / 4.4, d / 4.2, 1.24)); // a bigger house has higher rooms and bigger furniture, not just empty floor
  const BUILDERS = [['Satish', -17, 6, 0xf3d9c4, 0x9a3412, 'work'], ['Swaroop', 17, 6, 0xf1e3c4, 0x166534, 'office'], ['Hajith', 0, 18, 0xcdeeea, 0x0f766e, 'work'], ['Harika', -14, 14, 0xdcf1dc, 0x166534, 'garden'], ['Darshu', 14, 14, 0xfbdde4, 0x9f1239, 'art']];
  const LOVES = { Nikki: 'stars', Vinita: 'art', Gowthami: 'art', Vaishnavi: 'books', Anell: 'garden', Mitesh: 'office', Madhav: 'work', Shreyas: 'calm', Uma: 'books', Nimmu: 'books', Bindu: 'art', Charan: 'stars', Aria: 'music', Leo: 'play', Maya: 'garden', Cosmos: 'stars', Jaswanth: 'music' };
  const KINDS = ['books', 'office', 'music', 'art', 'stars', 'garden', 'work', 'calm'];
  let seeds = [];
  const foot = (x, z, w, d) => ({ x, z, r: Math.hypot(w, d) * 0.52 + 0.35, w, d });
  // Called while the town is laid out: keeps the plot, the house itself is built when everything else stands
  function plan(s) { s.foot = foot(s.x, s.z, s.w, s.d); (window._cityBuildingFootprints = window._cityBuildingFootprints || []).push(s.foot); seeds.push(s); }

  // Houses keep their distance from roads, from each other and from everything else, and every front door opens
  // onto its own clear yard, so nobody ever looks out at a neighbour's wall.
  const ROADS = [[0, 2.75], [12.5, 1.2], [26, 1.2], [40, 1.2], [56, 1.2], [72, 1.2], [90, 1.2]], SIDE = 1, YARD = 4.6, START = [1.7, 1.6];
  const hit = (a, b) => a[0] < b[1] && a[1] > b[0] && a[2] < b[3] && a[3] > b[2];
  function build(room) {
    const F = window._cityBuildingFootprints, list = seeds; seeds = [];
    window._cityBuildingFootprints = F.filter(f => !list.some(s => s.foot === f));
    const solid = window._cityBuildingFootprints.map(f => { const w = (f.w || f.r * 1.5) / 2, d = (f.d || f.r * 1.5) / 2; return [f.x - w, f.x + w, f.z - d, f.z + d]; });
    solid.push([-5.2, 5.2, -16, 5.5]); // the grand temple and its forecourt
    for (const [x, z] of window._cityTrees || []) solid.push([x - 0.1, x + 0.1, z - 0.1, z + 0.1]);
    const road = (a, b) => ROADS.some(([r, m]) => [r, -r].some(q => a < q + m && b > q - m)), placed = [];
    const body = (q) => [q[0] - SIDE, q[1] + SIDE, q[2] - SIDE, q[3] + SIDE], yard = (q) => [q[0] + 0.3, q[1] - 0.3, q[3], q[3] + YARD];
    const fields = window.VyomaFarm.LAND.map(f => [f.x[0], f.x[1], f.z[0], f.z[1]]), sown = (q) => fields.some(o => hit([q[0] - 0.5, q[1] + 0.5, q[2] - 0.5, q[3] + 1], o)); // no house, doorstep or porch in the crops
    const still = (q) => !sown(q) && !road(q[0], q[1]) && !road(q[2] + 6, q[3] + 6) && !solid.some(o => hit([q[0] - 0.55, q[1] + 0.55, q[2] - 0.55, q[3] + 0.55], o) || hit(yard(q), o) || hit(q, yard(o)));
    const fits = (q, me) => still(q) && free(q, me), free = (q, me) => !placed.some(o => o !== me && (hit(body(q), o.q) || hit(yard(q), o.q) || hit(q, yard(o.q))));
    const start = (x, z) => [x - START[0], x + START[0], z - START[1], z + START[1]];
    const known = new Map(); // what fixed buildings, roads and fields leave free never changes, so each plot is judged once
    const ok = (x, z, hw, hd) => { if (Math.abs(x) > 70 || z < -76 || z > 64 || Math.hypot(x, z + 6) >= 76) return false; const q = [x - hw, x + hw, z - hd, z + hd], key = x * 1000 + z + hw * 1e7; let s = known.get(key); if (s === undefined) known.set(key, s = still(q) && !(window.VyomaGrowth && window.VyomaGrowth.covers(x, z, 1.8)) && localHeight(x, z) >= 0); return s && free(q, null); };
    const near = (ax, az, hw, hd) => { // the nearest plot with room for a whole house: rings outwards from where it was meant to be
      ax = Math.round(ax * 2) / 2; az = Math.round(az * 2) / 2; let best = null, far = 1e9;
      for (let k = 0; k <= 300 && k * 0.5 < far; k++) for (let i = -k; i <= k; i++) for (const j of Math.abs(i) === k ? Array.from({ length: 2 * k + 1 }, (_, n) => n - k) : [-k, k]) {
        const x = ax + i * 0.5, z = az + j * 0.5, d = Math.hypot(i, j) * 0.5; if (d < far && ok(x, z, hw, hd)) { far = d; best = [x, z]; }
      }
      return best;
    };
    for (const [owner, x, z, wall, roof, love] of BUILDERS) list.push({ owner, x, z, wall, roof, love, sign: window.claimName(`${owner} Home`) }); // the five builders live where they always did, as near as there is room
    const put = (s, x, z) => { s.q = start(x, z); placed.push(s); };
    const LATE = ['Mini', 'Max'], late = list.filter(s => LATE.includes(s.owner)); // newcomers settle when everybody else has their place, so nobody's home moves
    const waiting = list.filter(s => { if (late.includes(s)) return false; const q = start(s.x, s.z); if (!fits(q, null)) return true; put(s, s.x, s.z); return false; });
    const settle = (who) => { for (const s of who) { const at = near(s.x, s.z, 2.75, 2.45) || near(s.x, s.z, 2.35, 2.2) || near(s.x, s.z, 2, 1.9) || s.last; if (at) put(s, at[0], at[1]); else console.warn('no plot for', s.owner); } };
    settle(waiting);
    const grow = () => { for (let moved = true; moved;) { // everyone takes a small step outwards in turn, so neighbours share fairly
      moved = false;
      for (const s of placed) for (const k of [2, 0, 1, 3]) {
        if (k < 2 ? s.q[1] - s.q[0] > MAXW - 0.1 : s.q[3] - s.q[2] > MAXD - 0.1) continue;
        const q = s.q.slice(); q[k] += k % 2 ? 0.1 : -0.1;
        if (fits(q, s)) { s.q = q; moved = true; }
      }
    } };
    grow();
    const tight = placed.filter(s => s.q[1] - s.q[0] < 5 || s.q[3] - s.q[2] < 4.6); // squeezed all the same: these move too
    for (const s of tight) { s.last = [s.q[0] + START[0], s.q[2] + START[1]]; placed.splice(placed.indexOf(s), 1); }
    settle(tight); grow(); settle(late); grow();
    for (const s of placed) [s.l, s.r, s.b, s.f] = s.q;
    for (const s of placed) house(s, room);
  }
  function house(s, room) {
    const w = Math.round((s.r - s.l) * 100) / 100, d = Math.round((s.f - s.b) * 100) / 100, x = (s.l + s.r) / 2, z = (s.b + s.f) / 2, k = scale(w, d), h = H * k;
    const love = s.love || LOVES[s.owner] || KINDS[[...s.owner].reduce((a, c) => a + c.charCodeAt(0), 0) % KINDS.length];
    room({
      x, z, w, d, h, wallCol: s.wall, floorCol: 0xd6c3a5, roofCol: s.roof, sign: s.sign, room: { kind: 'home', owner: s.owner, home: { sign: s.sign, love, flip: Math.round(Math.abs(x * 5 + z)) % 2 === 1 } },
      propsFn: (g) => {
        const roof = new THREE.MeshStandardMaterial({ color: new THREE.Color(s.roof).lerp(new THREE.Color(0x857468), 0.45), roughness: 0.7 }), add = (geo, mat, a, b, c, X, Y, Z, rx = 0, look = '') => { const q = new THREE.Mesh(geo, mat); q.scale.set(a, b, c); q.position.set(X, Y, Z); q.rotation.x = rx; if (look) q.userData.look = look; g.add(q); };
        const cube = new THREE.BoxGeometry(1, 1, 1), up = 0.42, w2 = w - 0.3, d2 = d - 0.3, run = d2 / 2 + 0.22, base = h + 0.12, top = base + UP, mid = base + UP * 0.54;
        // the upper storey: windows all round, a glazed door and a balcony over the front door
        const plaster = new THREE.MeshStandardMaterial({ color: s.wall, roughness: 0.6 }), trim = new THREE.MeshStandardMaterial({ color: 0xf1ece2, roughness: 0.6 }), rail = new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.45, metalness: 0.4 });
        add(cube, plaster, w2, UP, d2, 0, base + UP / 2, 0, 0, 'STUCCO'); add(cube, trim, w2 + 0.1, 0.07, d2 + 0.1, 0, top - 0.04, 0);
        const pane = (sx, sy, X, Y, Z, side) => { add(cube, trim, side ? 0.05 : sx + 0.12, sy + 0.12, side ? sx + 0.12 : 0.05, X, Y, Z); add(cube, window._roomGlassMat, side ? 0.09 : sx, sy, side ? sx : 0.09, X, Y, Z); add(cube, trim, side ? 0.11 : 0.03, sy, side ? 0.03 : 0.11, X, Y, Z); add(cube, trim, side ? 0.12 : sx + 0.2, 0.05, side ? sx + 0.2 : 0.12, X, Y - sy / 2 - 0.06, Z); };
        for (const q of [-1, 1]) { pane(0.8, 0.72, q * w2 * 0.33, mid, d2 / 2, false); pane(0.8, 0.72, q * w2 * 0.27, mid, -d2 / 2, false); for (const e of [-1, 1]) pane(0.75, 0.72, q * w2 / 2, mid, e * d2 * 0.25, true); }
        pane(0.8, 1.0, 0, base + 0.58, d2 / 2, false);
        const bw = Math.min(2.5, w * 0.46), bz = d / 2 + 0.24; add(cube, trim, bw, 0.1, 0.78, 0, base + 0.03, bz); for (const q of [-1, 1]) { add(cube, trim, 0.13, h, 0.13, q * (bw / 2 - 0.09), h / 2, d / 2 + 0.54); add(cube, rail, 0.03, 0.03, 0.62, q * (bw / 2 - 0.03), base + 0.42, bz + 0.05); }
        add(cube, rail, bw, 0.03, 0.03, 0, base + 0.42, bz + 0.36); for (let i = 0; i <= 12; i++) add(cube, rail, 0.018, 0.36, 0.018, (i / 12 - 0.5) * (bw - 0.06), base + 0.25, bz + 0.36);
        if (s.hip) { const k = 1.25, cone = new THREE.ConeGeometry(Math.SQRT1_2, 1, 4).rotateY(Math.PI / 4); add(cone, roof, w2 + 0.44, k, d2 + 0.44, 0, top + k / 2, 0, 0, 'TILE'); }
        else for (const q of [-1, 1]) { add(cube, roof, w2 + 0.4, 0.09, run / Math.cos(up) + 0.04, 0, top + 0.02 + run / 2 * Math.tan(up), q * run / 2, q * up, 'TILE'); for (let i = 0; i < 5; i++) add(cube, plaster, 0.1, run * Math.tan(up) / 5 + 0.01, d2 * (1 - i / 5) * 0.92, q * (w2 / 2 - 0.05), top + (i + 0.4) * run * Math.tan(up) / 5, 0, 0, 'STUCCO'); } // with gable ends
        add(cube, new THREE.MeshStandardMaterial({ color: 0x475569, roughness: 0.65 }), 0.3, 1.0, 0.3, w * 0.28, top + 0.75, -d * 0.16);
        const white = new THREE.MeshStandardMaterial({ color: 0xf1ece2, roughness: 0.6 }), leaf = new THREE.MeshStandardMaterial({ color: 0x58803a, roughness: 0.9 }), ball = new THREE.SphereGeometry(1, 8, 6);
        if (w > 3) for (const q of [-1, 1]) { const m = (w / 2 + 0.75) / 2; add(cube, white, w / 2 - 1, 0.2, 0.2, q * m, 0.2, d / 2 + 0.17); for (let i = 0; i < 5; i++) add(window.VyomaLeafy(), leaf, 0.15, 0.16, 0.13, q * m + (i - 2) * (w / 2 - 1.1) * 0.22, 0.37, d / 2 + 0.17); }
      }
    });
    // upstairs: a whole floor for what the owner loves
    window._elevators.push({ x, z, r: 1.3, half: d / 2, roofY: 0, name: s.sign, kind: 'home', rooms: [love === 'play' ? 'play' : love], floors: [{ y: h + 0.2, h: UP - 0.1, half: Math.min(w / 2 - 0.2, d / 2 - 0.2, 2.1) }] });
  }

  // ---------------------------------------------------------------- inside
  // Half width X, back wall Z0, front wall Z1, the wall between the front and the back rooms at P
  function layout(r) {
    const X = r.w / 2 - 0.07, Z0 = -r.d / 2 + 0.07, Z1 = r.d / 2 - 0.07, back = Math.min(Math.max(1.3, r.d * 0.42), r.d / 2 - 0.27), P = Z0 + back, way = r.home.flip ? -1 : 1, wide = X * 2 >= 3.4, bath = wide ? Math.min(1.15, X * 0.56) : Math.max(0.85, X * 0.8), bed = wide ? (X * 2 - bath) * 0.52 : X * 2 - bath;
    return { X, Z0, Z1, P, way, wide, bath, bed };
  }
  let geo;
  const inner = (r) => { const k = scale(r.w, r.d); return [k, { ...r, w: r.w / k, d: r.d / k }]; };
  function furnish(q, main, soft) { const [k, r] = inner(q), g = inside(r, main, soft); g.scale.setScalar(k); return g; }
  function inside(r, main, soft) {
    geo = geo || { box: new THREE.BoxGeometry(1, 1, 1), cyl: new THREE.CylinderGeometry(1, 1, 1, 16), ball: new THREE.SphereGeometry(1, 12, 9), cone: new THREE.ConeGeometry(1, 1, 14) };
    const g = new THREE.Group(), mats = {}, { X, Z0, Z1, P, way, wide, bath, bed } = layout(r), { box, cyl, ball, cone } = geo, top = H - 0.17;
    const put = (shape, hex, sx, sy, sz, x, y, z, o = {}) => { const key = hex + (o.lit ? 'l' : ''), m = new THREE.Mesh(shape, mats[key] = mats[key] || (o.lit ? new THREE.MeshBasicMaterial({ color: hex }) : new THREE.MeshStandardMaterial({ color: hex, roughness: 0.65 }))); m.scale.set(sx, sy, sz); m.position.set(x * way, y, z); if (o.ry) m.rotation.y = o.ry * way; if (o.rx) m.rotation.x = o.rx; if (o.rz) m.rotation.z = o.rz * way; if (o.look) m.userData.look = o.look; g.add(m); return m; };
    const WOOD = 0x8a5a33, DARK = 0x4a3222, CREAM = 0xf3ead8, WHITE = 0xfbfaf7, STEEL = 0xb9bfc6, GOLD = 0xd9a441, BOOKS = [0xb4413c, 0x2f6f8f, 0xd9a441, 0x4d7a4a, 0x7a4f8a, 0xe0d5c0], PAINT = 0xefe6d6;
    const lampAt = (x, z, hex = 0xffe2a8) => { put(cyl, DARK, 0.007, 0.3, 0.007, x, top - 0.15, z); put(cone, main, 0.13, 0.11, 0.13, x, top - 0.33, z); put(ball, hex, 0.05, 0.05, 0.05, x, top - 0.39, z, { lit: true }); };
    const picture = (x, y, z, w, h, side, a = main, b = soft) => { const s = (t, q) => side ? [q, h * t, w * t] : [w * t, h * t, q]; put(box, 0xb98a3a, ...s(1.14, 0.025), x, y, z); put(box, a, ...s(1, 0.035), x, y, z); put(box, b, ...(side ? [0.04, h * 0.42, w] : [w, h * 0.42, 0.04]), x, y - h * 0.28, z); };
    const plant = (x, z, k = 1) => { put(cyl, 0xb5653a, 0.09 * k, 0.17 * k, 0.09 * k, x, 0.085 * k, z); for (const [a, b, c, q] of [[0, .33, 0, .12], [.07, .25, .04, .09], [-.06, .27, -.05, .09], [.01, .42, -.02, .08]]) put(window.VyomaLeafy(), 0x58803a, q * 1.25 * k, q * 1.4 * k, q * 1.25 * k, x + a * k, b * k, z + c * k, { ry: a * 40 + b * 9 }); };
    const rug = (x, z, w, d, hex = main) => { put(box, CREAM, w, 0.012, d, x, 0.022, z, { look: 'CLOTH' }); put(box, hex, w * 0.88, 0.014, d * 0.84, x, 0.026, z, { look: 'CLOTH' }); put(box, CREAM, w * 0.58, 0.016, d * 0.5, x, 0.029, z, { look: 'CLOTH' }); };
    const table = (x, z, w, d, h = 0.38) => { put(box, WOOD, w, 0.035, d, x, h, z); for (const a of [-1, 1]) for (const b of [-1, 1]) put(box, DARK, 0.03, h, 0.03, x + a * (w / 2 - 0.03), h / 2, z + b * (d / 2 - 0.03)); };
    const chair = (x, z, dx = 0, dz = -1) => { put(box, WOOD, 0.2, 0.03, 0.2, x, 0.23, z); for (const a of [-1, 1]) for (const b of [-1, 1]) put(box, DARK, 0.022, 0.23, 0.022, x + a * 0.085, 0.115, z + b * 0.085); put(box, WOOD, dx ? 0.025 : 0.2, 0.26, dx ? 0.2 : 0.025, x + dx * 0.09, 0.36, z + dz * 0.09 * (dx ? 0 : 1)); };
    const shelf = (x, z, w = 0.6) => { put(box, DARK, w, 1.05, 0.02, x, 0.53, z - 0.07); for (const a of [-1, 1]) put(box, WOOD, 0.025, 1.07, 0.17, x + a * w / 2, 0.535, z); for (let k = 0; k < 5; k++) { put(box, WOOD, w, 0.025, 0.17, x, 0.03 + k * 0.26, z); if (k < 4) for (let j = 0, n = Math.floor(w / 0.075); j < n; j++) { const h = 0.14 + ((j * 7 + k * 5) % 5) * 0.013; put(box, BOOKS[(j * 3 + k) % 6], 0.055, h, 0.11, x - w / 2 + 0.05 + j * 0.073, 0.045 + k * 0.26 + h / 2, z + 0.01); } } };
    // walls between the rooms: each room has its own doorway with a wooden frame
    const doors = wide ? [[-X + bed - 0.36, 'bed'], [(-X + bed + X - bath) / 2, 'own'], [X - bath / 2, 'bath']] : [[-X + bed - 0.34, 'bed'], [X - bath / 2, 'bath']], DW = 0.25, DH = 1.28, back = P - Z0, zm = (P + Z0) / 2;
    let at = -X; for (const [x] of [...doors, [X + DW]]) { const w = x - DW - at; if (w > 0.01) put(box, PAINT, w, H - 0.1, WALL, at + w / 2, (H - 0.1) / 2, P, { look: 'STUCCO' }); at = x + DW; }
    for (const [x] of doors) { put(box, PAINT, DW * 2, H - 0.1 - DH, WALL, x, (H - 0.1 + DH) / 2, P, { look: 'STUCCO' }); for (const a of [-1, 1]) put(box, WOOD, 0.035, DH, WALL + 0.03, x + a * DW, DH / 2, P); put(box, WOOD, DW * 2 + 0.07, 0.04, WALL + 0.03, x, DH, P); put(box, 0xa06c3f, 0.025, DH - 0.06, 0.44, x - DW + 0.03, (DH - 0.04) / 2, P - 0.25); put(ball, GOLD, 0.018, 0.018, 0.018, x - DW + 0.055, 0.6, P - 0.42); }
    const cuts = wide ? [-X + bed, X - bath] : [X - bath]; for (const x of cuts) put(box, PAINT, WALL, H - 0.1, back, x, (H - 0.1) / 2, zm, { look: 'STUCCO' });

    // bedroom: the bed stands along the outer wall, its head at the back
    const bx = -X + 0.42, bl = Math.min(1.16, back - 0.06), bz = Z0 + 0.03 + bl / 2;
    put(box, WOOD, 0.74, 0.14, bl, bx, 0.1, bz); put(box, CREAM, 0.7, 0.12, bl - 0.04, bx, 0.22, bz); put(box, main, 0.73, 0.045, bl * 0.62, bx, 0.29, bz + bl * 0.17, { look: 'CLOTH' }); put(box, soft, 0.74, 0.05, bl * 0.12, bx, 0.292, bz - bl * 0.1, { look: 'CLOTH' }); put(box, WOOD, 0.78, 0.52, 0.05, bx, 0.3, Z0 + 0.03); for (const a of [-0.18, 0.18]) put(box, WHITE, 0.27, 0.07, 0.17, bx + a, 0.31, Z0 + 0.17);
    const nx = bx + 0.52; put(box, WOOD, 0.22, 0.28, 0.22, nx, 0.14, Z0 + 0.13); put(cyl, GOLD, 0.025, 0.12, 0.025, nx, 0.34, Z0 + 0.13); put(cone, 0xffe2a8, 0.085, 0.11, 0.085, nx, 0.45, Z0 + 0.13, { lit: true });
    if (bed > 1.35) { const wx = -X + bed - 0.22, ww = 0.36; put(box, 0x9c6a3c, ww, 1.2, 0.3, wx, 0.6, Z0 + 0.17); for (const a of [-1, 1]) { put(box, 0xb27c49, ww / 2 - 0.02, 1.1, 0.02, wx + a * ww / 4, 0.6, Z0 + 0.33); put(ball, GOLD, 0.014, 0.014, 0.014, wx + a * 0.025, 0.6, Z0 + 0.35); } }
    picture(bx, 1.0, Z0 + 0.02, 0.36, 0.26, false); rug(nx + 0.02, P - 0.4, 0.34, 0.5); lampAt(-X + bed / 2, zm);

    // bathroom: tiled, with a shower, a basin under a mirror and a toilet
    const cx = X - bath / 2, L = X - bath + WALL / 2, TILE = 0xbfe3ea, zt = Z0 + 0.01;
    put(box, 0xe6f2f4, bath - 0.03, 0.02, back - 0.03, cx, 0.016, zm, { look: 'TILE' }); put(box, TILE, bath - 0.04, 1.05, 0.02, cx, 0.53, zt, { look: 'TILE' }); put(box, TILE, 0.02, 1.05, back - 0.04, X - 0.01, 0.53, zm, { look: 'TILE' }); put(box, TILE, 0.02, 1.05, back - 0.04, L + 0.012, 0.53, zm, { look: 'TILE' });
    put(box, main, bath - 0.04, 0.05, 0.024, cx, 1.07, zt); put(box, main, 0.024, 0.05, back - 0.04, X - 0.012, 1.07, zm);
    const sx = X - 0.23, sz = Z0 + 0.25; put(box, WHITE, 0.42, 0.06, 0.44, sx, 0.05, sz); put(cyl, STEEL, 0.03, 0.01, 0.03, sx, 0.085, sz); put(cyl, STEEL, 0.01, 0.95, 0.01, sx, 0.75, Z0 + 0.05); put(box, STEEL, 0.015, 0.015, 0.17, sx, 1.22, Z0 + 0.12); put(cyl, STEEL, 0.065, 0.018, 0.065, sx, 1.2, Z0 + 0.2); put(box, 0xd7eef2, 0.012, 1.1, 0.44, sx - 0.215, 0.62, sz); put(box, STEEL, 0.02, 0.02, 0.46, sx - 0.215, 1.18, sz); // glass screen
    const tx = L + 0.2; put(box, WHITE, 0.24, 0.22, 0.1, tx, 0.38, Z0 + 0.08); put(box, WHITE, 0.26, 0.025, 0.12, tx, 0.5, Z0 + 0.08); put(cyl, WHITE, 0.07, 0.2, 0.09, tx, 0.12, Z0 + 0.2); put(cyl, WHITE, 0.11, 0.05, 0.14, tx, 0.24, Z0 + 0.25); put(cyl, 0xdfe7ea, 0.085, 0.012, 0.11, tx, 0.268, Z0 + 0.25); put(box, STEEL, 0.04, 0.02, 0.02, tx, 0.43, Z0 + 0.14); // toilet
    const vz = P - Math.min(0.34, back * 0.28); put(box, WOOD, 0.24, 0.34, 0.34, X - 0.14, 0.2, vz); put(cyl, WHITE, 0.14, 0.07, 0.15, X - 0.15, 0.4, vz); put(cyl, 0xcfe0e4, 0.1, 0.01, 0.11, X - 0.15, 0.437, vz); put(box, STEEL, 0.08, 0.015, 0.015, X - 0.07, 0.5, vz); put(cyl, STEEL, 0.01, 0.1, 0.01, X - 0.04, 0.47, vz); // basin
    put(box, 0xcfe3ea, 0.012, 0.4, 0.3, X - 0.028, 0.86, vz); put(box, GOLD, 0.01, 0.44, 0.34, X - 0.022, 0.86, vz); put(box, 0xfff1cf, 0.03, 0.03, 0.24, X - 0.04, 1.11, vz, { lit: true }); // mirror and its light
    put(box, STEEL, 0.01, 0.01, 0.3, L + 0.05, 0.82, P - 0.3); put(box, main, 0.02, 0.26, 0.2, L + 0.05, 0.69, P - 0.3, { look: 'CLOTH' }); put(box, soft, 0.3, 0.014, 0.2, cx, 0.034, zm + 0.1, { look: 'CLOTH' }); put(ball, 0xfff4dc, 0.07, 0.035, 0.07, cx, top - 0.03, zm, { lit: true });

    // the owner's own room
    if (wide) {
      const l = -X + bed + 0.04, q = X - bath - 0.04, w = q - l, c = (l + q) / 2, k = r.home.love, b = Z0 + 0.16; rug(c, zm + 0.12, w * 0.7, back * 0.42, soft); lampAt(c, zm);
      const desk = (hex) => { table(c, b + 0.04, Math.min(0.8, w * 0.8), 0.3, 0.42); put(box, 0x1f2937, 0.3, 0.2, 0.02, c, 0.6, b); put(box, hex, 0.27, 0.17, 0.022, c, 0.6, b + 0.003, { lit: true }); put(box, 0x2b2f36, 0.22, 0.012, 0.08, c, 0.445, b + 0.12); chair(c, b + 0.36, 0, 1); };
      if (k === 'books') { shelf(l + w * 0.27, b - 0.04, w * 0.46); shelf(q - w * 0.27, b - 0.04, w * 0.46); put(ball, main, 0.2, 0.15, 0.2, c, 0.13, zm + 0.12); put(box, BOOKS[1], 0.13, 0.02, 0.17, c + 0.25, 0.05, zm + 0.2, { ry: 0.4 }); }
      else if (k === 'music') { put(box, 0x17191d, Math.min(0.85, w * 0.85), 0.5, 0.2, c, 0.35, b); put(box, WHITE, Math.min(0.78, w * 0.78), 0.02, 0.1, c, 0.46, b + 0.14); for (let i = 0; i < 9; i++) put(box, 0x111111, 0.018, 0.02, 0.06, c - 0.28 + i * 0.07, 0.475, b + 0.125); put(box, DARK, 0.4, 0.05, 0.18, c, 0.25, b + 0.4); put(ball, 0xb5712f, 0.11, 0.15, 0.04, q - 0.14, 0.22, zm + 0.12); put(box, DARK, 0.03, 0.42, 0.025, q - 0.14, 0.52, zm + 0.12); }
      else if (k === 'art') { for (const a of [-1, 1]) put(box, WOOD, 0.025, 0.95, 0.025, c + a * 0.16, 0.47, b + 0.1, { rz: a * 0.12 }); put(box, WHITE, 0.46, 0.4, 0.025, c, 0.68, b + 0.13); put(ball, main, 0.1, 0.08, 0.02, c - 0.08, 0.72, b + 0.14); put(ball, GOLD, 0.06, 0.06, 0.02, c + 0.11, 0.76, b + 0.14); put(box, 0x4d7a4a, 0.44, 0.1, 0.028, c, 0.54, b + 0.13); put(cyl, WOOD, 0.11, 0.26, 0.11, c + 0.1, 0.13, b + 0.42); picture(l + 0.02, 0.95, zm + 0.1, 0.3, 0.3, true, GOLD, main); }
      else if (k === 'stars') { put(box, 0x111a33, w * 0.9, 0.62, 0.02, c, 1.02, Z0 + 0.02); for (let i = 0; i < 16; i++) put(ball, 0xfff6d5, 0.011, 0.011, 0.011, c + w * 0.42 * Math.sin(i * 7.1), 1.02 + 0.27 * Math.sin(i * 3.7), Z0 + 0.04, { lit: true }); for (let i = 0; i < 3; i++) put(cyl, DARK, 0.012, 0.5, 0.012, c + Math.sin(i * 2.1) * 0.09, 0.24, b + 0.3 + Math.cos(i * 2.1) * 0.09); put(cyl, WHITE, 0.055, 0.5, 0.055, c, 0.6, b + 0.3, { rx: 0.9 }); put(cyl, GOLD, 0.06, 0.04, 0.06, c, 0.43, b + 0.1, { rx: 0.9 }); }
      else if (k === 'garden') { for (const y of [0.3, 0.62, 0.94]) { put(box, WOOD, w * 0.85, 0.025, 0.2, c, y, b - 0.02); for (let i = 0; i < 4; i++) { const px = c + (i - 1.5) * w * 0.2; put(cyl, 0xb5653a, 0.045, 0.08, 0.045, px, y + 0.05, b - 0.02); put(window.VyomaLeafy(), [0x58803a, 0x6f9446, 0x456b33][i % 3], 0.085, 0.1, 0.085, px, y + 0.15, b - 0.02, { ry: i * 2 + y }); if (i % 2) put(ball, [0xf472b6, 0xfacc15][(i >> 1) % 2], 0.03, 0.03, 0.03, px, y + 0.22, b + 0.02); } } plant(q - 0.15, zm + 0.1); put(cyl, 0x2f6f8f, 0.07, 0.12, 0.07, c, 0.08, zm + 0.15); }
      else if (k === 'work') { table(c, b + 0.03, w * 0.82, 0.3, 0.44); put(box, 0x9a7b52, w * 0.82, 0.42, 0.02, c, 0.95, Z0 + 0.02); for (let i = 0; i < 5; i++) { put(box, i % 2 ? 0xb4413c : DARK, 0.03, 0.1, 0.02, c + (i - 2) * w * 0.15, 0.88, Z0 + 0.045); put(box, STEEL, i % 2 ? 0.02 : 0.08, i % 2 ? 0.14 : 0.04, 0.02, c + (i - 2) * w * 0.15, 0.99, Z0 + 0.045); } put(box, 0xb4413c, 0.22, 0.1, 0.12, c - 0.14, 0.51, b + 0.03); put(cyl, GOLD, 0.06, 0.04, 0.06, c + 0.16, 0.48, b + 0.05); }
      else if (k === 'calm') { for (const a of [-1, 1]) { put(box, main, 0.24, 0.02, 0.6, c + a * w * 0.2, 0.04, zm + 0.05, { look: 'CLOTH' }); put(cyl, CREAM, 0.04, 0.09, 0.04, c + a * w * 0.34, 0.08, b); put(ball, 0xffc46b, 0.015, 0.03, 0.015, c + a * w * 0.34, 0.15, b, { lit: true }); } put(cyl, GOLD, 0.2, 0.02, 0.2, c, 0.95, Z0 + 0.03, { rx: Math.PI / 2 }); plant(c, b, 0.8); }
      else if (k === 'play') { for (let i = 0; i < 5; i++) put(box, [0xef4444, 0x3b82f6, 0xfacc15, 0x22c55e, 0xf97316][i], 0.12, 0.12, 0.12, c + [-.14, 0, .14, -.07, .07][i], i < 3 ? 0.08 : 0.2, b + 0.06); put(ball, 0xef4444, 0.1, 0.1, 0.1, q - 0.16, 0.12, zm + 0.2); put(ball, 0xb5835a, 0.09, 0.11, 0.08, l + 0.16, 0.13, zm); put(ball, 0xb5835a, 0.065, 0.065, 0.06, l + 0.16, 0.28, zm); }
      else if (k === 'kitchen') { for (const y of [0.35, 0.65, 0.95]) { put(box, WOOD, w * 0.85, 0.025, 0.2, c, y, b - 0.02); for (let i = 0; i < 5; i++) put(cyl, [0xd9a441, 0xb4413c, 0x7f9a4a, 0xe0d5c0, 0x8a5a33][(i + y * 10 | 0) % 5], 0.045, 0.12, 0.045, c + (i - 2) * w * 0.16, y + 0.075, b - 0.02); } for (const a of [-1, 1]) put(ball, 0xcbb07a, 0.13, 0.17, 0.12, c + a * 0.16, 0.16, b + 0.14); }
      else { desk(0x7cc4e8); shelf(q - 0.17, zm + 0.02, 0.26); picture(l + 0.02, 0.95, zm + 0.1, 0.3, 0.24, true); }
    }

    // living room on one side, kitchen and dining on the other, the way in between
    { // the owner's name, facing whoever comes in
      const cv = document.createElement('canvas'); cv.width = 512; cv.height = 96; const c = cv.getContext('2d'); c.fillStyle = '#f7f1e3'; c.fillRect(0, 0, 512, 96); c.strokeStyle = '#b98a3a'; c.lineWidth = 10; c.strokeRect(5, 5, 502, 86); c.fillStyle = '#3b2a1a'; c.font = 'bold 52px Georgia, serif'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(`${r.owner}\u2019s Home`, 256, 50, 470);
      const m = new THREE.Mesh(new THREE.PlaneGeometry(1, 0.19), new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(cv) })); m.position.set(0, 1.46, P + WALL / 2 + 0.012); g.add(m);
    }
    const D = Z1 - P, mz = (P + Z1) / 2, SX = -X + 0.24, sl = Math.min(1.0, D - 0.3);
    put(box, main, 0.4, 0.17, sl, SX, 0.13, mz, { look: 'CLOTH' }); put(box, main, 0.1, 0.34, sl, SX - 0.15, 0.3, mz, { look: 'CLOTH' }); for (const a of [-1, 1]) { put(box, main, 0.4, 0.26, 0.09, SX, 0.17, mz + a * sl / 2, { look: 'CLOTH' }); put(box, a > 0 ? GOLD : CREAM, 0.07, 0.17, 0.19, SX - 0.06, 0.3, mz + a * sl * 0.27, { look: 'CLOTH' }); }
    const room2 = X - 0.5; if (room2 > 1.2) { rug(SX + 0.52, mz, 0.62, sl); table(SX + 0.52, mz, 0.26, Math.min(0.5, sl * 0.6), 0.2); put(cyl, WHITE, 0.03, 0.05, 0.03, SX + 0.52, 0.245, mz + 0.08); put(box, BOOKS[1], 0.1, 0.02, 0.13, SX + 0.52, 0.23, mz - 0.1); }
    picture(-X + 0.02, 1.02, mz, Math.min(0.6, D * 0.4), 0.34, true); plant(-X + 0.16, Z1 - 0.17, 0.9);
    const tv = -X + (bed - 0.62) / 2; if (bed - 0.62 > 0.45) { put(box, DARK, bed - 0.72, 0.2, 0.14, tv, 0.12, P + 0.12); put(box, 0x15181d, Math.min(0.56, bed - 0.7), 0.32, 0.02, tv, 0.5, P + 0.06); put(box, 0x4a90b8, Math.min(0.52, bed - 0.74), 0.28, 0.022, tv, 0.5, P + 0.063, { lit: true }); }
    const kl = Math.min(1.35, D - 0.45), kz = P + 0.08 + kl / 2, KX = X - 0.16; // kitchen along the outer wall
    put(box, soft, 0.3, 0.42, kl, KX, 0.21, kz); put(box, 0xe9dfcf, 0.33, 0.035, kl + 0.02, KX - 0.01, 0.44, kz); for (let i = 0, n = Math.round(kl / 0.3); i < n; i++) { put(box, WHITE, 0.012, 0.32, kl / n - 0.03, KX - 0.155, 0.22, kz - kl / 2 + (i + 0.5) * kl / n); put(box, STEEL, 0.015, 0.012, 0.08, KX - 0.165, 0.34, kz - kl / 2 + (i + 0.5) * kl / n); }
    put(box, 0x22262c, 0.24, 0.012, 0.28, KX, 0.463, kz + kl * 0.28); for (const a of [-1, 1]) put(cyl, 0x4b5563, 0.045, 0.008, 0.045, KX, 0.473, kz + kl * 0.28 + a * 0.07); put(cyl, STEEL, 0.06, 0.08, 0.06, KX, 0.515, kz + kl * 0.28 - 0.07); put(box, STEEL, 0.2, 0.012, 0.24, KX, 0.461, kz - kl * 0.12); put(cyl, STEEL, 0.01, 0.12, 0.01, KX + 0.1, 0.52, kz - kl * 0.12); put(box, STEEL, 0.08, 0.012, 0.012, KX + 0.06, 0.58, kz - kl * 0.12);
    put(box, 0xdfe4e8, 0.3, 1.02, 0.3, KX, 0.51, kz - kl / 2 + 0.16); put(box, 0x9aa3ab, 0.012, 0.012, 0.28, KX - 0.152, 0.68, kz - kl / 2 + 0.16); put(box, STEEL, 0.02, 0.2, 0.015, KX - 0.165, 0.82, kz - kl / 2 + 0.06); // fridge
    put(box, WOOD, 0.2, 0.28, kl - 0.36, X - 0.11, 0.98, kz + 0.17); for (let i = 0; i < 3; i++) put(ball, [0xe2583e, 0xf0a63a, 0x7fae4a][i], 0.035, 0.035, 0.035, KX - 0.04, 0.49, kz + (i - 1) * 0.06 + kl * 0.08);
    if (X > 1.6) { const dx = X - 0.78, dz = Z1 - 0.42; table(dx, dz, 0.44, 0.36, 0.36); chair(dx - 0.34, dz, -1, 0); chair(dx + 0.34, dz, 1, 0); put(cyl, 0xe8e2d6, 0.07, 0.02, 0.07, dx, 0.39, dz); put(ball, 0xf0a63a, 0.035, 0.035, 0.035, dx, 0.42, dz); lampAt(dx, dz); } else plant(X - 0.16, Z1 - 0.17, 0.8);
    return g;
  }
  const bed = (q) => { const [k, r] = inner(q), { X, Z0, P, way } = layout(r), l = Math.min(1.16, P - Z0 - 0.06); return { cx: r.x, cz: r.z, x: r.x + (-X + 0.42) * way * k, y: r.y + 0.085 + 0.31 * k + 0.05, head: r.z + (Z0 + 0.1) * k, len: (l - 0.08) * k, door: q.d / 2 + 0.75 }; };
  const rooms = (r) => layout(r).wide ? 5 : 4;
  const doorway = (x, z) => (window._rooms || []).some(r => r.home && Math.abs(x - r.x) < 1 && z > r.z + r.d / 2 - 0.2 && z < r.z + r.d / 2 + 2.6); // no lamp post in front of a door
  window.VyomaHomes = { doorway, plan, build, furnish, bed, rooms };
})();
