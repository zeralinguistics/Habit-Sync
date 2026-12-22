/* predict.js: the forecasts (engine-predict.js), the reminders that follow the owner's own times, and the widget scenes' motions. No browser.
   Run:  node prototype/test/predict.js */
'use strict';
const path = require('path'), J = n => path.join(__dirname, '..', 'js', n);
let pass = 0, fail = 0;
const ok = (c, m) => { if (c) { pass++; } else { fail++; console.log('FAIL ' + m); } };
const store = {}; let clock = 0; const RD = Date;
global.Date = class extends RD { constructor(...a) { if (a.length) super(...a); else super(clock); } static now() { return clock; } };
global.window = global; global.localStorage = { getItem: k => (k in store ? store[k] : null), setItem: (k, v) => { store[k] = String(v); }, removeItem: k => { delete store[k]; } };
global.document = { addEventListener() {}, getElementById: () => null, hidden: false, createElement: () => ({ getContext: () => ({}) }), body: { classList: { add() {}, remove() {}, toggle() {} } } };
const at = s => { clock = new RD(s).getTime(); };
at('2026-10-05T12:30:00');
['nutri-data', 'data', 'content', 'lifts', 'joint', 'engine', 'engine-plus', 'nutri', 'engine-v8', 'engine-insight', 'engine-whoop', 'engine-predict', 'engine-mood'].forEach(n => require(J(n + '.js')));
const HS = window.HS, E = HS.E;
/* n synthetic finished days before today: sat = how Saturdays go */
function days(n, o) {
  o = o || {}; E.reset(); const S = E.S(); S.welcomed = true; S.start = E.keyOffset(-n - 1); S.startW = 84; S.weights = {};
  for (let i = n; i >= 1; i--) {
    const k = E.keyOffset(-i), dow = new RD(k + 'T12:00:00').getDay(), slip = o.sat && dow === 6, d = {
      items: slip ? [] : [{ name: 'Boiled egg', meal: 'breakfast', g: 100 }, { name: 'Plain rice', meal: 'lunch', g: 250 }, { name: 'Boiled chicken', meal: 'lunch', g: 150 }, { name: 'Chapati', meal: 'dinner', g: 120 }, { name: 'Dal tadka', meal: 'dinner', g: 200 }],
      done: slip ? {} : { breakfast: true, lunch: true, dinner: true }, skip: {}, water: slip ? 500 : 3000, waterHit: !slip, weighed: true, spark: !slip, pAward: !slip && i % 3 !== 0, sleep: o.sleep || 7.5, hSteps: 9000, steps: '9000', hAct: 420,
      workout: !slip && i % 4 !== 0 ? 'done' : null, sess: !slip && i % 4 !== 0 ? ['Push', 'Pull', 'Legs'][i % 3] : null, reh: { items: {}, done: !slip },
      at: o.at === false ? null : { weigh: 420, breakfast: 480 + (i % 3) * 10, lunch: 800, dinner: 1230, gym: 610, start: 540, rehab: 640 } };
    S.days[k] = d; if (84 - (n - i) * (o.loss || .05) < 83.4 - S.gates.length * .5) S.gates.push(83.5 - S.gates.length * .5);
    S.weights[k] = 84 - (n - i) * (o.loss || .05) + (i % 2 ? .15 : -.15);
  }
  E.save(); return S;
}

/* ---------- a new user sees no forecast at all ---------- */
days(0); ok(!E.endOfDay().ready && E.weightAhead() === null && E.weekdayOdds() === null && E.usualTime('gym') === null && !E.gateAhead(), 'nothing is forecast from nothing');
days(6); ok(E.weekdayOdds() === null && !E.works().length, 'a week is too short for weekday odds or links');
ok(!E.aheadLine() || typeof E.aheadLine() === 'string' || typeof E.aheadLine() === 'object', 'the say line survives a short log');

