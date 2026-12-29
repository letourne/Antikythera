import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import * as E from './engine.js';
import { createModel } from './model.js';
import { realSky, eclipsesBetween } from './sky.js';
const { TAU, GEAR, TRAINS, YEAR, mod } = E, $ = s => document.querySelector(s), clamp = (x, a, b) => Math.min(b, Math.max(a, x));
const store = { get: (k, d) => { try { return JSON.parse(localStorage.getItem('ak.' + k)) ?? d; } catch { return d; } }, set: (k, v) => { try { localStorage.setItem('ak.' + k, JSON.stringify(v)); } catch {} } };
const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;

const MANUAL = location.hash.includes('manual'); // test harness steps the frames itself

// ---------- scene ----------
const canvas = $('#view'), renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance', preserveDrawingBuffer: MANUAL });
renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.05; renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFShadowMap;
let ratio = Math.min(devicePixelRatio, 2); renderer.setPixelRatio(ratio);
const scene = new THREE.Scene(); scene.background = new THREE.Color(0x14201f);
const pm = new THREE.PMREMGenerator(renderer); scene.environment = pm.fromScene(new RoomEnvironment(), .03).texture; scene.environmentIntensity = .95; scene.environmentRotation.set(0, .75, 0);
const key = new THREE.DirectionalLight(0xffe8c8, 2.5); key.castShadow = true; key.shadow.mapSize.set(2048, 2048); key.shadow.bias = -.0006; key.shadow.normalBias = .03; scene.add(key, key.target);
const rim = new THREE.DirectionalLight(0xb9dbe0, 1.8); scene.add(rim);
const cam = new THREE.PerspectiveCamera(34, 1, .5, 400), ctl = new OrbitControls(cam, canvas); ctl.enableDamping = true; ctl.dampingFactor = .09; ctl.minDistance = 5; ctl.maxDistance = 120; ctl.listenToKeyEvents = () => {};
let english = store.get('english', false);
const model = createModel(Math.min(8, renderer.capabilities.getMaxAnisotropy()), english); scene.add(model.root);

// ---------- state ----------
const S = { T: 0, vel: 0, run: 0, tween: null, explode: 0, explodeTo: 0, case: 'closed', train: null, sel: null, grab: false, cam: null, soundOn: store.get('sound', true) };
const Tmin = E.tOf(E.jdFromDate(-599, 1, 1)), Tmax = E.tOf(E.jdFromDate(2200, 1, 1));
let st = E.solve(0), rd = E.read(0, st);

const VIEWS = {
  front: { label: 'Front', p: [9, 5, 55], t: [0, -1, 4], x: 0, c: 'closed' },
  back: { label: 'Back', p: [-11, 5, -66], t: [0, -1, -3], x: 0, c: 'closed' },
  gears: { label: 'Gears', p: [36, 15, 32], t: [0, -.6, 1], x: 0, c: 'open' },
  apart: { label: 'Pulled apart', p: [58, 20, 44], t: [0, 0, 4], x: .62, c: 'open' },
};
function fly(p, t, ms = 1300) { // keep the same framing on narrow windows
  const P = new THREE.Vector3(...p), Q = new THREE.Vector3(...t), k = Math.max(1, 1.55 / cam.aspect); P.sub(Q).multiplyScalar(k).add(Q);
  S.cam = { p0: cam.position.clone().sub(ctl.target), t0: ctl.target.clone(), p1: P.sub(Q), t1: Q, s: performance.now(), ms: calm ? 1 : ms };
}
function setView(k) { const v = VIEWS[k]; fly(v.p, v.t); setExplode(v.x); setCase(v.c); S.view = k; for (const b of $('#views').children) b.classList.toggle('on', b.dataset.v === k); }
function setCase(m) { S.case = m; model.setCase(m); for (const b of $('#case').children) b.classList.toggle('on', b.dataset.v === m); }
function setExplode(x, now) { S.explodeTo = x; if (now) S.explode = x; $('#explode').value = x; if (x > .02 && S.case === 'closed') setCase('open'); }
for (const k in VIEWS) { const b = document.createElement('button'); b.textContent = VIEWS[k].label; b.dataset.v = k; b.onclick = () => { if (S.train) follow(null); setView(k); }; $('#views').append(b); }
for (const b of $('#case').children) b.onclick = () => { if (b.dataset.v === 'closed') setExplode(0); setCase(b.dataset.v); };
const showLang = () => { for (const b of $('#lang').children) { const on = (b.dataset.v === 'english') === english; b.classList.toggle('on', on); b.setAttribute('aria-pressed', on); } }; showLang();
for (const b of $('#lang').children) b.onclick = () => { const on = b.dataset.v === 'english'; if (on === english) return; english = on; store.set('english', on); showLang(); model.setEnglish(on); if (sheet) relabel(); };
const signs = s => english ? s.replace('Σ (Moon) or Η (Sun)', 'Moon or Sun').replace('marked Σ warn of an eclipse of the Moon and Η of the Sun', 'marked Moon or Sun warn of an eclipse of that body') : s;
$('#explode').oninput = e => setExplode(+e.target.value, true);

