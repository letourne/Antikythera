// Pure mathematics of the mechanism: no rendering here.
// Angles are radians, counter-clockwise as seen from the FRONT of the machine.
// T is the number of turns of the main wheel b1 (one turn = one solar year) since the epoch.
export const TAU = Math.PI * 2, RAD = Math.PI / 180;
export const mod = (a, n) => ((a % n) + n) % n;

// ---------- Time ----------
export const SYNODIC = 29.53059;
export const YEAR = 235 * SYNODIC / 19;          // the year the gearing itself implies
export const JD0 = 1646664.62;                   // new moon of 28-29 April 205 BC, start of the eclipse dial
export const jdOf = T => JD0 + T * YEAR;
export const tOf = jd => (jd - JD0) / YEAR;

// Astronomical year numbering (0 = 1 BC). Julian calendar before 15 Oct 1582.
export function jdFromDate(y, m, d) {
  const greg = y > 1582 || (y === 1582 && (m > 10 || (m === 10 && d >= 15)));
  if (m <= 2) { y--; m += 12; }
  const b = greg ? 2 - Math.floor(y / 100) + Math.floor(y / 400) : 0;
  return Math.floor(365.25 * (y + 4716)) + Math.floor(30.6001 * (m + 1)) + d + b - 1524.5;
}
export function dateFromJd(jd) {
  const z = Math.floor(jd + 0.5); let a = z;
  if (z >= 2299161) { const al = Math.floor((z - 1867216.25) / 36524.25); a = z + 1 + al - Math.floor(al / 4); }
  const b = a + 1524, c = Math.floor((b - 122.1) / 365.25), d = Math.floor(365.25 * c), e = Math.floor((b - d) / 30.6001);
  const month = e < 14 ? e - 1 : e - 13;
  return { y: month > 2 ? c - 4716 : c - 4715, m: month, d: b - d - Math.floor(30.6001 * e) };
}
export const MONTHS = ['January','February','March','April','May','June','July','August','September','October','November','December'];
export const yearLabel = y => y > 0 ? (y < 1000 ? 'AD ' + y : '' + y) : (1 - y) + ' BC';
export const dateLabel = jd => { const { y, m, d } = dateFromJd(jd); return `${d} ${MONTHS[m - 1]} ${yearLabel(y)}`; };

// ---------- Sky at the epoch (degrees); fitted by test/calibrate.mjs ----------
export const SKY0 = /*SKY0*/{"sun":32.58,"moonMean":36.78,"moonAnom":343.29,"node":267.5,"mercury":346.17,"venus":115.56,"mars":69.84,"jupiter":52.41,"saturn":56.97}/*END*/;
export const APOGEE = 65.5, SUN_ECC = 1 / 24;    // Hipparchos' solar theory
export const PIN = { offset: 1.1, radius: 9.6 }; // k1/k2 pin-and-slot, mm, Freeth et al. 2006
const EPS_MOON = PIN.offset / PIN.radius;

// synodic turns per year, from the period relations; r = epicycle / deferent
export const PLANETS = {
  mercury: { inner: true,  rate: 1513 / 480, r: 0.3871, rel: [1513, 480] },
  venus:   { inner: true,  rate: 289 / 462,  r: 0.7233, rel: [289, 462] },
  mars:    { inner: false, rate: 133 / 284,  r: 1 / 1.5237, rel: [133, 284] },
  jupiter: { inner: false, rate: 315 / 344,  r: 1 / 5.2025, rel: [315, 344] },
  saturn:  { inner: false, rate: 427 / 442,  r: 1 / 9.5415, rel: [427, 442] },
};

// ---------- Geometry helpers ----------
const at = (r, deg, o = [0, 0]) => [o[0] + r * Math.cos(deg * RAD), o[1] + r * Math.sin(deg * RAD)];
const dist = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]);
function meet(p, r1, q, r2, side) { // where two circles cross
  const d = dist(p, q), a = (r1 * r1 - r2 * r2 + d * d) / (2 * d), h2 = r1 * r1 - a * a;
  if (h2 < 0) throw new Error(`circles do not meet: ${r1}+${r2} vs ${d}`);
  const h = Math.sqrt(h2) * side, ux = (q[0] - p[0]) / d, uy = (q[1] - p[1]) / d;
  return [p[0] + a * ux - h * uy, p[1] + a * uy + h * ux];
}
const c2c = (a, b, m) => (a + b) * m / 2;

