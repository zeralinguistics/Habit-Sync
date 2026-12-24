/* next.js: whole and half food days, the protein answer, the short rehab, the averaged weight forecast, reminders that learn, and the app's check on itself. No browser.
   Run: node prototype/test/next.js */
'use strict';
const path = require('path'), J = f => path.join(__dirname, '..', 'js', f);
const store = {}, RD = Date; let clock = new RD('2026-10-05T12:30:00').getTime();
global.Date = class extends RD { constructor(...a) { if (a.length) super(...a); else super(clock); } static now() { return clock; } };
global.window = global; global.localStorage = { getItem: k => (k in store ? store[k] : null), setItem: (k, v) => { store[k] = String(v); }, removeItem: k => { delete store[k]; } };
global.document = { addEventListener() {}, getElementById: () => null, hidden: false, createElement: () => ({ getContext: () => ({}) }), body: { classList: { add() {}, remove() {}, toggle() {} } } };
['nutri-data', 'data', 'content', 'lifts', 'joint', 'figures', 'engine', 'engine-plus', 'nutri', 'engine-v8', 'engine-insight', 'engine-whoop', 'engine-predict', 'engine-mood', 'engine-verdict', 'mobility', 'engine-coach', 'engine-next', 'notify'].forEach(n => require(J(n + '.js')));
const HS = global.HS, E = HS.E;
let pass = 0, fail = 0; const ok = (c, m) => { if (c) pass++; else { fail++; console.log('FAIL', m); } };
const T = '2026-10-05', at = (h, k) => { clock = new RD((k || T) + 'T00:00:00').getTime() + h * 3600e3; E.rev = (E.rev || 0) + 1; }, clone = x => JSON.parse(JSON.stringify(x));
const MEALS = { breakfast: [['Boiled egg', 150], ['Aloo paratha', 200]], lunch: [['Chicken breast, cooked', 200], ['Chapati', 120], ['Dal makkani', 200]], dinner: [['Paneer, plain', 220], ['Chapati', 120], ['Dal makkani', 200]] };
Object.keys(MEALS).forEach(m => { MEALS[m] = MEALS[m].filter(x => E.food(x[0])); });
ok(Object.values(MEALS).every(l => l.length >= 1), 'the foods of this test exist');
/* a life of n days; edit(day, i back from today, key) changes one */
function life(n, edit, today) {
  at(12.5); const raw = { v: 5, cfg: { name: 'H', height: 166, age: 21 }, start: E.addDays(T, -n), startW: 84, days: {}, weights: {} };
  for (let i = n; i >= 1; i--) { const k = E.addDays(T, -i), d = { items: [], done: {}, water: 3000, at: {} }; Object.keys(MEALS).forEach(m => { MEALS[m].forEach(x => d.items.push({ name: x[0], g: x[1], meal: m })); d.done[m] = true; }); raw.weights[k] = 84 - (n - i) * .05; if (edit) edit(d, i, k, raw); raw.days[k] = d; }
  if (today) raw.days[T] = today; E._set(E.migrate(raw)); E.rev = (E.rev || 0) + 1; return E.S();
}
const drop = (d, m) => { d.items = d.items.filter(x => x.meal !== m); delete d.done[m]; };

