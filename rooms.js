// Rooms: the furniture inside every building in Vyoma, and the lifts that take a visitor to the upper floors.
(() => {
  'use strict';
  // What a building is for decides how it is furnished. Everything is laid out in a room 2.74 wide and then fitted to the real one.
  const ROOMS = [
    ['kitchen', /baker|caf|coffee|tea|restaurant|kitchen|food|diner|canteen|juice|bread|sweet/i],
    ['books', /librar|book|school|study|learn|archive|museum|history|academy|class|reading/i],
    ['garden', /green ?house|glass ?house|garden|herb|nursery|plant|flower|botan|seed|farm/i],
    ['stars', /observ|star|planet|astro|space|sky|telescope|weather|climate/i],
    ['music', /music|concert|theat|stage|dance|song|chime|sound|acoustic|harmony/i],
    ['art', /art|galler|mural|paint|craft|design|salon|fashion|studio/i],
    ['care', /clinic|hospital|health|medic|doctor|care|heal|wellness|vet|shelter|rescue/i],
    ['calm', /temple|prayer|meditat|shrine|yoga|quiet|peace|memorial/i],
    ['work', /work|lab|tech|factory|repair|engineer|energy|solar|power|station|garage|carpent|tool|maker|water|recycl/i],
    ['office', /office|business|bank/i],
    ['play', /play|kid|child|toy|game|sport|gym/i],
    ['home', /home|house|villa|cottage|apartment|hut|cabin|residen|lodge|inn\b/i]
  ];
  const kindOf = (p) => (ROOMS.find(r => r[1].test(p.what)) || ROOMS.find(r => r[1].test(p.name)) || [p.shape === 'glasshouse' ? 'garden' : 'hall'])[0];

  let unit;
  const ready = () => unit = unit || { box: new THREE.BoxGeometry(1, 1, 1), cyl: new THREE.CylinderGeometry(1, 1, 1, 16), dome: new THREE.SphereGeometry(1, 16, 8, 0, Math.PI * 2, 0, Math.PI / 2), ball: new THREE.SphereGeometry(1, 10, 8), cone: new THREE.ConeGeometry(1, 1, 14) };
  // hx, hz: half the free width and depth; H: free height; main and soft: the two colours; flip: mirror the layout; open: no walls to hang things on
  function furnish(kind, { hx, hz, H, main, soft, by = '', open = false, flip = false, lift = '', plain = false, bare = false }) {
    ready();
    const g = new THREE.Group(), s = Math.min(hx, hz) / 1.37, fit = Math.min(Math.max(0.78, Math.min(1.05, s)), (H - 0.02) / 1.4), top = H / fit, way = flip ? -1 : 1, { box, cyl, ball, cone, dome } = unit, mats = {};
    const mat = (hex, lit) => mats[hex + (lit ? 'l' : '')] = mats[hex + (lit ? 'l' : '')] || (lit ? new THREE.MeshBasicMaterial({ color: hex }) : new THREE.MeshStandardMaterial({ color: hex, roughness: 0.7 }));
    const put = (geo, hex, sx, sy, sz, x, y, z, ry = 0, lit = false) => { const m = new THREE.Mesh(geo, mat(hex, lit)); m.scale.set(sx, sy, sz); m.position.set(x * way, y, z); m.rotation.y = ry * way; g.add(m); return m; };
    const WOOD = 0x8a5a33, DARK = 0x4a3222, PALE = 0xd8b88a, CREAM = 0xf3ead8, BOOKS = [0xb4413c, 0x2f6f8f, 0xd9a441, 0x4d7a4a, 0x7a4f8a, 0xe0d5c0];
    // pieces
    const rug = (x, z, w, d, hex = main) => { put(box, CREAM, w, 0.012, d, x, 0.012, z); put(box, hex, w * 0.88, 0.014, d * 0.84, x, 0.016, z); put(box, CREAM, w * 0.6, 0.016, d * 0.5, x, 0.019, z); };
    const plant = (x, z, k = 1) => { put(cyl, 0xb5653a, 0.1 * k, 0.17 * k, 0.1 * k, x, 0.085 * k, z); for (const [a, b, c, r] of [[0, .33, 0, .13], [.08, .25, .04, .1], [-.07, .27, -.05, .1], [.01, .43, -.02, .09]]) put(ball, 0x3f8f4a, r * k, r * 1.15 * k, r * k, x + a * k, b * k, z + c * k); };
    const table = (x, z, w, d, h = 0.36, hex = WOOD) => { put(box, hex, w, 0.04, d, x, h, z); for (const a of [-1, 1]) for (const b of [-1, 1]) put(box, DARK, 0.035, h, 0.035, x + a * (w / 2 - 0.04), h / 2, z + b * (d / 2 - 0.04)); };
    const stool = (x, z, hex = main) => { put(cyl, DARK, 0.025, 0.2, 0.025, x, 0.1, z); put(cyl, hex, 0.1, 0.045, 0.1, x, 0.22, z); };
    const sofa = (x, z, ry, hex = main) => { const c = Math.cos(ry), n = Math.sin(ry), at = (a, b) => [x + a * c + b * n, z - a * n + b * c], b = (hx, sx, sy, sz, a, y, d) => { const [px, pz] = at(a, d); put(box, hx, sx, sy, sz, px, y, pz, ry); }; b(hex, 0.9, 0.17, 0.4, 0, 0.12, 0); b(hex, 0.9, 0.32, 0.1, 0, 0.3, -0.16); b(hex, 0.1, 0.25, 0.4, -0.45, 0.17, 0); b(hex, 0.1, 0.25, 0.4, 0.45, 0.17, 0); b(CREAM, 0.2, 0.18, 0.07, -0.24, 0.3, -0.07); b(0xd9a441, 0.2, 0.18, 0.07, 0.24, 0.3, -0.07); };
    const shelf = (x, z, ry, fill) => { const c = Math.cos(ry), n = Math.sin(ry), b = (hx, sx, sy, sz, a, y, d = 0) => put(box, hx, sx, sy, sz, x + a * c + d * n, y, z - a * n + d * c, ry); b(DARK, 0.78, 1.16, 0.03, 0, 0.58, -0.08); for (const a of [-0.39, 0.39]) b(WOOD, 0.03, 1.18, 0.2, a, 0.59); for (let k = 0; k < 5; k++) { b(WOOD, 0.78, 0.03, 0.2, 0, 0.03 + k * 0.285); if (k < 4) for (let j = 0; j < 8; j++) { if (fill === 'books') { const h = 0.16 + ((j * 7 + k * 5) % 5) * 0.014; b(BOOKS[(j * 3 + k) % 6], 0.062, h, 0.13, -0.32 + j * 0.088, 0.045 + k * 0.285 + h / 2, 0.02); } else if (j % 2 === 0) b(fill[(j / 2 + k) % fill.length], 0.12, 0.12 + (j % 3) * 0.03, 0.12, -0.28 + j * 0.093, 0.115 + k * 0.285, 0.02); } } };
    const frame = (x, y, z, w, h, side, a = main, b = soft) => { const W = side ? [0.03, h + 0.07, w + 0.07] : [w + 0.07, h + 0.07, 0.03], I = side ? [0.04, h, w] : [w, h, 0.04], half2 = side ? [0.045, h * 0.45, w] : [w, h * 0.45, 0.045]; put(box, 0xc9973b, ...W, x, y, z); put(box, a, ...I, x, y, z); put(box, b, ...half2, x, y - h * 0.27, z); put(ball, 0xf6e3a1, side ? 0.03 : h * 0.14, h * 0.14, side ? h * 0.14 : 0.03, x, y + h * 0.2, z); };
    const counter = (x, z, w, hex = main) => { put(box, hex, w, 0.42, 0.3, x, 0.21, z); put(box, PALE, w + 0.06, 0.04, 0.36, x, 0.44, z); for (let k = 0; k < 4; k++) put(box, CREAM, 0.02, 0.34, 0.31, x - w / 2 + (k + 0.5) * w / 4, 0.21, z); };
    const pendant = (x, z, hex = 0xffe2a8) => { put(cyl, DARK, 0.008, top - 1.16, 0.008, x, (top + 1.16) / 2, z); put(cone, main, 0.15, 0.13, 0.15, x, 1.12, z); put(ball, hex, 0.055, 0.055, 0.055, x, 1.05, z, 0, true); };

    if (!open && !bare) { if (kind !== 'museum') { pendant(-0.5, -0.15); pendant(0.5, -0.15); } if (['home', 'care', 'play', 'office'].includes(kind)) { frame(-0.62, 0.98, -1.33, 0.36, 0.28, false); frame(0.62, 0.98, -1.33, 0.36, 0.28, false, soft, 0x2f6f8f); } }
    if (kind === 'home') {
      put(box, WOOD, 0.78, 0.16, 1.1, -0.92, 0.1, -0.75); put(box, CREAM, 0.74, 0.12, 1.06, -0.92, 0.22, -0.75); put(box, main, 0.76, 0.05, 0.7, -0.92, 0.29, -0.58); put(box, WOOD, 0.8, 0.5, 0.06, -0.92, 0.3, -1.3); for (const x of [-1.1, -0.74]) put(box, 0xffffff, 0.28, 0.08, 0.18, x, 0.31, -1.13);
      put(box, WOOD, 0.24, 0.28, 0.24, -0.37, 0.14, -1.2); put(cyl, 0xd9a441, 0.03, 0.14, 0.03, -0.37, 0.35, -1.2); put(cone, 0xffe2a8, 0.1, 0.12, 0.1, -0.37, 0.47, -1.2, 0, true);
      counter(0.75, -1.15, 1.1, soft); put(box, 0x2b2f36, 0.3, 0.02, 0.24, 0.95, 0.47, -1.15); put(cyl, 0xb9bfc6, 0.07, 0.1, 0.07, 0.95, 0.53, -1.15); put(box, WOOD, 1.0, 0.2, 0.16, 0.75, 0.76, -1.27);
      sofa(1.1, 0.0, -Math.PI / 2); rug(0.35, 0.0, 0.95, 0.85); table(0.42, 0.0, 0.42, 0.34, 0.2); put(cyl, 0xffffff, 0.035, 0.06, 0.035, 0.42, 0.25, 0); plant(1.15, 0.85); shelf(-1.22, 0.45, Math.PI / 2, 'books');
    } else if (kind === 'kitchen') {
      counter(0, -0.62, 1.7); put(box, 0xcfe8ef, 0.7, 0.2, 0.22, -0.4, 0.56, -0.62); for (let k = 0; k < 6; k++) { put(ball, k % 2 ? 0xc98a45 : 0xdba35c, 0.06, 0.04, 0.045, -0.66 + k * 0.105, 0.69, -0.62); } put(box, 0x3a3f47, 0.24, 0.26, 0.24, 0.55, 0.59, -0.62); put(cyl, 0xffffff, 0.035, 0.06, 0.035, 0.3, 0.49, -0.55);
      put(box, 0x8f4a35, 0.7, 0.95, 0.3, 0, 0.48, -1.2); put(box, 0xff9a3c, 0.36, 0.22, 0.31, 0, 0.42, -1.19, 0, true); put(box, 0x2b2f36, 0.46, 0.05, 0.32, 0, 0.58, -1.19);
      shelf(-0.9, -1.24, 0, [0xc98a45, 0xe0d5c0, 0xb4413c]); shelf(0.9, -1.24, 0, [0x4d7a4a, 0xd9a441, 0xe0d5c0]);
      for (const x of [-0.98, 0.98]) { put(cyl, WOOD, 0.22, 0.03, 0.22, x, 0.36, 0.3); put(cyl, DARK, 0.03, 0.36, 0.03, x, 0.18, 0.3); stool(x, -0.06); stool(x, 0.66); put(cyl, 0xffffff, 0.03, 0.05, 0.03, x - 0.07, 0.4, 0.3); put(ball, 0xdba35c, 0.05, 0.035, 0.05, x + 0.08, 0.39, 0.3); }
      rug(0, 0.45, 0.8, 0.9);
    } else if (kind === 'books') {
      for (const x of [-0.86, 0, 0.86]) shelf(x, -1.24, 0, 'books'); shelf(-1.24, -0.45, Math.PI / 2, 'books'); shelf(1.24, -0.45, -Math.PI / 2, 'books');
      rug(0, -0.25, 1.3, 1.0); table(0, -0.3, 0.9, 0.42); for (const x of [-0.26, 0.26]) { stool(x, 0.05); put(box, CREAM, 0.18, 0.015, 0.13, x, 0.39, -0.25); put(box, BOOKS[x > 0 ? 0 : 1], 0.14, 0.04, 0.1, x * 1.3, 0.4, -0.42); }
      put(cyl, 0xc9973b, 0.03, 0.12, 0.03, 0, 0.44, -0.36); put(ball, 0x2f7fb0, 0.09, 0.09, 0.09, 0, 0.57, -0.36); sofa(-1.1, 0.5, Math.PI / 2); plant(1.12, 0.6);
    } else if (kind === 'garden') {
      for (const x of [-1.05, 1.05]) { put(box, WOOD, 0.4, 0.26, 1.7, x, 0.13, -0.35); put(box, 0x3b2a1c, 0.34, 0.03, 1.62, x, 0.27, -0.35); for (let k = 0; k < 6; k++) { put(ball, k % 2 ? 0x4d9a5b : 0x3f8f4a, 0.12, 0.13 + (k % 3) * 0.04, 0.12, x, 0.36, -1.05 + k * 0.28); put(ball, [0xf472b6, 0xfacc15, 0xf87171][k % 3], 0.045, 0.045, 0.045, x - Math.sign(x) * 0.08, 0.47, -1.02 + k * 0.28); } }
      put(box, WOOD, 1.2, 0.24, 0.32, 0, 0.12, -1.15); for (let k = 0; k < 5; k++) { put(cone, 0x357a40, 0.09, 0.42 + (k % 2) * 0.14, 0.09, -0.46 + k * 0.23, 0.46, -1.15); }
      put(cyl, 0xcbd5e1, 0.26, 0.18, 0.26, 0, 0.09, -0.4); put(cyl, 0x4fb3d9, 0.22, 0.02, 0.22, 0, 0.19, -0.4); put(cone, 0xe0f2fe, 0.04, 0.26, 0.04, 0, 0.32, -0.4); put(box, PALE, 0.6, 0.06, 0.2, -0.55, 0.22, 0.75); plant(0.8, 0.85, 1.2);
    } else if (kind === 'stars') {
      put(box, 0x16213f, 1.5, 0.7, 0.03, 0, 0.8, -1.31); for (let k = 0; k < 16; k++) put(ball, 0xfff3c4, 0.014, 0.014, 0.012, -0.66 + ((k * 37) % 133) / 100, 0.52 + ((k * 53) % 57) / 100, -1.285, 0, true);
      put(cyl, DARK, 0.2, 0.05, 0.2, 0, 0.03, -0.45); put(cyl, 0x8a919b, 0.04, 0.5, 0.04, 0, 0.28, -0.45); const t = put(cyl, CREAM, 0.08, 0.75, 0.08, 0, 0.66, -0.45); t.rotation.x = -0.75; const r = put(cyl, 0xc9973b, 0.095, 0.08, 0.095, 0, 0.9, -0.67); r.rotation.x = -0.75;
      table(-1.0, -0.4, 0.45, 0.9); for (const [z, c, q] of [[-0.65, 0xd9825b, .06], [-0.4, 0x5b8fd6, .08], [-0.14, 0xd9a441, .05]]) put(ball, c, q, q, q, -1.0, 0.38 + q, z); shelf(1.22, -0.4, -Math.PI / 2, 'books'); rug(0, 0.35, 1.1, 0.7, 0x2c3e73); stool(-0.6, -0.4); plant(1.1, 0.7);
    } else if (kind === 'music') {
      put(box, WOOD, 2.5, 0.1, 0.95, 0, 0.05, -0.86); for (const x of [-1.2, 1.2]) put(box, 0x8c2f39, 0.26, 1.35, 0.08, x, 0.7, -1.26); put(box, 0x8c2f39, 2.6, 0.2, 0.09, 0, 1.32, -1.26);
      put(box, 0x1d1b1a, 0.8, 0.42, 0.3, -0.5, 0.36, -1.0); put(box, 0xffffff, 0.7, 0.025, 0.12, -0.5, 0.45, -0.8); for (let k = 0; k < 7; k++) put(box, 0x1d1b1a, 0.03, 0.035, 0.07, -0.78 + k * 0.094, 0.46, -0.83); put(box, DARK, 0.34, 0.16, 0.16, -0.5, 0.18, -0.58);
      put(cyl, 0xb4413c, 0.16, 0.2, 0.16, 0.5, 0.22, -0.95); put(cyl, CREAM, 0.155, 0.02, 0.155, 0.5, 0.33, -0.95); put(cyl, 0xd9a441, 0.13, 0.012, 0.13, 0.82, 0.55, -0.95); put(cyl, 0x8a919b, 0.012, 0.45, 0.012, 0.82, 0.32, -0.95); put(cyl, 0x8a919b, 0.012, 0.62, 0.012, 0.1, 0.4, -0.6); put(ball, 0x2b2f36, 0.04, 0.05, 0.04, 0.1, 0.74, -0.6);
      for (const z of [0.1, 0.55]) for (const x of [-0.95, -0.6, 0.6, 0.95]) stool(x, z); rug(0, 0.35, 0.7, 0.8);
    } else if (kind === 'art') {
      frame(-1.33, 0.75, -0.6, 0.6, 0.5, true, 0xd9825b, 0x2f6f8f); frame(-1.33, 0.75, 0.2, 0.5, 0.5, true, 0x7a4f8a, 0xd9a441); frame(1.33, 0.75, -0.6, 0.6, 0.5, true, 0x2f9c95, 0xf4a3b4); frame(1.33, 0.75, 0.2, 0.5, 0.5, true, 0xd9a441, 0xb4413c); frame(0, 0.78, -1.32, 0.7, 0.6, false, 0x5b8fd6, 0x4d7a4a);
      for (const x of [-0.14, 0.14]) { const l = put(box, WOOD, 0.03, 0.9, 0.03, -0.55 + x, 0.45, -0.75); l.rotation.z = x * way; } const c = put(box, 0xffffff, 0.42, 0.5, 0.03, -0.55, 0.62, -0.72); c.rotation.x = -0.12; put(ball, 0xf472b6, 0.1, 0.12, 0.02, -0.6, 0.66, -0.7); put(ball, 0x5b8fd6, 0.08, 0.07, 0.02, -0.47, 0.55, -0.69);
      put(box, CREAM, 0.26, 0.42, 0.26, 0.6, 0.21, -0.75); put(ball, 0xc9973b, 0.09, 0.15, 0.09, 0.6, 0.56, -0.75); put(ball, 0xc9973b, 0.06, 0.07, 0.06, 0.6, 0.75, -0.75); put(box, main, 0.7, 0.12, 0.26, 0, 0.2, 0.1); for (const x of [-0.28, 0.28]) put(box, DARK, 0.04, 0.16, 0.2, x, 0.08, 0.1); rug(0, 0.1, 1.2, 0.8, soft); plant(1.1, 0.85); table(-1.05, 0.8, 0.36, 0.36); for (let k = 0; k < 4; k++) put(cyl, BOOKS[k], 0.035, 0.07, 0.035, -1.15 + (k % 2) * 0.18, 0.41, 0.72 + (k >> 1) * 0.15);
    } else if (kind === 'care') {
      put(box, 0xe9eef2, 0.6, 0.24, 1.15, -0.95, 0.14, -0.7); put(box, 0xffffff, 0.58, 0.09, 1.12, -0.95, 0.3, -0.7); put(box, 0x8ccfc7, 0.6, 0.04, 0.65, -0.95, 0.36, -0.5); put(box, 0xffffff, 0.4, 0.08, 0.2, -0.95, 0.38, -1.12); put(cyl, 0x8a919b, 0.012, 1.0, 0.012, -0.55, 0.5, -1.15); put(box, 0xcfe8ef, 0.1, 0.16, 0.05, -0.55, 0.95, -1.15);
      shelf(0.2, -1.24, 0, [0xffffff, 0x8ccfc7, 0xd9564f]); table(0.95, -0.85, 0.6, 0.45, 0.36, 0xe9eef2); put(box, 0x22303c, 0.22, 0.16, 0.03, 0.95, 0.5, -0.95); stool(0.95, -0.45, 0x8ccfc7); put(box, 0xffffff, 0.34, 0.34, 0.02, 0.95, 1.0, -1.31); put(box, 0xd9564f, 0.24, 0.08, 0.03, 0.95, 1.0, -1.3); put(box, 0xd9564f, 0.08, 0.24, 0.03, 0.95, 1.0, -1.3); sofa(1.1, 0.35, -Math.PI / 2, 0x8ccfc7); plant(-1.1, 0.75); rug(0, 0.2, 0.9, 0.8, 0x8ccfc7);
    } else if (kind === 'calm') {
      put(box, 0xc9973b, 0.9, 0.16, 0.36, 0, 0.08, -1.12); put(box, WOOD, 0.64, 0.14, 0.28, 0, 0.23, -1.14); put(dome, 0xc9973b, 0.16, 0.2, 0.16, 0, 0.3, -1.14); for (const x of [-0.34, -0.17, 0.17, 0.34]) { put(cyl, 0xb5653a, 0.035, 0.03, 0.035, x, 0.18 + (Math.abs(x) < 0.2 ? 0.14 : 0), -0.98); put(ball, 0xffb347, 0.018, 0.035, 0.018, x, 0.22 + (Math.abs(x) < 0.2 ? 0.14 : 0), -0.98, 0, true); }
      rug(0, -0.1, 1.7, 1.2, 0x9c5b3c); [[-0.5, -0.4], [0, -0.4], [0.5, -0.4], [-0.5, 0.1], [0, 0.1], [0.5, 0.1]].forEach(([x, z], k) => put(cyl, [main, 0xd9a441, 0x8c2f39][k % 3], 0.15, 0.07, 0.15, x, 0.06, z)); plant(-1.12, -1.05, 1.2); plant(1.12, -1.05, 1.2); put(cyl, 0xcbd5e1, 0.18, 0.2, 0.18, 1.05, 0.1, 0.45); put(cyl, 0x4fb3d9, 0.15, 0.02, 0.15, 1.05, 0.21, 0.45); for (const x of [-0.04, 0.05]) put(ball, 0xf4a3b4, 0.04, 0.025, 0.04, 1.05 + x, 0.23, 0.45 + x); put(box, WOOD, 0.24, 0.16, 0.8, -1.12, 0.12, 0.2);
    } else if (kind === 'work') {
      table(0, -1.05, 1.7, 0.42, 0.42); put(box, PALE, 1.7, 0.6, 0.03, 0, 0.9, -1.3); [0x8a919b, 0xb4413c, 0xd9a441, 0x2f6f8f, 0x8a919b, 0x4d7a4a].forEach((c, k) => { put(box, WOOD, 0.03, 0.2, 0.03, -0.65 + k * 0.26, 0.84, -1.27); put(box, c, 0.12, 0.07, 0.04, -0.65 + k * 0.26, 0.97, -1.27); });
      put(box, 0xb4413c, 0.26, 0.14, 0.16, -0.55, 0.51, -1.05); put(box, 0x2b2f36, 0.3, 0.2, 0.03, 0.45, 0.56, -1.12); put(box, 0x7dd3c8, 0.26, 0.16, 0.035, 0.45, 0.56, -1.118, 0, true); for (let k = 0; k < 4; k++) { const c = put(cyl, k % 2 ? 0x8a919b : 0xc9973b, 0.08 + k * 0.012, 0.03, 0.08 + k * 0.012, -0.15 + k * 0.13, 0.5 + (k % 2) * 0.02, -1.02); c.rotation.x = Math.PI / 2; }
      shelf(-1.24, -0.3, Math.PI / 2, [0xd9a441, 0x8a919b, 0xb4413c]); put(box, 0x5c6b78, 0.42, 0.7, 0.5, 1.08, 0.35, -0.4); put(cyl, 0xd9a441, 0.12, 0.06, 0.12, 1.08, 0.74, -0.4); for (const z of [-0.52, -0.4, -0.28]) put(ball, z === -0.4 ? 0x7ef0a0 : 0xffb347, 0.022, 0.022, 0.022, 0.86, 0.55, z, 0, true);
      stool(-0.3, -0.6); stool(0.4, -0.6); for (let k = 0; k < 4; k++) put(box, k % 2 ? PALE : WOOD, 0.2, 0.06, 0.75, 1.08, 0.04 + k * 0.065, 0.5); rug(0, 0.25, 1.0, 0.7); plant(-1.12, 0.75);
    } else if (kind === 'play') {
      rug(0, -0.3, 1.7, 1.4, 0x5b8fd6); [[-.3, 0, 0xd9564f], [-.1, 0, 0xfacc15], [.1, 0, 0x4d9a5b], [-.2, .18, 0x5b8fd6], [0, .18, 0xd9564f], [-.1, .36, 0xfacc15]].forEach(([x, y, c]) => put(box, c, 0.17, 0.17, 0.17, x - 0.55, 0.11 + y, -0.8)); const sl = put(box, 0xfacc15, 0.3, 0.04, 0.95, 0.85, 0.36, -0.55); sl.rotation.x = 0.6; put(box, 0xd9564f, 0.32, 0.62, 0.22, 0.85, 0.31, -1.08);
      put(ball, 0xd9564f, 0.12, 0.12, 0.12, 0.1, 0.13, -0.2); put(ball, 0xfacc15, 0.09, 0.09, 0.09, 0.4, 0.1, 0.1); put(ball, 0xa9744a, 0.13, 0.15, 0.11, -1.1, 0.17, 0.0); put(ball, 0xa9744a, 0.1, 0.1, 0.1, -1.1, 0.39, 0.0); for (const z of [-0.07, 0.07]) put(ball, 0xa9744a, 0.035, 0.035, 0.035, -1.1, 0.48, z); shelf(0, -1.24, 0, [0xd9564f, 0xfacc15, 0x5b8fd6, 0x4d9a5b]); table(-1.0, 0.65, 0.42, 0.42, 0.24); stool(-0.65, 0.65); plant(1.1, 0.75);
    } else if (kind === 'office') {
      for (const x of [-0.8, 0.8]) { table(x, -0.75, 0.8, 0.42, 0.38); put(box, 0x22303c, 0.34, 0.2, 0.025, x, 0.55, -0.86); put(box, 0x8fd0e8, 0.3, 0.16, 0.03, x, 0.55, -0.857, 0, true); put(box, 0x2b2f36, 0.26, 0.015, 0.09, x, 0.41, -0.68); put(box, DARK, 0.05, 0.08, 0.05, x, 0.43, -0.87); put(box, main, 0.24, 0.05, 0.24, x, 0.23, -0.35); put(box, main, 0.24, 0.28, 0.04, x, 0.42, -0.23); put(cyl, 0x8a919b, 0.02, 0.2, 0.02, x, 0.11, -0.35); put(cyl, 0xffffff, 0.03, 0.06, 0.03, x + 0.27, 0.43, -0.7); }
      shelf(0, -1.24, 0, 'books'); rug(0, 0.35, 1.1, 0.75); put(cyl, WOOD, 0.3, 0.035, 0.3, 0, 0.3, 0.35); put(cyl, DARK, 0.04, 0.3, 0.04, 0, 0.15, 0.35); stool(-0.45, 0.35); stool(0.45, 0.35); put(box, CREAM, 0.16, 0.012, 0.12, 0.05, 0.325, 0.35); plant(1.14, 0.8, 1.2); plant(-1.2, -1.2);
    } else if (kind === 'lobby') {
      put(box, main, 0.9, 0.46, 0.3, 0.72, 0.23, -0.62); put(box, PALE, 0.98, 0.04, 0.38, 0.72, 0.48, -0.62); put(box, 0xffe2a8, 0.86, 0.03, 0.31, 0.72, 0.1, -0.615, 0, true); put(box, 0x22303c, 0.26, 0.17, 0.025, 0.85, 0.62, -0.62); put(cyl, 0xffffff, 0.04, 0.12, 0.04, 0.42, 0.56, -0.62); for (const x of [0, 0.04]) put(ball, 0xf472b6, 0.045, 0.05, 0.045, 0.4 + x, 0.66, -0.62);
      sofa(-1.08, 0.1, Math.PI / 2); rug(-0.4, 0.1, 0.85, 0.9); table(-0.5, 0.1, 0.34, 0.44, 0.2); put(box, BOOKS[1], 0.14, 0.02, 0.1, -0.5, 0.235, 0.12); plant(1.14, 0.75, 1.35); plant(-1.14, -1.1, 1.35); frame(1.33, 0.85, 0.05, 0.6, 0.45, true); frame(0.85, 1.0, -1.32, 0.5, 0.34, false, 0x2f6f8f, 0x4d7a4a);
    } else if (kind === 'salon') {
      for (const x of [-0.85, 0, 0.85]) { put(box, 0xc9973b, 0.5, 0.72, 0.03, x, 0.82, -1.32); put(box, 0xcfe3ea, 0.44, 0.66, 0.035, x, 0.82, -1.318); for (const q of [-0.2, 0.2]) put(ball, 0xfff3c4, 0.03, 0.03, 0.03, x + q, 1.2, -1.29, 0, true); put(box, PALE, 0.56, 0.04, 0.22, x, 0.42, -1.2); put(cyl, BOOKS[1], 0.025, 0.1, 0.025, x - 0.14, 0.49, -1.2); put(cyl, 0xf472b6, 0.025, 0.08, 0.025, x + 0.12, 0.48, -1.2); put(box, main, 0.3, 0.1, 0.3, x, 0.26, -0.7); put(box, main, 0.3, 0.34, 0.07, x, 0.47, -0.55); put(cyl, 0x8a919b, 0.035, 0.22, 0.035, x, 0.11, -0.7); put(cyl, 0x8a919b, 0.13, 0.02, 0.13, x, 0.02, -0.7); }
      sofa(-1.08, 0.5, Math.PI / 2, 0xf4a3b4); rug(0, 0.3, 1.1, 0.8, 0xf4a3b4); shelf(1.23, 0.1, -Math.PI / 2, [0xf472b6, 0xffffff, 0xd9a441, 0x8ccfc7]); plant(1.12, 0.85);
    } else if (kind === 'shop') {
      for (const z of [-0.85, -0.1]) { put(box, 0x8a919b, 1.3, 0.02, 0.02, -0.7, 0.78, z); for (const x of [-1.33, -0.07]) put(cyl, 0x8a919b, 0.015, 0.78, 0.015, x, 0.39, z); for (let k = 0; k < 8; k++) put(box, [main, soft, 0xd9564f, 0x4d7a4a, 0xd9a441, 0x5b8fd6][(k + (z < -0.5 ? 2 : 0)) % 6], 0.035, 0.42, 0.24, -1.23 + k * 0.15, 0.54, z); }
      for (const x of [0.55, 1.05]) { const c = x > 0.8 ? main : 0xd9564f; put(cyl, CREAM, 0.14, 0.04, 0.14, x, 0.02, -1.0); put(cyl, CREAM, 0.02, 0.4, 0.02, x, 0.22, -1.0); put(cone, c, 0.15, 0.45, 0.15, x, 0.55, -1.0); put(ball, c, 0.1, 0.13, 0.08, x, 0.78, -1.0); put(ball, 0xe3b28e, 0.06, 0.08, 0.06, x, 0.96, -1.0); }
      counter(0.8, -0.1, 0.9); put(box, 0x22303c, 0.2, 0.15, 0.03, 0.95, 0.54, -0.1); put(box, 0xf4a3b4, 0.12, 0.16, 0.07, 0.6, 0.54, -0.1); rug(0, 0.5, 1.2, 0.6); put(box, 0xc9973b, 0.46, 1.02, 0.03, 0, 0.6, -1.33); put(box, 0xcfe3ea, 0.4, 0.95, 0.035, 0, 0.6, -1.32);
    } else if (kind === 'museum') {
      const arts = [[0x5b8fd6, 0x4d7a4a], [0xd9825b, 0x7a4f8a], [0xd9a441, 0xb4413c], [0x2f9c95, 0xf3ead8]];
      [-1.75, -0.65, 0.65, 1.75].forEach((x, k) => frame(x, 1.25, -2.02, 0.62, 0.5, false, ...arts[k])); for (const [x, k] of [[-2.62, 0], [2.62, 2]]) [-1.1, 0, 1.0].forEach((z, j) => frame(x, 1.25, z, 0.66, 0.52, true, ...arts[(k + j) % 4]));
      rug(0, 1.15, 2.6, 0.7, 0x8c2f39); for (const x of [-1.7, 1.7]) { put(box, 0x8c2f39, 0.9, 0.1, 0.3, x, 0.28, 0.75); for (const q of [-0.36, 0.36]) put(box, DARK, 0.05, 0.24, 0.24, x + q, 0.12, 0.75); }
      for (const x of [-1.95, -0.65, 0.65, 1.95]) { put(cyl, 0xc9973b, 0.025, 0.5, 0.025, x, 0.25, 0.12); put(ball, 0xc9973b, 0.045, 0.045, 0.045, x, 0.52, 0.12); } for (const x of [-1.3, 0, 1.3]) put(box, 0x8c2f39, 1.28, 0.03, 0.03, x, 0.44, 0.12); plant(-2.4, 1.75, 1.5); plant(2.4, 1.75, 1.5); for (const x of [-1.3, 0, 1.3]) { put(cyl, DARK, 0.01, 0.7, 0.01, x, 2.5, -0.5); put(cone, 0xc9973b, 0.16, 0.16, 0.16, x, 2.1, -0.5); put(ball, 0xffe2a8, 0.06, 0.06, 0.06, x, 2.02, -0.5, 0, true); }
    } else if (kind === 'shrine') {
      rug(0, 0.35, 0.9, 1.1, 0x8c2f39); for (const x of [-0.95, 0.95]) for (const z of [-0.9, -0.2]) { put(cyl, 0xc9973b, 0.09, 0.03, 0.09, x, 0.02, z); put(cyl, 0xc9973b, 0.025, 0.4, 0.025, x, 0.22, z); put(cyl, 0xc9973b, 0.08, 0.03, 0.08, x, 0.43, z); put(ball, 0xffb347, 0.025, 0.05, 0.025, x, 0.48, z, 0, true); }
      for (let k = 0; k < 11; k++) put(ball, k % 2 ? 0xf59e2f : 0xf6d34a, 0.045, 0.04, 0.045, -0.5 + k * 0.1, 0.05, -0.36); for (const x of [-0.48, 0.48]) { put(cyl, 0xb5653a, 0.07, 0.1, 0.07, x, 0.06, -0.6); put(ball, 0xf472b6, 0.08, 0.07, 0.08, x, 0.15, -0.6); }
    } else if (kind === 'tomb') {
      put(box, 0xcdae78, 0.8, 0.2, 1.3, 0, 0.1, -0.35); put(box, 0xd9a441, 0.56, 0.26, 1.1, 0, 0.32, -0.35); put(box, 0x2f6f8f, 0.58, 0.05, 0.9, 0, 0.44, -0.3); put(ball, 0xd9a441, 0.17, 0.14, 0.2, 0, 0.49, -0.75); put(box, 0x2f6f8f, 0.4, 0.07, 0.24, 0, 0.5, -0.82); for (let k = 0; k < 5; k++) put(box, 0xd9a441, 0.6, 0.06, 0.06, 0, 0.45, -0.52 + k * 0.17);
      for (const x of [-1, 1]) { for (const [z, c] of [[-1.05, 0xb5653a], [-0.7, 0xd9a441], [-0.35, 0x2f9c95]]) { put(cyl, c, 0.1, 0.26, 0.1, x * 1.05, 0.14, z); put(ball, c, 0.11, 0.09, 0.11, x * 1.05, 0.3, z); } put(cyl, WOOD, 0.03, 0.5, 0.03, x * 1.1, 0.5, 0.5); put(ball, 0xff9a3c, 0.07, 0.11, 0.07, x * 1.1, 0.82, 0.5, 0, true); for (let k = 0; k < 4; k++) put(box, [0x2f6f8f, 0xb4413c, 0xd9a441, 0x4d7a4a][k], 0.03, 0.22, 0.16, x * 1.3, 0.75, -0.9 + k * 0.32); }
      put(box, 0x6b4a2a, 0.5, 0.24, 0.32, -0.85, 0.12, 0.2); put(box, 0xd9a441, 0.44, 0.06, 0.26, -0.85, 0.26, 0.2); rug(0, 0.75, 0.8, 0.5, 0x2f6f8f);
    } else if (!bare) { // a shared hall
      sofa(-1.1, -0.45, Math.PI / 2); sofa(1.1, -0.45, -Math.PI / 2, soft); rug(0, -0.4, 1.4, 1.1); put(cyl, WOOD, 0.34, 0.035, 0.34, 0, 0.3, -0.42); put(cyl, DARK, 0.05, 0.3, 0.05, 0, 0.15, -0.42); put(cyl, 0xffffff, 0.05, 0.1, 0.05, 0, 0.37, -0.42); for (const [x, z] of [[0, 0], [.04, .03], [-.04, .02]]) put(ball, 0xf472b6, 0.04, 0.04, 0.04, x, 0.46, -0.42 + z);
      if (!open) { shelf(0, -1.24, 0, 'books'); for (const x of [-0.95, 0.95]) plant(x, -1.15, 1.25); } for (const x of [-0.3, 0.3]) stool(x, 0.12); plant(1.12, 0.7); put(box, WOOD, 0.3, 0.3, 0.5, -1.12, 0.15, 0.65); put(ball, 0xc9973b, 0.07, 0.1, 0.07, -1.12, 0.4, 0.65);
    }
    if (lift) { // brushed doors with a lit call button
      const back = lift === 'back', z = back ? -1.3 : 1.33, x = back ? -0.2 : -0.98, o = back ? 1 : -1, w = back ? 0.62 : 0.5;
      put(box, 0x8a6a3a, w + 0.12, 1.12, 0.06, x, 0.56, z); for (const q of [-1, 1]) put(box, 0xb4bcc4, w / 2 - 0.01, 1.04, 0.07, x + q * w / 4, 0.53, z + o * 0.01); put(box, 0x22303c, 0.24, 0.07, 0.07, x, 1.17, z); put(ball, 0x7ef0a0, 0.02, 0.02, 0.02, x + w / 2 + 0.12, 0.6, z + o * 0.03, 0, true);
    }
    g.scale.set(hx / 1.37, fit, hz / 1.37);
    if (!open && by) { // a small plaque tells who designed the place, or which floor this is
      const cv = document.createElement('canvas'); cv.width = 256; cv.height = 56; const c = cv.getContext('2d');
      c.fillStyle = '#f3ead8'; c.fillRect(0, 0, 256, 56); c.strokeStyle = '#8a5a33'; c.lineWidth = 5; c.strokeRect(3, 3, 250, 50); c.fillStyle = '#4a3222'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.font = 'bold 22px serif'; c.fillText(plain ? by : `Designed by ${by}`, 128, 29, 236);
      const m = new THREE.Mesh(new THREE.PlaneGeometry(0.5, 0.11), new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(cv) })); m.position.set(0, Math.min(kind === 'stars' ? 1.2 : 1.24, top - 0.07), -1.27); m.userData.plaque = true; g.add(m);
    }
    return g;
  }

  // A big room is furnished in four parts, with a way through the middle
  function layout(kinds, o) {
    if (Math.min(o.hx, o.hz) < 2.1) return furnish(kinds[0], o);
    const g = new THREE.Group(), hx = o.hx / 2 - .22, hz = o.hz / 2 - .12;
    [[-1, -1], [1, -1], [-1, 1], [1, 1]].forEach(([x, z], i) => { const f = furnish(kinds[i % kinds.length], { ...o, hx, hz, by: '', lift: '', open: o.open || i > 1, flip: x > 0 }); f.position.set(x * (o.hx - hx), 0, z * (o.hz - hz)); g.add(f); });
    if (o.lift || o.by) { const f = furnish('none', { ...o, hx: 1.37, hz: 1.37, bare: true }); f.position.z = o.lift === 'front' ? o.hz - 1.37 : 1.37 - o.hz; g.add(f); }
    return g;
  }

  // ---------------------------------------------------------------- the city's own rooms
  // A room is furnished the first time a visitor comes near it, so loading stays quick and nothing far away costs anything.
  const PAIRS = [[0x2f6f8f, 0xf3d9b1], [0xb4413c, 0xf1e3cf], [0x4d7a4a, 0xf0dcc0], [0x7a4f8a, 0xf4d4dc], [0xc9822f, 0xd8e6ea], [0x2f9c95, 0xf6e6c9], [0xa8556b, 0xe9e3d0], [0x3f5f9c, 0xf0d7a8]];
  const pair = (n) => PAIRS[Math.abs(Math.round(n * 7.3)) % PAIRS.length];
  const flipped = (r) => Math.round(Math.abs(r.x * 5 + r.z)) % 2 === 1;
  function dress(r) {
    const g = new THREE.Group(), [main, soft] = pair(r.x + r.z * 3), flip = flipped(r);
    if (r.home) { const f = window.VyomaHomes.furnish(r, main, soft); f.position.y = 0.085; g.add(f); }
    else for (const q of r.zones || [{}]) {
      const f = furnish(q.kind || r.kind, { hx: q.hx || r.w / 2 - 0.1, hz: q.hz || r.d / 2 - 0.1, H: q.H || r.h - 0.2, main, soft, flip: flip && !r.zones, lift: r.zones ? '' : r.lift, by: r.owner ? `${r.owner}’s home` : '', plain: true });
      f.position.set(q.dx || 0, 0.085, q.dz || 0); g.add(f);
    }
    g.position.set(r.x, r.y, r.z); g.name = 'cityInterior'; g.userData.inner = true;
    localLifeGroup.add(g); r.g = g;
  }

  // Where a citizen sleeps: the bed in the house that carries their name
  function bed(name) {
    const F = window.VyomaFamily, kid = F && F.of(name);
    if (kid) { // the AI children sleep on mats beside the bed, in the house of the founder of their line
      const own = bed(F.root(name)), i = F.TREE.filter(t => F.root(t.name) === F.root(name)).indexOf(kid); if (!own) return null; const way = own.x < own.cx ? 1 : -1;
      return { ...own, x: own.x + way * (0.62 + 0.36 * i), y: own.y - 0.26, len: own.len * 0.8 };
    }
    const r = (window._rooms || []).find(q => q.owner === name), b = r ? null : (window._autoAgentStructures || []).find(q => q.label === `${name} Home` && q.inside);
    if (!r && !b) return null;
    if (r && r.home) return window.VyomaHomes.bed(r);
    const x = (r || b).x, z = (r || b).z, hx = r ? r.w / 2 - 0.1 : b.inside - 0.1, hz = r ? r.d / 2 - 0.1 : hx, fit = Math.min(Math.max(0.78, Math.min(1.05, hx / 1.37)), ((r ? r.h - 0.2 : 1.42) - 0.02) / 1.4);
    if (r && r.zones) { const q = r.zones[0], k = Math.min(Math.max(0.78, Math.min(1.05, Math.min(q.hx, q.hz) / 1.37)), (q.H - 0.02) / 1.4), bx = x + q.dx; return { cx: bx, cz: z, x: bx - 0.92 * q.hx / 1.37, y: r.y + 0.085 + 0.33 * k + 0.05, head: z - 1.2 * q.hz / 1.37, len: q.hz / 1.37, door: Math.hypot(r.w, r.d) * 0.52 + 0.7 }; }
    return { cx: x, cz: z, x: x - 0.92 * hx / 1.37 * (r && flipped(r) ? -1 : 1), y: (r ? r.y + 0.085 : b.y + 0.2) + 0.33 * fit + 0.05, head: z - 1.2 * hz / 1.37, len: 1.0 * hz / 1.37, door: r ? Math.hypot(r.w, r.d) * 0.52 + 0.7 : b.inside * 1.12 + 1 };
  }

  // ---------------------------------------------------------------- lifts and upper floors
  // Only the floor the visitor stands on exists; the next ride replaces it.
  const TOWER = [['office', 'Office'], ['books', 'Library'], ['home', 'Sky home'], ['work', 'Workshop'], ['kitchen', 'Sky café'], ['art', 'Gallery'], ['office', 'Meeting floor'], ['music', 'Music room'], ['care', 'Health floor'], ['stars', 'Observatory'], ['calm', 'Quiet room'], ['play', 'Play floor'], ['home', 'Family flat']];
  const FLATS = [['home', 'Flat'], ['home', 'Flat'], ['play', 'Children’s floor'], ['home', 'Flat'], ['books', 'Reading floor'], ['home', 'Flat'], ['calm', 'Quiet room']];
  let open = null, at = null, level = 0;
  function plan(b, n) { // what is on floor n
    if (b.kind === 'apartment') { const f = FLATS[(n - 1) % FLATS.length]; return [f[0], f[1] === 'Flat' ? `Flat ${n}` : f[1]]; }
    if (b.kind === 'home') return [b.rooms[0], 'Upstairs'];
    if (b.rooms) { const k = b.rooms[(n - 1) % b.rooms.length]; return [k, ({ home: 'Living floor', office: 'Office', care: b.kind === 'hospital' ? 'Ward' : 'Health floor' })[k] || 'Upper floor']; }
    return TOWER[(n * 5 + Math.round(Math.abs(b.x + b.z))) % TOWER.length];
  }
  function closeFloor() {
    if (!open) return;
    localLifeGroup.remove(open);
    const shared = new Set(Object.values(unit || {}));
    open.traverse(o => { if (o.isMesh) { if (!shared.has(o.geometry)) o.geometry.dispose(); if (o.material.map && o.userData.plaque) { o.material.map.dispose(); o.material.dispose(); } } });
    open = null;
  }
  function openFloor(b, n) {
    closeFloor(); ready();
    const f = b.floors[n - 1], h = f.half, H = f.h, [kind, label] = plan(b, n), [main, soft] = pair(b.x + b.z + n * 2.3), g = new THREE.Group(), t = 0.06, { box } = unit;
    const wall = new THREE.MeshStandardMaterial({ color: soft, roughness: 0.42, emissive: soft, emissiveIntensity: 0.22 }), trim = new THREE.MeshStandardMaterial({ color: 0x7a5233, roughness: 0.6 }), white = new THREE.MeshStandardMaterial({ color: 0xf3ead8, roughness: 0.8 });
    const add = (m, sx, sy, sz, x, y, z) => { const q = new THREE.Mesh(box, m); q.scale.set(sx, sy, sz); q.position.set(x, y, z); g.add(q); };
    const floor = new THREE.Mesh(new THREE.BoxGeometry(h * 2, 0.08, h * 2), new THREE.MeshStandardMaterial({ color: 0xb98a5a, roughness: 0.55 })); floor.position.y = -0.04; g.add(floor);
    add(white, h * 2, 0.05, h * 2, 0, H, 0); add(wall, h * 2, H, t, 0, H / 2, -h);
    const low = 0.5, high = Math.min(H - 0.1, 0.98); // windows at eye height on three sides look out over the city
    for (const x of [-1, 1]) {
      add(wall, t, low, h * 2, x * h, low / 2, 0); add(wall, t, H - high, h * 2, x * h, (H + high) / 2, 0); add(trim, t + 0.05, 0.03, h * 2, x * (h - 0.01), low, 0);
      for (const z of [-0.96, -0.32, 0.32, 0.96]) add(wall, t, high - low, 0.1, x * h, (low + high) / 2, z * h);
    }
    add(wall, h * 2, low, t, 0, low / 2, h); add(wall, h * 2, H - high, t, 0, (H + high) / 2, h); add(trim, h * 2, 0.03, t + 0.05, 0, low, h - 0.01);
    for (const x of [-0.96, -0.32, 0.32, 0.96]) add(wall, 0.1, high - low, t, x * h, (low + high) / 2, h);
    g.add(layout([kind, kind, 'hall', kind === 'office' ? 'books' : 'office'], { hx: h - 0.06, hz: h - 0.06, H: H - 0.03, main, soft, flip: n % 2 === 0, lift: 'front', by: `Floor ${n} · ${label}`, plain: true }));
    g.position.set(b.x, f.y, b.z); g.name = 'liftFloor'; g.userData.inner = true;
    localLifeGroup.add(g); open = g;
    return label;
  }
  const top = (b) => (b.floors || []).length + (b.roofY ? 1 : 0);
  function nearest() {
    let best = null, far = Infinity;
    for (const b of window._elevators || []) { const d = Math.hypot(walkX - b.x, walkZ - b.z); if (d <= b.r + 1.4 && d < far) { far = d; best = b; } }
    return best;
  }
  function ride(b, n) {
    if (!b) return;
    n = Math.max(0, Math.min(top(b), n));
    const floors = (b.floors || []).length;
    at = b; level = n;
    if (n === 0) { closeFloor(); walkRoofY = null; currentRoofBuilding = null; walkX = b.x; walkZ = b.z + (b.half || 1) * 0.7; walkYaw = 0; walkPitch = 0; appendChat(`🛗 Back on the ground floor of ${b.name}.`, 'bot'); return; }
    currentRoofBuilding = b; walkX = b.x;
    if (n > floors) { closeFloor(); walkRoofY = b.roofY; walkZ = b.z + (b.ledge || 0); walkYaw = b.ledge ? Math.PI : 0; walkPitch = -0.15; // out on the ledge, looking over the city
      appendChat(`🛗 ${b.name}: rooftop.`, 'bot'); return; }
    const name = openFloor(b, n);
    walkRoofY = b.floors[n - 1].y - 0.11; walkZ = b.z + b.floors[n - 1].half * 0.72; walkYaw = 0; walkPitch = -0.02;
    appendChat(`🛗 ${b.name}: floor ${n}, ${name}.`, 'bot');
  }
  let panel, label, up, down, due = 0;
  function makePanel() {
    panel = document.createElement('div'); panel.id = 'liftPanel';
    const btn = (text, title, step) => { const e = document.createElement('button'); e.type = 'button'; e.textContent = text; e.title = title; e.setAttribute('aria-label', title); e.addEventListener('click', () => { const b = walkRoofY !== null ? at : nearest(); ride(b, (walkRoofY !== null ? level : 0) + step); e.blur(); }); return e; };
    down = btn('▼', 'Lift down one floor', -1); up = btn('▲', 'Lift up one floor', 1); label = document.createElement('span');
    panel.append(down, label, up); document.getElementById('dpad').parentNode.appendChild(panel);
  }
  function update() {
    if (!panel) makePanel();
    const ground = viewMode === 'surface', aloft = ground && walkRoofY !== null && at && currentRoofBuilding === at;
    if (!aloft) { if (open) closeFloor(); level = 0; }
    else if (level <= (at.floors || []).length) { // stay within the walls of an upper floor
      const h = at.floors[level - 1].half - 0.2;
      walkX = Math.max(at.x - h, Math.min(at.x + h, walkX)); walkZ = Math.max(at.z - h, Math.min(at.z + h, walkZ));
    }
    const now = performance.now(); if (now < due) return; due = now + 150;
    const b = aloft ? at : ground ? nearest() : null;
    panel.style.display = b && top(b) ? 'flex' : 'none';
    if (b) {
      const all = (b.floors || []).length, text = level === 0 ? 'Ground' : level > all ? 'Roof' : `Floor ${level}`;
      label.textContent = `${b.name}\n🛗 ${text} / ${all}`; up.disabled = level >= top(b); down.disabled = level === 0;
    }
    if (!ground) return;
    let next = null, close = 13;
    for (const r of window._rooms || []) {
      const d = Math.hypot(walkX - r.x, walkZ - r.z);
      if (r.g) r.g.visible = d < 22; else if (d < close && walkRoofY === null) { close = d; next = r; }
    }
    if (next) dress(next); // one room at a time keeps walking smooth
  }
  // Panels without the dropped faces: the same from the street, and see-through from a room behind them
  function skin(...drop) {
    const g = new THREE.BoxGeometry(1, 1, 1), sides = ['right', 'left', 'top', 'bottom', 'front', 'back'];
    g.setIndex(Array.from(g.index.array).filter((_, i) => !drop.includes(sides[Math.floor(i / 6)]))); g.clearGroups(); return g;
  }
  const stack = (y0, step, h, half, count) => Array.from({ length: Math.max(0, count) }, (_, i) => ({ y: y0 + i * step, h, half }));

  window.VyomaRooms = { bed, what: plan, kindOf, furnish, layout, skin, stack, ride, nearest, update, get building() { return at; }, floorName: () => at && level <= (at.floors || []).length ? `Floor ${level}` : 'Rooftop' };
})();
