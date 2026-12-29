import * as THREE from 'three';
import * as E from './engine.js';
import * as X from './textures.js';
const { TAU, RAD, GEAR, SHAFTS, FRONT, SKY0 } = E;

const TH = 1.3;                         // wheel thickness, mm
const COL = { bronze: 0xd4a263, pale: 0xf0cf94, dark: 0xa86a34, steel: 0xe6d3b0 };
const HI = new THREE.Color(0xff8a1f);

function gearShape(N, m, { spokes, holes = [], hub = 0 } = {}) {
  const s = new THREE.Shape(), rt = m * (N / 2 + .82), rr = m * (N / 2 - .95), p = TAU / N; // triangular teeth, as on the original
  for (let i = 0; i < N; i++) { const a = i * p; for (const [r, d] of [[rt, -.07], [rt, .07], [rr, .46], [rr, .54]]) { const q = a + d * p, x = r * Math.cos(q), y = r * Math.sin(q); i || d > -.07 ? s.lineTo(x, y) : s.moveTo(x, y); } }
  if (hub) s.holes.push(new THREE.Path().absarc(0, 0, hub, 0, TAU, true));
  if (spokes) { const { n, r0, r1, half } = spokes;
    for (let i = 0; i < n; i++) { const a0 = i * TAU / n, a1 = a0 + TAU / n, h = new THREE.Path(), o0 = Math.asin(half / r1), i0 = Math.asin(half / r0);
      h.absarc(0, 0, r1, a0 + o0, a1 - o0, false); h.absarc(0, 0, r0, a1 - i0, a0 + i0, true); h.closePath(); s.holes.push(h); } }
  for (const h of holes) s.holes.push(h);
  return s;
}
const circle = (x, y, r) => new THREE.Path().absarc(x, y, r, 0, TAU, true);
function slotPath(a, r0, r1, w) { const h = new THREE.Path(), c = Math.cos(a), s = Math.sin(a), P = (r, t) => [r * c - t * s, r * s + t * c];
  h.moveTo(...P(r0, -w)); for (let i = 0; i <= 8; i++) { const q = -Math.PI / 2 + i * Math.PI / 8; h.lineTo(...P(r1 + w * Math.cos(q), w * Math.sin(q))); } for (let i = 0; i <= 8; i++) { const q = Math.PI / 2 + i * Math.PI / 8; h.lineTo(...P(r0 + w * Math.cos(q), w * Math.sin(q))); } return h; }
const extrude = (shape, d, seg = 10) => { const g = new THREE.ExtrudeGeometry(shape, { depth: d, bevelEnabled: false, curveSegments: seg }); g.translate(0, 0, -d / 2); return g; };
const annulus = (r0, r1, d, seg = 72) => { const s = new THREE.Shape().absarc(0, 0, r1, 0, TAU, false); s.holes.push(circle(0, 0, r0)); return extrude(s, d, seg); };

