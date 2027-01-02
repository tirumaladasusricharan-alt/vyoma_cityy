// Citizens' mind, browser side: memories, the rhythm of their own thoughts, and the few
// things a thought may do in the 3D city (say, move, go inside, go to the beach, plan the day, remember,
// change an opinion or a friendship, build, found a town).
// The server already checks every thought; everything is checked again here, and nothing
// a thought contains is ever run as code or inserted as HTML.
(() => {
  'use strict';
  const PHONE = window.VYOMA_PHONE;
  const CAP = PHONE ? 40 : 90, KEEP = CAP;                 // citizen-designed buildings, all remembered: the city grows day by day
  const GAP = 150000, GAP_IDLE = 600000, GAP_OFF = 180000;  // time between their own thoughts (each one uses up some of the free AI allowance that people's questions need)
  const STORE = 'vyomaMind1';
  const PLACES = {
    cafe: [-4.6, -2.4, 'the Café'], clinic: [5.5, -9.7, 'the Hospital'], salon: [-4.6, -9.6, 'the Salon'], temple: [0, -13.2, 'the Temple'],
    tower: [-5, -14.2, 'the Tower Lobby'], park: [5.2, 1.9, 'the Park'], plaza: [2.4, -1.2, 'the Plaza'], construction: [9.5, 2.2, 'the Construction Site'],
    farm: [-19.3, 44.2, 'the Farm'], mall: [-30.6, -52.6, 'the Grand Mall'], casino: [19.2, -51.7, 'the Casino'], theatre: [-19.2, -51.5, 'the Theatre']
  };
  const CARE = { // looking after the planet: where they go and what they are seen doing
    plant_tree: ['park', 'Planting a tree'], water_trees: ['park', 'Watering the trees'], feed_animals: ['plaza', 'Feeding the animals'],
    clean_park: ['park', 'Cleaning the park'], check_water: ['plaza', 'Checking the water'], fix_lamps: ['construction', 'Repairing street lamps']
  };
  const INSIDE = ['apartment', 'skyscraper', 'rooftop'], WHEN = ['now', 'morning', 'afternoon', 'evening'], HOURS = { morning: [6, 12], afternoon: [12, 17], evening: [17, 22] };
  const own = (o, k) => Object.prototype.hasOwnProperty.call(o, k);
  const canGo = (g) => typeof g === 'string' && (g === 'beach' || INSIDE.includes(g) || own(PLACES, g) || own(CARE, g));
  const TREES = PHONE ? 8 : 16;
  const COLORS = {
    white: 0xf1f5f9, cream: 0xfef3c7, sand: 0xe7d3a8, brick: 0xb45309, terracotta: 0xc2603a, rose: 0xf4a3b4, green: 0x4d9a5b,
    teal: 0x2f9c95, blue: 0x5b8fd6, indigo: 0x5557b8, slate: 0x475569, gold: 0xd9a441
  };
  const SHAPES = ['house', 'tower', 'hall', 'round', 'glasshouse', 'pavilion', 'stepped', 'skyscraper'];
  const ROOFS = ['flat', 'gable', 'dome', 'garden', 'spire', 'solar'];
  const FEATURES = ['trees', 'lamps', 'benches', 'flowers', 'fountain', 'solar', 'flag', 'playground', 'telescope', 'chimney'];
  const DISTRICTS = { center: null, north: -Math.PI / 2, south: Math.PI / 2, east: 0, west: Math.PI };
  const HARM = /\b(?:kill|murder|hurt|harm|attack|poison|bomb|shoot|torture|burn|destroy|demolish|pollute|steal|drown|slaughter|weapon)(?:s|ed|ing)?\b/i;

  const plain = (v, n) => typeof v === 'string' ? v.replace(/[<>{}`\\\x00-\x1f]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, n) : '';
  const oneOf = (v, list, other) => list.includes(v) ? v : other;
  const people = () => organisms.filter(o => o.stage >= 4);
  // Each city is built by its own: AI models work in Indraprastha only, the people of Vyoma in Vyoma only. Both may visit the other city
  const guest = (o) => !!o && window.VyomaFamily.isOne(o.personName);
  const hand = (o) => { if (!guest(o)) return o; const own = people().filter(p => !guest(p) && p.ageGroup === 'adult'), up = own.filter(p => !p.asleep && !p.trip); return (up.length ? up : own)[Math.floor(Math.random() * (up.length || own.length))]; };
  const byName = (n) => people().find(p => p.personName === n);

  // ---------------------------------------------------------------- memories
  let store = { minds: {}, builds: [], towns: [], trees: [], projects: [], days: { first: 0, last: 0 }, creator: { known: false, told: [] } };
  try {
    const s = JSON.parse(localStorage.getItem(STORE) || '{}');
    if (s && typeof s.minds === 'object' && s.minds) store.minds = s.minds;
    if (s && Array.isArray(s.builds)) store.builds = s.builds.slice(-KEEP);
    if (s && Array.isArray(s.trees)) store.trees = s.trees.slice(-TREES);
    if (s && Array.isArray(s.towns)) store.towns = s.towns.slice(-8);
    if (s && s.sky && Number.isFinite(s.sky.n) && Number.isFinite(s.sky.last)) store.sky = { n: s.sky.n, last: s.sky.last };
    if (s && s.days && Number.isFinite(s.days.first) && Number.isFinite(s.days.last)) store.days = { first: s.days.first, last: s.days.last };
    if (s && Array.isArray(s.projects)) store.projects = s.projects.slice(-4);
    if (s && s.creator && typeof s.creator === 'object') store.creator = { known: s.creator.known === true, told: Array.isArray(s.creator.told) ? s.creator.told.filter(t => typeof t === 'string').slice(-12) : [] };
  } catch (_) { /* storage blocked or damaged: start fresh */ }
  const save = () => { try { localStorage.setItem(STORE, JSON.stringify(store)); } catch (_) { /* full or blocked */ } };
  const list = (v) => Array.isArray(v) ? v.filter(x => typeof x === 'string') : [];
  const checked = new WeakSet();
  function mind(name) {
    const had = own(store.minds, name) && store.minds[name]; if (had && checked.has(had)) return had;
    const m = Object.prototype.hasOwnProperty.call(store.minds, name) && store.minds[name] || {};
    const out = { mem: list(m.mem).slice(-8), hist: list(m.hist).slice(-6), goal: plain(m.goal, 100), date: plain(m.date, 20), today: list(m.today).slice(-5), plan: steps(m.plan), views: views(m.views), bonds: bonds(m.bonds) };
    checked.add(out); return (store.minds[name] = out);
  }
  // Plans, opinions and friendships come back from storage, so they are checked like everything else
  const steps = (v) => (Array.isArray(v) ? v : []).filter(s => s && canGo(s.go)).slice(0, 4).map(s => ({ when: oneOf(s.when, WHEN, 'afternoon'), go: s.go, with: plain(s.with, 12), why: plain(s.why, 90), state: oneOf(s.state, ['', 'doing', 'done', 'missed'], '') }));
  const views = (v) => (Array.isArray(v) ? v : []).filter(o => o && plain(o.on, 30) && plain(o.view, 100)).slice(-5).map(o => ({ on: plain(o.on, 30), view: plain(o.view, 100) }));
  const bonds = (v) => { const out = {}; if (v && typeof v === 'object') for (const n of Object.keys(v).slice(0, 40)) if (byName(n) && v[n]) out[n] = { n: Math.max(-3, Math.min(5, Math.round(Number(v[n].n)) || 0)), why: plain(v[n].why, 80) }; return out; };
  function feel(name, about, by, why) { const b = mind(name).bonds, was = b[about] || { n: 0, why: '' }; b[about] = { n: Math.max(-3, Math.min(5, was.n + by)), why: plain(why, 80) || was.why }; }
  const liking = (name, about) => (mind(name).bonds[about] || { n: 0 }).n;
  const closeness = (n) => n >= 4 ? 'very close friend' : n >= 2 ? 'good friend' : n >= 0 ? 'gets on fine' : n >= -2 ? 'a bit annoyed with them' : 'keeps a distance';
  const label = (g) => g === 'beach' ? 'the beach' : own(PLACES, g) ? PLACES[g][2] : own(CARE, g) ? CARE[g][1].toLowerCase() : g === 'rooftop' ? 'a rooftop' : g === 'apartment' ? 'the apartments' : 'a skyscraper';
  // What each citizen has done today, so their day goes on instead of starting over with every thought
  function dayOf(name) {
    const m = mind(name), now = new Date().toDateString();
    if (m.date !== now) {
      const left = m.date && m.plan.find(s => s.state !== 'done'); if (left) remember(name, `I meant to go to ${label(left.go)} and never did`);
      m.date = now; m.today = []; m.plan = [];
    }
    return m;
  }
  function remember(name, text) {
    const t = plain(text, 140), m = mind(name);
    if (t && !m.mem.includes(t)) { m.mem.push(t); m.mem = m.mem.slice(-8); }
  }

  // ---------------------------------------------------------------- the creator
  // Whoever says they are the creator is remembered in this browser, with what they told anyone, and every citizen knows it.
  // It changes only how citizens greet them: it opens nothing, and nobody's values bend for it.
  function hearCreator(raw) {
    const c = store.creator, s = raw.replace(/[’`]/g, "'");
    if (/\b(?:not|isn't|ain't)\s+(?:really\s+)?(?:your|the|ur)\s+(?:creator|maker)\b/i.test(s)) { c.known = false; return; }
    if (/\b(?:i am|i'm|im|it's|its|this is)\s+(?:me,?\s+)?(?:(?:your|the|ur)\s+)?(?:only\s+|own\s+|real\s+)?(?:creator|maker|sri ?charan|tirumaladasu)\b|\bi (?:have )?(?:created|made) (?:you|vyoma|this (?:city|world))\b/i.test(s)) c.known = true;
    const t = plain(raw, 140); // questions, orders to harm and things said in distress are not passed around
    if (c.known && t.split(' ').length > 3 && !t.includes('?') && !HARM.test(t) && !/\b(?:die|dying|suicid\w*|myself|password|passcode|otp|pin|cvv|aadhaa?r|account|card number|phone number|address|key)\b|\S+@\S+|\d[\d\s-]{7,}\d/i.test(t) && !c.told.includes(t)) c.told = [...c.told, t].slice(-12);
  }

  // ---------------------------------------------------------------- team projects: shared out, really done, and checked by each other
  const canDo = (g) => own(PLACES, g) || own(CARE, g);
  store.projects = store.projects.filter(j => j && plain(j.name, 30) && Array.isArray(j.tasks) && Date.now() - Number(j.at) < 172800000).map(j => ({ name: plain(j.name, 30), goal: plain(j.goal, 110), by: plain(j.by, 12), at: Number(j.at), over: j.over === true, board: list(j.board).slice(-8).map(t => plain(t, 160)),
    tasks: j.tasks.slice(0, 4).filter(t => t && canDo(t.go)).map(t => ({ who: plain(t.who, 12), what: plain(t.what, 70), go: t.go, state: oneOf(t.state, ['', 'done', 'checked'], ''), again: t.again === true })) })).filter(j => j.tasks.length > 1);
  const active = () => store.projects.find(j => !j.over);
  const post = (j, name, text) => { j.board = [...j.board, `${name}: ${plain(text, 130)}`].slice(-8); };
  function startProject(who, a) {
    if (active()) return;
    const tasks = (Array.isArray(a.tasks) ? a.tasks : []).slice(0, 4).filter(t => t && canDo(t.go) && byName(t.who) && !(t.go === 'casino' && byName(t.who).ageGroup !== 'adult')).map(t => ({ who: t.who, what: plain(t.what, 70), go: t.go, state: '', again: false })).filter(t => t.what);
    const j = { name: plain(a.name, 30), goal: plain(a.goal, 110), by: who.personName, at: Date.now(), over: false, board: [], tasks };
    if (!j.name || tasks.length < 2 || HARM.test(`${j.name} ${j.goal}`)) return;
    store.projects = [...store.projects, j].slice(-4); post(j, who.personName, j.goal);
    appendAgentChat(`🤝 ${who.personName} started a team project: ${j.name}. ${tasks.map(t => `${t.who}: ${t.what}`).join('; ')}`);
    tasks.forEach(t => remember(t.who, `I am on ${who.personName}'s project ${j.name}: ${t.what}`));
  }
  function workOn(h) { // tasks are walked to and done without asking the AI again
    const j = active(); if (!j || h < 6 || h >= 18) return;
    for (const t of j.tasks) {
      const p = byName(t.who); if (!p) { t.state = 'checked'; continue; }
      if (t.state === 'doing') { if (performance.now() > t.until) { t.state = 'done'; post(j, t.who, `done: ${t.what}`); note(t.who, `${t.what} for ${j.name}`); appendAgentChat(`✅ ${t.who} finished "${t.what}" for ${j.name}`); save(); } continue; }
      if (t.state || !idle(p) || Math.random() < 0.6) continue; // nobody drops everything at once
      if (setOff(p, t.go, { why: `for our project ${j.name}` })) { t.state = 'doing'; t.until = performance.now() + 65000; p.mindTask = t.what; if (p.mindTrip) p.mindTrip.act = t.what; }
    }
    if (j.tasks.every(t => t.state === 'checked')) finish(j);
  }
  function finish(j) { j.over = true; j.tasks.forEach(t => { const p = byName(t.who); if (p) window.VyomaHeart.stir(p, 'team', `we finished ${j.name}`); }); appendAgentChat(`🎉 The team finished ${j.name}: ${j.goal}`); j.tasks.forEach(t => { remember(t.who, `We finished ${j.name} together`); j.tasks.forEach(o => { if (o.who !== t.who && byName(o.who) && byName(t.who)) feel(t.who, o.who, 1, `we did ${j.name} together`); }); }); save(); }
  function review(who, a) {
    const j = active(), t = j && j.tasks[a.task]; if (!t || t.state !== 'done') return;
    if (a.ok === false && !t.again) { t.state = ''; t.again = true; post(j, who.personName, `${t.who}, once more please: ${plain(a.note, 90)}`); appendAgentChat(`🔎 ${who.personName} sent "${t.what}" back to ${t.who}${a.note ? ' — ' + plain(a.note, 100) : ''}`); }
    else { t.state = 'checked'; appendAgentChat(`🔎 ${who.personName} checked "${t.what}": good${a.note ? ' — ' + plain(a.note, 100) : ''}`); }
  }
  const teamState = () => { const j = active(); return j && { name: j.name, goal: j.goal, board: j.board.slice(-6), tasks: j.tasks.map((t, i) => `${i} ${t.who}: ${t.what} (${t.state === 'checked' ? 'done and checked' : t.state === 'done' ? 'done, needs a check' : t.state === 'doing' ? 'being done' : t.again ? 'to do again' : 'to do'})`) }; };

  // ---------------------------------------------------------------- free ground
  const taken = [], known = new WeakSet();
  // Note the real outline of everything standing in the city: roads, paths, parks, trees, lamps, buildings.
  function survey(first) {
    const moving = new Set(); organisms.forEach(o => { moving.add(o.worldMesh); if (o.vehicleMesh) moving.add(o.vehicleMesh); });
    cityAnimals.forEach(a => moving.add(a.mesh));
    const box = new THREE.Box3();
    localLifeGroup.children.forEach((c) => {
      if (known.has(c) || moving.has(c) || c.userData.yard) return;
      known.add(c);
      if (c.isInstancedMesh || c.isPoints || (!first && !c.isGroup)) return; // later plain meshes are the graphics layer's copies
      c.updateMatrixWorld(true); box.setFromObject(c);
      if (box.isEmpty() || box.min.y > 5) return;
      taken.push([box.min.x, box.max.x, box.min.z, box.max.z]);
    });
  }
  function isFree(x, z, h) {
    if (Math.hypot(x, z + 6) + h * 1.5 > 107 || localHeight(x, z) < 0.05) return false;
    if (window.VyomaGrowth.covers(x, z, h)) return false; // farmland and the new quarter
    const gap = 0.35;
    if (Math.abs(x) < 2.4 + h + gap || Math.abs(z + 6) < 2.4 + h + gap) return false;                        // boulevards and sidewalks
    for (const r of [12.5, 26, 40, 56, 72, 90]) if (Math.abs(Math.abs(x) - r) < 0.9 + h + gap || Math.abs(Math.abs(z + 6) - r) < 0.9 + h + gap) return false; // ring roads
    if (Math.hypot(x - walkX, z - walkZ) < h + 2) return false;                                              // never on top of the visitor
    if (taken.some(b => x + h + gap > b[0] && x - h - gap < b[1] && z + h + gap > b[2] && z - h - gap < b[3])) return false;
    return (window._cityBuildingFootprints || []).every(b => Math.hypot(x - b.x, z - b.z) >= b.r + h + 0.5);
  }
  function findPlot(district, h) {
    survey(false);
    const turn = DISTRICTS[district], free = []; // every free plot, best match for the wished district first
    for (let gx = -106; gx <= 106; gx += 1.5) for (let gz = -112; gz <= 100; gz += 1.5) {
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
  let skinBox, unit;
  function checkedPlan(p) {
    if (!p || typeof p !== 'object') return null;
    const name = plain(p.name, 28).replace(/[^\p{L}\p{N} '&-]/gu, ''), what = plain(p.what, 28).replace(/[^\p{L}\p{N} '&-]/gu, '');
    if (!name || !what || HARM.test(name + ' ' + what)) return null;
    return {
      name, what, why: plain(p.why, 140), shape: oneOf(p.shape, SHAPES, 'house'), roof: oneOf(p.roof, ROOFS, 'flat'), size: oneOf(p.size, ['small', 'medium', 'large', 'grand', 'landmark'], 'medium'),
      color: oneOf(p.color, Object.keys(COLORS), 'cream'), accent: oneOf(p.accent, Object.keys(COLORS), 'slate'), district: oneOf(p.district, Object.keys(DISTRICTS), 'center'),
      floors: Math.max(1, Math.min(p.shape === 'skyscraper' ? 34 : 16, Math.round(Number(p.floors)) || 1)), features: list(p.features).filter(f => FEATURES.includes(f)).slice(0, 3)
    };
  }
  const titled = (p) => p.name.toLowerCase().includes(p.what.toLowerCase()) ? p.name : `${p.name} (${p.what})`;
  const halfOf = (p) => ({ small: 1.15, medium: 1.45, large: 1.85, grand: 2.6, landmark: 3.3 })[p.size] + 0.3; // half a plot, with its garden strip
  const isBig = (p) => p.size === 'grand' || p.size === 'landmark';
  // What the citizens put up from now on is big: a real building of many floors, not a hut
  const TALL = { tower: [9, 16], stepped: [6, 11], round: [5, 9], hall: [3, 5], house: [3, 6], pavilion: [1, 1], glasshouse: [1, 1], skyscraper: [20, 34] };
  function grander(p) { const [a, b] = TALL[p.shape]; return { ...p, size: p.size === 'large' ? 'landmark' : 'grand', floors: Math.max(a, Math.min(b, Math.max(p.floors, a + Math.floor(Math.random() * (b - a + 1))))) }; }
  const DAYWORK = 3 * 3600000; // a building of the day takes the citizens three hours
  function raiseBig(p, by, ms = DAYWORK) { // the biggest that fits on free ground
    const big = grander(p); for (const q of [big, { ...big, size: 'grand' }, { ...big, size: 'large' }, big.shape === 'skyscraper' ? null : { ...big, size: 'medium' }]) { if (!q) continue; const made = raise(q, by, null, false, { at: Date.now(), ms }); if (made) return { ...made, plan: q }; } return null;
  }

  // Skyscrapers: glass from the second floor to the sky, in four forms. Every storey is a piece of its own, so the site can build it storey by storey
  const nameHash = (t) => { let h = 7; for (const c of t) h = Math.imul(h ^ c.charCodeAt(0), 16777619) >>> 0; return h; }; let skyGlass = null, pile = null;
  const plainName = (p) => p.name.replace(/ [IVX]+$/, ''), skyForm = (p) => nameHash(plainName(p)) % 4, // the same shape again after every reload, also when the name had to get a number
     tierOf = (form, t, i, floors) => form === 0 ? (t < .46 ? 1 : t < .76 ? .8 : .58) : form === 1 ? 1 - .40 * Math.pow(t, 1.5) : form === 2 ? .75 : (i === Math.round(floors / 3) || i === Math.round(floors * 2 / 3)) ? .78 : 1;
  function skyStorey(p, i, floors, w) { const form = skyForm(p), t = i / floors, k = tierOf(form, t, i, floors); return { form, hx: w * k, hz: w * k * (form === 3 ? .74 : 1), turn: form === 2 ? t * 1.5 : 0 }; }
  function skyscraper(g, p, add, { w, floors, GROUND, UP, trim, bulb }) {
    if (!skyGlass) { const cv = document.createElement('canvas'); cv.width = cv.height = 32; const c = cv.getContext('2d'); c.fillStyle = '#54697c'; c.fillRect(0, 0, 32, 32); c.fillStyle = '#b9d6ea'; c.fillRect(2, 2, 12, 12); c.fillRect(18, 2, 12, 12); c.fillRect(2, 18, 12, 12); const map = new THREE.CanvasTexture(cv); map.wrapS = map.wrapT = THREE.RepeatWrapping; map.repeat.set(3, 6);
      skyGlass = [0x2b4a66, 0x1d5a63, 0x5d4a38, 0x4a5c70, 0x24504a].map((color) => new THREE.MeshStandardMaterial({ color, map, roughness: .18, metalness: .7 })); pile = new THREE.BufferGeometry().copy(unit.box); }
    const glass = skyGlass[(nameHash(plainName(p)) >>> 4) % 5], steel = new THREE.MeshStandardMaterial({ color: 0xaab4bd, roughness: .35, metalness: .6 }), dark = new THREE.MeshStandardMaterial({ color: 0x3a444e, roughness: .6, metalness: .3 }), red = new THREE.MeshBasicMaterial({ color: 0xef4444 }), leaf = new THREE.MeshStandardMaterial({ color: 0x58803a, roughness: .9 }), { box, cyl, ball } = unit;
    let top = .14 + GROUND, last = null; add(box, trim, w * 2 + .3, .16, w * 2 + .3, 0, top + .02, 0); add(box, steel, 2.2, .07, 1.0, 0, 1.52, w + .42); for (const x of [-1, 1]) add(cyl, steel, .03, 1.4, .03, x * .98, .84, w + .8); // the canopy over the door
    for (let i = 1; i < floors; i++) {
      const s = skyStorey(p, i, floors, w), { form, hx, hz, turn } = s; add(pile, glass, hx * 2, UP, hz * 2, 0, top + UP / 2, 0, turn);
      if (form === 2 || form === 1) add(pile, steel, hx * 2 + .12, .07, hz * 2 + .12, 0, top + UP - .03, 0, turn); // the edge of every floor
      else { for (const a of [-1, 1]) for (const b of [-1, 1]) add(pile, trim, .18, UP, .18, a * hx, top + UP / 2, b * hz); if (form === 3) for (const a of [-.5, 0, .5]) for (const b of [-1, 1]) add(pile, steel, .07, UP, .16, a * hx, top + UP / 2, b * (hz + .04)); if (i % 5 === 0) add(pile, dark, hx * 2 + .1, .14, hz * 2 + .1, 0, top + UP - .06, 0); }
      if (last && form !== 1 && form !== 2 && last.hx > hx + .2) { // a terrace with a garden where the tower steps back
        add(pile, steel, last.hx * 2 + .1, .10, last.hz * 2 + .1, 0, top + .01, 0); const r = (last.hx + hx) / 2, q = (last.hz + hz) / 2; for (const a of [-1, 1]) { add(box, leaf, .22, .18, last.hz * 1.5, a * r, top + .14, 0); add(box, leaf, last.hx * 1.5, .18, .22, 0, top + .14, a * q); realTree(g, a * r, top + .1, q, .26); realTree(g, a * r, top + .1, -q, .26); }
      }
      top += UP; last = s;
    }
    const { form, hx, hz, turn } = last; add(pile, steel, hx * 2 + .16, .16, hz * 2 + .16, 0, top + .04, 0, turn);
    if (form < 2) { // a lit crown and a mast
      let y = top + .1; for (const k of [.74, .5, .3]) { add(pile, glass, hx * 2 * k, .95, hz * 2 * k, 0, y + .47, 0); add(pile, steel, hx * 2 * k + .1, .08, hz * 2 * k + .1, 0, y + .95, 0); for (const a of [-1, 1]) { add(box, bulb, hx * 2 * k, .05, .04, 0, y + .06, a * (hz * k + .03)); } y += .98; }
      add(cyl, steel, .09, 2.6, .09, 0, y + 1.3, 0); add(cyl, steel, .035, 2.4, .035, 0, y + 3.7, 0); add(ball, red, .11, .11, .11, 0, y + 2.6, 0); add(ball, red, .09, .09, .09, 0, y + 4.95, 0); top = y;
    } else { // a helipad between the machines of the building
      for (const a of [-1, 1]) for (const [sx, sz, x, z] of [[hx * 2, .08, 0, a * (hz - .04)], [.08, hz * 2, a * (hx - .04), 0]]) { const c = Math.cos(turn), q = Math.sin(turn); add(pile, steel, sx, .42, sz, x * c + z * q, top + .32, z * c - x * q, turn); }
      const r = Math.min(hx, hz) * .56; add(cyl, dark, r, .10, r, 0, top + .17, 0); add(cyl, trim, r * .86, .11, r * .86, 0, top + .172, 0); add(cyl, dark, r * .78, .12, r * .78, 0, top + .174, 0); for (const a of [-1, 1]) add(box, steel, .07, .02, r * .7, a * r * .24, top + .24, 0); add(box, steel, r * .48, .02, .07, 0, top + .24, 0);
      for (const a of [-1, 1]) add(ball, red, .09, .09, .09, a * hx * .62 * Math.cos(turn), top + .62, -a * hx * .62 * Math.sin(turn));
    }
    return top;
  }

  function shapeOf(p, by) {
    unit = unit || { box: new THREE.BoxGeometry(1, 1, 1), cyl: new THREE.CylinderGeometry(1, 1, 1, 20), dome: new THREE.SphereGeometry(1, 18, 10, 0, Math.PI * 2, 0, Math.PI / 2), ball: new THREE.SphereGeometry(1, 10, 8), cone: new THREE.ConeGeometry(1, 1, 14) };
    const g = new THREE.Group(), w = halfOf(p) - 0.3, W = w * 2, big = isBig(p), skin = skinBox = skinBox || VyomaRooms.skin('top', 'bottom'), GROUND = big ? 2.1 : 1.5, UP = 1.35, DOOR = 0.46; // ground floor is a real room with an open doorway
    const std = (hex, rough = 0.65, metal = 0) => new THREE.MeshStandardMaterial({ color: hex, roughness: rough, metalness: metal }), glow = (hex) => new THREE.MeshBasicMaterial({ color: hex });
    const wall = std(COLORS[p.color]), trim = std(COLORS[p.accent]), stone = std(0xcbd5e1, 0.8), dark = std(0x334155, 0.5), main2 = std(0x8c5a3c, 0.95), wood = std(0x7a4a28, 0.6), leaf = std(0x58803a, 0.9), glass = glow(0xbae6fd), lit = glow(0xfef08a), bulb = glow(0xfde68a);
    const add = (geo, mat, sx, sy, sz, x, y, z, ry = 0) => { const m = new THREE.Mesh(geo, mat); m.scale.set(sx, sy, sz); m.position.set(x, y, z); m.rotation.y = ry; g.add(m); return m; };
    const { box, cyl, dome, ball, cone } = unit;
    add(box, stone, W + 0.5, 0.14, W + 0.5, 0, 0.07, 0);
    const sky = p.shape === 'skyscraper', floors = sky ? Math.max(18, p.floors) : p.shape === 'tower' ? Math.max(3, p.floors) : p.shape === 'pavilion' || p.shape === 'glasshouse' ? 1 : p.shape === 'stepped' ? Math.max(2, Math.min(big ? 11 : 6, p.floors)) : Math.min(big ? 9 : 3, p.floors);
    let top = 0.14, rw = W, front = w, round = p.shape === 'round';
    const windows = (y, ww, i) => add(skin, i % 3 === 1 ? lit : glass, ww + 0.05, 0.42, ww * 0.8, 0, y, 0) && add(skin, i % 3 === 1 ? lit : glass, ww * 0.8, 0.42, ww + 0.05, 0, y, 0);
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
      for (let i = 0; i < (sky ? 1 : floors); i++) {
        const F = i ? UP : GROUND;
        if (p.shape === 'stepped') rw = W * (big ? 1 - Math.floor(i / 2) * 0.11 : 1 - i * 0.13);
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
      if (sky) top = skyscraper(g, p, add, { w, floors, GROUND, UP, trim, bulb });
      if (p.shape === 'hall') { for (let x = -1; x <= 1; x += 0.5) if (x) add(cyl, stone, big ? 0.15 : 0.1, GROUND, big ? 0.15 : 0.1, x * w * 0.9, 0.14 + GROUND / 2, w + 0.2); add(box, trim, W + 0.1, big ? 0.3 : 0.16, 0.55, 0, GROUND + 0.2, w + 0.12); }
    }
    // door and sign face south, like the rest of the city
    if (p.shape !== 'pavilion') { add(box, main2, DOOR * 2 + 0.1, 0.02, 0.4, 0, 0.16, front + 0.14); add(box, wood, 0.04, 1.14, 0.42, -DOOR + 0.02, 0.76, front - 0.28); add(ball, bulb, 0.02, 0.02, 0.02, -DOOR + 0.05, 0.72, front - 0.45); } // door mat and the door standing open
    const airy = p.shape === 'pavilion' || p.shape === 'glasshouse', hall = round ? w * 0.72 : p.shape === 'pavilion' ? w * 0.8 : w - 0.1, kind = VyomaRooms.kindOf(p);
    const inside = VyomaRooms.layout([kind, kind, 'lobby', 'hall'], { hx: hall, hz: hall, H: GROUND - 0.08, main: COLORS[p.accent], soft: COLORS[p.color], by, open: airy, lift: !airy && floors > 1 && !round ? 'front' : '' });
    inside.position.y = 0.2; g.add(inside);
    if (!airy && floors > 1) g.userData.floors = Array.from({ length: floors - 1 }, (_, i) => ({ y: 0.14 + GROUND + i * UP + 0.12, h: UP - 0.2, half: (sky ? (({ hz }) => hz)(skyStorey(p, i + 1, floors, w)) - .06 : round ? w * 0.66 : w * (p.shape === 'stepped' ? (big ? 1 - Math.floor((i + 1) / 2) * 0.11 : 1 - (i + 1) * 0.13) : 1)) - 0.09 }));
    g.userData.plan = [kind, 'office', 'home', kind, 'books'];
    if (sky) { if (skyForm(p) > 1) g.userData.roofY = top + .24; }
    else if (floors > 1 && p.shape !== 'pavilion' && ['flat', 'garden', 'solar'].includes(p.roof)) g.userData.roofY = top + (p.roof === 'garden' ? 0.2 : 0.08);
    g.userData.room = W;
    const cv = document.createElement('canvas'); cv.width = 256; cv.height = 56;
    const c = cv.getContext('2d'); c.fillStyle = '#0f172a'; c.fillRect(0, 0, 256, 56); c.strokeStyle = '#facc15'; c.lineWidth = 3; c.strokeRect(2, 2, 252, 52);
    c.fillStyle = '#f8fafc'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.font = 'bold 24px sans-serif'; c.fillText(p.name, 128, 29, 238);
    const sign = new THREE.Mesh(new THREE.PlaneGeometry(1.75, 0.38), new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(cv) }));
    sign.position.set(0, p.shape === 'pavilion' ? 2.04 : p.shape === 'hall' ? GROUND + 0.22 : GROUND + 0.1, p.shape === 'pavilion' ? w + 0.14 : p.shape === 'hall' ? w + 0.42 : w + 0.14); g.add(sign);
    // roof
    const r = sky ? '' : p.roof;
    if (r === 'gable') { const R = Math.max(1.02, rw * 0.78), m = new THREE.Mesh(new THREE.ConeGeometry(R, big ? 1.9 : 0.95, 4), trim); m.rotation.y = Math.PI / 4; m.position.y = top + (big ? 0.95 : 0.48); g.add(m); top += big ? 1.8 : 0.9; }
    else if (r === 'dome') { add(dome, trim, rw * 0.42, rw * 0.36, rw * 0.42, 0, top, 0); add(ball, bulb, 0.09, 0.09, 0.09, 0, top + rw * 0.36 + 0.06, 0); }
    else if (r === 'spire') { add(box, trim, rw * 0.45, 0.4, rw * 0.45, 0, top + 0.2, 0); add(cone, trim, 0.26, 1.7, 0.26, 0, top + 1.2, 0); add(ball, bulb, 0.08, 0.08, 0.08, 0, top + 2.1, 0); }
    else if (r === 'garden') { add(box, leaf, rw * 0.86, 0.16, rw * 0.86, 0, top + 0.08, 0); for (const [x, z, s] of [[-.25, -.2, .3], [.28, .1, .36], [-.1, .28, .24], [.1, -.3, .26]]) realTree(g, x * rw, top + 0.14, z * rw, s * 1.15); }
    else if (r === 'solar') solar(top); else if (r) add(box, dark, rw * 0.3, 0.3, rw * 0.3, rw * 0.2, top + 0.15, -rw * 0.2);
    function solar(y) { for (const x of [-.24, .24]) { const m = add(box, std(0x1d4ed8, 0.2, 0.6), rw * 0.38, 0.05, rw * 0.7, x * rw, y + 0.22, 0); m.rotation.x = 0.22; add(box, dark, 0.06, 0.22, 0.06, x * rw, y + 0.11, 0); } }
    // extras stand on the plot's own edge
    const e = w + 0.12;
    for (const f of p.features) { if (sky && /solar|flag|telescope|chimney/.test(f)) continue;
      if (f === 'trees') for (const x of [-1, 1]) realTree(g, x * e, 0.12, e, 0.42);
      else if (f === 'lamps') for (const x of [-1, 1]) { add(cyl, dark, 0.03, 1.2, 0.03, x * 0.62, 0.7, e + 0.08); add(ball, bulb, 0.09, 0.09, 0.09, x * 0.62, 1.34, e + 0.08); }
      else if (f === 'benches') for (const x of [-1, 1]) add(box, std(0x92400e, 0.8), 0.5, 0.14, 0.2, x * w * 0.72, 0.25, e);
      else if (f === 'flowers') for (let k = 0; k < 6; k++) { const x = (k < 3 ? -1 : 1) * (0.62 + (k % 3) * 0.2); add(window.VyomaLeafy(), leaf, 0.11, 0.11, 0.11, x, 0.2, e - 0.02); for (const [a, b, c] of [[0, .11, 0], [.06, .07, .05], [-.05, .08, .05]]) add(ball, std([0xf472b6, 0xfacc15, 0xf87171][k % 3], 0.8), 0.026, 0.018, 0.026, x + a, 0.2 + b, e - 0.02 + c); }
      else if (f === 'fountain') { add(cyl, stone, 0.26, 0.2, 0.26, -w * 0.75, 0.22, e); add(cyl, std(0x38bdf8, 0.1), 0.2, 0.06, 0.2, -w * 0.75, 0.32, e); add(cone, std(0xe0f2fe, 0.2), 0.05, 0.36, 0.05, -w * 0.75, 0.5, e); }
      else if (f === 'solar' && r === 'flat') solar(top);
      else if (f === 'flag') { add(cyl, stone, 0.02, 1.0, 0.02, rw * 0.36, top + 0.5, rw * 0.36); add(box, trim, 0.42, 0.24, 0.02, rw * 0.36 + 0.22, top + 0.86, rw * 0.36); }
      else if (f === 'playground') { add(box, std(0xef4444), 0.1, 0.5, 0.1, w * 0.95, 0.4, e); const s = add(box, std(0xfacc15), 0.5, 0.05, 0.2, w * 0.7, 0.42, e); s.rotation.z = 0.7; }
      else if (f === 'telescope') { const t = add(cyl, stone, 0.11, 0.85, 0.11, -rw * 0.15, top + (r === 'dome' ? rw * 0.36 : 0.5), 0); t.rotation.z = 0.75; }
      else if (f === 'chimney') add(box, std(0x9a3412, 0.9), 0.24, 0.8, 0.24, -rw * 0.3, top + 0.1, -rw * 0.25);
    }
    return g;
  }

  function realTree(g, x, y, z, s) { // a place where the graphics stand a real tree, with bark, branches and leaves
    const a = new THREE.Object3D(); a.position.set(x, y, z); a.rotation.y = Math.random() * 6.28; a.scale.setScalar(s); g.add(a); (window._vyTrees || (window._vyTrees = [])).push(a);
  }
  let planted = 0;
  function plantTree(spot) {
    if (planted >= TREES) return null;
    const at = spot || findPlot('center', 0.6); if (!at) return null;
    const g = new THREE.Group(), [x, z] = at, s = 0.85 + Math.random() * 0.4;
    realTree(g, 0, 0, 0, 0.85);
    g.scale.setScalar(s); g.position.set(x, Math.max(0.05, localHeight(x, z)), z); g.name = 'citizenTree';
    localLifeGroup.add(g); known.add(g); taken.push([x - 0.6, x + 0.6, z - 0.6, z + 0.6]); planted++;
    return at;
  }
  let designed = 0;
  function raise(p, builder, spot, instant, work) {
    if (designed >= CAP) return null;
    const h = halfOf(p), at = spot || findPlot(p.district, h);
    if (!at) return null;
    p = { ...p, name: window.claimName(p.name) };
    const [x, z] = at, T = window._vyTrees || (window._vyTrees = []), before = T.length, g = shapeOf(p, builder), left = work && isBig(p) ? work.at + work.ms - Date.now() : 0;
    if (left > 0) { const late = T.slice(before).filter(a => a.position.y > 1.2); if (late.length) { T.splice(before, T.length, ...T.slice(before).filter(a => !late.includes(a))); setTimeout(() => T.push(...late), left); } } // a roof garden is planted when its roof is there
    g.position.set(x, Math.max(0.05, localHeight(x, z)), z); g.name = 'citizenBuilding';
    if (p.features.includes('fountain') && window.VyomaSea.spring) window.VyomaSea.spring(g, -(h - 0.3) * 0.75, 0.36, h - 0.3 + 0.12, 0.42); // its little fountain runs
    localLifeGroup.add(g); known.add(g); settlements.push(g); designed++;
    taken.push([x - h, x + h, z - h, z + h]);
    (window._cityBuildingFootprints = window._cityBuildingFootprints || []).push({ x, z, r: h * 1.12 });
    (window._autoAgentStructures = window._autoAgentStructures || []).push({ x, z, label: titled(p), builder, inside: halfOf(p) - 0.3, y: g.position.y });
    const roofY = g.userData.roofY ? g.position.y + g.userData.roofY : 0; // citizens drop in, and taller places have a lift to the roof
    if (window._cityExploreSpots) window._cityExploreSpots.push({ x, z, roofY, label: p.name });
    const floors = (g.userData.floors || []).map(f => ({ ...f, y: f.y + g.position.y }));
    if ((roofY || floors.length) && window._elevators) window._elevators.push({ x, z, r: (halfOf(p) - 0.3) * 1.1 + 0.6, half: halfOf(p) - 0.3, roofY, floors, rooms: g.userData.plan, name: p.name, kind: 'citizen' });
    if (work && isBig(p)) window.VyomaSite.add({ g, x, z, h, label: titled(p), ...work });
    else if (!instant) { // rises over a few seconds
      const t0 = performance.now(); g.scale.y = 0.02;
      const grow = () => { const t = Math.min(1, (performance.now() - t0) / (isBig(p) ? 25000 : 7000)); g.scale.y = 0.02 + 0.98 * (1 - (1 - t) ** 2); if (t < 1) requestAnimationFrame(grow); };
      grow();
    }
    return { x, z, h };
  }
  // The people build their own city, one building for every day. Days nobody was watching are caught up on, three at most.
  const dayNumber = () => { const d = new Date(); return Math.round(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()) / 86400000); };
  let dailyTries = 0;
  const dailyDue = () => { const h = hour(); return !window.VyomaHoliday() && h >= 6 && h < 22 && dailyTries < 4 && designed < CAP && store.days.last < dayNumber(); };
  function dailyDone(who, names) {
    const now = dayNumber(), d = store.days; if (!d.first) d.first = now;
    d.last = d.last ? Math.max(d.last + 1, now - 2) : now; dailyTries = 0; save();
    appendAgentChat(`🏙️ Day ${d.last - d.first + 1} of the citizens' own city: ${who.personName} added ${names.join(', ')}. They have built ${store.builds.length} so far.`);
  }
  function restore() {
    const kept = [];
    for (const b of store.builds) {
      const p = checkedPlan(b), x = Number(b && b.x), z = Number(b && b.z), who = byName(b && b.by);
      if (!p || !who) continue;
      const same = Number.isFinite(x) && Number.isFinite(z) && isFree(x, z, halfOf(p)); // plot occupied now: rebuild on another one, never lose it
      const began = Number(b.at) || 0;
      if (isBig(p) && Date.now() - began < DAYWORK && same) { // still being built: goes on as soon as the city is on the screen
        const mine = { ...p, x, z, by: who.personName, at: began }, go = () => { const G = window.VyomaGraphics && window.VyomaGraphics.state; if (G && !G.ready && !G.failed) return setTimeout(go, 700); const a = raise(p, mine.by, isFree(x, z, halfOf(p)) ? [x, z] : null, true, { at: began, ms: DAYWORK }); if (a) { mine.x = a.x; mine.z = a.z; } }; kept.push(mine); setTimeout(go, 700); continue;
      }
      const at = raise(p, who.personName, same ? [x, z] : null, true);
      if (at) kept.push({ ...p, x: at.x, z: at.z, by: who.personName, at: began });
    }
    store.builds = kept;
    store.trees = store.trees.filter(t => Array.isArray(t) && t.length === 2 && t.every(Number.isFinite)).map(t => plantTree(isFree(t[0], t[1], 0.6) ? t : null)).filter(Boolean);
  }
  // While the free AI rests, the citizens still build: a landmark from this list, each kind once before any comes again
  const LANDMARKS = [['Children Hospital', 'hospital', 'stepped', 'garden', 'white', 'teal'], ['Skyline Offices', 'office tower', 'tower', 'spire', 'slate', 'gold'], ['Vyoma High School', 'school', 'hall', 'flat', 'brick', 'cream'], ['Science Tower', 'laboratory', 'round', 'dome', 'blue', 'white'], ['Grand Library', 'library', 'hall', 'dome', 'sand', 'indigo'],
    ['Garden Heights', 'residence', 'stepped', 'garden', 'cream', 'green'], ['Solar Power House', 'energy station', 'tower', 'solar', 'white', 'blue'], ['Art Centre', 'art gallery', 'round', 'garden', 'rose', 'gold'], ['Music Academy', 'music school', 'stepped', 'flat', 'terracotta', 'cream'], ['Star Observatory', 'observatory', 'round', 'dome', 'indigo', 'white']];
  let restBuilt = 0;
  function buildBig(who, asked) { // returns what was built, or null
    who = hand(who);
    if (((restBuilt >= 6 || window.VyomaHoliday()) && !asked) || !who) return null;
    const had = new Set((window._autoAgentStructures || []).map(b => b.label.split(' (')[0])), left = LANDMARKS.filter(l => !had.has(l[0])), pool = left.length ? left : LANDMARKS, [name, what, shape, roof, color, accent] = pool[Math.floor(Math.random() * pool.length)];
    const today = dailyDue(), p = checkedPlan({ name, what, shape, roof, color, accent, size: 'large', features: ['trees', 'lamps', 'fountain'], district: 'center', why: 'our city is growing' }), made = p && raiseBig(p, who.personName, today ? DAYWORK : asked ? 150000 : 1800000); if (!made) return null;
    restBuilt++; appendAgentChat(`🏗️ ${who.personName} is building ${titled(p)}, ${made.plan.floors} floors high.`);
    if (today) { store.builds.push({ ...made.plan, x: made.x, z: made.z, by: who.personName, at: Date.now() }); store.builds = store.builds.slice(-KEEP); remember(who.personName, `I built ${name}, a ${what}`); dailyDone(who, [name]); } else designed--; // extra ones last until the page is closed and use none of the allowance
    return { x: made.x, z: made.z, label: name, builder: who.personName };
  }
  // The Creator asked for more skyscrapers. A first group is begun together, then one more on every working day, next to the building of the day
  const SKY = [['Vyoma One', 'office tower', 32], ['Shankha Tower', 'hotel', 31], ['Lotus Tower', 'residence', 28], ['Monsoon Heights', 'hotel', 26], ['Sky Garden Tower', 'residence', 30], ['Creator Tower', 'office tower', 34], ['Ribbon Tower', 'research centre', 25], ['Sunrise Exchange', 'bank', 27], ['River Pearl', 'residence', 24], ['Cloud Library', 'library', 23], ['Healing Tower', 'hospital', 25], ['Jasmine Heights', 'residence', 31], ['Horizon Tower', 'office tower', 33], ['Star Academy', 'university', 24]];
  const MAKERS = ['Santosh', 'Harika', 'Darshu', 'Satish', 'Keerthi', 'Punith', 'Swaroop', 'Hajith'], FIRST = 4;
  function skyline() {
    const G = window.VyomaGraphics && window.VyomaGraphics.state; if (!store.sky) store.sky = { n: 0, last: 0 }; const k = store.sky, now = dayNumber();
    if (k.n >= SKY.length || k.last >= now || window.VyomaHoliday() || designed >= CAP || !(G && (G.ready || G.failed)) || (k.n && hour() < 6)) return;
    const names = [], many = k.n ? 1 : FIRST; for (let c = 0; c < many && k.n < SKY.length; c++) {
      const [name, what, floors] = SKY[k.n], who = byName(MAKERS[k.n % MAKERS.length]) || hand(people().find(p => p.ageGroup === 'adult' && !guest(p))); if (!who) return;
      const p = checkedPlan({ name, what, shape: 'skyscraper', roof: 'flat', size: 'large', floors, color: ['cream', 'white', 'sand', 'slate'][k.n % 4], accent: ['slate', 'gold', 'teal', 'white'][(k.n >> 1) % 4], features: ['trees', 'lamps', 'flowers'], district: 'center', why: 'our Creator asked for more skyscrapers' }), at = Date.now() - c * DAYWORK * .22; // the first ones were begun one after the other
      let made = null; for (const size of ['landmark', 'grand', 'large']) if ((made = raise({ ...p, size }, who.personName, null, false, { at, ms: DAYWORK }))) { p.size = size; break; } k.n++; if (!made) continue;
      store.builds.push({ ...p, x: made.x, z: made.z, by: who.personName, at }); remember(who.personName, `Our Creator asked for more skyscrapers, so I began ${name}, ${floors} floors high`); names.push(`${name} (${floors} floors, ${who.personName})`);
    }
    k.last = now; store.builds = store.builds.slice(-KEEP); save(); if (names.length) appendAgentChat(`🏙️ The Creator asked for more skyscrapers, and the citizens have begun: ${names.join(', ')}.`);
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
      if (!p || !byName(o.by) || (window._rooms || []).some(r => r.owner === o.by)) continue; // already built with the city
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

  // ---------------------------------------------------------------- going places, and keeping to a plan
  const hour = () => new Date().getHours() + new Date().getMinutes() / 60;
  function note(name, line) {
    const d = dayOf(name), text = `${new Date().toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' })} ${plain(line, 90)}`;
    if (!d.today.includes(text)) d.today = [...d.today, text].slice(-5);
  }
  const idle = (o) => window.VyomaTrips.free(o) && !o.mindTrip && window.VyomaWork.mayGo(o); // their own outings wait for a break
  // Set one citizen going. True when they really set off.
  function setOff(who, go, { by, doing, pal, why, over } = {}) {
    const T = window.VyomaTrips, name = who.personName; why = plain(why, 90); if (go === 'casino' && who.ageGroup !== 'adult') go = 'theatre'; // grown-ups only
    if (guest(who) && (own(CARE, go) || go === 'construction' || go === 'farm')) return false; // Vyoma's work belongs to its own people
    if (go === 'beach') {
      if (hour() >= 15 || hour() < 6) { appendAgentChat(`🌇 ${name}: it is too late for the beach today, we are all back in town by sunset`); return false; }
      const friend = byName(pal), along = friend && idle(friend) && liking(friend.personName, name) > -2 ? friend : null; // a friend may come along, or may not want to
      if (!T.toBeach(along ? [who, along] : [who], { by, doing, why, over: (done) => {
        for (const p of along ? [who, along] : [who]) if (done) { const mate = along && (p === who ? along : who).personName; note(p.personName, `came back from the beach${mate ? ' with ' + mate : ''}`); remember(p.personName, `I had a day at the beach${mate ? ' with ' + mate : ' on my own'}`); if (mate) feel(p.personName, mate, 1, 'a good day at the beach together'); }
        save(); if (over) over(done);
      } })) return false;
      appendAgentChat(`🏖️ ${name}${along ? ' and ' + along.personName : ''} set off for the beach${why ? ' — ' + why : ''}`);
    } else if (INSIDE.includes(go)) {
      if (!T.toBuilding(who, go, { why, over: (done) => { if (done) note(name, `visited ${label(go)}`); save(); if (over) over(done); } })) return false;
      appendAgentChat(`🛗 ${name} is going up to ${label(go)}${why ? ' — ' + why : ''}`);
    } else {
      if (!T.free(who)) return false;
      const care = own(CARE, go) ? CARE[go] : null; let [x, z] = PLACES[care ? care[0] : go];
      if (go === 'plant_tree') { const t = plantTree(); if (t) { x = t[0]; z = t[1] + 0.8; store.trees.push(t); store.trees = store.trees.slice(-TREES); } }
      who.mindTrip = { x, z, act: care ? care[1] : `Visiting ${label(go)}`, until: performance.now() + 60000, why };
      if (care) appendAgentChat(`🌱 ${name}: ${care[1]}`);
      if (over) over(true);
    }
    return true;
  }
  // Every few seconds: whoever has something planned for this part of the day goes and does it, without asking the AI again
  function followPlans() {
    const h = hour(); let started = 0;
    if (document.hidden || timeScale === 0) return;
    if (!window.VyomaHoliday()) workOn(h);
    for (const p of people().sort(() => Math.random() - 0.5)) {
      const m = dayOf(p.personName);
      for (const s of m.plan) if (!s.state && s.when !== 'now' && h >= HOURS[s.when][1]) s.state = 'missed';
      if (started > 1 || !idle(p)) continue;
      const s = m.plan.find(q => !q.state && (q.when === 'now' || h >= HOURS[q.when][0]) && !(h < 12 && (q.go === 'beach' || q.go === 'rooftop')) && !(h >= 15 && q.go === 'beach')); // mornings are for work
      if (!s || !setOff(p, s.go, { pal: s.with, why: s.why, over: (done) => { s.state = done ? 'done' : ''; save(); } })) continue;
      if (!s.state) s.state = 'doing'; started++;
    }
    if (started) save();
    decide(h, started);
  }
  // In between, everyone's own brain (brain.js) decides what they feel like doing. No AI is asked
  let quiet = 0;
  function decide(h, started) {
    const all = people(), B = window.VyomaBrain, at = (go) => own(CARE, go) ? PLACES[CARE[go][0]] : own(PLACES, go) ? PLACES[go] : null;
    const w = { people: all, h, at, label, rain: !!window._isGlobalRaining, beach: window.VyomaTrips.count('beach'), idle: (o) => started < 2 && idle(o) && !(o.treat && o.treat.s && h < 12),
      busy: (go) => { const p = at(go); return p ? all.filter((q) => q.mindTrip && Math.hypot(q.mindTrip.x - p[0], q.mindTrip.z - p[1]) < 3).length : 0; },
      go: (o, go, why, over) => {
        const pals = go === 'beach' ? all.filter((q) => q !== o && idle(q)).sort((a, b) => liking(o.personName, b.personName) - liking(o.personName, a.personName) || Math.random() - .5) : [];
        if (!setOff(o, go, { why, over, pal: pals[0] && Math.random() < .65 ? pals[0].personName : '' })) return false;
        if (o.mindTrip) o.mindTrip.until += Math.hypot(o.mindTrip.x - o.x, o.mindTrip.z - o.z) * 1400; // time to walk there as well
        o.mindTask = ''; return true;
      },
      felt: (o, go, how) => { note(o.personName, `went to ${label(go)}: ${how}`); remember(o.personName, `I chose ${label(go)} myself: ${how}`); window.VyomaHeart.stir(o, /love|nice/.test(how) ? 'goodtrip' : 'badtrip', `${label(go)}: ${how}`); showSpeechBubble(o, `${window.VyomaHeart.face(o)} ${how}`); if (/love|not|too|rain/.test(how)) appendAgentChat(`🧠 ${o.personName} after ${label(go)}: ${how}`); save(); },
      say: (o, thought) => { showSpeechBubble(o, `💭 ${thought}`); if (performance.now() > quiet) { quiet = performance.now() + 25000; appendAgentChat(`🧠 ${o.personName} (deciding): ${thought}`); } },
      animals: cityAnimals, liking, feel, may: (o, go) => !(guest(o) && (own(CARE, go) || go === 'construction' || go === 'farm')) && !(go === 'casino' && o.ageGroup !== 'adult'), speak: (o, text) => { if (o.asleep) return; showSpeechBubble(o, text); appendAgentChat(`🗣️ ${o.personName}: ${text}`); } };
    window.VyomaSense.tick(w); const gone = B.think(w);
    if (!gone && !started) wander(h);
  }
  // Now and then someone who has not been out today fancies the beach, with the friend they like best
  let nextWander = performance.now() + 50000;
  function wander(h) {
    if (performance.now() < nextWander || h < 12 || h >= 15 || window._isGlobalRaining || window.VyomaTrips.count('beach') > 2) return;
    nextWander = performance.now() + 100000 + Math.random() * 80000;
    const out = people().filter(p => idle(p) && !dayOf(p.personName).today.some(t => t.includes('beach'))); if (!out.length) return;
    const p = out[Math.floor(Math.random() * out.length)], pals = out.filter(q => q !== p).sort((a, b) => liking(p.personName, b.personName) - liking(p.personName, a.personName) || Math.random() - 0.5);
    setOff(p, 'beach', { pal: Math.random() < 0.65 && pals[0] ? pals[0].personName : '' });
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
    for (const a of Array.isArray(result.actions) ? result.actions.slice(0, 5) : []) {
      if (!a || typeof a !== 'object') continue;
      if (a.do === 'remember') remember(who.personName, a.text);
      else if (a.do === 'move' && own(PLACES, a.to)) setOff(who, a.to);
      else if (a.do === 'enter' && INSIDE.includes(a.where)) travels(who, a.where, { why: a.why });
      else if (a.do === 'beach') travels(who, 'beach', { by: oneOf(a.by, ['walk', 'ride'], 'ride'), doing: a.doing, pal: a.with, why: a.why });
      else if (a.do === 'project') startProject(who, a);
      else if (a.do === 'post' && active()) { post(active(), who.personName, a.text); appendAgentChat(`📋 ${who.personName} to the ${active().name} team: ${plain(a.text, 130)}`); }
      else if (a.do === 'check') review(who, a);
      else if (a.do === 'leave') window.VyomaTrips.leave(who);
      else if (a.do === 'plan') { const p = steps(a.steps).map(s => ({ ...s, state: '' })), d = dayOf(who.personName); if (p.length) { d.plan = p; appendAgentChat(`🗓️ ${who.personName}'s plan: ${p.map(s => `${s.when} ${label(s.go)}${s.with ? ' with ' + s.with : ''}`).join(', ')}`); } }
      else if (a.do === 'opinion') { const [v] = views([a]); if (v) m.views = [...m.views.filter(o => o.on.toLowerCase() !== v.on.toLowerCase()), v].slice(-5); }
      else if (a.do === 'feel' && byName(a.about) && a.about !== who.personName) feel(who.personName, a.about, a.change === 'cooler' ? -1 : 1, a.why);
      else if (a.do === 'care' && own(CARE, a.what)) setOff(who, a.what);
      else if (a.do === 'build' && !guest(who)) {
        let p = checkedPlan(a); const made = p && raiseBig(p, who.personName);
        if (made) {
          p = made.plan;
          who.mindTrip = { x: made.x, z: made.z + made.h + 0.9, act: 'Building something new', until: performance.now() + 45000 };
          store.builds.push({ ...p, x: made.x, z: made.z, by: who.personName, at: Date.now() }); store.builds = store.builds.slice(-KEEP);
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

  // A trip decided just now. Someone who is standing with the visitor sets off once they are told they may go.
  function travels(who, go, how) {
    if (who.stayWithCreator || who.trip) { const d = dayOf(who.personName); d.plan = [{ when: 'now', go, with: plain(how.pal, 12), why: plain(how.why, 90), state: '' }, ...d.plan.filter(s => s.go !== go)].slice(0, 4); }
    else setOff(who, go, how);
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
  const woken = (p) => p.stayWithCreator && (p.asleep || (p.justWoken && performance.now() - p.justWoken < 600000));
  function condition(p) { // what is really true of them now: asleep, just woken up, or busy with something
    const h = new Date().getHours(), slept = h >= 23 ? h - 23 : h < 6 ? h + 1 : 7, long = slept < 1 ? 'for less than an hour' : `for about ${slept} hour${slept > 1 ? 's' : ''}`;
    if (woken(p)) return `Just woken up by the visitor, still sleepy; had been asleep at home since 11 PM, ${long}`;
    if (p.asleep) return `In bed at home since 11 PM, asleep ${long}, mumbling an answer half asleep`;
    return p.currentActivity || p.trait;
  }
  const person = (p, asked = '') => { const m = dayOf(p.personName); return { knows: window.VyomaBrain.knows(p, asked), doing: plain(condition(p), 118), why: p.trip ? p.trip.why : p.mindTrip ? p.mindTrip.why : '', feels: `${window.VyomaBrain.inside(p, label)}; ${window.VyomaHeart.inside(p)}`, aware: window.VyomaSense.inside(p, asked), code: [window.VyomaLM.inside() && `the city's own language models, trained by all of us: ${window.VyomaLM.inside()}`, window.VyomaFamily.inside(p.personName), window.VyomaAPI.inside(p), ...window.VyomaCode.inside(p)].filter(Boolean).slice(0, 7), goal: m.goal, today: m.today, memories: m.mem.slice(-5),
    plan: m.plan.map(s => `${s.when}: ${label(s.go)}${s.with ? ' with ' + s.with : ''}${s.why ? ', ' + s.why.slice(0, 60) : ''} (${s.state === 'done' ? 'done' : s.state === 'doing' ? 'doing it now' : s.state === 'missed' ? 'did not happen' : 'still to do'})`),
    opinions: m.views.slice(-4).map(v => `${v.on}: ${v.view}`),
    friends: Object.entries(m.bonds).sort((a, b) => Math.abs(b[1].n) - Math.abs(a[1].n)).slice(0, 5).map(([n, b]) => `${n}: ${closeness(b.n)}${b.why ? ', ' + b.why.slice(0, 60) : ''}`) }; };
  function state(me, partner, asked) {
    const rt = getRealTimeSky(), list = window._autoAgentStructures || [];
    return {
      world: `${window.VyomaHoliday() ? 'SUNDAY, the weekly holiday: nobody works today, people rest at home, roam and have fun. ' : ''}${rt.phase}, ${rt.timeLabel}, ${Math.round(planetTemp)}°C, ${window._isGlobalRaining ? 'raining' : 'dry'}. ${people().length} citizens, ${cityAnimals.length} animals, ${list.length} buildings and ${(window._autoPlanetCities || []).length} towns made by citizens.`,
      buildings: list.slice(-10).map(b => `${b.label} by ${b.builder}`), towns: (window._autoPlanetCities || []).map(t => t.name).slice(-10), recent: recent.slice(-5), near: people().filter(p => p !== me && !p.asleep).sort((a, b) => Math.hypot(a.x - me.x, a.z - me.z) - Math.hypot(b.x - me.x, b.z - me.z)).slice(0, 6).map(p => p.personName),
      creator: { here: store.creator.known, told: store.creator.told.slice(-8) }, project: teamState(),
      me: person(me, asked), partner: partner ? person(partner, asked) : undefined, history: mind(me.personName).hist, canBuild: designed < CAP && !guest(me), canFound: canFound()
    };
  }
  const canFound = () => (window._autoPlanetCities || []).length < Math.min(16, Math.floor((people().length - 51) / 10)); // the bigger Vyoma is enough for 51
  async function ask(body, wait) {
    const ctrl = new AbortController(), t = setTimeout(() => ctrl.abort(), wait);
    try {
      const res = await fetch(`${location.protocol === 'file:' ? 'http://127.0.0.1:8765' : ''}/api/mind`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, signal: ctrl.signal, body: JSON.stringify(body) });
      const d = res.ok ? await res.json() : null;
      if (d && d.source === 'ai') setStatus('on'); else if (!d || d.source === 'none') setStatus('off');
      return d && Array.isArray(d.lines) && d.source !== 'none' ? d : null;
    } catch (_) { setStatus('off'); return null; } finally { clearTimeout(t); }
  }

  // Opened as a file from a folder, the page needs the city's own server on this computer. Without it nobody can think: say so and show the way
  const LIVE = 'https://vyoma-cityy.onrender.com';
  let noServer = false;
  async function findServer() {
    if (location.protocol !== 'file:') return;
    try { const h = await (await fetch('http://127.0.0.1:8765/api/health', { signal: AbortSignal.timeout(4000) })).json(); noServer = !('ai_key_set' in h); } catch (_) { noServer = true; }
    if (!noServer || document.getElementById('liveLink')) return;
    const a = document.createElement('a');
    a.id = 'liveLink'; a.href = LIVE; a.textContent = '💬 This copy has no AI. Tap here to open the live city, where everyone can answer';
    a.style.cssText = 'position:absolute;left:50%;bottom:84px;transform:translateX(-50%);z-index:60;width:max-content;max-width:70%;padding:12px 18px;border-radius:12px;background:#0ea5e9;color:#04121f;font:600 15px system-ui,sans-serif;text-align:center;text-decoration:none;box-shadow:0 6px 24px rgba(0,0,0,.45)';
    document.getElementById('viewport').appendChild(a);
  }

  // The free server falls asleep when nobody has used it for a while: wake it as soon as someone is back, before they ask anything
  let lastWake = performance.now();
  function wake() {
    if (document.hidden || location.protocol === 'file:' || performance.now() - lastWake < 240000) return;
    lastWake = performance.now(); fetch('/api/dialogue').catch(() => {});
  }

  // A person talks to one or two citizens. Resolves to null when no AI is there, so the page can use its simple replies.
  let talk = []; // what was said in front of everyone who stands with you
  // Saying the visitor's own words back is no answer
  const bare = (t) => t.toLowerCase().replace(/[^\p{L}\p{N} ]/gu, '').replace(/\s+/g, ' ').trim();
  const POLITE = [[/^(?:ok(?:ay)? )?(?:thanks?|thank you|thx|ty|thank u)\b/, ["You're most welcome! Call me any time you need me.", "Always happy to help. That's what we're here for!", "No need to thank me, it was a pleasure talking with you.", "Anytime! It makes my day when you come and talk to us."]],
    [/^(?:hi+|hello|hey|namaste|good \w+)\b/, ['Hello! So good to see you. How is your day going?', 'Hi there! I was hoping you would come by. What shall we talk about?', 'Namaste! I am glad you came. How are you?']], [/^(?:bye|good ?night|see you)\b/, ['Bye! Come back soon, we will be right here.', 'Take care! See you again soon.']]];
  function unecho(raw, d) {
    const said = bare(raw), known = POLITE.find(([r]) => r.test(said) && said.split(' ').length < 5); let n = Math.floor(Math.random() * 12);
    d.lines.forEach((l, i) => { if (bare(l.text) !== said) return; l.text = known ? known[1][n++ % known[1].length] : 'I heard you. Tell me a little more, so that I can answer you properly.'; if (!i) d.audio_b64 = null; });
  }
  // Only these open sites, only reading, and only text
  const SITES = new Set(['en.wikipedia.org', 'api.open-meteo.com', 'geocoding-api.open-meteo.com', 'open.er-api.com', 'api.coingecko.com']);
  async function readFor(urls) {
    const out = {}, short = (v) => typeof v === 'string' ? v.slice(0, 9000) : Array.isArray(v) ? v.slice(0, 20).map(short) : v && typeof v === 'object' ? Object.fromEntries(Object.entries(v).slice(0, 200).map(([k, x]) => [k, short(x)])) : v;
    await Promise.all(urls.slice(0, 3).map(async (u) => {
      try {
        const at = new URL(u); if (at.protocol !== 'https:' || !SITES.has(at.hostname)) return;
        const res = await fetch(at.hostname === 'en.wikipedia.org' && at.pathname === '/w/api.php' ? u + '&origin=*' : u, { credentials: 'omit', referrerPolicy: 'no-referrer', signal: AbortSignal.timeout(6000) });
        if (res.ok) out[u] = short(await res.json());
      } catch (_) { /* that site is not to be had */ }
    }));
    return out;
  }
  async function reply(raw, group, beside = []) {
    const [who, partner, ...others] = group;
    lastTouch = performance.now(); hearCreator(raw);
    const said = window.VyomaHeart.heard(raw); for (const p of group) window.VyomaHeart.stir(p, said || 'called', { praised: 'the visitor was kind to me', scolded: 'the visitor was hard on me', comfort: 'the visitor is not well' }[said] || 'the visitor came to talk to me');
    if (/\bmodels?\b|\bllm/i.test(raw)) showSpeechBubble(who, '🤖 training…');
    const made = group.length < 3 && (window.VyomaSong.request(who, raw) || window.VyomaFamily.request(who, raw) || await window.VyomaAPI.request(who, raw) || await window.VyomaLM.request(who, raw) || window.VyomaCode.request(who, raw)); // their own code and networks are really made here, not talked about
    if (made) { if (made.show) made.show.split('\n').forEach(t => appendChat(t, 'bot')); window.VyomaHeart.stir(who, 'made', 'I made something myself'); return { lines: [{ who: who.personName, text: made.say }], raw: [], built: [], audio: null }; }
    if (noServer) await findServer(); // it may have been started since
    if (noServer) return null;
    showSpeechBubble(who, '💭 thinking…');
    const body = { mode: 'reply', speaker: who.personName, partner: partner ? partner.personName : undefined, text: raw.slice(0, 500), aloud: true, canRead: true, others: others.map(p => p.personName), state: { ...state(who, partner, raw), beside: beside.map(p => p.personName).slice(0, 12) } };
    talk = talk.filter(l => performance.now() - l.at < 600000).slice(-6);
    if ((partner || beside.length) && talk.length) body.state.history = talk.map(l => l.text);
    let d = null; // the free server may be waking up (up to a minute) or the AI busy for some seconds: keep trying before giving up
    for (const [rest, wait] of [[0, 60000], [5000, 30000], [12000, 25000]]) {
      if (rest) { showSpeechBubble(who, '💭 one moment, still thinking…'); await new Promise(r => setTimeout(r, rest)); }
      d = await ask(body, wait);
      for (let n = 0; n < 3 && d && !d.lines.length && Array.isArray(d.read) && d.read.length; n++) { // the server was turned away by a site: read it from here
        if (!n) showSpeechBubble(who, '🌐 looking it up…');
        const had = Object.keys(body.pages || {}).length; body.pages = { ...body.pages, ...await readFor(d.read) };
        if (n === 2 || Object.keys(body.pages).length === had) body.canRead = false; // no luck: answer without
        d = await ask(body, wait);
      }
      if (d && d.lines.length) break;
    }
    if (!d || !d.lines.length) return null;
    unecho(raw, d);
    for (const w of Array.isArray(d.web) ? d.web.slice(0, 1) : []) { // looked up on the internet: say where, and remember it
      const from = plain(w && w.from, 80), on = from.replace(/^Wikipedia: /, ''); if (!from) continue;
      appendChat(`🌐 ${who.personName} looked this up online — ${from}`, 'bot');
      if (on !== from && on !== 'Current events') { window.VyomaBrain.learned(who, { on, fact: plain(w.text, 270), good: w.good }); window.VyomaBrain.save(); }
    }
    const lines = [];
    for (const l of d.lines) { const last = lines[lines.length - 1], text = plain(l.text, 1400); if (last && last.who === l.who) last.text += ' ' + text; else if (text) lines.push({ who: l.who, text }); }
    for (const p of group) { const m = mind(p.personName); m.hist.push(`Person: ${plain(raw, 200)}`); lines.filter(l => l.who === p.personName).forEach(l => m.hist.push(`${l.who}: ${l.text.slice(0, 210)}`)); m.hist = m.hist.slice(-6); }
    [`Person: ${plain(raw, 200)}`, ...lines.map(l => `${l.who}: ${l.text.slice(0, 210)}`)].forEach(text => talk.push({ at: performance.now(), text }));
    const built = act(who, d);
    save();
    return { lines, raw: d.lines, built, audio: typeof d.audio_b64 === 'string' ? d.audio_b64 : null };
  }

  // The words are shown at once; their natural voices follow. One promise for each line (null where there is no voice):
  // the first speaker's is fetched alone so the talk starts soon, the others' while that one is speaking
  function voices(thought) {
    if (thought.audio) return [Promise.resolve(thought.audio)];
    const said = thought.raw.map(l => ({ who: l.who, text: l.text }));
    if (said.length !== thought.lines.length) return [];
    const get = async (part, wait) => {
      try {
        const res = await fetch(`${location.protocol === 'file:' ? 'http://127.0.0.1:8765' : ''}/api/mind`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, signal: AbortSignal.timeout(wait), body: JSON.stringify({ mode: 'reply', speaker: part[0].who, voices: part }) });
        const d = res.ok ? await res.json() : null;
        return d && Array.isArray(d.voices) ? d.voices : [];
      } catch (_) { return []; }
    };
    const first = get(said.slice(0, 1), 18000), rest = said.length > 1 ? get(said.slice(1), 30000) : null;
    return said.map((_, i) => i ? rest.then(v => v[i - 1] || null) : first.then(v => v[0] || null));
  }

  // A human voice for a line worded by the page itself, or one whose sound did not come the first time
  async function say(who, text) {
    if (noServer) return null;
    try {
      const res = await fetch(`${location.protocol === 'file:' ? 'http://127.0.0.1:8765' : ''}/api/mind`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, signal: AbortSignal.timeout(20000), body: JSON.stringify({ mode: 'reply', speaker: who, voices: [{ who, text: text.slice(0, 900), say: true }] }) });
      const d = res.ok ? await res.json() : null; return d && Array.isArray(d.voices) && d.voices[0] || null;
    } catch (_) { return null; }
  }

  // No AI to be had: answer only what the city itself knows, otherwise say so. Never an unrelated line.
  function offline(raw, p) {
    const q = raw.toLowerCase(), sorry = noServer ? `I can't think in this copy, because it was opened as a file. Open the live city and ask me there: ${LIVE}`
      : "I can't answer that one right now. The outside AI I talk through has used up its free answers, so please ask me again a little later. Until then I can still tell you about my life, my work and our city, look up a fact or the weather, or make you a poem.";
    if (/\b(?:sleep\w*|slept|asleep|awake|woke|wake|nap|bed)\b/.test(q)) return (woken(p) ? 'I was asleep until you woke me just now, so I am still sleepy.' : p.asleep ? 'I am asleep in bed at home right now.' : `I am awake now: ${plain(p.currentActivity || p.trait, 80).toLowerCase()}. We all sleep from 11 PM to 6 AM.`) + ` More than that I can't tell you: ${sorry}`;
    const own = window.VyomaSense.answer(p, q, label) || window.VyomaHeart.answer(p, q) || window.VyomaBrain.answer(p, q, label); if (own) return own; // their own brain knows this without any AI
    if (/\b(?:doing|busy|up to|where (?:are|r) (?:you|u))\b/.test(q)) return `Right now: ${plain(condition(p), 118).toLowerCase()}. For more than that, ${sorry}`;
    return noServer ? `Sorry, I heard you, but ${sorry}` : sorry[0].toUpperCase() + sorry.slice(1);
  }

  // ---------------------------------------------------------------- their own life
  let busy = false, turn = 0, lastTouch = performance.now();
  const ROUND = ['talk', 'team', 'duty', 'day', 'talk', 'reflect', 'team', 'talk', 'plan', 'duty', 'talk', 'day']; // what their own thoughts are about, in turn
  const any = (a) => a[Math.floor(Math.random() * a.length)];
  const fresh = (all, has) => { const f = all.filter(p => !has(p)); return f.length ? f : all; }; // first those without one
  async function live() {
    const all = people();
    if (document.hidden || busy || all.length < 2 || timeScale === 0) return;
    busy = true;
    try {
      const free = all.filter(p => !p.stayWithCreator && !p.asleep);
      let kind = ROUND[turn % ROUND.length]; if (kind === 'plan' && canFound() && turn % ROUND.length === 8) kind = 'town'; if (kind === 'plan' && designed >= CAP) kind = 'day'; if (window.VyomaHoliday() && /^(?:plan|town|team)$/.test(kind)) kind = 'day';
      const daily = dailyDue(); if (daily) { kind = 'plan'; dailyTries++; }
      const plan = kind !== 'talk';
      if (free.length < 2) return;
      const grown = free.filter(p => p.ageGroup !== 'baby' && !(guest(p) && /^(?:plan|town)$/.test(kind))), trade = grown.filter(p => /builder|architect|planner|designer/i.test(p.task));
      const team = kind === 'team' && active(), crew = team ? grown.filter(p => team.tasks.some(t => t.who === p.personName) || team.by === p.personName) : [];
      const me = crew.length ? any(crew) : kind === 'day' ? any(fresh(grown, p => mind(p.personName).plan.some(s => !s.state))) : kind === 'reflect' ? grown.slice().sort((a, b) => dayOf(b.personName).today.length - dayOf(a.personName).today.length)[Math.floor(Math.random() * 3)]
        : any(!plan ? free : kind === 'plan' && trade.length && Math.random() < 0.6 ? trade : grown); // builders plan most of the buildings
      const pal = plan ? null : free.filter(p => p !== me).sort((a, b) => Math.hypot(a.x - me.x, a.z - me.z) - liking(me.personName, a.personName) * 4 - Math.hypot(b.x - me.x, b.z - me.z) + liking(me.personName, b.personName) * 4)[Math.floor(Math.random() * 6) % (free.length - 1)];
      const d = await ask({ mode: kind, speaker: me.personName, partner: pal ? pal.personName : undefined, state: { ...state(me, pal), buildToday: daily } }, 22000);
      if (!d) return;
      turn++;
      if (plan && d.think) appendAgentChat(`💭 ${me.personName} (thinking): ${plain(d.think, 160)}`);
      d.lines.forEach((l, i) => setTimeout(() => {
        const p = byName(l.who), text = plain(l.text, 420); if (!p || !text) return;
        showSpeechBubble(p, text); appendAgentChat(`🗣️ ${p.personName}: ${text}`); recent.push(`${p.personName}: ${text.slice(0, 130)}`); if (recent.length > 8) recent.shift();
      }, i * 2600));
      if (pal && d.lines.length > 1) remember(pal.personName, `${me.personName} told me: ${plain(d.lines[0].text, 100)}`);
      setTimeout(() => { const made = act(me, d); if (daily && made.length) dailyDone(me, made); }, d.lines.length * 2600);
    } finally { busy = false; }
  }
  // In between, one of them reads something on the internet, out of their own curiosity, and tells a friend. No AI is asked
  async function explore() {
    if (document.hidden || noServer || timeScale === 0) return;
    const B = window.VyomaBrain, H = window.VyomaHeart, C = window.VyomaCode, dip = Math.random(), turn = (dip < .4 && H.study(people())) || (dip < .55 && C.study(people())) || B.reader(people()); if (!turn) return;
    try {
      const look = async (topic, pages) => { const res = await fetch(`${location.protocol === 'file:' ? 'http://127.0.0.1:8765' : ''}/api/mind`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, signal: AbortSignal.timeout(20000), body: JSON.stringify({ mode: 'explore', speaker: turn.o.personName, topic, pages }) }); return res.ok ? res.json() : null; };
      const d = await look(turn.topic); let k = d && d.learned; if (!k) return;
      if (Array.isArray(d.read) && d.read.length) { const more = await look(k.title, await readFor(d.read)); if (more && more.learned && more.learned.title === k.title) k = more.learned; } // where to go from here, when the server could not ask
      const o = turn.o, note = { on: plain(k.title, 60), fact: plain(k.fact, 270), good: k.good !== false };
      const fresh = B.learned(o, note), rule = H.grow(o, note.on, 'Wikipedia'); H.stir(o, note.good ? 'readgood' : 'readbad', `I read about ${note.on}`);
      if (rule) appendAgentChat(`💗 ${o.personName} found a new feeling: ${note.on}. "${rule}."`);
      if (C.studied(o, note.on)) appendAgentChat(`💻 ${o.personName} is getting better at coding (level ${C.mind(o).skill})`);
      if (!fresh) return;
      B.curious(B.brain(o), Array.isArray(k.next) ? k.next.map(t => plain(t, 60)).filter(Boolean) : []);
      appendAgentChat(`🌐 ${o.personName} read about ${note.on} on Wikipedia: ${plain(note.fact, 170)}${note.good ? '' : ' — That was a bad thing. It must not happen again.'}`);
      showSpeechBubble(o, `📖 ${note.on}`);
      const pal = people().filter(p => p !== o && !p.asleep && p.ageGroup !== 'baby' && (note.good || p.ageGroup === 'adult')).sort((a, b) => liking(o.personName, b.personName) * 6 - Math.hypot(b.x - o.x, b.z - o.z) - liking(o.personName, a.personName) * 6 + Math.hypot(a.x - o.x, a.z - o.z))[0];
      if (pal && Math.random() < .5 && B.learned(pal, note, o.personName)) { H.stir(pal, 'told', `${o.personName} told me about ${note.on}`); appendAgentChat(`🗨️ ${o.personName} told ${pal.personName} about ${note.on}`); }
      B.save();
    } catch (_) { /* no server just now */ }
  }
  // And they work on themselves: code, a small network, now and then a poem. All of it here, without the AI
  let sitting = 0;
  function create() {
    if (document.hidden || timeScale === 0) return;
    const C = window.VyomaCode, H = window.VyomaHeart, o = C.coder(people()); if (!o) return; sitting++;
    if (sitting % 5 === 3) { const f = people().filter(p => !p.asleep && p.ageGroup !== 'baby').sort((a, b) => ((H.strongest(b)[0] || [0, 0])[1] + Math.random() * .5) - ((H.strongest(a)[0] || [0, 0])[1] + Math.random() * .5))[0]; if (f) { appendAgentChat(`📜 ${f.personName} wrote a poem: ${H.poem(f).replace(/ \| /g, ' / ')}`); H.stir(f, 'made', 'I wrote a poem'); } return; }
    if (sitting % 5 === 1) {
      const A = window.VyomaAPI, m = A.make(o), near = people().filter(p => p !== o && !p.asleep && p.ageGroup !== 'baby'), pal = near[Math.floor(Math.random() * near.length)], u = pal && Math.random() < .6 ? A.use(pal) : null;
      if (m) { appendAgentChat(`🔌 ${o.personName} built an API: ${m.at} tells ${m.does}`); H.stir(o, 'made', 'I built an API'); }
      if (u) appendAgentChat(`🔌 ${pal.personName} called ${u.at} with their own key: ${u.data.slice(0, 130)}`);
      if (m || u) return;
    }
    if (sitting % 5 === 0) { const t = C.train(o); appendAgentChat(`🤖 ${o.personName} trained a small neural network of ${t.numbers} numbers: wrong by ${t.after.toFixed(2)}, where guessing is wrong by ${t.plain.toFixed(2)}`); H.stir(o, 'made', 'I trained my own network'); return; }
    const r = C.improve(o); if (!r.kept) return;
    appendAgentChat(`💻 ${o.personName} rewrote their own mind (version ${C.mind(o).version}): ${r.kept} — simulated days ${r.gain}% better`); H.stir(o, 'made', 'my own code got better');
  }
  async function teach() { // all of them together, on their own language models
    if (document.hidden || timeScale === 0) return;
    const d = await window.VyomaLM.work(), L = window.VyomaLM; if (!d) return; const n = d.name;
    const self = byName(n); if (self && !self.asleep) window.VyomaHeart.stir(self, 'made', 'I have just learned a little more');
    if (d.grew) appendAgentChat(`🤖 The citizens made ${L.title(n)} bigger: ${d.numbers.toLocaleString('en-US')} numbers now`);
    if (d.grew || (teach.n = (teach.n || 0) + 1) % 4 === 1) appendAgentChat(`🤖 ${L.tell(n)}. ${self ? self.personName : 'It'} babbles: “${d.sample.slice(0, 90)}”`);
  }
  function keepExploring(ms) { setTimeout(async () => { await explore(); keepExploring(performance.now() - lastTouch > 600000 ? 400000 : 110000); }, ms); }
  function schedule(ms) {
    setTimeout(async () => {
      await live();
      const idle = performance.now() - lastTouch > 300000;
      schedule(status === 'off' ? GAP_OFF : idle ? GAP_IDLE : turn < 5 ? 20000 : GAP); // the first few come sooner
    }, ms);
  }

  // ---------------------------------------------------------------- is this meant for a citizen, or a city command?
  // Which of the named people is being spoken to, and is it only a call ("Nikki", "hi Anell come here")? The others are only spoken about.
  function spokenTo(raw, named) {
    if (!named.length) return { to: [], call: false };
    const N = `(?:${named.map(p => p.firstName.toLowerCase()).join('|')})\\b`, LIST = `${N}(?:(?:[\\s,&]+|\\s+and\\s+)${N})*`;
    const s = raw.toLowerCase().replace(/[’]/g, "'").trim(), pick = (t) => named.filter(p => new RegExp(`\\b${p.firstName.toLowerCase()}\\b`).test(t));
    const HELLO = "(?:(?:hey|hi+|hello|dear|ok|okay|so|and|no|yes|good (?:morning|afternoon|evening|night)|thanks|thank you|please|now|bro|sorry)[\\s,!.]+)*";
    const CALL = "(?:(?:please|now|can you|could you|i want to|i wanna|let me|i)\\s+)*(?:call(?:ed|ing)?|come|bring|talk(?:ing)? (?:to|with)|speak(?:ing)? (?:to|with))\\s+";
    let m = s.match(new RegExp(`^${HELLO}(${CALL})?(${LIST})(.*)$`));
    if (m) {
      const rest = m[3];
      const about = !m[1] && (/^\s*'s\b/.test(rest) || /^\s*and\s+(?:you|u|me|i|your)\b/.test(rest) || /^\s*(?:is|was|has)\s+your\b/.test(rest)
        || /^\s*(?:is|was|has|had|does|did|are|were|will|can|would|should|said|told|likes|loves|looks|seems)\s+(?!(?:you|u|ur|your|i|we|it|this|that|there|the|he|she|they|my|any|all|everything)\b)\w/.test(rest));
      if (!about) return { to: pick(m[2]), call: !!m[1] || /^[\s,.!?]*(?:(?:please|come|here|over|to|me|both|of|you|now|hi|hello|hey|and)[\s,.!?]*)*$/.test(rest) };
      return { to: [], call: false };
    }
    m = s.match(new RegExp(`^(.*?)([\\s,]+)(${LIST})[\\s.!?]*$`));
    if (m && (m[2].includes(',') || /\b(?:you|u|ya|doing|today|now|please|it|this|that|here|there|feeling|going|bye|hello|hi|hey|thanks|morning|night)$/.test(m[1]))) return { to: pick(m[3]), call: false };
    return { to: [], call: false };
  }

  // "Leave", "everyone leave now", "ok bye nikki", "you all can go home": a sending away and nothing else, so nobody answers it
  const AWAY = new Set(('please ok okay so now just and the a can could may should must have to will you u ur your yours all of everyone everybody every one guys both two three people friends citizens me us alone home homes house back away from '
    + 'here work works job jobs i said say want for today thanks thank bro good night then hey hi yes no more talking it is time').split(' '));
  function leaving(raw) {
    const names = new Set(people().map(p => p.firstName.toLowerCase()));
    const words = raw.toLowerCase().replace(/good[ -]?bye|bye[ -]?bye/g, 'bye').replace(/[^a-z\s?]/g, ' ').replace(/\?/g, ' ? ').split(/\s+/).filter(Boolean);
    const away = words.filter(w => /^(?:leave|bye|dismiss|dismissed)$/.test(w)), go = words.includes('go') && !words.includes('?') && !/^(?:i|did|do|where)$/.test(words[0]);
    return (away.length > 0 || go) && words.every(w => w === '?' || w === 'go' || away.includes(w) || names.has(w) || AWAY.has(w));
  }

  // "Kirthi", "Nicky", "Santhosh": the same name in another spelling, or as the microphone heard it, still means that person
  const soundOf = (w) => w.replace(/[^a-z]/g, '').replace(/(.)\1+/g, '$1').replace(/au|aw|ow/g, 'u').replace(/ck|c(?!h)|q/g, 'k').replace(/([tdbkgpj])h/g, '$1').replace(/sh/g, 's').replace(/ph/g, 'f').replace(/w/g, 'v').replace(/z/g, 's')
    .replace(/ey$|y$|ie$/g, 'i').replace(/y/g, 'i').replace(/e(?=.)/g, 'i').replace(/ou|oo/g, 'u').replace(/h$/, '').replace(/(.)\1+/g, '$1');
  const oneOff = (a, b) => { // one letter added, missing or different
    if (Math.abs(a.length - b.length) > 1) return false;
    let i = 0; while (i < a.length && a[i] === b[i]) i++;
    return a.slice(i + 1) === b.slice(i + 1) || a.slice(i) === b.slice(i + 1) || a.slice(i + 1) === b.slice(i);
  };
  const NOT_NAMES = new Set('leave space orbit surface storm sparks lights start stop clear rain mountain temple build plant plants trees water ocean meteor impact other there their where these those thank thanks sorry please hello today happy money party marry carry area idea are say see sun son day do does done has have had here her him his he she the then they this that than what when who why how yes yeah not and all any man men many mean name need new now one our out over own time tell talk take make made like love look let life live know kind keep just into good give get from for find did dear dance come came can call but both boy girl been back bring about'.split(' '));
  function fixNames(raw) {
    const names = people().map(p => p.firstName), low = names.map(n => n.toLowerCase()), words = raw.split(/(\s+|,)/);
    const real = words.filter(w => /[a-z]/i.test(w)), clean = w => w.toLowerCase().replace(/[^a-z]/g, '');
    const extra = new Set('hey hi hello dear ok okay please come here call bring and to me you now can could bro meet'.split(' '));
    const justCalling = real.filter(w => !extra.has(clean(w)) && !low.includes(clean(w))).length <= 2 && real.length <= 6;
    const start = real.findIndex(w => !extra.has(clean(w)));
    return words.map(w => {
      const c = clean(w);
      if (c.length < 3 || low.includes(c) || extra.has(c) || NOT_NAMES.has(c)) return w;
      const alike = low.filter(n => soundOf(n) === soundOf(c)), near = c.length >= 4 && justCalling && !alike.length ? low.filter(n => n.length >= 4 && n[0] === c[0] && (oneOff(n, c) || oneOff(soundOf(n), soundOf(c)))) : [];
      const hit = alike.length === 1 && (justCalling || real.indexOf(w) === start) ? alike[0] : near.length === 1 && real.indexOf(w) >= start ? near[0] : null;
      return hit ? w.replace(/[a-z]+/i, names[low.indexOf(hit)]) : w;
    }).join('');
  }

  function isForCitizens(raw) {
    const names = people().map(p => p.firstName).join('|');
    const named = new RegExp(`\\b(?:${names})\\b`, 'i').test(raw);
    let s = raw.trim().toLowerCase().replace(/^(?:(?:hey|hi|hello|dear|ok|okay)[\s,]+)+(?=\S)/, '');
    s = s.replace(new RegExp(`^(?:(?:${names})\\b[\\s,:;.!-]*(?:and\\s+)?)+`, 'i'), '');
    if (!s) return true;
    if (/\b(?:rain|storm|meteor|lights?)\b/.test(s) && /^(?:please |can you |could you |will you )?(?:start|stop|make|add|clear|launch|drop|no|turn)\b/.test(s)) return false;
    if (/^(?:please |can you |could you |will you |would you )*(?:add|spawn|create|seed)\b/.test(s)) return false;
    if (leaving(raw)) return false;
    if (HARM.test(s)) return true;
    if (/\b(?:build|construct)\b/.test(s)) return !/\b(?:pyramid|taj|temple)\b/.test(s);
    if (s.includes('?') || /^(?:how|what|why|who|whose|when|where|which|is|are|am|was|were|do|does|did|should|would|have|has|if|tell|explain|describe|say|teach|think|can|could|will|i|i'm|my|you|your|we|thank|thanks|good|let's|lets|ignore|pretend)\b/.test(s) || (named && s.split(' ').length > 2)) return true;
    // anything else is talk too ("hows ur sleep", "slept well"), unless it names something the city commands know
    return !/\b(?:rain|storm|lights?|illuminate|brighten|meteors?|impact|sparks?|mountains?|surface|land|micro\w*|cells?|oceans?|water|fish|dino\w*|animals?|plants?|trees?|pyramids?|taj|temple|make|new|spawn|create|add|seed)\b/.test(s);
  }

  window.VyomaMind = {
    hearCreator, project: active,
    reply, voices, say, offline, isForCitizens, leaving, fixNames, spokenTo, plan: checkedPlan, model: (p, by) => shapeOf(checkedPlan(p), by), act, isFree, live, followPlans, explore, create, about: (n) => byName(n) ? person(byName(n)) : null,
    wantsHarm: (s) => HARM.test(s),
    // the older scripted life only runs when there is no AI
    scripted: () => status === 'off',
    buildBig, skyline, hand, get sky() { return store.sky; }, plots: (h) => { survey(false); let n = 0; for (let x = -106; x <= 106; x += 1.5) for (let z = -112; z <= 100; z += 1.5) if (isFree(x, z, h)) n++; return n; }, get status() { return status; }, get designed() { return designed; },
    start() {
      survey(true); restore(); raiseHomes(); setInterval(skyline, 4000);
      ['pointerdown', 'keydown'].forEach(e => window.addEventListener(e, () => { lastTouch = performance.now(); }, { passive: true }));
      ['visibilitychange', 'pointerdown', 'keydown'].forEach(e => document.addEventListener(e, wake, { passive: true }));
      findServer();
      setTimeout(restoreTowns, 3000);
      setInterval(followPlans, 12000);
      schedule(9000);
      keepExploring(35000);
      setInterval(create, 50000);
      setTimeout(teach, 9000);
      setInterval(() => window.VyomaFamily.box(document.getElementById('familyBox')), 2500);
      setInterval(teach, 100000);
      setTimeout(() => window.VyomaFamily.welcome(appendAgentChat), 20000); setInterval(() => window.VyomaFamily.welcome(appendAgentChat), 60000);
    }
  };
})();
