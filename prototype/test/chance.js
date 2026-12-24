/* chance.js: Predictions. A weekday that slips and a pair that goes together are only claimed when they beat shuffling the days (a seeded permutation
   test); a weigh-in saved without changing the number offered is marked as a copy and left out of the fits; every forecast on a screen is checked
   against its plainest guess and hidden once it does worse. Made-up logs only, no browser.   Run: node prototype/test/chance.js */
'use strict';
const path = require('path'), fs = require('fs'), J = f => path.join(__dirname, '..', 'js', f);
const store = {}, RD = Date; let clock = 0;
global.Date = class extends RD { constructor(...a) { if (a.length) super(...a); else super(clock); } static now() { return clock; } };
global.window = global; global.requestAnimationFrame = () => 0; global.localStorage = { getItem: k => (k in store ? store[k] : null), setItem: (k, v) => { store[k] = String(v); }, removeItem: k => { delete store[k]; } };
global.document = { addEventListener() {}, getElementById: () => null, querySelectorAll: () => [], hidden: false, createElement: () => ({ getContext: () => ({}) }), body: { classList: { add() {}, remove() {}, toggle() {} } } };
const at = s => { clock = new RD(s).getTime(); if (global.HS && HS.E) HS.E.rev = (HS.E.rev || 0) + 1; };
at('2026-12-07T12:30:00');   /* a Monday */
['nutri-data', 'data', 'content', 'lifts', 'joint', 'figures', 'engine', 'engine-plus', 'nutri', 'engine-v8', 'engine-insight', 'engine-whoop', 'engine-predict', 'engine-mood', 'engine-verdict', 'mobility', 'engine-coach', 'engine-next', 'story', 'engine-loop', 'chimes', 'lines', 'notify'].forEach(n => require(J(n + '.js')));
const HS = global.HS, E = HS.E; HS.TEST = true;
let pass = 0, fail = 0; const ok = (c, m) => { if (c) pass++; else { fail++; console.log('FAIL ' + m); } }, note = m => console.log('  ' + m);
let seed = 1; const rnd = () => { seed = (seed * 1664525 + 1013904223) % 4294967296; return seed / 4294967296; }, nz = a => (rnd() - .5) * 2 * a;
const T = '2026-12-07', pc = x => Math.round(x * 100) + '%';
/* n finished days of an ordinary owner; f(day, weekday 0 = Monday, i days ago, key) plants a pattern */
function log(n, f) {
  E.reset(); const S = E.S(); S.welcomed = true; S.start = E.keyOffset(-n); S.startW = 84; S.weights = {}; S.cfg.camp = false; let rot = 0;
  for (let i = n; i >= 1; i--) {
    const k = E.keyOffset(-i), dow = E.dowOf(k), sess = ['Push', 'Pull', 'Legs', 'Rest'][rot++ % 4], tr = sess !== 'Rest';
    const d = { items: [{ name: 'Boiled egg', meal: 'breakfast', g: 150 + nz(30) }, { name: 'Plain rice', meal: 'lunch', g: 300 + nz(60) }, { name: 'Boiled chicken', meal: 'lunch', g: 170 + nz(25) }, { name: 'Chapati', meal: 'dinner', g: 200 + nz(40) }, { name: 'Boiled chicken', meal: 'dinner', g: 170 + nz(25) }, { name: 'Dal tadka', meal: 'dinner', g: 200 + nz(30) }],
      done: { breakfast: true, lunch: true, dinner: true }, skip: {}, water: 3000 + Math.round(nz(300)), waterHit: true, weighed: true, spark: true, pAward: true, sleep: Math.round((7.5 + nz(.6)) * 4) / 4, hSteps: Math.round(9000 + nz(1500)), hAct: Math.round(420 + nz(80)),
      workout: tr ? 'done' : null, sess: sess, plan: sess, reh: { items: {}, knee: 1, back: 1, sharp: false, done: true, checked: true }, at: { weigh: 420, breakfast: 490, lunch: 800, dinner: 1230, gym: 610, start: 540, rehab: 640 } };
    d.steps = String(d.hSteps); if (f) f(d, dow, i, k); S.days[k] = d; S.weights[k] = +(84 - (n - i) * .06 + nz(.35)).toFixed(1);
  }
  E.save(); return S;
}
/* every habit an independent coin: nothing in these logs depends on the weekday or on another habit */
const coins = (plant) => (d, dow) => {
  const bf = rnd() < .65; if (!bf) { d.items = d.items.filter(x => x.meal !== 'breakfast'); d.done.breakfast = false; }
  d.waterHit = rnd() < .6; d.water = d.waterHit ? 3000 : 1800;
  d.pAward = plant === 'pair' ? rnd() < (bf ? .8 : .3) : rnd() < .55;
  d.spark = rnd() < (plant === 'sat' && dow === 5 ? .2 : plant === 'sat3' && dow === 5 ? .3 : .7);
  d.hSteps = rnd() < .4 ? 13000 : 8000; d.steps = String(d.hSteps);
  if (d.workout === 'done' && rnd() < .3) d.workout = null;
  d.sleep = rnd() < .5 ? 7.5 : 6;
};
const WEEKDAY_CARDS = /^(weekday|slip|pday|stepday|trainday|scaleday)$/;
function claims(plant, runs, base) {
  const c = { slip: 0, slipSat: 0, works: 0, pair: 0, cards: 0, ms: 0 };
  for (let r = 0; r < runs; r++) {
    seed = base + r * 131; log(84, coins(plant)); at(T + 'T12:30:00');
    const t0 = Date.now === undefined ? 0 : process.hrtime.bigint(), w = E.weekdayOdds(), wk = E.works(); c.ms += Number(process.hrtime.bigint() - t0) / 1e6;
    if (w && w.weak) { c.slip++; if (w.weak.i === 5) c.slipSat++; }
    if (wk.length) c.works++; if (wk.some(x => x.id === 'bf-protein')) c.pair++;
    if (E.insights().some(x => WEEKDAY_CARDS.test(x.id))) c.cards++;
  }
  return c;
}

