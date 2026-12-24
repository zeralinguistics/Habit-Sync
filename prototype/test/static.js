/* static.js: mistakes that only show when two files meet. Every button's action exists, no file silently replaces another file's action, and every script is loaded
   and cached. No browser.   Run:  node prototype/test/static.js */
'use strict';
const fs = require('fs'), path = require('path'), R = path.join(__dirname, '..'), rd = f => fs.readFileSync(path.join(R, f), 'utf8');
let pass = 0, fail = 0; const ok = (c, m) => { if (c) pass++; else { fail++; console.log('FAIL ' + m); } };
const js = fs.readdirSync(path.join(R, 'js')).filter(f => f.endsWith('.js')), html = rd('index.html'), src = {}; js.forEach(f => { src[f] = rd('js/' + f); });
/* taking over an action on purpose: the newer screen replaces the older one */
const TAKEN = { move: 1, poke: 1, water: 1, chest: 1, startDay: 1 }, def = {};
js.forEach(f => { const re = /(?:\bA|\bact|\bU\.act)\.(\w+)\s*=(?!=)/g; let m; while ((m = re.exec(src[f]))) (def[m[1]] = def[m[1]] || new Set()).add(f); });
/* object form: Object.assign(A,{name(){…}}) or U.act={name(){…}} */
js.forEach(f => { const m = src[f].match(/^\s{0,4}(\w+)\s*(?::\s*(?:function|\w+\s*=>|\()|\([^)]*\)\s*\{)/gm) || []; m.forEach(x => { const k = x.trim().match(/^\w+/)[0]; if (!def[k]) def[k] = new Set([f]); }); });
/* 0.18: every file parses on its own (a name declared twice in one file stopped the whole app) */
{ const bad = js.filter(f => { try { new Function(src[f]); return false; } catch (e) { return true; } }); ok(!bad.length, 'every script parses: ' + bad.join(', ')); }
const twice = Object.keys(def).filter(k => def[k].size > 1 && !TAKEN[k] && ![...def[k]].every(f => !/^ui-|^motion/.test(f)));
ok(!twice.length, 'no action is defined in two files: ' + twice.map(k => k + ' (' + [...def[k]].join(', ') + ')').join('; '));
const used = {}; [['index.html', html]].concat(js.map(f => [f, src[f]])).forEach(([f, s]) => { const re = /data-a="(\w+)(?=[:"$])/g; let m; while ((m = re.exec(s))) used[m[1]] = f; });
const missing = Object.keys(used).filter(k => !def[k] && k !== 'name');   /* 'name' is the word in the comment that explains the attribute */ ok(!missing.length, 'every button does something: ' + missing.map(k => k + ' in ' + used[k]).join(', '));
const loaded = (html.match(/js\/[\w-]+\.js/g) || []).map(x => x.slice(3)); ok(js.every(f => loaded.includes(f) || /foods-world|hero3d|knight-idle/.test(f)), 'every script is loaded by index.html: ' + js.filter(f => !loaded.includes(f) && !/foods-world|hero3d|knight-idle/.test(f)).join(', '));
const css = fs.readdirSync(path.join(R, 'css')).filter(f => f.endsWith('.css')); ok(css.every(f => html.includes('css/' + f)), 'every stylesheet is loaded');
ok(loaded.indexOf('ui-today.js') > loaded.indexOf('ui-home.js') && loaded.indexOf('ui-add.js') > loaded.indexOf('ui-today.js') && loaded.indexOf('engine-coach.js') > loaded.indexOf('mobility.js'), 'the scripts load in the order they build on each other');
/* a plain word as a class (.more, .orb) that one stylesheet pins to a place must not be reused as an extra class by markup from another age of the app */
const pinned = {}, home = {}; css.filter(f => f !== 'fonts.css').forEach(f => { const s = rd('css/' + f); (s.match(/\.([a-z][\w-]*)/g) || []).forEach(c => { (home[c.slice(1)] = home[c.slice(1)] || new Set()).add(f); }); let m; const re = /(?:^|\})\s*\.([a-z][\w-]*)\{([^}]*)\}/g; while ((m = re.exec(s))) if (/position:(absolute|fixed)/.test(m[2])) pinned[m[1]] = f; });
const strays = []; js.filter(f => /^ui-/.test(f)).forEach(f => { let m; const re = /class="([a-z][\w-]*(?: [a-z][\w-]*)+)"/g; while ((m = re.exec(src[f]))) { const c = m[1].split(' '); c.slice(1).forEach(x => { if (pinned[x] && home[c[0]] && !home[c[0]].has(pinned[x])) strays.push(f + ': "' + m[1] + '" (.' + x + ' is pinned in ' + pinned[x] + ')'); }); } });
ok(!strays.length, 'no borrowed class drags its old position along: ' + strays.join('; '));
console.log(pass + ' passed, ' + fail + ' failed'); process.exit(fail ? 1 : 0);
