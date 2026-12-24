/* loopplus.js: the daily loop after 0.18. The chest that grows to epic at five pillars, the teaser for the next story page, chapter titles, and the titles
   earned along a long streak. No browser.   Run: node prototype/test/loopplus.js */
'use strict';
const path = require('path'), fs = require('fs'), J = f => path.join(__dirname, '..', 'js', f);
const store = {}, RD = Date; let clock = new RD('2026-10-05T12:30:00').getTime();
global.Date = class extends RD { constructor(...a) { if (a.length) super(...a); else super(clock); } static now() { return clock; } };
global.window = global; global.localStorage = { getItem: k => (k in store ? store[k] : null), setItem: (k, v) => { store[k] = String(v); }, removeItem: k => { delete store[k]; } };
global.document = { addEventListener() {}, getElementById: () => null, hidden: false, createElement: () => ({ getContext: () => ({}) }), body: { classList: { add() {}, remove() {}, toggle() {} } } };
['nutri-data', 'data', 'content', 'lifts', 'joint', 'figures', 'engine', 'engine-plus', 'nutri', 'engine-v8', 'engine-insight', 'engine-whoop', 'engine-predict', 'engine-mood', 'engine-verdict', 'mobility', 'engine-coach', 'engine-next', 'story', 'engine-loop', 'chimes', 'lines', 'notify'].forEach(n => require(J(n + '.js')));
const HS = global.HS, E = HS.E;
let pass = 0, fail = 0; const ok = (c, m) => { if (c) pass++; else { fail++; console.log('FAIL', m); } };
const T = '2026-10-05', ts = (k, h) => new RD(k + 'T00:00:00').getTime() + h * 3600e3, at = (h, k) => { clock = ts(k || T, h); E.rev = (E.rev || 0) + 1; }, clone = x => JSON.parse(JSON.stringify(x));
function life(n) {
  at(12.5); const raw = { v: 5, cfg: { name: 'H', height: 166, age: 21 }, start: E.addDays(T, -n), startW: 84, days: {}, weights: {} };
  for (let i = n; i >= 1; i--) { const k = E.addDays(T, -i); raw.weights[k] = 84 - (n - i) * .05; raw.days[k] = { items: [{ name: 'Chapati', g: 120, meal: 'lunch' }], done: { lunch: true }, water: 3000, waterHit: true, weighed: true, at: {} }; }
  E._set(E.migrate(raw)); E.rev = (E.rev || 0) + 1; return E.S();
}
const T1 = E.addDays(T, 1);
/* today's lit pillars are set by the test; other days keep the real count */
const pm0 = E.pillarsMet; let PM = null; E.pillarsMet = k => (PM != null && (!k || k === E.dkey()) ? PM : pm0(k));
const events = []; ['chestUp', 'stitle'].forEach(ev => E.on(ev, x => events.push([ev, x])));

/* ---- the chest grows to epic at five pillars ---- */
let s = life(20); E.rng = () => .5; PM = 3;
const c0 = E.openChest(E.chestScore()), ca0 = c0.aura;
ok(c0.tier === 'rare' && E.chestTopUp() === null, 'three pillars open a rare chest, and nothing more is due yet');
PM = 4; ok(E.chestTopUp() === null, 'a fourth pillar is still rare');
PM = 5; const due = E.chestTopUp();
ok(due && due.from === 'rare' && due.to === 'epic' && due.score === 5, 'the fifth pillar makes the top-up due: ' + JSON.stringify(due));
ok(E.todayLine().id === 'topup' && E.todayLine().go === 'chestUp' && /epic/.test(E.todayLine().t), 'Today\u2019s one sentence offers it: ' + E.todayLine().t);
const a1 = s.aura, r = E.claimTopUp();
ok(r && r.pay >= 30 && r.pay <= 50 && s.aura === a1 + r.pay, 'claiming it pays the gap between epic and rare at one roll (30 to 50): ' + (r && r.pay));
ok(s.days[T].chest.tier === 'epic' && s.days[T].chest.was === 'rare' && s.days[T].chest.up === r.pay && s.days[T].chest.aura === ca0 + r.pay, 'the chest itself is epic now and remembers what it was');
ok(events.filter(e => e[0] === 'chestUp').length === 1, 'one chestUp event');
ok(E.chestTopUp() === null && E.claimTopUp() === null && s.aura === a1 + r.pay, 'never twice');
PM = 6; ok(E.chestTopUp() === null, 'a sixth pillar adds nothing more');
ok(E.todayLine().id !== 'topup', 'and the sentence moves on');
s.days[T].closed = true; s.days[T].score = 5; ok(E.chestTopUp() === null && s.days[T].chest.tier === 'epic', 'a day settled later keeps it');
ok(E.storyToday() && E.storyToday().i === 0 && s.story.p === 1, 'the top-up does not turn a second story page');
/* an epic chest is never topped up */
s = life(20); PM = 5; E.openChest(E.chestScore()); ok(s.days[T].chest.tier === 'epic' && E.chestTopUp() === null, 'a chest opened at five is already epic: no top-up');
s = life(20); PM = 6; E.openChest(E.chestScore()); ok(E.chestTopUp() === null, 'nor at six');
/* a common chest (bonus-less early opening is never below rare at three, but a damaged chest must not crash) */
s = life(20); PM = 5; s.days[T] = Object.assign(s.days[T] || E.day(), { chest: { tier: 'common', aura: 20 } }); ok(E.chestTopUp() === null, 'only a rare chest grows');
s.days[T].chest = 'junk'; ok(E.chestTopUp() === null && E.claimTopUp() === null, 'a damaged chest is left alone');
/* yesterday's rare chest does not grow today */
s = life(20); PM = 3; E.openChest(E.chestScore()); at(12.5, T1); PM = 5; ok(E.chestTopUp() === null, 'yesterday\u2019s chest does not grow today');
/* a clean bonus row counts, as it does when a chest is opened */
s = life(20); at(12.5); PM = 3; E.openChest(E.chestScore()); PM = 4; E.day().bonusAll = true; ok(!!E.chestTopUp(), 'four pillars and a clean bonus row count as five, as when the chest is opened');
PM = null;

