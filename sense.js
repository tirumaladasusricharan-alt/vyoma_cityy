// Awareness: what each citizen notices around them, remembers of it, believes about others, and learns from being wrong. It needs no AI. They only know what they have
// seen themselves, a guess about somebody's feelings can be mistaken, and advice counts for as much as it has been worth before.
window.VyomaSense = (() => {
  const KEY = 'vyoma-sense-v1', B = window.VyomaBrain, H = window.VyomaHeart, SEEN = 14, EPISODES = 12, FAR = 7;
  const LOOK = { rest: 'tired', food: 'hungry', company: 'a bit lonely', fun: 'bored', quiet: 'worn out by the noise', purpose: 'restless' }, SAD = { sadness: 'sad', loneliness: 'lonely', fear: 'worried', anger: 'upset', regret: 'troubled' };
  const HELP = { tired: 'rest', hungry: 'food', 'a bit lonely': 'company', lonely: 'company', bored: 'fun', 'worn out by the noise': 'quiet', sad: 'company', worried: 'quiet', upset: 'quiet', troubled: 'quiet', restless: 'purpose' };
  const cap = (v, a = 0, b = 1) => Math.max(a, Math.min(b, Number.isFinite(v) ? v : a)), own = (o, k) => Object.prototype.hasOwnProperty.call(o, k), pick = (a) => a[Math.floor(Math.random() * a.length)], str = (v, n) => typeof v === 'string' ? v.slice(0, n) : '';
  let kept = {}, turn = 0, rained = null, built = -1, calm = 0, saved = 0; const minds = new Map(), used = new Map();
  try { const s = JSON.parse(localStorage.getItem(KEY) || '{}'); if (s && typeof s === 'object') kept = s; } catch (_) { /* blocked or damaged: they start afresh */ }
  function sense(o) {
    const n = o.personName; if (minds.has(n)) return minds.get(n); const old = own(kept, n) && kept[n] && typeof kept[n] === 'object' ? kept[n] : {}, s = { seen: {}, trust: {}, eps: [], sure: cap(old.sure === undefined ? .6 : Number(old.sure)), wrong: null, hint: null, shy: 0 };
    for (const [k, v] of Object.entries(old.seen && typeof old.seen === 'object' ? old.seen : {}).slice(-SEEN)) if (v && Number(v.t) > 0) s.seen[k.slice(0, 20)] = { t: Number(v.t), at: str(v.at, 50), doing: str(v.doing, 70), feel: str(v.feel, 24) };
    for (const [k, v] of Object.entries(old.trust && typeof old.trust === 'object' ? old.trust : {}).slice(-12)) s.trust[k.slice(0, 20)] = cap(Number(v));
    s.eps = (Array.isArray(old.eps) ? old.eps : []).filter((e) => e && Number(e.t) > 0 && typeof e.what === 'string').slice(-EPISODES).map((e) => ({ t: Number(e.t), what: e.what.slice(0, 130), much: cap(Number(e.much)) }));
    if (old.wrong && typeof old.wrong.what === 'string') s.wrong = { t: Number(old.wrong.t) || 0, what: old.wrong.what.slice(0, 150) }; minds.set(n, s); return s;
  }
  function save() { const s = {}; minds.forEach((m, n) => { s[n] = { seen: m.seen, trust: m.trust, eps: m.eps, sure: +m.sure.toFixed(2), wrong: m.wrong }; }); try { localStorage.setItem(KEY, JSON.stringify(s)); } catch (_) { /* full or blocked */ } }
  // The strongest moments stay; ordinary ones fade within hours, as in a person
  function keep(s, what, much) {
    const now = Date.now(); s.eps = s.eps.filter((e) => e.what !== what); s.eps.push({ t: now, what: what.slice(0, 130), much });
    while (s.eps.length > EPISODES) { let low = 0; const worth = (e) => e.much * Math.pow(.5, (now - e.t) / (3 + e.much * 40) / 3600000); s.eps.forEach((e, i) => { if (worth(e) < worth(s.eps[low])) low = i; }); s.eps.splice(low, 1); }
  }
  const height = (o) => o.worldMesh ? o.worldMesh.position.y : 0, close = (p, q, far) => Math.abs(p.x - q.x) < far && Math.abs(p.z - q.z) < far && Math.hypot(p.x - q.x, p.z - q.z) < far && Math.abs(height(p) - height(q)) < 1.6;
  function where(o, w) {
    const r = (window._rooms || []).find((q) => q.sign && Math.abs(q.x - o.x) < q.w / 2 && Math.abs(q.z - o.z) < q.d / 2); if (r) return `at ${r.sign}`; if (o.x > 380) return 'in Indraprastha'; if (o.x < -250) return 'at the beach';
    for (const go of ['cafe', 'clinic', 'salon', 'temple', 'park', 'plaza', 'construction', 'farm', 'mall', 'casino', 'theatre']) { const p = w.at(go); if (p && Math.hypot(p[0] - o.x, p[1] - o.z) < 5) return `at ${w.label(go)}`; } return 'in the streets';
  }
  const news = (o, what) => { const k = `${o.personName}|${what}`, n = used.get(k) || 0; used.set(k, n + 1); return 1 / (1 + n * .4); }; // the hundredth sparrow is no news any more
  // What somebody seems to feel, read from the outside. The more somebody cares for company, the better they read others; it stays a guess
  function guess(o, p) {
    const b = B.brain(p), low = H.strongest(p).find(([e, l]) => SAD[e] && l > .35), need = B.NEEDS.filter((n) => LOOK[n] && b.need[n] > .72).sort((x, y) => b.need[y] - b.need[x])[0], truth = low ? SAD[low[0]] : need ? LOOK[need] : '';
    if (!truth) return ''; return Math.random() < cap(.35 + B.brain(o).weight.company * .4, 0, .95) ? truth : '';
  }
  const lower = (t) => t ? t[0].toLowerCase() + t.slice(1) : '';

  // Called every few seconds; a third of the citizens look around each time
  function tick(w) {
    const all = w.people, list = window._autoAgentStructures || [], rain = !!w.rain, change = rained !== null && rained !== rain ? (rain ? 'rain' : 'dry') : '', fresh = built >= 0 && list.length > built ? list[list.length - 1] : null; rained = rain; built = list.length;
    let spoke = false; const now = Date.now();
    all.forEach((o, i) => {
      if (o.asleep || !change && !fresh && i % 3 !== turn % 3) return; const s = sense(o), at = where(o, w); let best = null; const put = (much, what, thing) => { if (!best || much > best.much) best = { much, what, thing }; };
      for (const p of all) {
        if (p === o || p.asleep || !close(o, p, FAR)) continue; const had = s.seen[p.personName], feel = guess(o, p), like = w.liking(o.personName, p.personName); delete s.seen[p.personName];
        s.seen[p.personName] = { t: now, at, doing: str(p.currentActivity, 70), feel: feel || (had && now - had.t < 1200000 ? had.feel : '') }; const names = Object.keys(s.seen); if (names.length > SEEN) delete s.seen[names[0]];
        put((.12 + Math.abs(like) * .05 + (feel ? .3 : 0) + (had && now - had.t < 3600000 ? 0 : .2)) * news(o, p.personName + feel), feel ? `${p.personName} looked ${feel} ${at}` : `I met ${p.personName} ${at}`, p);
        if (feel && !spoke && now > calm && like >= 0 && !o.stayWithCreator && !p.stayWithCreator && now - s.shy > 900000) spoke = care(o, s, p, feel, w);
      }
      for (const a of w.animals) if (close(o, { x: a.x, z: a.z, worldMesh: o.worldMesh }, 8)) { put((/lion|tiger|elephant|mammoth|bear|wolf|rhino/i.test(a.kind) ? .7 : .3) * news(o, a.kind), `a ${String(a.kind).toLowerCase()} came close to me ${at}`, a); break; }
      if (fresh && Math.hypot(fresh.x - o.x, fresh.z - o.z) < 45) put(.6, `I watched ${fresh.label} going up${fresh.builder && fresh.builder !== o.personName ? `, built by ${fresh.builder}` : ''}`, fresh);
      const indoors = at.startsWith('at ') && (window._rooms || []).some((q) => q.sign && Math.abs(q.x - o.x) < q.w / 2 && Math.abs(q.z - o.z) < q.d / 2);
      if (change && !indoors) { put(.5, change === 'rain' ? `the rain caught me ${at}` : `the rain stopped while I was out ${at}`, null); if (change === 'rain') shelter(o, s, w); }
      if (best && best.much > .22) { if (best.thing && best.thing.x !== undefined) o.glance = { of: best.thing, until: performance.now() + 5000 }; if (best.much > .3) keep(s, best.what, best.much); }
    });
    turn++; if (now - saved > 60000) { saved = now; save(); }
  }
  // Somebody seems to have a hard time: go up to them, say so, and pass on what helped oneself
  function care(o, s, p, feel, w) {
    const b = B.brain(o), need = HELP[feel], go = Object.keys(B.GIVES).filter((g) => B.GIVES[g][need] && b.been[g] && b.taste[g] > 0 && w.may(p, g)).sort((x, y) => b.taste[y] * B.GIVES[y][need] - b.taste[x] * B.GIVES[x][need])[0], t = sense(p), trust = own(t.trust, o.personName) ? t.trust[o.personName] : .5;
    s.shy = Date.now(); calm = Date.now() + 45000; o.glance = { of: p, until: performance.now() + 7000 }; p.glance = { of: o, until: performance.now() + 7000 };
    w.speak(o, pick([`${p.personName}, you look ${feel}. Is everything all right?`, `Hey ${p.personName}, are you ${feel}? I noticed when I saw you.`, `${p.personName}, I have a feeling you are ${feel}. Am I right?`]) + (go ? ` ${w.label(go)[0].toUpperCase()}${w.label(go).slice(1)} did me good, maybe it helps you too.` : ''));
    const real = B.brain(p).need[need] > .6 || H.strongest(p).some(([e, l]) => SAD[e] === feel && l > .3), takes = go && real && trust > .3;
    if (takes) t.hint = { go, by: o.personName, until: Date.now() + 5400000 };
    setTimeout(() => w.speak(p, !real ? `No no, I am fine, ${o.personName}. But it is kind of you to ask.` : takes ? pick([`You are right, ${o.personName}. I will try that.`, `Is it so easy to see? Thank you, ${o.personName}, I will try it.`]) : `A little, yes. Thank you for asking, ${o.personName}.`), 3500);
    if (!real) { s.sure = cap(s.sure - .04); s.wrong = { t: Date.now(), what: `I thought ${p.personName} was ${feel}, but I had misread it` }; s.seen[p.personName].feel = ''; } else H.stir(p, 'told', `${o.personName} noticed how I felt`);
    B.brain(p).need.company = cap(B.brain(p).need.company - .2); w.feel(p.personName, o.personName, real ? .3 : .1, 'noticed how I was feeling'); keep(t, `${o.personName} asked me how I was`, .55); keep(s, `I asked ${p.personName} if everything was all right`, .5); return true;
  }
  function shelter(o, s, w) { // a plan is only good as long as the world stays as it was
    const t = o.mindTrip; if (!t || o.stayWithCreator || !/Park|Plaza|Construction|tree|animals|lamps|water|Farm/i.test(t.act) || Math.random() > .75) return; const b = B.brain(o), go = ['cafe', 'temple', 'mall', 'theatre'].sort((x, y) => b.taste[y] - b.taste[x])[0];
    o.mindTrip = null; if (b.out) b.out = null; if (w.go(o, go, 'it started to rain')) { w.speak(o, pick(['Oh, it is raining! Change of plan, I am going inside.', `Rain! Then I would rather go to ${w.label(go)}.`])); keep(s, `it started to rain, so I changed my plan and went to ${w.label(go)}`, .5); }
  }
  // For the brain: a friend's advice weighs as much as that friend's advice has been worth
  function advice(o, go) { const s = sense(o); if (!s.hint || s.hint.go !== go) return 0; if (Date.now() > s.hint.until) { s.hint = null; return 0; } return .3 * (own(s.trust, s.hint.by) ? s.trust[s.hint.by] : .5); }
  // How it really was, against how they thought it would be. Returns how much more there is to learn from it
  function outcome(o, go, felt, expected, label, w) {
    const s = sense(o), miss = felt - expected; s.sure = cap(s.sure * .88 + .12 * (1 - Math.min(1, Math.abs(miss))));
    if (s.hint && s.hint.go === go) { const by = s.hint.by; s.trust[by] = cap((own(s.trust, by) ? s.trust[by] : .5) + (felt > 0 ? .15 : -.2)); keep(s, felt > 0 ? `${by} was right about ${label(go)}, it helped` : `${by} recommended ${label(go)}, but it was not for me`, .6); if (w && felt > 0) w.feel(o.personName, by, .3, 'gave me good advice'); s.hint = null; }
    if (Math.abs(miss) > .5) { s.wrong = { t: Date.now(), what: miss > 0 ? `I expected little of ${label(go)}, and it was much better than I thought` : `I was sure ${label(go)} would do me good, and it did not` }; keep(s, s.wrong.what, .7); return .2; } return 0;
  }

  const ago = (t) => { const m = Math.round((Date.now() - t) / 60000); return m < 2 ? 'just now' : m < 60 ? `${m} minutes ago` : m < 1440 ? `about ${Math.round(m / 60)} hour${m < 90 ? '' : 's'} ago` : m < 2880 ? 'yesterday' : `${Math.round(m / 1440)} days ago`; };
  const spoken = (o, q) => organisms.filter((p) => p.personName && p !== o && new RegExp(`\\b${p.personName}\\b`, 'i').test(q)).slice(0, 2), certain = (s) => s.sure > .7 ? 'usually right about what is good for me' : s.sure > .45 ? 'right about half the time' : 'often surprised by how things turn out';
  const beside = (o) => organisms.filter((p) => p !== o && p.personName && !p.asleep && close(o, p, FAR)).sort((a, b) => Math.hypot(a.x - o.x, a.z - o.z) - Math.hypot(b.x - o.x, b.z - o.z)).slice(0, 4), latest = (s, n) => s.eps.slice(-n).reverse(), trusted = (s) => Object.entries(s.trust).sort((a, b) => b[1] - a[1])[0];
  const list = (a) => a.length < 2 ? a.join('') : `${a.slice(0, -1).join(', ')} and ${a[a.length - 1]}`;
  function inside(o, q = '') { // for the AI that speaks for them: what they know at first hand, and how sure they are
    const s = sense(o), near = o.asleep ? [] : beside(o).map((p) => p.personName), out = []; if (near.length) out.push(`sees near them now: ${near.join(', ')}`);
    for (const p of spoken(o, q)) { const m = s.seen[p.personName]; out.push(m ? `last saw ${p.personName} ${ago(m.t)} ${m.at}${m.doing ? `, ${lower(m.doing)}` : ''}${m.feel ? `, and guesses ${p.personName} was ${m.feel}` : ''}` : `has not seen ${p.personName} lately`); }
    const e = latest(s, 2); if (e.length) out.push(`remembers: ${e.map((x) => `${x.what} (${ago(x.t)})`).join('; ')}`); const t = trusted(s); if (t && t[1] > .6) out.push(`trusts the advice of ${t[0]}`); if (s.wrong && Date.now() - s.wrong.t < 864e5) out.push(`was wrong lately: ${s.wrong.what}`); return out.join('. ').slice(0, 520);
  }
  function answer(o, q, label) { // with no AI at all
    const s = sense(o), about = spoken(o, q)[0];
    if (about && /\b(?:where|seen|see|saw|last|met|meet)\b/.test(q)) { const m = s.seen[about.personName]; return m ? `I saw ${about.personName} ${ago(m.t)}, ${m.at}.${m.doing ? ` What I saw: ${lower(m.doing)}.` : ''}` : `I have not seen ${about.personName} lately, so I can't tell you.`; }
    if (about && /\b(?:feel\w*|mood|ok|okay|alright|all right|sad|happy|tired|fine)\b/.test(q)) { const m = s.seen[about.personName]; return !m ? `I have not seen ${about.personName} lately, so I would only be guessing.` : m.feel ? `I think ${about.personName} was ${m.feel} when I saw them ${ago(m.t)}. It is only my guess, though.` : `${about.personName} seemed fine to me ${ago(m.t)}.`; }
    if (/\b(?:who|what)\b.*\b(?:near|around|next to|beside|(?:you|u) see)\b/.test(q)) { const near = beside(o).map((p) => p.personName); return near.length ? `I can see ${list(near)} near me.` : 'Nobody is close to me right now, except you.'; }
    if (/\b(?:wrong|mistakes?|surpris\w+|misjudged?|chang\w+ (?:your|ur) mind)\b/.test(q) && /\b(?:you|u|ur|your)\b/.test(q)) return s.wrong ? `Yes. ${s.wrong.what}. That was ${ago(s.wrong.t)}, and I think differently now.` : 'Not that I know of today. But I can be wrong, and then I say so.';
    if (/\b(?:trust|advice)\b/.test(q) && /\b(?:you|u|ur|your|who|whose)\b/.test(q)) { const t = trusted(s); return t ? t[1] > .5 ? `I trust ${t[0]}. The advice I got there helped me.` : `I am careful with advice. What ${t[0]} told me did not help.` : 'Nobody has given me advice yet that I could test. I trust people once their advice has helped me.'; }
    if (/\b(?:how sure|confident|certain|trust yourself|good decisions?)\b/.test(q)) return `When I decide something, I am ${certain(s)}.`;
    if (/\b(?:notice[d]?|what happened|remember (?:about )?today|happened to (?:you|u)|(?:your|ur) memories|what do (?:you|u) remember)\b/.test(q)) { const e = latest(s, 3); return e.length ? `This stayed with me: ${e.map((x) => `${x.what}, ${ago(x.t)}`).join('; ')}.` : 'It has been a quiet time so far. Nothing has stayed with me yet.'; }
    return null;
  }
  window.addEventListener('pagehide', () => { if (minds.size) save(); });
  return { tick, advice, outcome, inside, answer, sense, guess, save };
})();
