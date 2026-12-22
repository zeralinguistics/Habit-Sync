/* verdict.js: what Stats says about each number (js/engine-verdict.js), that its numbers equal a count done here by hand, the form videos and the quotes. No browser.
   Run:  node prototype/test/verdict.js */
'use strict';
const path = require('path'), J = n => path.join(__dirname, '..', 'js', n);
let pass = 0, fail = 0;
const ok = (c, m) => { if (c) pass++; else { fail++; console.log('FAIL ' + m); } };
const store = {}; let clock = 0; const RD = Date;
global.Date = class extends RD { constructor(...a) { if (a.length) super(...a); else super(clock); } static now() { return clock; } };
global.window = global; global.requestAnimationFrame = () => 0; global.localStorage = { getItem: k => (k in store ? store[k] : null), setItem: (k, v) => { store[k] = String(v); }, removeItem: k => { delete store[k]; } };
global.document = { addEventListener() {}, getElementById: () => null, querySelectorAll: () => [], hidden: false, createElement: () => ({ getContext: () => ({}) }), body: { classList: { add() {}, remove() {}, toggle() {} } } };
const at = s => { clock = new RD(s).getTime(); };
at('2026-12-07T12:30:00');
['nutri-data', 'data', 'content', 'lifts', 'forms', 'joint', 'figures', 'engine', 'engine-plus', 'nutri', 'engine-v8', 'engine-insight', 'engine-whoop', 'engine-predict', 'engine-mood', 'engine-verdict', 'quotes', 'mobility', 'engine-coach'].forEach(n => require(J(n + '.js')));
const HS = window.HS, E = HS.E;
let seed = 5; const rnd = () => { seed = (seed * 1664525 + 1013904223) % 4294967296; return seed / 4294967296; }, nz = a => (rnd() - .5) * 2 * a;
function log(n, f, loss) {
  E.reset(); const S = E.S(); S.welcomed = true; S.start = E.keyOffset(-n); S.startW = 84; S.weights = {}; S.cfg.camp = false; let rot = 0;
  for (let i = n; i >= 1; i--) {
    const k = E.keyOffset(-i), sess = ['Push', 'Pull', 'Legs', 'Rest'][rot++ % 4], tr = sess !== 'Rest';
    const d = { items: [{ name: 'Boiled egg', meal: 'breakfast', g: 150 }, { name: 'Plain rice', meal: 'lunch', g: 330 }, { name: 'Chicken breast, cooked', meal: 'lunch', g: 190 }, { name: 'Chapati', meal: 'dinner', g: 215 }, { name: 'Chicken breast, cooked', meal: 'dinner', g: 190 }, { name: 'Dal tadka', meal: 'dinner', g: 215 }],
      done: { breakfast: true, lunch: true, dinner: true }, skip: {}, water: 3100, waterHit: true, weighed: true, spark: true, pAward: true, sleep: 7.75, hSteps: 9500, hAct: 430, workout: tr ? 'done' : null, sess: sess, plan: sess, reh: { items: {}, knee: 1, back: 1, sharp: false, done: true, checked: true }, at: {} };
    if (f) f(d, i, k); d.steps = String(d.hSteps || ''); S.days[k] = d; S.weights[k] = +(84 - (n - i) * (loss == null ? .06 : loss) + nz(.25)).toFixed(1);
  }
  E.save(); return S;
}
const V = E.verdict, txt = v => [v.say, v.why, v.act && v.act.t, v.act && v.act.l].filter(Boolean).join(' | ');
const all = []; const keep = () => { ['recovery', 'strain', 'burned'].concat(E.VERDICTS).forEach(id => all.push(id + ': ' + txt(V(id)))); };

