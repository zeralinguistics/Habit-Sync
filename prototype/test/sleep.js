/* sleep.js: the sleep item. The screen log from StepsService sharpens last night's guess (and only in the right direction), tonight's bedtime follows the
   owner's own habit, and the app learns how long falling asleep takes. Made-up nights only. No browser.   Run: node prototype/test/sleep.js */
'use strict';
const path = require('path'), fs = require('fs'), J = f => path.join(__dirname, '..', 'js', f);
const store = {}, RD = Date; let clock = new RD('2026-10-05T12:30:00').getTime();
global.Date = class extends RD { constructor(...a) { if (a.length) super(...a); else super(clock); } static now() { return clock; } };
global.window = global; global.localStorage = { getItem: k => (k in store ? store[k] : null), setItem: (k, v) => { store[k] = String(v); }, removeItem: k => { delete store[k]; } };
global.document = { addEventListener() {}, getElementById: () => null, hidden: false, createElement: () => ({ getContext: () => ({}) }), body: { classList: { add() {}, remove() {}, toggle() {} } } };
['nutri-data', 'data', 'content', 'lifts', 'joint', 'figures', 'engine', 'engine-plus', 'nutri', 'engine-v8', 'engine-insight', 'engine-whoop', 'engine-move', 'engine-predict', 'engine-mood', 'engine-verdict', 'mobility', 'engine-coach', 'engine-next', 'story', 'engine-loop', 'chimes', 'lines', 'notify'].forEach(n => require(J(n + '.js')));
const HS = global.HS, E = HS.E, N = HS.notify;
let pass = 0, fail = 0; const ok = (c, m) => { if (c) pass++; else { fail++; console.log('FAIL', m); } };
const T = '2026-10-05', ts = (k, h) => new RD(k + 'T00:00:00').getTime() + h * 3600e3, at = (h, k) => { clock = ts(k || T, h); E.rev = (E.rev || 0) + 1; };
function life(n, edit) {
  at(12.5); const raw = { v: 5, cfg: { name: 'H', height: 166, age: 21 }, start: E.addDays(T, -n), startW: 84, days: {}, weights: {} };
  for (let i = n; i >= 1; i--) { const k = E.addDays(T, -i), d = { items: [{ name: 'Chapati', g: 120, meal: 'lunch' }], done: { lunch: true }, water: 3000, waterHit: true, weighed: true, at: {} }; raw.weights[k] = 84 - (n - i) * .05; if (edit) edit(d, i, k, raw); raw.days[k] = d; }
  E.screenLog(null); E._set(E.migrate(raw)); E.rev = (E.rev || 0) + 1; return E.S();
}
const Y = E.addDays(T, -1);
const g4 = g => g && { bed: g.bed, wake: g.wake, h: g.h };

/* ---- the screen log ---- */
let s = life(20); at(7 + 5 / 60, T);
let g = E.noteReturn(ts(Y, 23 + 35 / 60), Date.now());
ok(g && g.bed === 1425 && g.wake === 420 && g.h === 7.25, 'no screen log: the guess is exactly the 0.18 one ' + JSON.stringify(g4(g)));

s = life(20); at(7 + 5 / 60, T);
E.screenLog([[ts(Y, 23.5), 0], [ts(T, 3 + 10 / 60), 1], [ts(T, 3 + 14 / 60), 0], [ts(T, 6 + 40 / 60), 1]]);
g = E.noteReturn(ts(Y, 22), Date.now());
ok(g && g.bed === 1425 && g.wake === 405 && g.h === 7, 'left the app at 10 pm, screen off at 11:30 pm, a look at 3 am, on at 6:40 am: asleep 11:45 pm to 6:45 am ' + JSON.stringify(g4(g)));