/* ---------- 1. noise is not a pattern ---------- */
const R = 60, noise = claims(null, R, 5000);
note('pure noise, ' + R + ' logs of 84 days: weekday that slips ' + pc(noise.slip / R) + ', What works ' + pc(noise.works / R) + ', any weekday insight card ' + pc(noise.cards / R) + ' (' + (noise.ms / R).toFixed(1) + ' ms a log for both)');
ok(noise.slip / R <= .1, 'on coin-flip logs the slipping weekday is claimed in at most 10% (' + pc(noise.slip / R) + ')');
ok(noise.works / R <= .1, 'on coin-flip logs What works claims a pair in at most 10% (' + pc(noise.works / R) + ')');
ok(noise.cards / R <= .15, 'and the weekday insight cards stay quiet too (' + pc(noise.cards / R) + ')');
ok(noise.ms / R < 400, 'the shuffles are cheap (' + (noise.ms / R).toFixed(1) + ' ms a log)');
{ const sh = E.SHUFFLES; E.SHUFFLES = 0; let n = 0; for (let r = 0; r < R; r++) { seed = 5000 + r * 131; log(84, coins(null)); at(T + 'T12:30:00'); const w = E.weekdayOdds(); if (w && w.weak) n++; } E.SHUFFLES = sh; note('the same logs without the shuffles: the weekday that slips was named in ' + pc(n / R)); ok(n > noise.slip, 'the shuffles are what keeps it quiet'); }

