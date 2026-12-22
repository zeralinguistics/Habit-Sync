/* move.js: which day a step belongs to (engine-move.js). No browser.   node prototype/test/move.js */
'use strict';
const path = require('path'), J = f => path.join(__dirname, '..', 'js', f);
let NOW = new Date('2026-10-05T12:30:00').getTime(); const RD = Date;
global.Date = class extends RD { constructor(...a) { if (a.length) super(...a); else super(NOW); } static now() { return NOW; } };
const at = s => { NOW = new RD(s).getTime(); };
const store = {}; global.window = global; global.localStorage = { getItem: k => k in store ? store[k] : null, setItem: (k, v) => { store[k] = String(v); }, removeItem: k => { delete store[k]; } };
global.document = { addEventListener() {}, hidden: false };
['nutri-data.js', 'data.js', 'content.js', 'lifts.js', 'joint.js', 'engine.js', 'engine-plus.js', 'nutri.js', 'engine-v8.js', 'engine-insight.js', 'engine-whoop.js', 'engine-move.js', 'engine-predict.js', 'health.js'].forEach(f => require(J(f)));
const E = HS.E; let pass = 0, fail = 0; const ok = (c, m) => { c ? pass++ : fail++; console.log((c ? 'PASS ' : 'FAIL ') + m); };
const fresh = () => { E._set(E.blank()); const S = E.S(); S.welcomed = true; S.start = '2026-09-20'; return S; };
const log = k => (E.S().days[k] = E.S().days[k] || { items: [], done: {} });
const Y = '2026-10-04', T = '2026-10-05';

