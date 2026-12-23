/* engine-move.js: which day a step belongs to. No DOM.
   Health Connect and the phone count from midnight to midnight, but a walk at one in the morning belongs to the evening before it. So the night is cut:
   everything up to the end of the app's day (5 am; sooner after an early night, see E.startOf) counts for the day before, and when the sleep log says you fell asleep
   later than that (before 6 am), everything up to then.
   Samsung Health may store a whole day as one block, which cannot be cut afterwards. That is why the total is also written down as the night goes on:
     S.mv[date] = {s: steps since midnight, a: active kcal since midnight, t: {minute: steps by then}, u: {minute: kcal by then}}   (minutes 10 to 360)
   A day's steps are its date's total, less its own small hours, plus the small hours of the next date. StepsLive.java follows the same rule. */
(function(){
'use strict';
const HS=window.HS=window.HS||{};
const E=HS.E,S=()=>E.S(),LAST=360;
const next=k=>E.addDays(k,1);
E.dateKey=t=>{const x=t==null?new Date():new Date(t);return isNaN(x)?'':x.getFullYear()+'-'+String(x.getMonth()+1).padStart(2,'0')+'-'+String(x.getDate()).padStart(2,'0')};
/* the minute of that date at which the day before it ends */
E.cutOf=function(date){
  const base=E.startOf(date),d=S().days[date],b=d?d.bed:null;
  return b!=null&&b>base&&b<=LAST?b:base;
};
const slot=m=>Math.min(LAST,Math.max(10,Math.ceil(m/10)*10));
const row=date=>{const s=S();s.mv=s.mv||{};return s.mv[date]=s.mv[date]||{s:0,a:0,t:{},u:{}}};
/* a total since midnight, as known at that minute of the date (null: only the total is known). Totals only grow. */
E.movePut=function(date,f,v,min){
  v=Math.round(+v||0);if(!/^\d{4}-\d\d-\d\d$/.test(date)||!(v>0))return;
  const r=row(date);if(v>r[f])r[f]=v;
  if(min!=null&&min>=0&&min<=LAST){const m=f==='s'?r.t:r.u,k=slot(min);if(v>(m[k]||0))m[k]=v}
  const ks=Object.keys(S().mv).sort();while(ks.length>10)delete S().mv[ks.shift()];
};
/* what was walked (f 's') or burned (f 'a') on that date before the cut */
E.moveNight=function(date,f,cut){
  const r=(S().mv||{})[date];if(!r)return 0;
  const c=cut==null?E.cutOf(date):cut,now=new Date();
  if(E.dateKey(now)===date&&now.getHours()*60+now.getMinutes()<c)return r[f];
  let v=0;const m=f==='s'?r.t:r.u;Object.keys(m).forEach(k=>{if(+k<=c&&m[k]>v)v=m[k]});
  /* energy that arrived late: what those steps cost */
  if(f==='a')v=Math.max(v,E.moveNight(date,'s',c)*.0005*(E.trend()||80));
  return Math.min(r[f],Math.round(v));
};
/* the steps or active kcal of an app day, or null when nothing is known of that date */
E.moveDay=function(k,f){const r=(S().mv||{})[k],n=(S().mv||{})[next(k)];return r||n?Math.max(0,(r?r[f]-E.moveNight(k,f):0)+(n?E.moveNight(next(k),f):0)):null};
/* writes them into the log. A day that is over can grow; it only shrinks by the small hours that belong to the day before,
   and by those it was given before the sleep log told that the next day had begun early. */
E.moveApply=function(k){
  const d=S().days[k],r=(S().mv||{})[k];if(!d)return false;let ch=false;
  [['s','hSteps'],['a','hAct']].forEach(x=>{
    const f=x[0],h=x[1],v=E.moveDay(k,f),old=+d[h]||0;if(v==null||v===old)return;
    const nk=next(k),base=(E.cfg().dayStart||0)*60,lent=E.cutOf(nk)<base&&(S().mv||{})[nk]?E.moveNight(nk,f,base)-E.moveNight(nk,f):0;
    if(k!==E.dkey()&&v<old&&!(lent>0&&old<=v+lent)&&!(r&&r[f]>=old&&E.moveNight(k,f)>0))return;
    if(f==='s'){if(v>0&&(!(+d.steps>0)||+d.steps===old||+d.steps<v))d.steps=String(v)}
    d[h]=v;ch=true;
  });
  return ch;
};
/* records of a few minutes each, when an app writes them: [{a: start, b: end, n: amount, src}] in ms. The fullest source wins, none are added together. */
E.moveFine=function(date,f,list){
  const day0=new Date(date+'T00:00:00').getTime(),by={};
  list.forEach(x=>{const a=(x.a-day0)/6e4,b=(x.b-day0)/6e4;if(a>=0&&b>a&&b-a<=60&&b<=LAST&&x.n>0)(by[x.src||'']=by[x.src||'']||[]).push([b,x.n])});
  const r=(S().mv||{})[date];
  Object.keys(by).forEach(s=>{let sum=0;by[s].sort((p,q)=>p[0]-q[0]).forEach(p=>{sum+=p[1];if(r&&sum<=r[f]*1.02+1)E.movePut(date,f,Math.min(sum,r[f]),p[0])})});
};
/* what the phone's own step counter noted while the app was closed: {date: {s, t}} */
E.moveFromPhone=function(o){
  Object.keys(o||{}).forEach(date=>{const x=o[date];if(!x||typeof x!=='object')return;E.movePut(date,'s',x.s);Object.keys(x.t||{}).forEach(m=>E.movePut(date,'s',x.t[m],+m))});
};
/* the day's activity beside the steps: minutes and kcal, each with its goal.
   m0: active minutes that make no steps (lifts, swimming, cycling); a walked minute is about 102 steps. The energy is the one the strain is made of, and its goal
   is where today's strain range begins, so it asks for less after a bad night. per: kcal of one more step, from the day itself once it is long enough. */
E.STEP_MIN=102;
E.activity=function(k){
  k=k||E.dkey();const d=S().days[k]||{},n=Math.round(+d.hSteps||+d.steps||0),gym=d.workout==='done'?Math.max(20,Math.min(150,+(d.hWork&&d.hWork.min)||+(d.mins&&d.mins.lift)||45)):0;
  const m0=gym+E.actsOf(d).filter(a=>/^(swim|cycle|other)$/.test(a.type)).reduce((m,a)=>m+(+a.min||0),0),kcal=E.strainOf(k).kcal;
  const b=(E.whoop(k)||{}).band||[10,14],aim=Math.max(5,b[0]>0?b[0]:b[1]*.6);
  return{steps:n,goal:E.stepGoal?E.stepGoal():8000,m0:Math.round(m0),min:Math.round(m0+n/E.STEP_MIN),minGoal:60,kcal:kcal,kcalGoal:Math.round((E.STRAIN_BASE-E.STRAIN_TAU*Math.log(1-Math.min(18,aim)/21))/10)*10,
    per:Math.round(1e4*(n>1500&&kcal>0?Math.max(.025,Math.min(.07,kcal/n)):.0005*(E.trend()||80)))/1e4};
};
})();
