import test from 'node:test'; import assert from 'node:assert/strict';
import * as E from '../src/engine.js'; import { realSky, eclipsesBetween } from '../src/sky.js';
const { TAU, solve, GEARS, GEAR, SHAFTS, mod, YEAR } = E;
const near = (a, b, t = 1e-9) => assert.ok(Math.abs(a - b) <= t, `${a} vs ${b}`);
const rate = k => (solve(4237 * 8).th[k] - solve(0).th[k]) / TAU / (4237 * 8);
const lonRate = k => (solve(30000).lon[k] - solve(0).lon[k]) / TAU / 30000;

test('published periods come out of the tooth counts', () => {
  near(rate('n'), 5 / 19); near(-rate('o'), 1 / 4); near(rate('q'), 1 / 76);
  near(rate('g'), 4 * 235 / 19 / 223); near(rate('i'), 235 / 19 / 223 / 3); near(1 / rate('e3'), 8.8826, 1e-3);
  near(lonRate('moon'), 254 / 19, 1e-4); near(1 / lonRate('node'), -18.6, 1e-2);
  for (const k of ['mercury', 'venus', 'sun', 'date']) near(lonRate(k), 1, 1e-4);
  near(1 / lonRate('mars'), 1.8808, 2e-3); near(1 / lonRate('jupiter'), 11.86, 0.03); near(1 / lonRate('saturn'), 29.46, 0.05);
});
test('back hands turn clockwise from behind except the Games hand', () => {
  for (const k of ['n', 'q', 'g', 'i']) assert.ok(rate(k) > 0); assert.ok(rate('o') < 0); assert.ok(rate('b') < 0);
});
test('front hands are carried by their own output axles', () => {
  for (const [k, s] of [['mercury', 'meo'], ['venus', 'veo'], ['sun', 'suo'], ['mars', 'mao'], ['jupiter', 'juo'], ['saturn', 'sao'], ['moon', 'b3'], ['node', 'ndo']])
    for (const T of [0.37, 5.2, -11.9]) near((solve(T).lon[k] - solve(0).lon[k]) + (solve(T).th[s] - solve(0).th[s]), 0, 1e-8);
});
test('pins stay in their slots', () => {
  for (const T of [0, 0.13, 1.7, 9.4]) { const { th, psi } = solve(T);
    for (const n of ['mars', 'jupiter', 'saturn']) { const F = E.FRONT[n], k = n.slice(0, 2), a = F.beta * E.RAD - psi[n];
      const x = F.p2[0] + F.R * Math.cos(a) - F.f[0], y = F.p2[1] + F.R * Math.sin(a) - F.f[1]; near(Math.sin(Math.atan2(y, x) - th[k + 'f']), 0, 1e-6); } } 
});
test('meshing wheels are exactly one centre distance apart, and teeth interlock at all times', () => {
  const off = E.toothPhases();
  for (const [id, N, m, sh, z, mesh] of GEARS) { if (!mesh || mesh.endsWith('*')) continue; const P = GEAR[mesh];
    near(P.z, z); near(P.m, m); const a = E.restPos(P.shaft), b = E.restPos(sh); near(Math.hypot(a[0] - b[0], a[1] - b[1]), (N + P.N) * m / 2, 0.03);
    const phi = Math.atan2(b[1] - a[1], b[0] - a[0]), fr = SHAFTS[sh].frame === 'b1' || SHAFTS[P.shaft].frame === 'b1' ? 'b' : SHAFTS[sh].frame === 'e3' || SHAFTS[P.shaft].frame === 'e3' ? 'e3' : null;
    for (const T of [0, 0.31, 7.77]) { const { th } = solve(T), F = fr ? th[fr] : 0, rel = (s) => th[s] - (SHAFTS[s].frame === 'world' ? F : 0);
      const s = P.N * (phi - rel(P.shaft) - off[P.id]) + N * (phi + Math.PI - rel(sh) - off[id]); near(Math.cos(s), -1, 1e-6); } }
});
test('nothing collides', () => {
  const bad = [], ids = Object.values(GEAR).filter(g => g.id !== 'a1'), ro = g => g.N * g.m / 2 + g.m * 0.8;
  const sep = (A, B, ra, rb) => { const d0 = Math.hypot(...A.pos), d1 = Math.hypot(...B.pos);
    if (A.frame === B.frame) return Math.hypot(A.pos[0] - B.pos[0], A.pos[1] - B.pos[1]) - ra - rb;
    if ([A.frame, B.frame].includes('e3')) { const w = A.frame === 'e3' ? B : A, e = A.frame === 'e3' ? A : B; if (w.frame === 'b1') return 9; return Math.abs(Math.hypot(w.pos[0] - E.POS.e[0], w.pos[1] - E.POS.e[1]) - Math.hypot(...e.pos)) - ra - rb; }
    return Math.abs(d0 - d1) - ra - rb; };
  for (let i = 0; i < ids.length; i++) for (let j = i + 1; j < ids.length; j++) { const a = ids[i], b = ids[j]; if (Math.abs(a.z - b.z) > 1.5 || a.mesh?.replace('*','') === b.id || b.mesh?.replace('*','') === a.id || a.shaft === b.shaft) continue;
    const s = sep(SHAFTS[a.shaft], SHAFTS[b.shaft], ro(a), ro(b)); if (s < 0) bad.push(`${a.id}/${b.id} ${s.toFixed(1)}`); }
  for (const g of ids) for (const k in SHAFTS) { const s = SHAFTS[k]; if (!s.span || k === g.shaft || (g.id === 'e3' && s.frame === 'e3') || g.z + 0.7 < s.span[0] || g.z - 0.7 > s.span[1]) continue;
    if (s.pos[0] === SHAFTS[g.shaft].pos[0] && s.pos[1] === SHAFTS[g.shaft].pos[1] && s.frame !== 'b1') continue; // coaxial tubes
    const q = sep(SHAFTS[g.shaft], s, ro(g), s.r); if (q < 0) bad.push(`${g.id} hits axle ${k} ${q.toFixed(1)}`); }
  assert.deepEqual(bad, []);
});
test('calendar arithmetic', () => {
  assert.equal(E.jdFromDate(2000, 1, 1), 2451544.5); assert.equal(E.dateLabel(E.jdFromDate(-204, 4, 28)), '28 April 205 BC');
  for (const jd of [1500000.5, 1646664.5, 2299160.5, 2299161.5, 2461000.5]) { const d = E.dateFromJd(jd); assert.equal(E.jdFromDate(d.y, d.m, d.d), jd); }
  assert.equal(E.read(E.tOf(E.jdFromDate(-204, 10, 13) + 0.3)).egypt.index, 0); // Jones 2020: Thoth 1 = 13 Oct 205 BC
});
test('dial tables', () => {
  assert.equal(E.METONIC.length, 235); assert.equal(E.SAROS.length, 223);
  assert.equal(E.SAROS.filter(c => c.lunar).length, 38); assert.equal(E.SAROS.filter(c => c.solar).length, 28); assert.equal(E.SAROS.filter(c => c.lunar || c.solar).length, 51);
  
  // every sign and index letter that survives: Freeth et al. 2008 supplement, fig. 16; letters from arXiv 2204.11136, table 3
  const seen = { M: [20, 26, 67, 79, 114, 120, 190], S: [13, 25, 72, 78, 119], B: [125, 131, 137, 172, 178, 184] };
  for (const k in seen) for (const c of seen[k]) { const e = E.SAROS[c - 1]; assert.equal(e.lunar, k !== 'S', 'moon ' + c); assert.equal(e.solar, k !== 'M', 'sun ' + c); }
  const L = { 8: 'Β', 13: 'Γ', 20: 'Ε', 25: 'Ζ', 26: 'Η', 61: 'Ο', 67: 'Π', 72: 'Ρ', 73: 'Σ', 78: 'Τ', 79: 'Υ', 114: 'Γ', 119: 'Δ', 120: 'Ε', 125: 'Ζ', 131: 'Η', 137: 'Θ', 172: 'Π', 178: 'Ρ', 184: 'Σ', 190: 'Τ' };
  for (const c in L) assert.equal(E.SAROS[c - 1].letter, L[c], 'letter ' + c);
  assert.equal(E.GAMES[E.read(E.tOf(E.jdFromDate(-203, 7, 20))).games][1], 'Olympia'); // summer 204 BC was an Olympic year
});
test('eclipse signs against the real eclipses of the first Saros', () => {
  let hit = 0, real = 0; for (let c = 0; c < 223; c++) { const a = E.JD0 + c * E.SYNODIC, r = eclipsesBetween(a + 3, a + E.SYNODIC - 3);
    if (r.lunar && r.lunar.kind !== 'penumbral') { real++; if (E.SAROS[c].lunar) hit++; } } console.log(`   umbral lunar eclipses: ${real}, flagged on the dial: ${hit}`); assert.ok(hit / real > 0.9);
});
test('longitudes near the epoch', () => {
  const max = {}; for (let i = 0; i < 1500; i++) { const T = i * 0.0127, s = solve(T).lon, r = realSky(E.jdOf(T)); for (const k in r) max[k] = Math.max(max[k] || 0, Math.abs(mod(s[k] / E.RAD - r[k] + 180, 360) - 180)); }
  console.log('   worst error over 19 years, degrees', Object.fromEntries(Object.entries(max).map(([k, v]) => [k, +v.toFixed(1)])));
  assert.ok(max.sun < 1 && max.moon < 4 && max.mars < 45);
  const T = E.tOf(E.jdFromDate(2026, 12, 26)), s = solve(T).lon, r = realSky(E.jdOf(T)); console.log('   error today', Object.fromEntries(Object.keys(r).map(k => [k, +(mod(s[k] / E.RAD - r[k] + 180, 360) - 180).toFixed(1)])));
});