function look() { model.setLook({ hi: S.train ? TRAINS[S.train].gears : null, sel: S.sel, survivors: $('#survivors').checked, old: $('#old').checked }); }
$('#survivors').onchange = e => { if (e.target.checked && S.case === 'closed') setCase('open'); look(); if (e.target.checked) quest('survivors'); };
$('#old').onchange = look; $('#real').onchange = () => { realAt = -1e9; paint(true); };
for (const k in TRAINS) { const b = document.createElement('button'); b.textContent = TRAINS[k].label; b.dataset.k = k; b.onclick = () => follow(S.train === k ? null : k); $('#trains').append(b); }
function follow(k, quiet) { S.train = k; S.sel = null; for (const b of $('#trains').children) b.classList.toggle('on', b.dataset.k === k);
  if (k) for (const b of $('#views').children) b.classList.remove('on');
  if (k && !quiet) { const t = TRAINS[k]; if (S.case === 'closed') setCase('open'); if (S.explodeTo < .2) setExplode(.4); fly(t.side === 'back' ? [-52, 16, -44] : [54, 18, 42], [0, 0, t.side === 'back' ? -3 : 5]);
    info(`<h2>${t.label}</h2><p>${t.gears.length} wheels, from the crank to the ${['metonic', 'games', 'callippic', 'saros', 'exeligmos'].includes(k) ? 'dial on the back' : 'front dial'}. Click any lit wheel to see its part.</p><p class="maths">${t.maths}</p>`); } else if (!k) info(null);
  look(); }
function info(html) { const i = $('#info'); i.hidden = !html; if (html) { i.innerHTML = html + '<button class="x" aria-label="Close">×</button>'; i.querySelector('.x').onclick = () => { S.sel = null; if (S.train) follow(null); info(null); look(); }; } }
const spell = d => { d = Math.abs(d); return d < 60 ? d.toFixed(1) + ' days' : d < YEAR * 1.6 && Math.abs(d - YEAR) > 2 ? Math.round(d) + ' days' : (d / YEAR).toFixed(d / YEAR < 1.05 ? 0 : 1) + (Math.abs(d / YEAR - 1) < .05 ? ' year' : ' years'); };
function selectGear(id) { S.sel = id; const g = GEAR[id], d = E.turnDays(id), name = /^(a|b|c|d|e|f|g|h|i|k|l|m|n|o|p|q)\d$/.test(id) ? `Gear ${id}` : `${{ nd: 'Node', me: 'Mercury', ve: 'Venus', su: 'Sun', ma: 'Mars', ju: 'Jupiter', sa: 'Saturn' }[id.slice(0, 2)]} wheel ${+id[2] + 1}`;
  info(`<h2>${name}: ${g.N} teeth</h2><p class="facts">${g.real ? 'Survives in the wreck fragments' : 'Reconstructed'} · ${d ? `one turn every ${spell(d)}` : 'does not turn'}</p><p>${g.note}</p>`); look(); if (id === 'k1' || id === 'k2') quest('pin'); }

// ---------- time ----------
const speedDays = () => 10 ** (+$('#speed').value * 4 - .3); // half a day to about 14 years a second
const showSpeed = () => { const v = speedDays(); $('#spv').textContent = (v < 60 ? v.toFixed(v < 10 ? 1 : 0) + ' days' : v < 700 ? Math.round(v / 30.4) + ' months' : (v / YEAR).toFixed(1) + ' years') + ' a sec'; };
$('#speed').oninput = showSpeed; showSpeed();
function run(d) { S.run = d; S.vel = 0; S.tween = null; $('#play').classList.toggle('on', d > 0); $('#rew').classList.toggle('on', d < 0); }
$('#play').onclick = () => run(S.run > 0 ? 0 : 1); $('#rew').onclick = () => run(S.run < 0 ? 0 : -1); $('#stop').onclick = () => run(0);
function goTo(T, ms = 2800) { run(0); T = clamp(T, Tmin, Tmax); S.tween = { a: S.T, b: T, s: performance.now(), ms: calm ? 1 : ms }; quiet = performance.now() + ms + 200; }
function goDate(y, m = 1, d = 1) { goTo(E.tOf(E.jdFromDate(y, m, d) + .5)); }
$('#jump').onsubmit = e => { e.preventDefault(); const v = parseInt($('#jy').value, 10); if (!v || v < 0) return toast('Type a year, for example 100 BC.'); const y = $('#je').value === 'BC' ? 1 - v : v; if (y < -598 || y > 2199) return toast('The model covers 599 BC to AD 2199.'); goDate(y, 7, 1); };
$('#today').onclick = () => { const n = new Date(); goDate(n.getFullYear(), n.getMonth() + 1, n.getDate()); $('#real').checked = true; $('#real').onchange(); toast('Two thousand years of small errors have added up. The coloured dots show where the real planets are.', 6000); };
$('#epoch').onclick = () => goTo(0);

