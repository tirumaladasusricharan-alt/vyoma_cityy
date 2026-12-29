// Work: where every citizen of Vyoma has their own place at a desk, counter, field or building site,
// when their shift and their breaks are, and what their hands do there.
window.VyomaWork = (() => {
  'use strict';
  // Places to work in each kind of furnished room, in the units of rooms.js (a room 2.74 wide):
  // [x, z, look x, look z, what the hands do, seat height or 0, way in...]
  const ROOM = {
    office: [[-.8, -.36, 0, -1, 'type', .255], [.8, -.36, 0, -1, 'type', .255]],
    work: [[.4, -.6, 0, -1, 'type', .24], [-.3, -.6, 0, -1, 'fix', .24], [-.74, -.66, 0, -1, 'hammer', 0], [.7, -.4, 1, 0, 'fix', 0]],
    kitchen: [[-.28, -.93, 0, 1, 'serve', 0, [1.12, -.4], [1.1, -.93]], [.12, -.93, 0, -1, 'cook', 0, [1.12, -.4], [1.1, -.93]]],
    care: [[-.5, -.62, -1, 0, 'examine', 0], [.95, -.45, 0, -1, 'type', .24], [.2, -.96, 0, -1, 'arrange', 0], [-.45, -.12, -1, 0, 'note', 0]],
    salon: [[0, -.34, 0, -1, 'cut', 0], [.85, -.34, 0, -1, 'cut', 0]],
    books: [[.26, .05, 0, -1, 'write', .24], [-.26, .05, 0, -1, 'write', .24], [.86, -.98, 0, -1, 'arrange', 0]],
    garden: [[-.66, -.3, -1, 0, 'water', 0], [.66, -.6, 1, 0, 'pick', 0]],
    calm: [[0, -.7, 0, -1, 'pray', 0]],
    art: [[-.55, -.4, 0, -1, 'paint', 0], [.6, -.45, 0, -1, 'hammer', 0]],
    music: [[-.5, -.58, 0, -1, 'piano', .26]],
    stars: [[0, -.06, 0, -1, 'look', 0], [-.6, -.4, -1, 0, 'write', .24]],
    home: [[.75, -.86, 0, -1, 'cook', 0]],
    lobby: [[.72, -.95, 0, 1, 'type', 0, [.14, -.5], [.14, -.95]], [-1.0, .1, 1, 0, 'read', .205]],
    shop: [[.8, -.42, 0, 1, 'serve', 0], [-.7, -.5, 0, -1, 'arrange', 0]],
    museum: [[0, .75, 0, 1, 'guide', 0]],
    hall: [[-1.0, -.45, 1, 0, 'read', .205]]
  };
  const fitOf = (hx, hz, H) => Math.min(Math.max(.78, Math.min(1.05, Math.min(hx, hz) / 1.37)), (H - .02) / 1.4);
  // A place in a real room: middle x, floor y, z; half width hx, half depth hz; free height H
  function spotIn(kind, n, { x, y, z, hx, hz, H, flip }) { // n: which place of that kind of room, or a place described here
    const all = ROOM[kind]; if (!all) return null;
    const [px, pz, lx, lz, act, seat, ...way] = Array.isArray(n) ? n : all[n % all.length], k = flip ? -1 : 1, X = (v) => x + v * k * hx / 1.37, Z = (v) => z + v * hz / 1.37;
    return { x: X(px), z: Z(pz), ry: Math.atan2(lx * k, lz), do: act, floor: y, seat: seat ? y + seat * fitOf(hx, hz, H) : null, way: way.map(([a, b]) => [X(a), Z(b)]) };
  }
  const flipped = (r) => Math.round(Math.abs(r.x * 5 + r.z)) % 2 === 1; // as rooms.js mirrors them
  function roomSpot(r, n, part = 0) {
    const q = r.zones ? r.zones[part] || r.zones[0] : {}, s = spotIn(q.kind || r.kind, n, { x: r.x + (q.dx || 0), y: r.y + .085, z: r.z + (q.dz || 0), hx: q.hx || r.w / 2 - .1, hz: q.hz || r.d / 2 - .1, H: q.H || r.h - .2, flip: flipped(r) && !r.zones });
    if (s) s.way.unshift([r.x, r.z + r.d / 2 - .45]); return s;
  }
  function roomNear(x, z, kind, far = 6) {
    let best = null, d0 = far; for (const r of window._rooms || []) { if (r.owner || (kind && r.kind !== kind && !(r.zones && r.zones[0].kind === kind))) continue; const d = Math.hypot(r.x - x, r.z - z); if (d < d0) { d0 = d; best = r; } } return best;
  }

  // Who works in which room, and at what
  const IN = {
    Nikki: [-4.6, -2.4, 'kitchen', 0, 'Working at the counter of the Café'], Uma: [13.5, -2.4, 'kitchen', 1, 'Working at the bakery oven'], Vinita: [-4.6, -9.6, 'salon', 0, 'Working on a haircut at the Salon'],
    Anell: [5.5, -10.65, 'care', 0, 'Working with a patient at the Hospital'], Bindu: [5.5, -10.65, 'care', 1, 'Working on patient reports at the Hospital', 1], Nimmu: [5.5, -10.65, 'care', 2, 'Working on the medicine shelves at the Hospital'], Sofie: [5.5, -10.65, 'care', 0, 'Working on the ward round at the Hospital', 1],
    Tanishma: [-13.5, -9.6, 'books', 0, 'Studying at the City Library'], Madhav: [-13.5, -9.6, 'books', 1, 'Studying at the City Library'], Maya: [-18, -38, 'museum', 0, 'Working as a guide at the Museum'], Zara: [-32, 12, 'shop', 0, 'Working at the till of the mall'],
    Vamshi: [-5, 7.5, 'work', 0, 'Working on a new program at the Tech Hub'], Dev: [-5, 7.5, 'work', 1, 'Working on a circuit at the Tech Hub'], Pavan: [-5, 7.5, 'work', 2, 'Working on spare parts at the Tech Hub'], Kiran: [-5, 7.5, 'work', 3, 'Working on a solar battery at the Tech Hub']
  };
  // Desk workers each have a front office of their own, and go up to the office floors for part of the day
  const DESK = { Charan: 'the city plans', Santosh: 'building drawings', Vaishnavi: 'the apartment papers', Aria: 'the street plan', Leo: 'the traffic plan', Tara: 'the skyline drawings', Elena: 'the climate figures', Liam: 'sound plans', Meher: 'the star charts', Jaswanth: 'flight plans', Darshu: 'room designs' };
  const DESKS = Object.keys(DESK);
  // Outdoors round the park fountain: angle, what they do, looking in or out
  const PARK = { Rohan: [.5, 'fix', 1, 'Working on the fountain pipes'], Mitesh: [1.35, 'water', -1, 'Working in the park, watering plants'], Yeshu: [2.1, 'guitar', -1, 'Playing music in the park'], Cosmos: [-.35, 'guide', -1, 'Helping people in the park'], Harika: [2.8, 'dig', -1, 'Working on the park flower beds'], Gowthami: [.95, 'play', -1, 'Playing at Central Park'] };
  const SITE = { Satish: [0, 'hammer'], Hajith: [1, 'lay'], Swaroop: [2, 'saw'] };
  const ALSO = { Shreyas: 'sweep', Varshini: 'note', Surya: 'arrange', Keerthi: 'arrange', Punith: 'serve', Navadheer: 'guide', Mohit: 'deal', Satya: 'act', Manasa: 'dance', Sooraj: 'guide' };
  const FIELD = [[/harvest|weeding|seedling/i, 'dig'], [/picking|tying/i, 'pick'], [/tending/i, 'water'], [/pruning/i, 'cut'], [/checking/i, 'note'], [/sorting|drawing water/i, 'lift']];

  let offices = null, officesFor = null;
  function office(n) {
    const all = window._rooms || []; if (officesFor !== all || !offices.length) { officesFor = all; offices = all.filter(r => r.kind === 'lobby' && !r.owner && Math.hypot(r.x, r.z + 6) < 40).sort((a, b) => Math.hypot(a.x, a.z + 6) - Math.hypot(b.x, b.z + 6)); }
    return offices[n] || null;
  }
  const nameAt = (x, z) => { const b = (window._elevators || []).find(q => Math.hypot(q.x - x, q.z - z) < .3); return b ? b.name : 'the office'; };
  // The newest building the citizens put up themselves, for the builders to work on
  function newest() { const all = (window._autoAgentStructures || []).filter(b => b.inside > .5 && !/ Home$/.test(b.label) && Math.hypot(b.x, b.z + 6) < 78); return all[all.length - 1] || null; }

  // The builders' yard beside it: a wall going up, a joiner's bench, planks to saw and a scaffold
  let yard = null;
  function yardAt(b) {
    if (yard && yard.userData.yard === b) return; if (yard) localLifeGroup.remove(yard);
    const g = yard = new THREE.Group(), h = b.inside, m = (c) => new THREE.MeshStandardMaterial({ color: c, roughness: .85 }), brick = m(0xa8482c), wood = m(0xb98a55), iron = m(0x7c8590), box = new THREE.BoxGeometry(1, 1, 1);
    const add = (mat, x, y, z, sx, sy, sz, rx = 0) => { const q = new THREE.Mesh(box, mat); q.position.set(x, y, z); q.scale.set(sx, sy, sz); q.rotation.x = rx; q.castShadow = true; g.add(q); };
    const f = h + .56, [jx, wx, sx] = [-.72 * h, .72 * h, h + .7];
    add(wood, jx, .36, f, .62, .04, .24); for (const a of [-.26, .26]) for (const c of [-.08, .08]) add(wood, jx + a, .17, f + c, .04, .34, .04); add(wood, jx + .05, .40, f, .34, .04, .07);
    for (let r = 0; r < 6; r++) for (let k = 0; k < 4 - (r === 5 ? 2 : 0); k++) add(brick, wx - .26 + k * .165 + (r % 2) * .05, .035 + r * .062, f, .155, .054, .09); for (let k = 0; k < 6; k++) add(brick, wx + .52 + (k % 2) * .1, .03 + Math.floor(k / 2) * .06, f + .1, .09, .05, .16);
    for (const a of [-.28, .28]) for (const s of [-1, 1]) add(wood, sx + a, .16, f + s * .07, .035, .36, .035, s * .35); add(wood, sx, .345, f, .95, .03, .13); add(wood, sx + .1, .04, f - .32, 1.0, .07, .2);
    for (const z of [-.7, 0, .7]) for (const a of [.12, .42]) add(iron, -h - a, 1.5, z * h, .03, 3, .03); for (const y of [1.0, 2.0, 2.95]) { add(wood, -h - .27, y, 0, .3, .03, h * 1.5); add(iron, -h - .42, y + .3, 0, .02, .02, h * 1.4); }
    g.position.set(b.x, b.y || .06, b.z); g.userData.yard = b; localLifeGroup.add(g);
  }

  const memo = new Map();
  function station(o, wp) { // where this citizen works now, or null
    const name = o.firstName, site = name in SITE ? newest() : null, key = `${wp[0]},${wp[1]},${wp[2]},${site ? site.label : ''},${(window._rooms || []).length}`, had = memo.get(o);
    if (had && had.key === key) return had.s;
    let s = null;
    if (IN[name]) { const [x, z, kind, n, act, part] = IN[name], r = roomNear(x, z, kind, 9); if (r) { s = roomSpot(r, n, part); s.act = act; } }
    else if (name in DESK) { const r = office(DESKS.indexOf(name)); if (r) { s = roomSpot(r, 0); s.act = `Working on ${DESK[name]} at ${nameAt(r.x, r.z)}`; } }
    else if (PARK[name]) { const [a, act, look, text] = PARK[name], x = 5.2 + Math.cos(a) * 2.35, z = -.8 + Math.sin(a) * 2.35; s = { x, z, ry: Math.atan2(-look * Math.cos(a), -look * Math.sin(a)), do: act, act: text }; }
    else if (name in SITE) {
      const [n, act] = SITE[name];
      if (site) { yardAt(site); const h = site.inside; s = { x: site.x + [-.72, .72, 1.0][n] * h + (n === 2 ? .7 : 0), z: site.z + h + .86, ry: Math.PI, do: act, act: `Working on the building site of ${site.label}` }; }
      else s = { x: [10.2, 11.1, 8.6][n], z: [.92, .92, 1.1][n], ry: Math.PI, do: act, act: 'Working at the Construction Site' };
    } else if (name === 'Mohit') { const c = window.VyomaGrowth.SITES.find(q => q.id === 'starcasino'); s = { x: c.x + 1.98, z: c.z - 1.45, ry: 0, do: 'deal', act: wp[2] }; }
    else if (!/^Resting/.test(wp[2])) { const f = FIELD.find(q => q[0].test(wp[2])), act = ALSO[name] || (f && f[1]); if (act) s = { x: wp[0], z: wp[1], ry: ['arrange'].includes(act) ? Math.PI : 0, do: act, act: wp[2] }; }
    if (s) { s.way = s.way || []; s.id = key + name; }
    memo.set(o, { key, s }); return s;
  }

  // ---------------------------------------------------------------- the working day
  const BLOCK = 240; // seconds: three parts work, one part break, everybody at a different time
  const block = (i) => Math.floor((Date.now() / 1000 + i * 151) / BLOCK);
  const onShift = (h) => h >= 8 && h < 17;
  const pause = (i) => block(i) % 5 === 4;
  // 0 work, 1 looking round the city, 2 a drive in the fields
  function phase(i, h, day) { const b = block(i); if (window.VyomaHoliday()) return [1, 2, 0, 1, 2][(b + i) % 5]; return h >= 6 && h < 12 ? 0 : onShift(h) ? (pause(i) ? 1 + (Math.floor(b / 5) + i) % 2 : 0) : b % (day ? 3 : 2); }
  const mayGo = (o) => { const h = new Date().getHours() + new Date().getMinutes() / 60; return window.VyomaHoliday() || !onShift(h) || (h >= 12 && pause(organisms.indexOf(o))); };
  // Time for the office upstairs?
  function upstairs(o, i, h) {
    if (!(o.firstName in DESK) || !onShift(h) || block(i) % 5 !== 2 || o.wentUp === block(i)) return false;
    const r = office(DESKS.indexOf(o.firstName)), b = r && (window._elevators || []).find(q => Math.hypot(q.x - r.x, q.z - r.z) < .3); if (!b) return false;
    o.wentUp = block(i); const f = b.floors.map((_, k) => k + 1).filter(k => window.VyomaRooms.what(b, k)[0] === 'office');
    return f.length > 0 && window.VyomaTrips.toBuilding(o, '', { b, floor: f[0], stay: BLOCK * 800 });
  }

  // A break: tea at the café, a haircut, a check-up, a book. So the people at work have somebody to look after.
  const SEATS = [[-4.6, -9.6, 'salon', [0, -.68, 0, -1, 'sit', .31], 'Having a haircut at the Salon'], [5.5, -10.65, 'care', [-.86, -.42, 1, 0, 'sit', .38], 'Having a check-up at the Hospital', 0], [5.5, -10.65, 'care', [-.86, -.42, 1, 0, 'sit', .38], 'Having a check-up at the Hospital', 1],
    ...[[-4.6, 'Having tea at the Café'], [13.5, 'Having a snack at the Bakery']].flatMap(([x, text]) => [[-.98, -.06, 1], [.98, .66, -1], [-.98, .66, -1], [.98, -.06, 1]].map(([a, b, f]) => [x, -2.4, 'kitchen', [a, b, 0, f, 'sip', .24], text])), [-13.5, -9.6, 'books', [-1.02, .5, 1, 0, 'read', .205], 'Reading on the library sofa']];
  function treat(o, i) { // a free seat for this break, or null: then they look round the city
    const b = block(i), had = o.treat; if (had && had.b === b) return had.s;
    let s = null;
    if ((b + i) % 4) for (let k = 0; k < SEATS.length && !s; k++) {
      const [x, z, kind, place, text, part] = SEATS[k]; if (organisms.some((p, j) => p !== o && p.treat && p.treat.k === k && p.treat.b === block(j))) continue;
      const r = roomNear(x, z, kind, 4); s = r && roomSpot(r, place, part); if (s) { s.act = text; s.id = `seat${k}:${b}`; o.treat = { b, k, s }; }
    }
    if (!s) o.treat = { b, k: -1, s: null }; return s;
  }

  // One step towards the place of work, or one step of work. The first time they are simply there: the day began before you came.
  const PACE = .055;
  function step(o, s) {
    if (o.spot !== s.id) { o.spot = s.id; o.leg = 0; if (performance.now() - o.born < 15000) { o.x = s.x; o.z = s.z; o.leg = s.way.length + 1; } }
    const pts = [...s.way, [s.x, s.z]], last = pts.length - 1; o.inVehicle = false;
    if (o.leg > 0 && o.leg <= last && Math.hypot(pts[o.leg][0] - o.x, pts[o.leg][1] - o.z) > 5) o.leg = 0; // moved by something else
    if (o.leg > last && Math.hypot(s.x - o.x, s.z - o.z) > .6) o.leg = 0;
    if (o.leg > last) return settle(o, s);
    let [tx, tz] = pts[o.leg]; if (o.leg === 0) { const p = window.VyomaTrips.walkTo(o, tx, tz); if (p) [tx, tz] = p; }
    o.onPath = year; const dx = tx - o.x, dz = tz - o.z, d = Math.hypot(dx, dz), go = Math.min(PACE, d);
    if (d > .001) { o.x += dx / d * go; o.z += dz / d * go; }
    if (d > .03) { const turn = Math.atan2(dx, dz) - o.worldMesh.rotation.y; o.worldMesh.rotation.y += Math.max(-.16, Math.min(.16, Math.atan2(Math.sin(turn), Math.cos(turn)))); }
    if (Math.hypot(pts[o.leg][0] - o.x, pts[o.leg][1] - o.z) < (o.leg === last ? .04 : .2)) o.leg++;
    o.currentActivity = `${/^Working|^Studying/.test(s.act) ? 'Going to work' : 'On the way'}: ${s.act.charAt(0).toLowerCase()}${s.act.slice(1)}`;
  }
  function settle(o, s) { // at work
    o.x = s.x; o.z = s.z; o.onPath = year; o.busy = s; o.worldMesh.rotation.y = s.ry; o.currentActivity = s.act;
  }
  // The place to work on an upper floor, for journeys.js
  const GUEST = { kitchen: [[-.98, -.06, 0, 1, 'sip', .24], [.98, .66, 0, -1, 'sip', .24]], care: [[-.86, -.42, 1, 0, 'sit', .38]], books: ROOM.books.slice(0, 2).map(q => [...q.slice(0, 4), 'read', q[5]]), music: [[-.5, -.58, 0, -1, 'piano', .26]] };
  function above(b, n, seat, o) {
    const f = b.floors[n - 1], h = f.half - .06, kind = window.VyomaRooms.what(b, n)[0], guest = GUEST[kind]; if (guest && !(kind === 'care' && /doctor|paramedic|nurse/i.test(o.task || ''))) seat = guest[seat % guest.length];
    if (h >= 2.1) { const hx = h / 2 - .22, hz = h / 2 - .12; return spotIn(kind, seat, { x: b.x - h + hx, y: f.y, z: b.z - h + hz, hx, hz, H: f.h - .03, flip: false }); }
    return spotIn(kind, seat, { x: b.x, y: f.y, z: b.z, hx: h, hz: h, H: f.h - .03, flip: n % 2 === 0 });
  }

  return { station, treat, step, settle, phase, block, mayGo, upstairs, above, spotIn, onShift, ROOM };
})();
