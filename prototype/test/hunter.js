/* test/hunter.js: the living hunter without a browser: his model unpacks, every scene and every move runs in every gear without a jump, a broken number or a foot
   in the ground, and he comes to rest when told. The graphics chip is a stand-in that accepts everything.   node prototype/test/hunter.js */
const fs = require('fs'), path = require('path'), J = path.join(__dirname, '..', 'js'); global.window = global; global.HS = {};
const src = ['hunter-mesh.js', 'h3-mesh.js', 'h3-cloth.js', 'h3-engine.js', 'h3-act.js'].map(f => fs.readFileSync(path.join(J, f), 'utf8').replace(/^'use strict';/m, '')).join('\n');
const L = new Function(src + '\nreturn{H3Mesh,HunterEngine,H3Acts}')();
let pass = 0, fail = 0; const ok = (c, m) => { console.log((c ? 'PASS ' : 'FAIL ') + m); c ? pass++ : fail++; };
const gl = new Proxy({}, { get: (t, k) => k in t ? t[k] : k === 'getActiveUniform' ? () => ({ name: 'u' }) : /^[A-Z0-9_]+$/.test(String(k)) ? 1 : () => ({}), set: (t, k, v) => { t[k] = v; return true; } });
const cv = { width: 300, height: 300, getContext: () => gl };
(async () => {
  const M = await L.H3Mesh(HS.hunterMesh), nv = M.v.length / 3, big = Math.max(...Object.keys(M.parts).map(k => M.parts[k][2] + M.parts[k][3]));
  let bad = 0; for (const a of [M.v, M.n, M.ao, M.bw]) for (let i = 0; i < a.length; i++) if (!Number.isFinite(a[i])) bad++;
  let nl = 0; for (let i = 0; i < nv; i++) { const l = Math.hypot(M.n[i * 3], M.n[i * 3 + 1], M.n[i * 3 + 2]); if (Math.abs(l - 1) > .01) nl++; }
  let wl = 0; for (let i = 0; i < nv; i++) { const l = M.bw[i * 4] + M.bw[i * 4 + 1] + M.bw[i * 4 + 2] + M.bw[i * 4 + 3]; if (Math.abs(l - 1) > .01 || M.bw[i * 4] < -.01) wl++; }
  ok(!bad && !nl && !wl && big === M.t.length && M.t.every(x => x < nv), 'his model unpacks whole: ' + nv + ' points, ' + M.t.length / 3 + ' triangles');
  ok(Object.keys(M.moves.a).length >= 14 && Object.values(M.moves.a).every(a => a.length > 20 * M.moves.ch.length && a.every(Number.isFinite)), Object.keys(M.moves.a).length + ' recorded moves unpack');
  const H = L.HunterEngine(cv, M, { soft: true }); ok(!!H, 'the engine starts');
  const HAND = ['handL', 'handR', 'head', 'chest', 'footL', 'footR'].map(k => H.B[k]);
  const rnd = (s => () => (s = (s * 16807) % 2147483647) / 2147483647)(7); Math.random = rnd;
  const run = (A, sec, st) => { let last = null, hz = 1 / 60; for (let i = 0; i < sec * 60; i++) { const d0 = A.dis; A.step(hz); const p = HAND.map(b => H.X[b].slice()); for (const q of p) for (const v of q) if (!Number.isFinite(v)) st.nan++; for (const c of H.CL) if (!c.off && c.c.p) for (let j = 0; j < c.c.p.length; j += 7) if (!Number.isFinite(c.c.p[j])) st.nan++;
      if (last && d0 < .55 && A.dis < .55) p.forEach((q, j) => { st.v = Math.max(st.v, Math.hypot(q[0] - last[j][0], q[1] - last[j][1], q[2] - last[j][2]) * 60); }); st.low = Math.min(st.low, p[4][1], p[5][1]); last = p; } };
  const acts = ['stand', 'lit', 'cold', 'guard', 'fire', 'sleep', 'push', 'pull', 'legs'];
  for (const w of ['blade', 'none', 'dagger', 'twin', 'scythe']) {
    const A = L.H3Acts(H, M), st = { nan: 0, v: 0, low: 9 }; A.gear({ weapon: w, body: w === 'scythe' ? 'regalia' : 'armor', hood: 'crown', pet: { blade: 'wolf', scythe: 'drake', twin: 'raven' }[w] || 'none' }); const did = [];
    for (const a of acts) { A.go(a); run(A, 4, st); did.push(A.act); }
    ok(did.join() === acts.join() && !st.nan && st.v < 95 && st.low > H.FL, 'with ' + w + ' he goes through all nine scenes without a jump (fastest joint ' + st.v.toFixed(0) + ' units a second, lowest ankle ' + (st.low - H.FL).toFixed(2) + ' above the ground)');
    A.go('stand'); run(A, 3, st); const s2 = { nan: 0, v: 0, low: 9 }, no = [];
    for (const k of Object.keys(A.SHOT)) { if (!A.once(k)) no.push(k); run(A, A.SHOT[k].len + .8, s2); if (A.shot && A.shot === k) no.push(k + ' never ends'); }
    ok(!no.length && !s2.nan && s2.v < 190 && s2.low > H.FL, 'and all ' + Object.keys(A.SHOT).length + ' moves (fastest ' + s2.v.toFixed(0) + ')' + no.join());
  }
  const A = L.H3Acts(H, M); A.gear({ weapon: 'blade' }); A.shown(); const s = { nan: 0, v: 0, low: 9 }; run(A, 2, s); A.hush(true); let n = 0; while (!A.still() && n < 600) { A.step(1 / 60); n++; } const t = A.t; for (let i = 0; i < 60; i++) A.step(1 / 60);
  ok(A.still() && n < 260 && A.t === t, 'told to be quiet he slows down and stands still after ' + (n / 60).toFixed(1) + ' s, and time stops for him'); A.hush(false); run(A, 1, s); ok(A.t > t + .5, 'and wakes again');
  { A.once('drink'); run(A, .8, s); const was = A.shot; A.hush(true); let k = 0; while (!A.still() && k < 200) { A.step(.05, .15); k++; } ok(was === 'drink' && A.still() && k < 40, 'told to be quiet while he drinks, on a phone that needs 150 ms a picture, he stops after ' + k + ' pictures'); A.hush(false); run(A, 1, s); }   /* 0.19: under a sheet he went on for twelve seconds */
  A.go('sleep'); run(A, 3, s); A.go('stand'); { const was = A.act; A.step(.05, .9); A.whole(); ok(was === 'sleep' && A.act === 'stand' && A.dis === 0, 'asked for a picture in the middle of a change he finishes it at once (' + was + ', ' + A.act + ', ' + A.dis + ')'); }
  A.go('fire'); run(A, 2, s); ok(A.once('drink') === false && A.once('absorb') === true, 'by the fire he takes in what is logged and does not get up for it');
  /* 0.20: sitting down with the cape on, or putting it on by the fire, once threw it over his head */
  { const over = () => { const c = H.CL[3].c, top = H.X[H.B.head][1]; let y = -99; for (let k = 3 * c.n; k < c.n * c.m; k++) y = Math.max(y, c.x[k * 3 + 1]); return y - top; }, r = [], q = L.H3Acts(H, M); q.gear({ weapon: 'blade', body: 'cape', hood: 'crown' }); q.shown();
    for (const a of ['fire', 'stand', 'sleep']) { q.go(a); run(q, 5, s); r.push(+over().toFixed(1)); } q.gear({ body: 'robe' }); run(q, 1, s); q.gear({ body: 'regalia' }); q.step(1 / 60); r.push(+over().toFixed(1)); run(q, 3, s); r.push(+over().toFixed(1));
    ok(r.every(v => v < 0), 'the cape stays below his head, sitting too (' + r.join(', ') + ')'); }
  /* 0.20: evenness. How much the push on a part of him changes from one picture to the next; a jump here is what the eye calls not smooth. Before: up to 7000 in a strike, 200 while he just stands */
  { const P = ['pelvis', 'chest', 'head', 'handL', 'handR', 'footL', 'footR', 'shinL', 'shinR'].map(k => H.B[k]), worst = (q, sec) => { const l = []; let mx = 0, ax = null; for (let i = 0; i < sec * 60; i++) { q.step(1 / 60); H.CL[0].c.skin(H.lerp()); const y = H.CL[0].c.y, f = P.map(b => H.X[b].slice()); f.push([...y.slice(711, 714)]); l.push({ f, d: q.dis }); if (l.length > 3) l.shift(); if (l.length < 3 || l.some(z => z.d > .5)) { ax = null; continue; }
        const a = f.map((_, j) => Math.hypot(...[0, 1, 2].map(k => l[2].f[j][k] - 2 * l[1].f[j][k] + l[0].f[j][k])) * 3600); if (ax) a.forEach((v, j) => { mx = Math.max(mx, Math.abs(v - ax[j])); }); ax = a; } return mx; };
    let still = 0, move = 0, w1 = '', w2 = ''; for (const w of ['blade', 'scythe', 'none', 'twin', 'dagger']) { const q = L.H3Acts(H, M); q.gear({ weapon: w, body: 'armor' }); q.shown(); q.fidget(false); for (const a of ['stand', 'guard', 'cold', 'fire', 'sleep']) { q.go(a); run(q, 2.5, s); const v = worst(q, 6); if (v > still) { still = v; w1 = w + ' ' + a; } } q.go('stand'); run(q, 2, s); for (const k of Object.keys(q.SHOT)) { q.once(k); const v = worst(q, q.SHOT[k].len + .6); if (v > move) { move = v; w2 = w + ' ' + k; } } }
    ok(still < 95 && move < 750, 'he moves evenly: the roughest spot at rest ' + still.toFixed(0) + ' (' + w1 + '), in a move ' + move.toFixed(0) + ' (' + w2 + ')'); }
  /* any stutter of the phone: long and short pictures mixed */
  const st = { nan: 0 }; A.go('stand'); for (let i = 0; i < 900; i++) { A.step([1 / 120, 1 / 60, .05, .05, 1 / 30][i % 5]); for (const b of HAND) for (const v of H.X[b]) if (!Number.isFinite(v)) st.nan++; } A.draw({ view: { k: 1.6, y: 4 } }); ok(!st.nan, 'an uneven phone does not upset him');
  console.log('\n' + pass + ' passed, ' + fail + ' failed'); process.exit(fail ? 1 : 0);
})().catch(e => { console.log('FAIL ' + e.stack); process.exit(1); });
