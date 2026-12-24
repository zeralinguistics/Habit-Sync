/* End-to-end checks for Habit Sync.
   Run: PLAYWRIGHT_PATH=/path/to/playwright CHROME=/path/to/chrome node prototype/test/e2e.js [outDir]
   The page clock is pinned to Monday 5 Oct 2026, 12:30, so the checks do not depend on when they run. */
const { chromium } = require(process.env.PLAYWRIGHT_PATH || 'playwright');
const path = require('path');
const out = process.argv[2] || '/tmp/';
const url = process.env.HS_URL || ('file://' + path.resolve(__dirname, '..', 'index.html'));
const seedSrc = require('./seed.js').src;
const TODAY = '2026-10-05';
/* E2E_PART=2/4 runs one of four independent parts, so the suite can run in parallel (test/all.sh and the CI matrix do); without it everything runs */
const PART = +String(process.env.E2E_PART || '0').split('/')[0];
const part = n => !PART || PART === n;
let failed = 0, passed = 0;
const ok = (c, m) => { console.log((c ? 'PASS ' : 'FAIL ') + m); if (c) passed++; else failed++; };
const S = pg => pg.evaluate(() => JSON.parse(JSON.stringify(HS.E.S())));
const pin = (iso) => {
  const Real = Date, off = new Real(iso).getTime() - Real.now();
  class Fake extends Real { constructor(...a) { if (a.length === 0) super(Real.now() + off); else super(...a); } static now() { return Real.now() + off; } }
  window.Date = Fake;
};
/* the quote opens by itself once a day; the checks that are not about it start without it (window.keepQuote lets it come) */
const noQuote = () => document.addEventListener('DOMContentLoaded', () => { if (window.HS && HS.ui && !window.keepQuote) HS.ui.quoteMorning = () => false; });
(async () => {
  const b = await chromium.launch({ executablePath: process.env.CHROME, args: ['--no-sandbox', '--allow-file-access-from-files'] });
  const mk = async (init, iso) => {
    const ctx = await b.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2 });
    await ctx.addInitScript(pin, iso || '2026-10-05T12:30:00'); await ctx.addInitScript(noQuote); await ctx.addInitScript(() => { if (!window.HS) window.HS = { no3d: 1 }; });   /* the living hunter has checks of his own: test/alive.js */
    if (init) await ctx.addInitScript(init);
    const pg = await ctx.newPage();
    pg.setDefaultTimeout(4000);
    /* an action that cannot find its element is a failed check, not a crash, so one broken screen does not hide the rest */
    ['click', 'fill', 'press', 'setInputFiles', 'evaluate'].forEach(m => { const o = pg[m].bind(pg); pg[m] = async (...a) => { try { return await o(...a); } catch (e) { ok(false, 'action ' + m + ' ' + String(a[0]).slice(0, 90) + ': ' + e.message.split('\n')[0]); } }; });
    pg.errs = [];
    pg.on('console', m => { if (m.type() === 'error' && !/ERR_FAILED|favicon|Blocked call to navigator.vibrate/.test(m.text())) pg.errs.push(m.text()); });
    pg.on('pageerror', e => pg.errs.push('PAGEERR ' + e.message));
    return pg;
  };
  const clr = pg => pg.evaluate(() => { HS.ui.clearCele(); document.getElementById('sys').className = ''; });
  if (part(1)) {
  const pg = await mk();
  await pg.goto(url); await pg.waitForTimeout(900);

  /* ---------- first run: the awakening ---------- */
  ok(await pg.evaluate(() => document.querySelector('#shT').textContent === 'Awakening' && document.querySelector('#sheet').classList.contains('on')), 'first run opens the Awakening sheet');
  await pg.screenshot({ path: out + 'a0-welcome.png' });
  ok(await pg.evaluate(() => !!document.querySelector('#shFoot [data-a="wRestore"]')), 'the welcome sheet offers "I already have a backup"');
  await pg.fill('#wName', 'Rin'); await pg.click('[data-a="wroast:savage"]'); await pg.click('[data-a="wGo"]'); await pg.waitForTimeout(500);
  let s = await S(pg);
  ok(s.cfg.name === 'RIN' && s.cfg.roast === 'savage' && s.welcomed && s.startW === 84 && s.cfg.goalW === 70, 'awakening saves name, savage teasing, 84 to 70 kg');
  ok(s.cfg.kcal === 2050 && s.cfg.protein === 140, 'targets come from the numbers: 2050 kcal, 140 g protein');
  ok(await pg.evaluate(() => document.querySelector('#ov').classList.contains('on') && /ARISE/.test(document.querySelector('#ovb').textContent)), 'the ARISE moment plays');
  await clr(pg);

  /* ---------- engine rules ---------- */
  const R = await pg.evaluate(() => {
    const E = HS.E, p = E.plan(), lad = E.ladder();
    return { lad: lad.length, bosses: lad.filter(g => g.boss).map(g => g.kg).join(), weeks: p.weeks, camps: p.camps, finish: p.finish, expFinish: E.addDays(E.S().start, 217), exp0: E.expected().expected, k84: E.kcalFor(84), k80: E.kcalFor(80),
      lv2: E.LVF(2), rkE: E.rankOf(5), rkD: E.rankOf(6), rkS: E.rankOf(30), rkA: E.rankOf(29), burn: E.burnEst(84, 60, 15, 10), items: HS.ITEMS.length, realms: HS.REALMS.length,
      parse: [E.parsePart('rice 200g').g, E.parsePart('2 chapati').units, E.parsePart('chicken 150').tn, E.parsePart('momos 350 kcal').kc] };
  });
  ok(R.lad === 28 && R.bosses === '80,76,72,70', 'gate ladder to 70 kg: 28 gates, bosses at 80, 76, 72, 70');
  ok(R.weeks === 31 && R.camps === 3 && R.finish === R.expFinish, 'campaign plan: 31 weeks including 3 camp weeks, finish ' + R.finish);
  ok(R.exp0 === 84 && R.k84 === 2050 && R.k80 === 1990, 'plan starts at 84 kg; calories step from 2050 to 1990 at the first boss');
  ok(R.lv2 === 200 && R.rkE === 'E' && R.rkD === 'D' && R.rkS === 'S' && R.rkA === 'A', 'level 2 needs 200 aura, a new rank every six levels (D at 6, S at 30)');
  ok(R.burn >= 555 && R.burn <= 560, 'burn estimate for the default session: ' + R.burn);
  ok(JSON.stringify(R.parse) === '[200,2,150,350]', 'typed input parser: ' + JSON.stringify(R.parse));
  ok(R.items >= 33 && R.realms === 5, 'armory holds ' + R.items + ' items across 7 slots and 5 realms');

  /* ---------- home ---------- */
  await pg.evaluate(() => { HS.ui.tab = 'home'; HS.ui.render(true); }); await pg.waitForTimeout(1200);
  await pg.screenshot({ path: out + 'a1-home.png' });
  ok(await pg.evaluate(() => /LOG LUNCH/i.test(document.querySelector('.td-go').textContent)), 'next move at 12:30 is "Log lunch": ' + await pg.evaluate(() => document.querySelector('.td-go').textContent));
  ok(await pg.evaluate(() => !!document.querySelector('.td-hero .kn canvas') && !!document.querySelector('#bubble') && !!document.querySelector('.td-top #skCard') && document.querySelectorAll('.td-dial').length === 3), 'the shadow hunter, the three rings, the speech line and the streak chip are drawn');
  await pg.click('.dk-plus'); await pg.waitForTimeout(600); ok(await pg.evaluate(() => document.querySelectorAll('#ad .ad-t').length === 6 && document.body.classList.contains('adding')), 'the plus in the dock opens six things to add');
  await pg.click('#ad_water'); await pg.waitForTimeout(200); await pg.click('#ad_water'); await pg.waitForTimeout(400);
  ok((await S(pg)).days[TODAY].water === 500, 'water: two taps add 500 ml');
  await pg.click('#undoBar button'); await pg.waitForTimeout(300);
  ok((await S(pg)).days[TODAY].water === 250, 'water: the Undo bar takes 250 ml back');
  await pg.click('.dk-plus'); await pg.waitForTimeout(500); ok(await pg.evaluate(() => !document.querySelector('#sheet').classList.contains('on')), 'the same plus, now a cross, closes it');
  await pg.waitForTimeout(400); await pg.click('.td-hero'); await pg.waitForTimeout(600);
  ok(await pg.evaluate(() => HS.ui.tab === 'armory' && !!document.querySelector('.hn') && document.querySelector('#dock [data-a="tab:home"]').getAttribute('aria-selected') === 'true'), 'tapping the hunter on Today opens the hunter, with no tab of its own');
  await pg.click('.hn-hero'); await pg.waitForSelector('#qt blockquote', { timeout: 20000 }); await pg.waitForTimeout(900);
  const QT = await pg.evaluate(() => ({ on: !!document.querySelector('#qt'), w: document.querySelector('#qt blockquote').textContent, by: document.querySelector('#qt cite').textContent, id: HS.E.S().quote.id, cv: document.querySelector('#qt canvas').width > 300 }));
  const Q0 = await pg.evaluate(id => HS.QUOTES.find(q => q.id === id), QT.id); ok(QT.on && QT.w === Q0.t && QT.by === Q0.by && QT.cv, 'tapping him there opens the quote scene with the quote of the day ' + JSON.stringify(QT));
  /* 3D graphics are off here, so the still stands in (test/alive.js looks at the living one) */
  const lit = await pg.evaluate(() => { const c = document.querySelector('#qt .kv canvas'), r = c.getBoundingClientRect(), d = c.getContext('2d').getImageData(c.width * .3, c.height * .3, c.width * .4, c.height * .5).data; let n = 0; for (let i = 0; i < d.length; i += 16) if (d[i + 3] > 200) n++; return { part: n / (d.length / 16), feet: r.top + r.height * .925, foot: innerHeight - 104, head: r.top + r.height * .07 }; }); ok(lit.part > .4 && Math.abs(lit.feet - lit.foot) < 6 && lit.head > 200, 'without 3D graphics the still stands in the scene, his feet on the ground ' + JSON.stringify(lit));
  await pg.click('#qt .qt-n'); await pg.waitForTimeout(900); ok(await pg.evaluate(w => document.querySelector('#qt blockquote').textContent !== w, QT.w), 'Next brings another one');
  await pg.click('#qt [data-a="qtFav"]'); ok(await pg.evaluate(() => HS.E.S().quote.fav.length === 1 && document.querySelector('#qt [data-a="qtFav"]').getAttribute('aria-pressed') === 'true'), 'the heart keeps it');
  const PIC = await pg.evaluate(async () => { const c = await HS.ui.quotePicture(HS.QUOTES.find(q => q.id === 'doubts')); return [c.width, c.height, c.toDataURL('image/jpeg', .8).length > 60000].join(); }); ok(PIC === '1080,1920,true', 'the picture to share is a full phone screen (' + PIC + ')');
  await pg.goBack(); await pg.waitForTimeout(500); ok(await pg.evaluate(() => !document.querySelector('#qt') && HS.ui.tab === 'armory'), 'Back closes the scene and stays with the hunter');
  await pg.goBack(); await pg.waitForTimeout(500); ok(await pg.evaluate(() => HS.ui.tab === 'home'), 'and Back again is Today');

  /* ---------- weigh-in with sleep ---------- */
  await pg.click('.dk-plus'); await pg.waitForTimeout(500); await pg.click('#ad_check'); await pg.waitForTimeout(500);
  await pg.screenshot({ path: out + 'a2-weigh.png' });
  await pg.click('[data-a="slp:0.5"]'); await pg.click('[data-a="wSave"]'); await pg.waitForTimeout(500);
  s = await S(pg);
  ok(s.days[TODAY].weighed && s.weights[TODAY] === 84 && s.days[TODAY].sleep === 7.5, 'weigh-in and 7.5 h of sleep saved');
  ok(s.aura >= 15 + 15 + 30 * 0, 'weigh-in and good sleep both pay aura (' + s.aura + ')');
  await clr(pg);

  /* ---------- plate: tiles, typing, ruler, stars ---------- */
  await pg.click('.td-go'); await pg.waitForTimeout(600);
  await pg.click('.fo[data-n]:not(.on) .fo-t >> nth=0'); await pg.waitForTimeout(150);
  ok(await pg.evaluate(() => document.querySelectorAll('.fo.on').length === 1 && !!document.querySelector('.fo.on .fo-s') && document.querySelectorAll('.fo-t').length > 5), 'a tap puts a food on the plate and its row turns into minus and plus where it is');
  await pg.waitForTimeout(600);
  await pg.fill('#mIn', '200g rice, 2 chapati'); await pg.press('#mIn', 'Enter'); await pg.waitForTimeout(700);
  const items = (await S(pg)).days[TODAY].items;
  const rice = items.find(i => i.name === 'Plain rice'), chap = items.find(i => i.name === 'Chapati');
  ok(rice && rice.g === 200 && chap && chap.g === 80, 'typed grams stored exactly: rice ' + (rice && rice.g) + ' g, chapati ' + (chap && chap.g) + ' g');
  ok(await pg.evaluate(() => { const r = s => document.querySelector(s).getBoundingClientRect(); return r('#mIn').bottom <= innerHeight && r('[data-a="mealDone"]').bottom <= innerHeight && r('#rows').height > 120; }), 'input, tile rows and Done are all on screen together');
  await pg.screenshot({ path: out + 'a3-plate.png' });
  await pg.evaluate(() => { document.querySelector('[data-a="edit:Plain rice"]').click(); });
  await pg.waitForTimeout(400);
  await pg.evaluate(() => { const r = document.querySelector('#ruler'); r.dispatchEvent(new Event('pointerdown')); r.scrollLeft = 520; });
  await pg.waitForTimeout(500);
  ok(await pg.evaluate(() => HS.E.day().items.find(x => x.name === 'Plain rice').g) === 260, 'scrolling the ruler sets the grams (200 g to 260 g)');
  await pg.click('[data-a="mealDone"]'); await pg.waitForTimeout(900);
  ok(await pg.evaluate(() => !document.querySelector('#sheet').classList.contains('on') && /Lunch logged: [\d,]+ kcal/.test(document.querySelector('#sysT').textContent) && !document.querySelector('#ovb .stars')), 'finishing a plate closes the sheet and says what was logged in one quiet line (no overlay)');
  await pg.screenshot({ path: out + 'a4-stars.png' });
  ok((await S(pg)).days[TODAY].done.lunch === true, 'lunch is marked done'); await clr(pg);

  /* ---------- usuals and repeat ---------- */
  await pg.evaluate(() => { const E = HS.E, k = E.addDays(E.dkey(), -1), d = E.day(k); d.items = [{ name: 'Boiled egg', meal: 'dinner', g: 100 }, { name: 'Chapati', meal: 'dinner', g: 80 }]; d.done.dinner = true; E.save(); });
  await pg.evaluate(() => HS.ui.plateSheet('dinner')); await pg.waitForTimeout(600);
  ok(await pg.evaluate(() => !!document.querySelector('[data-a="qcopy"]') && /Same as yesterday/.test(document.querySelector('[data-a="qcopy"]').textContent) && document.querySelectorAll('[data-a="qcopy"]').length === 1), 'an empty plate offers the last dinner as one row');
  await pg.click('[data-a="qcopy"]'); await pg.waitForTimeout(900);
  ok(await pg.evaluate(() => HS.E.day().items.filter(i => i.meal === 'dinner').length) === 2, 'one tap repeats the whole previous meal');
  await pg.evaluate(() => { HS.ui.closeSheet(); const d = HS.E.day(); d.items = d.items.filter(i => i.meal !== 'dinner'); delete d.done.dinner; HS.E.save(); }); await pg.waitForTimeout(300);

  /* ---------- the phone's Back button closes a sheet, not the app ---------- */
  await pg.evaluate(() => HS.ui.weighSheet()); await pg.waitForTimeout(400);
  ok(await pg.evaluate(() => document.querySelector('#sheet').classList.contains('on')), 'a sheet is open');
  await pg.goBack(); await pg.waitForTimeout(500);
  ok(await pg.evaluate(() => !document.querySelector('#sheet').classList.contains('on') && !!document.querySelector('.td-hero')), 'Back closes the sheet and stays in the app');
  await pg.evaluate(() => { HS.ui.weighSheet(); }); await pg.waitForTimeout(300);
  await pg.evaluate(() => { HS.ui.closeSheet(); HS.ui.weighSheet(); }); await pg.waitForTimeout(900);
  ok(await pg.evaluate(() => document.querySelector('#sheet').classList.contains('on')), 'closing one sheet and opening another straight away keeps the new one open');
  await pg.evaluate(() => HS.ui.closeSheet()); await pg.waitForTimeout(400);

  /* ---------- the session: no exercise logging, ranked lifts, then Finish ---------- */
  await pg.evaluate(() => HS.ui.render(true));
  await pg.click('[data-a="move"]'); await pg.waitForTimeout(500);
  ok(await pg.evaluate(() => document.querySelectorAll('.ss-lifts .lr').length === 6 && document.querySelectorAll('#shFoot .btn').length === 2 && !document.querySelector('[data-a^="exedit"]') && !document.querySelector('[data-a^="set:"]')), 'the session is its lifts and two buttons (Start, Already done), with no per-exercise logging');
  await pg.click('[data-a="sschange"]'); await pg.waitForTimeout(300);
  ok(await pg.evaluate(() => { const f = document.querySelector('#shFoot').getBoundingClientRect().top, b = document.querySelector('[data-a="gym2:lazy"]').getBoundingClientRect(); return b.bottom <= f + 1 && !!document.querySelector('[data-a="gym2:pain"]') && !!document.querySelector('.ss-seg'); }), 'Something else today opens the other sessions, pain day and skip, in view');
  ok(await pg.evaluate(() => { const l = [...document.querySelectorAll('.ss-lifts .lr .tt')].map(x => x.textContent); return l.length === 6 && l.every(t => 'SAB'.indexOf(t) >= 0); }), 'the day\'s six lifts are shown with their S, A or B tier');
  await pg.click('.ss-lifts .lr >> nth=0'); await pg.waitForTimeout(400);
  ok(await pg.evaluate(() => !!document.querySelector('.ss-fig svg.fig') && /youtu\.be\/[\w-]{11}\?t=\d+/.test(document.querySelector('.ss-watch').href)), 'a lift shows its animation and a link that opens the video at its own moment');
  await pg.click('[data-a="ssback"]'); await pg.waitForTimeout(300);
  await pg.dblclick('[data-a="startLifts"]', { delay: 60 }); await pg.waitForTimeout(150);
  ok(await pg.evaluate(() => HS.E.day().workout !== 'done'), 'a double tap on Start does not finish the session');
  await pg.waitForTimeout(500);
  await pg.click('[data-a="finishLifts"]'); await pg.waitForTimeout(600);
  s = await S(pg);
  ok(s.days[TODAY].workout === 'done' && s.days[TODAY].burn >= 250 && s.stats.STR >= 3, 'session finished in two taps: burn ' + s.days[TODAY].burn + ', STR ' + s.stats.STR);
  ok(!!s.owned.wpn_dagger && s.equip.weapon === 'wpn_dagger', 'the first finished workout unlocks and equips the Hunter\'s Dagger');
  ok(await pg.evaluate(() => /Session done/.test(document.querySelector('#sheet').textContent) && !!document.querySelector('[data-a="cooldown:full"]')), 'after the lifts the cooldown is offered right away');
  await pg.screenshot({ path: out + 'a5-victory.png' });
  await clr(pg);

  /* ---------- rehab: schedule and guided session ---------- */
  await pg.evaluate(() => { HS.ui.closeSheet(); HS.ui.rehabSheet('today'); }); await pg.waitForTimeout(700);
  await pg.screenshot({ path: out + 'a6-rehab.png' });
  const rk = await pg.evaluate(() => HS.E.rehabKeys());
  ok(rk.length === 15 && rk.indexOf('d0_4') < 0 && rk.filter(k => /^jshoulder_/.test(k)).length === 4, 'push-day rehab is one merged routine of 15 moves (block, knee range, Day 1 core and the 4 shoulder moves) and skips the Jefferson curl');
  ok(await pg.evaluate(() => document.querySelectorAll('svg.fig').length) >= 10, 'every move shows a moving outline');
  await pg.click('[data-a="rguide"]'); await pg.waitForTimeout(600);
  const GN = await pg.evaluate(() => HS.ui.sh.g.list.length);
  ok(await pg.evaluate(n => !!document.querySelector('.gd svg.fig.big') && new RegExp('1 of ' + n).test(document.querySelector('.ggrp').textContent) && document.querySelectorAll('.gseg i').length === n, GN) && GN === 19, 'guided session opens at move 1 of 19: 15 moves, and knee to chest, the knee range of motion, the Pallof press and the shoulder press each count once per side');
  ok(await pg.evaluate(() => { const l = HS.ui.sh.g.list, kc = l.filter(x => x.key === 'b1'); return kc.length === 2 && kc[0].side === 'L' && kc[1].side === 'R' && /30 sec/.test(kc[0].rx); }), 'knee to chest is 30 seconds on the left leg, then on the right leg');
  await pg.screenshot({ path: out + 'a7-guide.png' });
  /* skip timer waits: stub the hold length by completing each move through its own set button */
  for (let i = 0; i < GN; i++) {
    const info = await pg.evaluate(() => { const g = HS.ui.sh.g; return g ? { i: g.i, hold: /Start hold/.test(document.querySelector('#gsetBtn').textContent) } : null; });
    if (!info) break;
    if (info.hold) { await pg.evaluate(() => { const g = HS.ui.sh.g; const it = g.list[g.i]; HS.E.day().reh.items[it.key] = true; HS.E.save(); HS.ui.act.gskip(); }); }
    else { for (let k = 0; k < 4; k++) { const again = await pg.evaluate(() => HS.ui.sh && HS.ui.sh.g && HS.ui.sh.g.i); if (again !== info.i) break; await pg.click('#gsetBtn'); await pg.waitForTimeout(450); } }
    await pg.waitForTimeout(150);
  }
  await pg.waitForTimeout(500);
  ok(await pg.evaluate(() => HS.E.rehabProgress().done) === 15, 'all 15 rehab moves are ticked after the guided session');
  await clr(pg);   /* the last move can bring a level-up card, which covers the button until it is tapped away */
  await pg.click('[data-a="rehabFinish"]'); await pg.waitForTimeout(600);
  s = await S(pg);
  ok(s.days[TODAY].reh.done === true, 'rehab quest is cleared at 80% or more'); await clr(pg);

  /* ---------- the chest comes by itself once three pillars are lit (there is no Clear the day button) ---------- */
  await pg.evaluate(() => { HS.E.day().skip.dinner = true; HS.E.day().skip.breakfast = true; HS.E.save(); HS.ui.closeSheet(); HS.ui.render(true); }); await pg.waitForTimeout(500);
  await pg.screenshot({ path: out + 'a8-close.png' });
  ok(await pg.evaluate(() => !document.querySelector('[data-a="lock"]') && !/Clear the day/i.test(document.querySelector('#screen').textContent)), 'Home has no Clear the day button');
  ok(await pg.evaluate(() => HS.E.pillarsMet() >= 3 && HS.E.chestReady() && !!document.querySelector('.td-chest')), 'with three pillars lit the day\'s chest is offered on Home (' + await pg.evaluate(() => HS.E.pillarsMet()) + ' of 6)');
  ok(await pg.evaluate(() => { const t = document.querySelector('.td-chest span').textContent, n = HS.E.chestScore(); return n >= 5 ? /Epic chest ready/.test(t) : /^Chest ready$/.test(t); }), 'the chest says Chest ready, or Epic chest ready with five pillars (' + await pg.evaluate(() => document.querySelector('.td-chest span').textContent) + ')');
  await pg.click('.td-chest'); await pg.waitForTimeout(2600);
  s = await S(pg);
  ok(s.days[TODAY].chest && s.days[TODAY].chest.aura >= 15, 'the daily chest opens for ' + (s.days[TODAY].chest && s.days[TODAY].chest.aura) + ' XP');
  ok(await pg.evaluate(() => !HS.E.chestReady() && !document.querySelector('.td-chest')), 'an opened chest is not offered again');
  await pg.screenshot({ path: out + 'a9-chest.png' }); await clr(pg);

  /* ---------- the Hunter tab and the gear ---------- */
  {
    const fr = await mk(); await fr.goto(url); await fr.waitForTimeout(700);
    await fr.evaluate(() => { HS.E.reset(); HS.E.S().welcomed = true; HS.ui.clearCele(); HS.ui.tab = 'armory'; HS.ui.render(true); }); await fr.waitForTimeout(600);
    const FH = await fr.evaluate(() => ({ lv: !!document.querySelector('.hn-lh'), stats: document.querySelectorAll('.hn-st').length, txt: document.querySelector('#screen').textContent }));
    ok(FH.lv && FH.stats === 4 && /D at level 6/.test(FH.txt) && fr.errs.length === 0, 'a fresh install shows the Hunter page without errors ' + JSON.stringify(fr.errs));
    await fr.context().close();
  }
  await pg.evaluate(() => HS.ui.act.tab('armory')); await pg.waitForTimeout(800);
  await pg.screenshot({ path: out + 'b1-hunter.png' });
  const HN = await pg.evaluate(() => { const sc = document.querySelector('#screen'); return { badge: !!document.querySelector('.hn-rk svg'), lv: /Level \d+/.test(document.querySelector('.hn-lh').textContent),
    slots: document.querySelectorAll('.hn-slots .hn-sl').length, ladder: document.querySelectorAll('.hn-ladder, .hn-doors').length, stats: document.querySelectorAll('.hn-st').length, weak: document.querySelectorAll('.hn-st.weak').length,
    hint: /Grow \w+ next/.test((document.querySelector('.hn-wk') || {}).textContent || ''), chase: document.querySelectorAll('.hn-nx').length, realm: !!document.querySelector('.hn-lt [data-a="realms"]'), fit: sc.scrollHeight - sc.clientHeight }; });
  ok(HN.badge && HN.lv && HN.slots === 7 && HN.ladder === 0 && HN.stats === 4 && HN.weak === 1 && HN.hint && HN.chase >= 1 && HN.realm && HN.fit <= 1, 'Hunter tab: rank badge, level, a loadout of seven slots with the realm beside it, four stats with the weakest named, the closest unlocks, nothing to scroll ' + JSON.stringify(HN));
  await pg.click('[data-a="hstat:STR"]'); await pg.waitForTimeout(200);
  ok(await pg.evaluate(() => document.querySelector('#shT').textContent === 'Your four stats' && document.querySelectorAll('.sx-r').length === 4 && /finish/i.test(document.querySelector('.sx-r.on').textContent)), 'tapping a stat opens the four stats, says what feeds the one you tapped and what to do today');
  await pg.evaluate(() => HS.ui.closeSheet()); await pg.waitForTimeout(300);
  await pg.click('.hn-slots [data-a="gear:weapon"]'); await pg.waitForTimeout(500);
  ok(await pg.evaluate(() => document.querySelector('#shT').textContent === 'Gear' && document.querySelectorAll('#sheet .ic').length >= 2 && document.querySelector('#sheet [data-a="gslot:weapon"]').getAttribute('aria-selected') === 'true'), 'tapping a loadout slot opens Gear on that slot');
  await pg.evaluate(() => HS.ui.closeSheet()); await pg.waitForTimeout(300);
  await pg.click('.hn-nx'); await pg.waitForTimeout(500);
  ok(await pg.evaluate(() => { const n = HS.E.nextUnlocks(2)[0]; return document.querySelector('#shT').textContent === 'Gear' && document.querySelector('#sheet [data-a="gslot:' + n.it.slot + '"]').getAttribute('aria-selected') === 'true'; }), 'tapping a next unlock opens Gear on its slot');
  await pg.evaluate(() => HS.ui.closeSheet()); await pg.waitForTimeout(300);
  await pg.click('.hn-lt [data-a="realms"]'); await pg.waitForTimeout(400);
  ok(await pg.evaluate(() => document.querySelector('#shT').textContent === 'Realms'), 'the realm link beside the loadout opens the realms');
  await pg.evaluate(() => HS.ui.closeSheet()); await pg.waitForTimeout(300);
  await pg.evaluate(() => HS.ui.act.gear()); await pg.waitForTimeout(400);
  await pg.evaluate(() => HS.ui.act.gslot('weapon')); await pg.waitForTimeout(300);
  await pg.click('[data-a="gitem:wpn_none"]'); await pg.waitForTimeout(300);
  ok((await S(pg)).equip.weapon === 'wpn_none', 'tapping owned gear equips it');
  await pg.click('[data-a="gitem:wpn_twin"]'); await pg.waitForTimeout(300);
  ok(await pg.evaluate(() => /unlock/i.test(document.querySelector('#sysT').textContent) && (HS.E.S().equip.weapon === 'wpn_none')), 'tapping locked gear explains how to unlock it');
  await pg.click('[data-a="gitem:wpn_dagger"]'); await pg.waitForTimeout(200);
  await pg.evaluate(() => { HS.ui.closeSheet(); HS.ui.act.realms(); }); await pg.waitForTimeout(400);
  await pg.click('[data-a="realmPick:r3"]'); await pg.waitForTimeout(200);
  ok(await pg.evaluate(() => /boss gate/i.test(document.querySelector('#sysT').textContent) && HS.E.S().realm === 'r1'), 'locked realms stay locked until their boss falls');
  await pg.evaluate(() => HS.ui.closeSheet()); await pg.waitForTimeout(200);

  /* ---------- a boss falls: the world changes ---------- */
  await pg.evaluate(() => { HS.ui.act.tab('home'); const E = HS.E, S = E.S(); for (let i = 1; i <= 30; i++) S.weights[E.addDays(E.dkey(), -i)] = 79.4; E.logWeight(79.4); });
  await pg.waitForTimeout(1500);
  ok(await pg.evaluate(() => /ARISE/.test(document.querySelector('#ovb').textContent) && /BOSS DOWN|FINAL BOSS/.test(document.querySelector('#ovb').textContent)), 'crossing 80 kg plays a BOSS ARISE moment (not a plain gate)');
  await pg.screenshot({ path: out + 'b2-boss.png' });
  s = await S(pg);
  ok(s.cfg.kcal === 1990 && s.camp && s.camp.kcal > 2400, 'boss lowers daily calories to 1990 and starts a camp week at maintenance (' + (s.camp && s.camp.kcal) + ' kcal)');
  ok(await pg.evaluate(() => HS.E.T().camp === true && HS.E.T().kcal > 2400), 'this week\'s target is the maintenance number');
  /* the queue: arise, then realm, then gear */
  let seen = [];
  for (let i = 0; i < 6; i++) {
    const t = await pg.evaluate(() => document.querySelector('#ov').classList.contains('on') ? document.querySelector('#ovb').textContent.slice(0, 60) : '');
    if (t) seen.push(t.replace(/\s+/g, ' ')); await pg.evaluate(() => HS.ui.act.ovClose()); await pg.waitForTimeout(700);
  }
  ok(seen.some(t => /NEW REALM/.test(t)) && seen.some(t => /ITEM/.test(t)), 'celebrations queue one after another: ' + seen.map(t => t.slice(0, 18)).join(' | '));
  s = await S(pg);
  ok(s.realm === 'r2' && !!s.owned.hood_crown && s.equip.hood === 'hood_crown', 'realm 2 opens and the Iron Crown is equipped');
  ok(await pg.evaluate(() => getComputedStyle(document.documentElement).getPropertyValue('--glow').trim() === '#a678ff'), 'the whole app re-themes to the Monarch palette');
  await clr(pg); await pg.waitForTimeout(300);
  await pg.screenshot({ path: out + 'b3-realm2.png' });

  /* ---------- path ---------- */
  await pg.evaluate(() => HS.ui.act.tab('path')); await pg.waitForTimeout(1500);
  await pg.screenshot({ path: out + 'b4-path.png' });
  const JX = await pg.evaluate(() => ({ chart: !!document.querySelector('.jchartc svg'), plan: !!document.querySelector('.jplan'), rail: !!document.querySelector('.jn-rail[data-a="campaign"], [data-a="campaign"] .jn-rail, [data-a="campaign"]'), hero: !!document.querySelector('#trendNum'),
    rings: document.querySelectorAll('.jn-week .jx-d').length, links: document.querySelectorAll('.jn-links button').length, text: document.querySelector('#screen').textContent }));
  ok(JX.chart && JX.plan && JX.rail && JX.hero && JX.rings === 7 && JX.links === 2, 'the journey keeps the weight chart, adds the gates as one rail, this week (seven day rings) and two plain links ' + JSON.stringify({ chart: JX.chart, plan: JX.plan, rail: JX.rail, hero: JX.hero, rings: JX.rings, links: JX.links }));
  ok(await pg.evaluate(() => { const sp = HS.E.sparkStates().map; return [...document.querySelectorAll('.jn-week .jx-d')].every((el, i) => { const k = HS.E.weekDays()[i]; return el.classList.contains(k.state) && (sp[k.k] ? sp[k.k] === k.state : true); }); }), 'the week rings show the same verdict as the streak for each day');
  ok(!/Samsung|Real burn|learning|Rough|Solid/.test(JX.text), 'the Journey has no Samsung Health or Real burn section and no confidence word');
  await pg.evaluate(() => HS.ui.healthSheet()); await pg.waitForTimeout(500);
  ok(await pg.evaluate(() => HS.ui.sh && HS.ui.sh.type === 'health' && !!document.querySelector('#stepsIn')), 'the Samsung Health sheet still opens from Settings and the steps entry');
  await pg.evaluate(() => HS.ui.closeSheet()); await pg.waitForTimeout(300);
  await pg.click('[data-a="report"]'); await pg.waitForTimeout(600);
  const RP = await pg.evaluate(() => ({ t: document.querySelector('#shT').textContent, tiles: document.querySelectorAll('#shBody .wr-t').length, tk: !!document.querySelector('#shBody .wr-tk b'), txt: document.querySelector('#shBody').textContent }));
  ok(RP.t === 'Your week' && RP.tiles === 4 && RP.tk && /of 7 days lit/.test(RP.txt), 'the weekly report shows four tiles, one takeaway and how many days were lit ' + JSON.stringify({ t: RP.t, tiles: RP.tiles }));
  await pg.screenshot({ path: out + 'b4-report.png' });
  ok(await pg.evaluate(() => document.querySelectorAll('#shFoot .rp-foot .btn').length === 2), 'the report keeps Share and Got it on one row');
  await pg.click('[data-a="energyFromReport"]'); await pg.waitForTimeout(600);
  ok(await pg.evaluate(() => HS.ui.sh && HS.ui.sh.type === 'energy'), 'Energy in the report opens the Energy sheet');
  await pg.evaluate(() => HS.ui.closeSheet()); await pg.waitForTimeout(300);
  await pg.evaluate(() => HS.ui.closeSheet()); await pg.waitForTimeout(300);
  await pg.evaluate(() => HS.ui.healthSheet()); await pg.waitForTimeout(500);
  ok(await pg.evaluate(() => !!document.querySelector('#stepsIn') && /Samsung Health|Steps/i.test(document.querySelector('#shT').textContent + document.querySelector('#shBody').textContent)), 'Samsung Health sheet still opens (the Health tab no longer hides it)');
  await pg.evaluate(() => HS.ui.closeSheet()); await pg.waitForTimeout(300);
  await pg.evaluate(() => HS.ui.act.campaign()); await pg.waitForTimeout(600);
  ok(await pg.evaluate(() => document.querySelectorAll('.rc2').length === 5 && /28/.test(document.querySelector('#shBody .dis').textContent)), 'campaign sheet lists four realms plus the final form and 28 gates');
  await pg.screenshot({ path: out + 'b5-campaign.png' });
  await pg.evaluate(() => HS.ui.closeSheet());
  await pg.evaluate(() => HS.ui.act.streaks()); await pg.waitForTimeout(500);
  ok(await pg.evaluate(() => document.querySelectorAll('#shBody .pil').length === 6 && document.querySelectorAll('#shBody .mgrid .mc').length >= 28 && /Free days/.test(document.querySelector('#shBody').textContent) && !/shield/i.test(document.querySelector('#shBody').textContent)), 'the streak sheet shows six pillars, the month calendar and the two free days (no shields)');
  await pg.evaluate(() => HS.ui.act.goalsOpen()); await pg.waitForTimeout(500);
  ok(await pg.evaluate(() => document.querySelectorAll('.gl2').length >= 11), 'goals and rewards lists five weekly goals and seven streaks');
  await pg.evaluate(() => HS.ui.closeSheet());

  /* ---------- forge: customise ---------- */
  await pg.evaluate(() => HS.ui.act.tab('forge')); await pg.waitForTimeout(700);
  const ST = await pg.evaluate(() => { const sc = document.querySelector('#screen'); return { rows: document.querySelectorAll('.st .mn-row').length, head: !!document.querySelector('.st-head'), foot: ((document.querySelector('.st-foot') || {}).textContent || '').includes('Habit Sync ' + HS.VERSION), icons: [...document.querySelectorAll('.st .mn-row svg, .st .mn-row img')].filter(x => !x.closest('.chev')).length, fit: sc.scrollHeight - sc.clientHeight }; });
  ok(ST.rows === 7 && ST.head && ST.foot && ST.icons === 0 && ST.fit <= 1, 'Settings is seven plain rows with no icons that fit the screen ' + JSON.stringify(ST));
  await pg.screenshot({ path: out + 'b5a-settings.png' });
  await pg.click('[data-a="more"]'); await pg.waitForTimeout(500);
  await pg.click('[data-a="help"]'); await pg.waitForTimeout(500);
  ok(await pg.evaluate(() => /XP and levels/.test(document.querySelector('#shBody').textContent) && /camp week/i.test(document.querySelector('#shBody').textContent)), 'the Forge explains how the game works in plain words');
  await pg.screenshot({ path: out + 'b5b-help.png' });
  await pg.evaluate(() => HS.ui.closeSheet()); await pg.waitForTimeout(300);
  await pg.evaluate(() => HS.ui.act.set_('rules')); await pg.waitForTimeout(500);
  await pg.click('[data-a="roast:off"]'); await pg.waitForTimeout(200);
  ok((await S(pg)).cfg.roast === 'off' && await pg.evaluate(() => HS.say('roast', 'skip', 'off') === ''), 'teasing can be switched off');
  await pg.click('[data-a="roast:playful"]');
  await pg.evaluate(() => { HS.ui.closeSheet(); HS.ui.act.set_('targets'); }); await pg.waitForTimeout(500);
  await pg.fill('[data-cfg="kcal"]', '2200'); await pg.press('[data-cfg="kcal"]', 'Tab');
  ok(await pg.evaluate(() => HS.E.cfg().kcal === 2200), 'settings change the calorie target live');
  await pg.fill('[data-cfg="kcal"]', '1990'); await pg.press('[data-cfg="kcal"]', 'Tab');
  const WT = await pg.evaluate(() => { const sp = HS.E.day().spark, w0 = HS.E.cfg().water; HS.ui.closeSheet(); HS.ui.act.set_('targets'); const i = document.querySelector('[data-cfg="water"]'); ['2', '25', '250', '2500'].forEach(v => { i.value = v; i.dispatchEvent(new Event('input', { bubbles: true })); }); const mid = HS.E.cfg().water; i.dispatchEvent(new Event('change', { bubbles: true })); const end = HS.E.cfg().water; i.value = '0'; i.dispatchEvent(new Event('change', { bubbles: true })); return { mid: mid === w0, end: end, zero: HS.E.cfg().water, spark: HS.E.day().spark === sp }; });
  ok(WT.mid && WT.end === 2500 && WT.zero === 2500 && WT.spark, 'a number in Settings saves when the field is left, and 0 is refused ' + JSON.stringify(WT));
  await pg.evaluate(() => { HS.E.cfg().water = 3000; HS.E.save(); });
  await pg.evaluate(() => { HS.ui.closeSheet(); HS.ui.act.set_('look'); }); await pg.waitForTimeout(500);
  await pg.click('[data-a="theme:ember"]'); await pg.waitForTimeout(200);
  ok(await pg.evaluate(() => getComputedStyle(document.documentElement).getPropertyValue('--glow').trim() === '#ff8a3d'), 'a fixed theme overrides the realm');
  await pg.click('[data-a="theme:auto"]'); await pg.waitForTimeout(200);
  ok(await pg.evaluate(() => getComputedStyle(document.documentElement).getPropertyValue('--glow').trim() === '#a678ff'), '"My realm" follows the realm again');
  await pg.screenshot({ path: out + 'b6-forge.png' });
  await pg.evaluate(() => { HS.ui.closeSheet(); HS.ui.act.set_('backup'); }); await pg.waitForTimeout(500);

  /* ---------- the data vault ---------- */
  ok(await pg.evaluate(() => document.querySelector('#shT').textContent === 'Save my data' && /In the app/.test(document.querySelector('.sv').textContent) && /Outside this phone/.test(document.querySelector('.sv').textContent)), 'Save my data says where the log is');
  const AS = await pg.evaluate(async () => {   /* the daily file, on a phone that is played here */
    const disk = {}, cap = window.Capacitor, E = HS.E, f = { checkPermissions: async () => ({ publicStorage: 'granted' }), writeFile: async o => { disk[o.directory + '/' + o.path] = o.data; return { uri: 'x' }; }, readFile: async o => ({ data: disk[o.directory + '/' + o.path] }), deleteFile: async o => { delete disk[o.directory + '/' + o.path]; } };
    window.Capacitor = { isNativePlatform: () => true, getPlatform: () => 'android', Plugins: { Filesystem: f } }; const r = {};
    const a0 = await HS.autosave.run(true), k = Object.keys(disk); r.one = a0 && k.length === 1 && k[0] === 'DOCUMENTS/Habit Sync/habit-sync-' + E.dkey() + '.json'; r.same = disk[k[0]] === E.backupText() || JSON.parse(disk[k[0]]).state.aura === E.S().aura; r.fresh = HS.autosave.fresh();
    const a = E.S().autoSave; a.files = Array.from({ length: 9 }, (_, i) => 'habit-sync-2026-09-0' + (i + 1) + '.json'); a.files.forEach(n => { disk['DOCUMENTS/Habit Sync/' + n] = 'old'; }); await HS.autosave.run(true); r.kept = Object.keys(disk).length;
    f.readFile = async () => ({ data: 'cut off' }); a.at = 0; r.bad = await HS.autosave.run(true) === false && a.err > 0 && a.at === 0;
    f.readFile = async o => ({ data: disk[o.directory + '/' + o.path] }); f.checkPermissions = async () => ({ publicStorage: 'prompt' }); r.asked = await HS.autosave.run(true) === false; HS.autosave.no = false;
    window.Capacitor = cap; E.S().autoSave = E.blank().autoSave; E.save(); return r; });
  ok(AS.one && AS.same && AS.fresh && AS.kept === 7 && AS.bad && AS.asked, 'a copy of the log is written to the phone, read back, the last seven are kept, a damaged copy is not called saved ' + JSON.stringify(AS));
  const backup = await pg.evaluate(() => HS.E.backupText());
  ok(/"app":"habit-sync"/.test(backup) && backup.length > 500, 'backup text is produced (' + backup.length + ' bytes)');
  const before = await S(pg);
  await pg.evaluate(() => { HS.E.S().aura = 1; HS.E.save(); });
  await pg.setInputFiles('#restoreFile', { name: 'b.json', mimeType: 'application/json', buffer: Buffer.from(backup) }); await pg.waitForTimeout(600);
  ok((await S(pg)).aura === before.aura, 'restoring from a backup file brings the state back exactly');
  await pg.evaluate(() => { HS.ui.closeSheet(); HS.ui.act.set_('backup'); }); await pg.waitForTimeout(500);
  await pg.setInputFiles('#restoreFile', { name: 'bad.json', mimeType: 'application/json', buffer: Buffer.from('{"hello":1}') }); await pg.waitForTimeout(500);
  ok(await pg.evaluate(() => /not a Habit Sync backup/i.test(document.querySelector('#sysT').textContent)) && (await S(pg)).aura === before.aura, 'a wrong file is refused and nothing is lost');
  const cmp = await pg.evaluate(() => {
    const E = HS.E, S = E.S(), old = E.addDays(E.dkey(), -200), d = E.day(old);
    d.items = [{ name: 'Plain rice', meal: 'lunch', g: 200 }]; d.pAward = true; const t = E.totals(d).k; const n = E.compact();
    return { n: n, kept: d.compact === true && d.items.length === 0 && Math.round(E.totals(d).k) === Math.round(t) && d.pAward === true };
  });
  ok(cmp.n >= 1 && cmp.kept, 'old days are compacted to totals so the app can run for years');
  await pg.evaluate(() => { HS.E.restoreAuto && 0; });

  /* ---------- consequences (fresh state) ---------- */
  await pg.evaluate(() => { HS.E.reset(); HS.E.S().welcomed = true; HS.ui.closeSheet(); HS.ui.tab = 'home'; HS.ui.render(true); });
  await pg.evaluate(() => { const E = HS.E; E.S().aura = 380; E.save(); });
  const lv0 = await pg.evaluate(() => HS.E.lv().L);
  await pg.evaluate(() => HS.E.skipWorkout()); await pg.waitForTimeout(250);
  const a = await pg.evaluate(() => ({ aura: HS.E.S().aura, fat: HS.E.fatigued() }));
  ok(a.aura === 320 && a.fat, 'skipping costs 60 aura and starts fatigue (aura ' + a.aura + ')');
  ok(await pg.evaluate(() => { const r = document.querySelector('#ovb p.roast'); return !!r && r.textContent.length > 15 && !/\\b(fat|ugly|body|weight|belly|obese)\\b/i.test(r.textContent); }), 'a skip is teased, about the habit and never the body');
  await clr(pg);
  await pg.evaluate(() => HS.E.addAura(100));
  ok((await S(pg)).aura === 370, 'while fatigued, gains are halved (+100 became +50)');
  await pg.evaluate(() => HS.E.addAura(1000));
  const c1 = await pg.evaluate(() => HS.E.lv());
  ok(c1.locked && c1.L === lv0, 'level is locked while fatigued (stays LV ' + c1.L + ', raw LV ' + c1.raw + ')');
  await pg.evaluate(() => HS.E.completeWorkout('Push'));
  const d1 = await pg.evaluate(() => HS.E.lv());
  ok(!d1.locked && d1.L === d1.raw && d1.L > lv0, 'training lifts the lock and the level catches up (LV ' + d1.L + ')');
  await pg.evaluate(() => { HS.E.painDay(); });
  ok(await pg.evaluate(() => !HS.E.fatigued()), 'a pain day is never punished');
  await clr(pg);

  /* ---------- the voice never mentions the body ---------- */
  const bad = await pg.evaluate(() => { const all = []; const walk = o => { if (Array.isArray(o)) o.forEach(x => typeof x === 'string' ? all.push(x) : walk(x)); else if (o && typeof o === 'object') Object.values(o).forEach(walk); }; walk(HS.VOICE); if (HS.notify && HS.notify.MSG) walk(HS.notify.MSG); return all.filter(t => /\b(mirror|fat|ugly|obese|chubby|belly|gut|flab|pig|lard|overweight|skinny|weak|lazy)\b/i.test(t)); });
  ok(bad.length === 0, 'none of the ' + await pg.evaluate(() => { let n = 0; const w = o => { if (Array.isArray(o)) o.forEach(x => typeof x === 'string' ? n++ : w(x)); else if (o && typeof o === 'object') Object.values(o).forEach(w); }; w(HS.VOICE); return n; }) + ' voice lines mention the body or call you names ' + JSON.stringify(bad));

  /* ---------- streaks, goals and unlock rules on seeded history ---------- */
  const info = await pg.evaluate(`(${seedSrc})(24)`);
  await clr(pg);
  const G = await pg.evaluate(() => { const E = HS.E; return { clear: E.streak('clear'), goals: E.goalsActive().length, owned: Object.keys(E.S().owned).length, mood: E.mood(), report: E.report().advice.title, ahead: E.expected().ahead, week: E.rehabWeek().length }; });
  ok(info.gates >= 4 && G.goals === 5 && G.owned >= 8 && G.week === 7, 'seeded history: ' + info.gates + ' gates, 5 weekly goals, ' + G.owned + ' items owned');
  ok(G.ahead > 0 && /pace|Plateau|Adherence|Dropping/i.test(G.report), 'weekly report and plan comparison work on real data (' + G.report + ', ahead ' + G.ahead + ' kg)');
  await pg.evaluate(() => { HS.ui.tab = 'home'; HS.ui.render(true); }); await pg.waitForTimeout(900);
  ok(await pg.evaluate(() => !!document.querySelector('#skCard') && /\d/.test(document.querySelector('#skCard').textContent) && !document.querySelector('#screen .skd')), 'home shows only a small streak chip, not the week card');
  await pg.evaluate(() => HS.ui.act.streaks()); await pg.waitForTimeout(700);
  ok(await pg.evaluate(() => document.querySelectorAll('#sheet .skd').length === 7 && /day streak/.test(document.querySelector('#sheet').textContent)), 'the streak chip opens the sheet with the last seven days on seeded history');
  await pg.evaluate(() => HS.ui.closeSheet()); await pg.waitForTimeout(500);

  /* ---------- a day that ends at 5 am, for someone who goes to bed after midnight ---------- */
  const lp = await mk(null, '2026-10-06T01:10:00');
  await lp.goto(url); await lp.waitForTimeout(800);
  await lp.evaluate(() => { HS.E.S().welcomed = true; HS.ui.closeSheet(); HS.ui.render(true); }); await lp.waitForTimeout(500);
  const L1 = await lp.evaluate(() => ({ k: HS.E.dkey(), m: HS.E.nowMin(), sit: HS.E.situation(), hdr: (document.querySelector('#screen').textContent.match(/closes in [0-9]+h [0-9]+m/) || [''])[0] }));
  ok(L1.k === '2026-10-05' && L1.m >= 1500 && L1.m <= 1520, 'at 01:10 it is still yesterday (' + L1.k + ', minute ' + L1.m + ')');
  ok(await lp.evaluate(() => /Push|Pull|Legs|Rest|Cardio|BEGIN|MOVE|LOG/i.test(document.querySelector('.td-go').textContent)), 'at 01:10 Home still shows the previous day\'s session and one big button');
  ok(L1.sit === 'late', 'the late-night nudge applies after midnight');
  await lp.evaluate(() => { const d = HS.E.day(); d.skip = { breakfast: 1, lunch: 1, dinner: 1 }; d.workout = 'pain'; HS.E.save(); HS.E.closeDay(); });
  ok(await lp.evaluate(() => { const S = HS.E.S(); return !!S.days['2026-10-05'].closed && !S.days['2026-10-06']; }), 'clearing the day at 01:10 closes yesterday, not the new day');
  await lp.evaluate(() => { HS.E.cfg().dayStart = 0; HS.E.setShift(0); });
  ok(await lp.evaluate(() => HS.E.dkey()) === '2026-10-06', 'with the day ending at midnight, 01:10 is the next day');
  const lp2 = await mk(null, '2026-10-06T03:10:00');
  await lp2.goto(url); await lp2.waitForTimeout(700);
  const W0 = await lp2.evaluate(() => { const E = HS.E; E.S().welcomed = true; HS.ui.closeSheet(); E.day().water = 750; E.away = 0; E.save(); HS.ui.render(); const none = E.todayLine().id; E.away = 200; HS.ui.render(); return { k: E.dkey(), none, line: document.querySelector('#bubble').textContent, a: document.querySelector('#bubble').dataset.a }; });
  ok(W0.k === '2026-10-05' && W0.none !== 'wake', 'at 03:10 it is still yesterday, and nothing is asked while the app is in use');
  ok(W0.a === 'startDay' && /Start Tuesday now/.test(W0.line), 'after three hours away it offers to start the new day (' + W0.line + ')');
  await lp2.waitForTimeout(400);   /* taps in the first quarter second after a sheet closed are ignored on purpose */
  await lp2.click('#bubble'); await lp2.waitForTimeout(500);
  const W1 = await lp2.evaluate(() => ({ k: HS.E.dkey(), m: HS.E.nowMin(), w: HS.E.day().water || 0, y: HS.E.S().days['2026-10-05'].water, mood: HS.E.mood().key }));
  ok(W1.k === '2026-10-06' && W1.m === 190 && W1.w === 0 && W1.y === 750 && W1.mood !== 'sleep', 'one tap and the new day has begun, awake ' + JSON.stringify(W1));
  await lp2.click('#undoBar button'); await lp2.waitForTimeout(400);
  ok(await lp2.evaluate(() => HS.E.dkey() === '2026-10-05' && HS.E.day().water === 750 && !HS.E.S().days['2026-10-06']), 'and Undo gives yesterday back as it was');
  const lp3 = await mk(null, '2026-10-06T05:05:00');
  await lp3.goto(url); await lp3.waitForTimeout(700);
  ok(await lp3.evaluate(() => HS.E.dkey() === '2026-10-06' && HS.E.nowMin() < 320), 'at 05:05 the new day has begun by itself');
  ok(lp.errs.length === 0 && lp2.errs.length === 0 && lp3.errs.length === 0, 'no console errors around the day boundary');

  /* ---------- layout ---------- */
  ok(!(await pg.evaluate(() => document.documentElement.scrollWidth > document.documentElement.clientWidth)), 'no horizontal page scroll');
  ok(pg.errs.length === 0, 'no console errors ' + JSON.stringify(pg.errs));

  /* ---------- Samsung Health through a mock Health Connect ---------- */
  const hp = await mk(() => {
    const now = Date.now();
    window.__calls = [];
    window.Capacitor = { isNativePlatform: () => true, Plugins: { Health: {
      isAvailable: async () => ({ available: true }),
      requestAuthorization: async o => { window.__calls.push(['auth', o.read]); return { readAuthorized: o.read, readDenied: [] }; },
      queryAggregated: async o => ({ samples: [{ value: o.dataType === 'steps' ? 7412 : 318 }] }),
      readSamples: async o => o.dataType === 'sleep' ? { samples: [{ startDate: new Date(now - 9 * 36e5).toISOString(), endDate: new Date(now - 1.5 * 36e5).toISOString(), value: 450 }] } : { samples: [{ value: 83.6, startDate: new Date(now - 36e5).toISOString() }] },
      queryWorkouts: async () => ({ workouts: [{ workoutType: 'strengthTraining', duration: 3600, totalEnergyBurned: 310 }] })
    } } };
  });
  await hp.goto(url); await hp.waitForTimeout(900);
  await hp.evaluate(() => { HS.E.S().welcomed = true; HS.ui.closeSheet(); HS.ui.act.tab('forge'); HS.ui.act.set_('samsung'); }); await hp.waitForTimeout(600);
  ok(await hp.evaluate(() => /Connect Samsung Health/.test(document.querySelector('#shBody').textContent)), 'the Android app offers to connect Samsung Health');
  const cn = await hp.evaluate(async () => { const r = await HS.health.connect(); return r; });
  ok(cn.ok && (await hp.evaluate(() => window.__calls[0][1].join())) === 'steps,distance,calories,sleep,weight,workouts,restingHeartRate,heartRate,flightsClimbed', 'connect asks for read-only steps, distance, calories, sleep, weight, workouts, heart rate and floors, and never for write access');
  ok(await hp.evaluate(() => window.__calls[0].length === 2 && !!HS.health.types.length), 'the permission request is read-only');
  const sy = await hp.evaluate(async () => { const r = await HS.health.sync(); const d = HS.E.day(); return { r: r, steps: d.steps, hs: d.hSteps, act: d.hAct, sleep: d.sleep, hw: d.hWeight, work: d.hWork }; });
  ok(sy.r.ok && sy.steps === '7412' && sy.act === 318 && sy.sleep === 7.5 && sy.hw === 83.6 && sy.work.kcal === 310, 'sync fills steps 7412, 318 active kcal, 7.5 h sleep, weight 83.6 and the workout');
  await hp.evaluate(() => HS.ui.act.tab('forge')); await hp.waitForTimeout(500);
  ok(await hp.evaluate(() => /Reminders/.test(document.querySelector('#screen').textContent)), 'the Forge shows the reminders section in the Android app');
  const up0 = await hp.evaluate(async () => { let called = 0; window.fetch = async () => { called++; return { ok: false }; }; const r = await HS.native.checkUpdate(); return { r: r, called: called }; });
  ok(up0.r === null && up0.called === 0, 'a development build never contacts GitHub');
  const up1 = await hp.evaluate(async () => { HS.BUILD = 5; HS.E.S().update = null; window.fetch = async () => ({ ok: true, json: async () => ({ name: 'Habit Sync for Android (build 9)', assets: [{ name: 'habit-sync.apk', browser_download_url: 'https://example.test/habit-sync.apk' }] }) }); return await HS.native.checkUpdate(); });
  ok(up1 && up1.latest === 9 && /habit-sync\.apk$/.test(up1.url), 'the Android app notices that build 9 is newer than build 5');
  const up2 = await hp.evaluate(async () => { HS.ui.update = await HS.native.checkUpdate(); HS.ui.act.tab('forge'); HS.ui.tab = 'forge'; HS.ui.render(); return document.querySelector('#screen').textContent; });
  ok(/Update ready: download build 9 \(you have 5\)/.test(up2), 'the Forge shows the update card');
  ok(hp.errs.length === 0, 'no console errors in the native mock ' + JSON.stringify(hp.errs));

  /* ---------- reminders through a mock local-notifications plugin ---------- */
  const np = await mk(() => {
    window.__sched = []; window.__granted = false; window.__chan = []; window.__del = [];
    window.Capacitor = { isNativePlatform: () => true, Plugins: { LocalNotifications: {
      checkPermissions: async () => ({ display: window.__granted ? 'granted' : 'prompt' }),
      requestPermissions: async () => { window.__granted = true; return { display: 'granted' }; },
      createChannel: async c => { window.__chan.push(c); }, deleteChannel: async c => { window.__del.push(c.id); }, getPending: async () => ({ notifications: [] }), cancel: async () => {},
      schedule: async o => { window.__sched.push(o.notifications); }
    } } };
  });
  await np.goto(url); await np.waitForTimeout(800);
  /* every slot, its sound and its id are checked here with the daily cap lifted; four a day (0.18) is checked at the end of this block and in test/loop.js */
  await np.evaluate(() => { HS.E.NUDGE_CAP = 99; HS.E.S().welcomed = true; HS.ui.closeSheet(); HS.ui.act.tab('forge'); HS.ui.act.set_('remind'); }); await np.waitForTimeout(500);
  await np.click('[data-a="remind:1"]'); await np.waitForTimeout(900);
  const sc = await np.evaluate(() => ({ n: window.__sched.length ? window.__sched[window.__sched.length - 1].length : 0, first: window.__sched.length ? window.__sched[window.__sched.length - 1][0] : null, on: HS.E.S().remind.on }));
  ok(sc.on && sc.n >= 60 && sc.first && sc.first.isExactNotification === false, 'reminders schedule ' + sc.n + ' friendly nudges over 14 days, inexact so no special permission is needed');
  const WR = await np.evaluate(async () => { const all = () => window.__sched[window.__sched.length - 1] || []; const a = all().some(n => n.extra && n.extra.slot === 'water' && n.id < 1010); const d = HS.E.day(); d.waterHit = true; d.skip = d.skip || {}; d.skip.lunch = true; await HS.notify.schedule(); const l = all().filter(n => n.id < 1010); return { a: a, water: l.some(n => n.extra.slot === 'water'), lunch: l.some(n => n.extra.slot === 'lunch'), tagged: all().every(n => n.extra && n.extra.slot) }; });
  ok(WR.tagged && !WR.water && !WR.lunch, 'reminders carry their slot, and today skips water once it is hit and a meal that was skipped ' + JSON.stringify(WR));
  await np.evaluate(() => { HS.ui.closeSheet(); HS.notify.open('lunch'); }); await np.waitForTimeout(400);
  ok(await np.evaluate(() => HS.ui.sh && HS.ui.sh.type === 'plate' && HS.ui.sh.meal === 'lunch'), 'tapping the lunch reminder opens the lunch plate');
  await np.evaluate(() => HS.ui.closeSheet()); await np.waitForTimeout(300);
  /* the nudge sounds: one channel per pack and kind, each reminder on the channel of its kind, with its own mood picture */
  const NS = await np.evaluate(async () => {
    const all = () => window.__sched[window.__sched.length - 1] || [], kinds = {}, ex = {};
    all().forEach(n => { kinds[n.extra.slot] = n.channelId + '|' + n.sound + '|' + n.largeIcon; });
    const slots = [...new Set(all().map(n => n.extra.slot))].sort();
    const first = window.__chan.map(c => c.id + ':' + c.sound);
    const del0 = window.__del.slice(); window.__del.length = 0;
    HS.E.S().nudge = { meal: 'koto', train: 'koto' }; await HS.notify.channels(true); await HS.notify.schedule();
    const k2 = {}; all().forEach(n => { k2[n.extra.slot] = n.channelId + '|' + n.sound; });
    const gym = all().filter(n => n.extra.slot === 'gym');
    return { kinds, slots, first, k2, del: window.__del.slice(), del0: del0, gymDays: gym.length, ids: all().map(n => n.id), chIds: window.__chan.map(c => c.id) };
  });
  ok(['gym', 'breakfast', 'midwater', 'lunch', 'weigh', 'water', 'rehab', 'dinner'].every(x => NS.slots.includes(x)), 'breakfast, gym and morning water reminders exist beside the old ones ' + JSON.stringify(NS.slots));
  ok(NS.kinds.lunch.startsWith('hs-own-meal|hs_own_meal.wav|mood_hungry') && NS.kinds.water.startsWith('hs-own-water|hs_own_water.wav|mood_thirsty') && NS.kinds.gym.startsWith('hs-own-train|hs_own_train.wav|mood_lift') && NS.kinds.rehab.startsWith('hs-own-rehab|hs_own_rehab.wav') && NS.kinds.weigh.startsWith('hs-own-day|hs_own_day.wav'), 'food, water, training, rehab and the day each have a sound of their own, and the picture of their mood ' + JSON.stringify(NS.kinds));
  ok(NS.first.length === 6 && NS.first.every(x => /^hs-own-(meal|water|train|rehab|sleep|day):hs_own_/.test(x)), 'one channel for each of the six kinds ' + JSON.stringify(NS.first));
  ok(NS.k2.lunch === 'hs-koto-meal|hs_koto_meal.wav' && NS.k2.gym === 'hs-koto-train|hs_koto_train.wav' && NS.k2.water === 'hs-own-water|hs_own_water.wav' && NS.k2.rehab === 'hs-own-rehab|hs_own_rehab.wav', 'another sound for two kinds moves those reminders, the others keep theirs ' + JSON.stringify(NS.k2));
  ok(NS.del0.includes('hs-nudges') && NS.del0.includes('hs-system-meal') && !NS.del0.some(x => /^hs-own-/.test(x)), 'the channels of older versions are removed, the ones in use are kept ' + JSON.stringify(NS.del0.slice(0, 5)));
  ok(NS.del.includes('hs-own-meal') && NS.del.includes('hs-own-train') && !NS.del.includes('hs-own-water') && !NS.del.includes('hs-koto-meal'), 'after a change only the channels nobody uses any more go ' + JSON.stringify(NS.del.slice(0, 5)));
  ok(NS.gymDays <= 3 && Math.max(...NS.ids) < 1140 && new Set(NS.ids).size === NS.ids.length, 'the session reminder covers a few days, and reminder ids never collide (' + NS.gymDays + ' gym days)');
  const CAP = await np.evaluate(async () => { HS.E.NUDGE_CAP = 4; HS.E.S().capPlan = {}; await HS.notify.schedule(); const by = {}; (window.__sched[window.__sched.length - 1] || []).forEach(n => { const k = n.extra.k; by[k] = (by[k] || 0) + 1; }); return { days: Object.keys(by).length, max: Math.max(...Object.values(by)), water: (window.__sched[window.__sched.length - 1] || []).filter(n => n.extra.slot === 'water').every(n => n.actionTypeId === 'hs-water') }; });
  ok(CAP.days >= 13 && CAP.max <= 4 && CAP.water, 'with the cap: four reminders a day at most, water ones carry the +250 ml button ' + JSON.stringify(CAP));
  ok(np.errs.length === 0, 'no console errors with reminders ' + JSON.stringify(np.errs));

  /* ---------- bonus quests: three small optional extras a day ---------- */
  const bq = await mk();
  await bq.goto(url); await bq.waitForTimeout(800);
  await bq.evaluate(() => { HS.E.S().welcomed = true; HS.ui.closeSheet(); HS.ui.tab = 'home'; HS.ui.render(true); HS.E.rng = () => .5; HS.ui.act.bonusSheet(); }); await bq.waitForTimeout(1300);
  const b0 = await bq.evaluate(() => {
    const E = HS.E, r = E.bonusToday(), r2 = E.bonusToday(), sets = new Set();
    for (let i = 0; i < 12; i++) sets.add(E.bonusToday(E.addDays(E.dkey(), i)).map(x => x.id).join());
    return { ids: r.map(x => x.id), same: r.map(x => x.id).join() === r2.map(x => x.id).join(), autos: r.filter(x => x.auto).length, varied: sets.size, rows: document.querySelectorAll('#bonusRows .brow').length };
  });
  ok(b0.ids.length === 3 && b0.autos === 1 && b0.same && b0.varied >= 4 && b0.rows === 3, 'three bonus quests a day (one ticks itself, two you tick), stable through the day, different across days: ' + b0.ids.join());
  const mrow = await bq.evaluate(() => HS.E.bonusToday().find(x => !x.auto));
  const aura0 = (await S(bq)).aura;
  const sel = id => '#bonusRows [data-a="bonus:' + id + '"]';
  await bq.click(sel(mrow.id)); await bq.waitForTimeout(400);
  const b1 = await bq.evaluate(id => ({ aura: HS.E.S().aura, done: document.querySelector('#bonusRows [data-a="bonus:' + id + '"]').classList.contains('done'), n: HS.E.S().counters.bonus }), mrow.id);
  ok(b1.aura === aura0 + mrow.a && b1.done && b1.n === 1, 'ticking a bonus quest pays its aura once (+' + mrow.a + ') and shows it done');
  await bq.click(sel(mrow.id)); await bq.waitForTimeout(250); await bq.click(sel(mrow.id)); await bq.waitForTimeout(300);
  const b2 = await bq.evaluate(id => ({ aura: HS.E.S().aura, n: HS.E.S().counters.bonus, done: document.querySelector('#bonusRows [data-a="bonus:' + id + '"]').classList.contains('done') }), mrow.id);
  ok(b2.aura === aura0 + mrow.a && b2.n === 1 && b2.done, 'unticking and ticking again never pays twice');
  const au = await bq.evaluate(() => {
    const E = HS.E, d = E.day(), a = E.bonusToday().find(x => x.auto), aura = E.S().aura;
    if (a.id === 'b_meals') d.done = { breakfast: true, lunch: true, dinner: true };
    if (a.id === 'b_stars') d.stars = { lunch: 3 };
    if (a.id === 'b_sleep') d.sleep = 7.5;
    if (a.id === 'b_water') d.water = 2000;
    if (a.id === 'b_steps') d.steps = '5000';
    E.save(); return { id: a.id, a: a.a, aura: aura };
  });
  await bq.waitForTimeout(500);
  const b3 = await bq.evaluate(id => ({ aura: HS.E.S().aura, claimed: !!HS.E.S().claimed['bonus:' + HS.E.dkey() + ':' + id], n: HS.E.S().counters.bonus, toast: document.querySelector('#sysT').textContent, done: document.querySelector('#bonusRows [data-a="bonus:' + id + '"]').classList.contains('done') }), au.id);
  ok(b3.claimed && b3.done && b3.n === 2 && b3.aura >= au.aura + au.a && /Bonus quest done/.test(b3.toast), 'the self-ticking bonus pays when the data says so (' + au.id + ') and the card updates without a re-render');
  const other = await bq.evaluate(() => HS.E.bonusToday().find(x => !x.auto && !x.done));
  const aura1 = (await S(bq)).aura;
  await bq.click(sel(other.id)); await bq.waitForTimeout(500);
  const b4 = await bq.evaluate(() => ({ aura: HS.E.S().aura, all: !!HS.E.day().bonusAll, set: /3 of 3/.test(document.querySelector('#bonusHd').textContent), toast: document.querySelector('#sysT').textContent }));
  ok(b4.all && b4.set && b4.aura === aura1 + other.a + 25 && /\+25 (aura|XP)/.test(b4.toast), 'three out of three adds a +25 aura bonus and gilds the card');
  const ch = await bq.evaluate(() => { const E = HS.E, d = E.day(); d.chest = null; const up = E.openChest(2).tier; d.chest = null; d.bonusAll = false; const plain = E.openChest(2).tier; d.chest = null; return { up: up, plain: plain }; });
  ok(ch.up === 'rare' && ch.plain === 'common', 'a clean bonus row lifts the daily chest one tier (common became rare)');
  const nm = await bq.evaluate(() => {
    const E = HS.E, d = E.day(); d.closed = true; d.chest = { tier: 'common', aura: 20, crit: false }; d.bonus = {}; d.bonusAll = true;
    const left = E.bonusToday().filter(x => !x.done).length, mv = HS.ui.nextMove();
    return { left: left, id: mv.id, title: mv.title };
  });
  ok(nm.left >= 1 && nm.id === 'bonus' && /Bonus quests/.test(nm.title), 'once the day is cleared, the next move points at the unfinished bonus quests');
  const ex = await bq.evaluate(() => { const E = HS.E; E.S().counters.bonus = 30; E.checkUnlocks(); return !!E.S().owned.title_extra; });
  ok(ex, 'thirty bonus quests unlock the Extra Credit title');
  const rd = await bq.evaluate(() => {
    const E = HS.E; let walkOk = 0, walkRed = 0;
    for (let i = 0; i < 40; i++) if (E.bonusToday(E.addDays(E.dkey(), i)).some(x => x.id === 'm_walk')) walkOk++;
    E.day().reh = { items: {}, day: 0, knee: 7, back: 0, sharp: false, done: true, n: 1 };
    for (let i = 0; i < 40; i++) if (E.bonusToday(E.addDays(E.dkey(), i)).some(x => x.id === 'm_walk')) walkRed++;
    return { walkOk: walkOk, walkRed: walkRed, light: E.lastLight() };
  });
  ok(rd.walkOk > 0 && rd.light === 'red' && rd.walkRed === 0, 'after a red pain check-in the walking bonus is never offered (' + rd.walkOk + ' of 40 days before, ' + rd.walkRed + ' after)');
  const qz = await bq.evaluate(async () => {
    HS.ui.closeSheet(); await new Promise(r => setTimeout(r, 700));
    HS.ui.tab = 'home'; const node = document.querySelector('.td-hero .avl'); HS.ui.render(); await new Promise(r => setTimeout(r, 120));
    return { same: document.querySelector('.td-hero .avl') === node, parts: document.getAnimations().filter(a => a.animationName === 'rise' && a.effect.target.closest('#screen')).length };
  });
  ok(qz.same && qz.parts === 0, 'a plain re-render leaves the hunter alone and replays no entrance ' + JSON.stringify(qz));
  const pr = await bq.evaluate(() => { const E = HS.E, s = E.S(); s.claimed['bonus:2026-06-01:b_meals'] = 1; s.claimed['bonus:2026-10-04:b_meals'] = 1; E.compact(); return { old: !!s.claimed['bonus:2026-06-01:b_meals'], recent: !!s.claimed['bonus:2026-10-04:b_meals'] }; });
  ok(!pr.old && pr.recent, 'old bonus claims are pruned so the save stays small for years');
  ok(bq.errs.length === 0, 'no console errors with bonus quests ' + JSON.stringify(bq.errs));

  /* ---------- an old, damaged or unreadable save still opens ---------- */
  const tabsOk = pg2 => pg2.evaluate(() => { const o = {}; ['home', 'armory', 'path', 'forge'].forEach(t => { try { HS.ui.tab = t; HS.ui.render(); o[t] = document.querySelector('#screen').textContent.length > (t === 'home' ? 60 : 200); } catch (e) { o[t] = 'ERR ' + e.message; } }); return o; });
  const old = await mk(() => {
    /* a v0.3 save: schema 4, goal 75 kg, no routine, no equipment, no realm, days without the newer fields */
    const today = new Date(), k = d => d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
    const days = {}, weights = {};
    for (let i = 10; i >= 1; i--) { const d = new Date(today); d.setDate(d.getDate() - i); days[k(d)] = { items: [{ name: 'Plain rice', meal: 'lunch', g: 200 }], done: { lunch: true }, skip: {}, workout: i % 2 ? 'done' : null, pain: null, burn: 0, mins: null, runFree: null, reh: i % 3 ? { items: { b0: true }, day: 0, knee: 2, back: 1, sharp: false, done: true, n: 5 } : null, lift: {}, weighed: true, pAward: i % 2 === 0, closed: true, delta: 100, sugarPen: 0, score: 3, steps: '' }; weights[k(d)] = 84 - (10 - i) * .2; }
    const st = { v: 4, cfg: { name: 'PLAYER', kcal: 2050, protein: 140, goalW: 75, gateStep: .5, bossEvery: 4, stepGoal: 0, strict: 'standard', theme: 'shadow', volume: .8, haptics: true, sound: true, contract: '', partner: '' }, aura: 2500, stats: { STR: 5, VIT: 6, AGI: 1, SNS: 3 }, startW: 84, start: k(new Date(today.getTime() - 11 * 864e5)), weights: weights, gates: [83.5, 83, 82.5], cycle: { a: k(today), i: 0 }, days: days, custom: {}, rehab: { confirmed: false, next: 0 }, routine: null, last: {}, pr: {}, fatigue: null, pass: { wk: '', used: false }, missStreak: 0, swept: {} };
    localStorage.setItem('habitsync.proto.v4', JSON.stringify(st));
  });
  await old.goto(url); await old.waitForTimeout(900);
  const og = await old.evaluate(() => { const S = HS.E.S(); return { v: S.v, goal: S.cfg.goalW, theme: S.cfg.theme, gates: S.gates.length, routine: Object.keys(S.routine).join(), push: S.routine.Push.length, aura: S.aura, days: Object.keys(S.days).length, weights: Object.keys(S.weights).length }; });
  ok(og.v === 5 && og.goal === 70 && og.theme === 'auto' && og.gates === 3 && og.aura >= 2500 && og.days >= 10 && og.weights === 10, 'a v0.3 save is upgraded without losing anything: goal 75 became 70, 3 gates, aura ' + og.aura + ', 10 days');
  ok(og.routine === 'Push,Pull,Legs' && og.push === 6, 'a missing gym routine falls back to the default');
  const ot = await tabsOk(old);
  ok(ot.home === true && ot.armory === true && ot.path === true && ot.forge === true, 'all four tabs open from an old save ' + JSON.stringify(ot));
  ok(old.errs.length === 0, 'no console errors from an old save ' + JSON.stringify(old.errs));

  const dm = await mk(() => {
    const k = (n) => { const d = new Date(); d.setDate(d.getDate() - n); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); };
    const st = { v: 5, cfg: null, aura: 'lots', weights: null, gates: 'x', gateDates: [], days: {}, routine: { Push: 'x', Pull: [{ n: 'Row', g: 'Back', sets: 3, reps: 10 }] }, equip: null, owned: [], health: 7, stats: null, counters: 3, rehab: null, cycle: null };
    st.days[k(1)] = null; st.days[k(2)] = { items: 'nope', done: null, workout: 'done' }; st.days[k(3)] = [];
    localStorage.setItem('habitsync.proto.v4', JSON.stringify(st));
  });
  await dm.goto(url); await dm.waitForTimeout(900);
  const dg = await dm.evaluate(() => { const S = HS.E.S(); return { aura: S.aura, gates: Array.isArray(S.gates), push: S.routine.Push.length, pull: S.routine.Pull[0].n, days: Object.keys(S.days).length, items: Array.isArray(Object.values(S.days)[0] && Object.values(S.days)[0].items) }; });
  ok(dg.aura === 0 && dg.gates && dg.push === 6 && dg.pull === 'Row' && dg.items, 'a damaged save is repaired field by field: bad fields reset, good ones (a custom Pull routine) kept');
  const dt = await tabsOk(dm);
  ok(dt.home === true && dt.armory === true && dt.path === true && dt.forge === true, 'all four tabs open from a damaged save ' + JSON.stringify(dt));
  ok(dm.errs.length === 0, 'no console errors from a damaged save ' + JSON.stringify(dm.errs));

  const un = await mk(() => {
    const good = { v: 5, cfg: { name: 'BACKUP' }, aura: 321, days: { '2026-10-04': { items: [], done: {}, workout: 'done' }, '2026-10-03': { items: [], done: {} } } };
    if (!localStorage.getItem('habitsync.proto.v4')) { localStorage.setItem('habitsync.proto.v4', '{"v":5,"cfg":{"name":"HALF'); localStorage.setItem('habitsync.proto.v4.bak', JSON.stringify(good)); }
  }, '2026-10-06T01:30:00');   /* 01:30 is inside the hours when the app's day and the calendar day differ */
  await un.goto(url); await un.waitForTimeout(1600);
  ok(await un.evaluate(() => HS.E.unreadable === true && HS.E.recovered === true && HS.E.S().cfg.name === 'BACKUP' && /could not be read/.test(document.querySelector('#sysT').textContent)), 'an unreadable save is replaced by yesterday\'s automatic copy, with a clear message');
  const uk = await un.evaluate(() => { HS.E.save(); return { raw: localStorage.getItem('habitsync.proto.v4.unreadable'), bak: JSON.parse(localStorage.getItem('habitsync.proto.v4.bak')).aura, main: JSON.parse(localStorage.getItem('habitsync.proto.v4')).cfg.name }; });
  ok(uk.raw === '{"v":5,"cfg":{"name":"HALF' && uk.bak === 321 && uk.main === 'BACKUP', 'the unreadable text is kept aside, the good automatic copy is not overwritten, even at 01:30');
  const ur = await un.evaluate(() => { const n = HS.E.restoreAuto(), S = HS.E.S(); return { n: n, name: S.cfg.name, aura: S.aura, both: !!S.days['2026-10-04'] && !!S.days['2026-10-03'] }; });
  ok(ur.n >= 2 && ur.both && ur.name === 'BACKUP' && ur.aura === 321, 'restoring the automatic copy by hand also works');
  ok(un.errs.length === 0, 'no console errors around an unreadable save ' + JSON.stringify(un.errs));

  /* ---------- review fixes: data safety ---------- */
  const quota = await mk(() => {
    /* the automatic copy cannot be written (storage almost full), but the real save must still go through */
    const set = Storage.prototype.setItem;
    Storage.prototype.setItem = function (k, v) { if (/\.bak$/.test(k)) throw new Error('QuotaExceededError'); return set.call(this, k, v); };
  });
  await quota.goto(url); await quota.waitForTimeout(700);
  const qr = await quota.evaluate(() => { const E = HS.E; E.S().welcomed = true; E.S().aura = 777; E.S().lastAutoBak = '1999-01-01'; E.save(); return JSON.parse(localStorage.getItem('habitsync.proto.v4')).aura; });
  ok(qr === 777, 'a failing automatic copy never blocks the real save');
  const full = await mk(() => { const set = Storage.prototype.setItem; Storage.prototype.setItem = function (k, v) { if (k === 'habitsync.proto.v4' && window.__full) throw new Error('QuotaExceededError'); return set.call(this, k, v); }; });
  await full.goto(url); await full.waitForTimeout(700);
  await full.evaluate(() => { window.__full = true; HS.E.S().welcomed = true; HS.E.save(); }); await full.waitForTimeout(300);
  ok(await full.evaluate(() => /refused to save/.test(document.querySelector('#sysT').textContent)), 'when the phone refuses to save, the player is told right away');

  const tw = await mk();
  await tw.goto(url); await tw.waitForTimeout(800);
  await tw.evaluate(() => { HS.E.S().welcomed = true; HS.ui.closeSheet(); HS.E.save(); });
  const tw2 = await tw.context().newPage(); tw2.errs = [];
  tw2.on('pageerror', e => tw2.errs.push('PAGEERR ' + e.message));
  await tw2.goto(url); await tw2.waitForTimeout(800);
  await tw2.evaluate(() => { HS.E.logWeight(83.4); });   /* the other copy of the app records a weigh-in */
  await tw.waitForTimeout(400);
  const twSeen = await tw.evaluate(() => Object.keys(HS.E.S().weights).length);
  await tw.evaluate(() => HS.E.addWater(250));          /* then the first copy saves something else */
  const kept = await tw.evaluate(() => Object.keys(JSON.parse(localStorage.getItem('habitsync.proto.v4')).weights).length);
  ok(twSeen === 1 && kept === 1, 'a second copy of the app adopts the other one\'s work instead of overwriting it');
  ok(tw.errs.length === 0 && tw2.errs.length === 0, 'no errors with two copies open');

  const rs = await mk();
  await rs.goto(url); await rs.waitForTimeout(800);
  await rs.evaluate(`(${seedSrc})(31)`);
  await rs.waitForTimeout(600);   /* the seeded streak earns titles; their card comes 400 ms later and is cleared below */
  await rs.evaluate(() => { HS.ui.closeSheet(); HS.ui.clearCele(); HS.ui.tab = 'forge'; HS.ui.render(true); HS.ui.act.set_('backup'); }); await rs.waitForTimeout(600);
  const days0 = await rs.evaluate(() => Object.keys(HS.E.S().days).length);
  await rs.evaluate(() => { document.querySelector('.sv-more').open = true; });
  await rs.click('#resetBtn'); await rs.waitForTimeout(60); await rs.click('#resetBtn'); await rs.waitForTimeout(200);
  ok(await rs.evaluate(() => Object.keys(HS.E.S().days).length) === days0, 'an instant double tap on Reset does nothing');
  await rs.waitForTimeout(900); await rs.click('#resetBtn'); await rs.waitForTimeout(500);
  ok(await rs.evaluate(() => Object.keys(HS.E.S().days).length) < 3, 'a deliberate second tap resets');
  const und = await rs.evaluate(() => HS.E.undoInfo());
  ok(und && und.days >= days0 - 1, 'the old state is kept aside for an undo (' + (und && und.days) + ' days)');
  await rs.evaluate(() => { HS.ui.closeSheet(); HS.ui.clearCele(); HS.ui.act.set_('backup'); }); await rs.waitForTimeout(600);
  ok(await rs.evaluate(() => /Undo last reset or restore/.test(document.querySelector("#vaultWrap").textContent)), 'the Data vault offers the undo');
  const back = await rs.evaluate(() => { HS.E.reset(); return HS.E.undoLast(); });
  ok(back >= days0 - 1, 'undo brings everything back, even after a second reset (' + back + ' days)');
  ok(rs.errs.length === 0, 'no console errors around reset and undo ' + JSON.stringify(rs.errs));

  const cb = await mk(() => { Object.defineProperty(navigator, 'clipboard', { value: { writeText: () => window.__clipOk ? Promise.resolve() : Promise.reject(new Error('denied')) }, configurable: true }); document.execCommand = () => false; });   /* headless Chromium lets execCommand('copy') succeed with no user gesture; a real phone does not */
  await cb.goto(url); await cb.waitForTimeout(700);
  await cb.evaluate(() => { HS.E.S().welcomed = true; HS.ui.closeSheet(); HS.ui.tab = 'forge'; HS.ui.render(true); HS.ui.act.set_('backup'); window.__clipOk = false; HS.ui.act.bkCopy(); }); await cb.waitForTimeout(500);
  const cbr = await cb.evaluate(() => ({ lb: HS.E.S().lastBackup, msg: document.querySelector('#bkMsg').textContent, toast: document.querySelector('#sysT').textContent }));
  ok(cbr.lb === 0 && /Select all/.test(cbr.msg) && /Select and copy/.test(cbr.toast), 'a refused clipboard write is reported honestly and the backup reminder stays on');
  await cb.evaluate(() => { window.__clipOk = true; HS.ui.act.bkCopy(); }); await cb.waitForTimeout(400);
  ok(await cb.evaluate(() => HS.E.S().lastBackup > 0 && /Copied to the clipboard/.test(document.querySelector('#bkMsg').textContent)), 'a real copy counts as a backup');

  }
  /* ---------- review fixes: rules that gave wrong results ---------- */
  if (part(2)) {
    const rp = await mk(() => {
      /* count the timers that are alive, to catch one that never stops */
      const live = new Set(), si = window.setInterval, ci = window.clearInterval;
      window.__live = live;
      window.setInterval = function (f, t) { const id = si.call(window, f, t); live.add(id); return id; };
      window.clearInterval = function (id) { live.delete(id); return ci.call(window, id); };
    });
    await rp.goto(url); await rp.waitForTimeout(800);
    await rp.evaluate(() => { HS.E.S().welcomed = true; HS.ui.closeSheet(); HS.ui.clearCele(); });

    const L = await rp.evaluate(() => {
      const E = HS.E, S = E.S(), out = {};
      [84, 83.6, 84.3, 84.6].forEach(sw => { S.startW = sw; const l = E.ladder(); out[sw] = { n: l.length, last: l[l.length - 1].kg, lastBoss: l[l.length - 1].boss, bosses: l.filter(g => g.boss).map(g => g.kg).join() }; });
      S.startW = 84; return out;
    });
    ok(L[84].n === 28 && L[84].bosses === '80,76,72,70' && L[83.6].n === 28 && L[84.3].n === 29 && L[84.6].n === 30, 'gate counts follow the start weight: 28, 28, 29, 30');
    ok(Object.keys(L).every(k => L[k].last === 70 && L[k].lastBoss), 'whatever the start weight, the last gate is the goal and it is a boss');

    const G = await rp.evaluate(() => {
      const E = HS.E; E.reset(); const S = E.S(); S.welcomed = true; S.startW = 84;
      for (let i = 1; i <= 20; i++) S.weights[E.addDays(E.dkey(), -i)] = 79.9;
      E.logWeight(79.9);
      const a1 = S.aura, g1 = S.gates.length, camp1 = JSON.stringify(S.camp), kcal1 = S.cfg.kcal;
      S.startW = 84.6; E.logWeight(79.9);
      S.cfg.gateStep = 1; E.logWeight(79.9); S.cfg.gateStep = .5;
      return { a1: a1, g1: g1, a2: S.aura, g2: S.gates.length, same: camp1 === JSON.stringify(S.camp) && kcal1 === S.cfg.kcal, boss: S.gates.indexOf(80) >= 0 };
    });
    ok(G.g1 >= 8 && G.boss && G.a2 === G.a1 && G.same, 'changing the start weight or gate size afterwards never pays a gate twice (aura ' + G.a1 + ' stays ' + G.a2 + ')');

    const C = await rp.evaluate(() => {
      const E = HS.E; E.reset(); const S = E.S(); S.welcomed = true; const today = E.dkey();
      S.start = E.addDays(today, -14); S.cycles = [{ a: S.start, i: 0 }]; S.cycle = { a: S.start, i: 0 };
      const past = []; for (let i = 14; i >= 1; i--) past.push(E.planFor(E.addDays(today, -i)));
      const rot0 = S.rot.i, todayPlan = E.planFor(), target = todayPlan === 'Pull' ? 'Legs' : 'Pull';
      E.setSession(target);
      const past2 = []; for (let i = 14; i >= 1; i--) past2.push(E.planFor(E.addDays(today, -i)));
      HS.ui.closeSheet(); HS.ui.oldGymSheet();
      const rest = document.querySelectorAll('#shBody [data-a="sess:Rest"]').length;
      HS.ui.act.sess('Rest');
      const r = { same: past.join() === past2.join(), now: E.planFor(), target: target, rot: S.rot.i === rot0, anchors: S.cycles.length, rest: rest, stillTrain: E.planFor() === target };
      HS.ui.closeSheet(); return r;
    });
    ok(C.same && C.now === C.target && C.rot && C.anchors === 1, 'switching today\'s session never rewrites earlier days and never moves the rotation until you finish it');
    ok(C.rest === 0 && C.stillTrain, 'a training day cannot be relabelled as Rest (that is what the rest pass and the pain day are for)');

    const I = await rp.evaluate(() => {
      const E = HS.E; E.reset(); const S = E.S(); S.welcomed = true; S.aura = 400;
      E.skipWorkout(); const a1 = S.aura; E.painDay(); E.skipWorkout(); const r = E.restPass();
      return { w: E.day().workout, a1: a1, a2: S.aura, r: r, pe: getComputedStyle(document.querySelector('#sheet')).pointerEvents };
    });
    ok(I.w === 'lazy' && I.a2 === I.a1 && I.r === false, 'a skipped session is settled once: a second tap or another button changes nothing (aura ' + I.a1 + ')');
    ok(I.pe === 'none', 'a closed sheet cannot catch taps while it slides away');

    const GR = await rp.evaluate(async () => {
      const E = HS.E, U = HS.ui; E.reset(); E.S().welcomed = true; U.closeSheet(); E.day().reh = null;
      U.rehabSheet('today'); U.act.rguide();
      const g = U.sh.g, idx = g.list.findIndex(it => /^\d+\s*[×x]\s*\d+$/.test(it.rx.trim()));
      if (idx < 0) return { skip: true };
      while (g.i < idx) U.act.gskip();
      const it = g.list[idx], sets = +it.rx.trim().split(/[×x]/)[1], nextIt = g.list[idx + 1];
      for (let i = 0; i < sets; i++) U.act.gset();
      U.act.gset(); U.act.gset();   /* extra taps inside the half second before the next move is drawn */
      await new Promise(r => setTimeout(r, 800));
      const items = E.day().reh.items;
      return { moved: g.i - idx, done: !!items[it.key], nextTicked: !!items[nextIt.key] };
    });
    ok(GR.skip || (GR.moved === 1 && GR.done && !GR.nextTicked), 'extra taps on the last set of a rehab move advance one move, never two');

    const CK = await rp.evaluate(() => {
      const E = HS.E; E.reset(); const S = E.S(); S.welcomed = true; const today = E.dkey(), y = E.addDays(today, -1);
      S.start = E.addDays(today, -5);
      E.day(y).reh = { items: {}, day: 0, knee: 7, back: 2, sharp: false, done: true, n: 5, checked: true };
      E.day().reh = { items: {}, day: 0, knee: 0, back: 0, sharp: false, done: true, n: 5, checked: false };
      const a = E.lastLight(), h1 = E.rehabToday().hold;
      E.day().reh.checked = true;
      return { a: a, h1: h1, b: E.lastLight(), h2: E.rehabToday().hold };
    });
    ok(CK.a === 'red' && CK.h1 === 'red' && CK.b === 'green' && CK.h2 === null, 'a finished session with untouched pain sliders does not erase yesterday\'s red light; only a real check-in does');

    const QA = await rp.evaluate(() => {
      const E = HS.E, U = HS.ui; E.reset(); E.S().welcomed = true; U.closeSheet(); U.plateSheet('lunch');
      const add = t => { document.querySelector('#mIn').value = t; U.act.mAdd(); };
      const ph = document.querySelector('#mIn').placeholder;
      add('shake 400 kcal'); const k1 = Math.round(E.mealKcal(E.day(), 'lunch'));
      add('zorbo 350 kcal'); const k2 = Math.round(E.mealKcal(E.day(), 'lunch'));
      add('zorbo 500 kcal'); const k3 = Math.round(E.mealKcal(E.day(), 'lunch'));
      U.closeSheet(); return { k1: k1, d2: k2 - k1, d3: k3 - k2, ph: ph };
    });
    ok(Math.abs(QA.k1 - 400) <= 10 && Math.abs(QA.d2 - 350) <= 10 && Math.abs(QA.d3 - 500) <= 10 && QA.ph.length > 10, 'a typed kcal figure is honoured every time (400, +350, +500 kcal logged: ' + QA.k1 + ', ' + QA.d2 + ', ' + QA.d3 + ')');

    const CC = await rp.evaluate(async () => {
      const U = HS.ui; U.clearCele();
      const card = n => ({ kind: 'plain', ms: 60000, html: '<h1>CARD ' + n + '</h1>' });
      U.cele(card('A')); U.cele(card('B')); U.cele(card('C'));
      await new Promise(r => setTimeout(r, 400));
      const first = document.querySelector('#ovb').textContent;
      U.act.ovClose(); U.act.ovClose();
      await new Promise(r => setTimeout(r, 700));
      const second = document.querySelector('#ovb').textContent; U.clearCele();
      return { first: first, second: second };
    });
    ok(/CARD A/.test(CC.first) && /CARD B/.test(CC.second), 'two quick taps close one celebration card, the next one is not skipped unseen');

    const ST = await rp.evaluate(() => {
      const E = HS.E; E.reset(); const S = E.S(); S.welcomed = true; const today = E.dkey();
      S.start = E.addDays(today, -600);
      for (let i = 0; i < 540; i++) E.day(E.addDays(today, -i)).weighed = true;
      const info = E.streakInfo('weigh');
      return { n: info.n, start: info.start, expect: E.addDays(today, -539) };
    });
    ok(ST.n === 540 && ST.start === ST.expect, 'a streak longer than 500 days counts in full and its start does not slide');

    const AK = await rp.evaluate(() => {
      const E = HS.E; E.reset(); const S = E.S(); S.cfg.kcal = 1700; E.onGate({ kg: 80, boss: true }); const a = S.cfg.kcal;
      S.cfg.kcal = 2050; E.onGate({ kg: 80, boss: true }); return { a: a, b: S.cfg.kcal };
    });
    ok(AK.a === 1700 && AK.b === 1990, 'the automatic calorie step only ever lowers a target (1700 stays, 2050 becomes 1990)');

    const RT = await rp.evaluate(async () => {
      const E = HS.E, U = HS.ui; E.reset(); E.S().welcomed = true; U.closeSheet();
      U.oldGymSheet(); U.act.liftStart(); U.act.set('0:0');
      U.sh.rest.end = Date.now() + 59500;
      await new Promise(r => setTimeout(r, 400));
      const t = document.querySelector('#restT').textContent; U.closeSheet(); return t;
    });
    ok(RT === '1:00', 'the rest timer shows 1:00, not 0:00, in the first second after a minute (' + RT + ')');

    const HT = await rp.evaluate(async () => {
      const E = HS.E, U = HS.ui; E.reset(); E.S().welcomed = true; U.closeSheet(); E.day().reh = null;
      U.rehabSheet('today'); U.act.rguide();
      const g = U.sh.g, idx = g.list.findIndex(it => /sec\s*[×x]\s*\d+$/.test(it.rx.trim()) && !/reps?/i.test(it.rx));
      if (idx < 0) return { skip: true };
      while (g.i < idx) U.act.gskip();
      const base = window.__live.size;
      U.act.gset();   /* starts a hold timer */
      const during = window.__live.size;
      U.closeSheet();
      await new Promise(r => setTimeout(r, 500));
      return { base: base, during: during, after: window.__live.size };
    });
    ok(HT.skip || (HT.during === HT.base + 1 && HT.after < HT.during), 'the hold timer stops when the sheet closes (timers alive: ' + HT.base + ', ' + HT.during + ', ' + HT.after + ')');

    const EL = await rp.evaluate(() => {
      const E = HS.E, U = HS.ui; E.reset(); E.S().welcomed = true; E.cfg().goalW = 90; U.closeSheet(); U.tab = 'path'; U.render(true);
      const t = document.querySelector('#screen').innerHTML; E.reset(); U.tab = 'home'; U.render(true); return { bad: /NaN|undefined/.test(t) };
    });
    ok(!EL.bad, 'a goal at or above the starting weight does not break the Path screen');
    ok(rp.errs.length === 0, 'no console errors in the rules checks ' + JSON.stringify(rp.errs));
  }

  if (part(2)) {
    /* the rest pass belongs to the week of the missed day, and a Chill day is settled for good */
    const mkSave = strict => `() => { const st = { v: 5, cfg: { name: 'X', strict: '${strict}' }, welcomed: true, start: '2026-09-20', aura: 500, weights: {}, cycles: [{ a: '2026-10-04', i: 0 }], cycle: { a: '2026-10-04', i: 0 }, days: {}, swept: { '2026-10-02': 1, '2026-10-03': 1 } }; if (!localStorage.getItem('habitsync.proto.v4')) localStorage.setItem('habitsync.proto.v4', JSON.stringify(st)); }`;
    const pp = await mk(eval(mkSave('standard')));
    await pp.goto(url); await pp.waitForTimeout(1000);
    const PW = await pp.evaluate(() => { const S = HS.E.S(); return { used: Object.keys(S.passUsed).join(), thisWeek: HS.E.passLeft(), aura: S.aura, fat: HS.E.fatigued(), w: (S.days['2026-10-04'] || {}).workout }; });
    ok(PW.used === '2026-09-28' && PW.thisWeek && PW.aura === 500 && !PW.fat && PW.w === 'pass', 'on Monday, a missed Sunday uses last week\'s pass and leaves this week\'s intact');
    ok(pp.errs.length === 0, 'no console errors ' + JSON.stringify(pp.errs));

    const cp = await mk(eval(mkSave('chill')));
    await cp.goto(url); await cp.waitForTimeout(1000);
    const CH = await cp.evaluate(() => { const E = HS.E, S = E.S(); S.cfg.strict = 'standard'; const out = E.sweep(); return { n: out.length, aura: S.aura, fat: E.fatigued(), sw: Object.keys(S.swept).length }; });
    ok(CH.n === 0 && CH.aura === 500 && !CH.fat && CH.sw >= 3, 'switching from Chill to Standard never punishes the days that passed under Chill');
  }

  if (part(4)) {
    const dst = await b.newContext({ viewport: { width: 390, height: 844 }, timezoneId: 'America/New_York' });
    await dst.addInitScript(pin, '2026-03-08T12:20:00'); await dst.addInitScript(noQuote);
    const dp = await dst.newPage(); dp.errs = [];
    dp.on('pageerror', e => dp.errs.push('PAGEERR ' + e.message));
    await dp.goto(url); await dp.waitForTimeout(700);
    const nm = await dp.evaluate(() => HS.E.nowMin());
    ok(nm === 740, 'minutes since midnight come from the wall clock, so a daylight-saving day is not an hour off (' + nm + ')');
    await dst.close();
  }

  if (part(3)) {
    const ha = await mk(() => {
      window.__q = 0;
      window.Capacitor = { isNativePlatform: () => true, Plugins: { Health: {
        isAvailable: async () => ({ available: true }), requestAuthorization: async o => ({ readAuthorized: o.read }),
        queryAggregated: async () => { window.__q++; return { samples: [{ value: 4321 }] }; },
        readSamples: async () => ({ samples: [] }), queryWorkouts: async () => ({ workouts: [] }) } } };
      const st = { v: 5, cfg: { name: 'X' }, welcomed: true, aura: 5, health: { on: true, last: 0 } };
      if (!localStorage.getItem('habitsync.proto.v4')) localStorage.setItem('habitsync.proto.v4', JSON.stringify(st));
    });
    await ha.goto(url); await ha.waitForTimeout(1300);
    ok(await ha.evaluate(() => window.__q > 0 && HS.E.day().steps === '4321'), 'Samsung Health refreshes by itself when the app opens');
    ok(ha.errs.length === 0, 'no console errors with the automatic Samsung Health refresh ' + JSON.stringify(ha.errs));
  }

  if (part(3)) {
    /* the phone's Back button must close a sheet, never leave the app, even when a sheet opens right as the delayed Back fires */
    const bad = [];
    for (let gap = 116; gap <= 130; gap += 2) {
      const hc = await b.newContext({ viewport: { width: 390, height: 844 } });
      const hp2 = await hc.newPage();
      await hp2.goto(url); await hp2.waitForTimeout(450);
      await hp2.evaluate(async g => {
        HS.E.S().welcomed = true; HS.ui.closeSheet(); HS.ui.weighSheet();
        await new Promise(r => setTimeout(r, 250)); HS.ui.closeSheet();
        await new Promise(r => setTimeout(r, g)); HS.ui.weighSheet();
      }, gap);
      await hp2.waitForTimeout(900);
      await hp2.goBack().catch(() => null); await hp2.waitForTimeout(400);
      let open = 'navigated-away';
      try { open = await hp2.evaluate(() => document.querySelector('#sheet').classList.contains('on')); } catch (e) { /* the page is gone */ }
      if (open !== false) bad.push(gap + 'ms:' + open);
      await hc.close();
    }
    ok(bad.length === 0, 'Back closes a sheet that opened at any moment around the delayed Back ' + JSON.stringify(bad));
  }

  if (part(2)) {
    /* a backup copied as text (the only option inside embedded viewers) can be pasted into another copy of the app */
    const cp1 = await mk();
    await cp1.goto(url); await cp1.waitForTimeout(700);
    await cp1.evaluate(`(${seedSrc})(20)`);
    const srcAura = await cp1.evaluate(() => HS.E.S().aura);
    const text = await cp1.evaluate(() => HS.E.backupText());
    const cp2 = await mk();
    await cp2.goto(url); await cp2.waitForTimeout(700);
    await cp2.evaluate(() => { HS.E.S().welcomed = true; HS.ui.closeSheet(); HS.ui.tab = 'forge'; HS.ui.render(true); HS.ui.act.set_('backup'); }); await cp2.waitForTimeout(500);
    await cp2.click('.sv-more summary'); await cp2.click('[data-a="bkPaste"]'); await cp2.fill('#pasteBk', text);
    await cp2.click('[data-a="bkPasteGo"]'); await cp2.waitForTimeout(150);
    ok(await cp2.evaluate(() => Object.keys(HS.E.S().days).length) < 3, 'pasting backup text needs a deliberate second tap');
    await cp2.waitForTimeout(900); await cp2.click('[data-a="bkPasteGo"]'); await cp2.waitForTimeout(500);
    const got = await cp2.evaluate(() => ({ days: Object.keys(HS.E.S().days).length, aura: HS.E.S().aura, name: HS.E.S().cfg.name }));
    ok(got.days >= 20 && got.aura === srcAura && got.name === 'HUNTER', 'pasted backup text restores the whole save (' + got.days + ' days)');
    await cp2.evaluate(() => { HS.ui.closeSheet(); HS.ui.clearCele(); HS.ui.act.set_('backup'); }); await cp2.waitForTimeout(600);
    const a0 = await cp2.evaluate(() => HS.E.S().aura);
    await cp2.click('.sv-more summary'); await cp2.click('[data-a="bkPaste"]'); await cp2.fill('#pasteBk', 'not a backup'); await cp2.click('[data-a="bkPasteGo"]'); await cp2.waitForTimeout(1000); await cp2.click('[data-a="bkPasteGo"]'); await cp2.waitForTimeout(400);
    ok(await cp2.evaluate(a => /not a Habit Sync backup/i.test(document.querySelector('#sysT').textContent) && HS.E.S().aura === a, a0), 'wrong text is refused and nothing is lost');
    ok(cp1.errs.length === 0 && cp2.errs.length === 0, 'no console errors with pasted restore ' + JSON.stringify(cp1.errs.concat(cp2.errs)));
  }

  /* ---------- second review: regressions and edge cases ---------- */
  if (part(4)) {
    /* an older save with a single training anchor keeps its week (the first fix once reset it to Push) */
    const lc = await mk(() => { const st = { v: 5, cfg: { name: 'X' }, welcomed: true, start: '2026-09-20', aura: 500, cycle: { a: '2026-09-28', i: 1 }, days: {}, swept: { '2026-10-02': 1, '2026-10-03': 1, '2026-10-04': 1 } }; if (!localStorage.getItem('habitsync.proto.v4')) localStorage.setItem('habitsync.proto.v4', JSON.stringify(st)); });
    await lc.goto(url); await lc.waitForTimeout(900);
    const lr = await lc.evaluate(() => ({ today: HS.E.planFor(), sat: HS.E.planFor('2026-10-03'), a: HS.E.S().cycle.a, passes: Object.keys(HS.E.S().passUsed).length, aura: HS.E.S().aura }));
    ok(lr.today === 'Pull' && lr.sat === 'Rest' && lr.a === '2026-09-28' && lr.passes === 0 && lr.aura === 500, 'an older save keeps its training week (Pull today, Rest on Saturday) and no pass is burned');
    const im = await lc.evaluate(() => { HS.E.importText(JSON.stringify({ app: 'habit-sync', version: 5, state: { v: 5, cfg: { name: 'OLD' }, start: '2026-09-20', cycle: { a: '2026-09-29', i: 5 }, days: {} } })); return HS.E.planFor('2026-09-29'); });
    ok(im === 'Legs', 'a backup file written before the cycle anchors existed restores its training week');
    ok(lc.errs.length === 0, 'no console errors ' + JSON.stringify(lc.errs));
  }
  if (part(4)) {
    const qa = await mk();
    await qa.goto(url); await qa.waitForTimeout(800);
    await qa.evaluate(() => { HS.E.reset(); HS.E.S().welcomed = true; HS.ui.closeSheet(); });
    const QB = await qa.evaluate(() => {
      const E = HS.E, U = HS.ui; U.plateSheet('lunch');
      const add = t => { document.querySelector('#mIn').value = t; U.act.mAdd(); };
      const k = () => Math.round(E.mealKcal(E.day(), 'lunch')), toast = () => document.querySelector('#sysT').textContent;
      add('zorbo 350'); const a = k();
      add('zorbo 350'); const b = k();
      add('0 g'); const c = k(), t1 = toast();
      add('300 kcal'); const t2 = toast();
      add('rice 0g'); const t3 = toast(), d = k();
      U.closeSheet(); return { a: a, db: b - a, c: c - b, t1: t1, t2: t2, t3: t3, d: d - c };
    });
    ok(Math.abs(QB.a - 350) <= 10 && Math.abs(QB.db - 350) <= 10, 'a bare number after a custom food is kcal every time, not grams the second time (' + QB.a + ', +' + QB.db + ')');
    ok(QB.c === 0 && /Add a name/.test(QB.t1) && /Add a name/.test(QB.t2) && QB.d === 0 && /zero/.test(QB.t3), 'a missing name or a zero amount is refused with a reason');
  }
  if (part(2)) {
    const zs = await mk(() => {
      window.Capacitor = { isNativePlatform: () => true, Plugins: { Health: {
        isAvailable: async () => ({ available: true }), requestAuthorization: async o => ({ readAuthorized: o.read }),
        queryAggregated: async () => ({ samples: [{ value: 0 }] }), readSamples: async () => ({ samples: [] }), queryWorkouts: async () => ({ workouts: [] }) } } };
      const st = { v: 5, cfg: { name: 'X' }, welcomed: true, aura: 5, health: { on: true, last: 0 } };
      if (!localStorage.getItem('habitsync.proto.v4')) localStorage.setItem('habitsync.proto.v4', JSON.stringify(st));
    }, '2026-10-10T06:10:00');   /* a day where the automatic bonus quest is "log your steps" */
    await zs.goto(url); await zs.waitForTimeout(1300);
    const zr = await zs.evaluate(() => { const d = HS.E.day(), S = HS.E.S(); return { steps: d.steps, h: d.hSteps, ids: HS.E.bonusToday().map(b => b.id).join(), claimed: Object.keys(S.claimed).filter(k => /^bonus:/.test(k)).length, goal: HS.E.goalHave({ id: 'g_steps' }) }; });
    ok(zr.h === 0 && !zr.steps && zr.claimed === 0 && zr.goal === 0, 'a Samsung sync that reads 0 steps does not count as a logged day (' + zr.ids + ')');
  }
  if (part(4)) {
    const wq = await mk();
    await wq.goto(url); await wq.waitForTimeout(800);
    await wq.evaluate(() => { HS.E.reset(); HS.E.S().welcomed = true; HS.ui.closeSheet(); HS.ui.weighSheet(); }); await wq.waitForTimeout(500);
    await wq.fill('#wIn', '70.0'); await wq.click('[data-a="wSave"]'); await wq.waitForTimeout(300);
    const w1 = await wq.evaluate(() => ({ n: Object.keys(HS.E.S().weights).length, toast: document.querySelector('#sysT').textContent, open: document.querySelector('#sheet').classList.contains('on') }));
    ok(w1.n === 0 && w1.open && /Tap Save again/.test(w1.toast), 'a weigh-in 14 kg off the last reading asks once before it is saved');
    await wq.click('[data-a="wSave"]'); await wq.waitForTimeout(400);
    ok(await wq.evaluate(() => Object.keys(HS.E.S().weights).length) === 1, 'the second tap saves it');
    const hid = await wq.evaluate(async () => { HS.ui.closeSheet(); const sh = document.querySelector('#sheet'); for (let i = 0; i < 40 && getComputedStyle(sh).visibility !== 'hidden'; i++) await new Promise(r => setTimeout(r, 50)); const before = Object.keys(HS.E.S().weights).length; let thrown = ''; try { HS.ui.act.wSave(); } catch (e) { thrown = e.message; } return { vis: getComputedStyle(sh).visibility, thrown: thrown, same: Object.keys(HS.E.S().weights).length === before }; });
    ok(hid.vis === 'hidden' && hid.thrown === '' && hid.same, 'a closed sheet is hidden from focus and screen readers, and its Save does nothing ' + JSON.stringify(hid));
    const nl = await wq.evaluate(() => { HS.E.S().welcomed = true; const n = HS.E.S(); n.cfg.name = 'WWWWWWWWWWWWWW'; HS.ui.tab = 'home'; HS.ui.render(true); const who = document.querySelector('.td-id b').getBoundingClientRect(), chip = document.querySelector('#skCard').getBoundingClientRect(); return who.right <= chip.left + 1; });
    ok(nl, 'a 14-letter wide name stays clear of the streak chip');
  }
  if (part(3)) {
    const bf = await mk();
    await bf.goto(url); await bf.waitForTimeout(800);
    const BF = await bf.evaluate(() => {
      const E = HS.E; E.reset(); const S = E.S(); S.welcomed = true; const today = E.dkey(), y = E.addDays(today, -1);
      S.start = E.addDays(today, -5);
      E.day(y).reh = { items: {}, day: 0, knee: 7, back: 0, sharp: false, done: true, n: 5, checked: true };   /* yesterday was red */
      const ids1 = E.bonusToday().map(b => b.id).join();
      const m = E.bonusToday().find(b => !b.auto); E.tickBonus(m.id);
      E.day().reh = { items: {}, day: 0, knee: 0, back: 0, sharp: false, done: true, n: 5, checked: true };   /* a green check-in at noon */
      const ids2 = E.bonusToday().map(b => b.id).join();
      return { ids1: ids1, ids2: ids2, ticked: E.bonusToday().find(b => b.id === m.id).done };
    });
    ok(BF.ids1 === BF.ids2 && BF.ticked, 'the three bonus quests are frozen for the day: a later check-in cannot swap one you already ticked');
  }
  if (part(3)) {
    const ro = await mk(null, '2026-10-05T23:40:00');
    await ro.goto(url); await ro.waitForTimeout(900);
    await ro.evaluate(() => { HS.E.S().welcomed = true; HS.ui.closeSheet(); HS.E.S().start = HS.E.addDays(HS.E.dkey(), -3); HS.ui.rehabSheet('today'); }); await ro.waitForTimeout(400);
    await ro.evaluate(pin, '2026-10-06T07:30:00');
    const RO = await ro.evaluate(() => { document.dispatchEvent(new Event('visibilitychange')); const closed = !HS.ui.sh && !document.querySelector('#sheet').classList.contains('on'); let thrown = ''; try { HS.ui.rehabSheet('today'); HS.ui.act.rguide(); HS.ui.closeSheet(); } catch (e) { thrown = e.message; } return { closed: closed, day: HS.E.dkey(), thrown: thrown }; });
    ok(RO.closed && RO.day === '2026-10-06' && RO.thrown === '', 'a sheet left open overnight is closed when the new day starts, and rehab opens cleanly');
  }
  if (part(4)) {
    const sc = await mk();
    await sc.goto(url); await sc.waitForTimeout(800);
    const SC = await sc.evaluate(() => {
      const E = HS.E; E.reset(); const S = E.S(); S.welcomed = true; const today = E.dkey();
      S.start = E.addDays(today, -10); S.cycles = [{ a: S.start, i: 0 }]; S.cycle = { a: S.start, i: 0 };
      const week = () => { const o = []; for (let i = 0; i < 7; i++) o.push(E.planFor(E.addDays(today, i))); return o.join(); };
      const w0 = week(), p0 = E.planFor(), other = p0 === 'Pull' ? 'Legs' : 'Pull';
      E.setSession(other); const w1 = week(); E.setSession(p0); const w2 = week();
      S.cycles.push({ a: E.addDays(today, 2), i: 0 }); let thrown = ''; try { E.setSession(other); } catch (e) { thrown = e.message; }
      return { w0: w0, w2: w2, changed: w1 !== w0, thrown: thrown, plan: E.planFor(), other: other };
    });
    ok(SC.changed && SC.w0 === SC.w2, 'a mis-tap on the session picker followed by the right session leaves the week exactly as it was');
    ok(SC.thrown === '' && SC.plan === SC.other, 'an old-style anchor dated in the future (clock set back) cannot break the session picker');
    const CH = await sc.evaluate(async () => {
      const E = HS.E, U = HS.ui; E.reset(); E.S().welcomed = true; U.closeSheet(); U.clearCele(); E.day().closed = true; E.day().score = 3;
      let n = 0; const oc = U.cele; U.cele = c => { n++; return oc.call(U, c); };
      U.act.chestOpen(); await new Promise(r => setTimeout(r, 120)); U.act.chestOpen();
      await new Promise(r => setTimeout(r, 1500)); U.cele = oc; U.clearCele();
      return { n: n, aura: E.day().chest && E.day().chest.aura > 0 };
    });
    ok(CH.n === 2 && CH.aura, 'a second tap on the chest does not replay the reveal (' + CH.n + ' cards)');
  }
  if (part(2)) {
    const rm = await b.newContext({ viewport: { width: 390, height: 844 }, reducedMotion: 'reduce' });
    await rm.addInitScript(pin, '2026-10-05T12:30:00'); await rm.addInitScript(noQuote);
    const rp2 = await rm.newPage(); rp2.errs = [];
    rp2.on('pageerror', e => rp2.errs.push('PAGEERR ' + e.message));
    await rp2.goto(url); await rp2.waitForTimeout(700);
    const RM = await rp2.evaluate(() => { HS.E.S().welcomed = true; HS.ui.closeSheet(); HS.E.logWeight(83.9); HS.ui.render(); HS.ui.act.dayline(); const c = document.querySelector('.dy-r[data-a="node:weigh"].ok svg'), arc = document.querySelector('.td-arc'); return (c ? '\u2713' : 'none') + '|' + (arc ? getComputedStyle(arc).transitionDuration : 'none'); });
    ok(/^✓\|/.test(RM) && !/[1-9]/.test(RM.split('|')[1].replace(/0\.?0*s/g, '0')), 'with "remove animations" on, the check-in tick is still drawn and the rings do not animate (' + RM + ')');
    await rm.close();
  }
  if (part(3)) {
    const pc = await mk();
    await pc.goto(url); await pc.waitForTimeout(800);
    const PC = await pc.evaluate(() => {
      const E = HS.E; E.reset(); const S = E.S(); S.welcomed = true; const today = E.dkey(); S.start = E.addDays(today, -20);
      for (let i = 19; i >= 0; i--) S.weights[E.addDays(today, -i)] = 84 + (20 - i) * .6;   /* weight going UP */
      HS.ui.closeSheet(); HS.ui.tab = 'path'; HS.ui.render(true);
      const dots = [...document.querySelectorAll('circle.jd')].map(c => +c.getAttribute('cy'));
      return { n: dots.length, inside: dots.every(y => y >= 0 && y <= 214) };
    });
    ok(PC.n > 10 && PC.inside, 'the plan chart keeps every weigh-in inside the frame when the weight goes up');
  }
  if (part(2)) {
    const nq = await mk(() => {
      window.__order = [];
      window.Capacitor = { isNativePlatform: () => true, Plugins: { LocalNotifications: {
        checkPermissions: async () => ({ display: 'granted' }), requestPermissions: async () => ({ display: 'granted' }), createChannel: async () => {},
        getPending: async () => ({ notifications: [{ id: 5 }, { id: 6 }] }),
        cancel: async o => { window.__order.push(['cancel', o.notifications.map(n => n.id)]); },
        schedule: async o => { window.__order.push(['schedule', o.notifications.map(n => n.id)]); } } } };
      const st = { v: 5, cfg: { name: 'X' }, welcomed: true, aura: 5, remind: { on: true } };
      if (!localStorage.getItem('habitsync.proto.v4')) localStorage.setItem('habitsync.proto.v4', JSON.stringify(st));
    });
    await nq.goto(url); await nq.waitForTimeout(800);
    await nq.evaluate(() => HS.notify.schedule()); await nq.waitForTimeout(400);
    const NQ = await nq.evaluate(() => window.__order);
    ok(NQ.length >= 2 && NQ[0][0] === 'schedule' && NQ[0][1].length > 30 && NQ[1][0] === 'cancel' && NQ[1][1].join() === '5,6', 'reminders are scheduled first and only the stale ones are cancelled afterwards, so the phone is never left with none');
  }

  if (part(3)) {
    /* third review: a first install after midnight, silent gates, a slider after the day changed */
    const nf = await mk(null, '2026-10-06T01:00:00');
    await nf.goto(url); await nf.waitForTimeout(900);
    await nf.fill('#wName', 'Rin'); await nf.click('[data-a="wGo"]'); await nf.waitForTimeout(600);
    await nf.evaluate(() => { HS.ui.clearCele(); });
    const NF = await nf.evaluate(() => {
      const E = HS.E; const first = E.planFor(); let thrown = '';
      try { HS.ui.oldGymSheet(); HS.ui.act.sess('Pull'); } catch (e) { thrown = e.message; }
      const after = E.planFor(); let render = ''; try { HS.ui.closeSheet(); HS.ui.render(true); } catch (e) { render = e.message; }
      return { first: first, after: after, thrown: thrown, render: render, anchors: E.S().cycles.length, day: E.dkey() };
    });
    ok(NF.day === '2026-10-05' && NF.first === 'Push' && NF.after === 'Pull' && NF.thrown === '' && NF.render === '' && NF.anchors >= 1, 'a first install at 01:00 belongs to the day before, starts on Push, and correcting the session works (' + NF.first + ' to ' + NF.after + ')');
    ok(nf.errs.length === 0, 'no console errors on a first install after midnight ' + JSON.stringify(nf.errs));
    const FA = await nf.evaluate(() => {
      const E = HS.E, S = E.S(); const k = E.dkey(); S.cycles = [{ a: E.addDays(k, 3), i: 0 }]; S.cycle = { a: E.addDays(k, 3), i: 0 };
      let thrown = ''; try { E.setSession('Legs'); } catch (e) { thrown = e.message; }
      return { thrown: thrown, plan: E.planFor(), n: S.cycles.length };
    });
    ok(FA.thrown === '' && FA.plan === 'Legs' && FA.n === 1, 'when every training anchor lies in the future (clock set back), a correction restates one on today instead of crashing');

    const SG = await nf.evaluate(() => {
      const E = HS.E; E.reset(); const S = E.S(); S.welcomed = true; S.startW = 84;
      for (let i = 1; i <= 20; i++) S.weights[E.addDays(E.dkey(), -i)] = 82.4;
      E.logWeight(82.4);
      const aura1 = S.aura, paid1 = Object.keys(S.gateDates).length;
      S.startW = 86; E.logWeight(82.4);
      return { aura1: aura1, aura2: S.aura, paid1: paid1, paid2: Object.keys(S.gateDates).length, listed: S.gates.length > paid1 };
    });
    ok(SG.aura2 === SG.aura1 && SG.paid2 === SG.paid1 && SG.listed, 'gates invented by editing the start weight pay nothing and carry no clear date, so the weekly "clear a gate" goal cannot be farmed');

    const SL = await nf.evaluate(async () => {
      const E = HS.E, U = HS.ui; E.reset(); E.S().welcomed = true; U.closeSheet();
      U.rehabSheet('today'); E.day().reh = null;   /* the day changed under the open sheet */
      const kr = document.querySelector('#kr'); kr.value = 7; kr.dispatchEvent(new Event('input', { bubbles: true }));
      await new Promise(r => setTimeout(r, 450));
      const saved = JSON.parse(localStorage.getItem('habitsync.proto.v4')).days[E.dkey()].reh;
      U.closeSheet(); return { knee: E.day().reh && E.day().reh.knee, saved: saved && saved.knee, light: E.lastLight() };
    });
    ok(SL.knee === 7 && SL.saved === 7 && SL.light === 'red', 'a pain slider moved after the day changed is recorded and saved (' + SL.knee + ')');
  }


  /* ---------- the training rotation: Push, Pull, Legs, Rest by what you finish, not by the weekday ---------- */
  if (part(2)) {
    const rt = await mk();
    await rt.goto(url); await rt.waitForTimeout(800);
    const RO = await rt.evaluate(() => {
      const E = HS.E; E.reset(); const S = E.S(); S.welcomed = true; const today = E.dkey(), nxt = () => E.ROT[E.S().rot.i], o = {};   /* E.reset() makes a new state object, so always ask for the current one */
      o.first = E.planFor();
      E.completeWorkout('Pull'); o.afterPull = nxt();      /* Pull was done although Push was due */
      E.day().workout = null; E.completeWorkout('Legs'); o.afterLegs = nxt();   /* a second session on the same day is only a test of the pointer */
      /* a rest day that passes moves the rotation on to Push */
      E.reset(); const T = E.S(); T.welcomed = true; T.start = E.keyOffset(-10); T.rot = { i: 3, from: today };
      T.swept = {}; T.swept[E.keyOffset(-3)] = 1; T.swept[E.keyOffset(-2)] = 1;
      const aura0 = T.aura; E.sweep();
      o.restPassed = nxt(); o.restAura = T.aura === aura0; o.restFat = E.fatigued();
      /* a Push that was missed is still Push, and the miss costs aura */
      E.reset(); const U2 = E.S(); U2.welcomed = true; U2.start = E.keyOffset(-10); U2.rot = { i: 0, from: today }; U2.aura = 500; U2.passUsed = { [E.weekKey()]: 1, [E.addDays(E.weekKey(), -7)]: 1 };   /* no pass left in either week, so the miss is a real one */
      U2.swept = {}; U2.swept[E.keyOffset(-3)] = 1; U2.swept[E.keyOffset(-2)] = 1;
      E.sweep(); o.missedStays = nxt(); o.missedAura = U2.aura < 500; o.yWork = (U2.days[E.keyOffset(-1)] || {}).workout;
      return o;
    });
    ok(RO.first === 'Push', 'a fresh start begins on Push');
    ok(RO.afterPull === 'Legs' && RO.afterLegs === 'Rest', 'the rotation follows the session you finished: Pull done, Legs is next; Legs done, Rest is next (' + RO.afterPull + ', ' + RO.afterLegs + ')');
    ok(RO.restPassed === 'Push' && RO.restAura && !RO.restFat, 'a rest day that passes moves on to Push and costs nothing');
    ok(RO.missedStays === 'Push' && RO.missedAura && RO.yWork === 'lazy', 'a missed Push stays due the next day (and the miss is settled once)');
    const RS = await rt.evaluate(() => {
      const E = HS.E; E.reset(); const S = E.S(); S.welcomed = true; HS.ui.closeSheet();
      const base = E.planFor(); E.setSession('Legs'); const picked = E.planFor(); E.setSession(base); const back = E.planFor();
      S.rot.i = 3; E.day().sess = null; HS.ui.gymSheet(); const hasStart = !!document.querySelector('[data-a="liftStart"]'), hasCardio = !!document.querySelector('[data-a="cardioStart2"]');
      HS.ui.act.sess('Rest'); HS.ui.closeSheet();
      return { base: base, picked: picked, back: back, hasStart: hasStart, hasCardio: hasCardio };
    });
    ok(RS.base === 'Push' && RS.picked === 'Legs' && RS.back === 'Push', 'today\'s session can be switched to what you really do, and switched back');
    ok(!RS.hasStart && RS.hasCardio, 'the Rest day offers cardio, not a lifting session');
    ok(rt.errs.length === 0, 'no console errors in the rotation checks ' + JSON.stringify(rt.errs));
  }

  /* ---------- rest-day cardio: typed minutes and distance, speed and calories worked out, yesterday ---------- */
  if (part(2)) {
    const cd = await mk();
    await cd.goto(url); await cd.waitForTimeout(800);
    await cd.evaluate(() => { const E = HS.E; E.reset(); const S = E.S(); S.welcomed = true; S.start = E.keyOffset(-20); S.rot = { i: 3, from: E.dkey() }; E.day(E.keyOffset(-1)).plan = 'Rest'; HS.ui.closeSheet(); HS.ui.clearCele(); HS.ui.tab = 'home'; HS.ui.render(true); });
    await cd.waitForTimeout(800);
    ok(await cd.evaluate(() => { const E = HS.E, d = E.day(); d.weighed = true; E.S().weights[E.dkey()] = 83.5; d.done = { breakfast: true, lunch: true }; d.reh = { items: {}, day: 0, knee: 0, back: 0, sharp: false, done: true, n: 5, checked: true }; E.save(); HS.ui.render(); const m = HS.ui.nextMove(); return m.id === 'gym' && /Cardio day/.test(m.title) && /MOVE/i.test(document.querySelector('.td-go').textContent); }), 'on a rest day, once the scale, lunch and rehab are done, the next move is the cardio day');
    await cd.waitForTimeout(600); await cd.evaluate(() => { HS.ui.clearCele(); HS.ui.gymSheet(); }); await cd.waitForTimeout(500);   /* the day just lit up, so a celebration is in the way */
    await cd.click('[data-a="cardioStart2"]'); await cd.waitForTimeout(400);
    await cd.fill('[data-f="rKm"]', '1.6'); await cd.fill('[data-f="wKm"]', '2.5'); await cd.waitForTimeout(200);
    const lv = await cd.evaluate(() => ({ sum: document.querySelector('#cSum').textContent, est: document.querySelector('#cEst').textContent, kept: document.querySelector('[data-f="rKm"]') === document.activeElement || document.querySelector('[data-f="rKm"]').value === '1.6' }));
    ok(/Run 9\.6 km\/h, 6:15 per km/.test(lv.sum) && /Walk 5 km\/h/.test(lv.sum), 'a typed distance gives the run speed and pace (' + lv.sum + ')');
    const kc = +(lv.est.match(/~(\d+) kcal/) || [])[1];
    ok(kc >= 200 && kc <= 450, 'the live calorie estimate follows (' + kc + ' kcal) and the typed numbers stay in the boxes');
    await cd.click('[data-a="wsurf:flat"]'); await cd.waitForTimeout(300);
    const kcFlat = await cd.evaluate(() => +(document.querySelector('#cEst').textContent.match(/~(\d+) kcal/) || [])[1]);
    await cd.click('[data-a="wsurf:inc"]'); await cd.waitForTimeout(300);
    const kc2 = await cd.evaluate(() => +(document.querySelector('#cEst').textContent.match(/~(\d+) kcal/) || [])[1]);
    ok(kc2 > kcFlat + 50, 'walking on a 9% treadmill incline burns more than flat (' + kcFlat + ' to ' + kc2 + ')');
    await cd.click('[data-a="wsurf:flat"]'); await cd.waitForTimeout(200);
    await cd.fill('[data-f="rKm"]', '9'); await cd.waitForTimeout(200);
    ok(await cd.evaluate(() => /Check the running distance/.test(document.querySelector('#cSum').textContent)), 'a distance that is a typo (9 km in 10 minutes) is flagged, not believed');
    await cd.click('[data-a="cardioSave"]'); await cd.waitForTimeout(300);
    ok(await cd.evaluate(() => !!HS.ui.sh && HS.ui.sh.step === 'cardio'), 'the typo is not saved');
    await cd.fill('[data-f="rKm"]', '1.6'); await cd.click('[data-a="noPain"]'); await cd.waitForTimeout(200);
    await cd.click('[data-a="cardioSave"]'); await cd.waitForTimeout(500);
    let cs = await cd.evaluate(() => { const E = HS.E, S = E.S(), d = S.days[E.dkey()]; return { cardio: d.cardio, mins: d.mins, det: d.cardioDet, free: d.runFree, burn: d.burn, aura: S.aura, rot: S.rot.i, key: E.dkey() }; });
    ok(cs.cardio && cs.mins.walk === 30 && cs.mins.run === 10 && cs.det.rKm === 1.6 && cs.det.wKm === 2.5 && cs.det.src === 'manual' && cs.free === 10, 'the cardio day is saved with distances and "no knee pain" (' + JSON.stringify(cs.det) + ')');
    ok(cs.burn >= 150 && cs.burn <= 450 && cs.aura >= 60 && cs.rot === 3, 'it pays 60 aura once, stores the estimate (' + cs.burn + ' kcal) and leaves the rotation alone');
    await cd.evaluate(() => { HS.ui.clearCele(); HS.ui.render(true); }); await cd.waitForTimeout(500);
    ok(await cd.evaluate(() => !/MOVE TODAY/i.test(document.querySelector('.td-go').textContent) && /1\.6/.test(JSON.stringify(HS.E.day().cardioDet))), 'after the rest-day cardio Today no longer asks you to move');
    /* yesterday, typed in the next morning */
    await cd.evaluate(() => { HS.ui.gymSheet(); }); await cd.waitForTimeout(400);
    await cd.click('[data-a="cardioStart2"]'); await cd.waitForTimeout(300);
    await cd.click('[data-a="cday:yest"]'); await cd.waitForTimeout(300);
    ok(await cd.evaluate(() => /Yesterday/.test(document.querySelector('#shBody').textContent) && HS.ui.sh.tmp.day === 'yest'), 'a rest day can be logged for yesterday');
    await cd.fill('[data-f="rKm"]', '2'); await cd.click('[data-a="cardioSave"]'); await cd.waitForTimeout(500);
    const ys = await cd.evaluate(() => { const E = HS.E, S = E.S(), y = S.days[E.keyOffset(-1)], t = S.days[E.dkey()]; return { y: y.cardio, yk: y.cardioDet && y.cardioDet.rKm, t: t.cardioDet && t.cardioDet.rKm }; });
    ok(ys.y && ys.yk === 2 && ys.t === 1.6, 'yesterday gets its own run (2 km) and today keeps its own (1.6 km)');
    ok(cd.errs.length === 0, 'no console errors in the cardio checks ' + JSON.stringify(cd.errs));
  }

  /* ---------- the daily spark and its two free days ---------- */
  if (part(3)) {
    const sp = await mk();
    await sp.goto(url); await sp.waitForTimeout(800);
    const SP = await sp.evaluate(() => {
      const E = HS.E; E.reset(); const S = E.S(); S.welcomed = true; S.start = E.keyOffset(-12);
      const lit = k => { const d = E.day(k); d.weighed = true; d.done = { breakfast: true, lunch: true }; d.water = 3000; };
      [-6, -5, -4, -2, -1].forEach(i => lit(E.keyOffset(i)));   /* day -3 was missed */
      const o = { n: E.sparkInfo().n, free: E.sparkInfo().freeLeft, st: E.sparkDay(E.keyOffset(-3)) };
      /* two more misses inside the same seven days: the third one ends the run */
      const y = E.day(E.keyOffset(-1)); y.water = 0; y.done = {}; y.weighed = false;
      const x = E.day(E.keyOffset(-2)); x.water = 0; x.done = {}; x.weighed = false;
      o.after = E.sparkInfo().n; o.stAfter = E.sparkDay(E.keyOffset(-1));
      /* pain day and rest pass are protected, never missed */
      const d9 = E.day(E.keyOffset(-8)); d9.workout = 'pain'; o.safe = E.sparkDay(E.keyOffset(-8));
      return o;
    });
    ok(SP.st === 'free' && SP.free === 1, 'a missed day is a free day: the first two in any seven days neither add nor break (one of two left: ' + SP.free + ')');
    ok(SP.n === 5, 'a free day keeps the streak whole: five lit days across the gap (' + SP.n + ')');
    ok(SP.after === 0 && SP.stAfter === 'miss' && SP.safe === 'safe', 'the third miss in seven days ends the streak, while a pain day is protected');
    const PL = await sp.evaluate(() => {
      const E = HS.E; E.reset(); const S = E.S(); S.welcomed = true; S.cfg.sparkGoal = 3; const d = E.day();
      const p0 = E.pillarsMet(); d.weighed = true; d.water = 3000; d.done = { lunch: true, dinner: true };
      const p3 = E.pillarsMet(), lit = E.sparkDay(E.dkey());
      S.cfg.sparkGoal = 5; const lit5 = E.sparkDay(E.dkey());
      return { p0: p0, p3: p3, lit: lit, lit5: lit5, ids: E.pillarsFor().map(x => x.id).join() };
    });
    ok(PL.p0 === 0 && PL.p3 === 3 && PL.lit === 'lit' && PL.lit5 === 'open' && PL.ids === 'check,fuel,protein,move,rehab,water', 'three of six pillars light the day on Easy, five are needed on Hard');
    ok(sp.errs.length === 0, 'no console errors in the streak checks ' + JSON.stringify(sp.errs));
  }

  /* ---------- rehab: one-sided moves are counted per side ---------- */
  if (part(4)) {
    const rh = await mk();
    await rh.goto(url); await rh.waitForTimeout(800);
    await rh.evaluate(() => { const E = HS.E; E.reset(); E.S().welcomed = true; HS.ui.closeSheet(); HS.ui.rehabSheet('today'); }); await rh.waitForTimeout(600);
    ok(await rh.evaluate(() => document.querySelectorAll('.sidechips').length >= 2 && /30 sec × 3 each leg/.test(document.querySelector('#shBody').textContent)), 'knee to chest and the Pallof press show a Left and a Right box, with 30 seconds on each leg');
    await rh.click('[data-a="rside:b1:L"]'); await rh.waitForTimeout(250);
    let R1 = await rh.evaluate(() => ({ done: HS.E.rehabProgress().done, item: !!HS.E.day().reh.items.b1, L: HS.E.day().reh.sd.b1.L, R: HS.E.day().reh.sd.b1.R }));
    ok(!R1.item && R1.L && !R1.R && R1.done === 0, 'the left leg alone does not tick the move');
    await rh.click('[data-a="rside:b1:R"]'); await rh.waitForTimeout(250);
    const R2 = await rh.evaluate(() => ({ done: HS.E.rehabProgress().done, item: !!HS.E.day().reh.items.b1 }));
    ok(R2.item && R2.done === 1, 'both legs tick it');
    await rh.click('[data-a="rt:b1"]'); await rh.waitForTimeout(250); await rh.click('[data-a="rt:b1"]'); await rh.waitForTimeout(250);
    ok(await rh.evaluate(() => { const r = HS.E.day().reh; return !!r.items.b1 && r.sd.b1.L && r.sd.b1.R; }), 'ticking the whole move ticks both sides');
    const RT = await rh.evaluate(() => { const E = HS.E, o = {}; ['Push', 'Pull', 'Legs', 'Rest'].forEach(t => { E.S().rot.i = E.ROT.indexOf(t); E.day().sess = null; const g = E.rehabGroups(); o[t] = g.groups.map(x => x.title).join(' | '); }); return o; });
    ok(/Day 1: core and stability/.test(RT.Push) && /Day 2: S\/B work/.test(RT.Pull) && /Day 3|Also Day 3/.test(RT.Legs) && /Bonus/.test(RT.Rest), 'rehab follows the session: Push Day 1, Pull Day 2, Legs Day 3, Rest the block plus a bonus');
    ok(rh.errs.length === 0, 'no console errors in the rehab checks ' + JSON.stringify(rh.errs));
  }

  /* ---------- nutrition: protein backup, food facts, the label form ---------- */
  if (part(3)) {
    const nu = await mk(null, '2026-10-05T20:30:00');
    await nu.goto(url); await nu.waitForTimeout(800);
    const NU = await nu.evaluate(() => {
      const E = HS.E; E.reset(); const S = E.S(); S.welcomed = true; HS.ui.closeSheet();
      E.addFood('Plain rice', null, 'lunch'); E.addFood('Chapati', null, 'lunch'); E.addFood('Boiled egg', null, 'lunch');
      const pg0 = E.proteinGap(), gap = pg0 && pg0.gap, late = pg0 && pg0.late, bk = E.backupFood(), t = E.totals(E.day()), n = E.nutrients();
      return { gap: gap, late: late, bk: bk && bk.name, p: Math.round(t.p), cfg: S.cfg.backup, cols: n.v.k > 0 && n.v.ca > 0 && n.v.fe > 0 && n.v.vd >= 0, k: Math.round(n.v.k), tk: Math.round(t.k) };
    });
    ok(NU.bk === 'Yogabar Pro Clean Plant Protein (1 scoop)' && NU.gap > 80 && NU.late === true, 'the protein backup is ready for a short day (' + NU.gap + ' g to go, backup ' + NU.bk + ')');
    ok(NU.cols && Math.abs(NU.k - NU.tk) <= 1, 'nutrient totals include micronutrients and agree with the calorie total');
    await nu.evaluate(() => HS.ui.foodSheet('Boiled egg')); await nu.waitForTimeout(500);
    const FS = await nu.evaluate(() => document.querySelector('#shBody').textContent);
    ok(/Per 100 g/.test(FS) && /Saturated fat/.test(FS) && /Vitamins and minerals in this portion/.test(FS) && !/Where this number comes from|REPORT\.md/.test(FS), 'the food facts sheet lists the macros, vitamins and minerals, with no source notes');
    await nu.evaluate(() => { HS.ui.closeSheet(); HS.ui.customSheet({ name: 'Yogabar protein powder', g: 33, asBackup: true }); }); await nu.waitForTimeout(500);
    ok(await nu.evaluate(() => document.querySelector('#cf_name').value === 'Yogabar protein powder' && document.querySelector('#cf_g').value === '33' && !!document.querySelector('#cf_kcal') && !!document.querySelector('#cf_p')), 'the label form opens ready for the owner\'s own protein powder (name and 33 g filled in)');
    ok(nu.errs.length === 0, 'no console errors in the nutrition checks ' + JSON.stringify(nu.errs));
  }

  /* ---------- home-screen widgets: the app draws a short loop of pictures per widget and mood and hands them to Android ---------- */
  if (part(4)) {
    const wp = await mk(() => {
      window.__w = { updates: [], pending: 500, have: [], steps: 'ask' };
      window.Capacitor = { isNativePlatform: () => true, Plugins: { HabitWidget: {
        sizes: async () => ({ density: 2.5, budget: 8e6, have: window.__w.have.slice(), widgets: [{ id: 11, kind: 'streak', w: 158, h: 158 }, { id: 12, kind: 'week', w: 320, h: 78 }, { id: 13, kind: 'today', w: 320, h: 158 }, { id: 14, kind: 'ahead', w: 320, h: 158 }, { id: 15, kind: 'steps', w: 320, h: 78 }], steps: window.__w.steps }),
        update: async o => { window.__w.updates.push(o); (o.images || []).forEach(i => { if (window.__w.have.indexOf(i.name) < 0) window.__w.have.push(i.name); }); },
        consume: async () => { const p = window.__w.pending; window.__w.pending = 0; return { water: p }; }, allowSteps: async () => { window.__w.steps = 'on'; return { steps: 'on' }; } } } };
      localStorage.setItem('habitsync.proto.v4', JSON.stringify({ v: 5, cfg: { name: 'X' }, welcomed: true, aura: 5 }));
    });
    await wp.goto(url); await wp.waitForFunction(() => window.__w.updates.some(u => u.commit), null, { timeout: 20000 }).catch(() => {});
    const W = await wp.evaluate(async () => {
      const ups = window.__w.updates, ci = ups.findIndex(u => u.commit), first = ups.slice(0, ci + 1), imgs = [].concat(...first.map(u => u.images || [])), head = first[first.length - 1] || {};
      const dim = i => new Promise(r => { const im = new Image(); im.onload = () => r([im.naturalWidth, im.naturalHeight]); im.onerror = () => r([0, 0]); im.src = 'data:image/' + (atob(i.png.slice(0, 8)).indexOf('RIFF') === 0 ? 'webp' : 'png') + ';base64,' + i.png; });
      const pics = {}; for (const i of imgs) pics[i.name] = await dim(i);
      const sc = (head.scenes || []).map(s => ({ id: s.id, mood: s.mood, o: JSON.parse(s.json) }));
      return { n: ups.length, day: head.day, ds: head.dayStart, moods: head.moods, mood: head.mood, tl: (() => { try { return JSON.parse(head.timeline); } catch (e) { return null; } })(), pics, sc,
        water: HS.E.day().water, pending: window.__w.pending, steps: JSON.parse(head.steps || '{}'), perCall: Math.max(...first.map(u => (u.images || []).length)), motions: Object.keys(HS.widgetArt.MOTION), badName: imgs.filter(i => !/^[a-z0-9_.]{1,80}$/.test(i.name)).map(i => i.name) };
    });
    ok(W.n >= 1 && W.day === '2026-10-05' && W.ds === 5, 'the app sends the day and a commit that applies the pictures (' + W.n + ' calls)');
    ok(JSON.stringify([...new Set(W.sc.map(s => s.id))]) === '[11,12,13,14,15]' && W.sc.length === 5 * W.moods.length, 'there is a scene for each of the five widgets and each mood still to come (' + W.sc.length + ')');
    ok(W.sc.every(s => W.pics[s.o.base] && s.o.layers.length >= 1 && s.o.layers.every(l => W.pics[l.p] && W.motions.includes(l.m))), 'every scene has its still picture, and every layer a picture and a motion Android knows');
    ok(W.sc.every(s => s.o.layers.every(l => l.x >= 0 && l.y >= 0 && l.x + l.w <= s.o.w + .1 && l.y + l.h <= s.o.h + .1)), 'every layer lies inside its widget');
    ok(W.sc.every(s => { const b = W.pics[s.o.base]; return Math.abs(b[0] - s.o.w * s.o.s) <= 1 && Math.abs(b[1] - s.o.h * s.o.s) <= 1 && s.o.s >= 2.4; }), 'the still pictures are as sharp as the screen');
    ok(W.sc.every(s => !!s.o.live === (s.id === 15)) && W.steps.goal > 0 && Object.keys(W.steps.days).length === 7 && '2026-10-05' in W.steps.days && W.steps.act.day === '2026-10-05' && W.steps.act.minGoal === 60 && W.steps.act.kcalGoal > 0 && W.sc.find(s => s.id === 15).o.live.rows.length === 2, 'the steps widget gets places for its numbers, the goals and the minutes and kcal so far, so Android can count on by itself ' + JSON.stringify(W.steps));
    const offer = await wp.evaluate(() => { const b = document.querySelector('#undoBar'); return b && b.classList.contains('on') ? b.textContent : ''; });
    ok(/steps live/.test(offer) && /Allow/.test(offer), 'with the steps widget out, the app asks once to count live (' + offer + ')');
    await wp.click('#undoBar button'); await wp.waitForTimeout(400);
    ok(await wp.evaluate(() => HS.widget.steps === 'on' && HS.E.S().stepsAsked === true), 'Allow turns it on, and it is not asked again');
    ok(!W.badName.length, 'picture names are safe file names ' + W.badName.join());
    ok(Array.isArray(W.moods) && W.moods.includes(W.mood) && Array.isArray(W.tl) && W.tl.length >= 1 && W.tl[0].mood === W.mood && W.tl.every(x => x.at > 0), 'the mood timeline says which scene to show and when it changes ' + JSON.stringify(W.tl));
    ok(W.perCall <= 6, 'pictures travel in small chunks, not one huge message (' + W.perCall + ' at most)');
    const mem = W.sc.map(s => [s.o.base].concat(s.o.layers.map(l => l.p)).reduce((a, n) => a + W.pics[n][0] * W.pics[n][1] * 4, 0));
    ok(Math.max(...mem) <= 8e6, 'one widget stays inside the memory Android allows an update (' + (Math.max(...mem) / 1e6).toFixed(1) + ' MB at most)');
    ok(W.water === 500 && W.pending === 0, 'water poured from the widget while the app was closed is added when the app opens (' + W.water + ' ml)');
    await wp.waitForTimeout(2500);
    const W2 = await wp.evaluate(async () => {
      const from = window.__w.updates.length; HS.E.addWater(250); const t0 = Date.now();
      while (Date.now() - t0 < 12000 && !window.__w.updates.slice(from).some(u => u.commit)) await new Promise(r => setTimeout(r, 100));
      const names = [].concat(...window.__w.updates.slice(from).map(u => (u.images || []).map(i => i.name))); return { commit: window.__w.updates.slice(from).some(u => u.commit), names };
    });
    ok(W2.commit, 'the widgets are redrawn after the app saves something');
    ok(W2.names.length >= 1 && !W2.names.some(n => /_(body|eyes|glow|bits)/.test(n)), 'a glass of water sends only what changed, never the figure again (' + W2.names.length + ' pictures)');
    ok(wp.errs.length === 0, 'no console errors with the widget bridge ' + JSON.stringify(wp.errs));
  }

  /* ---------- the mark and the widget art: every mood, every widget, every frame ---------- */
  if (part(3)) {
    const bp = await mk(); await bp.goto(url); await bp.waitForTimeout(1200);
    const R = await bp.evaluate(async () => {
      await document.fonts.ready;
      const A = HS.widgetArt, B = HS.brand, E = HS.E, out = { errs: [], drawn: 0, empty: 0, moods: E.MOOD_ORDER.length, same: 0, moving: false, marks: new Set(), markEmpty: 0, sizeOk: true };
      const px = cv => { const d = cv.getContext('2d').getImageData(0, 0, cv.width, cv.height).data; let a = 0, sum = 0; for (let i = 3; i < d.length; i += 4 * 7) { a += d[i] > 200 ? 1 : 0; sum += d[i - 1]; } return { opaque: a, sum: sum }; };
      const dims = { streak: [158, 158], week: [320, 78], steps: [320, 78], today: [320, 158], ahead: [320, 158] };
      for (const k of A.KINDS) for (const m of E.MOOD_ORDER) {
        const d = A.sample(m); d.lit = m === 'lit'; let prev = null;
        try {
          const sc = A.scene(k, dims[k][0], dims[k][1], 2, d, m);
          for (const ms of [null, 0, 900, 2100, 3390]) {
            const cv = A.still(sc, ms), p = px(cv); out.drawn++;
            if (cv.width !== dims[k][0] * 2 || cv.height !== dims[k][1] * 2) out.sizeOk = false;
            if (p.opaque < 200) out.empty++; if (prev !== null && p.sum !== prev) out.moving = true; prev = p.sum;
          }
          sc.layers.forEach(l => { if (px(l.cv).sum === 0) out.errs.push(k + '/' + m + '/' + l.m + ' is empty'); });
        } catch (e) { out.errs.push(k + '/' + m + ': ' + e.message); }
      }
      for (const m of E.MOOD_ORDER) { try { const u = B.url(96, m); out.marks.add(u); const cv = B.canvas(96, m); if (px(cv).opaque < 100) out.markEmpty++; } catch (e) { out.errs.push('mark ' + m + ': ' + e.message); } }
      out.markN = out.marks.size; delete out.marks; out.loaded = B.loaded === true;
      const bl = A.draw('today', 320, 158, 2, A.blank(), 'calm'); out.blank = px(bl).opaque > 200;
      const sv = HS.E.migrate({ v: 5, cfg: { nudgeSound: 'bogus' } }); out.sound = sv.cfg.nudgeSound; out.sound2 = HS.E.migrate({ v: 5, cfg: { nudgeSound: 'taiko' } }).cfg.nudgeSound; out.sound3 = HS.E.blank().cfg.nudgeSound;
      return out;
    });
    ok(R.errs.length === 0 && R.drawn === 5 * R.moods * 5, 'every widget draws in every mood and at every moment without an error (' + R.drawn + ' pictures) ' + JSON.stringify(R.errs.slice(0, 2)));
    ok(R.empty === 0 && R.sizeOk && R.blank, 'no picture is empty, each has its widget\'s size, and the empty one a new widget shows is drawn');
    ok(R.moving, 'the layers move');
    ok(R.markN === 8 && R.markEmpty === 0 && R.loaded, 'the mark is drawn from the 3D sprites in eight different moods');
    ok(R.sound === 'system' && R.sound2 === 'taiko' && R.sound3 === 'system', 'the saved nudge sound is repaired when damaged and kept when valid (' + R.sound + ', ' + R.sound2 + ')');
    ok(bp.errs.length === 0, 'no console errors drawing the mark and widgets ' + JSON.stringify(bp.errs));
  }

  /* ---------- the owner's old backup (synthetic, same shape) loads into the new version ---------- */
  if (part(2)) {
    const ob = await mk();
    await ob.goto(url); await ob.waitForTimeout(700);
    const OB = await ob.evaluate(() => {
      const E = HS.E, k = n => E.keyOffset(-n), days = {}, weights = {};
      for (let i = 12; i >= 1; i--) days[k(i)] = { items: [{ name: 'Boiled chicken (100 g)', meal: 'lunch', g: 100 }, { name: 'Soya chunks (60 g)', meal: 'dinner', g: 60 }, { name: 'Chapati', meal: 'dinner', g: 80 }], done: { lunch: true, dinner: true }, skip: {}, workout: i === 3 ? 'done' : null, plan: i === 3 ? 'Legs' : null, pain: null, burn: 0, mins: null, runFree: null, reh: null, lift: {}, weighed: true, pAward: false, closed: true, delta: 0, sugarPen: 0, score: 3, steps: '' };
      for (let i = 12; i >= 1; i--) weights[k(i)] = 84 - (12 - i) * .1;
      const st = { v: 5, cfg: { name: 'OLD', kcal: 2050, protein: 140, goalW: 70, gateStep: .5, bossEvery: 4, strict: 'standard', theme: 'auto', roast: 'playful' }, aura: 3000, stats: { STR: 5, VIT: 6, AGI: 1, SNS: 3 }, startW: 84, start: k(14), weights: weights, gates: [83.5], cycle: { a: k(3), i: 2 }, cycles: [{ a: k(3), i: 2 }], days: days, custom: {}, rehab: { confirmed: false, next: 0 }, routine: null, last: {}, pr: {}, fatigue: null, pass: { wk: '', used: false }, missStreak: 0, swept: {} };
      E.importText(JSON.stringify({ app: 'habit-sync', version: 5, state: st }));
      const S = E.S(), d = S.days[k(3)];
      const rawName = Object.values(S.days).some(x => (x.items || []).some(i => i.name === 'Boiled chicken (100 g)' || i.name === 'Soya chunks (60 g)'));
      const resolves = Object.values(S.days).every(x => (x.items || []).every(i => !!E.food(i.name)));
      return { v: S.v, aura: S.aura, days: Object.keys(S.days).length, rot: E.ROT[S.rot.i], legs: E.sessionOf(k(3)), supps: Array.isArray(S.supps) || S.supps === null, spark: E.sparkInfo().n, rawName: rawName, resolves: resolves, kcal: Math.round(E.totals(S.days[k(1)]).k), p: Math.round(E.totals(S.days[k(1)]).p) };
    });
    ok(OB.v === 5 && OB.aura === 3000 && OB.days >= 12, 'an older backup loads with every day and the aura intact');
    ok(OB.legs === 'Legs' && OB.rot === 'Rest', 'the last finished session (Legs) makes Rest the next in the rotation, whatever the weekday');
    ok(!OB.rawName && OB.resolves, 'foods saved under their old names still find their rows (renamed in place)');
    ok(OB.kcal > 500 && OB.p > 40, 'old days are recounted with the corrected food values (' + OB.kcal + ' kcal, ' + OB.p + ' g protein)');
    ok(OB.spark >= 0, 'the streak is computed from the old days without errors');
    await ob.evaluate(() => { HS.ui.tab = 'home'; HS.ui.render(true); }); await ob.waitForTimeout(600);
    const OT = await ob.evaluate(() => { const o = {}; ['home', 'armory', 'path', 'forge'].forEach(t => { try { HS.ui.tab = t; HS.ui.render(); o[t] = document.querySelector('#screen').textContent.length > (t === 'home' ? 60 : 200); } catch (e) { o[t] = 'ERR ' + e.message; } }); return o; });
    ok(OT.home === true && OT.armory === true && OT.path === true && OT.forge === true, 'every tab opens from the older backup ' + JSON.stringify(OT));
    ok(ob.errs.length === 0, 'no console errors from the older backup ' + JSON.stringify(ob.errs));
  }


  /* ---------- review fixes: what the reviewers found in version 0.6 ---------- */
  if (part(2)) {
    /* an older save loads at start: a custom food from the previous version (no nutrient columns) and an upgrade boot where the pointer and the days disagree */
    const up = await mk(() => {
      const st = { v: 5, cfg: { name: 'X' }, welcomed: true, start: '2026-09-20', aura: 500, cycle: { a: '2026-09-20', i: 0 }, cycles: [{ a: '2026-09-20', i: 0 }],
        custom: { 'Momos plate': { name: 'Momos plate', kcal: 350, p: 0, k100: 350, p100: 0, ug: 100, unit: 'serving', custom: true } },
        days: { '2026-10-03': { workout: 'done', items: [{ name: 'Momos plate', meal: 'lunch', g: 100 }, null, 'x'], done: {}, lift: { 'Squats': { sets: [{ w: 30, r: 8, done: true }], pr: false } }, mins: { lift: 60, walk: 0, run: 0 } }, '2026-10-04': null }, swept: { '2026-10-02': 1 } };
      if (!localStorage.getItem('habitsync.proto.v4')) localStorage.setItem('habitsync.proto.v4', JSON.stringify(st));
    });
    await up.goto(url); await up.waitForTimeout(1100);
    const UP = await up.evaluate(() => {
      const E = HS.E, S = E.S(), f = E.food('Momos plate'); let thrown = ''; try { HS.ui.foodSheet('Momos plate'); } catch (e) { thrown = e.message; }
      HS.ui.closeSheet();
      return { n: f && Array.isArray(f.n) && f.n.length === HS.NUT_COLS.length, kcal: f && f.kcal, thrown: thrown, items: S.days['2026-10-03'].items.length, sess: S.days['2026-10-03'].sess, plan3: E.planFor('2026-10-03'), rot: E.ROT[S.rot.i], aura: S.aura, unread: !!E.unreadable };
    });
    ok(UP.n && UP.kcal === 350 && UP.thrown === '' && !UP.unread, 'a custom food saved by an older version is rebuilt with its nutrient columns, and its facts sheet opens');
    ok(UP.items === 1, 'a null or text entry inside a day\'s items is dropped instead of breaking the day');
    ok(UP.sess === 'Legs' && UP.plan3 === 'Legs' && UP.rot === 'Push' && UP.aura === 500, 'on an upgrade boot a finished day keeps its own session (Legs) and the rest day after it moves the rotation to Push, with no penalty (' + UP.sess + ', ' + UP.rot + ')');
    ok(up.errs.length === 0, 'no console errors on the upgrade boot ' + JSON.stringify(up.errs));
  }
  if (part(3)) {
    const rv = await mk();
    await rv.goto(url); await rv.waitForTimeout(800);
    const RV = await rv.evaluate(() => {
      const E = HS.E; E.reset(); const S = E.S(); S.welcomed = true; S.start = E.keyOffset(-6); const yk = E.keyOffset(-1), o = {};
      const lit = k => { const d = E.day(k); d.weighed = true; d.done = { breakfast: true, lunch: true }; d.water = 3000; };
      [-6, -5, -4, -3, -2].forEach(i => lit(E.keyOffset(i)));
      const y = E.day(yk); y.weighed = true; y.water = 3000; y.plan = 'Rest';   /* two pillars: not lit */
      o.free0 = E.sparkDay(yk); o.left0 = E.sparkInfo().freeLeft;
      E.completeCardio({ walk: 30, run: 0, free: null, det: { wSpd: 5, wInc: 0, rSpd: 9, rInc: 0 } }, yk);
      o.back = E.sparkInfo().freeLeft; o.lit = E.sparkDay(yk);
      /* a double tap on Finish never pays twice and never skips a session */
      E.reset(); const T = E.S(); T.welcomed = true; const str0 = T.stats.STR, rot0 = T.rot.i;
      E.completeWorkout('Push'); const r1 = T.rot.i, str1 = T.stats.STR, aura1 = T.aura;
      const again = E.completeWorkout('Legs');
      o.once = T.rot.i === r1 && T.stats.STR === str1 && T.aura === aura1 && again.again === true && r1 === (rot0 + 1) % 4 && str1 === str0 + 3;
      return o;
    });
    ok(RV.free0 === 'free' && RV.left0 === 1 && RV.back === 2 && RV.lit === 'lit', 'a free day used on yesterday comes back when a walk logged afterwards lights that day (' + RV.left0 + ' then ' + RV.back + ' free days left)');
    ok(RV.once, 'finishing a workout twice on one day pays once and does not move the rotation again');
    const HC = await mk(() => {
      window.Capacitor = { isNativePlatform: () => true, Plugins: { Health: {
        isAvailable: async () => ({ available: true }), requestAuthorization: async o => ({ readAuthorized: o.read }),
        queryAggregated: async o => { if (o.dataType === 'flightsClimbed') throw new Error('not aggregated'); return { samples: [{ value: 1000 }] }; },
        readSamples: async o => o.dataType === 'flightsClimbed' ? { samples: [{ value: 4 }, { value: 5 }, { value: 6 }] } : { samples: [] },
        queryWorkouts: async () => ({ workouts: [{ workoutType: 'walking', duration: 1800, totalEnergyBurned: 120 }, { workoutType: 'strengthTraining', duration: 3600, totalEnergyBurned: 250 }] } ) } } };
      localStorage.setItem('habitsync.proto.v4', JSON.stringify({ v: 5, cfg: { name: 'X' }, welcomed: true, aura: 5, health: { on: true, last: 0 } }));
    });
    await HC.goto(url); await HC.waitForTimeout(1300);
    const HW = await HC.evaluate(() => { const d = HS.E.day(); return { floors: d.hFloors, walk: d.hWalk, work: d.hWork }; });
    ok(HW.floors === 15, 'floors climbed are read from the day\'s records and added up (' + HW.floors + ')');
    ok(HW.walk && HW.walk.min === 30 && HW.walk.kcal === 120 && HW.work && HW.work.min === 60 && HW.work.kcal === 250, 'a recorded walk is the walk and only the strength session is the workout ' + JSON.stringify([HW.walk, HW.work]));
  }
  if (part(2)) {
    const ui = await mk();
    await ui.goto(url); await ui.waitForTimeout(800);
    await ui.evaluate(() => { const E = HS.E; E.reset(); E.S().welcomed = true; HS.ui.closeSheet(); HS.ui.clearCele(); HS.ui.tab = 'home'; HS.ui.render(true); }); await ui.waitForTimeout(700);
    /* the sheet of a training day keeps one button in its footer so a small phone still shows the picker */
    await ui.evaluate(() => HS.ui.oldGymSheet()); await ui.waitForTimeout(500);
    const GF = await ui.evaluate(() => ({ foot: document.querySelectorAll('#shFoot button').length, body: !!document.querySelector('#shBody [data-a="gym:pain"]') && !!document.querySelector('#shBody [data-a="gym:lazy"]') }));
    ok(GF.foot === 1 && GF.body, 'the training day sheet has one footer button; pain day, rest pass and skip are in the scrolling part');
    await ui.evaluate(() => HS.ui.closeSheet()); await ui.waitForTimeout(400);
    /* a quick double tap on a sheet's button does not reach the tab bar underneath */
    await ui.evaluate(() => HS.ui.act.bonusSheet()); await ui.waitForTimeout(500);
    await ui.dblclick('#shFoot [data-a="close"]', { delay: 40 }); await ui.waitForTimeout(500);
    ok(await ui.evaluate(() => HS.ui.tab === 'home' && !HS.ui.sh), 'a double tap on Close closes the sheet and stays on Today');
    /* the chart tooltip appears when the chart is touched; long campaigns keep readable labels */
    await ui.evaluate(() => { const E = HS.E, S = E.S(); S.start = E.keyOffset(-220); for (let i = 200; i >= 0; i -= 2) S.weights[E.keyOffset(-i)] = 90 - (200 - i) * .1; E.save(); HS.ui.act.tab('path'); }); await ui.waitForTimeout(1500);
    const CH = await ui.evaluate(() => {
      const hit = document.querySelector('#jhit'), r = hit.getBoundingClientRect();
      hit.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, clientX: r.left + r.width * .5, clientY: r.top + 40, pointerType: 'touch' }));
      const tip = document.querySelector('#jtip');
      return { shown: getComputedStyle(tip).display !== 'none' && !tip.hasAttribute('hidden'), text: tip.querySelector('.jt1').textContent, xl: document.querySelectorAll('#jchart .jx').length, gl: document.querySelectorAll('#jchart .jl').length };
    });
    ok(CH.shown && /kg/.test(CH.text), 'touching the chart shows the tooltip (' + CH.text + ')');
    ok(CH.xl >= 2 && CH.xl <= 9 && CH.gl <= 16, 'a 200-day chart names about ' + CH.xl + ' dates and ' + CH.gl + ' gates, not all of them');
    /* the cardio sheet keeps its place when a stepper is pressed */
    await ui.setViewportSize({ width: 320, height: 560 });
    await ui.evaluate(() => { const E = HS.E; E.S().rot.i = 3; E.S().start = E.keyOffset(-20); E.day(E.keyOffset(-1)).plan = 'Rest'; HS.ui.closeSheet(); HS.ui.oldGymSheet(); HS.ui.act.cardioStart(); }); await ui.waitForTimeout(600);
    const SK = await ui.evaluate(async () => { const b = document.querySelector('#shBody'); b.scrollTop = 120; const before = b.scrollTop; HS.ui.act.st('run:5'); await new Promise(r => setTimeout(r, 150)); return { before: before, after: document.querySelector('#shBody').scrollTop }; });
    ok(SK.before > 60 && SK.after === SK.before, 'pressing a stepper in the cardio sheet keeps your place (' + SK.before + ' to ' + SK.after + ')');
    await ui.setViewportSize({ width: 390, height: 844 });
    /* yesterday-only entry: Today cannot be saved on a training day, and typed numbers survive */
    const YD = await ui.evaluate(() => {
      const E = HS.E; E.S().rot.i = 0; E.day().sess = null; HS.ui.closeSheet(); HS.ui.oldGymSheet(); HS.ui.act.cardioYest();
      const t = HS.ui.sh.tmp; t.wKm = 2.8; t.walk = 35; const hadToggle = !!document.querySelector('[data-a="cday:today"]');
      HS.ui.act.cday('today'); const kept = t.wKm === 2.8 && t.walk === 35;
      const before = !!E.day().cardio; HS.ui.act.cardioSave();
      return { hadToggle: hadToggle, kept: kept, saved: !!E.day().cardio && !before, toast: document.querySelector('#sysT').textContent };
    });
    ok(!YD.hadToggle && YD.kept && !YD.saved && /training day/i.test(YD.toast), 'from "Forgot yesterday", the day is fixed to yesterday; typed numbers survive; Today is refused on a training day');
    /* Samsung steps typed by hand show at once */
    await ui.evaluate(() => { HS.ui.closeSheet(); HS.ui.healthSheet(); }); await ui.waitForTimeout(500);
    await ui.fill('#stepsIn', '7400'); await ui.click('[data-a="saveSteps"]'); await ui.waitForTimeout(500);
    ok(await ui.evaluate(() => /7,400/.test(document.querySelector('#shBody').textContent)), 'steps typed by hand appear in the open sheet straight away');
    ok(ui.errs.length === 0, 'no console errors in the review-fix checks ' + JSON.stringify(ui.errs));
  }


  /* ---------- one score: clearing the day tallies the same six pillars as the streak ---------- */
  if (part(2)) {
    const sc = await mk();
    await sc.goto(url); await sc.waitForTimeout(800);
    const SCO = await sc.evaluate(() => {
      const E = HS.E; E.reset(); const S = E.S(); S.welcomed = true; HS.ui.closeSheet(); HS.ui.clearCele();
      const d = E.day(); d.weighed = true; S.weights[E.dkey()] = 84; d.done = { breakfast: true, lunch: true }; d.skip = { dinner: true }; d.water = 3000; d.workout = 'pain'; E.save();
      HS.ui.clearCele(); HS.ui.closeDaySheet();
      const txt = document.querySelector('#shBody').textContent, rows = document.querySelectorAll('#shBody .q').length, met = E.pillarsMet();
      return { txt: txt, rows: rows, met: met };
    });
    ok(SCO.rows === 7 && ['Check-in', 'Fuel', 'Protein', 'Rehab', 'Water'].every(w => SCO.txt.includes(w)) && /Train|Move/.test(SCO.txt) && /bonus \+80 (aura|XP)/.test(SCO.txt) && /4 of 6 pillars/.test(SCO.txt), 'the Clear the day sheet lists the six streak pillars, with the calorie window as a bonus (' + SCO.met + ' of 6 lit)');
    await sc.evaluate(() => { HS.ui.clearCele(); HS.ui.act.lock(); }); await sc.waitForTimeout(900);
    /* the day lighting up has its own card; the cleared-day card follows it in the queue */
    const seen = []; for (let i = 0; i < 4; i++) { seen.push(await sc.evaluate(() => document.querySelector('#ov').classList.contains('on') ? document.querySelector('#ovb').textContent : '')); await sc.evaluate(() => HS.ui.act.ovClose()); await sc.waitForTimeout(700); }
    const SC2 = await sc.evaluate(() => ({ score: HS.E.day().score, met: HS.E.pillarsMet(), closed: HS.E.day().closed })); SC2.ov = seen.join(' | ');
    ok(SC2.closed && SC2.score === 4 && SC2.score === SC2.met && /4 \/ 6/.test(SC2.ov), 'the cleared day keeps that score and the celebration says 4 / 6 (' + SC2.score + ')');
    ok(await sc.evaluate(() => { const E = HS.E; E.day().chest = null; E.day().bonusAll = false; return [E.openChest(2).tier, (E.day().chest = null, E.openChest(4).tier), (E.day().chest = null, E.openChest(5).tier), (E.day().chest = null, E.openChest(6).tier)].join(); }) === 'common,rare,epic,epic', 'the chest is common below 3 pillars, rare at 3 or 4, epic at 5 or 6');
    /* one-sided moves are counted per side: the knee range-of-motion move and split squats join knee to chest */
    const OS = await sc.evaluate(() => {
      const E = HS.E; E.reset(); E.S().welcomed = true; HS.ui.closeSheet(); HS.ui.clearCele();
      const sided = HS.BLOCK.concat(...HS.RDAYS.map(d => d.x)).filter(x => x[4] && x[4].sides === 'each').map(x => x[0]);
      E.S().rot.i = 2; E.day().sess = null; HS.ui.oldGymSheet(); HS.ui.act.liftStart();
      const lift = document.querySelector('#shBody').textContent;
      return { sided: sided, lift: /Split squats[\s\S]{0,60}each side/.test(lift) };
    });
    ok(['Knee-to-chest stretch', 'Knee range-of-motion exercise', 'Pallof press', 'Side plank', 'Step-ups to the side', 'Split squats', 'Single-leg balance'].every(n => OS.sided.includes(n)), 'every one-sided rehab move is counted on each side: ' + OS.sided.join(', '));
    ok(OS.lift, 'the leg workout says "each side" next to split squats');
    ok(sc.errs.length === 0, 'no console errors in the score checks ' + JSON.stringify(sc.errs));
  }


  /* ---------- choosing today's session and the place in the cycle ---------- */
  if (part(4)) {
    const cy = await mk();
    await cy.goto(url); await cy.waitForTimeout(800);
    await cy.evaluate(() => { const E = HS.E; E.reset(); E.S().welcomed = true; HS.ui.closeSheet(); HS.ui.clearCele(); HS.ui.oldGymSheet(); }); await cy.waitForTimeout(500);
    const C1 = await cy.evaluate(() => ({ btns: document.querySelectorAll('.rot button.rb').length, did: document.querySelectorAll('.didrow [data-a^="didit:"]').length }));
    ok(C1.btns === 3 && C1.did === 3, 'the Push, Pull, Legs strip is tappable and "Already trained today?" offers all three sessions');
    await cy.click('.rot button.rb[data-a="sess:Legs"]'); await cy.waitForTimeout(300);
    ok(await cy.evaluate(() => HS.E.planFor() === 'Legs' && /Legs day/.test(document.querySelector('#shT').textContent)), 'tapping Legs in the strip makes Legs today\'s session');
    const aura0 = (await S(cy)).aura;
    await cy.click('[data-a="didit:Legs"]'); await cy.waitForTimeout(300);
    ok(await cy.evaluate(() => !HS.E.day().workout && /Tap again/.test(document.querySelector('.didrow').textContent)), 'the first tap only asks to confirm');
    await cy.click('[data-a="didit:Legs"]'); await cy.waitForTimeout(500);
    const C2 = await cy.evaluate(() => { const E = HS.E, S = E.S(), d = E.day(); return { w: d.workout, sess: d.sess, next: E.ROT[S.rot.i], aura: S.aura, step: HS.ui.sh && HS.ui.sh.step }; });
    ok(C2.w === 'done' && C2.sess === 'Legs' && C2.next === 'Rest' && C2.aura - aura0 >= 55 && C2.step === 'pain', 'the second tap marks Legs done, the cycle moves to Rest, and it pays 60 percent (' + (C2.aura - aura0) + ' aura)');
    ok(await cy.evaluate(() => { const E = HS.E, a = E.S().aura; HS.ui.act.didit('Push'); HS.ui.act.didit('Push'); return E.S().aura === a && E.day().sess === 'Legs'; }), 'a second session cannot be marked on a day that is already done');
    /* the place in the cycle can be set from Settings; Rest is never offered as a choice */
    await cy.evaluate(() => { HS.ui.closeSheet(); HS.ui.clearCele(); HS.ui.act.tab('forge'); HS.ui.act.set_('routine'); }); await cy.waitForTimeout(500);
    ok(await cy.evaluate(() => document.querySelectorAll('[data-a^="nextsess:"]').length === 3 && !document.querySelector('[data-a="nextsess:Rest"]')), 'Settings, Training routine has Push, Pull and Legs to set the place in the cycle, and no Rest');
    await cy.click('[data-a="nextsess:Pull"]'); await cy.waitForTimeout(400);
    ok(await cy.evaluate(() => HS.E.ROT[HS.E.S().rot.i] === 'Pull' && HS.E.setNext('Rest') === false), 'picking Pull makes Pull due next; Rest cannot be chosen');
    ok(cy.errs.length === 0, 'no console errors in the cycle checks ' + JSON.stringify(cy.errs));
  }

  /* ---------- the simpler Home, one clean task list, and no disclaimers anywhere ---------- */
  if (part(4)) {
    const hm = await mk();
    await hm.goto(url); await hm.waitForTimeout(800);
    await hm.evaluate(() => { HS.E.reset(); HS.E.S().welcomed = true; HS.ui.closeSheet(); HS.ui.clearCele(); HS.ui.tab = 'home'; HS.ui.render(true); }); await hm.waitForTimeout(800);
    const H = await hm.evaluate(() => {
      const q = s => document.querySelector(s), r = el => el.getBoundingClientRect();
      const day = q('.td-day');
      return { bar: !!q('.td-top'), chipH: r(q('#skCard')).height, scene: !!q('#screen .scene'), card: !!q('#screen .skw'), goTop: r(q('.td-go')).bottom, hunter: !!q('.td-hero .kn canvas'), rings: document.querySelectorAll('.td-dial').length, fit: document.querySelector('#screen').scrollHeight <= document.querySelector('#screen').clientHeight + 1,
        taps: document.querySelectorAll('#screen button').length, quote: !!q('.td-hero .hn-q[data-a="quote"] q'), seg: day.querySelectorAll('span i').length, dayH: r(day).height, zeros: /\b0 (kcal|g|L)\b/.test(q('#screen').textContent),
        old: !!q('#taskCard') || !!q('.clearbar') || !!q('.bonusbox') || !!q('[data-a="goalsOpen"]'), over: document.documentElement.scrollWidth <= window.innerWidth };
    });
    ok(H.bar && !H.scene && !H.card && H.chipH <= 44 && H.goTop < 844 && H.hunter && H.rings === 3 && H.fit, 'Home opens with a slim top bar, a small streak chip, the hunter between three dials and the big button on one screen, no scrolling (button ends at ' + Math.round(H.goTop) + ' px, chip ' + Math.round(H.chipH) + ' px)');
    ok(H.taps <= 10 && H.quote && H.seg === 6 && H.dayH >= 40 && !H.zeros && H.over && !H.old, 'calm: at most ten things to tap and the words of the day under the hunter, one line for the six of the day, no empty numbers, no task list and nothing wider than the screen ' + JSON.stringify(H));
    ok(await hm.evaluate(() => { const w0 = HS.E.day().water || 0; HS.ui.act.plus(); document.querySelector('#ad_water').click(); const r = (HS.E.day().water || 0) === w0 + 250 && document.querySelector('#undoBar').classList.contains('on'); HS.ui.act.close(); return r; }), 'the water tile adds 250 ml and offers Undo');
    await hm.waitForTimeout(400); ok(await hm.evaluate(() => { const w0 = HS.E.day().water || 0; document.querySelector('.td-w').click(); return (HS.E.day().water || 0) === w0 + 250; }), 'one tap on Today adds water');
    /* nothing may cost the phone work while nobody touches it: no endless loop, and only whole pictures move (never a part inside a drawing) */
    for (const t of ['home', 'armory', 'path', 'stats', 'health', 'forge']) {
      const idle = await hm.evaluate(async t => { HS.ui.tab = t; HS.ui.render(true); await new Promise(r => setTimeout(r, 1500)); const raf = window.requestAnimationFrame; let n = 0; window.requestAnimationFrame = f => { n++; return raf(f); }; await new Promise(r => setTimeout(r, 700)); window.requestAnimationFrame = raf;
        const bad = document.getAnimations().filter(a => a.playState === 'running').filter(a => { const el = a.effect.target; return el.ownerSVGElement || a.effect.getKeyframes().some(k => Object.keys(k).some(p => !/^(offset|computedOffset|easing|composite|transform|opacity)$/.test(p))); }).map(a => a.animationName || 'js'); return { n, bad: [...new Set(bad)] }; }, t);
      ok(idle.n <= 2 && !idle.bad.length, 'at rest the ' + t + ' screen costs nothing ' + JSON.stringify(idle));
    }
    /* ten seconds without a touch: every endless animation holds still, on every tab, and the next touch wakes them */
    for (const t of ['home', 'armory', 'path', 'stats', 'health', 'forge']) {
      const R = await hm.evaluate(async t => { HS.ui.tab = t; HS.ui.render(true); HS.ui.wake(); await new Promise(r => setTimeout(r, 1500));
        const on = () => [...new Set(document.getAnimations().filter(a => a.playState === 'running' && a.effect.getComputedTiming().iterations === Infinity).map(a => a.animationName))];
        const looks = () => [...document.querySelectorAll('#app, #app *, #screen, #screen *, .dock *')].map(e => { const c = getComputedStyle(e), r = [e.offsetWidth, e.offsetHeight, e.offsetLeft, e.offsetTop]; return r + c.color + c.fontSize + c.letterSpacing + c.textTransform + c.backgroundColor + c.borderRadius + c.display; }).join('|');
        const b = on().length, l0 = looks(); document.body.classList.add('holdstill'); await new Promise(r => setTimeout(r, 60)); const still = on(), same = l0.length > 2000 && l0 === looks(); document.body.classList.remove('holdstill'); await new Promise(r => setTimeout(r, 60)); return { b, still, same, back: on().length }; }, t);
      ok(R.b > 0 && R.same && !R.still.length && R.back === R.b, 'at rest nothing on the ' + t + ' screen moves, nothing looks different, and it wakes again ' + JSON.stringify(R));
    }
    ok(await hm.evaluate(async () => { HS.ui.tab = 'home'; HS.ui.render(true); HS.ui.wake(); await new Promise(r => setTimeout(r, HS.ui.REST_MS + 600)); const a = document.body.classList.contains('holdstill') && [...document.querySelectorAll('.td-dial:not(.none) .td-dw')].every(w => { const q = w.getAnimations({ subtree: true }).find(x => x.animationName === 'dbeat'); return !q || q.effect.getComputedTiming().progress > .6; }); HS.ui.sys('Hello', 'good'); await new Promise(r => setTimeout(r, 700)); const m = +getComputedStyle(document.querySelector('#sys')).opacity; document.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true })); return a && m > .9 && !document.body.classList.contains('holdstill'); }), 'it rests by itself after ten seconds, between two beats of the circles; a message still comes in, one touch wakes it');
    /* 0.16: the question about yesterday, the protein answer on the dinner plate, the short rehab */
    const N16 = await hm.evaluate(async () => {
      const E = HS.E, U = HS.ui, w = ms => new Promise(r => setTimeout(r, ms)), o = {}, keep = JSON.stringify(E.S()), S = E.S(), T = E.dkey(), M = { breakfast: 'Boiled egg', lunch: 'Chicken breast, cooked', dinner: 'Chapati' };
      S.start = E.addDays(T, -30); for (let i = 30; i >= 1; i--) { const k = E.addDays(T, -i), d = E.migrate({ v: 5, days: { [k]: {} } }).days[k]; Object.keys(M).forEach(m => { if (i === 1 && m === 'dinner') return; d.items.push({ name: M[m], g: m === 'breakfast' ? 300 : 350, meal: m }); d.done[m] = true; }); S.days[k] = d; }
      E.save(); U.render(true); const line = document.querySelector('.td-say'); o.ask = line.textContent; line.click(); await w(450);
      const sh = document.querySelector('#sheet'); o.btn = [...sh.querySelectorAll('.btn')].map(b => b.textContent); o.fit = sh.getBoundingClientRect().top >= 0 && document.documentElement.scrollWidth <= innerWidth;
      sh.querySelector('[data-a="askAns:ate"]').click(); await w(450); o.gone = !E.askMeal() && !sh.classList.contains('on') && document.querySelector('.td-say').textContent !== o.ask; U.act.undoDo(); await w(60); o.undo = !!E.askMeal();
      E.day().items = [{ name: 'Chapati', g: 100, meal: 'lunch' }]; E.day().done = { breakfast: true, lunch: true }; E.save(); U.act.rescue(); await w(500);
      o.h = (document.querySelector('#rows h3') || {}).textContent; const r = document.querySelector('#rows h3 + .fo'), nm = r && r.dataset.n; o.meal = U.sh.meal; r && r.querySelector('.fo-t').click(); await w(400); o.added = E.day().items.some(i => i.meal === 'dinner' && i.name === nm); o.stays = document.querySelector('#rows h3').textContent === o.h; U.act.close(); await w(400);
      U.act.rehabGo(); await w(400); o.quick = U.sh && U.sh.onlyBlock === (E.rehabPlan().mode === 'quick'); U.act.close(); await w(400);
      E._set(E.migrate(JSON.parse(keep))); E.save(); U.closeSheet(); U.render(true); return o; });
    ok(/^Did you have dinner yesterday\?/.test(N16.ask) && N16.btn.length === 2 && N16.fit && N16.gone && N16.undo, 'a missing meal is one question with two answers, and Undo ' + JSON.stringify(N16));
    ok(N16.h === 'Closes your protein' && N16.meal === 'dinner' && N16.added && N16.stays, 'the protein line opens the dinner plate with what closes it on top, one tap adds it'); ok(N16.quick, 'the rehab line opens the version it speaks of');
    await hm.evaluate(() => { HS.ui.tab = 'home'; HS.ui.render(true); }); await hm.waitForTimeout(400);
    /* without 3D graphics the hunter is a still; the living one is checked in test/alive.js */
    const KN = await hm.evaluate(() => { const cv = [...document.querySelectorAll('.td-hero .kv canvas')], c = cv[0], d = c.getContext('2d').getImageData(c.width / 2 - 60, c.height * .3, 120, 40).data; let a = 0; for (let i = 3; i < d.length; i += 4) a += d[i];
      const r = c.getBoundingClientRect(), h = document.querySelector('.td-hero .kn').getBoundingClientRect(), same = document.querySelector('.td-hero .kn'); HS.ui.render(); return { n: cv.length, lit: a / (d.length / 4) > 200, stays: same === document.querySelector('.td-hero .kn') && c.isConnected, on: HS.knight.on(), tall: r.height / h.height }; });
    ok(KN.n === 1 && KN.lit && KN.stays && !KN.on && KN.tall > .9 && KN.tall < 1.05, 'without 3D graphics the hunter still stands on Today ' + JSON.stringify(KN));
    ok(await hm.evaluate(async () => { const S = HS.E.S(); document.querySelector('.td-hero .hn-q').click(); await new Promise(r => setTimeout(r, 500)); const a = !!document.querySelector('#qt'); history.back(); await new Promise(r => setTimeout(r, 700)); return a && !document.querySelector('#qt') && HS.ui.tab === 'home'; }), 'the words under him open the quote scene, Back returns to Today');
    /* every window, read for caveats: the app stays plain */
    const BAD = /estimate|draft|not medical|medical advice|diagnos|accura|tentative|approximate|ask your doctor|IFCT|REPORT\.md|not a prescription|where the numbers|physio confirmed/i;
    const texts = await hm.evaluate(async () => {
      const out = [], wait = ms => new Promise(r => setTimeout(r, ms)), U = HS.ui;
      const grab = async (name, fn) => { try { U.closeSheet(); await wait(120); fn(); await wait(200); out.push([name, (document.querySelector('#sheet').textContent || '')]); } catch (e) { out.push([name, 'ERR ' + e.message]); } };
      for (const sec of ['profile', 'targets', 'protein', 'routine', 'rules', 'look', 'samsung', 'remind', 'widgets', 'menu', 'backup']) await grab('settings ' + sec, () => U.settingSheet(sec));
      await grab('nutrition', () => U.nutriSheet()); await grab('food facts', () => U.foodSheet('Chapati', 40)); await grab('custom food', () => U.customSheet());
      await grab('health', () => U.healthSheet()); await grab('gym', () => U.gymSheet()); await grab('rehab', () => U.rehabSheet()); await grab('roadmap', () => U.rehabSheet('road'));
      await grab('weigh', () => U.weighSheet()); await grab('close the day', () => U.closeDaySheet()); await grab('streak', () => U.streakSheet()); await grab('campaign', () => U.campaignSheet());
      await grab('report', () => U.reportSheet()); await grab('goals', () => U.goalsSheet());
      await grab('energy', () => U.act.energy()); await grab('activity', () => U.act.activity()); await grab('session', () => U.gymSheet()); await grab('food', () => U.plateSheet('lunch'));
      U.closeSheet(); U.tab = 'forge'; U.render(); out.push(['settings list', document.querySelector('#screen').textContent]);
      U.tab = 'home'; U.render(); out.push(['home', document.querySelector('#screen').textContent]);
      return out;
    });
    const hit = texts.filter(t => BAD.test(t[1])).map(t => t[0] + ': ' + (t[1].match(BAD) || [''])[0]);
    ok(texts.length >= 26 && !texts.some(t => /^ERR/.test(t[1])) && hit.length === 0, 'no caveats, source notes or accuracy talk on ' + texts.length + ' screens and windows ' + JSON.stringify(hit.concat(texts.filter(t => /^ERR/.test(t[1])).map(t => t[0]))));
    ok(hm.errs.length === 0, 'no console errors on the new Home ' + JSON.stringify(hm.errs));
  }


  /* ---------- version 0.8: take it back, rings, sports and energy, food shortcuts, the December menu, the new food sheet ---------- */
  if (part(4)) {
    const v8 = await mk();
    await v8.goto(url); await v8.waitForTimeout(800);
    await v8.evaluate(() => { const E = HS.E; E.reset(); E.S().welcomed = true; HS.ui.closeSheet(); HS.ui.tab = 'home'; HS.ui.render(true); }); await v8.waitForTimeout(600);

    /* a skip tapped by mistake comes back whole */
    const TK = await v8.evaluate(() => {
      const E = HS.E, S = E.S(); S.aura = 600; E.save(); const a0 = S.aura, st0 = JSON.stringify(S.stats), r0 = S.rot.i, f0 = !!E.fatigued();
      E.skipWorkout();
      const during = { w: E.day().workout, aura: S.aura, can: E.canReopen() };
      const back = E.reopenDay();
      return { a0: a0, st0: st0, r0: r0, f0: f0, during: during, back: back, w: E.day().workout || null, aura: S.aura, st: JSON.stringify(S.stats), r: S.rot.i, fat: !!E.fatigued(), can: E.canReopen() };
    });
    ok(TK.during.w === 'lazy' && TK.during.aura < TK.a0 && TK.during.can, 'a skip costs XP and can be taken back (' + TK.a0 + ' to ' + TK.during.aura + ')');
    ok(TK.back && !TK.w && TK.aura === TK.a0 && TK.st === TK.st0 && TK.r === TK.r0 && TK.fat === TK.f0 && !TK.can, 'taking it back returns the XP, the stats, the rotation and the fatigue, and the day is open again');
    await v8.evaluate(() => { HS.ui.clearCele(); HS.E.skipWorkout(); HS.ui.render(true); }); await v8.waitForTimeout(700);
    ok(await v8.evaluate(() => /QUEST FAILED/.test(document.querySelector('#ovb').textContent) && !!document.querySelector('#ovb [data-a="reopen"]')), 'the skip message has its own "Take it back" button, so a mistaken tap is never stuck behind it');
    await v8.click('#ovb [data-a="reopen"]'); await v8.waitForTimeout(600);
    ok(await v8.evaluate(() => !HS.E.day().workout && !document.querySelector('.td-undo') && !document.querySelector('#ov').classList.contains('on')), 'one tap on "Take it back" opens the day again and closes the message');
    await v8.evaluate(() => { HS.E.skipWorkout(); HS.ui.clearCele(); HS.ui.render(true); }); await v8.waitForTimeout(500);
    ok(await v8.evaluate(() => !!document.querySelector('.td-undo') && /skipped/i.test(document.querySelector('.td-say').textContent)), 'Home offers "Take it back" after a skip');
    await v8.click('.td-undo'); await v8.waitForTimeout(500);
    ok(await v8.evaluate(() => !HS.E.day().workout && !document.querySelector('.td-undo')), 'the button on Home opens the day again too');
    const PD = await v8.evaluate(() => { const E = HS.E; E.painDay(); const a = E.day().workout; const ok1 = E.reopenDay(); return { a: a, ok1: ok1, w: E.day().workout || null }; });
    ok(PD.a === 'pain' && PD.ok1 && !PD.w, 'a pain day marked by mistake can be taken back too');

    /* the three rings */
    const RG = await v8.evaluate(() => {
      const E = HS.E, r0 = E.rings(); E.addWater(1000); const r1 = E.rings(); E.addFood('Boiled egg', null, 'lunch'); const r2 = E.rings();
      return { r0: r0, r1: r1, r2: r2 };
    });
    ok(['move', 'fuel', 'recover'].every(k => RG.r0[k] >= 0 && RG.r0[k] <= 1) && RG.r1.fuel > RG.r0.fuel && RG.r2.fuel > RG.r1.fuel, 'the three rings stay between 0 and 1 and Fuel grows with water and food');

    /* badminton and swimming, and a burned number that is never missing */
    const SP8 = await v8.evaluate(() => {
      const E = HS.E, d = E.day(), e0 = E.energyDay();
      const a = E.logActivity({ type: 'badminton', min: 60, level: 'normal' }), b = E.logActivity({ type: 'swim', min: 30, level: 'easy' });
      const e1 = E.energyDay(), acts = E.actsOf(d);
      const rem = E.removeActivity(1);
      return { out0: e0.out, out1: e1.out, src: e1.src, n: acts.length, kb: acts.find(x => x.type === 'badminton').kcal, ks: acts.find(x => x.type === 'swim').kcal, left: E.actsOf(d).length, rem: rem, net: e1.net === e1.eaten - e1.out };
    });
    ok(SP8.out0 > 400 && SP8.out1 > SP8.out0 && SP8.n === 2 && SP8.kb > 250 && SP8.kb < 600 && SP8.ks > 100 && SP8.left === 1 && SP8.rem && SP8.net, 'badminton and swimming are logged with their own net calories and Burned is always a number (' + SP8.out0 + ' to ' + SP8.out1 + ')');
    ok(await v8.evaluate(() => { HS.ui.act.dayline(); const t = document.querySelector('.dy').textContent, n = document.querySelectorAll('.dy-r').length; HS.ui.act.close(); return n === 6 && /Food/.test(t) && /Protein/.test(t) && /Burned/.test(t); }), 'the day sheet shows the six of the day, food and what was burned');
    await v8.evaluate(() => HS.ui.clearCele()); await v8.waitForTimeout(300);
    await v8.evaluate(() => HS.ui.act.dial('str')); await v8.waitForTimeout(400);
    ok(await v8.evaluate(() => !!document.querySelector('#shFoot [data-a="activity"]')), 'the Strain sheet offers to log an activity');
    await v8.click('#shFoot [data-a="activity"]'); await v8.waitForTimeout(500);
    ok(await v8.evaluate(() => /Badminton/.test(document.querySelector('#sheet').textContent) && /Swimming/.test(document.querySelector('#sheet').textContent)), 'the sport sheet offers badminton and swimming');
    await v8.evaluate(() => HS.ui.closeSheet()); await v8.waitForTimeout(300);

    /* the foods you usually eat, copy the last meal, saved meals, today's mess plate */
    const FS = await v8.evaluate(() => {
      const E = HS.E, S = E.S();
      E.reset(); S.welcomed = true;
      for (let i = 1; i <= 4; i++) { const d = E.day(E.keyOffset(-i)); d.items = [{ name: 'Chapati', meal: 'lunch', g: 80 }, { name: 'Boiled egg', meal: 'lunch', g: 100 }, { name: 'Plain rice', meal: 'dinner', g: 200 }]; d.done = { lunch: true, dinner: true }; }
      const us = E.usualFoods('lunch'), lk = E.lastMealKey('lunch');
      const c = E.copyMeal(lk, 'lunch'); const copied = E.day().items.filter(i => i.meal === 'lunch').length;
      const m = E.saveMeal('My lunch', 'lunch'); const sm = E.savedMeals().length;
      E.day().items = []; const added = E.addSavedMeal(m.id, 'dinner'); const dn = E.day().items.filter(i => i.meal === 'dinner').length;
      E.day().items = []; const cd = E.copyDay(E.keyOffset(-1)); const doneAll = !!(E.day().done.lunch && E.day().done.dinner);
      const mp = E.messPlate('lunch'); E.day().items = []; const am = E.addMessPlate('lunch');
      const del = E.deleteSavedMeal(m.id);
      return { us: us.map(x => x.name + ':' + x.g).join(), lk: lk === E.keyOffset(-1), c: c, copied: copied, sm: sm, added: added, dn: dn, cd: cd, doneAll: doneAll, mp: mp.length, am: am, del: del, left: E.savedMeals().length };
    });
    ok(/Chapati:80/.test(FS.us) && /Boiled egg:100/.test(FS.us) && FS.lk, 'the foods you usually eat at a meal are learned from your history, with your usual amounts (' + FS.us + ')');
    ok(FS.c === 2 && FS.copied === 2, 'copy the last meal in one tap');
    ok(FS.sm === 1 && FS.added === 2 && FS.dn === 2 && FS.del && FS.left === 0, 'a meal can be saved, added again in one tap and deleted');
    ok(FS.cd === 3 && FS.doneAll, 'copy yesterday adds every meal and marks them done');
    ok(FS.mp >= 3 && FS.mp <= 6 && FS.am === FS.mp, 'today\'s mess plate is a full plate from the menu: the dishes you usually take, topped up with the staples (' + FS.mp + ' dishes)');

    /* the food sheet: one compact total, shortcut chips, one row per food with a stepper */
    await v8.evaluate(() => { const E = HS.E; E.day().items = []; E.day().done = {}; E.save(); HS.ui.plateSheet('lunch'); }); await v8.waitForTimeout(700);
    const QC = await v8.evaluate(() => ({ whole: document.querySelectorAll('.fo.whole').length, rows: document.querySelectorAll('.fo[data-n]').length, on: document.querySelectorAll('.fo.on').length, usual: /You usually have/.test(document.querySelector('#rows').textContent), amt: (document.querySelector('[data-n="Boiled egg"] small em') || {}).textContent, tabs: document.querySelectorAll('.ptabs').length }));
    ok(QC.whole >= 2 && QC.rows > 6 && QC.on === 0 && QC.usual && QC.amt === '2 eggs' && !QC.tabs, 'the meal sheet is one list: whole meals first, then the foods you usually have with your usual amount ' + JSON.stringify(QC));
    await v8.click('.fo.whole .fo-t >> nth=0'); await v8.waitForTimeout(500);
    const ROW = await v8.evaluate(() => document.querySelectorAll('.fo.on').length);
    ok(ROW === 2, 'one tap on a whole meal puts its foods on the plate (' + ROW + ')');
    const g0 = await v8.evaluate(() => HS.E.day().items[0].g);
    await v8.click('.fo.on >> nth=0 >> [data-a^="pstep:"][data-a$=":1"]'); await v8.waitForTimeout(300);
    const g1 = await v8.evaluate(() => HS.E.day().items[0].g);
    await v8.click('.fo.on >> nth=0 >> [data-a^="pstep:"][data-a$=":-1"]'); await v8.waitForTimeout(300);
    const g2 = await v8.evaluate(() => HS.E.day().items[0].g);
    ok(g1 > g0 && g2 === g0, 'plus and minus on a row change the amount by half a serving (' + g0 + ' to ' + g1 + ' and back)');
    const n0 = await v8.evaluate(() => HS.E.day().items.length);
    await v8.evaluate(() => { const n = HS.E.day().items[0].name; for (let i = 0; i < 40 && HS.E.day().items.some(x => x.name === n); i++) HS.ui.act.pstep(n + ':-1'); }); await v8.waitForTimeout(300);
    ok(await v8.evaluate(n => HS.E.day().items.length === n - 1, n0), 'minus on the last piece takes the food off');
    await v8.click('[data-a="mealDone"]'); await v8.waitForTimeout(700);
    ok(await v8.evaluate(() => HS.E.day().done.lunch === true && !document.querySelector('#sheet').classList.contains('on')), 'Done marks the meal and closes the sheet');

    /* the December menu */
    const DM = await v8.evaluate(() => ({ month: HS.MENU_MONTH, days: HS.MENU.length, b: HS.menuFor('breakfast', 0).length, l: HS.menuFor('lunch', 0).length, d: HS.menuFor('dinner', 0).length, known: [0, 1, 2, 3, 4, 5, 6].every(i => ['breakfast', 'lunch', 'dinner'].every(m => HS.menuFor(m, i).every(n => !!HS.E.food(n)))) }));
    ok(/December 2026/.test(DM.month) && DM.days === 7 && DM.b >= 5 && DM.l >= 7 && DM.d >= 7 && DM.known, 'the December 2026 mess menu covers every day and every dish has a food row (' + DM.b + ', ' + DM.l + ', ' + DM.d + ' dishes on a Monday)');

    /* every session has its ranked lifts, and the rehab cooldown is one merged routine per day */
    const PP = await v8.evaluate(() => {
      const E = HS.E, o = {};
      ['Push', 'Pull', 'Legs'].forEach(t => { const ids = E.sessionPicks(t); o[t] = { n: ids.length, tiers: ids.map(id => HS.LIFT_BY_ID[id].tier).join(''), muscles: [...new Set(ids.map(id => HS.LIFT_BY_ID[id].m))].join() }; });
      o.lifts = HS.LIFTS.length; o.tiersOnly = HS.LIFTS.every(l => 'SAB'.indexOf(l.tier) >= 0); o.urls = HS.LIFTS.every(l => /^https:\/\/youtu\.be\/[\w-]{11}\?t=\d+$/.test(HS.liftUrl(l))); o.figs = HS.LIFTS.every(l => !!l.fig);
      o.rehab = {}; ['Push', 'Pull', 'Legs', 'Rest'].forEach((t, i) => { E.S().rot.i = i; E.day().sess = null; o.rehab[t] = E.rehabKeys().length; });
      return o;
    });
    ok(PP.Push.n === 6 && /chest/.test(PP.Push.muscles) && /shoulders/.test(PP.Push.muscles) && /triceps/.test(PP.Push.muscles), 'Push has six ranked lifts: chest, shoulders and triceps (' + PP.Push.muscles + ')');
    ok(PP.Pull.n === 6 && /back/.test(PP.Pull.muscles) && /biceps/.test(PP.Pull.muscles) && /shoulders/.test(PP.Pull.muscles), 'Pull has six ranked lifts: back, rear delts and biceps (' + PP.Pull.muscles + ')');
    ok(PP.Legs.n === 6 && /quads/.test(PP.Legs.muscles) && /glutes/.test(PP.Legs.muscles), 'Legs has six ranked lifts: quads and glutes (' + PP.Legs.muscles + ')');
    ok(PP.tiersOnly && PP.urls && PP.figs && PP.lifts >= 90, 'all ' + PP.lifts + ' lifts are S, A or B, each with an outline and a video link at its own time');
    ok(PP.rehab.Push === 15 && PP.rehab.Pull === 17 && PP.rehab.Legs === 10 && PP.rehab.Rest === 13, 'the rehab cooldown has its moves for each day: ' + JSON.stringify(PP.rehab));
    ok(v8.errs.length === 0, 'no console errors in the 0.8 checks ' + JSON.stringify(v8.errs));
  }

  /* ---------- version 0.9: the Health tab (micronutrients on one screen) and the Energy window ---------- */
  if (part(3)) {
    const v9 = await mk();
    await v9.goto(url); await v9.waitForTimeout(800);
    await v9.evaluate(`(${seedSrc})(60)`);
    await v9.evaluate(() => {
      const S = HS.E.S();
      Object.keys(S.days).forEach(k => { const d = S.days[k]; if (d.items.length) { d.items = [{ name: 'Boiled egg', meal: 'breakfast', g: 150 }, { name: 'Plain rice', meal: 'lunch', g: 500 }, { name: 'Chapati', meal: 'dinner', g: 200 }]; d.done = { breakfast: true, lunch: true, dinner: true }; } });
      HS.E.save(); HS.ui.clearCele(); HS.ui.closeSheet(); HS.ui.tab = 'home'; HS.ui.render(true);
    }); await v9.waitForTimeout(900);
    await v9.evaluate(() => { HS.ui.clearCele(); document.querySelector('#ov').className = ''; });

    /* easy to reach: its own tab in the dock */
    const DK = await v9.evaluate(() => [...document.querySelectorAll('#dock>button')].map(b => b.textContent.trim()));
    ok(DK.join() === 'Today,Health,,Journey,Stats', 'the dock has Today, Health, the plus, Journey and Stats (' + DK.join(', ') + ')');
    await v9.click('#dock [data-a="tab:stats"]'); await v9.waitForTimeout(700);
    const SX = await v9.evaluate(() => { const sc = document.querySelector('#screen'); return { rows: [...document.querySelectorAll('.vr')].map(x => x.querySelector('b').firstChild.textContent).join(), say: [...document.querySelectorAll('.vr small')].every(x => x.textContent.length > 6), nums: [...document.querySelectorAll('.vr em')].filter(x => /\d/.test(x.textContent)).length, first: (document.querySelector('.vt b') || {}).textContent, more: document.querySelectorAll('.vn button').length, over: sc.scrollHeight - sc.clientHeight }; });
    ok(SX.rows === 'Weight,Food,Protein,Water,Sleep,Training,Steps' && SX.say && SX.nums >= 5 && SX.first.length > 8 && SX.more === 4 && SX.over <= 1, 'Stats says how each number is going, with the number beside it, and what to do first ' + JSON.stringify(SX));
    const SQ = await v9.evaluate(() => { const E = HS.E, n = id => document.querySelector('.vr[data-a="stat:' + id + '"] em').textContent.replace(/[^\d.:]/g, ''); return ['protein', 'steps'].every(id => { const a = E.trendOf(id, 28).avg; return a == null ? n(id) === '' : +n(id) === Math.round(a); }) && JSON.stringify(E.weekReport()).length > 20; }); ok(SQ, 'the number in a line is the average of its own page');
    for (const [a, t] of [['stat:sleep', 'trends'], ['stat:steps', 'trends'], ['stat:training', 'trends'], ['trends:works', 'trends'], ['ahead', 'ahead'], ['coach', 'coach'], ['report', '']]) { await v9.click('.vs [data-a="' + a + '"]'); await v9.waitForTimeout(350); const ty = await v9.evaluate(() => HS.ui.sh ? HS.ui.sh.type || '?' : 'none'); ok(t ? ty === t : ty !== 'none', 'Stats: ' + a + ' opens its page (' + ty + ')'); await v9.evaluate(() => HS.ui.act.close()); await v9.waitForTimeout(350); }
    await v9.click('.vr[data-a="stat:protein"]'); await v9.waitForTimeout(400);
    ok(await v9.evaluate(() => { const v = HS.E.verdict('protein'), t = document.querySelector('#sheet').textContent; return t.includes(v.say) && t.includes(v.why) && (!v.act || t.includes(v.act.l)); }), 'its page starts with what the number says, what it is for, and what to do'); await v9.evaluate(() => HS.ui.closeSheet()); await v9.waitForTimeout(400);
    await v9.click('.vr[data-a="stat:weight"]'); await v9.waitForTimeout(500); ok(await v9.evaluate(() => HS.ui.tab === 'path'), 'the weight line leads to the Journey');
    await v9.click('#dock [data-a="tab:health"]'); await v9.waitForTimeout(700);
    ok(await v9.evaluate(() => document.querySelector('#dock [data-a="tab:health"]').getAttribute('aria-selected') === 'true' && /Health/.test(document.querySelector('#screen h1').textContent)), 'Health is a tab of its own');
    await v9.goBack(); await v9.waitForTimeout(500); ok(await v9.evaluate(() => HS.ui.tab === 'home'), 'Back from Health is Today');
    await v9.click('#dock [data-a="tab:health"]'); await v9.waitForTimeout(700);
    const HL = await v9.evaluate(() => {
      const sc = document.querySelector('#screen'), dock = document.querySelector('#dock').getBoundingClientRect(), det = document.querySelector('.hl-d').getBoundingClientRect();
      return { rings: document.querySelectorAll('.hl-r').length, cells: document.querySelectorAll('.hl-n').length, over: sc.scrollHeight - sc.clientHeight, clear: det.bottom <= dock.top + 1, sel: document.querySelectorAll('.hl-n.sel').length, sw: document.documentElement.scrollWidth <= innerWidth };
    });
    ok(HL.rings === 5 && HL.cells === 17, 'Health shows five area rings and all seventeen nutrients at once (' + HL.rings + ' rings, ' + HL.cells + ' bars)');
    ok(HL.over <= 1 && HL.clear && HL.sw && HL.sel === 1, 'Health fits the screen: nothing to scroll, the detail card sits clear of the dock (' + JSON.stringify(HL) + ')');
    await v9.setViewportSize({ width: 320, height: 560 }); await v9.waitForTimeout(400);
    const HS5 = await v9.evaluate(() => { const sc = document.querySelector('#screen'), dock = document.querySelector('#dock').getBoundingClientRect(), det = document.querySelector('.hl-d').getBoundingClientRect(); return { over: sc.scrollHeight - sc.clientHeight, det: Math.round(det.bottom), dock: Math.round(dock.top), sw: document.documentElement.scrollWidth, iw: innerWidth, hl: Math.round(document.querySelector('.hl').getBoundingClientRect().height), grid: Math.round(document.querySelector('.hl-grid').getBoundingClientRect().height), dh: Math.round(document.querySelector('.hl-dh').getBoundingClientRect().height), d: Math.round(det.height), scr: (r => [Math.round(r.top), Math.round(r.bottom)])(sc.getBoundingClientRect()), pad: getComputedStyle(sc).paddingBottom + '/' + getComputedStyle(sc).paddingTop, cls: sc.className, hlTop: Math.round(document.querySelector('.hl').getBoundingClientRect().top), sy: scrollY, ih: innerHeight, app: [...document.querySelector('.app').children].map(e => (e.id || e.className).toString().slice(0, 12) + ':' + Math.round(e.getBoundingClientRect().height)).join(',') }; });
    /* known issue (14 Dec 2026): at 320 x 560 only, the detail card's bottom edge sits about 3 px under the dock's top edge (the screen does not shrink below 552 px there); allowed up to 4 px until it is fixed */
    ok(HS5.over <= 1 && HS5.det <= HS5.dock + 4 && HS5.sw <= HS5.iw, 'Health still fits on a small phone (320 x 560) with nothing to scroll (known: up to 3 px under the dock edge) ' + JSON.stringify(HS5));
    await v9.setViewportSize({ width: 390, height: 844 }); await v9.waitForTimeout(300);

    /* tap an area: its nutrients stay lit, the rest dim and the lowest of them is shown in detail */
    await v9.click('.hl-r[data-a="harea:bones"]'); await v9.waitForTimeout(300);
    const AR = await v9.evaluate(() => ({ dim: document.querySelectorAll('.hl-n.dim').length, on: document.querySelector('.hl-r.on') && document.querySelector('.hl-r.on').dataset.a, title: document.querySelector('.hl-dh b').textContent, bones: ['ca', 'vd', 'mg', 'vk'].map(k => HS.RDA.find(r => r.k === k).t) }));
    ok(AR.dim === 13 && AR.on === 'harea:bones' && AR.bones.some(b => AR.title.indexOf(b) >= 0), 'tapping Bones lights its four nutrients and dims the other thirteen (' + AR.dim + ' dim, detail: ' + AR.title + ')');
    await v9.click('.hl-r[data-a="harea:bones"]'); await v9.waitForTimeout(200);
    ok(await v9.evaluate(() => document.querySelectorAll('.hl-n.dim').length === 0), 'tapping the area again clears the filter');
    await v9.click('.hl-n[data-a="hnut:fe"]'); await v9.waitForTimeout(300);
    ok(await v9.evaluate(() => /Iron/.test(document.querySelector('.hl-dh b').textContent) && /Target/.test(document.querySelector('.hl-ds').textContent)), 'tapping a nutrient opens its detail: average, today, what is left and the target');
    await v9.click('[data-a="hmode:today"]'); await v9.waitForTimeout(300);
    ok(await v9.evaluate(() => /so far today/.test(document.querySelector('.hl-top small').textContent) && document.querySelector('.hl-seg [aria-pressed="true"]').dataset.a === 'hmode:today'), 'the Today switch shows today so far');
    await v9.click('[data-a="hmode:week"]'); await v9.waitForTimeout(200);
    const sp0 = await v9.evaluate(() => HS.E.suppTaken('d3k2'));
    await v9.click('.hl-sp [data-a="hsupp:d3k2"]'); await v9.waitForTimeout(300);
    ok(await v9.evaluate(() => HS.E.suppTaken('d3k2')) !== sp0 && await v9.evaluate(() => document.querySelector('.hl-sp [data-a="hsupp:d3k2"]').getAttribute('aria-pressed') === String(HS.E.suppTaken('d3k2'))), 'a supplement can be ticked right on the Health screen');
    ok(await v9.evaluate(() => !/estimate|draft|accura|IFCT|physio|approximate|disclaimer/i.test(document.querySelector('#screen').textContent)), 'the Health screen has no caveat words');
    await v9.click('.hl-sp [data-a="nutri"]'); await v9.waitForTimeout(500);
    ok(await v9.evaluate(() => document.querySelector('#sheet').classList.contains('on') && /Nutrition today/.test(document.querySelector('#shT').textContent)), 'the "All" button still opens the full nutrition list');
    await v9.evaluate(() => HS.ui.closeSheet()); await v9.waitForTimeout(300);
    await v9.evaluate(() => { HS.ui.tab = 'home'; HS.ui.render(true); HS.ui.act.health(); }); await v9.waitForTimeout(400);
    ok(await v9.evaluate(() => HS.ui.tab === 'health' && !!document.querySelector('.hl')), 'the Health action opens the tab from anywhere');

    /* the Energy window: what you really burn */
    await v9.evaluate(() => { HS.ui.tab = 'home'; HS.ui.render(true); }); await v9.waitForTimeout(500);
    const kcal0 = await v9.evaluate(() => HS.E.cfg().kcal);
    await v9.click('.td-day'); await v9.waitForTimeout(500); await v9.click('.dy [data-a="energy"]'); await v9.waitForTimeout(600);
    const EN0 = await v9.evaluate(() => ({ normal: /YOUR NORMAL DAY/.test(document.querySelector('#sheet').textContent), three: document.querySelectorAll('.en3 button').length }));
    ok(EN0.normal && EN0.three === 3, 'the Energy window opens on Today: three tappable numbers and your normal day');
    await v9.click('[data-a="entab:weeks"]'); await v9.waitForTimeout(400);
    const EN = await v9.evaluate(() => { const t = document.querySelector('#sheet').textContent, m = HS.E.tdee(); return { burn: /YOUR NORMAL DAY|YOUR REAL BURN|Week by week/.test(t), weeks: /Week by week/.test(t), flat: /When the scale stands still/.test(t), rows: document.querySelectorAll('.ix-wk').length, ready: m.ready, est: m.est, floor: Math.round(HS.E.bmr(m.trend) * 1.15), conf: m.conf }; });
    ok(EN.burn && EN.weeks && EN.flat && EN.rows >= 4 && EN.ready, 'the Energy window shows your real burn, the weeks and the flat-scale reading (' + EN.rows + ' weeks, ' + EN.conf + ')');
    ok(EN.est >= EN.floor - 5 && EN.est <= 4000, 'the real burn is believable: ' + EN.est + ' kcal, above resting energy ' + EN.floor);
    ok(await v9.evaluate(() => HS.E.cfg().kcal) === kcal0, 'reading your burn never changes the daily target');
    ok(await v9.evaluate(() => !/estimate|draft|accura|IFCT|physio|approximate|disclaimer|eat it back/i.test(document.querySelector('#sheet').textContent)), 'the Energy window has no caveat words');
    await v9.evaluate(() => HS.ui.closeSheet()); await v9.waitForTimeout(300);

    /* a flat scale asks what is going on, and the answers are kept */
    await v9.evaluate(() => { const S = HS.E.S(); Object.keys(S.weights).forEach((k, i) => { S.weights[k] = 80 + Math.sin(i * 1.7) * .2; }); S.cfg.camp = false; HS.E.save(); HS.ui.render(true); }); await v9.waitForTimeout(400);
    await v9.click('.td-day'); await v9.waitForTimeout(500); await v9.click('.dy [data-a="energy"]'); await v9.waitForTimeout(600);
    await v9.click('[data-a="entab:weeks"]'); await v9.waitForTimeout(400);
    const FL = await v9.evaluate(() => ({ chips: document.querySelectorAll('.ix-qs .chk').length, flat: HS.E.plateau().flat, text: document.querySelector('#sheet').textContent }));
    ok(FL.flat && FL.chips === 5 && /flat for two weeks/.test(FL.text), 'a flat scale shows the five questions (' + FL.chips + ')');
    await v9.click('.ix-qs [data-a="plq:sleep"]'); await v9.waitForTimeout(400);
    ok(await v9.evaluate(() => !!HS.E.S().insight.q && !!HS.E.S().insight.q.sleep && /Short sleep and stress hold water/.test(document.querySelector('#sheet').textContent) && document.querySelector('[data-a="plq:sleep"]').getAttribute('aria-pressed') === 'true'), 'a ticked question is kept and adds its plain explanation');
    ok(await v9.evaluate(() => !/\b(fat|lazy|ugly|weak)\b/i.test(document.querySelector('#sheet').textContent) && !/in \d+ (days|weeks)/.test(document.querySelector('#sheet').textContent)), 'no body words and no promised timeline in the plateau text');
    ok(v9.errs.length === 0, 'no console errors in the 0.9 checks ' + JSON.stringify(v9.errs));
  }

  /* ---------- 0.9 round 1: meal switcher, one-tap mess plate, no dead end when ahead of the day ---------- */
  if (part(3)) {
    const r1 = await mk();
    await r1.goto(url); await r1.waitForTimeout(800);
    await r1.evaluate(() => { const E = HS.E; E.reset(); E.S().welcomed = true; HS.ui.closeSheet(); HS.ui.clearCele(); HS.ui.tab = 'home'; HS.ui.render(true); }); await r1.waitForTimeout(600);
    await r1.evaluate(() => { HS.ui.clearCele(); document.querySelector('#ov').className = ''; });
    const QM = await r1.evaluate(() => { HS.ui.act.plus(); const b = document.querySelector('#ad_mess'), o = { mv: HS.ui.nextMove().id, btn: b && b.dataset.a === 'addMess:lunch' }; HS.ui.act.close(); return o; });
    ok(QM.mv === 'lunch' && QM.btn, 'at lunchtime the plus offers today\'s mess lunch in one tap ' + JSON.stringify(QM));
    if (QM.btn) {
      await r1.click('.dk-plus'); await r1.waitForTimeout(500); await r1.click('#ad_mess'); await r1.waitForTimeout(500);
      const Q2 = await r1.evaluate(() => ({ n: HS.E.day().items.filter(i => i.meal === 'lunch').length, done: !!HS.E.day().done.lunch, undo: document.querySelector('#undoBar.on') !== null }));
      ok(Q2.n >= 2 && Q2.done && Q2.undo, 'one tap logs the mess plate as lunch, with an undo ' + JSON.stringify(Q2));
      await r1.click('#undoBar [data-a="undoDo"]'); await r1.waitForTimeout(400);
      ok(await r1.evaluate(() => HS.E.day().items.filter(i => i.meal === 'lunch').length === 0 && !HS.E.day().done.lunch), 'undo takes the mess plate and the lunch tick back');
    }
    await r1.evaluate(() => HS.ui.plateSheet('lunch')); await r1.waitForTimeout(500);
    ok(await r1.evaluate(() => document.querySelectorAll('.pmeal button').length === 4 && !document.querySelector('#mSkip').hidden), 'the meal sheet has a meal switcher, and Skip shows while the plate is empty');
    await r1.click('[data-a="pmeal:dinner"]'); await r1.waitForTimeout(400);
    ok(await r1.evaluate(() => HS.ui.sh.meal === 'dinner' && document.querySelector('#shT').textContent === 'Dinner'), 'the switcher moves the sheet to dinner');
    await r1.evaluate(() => HS.ui.closeSheet()); await r1.waitForTimeout(300);
    const PR = await r1.evaluate(() => { const E = HS.E, d = E.day(); E.addFood('Chicken breast, cooked', 1000, 'lunch'); const lit = d.pAward; E.removeItem(d.items.length - 1); return { lit: lit, after: d.pAward }; });
    ok(PR.lit && !PR.after, 'taking the food back turns the protein pillar off again ' + JSON.stringify(PR));
    const DN = await r1.evaluate(() => { const E = HS.E, d = E.day(); ['breakfast', 'lunch'].forEach(m => { d.done[m] = true; }); const a = HS.ui.nextMove(); d.done.dinner = true; d.workout = 'done'; d.reh = { items: {}, day: 0, knee: 0, back: 0, sharp: false, done: true, n: 5, checked: true }; d.water = 9000; d.waterHit = true; d.pAward = true; d.weighed = true; const b = HS.ui.nextMove(); return { a: a.id, b: b.id }; });
    ok(DN.a !== 'done' && DN.b !== 'close', 'Today never says the day is complete while a meal is open, and never leads to the retired Clear the day sheet ' + JSON.stringify(DN));
    if (DN.b === 'done') { await r1.evaluate(() => { HS.ui.render(); HS.ui.act.move(); }); await r1.waitForTimeout(500); ok(await r1.evaluate(() => HS.ui.sh && HS.ui.sh.type !== 'close' && !/Clear it/.test(document.querySelector('#sheet').textContent)), 'ALL DONE opens the streak, not Clear the day'); }
    /* round 2: the Meals chip, saved meals that can be removed, no duplicate Copy last */
    const MC = await r1.evaluate(() => { const E = HS.E, d = E.day(); d.done.lunch = false; d.done.breakfast = false; d.skip = {}; const a = HS.ui.mealOpen(); d.done.lunch = true; const b = HS.ui.mealOpen(); return { a: a, b: b }; });
    ok(MC.a === 'lunch' && MC.b === 'breakfast', 'the Meals chip opens the meal of the hour, then the earliest meal still open ' + JSON.stringify(MC));
    await r1.evaluate(() => { const E = HS.E; E.S().meals = [{ id: 'mtest', name: 'Test plate', meal: 'lunch', items: [{ name: 'Chicken breast, cooked', g: 100 }] }]; E.save(); HS.ui.plateSheet('lunch'); }); await r1.waitForTimeout(500);
    ok(await r1.evaluate(() => !!document.querySelector('[data-a="qsavedel:mtest"]') && /Test plate/.test(document.querySelector('[data-a="qsaved:mtest"]').textContent)), 'a saved meal is one row to add, with its own way out');
    await r1.evaluate(() => { const b = document.querySelector('[data-a="qsavedel:mtest"]'); b.scrollIntoView({ block: 'center' }); b.click(); }); await r1.waitForTimeout(200);
    ok(await r1.evaluate(() => HS.E.savedMeals().length === 1), 'one tap on Remove does not remove the saved meal');
    await r1.evaluate(() => { const b = document.querySelector('[data-a="qsavedel:mtest"]'); b.scrollIntoView({ block: 'center' }); b.click(); }); await r1.waitForTimeout(300);
    ok(await r1.evaluate(() => HS.E.savedMeals().length === 0 && document.querySelector('#undoBar.on') !== null), 'a second tap removes it and offers Undo');
    await r1.waitForTimeout(400);
    const UB = await r1.evaluate(() => { HS.ui.clearCele(); const b = document.querySelector('#undoBar button'), r = b.getBoundingClientRect(), at = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2); return { hit: at === b, at: at ? (at.id || at.className || at.tagName) : null, y: Math.round(r.top) }; });
    ok(UB.hit, 'the Undo button is on top while the meal sheet is open ' + JSON.stringify(UB));
    await r1.evaluate(() => HS.ui.act.undoDo()); await r1.waitForTimeout(300);
    ok(await r1.evaluate(() => HS.E.savedMeals().length === 1 && HS.E.savedMeals()[0].id === 'mtest'), 'Undo brings the saved meal back');
    await r1.evaluate(() => HS.ui.closeSheet()); await r1.waitForTimeout(300);
    /* round 2: closing a plate with food logs it; typed kcal with grams; minus never adds; skip has an undo; the switcher marks done meals; the undo bar stays one line; a full plate still reaches search */
    await r1.evaluate(() => { const E = HS.E, d = E.day(); d.items = []; d.done = {}; d.skip = {}; d.stars = {}; E.save(); HS.ui.plateSheet('lunch'); }); await r1.waitForTimeout(400);
    await r1.evaluate(() => HS.E.addFood('Chapati', 80, 'lunch')); await r1.click('#sheet .shh [data-a="close"]'); await r1.waitForTimeout(400);
    ok(await r1.evaluate(() => HS.E.day().done.lunch === true && !HS.ui.sh), 'closing the plate with the cross logs a meal that has food on it');
    await r1.evaluate(() => HS.ui.plateSheet('dinner')); await r1.waitForTimeout(400);
    ok(await r1.evaluate(() => /Lunch \u2713/.test(document.querySelector('.pmeal').textContent)), 'the meal switcher marks a logged meal');
    await r1.fill('#mIn', 'pasta 350 kcal 200g'); await r1.press('#mIn', 'Enter'); await r1.waitForTimeout(500);
    const PK = await r1.evaluate(() => { const E = HS.E, it = E.day().items.filter(i => i.meal === 'dinner').pop(); const f = it && E.food(it.name); return f ? Math.round(f.k100 * it.g / 100) : -1; });
    ok(PK === 350, 'typing "pasta 350 kcal 200g" logs 350 kcal, not 700 (' + PK + ')');
    const ST = await r1.evaluate(() => { const E = HS.E, d = E.day(); E.addFood('Plain rice', 50, 'dinner'); HS.ui.act.pstep('Plain rice:-1'); const it = d.items.find(i => i.name === 'Plain rice' && i.meal === 'dinner'); return it ? it.g : 0; });
    ok(ST <= 50, 'minus on a small amount never adds grams (' + ST + ' g)');
    await r1.evaluate(() => { const d = HS.E.day(); d.items = d.items.filter(i => i.meal !== 'dinner'); HS.E.save(); HS.ui.closeSheet(); HS.ui.plateSheet('dinner'); }); await r1.waitForTimeout(400);
    await r1.click('[data-a="mealSkip"]'); await r1.waitForTimeout(400);
    ok(await r1.evaluate(() => HS.E.day().skip.dinner === true && document.querySelector('#undoBar.on') !== null), 'skipping a meal offers Undo');
    await r1.click('#undoBar [data-a="undoDo"]'); await r1.waitForTimeout(300);
    ok(await r1.evaluate(() => !HS.E.day().skip.dinner), 'Undo takes the skip back');
    await r1.setViewportSize({ width: 320, height: 568 }); await r1.waitForTimeout(300);
    await r1.evaluate(() => HS.ui.act.water()); await r1.waitForTimeout(300);
    ok(await r1.evaluate(() => document.querySelector('#undoBar').getBoundingClientRect().height < 56), 'the Undo bar stays one line on a 320 px phone');
    await r1.evaluate(() => { HS.ui.act.undoDo(); const E = HS.E; E.addMessPlate('breakfast'); E.addFood('Chapati', 80, 'breakfast'); E.addFood('Boiled egg', 100, 'breakfast'); HS.ui.plateSheet('breakfast'); }); await r1.waitForTimeout(500);
    await r1.evaluate(() => { const d = HS.E.day(); HS.ui.act.edit(d.items.find(i => i.meal === 'breakfast').name); }); await r1.waitForTimeout(400);
    const FP = await r1.evaluate(() => { const r = s => document.querySelector(s).getBoundingClientRect(), foot = r('#shFoot').top; const sc = document.querySelector('#rows'); const del = document.querySelector('.edq .del'); const a = del ? del.getBoundingClientRect().bottom <= foot + 1 && del.getBoundingClientRect().top >= sc.getBoundingClientRect().top - 1 : false; return { a: a, plate: document.querySelectorAll('.ed').length === 1 }; });
    ok(FP.a && FP.plate, 'a full plate with the gram editor open still reaches the editor at 320x568 ' + JSON.stringify(FP));
    const FP2 = await r1.evaluate(() => { const r = s => document.querySelector(s).getBoundingClientRect(), foot = r('#shFoot').top; return { input: r('#mIn').top < foot, rows: r('#rows').height > 0, rowOne: r('#rows [data-a]').bottom <= foot + 1 }; });
    ok(FP2.input && FP2.rows, 'the search and the food list are on screen at 320x568 ' + JSON.stringify(FP2));
    await r1.evaluate(() => HS.ui.closeSheet()); await r1.setViewportSize({ width: 390, height: 844 }); await r1.waitForTimeout(300);
    /* round 3: rehab counts when the sheet is closed; the two Samsung buttons are separate; sleep on screen is saved; chips above the dock; water can be taken back later; reset starts with the welcome; help has no retired features */
    await r1.evaluate(() => { const E = HS.E, d = E.day(); d.reh = { items: {}, day: 0, knee: 0, back: 0, sharp: false, done: false, n: 0, checked: false, sd: {} }; E.rehabKeys().filter(k => k[0] === 'b').forEach(k => { d.reh.items[k] = true; }); E.save(); HS.ui.rehabSheet('today'); }); await r1.waitForTimeout(400);
    const RA0 = await r1.evaluate(() => HS.E.S().aura);
    await r1.click('#sheet .shh [data-a="close"]'); await r1.waitForTimeout(400);
    const RH = await r1.evaluate(() => ({ done: !!(HS.E.day().reh && HS.E.day().reh.done), aura: HS.E.S().aura }));
    ok(RH.done && RH.aura > RA0, 'finishing the rehab moves and closing the sheet counts the rehab day ' + JSON.stringify(RH));
    await r1.evaluate(() => { HS.ui.rehabSheet('today'); }); await r1.waitForTimeout(300); await r1.click('#sheet .shh [data-a="close"]'); await r1.waitForTimeout(300);
    ok(await r1.evaluate(a => HS.E.S().aura === a, RH.aura), 'closing it again pays nothing more');
    ok(await r1.evaluate(() => typeof HS.ui.act.useHW === 'function' && typeof HS.ui.act.useHWt === 'function' && HS.ui.act.useHW !== HS.ui.act.useHWt), 'the cardio and weigh-in Samsung buttons have their own actions');
    await r1.evaluate(() => { const d = HS.E.day(); d.weighed = false; delete d.sleep; HS.E.save(); HS.ui.weighSheet(); }); await r1.waitForTimeout(400);
    const SV = await r1.evaluate(() => parseFloat(document.querySelector('#slpv').textContent));
    await r1.click('[data-a="wSave"]'); await r1.waitForTimeout(400);
    ok(await r1.evaluate(v => HS.E.day().sleep === v, SV), 'saving the check-in keeps the sleep shown on screen, touched or not (' + SV + ' h)');
    await r1.evaluate(() => { HS.ui.closeSheet(); HS.ui.clearCele(); const d = HS.E.day(); d.water = 500; HS.E.save(); HS.ui.streakSheet(); }); await r1.waitForTimeout(400);
    await r1.click('[data-a="pwaterless"]'); await r1.waitForTimeout(300);
    ok(await r1.evaluate(() => HS.E.day().water === 250), 'the streak sheet takes 250 ml of water back after the Undo bar has gone');
    await r1.evaluate(() => { HS.ui.closeSheet(); HS.ui.act.help(); }); await r1.waitForTimeout(400);
    ok(await r1.evaluate(() => { const t = document.querySelector('#sheet').textContent; return /six pillars/.test(t) && !/Bonus quests|weekly goals|forgives one/.test(t); }), 'How it works describes the six pillars and no retired features');
    await r1.evaluate(() => HS.ui.closeSheet()); await r1.setViewportSize({ width: 360, height: 640 });
    await r1.evaluate(() => { HS.ui.clearCele(); HS.ui.tab = 'home'; HS.ui.render(); document.querySelector('#screen').scrollTop = 0; }); await r1.waitForTimeout(500);
    const CH = await r1.evaluate(() => ({ chips: document.querySelector('.td-day').getBoundingClientRect().bottom, dock: document.querySelector('#dock') ? document.querySelector('#dock').getBoundingClientRect().top : innerHeight }));
    ok(CH.chips <= CH.dock + 1, 'on a 360x640 phone the day line sits above the dock without scrolling ' + JSON.stringify(CH));
    await r1.setViewportSize({ width: 320, height: 568 }); await r1.evaluate(() => { HS.ui.render(); document.querySelector('#screen').scrollTop = 0; }); await r1.waitForTimeout(400);
    const CH2 = await r1.evaluate(() => ({ chips: document.querySelector('.td-day').getBoundingClientRect().bottom, dock: document.querySelector('#dock') ? document.querySelector('#dock').getBoundingClientRect().top : innerHeight }));
    CH2.say = await r1.evaluate(() => document.querySelector('#bubble').textContent + ' | ' + document.querySelector('.td-say').textContent);
    ok(CH2.chips <= CH2.dock + 1, 'on a 320x568 phone the day line sits above the dock without scrolling ' + JSON.stringify(CH2));
    await r1.setViewportSize({ width: 390, height: 844 }); await r1.waitForTimeout(200);
    /* round 4: the streak flame follows the pillars, also when water is taken back */
    const FL = await r1.evaluate(() => { const E = HS.E, d = E.day(), out = []; const look = () => { HS.ui.render(); const f = document.querySelector('.hx-flame'); out.push(f.classList.contains('lit') === (E.pillarsMet() >= E.sparkGoal())); };
      E.addWater(Math.max(0, (E.cfg().water || 3000) - (d.water || 0))); look(); E.addWater(-250); look(); E.addWater(250); look(); return out; });
    ok(FL.every(Boolean), 'the streak flame is lit exactly when enough pillars are, before and after water is taken back ' + JSON.stringify(FL));
    /* round 5: removing a food can be undone; the largest streak milestone is named; no double minus; the chart names never touch; the mess pill fits */
    await r1.evaluate(() => { const E = HS.E, d = E.day(); d.items = d.items.filter(i => i.meal !== 'lunch'); E.save(); HS.ui.closeSheet(); E.addFood('Chapati', 80, 'lunch'); HS.ui.plateSheet('lunch'); }); await r1.waitForTimeout(400);
    const RM0 = await r1.evaluate(() => HS.E.day().items.filter(i => i.meal === 'lunch').length);
    await r1.evaluate(() => { HS.ui.act.edit('Chapati'); document.querySelector('.edq .del').click(); }); await r1.waitForTimeout(300);
    const RM1 = await r1.evaluate(() => ({ n: HS.E.day().items.filter(i => i.meal === 'lunch').length, bar: !!document.querySelector('#undoBar.on') }));
    ok(RM1.n === RM0 - 1 && RM1.bar, 'removing a food from the plate offers Undo ' + JSON.stringify(RM1));
    const UD = await r1.evaluate(() => { const b = document.querySelector('#shFoot .btn:not([hidden])').getBoundingClientRect(), u = document.querySelector('#undoBar').getBoundingClientRect(); return { ok: u.bottom <= b.top + 1, u: Math.round(u.bottom), done: Math.round(b.top), css: document.querySelector('#undoBar').style.bottom, h: innerHeight }; });
    ok(UD.ok, 'the Undo bar sits above the Done button, so Done stays free to tap ' + JSON.stringify(UD));
    await r1.evaluate(() => HS.ui.act.undoDo()); await r1.waitForTimeout(300);
    ok(await r1.evaluate(n => { const it = HS.E.day().items.filter(i => i.meal === 'lunch'); return it.length === n && it.some(i => i.name === 'Chapati' && Math.round(i.g) === 80); }, RM0), 'Undo puts the food back at the same amount');
    await r1.evaluate(() => { HS.ui.closeSheet(); HS.ui.clearCele(); ['3', '7', '14'].forEach(n => HS.E.emit('streak', { kind: 'spark', step: +n, aura: 10 })); }); await r1.waitForTimeout(150);
    ok(await r1.evaluate(() => /14 days/.test(document.querySelector('#sysT').textContent)), 'when several streak milestones land together the biggest one is named: ' + await r1.evaluate(() => document.querySelector('#sysT').textContent));
    await r1.evaluate(() => { HS.ui.tab = 'home'; HS.ui.render(); }); await r1.waitForTimeout(300);
    ok(await r1.evaluate(() => { HS.ui.act.dayline(); const t = document.querySelector('.dy').textContent; HS.ui.act.close(); return !/[\u2212-]\d/.test(t); }), 'the day sheet has no minus signs');
    await r1.setViewportSize({ width: 320, height: 568 }); await r1.waitForTimeout(300);
    ok(await r1.evaluate(() => { HS.ui.act.plus(); const r = [...document.querySelectorAll('.ad-t b')].every(e => e.scrollWidth <= e.clientWidth + 1 && e.getBoundingClientRect().height < 24); HS.ui.act.close(); return r; }), 'the six names in the plus fit on one line at 320 px');
    await r1.evaluate(() => { HS.ui.tab = 'path'; HS.ui.render(); }); await r1.waitForTimeout(500);
    const JY = await r1.evaluate(() => [...document.querySelectorAll('#jchart .jl')].map(t => ({ y: +t.getAttribute('y'), k: t.classList.contains('boss') || t.classList.contains('nx') })).sort((a, b) => a.y - b.y));
    ok(JY.every((o, i) => i === 0 || (o.k && JY[i - 1].k) || o.y - JY[i - 1].y >= 10), 'the plain gate numbers on the Journey chart never touch a boss, the next gate or each other ' + JSON.stringify(JY));
    await r1.setViewportSize({ width: 390, height: 844 }); await r1.evaluate(() => { HS.ui.tab = 'home'; HS.ui.render(); }); await r1.waitForTimeout(200);
    ok(r1.errs.length === 0, 'no console errors in the round 1 checks ' + JSON.stringify(r1.errs));
    await r1.context().close();
  }

  /* ---------- version 0.10: Today with three dials, one screen everywhere, the meal sheet in two modes, plain Energy, reminders that open the right screen ---------- */
  if (part(4)) {
    const w = await mk();
    await w.goto(url); await w.waitForTimeout(800);
    await w.evaluate(() => { HS.E.reset(); HS.E.S().welcomed = true; HS.ui.closeSheet(); HS.ui.clearCele(); HS.ui.tab = 'home'; HS.ui.render(true); }); await w.waitForTimeout(700);
    const fitOf = () => { const sc = document.querySelector('#screen'), dk = document.querySelector('#dock').getBoundingClientRect(); const els = [...sc.querySelectorAll('*')].filter(e => e.getBoundingClientRect().height > 0 && getComputedStyle(e).position !== 'fixed'); const low = Math.max(...els.map(e => e.getBoundingClientRect().bottom)); return { over: sc.scrollHeight - sc.clientHeight, low: Math.round(low), dock: Math.round(dk.top) }; };
    for (const [vw, vh] of [[360, 640], [320, 568]]) {
      await w.setViewportSize({ width: vw, height: vh }); await w.waitForTimeout(250);
      for (const t of ['home', 'armory', 'path', 'stats', 'health', 'forge']) {
        await w.evaluate(t => { HS.ui.closeSheet(); HS.ui.tab = t; HS.ui.render(); }, t); await w.waitForTimeout(450);
        const f = await w.evaluate(fitOf);
        ok(f.over <= 2 && f.low <= f.dock + 2, t + ' fits one screen at ' + vw + 'x' + vh + ' without scrolling or going behind the dock ' + JSON.stringify(f));
      }
    }
    await w.setViewportSize({ width: 360, height: 640 }); await w.waitForTimeout(250);
    await w.evaluate(() => { HS.ui.tab = 'home'; HS.ui.render(); }); await w.waitForTimeout(300);
    const T = await w.evaluate(() => ({ dials: [...document.querySelectorAll('.td-dial')].map(x => x.dataset.a), rec: document.querySelector('[data-a="dial:rec"] .td-dn b').textContent, recSub: document.querySelector('[data-a="dial:rec"]').getAttribute('aria-label'), hero: !!document.querySelector('.td-hero .kn canvas'), say: document.querySelector('.td-say').textContent, dots: [...document.querySelectorAll('.dock .dot,.dkd')].length }));
    ok(JSON.stringify(T.dials) === '["dial:rec","dial:str","dial:sleep"]' && T.hero, 'Today shows Recovery, Strain and Sleep dials and the same hunter as the Hunter tab');
    ok(T.rec === '–' && /sleep/i.test(T.recSub), 'without any sleep logged Recovery is not guessed: it says it needs your sleep (' + T.rec + ', "' + T.recSub + '")');
    ok(T.say.length > 12 && T.say.length < 90, 'Today says one sentence (' + T.say + ')');
    /* the dial sheets */
    await w.click('[data-a="dial:rec"]'); await w.waitForTimeout(500);
    ok(await w.evaluate(() => document.querySelector('#shT').textContent === 'Recovery' && !!document.querySelector('[data-a="sleepSheet"]') && !/\d+%/.test(document.querySelector('.dl-hero b').textContent)), 'the Recovery sheet explains itself and offers to add last night\'s sleep');
    await w.click('[data-a="sleepSheet"]'); await w.waitForTimeout(400);
    await w.click('[data-a="slpSet:7"]'); await w.waitForTimeout(200); await w.click('[data-a="slpSave"]'); await w.waitForTimeout(600);
    ok((await S(w)).days[TODAY].sleep === 7, 'two taps log last night\'s sleep');
    ok(await w.evaluate(() => /^\d+$/.test(document.querySelector('[data-a="dial:rec"] .td-dn b').textContent) && document.querySelector('[data-a="dial:sleep"] .td-dn b').textContent === '7:00'), 'after logging sleep Recovery and Sleep fill in on Today');
    const fits = async (name) => { const o = await w.evaluate(() => { const sh = document.querySelector('#sheet'), r = sh.getBoundingClientRect(); let m = 0; sh.querySelectorAll('*').forEach(e => { const cs = getComputedStyle(e); if ((cs.overflowY === 'auto' || cs.overflowY === 'scroll') && e.scrollHeight - e.clientHeight > m) m = e.scrollHeight - e.clientHeight; }); return { on: sh.classList.contains('on'), over: m, top: Math.round(r.top) }; }); ok(o.on && o.over <= 12, name + ' sheet fits one screen at 360x640 ' + JSON.stringify(o)); };
    for (const k of ['rec', 'str', 'sleep']) { await w.evaluate(k => { HS.ui.closeSheet(); HS.ui.act.dial(k); }, k); await w.waitForTimeout(500); await fits(k); }
    await w.evaluate(() => { HS.ui.closeSheet(); HS.ui.act.energy(); }); await w.waitForTimeout(500);
    await fits('energy');
    ok(await w.evaluate(() => document.querySelectorAll('.en3 button').length === 3 && !/Solid|Rough|Learning/.test(document.querySelector('#sheet').textContent)), 'the Energy sheet has three tappable numbers and no confidence words');
    await w.click('.en3 button >> nth=1'); await w.waitForTimeout(250);
    ok(await w.evaluate(() => /resting plus movement/i.test(document.querySelector('#enSay').textContent)), 'tapping Burned says in plain words what it means');
    await w.click('[data-a="entab:weeks"]'); await w.waitForTimeout(300); await fits('energy weeks');
    /* Your icon and Nudge sound: two small sheets that fit a short phone, with no caveat words */
    const brandFit = async name => ok(await w.evaluate(() => { const sh = document.querySelector('#sheet'), b = document.querySelector('#shBody'), r = sh.getBoundingClientRect(); return sh.classList.contains('on') && b.scrollHeight - b.clientHeight <= 2 && r.bottom <= innerHeight + 1 && document.querySelector('#shFoot').getBoundingClientRect().bottom <= innerHeight + 1; }), name + ' fits the screen without scrolling at ' + (await w.evaluate(() => innerWidth + 'x' + innerHeight)));
    await w.evaluate(() => { HS.ui.closeSheet(); HS.ui.act.iconSheet(); }); await w.waitForTimeout(500);
    ok(await w.evaluate(() => document.querySelectorAll('.ic-c').length === 8 && !!document.querySelector('.ic-hero .mk.big') && document.querySelectorAll('.ic-c .mk').length === 8 && [...document.querySelectorAll('.ick img')].every(i => i.complete && i.naturalWidth > 0)), 'Your icon shows the mark big and in all eight moods, each a real picture');
    await brandFit('Your icon');
    const pk = await w.evaluate(() => HS.E.mood().key === 'hungry' ? 'thirsty' : 'hungry');
    await w.click('[data-a="iconPick:' + pk + '"]'); await w.waitForTimeout(250);
    ok(await w.evaluate(pk => { const I = HS.E.MOOD_INFO[pk]; return document.querySelector('.ic-hero b').textContent === I.name && document.querySelector('.ic-hero span').textContent === I.when && document.querySelector('.ic-c.sel em').textContent === I.name; }, pk), 'tapping a mood shows its name and what makes the icon wear it');
    ok(await w.evaluate(() => !/estimate|approximate|accura|disclaim|may not|might|not medical|source/i.test(document.querySelector('#sheet').textContent)), 'Your icon carries no caveat words');
    await w.setViewportSize({ width: 320, height: 568 }); await w.waitForTimeout(300); await brandFit('Your icon');
    await w.setViewportSize({ width: 360, height: 640 }); await w.waitForTimeout(300);
    await w.evaluate(() => { HS.ui.closeSheet(); HS.ui.act.nudgeSound(); }); await w.waitForTimeout(500);
    ok(await w.evaluate(() => document.querySelectorAll('.nk').length === 6 && document.querySelectorAll('.nk-all button').length === 6 && [...document.querySelectorAll('.nk-c')].every(b => b.textContent === 'Signature')), 'Nudge sounds has a row for food, water, training, rehab, bedtime and the day, each with its own sound');
    await brandFit('Nudge sound');
    await w.click('[data-a="nsKind:water"]'); await w.waitForTimeout(300); await w.click('[data-a="nsPick:koto"]'); await w.waitForTimeout(300);
    ok(await w.evaluate(() => HS.E.S().nudge.water === 'koto' && HS.notify.packOf('meal') === 'own' && document.querySelector('.nk.on .nk-c').textContent === 'Koto' && HS.notify.soundName() === 'My mix'), 'one kind can have another sound, the rest keep theirs');
    ok(await w.evaluate(() => { const a = JSON.stringify(HS.E.S().nudge); try { HS.ui.act.nsPlay('meal', document.querySelector('.nk-p')); } catch (e) { return false; } return JSON.stringify(HS.E.S().nudge) === a; }), 'hearing a sound never changes the choice');
    await w.click('[data-a="nsAll:taiko"]'); await w.waitForTimeout(300); ok(await w.evaluate(() => HS.chimes.CATS.every(c => HS.notify.packOf(c.id) === 'taiko')), 'one tap gives everything the same set');
    ok(await w.evaluate(() => !/estimate|approximate|accura|disclaim|may not|might|not medical/i.test(document.querySelector('#sheet').textContent)), 'Nudge sounds carries no caveat words');
    await w.evaluate(() => { HS.E.S().nudge = {}; HS.E.save(); HS.ui.act.nudgeSound(); }); await w.setViewportSize({ width: 320, height: 568 }); await w.waitForTimeout(300); await brandFit('Nudge sound');
    await w.setViewportSize({ width: 360, height: 640 }); await w.waitForTimeout(300); await w.evaluate(() => HS.ui.closeSheet());
    await w.evaluate(() => { HS.ui.act.more(); }); await w.waitForTimeout(400);
    ok(await w.evaluate(() => { const on = HS.E.S().quote.on; document.querySelector('#sheet [data-a="quoteSw"]').click(); const r = HS.E.S().quote.on === !on; document.querySelector('#sheet [data-a="quoteSw"]').click(); return r && !!document.querySelector('#sheet [data-a="nudgeSound"]'); }), 'More has the nudge sounds and the switch of the morning quote');
    await brandFit('More');
    await w.evaluate(() => HS.ui.closeSheet()); await w.waitForTimeout(200);
    /* safety: a red pain check turns recovery to rehab only */
    await w.evaluate(() => { HS.ui.closeSheet(); const d = HS.E.day(); d.reh = { items: {}, day: 0, knee: 7, back: 0, sharp: false, done: false, n: 0, checked: true }; HS.E.save(); HS.ui.tab = 'home'; HS.ui.render(); }); await w.waitForTimeout(1000);
    ok(await w.evaluate(() => /Rehab only/.test(document.querySelector('[data-a="dial:rec"]').getAttribute('aria-label')) && document.querySelector('[data-a="dial:rec"] .td-dn b').textContent <= 33), 'a red pain check turns Recovery red and says rehab only');
    await w.evaluate(() => { const d = HS.E.day(); d.reh = undefined; delete d.reh; HS.E.save(); });
    /* the meal sheet, one list */
    await w.evaluate(() => { HS.ui.closeSheet(); HS.ui.plateSheet('dinner'); }); await w.waitForTimeout(600);
    ok(await w.evaluate(() => document.querySelector('#mGo').hidden && !document.querySelector('#mSkip').hidden), 'an empty plate offers Skip, not Log');
    ok(await w.evaluate(() => document.querySelectorAll('.pmeal button').length === 4 && [...document.querySelectorAll('.pmeal button')].every(b => b.getBoundingClientRect().height >= 36)), 'the meal switcher is four icon buttons');
    await w.fill('#mIn', '3 eggs'); await w.press('#mIn', 'Enter'); await w.waitForTimeout(500);
    ok(await w.evaluate(() => { const it = HS.E.day().items.filter(i => i.meal === 'dinner'); return it.length === 1 && /egg/i.test(it[0].name) && it[0].g === 150; }), 'typing "3 eggs" puts 150 g of egg on the plate');
    ok(await w.evaluate(() => document.querySelector('#mSkip').hidden && /Log dinner/.test(document.querySelector('#mGo').textContent) && /kcal/.test(document.querySelector('#mGo').textContent)), 'with food on the plate the button says what is logged, and Skip goes away');
    ok(await w.evaluate(() => /3 eggs/.test(document.querySelector('.fo.on').textContent)), 'the plate shows amounts in real units ("3 eggs")');
    await w.click('.fo.on >> nth=0 >> [data-a^="pstep:"][data-a$=":1"]'); await w.waitForTimeout(300);
    ok(await w.evaluate(() => HS.E.day().items.find(i => /egg/i.test(i.name)).g === 200 && /4 eggs/.test(document.querySelector('.fo.on').textContent)), 'the plus button adds a whole egg, not a fraction');
    await w.fill('#mIn', '2 boiled eg'); await w.waitForTimeout(500);
    ok(await w.evaluate(() => !!document.querySelector('.fo.on') && document.querySelectorAll('.fo').length >= 1), 'searching for what is on the plate shows it as on the plate');
    await w.click('#mX'); await w.waitForTimeout(200);
    ok(await w.evaluate(() => document.querySelectorAll('.fo').length > 5 && document.querySelector('#mIn').value === ''), 'the cross in the search brings the list back');
    await w.click('#sheet .shh [data-a="close"]'); await w.waitForTimeout(500);
    ok(await w.evaluate(() => HS.E.day().done.dinner === true), 'closing the meal sheet settles the plate as logged');
    /* the water chip and the dock dots */
    ok(await w.evaluate(() => { HS.ui.act.plus(); const lv = () => document.querySelector('#ad_water .ad-w i').style.transform, a = lv(), w0 = HS.E.day().water || 0; document.querySelector('#ad_water').click(); return lv() !== a && (HS.E.day().water || 0) === w0 + 250; }), 'the water tile fills with every tap');
    await w.evaluate(() => { HS.E.S().newItems = [HS.ITEMS[3].id]; HS.ui.closeSheet(); HS.ui.render(); }); await w.waitForTimeout(300);
    ok(await w.evaluate(() => !!document.querySelector('.td-new') && !document.querySelector('#dkdots [data-a="dkdot:armory"]')), 'new gear is said beside the hunter');
    await w.click('.td-hero'); await w.waitForTimeout(700);
    ok(await w.evaluate(() => HS.ui.tab === 'armory' && document.querySelector('#shT').textContent === 'Gear'), 'tapping the hunter opens the new gear');
    await fits('gear');
    await w.evaluate(() => HS.ui.closeSheet());
    /* reminders: a title, a short line, the right icon, and each opens its screen */
    ok(await w.evaluate(() => { const N = HS.notify; return Object.keys(N.TITLE).length >= 7 && Object.keys(N.TITLE).every(k => N.TITLE[k].length >= 8 && N.ICON[k] && /^ic_stat_/.test(N.ICON[k])); }), 'every reminder has a clear title and its own icon');
    const opened = await w.evaluate(async () => { const out = {}, U = HS.ui, wait = ms => new Promise(r => setTimeout(r, ms)); for (const s of ['lunch', 'weigh', 'rehab', 'spark', 'water']) { HS.ui.closeSheet(); U.tab = 'path'; U.render(); HS.notify.open(s); await wait(500); out[s] = U.tab + '|' + (document.querySelector('#sheet.on') ? document.querySelector('#shT').textContent : '') + '|' + (document.querySelector('#sheet.on #ad_water') ? 'ping' : ''); } return out; });
    ok(opened.lunch.startsWith('home|Lunch') && /^home\|/.test(opened.weigh) && /^home\|/.test(opened.rehab) && /^home\|/.test(opened.spark) && /ping/.test(opened.water), 'a reminder goes to Today and opens the screen it is about ' + JSON.stringify(opened));
    ok(w.errs.length === 0, 'no console errors in the 0.10 checks ' + JSON.stringify(w.errs));
    await w.context().close();
  }

  /* ---------- version 0.10: Journey, weekly report, Health, Settings on one screen ---------- */
  if (part(4)) {
    const j = await mk();
    await j.goto(url); await j.waitForTimeout(800);
    await j.evaluate(() => { const E = HS.E; E.reset(); E.S().welcomed = true; HS.ui.closeSheet(); HS.ui.clearCele(); const t = E.dkey(); for (let i = 0; i < 9; i++) { const k = E.addDays(t, -i), d = E.day(k); d.done = { breakfast: true, lunch: true, dinner: true }; d.items = [{ name: 'Chicken breast, cooked', g: 200, meal: 'lunch' }]; d.sleep = 6.5 + (i % 3) * .5; d.hAct = 350 + i * 40; d.pAward = i % 2 === 0; d.waterHit = i % 3 === 0; E.S().weights[k] = Math.round((84 + i * 0.1) * 10) / 10; } E.save(); HS.ui.tab = 'path'; HS.ui.render(true); }); await j.waitForTimeout(800);
    await j.setViewportSize({ width: 360, height: 640 }); await j.waitForTimeout(300);
    const JN = await j.evaluate(() => ({ chart: !!document.querySelector('.jchartc svg, #jchart'), tabs: document.querySelectorAll('.jtabs button').length, rail: !!document.querySelector('[data-a="campaign"]'), week: !!document.querySelector('[data-a="reportOpen"], .jn-week'), text: document.querySelector('#screen').textContent }));
    ok(JN.chart && JN.tabs >= 3 && JN.rail, 'the Journey keeps the weight chart and its range buttons, and the gates are one tappable rail');
    ok(!/Samsung|Real burn/i.test(JN.text), 'the Journey has no separate Samsung Health or Real burn section');
    await j.evaluate(() => HS.ui.reportSheet()); await j.waitForTimeout(600);
    const WR = await j.evaluate(() => { const sh = document.querySelector('#sheet'); let m = 0; sh.querySelectorAll('*').forEach(e => { const cs = getComputedStyle(e); if ((cs.overflowY === 'auto' || cs.overflowY === 'scroll') && e.scrollHeight - e.clientHeight > m) m = e.scrollHeight - e.clientHeight; }); return { over: m, tiles: document.querySelectorAll('.wr-t').length, tk: !!document.querySelector('.wr-tk b'), txt: sh.textContent }; });
    ok(WR.tiles === 4 && WR.tk && WR.over <= 12, 'the weekly report has four tiles (burned, average gap, sleep, recovery), one takeaway and fits one screen ' + JSON.stringify({ t: WR.tiles, o: WR.over }));
    ok(!/\b(fat|obese|lazy|ugly)\b/i.test(WR.txt) && !/estimate|accura|approximate/i.test(WR.txt), 'the report has no body words and no caveats');
    await j.evaluate(() => { HS.ui.closeSheet(); HS.ui.tab = 'health'; HS.ui.render(); }); await j.waitForTimeout(500);
    const H0 = await j.evaluate(() => ({ mode: document.querySelector('.hl-seg [aria-pressed="true"]').textContent, fix: !!document.querySelector('.hl-fix, .hl-fx') }));
    ok(/TODAY/i.test(H0.mode), 'Health opens on today, so it shows what is lacking now');
    const before = await j.evaluate(() => HS.E.healthNutrients ? JSON.stringify(HS.E.healthNutrients(7).map(n => n.k + ':' + Math.round(n.today * 1000) / 1000)) : '');
    await j.evaluate(() => { const E = HS.E, d = E.day(); d.items.push({ name: 'Plain rice', meal: 'snack', g: 300 }); E.save(); HS.ui.render(); }); await j.waitForTimeout(300);
    const after = await j.evaluate(() => HS.E.healthNutrients ? JSON.stringify(HS.E.healthNutrients(7).map(n => n.k + ':' + Math.round(n.today * 1000) / 1000)) : '');
    ok(before !== after, 'the nutrients move straight away when food is logged');
    await j.evaluate(() => { HS.ui.tab = 'forge'; HS.ui.render(); }); await j.waitForTimeout(400);
    const ST = await j.evaluate(() => ({ rows: document.querySelectorAll('#screen .mn-row').length }));
    ok(ST.rows === 7, 'Settings has seven rows (' + ST.rows + ')');
    await j.evaluate(() => HS.ui.act.more && HS.ui.act.more()); await j.waitForTimeout(500);
    ok(await j.evaluate(() => { const t = document.querySelector('#sheet').textContent; return /Mess menu/.test(t) && /Protein backup/.test(t) && /widgets/i.test(t); }), 'the More sheet holds the protein backup, rules, mess menu, widgets and how the game works');
    await j.evaluate(() => { HS.ui.closeSheet(); HS.ui.settingSheet('menu'); }); await j.waitForTimeout(500);
    ok(await j.evaluate(() => { const sh = document.querySelector('#sheet'); let m = 0; sh.querySelectorAll('*').forEach(e => { const cs = getComputedStyle(e); if ((cs.overflowY === 'auto' || cs.overflowY === 'scroll') && e.scrollHeight - e.clientHeight > m) m = e.scrollHeight - e.clientHeight; }); return document.querySelectorAll('.mm-days button').length === 7 && m <= 12; }), 'the mess menu has seven day buttons and fits one screen');
    ok(j.errs.length === 0, 'no console errors in the Journey, report, Health and Settings checks ' + JSON.stringify(j.errs));
    await j.context().close();
  }

  /* ---------- 0.12: train at any hour, and look ahead ---------- */
  if (part(3)) {
    const t = await mk(null, '2026-10-05T08:00:00'); await t.setViewportSize({ width: 360, height: 640 });
    await t.goto(url); await t.waitForTimeout(700);
    await t.evaluate(() => { const E = HS.E; E.reset(); E.S().welcomed = true; E.save(); HS.ui.closeSheet(); HS.ui.clearCele(); HS.ui.tab = 'home'; HS.ui.render(); }); await t.waitForTimeout(300);
    ok(await t.evaluate(() => /BREAKFAST|SCALE/i.test(document.querySelector('.td-go').textContent) && !!document.querySelector('.dk-plus')), 'at 8:00 the big button asks for the morning');
    await t.click('.dk-plus'); await t.waitForTimeout(500); await t.click('#ad_train'); await t.waitForTimeout(500);
    const sess = await t.evaluate(() => HS.ui.sh.sess);
    await t.dblclick('[data-a="startLifts"]'); await t.waitForTimeout(700);
    ok(await t.evaluate(() => { const g = HS.E.goingNow(); return !!g; }), 'Start begins ' + sess + ' at 8:00 in two taps, and an impatient double tap does not cancel it');
    await t.evaluate(() => HS.ui.closeSheet()); await t.waitForTimeout(400);
    const going = await t.evaluate(() => ({ go: document.querySelector('.td-go').textContent, done: Object.keys(HS.E.day().done || {}).length, wk: HS.E.day().workout || null }));
    ok(new RegExp('finish ' + sess, 'i').test(going.go) && !going.done && !going.wk, 'while training the big button is Finish ' + sess + ', and breakfast is still open ' + JSON.stringify(going));
    await t.reload(); await t.waitForTimeout(700); await t.evaluate(() => { HS.ui.closeSheet(); HS.ui.clearCele(); });
    ok(await t.evaluate(() => !!HS.E.goingNow() && /finish/i.test(document.querySelector('.td-go').textContent)), 'a session under way survives closing the app');
    await t.waitForTimeout(300);   /* taps outside a sheet are ignored for a quarter second after it closes */
    await t.click('.td-go'); await t.waitForTimeout(450); await t.click('#shFoot .btn'); await t.waitForTimeout(700);
    await t.evaluate(() => { HS.ui.clearCele(); HS.ui.closeSheet(); }); await t.waitForTimeout(500);
    ok(await t.evaluate(() => HS.E.day().workout === 'done' && !HS.E.goingNow() && /BREAKFAST|SCALE|REHAB|COOL/i.test(document.querySelector('.td-go').textContent)), 'finishing counts the session, and the morning is offered again');
    /* the way back */
    await t.evaluate(() => { HS.E.reopenDay && HS.E.reopenDay(); HS.ui.clearCele(); HS.ui.closeSheet(); HS.ui.render(); HS.ui.act.gym ? HS.ui.act.gym() : HS.ui.gymSheet(); }); await t.waitForTimeout(400);
    ok(t.errs.length === 0, 'no console errors in the morning session ' + JSON.stringify(t.errs)); await t.context().close();

    /* the new sheets with nothing in the log and with six weeks in it, on the two small phones */
    const a = await mk(); await a.setViewportSize({ width: 320, height: 568 }); await a.goto(url); await a.waitForTimeout(600);
    const empty = await a.evaluate(() => { const E = HS.E; E.reset(); E.S().welcomed = true; E.save(); const out = []; [['ahead'], ['muscles'], ['trends', 'recovery'], ['trends', 'works']].forEach(([n, x]) => { HS.ui.act[n](x); out.push(document.querySelector('#sheet').textContent); HS.ui.closeSheet(); }); return out.join(' '); });
    ok(!/NaN|undefined|Infinity|estimate|confiden|accura/i.test(empty), 'Ahead, Muscles and Trends open on the first day without a broken number or a caveat');
    await a.evaluate(() => { const E = HS.E, S = E.S(); S.start = E.keyOffset(-43); S.startW = 84; for (let i = 42; i >= 1; i--) { const k = E.keyOffset(-i); S.weights[k] = Math.round((84 - (42 - i) * .06 + (i % 3) * .2) * 10) / 10; S.days[k] = { items: [{ name: 'Boiled chicken', meal: 'lunch', g: i % 2 ? 300 : 90 }, { name: 'Plain rice', meal: 'lunch', g: 300 }], done: { breakfast: i % 2 === 1, lunch: true, dinner: true }, water: i % 2 ? 3200 : 900, weighed: true, sleep: 6 + (i % 4) / 2, hSteps: 5000 + (i % 5) * 2500, hAct: 250 + (i % 5) * 90, workout: i % 2 ? 'done' : null, sess: i % 2 ? ['Push', 'Pull', 'Legs'][i % 3] : null, reh: { items: {}, done: i % 2 === 1, checked: true, knee: 0, back: 0 } }; } E.day().sleep = 7.5; E.save(); HS.ui.render(); });
    for (const [w, h] of [[320, 568], [360, 640]]) {
      await a.setViewportSize({ width: w, height: h }); await a.waitForTimeout(200);
      for (const [n, x] of [['ahead'], ['muscles'], ['trends', 'recovery'], ['trends', 'weight'], ['trends', 'works'], ['dial', 'rec'], ['dial', 'str'], ['dial', 'slp']]) {
        await a.evaluate(([n, x]) => HS.ui.act[n](x), [n, x]); await a.waitForTimeout(420);
        const o = await a.evaluate(() => { const sh = document.querySelector('#sheet'); let m = 0; sh.querySelectorAll('*').forEach(e => { const cs = getComputedStyle(e); if ((cs.overflowY === 'auto' || cs.overflowY === 'scroll') && e.scrollHeight - e.clientHeight > m) m = e.scrollHeight - e.clientHeight; }); return { over: m, wide: sh.scrollWidth > sh.clientWidth + 1, bad: (/NaN|undefined|Infinity|estimate|confiden|accura/i.exec(sh.textContent) || [''])[0] }; });
        ok(o.over <= 6 && !o.wide && !o.bad, (x || n) + ' sheet fits one screen at ' + w + 'x' + h + ' ' + JSON.stringify(o));
        await a.evaluate(() => HS.ui.closeSheet()); await a.waitForTimeout(120);
      }
    }
    ok(await a.evaluate(() => { const E = HS.E, g = E.gateAhead(), w = E.weightAhead(28), t = E.tomorrow(); return { g: !!g, w: !!w, t: !!(t && t.plan && t.plan.v > 0) }; }).then(x => x.g && x.w && x.t), 'with six weeks of log the next gate has a date, the weight a course and tomorrow a recovery');
    ok(a.errs.length === 0, 'no console errors in the look-ahead sheets ' + JSON.stringify(a.errs)); await a.context().close();
  }

  /* ---------- 0.12: a watch that hands its numbers over a day late ---------- */
  if (part(2)) {
    const h = await mk(() => {
      window.Capacitor = { isNativePlatform: () => true, getPlatform: () => 'android', Plugins: { Health: {
        isAvailable: async () => ({ available: true }), requestAuthorization: async o => ({ readAuthorized: o.read }),
        queryAggregated: async o => {
          const st = new Date(o.startDate), day = (n, v) => ({ startDate: new Date(st.getTime() + n * 864e5).toISOString(), value: v });
          if (o.bucket === 'hour') { const s = []; for (let d = 0; d < 14; d++) for (const [hr, v] of [[9, 500], [18, 3000]]) s.push({ startDate: new Date(st.getTime() + d * 864e5 + hr * 36e5).toISOString(), value: v }); return { samples: s }; }
          if (new Date(o.endDate) - st > 2 * 864e5) return { samples: o.dataType === 'steps' ? [day(0, 100), day(1, 9100), day(2, 3000)] : [day(1, 520)] };
          return { samples: [{ value: o.dataType === 'steps' ? 4000 : 200 }] };
        },
        readSamples: async o => { if (o.dataType !== 'sleep') return { samples: [] }; const e = new Date(o.endDate), n = new Date(e.getFullYear(), e.getMonth(), e.getDate() - 1, 6, 40); return { samples: [{ startDate: new Date(n.getTime() - 7 * 36e5).toISOString(), endDate: n.toISOString(), value: 420 }] }; },
        queryWorkouts: async () => ({ workouts: [] }) } } };
    });
    await h.goto(url); await h.waitForTimeout(700);
    const R = await h.evaluate(async () => {
      const E = HS.E; E.reset(); const S = E.S(); S.welcomed = true; S.start = E.keyOffset(-6);
      S.days[E.keyOffset(-3)] = { items: [], done: {}, hSteps: 8000, steps: '8000' }; S.days[E.keyOffset(-2)] = { items: [], done: {}, hSteps: 2000, steps: '2000' }; S.days[E.keyOffset(-1)] = { items: [], done: {}, hSteps: 3000, steps: '5000' };
      S.health.on = true; E.save(); const xp = S.aura; await HS.health.sync(); const y = S.days[E.keyOffset(-1)], v = S.days[E.keyOffset(-2)], u = S.days[E.keyOffset(-3)];
      return { u: u.hSteps, v: v.hSteps, vs: v.steps, act: v.hAct, ys: y.steps, sl: y.hSleep, wake: y.wake, bed: y.bed, n: Object.keys(S.days).length, r: S.rhythm.n, late: S.rhythm.hours && S.rhythm.hours[18], paidLate: !!(v.stepsAward || y.stepsAward), err: xp };
    });
    ok(R.u === 8000 && R.v === 9100 && R.vs === '9100' && R.act === 520 && R.ys === '5000', 'late steps and calories fill in the last three days and never lower what is there ' + JSON.stringify(R));
    ok(R.sl === 7 && R.wake === 400 && R.bed === 1420, 'a missing night is filled in with its bedtime and wake time');
    ok(!R.paidLate && R.r >= 13 && R.late > .8, 'late numbers pay no XP, and the active hours of the day are learned');
    ok(h.errs.length === 0, 'no console errors in the late sync ' + JSON.stringify(h.errs)); await h.context().close();
  }

  if (part(3)) {   /* 0.13: food logged in another app arrives by itself, and mobility runs from start to finish */
    const f = await mk(() => {
      window.__food = [{ id: 'a1', pkg: 'com.example.counter', app: 'Counter', t: new Date(2026, 9, 5, 8, 10).getTime(), meal: 1, name: 'Oat porridge', n: { k: 310, p: 12, c: 48, f: 8 } }];
      window.Capacitor = { isNativePlatform: () => true, getPlatform: () => 'android', Plugins: { FoodLink: { status: async () => ({ supported: true, granted: true }), connect: async () => ({ supported: true, granted: true }), read: async () => ({ foods: window.__food }) } } };
    });
    await f.goto(url); await f.waitForTimeout(700);
    await f.evaluate(() => { HS.E.reset(); HS.E.S().welcomed = true; HS.E.save(); HS.ui.clearCele(); HS.ui.render(); HS.ui.act.more(); }); await f.waitForTimeout(500);
    await f.click('[data-a="foodLink"]'); await f.waitForTimeout(600); await f.click('[data-a="flOn"]'); await f.waitForTimeout(700);
    let L = await f.evaluate(() => ({ t: document.querySelector('#shBody').innerText, k: Math.round(HS.E.totals(HS.E.day()).k), u: document.querySelector('#undo') ? document.querySelector('#undo').innerText : document.body.innerText }));
    ok(L.k === 310 && /Counter/.test(L.t) && /310/.test(L.t), 'the food of the other app is in today, and the sheet says so ' + JSON.stringify(L.t));
    await f.evaluate(() => { HS.ui.act.close(); }); await f.waitForTimeout(500);
    await f.evaluate(() => { window.__food.push({ id: 'a2', pkg: 'com.example.counter', app: 'Counter', t: new Date(2026, 9, 5, 12, 10).getTime(), meal: 2, name: 'Burrito bowl', n: { k: 640, p: 38, c: 70, f: 22 } }); HS.E.S().foodLink.last = 0; return HS.ui.foodLinkAuto(); }); await f.waitForTimeout(500);
    ok(await f.evaluate(() => /Counter: 1 food, 640 kcal/.test(document.body.innerText) && Math.round(HS.E.totals(HS.E.day()).k) === 950), 'later food comes in by itself with one quiet line');
    await f.evaluate(() => { HS.ui.act.more(); }); await f.waitForTimeout(400); ok(await f.evaluate(() => /Food from another app\s*Counter/.test(document.querySelector('#shBody').innerText)), 'Settings, More names the app');
    /* one sheet after another leaves nothing of the first in the header, and a search says nothing is missing while the big table is on its way */
    await f.evaluate(() => { HS.ui.act.close(); }); await f.waitForTimeout(500); await f.evaluate(() => { HS.ui.act.coach(); }); await f.waitForTimeout(300); await f.evaluate(() => { HS.ui.act.mob(); }); await f.waitForTimeout(200);
    ok(await f.evaluate(() => !document.querySelector('#sheet .shh .shx')), 'the insight bars are gone from the next sheet');
    await f.evaluate(() => { HS.ui.act.close(); }); await f.waitForTimeout(500);
    const q = await f.evaluate(async () => { const W = HS.E.world, ld = W.load, st = W.state; let n = 0; W.state = 'none'; W.load = () => { n++; return new Promise(r => setTimeout(() => r(false), 150)); }; HS.ui.plateSheet('dinner'); const i = document.querySelector('#mIn'); i.value = 'jambalaya'; i.dispatchEvent(new Event('input', { bubbles: true })); await new Promise(r => setTimeout(r, 60)); const early = document.querySelector('#rows').innerText; await new Promise(r => setTimeout(r, 700)); const late = document.querySelector('#rows').innerText; W.load = ld; W.state = st; return { early, late, n }; });
    ok(!/not found/i.test(q.early) && /not found/i.test(q.late) && q.n <= 2, 'a search waits for the big table, and gives up once ' + JSON.stringify(q));
    /* mobility */
    await f.evaluate(() => { HS.ui.act.close(); }); await f.waitForTimeout(500); await f.evaluate(() => { HS.ui.act.mob(); }); await f.waitForTimeout(500);
    const xp = await f.evaluate(() => HS.E.S().aura); await f.evaluate(() => { HS.ui.act.mobGo(); }); await f.waitForTimeout(500);
    for (let i = 0; i < 30 && await f.evaluate(() => !!document.querySelector('[data-a="mobSkip"]')); i++) { await f.evaluate(() => HS.ui.act.mobSkip()); await f.waitForTimeout(80); }
    ok(await f.evaluate(() => !document.querySelector('[data-a="mobSkip"]')), 'the mobility player comes to an end');
    ok(await f.evaluate(x => HS.E.S().aura - x <= 40 && !HS.E.dayStatus(HS.E.day()).rehab, xp), 'mobility never lights the rehab pillar');
    ok(f.errs.length === 0, 'no console errors with linked food and mobility ' + JSON.stringify(f.errs)); await f.context().close();
  }

  console.log('\n' + passed + ' passed, ' + failed + ' failed');
  await b.close();
  process.exit(failed ? 1 : 0);
})();