/* ---------- 2. what is planted is still found ---------- */
const sat = claims('sat', R, 7000), sat3 = claims('sat3', R, 7000), pair = claims('pair', R, 9000);
note('a planted bad Saturday is found in ' + pc(sat.slipSat / R) + ' of logs when lit 20% against 70%, in ' + pc(sat3.slipSat / R) + ' when lit 30% (twelve Saturdays each); a planted pair (protein 80% with breakfast, 30% without) in ' + pc(pair.pair / R));
ok(sat.slipSat / R >= .7, 'a planted bad Saturday is found most of the time (' + pc(sat.slipSat / R) + ')');
ok((sat.slip - sat.slipSat) / R <= .1 && (sat3.slip - sat3.slipSat) / R <= .1, 'and another day is rarely named in its place (' + (sat.slip - sat.slipSat) + ', ' + (sat3.slip - sat3.slipSat) + ' of ' + R + ')');
ok(pair.pair / R >= .7, 'a planted pair is found most of the time (' + pc(pair.pair / R) + ')');
seed = 7000; log(84, coins('sat')); at(T + 'T12:30:00'); const a1 = JSON.stringify(E.weekdayOdds()), a2 = JSON.stringify(E.works()); E.rev++; ok(JSON.stringify(E.weekdayOdds()) === a1 && JSON.stringify(E.works()) === a2, 'the same log always gives the same answer (a fixed seed)');
{ const w = E.weekdayOdds(); ok(w && w.weak && E.slipDay(5) && E.slipDay(5).i === 5 && !E.slipDay(1), 'E.slipDay follows the test (the evening before Saturday is Friday)'); }
seed = 5000; log(84, coins(null)); at(T + 'T12:30:00'); ok(!E.slipDay(5) || E.weekdayOdds().weak, 'on noise slipDay names nothing the odds do not');
{ const t = E.trendOf('steps'); ok(!t.best || t.best.v - t.worst.v > 0, 'Trends names a strongest and a lowest weekday only past the shuffles'); }
{ let n = 0; for (let r = 0; r < 20; r++) { seed = 300 + r * 7; log(84, coins(null)); at(T + 'T12:30:00'); if (E.trendOf('steps').best) n++; } note('Trends: strongest and lowest weekday of steps named on ' + n + ' of 20 noise logs'); ok(n <= 3, 'the strongest and lowest weekday of steps stays quiet on noise (' + n + ' of 20)'); }
/* the reminder for the weekday that slips rides on the same test */
{ HS.notify && (HS.notify.smart = () => true); E.S().cfg.wake = 420; const weak = (HS.notify && HS.notify.ahead ? HS.notify.ahead() : []).filter(x => x.slot === 'weak'); ok(!weak.length, 'no reminder for a slipping weekday on noise'); }

/* ---------- 3. a weigh-in saved untouched is a copy ---------- */
log(60); at(T + 'T07:30:00'); let S = E.S(); const Y = E.addDays(T, -1);
const before = { wa: E.weightAhead(), lv: E.trendFit(T), tdee: E.tdee() };
E.logWeight(S.weights[Y], true);
ok(S.wcopy[T] === 1 && E.isCopied(T) && S.weights[T] === S.weights[Y], 'the number offered, saved untouched, is kept and marked as a copy');
ok(E.trendFit(T) === before.lv, 'the fit leaves it out');
{ const w = E.realWeights(); ok(!(T in w) && Object.keys(w).length === Object.keys(S.weights).length - 1, 'realWeights has every weigh-in but the copy'); }
{ const a = E.weightAhead(); ok(a && before.wa && Math.abs(a.level - before.wa.level) < 1e-9 && Math.abs(a.perDay - before.wa.perDay) < 1e-9, 'weight ahead and the filter are as if the copy were not there'); }
{ const m = E.tdee(); ok(m.weighIns === before.tdee.weighIns && m.est === before.tdee.est, 'the real burn reads the measured weigh-ins only'); }
/* copies pile up: five untouched days in a row do not hold the fit where the first one was */
log(60); at(T + 'T07:30:00'); S = E.S(); const lastReal = E.addDays(T, -6); for (let i = 5; i >= 1; i--) { S.weights[E.addDays(T, -i)] = S.weights[lastReal]; S.wcopy[E.addDays(T, -i)] = 1; } E.save();
{ const w = Object.assign({}, S.weights), c = Object.assign({}, S.wcopy); const lvC = E.weightAhead().level; for (const k in c) delete S.weights[k]; S.wcopy = {}; E.save(); const lvR = E.weightAhead().level; S.weights = w; S.wcopy = c; E.save();
  ok(Math.abs(lvC - lvR) < 1e-9, 'five copied days leave weight ahead exactly where the real weigh-ins put it (' + lvC.toFixed(2) + ')'); }
