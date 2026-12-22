/* coach.js: the insight engine (js/engine-coach.js). It must find what was planted in a log, stay quiet about noise, and say it plainly. No browser.
   Run:  node prototype/test/coach.js */
'use strict';
const path = require('path'), J = n => path.join(__dirname, '..', 'js', n);
let pass = 0, fail = 0;
const ok = (c, m) => { if (c) pass++; else { fail++; console.log('FAIL ' + m); } };
const store = {}; let clock = 0; const RD = Date;
global.Date = class extends RD { constructor(...a) { if (a.length) super(...a); else super(clock); } static now() { return clock; } };
global.window = global; global.requestAnimationFrame = () => 0; global.localStorage = { getItem: k => (k in store ? store[k] : null), setItem: (k, v) => { store[k] = String(v); }, removeItem: k => { delete store[k]; } };
global.document = { addEventListener() {}, getElementById: () => null, querySelectorAll: () => [], hidden: false, createElement: () => ({ getContext: () => ({}) }), body: { classList: { add() {}, remove() {}, toggle() {} } } };
const at = s => { clock = new RD(s).getTime(); };
at('2026-12-07T12:30:00');   /* a Monday */
['nutri-data', 'data', 'content', 'lifts', 'joint', 'figures', 'engine', 'engine-plus', 'nutri', 'engine-v8', 'engine-insight', 'engine-whoop', 'engine-predict', 'engine-mood', 'mobility', 'engine-coach'].forEach(n => require(J(n + '.js')));
const HS = window.HS, E = HS.E; HS.TEST = true;   /* a detector that throws fails the run */
let seed = 1; const rnd = () => { seed = (seed * 1664525 + 1013904223) % 4294967296; return seed / 4294967296; }, nz = a => (rnd() - .5) * 2 * a;
/* n finished days of ordinary noise; f(day, dow, i, key) plants the pattern */
function log(n, f, o) {
  o = o || {}; E.reset(); const S = E.S(); S.welcomed = true; S.start = E.keyOffset(-n); S.startW = 84; S.weights = {}; S.cfg.camp = false; let rot = 0;
  for (let i = n; i >= 1; i--) {
    const k = E.keyOffset(-i), dow = E.dowOf(k), sess = ['Push', 'Pull', 'Legs', 'Rest'][rot++ % 4], tr = sess !== 'Rest', kc = nz(60);
    const d = { items: [{ name: 'Boiled egg', meal: 'breakfast', g: 150 + nz(30) }, { name: 'Plain rice', meal: 'lunch', g: 300 + kc }, { name: 'Boiled chicken', meal: 'lunch', g: 170 + nz(25) }, { name: 'Chapati', meal: 'dinner', g: 200 + nz(40) }, { name: 'Boiled chicken', meal: 'dinner', g: 170 + nz(25) }, { name: 'Dal tadka', meal: 'dinner', g: 200 + nz(30) }],
      done: { breakfast: true, lunch: true, dinner: true }, skip: {}, water: 3000 + Math.round(nz(300)), waterHit: true, weighed: true, spark: true, pAward: true, sleep: Math.round((7.5 + nz(.6)) * 4) / 4, hSteps: Math.round(9000 + nz(1500)), hAct: Math.round(420 + nz(80)),
      workout: tr ? 'done' : null, sess: sess, plan: sess, reh: { items: {}, knee: 1, back: 1, sharp: false, done: true, checked: true }, at: { weigh: 420, breakfast: 490 + Math.round(nz(20)), lunch: 800, dinner: 1230, gym: 610, start: 540, rehab: 640 } };
    d.steps = String(d.hSteps); if (f) f(d, dow, i, k); S.days[k] = d; S.weights[k] = +(84 - (n - i) * (o.loss == null ? .06 : o.loss) + nz(.35)).toFixed(1);
  }
  E.save(); return S;
}
const ids = () => E.insights().map(c => c.id), get = id => E.insights().find(c => c.id === id);