// ---------- crank ----------
const CRANK = 48 / 223; // years for one turn of the handle
const turnBy = a => { const dT = a / TAU * CRANK; S.T = clamp(S.T + dT, Tmin, Tmax); return dT; };
const knob = $('#knob'), kg = knob.getContext('2d');
function drawKnob() { const a = S.T / CRANK * TAU - Math.PI / 2; kg.clearRect(0, 0, 240, 240); kg.save(); kg.translate(120, 120); const q = kg.createRadialGradient(-30, -40, 10, 0, 0, 116); q.addColorStop(0, '#e9bd77'); q.addColorStop(1, '#94632d'); kg.fillStyle = q; kg.rotate(a);
  kg.beginPath(); for (let i = 0; i < 48; i++) { const b = i / 48 * TAU; kg.lineTo(114 * Math.cos(b), 114 * Math.sin(b)); kg.lineTo(103 * Math.cos(b + TAU / 96), 103 * Math.sin(b + TAU / 96)); } kg.closePath(); kg.fill();
  kg.strokeStyle = '#5a3713'; kg.lineWidth = 3; kg.beginPath(); kg.arc(0, 0, 90, 0, TAU); kg.stroke(); kg.fillStyle = '#5a3713'; kg.fillRect(-14, -9, 84, 18); kg.beginPath(); kg.arc(0, 0, 16, 0, TAU); kg.fill(); kg.fillStyle = '#7a3f1d'; kg.beginPath(); kg.arc(68, 0, 23, 0, TAU); kg.fill(); kg.fillStyle = '#a5623a'; kg.beginPath(); kg.arc(63, -5, 11, 0, TAU); kg.fill(); kg.restore(); }
function spinner(el, start, angle) { // shared by the on-screen crank and the 3D crank: drag, throw, coast
  let last = null, t = 0;
  el.addEventListener('pointerdown', e => { if (!start(e)) return; last = angle(e, true); t = performance.now(); S.grab = true; S.vel = 0; run(0); el.setPointerCapture(e.pointerId); el.classList.add('turn'); });
  el.addEventListener('pointermove', e => { if (last === null) return; const a = angle(e), d = mod(a - last + Math.PI, TAU) - Math.PI, n = performance.now(); last = a; const dT = turnBy(d); S.vel = S.vel * .6 + .4 * dT / Math.max(.004, (n - t) / 1000); t = n; });
  const end = () => { if (last === null) return; last = null; S.grab = false; el.classList.remove('turn'); ctl.enabled = true; if (performance.now() - t > 90) S.vel = 0; }; el.addEventListener('pointerup', end); el.addEventListener('pointercancel', end);
}
spinner(knob, () => true, e => { const r = knob.getBoundingClientRect(); return Math.atan2(e.clientY - r.top - r.height / 2, e.clientX - r.left - r.width / 2); });
let edge = 0, y0 = 0;
spinner(canvas, e => { if (e.button || hit(e)?.id !== 'crank') return false; ctl.enabled = false; const d = new THREE.Vector3(); cam.getWorldDirection(d); edge = Math.abs(d.x) < .4 ? 0 : d.x > 0 ? 1 : -1; y0 = e.clientY; return true; },
  e => { if (!edge) return (y0 - e.clientY) / 55; const c = model.crank.getWorldPosition(new THREE.Vector3()); c.x += 4.6; c.project(cam); const r = canvas.getBoundingClientRect(), a = Math.atan2(e.clientY - r.top - (1 - c.y) / 2 * r.height, e.clientX - r.left - (c.x + 1) / 2 * r.width); return edge < 0 ? a : -a; });
canvas.addEventListener('pointerdown', () => { S.cam = null; }); canvas.addEventListener('wheel', () => { S.cam = null; }, { passive: true });

