/* loop.js: version 0.18. Last night guessed from the phone, the Sleep page, the evening prophecy and the morning reveal, the chest's story, four reminders a
   day at most with buttons, and the line bank. No browser.   Run: node prototype/test/loop.js */
'use strict';
const path = require('path'), J = f => path.join(__dirname, '..', 'js', f);
const store = {}, RD = Date; let clock = new RD('2026-10-05T12:30:00').getTime();
global.Date = class extends RD { constructor(...a) { if (a.length) super(...a); else super(clock); } static now() { return clock; } };
global.window = global; global.localStorage = { getItem: k => (k in store ? store[k] : null), setItem: (k, v) => { store[k] = String(v); }, removeItem: k => { delete store[k]; } };
global.document = { addEventListener() {}, getElementById: () => null, hidden: false, createElement: () => ({ getContext: () => ({}) }), body: { classList: { add() {}, remove() {}, toggle() {} } } };
['nutri-data', 'data', 'content', 'lifts', 'joint', 'figures', 'engine', 'engine-plus', 'nutri', 'engine-v8', 'engine-insight', 'engine-whoop', 'engine-predict', 'engine-mood', 'engine-verdict', 'mobility', 'engine-coach', 'engine-next', 'story', 'engine-loop', 'chimes', 'lines', 'notify'].forEach(n => require(J(n + '.js')));
const HS = global.HS, E = HS.E, N = HS.notify;
let pass = 0, fail = 0; const ok = (c, m) => { if (c) pass++; else { fail++; console.log('FAIL', m); } };
const T = '2026-10-05', ts = (k, h) => new RD(k + 'T00:00:00').getTime() + h * 3600e3, at = (h, k) => { clock = ts(k || T, h); E.rev = (E.rev || 0) + 1; }, clone = x => JSON.parse(JSON.stringify(x));
function life(n, edit) {
  at(12.5); const raw = { v: 5, cfg: { name: 'H', height: 166, age: 21 }, start: E.addDays(T, -n), startW: 84, days: {}, weights: {} };
  for (let i = n; i >= 1; i--) { const k = E.addDays(T, -i), d = { items: [{ name: 'Chapati', g: 120, meal: 'lunch' }], done: { lunch: true }, water: 3000, waterHit: true, weighed: true, at: {} }; raw.weights[k] = 84 - (n - i) * .05; if (edit) edit(d, i, k, raw); raw.days[k] = d; }
  E._set(E.migrate(raw)); E.rev = (E.rev || 0) + 1; return E.S();
}
const Y = E.addDays(T, -1), T1 = E.addDays(T, 1);

/* ---- last night, from the phone ---- */
let s = life(20); at(7 + 5 / 60, T);
let g = E.noteReturn(ts(Y, 23 + 35 / 60), Date.now());
ok(g && g.k === T && g.bed === 1425 && g.wake === 420 && g.h === 7.25, 'left at 11:35 pm, back at 7:05 am: asleep 11:45 pm to 7:00 am (quarter hours) ' + JSON.stringify(g));
ok(E.todayLine().id === 'night' && /^Slept 11:45 pm to 7:00 am\? 7 h 15 min\.$/.test(E.todayLine().t) && E.todayLine().go === 'sleepGuess', 'it is the first thing on Today: ' + E.todayLine().t);
ok(E.noteReturn(ts(Y, 23 + 35 / 60), Date.now()) === g, 'asking twice changes nothing');
ok(E.answerGuess('yes') && E.sleepOf(T).h === 7.25 && s.days[T].bed === 1425 && s.days[T].wake === 420 && s.days[T].sleepAward && !E.sleepGuess(), 'a yes logs it like the weigh-in would, with bed and wake');
ok(E.todayLine().id !== 'night', 'and the question is gone');
s = life(20); at(7, T); E.noteReturn(ts(Y, 23), Date.now()); ok(E.answerGuess('no') && !E.sleepGuess() && E.sleepOf(T).h == null, 'a no writes nothing and asks no more today');
s = life(20); at(7, T); E.noteReturn(ts(Y, 23), Date.now()); ok(E.answerGuess(6) && E.sleepOf(T).h === 6, 'set by hand it takes the hours given');
s = life(20); at(9, T);
ok(E.noteReturn(ts(T, 7.5), Date.now()) === null, 'two hours away is not a night');
ok(E.noteReturn(ts(Y, 15), Date.now()) === null, 'left in the afternoon is not a night');
ok(E.noteReturn(ts(Y, 19.5), Date.now()) === null, 'left at 7:30 pm is not bedtime either (leaving the app is not putting the phone down)');
at(10, T); ok(E.noteReturn(ts(Y, 21.5), Date.now()) === null, 'a night of twelve hours is not offered'); at(9, T);
ok(E.noteReturn(ts(E.addDays(T, -2), 22), Date.now()) === null, 'more than fourteen hours is not a night either');
at(14, T); ok(E.noteReturn(ts(Y, 23), Date.now()) === null, 'back after 1 pm is not a morning');
at(8, T); s.days[T] = Object.assign(s.days[T] || {}, { hSleep: 6.5 }); ok(E.noteReturn(ts(Y, 23), Date.now()) === null, 'Samsung already knows the night');
s = life(20); at(4, T); ok(E.noteReturn(ts(Y, 22), Date.now()) === null, 'at 4 am the day has not begun: no guess for yesterday');
s = life(20); at(7, T); E.noteReturn(ts(Y, 23), Date.now()); at(7, T1); ok(!E.sleepGuess(), 'yesterday\u2019s guess is not asked tomorrow');