/* ---------- nothing logged: every line says what to do, nothing is judged ---------- */
log(0); ok(E.verdicts().length === 7 && E.verdicts().every(v => v.st === 'none' && v.say.length > 8), 'an empty log judges nothing ' + E.verdicts().map(v => v.st).join()); keep();
ok(E.verdictFirst() && E.verdictFirst().act, 'and says where to begin');
/* ---------- a good fortnight ---------- */
log(30); keep(); ok(['weight', 'protein', 'water', 'sleep', 'training', 'steps'].every(id => V(id).st === 'good'), 'a good month is good ' + E.verdicts().map(v => v.id + ' ' + v.st).join());
ok(/7 of 7/.test(V('protein').say) && V('protein').days.length === 7 && V('protein').days.every(x => x === 1), 'seven dots, seven landed'); ok(!E.verdictFirst() || E.verdictFirst().id === 'ate', 'nothing else to fix ' + JSON.stringify(E.verdictFirst()));
/* ---------- each thing that can go wrong is named, with one thing to do ---------- */
const less = (d, n) => { d.items = d.items.filter(x => x.name !== 'Chicken breast, cooked').concat(n ? [{ name: 'Chicken breast, cooked', meal: 'lunch', g: n }] : []); };
log(30, (d, i) => { if (i <= 6) less(d, 60); }); keep(); let v = V('protein'); ok(v.st === 'fix' && /on 1 of 7/.test(v.say) && /short by \d+ g/.test(v.say) && v.act.a === 'addFood', 'six low days: protein is to fix ' + txt(v));
log(30, (d, i) => { if (i <= 7) d.items.push({ name: 'Plain rice', meal: 'dinner', g: 500 }); }); keep(); v = V('ate'); ok(v.st === 'fix' && /over target/.test(v.say) && v.act, 'a week of double rice: food is over ' + txt(v));
log(30, (d, i) => { if (i <= 7) d.items = d.items.slice(0, 4); }); keep(); v = V('ate'); ok(v.st === 'fix' && /under target/.test(v.say), 'too little food is said just as plainly ' + txt(v));
log(30, (d, i) => { if (i <= 7) { d.water = i % 3 ? 1200 : 3000; d.waterHit = !(i % 3); } }); keep(); v = V('water'); ok(v.st === 'fix' && /2 of 7/.test(v.say), 'two bottles days of seven ' + txt(v));
log(30, (d, i) => { if (i <= 7) d.sleep = 5.75; }); keep(); v = V('sleep'); ok(v.st === 'fix' && /5 h 45/.test(v.say) && /In bed by/.test(v.act.t) && E.verdictFirst().id === 'sleep', 'short nights come first of all ' + txt(v));
log(30, (d, i) => { if (i <= 7) d.workout = null; }); keep(); v = V('training'); ok(v.st === 'fix' && /^0 sessions/.test(v.say), 'a week without a session ' + txt(v));
log(30, (d, i) => { if (i <= 7 && d.workout) d.workout = 'pain'; }); keep(); v = V('training'); ok(v.st !== 'fix' && /off for good reason/.test(v.say) && v.days.every(x => x !== 0), 'pain days never count against you ' + txt(v));
log(30, (d, i) => { if (i <= 7) d.hSteps = 3500; }); keep(); v = V('steps'); ok(v.st === 'fix' && /3,500/.test(v.say) && /fewer/.test(v.say), 'few steps ' + txt(v));
log(40, null, 0); keep(); v = V('weight'); ok(v.st === 'fix' && /Level|Up/.test(v.say) && v.act.a === 'energy', 'a level line is said ' + txt(v));
log(40, null, .25); keep(); v = V('weight'); ok(v.st === 'fix' && /faster than the plan/.test(v.say) && /Eat your full/.test(v.act.t), 'too fast is a thing to fix too, by eating ' + txt(v));
/* a camp week never asks for less food */
log(30, null, .1); const S0 = E.S(); S0.cfg.camp = true; S0.camp = { from: E.keyOffset(-1), until: E.keyOffset(5), kcal: 2350 }; E.save(); keep(); ok(V('weight').st === 'good' && !E.verdicts().some(v => v.act && /less|under/i.test(v.act.t)), 'a camp week holds, and nothing asks for less food ' + txt(V('weight')));

/* ---------- the numbers beside the words are the numbers of the log, counted here without the engine's own averages ---------- */
seed = 77; log(40, (d, i) => { d.items.forEach(x => { x.g = Math.round(x.g * (1 + nz(.3))); }); d.water = 2000 + Math.round(nz(1500)); d.waterHit = d.water >= 3000; d.sleep = Math.round((7 + nz(1.5)) * 4) / 4; d.hSteps = 9000 + Math.round(nz(5000)); d.hAct = 400 + Math.round(nz(200)); if (i % 11 === 0) d.items = []; if (i % 13 === 0) { delete d.sleep; } });
const S = E.S(), ks = [7, 6, 5, 4, 3, 2, 1].map(n => E.keyOffset(-n)), D = ks.map(k => S.days[k]), mean = a => { a = a.filter(x => x != null && x > 0); return a.reduce((x, y) => x + y, 0) / a.length; };
const sum = (d, i) => d.items.reduce((a, x) => a + E.food(x.name)[i] * x.g / 100, 0);
const kc = 'k100', pr = 'p100', eaten = d => sum(d, kc) >= 900;   /* a day with less than 900 kcal in it is not a logged day */
[['ate', mean(D.map(d => eaten(d) ? sum(d, kc) : null)), 3], ['protein', mean(D.map(d => eaten(d) ? sum(d, pr) : null)), .5], ['sleep', mean(D.map(d => d.sleep)), .02], ['steps', mean(D.map(d => d.hSteps)), 1], ['water', mean(D.map(d => d.water)) / 1000, .02]].forEach(([id, want, tol]) => {
  const got = E.trendOf(id, 28).avg; ok(Math.abs(got - want) <= tol, id + ' on Stats is the plain average of the log (' + got.toFixed(2) + ' and ' + want.toFixed(2) + ')');
});
ok(V('water').days.join() === D.map(d => d.water >= 3000 ? 1 : 0).join(), 'the water dots are the days of the log'); ok(V('protein').days.join() === D.map(d => { const p = sum(d, pr); return !eaten(d) ? '' : p >= E.T().protein ? 1 : 0; }).join(), 'and so are the protein dots');
const WR = E.weekReport(), hits = id => V(id).days.filter(x => x === 1).length;
ok(WR.proteinDays === hits('protein') && WR.waterDays === hits('water') && WR.sessions === hits('training'), 'the weekly report counts the same days as Stats ' + [WR.proteinDays, WR.waterDays, WR.sessions].join());
ok(Math.abs(WR.sleep - E.trendOf('sleep', 28).avg) < .01 && WR.recovery === Math.round(E.trendOf('recovery', 28).avg), 'and shows the same sleep and recovery');
const TD = E.tdee(); ok(!TD.ready || Math.abs(WR.burned / WR.burnedDays - TD.est) < 3 && Math.abs(WR.gap - (E.trendOf('ate', 28).avg - TD.est)) < TD.est * .03, 'its burn is the normal day of the Energy sheet, and its gap is what was eaten against it ' + [WR.burned / WR.burnedDays, TD.est, WR.gap].map(Math.round).join());
keep();
/* ---------- the words ---------- */
const bad = all.filter(t => /estimate|accura|confiden|approx|disclaimer|might|may not|NaN|undefined|null|Infinity|\b(fat|belly|obese|skinny|ugly|lazy)\b|—|\s\s/i.test(t)); ok(!bad.length, 'plain words, no caveats, no body words, no broken numbers ' + JSON.stringify(bad.slice(0, 3)));
const long = E.VERDICTS.map(id => V(id)).filter(x => x.say.length > 62); ok(!long.length, 'one short sentence each ' + JSON.stringify(long.map(x => x.say)));

