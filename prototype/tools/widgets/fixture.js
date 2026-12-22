/* fixture.js: the scenes the Android widget test runs on (app/android/app/src/test/resources/scene), drawn from sample data, never from anyone's own.
   Run:  PLAYWRIGHT_PATH=<playwright module dir> CHROME=<chrome binary> node prototype/tools/widgets/fixture.js
   The results are committed; run this again when the scenes or motions change. */
'use strict';
const { chromium } = require(process.env.PLAYWRIGHT_PATH || 'playwright');
const fs = require('fs'), path = require('path');
const root = path.resolve(__dirname, '..', '..', '..'), out = path.join(root, 'app', 'android', 'app', 'src', 'test', 'resources', 'scene');
(async () => {
  const b = await chromium.launch({ executablePath: process.env.CHROME, args: ['--no-sandbox'] });
  const pg = await b.newPage(); await pg.goto('file://' + path.join(root, 'prototype', 'index.html')); await pg.waitForTimeout(600);
  const r = await pg.evaluate(async () => {
    await document.fonts.load('600 20px "Exo 2"'); await document.fonts.load('700 20px "Rajdhani"'); await document.fonts.ready; await HS.brand.ready; await HS.knight.ready;
    const A = HS.widgetArt, dims = { streak: [158, 158], week: [320, 78], today: [320, 158], ahead: [320, 158], steps: [320, 78] }, o = { scenes: {}, pics: {} };
    const put = (n, cv) => { o.pics[n] = cv.toDataURL('image/png').split(',')[1]; return n; };
    Object.keys(dims).forEach(k => {
      const s = A.scene(k, dims[k][0], dims[k][1], 2, A.sample('lit'), 'lit');
      o.scenes[k] = { w: s.w, h: s.h, s: 2, base: put('b_' + k, s.base), live: s.live ? s.live.at : undefined, layers: s.layers.map(l => ({ m: l.m, b: l.b ? 1 : undefined, p: put('v_' + l.id, l.cv), x: l.x, y: l.y, w: l.w, h: l.h })) };
    });
    return o;
  });
  fs.rmSync(out, { recursive: true, force: true }); fs.mkdirSync(out, { recursive: true });
  Object.keys(r.pics).forEach(n => fs.writeFileSync(path.join(out, n + '.img'), Buffer.from(r.pics[n], 'base64')));
  fs.writeFileSync(path.join(out, 'scenes.json'), JSON.stringify({ scenes: r.scenes, pictures: Object.keys(r.pics) }, null, 1));
  console.log('wrote ' + Object.keys(r.pics).length + ' pictures'); await b.close();
})();