ok(E.trend() !== E.trendFit(T), 'the chart\u2019s trend still has them (gates and the chart are unchanged)');
{ delete S.weights[T]; delete S.wcopy[T]; E.logWeight(S.weights[E.addDays(T, -1)], true); ok(S.wcopy[T] === 1 && S.days[T].weighed && S.weights[T] != null, 'a copy still counts as the weigh-in of the day'); }
/* a real change clears the mark; saving the same number again keeps it */
E.logWeight(S.weights[T], false); ok(S.wcopy[T] === 1, 'saving the same number again keeps the mark');
E.logWeight(S.weights[T] - .3, false); ok(!S.wcopy[T], 'a real change of that day\u2019s number clears the mark');
E.logWeight(S.weights[T], true); ok(!S.wcopy[T], 'and a day already measured is never turned into a copy');
/* the prophecy is not judged on a copy */
log(60); at(E.addDays(T, -1) + 'T21:00:00'); S = E.S(); const p = E.prophesy(); at(T + 'T07:30:00');
ok(p && p.k === T, 'a prophecy was written for this morning');
E.logWeight(S.weights[E.addDays(T, -1)], true); ok(E.reveal() === null && !S.proph.last.judged && S.proph.n === 0, 'a copied weigh-in does not judge the prophecy');
E.logWeight(S.weights[T] - .2, false); const rv = E.reveal(); ok(rv && S.proph.last.judged && S.proph.n === 1, 'the real number, entered later, does');
/* saved data */
{ const o = JSON.parse(JSON.stringify(E.S())); o.wcopy = { [T]: 1, '2026-01-01': 1, 'x': 1, [E.addDays(T, -2)]: 0 }; const m = E.migrate(o); ok(JSON.stringify(m.wcopy) === JSON.stringify({ [T]: 1 }), 'migrate keeps a mark only for a weight that exists ' + JSON.stringify(m.wcopy)); }
{ const o = JSON.parse(JSON.stringify(E.S())); delete o.wcopy; ok(JSON.stringify(E.migrate(o).wcopy) === '{}', 'a save from before has no copies'); o.wcopy = [1, 2]; ok(JSON.stringify(E.migrate(o).wcopy) === '{}', 'a damaged one is repaired'); }
ok(E.blank().wcopy && typeof E.blank().wcopy === 'object', 'a new game starts with none');
{ const src = fs.readFileSync(J('ui-sheets.js'), 'utf8'); ok(/E\.logWeight\(x,!sh\.wMoved&&Math\.round\(x\*10\)\/10===sh\.offer\)/.test(src) && /wMoved=true/.test(src), 'the weigh-in sheet passes the copy only when the number was not moved'); }

