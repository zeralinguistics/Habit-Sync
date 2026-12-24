/* css.js: the clean-up. No style is kept for a class that nothing in the app, the Android shell or the tests ever sets; the 0.18 sheet uses the shared colour
   tokens instead of fixed colours; every var(--x) has a definition; and the sleep guess is one tap whose undo ("Change") takes the night back again.
   No browser.   Run: node prototype/test/css.js */
'use strict';
const fs = require('fs'), path = require('path'), R = path.join(__dirname, '..'), ROOT = path.join(R, '..'), J = f => path.join(R, 'js', f);
let pass = 0, fail = 0; const ok = (c, m) => { if (c) pass++; else { fail++; console.log('FAIL', m); } };

/* ---- the code that can set a class: every script (not the generated pictures and tables), the page, the service worker, the tests, the Android shell ---- */
function walk(d, out = []) { if (!fs.existsSync(d)) return out; for (const f of fs.readdirSync(d)) { const p = path.join(d, f), s = fs.statSync(p); if (s.isDirectory()) { if (!/^(node_modules|build|\.gradle)$/.test(f)) walk(p, out); } else if (/\.(js|html|java|xml|json|py|kt)$/.test(f)) out.push(p); } return out; }
const GENERATED = /hero3d|foods-world|hunter3d|knight-data|knight-idle|nutri-data/;
const files = [...walk(path.join(R, 'js')), path.join(R, 'index.html'), path.join(R, 'sw.js'), ...walk(path.join(R, 'test')), ...walk(path.join(ROOT, 'app'))]
  .filter(f => !GENERATED.test(f) && !/[\\/]www[\\/]/.test(f) && path.basename(f) !== 'css.js');
