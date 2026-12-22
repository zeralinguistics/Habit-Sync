/* sound.js: checks the nudge sounds (js/chimes.js) and the WAV files committed for Android, no browser.
   Run:  node prototype/test/sound.js */
'use strict';
const fs = require('fs'), path = require('path');
global.window = { HS: {} };
require('../js/chimes.js');
const C = global.window.HS.chimes;
const raw = path.resolve(__dirname, '..', '..', 'app', 'android', 'app', 'src', 'main', 'res', 'raw');
let pass = 0, fail = 0;
const ok = (c, m) => { if (c) pass++; else { fail++; console.log('FAIL ' + m); } };
const db = v => 20 * Math.log10(Math.max(v, 1e-9));
function fft(re, im) {
  const n = re.length;
  for (let i = 1, j = 0; i < n; i++) { let bit = n >> 1; for (; j & bit; bit >>= 1) j ^= bit; j ^= bit; if (i < j) { [re[i], re[j]] = [re[j], re[i]]; [im[i], im[j]] = [im[j], im[i]]; } }
  for (let len = 2; len <= n; len <<= 1) { const ang = -2 * Math.PI / len, wr = Math.cos(ang), wi = Math.sin(ang); for (let i = 0; i < n; i += len) { let cr = 1, ci = 0; for (let k = 0; k < len / 2; k++) { const a = i + k, b = a + len / 2, tr = re[b] * cr - im[b] * ci, ti = re[b] * ci + im[b] * cr; re[b] = re[a] - tr; im[b] = im[a] - ti; re[a] += tr; im[a] += ti; const nr = cr * wr - ci * wi; ci = cr * wi + ci * wr; cr = nr; } } }
}
/* the strongest frequency between lo and hi in a short window starting at `at` seconds */
function pitchIn(x, at, lo, hi) {
  const N = 8192, re = new Float64Array(N), im = new Float64Array(N), s = Math.round(at * C.SR);
  for (let i = 0; i < 3200 && s + i < x.length; i++) re[i] = x[s + i] * (.5 - .5 * Math.cos(2 * Math.PI * i / 3199));
  fft(re, im);
  let pk = 0, pf = 0;
  for (let k = Math.floor(lo * N / C.SR); k <= Math.ceil(hi * N / C.SR); k++) { const m = Math.hypot(re[k], im[k]); if (m > pk) { pk = m; pf = k * C.SR / N; } }
  return pf;
}
const rendered = {};
ok(C.FILES.length === 26, 'six sounds of its own in Signature, four in each older pack');
for (const [pack, cat] of C.FILES) {
  const x = C.render(pack, cat), f = C.file(pack, cat);
  rendered[f] = x;
  let pk = 0; for (let i = 0; i < x.length; i++) pk = Math.max(pk, Math.abs(x[i]));
  const tail = Math.sqrt(x.slice(-1920).reduce((a, v) => a + v * v, 0) / 1920);
  ok(x.length / C.SR <= 1.4 && x.length / C.SR >= .35, f + ' is between 0.35 and 1.4 s (' + (x.length / C.SR).toFixed(2) + ')');
  ok(db(pk) <= -2.9 && db(pk) >= -3.2, f + ' peaks at -3 dBFS (' + db(pk).toFixed(2) + ')');
  ok(db(tail) < -45, f + ' ends in silence (' + db(tail).toFixed(0) + ' dB)');
  let dc = 0; for (let i = 0; i < x.length; i++) dc += x[i]; ok(Math.abs(dc / x.length) < .005, f + ' has no DC offset');
  let first = -1; for (let i = 0; i < x.length; i++) if (Math.abs(x[i]) > .02) { first = i; break; }
  ok(first >= 0 && first / C.SR < .05, f + ' starts at once (' + (first / C.SR).toFixed(3) + ' s)');
  ok(Array.from(x).every(v => isFinite(v)), f + ' has only real numbers');
}
const loud = Object.values(rendered).map(x => db(C.loudness(x)));
ok(Math.max(...loud) - Math.min(...loud) <= 3, 'all 26 sounds are within 3 dB of each other (' + (Math.max(...loud) - Math.min(...loud)).toFixed(1) + ' dB)');
/* every sound is its own: no two pairs are the same samples, and each pack differs from the others in the same kind */
const keys = Object.keys(rendered);
let same = 0; for (let i = 0; i < keys.length; i++) for (let j = i + 1; j < keys.length; j++) { const a = rendered[keys[i]], b = rendered[keys[j]]; if (a.length === b.length && a.every((v, k) => v === b[k])) same++; }
ok(same === 0, 'no two sounds are identical');
/* the earcon grammar: the notes are where the pitch says they are */
const hz = (f0, st) => f0 * Math.pow(2, st / 12), near = (a, b) => Math.abs(a / b - 1) < .02;
for (const [pack, tonic, table] of [
  ['system', 1046.5, { meal: [[0, 0], [.11, 4], [.22, 7]], water: [[0, 12], [.14, 7]], train: [[.2, 7]], day: [[0, 0], [.11, 5], [.22, 12]] }],
  ['koto', 587.3, { meal: [[0, 0], [.13, 3], [.26, 7]], water: [[0, 12], [.16, 8]], train: [[.2, 7]], day: [[0, 0], [.12, 5], [.24, 12]] }],
  ['spark', 523.3, { meal: [[0, 0], [.09, 4], [.18, 7]], water: [[0, 12], [.14, 7]], train: [[.2, 7]], day: [[0, 0], [.08, 4], [.16, 7], [.24, 12]] }]]) {
  for (const cat of Object.keys(table)) {
    const x = rendered[C.file(pack, cat)];
    table[cat].forEach(([t, st]) => { const f = hz(tonic, st), got = pitchIn(x, t + .02, f * .93, f * 1.07); ok(near(got, f), pack + ' ' + cat + ' note at ' + t + ' s is ' + Math.round(f) + ' Hz (got ' + Math.round(got) + ')'); });
  }
}
/* the shape tells the kind: the table above already proves meal climbs (0, 4, 7) and water falls (12, 7 or 8) in every melodic pack */
/* determinism and the committed files */
ok(Buffer.compare(Buffer.from(C.wav(C.render('system', 'meal'))), Buffer.from(C.wav(C.render('system', 'meal')))) === 0, 'rendering twice gives the same bytes');
for (const k of keys) {
  const p = path.join(raw, k);
  ok(fs.existsSync(p), k + ' is committed for Android');
  if (!fs.existsSync(p)) continue;
  const b = fs.readFileSync(p), want = Buffer.from(C.wav(rendered[k]));
  ok(b.length === want.length && Buffer.compare(b, want) === 0, k + ' matches what chimes.js makes now (run tools/sound/render.js if not)');
  ok(b.toString('ascii', 0, 4) === 'RIFF' && b.toString('ascii', 8, 12) === 'WAVE' && b.readUInt32LE(24) === 32000 && b.readUInt16LE(22) === 1 && b.readUInt16LE(34) === 16, k + ' is a 32 kHz mono 16-bit WAV');
}
ok(fs.readdirSync(raw).filter(n => /^hs_/.test(n)).length === 26, 'exactly 26 nudge files in res/raw');
/* the six Signature sounds are told apart without looking: each pair differs clearly in brightness, in length or in where its energy sits in time */
const face = x => { const N = 1024, b = [0, 0, 0, 0, 0, 0], tm = [0, 0, 0, 0, 0]; let e = 0; for (let s = 0; s + N < x.length; s += N) { const re = new Float64Array(N), im = new Float64Array(N); for (let i = 0; i < N; i++) re[i] = x[s + i]; fft(re, im); for (let k = 1; k < N / 2; k++) { const p = re[k] * re[k] + im[k] * im[k], f = k * C.SR / N; b[f < 400 ? 0 : f < 800 ? 1 : f < 1400 ? 2 : f < 2200 ? 3 : f < 4000 ? 4 : 5] += p; tm[Math.min(4, Math.floor(s / C.SR / .28))] += p; e += p; } } return b.concat(tm).map(v => v / e); };
const faces = C.CATS.map(c => face(rendered[C.file('own', c.id)]));
for (let i = 0; i < 6; i++) for (let j = i + 1; j < 6; j++) { const d = faces[i].reduce((a, v, k) => a + Math.abs(v - faces[j][k]), 0); ok(d > .5, 'Signature ' + C.CATS[i].id + ' and ' + C.CATS[j].id + ' do not sound alike (' + d.toFixed(2) + ')'); }
ok(C.file('koto', 'rehab') === 'hs_koto_train.wav' && C.file('koto', 'sleep') === 'hs_koto_day.wav' && C.file('own', 'sleep') === 'hs_own_sleep.wav', 'an older pack lends its nearest sound to the two newer kinds');
/* names a notification channel can use */
ok(C.CATS.every(c => /^[a-z]+$/.test(c.id)) && C.ORDER.every(p => /^[a-z]+$/.test(p)), 'pack and kind ids are plain lowercase words');
ok(C.channel('koto', 'meal') === 'hs-koto-meal' && C.file('koto', 'meal') === 'hs_koto_meal.wav', 'channel and file names follow one pattern');
console.log(pass + ' passed, ' + fail + ' failed');
process.exit(fail ? 1 : 0);