/* ---- whole, half, and none ---- */
let s = life(56); const Y = E.addDays(T, -1), whole = E.tdee();
ok(E.isLogged(s.days[Y]) && !E.halfDay(s.days[Y]) && E.askMeal() === null, 'a day with three meals is whole and nothing is asked');
s = life(56, (d, i) => { if (i % 4 === 1) drop(d, 'dinner'); });
ok(E.halfDay(s.days[Y]) && !E.isLogged(s.days[Y]), 'a day without its dinner is half');
const half = E.tdee(), ate = Object.values(s.days).filter(d => (d.done || {}).dinner).length;
ok(Math.abs(half.eaten - whole.eaten) < 2 && half.logged === ate, 'half days do not pull down what was eaten: ' + Math.round(half.eaten) + ' for ' + Math.round(whole.eaten));
const pr = E.trendOf('protein', 28); ok(pr.pts.filter(p => p.v == null).length === 7, 'nor the averages in Stats ' + pr.pts.filter(p => p.v == null).length);
let q = E.askMeal(); ok(q && q.meal === 'dinner' && q.k === Y, 'the missing dinner is asked about');
at(9); ok(E.todayLine().id === 'ask' && E.todayLine().go === 'askMeal', 'on Today in the morning ' + E.todayLine().t); at(14); ok(E.todayLine().id !== 'ask', 'and not after lunch'); at(9);
E.answerMeal(Y, 'dinner', 'ate'); ok(E.askMeal() === null && !E.isLogged(s.days[Y]) && Math.abs(E.intake(s.days[Y]) - whole.eaten) < 5, 'ate: counted as the usual dinner, for the sums only');
E.answerMeal(Y, 'dinner', 'skip'); ok(E.isLogged(s.days[Y]) && E.intake(s.days[Y]) === E.totals(s.days[Y]).k, 'skipped: the day is whole as it stands');
E.answerMeal(Y, 'dinner', null); ok(!!E.askMeal() && s.days[Y].fd === null, 'and it can be taken back');
s = life(56, d => drop(d, 'breakfast')); ok(E.isLogged(s.days[Y]) && !E.askMeal(), 'a breakfast never eaten is not missing');
s = life(56, (d, i) => { if (i <= 5) { d.items = []; d.done = {}; } }); const held = E.tdee(); s = life(56);
ok(held.held && !E.tdee().held && Math.abs(held.est - whole.est) < 60, 'five empty days: the burn holds its value ' + held.est + ' for ' + whole.est);
s = life(10, (d, i) => { if (i === 1) drop(d, 'lunch'); }, null); s.days[Y].fd = null;
[7, 'x', [1], { lunch: 'maybe', tea: 'ate' }].forEach(v => { const r = clone(E.S()); r.days[Y].fd = v; const m = E.migrate(r); ok(m.days[Y].fd === null || !Object.keys(m.days[Y].fd).length, 'a damaged answer is dropped ' + JSON.stringify(v)); });

/* ---- protein: one food, one amount ---- */
s = life(40); at(15);
for (const g of [8, 15, 30, 60, 110]) {
  const w = E.rescueOf(g, 'dinner'); ok(w.length >= 1 && w.every(x => x.p <= 60 && x.g > 0 && E.food(x.name)) && w.every(x => !/undefined|NaN/.test(x.say)), g + ' g: ' + w.map(x => x.say + ' ' + x.p + ' g').join(', '));
  const t = E.rescueSay(g, 'dinner'); ok(/^Add .+ to dinner\.$/.test(t) && t.length < 80 && !/about|estimate|roughly/i.test(t), t);
}
ok(E.rescueOf(20, 'dinner')[0].closes && E.rescueOf(20, 'dinner')[0].p < 60, 'a small gap gets a small answer: ' + E.rescueOf(20, 'dinner')[0].say); ok(E.rescueOf(0, 'dinner').length === 0, 'nothing missing, nothing said');
ok(E.rescueOf(40, 'dinner').filter(x => /scoop|powder/i.test(x.name)).length === 1, 'never two powders side by side'); ok(E.rescueOf(40, 'dinner').some(x => x.bk), 'the powder is always one of the ways');
life(40, d => { d.items = d.items.filter(x => x.name !== 'Chicken breast, cooked' && x.name !== 'Paneer, plain'); }, { items: [{ name: 'Chapati', g: 80, meal: 'lunch' }], done: { breakfast: true, lunch: true } }); at(15);
const line = E.todayLine(); ok(line.id === 'protein' && line.go === 'rescue' && / to dinner\.$/.test(line.t), 'Today says it and opens the dinner plate: ' + line.t); ok(E.rescue().meal === 'dinner' && E.rescue().ways.length > 0, 'with the ways on it');

/* ---- rehab: short on the days it falls away ---- */
const reh = f => (d, i, k) => { d.workout = i % 2 ? 'done' : null; if (f(d, i)) { d.reh = { done: true, checked: true, knee: 1, back: 1 }; d.at.rehab = 1200; } };
life(40, reh(d => d.workout === 'done')); at(21); let p = E.rehabPlan(); ok(p.mode === 'quick' && p.moves > 0 && p.moves <= E.rehabProgress().block, 'a day it is usually left out gets the short one: ' + p.moves + ' moves');
E.S().days[T] = Object.assign(E.S().days[T] || {}, { workout: 'done' }); p = E.rehabPlan(); ok(p.mode === 'full' && p.moves > E.rehabProgress().block, 'after training, when it is usually done, the whole one: ' + p.moves);
life(40, reh(() => false), { items: [], done: { dinner: true }, skip: {} }); at(20.5); ok(E.todayLine().id === 'rehab' && E.todayLine().go === 'rehabGo', 'after dinner the line speaks of it: ' + E.todayLine().t);
E.day().reh = { done: false, checked: true, knee: 7, back: 1 }; ok(E.todayLine().id !== 'rehab', 'never with a red pain check'); E.day().reh = null; E.day().workout = 'pain'; ok(E.todayLine().id !== 'rehab', 'never on a pain day');

