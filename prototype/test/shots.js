/* Screenshots of every tab and the main sheets at three phone sizes, with a mid-game save, plus a fit check for the screens that must not scroll.
   Run: PLAYWRIGHT_PATH=... CHROME=... node prototype/test/shots.js /tmp/shots/
   Prints one JSON line per screen and size: how far the content runs past the space above the dock (over > 0 means it scrolls). */
const { chromium } = require(process.env.PLAYWRIGHT_PATH || 'playwright');
const path = require('path');
const fs = require('fs');
const out = process.argv[2] || '/tmp/shots/';
fs.mkdirSync(out, { recursive: true });
const url = 'file://' + path.resolve(__dirname, '..', 'index.html');
const seedSrc = require('./seed.js').src;
const pin = (iso) => {
  const Real = Date, off = new Real(iso).getTime() - Real.now();
  class Fake extends Real { constructor(...a) { if (a.length === 0) super(Real.now() + off); else super(...a); } static now() { return Real.now() + off; } }
  window.Date = Fake;
};
const SIZES = [[390, 844], [360, 640], [320, 568]];
const SCREENS = [
  ['home', `HS.ui.tab='home';HS.ui.render()`, true],
  ['hunter', `HS.ui.tab='armory';HS.ui.render()`],
  ['journey', `HS.ui.tab='path';HS.ui.render()`, true],
  ['stats', `HS.ui.tab='stats';HS.ui.render()`],
  ['health', `HS.ui.tab='health';HS.ui.render()`],
  ['settings', `HS.ui.tab='forge';HS.ui.render()`],
  ['report', `HS.ui.tab='path';HS.ui.render();HS.ui.reportSheet()`],
  ['gear', `HS.ui.tab='armory';HS.ui.render();HS.ui.gearSheet()`],
  ['realms', `HS.ui.tab='armory';HS.ui.render();HS.ui.act.realms()`],
  ['energy', `HS.ui.tab='home';HS.ui.render();HS.ui.act.energy()`],
  ['meal', `HS.ui.tab='home';HS.ui.render();HS.ui.plateSheet('lunch')`],
  ['mealnew', `HS.ui.tab='home';HS.ui.render();HS.E.day().items=HS.E.day().items.filter(i=>i.meal!=='dinner');HS.ui.plateSheet('dinner')`],
  ['session', `HS.ui.tab='home';HS.ui.render();HS.ui.gymSheet&&HS.ui.gymSheet()`],
  ['ahead', `HS.ui.tab='home';HS.ui.render();HS.ui.act.ahead()`],
  ['training', `HS.ui.tab='home';HS.ui.render();HS.ui.act.trends('training')`],
  ['sounds', `HS.ui.tab='home';HS.ui.render();HS.ui.act.nudgeSound()`],
  ['save', `HS.ui.tab='home';HS.ui.render();HS.ui.act.set_('backup')`],
  ['eggs', `HS.ui.tab='home';HS.ui.render();HS.ui.plateSheet('dinner');HS.ui.act.add('Boiled egg')`],
  ['trends', `HS.ui.tab='home';HS.ui.render();HS.ui.act.trends('steps')`],
  ['works', `HS.ui.tab='home';HS.ui.render();HS.ui.act.trends('works')`],
  ['muscles', `HS.ui.tab='home';HS.ui.render();HS.ui.act.muscles()`],
  ['recovery', `HS.ui.tab='home';HS.ui.render();HS.ui.act.dial('rec')`],
  ['strain', `HS.ui.tab='home';HS.ui.render();HS.ui.act.dial('str')`],
  ['plus', `HS.ui.tab='home';HS.ui.render();HS.ui.act.plus()`],
  ['day', `HS.ui.tab='home';HS.ui.render();HS.ui.act.dayline()`],
  ['coach', `HS.ui.tab='home';HS.ui.render();HS.ui.act.coach()`],
  ['mobility', `HS.ui.tab='home';HS.ui.render();HS.ui.act.mob()`],
  ['jointcheck', `HS.ui.tab='home';HS.ui.render();HS.ui.act.mobCheck()`],
  ['more', `HS.ui.tab='home';HS.ui.render();HS.ui.act.more()`],
  ['foodlink', `HS.ui.tab='home';HS.ui.render();HS.ui.act.foodLink()`],
  ['widgets', `HS.ui.tab='home';HS.ui.render();HS.ui.settingSheet('widgets')`],
  ['quote', `HS.ui.tab='home';HS.ui.render();HS.ui.act.quote()`]
];
(async () => {
  const b = await chromium.launch({ executablePath: process.env.CHROME, args: ['--no-sandbox', '--allow-file-access-from-files'] });
  let errs = 0;
  for (const [w, h] of SIZES) {
    const ctx = await b.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: 2 });
    await ctx.addInitScript(pin, '2026-12-14T13:20:00'); await ctx.addInitScript(() => document.addEventListener('DOMContentLoaded', () => { if (window.HS && HS.ui) HS.ui.quoteMorning = () => false; }));   /* the morning quote would lie over every picture */
    const pg = await ctx.newPage();
    pg.on('pageerror', e => { errs++; console.log('PAGEERR', e.message); });
    await pg.goto(url); await pg.waitForTimeout(700);
    await pg.evaluate(`(${seedSrc})(70)`);
    await pg.evaluate(() => {
      const S = HS.E.S(); S.cfg.name = 'HUNTER'; S.aura = 26000; S.stats = { STR: 97, VIT: 300, AGI: 62, SNS: 118 };
      const d = HS.E.day(); d.weighed = true; d.workout = 'done'; HS.E.persist(); HS.E.checkUnlocks();
      HS.ui.clearCele(); document.getElementById('ov').className = ''; document.getElementById('sys').className = '';
    });
    for (const [name, js, full] of SCREENS) {
      await pg.evaluate(() => { if (HS.ui.sh) HS.ui.closeSheetQuiet(); if (document.querySelector('#qt')) HS.ui.act.qtClose(); HS.ui.clearCele(); document.getElementById('ov').className = ''; });
      await pg.evaluate(js); await pg.waitForTimeout(900);
      for (let i = 0; i < 20 && /^(home|hunter|quote)$/.test(name); i++) { const a = await pg.evaluate(() => HS.knight.stat && HS.knight.on() ? HS.knight.stat() : null); if (!a || a.dis === 0) break; await pg.waitForTimeout(250); }   /* he steps out of the sparks first */
      const fit = await pg.evaluate(() => {
        const sc = document.getElementById('screen'), dock = document.getElementById('dock').getBoundingClientRect();
        let low = 0; sc.querySelectorAll('*').forEach(el => { const r = el.getBoundingClientRect(); if (r.height && r.bottom > low) low = r.bottom; });
        return { sh: sc.scrollHeight, ch: sc.clientHeight, over: sc.scrollHeight - sc.clientHeight, lowest: Math.round(low), dockTop: Math.round(dock.top), wide: document.documentElement.scrollWidth > innerWidth, cut: [...document.querySelectorAll('.td-go b,.td-go small')].filter(e => e.scrollWidth > e.clientWidth + 1).map(e => e.textContent) };
      });
      console.log(JSON.stringify(Object.assign({ screen: name, size: w + 'x' + h }, fit)));
      if (fit.cut.length) { errs++; console.log('CUT the big button on Today cuts its words off: ' + JSON.stringify(fit.cut)); }   /* 0.18: '3 more pillars to light today. Easi…' */
      const snap = async f => { await pg.screenshot({ path: out + f + '.png' }); if (process.env.SHOTLOG) console.log('SHOT ' + f + ' ' + (await pg.screenshot({ type: 'jpeg', quality: 55, scale: 'css' })).toString('base64')); };
      if (!full) await snap(name + '-' + w + 'x' + h);
      else for (let i = 0; i * fit.ch < fit.sh && i < 5; i++) {
        await pg.evaluate(y => { document.getElementById('screen').scrollTop = y; }, i * (fit.ch - 60)); await pg.waitForTimeout(250);
        await snap(name + '-' + w + 'x' + h + '-' + i);
      }
    }
    await ctx.close();
  }
  await b.close();
  console.log(errs ? errs + ' page errors' : 'no page errors');
  process.exit(errs ? 1 : 0);
})();