s = life(20); at(7 + 5 / 60, T);
E.screenLog([[ts(Y, 21), 0], [ts(Y, 21.5), 1], [ts(Y, 21.9), 0], [ts(T, 7.5), 1]]);
g = E.noteReturn(ts(Y, 23 + 35 / 60), Date.now());
ok(g && g.bed === 1425 && g.wake === 420, 'screen events before the leave and after the return change nothing ' + JSON.stringify(g4(g)));

s = life(20); at(7 + 5 / 60, T);
E.screenLog([[ts(Y, 23.6), 0], [ts(T, 1), 1], [ts(T, 1 + 10 / 60), 0], [ts(T, 7), 1]]);
g = E.noteReturn(ts(Y, 23.5), Date.now());
ok(g && g.bed === 1425 && g.wake === 420 && g.h === 7.25, 'ten minutes on the phone at 1 am stay inside the night ' + JSON.stringify(g4(g)));

s = life(20); at(7 + 5 / 60, T);
E.screenLog([[ts(Y, 23 + 40 / 60), 0], [ts(T, 2), 1], [ts(T, 2 + 50 / 60), 0], [ts(T, 7), 1]]);
g = E.noteReturn(ts(Y, 23.5), Date.now());
ok(g && g.bed === 180 && g.wake === 420 && g.h === 4, 'fifty minutes awake at 2 am is not a glance: the night is the longer dark stretch ' + JSON.stringify(g4(g)));

s = life(20); at(7 + 5 / 60, T);
E.screenLog([[ts(Y, 22.5), 0], [ts(T, 0.5), 1], [ts(T, 0.6), 0]]);
g = E.noteReturn(ts(Y, 22.25), Date.now());
ok(g && g.bed === 1365 && g.wake === 420, 'a log that stops in the night (service killed) still gives the phone-down, and the return stays the wake ' + JSON.stringify(g4(g)));

s = life(20); at(7 + 5 / 60, T);
E.screenLog([[ts(Y, 23.6), 0], [ts(T, 1.5), 1]]);
g = E.noteReturn(ts(Y, 23.5), Date.now());
ok(g && g.bed === 1425 && g.wake === 420, 'a dark stretch under three hours is not trusted: the app\u2019s own times stay ' + JSON.stringify(g4(g)));

s = life(20); at(7 + 5 / 60, T);
ok(E.noteReturn(ts(Y, 20.5), Date.now()) === null, 'left at 8:30 pm with no log: still not a night');
E.screenLog([[ts(Y, 20.6), 0], [ts(Y, 22), 1], [ts(Y, 23), 0], [ts(T, 6.75), 1]]);
g = s.guess;
ok(g && g.k === T && g.bed === 1395 && g.wake === 405 && g.h === 7.5, 'the screen log arriving a moment later finds the night after all: off at 11 pm, on at 6:45 am ' + JSON.stringify(g4(g)));
s = life(20); at(7 + 5 / 60, T);
E.screenLog([[ts(Y, 20.6), 0], [ts(T, 6.75), 1]]);
ok(E.noteReturn(ts(Y, 20.5), Date.now()) === null && !s.guess, 'a screen that went dark at 8:36 pm is not a 9 pm phone-down either');

s = life(20); at(7 + 5 / 60, T);
g = E.noteReturn(ts(Y, 22.5), Date.now());
const g0 = g, was = g4(g);
const ch = E.screenLog([[ts(Y, 23.75), 0], [ts(T, 6.5), 1]]);
ok(ch && s.guess === g0 && g0.bed === 0 && g0.wake === 390 && g0.h === 6.5 && was.h === 8.25, 'a log that arrives after the question was made sharpens the same question: ' + JSON.stringify(was) + ' to ' + JSON.stringify(g4(g0)));
ok(E.screenLog([[ts(Y, 23.75), 0], [ts(T, 6.5), 1]]) === false && E.noteReturn(ts(Y, 22.5), Date.now()) === g0, 'the same log again changes nothing');
ok(g0.bed + 1440 > 1350 + 15 && g0.wake <= 420 && g0.h < was.h, 'only the right way: bed later than the leave allows, wake no later than the return, the night shorter');

