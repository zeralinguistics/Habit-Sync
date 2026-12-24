/* battery.js: the widgets have no half-hour refresh of their own; one inexact alarm, never more than three hours ahead, refreshes them and is armed again
   after a restart, which also draws them again; leaving the app writes the save once. No browser, no Android SDK: the Java and XML are read as text, the leave
   is played in node with the real listeners of engine.js, notify.js, autosave.js, ui-next.js and ui-loop.js.   Run: node prototype/test/battery.js */
'use strict';
const fs = require('fs'), path = require('path'), ROOT = path.join(__dirname, '..', '..'), J = f => path.join(__dirname, '..', 'js', f);
const AND = path.join(ROOT, 'app', 'android', 'app', 'src', 'main'), JAVA = f => fs.readFileSync(path.join(AND, 'java', 'app', 'habitsync', 'hunter', f), 'utf8');
let pass = 0, fail = 0; const ok = (c, m) => { if (c) pass++; else { fail++; console.log('FAIL', m); } };

/* ---------------- the widgets: no updatePeriodMillis, one alarm at most three hours ahead, drawn again after a restart ---------------- */
const xmls = fs.readdirSync(path.join(AND, 'res', 'xml')).filter(f => /^widget_.*_info\.xml$/.test(f));
ok(xmls.length === 5, 'five widget descriptions ' + xmls.join(' '));
xmls.forEach(f => {
  const t = fs.readFileSync(path.join(AND, 'res', 'xml', f), 'utf8'), m = t.match(/android:updatePeriodMillis="(\d+)"/g) || [];
  ok(m.length === 1 && m[0] === 'android:updatePeriodMillis="0"', f + ' has updatePeriodMillis 0, so Android never wakes the phone to refresh it ' + m.join(','));
});
const WD = JAVA('WidgetData.java'), MR = JAVA('MoodReceiver.java'), SS = JAVA('StepsStart.java'), MAN = fs.readFileSync(path.join(AND, 'AndroidManifest.xml'), 'utf8');
const body = (src, sig) => { const i = src.indexOf(sig); if (i < 0) return ''; let d = 0, j = src.indexOf('{', i); for (let k = j; k < src.length; k++) { if (src[k] === '{') d++; else if (src[k] === '}' && --d === 0) return src.slice(j, k + 1); } return ''; };
ok(/static final long MAX_AHEAD = 3 \* 3600_000L;/.test(WD), 'the alarm is never further ahead than three hours');
const sched = body(WD, 'static void scheduleNext(');
ok(/long now = System\.currentTimeMillis\(\), next = now \+ MAX_AHEAD;/.test(sched) && /next = Math\.min\(next, now \+ MAX_AHEAD\);/.test(sched), 'scheduleNext starts from now + 3 h and caps what it finds at it');
ok(/am\.set\(AlarmManager\.RTC, next, pi\);/.test(sched) && !/RTC_WAKEUP|ELAPSED_REALTIME_WAKEUP|setExact|setAlarmClock|AllowWhileIdle/.test(WD), 'one inexact RTC alarm that never wakes the phone and needs no permission');
ok((WD.match(/PendingIntent\.getBroadcast\(ctx, 11,/g) || []).length === 1 && /new Intent\(ctx, MoodReceiver\.class\)/.test(sched), 'one alarm (request code 11, MoodReceiver), the same one replaced each time');
ok(!/<uses-permission android:name="android.permission.(SCHEDULE_EXACT_ALARM|USE_EXACT_ALARM)" \/>/.test(MAN) && /SCHEDULE_EXACT_ALARM" tools:node="remove"/.test(MAN), 'no exact-alarm permission in the manifest');
ok(/WidgetData\.refresh\(ctx\);/.test(MR) && /WidgetData\.scheduleNext\(ctx\);/.test(MR), 'the alarm refreshes the widgets, and arms itself again even when the refresh fails');
const refresh = body(WD, 'static void refresh(');
ok(/draw\(ctx, m, ids\(ctx, m, kind\), kind, false\)/.test(refresh) && /after\(ctx, false\)/.test(refresh) && /StepsLive\.arm\(ctx, true\)/.test(refresh), 'the refresh skips unchanged widgets, keeps the steps ticking and re-arms');
const after = body(WD, 'private static void after(');
ok(/scheduleNext\(ctx\)/.test(after) && /pinMood\(ctx, force\)/.test(after), 'every drawing ends by arming the alarm and the pinned icon');
const draw = body(WD, 'private static void draw(');
ok(/if \(!force && look != null && look\.equals\(p\.getString\(SHOWN \+ id, ""\)\)\) continue;/.test(draw) && /m\.updateAppWidget\(id, build\(ctx, id, kind\)\)/.test(draw), 'an unchanged widget is not given to the launcher again unless forced');
const look = body(WD, 'static String look(');
['mood', 'fresh', 'motion(ctx)', 'density', 'lastModified()', 'f.length()', 'pendingWater', 'StepsLive.stamp('].forEach(w => ok(look.indexOf(w) >= 0, 'what a picture is made of includes ' + w));
ok(/if \(!any\) return null;/.test(look), 'a widget with nothing stored is always drawn');
const pin = body(WD, 'static void pinMood(');
ok(/if \(!force && mood\.equals\(p\.getString\("pinnedMood", ""\)\)\) return;/.test(pin) && /updatePinned\(ctx, mood\)/.test(pin), 'the pinned icon is only given a new picture when the mood changed');
ok((WD.match(/updatePinned\(/g) || []).length === 2, 'updatePinned is called from pinMood alone (one definition, one call)');
const apply = body(WD, 'static void apply(');
ok(/draw\(ctx, m, ids, kind, true\)/.test(apply) && !/updatePinned/.test(apply), 'what the launcher asks for is always drawn');
const restart = body(WD, 'static void restart(');
ok(/draw\(ctx, m, ids\(ctx, m, kind\), kind, true\)/.test(restart) && /after\(ctx, true\)/.test(restart), 'after a restart every widget and the pinned icon are drawn again and the alarm armed');
ok(/ACTION_BOOT_COMPLETED/.test(SS) && /ACTION_MY_PACKAGE_REPLACED/.test(SS) && /WidgetData\.restart\(c\)/.test(SS) && /StepsService\.start\(c\)/.test(SS), 'StepsStart redraws the widgets after a restart or an update, and starts live steps');
const recv = MAN.slice(MAN.indexOf('android:name=".StepsStart"'));
ok(/android\.intent\.action\.BOOT_COMPLETED/.test(recv.slice(0, 400)) && /MY_PACKAGE_REPLACED/.test(recv.slice(0, 400)) && /RECEIVE_BOOT_COMPLETED/.test(MAN), 'the manifest delivers the restart to StepsStart');
ok(/e\.remove\(SHOWN \+ id\)/.test(WD), 'a removed widget forgets what it showed');

/* ---------------- leaving the app writes the save once ---------------- */
const store = {}, RD = Date; let clock = new RD('2026-10-05T12:30:00').getTime();
global.Date = class extends RD { constructor(...a) { if (a.length) super(...a); else super(clock); } static now() { return clock; } };
global.window = global;
let writes = 0; const KEYNAME = 'habitsync.proto.v4';
global.localStorage = { getItem: k => (k in store ? store[k] : null), setItem: (k, v) => { if (k === KEYNAME) writes++; store[k] = String(v); }, removeItem: k => { delete store[k]; } };
/* the page's listeners, as a browser keeps them: window capture first, then the document's own, then window bubble */
const L = { wc: {}, wb: {}, doc: {} }, add = (o, t, fn, opt) => { (o[t] = o[t] || []).push(fn); };
global.addEventListener = (t, fn, opt) => add(opt === true || (opt && opt.capture) ? L.wc : L.wb, t, fn);
global.document = { addEventListener: (t, fn) => add(L.doc, t, fn), getElementById: () => null, querySelector: () => null, hidden: false, visibilityState: 'visible',
  createElement: () => ({ getContext: () => ({}) }), body: { classList: { add() {}, remove() {}, toggle() {}, contains: () => false } } };
const checkpoint = async () => { for (let i = 0; i < 200; i++) await null; };   /* a microtask checkpoint: only promises, never a timer */
async function fire(type, hidden, bubbles) {
  document.hidden = hidden; document.visibilityState = hidden ? 'hidden' : 'visible';
  for (const fn of L.wc[type] || []) { fn({ type }); await checkpoint(); }
  for (const fn of L.doc[type] || []) { fn({ type }); await checkpoint(); }
  if (bubbles) for (const fn of L.wb[type] || []) { fn({ type }); await checkpoint(); }
}
['nutri-data', 'data', 'content', 'lifts', 'joint', 'figures', 'engine', 'engine-plus', 'nutri', 'engine-v8', 'engine-insight', 'engine-whoop', 'engine-move', 'engine-predict', 'engine-mood', 'engine-verdict', 'mobility', 'engine-coach', 'engine-next', 'story', 'engine-loop', 'autosave', 'chimes', 'lines', 'notify'].forEach(n => require(J(n + '.js')));
const HS = global.HS, E = HS.E;
/* the screens' own leave listeners, with a quiet stand-in for the rest of the interface */
HS.fx = { play() {}, vib() {} };
HS.ui = { act: { startDay() {} }, esc: x => String(x), $: () => null, render() {}, tab: 'home', sh: null, scene: null, sys() {}, undoToast() {}, openSheet() {}, closeSheet() {}, hideSheet() {} };
require(J('ui-next.js')); require(J('ui-loop.js'));
/* the phone's reminders, answering a moment later like the real bridge */
const later = v => new Promise(r => setTimeout(() => r(v), 2));
let pend = [];
const LNm = { schedule: o => { pend = o.notifications.map(x => ({ id: x.id })); return later(); }, getPending: () => later({ notifications: pend }), cancel: () => later(),
  createChannel: () => later(), deleteChannel: () => later(), listChannels: () => later({ channels: [] }), registerActionTypes: () => later(), checkPermissions: () => later({ display: 'granted' }), addListener() {} };
HS.native = { plugin: n => (n === 'LocalNotifications' ? LNm : null), native: () => true };

function life(n) {
  const T = '2026-10-05', raw = { v: 5, cfg: { name: 'H', height: 166, age: 21 }, start: E.addDays(T, -n), startW: 84, days: {}, weights: {} };
  for (let i = n; i >= 1; i--) { const k = E.addDays(T, -i); raw.weights[k] = 84 - (n - i) * .05; raw.days[k] = { items: [{ name: 'Chapati', g: 120, meal: 'lunch' }], done: { lunch: true }, water: i % 3 ? 3000 : 800, waterHit: !!(i % 3), weighed: true, at: { lunch: 790 } }; }
  E._set(E.migrate(raw)); E.rev = (E.rev || 0) + 1;
  const s = E.S(); s.remind.on = true; s.remind.smart = true; if (!s.capPlan) s.capPlan = {}; E.save(); return s;
}
let calls = 0; const base = E.persist; E.persist = function () { calls++; return base.apply(this, arguments); };
const saved = () => JSON.parse(store[KEYNAME]);

(async () => {
  ok(L.wc.visibilitychange && L.wc.visibilitychange.length === 1 && L.wb.visibilitychange && L.wb.visibilitychange.length === 1 && (L.wb.pagehide || []).length === 1, 'engine.js starts a leave before every listener of the page and ends it after all of them');
  ok((L.doc.visibilitychange || []).length >= 4, 'notify, autosave, ui-next and ui-loop each keep something when the page is hidden: ' + (L.doc.visibilitychange || []).length);

  /* the first leave of the session: the channels and the buttons do not exist on the phone yet, and are made after the plan */
  let s = life(30); await wait(5);
  clock = new RD('2026-10-05T13:10:00').getTime();
  writes = 0; calls = 0;
  await fire('visibilitychange', true, true);
  ok(calls >= 3, 'on the way out several parts ask to be saved (when the owner left, the reminders\u2019 plan, what the reminders learn): ' + calls);
  ok(writes === 1, 'and the save is written once: ' + writes);
  ok(saved().seen === Date.now() && JSON.stringify(saved().capPlan) === JSON.stringify(s.capPlan) && JSON.stringify(saved().nud.plan) === JSON.stringify(s.nud.plan), 'that one write holds all of it: the time the owner left, the day\u2019s four reminders and the learner\u2019s plan');
  ok(Object.keys(s.capPlan).length > 0, 'the reminders really were planned on this leave ' + JSON.stringify(s.capPlan));
  await wait(30); ok(writes === 1, 'nothing is written after the leave either (the phone\u2019s answers come later and change nothing): ' + writes);

  await fire('visibilitychange', false, true); writes = 0;
  E.S().days['2026-10-05'] = Object.assign(E.S().days['2026-10-05'] || {}, { water: 500 }); E.save();
  ok(writes === 1, 'with the app open a save is written at once, as before: ' + writes);

  /* a leave at 9 pm: the prophecy is written down as well */
  await wait(5);   /* the checks that follow any save (engine-plus afterSave) run first: they are not part of the leave */
  writes = 0; calls = 0; clock = new RD('2026-10-05T21:15:00').getTime(); E.rev++;
  const before = E.S().proph.last;
  await fire('visibilitychange', true, true);
  ok(writes === 1 && calls >= 3, 'a leave at 9 pm (the prophecy is written down too) is still one write: ' + writes + ' of ' + calls);
  ok(E.S().proph.last && E.S().proph.last !== before && saved().proph.last && saved().proph.last.k === E.S().proph.last.k, 'and the prophecy is in it');
  await wait(30); ok(writes === 1, 'still one after the phone answered: ' + writes);
  await fire('visibilitychange', false, true);

  /* a leave whose event does not bubble (a page script, a test): a zero timer ends it, nothing is lost */
  writes = 0; clock += 60e3;
  await fire('visibilitychange', true, false);
  ok(writes === 0 && E.leaving(), 'without the bubble phase the leave is still open after the listeners');
  await wait(5);
  ok(writes === 1 && !E.leaving() && saved().seen === Date.now(), 'and the timer writes it, once, with the time the owner left');
  await fire('visibilitychange', false, true);

  /* pagehide ends a leave at once */
  writes = 0; clock += 60e3;
  await fire('visibilitychange', true, false); for (const fn of L.wb.pagehide) fn({ type: 'pagehide' });
  ok(writes === 1 && !E.leaving(), 'pagehide writes the leave at once');
  await wait(5); ok(writes === 1, 'and the timer after it adds nothing');
  await fire('visibilitychange', false, true);

  /* every leave is saved, even when nothing new happened */
  writes = 0; clock += 60e3; await fire('visibilitychange', true, true);
  const writes1 = writes; await fire('visibilitychange', false, true); clock += 60e3; await fire('visibilitychange', true, true);
  ok(writes1 === 1 && writes === 2, 'two leaves, two writes: ' + writes1 + ', ' + writes);
  await fire('visibilitychange', false, true);

  /* a leave that is not a leave: coming back writes nothing on its own behalf and holds nothing */
  ok(!E.leaving(), 'the app is not left holding its saves after coming back');
  writes = 0; E.save(); ok(writes === 1, 'a save right after coming back is written at once');

  /* N.schedule plans before its first wait: what it keeps is in memory before any answer from the phone */
  E.S().capPlan = {}; E.rev++; clock += 3600e3; const pr = HS.notify.schedule();
  ok(Object.keys(E.S().capPlan).length > 0, 'the reminders\u2019 plan is made before the first wait, so it is inside the leave\u2019s one write');
  await pr;

  console.log(`battery: ${pass} passed, ${fail} failed`);
  process.exit(fail ? 1 : 0);
})().catch(e => { console.log('FAIL', e && e.stack || e); process.exit(1); });
function wait(ms) { return new Promise(r => setTimeout(r, ms)); }