/* ---- the Sleep page ---- */
s = life(20, (d, i) => { if (i <= 14) { d.sleep = i % 2 ? 6 : 7.5; d.bed = i % 2 ? 1410 : 1380; d.wake = i % 2 ? 420 : 435; } }); at(12.5);
let P = E.sleepPage();
ok(P.nights.length === 14 && P.nights[13].k === T && P.avg != null && Math.abs(P.avg - E.trendOf('sleep', 28).avg) < .06 && Math.abs(P.avg - 6.6) < .06, 'fourteen nights; the week is the same number Stats shows ' + P.avg);
ok(P.debt === 6, 'the debt is what the last seven finished nights fell short of 7.5 h: ' + P.debt);
ok(P.steady === 'Steady' && P.spread <= 30, 'bed within half an hour every night is steady ' + P.spread);
ok(/behind/.test(P.line), 'six hours behind: the line says so ' + P.line);
s = life(20, (d, i) => { if (i <= 14) { d.sleep = 7.5; d.bed = i % 3 === 0 ? 60 : i % 3 === 1 ? 1320 : 1440 - 1; d.wake = 450; } }); P = E.sleepPage();
ok(P.steady === 'Varied' || P.steady === 'Loose', 'bedtimes two hours apart are not steady: ' + P.steady + ' ' + P.spread);
ok(E.sleepPage().nights.every(n => n.h == null) === false && life(5) && E.sleepPage().avg === null && /No nights/.test(E.sleepPage().line), 'with no nights it says how to add one');
let c1 = E.energyCurve(420, 1380, 7.5), c2 = E.energyCurve(420, 1380, 4.5);
ok(c1.peak.m >= 900 && c1.peak.m <= 1230, 'the day is at its best in the late afternoon or early evening ' + E.clock(c1.peak.m));
ok(!c1.dip || (c1.dip.m >= 720 && c1.dip.m <= 1080 && c1.pts.indexOf(c1.dip) > 1), 'a dip after lunch is named only where the curve really turns ' + (c1.dip && E.clock(c1.dip.m)));
const c3 = E.energyCurve(510, 90, 7.5, 210); ok(c3.peak.m >= 1080 || c3.peak.m < 120, 'a late sleeper\u2019s best hours come later: ' + E.clock(c3.peak.m));
ok(c2.pts.reduce((a, p) => a + p.v, 0) < c1.pts.reduce((a, p) => a + p.v, 0) && c1.pts.every(p => p.v >= 0 && p.v <= 100), 'a short night leaves less energy all day');

/* ---- the prophecy and the reveal ---- */
s = life(40, (d, i, k, r) => { r.weights[k] = 80 - .04 * (40 - i); }); at(15);
ok(E.prophesy() === null, 'no prophecy before 8 pm');
at(21); let p = E.prophesy();
ok(p && p.k === T1 && Math.abs(p.hi - p.lo - 1) < .01 && p.w > 77 && p.w < 79.5 && E.prophesy() === p, 'after 8 pm one prophecy for tomorrow morning ' + JSON.stringify(p));
ok(E.todayLine().id !== 'reveal' && E.reveal() === null, 'nothing to reveal yet');
at(7.5, T1); ok(E.reveal() === null, 'nothing before the weigh-in');
s.weights[T1] = Math.round((p.w + .2) * 10) / 10; let r = E.reveal();
ok(r && r.hit && r.n === 1 && r.right === 1 && E.reveal().n === 1, 'inside the band it was right, and judged once ' + JSON.stringify(r));
ok(E.todayLine().id === 'reveal' && /^Called it/.test(E.todayLine().t), 'the reveal is on Today: ' + E.todayLine().t);
E.revealSeen(); ok(E.todayLine().id !== 'reveal', 'once seen it goes');
at(21, T1); p = E.prophesy(); at(7.5, E.addDays(T, 2)); s.weights[E.addDays(T, 2)] = p.w + 1.2; r = E.reveal();
ok(r && !r.hit && r.n === 2 && r.right === 1 && E.todayLine().id !== 'reveal', 'off by more than half a kilo it was wrong, counted quietly, not put on Today');

