/* ui-stats.js: the Stats tab. Since version 0.15 it answers questions instead of showing tiles: "I only see numbers, I don't know what to use them for".
   On top the one thing worth fixing now, with the button that does it. Below, seven lines in a fixed order: the last seven days as dots, one sentence that says how it is
   going, and the number itself. A line opens its page (what it means, four weeks, one thing to do). The judging is in engine-verdict.js; colour never stands alone, the
   mark at the front has a shape of its own. Loads after ui-ahead.js, ui-coach.js and ui-insight.js. */
(function(){
'use strict';
const HS=window.HS=window.HS||{};
const E=HS.E,F=HS.fx,U=HS.ui;
const esc=U.esc,fmt=U.fmt,IC=U.IC,A=U.act;
const NAME={weight:'Weight',ate:'Food',protein:'Protein',water:'Water',sleep:'Sleep',training:'Training',steps:'Steps',recovery:'Recovery',strain:'Strain',burned:'Burned'};
const WORD={good:'going well',watch:'keep an eye on it',fix:'fix this',none:'not enough yet'};
/* good is a tick, watch a dash, fix an exclamation mark, none an empty ring */
U.mark=st=>`<i class="mk ${st}" aria-hidden="true"><svg viewBox="0 0 24 24">${st==='good'?'<path d="M7 12.500l3.500 3.500L17 8.500"/>':st==='watch'?'<path d="M7.500 12h9"/>':st==='fix'?'<path d="M12 6.500v6.500M12 17v.01"/>':''}</svg></i>`;
/* the number of a line, the same seven-day average its own page shows */
U.verdictNum=function(id){
  const S=E.S();
  if(id==='weight')return Object.keys(S.weights).length?E.trend().toFixed(1)+'<i>kg</i>':'';
  if(id==='training'){const v=E.verdict('training');return v.st==='none'?'':String(v.days.filter(x=>x===1).length)+'<i>of 7</i>'}
  const T=E.trendOf(id,28),M=T.m;if(T.avg==null)return'';
  return (id==='sleep'?U.fmtHm(T.avg):M.d?T.avg.toFixed(M.d):fmt(Math.round(T.avg)))+(M.u&&id!=='sleep'?'<i>'+M.u.trim()+'</i>':'');
};
const dots=d=>d.length?`<span class="dt" aria-hidden="true">${d.map(x=>`<u class="${x==null?'n':x?'y':'o'}"></u>`).join('')}</span>`:'';
const line=v=>`<button class="vr ${v.st}" data-a="stat:${v.id}" aria-label="${NAME[v.id]}: ${esc(v.say)}. ${WORD[v.st]}">${U.mark(v.st)}<span><b>${NAME[v.id]}${dots(v.days)}</b><small>${esc(v.say)}</small></span><em>${U.verdictNum(v.id)}</em></button>`;
U.views.stats=function(){
  const l=E.verdicts(),f=E.verdictFirst(),n=l.filter(v=>v.st==='good').length,m=l.filter(v=>v.st!=='none').length;
  const top=f&&f.act?`<div class="vt ${f.st}"><div><small>${f.st==='none'?'Start here':'Do this first'}</small><b>${esc(f.act.t)}</b><span>${NAME[f.id]}: ${esc(f.say.charAt(0).toLowerCase()+f.say.slice(1))}</span></div><button class="btn" data-a="${f.act.a}">${esc(f.act.l)}</button></div>`
    :m?`<div class="vt good"><div><small>Your week</small><b>Nothing to fix. Keep going</b><span>${n} of ${m} are where they should be</span></div>${U.mark('good')}</div>`
    :'<div class="vt none"><div><small>Stats</small><b>Log a few days and this page starts talking</b></div></div>';
  U.paint(`<section class="vs"><header><h1>Stats</h1><small>last 7 days</small></header>${top}
    <div class="vl">${l.map(line).join('')}</div>
    <nav class="vn" aria-label="More"><button data-a="coach">Insights</button><button data-a="trends:works">What works</button><button data-a="ahead">Tomorrow</button><button data-a="report">My week</button></nav></section>`);
};
A.stat=function(id){if(id==='weight')return A.tab('path');A.trends(id)};
A.stats=function(){if(U.sh)U.closeSheetQuiet();U.tab='stats';U.render(true)};
})();
