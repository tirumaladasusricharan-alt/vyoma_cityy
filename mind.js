// Citizens' mind, browser side: memories, the rhythm of their own thoughts, and the few
// things a thought may do in the 3D city (say, move, remember, build, found a town).
// The server already checks every thought; everything is checked again here, and nothing
// a thought contains is ever run as code or inserted as HTML.
(() => {
  'use strict';
  const PHONE = Math.min(window.innerWidth, window.innerHeight) <= 600 || matchMedia('(pointer: coarse)').matches;
  const CAP = PHONE ? 14 : 26, KEEP = PHONE ? 8 : 14;      // citizen-designed buildings per visit / remembered for next time
  const GAP = 75000, GAP_IDLE = 240000, GAP_OFF = 180000;  // time between their own thoughts
  const STORE = 'vyomaMind1';
  const PLACES = {
    cafe: [-4.6, -2.4, 'the Café'], clinic: [5.6, -9.6, 'the Clinic'], salon: [-4.6, -9.6, 'the Salon'], temple: [13, -8, 'the Temple'],
    tower: [-5, -14.2, 'the Tower Lobby'], park: [5.2, 1.9, 'the Park'], plaza: [2.4, -1.2, 'the Plaza'], construction: [9.5, 2.2, 'the Construction Site']
  };
  const CARE = { // looking after the planet: where they go and what they are seen doing
    plant_tree: ['park', 'Planting a tree'], water_trees: ['park', 'Watering the trees'], feed_animals: ['plaza', 'Feeding the animals'],
    clean_park: ['park', 'Cleaning the park'], check_water: ['plaza', 'Checking the water'], fix_lamps: ['construction', 'Repairing street lamps']
  };
  const TREES = PHONE ? 8 : 16;
  const COLORS = {
    white: 0xf1f5f9, cream: 0xfef3c7, sand: 0xe7d3a8, brick: 0xb45309, terracotta: 0xc2603a, rose: 0xf4a3b4, green: 0x4d9a5b,
    teal: 0x2f9c95, blue: 0x5b8fd6, indigo: 0x5557b8, slate: 0x475569, gold: 0xd9a441
  };
  const SHAPES = ['house', 'tower', 'hall', 'round', 'glasshouse', 'pavilion', 'stepped'];
  const ROOFS = ['flat', 'gable', 'dome', 'garden', 'spire', 'solar'];
  const FEATURES = ['trees', 'lamps', 'benches', 'flowers', 'fountain', 'solar', 'flag', 'playground', 'telescope', 'chimney'];
  const DISTRICTS = { center: null, north: -Math.PI / 2, south: Math.PI / 2, east: 0, west: Math.PI };
  const HARM = /\b(?:kill|murder|hurt|harm|attack|poison|bomb|shoot|torture|burn|destroy|demolish|pollute|steal|drown|slaughter|weapon)(?:s|ed|ing)?\b/i;

  const plain = (v, n) => typeof v === 'string' ? v.replace(/[<>{}`\\\x00-\x1f]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, n) : '';
  const oneOf = (v, list, other) => list.includes(v) ? v : other;
  const people = () => organisms.filter(o => o.stage >= 4);
  const byName = (n) => people().find(p => p.personName === n);

  // ---------------------------------------------------------------- memories
  let store = { minds: {}, builds: [], towns: [], trees: [] };
  try {
    const s = JSON.parse(localStorage.getItem(STORE) || '{}');
    if (s && typeof s.minds === 'object' && s.minds) store.minds = s.minds;
    if (s && Array.isArray(s.builds)) store.builds = s.builds.slice(-KEEP);
    if (s && Array.isArray(s.trees)) store.trees = s.trees.slice(-TREES);
    if (s && Array.isArray(s.towns)) store.towns = s.towns.slice(-8);
  } catch (_) { /* storage blocked or damaged: start fresh */ }
  const save = () => { try { localStorage.setItem(STORE, JSON.stringify(store)); } catch (_) { /* full or blocked */ } };
  const list = (v) => Array.isArray(v) ? v.filter(x => typeof x === 'string') : [];
  function mind(name) {
    const m = Object.prototype.hasOwnProperty.call(store.minds, name) && store.minds[name] || {};
    return (store.minds[name] = { mem: list(m.mem).slice(-8), hist: list(m.hist).slice(-6), goal: plain(m.goal, 100), date: plain(m.date, 20), today: list(m.today).slice(-5) });
  }
  // What each citizen has done today, so their day goes on instead of starting over with every thought
  function dayOf(name) {
    const m = mind(name), now = new Date().toDateString();
    if (m.date !== now) { m.date = now; m.today = []; }
    return m;
  }
  function remember(name, text) {
    const t = plain(text, 140), m = mind(name);
    if (t && !m.mem.includes(t)) { m.mem.push(t); m.mem = m.mem.slice(-8); }
  }

  // ---------------------------------------------------------------- free ground
  const taken = [], known = new WeakSet();
  // Note the real outline of everything standing in the city: roads, paths, parks, trees, lamps, buildings.
  function survey(first) {
    const moving = new Set(); organisms.forEach(o => { moving.add(o.worldMesh); if (o.vehicleMesh) moving.add(o.vehicleMesh); });
    cityAnimals.forEach(a => moving.add(a.mesh));
    const box = new THREE.Box3();
    localLifeGroup.children.forEach((c) => {
      if (known.has(c) || moving.has(c)) return;
      known.add(c);
      if (c.isInstancedMesh || c.isPoints || (!first && !c.isGroup)) return; // later plain meshes are the graphics layer's copies
      c.updateMatrixWorld(true); box.setFromObject(c);
      if (box.isEmpty() || box.min.y > 5) return;
      taken.push([box.min.x, box.max.x, box.min.z, box.max.z]);
    });
  }
  function isFree(x, z, h) {
    if (Math.hypot(x, z + 6) + h * 1.5 > 50 || localHeight(x, z) < 0.05) return false;
    const gap = 0.35;
    if (Math.abs(x) < 2.4 + h + gap || Math.abs(z + 6) < 2.4 + h + gap) return false;                        // boulevards and sidewalks
    for (const r of [12.5, 26, 40]) if (Math.abs(Math.abs(x) - r) < 0.9 + h + gap || Math.abs(Math.abs(z + 6) - r) < 0.9 + h + gap) return false; // ring roads
    if (Math.hypot(x - walkX, z - walkZ) < h + 2) return false;                                              // never on top of the visitor
    if (taken.some(b => x + h + gap > b[0] && x - h - gap < b[1] && z + h + gap > b[2] && z - h - gap < b[3])) return false;
    return (window._cityBuildingFootprints || []).every(b => Math.hypot(x - b.x, z - b.z) >= b.r + h + 0.5);
  }
  function findPlot(district, h) {
    survey(false);
    const turn = DISTRICTS[district], free = []; // every free plot, best match for the wished district first
    for (let gx = -50; gx <= 50; gx += 1.5) for (let gz = -56; gz <= 44; gz += 1.5) {
      const x = gx + Math.random() * .7, z = gz + Math.random() * .7;
      if (!isFree(x, z, h)) continue;
      const r = Math.hypot(x, z + 6), off = typeof turn === 'number' ? Math.abs(Math.atan2(Math.sin(Math.atan2(z + 6, x) - turn), Math.cos(Math.atan2(z + 6, x) - turn))) * 40 : 0;
      free.push([r + off, x, z]);
    }
    if (!free.length) return null;
    const best = free.sort((a, b) => a[0] - b[0])[Math.floor(Math.random() * Math.min(12, free.length))];
    return [best[1], best[2]];
  }

  // ---------------------------------------------------------------- building
  let unit;
  function checkedPlan(p) {
    if (!p || typeof p !== 'object') return null;
    const name = plain(p.name, 28).replace(/[^\p{L}\p{N} '&-]/gu, ''), what = plain(p.what, 28).replace(/[^\p{L}\p{N} '&-]/gu, '');
    if (!name || !what || HARM.test(name + ' ' + what)) return null;
    return {
      name, what, why: plain(p.why, 140), shape: oneOf(p.shape, SHAPES, 'house'), roof: oneOf(p.roof, ROOFS, 'flat'), size: oneOf(p.size, ['small', 'medium', 'large'], 'medium'),
      color: oneOf(p.color, Object.keys(COLORS), 'cream'), accent: oneOf(p.accent, Object.keys(COLORS), 'slate'), district: oneOf(p.district, Object.keys(DISTRICTS), 'center'),
      floors: Math.max(1, Math.min(8, Math.round(Number(p.floors)) || 1)), features: list(p.features).filter(f => FEATURES.includes(f)).slice(0, 3)
    };
  }
  const titled = (p) => p.name.toLowerCase().includes(p.what.toLowerCase()) ? p.name : `${p.name} (${p.what})`;
  const halfOf = (p) => ({ small: 1.15, medium: 1.45, large: 1.85 })[p.size] + 0.3; // half a plot, with its garden strip

  // ---------------------------------------------------------------- interiors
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
    ['play', /play|kid|child|toy|game|sport|gym/i],
    ['home', /home|house|villa|cottage|apartment|hut|cabin|residen|lodge|inn\b/i]
  ];
  const roomKind = (p) => (ROOMS.find(r => r[1].test(p.what)) || ROOMS.find(r => r[1].test(p.name)) || [p.shape === 'glasshouse' ? 'garden' : 'hall'])[0];

  function furnish(p, half, open, by) {
    const g = new THREE.Group(), s = half / 1.37, { box, cyl, ball, cone, dome } = unit, mats = {};
    const mat = (hex, lit) => mats[hex + (lit ? 'l' : '')] = mats[hex + (lit ? 'l' : '')] || (lit ? new THREE.MeshBasicMaterial({ color: hex }) : new THREE.MeshStandardMaterial({ color: hex, roughness: 0.7 }));
    const put = (geo, hex, sx, sy, sz, x, y, z, ry = 0, lit = false) => { const m = new THREE.Mesh(geo, mat(hex, lit)); m.scale.set(sx, sy, sz); m.position.set(x, y, z); m.rotation.y = ry; g.add(m); return m; };
    const WOOD = 0x8a5a33, DARK = 0x4a3222, PALE = 0xd8b88a, CREAM = 0xf3ead8, main = COLORS[p.accent], soft = COLORS[p.color], BOOKS = [0xb4413c, 0x2f6f8f, 0xd9a441, 0x4d7a4a, 0x7a4f8a, 0xe0d5c0];
    // pieces
    const rug = (x, z, w, d, hex = main) => { put(box, CREAM, w, 0.012, d, x, 0.012, z); put(box, hex, w * 0.88, 0.014, d * 0.84, x, 0.016, z); put(box, CREAM, w * 0.6, 0.016, d * 0.5, x, 0.019, z); };
    const plant = (x, z, k = 1) => { put(cyl, 0xb5653a, 0.1 * k, 0.17 * k, 0.1 * k, x, 0.085 * k, z); for (const [a, b, c, r] of [[0, .33, 0, .13], [.08, .25, .04, .1], [-.07, .27, -.05, .1], [.01, .43, -.02, .09]]) put(ball, 0x3f8f4a, r * k, r * 1.15 * k, r * k, x + a * k, b * k, z + c * k); };
    const table = (x, z, w, d, h = 0.36, hex = WOOD) => { put(box, hex, w, 0.04, d, x, h, z); for (const a of [-1, 1]) for (const b of [-1, 1]) put(box, DARK, 0.035, h, 0.035, x + a * (w / 2 - 0.04), h / 2, z + b * (d / 2 - 0.04)); };
    const stool = (x, z, hex = main) => { put(cyl, DARK, 0.025, 0.2, 0.025, x, 0.1, z); put(cyl, hex, 0.1, 0.045, 0.1, x, 0.22, z); };
    const sofa = (x, z, ry, hex = main) => { const c = Math.cos(ry), n = Math.sin(ry), at = (a, b) => [x + a * c + b * n, z - a * n + b * c], b = (hx, sx, sy, sz, a, y, d) => { const [px, pz] = at(a, d); put(box, hx, sx, sy, sz, px, y, pz, ry); }; b(hex, 0.9, 0.17, 0.4, 0, 0.12, 0); b(hex, 0.9, 0.32, 0.1, 0, 0.3, -0.16); b(hex, 0.1, 0.25, 0.4, -0.45, 0.17, 0); b(hex, 0.1, 0.25, 0.4, 0.45, 0.17, 0); b(CREAM, 0.2, 0.18, 0.07, -0.24, 0.3, -0.07); b(0xd9a441, 0.2, 0.18, 0.07, 0.24, 0.3, -0.07); };
    const shelf = (x, z, ry, fill) => { const c = Math.cos(ry), n = Math.sin(ry), b = (hx, sx, sy, sz, a, y, d = 0) => put(box, hx, sx, sy, sz, x + a * c + d * n, y, z - a * n + d * c, ry); b(DARK, 0.78, 1.16, 0.03, 0, 0.58, -0.08); for (const a of [-0.39, 0.39]) b(WOOD, 0.03, 1.18, 0.2, a, 0.59); for (let k = 0; k < 5; k++) { b(WOOD, 0.78, 0.03, 0.2, 0, 0.03 + k * 0.285); if (k < 4) for (let j = 0; j < 8; j++) { if (fill === 'books') { const h = 0.16 + ((j * 7 + k * 5) % 5) * 0.014; b(BOOKS[(j * 3 + k) % 6], 0.062, h, 0.13, -0.32 + j * 0.088, 0.045 + k * 0.285 + h / 2, 0.02); } else if (j % 2 === 0) b(fill[(j / 2 + k) % fill.length], 0.12, 0.12 + (j % 3) * 0.03, 0.12, -0.28 + j * 0.093, 0.115 + k * 0.285, 0.02); } } };
    const frame = (x, y, z, w, h, side, a = main, b = soft) => { const W = side ? [0.03, h + 0.07, w + 0.07] : [w + 0.07, h + 0.07, 0.03], I = side ? [0.04, h, w] : [w, h, 0.04], half2 = side ? [0.045, h * 0.45, w] : [w, h * 0.45, 0.045]; put(box, 0xc9973b, ...W, x, y, z); put(box, a, ...I, x, y, z); put(box, b, ...half2, x, y - h * 0.27, z); put(ball, 0xf6e3a1, side ? 0.03 : h * 0.14, h * 0.14, side ? h * 0.14 : 0.03, x, y + h * 0.2, z); };
    const counter = (x, z, w, hex = main) => { put(box, hex, w, 0.42, 0.3, x, 0.21, z); put(box, PALE, w + 0.06, 0.04, 0.36, x, 0.44, z); for (let k = 0; k < 4; k++) put(box, CREAM, 0.02, 0.34, 0.31, x - w / 2 + (k + 0.5) * w / 4, 0.21, z); };
    const pendant = (x, z, hex = 0xffe2a8) => { put(cyl, DARK, 0.008, 0.3, 0.008, x, 1.27, z); put(cone, main, 0.15, 0.13, 0.15, x, 1.12, z); put(ball, hex, 0.055, 0.055, 0.055, x, 1.05, z, 0, true); };

    const kind = roomKind(p);
    if (!open) { pendant(-0.5, -0.15); pendant(0.5, -0.15); if (['home', 'care', 'play'].includes(kind)) { frame(-0.62, 0.98, -1.33, 0.36, 0.28, false); frame(0.62, 0.98, -1.33, 0.36, 0.28, false, soft, 0x2f6f8f); } }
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
      for (const x of [-0.14, 0.14]) { const l = put(box, WOOD, 0.03, 0.9, 0.03, -0.55 + x, 0.45, -0.75); l.rotation.z = x; } const c = put(box, 0xffffff, 0.42, 0.5, 0.03, -0.55, 0.62, -0.72); c.rotation.x = -0.12; put(ball, 0xf472b6, 0.1, 0.12, 0.02, -0.6, 0.66, -0.7); put(ball, 0x5b8fd6, 0.08, 0.07, 0.02, -0.47, 0.55, -0.69);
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
    } else { // a shared hall
      sofa(-1.1, -0.45, Math.PI / 2); sofa(1.1, -0.45, -Math.PI / 2, soft); rug(0, -0.4, 1.4, 1.1); put(cyl, WOOD, 0.34, 0.035, 0.34, 0, 0.3, -0.42); put(cyl, DARK, 0.05, 0.3, 0.05, 0, 0.15, -0.42); put(cyl, 0xffffff, 0.05, 0.1, 0.05, 0, 0.37, -0.42); for (const [x, z] of [[0, 0], [.04, .03], [-.04, .02]]) put(ball, 0xf472b6, 0.04, 0.04, 0.04, x, 0.46, -0.42 + z);
      if (!open) { shelf(0, -1.24, 0, 'books'); for (const x of [-0.95, 0.95]) plant(x, -1.15, 1.25); } for (const x of [-0.3, 0.3]) stool(x, 0.12); plant(1.12, 0.7); put(box, WOOD, 0.3, 0.3, 0.5, -1.12, 0.15, 0.65); put(ball, 0xc9973b, 0.07, 0.1, 0.07, -1.12, 0.4, 0.65);
    }
    g.scale.set(s, Math.max(0.78, Math.min(1.05, s)), s); g.position.y = 0.2;
    if (!open && by) { // a small plaque tells who designed the place
      const cv = document.createElement('canvas'); cv.width = 256; cv.height = 56; const c = cv.getContext('2d');
      c.fillStyle = '#f3ead8'; c.fillRect(0, 0, 256, 56); c.strokeStyle = '#8a5a33'; c.lineWidth = 5; c.strokeRect(3, 3, 250, 50); c.fillStyle = '#4a3222'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.font = 'bold 22px serif'; c.fillText(`Designed by ${by}`, 128, 29, 236);
      const m = new THREE.Mesh(new THREE.PlaneGeometry(0.5, 0.11), new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(cv) })); m.position.set(0, kind === 'stars' ? 1.2 : 1.24, -1.27); g.add(m);
    }
    return g;
  }

  function shapeOf(p, by) {
    unit = unit || { box: new THREE.BoxGeometry(1, 1, 1), cyl: new THREE.CylinderGeometry(1, 1, 1, 20), dome: new THREE.SphereGeometry(1, 18, 10, 0, Math.PI * 2, 0, Math.PI / 2), ball: new THREE.SphereGeometry(1, 10, 8), cone: new THREE.ConeGeometry(1, 1, 14) };
    const g = new THREE.Group(), w = halfOf(p) - 0.3, W = w * 2, GROUND = 1.5, DOOR = 0.46; // ground floor is a real room with an open doorway
    const std = (hex, rough = 0.65, metal = 0) => new THREE.MeshStandardMaterial({ color: hex, roughness: rough, metalness: metal }), glow = (hex) => new THREE.MeshBasicMaterial({ color: hex });
    const wall = std(COLORS[p.color]), trim = std(COLORS[p.accent]), stone = std(0xcbd5e1, 0.8), dark = std(0x334155, 0.5), main2 = std(0x8c5a3c, 0.95), wood = std(0x7a4a28, 0.6), leaf = std(0x3f8f4a, 0.9), glass = glow(0xbae6fd), lit = glow(0xfef08a), bulb = glow(0xfde68a);
    const add = (geo, mat, sx, sy, sz, x, y, z, ry = 0) => { const m = new THREE.Mesh(geo, mat); m.scale.set(sx, sy, sz); m.position.set(x, y, z); m.rotation.y = ry; g.add(m); return m; };
    const { box, cyl, dome, ball, cone } = unit;
    add(box, stone, W + 0.5, 0.14, W + 0.5, 0, 0.07, 0);
    const floors = p.shape === 'tower' ? Math.max(3, p.floors) : p.shape === 'pavilion' || p.shape === 'glasshouse' ? 1 : p.shape === 'stepped' ? Math.max(2, Math.min(6, p.floors)) : Math.min(3, p.floors);
    let top = 0.14, rw = W, front = w, round = p.shape === 'round';
    const windows = (y, ww, i) => add(box, i % 3 === 1 ? lit : glass, ww + 0.05, 0.42, ww * 0.8, 0, y, 0) && add(box, i % 3 === 1 ? lit : glass, ww * 0.8, 0.42, ww + 0.05, 0, y, 0);
    const solid = new THREE.MeshStandardMaterial({ color: COLORS[p.color], roughness: 0.42, emissive: COLORS[p.color], emissiveIntensity: 0.22 }), pane = new THREE.MeshStandardMaterial({ color: 0xcdeaf5, roughness: 0.08, transparent: true, opacity: 0.26 });
    const floorMesh = new THREE.Mesh(new THREE.BoxGeometry(round ? W * 0.98 : W, 0.08, round ? W * 0.98 : W), std(0xb98a5a, 0.55)); floorMesh.position.y = 0.16;
    if (!round) g.add(floorMesh); else add(cyl, std(0xb98a5a, 0.5), w, 0.08, w, 0, 0.16, 0);
    // Walls of the ground floor, open at the front so anyone can walk in
    function shell(y, H, mat, t = 0.09) {
      const side = w - DOOR, top2 = 1.24;
      add(box, mat, W, H, t, 0, y + H / 2, -w + t / 2); for (const x of [-1, 1]) { add(box, mat, t, H, W - t, x * (w - t / 2), y + H / 2, t / 2); add(box, mat, side, H, t, x * (DOOR + side / 2), y + H / 2, w - t / 2); }
      add(box, mat, DOOR * 2, H - top2, t, 0, y + top2 + (H - top2) / 2, w - t / 2);
    }
    if (p.shape === 'pavilion') {
      for (const [x, z] of [[-1, -1], [1, -1], [-1, 1], [1, 1], [0, -1]]) add(cyl, wall, 0.1, 1.9, 0.1, x * w * 0.82, 1.09, z * w * 0.82);
            top = 2.04; add(box, trim, W + 0.2, 0.16, W + 0.2, 0, top, 0); top += 0.08;
    } else if (p.shape === 'glasshouse') {
      shell(0.14, 1.7, pane, 0.03); add(box, wall, W, 0.22, 0.08, 0, 0.25, -w + 0.04); for (const x of [-1, 1]) { add(box, wall, 0.08, 0.22, W, x * (w - 0.04), 0.25, 0); add(box, wall, w - DOOR, 0.22, 0.08, x * (DOOR + (w - DOOR) / 2), 0.25, w - 0.04); }
      for (const x of [-1, 0, 1]) for (const z of [-1, 1]) { if (x || z < 0) add(box, trim, 0.08, 1.75, 0.08, x * w * 0.97, 1.0, z * w * 0.97); add(box, trim, 0.08, 1.75, 0.08, z * w * 0.97, 1.0, x * w * 0.97); }
      top = 1.84; for (const k of [-1, 0, 1]) { add(box, trim, W + 0.1, 0.08, 0.08, 0, top, k * w * 0.97); add(box, trim, 0.08, 0.08, W + 0.1, k * w * 0.97, top, 0); } add(box, pane, W, 0.03, W, 0, top + 0.02, 0); top += 0.05;
    } else {
      for (let i = 0; i < floors; i++) {
        const F = i ? 1.15 : GROUND;
        if (p.shape === 'stepped') rw = W * (1 - i * 0.13);
        if (!i) { // ground floor: hollow, with windows seen from both sides
          if (round) {
            const N = 18, seg = 2 * w * Math.tan(Math.PI / N) + 0.02;
            for (let k = 0; k < N; k++) { const a = k / N * 6.2832, door = Math.cos(a) > Math.cos(Math.asin(Math.min(0.95, (DOOR + 0.02) / w))), x = Math.sin(a) * w, z = Math.cos(a) * w; if (door) add(box, solid, seg, F - 1.24, 0.09, x, top + 1.24 + (F - 1.24) / 2, z, a); else { add(box, solid, seg, F, 0.09, x, top + F / 2, z, a); if (k % 3 === 0) add(box, k % 2 ? lit : glass, seg * 0.7, 0.46, 0.13, x, top + 0.78, z, a); } }
            add(cyl, std(0xf3ead8, 0.8), w * 0.97, 0.05, w * 0.97, 0, top + F - 0.04, 0); add(cyl, trim, w + 0.05, 0.12, w + 0.05, 0, top + F + 0.03, 0);
          } else {
            shell(top, F, solid);
            for (const x of [-1, 1]) { for (const z of [-0.45, 0.45]) { add(box, z > 0 ? lit : glass, 0.13, 0.42, w * 0.42, x * (w - 0.045), top + 0.78, z * w); add(box, trim, 0.17, 0.04, w * 0.48, x * (w - 0.045), top + 0.55, z * w); } if (w > 1.3) add(box, glass, (w - DOOR) * 0.55, 0.42, 0.13, x * (DOOR + (w - DOOR) / 2), top + 0.78, w - 0.045); add(box, trim, 0.05, 1.26, 0.13, x * DOOR, top + 0.63, w - 0.03); }
            for (const [x, z] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) add(box, trim, 0.14, F, 0.14, x * w, top + F / 2, z * w);
            add(box, std(0xf3ead8, 0.8), W - 0.1, 0.05, W - 0.1, 0, top + F - 0.03, 0); add(box, trim, W + 0.12, 0.1, W + 0.12, 0, top + F + 0.04, 0);
          }
          top += F; continue;
        }
        if (round) { add(cyl, wall, w, F, w, 0, top + F / 2, 0); add(cyl, trim, w + 0.04, 0.12, w + 0.04, 0, top + F, 0); for (let k = 0; k < 8; k++) { if (i === 0 && k === 2) continue; const a = k / 8 * 6.2832; add(box, (i + k) % 3 ? glass : lit, 0.42, 0.46, 0.1, Math.cos(a) * w, top + 0.64, Math.sin(a) * w, Math.PI / 2 - a); } }
        else {
          add(box, wall, rw, F, rw, 0, top + F / 2, 0); windows(top + 0.68, rw, i);
          for (const [x, z] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) add(box, trim, 0.14, F, 0.14, x * rw / 2, top + F / 2, z * rw / 2);
          add(box, trim, rw + 0.12, 0.1, rw + 0.12, 0, top + F, 0);
        }
        top += F;
      }
      if (p.shape === 'hall') { for (let x = -1; x <= 1; x += 0.5) if (x) add(cyl, stone, 0.1, 1.5, 0.1, x * w * 0.9, 0.89, w + 0.2); add(box, trim, W + 0.1, 0.16, 0.55, 0, 1.7, w + 0.12); }
    }
    // door and sign face south, like the rest of the city
    if (p.shape !== 'pavilion') { add(box, main2, DOOR * 2 + 0.1, 0.02, 0.4, 0, 0.16, front + 0.14); add(box, wood, 0.04, 1.14, 0.42, -DOOR + 0.02, 0.76, front - 0.28); add(ball, bulb, 0.02, 0.02, 0.02, -DOOR + 0.05, 0.72, front - 0.45); } // door mat and the door standing open
    g.add(furnish(p, round ? w * 0.72 : p.shape === 'pavilion' ? w * 0.8 : w - 0.1, p.shape === 'pavilion' || p.shape === 'glasshouse', by));
    if (floors > 1 && p.shape !== 'pavilion' && ['flat', 'garden', 'solar'].includes(p.roof)) g.userData.roofY = top + (p.roof === 'garden' ? 0.2 : 0.08);
    g.userData.room = W;
    const cv = document.createElement('canvas'); cv.width = 256; cv.height = 56;
    const c = cv.getContext('2d'); c.fillStyle = '#0f172a'; c.fillRect(0, 0, 256, 56); c.strokeStyle = '#facc15'; c.lineWidth = 3; c.strokeRect(2, 2, 252, 52);
    c.fillStyle = '#f8fafc'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.font = 'bold 24px sans-serif'; c.fillText(p.name, 128, 29, 238);
    const sign = new THREE.Mesh(new THREE.PlaneGeometry(1.75, 0.38), new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(cv) }));
    sign.position.set(0, p.shape === 'pavilion' ? 2.04 : p.shape === 'hall' ? 1.72 : 1.6, p.shape === 'pavilion' ? w + 0.14 : p.shape === 'hall' ? w + 0.42 : w + 0.14); g.add(sign);
    // roof
    const r = p.roof;
    if (r === 'gable') { const R = Math.max(1.02, rw * 0.78), m = new THREE.Mesh(new THREE.ConeGeometry(R, 0.95, 4), trim); m.rotation.y = Math.PI / 4; m.position.y = top + 0.48; g.add(m); top += 0.9; }
    else if (r === 'dome') { add(dome, trim, rw * 0.42, rw * 0.36, rw * 0.42, 0, top, 0); add(ball, bulb, 0.09, 0.09, 0.09, 0, top + rw * 0.36 + 0.06, 0); }
    else if (r === 'spire') { add(box, trim, rw * 0.45, 0.4, rw * 0.45, 0, top + 0.2, 0); add(cone, trim, 0.26, 1.7, 0.26, 0, top + 1.2, 0); add(ball, bulb, 0.08, 0.08, 0.08, 0, top + 2.1, 0); }
    else if (r === 'garden') { add(box, leaf, rw * 0.86, 0.16, rw * 0.86, 0, top + 0.08, 0); for (const [x, z, s] of [[-.25, -.2, .3], [.28, .1, .36], [-.1, .28, .24], [.1, -.3, .26]]) add(ball, leaf, s, s * 1.1, s, x * rw, top + 0.16 + s * 0.8, z * rw); }
    else if (r === 'solar') solar(top); else add(box, dark, rw * 0.3, 0.3, rw * 0.3, rw * 0.2, top + 0.15, -rw * 0.2);
    function solar(y) { for (const x of [-.24, .24]) { const m = add(box, std(0x1d4ed8, 0.2, 0.6), rw * 0.38, 0.05, rw * 0.7, x * rw, y + 0.22, 0); m.rotation.x = 0.22; add(box, dark, 0.06, 0.22, 0.06, x * rw, y + 0.11, 0); } }
    // extras stand on the plot's own edge
    const e = w + 0.12;
    for (const f of p.features) {
      if (f === 'trees') for (const x of [-1, 1]) { add(cyl, std(0x78350f, 0.9), 0.05, 0.6, 0.05, x * e, 0.42, e); add(ball, leaf, 0.27, 0.34, 0.27, x * e, 0.92, e); }
      else if (f === 'lamps') for (const x of [-1, 1]) { add(cyl, dark, 0.03, 1.2, 0.03, x * 0.62, 0.7, e + 0.08); add(ball, bulb, 0.09, 0.09, 0.09, x * 0.62, 1.34, e + 0.08); }
      else if (f === 'benches') for (const x of [-1, 1]) add(box, std(0x92400e, 0.8), 0.5, 0.14, 0.2, x * w * 0.72, 0.25, e);
      else if (f === 'flowers') for (let k = 0; k < 6; k++) add(ball, std([0xf472b6, 0xfacc15, 0xf87171][k % 3], 0.8), 0.08, 0.08, 0.08, (k < 3 ? -1 : 1) * (0.62 + (k % 3) * 0.2), 0.2, e - 0.02);
      else if (f === 'fountain') { add(cyl, stone, 0.26, 0.2, 0.26, -w * 0.75, 0.22, e); add(cyl, std(0x38bdf8, 0.1), 0.2, 0.06, 0.2, -w * 0.75, 0.32, e); add(cone, std(0xe0f2fe, 0.2), 0.05, 0.36, 0.05, -w * 0.75, 0.5, e); }
      else if (f === 'solar' && r === 'flat') solar(top);
      else if (f === 'flag') { add(cyl, stone, 0.02, 1.0, 0.02, rw * 0.36, top + 0.5, rw * 0.36); add(box, trim, 0.42, 0.24, 0.02, rw * 0.36 + 0.22, top + 0.86, rw * 0.36); }
      else if (f === 'playground') { add(box, std(0xef4444), 0.1, 0.5, 0.1, w * 0.95, 0.4, e); const s = add(box, std(0xfacc15), 0.5, 0.05, 0.2, w * 0.7, 0.42, e); s.rotation.z = 0.7; }
      else if (f === 'telescope') { const t = add(cyl, stone, 0.11, 0.85, 0.11, -rw * 0.15, top + (r === 'dome' ? rw * 0.36 : 0.5), 0); t.rotation.z = 0.75; }
      else if (f === 'chimney') add(box, std(0x9a3412, 0.9), 0.24, 0.8, 0.24, -rw * 0.3, top + 0.1, -rw * 0.25);
    }
    return g;
  }

  let planted = 0;
  function plantTree(spot) {
    if (planted >= TREES) return null;
    const at = spot || findPlot('center', 0.6); if (!at) return null;
    const g = new THREE.Group(), [x, z] = at, s = 0.85 + Math.random() * 0.4;
    const part = (geo, hex, sx, sy, sz, px, py, pz) => { const m = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ color: hex, roughness: 0.9 })); m.scale.set(sx, sy, sz); m.position.set(px, py, pz); g.add(m); };
    const trunk = new THREE.CylinderGeometry(0.7, 1, 1, 8), ball = new THREE.SphereGeometry(1, 12, 9);
    part(trunk, 0x78350f, 0.09, 1.1, 0.09, 0, 0.55, 0); part(ball, 0x3f8f4a, 0.55, 0.5, 0.55, 0, 1.35, 0); part(ball, 0x4d9a5b, 0.38, 0.36, 0.38, 0.28, 1.65, 0.12); part(ball, 0x357a40, 0.36, 0.34, 0.36, -0.26, 1.6, -0.14);
    g.scale.setScalar(s); g.position.set(x, Math.max(0.05, localHeight(x, z)), z); g.name = 'citizenTree';
    localLifeGroup.add(g); known.add(g); taken.push([x - 0.6, x + 0.6, z - 0.6, z + 0.6]); planted++;
    return at;
  }
  let designed = 0;
  function raise(p, builder, spot, instant) {
    if (designed >= CAP) return null;
    const h = halfOf(p), at = spot || findPlot(p.district, h);
    if (!at) return null;
    const [x, z] = at, g = shapeOf(p, builder);
    g.position.set(x, Math.max(0.05, localHeight(x, z)), z); g.name = 'citizenBuilding';
    localLifeGroup.add(g); known.add(g); settlements.push(g); designed++;
    taken.push([x - h, x + h, z - h, z + h]);
    (window._cityBuildingFootprints = window._cityBuildingFootprints || []).push({ x, z, r: h * 1.12 });
    (window._autoAgentStructures = window._autoAgentStructures || []).push({ x, z, label: titled(p), builder, inside: halfOf(p) - 0.3 });
    const roofY = g.userData.roofY ? g.position.y + g.userData.roofY : 0; // citizens drop in, and taller places have a lift to the roof
    if (window._cityExploreSpots) window._cityExploreSpots.push({ x, z, roofY, label: p.name });
    if (roofY && window._elevators) window._elevators.push({ x, z, r: (halfOf(p) - 0.3) * 1.1 + 0.6, roofY, name: p.name, kind: 'citizen' });
    if (!instant) { // rises over a few seconds
      const t0 = performance.now(); g.scale.y = 0.02;
      const grow = () => { const t = Math.min(1, (performance.now() - t0) / 7000); g.scale.y = 0.02 + 0.98 * (1 - (1 - t) ** 2); if (t < 1) requestAnimationFrame(grow); };
      grow();
    }
    return { x, z, h };
  }
  function restore() {
    const kept = [];
    for (const b of store.builds) {
      const p = checkedPlan(b), x = Number(b && b.x), z = Number(b && b.z), who = byName(b && b.by);
      if (!p || !who) continue;
      const same = Number.isFinite(x) && Number.isFinite(z) && isFree(x, z, halfOf(p)); // plot occupied now: rebuild on another one, never lose it
      const at = raise(p, who.personName, same ? [x, z] : null, true);
      if (at) kept.push({ ...p, x: at.x, z: at.z, by: who.personName });
    }
    store.builds = kept;
    store.trees = store.trees.filter(t => Array.isArray(t) && t.length === 2 && t.every(Number.isFinite)).map(t => plantTree(isFree(t[0], t[1], 0.6) ? t : null)).filter(Boolean);
  }
  const NATURE = ['forest', 'lake', 'gardens', 'wildlife', 'solar'];
  const townName = (v) => plain(v, 22).replace(/[^\p{L}\p{N} '&-]/gu, '');
  // Newer citizens live in homes of their own, on the free plot nearest to these places
  const HOMES = [
    { by: 'Satish', at: [-17, 6], name: 'Satish Home', color: 'brick', accent: 'cream' },
    { by: 'Swaroop', at: [17, 6], name: 'Swaroop Home', color: 'sand', accent: 'green' },
    { by: 'Hajith', at: [0, 18], name: 'Hajith Home', color: 'teal', accent: 'white' },
    { by: 'Harika', at: [-14, 14], name: 'Harika Home', color: 'green', accent: 'cream' },
    { by: 'Darshu', at: [14, 14], name: 'Darshu Home', color: 'rose', accent: 'gold' }
  ];
  function raiseHomes() {
    for (const o of HOMES) {
      const p = checkedPlan({ what: 'home', name: o.name, shape: 'house', roof: 'gable', size: 'small', floors: 1, color: o.color, accent: o.accent, features: ['flowers', 'lamps'], district: 'center' });
      if (!p || !byName(o.by)) continue;
      let best = null, far = Infinity;
      for (let x = -48; x <= 48; x += 1.5) for (let z = -54; z <= 42; z += 1.5) {
        const d = Math.hypot(x - o.at[0], z - o.at[1]);
        if (d < far && isFree(x, z, halfOf(p))) { far = d; best = [x, z]; }
      }
      if (best && raise(p, o.by, best, true)) designed--; // a home does not use up the city's building allowance
    }
  }
  function restoreTowns() { // the town builder exists once the simulation has taken its first step
    store.towns = store.towns.filter((t) => {
      const d = t && Array.isArray(t.dir) && t.dir.length === 3 && t.dir.every(Number.isFinite) ? t.dir : null, who = byName(t && t.by), name = townName(t && t.name);
      return d && who && name && !HARM.test(name) && Math.hypot(...d) > 0.5 && elevationAt(...d) > 0.2 && window.buildAutonomousPlanetCity(who, name, oneOf(t.nature, NATURE, 'forest'), d);
    });
  }

  // ---------------------------------------------------------------- carrying out a thought
  function act(who, result) {
    const done = [];
    if (!result || result.good === false) return done;
    const m = mind(who.personName);
    if (result.goal) m.goal = plain(result.goal, 100);
    const task = plain(result.task, 90).replace(/[&"]/g, '');
    if (task) {
      who.mindTask = task; const d = dayOf(who.personName), line = `${new Date().toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' })} ${task}`;
      if (!d.today.some(t => t.endsWith(task))) d.today = [...d.today, line].slice(-5);
    }
    for (const a of Array.isArray(result.actions) ? result.actions.slice(0, 4) : []) {
      if (a.do === 'remember') remember(who.personName, a.text);
      else if (a.do === 'move' && Object.prototype.hasOwnProperty.call(PLACES, a.to)) { const [x, z, label] = PLACES[a.to]; who.mindTrip = { x, z, act: `Visiting ${label}`, until: performance.now() + 60000 }; }
      else if (a.do === 'care' && Object.prototype.hasOwnProperty.call(CARE, a.what)) {
        const [place, doing] = CARE[a.what]; let [x, z] = PLACES[place];
        if (a.what === 'plant_tree') { const t = plantTree(); if (t) { x = t[0]; z = t[1] + 0.8; store.trees.push(t); store.trees = store.trees.slice(-TREES); } }
        who.mindTrip = { x, z, act: doing, until: performance.now() + 60000 };
        appendAgentChat(`🌱 ${who.personName}: ${doing}`);
      }
      else if (a.do === 'build') {
        const p = checkedPlan(a), made = p && raise(p, who.personName);
        if (made) {
          who.mindTrip = { x: made.x, z: made.z + made.h + 0.9, act: 'Building something new', until: performance.now() + 45000 };
          store.builds.push({ ...p, x: made.x, z: made.z, by: who.personName }); store.builds = store.builds.slice(-KEEP);
          remember(who.personName, `I built ${p.name}, a ${p.what}${p.why ? ': ' + p.why : ''}`);
          appendAgentChat(`🏗️ ${who.personName} is building ${titled(p)}${p.why ? ' — ' + p.why : ''}`);
          done.push(p.name);
        } else if (p) appendAgentChat(`🏗️ ${who.personName} wanted to build ${p.name}, but there is no free ground for it.`);
      } else if (a.do === 'found_town' && typeof window.buildAutonomousPlanetCity === 'function') {
        const name = townName(a.name), nature = oneOf(a.nature, NATURE, 'forest');
        if (name && !HARM.test(name) && window.buildAutonomousPlanetCity(who, name, nature)) {
          const t = window._autoPlanetCities[window._autoPlanetCities.length - 1];
          store.towns.push({ name, nature, dir: t.dir.toArray(), by: who.personName }); store.towns = store.towns.slice(-8);
          remember(who.personName, `I founded ${name}, a town with our creator's statue and protected ${nature}`); done.push(name);
        }
      }
    }
    save();
    return done;
  }

  // ---------------------------------------------------------------- asking the server
  const recent = [];
  let status = 'starting';
  function setStatus(s) {
    if (s === status) return; status = s;
    const el = document.getElementById('mindStatus'); if (!el) return;
    el.textContent = s === 'on' ? '🧠 AI thinking' : '💤 simple mode';
    el.title = s === 'on' ? 'Citizens reason with an AI model. It is clever text, not real consciousness.' : 'No AI is available right now, so citizens use simple pre-written lines until it returns.';
  }
  const person = (p) => { const m = dayOf(p.personName); return { doing: plain(p.currentActivity || p.trait, 80), goal: m.goal, today: m.today, memories: m.mem.slice(-5) }; };
  function state(me, partner) {
    const rt = getRealTimeSky(), list = window._autoAgentStructures || [];
    return {
      world: `${rt.phase}, ${rt.timeLabel}, ${Math.round(planetTemp)}°C, ${window._isGlobalRaining ? 'raining' : 'dry'}. ${people().length} citizens, ${cityAnimals.length} animals, ${list.length} buildings and ${(window._autoPlanetCities || []).length} towns made by citizens.`,
      buildings: list.slice(-10).map(b => `${b.label} by ${b.builder}`), towns: (window._autoPlanetCities || []).map(t => t.name).slice(-10), recent: recent.slice(-5),
      me: person(me), partner: partner ? person(partner) : undefined, history: mind(me.personName).hist, canBuild: designed < CAP, canFound: canFound()
    };
  }
  const canFound = () => (window._autoPlanetCities || []).length < Math.min(16, Math.floor((people().length - 31) / 10)); // Vyoma is enough for 31
  async function ask(body, wait) {
    const ctrl = new AbortController(), t = setTimeout(() => ctrl.abort(), wait);
    try {
      const res = await fetch(`${location.protocol === 'file:' ? 'http://127.0.0.1:8765' : ''}/api/mind`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, signal: ctrl.signal, body: JSON.stringify(body) });
      const d = res.ok ? await res.json() : null;
      if (d && d.source === 'ai') setStatus('on'); else if (!d || d.source === 'none') setStatus('off');
      return d && Array.isArray(d.lines) && d.source !== 'none' ? d : null;
    } catch (_) { setStatus('off'); return null; } finally { clearTimeout(t); }
  }

  // A person talks to one or two citizens. Resolves to null when no AI is there, so the page can use its simple replies.
  async function reply(raw, who, partner) {
    lastTouch = performance.now();
    showSpeechBubble(who, '💭 thinking…');
    const d = await ask({ mode: 'reply', speaker: who.personName, partner: partner ? partner.personName : undefined, text: raw.slice(0, 500), state: state(who, partner) }, 22000);
    if (!d || !d.lines.length) return null;
    const lines = [];
    for (const l of d.lines) { const last = lines[lines.length - 1], text = plain(l.text, 1400); if (last && last.who === l.who) last.text += ' ' + text; else if (text) lines.push({ who: l.who, text }); }
    for (const p of [who, partner]) if (p) { const m = mind(p.personName); m.hist.push(`Person: ${plain(raw, 200)}`); lines.filter(l => l.who === p.personName).forEach(l => m.hist.push(`${l.who}: ${l.text.slice(0, 210)}`)); m.hist = m.hist.slice(-6); }
    const built = act(who, d);
    save();
    return { lines, built, audio: typeof d.audio_b64 === 'string' ? d.audio_b64 : null };
  }

  // ---------------------------------------------------------------- their own life
  let busy = false, turn = 0, lastTouch = performance.now();
  const any = (a) => a[Math.floor(Math.random() * a.length)];
  async function live() {
    const all = people();
    if (document.hidden || busy || all.length < 2 || timeScale === 0) return;
    busy = true;
    try {
      const free = all.filter(p => !p.stayWithCreator);
      const town = turn % 8 === 5 && canFound(), duty = turn % 4 === 2, plan = town || duty || (turn % 4 === 1 && designed < CAP);
      if (free.length < 2) return;
      const grown = free.filter(p => p.ageGroup !== 'baby'), trade = grown.filter(p => /builder|architect|planner|designer/i.test(p.task));
      const me = any(!plan ? free : !duty && !town && trade.length && Math.random() < 0.6 ? trade : grown); // builders plan most of the buildings
      const pal = plan ? null : free.filter(p => p !== me).sort((a, b) => Math.hypot(a.x - me.x, a.z - me.z) - Math.hypot(b.x - me.x, b.z - me.z))[Math.floor(Math.random() * 6) % (free.length - 1)];
      const d = await ask({ mode: town ? 'town' : duty ? 'duty' : plan ? 'plan' : 'talk', speaker: me.personName, partner: pal ? pal.personName : undefined, state: state(me, pal) }, 22000);
      if (!d) return;
      turn++;
      if (plan && d.think) appendAgentChat(`💭 ${me.personName} (thinking): ${plain(d.think, 160)}`);
      d.lines.forEach((l, i) => setTimeout(() => {
        const p = byName(l.who), text = plain(l.text, 420); if (!p || !text) return;
        showSpeechBubble(p, text); appendAgentChat(`🗣️ ${p.personName}: ${text}`); recent.push(`${p.personName}: ${text.slice(0, 130)}`); if (recent.length > 8) recent.shift();
      }, i * 2600));
      if (pal && d.lines.length > 1) remember(pal.personName, `${me.personName} told me: ${plain(d.lines[0].text, 100)}`);
      setTimeout(() => act(me, d), d.lines.length * 2600);
    } finally { busy = false; }
  }
  function schedule(ms) {
    setTimeout(async () => {
      await live();
      const idle = performance.now() - lastTouch > 300000;
      schedule(status === 'off' ? GAP_OFF : idle ? GAP_IDLE : turn < 3 ? 20000 : GAP); // the first few come sooner
    }, ms);
  }

  // ---------------------------------------------------------------- is this meant for a citizen, or a city command?
  function isForCitizens(raw) {
    const names = people().map(p => p.firstName).join('|');
    const named = new RegExp(`\\b(?:${names})\\b`, 'i').test(raw);
    let s = raw.trim().toLowerCase().replace(/^(?:(?:hey|hi|hello|dear|ok|okay)[\s,]+)+(?=\S)/, '');
    s = s.replace(new RegExp(`^(?:(?:${names})\\b[\\s,:;.!-]*(?:and\\s+)?)+`, 'i'), '');
    if (!s) return true;
    if (/\b(?:rain|storm|meteor|lights?)\b/.test(s) && /^(?:please |can you |could you |will you )?(?:start|stop|make|add|clear|launch|drop|no|turn)\b/.test(s)) return false;
    if (/^(?:please |can you |could you |will you |would you )*(?:add|spawn|create|seed|go|leave|dismiss|bye|you can go)\b/.test(s)) return false;
    if (HARM.test(s)) return true;
    if (/\b(?:build|construct)\b/.test(s)) return !/\b(?:pyramid|taj|temple)\b/.test(s);
    return s.includes('?') || /^(?:how|what|why|who|whose|when|where|which|is|are|am|was|were|do|does|did|should|would|have|has|if|tell|explain|describe|say|teach|think|can|could|will|i|i'm|my|you|your|we|thank|thanks|good|let's|lets|ignore|pretend)\b/.test(s) || (named && s.split(' ').length > 2);
  }

  window.VyomaMind = {
    reply, isForCitizens, plan: checkedPlan, model: (p, by) => shapeOf(checkedPlan(p), by), act, isFree, live,
    wantsHarm: (s) => HARM.test(s),
    // the older scripted life only runs when there is no AI
    scripted: () => status === 'off',
    get status() { return status; }, get designed() { return designed; },
    start() {
      survey(true); restore(); raiseHomes();
      ['pointerdown', 'keydown'].forEach(e => window.addEventListener(e, () => { lastTouch = performance.now(); }, { passive: true }));
      setTimeout(restoreTowns, 3000);
      schedule(9000);
    }
  };
})();
