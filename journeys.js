// Getting around: the long road from the city to the western beach, days at the sea, and visits to
// apartments and skyscrapers through the door and up the lift. A journey is a generator that moves one
// citizen a little per simulation step, so it can be left at any moment (called by name, bedtime).
window.VyomaTrips = (() => {
  'use strict';
  const PHONE = window.VYOMA_PHONE;
  const WALK = 0.055, DRIVE = 0.16, LANE = 0.68, PATH = 2.1;   // same speeds and lanes as in the city
  const AT_BEACH = 8, IN_BUILDINGS = PHONE ? 6 : 10;           // most people away at once, so the city is never empty
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const any = (a) => a[Math.floor(Math.random() * a.length)];

  // ---------------------------------------------------------------- the road
  // The gentlest line over the western mountains (a real pass between two peaks), as points from east to west
  const WEST = -103, END = -268, HALF = 1.8, EDGE = 2.4, SIDE = 3.1;
  const BENDS = [[-55, -6], [-72, -6], [-84, -6], [-95, -7], [-104, -8.8], [-113, -9.4], [-122, -8.3], [-131, -8], [-140, -8.2], [-149, -9.2], [-158, -10], [-167, -11.9], [-176, -13.4], [-185, -13], [-203, -11], [-221, -11], [-239, -9.7], [-257, -7.4], [-268, -6], [-280, -5]].map(([x, z], i) => { if (i < 2) return [[-60, -6], [-96, -6]][i]; const r = Math.hypot(x, z + 6), k = window.VyomaSize.now(r) / r; return [x * k, (z + 6) * k - 6]; });
  const zTable = Array.from({ length: WEST - END + 3 }, (_, i) => {
    const x = WEST + 1 - i; let k = 1; while (k < BENDS.length - 3 && x < BENDS[k + 1][0]) k++;
    const [a, b, c, d] = [BENDS[k - 1], BENDS[k], BENDS[k + 1], BENDS[k + 2]], w = c[0] - b[0], t = clamp((x - b[0]) / w, 0, 1);
    const m0 = (c[1] - a[1]) / (c[0] - a[0]) * w, m1 = (d[1] - b[1]) / (d[0] - b[0]) * w, t2 = t * t, t3 = t2 * t;
    return (2 * t3 - 3 * t2 + 1) * b[1] + (t3 - 2 * t2 + t) * m0 + (3 * t2 - 2 * t3) * c[1] + (t3 - t2) * m1;
  });
  const read = (table, x, x0) => { const f = clamp(x0 - x, 0, table.length - 1.001), i = Math.floor(f); return table[i] + (table[i + 1] - table[i]) * (f - i); };
  const zAt = (x) => x >= WEST ? -6 : read(zTable, x, WEST + 1);
  const turn = (x) => x >= WEST ? 0 : (zAt(x + 0.5) - zAt(x - 0.5));
  // a point beside the middle line: off > 0 is the south side
  const point = (x, off) => { const m = turn(x), L = Math.hypot(1, m); return [x - m * off / L, zAt(x) + off / L]; };
  // is this spot on the road, or within "margin" of it? Trees and rocks are placed elsewhere.
  const onRoad = (x, z, margin = 1.5) => (x < WEST + 2 && x > END - 3 && Math.abs(z - zAt(x)) < SIDE + margin) || (x < -270 && x > -287 && Math.abs(z + 5) < 24); // and the stretch of sand at its end

  let level = null, lean = null;
  function grade() { // an even surface that lies just above the ground, so it neither floats nor sinks
    const n = WEST - END + 1, offs = [-2.9, -2.2, -1.5, -0.75, 0, 0.75, 1.5, 2.2, 2.9], soft = (a, r) => a.map((_, i) => { let s = 0, w = 0; for (let j = -r; j <= r; j++) if (i + j >= 0 && i + j < n) { const g = Math.exp(-j * j / (r * 1.2)); s += a[i + j] * g; w += g; } return s / w; });
    const ground = Array.from({ length: n }, (_, i) => offs.map(o => Math.max(...[-0.5, 0, 0.5].map(q => lawnY(...point(WEST - i + q, o))))));
    lean = soft(ground.map(g => g.reduce((s, y, k) => s + y * offs[k], 0) / offs.reduce((s, o) => s + o * o, 0)), 5).map((t, i) => t * clamp((i - 1) / 5, 0, 1));
    const least = ground.map((g, i) => Math.max(...g.map((y, k) => y - lean[i] * offs[k])) + 0.024 + 0.026 * clamp(i / 6, 0, 1));
    const wide = least.map((_, i) => Math.max(...least.slice(Math.max(0, i - 1), i + 2)));
    level = soft(wide, 4).map((y, i) => Math.max(y, least[i])); level[0] = least[0];
  }
  // height of the road under a point, or null beside it
  function surface(x, z) {
    if (x > WEST || x < END) return null;
    const off = (z - zAt(x)) / Math.hypot(1, turn(x)), a = Math.abs(off); if (a > SIDE) return null;
    if (!level) grade();
    const y = read(level, x, WEST) + read(lean, x, WEST) * clamp(off, -EDGE, EDGE);
    return a <= EDGE ? y : y + (lawnY(x, z) - y) * (a - EDGE) / (SIDE - EDGE);
  }
  const ground = (x, z) => { const r = surface(x, z); return r === null ? groundY(x, z) : r; };

  const SPOTS = []; // places to sit, two under each parasol
  function buildRoad() {
    if (!level) grade();
    const g = new THREE.Group(), n = level.length; g.name = 'beachRoad';
    const add = (geo, mat, look, x = 0, y = 0, z = 0) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); m.userData.look = look; m.receiveShadow = true; g.add(m); return m; };
    // ribbon between offsets a and b; lift in height; from/to in road metres
    const ribbon = (p, ix, a, b, lift, from, to, dropB) => {
      const steps = Math.max(1, Math.round(to - from));
      for (let i = 0; i <= steps; i++) {
        const x = WEST - (from + (to - from) * i / steps), y = read(level, x, WEST), t = read(lean, x, WEST), k = p.length / 3;
        for (const o of [a, b]) { const [px, pz] = point(x, o); p.push(px, o === b && dropB ? lawnY(px, pz) - 0.12 : y + t * clamp(o, -EDGE, EDGE) + lift, pz); }
        if (i < steps) { if (a < b) ix.push(k, k + 2, k + 1, k + 1, k + 2, k + 3); else ix.push(k, k + 1, k + 2, k + 1, k + 3, k + 2); }
      }
    };
    const shape = (fill) => { const p = [], ix = [], geo = new THREE.BufferGeometry(); fill(p, ix); geo.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); geo.setIndex(ix); geo.computeVertexNormals(); return geo; };
    const L = n - 1, std = (c, r) => new THREE.MeshStandardMaterial({ color: c, roughness: r });
    add(shape((p, ix) => ribbon(p, ix, -HALF, HALF, 0, 0, L)), std(0x1e293b, 0.85), 'ASPHALT');
    add(shape((p, ix) => { for (const s of [-1, 1]) { ribbon(p, ix, s * HALF, s * EDGE, -0.008, 0, L); ribbon(p, ix, s * EDGE, s * (EDGE + 0.5), -0.008, 0, L, true); } }), std(0x64748b, 0.9), 'PAVING');
    add(shape((p, ix) => { for (const s of [-0.09, 0.09]) ribbon(p, ix, s - 0.035, s + 0.035, 0.012, 2, L); }), new THREE.MeshBasicMaterial({ color: 0xfacc15 }), 'PAINT');
    add(shape((p, ix) => { for (let d = 2.4; d < L - 1; d += 2.2) for (const s of [-0.9, 0.9]) ribbon(p, ix, s - 0.04, s + 0.04, 0.012, d, d + 0.9); }), new THREE.MeshBasicMaterial({ color: 0xe2e8f0 }), 'PAINT');
    const pole = new THREE.CylinderGeometry(0.05, 0.07, 2.35, 8), arm = new THREE.BoxGeometry(0.05, 0.05, 0.42), cap = new THREE.ConeGeometry(0.22, 0.12, 8), bulb = new THREE.SphereGeometry(0.131, 10, 10);
    const iron = new THREE.MeshStandardMaterial({ color: 0x334155, metalness: 0.6, roughness: 0.4 }), lit = new THREE.MeshBasicMaterial({ color: 0xfde68a });
    for (let d = 12, s = 1; d < L; d += 22, s = -s) { // street lamps on alternating sides
      const [x, z] = point(WEST - d, s * 2.62), y = lawnY(x, z);
      add(pole, iron, '', x, y + 1.16, z); add(arm, iron, '', x, y + 2.32, z - s * 0.18); add(cap, iron, '', x, y + 2.34, z - s * 0.34); add(bulb, lit, '', x, y + 2.24, z - s * 0.34);
    }
    // parasols and mats on the sand at the end of the road
    const cone = new THREE.ConeGeometry(1.05, 0.42, 14), post = new THREE.CylinderGeometry(0.03, 0.03, 1.8, 7), mat = new THREE.BoxGeometry(1.5, 0.03, 0.56);
    [[-274.5, -25, 0xe2574c], [-276, -18, 0x2f9c95], [-273.5, -12.5, 0xf0b429], [-275.5, 1, 0x3f7fbf], [-274, 8, 0xe2574c], [-276, 15, 0xf0b429]].forEach(([x, z, c]) => {
      const y = groundY(x, z), cloth = std(c, 0.8);
      add(post, std(0xd6c7a8, 0.7), '', x, y + 0.85, z); add(cone, cloth, '', x, y + 1.72, z);
      for (const s of [-0.62, 0.62]) { add(mat, cloth, '', x - 0.15, groundY(x - 0.15, z + s) + 0.03, z + s); SPOTS.push({ x: x + 0.1, z: z + s, by: null }); }
    });
    localLifeGroup.add(g);
  }

  // ---------------------------------------------------------------- finding the way on foot
  // A* on half-metre squares round every building; a doorway is open only from the front
  const S = 0.5, W = 444, OX = -111, OZ = -117; let grid = null, gridFor = -1;
  function walls() {
    const list = window._cityBuildingFootprints || [];
    if (grid && gridFor === list.length) return grid;
    grid = new Uint8Array(W * W); gridFor = list.length;
    const near = [0, 12.5, 26, 40, 56, 72, 90], road = (d) => near.some((r, i) => Math.abs(Math.abs(d) - r) < (i ? 1.3 : 2.5));
    for (let j = 0; j < W; j++) for (let i = 0; i < W; i++) grid[j * W + i] = road(OX + i * S) || road(OZ + j * S + 6) ? 10 : window.VyomaGrowth.slow(OX + i * S, OZ + j * S) ? 34 : 17; // round the crops, not over them
    for (const b of list) for (let j = Math.max(0, Math.floor((b.z - b.r - 1 - OZ) / S)); j <= Math.min(W - 1, (b.z + b.r + 1 - OZ) / S); j++) for (let i = Math.max(0, Math.floor((b.x - b.r - 1 - OX) / S)); i <= Math.min(W - 1, (b.x + b.r + 1 - OX) / S); i++) {
      const dx = OX + i * S - b.x, dz = OZ + j * S - b.z;
      if ((b.w ? Math.abs(dx) < b.w / 2 + 0.2 && Math.abs(dz) < b.d / 2 + 0.2 : Math.hypot(dx, dz) < b.r - 0.15) && !(b.open ? b.open(dx, dz) : Math.abs(dx) < 0.52 && dz > -0.6)) grid[j * W + i] = 0;
    }
    const seen = new Uint8Array(W * W), edge = [Math.round((-6 - OZ) / S) * W + Math.round(-OX / S)]; seen[edge[0]] = 1; // whatever cannot be reached from the main crossing is closed
    while (edge.length) { const k = edge.pop(), i = k % W; for (const q of [i ? k - 1 : -1, i < W - 1 ? k + 1 : -1, k - W, k + W]) if (q >= 0 && q < W * W && grid[q] && !seen[q]) { seen[q] = 1; edge.push(q); } }
    for (let k = 0; k < W * W; k++) if (!seen[k]) grid[k] = 0;
    return grid;
  }
  function route(x0, z0, x1, z1) {
    const g = walls(), cell = (x, z) => { // nearest open square
      const ci = clamp(Math.round((x - OX) / S), 0, W - 1), cj = clamp(Math.round((z - OZ) / S), 0, W - 1); let best = -1, far = 1e9;
      for (let r = 0; r < 14 && best < 0; r++) for (let j = -r; j <= r; j++) for (let i = -r; i <= r; i++) { const a = ci + i, b = cj + j; if (Math.max(Math.abs(i), Math.abs(j)) !== r || a < 0 || b < 0 || a >= W || b >= W || !g[b * W + a]) continue; const d = Math.hypot(OX + a * S - x, OZ + b * S - z); if (d < far) { far = d; best = b * W + a; } }
      return best;
    };
    const from = cell(x0, z0), to = cell(x1, z1); if (from < 0 || to < 0) return null;
    const cost = new Float32Array(W * W).fill(1e9), back = new Int32Array(W * W).fill(-1), heap = [[0, from]]; cost[from] = 0;
    const push = (e) => { let i = heap.push(e) - 1; while (i) { const p = (i - 1) >> 1; if (heap[p][0] <= e[0]) break; heap[i] = heap[p]; i = p; } heap[i] = e; };
    const pop = () => { const top = heap[0], e = heap.pop(); if (heap.length) { let i = 0; for (;;) { let c = 2 * i + 1; if (c >= heap.length) break; if (c + 1 < heap.length && heap[c + 1][0] < heap[c][0]) c++; if (heap[c][0] >= e[0]) break; heap[i] = heap[c]; i = c; } heap[i] = e; } return top; };
    const ti = to % W, tj = Math.floor(to / W), left = (k) => Math.hypot(k % W - ti, Math.floor(k / W) - tj) * 14, done = new Uint8Array(W * W);
    while (heap.length) {
      const k = pop()[1]; if (k === to) break; if (done[k]) continue; done[k] = 1;
      const i = k % W, j = Math.floor(k / W);
      for (let b = -1; b <= 1; b++) for (let a = -1; a <= 1; a++) {
        if (!a && !b || i + a < 0 || j + b < 0 || i + a >= W || j + b >= W) continue;
        const q = k + a + b * W; if (!g[q] || a && b && (!g[k + a] || !g[k + b * W])) continue;
        const c = cost[k] + g[q] * (a && b ? 1.414 : 1); if (c < cost[q]) { cost[q] = c; back[q] = k; push([c + left(q), q]); }
      }
    }
    if (back[to] < 0 && from !== to) return null;
    const raw = []; for (let k = to; k >= 0; k = back[k]) raw.unshift([OX + k % W * S, OZ + Math.floor(k / W) * S]);
    const clear = (a, b) => { const n = Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / 0.2); for (let i = 1; i < n; i++) { const t = i / n; if (!g[Math.round((a[1] + (b[1] - a[1]) * t - OZ) / S) * W + Math.round((a[0] + (b[0] - a[0]) * t - OX) / S)]) return false; } return true; };
    const out = []; for (let i = 0; i < raw.length;) { let j = Math.min(raw.length - 1, i + 12); while (j > i + 1 && !clear(raw[i], raw[j])) j--; if (j === i) break; out.push(raw[j]); i = j; } // rounder corners, a few metres at a time
    return out;
  }

  // everyday walks: the next point on a path round the buildings and in by the front door, or null
  function walkTo(o, x, z) {
    if (Math.hypot(o.x, o.z + 6) > 110 || Math.hypot(x, z + 6) > 110) { o.walk = null; return null; }
    let w = o.walk;
    if (!w || Math.abs(w.x - x) + Math.abs(w.z - z) > 0.6 || year - w.at > 2 || Math.hypot(o.x - w.ox, o.z - w.oz) > 0.5) { // a new place to go, or moved by something else
      const way = Math.hypot(x - o.x, z - o.z) < 1.2 ? [] : route(o.x, o.z, x, z); if (!way) { o.walk = null; return null; }
      w = o.walk = { x, z, way, i: 0 };
    }
    while (w.i < w.way.length && Math.hypot(w.way[w.i][0] - o.x, w.way[w.i][1] - o.z) < 0.4) w.i++;
    w.at = year; w.ox = o.x; w.oz = o.z; o.onPath = year;
    return w.i < w.way.length ? w.way[w.i] : [x, z];
  }

  // ---------------------------------------------------------------- moving
  const face = (o, x, z) => { if (Math.hypot(x - o.x, z - o.z) > 0.01) o.worldMesh.rotation.y = Math.atan2(x - o.x, z - o.z); };
  function* follow(o, pts, speed = WALK) {
    for (const [x, z] of pts) for (let n = 0; n < 4000; n++) { // the limit frees anyone who is blocked
      const dx = x - o.x, dz = z - o.z, d = Math.hypot(dx, dz); if (d < speed * 1.5) break;
      o.x += dx / d * speed; o.z += dz / d * speed; face(o, x, z); yield;
    }
  }
  // along the boulevard and the beach road; dir -1 is towards the sea
  function* travel(o, dir, off, speed, stop) {
    while (dir < 0 ? o.x > stop && !o.trip.leave : o.x < stop) { // told to leave on the way there: turn round
      const [x, z] = point(clamp(o.x + dir * 1.6, END, 60), off), dx = x - o.x, dz = z - o.z, d = Math.hypot(dx, dz) || 1;
      if (d < speed) break;
      if (o.inVehicle && window.VyomaWall.queue(o)) { yield; continue; }
      o.x += dx / d * speed; o.z += dz / d * speed; o.worldMesh.rotation.y = Math.atan2(dx, dz);
      o.carTilt = o.inVehicle && Math.hypot(o.x, o.z + 6) > 109.4 ? Math.atan((ground(o.x + dir * 0.6, o.z) - ground(o.x - dir * 0.6, o.z)) / 1.2) : 0;
      yield;
    }
    o.carTilt = 0;
  }
  const say = (o, text) => { o.currentActivity = text; };
  const late = (t) => t.leave || performance.now() > t.until;

  // ---------------------------------------------------------------- a day at the beach
  const FUN = { shore: 'Walking along the shore', sit: 'Sitting by the sea', rest: 'Resting on a beach mat', play: 'Playing on the beach', chat: 'Chatting by the sea', watch: 'Watching the sea', boat: 'Sailing on the sea', dive: 'Scuba diving at the coral reef' };
  const TURN = 22000; // how long one thing lasts before the next
  function lie(o, m) { // on their back on the mat, the head under the parasol
    o.sitting = false; o.lying = true; o.x = m.x - .68; o.z = m.z; o.tripY = groundY(m.x - .25, m.z) + .115; o.worldMesh.rotation.order = 'YXZ'; o.worldMesh.rotation.set(-Math.PI / 2, -Math.PI / 2, 0);
  }
  function stand(o) { if (!o.lying) return; o.lying = false; o.tripY = null; o.worldMesh.rotation.set(0, -Math.PI / 2, 0); o.worldMesh.rotation.order = 'XYZ'; }
  function* beach(o, t) {
    const { ride, party } = t, i = party.who.indexOf(o), side = i % 2 ? 1 : -1;
    if (o.x > WEST) {
      say(o, 'Setting out for the beach');
      const gx = ride ? clamp(o.x, -78, 78) : WEST + 1, way = route(o.x, o.z, gx, -6 + (ride ? -LANE : -PATH));
      yield* follow(o, way || [[gx, -6 - PATH]]);
    }
    if (t.leave) return;
    o.inVehicle = ride; say(o, ride ? 'Riding the beach road to the sea' : 'Walking the beach road');
    yield* travel(o, -1, ride ? -LANE : -PATH, ride ? DRIVE : WALK, END + 4 + i * 2.2 * (ride ? 1 : 0));
    if (t.leave) { yield* goHome(o, ride); return; }
    if (ride) { o.inVehicle = false; const k = bays.findIndex(b => !b), b = k < 0 ? 8 : k; bays[b] = o; o.parked = { x: END + 6 + (b % 4) * 2.4, z: zAt(END + 8) + (b < 4 ? -4.4 : 4.4), ry: b < 4 ? Math.PI : 0 }; }
    party.start = party.start || performance.now(); t.until = performance.now() + t.stay; t.there = t.been = true;
    let seat = null;
    try {
      while (!late(t)) {
        const k = Math.floor((performance.now() - party.start) / TURN), here = party.who.filter(p => p.trip && p.trip.there), pair = here.length > 1 && i < 2;
        let what = party.plan[k % party.plan.length]; if (what === 'chat' && !pair) what = 'watch'; if (what === 'watch' && k % 2) what = 'rest';
        const z0 = party.z + Math.sin(k * 2.4) * 9, same = () => !late(t) && Math.floor((performance.now() - party.start) / TURN) === k;
        if (what === 'boat' || what === 'dive') { const once = t.did !== k; t.did = k; if (once && (yield* what === 'boat' ? window.VyomaUnder.aboard(o, party, 'reef', () => late(t), 'sail') : window.VyomaUnder.scuba(o, 'reef', () => late(t), 60))) continue; what = 'shore'; }
        say(o, FUN[what]);
        if (what === 'shore') { for (let d = side; same(); d = -d) { const x = -280.6 - i * 0.5; yield* until(follow(o, [[x, z0 + d * 5]], WALK * 0.75), same); } }
        else if (what === 'sit' || what === 'rest') {
          seat = seat || SPOTS.filter(s => !s.by).sort((a, b) => Math.abs(a.z - party.z) - Math.abs(b.z - party.z))[0] || null;
          if (seat) { seat.by = o; yield* until(follow(o, [[seat.x + 0.9, seat.z], [seat.x, seat.z]]), same); if (what === 'rest' && !late(t)) lie(o, seat); else { o.worldMesh.rotation.y = -Math.PI / 2; o.sitting = true; } }
          while (!late(t) && party.plan[Math.floor((performance.now() - party.start) / TURN) % party.plan.length] === (what === 'rest' ? party.plan[k % party.plan.length] : 'sit') && (what !== 'rest' || same())) yield; // no need to get up in between
          o.sitting = false; stand(o);
        } else {
          const gap = what === 'play' ? 1.5 : 0.42, x = what === 'play' ? -277.5 : -281.4;
          if (what === 'play' && !pair) { for (let d = 1; same(); d = -d) yield* until(follow(o, [[-279 + d * 1.8, z0 + d * 1.4]], WALK * 1.35), same); continue; }
          yield* until(follow(o, [[x, z0 + (pair ? side * gap : i * 0.9)]]), same);
          const pal = pair ? party.who[1 - i] : null;
          while (same()) {
            if (what === 'watch' || !pal) o.worldMesh.rotation.y = -Math.PI / 2; else face(o, pal.x, pal.z);
            if (what === 'play' && i === 0 && pal && Math.abs(pal.x - x) < 0.5 && Math.hypot(pal.x - o.x, pal.z - o.z) < 4) toss(party, o, pal);
            yield;
          }
          if (party.ball) party.ball.visible = false;
        }
      }
    } finally { stand(o); if (seat) seat.by = null; o.sitting = false; if (party.ball) party.ball.visible = false; }
    t.there = false; say(o, 'Heading home from the beach');
    const p = o.parked; if (p) yield* follow(o, [[p.x, p.z]]);
    yield* goHome(o, !!p);
  }
  const bays = new Array(8).fill(null);
  function* until(it, ok) { while (ok() && !it.next().done) yield; }
  function* goHome(o, ride) { // back along the road from wherever they are
    if (ride) freeBay(o);
    const x = clamp(o.x, END + 2, WEST), off = ride ? LANE : PATH; yield* follow(o, [point(x, off)], ride ? DRIVE : WALK);
    o.inVehicle = ride; say(o, ride ? 'Riding home from the beach' : 'Walking home from the beach');
    yield* travel(o, 1, off, ride ? DRIVE : WALK, ride ? -14 : WEST + 1);
    o.inVehicle = false;
    if (ride) yield* follow(o, [[o.x, -6 + PATH]]);
  }
  function freeBay(o) { const b = bays.indexOf(o); if (b >= 0) bays[b] = null; o.parked = null; }
  let ballGeo = null;
  function toss(party, a, b) {
    if (!party.ball) { ballGeo = ballGeo || new THREE.SphereGeometry(0.11, 14, 10); party.ball = new THREE.Mesh(ballGeo, new THREE.MeshStandardMaterial({ color: 0xe8513d, roughness: 0.5 })); localWorldGroup.add(party.ball); }
    const t = performance.now() / 1300 % 2, k = t < 1 ? t : 2 - t, y = ground(a.x, a.z) + 0.55; party.ball.visible = true;
    party.ball.position.set(a.x + (b.x - a.x) * (0.1 + 0.8 * k), y + Math.sin(k * Math.PI) * 1.1, a.z + (b.z - a.z) * (0.1 + 0.8 * k));
  }

  // ---------------------------------------------------------------- inside apartments and skyscrapers
  const DOING = { home: 'Relaxing in a flat', office: 'Working at the office', books: 'Reading', work: 'Helping in the workshop', kitchen: 'Having a bite', art: 'Making art in the studio', music: 'Playing the piano', care: 'Getting a check-up', stars: 'Looking through the telescope', play: 'Playing with the children', calm: 'Sitting quietly' };
  function* visit(o, t) {
    const { b, floor } = t, floors = b.floors.length, roof = floor > floors, f = roof ? null : b.floors[floor - 1], side = t.seat % 2 ? 1 : -1, half = b.half;
    const out = doorOf(b);
    say(o, `On the way to ${b.name}`);
    const way = route(o.x, o.z, b.x, out); if (!way) return;
    yield* follow(o, [...way, [b.x, out], [b.x, b.z + half * 0.35]]);       // in by the front door
    if (Math.hypot(o.x - b.x, o.z - b.z) > half + 0.6) return;             // could not get in: give up
    const lift = [b.x - 0.2, b.z - half * 0.42], home = () => { o.tripY = null; o.worldMesh.visible = true; };
    if (!t.leave) {
      say(o, `In the lobby of ${b.name}`); t.in = true;
      for (let n = 0; n < 70; n++) yield;
      yield* follow(o, [lift]);
      const y = roof ? b.roofY : f.y;
      yield* ride(o, b, y); o.tripY = y;
      const what = roof ? 'Enjoying the view from the rooftop' : DOING[window.VyomaRooms.what(b, floor)[0]] || 'Visiting friends';
      say(o, `${what}, ${roof ? '' : `floor ${floor}, `}${b.name}`);
      const r = roof ? half * 0.6 : f.half * 0.55, zs = roof ? (b.ledge || half * 0.5) : f.half * 0.35;
      t.until = performance.now() + t.stay; t.there = t.been = true;
      const desk = roof ? null : window.VyomaWork.above(b, floor, t.seat, o); // upstairs there is work to do as well
      if (desk) {
        yield* until(follow(o, [...desk.way, [desk.x, desk.z]], WALK * 0.7), () => !late(t));
        while (!late(t)) { window.VyomaWork.settle(o, { ...desk, act: o.currentActivity }); yield; }
      }
      while (!late(t)) { // a few steps, a pause, a look outside
        yield* until(follow(o, [[b.x + side * r * (0.3 + Math.random() * 0.7), b.z + zs * (roof ? 1 : 0.4 + Math.random() * 0.6)]], WALK * 0.5), () => !late(t));
        o.worldMesh.rotation.y = roof || Math.random() < 0.6 ? (Math.random() - 0.5) * 0.9 : Math.random() * 6.28;
        for (let n = 240 + Math.random() * 240; n > 0 && !late(t); n--) yield;
      }
      t.there = false; say(o, `Coming down from ${roof ? 'the rooftop' : `floor ${floor}`}, ${b.name}`);
      if (roof) { o.x = b.x + side * 0.3; } else yield* follow(o, [lift]);
      yield* ride(o, b, 0.08); home(); o.x = lift[0]; o.z = lift[1];
    }
    say(o, `Leaving ${b.name}`);
    yield* follow(o, [[b.x, b.z + half * 0.35], [b.x, out]]);               // and out again the same way
  }
  function* ride(o, b, y) { // inside the closed lift car
    o.worldMesh.visible = false; say(o, `In the lift, ${b.name}`);
    const from = o.tripY === null || o.tripY === undefined ? 0.08 : o.tripY, n = Math.round(40 + Math.abs(y - from) * 9);
    for (let i = 1; i <= n; i++) { o.tripY = from + (y - from) * i / n; yield; }
    o.worldMesh.visible = true;
  }

  // ---------------------------------------------------------------- starting, running, ending
  const canReach = (x, z) => { if (x > 120) return false; const g = walls(), k = Math.round((z - OZ) / S) * W + Math.round((x - OX) / S); return !!g[k]; };
  const doorOf = (b) => { const foot = (window._cityBuildingFootprints || []).find(q => Math.hypot(q.x - b.x, q.z - b.z) < 0.3); return b.z + (foot && foot.d ? foot.d / 2 + 0.6 : foot ? foot.r + 0.5 : b.half * 1.4 + 0.5); };
  const alive = () => organisms.filter(o => o.stage >= 4);
  const count = (kind) => alive().filter(o => o.trip && o.trip.kind === kind).length;
  const free = (o) => o && o.stage >= 4 && !o.asleep && !o.stayWithCreator && !o.trip && o.ageGroup !== 'baby';
  const dark = () => { const h = new Date().getHours() + new Date().getMinutes() / 60; return h >= 22.5 || h < 6; };
  const evening = () => { const h = new Date().getHours() + new Date().getMinutes() / 60; return h >= 16.5 || h < 6; }; // time to leave the beach, to be home by sunset
  function begin(o, t, make) { o.mindTrip = null; o.roamRoofY = null; o.inVehicle = false; o.tripY = null; o.trip = t; t.leave = false; t.until = Infinity; t.run = make(o, t); return true; }
  function end(o, done) {
    const t = o.trip; if (!t) return;
    o.trip = null; if (!done) t.run.return(); // lets a half-finished journey give back its seat and ball
    freeBay(o); o.tripY = null; o.inVehicle = false; o.sitting = false; o.carTilt = 0; o.worldMesh.visible = true;
    if (t.over) t.over(!!(done && t.been));
  }
  function step(o) { // one simulation step; the caller places the mesh
    const t = o.trip; if (!t.leave && (dark() || t.kind === 'beach' && evening())) t.leave = true;
    let r; try { r = t.run.next(); } catch (e) { console.warn('journey stopped', e); r = { done: true }; }
    if (r.done) end(o, true);
  }
  // who: one to three citizens. Returns false when it cannot happen now.
  function toBeach(who, { by, doing, stay, why, over } = {}) {
    who = who.filter((o, i) => free(o) && who.indexOf(o) === i).slice(0, 3);
    const h = new Date().getHours(); if (!who.length || h >= 15 || h < 6) return false; // there and back before sunset
    if (who.every(o => o.ageGroup === 'child')) { // children go with a grown-up
      const adult = alive().filter(o => free(o) && o.ageGroup !== 'child').sort((a, b) => Math.hypot(a.x - who[0].x, a.z - who[0].z) - Math.hypot(b.x - who[0].x, b.z - who[0].z))[0];
      if (!adult) return false; who = [...who.slice(0, 2), adult];
    }
    if (count('beach') + who.length > AT_BEACH || alive().filter(o => !o.trip || o.trip.kind !== 'beach').length - who.length < 8) return false;
    const rest = ['shore', 'rest', 'sit', 'watch', 'play', 'chat'].filter(d => d !== doing).sort(() => Math.random() - 0.5);
    if (!rest.slice(0, 2).some((d) => d === 'boat' || d === 'dive') && !/boat|dive/.test(doing)) rest.splice(1, 0, Math.random() < .5 ? 'boat' : 'dive'); // everybody loves the water
    const party = { who, z: -6 + (Math.random() - 0.5) * 24, plan: FUN[doing] ? [doing, rest[0], rest[1], doing] : rest, start: 0, ball: null };
    const ride = by ? by === 'ride' : Math.random() < 0.6;
    who.forEach((o, i) => begin(o, { kind: 'beach', ride, party, why: why || '', stay: clamp(stay || 90000 + Math.random() * 90000, 30000, 300000), over: i ? null : over }, beach));
    return true;
  }
  function toBuilding(o, where, { floor, b, stay, why, over } = {}) {
    if (!free(o) || count('visit') >= IN_BUILDINGS || dark() || Math.abs(o.x) > 52 || Math.abs(o.z + 6) > 52) return false;
    if (!b) {
      const fit = (window._elevators || []).filter(q => canReach(q.x, doorOf(q))).filter(q => where === 'rooftop' ? q.roofY && q.kind !== 'citizen' : where === 'apartment' ? q.kind === 'apartment' : q.kind === 'skyscraper' || q.kind === 'tower').sort((p, q) => Math.hypot(p.x - o.x, p.z - o.z) - Math.hypot(q.x - o.x, q.z - o.z));
      b = any(fit.slice(0, 5)); // somewhere not too far
    }
    if (!b || !(b.floors.length || b.roofY) || !canReach(b.x, doorOf(b))) return false;
    const top = b.floors.length, n = where === 'rooftop' && b.roofY ? top + 1 : clamp(floor || 1 + Math.floor(Math.random() * top), 1, top || 1);
    return begin(o, { kind: 'visit', b, floor: n, seat: count('visit'), why: why || '', stay: clamp(stay || 30000 + Math.random() * 40000, 10000, 240000), over }, visit);
  }
  // someone outside the city near the road walks back along it instead of over the mountains
  function backHome(o) {
    if (!free(o) || o.x > WEST - 8 || o.x < END - 18 || Math.abs(o.z - zAt(o.x)) > 45) return false;
    return begin(o, { kind: 'home', why: '', stay: 0 }, function* (p) { yield* goHome(p, false); });
  }
  const leave = (o) => { if (o.trip) { o.trip.leave = true; return true; } return false; };

  return { zAt, onRoad, surface, ground, buildRoad, canReach, doorOf, route, walkTo, step, begin, cancel: (o) => end(o, false), leave, toBeach, toBuilding, backHome, free, count, get seats() { return SPOTS; }, END, WEST, HALF };
})();
