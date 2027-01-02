// Bodies and heads in folk/ are made in Blender from the Blender Studio Human Base Meshes (CC0).
// The people of Vyoma: anatomy, faces, hair and clothes, all built here from numbers (nothing is downloaded).
// Positions, heights and the way the simulation swings the arms stay as they were; this file only decides how people look.
window.VyomaPeople = function (kit) {
  const { THREE, K, melt, ball, limb, dist, ActorBatch, surfaceMaterial, matActor, natural } = kit;
  const H = .118, EYE = .765, HIP = .42, KNEE = -.195, ELBOW = -.120;
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v)), step = (a, b, v) => { const t = clamp((v - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); }, mix = (a, b, t) => a + (b - a) * t;
  const bell = (x, s) => Math.exp(-(x * x) / (s * s));
  const seeded = (name) => { let s = 7; for (const c of name) s = (s * 31 + c.charCodeAt(0)) >>> 0; return () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296); };

  // --- Who wears what: [clothes, hair, face, pattern, second colour] --------------------------------
  // clothes  men: shirt tee kurta blazer coat work lungi   women: saree kurti top coat skirt apron
  // face     men: clean stubble mous beard                 women: plain bindi
  // pattern  0 plain  1 checks  2 stripes  3 small print
  const LOOK = {
    Nikki: ['apron', 'pony', 'plain', 0], Santosh: ['shirt', 'side', 'stubble', 2, 0x2b3038], Tanishma: ['skirt', 'pony', 'plain', 0], Anell: ['coat', 'short', 'clean', 0, 0x26313f], Vinita: ['top', 'wavy', 'plain', 0, 0x1f2937],
    Gowthami: ['skirt', 'bob', 'plain', 3], Vaishnavi: ['kurti', 'long', 'bindi', 3, 0xe8dcc0], Mitesh: ['tee', 'curly', 'beard', 0, 0x4d4a38], Madhav: ['tee', 'short', 'clean', 2, 0x31415c], Shreyas: ['kurta', 'short', 'mous', 0, 0xe9e2d2],
    Uma: ['apron', 'bun', 'bindi', 0], Nimmu: ['skirt', 'braid', 'plain', 0], Bindu: ['coat', 'bun', 'bindi', 0], Sofie: ['coat', 'wavy', 'plain', 0], Charan: ['blazer', 'quiff', 'stubble', 0, 0x1c222c],
    Aria: ['top', 'bob', 'plain', 2, 0x27364d], Kiran: ['work', 'short', 'stubble', 0, 0x34405a], Leo: ['shirt', 'curly', 'clean', 0, 0x3b3f46], Maya: ['saree', 'bun', 'bindi', 0, 0x4a1030], Dev: ['tee', 'quiff', 'beard', 0, 0x2a3140],
    Tara: ['top', 'long', 'plain', 0, 0xd8d2c4], Zara: ['kurti', 'wavy', 'plain', 3, 0x2d2433], Rohan: ['work', 'side', 'mous', 0, 0x3d4a58], Elena: ['skirt', 'bob', 'plain', 0], Liam: ['shirt', 'side', 'beard', 1, 0x3a3f4c],
    Meher: ['kurti', 'braid', 'bindi', 0, 0xefe6d8], Pavan: ['shirt', 'short', 'mous', 0, 0x24282f], Vamshi: ['tee', 'side', 'stubble', 0, 0x20252e], Yeshu: ['saree', 'long', 'bindi', 0, 0x32105a], Cosmos: ['top', 'long', 'plain', 0, 0x1d2433],
    Jaswanth: ['blazer', 'side', 'clean', 0, 0x20262f], Satish: ['work', 'short', 'mous', 1, 0x4a4335], Swaroop: ['work', 'curly', 'stubble', 1, 0x3a4152], Hajith: ['work', 'quiff', 'beard', 0, 0x39414d], Harika: ['kurti', 'pony', 'bindi', 0, 0xe6dfc8],
    Darshu: ['top', 'bun', 'plain', 3, 0x2b3a55], Sooraj: ['tee', 'curly', 'mous', 0, 0x3c3a35], Varshini: ['blazer', 'long', 'plain', 0, 0x2a2230], Bhavani: ['saree', 'braid', 'bindi', 3, 0x145a3a], Chinni: ['lungi', 'curly', 'mous', 1, 0xe7e0cf],
    Ravi: ['lungi', 'short', 'beard', 0, 0x6d5a35], Satya: ['saree', 'wavy', 'bindi', 0, 0x1f1a1a], Navadheer: ['blazer', 'quiff', 'beard', 0, 0x1b1716], Surya: ['shirt', 'quiff', 'stubble', 3, 0x2e3644], Mohit: ['blazer', 'short', 'clean', 0, 0x16181d],
    Mahesh: ['kurta', 'side', 'mous', 0, 0xe4dccb], Keerthi: ['kurti', 'long', 'bindi', 0, 0xf0e6d4], Manasa: ['saree', 'bun', 'bindi', 0, 0x7a5a10], Punith: ['tee', 'short', 'stubble', 2, 0x1f2530],
    Mini: ['coat', 'bob', 'plain', 0, 0x0e7490], Max: ['coat', 'quiff', 'clean', 0, 0x312e81],
    Kavya: ['skirt', 'long', 'plain', 3], Vidya: ['skirt', 'pony', 'plain', 0], Vyasa: ['tee', 'curly', 'clean', 2, 0x31415c], Anand: ['tee', 'side', 'clean', 0, 0x27364d], Ragini: ['skirt', 'braid', 'plain', 3], Rohini: ['skirt', 'bob', 'plain', 0], Vinod: ['tee', 'quiff', 'clean', 2, 0x7c2d12], Mitra: ['tee', 'short', 'clean', 0, 0x115e59]
  };
  const lookOf = (name, female) => {
    const l = LOOK[name]; if (l) return { wear: l[0], hair: l[1], face: l[2], pattern: l[3], second: l[4] };
    const r = seeded(name || 'x'), pick = (a) => a[Math.floor(r() * a.length)];
    return female ? { wear: pick(['kurti', 'top', 'saree']), hair: pick(['long', 'bun', 'pony', 'wavy']), face: 'plain', pattern: 0, second: 0x2a3140 } : { wear: pick(['shirt', 'tee', 'kurta']), hair: pick(['short', 'side', 'quiff']), face: pick(['clean', 'stubble']), pattern: 0, second: 0x2a3140 };
  };

  // --- Small modelling tools -------------------------------------------------------------------------
  const _g = new THREE.Vector3();
  function shape(pos, ix, out) { // smooth normals, facing the way `out` says
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(ix); g.computeVertexNormals();
    const n = Array.from(g.attributes.normal.array); let s = 0;
    for (let i = 0; i < pos.length; i += 3) { out(pos[i], pos[i + 1], pos[i + 2]); s += n[i] * _g.x + n[i + 1] * _g.y + n[i + 2] * _g.z; }
    if (s < 0) { for (let i = 0; i < n.length; i++) n[i] = -n[i]; for (let i = 0; i < ix.length; i += 3) { const t = ix[i]; ix[i] = ix[i + 1]; ix[i + 1] = t; } }
    g.dispose(); return { pos, nrm: n, ix };
  }
  function grid(nu, nv, f, out) { // f(u, v) -> [x, y, z], u and v from 0 to 1
    const pos = [], ix = [];
    for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) pos.push(...f(i / nu, j / nv));
    for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) { const a = j * (nu + 1) + i, b = a + nu + 1; ix.push(a, b, a + 1, a + 1, b, b + 1); }
    return shape(pos, ix, out || ((x, y, z) => _g.set(x, 0, z)));
  }
  const field = (parts, k, x, y, z) => { let s = 0; for (const p of parts) s += Math.exp(Math.min(50, -dist(p, x, y, z) / k)); return s > 1e-12 ? -k * Math.log(s) : 1; };
  const onSkin = (parts, k, x, y, off, side = 1) => { // where a cloth lies on the body: walk in from outside until it touches
    let z = .13 * side; for (let i = 0; i < 26; i++) { const d = field(parts, k, x, y, z) - off; if (d < .0004) break; z -= side * Math.min(d, .02) * .9; if (z * side < -.02) break; } return z;
  };
  class Maker {
    constructor(far) { this.b = new ActorBatch(); this.slots = []; this.far = far; }
    raw(slot, kind, r, rough = .8) { this.b.raw(r, kind, rough, () => [1, 1, 1, 0, 0, 0]); for (let i = 0; i < r.pos.length / 3; i++) this.slots.push(typeof slot === 'function' ? slot(i) : slot); }
    melt(slot, kind, parts, h, k, rough) { this.raw(slot, kind, melt(parts, this.far ? Math.max(h * 1.7, .0155) : h, k), rough); }
    solid(slot, kind, geo, x, y, z, sx = 1, sy = sx, sz = sx, rx = 0, ry = 0, rz = 0, rough = .5) {
      if (this.far) return;
      const m = new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz)), new THREE.Vector3(sx, sy, sz)), n = this.b.p.length;
      this.b.crisp(geo, m, kind, rough, () => [1, 1, 1, 0, 0, 0]); for (let i = n; i < this.b.p.length; i += 3) this.slots.push(slot);
    }
    done() { if (!this.slots.length) return null; const g = this.b.geometry(); g.deleteAttribute('color'); return { g, slots: this.slots }; }
  }
  const SPH = new THREE.SphereGeometry(1, 12, 9), SMALL = new THREE.SphereGeometry(1, 7, 5), RING = new THREE.TorusGeometry(1, .13, 6, 20);

  // --- Head ----------------------------------------------------------------------------------------
  // Measured in head heights with the eye line at 0: crown +.5, brow +.08, base of the nose -.2, mouth -.30, chin -.5
  const PROFILE = [[.50, .02, .00, -.06], [.48, .135, .13, -.20], [.43, .225, .235, -.315], [.34, .290, .315, -.385], [.22, .322, .362, -.420], [.10, .330, .378, -.425], [0, .322, .362, -.410], [-.10, .310, .362, -.375], [-.20, .290, .362, -.325],
    [-.30, .258, .366, -.265], [-.38, .218, .362, -.235], [-.44, .172, .350, -.222], [-.48, .138, .318, -.218], [-.51, .128, .235, -.216], [-.545, .140, .130, -.216], [-.60, .150, .085, -.220], [-.80, .160, .075, -.232]];
  function profile(y) {
    let i = 0; while (i < PROFILE.length - 2 && PROFILE[i + 1][0] > y) i++;
    const a = PROFILE[Math.max(0, i - 1)], b = PROFILE[i], c = PROFILE[i + 1], d = PROFILE[Math.min(PROFILE.length - 1, i + 2)], t = clamp((y - b[0]) / (c[0] - b[0]), 0, 1), w = c[0] - b[0];
    return [1, 2, 3].map((j) => { const m0 = (c[j] - a[j]) / (c[0] - a[0] || 1) * w, m1 = (d[j] - b[j]) / (d[0] - b[0] || 1) * w, t2 = t * t, t3 = t2 * t; return (2 * t3 - 3 * t2 + 1) * b[j] + (t3 - 2 * t2 + t) * m0 + (3 * t2 - 2 * t3) * c[j] + (t3 - t2) * m1; });
  }
  function faceOf(name, female, age) { // everyone's own face
    const r = seeded(name + '!'), v = (s) => (r() - .5) * 2 * s, kid = age !== 'adult';
    return { female, wide: 1 + v(.045) + (kid ? .05 : 0), jaw: (female ? .93 : 1.04) + v(.05) - (kid ? .04 : 0), nose: (female ? .84 : 1.02) + v(.14) - (kid ? .25 : 0), noseW: (female ? .90 : 1.08) + v(.14), lips: (female ? 1.25 : .92) + v(.18), brow: female || kid ? .35 : 1.1,
      cheek: 1 + v(.35), chin: 1 + v(.4), eyeX: .128 + v(.006), eye: (female ? 1.07 : 1) * (kid ? 1.16 : 1), browY: v(.008), browT: female ? .8 : 1.35, mouthW: .088 + v(.008), smile: .012 + r() * .010 };
  }
  function headPoint(F, a, y, bare) {
    const p = profile(y), s = Math.sin(a), c = Math.cos(a), low = step(-.02, -.34, y) * step(-.62, -.46, y);
    let x = p[0] * F.wide * mix(1, F.jaw, low) * s, z = c > 0 ? p[1] * Math.pow(c, .84) : p[2] * Math.pow(-c, .92);
    if (c > 0 && !bare) {
      const m = Math.abs(x), e = m - F.eyeX, front = step(.05, .55, c), t = clamp((.05 - y) / .22, 0, 1.15);
      let d = -.050 * bell(e, .075) * bell(y - .002, .052) + .018 * F.brow * bell(m - .115, .095) * bell(y - .085, .030) - .010 * bell(x, .03) * bell(y - .035, .03);
      d += (.014 + .088 * F.nose * Math.pow(t, 1.25)) * bell(x, .028 + .012 * t * F.noseW) * step(-.222, -.186, y) * step(.09, .02, y);
      d += .030 * F.nose * bell(x, .036 * F.noseW) * bell(y + .168, .030) + .034 * bell(m - .046 * F.noseW, .021) * bell(y + .186, .019);
      d += .017 * F.cheek * bell(m - .20, .075) * bell(y + .095, .05) - .010 * bell(m - .115 - (y + .22) * -.25, .022) * bell(y + .235, .05);
      d += F.lips * (.021 * bell(x, .060) * bell(y + .281, .015) + .025 * bell(x, .052) * bell(y + .326, .018)) - .016 * bell(x, F.mouthW * .95) * bell(y + .302, .007) + .006 * bell(x, .012) * bell(y + .25, .02) * -1;
      d += .020 * F.chin * bell(x, .062) * bell(y + .435, .042) - .013 * bell(x, .07) * bell(y + .378, .020);
      z += d * front;
      y += F.smile * clamp((x / F.mouthW) ** 2, 0, 1.3) * bell(y + .302, .045) * front;
    }
    return [x, y, z];
  }
  const ROWS = [.5, .495, .48, .455, .42, .38, .33, .28, .23, .19, .155, .125, .10, .08, .06, .04, .02, 0, -.02, -.04, -.06, -.08, -.10, -.12, -.135, -.15, -.163, -.175, -.186, -.196, -.206, -.216, -.227, -.24, -.252, -.263, -.274, -.284, -.293, -.3015, -.3025, -.309, -.317, -.326, -.336, -.348, -.362, -.378, -.396, -.416, -.436, -.456, -.474, -.49, -.505, -.525, -.55, -.60, -.68, -.80];
  const SEAM = ROWS.indexOf(-.3025), STRIP = .07, TALL = 1.36 + STRIP, TW = 256, TH = 448;
  const texV = (y, below) => (.56 - y + (below ? STRIP : 0)) / TALL;
  function headShape(F, far) {
    const rows = far ? [.5, .47, .40, .30, .19, .08, 0, -.09, -.17, -.21, -.28, -.35, -.42, -.48, -.53, -.62, -.80] : ROWS, n = far ? 14 : 64, pos = [], ix = [], uv = [];
    rows.forEach((y, j) => { for (let i = 0; i <= n; i++) { const t = i / n * 2 - 1, p = headPoint(F, Math.PI * (.42 * t + .58 * t * t * t), y); pos.push(p[0] * H, p[1] * H, p[2] * H); uv.push(.5 + p[0] / .8, 1 - texV(y, j >= SEAM)); } });
    for (let j = 0; j < rows.length - 1; j++) for (let i = 0; i < n; i++) { const a = j * (n + 1) + i, b = a + n + 1; ix.push(a, b, a + 1, a + 1, b, b + 1); }
    const r = shape(pos, ix, (x, y, z) => _g.set(x, y > .3 * H ? .02 : 0, z)); r.uv = uv;
    for (let j = 0; j < rows.length; j++) { const a = j * (n + 1) * 3, b = a + n * 3; for (let k = 0; k < 3; k++) { const m = (r.nrm[a + k] + r.nrm[b + k]) / 2; r.nrm[a + k] = r.nrm[b + k] = m; } } // no seam at the back
    return r;
  }
  // Realistic heads: from the Human Base Meshes of Blender Studio (CC0), lined up with the measures used here. Everybody's own face is added on top
  function realHead(h, F) {
    const [d, text] = h, raw = atob(text), b = new Uint8Array(raw.length), N = d.n; for (let i = 0; i < b.length; i++) b[i] = raw.charCodeAt(i); let at = 0;
    const p = new Int16Array(b.buffer, 0, N * 3), ix = new Uint16Array(b.buffer, at = N * 6, d.m), nrm = new Int8Array(b.buffer, at += d.m * 2, N * 3), ao = new Uint8Array(b.buffer, at += N * 3, N), jaw = new Uint8Array(b.buffer, at += N, N), lid = new Uint8Array(b.buffer, at += N, N), inner = new Uint8Array(b.buffer, at += N, N), seam = new Uint8Array(b.buffer, at += N, N);
    return { d, N, p, ix, nrm, ao, jaw, lid, inner, seam };
  }
  function realShape(R, F) {
    const f = F.female, n0 = f ? .84 : 1.02, w0 = f ? .90 : 1.08, j0 = f ? .93 : 1.04, l0 = f ? 1.25 : .92, pos = [], uv = [], nrm = Array.from(R.nrm, (v) => v / 127), pt = [];
    for (let i = 0; i < R.N; i++) {
      let x = R.p[i * 3] / 20000, y = R.p[i * 3 + 1] / 20000, z = R.p[i * 3 + 2] / 20000; const m = Math.abs(x), sx = Math.sign(x), front = step(.10, .30, z), t = clamp((.05 - y) / .22, 0, 1.15), low = step(-.02, -.34, y) * step(-.62, -.46, y), se = z > .05 ? (R.seam[i] - 128) / 2000 * bell(y + .302, .06) : 0; uv.push(.5 + x / .8, R.inner[i] === 1 ? 1 - (texV(-.302, false) + STRIP / TALL * .5) : R.inner[i] ? 1 - texV(Math.min(y - se, -.3035), true) : 1 - texV(Math.max(y - se, -.3005), false));
      const nose = bell(x, .05) * step(-.235, -.19, y) * step(.09, .0, y);
      z += front * (.10 * (F.nose - n0) * Math.pow(t, 1.25) * nose + .016 * (F.cheek - 1) * bell(m - .20, .075) * bell(y + .095, .06) + .020 * (F.chin - 1) * bell(x, .075) * bell(y + .435, .05) + .030 * (F.lips - l0) * bell(x, .07) * (bell(y + .281, .018) + bell(y + .330, .020)));
      x += sx * front * .030 * (F.noseW - w0) * bell(m - .060, .035) * bell(y + .17, .05); y += front * (F.browY * 1.2 * bell(y - .09, .05) + F.smile * .8 * clamp((x / F.mouthW) ** 2, 0, 1.3) * bell(y + .302, .045));
      x *= F.wide * mix(1, F.jaw / j0, low); pt.push(x); pos.push(x * H, y * H, z * H);
    }
    return { pos, nrm, ix: Array.from(R.ix), uv };
  }
  const heads = {};
  function headFor(key) { // fetched once, then shared by everybody
    if (heads[key]) return heads[key]; window.VyomaFolk = window.VyomaFolk || {};
    return heads[key] = new Promise((done) => { const s = document.createElement('script'); s.src = 'folk/' + key + '.js?v=1'; s.onload = () => { try { done(realHead(window.VyomaFolk[key])); } catch (e) { done(null); } delete window.VyomaFolk[key]; s.remove(); }; s.onerror = () => done(null); document.head.appendChild(s); }).then((v) => (heads[key] = { head: v }));
  }
  function blink(r, shut) { // the upper lids turn about the eyes
    if (Math.abs(shut - r.shut) < .02) return; r.shut = shut; const p = r.face.geometry.attributes.position;
    for (const [k, y, z, a] of r.lidPts) { const c = Math.cos(a * shut), s = Math.sin(a * shut); p.setY(k, r.eyeC[0] + y * c - z * s); p.setZ(k, r.eyeC[1] + z * c + y * s); } p.needsUpdate = true;
  }
  // Skin, brows, lips, stubble and the inside of the mouth, painted once per person
  function facePaint(F, look, C, name) {
    const cv = document.createElement('canvas'); const Z = F.real ? 2 : 1, CH = Math.round(TH * 1.36 / TALL); cv.width = TW * Z; cv.height = CH * Z; const c = cv.getContext('2d'), r = seeded(name + '?'); c.scale(Z, Z);
    const X = (x) => (.5 + x / .8) * TW, Y = (y) => texV(y, false) * TH, css = (col, a = 1) => { const k = col.clone().convertLinearToSRGB(); return `rgba(${Math.round(k.r * 255)},${Math.round(k.g * 255)},${Math.round(k.b * 255)},${a})`; };
    const skin = C.skin, dark = skin.clone().multiply(new THREE.Color(.52, .40, .36)), red = skin.clone().lerp(new THREE.Color(.42, .07, .05), .34), hair = C.hair.clone().multiplyScalar(.75);
    const glow = (x, y, rx, ry, col, a, below) => { c.save(); c.translate(X(x), Y(y, below)); c.scale(rx / .8 * TW, ry / TALL * TH); const g = c.createRadialGradient(0, 0, 0, 0, 0, 1); g.addColorStop(0, css(col, a)); g.addColorStop(.5, css(col, a * .55)); g.addColorStop(1, css(col, 0)); c.fillStyle = g; c.fillRect(-1, -1, 2, 2); c.restore(); };
    c.fillStyle = css(skin); c.fillRect(0, 0, TW, TH);
    for (let i = 0; i < 260; i++) glow((r() - .5) * .8, .5 - r() * 1.2, .02 + r() * .05, .02 + r() * .05, r() < .5 ? dark : red, .05, true); // living skin is never one flat colour
    for (const s of [-1, 1]) {
      glow(s * .20, -.11, .13, .10, red, F.female ? .42 : .26); glow(s * F.eyeX, .005, .115, .075, dark, F.real ? .30 : .50); glow(s * F.eyeX, -.060, .07, .022, dark, F.real ? .16 : .22);
      if (!F.real) glow(s * .047 * F.noseW, -.203, .020, .012, dark.clone().multiplyScalar(.35), .95); glow(s * .055, -.05, .035, .12, dark, .20); glow(s * .118, -.235, .022, .055, dark, .22); glow(s * .33, -.05, .06, .2, red, .25);
    }
    glow(0, -.165, .055, .045, red, .30); glow(0, -.222, .07, .014, dark, .45); glow(0, -.375, .075, .018, dark, .30, true); if (!F.real) glow(0, -.56, .30, .07, dark, .55, true);
    const hairs = (n, f, w, a) => { c.lineCap = 'round'; for (let i = 0; i < n; i++) { const h = f(r(), r()); if (!h) continue; c.strokeStyle = css(hair, a * (.6 + r() * .4)); c.lineWidth = w * (.6 + r() * .7); c.beginPath(); c.moveTo(X(h[0]), Y(h[1], h[4])); c.lineTo(X(h[0] + h[2]), Y(h[1] + h[3], h[4])); c.stroke(); } };
    for (const s of [-1, 1]) hairs(110, (u, v) => { const x = .050 + u * .152, arch = .074 + F.browY + .026 * Math.sin(u * 2.2) - .016 * u * u, th = .011 * F.browT * (1 - u * .72); return [s * x, arch + (v - .5) * 2 * th, s * .016, .010 * (1 - u * 1.5)]; }, 1.5, .85);
    const fuzz = { stubble: [1500, .008, 1.0, .30], beard: [3600, .020, 1.6, .85] }[look.face];
    if (fuzz && F.real) { fuzz[0] *= 1.7; fuzz[1] *= .5; fuzz[2] *= .5; }
    if (fuzz) { // follows the jaw, leaves the lips and cheeks free
      const inside = (x, y) => { const m = Math.abs(x); if (F.real && r() < step(.15, .27, m)) return false; const top = m > .19 ? mix(-.24, -.02, step(.19, .30, m)) : m > .10 ? -.24 : -.232; return y < top && y > -.53 && !(m < F.mouthW + .012 && y < -.262 && y > -.352) && !(m > .035 && m < .10 && y > -.45 && y < -.352 && look.face === 'stubble' && r() < .4); };
      for (let i = 0; i < 40; i++) { const x = (r() - .5) * .7, y = -.05 - r() * .5; if (inside(x, y) && inside(x, y - .04) && inside(x * .9, y)) glow(x, y, .06, .05, hair, look.face === 'beard' ? .5 : .16, y < -.302); }
      hairs(fuzz[0], (u, v) => { const x = (u - .5) * .72, y = -.02 - v * .53; return inside(x, y) ? [x, y, x * .03, -fuzz[1], y < -.302] : null; }, fuzz[2], fuzz[3]);
    }
    if (look.face === 'mous' || look.face === 'beard') hairs(420, (u, v) => { const x = (u - .5) * 2 * (F.mouthW + .012), m = Math.abs(x) / F.mouthW; return [x, -.232 - .016 * m * m - v * .026, x * .14, -.014]; }, 1.5, .95);
    // Lips, then the strip that only shows while the mouth is open
    const w = F.mouthW, lip = C.lip, L = F.lips; c.fillStyle = css(lip, F.female ? .95 : .72);
    c.beginPath(); c.moveTo(X(-w), Y(-.300)); c.quadraticCurveTo(X(-.045), Y(-.272 + .004 * L), X(-.016), Y(-.262 + .002 * L)); c.quadraticCurveTo(X(0), Y(-.270), X(.016), Y(-.262 + .002 * L)); c.quadraticCurveTo(X(.045), Y(-.272 + .004 * L), X(w), Y(-.300)); c.lineTo(X(w), Y(-.302)); c.lineTo(X(-w), Y(-.302)); c.fill();
    c.fillStyle = css(lip.clone().multiplyScalar(1.12), F.female ? .95 : .72); c.beginPath(); c.moveTo(X(-w), Y(-.302, true)); c.lineTo(X(w), Y(-.302, true)); c.quadraticCurveTo(X(.05), Y(-.346 - .004 * L, true), X(0), Y(-.347 - .004 * L, true)); c.quadraticCurveTo(X(-.05), Y(-.346 - .004 * L, true), X(-w), Y(-.302, true)); c.fill();
    glow(0, -.324, .04, .010, new THREE.Color(1, .8, .75), .28, true);
    if (look.face === 'bindi') { c.fillStyle = '#7d1020'; c.beginPath(); c.ellipse(X(0), Y(.098), .0135 / .8 * TW, .0135 / TALL * TH, 0, 0, 7); c.fill(); }
    // Fine hair along the hairline, so the hair grows out of the skin
    hairs(700, (u, v) => { const x = (u - .5) * .74, m = Math.abs(x); if (m > .25) return null; return [x, .318 - m * .10 + v * .08 - .020 * r(), x * .10, .040]; }, 1.2, .5);
    const whole = document.createElement('canvas'), q = whole.getContext('2d'), y0 = Math.round(Y(-.302)), y1 = Math.round(texV(-.302, true) * TH); whole.width = TW * Z; whole.height = TH * Z; q.scale(Z, Z);
    q.drawImage(cv, 0, 0, TW, CH); q.drawImage(cv, 0, y0 * Z, TW * Z, (CH - y0) * Z, 0, y1, TW, CH - y0); q.drawImage(cv, 0, (y0 - 1) * Z, TW * Z, Z, 0, y0, TW, y1 - y0);
    q.fillStyle = '#220a0a'; q.fillRect(X(-w), y0, X(w) - X(-w), y1 - y0); if (!F.real) { q.fillStyle = '#e4dccf'; q.fillRect(X(-w * .72), y0 + (y1 - y0) * .12, X(w * .72) - X(-w * .72), (y1 - y0) * .30); q.fillStyle = '#8d3a38'; q.fillRect(X(-w * .55), y0 + (y1 - y0) * .72, X(w * .55) - X(-w * .55), (y1 - y0) * .22); }
    const t = new THREE.CanvasTexture(whole); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t;
  }
  // Eyeballs with iris and pupil, and lids that close over them
  const EYE_R = .060;
  function eyePlace(F) { if (F.real) return { y: F.real.d.eye[1] * H, z: F.real.d.eye[2] * H, r: F.real.d.r * H }; const y = .001, z = headPoint(F, Math.asin(clamp(F.eyeX / (profile(0)[0] * F.wide), -1, 1)), y)[2]; return { y: y * H, z: (z + .034 - EYE_R * F.eye) * H, r: EYE_R * F.eye * H }; }
  function eyeballs(F, m) {
    const e = eyePlace(F), rings = [0, .10, .19, .20, .30, .44, .47, .56, .8, 1.1, 1.5];
    for (const s of [-1, 1]) {
      const r = grid(18, rings.length - 1, (u, v) => { const t = rings[Math.round(v * (rings.length - 1))], a = u * 6.28318; return [s * F.eyeX * H + Math.sin(t) * Math.cos(a) * e.r, e.y + Math.sin(t) * Math.sin(a) * e.r, e.z + Math.cos(t) * e.r]; }, () => _g.set(0, 0, 1));
      m.raw((i) => { const k = Math.floor(i / 19); return k < 3 ? 'pupil' : k < 5 ? 'iris' : k === 5 ? 'limbus' : 'sclera'; }, K.SLICK, r, .08);
      m.solid('spark', K.SLICK, SMALL, s * F.eyeX * H + e.r * .16, e.y + e.r * .24, e.z + e.r * .955, e.r * .075);
    }
  }
  function lid(F, upper, m) { // a slice of sphere hinged at the corners of the eye
    const e = eyePlace(F), from = upper ? (F.female ? .27 : .22) : -.30, to = upper ? 1.75 : -1.5, R = e.r * 1.055;
    for (const s of [-1, 1]) {
      const r = grid(16, 6, (u, v) => { const a = (u - .5) * 3.0, q = mix(from, to, v * v), edge = v === 0 ? 1.03 : 1; return [s * F.eyeX * H + Math.sin(a) * R * edge * 1.06, e.y * (upper ? 0 : 1) + Math.cos(a) * Math.sin(q) * R * edge, Math.cos(a) * Math.cos(q) * R * edge + (upper ? 0 : e.z)]; }, (x, y, z) => _g.set(0, 0, 1));
      m.raw((i) => upper && i < 17 * (F.female ? 2 : 1) ? 'lash' : 'lid', K.FACE, r, .5);
    }
    return m;
  }
  function ears(F, gold, m) {
    if (F.real) { if (gold) for (const s of [-1, 1]) m.solid('gold', K.SLICK, SMALL, s * (F.real.d.lobe[0] * F.wide + .012) * H, (F.real.d.lobe[1] + .03) * H, (F.real.d.lobe[2] + .01) * H, .0019, .0026, .0019); return; }
    const x = .318 * F.wide * H;
    for (const s of [-1, 1]) {
      m.solid('skin', K.FACE, SPH, s * (x + .0012), -.035 * H, -.030 * H, .0032, .0118, .0072, 0, s * .35, s * -.10); m.solid('skin', K.FACE, new THREE.TorusGeometry(1, .22, 7, 18, 4.9), s * (x + .0036), -.022 * H, -.036 * H, .0070, .0096, .0060, 0, s * 1.15, 0);
      m.solid('skin', K.FACE, SMALL, s * (x + .0020), -.128 * H, -.012 * H, .0026, .0036, .0034);
      if (gold) m.solid('gold', K.SLICK, SMALL, s * (x + .0040), -.165 * H, -.008 * H, .0019, .0034, .0019);
    }
  }

  // --- Hair ----------------------------------------------------------------------------------------
  const LIGHT = /Mobi|Android|iPhone|iPad/i.test(navigator.userAgent);
  const HAIR = { // [volume on top, volume at the sides, lift above the forehead, curl, parting (null = none), hairline]
    short: [.045, .016, .020, 0, null, .315], side: [.060, .024, .042, .1, .11, .310], quiff: [.070, .014, .085, .1, null, .320], curly: [.085, .055, .050, 1, null, .305],
    long: [.050, .036, .022, 0, 0, .325], wavy: [.060, .045, .030, .35, .08, .320], pony: [.036, .022, .016, 0, null, .315], bun: [.034, .020, .014, 0, 0, .315], braid: [.038, .024, .016, 0, 0, .315], bob: [.055, .045, .034, 0, .06, .300]
  };
  function strands(r, nu, nv, count, len, lift, wide, seed, where) {
    const rnd = seeded(seed), pos = [], nrm = [], ix = [], S = 5, at = (A, u, v) => { const x = Math.min(u * nu, nu - .001), y = Math.min(v * nv, nv - .001), i = x | 0, j = y | 0, a = x - i, b = y - j, k = (j * (nu + 1) + i) * 3, l = k + (nu + 1) * 3; return [0, 1, 2].map((c) => (A[k + c] * (1 - a) + A[k + 3 + c] * a) * (1 - b) + (A[l + c] * (1 - a) + A[l + 3 + c] * a) * b); };
    for (let q = 0; q < count; q++) {
      const u0 = .01 + rnd() * .98, v0 = where[0] + rnd() * (where[1] - where[0]), L = len * (.6 + .8 * rnd()), up = lift * (.3 + rnd()), w = wide * (.6 + .8 * rnd()), sway = (rnd() - .5) * .05, over = Math.max(0, v0 + L - 1), base = pos.length / 3; if (where[2] && !where[2](u0, Math.min(1, v0 + L * .5))) continue;
      let last = null; for (let s = 0; s <= S; s++) {
        const t = s / S, v = v0 + L * t, u = Math.max(0, Math.min(1, u0 + sway * t)), p = at(r.pos, u, Math.min(1, v)), n = at(r.nrm, u, Math.min(1, v)), nl = Math.hypot(...n) || 1, o = .0004 + up * Math.sin(Math.min(1, t * 1.15) * 2.2), c = p.map((x, i) => x + n[i] / nl * o); if (v > 1) c[1] -= (v - 1) * .10;
        const d = last ? c.map((x, i) => x - last[i]) : at(r.pos, u, Math.min(1, v + .04)).map((x, i) => x - p[i]), cr = [d[1] * n[2] - d[2] * n[1], d[2] * n[0] - d[0] * n[2], d[0] * n[1] - d[1] * n[0]], cl = Math.hypot(...cr) || 1, hw = w * (s === 0 ? .5 : 1 - t * t * .96); last = c;
        for (const e of [-1, 1]) { pos.push(...c.map((x, i) => x + cr[i] / cl * hw * e)); nrm.push(...n.map((x, i) => x / nl + cr[i] / cl * e * .35)); }
        if (s) { const k = base + s * 2; ix.push(k - 2, k, k - 1, k - 1, k, k + 1, k - 2, k - 1, k, k - 1, k + 1, k); }
      }
    }
    return { pos, nrm, ix };
  }
  function hairShape(F, style, m) {
    const h = HAIR[style] || HAIR.short, fem = F.female, far = m.far, nape = fem ? -.42 : -.34;
    const line = (a) => a < .62 ? h[5] - a * .02 : a < 1.12 ? mix(h[5] - .012, fem ? .13 : .16, step(.62, 1.12, a)) : a < 1.42 ? mix(fem ? .13 : .16, F.real ? -.02 : fem ? -.06 : -.075, step(1.12, 1.24, a)) : a < 1.95 ? mix(F.real ? -.02 : fem ? -.06 : -.075, F.real ? .03 : .075, step(F.real ? 1.30 : 1.40, F.real ? 1.38 : 1.46, a)) : mix(.075, nape, step(1.95, 2.25, a));
    const wob = (a, y) => Math.sin(a * 9 + y * 21) * .4 + Math.sin(a * 23 - y * 13) * .3 + Math.sin(a * 5 - y * 37) * .3;
    const cap = grid(far ? 16 : 60, far ? 9 : 26, (u, v) => {
      const a = (u * 2 - 1) * Math.PI, m0 = Math.abs(a), y = mix(.5, -.46, Math.pow(v, .88)), p = headPoint(F, a, y, true), ln = line(m0) + .012 * wob(a * 2.6, 0) * step(1.3, .9, m0), on = step(ln - .012, ln + .075, y), top = step(.02, .38, y), front = step(1.2, .3, m0);
      let t = mix(h[1], h[0], top) + h[2] * front * step(.26, .40, y) * step(.52, .40, y) + (h[3] > .5 ? .030 * wob(a * 1.7, y * 1.6) : .0045 * wob(a * 2.2, y * .4)) + h[3] * .010 * Math.sin(y * 34 + a * 3);
      if (h[4] !== null && y > .2) t -= (t + .002) * bell(p[0] - h[4], .014) * step(.0, .2, p[2]) * .85;
      t = mix(F.real && m0 < 1.5 ? -.11 : -.030, t, on);
      const l = Math.hypot(p[0], (y - .08) * .9, p[2]) || 1; return [(p[0] + p[0] / l * t) * H, (y + (y - .08) * .9 / l * t) * H, (p[2] + p[2] / l * t) * H];
    }, (x, y, z) => _g.set(x, y, z)); m.raw('hair', K.HAIR, cap, .45);
    const curly = h[3] > .5, short = style === 'short' || style === 'side' || style === 'quiff';
    if (!far && !LIGHT) m.raw('hair', K.HAIR, strands(cap, 60, 26, curly ? 1500 : 1100, curly ? .10 : short ? .16 : .30, curly ? .0034 : short ? .0014 : .0010, curly ? .0015 : .0013, style, [.02, .80, (u, v) => { const a = Math.abs(u * 2 - 1) * Math.PI, y = mix(.5, -.46, Math.pow(v, .88)); return y > line(a) + .01; }]), .45);
    const fall = (len, wide, curl) => { const g = grid(far ? 14 : 46, far ? 6 : 26, (u, v) => { // a curtain from behind the ears down the back
      const s = u * 2 - 1, a = Math.PI + s * (F.real ? 1.80 : 1.98), end = len * (1 - .10 * Math.abs(s) ** 3 + .035 * Math.sin(u * 61)), y = mix(.16, -end, v), w = mix(F.real ? .395 : .352, F.real ? wide + .03 : wide, step(0, .7, v)) * F.wide, back = mix(.455, .47 + .02 * Math.sin(v * 5), v), k = curl * .030 * Math.sin(v * 17 + u * 9) + .006 * Math.sin(u * 83);
      return [(Math.sin(a) * -(w + k)) * H, y * H, (Math.cos(a) * (Math.cos(a) < 0 ? back + k : .30) - (Math.abs(s) > .8 ? .02 : 0)) * H];
    }, (x, y, z) => _g.set(x, 0, z)); m.raw('hair', K.HAIR, g, .45); if (!far && !LIGHT) m.raw('hair', K.HAIR, strands(g, 46, 26, 900, .42, .0034 + curl * .003, .0011, style + 'f', [.0, .86]), .45); };
    if (style === 'long') fall(1.42, .40, .15); if (style === 'wavy') fall(1.20, .44, 1); if (style === 'bob') fall(.50, .40, .2);
    const along = (pts, r0, r1) => { const c = new THREE.CatmullRomCurve3(pts.map((p) => new THREE.Vector3(p[0] * H, p[1] * H, p[2] * H))), out = [], n = far ? 4 : 9; for (let i = 0; i < n; i++) { const a = c.getPoint(i / n), b = c.getPoint((i + 1) / n); out.push(limb('', a.toArray(), b.toArray(), mix(r0, r1, i / n) * H, mix(r0, r1, (i + 1) / n) * H)); } return [out, c]; };
    if (style === 'pony') m.melt('hair', K.HAIR, [ball('', 0, .20 * H, -.46 * H, .06 * H, .06 * H, .07 * H), ...along([[0, .20, -.47], [0, .10, -.62], [0, -.30, -.64], [0, -.75, -.63], [0, -1.10, -.68]], .085, .055)[0]], .0056, .003);
    if (style === 'bun') { m.melt('hair', K.HAIR, [ball('', 0, .08 * H, -.49 * H, .155 * H, .150 * H, .11 * H), ball('', 0, .08 * H, -.55 * H, .09 * H, .09 * H, .08 * H)], .0065, .003); for (let i = 0; i < 15 && !far; i++) { const a = i / 15 * 6.283; m.solid('flower', K.CLOTH, SMALL, Math.cos(a) * .165 * H, (.08 + Math.sin(a) * .16) * H, -.455 * H, .0032); } }
    if (style === 'braid') { const [, c] = along([[0, -.05, -.45], [0, -.50, -.50], [0, -1.0, -.64], [0, -1.30, -.70], [0, -1.75, -.69]], .08, .04), parts = [], n = far ? 9 : 19; for (let i = 0; i < n; i++) { const p = c.getPoint(i / (n - 1)), r = mix(.082, .056, i / (n - 1)) * H, s = i % 2 ? 1 : -1; parts.push(ball('', p.x + s * r * .32, p.y, p.z, r, r * 1.05, r * .8)); } m.melt('hair', K.HAIR, parts, .0046, .0014); const e = c.getPoint(1); m.solid('red', K.CLOTH, SMALL, e.x, e.y + .002, e.z, .0052); }
  }

  // --- Bodies and clothes -----------------------------------------------------------------------------
  const TORSO = {
    m: [ball('', 0, .590, -.002, .080, .078, .048), ball('', -.033, .606, .018, .038, .032, .030), ball('', .033, .606, .018, .038, .032, .030), ball('', 0, .520, .002, .071, .076, .045), limb('', [-.066, .635, -.005], [.066, .635, -.005], .024, .024), ball('', -.086, .624, -.004, .023, .025, .024), ball('', .086, .624, -.004, .023, .025, .024),
      limb('', [-.056, .642, -.011], [0, .668, -.013], .015, .022), limb('', [.056, .642, -.011], [0, .668, -.013], .015, .022), ball('', 0, .464, 0, .075, .030, .048)],
    f: [ball('', 0, .588, -.002, .066, .074, .041), ball('', -.028, .596, .022, .026, .026, .024), ball('', .028, .596, .022, .026, .026, .024), ball('', 0, .520, 0, .055, .068, .037), limb('', [-.062, .633, -.005], [.062, .633, -.005], .020, .020), ball('', -.075, .628, -.004, .020, .021, .020), ball('', .075, .628, -.004, .020, .021, .020),
      limb('', [-.046, .640, -.011], [0, .664, -.013], .012, .019), limb('', [.046, .640, -.011], [0, .664, -.013], .012, .019), ball('', 0, .462, 0, .070, .036, .046)]
  };
  const KT = .010, LONG = { shirt: 1, kurta: 1, blazer: 1, coat: 1, kurti: 1 }, BOTTOM = { kurta: 'loose', kurti: 'slim', saree: 'drape', skirt: 'bare', apron: 'bare', lungi: 'bare' };
  function torso(sex, wear, far) {
    const m = new Maker(far), P = TORSO[sex], F = sex === 'f', main = wear === 'saree' ? 'second' : wear === 'coat' ? 'coat' : 'shirt';
    m.melt(main, K.CLOTH, P, .0105, KT, .88);
    const patch = (slot, y0, y1, l, r, off, side = 1, nu = 6, nv = 14, kind = K.CLOTH) => m.raw(slot, kind, grid(far ? 2 : nu, far ? 4 : nv, (u, v) => { const y = mix(y0, y1, v), x = mix(l(y), r(y), u); return [x, y, onSkin(P, KT, x, y, far ? off * 1.6 + .0012 : off, side)]; }, () => _g.set(0, 0, side)), .85);
    const button = (y, slot = 'button', x = 0) => { if (!far) m.solid(slot, K.SLICK, SMALL, x, y, onSkin(P, KT, x, y, .0022), .0020, .0022, .0011); };
    const neck = (y0, w, deep, slot = 'skin', off = .0014) => patch(slot, y0, .676, (y) => -w * Math.pow(clamp((y - y0) / deep, 0, 1), .5), (y) => w * Math.pow(clamp((y - y0) / deep, 0, 1), .5), off, 1, 8, 12, slot === 'skin' ? K.FACE : K.CLOTH);
    const collar = (slot, points, tall = .016) => m.raw(slot, K.CLOTH, grid(far ? 10 : 34, 3, (u, v) => { const g = points ? .30 : .16, a = mix(g, 6.2832 - g, u), end = points ? bell(Math.min(a, 6.2832 - a) - g, .34) : 0, r = mix(.0232, points ? .0315 : .0268, v); return [Math.sin(a) * r * 1.06, mix(.678 + tall * .5, .678 - tall * .75, v) - end * v * .014 + .004 * -Math.cos(a), Math.cos(a) * r - .010 + end * v * .006]; }), .85);
    const hem = (slot, y1, flare, gap) => m.raw(slot, K.CLOTH, grid(far ? 14 : 40, far ? 2 : 6, (u, v) => { const a = mix(gap, 6.2832 - gap, u), w = (F ? .0725 : .0795) + flare * v, d = (F ? .050 : .0535) + flare * .8 * v + .0012 * Math.sin(a * 9) * v; return [Math.sin(a) * w, mix(.472, y1, v), Math.cos(a) * d]; }), .88);
    if (wear === 'shirt' || wear === 'work' || wear === 'lungi') {
      collar('shirt', true); neck(.642, .012, .03); patch('shade', .462, .656, () => -.0052, () => .0052, .0016, 1, 2, 18); for (let y = .485; y < .652; y += .028) button(y);
      if (wear === 'work') { for (const s of [-1, 1]) for (const d of [1, -1]) patch('vis', .470, .672, () => s * .046 - .011, () => s * .046 + .011, .0026, d, 3, 16); for (const d of [1, -1]) patch('vis', .515, .537, () => -.066, () => .066, .0030, d, 14, 3); patch('grey', .522, .530, () => -.066, () => .066, .0038, 1, 14, 2); }
      else if (!far) patch('shade', .588, .616, () => .022, () => .048, .0020, 1, 5, 5);
    }
    if (wear === 'tee' || wear === 'top') { neck(F ? .626 : .648, F ? .026 : .019, F ? .035 : .024); if (!F) collar('shirt', false, .006); hem('shirt', .436, .004, .001); }
    if (wear === 'kurta') { collar('shirt', false, .018); patch('trim', .548, .660, () => -.0060, () => .0060, .0016, 1, 2, 12); for (let y = .566; y < .655; y += .022) button(y, 'gold'); }
    if (wear === 'kurti') {
      neck(.622, .027, .036); patch('trim', .614, .626, (y) => -.020 - (y - .614) * .6, (y) => .020 + (y - .614) * .6, .0020, 1, 6, 2);
      for (const s of [-1, 1]) for (const d of [1, -1]) patch((i) => 'second', d > 0 ? .520 : .500, .664, (y) => s * mix(.048, .034, step(.58, .66, y)) - .012, (y) => s * mix(.048, .034, step(.58, .66, y)) + .012, .0040, d, 4, 18); // the dupatta over both shoulders
    }
    if (wear === 'saree') {
      neck(.626, .027, .034); m.raw('shirt', K.CLOTH, grid(far ? 14 : 40, 2, (u, v) => { const a = u * 6.2832; return [Math.sin(a) * .0725, mix(.505, .455, v), Math.cos(a) * (.0500 + .0015 * v)]; }), .85);
      const nu = far ? 3 : 10, sash = (y0, y1, x0, x1, w0, w1, d) => m.raw((i) => { const u = i % (nu + 1); return u === 0 || u >= nu - (far ? 0 : 1) || (!far && u === 1) ? 'gold' : 'shirt'; }, K.CLOTH, grid(nu, far ? 5 : 22, (u, v) => { const y = mix(y0, y1, v), x = mix(x0, x1, Math.pow(v, .9)) + (u - .5) * mix(w0, w1, v); return [x, y, onSkin(P, KT, x, Math.min(y, .660), (far ? .0075 : .0042) + .0012 * Math.sin(u * 19) * (d > 0 ? 1 : 1.6), d) ]; }, () => _g.set(0, 0, d)), .8);
      sash(.470, .659, .022, -.046, .094, .046, 1); sash(.659, .470, -.046, -.040, .046, .085, -1);
    }
    if (wear === 'skirt' || wear === 'apron') {
      neck(.638, .018, .026); collar('white', true, .014); if (!far) for (let y = .50; y < .635; y += .03) button(y);
      if (wear === 'apron') { patch('white', .470, .628, (y) => -mix(.056, .034, step(.52, .63, y)), (y) => mix(.056, .034, step(.52, .63, y)), .0032, 1, 10, 14); for (const s of [-1, 1]) patch('white', .620, .657, (y) => s * .033 - .0045, (y) => s * .033 + .0045, .0034, 1, 2, 7); }
    }
    if (wear === 'blazer' || wear === 'coat') {
      const deep = wear === 'coat' ? .520 : .550, V = (y) => clamp((y - deep) * .27, 0, .034), under = wear === 'coat' ? 'shirt' : 'white';
      patch(under, deep, .674, (y) => -V(y), V, .0014, 1, 8, 16); if (F) neck(.634, .017, .03, 'skin', .0028); else { collar(under, true); if (!far) { patch('tie', deep + .002, .660, (y) => -Math.min(V(y), .0062), (y) => Math.min(V(y), .0062), .0030, 1, 2, 12); m.solid('tie', K.CLOTH, SPH, 0, .659, onSkin(P, KT, 0, .659, .003), .0064, .0070, .0036); } }
      for (const s of [-1, 1]) patch(wear === 'coat' ? 'coatShade' : 'shade', deep - .004, .664, (y) => s > 0 ? V(y) : -V(y) - .020 * Math.sin(clamp((y - deep) / .10, 0, 1) * 2.5), (y) => s > 0 ? V(y) + .020 * Math.sin(clamp((y - deep) / .10, 0, 1) * 2.5) : -V(y), .0034, 1, 5, 14);
      button(deep - .012); button(deep - .040); if (wear === 'blazer') hem('shirt', .392, .013, .16); if (!far) patch(wear === 'coat' ? 'coatShade' : 'shade', .606, .611, () => .030, () => .056, .0024, 1, 5, 2);
      if (wear === 'coat' && !far) {
        const pts = [[-.012, .560], [-.030, .600], [-.034, .636], [-.027, .662]], z = (p) => new THREE.Vector3(p[0], p[1], onSkin(P, KT, p[0], p[1], .0065)), c = new THREE.CatmullRomCurve3([...pts.map(z), new THREE.Vector3(0, .682, -.040), ...pts.slice().reverse().map((p) => z([-p[0], p[1]]))]);
        m.solid('dark', K.SLICK, new THREE.TubeGeometry(c, 40, .0024, 6), 0, 0, 0); m.solid('grey', K.SLICK, SPH, -.012, .556, onSkin(P, KT, -.012, .556, .006), .0075, .0075, .0030);
        m.solid('red', K.SLICK, new THREE.BoxGeometry(1, 1, 1), .043, .622, onSkin(P, KT, .043, .622, .004), .020, .0065, .0025); m.solid('red', K.SLICK, new THREE.BoxGeometry(1, 1, 1), .043, .622, onSkin(P, KT, .043, .622, .004), .0065, .020, .0025);
      }
    }
    if (!['skirt', 'apron', 'saree'].includes(wear)) m.melt(wear === 'kurti' || wear === 'coat' && F ? 'pants' : 'pants', K.CLOTH, F ? [ball('', 0, .436, -.002, .068, .038, .044), ball('', -.034, .415, -.005, .034, .040, .038), ball('', .034, .415, -.005, .034, .040, .038)] : [ball('', 0, .434, -.002, .073, .038, .0465), ball('', -.037, .415, -.005, .036, .042, .040), ball('', .037, .415, -.005, .036, .042, .040)], .010, .010);
    if (wear === 'shirt' || wear === 'work') { m.solid('belt', K.SLICK, new THREE.CylinderGeometry(1, 1, .014, 30, 1), 0, .460, 0, .0800, 1, .0535); m.solid('gold', K.SLICK, new THREE.BoxGeometry(1, 1, 1), 0, .460, .0535, .015, .011, .003); }
    if (F && !far && wear !== 'coat') { const c = new THREE.CatmullRomCurve3([[-.023, .672, .008], [-.016, .648, 0], [0, .637, 0], [.016, .648, 0], [.023, .672, .008]].map((p, i) => new THREE.Vector3(p[0], p[1], i % 4 ? onSkin(P, KT, p[0], p[1], .0026) : p[2]))); m.solid('gold', K.SLICK, new THREE.TubeGeometry(c, 24, .0009, 5), 0, 0, 0); }
    return m.done();
  }
  // Everything that hangs from the hips, measured from the hip joint
  function hanging(sex, wear, far) {
    const m = new Maker(far), F = sex === 'f';
    const drape = (slot, y0, y1, w0, w1, d0, d1, n, amp, gap = 0, only = 0) => m.raw(slot, K.CLOTH, grid(far ? 16 : 60, far ? 3 : 10, (u, v) => { const a = only ? mix(-only, only, u) : gap ? mix(gap, 6.2832 - gap, u) : (u * 2 + 1) * Math.PI, e = Math.pow(v, .8), f = amp * v * (Math.sin(a * n) + .35 * Math.sin(a * Math.round(n * 2.3) + v * 3)); return [Math.sin(a) * (mix(w0, w1, e) + f), mix(y0, y1, v) - HIP, Math.cos(a) * (mix(d0, d1, e) + f)]; }), .88);
    if (wear === 'saree') {
      const nu = far ? 16 : 60, nv = far ? 3 : 10; drape((i) => Math.floor(i / (nu + 1)) >= nv - (far ? 0 : 1) ? 'gold' : 'shirt', .492, .018, .0705, .096, .0500, .078, 17, .0034);
      if (!far) for (let i = -3; i <= 3; i++) m.raw('shade', K.CLOTH, grid(1, 10, (u, v) => { const x = i * mix(.0042, .0090, v) + (u - .5) * .0026; return [x, mix(.478, .040, v) - HIP, mix(.0530, .0830, Math.pow(v, .8)) - x * x * 3]; }, () => _g.set(0, 0, 1)), .88); // front pleats
    }
    if (wear === 'kurta') drape('shirt', .474, .222, .0785, .092, .0530, .066, 7, .0022); if (wear === 'kurti') { const nu = far ? 16 : 60, nv = far ? 3 : 10; drape((i) => Math.floor(i / (nu + 1)) >= nv ? 'trim' : 'shirt', .476, .205, .0735, .097, .0515, .072, 9, .0026); }
    if (wear === 'coat') drape('coat', .474, .268, F ? .0735 : .0810, F ? .092 : .096, F ? .051 : .0555, .070, 6, .0018, .20);
    if (wear === 'lungi') { const nu = far ? 16 : 60, nv = far ? 3 : 10; drape((i) => Math.floor(i / (nu + 1)) >= nv - 1 ? 'trim' : 'pants', .480, .075, .0790, .092, .0540, .078, 5, .0030); }
    if (wear === 'apron') drape('white', .476, .292, .074, .110, .054, .086, 5, .0016, 0, .95);
    return m.done();
  }
  function arm(sex, wear, s, part, far) {
    const m = new Maker(far), F = sex === 'f', W = F ? .84 : 1, long = LONG[wear] && !(F && wear === 'kurti'), cloth = wear === 'coat' ? 'coat' : wear === 'saree' ? 'second' : 'shirt', ex = s * .010, hx = s * .014;
    if (part === 'up') {
      if (!long) m.melt('skin', K.FACE, [limb('', [s * .004, -.050, -.001], [ex, ELBOW, -.004], .0205 * W, .0172 * W), ball('', ex, ELBOW, -.004, .0172 * W, .0176 * W, .0176 * W), ball('', s * .006, -.066, .006, .0165 * W, .034, .0150 * W)], .0084, .004);
      const end = long ? -.1215 : F ? -.062 : -.082, r = .0266 * W; m.melt(cloth, K.CLOTH, [ball('', 0, .001, -.003, .0262 * W, .0265 * W, .0268 * W), limb('', [0, 0, -.002], [mix(0, ex, end / ELBOW), end, -.003], .0252 * W, long ? .0208 * W : r)].concat(long ? [ball('', ex, ELBOW, -.004, .0208 * W, .0210 * W, .0210 * W)] : []), .0092, .006, .88);
    } else { // measured from the elbow: forearm, wrist and a relaxed hand with fingers
      const rolled = ['work', 'lungi'].includes(wear), full = long && !rolled;
      m.melt('skin', K.FACE, full ? [limb('', [hx - ex, -.086, .0125], [hx - ex, -.100, .014], .0115 * W, .0108 * W)] : [ball('', 0, 0, 0, .0160 * W, .0163 * W, .0163 * W), limb('', [0, 0, 0], [hx - ex, -.098, .014], .0163 * W, .0108 * W), ball('', s * .002, -.030, .003, .0180 * W, .034, .0170 * W)], .0078, .004);
      if (full) m.melt(cloth, K.CLOTH, [ball('', 0, 0, 0, .0205 * W, .0207 * W, .0207 * W), limb('', [0, 0, 0], [hx - ex, -.096, .014], .0204 * W, .0155 * W)], .0088, .005, .88);
      const x = hx - ex, y = -.100, z = .0145, S = F ? .90 : 1, dn = (a, b, c) => [x + s * a * S, y - b * S, z + c * S];
      if (far) m.melt('skin', K.FACE, [ball('', x, y - .024, z + .002, .010, .026, .014)], .007, .003);
      else {
        const parts = [ball('', x, y - .016, z + .002, .0078 * S, .0165 * S, .0135 * S), limb('', dn(0, -.006, 0), dn(0, .010, .001), .0098 * S, .0085 * S)];
        for (let f = 0; f < 4; f++) { const q = .0115 - f * .0074, l = [.0245, .0275, .0260, .0205][f], b = dn(0, .029, q), c = dn(-.0025, .029 + l * .55, q * .96 + .0010), e = dn(-.0075, .029 + l, q * .92 + .0020); parts.push(limb('', b, c, .0036 * S, .0033 * S), limb('', c, e, .0033 * S, .0026 * S), ball('', e[0], e[1], e[2], .0026 * S, .0028 * S, .0026 * S)); }
        const t0 = dn(-.002, .008, .010), t1 = dn(-.006, .021, .0195), t2 = dn(-.009, .034, .0215); parts.push(limb('', t0, t1, .0050 * S, .0040 * S), limb('', t1, t2, .0040 * S, .0030 * S), ball('', t2[0], t2[1], t2[2], .0030 * S, .0033 * S, .0030 * S));
        m.melt('skin', K.FACE, parts, .0038, .0011);
        if (F && wear !== 'coat') for (let i = 0; i < (wear === 'saree' ? 4 : 2); i++) m.solid(i % 2 ? 'red' : 'gold', K.SLICK, RING, x * .94, -.088 + i * .0044, .0128, .0128 * W + .0012, .0128 * W + .0012, .0128 * W + .0012, Math.PI / 2 - .14); else if (!F && s < 0) { m.solid('dark', K.SLICK, RING, x * .92, full ? -.099 : -.086, .0132, .0138, .0138, .026, Math.PI / 2 - .14); m.solid('grey', K.SLICK, SPH, x * .92 + s * .0128, full ? -.099 : -.086, .0132, .0026, .0068, .0068); }
      }
    }
    return m.done();
  }
  function leg(sex, wear, s, part, far) {
    const m = new Maker(far), F = sex === 'f', kind = BOTTOM[wear] || (F ? 'slim' : 'trouser'), f = F ? .92 : 1, skin = kind === 'bare', slot = skin ? 'skin' : kind === 'drape' ? 'shirt' : 'pants', kd = skin ? K.FACE : K.CLOTH, loose = kind === 'trouser' ? 1.10 : kind === 'loose' ? 1.14 : 1;
    if (part === 'up') m.melt(slot, kd, [ball('', 0, -.002, -.002, .0350 * f, .034, .0370 * f), limb('', [0, .008, 0], [0, KNEE, .005], .0360 * f * Math.sqrt(loose), .0250 * f * loose), ball('', 0, KNEE, .004, .0250 * f * loose, .026, .0255 * f * loose), ball('', 0, -.080, .006, .031 * f, .075, .031 * f)], .0112, .006, .85);
    else {
      m.melt(slot, kd, [ball('', 0, 0, -.001, .0248 * f * loose, .0255, .0252 * f * loose), limb('', [0, 0, 0], [0, -.186, -.010], .0246 * f * loose, (kind === 'trouser' || kind === 'loose' ? .0245 : .0150) * (F ? .95 : 1)), ball('', 0, -.062, -.010, .0232 * f * loose, .056, .0236 * f * loose)], .0106, .006, .85);
      const y = -.225, sandal = ['saree', 'kurta', 'kurti', 'lungi'].includes(wear), fw = F ? .88 : 1;
      if (sandal) {
        m.melt('skin', K.FACE, [limb('', [0, -.170, -.010], [0, y + .026, -.008], .0145 * fw, .0150 * fw), ball('', 0, y + .018, -.012, .0165 * fw, .0165, .0200), limb('', [0, y + .024, -.004], [0, y + .0125, .040], .0150 * fw, .0100), ball('', 0, y + .0115, .042, .0195 * fw, .0080, .0170), ball('', s * -.010, y + .0110, .056, .0060, .0060, .0085), ball('', s * .001, y + .0105, .057, .0045, .0050, .0075), ball('', s * .009, y + .0100, .054, .0042, .0046, .0070)], .0058, .003);
        m.solid('belt', K.SLICK, new THREE.CylinderGeometry(1, 1, .006, 20), 0, y + .0035, .014, .0225 * fw, 1, .0560); m.solid('belt', K.SLICK, RING, 0, y + .012, .026, .0200 * fw, .0135, .024, .30);
      } else {
        m.melt('shoe', K.SLICK, [ball('', 0, y + .026, -.012, .0205 * fw, .0220, .0230), limb('', [0, y + .026, -.006], [0, y + .0165, .036], .0195 * fw, .0150 * fw), ball('', 0, y + .0150, .040, .0215 * fw, .0125, .0280), ball('', 0, y + .0130, .010, .0200 * fw, .0110, .0480)], .0066, .004, .45);
        m.solid('sole', K.SLICK, new THREE.CylinderGeometry(1, 1.03, .008, 22), 0, y + .0045, .014, .0232 * fw, 1, .0560); if (!F) for (let i = 0; i < 3; i++) m.solid('sole', K.SLICK, new THREE.BoxGeometry(1, 1, 1), 0, y + .0385 - i * .0045, .008 + i * .010, .0165, .0016, .0024, .38);
        if (skin) m.melt('white', K.CLOTH, [limb('', [0, -.150, -.009], [0, y + .030, -.010], .0172, .0165)], .0072, .003);
      }
    }
    return m.done();
  }

  // --- Putting a person together ----------------------------------------------------------------------
  const cache = new Map(), cached = (k, f) => { if (!cache.has(k)) cache.set(k, f()); return cache.get(k); };
  function* prepare(list) { // shared bodies, made a piece at a time while the city is already running
    for (const o of list) { const F = o.gender === 'female', w = lookOf(o.firstName, F).wear; for (const j of ['torso', 'hang', 'armL', 'armR', 'legL', 'legR']) { const had = cache.size; pieces(F ? 'f' : 'm', w, j, false); if (cache.size !== had) yield; } }
  }
  function joined(a, b, x, y, z) { // b hangs from the point x, y, z of a
    const g = new THREE.BufferGeometry(), n = a.slots.length;
    for (const k in a.g.attributes) {
      const A = a.g.attributes[k], B = b.g.attributes[k], v = new Float32Array(A.array.length + B.array.length); v.set(A.array); v.set(B.array, A.array.length);
      if (k === 'position' || k === 'aMisc') for (let i = A.array.length; i < v.length; i += A.itemSize) { v[i] += x; v[i + 1] += y; v[i + 2] += z; }
      g.setAttribute(k, new THREE.BufferAttribute(v, A.itemSize));
    }
    g.setIndex([...a.g.index.array, ...Array.from(b.g.index.array, (i) => i + n)]); g.computeBoundingSphere(); return { g, slots: a.slots.concat(b.slots) };
  }
  // Close-up bodies modelled in Blender: cloth folds and soft shadows. Each outfit is fetched when somebody wearing it comes near; until then, or if it cannot be read, the body built above is used
  const SCULPT = Object.fromEntries('m_shirt m_tee m_kurta m_blazer m_coat m_work m_lungi f_saree f_kurti f_top f_coat f_skirt f_apron f_blazer'.split(' ').map((k) => [k, 1])), sculpts = {}; window.VyomaFolk = window.VyomaFolk || {};
  function sculpted(key) {
    if (!SCULPT[key]) return null; if (sculpts[key]) return sculpts[key];
    return sculpts[key] = new Promise((done) => { const s = document.createElement('script'); s.src = 'folk/' + (window.VYOMA_PHONE ? 'phone/' : '') + key + '.js?v=4'; s.onload = () => { try { done(unpack(...window.VyomaFolk[key])); } catch (e) { done(null); } delete window.VyomaFolk[key]; s.remove(); }; s.onerror = () => done(null); document.head.appendChild(s); }).then((v) => (sculpts[key] = { parts: v }));
  }
  function unpack(head, text) {
    const raw = atob(text), b = new Uint8Array(raw.length), out = {}; for (let i = 0; i < b.length; i++) b[i] = raw.charCodeAt(i); let at = 0;
    for (const n in head) { const [N, M, slots] = head[n], t = { p: new Int16Array(b.buffer, at, N * 3), ix: new Uint16Array(b.buffer, at += N * 6, M), nrm: new Int8Array(b.buffer, at += M * 2, N * 3), ao: new Uint8Array(b.buffer, at += N * 3, N), slot: new Uint8Array(b.buffer, at += N, N), slots }; at += N; at += -at & 3; out[n] = t; }
    return out;
  }
  function fine(t, old, neck) { // the same slots and surfaces as the body it takes the place of
    if (!t || !old) return old; const N = t.ao.length, g = new THREE.BufferGeometry(), pos = new Float32Array(N * 3), misc = new Float32Array(N * 4), surf = new Float32Array(N * 4), S = old.g.attributes.aSurf, from = t.slots.map((s) => old.slots.indexOf(s)), slots = Array.from(t.slot, (i) => t.slots[i]);
    for (let i = 0; i < N; i++) { for (let k = 0; k < 3; k++) misc[i * 4 + k] = pos[i * 3 + k] = t.p[i * 3 + k] / 30000; for (let k = 0; k < 4; k++) surf[i * 4 + k] = S.array[from[t.slot[i]] * 4 + k]; }
    let ring = null; if (neck) { // the top of the neck narrows, so that it ends out of sight inside the head's own neck, which takes the shape of this one
      let top = -9, zc = 0, n0 = 0; for (let i = 0; i < N; i++) if (slots[i] === 'skin') top = Math.max(top, pos[i * 3 + 1]); for (let i = 0; i < N; i++) if (slots[i] === 'skin' && pos[i * 3 + 1] > top - .012) { zc += pos[i * 3 + 2]; n0++; } zc /= n0 || 1; ring = { zc, top, pts: [] };
      for (let i = 0; i < N; i++) if (slots[i] === 'skin' && pos[i * 3 + 1] > top - .030) { const x = pos[i * 3], z = pos[i * 3 + 2] - zc; ring.pts.push([Math.atan2(x, z), pos[i * 3 + 1], Math.hypot(x, z)]); const q = step(top - .016, top - .006, pos[i * 3 + 1]); pos[i * 3] = x * (1 - .24 * q); pos[i * 3 + 2] = zc + z * (1 - .24 * q); }
    }
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.BufferAttribute(Float32Array.from(t.nrm, (v) => v / 127), 3)); g.setAttribute('aFuv', new THREE.BufferAttribute(new Float32Array(N * 2), 2)); g.setAttribute('aSurf', new THREE.BufferAttribute(surf, 4)); g.setAttribute('aMisc', new THREE.BufferAttribute(misc, 4));
    g.setIndex(new THREE.BufferAttribute(t.ix.slice(), 1)); g.computeBoundingSphere(); return { g, slots, ao: t.ao, neck: ring };
  }
  function pieces(sex, wear, name, far) {
    const k = sex + '_' + wear, s = far ? null : sculpts[k], P = s && s.parts; if (!P) return built(sex, wear, name, far);
    return cached(k + name + 'fine', () => built(sex, wear, name, false).map((t, i) => fine(P[name + i], t, name === 'torso')));
  }
  function built(sex, wear, name, far) {
    const key = (n) => [sex, wear, n, far].join(), s = name.endsWith('L') ? -1 : 1;
    if (name === 'torso') return [cached(key('t'), () => torso(sex, wear, far))]; if (name === 'hang') return [cached(key('h'), () => hanging(sex, wear, far))];
    const f = name.startsWith('arm') ? arm : leg;
    if (far) return [cached(key(name), () => name.startsWith('arm') ? joined(arm(sex, wear, s, 'up', true), arm(sex, wear, s, 'low', true), s * .010, ELBOW, -.004) : joined(leg(sex, wear, s, 'up', true), leg(sex, wear, s, 'low', true), 0, KNEE, .005))]; // one piece: at that distance no elbow or knee can be seen
    return ['up', 'low'].map((p) => cached(key(name + p), () => f(sex, wear, s, p, far)));
  }
  function meshOf(t, C, pattern, mat) {
    const geo = new THREE.BufferGeometry(), col = new Float32Array(t.slots.length * 3);
    for (const a in t.g.attributes) geo.setAttribute(a, t.g.attributes[a]); geo.setIndex(t.g.index); geo.boundingSphere = t.g.boundingSphere;
    t.slots.forEach((s, i) => { const c = C[s] || C.shirt; const a = t.ao ? t.ao[i] / 255 : 1; col[i * 3] = c.r * a; col[i * 3 + 1] = c.g * a; col[i * 3 + 2] = c.b * a; }); geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
    if (pattern && t.slots.includes('shirt')) { const a = t.g.attributes.aSurf.array.slice(); t.slots.forEach((s, i) => { if (s === 'shirt') a[i * 4 + 2] = pattern; }); geo.setAttribute('aSurf', new THREE.BufferAttribute(a, 4)); }
    const m = new THREE.Mesh(geo, mat || matActor); m.receiveShadow = true; if (t.neck) m.userData.neck = t.neck; return m;
  }
  // A hand can close: how every point of it moves when [first and middle finger, ring and little finger, thumb, wrist] bend
  function knuckles(t, s, F) {
    if (t.bends) return t.bends; const p = t.g.attributes.position, n = p.count, out = [0, 1, 2, 3].map(() => new Float32Array(n * 3)), x0 = s * .004, LEN = [.0245, .0275, .0260, .0205];
    const turn = (a, b, a0, b0, q) => { const A = a - a0, B = b - b0, c = Math.cos(q), d = Math.sin(q); return [a0 + A * c - B * d, b0 + B * c + A * d]; };
    for (let i = 0; i < n; i++) {
      const a = s * (p.getX(i) - x0) / F, b = (-.100 - p.getY(i)) / F, c = (p.getZ(i) - .0145) / F; if (b < -.006) continue; const put = (k, A, B, C) => { out[k][i * 3] = s * (A - a) * F; out[k][i * 3 + 1] = -(B - b) * F; out[k][i * 3 + 2] = (C - c) * F; };
      if (t.slots[i] === 'skin') {
        const thumb = c > .0158 - .010 * step(.022, .008, b) && b > .006, f = clamp((.0115 - c) / .0074, 0, 3), l = LEN[Math.round(f)], j = .029 + l * .5;
        if (thumb) { const w = step(.006, .030, b); put(2, a - .013 * w, b - .002 * w, c - .009 * w); }
        else if (b > .024) { let A = a, B = b; const u = step(j - .003, j + .003, b), v = step(.025, .032, b); if (u > 0) [A, B] = turn(A, B, -.001, j, 1.15 * u); [A, B] = turn(A, B, 0, .028, 1.0 * v); const g = step(1.25, 1.75, f); put(0, mix(A, a, g), mix(B, b, g), c); put(1, mix(a, A, g), mix(b, B, g), c); }
      }
      const q = step(-.006, .010, b), [A, B] = turn(a, b, 0, 0, .7 * q); put(3, A, B, c);
    }
    return t.bends = out.map((v) => { const g = new THREE.BufferAttribute(v, 3); const P = p.array; for (let i = 0; i < v.length; i++) v[i] += P[i]; return g; });
  }
  const NM = new THREE.Matrix4(), NV = new THREE.Matrix4();
  function bendNeck(r) { // the skin of the neck stays on the shoulders below and goes with the head above
    const h = r.head.quaternion, b = r.body.quaternion, key = [h.x - b.x, h.y - b.y, h.z - b.z, r.head.position.z - r.body.position.z], o = r.neckAt; if (o && key.every((v, i) => Math.abs(v - o[i]) < .002)) return; r.neckAt = key;
    r.head.updateMatrix(); r.body.updateMatrix(); r.inHead.updateMatrix(); const e = NM.multiplyMatrices(r.head.matrix, r.inHead.matrix).invert().multiply(NV.copy(r.body.matrix)).elements, p = r.face.geometry.attributes.position, A = p.array;
    for (const [k, x, y, z, w, a, c, d] of r.neck) { A[k * 3] = x + (e[0] * a + e[4] * c + e[8] * d + e[12] - x) * w; A[k * 3 + 1] = y + (e[1] * a + e[5] * c + e[9] * d + e[13] - y) * w; A[k * 3 + 2] = z + (e[2] * a + e[6] * c + e[10] * d + e[14] - z) * w; } p.needsUpdate = true;
  }
  function dress(g, o, base) { // base: the colours and extras found on the simulation's own figure
    const female = base.female, sex = female ? 'f' : 'm', name = o ? o.firstName : '', age = o ? o.ageGroup : 'adult', look = lookOf(name, female), rnd = seeded(name + '#');
    const F = faceOf(name, female, age), hex = (h) => new THREE.Color(h), C = { ...base.C };
    C.skin = C.skin.clone().multiply(hex(0xffffff).setRGB(.68, .55, .46)); C.hair = C.hair.clone(); const lum = C.hair.r * .3 + C.hair.g * .6 + C.hair.b * .1; if (lum < .06) C.hair.setRGB(.020, .014, .011);
    const second = hex(look.second === undefined ? 0x2b3140 : look.second); C.pants = ['saree', 'skirt', 'apron'].includes(look.wear) ? C.pants : second; C.second = second;
    Object.assign(C, { trim: hex(0xb48a3c), gold: hex(0xc9983a), shade: C.shirt.clone().multiplyScalar(.72), coat: hex(0xe6e4de), coatShade: hex(0xc4c2bb), button: C.shirt.clone().lerp(hex(0xffffff), .55), tie: C.shirt.clone().multiplyScalar(.55), vis: hex(0xd4e02a), grey: hex(0xb9bcc0), red: hex(0xb3201c), dark: hex(0x101113), flower: hex(0xf4efe2),
      pupil: hex(0x040303), iris: name === 'Sofie' || name === 'Elena' ? hex(0x5b7f6a) : name === 'Liam' || name === 'Leo' ? hex(0x4f6f8f) : hex(0x4a2814), limbus: hex(0x140b07), sclera: hex(0xd8cdc4), teeth: hex(0xa89c8c), spark: hex(0xffffff), lid: C.skin.clone().multiplyScalar(.80), lash: hex(0x0d0807), lip: C.skin.clone().lerp(hex(female ? 0x9c2f36 : 0x7d3f38), female ? .62 : .50) });
    if (look.wear === 'blazer') { C.tie = C.shirt.clone(); C.shirt = C.shirt.clone().lerp(hex(0x161a22), .78); C.shade = C.shirt.clone().multiplyScalar(1.5); C.white = hex(0xdedbd4); C.button = hex(0x0d0e11); }
    if (look.wear === 'work') C.button = hex(0xd9d6cf);
    C.shoe = hex(look.wear === 'tee' ? 0xd8d5cd : look.wear === 'work' ? 0x5b3a1e : female ? [0x3a1a1c, 0x1c1a1e, 0x6b3b2a][Math.floor(rnd() * 3)] : look.wear === 'shirt' ? 0x3b2315 : 0x141214); if (look.wear === 'work') C.sole = hex(0x1a1512);
    while (g.children.length) g.remove(g.children[0]);
    const kid = age === 'baby' ? 1.42 : age === 'child' ? 1.2 : 1, build = 1 + (rnd() - .5) * (female ? .09 : .13) + (['Satish', 'Ravi', 'Punith'].includes(name) ? .06 : 0);
    const rec = { g, o, name, legs: [], knees: [], elbows: [], last: g.position.clone(), amp: 0, hi: [], lo: [], sit: .33, swing: 0, blink: rnd() * 4, seed: rnd() * 9, open: 0, F, look, C, base };
    const joint = (p, x, y, z) => { const j = new THREE.Group(); j.position.set(x, y, z); p.add(j); return j; };
    const wear = (far, at, t, set) => { if (!t) return; const m = meshOf(t, C, look.pattern); m.visible = far; at.add(m); if (!far && rec.elbows.includes(at) && t.slots.includes('skin')) { m.geometry.morphAttributes.position = knuckles(t, at === rec.elbows[0] ? -1 : 1, female ? .90 : 1); m.updateMorphTargets(); (rec.palms = rec.palms || [])[at === rec.elbows[0] ? 0 : 1] = m; } (far ? rec.lo : rec.hi).push(m); if (set) (rec[set] = rec[set] || []).push(m); };
    const sh = (female ? .0790 : .0915) * build, spots = [];
    for (const n of ['armL', 'armR', 'legL', 'legR']) { // the simulation turns the first two children: the arms
      const isArm = n[0] === 'a', s = n.endsWith('L') ? -1 : 1, up = joint(g, s * (isArm ? sh : (female ? .037 : .040) * build), isArm ? .625 : HIP, 0), low = joint(up, isArm ? s * .010 : 0, isArm ? ELBOW : KNEE, isArm ? -.004 : .005);
      if (isArm) { rec.elbows.push(low); up.rotation.z = s * .075; } else { rec.legs.push(up); rec.knees.push(low); up.rotation.order = 'YXZ'; }
      spots.push([n, up, low]);
    }
    const body = joint(g, 0, 0, 0), hips = joint(g, 0, HIP, 0), head = joint(g, 0, .690, -.010); body.scale.x = hips.scale.x = build; body.scale.z = hips.scale.z = 1 + (build - 1) * .8; head.scale.setScalar(kid); rec.head = head; rec.hips = hips; rec.body = body; spots.push(['torso', body], ['hang', hips]);
    const body3 = function* (far) { for (const [n, a, b] of spots) { pieces(sex, look.wear, n, far).forEach((t, i) => wear(far, i ? b : a, t, n === 'hang' ? 'cloth' : null)); yield; } }; for (const _ of body3(true)); rec.closeUp = () => body3(false);
    const inHead = joint(head, 0, EYE - .690, .010); rec.inHead = inHead;
    { const m = new Maker(true), r = headShape(F, true), n = 15; m.raw((i) => { return 'skin'; }, K.FACE, r, .5); const e = eyePlace(F); m.far = false; for (const s of [-1, 1]) { m.solid('pupil', K.SLICK, SMALL, s * F.eyeX * H, e.y, e.z + e.r * .75, .0062, .0032, .0030); m.solid('hair', K.HAIR, SMALL, s * F.eyeX * H, e.y + .0100, e.z + e.r * .70, .0092, .0018, .0030); } m.solid('lip', K.FACE, SMALL, 0, -.304 * H, headPoint(F, 0, -.30)[2] * H, .0095, .0028, .0018); m.far = true; hairShape(F, look.hair, m); wear(true, inHead, m.done()); }
    if (base.plaid) {
      const p = base.plaid; p.roughness = .9; p.side = THREE.DoubleSide;
      if (['skirt', 'apron'].includes(look.wear)) { const k = new THREE.Mesh(cached('plaid', () => { const c = new THREE.CylinderGeometry(.071, .108, .182, 72, 5, true), q = c.attributes.position; for (let i = 0; i < q.count; i++) { const x = q.getX(i), z = q.getZ(i), a = Math.atan2(z, x), v = .5 - q.getY(i) / .182, e = 1 + .045 * v * Math.sin(a * 18); q.setX(i, x * e); q.setZ(i, z * e); } c.computeVertexNormals(); return c; }), p); k.position.set(0, .385 - HIP, 0); k.scale.set(1.10, 1, .80); k.receiveShadow = true; hips.add(k); rec.skirt = k; }
    }
    g.userData.hip = rec.sit; return rec;
  }
  // The close-up face, made the first time somebody comes near
  // in small steps, so nothing stutters
  function* detail(r) {
    const sc = sculpted((r.base.female ? 'f_' : 'm_') + r.look.wear); if (sc && sc.then) { let w = 1; sc.then(() => { w = 0; }); while (w) yield; }
    yield* r.closeUp(); const { F, look, C, inHead } = r, m = new Maker(false), hw = headFor(r.base.female ? 'head_f' : 'head_m'); if (hw.then) { let w = 1; hw.then(() => { w = 0; }); while (w) yield; }
    const R = (heads[r.base.female ? 'head_f' : 'head_m'] || {}).head; if (R) { F.real = R; F.eyeX = R.d.eye[0] * F.wide; F.mouthW = R.d.mouth * .97; } const h = R ? realShape(R, F) : headShape(F, false); yield; const paint = facePaint(F, look, C, r.name); yield; m.raw('skin', K.FACE, h, .5);
    const t = m.done(); if (R) t.ao = R.ao; const white = { skin: new THREE.Color(1, 1, 1) }, mat = surfaceMaterial({ side: THREE.DoubleSide, map: paint }), face = meshOf(t, white, 0, mat); face.geometry.setAttribute('uv', new THREE.Float32BufferAttribute(h.uv, 2));
    face.userData.light = true; inHead.add(face); r.hi.push(face); face.visible = false; yield;
    const rest = new Maker(false), e = eyePlace(F); eyeballs(F, rest); if (R) rest.raw('teeth', K.SLICK, grid(12, 2, (u, v) => { const x = (u - .5) * 1.1 * F.mouthW; return [x * H, mix(-.288, -.311, v) * H, (R.d.lip - .085 - x * x * 9) * H]; }, () => _g.set(0, 0, 1)), .2); else lid(F, false, rest); ears(F, F.female, rest); hairShape(F, look.hair, rest); // one mesh for everything on the head that does not move
    if (r.base.glasses) {
      const z = e.z + e.r * 1.28 + .0030, x = F.eyeX * H, rim = new THREE.TorusGeometry(.0118, .0010, 6, 26), bar = new THREE.BoxGeometry(1, 1, 1);
      for (const s of [-1, 1]) { rest.solid('dark', K.SLICK, rim, s * x, -.0010, z, 1.08, .86, 1, 0, s * .10); rest.solid('dark', K.SLICK, bar, s * (x + .0186), .0020, z - .0235, .0011, .0016, .046, 0, s * -.13); }
      rest.solid('dark', K.SLICK, bar, 0, .0015, z + .0016, .0085, .0014, .0014);
    }
    yield; const q = meshOf(rest.done(), C, 0); q.visible = false; inHead.add(q); r.hi.push(q); yield;
    r.lids = new THREE.Group(); r.lids.position.set(0, e.y, e.z); inHead.add(r.lids); if (!R) { const l = meshOf(lid(F, true, new Maker(false)).done(), C, 0); l.userData.light = true; l.visible = false; r.lids.add(l); r.hi.push(l); }
    // Which points of the face follow the jaw, and how far
    const P = face.geometry.attributes.position, own = new THREE.BufferAttribute(P.array.slice(), 3), n = 65; face.geometry.setAttribute('position', own); r.jaw = [];
    if (R) {
      r.eyeC = [e.y, e.z]; r.lidPts = []; r.shut = 0;
      for (let k = 0; k < R.N; k++) { if (R.jaw[k] > 2) r.jaw.push([k, own.getY(k), own.getZ(k), R.jaw[k] / 255]); if (R.lid[k]) r.lidPts.push([k, own.getY(k) - e.y, own.getZ(k) - e.z, R.lid[k] / 150]); }
    } else for (let j = SEAM; j < ROWS.length; j++) for (let i = 0; i < n; i++) { const k = j * n + i, x = own.getX(k) / H, z = own.getZ(k) / H, y = ROWS[j]; if (z < .05) continue; const lips = clamp(1 - (x / F.mouthW) ** 2, 0, 1), w = mix(lips, bell(x, .20), step(-.302, -.36, y)) * step(-.60, -.50, y); if (w > .01) r.jaw.push([k, own.getY(k), own.getZ(k), w]); }
    if (R) { // the foot of the head's neck slips inside the body's neck, in the same skin
      let lo = 9; for (let k = 0; k < R.N; k++) lo = Math.min(lo, own.getY(k)); const tor = r.body.children.find((c) => c.userData.neck), ring = tor && tor.userData.neck, N3 = ring && ring.pts.length > 40 && new Set(ring.pts.map((n) => Math.round(n[0] * 1.9))).size > 9 && ring.top > .676 ? ring : null, sx = r.body.scale.x, sz = r.build3 || r.body.scale.z, kid = r.head.scale.x, top = Math.min(-.56 * H, lo + .30 * H);
      r.neck = []; for (let k = 0; k < R.N; k++) { const y = own.getY(k); if (y > top) continue; const w = step(top, lo + .02 * H, y), q = step(lo + .16 * H, lo + .03 * H, y); let x = own.getX(k), z = own.getZ(k); const c = face.geometry.attributes.color; if (c) { const l = mix(c.getX(k), 1, q); c.setXYZ(k, l, l, l); }
        let bx = x * kid / sx, by = (y + EYE - .690) * kid + .690, bz = ((z + .010) * kid - .010) / sz;
        if (N3) { const a = Math.atan2(bx, bz - N3.zc), R0 = Math.hypot(bx, bz - N3.zc), best = []; for (const n of N3.pts) { let d = Math.abs(n[0] - a); if (d > Math.PI) d = 2 * Math.PI - d; d = (d * .035) ** 2 + (n[1] - by) ** 2; if (best.length < 4 || d < best[3][0]) { best.push([d, n[2]]); best.sort((u, v) => u[0] - v[0]); best.length > 4 && best.pop(); } } let s = 0, t = 0; for (const [d, v] of best) { const g = 1 / (d + 1e-8); s += g; t += g * v; } const fit = t / s + .0002, R1 = Math.abs(fit / R0 - 1) < .25 && R0 > .012 ? mix(R0, fit, q) : R0; bx = Math.sin(a) * R1; bz = N3.zc + Math.cos(a) * R1; x = bx * sx / kid; z = ((bz * sz + .010) / kid) - .010; own.setX(k, x); own.setZ(k, z); }
        else { by -= .026 * q; own.setY(k, (by - .690) / kid + .690 - EYE); } // under a collar: long enough to go in
        r.neck.push([k, x, N3 ? y : own.getY(k), z, w, bx, by, bz]); }
    }
    if (R) { // the muscles of the face: [smile, sorrow, brows up, frown] move each point this far, in head heights
      r.mus = []; for (let k = 0; k < R.N; k++) { const x = own.getX(k) / H, y = own.getY(k) / H, z = own.getZ(k) / H, m = Math.abs(x), s = x < 0 ? -1 : 1; if (z < .05 || y > .30 || y < -.55) continue;
        const corner = bell(m - F.mouthW, .040) * bell(y + .300, .040), cheek = bell(m - .165, .060) * bell(y + .135, .060), under = bell(m - F.eyeX, .060) * bell(y + .050, .020), inner = bell(m - .055, .040) * bell(y - .085, .030), brow = bell(m - .125, .085) * bell(y - .095, .035), lower = bell(x, .050) * bell(y + .330, .022), lip = bell(x, .070) * bell(y + .272, .022);
        const v = [s * corner * .020, corner * .026 + cheek * .012 + under * .008 - lower * .003 + lip * .003, corner * -.012 + cheek * .013, s * corner * .004, corner * -.020 + inner * .016 + lower * .007, lower * .005, 0, brow * .022, 0, -s * inner * .011, (inner + brow * .4) * -.014, inner * .005]; if (v.some((a) => Math.abs(a) > .0004)) r.mus.push([k, own.getX(k), own.getY(k), own.getZ(k), v.map((a, i) => a * H * (i < 3 ? 1.5 : 1.15))]); }
      r.look4 = [0, 0, 0, 0]; r.shown = [0, 0, 0, 0];
    }
    r.face = face;
  }
  // What this person feels shows on the face: their strongest feeling, whom they look at, and small movements that never stop
  function feelings(r, t, talk, asleep) {
    const o = r.o || {}; if (t > (r.moodAt || 0)) { r.moodAt = t + 2; let top = null; try { top = window.VyomaHeart && r.o ? window.VyomaHeart.strongest(r.o)[0] : null; } catch (_) { /* no heart yet */ } r.mood = top ? top[0] : ''; r.deep = top ? .5 + top[1] * .5 : 0; }
    const M = r.mood, s = r.seed, near = o.glance && performance.now() < o.glance.until, wave = (a, b) => Math.max(0, S(t * a + s * b)), T = [.12 + .20 * wave(.23, 3) ** 3, 0, .5 * wave(.31, 5) ** 12, 0];
    if (/joy|affection|gratitude|pride|awe|hope|contentment|enthusiasm|forgiveness/.test(M)) T[0] += .45 * r.deep; if (/sadness|loneliness|regret|compassion/.test(M)) { T[1] += .9 * r.deep; T[0] = 0; } if (/anger|courage/.test(M)) { T[3] += .8 * r.deep; T[0] *= .2; } if (/fear|awe|curiosity/.test(M)) { T[2] += .6 * r.deep; if (M === 'fear') T[1] += .35; }
    if (near || talk) { T[0] += .28; T[2] += .30 * wave(1.9, 2) ** 4; } if (asleep) T.fill(0);
    if (r.feelTest) T.splice(0, 4, ...r.feelTest); return T.map((v, i) => (r.look4[i] += (Math.min(1, v) - r.look4[i]) * .09));
  }
  function wear(r, open, shut, E) { // one place moves the whole face: feelings first, then the jaw, then the lids
    const d = r.shown; if (Math.abs(open - r.open) < .02 && Math.abs(shut - r.shut) < .02 && E.every((v, i) => Math.abs(v - d[i]) < .012)) return; r.open = open; r.shut = shut; r.shown = E.slice();
    const p = r.face.geometry.attributes.position, A = p.array, D = r.dY || (r.dY = new Float32Array(p.count * 2)); D.fill(0);
    for (const [k, x, y, z, v] of r.mus) { let a = 0, b = 0, c = 0; for (let i = 0; i < 4; i++) { a += v[i * 3] * E[i]; b += v[i * 3 + 1] * E[i]; c += v[i * 3 + 2] * E[i]; } A[k * 3] = x + a; A[k * 3 + 1] = y + b; A[k * 3 + 2] = z + c; D[k * 2] = b; D[k * 2 + 1] = c; }
    for (const [k, y, z, w] of r.jaw) { A[k * 3 + 1] = y + D[k * 2] - w * (open - .20 * (1 - Math.min(1, open * 5))) * .060 * H; A[k * 3 + 2] = z + D[k * 2 + 1] - w * open * .012 * H; }
    for (const [k, y, z, a] of r.lidPts) { const c = Math.cos(a * shut), q = Math.sin(a * shut); A[k * 3 + 1] = r.eyeC[0] + y * c - z * q + D[k * 2] * (1 - shut); A[k * 3 + 2] = r.eyeC[1] + z * c + y * q; } p.needsUpdate = true;
  }
  function mouth(r, open) { // 0 closed, 1 wide
    if (!r.face || Math.abs(open - r.open) < .02) return; r.open = open; const p = r.face.geometry.attributes.position;
    for (const [k, y, z, w] of r.jaw) { p.setY(k, y - w * open * .060 * H); p.setZ(k, z - w * open * .012 * H); } p.needsUpdate = true;
  }
  // --- At work ---------------------------------------------------------------------------------------
  // What the hands do: [left arm, right arm, left elbow, right elbow, left hand inwards, right hand inwards, lean, nod, turn], in radians; forwards and bent are negative
  const S = Math.sin, up = (v) => Math.max(0, v), JOB = {
    type: (t) => [-.62, -.62, -.98 + S(t * 11) * .05, -.98 + S(t * 13 + 1) * .05, .16, .16, .06, .16, S(t * .4) * .10],
    piano: (t) => [-.70, -.70, -.80 + S(t * 6) * .09, -.80 + S(t * 7.3 + 1) * .09, .10 + S(t * 1.1) * .14, .10 + S(t * .9) * .14, .08, .14, S(t * .7) * .12],
    write: (t) => [-.55, -.68, -1.0, -.92 + S(t * 6) * .04, .22, .18 + S(t * 4.3) * .07, .14, .34, S(t * .3) * .06],
    note: (t) => [-.55, -.70, -1.25, -1.15 + S(t * 7) * .05, .30, .30 + S(t * 4.1) * .06, 0, S(t * .5) > .3 ? .05 : .36, S(t * .35) * .25],
    read: (t) => [-.62, -.62 - up(S(t * .8) - .93) * 3, -1.22, -1.22, .18, .18, .04, .30, S(t * .5) * .08],
    serve: (t) => [-.50, -.74 + S(t * 1.3) * .24, -.95, -.72 + S(t * 1.3 + 1) * .22, .14, .12 + S(t * .9) * .20, .04, .12, S(t * .6) * .26],
    cook: (t) => [-.55, -.78 + S(t * 4.4) * .07, -.85, -.62 + S(t * 4.4 + 1.5) * .09, .10, .12 + S(t * 4.4 + .8) * .10, .08, .24, 0],
    arrange: (t) => [-.75 - up(S(t * .9)) * .85, -.75 - up(-S(t * .9)) * .85, -.55, -.55, .06, .06, .02, .05 - Math.abs(S(t * .9)) * .16, S(t * .9) * .20],
    hammer: (t) => { const k = Math.pow(Math.abs(S(t * 3.1)), 1.6); return [-.72, -.62 - k * .85, -.80, -.62 - k * .55, .20, .12, .12, .22, 0]; },
    fix: (t) => [-.74, -.78, -.80 + S(t * 2.1) * .06, -.72 + S(t * 5) * .08, .20, .20 + S(t * 5) * .06, .16, .26, S(t * .4) * .08],
    examine: (t) => [-.70, -.92 + S(t * .8) * .12, -.55, -.35 + S(t * .8 + 1) * .12, .06, .10 + S(t * .6) * .16, .22, .20, S(t * .5) * .12],
    cut: (t) => [-1.02, -1.08 + S(t * .9) * .08, -.62, -.66 + S(t * 9) * .05, .16, .16 + S(t * .7) * .10, .04, .20, S(t * .6) * .14],
    paint: (t) => [-.55, -1.05 + S(t * 1.4) * .30, -1.20, -.42, .20, .05 + S(t * 1.9) * .18, .03, .02, S(t * 1.4) * .08],
    sweep: (t) => [-.80 + S(t * 2.2) * .16, -.52 + S(t * 2.2) * .16, -.55, -.75, .30 + S(t * 2.2) * .18, .10 - S(t * 2.2) * .18, .14, .26, S(t * 2.2) * .12],
    dig: (t) => { const k = S(t * 2.4); return [-.95 - k * .30, -.62 - k * .30, -.40, -.60, .26, .10, .26 - k * .12, .24, 0]; },
    water: (t) => [-.20, -.62 + S(t * .7) * .10, -.35, -.55, .02, .02 + S(t * .5) * .26, .10, .30, S(t * .5) * .30],
    pick: (t) => [-1.0 - up(S(t * 1.5)) * .35, -1.0 - up(-S(t * 1.5)) * .35, -.35 - up(-S(t * 1.5)) * .7, -.35 - up(S(t * 1.5)) * .7, .10, .10, .30, .16, S(t * 1.5) * .10],
    lift: (t) => { const k = .5 + .5 * S(t * 1.4); return [-.95 + k * .25, -.95 + k * .25, -.30 - k * .75, -.30 - k * .75, .14, .14, .36 * (1 - k), .10, 0]; },
    lay: (t) => { const k = .5 + .5 * S(t * 1.2); return [-.70, -.95 + k * .35, -.75, -.30 - k * .70, .16, .10 + k * .16, .20 - k * .10, .22, 0]; },
    saw: (t) => [-.75, -.55 + S(t * 6) * .30, -.45, -.75 - S(t * 6) * .35, .10, .06, .26, .20, 0],
    guitar: (t) => [-.62, -.26, -1.35, -1.32 + S(t * 8) * .12, -.10, .42, 0, .14 + S(t * 4) * .03, S(t * 1.0) * .14],
    guide: (t) => { const k = up(S(t * .7)); return [-.30, -.35 - k * .75, -.90, -.80 + k * .50, .22, .16 - k * .50, 0, 0, S(t * .7) * .32]; },
    deal: (t) => { const k = up(S(t * 2.2)); return [-.62, -.62 - k * .35, -1.05, -1.0 + k * .60, .24, .24 + S(t * .55) * .30 * k, .06, .20, S(t * .55) * .25]; },
    act: (t) => { const k = S(t * .8); return [-.55 - up(k) * .9, -.55 - up(-k) * .9, -.55, -.55, -.35 * up(k), -.35 * up(-k), 0, -.08, k * .40]; },
    dance: (t) => { const k = S(t * 2.0); return [-1.35 - k * .75, -1.35 + k * .75, -.75 + k * .35, -.75 - k * .35, -.30, -.30, S(t * 4) * .04, -.04, k * .30]; },
    pray: () => [-.62, -.62, -1.52, -1.52, .36, .36, .04, .28, 0],
    look: (t) => [-.55, -1.05, -1.0, -1.35, .16, .16, .10, -.06, S(t * .2) * .05],
    row: (t) => { const p = S(t * 2.6), q = Math.cos(t * 2.6); return [-1.0 - .28 * p, -1.0 - .28 * p, -.75 + .6 * p, -.75 + .6 * p, .1, .1, .10 + .24 * p, -.10 - .1 * p, S(t * .3) * .16 + q * .02]; },
    drive: (t) => [-.86, -.86, -.52, -.52, .02, .02, .02, .02, S(t * .33) * .2], ride: (t) => [-1.02, -1.02, -.30, -.30, .12, .12, .16, -.10, S(t * .3) * .16], pedal: (t) => [-1.0, -1.0, -.24, -.24, .08, .08, .20, -.14, S(t * .3) * .16],
    sit: (t) => { // hands on the lap; now and then they fold, one goes to the chin or the hair, or points something out
      const n = Math.floor(t / 8), u = t - n * 8, e = Math.min(1, u / .9, (8 - u) / .9), k = e * e * (3 - 2 * e), h = Math.abs(S(n * 12.9898) * 43758.5) % 1, lap = [-.16, -.18, -.80, -.84, .04, .05, .02, .02 + S(t * .4) * .04, S(t * .33) * .26];
      const to = h < .42 ? lap : h < .62 ? [-.26, -.28, -.98, -1.0, .44, .46, .04, .10, S(t * .3) * .12] : h < .76 ? [-.24, -.62, -.90, -1.98, .30, .30, .06, .06, .14 + S(t * .3) * .12] : h < .88 ? [-.16, -.55 - S(t * 2.2) * .05, -.80, -1.05 + S(t * 1.7) * .22, .04, -.10, 0, 0, .42] : [-.16, -1.15, -.80, -1.95 + S(t * 3.1) * .05, .04, .26, .02, .12, -.10];
      return lap.map((v, i) => v + (to[i] - v) * k); },
    sip: (t) => { const k = Math.min(1, up(S(t * .55)) * 2.2) ** 2; return [-.45, -.55 - k * .28, -.75, -.70 - k * 1.25, .16, .12 + k * .16, .05, .10 - k * .16, S(t * .3) * .25]; },
    play: (t) => [-.95, -.95, -.62, -.62, .10 + up(S(t * 6)) * .24, .10 + up(S(t * 6)) * .24, 0, .04, S(t * 1.5) * .20]
  };
  // What they hold: [colour, shape, x, y, z, size x, y, z, turn x, z]; measured from the hand
  const BOX = new THREE.BoxGeometry(1, 1, 1), ROD = new THREE.CylinderGeometry(1, 1, 1, 10), TINT = { wood: 0x8a5a33, iron: 0x59616b, pale: 0xe9e4d8, ink: 0x1b2a4a, red: 0xb4362c, green: 0x3f7f4a, straw: 0xc9a24a, brick: 0xa8482c, brass: 0xc9973b };
  const pole = [['wood', ROD, 0, -.06, 0, .0055, .56, .0055]], HOLD = {
    hammer: [['wood', ROD, 0, 0, .045, .0055, .13, .0055, 1.57], ['iron', BOX, 0, -.004, .108, .020, .052, .022]],
    lay: [['brick', BOX, 0, -.012, .030, .040, .030, .080]], saw: [['wood', BOX, 0, 0, .015, .012, .040, .030], ['iron', BOX, 0, -.012, .110, .003, .034, .170]],
    write: [['ink', ROD, 0, -.006, .018, .0024, .062, .0024, 2.3]], fix: [['red', ROD, 0, 0, .020, .0075, .045, .0075, 1.57], ['iron', ROD, 0, 0, .066, .0026, .055, .0026, 1.57]],
    paint: [['wood', ROD, 0, 0, .040, .0032, .110, .0032, 1.57], ['red', ROD, 0, 0, .100, .0050, .018, .0050, 1.57]], cut: [['iron', BOX, 0, 0, .040, .0040, .0060, .066], ['iron', BOX, .006, .004, .040, .0035, .0050, .066, .16]],
    cook: [['wood', ROD, 0, -.030, .030, .0040, .120, .0040, 1.0], ['wood', BALL2(), 0, -.064, .084, .0140, .0080, .0170]], serve: [['pale', ROD, 0, .010, .020, .0190, .036, .0190]], sip: [['pale', ROD, 0, .010, .020, .0160, .032, .0160]],
    deal: [['pale', BOX, 0, 0, .030, .034, .002, .050]], examine: [['brass', ROD, 0, 0, .030, .0130, .008, .0130, 1.57]],
    water: [['green', ROD, 0, -.055, .010, .034, .065, .034], ['green', ROD, 0, -.050, .070, .0060, .090, .0060, .9], ['green', BOX, 0, -.010, .010, .008, .030, .050]], lift: [['wood', BOX, -.050, -.010, .035, .150, .080, .090]],
    sweep: [...pole, ['straw', BOX, 0, -.355, 0, .100, .060, .026]], dig: [...pole, ['iron', BOX, 0, -.335, .030, .070, .012, .062]], pick: [['red', BALL2(), 0, -.006, .014, .0130, .0130, .0130]]
  }, LEFT = { note: [['wood', BOX, .010, -.004, .030, .086, .005, .110], ['pale', BOX, .010, .000, .030, .074, .004, .096]], read: [['ink', BOX, .040, -.004, .030, .118, .006, .084], ['pale', BOX, .040, .001, .030, .108, .007, .076]], paint: [['wood', ROD, .010, 0, .035, .046, .005, .036], ['red', BALL2(), 0, .005, .045, .008, .004, .008], ['ink', BALL2(), .022, .005, .030, .008, .004, .008]] };
  const FRONT = { guitar: [['wood', ROD, -.050, .455, .098, .074, .034, .060, 1.57], ['straw', ROD, .012, .468, .098, .054, .034, .046, 1.57], ['ink', ROD, -.030, .460, .117, .018, .002, .018, 1.57], ['ink', BOX, .130, .505, .102, .210, .014, .010, 0, .33], ['wood', BOX, .238, .543, .102, .042, .022, .010, 0, .33]] };
  function BALL2() { return SMALL; }
  let tints = null;
  function tool(kind, list) {
    tints = tints || Object.fromEntries(Object.entries(TINT).map(([k, v]) => [k, new THREE.Color(v)])); tints.shirt = tints.wood;
    const m = meshOf(cached('tool' + kind, () => { const b = new Maker(false); for (const [c, g, x, y, z, sx, sy, sz, rx = 0, rz = 0] of list) b.solid(c, K.SLICK, g, x, y, z, sx, sy, sz, rx, 0, rz, .55); return b.done(); }), tints, 0); m.castShadow = false; return m;
  }
  function hold(r, job) { // puts the right tool in their hand, and takes the last one away
    if (r.holds === job) return; for (const m of r.tools || []) m.parent.remove(m); r.holds = job; r.tools = []; if (!job) return;
    const put = (at, key, list, x, y, z) => { const m = tool(key, list); m.position.set(x, y, z); at.add(m); r.tools.push(m); return m; };
    r.stick = null; if (HOLD[job]) { const m = put(r.elbows[1], job, HOLD[job], .004, -.128, .016); if (job === 'sweep' || job === 'dig') r.stick = m; }
    if (LEFT[job]) put(r.elbows[0], 'l' + job, LEFT[job], -.004, -.128, .016); if (FRONT[job]) put(r.body, 'f' + job, FRONT[job], 0, 0, 0);
  }
  function bend(r, a) { // from the hips
    if (Math.abs(a - (r.bent || 0)) < .001) return; r.bent = a; const c = Math.cos(a), s = Math.sin(a), g = r.g, y = HIP + .02;
    r.body.rotation.x = a; r.body.position.set(0, y - y * c, -y * s); for (const i of [0, 1]) { g.children[i].position.y = y + (.625 - y) * c; g.children[i].position.z = (.625 - y) * s; } r.head.position.set(0, y + (.690 - y) * c + .010 * s, (.690 - y) * s - .010 * c); r.hips.position.y = HIP; r.dy = 0;
  }
  const GAIT_H = [28, 24, 16, 7, -2, -10, -7, 8, 23, 30], GAIT_K = [4, 16, 15, 9, 6, 12, 34, 60, 50, 20]; // hip and knee through one step cycle, in degrees: heel strike, load, push off, swing
  const gait = (A, p) => { const x = (p - Math.floor(p)) * 10, i = Math.floor(x), t = x - i, a = A[(i + 9) % 10], b = A[i % 10], c = A[(i + 1) % 10], d = A[(i + 2) % 10]; return (b + .5 * t * (c - a + t * (2 * a - 5 * b + 4 * c - d + t * (3 * (b - c) + d - a)))) * .01745; };
  function carry(r, y) { const d = y - (r.dy || 0); if (!d) return; r.dy = y; r.body.position.y += d; r.hips.position.y += d; r.head.position.y += d; r.g.children[0].position.y += d; r.g.children[1].position.y += d; } // the whole weight rides on the legs
  const reachDown = (f, k) => -KNEE * Math.cos(f) + (HIP + KNEE) * Math.cos(f - k) + .05 * Math.max(0, Math.sin(k - f));
  function stride(r, t, moved, long) {
    const g = r.g, w = r.amp, L = Math.max(.60 * (.45 + .55 * long), (r.v || 0) / 1.9), big = Math.min(1.4, Math.max(.5, L / .60)) * long; r.way = (r.way || r.seed) + Math.min(moved, .5) / L;
    const slow = S(t * .17 + r.seed * 3), on = Math.max(-1, Math.min(1, slow * 2.2)), F = [], N = []; // standing still, the weight passes from one leg to the other
    for (const i of [0, 1]) { const q = r.way + i * .5, free = Math.max(0, i ? on : -on) * (1 - w) * long, f = gait(GAIT_H, q) * big * w + free * .16, n = gait(GAIT_K, q) * (.35 + .65 * big) * w + free * .26 + .03; F.push(f); N.push(n); r.legs[i].rotation.set(-f, free * (i ? .18 : -.18), (i ? 1 : -1) * free * .035); r.knees[i].rotation.set(n, 0, 0); }
    carry(r, Math.max(reachDown(F[0], N[0]), reachDown(F[1], N[1])) - HIP); const beat = Math.sin(r.way * 6.2832 + .6);
    r.hips.rotation.set(0, -beat * .07 * w * long, beat * .030 * w + on * .030 * (1 - w)); r.body.rotation.y = beat * .075 * w; r.body.rotation.z = -beat * .012 * w - on * .014 * (1 - w); r.body.scale.z = 1 + (S(t * 1.5 + r.seed) * .5 + .5) * .012;
    if (w > .02) for (const i of [0, 1]) { const a = g.children[i].rotation, s = gait(GAIT_H, r.way + i * .5 - .03) * .85 * Math.min(1.2, big / long) - .10; a.x += ((s > 0 ? s * .8 : s) - a.x) * w; }
    return Math.abs(F[0] - F[1]) * .5;
  }
  const g0 = (r) => r.g.userData.chair;
  function atWork(r, job, t) {
    // Nobody works without stopping: every ten seconds or so the hands rest and they look up, each at their own moment
    const own = t + r.seed * 7, w0 = own % (11 + r.seed), away = job === 'sit' || job === 'sip' || job === 'drive' || job === 'row' || job === 'ride' || job === 'pedal' || job === 'dance' || job === 'guitar' ? 0 : Math.max(0, Math.min(1, w0 / .7, (2.6 - w0) / .7)), ease = away * away * (3 - 2 * away), a = JOB[job](own), side = S(Math.floor(own / (11 + r.seed)) * 2.3 + r.seed) > 0 ? 1 : -1;
    const calm = g0(r) ? [-.55, -.55, -.75, -.75, .16, .16, .02, -.02, side * .5] : [-.30, -.40, -.70, -.85, .10, .12, -.02, -.04, side * .5];
    const [la, ra, le, re, li, ri, lean, nod, look] = a.map((v, i) => v + (calm[i] - v) * ease), g = r.g, k = r.eased = Math.min(1, (r.eased || 0) + .06), L = g.children[0], R = g.children[1];
    L.rotation.set(la * k, 0, li * k); R.rotation.set(ra * k, 0, -ri * k); r.elbows[0].rotation.x = -.16 + (le + .16) * k; r.elbows[1].rotation.x = -.16 + (re + .16) * k; bend(r, lean * k); r.nod = nod * k; r.look2 = look * k;
    if (r.stick) { r.stick.rotation.x = -(ra + re) * k + .42; }
    if (g.userData.chair) { r.legs.forEach((l, i) => { l.rotation.set(-1.46, (i ? 1 : -1) * .07, 0); r.knees[i].rotation.set(1.40, 0, 0); if (job === 'ride') { l.rotation.set(-1.12, (i ? 1 : -1) * .1, (i ? 1 : -1) * .22); r.knees[i].rotation.x = 1.5; } else if (job === 'pedal') { const p = t * 5.5 * (r.amp > .1 ? 1 : 0) + i * Math.PI; l.rotation.set(-1.0 + S(p) * .34, 0, (i ? 1 : -1) * .1); r.knees[i].rotation.x = 1.15 - Math.cos(p) * .32; } }); r.hips.rotation.set(0, 0, 0); if (r.cloth) r.cloth.forEach((m) => { m.visible = false; }); }
    else { const w = job === 'dance' ? S(t * 4 + r.seed) : 0; r.legs[0].rotation.set(-.05 - up(w) * .5, 0, -.05); r.legs[1].rotation.set(.04 - up(-w) * .5, 0, .05); r.knees[0].rotation.set(.05 + up(w) * .8, 0, 0); r.knees[1].rotation.set(.04 + up(-w) * .8, 0, 0); r.hips.rotation.set(0, 0, job === 'dance' ? S(t * 2 + r.seed) * .08 : S(t * .37 + r.seed) * .035); }
  }
  // The hands themselves: [fingers closed, taps per second, forearm turned palm down, wrist] for the left and the right
  const FIST = { type: [[.30, 9, 1.35, -.25], [.30, 11, 1.35, -.25]], piano: [[.25, 7, 1.35, -.2], [.25, 8, 1.35, -.2]], write: [[.15, 0, 1.2, 0], [.72, 0, 0, .15]], note: [[.55, 0, 0, 0], [.72, 0, 0, .15]], read: [[.55, 0, 0, 0], [.35, 0, .3, 0]], sit: [[.20, 0, 1.25, .1], [.20, 0, 1.25, .1]], drive: [[.90, 0, .35, 0], [.90, 0, .35, 0]], ride: [[.92, 0, 1.0, -.2], [.92, 0, 1.0, -.2]], pedal: [[.92, 0, 1.0, -.2], [.92, 0, 1.0, -.2]], pray: [[0, 0, 0, -.25], [0, 0, 0, -.25]], guitar: [[.70, 5, 0, 0], [.35, 7, .5, .2]], dance: [[.10, 1.3, .6, -.4], [.10, 1.1, .6, -.4]], act: [[.10, .8, .4, -.3], [.10, .7, .4, -.3]], guide: [[.35, 0, .4, 0], [.06, 0, .2, -.25]], play: [[.1, 3, .2, -.1], [.1, 3, .2, -.1]], look: [[.3, 0, .2, 0], [.1, 0, .9, 0]], arrange: [[.5, 1.5, .4, 0], [.5, 1.7, .4, 0]], lift: [[.7, 0, 0, 0], [.7, 0, 0, 0]], examine: [[.35, 2, .4, 0], [.6, 0, 0, 0]], sip: [[.25, 0, 1.2, 0], [.80, 0, 0, 0]] }, HELD = [[.60, 0, 0, 0], [.90, 0, 0, 0]];
  function fingers(r, t, dt, job, sitting, talk) {
    const P = r.palms; if (!P) return; r.fists = r.fists || [[.2, .2, .2, 0, 0], [.2, .2, .2, 0, 0]]; const K = Math.min(1, dt * 7), sd = r.seed;
    for (const i of [0, 1]) {
      if (!P[i]) continue; const s = i ? 1 : -1, slow = S(t * .47 + sd + i * 2.1) * .5 + S(t * .29 + sd * 2 + i) * .5, f = job ? (FIST[job] || HELD)[i] : sitting ? FIST.sit[i] : null; let c, tap = 0, tw, w;
      if (f) { [c, tap, tw, w] = f; c += slow * .06; w += slow * .05; if ((job === 'sit' || sitting) && S(t * .21 + sd * 1.7 + i * 3) > .72) tap = 2.6; } // the fingers drum for a while
      else { const a = r.amp; c = .24 + slow * .09 + a * .10; tw = .22 + a * .12; w = S((r.way || 0) * 6.2832 + i * Math.PI) * .22 * a + slow * .07; if (!a && S(t * .17 + sd + i * 1.3) > .8) tap = .55; }
      if (talk && !(job && HOLD[job])) { const g = S(t * 2.3 + sd + i) * .5 + S(t * 3.7 + i * 2) * .5; c = .14 + .20 * up(g); w = -.25 * g; tw = .45; tap = 0; }
      const one = tap ? up(S(t * tap * 3.1 + i * 1.4)) * .22 : 0, two = tap ? up(S(t * tap * 3.1 - 1.2 + i * 1.4)) * .22 : 0, H = r.fists[i], to = [c * .92 - one + (tap ? .1 : 0), c * 1.05 - two + (tap ? .1 : 0), c * .9, w, tw];
      for (let k = 0; k < 5; k++) H[k] += (to[k] - H[k]) * (k < 2 && tap ? Math.min(1, dt * 16) : K); for (let k = 0; k < 4; k++) P[i].morphTargetInfluences[k] = H[k]; r.elbows[i].rotation.y = -s * H[4];
    }
  }
  function rest(r) { if (!r.eased) return; r.eased = 0; bend(r, 0); hold(r, null); r.nod = r.look2 = 0; r.g.children[0].rotation.z = -.075; r.g.children[1].rotation.z = .075; }

  // Lying down as people really do: one arm on the belly, one beside the head or the body, a knee bent, the head turned to a side, slow breath, a blanket
  const QUILT = [0x7d9cc0, 0xc98f9a, 0x8fb08a, 0xd9b77a, 0x9a8fc0, 0xc7c0b2, 0x6fa3a6, 0xb87f63];
  function quilt(r) {
    const W = 13, L = 17, geo = new THREE.PlaneGeometry(1, 1, W - 1, L - 1), p = geo.attributes.position, sd = r.seed;
    for (let j = 0; j < L; j++) for (let i = 0; i < W; i++) { const u = i / (W - 1) * 2 - 1, v = j / (L - 1), y = .54 - v * .60, x = u * (.205 + .02 * S(v * 9 + sd)), q = Math.abs(x), hug = Math.sqrt(Math.max(0, 1 - (q / .165) ** 2)), knee = Math.exp(-(((v - .55) / .13) ** 2)) * ((x > 0) === (S(sd * 3) > 0) ? .105 : .03), feet = Math.exp(-(((v - .93) / .10) ** 2)) * .085 * Math.sqrt(hug), valley = .018 * hug * Math.exp(-((x / .022) ** 2)) * v; p.setXYZ(j * W + i, x, y, .096 * hug + knee * hug + feet - valley - .035 * Math.max(0, (q - .15) / .06) + .0035 * S(x * 70 + v * 21 + sd) + .003 * S(v * 60 + x * 17)); }
    geo.computeVertexNormals(); const m = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ color: QUILT[Math.floor(sd * 7) % QUILT.length], roughness: .95, side: THREE.DoubleSide })); m.castShadow = m.receiveShadow = true; r.g.add(m);
    const fold = new THREE.Mesh(new THREE.CapsuleGeometry(.021, .27, 4, 10), new THREE.MeshStandardMaterial({ color: 0xf1ece2, roughness: .95 })); fold.rotation.z = Math.PI / 2; fold.scale.set(1, 1, .7); fold.position.set(0, .540, .080); m.add(fold); return m;
  }
  function asleepPose(r, t, near) {
    const sun = !r.o.asleep, side = S(r.seed * 3) > 0 ? 1 : -1, a = r.g.children, br = S(t * 1.25 + r.seed) * .5 + .5; r.flat = true; rest(r); hold(r, null);
    if (!sun && near) { r.quilt = r.quilt || quilt(r); r.quilt.visible = true; r.quilt.scale.set(1, 1, 1 + br * .07); } else if (r.quilt) r.quilt.visible = false;
    const up_ = side > 0 ? 1 : 0, low = 1 - up_, out = (i) => (i ? 1 : -1);
    if (sun) for (const i of [0, 1]) { a[i].rotation.set(-2.75, 0, out(i) * .42); r.elbows[i].rotation.set(-.2, 0, out(i) * -1.75); } // hands behind the head, in the sun
    else { a[up_].rotation.set(-.42, 0, out(up_) * .22); r.elbows[up_].rotation.set(-.55, 0, out(up_) * -1.15); a[low].rotation.set(-.06, 0, out(low) * .30); r.elbows[low].rotation.set(-.30, 0, out(low) * -.12); }
    const robe = r.cloth && r.cloth.length || r.skirt; r.legs[up_].rotation.set(robe ? -.10 : sun ? -.85 : -.38, 0, out(up_) * (sun || robe ? .06 : .20)); r.knees[up_].rotation.set(robe ? .16 : sun ? 1.6 : .62, 0, 0); r.legs[low].rotation.set(-.03, 0, out(low) * .07); r.knees[low].rotation.set(.06, 0, 0); r.hips.rotation.set(0, 0, 0);
    r.head.rotation.set(sun ? .12 : .10, side * (sun ? .12 : .48), side * .06); r.body.scale.set(1, 1, 1 + br * .035);
  }

  function pose(r, t, near) { // t in seconds
    const g = r.g, p = g.position, moved = Math.hypot(p.x - r.last.x, p.z - r.last.z); r.last.copy(p); const dt = Math.max(.004, Math.min(.2, t - (r.tick || t - .016))); r.tick = t; r.v = (r.v || 0) + ((moved < 2 ? moved / dt : 0) - (r.v || 0)) * Math.min(1, dt * 7); r.amp += (clamp((r.v - .08) * 5, 0, 1) - r.amp) * Math.min(1, dt * 8);
    const arm = g.children[0], sw = arm ? arm.rotation.x : 0, d = sw - r.swing, sitting = g.userData.sitting; r.swing = sw; if (!r.legs[0]) return;
    const job = r.o && !r.o.asleep && !r.o.stayWithCreator && JOB[g.userData.job] ? g.userData.job : null; if (!job) rest(r);
    if (r.cloth) r.cloth.forEach((m) => { if (sitting) m.visible = false; });
    const flat = r.o && (r.o.asleep || r.o.lying); if (!flat && r.flat) { r.flat = false; if (r.quilt) r.quilt.visible = false; r.body.rotation.set(0, 0, 0); r.body.scale.set(1, 1, 1); for (const i of [0, 1]) { g.children[i].rotation.set(0, 0, i ? .075 : -.075); r.legs[i].rotation.set(0, 0, 0); r.knees[i].rotation.set(0, 0, 0); } }
    if ((flat || sitting || job) && r.cloth) r.cloth.forEach((m) => { const a = r.skirt ? 1.15 : 1.06; m.scale.set(a, 1, a); });
    if (flat || job || sitting) { if (r.dy) carry(r, 0); r.body.rotation.y = r.body.rotation.z = 0; r.hips.rotation.y = 0; }
    if (flat) asleepPose(r, t, near); else if (job) { atWork(r, job, t); hold(r, near ? job : null); }
    else if (sitting) r.onMat = true, r.legs.forEach((l, i) => { const A = g.children[i].rotation; A.set(-.34 + S(t * .5 + r.seed + i) * .02, 0, (i ? 1 : -1) * .26); const s = i ? 1 : -1; l.rotation.set(-1.46, s * .80, 0); r.knees[i].rotation.set(0, 0, s * -2.05); });
    else {
      const long = r.look.wear === 'saree' || r.look.wear === 'lungi' ? .45 : r.cloth && r.cloth.length || r.skirt ? .7 : 1, k = stride(r, t, moved, long); const open = 1 + Math.abs(k) * 1.25; if (r.cloth) r.cloth.forEach((m) => { const a = r.skirt ? 1.15 : 1.06; m.scale.set(a, 1, a * open); }); if (r.skirt) r.skirt.scale.set(1.10, 1, .80 * open);
    }
    if (r.onMat && !sitting) { r.onMat = false; g.children[0].rotation.z = -.075; g.children[1].rotation.z = .075; }
    const says = g.userData.talking && !flat; r.says = (r.says || 0) + ((says && !job ? 1 : 0) - (r.says || 0)) * Math.min(1, dt * 4);
    if (!job && !flat) r.elbows.forEach((e, i) => { const q = g.children[i].rotation, a = q.x, v = r.says * (.35 + .65 * up(S(t * .9 + i * 2.4 + r.seed))); if (v > .01) q.x = a * (1 - v) + (-.34 + S(t * 2.1 + i * 1.9) * .10) * v; e.rotation.x = -.16 - Math.max(0, -q.x) * .9 - r.amp * .18 - v * (.72 + S(t * 2.7 + i * 2.2 + r.seed) * .26); if (sitting && v < .5) e.rotation.x = -.62; });
    if (near && !flat) fingers(r, t, dt, job, sitting, says); else if (flat) r.elbows.forEach((e) => { e.rotation.y = 0; });
    if (!near || !r.lids) return;
    const asleep = r.o && r.o.asleep, talk = g.userData.talking && !asleep, b = (t + r.blink) % 3.9, shut = asleep || r.o && r.o.lying && S(t * .11 + r.seed) > -.2 ? 1 : b < .16 ? Math.sin(b / .16 * Math.PI) : 0; r.lids.rotation.x = shut * .66; const squint = r.mus && r.face ? feelings(r, t, talk, asleep) : null, open = talk ? clamp((window.VyomaVoiceLevel ? window.VyomaVoiceLevel(t) : 0), 0, 1) : 0; if (squint) wear(r, open, Math.max(shut, .20 + squint[0] * .16 - squint[2] * .18), squint); else if (r.lidPts && r.face) blink(r, shut);
    { const e = r.o && r.o.glance; let to = 0; if (e && !job && performance.now() < e.until && r.o.worldMesh) { to = Math.atan2(e.of.x - r.o.x, e.of.z - r.o.z) - r.o.worldMesh.rotation.y; to = clamp(Math.atan2(Math.sin(to), Math.cos(to)), -1.05, 1.05); } r.turned = (r.turned || 0) + (to - (r.turned || 0)) * .08; } // they turn the head to what has caught their eye
    const s = r.seed; if (!flat) r.head.rotation.set(asleep ? 0 : (r.nod || 0) + Math.sin(t * .7 + s) * .025 + (talk ? Math.sin(t * 5.1 + s) * .035 : 0), asleep ? 0 : (r.look2 || 0) + r.turned + Math.sin(t * .43 + s * 2) * .07, asleep ? 0 : Math.sin(t * .31 + s) * .02);
    if (r.neck && r.face) bendNeck(r);
    if (!squint) mouth(r, talk ? clamp((window.VyomaVoiceLevel ? window.VyomaVoiceLevel(t) : 0), 0, 1) : 0);
  }
  return { dress, detail, pose, prepare, LOOK };
};
