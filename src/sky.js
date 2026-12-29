// The real sky, from astronomy-engine, for comparison with the machine.
import * as A from 'astronomy-engine';
const B = { mercury: 'Mercury', venus: 'Venus', mars: 'Mars', jupiter: 'Jupiter', saturn: 'Saturn' };
const time = jd => A.MakeTime(jd - 2451545.0);
export function realSky(jd) { // ecliptic longitudes of date, degrees
  const t = time(jd), out = { sun: A.SunPosition(t).elon, moon: A.EclipticGeoMoon(t).lon };
  for (const k in B) out[k] = A.Ecliptic(A.GeoVector(B[k], t, true)).elon;
  return out;
}
export function eclipsesBetween(jd0, jd1) {
  const r = {}, t = time(jd0 - 1.5);
  const l = A.SearchLunarEclipse(t); if (l.peak.ut + 2451545 < jd1 + 1.5) r.lunar = { kind: l.kind, jd: l.peak.ut + 2451545 };
  const s = A.SearchGlobalSolarEclipse(t); if (s.peak.ut + 2451545 < jd1 + 1.5) r.solar = { kind: s.kind, jd: s.peak.ut + 2451545 };
  return r;
}
