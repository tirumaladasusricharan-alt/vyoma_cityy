// How animals move: smooth turning, walking and galloping legs, grazing herds, and hunts that look like hunts:
// the hunter creeps up low, sprints, and either brings its prey down and eats, or runs out of breath and gives up.
(() => {
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v)), wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a)), rad = (x, z) => Math.hypot(x, z + 6), any = (a, b) => a + Math.random() * (b - a);
  const INNER = 228, TURN = Math.PI * 2;
  const HUNTERS = { // top speed, how long the breath lasts, how close it creeps before running, and prey of its own size (herds: 0 wildebeest, 1 deer, 2 gazelles)
    Cheetah: { run: .200, breath: 260, near: 13, herds: [2] }, Lion: { run: .150, breath: 230, near: 9, herds: [0, 1] }, Tiger: { run: .150, breath: 210, near: 8, herds: [1] }, Wolf: { run: .135, breath: 420, near: 12, herds: [1], prey: /^(Sheep|Rabbit)$/ }, Fox: { run: .105, breath: 200, near: 6, herds: [], prey: /^Rabbit$/ }
  };
  const EVO = window.VyomaEvolve, evo = (k) => EVO && EVO.of(k); if (EVO) for (const e of EVO.now) if (e.hunts) HUNTERS[e.name] = { run: .118, breath: 320, near: 9, herds: [], prey: /^(Sheep|Rabbit)$/ }; // the new species (evolve.js)
  const good = (x, z) => { if (x < -248 && window.VyomaBeachDay()) return false; const y = groundY(x, z), r = rad(x, z); return r > INNER && r < 480 && x > -272 && y >= .12 && y < 2.2 && window.VyomaRange(x, z) < .3 && !window.VyomaMayuri.blocked(x, z, 5); };
  // ---------------------------------------------------------------- every kind in its own kind of land
  // the savanna lies south of the city, the woods north of it, the meadows inside the mountain ring; goats, ibex and snow leopards keep the rock
  const SAVANNA = /^(Lion|Cheetah|Giraffe|Ostrich|Rhinoceros|Elephant|Zebra|Wildebeest|Gazelle)$/, WOODS = /^(Tiger|Wolf|Bear|Fox|Deer)$/, LAKE = /^(Flamingo|Swan|Kingfisher)$/, CLIFF = /^(Eagle|Falcon|Hawk)$/;
  function belongs(kind, zone, x, z) {
    const r = rad(x, z); if (zone === 'mountain') return window.VyomaRange(x, z) > 1.5;
    if (kind === 'Toucan') return Math.hypot(x + 60, z - 470) < 110; if (LAKE.test(kind)) return _outerPonds.some((p) => Math.hypot(p.x - x, p.z - z) < p.r + 22); if (CLIFF.test(kind)) return r > 150 && r < 245;
    if (HUNTERS[kind] || kind === 'Bear') { if (r < INNER) return false; } else if (r < 158) return true; // grazers may also live in the meadows by the fields
    return SAVANNA.test(kind) || (evo(kind) || {}).land === 'plain' ? z > 10 : WOODS.test(kind) ? z < -10 : true;
  }
  const tilt = (x, z) => { const y = groundY(x, z); return Math.abs(groundY(x + 1, z) - y) + Math.abs(groundY(x, z + 1) - y); }, ledge = (x, z) => tilt(x, z) < .75 && tilt(x - 2, z) < 1.1 && tilt(x + 1.5, z) < 1.1 && tilt(x, z - 2) < 1.1 && tilt(x, z + 1.5) < 1.1; // room to stand on the mountain
  const strays = (a, x, z) => a.zone === 'mountain' && !a.isBird && tilt(x, z) > 1 && tilt(x, z) > tilt(a.x, a.z) || (a.zone === 'wild' || a.zone === 'mountain') && (!a.isBird && a.zone === 'wild' && window.VyomaRange(x, z) > .3 || !belongs(a.kind, a.zone, x, z) && belongs(a.kind, a.zone, a.x, a.z));
  const fits = (a, x, z) => { if (!belongs(a.kind, a.zone, x, z)) return false; if (a.isBird) return true; const y = groundY(x, z); if (a.zone === 'mountain') return ledge(x, z); return y > .14 && y < 2.1 && x > -236 && window.VyomaRange(x, z) < .2 && !window.VyomaMayuri.blocked(x, z, 5) && !window.VyomaMayuri.onWay(x, z, 4) && !window.VyomaFarm.inField(x, z, 2); };
  const between = (a) => Math.max(1.5, ((a.halfLen || .4) + .4) * 2.1);
  function spot(a) { // somewhere this animal would live
    for (let i = 0; i < 900; i++) {
      const q = Math.random() * TURN; let r = a.zone === 'mountain' || CLIFF.test(a.kind) ? any(168, 212) : HUNTERS[a.kind] || a.kind === 'Bear' || rad(a.x, a.z) > 160 ? any(232, 350) : any(128, 155), x = Math.cos(q) * r, z = Math.sin(q) * r - 6;
      if (a.kind === 'Toucan') { x = -60 + Math.cos(q) * any(0, 60); z = 440 + Math.sin(q) * any(0, 30); } else if (LAKE.test(a.kind)) { const p = _outerPonds[i % _outerPonds.length]; x = p.x + Math.cos(q) * (p.r + 4); z = p.z + Math.sin(q) * (p.r + 4); }
      if (fits(a, x, z)) return [x, z];
    } return null;
  }
  function settle() { // once, at the start: whoever stands in the wrong land, on the rock or inside another one is brought home, families together
    const lead = {}, land = cityAnimals.filter((a) => (a.zone === 'wild' || a.zone === 'mountain') && !a.isFish);
    for (const a of land) { if (fits(a, a.x, a.z)) continue; const L = lead[a.kind]; let to = null; if (L && Math.hypot(a.x - L.ox, a.z - L.oz) < 14) for (let i = 0; i < 40 && !to; i++) { const q = Math.random() * TURN, r = between(a) * (1 + i * .12), x = L.x + Math.cos(q) * r, z = L.z + Math.sin(q) * r; if (fits(a, x, z)) to = [x, z]; } const ox = a.x, oz = a.z; if (!to) { to = spot(a); if (to) lead[a.kind] = { ox, oz, x: to[0], z: to[1] }; } if (to) { a.x = to[0]; a.z = to[1]; } }
    const walkers = land.filter((a) => !a.isBird); for (let n = 0; n < 30; n++) { let hit = 0; for (const a of walkers) for (const b of walkers) { if (a === b) continue; let dx = a.x - b.x, dz = a.z - b.z; const g = (between(a) + between(b)) / 2, d = Math.hypot(dx, dz); if (d >= g) continue; hit++; if (d < .01) { dx = Math.random() - .5; dz = Math.random() - .5; } const k = (g - d) * .55 / (Math.hypot(dx, dz) || 1), x = a.x + dx * k, z = a.z + dz * k; if (fits(a, x, z)) { a.x = x; a.z = z; } } if (!hit) break; }
    for (const a of cityAnimals) if (a.kind === 'Hippopotamus' && a.x < -250 && !a.pondCenter) { const p = _outerPonds[Math.floor(Math.random() * _outerPonds.length)]; a.pondCenter = p; a.orbitAngle = Math.random() * TURN; a.orbitR = p.r * .2; a.orbitSpeed = .003; a.x = p.x; a.z = p.z; } // river horses do not live in the salt sea
    for (const h of _outerHerds) { const n = Math.floor(h.members.length / h.sp.herds), taken = []; for (let g = 0; g < h.sp.herds; g++) for (let i = 0; i < 600; i++) { const q = Math.random() * TURN, r = any(242, 340), x = Math.cos(q) * r, z = Math.sin(q) * r - 6; if (!belongs(h.sp.name, 'wild', x, z) || i < 400 && taken.some((t) => Math.hypot(t[0] - x, t[1] - z) < 45) || ![0, 1, 2, 3, 4, 5].every((k) => good(x + Math.cos(k * 1.05) * 8, z + Math.sin(k * 1.05) * 8))) continue; taken.push([x, z]); for (const m of h.members.slice(g * n, (g + 1) * n)) { m.x = x + any(-8, 8); m.z = z + any(-8, 8); } break; } }
  }
  // Ponds and lakes: nobody is pushed in by a neighbour, and whoever is in the water wades out by the shortest way
  const wet = (x, z, m) => x > -250 && rad(x, z) > 126 && (groundY(x, z) < .06 || window.VyomaMayuri.onWay(x, z) || m.zone !== 'mountain' && window.VyomaRange(x, z) > .6); // rails, roads, runways and the bare rock count as well
  function aside(m, n) { const w = window.VyomaMayuri.dodge(m.x, m.z); if (!w) return; const x = m.x + w[0] * .11 * n, z = m.z + w[1] * .11 * n; if (rad(x, z) < 126 && (window.VyomaWall.blocked(x, z) || window.VyomaTemple.blocked(x, z) || window.VyomaGrowth.blocked(x, z))) return; m.x = x; m.z = z; m.vx = w[0] * .03; m.vz = w[1] * .03; m.still = false; } // makes way for anything that drives
  function ashore(m, ox, oz, n) { // true while the animal is wading
    if (!wet(m.x, m.z, m)) { m.bank = null; return false; } if (!wet(ox, oz, m)) { m.x = ox; m.z = oz; return false; }
    if (!m.bank) for (let r = 2; r < 60 && !m.bank; r += 2) for (let k = 0; k < 16; k++) { const q = k * TURN / 16, x = ox + Math.sin(q) * r, z = oz + Math.cos(q) * r; if (!wet(x, z, m) && groundY(x, z) < 2.2) { m.bank = [ox + Math.sin(q) * (r + 1.5), oz + Math.cos(q) * (r + 1.5)]; break; } }
    if (!m.bank) return true; const dx = m.bank[0] - ox, dz = m.bank[1] - oz, d = Math.hypot(dx, dz) || 1, way = window.VyomaMayuri.onWay(ox, oz), far = Math.hypot(ox - walkX, oz - walkZ) > (way ? 40 : 60), v = far ? d : Math.min(d, (way ? .12 : .03) * n); // unseen: simply back on the bank
    m.x = ox + dx / d * v; m.z = oz + dz / d * v; m.vx = dx / d * .02; m.vz = dz / d * .02; m.still = false; m.look = undefined; return true;
  }
  const size = (a) => a.def || (a.def = ANIMAL_DEFS.find((d) => d.kind === a.kind) || { w: 1, h: .8, d: .4 });

  // ---------------------------------------------------------------- legs and body
  // The distance run and the pace travel to the shader hidden in a sideways scale of at most 4 %.
  function pace(o, moved, h, ticks = 1) {
    const want = /Ostrich|Peacock|Duck|Moa|Vorombe/.test(o.kind) ? 0 : clamp((moved - .045) / .06, 0, 1), soft = 1 - Math.pow(.92, ticks); // only four legs gallop
    o.run = (o.run || 0) + (want - (o.run || 0)) * soft; o.amp = (o.amp || 0) + (clamp(moved / .008, 0, 1) - (o.amp || 0)) * soft;
    o.step = ((o.step ?? Math.random()) + moved * ticks * (4.6 - 2.9 * o.run) / (h * .62) / TURN) % 1;
    o.bow = (o.bow || 0) + ((o.bend || 0) - (o.bow || 0)) * soft * .6; if (o.bow > .07 && o.amp < .3) return 1 + .003 * (12 + Math.ceil(o.bow * 8 - .01) + clamp(o.step, .004, .996)); // head down at a meal
    return 1 + .003 * (Math.round(o.amp * 8) + (o.amp > .94 ? Math.round(o.run * 4) : 0) + clamp(o.step, .004, .996));
  }
  function steer(o, want, rate) { if (o.yaw === undefined) o.yaw = want; const d = wrap(want - o.yaw); o.yaw = wrap(o.yaw + clamp(d * .14, -rate, rate)); return d; }

  let trunks = null; // trees are solid: a body goes round them
  function round(a, half) {
    if (!trunks) { const l = window.VyomaLeaves && window.VyomaLeaves(true); if (!l || !l.length) return; trunks = new Map(); for (const t of l) { const k = Math.floor(t.x / 8) + ',' + Math.floor(t.z / 8); if (!trunks.has(k)) trunks.set(k, []); trunks.get(k).push([t.x, t.z, t.pine ? Math.min(1.3, t.r * .55) : .32]); } }
    const i = Math.floor(a.x / 8), j = Math.floor(a.z / 8); for (let u = -1; u < 2; u++) for (let v = -1; v < 2; v++) for (const [x, z, r] of trunks.get((i + u) + ',' + (j + v)) || []) { const dx = a.x - x, dz = a.z - z, d = Math.hypot(dx, dz) || .01, m = r + half; if (d < m) { const k = Math.min(.05, m - d), X = a.x + (dx * k - dz * k * .6) / d, Z = a.z + (dz * k + dx * k * .6) / d; if (groundY(X, Z) > .06) { a.x = X; a.z = Z; } } }
  }
  function pose(a, ox, oz, hop) { // places one land animal after its step from (ox, oz)
    if (!a.down) { aside(a, 1); if (a.zone === 'wild' && Math.hypot(a.x - walkX, a.z - walkZ) < 80) round(a, (a.halfLen || .4) * .9 + .1); }
    const wade = (a.zone === 'wild' || a.zone === 'mountain') && !a.down && ashore(a, ox, oz, 1); let d = Math.hypot(a.x - ox, a.z - oz); const D = size(a), still = a.down || a.still;
    if (!still && (Math.abs(a.vx) + Math.abs(a.vz) > 1e-5)) {
      const off = steer(a, Math.atan2(a.vx, a.vz), .035 + d * .5);
      if (d > 0 && d < .4) { d *= Math.max(0, Math.cos(off)); const x = ox + Math.sin(a.yaw) * d, z = oz + Math.cos(a.yaw) * d; a.x = x; a.z = z; } // goes where it looks
    } else if (a.look !== undefined) steer(a, a.look, .05);
    const k = pace(a, d > .4 ? 0 : d, D.h), s = Math.max(a.halfLen || .45, .2), yaw = a.yaw || 0, hF = groundY(a.x + Math.sin(yaw) * s, a.z + Math.cos(yaw) * s), hB = groundY(a.x - Math.sin(yaw) * s, a.z - Math.cos(yaw) * s);
    const ease = (key, to, r = .08) => (a[key] = (a[key] || 0) + (to - (a[key] || 0)) * r), low = ease('low', a.crouch || 0), roll = ease('roll', a.down ? 1 : 0, .12), bend = ease('bend', a.bend || 0), rock = Math.sin(a.step * TURN) * a.run;
    const m = a.mesh; m.rotation.order = 'YXZ'; if (a.dressed) m.scale.x = k; m.scale.y = 1 - .20 * Math.min(low, 1);
    m.position.set(a.x, Math.max(wade ? -.25 - D.h * .45 : .04, Math.min(groundY(a.x, a.z), (hF + hB) * .5)) + (hop || 0) * Math.min(1, d / .006) + (a.air || 0) + Math.max(0, rock) * D.h * .03 - Math.max(0, low - 1) * D.h * .36 + roll * D.d * .42, a.z);
    m.rotation.set(clamp(-Math.atan2(hF - hB, s * 2), a.zone === 'mountain' ? -.8 : -.28, a.zone === 'mountain' ? .8 : .28) * (1 - roll) + rock * .09 + bend * .04, yaw, roll * 1.45);
    if (a.tail) a.tail.rotation.y = a.down ? 0 : Math.sin(year * .07 + a.phase) * .28;
  }

  // ---------------------------------------------------------------- the herds on the outer plains
  let groups = null;
  function gather() {
    settle(); nursery(); groups = []; _outerHerds.forEach((h, hi) => { const n = Math.floor(h.members.length / h.sp.herds); for (let g = 0; g < h.sp.herds; g++) { const list = h.members.slice(g * n, (g + 1) * n); let x = 0, z = 0; list.forEach((m) => { x += m.x / n; z += m.z / n; }); const q = { list, x, z, a: Math.random() * TURN, rest: 0, hi }; list.forEach((m, i) => { const t = i * 2.4, r = 1.6 + Math.sqrt(i) * 1.7; m.g = q; m.sx = Math.cos(t) * r; m.sz = Math.sin(t) * r; m.h = h.sp.h; m.herd = true; }); groups.push(q); } });
  }
  function bolt(m, p) { // a fright: run from p, away from it and with the others
    m.flee = { p, until: year + any(260, 380), side: Math.random() < .5 ? -1 : 1, seed: Math.random() * 6 };
  }
  function runAway(m, top) { // one step of flight
    const f = m.flee, p = f.p, d = Math.hypot(m.x - p.x, m.z - p.z) || 1; if (year > f.until || d > 46 || d > 24 && !p.target) { m.flee = null; return false; }
    let a = Math.atan2(m.x - p.x, m.z - p.z) + Math.sin(year * .045 + f.seed) * .35; if (p.target === m && d < 4) a += f.side * .8 * Math.max(0, Math.sin(year * .06)); // swerves when the hunter is close
    const c = m.g; if (c && p.target !== m) a += clamp(wrap(Math.atan2(c.x - m.x, c.z - m.z) - a), -.5, .5) * .5;
    for (const t of [0, .7, -.7, 1.4, -1.4, 2.2, -2.2]) if (good(m.x + Math.sin(a + t) * 3, m.z + Math.cos(a + t) * 3)) { a += t; break; }
    m.speed = (m.speed || 0) + (top * (p.target === m && p.sure ? clamp(1.04 - p.ran / 900, .7, 1.04) : 1.1) - (m.speed || 0)) * .06;
    m.vx = Math.sin(a) * m.speed; m.vz = Math.cos(a) * m.speed; return true;
  }
  const MAT = () => ({ q: new THREE.Quaternion(), r: new THREE.Quaternion(), p: new THREE.Vector3(), s: new THREE.Vector3(), m: new THREE.Matrix4() }); let T = null;
  const UP = new THREE.Vector3(0, 1, 0), SIDE = new THREE.Vector3(1, 0, 0), AHEAD = new THREE.Vector3(0, 0, 1);
  const grown = (i) => { const s = Math.sin(i * 12.9898) * 43758.5453, f = s - Math.floor(s); return f < .14 ? .62 : .9 + .16 * f; }; // calves, cows and bulls: the same numbers as in the walking shader
  function herds() { // every step; far herds move less often
    if (!groups) gather(); T = T || MAT();
    const step = (g) => {
      if (g.x < -238 && window.VyomaBeachDay()) { if (Math.hypot(g.x - walkX, g.z - walkZ) > 70 || year < 400) { const dx = -226 - g.x; g.x += dx; g.list.forEach((m) => { m.x += dx; m.sx = clamp(m.sx, -9, 9); }); } else { g.x += .05; g.rest = 0; g.a = Math.PI / 2; } } // by day the beach belongs to the people
      const away = Math.hypot(g.x - walkX, g.z - walkZ), scared = g.list.some((m) => m.flee || m.down), n = away < 120 || scared ? 1 : 4; if ((year + g.hi) % n) return false;
      if (scared) { let x = 0, z = 0, c = 0; for (const m of g.list) if (!m.down) { x += m.x; z += m.z; c++; } if (c) { g.x += (x / c - g.x) * .05; g.z += (z / c - g.z) * .05; } } else if (year > g.rest) { // the whole herd strolls on, then grazes a while
        const nx = g.x + Math.sin(g.a) * .022 * n, nz = g.z + Math.cos(g.a) * .022 * n; if (good(g.x + Math.sin(g.a) * 9, g.z + Math.cos(g.a) * 9) || !good(g.x, g.z)) { g.x = nx; g.z = nz; } else g.a += .9 + Math.random();
        if (Math.random() < .0012 * n) { g.rest = year + any(500, 1300); g.a += any(-.9, .9); }
        if (!good(g.x, g.z)) g.a = Math.atan2(g.x, g.z + 6) + (rad(g.x, g.z) > 250 ? Math.PI : 0);
      }
      for (const m of g.list) {
        const ox = m.x, oz = m.z;
        if (m.down) { if (year > m.down) { m.down = 0; m.x = g.x + m.sx; m.z = g.z + m.sz; m.vx = m.vz = 0; } continue; } // another animal joins the herd later
        if (!(m.flee && runAway(m, .140))) {
          const dx = g.x + m.sx - m.x, dz = g.z + m.sz - m.z, d = Math.hypot(dx, dz) || 1, go = d > (m.go ? .5 : 1.6 + (m.phase % 1) * 1.6); m.go = go; // stand and graze until the herd has moved on a little
          const v = go ? Math.min(.034 + Math.max(0, d - 8) * .003, .08) : 0; m.speed = (m.speed || 0) + (v - (m.speed || 0)) * .08; m.vx = dx / d * m.speed; m.vz = dz / d * m.speed;
        }
        for (const o of g.list) if (o !== m) { const dx = m.x - o.x, dz = m.z - o.z, d2 = dx * dx + dz * dz; if (d2 < 1.7 && d2 > 1e-4) { const k = (1.3 - Math.sqrt(d2)) * .02 * n; m.x += dx * k; m.z += dz * k; } }
        if (m.speed > .004) { const off = steer(m, Math.atan2(m.vx, m.vz), (.03 + m.speed * .5) * n), d = m.speed * n * Math.max(.1, Math.cos(off)), x = m.x + Math.sin(m.yaw) * d, z = m.z + Math.cos(m.yaw) * d, y = groundY(x, z); if (y > .12 && y < 2.4 && rad(x, z) > 226 && window.VyomaRange(x, z) < .3 && !(x < -250 && x < m.x && window.VyomaBeachDay()) && !window.VyomaMayuri.blocked(x, z, 3)) { m.x = x; m.z = z; } else if (m.flee) m.flee.side *= -1; }
        if (!m.down) aside(m, n); if (ashore(m, ox, oz, n)) steer(m, Math.atan2(m.vx, m.vz), .05 * n); m.moved = Math.hypot(m.x - ox, m.z - oz) / n; m.ticks = n;
      }
      return true;
    };
    const dirty = new Set(); for (const g of groups) if (step(g)) dirty.add(g.hi);
    dirty.forEach((hi) => {
      const h = _outerHerds[hi]; if (!h.vy) return; const { sp, bInst, members } = h, legH = sp.h * .52;
      members.forEach((m, i) => {
        const k = pace(m, m.down ? 0 : m.moved || 0, sp.h, m.ticks), yaw = m.yaw ?? (m.yaw = Math.atan2(m.vx, m.vz)), roll = m.roll = (m.roll || 0) + ((m.down ? 1.45 : 0) - (m.roll || 0)) * .12, rock = Math.sin(m.step * TURN) * m.run, y = Math.max(m.bank ? -.25 - sp.h * .45 : .02, groundY(m.x, m.z));
        T.q.setFromAxisAngle(UP, yaw).multiply(T.r.setFromAxisAngle(AHEAD, roll)).multiply(T.r.setFromAxisAngle(SIDE, Math.PI / 2 + rock * .09));
        const side = -Math.sin(roll) * legH; T.p.set(m.x + Math.cos(yaw) * side, y + Math.cos(roll) * legH + Math.max(0, rock) * sp.h * .09 + roll / 1.45 * sp.d * .42 * grown(i), m.z - Math.sin(yaw) * side);
        bInst.setMatrixAt(i, T.m.compose(T.p, T.q, T.s.set(sp.d * .92 * k, sp.w * .95, sp.h * .48 * 1.15)));
      });
      bInst.instanceMatrix.needsUpdate = true;
    });
  }

  // ---------------------------------------------------------------- the hunters
  const mates = (a) => a.pack || (a.pack = cityAnimals.filter((b) => b === a || a.kind === 'Lion' && b.kind === 'Lion' && !b.mother && Math.hypot(a.x - b.x, a.z - b.z) < 30));
  function begin(a, state, ticks) { a.state = state; a.until = year + ticks; a.still = state === 'rest' || state === 'eat'; a.crouch = state === 'stalk' ? 1 : state === 'rest' ? 2 : 0; a.bend = state === 'eat' ? 1 : 0; a.air = 0; if (!/stalk|chase/.test(state)) { a.target = null; a.sure = false; } }
  let hunters = null; // different kinds never hunt or eat together, and keep well apart
  const rival = (a, x, z, r) => { if (!hunters || year % 600 === 0) hunters = cityAnimals.filter((b) => HUNTERS[b.kind] && !b.mother); for (const b of hunters) if (b.kind !== a.kind && Math.hypot(b.x - x, b.z - z) < r) return b; return null; };
  function find(a, H) { // the nearest animal worth hunting, preferably at the edge of its herd
    let best = null, least = 75; const others = cityAnimals.filter((b) => HUNTERS[b.kind] && b.kind !== a.kind && b.target), taken = (m) => others.some((b) => b.target === m || m.g && b.target.g === m.g); const look = (m, extra) => { if (m.down || m.flee || taken(m) || rival(a, m.x, m.z, 32)) return; const d = Math.hypot(m.x - a.x, m.z - a.z) - extra; if (d < least && Math.hypot(m.x - a.x, m.z - a.z) > 15 && good(m.x, m.z)) { least = d; best = m; } };
    for (const i of H.herds) if (_outerHerds[i] && (i || mates(a).length > 2)) // only a pride dares to take a wildebeest
      for (const m of _outerHerds[i].members) look(m, m.g ? Math.hypot(m.sx, m.sz) : 0);
    if (H.prey) for (const b of cityAnimals) if (H.prey.test(b.kind) && b.zone === 'wild' && !b.mother) look(b, 0);
    return best;
  }
  const go = (a, tx, tz, v) => { const d = Math.hypot(tx - a.x, tz - a.z) || 1; a.speed = (a.speed || 0) + (v - (a.speed || 0)) * .07; a.vx = (tx - a.x) / d * a.speed; a.vz = (tz - a.z) / d * a.speed; const x = a.x + a.vx, z = a.z + a.vz; if (!good(x, z)) return false; a.x = x; a.z = z; return true; };
  function hunt(a) {
    const H = HUNTERS[a.kind]; if (!a.state) begin(a, 'roam', any(60, 700));
    const pack = mates(a), lead = pack[0], t = a.target, place = pack.indexOf(a), d = t ? Math.hypot(t.x - a.x, t.z - a.z) : 0;
    if (a.state === 'rest' || a.state === 'eat') {
      if (a.state === 'eat' && a.meal) a.look = Math.atan2(a.meal.x - a.x, a.meal.z - a.z);
      if (year > a.until) begin(a, a.state === 'eat' ? 'rest' : 'roam', a.state === 'eat' ? any(700, 1500) : any(400, 1000)); return true;
    }
    if (!/eat|chase/.test(a.state) && (a.shy || (year + (a.phase * 9 | 0)) % 20 === 0)) { // a stranger is near: the hunt is off, walk away from it
      const r = rival(a, a.x, a.z, a.shy ? 48 : 34); if (r) { if (!a.shy || a.state !== 'roam') begin(a, 'roam', any(300, 800)); a.shy = r; const w = Math.atan2(a.x - r.x, a.z - r.z); for (const k of [0, .8, -.8, 1.6, -1.6]) if (good(a.x + Math.sin(w + k) * 3, a.z + Math.cos(w + k) * 3) && go(a, a.x + Math.sin(w + k) * 9, a.z + Math.cos(w + k) * 9, .045)) return true; return false; }
      a.shy = null;
    }
    if (a.state === 'roam') {
      if (a !== lead) { // the pride walks together
        if (lead.target && lead.state !== 'eat') { a.target = lead.target; a.state = 'stalk'; a.still = false; a.crouch = 1; a.until = year + 2400; return true; }
        const s = place * 2.1, tx = lead.x + Math.cos(s) * 3.2, tz = lead.z + Math.sin(s) * 3.2, far = Math.hypot(tx - a.x, tz - a.z); a.still = far < .7; if (!a.still) go(a, tx, tz, far > 8 ? .05 : .026); else a.speed = 0; return true;
      }
      if (year > a.until) { const p = find(a, H); if (p) { begin(a, 'stalk', 3600); a.target = p; a.sure = Math.random() < .55; a.ran = 0; } else begin(a, Math.random() < .3 ? 'rest' : 'roam', any(400, 1100)); return true; }
      return false; // strolls like any other animal
    }
    if (!t || t.down || year > a.until || d > 95) { // too late, lost, or another one has it
      const m = t && t.down && d < 30 && t.by === a.kind ? t : null; if (m) { const s = place * 1.26 + 1, tx = m.x + Math.cos(s) * 1.15, tz = m.z + Math.sin(s) * 1.15; a.crouch = 0; a.still = false; if (Math.hypot(tx - a.x, tz - a.z) > .35 && go(a, tx, tz, .05)) return true; a.speed = 0; begin(a, 'eat', any(900, 1300)); a.meal = m; return true; }
      begin(a, 'roam', any(500, 1200)); return true;
    }
    if (a.state === 'stalk') { // low and slow, freezing now and then; the pride spreads out
      const freeze = d < 26 && (year + place * 90) % 260 < 80; a.still = freeze; a.crouch = d < 34 ? 1 : 0; a.look = Math.atan2(t.x - a.x, t.z - a.z);
      if (freeze) a.speed = 0; else { const s = a === lead ? 0 : (place % 2 ? 1 : -1) * Math.min(d * .5, 5 + place), n = a.look + Math.PI / 2; if (!go(a, t.x + Math.sin(n) * s, t.z + Math.cos(n) * s, d > 34 ? .045 : .02)) { begin(a, 'roam', any(400, 900)); return true; } }
      if (d < H.near || t.flee) { a.state = 'chase'; a.still = false; a.crouch = 0; a.until = year + H.breath * (t.flee || a === lead ? 1 : .8); a.ran = 0; bolt(t, a); for (const m of t.g ? t.g.list : []) if (m !== t && !m.down && Math.hypot(m.x - a.x, m.z - a.z) < 24) bolt(m, a); }
      return true;
    }
    a.ran = (a.ran || 0) + 1; if (!t.flee) bolt(t, a); // the sprint
    const tired = clamp((a.until - year) / 70, .45, 1), reach = .9 + size(a).w * .35, aim = Math.min(d * 4, 14);
    if (!go(a, t.x + (t.vx || 0) * aim, t.z + (t.vz || 0) * aim, H.run * tired)) { begin(a, 'roam', any(500, 1000)); return true; }
    a.air = d < 2.4 && lead.sure ? Math.sin(clamp((2.4 - d) / (2.4 - reach + .01), 0, 1) * Math.PI) * .28 : 0; // the last leap
    if (d < reach && (lead.sure || a.ran > H.breath * .8)) { t.down = year + 2600; t.by = a.kind; t.flee = null; t.speed = 0; t.vx *= .01; t.vz *= .01; begin(a, 'eat', any(1000, 1500)); a.meal = t; a.speed = 0; } else if (year >= a.until - 1) begin(a, Math.random() < .6 ? 'rest' : 'roam', any(500, 1000)); // out of breath
    return true;
  }

  // ---------------------------------------------------------------- families: young ones are born, grow up beside their mothers, and the herds increase
  const T0 = Date.UTC(2027, 0, 1), today = () => (Date.now() - T0) / 864e5, LITTLE = !!window.VYOMA_PHONE;
  const every = (kind) => /Rabbit|Meerkat|Fish|Duck|Bird|Koi|Butterfly/.test(kind) ? 2 : /Elephant|Mammoth|Mastodon|Whale|Rhino|Giraffe|Hippo|Sloth/.test(kind) ? 8 : 4; // days between two births in a family
  const chance = (s) => { let h = 7; for (const c of s) h = (h * 31 + c.charCodeAt(0)) % 9973; return h / 9973; };
  function births(key, kind, most) { // the ages in days of the young of a family, the same for every visitor; the oldest have long grown up
    const gap = every(kind), t = today() + chance(key) * gap, n = Math.floor(t / gap) + 1, l = []; for (let i = n - 1; i >= 0 && l.length < most; i--) l.push(t - i * gap); return l;
  }
  const sizeAt = (age, kind) => Math.min(1, .42 + .58 * age / (every(kind) * 3.5));
  function nursery() {
    const kinds = {}; for (const a of cityAnimals) if (!/Butterfly/.test(a.kind)) (kinds[a.kind + '/' + a.zone] = kinds[a.kind + '/' + a.zone] || []).push(a);
    for (const key in kinds) {
      const l = kinds[key], kind = l[0].kind, most = LITTLE ? 1 : Math.min(4, 1 + Math.ceil(l.length * .1));
      births(key, kind, most).forEach((age, i) => {
        const mum = l[Math.floor(chance(key + i * 7) * l.length)], def = mum.mesh.userData.def, k = Math.round(sizeAt(age, kind) * 10) / 10; if (!def) return;
        const q = Math.random() * TURN, r = between(mum) * .8, x = mum.x + Math.cos(q) * r, z = mum.z + Math.sin(q) * r, n = cityAnimals.length;
        window._vySpawn({ ...def, w: def.w * k, h: def.h * k, d: def.d * k, young: k < .95 }, x, z, { swimY: mum.swimY, fountainCenter: mum.fountainCenter, pondCenter: mum.pondCenter, orbitAngle: (mum.orbitAngle || 0) - .9 / Math.max(1, mum.orbitR || 1), orbitR: mum.orbitR, orbitSpeed: mum.orbitSpeed });
        const b = cityAnimals[n]; if (!b) return; b.mother = mum; b.age = age; b.young = k < .95; b.def = { w: def.w * k, h: def.h * k, d: def.d * k }; b.side = Math.random() < .5 ? -1 : 1; if (b.isBird) b.flyY = mum.flyY - .3; b.vx = mum.vx; b.vz = mum.vz;
      });
    }
  }
  function tag(a) { // keeps beside the mother; true while it is on its way to her
    const m = a.mother, s = between(m) * .62 + (a.isBird ? .5 : 0), w = m.yaw ?? Math.atan2(m.vx, m.vz), tx = m.x + Math.cos(w) * s * a.side - Math.sin(w) * s * .5, tz = m.z - Math.sin(w) * s * a.side - Math.cos(w) * s * .5, dx = tx - a.x, dz = tz - a.z, d = Math.hypot(dx, dz) || 1, own = Math.hypot(m.vx, m.vz);
    if (d > 40 && !a.isFish) { a.x = tx; a.z = tz; } const v = d < .25 ? own * .4 : Math.min(.09, Math.max(own, .012) * (1 + d * .35)); a.vx += (dx / d * v - a.vx) * .12; a.vz += (dz / d * v - a.vz) * .12; return d > (a.coming ? .35 : 1.4);
  }

  // Giraffes walk from tree to tree and eat the leaves high up
  let leaves = null, pines = []; const open = (x, z) => { const y = groundY(x, z); return y > .1 && y < 2.3 && window.VyomaRange(x, z) < .3 && !window.VyomaMayuri.onWay(x, z, 2) && !window.VyomaMayuri.blocked(x, z, 3) && (rad(x, z) > INNER || rad(x, z) < 160 && rad(x, z) > window.VyomaWall.WILD + 1); };
  function browse(a) {
    if (!leaves) { const l = window.VyomaLeaves && window.VyomaLeaves(); if (!l || !l.length) return false; pines = window.VyomaLeaves(true).filter((t) => t.pine); leaves = l.filter((t) => !t.pine && belongs('Giraffe', 'wild', t.x, t.z) && rad(t.x, t.z) < 420); }
    const S = size(a), top = groundY(a.x, a.z) + S.h * .80; // where the mouth is
    if (!a.tree) { if (year < (a.full || 0)) return false; let best = null, least = 70; for (const t of leaves) { const d = Math.hypot(t.x - a.x, t.z - a.z); if (d > least || t === a.last || t.lo > groundY(t.x, t.z) + S.h * .74 || t.hi < top + .2 || cityAnimals.some((b) => b !== a && b.tree && b.tree.t === t)) continue; const q = Math.atan2(a.x - t.x, a.z - t.z); for (const o of [0, .6, -.6, 1.3, -1.3, 2.2]) { const r = t.r * .66 + S.h * .45, x = t.x + Math.sin(q + o) * r, z = t.z + Math.cos(q + o) * r; if (open(x, z) && !cityAnimals.some((b) => b !== a && b.tree && Math.hypot(b.tree.x - x, b.tree.z - z) < S.h * .9) && !pines.some((p) => Math.hypot(p.x - x, p.z - z) < p.r + S.h * .5)) { best = { t, x, z, until: year + 4000 }; least = d; break; } } } a.tree = best; if (!best) { a.full = year + 600; return false; } }
    const T = a.tree, d = Math.hypot(T.x - a.x, T.z - a.z); if (year > T.until) { a.last = T.t; a.tree = null; a.full = year + any(100, 500); return false; }
    if (!T.there && d > .18) { const v = Math.min(.026, d * .05 + .004); a.speed = (a.speed || 0) + (v - (a.speed || 0)) * .06; a.vx = (T.x - a.x) / d * a.speed; a.vz = (T.z - a.z) / d * a.speed; const x = a.x + a.vx, z = a.z + a.vz; if (!open(x, z)) { a.last = T.t; a.tree = null; a.full = year + 200; return false; } a.x = x; a.z = z; a.still = false; return true; }
    if (!T.there) { T.there = true; T.until = year + any(1400, 3200); } a.still = true; a.speed = 0; a.vx *= .5; a.vz *= .5; a.look = Math.atan2(T.t.x - a.x, T.t.z - a.z); return true;
  }

  // One land animal. True when it has been moved here, false when it strolls by the old rules.
  function step(a, i) {
    if (a.zone !== 'wild') return false;
    if (a.down) { if (year > a.down) { a.down = 0; const s = i * 2.4; for (let k = 0; k < 30; k++) { const x = a.x + Math.cos(s + k) * (30 + k * 2), z = a.z + Math.sin(s + k) * (30 + k * 2); if (good(x, z)) { a.x = x; a.z = z; break; } } a.vx = .012; a.vz = .012; } return true; }
    if (a.mother) { a.coming = tag(a); a.still = !a.coming; if (a.still) { a.look = a.yaw; return true; } const x = a.x + a.vx, z = a.z + a.vz; if (groundY(x, z) > .08 && window.VyomaRange(x, z) < .5) { a.x = x; a.z = z; } return true; }
    if (HUNTERS[a.kind] && rad(a.x, a.z) > INNER) return hunt(a);
    if (a.flee) { if (runAway(a, .095)) { const x = a.x + a.vx, z = a.z + a.vz; if (good(x, z)) { a.x = x; a.z = z; } return true; } const v = Math.hypot(a.vx, a.vz) || 1; a.vx *= .018 / v; a.vz *= .018 / v; }
    if (a.kind === 'Giraffe' && browse(a)) return true;
    a.still = rad(a.x, a.z) > 72 && (year + i * 137) % 1500 < 620; if (a.still) a.look = a.yaw; return a.still; // stands and grazes
  }
  window.VyomaWild = { births, sizeAt, tag, leaves: () => leaves, strays, belongs, between, grown, pace, step, pose, herds, busy: (a) => !!a.target || a.state === 'eat' || !!a.down || !!a.flee, HUNTERS, begin };
})();