s = life(20); at(7 + 5 / 60, T);
g = E.noteReturn(ts(Y, 23), Date.now()); E.answerGuess('no');
E.screenLog([[ts(Y, 23.75), 0], [ts(T, 6.5), 1]]);
ok(s.guess && s.guess.no && s.guess.bed === 1395 && !E.sleepGuess(), 'a question already answered no is not asked again by the log');

s = life(20); at(7 + 5 / 60, T);
g = E.noteReturn(ts(Y, 23), Date.now());
E.screenLog([[ts(T, 4), 0], [ts(T, 7), 1]]);
ok(!s.guess && !E.sleepGuess(), 'a log that shows a night under three hours takes the unanswered question back');

s = life(20); at(7 + 5 / 60, T);
ok(E.screenLog('x') === false && E.screenLog([[NaN, 1], [5, 'on'], null, [ts(Y, 23), 2]]) === false, 'a damaged log is ignored');
g = E.noteReturn(ts(Y, 23 + 35 / 60), Date.now());
ok(g && g.bed === 1425, 'and the guess is the plain one');

/* ---- bedtime from the owner's habit ---- */
s = life(30, (d, i) => { if (i <= 12) { d.sleep = 7.5; d.bed = 1350; d.wake = 420; } }); at(12.5);
let t = E.tonight();
ok(t.wake === 420 && t.bed === 1350 && t.src === 'habit' && t.usual === 1350, 'usually asleep at 10:30 pm and up at 7: tonight is 10:30 pm, not 11:20 pm ' + E.clock(t.bed) + ' ' + t.src);
ok(t.h === 8.5 && t.need >= 7.5, 'and it says what that gives: ' + t.h + ' h');
let b1 = E.bedFor(7.5, 420);
ok(b1.bed === 1350 && b1.h === 8.5, 'tomorrow\u2019s reminder uses the same bedtime');
s.remind.smart = true; let bl = N.ahead().filter(x => x.slot === 'bed');
ok(bl.length === 2 && bl.every(x => /10:30 pm/.test(x.body)) && bl[1].body === 'Asleep by 10:30 pm gives you 8.5 hours.' && bl[0].min === 1320, 'the bedtime reminders agree: ' + bl.map(x => x.body).join(' | '));
ok(/^In bed by 10:30 pm/.test(E.sleepPage().line) || E.sleepPage().tonight.bed === 1350, 'Your nights reads the same bedtime');

s = life(30, (d, i) => { if (i <= 12) { d.sleep = 6.5; d.bed = i % 2 ? 20 : 40; d.wake = 420; } }); at(12.5);
t = E.tonight();
ok(t.usual === 1470 && t.src === 'rule' && t.bed <= 1400, 'a habit of 12:30 am still gets the bedtime that gives enough sleep before 7 am: ' + E.clock(t.bed) + ' (usual ' + E.clock(t.usual) + ')');

s = life(30, (d, i) => { if (i <= 12) { d.sleep = 8; d.bed = i % 3 === 0 ? 1430 : i % 3 === 1 ? 10 : 1420; d.wake = 450; } }); at(12.5);
ok(E.usualBed().min === 1430, 'bedtimes either side of midnight are counted on from noon: ' + E.clock(E.usualBed().min));

s = life(30, (d, i) => { if (i <= 4) { d.sleep = 7.5; d.bed = 1320; d.wake = 420; } }); at(12.5);
t = E.tonight();
ok(E.usualBed() === null && t.src === 'rule' && t.bed === 1400, 'four nights are not a habit yet: the old rule stays ' + E.clock(t.bed));
s = life(30, (d, i) => { if (i <= 12) { d.bed = 1320; d.wake = 420; } }); at(12.5);
ok(E.usualBed() === null, 'a bedtime without a known night does not count');
s = life(30, (d, i) => { if (i <= 12) { d.sleep = 9; d.bed = 1140; d.wake = 420; } }); at(12.5);
ok(E.usualBed().min === 1260 && E.tonight().bed === 1260, 'a 7 pm habit is kept to 9 pm at the earliest');
s = life(30, (d, i) => { if (i <= 12) { d.sleep = 7.5; d.bed = 'x'; } }); at(12.5);
ok(E.usualBed() === null && E.tonight().bed === 1400, 'damaged bedtimes are skipped');

