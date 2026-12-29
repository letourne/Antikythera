import * as THREE from 'three';
import { ZODIAC, EGYPTIAN, CORINTHIAN, GAMES, GAMES_GR, METONIC, SAROS, TAU } from './engine.js';
const FONT = '"Palatino Linotype", "Book Antiqua", Palatino, "Times New Roman", "DejaVu Serif", serif';
const INK = '#1a0e04';
function canvas(w, h) { const c = document.createElement('canvas'); c.width = w; c.height = h; return [c, c.getContext('2d')]; }
let seed = 7, EN = false; // EN: English words instead of the Greek ones
export const setEnglish = on => { EN = on; };
const word = ([en, gr]) => EN ? en : gr; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
function metal(g, w, h, base = '#c79a55') { // hammered bronze ground; the same grain every time, so changing language changes only the words
  seed = 7 + w + h * 3 + parseInt(base.slice(1), 16) % 9973;
  g.fillStyle = base; g.fillRect(0, 0, w, h);
  for (let i = 0; i < 260; i++) { const x = rnd() * w, y = rnd() * h, r = (0.03 + rnd() * 0.13) * w, q = g.createRadialGradient(x, y, 0, x, y, r), l = rnd() > 0.5;
    q.addColorStop(0, l ? 'rgba(255,226,160,.09)' : 'rgba(70,35,8,.10)'); q.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = q; g.fillRect(x - r, y - r, 2 * r, 2 * r); }
  g.lineWidth = 1; for (let i = 0; i < 900; i++) { const x = rnd() * w, y = rnd() * h, a = rnd() * TAU, l = rnd() * 60; g.strokeStyle = rnd() > .5 ? 'rgba(255,235,190,.10)' : 'rgba(50,25,5,.10)'; g.beginPath(); g.moveTo(x, y); g.lineTo(x + Math.cos(a) * l, y + Math.sin(a) * l); g.stroke(); }
}
function tex(c, aniso) { const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = aniso; return t; }
// Text along a circle; canvas angles run clockwise, a = 0 at the right
function arc(g, str, cx, cy, r, a, size, { weight = 400, spacing = 1.06, flip = false } = {}) {
  g.save(); g.font = `${weight} ${size}px ${FONT}`; g.fillStyle = INK; g.textAlign = 'center'; g.textBaseline = 'middle';
  const ch = [...str], w = ch.map(c => g.measureText(c).width * spacing), tot = w.reduce((x, y) => x + y, 0); let p = -tot / 2;
  ch.forEach((c, i) => { const q = a + (flip ? -1 : 1) * (p + w[i] / 2) / r; p += w[i]; g.save(); g.translate(cx + r * Math.cos(q), cy + r * Math.sin(q)); g.rotate(q + (flip ? -Math.PI / 2 : Math.PI / 2)); g.fillText(c, 0, 0); g.restore(); });
  g.restore();
}
const ring = (g, c, r, lw) => { g.lineWidth = lw; g.strokeStyle = INK; g.beginPath(); g.arc(c, c, r, 0, TAU); g.stroke(); };
const ray = (g, cx, cy, a, r0, r1, lw) => { g.lineWidth = lw; g.strokeStyle = INK; g.beginPath(); g.moveTo(cx + r0 * Math.cos(a), cy + r0 * Math.sin(a)); g.lineTo(cx + r1 * Math.cos(a), cy + r1 * Math.sin(a)); g.stroke(); };