// ---------- pointing at things ----------
const ray = new THREE.Raycaster(), NDC = new THREE.Vector2(), cap = s => s[0].toUpperCase() + s.slice(1);
const TIPS = { crank: 'Drag to turn the crank', a1: null, zodiac: 'Zodiac: 360 degrees in 12 signs', egypt: 'Egyptian calendar: 365 days. Some scholars now argue for a 354-day lunar year here', date: 'Date hand (average Sun)', moon: 'Moon hand. The little ball shows the phase', node: 'Dragon Hand: eclipses can happen when Sun and Moon are near it. This hand is a proposal, not a find', earth: 'Earth, at the centre of the ancient universe', metonic: 'Metonic hand: 235 months in 19 years', saros: 'Saros hand: eclipse months over 18 years', games: 'Games hand: the four-year cycle of athletic games', callippic: 'Callippic hand: 76 years. This dial is lost, and its place is a guess', exeligmos: 'Exeligmos hand: 54 years. Adds 0, 8 or 16 hours to eclipse times', carrier: 'Frame that carries the planet wheels (reconstructed)', pin: 'Pin that works in a slot', frontplate: 'Dial plate', parapegma: 'Star calendar: when stars first rise or set through the year. Dashes mark lost lines', backplate: 'Back plate', case: 'Wooden case', frame: 'Main frame plate' };
function hit(e) { const r = canvas.getBoundingClientRect(); NDC.set((e.clientX - r.left) / r.width * 2 - 1, 1 - (e.clientY - r.top) / r.height * 2); ray.setFromCamera(NDC, cam);
  for (const h of ray.intersectObjects(model.pick, false)) { const m = h.object; let v = true; m.traverseAncestors(p => { v &&= p.visible; }); if (!v || !m.visible || (m.material.userData.a ?? 1) < .5) continue; return { id: m.userData.id, p: h.point }; } return null; }
const tipFor = id => id in GEAR ? `${GEAR[id].N}-tooth wheel. Click for details` : id.startsWith('real-') ? `${cap(id.slice(5))}: where it really was` : id.startsWith('arm-') ? `Slotted arm for ${id === 'arm-sun' ? 'the Sun' : cap(id.slice(4))}` : id in E.PLANETS || id === 'sun' ? `${cap(id)}: ${(z => `${z.deg}° ${z.sign}`)(E.zodiac(st.lon[id]))}` : TIPS[id] || '';
let down = null, hov = 0;
canvas.addEventListener('pointerdown', e => { down = [e.clientX, e.clientY]; $('#tip').hidden = true; });
canvas.addEventListener('pointermove', e => { if (e.buttons || performance.now() - hov < 50) return; hov = performance.now(); const h = hit(e), t = $('#tip'), s = h && tipFor(h.id); canvas.classList.toggle('hot', !!h && (h.id in GEAR || h.id === 'crank')); t.hidden = !s; if (s) { t.textContent = s; t.style.left = Math.min(e.clientX + 14, innerWidth - 290) + 'px'; t.style.top = e.clientY + 16 + 'px'; } });
canvas.addEventListener('pointerleave', () => { $('#tip').hidden = true; });
canvas.addEventListener('click', e => { if (!down || Math.hypot(e.clientX - down[0], e.clientY - down[1]) > 5) return; const h = hit(e); if (h && h.id in GEAR) selectGear(h.id); else if (h?.id in TRAINS && h.id !== 'sun') follow(h.id); else if (h?.id === 'sun') follow('trueSun'); else if (h?.id === 'node') follow('nodes'); else if (h?.id === 'date') follow('sun'); });

// ---------- sound ----------
let ac, noise, lastTick = 0; const audio = () => { if (!ac) { ac = new AudioContext(); noise = ac.createBuffer(1, 1200, ac.sampleRate); const d = noise.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = (Math.random() * 2 - 1) * Math.exp(-i / 130); } return ac; };
function tick(v) { if (!S.soundOn) return; const a = audio(), s = a.createBufferSource(), f = a.createBiquadFilter(), g = a.createGain(); s.buffer = noise; s.playbackRate.value = .8 + Math.random() * .35; f.type = 'bandpass'; f.frequency.value = 2300 + Math.random() * 500; f.Q.value = 2.4; g.gain.value = v; s.connect(f).connect(g).connect(a.destination); s.start(); }
function bell(...hz) { if (!S.soundOn) return; const a = audio(); hz.forEach((h, i) => { for (const [m, v] of [[1, .11], [2.76, .04], [5.4, .015]]) { const o = a.createOscillator(), g = a.createGain(), t = a.currentTime + i * .13; o.frequency.value = h * m; g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(v, t + .005); g.gain.exponentialRampToValueAtTime(.0001, t + 1.5 / Math.sqrt(m)); o.connect(g).connect(a.destination); o.start(t); o.stop(t + 1.6); } }); }
const sb = $('#sound'), showSound = () => { sb.textContent = S.soundOn ? 'Sound on' : 'Sound off'; sb.setAttribute('aria-pressed', S.soundOn); }; sb.onclick = () => { S.soundOn = !S.soundOn; store.set('sound', S.soundOn); showSound(); }; showSound();
let tt; function toast(s, ms = 3200) { const t = $('#toast'); t.textContent = s; t.classList.add('show'); clearTimeout(tt); tt = setTimeout(() => t.classList.remove('show'), ms); }