s.proph.n = 20; s.proph.errs = Array(14).fill(.4); s.proph.e = 9; s.proph.pe = 6; s.proph.last.told = false; ok(!E.prophecyTrusted(), 'more error than "the scale says what it said" after 14 mornings: kept, not shown');
s.proph.e = 5; ok(E.prophecyTrusted(), 'less error: shown');
{ const q = s.proph, o = { errs: q.errs, e: q.e, pe: q.pe }; q.errs = []; q.e = 9; q.pe = 1; ok(E.prophecyTrusted(), 'an older save\u2019s tally does not decide: the count starts when errors are kept'); Object.assign(q, o); }
s.proph.errs = [.1, .2, .1, .3, .2, .1, .2, .25, .15, .1]; ok(E.prophBand() >= .2 && E.prophBand() <= .25, 'the band follows the owner\u2019s own misses: ' + E.prophBand()); s.proph.errs = [];
/* ---- the chest's story ---- */
s = life(10); at(18);
ok(HS.STORY.length === 60 && HS.STORY.every(x => x.title && x.text.length >= 100 && x.text.length <= 300 && !/[\u2014\u2013]/.test(x.text)), 'sixty pages, none too long, no dashes');
ok(E.storyToday() === null, 'no page before a chest');
E.emit('chest', { tier: 'rare' }); let pg = E.storyToday();
ok(pg && pg.i === 0 && s.story.p === 1, 'the first chest opens page 1');
ok(E.todayLine().id === 'story' && E.todayLine().go === 'story', 'Today offers the page: ' + E.todayLine().t);
E.storyRead(); ok(E.todayLine().id !== 'story', 'read, it goes');
E.emit('chest', { tier: 'rare' }); ok(s.story.p === 1 && E.storyToday().i === 0, 'a second chest the same day does not turn the page');
at(18, T1); E.emit('chest', {}); ok(E.storyToday().i === 1, 'the next day the next page');
s.story.p = 60; s.story.day = ''; E.emit('chest', {}); ok(E.storyToday() === null && E.todayLine().id !== 'story', 'after the last page the book is finished: nothing is told twice');