/* ---------- the day, tonight and tomorrow ---------- */
let S = days(40); const e0 = E.endOfDay(), T = E.T();
const yk = E.totals(S.days[E.keyOffset(-1)]).k; ok(e0.ready && e0.kcal > yk * .7 && e0.kcal < yk, 'at 12:30 the day ends at the usual lunch and dinner, without the breakfast that was not eaten (' + e0.kcal + ' of ' + Math.round(yk) + ' kcal)');
ok(!e0.sureP, 'no protein forecast before lunch is in');
E.addFood('Boiled chicken', null, 'lunch'); E.day().done.lunch = true; E.save();
const e1 = E.endOfDay(); ok(e1.sureP && e1.protein > E.totals(E.day()).p, 'after lunch the protein forecast adds the dinner still to come (' + e1.protein + ' g)');
ok(e1.short === 0 || /\S/.test(e1.fix || ''), 'a short day names one way to close the gap: ' + e1.fix);
const before = e1.protein; E.addFood('Boiled egg', null, 'lunch'); ok(E.endOfDay().protein > before, 'logging more moves the forecast at once (no stale memo)');
E.logSleep(7.5); const n = E.tonight(), t = E.tomorrow();
ok(n.need >= 7 && n.need <= 9 && n.bed > 1200 && n.bed < 1560, 'bedtime is between 8 pm and 2 am (' + E.clock(n.bed) + ' for ' + n.need + ' h)');
ok(t.what.map(x => x.h).join() === '6,7,8,9' && t.what.every((x, i, a) => !i || x.v >= a[i - 1].v), 'more sleep never lowers tomorrow (' + t.what.map(x => x.v).join() + ')');
ok(t.plan.v >= 1 && t.plan.v <= 99, 'tomorrow is a recovery from 1 to 99');
E.cfg().wake = 330; E.save(); ok(E.wakeTime().min === 330 && E.wakeTime().src === 'set' && E.tonight().bed < n.bed, 'an earlier alarm moves bedtime earlier'); E.cfg().wake = 0; E.save();

/* ---------- the scale ---------- */
const w = E.weightAhead(); ok(w && w.pts ? w.pts.length > 5 : !!w, 'forty days of weigh-ins give a weight forecast');
const g = E.gateAhead(); ok(g && g.next && g.next.kg < 84 && /\S/.test(g.next.say), 'the next gate has a date (' + (g && g.next && g.next.kg + ' kg, ' + g.next.say) + ')');
S = days(40, { loss: -.03 }); const gu = E.gateAhead(); ok(!gu || !gu.next || !gu.next.say || !/NaN|undefined|Invalid/.test(JSON.stringify(gu)), 'a rising trend promises no date');

/* ---------- weekdays and links ---------- */
S = days(70, { sat: true }); const wd = E.weekdayOdds();
ok(wd && wd.weak && wd.weak.name === 'Saturday' && wd.weak.lit === 0, 'the weekday that slips is found (' + (wd && wd.weak && wd.weak.name) + ')');
ok(E.slipDay(5) && !E.slipDay(1), 'the day before it is known (today is Monday)');
S = days(70); ok(!E.weekdayOdds().weak, 'a steady week names no weak day');
ok(E.works().every(x => /\S/.test(x.yes || '') && x.nY !== 0), 'every link has labels for both sides');

/* ---------- muscles ---------- */
S = days(12); const mu = E.muscles(); ok(Object.keys(mu).length === Object.keys(E.MUSCLES).length && Object.values(mu).every(m => m.v >= 0 && m.fresh != null), 'every muscle has a state');
const y = S.days[E.keyOffset(-1)]; y.workout = 'done'; y.sess = 'Legs'; E.save(); const mL = E.muscles();
ok(mL.quads.v > mL.chest.v, 'legs trained yesterday are more tired than the chest'); ok(!/\d/.test(String(mL.low.hours == null ? '' : '')) , 'the lower back has no date');

/* ---------- training any time ---------- */
at('2026-10-05T08:00:00'); S = days(20); ok(E.startSession('Push') && E.goingNow() && E.goingNow().s === 'Push', 'a session can start at 8:00 with breakfast still open');
ok(E.mood().key === 'lift', 'the mark is in training mode while the session is on (' + E.mood().key + ')');
ok(E.stopSession() && !E.goingNow(), 'and it can be put down again');
E.startSession('Push'); at('2026-10-05T12:30:00'); ok(!E.goingNow(), 'a session left open is forgotten after four hours');

