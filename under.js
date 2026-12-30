// Under the water: coral reef, kelp forest and the four lakes, the fish that live there, scuba divers, and boats for citizens and visitors.
window.VyomaUnder = (() => {
  'use strict';
  const PHONE = !!window.VYOMA_PHONE, TOP = -0.25, S = Math.sin, C = Math.cos, clamp = (v, a, b) => Math.max(a, Math.min(b, v)), mix = (a, b, t) => a + (b - a) * t, some = (n) => Math.max(1, Math.round(n * (PHONE ? .45 : 1)));
  // where one can dive and take a boat. from: the side on which the shore is reached
  const PLACES = {
    reef: { name: 'Coral reef', icon: '🪸', kind: 'reef', x: -338, z: 14, r: 30 }, kelp: { name: 'Kelp forest', icon: '🌿', kind: 'kelp', x: -338, z: -78, r: 27 },
    oasis: { name: 'Desert oasis', icon: '🌴', kind: 'lake', x: 430, z: 400, r: 17 }, lagoon: { name: 'Rainforest lagoon', icon: '🌺', kind: 'lake', x: -96, z: 500, r: 21 },
    blue: { name: 'Blue lagoon', icon: '💠', kind: 'lake', x: -6, z: 566, r: 16 }, ice: { name: 'Snow lake', icon: '❄️', kind: 'ice', x: -60, z: -498, r: 25 },
  };
  let seed = 7; const rnd = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; }, any = (l) => l[Math.floor(Math.random() * l.length)];
  const lin = (h) => { const c = new THREE.Color(h); return [c.r, c.g, c.b]; }, blend = (a, b, t) => [mix(a[0], b[0], t), mix(a[1], b[1], t), mix(a[2], b[2], t)];
  let U = null, HEAD = '', SKY = '', mat = null, glassy = null, root = null, sheet = null, dome = null, rays = null, dust = null, bubbles = null;

  // ---------------------------------------------------------------- shapes: everything is one kind of geometry with colours and a way of moving
  // move: 0 none (y: pattern 1 rock, 2 brain coral, 3 polyps, 4 shell), 1 sways by y, 2 swims (y: along the body), 3 ray wing, 4 turtle flipper, 5 jellyfish, 6 diver's leg
  class Shape {
    constructor() { this.p = []; this.c = []; this.m = []; this.i = []; }
    vert(x, y, z, c, a, b) { this.p.push(x, y, z); this.c.push(...c); this.m.push(a, b); return this.p.length / 3 - 1; }
    grid(nu, nv, at) { const o = this.p.length / 3; for (let v = 0; v <= nv; v++) for (let u = 0; u <= nu; u++) { const [x, y, z, c, a, b] = at(u / nu, v / nv); this.vert(x, y, z, c, a, b); } for (let v = 0; v < nv; v++) for (let u = 0; u < nu; u++) { const q = o + v * (nu + 1) + u; this.i.push(q, q + 1, q + nu + 1, q + 1, q + nu + 2, q + nu + 1); } return this; }
    geo(g, m, col, a = 0, b = 0) { g = g.index ? g : g; const P = g.attributes.position, o = this.p.length / 3, v = new THREE.Vector3(); for (let k = 0; k < P.count; k++) { v.fromBufferAttribute(P, k); const l = v.clone(); if (m) v.applyMatrix4(m); this.vert(v.x, v.y, v.z, typeof col === 'function' ? col(l, v) : col, typeof a === 'function' ? a(l, v) : a, typeof b === 'function' ? b(l, v) : b); } if (g.index) for (const k of g.index.array) this.i.push(o + k); else for (let k = 0; k < P.count; k++) this.i.push(o + k); return this; }
    tube(a, b, ra, rb, ca, cb, n = 5, mv = 0, ma = 0, mb = 0) { // a tapered branch
      const d = b.clone().sub(a).normalize(), s = Math.abs(d.y) > .9 ? new THREE.Vector3(1, 0, 0) : new THREE.Vector3(0, 1, 0), u = s.cross(d).normalize(), w = d.clone().cross(u);
      return this.grid(n, 1, (t, v) => { const q = t * 6.2832, r = v ? rb : ra, e = v ? b : a; return [e.x + (u.x * C(q) + w.x * S(q)) * r, e.y + (u.y * C(q) + w.y * S(q)) * r, e.z + (u.z * C(q) + w.z * S(q)) * r, v ? cb : ca, mv, v ? mb : ma]; });
    }
    done() { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(this.p, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(this.c, 3)); g.setAttribute('aMove', new THREE.Float32BufferAttribute(this.m, 2)); g.setIndex(this.i); g.computeVertexNormals(); return g; }
  }
  const M4 = (x, y, z, sx = 1, sy = sx, sz = sx, rx = 0, ry = 0, rz = 0) => new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz)), new THREE.Vector3(sx, sy, sz)), V3 = (x, y, z) => new THREE.Vector3(x, y, z);
  const lump = (x, y, z) => .5 * S(x * 2.1 + y * 1.3 + 1) * C(z * 2.4 - y) + .3 * S(x * 4.7 - z * 3.1 + 2) * C(y * 4.1 + z) + .16 * S(x * 9.1 + z * 7.7) * C(y * 8.3 - x * 3);
  const ROCK = (x, y, z) => { const f = Math.max(.35, 1 + .42 * lump(x, y, z)); return f * (y < 0 ? .85 : 1); };
  const white = [1, 1, 1], ICO = (d) => new THREE.IcosahedronGeometry(1, d);
  function smooth(g) { // joins the corners of a faceted ball so that light runs smoothly over it
    const P = g.attributes.position, map = new Map(), pos = [], idx = []; for (let i = 0; i < P.count; i++) { const k = [P.getX(i), P.getY(i), P.getZ(i)].map((v) => Math.round(v * 1e4)).join(); if (!map.has(k)) { map.set(k, pos.length / 3); pos.push(P.getX(i), P.getY(i), P.getZ(i)); } idx.push(map.get(k)); }
    const r = new THREE.BufferGeometry(); r.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); r.setIndex(idx); return r;
  }
  const bump = (g, f) => { const P = g.attributes.position; for (let i = 0; i < P.count; i++) { const [x, y, z] = f(P.getX(i), P.getY(i), P.getZ(i)); P.setXYZ(i, x, y, z); } return g; };
  const SHAPES = {
    rock: () => new Shape().geo(bump(smooth(ICO(PHONE ? 5 : 8)), (x, y, z) => { const r = ROCK(x, y, z); return [x * r, y * r, z * r]; }), null, (l) => { const g = lin(0x77705f), a = lin(0x7f5a63), n = .5 + .5 * lump(l.x * 1.7, l.y, l.z * 1.7); return blend(blend(g, lin(0x4c5148), n), a, clamp(l.y * .9, 0, 1) * n * .8); }, 0, 1),
    stag: () => { const s = new Shape(), tip = [1.25, 1.2, 1.15], low = [.5, .46, .44]; const grow = (a, d, len, r, k) => { const b = a.clone().addScaledVector(d, len), t = k / 4; s.tube(a, b, r, r * .72, blend(low, white, Math.min(1, t)), k >= 3 ? tip : blend(low, white, Math.min(1, t + .25)), k > 1 ? 4 : 5, 0, 3, 3); if (k >= (PHONE ? 3 : 4)) return; const n = k < 1 ? 3 : 2 + (rnd() > .6 ? 1 : 0); for (let i = 0; i < n; i++) grow(b, d.clone().multiplyScalar(.75).add(V3((rnd() - .5) * 1.5, .22 + rnd() * .4, (rnd() - .5) * 1.5)).normalize(), len * (.72 + rnd() * .2), r * .72, k + 1); }; for (let i = 0; i < 5; i++) { const a = i * 1.257 + rnd(); grow(V3(C(a) * .05, -.05, S(a) * .05), V3(C(a) * .75, .75 + rnd() * .5, S(a) * .75).normalize(), .26, .05, 0); } return s.done(); },
    brain: () => new Shape().geo(bump(smooth(ICO(PHONE ? 6 : 10)), (x, y, z) => { const r = 1 + .1 * lump(x * .8, y * .8, z * .8); return [x * r, Math.max(-.25, y * r * .78), z * r]; }), null, white, 0, 2),
    table: () => { const s = new Shape(), n = PHONE ? 22 : 40, rim = (a) => .82 + .13 * S(a * 3 + 1) + .07 * S(a * 7) + .035 * S(a * 17), up = (r) => .55 + .1 * r * r; s.grid(n, 7, (u, v) => { const a = u * 6.2832, r = v * rim(a); return [C(a) * r, up(v) + .012 * S(a * 11 + v * 9), S(a) * r, blend([.62, .6, .55], [1.2, 1.15, 1.1], v ** 4), 0, 3]; }); s.grid(n, 7, (u, v) => { const a = -u * 6.2832, r = v * rim(-a); return [C(a) * r, up(v) - .055 * (1.02 - v) - .02, S(a) * r, [.34, .3, .28], 0, 3]; }); s.tube(V3(0, -.1, 0), V3(0, .55, 0), .24, .15, [.35, .31, .28], [.45, .4, .36], 9, 0, 3, 3); return s.done(); },
    fan: () => { const s = new Shape(), grow = (x, y, a, len, r, k) => { const X = x + S(a) * len, Y = y + C(a) * len; s.tube(V3(x, y, .05 * S(x * 5)), V3(X, Y, .05 * S(X * 5)), r, r * .75, white, white, 3, 1, y * .3, Y * .3); if (k > (PHONE ? 5 : 6)) return; grow(X, Y, a - .2 - rnd() * .3, len * .86, r * .74, k + 1); grow(X, Y, a + .2 + rnd() * .3, len * .86, r * .74, k + 1); }; grow(0, -.05, 0, .2, .032, 0); return s.done(); },
    tubes: () => { const s = new Shape(); for (let i = 0; i < 7; i++) { const a = i * 2.4, d = i ? .12 + .05 * (i % 3) : 0, h = .45 + rnd() * .5, r = .075 + rnd() * .03, x = C(a) * d, z = S(a) * d, lx = x * .7, lz = z * .7; s.grid(12, 8, (u, v) => { const q = u * 6.2832, out = v < .7, t = out ? v / .7 : 1 - (v - .7) / .3 * .5, k = out ? r * (.7 + .4 * t + .05 * S(q * 5 + t * 8)) : r * .8; return [x + lx * t * t + C(q) * k, h * t, z + lz * t * t + S(q) * k, out ? blend([.45, .42, .42], [1.1, 1.1, 1.1], t) : [.12, .1, .1], 0, 3]; }); } return s.done(); },
    anem: () => { const s = new Shape(); s.geo(new THREE.SphereGeometry(.2, 14, 8), M4(0, .02, 0, 1, .6, 1), [.42, .3, .28]); for (let i = 0, n = PHONE ? 40 : 90; i < n; i++) { const a = i * 2.39996, d = Math.sqrt(i / n), x = C(a) * d, z = S(a) * d, L = .22 + .08 * rnd(); let p = V3(x * .19, .11 - d * .05, z * .19), q; for (let k = 1; k <= 3; k++) { q = V3(x * (.19 + .12 * k * d), .11 - d * .05 + L * k / 3 * (1 - d * .35), z * (.19 + .12 * k * d)); s.tube(p, q, .016 - k * .002, .015 - k * .002, blend([.6, .55, .5], white, (k - 1) / 3), k === 3 ? [1.5, .9, 1.1] : blend([.6, .55, .5], white, k / 3), 4, 1, (k - 1) * .16, k * .16); p = q; } } return s.done(); },
    grass: () => { const s = new Shape(); for (let i = 0; i < (PHONE ? 9 : 16); i++) { const a = i * 2.4, d = .05 + .16 * rnd(), h = .4 + .6 * rnd(), w = .013 + .008 * rnd(), lean = .22 * rnd(); s.grid(1, 5, (u, v) => { const k = w * (1 - v * v * .85) * (u - .5) * 2; return [C(a) * (d + lean * v * v) + S(a) * k, h * v, S(a) * (d + lean * v * v) - C(a) * k, blend([.25, .33, .12], [.95, 1.1, .6], v), 1, v * v * .9]; }); } return s.done(); },
    kelp: () => { const s = new Shape(), n = PHONE ? 13 : 22; let p = V3(0, 0, 0); for (let i = 1; i <= n; i++) { const t = i / n, q = V3(.03 * S(i * .7), t, .03 * C(i * .9)); s.tube(p, q, .008, .008, [.4, .4, .3], [.6, .6, .4], 4, 1, (t - 1 / n) * .8, t * .8); if (i > 1) { const a = i * 2.2, L = .15 + .05 * rnd(); s.geo(new THREE.SphereGeometry(.011, 6, 5), M4(q.x + C(a) * .018, q.y, q.z + S(a) * .018), [1.1, 1, .5], 1, t * .8); s.grid(2, 5, (u, v) => { const w = .02 * S(Math.min(1, v * 1.15 + .06) * 3.1) * (u - .5) * 2, y = q.y + .05 * v - .09 * v * v + .006 * S(v * 13 + u * 5); return [q.x + C(a) * L * v - S(a) * w, y + w * .4, q.z + S(a) * L * v + C(a) * w, blend([.7, .68, .3], [1.15, 1.05, .55], v), 1, t * .8 + v * .12]; }); } p = q; } return s.done(); },
    star: () => new Shape().grid(40, 5, (u, v) => { const a = u * 6.2832, r = v * (.36 + .64 * Math.pow(.5 + .5 * C(a * 5), 2.2)); return [C(a) * r, .17 * (1 - v) * (1 - v * .4) + .02, S(a) * r, blend(white, [.6, .55, .5], v), 0, 3]; }).done(),
    urchin: () => { const s = new Shape(); s.geo(new THREE.SphereGeometry(.4, 10, 7), null, [.06, .04, .08]); for (let i = 0; i < 70; i++) { const y = 1 - i / 70 * 1.25, r = Math.sqrt(Math.max(0, 1 - y * y)), a = i * 2.39996, d = V3(C(a) * r, y, S(a) * r); s.tube(d.clone().multiplyScalar(.36), d.multiplyScalar(1.05 + .2 * rnd()), .03, .004, [.1, .06, .13], [.2, .12, .24], 3); } return s.done(); },
    log: () => { const s = new Shape(); s.geo(bump(new THREE.CylinderGeometry(.16, .2, 3, 14, 18), (x, y, z) => { const k = 1 + .16 * lump(x * 3, y * 1.4, z * 3) + .06 * S(Math.atan2(z, x) * 9 + y); return [x * k + .12 * S(y), y, z * k]; }), M4(0, .14, 0, 1, 1, 1, 0, 0, 1.5), lin(0x54422e), 0, 1); for (const [x, h, r] of [[-.6, .7, .5], [.5, .9, -.6], [1, .5, .4]]) s.tube(V3(x, .15, 0), V3(x + r * .5, .15 + h, r), .06, .015, lin(0x54422e), lin(0x3f3426), 6, 0, 1, 1); return s.done(); },
    lily: () => { const s = new Shape(); for (const [x, z, r, a0] of [[0, 0, .3, 0], [.5, .22, .22, 2], [-.36, .42, .25, 4], [.1, -.52, .2, 1]]) { s.grid(26, 3, (u, v) => { const a = a0 + .18 + u * 5.9; return [x + C(a) * r * v, .012 * v * v, z + S(a) * r * v, blend(lin(0x4c7a2a), lin(0x2c5a22), v), 0, 0]; }); s.tube(V3(x, 0, z), V3(x * .4, -2.6, z * .4), .01, .008, lin(0x5a6b34), lin(0x3f4c26), 4); } for (let k = 0; k < 18; k++) { const a = k * 2.4, o = k < 10 ? 1 : .6; s.grid(2, 3, (u, v) => { const w = .035 * S(v * 2.7 + .25) * (u - .5) * 2, R = .04 + .1 * v * o; return [C(a) * R - S(a) * w, .03 + .13 * v * (1.5 - o), S(a) * R + C(a) * w, blend(lin(0xfdf2f8), lin(0xe75a9c), v), 0, 0]; }); } s.geo(new THREE.SphereGeometry(.03, 8, 6), M4(0, .07, 0), lin(0xf5c022)); return s.done(); },
    ice: () => new Shape().geo(bump(smooth(ICO(4)), (x, y, z) => { const k = 1 + .3 * lump(x, y, z); return [x * k, y * (y > 0 ? .16 : .5) * k, z * k]; }), null, (l) => l.y > 0 ? [.86, .92, .96] : [.28, .55, .66], 0, 0),
  };
  // A fish of length 1, nose forward (+z). top/low: how high and deep the body is; paint(s 0 nose .. 1 tail, v -1 belly .. 1 back, part)
  function fish({ H, W = .13, fat = .42, tail = 'fork', dorsal = .5, fin = .6, snout = 1, paint }) {
    const s = new Shape(), L = .8, NU = PHONE ? 10 : 16, NV = PHONE ? 12 : 20, prof = (t) => { const a = Math.pow(clamp(t, 0, 1), snout * Math.log(.5) / Math.log(fat)), b = Math.pow(S(a * Math.PI), .72); return Math.max(t > .5 ? .17 : .01, b * (t > .5 ? .83 : 1) + (t > .5 ? .17 : 0)); }, zAt = (t) => .5 - t * L;
    s.grid(NU, NV, (u, v) => { const a = u * 6.2832, h = prof(v) * H / 2 * (v < .001 ? 0 : 1), w = Math.pow(prof(v), .8) * W / 2 * (v < .001 ? 0 : 1) * (v > .6 ? 1 - (v - .6) * 1.7 : 1), y = C(a), x = S(a); return [x * w, y * h * (y > 0 ? 1.03 : .97), zAt(v), paint(v, y, 0), 2, v]; });
    const edge = (t, up) => prof(t) * H / 2 * .93 * up;
    const strip = (t0, t1, up, tall, back) => s.grid(9, 2, (u, v) => { const t = mix(t0, t1, u), h = tall * H * Math.pow(S(Math.pow(u, .6) * 2.9 + .12), .7); return [0, edge(t, up) + up * h * v, zAt(t + back * v), paint(t, up * (1 + v), 1), 2, t + back * v]; });
    if (dorsal) { strip(.28, .84, 1, dorsal * .42, .1); strip(.56, .86, -1, dorsal * .34, .1); }
    const T = { fork: (y) => .05 + .17 * Math.pow(Math.abs(y), 1.2), round: (y) => .19 - .07 * y * y, flat: () => .15, moon: (y) => .03 + .2 * Math.abs(y) ** 1.7 }[tail], th = tail === 'round' ? H * .3 : Math.max(.13, H * .42);
    s.grid(8, 3, (u, v) => { const y = u * 2 - 1; return [0, mix(prof(.98) * H / 2 * y, th * y, Math.sqrt(v)), zAt(.97) - T(y) * v, paint(1 + v * .2, y, 2), 2, .97 + T(y) * v]; });
    for (const x of [-1, 1]) { s.grid(4, 3, (u, v) => { const q = -.5 + u * 1.1, r = .13 * fin * v; return [x * (W * .44 + r * .62), -H * .08 - r * S(q) * .8, zAt(.33) - r * C(q), paint(.35, -.3, 3), 2, .33]; }); s.grid(3, 2, (u, v) => [x * W * .1 * (1 + v), -edge(.42 + u * .07, 1) - H * .16 * fin * v, zAt(.42 + u * .07 + .07 * v), paint(.42, -1.2, 3), 2, .42]);
      const e = .165, ey = H * .07, ex = Math.pow(prof(e), .8) * W / 2 * .93, k = .017 + H * .025; s.geo(new THREE.SphereGeometry(k, 9, 7), M4(x * ex, ey, zAt(e), .5, 1, 1), lin(0xe9e2c8), 2, e); s.geo(new THREE.SphereGeometry(k * .66, 8, 6), M4(x * (ex + k * .27), ey, zAt(e), .5, 1, 1), [.004, .004, .006], 2, e); }
    return s.done();
  }
  const X = lin, band = (s, a, b) => s > a && s < b, FISH = { // where: [length, how many, in one school?, height above the ground, shape]
    clown: { len: .17, n: 12, home: 1, H: .46, W: .2, tail: 'round', fat: .36, paint: (s, v, p) => { const w = band(s, .2, .29) || band(s, .47, .59) || band(s, .84, .92), k = band(s, .18, .31) || band(s, .45, .61) || band(s, .82, .94) || p && s > 1.12 || p === 1 && v ** 2 > 3; return w ? X(0xf7f4ec) : k ? X(0x140d0a) : X(0xff6a13); } },
    blue: { len: .27, n: 16, school: 1, H: .54, W: .13, tail: 'flat', fat: .4, paint: (s, v, p) => p === 2 ? Math.abs(v) > .8 ? X(0x0a1030) : X(0xffd21a) : (band(s, .3, .86) && v > .28 && !(band(s, .4, .62) && v < .6)) || p === 1 && Math.abs(v) > 1.6 ? X(0x080c24) : X(0x1c52e0) },
    yellow: { len: .22, n: 18, school: 1, H: .7, W: .1, tail: 'flat', snout: 1.15, paint: (s, v) => blend(X(0xffd90f), X(0xf5b800), Math.abs(v) * .5) },
    butterfly: { len: .2, n: 12, H: .76, W: .09, tail: 'flat', snout: 1.2, paint: (s, v, p) => band(s, .13, .21) ? X(0x120f0c) : p === 1 || s > .8 ? X(0xffc21c) : S((s * 1.4 + v * .35) * 34) > .62 ? X(0x3b3a3c) : X(0xf6f3e6) },
    angel: { len: .38, n: 7, H: .62, W: .13, tail: 'round', paint: (s, v, p) => p === 2 ? X(0xf4a51d) : s < .1 ? X(0xf3f0e2) : band(s, .13, .19) ? X(0x0b1026) : s < .3 ? X(0x2a6cc4) : S((v * 1.1 + s * .9) * 21) > .2 ? X(0xf2c22b) : X(0x1f3fae) },
    parrot: { len: .55, n: 6, H: .38, W: .17, tail: 'moon', fat: .38, paint: (s, v, p) => p === 1 ? X(0xf06da0) : s < .12 ? X(0xf0846c) : blend(blend(X(0x16b7a5), X(0x2f8fd8), .5 + .5 * S(s * 40) * C(v * 9)), X(0xf3a6b4), clamp(-v * .8, 0, 1) * .7) },
    grouper: { len: .95, n: 2, H: .4, W: .24, tail: 'round', fat: .36, paint: (s, v) => S(s * 47 + v * 3) * C(v * 13 + s * 9) > .55 ? X(0x2f5fa8) : blend(X(0xa2452c), X(0xc98d63), clamp(-v, 0, 1)) },
    silver: { len: .14, n: 130, school: 2, H: .24, W: .1, dorsal: .3, paint: (s, v) => v > .45 ? X(0x3a6a80) : v > .2 ? X(0x9fd8e6) : X(0xe3ebee) },
    barracuda: { len: 1.1, n: 4, school: 1, high: 1, H: .15, W: .1, fat: .4, dorsal: .5, paint: (s, v) => v > .5 ? X(0x45545c) : v < .1 && S(s * 60) > .8 ? X(0x4e5a60) : X(0xc9d3d6) },
    rohu: { len: .55, n: 12, school: 1, H: .34, W: .17, paint: (s, v, p) => p ? X(0xa4583c) : blend(X(0x5a6148), X(0xcfc49a), clamp(.55 - v * .7, 0, 1)).map((k) => k * (.82 + .3 * (S(s * 95) * C(v * 14) > 0))) },
    koi: { len: .5, n: 10, H: .29, W: .2, fat: .38, paint: (s, v, p) => p > 1 ? X(0xf6efe4) : lump(s * 4 + 1, v * 1.2, 2) > .05 ? X(0xe8431b) : lump(s * 5, v, 5) > .33 ? X(0x15120f) : X(0xf8f3ea) },
    perch: { len: .3, n: 18, school: 1, H: .37, W: .15, paint: (s, v, p) => p ? X(0xe0602a) : v > -.35 && S(s * 34 + v * 1.5) > .35 ? X(0x2f4322) : blend(X(0xb0a43c), X(0xeae4c0), clamp(-v, 0, 1)) },
    catfish: { len: .85, n: 3, low: 1, H: .22, W: .25, fat: .28, tail: 'round', dorsal: .35, paint: (s, v) => blend(X(0x3a3a32), X(0xa79f88), clamp(-v, 0, 1)) },
    tilapia: { len: .32, n: 14, H: .47, W: .15, tail: 'flat', paint: (s, v) => blend(blend(X(0x5d6f74), X(0xb9b8a6), clamp(.5 - v * .6, 0, 1)), X(0x37434a), S(s * 38) > .55 ? .55 : 0) },
    trout: { len: .48, n: 14, school: 1, H: .25, W: .14, tail: 'flat', dorsal: .4, paint: (s, v) => Math.abs(v) < .16 ? X(0xd77a78) : v > -.2 && S(s * 71 + v * 5) * C(v * 22 + s * 19) > .5 ? X(0x23271d) : blend(X(0x6b7a4a), X(0xe5e4d5), clamp(.35 - v, 0, 1)) },
    char: { len: .5, n: 14, school: 1, H: .25, W: .15, tail: 'fork', dorsal: .4, paint: (s, v, p) => p === 3 ? X(0xf3e8dd) : v < -.15 ? X(0xe25a2c) : S(s * 53 + v * 4) * C(v * 19 + s * 11) > .55 ? X(0xf0c4a0) : X(0x48606a) },
  };
  function turtle() {
    const s = new Shape(), skin = X(0x6d7a4a), shell = (x, z, y) => { const q = Math.abs(S(x * 8.5)) * Math.abs(S(z * 7.2 + (Math.abs(x) > .12 ? .9 : 0))); return y < -.02 ? X(0xd8cc94) : q < .22 ? X(0xb99a55) : blend(X(0x5c4522), X(0x7d6a33), S(x * 31) * .5 + .5); };
    s.geo(new THREE.SphereGeometry(.5, 26, 16), M4(0, 0, 0, .78, .3, 1), (l, w) => shell(w.x, w.z, w.y), 0, 4); s.geo(new THREE.SphereGeometry(.13, 12, 9), M4(0, .02, .6, .85, .8, 1.2), skin); s.tube(V3(0, 0, .42), V3(0, .015, .58), .09, .08, skin, skin, 9); for (const x of [-1, 1]) { s.geo(new THREE.SphereGeometry(.022, 7, 6), M4(x * .09, .05, .67), [.01, .01, .01]); s.grid(6, 7, (u, v) => { const w = .11 * Math.pow(S(v * 2.6 + .5), .7); return [x * (.28 + .52 * v), .01 - .03 * v, .27 - .3 * v * v + (u - .5) * 2 * w, blend(X(0x4c5a33), X(0xb5b27c), Math.abs(S(u * 9) * S(v * 14)) < .25 ? .8 : 0), 4, v * x]; }); s.grid(4, 4, (u, v) => [x * (.2 + .22 * v), -.02, -.38 - .16 * v + (u - .5) * .16, X(0x5a6940), 4, x * v * .3]); } return s.done();
  }
  const ray = () => { const s = new Shape(), y = (u, v, up) => up * .07 * Math.pow(1 - Math.abs(u), 1.6) * S(clamp(v, .02, 1) * 3.1); for (const up of [1, -1]) s.grid(26, 12, (a, v) => { const u = (a * 2 - 1) * up, w = Math.abs(u), front = .42 - .42 * Math.pow(w, 1.35), back = -.32 + .12 * w - .2 * w * w * w + .05; return [u * .95, y(u, v, up), mix(front, Math.min(front, back), v), up > 0 ? lump(u * 5, v * 4, 3) > .32 ? X(0x9fb4bd) : X(0x24333f) : X(0xe7ebe8), 3, w]; }); s.tube(V3(0, 0, -.28), V3(.02, 0, -1.25), .022, .004, X(0x1d2932), X(0x1d2932), 5); for (const x of [-1, 1]) s.tube(V3(x * .1, 0, .38), V3(x * .08, -.03, .55), .03, .02, X(0x24333f), X(0x24333f), 5); return s.done(); };
  const jelly = () => { const s = new Shape(); s.grid(22, 9, (u, v) => { const a = u * 6.2832, q = v * 1.75, r = .32 * S(q) * (1 + (v > .85 ? .05 * S(a * 11) : 0)); return [C(a) * r, .3 * C(q), S(a) * r, blend([1.1, .85, 1.1], [.55, .4, .9], v), 5, v]; }); for (let k = 0; k < 16; k++) { const a = k * .3927, L = .5 + .5 * rnd(), r = k % 4 ? .29 : .08, w = k % 4 ? .006 : .035; s.grid(1, 9, (u, v) => [C(a) * r * (1 - v * .3) - S(a) * (u - .5) * w * 2, -.04 - L * v, S(a) * r * (1 - v * .3) + C(a) * (u - .5) * w * 2, [.95, .7, .95], 1, v * .6]); } return s.done(); };
  // A diver lying face down, head forward: wetsuit, hood, mask, regulator, tank, jacket and fins
  function diver(p, k) {
    const s = new Shape(), suit = X(0x14181c), trim = X([0xe2492f, 0x1f8fe0, 0xf0b323, 0x2fae7a, 0xb04ad0][k % 5]), skin = X(p.skin || 0xe0ac85), sph = (r, a = 14, b = 10) => new THREE.SphereGeometry(r, a, b);
    s.geo(new THREE.CapsuleGeometry(.088, .16, 6, 16), M4(0, 0, .06, 1.12, 1, .82, Math.PI / 2), (l) => Math.abs(l.x) > .07 ? trim : suit); s.geo(sph(.085), M4(0, 0, -.1, 1.02, .82, 1.1), suit); s.geo(new THREE.CapsuleGeometry(.092, .1, 4, 14), M4(0, .012, .085, 1.12, 1, .86, Math.PI / 2), [.03, .035, .04]);
    s.tube(V3(0, .01, .19), V3(0, .03, .25), .036, .036, suit, suit, 9); s.geo(sph(.068, 18, 14), M4(0, .045, .305, .92, 1.04, 1.04), (l, w) => w.z > .335 && w.y < .075 ? skin : suit); s.geo(new THREE.BoxGeometry(.09, .042, .03), M4(0, .052, .366, 1, 1, 1, .12), X(0x101417)); s.geo(new THREE.BoxGeometry(.076, .03, .008), M4(0, .053, .3815, 1, 1, 1, .12), [.18, .42, .5]); s.geo(new THREE.CylinderGeometry(.02, .02, .022, 12), M4(0, .007, .383, 1, 1, 1, Math.PI / 2), X(0x23282c)); s.tube(V3(.018, .006, .375), V3(.085, .03, .28), .007, .007, suit, suit, 5); s.tube(V3(.085, .03, .28), V3(.04, .13, .17), .007, .007, suit, suit, 5);
    s.geo(new THREE.CapsuleGeometry(.043, .2, 6, 14), M4(0, .128, .035, 1, 1, 1, Math.PI / 2), X(0xe8c62a)); s.geo(new THREE.CylinderGeometry(.016, .016, .035, 8), M4(0, .128, .195, 1, 1, 1, Math.PI / 2), [.6, .62, .64]); for (const z of [-.02, .09]) s.geo(new THREE.TorusGeometry(.046, .006, 5, 14), M4(0, .128, z), X(0x15181b));
    for (const x of [-1, 1]) { s.geo(sph(.04), M4(x * .1, .005, .15), suit); s.tube(V3(x * .1, .005, .15), V3(x * .135, -.05, .02), .034, .028, suit, trim, 9); s.tube(V3(x * .135, -.05, .02), V3(x * .06, -.085, .13), .027, .021, suit, suit, 9); s.geo(sph(.024, 8, 6), M4(x * .055, -.087, .145), skin); // hands folded under the chest
      const L = (t) => x * t, at = (t) => V3(x * (.045 + .015 * t), -.005, -.12 - .4 * t); s.geo(sph(.052), M4(x * .045, -.004, -.12), suit, 6, L(0)); for (let i = 0; i < 5; i++) s.tube(at(i / 5), at((i + 1) / 5), mix(.052, .026, i / 5), mix(.052, .026, (i + 1) / 5), i === 1 ? trim : suit, suit, 9, 6, L(i / 5), L((i + 1) / 5)); s.grid(6, 6, (u, v) => { const w = .032 + .035 * v; return [x * .06 + (u - .5) * 2 * w, -.012 + .006 * S(u * 3.14 * 3), -.5 - .25 * v, S(u * 18.8) > .7 ? X(0x101417) : trim, 6, L(1 + .55 * v)]; }); }
    return s.done();
  }

  // ---------------------------------------------------------------- one material for all of it
  function material(opt = {}) {
    const m = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .72, side: THREE.DoubleSide, ...opt });
    m.onBeforeCompile = (s) => {
      s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\n attribute vec2 aMove; varying vec3 vObj; varying float vPat; uniform vec4 vyHor;')
        .replace('#include <begin_vertex>', `#include <begin_vertex>
          vObj = position; vPat = aMove.x < .5 ? aMove.y : 0.0; float T = vyHor.w, a = aMove.y;
          #ifdef USE_INSTANCING
            vec3 at = instanceMatrix[3].xyz; float id = float(gl_InstanceID) * 1.7;
          #else
            vec3 at = modelMatrix[3].xyz; float id = at.x * .01;
          #endif
          if (aMove.x > .5) {
            if (aMove.x < 1.5) { float w = at.x * .55 + at.z * .4 - position.y * 1.4; transformed.x += (sin(T * 1.15 + w) * .16 + sin(T * .47 + w * .4) * .13) * a; transformed.z += cos(T * .9 + w) * .12 * a; }
            else if (aMove.x < 2.5) { transformed.x += (sin(T * 8.0 + id - a * 4.2) * (.012 + a * a * .085)); }
            else if (aMove.x < 3.5) { transformed.y += sin(T * 1.7 + id - a * 1.3) * a * a * .34; }
            else if (aMove.x < 4.5) { float q = abs(a); transformed.y += sin(T * 1.9 + id - q * .9) * q * .32; transformed.z += cos(T * 1.9 + id) * q * .12; }
            else if (aMove.x < 5.5) { float q = .5 + .5 * sin(T * 2.1 + id); transformed.xz *= 1.0 - .22 * q * a * a; transformed.y += .05 * q * (1.0 - a); }
            else { float q = abs(a); transformed.y += sin(T * 4.6 + id + (a > 0.0 ? 0.0 : 3.1416) - q * 1.5) * .11 * q; }
          }`);
      s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\n varying vec3 vObj; varying float vPat; float vyRise;')
        .replace('#include <color_fragment>', `#include <color_fragment>
          vyRise = 0.0; { vec3 o = vObj; vec4 n = texture2D(vyNoise, o.xz * .55 + o.y * .31), k = texture2D(vyNoise, o.zy * 1.9 + o.x);
            if (vPat > .5 && vPat < 1.5) { vyRise = n.r * .10 + k.g * .05; diffuseColor.rgb *= .45 + .95 * k.r * (.5 + n.g); }
            else if (vPat > 1.5 && vPat < 2.5) { float w = sin((o.x + n.r * .55) * 34.0 + sin(o.z * 13.0 + n.g * 9.0) * 2.4 + o.y * 17.0); vyRise = w * .013; diffuseColor.rgb *= .52 + .4 * smoothstep(-.6, .8, w); }
            else if (vPat > 2.5 && vPat < 3.5) { float w = texture2D(vyNoise, o.xz * 6.0 + o.y * 4.7).b; vyRise = w * .02; diffuseColor.rgb *= .5 + w; } }`)
        .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
          if (vPat > .5 && vPat < 3.5) { vec3 dx = dFdx(-vViewPosition), dy = dFdy(-vViewPosition), r1 = cross(dy, normal), r2 = cross(normal, dx); float d = dot(dx, r1); normal = normalize(abs(d) * normal - sign(d) * (dFdx(vyRise) * r1 + dFdy(vyRise) * r2)); }`);
    };
    m.customProgramCacheKey = () => 'vyUnder'; return m;
  }

  // ---------------------------------------------------------------- the water itself, seen from below
  const WATER = `vec3 vyWater(vec3 d) { float u = smoothstep(-.7, .95, d.y); return mix(mix(vec3(.003, .040, .085), vec3(.050, .330, .430), u * u), mix(vec3(.010, .045, .038), vec3(.100, .290, .200), u * u), vyDeep.z) * vyDeep.w; }`;
  const FOG = `if (vyDeep.x > 0.5) {
      float D = vFogDepth * length(vec3((gl_FragCoord.xy / vyCam.zw * 2.0 - 1.0) * vyCam.xy, -1.0)); vec3 P = cameraPosition + vyDir * D; float low = max(0.0, -0.25 - P.y), T = vyHor.w; vec2 q = P.xz * 0.115 + P.y * 0.05;
      float r = 1.0 - abs(texture2D(vyNoise, q + vec2(T * 0.011, T * 0.007)).r + texture2D(vyNoise, q * 1.27 - vec2(T * 0.009, -T * 0.012)).g - 1.0) * 5.0; r = max(r, 0.0); r *= r * r;
      gl_FragColor.rgb = clamp(gl_FragColor.rgb, 0.0, 4.0) * (0.72 + 2.1 * r * exp(-low * 0.13) * exp(-D * 0.05)) * exp(-(D * vec3(0.075, 0.018, 0.012) + low * vec3(0.10, 0.022, 0.012)) * vyDeep.y);
      { vec2 e = gl_FragCoord.xy / vyCam.zw * 2.0 - 1.0; gl_FragColor.rgb *= 1.0 + (1.0 - vyDeep.w) * 9.0 * exp(-D * 0.13) * smoothstep(1.15, 0.1, length(e)); } // the diver's lamp at night
      gl_FragColor.rgb = mix(gl_FragColor.rgb, vyWater(vyDir), 1.0 - exp(-D * 0.052 * vyDeep.y - D * D * 0.0009)); }
    else`;
  function build(u, head, sky) { // called by graphics.js, with the light the whole city shares
    U = u; HEAD = head; SKY = sky; mat = material(); glassy = material({ transparent: true, opacity: .62, depthWrite: false, emissive: 0x5a3a70, emissiveIntensity: .35 }); root = new THREE.Group(); root.name = 'vyUnder'; root.visible = false; // joins the world at the first dive, so that starting the page does not wait for it
    
    const shader = (v, f, o = {}) => new THREE.ShaderMaterial({ uniforms: Object.assign({}, U), vertexShader: `${HEAD} varying vec3 vW; ${v}`, fragmentShader: `${HEAD} ${SKY} ${WATER} varying vec3 vW; ${f}`, side: THREE.DoubleSide, fog: false, toneMapped: false, ...o });
    dome = new THREE.Mesh(new THREE.SphereGeometry(62, 24, 16), shader('void main() { vW = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }', 'void main() { gl_FragColor = vec4(vyWater(normalize(vW)), 1.0); }'));
    sheet = new THREE.Mesh(new THREE.PlaneGeometry(130, 130), shader('void main() { vec4 w = modelMatrix * vec4(position, 1.0); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }', `void main() {
      vec3 d = vW - cameraPosition; float D = length(d); d /= D; float T = vyHor.w, far = 1.0 / (1.0 + D * .05); vec2 p = vW.xz;
      vec2 b = (texture2D(vyNrm, p * .05 + vec2(T * .013, T * .008)).xy + texture2D(vyNrm, p.yx * .13 - vec2(T * .021, -T * .015)).xy * .8 + texture2D(vyNrm, p * .41 + T * .03).xy * .45) * 2.0 - 2.25;
      vec3 n = normalize(vec3(b.x * .34 * far, -1.0, b.y * .34 * far)), R = refract(d, n, 1.333); float edge = dot(d, -n); vec3 c = vyWater(reflect(d, n)) * 1.15;
      if (dot(R, R) > .01) { float open = smoothstep(.0, .24, R.y); vec3 s = vySkyBase(normalize(vec3(R.x, max(R.y, .02), R.z))) * vec3(.62, .92, .95) + vyGlow.rgb * vySun.w * 1.6 * pow(max(dot(R, vySun.xyz), 0.0), 60.0); c = mix(c, s, open); }
      c = mix(c, vyWater(d), 1.0 - exp(-D * .035 * vyDeep.y - D * D * .0006)); gl_FragColor = vec4(c, 1.0); }`)); sheet.rotation.x = -Math.PI / 2;
    const G = new THREE.InstancedBufferGeometry(), q = new THREE.PlaneGeometry(1, 1), nR = some(26); G.setAttribute('position', q.attributes.position); G.setAttribute('uv', q.attributes.uv); G.setIndex(q.index); G.instanceCount = nR; G.setAttribute('aRay', new THREE.InstancedBufferAttribute(new Float32Array(nR * 4).map(() => Math.random()), 4));
    rays = new THREE.Mesh(G, shader(`attribute vec4 aRay; varying vec2 vU; varying float vA; void main() { vec2 c = (fract(aRay.xy - cameraPosition.xz / 44.0 + .5) - .5) * 44.0 + cameraPosition.xz; float T = vyHor.w, L = 9.0 + aRay.z * 5.0; vec3 dn = normalize(-vec3(vySun.x * .6, max(vySun.y, .45), vySun.z * .6)), top = vec3(c.x, -0.27, c.y), e = normalize(cross(dn, top - cameraPosition));
      vec3 w = top + dn * L * (.5 - position.y) + e * position.x * (.5 + aRay.w * 1.5) * (1.0 + (.5 - position.y) * .8); vW = w; vU = uv; vA = (.35 + .65 * sin(T * (.3 + aRay.w * .5) + aRay.z * 40.0)) * smoothstep(23.0, 13.0, distance(c, cameraPosition.xz)) * smoothstep(1.2, 4.5, distance(c, cameraPosition.xz)); gl_Position = projectionMatrix * viewMatrix * vec4(w, 1.0); }`,
      `varying vec2 vU; varying float vA; void main() { float a = sin(vU.x * 3.1416); a *= a * pow(vU.y, 1.3) * smoothstep(1.0, .72, vU.y) * max(vA, 0.0) * vySun.w * vyDeep.w; gl_FragColor = vec4(mix(vec3(.18, .62, .66), vec3(.42, .62, .34), vyDeep.z) * a * .17, 1.0); }`, { transparent: true, blending: THREE.AdditiveBlending, depthWrite: false }));
    const points = (n, size, frag, v) => { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(new Float32Array(n * 3).map(() => Math.random()), 3)); g.setAttribute('aSize', new THREE.Float32BufferAttribute(new Float32Array(n).map(() => Math.random()), 1)); const m = new THREE.Points(g, shader(`attribute float aSize; varying float vA; void main() { float T = vyHor.w; vec3 w; ${v} vW = w; vec4 e = viewMatrix * vec4(w, 1.0); gl_Position = projectionMatrix * e; gl_PointSize = ${size} * vyCam.w / max(.3, -e.z); }`, `varying float vA; void main() { vec2 p = gl_PointCoord * 2.0 - 1.0; float r = dot(p, p); if (r > 1.0) discard; ${frag} }`, { transparent: true, depthWrite: false })); return m; };
    dust = points(some(700), '(.004 + .009 * aSize)', 'gl_FragColor = vec4(vyWater(vec3(0., 1., 0.)) * 1.7, (1.0 - r) * vA * .5);', 'vec3 c = position * vec3(18., 9., 18.) + vec3(T * .05, -T * .04 + sin(T * .3 + position.x * 40.) * .1, T * .03); w = (fract((c - cameraPosition) / vec3(18., 9., 18.) + .5) - .5) * vec3(18., 9., 18.) + cameraPosition; vA = w.y > -.28 ? 0.0 : smoothstep(9., 5., distance(w, cameraPosition)) * smoothstep(.3, 1., distance(w, cameraPosition));');
    bubbles = points(260, '(aSize)', 'float rim = smoothstep(.45, .95, r), g = smoothstep(.10, .0, dot(p - vec2(-.35, -.4), p - vec2(-.35, -.4))); gl_FragColor = vec4(vyWater(vec3(0., 1., 0.)) * 1.5 + g * vyDeep.w * .8 + rim * vec3(.16, .26, .28) * vyDeep.w, .16 + rim * .5 + g * .6);', 'w = position; vA = 1.0;'); bubbles.geometry.attributes.position.array.fill(-999);
    for (const m of [dome, sheet, rays, dust, bubbles]) { m.frustumCulled = false; m.raycast = () => {}; root.add(m); } rays.renderOrder = 3; dust.renderOrder = 4; bubbles.renderOrder = 5;
  }

  // ---------------------------------------------------------------- the landscape and its animals, made the first time somebody dives there
  const TINT = { stag: [0xc98a5a, 0x8e6bc4, 0xe0b06a, 0x5f9ea8, 0xd96f7c, 0xb9a77a], brain: [0x9aa04e, 0xb58a4c, 0x6f9a72, 0xc4a86a], table: [0xa98a5c, 0x7f8f78, 0xb06f63, 0x6e7fae], fan: [0xc23b6b, 0xe08a2a, 0x7d3fb0, 0xd8b83a], tubes: [0x8f4fb8, 0xe0b52c, 0xd0633f, 0x4f86c0], anem: [0xb98f6a, 0x86a86a, 0xc48aa8, 0x9ab8a0], star: [0xd8472a, 0x2f66c0, 0xe08a3a], grass: [0x4f7a34, 0x6b8a3a, 0x3f6a3c], kelp: [0x7f7a2c, 0x94862f, 0x6a6a2a], rock: [0xffffff, 0xd8d2c4, 0xb8bcb4] };
  const shapes = {}, shape = (k) => shapes[k] = shapes[k] || (k === 'turtle' ? turtle() : k === 'ray' ? ray() : k === 'jelly' ? jelly() : FISH[k] ? fish(FISH[k]) : ((g) => g.done ? g.done() : g)(SHAPES[k]()));
  const _m = new THREE.Matrix4(), _p = new THREE.Vector3(), _q = new THREE.Quaternion(), _s = new THREE.Vector3(), _e = new THREE.Euler(0, 0, 0, 'YXZ'), _c = new THREE.Color(), _up = new THREE.Vector3(0, 1, 0);
  function rockTop(z, x, y0, zz) { // the top of the rocks at a place, so that nothing swims through them
    let y = y0; for (const r of z.rocks) { const dx = (x - r.x) / r.sx, dz = (zz - r.z) / r.sx, d = dx * dx + dz * dz; if (d < 1.2) y = Math.max(y, r.y + r.sy * Math.sqrt(Math.max(0, 1.2 - d)) * 1.05); } return y;
  }
  function land(id) {
    const z = PLACES[id]; if (z.g) return z; seed = 11 + z.x * z.x % 997 | 0; const g = z.g = new THREE.Group(), put = {}, R = z.r, k = z.kind; z.rocks = []; z.shoals = []; root.add(g);
    const add = (what, x, y, zz, s, o = {}) => (put[what] = put[what] || []).push([x, y, zz, s, o.sy || s, o.ry ?? rnd() * 6.28, o.n || null, _c.set((TINT[what] || [0xffffff])[Math.floor(rnd() * (TINT[what] || [1]).length)]).clone().multiplyScalar(.8 + rnd() * .4)]);
    const spot = (r0 = 0, r1 = 1) => { for (let t = 0; t < 30; t++) { const a = rnd() * 6.2832, d = R * mix(r0, r1, Math.sqrt(rnd())), x = z.x + C(a) * d, q = z.z + S(a) * d; if (lawnY(x, q) < -1.35) return [x, lawnY(x, q), q]; } return null; };
    const heads = some({ reef: 62, kelp: 30, lake: 22, ice: 26 }[k]);
    for (let i = 0; i < heads; i++) {
      const at = spot(0, i < heads * .6 ? .62 : 1); if (!at) continue; const big = (k === 'reef' ? .7 + rnd() * rnd() * 1.9 : .35 + rnd() * rnd() * 1.1), sy = Math.min(big * (.62 + rnd() * .5), (-.9 - at[1]) * .8), r = { x: at[0], y: at[1] + sy * .1, z: at[2], sx: big, sy, ry: rnd() * 6.28 }; z.rocks.push(r); add('rock', r.x, r.y, r.z, big, { sy, ry: r.ry });
      for (let j = 0; j < 2; j++) { const a = rnd() * 6.28, d = big * (1 + rnd() * .5), x = r.x + C(a) * d, q = r.z + S(a) * d, s = big * (.2 + rnd() * .3); add('rock', x, lawnY(x, q) + s * .1, q, s, { sy: s * .7 }); }
      const grow = k === 'reef' ? Math.round(4 + big * 5) : k === 'kelp' ? 2 : 0; for (let j = 0; j < (grow && some(grow)); j++) { // corals on the rock, standing out from it
        const a = rnd() * 6.28, e = .25 + rnd() * 1.25, d = [C(a) * C(e), S(e), S(a) * C(e)], f = ROCK(...d), cr = C(r.ry), sr = S(r.ry), lx = d[0] * f * big * .95, lz = d[2] * f * big * .95, x = r.x + lx * cr + lz * sr, y = r.y + d[1] * f * sy * .95, q = r.z - lx * sr + lz * cr; if (y > -.75) continue;
        const what = k === 'reef' ? ['stag', 'stag', 'stag', 'brain', 'brain', 'table', 'fan', 'tubes', 'anem', 'star'][Math.floor(rnd() * 10)] : ['anem', 'star', 'urchin', 'tubes'][Math.floor(rnd() * 4)], s = { stag: .6 + rnd() * .5, brain: .16 + rnd() * .28, table: .45 + rnd() * .5, fan: .65 + rnd() * .5, tubes: .55 + rnd() * .45, anem: .7 + rnd() * .5, star: .09, urchin: .09 }[what];
        add(what, x, y, q, s, { n: new THREE.Vector3((d[0] * cr + d[2] * sr) * .55, 1, (-d[0] * sr + d[2] * cr) * .55).normalize() }); if (what === 'anem') (z.anem = z.anem || []).push([x, y + .3, q]);
      }
    }
    const strew = (what, n, s0, s1, r0, r1, o = () => ({})) => { for (let i = 0; i < some(n); i++) { const at = spot(r0, r1); if (at) add(what, at[0], at[1] - .02, at[2], mix(s0, s1, rnd()), o(at)); } };
    if (k === 'reef') { strew('stag', 58, .5, 1.3, 0, 1); strew('brain', 46, .2, .6, 0, 1); strew('table', 18, .8, 1.4, 0, .9); strew('fan', 20, .7, 1.2, 0, 1); strew('anem', 22, .8, 1.3, 0, 1); strew('grass', 130, .35, .7, .3, 1); strew('star', 16, .1, .16, 0, 1); strew('urchin', 14, .1, .15, 0, 1); strew('tubes', 12, .7, 1.1, 0, 1); }
    if (k === 'kelp') { strew('kelp', 290, 1, 1, 0, 1, (at) => ({ sy: (-.35 - at[1]) * (.82 + rnd() * .2) })); for (const q of put.kelp || []) q[3] = 2.6 + rnd(); strew('grass', 60, .4, .8, 0, 1); strew('urchin', 30, .1, .17, 0, 1); strew('star', 18, .1, .18, 0, 1); }
    if (k === 'lake') { strew('grass', 170, .5, 1.25, 0, 1); strew('log', 5, .7, 1.1, 0, .7); for (let i = 0; i < some(26); i++) { const a = rnd() * 6.28, d = R * (.62 + rnd() * .4), x = z.x + C(a) * d, q = z.z + S(a) * d; if (lawnY(x, q) < -.8) add('lily', x, TOP + .012, q, 1 + rnd() * .5); } }
    if (k === 'ice') { strew('grass', 60, .3, .6, 0, 1); strew('log', 3, .7, 1, 0, .6); for (let i = 0; i < some(16); i++) { const a = rnd() * 6.28, d = R * (.35 + rnd() * .75), x = z.x + C(a) * d, q = z.z + S(a) * d; if (lawnY(x, q) < -1) add('ice', x, TOP + .02, q, .5 + rnd() * 1.3); } }
    z.floats = [];
    for (const what in put) { const l = put[what], m = new THREE.InstancedMesh(shape(what), mat, l.length); l.forEach(([x, y, q, s, sy, ry, n, col], i) => { _q.setFromAxisAngle(_up, ry); if (n) _q.premultiply(new THREE.Quaternion().setFromUnitVectors(_up, n)); m.setMatrixAt(i, _m.compose(_p.set(x, y, q), _q, _s.set(s, sy, s))); m.setColorAt(i, col); }); m.receiveShadow = true; m.castShadow = !PHONE && /rock|table|log|lily|ice/.test(what); m.computeBoundingSphere(); m.raycast = () => {}; if (what === 'lily' || what === 'ice') { localWorldGroup.add(m); z.floats.push(m); } else g.add(m); }
    // who lives here
    const here = { reef: ['clown', 'blue', 'yellow', 'butterfly', 'angel', 'parrot', 'grouper', 'silver', 'barracuda'], kelp: ['silver', 'yellow', 'perch', 'grouper', 'barracuda'], lake: ['rohu', 'koi', 'perch', 'catfish', 'tilapia'], ice: ['char', 'trout', 'silver'] }[k];
    const swim = (what, n, len, f) => { const m = new THREE.InstancedMesh(shape(what), what === 'jelly' ? glassy : mat, n); m.frustumCulled = false; m.castShadow = !PHONE && what !== 'jelly' && what !== 'silver'; m.raycast = () => {}; g.add(m); z.shoals.push({ m, what, n, len, f, list: Array.from({ length: n }, (_, i) => ({ a: rnd() * 6.28, b: rnd() * 6.28, r: rnd(), s: .8 + rnd() * .4, ox: (rnd() - .5), oy: (rnd() - .5), oz: (rnd() - .5), h: rnd() * 6.28, x: null })) }); };
    for (const w of here) { const f = FISH[w]; swim(w, Math.max(f.home || f.school ? 5 : 2, some(f.n * (k === 'kelp' && w === 'perch' ? .6 : 1))), f.len, f); }
    if (k === 'reef' || k === 'kelp') { swim('turtle', 2, .85, { big: 1 }); swim('jelly', some(9), .5, { drift: 1 }); if (k === 'reef') swim('ray', 2, 1.15, { big: 1 }); } return z;
  }
  function shoal(z, sh, t, dt, me) {
    const { f, list, len, n } = sh, R = z.r * .62, cx = z.cx, cz = z.cz;
    for (let i = 0; i < n; i++) {
      const q = list[i]; let x, y, w, bed, pitch = 0;
      if (f.home) { const A = z.anem && z.anem[(i * 7) % z.anem.length] || [z.x, lawnY(z.x, z.z) + .8, z.z], a = t * (.5 + q.r * .5) + q.a; x = A[0] + S(a) * .28 + S(t * .9 + q.b) * .12; w = A[2] + C(a * 1.1 + q.b) * .28; y = A[1] + .06 + .09 * S(t * 1.3 + q.b); }
      else { const lone = !f.school, u = (lone ? q.a : f.a0 = f.a0 || rnd() * 6) + t * (f.big ? .035 : f.school === 2 ? .06 : .045) * (lone ? .7 + q.r * .6 : 1), rad = R * (.18 + .55 * (.5 + .5 * S(u * 1.7 + (lone ? q.b : 1)))), wide = (f.school === 2 ? 2.6 : 1.7) * (1 + .3 * S(t * .23)); x = cx + S(u) * rad; w = cz + C(u * 1.31 + (lone ? q.b : 2)) * rad; y = 0; if (!lone) { x += (q.ox * wide + S(t * .6 + q.a) * .12) * 1.3; w += (q.oz * wide + C(t * .5 + q.b) * .12) * 1.3; y = q.oy * wide * .6; } else y = S(t * .12 + q.b) * .5; }
      if (f.drift) { x = cx + S(q.a + t * .01) * R * (.3 + q.r * .7); w = cz + C(q.b + t * .012) * R * (.3 + q.r * .7); }
      if (q.x === null) { q.x = x; q.z = w; q.y = y; q.vy = 0; }
      const mx = q.x - me.x, mz = q.z - me.z, md = Math.hypot(mx, mz, q.y - me.y), shy = md < 1.7 && !f.drift ? (1.7 - md) * 1.6 : 0; if (shy) { x += mx / (md || 1) * shy; w += mz / (md || 1) * shy; } // they keep their distance
      if (!f.home) { if (q.n === undefined || (i + sh.k | 0) % 7 === 0) { bed = lawnY(q.x, q.z); q.n = rockTop(z, q.x, bed, q.z); } const lo = q.n + (f.big ? .55 : .22) + len * .2, hi = -.5 - len * .25, base = f.high ? .8 : f.low ? .04 : f.drift ? .35 + q.r * .6 : f.school ? .42 : .15 + q.r * .5; y = clamp(mix(lo, hi, base) + y, lo, Math.max(lo, hi)); }
      const e = Math.min(1, dt * (f.home ? 3 : 1.6)), px = q.x, py = q.y, pz = q.z; let dx = (x - q.x) * e, dy = (y - q.y) * Math.min(1, dt * .9), dz = (w - q.z) * e; const v = Math.hypot(dx, dz), most = dt * (f.school === 2 ? 1.7 : 1.2) * (shy ? 2.2 : 1); if (v > most) { dx *= most / v; dz *= most / v; } q.x += dx; q.y += dy; q.z += dz;
      if (!f.drift && v > dt * .02) { const h = Math.atan2(q.x - px, q.z - pz); q.h += Math.atan2(S(h - q.h), C(h - q.h)) * Math.min(1, dt * 3.4); pitch = clamp(Math.atan2(q.y - py, Math.hypot(q.x - px, q.z - pz)), -.5, .5); }
      _q.setFromEuler(_e.set(f.drift ? .12 * S(t * .4 + q.a) : -pitch, q.h, f.drift ? .12 * C(t * .5 + q.b) : 0)); const s = len * q.s; sh.m.setMatrixAt(i, _m.compose(_p.set(q.x, q.y + (f.drift ? .1 * S(t * 2.1 + i * 1.7) : 0), q.z), _q, _s.set(s, s, s)));
    }
    sh.k = ((sh.k || 0) + 1) % 7; sh.m.instanceMatrix.needsUpdate = true;
  }
  let nb = 0; const air = []; // bubbles that are on their way up
  function puff(x, y, z, n = 5) { for (let i = 0; i < n; i++) air[nb++ % 260] = { x: x + (Math.random() - .5) * .05, y: y + i * .04, z: z + (Math.random() - .5) * .05, s: .006 + Math.random() * .02, p: Math.random() * 6 }; }
  function rise(dt, t) { const P = bubbles.geometry.attributes.position, A = bubbles.geometry.attributes.aSize; for (let i = 0; i < 260; i++) { const b = air[i]; if (!b) continue; if (b.y > TOP - .03) { air[i] = null; P.setXYZ(i, 0, -999, 0); continue; } b.y += dt * (.5 + b.s * 16); b.s += dt * .0012; P.setXYZ(i, b.x + S(t * 5 + b.p) * .02, b.y, b.z + C(t * 4.3 + b.p) * .02); A.setX(i, b.s); } P.needsUpdate = A.needsUpdate = true; }

  // ---------------------------------------------------------------- boats
  let fleet = null, wood = null; const oars = [];
  function hull(sail) {
    const s = new Shape(), L = sail ? 1.55 : 1.35, W = .42, brown = X(sail ? 0xe9e4d6 : 0x8a5a30), dark = X(sail ? 0x1f5d8c : 0x5c3a1e), inside = X(0xa9763f), line = (v) => [W * Math.pow(S(clamp(v * .86 + .1, 0, 1) * Math.PI), .55) * Math.pow(clamp((1 - v) * 5, 0, 1), .6) + .004, .39 + .15 * Math.pow(Math.abs(v * 2 - 1), 2.4)]; // half width and height of the side
    for (const inn of [0, 1]) s.grid(18, 22, (u, v) => { const a = (u - .5) * Math.PI, [w, h] = line(v), k = inn ? .92 : 1, x = S(a) * w * k * (v < .02 ? .75 : 1), y = -.22 + (1 - Math.pow(Math.max(0, C(a)), .6)) * h + (inn ? .035 : 0); const plank = Math.abs(S(u * 25)) < .12; return [x, y, (v - .47) * 2 * L * (v > .5 ? 1.03 : 1), inn ? plank ? X(0x7d5228) : inside : y < -.03 && sail ? dark : plank ? dark : brown, 0, 0]; });
    for (const x of [-1, 1]) for (let i = 0; i < 20; i++) { const a = i / 20, b = (i + 1) / 20, [w0, h0] = line(a), [w1, h1] = line(b); s.tube(V3(x * w0, h0 - .22, (a - .47) * 2 * L * (a > .5 ? 1.03 : 1)), V3(x * w1, h1 - .22, (b - .47) * 2 * L * (b > .5 ? 1.03 : 1)), .022, .022, dark, dark, 6); }
    for (const z of sail ? [-.75, .15] : [-.8, -.05, .62]) s.geo(new THREE.BoxGeometry(1, .035, .2), M4(0, .1, z, W * 1.7, 1, 1), X(0x9b6a38)); s.grid(8, 16, (u, v) => [(u - .5) * 1.8 * line(v)[0], -.005, (v - .47) * 2 * L * .97, Math.abs(S(u * 25)) < .2 ? X(0x5f4224) : X(0x8a6236), 0, 0]); s.grid(6, 1, (u, v) => { const w = line(0)[0]; return [(u - .5) * 2 * w, v ? line(0)[1] - .22 : -.2, -.47 * 2 * L, dark, 0, 0]; });
    if (sail) { s.tube(V3(0, -.1, .42), V3(0, 2.9, .42), .032, .018, X(0xc9a36a), X(0xc9a36a), 8); s.tube(V3(0, .52, .42), V3(.12, .5, -1.05), .02, .016, X(0xc9a36a), X(0xc9a36a), 6); s.grid(10, 12, (u, v) => { const l = (1 - v) * 1.4 * (1 + .12 * S(v * 3.1)); return [.02 + .26 * S(u * 2.7) * S(v * 2.6 + .3) + .1 * u * (1 - v), .56 + v * 2.25, .4 - l * u, S(v * 30) > .97 ? [.62, .6, .56] : v > .62 && v < .74 ? X(0xd9482b) : [.93, .92, .87], 0, 0]; }); s.grid(6, 8, (u, v) => [.14 * S(u * 3) * S(v * 2.8), .3 + v * 2.1, 1.38 - v * .9 - u * (1 - v) * .8, [.93, .92, .87], 0, 0]); s.geo(new THREE.BoxGeometry(.02, .4, .16), M4(0, -.06, -1.42), dark); }
    return s.done();
  }
  const oarGeo = () => { const s = new Shape(); s.tube(V3(-.28, 0, 0), V3(.75, 0, 0), .014, .014, X(0xb98a52), X(0xb98a52), 6); s.geo(new THREE.BoxGeometry(.32, .012, .1), M4(.88, 0, 0), X(0xc4934f)); return s.done(); };
  const shoreOf = (id) => { const z = PLACES[id]; if (z.shore) return z.shore; if (z.kind === 'reef' || z.kind === 'kelp') return z.shore = { x: -286.4, z: z.z, a: Math.PI / 2 * 3 }; let best = null; const tx = z.x > 200 ? 480 : 0, tz = -6, a0 = Math.atan2(tx - z.x, tz - z.z); for (let d = 4; d < 60; d += .5) { const x = z.x + S(a0) * d, q = z.z + C(a0) * d; if (lawnY(x, q) > -.12) { best = { x, z: q, a: a0 + Math.PI }; break; } } return z.shore = best || { x: z.x + z.r, z: z.z, a: 0 }; }; // a: the way out onto the water
  function harbour() {
    if (fleet || !U) return; fleet = []; wood = material(); const row = hull(0), sail = hull(1), oar = oarGeo();
    for (const id in PLACES) {
      const P = PLACES[id], sh = shoreOf(id), sea = P.kind === 'reef' || P.kind === 'kelp', fx = S(sh.a), fz = C(sh.a), sx = C(sh.a), sz = -S(sh.a);
      const kinds = id === 'reef' ? ['sail', 'sail', 'sail', 'row'] : id === 'kelp' ? ['row'] : ['row', 'row'];
      kinds.forEach((kind, i) => { const side = sea ? (i - 1.5) * 9 + (i > 1 ? 5 : -5) : i ? 1.1 : -1.1, out = sea ? 4.2 : 3, b = { id, kind, hx: sh.x + fx * out + sx * side, hz: sh.z + fz * out + sz * side, ha: sh.a, riders: [], out: false, way: [], v: 0, seats: kind === 'sail' ? [[0, -.75], [0, .15], [.12, .32]].slice(0, 3) : [[0, -.05], [0, -.8], [0, .62]], i }; Object.assign(b, { x: b.hx, z: b.hz, h: b.ha });
        const g = b.g = new THREE.Group(), m = new THREE.Mesh(kind === 'sail' ? sail : row, wood); m.castShadow = !PHONE; g.add(m); if (kind === 'row') b.oars = [-1, 1].map((x) => { const p = new THREE.Group(), q = new THREE.Mesh(oar, wood); if (x < 0) q.rotation.y = Math.PI; p.position.set(x * .4, .2, -.12); p.add(q); g.add(p); return p; }); g.traverse((o) => { o.raycast = () => {}; }); g.rotation.order = 'YXZ'; localWorldGroup.add(g); fleet.push(b); });
      if (!sea) { // a wooden jetty on every lake
        const s = new Shape(), a = X(0x8f6f48), d = X(0x6b5032); for (let k = 0; k < 13; k++) s.geo(new THREE.BoxGeometry(1, .05, .3), M4(0, .16 + .004 * S(k * 5), -.6 + k * .33), k % 3 ? a : d); for (const x of [-.45, .45]) for (const q of [.4, 1.9, 3.3]) s.tube(V3(x, -1.8, q), V3(x, .45, q), .05, .045, d, a, 8); const m = new THREE.Mesh(s.done(), wood); m.position.set(sh.x, 0, sh.z); m.rotation.y = sh.a; m.castShadow = true; m.raycast = () => {}; localWorldGroup.add(m);
      }
    }
  }
  const deep = (x, z, d) => lawnY(x, z) < TOP - d;
  function sendOff(b, secs) { // the way round: out, about, and home
    const P = PLACES[b.id], sea = b.kind === 'sail' || P.kind === 'reef' || P.kind === 'kelp', t0 = Math.random() * 6; b.out = true; b.until = performance.now() + secs * 1000; const cx = sea ? -326 : P.x, cz = sea ? b.hz : P.z, R = sea ? 13 : P.r * .62; b.round = (k) => { const a = b.ha + Math.PI + .5 + k * .52 + (b.i % 2 ? .3 : 0); return [cx + S(a) * R * (sea ? 1.35 : 1), cz + C(a) * R]; }; b.k = 0; b.way = [b.round(0)];
  }
  function swell(x, z, t) { // the waves of sea.js, so that the boats ride on them
    if (x > -284) return 0; const st = (a, b, v) => { const k = clamp((v - a) / (b - a), 0, 1); return k * k * (3 - 2 * k); }, shift = S(z * .045) * 1.6 + S(z * .017 + 1.3) * 2.4 + S(z * .13) * .35, P = (x - shift) / 9 - t / 4.6, n = Math.floor(P), a = (P - n) * 9, b = 9 - a, s = st(-308, -295, x), vary = (n) => { n = ((n % 97) + 97) % 97; return .66 + .24 * S(z * .11 + n * 2.4) + .1 * S(z * .31 - n * 1.7); }, wa = mix(2.3, .62, s), wb = mix(2.7, 1.7, s);
    return Math.max(Math.exp(-a * a / (wa * wa)) * vary(n), Math.exp(-b * b / (wb * wb)) * vary(n + 1)) * mix(.13, .46, st(-320, -296, x)) * (1 - .88 * st(-295, -288.5, x)) * (1 - .6 * st(-360, -420, x));
  }
  function sailOn(b, dt, t) {
    const far = Math.hypot(b.x - walkX, b.z - walkZ) > 170; let want = 0;
    if (b.out && !(b.mine && mode && mode.steer > t)) {
      const back = performance.now() > b.until, [tx, tz] = back ? [b.hx, b.hz] : b.way[0], dx = tx - b.x, dz = tz - b.z, d = Math.hypot(dx, dz);
      if (d < (back ? .5 : 2.5)) { if (back) { b.out = false; b.v = 0; } else b.way = [b.round(++b.k)]; } else { const h = Math.atan2(dx, dz), e = Math.atan2(S(h - b.h), C(h - b.h)); b.h += clamp(e, -dt * .7, dt * .7); want = (back ? Math.min(b.kind === 'sail' ? 2.6 : 1.7, .4 + d * .5) : b.kind === 'sail' ? 2.6 : 1.4) * Math.max(.25, C(e)); }
    } else if (!b.out) { const e = Math.atan2(S(b.ha - b.h), C(b.ha - b.h)); b.h += clamp(e, -dt * .5, dt * .5); b.x += (b.hx - b.x) * Math.min(1, dt); b.z += (b.hz - b.z) * Math.min(1, dt); }
    else want = mode.push * (b.kind === 'sail' ? 4 : 2.2);
    b.v += (want - b.v) * Math.min(1, dt * 1.2); const nx = b.x + S(b.h) * b.v * dt, nz = b.z + C(b.h) * b.v * dt; if (b.v && (deep(nx, nz, .12) || !deep(b.x, b.z, .12))) { b.x = nx; b.z = nz; } else if (b.v) b.v *= -.2;
    const w0 = swell(b.x, b.z, t), w1 = swell(b.x + S(b.h) * .9, b.z + C(b.h) * .9, t), w2 = swell(b.x - S(b.h) * .9, b.z - C(b.h) * .9, t); b.y = TOP + .11 + (w0 + w1 + w2) / 3 + .02 * S(t * 1.1 + b.i * 2 + b.x * .2); b.tip = clamp((w2 - w1) * .5, -.2, .2); if (far) { b.g.visible = false; return; } b.g.visible = true; b.g.position.set(b.x, b.y, b.z); b.g.rotation.set(b.tip + .02 * S(t * .9 + b.i), b.h, .035 * S(t * 1.25 + b.i * 3) + (b.kind === 'sail' && b.out ? .07 : 0));
    if (b.oars) { const p = t * 2.6, k = Math.min(1, Math.abs(b.v)); b.oars.forEach((o, i) => { const x = i ? 1 : -1; o.rotation.set(0, x * (-.1 + .5 * S(p) * k), x * (-.26 + (.2 * C(p)) * k)); }); }
  }
  const say = (o, t) => { o.currentActivity = t; };
  function* walk(o, x, z, v = .055, near = 0, most = 1500) { for (let n = 0; n < most; n++) { const dx = x - o.x, dz = z - o.z, d = Math.hypot(dx, dz); if (d < Math.max(near, v * 1.5)) return; o.x += dx / d * v; o.z += dz / d * v; o.worldMesh.rotation.y = Math.atan2(dx, dz); yield; } }
  function seated(o, b, i) { const [sx, sz] = b.seats[i], c = C(b.h), s = S(b.h); o.x = b.x + sx * c + sz * s; o.z = b.z - sx * s + sz * c; const rows = b.kind === 'row' && i === 0; o.worldMesh.rotation.y = b.h + (rows ? Math.PI : i === 2 && b.kind === 'row' ? Math.PI : 0); o.busy = { do: rows && b.v > .1 ? 'row' : 'sit', seat: b.y + .125, floor: b.y }; }
  // One citizen's boat trip together with the others of the party. Returns false when no boat is free.
  function* aboard(o, party, id, late, kind) {
    harbour(); if (!fleet) return false; let b = party.boat; if (!b || b.full) { b = fleet.find((q) => q.id === id && !q.out && !q.mine && !q.riders.some(Boolean) && (!kind || q.kind === kind)); if (!b) return false; party.boat = b; b.full = false; b.start = b.in = 0; }
    const i = [0, 1, 2].find((k) => !b.riders[k]); if (i === undefined || b.out) return false; b.riders[i] = o;
    try {
      const d = 1.0; say(o, 'Getting into the boat'); yield* walk(o, b.x - S(b.ha) * 1.9 + C(b.ha) * (i - 1) * .4, b.z - C(b.ha) * 1.9 - S(b.ha) * (i - 1) * .4, .055, .5); yield* walk(o, b.x - S(b.ha) * d, b.z - C(b.ha) * d, .035, .45, 160); b.in = (b.in || 0) + 1; b.start = b.start || performance.now();
      while (!b.out) { seated(o, b, i); if (i === 0 && performance.now() - b.start > (b.in >= b.riders.filter(Boolean).length ? 4000 : 14000)) { b.full = true; sendOff(b, 55 + Math.random() * 30); } yield; }
      say(o, b.kind === 'sail' ? i ? 'Sailing on the sea with friends' : 'Steering a sailing boat' : i ? `Boat ride on the ${PLACES[id].name.toLowerCase()}` : `Rowing on the ${PLACES[id].name.toLowerCase()}`); while (b.out) { if (late() && b.until > performance.now()) b.until = performance.now(); seated(o, b, i); yield; }
    } finally { b.riders[i] = null; if (party.boat === b && !b.riders.some(Boolean)) party.boat = null; }
    say(o, 'Back from the boat ride'); yield* walk(o, b.hx - S(b.ha) * 4.2 + (i - 1) * .5, b.hz - C(b.ha) * 4.2); return true;
  }
  // One citizen's scuba dive
  const divers = new Map();
  function* scuba(o, id, late, secs) {
    if (!U || o.ageGroup !== 'adult') return false; harbour(); const P = PLACES[id], z = P, sh = shoreOf(id), k = divers.size; let D = null;
    try {
      say(o, 'Putting on the diving gear'); yield* walk(o, sh.x - S(sh.a) * .3 + (Math.random() - .5) * 2, sh.z - C(sh.a) * .3 + (Math.random() - .5) * 2); for (let n = 0; n < 90; n++) { o.busy = { do: 'lift' }; yield; }
      let n = 0; while (n++ < 400 && !deep(o.x, o.z, .75)) { const v = .04; o.x += S(sh.a) * v; o.z += C(sh.a) * v; o.worldMesh.rotation.y = sh.a; yield; } // wades in
      D = o._diver = o._diver || (() => { const g = new THREE.Mesh(diver({ skin: skinOf(o) }, k), mat); g.castShadow = !PHONE; g.rotation.order = 'YXZ'; g.scale.setScalar(1.15); g.raycast = () => {}; return g; })(); localWorldGroup.add(D); Object.assign(D.userData, { x: o.x, y: -.6, z: o.z, h: sh.a, p: 0, o, next: 0 }); divers.set(o, D); say(o, `Scuba diving ${P.kind === 'reef' ? 'at the coral reef' : 'in the ' + P.name.toLowerCase()}`);
      const q = D.userData, end = performance.now() + secs * 1000; let to = null, last = performance.now(); const home = [o.x, -.55, o.z];
      for (;;) { const now = performance.now(), dt = Math.min(.1, (now - last) / 1000), back = now > end || late(); last = now; o.worldMesh.visible = false;
        if (back) to = home; else if (!to || Math.hypot(to[0] - q.x, to[2] - q.z) < 1.2) { const beside = mode && mode.kind === 'dive' && mode.id === id, a = Math.random() * 6.28, R = beside ? 2.5 + Math.random() * 3 : P.r * .7 * Math.sqrt(Math.random()), x = (beside ? walkX : P.x) + S(a) * R, w = (beside ? walkZ : P.z) + C(a) * R; if (deep(x, w, 1.2)) to = [x, 0, w]; else { yield; continue; } }
        const dx = to[0] - q.x, dz = to[2] - q.z, d = Math.hypot(dx, dz); if (back && d < .7) break; const v = (back || d > 14 ? 1.5 : .62) * dt, h = Math.atan2(dx, dz); q.h += clamp(Math.atan2(S(h - q.h), C(h - q.h)), -dt * 1.2, dt * 1.2); q.x += S(q.h) * v; q.z += C(q.h) * v;
        const bed = lawnY(q.x + S(q.h) * .5, q.z + C(q.h) * .5), low = z.rocks ? rockTop(z, q.x + S(q.h) * .5, bed, q.z + C(q.h) * .5) : bed, y = back && d < 9 ? home[1] : clamp(low + .75 + .3 * S(now / 5200 + k), low + .4, -.55), dy = clamp((y - q.y) * dt * .8, -dt * .45, dt * .45); q.y += dy; q.p += (clamp(-dy / (v || 1), -.55, .55) - q.p) * Math.min(1, dt * 2); o.x = q.x; o.z = q.z; o.tripY = q.y; yield; }
    } finally { if (D) { localWorldGroup.remove(D); divers.delete(o); } o.tripY = null; o.worldMesh.visible = true; }
    say(o, 'Coming out of the water'); yield* walk(o, sh.x - S(sh.a) * 1.5, sh.z - C(sh.a) * 1.5, .04); return true;
  }
  const skinOf = (o) => { let c = null; o.worldMesh.traverse((m) => { if (c === null && m.material && m.material.color && m.material.emissiveIntensity === .14) c = m.material.color.getHex(); }); return c || (o.profile && o.profile.skin) || 0xd29a70; };

  // ---------------------------------------------------------------- outings of the citizens to the lakes: by car, then a boat ride and a dive
  const LAKES = ['lagoon', 'blue', 'ice', 'oasis'];
  function* outing(o, t) {
    const { party, id, now } = t, i = party.who.indexOf(o), P = PLACES[id], sh = shoreOf(id), was = [o.x, o.z], late = () => t.leave, there = () => { o.x = sh.x - S(sh.a) * (1.5 + i * .5); o.z = sh.z - C(sh.a) * (1.5 + i * .5) + i * .4; };
    const drive = function* (text, secs) { say(o, text); o.worldMesh.visible = false; const e = performance.now() + secs * 1000; while (performance.now() < e) { o.worldMesh.visible = false; yield; } o.worldMesh.visible = true; };
    try { if (!now) { const way = window.VyomaTrips.route(o.x, o.z, 0, 30); say(o, `Setting out for the ${P.name.toLowerCase()}`); if (way) for (const [x, z] of way) yield* walk(o, x, z); was[0] = o.x; was[1] = o.z; yield* drive(`Driving to the ${P.name.toLowerCase()}`, 14); } there(); t.there = t.been = true;
      if (t.doing !== 'dive') yield* aboard(o, party, id, late, 'row'); if (!late() && t.doing !== 'boat') yield* scuba(o, id, late, 70); say(o, `Resting by the ${P.name.toLowerCase()}`); const e = performance.now() + 15000; while (!late() && performance.now() < e) { o.sitting = true; yield; } o.sitting = false; yield* drive('Driving home', 14); } finally { o.sitting = false; o.worldMesh.visible = true; o.tripY = null; o.x = was[0]; o.z = was[1]; }
  }
  const ready = (o) => window.VyomaTrips.free(o) && o.personName && o.ageGroup === 'adult' && !window.VyomaMayuri.owns(o) && !(window.VyomaFamily && window.VyomaFamily.isOne(o.personName)) && Math.hypot(o.x, o.z + 6) < 108;
  function toLake(who, id, doing, now) { const party = { who, boat: null }; who.forEach((o) => window.VyomaTrips.begin(o, { kind: 'lake', party, id, doing, now, why: '', stay: 0 }, outing)); }
  let nextTrip = performance.now() + 60000;
  function leisure() { // in the afternoon, and all day on Sundays, some go to a lake
    if (performance.now() < nextTrip) return; nextTrip = performance.now() + 150000 + Math.random() * 120000; const h = new Date().getHours(), T = window.VyomaTrips; if (window._isGlobalRaining || h >= 16 || h < (window.VyomaHoliday() ? 8 : 12) || T.count('lake') > 2) return;
    const l = organisms.filter((o) => ready(o) && !o.mindTrip && !/doctor|nurse/i.test(o.task || '')).sort(() => Math.random() - .5).slice(0, 2); if (l.length === 2) toLake(l, any(LAKES), 'both');
  }
  function company(id, doing) { // whoever is free comes along with the visitor
    const h = new Date().getHours() + new Date().getMinutes() / 60; if (h < 6 || h >= 16.4 && doing === 'dive' && (id === 'reef' || id === 'kelp') || h >= 22) return []; const l = organisms.filter(ready).sort(() => Math.random() - .5).slice(0, doing === 'dive' ? 3 : 2); if (!l.length) return l;
    if (doing === 'dive') { const P = PLACES[id]; l.forEach((o, i) => { const was = [o.x, o.z]; window.VyomaTrips.begin(o, { kind: 'lake', why: '', stay: 0 }, function* (p, t) { const m = mode; try { yield* quick(p, id, () => t.leave || mode !== m, i); } finally { p.x = was[0]; p.z = was[1]; p.tripY = null; p.worldMesh.visible = true; } }); }); }
    return l;
  }
  function* quick(o, id, late, i) { // already in the water next to the visitor
    const a = walkYaw + (i - 1) * .55, d = 3.2 + i * .7, x = walkX - S(a) * d, z = walkZ - C(a) * d; let D = null; if (!deep(x, z, 1)) return; const save = [o.x, o.z];
    try { o.x = x; o.z = z; D = o._diver = o._diver || (() => { const g = new THREE.Mesh(diver({ skin: skinOf(o) }, i), mat); g.castShadow = !PHONE; g.rotation.order = 'YXZ'; g.scale.setScalar(1.15); g.raycast = () => {}; return g; })(); localWorldGroup.add(D); const q = Object.assign(D.userData, { x, y: mode.y - .1 + i * .15, z, h: walkYaw + Math.PI + (i - 1) * .9, p: 0, o, next: 0 }); divers.set(o, D); say(o, `Scuba diving with the Creator`); let to = null, last = performance.now(); const P = PLACES[id];
      while (!late()) { const now = performance.now(), dt = Math.min(.1, (now - last) / 1000); last = now; o.worldMesh.visible = false; if (!to || Math.hypot(to[0] - q.x, to[1] - q.z) < 1 || now > q.turn) { q.turn = now + 9000; const b = walkYaw + (Math.random() - .5) * 1.7, r = 2.6 + Math.random() * 3.4, tx = walkX - S(b) * r, tz = walkZ - C(b) * r; to = deep(tx, tz, 1.1) ? [tx, tz] : [P.x, P.z]; }
        const dx = to[0] - q.x, dz = to[1] - q.z, dd = Math.hypot(dx, dz), h = Math.atan2(dx, dz), v = (dd > 7 ? 1.6 : .5) * dt; q.h += clamp(Math.atan2(S(h - q.h), C(h - q.h)), -dt * .9, dt * .9); q.x += S(q.h) * v; q.z += C(q.h) * v; const bed = lawnY(q.x, q.z), low = rockTop(P, q.x + S(q.h) * .5, bed, q.z + C(q.h) * .5), y = clamp(mode ? mode.y + .35 * S(now / 3100 + i * 2) : -1, low + .4, -.55), dy = clamp((y - q.y) * dt, -dt * .5, dt * .5); q.y += dy; q.p += (clamp(-dy / (v || 1), -.5, .5) - q.p) * Math.min(1, dt * 2); o.x = q.x; o.z = q.z; o.tripY = q.y; yield; }
    } finally { if (D) { localWorldGroup.remove(D); divers.delete(o); } [o.x, o.z] = save; }
  }

  // ---------------------------------------------------------------- the visitor: diving, or in a boat
  let open = false; // the Sea button on the screen
  let mode = null, bar = null, last = null, far0 = 0, shown = '';
  const talk = (t) => { if (typeof appendAgentChat === 'function') appendAgentChat(t); };
  function go(kind, id) {
    const P = PLACES[id], from = mode && mode.b && kind === 'dive' ? [walkX, walkZ] : null; if (!P || !U) return; if (mode) stop(true); if (window.VyomaMayuri.riding && window.VyomaMayuri.riding()) window.VyomaMayuri.off(); if (viewMode !== 'surface') setViewMode('surface'); walkRoofY = null; currentRoofBuilding = null; harbour(); if (innerWidth <= 768) toggleSidebar(true);
    if (kind === 'dive') { if (!root.parent) localWorldGroup.add(root); land(id); let best = [P.x, P.z], b = -9; for (let i = 0; i < 40; i++) { const a = i * 2.4, d = P.r * .5 * Math.sqrt(i / 40), x = P.x + S(a) * d, z = P.z + C(a) * d, bed = lawnY(x, z), room = -bed - (rockTop(P, x, bed, z) - bed) * 1.6; if (room > b) { b = room; best = [x, z]; } } if (from && Math.hypot(from[0] - P.x, from[1] - P.z) < P.r * 1.2 && deep(...from, 1.2)) best = from; walkX = best[0]; walkZ = best[1]; walkYaw = Math.atan2(walkX - P.x, walkZ - P.z); walkPitch = -.05; mode = { kind, id, y: clamp(lawnY(walkX, walkZ) + 1.25, -9, -.7) }; last = [walkX, walkZ]; far0 = far0 || camera.far; const w = company(id, 'dive'); talk(`🤿 You are diving in the ${P.name.toLowerCase()}${w.length ? ` with ${w.map((o) => o.personName).join(', ')}` : ''}. Look where you want to go and walk: you swim that way, up and down too.`); }
    else { const rig = kind === 'sail' ? 'sail' : 'row', b = fleet.find((q) => q.id === id && q.kind === rig && !q.out && !q.riders.some(Boolean)); if (!b) return talk('⛵ All the boats are out with citizens just now. One comes back within a minute or two.'); b.mine = true; b.riders = []; b.out = false; sendOff(b, 1e7); b.x = b.hx; b.z = b.hz; b.h = b.ha; mode = { kind: 'boat', id, b, steer: 0, push: 0, h: b.h }; walkYaw = b.h + Math.PI; walkPitch = -.06; const w = company(id, 'boat'); w.forEach((o, i) => { const was = [o.x, o.z]; window.VyomaTrips.begin(o, { kind: 'lake', why: '', stay: 0 }, function* (p, t) { const signs = p.worldMesh.children.filter((c) => c.isSprite && c.visible); try { while (!t.leave && mode && mode.b === b) { for (const c of signs) c.visible = false; seated(p, b, rig === 'sail' ? i + 1 : i ? 2 : 0); if (i) p.worldMesh.rotation.y = b.h; say(p, rig === 'sail' ? 'Sailing with the Creator' : i ? 'Boat ride with the Creator' : 'Rowing the Creator across the water'); yield; } } finally { for (const c of signs) c.visible = true; p.x = was[0]; p.z = was[1]; } }); }); talk(rig === 'sail' ? `⛵ You are at the helm${w.length ? `, ${w.map((o) => o.personName).join(' and ')} sail with you` : ''}. Steer with the arrows and press Up for more speed; without steering the boat sails a round by itself.` : `🚣 ${w[0] ? w[0].personName + ' rows you' : 'The boat takes you'} over the ${P.kind === 'reef' || P.kind === 'kelp' ? 'sea' : P.name.toLowerCase()}${w[1] ? `, ${w[1].personName} comes along` : ''}. Use the arrows to steer yourself.`); }
    bar_();
  }
  function stop(quiet) { if (!mode) return; const m = mode, sh = shoreOf(m.id); mode = null; if (m.b) { m.b.mine = false; m.b.until = 0; } walkX = sh.x - S(sh.a) * 2; walkZ = sh.z - C(sh.a) * 2; walkYaw = sh.a + Math.PI; walkPitch = 0; surface(); if (!quiet) talk('🏖️ Back on the shore.'); bar_(); }
  function surface() { if (far0) { camera.far = far0; far0 = 0; camera.updateProjectionMatrix(); } root.visible = false; surfWater.visible = true; const s = localWorldGroup.getObjectByName('vySea'); if (s) s.visible = true; U.vyDeep.value.x = 0; }
  const nearShore = () => { if (viewMode !== 'surface' || walkRoofY !== null) return null; for (const id in PLACES) { const s = shoreOf(id), sea = PLACES[id].x < -300; if (sea ? walkX < -279 && walkX > -300 && Math.abs(walkZ - s.z) < 46 && (id === 'reef') === (walkZ > -36) : Math.hypot(walkX - PLACES[id].x, walkZ - PLACES[id].z) < PLACES[id].r + 14) return id; } return null; };
  function bar_() {
    if (!bar) { bar = document.createElement('div'); bar.id = 'vyWaterBar'; bar.style.cssText = 'position:absolute;left:50%;bottom:58px;transform:translateX(-50%);display:none;gap:8px;z-index:12;'; document.getElementById('rideOff').parentNode.appendChild(bar); }
    if (mode) open = false; const id = mode ? mode.id : open ? 'reef' : nearShore(), key = mode ? mode.kind + id : id ? 'near' + id + open : ''; if (key === shown) return; shown = key; bar.style.display = key ? 'flex' : 'none'; const B = (t, f) => `<button style="background:#0c2f44;color:#e8f7ff;border:1px solid #3aa6d8;border-radius:9px;padding:10px 14px;font:600 13px system-ui;cursor:pointer;white-space:nowrap" onclick="${f}">${t}</button>`;
    bar.innerHTML = !key ? '' : mode ? (mode.kind === 'dive' ? B('▲ Up', 'VyomaUnder.lift(.7)') + B('▼ Down', 'VyomaUnder.lift(-.7)') + B('🏖️ Come ashore', 'VyomaUnder.stop()') : B('🤿 Dive here', `VyomaUnder.go('dive','${id}')`) + B('🏖️ Back to shore', 'VyomaUnder.stop()')) : B(open ? '🤿 Scuba dive' : '🤿 Dive here', `VyomaUnder.go('dive','${id}')`) + (id === 'reef' ? B('⛵ Sail', `VyomaUnder.go('sail','reef')`) : '') + B(open ? '🚣 Row' : '🚣 Take a boat', `VyomaUnder.go('boat','${id}')`);
  }
  let ticks = 0, was = 0;
  function update() { // every picture
    if (!U) return; const now = performance.now(), dt = Math.min(.1, (now - (was || now)) / 1000), t = U.vyHor.value.w || now / 1000; was = now; if (ticks++ % 30 === 0) { if (window.VyomaGraphics && window.VyomaGraphics.state.ready) harbour(); bar_(); leisure(); }
    if (fleet) for (const b of fleet) sailOn(b, dt, t);
    if (mode && (viewMode !== 'surface' || walkRoofY !== null)) { mode = null; surface(); bar_(); }
    if (mode && mode.kind === 'boat') { const b = mode.b, K = keysHeld, f = K.w || K.arrowup, k = K.s || K.arrowdown, l = K.a || K.arrowleft, r = K.d || K.arrowright; if (f || k || l || r) mode.steer = t + 6; mode.push = f ? 1 : k ? -.4 : 0; if (l || r) { const a = l ? 1 : -1; b.h += a * dt * .8; walkYaw -= a * .035; } walkYaw += Math.atan2(S(b.h - mode.h), C(b.h - mode.h)); mode.h = b.h; const back = b.kind === 'sail' ? 1.28 : 1.12, side = b.kind === 'sail' ? -.27 : 0; walkX = b.x - S(b.h) * back + C(b.h) * side; walkZ = b.z - C(b.h) * back - S(b.h) * side; mode.eye = b.y + .9; }
    if (mode && mode.kind === 'dive') {
      const P = PLACES[mode.id]; let dx = walkX - last[0], dz = walkZ - last[1]; if (Math.hypot(dx, dz) > 6) { mode = null; surface(); bar_(); return; } // went somewhere else by the menu
      const fwd = -(dx * S(walkYaw) + dz * C(walkYaw)), k = .42; let x = last[0] + dx * k, z = last[1] + dz * k; mode.y += fwd * k * S(walkPitch) * .83 + (mode.up || 0) * Math.min(1, dt * 2.2); if (mode.up) mode.up *= Math.max(0, 1 - dt * 2.2);
      if (Math.hypot(x - P.x, z - P.z) > P.r * 1.25 || !deep(x, z, .95)) { x = last[0]; z = last[1]; } walkX = x; walkZ = z; last = [x, z]; const bed = lawnY(x, z); mode.y = clamp(mode.y, rockTop(P, x, bed, z) + .32, -.52); mode.eye = mode.y + .035 * S(t * .8);
      const n = U.vyEnv.value.x, D = U.vyDeep.value; D.x = 1; D.y = P.kind === 'lake' ? 1.35 : P.kind === 'ice' ? .9 : .8; D.z = P.kind === 'lake' ? 1 : P.kind === 'ice' ? .25 : 0; D.w = .14 + .86 * (1 - n) * (1 - .35 * (U.vyGlow.value.w || 0)); root.visible = true; for (const q in PLACES) if (PLACES[q].g) PLACES[q].g.visible = q === mode.id;
      surfWater.visible = false; const s = localWorldGroup.getObjectByName('vySea'); if (s) s.visible = false; if (camera.far !== 70) { camera.far = 70; camera.updateProjectionMatrix(); } dome.position.set(x, mode.eye, z); sheet.position.set(x, TOP, z);
      const me = { x, y: mode.eye, z }, ease = P.cx === undefined ? 1 : Math.min(1, dt * .12); P.cx = mix(P.cx ?? x, mix(x, P.x, .3), ease); P.cz = mix(P.cz ?? z, mix(z, P.z, .3), ease); for (const sh of P.shoals) shoal(P, sh, t, dt, me); if (t > (mode.puff || 0)) { mode.puff = t + 3.4; puff(x - S(walkYaw) * .3 + C(walkYaw) * .22, mode.eye - .12, z - C(walkYaw) * .3 - S(walkYaw) * .22, 7); } if (P.rocks.length && Math.random() < dt * .9) { const r = P.rocks[Math.floor(t / 9) % P.rocks.length]; puff(r.x + r.sx, lawnY(r.x + r.sx, r.z), r.z, 3); }
      rise(dt, t);
    }
    for (const [o, D] of divers) { const q = D.userData; if (!o.trip) { localWorldGroup.remove(D); divers.delete(o); o.worldMesh.visible = true; continue; } D.visible = !!(mode && mode.kind === 'dive'); D.position.set(q.x, q.y, q.z); D.rotation.set(q.p, q.h, .05 * S(t * 1.3 + q.x)); if (D.visible && t > q.next) { q.next = t + 3 + Math.random(); puff(q.x + S(q.h) * .45, q.y + .08, q.z + C(q.h) * .45, 7); } }
  }
  return { PLACES, go, stop, choose: () => { open = !open; bar_(); }, lift: (v) => { if (mode) mode.up = (mode.up || 0) + v; }, build, update, aboard, scuba, toLake, land, FOG, WATER, get mode() { return mode; }, get fleet() { return fleet; }, divers, eye: () => mode ? mode.eye ?? null : null, status: () => !mode ? null : mode.kind === 'boat' ? `${mode.b.kind === 'sail' ? 'Sailing on the sea' : 'Boat ride, ' + PLACES[mode.id].name}` : `${PLACES[mode.id].name}, ${((TOP - mode.y) * 2).toFixed(1)} m deep`,
    // the sea bed: sand ridges, a reef that rises, and deeper water further out
    bed(x, z, h) { if (x > -300) return h; const s = (a, b, v) => { const t = clamp((v - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); }, k = s(-304, -322, x), hill = (p, q, r, a) => a * Math.exp(-((x - p) ** 2 + (z - q) ** 2) / (r * r)); return h - 5.4 * s(-316, -385, x) + k * (.5 * S(x * .11 + z * .05) * C(z * .083) + hill(-332, 24, 11, 1.7) + hill(-348, 2, 12, 2.4) + hill(-352, 36, 10, 1.9) + hill(-330, -66, 12, 1.2) + hill(-350, -88, 12, 1.6)); } };
})();