/* ---- the weight forecast ---- */
const noise = i => Math.sin(i * 12.9898) * .35; let good = 0, n = 0;
for (const slope of [-.09, -.05, 0, .04]) { life(56, (d, i, k, r) => { r.weights[k] = 80 + slope * (56 - i) + noise(i); }); const a = E.weightAhead(), want = 80 + slope * 63; n++; if (Math.abs(a.at(7) - want) < .6) good++; ok(Math.sign(Math.round(a.perDay * 50)) === Math.sign(Math.round(slope * 40)), 'the direction is right: ' + slope + ' reads ' + a.perDay.toFixed(3)); }
ok(good === n, 'a week ahead within .6 kg in ' + good + ' of ' + n);
life(56, (d, i, k, r) => { r.weights[k] = 80 - .07 * (56 - i) + noise(i); }); const a = E.weightAhead(), r8 = E.reach(a.level - .6);
ok(Math.abs(a.at(0) - a.level) < .001 && Math.abs(a.at(1) - a.level) < .25, 'the course starts where the scale is'); ok(r8 && r8.pm >= 1 && /^\d+( \w+)? to \d+ \w+$/.test(E.sayDate(r8)), 'a near date is a span: ' + E.sayDate(r8));
life(56, (d, i, k, r) => { r.weights[k] = 80 - .07 * (56 - i) + noise(i); }); ok(E.sayDate({ k: E.addDays(T, 5), days: 5, pm: 6 }) === '6 to 16 Oct', 'a span never starts in the past ' + E.sayDate({ k: E.addDays(T, 5), days: 5, pm: 6 }));
ok(E.sayDate({ k: T, days: 0, pm: 0 }).indexOf(' to ') < 0 && E.sayDate({ k: E.addDays(T, 3), days: 3, pm: 0 }) === '8 Oct', 'the next days are one date');

/* ---- reminders that learn ---- */
s = life(30); at(12.5); const K = i => E.addDays(T, i), log = (slot, l) => { s.nud = { plan: {}, log: l.map((x, i) => [K(i - l.length), slot, x[0], x[1], x[2]]) }; };
const tally = (slot, fixed) => { const c = { a: [0, 0, 0], w: [0, 0, 0], q: 0 }; for (let i = 0; i < 300; i++) { const x = E.nudgePick(slot, K(i), fixed); c.a[x.arm]++; c.w[x.word]++; if (x.quiet) c.q++; } return c; };
log('rehab', []); let c = tally('rehab'); ok(c.a[0] === 300 && Math.min(...c.w) > 60, 'nothing learned yet: the planned time, all three wordings ' + JSON.stringify(c));
log('rehab', Array.from({ length: 24 }, (_, i) => [i % 3, i % 3, i % 3 === 2 ? 1 : 0])); c = tally('rehab'); ok(c.a[2] > 200 && c.a[0] + c.a[1] > 0, 'the time that works comes most, the others now and then ' + JSON.stringify(c));
ok(tally('rehab', true).a[0] === 300, 'a time set by hand is never moved');
log('rehab', Array.from({ length: 6 }, () => [0, 0, 0])); ok(Math.abs(tally('rehab').q - 200) < 3 && tally('rehab', true).q === 0, 'six without an answer: every third day only, unless the time was set by hand');
log('rehab', [[0, 0, 0], [0, 0, 0], [0, 0, 0], [0, 0, 0], [0, 0, 0], [0, 0, 1]]); ok(tally('rehab').q === 0, 'one answer and it is back');
log('rehab', [[0, 0, 1], [0, 1, 1]]); { let same = 0; for (let i = 0; i < 100; i++) if (E.nudgePick('rehab', K(i)).word === 1) same++; ok(same < 15, 'the wording just used waits ' + same); }
s.nud = { plan: {}, log: [] }; E.nudgeKeep([{ k: T, s: 'lunch', min: 780, arm: 0, word: 1 }, { k: T, s: 'dinner', min: 1200, arm: 0, word: 2 }, { k: K(1), s: 'lunch', min: 780, arm: 0, word: 0 }]);
s.days[T] = Object.assign(s.days[T] || {}, { at: { lunch: 840 } }); at(14.5); E.nudgeSettle(); ok(s.nud.log.length === 0 && s.nud.plan[T].lunch, 'judged only when the two hours are over');
E.nudgeKeep([{ k: K(1), s: 'lunch', min: 755, arm: 1, word: 0 }]); ok(s.nud.plan[T].lunch && !s.nud.plan[T].dinner && s.nud.plan[K(1)].lunch[0] === 755, 'planning again keeps what has rung and replaces the rest');
at(15.5); E.nudgeSettle(); ok(JSON.stringify(s.nud.log) === JSON.stringify([[T, 'lunch', 0, 1, 1]]), 'eaten an hour later: it worked ' + JSON.stringify(s.nud.log));
s.nud = { plan: { [Y]: { gym: [1050, 0, 0], weigh: [450, 0, 0], rehab: [1200, 0, 0] } }, log: [] }; s.days[Y].at = { start: 1290, weigh: 420 }; E.nudgeSettle(); ok(JSON.stringify(s.nud.log.map(x => [x[1], x[4]]).sort()) === '[["gym",0],["rehab",0]]', 'four hours later, or not at all, did not; done before it rang says nothing ' + JSON.stringify(s.nud.log));
ok(E.migrate(clone(E.S())).nud.log.length === 2, 'it is kept'); [5, { plan: 3, log: 4 }, { plan: { x: 1, [T]: { a: 'b' } }, log: [1, [T, 'lunch', 0, 0]] }].forEach(v => { const r = clone(E.S()); r.nud = v; const m = E.migrate(r).nud; ok(JSON.stringify(m) === '{"plan":{},"log":[]}', 'damaged learning is dropped ' + JSON.stringify(v)); });

