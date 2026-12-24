/* remind.js: reminders with three angles, late lines, and times that follow when the phone is usually picked up. No browser.
   Run: node prototype/test/remind.js */
'use strict';
const path = require('path'), J = f => path.join(__dirname, '..', 'js', f);
const store = {}, RD = Date; let clock = new RD('2026-10-05T12:30:00').getTime();
global.Date = class extends RD { constructor(...a) { if (a.length) super(...a); else super(clock); } static now() { return clock; } };
global.window = global; global.localStorage = { getItem: k => (k in store ? store[k] : null), setItem: (k, v) => { store[k] = String(v); }, removeItem: k => { delete store[k]; } };
global.document = { addEventListener() {}, getElementById: () => null, hidden: false, createElement: () => ({ getContext: () => ({}) }), body: { classList: { add() {}, remove() {}, toggle() {} } } };
['nutri-data', 'data', 'content', 'lifts', 'joint', 'figures', 'engine', 'engine-plus', 'nutri', 'engine-v8', 'engine-insight', 'engine-whoop', 'engine-predict', 'engine-mood', 'engine-verdict', 'mobility', 'engine-coach', 'engine-next', 'story', 'engine-loop', 'chimes', 'lines', 'notify'].forEach(n => require(J(n + '.js')));
const HS = global.HS, E = HS.E, N = HS.notify;
let pass = 0, fail = 0; const ok = (c, m) => { if (c) pass++; else { fail++; console.log('FAIL', m); } };
const T = '2026-10-05', ts = (k, h) => new RD(k + 'T00:00:00').getTime() + h * 3600e3, at = (h, k) => { clock = ts(k || T, h); E.rev = (E.rev || 0) + 1; }, clone = x => JSON.parse(JSON.stringify(x));
function life(n, edit) {
  at(12.5); const raw = { v: 5, cfg: { name: 'H', height: 166, age: 21 }, start: E.addDays(T, -n), startW: 84, days: {}, weights: {} };
  for (let i = n; i >= 1; i--) { const k = E.addDays(T, -i), d = { items: [{ name: 'Chapati', g: 120, meal: 'lunch' }], done: { lunch: true }, water: 3000, waterHit: true, weighed: true, at: {} }; raw.weights[k] = 84 - (n - i) * .05; if (edit) edit(d, i, k, raw); raw.days[k] = d; }
  E._set(E.migrate(raw)); E.rev = (E.rev || 0) + 1; return E.S();
}
const plantOpens = (s, halves, days) => { s.opens = {}; for (let i = 1; i <= (days || 14); i++) s.opens[E.addDays(T, -i)] = halves.slice(); E.rev++; };
const TONES = ['nice', 'playful', 'savage'], KINDS = ['weigh', 'breakfast', 'lunch', 'dinner', 'rehab', 'gym', 'spark', 'clear', 'water', 'midwater', 'bed', 'morning'];
const G = HS.LINES_ANGLE.game, angle = l => /\?/.test(l) ? 2 : G.test(l) ? 1 : 0;
/* the same scans as test/loop.js */
const banned = (x, l) => l.length > 90 || /[\u2014\u2013]| - /.test(l) || /\b(fat|belly|chubby|ugly|lazy|skinny|gut|flab|weight loss|lose weight|eat less|skip (a |the )?meal|starve)\b/i.test(l) || (/\{[st]\}/.test(l) && x !== 'spark') || /set as you go|each set|close button|close the day|midnight|ends quietly|lose it|story you tell|ate air|sees everything|starts again|extension|bell has rung|window is open/i.test(l);

/* ---- three angles ---- */
ok(HS.LINES_ANGLE.names.join() === 'step,hunter,question', 'the angles are named in lines.js');
const wrong = [];
KINDS.forEach(x => TONES.forEach(t => { const a = HS.LINES[x][t]; if (a.length !== 11) wrong.push([x, t, 'count ' + a.length]); a.forEach((l, i) => { if (angle(l) !== i % 3) wrong.push([x, t, i, l]); }); }));
ok(!wrong.length, 'every kind and tone keeps eleven lines, and line i has angle i%3 (0 step, 1 hunter, 2 question): ' + JSON.stringify(wrong.slice(0, 3)));
ok(KINDS.every(x => TONES.every(t => [0, 1, 2].every(w => HS.LINES[x][t].filter((_, i) => i % 3 === w).length >= 3))), 'each angle has at least three lines to rotate through');
let byWord = true; ['lunch', 'rehab', 'gym', 'water'].forEach(x => TONES.forEach(t => [0, 1, 2].forEach(w => { for (let d = 0; d < 9; d++) { const l = N.line(x, t, 1, E.addDays(T, d), { word: w }); if (angle(l) !== w) byWord = false; } })));
ok(byWord, 'the learner\u2019s wording w always speaks with angle w, day after day');

