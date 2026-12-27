// The Sri Krishna Temple in the middle of the city, after the Brihadeeswara temple at Thanjavur:
// a pillared hall, a tall stepped granite tower and a murti of Krishna with his flute inside.
// index.html installs it; graphics.js draws it in detail; people walk in, cars never do.
(() => {
  const LITE = /Mobi|Android|iPhone|iPad/i.test(navigator.userAgent);
  const X0 = 2.9, BACK = -17.4, FRONT = -9.1, FOOT = -8.5, Y0 = .42, ZV = -14.8, HV = 2.35, HALL = -10.1, IN = 1.6, END = -16.7, TOP = 2.36, MURTI = -15.85;
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  // where one can walk: the steps, the porch, the door and the hall
  const foot = { x: 0, z: (BACK + FOOT) / 2, r: 5.2, w: 2 * X0, d: FOOT - BACK, open: (dx, dz) => { const z = (BACK + FOOT) / 2 + dz; return z > -10.6 ? Math.abs(dx) < .55 : z > -14.6 && Math.abs(dx) < 1.2; } };
  function height(x, z) { // floor under a point, or null outside
    if (Math.abs(x) > X0 || z < BACK || z > FOOT) return null;
    if (z <= FRONT) return Y0 + .04;
    return Math.abs(x) < 1 ? .06 + (Y0 - .02) * clamp(Math.ceil((FOOT - z) / .2) / 3, 0, 1) : null;
  }

  // ---------------------------------------------------------------- shapes
  const cube = new THREE.BoxGeometry(1, 1, 1), ball = new THREE.SphereGeometry(1, 8, 6), bead = new THREE.SphereGeometry(1, LITE ? 5 : 6, 4), fine = new THREE.SphereGeometry(1, LITE ? 10 : 16, LITE ? 8 : 12), tube = new THREE.CylinderGeometry(1, 1, 1, LITE ? 8 : 12), oct = new THREE.CylinderGeometry(1, 1, 1, 8), cone = new THREE.ConeGeometry(1, 1, 8);
  const vault = new THREE.CylinderGeometry(1, 1, 1, 6, 1, false, 0, Math.PI); vault.rotateZ(Math.PI / 2); vault.rotateX(-Math.PI / 2); // a barrel roof lying along x
  const bud = new THREE.SphereGeometry(1, 8, 3, 0, Math.PI * 2, 0, Math.PI / 2), ring = new THREE.TorusGeometry(1, .12, 6, LITE ? 16 : 28), hoop = new THREE.TorusGeometry(1, .045, 6, 40), petal = new THREE.SphereGeometry(1, 8, 5);
  const lathe = (pts, n) => new THREE.LatheGeometry(pts.reverse().map(([r, y]) => new THREE.Vector2(r, y)), n);
  const DOME = lathe([[0, 1.06], [.10, 1.04], [.30, .98], [.62, .82], [.90, .58], [1.04, .32], [1.06, .16], [.98, .04], [1.12, 0], [1.12, -.06], [.9, -.1]], 8);
  const KALASH = lathe([[0, 1], [.03, .84], [.05, .78], [.10, .74], [.06, .70], [.08, .66], [.24, .58], [.32, .44], [.26, .30], [.12, .22], [.10, .17], [.22, .12], [.24, .06], [.16, 0]], LITE ? 12 : 20);
  const CROWN = lathe([[0, 1], [.06, .97], [.09, .90], [.07, .84], [.18, .76], [.30, .62], [.36, .48], [.30, .44], [.48, .34], [.56, .16], [.60, 0]], LITE ? 14 : 24);
  const C = (h) => new THREE.Color(h), STONE = C(0xab8c69), PALE = C(0xbfa382), DARK = C(0x7d654b), DEEP = C(0x3a2c20), GOLD = C(0xe0a83c), GLOW = C(0xffd27a);
  const UP = new THREE.Vector3(0, 1, 0), v = (a) => new THREE.Vector3(...a), _e = new THREE.Euler();
  let put, K, sculpt, glow = 0; const seed = .31, lights = [];
  function place(geo, x, y, z, sx, sy, sz, ry, kind, color, rough = .9, metal = 0, emi = 0, rx = 0, rz = 0) {
    put(geo, new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromEuler(_e.set(rx, ry || 0, rz, 'YXZ')), new THREE.Vector3(sx, sy, sz)), { kind, color, rough, metal, emi, seed });
  }
  const stone = (geo, x, y, z, sx, sy, sz, ry, color = STONE) => place(geo, x, y, z, sx, sy, sz, ry, K.STONE, color, .88, 0, glow);
  const pale = (geo, x, y, z, sx, sy, sz, ry, color = PALE) => stone(geo, x, y, z, sx, sy, sz, ry, color);
  const gold = (geo, x, y, z, sx, sy, sz, ry, rx, rz) => place(geo, x, y, z, sx, sy, sz, ry, K.PLAIN, GOLD, .3, glow ? .8 : .35, glow ? .05 : .16, rx, rz);
  const lamp = (x, y, z, s = .05, e = 4) => place(s < .03 ? bead : ball, x, y, z, s, s * 1.4, s, 0, K.LAMP, GLOW, .4, 0, e);
  const between = (A, B, r) => { const a = v(A), b = v(B); return new THREE.Matrix4().compose(a.clone().add(b).multiplyScalar(.5), new THREE.Quaternion().setFromUnitVectors(UP, b.clone().sub(a).normalize()), new THREE.Vector3(r, a.distanceTo(b), r)); };
  const rod = (A, B, r, kind, color, rough, metal) => put(tube, between(A, B, r), { kind, color, rough, metal, emi: .02, seed });
  // on one of the four faces of a square storey: along is sideways, out is away from the middle
  const face = (cx, cz, q, along, out) => { const a = q * Math.PI / 2; return [cx + Math.sin(a) * out + Math.cos(a) * along, cz + Math.cos(a) * out - Math.sin(a) * along, a]; };

  function figure(x, y, z, a, s, ball = bead) { // a small carved figure
    const f = (geo, u, h, o, sx, sy, sz) => pale(geo, x + Math.cos(a) * u * s + Math.sin(a) * o * s, y + h * s, z - Math.sin(a) * u * s + Math.cos(a) * o * s, sx * s, sy * s, sz * s, a);
    for (const k of [-1, 1]) f(ball, k * .07, .26, 0, .062, .28, .07); f(ball, 0, .50, 0, .13, .10, .09); f(ball, .01, .68, 0, .12, .17, .08); f(ball, 0, .78, 0, .17, .07, .07); f(ball, .01, .95, .02, .075, .10, .085); f(bud, .01, 1.02, 0, .075, .17, .075);
    if (!LITE) { f(ball, .19, .66, .02, .04, .14, .04); f(ball, .16, .52, .07, .04, .05, .10); f(ball, -.19, .68, .02, .04, .13, .04); f(ball, -.19, .84, .06, .04, .11, .04); }
  }
  function niche(cx, cz, q, u, out, y, w, h, statue, big = h > .7) {
    const [x, z, a] = face(cx, cz, q, u, out); place(cube, x, y + h / 2, z, w, h, .03, a, K.PLAIN, DEEP, .95);
    for (const s of [-1, 1]) { const [px, pz] = face(cx, cz, q, u + s * w * .62, out + .015); pale(cube, px, y + h / 2, pz, w * .2, h * 1.06, .07, a); }
    const [tx, tz] = face(cx, cz, q, u, out + .03); pale(vault, tx, y + h * 1.04, tz, w * .95, w * .42, w * .12, a); pale(cube, tx, y - .02, tz, w * 1.6, .04, .12, a);
    if (statue) { const [fx, fz] = face(cx, cz, q, u, out + .035); figure(fx, y + .01, fz, a, h * .74, big ? ball : bead); }
  }
  function shrineRow(cx, cz, hx, hz, y, s, faces = [0, 1, 2, 3]) { // the row of little shrines along the edge of a roof
    for (const q of faces) {
      const half = q % 2 ? hz : hx, out = (q % 2 ? hx : hz) - .13 * s, n = Math.max(1, Math.round(half * 2 / (.52 * s)) - 1) | 1;
      for (let i = 0; i < n; i++) {
        const u = (i - (n - 1) / 2) * (2 * half - .3 * s) / (n + 1), mid = i === (n - 1) / 2, w = (mid ? .42 : i % 2 ? .22 : .32) * s, [x, z, a] = face(cx, cz, q, u, out);
        stone(cube, x, y + .10 * s, z, w, .20 * s, .18 * s, a); pale(cube, x, y + .21 * s, z, w * 1.14, .035 * s, .22 * s, a); pale(vault, x, y + .225 * s, z, w * .96, (mid ? .18 : .13) * s, .10 * s, a);
        const [fx, fz] = face(cx, cz, q, u, out + .10 * s); pale(bead, fx, y + .27 * s, fz, w * .24, .075 * s, .03, a); place(cube, fx, y + .10 * s, fz, w * .4, .13 * s, .015, a, K.PLAIN, DEEP, .95);
      }
    }
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
      if (faces.length < 4 && sz < 0) continue; const x = cx + sx * (hx - .13 * s), z = cz + sz * (hz - .13 * s);
      stone(cube, x, y + .11 * s, z, .24 * s, .22 * s, .24 * s); pale(cube, x, y + .23 * s, z, .29 * s, .04 * s, .29 * s); pale(bud, x, y + .25 * s, z, .15 * s, .16 * s, .15 * s); pale(cone, x, y + .44 * s, z, .035 * s, .10 * s, .035 * s);
    }
  }
  function cornice(cx, cz, hx, hz, y) { pale(cube, cx, y, cz, 2 * hx + .10, .05, 2 * hz + .10); stone(cube, cx, y + .055, cz, 2 * hx + .24, .07, 2 * hz + .24); pale(cube, cx, y + .11, cz, 2 * hx + .12, .05, 2 * hz + .12); }
  function column(x, z, y, h, r) {
    stone(cube, x, y + .10, z, r * 3, .20, r * 3); pale(oct, x, y + .23, z, r * 1.35, .07, r * 1.35); pale(oct, x, y + h * .34, z, r, h * .42, r); stone(cube, x, y + h * .57, z, r * 2, h * .10, r * 2); pale(oct, x, y + h * .70, z, r * .92, h * .20, r * .92);
    pale(ball, x, y + h * .82, z, r * 1.5, r * .8, r * 1.5); stone(cube, x, y + h * .88, z, r * 2.8, h * .05, r * 2.8); for (const s of [-1, 1]) stone(cube, x + s * r * 1.9, y + h * .95, z, r * 1.8, h * .09, r * 1.9);
  }
  function elephant(x, z, s) {
    const E = (a, b, c, p, q, r) => stone(fine, x + a * s, b * s, z + c * s, p * s, q * s, r * s);
    E(0, .46, -.12, .20, .21, .32); E(0, .56, .22, .15, .17, .16); E(-.15, .56, .17, .04, .13, .10); E(.15, .56, .17, .04, .13, .10);
    rod([x, .50 * s, z + .34 * s], [x, .24 * s, z + .43 * s], .05 * s, K.STONE, STONE, .9, 0); rod([x, .26 * s, z + .425 * s], [x, .14 * s, z + .50 * s], .036 * s, K.STONE, STONE, .9, 0);
    for (const a of [-.11, .11]) { for (const c of [-.30, .06]) stone(tube, x + a * s, .18 * s, z + c * s, .065 * s, .30 * s, .065 * s); rod([x + a * .8 * s, .46 * s, z + .33 * s], [x + a * 1.05 * s, .40 * s, z + .50 * s], .015 * s, K.PLAIN, C(0xe9dcc0), .5, 0); }
    place(cube, x, .60 * s, z - .12 * s, .34 * s, .16 * s, .34 * s, 0, K.PLAIN, C(0x9c2f2a), .85); gold(cube, x, .52 * s, z - .12 * s, .42 * s, .025 * s, .36 * s);
  }

  // ---------------------------------------------------------------- the building
  function outside() {
    const len = FRONT - BACK, mid = (FRONT + BACK) / 2, edge = X0 - .1; glow = .10;
    stone(cube, 0, Y0 / 2 - .15, mid, 2 * X0, Y0 + .2, len, 0, DARK); for (const [y, w, h] of [[.08, .10, .12], [.24, .03, .05], [Y0 - .02, .08, .08]]) pale(cube, 0, y, mid, 2 * X0 + w, h, len + w);
    place(cube, 0, Y0 + .02, mid, 2 * X0 - .05, .04, len - .05, 0, K.PAVING, STONE, .85);
    for (let i = 0; i < 3; i++) { const h = .04 + Y0 * (i + 1) / 3; pale(cube, 0, (.06 + h) / 2 - .02, FRONT + .5 - i * .2, 1.9, h, .22); }
    for (const s of [-1, 1]) { stone(cube, s * 1.17, .20, -8.83, .42, .30, .62, 0, DARK); elephant(s * 1.17, -8.86, .86); }
    const posts = [[-.95, BACK + .1], [.95, BACK + .1]]; // a low wall with little lamps round the platform
    for (const s of [-1, 1]) {
      for (let i = 0; i <= 6; i++) posts.push([s * edge, BACK + .1 + i * (len - .2) / 6]); posts.push([s * 1.5, FRONT - .1]);
      stone(cube, s * edge, Y0 + .14, mid, .10, .22, len - .2); pale(cube, s * edge, Y0 + .27, mid, .16, .05, len - .2); stone(cube, s * 2.15, Y0 + .14, FRONT - .1, 1.3, .22, .10); pale(cube, s * 2.15, Y0 + .27, FRONT - .1, 1.3, .05, .16);
    }
    stone(cube, 0, Y0 + .14, BACK + .1, 2 * edge, .22, .10); pale(cube, 0, Y0 + .27, BACK + .1, 2 * edge, .05, .16);
    posts.forEach(([x, z]) => { stone(cube, x, Y0 + .18, z, .20, .36, .20); pale(cube, x, Y0 + .38, z, .25, .05, .25); gold(bud, x, Y0 + .40, z, .07, .05, .07); lamp(x, Y0 + .47, z, .035); });

    // ground storey of the tower: thick walls round an open shrine
    const block = (x, z, w, d, y0, y1, c) => stone(cube, x, (y0 + y1) / 2, z, w, y1 - y0, d, 0, c), H1 = 3.3, side = HV - IN, back = ZV - HV;
    glow = .42;
    for (const s of [-1, 1]) { block(s * (IN + side / 2), ZV, side, 2 * HV, Y0, H1); stone(cube, s * (HV - .12), Y0 + .16, ZV, .42, .32, 2 * HV + .18, 0, DARK); pale(cube, s * (HV - .12), Y0 + .36, ZV, .36, .07, 2 * HV + .12); }
    block(0, (back + END) / 2, 2 * IN, END - back, Y0, H1); block(0, ZV, 2 * IN, 2 * HV, TOP + .05, H1);
    stone(cube, 0, Y0 + .16, back + .1, 2 * HV, .32, .38, 0, DARK); pale(cube, 0, Y0 + .36, back + .1, 2 * HV, .07, .32);
    for (const [y, big] of [[Y0 + .42, 1], [2.12, 0]]) for (const q of [1, 2, 3]) for (let i = 0; i < 5; i++) {
      const u = (i - 2) * .88, h = big ? .92 : .66; niche(0, ZV, q, u, HV + .015, y + .08, .34, h, big || !LITE);
      if (i < 4) for (const o of [.34, .54]) { const [x, z, a] = face(0, ZV, q, u + o, HV + .03); pale(cube, x, y + h * .62, z, .09, h * 1.25, .08, a); }
    }
    for (const q of [1, 2, 3]) { const [x, z, a] = face(0, ZV, q, 0, HV + .02); pale(cube, x, 1.96, z, 2 * HV + .16, .07, .12, a); }
    cornice(0, ZV, HV, HV, H1);
    let y = H1 + .12; // thirteen storeys, each a little smaller
    for (let k = 0; k < 13; k++) {
      const t = k / 13, h = .63 - .013 * k, half = 2.14 - 1.44 * t, s = 1 - .34 * t; glow = .40 - .16 * t;
      stone(cube, 0, y + h * .5, ZV, 2 * half, h, 2 * half, 0, k % 2 ? STONE : PALE); shrineRow(0, ZV, half + .14, half + .14, y - .02, s);
      const n = Math.max(1, Math.round(half / .34));
      for (let q = 0; q < 4; q++) for (let i = 0; i < n; i++) { const [x, z, a] = face(0, ZV, q, (i - (n - 1) / 2) * 2 * half / (n + .4), half + .01); if (i % 2 === (n >> 1) % 2 && !LITE) figure(x, y + h * .42, z, a, .26 * s); else pale(cube, x, y + h * .64, z, .07, h * .5, .06, a); }
      y += h; cornice(0, ZV, half - .06, half - .06, y - .12);
    }
    glow = .36; // neck, eight-sided dome, golden finial
    pale(cube, 0, y + .03, ZV, 1.5, .10, 1.5); stone(oct, 0, y + .26, ZV, .50, .42, .50, Math.PI / 8, DARK);
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) { const x = sx * .58, z = ZV + sz * .58; pale(ball, x, y + .18, z, .10, .10, .16, sx * sz * Math.PI / 4); pale(ball, x + sx * .10, y + .27, z + sz * .10, .06, .07, .07); }
    pale(DOME, 0, y + .50, ZV, .74, .92, .74, Math.PI / 8);
    for (let q = 0; q < 4; q++) { const [x, z, a] = face(0, ZV, q, 0, .72), [ex, ez] = face(0, ZV, q, 0, .80); stone(vault, x, y + .58, z, .46, .40, .10, a); place(ball, ex, y + .72, ez, .09, .10, .03, a, K.PLAIN, DEEP, .9); }
    gold(KALASH, 0, y + 1.44, ZV, .62, .95, .62);

    // the pillared hall in front, and its porch
    glow = .26; const z1 = ZV + HV, hz = (HALL + z1) / 2, hd = HALL - z1, T2 = TOP + .06, rz = (z1 - 9.2) / 2, rd = (-9.2 - z1) / 2;
    for (const s of [-1, 1]) {
      block(s * 1.77, hz, .34, hd, Y0, T2 + .1); stone(cube, s * 1.80, Y0 + .16, hz, .42, .32, hd + .05, 0, DARK); pale(cube, s * 1.80, Y0 + .36, hz, .38, .07, hd + .03);
      for (let i = 0; i < 3; i++) niche(0, hz, s > 0 ? 1 : 3, (i - 1) * .74, 1.955, Y0 + .5, .30, .95, true);
      block(s * 1.18, HALL, 1.12, .24, Y0, T2 + .1); niche(0, HALL, 0, s * 1.28, .135, Y0 + .30, .34, 1.1, true); gold(cube, s * .67, Y0 + .86, HALL + .10, .07, 1.72, .10);
      column(s * .80, -9.42, Y0 + .04, 1.86, .095); column(s * 1.72, -9.42, Y0 + .04, 1.86, .095);
      rod([s * .60, 2.30, -9.42], [s * .60, 1.94, -9.42], .006, K.PLAIN, GOLD, .3, .8); gold(KALASH, s * .60, 1.80, -9.42, .12, .16, .12); lamp(s * .60, 1.77, -9.42, .045);
    }
    block(0, HALL, 1.3, .24, Y0 + 1.72, T2 + .1); gold(cube, 0, Y0 + 1.72, HALL + .10, 1.40, .07, .10); block(0, hz, 3.2, hd, TOP + .05, T2 + .1);
    pale(cube, 0, T2 + .03, (HALL - 9.2) / 2, 4.1, .16, 1.0); cornice(0, rz, 1.98, rd, T2 + .14); shrineRow(0, rz, 1.98, rd, T2 + .26, .9, [0, 1, 3]);
    for (let i = 0; i <= 26; i++) { // a string of marigolds and mango leaves over the steps
      const u = i / 26 * 2 - 1, yy = 2.12 - .20 * (1 - Math.abs(Math.sin(u * Math.PI * 1.5)));
      place(ball, u * 1.72, yy, -9.26, .045, .045, .045, 0, K.PLAIN, C([0xf08a1c, 0xf5b829, 0xd9480f][i % 3]), .8, 0, .03); if (i % 2) place(ball, u * 1.72, yy - .10, -9.26, .022, .07, .01, 0, K.PLAIN, C(0x2f6b2a), .7);
    }
    pale(oct, 2.35, Y0 + .18, -9.65, .20, .32, .20); gold(tube, 2.35, Y0 + 2.3, -9.65, .035, 4.2, .035); gold(KALASH, 2.35, Y0 + 4.38, -9.65, .16, .22, .16); // golden flag mast
    for (let i = 0; i < 4; i++) gold(tube, 2.35, Y0 + .8 + i * .9, -9.65, .055, .05, .055); for (let i = 0; i < 3; i++) gold(cube, 2.21, Y0 + 4.0 + i * .13, -9.65, .34, .025, .05);
    place(cube, 2.57, Y0 + 3.72, -9.65, .42, .26, .012, 0, K.PLAIN, C(0xe8590c), .8, 0, .05);
    for (let i = 0; i < 5; i++) { // a stone pillar of oil lamps on the other side
      const r = .18 - i * .02, h = Y0 + i * .42; pale(oct, -2.35, h + .2, -9.65, .10 - i * .008, .42, .10 - i * .008); pale(oct, -2.35, h + .40, -9.65, r + .03, .04, r + .03); for (let q = 0; q < 6; q++) lamp(-2.35 + Math.cos(q * 1.047) * r, h + .45, -9.65 + Math.sin(q * 1.047) * r, .018, 3);
    }
    lights.push([-2.35, 1.9, -9.65], [.6, 1.8, -9.42], [-.6, 1.8, -9.42], [edge, Y0 + .47, -13.35], [-edge, Y0 + .47, -13.35], [.95, Y0 + .47, BACK + .1]);
  }

  function inside() {
    const wall = C(0xe3cfa6), red = C(0x8e1f2b), len = HALL - END, mid = (HALL + END) / 2, flat = (x, y, z, w, h, d, color, rough = .8, emi = 0) => place(cube, x, y, z, w, h, d, 0, K.PLAIN, color, rough, 0, emi); glow = 0;
    place(cube, 0, Y0 + .05, mid, 2 * IN, .03, len, 0, K.FLOOR, C(0xbfa27c), .3); flat(0, Y0 + .07, -12.25, .95, .012, 4.1, C(0x9d2231), .95);
    for (const s of [-1, 1]) {
      const x = s * (IN - .10); gold(cube, s * .45, Y0 + .078, -12.25, .03, .008, 4.1);
      place(cube, s * (IN - .01), (Y0 + TOP) / 2, mid, .04, TOP - Y0, len, 0, K.STUCCO, wall, .85); place(cube, s * (IN - .03), Y0 + .22, mid, .05, .36, len, 0, K.STONE, DARK, .7); gold(cube, s * (IN - .04), Y0 + .42, mid, .04, .03, len); gold(cube, s * (IN - .04), TOP - .16, mid, .05, .04, len);
      for (const z of [-10.75, -11.95, -13.15, -14.35]) { const h = TOP - Y0; pale(cube, x, Y0 + .12, z, .24, .24, .24); pale(oct, x, Y0 + h * .48, z, .075, h * .74, .075); for (const q of [.16, .5, .82]) gold(oct, x, Y0 + h * q, z, .088, .045, .088); pale(cube, x - s * .03, Y0 + h * .91, z, .30, .12, .24); }
      for (const z of [-11.35, -12.55]) { gold(cube, s * (IN - .05), 1.42, z, .05, 1.0, .82); flat(s * (IN - .07), 1.42, z, .05, .90, .72, C(0x2a1010)); } // frames of the paintings
      for (const z of [-13.0, -14.45]) { gold(KALASH, s * 1.02, Y0 + .06, z, .20, .40, .20); gold(tube, s * 1.02, Y0 + .50, z, .022, .35, .022); gold(tube, s * 1.02, Y0 + .68, z, .13, .025, .13); for (let q = 0; q < 5; q++) lamp(s * 1.02 + Math.cos(q * 1.257) * .11, Y0 + .72, z + Math.sin(q * 1.257) * .11, .02, 4); } // standing brass lamps
      flat(s * 1.30, 1.36, -14.72, .42, 1.86, .10, red, .85, .03); gold(cube, s * 1.30, 1.0, -14.62, .44, .05, .05); for (let i = 0; i < 5; i++) place(tube, s * (1.13 + i * .085), 1.36, -14.66, .035, 1.84, .03, 0, K.PLAIN, i % 2 ? C(0xa32633) : red, .85, 0, .03); // curtains drawn to the sides
    }
    flat(0, TOP + .02, mid, 2 * IN, .05, len, C(0x5b3420)); for (let i = 0; i < 6; i++) flat(0, TOP - .04, END + .55 + i * 1.1, 2 * IN, .10, .10, C(0x7a4a2a), .7);
    flat(0, (Y0 + TOP) / 2, END + .02, 2 * IN, TOP - Y0, .05, C(0x5e1220), .85, .03); gold(cube, 0, TOP - .14, -14.7, 2 * IN, .16, .10); for (let i = 0; i < 21; i++) gold(cone, -1.5 + i * .15, TOP - .26, -14.66, .04, .09, .02, 0, Math.PI);
    for (const z of [-11.3, -13.2]) { rod([0, TOP, z], [0, TOP - .24, z], .008, K.PLAIN, GOLD, .3, .8); gold(KALASH, 0, TOP - .42, z, .18, .20, .18); for (let q = 0; q < 6; q++) lamp(Math.cos(q * 1.047) * .13, TOP - .38, z + Math.sin(q * 1.047) * .13, .022, 4); }
    rod([.42, 2.14, HALL - .3], [.42, 1.62, HALL - .3], .008, K.PLAIN, GOLD, .3, .8); gold(bud, .42, 1.5, HALL - .3, .09, .14, .09); gold(ring, .42, 1.5, HALL - .3, .09, .09, .09, 0, Math.PI / 2); // bell by the door
    // altar: two steps, a lotus seat, an arch of light
    const A = Y0 + .06, L = A + .27, bz = MURTI - .34, cy = L + .95;
    place(cube, 0, A + .07, MURTI, 2.0, .14, 1.25, 0, K.FLOOR, C(0xd8cbb4), .3); gold(cube, 0, A + .145, MURTI, 2.02, .02, 1.27); place(cube, 0, A + .20, MURTI - .05, 1.3, .12, .86, 0, K.FLOOR, C(0x7d2a2a), .35); gold(cube, 0, A + .265, MURTI - .05, 1.32, .02, .88);
    for (const [n, r, yy, tilt, s] of [[14, .30, .05, 1.0, 1], [12, .25, .09, .6, .9]]) for (let i = 0; i < n; i++) { const a = (i + (n === 12 ? .5 : 0)) / n * 6.283; place(petal, Math.sin(a) * r, L + yy, MURTI + Math.cos(a) * r, .065 * s, .12 * s, .022, a, K.PLAIN, C(n === 14 ? 0xe58aa6 : 0xf3b3c6), .6, 0, .05, tilt); }
    gold(tube, 0, L + .06, MURTI, .27, .10, .27); gold(hoop, 0, cy, bz, .62, .62, .9); gold(hoop, 0, cy, bz, .50, .50, .6); place(tube, 0, cy, bz - .06, .60, .02, .60, 0, K.PLAIN, C(0xb5321f), .7, 0, .14, Math.PI / 2);
    for (let i = 0; i < 30; i++) { const a = -2.2 + i / 29 * 4.4; gold(cone, Math.sin(a) * .70, cy + Math.cos(a) * .70, bz, .045, .16, .02, 0, 0, -a); if (i % 3 === 0) lamp(Math.sin(a) * .56, cy + Math.cos(a) * .56, bz + .03, .014, 3); }
    for (const s of [-1, 1]) {
      const px = s * .78, pz = MURTI + .42; gold(tube, s * .52, L + .24, bz, .045, .60, .045); gold(KALASH, s * .52, L + .50, bz, .16, .18, .16);
      gold(KALASH, px, A + .14, pz, .22, .28, .22); place(ball, px, A + .47, pz, .075, .08, .075, 0, K.PLAIN, C(0x7a5a2c), .8); for (let q = 0; q < 5; q++) place(petal, px + Math.cos(q * 1.257) * .07, A + .42, pz + Math.sin(q * 1.257) * .07, .03, .08, .012, -q * 1.257 + 1.57, K.PLAIN, C(0x3b7a33), .6, 0, 0, .5); // coconut on a brass pot
    }
    for (let i = 0; i < 9; i++) { const x = (i - 4) * .20; gold(tube, x, A + .165, MURTI + .57, .045, .03, .045); lamp(x, A + .205, MURTI + .57, .017, 5); }
    for (let i = 0; i < 34; i++) { const a = i * 2.4, r = .03 + (i % 7) * .032; place(bead, (i % 2 ? .52 : -.52) + Math.cos(a) * r, A + .295 + (.2 - r) * .12, MURTI + .22 + Math.sin(a) * r * .7, .032, .022, .032, 0, K.PLAIN, C([0xf08a1c, 0xf6d34a, 0xe23e57, 0xffffff][i % 4]), .8, 0, .03); } // flowers
    const pen = put; idolParts = []; put = (g, m, d) => { idolParts.push([g, m, d]); pen(g, m, d); }; murti(L + .11); put = pen; figureY = L + .11;
  }

  // Krishna, standing with one foot crossed, playing the flute. One unit is the height of the figure.
  function murti(y) {
    const S = 1.42, M = new THREE.Matrix4().compose(new THREE.Vector3(0, y, MURTI), new THREE.Quaternion(), new THREE.Vector3(S, S, S)), on = (m) => new THREE.Matrix4().multiplyMatrices(M, m);
    const skin = C(0x7893c4), cloth = C(0xf0ad2a), red = C(0xc33a1c), hair = C(0x0d0a0c), ruby = C(0xb3122c), pearl = C(0xf4efe2);
    const at = (geo, p, s, color, rough = .4, metal = 0, emi = .05, rot = [0, 0, 0]) => put(geo, on(new THREE.Matrix4().compose(v(p), new THREE.Quaternion().setFromEuler(new THREE.Euler(...rot)), v(s))), { kind: metal ? K.PLAIN : K.SKIN, color, rough, metal, emi, seed });
    const b = (x, y, z, r, s = r, t = r) => ['b', x, y, z, r, s, t], l = (p, q, r0, r1) => ['l', p, q, r0, r1];
    const mould = (color, rough, parts, h, k, emi = .20) => {
      const d = { kind: K.SKIN, color, rough, metal: 0, emi, seed };
      if (sculpt) put(sculpt(parts, LITE ? h * 1.5 : h, k), M, d);
      else parts.forEach((p) => { if (p[0] === 'b') at(fine, p.slice(1, 4), p.slice(4), color, rough); else put(tube, on(between(p[1], p[2], p[3])), d); });
    };
    const gem = (p, s, c = GOLD, m = .35) => at(bead, p, [s, s, s], c, .25, m, .2), [hx, hy, hz] = [.004, .795, .012];
    const sR = [-.106, .676, .002], eR = [-.176, .575, .040], wR = [-.190, .698, .088], sL = [.104, .676, .002], eL = [.142, .560, .060], wL = [-.062, .692, .116], aL = [.044, .100, -.002], aR = [.074, .110, .062];
    mould(skin, .34, [ // body, neck and arms
      b(-.004, .640, 0, .088, .062, .052), b(-.036, .652, .026, .040, .032, .026), b(.032, .652, .026, .040, .032, .026), b(0, .570, .004, .066, .070, .046), b(.010, .505, .006, .064, .050, .046), l([-.090, .682, -.004], [.086, .682, -.004], .030, .030), l([0, .68, 0], [hx, .755, .006], .030, .026),
      b(-.104, .676, 0, .036, .036, .034), l(sR, eR, .029, .023), l(eR, wR, .023, .015), b(...eR, .024), b(-.190, .718, .092, .016, .022, .012),
      b(.102, .676, 0, .036, .036, .034), l(sL, eL, .029, .023), l(eL, wL, .023, .014), b(...eL, .024), b(-.080, .708, .112, .018, .020, .012)], .0085, .010);
    mould(skin, .34, [ // face
      b(hx, hy, hz - .006, .050, .058, .056), b(hx, hy - .030, hz + .016, .038, .034, .038), b(hx, hy - .057, hz + .034, .014, .011, .012), b(hx - .023, hy - .020, hz + .034, .016, .015, .014), b(hx + .023, hy - .020, hz + .034, .016, .015, .014),
      l([hx, hy + .008, hz + .050], [hx, hy - .014, hz + .060], .0045, .0070), b(hx, hy - .017, hz + .058, .0088, .0052, .0068), b(hx - .053, hy - .008, hz - .004, .006, .017, .010), b(hx + .053, hy - .008, hz - .004, .006, .017, .010)], .0052, .0042);
    for (const s of [-1, 1]) { // half-closed eyes and brows
      const x = hx + s * .0195; at(fine, [x, hy + .004, hz + .0445], [.0125, .0062, .0075], C(0xf2ece0), .3, 0, .12); at(fine, [x, hy + .0025, hz + .0505], [.0052, .0048, .003], C(0x140a08), .1); at(fine, [x, hy + .0085, hz + .0450], [.0138, .0040, .0088], skin, .4, 0, .08, [0, 0, -s * .06]);
      at(fine, [x + s * .001, hy + .0195, hz + .0465], [.0150, .0020, .004], hair, .6, 0, 0, [0, 0, -s * .14]); at(fine, [hx + s * .0055, hy + .036, hz + .0475], [.0018, .0150, .0030], C(0xf6e2b0), .5, 0, .2);
    }
    at(fine, [hx, hy - .0335, hz + .0505], [.0125, .0042, .0060], C(0xb5485a), .35, 0, .10); at(fine, [hx, hy - .0385, hz + .0490], [.0095, .0042, .0060], C(0xc25a6a), .35, 0, .10); at(ball, [hx, hy + .024, hz + .0505], [.0032, .0032, .002], C(0xd42a2a), .5, 0, .2);
    mould(hair, .45, [b(hx, hy + .020, hz - .020, .056, .056, .054), b(hx - .052, hy - .020, hz - .022, .020, .038, .026), b(hx + .052, hy - .020, hz - .022, .020, .038, .026), b(-.062, .725, -.026, .026, .030, .024), b(.064, .725, -.026, .026, .030, .024), b(-.078, .690, -.030, .024, .026, .020), b(.080, .690, -.030, .024, .026, .020), b(0, .720, -.046, .060, .070, .022), b(-.034, hy + .050, hz + .022, .020, .012, .016), b(.040, hy + .050, hz + .022, .020, .012, .016)], .008, .006, .02);
    mould(cloth, .55, [ // the yellow dhoti
      b(.012, .462, .002, .084, .050, .060), l([.050, .455, 0], [.052, .250, .010], .062, .045), l([.052, .250, .008], [.046, .085, -.002], .045, .038), l([-.030, .455, .006], [-.030, .262, .062], .062, .044), l([-.030, .262, .060], [.072, .100, .062], .044, .034), l([.008, .450, .040], [.012, .180, .066], .030, .022), l([.030, .44, .046], [.044, .150, .060], .018, .020), b(.010, .30, .03, .05, .10, .035)], .0085, .010, .07);
    mould(skin, .34, [l(aL, [.042, .040, -.004], .022, .018), b(.040, .016, .016, .021, .014, .044), b(.040, .022, -.010, .019, .020, .022), l(aR, [.092, .052, .056], .022, .018), b(.098, .030, .064, .020, .030, .018), b(.100, .010, .074, .016, .012, .016)], .0065, .007); // feet
    mould(red, .6, [ // sash and shawl
      l([-.078, .488, .020], [.096, .470, .030], .022, .022), l([-.072, .486, -.03], [.092, .470, -.03], .022, .022), l([.092, .470, .036], [.112, .300, .046], .020, .028), l([.112, .300, .046], [.118, .200, .040], .028, .020), l([-.078, .480, .03], [-.100, .330, .040], .016, .022),
      l([.112, .706, .004], [.050, .640, .050], .020, .022), l([.050, .640, .050], [-.060, .520, .048], .022, .016), l([.112, .706, 0], [.126, .600, -.040], .022, .030), l([.126, .600, -.040], [.140, .380, -.046], .030, .038), l([.140, .380, -.046], [.146, .270, -.040], .038, .026)], .0085, .008, .07);
    for (let s = 0; s < 5; s++) at(fine, [.004 + s * .009, .115 + s * .004, .078 - s * .001], [.0035, .055, .006], GOLD, .4, .6); // pleats
    // gold: crown, earrings, necklaces, belt, bangles and anklets
    at(CROWN, [hx, hy + .040, hz - .012], [.094, .165, .094], GOLD, .3, .35, .24, [-.10, 0, 0]); at(ring, [hx, hy + .040, hz - .010], [.057, .060, .10], GOLD, .3, .35, .24, [Math.PI / 2 - .12, 0, 0]);
    for (let i = -3; i <= 3; i++) gem([hx + Math.sin(i * .36) * .060, hy + .050 - Math.abs(i) * .002, hz - .010 + Math.cos(i * .36) * .060], i % 2 ? .0055 : .0075, i % 2 ? pearl : ruby, i % 2 ? 0 : .3);
    for (const s of [-1, 1]) { gem([hx + s * .058, hy - .030, hz + .004], .0105); gem([hx + s * .058, hy - .046, hz + .004], .0070, ruby, .3); gem([hx + s * .058, hy - .057, hz + .004], .0045); }
    const chain = (n, w, y0, drop, z, s, cols) => { for (let i = 0; i <= n; i++) { const u = i / n * 2 - 1, q = 1 - u * u, body = .050 * Math.sqrt(Math.max(0, 1 - (u * w / .10) ** 2)), c = cols[i % cols.length]; gem([u * w, y0 - drop * q, z * q + body * .55 * (1 - q) + .012], s, c, c === GOLD ? .35 : 0); } };
    chain(18, .050, .712, .040, .046, .0062, [GOLD]); chain(22, .064, .708, .078, .058, .0062, [GOLD, pearl]); gem([0, .622, .068], .012, ruby, .3);
    for (let i = 0; i <= 46; i++) { // the long garland of forest flowers: down both sides and round in front of the knees
      const u = i / 23 - 1, k = Math.abs(u), low = k < .42, a = k / .42 * Math.PI / 2, x = low ? .086 * Math.sin(a) : .086 - .030 * Math.max(0, (k - .75) / .25) ** 2, yy = low ? .375 - .085 * Math.cos(a) : .375 + .325 * (k - .42) / .58;
      at(ball, [Math.sign(u) * x + .006, yy, yy < .5 ? .084 + (low ? .016 * Math.cos(a) : 0) : .084 - .052 * ((yy - .5) / .2) ** 2], [.0125, .0115, .0100], C([0xffffff, 0xf08a1c, 0xe23e57, 0x3f8a3a][i % 4]), .75, 0, .12);
    }
    for (let i = 0; i < 26; i++) { const a = i / 26 * 6.283, r = i % 4 === 1; gem([.012 + Math.sin(a) * .086, .486 - Math.sin(a) * .006, .002 + Math.cos(a) * .062], i % 2 ? .0075 : .0055, r ? ruby : GOLD, r ? .3 : .35); }
    const cuff = (p, q, t, r) => { const a = v(p), c = v(q), dir = c.clone().sub(a).normalize(); put(ring, on(new THREE.Matrix4().compose(a.lerp(c, t), new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 0, 1), dir), new THREE.Vector3(r, r, r * 1.5))), { kind: K.PLAIN, color: GOLD, rough: .3, metal: .35, emi: .22, seed }); };
    cuff(sR, eR, .45, .029); cuff(sL, eL, .45, .029); for (const t of [.74, .84]) { cuff(eR, wR, t, .0185); cuff(eL, wL, t + .04, .0180); } cuff(aL, [.042, .040, -.004], .55, .022); cuff(aR, [.092, .052, .056], .6, .022);
    const F0 = [.060, .7565, .082], F1 = [-.330, .7265, .104]; // the flute, with its tassel
    put(tube, on(between(F0, F1, .0078)), { kind: K.PLAIN, color: C(0xe0a94a), rough: .3, metal: .5, emi: .08, seed }); for (const t of [.02, .5, .97]) cuff(F0, F1, t, .009); gem([-.318, .707, .104], .006, ruby, .1); at(ball, [-.318, .681, .104], [.005, .022, .005], ruby, .7);
    for (let i = 0; i < 4; i++) { at(fine, [-.206 + i * .011, .742 + i * .001, .111], [.0048, .0062, .013], skin, .35, 0, .10); at(fine, [-.100 + i * .011, .749, .111], [.0048, .0062, .013], skin, .35, 0, .10); } // fingers
    const fx = hx - .030, fy = hy + .150, fz = hz + .022, fr = [0, 0, .34]; // peacock feather on the crown
    at(fine, [fx, fy, fz], [.030, .060, .004], C(0x1f7a3d), .6, 0, .10, fr); at(fine, [fx - .002, fy + .006, fz + .002], [.022, .036, .004], C(0xc9962c), .5, 0, .10, fr); at(fine, [fx - .002, fy + .004, fz + .004], [.015, .024, .004], C(0x1aa0b8), .4, 0, .12, fr); at(fine, [fx - .001, fy + .001, fz + .006], [.0085, .0135, .004], C(0x131a5c), .3, 0, .10, fr);
  }

  // the same Krishna for the temples of Indraprastha: he stands at the origin and is 1.42 high
  let idolParts = [], figureY = 0; function idol(pen) { const back = new THREE.Matrix4().makeTranslation(0, -figureY, -MURTI); for (const [g, m, d] of idolParts) pen(g, new THREE.Matrix4().multiplyMatrices(back, m), d); }

  // ---------------------------------------------------------------- putting it in the world
  const run = (fill, p, k, s) => { put = p; K = k; sculpt = s; fill(); };
  let basic = null, shrine = null;
  function simple(fill) { // for the original renderer: the same shapes in plain materials
    const sets = new Map(), g = new THREE.Group();
    run(fill, (geo, m, d) => { const key = geo.uuid + d.color.getHex() + d.kind + d.metal; if (!sets.has(key)) sets.set(key, { geo, d, list: [] }); sets.get(key).list.push(m); }, new Proxy({}, { get: (_, k) => k }), null);
    sets.forEach(({ geo, d, list }) => { const m = new THREE.InstancedMesh(geo, d.kind === 'LAMP' ? new THREE.MeshBasicMaterial({ color: d.color }) : new THREE.MeshStandardMaterial({ color: d.color, roughness: Math.max(.45, d.rough), metalness: d.metal * .4 }), list.length); list.forEach((q, i) => m.setMatrixAt(i, q)); m.frustumCulled = false; g.add(m); });
    return g;
  }
  function install() {
    (window._cityBuildingFootprints = window._cityBuildingFootprints || []).push(foot);
    const T = window.VyomaTrips, under = T.surface; T.surface = (x, z) => height(x, z) ?? under(x, z);
    basic = new THREE.Group(); basic.add(simple(outside), simple(inside)); localWorldGroup.add(basic);
    const cv = document.createElement('canvas'); cv.width = 1024; cv.height = 112; const c = cv.getContext('2d'), g = c.createLinearGradient(0, 0, 0, 112); // the name over the porch
    g.addColorStop(0, '#6d1a22'); g.addColorStop(1, '#4a1017'); c.fillStyle = g; c.fillRect(0, 0, 1024, 112); c.strokeStyle = '#d9a441'; c.lineWidth = 7; c.strokeRect(8, 8, 1008, 96); c.fillStyle = '#f2cf7a'; c.font = 'bold 60px Georgia, serif'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText('SRI KRISHNA TEMPLE', 512, 59);
    const tex = new THREE.CanvasTexture(cv); tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 4;
    const board = new THREE.Mesh(new THREE.PlaneGeometry(2.1, .23), new THREE.MeshBasicMaterial({ map: tex, color: 0xc8c8c8 })); board.position.set(0, TOP + .16, -9.06); localWorldGroup.add(board);
    const pic = new THREE.TextureLoader().load('krishna.png'); pic.colorSpace = THREE.SRGBColorSpace; const mat = new THREE.MeshBasicMaterial({ map: pic, color: 0xd0d0d0 }), plane = new THREE.PlaneGeometry(.66, .84); // the paintings from the old temples
    for (const s of [-1, 1]) for (const z of [-11.35, -12.55]) { const m = new THREE.Mesh(plane, mat); m.position.set(s * (IN - .105), 1.42, z); m.rotation.y = -s * Math.PI / 2; localWorldGroup.add(m); }
  }
  function bake(kinds, Batch, addMesh, bulbs, mat, clay) {
    if (basic) { localWorldGroup.remove(basic); basic = null; }
    lights.length = 0;
    const mould = (parts, h, k) => { const r = clay.melt(parts.map((p) => p[0] === 'b' ? clay.ball('', ...p.slice(1)) : clay.limb('', ...p.slice(1))), h, k), g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(r.pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(r.nrm, 3)); g.setIndex(r.ix); return g; };
    const small = new Set([bead, ball, bud, cone, vault, petal]), big = new Batch(), trim = new Batch(), room = new Batch(); // the small carvings cast no shadow of their own
    run(outside, (geo, m, d) => (small.has(geo) ? trim : big).add(geo, m, d), kinds, mould); run(inside, (geo, m, d) => room.add(geo, m, d), kinds, mould);
    addMesh(big, mat, true, 'vyTemple'); addMesh(trim, mat, false, 'vyTempleTrim'); shrine = addMesh(room, mat, false, 'vyShrine');
    lights.forEach((l) => bulbs.push([...l, 1]));
  }
  const within = (x, z, m) => Math.abs(x) < X0 + m && z > BACK - m && z < FOOT + m;
  function hold(o) { // someone on foot who meets a wall stays outside, or inside if they were in
    if (!within(o.x, o.z, .1) || foot.open(o.x, o.z - foot.z)) { if (within(o.x, o.z, 2)) o._shrine = [o.x, o.z]; return; }
    const p = o._shrine; if (p && Math.hypot(p[0] - o.x, p[1] - o.z) < .6) { o.x = p[0]; o.z = p[1]; } else if (X0 - Math.abs(o.x) < Math.min(FOOT - o.z, o.z - BACK)) o.x = Math.sign(o.x || 1) * (X0 + .15); else o.z = FOOT - o.z < o.z - BACK ? FOOT + .15 : BACK - .15;
    o.vx *= -1; o.vz *= -1;
  }
  const update = () => { if (shrine) shrine.visible = Math.hypot(walkX, walkZ - HALL) < 26 && walkZ > END - 4; }; // the hall is drawn only where its door can be seen
  function visit() { visitSpot(0, 1.2, 'Temple'); walkPitch = .36; }
  window.VyomaTemple = { idol, install, bake, update, hold, blocked: (x, z) => within(x, z, .2), visit, height, foot, hall: [0, (HALL + END) / 2, 2 * IN, HALL - END] };
})();