{ /* a walk at 1 am, seen as the night goes on */
  const S = fresh(); log(Y); at('2026-10-05T00:40:00'); ok(E.dkey() === Y, 'at 00:40 the app still shows the day before');
  E.movePut(Y, 's', 11000); E.movePut(T, 's', 900, 40); E.moveApply(Y); ok(log(Y).hSteps === 11900, 'steps after midnight count for the day before at once (' + log(Y).hSteps + ')');
  at('2026-10-05T01:50:00'); E.movePut(T, 's', 2100, 110); E.moveApply(Y); ok(log(Y).hSteps === 13100, 'and go on doing so until 2 am');
  at('2026-10-05T10:00:00'); log(T); E.movePut(T, 's', 5100, 600); E.moveApply(T); E.moveApply(Y);
  ok(log(T).hSteps === 3000 && log(Y).hSteps === 13100, 'in the morning the new day starts without them, and nothing is counted twice (' + log(Y).hSteps + ' + ' + log(T).hSteps + ' = 16100)');
  E.movePut(T, 'a', 200, 600); E.moveApply(T); ok(log(T).hAct > 90 && log(T).hAct < 130, 'the strain gives up the energy of those steps too (' + log(T).hAct + ' of 200 kcal)');
  const st = E.strainOf(T).v; log(T).hAct = 200; ok(st < E.strainOf(T).v, 'so today\'s strain is lower than before');
}
{ /* asleep at 2:40: the log knows it */
  const S = fresh(); log(Y); log(T); at('2026-10-05T11:00:00'); E.movePut(Y, 's', 9000); [[120, 1500], [150, 2300], [160, 2600]].forEach(x => E.movePut(T, 's', x[1], x[0])); E.movePut(T, 's', 6000, 660);
  E.moveApply(T); ok(log(T).hSteps === 4500 && E.cutOf(T) === 120, 'without a sleep log the night is cut at 2 am');
  log(T).bed = 160; E.moveApply(T); E.moveApply(Y); ok(E.cutOf(T) === 160 && log(T).hSteps === 3400 && log(Y).hSteps === 11600, 'asleep at 2:40: everything until then belongs to the day before (' + log(Y).hSteps + ', ' + log(T).hSteps + ')');
  log(T).bed = 1400; ok(E.cutOf(T) === 120, 'asleep before midnight changes nothing'); log(T).bed = 420; ok(E.cutOf(T) === 120, 'and a nap in the morning is not the night');
  S.cfg.dayStart = 0; log(T).bed = null; ok(E.cutOf(T) === 0, 'a day that ends at midnight is cut at midnight');
}
{ /* minute records and whole-day blocks */
  const S = fresh(); log(Y); log(T); at('2026-10-05T11:00:00'); const m = min => new RD('2026-10-05T00:00:00').getTime() + min * 6e4; E.movePut(T, 's', 8000, 660);
  E.moveFine(T, 's', [{ a: m(0), b: m(1439), n: 8000, src: 'samsung' }]); ok(E.moveNight(T, 's') === 0, 'one block for the whole day is never cut by guesswork');
  E.moveFine(T, 's', [{ a: m(10), b: m(20), n: 700, src: 'phone' }, { a: m(70), b: m(80), n: 600, src: 'phone' }, { a: m(10), b: m(80), n: 900, src: 'watch' }, { a: m(200), b: m(205), n: 50, src: 'phone' }]);
  ok(E.moveNight(T, 's') === 1300, 'short records are cut at the right minute and two sources are never added together (' + E.moveNight(T, 's') + ')');
}
{ /* late numbers, manual entries, the phone */
  const S = fresh(); const d = log(Y); d.hSteps = 8000; d.steps = '8000'; at('2026-10-05T11:00:00'); E.movePut(Y, 's', 100); E.moveApply(Y); ok(d.hSteps === 8000, 'a smaller late number never lowers a day');
  E.movePut(Y, 's', 9100); E.moveApply(Y); ok(d.hSteps === 9100 && d.steps === '9100', 'a larger one raises it');
  d.steps = '12000'; E.movePut(Y, 's', 9300); E.moveApply(Y); ok(d.steps === '12000' && d.hSteps === 9300, 'steps typed by hand stay');
  E.moveFromPhone({ [Y]: { s: 9900, t: { 60: 300 } }, bad: { s: 5 }, [T]: 'x' }); E.moveApply(Y); ok(d.hSteps === 9600 && !S.mv.bad, 'the phone\'s own count joins in, small hours taken off (' + d.hSteps + ')');
  for (let i = 0; i < 30; i++) E.movePut(E.addDays('2026-08-01', i), 's', 100); ok(Object.keys(S.mv).length <= 10, 'only the last ten dates are kept');
  const back = E.migrate(JSON.parse(JSON.stringify(Object.assign({}, S, { mv: { [Y]: { s: 'x', t: [1], u: { 60: 5, 999: 5, q: 1 } }, z: 1, [T]: { s: 50, a: 1e99, t: { 60: 20 } } } }))));
  ok(JSON.stringify(back.mv) === JSON.stringify({ [Y]: { s: 0, a: 0, t: {}, u: { 60: 5 } }, [T]: { s: 50, a: 300000, t: { 60: 20 }, u: {} } }), 'damaged step records are repaired'); ok(JSON.stringify(E.migrate({ v: 5, cfg: {}, mv: 7 }).mv) === '{}', 'or dropped');
  E.save(); ok(JSON.parse(store[E.KEY]).mv[Y].s === 9900, 'they are saved with the log');
}
{ /* what the steps widget shows beside the steps */
  const S = fresh(), d = log(T); at('2026-10-05T18:00:00'); d.hSteps = 10200; d.hAct = 500; let a = E.activity(); ok(a.min === 100 && a.kcal === 500 && a.minGoal === 60 && a.per > .04 && a.per < .06, 'a hundred minutes for 10,200 steps, the kcal the strain is made of ' + JSON.stringify(a));
  d.workout = 'done'; d.acts = [{ type: 'swim', min: 30, kcal: 200 }, { type: 'badminton', min: 60, kcal: 300 }]; a = E.activity(); ok(a.min === 175, 'a session and a swim count on top, a game that makes steps does not count twice (' + a.min + ')');
  const g = v => { d.hSleep = v; const p = log(Y); p.hSleep = v; return E.activity().kcalGoal; }, hi = g(8.5), lo = g(4); ok(lo < hi && lo >= 100 && hi <= 1300, 'after a bad night it asks for less energy (' + lo + ' against ' + hi + ' kcal)');
  delete S.days[T]; a = E.activity(); ok(a.min === 0 && a.steps === 0 && a.kcalGoal > 0 && isFinite(a.per), 'an empty day shows noughts');
}
(async () => { /* the whole sync, at 1 am and the morning after */
  const S = fresh(); log(Y); S.health.on = true; const day = { [Y]: 10000, [T]: 0 }; let kcal = { [Y]: 500, [T]: 0 };
  HS.native = { native: () => true, plugin: n => n === 'HabitWidget' ? { steps: async () => ({ days: '{}' }) } : {
    queryAggregated: async o => { if (o.bucket !== 'day' || new RD(o.endDate) - new RD(o.startDate) > 9e7) return { samples: [] }; const k = E.dateKey(o.startDate); return { samples: [{ value: (o.dataType === 'steps' ? day : o.dataType === 'calories' ? kcal : {})[k] || 0 }] }; },
    readSamples: async o => o.dataType === 'sleep' && NOW > new RD('2026-10-05T08:00:00') ? { samples: [{ startDate: '2026-10-05T02:15:00', endDate: '2026-10-05T08:00:00', value: 345 }] } : { samples: [] }, queryWorkouts: async () => ({ workouts: [] }) } };
  at('2026-10-05T01:00:00'); day[T] = 1200; kcal[T] = 50; await HS.health.sync(); ok(log(Y).hSteps === 11200 && log(Y).hAct === 550 && !E.S().days[T], 'a sync at 1 am adds the walk to the day before (' + log(Y).hSteps + ' steps, ' + log(Y).hAct + ' kcal)');
  at('2026-10-05T02:12:00'); day[T] = 1800; kcal[T] = 75; await HS.health.live(); at('2026-10-05T12:00:00'); day[T] = 4000; kcal[T] = 160; await HS.health.sync();
  const d = E.day(); ok(E.dkey() === T && d.bed === 135 && d.hSteps + log(Y).hSteps === 14000, 'the next noon both days add up to what was walked (' + log(Y).hSteps + ' + ' + d.hSteps + ')'); ok(d.hAct + log(Y).hAct >= 655 && d.hAct + log(Y).hAct <= 665 && d.hAct < 115, 'and so does the energy (' + log(Y).hAct + ' + ' + d.hAct + ' kcal)');
  const s0 = d.hSteps; day[T] = 4300; const ch = await HS.health.live(); ok(ch && d.hSteps === s0 + 300, 'while the app is open new steps arrive by themselves');
  console.log(pass + ' passed, ' + fail + ' failed'); process.exit(fail ? 1 : 0);
})();
