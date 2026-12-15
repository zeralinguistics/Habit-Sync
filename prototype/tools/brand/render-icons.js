/* render-icons.js: draws every picture of the mark that ships in the apps, from js/brand.js, so the icon on the phone and the one in the app are one artwork.
   Writes: the Android launcher icon (adaptive foreground and background, themed monochrome layer, legacy square and round), the splash emblem, one
   small picture per mood (reminders and the home-screen shortcut) and the web icons.
   Run:  PLAYWRIGHT_PATH=<playwright module dir> CHROME=<chrome binary> node prototype/tools/brand/render-icons.js
   The results are committed; run this again only when the mark changes. */
'use strict';
const { chromium } = require(process.env.PLAYWRIGHT_PATH || 'playwright');
const fs = require('fs'), path = require('path');
const root = path.resolve(__dirname, '..', '..', '..');
const res = path.join(root, 'app', 'android', 'app', 'src', 'main', 'res');
const proto = path.join(root, 'prototype');
const put = (p, b64) => { fs.mkdirSync(path.dirname(p), { recursive: true }); fs.writeFileSync(p, Buffer.from(b64, 'base64')); };
(async () => {
  const b = await chromium.launch({ executablePath: process.env.CHROME, args: ['--no-sandbox'] });
  const pg = await b.newPage({ viewport: { width: 600, height: 600 }, deviceScaleFactor: 1 });
  const errs = []; pg.on('pageerror', e => errs.push(e.message));
  await pg.setContent('<body></body>');
  await pg.addScriptTag({ path: path.join(proto, 'js', 'hunter3d.js') });
  await pg.addScriptTag({ path: path.join(proto, 'js', 'brand.js') });
  await pg.evaluate(async () => { await document.fonts.ready; if (!(await HS.brand.ready)) throw new Error('the 3D sprites did not decode'); });
  /* every picture is made inside the page, then returned as base64 PNG */
  const out = await pg.evaluate(() => {
    const B = HS.brand, files = {};
    const cv = px => { const c = document.createElement('canvas'); c.width = c.height = px; return c };
    const b64 = c => c.toDataURL('image/png').split(',')[1];
    /* the background layer: dark glass with a soft light from above and the mood's glow behind the figure (full bleed, no corners: the launcher masks it) */
    const bg = (px, mood) => { const c = cv(px), x = c.getContext('2d'); B.plate(x, 0, 0, px, px, 0, mood || 'calm', { edge: false, sweep: false, focus: { x: px * .5, y: px * .46, r: px * .8 } }); return c; };
    /* the foreground layer at a canvas size: the seal sits inside the 66 dp safe circle of the 108 dp adaptive icon */
    const fg = px => { const c = cv(px), x = c.getContext('2d'); B.draw(x, px / 2, px / 2, px * .285, 'calm', { glow: false, bits: false, t: .1 }); return c };
    const mono = px => { const c = cv(px), x = c.getContext('2d'); B.mono(x, px / 2, px / 2, px * .285); return c };
    const legacy = (px, round) => {
      const c = cv(px), x = c.getContext('2d'); x.save(); x.beginPath();
      if (round) x.arc(px / 2, px / 2, px / 2, 0, 6.2832); else x.roundRect(0, 0, px, px, px * .22);
      x.clip(); x.drawImage(bg(px), 0, 0, px, px); x.drawImage(fg(px * 1.5), -px * .25, -px * .25, px * 1.5, px * 1.5); x.restore(); return c;
    };
    const dens = { mdpi: 1, hdpi: 1.5, xhdpi: 2, xxhdpi: 3, xxxhdpi: 4 };
    Object.keys(dens).forEach(k => {
      const d = dens[k];
      files['res/mipmap-' + k + '/ic_launcher.png'] = b64(legacy(Math.round(48 * d), false));
      files['res/mipmap-' + k + '/ic_launcher_round.png'] = b64(legacy(Math.round(48 * d), true));
      files['res/mipmap-' + k + '/ic_launcher_foreground.png'] = b64(fg(Math.round(108 * d)));
    });
    files['res/drawable-nodpi/ic_launcher_bg.png'] = b64(bg(432));
    files['res/drawable-nodpi/ic_launcher_mono.png'] = b64(mono(432));
    /* the splash emblem: the seal on its own, the glow fading into the dark splash */
    { const c = cv(480), x = c.getContext('2d'); B.draw(x, 240, 240, 150, 'calm', { glow: true, t: .1 }); files['res/drawable/splash_emblem.png'] = b64(c); }
    /* one picture per mood on a dark tile: reminders and the home-screen shortcut */
    B.ORDER.forEach(m => { files['res/drawable-nodpi/mood_' + m + '.png'] = b64(B.canvas(192, m, { t: .1 })); });
    /* web icons */
    const web = (px, safe) => { const c = cv(px), x = c.getContext('2d'); x.drawImage(bg(px), 0, 0, px, px); B.draw(x, px / 2, px / 2, px * safe, 'calm', { glow: false, bits: false, t: .1 }); return c };
    files['web/icon-192.png'] = b64(web(192, .31)); files['web/icon-512.png'] = b64(web(512, .31));
    files['web/icon-maskable-192.png'] = b64(web(192, .27)); files['web/icon-maskable-512.png'] = b64(web(512, .27));
    files['web/apple-touch-icon.png'] = b64(web(180, .31));
    return files;
  });
  Object.keys(out).forEach(k => put(k.startsWith('web/') ? path.join(proto, 'icons', k.slice(4)) : path.join(res, k.slice(4)), out[k]));
  console.log('wrote', Object.keys(out).length, 'pictures', errs.length ? 'ERRORS ' + errs.join('; ') : '');
  await b.close();
})();
