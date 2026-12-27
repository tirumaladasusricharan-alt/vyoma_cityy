// The citizens' own language models: Mini, Max and everyone they build. They live and learn on the city's server (citizen_lm.py);
// this computer only asks how they are doing. Nothing is trained or stored here.
// They are real language models, but tiny: they babble like a toddler, they cannot answer questions.
window.VyomaLM = (() => {
  const info = {}, family = []; let last = null, busy = null;
  try { localStorage.removeItem('vyoma-lm-v1'); } catch (_) { /* an older version kept them here; that space is given back */ }
  const one = ([n, maker, gen, goal]) => ({ name: n, maker: String(maker).replace(/[^\w ]/g, ''), gen: Number(gen), goal: Number(goal) });
  const names = (n) => ({ mini: 'Mini', max: 'Max' }[n] || n);
  async function learn(name) { // one short lesson on the server, for this model or for whoever has practised least
    if (location.protocol === 'file:') return null; if (busy) { await busy; if (!name) return last; }
    busy = (async () => {
      try {
        const res = await fetch('/api/mind', { method: 'POST', headers: { 'Content-Type': 'application/json' }, signal: AbortSignal.timeout(30000), body: JSON.stringify({ mode: 'models', name: name ? names(name) : undefined }) }), d = res.ok ? await res.json() : null;
        if (!d || !d.models) return null;
        for (const [n, m] of Object.entries(d.models)) if (/^[A-Z][a-z]+(?: \d+)?$/.test(n) && Number.isFinite(m.right) && Number.isFinite(m.numbers)) info[n] = { numbers: m.numbers, right: m.right, blind: Number(m.blind) || 0, steps: Number(m.steps) || 0, trained: Math.max(0, Math.min(100, Math.round(Number(m.trained) || 0))), path: (Array.isArray(m.path) ? m.path : []).filter(Number.isFinite).slice(-24), sample: String(m.sample || '').replace(/[^a-z .,'-]/g, '').slice(0, 160) };
        family.splice(0, family.length, ...(Array.isArray(d.family) ? d.family : []).filter((t) => Array.isArray(t) && t.length === 4 && /^[A-Z][a-z]+(?: \d+)?$/.test(t[0])).slice(-400).map(one)); family.next = Array.isArray(d.next) && /^[A-Z][a-z]+(?: \d+)?$/.test(d.next[0]) ? one(d.next) : null;
        return last = d.taught && info[d.taught.name] ? { name: d.taught.name, grew: d.taught.grew === true, ...info[d.taught.name] } : name && info[names(name)] ? { name: names(name), grew: false, ...info[names(name)] } : null;
      } catch (_) { return null; }
    })();
    const d = await busy; busy = null; return d;
  }
  const title = (n) => /^mini$/i.test(n) ? 'Vyoma Mini' : /^max$/i.test(n) ? 'Vyoma Max' : n, per = (v) => `${Math.round(v * 100)}%`, num = (v) => v.toLocaleString('en-US');
  const tell = (n) => { const i = info[names(n)]; return i ? `${title(n)}: ${num(i.numbers)} numbers, ${i.trained}% trained, guesses the next letter right ${per(i.right)} of the time (blind guessing: ${per(i.blind)})` : ''; };
  const inside = () => ['Mini', 'Max'].map(tell).filter(Boolean).join('; ');
  // "Build your own AI model like Qwen", "make a bigger model", "say something in your own words"
  async function request(o, raw) {
    const q = raw.toLowerCase(), me = window.VyomaFamily.isOne(o.personName) ? o.personName : '', sorry = { say: 'I could not reach our training room just now. Please try again in a moment.', show: '' };
    if (me && /\b(?:own words|babble|by yourself|without (?:help|the ai)|your own voice|own (?:network|model|brain) (?:say|write|speak)|say something)\b/.test(q)) { const d = await learn(me); return d && info[me] ? { say: `This is really me, with no help: ${info[me].sample}. I get ${per(info[me].right)} of the letters right so far. I am still training.`, show: `🤖 ${me}, with their own ${num(info[me].numbers)} numbers: “${info[me].sample}”` } : sorry; }
    if (!/\b(?:language models?|llms?|gpt|qwen|open ?ai|vyoma (?:mini|max)|(?:big|bigger|large|larger|your|own|ur) (?:own )?(?:ai )?models?)\b/.test(q) || !/\b(?:build|make|train|create|develop|design|show|write|test|run|use|improve|grow|let)\b/.test(q)) return null;
    if (/^\W*(?:\w+\W+){0,3}?(?:what is|what's|who|how (?:do|does|can|to)|explain|why)\b/.test(q)) return null;
    const n = /\b(?:mini|small|tiny|little)\b/.test(q) ? 'Mini' : 'Max'; await learn(n); const d = info[n]; if (!d) return sorry;
    return { say: `We gave ${title(n)} another lesson on our server. It is our own language model, with ${num(d.numbers)} numbers in it. On sentences it has never seen, it guesses the next letter right ${per(d.right)} of the time, where blind guessing gets ${per(d.blind)}. Big models have billions of numbers, so ours still babbles. But it is really ours, and it keeps learning.`, show: `🤖 ${title(n)} writes by itself: “${d.sample}”` };
  }
  return { learn, work: () => learn(), request, inside, tell, title, info, family };
})();
