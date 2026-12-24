/* ui-dials.js: what Recovery, Strain and Sleep mean. Tapping a dial on Today opens one sheet that fits one screen: the number and where it sits on its scale,
   what it is in one plain sentence, what moved it, and what to do today. Also the quick sleep log. Loads after ui-session.js. */
(function(){
'use strict';
const HS=window.HS=window.HS||{};
const E=HS.E,F=HS.fx,U=HS.ui;
const esc=U.esc,fmt=U.fmt,IC=U.IC,$=U.$,A=U.act;
const ZONE=U.ZONE,fmtH=U.fmtH;
const zoneWord={green:'Ready to push',yellow:'Train as planned',red:'Go easy today'};
const zoneOf=rec=>rec.light==='red'?'Rehab only today':zoneWord[rec.zone];

function scale(kind,W){
  if(kind==='rec'){const v=W.recovery.v;return `<div class="dl-sc"><div class="dl-bar rec"><i style="left:0;width:33%;background:${ZONE.red}"></i><i style="left:33%;width:33%;background:${ZONE.yellow}"></i><i style="left:66%;width:34%;background:${ZONE.green}"></i>${v==null?'':'<u style="left:'+v+'%"></u>'}</div>
    <div class="dl-ax"><span>Low</span><span>Medium</span><span>High</span></div></div>`}
  if(kind==='str'){const B=W.band,v=W.strain.v;return `<div class="dl-sc"><div class="dl-bar str"><i class="zn" style="left:${B[0]/21*100}%;width:${(B[1]-B[0])/21*100}%"></i><u style="left:${Math.min(100,v/21*100)}%"></u></div>
    <div class="dl-ax"><span>0</span><span>7</span><span>14</span><span>21</span></div></div>`}
  /* sleep: the last seven nights against what you need */
  const ks=[];for(let i=6;i>=0;i--)ks.push(E.keyOffset(-i));
  const hs=ks.map(k=>E.sleepOf(k).h),mx=Math.max(E.SLEEP_NEED+1,Math.max.apply(null,hs.map(h=>h||0)));
  return `<div class="dl-sc"><div class="dl-nights">${hs.map((h,i)=>`<span class="${i===6?'now':''}"><i style="height:${h==null?3:Math.max(6,h/mx*100)}%;${h!=null&&h<E.SLEEP_NEED-1?'':''}"></i><em>${'MTWTFSS'[(new Date(ks[i]+'T12:00:00').getDay()+6)%7]}</em></span>`).join('')}<b style="bottom:calc(${E.SLEEP_NEED/mx*100}% * .72 + 16px)"></b></div></div>`;
}
const row=(t,v,p,c)=>`<div class="dl-r"><span>${esc(t)}</span><em>${v}</em>${p==null?'':'<i><u style="width:'+Math.round(Math.max(0,Math.min(1,p))*100)+'%;background:'+(c||'#b48cff')+'"></u></i>'}</div>`;

A.dial=function(kind){
  F.play('nav');
  U.sh={type:'dial',kind:kind};
  const W=E.whoop(),d=E.day(),rec=W.recovery,str=W.strain,sl=W.sleep;
  let title,big,word,wcol,what,rows,todo,foot,link='';
  const lk=(a,t,v)=>`<button class="dl-lk" data-a="${a}">${t}<em>${esc(v||'')}</em>${IC.chev}</button>`;
  if(kind==='rec'){
    title='Recovery';big=rec.v==null?'–':rec.v+'%';word=rec.v==null?'Not known yet':zoneOf(rec);wcol=rec.v==null?'#a99bd6':ZONE[rec.zone];
    what='How ready your body is today, from last night’s sleep, how hard yesterday was, your pain check and your resting heart rate. Ticking habits does not change it.';
    rows=rec.parts?rec.parts.map(p=>row(p.t,Math.round(p.x*100)+'%',p.x,p.x>=.7?ZONE.green:p.x>=.4?ZONE.yellow:ZONE.red)).join(''):'<div class="dl-none">Add last night’s sleep and this fills in.</div>';
    link=lk('trends:recovery','Four weeks','Trends');todo=W.todo;foot=rec.v==null?'<button class="btn" data-a="sleepSheet">Add last night’s sleep</button>':'<button class="btn ghost" data-a="close">Done</button>';
  }else if(kind==='str'){
    title='Strain';big=str.v.toFixed(1)+'<small> of 21</small>';word=str.zone==='allout'?'All out':str.zone==='high'?'High':str.zone==='moderate'?'Moderate':'Light';wcol=STR_C;
    what='How hard your body has worked so far today, from 0 to 21. Your range comes from your recovery.';
    const act=E.energyDay(d);
    rows=row('Active energy',fmt(str.kcal)+' kcal',Math.min(1,str.kcal/1200),STR_C)+row('Steps',d.hSteps||+d.steps?fmt(d.hSteps||+d.steps):'–',Math.min(1,(d.hSteps||+d.steps||0)/12000),STR_C)+row('Workout',d.workout==='done'?'Done':d.workout==='pain'?'Pain day':'Not yet',d.workout==='done'?1:0,STR_C)+(E.actMin(d)?row('Sport and walks',E.actMin(d)+' min',Math.min(1,E.actMin(d)/90),STR_C):'');
    todo=rec.v==null?'Add your sleep to get a range for today.':W.over?'You are past your range. A walk is fine, no more hard work.':str.v<W.band[0]?(W.done?'Your session is done. A walk is plenty.':W.off?'A light day: your rehab and a walk are enough.':W.rest?'A walk or a game is enough. Rest days stay easy.':'Room for '+(W.band[0]-str.v).toFixed(0)+' more. Your '+(d.sess||E.planFor())+' session is the way to use it.'):'You are in your range. Keep the rest of the day easy.';
    const mu=E.muscles(),nf=Object.keys(mu).filter(m=>mu[m].fresh).length;
    link=lk('muscles','Muscles',nf+' of '+Object.keys(mu).length+' fresh')+lk('trends:strain','Four weeks','Trends');
    foot='<button class="btn" data-a="activity">+ Log activity</button>';
  }else{
    title='Sleep';big=sl.h==null?'–':fmtH(sl.h);word=sl.h==null?'Not logged':sl.short>0?'Short by '+fmtH(sl.short):'Slept enough';wcol=sl.h==null?'#a99bd6':ZONE[sl.zone];
    what='Last night against the '+E.SLEEP_NEED+' hours the plan asks for. Sleep is the biggest part of recovery, and it is also when most of your training sinks in.';
    const st=sl.stages;
    rows=sl.h==null?'<div class="dl-none">Log it here or let Samsung Health fill it in.</div>':row('Slept',fmtH(sl.h),sl.pct/100,'#b48cff')+(st?row('Deep',fmtH(st.deep/60),st.deep/120,'#7aa8ff')+row('REM',fmtH(st.rem/60),st.rem/120,'#b48cff')+row('Light',fmtH(st.light/60),st.light/300,'#8b83ad'):'');
    todo=sl.h==null?'Add last night’s sleep.':sl.short>0?'Be in bed '+(sl.short>=1?'an hour':'half an hour')+' earlier tonight.':'Keep the same bedtime tonight.';
    link=lk('ahead','Tonight','In bed by '+E.clock(E.tonight().bed))+lk('sleepPage','Your nights',(()=>{const P=E.sleepPage();return P.steady?P.steady+' hours':P.avg!=null?'Week '+fmtH(P.avg):'Two weeks'})());
    foot='<button class="btn" data-a="sleepSheet">'+(sl.h==null?'Add last night’s sleep':'Change last night’s sleep')+'</button>';
  }
  U.openSheet(title,`<div class="dl">
    <div class="dl-hero"><b style="color:${wcol}">${big}</b><span style="color:${wcol}">${esc(word)}</span></div>
    ${scale(kind,W)}
    <p class="dl-what">${what}</p>
    <div class="dl-rows">${rows}</div><div class="dl-lks">${link}</div>
    <div class="dl-todo"><small>TODAY</small><b>${esc(todo)}</b></div></div>`,foot);
};
const STR_C='#35e0ff';

/* ---------------- last night's sleep, in two taps ---------------- */
A.sleepSheet=function(){
  const cur=E.day().sleep!=null?E.day().sleep:E.day().hSleep!=null?E.day().hSleep:7;
  U.sh={type:'sleep',h:Math.round(cur*2)/2};
  U.openSheet('Last night’s sleep',`<div class="slp"><div class="slp-n"><button data-a="slpStep:-.5" aria-label="Half an hour less">−</button><div><b id="slpH">${fmtH(U.sh.h)}</b><span>slept</span></div><button data-a="slpStep:.5" aria-label="Half an hour more">+</button></div>
    <div class="slp-q">${[5,6,7,8,9].map(h=>`<button data-a="slpSet:${h}" aria-pressed="${U.sh.h===h}">${h} h</button>`).join('')}</div></div>`,'<button class="btn" data-a="slpSave">Save</button>');
};
A.slpStep=function(v){U.sh.h=Math.max(2,Math.min(12,U.sh.h+ +v));F.play('tick',120);const e=$('#slpH');if(e)e.textContent=fmtH(U.sh.h)};
A.slpSet=function(v){U.sh.h=+v;F.play('tick',120);U.keepScroll(()=>A.sleepSheetRedraw())};
A.sleepSheetRedraw=function(){const h=U.sh.h;A.sleepSheet();U.sh.h=h;const e=$('#slpH');if(e)e.textContent=fmtH(h);document.querySelectorAll('.slp-q button').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.a==='slpSet:'+h)))};
A.slpSave=function(){
  const h=U.sh.h,d=E.day();
  if(d.sleepAward){d.sleep=h;E.save();E.emit('sleep',{h:h})}else E.logSleep(h);
  F.play('quest');F.vib([10,20]);U.closeSheet();
  U.sys('Sleep saved: '+fmtH(h)+'.','good',true);
};
})();