// ---------- Where every axis sits (mm) ----------
const M = 0.5, S = 0.45;
export const POS = { b: [0, 0], n: [0, 77], g: [0, -77], m: [0, 60] };
POS.e = meet(POS.b, c2c(32, 32, M), POS.m, c2c(27, 223, M), -1);
POS.l = meet(POS.b, c2c(64, 38, M), POS.m, c2c(53, 96, M), 1);
POS.d = at(c2c(127, 32, M), 207, POS.e);
POS.c = meet(POS.b, c2c(64, 38, M), POS.d, c2c(48, 24, M), 1);
POS.f = meet(POS.e, c2c(188, 53, M), POS.g, c2c(30, 54, M), 1);
POS.o = [-c2c(57, 60, S), 77];
POS.q = [26, 77];
POS.p = meet(POS.n, c2c(15, 60, S), POS.q, c2c(12, 60, S), 1);
POS.i = [-26, -77];
POS.h = meet(POS.g, c2c(20, 60, S), POS.i, c2c(15, 60, S), 1);

// Carrier-frame positions of the epicyclic gears that ride on e3 and on b1
export const K_BETA = 0;
const K1 = at(c2c(50, 50, M), 90);
const K2 = at(PIN.offset, K_BETA, K1);

export const FRONT = {};
{
  const F = FRONT;
  F.node = { p1: at(c2c(49, 62, S), 250) };
  { const D = 30, a = 20, p3 = at(D, a), p1 = at(c2c(51, 72, S), 102);
    F.mercury = { D, a, p1, p3, p2: meet(p1, c2c(89, 40, S), p3, c2c(40, 20, S), 1) }; }
  { const D = 19, a = 300, p3 = at(D, a), p1 = at(c2c(51, 44, S), 204);
    F.venus = { D, a, p1, p3, p2: meet(p1, c2c(34, 26, S), p3, c2c(26, 63, S), 1) }; }
  { const D = 40, a = 100, p2 = at(D, a); F.sun = { D, a, p2, p1: meet([0, 0], c2c(56, 52, S), p2, c2c(52, 56, S), 1) }; }
  const sup = (name, N1, Na, Nb, Nf, Ni, R, a) => {
    const eps = PLANETS[name].r, p1 = at(c2c(56, N1, S), a), D = c2c(Nf, Ni, S) * 1.93;
    // follower gear centre f, pin gear centre p2 = f + eps*R*(beta direction)
    let best; for (let b = 0; b < 360; b += 0.25) { const f = at(D, b); 
      for (const beta of [0]) { const p2 = at(eps * R, beta, f), err = Math.abs(dist(p1, p2) - c2c(Na, Nb, S)); if (!best || err < best.err) best = { err, f, p2, beta }; } }
    // slide the follower outwards until the pin gear meshes exactly
    let lo = D - 3, hi = D + 3; const ang = Math.atan2(best.f[1], best.f[0]) / RAD, g = d => dist(p1, at(eps * R, 0, at(d, ang))) - c2c(Na, Nb, S);
    const inc = g(hi) > g(lo); for (let i = 0; i < 60; i++) { const mid = (lo + hi) / 2; (g(mid) > 0) === inc ? hi = mid : lo = mid; }
    const f = at(lo, ang), p2 = at(eps * R, 0, f);
    F[name] = { N1, Na, Nb, Nf, Ni, R, eps, beta: 0, p1, p2, f, idler: meet([0, 0], c2c(Nf, Ni, S), f, c2c(Ni, Nf, S), 1) };
  };
  sup('mars', 64, 38, 71, 64, 20, 8, 75);
  sup('jupiter', 64, 45, 43, 44, 26, 7, 200);
  sup('saturn', 52, 61, 68, 52, 22, 10, 320);
}