// ---------- readings ----------
let realAt = -1e9, sky = null, ecl = { cell: null, txt: '' }, painted = 0;
const retro = n => { const d = .002; return mod(E.solve(S.T + d).lon[n] - E.solve(S.T - d).lon[n] + Math.PI, TAU) < Math.PI; };
function nextEclipse() { const c = Math.floor(rd.sar); for (let i = 1; i < 60; i++) { const e = E.SAROS[(c + i) % 223]; if (e.lunar || e.solar) return { i, e }; } }
const kindOf = e => e.lunar && e.solar ? 'Moon and Sun' : e.lunar ? 'Moon' : 'Sun';
function paint(force) {
  const now = performance.now(); if (!force && now - painted < 90) return; painted = now; const moving = S.run || S.tween || Math.abs(S.vel) > .02;
  $('#date').textContent = E.dateLabel(rd.jd); const rows = [], put = (k, v, s = '', w) => rows.push(`<dt>${k}</dt><dd${w ? ' class="warn"' : ''}>${v}${s ? `<small>${s}</small>` : ''}</dd>`), cut = () => rows.push('<div class="cut"></div>');
  const useReal = $('#real').checked; if (useReal && (force || Math.abs(rd.jd - realAt) > .2) ) { sky = realSky(rd.jd); realAt = rd.jd; } if (!useReal) sky = null; model.setReal(sky);
  const pos = (n, l) => { const z = E.zodiac(st.lon[n]), er = sky ? Math.round(mod(st.lon[n] / E.RAD - sky[n] + 180, 360) - 180) : null; put(l, `${z.deg}° ${z.sign}${n in E.PLANETS && retro(n) ? ' ↺' : ''}`, sky ? (er ? `${Math.abs(er)}° ${er > 0 ? 'ahead of' : 'behind'} the real sky` : 'matches the real sky') : ''); };
  pos('sun', 'Sun'); pos('moon', 'Moon'); put('Phase', E.phaseName(rd.phase)); for (const n of ['mercury', 'venus', 'mars', 'jupiter', 'saturn']) pos(n, cap(n)); cut();
  const m = rd.egypt; put('Egyptian', `${m.day} ${E.EGYPTIAN[m.month][0]}`); put('Corinthian', E.CORINTHIAN[rd.metCell.m][0], `year ${rd.metCell.y} of 19`); put('Games', E.GAMES[rd.games].join(', '), `year ${rd.games + 1} of 4`);
  const e = rd.sarosCell, c = Math.floor(rd.months); if (e.lunar || e.solar) {
    if (ecl.cell !== c && !moving) { const a = E.JD0 + c * E.SYNODIC, r = eclipsesBetween(a + 3, a + E.SYNODIC - 1), L = r.lunar, Q = r.solar; ecl = { cell: c, txt: [e.lunar && (L ? `Real sky: ${L.kind} lunar eclipse on ${E.dateLabel(L.jd)}` : 'Real sky: no lunar eclipse'), e.solar && (Q ? `Real sky: ${Q.kind} solar eclipse on ${E.dateLabel(Q.jd)}, somewhere on Earth` : 'Real sky: no solar eclipse')].filter(Boolean).join('. ') }; }
    put('Eclipse', `Possible this month: ${kindOf(e)}`, ecl.cell === c ? ecl.txt : '', true); } else { const n = nextEclipse(); put('Eclipse', 'None expected', `next sign in ${n.i} month${n.i > 1 ? 's' : ''}: ${kindOf(n.e)}`); }
  $('#rd').innerHTML = rows.join(''); knob.setAttribute('aria-valuetext', E.dateLabel(rd.jd));
}

// ---------- challenges ----------
const Q = [
  ['year', 'Turn one whole year', 'Take the date hand once round the dial from wherever you start.'],
  ['full', 'Catch a Full Moon', 'Stop the machine when the little ball on the front is all white.'],
  ['eclipse', 'Predict an eclipse', 'Stop in a month marked Σ (Moon) or Η (Sun) on the lower back dial.'],
  ['olympia', 'Get to the Olympics on time', 'Stop in July or August of a year when the Games dial says Olympia.'],
  ['retro', 'Send Mars backwards', 'Stop while Mars is in retrograde, marked ↺. It happens about every two years.'],
  ['evening', 'Find the brightest evening star', 'Stop with Venus more than 45° ahead of the Sun.'],
  ['line', 'Line up the planets', 'Stop with all five planets inside a 40° slice of the zodiac.'],
  ['metonic', 'Finish the 19-year calendar', 'Run forward at least ten years, until the top back hand reaches the end of its spiral and jumps home.'],
  ['pin', 'Find the pin and slot', 'Click one of the two wheels that make the Moon speed up and slow down.'],
  ['survivors', 'See what the divers found', 'Show only the gears that survived the shipwreck.']];