/* ---- chapter titles ---- */
const CH = HS.STORY_CHAPTERS;
ok(Array.isArray(CH) && CH.length === 6 && CH.every(t => typeof t === 'string' && t.length >= 4 && t.length <= 24) && new Set(CH).size === 6, 'six chapters, each with its own title');
ok(HS.STORY.every(p => p.ch >= 1 && p.ch <= 6 && p.title === CH[p.ch - 1]), 'every page\u2019s title is its chapter\u2019s title');
ok([1, 2, 3, 4, 5, 6].every(n => HS.STORY.some(p => p.ch === n)), 'every chapter has pages');
const firsts = HS.STORY.map((p, i) => E.storyPage(i)).filter(p => p.first);
ok(firsts.length === 6 && firsts.map(p => p.chapter.n).join() === '1,2,3,4,5,6' && firsts[0].i === 0 && firsts[1].i === 10, 'the first page of each chapter is marked, page 11 opens chapter 2');
ok(E.storyPage(11).first === false && E.storyPage(11).chapter.title === 'The Raven', 'a middle page knows its chapter');
ok(E.storyChapter(0) === null && E.storyChapter(7) === null && E.storyChapter(3).title === 'The Rival', 'chapters out of range are nothing');

/* ---- the teaser for the next page ---- */
s = life(20); at(18); E.emit('chest', { tier: 'rare' });
ok(E.todayLine().id === 'story' && /^Chapter 1 begins: The First Lamp\.$/.test(E.todayLine().t), 'the first page of a chapter is offered as the chapter: ' + E.todayLine().t);
ok(E.storyTease() === null, 'no teaser before the page is read');
E.storyRead(); ok(E.storyTease() === 'Page 2 is in tomorrow\u2019s chest.', 'once read, one line for the next page: ' + E.storyTease());
s.story.p = 10; s.story.day = ''; s.story.read = ''; E.emit('chest', {});
ok(E.storyToday().i === 10 && E.todayLine().t === 'Chapter 2 begins: The Raven.', 'page 11 is offered as chapter 2');
s.story.p = 9; s.story.day = ''; s.story.read = ''; E.emit('chest', {}); ok(E.storyToday().i === 9, 'page 10');
ok(/^Page 10 of the story is in: The First Lamp\.$/.test(E.todayLine().t), 'a middle page names its chapter: ' + E.todayLine().t);
E.storyRead(); ok(E.storyTease() === 'Page 11 is in tomorrow\u2019s chest. Chapter 2 begins: The Raven.', 'the teaser names the next chapter when it changes: ' + E.storyTease());
s.story.p = 59; s.story.day = ''; s.story.read = ''; E.emit('chest', {}); E.storyRead();
ok(E.storyToday().i === 59 && E.storyTease() === null, 'no teaser after page 60');
at(18, T1); ok(E.storyTease() === null, 'nor on a day without a page');

