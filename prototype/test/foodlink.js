/* foodlink.js: food read from another app through Health Connect (js/foodlink.js), with a stand-in for the Android side. No browser.
   Run:  node prototype/test/foodlink.js */
'use strict';
const path = require('path'), J = n => path.join(__dirname, '..', 'js', n);
let pass = 0, fail = 0; const ok = (c, m) => { if (c) pass++; else { fail++; console.log('FAIL ' + m); } };
const store = {}; let clock = 0; const RD = Date;
global.Date = class extends RD { constructor(...a) { if (a.length) super(...a); else super(clock); } static now() { return clock; } };
global.window = global; global.localStorage = { getItem: k => (k in store ? store[k] : null), setItem: (k, v) => { store[k] = String(v); }, removeItem: k => { delete store[k]; } };
global.document = { addEventListener() {}, getElementById: () => null, hidden: false, createElement: () => ({ getContext: () => ({}) }), body: { classList: { add() {}, remove() {}, toggle() {} } } };
const at = s => { clock = new RD(s).getTime(); }, T = s => new RD(s).getTime(); at('2026-10-05T14:00:00');
['nutri-data', 'data', 'content', 'lifts', 'joint', 'engine', 'engine-plus', 'nutri', 'engine-v8', 'foodlink'].forEach(n => require(J(n + '.js')));
const HS = window.HS, E = HS.E, L = HS.foodLink, MND = 'com.example.counter';
let phone = [], granted = true, supported = true, dead = false;
HS.native = { native: () => true, plugin: n => n === 'FoodLink' ? { connect: async () => ({ supported, granted }), read: async o => { if (dead) throw new Error('x'); return { foods: phone.filter(r => r.t >= o.from && r.t < o.to) }; } } : null };
let id = 0; const rec = (name, meal, t, k, p, c, f, o) => Object.assign({ id: 'r' + (++id), pkg: MND, app: 'Counter', t: T(t), meal, name, n: Object.assign({ k, p, c, f }, (o || {}).n) }, (o || {}).r);
const fresh = () => { E.reset(); E.S().welcomed = true; E.S().start = E.keyOffset(-10); phone = []; dead = false; granted = supported = true; }, day = i => E.S().days[E.keyOffset(-(i || 0))], tot = i => E.totals(day(i));
(async () => {
  /* ---------- connecting ---------- */
  fresh(); supported = false; let r = await L.connect(); ok(!r.ok && !L.on() && /Android 14/.test(r.msg), 'an older phone is told so');
  supported = true; granted = false; r = await L.connect(); ok(!r.ok && !L.on(), 'without the permission nothing is switched on');
  granted = true; r = await L.connect(); ok(r.ok && L.on() && r.added === 0, 'connected, with nothing there yet');

  /* ---------- the numbers arrive exactly ---------- */
  phone = [rec('Grilled chicken wrap', 2, '2026-10-05T13:10:00', 520, 34, 48, 21, { n: { fi: 5, na: 1.1, ca: .12, fe: .0031, vd: .0000025, vc: .018 } }), rec('Greek yogurt', 1, '2026-10-05T08:20:00', 146, 15, 8, 4)];
  const x0 = E.S().aura; r = await L.sync(); const t = tot();
  ok(r.added === 2 && r.kcal === 666 && Math.abs(t.k - 666) < .1 && Math.abs(t.p - 49) < .1, 'two foods, 666 kcal and 49 g of protein (' + t.k + ', ' + t.p + ')');
  const n = E.nutrients(day()).v; ok(Math.abs(n.na - 1100) < 1 && Math.abs(n.ca - 120) < .5 && Math.abs(n.fe - 3.1) < .02 && Math.abs(n.vd - 2.5) < .02 && Math.abs(n.vc - 18) < .1, 'grams become mg and mcg: sodium ' + n.na + ', calcium ' + n.ca + ', iron ' + n.fe + ', D ' + n.vd);
  ok(day().done.lunch && day().done.breakfast && E.S().aura > x0, 'both meals are done and pay like any meal'); const x1 = E.S().aura;
  r = await L.sync(); r = await L.sync(); ok(!r.added && !r.changed && !r.removed && day().items.length === 2 && E.S().aura === x1, 'reading again changes nothing and pays nothing');
  ok(day().items.every(i => E.qty(E.food(i.name), i.g) === '1 portion' || /1/.test(E.qty(E.food(i.name), i.g))), 'the amount reads as one portion (' + E.qty(E.food(day().items[0].name), 100) + ')');

  /* ---------- changed, deleted, moved over there ---------- */
  phone[0].n = { k: 260, p: 17, c: 24, f: 10.5 }; r = await L.sync(); ok(r.changed === 1 && Math.abs(tot().k - 406) < .5 && Object.keys(E.S().custom).filter(k => /wrap/.test(k)).length === 1, 'half the wrap: the amount follows, not a second food (' + tot().k + ')');
  phone[0].meal = 3; r = await L.sync(); ok(day().items.find(i => /wrap/.test(i.name)).meal === 'dinner' && !day().done.lunch, 'moved to dinner there, moved here');
  phone.shift(); r = await L.sync(); ok(r.removed === 1 && day().items.length === 1 && !day().done.dinner, 'deleted there, gone here');
  phone.push(rec('Greek yogurt', 4, '2026-10-05T13:30:00', 150, 9, 20, 4)); await L.sync(); ok(Object.keys(E.S().custom).filter(k => /^Greek/.test(k)).length === 2 && Math.abs(tot().k - 296) < .5, 'the same name with other numbers is another food');

  /* ---------- taken off here ---------- */
  E.removeItem(day().items.findIndex(i => i.meal === 'snack')); r = await L.sync(); ok(!r.added && day().items.length === 1, 'a food taken off here does not come back');
  phone.push(rec('Banana', 4, '2026-10-05T13:40:00', 105, 1, 27, 0)); r = await L.sync(); L.undo(r.ids); ok(day().items.length === 1, 'Undo takes one import back'); r = await L.sync(); ok(!r.added, 'for good');

  /* ---------- never twice ---------- */
  fresh(); await L.connect(); E.addFood('Chapati', 80, 'lunch'); phone = [rec('Mess lunch', 2, '2026-10-05T13:10:00', 700, 30, 90, 20), rec('Coffee', 4, '2026-10-05T11:10:00', 60, 2, 6, 3)]; await L.sync();
  ok(day().items.filter(i => i.meal === 'lunch').length === 1 && day().items.some(i => i.name === 'Coffee'), 'a lunch logged here is not counted again; the coffee is');
  phone.push(rec('Coffee', 4, '2026-10-05T11:10:00', 60, 2, 6, 3, { r: { pkg: 'com.other.app', app: 'Other' } })); r = await L.sync(); ok(r.apps.length === 2 && day().items.filter(i => i.name === 'Coffee').length === 1, 'two apps with the same coffee count once');
  await L.use('com.other.app', 'Other'); ok(day().items.filter(i => i.hc).length === 1 && L.name() === 'Other', 'switching the app swaps its foods');
  phone.push(rec('Own', 4, '2026-10-05T11:10:00', 60, 2, 6, 3, { r: { pkg: 'app.habitsync.hunter' } })); r = await L.sync(); ok(!day().items.some(i => i.name === 'Own'), 'our own app is never a source');
  dead = true; const keep = day().items.length; r = await L.sync(); ok(!r.ok && day().items.length === keep, 'when Health Connect does not answer nothing is lost'); dead = false;

  /* ---------- the right day and meal ---------- */
  fresh(); await L.connect(); at('2026-10-06T01:30:00');
  phone = [rec('Late toast', 0, '2026-10-06T01:10:00', 200, 6, 30, 5), rec('Dated soup', 0, '2026-10-06T00:00:00', 120, 4, 12, 4), rec('Old rice', 2, '2026-10-04T13:00:00', 400, 8, 88, 1), rec('Steak', 3, '2026-10-04T20:00:00', 900, 150, 2, 40)]; const a0 = E.S().aura; await L.sync();
  ok(day().items.some(i => i.name === 'Late toast'), 'a bite at 1 am still belongs to the day before'); ok(!day().items.some(i => /soup/.test(i.name)), 'a food with only a date keeps its date');
  const y = day(1); ok(y && y.items.length === 2 && y.done.lunch && y.pAward && y.pPaid, 'yesterday is filled in'); const paid = E.S().aura - a0; ok(paid < 60, 'without paying for it (' + paid + ' XP from today only)'); at('2026-10-05T14:00:00');
  ok(L._clean(rec('x', 0, '2026-10-05T08:00:00', 1, 0, 0, 0)).meal === 'breakfast' && L._clean(rec('x', 0, '2026-10-05T17:30:00', 1, 0, 0, 0)).meal === 'snack' && L._clean(rec('', 2, '2026-10-05T13:00:00', 1, 0, 0, 0)).name === 'Lunch', 'no meal given: the clock decides; no name given: the meal is the name');

  /* ---------- nonsense and names from the table ---------- */
  fresh(); await L.connect(); phone = [null, 5, {}, rec('Zero', 2, '2026-10-05T13:00:00', 0, 0, 0, 0), rec('Huge', 2, '2026-10-05T13:00:00', 99999, 0, 0, 0), rec('NaN', 2, '2026-10-05T13:00:00', NaN, 'x', null, undefined), rec('<img src=x onerror=1>', 4, '2026-10-05T13:00:00', 50, 1, 1, 1), rec('Plain rice', 1, '2026-10-05T08:00:00', 999, 1, 1, 1), rec('No energy', 1, '2026-10-05T08:00:00', undefined, 10, 10, 10)];
  const own = E.food('Plain rice').k100; phone = phone.map(x => x && x.t ? x : { t: T('2026-10-05T13:00:00'), id: x && x.id }); r = await L.sync();
  ok(day().items.length === 3 && E.food('Plain rice').k100 === own && day().items.some(i => /^Plain rice \u00B7 Counter/.test(i.name)) && !day().items.some(i => /[<>]/.test(i.name)), 'nonsense is skipped, a name from the table never replaces it, and no markup gets in ' + JSON.stringify(day().items.map(i => i.name)));
  ok(Math.abs(E.nut(E.food('No energy'), 100).k - 170) < .1, 'without a calorie number it is worked out from protein, carbohydrate and fat');

  /* ---------- saves ---------- */
  const before = JSON.stringify(day().items), back = E.migrate(JSON.parse(JSON.stringify(E.S()))); E._set(back); ok(JSON.stringify(day().items) === before && E.totals(day()).k > 0, 'the link survives saving and loading');
  let bad = 0; for (const f of [null, 3, 'x', [], { on: 'yes', app: 5, gone: [], last: 'q', label: {} }, { on: true, app: MND, gone: { a: 7 } }]) { try { const s = JSON.parse(JSON.stringify(E.S())); s.foodLink = f; E._set(E.migrate(s)); await L.sync(); if (!isFinite(E.totals(day()).k)) bad++; } catch (e) { bad++; console.log(JSON.stringify(f), e.message); } } ok(!bad, 'six damaged link records are repaired');
  L.off(); ok(!L.on() && day().items.some(i => i.hc) && (await L.auto()) === null, 'Stop reading keeps what is logged and reads nothing more');
  console.log(pass + ' passed, ' + fail + ' failed'); process.exit(fail ? 1 : 0);
})();