const done = new Set(store.get('quests', [])), qn = () => { $('#qn').textContent = `${done.size}/${Q.length}`; }; qn();
function quest(id) { if (done.has(id)) return; done.add(id); store.set('quests', [...done]); qn(); toast(`Challenge done: ${Q.find(q => q[0] === id)[1]}`, 4000); bell(660, 880, 1320); if (sheet === 'quests') openSheet('quests'); }
let restSince = 0, lo = 0, hi = 0, acted = false, quiet = 0, prev = { cell: null, met: 0 };
function watch(now, moving) {
  if (sheet === 'tour') { lo = hi = S.T; acted = false; prev = { cell: Math.floor(rd.months), met: rd.met }; return; } // the tour does not win challenges for you
  if (moving) { restSince = 0; acted = true; if (S.tween) { lo = hi = S.T; } else { lo = Math.min(lo, S.T); hi = Math.max(hi, S.T); if (hi - lo >= 1) quest('year'); } }
  if (!S.tween && now > quiet && prev.met > 225 && rd.met < 10 && hi - lo > 10) quest('metonic'); prev.met = rd.met;
  if (!moving && acted) { restSince ||= now; if (now - restSince > 700) { acted = false; const L = st.lon, d = (a, b) => mod(L[a] - L[b] + Math.PI, TAU) - Math.PI, e = rd.sarosCell;
    if (Math.abs(rd.phase - Math.PI) < .12) quest('full'); if (e.lunar || e.solar) quest('eclipse'); const D = E.dateFromJd(rd.jd); if (rd.games === 0 && (D.m === 7 || D.m === 8)) quest('olympia'); if (retro('mars')) quest('retro'); if (d('venus', 'sun') > 45.5 * E.RAD) quest('evening');
    const p = Object.keys(E.PLANETS).map(n => mod(L[n], TAU)).sort((a, b) => a - b); let gap = p[0] + TAU - p[4]; for (let i = 1; i < 5; i++) gap = Math.max(gap, p[i] - p[i - 1]); if (TAU - gap < 40 * E.RAD) quest('line'); } }
  const c = Math.floor(rd.months); if (c !== prev.cell) { const e = rd.sarosCell; if (prev.cell !== null && now > quiet && moving && (e.lunar || e.solar)) { const slow = Math.abs(c - prev.cell) === 1 && (S.run ? speedDays() < 45 : Math.abs(S.vel) < .25); if (slow) { bell(e.lunar ? 392 : 523); toast(`Eclipse month: ${kindOf(e)}`, 1800); } } prev.cell = c; }
}

// ---------- tour ----------
const TOUR = [
  ['A computer from the age of Archimedes', 'Greek sponge divers found this bronze machine in a Roman-era shipwreck near the island of Antikythera in 1901. It is more than 2,000 years old. Turn the handle and it works out the sky.', () => { setView('front'); fly([24, 11, 54], [0, -1, 2]); }],
  ['The front: the whole cosmos', 'Earth sits in the middle. Around it go the Moon, Mercury, Venus, the Sun, Mars, Jupiter and Saturn. Read them against the zodiac ring. The outer ring is the 365-day Egyptian calendar.', () => { setView('front'); fly([0, 0, 33], [0, 0, 5]); run(1); $('#speed').value = .4; showSpeed(); }],
  ['Watch the planets turn back', 'Follow the red stone. Every two years or so Mars stops, runs backwards, then carries on. The Greeks saw this in the sky and built it in bronze.', () => { setView('front'); fly([0, 0, 28], [0, 0, 5]); run(1); $('#speed').value = .52; showSpeed(); }],
  ['The back, above: a calendar', 'The upper spiral holds 235 months, which is almost exactly 19 years. The small dial on the right says which athletic games are due, the Olympics included.', () => { setView('back'); fly([0, 7.7, -37], [0, 7.7, -4]); run(1); $('#speed').value = .5; showSpeed(); }],
  ['The back, below: eclipses', 'Eclipses repeat after 223 months. Months marked Σ warn of an eclipse of the Moon and Η of the Sun. In its first 18 years this copy flags all 29 real partial and total eclipses of the Moon.', () => { setView('back'); fly([0, -7.7, -37], [0, -7.7, -4]); run(1); $('#speed').value = .42; showSpeed(); }],
  ['Inside the box', 'Everything is driven by one great wheel with 223 teeth. The bright wheels lead to the Moon hand. Multiply the tooth counts and you get 254 trips round the zodiac in 19 years.', () => { setView('apart'); follow('moon', true); fly([-46, 14, -40], [0, 0, -3]); run(1); $('#speed').value = .3; showSpeed(); }],
  ['The cleverest part', 'Two wheels sit on axles just 1.1 mm apart, joined by a pin in a slot. That tiny offset makes the Moon speed up and slow down each month, as the real one does.', () => { setCase('open'); setExplode(.62); follow(null, true); S.sel = 'k2'; look(); fly([-3, 10, -30], [1.6, 2.4, -5]); run(1); $('#speed').value = .2; showSpeed(); }],
  ['Now it is yours', 'Drag the crank, throw it and let it coast, pull the machine apart, or try the challenges.', () => { run(0); S.sel = null; look(); setView('front'); fly([24, 11, 54], [0, -1, 2]); }]];
