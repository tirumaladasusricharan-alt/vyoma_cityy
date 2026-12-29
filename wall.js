// The city wall: a round stone wall with four gates, and a river around it where crocodiles and hippos live.
// Bridges cross the river only at the gates; the west gate stands on the beach road. The visitor opens and
// closes the gates. While they are closed a gate lets citizens through and shuts again behind them.
// Wild land animals never come in, open or closed.
window.VyomaWall = (() => {
  'use strict';
  const PHONE = /Mobi|Android|iPhone|iPad/i.test(navigator.userAgent), CZ = -6;
  const OUTER = 57.4, R = 113, RI = 115, RO = 122.4, IN = 111.6, OUT = 123.2, WILD = 125; // wall line, river banks, the strip people cross only at gates, where wildlife stops
  const HALF = 3.3, TOP = 3.7, BED = -1.35, LANE = 2.45;                  // half a bridge, top of the wall, river bed, how far from the middle one may walk on a bridge
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v)), rad = (x, z) => Math.hypot(x, z - CZ);
  const beach = (x) => window.VyomaTrips ? window.VyomaTrips.zAt(x) : CZ;

  // ---------------------------------------------------------------- gates
  const GATES = [['East Gate', 0], ['South Gate', 1], ['West Gate · Beach Road', 2], ['North Gate', 3]].map(([name, q]) => {
    const dx = [1, 0, -1, 0][q], dz = [0, 1, 0, -1][q], mid = (d) => q === 2 ? -(beach(-d) - CZ) : 0; // the beach road bends a little
    return { name, q, dx, dz, mid, t: 0, pass: 0, leaves: [],
      at: (d, s = 0) => { const l = mid(d) + s; return [dx * d - dz * l, CZ + dz * d + dx * l]; },                 // d metres from the centre, s to the side
      local: (x, z) => { const d = dx * x + dz * (z - CZ); return [d, -dz * x + dx * (z - CZ) - mid(d)]; } };
  });
  let open = false; try { open = localStorage.getItem('vyomaGates') === 'open'; } catch (e) { /* private window */ }
  const across = (x, z, half = HALF) => GATES.find((g) => { const [d, s] = g.local(x, z); return d > 102 && Math.abs(s) < half; });
  const nearest = (x, z) => GATES.map((g) => { const [gx, gz] = g.at(R); return [Math.hypot(gx - x, gz - z), g]; }).sort((a, b) => a[0] - b[0])[0][1];

  // ground height with the river cut into it
  const bed = (x, z, dry) => { const r = rad(x, z); return r > RI && r < RO && !across(x, z) ? BED : dry; };
  const groundDry = (x, z) => lawnY(x, z);
  // the road over each bridge; the beach road brings its own
  function level(g) {
    if (g.road) return;
    const a = []; for (let d = 48; d <= 73; d++) a.push(Math.max(d < 52.5 ? .088 : 0, Math.max(...[-2.2, -1.1, 0, 1.1, 2.2].map((s) => groundDry(...g.at(d + OUTER, s)))) + (d < 51 ? .02 : .06)));
    g.road = a.map((y, i) => i < 4 || i > 22 ? y : Math.max(...a.slice(i - 1, i + 2)));
  }
  function deck(g, d, s = 0) {
    if (g.q === 2 && window.VyomaTrips) { const y = window.VyomaTrips.road(...g.at(d, clamp(s, -2, 2))); return y === null ? groundDry(...g.at(d, s)) + .05 : y; }
    level(g); const f = clamp(d - 48 - OUTER, 0, 24.999), i = Math.floor(f); return g.road[i] + (g.road[i + 1] - g.road[i]) * (f - i);
  }
  function surface(x, z) { // height of my roads under a point, or null
    const r = rad(x, z); if (r < 48 + OUTER || r > 73 + OUTER) return null;
    const g = across(x, z, 2.9); if (!g || (g.q === 2 && window.VyomaTrips)) return null;
    return deck(g, g.local(x, z)[0]);
  }

  // ---------------------------------------------------------------- the stonework, as a list of simple shapes
  const unit = new THREE.BoxGeometry(1, 1, 1), tube = new THREE.CylinderGeometry(1, 1, 1, 10), ball = new THREE.SphereGeometry(1, 8, 6), spire = new THREE.ConeGeometry(1, 1, 4); spire.rotateY(Math.PI / 4);
  const C = (h) => new THREE.Color(h), STONE = C(0x9a9184), DARK = C(0x6d665c), CAP = C(0xb9b1a3), IRON = C(0x23272c), WOOD = [0x5a3d26, 0x664630, 0x4f3521].map(C), ROAD = C(0x2b2d30), SLATE = C(0x3d434b), GLOW = C(0xfde68a), LINE = C(0xd9a520);
  const M = new THREE.Matrix4(), Q = new THREE.Quaternion(), UP = new THREE.Vector3(0, 1, 0), P = new THREE.Vector3(), Z = new THREE.Vector3();
  const place = (put, geo, x, y, z, sx, sy, sz, rot, kind, color, rough = .9, metal = 0, emi = 0) => put(geo, M.compose(P.set(x, y, z), Q.setFromAxisAngle(UP, rot), Z.set(sx, sy, sz)), { kind, color, rough, metal, emi, seed: .37 });
  const lamps = [];

  function masonry(put, K, quarter) { // wall, banks and gate of one quarter of the ring
    const g = GATES[quarter], next = GATES[(quarter + 1) % 4], off = (h) => Math.atan2(h.mid(R), R), side = Math.asin(4.5 / R);
    const a0 = g.q * Math.PI / 2 + off(g) + side, a1 = (g.q + 1) * Math.PI / 2 + off(next) - side, n = 30, st = (a1 - a0) / n, len = 2 * R * Math.sin(st / 2);
    const ring = (a, r, y, along, tall, deep, kind, color, rough) => place(put, unit, Math.cos(a) * r, y, CZ + Math.sin(a) * r, deep, tall, along, -a, kind, color, rough);
    for (let i = 0; i < n; i++) {
      const a = a0 + (i + .5) * st;
      ring(a, R, TOP / 2 - .4, len + .06, TOP + .8, .66, K.STONE, STONE); ring(a, R, .1, len + .1, 1.5, .96, K.STONE, DARK);
      ring(a, R, TOP - .42, len + .06, .12, .80, K.PLAIN, CAP); ring(a, R, TOP + .07, len + .12, .16, .98, K.PLAIN, CAP);
      for (const u of [-.375, -.125, .125, .375]) { ring(a + u * st, R, TOP + .42, .72, .56, .56, K.STONE, STONE); ring(a + u * st, R, TOP + .73, .80, .08, .66, K.PLAIN, CAP); }
    }
    for (let i = 1; i < n; i++) { // buttresses, every second one with a lantern on both sides
      const a = a0 + i * st;
      ring(a, R, TOP / 2 - .3, .92, TOP + 1, 1.16, K.STONE, STONE); ring(a, R, .2, 1.1, 1.8, 1.4, K.STONE, DARK); ring(a, R, TOP + .28, 1.12, .18, 1.36, K.PLAIN, CAP);
      if (i % 2 === 0) for (const r of [R - .78, R + .78]) lantern(put, K, Math.cos(a) * r, 2.75, CZ + Math.sin(a) * r, r < R);
    }
    const banks = 76, b0 = g.q * Math.PI / 2, bs = Math.PI / 2 / banks; // stone banks
    for (let i = 0; i < banks; i++) for (const [r, s] of [[RI, 1], [RO, -1]]) {
      const a = b0 + (i + .5) * bs, x = Math.cos(a) * r, z = CZ + Math.sin(a) * r, bridge = across(x, z, HALF + 1.2), under = across(x, z, HALF + .9), y = under ? Math.min(...[-2.3, 0, 2.3].map((v) => deck(under, r, v))) - .35 : Math.max(...[-.5, 0, .5].map((u) => groundDry(Math.cos(a + u * bs) * r, CZ + Math.sin(a + u * bs) * r)));
      ring(a, r + s * .16, (y - 1.5) / 2, r * bs + .05, y + 1.5, .5, K.STONE, DARK);
      if (!bridge) ring(a, r + s * .1, y + .06, r * bs + .05, .20, .72, K.PLAIN, CAP);
    }
    gateway(put, K, g);
  }
  function lantern(put, K, x, y, z, light) {
    place(put, unit, x, y + .2, z, .26, .05, .26, 0, K.PLAIN, IRON, .4, .6); place(put, unit, x, y, z, .16, .30, .16, 0, K.LAMP, GLOW, .4, 0, 5); place(put, unit, x, y - .2, z, .22, .05, .22, 0, K.PLAIN, IRON, .4, .6);
    if (light) lamps.push([x, y, z]);
  }
  function gateway(put, K, g) {
    const a = g.q * Math.PI / 2, box = (d, s, y, deep, tall, wide, kind, color, rough, metal, emi) => { const [x, z] = g.at(d, s); place(put, unit, x, y, z, deep, tall, wide, -a, kind, color, rough, metal, emi); };
    for (const s of [-1, 1]) { // two towers
      const u = s * 3.85; box(R, u, 2.1, 2.1, 6.2, 1.8, K.STONE, STONE); box(R, u, .3, 2.4, 2.2, 2.1, K.STONE, DARK); box(R, u, 3.9, 2.24, .14, 1.94, K.PLAIN, CAP); box(R, u, 5.2, 2.4, .2, 2.1, K.PLAIN, CAP);
      for (const [p, q] of [[-.9, -.75], [-.9, .75], [.9, -.75], [.9, .75], [-.9, 0], [.9, 0]]) box(R + p, u + q, 5.55, .46, .5, .46, K.STONE, STONE);
      for (const p of [-1, 1]) { box(R + p * 1.06, u, 3.0, .06, 1.0, .2, K.PLAIN, IRON); box(R + p * 1.06, u, 4.5, .06, .6, .34, K.LAMP, GLOW, .4, 0, 1.2); const [x, z] = g.at(R + p * 1.3, s * 3.15); lantern(put, K, x, 2.7, z, true); }
      const [x, z] = g.at(R, u); place(put, spire, x, 6.35, z, 1.35, 1.5, 1.35, -a, K.PLAIN, SLATE, .7); place(put, tube, x, 7.3, z, .025, .7, .025, 0, K.PLAIN, IRON, .4, .7);
    }
    box(R, 0, 4.5, 1.2, 1.0, 5.95, K.STONE, STONE); box(R, 0, 4.03, 1.36, .14, 5.95, K.PLAIN, CAP); box(R, 0, 5.06, 1.4, .16, 5.95, K.PLAIN, CAP);
    for (let i = -2; i <= 2; i++) box(R, i * 1.12, 5.4, .56, .5, .62, K.STONE, STONE);
    // the bridge: deck, parapets, piers
    const from = 56.7 + OUTER, to = 66 + OUTER, n = 8, w = (to - from) / n;
    for (let i = 0; i < n; i++) {
      const d = from + (i + .5) * w, ys = [d - w / 2, d, d + w / 2].flatMap((v) => [-2.3, 0, 2.3].map((c) => deck(g, v, c))), y = Math.min(...ys), top = Math.max(...ys);
      box(d, 0, y - .34, w + .03, .56, HALF * 2, K.STONE, DARK);
      for (const s of [-1, 1]) { box(d, s * 3.12, (top + y) / 2 + .055, w + .03, top - y + 1.11, .26, K.STONE, STONE); box(d, s * 3.12, top + .65, w + .05, .1, .38, K.PLAIN, CAP); }
    }
    for (const d of [59.4 + OUTER, 63.2 + OUTER]) {
      const y = deck(g, d); box(d, 0, (y - 1.9) / 2, .8, y + .9, HALF * 2 + .3, K.STONE, DARK);
      for (const s of [-1, 1]) { box(d, s * 3.12, y + .4, .5, 1.1, .46, K.STONE, STONE); box(d, s * 3.12, y + .98, .6, .1, .56, K.PLAIN, CAP); }
    }
    if (g.q === 2 && window.VyomaTrips) return;
    for (let d = 48.5 + OUTER; d < 72.5 + OUTER; d += .5) { // road from the boulevard over the bridge, easing back into the ground
      const y0 = deck(g, d), y1 = deck(g, d + .5), y = (y0 + y1) / 2, sl = Math.atan2(y1 - y0, .5), len = .5 / Math.cos(sl) + .02;
      const tilt = new THREE.Quaternion().setFromAxisAngle(UP, -a).multiply(new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 0, 1), sl));
      const strip = (s, lift, wide, kind, color) => { const [px, pz] = g.at(d + .25, s); put(unit, new THREE.Matrix4().compose(new THREE.Vector3(px, y + lift, pz), tilt, new THREE.Vector3(len, .12, wide)), { kind, color, rough: .9, metal: 0, emi: 0, seed: .37 }); };
      strip(0, -.06, 3.6, K.ASPHALT, ROAD); for (const s of [-1, 1]) strip(s * 2.15, -.07, .72, K.PAVING, C(0x77746d)); for (const s of [-.1, .1]) strip(s, -.052, .07, K.PLAIN, LINE);
    }
  }
  function leaf(put, K, s, tall) { // one door, hinge at the origin, reaching along -s
    const w = 2.93, b = (u, y, z, wide, high, deep, kind, color, rough, metal) => place(put, unit, -s * u, y, z, wide, high, deep, 0, kind, color, rough, metal);
    for (let i = 0; i < 9; i++) b((i + .5) * w / 9, tall / 2, 0, w / 9 - .015, tall - .02, .13, K.PLAIN, WOOD[(i * 5) % 3], .85);
    b(w / 2, tall / 2, 0, w - .04, tall - .06, .06, K.PLAIN, WOOD[2], .9);
    for (const y of [.35, tall / 2, tall - .35]) { b(w / 2, y, 0, w, .2, .19, K.PLAIN, IRON, .45, .7); for (let i = 0; i < 7; i++) for (const z of [-.1, .1]) place(put, ball, -s * (i + .5) * w / 7, y, z, .035, .035, .035, 0, K.PLAIN, C(0x565c63), .35, .8); }
    b(.06, tall / 2, 0, .12, tall, .2, K.PLAIN, IRON, .45, .7); b(w - .05, tall / 2, 0, .1, tall, .2, K.PLAIN, IRON, .45, .7);
    for (const z of [-.14, .14]) b(w - .34, tall * .42, z, .07, .42, .07, K.PLAIN, C(0x8a8f95), .3, .9);
  }

  function hang(g, make) { // put both doors of a gate on their hinges
    const y = Math.max(...[-2.6, -1.3, 0, 1.3, 2.6].map((s) => Math.max(deck(g, R, s), deck(g, R - 1.5, s), deck(g, R - 2.9, s)))) + .04;
    for (const s of [-1, 1]) {
      const piv = new THREE.Group(), m = make((put, K) => leaf(put, K, s, 3.95 - y)), [x, z] = g.at(R, s * 2.94);
      piv.add(m); piv.position.set(x, y, z); piv.userData.side = s; piv.name = 'vyGate'; localWorldGroup.add(piv); g.leaves.push(piv);
    }
    swing(g);
  }
  // closed, a door lies along the wall line; open, it has swung into the city
  const swing = (g) => g.leaves.forEach((p) => { const e = g.t * g.t * (3 - 2 * g.t); p.rotation.y = -g.q * Math.PI / 2 - Math.PI / 2 + p.userData.side * e * 1.6; });

  // plain version for the original renderer; graphics.js swaps it for the detailed one
  let plain = null;
  function simple(fill) {
    const sets = new Map(), g = new THREE.Group(), K = new Proxy({}, { get: (_, k) => k });
    fill((geo, m, d) => { const key = geo.uuid + d.color.getHex() + d.kind; if (!sets.has(key)) sets.set(key, { geo, d, list: [] }); sets.get(key).list.push(m.clone()); }, K);
    sets.forEach(({ geo, d, list }) => { const i = new THREE.InstancedMesh(geo, d.kind === 'LAMP' ? new THREE.MeshBasicMaterial({ color: d.color }) : new THREE.MeshStandardMaterial({ color: d.color, roughness: d.rough, metalness: d.metal }), list.length); list.forEach((m, k) => i.setMatrixAt(k, m)); i.frustumCulled = false; g.add(i); });
    return g;
  }
  function bake(K, Batch, addMesh, bulbs, mat) {
    if (plain) { localWorldGroup.remove(plain); plain = null; }
    GATES.forEach((g) => { g.leaves.forEach((p) => localWorldGroup.remove(p)); g.leaves = []; });
    lamps.length = 0;
    for (let q = 0; q < 4; q++) { const b = new Batch(); masonry((geo, m, d) => b.add(geo, m, d), K, q); addMesh(b, mat, true, 'vyWall'); }
    lamps.forEach((l) => bulbs.push([...l, 1]));
    GATES.forEach((g) => hang(g, (fill) => { const b = new Batch(); fill((geo, m, d) => b.add(geo, m, d), K); const m = new THREE.Mesh(b.geometry(), mat); m.castShadow = m.receiveShadow = true; return m; }));
  }
  const CUT = `{ float vyD = length(vWPos.xz - vec2(0.0, ${CZ.toFixed(1)})); if (vyD > ${RI.toFixed(1)} && vyD < ${RO.toFixed(1)}) discard; }`; // opens the ground over the river

  function sign(g) {
    const cv = document.createElement('canvas'); cv.width = 512; cv.height = 72; const c = cv.getContext('2d');
    c.fillStyle = '#1f2a33'; c.fillRect(0, 0, 512, 72); c.strokeStyle = '#c9a24a'; c.lineWidth = 5; c.strokeRect(5, 5, 502, 62); c.fillStyle = '#f3ead2'; c.font = 'bold 34px Georgia, serif'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(g.name, 256, 38);
    const tex = new THREE.CanvasTexture(cv); tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 4;
    const mat = new THREE.MeshBasicMaterial({ map: tex, color: 0xb8b8b8 });
    for (const s of [-1, 1]) { const m = new THREE.Mesh(new THREE.PlaneGeometry(4.2, .59), mat), [x, z] = g.at(R + s * .63); m.position.set(x, 4.55, z); m.rotation.y = -g.q * Math.PI / 2 + s * Math.PI / 2; localWorldGroup.add(m); }
  }

  function install() { // once, when the world is ready
    const clear = (x, z) => { const r = rad(x, z); return r > R - 2.6 && r < WILD - .6 ? (WILD + (r - R + 2.6) * .35) / r : 0; }; // stones and trees on the new river bank move just outside it
    const m = new THREE.Matrix4();
    localWorldGroup.children.forEach((o) => {
      if (o === surfTerrain || o === surfWater || o === localLifeGroup || o === window._gCloudInst) return;
      if (o.isInstancedMesh) {
        for (let i = 0; i < o.count; i++) {
          o.getMatrixAt(i, m); const e = m.elements, k = e[13] > -20 && e[13] < 30 && clear(e[12], e[14]); if (!k) continue;
          const x = e[12] * k, z = CZ + (e[14] - CZ) * k; e[13] += groundDry(x, z) - groundDry(e[12], e[14]); e[12] = x; e[14] = z; o.setMatrixAt(i, m);
        }
        o.instanceMatrix.needsUpdate = true;
      } else { const p = o.position, k = p.y < 30 && clear(p.x, p.z); if (k) { const x = p.x * k, z = CZ + (p.z - CZ) * k; p.y += groundDry(x, z) - groundDry(p.x, p.z); p.x = x; p.z = z; } }
    });
    const tm = surfTerrain.material; // the original renderer's ground
    tm.onBeforeCompile = (s) => {
      s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\n varying vec3 vWPos;').replace('#include <begin_vertex>', '#include <begin_vertex>\n vWPos = (modelMatrix * vec4(transformed, 1.0)).xyz;');
      s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\n varying vec3 vWPos;').replace('#include <color_fragment>', CUT + '\n#include <color_fragment>');
    };
    tm.needsUpdate = true;
    const floor = new THREE.Mesh(new THREE.RingGeometry(RI - .5, RO + .5, 96, 1), new THREE.MeshStandardMaterial({ color: 0x2c2a1e, roughness: 1 })); floor.rotation.x = -Math.PI / 2; floor.position.set(0, BED, CZ); floor.name = 'vyRiverBed'; localWorldGroup.add(floor);
    if (window.VyomaTrips) { const T = window.VyomaTrips; T.road = T.surface; T.surface = (x, z) => surface(x, z) ?? T.road(x, z); }
    plain = simple((put, K) => { for (let q = 0; q < 4; q++) masonry(put, K, q); }); localWorldGroup.add(plain);
    GATES.forEach((g) => { g.t = open ? 1 : 0; sign(g); hang(g, simple); });
    show();
  }
  function fauna(spawn, defs) { // who lives in the river
    const add = (kind, n, y, speed) => {
      const kinds = defs.filter((d) => d.kind === kind);
      for (let i = 0; i < n; i++) {
        const a = (i + (kind === 'Hippopotamus' ? .5 : .1)) / n * 6.283 + (i % 3) * .06, r = RI + 1.7 + (i * 2.3 + (kind === 'Fish' ? 1 : 0)) % 4.4;
        spawn(kinds[i % kinds.length], Math.cos(a) * r, CZ + Math.sin(a) * r, { fountainCenter: { x: 0, z: CZ }, swimY: y, orbitAngle: a, orbitR: r, orbitSpeed: speed * (.8 + (i % 4) * .13) });
      }
    };
    add('Crocodile', PHONE ? 8 : 12, -.22, .00030); add('Hippopotamus', PHONE ? 6 : 8, -.24, .00016); add('Fish', PHONE ? 6 : 12, -.36, .0006);
  }

  // ---------------------------------------------------------------- crossing
  const ready = (g) => { g.pass = performance.now() + 2500; return g.t > .6; }; // open up for someone who is let through
  const STOP = [R - 4.3, R + 1.9]; // where to wait for the doors, inside and outside
  function held(g, d0, d) { // moving from d0 to d: ask for the gate, and say whether to wait
    if (d > d0 ? d < R - 12 || d0 > R : d > R + 12 || d0 < R) return false; // not coming up to it
    const clear = ready(g); return !clear && (d > d0 ? d0 <= STOP[0] && d > STOP[0] : d0 >= STOP[1] && d < STOP[1]);
  }
  function cross(g, x, z, way, speed) { // one step over the bridge
    const [d, s] = g.local(x, z), to = d + way * speed; if (held(g, d, to)) return [x, z];
    return g.at(to, s + clamp(clamp(s, -1.6, 1.6) - s, -.08, .08));
  }
  // Keeps one citizen to the gates. Called after every step; the wall decides only near the wall.
  function guide(o) {
    const w = o._wall || (o._wall = { x: o.x, z: o.z, way: 0 });
    const keep = () => { w.x = o.x; w.z = o.z; };
    if (o.asleep || o.stage < 3) { w.way = 0; return keep(); }
    const r0 = rad(w.x, w.z), r1 = rad(o.x, o.z), step = Math.hypot(o.x - w.x, o.z - w.z), inside = r0 < (IN + OUT) / 2;
    const bound = o.stayWithCreator ? (rad(walkX, walkZ) < R) !== inside : inside ? !!(o.inVehicle || (o.trip && o.trip.kind === 'beach')) : !o.inVehicle || !!o.trip || o.homeward === year; // has to get to the other side
    if (bound && !w.way && r0 > R - 13 && r0 < OUT + 4) { const g = across(o.x, o.z, 2.9); if (g && held(g, g.local(w.x, w.z)[0], g.local(o.x, o.z)[0])) { o.x = w.x; o.z = w.z; return; } }
    if (!w.way && (inside ? r1 < IN : r1 > OUT)) return keep();
    if (!w.way && step > 3 && (r1 < IN || r1 > OUT) && !o.inVehicle) return keep(); // put somewhere else
    const speed = clamp(step, o.inVehicle ? .16 : .07, .17), go = (x, z) => { if (x !== w.x || z !== w.z) o.worldMesh.rotation.y = Math.atan2(x - w.x, z - w.z); o.x = x; o.z = z; keep(); };
    if (o.trip) { // the beach road leads straight through
      const g = across(o.x, o.z); w.way = 0;
      if (g) { if (held(g, g.local(w.x, w.z)[0], g.local(o.x, o.z)[0])) { o.x = w.x; o.z = w.z; } return keep(); }
    }
    if (w.way) { // on the bridge
      if (o.inVehicle && queue(o)) { o.x = w.x; o.z = w.z; return; }
      go(...cross(w.gate, w.x, w.z, w.way, speed));
      const d = w.gate.local(o.x, o.z)[0]; if (d > OUT + .6 || d < IN - .6) w.way = 0;
      return;
    }
    const edge = inside ? IN : OUT, a0 = Math.atan2(w.z - CZ, w.x);
    if (!bound) { // turn round at the wall, or drive on along the river
      const a = inside ? a0 : Math.atan2(o.z - CZ, o.x); o.x = Math.cos(a) * edge; o.z = CZ + Math.sin(a) * edge; o.vx *= -1; o.vz *= -1; return keep();
    }
    const g = nearest(w.x, w.z), [gx, gz] = g.at(edge), ga = Math.atan2(gz - CZ, gx), da = Math.atan2(Math.sin(ga - a0), Math.cos(ga - a0));
    if (Math.abs(da) * edge < 1.4) { w.gate = g; w.way = inside ? 1 : -1; o.x = w.x; o.z = w.z; return; }
    const a = a0 + Math.sign(da) * Math.max(speed, .12) / edge; go(Math.cos(a) * edge, CZ + Math.sin(a) * edge); // follow the wall to the gate
  }
  // Driving out to the fields: on foot to the nearest road, then in the right-hand lane to a gate
  const LINES = [-90, -72, -56, -40, -26, -12.5, 0, 12.5, 26, 40, 56, 72, 90], N = LINES.length, LAST = 90, SIDE = .68;
  const field = (x, z) => { const k = Math.max(1, (WILD + 2) / rad(x, z)); return [x * k, CZ + (z - CZ) * k]; }; // never in the river
  // The streets as one-way lanes between crossings. A lane that would touch a building, the temple or a fountain is closed.
  const solid = (b) => b.w ? [b.w / 2, b.d / 2] : [b.r, b.r].map((r) => r === 1.8 ? 1.2 : r === 3.5 ? 2.8 : r * .9);
  const hits = (x0, z0, x1, z1, m) => (window._cityBuildingFootprints || []).some((b) => { const [w, d] = solid(b); return Math.max(x0, x1) + m > b.x - w && Math.min(x0, x1) - m < b.x + w && Math.max(z0, z1) + m > b.z - d && Math.min(z0, z1) - m < b.z + d; });
  let lanes = null, lanesFor = -1;
  function streets() {
    const n = (window._cityBuildingFootprints || []).length; if (lanes && lanesFor === n) return lanes;
    lanes = []; lanesFor = n; const at = LINES.map((x) => LINES.map((z) => Math.hypot(x, z) < IN - 1.5));
    const add = (i, j, p, q, x0, z0, x1, z1, gate) => { const l = Math.hypot(x1 - x0, z1 - z0), dx = (x1 - x0) / l, dz = (z1 - z0) / l, a = [x0 - dz * SIDE, CZ + z0 + dx * SIDE], b = [x1 - dz * SIDE, CZ + z1 + dx * SIDE]; if (!hits(...a, ...b, .5)) lanes.push({ from: i * N + j, to: gate ? -1 : p * N + q, dx, dz, a, b, len: l, gate }); };
    for (let i = 0; i < N; i++) for (let j = 0; j < N; j++) {
      if (!at[i][j]) continue;
      for (const [p, q] of [[i + 1, j], [i - 1, j], [i, j + 1], [i, j - 1]]) if (at[p] && at[p][q]) add(i, j, p, q, LINES[i], LINES[j], LINES[p], LINES[q]);
      for (const g of GATES) if (LINES[i] === g.dx * LAST && LINES[j] === g.dz * LAST) add(i, j, 0, 0, LINES[i], LINES[j], g.dx * (IN + 2), g.dz * (IN + 2), g);
    }
    return lanes;
  }
  function plan(o, g) { // the shortest way to the gate over open lanes, starting from the kerb that suits best; another gate if that one cannot be reached
    const all = streets(), tries = [g, ...GATES.filter((q) => q !== g)]; let best = null;
    for (const gate of tries) {
      const cost = new Map(), next = new Map(), todo = new Set(all); all.forEach((l) => cost.set(l, l.gate === gate ? l.len : 1e9));
      while (todo.size) {
        let l = null; todo.forEach((q) => { if (!l || cost.get(q) < cost.get(l)) l = q; }); todo.delete(l); if (cost.get(l) >= 1e9) break;
        for (const p of todo) if (p.to === l.from && p.dx * l.dx + p.dz * l.dz > -.5) { const c = cost.get(l) + p.len + (p.dx === l.dx && p.dz === l.dz ? 0 : 3); if (c < cost.get(p)) { cost.set(p, c); next.set(p, l); } }
      }
      let start = null, least = 1e9;
      for (const l of all) { if (cost.get(l) >= 1e9) continue; const t = clamp((o.x - l.a[0]) * l.dx + (o.z - l.a[1]) * l.dz, 0, l.gate ? l.len - 5.2 : l.len - 1.5), x = l.a[0] + l.dx * t, z = l.a[1] + l.dz * t, c = Math.hypot(x - o.x, z - o.z) * 4 + cost.get(l) - t; if (c < least) { least = c; start = [l, x, z]; } }
      if (start) { best = { gate, start, next }; break; }
    }
    if (!best) return { g, way: [], foot: 0, i: 0, none: true };
    const way = [best.start.slice(1)]; let l = best.start[0];
    for (let n; (n = best.next.get(l)); l = n) if (n.dx !== l.dx || n.dz !== l.dz) way.push(n.dx ? [l.b[0], n.a[1]] : [n.a[0], l.b[1]]); // where the two lanes cross
    way.push(best.gate.at(IN + 2, SIDE));
    const [ex, ez] = way[0], T = window.VyomaTrips, walk = Math.hypot(ex - o.x, ez - o.z) > 1.2 && T && T.route(o.x, o.z, ex, ez) || [];
    return { g: best.gate, way: [...walk, ...way], foot: walk.length + 1, i: 0 };
  }
  function keepOut(o) { // whatever happens, a car is never inside a building
    for (const b of window._cityBuildingFootprints || []) {
      const [w, d] = solid(b), dx = o.x - b.x, dz = o.z - b.z, ox = w + .42 - Math.abs(dx), oz = d + .42 - Math.abs(dz);
      if (ox > 0 && oz > 0) { if (ox < oz) o.x += Math.sign(dx || 1) * ox; else o.z += Math.sign(dz || 1) * oz; o.nudged = (o.nudged || 0) + 1; }
    }
  }
  function queue(o) { // true while this car should wait for the one in front of it
    const a = o.worldMesh.rotation.y, fx = Math.sin(a), fz = Math.cos(a), me = organisms.indexOf(o);
    const near = organisms.some((p, i) => {
      if (p === o || !p.inVehicle || p.asleep) return false; const dx = p.x - o.x, dz = p.z - o.z; if (Math.abs(dx) > 2.2 || Math.abs(dz) > 2.2) return false;
      const b = p.worldMesh.rotation.y, u = dx * fx + dz * fz, v = Math.abs(dx * fz - dz * fx);
      return v < .85 && u < 2.1 && Math.cos(b - a) > .5 && (u > .25 || u > -.25 && i < me);
    });
    o.queued = near ? (o.queued || 0) + 1 : 0; return near && o.queued < 500; // never stuck for good
  }
  function drive(o, x, z) { // true while this citizen is still on the way out of the city
    if (rad(o.x, o.z) > OUT - .5) { o.route = null; return false; }
    o.onPath = year; if (o._wall && o._wall.way) { o.inVehicle = true; return true; }
    if (!o.route || year - o.route.at > 2) o.route = plan(o, nearest(x, z));
    const r = o.route, foot = r.i < r.foot; r.at = year; if (r.none) { o.inVehicle = false; return true; } o.inVehicle = !foot;
    if (foot ? r.i === r.foot - 1 && Math.hypot(r.way[r.i][0] - o.x, r.way[r.i][1] - o.z) < .3 && organisms.some(p => p !== o && p.inVehicle && Math.hypot(p.x - o.x, p.z - o.z) < 1.9) : queue(o)) return true; // the road must be free
    let left = foot ? .075 : .17, hx = 0, hz = 0;
    while (left > 0 && r.i < r.way.length) {
      const [tx, tz] = r.way[r.i], dx = tx - o.x, dz = tz - o.z, d = Math.hypot(dx, dz);
      if (d <= left) { o.x = tx; o.z = tz; left -= d; r.i++; } else { o.x += dx / d * left; o.z += dz / d * left; left = 0; }
      if (d > .001) { hx = dx; hz = dz; }
    }
    if (hx || hz) { const a = o.worldMesh.rotation.y, t = Math.atan2(hx, hz) - a, turn = Math.atan2(Math.sin(t), Math.cos(t)); o.worldMesh.rotation.y = a + clamp(turn, -.11, .11); } // steer round corners
    return true;
  }
  const outside = (o) => rad(o.x, o.z) > IN + .3;
  function homeward(o) { // before dark everyone outside drives back to a gate; guide() takes them over the bridge
    o.inVehicle = true; o.homeward = year; o.onPath = year; if (o._wall && o._wall.way) return;
    const [x, z] = nearest(o.x, o.z).at(OUT - 1), d = Math.hypot(x - o.x, z - o.z) || 1, v = rad(o.x, o.z) > 147 ? .26 : .17; o.x += (x - o.x) / d * v; o.z += (z - o.z) / d * v;
    const a = o.worldMesh.rotation.y, t = Math.atan2(x - o.x, z - o.z) - a; o.worldMesh.rotation.y = a + clamp(Math.atan2(Math.sin(t), Math.cos(t)), -.11, .11);
  }
  function bringIn(o) { const g = nearest(o.x, o.z), i = organisms.indexOf(o), [x, z] = g.at(49 + OUTER - i % 6, (i % 2 ? 1 : -1) * 2.2); o.x = x; o.z = z; o.inVehicle = false; o._wall = null; o.walk = null; o.route = null; }
  const blocked = (x, z) => { const r = rad(x, z); return r > IN && r < OUT; }; // for pets of the city
  function escort(a) { // a wild animal that turned up in the city is let out through a gate
    if (a.isBird || a.isButterfly) return false;
    const r = rad(a.x, a.z); if (r > OUT) return false;
    const g = across(a.x, a.z, 2) || (r > IN ? null : nearest(a.x, a.z)); if (!g) return false;
    const [d, s] = g.local(a.x, a.z), [tx, tz] = Math.abs(s) < 1.2 && d > 44 + OUTER ? g.at(d + 2, s * .9) : g.at(46 + OUTER), far = Math.hypot(tx - a.x, tz - a.z) || 1;
    a.vx = (tx - a.x) / far * .05; a.vz = (tz - a.z) / far * .05;
    if (d > R - 9 && d < R + 4 && !ready(g) && d > R - 4 && d < R) return true;
    a.x += a.vx; a.z += a.vz; return true;
  }

  // ---------------------------------------------------------------- the visitor
  const me = { x: 0, z: 6, told: 0 };
  function walls() { // the wall, the river and a closed gate stop the visitor
    if (viewMode !== 'surface' || walkRoofY !== null) { me.x = walkX; me.z = walkZ; return; }
    const r0 = rad(me.x, me.z), r1 = rad(walkX, walkZ), jump = Math.hypot(walkX - me.x, walkZ - me.z) > 1.5;
    if (r1 > IN && r1 < OUT) {
      const g = across(walkX, walkZ, 3.6);
      if (g) {
        let [d, s] = g.local(walkX, walkZ); s = clamp(s, -LANE, LANE);
        if (g.t < .6 && Math.abs(d - R) < .75) { d = (jump ? d : g.local(me.x, me.z)[0]) < R ? R - .75 : R + .75; if (performance.now() > me.told) { me.told = performance.now() + 6000; say('🔒 This gate is closed. Press G or the gate button to open it.'); } }
        [walkX, walkZ] = g.at(d, s);
      } else { const e = (jump ? r1 : r0) < (IN + OUT) / 2 ? IN : OUT, a = Math.atan2(walkZ - CZ, walkX); walkX = Math.cos(a) * e; walkZ = CZ + Math.sin(a) * e; }
    }
    me.x = walkX; me.z = walkZ;
  }
  function update() { // every frame
    walls(); const now = performance.now(); beside(now);
    for (const g of GATES) { const to = open || now < g.pass ? 1 : 0; if (g.t !== to) { g.t = clamp(g.t + Math.sign(to - g.t) * .016 * Math.max(1, Math.min(8, timeScale)), 0, 1); swing(g); } }
  }

  // ---------------------------------------------------------------- controls
  // Beside a gate a plain button says what it will do; gates left open shut by themselves once you have walked away
  let big = null, left = 0, look = 0;
  function beside(now) {
    if (now < look) return; look = now + 200;
    const ground = viewMode === 'surface' && walkRoofY === null, far = Math.min(...GATES.map((g) => { const [x, z] = g.at(R); return Math.hypot(x - walkX, z - walkZ); }), window.VyomaMayuri.gateDist() + 10);
    if (!big) { big = document.createElement('button'); big.id = 'btnGateNear'; big.type = 'button'; big.style.cssText = 'position:absolute;left:50%;bottom:64px;transform:translateX(-50%);z-index:47;display:none;padding:11px 20px;border-radius:12px;background:rgba(15,23,42,.94);border:2px solid #c9a24a;color:#fde9b8;font-size:1rem;font-weight:700;cursor:pointer;white-space:nowrap'; big.addEventListener('click', () => { set(!open); big.blur(); }); document.getElementById('viewport').appendChild(big); show(); }
    big.style.display = ground && far < 24 && !window.VyomaMayuri._.ride ? 'block' : 'none';
    if (!open || (ground && far < 24)) left = now; else if (now - left > 15000) set(false, true);
  }
  let note = null, hide = 0;
  function say(text) {
    if (!note) { note = document.createElement('div'); note.style.cssText = 'position:absolute;left:50%;top:84px;transform:translateX(-50%);z-index:48;max-width:80vw;padding:8px 14px;border-radius:10px;background:rgba(15,23,42,.92);border:1px solid #c9a24a;color:#f8fafc;font-size:.82rem;font-weight:600;text-align:center;pointer-events:none;transition:opacity .4s'; document.getElementById('viewport').appendChild(note); }
    note.textContent = text; note.style.opacity = 1; clearTimeout(hide); hide = setTimeout(() => { note.style.opacity = 0; }, 3200);
  }
  function show() {
    if (big) big.textContent = open ? '🔒 Close the gates' : '🔓 Open the gates';
    for (const id of ['btnGate', 'btnGates']) { const b = document.getElementById(id); if (!b) continue; b.textContent = id === 'btnGate' ? (open ? '🔓' : '🔒') : open ? '🔒 Close the gates' : '🔓 Open the gates'; b.title = open ? 'Close the city gates (G)' : 'Open the city gates (G)'; b.setAttribute('aria-label', b.title); }
  }
  function set(v, quiet) {
    open = v; try { localStorage.setItem('vyomaGates', v ? 'open' : 'closed'); } catch (e) { /* private window */ }
    show(); if (!quiet) say(v ? '🔓 The city gates are open' : '🔒 The city gates are closed');
  }
  function command(text) { // "open the gates", "close the gate"
    const t = text.toLowerCase(); if (!/\bgates?\b/.test(t) || /\b(how|why|what|who|when|where)\b/.test(t)) return false;
    const shut = /\b(close|shut|lock)\b/.test(t), up = /\b(open|unlock)\b/.test(t); if (shut === up) return false;
    set(up); appendChat(up ? '🔓 The city gates are open.' : '🔒 The city gates are closed. Citizens are still let through.', 'bot'); return true;
  }
  function visit() { visitSpot(-45 - OUTER, CZ, 'the West Gate on the beach road'); walkYaw = Math.PI / 2; walkPitch = .04; me.x = walkX; me.z = walkZ; }
  window.addEventListener('keydown', (e) => { if (e.key && e.key.toLowerCase() === 'g' && !e.repeat && !e.ctrlKey && !e.metaKey && !e.altKey && !/INPUT|TEXTAREA|SELECT/.test((document.activeElement || {}).tagName || '')) set(!open); });

  return { say, bed, install, fauna, bake, CUT, WILD, RI, RO, guide, field, drive, streets, plan, keepOut, outside, homeward, bringIn, queue, blocked, escort, update, command, visit, toggle: () => set(!open), set, get open() { return open; }, GATES };
})();
