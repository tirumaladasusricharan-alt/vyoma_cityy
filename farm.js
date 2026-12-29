// Vyoma's farmland, just inside the south and west walls: grains, pulses, vegetables, fruit trees, spices and flowers.
// Every kind grows in a bed of its own with a name board. Plants are only drawn near the visitor.
(() => {
  'use strict';
  const PHONE = Math.min(window.innerWidth, window.innerHeight) <= 600 || matchMedia('(pointer: coarse)').matches;
  const FAR = PHONE ? 34 : 58, GY = .06;
  let seed = 7; const rnd = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; }, any = (a, b) => a + rnd() * (b - a);

  // ---------------------------------------------------------------- one plant, built from a few simple parts
  function Plant() {
    const p = [], n = [], c = [], ix = [], col = new THREE.Color();
    const vert = (x, y, z, nx, ny, nz, hex, k = 1) => { col.set(hex); p.push(x, y, z); const l = Math.hypot(nx, ny, nz) || 1; n.push(nx / l, ny / l, nz / l); c.push(col.r * k, col.g * k, col.b * k); return p.length / 3 - 1; };
    const o = {
      // a blade or leaf from a point: turned to a, leaning out by len, rising by up, its tip falling by drop
      leaf(x, y, z, a, len, w, up, drop, hex) {
        const s = Math.sin(a), k = Math.cos(a), q = w / 2, v = any(.8, 1.15), N = [s * .5, .9, k * .5];
        const i = vert(x - k * q * .4, y, z + s * q * .4, ...N, hex, v * .62), j = vert(x + k * q * .4, y, z - s * q * .4, ...N, hex, v * .62), mx = x + s * len * .5, mz = z + k * len * .5;
        const l = vert(mx - k * q, y + up, mz + s * q, ...N, hex, v), r = vert(mx + k * q, y + up, mz - s * q, ...N, hex, v), t = vert(x + s * len, y + up - drop, z + k * len, ...N, hex, v * 1.12);
        ix.push(i, j, l, j, r, l, l, r, t);
      },
      blob(x, y, z, a, b, d, hex, det = 1, rough = 0) {
        const g = new THREE.IcosahedronGeometry(1, PHONE ? Math.max(0, det - 1) : det), q = g.attributes.position, k0 = p.length / 3;
        for (let i = 0; i < q.count; i++) { const X = q.getX(i), Y = q.getY(i), Z = q.getZ(i), f = 1 + rough * Math.sin(X * 9 + Y * 7) * Math.cos(Z * 8 + Y * 5); vert(x + X * a * f, y + Y * b * f, z + Z * d * f, X / a, Y / b, Z / d, hex, .82 + .22 * Y); ix.push(k0 + i); }
        g.dispose();
      },
      stem(A, B, r0, r1, hex, sides = 5) {
        const d = new THREE.Vector3(B[0] - A[0], B[1] - A[1], B[2] - A[2]), L = d.length(); d.normalize();
        const u = new THREE.Vector3(Math.abs(d.y) > .9 ? 1 : 0, Math.abs(d.y) > .9 ? 0 : 1, 0).cross(d).normalize(), w = new THREE.Vector3().crossVectors(d, u), k = p.length / 3;
        for (let i = 0; i <= sides; i++) { const t = i / sides * 6.2832, x = Math.cos(t) * u.x + Math.sin(t) * w.x, y = Math.cos(t) * u.y + Math.sin(t) * w.y, z = Math.cos(t) * u.z + Math.sin(t) * w.z; vert(A[0] + x * r0, A[1] + y * r0, A[2] + z * r0, x, y, z, hex, .8); vert(A[0] + d.x * L + x * r1, A[1] + d.y * L + y * r1, A[2] + d.z * L + z * r1, x, y, z, hex); if (i < sides) { const q = k + i * 2; ix.push(q, q + 2, q + 1, q + 1, q + 2, q + 3); } }
      },
      // leaves scattered over a rounded crown, lit like one soft shape
      crown(x, y, z, a, b, d, count, size, hexes, long = 1.5) {
        const k0 = c.length, core = a < .5 ? .6 : .74; o.blob(x, y, z, a * core, b * core, d * core, hexes[hexes.length - 1], 1, .1); for (let i = k0; i < c.length; i++) c[i] *= .45;
        for (let i = 0; i < count; i++) {
          if (PHONE && i % 2) continue; const v = any(-1, 1), t = any(0, 6.2832), r = Math.sqrt(1 - v * v), X = r * Math.cos(t), Y = v * .96 + .04, Z = r * Math.sin(t), f = any(.78, 1.06), cx = x + X * a * f, cy = y + Y * b * f, cz = z + Z * d * f;
          const A = new THREE.Vector3(any(-1, 1), any(-1, .5), any(-1, 1)).normalize(), B = new THREE.Vector3(X, Y + .2, Z).cross(A).normalize(), s = size * any(.75, 1.25), hex = hexes[(rnd() * hexes.length) | 0], k = (.62 + .38 * (Y * .5 + .5)) * any(.85, 1.15), N = [X, Y + .35, Z];
          const q = vert(cx - A.x * s * long * .5, cy - A.y * s * long * .5, cz - A.z * s * long * .5, ...N, hex, k * .8), l = vert(cx + B.x * s * .5, cy + B.y * s * .5, cz + B.z * s * .5, ...N, hex, k), m = vert(cx - B.x * s * .5, cy - B.y * s * .5, cz - B.z * s * .5, ...N, hex, k), e = vert(cx + A.x * s * long * .5, cy + A.y * s * long * .5, cz + A.z * s * long * .5, ...N, hex, k * 1.1);
          ix.push(q, l, m, m, l, e);
        }
      },
      done() { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(n, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(c, 3)); g.setIndex(ix); g.computeBoundingSphere(); return g; }
    };
    return o;
  }

  // ---------------------------------------------------------------- shapes of plants (heights in city units: a grown-up is a little under 1)
  const G1 = 0x5f9440, G2 = 0x3f7a34, G3 = 0x2f6430, BARK = 0x6b5238;
  const cereal = ({ h = .5, stems = 5, hex = 0xc9a24a, leafHex = hex, ear = 'spike', earHex = 0xd9b45a, spread = .09, w = .022 }) => (P) => {
    for (let i = 0; i < stems; i++) {
      const a = i * 2.4 + any(-.3, .3), r = spread * Math.sqrt((i + .4) / stems), x = Math.sin(a) * r, z = Math.cos(a) * r, H = h * any(.86, 1.08), tx = x + Math.sin(a) * H * .13, tz = z + Math.cos(a) * H * .13;
      P.stem([x, 0, z], [tx, H, tz], .007, .005, hex, 3); P.leaf(x, H * .25, z, a + 1, H * .5, w, H * .25, H * .12, leafHex); P.leaf(x, H * .5, z, a + 3.6, H * .42, w, H * .2, H * .1, leafHex);
      if (ear === 'spike') { P.blob(tx, H + .035, tz, .014, .055, .014, earHex, 0); for (let k = 0; k < 2; k++) P.leaf(tx, H + .05, tz, a + k * 3, .05, .008, .05, -.03, earHex); }
      else if (ear === 'droop') for (let k = 0; k < 3; k++) P.leaf(tx, H - .02, tz, a + (k - 1) * .5, .17, .02, .03, .13, earHex);
      else if (ear === 'club') P.blob(tx, H + .07, tz, .024, .1, .024, earHex, 0);
      else if (ear === 'head') P.blob(tx, H + .05, tz, .032, .07, .032, earHex, 0);
      else if (ear === 'finger') for (let k = 0; k < 4; k++) P.leaf(tx, H, tz, a + k * 1.57, .06, .02, .06, .02, earHex);
      else if (ear === 'oat') for (let k = 0; k < 4; k++) P.blob(tx + Math.sin(a + k * 1.6) * .035, H + .05 - k * .025, tz + Math.cos(a + k * 1.6) * .035, .011, .026, .011, earHex, 0);
    }
  };
  const maize = (P) => { P.stem([0, 0, 0], [.01, 1.12, 0], .02, .01, 0x7da048); for (let k = 0; k < 8; k++) P.leaf(0, .12 + k * .11, 0, k * 3.3 + .2, .5 - k * .02, .062, .15, .13, k % 2 ? 0x5e9a3a : 0x6da544); for (const s of [-1, 1]) { P.blob(s * .038, .52 + s * .05, .01, .026, .085, .026, 0xe8c547, 1); P.leaf(s * .03, .44 + s * .05, .01, s * 1.57, .07, .05, .13, -.03, 0x8bb85a); } for (let k = 0; k < 5; k++) P.leaf(.01, 1.1, 0, k * 1.26, .1, .012, .11, .02, 0xcbb26a); };
  const cane = (P) => { for (let i = 0; i < 5; i++) { const a = i * 2.4, r = .06, x = Math.sin(a) * r, z = Math.cos(a) * r, H = any(1.15, 1.4); P.stem([x, 0, z], [x * 1.9, H, z * 1.9], .02, .017, i % 2 ? 0x9aa24a : 0x8a6f4a); for (let k = 0; k < 4; k++) P.leaf(x * 1.8, H - k * .12, z * 1.8, a + k * 1.7, .55, .04, .27, .22, 0x6ba343); } };
  // rosettes: cabbages, root vegetables, leaf greens
  const rosette = ({ leaves = 8, len = .2, w = .09, up = .09, drop = .03, hex = G1, heart, root, hearts = .07, rise = 0 }) => (P) => {
    if (root) P.blob(0, root[2] ?? .012, 0, root[0], root[1], root[0], root[3], 1);
    for (let i = 0; i < leaves; i++) P.leaf(0, .01 + rise * (i / leaves), 0, i * 2.4, len * any(.85, 1.1), w, up * any(.85, 1.15), drop, Array.isArray(hex) ? hex[i % hex.length] : hex);
    if (heart) P.blob(0, hearts * .85, 0, hearts, hearts * .9, hearts, heart[0], 1, heart[1] || .03);
  };
  // bushes that carry something: tomatoes, chillies, cotton, pulses, flowers
  const bush = ({ h = .4, r = .14, leaves = 34, size = .06, hexes = [G1, G2], long = 1.5, fruit, stake }) => (P) => {
    P.stem([0, 0, 0], [0, h * .6, 0], .014, .008, 0x6f7f45, 4); if (stake) P.stem([.02, 0, .02], [.02, h + .12, .02], .008, .008, 0xa98758, 3);
    P.crown(0, h * .58, 0, r, h * .42, r, leaves, size, hexes, long);
    if (fruit) { const [n, a, b, hex, top] = fruit; for (let i = 0; i < n; i++) { const t = i * 2.4 + .4, q = top ? Math.sqrt((i + .5) / n) * .8 : .98; P.blob(Math.sin(t) * r * q, top ? h * (1 - q * q * .22) + b * .4 : h * (.28 + .5 * ((i * .618) % 1)), Math.cos(t) * r * q, a, b, a, Array.isArray(hex) ? hex[i % hex.length] : hex, 0); } }
  };
  // climbers on a bamboo frame, fruit hanging below
  const climber = ({ hexes = [G1, G2], fruit, h = .85 }) => (P) => {
    for (const x of [-.28, .28]) P.stem([x, 0, 0], [x, h, 0], .012, .01, 0xa98758, 4); P.stem([-.32, h, 0], [.32, h, 0], .01, .01, 0xa98758, 4); P.stem([0, 0, 0], [.05, h, 0], .009, .006, 0x6f7f45, 3);
    P.crown(0, h * .66, 0, .3, h * .36, .1, 96, .085, hexes, 1.1);
    const [n, a, b, hex] = fruit; for (let i = 0; i < n; i++) P.blob(-.25 + .5 * ((i * .618) % 1), h * (.28 + .42 * ((i * .38) % 1)), (i % 2 ? 1 : -1) * .1, a, b, a, Array.isArray(hex) ? hex[i % hex.length] : hex, 1);
  };
  // vines along the ground with something big lying between the leaves
  const creeper = ({ hexes = [G1, G2], a = .1, b = .08, hex, stripe }) => (P) => { for (let i = 0; i < 13; i++) { const t = i * 2.4, r = .055 * Math.sqrt(i) + .05; P.leaf(Math.sin(t) * r, .015, Math.cos(t) * r, t, .12, .11, .06, .02, hexes[i % hexes.length]); } P.blob(.06, b * .9, .05, a, b, a, hex, 2, stripe || 0); };
  const tree = ({ h = 2.4, r = .85, hexes = [G1, G2, G3], leaves = 230, size = .15, long = 1.6, fruit, low = .45, trunk = .07, bark = BARK, flat = .8 }) => (P) => {
    const t = h * low, cy = h - r * flat; P.stem([0, -.05, 0], [.03, t, 0], trunk * 1.25, trunk * .8, bark, 7);
    for (let i = 0; i < 4; i++) { const a = i * 1.57 + .4; P.stem([.03, t * .92, 0], [.03 + Math.sin(a) * r * .55, cy + .1, Math.cos(a) * r * .55], trunk * .55, trunk * .2, bark, 5); }
    P.crown(.03, cy, 0, r, r * flat, r, leaves, size, hexes, long);
    if (fruit) { const [n, a, b, hex] = fruit; for (let i = 0; i < n; i++) { const q = i * 2.4, v = -.75 + 1.25 * ((i * .618) % 1), s = Math.sqrt(1 - v * v) * 1.02; P.blob(.03 + Math.sin(q) * s * r, cy + v * r * flat - b * .5, Math.cos(q) * s * r, a, b, a, Array.isArray(hex) ? hex[i % hex.length] : hex, 1); } }
  };
  const palm = ({ h = 3, fronds = 12, len = 1.15, w = .2, hex = 0x5c9440, fruit, trunk = .075, bark = 0x8a7358, lean = .16, up = .34, drop = .75, strips = 5 }) => (P) => {
    P.stem([0, -.05, 0], [lean * .4, h * .55, 0], trunk * 1.2, trunk, bark, 7); P.stem([lean * .4, h * .55, 0], [lean, h, 0], trunk, trunk * .75, bark, 7);
    for (let i = 0; i < fronds; i++) { const a = i * 2.4, u = up * (1 - i / fronds * .9); if (strips < 2) { P.leaf(lean, h - .03, 0, a, len, w, u, drop * (.5 + i / fronds * .5), hex); continue; } for (let k = 0; k < strips; k++) { const s = (k / (strips - 1) - .5) * .5; P.leaf(lean, h - .03, 0, a + s, len * (1 - Math.abs(s) * .7), w * .45, u * (1 - Math.abs(s) * .3), drop * (.45 + i / fronds * .55) + Math.abs(s) * .1, hex); } }
    if (fruit) { const [n, a, b, hexes, hang] = fruit; for (let i = 0; i < n; i++) { const t = i * 2.4, q = hang ? .07 : trunk + a * .6; P.blob(lean + Math.sin(t) * q + (hang ? .13 : 0), h - .14 - (hang ? (i / n) * .42 : (i % 3) * a), Math.cos(t) * q, a, b, a, hexes[i % hexes.length], 1); } }
  };
  const pineapple = (P) => { for (let i = 0; i < 14; i++) P.leaf(0, .02, 0, i * 2.4, .26, .035, .16, .03, i % 2 ? 0x6f9a5a : 0x87a868); P.stem([0, 0, 0], [0, .15, 0], .012, .012, 0x7d9a55, 4); P.blob(0, .22, 0, .05, .075, .05, 0xc98a2e, 1, .12); for (let i = 0; i < 7; i++) P.leaf(0, .28, 0, i * .9, .07, .02, .08, .01, 0x5f8f4d); };
  const dragon = (P) => { P.stem([0, 0, 0], [0, .72, 0], .035, .035, 0xa8a49a, 5); for (let i = 0; i < 11; i++) { const a = i * 2.4, x = Math.sin(a), z = Math.cos(a); P.stem([x * .03, .7, z * .03], [x * .18, .8, z * .18], .022, .024, 0x4c8f45, 3); P.stem([x * .18, .8, z * .18], [x * .31, .36 + (i % 3) * .07, z * .31], .024, .016, 0x58994c, 3); if (i % 2) P.blob(x * .32, .34 + (i % 3) * .07, z * .32, .042, .055, .042, 0xd8336f, 1, .12); } };
  const grapes = (P) => { for (const x of [-.34, .34]) P.stem([x, 0, 0], [x, .95, 0], .02, .018, 0x8a6f4f, 5); P.stem([-.4, .93, 0], [.4, .93, 0], .012, .012, 0x8a6f4f, 4); P.stem([0, 0, 0], [.04, .9, 0], .022, .014, 0x5c4632, 5); P.crown(0, .9, 0, .42, .13, .26, 70, .1, [G1, 0x6fa34b, G2], 1); for (let i = 0; i < 6; i++) { const x = -.32 + i * .13, z = (i % 2 ? 1 : -1) * .1; for (let k = 0; k < 5; k++) P.blob(x + (k % 2) * .03, .74 - k * .027, z + ((k * 7) % 3 - 1) * .018, .025, .025, .025, i % 2 ? 0x5a2b6e : 0x8fb24a, 0); } };
  const sunflower = (P) => { P.stem([0, 0, 0], [0, .86, .02], .014, .01, 0x6f9440, 5); for (let k = 0; k < 6; k++) P.leaf(0, .15 + k * .1, 0, k * 2.4, .2, .12, .05, .04, G1); P.blob(0, .88, .05, .068, .068, .02, 0x4a2f1c, 1); const n = 13; for (let i = 0; i < n; i++) { const a = i / n * 6.2832; P.stem([Math.sin(a) * .06, .88 + Math.cos(a) * .06, .055], [Math.sin(a) * .135, .88 + Math.cos(a) * .135, .06], .02, .004, 0xf2b61f, 3); } };
  const pole = (P) => { P.stem([0, 0, 0], [0, 1.2, 0], .035, .03, BARK, 6); P.crown(0, .66, 0, .12, .56, .12, 80, .075, [G3, G2], 1.3); for (let i = 0; i < 9; i++) { const a = i * 2.4; P.blob(Math.sin(a) * .12, .3 + i * .09, Math.cos(a) * .12, .012, .04, .012, i % 2 ? 0x3d5a2a : 0x9c2f24, 0); } };

  // ---------------------------------------------------------------- what grows here: [name, how it looks, distance between plants, soil]
  const WET = 'wet';
  const GRAIN = [
    ['Wheat', cereal({}), .24], ['Rice', cereal({ h: .42, stems: 6, hex: 0x86a846, ear: 'droop', earHex: 0xd3b654 }), .25, WET], ['Maize', maize, .42], ['Barley', cereal({ h: .42, hex: 0xd2b469, earHex: 0xe3c987, ear: 'droop' }), .24],
    ['Pearl Millet', cereal({ h: .8, stems: 3, hex: 0x7a9a45, ear: 'club', earHex: 0xa69a6a, w: .035 }), .3], ['Sorghum', cereal({ h: .9, stems: 2, hex: 0x7a9a45, ear: 'head', earHex: 0xb5643a, w: .05 }), .32], ['Finger Millet', cereal({ h: .4, hex: 0x7d9c48, ear: 'finger', earHex: 0x9a5a34 }), .25], ['Oats', cereal({ h: .52, hex: 0xb9ab62, ear: 'oat', earHex: 0xdccb8c }), .25]];
  const PULSE = [
    ['Chickpea', bush({ h: .26, r: .12, size: .035, hexes: [0x7ba25a, 0x668f4c], fruit: [6, .014, .02, 0xb9c47a] }), .27], ['Green Gram', bush({ h: .3, r: .12, fruit: [7, .009, .04, 0x3d4a24] }), .28], ['Black Gram', bush({ h: .28, r: .13, hexes: [G2, G3], fruit: [7, .009, .035, 0x2b2a22] }), .28], ['Pigeon Pea', bush({ h: .8, r: .2, leaves: 60, fruit: [12, .016, .04, [0xe3b630, 0x9fb05a]] }), .48],
    ['Groundnut', bush({ h: .2, r: .13, size: .05, hexes: [0x6ba34a, 0x558c3e], fruit: [4, .014, .012, 0xe6b93a] }), .28], ['Soybean', bush({ h: .36, r: .13, fruit: [8, .012, .035, 0xa9ac66] }), .28], ['Mustard', bush({ h: .5, r: .1, leaves: 18, size: .05, fruit: [16, .02, .02, 0xf0d02a, 1] }), .24], ['Sunflower', sunflower, .38],
    ['Sesame', bush({ h: .5, r: .08, leaves: 24, fruit: [8, .014, .024, 0xf0e2e6] }), .25], ['Cotton', bush({ h: .5, r: .16, fruit: [12, .03, .028, 0xf6f3ec] }), .36], ['Sugarcane', cane, .42], ['Jute', bush({ h: 1, r: .07, leaves: 40, long: 2 }), .22]];
  const VEG = [
    ['Tomato', bush({ h: .5, r: .15, stake: 1, fruit: [10, .03, .028, [0xd43a24, 0xe0592a, 0xa8b04a]] }), .36], ['Brinjal', bush({ h: .4, r: .16, size: .08, fruit: [6, .03, .055, 0x4b2359] }), .38], ['Lady Finger', bush({ h: .62, r: .12, size: .09, leaves: 24, fruit: [8, .012, .05, 0x7fa64a] }), .33], ['Chilli', bush({ h: .38, r: .13, fruit: [12, .008, .036, [0xcc2a1c, 0x4f8f38]] }), .3],
    ['Capsicum', bush({ h: .38, r: .14, fruit: [7, .032, .036, [0xd5331f, 0xeab52a, 0x4c8f3a]] }), .34], ['Cabbage', rosette({ leaves: 9, w: .15, hex: [0x8fb58a, 0x7da87d], heart: [0xb7d3a0] }), .38], ['Cauliflower', rosette({ leaves: 10, w: .12, len: .23, up: .13, hex: 0x7fa77c, heart: [0xf1ead6, .12] }), .38], ['Broccoli', rosette({ leaves: 9, w: .1, up: .12, hex: 0x6f9a72, heart: [0x3f7d46, .14], hearts: .065 }), .36],
    ['Lettuce', rosette({ leaves: 14, len: .15, w: .11, up: .08, hex: [0xa5cf62, 0x8dbf52] }), .28], ['Spinach', rosette({ leaves: 9, len: .15, w: .07, up: .1, hex: G2 }), .22], ['Carrot', rosette({ leaves: 10, len: .13, w: .035, up: .17, hex: 0x5f9c45, root: [.022, .025, .012, 0xe5761e] }), .19], ['Radish', rosette({ leaves: 7, len: .16, w: .06, up: .13, root: [.026, .028, .016, 0xe9dfe0] }), .2],
    ['Beetroot', rosette({ leaves: 7, len: .15, w: .06, up: .14, hex: [0x57803a, 0x7a2f45], root: [.04, .035, .016, 0x6e1c3c] }), .22], ['Onion', rosette({ leaves: 6, len: .07, w: .016, up: .25, drop: -.04, hex: 0x6a9c58, root: [.035, .032, .016, 0xa94a63] }), .19], ['Garlic', rosette({ leaves: 6, len: .1, w: .022, up: .2, hex: 0x86a86a, root: [.025, .026, .012, 0xeee6da] }), .18], ['Potato', bush({ h: .28, r: .15, size: .075, fruit: [3, .016, .012, 0xeee8f4, 1] }), .34],
    ['Sweet Potato', creeper({ hexes: [0x5a8f42, 0x6b5a5a], a: .045, b: .035, hex: 0xb0553f }), .32], ['Green Peas', climber({ h: .6, hexes: [0x86b45c, 0x6fa34b], fruit: [10, .012, .045, 0x8cc04c] }), .55], ['Beans', climber({ fruit: [14, .009, .07, 0x6fa83f] }), .58], ['Cucumber', climber({ fruit: [6, .024, .08, 0x3e7a34] }), .58],
    ['Bitter Gourd', climber({ fruit: [6, .028, .085, 0x7fb04a] }), .58], ['Bottle Gourd', climber({ fruit: [4, .045, .13, 0xa8c97c] }), .6], ['Ridge Gourd', climber({ fruit: [5, .026, .14, 0x55893c] }), .58], ['Pumpkin', creeper({ a: .13, b: .095, hex: 0xdb7a1f, stripe: .06 }), .44]];
  const SPICE = [
    ['Turmeric', rosette({ leaves: 7, len: .22, w: .1, up: .34, drop: .02, hex: 0x6aa346, root: [.03, .025, .01, 0xd98c1c] }), .32], ['Ginger', rosette({ leaves: 9, len: .16, w: .035, up: .3, hex: 0x73a650, root: [.032, .02, .01, 0xd2b07a] }), .26], ['Coriander', rosette({ leaves: 14, len: .12, w: .05, up: .11, hex: 0x6fb04a }), .18], ['Mint', bush({ h: .18, r: .1, size: .04, hexes: [0x4d9a52, 0x3d8446] }), .2],
    ['Curry Leaf', bush({ h: .75, r: .2, leaves: 70, size: .05, hexes: [G2, G3], long: 2 }), .5], ['Black Pepper', pole, .55], ['Cardamom', rosette({ leaves: 12, len: .25, w: .07, up: .42, hex: [G2, 0x4f8c42], root: [.03, .03, .02, 0x9cb56a] }), .42], ['Tulsi', bush({ h: .34, r: .11, size: .035, hexes: [0x587a4a, 0x6a5a72], fruit: [8, .009, .035, 0x7d5a8a, 1] }), .28],
    ['Marigold', bush({ h: .26, r: .11, size: .035, fruit: [9, .03, .022, [0xf08a1a, 0xf6b71e], 1] }), .25], ['Rose', bush({ h: .42, r: .13, size: .05, fruit: [8, .03, .026, [0xc81e3a, 0xe56a86, 0xf3e3dc], 1] }), .32], ['Jasmine', bush({ h: .36, r: .15, size: .045, hexes: [G2, G3], fruit: [18, .013, .013, 0xfbfaf2, 1] }), .32], ['Hibiscus', bush({ h: .5, r: .17, size: .07, hexes: [G2, G3], fruit: [7, .042, .028, [0xd8232f, 0xf07a3a], 1] }), .4]];
  const FRUIT = [
    ['Mango', tree({ h: 2.7, r: .98, hexes: [G2, G3, 0x4c8238], fruit: [16, .055, .075, [0xe8a52a, 0xd9712c, 0x86a83c]], long: 2.4 })], ['Banana', palm({ h: 1.35, fronds: 8, len: .95, w: .3, strips: 1, hex: 0x74ad48, bark: 0x9aa35c, lean: .05, up: .42, drop: .4, trunk: .085, fruit: [16, .028, .06, [0xe2c235, 0xa3b945], 1] })], ['Coconut', palm({ h: 3.4, fruit: [7, .085, .1, [0x7d9a3c, 0x9c6b35]] })], ['Papaya', palm({ h: 1.75, fronds: 10, len: .62, w: .3, strips: 1, hex: 0x67a046, bark: 0x9a9479, lean: .03, up: .2, drop: .22, trunk: .06, fruit: [9, .055, .085, [0x7fa63e, 0xe69a2c]] })],
    ['Guava', tree({ h: 1.9, r: .72, fruit: [13, .042, .045, 0xb5cf62] })], ['Pomegranate', tree({ h: 1.7, r: .68, size: .1, low: .3, fruit: [13, .048, .05, 0xb92c34] })], ['Orange', tree({ h: 1.9, r: .75, hexes: [G3, G2], flat: .9, fruit: [20, .045, .045, 0xf0861a] })], ['Lemon', tree({ h: 1.7, r: .66, hexes: [G2, G1], fruit: [18, .03, .038, 0xf2d93a] })],
    ['Apple', tree({ h: 2, r: .78, hexes: [G1, G2], fruit: [18, .042, .042, [0xc5202a, 0xd9503a]] })], ['Jackfruit', tree({ h: 2.8, r: .95, hexes: [G3, 0x2c5a2c], fruit: [7, .1, .15, 0x9aa23e], trunk: .1 })], ['Sapota', tree({ h: 2.1, r: .8, hexes: [G3, G2], fruit: [16, .036, .04, 0x8a5c34] })], ['Custard Apple', tree({ h: 1.7, r: .7, hexes: [0x78a85a, G1], fruit: [10, .05, .05, 0x9dc07c] })],
    ['Lychee', tree({ h: 2.1, r: .85, fruit: [30, .025, .027, 0xcf3340] })], ['Pear', tree({ h: 2.2, r: .7, flat: 1.15, fruit: [15, .038, .052, 0xc5cc56] })], ['Peach', tree({ h: 1.8, r: .75, hexes: [0x7ca852, G1], long: 2.6, fruit: [15, .042, .042, 0xf0966c] })], ['Plum', tree({ h: 1.8, r: .7, hexes: [0x6a4a52, 0x7a5560, G2], fruit: [18, .032, .035, 0x5c2348] })],
    ['Cherry', tree({ h: 2, r: .78, fruit: [34, .02, .02, 0xb3122a] })], ['Fig', tree({ h: 1.8, r: .8, size: .22, long: 1.1, fruit: [13, .032, .04, 0x6a3a5c] })], ['Amla', tree({ h: 2.1, r: .78, size: .07, leaves: 320, hexes: [0x86b05a, 0x6b9a48], fruit: [24, .022, .022, 0xc9d772] })], ['Tamarind', tree({ h: 2.7, r: 1, size: .08, leaves: 340, fruit: [18, .016, .065, 0x7a5234], trunk: .1 })],
    ['Star Fruit', tree({ h: 1.8, r: .7, fruit: [13, .03, .05, 0xe8c832] })], ['Avocado', tree({ h: 2.2, r: .82, hexes: [G3, G2], size: .19, fruit: [13, .04, .055, 0x37502a] })], ['Cashew', tree({ h: 1.9, r: .88, fruit: [13, .035, .05, [0xe0502a, 0xebb030]] })], ['Cocoa', tree({ h: 1.8, r: .72, hexes: [G2, 0x7a5a38], size: .18, fruit: [11, .035, .07, [0xa8472a, 0xd08a2c]] })]];
  const VINE = [['Grapes', grapes, .95], ['Watermelon', creeper({ a: .12, b: .1, hex: 0x3f7d3a }), .46], ['Muskmelon', creeper({ a: .085, b: .08, hex: 0xd8b46a }), .42], ['Pineapple', pineapple, .42], ['Dragon Fruit', dragon, .8], ['Strawberry', bush({ h: .13, r: .11, size: .07, long: 1, fruit: [7, .018, .022, 0xd4202c] }), .27], ['Blueberry', bush({ h: .42, r: .17, size: .05, fruit: [20, .015, .015, 0x35457f] }), .44], ['Passion Fruit', climber({ fruit: [8, .034, .036, 0x5d2a4f] }), .6]];
  const only = (list, ...names) => names.map(n => list.find(q => q[0] === n));

  // ---------------------------------------------------------------- the land: [x0, x1, z0, z1, beds across, beds down, crops]
  const LAND = [
    { x: [-39, -27], z: [35.1, 49], by: [2, 4], list: GRAIN, name: 'the grain fields' },
    { x: [-25, -13.5], z: [35.1, 49], by: [3, 4], list: PULSE, name: 'the pulse and oilseed fields' },
    { x: [13.5, 25], z: [35.1, 49], by: [4, 6], list: VEG, name: 'the vegetable garden' },
    { x: [27, 39], z: [35.1, 49], by: [3, 4], list: SPICE, name: 'the spice and flower garden' },
    { x: [-55, -41.1], z: [7.5, 19], by: [4, 3], list: FRUIT.slice(0, 12), name: 'the fruit orchard', trees: 1 },
    { x: [-55, -41.1], z: [-31, -19.5], by: [4, 3], list: FRUIT.slice(12), name: 'the north orchard', trees: 1 },
    { x: [-55, -41.1], z: [-3, 5.5], by: [4, 2], list: VINE, name: 'the vineyard and berry garden' },
    { x: [-54.5, -41.1], z: [21, 33], by: [1, 2], list: only(GRAIN, 'Wheat', 'Maize'), name: 'the big wheat field', big: 1 },
    { x: [-54.5, -41.1], z: [-44.9, -33], by: [1, 2], list: [...only(GRAIN, 'Rice'), ...only(PULSE, 'Sunflower')], name: 'the rice and sunflower field', big: 1 },
    { x: [-23.5, -3.6], z: [51.9, 57.3], by: [2, 1], list: [...only(GRAIN, 'Wheat'), ...only(PULSE, 'Mustard')], name: 'the golden fields by the south gate', big: 1 },
    { x: [3.6, 23.5], z: [51.9, 57.3], by: [2, 1], list: [...only(PULSE, 'Sugarcane'), ...only(GRAIN, 'Wheat')], name: 'the golden fields by the south gate', big: 1 },
    // the new inner fields, on the land the city gained when its wall moved outwards
    ...[[-54.6, -41.4, 'Maize', 'Cotton'], [-38.6, -27.4, 'Rice', 'Rice'], [-24.6, -13.9, 'Wheat', 'Sunflower'], [13.9, 24.6, 'Mustard', 'Barley'], [27.4, 38.6, 'Rice', 'Sugarcane'], [41.4, 54.6, 'Sunflower', 'Sorghum']].map(([a, b, p, q]) => ({ x: [a, b], z: [67.7, 80.7], by: [1, 2], list: [...only([...GRAIN, ...PULSE], p), ...only([...GRAIN, ...PULSE], q)], name: 'the new southern fields', big: 1 })),
    ...[[7.8, 18.7, 'Rice', 'Mustard'], [21.3, 32.7, 'Pearl Millet', 'Rice'], [-30.8, -19.8, 'Sunflower', 'Wheat'], [-44.7, -33.3, 'Rice', 'Sugarcane']].map(([a, b, p, q]) => ({ x: [-88.4, -73.7], z: [a, b], by: [2, 1], list: [...only([...GRAIN, ...PULSE], p), ...only([...GRAIN, ...PULSE], q)], name: 'the new western fields', big: 1 }))
  ];
  const YARD = { x: [-11.5, 11.5], z: [34.9, 49.2] }; // farmhouses, barn and windmill, either side of the road to the south gate
  const inField = (x, z, m = 0) => LAND.some(f => x > f.x[0] - m && x < f.x[1] + m && z > f.z[0] - m && z < f.z[1] + m);
  const covers = (x, z, h) => inField(x, z, h + .2) || Math.abs(x) < YARD.x[1] + h && z > YARD.z[0] - h && z < YARD.z[1] + h;

  const beds = [], group = new THREE.Group(); let time = { value: 0 }, plants, boards;
  const PATH = .5;
  function bedsOf(f) {
    const [nx, nz] = f.by, w = (f.x[1] - f.x[0] + PATH) / nx - PATH, d = (f.z[1] - f.z[0] + PATH) / nz - PATH;
    return f.list.map((c, i) => ({ f, c, w, d, x: f.x[0] + w / 2 + (i % nx) * (w + PATH), z: f.z[0] + d / 2 + Math.floor(i / nx) * (d + PATH) }));
  }
  function grow() {
    plants = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .82, side: THREE.DoubleSide });
    plants.onBeforeCompile = (s) => { s.uniforms.uWind = time; s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nuniform float uWind;').replace('#include <begin_vertex>', `#include <begin_vertex>
      #ifdef USE_INSTANCING
      { vec2 at = instanceMatrix[3].xz; float sway = sin(uWind * 1.5 + at.x * .7 + at.y * .5) + .5 * sin(uWind * 2.7 + at.x * 1.9); transformed.x += sway * .022 * position.y * position.y / (.6 + position.y); }
      #endif`); };
    plants.customProgramCacheKey = () => 'vyFarm';
    const M = new THREE.Matrix4(), q = new THREE.Quaternion(), up = new THREE.Vector3(0, 1, 0), v = new THREE.Vector3(), s = new THREE.Vector3(), tint = new THREE.Color();
    const stands = (x, z) => (window._cityBuildingFootprints || []).some(b => Math.hypot(x - b.x, z - b.z) < b.r + .3);
    for (const f of LAND) for (const b of bedsOf(f)) {
      const P = Plant(); b.c[1](P); const geo = P.done(), step = f.trees ? 1.62 : b.c[2] * (PHONE ? 1.3 : 1) * (f.big ? 1.12 : 1), nx = Math.max(1, Math.floor((b.w - .2) / step)), nz = Math.max(1, Math.floor((b.d - .2) / step)), list = [];
      for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) { const x = b.x + (i - (nx - 1) / 2) * (b.w - .25) / nx, z = b.z + (j - (nz - 1) / 2) * (b.d - .25) / nz; if (!stands(x, z)) list.push([x + any(-.12, .12) * step, z + any(-.07, .07) * step]); }
      const m = new THREE.InstancedMesh(geo, plants, list.length), face = /Gourd|Beans|Cucumber|Peas|Grapes|Passion|Sunflower/.test(b.c[0]);
      list.forEach(([x, z], i) => { const k = any(.86, 1.12); m.setMatrixAt(i, M.compose(v.set(x, GY + .05, z), q.setFromAxisAngle(up, face ? any(-.12, .12) : any(0, 6.283)), s.set(k, k * any(.94, 1.07), k))); const t = any(.86, 1.1); m.setColorAt(i, tint.setRGB(t, t * any(.97, 1.03), t * .97)); });
      m.castShadow = !!f.trees || /Maize|Sugarcane|Pigeon|Grapes|Sunflower/.test(b.c[0]); m.receiveShadow = true; m.name = 'vyCrop'; m.computeBoundingSphere(); m.matrixAutoUpdate = false; group.add(m); beds.push({ ...b, m });
    }
    signs(); localWorldGroup.add(group);
  }
  // One picture holds every name board, so all of them are drawn together
  function signs() {
    const cols = 8, rows = Math.ceil(beds.length / cols), cv = document.createElement('canvas'); cv.width = 1024; cv.height = rows * 32; const c = cv.getContext('2d'), p = [], uv = [], ix = [], n = [];
    c.textAlign = 'center'; c.textBaseline = 'middle';
    beds.forEach((b, i) => {
      const u = i % cols, w = Math.floor(i / cols); c.fillStyle = '#f4e9cf'; c.fillRect(u * 128, w * 32, 128, 32); c.strokeStyle = '#7a5530'; c.lineWidth = 3; c.strokeRect(u * 128 + 2, w * 32 + 2, 124, 28); c.fillStyle = '#2f4a22'; c.font = 'bold 17px Georgia, serif'; c.fillText(b.c[0], u * 128 + 64, w * 32 + 17, 116);
      const x = b.x, z = b.z + b.d / 2 + .06, k = p.length / 3, W = .34, y = b.f.trees ? .5 : .42; p.push(x - W, y - .085, z, x + W, y - .085, z, x + W, y + .085, z, x - W, y + .085, z); for (let q = 0; q < 4; q++) n.push(0, 0, 1);
      const U = u / cols, V = 1 - (w + 1) / rows; uv.push(U, V, U + 1 / cols, V, U + 1 / cols, V + 1 / rows, U, V + 1 / rows); ix.push(k, k + 1, k + 2, k, k + 2, k + 3);
    });
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(n, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(ix);
    const tex = new THREE.CanvasTexture(cv); tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 4; boards = new THREE.Mesh(g, new THREE.MeshStandardMaterial({ map: tex, roughness: .8, side: THREE.DoubleSide })); boards.name = 'vyCropSigns'; group.add(boards);
  }

  // ---------------------------------------------------------------- everything that does not move: soil, boards, fences, sheds (drawn by the same pen as the other new buildings)
  function fixed(T) {
    const { box, tube, ball, cone, dome, prism } = T;
    for (const f of LAND) {
      const X = (f.x[0] + f.x[1]) / 2, Z = (f.z[0] + f.z[1]) / 2, W = f.x[1] - f.x[0], D = f.z[1] - f.z[0];
      box('STUCCO', 0x8d7a58, W + .5, .05, D + .5, X, GY + .005, Z, { r: .95 }); // trodden paths
      for (const b of bedsOf(f)) {
        const wet = b.c[3] === WET, soil = wet ? 0x3b3226 : f.trees ? 0x6b7a3c : 0x4d3524;
        box(f.trees ? 'LAWN' : 'STUCCO', soil, b.w, .07, b.d, b.x, GY + .025, b.z, { r: .98 });
        if (wet) box('PLAIN', 0x4f6f6a, b.w - .24, .012, b.d - .24, b.x, GY + .068, b.z, { r: .06, m: .1 });
        else if (!f.trees) { const step = Math.max(.3, b.c[2] || .4), n = Math.min(24, Math.floor((b.d - .2) / step)); for (let i = 0; i < n; i++) prism('STUCCO', i % 2 ? 0x5a3f2b : 0x523826, b.w - .12, .05, step * .7, b.x, GY + .058, b.z + (i - (n - 1) / 2) * (b.d - .25) / n, { r: .98 }); }
        else for (let j = 0; j < 2; j++) for (let i = 0; i < 2; i++) tube('STUCCO', 0x553b28, .26, .02, .26, b.x + (i - .5) * 1.5, GY + .062, b.z + (j - .5) * 1.5, { r: .98 });
        for (const s of [-1, 1]) box('BARK', 0x7a5b3c, .03, .5, .03, b.x + s * .28, GY + .22, b.z + b.d / 2 + .04, { r: .9 });
      }
      const post = (x, z) => box('BARK', 0x7a5b3c, .07, .52, .07, x, GY + .26, z, { r: .9 }), gap = 1.15; // a low timber fence, open in the middle of each side
      for (const s of [-1, 1]) for (const e of [-1, 1]) {
        const hw = (W + .5) / 2, hd = (D + .5) / 2, lx = hw - gap, lz = hd - gap;
        for (const y of [.2, .4]) { box('BARK', 0x8a6a48, lx, .045, .03, X + e * (gap + lx / 2), GY + y, Z + s * hd, { r: .9 }); box('BARK', 0x8a6a48, .03, .045, lz, X + s * hw, GY + y, Z + e * (gap + lz / 2), { r: .9 }); }
        for (let d = 0; d <= lx; d += lx / 3) post(X + e * (gap + d), Z + s * hd); for (let d = 0; d < lz; d += lz / 3) post(X + s * hw, Z + e * (gap + d));
      }
    }
    // the farmyard: a red barn, silo, windmill tower, glasshouse, well, stacks of hay, tractor and scarecrows
    const bx = 8.2, bz = 45.6;
    box('PLAIN', 0xb9b2a4, 5.5, .12, 4.3, bx, GY + .03, bz, { r: .9 }); box('BARK', 0x93301f, 5, 2.1, .12, bx, 1.1, bz - 1.9, { r: .85 }); for (const s of [-1, 1]) { box('BARK', 0x93301f, .12, 2.1, 3.8, bx + s * 2.5, 1.1, bz, { r: .85 }); box('BARK', 0x9a3522, 1.55, 2.1, .12, bx + s * 1.75, 1.1, bz + 1.9, { r: .85 }); box('PLAIN', 0xeee6d8, .12, 2.12, .15, bx + s * 2.5, 1.11, bz + 1.9); box('PLAIN', 0xeee6d8, .1, 1.5, .15, bx + s * 1, .8, bz + 1.91); }
    box('BARK', 0x9a3522, 2, .62, .12, bx, 1.85, bz + 1.9, { r: .85 }); box('PLAIN', 0xeee6d8, 2.1, .1, .15, bx, 1.55, bz + 1.91); for (const [w, y, h] of [[4.7, 2.3, .34], [3.7, 2.62, .32], [2.5, 2.92, .3], [1.2, 3.18, .24]]) for (const s of [-1, 1]) box('BARK', 0x93301f, w, h, .12, bx, y, bz + s * 1.9, { r: .85 });
    for (const s of [-1, 1]) { box('PANEL', 0x6b6f74, 1.15, .07, 4.2, bx + s * 2.33, 2.52, bz, { r: .5, m: .5, rz: -s * 1.02 }); box('PANEL', 0x74787d, 2.1, .07, 4.2, bx + s * 1.0, 3.16, bz, { r: .5, m: .5, rz: -s * .36 }); }
    for (const [x, z, y] of [[-1.7, -1.2, .3], [-1.0, -1.2, .3], [-1.35, -1.2, .78], [1.6, -1.2, .3], [1.6, -.5, .3]]) box('CLOTH', 0xcfae5a, .62, .42, .5, bx + x, y + .05, bz + z, { r: 1 });
    box('LAMP', 0xffdf9a, .16, .12, .1, bx, 1.75, bz + 2.0, { e: 3 }); T.light(bx, 1.75, bz + 2.1); T.solid(bx, bz - .1, 2.6, 2, (dx, dz) => Math.abs(dx) < .95 && dz > -1.1);
    const sx = 4.3, sz = 46.6; tube('PANEL', 0xb9bfc4, .72, 3.3, .72, sx, 1.7, sz, { r: .35, m: .7 }); for (let y = .5; y < 3.3; y += .55) tube('PANEL', 0x9aa1a7, .74, .05, .74, sx, y, sz, { r: .4, m: .7 }); dome('PANEL', 0xc9ced2, .74, .5, .74, sx, 3.35, sz, { r: .3, m: .7 }); T.solid(sx, sz, .75, .75);
    const wx = 4.3, wz = 41.8; for (const s of [-1, 1]) for (const e of [-1, 1]) T.beam('PLAIN', 0x8d9499, [wx + s * .55, GY, wz + e * .55], [wx + s * .1, 4.1, wz + e * .1], .03, { r: .5, m: .5 }); for (const y of [1, 2, 3]) { const k = .55 - y * .11; for (const s of [-1, 1]) { box('PLAIN', 0x8d9499, k * 2, .035, .035, wx, y, wz + s * k, { r: .5, m: .5 }); box('PLAIN', 0x8d9499, .035, .035, k * 2, wx + s * k, y, wz, { r: .5, m: .5 }); } } box('PLAIN', 0xa63a28, .3, .22, .6, wx, 4.2, wz, { r: .5 }); T.solid(wx, wz, .6, .6);
    const gx = 8.3, gz = 39.2; // glasshouse for seedlings
    box('BRICK', 0x9a5f45, 5, .34, .12, gx, .2, gz - 1.5); for (const s of [-1, 1]) { box('BRICK', 0x9a5f45, .12, .34, 3, gx + s * 2.5, .2, gz); box('BRICK', 0x9a5f45, 1.9, .34, .12, gx + s * 1.55, .2, gz + 1.5); }
    for (let i = 0; i <= 6; i++) { const x = gx - 2.5 + i * 5 / 6; for (const s of [-1, 1]) { if (s < 0 || Math.abs(x - gx) > .6) box('PLAIN', 0xf2f4f2, .045, 1.5, .045, x, .95, gz + s * 1.5, { r: .4 }); T.beam('PLAIN', 0xf2f4f2, [x, 1.68, gz + s * 1.5], [x, 2.35, gz], .022, { r: .4 }); } } box('PLAIN', 0xf2f4f2, 5.1, .06, .06, gx, 2.36, gz, { r: .4 }); for (const s of [-1, 1]) box('PLAIN', 0xf2f4f2, 5.1, .05, .05, gx, 1.68, gz + s * 1.5, { r: .4 });
    for (const z of [-.95, .95]) for (const s of [-1, 1]) { box('BARK', 0x8a6a48, 1.7, .05, .6, gx + s * 1.45, .6, gz + z * .9, { r: .9 }); for (let i = 0; i < 6; i++) { const x = gx + s * 1.45 - .7 + i * .28; tube('STUCCO', 0xb5653a, .07, .11, .07, x, .68, gz + z * .9); ball('PLAIN', [0x5fa046, 0x78b455, 0x3f8a3f][i % 3], .09, .1, .09, x, .8, gz + z * .9, { r: .9 }); } } T.solid(gx, gz, 2.6, 1.6, (dx, dz) => Math.abs(dx) < .6 && dz > -.5 || Math.abs(dz) < .35 && Math.abs(dx) < 2.1); T.glass.push([gx, 1.02, gz, 5, 1.32, 3]);
    const hx = -3.9, hz = 41.7; tube('BRICK', 0x9d8f80, .5, .5, .5, hx, .3, hz); tube('PLAIN', 0x1c3f4a, .4, .02, .4, hx, .56, hz, { r: .06 }); for (const s of [-1, 1]) box('BARK', 0x6b4a30, .06, 1.2, .06, hx + s * .48, .75, hz); box('BARK', 0x6b4a30, 1.1, .06, .06, hx, 1.3, hz); cone('TILE', 0x9a4a30, .85, .42, .85, hx, 1.58, hz); tube('PLAIN', 0x8a949a, .09, .14, .09, hx, .95, hz, { m: .6 }); T.solid(hx, hz, .55, .55); // the well
    for (const [x, z, k] of [[-10.6, 47.6, 1], [-10.4, 46.1, .75], [11, 42.2, .8]]) { dome('CLOTH', 0xd0ad57, .75 * k, 1.25 * k, .75 * k, x, GY, z, { r: 1 }); cone('CLOTH', 0xb89446, .3 * k, .3 * k, .3 * k, x, GY + 1.32 * k, z, { r: 1 }); T.solid(x, z, .6 * k, .6 * k); }
    const tx = 11, tz = 36.2; // tractor
    box('PLAIN', 0xb3261e, .5, .34, .85, tx, .56, tz + .42, { r: .3 }); box('PLAIN', 0xb3261e, .62, .26, .55, tx, .5, tz - .3, { r: .3 }); box('PLAIN', 0x1b1d20, .3, .3, .28, tx, .72, tz - .32, { r: .7 }); for (const s of [-1, 1]) { T.wheel(tx + s * .42, .4, tz - .32, .38, .18); T.wheel(tx + s * .34, .24, tz + .62, .22, .12); for (const e of [-1, 1]) box('PLAIN', 0x2b2e33, .035, .75, .035, tx + s * .28, 1, tz - .3 + e * .26); } box('PLAIN', 0xe9e4d8, .7, .05, .72, tx, 1.39, tz - .3, { r: .4 }); tube('PLAIN', 0x2b2e33, .025, .4, .025, tx + .12, .9, tz + .55, { m: .5 }); for (const s of [-1, 1]) ball('LAMP', 0xfff0c0, .05, .05, .03, tx + s * .15, .62, tz + .86, { e: 1.4 }); T.solid(tx, tz, .6, .9);
    for (const [x, z] of [[-33, 42.1], [-47.8, 27], [-47.8, -39], [19.2, 42.1]]) { box('BARK', 0x6b4a30, .05, 1.2, .05, x, .65, z); box('BARK', 0x6b4a30, .9, .045, .045, x, .95, z); box('CLOTH', 0xb4472f, .34, .46, .16, x, .84, z, { r: 1 }); box('CLOTH', 0xb4472f, .78, .1, .11, x, .95, z, { r: 1 }); ball('CLOTH', 0xd9bd86, .1, .12, .1, x, 1.2, z, { r: 1 }); tube('CLOTH', 0xb08a44, .2, .02, .2, x, 1.28, z, { r: 1 }); cone('CLOTH', 0xb08a44, .11, .17, .11, x, 1.37, z, { r: 1 }); }
    for (const [x, z] of [[-39.4, 50], [39.2, 50], [-40.6, 34], [12.9, 50]]) { tube('PANEL', 0x3f6b86, .5, .7, .5, x, 1.55, z, { r: .5 }); for (const s of [-1, 1]) for (const e of [-1, 1]) box('PLAIN', 0x6d7478, .05, 1.25, .05, x + s * .3, .62, z + e * .3); } // water tanks for the drip lines
    for (let i = 0; i < 4; i++) { box('BARK', 0xe3d3a2, .34, .3, .3, -8.6 + i * .6, .3, 48.6, { r: .8 }); box('PLAIN', 0xf1efe8, .4, .05, .36, -8.6 + i * .6, .48, 48.6); } // beehives
    T.sign('VYOMA FARMS', 0, 0, 0, 0, 0); // the gate board below
  }

  let blades = null;
  function start() {
    const m = new THREE.MeshStandardMaterial({ color: 0xdfe3e4, roughness: .5, metalness: .3, side: THREE.DoubleSide }); blades = new THREE.Group();
    for (let i = 0; i < 12; i++) { const b = new THREE.Mesh(new THREE.PlaneGeometry(.2, .78), m); const a = i / 12 * 6.2832; b.position.set(Math.sin(a) * .62, Math.cos(a) * .62, 0); b.rotation.set(0, .35, -a, 'ZYX'); blades.add(b); }
    blades.position.set(4.3, 4.2, 41.8 + .38); localWorldGroup.add(blades);
  }
  function update() {
    time.value = performance.now() / 1000 % 10000; if (blades) blades.rotation.z = time.value * .9;
    if (frameNo++ % 15) return;
    const outdoors = viewMode === 'surface'; group.visible = viewMode === 'surface' || viewMode === 'mountain';
    for (const b of beds) b.m.visible = Math.hypot(Math.max(0, Math.abs(walkX - b.x) - b.w / 2), Math.max(0, Math.abs(walkZ - b.z) - b.d / 2)) < (outdoors ? FAR : 30);
    boards.visible = outdoors && covers(walkX, walkZ, 26);
  }
  let frameNo = 0;
  // where a farmer works: between the beds, moving on through the day
  const JOBS = [[-33, 44.2, 'Harvesting in the grain fields'], [-19.3, 44.2, 'Weeding the pulse fields'], [19.2, 44.2, 'Picking vegetables'], [33, 44.2, 'Tending the spice garden'], [-48, 15.4, 'Picking fruit in the orchard'], [-48, -23.1, 'Pruning trees in the north orchard'], [-48, 1.3, 'Tying up the grape vines'], [-47.8, 27, 'Checking the big wheat field'], [8.2, 45.4, 'Sorting the harvest in the barn'], [8.3, 39.4, 'Raising seedlings in the greenhouse'], [-3, 41.7, 'Drawing water at the well']];
  const job = (i) => JOBS[((Math.floor(Date.now() / 180000) + i * 3) % JOBS.length + JOBS.length) % JOBS.length];
  window.VyomaFarm = { grow, fixed, start, update, covers, inField, job, LAND, beds, kinds: () => new Set(beds.map(b => b.c[0])).size };
})();
