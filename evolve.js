// Convergent evolution: unrelated animals that live the same life slowly grow the same shape. Each new species starts from a living
// ancestor, takes over a way of life, and its body changes a little every day. A new one appears every few days, the same for every visitor.
window.VyomaEvolve = (() => {
  const T0 = Date.UTC(2027, 0, 1), today = (Date.now() - T0) / 864e5, clamp = (v, a, b) => Math.max(a, Math.min(b, v)), soft = (a, b, v) => { const t = clamp((v - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); }, hash = (n) => { const s = Math.sin(n * 91.7 + 3.1) * 43758.5453; return s - Math.floor(s); };
  // ancestors: size, what the name ends in, colour of the coat as a factor on the ancestor's own
  const FROM = { Deer: [1.18, .94, .44, 'mriga'], 'Mountain Goat': [.88, .68, .40, 'aja'], Puma: [1.2, .68, .42, 'simha'], Rabbit: [.32, .24, .19, 'shasha'], Gazelle: [.92, .72, .34, 'harina'], Oryx: [1.08, .88, .42, 'shringa'], Bear: [1.48, 1.08, .74, 'riksha'] };
  // ways of life: what the body turns into
  const LIFE = {
    runner: { pre: 'Vega', as: 'the horse', why: 'long legs for the open plain', leg: 1.42, wide: .84, neck: .16, snout: 1.16, land: 'plain', tint: [.27, .135, .060], marks: 'sock' },
    browser: { pre: 'Dirgha', as: 'the giraffe', why: 'a long neck for high leaves', leg: 1.34, wide: .88, neck: 1.05, rise: 1, snout: 1.08, land: 'plain', tint: [.50, .31, .14], marks: 'saddle' },
    woolly: { pre: 'Hima', as: 'the musk ox', why: 'thick wool and a stout body against the cold', leg: .78, wide: 1.42, long: .92, hump: .17, wool: 1, zone: 'mountain', tint: [.085, .050, .030], marks: 'saddle' },
    desert: { pre: 'Maru', as: 'the camel', why: 'a hump of fat and pale fur for dry land', leg: 1.20, neck: .26, hump: .36, snout: 1.10, land: 'plain', tint: [.56, .39, .215] },
    hunter: { pre: 'Dhava', as: 'the wolf', why: 'long legs and jaws to chase for hours', leg: 1.34, wide: .84, snout: 1.55, hunts: 1, tint: [.235, .185, .135], marks: 'saddle' },
    digger: { pre: 'Bhumi', as: 'the badger', why: 'short strong legs and a long nose for digging', leg: .58, wide: 1.26, long: 1.10, snout: 1.50, tint: [.15, .125, .10], marks: 'mask' },
    white: { pre: 'Tushara', as: 'the polar bear', why: 'a white coat and a heavy body for the snow', leg: .98, wide: 1.44, snout: 1.10, hump: .07, wool: 1, zone: 'mountain', tint: [.80, .76, .67] },
  };
  const NOT = { Deer: 'runner', Gazelle: 'runner', Oryx: 'desert', Bear: 'white', 'Mountain Goat': 'white' }, FIRST = [['desert', 'Deer'], ['hunter', 'Puma'], ['browser', 'Gazelle'], ['white', 'Puma'], ['woolly', 'Mountain Goat'], ['runner', 'Oryx'], ['digger', 'Rabbit']];
  const rest = []; for (const l in LIFE) for (const f in FROM) { const meat = /Puma|Bear/.test(f); if (NOT[f] === l || f === 'Rabbit' && l !== 'digger' || l === 'hunter' && !meat || meat && /browser|desert/.test(l) || FIRST.some(([a, b]) => a === l && b === f)) continue; rest.push([l, f]); }
  rest.sort((a, b) => hash(a[0].length * 31 + a[1].length * 7 + a[1].charCodeAt(0) + a[0].charCodeAt(1)) - hash(b[0].length * 31 + b[1].length * 7 + b[1].charCodeAt(0) + b[0].charCodeAt(1)));
  const born = (i) => i < 6 ? -40 - i * 9 : i < 20 ? (i - 5) * 3 : 42 + (i - 19) * 12; // the day it became a species of its own; six had already come about before
  const LIST = [...FIRST, ...rest].map(([life, base], i) => {
    const L = LIFE[life], F = FROM[base], k = .88 + .12 * clamp((today - born(i)) / 30, 0, 1), to = (v, n = 1) => n + ((v ?? n) - n) * k, big = base === 'Rabbit' ? 2.2 : life === 'white' ? 1.25 : 1, h = (n) => .93 + .14 * hash(i * 9 + n);
    return { name: L.pre + F[3], base, life, like: L.as, why: L.why, born: born(i), done: k, land: L.land, zone: L.zone || 'wild', hunts: L.hunts, wool: L.wool, marks: L.marks, bare: base === 'Deer', leg: to(L.leg), wide: to(L.wide), long: to(L.long), neck: to(L.neck, 0), rise: L.rise, snout: to(L.snout), hump: to(L.hump, 0), k, tint: L.tint.map((v, n) => v * h(n)), w: F[0] * big, h: F[1] * big, d: F[2] * big };
  });
  const now = LIST.filter((e) => e.born <= today), of = {}; for (const e of now) of[e.name] = e;
  function shape(e, J, G) { // how the ancestor's body moves, in its own measure
    const ny = J[1][0] - J[0][0], nz = J[1][1] - J[0][1], nl = Math.hypot(ny, nz), ua = Math.hypot(ny * (e.rise ? 1.9 : 1), nz * (e.rise ? .75 : 1)), uy = ny * (e.rise ? 1.9 : 1) / ua, uz = nz * (e.rise ? .75 : 1) / ua, up = G * (e.leg - 1), lift = (y) => y < G ? y * e.leg : y + up, mid = J[0][1] - .22;
    const neck = (y, z) => soft(.1, .95, ((y - J[0][0]) * ny + (z - J[0][1]) * nz) / (nl * nl));
    function move(x, y, z, leg, tail) {
      if (!tail) {
        const t = neck(y, z) * soft(G - .02, G + .20, y); if (!leg && z > J[1][1]) z = J[1][1] + (z - J[1][1]) * e.snout; y += uy * e.neck * t; z += uz * e.neck * t;
        if (e.hump && t < .4 && y > G) { const q = (z - mid) / (e.life === 'desert' ? .17 : .26); y += e.hump * Math.exp(-q * q) * soft(G + .05, J[0][0] + .05, y) * soft(.20, .05, Math.abs(x)); }
        x *= 1 + (e.wide - 1) * (1 - t * .7);
      }
      return [x, lift(y), z * e.long];
    }
    const at = ([y, z], t) => [lift(y + uy * e.neck * t), (z + uz * e.neck * t) * e.long], m = [J[2][0], J[1][1] + (J[2][1] - J[1][1]) * e.snout];
    function paint(x, y, z, leg, own) { // own: the ancestor's colour here. The new coat as a factor on it: darker above, paler below, and markings that fade out like real ones
      const back = soft(G * .9, J[0][0] + .05, y), k = 1.14 - .30 * back; let d = 1; const wave = .03 * Math.sin(x * 31 + z * 17) + .02 * Math.sin(z * 47 - y * 23);
      if (e.marks === 'sock' && leg) d = 1 - .55 * soft(G * .75, G * .35, y + wave); else if (e.marks === 'saddle' && !leg) d = 1 - .42 * soft(.82, 1.0, back + wave * 2) * soft(J[1][1] + .05, J[0][1], z); else if (e.marks === 'mask') d = z > J[1][1] - .02 ? 1 - .5 * soft(.085, .045, Math.abs(Math.abs(x) - .05)) : 1;
      const keep = soft(.012, .035, (own[0] + own[1] + own[2]) / 3) * (leg ? soft(.03, .09, y) : 1) * e.k; return own.map((o, n) => 1 + (clamp(e.tint[n] * k * d / Math.max(o, .02), .04, 7) - 1) * keep); // eyes, nose and hooves stay dark
    }
    return { G: G * e.leg, J: [at(J[0], 0), at(J[1], 1), at(m, 1)], move, paint };
  }
  // In the sea: lines that took the shape of the whale, the dolphin and the ray
  const SEA = [
    { key: 'evo0', name: 'Makaratimi', from: 'shonisaur', line: 'Crocodile', like: 'the dolphin', why: 'legs became flippers for speed', m: 4.2, n: 5, f: { y: [-9, -3], school: 1, big: 1, calf: 1, quick: 1 }, tint: [.72, .86, .52], s: [1.1, 1.1, 1], born: -60 },
    { key: 'evo1', name: 'Mahamina', from: 'whaleshark', line: 'Shark', like: 'the blue whale', why: 'a giant that strains tiny food from the water', m: 18, n: 2, f: { y: [-16, -8], big: 2, calf: 1 }, tint: [.50, .62, .78], s: [1.05, 1.1, 1], born: -75 },
    { key: 'evo2', name: 'Kurmapaksha', from: 'manta', line: 'Sea turtle', like: 'the manta ray', why: 'flippers spread into wings', m: 3.2, n: 3, f: { y: [-11, -4], big: 1 }, tint: [1.5, 1.35, .7], s: [.85, 1.9, 1], born: -50 },
    { key: 'evo3', name: 'Jalasarpini', from: 'moray', line: 'Catfish', like: 'the eel', why: 'a ribbon body for cracks in the rock', m: 2.4, n: 4, f: { y: [-22, -12], quick: 1 }, tint: [.75, .55, .48], s: [1.2, 1.2, 1], born: 9 },
    { key: 'evo4', name: 'Ksharaghoni', from: 'seacow', line: 'Hippopotamus', like: 'the sea cow', why: 'hind legs turned into a fluke for grazing below', m: 4.5, n: 3, f: { y: [-8, -3], big: 1, calf: 1 }, tint: [1.15, .85, .85], s: [1.05, 1, 1], born: 21 },
  ].filter((e) => e.born <= today);
  const D = window.VyomaDeep; if (D) for (const e of SEA) {
    const make = D.SKIN[e.from]; D.SKIN[e.key] = () => { const g = make(), c = g.attributes.color.array; for (let i = 0; i < c.length; i++) c[i] *= e.tint[i % 3]; g.scale(...e.s); return g; };
    D.WHO[e.key] = [e.name, '🧬', e.m, e.n, 'open', e.f]; e.w = e.m * D.METRE;
  }
  const defs = () => now.map((e) => ({ kind: e.name, zone: e.zone, col: 0x8a7a66, w: e.w, h: e.h, d: e.d, evo: e, hasLongEars: false }));
  return { now, sea: SEA, next: LIST.find((e) => e.born > today), of: (k) => of[k] || null, shape, defs, today };
})();
