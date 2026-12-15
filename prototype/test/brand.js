/* the 3D figure's data file and the mark's mood table, no browser: node prototype/test/brand.js */
'use strict';
const fs = require('fs'), path = require('path'), vm = require('vm');
let pass = 0, fail = 0;
const ok = (c, m) => { if (c) pass++; else { fail++; console.log('FAIL ' + m); } };
const root = path.join(__dirname, '..', 'js');
const win = {}; win.window = win;
vm.runInNewContext(fs.readFileSync(path.join(root, 'hunter3d.js'), 'utf8'), win);
const H = win.HS && win.HS.hunter3d;
ok(!!H, 'hunter3d.js defines HS.hunter3d');
if (H) {
  ok(H.size === 400 && H.yaws.length === 3 && H.yaws[1] === 0, 'three views, the middle one straight on, 400 px each');
  ok(H.body.length === 3 && H.rim.length === 3, 'a body sprite and a rim mask for every view');
  const uri = /^data:image\/(webp|png);base64,[A-Za-z0-9+\/=]+$/;
  ok([].concat(H.body, H.rim).every(u => uri.test(u) && u.length > 2000), 'every sprite is a base64 image');
  ok(fs.statSync(path.join(root, 'hunter3d.js')).size < 160 * 1024, 'the sprites stay small enough to ship in the app (' + Math.round(fs.statSync(path.join(root, 'hunter3d.js')).size / 1024) + ' KB)');
  ok(H.eye && H.eye.x === .5 && H.eye.y > .25 && H.eye.y < .45 && H.base.y > .8 && H.base.y < .95, 'the eyes and the base of the figure sit where the drawing code expects them');
}
/* the mood palette is complete and matches the mood engine */
const bw = {}; bw.window = bw; bw.document = { createElement: () => ({ getContext: () => ({}) }) }; bw.Image = function () {}; bw.Path2D = function () {};
vm.runInNewContext(fs.readFileSync(path.join(root, 'hunter3d.js'), 'utf8'), bw);
vm.runInNewContext(fs.readFileSync(path.join(root, 'brand.js'), 'utf8'), bw);
const B = bw.HS.brand, em = {}; em.window = em; vm.runInNewContext(fs.readFileSync(path.join(root, 'engine-mood.js'), 'utf8'), Object.assign(em, { HS: { E: {} } }));
ok(B.ORDER.length === 8 && B.ORDER.every(m => B.MOODS[m] && /^#[0-9a-f]{6}$/i.test(B.MOODS[m].c) && /^#[0-9a-f]{6}$/i.test(B.MOODS[m].c2) && /^\d+,\d+,\d+$/.test(B.MOODS[m].glow) && B.MOODS[m].eyes), 'every mood has two colours, a glow and an eye shape');
const E = em.HS.E;
ok(!E.MOOD_ORDER || (E.MOOD_ORDER.length === B.ORDER.length && E.MOOD_ORDER.every((m, i) => m === B.ORDER[i])), 'the mark knows the same eight moods, in the same order, as the mood engine');
console.log(pass + ' passed, ' + fail + ' failed');
process.exit(fail ? 1 : 0);