// ---------- Axles ----------  frame: which moving platform carries the axle
export const SHAFTS = {
  a: { frame: 'world', pos: [0, 0], special: true },
  b: { frame: 'world', pos: POS.b, r: 6.2, span: [-3, 0] }, b3: { frame: 'world', pos: POS.b, r: 0.8, span: [-6, 58] },
  c: { frame: 'world', pos: POS.c, r: 1.5, span: [-6.8, -1.5] }, d: { frame: 'world', pos: POS.d, r: 1.5, span: [-9.8, -1.5] },
  e2: { frame: 'world', pos: POS.e, r: 2.4, span: [-15.8, -8] }, e1: { frame: 'world', pos: POS.e, r: 1.2, span: [-18.8, -5] },
  e3: { frame: 'world', pos: POS.e, r: 3.4, span: [-13, -11.2] },
  k1: { frame: 'e3', pos: K1, r: 1.2, span: [-15.8, -12] }, k2: { frame: 'e3', pos: K2, r: 0.9, span: [-19.6, -17.2] },
  l: { frame: 'world', pos: POS.l, r: 1.5, span: [-6.8, -1.5] }, m: { frame: 'world', pos: POS.m, r: 1.5, span: [-12.8, -1.5] },
  n: { frame: 'world', pos: POS.n, r: 1.5, span: [-39, -8] }, o: { frame: 'world', pos: POS.o, r: 1.2, span: [-38, -14] },
  p: { frame: 'world', pos: POS.p, r: 1.2, span: [-33, -17] }, q: { frame: 'world', pos: POS.q, r: 1.2, span: [-38, -20] },
  f: { frame: 'world', pos: POS.f, r: 1.5, span: [-33, -20] }, g: { frame: 'world', pos: POS.g, r: 1.5, span: [-39, -23] },
  h: { frame: 'world', pos: POS.h, r: 1.2, span: [-33, -26] }, i: { frame: 'world', pos: POS.i, r: 1.2, span: [-38, -29] },
  fixed: { frame: 'world', pos: POS.b },
  nd1: { frame: 'b1', pos: FRONT.node.p1, r: 1, span: [2, 6.5] }, ndo: { frame: 'world', pos: POS.b, r: 1.3, span: [5, 56.6] },
  me1: { frame: 'b1', pos: FRONT.mercury.p1, r: 1, span: [6.5, 11.5] }, me2: { frame: 'b1', pos: FRONT.mercury.p2, r: 1, span: [6.5, 11.5] },
  me3: { frame: 'b1', pos: FRONT.mercury.p3, r: 1, span: [6.5, 11.8] }, meo: { frame: 'world', pos: POS.b, r: 1.8, span: [12.4, 55.2] },
  ve1: { frame: 'b1', pos: FRONT.venus.p1, r: 1, span: [14.3, 19] }, ve2: { frame: 'b1', pos: FRONT.venus.p2, r: 1, span: [17, 21.9] },
  ve3: { frame: 'b1', pos: FRONT.venus.p3, r: 1, span: [14.3, 19] }, veo: { frame: 'world', pos: POS.b, r: 2.3, span: [19.9, 55.0] },
  su1: { frame: 'b1', pos: FRONT.sun.p1, r: 1, span: [21.8, 24] }, su2: { frame: 'b1', pos: FRONT.sun.p2, r: 1, span: [21.8, 24] },
  suo: { frame: 'world', pos: POS.b, r: 2.8, span: [24.9, 54.8] },
};
for (const [k, z, r] of [['ma', 28, 3.3], ['ju', 35.5, 3.8], ['sa', 43, 4.3]]) {
  const F = FRONT[{ ma: 'mars', ju: 'jupiter', sa: 'saturn' }[k]];
  SHAFTS[k + '1'] = { frame: 'b1', pos: F.p1, r: 1, span: [z - 1.2, z + 3.5] };
  SHAFTS[k + '2'] = { frame: 'b1', pos: F.p2, r: 1, span: [z - 1.2, z + 3.2] };
  SHAFTS[k + 'f'] = { frame: 'b1', pos: F.f, r: 0.9, span: [z + 4.3, z + 6.4] };
  SHAFTS[k + 'i'] = { frame: 'b1', pos: F.idler, r: 0.9, span: [z + 4.3, z + 6.4] };
  SHAFTS[k + 'o'] = { frame: 'world', pos: POS.b, r, span: [z + 4.2, 54.6] };
}

// Position in the case at T = 0
export const restPos = s => SHAFTS[s].frame === 'e3' ? [POS.e[0] + SHAFTS[s].pos[0], POS.e[1] + SHAFTS[s].pos[1]] : SHAFTS[s].pos;