/* ---- late lines ---- */
const LATE = HS.LINES_LATE, LS = ['weigh', 'breakfast', 'lunch', 'dinner', 'rehab', 'gym', 'water', 'midwater', 'spark', 'clear'];
ok(LS.every(x => Array.isArray(LATE[x]) && LATE[x].length >= 6 && LATE[x].every((l, i) => angle(l) === i % 3)), 'every reminder that can ring late has at least six late lines, in the same three angles');
const lateBad = []; LS.forEach(x => LATE[x].forEach(l => { if (banned('late', l) || /\{[nst]\}/.test(l) || /\b(miss(ed)?|lose|lost|break|broken|ends?|gone|danger|last chance|too late|should have|again\?)\b/i.test(l)) lateBad.push([x, l]); }));
ok(!lateBad.length, 'late lines pass the loop.js scans, carry no count, and claim no streak in danger or anything missed: ' + JSON.stringify(lateBad.slice(0, 3)));
const every = []; KINDS.forEach(x => TONES.forEach(t => HS.LINES[x][t].forEach(l => every.push(l)))); LS.forEach(x => LATE[x].forEach(l => every.push(l)));
ok(new Set(every).size === every.length, 'no line is said twice, late lines included');

let s = life(20, d => { d.at = { lunch: 780 }; }); at(6);
ok(E.usualTime('lunch') && E.usualTime('lunch').min === 780, 'usual lunch at 1 pm');
ok(!N.isLate('lunch', 805) && !N.isLate('lunch', 825) && N.isLate('lunch', 830), 'a lunch reminder is late only more than 45 minutes after the usual lunch');
ok(!N.isLate('weigh', 520) && N.isLate('weigh', 530), 'with no usual time, late means 45 minutes after the standard time (8:00)');
ok(!N.isLate('bed', 1400) && !N.isLate('morning', 700), 'the look-ahead reminders have no late lines');
ok(LATE.lunch.includes(N.line('lunch', 'savage', 0, T, { word: 2 }, true)) && angle(N.line('lunch', 'savage', 0, T, { word: 2 }, true)) === 2, 'late, the line comes from the late bank with the learner\u2019s angle');
ok(HS.LINES.lunch.savage.includes(N.line('lunch', 'savage', 0, T, { word: 2 }, false)), 'on time it stays the usual bank');
ok(LATE.spark.includes(N.line('spark', 'nice', 3, E.addDays(T, 3), null, true)), 'a late streak line works on later days too (no count needed)');

const sent = [];
HS.native = { native: () => true, plugin: () => ({ checkPermissions: async () => ({ display: 'granted' }), createChannel: async () => {}, deleteChannel: async () => {}, registerActionTypes: async () => {}, schedule: async x => { sent.push(...x.notifications); }, getPending: async () => ({ notifications: [] }), cancel: async () => {}, addListener: () => ({}) }) };
const mins = n => { const d = new Date(n.schedule.at); return d.getHours() * 60 + d.getMinutes(); };
/* the four-a-day choice (tested in loop.js) is set aside here, so every reminder this file looks at is in the plan */
const CHOOSE = E.nudgeChoose;
const plan = async (setup, hour, cap) => { sent.length = 0; N.disable(); at(hour == null ? 5.5 : hour); if (setup) setup(); s.capPlan = {}; s.nud = { plan: {}, log: [] }; E.nudgeChoose = cap ? CHOOSE : null; await N.schedule(); E.nudgeChoose = CHOOSE; return sent; };