/* ---------- nothing from nothing ---------- */
log(0); ok(E.insights().filter(c => !/menu|night/.test(c.id)).length <= 1 && E.todayLine().t.length > 5, 'a new log makes no claims, and Today still has a sentence (' + E.todayLine().t + ')');
log(4); ok(!ids().some(x => /weekday|^w-|dow/.test(x)), 'four days are too few for weekdays or links');

/* ---------- what is planted is found ---------- */
log(70, (d, dow) => { if (dow === 5) { d.items = d.items.slice(0, 2); d.workout = null; d.pAward = false; d.spark = false; d.water = 900; d.waterHit = false; d.hSteps = 3000; d.steps = '3000'; d.done = { lunch: true }; } });
let w = get('weekday'); ok(w && /^Saturday/.test(w.t) && w.viz.rows.length >= 2, 'bad Saturdays become one card about Saturday: ' + (w && w.t));
ok(E.insights().filter(c => /Saturday/.test(c.t)).length <= 2, 'and not five cards about it');
at('2026-12-05T12:30:00'); const rs = E.insights().find(c => c.id === 'weekday'); at('2026-12-08T12:30:00'); const rt = E.insights().find(c => c.id === 'weekday'); ok(rs && rt && rs.r > rt.r * 1.3, 'it speaks louder on a Saturday than on a Tuesday'); at('2026-12-07T12:30:00');
log(60, (d, dow, i) => { if (i % 2) { d.sleep = 5.5; d.workout = null; d.hAct = 150; } else d.sleep = 8; }); const sl = E.insights().filter(c => c.k === 'sleep' || /sle(ep|pt)|night/i.test(c.t + c.s)); ok(sl.length >= 1, 'nights that decide the training are noticed: ' + (sl[0] && sl[0].t));
log(50, (d) => { d.items = d.items.filter(x => x.meal !== 'dinner' || x.name !== 'Boiled chicken'); }); const pr = E.insights().filter(c => c.k === 'protein'); ok(pr.length >= 1, 'a dinner without protein is noticed: ' + (pr[0] && pr[0].t));
log(40, (d) => { d.reh.done = false; d.reh.checked = false; }); ok(E.insights().some(c => /rehab|pain|cooldown/i.test(c.t + c.s)), 'a rehab that is never done is noticed');

/* ---------- noise is not news ---------- */
let claims = 0, runs = 24; for (let r = 0; r < runs; r++) { seed = 1000 + r * 77; log(60); claims += ids().filter(x => /^weekday$|^w-/.test(x)).length; }
ok(claims / runs <= .6, 'on ' + runs + ' logs of pure noise it claims a weekday or a link ' + (claims / runs).toFixed(2) + ' times a log');