export function createModel(aniso, english = false) {
  X.setEnglish(english); const lettered = []; // [material, function that redraws its picture]
  const letterMat = draw => { const m = faceMat(draw()); lettered.push([m, draw]); return m; };
  const root = new THREE.Group(); root.scale.setScalar(.1);
  const maps = X.gearTextures(), pick = [], zItems = [], spans = [], mats = [], groups = { wood: [], plate: [], dial: [], inner: [] };
  const metalMat = (color, o = {}) => { const m = new THREE.MeshStandardMaterial({ color, metalness: .8, roughness: .58, map: maps.clean, roughnessMap: maps.rough, ...o }); m.userData.base = new THREE.Color(color); mats.push(m); return m; };
  const faceMat = (map, o = {}) => { const m = new THREE.MeshStandardMaterial({ map, metalness: .3, roughness: .72, envMapIntensity: .75, side: THREE.DoubleSide, ...o }); m.userData.face = true; m.userData.base = m.color.clone(); mats.push(m); return m; };
  const add = (parent, geo, mat, id) => { const m = new THREE.Mesh(geo, mat); m.castShadow = m.receiveShadow = true; if (id) { m.userData.id = id; pick.push(m); } parent.add(m); return m; };
  const place = (obj, z) => { zItems.push([obj, z]); obj.position.z = z; return obj; };

  // ----- axles and wheels -----
  const world = new THREE.Group(), carrier = new THREE.Group(), table = new THREE.Group(), sh = {}, off = E.toothPhases(), gears = {};
  table.position.set(...E.POS.e, 0); root.add(world); world.add(carrier, table);
  const frames = { world, b1: carrier, e3: table }, axleMat = metalMat(COL.steel, { roughness: .4 });
  for (const k in SHAFTS) { const s = SHAFTS[k]; if (s.special) continue; const g = sh[k] = new THREE.Group(); g.position.set(s.pos[0], s.pos[1], 0); frames[s.frame].add(g);
    if (s.span) { const c = new THREE.Mesh(new THREE.CylinderGeometry(s.r, s.r, 1, 20).rotateX(Math.PI / 2), axleMat); c.castShadow = true; g.add(c); spans.push([c, ...s.span]); } }
  const slots = { k2: [[E.K_BETA * RAD - SKY0.moonAnom * RAD, E.PIN.radius * .84, E.PIN.radius * 1.16]] };
  for (const [n, k] of [['mars', 'ma'], ['jupiter', 'ju'], ['saturn', 'sa']]) { const F = FRONT[n]; slots[k + '4'] = [[F.beta * RAD, F.R * (1 - F.eps) - .1, F.R * (1 + F.eps) + .1]]; }
  for (const id in GEAR) { if (id === 'a1') continue; const G = GEAR[id], R = G.N * G.m / 2, o = { holes: [] };
    if (id === 'b1') Object.assign(o, { hub: 6, spokes: { n: 4, r0: 16, r1: 55, half: 6 } });
    else if (id === 'e3') Object.assign(o, { hub: 3.4, spokes: { n: 4, r0: 14, r1: 48, half: 13.4 } });
    else if (id === 'e4') o.hub = 39;
    else if (G.shaft === 'fixed') o.hub = 4.6;
    else if (slots[id]) for (const [a, r0, r1] of slots[id]) o.holes.push(slotPath(a - off[id], r0, r1, .62));
    if (!o.spokes && !slots[id] && id !== 'e4' && R > 7.5) o.holes.push(circle(R * .72, 0, Math.min(1.3, R * .08)));
    const mesh = add(sh[G.shaft], extrude(gearShape(G.N, G.m, o), TH), metalMat(G.real ? COL.bronze : COL.pale), id); mesh.rotation.z = off[id]; place(mesh, G.z); gears[id] = mesh; }
  // pillars joining e3 to e4, around the Moon wheels
  for (let i = 0; i < 4; i++) { const c = new THREE.Mesh(new THREE.CylinderGeometry(1.4, 1.4, 1, 14).rotateX(Math.PI / 2), axleMat); c.position.set(43 * Math.cos(i * Math.PI / 2 + .8), 43 * Math.sin(i * Math.PI / 2 + .8), 0); table.add(c); spans.push([c, -21, -12]); }
  // pins
  const pin = (g, ang, R, z, len = 2.7) => { const c = add(sh[g], new THREE.CylinderGeometry(.5, .5, 1, 12).rotateX(Math.PI / 2), new THREE.MeshStandardMaterial({ color: 0xffd9a0, metalness: 1, roughness: .25 }), 'pin'); c.position.set(R * Math.cos(ang), R * Math.sin(ang), 0); spans.push([c, Math.min(z, z + len), Math.max(z, z + len)]); };
  pin('k1', (E.K_BETA - SKY0.moonAnom) * RAD, E.PIN.radius, -14.5, -4.6);
  for (const [n, k, z] of [['mars', 'ma', 28], ['jupiter', 'ju', 35.5], ['saturn', 'sa', 43]]) { const F = FRONT[n]; pin(k + '2', (F.beta - SKY0[n]) * RAD, F.R, z + 2.2, 4); }
  const arm = (g, ang, r0, r1, z, tube, id) => { const s = new THREE.Shape(); s.absarc(0, 0, tube + 1.6, 0, TAU, false); const a = add(sh[g], extrude(s, TH), metalMat(COL.pale), id); place(a, z);
    const b = new THREE.Shape(), w = 2.1, L = r1 + 2.2; b.moveTo(tube + .4, -w); b.lineTo(L, -w); b.absarc(L, 0, w, -Math.PI / 2, Math.PI / 2, false); b.lineTo(tube + .4, w); b.holes.push(slotPath(0, r0, r1, .62));
    const m = add(sh[g], extrude(b, TH), metalMat(COL.pale), id); m.rotation.z = ang; place(m, z); };
  for (const [n, k, z, zf, tube] of [['mercury', 'me', 10.5, 13, 1.8], ['venus', 've', 18, 20.5, 2.3], ['sun', 'su', 23, 25.5, 2.8]]) { const F = FRONT[n], rel = n === 'sun' ? E.SUN_ECC : E.PLANETS[n].r, ph = n === 'sun' ? E.APOGEE - SKY0.sun : SKY0[n], pg = n === 'sun' ? 'su2' : k + '3';
    pin(pg, (F.a - ph) * RAD, F.D * rel, z, 3.6); arm(k + 'o', F.a * RAD, F.D * (1 - rel) - .2, F.D * (1 + rel) + .2, zf, tube, 'arm-' + n);
    if (n === 'mercury') place(add(sh[pg], extrude(new THREE.Shape().absarc(0, 0, F.D * rel + 1.4, 0, TAU, false), .5, 40), metalMat(COL.pale), 'me4'), 11.45); }

  // carrier rings and straps that hold the planet wheels on b1
  const strapMat = metalMat(COL.dark);
  const levels = [[6.65, ['me1', 'me2', 'me3']], [14.25, ['ve1', 've3']], [21.75, ['ve2', 'su1', 'su2']], [26.75, ['ma1', 'ma2']], [34.25, ['maf', 'mai', 'ju1', 'ju2']], [41.75, ['juf', 'jui', 'sa1', 'sa2']], [49.25, ['saf', 'sai']]];
  for (const [z, list] of levels) { const g = place(new THREE.Group(), z); carrier.add(g); add(g, annulus(56.4, 60, .6), strapMat, 'carrier');
    for (const k of list) { const [x, y] = SHAFTS[k].pos, r = Math.hypot(x, y), L = 57 - r, a = Math.atan2(y, x); const b = add(g, new THREE.BoxGeometry(L + 2, 3, .5), strapMat, 'carrier'); b.position.set(Math.cos(a) * (r + L / 2 - .5), Math.sin(a) * (r + L / 2 - .5), 0); b.rotation.z = a; } }
  for (let i = 0; i < 4; i++) { const a = (i * 90) * RAD, c = new THREE.Mesh(new THREE.CylinderGeometry(1.3, 1.3, 1, 14).rotateX(Math.PI / 2), axleMat); c.castShadow = true; c.position.set(58.2 * Math.cos(a), 58.2 * Math.sin(a), 0); carrier.add(c); spans.push([c, 0, 49.5]); }

  // ----- crank -----
  const crank = new THREE.Group(); world.add(crank); crank.position.set(66.6, 0, 14.6);
  const ag = add(crank, extrude(gearShape(48, .58, { holes: [circle(9, 0, 1.2)] }), TH), metalMat(COL.bronze), 'a1'); ag.rotation.y = Math.PI / 2; gears.a1 = ag;
  const rod = (r, l) => new THREE.CylinderGeometry(r, r, l, 20), grip = [];
  const ax = add(crank, rod(1.8, 40).rotateZ(Math.PI / 2), axleMat, 'crank'); ax.position.x = 20;
  const cm = metalMat(COL.bronze), a2 = add(crank, new THREE.BoxGeometry(3, 34, 5), cm, 'crank'); a2.position.set(40, 14, 0);
  const knobMat = new THREE.MeshStandardMaterial({ color: 0x7a3f1d, roughness: .45, metalness: 0 }), kn = add(crank, new THREE.CapsuleGeometry(3.4, 15, 6, 18).rotateZ(Math.PI / 2), knobMat, 'crank'); kn.position.set(53, 28, 0);
  const halo = new THREE.Mesh(new THREE.CylinderGeometry(33, 33, 26, 24).rotateZ(Math.PI / 2), new THREE.MeshBasicMaterial({ visible: false })); halo.position.set(48, 0, 0); halo.userData.id = 'crank'; crank.add(halo); pick.push(halo);

  // ----- case -----
  const W = 170, H = 326, Zf = 54, Zb = -36, wood = X.woodTexture(aniso), wm = () => { const m = new THREE.MeshStandardMaterial({ map: wood.clone(), roughness: .72, metalness: 0 }); groups.wood.push(m); return m; };
  const caseG = new THREE.Group(); world.add(caseG);
  const D = Zf - Zb + 3, zc = (Zf + Zb) / 2;
  const board = (w, h, x, y) => { const m = add(caseG, new THREE.BoxGeometry(w, h, D), wm(), 'case'); m.position.set(x, y, zc); };
  board(6, H + 12, -W / 2 - 3, 0); board(W, 6, 0, H / 2 + 3); board(W, 6, 0, -H / 2 - 3);
  { const s = new THREE.Shape(); s.moveTo(-D / 2, -H / 2 - 6); s.lineTo(D / 2, -H / 2 - 6); s.lineTo(D / 2, H / 2 + 6); s.lineTo(-D / 2, H / 2 + 6); s.closePath(); s.holes.push(circle(-(14.6 - zc), 0, 3)); const g = extrude(s, 6, 20); const uv = g.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) / 100, uv.getY(i) / 330); const m = add(caseG, g, wm(), 'case'); m.rotation.y = Math.PI / 2; m.position.set(W / 2 + 3, 0, zc); }
  const planar = (g, w, h) => { const p = g.attributes.position, uv = g.attributes.uv; for (let i = 0; i < p.count; i++) uv.setXY(i, p.getX(i) / w + .5, p.getY(i) / h + .5); return g; };
  const plateShape = (w, h, holes) => { const s = new THREE.Shape(); s.moveTo(-w / 2, -h / 2); s.lineTo(w / 2, -h / 2); s.lineTo(w / 2, h / 2); s.lineTo(-w / 2, h / 2); s.closePath(); s.holes.push(...holes); return s; };
  const RZ0 = 66, RZ1 = 73, RE1 = 81; // measured radii of the scales, Bitsakis and Jones 2016
  const fp = place(new THREE.Group(), Zf); world.add(fp); const fpm = letterMat(() => X.frontPlateTexture(W, H, aniso)); groups.plate.push(fpm); { // a square dial plate between two inscribed plates
    const h = (H - X.DIAL_PLATE) / 2; for (const [y0, y1, holes] of [[-X.DIAL_PLATE / 2, X.DIAL_PLATE / 2, [circle(0, 0, RZ0 + .5)]], [H / 2 - h + .9, H / 2, []], [-H / 2, -H / 2 + h - .9, []]]) {
      const s = new THREE.Shape(); s.moveTo(-W / 2, y0); s.lineTo(W / 2, y0); s.lineTo(W / 2, y1); s.lineTo(-W / 2, y1); s.closePath(); s.holes.push(...holes); add(fp, planar(extrude(s, 1.4, 80), W, H), fpm, holes.length ? 'frontplate' : 'parapegma'); } }
  const mid = place(new THREE.Group(), -1.5); world.add(mid); const mm = metalMat(COL.dark); groups.inner.push(mm); add(mid, extrude(plateShape(150, 150, [circle(0, 0, 7)]), .5, 24), mm, 'frame');
  const bp = place(new THREE.Group(), Zb); bp.rotation.y = Math.PI; world.add(bp); const bpm = letterMat(() => X.backPlateTexture(W, H, aniso)); groups.plate.push(bpm); add(bp, planar(extrude(plateShape(W, H, []), 1.4), W, H), bpm, 'backplate');

  // ----- front dial -----
  const disc = (r0, r1, map, id, z, edge = COL.pale) => { const g = place(new THREE.Group(), z), m = letterMat(map); groups.dial.push(m); add(g, new THREE.RingGeometry(r0, r1, 128, 1), m, id).position.z = .55; const em = metalMat(edge); groups.dial.push(em); add(g, annulus(r0, r1, 1), em, id); world.add(g); return g; };
  const zod = disc(RZ0, RZ1, () => X.zodiacTexture(RZ0, RZ1, aniso), 'zodiac', Zf + .8), egy = disc(RZ1 + .2, RE1, () => X.egyptTexture(RZ1 + .2, RE1, aniso), 'egypt', Zf + .8);
  const GEM = { mercury: 0x2fc4b5, venus: 0x2447c4, sun: 0xffc53d, mars: 0xb01f10, jupiter: 0xf4f1e8, saturn: 0x17151a };
  const NAMES = { mercury: ['Mercury', 'ΣΤΙΛΒΩΝ'], venus: ['Venus', 'ΦΩΣΦΟΡΟΣ'], sun: ['Sun', 'ΗΛΙΟΣ'], mars: ['Mars', 'ΠΥΡΟΕΙΣ'], jupiter: ['Jupiter', 'ΦΑΕΘΩΝ'], saturn: ['Saturn', 'ΦΑΙΝΩΝ'] }, planet = {};
  Object.keys(GEM).forEach((n, i) => { const r0 = 17.4 + i * 8, r1 = r0 + 7.5, g = disc(r0, r1, () => X.planetTexture(NAMES[n], r0, r1, aniso, i % 2 ? '#8f6431' : '#c2924f'), n, Zf + .6), rm = (r0 + r1) / 2;
    const cup = add(g, new THREE.TorusGeometry(2.45, .5, 10, 28), axleMat, n); cup.position.set(rm, 0, 1.1);
    const gem = add(g, new THREE.SphereGeometry(2.3, 28, 18), new THREE.MeshPhysicalMaterial({ color: GEM[n], roughness: n === 'sun' ? .22 : .12, metalness: n === 'sun' ? 1 : 0, clearcoat: 1, clearcoatRoughness: .1, emissive: GEM[n], emissiveIntensity: n === 'saturn' ? 0 : .05 }), n); gem.position.set(rm, 0, 1.7);
    if (n === 'sun') { const p = add(g, extrude(new THREE.Shape([new THREE.Vector2(r1 - .5, -.7), new THREE.Vector2(RZ1 - 3.2, 0), new THREE.Vector2(r1 - .5, .7)]), .4), new THREE.MeshStandardMaterial({ color: 0xffc53d, metalness: 1, roughness: .25 }), n); p.position.z = 1.9; }
    planet[n] = g; });
  const hand = (pts, z, color, id, d = .5) => { const g = place(new THREE.Group(), z); world.add(g); add(g, extrude(new THREE.Shape(pts.map(p => new THREE.Vector2(...p))), d), new THREE.MeshStandardMaterial({ color, metalness: .9, roughness: .3 }), id); return g; };
  const dragon = hand([[-64.5, 0], [-58, 1.3], [-54, .4], [0, .7], [54, .4], [60, 1.8], [65.5, 0], [60, -1.8], [54, -.4], [0, -.7], [-54, -.4], [-58, -1.3]], Zf + 4.2, 0x9c4a25, 'node');
  const dateH = hand([[0, -.45], [RE1 - 2, -.16], [RE1 - 2, .16], [0, .45]], Zf + 4.9, 0xfff0cf, 'date', .3);
  const moonH = hand([[0, -.8], [RZ1 - 5, -.3], [RZ1 - 3.2, 0], [RZ1 - 5, .3], [0, .8]], Zf + 5.6, 0xdfe5ea, 'moon');
  const ball = add(moonH, new THREE.SphereGeometry(3.1, 32, 20).rotateZ(Math.PI / 2), new THREE.MeshStandardMaterial({ map: X.moonTexture(), roughness: .4, metalness: .15 }), 'moon'); ball.position.set(11.6, 0, .4);
  { const c = add(moonH, new THREE.TorusGeometry(3.7, .45, 10, 32), axleMat, 'moon'); c.position.set(11.6, 0, .2); }
  const earth = place(new THREE.Group(), Zf + 6.2); world.add(earth); add(earth, new THREE.SphereGeometry(4.6, 32, 16, 0, TAU, 0, Math.PI / 2).rotateX(Math.PI / 2), new THREE.MeshPhysicalMaterial({ color: 0x3d7a68, roughness: .35, metalness: .3, clearcoat: .6 }), 'earth');
  const ticks = {}; for (const n of ['moon', ...Object.keys(GEM)]) { const m = new THREE.Mesh(new THREE.SphereGeometry(1.15, 14, 10), new THREE.MeshBasicMaterial({ color: n === 'moon' ? 0xffffff : n === 'saturn' ? 0x8b7fa8 : GEM[n] })); const g = place(new THREE.Group(), Zf + 2.6); m.position.x = RZ0 + 1.2; m.userData.id = 'real-' + n; pick.push(m); g.add(m); g.visible = false; world.add(g); ticks[n] = g; }

  // ----- back hands -----
  const back = {}, hm = new THREE.MeshStandardMaterial({ color: 0xfff0cf, metalness: .85, roughness: .3 });
  const backHand = (n, x, y, L, w, z) => { const g = new THREE.Group(); g.position.set(x, y, z); bp.add(g); add(g, extrude(new THREE.Shape([[-L * .16, -w], [L * .9, -w * .55], [L, 0], [L * .9, w * .55], [-L * .16, w]].map(p => new THREE.Vector2(...p))), .6), hm, n); const b = add(g, new THREE.CylinderGeometry(w * 2.2, w * 2.5, 1.6, 24).rotateX(Math.PI / 2), axleMat, n); b.position.z = .3; back[n] = g; return g; };
  const mh = backHand('metonic', 0, 77, 73, 1.1, 4.4), shh = backHand('saros', 0, -77, 73, 1.1, 4.4); backHand('games', 26.325, 77, 7.2, .7, 2.2); backHand('callippic', -26, 77, 10.6, .7, 2.2); backHand('exeligmos', 26, -77, 10.6, .7, 2.2);
  const rider = (g, n) => { const r = new THREE.Group(); g.add(r); add(r, new THREE.BoxGeometry(4.5, 4, 1.4), axleMat, n); const p = add(r, new THREE.CylinderGeometry(.55, .3, 4.2, 12).rotateX(Math.PI / 2), hm, n); p.position.z = -2.2; return r; };
  const rm = rider(mh, 'metonic'), rs = rider(shh, 'saros');

  // ----- state -----
  let spread = 1;
  function setSpread(s) { spread = s; for (const [o, z] of zItems) o.position.z = z * s; for (const [c, a, b] of spans) { c.scale.z = (b - a) * s; c.position.z = (a + b) / 2 * s; } }
  function update(st, rd) {
    const { th, lon } = st; for (const k in sh) sh[k].rotation.z = th[k] || 0; carrier.rotation.z = th.b; table.rotation.z = th.e3; crank.rotation.x = -(th.a % TAU);
    const up = Math.PI / 2; for (const n in planet) planet[n].rotation.z = up - lon[n];
    moonH.rotation.z = up - lon.moon; dateH.rotation.z = up - lon.date; dragon.rotation.z = up - lon.node; ball.rotation.x = Math.PI + rd.phase;
    // the Egyptian ring is re-set by hand on the original; here it always agrees with the date
    egy.rotation.z = up - lon.date + (rd.egypt.index + rd.egypt.frac) / 365 * TAU - up;
    const cw = -TAU; mh.rotation.z = -up + cw * rd.met / 47; rm.position.x = X.spiralRadius(X.SPIRAL.met, rd.met / 47);
    shh.rotation.z = up + cw * rd.sar * 4 / 223; rs.position.x = X.spiralRadius(X.SPIRAL.sar, rd.sar * 4 / 223);
    back.games.rotation.z = -up - cw * rd.gamesTurn; back.callippic.rotation.z = -up + cw * rd.callippic; back.exeligmos.rotation.z = Math.PI / 3 + cw * rd.exelTurn;
  }
  function setReal(sky) { for (const n in ticks) { ticks[n].visible = !!sky; if (sky) ticks[n].rotation.z = Math.PI / 2 - sky[n] * RAD; } }
  const fade = (m, a) => { m.userData.a = a; m.opacity = a; const t = a < .99; if (m.transparent !== t) { m.transparent = t; m.needsUpdate = true; } m.depthWrite = !t; };
  function setCase(mode) { // closed | glass | open
    for (const m of groups.wood) { fade(m, mode === 'glass' ? .14 : 1); } caseG.visible = mode !== 'open';
    for (const m of groups.plate) { fade(m, mode === 'closed' ? 1 : .16); m.visible = mode !== 'open'; } for (const m of groups.inner) { fade(m, mode === 'closed' ? 1 : .08); m.visible = mode !== 'open'; }
    for (const m of groups.dial) fade(m, mode === 'closed' ? 1 : .3);
  }
  let look = { hi: null, sel: null, survivors: false, old: false };
  function setLook(o) { Object.assign(look, o); const hi = look.hi && new Set(look.hi);
    for (const id in gears) { const m = gears[id], mt = m.material, lit = hi?.has(id), ghost = look.survivors && !GEAR[id].real, dim = hi && !lit;
      fade(mt, ghost ? .09 : dim ? .16 : 1); m.castShadow = !ghost && !dim; mt.emissive.copy(HI); mt.emissiveIntensity = id === look.sel ? .55 : lit ? .16 : 0; }
    for (const m of mats) { if (m.userData.face) { m.color.copy(m.userData.base).lerp(new THREE.Color(0x6f9a86), look.old ? .75 : 0); m.metalness = look.old ? .1 : .3; m.roughness = look.old ? .9 : .72; }
      else { const map = look.old ? maps.old : maps.clean; m.map = map; m.metalness = look.old ? .3 : .8; m.roughness = look.old ? 1.3 : .58; m.color.copy(look.old ? new THREE.Color(0xffffff).lerp(m.userData.base, .25) : m.userData.base); } }
  }
  function setEnglish(on) { X.setEnglish(on); for (const [m, draw] of lettered) { m.map.dispose(); m.map = draw(); } }
  setSpread(1);
  return { root, setEnglish, pick, gears, crank, planet, update, setSpread, setReal, setCase, setLook, get spread() { return spread; }, center: id => { const v = new THREE.Vector3(); gears[id].getWorldPosition(v); return v; } };
}