const ABOUT = `<h2>About this model</h2><p>Every hand you see is driven by the tooth counts of the wheels behind it. Nothing is faked with a clock.</p>
<h3>What survives or is well supported</h3><p>The gears that survived and the back dials follow the published research (Freeth and others, 2006 and 2008). All 18 eclipse signs that survive on the fragments match this dial, and the lost ones follow the rule in Freeth 2014. The front scales use the measured sizes. The star calendar follows Bitsakis and Jones 2016, with dashes for lost lines and some restored wording. Starting dates follow Jones 2020.</p>
<h3>What is a proposal</h3><p>All of the planet gearing at the front is lost. This follows the 2021 University College London proposal (Freeth and others). The last wheels for Mars, Jupiter and Saturn are chosen here to match its periods. The Dragon Hand, the Callippic dial and most of the planet stones are also proposals.</p>
<h3>Where scholars disagree</h3><p><b>Planets:</b> shown here as rings with small stones. Bitsakis and Jones read the inscriptions as small spheres on separate pointers.</p>
<p><b>Calendar ring:</b> shown with the 365-day Egyptian year, whose month names survive. Studies of the holes beneath it, including one from Glasgow in 2024, favour a 354-day lunar year.</p>
<p><b>Starting date:</b> 205 BC here. Voulgaris and others argue for 178 BC.</p>
<p><b>Did it run smoothly?</b> A 2025 study found that errors as large as those measured in the corroded gears would have jammed it. The original may have been more exact. This model turns perfectly.</p>
<h3>What is simplified</h3><p>The case shape, the crank handle, the Moon phase gearing, the front supports, the spacing of layers and some wheel positions. The two inscribed cover plates, the eclipse hours and the small text around the eclipse dial are left out.</p>
<h3>How far off is it?</h3><p>Over its first 19 years the Sun stays within half a degree and the Moon within three. Mars can be 36° off, which is a limit of the ancient theory. Tick “Mark the real sky” to compare.</p>
<h3>Keys</h3><p>Space: run or stop. Left and right: one day. Shift with left or right: one month. 1 to 4: views. H: hide the panels. ${/Mac/.test(navigator.platform) ? 'Control Command F' : 'F11'}: full screen. Esc: close.</p>
<p class="facts">Built with three.js and Astronomy Engine.</p>`;
let sheet = null, step = 0;
function openSheet(k) { sheet = k; const s = $('#sheet'); s.hidden = !k; if (!k) return; info(null); const x = '<button class="x" aria-label="Close">×</button>';
  if (k === 'about') s.innerHTML = ABOUT + x; if (k === 'quests') s.innerHTML = `<h2>Challenges</h2><ol>${Q.map(q => `<li class="${done.has(q[0]) ? 'done' : ''}"><strong>${q[1]}</strong><small>${signs(q[2])}</small></li>`).join('')}</ol><div class="nav"><button id="rq">Start over</button></div>` + x;
  if (k === 'tour') { const t = TOUR[step]; s.innerHTML = `<h2>${t[0]}</h2><p id="tt">${signs(t[1])}</p><div class="nav">${step ? '<button id="pv">Back</button>' : ''}<button class="prime" id="nx">${step < TOUR.length - 1 ? 'Next' : 'Finish'}</button><span>${step + 1} of ${TOUR.length}</span></div>` + x; info(null); if (S.train) follow(null); S.sel = null; look(); t[2](); $('#nx').onclick = () => { if (++step >= TOUR.length) { step = 0; openSheet(null); } else openSheet('tour'); }; if ($('#pv')) $('#pv').onclick = () => { step--; openSheet('tour'); }; }
  if ($('#rq')) $('#rq').onclick = () => { done.clear(); store.set('quests', []); qn(); lo = hi = S.T; openSheet('quests'); };
  s.querySelector('.x').onclick = () => openSheet(null); s.scrollTop = 0; }
function relabel() { if (sheet === 'quests') openSheet('quests'); else if (sheet === 'tour') $('#tt').textContent = signs(TOUR[step][1]); } // keep the tour where it is
for (const b of document.querySelectorAll('[data-open]')) b.onclick = () => { if (b.dataset.open === 'tour') step = 0; openSheet(sheet === b.dataset.open ? null : b.dataset.open); };
const full = () => window.hostFullscreen ? window.hostFullscreen() : document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen().catch(() => {}); $('#full').onclick = full;
addEventListener('keydown', e => { if (e.target.matches('#jy,select') && e.key !== 'F11') return; const slider = e.target.matches('input[type=range]'); const k = e.key;
  if (k === ' ' && !e.target.matches('button,input')) { e.preventDefault(); run(S.run ? 0 : 1); } else if ((k === 'ArrowRight' || k === 'ArrowLeft') && !slider) { e.preventDefault(); run(0); S.T = clamp(S.T + (k === 'ArrowRight' ? 1 : -1) * (e.shiftKey ? E.SYNODIC : 1) / YEAR, Tmin, Tmax); acted = true; }
  else if (/^[1-4]$/.test(k)) setView(Object.keys(VIEWS)[k - 1]); else if (k === 'h' || k === 'H') document.body.classList.toggle('clean'); else if (k === 'F11') { e.preventDefault(); full(); } else if (k === 'Escape') { document.body.classList.remove('clean'); openSheet(null); if (S.train) follow(null); S.sel = null; info(null); look(); } });