const code = files.map(f => fs.readFileSync(f, 'utf8')).join('\n');
/* classes that are put together from a prefix and a value, so their full name is written nowhere */
const DYNAMIC = [
  /^k-/,       /* 'ovb k-'+c.kind (ui-core.js, celebrations), class="move k-${mv.id}" and "td-go k-${mv.id}" (the next move), "k-${c.id}" (nudge kinds, ui-brand.js) */
  /^f-/,       /* '<svg class="flame f-'+t (ui-core.js, the flame's temperature) */
  /^tier-/,    /* 'chest tier-'+c.tier (ui-home.js, the chest's tier) */
  /^tod-/,     /* "td tod-${tod}" (ui-today.js, the hour on Today) */
  /^wshow-/,   /* "wshow-${k}" (ui-forge.js, the widget previews) */
  /^t[A-Z]$/,  /* "tt t${t}" (ui-session.js, a lift's tier letter) */
];
const seen = {};
const used = c => c in seen ? seen[c] : (seen[c] = DYNAMIC.some(r => r.test(c)) || new RegExp('(^|[^\\w-])' + c.replace(/-/g, '\\-') + '(?![\\w-])').test(code));
const top = s => { let o = '', dp = 0; for (const ch of s) { if (ch === '(') dp++; else if (ch === ')') dp--; else if (!dp) o += ch; } return [...o.matchAll(/\.([a-zA-Z_][\w-]*)/g)].map(m => m[1]); };
const split = s => { const out = []; let dp = 0, cur = ''; for (const ch of s) { if (ch === '(' || ch === '[') dp++; if (ch === ')' || ch === ']') dp--; if (ch === ',' && !dp) { out.push(cur); cur = ''; } else cur += ch; } out.push(cur); return out; };
/* every plain rule, also inside @media and @supports; keyframes and font faces are not selectors */
function rules(t, out = []) {
  let i = 0;
  while (i < t.length) {
    const ob = t.indexOf('{', i); if (ob < 0) break;
    let dp = 1, j = ob + 1; while (dp && j < t.length) { if (t[j] === '{') dp++; else if (t[j] === '}') dp--; j++; }
    const pre = t.slice(i, ob).trim(), body = t.slice(ob + 1, j - 1);
    if (pre.startsWith('@')) { if (!/^@(-webkit-)?keyframes|^@font-face/.test(pre)) rules(body, out); } else out.push(pre);
    i = j;
  }
  return out;
}
const CSS = fs.readdirSync(path.join(R, 'css')).filter(f => f.endsWith('.css') && f !== 'fonts.css');
const text = {}; CSS.forEach(f => { text[f] = fs.readFileSync(path.join(R, 'css', f), 'utf8').replace(/\/\*[\s\S]*?\*\//g, ''); });
const dead = [];
CSS.forEach(f => rules(text[f]).forEach(sel => split(sel).forEach(part => { const d = top(part).filter(c => !used(c)); if (d.length) dead.push(f + ': ' + part.trim() + ' (.' + d.join(', .') + ')'); })));
ok(!dead.length, 'no style for a class nothing sets (' + dead.length + '): ' + dead.slice(0, 12).join('; '));
ok(!used('surely-not-a-class-x9') && used('td-say') && used('holdstill') && used('k-anything'), 'the dead-style check itself tells a used class from an unused one');
const size = CSS.reduce((a, f) => a + fs.statSync(path.join(R, 'css', f)).size, 0);
ok(size < 250000, 'the stylesheets (without the fonts) stay small: ' + size + ' bytes');

/* ---- shared colours ---- */
const v18 = text['v18.css'];
const raw = v18.split('\n').filter(l => /#[0-9a-fA-F]{3,8}\b/.test(l.replace(/--[\w-]+\s*:\s*#[0-9a-fA-F]{3,8}\b/g, '')));
ok(!raw.length, 'v18.css has no fixed hex colour outside a token: ' + raw.join(' | '));
ok(!/rgba\((180,140,255|123,224,168|255,213,138),/.test(v18), 'v18.css takes its lilac, mint and sun shades from the shared r,g,b tokens');
const defined = new Set();
CSS.concat('fonts.css').forEach(f => { for (const m of fs.readFileSync(path.join(R, 'css', f), 'utf8').matchAll(/(--[\w-]+)\s*:/g)) defined.add(m[1]); });
for (const m of code.matchAll(/setProperty\(\s*['"](--[\w-]+)['"]/g)) defined.add(m[1]);
for (const m of code.matchAll(/(--[\w-]+)\s*:/g)) defined.add(m[1]);   /* style="--i:3" and the like, written by the screens */
const undef = new Set(); CSS.forEach(f => { for (const m of text[f].matchAll(/var\(\s*(--[\w-]+)\s*([,)])/g)) if (m[2] === ')' && !defined.has(m[1])) undef.add(f + ' ' + m[1]); });
ok(!undef.size, 'every var(--x) without a fallback is defined somewhere: ' + [...undef].join(', '));
const app = fs.readFileSync(path.join(R, 'css', 'app.css'), 'utf8'), rootBlock = app.slice(app.indexOf(':root{'), app.indexOf('}', app.indexOf(':root{')));
const TOK = { '--mint': '#7be0a8', '--sun': '#ffd58a', '--lilac': '#b48cff', '--nt-text': '#e8defc', '--nt-label': '#a99bd6', '--nt-dim': '#8b83ad', '--mint-r': '123,224,168', '--lilac-r': '180,140,255', '--sun-r': '255,213,138' };
ok(Object.keys(TOK).every(k => rootBlock.includes(k + ':' + TOK[k] + ';')), 'the night palette sits in :root with the very values it replaced (nothing looks different)');
const themes = fs.readFileSync(J('fx.js'), 'utf8');
ok(!/--(mint|sun|lilac|nt-)/.test(themes), 'the night palette is fixed: no realm theme changes it');

/* ---- the sleep guess: one tap, and "Change" takes it back ---- */
const store = {}, RD = Date; let clock = new RD('2026-10-05T12:30:00').getTime();
global.Date = class extends RD { constructor(...a) { if (a.length) super(...a); else super(clock); } static now() { return clock; } };
global.window = global; global.localStorage = { getItem: k => (k in store ? store[k] : null), setItem: (k, v) => { store[k] = String(v); }, removeItem: k => { delete store[k]; } };
global.document = { addEventListener() {}, getElementById: () => null, querySelectorAll: () => [], hidden: false, createElement: () => ({ getContext: () => ({}) }), body: { classList: { add() {}, remove() {}, toggle() {} } } };
['nutri-data', 'data', 'content', 'lifts', 'joint', 'figures', 'engine', 'engine-plus', 'nutri', 'engine-v8', 'engine-insight', 'engine-whoop', 'engine-predict', 'engine-mood', 'engine-verdict', 'mobility', 'engine-coach', 'engine-next', 'story', 'engine-loop'].forEach(n => require(J(n + '.js')));
const HS = global.HS, E = HS.E;
const T = '2026-10-05', ts = (k, h) => new RD(k + 'T00:00:00').getTime() + h * 3600e3, at = (h, k) => { clock = ts(k || T, h); E.rev = (E.rev || 0) + 1; };
function life(n) {
  at(12.5); const raw = { v: 5, cfg: { name: 'H', height: 166, age: 21 }, start: E.addDays(T, -n), startW: 84, days: {}, weights: {} };
  for (let i = n; i >= 1; i--) { const k = E.addDays(T, -i); raw.days[k] = { items: [{ name: 'Chapati', g: 120, meal: 'lunch' }], done: { lunch: true }, water: 3000, waterHit: true, weighed: true, at: {} }; raw.weights[k] = 84 - (n - i) * .05; }
  E._set(E.migrate(raw)); E.rev = (E.rev || 0) + 1; return E.S();
}
const Y = E.addDays(T, -1);
/* a stand-in for the screen: ui-loop.js's actions run against it */
const toasts = [], calls = [];
HS.fx = { play() {}, vib() {} };
HS.ui = { act: { startDay() {}, chest() {}, sleepSheet() { calls.push('sleepSheet'); HS.ui.sh = { type: 'sleep', h: 7 }; } }, esc: x => String(x), $: () => null, render() { calls.push('render'); },
  undoToast(msg, fn, label) { toasts.push({ msg, fn, label }); }, closeSheet() {}, hideSheet() {}, openSheet() { calls.push('openSheet'); }, sys() {}, sh: null, tab: 'stats', fmtH: h => h + ' h' };
require(J('ui-loop.js'));
const A = HS.ui.act;

let s = life(20); at(7 + 5 / 60, T);
const g = E.noteReturn(ts(Y, 23 + 35 / 60), Date.now());
ok(g && E.todayLine().go === 'sleepGuess' && E.sleepOf(T).h == null, 'the guess is on Today and nothing is written before the tap');
const aura0 = s.aura, sns0 = s.stats.SNS || 0;
calls.length = 0; A.sleepGuess();
ok(E.sleepOf(T).h === 7.25 && s.days[T].bed === 1425 && s.days[T].wake === 420 && s.days[T].sleepAward && !E.sleepGuess(), 'one tap logs the guessed night with bed and wake');
ok(!calls.includes('openSheet') && toasts.length === 1 && toasts[0].label === 'Change' && /^Sleep saved: 7.25 h, 11:45 pm to 7:00 am$/.test(toasts[0].msg), 'no sheet opens: the undo bar says what was saved and offers Change (' + (toasts[0] && toasts[0].msg) + ')');
ok(s.aura > aura0 && (s.stats.SNS || 0) === sns0 + 1, 'the night pays its XP like any logged sleep');
calls.length = 0; toasts[0].fn();
ok(E.sleepOf(T).h == null && s.days[T].sleep === null && s.days[T].bed == null && s.days[T].wake == null && !s.days[T].sleepAward, 'Change takes the night back: no hours, no bed or wake');
ok(s.aura === aura0 && (s.stats.SNS || 0) === sns0, 'and the XP and the stat point with it');
ok(calls.includes('sleepSheet') && HS.ui.sh && HS.ui.sh.h === 7.5 && !E.sleepGuess() && E.todayLine().id !== 'night', 'and opens the sleep sheet on the guessed hours (rounded to the half hour); the question is put away for the day');
ok(E.giveBackGuess(toasts[0] && { k: T }) === true && E.sleepOf(T).h == null, 'a second undo changes nothing');
/* Samsung's night arriving between the tap and the undo is not wiped by the undo of a guess that never paid */
s = life(20); at(7, T); E.noteReturn(ts(Y, 23), Date.now()); toasts.length = 0;
const u = E.takeGuess(); ok(u && E.takeGuess() === null, 'a guess is taken once');
ok(E.giveBackGuess(Object.assign({}, u, { k: Y })) === false && E.sleepOf(T).h != null, 'an undo from another day does nothing');
/* a night already logged by hand earlier today: the guess is not offered, so the tap does nothing */
s = life(20); at(7, T); E.noteReturn(ts(Y, 23), Date.now()); E.logSleep(6); toasts.length = 0; A.sleepGuess();
ok(!toasts.length && E.sleepOf(T).h === 6, 'with a night already logged the line is gone and a stale tap writes nothing');
const ui = fs.readFileSync(J('ui-loop.js'), 'utf8');
ok(!/guessAns|That is right/.test(ui), 'the two-button sheet is gone');
console.log(pass + ' passed, ' + fail + ' failed'); process.exit(fail ? 1 : 0);
