// The citizens' own language models. Vyoma Mini is small; Vyoma Max is the bigger one, and grows when it has learned what it can hold.
// They learn from what the citizens read, write and are. They are real language models, but tiny: they babble like a toddler, they cannot answer questions.
window.VyomaLM = (() => {
  const KEY = 'vyoma-lm-v1', PHONE = window.innerWidth < 769, SIZES = { mini: [8, 32], max: [12, 96] }, TOP = PHONE ? 128 : 256, info = { mini: null, max: null }, saved = {}, waiting = new Map();
  let worker = null, broken = false, id = 0, flat = 0, busy = false;
  const to64 = (a) => { const b = new Uint8Array(a.buffer, a.byteOffset, a.byteLength); let s = ''; for (let i = 0; i < b.length; i += 8192) s += String.fromCharCode(...b.subarray(i, i + 8192)); return btoa(s); };
  const from64 = (s) => new Int16Array(Uint8Array.from(atob(s), (c) => c.charCodeAt(0)).buffer);
  try { const s = JSON.parse(localStorage.getItem(KEY) || '{}'); for (const n of ['mini', 'max']) if (s[n] && s[n].ctx === SIZES[n][0] && s[n].hid >= 16 && s[n].hid <= 256) { saved[n] = { ctx: s[n].ctx, hid: s[n].hid, steps: Number(s[n].steps) || 0, p: s[n].p.map((a) => ({ top: Number(a.top), w: from64(a.w) })) }; info[n] = s[n].info || null; } } catch (_) { /* damaged: they start again */ }
  function save() { try { localStorage.setItem(KEY, JSON.stringify(Object.fromEntries(Object.entries(saved).map(([n, m]) => [n, { ...m, p: m.p.map((a) => ({ top: a.top, w: to64(a.w) })), info: info[n] }])))); } catch (_) { /* full or blocked: they keep it while the page is open */ } }
  function book() { // everything they have to learn from
    const all = organisms.filter((o) => o.stage >= 4), out = []; let size = 0;
    for (const o of all) { const b = window.VyomaBrain.brain(o), h = window.VyomaHeart.heart(o); out.push(`${o.personName} is the ${o.task || 'friend'} of vyoma city and ${o.trait || 'loves the city'}.`, `${o.personName} feels ${Object.keys(h.feel).slice(-3).join(', ')} and is ${b.kind}.`, ...h.poems.map((p) => p.replace(/\|/g, ''))); }
    const read = new Map(); for (const o of all) for (const k of window.VyomaBrain.brain(o).know) read.set(k.on, k.fact); for (const [on, fact] of read) out.push(...`${on}. ${fact}`.split(/(?<=\.) /));
    return [...new Set(out)].filter((t) => (size += t.length) < 90000);
  }
  function train(name, ms, start) {
    if (broken) return Promise.resolve(null);
    if (!worker) { try { worker = new Worker('lm-worker.js?v=1'); worker.onmessage = ({ data }) => { const f = waiting.get(data.id); waiting.delete(data.id); if (f) f(data.error ? null : data); }; worker.onerror = () => { broken = true; waiting.forEach((f) => f(null)); waiting.clear(); }; } catch (_) { broken = true; return Promise.resolve(null); } }
    return new Promise((done) => {
      const n = ++id, had = saved[name], [ctx, hid] = SIZES[name]; let size = had ? had.hid : hid; if (name === 'max' && flat >= 3 && size < TOP) { size = Math.min(TOP, Math.round(size * 1.5)); flat = 0; }
      waiting.set(n, (d) => { if (d) { if (name === 'max') flat = d.was - d.loss < .004 && d.steps > 1500 ? flat + 1 : 0; d.grew = !!had && d.hid > had.hid; saved[name] = d.saved; delete d.saved; info[name] = { numbers: d.numbers, right: d.right, blind: d.blind, steps: d.steps, hid: d.hid, sample: d.sample.slice(0, 160) }; save(); } done(d); });
      worker.postMessage({ id: n, name, ctx, hid: size, ms, lines: book(), start, saved: had });
      setTimeout(() => { const f = waiting.get(n); if (f) { waiting.delete(n); f(null); } }, ms + 25000);
    });
  }
  async function work() { // now and then, a short lesson: mostly the bigger one
    if (busy || broken) return null; busy = true; try { return await train(Math.random() < .3 ? 'mini' : 'max', PHONE ? 900 : 2000); } finally { busy = false; }
  }
  const title = (n) => n === 'mini' ? 'Vyoma Mini' : 'Vyoma Max', per = (v) => `${Math.round(v * 100)}%`, num = (v) => v.toLocaleString('en-US');
  const tell = (n) => info[n] ? `${title(n)}: ${num(info[n].numbers)} numbers, guesses the next letter right ${per(info[n].right)} of the time (blind guessing: ${per(info[n].blind)})` : '';
  const inside = () => ['mini', 'max'].map(tell).filter(Boolean).join('; ');
  // "Build your own AI model like Qwen", "make a bigger model", "let your model write something"
  async function request(o, raw) {
    const q = raw.toLowerCase(), me = { Mini: 'mini', Max: 'max' }[o.personName];
    if (me && /\b(?:own words|babble|by yourself|without (?:help|the ai)|your own voice|own (?:network|model|brain) (?:say|write|speak)|say something)\b/.test(q)) { const d = await train(me, PHONE ? 1200 : 2000, `${me} is`); if (d) return { say: `This is really me, with no help: ${d.sample}. I get ${per(d.right)} of the letters right so far. I am still training.`, show: `🤖 ${o.personName}, with their own ${num(d.numbers)} numbers: “${d.sample}”` }; }
    if (!/\b(?:language models?|llms?|gpt|qwen|open ?ai|vyoma (?:mini|max)|(?:big|bigger|large|larger|your|own|ur) (?:own )?(?:ai )?models?)\b/.test(q) || !/\b(?:build|make|train|create|develop|design|show|write|test|run|use|improve|grow|let)\b/.test(q)) return null;
    if (/^\W*(?:\w+\W+){0,3}?(?:what is|what's|who|how (?:do|does|can|to)|explain|why)\b/.test(q)) return null;
    const n = /\b(?:mini|small|tiny|little)\b/.test(q) ? 'mini' : 'max', d = await train(n, PHONE ? 2500 : 5000, `${o.firstName || 'vyoma'} is`); if (!d) return { say: 'I could not train a model here. It needs the live city open in a normal browser window.', show: '' };
    return { say: `We trained ${title(n)} a little further just now. It is our own language model, with ${num(d.numbers)} numbers in it. On sentences it has never seen, it guesses the next letter right ${per(d.right)} of the time, where blind guessing gets ${per(d.blind)}.${d.grew ? ' We also made it bigger today.' : ''} It is still a baby: big models have billions of numbers, so ours only babbles. But it is really ours.`, show: `🤖 ${title(n)} writes by itself: “${d.sample}”` };
  }
  return { train, work, request, inside, tell, title, book, info, get broken() { return broken; } };
})();