// ---------- Gears ----------
// [id, teeth, module, axle, height z, meshes with, survives?, note]
const D = `Freeth's 2021 reconstruction of the lost front works`;
const R = `This wheel is my own fill-in: it was chosen to give the published period, because the original is lost`;
export const GEARS = [
  ['b1', 223, 0.58, 'b', 0, null, 1, 'The great wheel. One turn is one year. Its four spokes and rim still survive, with the mounts for the lost planet gearing.'],
  ['b2', 64, M, 'b', -3, null, 1, 'Fixed to the great wheel. It feeds both the Moon train and all of the back dials.'],
  ['c1', 38, M, 'c', -3, 'b2', 1, 'First step of the Moon train. 38 is 2 × 19, and it carries the 19-year Metonic cycle.'],
  ['c2', 48, M, 'c', -6, null, 1, 'Shares an axle with c1.'],
  ['d1', 24, M, 'd', -6, 'c2', 1, 'Half the teeth of c2, so this axle doubles its speed.'],
  ['d2', 127, M, 'd', -9, null, 1, 'The Moon goes round the zodiac 254 times in 19 years. 127 is half of 254, and no smaller wheel would do.'],
  ['e2', 32, M, 'e2', -9, 'd2', 1, 'Now turning at the average speed of the Moon: 254 turns every 19 years.'],
  ['e5', 50, M, 'e2', -15, null, 1, 'Carries the average Moon into the pin-and-slot device.'],
  ['k1', 50, M, 'k1', -15, 'e5', 1, 'Has a small pin on its face that pushes the slot in k2. The two axles are only 1.1 mm apart.'],
  ['k2', 50, M, 'k2', -18, 'k1*', 1, 'Driven by the pin of k1 in a slot. Because the axles do not line up, it speeds up and slows down each month, as the real Moon does.'],
  ['e6', 50, M, 'e1', -18, 'k2', 1, 'Collects the uneven motion of the Moon and sends it back up the middle of the axle.'],
  ['e1', 32, M, 'e1', -6, null, 1, 'Passes the finished Moon motion to the front.'],
  ['b3', 32, M, 'b3', -6, 'e1', 1, 'Drives the Moon hand through the hollow centre of the great wheel.'],
  ['l1', 38, M, 'l', -3, 'b2', 1, 'Start of the train to all of the back dials.'],
  ['l2', 53, M, 'l', -6, null, 1, '53 is an awkward prime number. It sets the slow turn of e3, then cancels out again further along.'],
  ['m1', 96, M, 'm', -6, 'l2', 1, 'Slows the train down.'],
  ['m2', 15, M, 'm', -9, null, 1, 'Sends motion up to the Metonic calendar.'],
  ['m3', 27, M, 'm', -12, null, 0, 'Lost, but the broken axle remains. 27 teeth make e3 turn once in 8.88 years.'],
  ['e3', 223, M, 'e3', -12, 'm3', 1, '223 teeth for the 223 months of the Saros eclipse cycle. It is also a turntable, carrying the Moon device round once in 8.88 years.'],
  ['e4', 188, M, 'e3', -21, null, 1, 'Fixed to e3. Drives the eclipse dial.'],
  ['f1', 53, M, 'f', -21, 'e4', 1, 'Cancels the 53 that came in at l2.'],
  ['f2', 30, M, 'f', -24, null, 1, 'Shares an axle with f1.'],
  ['g1', 54, M, 'g', -24, 'f2', 1, 'Carries the Saros hand: four turns in 223 months, or about 18 years.'],
  ['g2', 20, S, 'g', -27, null, 1, 'Feeds the Exeligmos dial.'],
  ['h1', 60, S, 'h', -27, 'g2', 1, 'Slows the train by three.'],
  ['h2', 15, S, 'h', -30, null, 1, 'Shares an axle with h1.'],
  ['i1', 60, S, 'i', -30, 'h2', 1, 'Carries the Exeligmos hand: one turn in 54 years.'],
  ['n1', 53, M, 'n', -9, 'm2', 0, 'Carries the Metonic hand: five turns in 19 years. Lost, and restored from the numbers.'],
  ['n2', 57, S, 'n', -15, null, 0, 'Feeds the Games dial. 57 is 3 × 19. Lost.'],
  ['o1', 60, S, 'o', -15, 'n2', 1, 'Carries the Games hand: one turn in four years. The only hand on the back that runs anticlockwise.'],
  ['n3', 15, S, 'n', -18, null, 0, 'Feeds the Callippic dial. Lost.'],
  ['p1', 60, S, 'p', -18, 'n3', 0, 'Slows the train by four. Lost.'],
  ['p2', 12, S, 'p', -21, null, 0, 'Shares an axle with p1. Lost.'],
  ['q1', 60, S, 'q', -21, 'p2', 0, 'Carries the Callippic hand: one turn in 76 years. Lost.'],
  ['nd0', 49, S, 'fixed', 3, null, 0, `Never turns. The wheels carried by b1 roll around it. From ${D}.`],
  ['nd1', 62, S, 'nd1', 3, 'nd0', 0, `Rolls around the fixed wheel once a year. From ${D}.`],
  ['nd2', 64, 0.446, 'nd1', 5.5, null, 0, `Part of the lunar node train. From ${D}.`],
  ['nd3', 48, 0.446, 'ndo', 5.5, 'nd2', 0, `Carries the Dragon Hand backwards once in 18.6 years, marking where eclipses can happen. From ${D}.`],
  ['me0', 51, S, 'fixed', 8, null, 0, `Never turns. Mercury and Venus both use a 51-tooth fixed wheel. From ${D}.`],
  ['me1', 72, S, 'me1', 8, 'me0', 0, `Mercury train. From ${D}.`],
  ['me2', 89, S, 'me1', 10.5, null, 0, `Mercury train. 1513 is 17 × 89, which is why this odd number appears. From ${D}.`],
  ['me3', 40, S, 'me2', 10.5, 'me2', 0, `Mercury train idler. From ${D}.`],
  ['me4', 20, S, 'me3', 10.5, 'me3', 0, `Carries the pin that swings the Mercury arm ahead of and behind the Sun. From ${D}.`],
  ['ve0', 51, S, 'fixed', 15.5, null, 0, `Never turns. From ${D}.`],
  ['ve1', 44, S, 've1', 15.5, 've0', 0, `Venus train. From ${D}.`],
  ['ve2', 34, S, 've1', 18, null, 0, `Venus train. From ${D}.`],
  ['ve3', 26, S, 've2', 18, 've2', 0, `Venus train idler. From ${D}.`],
  ['ve4', 63, S, 've3', 18, 've3', 1, `Fragment D holds a loose 63-tooth wheel. ${D} places it here, carrying the pin for Venus.`],
  ['su0', 56, S, 'fixed', 23, null, 0, `Never turns. From ${D}.`],
  ['su1', 52, S, 'su1', 23, 'su0', 0, `Idler for the true Sun. From ${D}.`],
  ['su2', 56, S, 'su2', 23, 'su1', 0, `Same size as the fixed wheel, so it is carried round without ever rotating. Its off-centre pin makes the Sun run slightly fast or slow. From ${D}.`],
];
for (const [k, n, name, z] of [['ma', 'mars', 'Mars', 28], ['ju', 'jupiter', 'Jupiter', 35.5], ['sa', 'saturn', 'Saturn', 43]]) {
  const F = FRONT[n], [p, q] = PLANETS[n].rel;
  GEARS.push(
    [k + '0', 56, S, 'fixed', z, null, 0, `Never turns. The outer planets share a 56-tooth fixed wheel. From ${D}.`],
    [k + '1', F.N1, S, k + '1', z, k + '0', 0, `${name} train. From ${D}.`],
    [k + '2', F.Na, S, k + '1', z + 2.5, null, 0, `${name} train. ${R} (${p} loops in ${q} years).`],
    [k + '3', F.Nb, S, k + '2', z + 2.5, k + '2', 0, `Carries a pin that works a slotted wheel, the same trick as the Moon device. ${R} (${p} loops in ${q} years).`],
    [k + '4', F.Nf, S, k + 'f', z + 5, k + '3*', 0, `Slotted wheel for ${name}. Its axle is off-centre, which makes ${name} stop and run backwards. ${R}.`],
    [k + '5', F.Ni, S, k + 'i', z + 5, k + '4', 0, `${name} idler, which corrects the direction. ${R}.`],
    [k + '6', F.Nf, S, k + 'o', z + 5, k + '5', 0, `Carries the ${name} ring. ${R}.`]);
}
export const GEAR = Object.fromEntries(GEARS.map(([id, N, m, shaft, z, mesh, real, note]) => [id, { id, N, m, shaft, z, mesh, real: !!real, note }]));
GEAR.a1 = { id: 'a1', N: 48, m: 0.58, shaft: 'a', z: 14, mesh: null, real: true, note: 'The crank wheel. Its teeth meet the great wheel at a right angle. One full turn of the handle moves time on by about 79 days.' };

