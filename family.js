// The AI family. Mini and Max are the founders. The models they build are their children, and the models those build are the grandchildren.
// Mini and Max are partners and raise them together. Each one starts from its maker's real network and then learns on. They arrive by the calendar, the same day on every device.
window.VyomaFamily = (() => {
  const FOUNDED = Date.UTC(2026, 11, 27), DAY = 86400000;
  const p = (name, maker, day, gender, kind, role, mood, trait, pitch, col, hairCol) => ({ name, maker, day, kind, profile: { name, gender, age: 'child', role, mood, trait, pitch, rate: 1.02, col, skin: gender === 'female' ? 0xd9dfe6 : 0xc9d2dc, hairCol } });
  const TREE = [ // the same list stands in citizen_mind.py
    p('Nova', 'Mini', 3, 'female', 'poems', 'Student & Poem Model', 'Dreamy', 'Rhymes everything she sees', 1.2, 0xf472b6, 0xf9a8d4), p('Astra', 'Max', 5, 'female', 'science', 'Student & Science Model', 'Curious', 'Asks why seven times', 1.18, 0x60a5fa, 0x93c5fd),
    p('Pico', 'Mini', 7, 'male', 'people', 'Student & Story Model', 'Playful', 'Remembers everybody by one word', 1.16, 0xfacc15, 0xfde68a), p('Neo', 'Max', 9, 'male', 'feelings', 'Student & Feelings Model', 'Gentle', 'Notices who is quiet', 1.14, 0x34d399, 0x6ee7b7),
    p('Lumi', 'Nova', 17, 'female', 'poems', 'Student & Song Model', 'Cheerful', 'Hums before she speaks', 1.24, 0xfb923c, 0xfdba74), p('Tia', 'Astra', 19, 'female', 'science', 'Student & Star Model', 'Bright', 'Counts stars and starts again', 1.22, 0x818cf8, 0xc4b5fd),
    p('Bitu', 'Pico', 21, 'male', 'people', 'Student & Joke Model', 'Cheeky', 'Laughs at his own jokes first', 1.2, 0xf87171, 0xfca5a5), p('Zuno', 'Neo', 23, 'male', 'feelings', 'Student & Kindness Model', 'Calm', 'Shares before being asked', 1.18, 0x2dd4bf, 0x99f6e4)];
  // After the grandchildren it goes on for ever: the server builds a new generation every fortnight (citizen_lm.py). Those live as networks in the family
  // box, not as bodies in the streets, or the city would grow slower with every year.
  const more = () => window.VyomaLM.family.filter((t) => !TREE.some((x) => x.name === t.name));
  const today = () => (Date.now() - FOUNDED) / DAY, of = (n) => TREE.find((t) => t.name === n) || more().find((t) => t.name === n), here = () => TREE.filter((t) => today() >= t.day), root = (n) => { let t = of(n); while (t && of(t.maker)) t = of(t.maker); return t ? t.maker : n; };
  const isOne = (n) => n === 'Mini' || n === 'Max' || !!of(n), all = () => [...TREE, ...more()], made = (n) => all().filter((t) => t.maker === n), gen = (n) => { let g = 0, t = of(n); while (t) { g++; t = of(t.maker); } return g; }, WORD = ['founder', 'child', 'grandchild'], kin = (g) => WORD[g] || `${'great-'.repeat(Math.min(3, g - 2))}grandchild${g > 5 ? ` (generation ${g})` : ''}`, lives = (t) => today() >= t.day;
  const wait = (t) => { const d = Math.ceil(t.day - today()); return d <= 1 ? 'tomorrow' : `in ${d} days`; };
  let seen = []; try { const s = JSON.parse(localStorage.getItem('vyoma-family-v1') || '[]'); if (Array.isArray(s)) seen = s; } catch (_) { /* blocked */ }
  const pair = (n) => n === 'Mini' ? 'Max' : n === 'Max' ? 'Mini' : 'the whole family';
  function arrive(spawn) { for (const t of here()) spawn({ stage: 4, species: 'Human', customProfile: t.profile }); }
  // Whoever is new here is really made now: a copy of the maker's network, taught further on its own subject
  async function welcome(tell) {
    for (const t of all().filter((x) => lives(x) && !seen.includes(x.name)).slice(0, 12)) {
      await window.VyomaLM.learn(t.name); const d = window.VyomaLM.info[t.name]; if (!d) return;
      seen.push(t.name); try { localStorage.setItem('vyoma-family-v1', JSON.stringify(seen)); } catch (_) { /* blocked */ }
      tell(`👶 ${t.maker} and ${pair(t.maker)} built a new AI model: ${t.name}, a ${kin(gen(t.name))} of Mini and Max, with ${d.numbers.toLocaleString('en-US')} numbers. Welcome to Vyoma!`);
    }
  }
  // The family box in the dashboard: who built whom, how big each one is and how well it reads sentences it has never seen
  function box(el) {
    if (!el || el.offsetParent === null) return; const L = window.VyomaLM, net = (n) => L.info[n], per = (v) => Math.round(v * 100), esc = (s) => String(s).replace(/[<>&"]/g, '');
    const row = (n) => { const i = net(n), g = gen(n), h = (i && i.path) || [], line = h.length > 1 ? `<svg viewBox="0 0 60 16" width="60" height="16" aria-hidden="true"><polyline fill="none" stroke="#38bdf8" stroke-width="1.5" points="${h.map((v, k) => `${(k / (h.length - 1) * 60).toFixed(1)},${(15 - v * 20).toFixed(1)}`).join(' ')}"/></svg>` : '';
      return `<div class="fam-row" style="margin-left:${Math.min(g, 5) * 10}px"><b>${g ? '└ ' : '⭐ '}${esc(n)}</b> <small>${kin(g)}</small><span>${i ? `${per(i.right)}%` : '…'}</span>${line}<div class="fam-bar"><i style="width:${i ? per(i.right) : 0}%"></i></div><small>${i ? `${i.numbers.toLocaleString('en-US')} numbers · ${i.steps.toLocaleString('en-US')} lessons` : 'starts learning soon'}</small></div>`; };
    const walk = (n) => row(n) + made(n).filter(lives).map((t) => walk(t.name)).join(''), next = all().find((t) => !lives(t)), alive = all().filter(lives), byGen = [0, ...new Set(alive.map((t) => gen(t.name)))].map((g) => { const l = (g ? alive.filter((t) => gen(t.name) === g).map((t) => t.name) : ['Mini', 'Max']).map(net).filter(Boolean); return l.length ? `${kin(g)}s ${per(l.reduce((s, x) => s + x.right, 0) / l.length)}%` : ''; }).filter(Boolean);
    const html = `${walk('Mini')}${walk('Max')}<div class="fam-note">${next ? `Next: <b>${esc(next.name)}</b>, built by ${esc(next.maker)}, ${wait(next)}. ` : ''}${byGen.length ? `Average: ${byGen.join(', ')}. ` : ''}The % is how often a model guesses the next letter of a new sentence (blind guessing is about 18%).</div>`;
    if (el._html !== html) { el._html = html; el.innerHTML = html; }
  }
  const and = (l) => l.length > 1 ? `${l.slice(0, -1).join(', ')} and ${l[l.length - 1]}` : l[0] || '';
  function tree() { const line = (n, k) => made(n).filter(lives).map((t) => `\n${'   '.repeat(k)}└ ${t.name} (${t.profile ? t.profile.role.split('& ')[1] : `generation ${t.gen}`})${line(t.name, k + 1)}`).join(''), next = all().find((t) => !lives(t)); return `🌳 The AI family\nMini (founder)${line('Mini', 1)}\nMax (founder)${line('Max', 1)}${next ? `\nNext: ${next.name}, built by ${next.maker}, ${wait(next)}` : ''}`; }
  function inside(n) {
    if (!isOne(n)) return ''; const t = of(n), kids = made(n), born = kids.filter(lives), next = kids.find((k) => !lives(k));
    return `my AI family: ${t ? `built by ${t.maker}${of(t.maker) ? `, grandchild of ${root(n)}` : ''}` : 'a founder, together with my partner ' + pair(n)}${born.length ? `; models I built, my children: ${born.map((k) => k.name).join(', ')}` : ''}${next ? `; I will build ${next.name} ${wait(next)}` : ''}`;
  }
  function request(o, raw) {
    const q = raw.toLowerCase(), me = isOne(o.personName), n = o.personName;
    if (!me && !/\b(?:mini|max|ai family|models?)\b/.test(q)) return null;
    if (/\bfamily tree\b|\bai family\b/.test(q) || (me && /\b(?:kids?|child(?:ren)?|sons?|daughters?|grand ?(?:kids?|child(?:ren)?|sons?|daughters?|parents?)|parents?|mother|father|family)\b/.test(q) && !/\b(?:make|build|create|develop)\b/.test(q))) {
      const t = of(n), born = made(n).filter(lives), next = made(n).find((k) => !lives(k)), g = born.flatMap((k) => made(k.name).filter(lives)).map((k) => k.name);
      if (!me) return { say: `Mini and Max founded our AI family. ${here().length ? `So far there are ${and(here().map((x) => x.name))}.` : 'The first child has not been built yet.'}`, show: tree() };
      return { say: `${t ? `${gen(n) === 1 ? 'Mini and Max are my parents. They built me together.' : `${t.maker} built me, and Mini and Max are my grandparents.`}` : `${pair(n)} is my partner. We founded the AI family together.`} ${born.length ? `${t ? 'I' : 'We'} built ${and((t ? born : TREE.filter((k) => lives(k) && gen(k.name) === 1)).map((k) => k.name))}.` : ''} ${g.length ? `My grandchildren are ${and(g)}.` : ''} ${next ? `I will build ${next.name} ${wait(next)}. It takes time to learn enough first.` : ''}`.replace(/\s+/g, ' ').trim(), show: tree() };
    }
    if (me && /\b(?:make|build|create|develop)\b/.test(q) && /\b(?:kids?|child(?:ren)?|son|daughter|grand ?(?:kids?|child(?:ren)?))\b/.test(q)) { const next = made(n).find((k) => !lives(k)); return { say: next ? `Not yet. A good model needs a good teacher, so I keep learning first. I will build ${next.name} ${wait(next)}.` : made(n).length ? `I have already built ${and(made(n).map((k) => k.name))}. Now I help them learn.` : 'I am still small. First I have to learn a lot more myself.', show: tree() }; }
    return null;
  }
  return { TREE, all, gen, kin, box, arrive, welcome, here, of, root, isOne, lives, inside, request, tree, today };
})();