/* ---- the app checks itself ---- */
s = life(40, null, { items: [], done: {} }); at(15); E.noteForecasts(); const f0 = JSON.stringify(s.fc); E.noteForecasts(); ok(s.fc.w.length === 1 && s.fc.w[0][0] === T && JSON.stringify(s.fc) === f0, 'one weight call a day is written down');
const hist = f => Array.from({ length: 30 }, (_, i) => f(E.addDays(T, i - 38)));
s.fc.w = hist(k => [k, E.trendAt(E.addDays(k, 7)) + 1, E.trendAt(E.addDays(k, 7)) + .2]); ok(!E.trusts('weight') && E.sayDate && (E.gateAhead() == null || !E.gateAhead().goal), 'a forecast worse than a plain guess is not shown');
s.fc.w = hist(k => [k, E.trendAt(E.addDays(k, 7)) + .1, E.trendAt(E.addDays(k, 7)) + .5]).concat([[T, 80, 80]]); E.rev++; ok(E.trusts('weight') && E.selfCheck('weight').n >= 14, 'a better one is');
s.fc.p = hist(k => [k, 0, 1]); const hit = E.totals(s.days[Y]).p >= E.T().protein - 1; ok(E.trusts('protein') === !hit, 'the protein call is judged by what was eaten'); ok(E.trusts('weight') && E.selfCheck('protein').n >= 14, 'each on its own');
ok(JSON.stringify(E.migrate(Object.assign(clone(E.S()), { fc: { p: [1, [T, 1, 'x']], w: 7 }, wmove: 'fast' })).fc) === '{"p":[],"w":[],"k":[],"a":[],"s":[],"r":[],"b":[]}' && E.migrate(Object.assign(clone(E.S()), { wmove: 'fast' })).wmove === 'full' && E.migrate(Object.assign(clone(E.S()), { wmove: 'light' })).wmove === 'light', 'damaged records are repaired');
{ const o = clone(E.S()); delete o.nud; delete o.fc; delete o.wmove; Object.values(o.days).forEach(d => { delete d.fd; }); const m = E.migrate(o); ok(m.nud.log.length === 0 && m.fc.p.length === 0 && m.wmove === 'full' && Object.keys(m.days).length === Object.keys(o.days).length, 'a save from before 0.16 opens'); }

console.log(pass + ' passed, ' + fail + ' failed'); process.exit(fail ? 1 : 0);