// ---------- Trains (used for highlighting and for the maths shown to the user) ----------
const back = ['a1', 'b1', 'b2', 'l1', 'l2', 'm1'];
export const TRAINS = {
  sun: { label: 'Date', side: 'front', gears: ['a1', 'b1'], maths: '1 turn of b1 = 1 year' },
  moon: { label: 'Moon', side: 'front', gears: ['a1', 'b1', 'b2', 'c1', 'c2', 'd1', 'd2', 'e2', 'e5', 'k1', 'k2', 'e6', 'e1', 'b3', 'l1', 'l2', 'm1', 'm3', 'e3'], maths: '64/38 × 48/24 × 127/32 × 32/32 = 254/19 turns a year' },
  nodes: { label: 'Dragon Hand', side: 'front', gears: ['a1', 'b1', 'nd0', 'nd1', 'nd2', 'nd3'], maths: '1 − 49/62 × 64/48 = −5/93, one turn back in 18.6 years' },
  mercury: { label: 'Mercury', side: 'front', gears: ['a1', 'b1', 'me0', 'me1', 'me2', 'me3', 'me4'], maths: '51/72 × 89/20 = 1513/480 loops a year' },
  venus: { label: 'Venus', side: 'front', gears: ['a1', 'b1', 've0', 've1', 've2', 've3', 've4'], maths: '51/44 × 34/63 = 289/462 loops a year' },
  trueSun: { label: 'True Sun', side: 'front', gears: ['a1', 'b1', 'su0', 'su1', 'su2'], maths: '56/56 = 1 turn a year, with an off-centre pin' },
  mars: { label: 'Mars', side: 'front', gears: ['a1', 'b1', 'ma0', 'ma1', 'ma2', 'ma3', 'ma4', 'ma5', 'ma6'], maths: '56/64 × 38/71 = 133/284 loops a year' },
  jupiter: { label: 'Jupiter', side: 'front', gears: ['a1', 'b1', 'ju0', 'ju1', 'ju2', 'ju3', 'ju4', 'ju5', 'ju6'], maths: '56/64 × 45/43 = 315/344 loops a year' },
  saturn: { label: 'Saturn', side: 'front', gears: ['a1', 'b1', 'sa0', 'sa1', 'sa2', 'sa3', 'sa4', 'sa5', 'sa6'], maths: '56/52 × 61/68 = 427/442 loops a year' },
  metonic: { label: 'Metonic calendar', side: 'back', gears: [...back, 'm2', 'n1'], maths: '64/38 × 53/96 × 15/53 = 5/19 turn a year' },
  games: { label: 'Games', side: 'back', gears: [...back, 'm2', 'n1', 'n2', 'o1'], maths: '5/19 × 57/60 = 1/4 turn a year' },
  callippic: { label: 'Callippic', side: 'back', gears: [...back, 'm2', 'n1', 'n3', 'p1', 'p2', 'q1'], maths: '5/19 × 15/60 × 12/60 = 1/76 turn a year' },
  saros: { label: 'Saros eclipses', side: 'back', gears: [...back, 'm3', 'e3', 'e4', 'f1', 'f2', 'g1'], maths: '64/38 × 53/96 × 27/223 × 188/53 × 30/54 = 940/4237 turn a year' },
  exeligmos: { label: 'Exeligmos', side: 'back', gears: [...back, 'm3', 'e3', 'e4', 'f1', 'f2', 'g1', 'g2', 'h1', 'h2', 'i1'], maths: '940/4237 × 20/60 × 15/60 = one turn in 54 years' },
};