/* ---------- 4. every forecast checks itself ---------- */
function judged() {
  const s = log(60); at(T + 'T12:30:00'); E.day().sleep = 7.5; E.save(); return s;   /* last night is known, so today has a recovery */
}
const past = n => Array.from({ length: n }, (_, i) => E.addDays(T, -(i + 2))).reverse();
const kc = k => E.totals(E.S().days[k]).k, st = k => E.METRICS.strain.f(k);
S = judged();
at(T + 'T15:00'); E.noteForecasts(); const once = JSON.stringify(S.fc); E.noteForecasts();
ok(S.fc.k.length === 1 && S.fc.a.length === 1 && S.fc.s.length === 1 && S.fc.b.length === 1 && S.fc.w.length === 1 && JSON.stringify(S.fc) === once, 'one call a day for food, water, strain, the strain range and the weight ' + JSON.stringify(Object.keys(S.fc).map(x => x + S.fc[x].length)));
at(T + 'T21:00'); E.noteForecasts(); ok(S.fc.r.length === 1 && S.fc.r[0][0] === E.addDays(T, 1) && S.fc.r[0].length === 6, 'tomorrow\u2019s recovery is written down in the evening, six to nine hours');
at(T + 'T12:30:00');
const CASE = {
  kcal: [k => [k, kc(k) + 500, kc(k) + 40], k => [k, kc(k) + 30, kc(k) + 400], () => E.endOfDay().sure.kcal],
  water: [k => [k, E.S().days[k].water + 900, E.S().days[k].water + 50], k => [k, E.S().days[k].water + 50, E.S().days[k].water + 600], () => E.endOfDay().sure.water],
  strain: [k => [k, st(k) + 6, st(k) + .4], k => [k, st(k) + .2, st(k) + 4], () => E.endOfDay().sure.strain],
  rec: [k => { const y = E.recoveryOf(k).v; return [k, y + 30, y + 30, y + 30, y + 30, y + 1]; }, k => { const y = E.recoveryOf(k).v; return [k, y, y, y, y, y + 20]; }, () => E.tomorrow().plan.v != null && E.tomorrow().what.length === 4],
  band: [k => [k, Math.round(st(k)) + 5, Math.round(st(k)) + 8, Math.round(st(k)) - 1, Math.round(st(k)) + 1], k => [k, Math.round(st(k)) - 1, Math.round(st(k)) + 1, Math.round(st(k)) + 5, Math.round(st(k)) + 8], () => JSON.stringify(E.strainBand('green', false)) !== JSON.stringify(E.strainBandFixed('green', false))],
  weight: [k => [k, E.trendFit(E.addDays(k, 7)) + 1, E.trendFit(E.addDays(k, 7)) + .1], k => [k, E.trendFit(E.addDays(k, 7)) + .1, E.trendFit(E.addDays(k, 7)) + .6], () => { const g = E.gateAhead(); return !!(g && (g.next || g.goal)); }],
  protein: [k => [k, E.totals(E.S().days[k]).p >= E.T().protein - 1 ? 0 : 1, E.totals(E.S().days[k]).p >= E.T().protein - 1 ? 1 : 0], k => [k, E.totals(E.S().days[k]).p >= E.T().protein - 1 ? 1 : 0, E.totals(E.S().days[k]).p >= E.T().protein - 1 ? 0 : 1], () => E.endOfDay().sure.protein]
};
const LIST = { protein: 'p', weight: 'w', kcal: 'k', water: 'a', strain: 's', rec: 'r', band: 'b' };
ok(Object.keys(LIST).every(id => E.FORECASTS.indexOf(id) >= 0) && E.FORECASTS.length === 7, 'the self-check covers every forecast: ' + E.FORECASTS.join(', '));
for (const id of Object.keys(CASE)) {
  const [bad, good, shown] = CASE[id];
  S = judged(); ok(shown() && E.trusts(id), id + ': shown before anything is judged');
  const days = id === 'weight' ? past(40).filter(k => E.addDays(k, 7) < T) : past(20);
  S.fc[LIST[id]] = days.slice(-13).map(bad); E.rev++; ok(E.trusts(id) && shown(), id + ': 13 judged calls are not enough to hide it (' + E.selfCheck(id).n + ')');
  S.fc[LIST[id]] = days.map(bad); E.rev++; const c = E.selfCheck(id);
  ok(c.n >= 14 && c.own > c.plain && !E.trusts(id) && !shown(), id + ': worse than the plain guess after ' + c.n + ' judged calls, it is hidden ' + JSON.stringify(c));
  S.fc[LIST[id]] = days.map(good); E.rev++; const g = E.selfCheck(id);
  ok(g.n >= 14 && g.own <= g.plain && E.trusts(id) && shown(), id + ': a better one stays ' + JSON.stringify(g));
}
/* what a hidden forecast leaves on the screens: the plain number, never a broken one */
S = judged(); S.fc.r = past(20).map(CASE.rec[0]); E.rev++; at(T + 'T22:00');
{ const a = E.aheadLine(); ok(a.id === 'bed' && !/%|null|undefined/.test(a.t), 'the bedtime line drops the recovery number: ' + a.t); }
{ const w = HS.widget && HS.widget.ahead ? HS.widget.ahead() : null; ok(!w || !w.next.some(x => /null|undefined/.test(String(x.v))), 'the widget shows no empty number'); }
ok(!(E._coach.NOW.night() || null), 'the evening card about tomorrow\u2019s recovery steps aside');
at(T + 'T12:30:00');
S = judged(); S.fc.b = past(20).map(CASE.band[0]); E.rev++; ok(JSON.stringify(E.whoop().band) === JSON.stringify(E.strainBandFixed(E.whoop().recovery.zone, false)) || E.whoop().recovery.v == null, 'the strain range falls back to the fixed one');
S = judged(); S.fc.k = past(20).map(CASE.kcal[0]); E.rev++; at(T + 'T18:00'); ok(E.aheadLine().id !== 'eat', 'no "under your range" line from a food forecast that is not trusted');
{ const src = fs.readFileSync(J('ui-ahead.js'), 'utf8'); ok(/ok\.kcal===false\?Math\.round\(t\.k\)/.test(src) && /ok\.water===false/.test(src) && /ok\.strain===false/.test(src), 'the Ahead sheet falls back to what is logged'); }
{ const src = fs.readFileSync(J('ui-path.js'), 'utf8'); ok((src.match(/E\.trusts\('weight'\)/g) || []).length >= 2, 'the Journey chart draws no course ahead that is not trusted'); }
/* saved data */
{ const o = JSON.parse(JSON.stringify(E.S())); o.fc = { p: [], w: [], k: [[T, 1, 2], [T, 'x', 2], 5], a: 3, s: [[T, 1, 2, 3]], r: [[T, 1, 2, 3, 4, 5], [T, 1, 2, 3]], b: [[T, 1, 2, 3, 4]] }; const m = E.migrate(o).fc;
  ok(m.k.length === 1 && m.a.length === 0 && m.s.length === 0 && m.r.length === 1 && m.b.length === 1, 'damaged forecast records are repaired, good ones kept ' + JSON.stringify(m)); }
{ const o = JSON.parse(JSON.stringify(E.S())); o.fc = { p: [[T, 1, 0]], w: [] }; const m = E.migrate(o).fc; ok(m.p.length === 1 && Array.isArray(m.k) && Array.isArray(m.r) && Array.isArray(m.b), 'a save from 0.16 to 0.18 gets the new lists'); }
/* no accuracy words were added to any screen */
{ const bad = /accura|confiden|estimate|\babout\b|statistic|chance|random|shuffl/i, src = ['ui-ahead.js', 'ui-sheets.js', 'ui-path.js', 'widget.js'].map(f => fs.readFileSync(J(f), 'utf8')).join('\n'), mine = (src.match(/'[^'\n]*'/g) || []).filter(x => /self-check|copy|trusted/.test(x)); ok(!mine.some(x => bad.test(x)), 'nothing new on a screen speaks of accuracy'); }

console.log(pass + ' passed, ' + fail + ' failed');
process.exit(fail ? 1 : 0);
