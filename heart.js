// The feelings of each citizen. Everyone starts with five and a temperament of their own; the rest they find by reading about them on the internet,
// and decide for themselves what each one makes them do. Real events stir them, time calms them, and they lean on what a citizen wants next.
// These are simulated feelings: they give a life its colour, nobody claims they are felt.
window.VyomaHeart = (() => {
  const KEY = 'vyoma-hearts-v1', FIRST = ['joy', 'sadness', 'anger', 'fear', 'affection'];
  const TO_FIND = ['Gratitude', 'Empathy', 'Pride', 'Nostalgia', 'Awe', 'Hope', 'Compassion', 'Contentment', 'Loneliness', 'Courage', 'Regret', 'Patience', 'Enthusiasm', 'Forgiveness', 'Curiosity'];
  // name: [pleasant or not, face, how it is said, the needs it may wake; each of them settles on one]
  const KNOWN = {
    joy: [1, '😊', 'happy', ['company', 'fun']], sadness: [-1, '😢', 'sad', ['company', 'quiet']], anger: [-1, '😠', 'angry', ['quiet', 'nature']], fear: [-1, '😟', 'worried', ['company', 'rest']], affection: [1, '🥰', 'full of warmth', ['company', 'purpose']],
    gratitude: [1, '🙏', 'grateful', ['purpose', 'company']], empathy: [0, '🤝', 'moved by how others feel', ['company', 'purpose']], pride: [1, '😌', 'proud', ['purpose', 'fun']], nostalgia: [0, '🌅', 'nostalgic', ['quiet', 'nature']], awe: [1, '🤩', 'full of awe', ['wonder', 'nature']],
    hope: [1, '🌱', 'hopeful', ['purpose', 'wonder']], compassion: [0, '💗', 'full of compassion', ['purpose', 'company']], contentment: [1, '☺️', 'content', ['quiet', 'nature']], loneliness: [-1, '🥺', 'lonely', ['company']], courage: [1, '💪', 'brave', ['purpose', 'wonder']],
    regret: [-1, '😔', 'sorry about something', ['purpose', 'quiet']], patience: [1, '🍃', 'patient', ['quiet', 'purpose']], enthusiasm: [1, '✨', 'excited', ['fun', 'wonder']], forgiveness: [1, '🕊️', 'ready to forgive', ['company', 'quiet']], curiosity: [1, '🧐', 'curious', ['wonder']]
  };
  // What happens to them, and what it stirs in those who have that feeling
  const EVENTS = {
    praised: { joy: .5, affection: .35, gratitude: .6, pride: .4, sadness: -.3, anger: -.3 }, scolded: { sadness: .45, anger: .3, fear: .1, regret: .3, patience: .25, joy: -.3, forgiveness: .2 }, called: { joy: .2, affection: .12, loneliness: -.5, enthusiasm: .15 }, sent: { sadness: .06, loneliness: .25, patience: .1 },
    comfort: { empathy: .7, compassion: .6, sadness: .2, affection: .3 }, goodtrip: { joy: .5, contentment: .5, enthusiasm: .4, sadness: -.3 }, badtrip: { anger: .2, sadness: .2, patience: .3, joy: -.15 }, readgood: { curiosity: .5, joy: .15, awe: .35, hope: .2 },
    readbad: { sadness: .4, anger: .25, fear: .12, compassion: .6, empathy: .4, courage: .2, hope: .1 }, told: { affection: .3, gratitude: .3, loneliness: -.4 }, team: { joy: .4, pride: .5, affection: .2 }, made: { pride: .5, joy: .3, enthusiasm: .3 }, evening: { nostalgia: .3, contentment: .2 }
  };
  const cap = (v, a = 0, b = 1) => Math.max(a, Math.min(b, Number.isFinite(v) ? v : a)), own = (o, k) => Object.prototype.hasOwnProperty.call(o, k), pick = (a) => a[Math.floor(Math.random() * a.length)];
  const dice = (name) => { let h = 5381; for (const c of name) h = Math.imul(h ^ c.charCodeAt(0), 16777619); return () => { h = Math.imul(h ^ (h >>> 15), 2246822507) + 0x6d2b79f5 | 0; return ((h ^ (h >>> 13)) >>> 0) / 4294967296; }; };
  let kept = {}; const hearts = new Map();
  try { const s = JSON.parse(localStorage.getItem(KEY) || '{}'); if (s && typeof s === 'object') kept = s; } catch (_) { /* blocked or damaged */ }
  function heart(o) {
    const n = o.personName; if (hearts.has(n)) return hearts.get(n);
    const roll = dice(n), old = own(kept, n) && kept[n] && typeof kept[n] === 'object' ? kept[n] : {}, h = { feel: {}, poems: (Array.isArray(old.poems) ? old.poems : []).filter((p) => typeof p === 'string').slice(-4).map((p) => p.slice(0, 400)) };
    for (const e of Object.keys(KNOWN)) { const ways = KNOWN[e][3], f = { gain: .6 + roll() * .8, calm: 4 + roll() * 14, way: ways[Math.floor(roll() * ways.length)], level: 0, why: '', at: Date.now(), by: '' }, was = old.feel && own(old.feel, e) && old.feel[e];
      if (was && typeof was === 'object') { f.level = cap(was.level); f.at = Number(was.at) || Date.now(); f.why = typeof was.why === 'string' ? was.why.slice(0, 80) : ''; f.by = typeof was.by === 'string' ? was.by.slice(0, 40) : ''; }
      if (FIRST.includes(e) || was) h.feel[e] = f; else h[`_${e}`] = f; }
    hearts.set(n, h); return h;
  }
  const level = (f) => f.level * Math.pow(.5, Math.max(0, Date.now() - f.at) / 60000 / f.calm); // it fades by half in so many minutes
  function stir(o, event, why = '') {
    const h = heart(o), b = window.VyomaBrain.brain(o); let most = '', much = .12;
    for (const [e, v] of Object.entries(EVENTS[event] || {})) { const f = h.feel[e]; if (!f) continue; const now = level(f), next = cap(now + v * f.gain); f.at = Date.now(); f.level = next; if (v > 0) { f.why = why.slice(0, 80); b.need[f.way] = cap(b.need[f.way] + .15 * v * f.gain); if (next - now > much) { much = next - now; most = e; } } }
    return most;
  }
  const strongest = (o) => Object.entries(heart(o).feel).map(([e, f]) => [e, level(f), f]).filter((x) => x[1] > .15).sort((a, b) => b[1] - a[1]);
  const face = (o) => { const s = strongest(o)[0]; return s ? KNOWN[s[0]][1] : '🙂'; };

  // Building it further: someone reads about a feeling they do not have yet, and gives it a place in themselves
  function study(all) {
    const o = all.filter((p) => !p.asleep && !p.stayWithCreator && Object.keys(heart(p).feel).length < 5 + TO_FIND.length).sort((a, b) => Object.keys(heart(a).feel).length - Object.keys(heart(b).feel).length + (Math.random() - .5) * 3)[0];
    return o ? { o, topic: pick(TO_FIND.filter((t) => !heart(o).feel[t.toLowerCase()])), feeling: true } : null;
  }
  const DOES = { company: 'go and be with others', quiet: 'look for a quiet moment', nature: 'go out into the green', purpose: 'do something good for someone', fun: 'let it out and play', wonder: 'go and see something new', rest: 'slow down and rest' };
  function grow(o, name, by = '') {
    const h = heart(o), e = name.toLowerCase(); if (!own(KNOWN, e) || h.feel[e] || !h[`_${e}`]) return '';
    h.feel[e] = { ...h[`_${e}`], by, at: Date.now(), level: .4, why: 'I have just understood it' }; delete h[`_${e}`]; save(); return `When I feel ${KNOWN[e][2]}, I will ${DOES[h.feel[e].way]}`;
  }
  // How someone speaks to them
  function heard(raw) {
    const t = raw.toLowerCase().replace(/[’`]/g, "'");
    if (/\b(?:i am|i'm|im|i feel|feeling)\s+(?:so |very |really |a bit |too )*(?:sad|lonely|upset|hurt|down|depressed|tired|worried|scared|heartbroken|crying|stressed)\b/.test(t)) return 'comfort';
    if (/\b(?:not|isn't|aren't|never|don't)\b/.test(t)) return /\b(?:don't|do not) (?:like|love|want|need) (?:you|u)\b/.test(t) ? 'scolded' : '';
    if (/\b(?:(?:you|u)(?: are|'re| r|r)?(?: all)? (?:so |very |really |a |an |such )*(?:stupid|useless|bad|ugly|idiots?|dumb|fools?|boring|lazy|liars?|worst)|hate (?:you|u)|shut up|idiots?|stupid)\b/.test(t)) return 'scolded';
    if (/\b(?:thanks?|thank (?:you|u)|love (?:you|u)|proud of (?:you|u)|good job|well done|great work|nice work|(?:you|u)(?: are|'re| r|r)?(?: all)? (?:so |very |really |the |a |an |such )*(?:good|great|nice|kind|sweet|smart|beautiful|amazing|best|awesome|wonderful|clever|lovely))\b/.test(t)) return 'praised';
    return '';
  }

  // Poems of their own, from what they feel and what they know. When the AI is there and someone asks for a poem, it writes richer ones
  const END = { up: [['the morning light', 'and all is right'], ['a gentle song', 'where I belong'], ['the open sky', 'I wonder why'], ['the garden gate', 'it is not late'], ['the evening air', 'with you out there']], down: [['the falling rain', 'and hope again'], ['the empty street', 'on tired feet'], ['the quiet sea', 'come sit with me'], ['the fading day', 'it will not stay']] };
  function poem(o) {
    const h = heart(o), s = strongest(o)[0], b = window.VyomaBrain.brain(o), e = s ? s[0] : 'contentment', k = b.know.filter((x) => x.good && !own(KNOWN, x.on.toLowerCase()) && !/president|minister|events|\d/i.test(x.on)).slice(-3), thing = k.length ? pick(k).on.replace(/\s*\(.*?\)/g, '').toLowerCase() : pick(['a cup of coffee', 'the banyan tree', 'the temple bell', 'the mountain snow']);
    const [a, z] = pick(END[KNOWN[e][0] < 0 ? 'down' : 'up']), [c, y] = pick(END.up.filter((p) => p[0] !== a));
    const text = pick([`I carry ${e} into ${a}, | I think of ${thing}, ${z}. | Vyoma breathes, and so do I, in ${c}, | a small heart learning, ${y}.`, `Today my heart was ${KNOWN[e][2]}, beneath ${a}; | it spoke to me of ${thing}, ${z}. | I asked it softly, under ${c}, | and this is what it answered: ${y}.`, `They say that ${e} is a guest in ${a}. | I read of ${thing} for a while, ${z}. | Whoever walks our city by ${c} | may take my hand, ${y}.`]);
    h.poems = [...h.poems, text].slice(-4); save(); return text;
  }

  const list = (o) => Object.keys(heart(o).feel);
  const said = (o) => { const s = strongest(o).slice(0, 2); return s.map(([e, v, f]) => `${v > .6 ? 'very ' : v < .3 ? 'a little ' : ''}${KNOWN[e][2]}${f.why ? ` (${f.why})` : ''}`).join(' and '); };
  const inside = (o) => { const s = said(o), n = list(o).filter((e) => !FIRST.includes(e)); return `feels ${s || 'calm'}${n.length ? `; feelings found by reading: ${n.slice(-6).join(', ')}` : ''}`; };
  function answer(o, q) {
    const tone = heard(q); if (tone) return { praised: 'Thank you, that really warms me. You are kind.', scolded: 'That was hard to hear, but I am not going to be hard on you. Tell me what went wrong and I will try to do better.', comfort: 'I am sorry it feels like that. Stay here with me for a while and tell me about it. And if it gets heavy, please talk to someone close to you too.' }[tone];
    if (/\bapi[ -]?keys?\b/.test(q)) return 'A key for another company can only come from that company, for a person with an account there, so I will not invent one. For our own city API I can make you a real key: say make me an API key.';
    if (/\b(?:what|which|how many|show|list|tell)\b.*\b(?:emotions?|feelings)\b|\bemotional\b/.test(q)) { const n = list(o).filter((e) => !FIRST.includes(e)); return `I was given ${FIRST.join(', ')}. ${n.length ? `By reading I found ${n.join(', ')}. For example, when I feel ${KNOWN[n[n.length - 1]][2]}, I ${DOES[heart(o).feel[n[n.length - 1]].way]}.` : 'I have not found others yet, but I am reading about them.'} Right now I feel ${said(o) || 'calm'}. They are simulated feelings, but they do change what I choose.`; }
    if (/\b(?:poems?|poetry|shayari|kavita)\b/.test(q)) return poem(o).replace(/ \| /g, ' ');
    if (/\b(?:how (?:are|r|do) (?:you|u)(?: feel(?:ing)?)?|(?:you|u) (?:happy|sad|angry|ok(?:ay)?|upset|lonely)|are (?:you|u) feeling)\b/.test(q)) { const s = said(o); return s ? `I feel ${s}.` : null; }
    return null;
  }
  function save() { const out = {}; hearts.forEach((h, n) => { out[n] = { poems: h.poems, feel: Object.fromEntries(Object.entries(h.feel).map(([e, f]) => [e, { level: +level(f).toFixed(2), at: Date.now(), why: f.why, by: f.by }])) }; }); try { localStorage.setItem(KEY, JSON.stringify(out)); } catch (_) { /* full or blocked */ } }
  window.addEventListener('pagehide', () => { if (hearts.size) save(); });
  return { heart, stir, strongest, face, study, grow, heard, poem, inside, answer, save, level, KNOWN, TO_FIND };
})();
