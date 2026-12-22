/* engine-move.js: which day a step belongs to. No DOM.
   Health Connect and the phone count from midnight to midnight, but a walk at one in the morning belongs to the evening before it. So the night is cut:
   everything up to 2 am counts for the day before, and when the sleep log says you fell asleep later than that (before 6 am), everything up to then.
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
  const c=S().cfg.dayStart,base=Math.min(2,c==null?3:c)*60,d=S().days[date],b=d?d.bed:null;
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
E.moveNight=function(date,f){
  const r=(S().mv||{})[date];if(!r)return 0;
  const c=E.cutOf(date),now=new Date();
  if(E.dateKey(now)===date&&now.getHours()*60+now.getMinutes()<c)return r[f];
  let v=0;const m=f==='s'?r.t:r.u;Object.keys(m).forEach(k=>{if(+k<=c&&m[k]>v)v=m[k]});
  /* energy that arrived late: what those steps cost */
  if(f==='a')v=Math.max(v,E.moveNight(date,'s')*.0005*(E.trend()||80));
  return Math.min(r[f],Math.round(v));
};
/* the steps or active kcal of an app day, or null when nothing is known of that date */
E.moveDay=function(k,f){const r=(S().mv||{})[k],n=(S().mv||{})[next(k)];return r||n?Math.max(0,(r?r[f]-E.moveNight(k,f):0)+(n?E.moveNight(next(k),f):0)):null};
/* writes them into the log. A day that is over can grow; it only shrinks by the small hours that belong to the day before. */
E.moveApply=function(k){
  const d=S().days[k],r=(S().mv||{})[k];if(!d)return false;let ch=false;
  [['s','hSteps'],['a','hAct']].forEach(x=>{
    const f=x[0],h=x[1],v=E.moveDay(k,f),old=+d[h]||0;if(v==null||v===old)return;
    if(k!==E.dkey()&&v<old&&!(r&&r[f]>=old&&E.moveNight(k,f)>0))return;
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
})();
