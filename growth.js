// The newer part of Vyoma: two malls, two casinos, two theatres, the farmyard and the homes of the people who work there.
// index.html installs it, graphics.js draws it in detail, people walk in by the front doors, cars never do.
(() => {
  'use strict';
  const PHONE = Math.min(window.innerWidth, window.innerHeight) <= 600 || matchMedia('(pointer: coarse)').matches, NEAR = PHONE ? 20 : 30, FLOOR = .14;
  // ---------------------------------------------------------------- shapes and the pen that places them
  const cube = new THREE.BoxGeometry(1, 1, 1), cyl = new THREE.CylinderGeometry(1, 1, 1, PHONE ? 10 : 16), orb = new THREE.SphereGeometry(1, PHONE ? 8 : 12, PHONE ? 6 : 8), peak = new THREE.ConeGeometry(1, 1, 12), half = new THREE.SphereGeometry(1, PHONE ? 14 : 24, PHONE ? 7 : 12, 0, Math.PI * 2, 0, Math.PI / 2), ring = new THREE.TorusGeometry(1, .06, 6, 28);
  const ridge = new THREE.CylinderGeometry(.577, .577, 1, 3, 1, true); ridge.rotateZ(Math.PI / 2); ridge.scale(1, 1, 1); ridge.computeBoundingBox(); { const b = ridge.boundingBox; ridge.rotateX(Math.PI / 6 * (b.max.y > -b.min.y ? 0 : 1)); }
  const vault = new THREE.CylinderGeometry(1, 1, 1, PHONE ? 12 : 22, 1, false, 0, Math.PI); vault.rotateZ(Math.PI / 2); vault.rotateX(Math.PI / 2); // half a barrel lying along x
  let put = null, KIND = null, lights = [], site = null, base = new THREE.Matrix4();
  const _m = new THREE.Matrix4(), _p = new THREE.Vector3(), _q = new THREE.Quaternion(), _e = new THREE.Euler(), _s = new THREE.Vector3(), UP = new THREE.Vector3(0, 1, 0);
  const lay = (geo, k, hex, sx, sy, sz, x, y, z, o = {}) => { _e.set(o.rx || 0, o.ry || 0, o.rz || 0); _m.compose(_p.set(x, y, z), _q.setFromEuler(_e), _s.set(sx, sy, sz)).premultiply(base); put(geo, _m, { kind: KIND[k], color: new THREE.Color(hex), rough: o.r ?? .6, metal: o.m || 0, emi: o.e || 0, seed: o.s || 0 }); };
  const T = {
    box: (k, hex, w, h, d, x, y, z, o) => lay(cube, k, hex, w, h, d, x, y, z, o), tube: (k, hex, rx, h, rz, x, y, z, o) => lay(cyl, k, hex, rx, h, rz, x, y, z, o), ball: (k, hex, a, b, c, x, y, z, o) => lay(orb, k, hex, a, b, c, x, y, z, o),
    cone: (k, hex, a, h, c, x, y, z, o) => lay(peak, k, hex, a, h, c, x, y, z, o), dome: (k, hex, a, h, c, x, y, z, o) => lay(half, k, hex, a, h, c, x, y, z, o), prism: (k, hex, w, h, d, x, y, z, o) => lay(ridge, k, hex, w, h, d, x, y, z, o),
    barrel: (k, hex, l, h, r, x, y, z, o) => lay(vault, k, hex, l, h, r, x, y, z, o), hoop: (k, hex, r, x, y, z, o) => lay(ring, k, hex, r, r, r, x, y, z, o),
    beam(k, hex, A, B, r, o = {}) { const a = new THREE.Vector3(...A), b = new THREE.Vector3(...B), L = a.distanceTo(b); _m.compose(a.clone().add(b).multiplyScalar(.5), _q.setFromUnitVectors(UP, b.sub(a).normalize()), _s.set(r, L, r)).premultiply(base); put(cyl, _m, { kind: KIND[k], color: new THREE.Color(hex), rough: o.r ?? .6, metal: o.m || 0, emi: 0, seed: 0 }); },
    wheel(x, y, z, r, w) { T.tube('PLAIN', 0x17181a, r, w, r, x, y, z, { rz: Math.PI / 2, r: .9 }); T.tube('PLAIN', 0xe0b22a, r * .55, w + .02, r * .55, x, y, z, { rz: Math.PI / 2, r: .4 }); },
    light: (x, y, z) => { const v = new THREE.Vector3(x, y, z).applyMatrix4(base); lights.push([v.x, v.y, v.z, 1]); },
    solid(x, z, w, d, open) { if (site) { if (!site.ready) site.stop.push([x, z, w, d]); } else if (!yardDone) (window._cityBuildingFootprints = window._cityBuildingFootprints || []).push({ x, z, r: Math.hypot(w, d), w: w * 2, d: d * 2, open: open || (() => false) }); },
    sign(text, w, h, x, y, z, bg = '#1a1420', fg = '#ffd873', ry = 0) { if (site && !site.ready) site.signs.push({ text, w, h, x, y, z, bg, fg, ry }); }, glass: []
  };
  let yardDone = false;
  const { box, tube, ball, cone, dome, barrel, hoop, beam, light, solid, sign } = T;
  const inside = (x, z, ry, fn) => { const keep = base.clone(); base.multiply(new THREE.Matrix4().makeRotationY(ry).setPosition(x, 0, z)); fn(); base.copy(keep); };
  const GOLD = 0xc9973b, WHITE = 0xf1ece2, DARK = 0x22252b, WOOD = 0x6e4528, GREEN = 0x3f8f4a;
  const pick = (a, i) => a[((i % a.length) + a.length) % a.length];
  // ---------------------------------------------------------------- pieces shared by the buildings
  // Four walls with one wide door in front; the room side is drawn with the interior
  function walls(w, d, h, k, hex, doorW, doorH, o = {}) {
    const t = .16, sw = (w - doorW) / 2; box('PLAIN', 0xb7b0a3, w + .7, .12, d + .7, 0, .055, 0, { r: .8 });
    box(k, hex, w, h, t, 0, h / 2, -d / 2 + t / 2, o); for (const s of [-1, 1]) { box(k, hex, t, h, d, s * (w / 2 - t / 2), h / 2, 0, o); box(k, hex, sw, h, t, s * (doorW / 2 + sw / 2), h / 2, d / 2 - t / 2, o); }
    box(k, hex, doorW, h - doorH, t, 0, doorH + (h - doorH) / 2, d / 2 - t / 2, o); box('PLAIN', 0x8c8577, w, .12, d, 0, h, 0, { r: .9 });
    for (const s of [-1, 1]) box('PLAIN', GOLD, .09, doorH, .22, s * (doorW / 2 - .02), doorH / 2, d / 2 - .05, { r: .3, m: .7 }); box('PLAIN', GOLD, doorW + .1, .09, .22, 0, doorH, d / 2 - .05, { r: .3, m: .7 });
  }
  function lining(w, d, h, k, hex, floorK, floorHex, ceil, doorW, doorH) {
    const t = .04, g = .18, sw = (w - doorW) / 2; box(floorK, floorHex, w - .3, .04, d - .1, 0, FLOOR - .02, 0, { r: .35 }); box('STUCCO', ceil, w - .3, .05, d - .3, 0, h - .1, 0);
    box(k, hex, w - .3, h, t, 0, h / 2, -d / 2 + g); for (const s of [-1, 1]) { box(k, hex, t, h, d - .3, s * (w / 2 - g), h / 2, 0); box(k, hex, sw - .02, h, t, s * (doorW / 2 + sw / 2), h / 2, d / 2 - g); } box(k, hex, doorW, h - doorH, t, 0, doorH + (h - doorH) / 2, d / 2 - g);
    for (const s of [-1, 1]) { box('PLAIN', WOOD, .05, .22, d - .4, s * (w / 2 - .22), FLOOR + .11, 0, { r: .45 }); box('PLAIN', GOLD, .05, .04, d - .4, s * (w / 2 - .22), h - .22, 0, { r: .3, m: .6 }); }
  }
  const palm = (x, z, k = 1) => { tube('STUCCO', 0xe7e0d2, .17 * k, .3 * k, .17 * k, x, FLOOR + .15 * k, z); tube('BARK', 0x7a5b3c, .03 * k, .6 * k, .03 * k, x, FLOOR + .55 * k, z); for (let i = 0; i < 7; i++) { const a = i * .9; ball('PLAIN', i % 2 ? GREEN : 0x2f7a3c, .24 * k, .022 * k, .065 * k, x + Math.cos(a) * .2 * k, FLOOR + (.9 - (i % 3) * .05) * k, z - Math.sin(a) * .2 * k, { ry: a, rz: -.12 - (i % 3) * .28, r: .8 }); } };
  const person = (x, z, ry, shirt, skirt) => inside(x, z, ry, () => { tube('PLAIN', 0xd8cfc0, .1, .03, .1, 0, FLOOR + .02, 0); if (skirt) cone('CLOTH', skirt, .13, .42, .13, 0, FLOOR + .34, 0); else for (const s of [-1, 1]) tube('CLOTH', 0x2d3442, .035, .4, .035, s * .045, FLOOR + .24, 0); tube('CLOTH', shirt, .085, .27, .06, 0, FLOOR + .58, 0); for (const s of [-1, 1]) tube('CLOTH', shirt, .025, .28, .025, s * .11, FLOOR + .56, 0, { rz: s * .12 }); ball('PLAIN', 0xe6dccb, .055, .075, .06, 0, FLOOR + .81, 0, { r: .35 }); }); // shop-window figure
  const chandelier = (x, y, z, r) => { beam('PLAIN', GOLD, [x, y + .7, z], [x, y, z], .012, { m: .7, r: .3 }); for (const [q, b] of [[1, 0], [.6, .14]]) { hoop('PLAIN', GOLD, r * q, x, y + b, z, { rx: Math.PI / 2, m: .8, r: .25 }); const n = Math.round(10 * q); for (let i = 0; i < n; i++) { const a = i / n * 6.2832; ball('LAMP', 0xffe0a0, .03, .05, .03, x + Math.cos(a) * r * q, y + b + .07, z + Math.sin(a) * r * q, { e: 2.4 }); } } };
  const bulbsAlong = (x0, x1, y, z, n, hexes) => { for (let i = 0; i < n; i++) ball('LAMP', pick(hexes, i), .045, .045, .045, x0 + (x1 - x0) * i / (n - 1), y, z, { e: 2.6 }); };
  const topiary = (x, z) => { tube('STUCCO', 0xd9d2c3, .2, .28, .2, x, .24, z); ball('LAWN', 0x2f7a35, .24, .27, .24, x, .58, z, { r: .95 }); ball('LAWN', 0x35843b, .16, .18, .16, x, .95, z, { r: .95 }); };
  const bollard = (x, z) => { tube('PLAIN', DARK, .04, .6, .04, x, .36, z, { m: .5, r: .4 }); ball('LAMP', 0xffe3ab, .07, .07, .07, x, .7, z, { e: 3 }); light(x, .7, z); };

  // ---------------------------------------------------------------- malls
  const SHOPS = ['FASHION', 'SHOES', 'TOYS', 'BOOKS', 'GADGETS', 'JEWELS', 'FARM FRESH', 'SWEETS', 'SPORTS', 'BEAUTY'];
  // One shop: a lit recess facing +z with its own goods, w wide, d deep
  function shop(i, x, z, ry, w, d, y0, h) {
    const name = SHOPS[i % SHOPS.length], wall = [0xf2d9d0, 0xdde6ee, 0xfbe9b0, 0xe4d7c2, 0xd9e3ea, 0xeee0ee, 0xdcebd0, 0xf8dce4, 0xd6e6f2, 0xf5e1e6][i % 10], tone = [0xb83b5e, 0x34506b, 0xe08a1e, 0x6b4226, 0x2b7fb8, 0x7a4f8a, 0x4f8f3a, 0xd9567a, 0x1f8a70, 0xc2517f][i % 10];
    inside(x, z, ry, () => {
      const Y = y0 + FLOOR; box('STUCCO', wall, w, h, .04, 0, y0 + h / 2, -d + .05); for (const s of [-1, 1]) box('STUCCO', wall, .06, h, d, s * w / 2, y0 + h / 2, -d / 2); box('FLOOR', 0xcdb08a, w, .02, d, 0, Y + .005, -d / 2, { r: .4 }); box('LAMP', 0xfff4dc, w * .8, .03, .08, 0, y0 + h - .1, -d * .55, { e: 1.6 });
      box('PLAIN', tone, w + .06, .24, .1, 0, y0 + h - .16, .03, { r: .4 }); site && !site.ready && signAt(name, w * .8, .19, 0, y0 + h - .16, .09);
      const shelf = (sx, sw, n, goods) => { for (let r = 0; r < n; r++) { const y = Y + .26 + r * .27; box('PLAIN', WHITE, sw, .025, .2, sx, y, -d + .18, { r: .5 }); goods(y + .012, sx, sw, r); } };
      const row = (y, sx, sw, r, step, f) => { const n = Math.floor(sw / step); for (let q = 0; q < n; q++) f(sx - sw / 2 + step * (q + .5), y, -d + .18, q + r * 3); }, C = [0xd9564f, 0x3f7fbf, 0xf0b429, 0x4d9a5b, 0x8a5cb4, 0xf1ece2, 0x2b2f36];
      if (name === 'FASHION') { for (const s of [-1, 1]) { beam('PLAIN', 0xaab0b6, [s * w * .25 - .25, Y + .68, -d * .55], [s * w * .25 + .25, Y + .68, -d * .55], .01, { m: .7 }); for (let q = 0; q < 8; q++) box('CLOTH', pick(C, q + s), .035, .36, .2, s * w * .25 - .21 + q * .06, Y + .48, -d * .55, { r: 1 }); } person(-w * .34, -.16, .3, 0xb83b5e, 0x2c3a5a); person(w * .34, -.16, -.3, 0x3f7fbf); }
      else if (name === 'SHOES') shelf(0, w * .86, 4, (y, a, b, r) => row(y, a, b, r, .15, (X, yy, Z, q) => { box('PLAIN', pick(C, q), .05, .04, .14, X, yy + .03, Z); box('PLAIN', pick(C, q), .05, .05, .05, X, yy + .06, Z - .04); }));
      else if (name === 'TOYS') shelf(0, w * .86, 4, (y, a, b, r) => row(y, a, b, r, .17, (X, yy, Z, q) => { if (q % 3 === 0) { ball('CLOTH', 0xb07a4a, .05, .06, .05, X, yy + .06, Z); ball('CLOTH', 0xb07a4a, .035, .035, .035, X, yy + .14, Z); } else if (q % 3 === 1) ball('PLAIN', pick(C, q), .055, .055, .055, X, yy + .055, Z, { r: .3 }); else box('PLAIN', pick(C, q), .09, .09, .09, X, yy + .045, Z); }));
      else if (name === 'BOOKS') shelf(0, w * .9, 4, (y, a, b, r) => row(y, a, b, r, .045, (X, yy, Z, q) => box('PLAIN', pick(C, q * 5 + r), .036, .15 + (q % 3) * .02, .13, X, yy + .085, Z, { r: .8 })));
      else if (name === 'GADGETS') { for (let r = 0; r < 2; r++) for (let q = 0; q < 3; q++) { const X = (q - 1) * w * .28, y = Y + .5 + r * .38; box('PLAIN', 0x101215, .36, .25, .03, X, y, -d + .1, { r: .25 }); box('LAMP', pick([0x4fa8e8, 0xe87f4f, 0x6fd08c, 0xb58ae8], q + r * 2), .32, .21, .01, X, y, -d + .122, { e: .8 }); } box('PLAIN', WHITE, w * .6, .34, .3, 0, Y + .17, -d * .45); for (let q = 0; q < 6; q++) box('PLAIN', 0x14161a, .05, .012, .1, -w * .24 + q * w * .095, Y + .35, -d * .45, { r: .2 }); }
      else if (name === 'JEWELS') { for (const s of [-1, 0, 1]) { box('PLAIN', 0x2b1d33, w * .26, .34, .28, s * w * .3, Y + .17, -d * .5); box('PLAIN', 0xe8f2f6, w * .27, .1, .29, s * w * .3, Y + .39, -d * .5, { r: .05, m: .2 }); for (let q = 0; q < 4; q++) ball('LAMP', q % 2 ? 0xffd46a : 0xd8f0ff, .016, .016, .016, s * w * .3 - .12 + q * .08, Y + .46, -d * .5, { e: 1.2 }); } ball('PLAIN', GOLD, .1, .13, .1, 0, Y + .86, -d + .2, { m: .9, r: .2 }); }
      else if (name === 'FARM FRESH') for (let r = 0; r < 2; r++) for (let q = 0; q < 4; q++) { const X = (q - 1.5) * w * .22, Z = -d * .45 - r * .34, y = Y + .22 + r * .16; box('BARK', 0x9a7048, w * .2, .13, .28, X, y, Z); for (let e = 0; e < 6; e++) ball('PLAIN', [0xd43a24, 0xf0861a, 0x8fb24a, 0x5a2b6e, 0xf2d93a, 0xe9dfe0, 0x3e7a34, 0xc5202a][q + r * 4], .045, .045, .045, X - .07 + (e % 3) * .07, y + .085, Z - .06 + (e / 3 | 0) * .11, { r: .4 }); }
      else if (name === 'SWEETS') { box('PLAIN', WHITE, w * .84, .34, .34, 0, Y + .17, -d * .5); box('PLAIN', 0xdfeef2, w * .84, .16, .32, 0, Y + .43, -d * .5, { r: .06, m: .2 }); for (let q = 0; q < 12; q++) ball('PLAIN', pick([0xf0a030, 0xf3e3c3, 0xd9567a, 0x8a4b2a], q), .035, .03, .035, -w * .38 + q * w * .069, Y + .53, -d * .5); shelf(0, w * .8, 3, (y, a, b, r) => row(y, a, b, r, .13, (X, yy, Z, q) => tube('PLAIN', pick([0xf6c7d2, 0xfbe7a6, 0xc7e6d2], q), .045, .14, .045, X, yy + .07, Z, { r: .2 }))); }
      else if (name === 'SPORTS') { shelf(0, w * .86, 3, (y, a, b, r) => row(y, a, b, r, .2, (X, yy, Z, q) => ball('PLAIN', pick([0xe0752a, 0xf1ece2, 0xb6d23a, 0x9c2f24], q), .065, .065, .065, X, yy + .065, Z))); for (const s of [-1, 1]) { beam('BARK', 0xd9b98a, [s * w * .3, Y, -d * .4], [s * w * .33, Y + .62, -d * .45], .03); } }
      else shelf(0, w * .86, 4, (y, a, b, r) => row(y, a, b, r, .085, (X, yy, Z, q) => tube('PLAIN', pick([0xf3b9c8, 0xe9d6f2, 0xf7e6c4, 0xc2517f, 0x9ad0c8], q), .022, .07 + (q % 3) * .025, .022, X, yy + .05, Z, { r: .2, m: .1 })));
      if (['SHOES', 'TOYS', 'BOOKS', 'BEAUTY'].includes(name)) { box('PLAIN', tone, w * .4, .36, .2, w * .22, Y + .18, -d * .38, { r: .5 }); box('PLAIN', DARK, .12, .09, .02, w * .22, Y + .42, -d * .38, { r: .3 }); }
    });
  }
  const signAt = (text, w, h, x, y, z) => { const v = new THREE.Vector3(x, y, z).applyMatrix4(base), f = new THREE.Vector3(0, 0, 1).transformDirection(base); site.signs.push({ text, w, h, x: v.x - site.x, y: v.y, z: v.z - site.z, bg: '', fg: '#fff6e4', ry: Math.atan2(f.x, f.z), room: true }); };
  function mall(s) {
    const W = s.w, D = s.d, H = 4.6, F = D / 2, G = 1.95, warm = s.style === 1;
    return {
      door: 2.6,
      height: (x, z) => z < -1.7 ? FLOOR + G : Math.abs(x) < 1.35 && z < 1.7 ? FLOOR + G * Math.min(1, (1.7 - z) / 3.4) : FLOOR,
      open: (x, z) => z < -1.7 ? z > -3.1 && Math.abs(x) < W / 2 - .7 : Math.abs(x) < 1.1 || z > 1.9 && Math.abs(x) < W / 2 - 1.75 || Math.abs(x) > 1.7 && Math.abs(x) < W / 2 - 1.75 && z > -1.1,
      outer() {
        if (warm) { walls(W, D, H, 'STUCCO', 0xc98d62, 2.6, 2.3); for (const q of [-1, 1]) for (const e of [.31, .43]) { const x = q * W * e * .98; box('CURTAIN', 0x7fb0c4, .95, 2.5, .1, x, 1.7, F + .02, { r: .2, m: .4 }); dome('CURTAIN', 0x7fb0c4, .475, .45, .1, x, 2.95, F + .02, { r: .2, m: .4 }); box('PLAIN', WHITE, .12, 3, .2, x - .58, 1.6, F + .04); box('PLAIN', WHITE, .12, 3, .2, x + .58, 1.6, F + .04); } for (let i = -4; i <= 4; i++) cone('TILE', 0x9a4a30, .62, .5, .62, i * W / 9, H + .28, F - .4, { r: .8 }); box('PLAIN', WHITE, W + .3, .16, .4, 0, H, F, { r: .5 }); }
        else { walls(W, D, H, 'PANEL', 0xd9dde0, 2.6, 2.3, { r: .4, m: .2 }); for (const q of [-1, 1]) box('CURTAIN', 0x6fa7c4, W * .33, 3.4, .12, q * W * .31, 2.2, F + .04, { r: .12, m: .5 }); for (const q of [-1, 1]) for (let i = 0; i < 4; i++) box('PLAIN', 0xeef1f2, .05, 3.4, .16, q * (W * .155 + i * W * .103), 2.2, F + .07, { r: .3, m: .4 }); }
        for (const q of [-1, 1]) for (let i = 0; i < 3; i++) box('WINDOW', 0xbae6fd, .06, 1.5, D * .2, q * (W / 2 + .01), 2.6, (i - 1) * D * .3);
        barrel(warm ? 'DOME' : 'CURTAIN', warm ? 0x86b6bf : 0x86bfd9, W * .82, 1.5, D * .26, 0, H, -.4, { r: .12, m: .4 }); for (let i = 0; i <= 8; i++) barrel('PLAIN', 0xe9edef, .06, 1.54, D * .265, (i - 4) * W * .1, H, -.4, { r: .3, m: .5 });
        for (const q of [-1, 1]) { box(warm ? 'STUCCO' : 'PANEL', warm ? 0xa9683f : 0x34506b, 1.5, H + 1, .86, q * 2.15, (H + 1) / 2, F + .35, { r: .5 }); box('PLAIN', warm ? WHITE : 0xc9d3da, 1.65, .14, 1, q * 2.15, H + 1.02, F + .35); box('LAMP', s.glow, .08, H - .6, .06, q * 2.75, H / 2 + .3, F + .79, { e: 2.2 }); }
        box('PLAIN', warm ? 0xa9683f : 0x24415c, 3, 1.15, .7, 0, H + .25, F + .25, { r: .4 }); sign(s.name, 2.85, .74, 0, H + .27, F + .62, warm ? '#7a2f1c' : '#10283d', warm ? '#ffe2a6' : '#bfeaff');
        barrel('CURTAIN', 0xa8d3e6, 3.2, .5, 1.1, 0, 2.42, F + .9, { r: .1, m: .3 }); for (const q of [-1, 1]) { tube('PLAIN', 0xdfe4e7, .05, 2.4, .05, q * 1.5, 1.2, F + 1.8, { m: .6, r: .3 }); topiary(q * 3.4, F + 1.3); bollard(q * 1.9, F + 2.4); } light(0, 2.2, F + 1);
        box('PAVING', 0x9a948a, W, .05, 2.6, 0, .075, F + 1.35);
      },
      room() {
        lining(W, D, H, 'STUCCO', warm ? 0xf3dfc4 : 0xe9edf0, 'FLOOR', warm ? 0xe2c9a2 : 0xe3e6e8, 0xf4f1ea, 2.6, 2.3); const X = W / 2 - .2, sd = 1.45;
        let n = s.style * 3; const back = (W - .5) / 3; for (let i = 0; i < 3; i++) { shop(n++, (i - 1) * back, -1.72, 0, back - .1, 1.1, 0, G - .12); shop(n++, (i - 1) * back, -3.25, 0, back - .1, D / 2 - 3.45, G, 2.1); } // below and on the gallery
        for (const q of [-1, 1]) for (let i = 0; i < 2; i++) shop(n++, q * (X - sd), .35 + i * 2.35, -q * Math.PI / 2, 2.2, sd, 0, 2.2);
        box('FLOOR', 0xdcd3c4, W - .3, .14, D / 2 - 1.7, 0, G + FLOOR - .08, -1.7 - (D / 2 - 1.7) / 2, { r: .4 }); for (const q of [-1, 1]) { const len = W / 2 - 1.6; box('PLAIN', 0xdcecf2, len, .42, .03, q * (1.4 + len / 2), G + FLOOR + .22, -1.66, { r: .05, m: .3 }); box('PLAIN', GOLD, len, .04, .07, q * (1.4 + len / 2), G + FLOOR + .45, -1.66, { r: .3, m: .7 }); }
        const L = Math.hypot(3.4, G), a = Math.atan2(G, 3.4); for (const q of [-1, 1]) { box('PLAIN', 0x3a3f45, .95, .16, L, q * .62, FLOOR + G / 2 - .1, 0, { rx: a, r: .4, m: .5 }); for (const e of [-1, 1]) { box('PLAIN', 0xcfe2ea, .03, .36, L, q * .62 + e * .5, FLOOR + G / 2 + .16, 0, { rx: a, r: .06, m: .3 }); box('PLAIN', 0x15171a, .06, .05, L, q * .62 + e * .5, FLOOR + G / 2 + .36, 0, { rx: a, r: .5 }); } for (let i = 0; i < 16; i++) box('PLAIN', 0x9aa1a7, .86, .03, .19, q * .62, FLOOR + .03 + G * (i + .5) / 16, 1.7 - 3.4 * (i + .5) / 16, { r: .4, m: .6 }); } // escalators
        for (const q of [-1, 1]) { palm(q * 1.95, F - .7, 1.3); box('PLAIN', WOOD, .9, .06, .32, q * 2.35, FLOOR + .24, 2.1, { r: .5 }); for (const e of [-1, 1]) box('PLAIN', DARK, .05, .22, .28, q * 2.35 + e * .36, FLOOR + .11, 2.1); }
        for (const [x, z] of [[-2, 1.6], [2, 1.6], [0, 3.2]]) chandelier(x, H - 1, z, .45); for (let i = -2; i <= 2; i++) box('LAMP', 0xfff3da, 1.3, .03, .1, i * 1.8, H - .15, -.2, { e: 1.8 });
        for (let i = 0; i < 5; i++) box('CLOTH', [0xd9564f, 0xf0b429, 0x4d9a5b, 0x3f7fbf, 0x8a5cb4][i], .5, .7, .02, (i - 2) * 1.3, H - .62, -1.3, { r: 1 });
      }
    };
  }

  // ---------------------------------------------------------------- casinos
  function casino(s) {
    const W = s.w, D = s.d, H = 3.8, F = D / 2, star = s.style === 1, main = star ? 0x14161f : 0x7a1626;
    return {
      door: 2.2, height: () => FLOOR,
      outer() {
        walls(W, D, H, star ? 'PANEL' : 'STONE', star ? 0x23242e : 0xd9c7a3, 2.2, 2.1, { r: .35, m: star ? .4 : 0 });
        if (star) { // black and gold, stepping up to a star
          for (const [k, y, h] of [[.82, H, 1.1], [.6, H + 1.1, 1.1], [.36, H + 2.2, 1.3]]) { box('CURTAIN', 0x2c2a3c, W * k, h, D * k * .8, 0, y + h / 2, -.3, { r: .2, m: .6 }); box('PLAIN', GOLD, W * k + .12, .1, D * k * .8 + .12, 0, y + h, -.3, { r: .25, m: .8 }); for (const q of [-1, 1]) box('LAMP', 0xb06cff, .06, h, .06, q * W * k / 2, y + h / 2, D * k * .4 - .28, { e: 2.4 }); }
          for (let i = 0; i < 9; i++) { const x = (i - 4) * W / 9; if (Math.abs(x) < 1.3) continue; box('PLAIN', GOLD, .14, H + .5, .2, x, H / 2 + .25, F + .06, { r: .25, m: .8 }); box('LAMP', i % 2 ? 0xff4fa0 : 0x58c8ff, .05, H - .5, .05, x + .16, H / 2, F + .08, { e: 2.4 }); }
          const y = H + 4.4; for (let i = 0; i < 5; i++) { const a = i / 5 * 6.2832; beam('LAMP', 0xffd873, [0, y, -.3], [Math.sin(a) * .95, y + Math.cos(a) * .95, -.3], .1); } ball('LAMP', 0xfff0c0, .28, .28, .14, 0, y, -.3, { e: 3 });
        } else { // cream stone and maroon, under a golden lotus
          for (let i = 0; i < 8; i++) { const x = (i < 4 ? -1 : 1) * (1.45 + (i % 4) * (W / 2 - 1.6) / 3); tube('STONE', 0xefe3c8, .15, 2.9, .15, x, 1.55, F + .55); box('PLAIN', GOLD, .42, .14, .42, x, 3.05, F + .55, { r: .3, m: .7 }); box('PLAIN', 0xd9c7a3, .44, .16, .44, x, .16, F + .55); }
          box('STONE', 0xe6d8ba, W + .2, .5, 1, 0, 3.4, F + .4); box('PLAIN', main, W + .24, .2, 1.04, 0, 3.75, F + .4, { r: .4 });
          for (const q of [-1, 1]) { dome('PLAIN', GOLD, .95, 1.05, .95, q * (W / 2 - 1.1), H + .35, F - 1.1, { r: .25, m: .85 }); tube('STONE', 0xe6d8ba, .95, .5, .95, q * (W / 2 - 1.1), H + .2, F - 1.1); cone('PLAIN', GOLD, .07, .6, .07, q * (W / 2 - 1.1), H + 1.6, F - 1.1, { r: .25, m: .85 }); }
          tube('STONE', 0xe6d8ba, 1.9, 1.2, 1.9, 0, H + .55, .1); for (const [n, r, h, t] of [[12, 1.75, 1.5, .62], [9, 1.2, 1.9, .34], [6, .6, 2.1, .12]]) for (let i = 0; i < n; i++) { const a = i / n * 6.2832 + r; ball('PLAIN', t > .5 ? 0xd9a23a : GOLD, .34, h * .5, .13, Math.sin(a) * r, H + 1.15 + h * .42, .1 + Math.cos(a) * r, { ry: a, rx: t, r: .25, m: .85 }); } ball('LAMP', 0xffe2a0, .34, .34, .34, 0, H + 2.4, .1, { e: 2 });
        }
        box('PLAIN', main, 3, .12, 1.5, 0, 2.35, F + 1, { r: .4 }); for (const z of [F + .4, F + 1.75]) bulbsAlong(-1.45, 1.45, 2.3, z, 13, [0xffe2a0, 0xff8a5a]); for (const q of [-1, 1]) { tube('PLAIN', GOLD, .06, 2.3, .06, q * 1.35, 1.2, F + 1.65, { r: .25, m: .8 }); topiary(q * 2.3, F + 1.6); bollard(q * 3.4, F + 1.9); }
        sign(s.name, 3.9, .62, 0, star ? H + .55 : 3.4, star ? F + .06 : F + .92, star ? '#120a1c' : '#5a0f1c', '#ffd873'); if (star) box('PLAIN', GOLD, 4.1, .8, .1, 0, H + .55, F - .02, { r: .25, m: .8 }); light(0, 2.1, F + 1.1);
        box('CLOTH', 0xa01c30, 1.5, .03, 2.1, 0, .13, F + 1.05, { r: 1 }); box('PAVING', 0x9a948a, W, .05, 2.5, 0, .075, F + 1.3);
      },
      room() {
        const red = star ? 0x3a2c5c : 0x8c2434; lining(W, D, H, 'STUCCO', star ? 0x2e2a44 : 0x9a3a3c, 'CLOTH', red, star ? 0x1d1a2c : 0x5a1a22, 2.2, 2.1); const Y = FLOOR;
        for (let j = -3; j <= 3; j++) for (let i = -3; i <= 3; i++) if ((i + j) % 2) { tube('CLOTH', star ? 0x8a6fc0 : 0xd9a441, .22, .012, .22, i * W / 7.5, Y + .004, j * D / 7.8, { r: 1 }); tube('CLOTH', red, .13, .014, .13, i * W / 7.5, Y + .005, j * D / 7.8, { r: 1 }); }
        for (const q of [-1, 1]) for (let i = 0; i < 7; i++) { const z = F - 1.05 - i * .78, x = q * (W / 2 - .48); inside(x, z, -q * Math.PI / 2, () => { box('PLAIN', pick([0xb3261e, 0x2b4f9c, 0x7a2f8a, 0x1f7a52], i), .5, 1.0, .34, 0, Y + .5, 0, { r: .3, m: .3 }); box('PLAIN', GOLD, .54, .07, .38, 0, Y + 1.02, 0, { m: .8, r: .25 }); box('LAMP', pick([0xffe08a, 0x9ae0ff, 0xffa0c8], i), .4, .18, .02, 0, Y + .9, .18, { e: 1.6 }); box('PLAIN', 0x0f1014, .42, .24, .02, 0, Y + .64, .18, { r: .2 }); for (let k = 0; k < 3; k++) { box('LAMP', 0xfff6e0, .11, .18, .02, (k - 1) * .13, Y + .64, .19, { e: .7 }); ball('LAMP', pick([0xd8232f, 0xf0b429, 0x3fae5a, 0x8a3fc0], i + k * 2), .035, .035, .012, (k - 1) * .13, Y + .64, .203, { e: .9 }); } box('PLAIN', 0xcfd4d8, .44, .05, .16, 0, Y + .46, .2, { m: .7, r: .3 }); beam('PLAIN', 0xcfd4d8, [.29, Y + .5, .05], [.29, Y + .76, .05], .012, { m: .8 }); ball('PLAIN', 0xd8232f, .035, .035, .035, .29, Y + .79, .05, { r: .2 }); tube('PLAIN', DARK, .025, .34, .025, 0, Y + .17, .5); tube('CLOTH', 0x1d1f26, .13, .07, .13, 0, Y + .37, .5); }); solid(x - q * .18, z, .62, .42); } // slot machines
        const felt = star ? 0x1c4f7a : 0x1d6b42;
        for (const q of [-1, 1]) { // roulette in front, cards behind
          const x = q * W * .165, z = F - 2.6; box('PLAIN', WOOD, 1.0, .1, 1.7, x, Y + .46, z, { r: .35 }); box('CLOTH', felt, .86, .02, 1.56, x, Y + .515, z, { r: 1 }); for (const e of [-1, 1]) tube('PLAIN', WOOD, .07, .44, .07, x, Y + .22, z + e * .55, { r: .35 }); tube('PLAIN', WOOD, .34, .07, .34, x, Y + .55, z - .48, { r: .25 }); for (let i = 0; i < 18; i++) { const a = i / 18 * 6.2832; box('PLAIN', i % 2 ? 0xc01f2c : 0x14151a, .07, .02, .075, x + Math.sin(a) * .235, Y + .592, z - .48 + Math.cos(a) * .235, { ry: a }); } site.ready || site.wheels.push([x, Y + .6, z - .48]);
          for (let r = 0; r < 8; r++) for (let c = 0; c < 3; c++) box('PLAIN', (r + c) % 2 ? 0xb81f2c : 0x17181c, .16, .006, .09, x + (c - 1) * .18, Y + .528, z - .02 + r * .1, { r: .9 }); for (let i = 0; i < 9; i++) tube('PLAIN', pick([0xd8232f, 0x2b4f9c, 0xf1ece2, 0x1f7a52], i), .025, .018 * (1 + i % 4), .025, x - .34 + (i % 3) * .05, Y + .535, z + .1 + (i / 3 | 0) * .18); solid(x, z, .62, .98);
          const cx = q * W * .18, cz = -.75; tube('PLAIN', WOOD, .72, .08, .52, cx, Y + .46, cz, { r: .35 }); tube('CLOTH', felt, .64, .02, .45, cx, Y + .505, cz, { r: 1 }); tube('PLAIN', WOOD, .12, .44, .12, cx, Y + .22, cz); for (let i = 0; i < 5; i++) { const a = -1.1 + i * .55; for (const e of [0, 1]) box('PLAIN', WHITE, .06, .006, .09, cx + Math.sin(a) * .42 + e * .05, Y + .52 + e * .004, cz + Math.cos(a) * .28, { ry: a, r: .7 }); tube('PLAIN', pick([0xd8232f, 0xf0b429, 0x2b4f9c], i), .025, .05, .025, cx + Math.sin(a) * .54, Y + .54, cz + Math.cos(a) * .36); const sx = cx + Math.sin(a) * .92, sz = cz + Math.cos(a) * .74; tube('PLAIN', GOLD, .025, .34, .025, sx, Y + .17, sz, { m: .7 }); tube('CLOTH', red === 0x8c2434 ? 0x2b1216 : 0x8a6fc0, .13, .07, .13, sx, Y + .36, sz, { r: 1 }); } solid(cx, cz + .2, 1, .85);
          chandelier(x, H - 1.05, F - 2.4, .5); chandelier(cx, H - 1.05, -.7, .42);
        }
        const bz = -D / 2 + .95; box('PLAIN', WOOD, W * .56, .56, .3, 0, Y + .28, bz, { r: .35 }); box('PLAIN', 0x17181c, W * .58, .05, .42, 0, Y + .585, bz, { r: .15 }); box('LAMP', star ? 0xb06cff : 0xffb45a, W * .54, .03, .02, 0, Y + .5, bz + .17, { e: 2 }); for (let r = 0; r < 3; r++) { box('PLAIN', WOOD, W * .52, .03, .18, 0, Y + .75 + r * .32, -D / 2 + .32); for (let i = 0; i < 16; i++) { const x = (i - 7.5) * W * .032; tube('PLAIN', pick([0x2f6b3a, 0xb5651d, 0xd9c47a, 0x8c1f2c, 0x2f6f8f], i + r * 2), .025, .16, .025, x, Y + .85 + r * .32, -D / 2 + .32, { r: .12 }); tube('PLAIN', GOLD, .01, .06, .01, x, Y + .95 + r * .32, -D / 2 + .32); } } for (let i = 0; i < 6; i++) { const x = (i - 2.5) * W * .09; tube('PLAIN', GOLD, .022, .42, .022, x, Y + .21, bz + .46, { m: .7 }); tube('CLOTH', 0xb3261e, .11, .06, .11, x, Y + .44, bz + .46); } solid(0, bz - .2, W * .3, .8);
        for (const q of [-1, 1]) palm(q * 1.45, F - .5, 1.1); sign(star ? 'PLAY FOR FUN · STARLIGHT BAR' : 'PLAY FOR FUN · LOTUS BAR', 2.8, .26, 0, 2.2, -D / 2 + .24, '#1a0d12', '#ffd873');
      }
    };
  }

  // ---------------------------------------------------------------- theatres
  function theatre(s) {
    const W = s.w, D = s.d, H = 4.8, F = D / 2, film = s.style === 1, Z = -F + 2.5;
    return {
      door: 2.2, height: (x, z) => z < Z ? FLOOR + .5 : z < Z + .6 && Math.abs(x) < .6 ? FLOOR + .5 * (Z + .6 - z) / .6 : FLOOR,
      open: (x, z) => Math.abs(x) < .62 && z > Z - 1.2 || z > F - 1.5 && Math.abs(x) < W / 2 - .6 || z < Z - .1 && z > -F + .9 && Math.abs(x) < W / 2 - 1.7 || z > Z + .2 && z < Z + 1 && Math.abs(x) < W / 2 - .6,
      outer() {
        if (film) { // art deco cinema: marquee, fins and a tall blade sign
          walls(W, D, H, 'STUCCO', 0x2f7f86, 2.2, 2.1); for (let i = 0; i < 7; i++) { const k = 1 - Math.abs(i - 3) * .12, x = (i - 3) * 1.05; box('STUCCO', i % 2 ? 0xf0e2c4 : 0xe0653f, .9, (H + 1.6) * k - 2.7, .34, x, 2.7 + ((H + 1.6) * k - 2.7) / 2, F + .1); box('PLAIN', GOLD, .94, .08, .4, x, (H + 1.6) * k, F + .1, { r: .3, m: .7 }); if (i !== 3) box('LAMP', i % 2 ? 0x58e0d8 : 0xffb45a, .05, (H + 1.4) * k - 2.8, .05, x, 2.8 + ((H + 1.4) * k - 2.8) / 2, F + .3, { e: 2.2 }); }
          box('PLAIN', 0xe0653f, 5.2, .7, 1.7, 0, 2.5, F + .9, { r: .35 }); box('PLAIN', 0xf6f1e2, 4.6, .46, .04, 0, 2.5, F + 1.77); sign('TODAY: THE ROAD TO THE SEA', 4.5, .4, 0, 2.5, F + 1.8, '#f7f1df', '#8c1f1c'); for (const y of [2.12, 2.88]) bulbsAlong(-2.55, 2.55, y, F + 1.78, 21, [0xffe2a0, 0xfff4da]); for (const q of [-1, 1]) for (const y of [2.12, 2.88]) for (let i = 0; i < 5; i++) ball('LAMP', 0xffe2a0, .045, .045, .045, q * 2.62, y, F + .25 + i * .36, { e: 2.6 });
          box('PLAIN', 0x1d4f56, .9, 3.5, .3, 0, H + .95, F + .42, { r: .35 }); sign(s.blade, .72, 3.2, 0, H + .95, F + .585, '#123a40', '#ffe08a'); box('PLAIN', GOLD, 1.02, .1, .4, 0, H + 2.72, F + .42, { m: .7, r: .3 }); ball('LAMP', 0xffe08a, .2, .2, .2, 0, H + 2.98, F + .42, { e: 3 });
          for (const q of [-1, 1]) for (let i = 0; i < 2; i++) { const x = q * (1.75 + i * 1.15); box('PLAIN', GOLD, .82, 1.15, .06, x, 1.3, F + .03, { m: .7, r: .3 }); box('LAMP', pick([0xe87f4f, 0x5b8fd6, 0x6fbf8c, 0xc98ad0], i + (q + 1)), .7, 1.02, .02, x, 1.3, F + .07, { e: .5 }); cone('PLAIN', DARK, .2, .5, .02, x, 1.05, F + .085); ball('PLAIN', DARK, .1, .12, .02, x, 1.4, F + .085); }
        } else { // a classical playhouse: steps, columns, pediment and a copper dome
          walls(W, D, H, 'STONE', 0xe4d6bb, 2.2, 2.1); for (let i = 0; i < 6; i++) { const x = (i < 3 ? -1 : 1) * (1.35 + (i % 3) * (W / 2 - 1.75) / 2); tube('STONE', 0xf1e8d4, .19, 3.5, .19, x, 1.9, F + .75); tube('STONE', 0xe2d4b6, .26, .14, .26, x, .2, F + .75); box('STONE', 0xe2d4b6, .5, .16, .5, x, 3.7, F + .75); }
          box('STONE', 0xe9dcc2, W + .1, .55, 1.16, 0, 4.05, F + .47); const n = 10; for (let i = 0; i < n; i++) box('STONE', 0xe4d6bb, W * (1 - (i + .5) / n), 1.35 / n + .01, 1.06, 0, 4.35 + 1.35 * (i + .5) / n, F + .42); for (const q of [-1, 1]) box('PLAIN', 0xb49a62, Math.hypot(W / 2, 1.35) + .1, .12, 1.4, q * W / 4, 4.35 + .72, F + .35, { rz: -q * Math.atan2(1.35, W / 2), r: .4, m: .3 });
          for (const q of [-1, 1]) { ball('PLAIN', GOLD, .3, .38, .06, q * .34, 4.82, F + .98, { r: .25, m: .85 }); for (const e of [-1, 1]) ball('PLAIN', 0x2b1a10, .07, .045, .02, q * .34 + e * .12, 4.9, F + 1.035, { rz: q * e * .3 }); for (let i = 0; i < 5; i++) ball('PLAIN', 0x2b1a10, .035, .03, .02, q * .34 + (i - 2) * .05, 4.68 + q * (Math.abs(i - 2) * .022 - .02), F + 1.03); } tube('STONE', 0xe9dcc2, W * .3, .9, W * .3, 0, H + .5, -.6); for (let i = 0; i < 14; i++) { const a = i / 14 * 6.2832; box('WINDOW', 0xfef08a, .34, .5, .05, Math.sin(a) * W * .302, H + .5, -.6 + Math.cos(a) * W * .302, { ry: a }); } dome('PLAIN', 0x5f9a84, W * .31, 1.7, W * .31, 0, H + .95, -.6, { r: .5, m: .35 }); tube('PLAIN', GOLD, .16, .5, .16, 0, H + 2.85, -.6, { m: .8, r: .25 }); cone('PLAIN', GOLD, .12, .7, .12, 0, H + 3.4, -.6, { m: .8, r: .25 });
          for (const q of [-1, 1]) { for (let i = 0; i < 2; i++) { const x = q * (1.95 + i * 1.5); box('WINDOW', 0xfef08a, .7, 1.5, .06, x, 1.6, F + .03); box('CLOTH', 0x9c1f2e, .5, 1.5, .03, x, 3, F + .1, { r: 1 }); } for (let i = 0; i < 3; i++) box('WINDOW', 0xfef08a, .06, 1.3, .8, q * (W / 2 + .01), 2.4, (i - 1) * D * .28); bollard(q * 1.5, F + 2.3); topiary(q * 3.2, F + 1.9); } for (let i = 0; i < 3; i++) box('STONE', 0xd9ccb0, W * .8 - i * .3, .04, .34, 0, .08 + i * .02, F + 2 - i * .3);
          sign(s.name, W * .62, .4, 0, 4.06, F + 1.07, '#e6d9bd', '#6b3b16');
        }
        light(0, 2, F + 1.4); box('PAVING', 0x9a948a, W, .05, 2.4, 0, .075, F + 1.25);
      },
      room() {
        const wall = film ? 0x2a3a4a : 0x8a2f36, cloth = film ? 0x1f4f6a : 0xa01c2c, Y = FLOOR; lining(W, D, H, 'STUCCO', wall, 'CLOTH', film ? 0x24303c : 0x6b1a22, film ? 0x1a222b : 0xe9d9b6, 2.2, 2.1);
        box('FLOOR', 0x8a5a33, W - .4, .5, Z + F - .1, 0, Y + .25, (Z - F) / 2, { r: .35 }); for (let i = 0; i < 3; i++) box('FLOOR', 0x7a4d2a, 1.3, .17 * (3 - i), .2, 0, Y + .085 * (3 - i), Z + .1 + i * .2);
        const pw = W / 2 - .95, top = 3.7; for (const q of [-1, 1]) { box('PLAIN', GOLD, .28, top, .3, q * (pw + .05), top / 2 + .3, Z - .1, { r: .3, m: .7 }); for (let i = 0; i < 8; i++) tube('CLOTH', cloth, .1, 3.1, .12, q * (pw - .16 - i * .125), Y + 2.05, Z - .28 + (i % 2) * .07, { r: 1 }); } box('PLAIN', GOLD, pw * 2 + .5, .34, .32, 0, top + .28, Z - .1, { r: .3, m: .7 }); for (let i = 0; i < 18; i++) ball('CLOTH', cloth, pw / 15, .34, .1, (i - 8.5) * pw / 9, top - .02, Z - .2, { r: 1 }); ball('PLAIN', GOLD, .3, .3, .08, 0, top + .45, Z + .06, { m: .85, r: .25 });
        if (film) { box('PLAIN', 0x0d0f12, pw * 1.55, 2.0, .05, 0, Y + 1.85, -F + .5); site.ready || (site.screen = [0, Y + 1.85, -F + .54, pw * 1.48, 1.86]); }
        else { box('LAMP', 0xf2b98a, pw * 2, 2.9, .03, 0, Y + 1.95, -F + .3, { e: .35 }); for (const [x, w, h, c] of [[-1.5, 1.6, 1.0, 0x6f86a8], [.2, 2.1, 1.35, 0x8096b4], [1.7, 1.5, .9, 0x637a9c]]) cone('PLAIN', c, w / 2, h, .04, x, Y + 1 + h / 2, -F + .36); ball('LAMP', 0xfff0c0, .26, .26, .02, -1.05, Y + 2.75, -F + .34, { e: 1.2 }); for (const q of [-1, 1]) { tube('BARK', 0x6b4a30, .06, 1.5, .06, q * (pw - 1.1), Y + 1.25, -F + .62); for (let i = 0; i < 4; i++) ball('LAWN', 0x3f7a3a, .34, .26, .16, q * (pw - 1.1) + (i % 2 - .5) * .34, Y + 1.9 + i * .16, -F + .62); } box('STONE', 0xcbb894, .9, .28, .5, pw * .4, Y + .64, -F + 1.1); }
        const seats = Math.floor((W / 2 - 1.15) / .42), rows = Math.floor((F - 1.75 - Z - 1.1) / .62); for (let r = 0; r < rows; r++) for (const q of [-1, 1]) for (let i = 0; i < seats; i++) { const x = q * (.86 + i * .42), z = Z + 1.5 + r * .62; box('CLOTH', cloth, .34, .09, .3, x, Y + .3, z, { r: 1 }); box('CLOTH', cloth, .34, .42, .08, x, Y + .5, z + .17, { r: 1, rx: .12 }); box('PLAIN', DARK, .03, .34, .28, x + .19, Y + .25, z); if (!r) solid(x, Z + 1.4 + rows * .31, .2, rows * .32); }
        for (const q of [-1, 1]) { for (let i = 0; i < 3; i++) { const z = Z + 1.5 + i * 1.5, x = q * (W / 2 - .62); if (z > F - 1.3) continue; box('PLAIN', film ? 0x31475a : 0xe9d9b6, .8, .1, 1.2, x, 2.35, z); box('PLAIN', film ? 0x3b5a70 : 0xf3e6c8, .07, .42, 1.2, x - q * .4, 2.6, z, { r: .5 }); box('PLAIN', GOLD, .1, .05, 1.24, x - q * .4, 2.83, z, { m: .7, r: .3 }); ball('LAMP', 0xffdf9a, .06, .08, .06, x - q * .47, 2.45, z, { e: 2 }); for (const e of [-1, 1]) box('CLOTH', cloth, .26, .4, .26, x, 2.6, z + e * .3, { r: 1 }); } palm(q * (W / 2 - .7), F - .6, 1); }
        box('CLOTH', cloth, 1.05, .012, F - Z - .9, 0, Y + .006, (F + Z) / 2 + .3, { r: 1 }); chandelier(0, H - 1.1, .6, film ? .5 : .85); for (let i = 0; i < 6; i++) ball('LAMP', 0xffe9bd, .05, .05, .05, (i - 2.5) * pw / 3.2, top + .05, Z + .12, { e: 2.6 });
        inside(W / 2 - 1.5, F - .75, 0, () => { box('PLAIN', film ? 0xe0653f : WOOD, .9, .5, .34, 0, Y + .25, 0, { r: .4 }); box('PLAIN', WHITE, .96, .04, .4, 0, Y + .52, 0); if (film) { box('PLAIN', 0xdfeef2, .3, .34, .26, -.2, Y + .71, 0, { r: .06 }); for (let i = 0; i < 9; i++) ball('PLAIN', 0xf6e3a6, .045, .04, .045, -.29 + (i % 3) * .09, Y + .62 + (i / 3 | 0) * .05, 0, { r: .9 }); } }); solid(W / 2 - 1.5, F - .75, .5, .25);
      }
    };
  }

  // ---------------------------------------------------------------- where everything stands
  const SITES = [
    { id: 'grandmall', make: mall, style: 0, name: 'VYOMA GRAND MALL', label: 'Vyoma Grand Mall', x: -33, z: -55.2, w: 10.8, d: 9.8, glow: 0x7fd4ff },
    { id: 'theatre', make: theatre, style: 0, name: 'VYOMA GRAND THEATRE', label: 'Vyoma Grand Theatre', x: -19.2, z: -55.3, w: 9.6, d: 9.8 },
    { id: 'casino', make: casino, style: 0, name: 'GOLDEN LOTUS CASINO', label: 'Golden Lotus Casino', x: 19.2, z: -55.3, w: 9.8, d: 9.8 },
    { id: 'galleria', make: mall, style: 1, name: 'SUNRISE GALLERIA', label: 'Sunrise Galleria', x: 33, z: -55.2, w: 10.8, d: 9.8, glow: 0xffb45a },
    { id: 'starcasino', make: casino, style: 1, name: 'ROYAL STAR CASINO', label: 'Royal Star Casino', x: 48, z: -26.5, w: 11, d: 8.9 },
    { id: 'cinema', make: theatre, style: 1, name: 'STARLIGHT CINEMA', blade: 'STAR|LIGHT', label: 'Starlight Cinema', x: 48, z: 12, w: 10.4, d: 8.9 }
  ].map(s => ({ ...s, stop: [], signs: [], wheels: [], ...s.make(s) }));
  const HOMES = [ // [who, x, z, walls, roof, the second room]
    ['Ravi', -9.4, 37.3, 0xfde68a, 0x9a3412, 'kitchen'], ['Mahesh', -5, 37.3, 0xdcfce7, 0x166534, 'work'], ['Chinni', -9.4, 42.7, 0xfed7aa, 0x7c2d12, 'play'], ['Bhavani', -5, 46.2, 0xfce7f3, 0x9d174d, 'garden'],
    ['Sooraj', -5, -49.7, 0xdbeafe, 0x1e3a8a, 'stars'], ['Varshini', -9.45, -49.7, 0xfae8ff, 0x86198f, 'art'], ['Satya', -5, -57.2, 0xfecdd3, 0x9f1239, 'music'], ['Navadheer', 9.45, -49.7, 0xe0e7ff, 0x312e81, 'office'], ['Surya', 9.45, -57.2, 0xffedd5, 0xc2410c, 'calm'], ['Mohit', 5, -57.2, 0xe2e8f0, 0x334155, 'books'],
    ['Keerthi', -7, -70, 0xccfbf1, 0x115e59, 'books'], ['Manasa', 7, -70, 0xffe4e6, 0x9f1239, 'music'], ['Punith', 19.2, -70, 0xdbeafe, 0x1e40af, 'play'], ['Mini', -44.2, -66, 0xcffafe, 0x0e7490, 'stars'], ['Max', 37.6, -74.4, 0xe0e7ff, 0x3730a3, 'office']];
  const within = (s, x, z, m = 0) => Math.abs(x - s.x) < s.w / 2 + m && Math.abs(z - s.z) < s.d / 2 + m;
  const siteAt = (x, z, m) => SITES.find(s => within(s, x, z, m));
  function free(s, dx, dz) { // where one can stand, measured from the middle of the building
    if (dz > s.d / 2 - .45) return Math.abs(dx) < s.door / 2 - .2;
    if (Math.abs(dx) > s.w / 2 - .4 || dz < -s.d / 2 + .4) return false;
    if (s.open) return s.open(dx, dz);
    return !s.stop.some(b => Math.abs(dx - b[0]) < b[2] && Math.abs(dz - b[1]) < b[3]);
  }
  const height = (x, z) => { const s = siteAt(x, z, .3); return s ? s.height(x - s.x, z - s.z) : null; };

  const draw = (s, part, p, kinds) => { put = p; KIND = kinds; site = s; base.makeTranslation(s.x, 0, s.z); s[part](); };
  const farm = (p, kinds) => { put = p; KIND = kinds; site = null; base.identity(); T.glass.length = 0; window.VyomaFarm.fixed(T); yardDone = true; };
  const MIRROR = new Proxy({}, { get: (_, k) => k });
  function plain(fill) { // for the original renderer: the same shapes in plain materials
    const sets = new Map(), g = new THREE.Group();
    fill((geo, m, d) => { const key = geo.uuid + d.color.getHex() + d.kind + d.metal; if (!sets.has(key)) sets.set(key, { geo, d, list: [] }); sets.get(key).list.push(m.clone()); }, MIRROR);
    sets.forEach(({ geo, d, list }) => { const m = new THREE.InstancedMesh(geo, d.kind === 'LAMP' ? new THREE.MeshBasicMaterial({ color: d.color }) : new THREE.MeshStandardMaterial({ color: d.color, roughness: Math.max(.4, d.rough), metalness: d.metal * .4 }), list.length); list.forEach((q, i) => m.setMatrixAt(i, q)); g.add(m); });
    return g;
  }
  let basics = [];
  const homes = () => HOMES.forEach(([owner, x, z, wall, roof, love]) => window.VyomaHomes.plan({ owner, x, z, w: 3.2, d: 2.2, wall, roof, love, sign: window.claimName(`${owner} Home`) }));
  let buildRoom = null;
  function install(buildWalkableRoom) {
    buildRoom = buildWalkableRoom; homes(); const F = window._cityBuildingFootprints = window._cityBuildingFootprints || [];
    const TR = window.VyomaTrips, under = TR.surface; TR.surface = (x, z) => height(x, z) ?? under(x, z);
    for (const s of SITES) {
      lights = []; const g = new THREE.Group(); g.add(plain((p, k) => draw(s, 'outer', p, k))); s.inner = plain((p, k) => draw(s, 'room', p, k)); g.add(s.inner); localWorldGroup.add(g); basics.push(g); boards(s); s.ready = true;
      F.push({ x: s.x, z: s.z, r: Math.hypot(s.w, s.d) / 2 + .2, w: s.w, d: s.d, open: (dx, dz) => free(s, dx, dz) }); window._cityExploreSpots.push({ x: s.x, z: s.z + s.d / 2 - .9, roofY: 0, label: s.label, play: s.make === casino });
      if (s.screen) cinema(s); for (const [x, y, z] of s.wheels) { const w = new THREE.Group(), m = new THREE.Mesh(peak, new THREE.MeshStandardMaterial({ color: GOLD, metalness: .6, roughness: .3 })); m.scale.set(.06, .12, .06); w.add(m); for (let i = 0; i < 4; i++) { const a = new THREE.Mesh(cube, m.material); a.scale.set(.012, .012, .15); a.position.set(Math.sin(i * 1.571) * .08, .03, Math.cos(i * 1.571) * .08); a.rotation.y = i * 1.571; w.add(a); } w.position.set(s.x + x, y + .03, s.z + z); localWorldGroup.add(w); (s.spin = s.spin || []).push(w); }
    }
    const yard = plain(farm); localWorldGroup.add(yard); basics.push(yard); window.VyomaFarm.grow(); window.VyomaFarm.start(); window.VyomaHomes.build(buildRoom); // last, when everything else has its place
   
    const pane = new THREE.MeshStandardMaterial({ color: 0xcdeaf5, roughness: .06, metalness: .1, transparent: true, opacity: .2, depthWrite: false }); for (const [x, y, z, w, h, d] of T.glass) { for (const q of [-1, 1]) { const m = new THREE.Mesh(cube, pane); m.scale.set(.02, h, d); m.position.set(x + q * w / 2, y, z); localWorldGroup.add(m); const r = new THREE.Mesh(cube, pane); r.scale.set(w, .02, 1.66); r.position.set(x, y + h / 2 + .33, z + q * .75); r.rotation.x = q * .42; localWorldGroup.add(r); } const b = new THREE.Mesh(cube, pane); b.scale.set(w, h, .02); b.position.set(x, y, z - d / 2); localWorldGroup.add(b); }
  }
  // All the writing on one building shares one picture
  function boards(s) {
    for (const room of [false, true]) {
      const list = s.signs.filter(q => !!q.room === room); if (!list.length) continue; const cv = document.createElement('canvas'), tall = list.map(q => Math.max(48, Math.round(512 * Math.min(1, q.h / q.w)))); cv.width = 512; let H = 0; const at = tall.map((h, i) => { const y = H; H += list[i].h > list[i].w ? 512 : h; return y; }); cv.height = H; const c = cv.getContext('2d'), p = [], uv = [], ix = []; c.textAlign = 'center'; c.textBaseline = 'middle';
      list.forEach((q, i) => {
        const up = q.h > q.w, h = up ? 512 : tall[i], w = up ? 512 * q.w / q.h : 512, y = at[i]; if (q.bg) { c.fillStyle = q.bg; c.fillRect(0, y, w, h); if (!up) { c.strokeStyle = q.fg; c.lineWidth = 4; c.strokeRect(5, y + 5, w - 10, h - 10); } } c.fillStyle = q.fg;
        if (up) { const t = q.text.replace('|', ''); c.font = 'bold 50px Georgia, serif'; [...t].forEach((l, k) => c.fillText(l, w / 2, y + (k + .5) * h / t.length)); } else { c.font = `bold ${Math.round(h * .56)}px Georgia, serif`; c.fillText(q.text, w / 2, y + h * .53, w - 34); }
        const k = p.length / 3, cs = Math.cos(q.ry || 0), sn = Math.sin(q.ry || 0); for (const [a, b] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) { p.push(s.x + q.x + a * q.w / 2 * cs, q.y + b * q.h / 2, s.z + q.z - a * q.w / 2 * sn); uv.push(a < 0 ? 0 : w / 512, 1 - (b < 0 ? y + h : y) / H); } ix.push(k, k + 1, k + 2, k, k + 2, k + 3);
      });
      const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(ix); g.computeVertexNormals();
      const tex = new THREE.CanvasTexture(cv); tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 4; const m = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ map: tex, color: 0xd8d8d8, transparent: true, alphaTest: .3 })); m.name = 'vySigns'; localWorldGroup.add(m); if (room) s.words = m;
    }
  }
  // The film: a car on the road to the sea, drawn again a few times a second while somebody can see it
  function cinema(s) {
    const cv = document.createElement('canvas'); cv.width = 320; cv.height = 136; const c = cv.getContext('2d'), tex = new THREE.CanvasTexture(cv); tex.colorSpace = THREE.SRGBColorSpace; const [x, y, z, w, h] = s.screen;
    const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ map: tex })); m.position.set(s.x + x, y, s.z + z); localWorldGroup.add(m); s.film = m;
    s.frame = (t) => {
      const sun = 34 + Math.sin(t * .05) * 16, g = c.createLinearGradient(0, 0, 0, 90); g.addColorStop(0, '#27386b'); g.addColorStop(.6, '#d9707a'); g.addColorStop(1, '#ffc27a'); c.fillStyle = g; c.fillRect(0, 0, 320, 136); c.fillStyle = '#fff1c4'; c.beginPath(); c.arc(220, 30 + sun, 13, 0, 7); c.fill();
      for (const [v, col, b, a] of [[6, '#6a5a86', 72, 20], [14, '#4a4468', 82, 16]]) { c.fillStyle = col; c.beginPath(); c.moveTo(0, 100); for (let X = 0; X <= 320; X += 8) c.lineTo(X, b - Math.abs(Math.sin((X + t * v) * .021)) * a - Math.sin((X + t * v) * .05) * 4); c.lineTo(320, 100); c.fill(); }
      c.fillStyle = '#2f6f8f'; c.fillRect(0, 88, 320, 14); c.fillStyle = 'rgba(255,220,160,.6)'; for (let i = 0; i < 18; i++) c.fillRect((i * 53 + t * 9) % 320, 90 + i % 5 * 2.4, 12, 1); c.fillStyle = '#3a3f46'; c.fillRect(0, 102, 320, 34); c.fillStyle = '#f2d675'; for (let i = 0; i < 9; i++) c.fillRect(320 - (i * 40 + t * 90) % 360, 118, 18, 2);
      const X = 120 + Math.sin(t * .4) * 30, Y = 104 + Math.sin(t * 9) * .6; c.fillStyle = '#c8202c'; c.beginPath(); c.roundRect(X, Y, 66, 13, 5); c.fill(); c.beginPath(); c.roundRect(X + 15, Y - 10, 34, 13, 6); c.fill(); c.fillStyle = '#bfe4f2'; c.fillRect(X + 19, Y - 7, 12, 7); c.fillRect(X + 33, Y - 7, 12, 7); c.fillStyle = '#111'; for (const q of [14, 52]) { c.beginPath(); c.arc(X + q, Y + 13, 6, 0, 7); c.fill(); } c.fillStyle = '#000'; c.fillRect(0, 0, 320, 8); c.fillRect(0, 128, 320, 8); tex.needsUpdate = true;
    }; s.frame(3);
  }
  function bake(kinds, Batch, addMesh, bulbs, mat) {
    basics.forEach(g => localWorldGroup.remove(g)); basics = [];
    const take = (b) => (geo, m, d) => b.add(geo, m, d);
    for (const s of SITES) { lights = []; const out = new Batch(), room = new Batch(); draw(s, 'outer', take(out), kinds); draw(s, 'room', take(room), kinds); addMesh(out, mat, true, 'vyVenue'); s.inner = addMesh(room, mat, false, 'vyVenueRoom'); bulbs.push(...lights); }
    lights = []; const b = new Batch(); farm(take(b), kinds); addMesh(b, mat, true, 'vyFarmyard'); bulbs.push(...lights);
  }
  // ground that is built over or planted (no grass), and rooms that have their own light
  const ground = (mask, room, glow) => { for (const s of SITES) { mask(s.x, s.z, s.w + .7, s.d + .7); mask(s.x, s.z + s.d / 2 + 1.3, s.w, 2.7); room(s.x, s.z, s.w - .2, s.d - .2); glow(s.x, s.z + s.d / 2 + 1.2, 4.2, s.make === casino ? [.75, .42, .4] : s.style ? [.6, .48, .3] : [.5, .5, .52]); } for (const f of window.VyomaFarm.LAND) mask((f.x[0] + f.x[1]) / 2, (f.z[0] + f.z[1]) / 2, f.x[1] - f.x[0] + .5, f.z[1] - f.z[0] + .5); mask(8.2, 45.6, 5.6, 4.4); mask(8.3, 39.2, 5.1, 3.1); };

  let tick = 0;
  function update() {
    window.VyomaFarm.update(); if (tick++ % 6) return; const t = performance.now() / 1000, surface = viewMode === 'surface';
    for (const s of SITES) { const d = Math.hypot(walkX - s.x, walkZ - s.z), on = surface && d < NEAR && (walkZ > s.z - s.d / 2); if (s.inner) s.inner.visible = on; if (s.words) s.words.visible = on; if (s.film) { s.film.visible = on; if (on && tick % 12 === 1) s.frame(t); } if (s.spin) s.spin.forEach((w, i) => { w.visible = on; w.rotation.y = t * (i % 2 ? 1.7 : -2.1); }); }
  }
  function hold(o) { // someone on foot who meets a wall stays outside, or inside if they were in
    const s = siteAt(o.x, o.z, .1); if (!s) { o._venue = null; return; } if (free(s, o.x - s.x, o.z - s.z)) { o._venue = [o.x, o.z]; return; }
    const p = o._venue; if (p && Math.hypot(p[0] - o.x, p[1] - o.z) < .6) { o.x = p[0]; o.z = p[1]; } else { const dx = o.x - s.x, dz = o.z - s.z; if (s.w / 2 - Math.abs(dx) < s.d / 2 - Math.abs(dz)) o.x = s.x + Math.sign(dx || 1) * (s.w / 2 + .25); else o.z = s.z + Math.sign(dz || 1) * (s.d / 2 + .25); }
    o.vx *= -1; o.vz *= -1;
  }
  const at = (id, dx, dz) => { const s = SITES.find(q => q.id === id); return [s.x + dx, s.z + dz]; };
  // everyone's place of work in the new quarter; farmers move from field to field
  const WORK = { Varshini: () => [...at('grandmall', -2.4, 1.2), 'Working inside Vyoma Grand Mall'], Surya: () => [...at('galleria', 2.4, 1.2), 'Working inside Sunrise Galleria'], Navadheer: () => [...at('casino', 0, 1.4), 'Working inside Golden Lotus Casino'], Mohit: () => [...at('starcasino', 0, -.6), 'Working inside Royal Star Casino'], Satya: () => [...at('theatre', 0, -3), 'Rehearsing on stage at Vyoma Grand Theatre'], Sooraj: () => [...at('cinema', 0, 2.2), 'Working inside Starlight Cinema'],
    Keerthi: () => [...at('grandmall', 2.4, 1.2), 'Working inside Vyoma Grand Mall'], Manasa: () => [...at('theatre', 1.3, -3), 'Rehearsing on stage at Vyoma Grand Theatre'], Punith: () => [...at('galleria', -2.4, 1.2), 'Working inside Sunrise Galleria'] };
  const FARMERS = { Ravi: 0, Mahesh: 1, Chinni: 2, Bhavani: 3 };
  const work = (name, h = 12) => name in FARMERS ? h >= 18.5 || h < 6 ? [-7.2 + FARMERS[name] * 1.2, 40.2, 'Resting in the farmyard'] : window.VyomaFarm.job(FARMERS[name]) : WORK[name] ? WORK[name]() : null;
  function visit(id) { const s = SITES.find(q => q.id === id); if (s) visitSpot(s.x, s.z + s.d / 2 + (s.id === 'grandmall' || s.id === 'galleria' ? 2.4 : 2.2), s.label); else if (id === 'orchard') visitSpot(-48, 20, 'the fruit orchard'); else visitSpot(19.2, 50.2, 'Vyoma Farms'); }
  let seen = null, grown = null, n = -1; // children visit everything except the casinos
  const spots = (o) => { const all = window._cityExploreSpots || []; if (all !== seen || all.length !== n) { seen = all; n = all.length; grown = all.filter(q => !q.play); } return o.ageGroup === 'adult' ? all : grown; };
  const PLACES = { farm: [-19.3, 44.2, 'the Farm'], mall: [...at('grandmall', 2.4, 2.6), 'the Grand Mall'], casino: [...at('casino', 0, 3.6), 'the Casino'], theatre: [...at('theatre', 0, 3.8), 'the Theatre'] };
  window.VyomaGrowth = { spots, install, bake, ground, update, hold, height, work, visit, SITES, HOMES, PLACES, blocked: (x, z) => !!siteAt(x, z, .2), covers: (x, z, h) => !!siteAt(x, z, h + 2.6) || window.VyomaFarm.covers(x, z, h), slow: (x, z) => window.VyomaFarm.inField(x, z) };
})();