// ---------- The motion of everything ----------
const S0 = SKY0;
const slot = (eps, A) => Math.atan2(eps * Math.sin(A), 1 - eps * Math.cos(A)); // equation produced by a pin and slot
export function solve(T) {
  const w = TAU * T, th = {}, r = (a, x, y) => -a * x / y;
  th.a = w * 223 / 48; th.fixed = 0;
  th.b = -w; th.c = r(th.b, 64, 38); th.d = r(th.c, 48, 24); th.e2 = r(th.d, 127, 32);
  th.l = r(th.b, 64, 38); th.m = r(th.l, 53, 96); th.n = r(th.m, 15, 53); th.e3 = r(th.m, 27, 223);
  th.f = r(th.e3, 188, 53); th.g = r(th.f, 30, 54); th.h = r(th.g, 20, 60); th.i = r(th.h, 15, 60);
  th.o = r(th.n, 57, 60); th.p = r(th.n, 15, 60); th.q = r(th.p, 12, 60);
  // Moon: pin and slot riding on e3
  th.k1 = -(th.e2 - th.e3);
  const A = S0.moonAnom * RAD - th.k1, cMoon = slot(EPS_MOON, A);
  th.k2 = th.k1 - cMoon; th.e1 = th.e3 - th.k2; th.b3 = -th.e1;
  const lon = {}, sunMean = S0.sun * RAD + w;
  lon.date = sunMean;
  lon.moon = S0.moonMean * RAD - th.b3; lon.moonMean = lon.moon - cMoon;
  // Wheels carried by b1; "fixed" wheels appear to turn by +w when seen from the carrier
  th.nd1 = r(w, 49, 62); th.ndo = th.b + r(th.nd1, 64, 48); lon.node = S0.node * RAD - th.ndo;
  const psi = {};
  th.me1 = r(w, 51, 72); th.me2 = r(th.me1, 89, 40); th.me3 = r(th.me2, 40, 20); psi.mercury = S0.mercury * RAD - th.me3;
  th.ve1 = r(w, 51, 44); th.ve2 = r(th.ve1, 34, 26); th.ve3 = r(th.ve2, 26, 63); psi.venus = S0.venus * RAD - th.ve3;
  th.su1 = r(w, 56, 52); th.su2 = r(th.su1, 52, 56);
  const apo = APOGEE * RAD - sunMean, eqSun = Math.atan2(SUN_ECC * Math.sin(apo), 1 + SUN_ECC * Math.cos(apo));
  lon.sun = sunMean + eqSun; th.suo = th.b - eqSun;
  for (const [n, k] of [['mercury', 'me'], ['venus', 've']]) {
    const p = PLANETS[n].r, el = Math.atan2(p * Math.sin(psi[n]), 1 + p * Math.cos(psi[n]));
    lon[n] = sunMean + el; th[k + 'o'] = th.b - el;
  }
  for (const [n, k] of [['mars', 'ma'], ['jupiter', 'ju'], ['saturn', 'sa']]) {
    const F = FRONT[n];
    th[k + '1'] = r(w, 56, F.N1); th[k + '2'] = r(th[k + '1'], F.Na, F.Nb);
    psi[n] = S0[n] * RAD - th[k + '2'];
    const el = psi[n] + Math.atan2(-F.eps * Math.sin(psi[n]), 1 + F.eps * Math.cos(psi[n]));
    th[k + 'f'] = -el; th[k + 'i'] = r(th[k + 'f'], F.Nf, F.Ni); th[k + 'o'] = th.b + r(th[k + 'i'], F.Ni, F.Nf);
    lon[n] = sunMean + el;
  }
  return { T, th, lon, psi };
}