(async () => {
  /* a hand-set late dinner speaks with a late line; the usual ones do not */
  s = life(20, d => { d.at = { dinner: 1200, lunch: 780 }; d.done.dinner = true; }); s.remind = { on: true, dinner: '22:00', own: { dinner: true } };
  await plan();
  const dn = sent.filter(n => n.extra.slot === 'dinner');
  ok(dn.length && dn.every(n => mins(n) === 1320 && LATE.dinner.includes(n.body)), 'dinner set by hand to 10 pm, two hours after the usual 8 pm, rings with a late line: ' + (dn[0] && dn[0].body));
  const ln = sent.filter(n => n.extra.slot === 'lunch');
  ok(ln.length && ln.every(n => !LATE.lunch.includes(n.body)), 'lunch at its usual time does not');
  /* a pain day: rehab stays in the gentlest words even when late */
  s = life(20); s.remind = { on: true, rehab: '22:00', own: { rehab: true } }; s.cfg.roast = 'savage';
  await plan(() => { s.days[T] = Object.assign(s.days[T] || {}, { workout: 'pain' }); });
  const rh = sent.filter(n => n.extra.slot === 'rehab' && n.extra.k === T);
  ok(rh.length && rh.every(n => HS.LINES.rehab.nice.includes(n.body)), 'on a pain day a late rehab reminder still speaks gently: ' + (rh[0] && rh[0].body));
  s.cfg.roast = 'nice';

  /* ---- when the phone is usually picked up ---- */
  s = life(20); at(9);
  const before = JSON.stringify(s.opens);
  ok(E.noteOpen(ts(T, 9 + 10 / 60)) && s.opens[T].join() === '18', 'opening the app at 9:10 notes the half hour 18 for today');
  ok(!E.noteOpen(ts(T, 9 + 20 / 60)) && s.opens[T].length === 1, 'a second open in the same half hour counts once');
  E.noteOpen(ts(T, 23.75)); ok(s.opens[T].join() === '18,47', 'a late open goes into its own half hour: ' + s.opens[T]);
  s.opens['2026-08-01'] = [10]; E.noteOpen(ts(T, 10)); ok(!s.opens['2026-08-01'], 'opens older than four weeks are dropped');
  ok(before !== JSON.stringify(s.opens) && JSON.parse(store[E.KEY]).opens[T], 'and they are saved');
  at(2, E.addDays(T, 1)); E.noteOpen(Date.now()); ok(s.opens[T].includes(4), 'at 2 am the open still belongs to the day before (the day ends at 5 am)'); at(9);

  /* no data, too little data: nothing moves */
  s = life(20); at(5.5);
  ok(N.phoneTime('lunch', 780) === null, 'no opens noted: lunch stays');
  plantOpens(s, [25], 9); ok(N.phoneTime('lunch', 780) === null, 'nine days are not enough');
  plantOpens(s, [25], 10); ok(N.phoneTime('lunch', 780) === 750, 'ten days with the app opened at 12:30 to 1 pm: lunch moves from 1 pm to 12:30');
  s.opens[T] = [25, 25]; s.opens = { [T]: [24] }; ok(N.phoneTime('lunch', 780) === null, 'today itself is not counted');
  plantOpens(s, [26], 14); ok(N.phoneTime('lunch', 780) === 780, 'already in a usual half hour it stays where it is');
  plantOpens(s, [24], 14); ok(N.phoneTime('lunch', 780) === null, 'an hour earlier is further than 45 minutes: no move');
  plantOpens(s, [25, 27], 14); ok(N.phoneTime('lunch', 780) === 750 || N.phoneTime('lunch', 780) === 810, 'the nearest usual half hour wins');
  plantOpens(s, [27], 14); ok(N.phoneTime('lunch', 780) === 810, 'later works too (1:30 pm)');
  { plantOpens(s, [], 14); for (let i = 1; i <= 14; i++) s.opens[E.addDays(T, -i)] = i <= 4 ? [25] : [10]; ok(N.phoneTime('lunch', 780) === null, 'four days in fourteen is not a habit'); }
  /* the limits */
  plantOpens(s, [43], 14); ok(N.phoneTime('spark', 1260) === null, 'the streak reminder (9 pm) never moves past the next one (9:30 pm)');
  plantOpens(s, [44], 14); ok(N.phoneTime('clear', 1290) === 1320, 'the last one of the day may move to 10 pm');
  plantOpens(s, [45], 14); ok(N.phoneTime('clear', 1305) === null, 'but never into the night (10:30 pm on)');
  plantOpens(s, [11], 14); ok(N.phoneTime('weigh', 365) === null, 'nor before 6 am');
  { const o = N.SENSE.lunch.slice(); N.SENSE.lunch[0] = 760; plantOpens(s, [25], 14); ok(N.phoneTime('lunch', 780) === null, 'nor before the habit makes sense'); N.SENSE.lunch = o; }
  { plantOpens(s, [25], 14); s.remind.smart = false; ok(N.phoneTime('lunch', 780) === null, 'reminders that do not follow the routine do not follow the phone either'); delete s.remind.smart; }
  /* a time that follows the owner's own hours keeps its point */
  s = life(20, d => { d.at = { lunch: 780, start: 1080 }; }); at(5.5);
  ok(N.timeOf('lunch').src === 'usual' && N.timeOf('lunch').t === '13:25', 'usual lunch at 1 pm: its reminder rings at 1:25 pm, to catch a late day');
  plantOpens(s, [25], 14); ok(N.phoneTime('lunch', 805, 'usual') === null, 'it never moves earlier, before the usual lunch');
  plantOpens(s, [28], 14); ok(N.phoneTime('lunch', 805, 'usual') === 840 && N.isLate('lunch', 840), 'it may move later, to 2 pm, and then speaks as a late reminder');
  plantOpens(s, [36], 14); ok(N.phoneTime('gym', 1070, 'usual') === null, 'the session reminder (10 minutes before the usual start) never moves past the start');
  s = life(20, d => { d.at = { start: 1100 }; }); at(5.5); plantOpens(s, [35], 14); ok(N.timeOf('gym').t === '18:10' && N.phoneTime('gym', 1090, 'usual') === 1050, 'but may come a little earlier (usual start 6:20 pm: from 6:10 to 5:30 pm)');
  ok(N.phoneTime('lunch', 780, 'own') === null, 'a time set by hand is never moved');
  /* in the plan */
  s = life(20); s.remind = { on: true }; plantOpens(s, [25], 14);
  await plan(() => plantOpens(s, [25], 14));
  let lu = sent.filter(n => n.extra.slot === 'lunch');
  ok(lu.length && lu.every(n => mins(n) === 750), 'the scheduled lunch reminders ring at 12:30: ' + lu.map(mins));
  ok(s.nud.plan[T] && s.nud.plan[T].lunch && s.nud.plan[T].lunch[0] === 750 && s.nud.plan[T].lunch[1] === 0, 'the learner keeps it as its plain time try (the phone replaces the -25/+25 tries)');
  s.remind = { on: true, lunch: '13:00', own: { lunch: true } };
  await plan(() => plantOpens(s, [25], 14)); lu = sent.filter(n => n.extra.slot === 'lunch');
  ok(lu.length && lu.every(n => mins(n) === 780), 'a time set by hand never moves');
  s.remind = { on: true }; s.opens = {};
  await plan(null, null, true); ok(Object.values(sent.reduce((a, n) => { a[n.extra.k] = (a[n.extra.k] || 0) + 1; return a; }, {})).every(v => v <= 6), 'with the four-a-day choice back the cap still holds');
  await plan(); lu = sent.filter(n => n.extra.slot === 'lunch');
  ok(lu.length && lu.every(n => mins(n) === 780 + E.nudgePick('lunch', n.extra.k, false, 3).shift), 'with no data the times are what they were');
  ok(sent.every(n => !/\{[nst]\}/.test(n.body)), 'every body is filled in');

  /* ---- saves ---- */
  const o = clone(E.S()); delete o.opens; ok(JSON.stringify(E.migrate(o).opens) === '{}', 'a save from before has no opens and loads');
  [5, 'x', [], null, { nope: [1] }, { [T]: 'a' }].forEach(v => ok(JSON.stringify(E.migrate(Object.assign(clone(E.S()), { opens: v })).opens) === '{}', 'damaged opens are repaired to nothing: ' + JSON.stringify(v)));
  const m = E.migrate(Object.assign(clone(E.S()), { opens: { [T]: [3, 3, 99, -1, 'a', 2.5, 47, 0], '2026-10-01': [] } })).opens;
  ok(JSON.stringify(m) === JSON.stringify({ [T]: [0, 3, 47] }), 'only whole half hours 0 to 47, each once: ' + JSON.stringify(m));
  const many = {}; for (let i = 0; i < 40; i++) many[E.addDays(T, -i)] = [20]; ok(Object.keys(E.migrate(Object.assign(clone(E.S()), { opens: many })).opens).length === 28, 'at most 28 days are kept');
  ok(JSON.stringify(E.blank().opens) === '{}', 'a new save starts with none');
  console.log(pass + ' passed, ' + fail + ' failed'); process.exit(fail ? 1 : 0);
})();
