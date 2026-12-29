// Fits the starting positions to the real sky around the epoch and writes them into engine.js
import fs from 'node:fs';
import * as A from 'astronomy-engine';
import { realSky } from '../src/sky.js';
import { PLANETS, JD0, YEAR, SYNODIC, TAU, RAD, mod, APOGEE, SUN_ECC, PIN, jdFromDate } from '../src/engine.js';
const wrap = d => mod(d + 180, 360) - 180;
const nm = A.SearchMoonPhase(0, A.MakeTime(jdFromDate(-204, 4, 24) - 2451545), 10);
const N = 4000, span = 19 * YEAR, S = [...Array(N)].map((_, i) => { const d = i / N * span; return { d, w: TAU * d / YEAR, s: realSky(JD0 + d) }; });
const fit = f => { let best = [1e9]; const go = (lo, hi, st) => { for (let x = lo; x <= hi; x += st) { let e = 0; for (const q of S) e += f(q, x) ** 2; if (e < best[0]) best = [e, x]; } }; go(0, 360, 3); for (const st of [.3, .03]) go(best[1] - st * 11, best[1] + st * 11, st); return [mod(best[1], 360), Math.sqrt(best[0] / N)]; };
const eqs = L => { const a = APOGEE * RAD - L; return Math.atan2(SUN_ECC * Math.sin(a), 1 + SUN_ECC * Math.cos(a)) / RAD; };
const out = {}, rms = {};
[out.sun, rms.sun] = fit((q, x) => { const L = x + q.w / RAD; return wrap(L + eqs(L * RAD) - q.s.sun); });
// Moon: mean longitude, then anomaly
const mr = 254 / 19, ar = mr - (64 / 38) * (53 / 96) * (27 / 223), eps = PIN.offset / PIN.radius;
let ml = 0, an = 0;
for (let i = 0; i < 4; i++) {
  [ml] = fit((q, x) => { const a = an * RAD + ar * q.w; return wrap(x + mr * q.w / RAD + Math.atan2(eps * Math.sin(a), 1 - eps * Math.cos(a)) / RAD - q.s.moon); });
  [an, rms.moon] = fit((q, x) => { const a = x * RAD + ar * q.w; return wrap(ml + mr * q.w / RAD + Math.atan2(eps * Math.sin(a), 1 - eps * Math.cos(a)) / RAD - q.s.moon); });
}
out.moonMean = ml; out.moonAnom = an;
const Tc = (JD0 - 2451545) / 36525; // mean ascending node, Meeus
out.node = mod(125.0445479 - 1934.1362891 * Tc + 0.0020754 * Tc * Tc, 360);
for (const n in PLANETS) { const P = PLANETS[n];
  [out[n], rms[n]] = fit((q, x) => { const p = (P.inner ? 1 : -1) * P.rate * q.w + x * RAD, el = P.inner ? Math.atan2(P.r * Math.sin(p), 1 + P.r * Math.cos(p)) : p + Math.atan2(-P.r * Math.sin(p), 1 + P.r * Math.cos(p)); return wrap(out.sun + q.w / RAD + el / RAD - q.s[n]); }); }
for (const k in out) out[k] = +out[k].toFixed(2);
console.log('real new moon JD', nm.ut + 2451545, 'JD0', JD0); console.log(out); console.log('rms error, degrees', rms);
const f = new URL('../src/engine.js', import.meta.url); fs.writeFileSync(f, fs.readFileSync(f, 'utf8').replace(/\/\*SKY0\*\/.*?\/\*END\*\//, `/*SKY0*/${JSON.stringify(out)}/*END*/`));
