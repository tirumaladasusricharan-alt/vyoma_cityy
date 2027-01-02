// Animals: the anatomy of every species in Vyoma. Each animal is a list of muscles and bones (soft parts that
// graphics.js melts into one smooth, furred skin) plus crisp details such as eyes, ears, horns, beaks and fins.
// Sizes come from the simulation, so nothing about how the animals live or move changes here.
(function () {
  'use strict';
  if (typeof THREE === 'undefined') return;
  const V = (x, y, z) => new THREE.Vector3(x, y, z), C = (hex) => new THREE.Color(hex), D2R = Math.PI / 180;
  const BLACK = 0x0d0b0a, HORN = 0x4a3d30, IVORY = 0xd8ccb0, PINK = 0xa8766a;

  // Shared shapes for the crisp details
  const SPH = new THREE.SphereGeometry(1, 14, 10), CONE = new THREE.ConeGeometry(1, 1, 12, 3).translate(0, .5, 0), HOOF = new THREE.CylinderGeometry(.8, 1.05, 1, 10).translate(0, .5, 0);
  const LOCK = new THREE.ConeGeometry(1, 1, 5, 1).translate(0, .5, 0);
  const EAR = new THREE.SphereGeometry(1, 12, 8).translate(0, 1, 0); // stretched into a leaf: pointed at the top
  { const p = EAR.attributes.position; for (let i = 0; i < p.count; i++) { const y = p.getY(i) / 2, w = Math.pow(Math.max(0, Math.sin(Math.PI * Math.min(1, y * .62 + .30))), 1.2) * (1 - y * y * .55); p.setX(i, p.getX(i) * w); p.setY(i, y); p.setZ(i, p.getZ(i) * w - .35 * p.getX(i) ** 2); } EAR.computeVertexNormals(); }
  const flat = (pts) => new THREE.ShapeGeometry(new THREE.Shape().setFromPoints(new THREE.SplineCurve(pts.map(q => new THREE.Vector2(q[0], q[1]))).getPoints(pts.length * 4)));
  const level = (pts) => flat(pts).rotateX(Math.PI / 2);   // lies flat: (sideways, along the body)
  const upright = (pts) => flat(pts).rotateY(-Math.PI / 2); // stands up: (along the body, upwards)
  function side(g, e) { // the left one is the mirror image of the right one
    if (e > 0) return g; g.scale(-1, 1, 1); const ix = g.index.array; for (let i = 0; i < ix.length; i += 3) { const t = ix[i]; ix[i] = ix[i + 1]; ix[i + 1] = t; } return g;
  }
  function horn(points, r0, r1) { // a tube that tapers along a curve
    const curve = new THREE.CatmullRomCurve3(points.map(q => V(...q))), n = points.length * 4, g = new THREE.TubeGeometry(curve, n, 1, 7), p = g.attributes.position, c = V();
    for (let i = 0; i < p.count; i++) { const t = Math.floor(i / 8) / n, r = r0 + (r1 - r0) * t; curve.getPointAt(Math.min(1, t), c); p.setXYZ(i, c.x + (p.getX(i) - c.x) * r, c.y + (p.getY(i) - c.y) * r, c.z + (p.getZ(i) - c.z) * r); }
    g.computeVertexNormals(); return g;
  }

  // Four-legged animals. Every number is a share of the shoulder height H.
  // leg: thigh, knee, shin, foot   neck: length, angle, thick, thin   head: skull, muzzle length, thick, thin, droop
  const LEGS4 = {
    Dog: { H: .95, len: 1.08, dep: .42, waist: .31, cw: .13, hw: .115, leg: [.068, .046, .034, .046], neck: [.25, 50, .125, .10], head: [.135, .17, .078, .052, 12], ear: ['flop', .19], tail: ['curl', .42, .034] },
    Cat: { H: 1, len: 1.25, dep: .40, waist: .36, cw: .145, hw: .14, leg: [.075, .05, .042, .055], neck: [.15, 42, .125, .12], head: [.165, .045, .085, .06, 10], ear: ['point', .17], tail: ['long', .85, .038], slit: 0x8a9a3a },
    Wolf: { H: 1, len: 1.1, dep: .45, waist: .34, cw: .14, hw: .125, leg: [.072, .046, .035, .05], neck: [.24, 32, .17, .135], head: [.13, .17, .075, .045, 12], ear: ['point', .14], tail: ['brush', .45, .058], slit: 0xb08a3a },
    Fox: { H: .95, len: 1.28, dep: .40, waist: .33, cw: .125, hw: .115, leg: [.062, .038, .028, .038], neck: [.19, 36, .125, .105], head: [.135, .16, .064, .03, 14], ear: ['point', .19], tail: ['brush', .78, .085], slit: 0xa8742a },
    Tiger: { H: .9, len: 1.42, dep: .43, waist: .37, cw: .17, hw: .155, leg: [.098, .068, .056, .076], neck: [.18, 22, .17, .155], head: [.155, .075, .105, .085, 14], ear: ['round', .075], tail: ['cat', .9, .03], slit: 0xb9923a },
    Lion: { H: .9, len: 1.36, dep: .44, waist: .36, cw: .165, hw: .15, leg: [.098, .068, .056, .076], neck: [.2, 28, .17, .155], head: [.15, .10, .10, .085, 14], ear: ['round', .07], tail: ['tuft', .85, .026], slit: 0xb9823a },
    Cheetah: { H: .95, len: 1.28, dep: .42, waist: .27, cw: .125, hw: .115, leg: [.07, .045, .036, .05], neck: [.2, 30, .12, .10], head: [.115, .055, .075, .058, 16], ear: ['round', .055], tail: ['cat', .88, .028], slit: 0xb9823a },
    'Snow Leopard': { H: .9, len: 1.45, dep: .43, waist: .38, cw: .165, hw: .155, leg: [.095, .068, .06, .085], neck: [.17, 20, .16, .145], head: [.145, .06, .09, .075, 14], ear: ['round', .06], tail: ['cat', 1.15, .06], slit: 0x9ab0a0 },
    Bear: { H: .9, len: 1.38, dep: .54, waist: .52, cw: .24, hw: .24, leg: [.13, .10, .088, .10], neck: [.17, 10, .22, .18], head: [.165, .14, .09, .062, 14], ear: ['round', .07], tail: ['stub', .08, .05], hump: .07 },
    Cow: { H: .92, len: 1.45, dep: .52, waist: .50, cw: .195, hw: .195, leg: [.082, .056, .042], neck: [.27, 20, .17, .115], head: [.115, .19, .085, .078, 38], ear: ['side', .15], tail: ['whip', .62, .018], hoof: 1 },
    Sheep: { H: .9, len: 1.3, dep: .55, waist: .54, cw: .25, hw: .25, leg: [.06, .048, .038], neck: [.22, 35, .16, .11], head: [.12, .13, .078, .055, 35], ear: ['side', .13], tail: ['stub', .16, .05], hoof: 1 },
    Deer: { H: .88, len: 1.14, dep: .40, waist: .32, cw: .125, hw: .115, leg: [.066, .036, .026], neck: [.40, 56, .105, .066], head: [.082, .15, .054, .034, 26], ear: ['side', .15], tail: ['stub', .13, .035], hoof: 1 },
    Gazelle: { H: .85, len: 1.12, dep: .40, waist: .29, cw: .115, hw: .105, leg: [.058, .032, .023], neck: [.38, 58, .09, .058], head: [.078, .13, .05, .03, 28], ear: ['side', .14], tail: ['stub', .15, .022], hoof: 1 },
    Wildebeest: { H: .95, len: 1.2, dep: .48, waist: .36, cw: .15, hw: .125, leg: [.068, .042, .032], neck: [.26, 18, .15, .105], head: [.095, .25, .068, .062, 52], ear: ['side', .12], tail: ['whip', .55, .03], hoof: 1, hump: .06 },
    'Mountain Goat': { H: .95, len: 1.2, dep: .50, waist: .46, cw: .18, hw: .17, leg: [.085, .06, .048], neck: [.25, 42, .16, .11], head: [.11, .15, .07, .045, 30], ear: ['side', .12], tail: ['stub', .12, .04], hoof: 1 },
    Giraffe: { H: .6, len: .86, dep: .40, waist: .31, cw: .135, hw: .115, leg: [.062, .038, .027], neck: [.92, 63, .125, .052], head: [.074, .15, .050, .036, 30], ear: ['side', .105], tail: ['whip', .42, .014], hoof: 1 },
    Elephant: { H: .9, len: 1.08, dep: .60, waist: .58, cw: .25, hw: .235, leg: [.115, .098, .088, .094], neck: [.10, 8, .21, .19], head: [.17, .02, .10, .09, 60], ear: ['fan', .34], tail: ['whip', .45, .016], bend: .25 },
    Rhinoceros: { H: .92, len: 1.5, dep: .58, waist: .55, cw: .235, hw: .225, leg: [.105, .088, .074, .088], neck: [.20, -6, .21, .155], head: [.135, .22, .10, .082, 30], ear: ['side', .11], tail: ['whip', .4, .018], bend: .5, hump: .05 },
    Hippopotamus: { H: .95, len: 1.72, dep: .70, waist: .70, cw: .30, hw: .30, leg: [.10, .088, .08, .09], neck: [.16, 4, .26, .20], head: [.17, .20, .15, .175, 12], ear: ['round', .045], tail: ['stub', .14, .03], bend: .4, sink: .62 },
    // the ice age, after skeletons, frozen bodies and cave paintings
    'Woolly Mammoth': { H: .9, len: 1.0, dep: .62, waist: .56, cw: .255, hw: .215, leg: [.115, .10, .092, .10], neck: [.12, 26, .22, .19], head: [.175, .02, .10, .09, 60], ear: ['fan', .13], tail: ['whip', .26, .035], bend: .25, hump: .10, slope: .13 },
    Mastodon: { H: .9, len: 1.2, dep: .60, waist: .57, cw: .25, hw: .23, leg: [.12, .105, .095, .105], neck: [.12, 10, .22, .19], head: [.165, .04, .11, .095, 48], ear: ['fan', .17], tail: ['whip', .40, .025], bend: .25, hump: .03, slope: .04 },
    'Woolly Rhinoceros': { H: .86, len: 1.55, dep: .60, waist: .54, cw: .235, hw: .215, leg: [.105, .085, .072, .086], neck: [.24, -16, .23, .16], head: [.13, .26, .10, .085, 38], ear: ['side', .10], tail: ['whip', .32, .025], bend: .5, hump: .14, slope: .06 },
    'Sabre-toothed Cat': { H: .9, len: 1.22, dep: .48, waist: .36, cw: .20, hw: .15, leg: [.122, .088, .070, .092], neck: [.25, 30, .20, .175], head: [.150, .115, .105, .085, 14], ear: ['round', .068], tail: ['stub', .24, .04], slit: 0xb9923a, slope: .07 },
    'Cave Lion': { H: .9, len: 1.36, dep: .44, waist: .35, cw: .165, hw: .15, leg: [.098, .068, .056, .076], neck: [.2, 26, .18, .16], head: [.15, .11, .10, .085, 14], ear: ['round', .066], tail: ['tuft', .85, .026], slit: 0xb9923a },
    'Dire Wolf': { H: .98, len: 1.14, dep: .47, waist: .36, cw: .16, hw: .14, leg: [.082, .054, .042, .058], neck: [.24, 28, .19, .15], head: [.150, .185, .088, .054, 12], ear: ['point', .125], tail: ['brush', .42, .062], slit: 0xb08a3a },
    'Short-faced Bear': { H: .92, len: 1.2, dep: .47, waist: .43, cw: .20, hw: .20, leg: [.112, .088, .074, .090], neck: [.2, 24, .20, .17], head: [.165, .10, .10, .07, 14], ear: ['round', .065], tail: ['stub', .08, .05], hump: .04 },
    'Irish Elk': { H: .88, len: 1.14, dep: .46, waist: .37, cw: .15, hw: .135, leg: [.068, .042, .032], neck: [.36, 48, .15, .095], head: [.085, .165, .060, .044, 26], ear: ['side', .13], tail: ['stub', .12, .035], hoof: 1, hump: .10 },
    'Giant Ground Sloth': { H: .84, len: 1.3, dep: .58, waist: .64, cw: .25, hw: .31, leg: [.125, .105, .090, .105], neck: [.27, 30, .17, .125], head: [.115, .16, .078, .058, 14], ear: ['round', .04], tail: ['cat', .85, .115], bend: .6 },
    Glyptodon: { H: .60, len: 1.7, dep: .55, waist: .55, cw: .30, hw: .30, leg: [.14, .125, .11, .13], neck: [.24, -4, .19, .16], head: [.19, .10, .14, .125, 24], ear: ['round', .05], tail: ['cat', .95, .11], bend: .4 },
    // the new lands of Mayuri
    Camel: { H: .82, len: 1.06, dep: .42, waist: .32, cw: .15, hw: .13, leg: [.062, .046, .032, .052], neck: [.62, 42, .12, .068], head: [.082, .15, .055, .042, 14], ear: ['round', .05], tail: ['whip', .34, .018] },
    Oryx: { H: .88, len: 1.18, dep: .44, waist: .36, cw: .14, hw: .13, leg: [.062, .036, .027], neck: [.34, 48, .125, .08], head: [.085, .16, .058, .038, 30], ear: ['side', .13], tail: ['whip', .5, .018], hoof: 1 },
    'Fennec Fox': { H: .95, len: 1.2, dep: .40, waist: .33, cw: .13, hw: .12, leg: [.062, .04, .03, .04], neck: [.18, 42, .13, .11], head: [.17, .13, .062, .028, 14], ear: ['point', .42], tail: ['brush', .74, .085], slit: 0x3a2a1a },
    Meerkat: { H: .95, len: 1.5, dep: .46, waist: .40, cw: .16, hw: .15, leg: [.075, .05, .04, .05], neck: [.34, 66, .15, .13], head: [.17, .13, .075, .035, 12], ear: ['round', .06], tail: ['cat', .8, .04] },
    Bison: { H: .9, len: 1.36, dep: .58, waist: .42, cw: .21, hw: .155, leg: [.08, .054, .042], neck: [.16, -8, .25, .19], head: [.15, .17, .105, .085, 48], ear: ['side', .10], tail: ['tuft', .5, .016], hoof: 1, hump: .15 },
    Bighorn: { H: .92, len: 1.22, dep: .48, waist: .42, cw: .175, hw: .16, leg: [.075, .05, .038], neck: [.26, 44, .15, .11], head: [.105, .14, .07, .046, 30], ear: ['side', .10], tail: ['stub', .10, .035], hoof: 1 },
    Puma: { H: .9, len: 1.42, dep: .42, waist: .34, cw: .15, hw: .14, leg: [.09, .062, .05, .07], neck: [.19, 26, .145, .13], head: [.13, .06, .085, .068, 14], ear: ['round', .075], tail: ['cat', .95, .034], slit: 0xb0a040 },
    'Polar Bear': { H: .9, len: 1.48, dep: .54, waist: .52, cw: .235, hw: .24, leg: [.13, .105, .095, .115], neck: [.27, 8, .20, .145], head: [.145, .16, .08, .058, 14], ear: ['round', .055], tail: ['stub', .08, .05] },
    Reindeer: { H: .88, len: 1.2, dep: .46, waist: .38, cw: .15, hw: .135, leg: [.068, .042, .034], neck: [.34, 34, .14, .095], head: [.09, .16, .062, .048, 28], ear: ['side', .12], tail: ['stub', .13, .035], hoof: 1 },
    'Arctic Fox': { H: .95, len: 1.2, dep: .46, waist: .40, cw: .155, hw: .145, leg: [.07, .048, .038, .05], neck: [.18, 34, .16, .135], head: [.15, .12, .066, .034, 14], ear: ['round', .11], tail: ['brush', .76, .11], slit: 0xa8742a },
    'Giant Panda': { H: .9, len: 1.3, dep: .58, waist: .58, cw: .27, hw: .27, leg: [.135, .108, .095, .105], neck: [.14, 12, .24, .21], head: [.205, .10, .10, .072, 16], ear: ['round', .085], tail: ['stub', .10, .06] },
    'Red Panda': { H: .95, len: 1.4, dep: .46, waist: .44, cw: .18, hw: .175, leg: [.092, .07, .058, .07], neck: [.14, 30, .17, .15], head: [.19, .07, .08, .044, 12], ear: ['point', .15], tail: ['brush', .95, .10] },
    Capybara: { H: .9, len: 1.56, dep: .62, waist: .64, cw: .25, hw: .27, leg: [.075, .055, .045, .055], neck: [.18, 22, .21, .165], head: [.14, .19, .115, .105, 14], ear: ['round', .05], tail: ['stub', .03, .02] },
    Chital: { H: .88, len: 1.14, dep: .40, waist: .32, cw: .125, hw: .115, leg: [.062, .035, .026], neck: [.40, 56, .10, .064], head: [.08, .145, .053, .033, 26], ear: ['side', .15], tail: ['stub', .17, .03], hoof: 1 }
  };
  // main coat, belly, muzzle, feet, and how strongly the coat's own pattern shows
  const COLORS = {
    'Woolly Mammoth': [0x644630, 0x4a3323, 0x644630, 0x46301f], Mastodon: [0x86603e, 0x6a4a30, 0x86603e, 0x614329], 'Woolly Rhinoceros': [0x80613f, 0x5e4630, 0x735639, 0x4e3a26], 'Sabre-toothed Cat': [0xa87848, 0xc8b48e, 0xb89a70, 0xa87848, 'SPOT', .22], 'Cave Lion': [0xbfa67c, 0xd8cbb0, 0xd4c4a4, 0xbfa67c], 'Dire Wolf': [0x7c6248, 0xb8a58a, 0x9c8468, 0x8c7456], 'Short-faced Bear': [0x6b4a2e, 0x5a3e27, 0x9a7a58, 0x46301e], 'Irish Elk': [0x94704a, 0xd4c8b0, 0x7a5c40, 0x7e6044], 'Giant Ground Sloth': [0x7a5838, 0x684a2f, 0x8a6e52, 0x523a26], Glyptodon: [0x75644e, 0x6a5a46, 0x7c6a54, 0x5e4f3e, 'GIRAFFE', 0],
    Wolf: [0x75716a, 0xb5aea2, 0x9c958a, 0x8e877c], Fox: [0xb0602a, 0xcfc4b4, 0xc8b9a6, 0x1d1512], Tiger: [0xc0692a, 0xd6cbb8, 0xd2c5b0, 0xc08a58], Lion: [0xb98d58, 0xc9ad84, 0xc9ad84, 0xb08a5a], Cheetah: [0xcfa468, 0xd8ccb4, 0xd0bd9c, 0xcfa468],
    'Snow Leopard': [0xc4beb2, 0xd6d1c6, 0xcfc9bd, 0xc4beb2], Bear: [0x43291a, 0x3a2417, 0x8a6544, 0x2a1a11], Sheep: [0xd9cfbd, 0xcfc4b0, 0x3a322b, 0x2f2823], Deer: [0x94633c, 0xc9b79c, 0x6d4a30, 0x7a5233], Gazelle: [0xb9844f, 0xdcd2be, 0xc9a67c, 0xb08a5c], Wildebeest: [0x5a4f45, 0x4a4038, 0x1c1714, 0x3c332b],
    'Mountain Goat': [0xd8d1c4, 0xcfc7b8, 0xc4baa8, 0xcfc6b6], Giraffe: [0xe0c592, 0xdccbaa, 0xb79a70, 0xdccbaa], Elephant: [0x8a837b, 0x7d766f, 0x8a837b, 0x7a736c], Rhinoceros: [0x7d766d, 0x716a62, 0x766f66, 0x6a645c], Hippopotamus: [0x75615c, 0x9a7a70, 0x8c6c64, 0x66534f],
    Camel: [0xbb9360, 0xc7a677, 0xb08a5c, 0xb48d5e], Oryx: [0xcfc5b2, 0xe0d9cb, 0x2b2420, 0x2f2722], 'Fennec Fox': [0xd2ab78, 0xe8dcc6, 0xe6d8c0, 0xcfab7c], Meerkat: [0xa88c62, 0xcdb994, 0xc2ab84, 0xa38a64], Bison: [0x5a3f2a, 0x3c2a1d, 0x2a1d15, 0x2c2018], Bighorn: [0x8d7356, 0xd6cbb8, 0xd2c6b2, 0x5c4a38],
    Puma: [0xb08658, 0xdccdb2, 0xd8c8ae, 0xb08a60], 'Polar Bear': [0xddd6c4, 0xd6cebc, 0xd0c7b4, 0xd6cebc], Reindeer: [0x7a6450, 0xcfc6b6, 0x5a4a3c, 0x4e4034], 'Arctic Fox': [0xe2e0da, 0xe8e6e0, 0xe0ddd6, 0xdedbd4], 'Giant Panda': [0xe0dbcf, 0xddd7ca, 0xe2ddd2, 0x15130f], 'Red Panda': [0x9a4520, 0x1e1410, 0xe6d9c6, 0x1e1410], Capybara: [0x80603f, 0x937450, 0x5e4630, 0x5e4630], Chital: [0xa5683a, 0xdccdb2, 0x8a6240, 0xa8784e]
  };
  const VARIANT = { // pets and cattle come in several coats, told apart by the colour the simulation gives them
    Dog: { 0xd97706: [0xc08a48, 0xd2b48a, 0xc9a676, 0xcaa77a, 'FUR', 1], 0x78350f: [0x4a2c1b, 0x6a4530, 0x7a5236, 0x7a5236, 'FUR', 1], 0xf8fafc: [0xd8d3c9, 0xd8d3c9, 0xd8d3c9, 0xd8d3c9, 'COW', 1] },
    Cat: { 0xf8fafc: [0xdad5cb, 0xdad5cb, 0xd8c8bd, 0xdad5cb, 'FUR', 1], 0xfb923c: [0xb9713a, 0xd8c4a8, 0xd8c4a8, 0xd2b594, 'STRIPE', .32], 0x334155: [0x56534f, 0x77726b, 0x6b665f, 0x66615b, 'STRIPE', .6] },
    Cow: { 0xf1f5f9: [0xd9d3c7, 0xd4c9bb, 0xc49a8c, 0xd2c9bb, 'COW', 1], 0x451a03: [0x5d321c, 0x6b4028, 0xb58c74, 0x5a3420, 'FUR', 1] }
  };
  const COAT = { Tiger: 'STRIPE', Cheetah: 'SPOT', 'Snow Leopard': 'SPOT', Giraffe: 'GIRAFFE', Elephant: 'HIDE', Rhinoceros: 'HIDE', Hippopotamus: 'HIDE' };

  function plan(coat) {
    const o = { coat, body: [], head: [], crisp: [], tail: null, gait: 0, belly: null, k: .01 };
    o.color = (hex) => hex.isColor ? hex : C(hex);
    return o;
  }

  function fourLegs(def, K, o, q) {
    const [main, belly, muzzle, foot, coat, amt = 1] = (VARIANT[def.kind] || {})[def.col] || (COLORS[def.kind] || [def.col, def.col, def.col, def.col]);
    o.coat = coat || COAT[def.kind] || 'FUR';
    const H = def.h * q.H, L = H * q.len, M = C(main), MZ = C(muzzle), FT = C(foot), bend = q.bend ?? 1, y0 = q.sink ? -H * q.sink : 0;
    const is = (re) => re.test(def.kind), cw = q.cw * H, hw = q.hw * H, dep = q.dep * H, wd = q.waist * H, leg = q.leg.map(v => v * H);
    const ball = (to, x, y, z, a, b, c, color = M, p = {}) => to.push({ ...K.ball(0, x, y + y0, z, a, b, c), color, amt: color === M ? amt : 0, ...p });
    const limb = (to, A, B, r0, r1, color = M, p = {}) => to.push({ ...K.limb(0, [A[0], A[1] + y0, A[2]], [B[0], B[1] + y0, B[2]], r0, r1), round: 1, color, amt: color === M ? amt : 0, ...p });
    const crisp = (geo, pos, scale, color, kind, p = {}) => o.crisp.push({ geo, pos: [pos[0], pos[1] + y0, pos[2]], scale, color: o.color(color), kind, ...p });
    const body = o.body, head = o.head, pair = (f) => { f(-1); f(1); };
    o.k = H * .016; o.gait = q.sink ? 0 : H * .62; o.belly = is(/Bear|Wildebeest|Elephant|Rhino|Cow|Mammoth|Mastodon|Sloth|Glyptodon/) ? null : [is(/Tiger|Fox|Gazelle|Cheetah/) ? .9 : .6, C(belly)];

    // trunk: ribcage, loin, hips
    ball(body, 0, H - dep / 2, L * .19, cw, dep / 2, L * .33);
    const sl = (q.slope || 0) * H; ball(body, 0, H - wd / 2 - H * .012 - sl * .45, -L * .10, cw * .9, wd / 2, L * .30);
    ball(body, 0, H - wd * .52 - sl, -L * .32, hw, wd * .54, L * .19);
    ball(body, 0, H - dep * .52, L * .37, cw * .78, dep * .40, L * .13);
    if (q.hump) ball(body, 0, H * (.96 + q.hump * .4), L * .26, cw * .5, H * q.hump * 1.5, L * .17);

    // legs: shoulder blade, elbow, wrist; hip, knee, heel
    const zf = L * .32, zh = -L * .35, fx = cw * .70, hx = hw * .70, top = { leg: 1 }, r = leg[3] || leg[2] * 1.25, foot0 = q.hoof ? .02 : .055;
    pair((s) => {
      ball(body, s * cw * .60, H - dep * .52, zf, cw * .46, dep * .44, H * .12);
      limb(body, [s * fx, H - dep * .62, zf], [s * fx, H * .46, zf - H * .045 * bend], leg[0] * 1.12, leg[0] * .82, M, top);
      limb(body, [s * fx, H * .47, zf - H * .045 * bend], [s * fx * .95, H * .25, zf + H * .005], leg[0] * .78, leg[1] * .92, M, top);
      limb(body, [s * fx * .95, H * .26, zf + H * .005], [s * fx * .95, H * foot0, zf - H * .005], leg[1] * .88, leg[2], FT, top);
      ball(body, s * hw * .66, H - wd * .72 - sl * .6, zh + H * .02, hw * .46, H * .19, H * .15);
      limb(body, [s * hx, H * .70, zh], [s * hx * 1.04, H * .46, zh + H * .075 * bend], leg[0] * 1.5, leg[0], M, top);
      limb(body, [s * hx * 1.04, H * .47, zh + H * .07 * bend], [s * hx, H * .27, zh - H * .10 * bend], leg[0] * .92, leg[1] * .86, M, top);
      limb(body, [s * hx, H * .28, zh - H * .10 * bend], [s * hx, H * foot0, zh - H * .055 * bend], leg[1] * .88, leg[2], FT, top);
      for (const [x, y, z, r] of [[s * fx, H * .465, zf - H * .045 * bend, leg[0] * .62], [s * fx * .95, H * .255, zf + H * .005, leg[1] * .70], [s * hx * 1.04, H * .465, zh + H * .072 * bend, leg[0] * .80], [s * hx, H * .275, zh - H * .10 * bend, leg[1] * .72]]) ball(body, x, y, z, r, r * 1.25, r * 1.08, M, top); // round joints
      for (const [x, z] of [[s * fx * .95, zf], [s * hx, zh - H * .055 * bend]]) {
        if (q.hoof) crisp(HOOF, [x, 0, z], [leg[2] * 1.15, H * .065, leg[2] * 1.4], BLACK, 'SLICK', { leg: 1 });
        else { ball(body, x, r * .55, z + r * .42 * bend, r * .88, r * .58, r * 1.18, FT, top); if (r > H * .06 || is(/Wolf|Dog/)) for (const t of [-1, 0, 1]) crisp(SPH, [x + t * r * .48, r * .28, z + r * (1.42 - .14 * t * t) * (bend < 1 ? .72 : 1)], bend < 1 ? [r * .24, r * .26, r * .12] : [r * .10, r * .12, r * .26], bend < 1 ? 0x9a9184 : BLACK, 'SLICK', { leg: 1, fine: 1 }); }
      }
    });

    // neck and head
    const [nl, na, n0, n1] = q.neck, an = na * D2R, N0 = [0, H - dep * .34, L * .38], N1 = [0, N0[1] + Math.sin(an) * nl * H, N0[2] + Math.cos(an) * nl * H], mid = N0.map((v, i) => (v + N1[i]) / 2);
    limb(body, N0, N1, n0 * H, n1 * H);
    ball(body, 0, N0[1] - H * .01, N0[2] - L * .04, n0 * H * .95, n0 * H * 1.12, n0 * H * 1.1);
    limb(head, mid, N1, (n0 + n1) * H * .5, n1 * H);
    const graze = is(/Cow|Sheep|Deer|Gazelle|Wildebeest|Goat|Rhino|Bison|Camel|Reindeer|Bighorn|Horse|Zebra|Panda|Elk|Capybara|Antelope|Yak|Llama|Buffalo/) ? 2.1 : is(/Giraffe/) ? .35 : 0;
    const s = q.head[0] * H, ml = q.head[1] * H, m0 = q.head[2] * H, m1 = q.head[3] * H, dr = q.head[4] * D2R, X = [0, N1[1] + s * .28, N1[2] + s * .42];
    const on = (f, u) => [0, X[1] - Math.sin(dr) * f + Math.cos(dr) * u, X[2] + Math.cos(dr) * f + Math.sin(dr) * u]; // along the snout, above it
    o.neck = { p: [N0[1] + y0, N0[2]], j: [N1[1] + y0, N1[2]], m: [X[1] - Math.sin(dr) * (ml + s) + y0, X[2] + Math.cos(dr) * (ml + s)], r: n0 * H, graze: q.sink ? 0 : graze };
    const from = [X[0], X[1] + y0, X[2]], snap = (d, sink = .3) => ({ from, dir: d, sink });
    ball(head, X[0], X[1], X[2], s * .86, s * .90, s * 1.10);
    pair((e) => ball(head, e * s * .42, X[1] - s * .22, X[2] + s * .30, s * .46, s * .52, s * .60));
    const a = on(s * .45, -s * .10), b = on(s * .78 + ml, -s * .16), lo = on(s * .40, -s * .42), lb = on(s * .62 + ml, -s * .16 - m1 * .62), light = is(/Elephant|Deer|Mammoth|Mastodon/) ? M : MZ;
    limb(head, a, b, m0, m1, is(/Wolf|Fox|Cow|Lion|Gazelle|Dog/) ? M : light);
    ball(head, 0, b[1], b[2], m1 * (is(/Cow|Hippo|Wilde/) ? 1.22 : 1.04), m1, m1 * .95, light);
    if (ml > s * .2) limb(head, lo, lb, m0 * .72, m1 * .62, light);
    if (is(/Cat|Tiger|Lion|Cheetah|Leopard/)) pair((e) => ball(head, e * m1 * .55, b[1] - m1 * .22, b[2] + m1 * .10, m1 * .62, m1 * .52, m1 * .60, light));
    const nose = [0, b[1] + m1 * (q.hoof ? .12 : .38), b[2] + m1 * .2];
    if (!is(/Elephant|Rhino|Hippo|Mammoth|Mastodon/)) crisp(SPH, nose, [m1 * (q.hoof ? .72 : is(/Tiger|Lion|Cheetah|Leopard/) ? .34 : .46), m1 * (is(/Tiger|Lion|Cheetah|Leopard/) ? .22 : .34), m1 * .30], is(/Cat|Tiger|Lion/) ? 0x7a4038 : is(/Cow/) ? 0x8c6258 : BLACK, 'SLICK', { snap: { from: [0, b[1] + y0 + m1 * (q.hoof ? .12 : .42), b[2] - m1], dir: [0, 0, 1], sink: .45 } });
    const hoofed = q.hoof || is(/Rhino|Elephant|Hippo|Mammoth|Mastodon|Sloth|Glyptodon/), eye = s * (is(/Elephant|Rhino|Hippo|Bear|Mammoth|Mastodon|Sloth|Glyptodon/) ? .105 : is(/Cat/) ? .15 : is(/Tiger|Lion|Cheetah|Leopard/) ? .135 : .135), ed = hoofed ? [.95, .42, .62] : [.56, .34, .95];
    pair((e) => {
      const d = [e * ed[0], ed[1], ed[2]];
      if (q.slit && !hoofed) { crisp(SPH, X, [eye, eye, eye], q.slit, 'SLICK', { snap: snap(d, .78) }); crisp(SPH, X, [eye * .6, eye * .72, eye * .6], BLACK, 'SLICK', { snap: snap(d, .20), fine: 1 }); }
      else crisp(SPH, X, [eye, eye, eye], BLACK, 'SLICK', { snap: snap(d, .62) });
      const [type, size] = q.ear, z = size * H, inner = is(/Elephant|Hippo|Rhino/) ? main : PINK, tint = is(/Giant Panda/) ? C(0x15130f) : is(/Red Panda/) ? C(0xe9dfd0) : is(/Fennec|Arctic/) ? M : is(/Fox|Cheetah/) ? C(0x2a1c14) : is(/Sheep/) ? MZ : M, ek = o.coat === 'HIDE' ? 'HIDE' : 'FUR';
      const ear = (rot, w, h, t, dir) => { crisp(EAR, X, [w, h, t], tint, ek, { rot, snap: snap(dir, .18) }); crisp(EAR, X, [w * .68, h * .80, t * .7], inner, ek, { rot, snap: snap(dir, .16), push: [0, 0, t * .75], fine: 1 }); };
      if (type === 'point') ear([.05, 0, -e * .24], z * .42, z, z * .16, [e * .62, 1, -.05]);
      else if (type === 'round') ear([.05, 0, -e * .5], z * .95, z * 1.45, z * .30, [e * .85, 1, -.10]);
      else if (type === 'side') ear([-.15, e * .35, -e * 1.25], z * .34, z, z * .16, [e, .62, -.35]);
      else if (type === 'flop') crisp(SPH, X, [z * .13, z * .52, z * .34], C(main).multiplyScalar(.72), 'FUR', { rot: [.12, 0, e * .20], snap: snap([e, .55, -.05], .1), push: [e * z * .02, -z * .34, 0] });
      else crisp(side(flat([[0, .42], [.35, .50], [.78, .36], [.95, -.02], [.80, -.48], [.45, -.82], [.18, -.60], [0, -.28]]), e), X, [z, z * 1.15, z], main, 'HIDE', { rot: [0, e * .55, 0], snap: snap([e, .15, -.35], 0) });
    });

    // what makes each one itself
    const tube = (pts, r0, r1, color, kind = 'HIDE') => crisp(horn(pts, r0, r1), [0, 0, 0], [1, 1, 1], color, kind);
    const P = (x, y, z) => [x * s, X[1] + y * s, X[2] + z * s]; // around the skull
    pair((e) => {
      if (is(/^Cow/)) tube([P(e * .5, .75, -.1), P(e * 1.25, 1.05, 0), P(e * 1.55, 1.65, .2)], s * .19, s * .05, IVORY);
      if (is(/^Deer|Reindeer|Chital/)) {
        tube([P(e * .35, .7, 0), P(e * 1.1, 2.2, -.9), P(e * 1.9, 3.8, -.6), P(e * 1.5, 5.2, .3)], s * .20, s * .07, HORN);
        tube([P(e * .55, 1.1, -.2), P(e * .75, 2.0, .9)], s * .13, s * .04, HORN); tube([P(e * 1.3, 2.6, -.85), P(e * 1.4, 3.7, .4)], s * .13, s * .04, HORN); tube([P(e * 1.88, 3.9, -.5), P(e * 2.5, 4.9, -.6)], s * .12, s * .04, HORN);
      }
      if (is(/Gazelle/)) tube([P(e * .35, .7, 0), P(e * .6, 1.9, -.7), P(e * 1.1, 3.0, -1.1), P(e * .85, 4.2, -.6)], s * .19, s * .05, 0x2a221c);
      if (is(/Wilde/)) tube([P(e * .3, .75, 0), P(e * 1.5, .5, .1), P(e * 1.9, 1.2, .2), P(e * 1.3, 1.9, .2)], s * .24, s * .06, 0x2a231d);
      if (is(/Oryx/)) tube([P(e * .28, .7, 0), P(e * .42, 2.4, -.9), P(e * .6, 5.6, -2.6)], s * .15, s * .035, 0x1c1714);
      if (is(/Bison/)) tube([P(e * .62, .55, -.1), P(e * 1.12, .75, 0), P(e * 1.18, 1.35, .1)], s * .20, s * .05, 0x1c1714);
      if (is(/Bighorn/)) tube([P(e * .35, .7, 0), P(e * .8, 1.45, -.9), P(e * 1.35, .7, -1.7), P(e * 1.6, -.5, -.9), P(e * 1.75, -.35, .35)], s * .36, s * .08, 0x8a7355);
      if (is(/Giant Panda/)) crisp(SPH, X, [s * .30, s * .34, s * .16], 0x14110e, 'FUR', { rot: [0, e * .4, e * .5], snap: snap([e * .52, .24, .95], .82) });
      if (is(/Red Panda/)) crisp(SPH, X, [s * .24, s * .20, s * .10], 0xe9dfd0, 'FUR', { snap: snap([e * .62, -.10, .9], .7), fine: 1 });
      if (is(/Goat/)) tube([P(e * .35, .7, 0), P(e * .55, 1.9, -.5), P(e * .75, 2.4, -1.6), P(e * .95, 2.0, -2.4)], s * .25, s * .06, 0x3a322a);
      if (is(/Giraffe/)) { tube([P(e * .4, .7, -.1), P(e * .5, 1.6, -.3)], s * .16, s * .14, main); crisp(SPH, P(e * .5, 1.66, -.3), [s * .2, s * .2, s * .2], 0x2a1c14, 'FUR'); }
      if (is(/Elephant/)) tube([[e * s * .42, X[1] - s * .55, X[2] + s * .75], [e * s * .55, X[1] - s * 1.35, X[2] + s * 1.25], [e * s * .50, X[1] - s * 1.55, X[2] + s * 2.1]], s * .13, s * .04, IVORY, 'SLICK');
      if (is(/Hippo/)) crisp(SPH, [e * m1 * .5, b[1] + m1 * .85, b[2] + m1 * .2], [m1 * .13, m1 * .10, m1 * .13], 0x2a1f1c, 'SLICK');
      if (is(/Bear/)) ball(body, e * cw * .55, H * .62, zf - H * .02, cw * .5, H * .20, H * .14);
      if (is(/Cheetah/)) tube([P(e * .42, .12, 1.02), P(e * .38, -.25, 1.18), P(e * .36, -.55, 1.15)], s * .05, s * .04, BLACK);
    });
    if (is(/Elephant|Mammoth|Mastodon/)) {
      let p = [0, X[1] - s * .10, X[2] + s * .75]; const t = [[0, -s * 1.0, s * .55], [0, -s * 1.3, s * .14], [0, -s * 1.2, -s * .10], [0, -s * .75, s * .22], [0, -s * .05, s * .50]], rr = [.55, .42, .34, .28, .23, .18].map(v => v * s);
      t.forEach((d, i) => { const n = p.map((v, j) => v + d[j]); limb(i ? body : head, p, n, rr[i], rr[i + 1]); p = n; });
      ball(head, 0, X[1] + s * .35, X[2] + s * .05, s * .72, s * .72, s * .80); if (is(/Mammoth/)) { ball(head, 0, X[1] + s * .92, X[2] - s * .02, s * .52, s * .62, s * .56); ball(body, 0, N0[1] + H * .13, N0[2] - H * .02, cw * .42, H * .12, H * .16); }
    }
    if (is(/Camel/)) { ball(body, 0, H * 1.10, -L * .02, cw * .62, H * .20, L * .17); ball(body, 0, H * 1.0, -L * .02, cw * .82, H * .12, L * .25); }
    if (is(/Bison/)) { const dark = C(0x2a1c13); ball(body, 0, N0[1] + H * .02, N0[2] - H * .02, cw * 1.05, H * .27, H * .22, dark); ball(body, 0, b[1] - m1 * 1.1, b[2] - m1 * 1.6, m1 * .7, m1 * 1.5, m1 * .8, dark); pair((e) => ball(body, e * cw * .6, H * .52, L * .32, cw * .42, H * .17, H * .11, dark)); }
    if (is(/Giant Panda/)) { const dark = C(0x15130f); pair((e) => { limb(body, [e * cw * .72, H * .86, zf], [e * fx, H * .12, zf], leg[0] * 1.22, leg[2] * 1.16, dark, top); limb(body, [e * hx * 1.05, H * .5, zh + H * .05], [e * hx, H * .10, zh - H * .04], leg[0] * 1.16, leg[2] * 1.14, dark, top); }); ball(body, 0, H * .84, zf - H * .02, cw * .98, H * .17, H * .13, dark); }
    if (is(/Chital/)) for (let i = 0; i < 44; i++) { const e = i % 2 ? 1 : -1, u = (i * .618) % 1, v = (i * .381) % 1, y = H - dep * (.10 + .52 * v), z = L * (.36 - .74 * u), k = (y - H + dep / 2) / (dep / 2); crisp(SPH, [e * cw * .97 * Math.sqrt(Math.max(.1, 1 - k * k)), y, z], [H * .007, H * .013, H * .017], 0xe8dcc6, 'FUR', { fine: 1 }); }
    // ---- the ice age
    const woolly = is(/Mammoth/) ? 1 : is(/Woolly/) ? .8 : is(/Mastodon/) ? .55 : is(/Sloth/) ? .6 : 0;
    if (woolly) { // long guard hair: a skirt along the flanks, a fringe under the belly and thick locks over the shoulders
      const dark = C(main).multiplyScalar(.55), pale = C(main).multiplyScalar(1.7), drop = H * .15 * woolly, low = H - dep * .98;
      for (const e of [-1, 1]) for (let i = 0; i < 9; i++) { const u = i / 8, z = L * (.40 - .80 * u), w = cw * (.92 - .30 * Math.abs(u - .35)); limb(body, [e * w * .82, low + H * .16, z], [e * w * .80, low - drop * (.55 + .45 * Math.sin(i * 2.3) ** 2), z - H * .02], H * .062, H * .022, i % 2 ? dark : M); }
      for (let i = 0; i < 150 * woolly; i++) { const e = i % 2 ? 1 : -1, u = (i * .618) % 1, v = (i * .381) % 1, z = L * (.44 - .90 * u), y = H - dep * (.22 + .80 * v) - sl * u, k = Math.max(-.98, Math.min(.98, (y - H + dep * .5) / (dep * .52))), x = e * cw * (1.0 - .16 * Math.max(0, u - .6)) * Math.sqrt(Math.max(.22, 1 - k * k)); crisp(LOCK, [x, y, z], [H * .013, -H * (.10 + .07 * ((i * .27) % 1)), H * .020], i % 3 ? dark : i % 5 ? C(main) : pale, 'FUR', { rot: [.16, 0, e * .10], fine: 1 }); }
    }
    if (is(/Mammoth/)) pair((e) => tube([[.40, -.45, .62], [.62, -1.35, 1.15], [1.15, -2.25, 2.05], [1.55, -2.35, 3.15], [1.42, -1.55, 4.0], [.85, -.75, 4.15], [.42, -.50, 3.75]].map(([x, y, z]) => P(x * e, y, z)), s * .17, s * .045, IVORY, 'SLICK'));
    if (is(/Mastodon/)) pair((e) => tube([[.42, -.50, .70], [.62, -1.15, 1.55], [.82, -1.35, 2.7], [.80, -1.00, 3.7]].map(([x, y, z]) => P(x * e, y, z)), s * .16, s * .045, IVORY, 'SLICK'));
    if (is(/Sabre/)) { pair((e) => tube([[e * m1 * .56, b[1] - m1 * .15, b[2] + m1 * .62], [e * m1 * .60, b[1] - m1 * 1.5, b[2] + m1 * .72], [e * m1 * .54, b[1] - m1 * 3.0, b[2] + m1 * .28]], m1 * .25, m1 * .04, 0xe9dfc6, 'SLICK')); ball(body, 0, H * .97, L * .24, cw * .62, H * .10, L * .16); pair((e) => ball(body, e * cw * .62, H * .66, zf, cw * .50, H * .20, H * .13)); }
    if (is(/Irish/)) { // antlers like open hands, almost twice as wide as the animal is high
      const B = 0x8c7456; pair((e) => {
        tube([[.30, .70, -.05], [1.0, 1.25, -.55], [2.1, 1.75, -.75], [3.3, 2.35, -.55]].map(([x, y, z]) => P(x * e, y, z)), s * .24, s * .20, B); tube([[.36, .85, .05], [.62, 1.10, 1.05], [.72, 1.55, 1.75]].map(([x, y, z]) => P(x * e, y, z)), s * .13, s * .04, B);
        const hand = (off) => crisp(side(flat([[2.9, 2.0], [4.4, 1.75], [6.0, 1.85], [7.0, 2.3], [7.4, 3.2], [7.0, 4.1], [6.0, 4.6], [5.0, 4.3], [4.0, 3.6], [3.0, 2.5]]), e), P(0, 0, -.52 + off), [s, s, s], B, 'HIDE'); hand(0); hand(.08);
        for (const [x, y, u, v] of [[3.9, 3.6, 4.0, 5.3], [4.9, 4.3, 5.3, 6.1], [5.9, 4.6, 6.7, 6.2], [6.8, 4.1, 8.0, 5.3], [7.2, 3.3, 8.6, 3.9], [6.8, 2.4, 8.0, 2.2]]) tube([P(e * x, y - .25, -.45), P(e * (x + u) / 2, (y + v) / 2 - .05, -.12), P(e * u, v, .30)], s * .20, s * .04, B);
      }); ball(body, 0, H * 1.02, L * .24, cw * .5, H * .08, L * .13, C(0x5a3f28)); limb(body, [0, N0[1] - n0 * H * .7, N0[2] + H * .06], [0, N1[1] - n1 * H * 1.3, N1[2]], H * .07, H * .035, C(0x5a4028)); }
    if (is(/Dire/)) ball(head, 0, X[1] - s * .30, X[2] + s * .20, s * .92, s * .55, s * .70);
    if (is(/Sloth/)) pair((e) => { for (const t of [-1, 0, 1]) tube([[e * fx * .95 + t * r * .5, r * .75, zf + r * .9], [e * fx * .95 + t * r * .55, r * .70, zf + r * 2.0], [e * fx * .95 + t * r * .55, r * .10, zf + r * 2.6]], r * .20, r * .05, 0x3a2f24); });
    if (is(/Glypt/)) { // a dome of bony plates, a cap on the head and rings on the tail
      const shell = C(0xa8926c), amtS = { amt: .55 }; ball(body, 0, H * .96, -L * .03, cw * 1.55, H * .74, L * .50, shell, amtS); ball(body, 0, H * .80, -L * .03, cw * 1.66, H * .46, L * .535, shell, amtS); ball(head, 0, X[1] + s * .55, X[2] - s * .05, s * .66, s * .40, s * .80, shell, amtS);
      for (let i = 0; i < 44; i++) { const t = i / 44 * 6.283; crisp(SPH, [Math.sin(t) * cw * 1.68, H * .56, -L * .03 + Math.cos(t) * L * .54], [H * .055, H * .075, H * .055], i % 2 ? 0xb09a74 : 0x8f7a58, 'HIDE'); } }
    if (is(/Woolly Rhino/)) { const h1 = on(s * .72 + ml, m1 * .3), h2 = on(s * .40 + ml * .35, m0 * .8); crisp(CONE, h1, [m1 * .34, s * 4.3, m1 * .92], 0x3a2d22, 'HIDE', { rot: [.42, 0, 0] }); crisp(CONE, h2, [m1 * .30, s * 1.7, m1 * .72], 0x3a2d22, 'HIDE', { rot: [.12, 0, 0] }); } // the front horn was flat like a blade, for sweeping snow off the grass
    else if (is(/Rhino/)) { const h1 = on(s * .70 + ml, m1 * .5), h2 = on(s * .45 + ml * .35, m0 * .85); crisp(CONE, h1, [m1 * .62, s * 1.75, m1 * .70], HORN, 'HIDE', { rot: [-.12, 0, 0] }); crisp(CONE, h2, [m1 * .55, s * .85, m1 * .60], HORN, 'HIDE', { rot: [-.05, 0, 0] }); }
    if (is(/^Lion/)) { // the mane
      const dark = C(0x4a2a16), warm = C(0x7d4c26), nz = N1[2] - s * .25, ny = N1[1];
      for (let i = 0; i < 13; i++) { const t = i / 13 * 6.283, up = Math.cos(t); ball(body, Math.sin(t) * s * 1.12, ny + up * s * 1.05, nz + s * .28, s * .48, s * .56, s * .50, i % 2 ? warm : dark); }
      for (let i = 0; i < 9; i++) { const t = i / 9 * 6.283; ball(body, Math.sin(t) * s * 1.18, ny - s * .55 + Math.cos(t) * s * 1.15, nz - s * .55, s * .60, s * .70, s * .62, i % 2 ? dark : warm); }
      ball(body, 0, ny - s * 1.6, nz - s * .25, s * .72, s * .95, s * .62, dark);
    }
    if (is(/Sheep/)) { // curls of wool
      for (let i = 0; i < 130; i++) { const j = Math.sin(i * 91.7) * .5, t = i * 2.39996 + j, u = 1 - 2 * (i + .5 + j * 6) / 136, w = Math.sqrt(Math.max(0, 1 - u * u)); ball(body, Math.cos(t) * w * cw * 1.02, H - dep * .5 + Math.sin(t) * w * dep * .50, -L * .03 + u * L * .50, H * (.052 + j * .02), H * (.052 + j * .02), H * .055); }
      for (let i = 0; i < 7; i++) ball(head, (i % 3 - 1) * s * .42, X[1] + s * .72, X[2] - s * .45 + (i / 7) * s * .8, s * .34, s * .34, s * .34);
      head.forEach(p => { if (p.t === 0 && p.y < X[1] + s * .5) { p.color = MZ; p.amt = 0; } });
    }
    if (is(/Goat|Wilde/)) { const c = is(/Goat/) ? M : C(0x1c1714); limb(body, [0, b[1] - m1 * .6, b[2] - m1 * .6], [0, b[1] - m1 * 3.2, b[2] - m1 * 1.1], m1 * .62, m1 * .12, c); if (is(/Goat/)) for (let i = 0; i < 12; i++) ball(body, (i % 2 ? 1 : -1) * cw * .55, H - dep * .98, L * (.36 - i * .065), cw * .40, H * .085, L * .07); }
    if (is(/Wilde|Giraffe|Rhino/) === false && is(/Wolf/)) { ball(body, 0, N0[1] + H * .04, N0[2] + H * .03, cw * 1.10, H * .19, H * .16); ball(body, 0, H * .97, L * .15, cw * .55, H * .06, L * .28, C(0x3f3b37)); }
    if (is(/Wilde|Giraffe/)) for (let i = 0; i < 12; i++) { const t = i / 11, y = N0[1] + (N1[1] - N0[1]) * t, z = N0[2] + (N1[2] - N0[2]) * t, n = (n0 + (n1 - n0) * t) * H; crisp(SPH, [0, y + Math.cos(an) * n * .98, z - Math.sin(an) * n * .98], [H * .012, H * .048, H * .030], is(/Wilde/) ? 0x14100e : 0x6b4022, 'FUR'); }
    if (is(/^Cow/)) { ball(body, 0, H * .50, -L * .24, cw * .55, H * .085, L * .10, C(0xb98478)); pair((e) => ball(body, e * cw * .22, H * .42, -L * .24, H * .014, H * .035, H * .014, C(0xb98478))); ball(body, 0, N0[1] - H * .20, N0[2] + H * .04, cw * .20, H * .13, H * .09); }
    if (is(/Gazelle/)) pair((e) => ball(body, e * cw * .86, H - dep * .72, 0, cw * .14, H * .035, L * .30, C(0x2a1a10)));
    if (is(/Fox|Dog|Cat|Tiger|Wolf/)) ball(body, 0, N0[1] - H * .03, N0[2] + H * .055, n0 * H * .72, H * .11, H * .075, C(belly));

    // tail: its own piece, so it can swing
    const [tt, tl, tr] = q.tail, T = { at: [0, H * (tt === 'stub' ? .88 : .93) - sl * .8 + y0, -L * .48], parts: [] }, R = tr * H, l = tl * H, y1 = y0;
    const chain = (pts, r0, r1, color = M) => { for (let i = 1; i < pts.length; i++) T.parts.push({ ...K.limb(0, pts[i - 1].map(v => v * l), pts[i].map(v => v * l), r0 + (r1 - r0) * (i - 1) / (pts.length - 1), r0 + (r1 - r0) * i / (pts.length - 1)), color, amt: color === M ? amt : 0 }); };
    const puff = (p, a1, b1, c1, color) => T.parts.push({ ...K.ball(0, p[0] * l, p[1] * l, p[2] * l, a1, b1, c1), color, amt: 0 });
    if (tt === 'curl') chain([[0, 0, .08], [0, .22, -.30], [0, .62, -.50], [0, .98, -.38]], R * 1.1, R * .5);
    if (tt === 'long') chain([[0, 0, .08], [0, .08, -.28], [0, .40, -.52], [0, .80, -.52], [0, 1.0, -.34]], R, R * .7);
    if (tt === 'cat' || tt === 'tuft') { chain([[0, 0, .08], [0, -.22, -.22], [0, -.55, -.34], [0, -.72, -.52], [0, -.68, -.78]], R * 1.15, R * .8); if (tt === 'tuft') puff([0, -.68, -.80], R * 1.9, R * 1.9, R * 3.2, C(0x2c1a10)); else if (is(/Sloth|Glypt/)) puff([0, -.66, -.74], R * .8, R * .8, R * 1.3, M); else puff([0, -.68, -.80], R * .85, R * .85, R * 1.5, C(0x17110e)); }
    if (tt === 'brush') { chain([[0, 0, .08], [0, -.22, -.34], [0, -.52, -.62], [0, -.78, -.80]], R * .55, R * 1.0); puff([0, -.42, -.54], R, R * 1.6, R * 1.5, M); puff([0, -.82, -.84], R * .72, R * 1.3, R * 1.1, C(is(/Fox/) ? 0xd6cdbf : 0x2f2b28)); }
    if (tt === 'whip') { chain([[0, 0, .05], [0, -.12, -.10], [0, -.55, -.14], [0, -1, -.12]], R, R * .55); puff([0, -1.06, -.12], R * 1.5, l * .13, R * 1.5, C(0x1a1411)); }
    if (tt === 'stub') { puff([0, -.35, -.10], R, l * .55, R * .9, M); if (is(/Deer|Gazelle/)) puff([0, -.45, -.02], R * .8, l * .5, R * .8, C(0xd6cdbf)); }
    o.tail = T;
    return o;
  }

  function rabbit(def, K, o) {
    const H = def.h, col = { 0xf1f5f9: 0xd8d3c9, 0xd6b48c: 0xa5845c }[def.col] || 0x84796c, M = C(col), W = C(0xd8d2c6), ball = (to, x, y, z, a, b, c, color = M) => to.push({ ...K.ball(0, x * H, y * H, z * H, a * H, b * H, c * H), color, amt: 1 });
    const limb = (to, A, B, r0, r1, color = M) => to.push({ ...K.limb(0, A.map(v => v * H), B.map(v => v * H), r0 * H, r1 * H), color, amt: 1 }), B = o.body;
    o.coat = 'FUR'; o.k = H * .02; o.belly = [.6, W];
    ball(B, 0, .40, -.20, .30, .36, .42); ball(B, 0, .40, .18, .22, .28, .32); limb(B, [0, .48, .30], [0, .72, .46], .17, .14);
    const X = [0, .80, .56], from = X.map(v => v * H); ball(o.head, ...X, .155, .16, .22); ball(o.head, 0, .74, .72, .095, .09, .11, M); ball(o.head, 0, .72, .62, .12, .10, .12);
    for (const e of [-1, 1]) {
      ball(B, e * .22, .30, -.22, .13, .25, .28); limb(B, [e * .20, .07, -.34], [e * .20, .05, .08], .07, .06, W); limb(B, [e * .12, .34, .26], [e * .11, .06, .34], .075, .055); ball(B, e * .11, .05, .39, .055, .045, .09, W);
      const snap = { from, dir: [e * .5, 1, -.35], sink: .1 }, rot = [-.28, 0, -e * .16];
      o.crisp.push({ geo: EAR, pos: from, scale: [H * .12, H * .62, H * .05], rot, color: M, kind: 'FUR', snap }, { geo: EAR, pos: from, scale: [H * .08, H * .52, H * .035], rot, color: C(PINK), kind: 'FUR', snap, push: [0, 0, H * .035], fine: 1 });
      o.crisp.push({ geo: SPH, pos: from, scale: [H * .042, H * .046, H * .046], color: C(BLACK), kind: 'SLICK', snap: { from, dir: [e, .22, .45], sink: .4 } });
    }
    o.crisp.push({ geo: SPH, pos: from, scale: [H * .03, H * .022, H * .02], color: C(0x9a6258), kind: 'SLICK', snap: { from: [0, .76 * H, .65 * H], dir: [0, .1, 1], sink: .4 } });
    o.tail = { at: [0, .42 * H, -.60 * H], parts: [{ ...K.ball(0, 0, 0, 0, H * .12, H * .12, H * .11), color: W, amt: 1 }] };
    return o;
  }

  // body, belly, head, wing, wing tip, tail, beak, then beak shape, wing shape and neck length
  const FLYERS = {
    Bird: { 0x38bdf8: [0x3f6f96, 0xb0704a, 0x3a6a94, 0x3a6288, 0x1c2a38, 0x34567a, 0x2a2622], 0xfacc15: [0xc09a2c, 0xc8a83e, 0xc09a2c, 0x2a2722, 0x14120f, 0x1e1b17, 0xa86a3a], 0x22c55e: [0x5a7a36, 0x9aa05a, 0x557a34, 0x4a6630, 0x28301c, 0x3f5528, 0xa89a7a] },
    Hawk: [0x5a3d28, 0xb59a78, 0x4e3524, 0x4e3626, 0x1e1612, 0x7a4426, 0x2a2622, 'hook', 'broad'], Eagle: [0x3a2619, 0x33211a, 0xd6d0c2, 0x38261a, 0x15100c, 0xd0cabc, 0xc08a28, 'hook', 'broad'], Falcon: [0x555f6a, 0xb9ad9a, 0x2e343c, 0x4c5660, 0x1a1e24, 0x555f6a, 0x3a3630, 'hook', 'sharp'],
    Parrot: [0x2f7a2c, 0x5f9238, 0x9c2a22, 0x2c6c34, 0x1f3f7a, 0x8a2a20, 0xb5aa94, 'hook', 'short', 0, 1.7], Cardinal: [0x9c2620, 0xa8322a, 0xa02420, 0x7a2420, 0x3a1614, 0x80241e, 0xb86a38, 'cone', 'short'], 'Blue Jay': [0x35588c, 0xb4b2ac, 0x3c629a, 0x2f5490, 0x161d2a, 0x34589a, 0x1a1a1c, 'cone', 'short'],
    Pigeon: [0x6f757c, 0x7d838a, 0x3c4a52, 0x80868c, 0x2c3036, 0x50565c, 0x2e2a28, 'cone', 'sharp'], Toucan: [0x141210, 0xcfc4a4, 0x141210, 0x161412, 0x0c0b0a, 0x141210, 0xc0702a, 'huge', 'short'], Flamingo: [0xc88078, 0xcf9288, 0xca8078, 0xc46a60, 0x14100f, 0xc88078, 0x3a2c2a, 'bent', 'broad', 1.15], Swan: [0xd8d4ca, 0xd4cfc4, 0xd8d4ca, 0xd6d2c8, 0xd0cbc0, 0xd6d2c8, 0xb8702c, 'flat', 'broad', 1.0],
    Kingfisher: [0x25648a, 0xb0622c, 0x215a80, 0x22607e, 0x15303e, 0x20587a, 0x1c1a19, 'long', 'short']
  };
  const WING = { // (out from the body, front to back); the fingers are the flight feathers
    short: [[0, .50], [.40, .66], [.78, .42], [1, -.05], [.92, -.30], [.80, -.32], [.74, -.52], [.60, -.50], [.50, -.66], [.34, -.60], [.18, -.62], [0, -.48]],
    sharp: [[0, .46], [.34, .74], [.66, .44], [1, -.42], [.86, -.36], [.70, -.28], [.52, -.40], [.34, -.50], [.16, -.52], [0, -.46]],
    broad: [[0, .48], [.36, .62], [.72, .58], [.96, .40], [1, .26], [.86, .22], [1, .06], [.86, .02], [.98, -.16], [.83, -.16], [.90, -.36], [.74, -.34], [.62, -.50], [.46, -.50], [.30, -.60], [.14, -.56], [0, -.48]]
  };
  function beak(o, kind, at, s, color) {
    const add = (geo, scale, rot, p = [0, 0, 0], c = color) => o.crisp.push({ geo, pos: at.map((v, i) => v + p[i] * s), scale: scale.map(v => v * s), rot, color: C(c), kind: 'SLICK' });
    if (kind === 'hook') { add(CONE, [.34, .75, .40], [1.72, 0, 0]); add(CONE, [.18, .42, .18], [2.75, 0, 0], [0, -.02, .48]); }
    else if (kind === 'huge') { add(horn([[0, .1, -.1], [0, .22, .9], [0, 0, 1.9], [0, -.35, 2.4]], .42, .10), [.8, 1, 1]); add(SPH, [.10, .12, .12], [0, 0, 0], [0, -.34, 2.36], BLACK); }
    else if (kind === 'bent') { add(horn([[0, .05, -.1], [0, 0, .6], [0, -.55, 1.0]], .30, .10), [.9, 1, 1]); }
    else if (kind === 'flat') { add(SPH, [.34, .17, .72], [.16, 0, 0], [0, -.04, .42]); add(SPH, [.12, .14, .14], [0, 0, 0], [0, .12, .02], BLACK); }
    else add(CONE, [kind === 'long' ? .20 : .28, kind === 'long' ? 1.9 : .75, .26], [1.62, 0, 0]);
  }
  function flyer(def, K, o) {
    let c = FLYERS[def.kind]; if (!c) return null; if (!Array.isArray(c)) c = c[def.col] || c[0x38bdf8];
    const w = def.w, [bc, belly, hc, wc, tip, tc, bk, shape = 'cone', wing = 'short', nk = 0, tailLen = 1] = c, M = C(bc), HC = C(hc), y = .06, big = wing !== 'short';
    const ball = (to, x, yy, z, a, b, d, color = M) => to.push({ ...K.ball(0, x * w, y + yy * w, z * w, a * w, b * w, d * w), color, amt: 1 }), limb = (to, A, B, r0, r1, color = M) => to.push({ ...K.limb(0, [A[0] * w, y + A[1] * w, A[2] * w], [B[0] * w, y + B[1] * w, B[2] * w], r0 * w, r1 * w), color, amt: 1 });
    o.coat = 'FEATHER'; o.k = w * .018; o.belly = [.95, C(belly)]; o.wing = -w * .13; o.swift = true;
    ball(o.body, 0, 0, .06, .155, .155, .30); ball(o.body, 0, -.02, .16, .145, .15, .20); limb(o.body, [0, 0, -.05], [0, .03, -.44], .135, .045);
    let X = [0, .12, .42];
    if (nk) { X = [0, .16, .42 + nk * .62]; limb(o.body, [0, .02, .26], [0, .02, .50], .10, .052, HC); limb(o.body, [0, .02, .50], [0, .12, X[2]], .050, .042, HC); } else limb(o.body, [0, .02, .20], [0, .10, .38], .13, .10, HC);
    const s = nk ? .082 : big ? .10 : .115; ball(o.head, ...X, s, s * .95, s * 1.12, HC); if (def.kind === 'Cardinal' || def.kind === 'Blue Jay') limb(o.head, [0, X[1] + s * .5, X[2]], [0, X[1] + s * 1.9, X[2] - s * 1.1], s * .55, s * .10, HC);
    if (def.kind === 'Toucan') ball(o.body, 0, .02, .34, .11, .11, .10, C(belly));
    const from = [0, y + X[1] * w, X[2] * w], S = s * w; beak(o, shape, [0, from[1] - S * .12, from[2] + S * .85], S, bk);
    const span = w * (big ? 1.25 : .95), chord = w * (big ? .50 : .46);
    for (const e of [-1, 1]) {
      o.crisp.push({ geo: SPH, pos: from, scale: [S * .21, S * .21, S * .21], color: C(BLACK), kind: 'SLICK', snap: { from, dir: [e, .28, .55], sink: .4 } });
      o.crisp.push({ geo: side(level(WING[wing]), e), pos: [e * w * .09, y + w * .07, w * .10], scale: [span, 1, chord], color: C(wc), tip: C(tip), edge: span * .62, kind: 'FEATHER', wing: 1 });
      o.crisp.push({ geo: side(level(WING[wing]), e), pos: [e * w * .09, y + w * .085, w * .16], scale: [span * .60, 1, chord * .62], color: C(wc).multiplyScalar(1.25), kind: 'FEATHER', wing: 1, fine: 1 });
      if (nk > 1) o.crisp.push({ geo: horn([[e * .04, -.06, -.30], [e * .04, -.02, -.80], [e * .04, 0, -1.30]], .022, .014), pos: [0, y, 0], scale: [w, w, w], color: C(0xb8746a), kind: 'SKINNY' });
    }
    const tl = .42 * tailLen; o.tail = { at: [0, y + w * .03, -w * .38], parts: [], crisp: [{ geo: level([[-.05, 0], [-.15, -tl * .9], [-.07, -tl * .96], [0, -tl], [.07, -tl * .96], [.15, -tl * .9], [.05, 0]]), pos: [0, 0, 0], scale: [w, 1, w], color: C(tc), kind: 'FEATHER' }] };
    return o;
  }

  function groundBird(def, K, o) {
    const duck = def.kind === 'Duck', pea = def.kind === 'Peacock', ost = /Ostrich/.test(def.kind), u = duck ? def.h * 1.25 : pea ? def.h * 1.05 : def.h;
    const [bc, hc, wc, lc] = (duck ? [0x8d8678, 0x1d5138, 0x6a6052, 0xb8702c] : pea ? [0x1d4f7c, 0x1b4a86, 0x6b6250, 0x5f564a] : [0x1a1816, 0x9a7a6c, 0x141211, 0xa07c6c]).map(C), M = bc;
    const ball = (to, x, y, z, a, b, c, color = M, p = {}) => to.push({ ...K.ball(0, x * u, y * u, z * u, a * u, b * u, c * u), color, amt: 1, ...p }), limb = (to, A, B, r0, r1, color = M, p = {}) => to.push({ ...K.limb(0, A.map(v => v * u), B.map(v => v * u), r0 * u, r1 * u), color, amt: 1, ...p });
    const crisp = (geo, pos, scale, color, kind, p = {}) => o.crisp.push({ geo, pos: pos.map(v => v * u), scale: scale.map(v => v * u), color: o.color(color), kind, ...p }), B = o.body, leg = { leg: 1 };
    o.coat = 'FEATHER'; o.k = u * .012; o.biped = true; let X, s;
    if (duck) {
      o.gait = u * .34; ball(B, 0, .46, -.06, .28, .25, .48); ball(B, 0, .48, .26, .23, .23, .24, C(0x4e2f20)); limb(B, [0, .55, -.34], [0, .68, -.66], .15, .05); limb(B, [0, .56, .34], [0, .86, .44], .13, .095, C(0xcfc9bc)); limb(B, [0, .72, .42], [0, .98, .46], .105, .10, hc);
      X = [0, 1.02, .50]; s = .135; beak(o, 'flat', [0, .98 * u, .62 * u], s * u * 1.05, 0xb88a28);
      for (const e of [-1, 1]) { ball(B, e * .24, .50, -.12, .07, .17, .38, wc); ball(B, e * .285, .46, -.28, .03, .05, .12, C(0x2c4a8c)); limb(B, [e * .11, .34, .02], [e * .11, .04, .04], .05, .035, lc, leg); crisp(level([[0, -.10], [-.10, .20], [0, .16], [.10, .20]]), [e * .11, .022, .06], [1, 1, 1], lc, 'SKINNY', leg); }
      o.tail = { at: [0, .66 * u, -.58 * u], parts: [{ ...K.limb(0, [0, 0, 0], [0, .07 * u, -.18 * u], .06 * u, .015 * u), color: C(0xcfc9bc), amt: 1 }] };
    } else if (pea) {
      o.gait = u * .42; ball(B, 0, .58, -.02, .17, .18, .36, C(0x25566a)); ball(B, 0, .60, .20, .15, .17, .18); limb(B, [0, .66, .26], [0, .98, .40], .115, .062); limb(B, [0, .96, .40], [0, 1.22, .40], .060, .046);
      X = [0, 1.27, .43]; s = .065; beak(o, 'cone', [0, 1.26 * u, .48 * u], s * u * 1.1, 0x8a8272);
      for (const e of [-1, 1]) { ball(B, e * .155, .60, -.08, .045, .12, .27, wc); limb(B, [e * .075, .46, 0], [e * .075, .22, -.03], .052, .020, lc, leg); limb(B, [e * .075, .23, -.03], [e * .075, .03, .0], .020, .017, lc, leg); for (const t of [-1, 0, 1]) crisp(CONE, [e * .075, .014, 0], [.012, .11, .012], lc, 'SKINNY', { ...leg, rot: [Math.PI / 2, 0, -t * .5] }); crisp(SPH, [e * .042, 1.285, .462], [.016, .022, .012], 0xd8d4ca, 'FEATHER', { fine: 1 }); }
      for (let i = -2; i <= 2; i++) { crisp(CONE, [0, 1.31, .42], [.004, .13, .004], hc, 'FEATHER', { rot: [-.25 + i * .20, 0, 0] }); crisp(SPH, [0, 1.31 + Math.cos(-.25 + i * .2) * .13, .42 + Math.sin(-.25 + i * .2) * .13], [.013, .018, .013], 0x1f6a86, 'FEATHER'); }
      const T = o.tail = { at: [0, .62 * u, -.26 * u], parts: [], crisp: [] }, tilt = -.16; // the long train, with its eyes
      T.crisp.push({ geo: level([[-.08, .02], [-.26, -.50], [-.36, -1.05], [-.26, -1.42], [0, -1.55], [.26, -1.42], [.36, -1.05], [.26, -.50], [.08, .02]]), pos: [0, 0, 0], rot: [tilt, 0, 0], scale: [u, 1, u], color: C(0x3f5c26), kind: 'FEATHER' });
      for (let r = 0; r < 5; r++) for (let i = 0; i < 4 + r; i++) { const wide = [.17, .25, .31, .30, .22][r], x = wide * (2 * (i + .5) / (4 + r) - 1), z = -.46 - r * .235 + x * x * 2.2 + (i % 2 ? .05 : -.04), y = -Math.sin(-tilt) * -z + .012; [[.046, 0x8a6a2a], [.030, 0x1f7a7c], [.016, 0x141f52]].forEach(([q, c], j) => T.crisp.push({ geo: SPH, pos: [x * u, (y + j * .004) * u, z * u], scale: [q * .8 * u, .006 * u, q * u], rot: [tilt, 0, 0], color: C(c), kind: 'FEATHER', fine: 1 })); }
    } else if (/Moa|Vorombe/.test(def.kind)) { // the great flightless birds that are gone: no wings at all on a moa, legs like pillars, a shaggy coat
      const egg = def.kind === 'Vorombe', stout = def.kind === 'Heavy-footed Moa', b = egg ? 1.32 : stout ? 1.38 : 1.06, g = egg ? 1.55 : stout ? 1.75 : 1.15, F = C(egg ? 0x54443a : stout ? 0x86694a : 0x6a4c34), F2 = C(egg ? 0x3c302a : stout ? 0x664d36 : 0x4c3626), N = C(egg ? 0x8c7466 : stout ? 0x8a6e50 : 0x75583e), L = C(egg ? 0x7c7266 : 0x8f8060), top = stout ? .93 : 1.06, fz = stout ? .40 : .36;
      o.coat = 'FUR'; o.gait = u * .46; ball(B, 0, .60, -.05, .150 * b, .145 * b, .25 * Math.sqrt(b), F); ball(B, 0, .63, -.14, .140 * b, .125 * b, .19, F2); ball(B, 0, .55, -.27, .095 * b, .11 * b, .11, F2); ball(B, 0, .58, .12, .105 * b, .115 * b, .13, F);
      limb(B, [0, .60, .16], [0, .655, .27], .078 * b, .050 * b, F); limb(B, [0, .655, .27], [0, .80, .315], .050 * b, .036 * b, N); limb(B, [0, .80, .315], [0, top - .07, .30], .036 * b, .030 * b, N); limb(B, [0, top - .07, .30], [0, top, fz - .03], .030 * b, .030 * b, N);
      X = [0, top + .012, fz]; s = egg ? .050 : .043; hc.copy(N); beak(o, egg ? 'cone' : 'flat', [0, (top + .002) * u, (fz + .028) * u], s * u * (egg ? 1.5 : 1.0), egg ? 0xa89a80 : 0x6e6250);
      for (const e of [-1, 1]) { const x = e * .082 * Math.sqrt(b); ball(B, x, .50, -.02, .070 * g ** .5, .12, .085 * g ** .5, F); limb(B, [x, .52, 0], [x, .32, .045], .062 * g ** .6, .036 * g ** .8, L, leg); limb(B, [x, .33, .045], [x, .22, -.005], .034 * g ** .8, .029 * g ** .8, L, leg); limb(B, [x, .23, -.005], [x, .035, .015], .027 * g ** .8, .026 * g ** .8, L, leg); for (const t of [-1, 0, 1]) limb(B, [x, .020, .02], [x + t * .045 * g ** .5, .012, .115 - Math.abs(t) * .02], .020 * g ** .5, .010 * g ** .5, L, leg); if (egg) ball(B, x * 1.75, .60, .02, .012, .03, .04, F2); }
    } else {
      o.gait = u * .46; ball(B, 0, .60, -.03, .145, .135, .23); ball(B, 0, .64, -.10, .125, .11, .18); for (const [x, y, z] of [[0, .65, -.25], [.05, .60, -.26], [-.05, .60, -.26], [0, .56, -.24]]) ball(B, x, y, z, .055, .075, .06, C(0xcfc9bc));
      limb(B, [0, .62, .14], [0, .72, .22], .062, .036, hc); limb(B, [0, .72, .22], [0, .92, .21], .034, .028, hc); limb(B, [0, .92, .21], [0, 1.06, .25], .028, .026, hc); X = [0, 1.075, .275]; s = .036; beak(o, 'flat', [0, 1.068 * u, .30 * u], s * u * 1.05, 0x8a6f5c);
      for (const e of [-1, 1]) { ball(B, e * .13, .60, -.04, .035, .10, .18, wc); ball(B, e * .125, .55, -.17, .035, .045, .07, C(0xcfc9bc)); limb(B, [e * .068, .56, 0], [e * .068, .33, .035], .062, .030, lc, leg); limb(B, [e * .068, .34, .035], [e * .068, .25, -.01], .028, .022, lc, leg); limb(B, [e * .068, .26, -.01], [e * .068, .03, .02], .020, .016, lc, leg); ball(B, e * .068, .014, .045, .020, .014, .045, lc, leg); }
    }
    ball(o.head, X[0], X[1], X[2], s * .92, s * .95, s * 1.15, hc); const from = X.map(v => v * u);
    for (const e of [-1, 1]) o.crisp.push({ geo: SPH, pos: from, scale: Array(3).fill(s * u * (ost ? .30 : .18)), color: C(BLACK), kind: 'SLICK', snap: { from, dir: [e, .25, .45], sink: .4 } });
    return o;
  }

  function swimmer(def, K, o) {
    const { w, h, d, kind } = def, big = /Dolphin|Shark|Whale/.test(kind), koi = kind === 'Koi';
    const [bc, belly, fin] = { Dolphin: [0x62707c, 0xb9bcba, 0x55626e], Shark: [0x555d63, 0xc0c0ba, 0x4a5258], Whale: [0x2c3944, 0x8f9aa0, 0x26323c], Koi: [0xd0c8ba, 0xd6d0c4, 0xc9a088] }[kind] || { 0xf97316: [0xc8611e, 0xd08a4a, 0xc2601f], 0x2563eb: [0x24508c, 0xb89a3a, 0xb8942c], 0x94a3b8: [0x7d878f, 0xc4c6c4, 0x6b757e], 0x22d3ee: [0x3a8a94, 0xa8c0bc, 0x4a98a0] }[def.col] || [def.col, def.col, def.col];
    const M = C(bc), F = C(fin), ball = (to, x, y, z, a, b, c, color = M) => to.push({ ...K.ball(0, x, y, z, a, b, c), color, amt: 1 }), limb = (to, A, B, r0, r1, flatX = 1) => to.push({ ...K.limb(0, A, B, r0, r1), sx: flatX, color: M, amt: 1 }), B = o.body;
    const crisp = (geo, pos, scale, p = {}) => o.crisp.push({ geo, pos, scale, color: F, kind: 'SLICK', ...p });
    o.snapAll = true; o.coat = 'SLICK'; o.k = h * .03; o.belly = [1, C(belly)];
    const X = [0, 0, w * .34];
    ball(B, 0, 0, w * .10, d * .46, h * .46, w * .32); limb(B, [0, 0, -w * .02], [0, 0, -w * .45], h * (big ? .36 : .40), h * .07, Math.min(1, d / h * 1.05)); ball(o.head, 0, -h * .01, w * .28, d * .38, h * .36, w * .17);
    if (kind === 'Dolphin') { limb(o.head, [0, -h * .12, w * .38], [0, -h * .15, w * .56], h * .15, h * .075); ball(o.head, 0, h * .06, w * .36, d * .30, h * .26, w * .09); }
    if (kind === 'Shark') limb(o.head, [0, h * .02, w * .32], [0, h * .05, w * .54], h * .30, h * .07);
    if (kind === 'Whale') { ball(o.head, 0, -h * .06, w * .38, d * .40, h * .34, w * .14); }
    if (!big) limb(o.head, [0, 0, w * .30], [0, -h * .04, w * .48], h * .30, h * .11, Math.min(1, d / h));
    const eye = big ? h * (kind === 'Whale' ? .028 : .045) : h * .058, from = [0, big ? 0 : h * .05, w * (big ? .33 : .30)];
    for (const e of [-1, 1]) {
      if (!big) o.crisp.push({ geo: SPH, pos: from, scale: [eye * 1.45, eye * 1.45, eye * 1.45], color: C(0xc0b48c), kind: 'SLICK', snap: { from, dir: [e, .12, .5], sink: .75 } });
      o.crisp.push({ geo: SPH, pos: from, scale: [eye, eye, eye], color: C(BLACK), kind: 'SLICK', snap: { from, dir: [e, big ? -.05 : .12, .5], sink: big ? .4 : .2 } });
      crisp(side(level([[0, .12], [.55, -.12], [1, -.62], [.62, -.58], [.22, -.40], [0, -.26]]), e), [e * d * .36, -h * .20, w * .16], [d * (kind === 'Whale' ? 1.1 : big ? 1.15 : .9), 1, w * (big ? .24 : .26)], { rot: [0, 0, -e * (big ? .42 : .75)] });
      if (kind === 'Shark') for (let i = 0; i < 4; i++) crisp(SPH, [e * d * (.425 - i * .002), h * .02, w * (.215 - i * .024)], [d * .02, h * .12, w * .003], { color: C(0x22282c), fine: 1 });
    }
    crisp(upright(big ? [[.30, 0], [-.10, .62], [-.42, 1], [-.34, .50], [-.36, 0]] : [[.55, 0], [.30, .62], [-.05, .80], [-.45, .62], [-.70, .30], [-.62, 0]]), [0, h * .38, -w * .02], [1, h * (kind === 'Whale' ? .22 : big ? .62 : .50), w * .30]);
    if (!big) crisp(upright([[.2, 0], [0, -.7], [-.5, -.55], [-.4, 0]]), [0, -h * .34, -w * .10], [1, h * .42, w * .24]);
    if (kind === 'Shark') crisp(upright([[.2, 0], [-.3, .9], [-.3, 0]]), [0, h * .16, -w * .30], [1, h * .2, w * .10]);
    const flukes = /Dolphin|Whale/.test(kind), T = flukes ? level([[0, .10], [.45, -.12], [1, -.62], [.55, -.55], [.12, -.50], [0, -.40], [-.12, -.50], [-.55, -.55], [-1, -.62], [-.45, -.12]]) : upright(kind === 'Shark' ? [[.15, .04], [-.45, .62], [-.95, 1.1], [-.62, .35], [-.46, 0], [-.60, -.30], [-.75, -.58], [-.30, -.34], [.15, -.04]] : [[.12, .10], [-.45, .62], [-1, .85], [-.74, .30], [-.66, 0], [-.74, -.30], [-1, -.85], [-.45, -.62], [.12, -.10]]);
    o.tail = { at: [0, 0, -w * .42], parts: [], crisp: [{ geo: T, pos: [0, 0, 0], scale: flukes ? [d * (kind === 'Whale' ? 1.05 : 1), 1, w * .20] : [1, h * (big ? .85 : .62), w * (koi ? .36 : .26)], color: F, kind: 'SLICK' }] };
    if (def.col === 0xf97316 && !koi) { const W = C(0xd6d2c8), N = C(0x171412); o.paint = (x, y, z) => { const t = z / w + Math.abs(y / h) * .05, q = [[.19, .042], [-.04, .05], [-.30, .032]].map(([c, r]) => Math.abs(t - c) - r); const m = Math.min(...q); return m < 0 ? W : m < .016 ? N : null; }; }
    B.push(...o.head.splice(0)); // one streamlined piece, without a seam at the neck
    if (koi) { const R = C(0xb03a18); o.paint = (x, y, z) => Math.sin(z / w * 13 + 1) + Math.sin(x / d * 5 + z / w * 6) * .6 > .25 && y > -h * .15 ? R : null; }
    return o;
  }

  function reptile(def, K, o) {
    const { w, h, d } = def, croc = def.kind === 'Crocodile', M = C(croc ? 0x4c4c2c : 0x77633a), S = C(croc ? 0x44452a : 0x6f7350), B = o.body;
    const ball = (to, x, y, z, a, b, c, color = M) => to.push({ ...K.ball(0, x, y, z, a, b, c), color, amt: color === M ? 1 : 0 }), limb = (to, P, Q, r0, r1, color = M, p = {}) => to.push({ ...K.limb(0, P, Q, r0, r1), color, amt: color === M ? 1 : 0, ...p });
    if (!croc) { // sea turtle
      o.coat = 'GIRAFFE'; o.k = h * .04; ball(B, 0, 0, 0, d * .46, h * .36, w * .38); ball(B, 0, -h * .16, 0, d * .40, h * .22, w * .36, C(0xb5a67c)); limb(B, [0, -h * .02, w * .32], [0, h * .08, w * .46], h * .26, h * .22, S); ball(o.head, 0, h * .12, w * .50, h * .27, h * .27, h * .36, S);
      for (const e of [-1, 1]) { const p = { sz: .34 }; B.push({ ...K.limb(0, [e * d * .34, -h * .08, w * .24], [e * d * .85, -h * .20, w * .02], w * .085, w * .035, .45), color: S, amt: 0 }, { ...K.limb(0, [e * d * .28, -h * .10, -w * .28], [e * d * .52, -h * .18, -w * .42], w * .055, w * .035, .45), color: S, amt: 0 }); o.crisp.push({ geo: SPH, pos: [0, 0, 0], scale: [h * .055, h * .06, h * .06], color: C(BLACK), kind: 'SLICK', snap: { from: [0, h * .14, w * .51], dir: [e, .3, .6], sink: .4 } }); }
      o.tail = { at: [0, -h * .08, -w * .36], parts: [{ ...K.limb(0, [0, 0, 0], [0, 0, -w * .08], h * .12, h * .03), color: S, amt: 0 }] }; return o;
    }
    o.coat = 'HIDE'; o.k = h * .035; o.belly = [.8, C(0x9a9068)];
    ball(B, 0, 0, 0, d * .42, h * .44, w * .27); ball(B, 0, -h * .02, w * .18, d * .34, h * .36, w * .14); limb(B, [0, 0, w * .22], [0, h * .04, w * .36], h * .40, h * .34); limb(B, [0, 0, -w * .18], [0, 0, -w * .34], h * .42, h * .30);
    const X = [0, h * .08, w * .40]; ball(o.head, ...X, d * .25, h * .30, w * .085); o.head.push({ ...K.limb(0, [0, h * .06, w * .44], [0, -h * .02, w * .70], d * .20, d * .10, .62), color: M, amt: 1 }, { ...K.limb(0, [0, -h * .10, w * .42], [0, -h * .10, w * .69], d * .17, d * .085, .5), color: C(0x8a8160), amt: 0 }); ball(o.head, 0, h * .05, w * .695, d * .115, h * .14, w * .025);
    for (const e of [-1, 1]) {
      ball(o.head, e * d * .13, h * .33, w * .405, d * .065, h * .13, w * .026); o.crisp.push({ geo: SPH, pos: [e * d * .165, h * .36, w * .41], scale: [d * .045, d * .05, d * .055], color: C(0x9a8a2c), kind: 'SLICK' }, { geo: SPH, pos: [e * d * .195, h * .36, w * .412], scale: [d * .018, d * .042, d * .018], color: C(BLACK), kind: 'SLICK' });
      for (const z of [.20, -.18]) { limb(B, [e * d * .30, -h * .08, w * z], [e * d * .62, -h * .22, w * (z - .02)], h * .20, h * .15); limb(B, [e * d * .62, -h * .22, w * (z - .02)], [e * d * .66, -h * .50, w * (z + .05)], h * .14, h * .11); }
      for (let i = 0; i < 9; i++) o.crisp.push({ geo: CONE, pos: [e * d * (.185 - i * .009), -h * .06, w * (.47 + i * .027)], scale: [d * .014, h * .12, d * .014], rot: [Math.PI, 0, 0], color: C(IVORY), kind: 'SLICK', fine: 1 });
    }
    for (let r = -1; r <= 1; r++) for (let i = 0; i < 11; i++) o.crisp.push({ geo: CONE, pos: [r * d * .14, h * (.40 - Math.abs(r) * .03) - Math.abs(i - 5) * h * .012, w * (.22 - i * .046)], scale: [d * .05, h * .16, w * .020], color: C(0x3a3a22), kind: 'HIDE' });
    const T = o.tail = { at: [0, 0, -w * .32], parts: [], crisp: [] }; [[0, -.16, .31, .20], [-.16, -.34, .20, .11], [-.34, -.50, .11, .03]].forEach(([p, q, r0, r1]) => T.parts.push({ ...K.limb(0, [0, 0, w * p], [0, 0, w * q], h * r0, h * r1), color: M, amt: 1 }));
    for (let i = 0; i < 12; i++) T.crisp.push({ geo: CONE, pos: [0, h * (.26 - i * .018), -w * (.02 + i * .038)], scale: [d * .02, h * .22, w * .018], color: C(0x3a3a22), kind: 'HIDE' });
    return o;
  }

  function shore(def, K, o) {
    const peng = def.kind === 'Penguin', B = o.body, M = C(peng ? 0x17191d : 0x4e3626), W = C(0xd4cfc4), ball = (to, x, y, z, a, b, c, color = M) => to.push({ ...K.ball(0, x, y, z, a, b, c), color, amt: 1 }), limb = (to, P, Q, r0, r1, color = M, sz = 1) => to.push({ ...K.limb(0, P, Q, r0, r1, sz), color, amt: 1 });
    let X, s;
    if (peng) {
      o.coat = 'FEATHER'; o.k = .008; ball(B, 0, .30, -.015, .145, .24, .135); ball(B, 0, .28, .045, .118, .21, .10, W); limb(B, [0, .46, 0], [0, .60, .01], .10, .075); ball(B, 0, .52, .05, .062, .05, .045, C(0xb8863a)); X = [0, .64, .03]; s = .078; ball(o.head, ...X, s, s * .95, s * 1.1);
      o.crisp.push({ geo: horn([[0, 0, 0], [0, .004, .06], [0, -.016, .12]], .022, .005), pos: [0, .635, .095], scale: [1, 1, 1], color: C(0x2a211c), kind: 'SLICK' });
      for (const e of [-1, 1]) { B.push({ ...K.limb(0, [e * .135, .45, 0], [e * .205, .20, -.02], .046, .024, 1), sx: .45, color: M, amt: 1 }); ball(o.head, e * .052, .625, .02, .030, .042, .034, C(0xb8863a)); ball(B, e * .065, .022, .05, .042, .020, .075, C(0x2f2a28)); }
      o.tail = { at: [0, .09, -.10], parts: [{ ...K.limb(0, [0, .02, 0], [0, -.05, -.08], .045, .012), color: M, amt: 1 }] };
    } else {
      o.coat = 'SLICK'; o.k = .015; ball(B, 0, .24, .05, .20, .20, .36); limb(B, [0, .20, -.15], [0, .09, -.62], .17, .055); limb(B, [0, .30, .25], [0, .58, .42], .18, .115); ball(B, 0, .30, .33, .155, .17, .13); X = [0, .64, .48]; s = .105; ball(o.head, ...X, s * .95, s * .95, s * 1.15); limb(o.head, [0, .62, .54], [0, .60, .66], .070, .048); ball(o.head, 0, .595, .66, .055, .040, .035);
      o.crisp.push({ geo: SPH, pos: [0, .625, .69], scale: [.022, .016, .014], color: C(BLACK), kind: 'SLICK' });
      for (const e of [-1, 1]) { B.push({ ...K.limb(0, [e * .16, .20, .24], [e * .42, .025, .16], .085, .040, .30), color: C(0x36241a), amt: 0 }, { ...K.limb(0, [e * .05, .07, -.60], [e * .17, .02, -.82], .050, .030, .35), color: C(0x36241a), amt: 0 }); o.crisp.push({ geo: CONE, pos: [e * .098, .655, .455], scale: [.012, .045, .012], rot: [-.6, 0, -e * 2.3], color: M, kind: 'SLICK' }); for (let i = 0; i < 3; i++) o.crisp.push({ geo: CONE, pos: [e * .045, .595 - i * .008, .67], scale: [.0022, .10, .0022], rot: [.5, 0, -e * (1.45 + i * .16)], color: C(0xb5a994), kind: 'SLICK', fine: 1 }); }
    }
    for (const e of [-1, 1]) o.crisp.push({ geo: SPH, pos: X, scale: Array(3).fill(s * (peng ? .17 : .18)), color: C(BLACK), kind: 'SLICK', snap: { from: X, dir: [e, .30, .75], sink: .35 } });
    return o;
  }

  function butterfly(def, K, o) {
    const s = def.d * .62, c = def.col === 0xf472b6 ? 0xb8562c : 0x2f6a9c; o.wing = -s * .05; o.swift = true;
    for (const e of [-1, 1]) for (const [pts, p] of [[[[0, .10], [.45, .80], [.95, .85], [.90, .35], [.55, 0], [0, -.05]], 0], [[[0, .05], [.55, .05], [.75, -.30], [.50, -.72], [.22, -.60], [0, -.12]], .002]]) o.crisp.push({ geo: side(level(pts), e), pos: [e * s * .03, p, 0], scale: [s, 1, s], color: C(c), tip: C(0x14100e), edge: s * .62, kind: 'FEATHER', wing: 1 });
    o.crisp.push({ geo: SPH, pos: [0, 0, 0], scale: [s * .06, s * .06, s * .42], color: C(0x1a1512), kind: 'FUR' });
    return o;
  }

  window.VyomaAnimals = function (def, K) { // K: the soft-part makers from graphics.js
    const o = plan('FUR');
    if (LEGS4[def.kind]) return fourLegs(def, K, o, LEGS4[def.kind]);
    if (def.isButterfly) return butterfly(def, K, o);
    if (def.kind === 'Rabbit') return rabbit(def, K, o);
    if (/Duck|Peacock|Ostrich|Moa|Vorombe/.test(def.kind)) return groundBird(def, K, o);
    if (/Crocodile|Turtle/.test(def.kind)) return reptile(def, K, o);
    if (/Penguin|SeaLion/.test(def.kind)) return shore(def, K, o);
    if (/Fish|Koi|Dolphin|Shark|Whale/.test(def.kind)) return swimmer(def, K, o);
    return flyer(def, K, o);
  };
})();