/* ---------- every card, on many logs, is well made ---------- */
const CAV = /estimate|draft|accura|approximate|confidence|not enough data|IFCT|disclaimer|medical|roughly|statistic|correlat/i, BODY = /\b(fat|lazy|ugly|weak|chubby|obese|flabby)\b/i, PROMISE = /guarantee|you will (heal|recover)|cure/i, KINDS = {}; let n = 0, badCard = [];
const LOGS = [null, (d, w) => { if (w > 4) d.items = d.items.slice(0, 2); }, (d, w, i) => { if (i % 3 === 0) d.sleep = 5.2; }, (d) => { d.items.push({ name: 'Samosa', meal: 'snack', g: 120 }); }, (d, w, i) => { if (i < 12) d.workout = d.workout && i % 2 ? 'lazy' : d.workout; }, (d, w, i) => { d.reh.knee = i < 14 ? 4 : 1; }, (d) => { d.at = null; d.sleep = null; d.reh = null; }, (d, w, i) => { if (i % 5 === 0) { d.items = []; d.done = {}; } }];
for (const L of LOGS) for (const len of [9, 21, 45, 80]) for (const loss of [.08, 0, -.03]) { seed = n + 5; log(len, L, { loss }); E.insights().forEach(c => { n++; KINDS[c.id] = 1; const t = c.t + ' ' + c.s + ' ' + JSON.stringify(c.viz) + (c.act ? c.act.l : '');
  if (!c.k || !/^(good|fix|info)$/.test(c.tone) || !c.s || c.t.length > 64 || c.s.length > 170 || CAV.test(t) || BODY.test(t) || PROMISE.test(t) || /undefined|NaN|null null|Infinity|\[object/.test(t) || !c.viz || !/^(bars|rows|pair|days|grid|strip|ring|fig|line)$/.test(c.viz.type) || !(c.w > 0 && c.w <= 1) || (c.act && !/^\w+(:.+)?$/.test(c.act.a))) badCard.push(c.id + ': ' + c.t + ' / ' + c.s); }); }
ok(!badCard.length, n + ' cards from ' + Object.keys(KINDS).length + ' detectors are short, plain and complete ' + badCard.slice(0, 5).join(' || '));
ok(Object.keys(KINDS).length >= 14, 'many different things are noticed: ' + Object.keys(KINDS).length);
const kinds = E.insights(5).map(c => c.k); ok(kinds.every(k => kinds.filter(x => x === k).length <= 2), 'the first cards are never all about one thing (' + kinds.join() + ')');

/* ---------- something new every day, kept for the day ---------- */
seed = 9; log(70, (d, w, i) => { if (w === 5) { d.workout = null; d.items = d.items.slice(0, 2); d.pAward = false; } if (i % 3 === 0) d.items.push({ name: 'Samosa', meal: 'snack', g: 120 }); });
const lines = []; for (let i = 0; i < 6; i++) { at('2026-12-' + String(7 + i).padStart(2, '0') + 'T12:30:00'); const a = E.todayLine(); if (/^coach:/.test(a.go)) { lines.push(a.id); ok(E.todayLine().id === a.id, 'day ' + i + ': the sentence stays the same through the day'); } }
ok(lines.length >= 3 && lines.every((x, i) => !i || x !== lines[i - 1]), 'the next day opens with something else: ' + lines.join(', ')); at('2026-12-07T12:30:00');
const top = E.insights()[0]; E.insightOff(top.id); ok(!E.insights().some(c => c.id === top.id), 'Show less of this hides it'); E.insightOff(top.id, false); ok(E.insights().some(c => c.id === top.id), 'and Undo brings it back');
E.insightOff(top.id); at('2027-03-01T12:30:00'); ok(!E.S().coach.off[top.id] || E.daysBetween(E.S().coach.off[top.id], E.dkey()) > 60, 'it may come back after two months'); at('2026-12-07T12:30:00');

/* ---------- damaged saves and speed ---------- */
let bad = 0; [null, 4, 'x', [], { seen: 5, off: 'q' }, { seen: { a: null, b: { k: 'zz' } }, off: { c: 7 }, day: 3 }, { day: { k: '2026-12-07', id: 'gone', t: 'x' } }].forEach(c => { try { const s = JSON.parse(JSON.stringify(E.S())); s.coach = c; E._set(E.migrate(s)); const l = E.todayLine(); E.insights(); if (!l.t) bad++; } catch (e) { bad++; console.log(JSON.stringify(c), e.message); } }); ok(!bad, 'seven damaged insight records are repaired');
seed = 3; log(400); const t0 = process.hrtime.bigint(); E.insights(); const ms = Number(process.hrtime.bigint() - t0) / 1e6, t1 = process.hrtime.bigint(); for (let i = 0; i < 20; i++) E.todayLine(); const ms2 = Number(process.hrtime.bigint() - t1) / 2e7;
ok(ms < 1500 && ms2 < 12, 'a year of log takes ' + ms.toFixed(0) + ' ms once and ' + ms2.toFixed(1) + ' ms after that');
console.log(pass + ' passed, ' + fail + ' failed'); process.exit(fail ? 1 : 0);
