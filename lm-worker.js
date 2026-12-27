// Trains the citizens' own language models beside the page, so the city stays smooth. A model reads the last letters and learns to tell the next one:
// letters -> small vectors -> one layer of neurons -> a chance for each letter. The same idea as the big ones, very much smaller.
'use strict';
const SIGNS = "abcdefghijklmnopqrstuvwxyz .,'-", V = SIGNS.length, D = 12, models = {};
const clean = (t) => t.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[’`]/g, "'").replace(/[^a-z.,' -]+/g, ' ').replace(/\s+/g, ' ').trim();
const count = (m) => m.p.reduce((s, a) => s + a.length, 0);
function fresh(ctx, hid) { const r = (n, s) => Float32Array.from({ length: n }, () => (Math.random() + Math.random() - 1) * s); return ready({ ctx, hid, steps: 0, p: [r(V * D, .5), r(hid * ctx * D, 1.2 / Math.sqrt(ctx * D)), new Float32Array(hid), r(V * hid, .5 / Math.sqrt(hid)), new Float32Array(V)] }); }
function ready(m) { m.g = m.p.map((a) => new Float32Array(a.length)); m.m = m.p.map((a) => new Float32Array(a.length)); m.v = m.p.map((a) => new Float32Array(a.length)); m.t = 0; m.x = new Float32Array(m.ctx * D); m.h = new Float32Array(m.hid); m.o = new Float32Array(V); m.dx = new Float32Array(m.ctx * D); return m; }
function look(m, s, at) { // the chance of every letter after place `at`
  const [E, W, B, U, C] = m.p, { ctx, hid, x, h, o } = m, N = ctx * D;
  for (let c = 0; c < ctx; c++) { const k = (at - ctx + c < 0 ? 26 : s[at - ctx + c]) * D; for (let d = 0; d < D; d++) x[c * D + d] = E[k + d]; }
  for (let j = 0; j < hid; j++) { let a = B[j]; const q = j * N; for (let i = 0; i < N; i++) a += W[q + i] * x[i]; h[j] = Math.tanh(a); }
  let top = -1e9; for (let k = 0; k < V; k++) { let a = C[k]; const q = k * hid; for (let j = 0; j < hid; j++) a += U[q + j] * h[j]; o[k] = a; if (a > top) top = a; }
  let sum = 0; for (let k = 0; k < V; k++) sum += (o[k] = Math.exp(o[k] - top)); for (let k = 0; k < V; k++) o[k] /= sum;
}
function step(m, s, size, rate) {
  const [gE, gW, gB, gU, gC] = m.g, [, W, , U] = m.p, { ctx, hid, x, h, o, dx } = m, N = ctx * D; for (const g of m.g) g.fill(0);
  for (let n = 0; n < size; n++) {
    const at = Math.floor(Math.random() * s.length); look(m, s, at); o[s[at]] -= 1; dx.fill(0);
    for (let k = 0; k < V; k++) { gC[k] += o[k]; const q = k * hid, e = o[k]; for (let j = 0; j < hid; j++) gU[q + j] += e * h[j]; }
    for (let j = 0; j < hid; j++) { let e = 0; for (let k = 0; k < V; k++) e += o[k] * U[k * hid + j]; e *= 1 - h[j] * h[j]; gB[j] += e; const q = j * N; for (let i = 0; i < N; i++) { gW[q + i] += e * x[i]; dx[i] += e * W[q + i]; } }
    for (let c = 0; c < ctx; c++) { const k = (at - ctx + c < 0 ? 26 : s[at - ctx + c]) * D; for (let d = 0; d < D; d++) gE[k + d] += dx[c * D + d]; }
  }
  m.t++; m.steps++; const a = 1 - Math.pow(.9, m.t), b = 1 - Math.pow(.999, m.t);
  m.p.forEach((p, i) => { const g = m.g[i], mo = m.m[i], v = m.v[i]; for (let k = 0; k < p.length; k++) { const e = g[k] / size + p[k] * 1e-4; mo[k] = .9 * mo[k] + .1 * e; v[k] = .999 * v[k] + .001 * e * e; p[k] -= rate * (mo[k] / a) / (Math.sqrt(v[k] / b) + 1e-8); } });
}
function exam(m, s) { let loss = 0, right = 0; const n = Math.min(s.length, 1200), hop = s.length / n; for (let i = 0; i < n; i++) { const at = Math.floor(i * hop); look(m, s, at); loss -= Math.log(m.o[s[at]] + 1e-9); let best = 0; for (let k = 1; k < V; k++) if (m.o[k] > m.o[best]) best = k; if (best === s[at]) right++; } return [loss / n, right / n]; }
function write(m, start, n) { const s = [...clean(start), ' '].map((c) => SIGNS.indexOf(c)); if (start.length === 0) s.length = 0; for (let i = 0; i < n; i++) { look(m, s, s.length); let sum = 0; const w = Array.from(m.o, (v) => { const q = Math.pow(v, 1.7); sum += q; return q; }); let r = Math.random() * sum, k = 0; while (k < V - 1 && (r -= w[k]) > 0) k++; s.push(k); if (i > n * .7 && SIGNS[k] === '.') break; } return s.map((k) => SIGNS[k]).join(''); }
function wider(m, hid) { // more neurons: what was learned stays, the new ones start almost silent
  const N = m.ctx * D, n = fresh(m.ctx, hid); n.steps = m.steps; n.p[0].set(m.p[0]); n.p[1].set(m.p[1]); n.p[2].set(m.p[2]); n.p[4].set(m.p[4]); for (let k = 0; k < V; k++) for (let j = 0; j < hid; j++) n.p[3][k * hid + j] = j < m.hid ? m.p[3][k * m.hid + j] : n.p[3][k * hid + j] * .05; return n;
}
const pack = (m) => ({ ctx: m.ctx, hid: m.hid, steps: m.steps, p: m.p.map((a) => { let top = 1e-6; for (const v of a) if (Math.abs(v) > top) top = Math.abs(v); return { top, w: Int16Array.from(a, (v) => Math.round(v / top * 32767)) }; }) });
function unpack(s) { const want = [V * D, s.hid * s.ctx * D, s.hid, V * s.hid, V]; if (!Array.isArray(s.p) || s.p.length !== 5 || s.p.some((a, i) => !a.w || a.w.length !== want[i] || !Number.isFinite(a.top))) return null; return ready({ ctx: s.ctx, hid: s.hid, steps: s.steps, p: s.p.map((a) => Float32Array.from(a.w, (v) => v / 32767 * a.top)) }); }
onmessage = ({ data: d }) => {
  let m = models[d.name] || (d.saved && unpack(d.saved)) || fresh(d.ctx, d.hid); if (d.hid > m.hid) m = wider(m, d.hid); models[d.name] = m;
  // every tenth sentence is kept for the exam and never learned from; always the same ones
  const learn = [], test = []; for (const t of d.lines) { const c = clean(t); if (c.length < 12) continue; let h = 7; for (const x of c) h = (h * 31 + x.charCodeAt(0)) >>> 0; (h % 10 === 0 ? test : learn).push(c); }
  const code = (l) => Uint8Array.from([...l.join(' ')].map((c) => SIGNS.indexOf(c))), s = code(learn), q = code(test.length ? test : learn.slice(0, 3)); if (s.length < 200) { postMessage({ id: d.id, error: true }); return; }
  const often = new Array(V).fill(0); for (const k of s) often[k]++; const common = often.indexOf(Math.max(...often)); let blind = 0; for (const k of q) if (k === common) blind++;
  const before = exam(m, q), was = m.p.map((a) => a.slice()), end = performance.now() + d.ms; let n = 0; while (performance.now() < end) { step(m, s, 24, m.steps < 1500 ? .004 : m.steps < 6000 ? .002 : .0008); n++; }
  let after = exam(m, q); if (m.steps > 800 && after[0] > before[0] * 1.01) { m.p = was; ready(m); after = before; } // learned by heart instead of understood: undo
  postMessage({ id: d.id, name: d.name, numbers: count(m), hid: m.hid, steps: m.steps, before: before[1], right: after[1], loss: after[0], was: before[0], blind: blind / q.length, letters: s.length, sample: write(m, d.start || 'vyoma is', 90), saved: pack(m) });
};