/* ---- four reminders a day ---- */
s = life(30, (d, i) => { d.reh = { done: false }; d.weighed = true; }); at(12.5);
ok(E.nudgeNeed('rehab') > E.nudgeNeed('weigh'), 'a habit missed every day needs a reminder more than one always done');
const L = ['weigh', 'breakfast', 'lunch', 'dinner', 'rehab', 'spark', 'water', 'midwater', 'clear'].map(x => ({ slot: x, own: false }));
let ch = E.nudgeChoose(L);
ok(ch.length === 4 && ch.some(x => x.slot === 'rehab') && !ch.some(x => x.slot === 'weigh'), 'four a day, the missed rehab among them, the scale left out: ' + ch.map(x => x.slot));
ch = E.nudgeChoose(L.map(x => x.slot === 'weigh' || x.slot === 'clear' ? { slot: x.slot, own: true } : x));
ok(ch.some(x => x.slot === 'weigh') && ch.some(x => x.slot === 'clear') && ch.length === 4, 'the ones set by hand always ring ' + ch.map(x => x.slot));
ch = E.nudgeChoose(['weigh', 'lunch', 'dinner', 'rehab', 'spark'].map(x => ({ slot: x, own: true }))); ok(ch.length === 5, 'and are never cut, even past four');
ok(E.nudgeChoose(L).map(x => x.slot).join() === L.filter(x => E.nudgeChoose(L).some(y => y.slot === x.slot)).map(x => x.slot).join(), 'they keep their order');
/* with the phone's plugin */
const sent = []; let types = null;
HS.native = { native: () => true, plugin: () => ({ checkPermissions: async () => ({ display: 'granted' }), createChannel: async () => {}, deleteChannel: async () => {}, registerActionTypes: async x => { types = x; }, schedule: async x => { sent.push(...x.notifications); }, getPending: async () => ({ notifications: [] }), cancel: async () => {}, addListener: () => ({}) }) };
(async () => {
  s = life(30); s.remind = { on: true }; at(6, T);
  await N.schedule();
  const byDay = {}; sent.forEach(n => { const k = n.extra.k; byDay[k] = (byDay[k] || 0) + 1; });
  ok(sent.length > 20 && Object.values(byDay).every(v => v <= 4), 'scheduled: at most four on any day ' + JSON.stringify(byDay));
  ok(types && types.types.some(t => t.id === 'hs-water' && t.actions[0].title === '+250 ml') && types.types.some(t => t.id === 'hs-meal'), 'buttons are registered with the phone');
  ok(sent.filter(n => /water/.test(n.extra.slot)).every(n => n.actionTypeId === 'hs-water') && sent.filter(n => /lunch|dinner|breakfast/.test(n.extra.slot)).every(n => n.actionTypeId === 'hs-meal'), 'water and meal reminders carry their buttons');
  ok(sent.every(n => n.body && !/\{[nst]\}/.test(n.body)), 'every body is filled in');
  s.proph.last = { k: T1, w: 78, lo: 77.5, hi: 78.5, rec: null, told: false, judged: false, hit: false }; const mo = N.ahead().filter(x => x.slot === 'morning');
  ok(mo.length === 1 && mo[0].day === 1 && mo[0].body && !/\{n\}/.test(mo[0].body), 'the morning after a prophecy has its own reminder: ' + (mo[0] && mo[0].body));
  s.proph.last.judged = true; ok(!N.ahead().some(x => x.slot === 'morning'), 'not once it is judged'); s.proph.last = null;
  ok(mo[0] && !/\d/.test(mo[0].body) && /scale|weigh|judge/i.test(mo[0].body), 'it asks for the scale and names no number to chase: ' + (mo[0] && mo[0].body));
  /* the four hold across the day: a later plan never adds to a day already planned (review round, 0.18) */
  s.proph.last = null; s.capPlan = {}; sent.length = 0; at(6, T); await N.schedule(); const first = sent.filter(n => n.extra.k === T1).map(n => n.extra.slot).sort();
  sent.length = 0; at(13.5, T); s.days[T].reh = { done: true }; await N.schedule(); const later = sent.filter(n => n.extra.k === T1).map(n => n.extra.slot).sort();
  ok(first.length <= 4 && later.every(x => first.includes(x)), 'tomorrow keeps the reminders it was given: ' + first + ' then ' + later);
  const today0 = Object.keys(s.capPlan).includes(T1) && s.capPlan[T1].length <= 4; ok(today0, 'the plan of each day is kept ' + JSON.stringify(s.capPlan[T1]));
  s.proph.last = { k: T1, w: 78, lo: 77.5, hi: 78.5, rec: null, told: false, judged: false, hit: false }; sent.length = 0; s.capPlan = {}; await N.schedule();
  const t1 = sent.filter(n => n.extra.k === T1); ok(t1.some(n => n.extra.slot === 'morning') && t1.filter(n => n.extra.slot !== 'morning' && n.extra.slot !== 'bed').length <= 4, 'the prophecy\u2019s morning line rides outside the four ' + t1.map(n => n.extra.slot));
  s.proph.last = null;
  /* council round: only the next three days are kept, pain days, nothing scheduled twice */
  s.capPlan = {}; sent.length = 0; at(6, T); await N.schedule(); ok(Object.keys(s.capPlan).length <= 3, 'only the next three days are kept: ' + Object.keys(s.capPlan));
  const calls = []; const pl = HS.native.plugin; HS.native.plugin = () => Object.assign(pl(), { schedule: async x => { calls.push(x.notifications.length); } });
  s.capPlan = {}; await N.schedule(); await N.schedule(); await N.schedule(); ok(calls.length <= 1, 'leaving three times with nothing changed schedules at most once: ' + calls.length);
  const before = calls.length; await N.disable(); await N.schedule(); ok(calls.length === before + 1, 'turned off and on, everything is scheduled again (' + calls.length + ')'); HS.native.plugin = pl;
  s.cfg.roast = 'savage'; s.days[T] = Object.assign(s.days[T] || {}, { workout: 'pain' }); s.capPlan = {}; sent.length = 0; at(6.5, T); await N.schedule();
  const t0 = sent.filter(n => n.extra.k === T); ok(!t0.some(n => n.extra.slot === 'gym'), 'a pain day has no session reminder');
  const rh = t0.filter(n => n.extra.slot === 'rehab'); ok(rh.every(n => HS.LINES.rehab.nice.includes(n.body)), 'and rehab speaks gently that day ' + (rh[0] && rh[0].body)); s.cfg.roast = 'nice'; delete s.days[T].workout;
  /* the buttons */
  at(16, T); const w0 = E.day().water || 0; ok(/\+250 ml/.test(N.act('w250', { slot: 'water', k: T })) && E.day().water === w0 + 250, '+250 ml from the reminder adds water');
  ok(N.act('w250', { slot: 'water', k: Y }) === null && E.day().water === w0 + 250, 'yesterday\u2019s reminder adds nothing today');
  ok(/skipped/.test(N.act('skip', { slot: 'dinner', k: T })) && E.day().skip.dinner === true, 'Skipped it marks the meal skipped');
  E.day().done.lunch = true; ok(N.act('skip', { slot: 'lunch', k: T }) === null && !E.day().skip.lunch, 'a meal already logged is not skipped');
  E.day().items.push({ name: 'Chapati', g: 60, meal: 'breakfast' }); ok(N.act('skip', { slot: 'breakfast', k: T }) === null && !E.day().skip.breakfast, 'nor one with food on its plate');
  /* the line bank */
  const LN = HS.LINES, slots = ['weigh', 'breakfast', 'lunch', 'dinner', 'rehab', 'gym', 'spark', 'clear', 'water', 'midwater', 'bed', 'morning'];
  ok(slots.every(x => LN[x] && ['nice', 'playful', 'savage'].every(t => LN[x][t] && LN[x][t].length >= 10)), 'every reminder has at least ten lines in each tone');
  const all = []; slots.forEach(x => ['nice', 'playful', 'savage'].forEach(t => LN[x][t].forEach(l => all.push([x, l]))));
  const bad = all.filter(([x, l]) => l.length > 90 || /[\u2014\u2013]| - /.test(l) || /\b(fat|belly|chubby|ugly|lazy|skinny|gut|flab|weight loss|lose weight|eat less|skip (a |the )?meal|starve)\b/i.test(l) || (/\{[st]\}/.test(l) && x !== 'spark') || /set as you go|each set|close button|close the day|midnight|ends quietly|lose it|story you tell|ate air|sees everything|starts again|extension|bell has rung|window is open/i.test(l));   /* council round: no false streak threats, nothing the app no longer has, no timing the reminder cannot know */
  ok(!bad.length, 'no line is long, has a dash, touches the body or eating less, or speaks of the streak outside the streak reminder: ' + JSON.stringify(bad.slice(0, 3)));
  ok(new Set(all.map(x => x[1])).size === all.length, 'no line is said twice');
  const days = new Set(); for (let i = 0; i < 7; i++) days.add(N.line('rehab', 'nice', 1, E.addDays(T, i), { word: 0 })); ok(days.size >= 3, 'the same wording reads differently through the week: ' + days.size);
  ok(N.line('lunch', 'nice', 0, T, { word: 1 }) !== N.line('lunch', 'nice', 0, T, { word: 2 }), 'and the three wordings differ');
  /* saves */
  const o = clone(E.S()); delete o.guess; delete o.proph; delete o.story; const m = E.migrate(o);
  ok(m.guess === null && m.proph.n === 0 && m.story.p === 0, 'a save from before 0.18 loads');
  [5, 'x', { k: 'nope', bed: 1, wake: 2, h: 7 }, { k: T, bed: 1, wake: 2, h: 40 }].forEach(v => ok(E.migrate(Object.assign(clone(E.S()), { guess: v })).guess === null, 'a damaged guess is dropped ' + JSON.stringify(v)));
  [5, { n: -1, hit: 'x' }, { n: 2, hit: 7, last: { k: T } }].forEach(v => { const q = E.migrate(Object.assign(clone(E.S()), { proph: v })).proph; ok(q.n >= 0 && q.hit <= q.n && (q.last === null || typeof q.last.w === 'number'), 'a damaged prophecy count is repaired ' + JSON.stringify(q)); });
  ok(E.migrate(Object.assign(clone(E.S()), { story: { p: 'x', day: 7, read: {} } })).story.p === 0, 'a damaged story place is repaired');
  console.log(pass + ' passed, ' + fail + ' failed'); process.exit(fail ? 1 : 0);
})();
