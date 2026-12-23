/* stress.js: the app under load. Runs the whole app in a browser and checks that nothing throws, shows NaN or undefined, spills off the screen, or loses data:
   every half hour of a day in every workout state; damaged saves; hundreds of random taps on every screen; and a year-long log for speed.
   Run:  PLAYWRIGHT_PATH=... CHROME=... node prototype/test/stress.js        (about a minute)
   BACKUP=<file> also runs the half hours and the taps on a real backup. Keep that file out of the repository: nothing of it is printed. */
'use strict';
const { chromium } = require(process.env.PLAYWRIGHT_PATH || 'playwright');
const fs = require('fs'), path = require('path'), url = 'file://' + path.resolve(__dirname, '..', 'index.html');
let pass = 0, fail = 0; const ok = (c, m) => { if (c) pass++; else { fail++; console.log('FAIL ' + m); } };
const KEY = 'habitsync.proto.v4', BAD = /\bNaN\b|undefined|Infinity|\[object|null (kg|g|kcal|h)\b|Invalid Date/;
let br;
async function page(state, w, h, iso, slow) {
  const c = await br.newContext({ viewport: { width: w || 390, height: h || 844 }, timezoneId: 'Asia/Kolkata', reducedMotion: 'no-preference' }), p = await c.newPage(); p.errs = [];
  p.on('pageerror', e => p.errs.push(e.message)); p.on('console', m => { if (m.type() === 'error' && !/net::ERR|Failed to load/.test(m.text())) p.errs.push(m.text()); }); p.on('dialog', d => d.dismiss());
  await p.addInitScript(t => { let now = t; const R = Date; window.Date = class extends R { constructor(...a) { if (a.length) super(...a); else super(now); } static now() { return now; } }; window.__at = x => { now = x; }; }, new Date(iso || '2026-10-05T12:30:00+05:30').getTime());
  if (state != null) await p.addInitScript(([k, s]) => { if (!localStorage.getItem(k)) localStorage.setItem(k, s); }, [KEY, typeof state === 'string' ? state : JSON.stringify(state)]);
  await p.goto(url); await p.waitForTimeout(slow || 500); return p;
}
/* a made-up owner with n days behind them */
const seed = (p, n) => p.evaluate(n => {
  const E = HS.E; E.reset(); const S = E.S(); S.welcomed = true; S.start = E.keyOffset(-n - 1); S.startW = 84;
  let x = 7; const r = () => (x = (x * 16807) % 2147483647) / 2147483647, F = ['Boiled egg', 'Plain rice', 'Boiled chicken', 'Chapati', 'Dal tadka', 'Curd'];
  for (let i = n; i >= 1; i--) {
    const k = E.keyOffset(-i), q = r(), w = q < .5 ? 'done' : q < .56 ? 'pain' : q < .62 ? 'pass' : q < .7 ? 'lazy' : null, done = {}, items = [];
    ['breakfast', 'lunch', 'dinner'].forEach((m, j) => { if (r() < .75) { done[m] = true; for (let z = 0; z < 3; z++) items.push({ name: F[Math.floor(r() * F.length)], meal: m, g: 60 + Math.floor(r() * 240) }); } });
    S.days[k] = { items, done, skip: {}, water: Math.floor(r() * 3500), weighed: r() < .8, spark: r() < .8, sleep: 5 + Math.round(r() * 8) / 2, hSteps: Math.floor(r() * 14000), hAct: Math.floor(r() * 900), workout: w, sess: w === 'done' ? ['Push', 'Pull', 'Legs'][i % 3] : null, reh: { items: {}, done: r() < .6, knee: Math.floor(r() * 4), checked: true }, at: { weigh: 430, breakfast: 500, lunch: 800, dinner: 1240, start: 600, gym: 680 } };
    if (S.days[k].weighed) S.weights[k] = Math.round((84 - (n - i) * .04 + r() * .8 - .4) * 10) / 10;
  }
  E.save();
}, n);
/* every tab as text, and what is wrong with it */
const look = (p, at, set) => p.evaluate(([at, set]) => {
  window.__at(at); const E = HS.E, U = HS.ui, d = E.day(), out = [];
  if (set) { d.workout = set === 'going' ? null : set === 'open' ? null : set; d.going = null; if (set === 'going') E.startSession(E.planFor() === 'Rest' ? 'Push' : E.planFor()); }
  E.save(); U.closeSheet(); U.clearCele && U.clearCele();
  ['home', 'armory', 'path', 'health', 'stats', 'forge'].forEach(t => { U.tab = t; U.render(); const s = document.querySelector('#screen'); out.push([t, s.textContent, document.documentElement.scrollWidth > innerWidth + 1]); });
  ['ahead', 'muscles'].forEach(a => { U.act[a](); out.push([a, document.querySelector('#sheet').textContent, false]); U.closeSheet(); });
  U.act.trends('works'); out.push(['works', document.querySelector('#sheet').textContent, false]); U.closeSheet();
  const nm = U.nextMove(), wd = HS.widget.data(); out.push(['next', JSON.stringify([nm && nm.title, E.aheadLine(), E.mood().line, wd]), false]);
  return out;
}, [at, set]);
async function halfHours(p, base, sets, label) {
  let n = 0; const bad = [];
  for (let i = 0; i < 48; i++) for (const s of i % 4 === 0 ? sets : [null]) {
    n++; (await look(p, base + i * 18e5, s)).forEach(([t, x, wide]) => { const m = BAD.exec(x); if (m) bad.push(i / 2 + 'h ' + s + ' ' + t + ': …' + (label === 'backup' ? m[0] : x.slice(Math.max(0, m.index - 30), m.index + 20))); if (wide) bad.push(i / 2 + 'h ' + t + ' is wider than the screen'); });
  }
  ok(!bad.length, label + ': ' + n + ' moments of a day, no broken number or wide screen ' + bad.slice(0, 4).join(' | ')); ok(!p.errs.length, label + ': no errors through the day ' + p.errs.slice(0, 3).join(' | '));
}
/* random taps on anything that can be tapped, the same ones every run */
async function monkey(p, n, label) {
  const r = await p.evaluate(async n => {
    let x = 4242; const rnd = () => (x = (x * 16807) % 2147483647) / 2147483647, nap = ms => new Promise(r => setTimeout(r, ms)), NO = /^(reset|rset|importTap|bkRestore|undoRestore|restore|bkShare|bkSave|install|share|hconnect|widgetPush|pin)/, seen = new Set(); let bad = '', taps = 0, stuck = 0;
    for (let i = 0; i < n; i++) {
      const ov = document.querySelector('#ov.on'), sh = document.querySelector('#sheet.on'), root = ov || sh || document;
      let els = [...root.querySelectorAll('[data-a]')].filter(e => e.getClientRects().length && !NO.test(e.dataset.a) && !e.closest('a'));
      if (!ov && !sh && i % 9 === 0) els = [...document.querySelectorAll('.dock [data-a]')];
      if (!els.length) { stuck++; HS.ui.clearCele(); HS.ui.closeSheet(); await nap(20); continue; }
      const e = els[Math.floor(rnd() * els.length)]; seen.add(e.dataset.a.split(':')[0]); e.click(); taps++; await nap(i % 5 ? 0 : 12);
      if (i % 11 === 0) { const inp = document.querySelector('#sheet.on input[type=number],#sheet.on input[type=search],#sheet.on input[type=text]'); if (inp) { inp.value = ['', '-5', '1e9', 'abc', '72.4', '0'][Math.floor(rnd() * 6)]; inp.dispatchEvent(new Event('input', { bubbles: true })); inp.dispatchEvent(new Event('change', { bubbles: true })); } }
      const m = /\bNaN\b|undefined|\[object|Invalid Date/.exec((document.querySelector('#sheet.on') || document.querySelector('#screen')).textContent); if (m && !bad) bad = e.dataset.a + ' → ' + m[0];
    }
    HS.ui.clearCele(); HS.ui.closeSheet(); const E = HS.E, a = E.S().aura, t = E.totals(E.day());
    return { bad, taps, kinds: seen.size, stuck, sane: isFinite(a) && a >= 0 && isFinite(t.k) && t.k >= 0 && Object.values(E.S().weights).every(w => w > 30 && w < 250), saved: JSON.stringify(E.migrate(JSON.parse(localStorage.getItem('habitsync.proto.v4')))).length > 500 };
  }, n);
  ok(!r.bad, label + ': no broken text after a tap ' + r.bad); ok(r.sane && r.saved, label + ': XP, food and weights stay sane and the save still loads'); ok(r.taps > n * .8, label + ': ' + r.taps + ' taps on ' + r.kinds + ' kinds of button'); ok(!p.errs.length, label + ': no errors ' + [...new Set(p.errs)].slice(0, 4).join(' | '));
}
(async () => {
  br = await chromium.launch({ executablePath: process.env.CHROME, args: ['--no-sandbox'] });
  const day = new Date('2026-10-05T05:00:00+05:30').getTime(), sets = ['open', 'going', 'done', 'pain', 'pass', 'lazy'], jobs = [];
  jobs.push((async () => { const p = await page(null); await seed(p, 60); await halfHours(p, day, sets, 'sixty days'); await p.context().close(); })());
  jobs.push((async () => { const p = await page(null, 320, 568); await p.evaluate(() => { HS.E.reset(); HS.E.S().welcomed = true; HS.E.save(); }); await halfHours(p, day, sets, 'first day'); await p.context().close(); })());
  jobs.push((async () => { const p = await page(null, 360, 640); await seed(p, 45); await p.evaluate(() => HS.ui.render()); await monkey(p, 1500, 'random taps'); await p.context().close(); })());
  jobs.push((async () => { const p = await page(null, 390, 844, '2026-10-05T22:40:00+05:30'); await p.evaluate(() => { HS.E.reset(); HS.E.S().welcomed = true; HS.E.save(); HS.ui.render(); }); await monkey(p, 900, 'random taps, late, new user'); await p.context().close(); })());
  /* damaged saves: every top-level field replaced by rubbish, one at a time */
  jobs.push((async () => {
    const p = await page(null); await seed(p, 20);
    const r = await p.evaluate(() => {
      const E = HS.E, U = HS.ui, good = E.backupText ? JSON.parse(E.backupText()).state : E.S(), bad = [], junk = [null, 'x', -1, 1e12, [], {}, { a: { b: 'c' } }, NaN]; let n = 0;
      const run = (o, name) => { n++; try { localStorage.setItem('habitsync.proto.v4', JSON.stringify(o)); const m = E.migrate(JSON.parse(JSON.stringify(o))), S = E.S(); Object.keys(S).forEach(k => delete S[k]); Object.assign(S, m); E.save(); ['home', 'armory', 'path', 'health', 'stats', 'forge'].forEach(t => { U.tab = t; U.render(); if (/\bNaN\b|undefined|\[object/.test(document.querySelector('#screen').textContent)) throw new Error('broken text on ' + t); }); HS.widget.data(); E.tomorrow(); E.works(); } catch (e) { bad.push(name + ': ' + e.message); } };
      Object.keys(good).forEach(k => junk.forEach(j => { if (k === 'v') return; const o = JSON.parse(JSON.stringify(good)); o[k] = j; run(o, k + '=' + JSON.stringify(j)); }));
      const dk = Object.keys(good.days).slice(-1)[0]; Object.keys(good.days[dk]).concat(['at', 'going', 'wake', 'bed', 'hSleepSt', 'hWork', 'acts']).forEach(f => junk.forEach(j => { const o = JSON.parse(JSON.stringify(good)); o.days[dk][f] = j; run(o, 'day.' + f + '=' + JSON.stringify(j)); }));
      Object.keys(good.cfg).forEach(f => junk.forEach(j => { const o = JSON.parse(JSON.stringify(good)); o.cfg[f] = j; run(o, 'cfg.' + f + '=' + JSON.stringify(j)); }));
      return { n, bad: [...new Set(bad)] };
    });
    ok(!r.bad.length, r.n + ' damaged saves all open (' + r.bad.length + ' did not) ' + r.bad.slice(0, 12).join(' | ')); await p.context().close();
  })());
  if (process.env.BACKUP) {
    const st = JSON.parse(fs.readFileSync(process.env.BACKUP, 'utf8')).state;
    jobs.push((async () => { const p = await page(st, 360, 640, '2026-12-22T05:00:00+05:30'); await halfHours(p, new Date('2026-12-22T05:00:00+05:30').getTime(), sets, 'backup'); await p.context().close(); })());
    jobs.push((async () => { const p = await page(st, 390, 844, '2026-12-22T08:00:00+05:30'); await monkey(p, 1500, 'backup taps'); await p.context().close(); })());
  }
  await Promise.all(jobs);
  /* two years of days: a tap still answers at once (alone, so the time is honest) */
  const p = await page(null); await seed(p, 730);
  const t = await p.evaluate(() => { const U = HS.ui, E = HS.E, ms = f => { const a = performance.now(); f(); return performance.now() - a; }, med = f => { const x = []; for (let i = 0; i < 7; i++) x.push(ms(f)); return x.sort((a, b) => a - b)[3]; }; U.tab = 'home'; U.render(); return { water: med(() => E.addWater(250)), draw: med(() => U.render()), path: med(() => { U.tab = 'path'; U.render(); }), size: JSON.stringify(E.S()).length }; });
  ok(t.water < 60 && t.draw < 40 && t.path < 90, 'two years of log: a glass of water takes ' + t.water.toFixed(0) + ' ms, Today ' + t.draw.toFixed(0) + ' ms, Journey ' + t.path.toFixed(0) + ' ms (' + (t.size / 1e6).toFixed(1) + ' MB)');
  console.log('two years: water ' + t.water.toFixed(0) + ' ms, Today ' + t.draw.toFixed(0) + ' ms, Journey ' + t.path.toFixed(0) + ' ms');
  await br.close(); console.log(pass + ' passed, ' + fail + ' failed'); process.exit(fail ? 1 : 0);
})().catch(e => { console.log('FAIL ' + e.stack); process.exit(1); });