// Tooth phases so that every pair interlocks. Everything is meshed at T = 0, when both carriers sit at angle 0.
export function toothPhases() {
  const { th } = solve(0), off = {};
  for (const g of [...GEARS.map(x => x[0])]) {
    const G = GEAR[g];
    if (!G.mesh || G.mesh.endsWith('*')) { off[g] = 0; continue; }
    const P = GEAR[G.mesh], a = restPos(P.shaft), b = restPos(G.shaft), phi = Math.atan2(b[1] - a[1], b[0] - a[0]);
    const pA = P.N * (phi - th[P.shaft] - off[P.id]);
    off[g] = phi + Math.PI - (Math.PI - pA) / G.N - th[G.shaft];
  }
  return off;
}

// ---------- Reading the dials ----------
export const ZODIAC = [['Aries','ΚΡΙΟΣ'],['Taurus','ΤΑΥΡΟΣ'],['Gemini','ΔΙΔΥΜΟΙ'],['Cancer','ΚΑΡΚΙΝΟΣ'],['Leo','ΛΕΩΝ'],['Virgo','ΠΑΡΘΕΝΟΣ'],['Libra','ΧΗΛΑΙ'],['Scorpio','ΣΚΟΡΠΙΟΣ'],['Sagittarius','ΤΟΞΟΤΗΣ'],['Capricorn','ΑΙΓΟΚΕΡΩΣ'],['Aquarius','ΥΔΡΟΧΟΟΣ'],['Pisces','ΙΧΘΥΕΣ']];
export const EGYPTIAN = [['Thoth','ΘΟΘ'],['Phaophi','ΦΑΩΦΙ'],['Hathyr','ΑΘΥΡ'],['Choiak','ΧΟΙΑΚ'],['Tybi','ΤΥΒΙ'],['Mecheir','ΜΕΧΕΙΡ'],['Phamenoth','ΦΑΜΕΝΩΘ'],['Pharmouthi','ΦΑΡΜΟΥΘΙ'],['Pachon','ΠΑΧΩΝ'],['Payni','ΠΑΥΝΙ'],['Epeiph','ΕΠΕΙΦ'],['Mesore','ΜΕΣΟΡΗ'],['Epagomenai','ΕΠ']];
export const CORINTHIAN = [['Phoinikaios','ΦΟΙΝΙΚΑΙΟΣ'],['Kraneios','ΚΡΑΝΕΙΟΣ'],['Lanotropios','ΛΑΝΟΤΡΟΠΙΟΣ'],['Machaneus','ΜΑΧΑΝΕΥΣ'],['Dodekateus','ΔΩΔΕΚΑΤΕΥΣ'],['Eukleios','ΕΥΚΛΕΙΟΣ'],['Artemisios','ΑΡΤΕΜΙΣΙΟΣ'],['Psydreus','ΨΥΔΡΕΥΣ'],['Gameilios','ΓΑΜΕΙΛΙΟΣ'],['Agrianios','ΑΓΡΙΑΝΙΟΣ'],['Panamos','ΠΑΝΑΜΟΣ'],['Apellaios','ΑΠΕΛΛΑΙΟΣ']];
export const GAMES = [['Isthmia','Olympia'],['Nemea','Naa'],['Isthmia','Pythia'],['Nemea','Halieia']];
export const GAMES_GR = [['ΙΣΘΜΙΑ','ΟΛΥΜΠΙΑ'],['ΝΕΜΕΑ','ΝΑΑ'],['ΙΣΘΜΙΑ','ΠΥΘΙΑ'],['ΝΕΜΕΑ','ΑΛΙΕΙΑ']];

