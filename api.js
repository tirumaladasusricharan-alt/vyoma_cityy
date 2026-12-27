// The city's own API. Citizens build small services out of what they really have (feelings, notes, rules, networks, language models), give them an address
// and let others in with a key. Keys are made here and open only these services, in this browser: they are no keys to any other company.
// A service is a list of ready parts, never code from outside, so it can read a citizen's mind and nothing else.
window.VyomaAPI = (() => {
  const KEY = 'vyoma-api-v1', LIMIT = 30, own = (o, k) => Object.prototype.hasOwnProperty.call(o, k), pick = (a) => a[Math.floor(Math.random() * a.length)], B = window.VyomaBrain, H = window.VyomaHeart, C = window.VyomaCode, L = window.VyomaLM;
  const people = () => organisms.filter((o) => o.stage >= 4), slug = (n) => n.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
  const PARTS = {
    mood: ['how I feel now', (o) => H.strongest(o).slice(0, 3).map(([e, v]) => ({ feeling: e, level: +v.toFixed(2) }))],
    needs: ['what I need now', (o) => Object.fromEntries(Object.entries(B.brain(o).need).map(([n, v]) => [n, +v.toFixed(2)]))],
    notes: ['what I learned online', (o) => B.brain(o).know.filter((k) => k.good).slice(-3).map((k) => k.on)],
    poem: ['a poem of mine', (o) => { const p = H.heart(o).poems; return (p[p.length - 1] || H.poem(o)).replace(/ \| /g, ' / '); }],
    rules: ['the code I wrote for myself', (o) => C.code(o)],
    advice: ['where my network would send me', (o) => C.mind(o).net ? Object.keys(B.GIVES).map((go) => [go, C.expect(o, go)]).sort((a, b) => b[1] - a[1]).slice(0, 3).map(([go, v]) => ({ place: go, good: +v.toFixed(2) })) : 'my network is not trained yet'],
    models: ['how good our language models are', () => ['mini', 'max'].map(L.tell).filter(Boolean)],
    babble: ['words from our language model', () => { const m = L.info.max || L.info.mini; return m ? m.sample : 'no model has been trained yet'; }]
  };
  let services = {}, keys = {}; const calls = new Map();
  try { const s = JSON.parse(localStorage.getItem(KEY) || '{}');
    for (const [at, v] of Object.entries(s.services || {})) if (/^\/[a-z0-9-]{1,40}\/[a-z-]{1,40}$/.test(at) && v && typeof v.by === 'string' && Array.isArray(v.parts) && v.parts.length && v.parts.every((p) => own(PARTS, p))) services[at] = { by: v.by.slice(0, 40), parts: v.parts.slice(0, 2), used: Number(v.used) || 0 };
    for (const [n, k] of Object.entries(s.keys || {})) if (/^vyoma_[a-z0-9]{32}$/.test(k)) keys[n] = k; } catch (_) { /* blocked or damaged */ }
  const save = () => { try { localStorage.setItem(KEY, JSON.stringify({ services, keys })); } catch (_) { /* full or blocked */ } };
  function key(name) { if (!own(keys, name)) { keys[name] = `vyoma_${Array.from(crypto.getRandomValues(new Uint8Array(32)), (v) => (v % 32).toString(32)).join('')}`; save(); } return keys[name]; } // 160 random bits
  // Build one more service: a part nobody else offers so often, now and then two together
  function make(o) {
    const mine = Object.values(services).filter((s) => s.by === o.personName).map((s) => s.parts.join('-')), free = Object.keys(PARTS).filter((p) => !mine.includes(p) && (p !== 'notes' || B.brain(o).know.length) && (p !== 'rules' || C.mind(o).rules.length) && (p !== 'advice' || C.mind(o).net) && (!/models|babble/.test(p) || L.info.max || L.info.mini));
    if (mine.length >= 4 || !free.length) return null;
    const count = (p) => Object.values(services).filter((s) => s.parts.includes(p)).length, first = free.sort((a, b) => count(a) - count(b) + Math.random() - .5)[0], second = mine.length && Math.random() < .4 && pick(free.filter((p) => p !== first)), parts = second ? [first, second] : [first], at = `/${slug(o.personName)}/${parts.join('-')}`;
    if (own(services, at)) return null; services[at] = { by: o.personName, parts, used: 0 };
    const test = call(at, key(o.personName)); if (test.status !== 200) { delete services[at]; return null; } services[at].used = 0; save(); // it is only published when it answers
    return { at, does: parts.map((p) => PARTS[p][0]).join(' and '), test };
  }
  function call(at, k) {
    const who = Object.keys(keys).find((n) => keys[n] === k); if (!who) return { status: 401, error: 'This key does not open the city API' };
    if (!own(services, at)) return { status: 404, error: 'There is no such service' };
    const now = Date.now(), last = (calls.get(who) || []).filter((t) => now - t < 60000); if (last.length >= LIMIT) return { status: 429, error: 'Too many calls, wait a minute' }; last.push(now); calls.set(who, last);
    const s = services[at], o = people().find((p) => p.personName === s.by); if (!o) return { status: 503, error: 'Nobody is there to answer' };
    s.used++; return { status: 200, from: s.by, data: Object.fromEntries(s.parts.map((p) => [p, PARTS[p][1](o)])) };
  }
  const list = (name) => Object.entries(services).filter(([, s]) => !name || s.by === name);
  function use(o) { const [at, s] = pick(list().filter(([, x]) => x.by !== o.personName)) || []; if (!at) return null; const r = call(at, key(o.personName)); if (r.status !== 200) return null; save(); return { at, by: s.by, data: JSON.stringify(r.data) }; }
  const inside = (o) => { const l = list(o.personName); return l.length ? `my own APIs inside the city: ${l.map(([at, s]) => `${at} (called ${s.used} times)`).join(', ')}` : ''; };
  // "make an api", "make an api key", "call your api", "show your apis"
  // The visitor's key is signed by the city's server, so it also works from any program on the internet
  async function worldKey() {
    if (/^vyoma_[0-9a-f]{32}$/.test(keys.visitor || '') && keys['visitor-signed']) return true; if (location.protocol === 'file:') return false;
    try { const r = await fetch('/api/mind', { method: 'POST', headers: { 'Content-Type': 'application/json' }, signal: AbortSignal.timeout(20000), body: '{"mode":"key"}' }), d = r.ok ? await r.json() : {}; if (!/^vyoma_[0-9a-f]{32}$/.test(d.key || '')) return false; keys.visitor = d.key; keys['visitor-signed'] = d.key; save(); return true; } catch (_) { return false; }
  }
  async function request(o, raw) {
    const q = raw.toLowerCase(); if (!/\bapis?\b/.test(q)) return null;
    if (/\b(?:open ?ai|gpt|google|gemini|groq|claude|anthropic|qwen|aws|azure|stripe|hugging ?face|weather|maps?)\b/.test(q)) return /\bkeys?\b/.test(q) ? { say: 'A key for another company can only come from that company, for a person with an account there. I cannot make one and I will not invent one. I can make you a key for our own city API.', show: '' } : null;
    if (/\bkeys?\b/.test(q) && /\b(?:make|build|create|generate|give|need|want|get|show)\b/.test(q)) { const far = await worldKey(), k = key('visitor'); return { say: far ? 'Here is your own city key. It works on the whole internet: any program can use it to meet the citizens and ask them questions. Keep it private, like a password.' : 'Here is your own city key. The server did not answer just now, so this one works only here in the city. Ask me again later for one that works on the internet.', show: `🔑 your city key: ${k}${far ? `\nTry it in PowerShell:\nInvoke-RestMethod ${location.origin}/api/mind -Method Post -ContentType application/json -Body '{"mode":"api","key":"${k}","call":"/ask","who":"Max","text":"hello"}'\nServices: /citizens  /citizens/Max  /ask` : ''}` }; }
    if (/\b(?:call|use|test|try|run|ask)\b/.test(q) && !/\b(?:make|build|create|write|develop|design)\b/.test(q)) { const all = list(o.personName), [at] = all[all.length - 1] || []; if (!at) return { say: 'I have not built an API yet. Ask me to make one.', show: '' }; const r = call(at, key('visitor')); save(); return { say: r.status === 200 ? 'My API answered. You can see the result in the chat.' : `My API said no: ${r.error}.`, show: `🔌 GET ${at} → ${r.status}\n${JSON.stringify(r.data || r.error).slice(0, 420)}` }; }
    if (/\b(?:make|build|create|write|develop|design|add)\b/.test(q)) { const m = make(o); return m ? { say: `Done. I built an API that tells ${m.does}. I called it once to test it, and it answers. Say call your API to try it.`, show: `🔌 ${o.personName} published ${m.at}\n→ ${m.test.status} ${JSON.stringify(m.test.data).slice(0, 300)}` } : { say: 'I already run all the APIs I can look after well.', show: `🔌 ${list(o.personName).map(([at]) => at).join('  ')}` }; }
    if (/\b(?:show|list|what|which)\b/.test(q) && /\b(?:your|ur|city|citizens?|all)\b/.test(q)) return { say: `The citizens run ${list().length} APIs in the city now, and ${list(o.personName).length} of them are mine.`, show: `🔌 ${list().slice(-8).map(([at, s]) => `${at} (${s.used} calls)`).join('  ') || 'none yet'}` };
    return null;
  }
  return { make, call, use, key, list, inside, request };
})();