/* ---- long-streak titles ---- */
const si0 = E.sparkInfo; let SN = 0; E.sparkInfo = () => Object.assign(si0(), { n: SN });
s = life(20); events.length = 0;
ok(Array.isArray(s.stitles) && s.stitles.length === 0, 'a new save holds no titles');
const TT = E.STREAK_TITLES;
ok(TT.map(x => x[0]).join() === '7,14,30,60,100,200,365' && new Set(TT.map(x => x[1])).size === TT.length, 'seven titles at 7, 14, 30, 60, 100, 200 and 365 days, all different');
const gear = HS.ITEMS ? HS.ITEMS.filter(i => i.slot === 'title').map(i => i.name) : [];
ok(TT.every(x => gear.indexOf(x[1]) < 0), 'none shares a name with a gear title');
SN = 6; ok(E.checkTitles().length === 0 && s.stitles.length === 0, 'six days earn nothing');
SN = 7; let got = E.checkTitles();
ok(got.length === 1 && got[0].n === 7 && got[0].t === TT[0][1] && s.stitles.length === 1 && s.stitles[0].k === T && s.stitles[0].told === false, 'day seven earns the first title: ' + JSON.stringify(got));
ok(events.length === 1 && events[0][0] === 'stitle', 'once, as one event');
ok(E.titleNew() && E.titleNew().n === 7, 'it waits to be shown');
E.titleTold(); ok(E.titleNew() === null, 'shown once');
ok(E.checkTitles().length === 0 && s.stitles.length === 1 && events.length === 1, 'checking again earns nothing twice');
SN = 31; got = E.checkTitles(); ok(got.map(x => x.n).join() === '14,30' && E.titleNew().n === 30 && E.titleNew().all.join() === '14,30', 'a jump earns every title passed, the newest is the one shown');
E.titleTold();
SN = 0; ok(E.checkTitles().length === 0 && E.titles().map(x => x.n).join() === '7,14,30', 'the streak ends: every title is kept');
SN = 8; ok(E.checkTitles().length === 0 && s.stitles.length === 3, 'a new run does not earn the seven-day title again');
SN = 365; got = E.checkTitles(); ok(got.length === 4 && E.titles().length === 7, 'a year earns them all');
/* the real path: the spark event checks */
s = life(20); SN = 14; E.emit('spark', { n: 14 }); ok(s.stitles.map(x => x.n).join() === '7,14', 'the day lighting up checks the titles');
E.sparkInfo = si0;
/* saved data */
let raw = clone(E.S()); delete raw.stitles; let m = E.migrate(raw); ok(Array.isArray(m.stitles) && m.stitles.length === 0, 'a save from before loads with no titles');
raw = clone(E.S()); raw.stitles = 'x'; ok(E.migrate(raw).stitles.length === 0, 'a damaged list is emptied');
raw = clone(E.S()); raw.stitles = [{ n: 7, k: '2026-09-01', told: true }, { n: 7, k: '2026-09-02' }, { n: 8 }, null, 5, { n: '14' }, { n: 30, k: 'bad' }, { n: 14, k: '2026-09-08', told: false }];
m = E.migrate(raw);
ok(m.stitles.map(x => x.n).join() === '7,14,30' && m.stitles[0].k === '2026-09-01' && m.stitles[2].k === '' && m.stitles[1].told === false && m.stitles[2].told === true, 'migrate keeps each known title once, sorted, and drops the rest: ' + JSON.stringify(m.stitles));
ok(E.blank().stitles && E.blank().stitles.length === 0, 'blank() has the list');
const rt = E.migrate(JSON.parse(JSON.stringify(m))); ok(JSON.stringify(rt.stitles) === JSON.stringify(m.stitles), 'a repaired list survives another load unchanged');

/* ---- the words ---- */
s = life(20);
const lines = [];
lines.push('Five pillars lit. Your chest grows to epic.', 'Five pillars turned it epic.', 'Yours for good.');
HS.STORY.forEach((p, i) => { s.story.p = i; s.story.day = ''; s.story.read = ''; E.emit('chest', {}); lines.push(E.todayLine().t); E.storyRead(); const t = E.storyTease(); if (t) lines.push(t); });
TT.forEach(x => lines.push(x[1], x[0] + '-day streak title', 'Next: ' + x[1] + ' at ' + x[0] + ' days.'));
CH.forEach(c => lines.push(c));
const BAD = /\b(fat|belly|chubby|ugly|lazy|skinny|gut|flab|body|weight|kg|kilo|diet|calorie|weight loss|lose weight|eat less|skip (a |the )?meal|starve|pain|guilt|shame)\b/i;
const bad = lines.filter(l => typeof l !== 'string' || l.length > 90 || /[\u2014\u2013]| - /.test(l) || BAD.test(l));
ok(!bad.length, 'no new line is long, has a dash, or touches the body, pain or eating less: ' + JSON.stringify(bad.slice(0, 3)));
ok(new Set(TT.map(x => x[1])).size === TT.length && new Set(CH).size === CH.length, 'no title said twice');
ok(lines.filter(l => /^Page \d+ is in/.test(l)).length === 59, 'fifty-nine teasers, one for every page but the last');
/* the screen side, read as text: the top-up goes through Today's sentence, the sheet uses the teaser and the chapter, titles show in the streak sheet */
const ui = fs.readFileSync(J('ui-loop.js'), 'utf8'), st = fs.readFileSync(J('ui-streak.js'), 'utf8');
ok(/A\.chestUp=function/.test(ui) && /E\.claimTopUp\(\)/.test(ui) && /E\.storyTease\(\)/.test(ui) && /pg\.chapter\.title/.test(ui), 'ui-loop.js draws the top-up, the teaser and the chapter header');
ok(/U\.titlesHtml/.test(st), 'the streak sheet lists the titles');
ok(/E\.on\('stitle'/.test(ui) && /U\.cele\(\{kind:'item'/.test(ui), 'a title earned in the app is celebrated through U.cele');
ok(!/The next page is in tomorrow/.test(ui), 'the fixed line that promised a page after the last one is gone');

console.log(fail ? fail + ' FAILED, ' + pass + ' passed' : 'loopplus: all ' + pass + ' passed');
process.exit(fail ? 1 : 0);