// ---------- loop ----------
function size() { renderer.setSize(innerWidth, innerHeight, false); cam.aspect = innerWidth / innerHeight; cam.updateProjectionMatrix(); } addEventListener('resize', size); size();
const ease = x => x < .5 ? 4 * x ** 3 : 1 - (-2 * x + 2) ** 3 / 2; let last = performance.now(), slow = 0, frames = 0, prevT = 0, prevSpread = -1;
function frame(now) {
  const dt = Math.min(.05, (now - last) / 1000), raw = now - last; last = now;
  // on slower graphics chips give up sharpness and shadows, before drawing so nothing flickers
  if (!MANUAL && raw < 250 && ++frames > 30) { slow += raw > 30 ? 1 : -1; slow = Math.max(0, slow); if (slow > 60) { slow = 0; frames = 0; if (ratio > 1) { ratio = Math.max(1, ratio * .75); renderer.setPixelRatio(ratio); size(); } else if (key.castShadow) key.castShadow = false; else if (ratio > .65) { ratio *= .85; renderer.setPixelRatio(ratio); size(); } } }
  if (S.tween) { const t = S.tween, x = clamp((now - t.s) / t.ms, 0, 1); S.T = t.a + (t.b - t.a) * ease(x); if (x === 1) S.tween = null; }
  else if (S.run) { S.T = clamp(S.T + S.run * speedDays() * dt / YEAR, Tmin, Tmax); if (S.T === Tmin || S.T === Tmax) run(0); }
  else if (!S.grab && S.vel) { S.T = clamp(S.T + S.vel * dt, Tmin, Tmax); S.vel *= Math.exp(-dt * 1.1); if (Math.abs(S.vel) < .004) S.vel = 0; }
  const moving = S.T !== prevT; if (moving && now - lastTick > 42) { const teeth = Math.abs(S.T - prevT) * 223; if (Math.floor(S.T * 223) !== Math.floor(prevT * 223)) { tick(clamp(.35 - teeth * .02, .1, .35)); lastTick = now; } }
  prevT = S.T; st = E.solve(S.T); rd = E.read(S.T, st); model.update(st, rd); watch(now, moving || S.grab);
  S.explode += (S.explodeTo - S.explode) * (calm ? 1 : 1 - Math.exp(-dt * 5)); if (Math.abs(S.explode - prevSpread) > 1e-4) { prevSpread = S.explode; model.setSpread(1 + S.explode * 4.2); }
  if (S.cam) { const c = S.cam, x = ease(clamp((now - c.s) / c.ms, 0, 1)); ctl.target.lerpVectors(c.t0, c.t1, x); const a = new THREE.Spherical().setFromVector3(c.p0), b = new THREE.Spherical().setFromVector3(c.p1); let d = b.theta - a.theta; d = mod(d + Math.PI, TAU) - Math.PI; cam.position.setFromSpherical(new THREE.Spherical(a.radius + (b.radius - a.radius) * x, a.phi + (b.phi - a.phi) * x, a.theta + d * x)).add(ctl.target); if (x === 1) S.cam = null; }
  ctl.update();
  const side = cam.position.z < 0 ? -1 : 1, ext = 20 + S.explode * 20; key.position.set(26 * side, 46, 34 * side); rim.position.set(-30 * side, 8, -20 * side); const sc = key.shadow.camera; if (sc.right !== ext) { sc.left = sc.bottom = -ext; sc.right = sc.top = ext; sc.near = 5; sc.far = 110; sc.updateProjectionMatrix(); }
  drawKnob(); paint(); renderer.render(scene, cam);
}
setView('front'); S.cam = null; cam.position.set(50, 24, 66); ctl.target.set(0, 0, 2); if (!calm) { S.explode = 1; model.setSpread(5.2); } setCase('closed'); fly([24, 11, 54], [0, -1, 2], 2600); look();
if (!store.get('seen', false)) { store.set('seen', true); openSheet('tour'); }
window.__app = { S, model, cam, ctl, frame, setView, goTo, follow, selectGear, run, openSheet, renderer, get rd() { return rd; }, get st() { return st; }, done };
if (!MANUAL) renderer.setAnimationLoop(frame);
