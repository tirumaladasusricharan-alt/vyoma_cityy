// One brain for each citizen. It runs here all the time and needs no AI: needs that rise and fall with what they really do, a temperament of
// their own, and tastes learned from how each outing turned out. They weigh it all up and choose for themselves; the AI, when it speaks for them, is told what it finds here.
window.VyomaBrain = (() => {
  const KEY = 'vyoma-brains-v1', NEEDS = ['rest', 'food', 'company', 'fun', 'quiet', 'nature', 'purpose', 'wonder'];
  const FEELS = { rest: 'tired', food: 'hungry', company: 'in the mood for company', fun: 'in need of some fun', quiet: 'in need of a quiet moment', nature: 'longing for some green', purpose: 'wanting to do something useful', wonder: 'curious to see something new' };
  const RISE = { rest: .1, food: .22, company: .2, fun: .2, quiet: .16, nature: .15, purpose: .14, wonder: .16 }; // in one hour
  // What a place gives. Nobody is told what is best for them: they find out
  const GIVES = {
    cafe: { food: .8, company: .3 }, park: { nature: .6, quiet: .35 }, plaza: { company: .7, fun: .2 }, temple: { quiet: .8, purpose: .15 }, mall: { fun: .45, wonder: .35, food: .2 }, theatre: { fun: .75, wonder: .3 }, casino: { fun: .7, company: .3 },
    farm: { nature: .55, purpose: .3, food: .25 }, construction: { purpose: .35, wonder: .5 }, tower: { wonder: .45, company: .2 }, beach: { fun: .6, nature: .6, quiet: .3 }, rooftop: { quiet: .5, wonder: .6 }, skyscraper: { wonder: .6, purpose: .2 }, apartment: { rest: .75, quiet: .3 },
    plant_tree: { nature: .5, purpose: .6 }, water_trees: { nature: .45, purpose: .5 }, feed_animals: { fun: .3, purpose: .45, nature: .3 }, clean_park: { purpose: .7, nature: .2 }, check_water: { purpose: .6, wonder: .2 }, fix_lamps: { purpose: .75 }
  };
  const OUT = new Set(['park', 'plaza', 'farm', 'beach', 'rooftop', 'construction', 'plant_tree', 'water_trees', 'feed_animals', 'clean_park', 'check_water', 'fix_lamps']);
  const NATURES = [[/warm|cheer|host|bright|lively|joy|express|organi/i, 'company', 'outgoing'], [/calm|peace|gentle|reflect|patient|dream|thought/i, 'quiet', 'quiet by nature'], [/curious|scout|innovat|observ|inspir|vision|sensor/i, 'wonder', 'curious'], [/play|energ|race|joke|coach|student/i, 'fun', 'playful'], [/farm|botan|tree|marigold|landscape|orchard|climate/i, 'nature', 'happiest outdoors'], [/focus|steady|determin|builder|engineer|doctor|helpful|alert|confident|caring/i, 'purpose', 'a doer'], [/chef|barista|bak|mango|spice/i, 'food', 'fond of good food']];
  const DONE = [[/coffee|eating|lunch|tea\b|snack|bakery|having/i, 'food', 2.4], [/work|studying|build|repair|serving|farming|teaching|planting|water/i, 'purpose', 1.2], [/reading|temple|resting|bench|relax/i, 'quiet', 1.5], [/park|garden|field|plains|beach/i, 'nature', 1], [/watching|playing|dancing|game/i, 'fun', 1.6]];
  const CHORES = new Set(['plant_tree', 'water_trees', 'feed_animals', 'clean_park', 'check_water', 'fix_lamps', 'construction', 'farm']), may = (b, go) => !b.guest || !CHORES.has(go); // the AI models only visit Vyoma: its work is not theirs
  const KEEP = 24; // things each of them remembers from their reading
  const cap = (v, a = 0, b = 1) => Math.max(a, Math.min(b, Number.isFinite(v) ? v : a)), own = (o, k) => Object.prototype.hasOwnProperty.call(o, k);
  const dice = (name) => { let h = 2166136261; for (const c of name) h = Math.imul(h ^ c.charCodeAt(0), 16777619); return () => { h = Math.imul(h ^ (h >>> 15), 2246822507) + 0x6d2b79f5 | 0; return ((h ^ (h >>> 13)) >>> 0) / 4294967296; }; };

  let kept = {}; const brains = new Map();
  try { const s = JSON.parse(localStorage.getItem(KEY) || '{}'); if (s && typeof s === 'object') kept = s; } catch (_) { /* blocked or damaged: they start afresh */ }
  function brain(o) {
    const name = o.personName; if (brains.has(name)) return brains.get(name);
    const roll = dice(name), text = `${o.mood || ''} ${o.trait || ''} ${o.task || ''}`, old = own(kept, name) && kept[name] && typeof kept[name] === 'object' ? kept[name] : {}, away = (Date.now() - Number(old.at)) / 3600000;
    const weight = {}, need = {}, taste = {}, been = {}; NEEDS.forEach((n) => { weight[n] = .65 + roll() * .6; });
    const kinds = NATURES.filter(([r]) => r.test(text)).slice(0, 2); kinds.forEach(([, n]) => { weight[n] += .45; });
    NEEDS.forEach((n) => { need[n] = away >= 0 && away < 3 && old.need ? cap(old.need[n] + RISE[n] * away * weight[n]) : .15 + roll() * .5; });
    for (const g of Object.keys(GIVES)) { taste[g] = old.taste && own(old.taste, g) ? cap(old.taste[g], -1, 1) : roll() * .4 - .2; been[g] = old.been && own(old.been, g) ? cap(Math.round(old.been[g]), 0, 9999) : 0; }
    const b = { weight, need, taste, been, kind: kinds.map((k) => k[2]).join(' and ') || 'even-tempered', bold: .05 + roll() * .2, next: performance.now() + 15000 + roll() * 150000, last: Date.now(), recent: [], out: null, thought: '', guest: !!window.VyomaFamily && window.VyomaFamily.isOne(name) };
    b.know = (Array.isArray(old.know) ? old.know : []).filter((k) => k && typeof k.on === 'string' && typeof k.fact === 'string').slice(-KEEP).map((k) => ({ on: k.on.slice(0, 60), fact: k.fact.slice(0, 270), good: k.good !== false, by: typeof k.by === 'string' ? k.by.slice(0, 12) : '' }));
    b.ctx = {}; for (const [k, v] of Object.entries(old.ctx && typeof old.ctx === 'object' ? old.ctx : {}).slice(-80)) if (/^[a-z_]+\|(?:morning|midday|evening)\|(?:wet|dry)$/.test(k) && Array.isArray(v)) b.ctx[k] = [cap(Number(v[0]), -1, 1), cap(Math.round(v[1]), 0, 99)];
    b.aim = old.aim && GIVES[old.aim.go] ? { go: old.aim.go, day: Number(old.aim.day) || 0, done: !!old.aim.done, why: NEEDS.includes(old.aim.why) ? old.aim.why : 'wonder' } : null; b.next2 = null; b.wins = cap(Math.round(old.wins), 0, 9999); b.tries = cap(Math.round(old.tries), 0, 9999);
    b.ask = (Array.isArray(old.ask) ? old.ask : []).filter((t) => typeof t === 'string').slice(-8).map((t) => t.slice(0, 60)); b.read = cap(Math.round(old.read), 0, 99999);
    brains.set(name, b); return b;
  }
  function save() { const s = {}; brains.forEach((b, n) => { const r = (o) => Object.fromEntries(Object.entries(o).filter(([, v]) => v).map(([k, v]) => [k, +v.toFixed(2)])); s[n] = { at: Date.now(), need: r(b.need), taste: r(b.taste), been: r(b.been), know: b.know, ask: b.ask, read: b.read, ctx: Object.fromEntries(Object.entries(b.ctx).slice(-80).map(([k, v]) => [k, [+v[0].toFixed(2), v[1]]])), aim: b.aim, wins: b.wins, tries: b.tries }; }); try { localStorage.setItem(KEY, JSON.stringify(s)); } catch (_) { /* full or blocked */ } }

  // Their needs follow what they are really doing
  function live(o, b) {
    const now = Date.now(), h = cap((now - b.last) / 3600000, 0, 1); b.last = now;
    for (const n of NEEDS) b.need[n] = cap(b.need[n] + (o.asleep ? (n === 'rest' ? -.5 : RISE[n] * .3) : RISE[n] * b.weight[n]) * h);
    if (o.asleep) return;
    const doing = o.currentActivity || ''; if (/^(?:On the way|Going|Heading|Walking)/.test(doing)) return;
    for (const [r, n, much] of DONE) if (r.test(doing)) b.need[n] = cap(b.need[n] - much * h);
    if (o.stayWithCreator) b.need.company = cap(b.need.company - 4 * h);
  }
  const strongest = (b) => NEEDS.slice().sort((x, y) => b.need[y] * b.weight[y] - b.need[x] * b.weight[x]);

  // ---- thinking ahead: what each place was like at which time of day and in which weather, one goal of their own for the day, and always two steps instead of one
  const part = (h) => h < 11.5 ? 'morning' : h < 16.5 ? 'midday' : 'evening', situation = (go, w) => `${go}|${part(w.h)}|${w.rain ? 'wet' : 'dry'}`;
  const expected = (b, go, w) => { const c = b.ctx[situation(go, w)]; return c ? c[0] * Math.min(1, .4 + c[1] * .15) : 0; };
  function aim(b) { // each morning: what has been missing most in life, and which place would mend it
    const day = Math.floor((Date.now() - new Date().getTimezoneOffset() * 60000) / 864e5); if (b.aim && b.aim.day === day && may(b, b.aim.go)) return b.aim; const why = strongest(b)[0], best = Object.keys(GIVES).filter((g) => GIVES[g][why] && may(b, g)).sort((p, q) => GIVES[q][why] + b.taste[q] * .5 + (b.been[q] ? 0 : b.weight.wonder * .2) - GIVES[p][why] - b.taste[p] * .5 - (b.been[p] ? 0 : b.weight.wonder * .2))[0];
    return b.aim = { go: best, why, day, done: false };
  }
  function ahead(b, list, w) { // imagine having been there: what would I need then, and what would I do next?
    for (const p of list.slice(0, 6)) {
      const need = { ...b.need }; for (const [n, much] of Object.entries(GIVES[p.go])) need[n] = cap(need[n] - much); for (const n of NEEDS) need[n] = cap(need[n] + RISE[n] * .5 * b.weight[n]);
      let best = 0, then = ''; for (const go of Object.keys(GIVES)) { if (go === p.go || go === 'beach' && w.h >= 14 || !may(b, go)) continue; const v = Object.entries(GIVES[go]).reduce((s, [n, much]) => s + need[n] * need[n] * much * b.weight[n], 0) + b.taste[go] * .15 + expected(b, go, w) * .15; if (v > best) { best = v; then = go; } }
      p.score += best * .45; p.then = then;
    }
    return list.sort((p, q) => q.score - p.score);
  }
  function insight(b, label) { // a conclusion drawn from their own experience: the same place, better at one time than at another
    let best = null; for (const go of Object.keys(GIVES)) { const l = Object.entries(b.ctx).filter(([k, v]) => k.startsWith(go + '|') && v[1] > 0).sort((x, y) => y[1][0] - x[1][0]); if (l.length > 1) { const gap = l[0][1][0] - l[l.length - 1][1][0]; if (gap > .25 && (!best || gap > best.gap)) best = { gap, go, good: l[0][0].split('|'), bad: l[l.length - 1][0].split('|') }; } }
    if (!best) return ''; const say = (q, o) => q[2] !== o[2] ? (q[2] === 'wet' ? 'in the rain' : 'when it is dry') : { morning: 'in the morning', midday: 'around midday', evening: 'in the evening' }[q[1]]; return `${label(best.go)} is better ${say(best.good, best.bad)} than ${say(best.bad, best.good)}`;
  }

  // Every choice is weighed by this person's own needs, tastes and habits
  function weigh(o, b, w) {
    const all = [], C = window.VyomaCode, lean = C ? C.lean(o) : { want: {}, go: {} }; // their own rules and their own small network have a say
    for (const go of Object.keys(GIVES)) {
      if (!may(b, go) || (go === 'casino' && o.ageGroup !== 'adult') || (go === 'fix_lamps' && o.ageGroup !== 'adult') || (go === 'beach' && (w.h < 12 || w.h >= 15 || w.beach > 2)) || (go === 'rooftop' && w.h < 12)) continue;
      let gain = 0, most = 0, why = 'fun';
      for (const [n, much] of Object.entries(GIVES[go])) { const v = b.need[n] * b.need[n] * much * b.weight[n] * (1 + (lean.want[n] || 0)); gain += v; if (v > most) { most = v; why = n; } }
      const wet = w.rain && OUT.has(go), seen = b.recent.indexOf(go);
      const [x, z] = w.at(go) || [o.x, o.z], far = Math.hypot(x - o.x, z - o.z);
      const goal = b.aim && !b.aim.done && b.aim.go === go ? .12 : 0, score = gain + goal + (window.VyomaSense ? window.VyomaSense.advice(o, go) : 0) + expected(b, go, w) * .28 + (b.next2 === go ? .09 : 0) + (lean.go[go] || 0) + (C ? C.expect(o, go) * .15 : 0) + b.taste[go] * .22 + (b.been[go] ? 0 : .1 * b.weight.wonder) - (seen >= 0 ? .3 / (seen + 1) : 0) - (wet ? .35 : 0) - Math.min(far, 60) * .002 - w.busy(go) * (b.weight.quiet - b.weight.company + .6) * .05 + (Math.random() - .5) * b.bold;
      all.push({ go, score, why, wet });
    }
    return all.sort((p, q) => q.score - p.score);
  }
  const pick = (a) => a[Math.floor(Math.random() * a.length)];
  function words(o, b, one, two, label) {
    const f = FEELS[one.why], t = b.taste[one.go], place = label(one.go), other = two && label(two.go);
    let s = pick([`I am ${f}, so I will choose ${place}`, `What do I want now? I am ${f}. ${place[0].toUpperCase()}${place.slice(1)} it is`, `I feel ${f}. I have decided on ${place}`]);
    if (!b.been[one.go]) s += '; I have never tried it on my own'; else if (t > .35) s += pick(['; it has been good to me before', '; I like it more each time']); else if (t < -.1) s += '; last time was not great, but I will give it another chance';
    if (one.then && Math.random() < .6) s += `. After that ${label(one.then)} would be good for me`; if (b.aim && !b.aim.done && b.aim.go === one.go) s += '. That was my goal for today';
    if (two && one.score - two.score < .08) s += `. I nearly chose ${other}`;
    return `${s}.`;
  }

  // An outing is over: was it any good? That is how they learn what they like
  function learn(o, b, w) {
    const t = b.out; if (o.trip || (o.mindTrip && o.mindTrip === t.trip)) { if (o.mindTrip && Math.hypot(o.x - o.mindTrip.x, o.z - o.mindTrip.z) < 3) t.there = true; return ''; }
    b.out = null; if (!t.there) { b.next = performance.now() + 60000; return ''; }
    const G = GIVES[t.go]; let good = 0; for (const [n, much] of Object.entries(G)) { good += b.need[n] * much * b.weight[n]; b.need[n] = cap(b.need[n] - much); }
    const crowd = organisms.filter((p) => p !== o && p.stage >= 4 && Math.hypot(p.x - o.x, p.z - o.z) < 5).length, liked = crowd * .06 * (b.weight.company - b.weight.quiet);
    const felt = cap(good * 1.5 - .55 + liked - (w.rain && OUT.has(t.go) ? .5 : 0), -1, 1);
    const more = window.VyomaSense ? window.VyomaSense.outcome(o, t.go, felt, t.hope || 0, w.label, w) : 0; // a surprise teaches more than what one knew already
    b.taste[t.go] = cap(b.taste[t.go] + (felt - b.taste[t.go]) * (.3 + more), -1, 1); b.been[t.go]++; { const k = situation(t.go, w), c = b.ctx[k] || [0, 0]; delete b.ctx[k]; b.ctx[k] = [cap(c[0] + (felt - c[0]) / Math.min(5, c[1] + 1), -1, 1), c[1] + 1]; b.tries++; if (felt > -.05) b.wins++; if (b.aim && b.aim.go === t.go) b.aim.done = true; } b.recent = [t.go, ...b.recent.filter((g) => g !== t.go)].slice(0, 4);
    b.next = performance.now() + 150000 + Math.random() * 200000; save();
    return felt > .3 ? 'loved it' : felt > -.05 ? 'it was nice' : w.rain && OUT.has(t.go) ? 'it rained on me' : liked < -.1 ? 'too crowded for me' : 'not really for me today';
  }

  // Asked every few seconds by mind.js. Returns how many set off
  function think(w) {
    const now = performance.now(); let gone = 0;
    for (const o of w.people) {
      const b = brain(o); live(o, b);
      if (b.out) { const go = b.out.go, felt = learn(o, b, w); if (felt) w.felt(o, go, felt); continue; }
      if (gone >= 2 || now < b.next || w.h < 6 || w.h >= 21 || !w.idle(o)) continue;
      aim(b); const [one, two] = ahead(b, weigh(o, b, w), w); b.next = now + 60000 + Math.random() * 60000;
      if (!one || one.score < .14) { b.thought = 'I am content. I will stay with what I am doing.'; continue; }
      const thought = words(o, b, one, two, w.label), why = `I am ${FEELS[one.why]}`, out = { go: one.go, there: false, trip: null, hope: cap(b.taste[one.go] * .7 + expected(b, one.go, w) * .5, -1, 1) };
      if (!w.go(o, one.go, why, (done) => { if (done) out.there = true; })) continue;
      out.trip = o.mindTrip; if (o.mindTrip) out.there = false;
      b.out = out; b.thought = thought; b.next2 = one.then || null; gone++; w.say(o, thought);
    }
    return gone;
  }

  // ---------------------------------------------------------------- learning from the internet (the server reads it for them, see citizen_web.py)
  function learned(o, k, by = '') {
    const b = brain(o); if (!k || !k.on || !k.fact) return false;
    const had = b.know.some((x) => x.on === k.on); b.know = [...b.know.filter((x) => x.on !== k.on), { on: k.on.slice(0, 60), fact: k.fact.slice(0, 270), good: k.good !== false, by }].slice(-KEEP);
    if (!by) { b.read++; b.need.wonder = cap(b.need.wonder - .5); } return !had;
  }
  const curious = (b, topics) => { b.ask = [...new Set([...b.ask, ...topics.filter((t) => typeof t === 'string' && !b.know.some((k) => k.on === t)).map((t) => t.slice(0, 60))])].slice(-8); };
  // Who reads next, and about what: the most curious one, following their own questions or going back to what their work is about
  function reader(all) {
    const o = all.filter((p) => !p.asleep && !p.stayWithCreator).map((p) => [p, brain(p).need.wonder * brain(p).weight.wonder + Math.random() * .4]).sort((x, y) => y[1] - x[1])[0]; if (!o) return null;
    const b = brain(o[0]), own = b.ask.length && Math.random() < .35 + b.weight.wonder * .3; // the more curious, the further they wander
    return { o: o[0], topic: own ? b.ask.splice(Math.floor(Math.random() * b.ask.length), 1)[0] : '' };
  }
  const stems = (t) => new Set((t.toLowerCase().match(/[\p{L}\p{N}]{4,}/gu) || []).map((w) => w.replace(/(?:ies|es|s)$/, '')).filter((w) => !/^(?:what|when|where|which|know|about|tell|your|have|does|thi|that|with|from|like|think|learn|read)$/.test(w)));
  function recall(o, q) { // what they have read that has to do with this
    const w = stems(q); return brain(o).know.map((k) => [k, [...stems(k.on)].filter((s) => w.has(s)).length * 3 + [...stems(k.fact)].filter((s) => w.has(s)).length]).filter((x) => x[1] > 1).sort((x, y) => y[1] - x[1]).map((x) => x[0]);
  }
  const note = (k) => `${k.on}: ${k.fact}${k.good ? '' : ' (this was a bad thing: it hurt people)'}${k.by ? ` (heard from ${k.by})` : ''}`;
  function knows(o, q = '') { const b = brain(o), last = b.know.slice(-1); return [...new Set([...last, ...recall(o, q).slice(0, 2).reverse()])].map(note); }

  const favourites = (b) => Object.keys(GIVES).filter((g) => b.been[g] && b.taste[g] > .1).sort((p, q) => b.taste[q] - b.taste[p]), dislikes = (b) => Object.keys(GIVES).filter((g) => b.been[g] && b.taste[g] < -.15).sort((p, q) => b.taste[p] - b.taste[q]);
  const now = (b) => { const s = strongest(b).filter((n) => b.need[n] > .4).slice(0, 2).map((n) => FEELS[n]); return s.length ? s.join(' and ') : 'content'; };
  function inside(o, label) { // for the AI that speaks for them
    const b = brain(o), like = favourites(b)[0], not = dislikes(b)[0];
    return `${b.kind}; now ${now(b)}${like ? `; has come to love ${label(like)}` : ''}${not ? `; not fond of ${label(not)}` : ''}${b.out ? `; chose ${label(b.out.go)}` : ''}${b.aim ? `; own goal today: ${label(b.aim.go)}${b.aim.done ? ' (done)' : ''}` : ''}${b.next2 ? `; plans next: ${label(b.next2)}` : ''}${insight(b, label) ? `; has found out: ${insight(b, label)}` : ''}`;
  }
  function answer(o, q, label) { // what they can say of themselves with no AI at all
    const b = brain(o);
    if (/\b(?:learn(?:ed|t)?|read(?:ing)?|stud(?:y|ied)|explor\w+|internet)\b/.test(q) && /\b(?:you|u)\b/.test(q)) { const k = b.know[b.know.length - 1]; return k ? `The last thing I ${k.by ? `heard about, from ${k.by},` : 'read about'} was ${k.on}. ${k.fact}${k.good ? '' : ' That was a bad thing, because it hurt people.'}` : 'I have not read anything yet, but I am curious and will start soon.'; }
    if (/\b(?:know|tell|what|who|explain)\b/.test(q)) { const k = recall(o, q)[0]; if (k && [...stems(k.on)].some((s) => stems(q).has(s))) return `I have read about that. ${k.fact}`; }
    if (/\b(?:favou?rite|like (?:best|most)|love (?:best|most))\b/.test(q) && /\b(?:place|spot|where|go)\b/.test(q)) { const like = favourites(b)[0]; return like ? `My favourite place is ${label(like)}. I have been there ${b.been[like]} time${b.been[like] > 1 ? 's' : ''} on my own, and it was good to me.` : 'I am still finding out. I have not been out on my own often enough to have a favourite.'; }
    if (/\b(?:goal|aim|plan)s?\b/.test(q) && /\b(?:you|u|ur|your)\b/.test(q) && /\b(?:what|today|have|got)\b/.test(q)) { const a = aim(b); return `My own goal for today is ${label(a.go)}, because I have been ${FEELS[a.why]}. ${a.done ? 'I have already done it.' : 'I have not got there yet.'}${b.next2 ? ` After what I am doing now, ${label(b.next2)} comes next.` : ''}`; }
    if (/\b(?:figured out|found out|worked out|conclusion|learn(?:ed|t)? (?:about yourself|from (?:life|experience|mistakes?))|experience)\b/.test(q)) { const s = insight(b, label); return s ? `From my own days here I have worked out that ${s}.` : `I am still collecting experience. ${b.tries ? `Of my ${b.tries} own decisions, ${b.wins} turned out well.` : 'I have not made enough decisions yet to be sure of anything.'}`; }
    const yes = q.match(/\b(?:are|r) (?:you|u)(?: \w+)? (hungry|tired|sleepy|bored|lonely)\b/);
    if (yes) { const n = { hungry: 'food', tired: 'rest', sleepy: 'rest', bored: 'fun', lonely: 'company' }[yes[1]], v = b.need[n], other = now(b); return v > .55 ? `Yes, I am quite ${yes[1]}.` : v > .35 ? `A little ${yes[1]}, but I am fine.` : `No, I am not ${yes[1]}.${other === 'content' ? ' I am content.' : ` I am ${other}, though.`}`; }
    if (/\b(?:hungry|tired|bored|lonely|how (?:are|r) (?:you|u)|(?:you|u) feel(?:ing)?|your mood)\b/.test(q)) return `I am ${now(b)} right now.${b.thought ? ` My last thought was: ${b.thought}` : ''}`;
    if (/\bwhat (?:are|r|do) (?:you|u) (?:thinking|think|want)(?: (?:now|right now|today|about))?\s*[?.!]*$|\bon your mind\b|\bwhat (?:will|would) (?:you|u) do next\b/.test(q)) return b.thought ? `I was thinking: ${b.thought}` : `Right now I am ${now(b)}. I have not decided yet what to do about it.`;
    return null;
  }
  window.addEventListener('pagehide', () => { if (brains.size) save(); });
  return { learned, curious, reader, recall, knows, think, inside, answer, brain, weigh, save, NEEDS, GIVES, RISE };
})();