export function zodiacTexture(R0, R1, an) {
  const n = 2048, [c, g] = canvas(n, n), k = n / 2 / R1, C = n / 2; metal(g, n, n, '#d3aa66');
  ring(g, C, (R0 + .4) * k, 4); ring(g, C, (R1 - .4) * k, 4); ring(g, C, (R1 - 2.6) * k, 2);
  for (let d = 0; d < 360; d++) { const a = (d - 90) * Math.PI / 180; ray(g, C, C, a, (R1 - (d % 30 === 0 ? R1 - R0 : d % 10 === 0 ? 3.6 : d % 5 === 0 ? 3 : 2.6)) * k, (R1 - .4) * k, d % 30 === 0 ? 6 : d % 5 === 0 ? 3 : 1.6); }
  ZODIAC.forEach((z, i) => arc(g, word(z), C, C, (R0 + (R1 - R0 - 2.6) / 2) * k, (i * 30 + 15 - 90) * Math.PI / 180, 48, { weight: 700, spacing: 1.2 }));
  return tex(c, an);
}
export function egyptTexture(R0, R1, an) {
  const n = 2048, [c, g] = canvas(n, n), k = n / 2 / R1, C = n / 2; metal(g, n, n, '#94682f');
  ring(g, C, (R0 + .3) * k, 3); ring(g, C, (R1 - .4) * k, 4); ring(g, C, (R0 + 2.4) * k, 2);
  for (let d = 0; d < 365; d++) { const a = d / 365 * TAU - Math.PI / 2; ray(g, C, C, a, (R0 + .3) * k, (d % 30 === 0 ? R1 - .4 : d % 10 === 0 ? R0 + 3.4 : R0 + 2.4) * k, d % 30 === 0 ? 5 : d % 10 === 0 ? 3 : 1.5); }
  EGYPTIAN.forEach((m, i) => arc(g, i < 12 ? word(m) : EN ? 'Extra' : m[1], C, C, (R0 + 5.1) * k, ((i < 12 ? i * 30 + 15 : 362.5) / 365) * TAU - Math.PI / 2, i < 12 ? 50 : 26, { weight: 600, spacing: 1.12 }));
  return tex(c, an);
}
export function planetTexture(name, R0, R1, an, base) {
  const n = 1024, [c, g] = canvas(n, n), k = n / 2 / R1, C = n / 2; metal(g, n, n, base);
  ring(g, C, (R0 + .35) * k, 3); ring(g, C, (R1 - .35) * k, 3);
  for (const a of [90, 180, 270]) arc(g, word(name), C, C, (R0 + R1) / 2 * k, a * Math.PI / 180, 3.4 * k, { weight: 700, spacing: 1.3 });
  return tex(c, an);
}
// Star calendar in four columns on two plates, after Bitsakis and Jones 2016. A dash marks a line that is lost.
const RISE = (en, gr, pl) => [`${en} begins to rise`, `${gr} ${pl ? 'ΑΡΧΟΝΤΑΙ' : 'ΑΡΧΕΤΑΙ'} ΕΠΙΤΕΛΛΕΙΝ`], LOST = ['–', '–'];
const COLS = [
  [['Α', RISE('Capricorn', 'ΑΙΓΟΚΕΡΩΣ')], ['', ['Winter solstice', 'ΤΡΟΠΑΙ ΧΕΙΜΕΡΙΝΑΙ']], ['Β', LOST], ['Γ', LOST], ['Δ', RISE('Aquarius', 'ΥΔΡΟΧΟΟΣ')], ['Ε', ['Delphinus sets, evening', 'ΔΕΛΦΙΣ ΔΥΕΤΑΙ ΕΣΠΕΡΙΟΣ']], ['Ζ', ['Lyra sets, evening', 'ΛΥΡΑ ΔΥΕΤΑΙ ΕΣΠΕΡΙΑ']], ['Η', LOST], ['Θ', LOST]],
  [['Ι', RISE('Aries', 'ΚΡΙΟΣ')], ['', ['Spring equinox', 'ΙΣΗΜΕΡΙΑ ΕΑΡΙΝΗ']], ['Κ', ['Pleiades set, evening', 'ΠΛΕΙΑΣ ΔΥΝΕΙ ΕΣΠΕΡΙΑ']], ['Λ', ['Hyades set, evening', 'ΥΑΣ ΔΥΝΕΙ ΕΣΠΕΡΙΑ']], ['Μ', RISE('Taurus', 'ΤΑΥΡΟΣ')], ['Ν', ['Lyra rises, evening', 'ΛΥΡΑ ΕΠΙΤΕΛΛΕΙ ΕΣΠΕΡΙΑ']], ['Ξ', ['Pleiades rise, morning', 'ΠΛΕΙΑΣ ΕΠΙΤΕΛΛΕΙ ΕΩΙΑ']], ['Ο', ['Hyades rise, morning', 'ΥΑΣ ΕΠΙΤΕΛΛΕΙ ΕΩΙΑ']], ['Π', RISE('Gemini', 'ΔΙΔΥΜΟΙ', 1)], ['Ρ', ['Aquila rises, evening', 'ΑΕΤΟΣ ΕΠΙΤΕΛΛΕΙ ΕΣΠΕΡΙΟΣ']], ['Σ', ['Arcturus sets, morning', 'ΑΡΚΤΟΥΡΟΣ ΔΥΝΕΙ ΕΩΙΟΣ']]],
  [['Α', RISE('Libra', 'ΧΗΛΑΙ', 1)], ['', ['Autumn equinox', 'ΙΣΗΜΕΡΙΑ ΦΘΙΝΟΠΩΡΙΝΗ']], ['Β', ['Haedi rise, evening', 'ΕΡΙΦΟΙ ΕΠΙΤΕΛΛΟΥΣΙΝ ΕΣΠΕΡΙΟΙ']], ['Γ', ['Pleiades rise, evening', 'ΠΛΕΙΑΣ ΕΠΙΤΕΛΛΕΙ ΕΣΠΕΡΙΑ']], ['Δ', ['Corona Borealis rises, morning', 'ΣΤΕΦΑΝΟΣ ΕΠΙΤΕΛΛΕΙ ΕΩΙΟΣ']], ...[...'ΕΖΗΘΙΚΛ'].map(l => [l, LOST])],
  [['Μ', RISE('Cancer', 'ΚΑΡΚΙΝΟΣ')], ['', ['Summer solstice', 'ΤΡΟΠΑΙ ΘΕΡΙΝΑΙ']], ...[...'ΝΞΟΠΡΣΤΥ'].map(l => [l, LOST]), ['Φ', RISE('Virgo', 'ΠΑΡΘΕΝΟΣ')], ['Χ', ['Pegasus rises, evening', 'ΙΠΠΟΣ ΕΠΙΤΕΛΛΕΙ ΕΣΠΕΡΙΟΣ']], ['Ψ', ['Capella rises, evening', 'ΑΙΞ ΕΠΙΤΕΛΛΕΙ ΕΣΠΕΡΙΑ']], ['Ω', ['Arcturus rises, morning', 'ΑΡΚΤΟΥΡΟΣ ΕΠΙΤΕΛΛΕΙ ΕΩΙΟΣ']]]];