/* ---------- a form video for every exercise ---------- */
const moves = [].concat(HS.BLOCK || [], ...Object.values(HS.RDAYS || {}).map(x => Array.isArray(x) ? x : x.items || [])), figs = new Set();
const collect = o => { if (!o || typeof o !== 'object') return; if (Array.isArray(o)) { if (typeof o[0] === 'string' && typeof o[1] === 'string' && typeof o[2] === 'string' && /^[a-z0-9]+$/.test(o[2])) figs.add(o[2]); o.forEach(collect); } else { if (typeof o.fig === 'string') figs.add(o.fig); Object.values(o).forEach(collect); } };
[HS.BLOCK, HS.RDAYS, HS.JOINT].forEach(collect); ok(figs.size >= 38, 'every rehab and joint move is looked at (' + figs.size + ')');
const none = [...figs].filter(f => !HS.FORM[f] && !/jeff|symptom|check/i.test(f)); ok(!none.length, 'every one has a video ' + none.join());
ok(Object.values(HS.FORM).every(x => /^[\w-]{11}$/.test(x[0]) && x[1].length > 2) && new Set(Object.values(HS.FORM).map(x => x[0])).size === Object.keys(HS.FORM).length, 'each is a real YouTube id with its channel, none used twice');
ok(/^https:\/\/www\.youtube\.com\/watch\?v=[\w-]{11}$/.test(HS.formUrl('bridge')) && /&t=267s$/.test(HS.formUrl('hipairplane')), 'links open at the move');
const lf = HS.LIFTS; ok(lf.length > 60 && lf.every(l => /youtu/.test(HS.liftUrl(l))), 'and all ' + lf.length + ' lifts have theirs');

/* ---------- the quotes ---------- */
const Q = HS.QUOTES; ok(Q.length >= 50 && new Set(Q.map(q => q.id)).size === Q.length && new Set(Q.map(q => q.t)).size === Q.length, Q.length + ' quotes, none twice');
ok(Q.every(q => q.by && /[.!?]$/.test(q.t) && q.t.length <= 125 && !/\b(fat|thin|slim|belly|weight|body|ugly|lazy)\b|—|"/i.test(q.t)), 'each is signed, ends properly, fits the screen and is not about a body');
log(10); const q1 = E.quoteToday(); ok(E.quoteToday().id === q1.id, 'the day keeps its quote'); const seen = [q1.id]; for (let i = 0; i < 25; i++) seen.push(E.quoteNext(seen[seen.length - 1]).id); ok(new Set(seen).size === 26, 'twenty-six in a row and none comes back');
at('2026-12-08T08:00:00'); ok(E.quoteToday().id !== q1.id && E.quoteDue(), 'a new morning has a new one, and it is due'); at('2026-12-08T17:30:00'); ok(E.quoteDue(), 'also when the app is first opened in the afternoon'); at('2026-12-08T22:30:00'); ok(!E.quoteDue(), 'not late at night'); at('2026-12-08T08:00:00'); E.S().quote.on = false; ok(!E.quoteDue(), 'and never when it is off');
ok(E.quoteFav('way') && E.S().quote.fav.join() === 'way' && !E.quoteFav('way') && !E.S().quote.fav.length, 'the heart keeps one and lets it go');
/* damaged saves */
const M = E.migrate({ v: 5, quote: 'x', nudge: { meal: 'koto', water: 'bogus', BAD: 'koto' }, autoSave: 7 }); ok(M.quote.on === true && Array.isArray(M.quote.seen) && M.nudge.meal === 'koto' && !M.nudge.water && M.autoSave.on === true, 'damaged fields are repaired ' + JSON.stringify([M.quote, M.nudge]));
console.log(pass + ' passed, ' + fail + ' failed'); process.exit(fail ? 1 : 0);
