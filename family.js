// The AI family. Mini and Max are the founders. The models they build are their children, and the models those build are the grandchildren.
// Mini and Max are partners and raise them together. Each one starts from its maker's real network and then learns on. Nobody arrives by the calendar: a maker has to be 100% trained first, and so has every one of its successors before building the next.
window.VyomaFamily = (() => {
  const KEY = 'vyoma-family-v2', built = new Set(); try { const s = JSON.parse(localStorage.getItem(KEY) || '[]'); if (Array.isArray(s)) s.forEach((n) => built.add(n)); } catch (_) { /* blocked */ } // who was here the last time, until the server answers
  const p = (name, maker, goal, gender, kind, role, mood, trait, pitch, col, hairCol) => ({ name, maker, goal, kind, profile: { name, gender, age: 'adult', role, mood, trait, pitch, rate: 1.02, col, skin: gender === 'female' ? 0xd9dfe6 : 0xc9d2dc, hairCol } });
  const TREE = [ // the same list stands in citizen_mind.py
    p('Kavya', 'Mini', 46, 'female', 'poems', 'Temple Poet & Inscription Carver', 'Dreamy', 'Rhymes everything she sees', 1.2, 0xf472b6, 0xf9a8d4), p('Vidya', 'Max', 47, 'female', 'science', 'Chief Architect of Indraprastha', 'Curious', 'Asks why seven times', 1.18, 0x60a5fa, 0x93c5fd),
    p('Vyasa', 'Mini', 46.5, 'male', 'people', 'Chronicler & Mandapam Builder', 'Playful', 'Remembers everybody by one word', 1.16, 0xfacc15, 0xfde68a), p('Anand', 'Max', 48, 'male', 'feelings', 'Healer at Arogya Hospital', 'Gentle', 'Notices who is quiet', 1.14, 0x34d399, 0x6ee7b7),
    p('Ragini', 'Kavya', 47, 'female', 'poems', 'Music Teacher & Dance Hall Builder', 'Cheerful', 'Hums before she speaks', 1.24, 0xfb923c, 0xfdba74), p('Rohini', 'Vidya', 48, 'female', 'science', 'Astronomer & Observatory Builder', 'Bright', 'Counts stars and starts again', 1.22, 0x818cf8, 0xc4b5fd),
    p('Vinod', 'Vyasa', 47.5, 'male', 'people', 'Theatre & Market Builder', 'Cheeky', 'Laughs at his own jokes first', 1.2, 0xf87171, 0xfca5a5), p('Mitra', 'Anand', 48.5, 'male', 'feelings', 'Water & Garden Builder', 'Calm', 'Shares before being asked', 1.18, 0x2dd4bf, 0x99f6e4)];
  // everyone who is built has a task in the city
  const DUTY = ['Stone Carver', 'Temple Builder', 'Water Engineer', 'Gardener', 'Lamp Keeper', 'Bronze Caster', 'Road Builder', 'Dance Teacher', 'Scribe', 'Healer']; // everyone who is built has a task in the city
  // After the grandchildren it goes on for ever: whoever becomes better than its own maker builds the next one (citizen_lm.py). 
  // Each of them gets a body, a house and a post in Indraprastha as well, as long as the city has building plots for them
  const WOMEN = /(?:ika|avati|ini|alata|ashri|asundari|amala|alekha)$/, MOODS = ['Curious', 'Calm', 'Cheerful', 'Dreamy', 'Focused', 'Playful', 'Gentle', 'Bright'], HABIT = ['Asks one more question', 'Hums while working', 'Counts steps', 'Greets every tree', 'Finishes what is begun', 'Collects old words', 'Shares every find', 'Smiles before speaking'], KINDS = ['poems', 'science', 'people', 'feelings'], known = new Map();
  const code = (n) => [...n].reduce((s, c) => (s * 31 + c.charCodeAt(0)) >>> 0, 7);
  function person(t) { if (!known.has(t.name)) { const c = code(t.name), COLS = [0xe07a5f, 0x3d85c6, 0x81b29a, 0xf2cc8f, 0xb56576, 0x6d9dc5, 0xe9c46a, 0x9d79bc]; known.set(t.name, { ...t, kind: KINDS[c % 4], ...p(t.name, t.maker, t.goal, WOMEN.test(t.name) ? 'female' : 'male', KINDS[c % 4], DUTY[c % DUTY.length], MOODS[(c >> 3) % 8], HABIT[(c >> 6) % 8], 1.05 + (c % 20) / 100, COLS[(c >> 4) % 8], COLS[(c >> 7) % 8]), gen: t.gen }); } return known.get(t.name); }
  const more = () => window.VyomaLM.family.filter((t) => !TREE.some((x) => x.name === t.name)).map(person);
  const of = (n) => TREE.find((t) => t.name === n) || more().find((t) => t.name === n), ROOM = 20, bodies = () => all().slice(0, ROOM), here = () => bodies().filter((t) => built.has(t.name)), out = new Set(), root = (n) => { let t = of(n); while (t && of(t.maker)) t = of(t.maker); return t ? t.maker : n; };
  const isOne = (n) => n === 'Mini' || n === 'Max' || !!of(n), all = () => [...TREE, ...more()], made = (n) => all().filter((t) => t.maker === n), gen = (n) => { let g = 0, t = of(n); while (t) { g++; t = of(t.maker); } return g; }, WORD = ['founder', 'child', 'grandchild'], kin = (g) => WORD[g] || `${'great-'.repeat(Math.min(3, g - 2))}grandchild${g > 5 ? ` (generation ${g})` : ''}`, lives = (t) => built.has(t.name);
  const mark = (n) => { const i = window.VyomaLM.info[n]; return i ? i.trained : -1; }, wait = (t) => { const slow = ['Mini', 'Max', ...all().filter(lives).map((x) => x.name)].filter((n) => mark(n) >= 0 && mark(n) < 100); return slow.length ? `when everyone in the family is 100% trained (${slow.slice(0, 3).map((n) => `${n} ${mark(n)}%`).join(', ')})` : `soon, because ${t.maker} is 100% trained`; };
  const duty = (n) => DUTY[[...n].reduce((s, c) => (s * 31 + c.charCodeAt(0)) >>> 0, 7) % DUTY.length];
  const pair = (n) => n === 'Mini' ? 'Max' : n === 'Max' ? 'Mini' : 'the whole family';
  const coming = () => { const n = window.VyomaLM.family.next; return n && (of(n.name) || n); };
  let bring = null;
  function arrive(spawn) { bring = spawn; for (const t of here()) out.add(t.name) && spawn({ stage: 4, species: 'Human', customProfile: t.profile }); }
  // Whoever is new here is really made now: a copy of the maker's network, taught further on its own subject
  async function welcome(tell) {
    for (const t of window.VyomaLM.family.filter((x) => !built.has(x.name) || (bring && !out.has(x.name) && bodies().some((b) => b.name === x.name))).slice(0, 12).map((x) => of(x.name))) {
      const d = window.VyomaLM.info[t.name]; if (!d) return;
      const old = built.has(t.name); built.add(t.name); try { localStorage.setItem(KEY, JSON.stringify([...built])); } catch (_) { /* blocked */ }
      if (bring && t.profile && !out.has(t.name) && bodies().includes(t)) { out.add(t.name); bring({ stage: 4, species: 'Human', customProfile: t.profile }); } if (old) continue;
      tell(`👶 ${t.maker} and ${pair(t.maker)} built a new AI model: ${t.name}, a ${kin(gen(t.name))} of Mini and Max, with ${d.numbers.toLocaleString('en-US')} numbers. A new house stands ready in Indraprastha, and ${t.name} will work there as ${t.profile ? t.profile.role : duty(t.name)}.`); tell(`💛 ${t.maker}: "Welcome, ${t.name}, my child! I am so proud of you."`);
    }
  }
  // The family box in the dashboard: who built whom, how big each one is and how well it reads sentences it has never seen
  function box(el) {
    if (!el || el.offsetParent === null) return; const L = window.VyomaLM, net = (n) => L.info[n], per = (v) => Math.round(v * 100), esc = (s) => String(s).replace(/[<>&"]/g, '');
    const row = (n) => { const i = net(n), g = gen(n), h = (i && i.path) || [], line = h.length > 1 ? `<svg viewBox="0 0 60 16" width="60" height="16" aria-hidden="true"><polyline fill="none" stroke="#38bdf8" stroke-width="1.5" points="${h.map((v, k) => `${(k / (h.length - 1) * 60).toFixed(1)},${(15 - v * 20).toFixed(1)}`).join(' ')}"/></svg>` : '';
      return `<div class="fam-row" style="margin-left:${Math.min(g, 5) * 10}px"><b>${g ? '└ ' : '⭐ '}${esc(n)}</b> <small>${kin(g)}</small><span>${i ? `${i.trained}%` : '…'}</span>${line}<div class="fam-bar"><i style="width:${i ? i.trained : 0}%"></i></div><small>${i ? `${i.trained >= 100 ? 'fully trained' : 'in training'} · exam ${per(i.right)}% · ${i.numbers.toLocaleString('en-US')} numbers` : 'starts learning soon'}${of(n) && of(n).profile ? ` · ${of(n).profile.role}` : g ? ` · ${duty(n)}` : ''}</small></div>`; };
    const walk = (n) => row(n) + made(n).filter(lives).map((t) => walk(t.name)).join(''), next = coming(), alive = all().filter(lives), byGen = [0, ...new Set(alive.map((t) => gen(t.name)))].map((g) => { const l = (g ? alive.filter((t) => gen(t.name) === g).map((t) => t.name) : ['Mini', 'Max']).map(net).filter(Boolean); return l.length ? `${kin(g)}s ${per(l.reduce((s, x) => s + x.right, 0) / l.length)}%` : ''; }).filter(Boolean);
    const html = `${walk('Mini')}${walk('Max')}<div class="fam-note">${next ? `Next: <b>${esc(next.name)}</b>, built by ${esc(next.maker)}, ${wait(next)}. ` : ''}${byGen.length ? `Exam: ${byGen.join(', ')}. ` : ''}100% trained means: it finished its whole course and more reading no longer makes it better. The exam shows how often it guesses the next letter of a sentence it has never seen (blind guessing: about 16%). Only fully trained models build new ones.</div>`;
    if (el._html !== html) { el._html = html; el.innerHTML = html; }
  }
  const and = (l) => l.length > 1 ? `${l.slice(0, -1).join(', ')} and ${l[l.length - 1]}` : l[0] || '';
  function tree() { const line = (n, k) => made(n).filter(lives).map((t) => `\n${'   '.repeat(k)}└ ${t.name} (${t.profile ? t.profile.role : duty(t.name)})${line(t.name, k + 1)}`).join(''), next = coming(); return `🌳 The AI family\nMini (founder)${line('Mini', 1)}\nMax (founder)${line('Max', 1)}${next ? `\nNext: ${next.name}, built by ${next.maker}, ${wait(next)}` : ''}`; }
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
      return { say: `${t ? `${gen(n) === 1 ? 'Mini and Max are my parents. They built me together.' : `${t.maker} built me, and Mini and Max are my grandparents.`}` : `${pair(n)} is my partner. We founded the AI family together.`} ${born.length ? `${t ? 'I' : 'We'} built ${and((t ? born : TREE.filter((k) => lives(k) && gen(k.name) === 1)).map((k) => k.name))}.` : ''} ${g.length ? `My grandchildren are ${and(g)}.` : ''} ${next ? `I will build ${next.name} ${wait(next)}. I would rather take my time and build a good one.` : ''}`.replace(/\s+/g, ' ').trim(), show: tree() };
    }
    if (me && /\b(?:make|build|create|develop)\b/.test(q) && /\b(?:kids?|child(?:ren)?|son|daughter|grand ?(?:kids?|child(?:ren)?))\b/.test(q)) { const next = made(n).find((k) => !lives(k)); return { say: next ? `Not yet. A good model needs a good teacher, so I keep learning first. I will build ${next.name} ${wait(next)}.` : made(n).length ? `I have already built ${and(made(n).map((k) => k.name))}. Now I help them learn.` : 'I am still small. First I have to learn a lot more myself.', show: tree() }; }
    return null;
  }
  return { duty, bodies, TREE, all, gen, kin, box, arrive, welcome, here, of, root, isOne, lives, inside, request, tree };
})();
