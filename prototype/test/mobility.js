/* mobility.js: the optional mobility work (js/mobility.js). No browser.   Run:  node prototype/test/mobility.js */
'use strict';
const path = require('path'), J = n => path.join(__dirname, '..', 'js', n);
let pass = 0, fail = 0;
const ok = (c, m) => { if (c) pass++; else { fail++; console.log('FAIL ' + m); } };
const store = {}; let clock = 0; const RD = Date;
global.Date = class extends RD { constructor(...a) { if (a.length) super(...a); else super(clock); } static now() { return clock; } };
global.window = global; global.requestAnimationFrame = () => 0; global.localStorage = { getItem: k => (k in store ? store[k] : null), setItem: (k, v) => { store[k] = String(v); }, removeItem: k => { delete store[k]; } };
global.document = { addEventListener() {}, getElementById: () => null, querySelectorAll: () => [], hidden: false, createElement: () => ({ getContext: () => ({}) }), body: { classList: { add() {}, remove() {}, toggle() {} } } };
const at = s => { clock = new RD(s).getTime(); };
at('2026-10-05T12:30:00');
['nutri-data', 'data', 'content', 'lifts', 'joint', 'figures', 'engine', 'engine-plus', 'nutri', 'engine-v8', 'mobility'].forEach(n => require(J(n + '.js')));
const HS = window.HS, E = HS.E, PLANS = ['Push', 'Pull', 'Legs', 'Rest'];
const reh = (o) => Object.assign({ items: {}, day: 0, knee: 0, back: 0, sharp: false, done: false, checked: true }, o);
const fresh = p => { E.reset(); E.S().welcomed = true; if (p) E.day().sess = p; return E.day(); };

/* ---------- the data ---------- */
const K = Object.keys(HS.MOB);
ok(K.length >= 12 && K.every(k => { const o = HS.MOB[k]; return o.n && o.cue && o.by && /^[\w-]{11}$/.test(o.v) && o.t >= 0 && (HS.FIG[o.fig] || HS.FIG_DRAW[o.fig]) && Array.isArray(o.on); }), 'every drill has a cue, a named teacher, a video and an outline');
ok(K.every(k => !/jefferson|hamstring|toe touch/i.test(HS.MOB[k].n + HS.MOB[k].cue)), 'no Jefferson curl and no hamstring stretch');
ok(['MOB_AFTER', 'MOB_BEFORE'].every(l => PLANS.every(p => HS[l][p].every(k => HS.MOB[k]))), 'every list names drills that exist');
const words = K.map(k => HS.MOB[k].cue).concat(Object.values(HS.MOB_CHECKS).map(c => c.how)).join(' ');
ok(!/\b(cure|heal|fix your|guarantee|in \d+ (days|weeks)|fat|lazy|weak)\b/i.test(words), 'no promises and no body words');

/* ---------- the plan follows the session ---------- */
PLANS.forEach(p => {
  fresh(p === 'Rest' ? null : p); if (p === 'Rest') E.day().sess = 'Rest';
  const a = E.mobPlan('after'), b = E.mobPlan('before');
  ok(a.plan === p && a.items.length >= 4 && a.min >= 4 && a.min <= 11, p + ': the list after is four or more drills in ' + a.min + ' min');
  ok(b.items.length >= 3 && b.min <= 6 && b.items.every(x => !/sec/.test(x.rx)), p + ': before lifting only moving drills, ' + b.min + ' min');
});
fresh('Push'); const push = E.mobPlan('after').items.map(x => x.area); ok(push.every(a => a === 'overhead'), 'Push opens the shoulders');
fresh('Legs'); const legs = E.mobPlan('after').items.map(x => x.area); ok(legs.every(a => a === 'ankle' || a === 'hip'), 'Legs opens ankles and hips');

/* ---------- pain leaves things alone ---------- */
fresh('Legs').reh = reh({ knee: 5 }); ok(E.mobPlan('after').items.every(x => HS.MOB[x.key].on.indexOf('knee') < 0) && E.mobPlan('after').hold, 'an amber knee takes out everything that asks something of the knee');
fresh('Pull').reh = reh({ back: 4 }); ok(E.mobPlan('after').items.every(x => HS.MOB[x.key].on.indexOf('back') < 0), 'an amber back does the same for the back');
[{ knee: 8 }, { back: 7 }, { sharp: true }].forEach(o => PLANS.slice(0, 3).forEach(p => { fresh(p).reh = reh(o); ok(E.mobPlan('after').items.concat(E.mobPlan('before').items).every(x => x.area === 'overhead' && !HS.MOB[x.key].on.length), p + ' with ' + JSON.stringify(o) + ': only shoulder work that leaves knee and back alone'); }));
fresh('Legs'); E.day(E.keyOffset(-1)).reh = reh({ knee: 6 }); ok(E.mobHold().all, 'yesterday\u2019s red still counts until today is checked');
E.day().reh = reh({ knee: 1 }); ok(!E.mobHold().all && !E.mobHold().knee, 'a green check today opens it again');

