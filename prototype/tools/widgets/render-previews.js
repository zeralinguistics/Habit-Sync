/* render-previews.js: draws the pictures a widget shows before the app has drawn it (the empty one inside each layout) and the preview in the
   widget picker, from js/widget-art.js, so what you pick is what you get.
   Writes app/android/app/src/main/res/drawable-nodpi/widget_blank_<kind>.png and widget_preview_<kind>.png.
   Run:  PLAYWRIGHT_PATH=<playwright module dir> CHROME=<chrome binary> node prototype/tools/widgets/render-previews.js
   The results are committed; run this again only when the widget art changes a lot. */
'use strict';
const { chromium } = require(process.env.PLAYWRIGHT_PATH || 'playwright');
const fs = require('fs'), path = require('path');
const root = path.resolve(__dirname, '..', '..', '..');
const res = path.join(root, 'app', 'android', 'app', 'src', 'main', 'res', 'drawable-nodpi');
(async () => {
  const b = await chromium.launch({ executablePath: process.env.CHROME, args: ['--no-sandbox'] });
  const pg = await b.newPage({ viewport: { width: 600, height: 600 }, deviceScaleFactor: 1 });
  const errs = []; pg.on('pageerror', e => errs.push(e.message));
  await pg.goto('file://' + path.join(root, 'prototype', 'index.html'));
  await pg.waitForTimeout(600);
  await pg.evaluate(async () => { await document.fonts.load('600 20px "Exo 2"'); await document.fonts.load('700 20px "Rajdhani"'); await document.fonts.ready; await HS.brand.ready; await HS.knight.ready; });
  const out = await pg.evaluate(() => {
    const A = HS.widgetArt, files = {};
    /* dp sizes chosen so the pixel sizes stay the ones the layouts expect (395 x 395, 800 x 380, 800 x 180) */
    const spec = { streak: [158, 158, 2.5], week: [400, 90, 2], steps: [400, 90, 2], today: [400, 190, 2], ahead: [400, 190, 2] };
    Object.keys(spec).forEach(k => {
      const [w, h, dpr] = spec[k];
      files['widget_blank_' + k + '.png'] = A.draw(k, w, h, dpr, A.blank(), 'calm').toDataURL('image/png').split(',')[1];
      const d = A.sample('lit'); d.preview = true;
      files['widget_preview_' + k + '.png'] = A.draw(k, w, h, dpr, d, 'lit', 1300).toDataURL('image/png').split(',')[1];
    });
    return files;
  });
  Object.keys(out).forEach(n => fs.writeFileSync(path.join(res, n), Buffer.from(out[n], 'base64')));
  console.log('wrote ' + Object.keys(out).length + ' pictures', errs.length ? 'ERRORS ' + JSON.stringify(errs) : '');
  await b.close();
})();
