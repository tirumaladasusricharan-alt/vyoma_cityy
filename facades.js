/* Vyoma City 3D: building exteriors (looks only).
 *
 * graphics.js calls VyomaFacades.dress() once per building while it batches the city, so everything here
 * is merged into the same few draw calls. It reads the boxes a building is made of and adds what a real
 * one has outside: framed windows with sills, plinths, cornices, parapets, corner piers, floor lines,
 * curtain-wall fins, balcony railings, gutters, air conditioners, tanks and vents on the roofs.
 * Nothing is moved or removed. Pieces on a wall have no back face, so rooms keep their clear view out.
 */
(function () {
  'use strict';
  if (typeof THREE === 'undefined') return;
  const LIGHT = /Mobi|Android|iPhone|iPad/i.test(navigator.userAgent);
  const col = (hex) => new THREE.Color(hex);
  const TRIM = [0xd8d2c4, 0xb9b3a6, 0xe2ded4, 0x8d8a84].map(col), DARK = col(0x24282c), STEEL = col(0x8b9196), CONCRETE = col(0x97928a), PLINTH = col(0x5f5a53), TANK = col(0x3a3f44), WHITE = col(0xc9cbc9), GLASS = col(0x7dd3fc), WARM = col(0xfef08a), RUST = col(0x6f5a48);

  // Unit boxes: a whole one, and one per wall direction without the face that touches the wall
  const whole = new THREE.BoxGeometry(1, 1, 1), open = {};
  ['x-', 'x+', 'y+', 'y-', 'z-', 'z+'].forEach((key, drop) => { // three's face order: +x -x +y -y +z -z
    const g = new THREE.BoxGeometry(1, 1, 1), p = [], n = [], uv = [], ix = [], from = g.toNonIndexed();
    for (let i = 0; i < 36; i++) { if (Math.floor(i / 6) === [0, 1, 2, 3, 4, 5][drop]) continue; for (const [out, a, s] of [[p, 'position', 3], [n, 'normal', 3], [uv, 'uv', 2]]) for (let c = 0; c < s; c++) out.push(from.attributes[a].array[i * s + c]); ix.push(ix.length); }
    const o = new THREE.BufferGeometry(); o.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); o.setAttribute('normal', new THREE.Float32BufferAttribute(n, 3)); o.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); o.setIndex(ix);
    open[key] = o;
  });
  const tube = new THREE.CylinderGeometry(1, 1, 1, 10), ball = new THREE.SphereGeometry(1, 8, 6);
  const SIDES = [{ ax: 'z', s: 1 }, { ax: 'z', s: -1 }, { ax: 'x', s: 1 }, { ax: 'x', s: -1 }]; // front, back, right, left

  function dress(parts, cx, cz, seed, K, put) {
    let r = Math.floor(seed * 1e6) % 2147483646 + 1;
    const rnd = () => { r = (r * 16807) % 2147483647; return r / 2147483647; };
    const M = new THREE.Matrix4();
    const piece = (geo, x, y, z, sx, sy, sz, kind, color, rough = .8, metal = 0, emi = 0) => put(geo, M.makeScale(sx, sy, sz).setPosition(x, y, z), { kind, color, rough, metal, emi, seed });
    // a piece on one wall: u along the wall, y its middle height, out = how far it stands off the wall plane
    const on = (S, plane, u, y, along, tall, out, kind, color, rough, metal, lift = 0) => {
      const c = plane + S.s * (out / 2 + lift);
      if (S.ax === 'z') piece(open[S.s > 0 ? 'z+' : 'z-'], u, y, c, along, tall, out, kind, color, rough, metal);
      else piece(open[S.s > 0 ? 'x+' : 'x-'], c, y, u, out, tall, along, kind, color, rough, metal);
    };
    const faces = (b) => SIDES.map(S => ({ S, plane: S.ax === 'z' ? b.z + S.s * b.sz / 2 : b.x + S.s * b.sx / 2, mid: S.ax === 'z' ? b.x : b.z, len: S.ax === 'z' ? b.sx : b.sz }));
    const ring = (b, y, tall, out, kind, color, rough, metal, skip) => faces(b).forEach((f, i) => i !== skip && on(f.S, f.plane, f.mid, y, f.len + (f.S.ax === 'z' ? out * 2 : 0), tall, out, kind, color, rough, metal));
    const trim = TRIM[Math.floor(rnd() * 4)], frame = rnd() < .5 ? DARK : WHITE;

    const solid = (p) => p.kind === K.PANEL || p.kind === K.STUCCO || p.kind === K.BRICK || p.kind === K.CURTAIN;
    const floor = parts.find(p => p.kind === K.FLOOR), bodies = parts.filter(p => p.box && solid(p) && p.sx > 1.3 && p.sz > 1.3 && p.sy > .8 && !parts.some(q => q.kind === K.TILE)); // a tiled roof belongs to a house, not to a block
    const windows = parts.filter(p => p.box && p.kind === K.WINDOW && p.sy > .2), bands = windows.filter(p => p.sx > 1 && p.sz > 1), panes = windows.filter(p => Math.min(p.sx, p.sz) < .12);
    const wallH = parts.reduce((h, p) => p.wall ? Math.max(h, p.sy) : h, 0);

    const window_ = (S, plane, u, y, w, h) => {
      on(S, plane, u, y - h / 2 - .022, w + .14, .045, .085, K.PLAIN, trim, .8);
      on(S, plane, u, y + h / 2 + .03, w + .12, .06, .055, K.PLAIN, trim, .8);
      if (LIGHT) return;
      for (const e of [-1, 1]) on(S, plane, u + e * (w / 2 + .018), y, .036, h, .045, K.PLAIN, frame, .5, .1);
      on(S, plane, u, y, .022, h, .012, K.PLAIN, frame, .5, .1, .004);
    };
    const aircon = (S, plane, u, y) => {
      on(S, plane, u, y, .26, .17, .13, K.PLAIN, WHITE, .5, .1); on(S, plane, u - .03, y, .14, .13, .006, K.PLAIN, DARK, .6, .2, .131);
      on(S, plane, u, y - .10, .22, .02, .11, K.PLAIN, STEEL, .5, .6);
    };

    // Windows already on the building
    const inWall = (p) => floor && p.y < floor.y + wallH && (p.sx < p.sz ? Math.abs(p.x - floor.x) + p.sx / 2 < floor.sx / 2 + .065 : Math.abs(p.z - floor.z) + p.sz / 2 < floor.sz / 2 + .065);
    const buried = new Set(panes.filter(inWall)); // glass set inside the wall: shown again on its outer face below
    panes.forEach((p) => {
      if (buried.has(p)) return;
      const thinX = p.sx < p.sz, s = thinX ? Math.sign(p.x - cx) || 1 : Math.sign(p.z - cz) || 1, S = SIDES.find(q => q.ax === (thinX ? 'x' : 'z') && q.s === s);
      const plane = (thinX ? p.x + s * p.sx / 2 : p.z + s * p.sz / 2) - s * .03, u = thinX ? p.z : p.x, w = thinX ? p.sz : p.sx;
      window_(S, plane, u, p.y, w, p.sy);
      if (p.y > 2.2 && s * (thinX ? 1 : -1) > 0 && rnd() < .13) aircon(S, plane, u, p.y - p.sy / 2 - .15);
    });

    // Ground floor you can walk into
    if (floor && wallH) {
      const y0 = floor.y - floor.sy / 2, b = { x: floor.x, z: floor.z, sx: floor.sx + .12, sz: floor.sz + .12 }, high = wallH;
      const tower = bodies.some(q => q.sy > 1.2 && q.y > y0 + high && q.sx > 1.3);
      faces(b).forEach((f, i) => {
        const front = i === 0, half = f.len / 2, side = half - .65;
        const spans = front ? [[f.mid - .65 - side / 2, side], [f.mid + .65 + side / 2, side]] : [[f.mid, f.len + (f.S.ax === 'z' ? .1 : 0)]];
        spans.forEach(([u, w]) => { on(f.S, f.plane, u, y0 + .16, w, .32, .05, K.STONE, PLINTH, .85); on(f.S, f.plane, u, y0 + .335, w, .03, .07, K.PLAIN, trim, .8); });
        for (const e of [-1, 1]) on(f.S, f.plane, f.mid + e * (half - .07), y0 + high / 2 + .15, .15, high - .3, .035, K.PLAIN, trim, .8); // corner piers
        if (front) { // door surround, step and wall lamps
          for (const e of [-1, 1]) on(f.S, f.plane, f.mid + e * .68, y0 + (high - .42) / 2, .07, high - .42, .05, K.PLAIN, frame, .45, .2);
          on(f.S, f.plane, f.mid, y0 + .03, 1.5, .05, .34, K.STONE, CONCRETE, .85);
          if (side > .3) for (const e of [-1, 1]) { on(f.S, f.plane, f.mid + e * .80, y0 + high * .66, .05, .15, .07, K.PLAIN, DARK, .4, .5); piece(ball, f.mid + e * .80, y0 + high * .66 - .02, f.plane + f.S.s * .09, .032, .045, .032, K.LAMP, WARM, .4, 0, 2.2); }
          return;
        }
        if (panes.some(p => !buried.has(p) && (f.S.ax === 'x' ? Math.abs(p.x - f.plane) : Math.abs(p.z - f.plane)) < .2 && p.y < y0 + high)) return; // this wall has its own
        const n = Math.max(1, Math.round(f.len / 1.35)), step = f.len / n, w = Math.min(.8, step * .5), h = high * .36, y = y0 + high * .56;
        for (let k = 0; k < n; k++) {
          const u = f.mid + (k + .5 - n / 2) * step;
          on(f.S, f.plane, u, y, w, h, .02, K.WINDOW, rnd() < .6 ? WARM : GLASS, .1); window_(f.S, f.plane, u, y, w, h);
          if (k) on(f.S, f.plane, u - step / 2, y0 + high / 2 + .15, .12, high - .3, .035, K.PLAIN, trim, .8);
        }
        if (i === 1 && !tower) aircon(f.S, f.plane, f.mid + f.len * .36, y0 + high * .78);
      });
      const pipeZ = b.z - b.sz / 2 + .22; // rainwater pipe down one side
      on(SIDES[2], b.x + b.sx / 2, pipeZ, y0 + high / 2, .045, high, .05, K.PLAIN, DARK, .5, .4);
      if (!tower) { // shop and house roofs
        const roof = { x: b.x, z: b.z, sx: b.sx + .08, sz: b.sz + .08 };
        ring(roof, y0 + high - .13, .06, .07, K.PLAIN, trim, .8, 0, 0); ring(roof, y0 + high - .05, .05, .12, K.PLAIN, trim, .8, 0, 0); // the front stays clear for the name board
        const pitched = parts.some(p => p.kind === K.TILE);
        if (pitched) ring(roof, y0 + high + .10, .06, .13, K.PLAIN, DARK, .45, .4); // gutter
        else if (!parts.some(p => !p.box && p.sx > 1 && p.y > y0 + high - .3)) clutter({ x: b.x, z: b.z, sx: b.sx, sz: b.sz }, y0 + high + .13);
      }
    }

    // Storeys above
    bodies.forEach((b) => {
      const top = b.y + b.sy / 2, low = b.y - b.sy / 2, curtain = b.kind === K.CURTAIN, under = bodies.find(q => q !== b && Math.abs(q.y - q.sy / 2 - top) < .06 && q.sx < b.sx);
      const wrap = bands.filter(q => q.y > low && q.y < top && q.sx >= b.sx - .05);
      if (curtain) {
        const n = Math.max(3, Math.round(b.sx / .42)), out = wrap.length ? .085 : .05;
        faces(b).forEach(f => { for (let k = LIGHT ? 2 : 1; k < n; k += LIGHT ? 2 : 1) on(f.S, f.plane, f.mid + (k - n / 2) * f.len / n, b.y, .03, b.sy, out, K.PLAIN, STEEL, .32, .75); });
        wrap.forEach(q => { ring(b, q.y - q.sy / 2 - .03, .07, .075, K.PLAIN, STEEL, .4, .6); if (!LIGHT) ring(b, q.y + q.sy / 2 + .02, .035, .065, K.PLAIN, STEEL, .4, .6); });
        for (let y = low + 5; y < top - 2; y += 5) ring(b, y, .16, .10, K.PLAIN, DARK, .4, .5); // plant-floor belts
      } else {
        faces(b).forEach((f) => {
          for (const e of [-1, 1]) on(f.S, f.plane, f.mid + e * (f.len / 2 - .07), b.y, .14, b.sy, .035, K.PLAIN, trim, .8);
          if (wrap.length) { const n = Math.max(2, Math.round(f.len / .7)); for (let k = 1; k < n; k++) on(f.S, f.plane, f.mid + (k - n / 2) * f.len / n, b.y, .10, b.sy, .05, b.kind, b.color, .85); }
        });
        if (wrap.length) wrap.forEach(q => { ring(b, q.y - q.sy / 2 - .03, .05, .075, K.PLAIN, trim, .8); ring(b, q.y + q.sy / 2 + .03, .05, .06, K.PLAIN, trim, .8); });
        else for (let y = low + .70; y < top - .2; y += .72) ring(b, y, .04, .028, K.PLAIN, trim, .8);
      }
      const tc = curtain ? STEEL : trim, tm = curtain ? .6 : 0;
      ring(b, top - .10, .08, .06, K.PLAIN, tc, .7, tm); ring(b, top - .03, .07, .12, K.PLAIN, tc, .7, tm);
      const cap = parts.find(p => p.box && p.sx > b.sx && p.sx < b.sx + .4 && Math.abs(p.y - top) < .2 && p.sy < .3), deck = cap ? cap.y + cap.sy / 2 : top, R = cap || b;
      for (const S of SIDES) { // parapet
        const z = S.ax === 'z'; piece(whole, z ? R.x : R.x + S.s * (R.sx / 2 - .035), deck + .07, z ? R.z + S.s * (R.sz / 2 - .035) : R.z, z ? R.sx : .07, .16, z ? .07 : R.sz, K.PLAIN, tc, .75, tm * .5);
      }
      clutter(R, deck, under);
    });

    // Balconies: slabs that stick out of a wall get a floor edge, railing and a glazed door
    parts.filter(p => p.box && p.kind === K.PLAIN && p.sy > .1 && p.sy < .2 && p.sz > .3 && p.sz < .4 && p.sx > 1 && p.y > 2.2 && bands.length).forEach((p) => {
      const y = p.y + p.sy / 2, zf = p.z + p.sz / 2, n = LIGHT ? 5 : 11;
      piece(whole, p.x, y + .26, zf - .015, p.sx, .025, .03, K.PLAIN, DARK, .4, .5);
      for (const e of [-1, 1]) piece(whole, p.x + e * (p.sx / 2 - .015), y + .26, p.z + .03, .03, .025, p.sz - .05, K.PLAIN, DARK, .4, .5);
      for (let k = 0; k <= n; k++) piece(whole, p.x + (k / n - .5) * (p.sx - .03), y + .13, zf - .015, .012, .26, .012, K.PLAIN, DARK, .4, .5);
      if (rnd() < .45) { piece(tube, p.x + (rnd() - .5) * p.sx * .6, y + .05, p.z + .04, .05, .1, .05, K.PLAIN, RUST, .9); piece(ball, p.x + (rnd() - .5) * p.sx * .1, y + .02, p.z + .02, .03, .02, .03, K.PLAIN, RUST, .9); }
    });

    function clutter(b, y, blocked) { // rooftop plant, kept to the corners so the middle stays free to walk
      const X = (t) => b.x + t * (b.sx / 2 - .30), Z = (t) => b.z + t * (b.sz / 2 - .30), room = b.sx > 2.1;
      const s = Math.min(1, b.sx / 2.6), tight = blocked && b.sx - blocked.sx < 1.1;
      if (tight || b.sx < 1.4) return;
      const unit = (x, z) => { piece(whole, x, y + .15 * s, z, .42 * s, .26 * s, .34 * s, K.PLAIN, WHITE, .5, .2); piece(tube, x, y + .29 * s, z, .12 * s, .03, .12 * s, K.PLAIN, DARK, .6, .3); piece(whole, x, y + .02, z, .46 * s, .04, .38 * s, K.PLAIN, DARK, .7); };
      unit(X(-1), Z(-1));
      if (room) {
        unit(X(-1), Z(-1) + .46 * s);
        if (rnd() < .6) { const x = X(1), z = Z(-1); for (const [a, c] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) piece(whole, x + a * .13, y + .12, z + c * .13, .025, .24, .025, K.PLAIN, DARK, .5, .4); piece(tube, x, y + .44, z, .21, .42, .21, K.PLAIN, rnd() < .5 ? TANK : RUST, .7); piece(tube, x, y + .66, z, .225, .03, .225, K.PLAIN, DARK, .6); }
        for (let i = 0; i < 3; i++) { const x = X(.2 + i * .28), z = Z(-1.1), h = .14 + rnd() * .16; piece(tube, x, y + h / 2, z, .028, h, .028, K.PLAIN, STEEL, .45, .6); piece(tube, x, y + h, z, .045, .02, .045, K.PLAIN, STEEL, .45, .6); }
      }
    }
  }
  // A solid crane beam becomes a lattice of the same size: four chords and zig-zag bracing
  function truss(x, y, z, sx, sy, sz, K, put) {
    const up = sy > sx, L = up ? sy : sx, w = (up ? sx : sy) / 2 - .012, steel = { kind: K.PLAIN, color: col(0xc79a1e), rough: .5, metal: .3, emi: 0, seed: 0 }, A = new THREE.Vector3(), B = new THREE.Vector3(), q = new THREE.Quaternion(), Y = new THREE.Vector3(0, 1, 0);
    const at = (v, t, a, b) => up ? v.set(x + a * w, y - L / 2 + t, z + b * w) : v.set(x - L / 2 + t, y + a * w, z + b * w);
    const bar = (t0, a0, b0, t1, a1, b1, r) => { at(A, t0, a0, b0); at(B, t1, a1, b1); const len = A.distanceTo(B); q.setFromUnitVectors(Y, B.clone().sub(A).normalize()); put(whole, new THREE.Matrix4().compose(A.add(B).multiplyScalar(.5), q, new THREE.Vector3(r, len, r)), steel); };
    const C = [[-1, -1], [1, -1], [1, 1], [-1, 1]], n = Math.max(2, Math.round(L / (w * 2.2))), st = L / n;
    C.forEach(([a, b], i) => { const [c, d] = C[(i + 1) % 4]; bar(0, a, b, L, a, b, .026); for (let k = 0; k < n; k++) { const f = k % 2; bar(k * st, f ? c : a, f ? d : b, (k + 1) * st, f ? a : c, f ? b : d, .013); } });
    const box = (bx, by, bz, a, b, c, color) => put(whole, new THREE.Matrix4().makeScale(a, b, c).setPosition(bx, by, bz), { kind: K.PLAIN, color, rough: .6, metal: .1, emi: 0, seed: 0 });
    if (up) box(x, y + L / 2 - .32, z + .24, .26, .30, .24, WHITE); // driver's cab
    else { box(x - L / 2 + .16, y - .12, z, .30, .34, .26, CONCRETE); box(x + L / 2 - .5, y - .62, z, .012, 1.1, .012, DARK); box(x + L / 2 - .5, y - 1.2, z, .07, .10, .07, DARK); } // counterweight, cable, hook
  }
  // Extra street lamps in the style of the existing ones: [x, z, arm direction x, z]
  function lampSpots() {
    const o = [], X = 0, Z = -6;
    for (const d of [-81, -76, -65, -60, -51, -47, -38, -31, -21, 21, 31, 38, 47, 51, 60, 65, 76, 81]) for (const e of [-1, 1]) { o.push([X + e * 2.15, Z + d + e * 2, -e, 0]); o.push([X + d + e * 2, Z + e * 2.15, 0, -e]); }
    for (const r of [-72, -56, -40, -26, 26, 40, 56, 72]) for (let d = Math.abs(r) > 70 ? -35 : Math.abs(r) > 50 ? -55 : -65; d <= (Math.abs(r) > 70 ? 35 : Math.abs(r) > 50 ? 55 : 65); d += 10) { const e = (d + 45) / 10 % 2 ? 1 : -1; o.push([X + r + e * 1.15, Z + d, -e, 0]); o.push([X + d, Z + r + e * 1.15, 0, -e]); }
    for (const r of [-12.5, 12.5]) for (const d of [-65, -50, -35, -20, 20, 35, 50, 65]) { o.push([X + r + 1.15, Z + d, -1, 0]); o.push([X + d, Z + r + 1.15, 0, -1]); }
    const road = (v) => [0, 12.5, 26, 40, 56, 72].some((c) => Math.abs(Math.abs(v) - c) < (c ? 1 : 1.9));
    return o.filter(([x, z]) => !road(x - X) && !road(z - Z));
  }
  function lamp(x, z, dx, dz, K, put) {
    const M = new THREE.Matrix4(), steel = { kind: K.PLAIN, color: col(0x2b333d), rough: .4, metal: .6, emi: 0, seed: 0 }, at = (g, px, y, pz, a, b, c, d) => put(g, M.makeScale(a, b, c).setPosition(px, y, pz), d);
    at(tube, x, 1.2, z, .045, 2.4, .045, steel); at(tube, x, .14, z, .085, .28, .085, steel);
    at(whole, x + dx * .18, 2.40, z + dz * .18, dx ? .42 : .04, .04, dz ? .42 : .04, steel); at(tube, x + dx * .34, 2.37, z + dz * .34, .17, .06, .17, steel);
    at(ball, x + dx * .34, 2.31, z + dz * .34, .12, .075, .12, { kind: K.LAMP, color: col(0xfde68a), rough: .4, metal: 0, emi: 5, seed: 0 });
  }
  window.VyomaFacades = { dress, truss, lampSpots, lamp };
})();