/* ---------- doing it ---------- */
let d = fresh('Push'), x0 = E.S().aura, p0 = E.pillarsMet(); const list = E.mobPlan('after').items;
ok(E.mobMark('thread', 'L') && !E.mobHas('thread') && E.mobHas('thread', 'L') && E.mobMark('thread', 'R') && E.mobHas('thread') && !E.mobMark('thread', 'R'), 'sides count one at a time and only once');
let f = E.mobFinish('after'); ok(!f.ok && f.xp === 0 && !E.mobDone(), 'one drill of ' + list.length + ' is kept but not finished');
list.forEach(i => E.mobMark(i.key)); f = E.mobFinish('after');
ok(f.ok && f.xp === 20 && E.S().aura === x0 + 20 && E.mobDone(), 'the list pays 20 XP');
f = E.mobFinish('before'); ok(f.xp === 0 && E.S().aura === x0 + 20, 'once a day, before and after together');
ok(E.pillarsMet() === p0 && !(d.reh && d.reh.done), 'it lights no pillar and never counts as rehab');
ok(E.mobMinutes(7) >= 4 && E.mobMinutes(7) <= 12, 'the minutes of the week add up (' + E.mobMinutes(7) + ')');
ok(!E.mobMark('nothing') && !E.mobHas('nothing'), 'an unknown drill does nothing');

/* ---------- the joint check ---------- */
fresh('Push'); ok(E.mobCheckDue() && E.mobFocus() === null, 'a check is due at the start and nothing is assumed');
E.mobCheckSave({ al: 7, ar: 11, ov: 1, hl: 1, hr: 1 }); ok(E.mobFocus() === 'ankle' && !E.mobCheckDue(), 'a stiff ankle becomes the focus');
ok(E.mobPlan('after').items[0].key === 'soleus' && E.mobPlan('after').items.length <= 5, 'and its drill goes first, on any day');
E.mobCheckSave({ al: 13, ar: 13, ov: 1, hl: 0, hr: 1 }); ok(E.mobFocus() === 'hip' && E.mobChecks().length === 1, 'a second check on the same day replaces the first');
E.mobCheckSave({ al: 13, ar: 13, ov: 1, hl: 1, hr: 1 }); ok(E.mobFocus() === null, 'nothing tight, nothing in front');
E.mobCheckSave({ al: '1e9', ar: -4 }); const c = E.mobChecks()[0]; ok(c.al === 25 && c.ar === 0 && c.ov === null, 'silly numbers are kept inside the ruler');
at('2026-10-20T12:30:00'); ok(E.mobCheckDue(), 'after two weeks the check is offered again'); at('2026-10-05T12:30:00');

/* ---------- damaged saves ---------- */
fresh('Push'); let bad = 0;
[null, 5, 'x', [], { checks: 7 }, { checks: [null, 3, { k: 'zz' }, { k: '2026-10-01', al: 'NaN', ar: 99, ov: 'yes' }] }].forEach(m => [null, 7, 'x', [], { it: 4, sec: 'abc', paid: 'no' }, { it: { thread: { L: 1 }, ghost: 1, prayer: 'x' }, sec: -5 }].forEach(dm => {
  try { const s = JSON.parse(JSON.stringify(E.S())); s.mob = m; s.days[E.dkey()].mob = dm; E._set(E.migrate(s)); E.mobPlan('after'); E.mobFocus(); E.mobMark('prayer'); E.mobFinish('after'); const q = E.S(); if (!Array.isArray(q.mob.checks) || !isFinite(E.mobMinutes(7)) || E.mobMinutes(7) < 0) bad++; } catch (e) { bad++; if (bad < 3) console.log(JSON.stringify(m), JSON.stringify(dm), e.message); }
}));
ok(bad === 0, '36 damaged mobility records are repaired (' + bad + ' bad)');
console.log(pass + ' passed, ' + fail + ' failed'); process.exit(fail ? 1 : 0);
