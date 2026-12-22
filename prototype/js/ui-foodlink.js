/* ui-foodlink.js: the sheet for food that comes from another app, and the quiet line when some arrives. Loads after ui-add.js. */
(function(){
'use strict';
const HS=window.HS=window.HS||{};
const E=HS.E,F=HS.fx,U=HS.ui,L=HS.foodLink;
const esc=U.esc,fmt=U.fmt,A=U.act;
let apps=[];
function render(msg){
  const o=E.S().foodLink,nm=o.label||'',d=E.day(),mine=d.items.filter(i=>i.hc),k=Math.round(mine.reduce((a,i)=>{const f=E.food(i.name);return a+(f?E.nut(f,i.g).k:0)},0));
  const step=(n,t,s)=>`<div class="fl-s"><i>${n}</i><div><b>${t}</b><small>${s}</small></div></div>`;
  const body=!o.on?`<div class="fl"><p>Log food in MyNetDiary or another app, and it shows up here by itself.</p>
      ${step(1,'In the other app','Settings, Health Connect: turn it on and allow it to write nutrition.')}${step(2,'Here','Allow Habit Sync to read nutrition.')}</div>`
    :`<div class="fl"><div class="fl-h"><b>${esc(nm||'Waiting for the first food')}</b><small>${o.last?'Read at '+new Date(o.last).toLocaleTimeString('en-GB',{hour:'2-digit',minute:'2-digit'}):''}</small></div>
      ${mine.length?`<div class="fl-n"><b>${mine.length}</b> ${mine.length===1?'food':'foods'} today<b>${fmt(k)}</b> kcal</div>`:`<p>${nm?'Nothing from '+esc(nm)+' yet today.':'In the other app, open Settings, Health Connect, and allow it to write nutrition. Then log a food there.'}</p>`}
      ${apps.length>1?`<div class="fl-a">${apps.slice(0,4).map(a=>`<button data-a="flUse:${esc(a.pkg)}" aria-pressed="${a.pkg===o.app}">${esc(a.app||a.pkg)}</button>`).join('')}</div>`:''}</div>`;
  U.openSheet('Food from another app',body+(msg?`<p class="fl-m">${esc(msg)}</p>`:''),o.on?'<button class="btn" data-a="flSync">Read now</button><button class="btn ghost" data-a="flOff">Stop reading</button>':'<button class="btn" data-a="flOn">Connect</button>');
}
A.foodLink=function(){F.play('nav');U.sh={type:'foodlink'};render()};
const open=()=>U.sh&&U.sh.type==='foodlink';
async function run(fn){const r=await fn();if(r&&r.apps)apps=r.apps;told(r,true);if(open())render(r&&!r.ok?r.msg:'')}
A.flOn=()=>run(()=>L.connect());
A.flSync=()=>{F.play('tick',100);return run(()=>L.sync())};
A.flUse=v=>{const a=apps.find(x=>x.pkg===v);return run(()=>L.use(v,a&&a.app))};
A.flOff=function(){L.off();apps=[];F.play('tap');render()};
/* one quiet line, with an undo */
function told(r,asked){
  if(!r||!r.ok||!r.added)return;
  const ids=r.ids.slice();F.play('plate');
  U.undoToast((E.S().foodLink.label||'Food')+': '+r.added+(r.added===1?' food, ':' foods, ')+fmt(r.kcal)+' kcal',()=>{L.undo(ids);if(open())render();else U.render()});
}
U.foodLinkAuto=async function(){const r=await L.auto();if(!r||!r.ok)return;if(r.apps.length)apps=r.apps;if(r.added||r.changed||r.removed){told(r);if(!U.sh)U.render()}};
})();
