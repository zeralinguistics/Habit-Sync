/* ui-stats.js: the Stats tab, every number in one place since version 0.14. On top what the log says today, then one tile per number: the average of the last seven
   days, whether it is going up or down, and two weeks as small bars. A tile opens its own page (four weeks, the usual range, the best and the lowest weekday).
   Below: what works for you, what is ahead, energy and the weekly report. Loads after ui-ahead.js, ui-coach.js and ui-insight.js. */
(function(){
'use strict';
const HS=window.HS=window.HS||{};
const E=HS.E,F=HS.fx,U=HS.ui;
const esc=U.esc,fmt=U.fmt,IC=U.IC,A=U.act;
const COL={ate:'#ffb86b',protein:'#ff8fb1',sleep:'#b48cff',recovery:'#7be0a8',strain:'#35e0ff',steps:'#f5c451'};
const W=100,H=26;
/* two weeks as bars from the bottom; a day without a number is a dot, the last seven days are bright */
function bars(T,col){
  const p=T.pts.slice(-14),mx=Math.max.apply(null,p.map(x=>x.v||0))||1,cw=W/p.length,bw=cw-2;
  return `<svg viewBox="0 0 ${W} ${H}" preserveAspectRatio="none" aria-hidden="true">${p.map((x,i)=>{const h=x.v==null?1.500:Math.max(2.500,x.v/mx*H);return `<rect x="${(i*cw+1).toFixed(1)}" y="${(H-h).toFixed(1)}" width="${bw.toFixed(1)}" height="${h.toFixed(1)}" rx="1.400" fill="${x.v==null?'rgba(255,255,255,.18)':col}"${x.v!=null&&i<p.length-7?' opacity=".42"':''}/>`}).join('')}</svg>`;
}
/* the weight trend of the last six weeks as a line with its end marked */
function line(){
  const w=E.S().weights,ks=Object.keys(w).sort().slice(-42);if(ks.length<3)return '<svg viewBox="0 0 100 26" aria-hidden="true"></svg>';
  let t=w[ks[0]];const v=ks.map(k=>t+=(w[k]-t)*.25),d0=E.daysBetween(ks[0],ks[ks.length-1])||1,lo=Math.min.apply(null,v),hi=Math.max.apply(null,v),r=hi-lo||1;
  const P=v.map((y,i)=>[2+E.daysBetween(ks[0],ks[i])/d0*94,3+(hi-y)/r*20]);
  return `<svg viewBox="0 0 100 26" preserveAspectRatio="none" aria-hidden="true"><path d="M${P.map(p=>p[0].toFixed(1)+' '+p[1].toFixed(1)).join('L')}" fill="none" stroke="#fff" stroke-width="2.200" stroke-linecap="round" stroke-linejoin="round" vector-effect="non-scaling-stroke"/></svg>`;
}
const tile=(a,t,v,u,ch,g,say)=>`<button class="nm-t" data-a="${a}" aria-label="${esc(t)}: ${esc(v)}${esc(u)}${say?', '+esc(say):''}"><span class="nm-h"><b>${t}</b>${ch||''}</span><span class="nm-v"><strong>${v}</strong>${u?'<i>'+u.trim()+'</i>':''}</span>${g}</button>`;
function metric(id,t){
  const T=E.trendOf(id,28),M=T.m,c=T.change,empty=T.avg==null;
  const v=empty?'\u2013':id==='sleep'?U.fmtHm(T.avg):M.d?T.avg.toFixed(M.d):fmt(Math.round(T.avg)),up=c!=null&&Math.abs(c)>=.03;
  const good=up&&M.up?(c>0?'g':'w'):'';
  return tile('trends:'+id,t,v,empty?'':M.u,up?`<em class="${good}">${c>0?'\u2191':'\u2193'} ${Math.round(Math.abs(c)*100)}%</em>`:'',bars(T,COL[id]),empty?'nothing logged yet':up?(c>0?'up ':'down ')+Math.round(Math.abs(c)*100)+' percent':'level');
}
function food(){
  const ar=E.healthAreas(7),n=E.healthNutrients(7).filter(x=>x.kind==='min'&&x.pw!=null),low=n.filter(x=>x.pw<.6).length,days=ar[0].days;
  const g=`<svg viewBox="0 0 ${W} ${H}" preserveAspectRatio="none" aria-hidden="true">${ar.map((a,i)=>{const v=days?Math.min(1,a.score||0):0,h=Math.max(1.500,v*H),cw=W/ar.length;return `<rect x="${(i*cw+3).toFixed(1)}" y="${(H-h).toFixed(1)}" width="${(cw-6).toFixed(1)}" height="${h.toFixed(1)}" rx="2" fill="${v>=.85?'#7be0a8':v>=.6?'#ffd58a':days?'#ff9a7a':'rgba(255,255,255,.18)'}"/>`}).join('')}</svg>`;
  return tile('health','Nutrients',days?(low?String(low):'All good'):'\u2013',days&&low?' low':'','',g,'');
}
U.views.stats=function(){
  const S=E.S(),tr=E.trend(),lost=S.startW-tr,c=E.insights()[0],has=Object.keys(S.weights).length;
  const say=c?`<button class="nm-say" data-a="coach"><span><small>Today\u2019s insight</small><b>${esc(c.t)}</b></span><i>${IC.chev}</i></button>`:'<div class="nm-say none"><span><b>Insights start after a week of logging</b></span></div>';
  U.paint(`<section class="nm"><header><h1>Stats</h1><small>7-day averages</small></header>${say}
    <div class="nm-g">
      ${tile('tab:path','Weight',has?tr.toFixed(1):'\u2013',has?' kg':'',Math.abs(lost)>=.1&&has?`<em class="${lost>0?'g':''}">${lost>0?'\u2193':'\u2191'} ${Math.abs(lost).toFixed(1)} kg</em>`:'',line(),has?(lost>0?'down ':'up ')+Math.abs(lost).toFixed(1)+' kilos since the start':'')}
      ${metric('ate','Food')}${metric('protein','Protein')}${food()}${metric('sleep','Sleep')}${metric('recovery','Recovery')}${metric('strain','Strain')}${metric('steps','Steps')}
    </div>
    <nav class="nm-n" aria-label="More"><button data-a="trends:works">What works</button><button data-a="ahead">Ahead</button><button data-a="energy">Energy</button><button data-a="report">Week</button></nav></section>`);
};
A.stats=function(){if(U.sh)U.closeSheetQuiet();U.tab='stats';U.render(true)};
})();