/* ---- how long falling asleep takes ---- */
s = life(20); at(12.5);
ok(E.sleepLag() === 15, 'nothing learned yet: a quarter of an hour');
const night = (k, leave, sb, h) => { at(7 + 5 / 60, k); const d = E.day(); if (sb != null) { d.hSleep = h || 7; d.bed = sb; } return E.noteReturn(ts(E.addDays(k, -1), leave), Date.now()); };
for (let i = 6; i >= 3; i--) night(E.addDays(T, -i), 23, 1410);
ok(s.latency.s.length === 4 && s.latency.s.every(x => x[1] === 30) && E.sleepLag() === 15, 'four of Samsung\u2019s nights with sleep half an hour after the phone went down: not yet enough ' + JSON.stringify(s.latency.s));
night(E.addDays(T, -2), 23, 1410);
ok(E.sleepLag() === 30, 'the fifth teaches it: thirty minutes ' + E.sleepLag());
night(E.addDays(T, -1), 22.5, 50);
ok(s.latency.s.length === 5, 'a gap of 140 minutes is left out (a late film, the watch off)');
at(7 + 5 / 60, T); E.day(); g = E.noteReturn(ts(Y, 23), Date.now());
ok(g && g.bed === 1410 && g.h === 7.5, 'the next guess uses it: phone down at 11 pm, asleep at 11:30 pm ' + JSON.stringify(g4(g)));
ok(s.latency.dn[T] && s.latency.dn[T].m === 1380 && s.latency.dn[T].gh === 7.5, 'the night\u2019s phone-down is kept for later');
E.answerGuess('yes');
ok(s.latency.s.length === 5 && !s.latency.s.some(x => x[0] === T), 'a guess taken as it was teaches nothing');
s.days[T].hSleep = 6.5; s.days[T].bed = 1425; E.sleepLearn();
ok(s.latency.s.some(x => x[0] === T && x[1] === 45), 'Samsung\u2019s night arriving later is a sample: 45 minutes');

s = life(20); at(7 + 5 / 60, T);
g = E.noteReturn(ts(Y, 23), Date.now());
ok(g && g.h === 7.75 && g.bed === 1395, 'a plain guess: 11:15 pm to 7 am');
E.answerGuess(7);
ok(s.latency.s.length === 1 && s.latency.s[0][0] === T && s.latency.s[0][1] === 60, 'the owner says seven hours: asleep at midnight, an hour after the phone went down ' + JSON.stringify(s.latency.s));
s = life(20); at(7 + 5 / 60, T);
g = E.noteReturn(ts(Y, 23), Date.now()); E.answerGuess('no'); E.logSleep(7.5);
ok(s.latency.s.length === 1 && s.latency.s[0][1] === 30, 'set the hours in the sleep sheet: the same lesson ' + JSON.stringify(s.latency.s));

s = life(20);
s.latency.s = [['2026-09-20', 30], ['2026-09-21', 25], ['2026-09-22', 35], ['2026-09-23', 30], ['2026-09-24', 110], ['2026-09-25', 0]];
ok(E.sleepLag() === 30, 'one long night and one instant one do not move the middle: ' + E.sleepLag());
s.latency.s = [['2026-09-20', 100], ['2026-09-21', 95], ['2026-09-22', 110], ['2026-09-23', 90], ['2026-09-24', 120]];
ok(E.sleepLag() === 60, 'never more than an hour: ' + E.sleepLag());
s.latency.s = s.latency.s.concat([['2026-09-25', 30], ['2026-09-26', 30], ['2026-09-27', 30], ['2026-09-28', 30], ['2026-09-29', 30], ['2026-09-30', 30], ['2026-10-01', 30], ['2026-10-02', 30], ['2026-10-03', 30], ['2026-10-04', 30]]).slice(-14);
ok(E.sleepLag() === 30, 'the last fourteen nights count, so a habit can change');

