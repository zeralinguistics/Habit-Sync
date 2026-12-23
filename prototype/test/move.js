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
  at('2026-10-05T01:50:00'); E.movePut(T, 's', 2100, 110); E.moveApply(Y); ok(log(Y).hSteps === 13100, 'and go on doing so');
  at('2026-10-05T04:50:00'); ok(E.dkey() === Y && E.nowMin() === 1730, 'at 4:50 it is still the day before, for food and water too'); E.movePut(T, 's', 2600, 290); E.moveApply(Y); ok(log(Y).hSteps === 13600, 'and a walk until 5 am counts for it');
  at('2026-10-05T05:00:00'); ok(E.dkey() === T, 'at 5 am the new day begins');
  at('2026-10-05T10:00:00'); log(T); E.movePut(T, 's', 5100, 600); E.moveApply(T); E.moveApply(Y);
  ok(log(T).hSteps === 2500 && log(Y).hSteps === 13600, 'in the morning the new day starts without them, and nothing is counted twice (' + log(Y).hSteps + ' + ' + log(T).hSteps + ' = 16100)');
  E.movePut(T, 'a', 200, 600); E.moveApply(T); ok(log(T).hAct > 70 && log(T).hAct < 115, 'the strain gives up the energy of those steps too (' + log(T).hAct + ' of 200 kcal)');
  const st = E.strainOf(T).v; log(T).hAct = 200; ok(st < E.strainOf(T).v, 'so today\'s strain is lower than before');
}
{ /* asleep at 5:20: the log knows it */
  const S = fresh(); log(Y); log(T); at('2026-10-05T11:00:00'); E.movePut(Y, 's', 9000); [[300, 1500], [310, 2300], [320, 2600]].forEach(x => E.movePut(T, 's', x[1], x[0])); E.movePut(T, 's', 6000, 660);
  E.moveApply(T); ok(log(T).hSteps === 4500 && E.cutOf(T) === 300, 'without a sleep log the night is cut at 5 am');
  log(T).bed = 320; E.moveApply(T); E.moveApply(Y); ok(E.cutOf(T) === 320 && log(T).hSteps === 3400 && log(Y).hSteps === 11600, 'asleep at 5:20: everything until then belongs to the day before (' + log(Y).hSteps + ', ' + log(T).hSteps + ')');
  log(T).bed = 1400; ok(E.cutOf(T) === 300, 'asleep before midnight changes nothing'); log(T).bed = 420; ok(E.cutOf(T) === 300, 'and a nap in the morning is not the night');
  S.cfg.dayStart = 0; E.setShift(0); log(T).bed = null; ok(E.cutOf(T) === 0, 'a day that ends at midnight is cut at midnight');
}
{ /* an early night: the new day begins on waking */
  const S = fresh(); log(Y); log(T); at('2026-10-05T10:00:00'); E.movePut(Y, 's', 9000); [[60, 200], [250, 300], [290, 3300]].forEach(x => E.movePut(T, 's', x[1], x[0])); E.movePut(T, 's', 6300, 600);
  E.moveApply(T); E.moveApply(Y); ok(log(Y).hSteps === 12300 && log(T).hSteps === 3000, 'before the sleep log arrives the walk at 4:40 counts for the day before (' + log(Y).hSteps + ', ' + log(T).hSteps + ')');
  Object.assign(log(T), { bed: 1290, wake: 255, hSleep: 6.7 }); E.moveApply(T); E.moveApply(Y); ok(E.cutOf(T) === 255 && log(Y).hSteps === 9300 && log(T).hSteps === 6000, 'asleep at 9:30 pm, up at 4:15: it moves to the new day (' + log(Y).hSteps + ', ' + log(T).hSteps + ')');
  log(T).wake = 170; ok(E.cutOf(T) === 300, 'awake before 3 am is still the night'); Object.assign(log(T), { wake: 255, hSleep: 1.5 }); ok(E.cutOf(T) === 300, 'and so is getting up after an hour and a half');
  ok(E.dayOf('2026-10-05T04:20:00') === Y && E.dayOf('2026-10-05T05:00:00') === T, 'any moment finds its day'); log(T).hSleep = 6; ok(E.dayOf('2026-10-05T04:20:00') === T && E.dayOf('2026-10-05T04:10:00') === Y, 'also after an early night');
  Object.assign(log(T), { bed: null, wake: null, hSleep: null }); at('2026-10-05T04:00:00'); ok(E.dkey() === Y && E.smallHours(), 'at 4 am without a sleep log it is yesterday'); E.startDay(); ok(E.dkey() === T && E.nowMin() === 240 && E.cutOf(T) === 240 && !E.smallHours(), 'until the owner starts the day'); at('2026-10-06T04:00:00'); ok(E.dkey() === T, 'which holds for that morning only');
  const m = E.migrate({ v: 5, cfg: { dayStart: 3 } }); ok(m.cfg.dayStart === 5, 'an older save moves from 3 to 5 am once'); m.cfg.dayStart = 3; ok(E.migrate(JSON.parse(JSON.stringify(m))).cfg.dayStart === 3 && E.migrate({ v: 5, cfg: { dayStart: 0 } }).cfg.dayStart === 0, 'an hour the owner chose stays');
  ok([7, 'x', { k: T, m: 900 }, { k: 1, m: 200 }, []].every(w => E.migrate({ v: 5, cfg: {}, woke: w }).woke === null) && E.migrate({ v: 5, cfg: {}, woke: { k: T, m: 240 } }).woke.m === 240, 'a damaged start of the day is dropped');
}
{ /* minute records and whole-day blocks */
  const S = fresh(); log(Y); log(T); at('2026-10-05T11:00:00'); const m = min => new RD('2026-10-05T00:00:00').getTime() + min * 6e4; E.movePut(T, 's', 8000, 660);
  E.moveFine(T, 's', [{ a: m(0), b: m(1439), n: 8000, src: 'samsung' }]); ok(E.moveNight(T, 's') === 0, 'one block for the whole day is never cut by guesswork');
  E.moveFine(T, 's', [{ a: m(10), b: m(20), n: 700, src: 'phone' }, { a: m(70), b: m(80), n: 600, src: 'phone' }, { a: m(10), b: m(80), n: 900, src: 'watch' }, { a: m(200), b: m(205), n: 50, src: 'phone' }, { a: m(310), b: m(315), n: 70, src: 'phone' }]);
  ok(E.moveNight(T, 's') === 1350, 'short records are cut at the right minute and two sources are never added together (' + E.moveNight(T, 's') + ')');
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
    readSamples: async o => o.dataType === 'sleep' && NOW > new RD('2026-10-05T08:00:00') ? { samples: [{ startDate: '2026-10-05T05:15:00', endDate: '2026-10-05T11:00:00', value: 345 }] } : { samples: [] }, queryWorkouts: async () => ({ workouts: [] }) } };
  at('2026-10-05T01:00:00'); day[T] = 1200; kcal[T] = 50; await HS.health.sync(); ok(log(Y).hSteps === 11200 && log(Y).hAct === 550 && !E.S().days[T], 'a sync at 1 am adds the walk to the day before (' + log(Y).hSteps + ' steps, ' + log(Y).hAct + ' kcal)');
  at('2026-10-05T04:52:00'); day[T] = 1800; kcal[T] = 75; await HS.health.live(); at('2026-10-05T12:00:00'); day[T] = 4000; kcal[T] = 160; await HS.health.sync();
  const d = E.day(); ok(E.dkey() === T && d.bed === 315 && d.hSteps + log(Y).hSteps === 14000, 'the next noon both days add up to what was walked (' + log(Y).hSteps + ' + ' + d.hSteps + ')'); ok(d.hAct + log(Y).hAct >= 655 && d.hAct + log(Y).hAct <= 665 && d.hAct < 115, 'and so does the energy (' + log(Y).hAct + ' + ' + d.hAct + ' kcal)');
  const s0 = d.hSteps; day[T] = 4300; const ch = await HS.health.live(); ok(ch && d.hSteps === s0 + 300, 'while the app is open new steps arrive by themselves');
  /* an early night, seen by the sync at 4:20 */
  const S2 = fresh(); log(Y).hSleep = null; S2.health.on = true; day[Y] = 9000; day[T] = 100; let up = '2026-10-05T04:10:00';
  const pl = HS.native.plugin('Health'), rs = pl.readSamples; HS.native.plugin = n => n === 'HabitWidget' ? { steps: async () => ({ days: '{}' }) } : Object.assign({}, pl, { readSamples: async o => o.dataType !== 'sleep' ? rs(o) : { samples: up && NOW > new RD(up) ? [{ startDate: '2026-10-04T21:30:00', endDate: up, value: (new RD(up) - new RD('2026-10-04T21:30:00')) / 6e4 }] : [] } });
  at('2026-10-05T03:30:00'); up = '2026-10-05T02:30:00'; await HS.health.sync(); ok(E.dkey() === Y && log(Y).hSleep == null, 'up at 2:30 does not start the day, and tonight\'s sleep is not written on yesterday');
  at('2026-10-05T04:20:00'); up = '2026-10-05T04:10:00'; day[T] = 600; const c2 = await HS.health.live(); ok(c2 && E.dkey() === T && E.S().woke.m === 250, 'asleep at 9:30 pm and up at 4:10: the new day starts by itself'); await HS.health.sync(); ok(E.day().hSleep === 6.7, 'with its night');
  at('2026-10-05T04:50:00'); day[T] = 3600; await HS.health.live(); ok(E.day().hSteps >= 3000 && log(Y).hSteps <= 9600, 'and the morning walk counts for it (' + log(Y).hSteps + ' + ' + E.day().hSteps + ')');
  console.log(pass + ' passed, ' + fail + ' failed'); process.exit(fail ? 1 : 0);
})();