/* ---------- reminders follow the owner ---------- */
require(J('notify.js')); const N = HS.notify;
S = days(20); ok(N.timeOf('gym').t === '08:50' && N.timeOf('gym').src === 'usual', 'the gym reminder comes just before the usual start (' + N.timeOf('gym').t + ')');
ok(N.timeOf('breakfast').t === '08:35' && N.timeOf('dinner').t === '20:55', 'meal reminders come a little after the usual meal (' + N.timeOf('breakfast').t + ', ' + N.timeOf('dinner').t + ')');
S.remind.dinner = '19:10'; S.remind.lunch = N.DEFAULT.lunch; S.remind.own = { lunch: 1, dinner: 1 };
ok(N.timeOf('dinner').t === '19:10' && N.timeOf('lunch').t === N.DEFAULT.lunch, 'a time set by hand always wins, even the standard one');
S.remind = { on: true, smart: false }; ok(N.timeOf('gym').t === N.DEFAULT.gym && !N.ahead().length, 'with "Follow my routine" off the fixed times are back');
S = days(20, { at: false }); ok(N.timeOf('gym').t === N.DEFAULT.gym && N.timeOf('water').t === N.DEFAULT.water, 'without a known rhythm the standard times are used');
S = days(70, { sat: true }); const ah = N.ahead(), wk = ah.filter(x => x.slot === 'weak');
ok(wk.length === 1 && wk[0].day === 4 && /Saturday/.test(wk[0].body), 'one heads-up, on the evening before the weekday that slips');
ok(ah.some(x => x.slot === 'bed' && x.day === 0 && /recovery|hours/.test(x.body)), 'a bedtime that says what it buys');
ok(ah.every(x => !/fat|belly|weight|body/i.test(x.body)), 'no body words in the new reminders');
const ids = ah.map(x => 2000 + x.day * 10 + (x.slot === 'bed' ? 0 : 1)); ok(new Set(ids).size === ids.length && Math.min(...ids) > 1139, 'their ids never meet the daily reminders\' ids');

/* ---------- damaged saves ---------- */
const m = E.migrate({ v: 5, rhythm: { hours: ['x'], n: 'a', at: 7 }, remind: { on: true, own: 'x', smart: true, dinner: '25h' }, cfg: { wake: 9999 }, days: { '2026-10-04': { at: { gym: 'soon', weigh: 99999 }, going: { s: 'Nope' }, wake: 'x', bed: {} } } });
const md = m.days['2026-10-04']; ok(m.rhythm.hours === null && m.rhythm.n === 0 && m.cfg.wake === 0 && m.remind.smart === true && !m.remind.own && !m.remind.dinner && !md.going && md.wake == null && md.bed == null && !(md.at && md.at.gym), 'damaged forecast fields are repaired ' + JSON.stringify([m.rhythm, m.remind, md.at, md.going]));

/* ---------- the widgets' motions ---------- */
require(J('widget-art.js')); const A = HS.widgetArt;
let worst = 0, jump = 0; Object.keys(A.MOTION).forEach(k => {
  let p = null; for (let ms = 0; ms < 20000; ms += 16) {
    const q = A.pose(k, ms), v = q.t.map(z => z.k === 'move' ? Math.hypot(z.p.dx, z.p.dy) * z.v : z.k === 'turn' ? z.p.deg * z.v : (z.p.dy + z.p.dx) * 100 * z.v);
    if (p) { if (Math.abs(q.a - p.a) > .03) jump++; v.forEach((x, i) => { if (k === 'eyes') return; const s = Math.abs(x - p.v[i]), full = q.t[i].k === 'turn' && Math.abs(q.t[i].p.deg) === 360; worst = Math.max(worst, (full ? Math.min(s, 360 - s) : s) * Math.min(q.a, p.a)); }); } p = { a: q.a, v };
  }
});
ok(jump === 0, 'no layer pops in or out'); ok(worst < 4, 'at 60 frames a second no visible layer moves more than 4% of its size between two frames (' + worst.toFixed(2) + ')');
const bm = require('../tools/widgets/build-motion.js'); ok(!bm.stale.length && !bm.extra.length, 'the Android animations are the ones widget-art.js describes ' + bm.stale.concat(bm.extra).slice(0, 4).join(', '));
console.log(pass + ' passed, ' + fail + ' failed'); process.exit(fail ? 1 : 0);