// 235 months in 19 years; long years follow Iversen's distribution quoted in Jones 2020
const LONG = new Set([1, 3, 6, 9, 11, 14, 17]);
export const METONIC = [];
for (let y = 1; y <= 19; y++) for (let i = 0; i < 12; i++) { METONIC.push({ y, m: i, first: i === 0 }); if (LONG.has(y) && i === 3) METONIC.push({ y, m: i, again: true }); }

// Eclipse signs: rule of Freeth 2014 (PMC4116162). One eclipse year = 446 units, one month = 38.
// The starting phase, 359, is the one that reproduces all 18 signs that survive on the fragments.
const GREEK = [...'ΑΒΓΔΕΖΗΘΙΚΛΜΝΞΟΠΡΣΤΥΦΧΨΩ'];
export const SAROS = [];
{
  const near = p => { p = mod(p, 446); if (p > 334.5) return [p - 446, false]; return p <= 111.5 ? [p, false] : [p - 223, true]; };
  let prev = -9, n = 0;
  for (let c = 1; c <= 223; c++) {
    const fm = 359 + 38 * c, [a] = near(fm), [b, desc] = near(fm + 19), north = (b > 0) === desc;
    const lunar = Math.abs(a) <= 20 && prev !== c - 1; if (lunar) prev = c;
    const e = { cell: c, lunar, solar: Math.abs(b) <= (north ? 20 : 7) }; SAROS.push(e);
    if (e.lunar || e.solar) { e.letter = GREEK[n % 24]; e.latin = String.fromCharCode(65 + n % 24); e.bars = Math.floor(n++ / 24); } // index letters, barred the second time round
  }
}
export const MET_START = 4; // the calendar year begins four months after the eclipse dial does (Aug 205 BC)
export function read(T, st = solve(T)) {
  const jd = jdOf(T), months = T * 235 / 19;
  const met = mod(months - MET_START, 235), sar = mod(months, 223);
  const eg = mod(Math.floor(jd + 0.5) - 1448638, 365), egMonth = Math.floor(eg / 30);
  const phase = mod(st.lon.moon - st.lon.sun, TAU);
  const tMet = T - MET_START * 19 / 235;
  return { jd, months, met, sar, sarosCell: SAROS[Math.floor(sar)], metCell: METONIC[Math.floor(met)],
    exel: Math.floor(mod(months / 223, 3)), games: Math.floor(mod(tMet, 4)), gamesTurn: mod(tMet / 4, 1), callippic: mod(tMet / 76, 1), exelTurn: mod(months / 669, 1),
    egypt: { day: (eg % 30) + 1, month: egMonth, index: eg, frac: mod(jd + 0.5, 1) }, phase };
}
export const PHASES = ['New Moon','Waxing crescent','First quarter','Waxing gibbous','Full Moon','Waning gibbous','Last quarter','Waning crescent'];
export const phaseName = p => PHASES[Math.floor(mod(p / TAU * 8 + 0.5, 8))];
export const zodiac = lon => { const d = mod(lon / RAD, 360); return { sign: ZODIAC[Math.floor(d / 30)][0], deg: Math.floor(d % 30) }; };
export function turnDays(id) { // days for one turn relative to the case (null = never turns)
  if (id === 'a1') return YEAR * 48 / 223;
  const s = SHAFTS[GEAR[id].shaft], f = T => solve(T).th[GEAR[id].shaft] + (s.frame === 'b1' ? -TAU * T : s.frame === 'e3' ? solve(T).th.e3 : 0);
  const n = 5000, turns = (f(n) - f(0)) / TAU / n; return Math.abs(turns) < 1e-3 ? null : YEAR / turns;
}
