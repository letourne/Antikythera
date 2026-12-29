import { chromium } from 'playwright-core'; import assert from 'node:assert/strict';
const b = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--no-sandbox'] });
const p = await b.newPage({ viewport: { width: 1280, height: 720 } }); const errs = []; p.on('pageerror', e => errs.push(e.message)); p.on('console', m => { if (m.type() === 'error') errs.push(m.text()); });
await p.addInitScript(() => { let t = 1000; performance.now = () => t; window.__step = (n = 1, ms = 16) => { const A = window.__app, r = A.renderer.render; A.renderer.render = () => {}; for (let i = 0; i < n; i++) { t += ms; A.frame(t); } A.renderer.render = r; }; window.__draw = () => { t += 16; window.__app.frame(t); }; });
await p.goto('file:///root/anti/app/index.html#manual');
const step = (n, ms) => p.evaluate(([n, ms]) => __step(n, ms), [n, ms]), T = () => p.evaluate(() => __app.S.T), ev = f => p.evaluate(f);
assert.ok(await p.isVisible('#sheet'), 'tour opens on first run'); 
for (let i = 0; i < 7; i++) { await p.click('#nx'); await step(120); } assert.ok(await p.evaluate(() => __app.S.T > .1)); await ev(() => __draw()); await p.screenshot({ path: '/tmp/shots/tourend.jpg', type: 'jpeg' }); await p.click('#nx'); assert.ok(!await p.isVisible('#sheet'));
await p.click('#epoch'); await step(250); assert.equal(await T(), 0);
// on-screen crank, one clockwise turn moves time forward 48/223 year
const k = await p.locator('#knob').boundingBox(), cx = k.x + 60, cy = k.y + 60; await p.mouse.move(cx + 40, cy); await p.mouse.down();
for (let i = 1; i <= 24; i++) { await p.mouse.move(cx + 40 * Math.cos(i / 24 * 6.28319), cy + 40 * Math.sin(i / 24 * 6.28319)); await step(1); } await step(20); await p.mouse.up(); const t1 = await T(); assert.ok(Math.abs(t1 - 48 / 223) < .01, 'one turn ' + t1); await step(60); assert.ok(Math.abs(await T() - t1) < .01);
// the 3D crank, from the default front view: drag up = forwards
await ev(() => __app.setView('front')); await step(200); await ev(() => __draw());
const c = await ev(() => { const v = __app.model.crank.getWorldPosition(__app.cam.position.clone()); v.x += 5.2; v.project(__app.cam); return [(v.x + 1) / 2 * innerWidth, (1 - v.y) / 2 * innerHeight]; }), t2 = await T(), cam0 = await ev(() => __app.cam.position.toArray());
await p.mouse.move(c[0], c[1]); await p.mouse.down(); for (let i = 1; i < 20; i++) { await p.mouse.move(c[0], c[1] - i * 6); await step(1); } await step(20); await p.mouse.up(); assert.ok(await T() > t2 + .03, '3D crank'); await step(5); const cam1 = await ev(() => __app.cam.position.toArray()); assert.ok(Math.hypot(...cam0.map((x, i) => x - cam1[i])) < .1, 'camera stays put while cranking');
// drag empty space = orbit
await p.mouse.move(330, 540); await p.mouse.down(); await p.mouse.move(430, 520, { steps: 5 }); await p.mouse.up(); await step(30); assert.ok(Math.hypot(...cam1.map((x, i) => x - 0)) && (await ev(() => __app.cam.position.x)) !== cam1[0]);
// wheel click
await ev(() => __app.setView('gears')); await step(200); await ev(() => __draw());
const g = await ev(() => { const v = __app.model.center('a1'); v.y += .9; v.project(__app.cam); return [(v.x + 1) / 2 * innerWidth, (1 - v.y) / 2 * innerHeight]; }); await p.mouse.move(...g); await p.mouse.click(...g); console.log('clicked:', await p.textContent('#info'));
// dates and challenges
const go = async (y, m, d) => { await p.evaluate(([y, m, d]) => { __app.S.tween = null; }, [y, m, d]); };
await p.fill('#jy', '204'); await p.click('#jump button:not([type])'); await step(300); await step(80); assert.match(await p.textContent('#date'), /1 July 204 BC/); assert.ok(await ev(() => __app.done.has('olympia')));
const find = async (id, f) => { const T = await p.evaluate(f); await p.evaluate(T => { __app.goTo(T); }, T); await step(300); await step(80); const ok = await p.evaluate(id => __app.done.has(id), id); console.log(id, ok); assert.ok(ok, id); };
await find('full', () => 14.6 / 365.25); await ev(() => { __app.setView('front'); __app.S.cam.p1.set(0, 0, 14); }); await step(200); await ev(() => __draw()); await p.screenshot({ path: '/tmp/shots/full.jpg', type: 'jpeg' });
await find('eclipse', () => 45 / 365.25);
for (const id of ['retro', 'evening', 'line']) { await ev(() => __app.goTo(0)); await step(300); const got = await p.evaluate(id => { for (let T = 0; T < 200; T += .02) { __app.S.T = T; __step(1, 16); __step(2, 800); if (__app.done.has(id)) return T; } return null; }, id); console.log(id, got); assert.ok(got !== null, id); }
await ev(() => { __app.goTo(5); document.querySelector('#speed').value = .75; }); await step(400); await ev(() => __app.run(1)); await step(3000); console.log(await ev(() => [...__app.done].join())); assert.ok(await ev(() => __app.done.has('metonic') && __app.done.has('year')));
for (const v of ['english', 'greek', 'english']) { await p.click(`#lang [data-v=${v}]`); await step(3); await ev(() => __draw()); } await p.click('[data-open=quests]'); assert.ok(!(await p.textContent('#sheet')).includes('Σ')); await p.click('#sheet .x');
await p.reload(); await step(5); assert.equal(await p.textContent('#lang .on'), 'English', 'choice is remembered');
await p.click('#stop'); for (const s of ['#old', '#real', '#survivors']) await p.click(s); for (const b of await p.locator('#trains button').all()) { await b.click(); await step(5); } await p.keyboard.press('Escape'); await p.click('#today'); await step(300);
for (const e of [-598.5, 2199]) { await p.evaluate(e => __app.goTo((e + 204) * 1), e); await step(300); } console.log(await p.textContent('#date'));
await p.setViewportSize({ width: 1024, height: 680 }); await ev(() => __app.setView('front')); await step(100); await ev(() => __draw()); await p.screenshot({ path: '/tmp/shots/small.jpg', type: 'jpeg' });
assert.deepEqual(errs, []); console.log('ui ok'); await b.close();
