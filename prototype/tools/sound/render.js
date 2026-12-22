/* render.js: writes the nudge sounds (js/chimes.js) as WAV files for Android's notification channels, and prints what they measure.
   Six kinds in the Signature pack and four in each of the five others = 26 files in app/android/app/src/main/res/raw/hs_<pack>_<kind>.wav (32 kHz, mono, 16-bit, under 1.4 s).
   Run:  node prototype/tools/sound/render.js            (writes the files and prints the table)
         node prototype/tools/sound/render.js --check    (prints the table and fails if a sound is too long, too loud, uneven, or has a hard tail)
   The results are committed; run this again only when chimes.js changes. */
'use strict';
const fs = require('fs'), path = require('path');
global.window = { HS: {} };
require('../../js/chimes.js');
const C = global.window.HS.chimes;
const root = path.resolve(__dirname, '..', '..', '..');
const dir = path.join(root, 'app', 'android', 'app', 'src', 'main', 'res', 'raw');
const check = process.argv.includes('--check');
const db = v => v > 1e-9 ? 20 * Math.log10(v) : -99;
function fft(re, im) {
  const n = re.length;
  for (let i = 1, j = 0; i < n; i++) { let bit = n >> 1; for (; j & bit; bit >>= 1) j ^= bit; j ^= bit; if (i < j) { [re[i], re[j]] = [re[j], re[i]]; [im[i], im[j]] = [im[j], im[i]]; } }
  for (let len = 2; len <= n; len <<= 1) {
    const ang = -2 * Math.PI / len, wr = Math.cos(ang), wi = Math.sin(ang);
    for (let i = 0; i < n; i += len) {
      let cr = 1, ci = 0;
      for (let k = 0; k < len / 2; k++) {
        const a = i + k, b = a + len / 2, tr = re[b] * cr - im[b] * ci, ti = re[b] * ci + im[b] * cr;
        re[b] = re[a] - tr; im[b] = im[a] - ti; re[a] += tr; im[a] += ti;
        const nr = cr * wr - ci * wi; ci = cr * wi + ci * wr; cr = nr;
      }
    }
  }
}
/* the loudest part's strongest frequency and the spectral centroid of the whole sound */
function spectrum(x) {
  const N = 4096, re = new Float64Array(N), im = new Float64Array(N);
  let best = 0, at = 0;
  for (let s = 0; s + 800 < x.length; s += 400) { let e = 0; for (let i = 0; i < 800; i++) e += x[s + i] * x[s + i]; if (e > best) { best = e; at = s; } }
  for (let i = 0; i < N && at + i < x.length; i++) re[i] = x[at + i] * (.5 - .5 * Math.cos(2 * Math.PI * i / (N - 1)));
  fft(re, im);
  let pk = 0, pf = 0, num = 0, den = 0;
  for (let k = 3; k < N / 2; k++) { const m = Math.hypot(re[k], im[k]); if (m > pk) { pk = m; pf = k * C.SR / N; } num += m * k * C.SR / N; den += m; }
  return { peakHz: Math.round(pf), centroid: Math.round(num / Math.max(den, 1e-9)) };
}
function measure(x) {
  const sr = C.SR; let pk = 0, onset = -1;
  for (let i = 0; i < x.length; i++) { const a = Math.abs(x[i]); pk = Math.max(pk, a); if (onset < 0 && a > .02) onset = i / sr; }
  let t = 0; const n = Math.round(.06 * sr); for (let i = x.length - n; i < x.length; i++) t += x[i] * x[i];
  let dc = 0; for (let i = 0; i < x.length; i++) dc += x[i]; dc /= x.length;
  return Object.assign({ dur: x.length / sr, peak: db(pk), rms: db(C.loudness(x)), onset, tail: db(Math.sqrt(t / n)), dc: Math.abs(dc) }, spectrum(x));
}
const rows = [], bad = [];
fs.mkdirSync(dir, { recursive: true });
for (const [pack, cat] of C.FILES) {
  const x = C.render(pack, cat), m = measure(x), f = C.file(pack, cat);
  if (!check) fs.writeFileSync(path.join(dir, f), Buffer.from(C.wav(x)));
  rows.push([f, m]);
  if (m.dur > 1.4 || m.dur < .35) bad.push(f + ' length ' + m.dur.toFixed(2));
  if (m.peak > -2.9) bad.push(f + ' peak ' + m.peak.toFixed(1));
  if (m.rms < -20 || m.rms > -12) bad.push(f + ' loudness ' + m.rms.toFixed(1));
  if (m.tail > -45) bad.push(f + ' tail ' + m.tail.toFixed(1));
  if (m.dc > .005) bad.push(f + ' dc ' + m.dc.toFixed(4));
  if (m.onset > .05) bad.push(f + ' starts late ' + m.onset.toFixed(3));
}
console.log('file                      sec   peak   rms  tail  onset  loud-Hz  centroid');
rows.forEach(([f, m]) => console.log(f.padEnd(24), m.dur.toFixed(2).padStart(5), m.peak.toFixed(1).padStart(6), m.rms.toFixed(1).padStart(6), m.tail.toFixed(0).padStart(5), m.onset.toFixed(3).padStart(6), String(m.peakHz).padStart(8), String(m.centroid).padStart(9)));
const rr = rows.map(r => r[1].rms), spread = Math.max(...rr) - Math.min(...rr);
console.log('loudness spread ' + spread.toFixed(1) + ' dB across ' + rows.length + ' sounds');
if (spread > 3) bad.push('loudness spread ' + spread.toFixed(1) + ' dB');
if (bad.length) { console.log('PROBLEMS\n  ' + bad.join('\n  ')); if (check) process.exit(1); } else console.log('all sounds pass');
