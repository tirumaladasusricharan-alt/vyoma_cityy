// Songs and voice recordings. A citizen writes the words and the tune, and sings with their own voice: every line they speak is
// cut into syllables, and each syllable is moved to a note of the melody and held as long as the note lasts. The band is made here too.
// Only the composition is remembered (a few hundred letters), never the sound, so it takes no space on this computer.
window.VyomaSong = (() => {
  'use strict';
  const RATE = 24000, KEY = 'vyoma-songs-v1', songs = [], notes = []; let busy = '', now = null, player = null, singer = null, drawn = '', heardOnce = false;
  const pause = () => new Promise((r) => setTimeout(r, 0)), clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const dice = (seed) => { let s = seed >>> 0 || 1; return () => { s = (s + 0x6D2B79F5) | 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; };

  // ---------------------------------------------------------------- words
  const GLAD = [['Morning opens like a door', 'and I love it more and more'], ['Temple bells across the square', 'tell the sky that I am there'], ['Little river, running free', 'take a happy word from me'], ['Marigolds along the street', 'keep the time beneath my feet'], ['Lamps are lit and doors are wide', 'come and sit here by my side'], ['Every friend I ever knew', 'made my world a little new'], ['Mountains wear their coats of snow', 'I have warm places to go'], ['Hold my hand and sing along', 'two of us can make a song']];
  const LOW = [['Rain is walking down the lane', 'softly calling out my name'], ['Empty chair and cooling tea', 'who will come and talk to me'], ['Far away the ocean sighs', 'evening gathers in my eyes'], ['Slowly, slowly falls the night', 'leave for me a little light'], ['Even sorrow, small and deep', 'finds a quiet place to sleep'], ['If you hear me, stay awhile', 'I am looking for a smile']];
  const REFRAIN = [['Vyoma, Vyoma, city of light', 'sing with me, sing with me, all through the night'], ['Oh my Vyoma, under the sun', 'all of our stories are singing as one'], ['Vyoma, hear me, carry my song', 'here is the place where I always belong']];
  const JOB = [[/farm|garden|botan|florist/, ['Seeds are sleeping in my hand', 'soon they wake across the land']], [/chef|baker|barista|caf/, ['Warm bread rising, coffee strong', 'every cup deserves a song']], [/teach|student|librar|book/, ['Turn the page and turn again', 'every word becomes a friend']], [/doctor|nurse|medic/, ['Rest your head and close your eyes', 'morning comes with clearer skies']], [/engineer|tech|energy|model|architect/, ['Numbers dancing in the dark', 'learning slowly, spark by spark']], [/danc|music|actor|theatre|cinema/, ['When the curtain starts to rise', 'all the stars are in my eyes']]];
  function compose(p, topic) {
    const f = window.VyomaHeart.strongest(p)[0], feel = f ? f[0] : 'contentment', low = (window.VyomaHeart.KNOWN[feel] || [1])[0] < 0, seed = Math.floor(Math.random() * 1e9), r = dice(seed), bank = (low ? LOW : GLAD).slice(), draw = () => bank.splice(Math.floor(r() * bank.length), 1)[0];
    const job = JOB.find(([re]) => re.test((p.task || '').toLowerCase())), first = topic ? [`I will sing of ${topic}`, 'let it fill the evening sky'] : job && r() < .7 ? job[1] : draw(), refrain = REFRAIN[Math.floor(r() * REFRAIN.length)];
    return { who: p.personName, seed, feel, low, title: topic ? `Song of ${topic}` : first[0], lines: [...first, ...draw(), ...refrain], at: Date.now() };
  }

  // ---------------------------------------------------------------- the singing voice
  const fetchVoices = async (who, lines) => {
    const res = await fetch('/api/mind', { method: 'POST', headers: { 'Content-Type': 'application/json' }, signal: AbortSignal.timeout(60000), body: JSON.stringify({ mode: 'reply', speaker: who, voices: lines.map((text) => ({ who, text, say: true })) }) });
    return res.ok ? (await res.json()).voices || [] : [];
  };
  const decode = async (b64) => (await new OfflineAudioContext(1, 1, RATE).decodeAudioData(Uint8Array.from(atob(b64), (c) => c.charCodeAt(0)).buffer)).getChannelData(0);
  function study(x) { // pitch, loudness and syllables of one spoken line, every 10 ms
    const hop = 240, win = 600, n = Math.max(1, Math.floor((x.length - win * 2) / hop)), f0 = new Float32Array(n), en = new Float32Array(n); let top = 0;
    const y = new Float32Array(Math.ceil(x.length / 3)); for (let i = 0; i < y.length; i++) y[i] = (x[i * 3] + (x[i * 3 + 1] || 0) + (x[i * 3 + 2] || 0)) / 3; // 8 kHz is plenty for pitch
    for (let k = 0; k < n; k++) { let e = 0; for (let i = 0; i < 480; i += 2) e += x[k * hop + i] ** 2; en[k] = Math.sqrt(e / 240); top = Math.max(top, en[k]); }
    for (let k = 0; k < n; k++) {
      if (en[k] < top * .07) continue; const o = k * 80; let best = 0, at = 0, e0 = 1e-9; const c = new Float32Array(120); for (let i = 0; i < 200; i++) e0 += y[o + i] ** 2;
      for (let l = 16; l < 118; l++) { let s = 0, e1 = 1e-9; for (let i = 0; i < 200; i++) { const b = y[o + i + l] || 0; s += y[o + i] * b; e1 += b * b; } c[l] = s / Math.sqrt(e0 * e1); if (c[l] > best) { best = c[l]; at = l; } }
      if (best > .62) { for (let l = 17; l < at * .7; l++) if (c[l] > best * .9 && c[l] >= c[l - 1] && c[l] >= c[l + 1]) { at = l; break; } const a = c[at - 1], b = c[at], d = c[at + 1] || 0, s = a - 2 * b + d; f0[k] = 8000 / (at + (s ? clamp(.5 * (a - d) / s, -.5, .5) : 0)); }
    }
    const voiced = [...f0].filter(Boolean).sort((a, b) => a - b), mid = voiced[voiced.length >> 1] || 180; for (let k = 0; k < n; k++) if (f0[k] && (f0[k] > mid * 1.75 || f0[k] < mid * .55)) f0[k] = 0;
    for (let k = 1; k < n - 1; k++) if (!f0[k] && f0[k - 1] && f0[k + 1]) f0[k] = (f0[k - 1] + f0[k + 1]) / 2;
    const soft = en.map((_, k) => { let s = 0, w = 0; for (let j = -4; j <= 4; j++) if (en[k + j] !== undefined) { const g = 5 - Math.abs(j); s += en[k + j] * g * (f0[k + j] ? 1 : .35); w += g; } return s / w; });
    const peaks = []; for (let k = 1; k < n - 1; k++) if (f0[k] && soft[k] >= soft[k - 1] && soft[k] > soft[k + 1] && soft[k] > top * .16) { const q = peaks[peaks.length - 1]; let dip = 1e9; if (q !== undefined) for (let j = q; j <= k; j++) dip = Math.min(dip, soft[j]); if (q === undefined || (k - q >= 10 && dip < Math.min(soft[q], soft[k]) * .86)) peaks.push(k); else if (soft[k] > soft[q]) peaks[peaks.length - 1] = k; }
    let a = 0, b = n - 1; while (a < n && en[a] < top * .05) a++; while (b > a && en[b] < top * .05) b--;
    const cut = [Math.max(0, a - 2)]; for (let i = 1; i < peaks.length; i++) { let m = peaks[i - 1]; for (let j = m; j <= peaks[i]; j++) if (soft[j] < soft[m]) m = j; cut.push(m); } cut.push(Math.min(n, b + 3));
    return { hop, f0, mid, syl: peaks.length ? peaks.map((_, i) => [cut[i], cut[i + 1]]) : [[cut[0], cut[cut.length - 1]]] };
  }
  // sing one line: tune = [{ hz, at, len }] in seconds, one note for each syllable
  function sing(x, s, tune, out, gain) {
    const { hop, f0, syl } = s, step = hop / RATE; let glide = tune[0].hz;
    syl.forEach(([a, b], i) => {
      const note = tune[i], run = []; for (let k = a; k < b; k++) run.push(!!f0[k]); let v = 0, plain = 0; run.forEach((q) => { if (q) v++; else plain++; });
      const fixed = Math.min(plain * step, note.len * .45), stretch = v ? Math.max(.3, (note.len * .96 - fixed) / (v * step)) : 1, tight = plain ? fixed / (plain * step) : 1; let lead = 0; while (lead < run.length && !run[lead]) lead++; // consonants keep their own length, vowels are held
      const map = [0]; run.forEach((q) => map.push(map[map.length - 1] + step * (q ? stretch : tight))); const total = map[map.length - 1], t0 = Math.max(0, note.at - lead * step * tight); let t = 0, j = 0, voiceOn = 0;
      while (t < total) {
        while (j < run.length - 1 && map[j + 1] <= t) j++; const src = (a + j + (t - map[j]) / Math.max(1e-6, map[j + 1] - map[j])) * hop + 240, sung = run[j];
        if (sung) voiceOn += 1; glide += (note.hz - glide) * .09; const held = t - map[lead] , vib = held > .28 ? Math.sin(held * 34) * .013 * Math.min(1, (held - .28) * 3) : 0, hz = glide * (1 + vib);
        const P = sung ? RATE / f0[a + j] : 120, period = sung ? RATE / hz : 120; let c = Math.round(src);
        if (sung) { let m = c, h = -1; for (let q = Math.round(c - P / 2); q < c + P / 2; q++) if (x[q] > h) { h = x[q]; m = q; } c = m; } // always cut round the same point of the wave
        const w = Math.round(Math.min(P, 420)), o = Math.round((t0 + t) * RATE), fade = Math.min(1, (total - t) / .05) * Math.min(1, t / .01 + .2) * gain * (sung ? Math.sqrt(period / P) : 1);
        for (let q = -w; q < w; q++) { const z = o + q; if (z >= 0 && z < out.length) out[z] += (x[c + q] || 0) * (.5 + .5 * Math.cos(Math.PI * q / w)) * fade; }
        t += period / RATE;
      }
    });
  }

  // ---------------------------------------------------------------- the tune and the band
  const SCALES = { glad: [[0, 2, 4, 7, 9], [0, 2, 4, 5, 7, 9, 11]], low: [[0, 2, 3, 7, 9], [0, 2, 3, 5, 7, 8, 10]] }; // Mohanam and the major scale, Shivaranjani and the minor scale
  const CHORDS = { glad: [[0, 7, 9, 5], [0, 5, 7, 0], [0, 9, 5, 7]], low: [[0, 8, 3, 7], [0, 5, 8, 7], [0, 10, 8, 7]] };
  const triad = (r, low) => { const minor = low ? [0, 5].includes(r) : [2, 4, 9].includes(r); return [r, r + (minor ? 3 : 4), r + 7]; };
  async function perform(song, voices) {
    const r = dice(song.seed), mood = song.low ? 'low' : 'glad', scale = SCALES[mood][Math.floor(r() * 2)], prog = CHORDS[mood][Math.floor(r() * 3)], beat = 60 / (song.low ? 70 + r() * 10 : 84 + r() * 16), bar = beat * 4, waltz = Math.floor(r() * 3);
    const heard = []; for (const v of voices) { const x = v ? await decode(v) : null; heard.push(x && { x, s: study(x) }); await pause(); }
    const mids = heard.filter(Boolean).map((h) => h.s.mid); if (!mids.length) return null; const mid = mids.reduce((a, b) => a + b) / mids.length, root = 440 * 2 ** (Math.round(12 * Math.log2(mid * .92 / 440)) / 12);
    const order = [0, 1, 2, 3, 'x', 4, 5, 4, 5], starts = []; let at = bar * 2; for (const k of order) { if (k === 'x') { at += bar * 2; continue; } starts.push([k, at]); at += bar * 2; } const secs = at + bar * 1.5, out = new Float32Array(Math.ceil(secs * RATE)), sungAt = [];
    const tunes = {};
    for (const [k, t] of starts) {
      const h = heard[k]; if (!h) continue; const n = h.s.syl.length;
      if (!tunes[k]) { // a line of melody: long notes on the chord, the rest wander step by step, and it comes to rest at the end
        const room = 7.2, base = Array.from({ length: n }, (_, i) => (i === n - 1 ? 2.2 : (i % 4 === 0 ? 1.4 : 1) * (r() < .2 ? 1.5 : 1))), sum = base.reduce((a, b) => a + b); let u = 0, d = Math.floor(r() * 3) + (k > 3 ? 2 : 0);
        tunes[k] = base.map((b, i) => { const len = Math.max(.42, b / sum * room), on = Math.round(u * 4) / 4, ch = triad(prog[(k * 2 + Math.floor(on / 4)) % 4], song.low).map((c) => c % 12); u += len; d = clamp(d + [-1, 0, 1, 1, -1, 2, -2][Math.floor(r() * 7)], 0, scale.length + 1);
          let p = scale[d % scale.length] + 12 * Math.floor(d / scale.length); if (b > 1.3) p = [...ch, ...ch.map((c) => c + 12)].sort((q, w) => Math.abs(q - p) - Math.abs(w - p))[0]; if (i === n - 1) p = k % 2 ? 0 : 7; if (p > 12) p -= 12; return { hz: root * 2 ** (p / 12), on, len }; });
        const last = tunes[k][n - 1]; last.len = Math.max(last.len, 7.6 - last.on);
      }
      let rms = 0, m = 0; for (let i = 0; i < h.x.length; i += 7) if (Math.abs(h.x[i]) > .01) { rms += h.x[i] ** 2; m++; } const g = .17 / Math.sqrt(rms / Math.max(1, m) + 1e-6);
      sing(h.x, h.s, tunes[k].map((q, i, l) => ({ hz: q.hz, at: t + q.on * beat, len: Math.max(.12, ((l[i + 1] ? l[i + 1].on : q.on + q.len) - q.on) * beat) })), out, Math.min(4, g)); sungAt.push([t, k]); await pause();
    }
    // the band: tanpura drone, warm chords, bass, plucked strings and soft hand drums, all in the singer's key
    const N = out.length, bandL = new Float32Array(N), bandR = new Float32Array(N), room = new Float32Array(N), T = 2048;
    const wave = (h) => { const w = new Float32Array(T + 1); h.forEach((g, k) => { for (let i = 0; i <= T; i++) w[i] += g * Math.sin(2 * Math.PI * (k + 1) * i / T); }); return w; };
    const WAVES = { string: [wave([1, .7, .55, .42, .33, .26, .2, .15, .11, .08]), wave([1, .3, .1, .03])], pluck: [wave([1, .35, .3, .12, .1, .04]), wave([1, .1])], pad: [wave([1, .22, .1, .04]), wave([1, .15, .05])], bass: [wave([1, .3, .08]), wave([1, .1])] };
    const tone = (kind, hz, t, len, g, attack = .01, pan = 0) => { // each note starts bright and grows duller, like a real string
      const [hi, lo] = WAVES[kind], o = Math.floor(t * RATE), n = Math.min(Math.floor(len * RATE), N - o), st = hz * T / RATE, fall = Math.exp(-6 / (len * RATE)), up = attack * RATE, gl = g * Math.SQRT1_2 * Math.sqrt(1 - pan), gr = g * Math.SQRT1_2 * Math.sqrt(1 + pan); let p = 0, e = 1;
      for (let i = 0; i < n; i++) { const q = p | 0, f = p - q, v = ((hi[q] + (hi[q + 1] - hi[q]) * f) * e + (lo[q] + (lo[q + 1] - lo[q]) * f) * (1 - e)) * e * (i < up ? i / up : 1); bandL[o + i] += v * gl; bandR[o + i] += v * gr; room[o + i] += v * g * .35; p += st; if (p >= T) p -= T; e *= fall; }
    };
    const thump = (t, hz, g, len) => { const o = Math.floor(t * RATE), n = Math.min(Math.floor(len * RATE), N - o); let p = 0; for (let i = 0; i < n; i++) { const u = i / RATE, v = Math.sin(p) * g * Math.exp(-6 * u / len) * Math.min(1, i / 40); p += 2 * Math.PI * hz * (1 + .6 * Math.exp(-u * 45)) / RATE; bandL[o + i] += v; bandR[o + i] += v; room[o + i] += v * .2; } };
    const low = root / (root > 170 ? 2 : 1), bars = Math.floor((secs - bar) / bar);
    for (let b = 0; b <= bars; b++) {
      const t = b * bar, c = triad(prog[b % 4], song.low), end = b === bars, ch = end ? triad(0, song.low) : c; [0, 1, 2, 3].forEach((i) => tone('string', low * [1.5, 2, 2, 1][i], t + i * beat, beat * 3, .06, .02, i % 2 ? .3 : -.3)); // tanpura
      ch.forEach((p, i) => tone('pad', low * 2 * 2 ** ((p % 12) / 12), t, bar * 1.1, .1, .25, (i - 1) * .4)); tone('bass', low * 2 ** ((ch[0] % 12) / 12) / (low > 130 ? 2 : 1), t, bar * .9, .3, .02); if (end) break;
      for (let i = 0; i < 8; i++) if (waltz || i % 2 === 0) tone('pluck', low * 4 * 2 ** ((ch[[0, 1, 2, 1, 0, 2, 1, 2][(i + waltz) % 8]] % 12) / 12), t + i * beat / 2, beat * .9, b < 2 || i % 2 === 0 ? .13 : .08, .004, i % 2 ? .45 : -.45);
      if (b > 0) for (const [q, hz, g, l] of [[0, 72, .55, .28], [1.5, 210, .16, .1], [2, 96, .34, .2], [2.5, 230, .16, .09], [3, 210, .22, .1], [3.5, 240, .12, .08]]) thump(t + q * beat, hz, g, l);
    }
    await pause(); let hx = 0, hy = 0; for (let i = 0; i < N; i++) { const v = out[i]; hy = .977 * (hy + v - hx); hx = v; out[i] = hy; room[i] += hy * .8; } // no rumble under the voice, and both share one room
    const echo = (lens) => { const w = new Float32Array(N); for (const l of lens) { const b = new Float32Array(l); let k = 0, d = 0; for (let i = 0; i < N; i++) { const y = b[k]; d = y * .7 + d * .3; b[k] = room[i] + d * .8; if (++k === l) k = 0; w[i] += y; } } const b = new Float32Array(133); let k = 0; for (let i = 0; i < N; i++) { const y = b[k], x = w[i] - y * .5; b[k] = x; if (++k === 133) k = 0; w[i] = y + x * .5; } return w; };
    const wl = echo([809, 887, 1033, 1117]), wr = echo([829, 911, 1009, 1151]); for (let i = 0; i < N; i++) { const v = out[i] * 1.5; bandL[i] = Math.tanh(bandL[i] * .55 + v + wl[i] * .05); bandR[i] = Math.tanh(bandR[i] * .55 + v + wr[i] * .05); }
    return { url: wav(bandL, bandR), sungAt, secs, beat };
  }
  function wav(L, R) {
    const n = L.length, v = new DataView(new ArrayBuffer(44 + n * 4)), put = (o, s) => [...s].forEach((c, i) => v.setUint8(o + i, c.charCodeAt(0))); let top = .01; for (let i = 0; i < n; i++) top = Math.max(top, Math.abs(L[i]), Math.abs(R[i])); const g = .95 / top * 32767;
    put(0, 'RIFF'); v.setUint32(4, 36 + n * 4, true); put(8, 'WAVEfmt '); v.setUint32(16, 16, true); v.setUint16(20, 1, true); v.setUint16(22, 2, true); v.setUint32(24, RATE, true); v.setUint32(28, RATE * 4, true); v.setUint16(32, 4, true); v.setUint16(34, 16, true); put(36, 'data'); v.setUint32(40, n * 4, true);
    for (let i = 0; i < n; i++) { v.setInt16(44 + i * 4, L[i] * g, true); v.setInt16(46 + i * 4, R[i] * g, true); } return URL.createObjectURL(new Blob([v.buffer], { type: 'audio/wav' }));
  }

  // ---------------------------------------------------------------- the box in the dashboard
  const byName = (n) => organisms.find((o) => o.personName === n), $ = (id) => document.getElementById(id);
  const save = () => { try { localStorage.setItem(KEY, JSON.stringify(songs.slice(0, 12))); } catch (_) { /* private window */ } };
  try { const old = JSON.parse(localStorage.getItem(KEY) || '[]'); if (Array.isArray(old)) for (const s of old.slice(0, 12)) if (s && /^[A-Z][a-z]+$/.test(s.who) && Array.isArray(s.lines) && s.lines.length === 6 && s.lines.every((l) => typeof l === 'string' && l.length < 90)) songs.push({ who: s.who, seed: Number(s.seed) || 1, feel: String(s.feel).slice(0, 20), low: s.low === true, title: String(s.title).slice(0, 60), lines: s.lines, at: Number(s.at) || Date.now() }); } catch (_) { /* nothing kept */ }
  function sound() {
    if (player) return player; player = $('songPlayer'); if (!player) return null;
    player.addEventListener('timeupdate', () => { if (!now || !now.sungAt) return; const t = player.currentTime, on = [...now.sungAt].reverse().find((q) => t >= q[0] - .1), i = on && t < on[0] + now.beat * 8 ? on[1] : -1; document.querySelectorAll('#songWords div').forEach((d, k) => d.classList.toggle('on', k === i)); lips(i >= 0 && !player.paused); });
    for (const e of ['pause', 'ended']) player.addEventListener(e, () => lips(false)); return player;
  }
  function lips(on) { const p = now && byName(now.who); if (singer && (!on || singer !== p)) { if (singer.worldMesh) singer.worldMesh.userData.talking = false; singer = null; } if (on && p && p.worldMesh && !p.asleep) { singer = p; p.worldMesh.userData.talking = true; } }
  const NOTES = 'vyoma-voice-notes-v1', keep = () => { try { localStorage.setItem(NOTES, JSON.stringify(notes.filter((n) => n.own).slice(0, 8).map(({ who, text, at }) => ({ who, text, at })))); } catch (_) { /* private window */ } }; // only what they recorded by themselves, never a talk with the visitor
  try { const old = JSON.parse(localStorage.getItem(NOTES) || '[]'); if (Array.isArray(old)) for (const n of old.slice(0, 8)) if (n && /^[A-Z][a-z]+$/.test(n.who) && typeof n.text === 'string') notes.push({ who: n.who, text: n.text.slice(0, 400), b64: '', at: Number(n.at) || Date.now(), own: true }); } catch (_) { /* nothing kept */ }
  async function hear(n) { // a recording: its sound is fetched the first time
    if (busy) return; n.fresh = false; if (!n.b64) { busy = n.who; tell(`Opening ${n.who}'s message…`); draw(); try { n.b64 = (await fetchVoices(n.who, [n.text]))[0] || ''; } catch (_) { /* told below */ } busy = ''; }
    if (n.b64) start(n, `data:audio/mpeg;base64,${n.b64}`); else tell('The voice could not be reached. Please try again.'); drawn = ''; draw();
  }
  const quiet = () => { if (player && !player.paused) player.pause(); }; // someone starts to speak
  const tell = (t) => { const s = $('songState'); if (s) s.textContent = t; };
  async function start(item, url) { const a = sound(); if (!a) return; if (typeof hush === 'function') hush(); now = item; a.src = url; words(); try { await a.play(); tell(''); } catch (_) { tell('Ready. Press ▶ to listen.'); } }
  function words() { const w = $('songWords'); if (!w || !now) return; w.textContent = ''; const h = document.createElement('b'); h.textContent = now.lines ? `🎵 ${now.title}, written and sung by ${now.who}` : `🎙️ ${now.who}`; w.append(h); for (const l of now.lines || [now.text]) { const d = document.createElement('div'); d.textContent = l; w.append(d); } }
  async function play(song) {
    if (busy) return false; if (song.url) { await start(song, song.url); return true; }
    busy = song.who; tell(`${song.who} is singing it in… this takes a few seconds.`); draw();
    try {
      let v = song.voices || await fetchVoices(song.who, song.lines); if (v.filter(Boolean).length < 6) { const more = await fetchVoices(song.who, song.lines.filter((_, i) => !v[i])); v = song.lines.map((_, i) => v[i] || more.shift()); }
      const d = await perform(song, v); if (!d) { tell('The voice could not be reached. Please try again.'); return false; }
      songs.forEach((s) => { if (s.url && s !== song) { URL.revokeObjectURL(s.url); s.url = null; } }); Object.assign(song, d); await start(song, d.url); return true; // only the last one stays in memory
    } catch (e) { console.warn('song', e); tell('That did not work just now. Please try again.'); return false; } finally { busy = ''; draw(); }
  }
  function write(p, topic) { const s = compose(p, topic); songs.unshift(s); songs.length = Math.min(songs.length, 12); save(); window.VyomaHeart.stir(p, 'made', 'I wrote a song'); draw(); return s; }
  const chosen = () => { const s = $('songWho'); return byName(s && s.value) || organisms.find((o) => o.stage >= 4); };
  const fresh = () => { if (!busy) play(write(chosen(), about())); };
  // Who feels like it most, right now: strong feelings, a musical heart, and a while since the last time
  const last = new Map(), awake = () => organisms.filter((o) => o.stage >= 4 && o.personName && !o.asleep && o.ageGroup !== 'baby');
  const urge = (p) => { const f = window.VyomaHeart.strongest(p)[0]; return ((f ? f[1] : .1) + (/danc|music|sing|actor|theatre|poem|song|story/i.test(p.task || '') ? .35 : 0) + Math.random() * .5) * Math.min(1, (Date.now() - (last.get(p.personName) || 0)) / 900000); };
  const eager = () => awake().map((p) => [urge(p), p]).sort((a, b) => b[0] - a[0])[0];
  const surprise = () => { const e = eager(); if (busy || !e) return; last.set(e[1].personName, Date.now()); if ($('songWho')) $('songWho').value = e[1].personName; if (Math.random() < .5) play(write(e[1], about())); else message(e[1]); };
  // Nobody asks them: now and then someone sings or records something because they feel like it. The sound is only made when it is played, so it costs nothing
  function wish() {
    if (document.hidden || busy || (typeof timeScale !== 'undefined' && timeScale === 0)) return; const e = eager(); if (!e || e[0] < .45 || Math.random() > .4) return; const p = e[1]; last.set(p.personName, Date.now());
    if (Math.random() < .5) { const s = write(p); s.fresh = true; p.speechText = '🎵 ' + s.lines[0]; appendAgentChat(`🎵 ${p.personName} felt like singing and made “${s.title}”. Listen in Songs & Voice Recordings`); }
    else { const n = record(p.personName, thought(p), ''); n.fresh = n.own = true; keep(); appendAgentChat(`🎙️ ${p.personName} left you a voice message. Listen in Songs & Voice Recordings`); }
    draw();
  }
  setInterval(wish, 60000); setTimeout(wish, 25000);
  const about = () => { const e = $('songAbout'), t = e ? e.value.trim().toLowerCase().replace(/[^a-z' ]/g, '').replace(/\s+/g, ' ').slice(0, 40) : ''; return t; };
  const pick = (l) => l[Math.floor(Math.random() * l.length)];
  // What someone would say into a recorder by themselves: how they feel and why, what they are doing, a thought, and a goodbye
  function thought(p, topic) {
    const f = window.VyomaHeart.strongest(p)[0], h = new Date().getHours(), K = window.VyomaHeart.KNOWN, low = f && (K[f[0]] || [1])[0] < 0, home = window.VyomaMayuri.owns(p) ? 'Indraprastha' : 'Vyoma';
    const hello = pick([`${h < 12 ? 'Good morning' : h < 17 ? 'Good afternoon' : 'Good evening'}, this is ${p.personName}.`, `Hello, ${p.personName} here.`, `Hi, it's me, ${p.personName}.`]), doing = String(p.currentActivity || 'at home').replace(/^(?:Heading to|On the way:)/, 'on the way to').replace(/^[A-Z]/, (c) => c.toLowerCase());
    const feel = f ? `I feel ${(K[f[0]] || [0, 0, f[0]])[2]} today, because ${String(f[1].why || 'it is a good day').replace(/^the visitor/, 'you')}.` : 'It is a calm day for me.';
    const mind = topic ? pick([`You asked me about ${topic}. I think about it more often than people know, and it always brings me back to the ones I share it with.`, `About ${topic}: it means something to me. I would love to hear what you think of it too.`]) : low ? pick(['I think it will pass, it always does.', 'It helps a little to say it aloud.', 'Maybe a walk will do me good.']) : pick([`${home} is beautiful at this hour.`, 'I thought you might like to hear a voice.', 'I had a small idea today and I am still smiling about it.', 'I hope your day is kind to you.']);
    return `${hello} ${feel} Right now I am ${doing}. ${mind} ${pick(['Come and see me soon.', 'Take care of yourself.', 'That was all. Bye for now.', 'Talk to you soon.'])}`;
  }
  async function message(q) { // a short voice message, in their own words
    const p = q || chosen(); if (!p || busy) return; const t = thought(p, about());
    busy = p.personName; tell(`${p.personName} is recording…`); draw(); let v = null; try { v = (await fetchVoices(p.personName, [t]))[0]; } catch (_) { /* told below */ } busy = '';
    if (v) { const n = record(p.personName, t, v); start(n, `data:audio/mpeg;base64,${v}`); } else tell('The voice could not be reached. Please try again.'); draw();
  }
  function record(who, text, b64) { const n = { who, text: String(text).slice(0, 400), b64, at: Date.now() }; notes.unshift(n); notes.length = Math.min(notes.length, 12); draw(); return n; } // everything they say aloud, the last twelve
  function draw() {
    const box = $('songList'), sel = $('songWho'); if (!box || !sel) return; const names = organisms.filter((o) => o.stage >= 4 && o.personName).map((o) => o.personName).sort();
    if (sel.options.length !== names.length) { const was = sel.value || 'Mini'; sel.textContent = ''; names.forEach((n) => sel.add(new Option(n, n))); sel.value = names.includes(was) ? was : names[0]; }
    for (const id of ['songNew', 'songMsg', 'songAny']) { const b = $(id); if (b) b.disabled = !!busy; }
    const sig = busy + songs.map((s) => s.at).join() + '|' + notes.map((n) => n.at).join(); if (sig === drawn) return; drawn = sig; box.textContent = '';
    const row = (icon, a, b, go) => { const e = document.createElement('button'); e.type = 'button'; e.className = 'song-row'; e.disabled = !!busy; const s = document.createElement('b'), t = document.createElement('small'); s.textContent = `${icon} ${a}`; t.textContent = b; e.append(s, t); e.onclick = go; box.append(e); }, head = (t) => { const d = document.createElement('div'); d.className = 'fam-note'; d.textContent = t; box.append(d); };
    head('Songs'); if (!songs.length) head('No songs yet. Choose someone and press New song.'); for (const s of songs) row('▶ 🎵', s.title + (s.fresh ? ' · new' : ''), `${s.who} · ${s.feel}`, () => { s.fresh = false; play(s); });
    head('Voice recordings'); if (!notes.length) head('Everything they say aloud to you appears here.'); for (const n of notes) row('▶ 🎙️', n.who + (n.fresh ? ' · new' : ''), n.text.length > 90 ? n.text.slice(0, 88) + '…' : n.text, () => hear(n));
  }
  // "Sing me a song about the rain"
  function request(p, raw) {
    const q = raw.toLowerCase(); if (/\bvoice (?:note|message|msg|recording)s?\b/.test(q) && /\b(?:send|leave|record|make|give|want|share)\b/.test(q)) { const t = thought(p, (q.match(/\babout\s+([a-z' ]{2,28}?)\W*$/) || [])[1]); return { say: t, show: `🎙️ ${p.personName}: “${t}”` }; } // what they say aloud is recorded by itself
    if (!/\b(?:sing|song|songs)\b/.test(q) || !/\b(?:sing|write|compose|make|create|perform|record)\b/.test(q) || /\b(?:who|did|do you like|can't|what is)\b/.test(q)) return null;
    const m = q.match(/\b(?:about|for|on)\s+([a-z ]{2,28}?)(?:\s+(?:please|now|for me))?\W*$/), topic = m && !/^(?:me|us|it|you|this|that)$/.test(m[1].trim()) ? m[1].trim().replace(/^my\b/, 'your') : '', s = write(p, topic);
    const go = () => { if (typeof playing !== 'undefined' && playing) return setTimeout(go, 400); play(s); }; setTimeout(go, 5200); return { say: `Here is a new song of mine. I call it ${s.title}. Listen.`, show: `🎵 ${p.personName} wrote “${s.title}”: ${s.lines.join(' / ')}` };
  }
  setInterval(draw, 2000);
  return { request, write, play, fresh, message, surprise, wish, hear, record, quiet, songs, notes, _: { study, decode, sing, perform, fetchVoices } };
})();
