// Building sites: what the citizens put up is really built. It grows storey by storey inside its scaffold, a crane turns above it and people from the city come to help.
window.VyomaSite = (() => {
  const sites = [], cap = (v, a, b) => Math.max(a, Math.min(b, v)), DECK = 1.35; let shared = null;
  const progress = (s) => cap(.1 + .9 * (Date.now() - s.at) / s.ms, 0, 1);
  function kit() {
    const m = (c, r = .8, k = 0) => new THREE.MeshStandardMaterial({ color: c, roughness: r, metalness: k });
    return shared = shared || { box: new THREE.BoxGeometry(1, 1, 1), iron: m(0x8d969e, .5, .5), plank: m(0xb98a55, .9), yellow: m(0xe0a51c, .55, .2), load: m(0xa8482c, .9), net: new THREE.MeshStandardMaterial({ color: 0x4f8f68, roughness: 1, transparent: true, opacity: .28, side: THREE.DoubleSide, depthWrite: false }) };
  }
  // g: the finished building; from now on only as much of it shows as has been built
  function add({ g, x, z, h, label, at, ms }) {
    const K = kit(), y0 = g.position.y; g.updateMatrixWorld(true); const inv = g.matrixWorld.clone().invert(), parts = [];
    for (const c of g.children) { const b = new THREE.Box3().setFromObject(c).applyMatrix4(inv); if (b.isEmpty()) continue; parts.push({ c, lo: b.min.y, hi: b.max.y, y: c.position.y, sy: c.scale.y, seen: c.visible, tall: c.isMesh && b.max.y - b.min.y > .6 && !c.rotation.x && !c.rotation.z }); }
    const H = Math.max(1.5, ...parts.filter((p) => !p.c.isSprite).map((p) => p.hi)), s = { g, x, z, h, label, at, ms, parts, H, ready: false, born: performance.now(), box: new THREE.Group(), last: -1 }, w = h + .22, full = Math.ceil(H / DECK), high = H > 24, floors = high ? 4 : full, // round a skyscraper only the topmost storeys have a scaffold, and it climbs with the work
       M = new THREE.Matrix4(), Q = new THREE.Quaternion(), V = new THREE.Vector3(), S = new THREE.Vector3();
    const inst = (mat, n) => { const m = new THREE.InstancedMesh(K.box, mat, n); m.castShadow = true; m.frustumCulled = false; (s.rig || s.box).add(m); return m; }, put = (m, i, px, py, pz, sx, sy, sz) => m.setMatrixAt(i, M.compose(V.set(px, py, pz), Q, S.set(sx, sy, sz)));
    const spots = []; for (const k of [-1, -.34, .34, 1]) spots.push([k * w, w], [k * w, -w], [w, k * w], [-w, k * w], [k * (w + .4), w + .4], [k * (w + .4), -w - .4], [w + .4, k * (w + .4)], [-w - .4, k * (w + .4)]);
    s.rig = new THREE.Group(); s.box.add(s.rig); s.high = high; s.floors = floors; s.poles = inst(K.iron, spots.length * floors); s.decks = inst(K.plank, 4 * floors); s.rails = inst(K.iron, 4 * floors); s.each = spots.length; let a = 0;
    for (let f = 0; f < floors; f++) { const y = (f + .5) * DECK; for (const [px, pz] of spots) if (f || !(pz > w * .9 && Math.abs(px) < w * .5)) put(s.poles, a++, px, y, pz, .035, DECK, .035); else put(s.poles, a++, px < 0 ? -.62 : .62, y, pz, .035, DECK, .035); // the way in stays free
      [[0, w + .2, 2 * w + .8, .42], [0, -w - .2, 2 * w + .8, .42], [w + .2, 0, .42, 2 * w], [-w - .2, 0, .42, 2 * w]].forEach(([px, pz, sx, sz], i) => { const o = pz > w ? .2 : pz < -w ? -.2 : 0, q = px > w ? .2 : px < -w ? -.2 : 0; put(s.decks, f * 4 + i, px, (f + 1) * DECK, pz, sx, .035, sz); put(s.rails, f * 4 + i, px + q, (f + 1) * DECK + .42, pz + o, o ? sx : .02, .02, q ? sz : .02); }); }
    // The crane stands behind the building; its jib turns slowly and the load goes up and down
    const top = H + 2.6, cx = -w - 1.1, cz = -w - .9, part = (mat, p, px, py, pz, sx, sy, sz, rz = 0) => { const m = new THREE.Mesh(K.box, mat); m.position.set(px, py, pz); m.scale.set(sx, sy, sz); m.rotation.z = rz; m.castShadow = true; p.add(m); return m; };
    for (const i of [-1, 1]) for (const k of [-1, 1]) part(K.yellow, s.box, cx + i * .17, top / 2, cz + k * .17, .05, top, .05); const rung = high ? 1.24 : .62; for (let y = .5, i = 0; y < top; y += rung, i++) for (const k of [-1, 1]) { part(K.yellow, s.box, cx, y, cz + k * .17, .46, .03, .03, i % 2 ? .8 : -.8); } part(K.iron, s.box, cx, .1, cz, 1, .2, 1);
    const jib = s.jib = new THREE.Group(), L = w * 2 + 1.6; jib.position.set(cx, top, cz); s.box.add(jib); part(K.yellow, jib, 0, .25, 0, .42, .5, .42); part(K.yellow, jib, L / 2 - .7, .3, .1, L, .05, .05); part(K.yellow, jib, L / 2 - .7, .3, -.1, L, .05, .05); part(K.yellow, jib, L / 2 - .7, .55, 0, L, .04, .04); for (let q = 0; q < L; q += .5) part(K.yellow, jib, q - .7, .43, 0, .03, .28, .16, q % 1 ? .5 : -.5); part(K.iron, jib, -1.15, .2, 0, .5, .5, .4);
    s.rope = part(K.iron, jib, L * .62, 0, 0, .018, 1, .018); s.load = part(K.load, jib, L * .62, 0, 0, .5, .22, .3);
    s.net = new THREE.Mesh(new THREE.PlaneGeometry(2 * w + .8, 1), K.net); s.net.position.set(0, 0, -w - .43); s.rig.add(s.net);
    s.box.position.set(x, y0, z); s.box.name = 'vySite'; s.box.traverse((o) => { o.raycast = () => {}; }); localWorldGroup.add(s.box); sites.push(s); show(s); return s;
  }
  function show(s) {
    if (!s.ready) { // graphics.js first joins all the parts into one mesh; its triangles are then put in the order in which one builds, from the ground up
      const m = s.g.children.find((c) => c.isMesh && c.geometry.index && !s.parts.some((p) => p.c === c)); if (!m && performance.now() - s.born < 4000) { s.g.visible = false; return; } s.g.visible = s.ready = true;
      if (m) { const I = m.geometry.index.array, P = m.geometry.attributes.position, n = I.length / 3, low = new Float32Array(n), order = Array.from({ length: n }, (_, i) => i); for (let i = 0; i < n; i++) low[i] = Math.min(P.getY(I[i * 3]), P.getY(I[i * 3 + 1]), P.getY(I[i * 3 + 2])); order.sort((a, b) => low[a] - low[b]); const J = I.slice(); order.forEach((t, i) => { for (let k = 0; k < 3; k++) J[i * 3 + k] = I[t * 3 + k]; }); I.set(J); m.geometry.index.needsUpdate = true; s.mesh = m; s.low = order.map((t) => low[t]); }
      s.parts = s.parts.filter((p) => p.c.parent === s.g);
    }
    const f = progress(s), level = s.H * f; if (Math.abs(level - s.last) < .012 && f < 1) return; s.last = level;
    for (const p of s.parts) {
      p.c.visible = p.seen && (p.lo <= Math.max(.3, level) || f >= 1); if (p.tall) { const k = f >= 1 ? 1 : cap((level - p.lo) / (p.hi - p.lo), .02, 1); p.c.scale.y = p.sy * k; p.c.position.y = p.lo + (p.y - p.lo) * k; }
    }
    if (s.mesh) { let a = 0, b = s.low.length; const up = Math.max(.3, level); while (a < b) { const c = (a + b) >> 1; if (s.low[c] <= up) a = c + 1; else b = c; } s.mesh.geometry.setDrawRange(0, f >= 1 ? Infinity : a * 3); }
    const all = Math.min(Math.ceil(s.H / DECK), Math.max(1, Math.ceil((level + .3) / DECK))), n = Math.min(all, s.floors); s.rig.position.y = (all - n) * DECK; s.poles.count = n * s.each; s.decks.count = s.rails.count = n * 4; s.net.scale.y = n * DECK; s.net.position.y = n * DECK / 2;
    if (f >= 1) { localWorldGroup.remove(s.box); s.box.traverse((o) => { if (o.isInstancedMesh) o.dispose(); }); s.net.geometry.dispose(); sites.splice(sites.indexOf(s), 1); if (typeof appendAgentChat === 'function') appendAgentChat(`🎉 ${s.label} is finished. Everyone who helped is proud of it.`); }
  }
  let tick = 0;
  function update() { // every picture: the crane; now and then: what has been built since
    if (!sites.length) return; const t = performance.now() / 1000, day = awake(); if (tick++ % 90 === 0 || sites.some((s) => !s.ready)) sites.slice().forEach(show);
    for (const s of sites) { if (!day || Math.hypot(walkX - s.x, walkZ - s.z) > 160) continue; s.jib.rotation.y = Math.sin(t * .07 + s.x) * 1.5 - .7; const drop = 1 + (.5 + .5 * Math.sin(t * .23 + s.z)) * (s.H * .75 + 1); s.rope.scale.y = drop; s.rope.position.y = .3 - drop / 2; s.load.position.y = .3 - drop; }
  }
  const awake = () => { const h = new Date().getHours(); return !window.VyomaHoliday() && h >= 7 && h < 18; };
  // Who helps: every site gets a few people of its own, whose work can wait. Doctors and cooks stay where they are needed
  const hash = (t) => { let h = 7; for (const c of t) h = Math.imul(h ^ c.charCodeAt(0), 16777619) >>> 0; return h; };
  const DO = ['hammer', 'lay', 'saw', 'lift', 'hammer', 'lay'], memo = new Map();
  function crew(s) {
    if (s.crew) return s.crew; const all = organisms.filter((o) => o.personName && o.ageGroup === 'adult' && !window.VyomaFamily.isOne(o.personName) && !/doctor|nurse|chef|barista|priest|pilot|driver|farm/i.test(`${o.task || ''} ${o.trait || ''}`));
    if (all.length < 20) return []; return s.crew = all.sort((a, b) => hash(a.personName + s.label) - hash(b.personName + s.label)).slice(0, 5).map((o) => o.personName);
  }
  function post(o) { // the place of a helper at the site, as in work.js
    if (!sites.length || !awake()) return null; const s = sites[sites.length - 1], i = crew(s).indexOf(o.personName); if (i < 0) return null;
    const key = s.label + i; let p = memo.get(o); if (!p || p.id !== key) { const w = s.h + 1.0, at = [[-.45, 1, Math.PI], [.5, 1, Math.PI], [1, .35, -Math.PI / 2], [-1, .3, Math.PI / 2], [1, -.45, -Math.PI / 2]][i]; p = { x: s.x + at[0] * w, z: s.z + at[1] * w, ry: at[2], do: DO[(i + hash(s.label)) % DO.length], act: `Building ${s.label}`, way: [], id: key, site: true }; memo.set(o, p); } return p;
  }
  return { add, update, post, sites, progress };
})();