/* ---- damaged saves ---- */
const base = { v: 5, cfg: {}, days: {}, weights: {} };
let m = E.migrate(Object.assign({}, base, { latency: 'x' }));
ok(m.latency && Array.isArray(m.latency.s) && !m.latency.s.length && typeof m.latency.dn === 'object', 'a damaged record becomes an empty one');
m = E.migrate(Object.assign({}, base, { latency: { s: [['2026-10-01', 'a'], ['2026-10-01', 500], ['bad', 10], ['2026-10-02', 20], 7, ['2026-10-03', -5]], dn: { bad: { m: 1, w: 1 }, '2026-10-02': { m: 5000, w: 1 }, '2026-10-03': { m: 1380, w: 420, gh: 99, gb: 'z' }, '2026-10-04': null } } }));
ok(JSON.stringify(m.latency.s) === '[["2026-10-02",20]]', 'only sound samples stay ' + JSON.stringify(m.latency.s));
ok(JSON.stringify(m.latency.dn) === '{"2026-10-03":{"m":1380,"w":420,"gh":null,"gb":null}}', 'only sound nights stay ' + JSON.stringify(m.latency.dn));
m = E.migrate(Object.assign({}, base));
ok(JSON.stringify(m.latency) === '{"s":[],"dn":{}}', 'an older save gets an empty record');
const dn = {}; for (let i = 0; i < 12; i++) dn[E.addDays(T, -i)] = { m: 1380, w: 420 };
ok(Object.keys(E.migrate(Object.assign({}, base, { latency: { s: [], dn: dn } })).latency.dn).length === 7, 'a week of nights is kept at most');
E._set(E.migrate(Object.assign({}, base, { latency: { s: 'x', dn: [] } }))); at(12.5);
ok(E.sleepLag() === 15 && E.sleepLearn() === false, 'and the app runs on it');

/* ---- Android: the screen log is kept by the service and handed over with the steps ---- */
const A = p => fs.readFileSync(path.join(__dirname, '..', '..', 'app', 'android', 'app', 'src', 'main', 'java', 'app', 'habitsync', 'hunter', p), 'utf8');
const svc = A('StepsService.java'), plug = A('HabitWidgetPlugin.java'), hj = fs.readFileSync(J('health.js'), 'utf8');
ok(/noteScreen\(getApplicationContext\(\), on, System\.currentTimeMillis\(\)\)/.test(svc) && /addAction\(Intent\.ACTION_SCREEN_OFF\)/.test(svc) && /unregisterReceiver\(screen\)/.test(svc), 'the service logs screen on and off with its receiver, and lets it go in onDestroy');
ok(/SCREEN_KEEP = 72L \* 3600000L/.test(svc) && /SCREEN_MAX = 300/.test(svc) && /WidgetData\.sp\(c\)/.test(svc), 'three days, 300 entries at most, in the shared preferences the service already uses');
ok(/r\.put\("screen", WidgetData\.sp\(getContext\(\)\)\.getString\(StepsService\.SCREEN, "\[\]"\)\)/.test(plug), 'steps() hands the log over');
ok(/screenOf\(r\)/.test(hj) && /E\.screenLog/.test(hj) && /E\.sleepLearn/.test(hj), 'health.js passes it on and learns after a Samsung sync');

console.log(pass + ' passed, ' + fail + ' failed');
process.exit(fail ? 1 : 0);