export const DIAL_PLATE = 165; // height of the square middle plate, mm
export function frontPlateTexture(W, H, an) {
  const k = 12, [c, g] = canvas(W * k, H * k), ph = (H - DIAL_PLATE) / 2; metal(g, W * k, H * k, '#a57a40'); g.fillStyle = INK; g.textBaseline = 'middle';
  COLS.forEach((rows, n) => { const x = (n % 2 ? W / 2 + 3 : 6), y0 = n < 2 ? 0 : H - ph, step = Math.min(6.4, (ph - 10) / rows.length);
    rows.forEach(([l, t], i) => { const y = (y0 + 8 + i * step) * k; g.font = `700 ${3.3 * k}px ${FONT}`; g.fillText(EN && l ? String.fromCharCode(65 + 'ΑΒΓΔΕΖΗΘΙΚΛΜΝΞΟΠΡΣΤΥΦΧΨΩ'.indexOf(l)) : l, x * k, y); g.font = `400 ${(EN ? 3.9 : 3.2) * k}px ${FONT}`; g.fillText(word(t), (x + 6) * k, y, (W / 2 - 17) * k); }); });
  return tex(c, an);
}
export const SPIRAL = { met: { r0: 40, pitch: 6.4, turns: 5, per: 47, n: 235, start: Math.PI / 2 }, sar: { r0: 40, pitch: 8, turns: 4, per: 223 / 4, n: 223, start: -Math.PI / 2 } };
// The slots are half circles drawn from two centres in turn, not a true spiral
export function spiralRadius(S, t) { const h = Math.floor(t * 2 + 1e-9), c = (h % 2 ? 1 : -1) * S.pitch / 4, R = S.r0 + S.pitch * (h + .5) / 2, a = t * TAU; return c * Math.cos(a) + Math.sqrt(R * R - (c * Math.sin(a)) ** 2); }
function spiral(g, k, cx, cy, S, cell) {
  const p = (t, off) => { const a = S.start + t * TAU, r = (spiralRadius(S, t) + S.pitch * off) * k; return [cx + r * Math.cos(a), cy + r * Math.sin(a)]; };
  for (const [col, lw] of [['#e8c88a', 9], ['#160b03', 6.5]]) { g.strokeStyle = col; g.lineWidth = lw; g.lineJoin = 'round'; g.beginPath(); for (let i = 0; i <= S.turns * 180; i++) { const q = p(i / 180, 0); i ? g.lineTo(...q) : g.moveTo(...q); } g.stroke(); }
  g.strokeStyle = INK; g.lineWidth = 3; g.beginPath(); for (let i = 0; i <= 180; i++) { const q = p(S.turns - 1 + i / 180, 1); i ? g.lineTo(...q) : g.moveTo(...q); } g.stroke();
  for (let i = 0; i <= S.n; i++) { const t = i / S.per, a = S.start + t * TAU; g.lineWidth = 2; g.strokeStyle = INK; g.beginPath(); g.moveTo(...p(t, .06)); g.lineTo(...p(t, .97)); g.stroke();
    if (i < S.n) { const m = t + .5 / S.per, b = S.start + m * TAU, r = (spiralRadius(S, m) + S.pitch * .53) * k; g.save(); g.translate(cx + r * Math.cos(b), cy + r * Math.sin(b)); g.rotate(b + Math.PI / 2); cell(i); g.restore(); } }
}
function small(g, k, cx, cy, r) { g.fillStyle = 'rgba(255,225,160,.16)'; g.beginPath(); g.arc(cx, cy, r * k, 0, TAU); g.fill(); g.strokeStyle = INK; g.lineWidth = 4; g.stroke(); g.lineWidth = 2; g.beginPath(); g.arc(cx, cy, (r - 1) * k, 0, TAU); g.stroke(); g.fillStyle = INK; }
export function backPlateTexture(W, H, an) {
  const k = 16, [c, g] = canvas(W * k, H * k), cx = W / 2 * k, yM = (H / 2 - 77) * k, yS = (H / 2 + 77) * k; metal(g, W * k, H * k, '#b98c4a');
  g.textAlign = 'center'; g.textBaseline = 'middle';
  spiral(g, k, cx, yM, SPIRAL.met, i => { const e = METONIC[i], n = word(CORINTHIAN[e.m]); g.fillStyle = e.first ? '#7a1f0a' : INK; g.font = `600 19px ${FONT}`;
    const s = [n.slice(0, 4), n.slice(4, 8), n.slice(8, 12)].filter(Boolean); s.forEach((t, j) => g.fillText(t, 0, (j - (s.length - 1) / 2) * 20)); if (e.first) { g.font = `700 15px ${FONT}`; g.fillText((EN ? 'Yr ' : 'L') + e.y, 0, -38); } });
  spiral(g, k, cx, yS, SPIRAL.sar, i => { const e = SAROS[i]; if (!e.lunar && !e.solar) return; g.fillStyle = 'rgba(122,31,10,.17)'; g.fillRect(-33, -54, 66, 108); g.fillStyle = '#5e1606'; g.font = `700 ${EN ? 25 : e.lunar && e.solar ? 42 : 52}px ${FONT}`; const M = EN ? 'Moon' : 'Σ', H = EN ? 'Sun' : 'Η';
    if (e.lunar && e.solar) { g.fillText(M, 0, -26); g.fillText(H, 0, 14); } else g.fillText(e.lunar ? M : H, 0, -6); g.font = `600 17px ${FONT}`; g.font = `600 24px ${FONT}`; g.fillText(EN ? e.latin : e.letter, 0, 42); g.lineWidth = 2; g.strokeStyle = '#5e1606'; for (let b = 0; b < e.bars; b++) { g.beginPath(); g.moveTo(-8, 29 - b * 4); g.lineTo(8, 29 - b * 4); g.stroke(); } });
  g.fillStyle = INK;
  // Games: year numbers run anticlockwise from the bottom
  { const x = cx + 26.325 * k, r = 8.4; small(g, k, x, yM, r); for (let i = 0; i < 4; i++) ray(g, x, yM, i * Math.PI / 2, 0, (r - 1) * k, 3); // years inside the ring, festivals outside
    (EN ? GAMES : GAMES_GR).forEach((p, i) => { const a = Math.PI / 4 - i * Math.PI / 2, low = i === 0 || i === 3; g.font = `700 ${EN ? 22 : 34}px ${FONT}`; g.fillText(EN ? 'Yr ' + (i + 1) : 'L' + 'ΑΒΓΔ'[i], x + 4.4 * k * Math.cos(a), yM + 4.4 * k * Math.sin(a)); [9.9, 11.9].forEach((q, j) => arc(g, p[low ? j : 1 - j], x, yM, q * k, a, 27, { weight: 600, flip: low })); }); }
  { const x = cx - 26 * k, r = 12.6; small(g, k, x, yM, r); for (let i = 0; i < 4; i++) { ray(g, x, yM, i * Math.PI / 2, 0, (r - 1) * k, 3); const a = Math.PI / 4 + (i + 0) * Math.PI / 2 + Math.PI / 2 - Math.PI / 2 + (Math.PI / 2); g.font = `700 40px ${FONT}`; g.fillText((EN ? '1234' : 'ΑΒΓΔ')[i], x + 6.5 * k * Math.cos(a), yM + 6.5 * k * Math.sin(a)); } }
  { const x = cx + 26 * k, r = 12.6; small(g, k, x, yS, r); (EN ? ['', '+8 h', '+16 h'] : ['', 'Η', 'ΙϚ']).forEach((t, i) => { ray(g, x, yS, -Math.PI / 3 + i * TAU / 3, 0, (r - 1) * k, 3); const a = -Math.PI / 3 + (i + .5) * TAU / 3; g.font = `700 ${EN ? 32 : 44}px ${FONT}`; g.fillText(t, x + 6.5 * k * Math.cos(a), yS + 6.5 * k * Math.sin(a)); }); }
  return tex(c, an);
}
export function gearTextures() { // colour + roughness variation shared by every wheel
  const make = fn => { const [c, g] = canvas(512, 512); fn(g); const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(.02, .02); return t; };
  const blot = (g, n, cols, r0, r1) => { for (let i = 0; i < n; i++) { const r = r0 + rnd() * r1, x = rnd() * 512, y = rnd() * 512; for (const dx of [-512, 0, 512]) for (const dy of [-512, 0, 512]) { if (x + dx + r < 0 || x + dx - r > 512 || y + dy + r < 0 || y + dy - r > 512) continue; const q = g.createRadialGradient(x + dx, y + dy, 0, x + dx, y + dy, r); q.addColorStop(0, cols[i % cols.length]); q.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = q; g.fillRect(x + dx - r, y + dy - r, 2 * r, 2 * r); } } };
  const scratches = g => { for (let i = 0; i < 700; i++) { g.strokeStyle = rnd() > .5 ? 'rgba(255,255,255,.10)' : 'rgba(0,0,0,.08)'; g.beginPath(); const x = rnd() * 512, y = rnd() * 512, a = rnd() * 6.3; g.moveTo(x, y); g.lineTo(x + 26 * Math.cos(a), y + 26 * Math.sin(a)); g.stroke(); } };
  const clean = make(g => { g.fillStyle = '#f2ead8'; g.fillRect(0, 0, 512, 512); blot(g, 60, ['rgba(255,255,255,.3)', 'rgba(170,120,70,.13)'], 30, 90); scratches(g); }); clean.colorSpace = THREE.SRGBColorSpace;
  const old = make(g => { g.fillStyle = '#7d8a72'; g.fillRect(0, 0, 512, 512); blot(g, 240, ['rgba(70,150,125,.55)', 'rgba(60,45,28,.6)', 'rgba(150,175,140,.4)', 'rgba(110,70,35,.55)'], 6, 46); }); old.colorSpace = THREE.SRGBColorSpace;
  const rough = make(g => { g.fillStyle = '#8a8a8a'; g.fillRect(0, 0, 512, 512); blot(g, 90, ['rgba(255,255,255,.25)', 'rgba(0,0,0,.25)'], 15, 70); scratches(g); });
  return { clean, old, rough };
}
export function moonTexture() { const [c, g] = canvas(64, 32); g.fillStyle = '#f4efe2'; g.fillRect(0, 0, 32, 32); g.fillStyle = '#100d0b'; g.fillRect(32, 0, 32, 32); return tex(c, 1); }
export function woodTexture(an) { const [c, g] = canvas(1024, 1024); g.fillStyle = '#5b3419'; g.fillRect(0, 0, 1024, 1024);
  for (let i = 0; i < 420; i++) { const x = rnd() * 1024, w = rnd() * 7; g.strokeStyle = rnd() > .5 ? 'rgba(28,12,3,.22)' : 'rgba(160,95,45,.16)'; g.lineWidth = w; g.beginPath(); g.moveTo(x, 0); g.bezierCurveTo(x + rnd() * 40 - 20, 340, x + rnd() * 40 - 20, 680, x + rnd() * 24 - 12, 1024); g.stroke(); } const t = tex(c, an); t.wrapS = t.wrapT = THREE.RepeatWrapping; return t; }
