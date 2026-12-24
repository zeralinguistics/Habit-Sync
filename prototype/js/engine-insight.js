/* engine-insight.js: what two months of data say. The real daily burn worked out from the log and the scale (with a range and a confidence word),
   the week by week table, the flat-scale check with its questions, the five health areas that the micronutrients add up to, and the stats on one scale.
   Loads after engine-v8.js. No DOM here. The calorie target never changes because of any of this: it already includes training, so nothing is eaten back. */
(function(){
'use strict';
const HS=window.HS=window.HS||{};
const E=HS.E,S=()=>E.S(),dkey=E.dkey,addDays=E.addDays;
const KCAL_KG=7700;
const round=(x,n)=>{n=n||1;return Math.round(x/n)*n};

/* A day counts as logged when all of it is there. A day with breakfast and lunch only reads as a day of eating very little, and pulls the burn down with it
   (since 0.16), so it is left out until the missing meal is explained: logged, skipped (d.skip), or answered the next morning (d.fd: 'ate' or 'skip').
   A meal the owner hardly ever eats is not missing. */
const MAIN=['breakfast','lunch','dinner'];
const hasMeal=(d,m)=>!!(d.done&&d.done[m])||(d.items||[]).some(i=>i.meal===m);
const most=d=>!!(d&&Object.keys(d.done||{}).filter(m=>d.done[m]).length>=2&&E.totals(d).k>=900);
let habS=null,habK='',hab=null;
function habit(){
  const s=S(),k=dkey()+'|'+Object.keys(s.days).length;if(habS===s&&habK===k)return hab;
  const by={},n={};MAIN.forEach(m=>{by[m]=[];n[m]=0});let all=0;
  for(let i=1;i<=42;i++){const d=s.days[addDays(dkey(),-i)];if(!most(d))continue;all++;MAIN.forEach(m=>{if(!hasMeal(d,m))return;n[m]++;const x=(d.items||[]).filter(q=>q.meal===m).reduce((a,q)=>{const f=E.food(q.name);return a+(f?E.nut(f,q.g).k:0)},0);if(x>=80)by[m].push(x)})}
  const mid=a=>{a=a.slice().sort((x,y)=>x-y);return a.length>=5?a[a.length>>1]:null};
  hab={eats:m=>all<8||n[m]/all>=.4,k:{breakfast:mid(by.breakfast),lunch:mid(by.lunch),dinner:mid(by.dinner)}};habS=s;habK=k;return hab;
}
E.eats=m=>habit().eats(m);   /* 0.18: whether the owner eats this meal at all (the reminders ask) */
/* the main meals nobody has explained yet */
E.openMeals=d=>MAIN.filter(m=>!hasMeal(d,m)&&!(d.skip&&d.skip[m])&&!(d.fd&&d.fd[m]==='skip')&&habit().eats(m));
E.halfDay=d=>most(d)&&E.openMeals(d).length>0;
const isLogged=d=>most(d)&&!E.openMeals(d).length;
E.isLogged=isLogged;
/* what was eaten on a day, for the sums: a whole day as it is; a meal answered with "ate" counts as the owner's usual one; otherwise null */
E.intake=function(d){
  if(!most(d))return null;let k=E.totals(d).k;
  for(const m of E.openMeals(d)){const u=habit().k[m];if(!(d.fd&&d.fd[m]==='ate')||!u)return null;k+=u}
  return k;
};
const keysBetween=(a,b)=>{const out=[];for(let k=a;k<=b;k=addDays(k,1))out.push(k);return out};

/* ======================== the real burn ======================== */
/* Over a window, what you ate (on the days you logged) minus the energy that left the body as weight is what you burned.
   It is pulled toward the formula when there is little data, and it comes with a range and a word: Learning, Rough or Solid. */
E.tdee=function(win){
  win=Math.max(14,Math.min(84,win||56));
  const s=S(),yest=addDays(dkey(),-1),in_={},eat=k=>k in in_?in_[k]:(in_[k]=E.intake(s.days[k]));
  /* with more than three days of the last seven missing, the number holds where it was instead of moving on guesses */
  let end=yest;for(let j=0;j<14;j++){const e=addDays(yest,-j);if(e<s.start)break;let c=0;for(let i=0;i<7;i++)if(eat(addDays(e,-i))!=null)c++;if(c>=4){end=e;break}}
  const first=addDays(end,-(win-1)),from=first<s.start?s.start:first;
  const ks=from>end?[]:keysBetween(from,end);
  const logged=ks.filter(k=>eat(k)!=null),n=logged.length;
  /* a weigh-in saved untouched repeats the day before: the burn is read from the measured ones (Predictions) */
  const fitW=E.trendFit||E.trendAt,weighIns=Object.keys(E.realWeights?E.realWeights():s.weights).filter(k=>k>=from&&k<=end).length;
  const w1=fitW(end),prior=E.maint(w1);
  const out={from:from,to:end,days:ks.length,logged:n,unlogged:ks.length-n,coverage:ks.length?n/ks.length:0,weighIns:weighIns,prior:prior,trend:w1,
    eaten:null,implied:null,est:prior,spread:null,conf:'Learning',perDay:null,kgWeek:null,held:end!==yest,ready:false,suspect:false,floor:null};
  if(ks.length<10||n<6||weighIns<4)return out;
  const eaten=logged.reduce((a,k)=>a+eat(k),0)/n;
  const w0=fitW(addDays(from,-1)),span=ks.length,perDay=(w1-w0)/span;
  const implied=eaten-perDay*KCAL_KG;
  const k=Math.min(.85,n/(n+21)),est=k*implied+(1-k)*prior;
  let spread=Math.max(100,900/Math.sqrt(n));
  if(out.coverage<.7)spread*=1.3;
  if(weighIns<n/2)spread*=1.2;
  out.eaten=Math.round(eaten);out.implied=Math.round(implied);out.est=round(est,10);out.spread=round(spread,10);
  out.conf=n>=28&&weighIns>=14&&out.coverage>=.7?'Solid':n>=14&&weighIns>=8?'Rough':'Learning';
  /* nobody burns less than about 1.15 times their resting energy: below that the log is missing food, so the number is held at that floor */
  const floor=Math.round(E.bmr(w1)*1.15/10)*10;out.floor=floor;
  if(implied<floor){out.suspect=true;out.est=Math.max(out.est,floor);if(out.conf==='Solid')out.conf='Rough'}
  out.perDay=perDay;out.kgWeek=perDay*7;out.ready=true;
  /* Samsung Health's own number for the same days, shown beside ours */
  const sam=ks.map(k2=>s.days[k2]).filter(d=>d&&d.hAct>0);
  if(sam.length>=7){const bmr=E.bmr(w1);out.samsung={days:sam.length,avg:Math.round(bmr+sam.reduce((a,d)=>a+d.hAct,0)/sam.length)}}
  return out;
};
/* the gap you are really running at the daily target, and what it adds up to on the scale */
E.gapPlan=function(m){
  m=m||E.tdee();
  const T=E.T(),plan=S().cfg.kcal,gap=Math.round(m.est-plan);
  return{target:T.kcal,plan:plan,burn:m.est,gap:gap,kgWeek:gap*7/KCAL_KG,camp:!!T.camp};
};

/* ======================== week by week ======================== */
E.weeklyEnergy=function(weeks){
  weeks=weeks||8;
  const s=S(),end=addDays(dkey(),-1),out=[];
  for(let i=0;i<weeks;i++){
    const e=addDays(end,-7*i),b=addDays(e,-6);
    if(e<s.start)break;
    const lo=b<s.start?s.start:b,ks=keysBetween(lo,e),logged=ks.filter(k=>isLogged(s.days[k]));
    const ate=logged.length?logged.reduce((a,k)=>a+E.totals(s.days[k]).k,0)/logged.length:null;
    const fitW=E.trendFit||E.trendAt,wIn=Object.keys(E.realWeights?E.realWeights():s.weights).filter(k=>k>=lo&&k<=e).length;
    const dw=fitW(e)-fitW(addDays(lo,-1));
    const implied=ate!=null&&logged.length>=4&&wIn>=2?ate-dw/ks.length*KCAL_KG:null;
    out.push({from:lo,to:e,days:ks.length,logged:logged.length,ate:ate!=null?Math.round(ate):null,dw:Math.round(dw*100)/100,implied:implied!=null?Math.round(implied):null,weighIns:wIn});
  }
  return out;
};

/* ======================== when the scale stands still ======================== */
E.PLATEAU_QS=[
  {id:'out',t:'Ate out or off the menu without logging',say:'Meals that are not logged hide calories, so what you really ate is more than the log shows.'},
  {id:'sleep',t:'Short sleep, exams or stress',say:'Short sleep and stress hold water, so the scale can sit still while you are still losing.'},
  {id:'train',t:'New or much harder training',say:'Harder training holds water in the muscles for a while, and the scale can stall because of it.'},
  {id:'salt',t:'Salty, spicy or heavy meals',say:'Salt holds water. A few salty days can hide a week of progress.'},
  {id:'time',t:'Weighed at different times of day',say:'Weigh at the same time, after the toilet and before food, so the readings compare.'}
];
E.insightAnswers=function(){const s=S();if(!s.insight||typeof s.insight!=='object')s.insight={};return s.insight};
E.setPlateauAnswer=function(id,on){
  const a=E.insightAnswers();a.q=a.q&&typeof a.q==='object'?a.q:{};
  if(on)a.q[id]=dkey();else delete a.q[id];
  E.save();return a.q;
};
/* answers count for two weeks, then they are asked again */
E.plateauAnswers=function(){const a=E.insightAnswers(),q=a.q||{},lim=addDays(dkey(),-14),out={};Object.keys(q).forEach(id=>{if(q[id]>=lim&&E.PLATEAU_QS.some(x=>x.id===id))out[id]=q[id]});return out};
E.plateau=function(){
  const s=S(),end=addDays(dkey(),-1),T=E.T();
  const from=addDays(end,-13);
  const fitW=E.trendFit||E.trendAt,weighIns=Object.keys(E.realWeights?E.realWeights():s.weights).filter(k=>k>=from&&k<=end).length;
  const res={flat:false,camp:!!T.camp,dw:null,weighIns:weighIns,lines:[],asked:E.plateauAnswers()};
  if(from<s.start||weighIns<6)return res;
  const dw=fitW(end)-fitW(addDays(from,-1));
  res.dw=Math.round(dw*100)/100;
  res.flat=dw>-.2&&!T.camp;
  if(!res.flat)return res;
  const m=E.tdee(),g=E.gapPlan(m);
  if(m.ready&&m.coverage<.7)res.lines.push('You logged '+m.logged+' of the last '+m.days+' days. The scale may be right and the log short.');
  if(m.ready&&m.eaten>=m.est-150)res.lines.push('On the days you logged, you ate about '+m.eaten.toLocaleString('en-GB')+' kcal against a real burn near '+m.est.toLocaleString('en-GB')+'. That is close to even, so a flat scale is what it should do.');
  else if(m.ready&&m.eaten<m.est-300)res.lines.push('Your log says about '+m.eaten.toLocaleString('en-GB')+' kcal a day against a burn near '+m.est.toLocaleString('en-GB')+', a gap the scale would show. Since it has not moved, some of what you ate is likely missing from the log or bigger than the entry.');
  else if(m.ready&&g.gap>=250)res.lines.push('At your target of '+g.plan.toLocaleString('en-GB')+' kcal and a burn near '+m.est.toLocaleString('en-GB')+', the gap is about '+g.gap+' kcal a day, which is '+Math.abs(g.kgWeek).toFixed(2)+' kg a week if you hit it every day.');
  if(weighIns<9)res.lines.push('Only '+weighIns+' weigh-ins in two weeks. More weigh-ins make the trend more honest.');
  E.PLATEAU_QS.forEach(q=>{if(res.asked[q.id])res.lines.push(q.say)});
  return res;
};

/* ======================== the five health areas ======================== */
/* each area is a few nutrients that matter for it. A "min" nutrient is a share of its target; a "max" one (sodium, saturated fat) is full marks at or under the target. */
E.HEALTH=[
  {id:'bones',t:'Bones',ic:'bone',keys:['ca','vd','mg','vk'],why:'Calcium, vitamin D, magnesium and vitamin K build and hold bone.'},
  {id:'blood',t:'Blood and energy',ic:'drop',keys:['fe','fo','b6','b2'],why:'Iron, folate and the B vitamins carry oxygen and turn food into energy.'},
  {id:'immune',t:'Immunity',ic:'shield',keys:['vc','va','zn','ve'],why:'Vitamins C, A and E and zinc keep the body\'s defences working.'},
  {id:'muscle',t:'Muscle and nerves',ic:'bolt',keys:['kk','mg','b1','zn'],why:'Potassium, magnesium, thiamine and zinc keep muscles and nerves firing.'},
  {id:'heart',t:'Heart',ic:'heart',keys:['kk','fi','na','sf'],why:'Potassium and fibre help; sodium and saturated fat are best kept under their limits.'}
];
const rda=k=>HS.RDA.find(r=>r.k===k);
const share=(r,x)=>{
  if(!r||!r.v)return null;
  if(r.kind==='max')return x<=r.v?1:Math.max(0,r.v/x);
  return Math.min(1,x/r.v);
};
const dayHasFood=d=>d&&!d.compact&&Object.keys(d.done||{}).filter(m=>d.done[m]).length>=2;
/* the average of a nutrient over the last n finished days that were logged (today only when nothing else is there yet) */
function avgNut(days){
  const s=S(),ks=[];for(let i=1;i<=days;i++)ks.push(E.keyOffset(-i));
  let ds=ks.map(k=>s.days[k]).filter(dayHasFood);
  if(!ds.length&&dayHasFood(s.days[dkey()]))ds=[s.days[dkey()]];
  const avg={};HS.NUT_COLS.forEach(c=>{avg[c]=0});
  ds.forEach(d=>{const n=E.nutrients(d);HS.NUT_COLS.forEach(c=>{avg[c]+=n.v[c]/ds.length})});
  return{n:ds.length,avg:avg};
}
E.healthAreas=function(days){
  days=days||7;
  const wk=avgNut(days),today=E.nutrients(E.day());
  return E.HEALTH.map(a=>{
    const rows=a.keys.map(k=>{const r=rda(k);if(!r)return null;const w=wk.avg[k]||0,t=today.v[k]||0;
      return{k:k,t:r.t,u:r.u,kind:r.kind,target:r.v,week:w,today:t,pw:share(r,w),pt:share(r,t),left:r.kind==='min'?Math.max(0,r.v-t):null}}).filter(Boolean);
    const sc=rows.length?rows.reduce((x,r)=>x+(r.pw==null?0:r.pw),0)/rows.length:0;
    const sct=rows.length?rows.reduce((x,r)=>x+(r.pt==null?0:r.pt),0)/rows.length:0;
    const low=rows.filter(r=>r.kind==='min'&&r.pw<.75).sort((x,y)=>x.pw-y.pw),high=rows.filter(r=>r.kind==='max'&&r.week>r.target);
    return{id:a.id,t:a.t,ic:a.ic,why:a.why,rows:rows,score:wk.n?sc:null,today:sct,state:!wk.n?'none':sc>=.85?'good':sc>=.6?'ok':'low',low:low,high:high,days:wk.n};
  });
};
/* the shared short names, so every nutrient fits one line */
E.SHORT={ca:'Calcium',vd:'Vitamin D',mg:'Magnesium',vk:'Vitamin K',fe:'Iron',fo:'Folate',b6:'Vitamin B6',b2:'Vitamin B2',vc:'Vitamin C',va:'Vitamin A',zn:'Zinc',ve:'Vitamin E',kk:'Potassium',b1:'Vitamin B1',fi:'Fibre',na:'Sodium',sf:'Sat. fat'};
/* every nutrient the five areas use, once, with the areas it counts for; lowest share first (a limit that is passed counts as low) */
E.healthNutrients=function(days){
  const map={};
  E.healthAreas(days||7).forEach(a=>a.rows.forEach(r=>{(map[r.k]=map[r.k]||Object.assign({areas:[],name:E.SHORT[r.k]||r.t},r)).areas.push(a.id)}));
  return Object.keys(map).map(k=>map[k]).sort((x,y)=>(x.pw||0)-(y.pw||0));
};
/* what to eat more of for one nutrient: dishes on the mess menu and your staples that carry it, best first, with how much a serving gives */
E.fixFoods=function(k,n){
  const j=HS.NUT_IX[k],r=rda(k),menu=new Set();
  ['breakfast','lunch','dinner'].forEach(m=>HS.menuFor(m,E.di()).forEach(x=>menu.add(x)));
  const pool=new Set(E.poolFor('lunch').concat(E.poolFor('dinner'),E.poolFor('breakfast'),E.poolFor('snack'),Array.from(menu)));
  return Array.from(pool).map(E.food).filter(f=>f&&f.n&&!f.out&&!f.sugar).map(f=>({f:f,x:(f.n[j]||0)*f.ug/100}))
    .filter(o=>o.x>0).sort((a,b)=>b.x-a.x).slice(0,n||4).map(o=>({name:o.f.name,x:o.x,pct:r&&r.v?Math.round(o.x/r.v*100):null,mess:menu.has(o.f.name)}));
};

/* ======================== the four stats on one scale ======================== */
/* Each stat is earned at its own pace (a workout gives 3 STR, a meal 1 VIT and a good calorie day 2), so the raw numbers
   cannot be compared. Shown as steady weeks of effort at that stat's pace: the same yardstick for all four. */
E.STAT_PACE={STR:9,VIT:35,AGI:7,SNS:14};
E.STAT_NAMES={STR:'Strength',VIT:'Vitality',AGI:'Agility',SNS:'Sense'};
E.STAT_HOW={STR:'Finished sessions',VIT:'Meals, protein, water',AGI:'Steps, walks and sport',SNS:'Sleep, weigh-ins, rehab'};
E.statsNorm=function(){
  const st=S().stats||{};
  return Object.keys(E.STAT_PACE).map(k=>{
    const raw=st[k]||0,x=raw/E.STAT_PACE[k];
    return{k:k,name:E.STAT_NAMES[k],how:E.STAT_HOW[k],raw:raw,lv:Math.floor(x),pct:x-Math.floor(x)};
  });
};

/* ======================== rank, the week, what fed the hunter today ======================== */
E.RANKS=['E','D','C','B','A','S'];
/* where you stand on the rank ladder: the level the next rank needs and how far the current level has filled */
E.rankInfo=function(){
  const L=E.lv(),idx=E.RANKS.indexOf(L.rank),next=E.RANKS[idx+1]||null,nextLevel=next?E.RANK_LV[next]:null,from=E.RANK_LV[L.rank];
  const xpToNext=next?Math.max(0,E.LVF(nextLevel)-S().aura):0;
  return{rank:L.rank,idx:idx,ranks:E.RANKS.slice(),level:L.L,locked:L.locked,from:from,next:next,nextLevel:nextLevel,levelsLeft:next?Math.max(0,nextLevel-L.L):0,
    xpToNext:Math.round(xpToNext),pct:next?Math.max(0,Math.min(1,(L.L-from+(L.locked?0:L.pct))/(nextLevel-from))):1,have:L.have,need:L.need,lvPct:L.pct};
};
E.PILLAR_IDS=['check','fuel','protein','move','rehab','water'];
/* the last seven days, oldest first, today last: how many pillars each one lit and whether it lit the streak */
/* back 1: the last seven finished days, without today */
E.weekDays=function(back){
  back=back||0;
  const today=dkey(),out=[],map=E.sparkStates().map,start=S().start;
  for(let i=6+back;i>=back;i--){
    const k=E.keyOffset(-i),p=E.pillarsFor(k),met=p.filter(x=>x.met).length,dt=new Date(k+'T12:00:00');
    /* the same verdict as the streak itself: lit, safe (pain day, rest pass, old shield), free, miss, open (today) or before the start */
    const state=map[k]||(k<start?'before':'miss');
    out.push({k:k,dow:'MTWTFSS'[(dt.getDay()+6)%7],today:k===today,met:met,pillars:p,state:state});
  }
  return out;
};
/* each pillar across the week: seven dots and a total */
E.weekPillars=function(back){
  const days=E.weekDays(back),tot={};
  E.PILLAR_IDS.forEach(id=>{tot[id]=days.filter(d=>d.pillars.some(p=>p.id===id&&p.met)).length});
  return{days:days,tot:tot,lit:days.filter(d=>d.state==='lit').length,kept:days.filter(d=>d.state==='lit'||d.state==='safe').length};
};
/* what each stat grew from today, and the one thing that would feed it next */
E.statToday=function(){
  const d=E.day(),plan=E.planFor(),rest=plan==='Rest'&&!d.sess,meals=Object.keys(d.done||{}).filter(m=>d.done[m]).length;
  /* lit by the same things that raise each stat (steps, any activity or cardio for Agility; a pain day also gives Sense) */
  const moved=!!d.stepsAward||!!d.cardio||E.actsOf(d).length>0,reh=!!(d.reh&&d.reh.done);
  return{
    STR:{fed:d.workout==='done',next:d.workout==='done'?'Fed today by your session':rest?'Grows on training days':'Finish today’s '+(d.sess||plan)+' session'},
    VIT:{fed:meals>=1||!!d.pAward||!!d.waterHit,next:d.pAward?'Fed today: protein target hit':meals?'Fed today by your meals':d.waterHit?'Fed today: water target hit':'Log a meal, hit protein or water'},
    AGI:{fed:moved,next:moved?'Fed today: you moved':'A walk, a swim, a game or your steps'},
    SNS:{fed:!!d.sleepAward||!!d.weighed||reh||d.workout==='pain',next:reh?'Fed today by your rehab':d.weighed?'Fed today by your weigh-in':d.sleepAward?'Fed today by your sleep':d.workout==='pain'?'Fed today: you listened to the pain':'Weigh in, log sleep or do rehab'}
  };
};
/* the closest locked pieces of gear, nearest first: what to chase next and what it asks for */
E.nextUnlocks=function(n){
  const c=E.counters(),out=[];
  HS.ITEMS.forEach(it=>{if(S().owned[it.id])return;const p=E.reqProgress(it,c);if(p.need>0&&p.text)out.push({it:it,p:p})});
  out.sort((a,b)=>b.p.pct-a.p.pct);
  return out.slice(0,n||2);
};
/* the stat that is furthest behind (a tie goes to the first in the list): what the Hunter tab points at */
E.weakStat=function(){
  const st=E.statsNorm();let w=st[0];
  st.forEach(x=>{if(x.lv+x.pct<w.lv+w.pct)w=x});
  return w;
};
})();
