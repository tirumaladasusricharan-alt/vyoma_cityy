// The citizens as programmers of themselves. Each writes small rules for their own brain, tries them on simulated days of their own life, and keeps
// a rule only when those days really go better. They also train a tiny neural network that learns what does them good.
// A rule is data, not JavaScript: it is read by the few lines below and can only lean on wishes and places. It can never reach the page, the server,
// the internet or a citizen's sense of good and bad.
window.VyomaCode = (() => {
  const KEY = 'vyoma-code-v1', B = window.VyomaBrain, H = window.VyomaHeart, NEEDS = B.NEEDS, PLACES = Object.keys(B.GIVES), IN = 16, HID = 6;
  const TOPICS = ['Algorithm', 'Feedback', 'Simulation', 'Computer programming', 'Software testing', 'Machine learning', 'Neural network', 'Reinforcement learning', 'Debugging', 'Self-organization'];
  const cap = (v, a = 0, b = 1) => Math.max(a, Math.min(b, Number.isFinite(v) ? v : a)), own = (o, k) => Object.prototype.hasOwnProperty.call(o, k), pick = (a) => a[Math.floor(Math.random() * a.length)], two = (v) => Math.round(v * 100) / 100;
  let kept = {}; const minds = new Map();
  try { const s = JSON.parse(localStorage.getItem(KEY) || '{}'); if (s && typeof s === 'object') kept = s; } catch (_) { /* blocked or damaged */ }
  // Everything a rule may say. Whatever does not fit is thrown away, also when it comes back from storage
  function checked(r) {
    if (!r || !Array.isArray(r.when) || !r.when.length || r.when.length > 2 || !Array.isArray(r.then)) return null;
    const when = r.when.map((c) => Array.isArray(c) && NEEDS.includes(c[0]) && (c[1] === '>' || c[1] === '<') && Number.isFinite(c[2]) ? [c[0], c[1], two(cap(c[2], .05, .95))] : null), [kind, what, much] = r.then;
    if (when.includes(null) || !Number.isFinite(much) || !((kind === 'want' && NEEDS.includes(what)) || (kind === 'go' && PLACES.includes(what)))) return null;
    return { when, then: [kind, what, two(cap(much, -.6, .6))] };
  }
  function mind(o) {
    const n = o.personName; if (minds.has(n)) return minds.get(n);
    const old = own(kept, n) && kept[n] && typeof kept[n] === 'object' ? kept[n] : {}, net = Array.isArray(old.net) && old.net.length === (IN + 1) * HID + HID + 1 && old.net.every(Number.isFinite) ? old.net : null;
    const m = { rules: (Array.isArray(old.rules) ? old.rules : []).map(checked).filter(Boolean).slice(0, 10), version: cap(Math.round(old.version), 0, 99999), tries: cap(Math.round(old.tries), 0, 999999), skill: cap(Math.round(old.skill), 0, 10), better: Number.isFinite(old.better) ? old.better : 0, net, err: net && Array.isArray(old.err) && old.err.length === 2 && old.err.every(Number.isFinite) ? old.err : null };
    minds.set(n, m); return m;
  }
  function save() { const out = {}; minds.forEach((m, n) => { if (m.tries || m.skill || m.net) out[n] = { ...m, net: m.net && m.net.map((v) => +v.toFixed(3)) }; }); try { localStorage.setItem(KEY, JSON.stringify(out)); } catch (_) { /* full or blocked */ } }

  // Reading the rules: what they lean towards right now
  function run(rules, need) {
    const want = {}, go = {};
    for (const r of rules) if (r.when.every(([n, op, v]) => op === '>' ? need[n] > v : need[n] < v)) { const [kind, what, much] = r.then, to = kind === 'want' ? want : go; to[what] = cap((to[what] || 0) + much, -.8, .8); }
    return { want, go };
  }
  const lean = (o) => run(mind(o).rules, B.brain(o).need);

  // Two simulated days of this person's life under a set of rules. The lower the result, the better they were looked after
  const STARTS = [[.2, .3, .5, .4, .3, .5, .3, .6], [.6, .5, .2, .6, .5, .2, .6, .3]];
  function days(o, b, rules) {
    let left = 0;
    for (const s of STARTS) {
      const need = {}; NEEDS.forEach((n, i) => { need[n] = s[i]; }); let last = [];
      for (let t = 0; t < 26; t++) {
        const h = 8 + t / 2, a = run(rules, need); let best = '', top = -9;
        for (const go of PLACES) {
          if ((go === 'casino' && o.ageGroup !== 'adult') || (go === 'beach' && (h < 12 || h >= 15)) || (go === 'rooftop' && h < 12)) continue;
          let v = b.taste[go] * .22 + (a.go[go] || 0) - (last.includes(go) ? .2 : 0); for (const [n, much] of Object.entries(B.GIVES[go])) v += need[n] * need[n] * much * b.weight[n] * (1 + (a.want[n] || 0));
          if (v > top) { top = v; best = go; }
        }
        if (t % 2 === 0) { for (const [n, much] of Object.entries(B.GIVES[best])) need[n] = cap(need[n] - much * .8); last = [best, ...last].slice(0, 3); }
        for (const n of NEEDS) { need[n] = cap(need[n] + B.RISE[n] * .5 * b.weight[n]); left += need[n] * need[n] * b.weight[n]; }
        left -= b.taste[best] * .05;
      }
    }
    return left;
  }
  const newRule = (deep) => { const cond = () => [pick(NEEDS), Math.random() < .75 ? '>' : '<', two(.2 + Math.random() * .6)]; return checked({ when: deep && Math.random() < .5 ? [cond(), cond()] : [cond()], then: Math.random() < .55 ? ['go', pick(PLACES), two((Math.random() < .7 ? 1 : -1) * (.05 + Math.random() * .4))] : ['want', pick(NEEDS), two((Math.random() < .7 ? 1 : -1) * (.1 + Math.random() * .5))] }); };
  const line = (r) => `if (${r.when.map(([n, op, v]) => `need.${n} ${op} ${v}`).join(' && ')}) ${r.then[0]}.${r.then[1]} ${r.then[2] < 0 ? '-=' : '+='} ${Math.abs(r.then[2])};`;

  // One sitting at the keyboard: drop what no longer helps, write some candidates, test every one, keep the best only if it beats today's version
  function improve(o) {
    const m = mind(o), b = B.brain(o), room = Math.min(10, 3 + m.skill); let base = days(o, b, m.rules), was = base, dropped = '';
    for (let i = m.rules.length - 1; i >= 0; i--) { const less = m.rules.filter((_, k) => k !== i), v = days(o, b, less); if (v <= base) { dropped = line(m.rules[i]); m.rules = less; base = v; } }
    let best = null, top = base * .995; const n = 14 + m.skill * 4;
    for (let k = 0; k < n; k++) {
      const change = m.rules.length && (m.rules.length >= room || Math.random() < .4), i = Math.floor(Math.random() * m.rules.length); let r = newRule(m.skill > 1), at = -1;
      if (change) { at = i; if (Math.random() < .7) r = checked({ when: m.rules[i].when.map(([a, op, v]) => [a, op, v + (Math.random() - .5) * .3]), then: [m.rules[i].then[0], m.rules[i].then[1], m.rules[i].then[2] + (Math.random() - .5) * .3] }); }
      const next = at < 0 ? [...m.rules, r] : m.rules.map((x, j) => j === at ? r : x), v = days(o, b, next); if (v < top) { top = v; best = { next, r }; }
    }
    m.tries += n; if (best) { m.rules = best.next; base = top; }
    if (best || dropped) { m.version++; const zero = days(o, b, []); m.better = two(100 * (zero - base) / zero); }
    save(); return { kept: best && line(best.r), dropped, gain: two(100 * (was - base) / was), tested: n };
  }

  // A tiny neural network of their own: 16 numbers in (their needs, and what a place gives), 6 neurons, 1 number out (how much good it will do them)
  const ask = (w, x) => { let out = w[w.length - 1]; const mid = []; for (let j = 0; j < HID; j++) { let s = w[(IN + 1) * j + IN]; for (let i = 0; i < IN; i++) s += w[(IN + 1) * j + i] * x[i]; mid[j] = Math.tanh(s); out += mid[j] * w[(IN + 1) * HID + j]; } return [out, mid]; };
  const seen = (need, go) => [...NEEDS.map((n) => need[n] || 0), ...NEEDS.map((n) => B.GIVES[go][n] || 0)];
  function train(o) {
    const b = B.brain(o), m = mind(o), some = (n) => Array.from({ length: n }, () => { const need = {}; NEEDS.forEach((k) => { need[k] = Math.random(); }); const go = pick(PLACES); let y = b.taste[go] * .22; for (const [k, v] of Object.entries(B.GIVES[go])) y += need[k] * need[k] * v * b.weight[k]; return [seen(need, go), y]; });
    const learn = some(700), exam = some(200), w = m.net ? m.net.slice() : Array.from({ length: (IN + 1) * HID + HID + 1 }, () => (Math.random() - .5) * .6), miss = (v) => Math.sqrt(exam.reduce((s, [x, y]) => s + (ask(v, x)[0] - y) ** 2, 0) / exam.length), before = miss(w);
    for (let e = 0; e < 45; e++) { const rate = .06 / (1 + e * .06); for (const [x, y] of learn) { const [out, mid] = ask(w, x), d = cap(out - y, -1, 1) * rate; for (let j = 0; j < HID; j++) { const v = w[(IN + 1) * HID + j], g = d * v * (1 - mid[j] * mid[j]); w[(IN + 1) * HID + j] -= d * mid[j]; for (let i = 0; i < IN; i++) w[(IN + 1) * j + i] -= g * x[i]; w[(IN + 1) * j + IN] -= g; } w[w.length - 1] -= d; } }
    const mean = exam.reduce((s, x) => s + x[1], 0) / exam.length, plain = Math.sqrt(exam.reduce((s, x) => s + (x[1] - mean) ** 2, 0) / exam.length), after = miss(w); // plain: the error of always guessing the average
    if (after < before) { m.net = w; m.err = [plain, after]; save(); }
    return { numbers: w.length, before, after: Math.min(before, after), plain, learned: learn.length, exam: exam.length };
  }
  const expect = (o, go) => { const m = mind(o); return m.net ? cap(ask(m.net, seen(B.brain(o).need, go))[0], -.5, 1.5) : 0; };

  const code = (o) => mind(o).rules.map(line);
  const studied = (o, title) => { if (!TOPICS.includes(title)) return false; const m = mind(o); m.skill = Math.min(10, m.skill + 1); save(); return true; };
  function inside(o) { const m = mind(o); return [`version ${m.version} of my own rules, ${m.rules.length} rules, ${m.tries} ideas tested${m.better > 0 ? `, my simulated days go ${m.better}% better than without them` : ''}`, ...(m.err ? [`my own small neural network: ${(IN + 1) * HID + HID + 1} numbers, wrong by ${m.err[1].toFixed(3)} on average where plain guessing is wrong by ${m.err[0].toFixed(3)}`] : []), ...code(o).slice(-3)]; }
  // Asked to code: they do it there and then. Returns { say, show } or null when it is about something else
  function request(o, raw) {
    const q = raw.toLowerCase(), about = /\b(?:your|ur|yourself|urself|yourselves)\b/.test(q), m = mind(o);
    if (/^\W*(?:\w+\W+){0,3}?(?:what is|what's|how (?:do|does|can|to)|explain|why)\b/.test(q) && !about) return null;
    if (/\b(?:build|make|train|create|develop|design)\b/.test(q) && /\b(?:neural net(?:work)?s?|(?:ai|ml|machine learning) models?|small models?|(?:small |tiny |mini |little |own )ai)\b/.test(q)) { const t = train(o); return { say: `Done. I trained my own small neural network just now. It has ${t.numbers} numbers in it, and it learns what will do me good. I taught it with ${t.learned} examples from my simulated life, then tested it on ${t.exam} it had never seen. Plain guessing is wrong by ${t.plain.toFixed(2)}, my network only by ${t.after.toFixed(2)}.`, show: `🤖 ${o.personName}'s network: 16 inputs → 6 neurons → 1 answer` }; }
    if (about && /\b(?:improve|upgrade|rewrite|update|debug|fix|code|program)\b/.test(q) && /\b(?:yourself|urself|yourselves|(?:your|ur) (?:own )?(?:code|mind|brain|rules|program|architecture))\b/.test(q) && !/\b(?:show|see|read|tell|what)\b/.test(q)) { const r = improve(o); return { say: r.kept ? `I tested ${r.tested} ideas on two simulated days of my life and kept the best one. Those days now go ${r.gain}% better than before. This is version ${m.version} of me.` : `I tested ${r.tested} new ideas, but ${r.dropped ? 'the best change was to remove an old rule' : 'none was better than what I have, so I kept my code as it is'}.`, show: `💻 ${o.personName}'s code, version ${m.version}:\n${code(o).join('\n') || '// no rules yet'}` }; }
    if (about && /\b(?:code|program|rules|architecture)\b/.test(q) && /\b(?:show|see|read|tell|what|explain|write|give)\b/.test(q)) return { say: `My mind has layers. First eight needs, then ${Object.keys(H.heart(o).feel).length} feelings, then what I have read, then ${m.rules.length ? `${m.rules.length} rules I wrote and tested myself` : 'my own rules, which I am about to write'}${m.net ? ', and a small neural network I trained' : ''}. On top is my sense of good and bad, and no code of mine can change that.`, show: `💻 ${o.personName}'s code, version ${m.version}:\n${code(o).join('\n') || '// no rules yet'}` };
    return null;
  }
  // Who sits down to code now: often the technical ones, but everybody in the end
  function coder(all) { return all.filter((p) => !p.asleep && !p.stayWithCreator && p.ageGroup !== 'baby').map((p) => [p, mind(p).tries / (/build|engineer|innovat|system|architect|design|analyst/i.test(p.task || '') ? 2 : 1) + Math.random() * 30]).sort((a, b) => a[1] - b[1]).map((x) => x[0])[0] || null; }
  const study = (all) => { const o = coder(all.filter((p) => mind(p).skill < 10)); return o ? { o, topic: pick(TOPICS) } : null; };
  window.addEventListener('pagehide', () => { if (minds.size) save(); });
  return { mind, lean, run, days, improve, train, expect, code, checked, inside, request, coder, study, studied, save, TOPICS };
})();
