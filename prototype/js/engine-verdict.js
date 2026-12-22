/* engine-verdict.js: what each number means, since version 0.15. No DOM here. The owner looked at Stats and said "I only see numbers, I don't know what to use them for".
   So every number gets a verdict: good, watch or fix (none while there is too little to say), one sentence that answers a plain question, what the number is for,
   and at most one thing to do about it. Judged on the last seven finished days, the same days as the averages (E.trendOf). Pain days and rest days never count against you,
   a camp week never asks for less food, nothing here is about how a body looks, and no sentence explains how sure it is.
   E.verdict(id) gives {id, st, say, why, days, act}; days is one entry per day: 1 landed, 0 not, null nothing logged. E.verdicts() is the list of the Stats tab,
   E.verdictFirst() the one to start with. Loads after engine-predict.js and engine-mood.js. */
(function(){
'use strict';
const HS=window.HS=window.HS||{},E=HS.E;
const S=()=>E.S(),key=n=>E.keyOffset(-n);
const nf=x=>Math.round(x).toLocaleString('en-US'),r1=x=>Math.round(x*10)/10;
const mean=a=>a.length?a.reduce((x,y)=>x+y,0)/a.length:null;
const WHY={weight:'The line that matters. One morning is mostly water.',ate:'Food decides how fast the weight moves.',protein:'Keeps your muscle while the weight goes.',water:'Keeps your lifts strong and your head clear.',
  sleep:'Muscle is repaired at night, and a rested day is less hungry.',training:'Tells your body to keep its muscle.',steps:'The easiest way to burn more without eating less.',
  recovery:'How ready you are for a hard day.',strain:'How hard your day was, from 0 to 21.',burned:'What your body used in a day, resting and moving.'};
/* the last seven finished days, oldest first; days before the log began are left out */
const week=()=>[7,6,5,4,3,2,1].map(key).filter(k=>k>=S().start);
const hm=h=>{const m=Math.round(h*60);return Math.floor(m/60)+' h'+(m%60?' '+m%60:'')};
const out=(id,st,say,days,act)=>({id:id,st:st,say:say,why:WHY[id],days:days||[],act:act||null});
const pts=id=>{const T=E.trendOf(id,28);return{T:T,v:T.pts.slice(-7).filter(p=>p.k>=S().start)}};
const inRange=(k,v)=>{const d=S().days[k],T=E.T();return d&&d.closed&&!d.compact?!!d.calOk:v>=T.lo&&v<=T.hi};

const J={
  weight(){
    const s=S(),n=Object.keys(s.weights).filter(k=>k>=key(14)).length,camp=E.campInfo&&E.campInfo();
    if(n<4)return out('weight','none','Weigh in a few mornings and the line begins',[],{t:'Weigh in tomorrow morning',l:'Check in',a:'node:weigh'});
    const g=E.gateAhead(),w=E.trendAt(key(7))-E.trend();
    if(E.trend()<=s.cfg.goalW)return out('weight','good','You are at your goal. Hold it here');
    if(camp)return out('weight','good','Holding steady, as a camp week should');
    const pw=g&&g.perWeek!=null?-g.perWeek:w;
    if(w>.9)return out('weight','fix','Down '+r1(w)+' kg in a week, faster than the plan',[],{t:'Eat your full '+nf(E.T().kcal)+' kcal',l:'Open energy',a:'energy'});
    if(pw>=.15)return out('weight','good','Down '+r1(pw)+' kg a week'+(g&&g.goal?', '+g.goal.kg+' kg around '+g.goal.say:''));
    return out('weight','fix',pw<-.15?'Up '+r1(-pw)+' kg a week':'Level for two weeks',[],{t:'See what holds the line level',l:'Open energy',a:'energy'});
  },
  ate(){
    const P=pts('ate'),v=P.v.filter(p=>p.v!=null),T=E.T();if(v.length<3)return out('ate','none','Log three days and this answers',P.v.map(p=>p.v==null?null:1),{t:'Log your next meal',l:'Log a meal',a:'addFood'});
    const days=P.v.map(p=>p.v==null?null:inRange(p.k,p.v)?1:0),n=days.filter(x=>x===1).length,a=mean(v.map(p=>p.v)),hi=v.filter(p=>p.v>T.hi).length,lo=v.filter(p=>p.v<T.lo).length,r=nf(T.lo)+' and '+nf(T.hi)+' kcal';
    if(n>=Math.ceil(v.length*.7))return out('ate','good','In your range '+n+' of '+v.length+' days',days);
    if(a>T.hi)return out('ate','fix',nf(a-T.kcal)+' kcal over target on average',days,{t:'Stay between '+r,l:'Open energy',a:'energy'});
    if(a<T.lo)return out('ate','fix',nf(T.kcal-a)+' kcal under target on average',days,{t:'Eat up to at least '+nf(T.lo)+' kcal',l:'Log a meal',a:'addFood'});
    return out('ate','watch',lo&&hi?'Right on average, uneven days':'Right on average, '+(lo||hi)+' days '+(lo?'too low':'too high'),days,{t:'Keep each day between '+r,l:'Open energy',a:'energy'});
  },
  protein(){
    const P=pts('protein'),v=P.v.filter(p=>p.v!=null),t=E.T().protein;if(v.length<3)return out('protein','none','Log three days and this answers',P.v.map(p=>p.v==null?null:1),{t:'Log your next meal',l:'Log a meal',a:'addFood'});
    const days=P.v.map(p=>p.v==null?null:p.v>=t?1:0),n=days.filter(x=>x===1).length,miss=v.filter(p=>p.v<t),say='Reached on '+n+' of '+v.length+' days',q=n/v.length;
    if(q>=.7)return out('protein','good',say,days);
    const gap=mean(miss.map(p=>t-p.v)),bk=E.backupFood&&E.backupFood();
    return out('protein',q>=.4?'watch':'fix',say+', short by '+Math.round(gap)+' g on the others',days,{t:bk&&bk.p>=10&&gap<=bk.p*1.5?'One scoop of your powder closes it':'Put '+Math.max(5,Math.round(gap/3/5)*5)+' g more in each meal',l:'Add protein',a:'addFood'});
  },
  water(){
    const ks=week(),t=S().cfg.water,days=ks.map(k=>{const d=S().days[k];return d&&d.water>0?(d.waterHit||d.water>=t?1:0):0}),n=days.filter(Boolean).length;
    if(ks.length<3||!ks.some(k=>S().days[k]&&S().days[k].water>0))return out('water','none','Tap the drop on Today when you drink',ks.map(()=>null),{t:'Drink a glass now',l:'Add 250 ml',a:'water'});
    const q=n/ks.length;return out('water',q>=.7?'good':q>=.4?'watch':'fix','Reached on '+n+' of '+ks.length+' days',days,q>=.7?null:{t:'One bottle before lunch, one before dinner',l:'Add 250 ml',a:'water'});
  },
  sleep(){
    const P=pts('sleep'),v=P.v.filter(p=>p.v!=null);if(v.length<3)return out('sleep','none','Add three nights and this answers',P.v.map(p=>p.v==null?null:1),{t:'Add last night',l:'Add sleep',a:'sleepSheet'});
    const a=mean(v.map(p=>p.v)),days=P.v.map(p=>p.v==null?null:p.v>=7?1:0),st=a>=7.2?'good':a>=6.5?'watch':'fix';
    return out('sleep',st,st==='good'?'Enough on '+days.filter(x=>x===1).length+' of '+v.length+' nights':hm(a)+' a night, you need '+hm(E.SLEEP_NEED),days,st==='good'?null:{t:'In bed by '+E.clock(E.tonight().bed)+' tonight',l:'See tonight',a:'ahead'});
  },
  training(){
    const ks=week(),D=ks.map(k=>S().days[k]||{}),n=D.filter(d=>d.workout==='done').length,ex=D.filter(d=>d.workout==='pain'||d.workout==='pass').length;
    const days=ks.map((k,i)=>D[i].workout==='done'?1:D[i].workout==='pain'||D[i].workout==='pass'||E.planFor(k)==='Rest'?null:0);
    if(ks.length<4)return out('training','none','Your first week fills this in',days,null);
    const st=n>=4||n+ex>=5?'good':n+ex>=3?'watch':'fix',plan=E.day().sess||E.planFor(),done=E.day().workout==='done';
    return out('training',st,n+' session'+(n===1?'':'s')+' in seven days'+(ex?', '+ex+' day'+(ex===1?'':'s')+' off for good reason':''),days,st==='good'?null:done?{t:'Today is done. Keep the rhythm',l:'See your muscles',a:'muscles'}:{t:plan==='Rest'?'Rest today, train tomorrow':plan+' is next',l:plan==='Rest'?'See your muscles':'Open '+plan,a:plan==='Rest'?'muscles':'node:gym'});
  },
  steps(){
    const P=pts('steps'),v=P.v.filter(p=>p.v!=null);if(v.length<3)return out('steps','none','Connect Samsung Health and this fills in',P.v.map(()=>null),{t:'Let the app read your steps',l:'Connect',a:'set_:samsung'});
    const a=mean(v.map(p=>p.v)),c=P.T.change,st=a>=8000?'good':a>=6000?'watch':'fix';
    return out('steps',st,nf(Math.round(a/100)*100)+' a day'+(c==null||Math.abs(c)<.1?'':c>0?', more than before':', fewer than before'),P.v.map(p=>p.v==null?null:p.v>=8000?1:0),st==='good'?null:{t:'A 20 minute walk after dinner adds 2,000',l:'Add a walk',a:'activity'});
  },
  recovery(){
    const P=pts('recovery'),v=P.v.filter(p=>p.v!=null);if(v.length<3)return out('recovery','none','Add your sleep and this answers',P.v.map(()=>null),{t:'Add last night',l:'Add sleep',a:'sleepSheet'});
    const a=mean(v.map(p=>p.v)),st=a>=67?'good':a>=45?'watch':'fix';
    return out('recovery',st,st==='good'?'Ready to train hard on most days':st==='watch'?'Train as planned, nothing extra':'Your body asks for an easier week',P.v.map(p=>p.v==null?null:p.v>=67?1:0),st==='good'?null:{t:'In bed by '+E.clock(E.tonight().bed)+' tonight',l:'See tonight',a:'ahead'});
  },
  strain(){
    const P=pts('strain'),v=P.v.filter(p=>p.v!=null);if(v.length<3)return out('strain','none','Fills in as you train and walk',P.v.map(()=>null));
    const a=mean(v.map(p=>p.v)),r=mean(P.v.map(p=>E.recoveryOf(p.k).v).filter(x=>x!=null)),st=a>=16&&r!=null&&r<50?'watch':'good';
    return out('strain',st,st==='watch'?'Hard days on low recovery':a>=14?'Hard days, and you recover from them':a>=9?'A steady, active week':'An easy week',[],st==='watch'?{t:'Make tomorrow an easy one',l:'See tomorrow',a:'ahead'}:null);
  },
  burned(){
    const P=pts('burned'),v=P.v.filter(p=>p.v!=null);if(v.length<3)return out('burned','none','Fills in as you train and walk',P.v.map(()=>null));
    const ate=pts('ate').v.filter(p=>p.v!=null).map(p=>{const b=P.v.find(x=>x.k===p.k);return b&&b.v!=null?b.v-p.v:null}).filter(x=>x!=null),g=mean(ate);
    return out('burned','good',g==null?'What a normal day of yours uses':g>0?nf(g)+' kcal more than you ate':nf(-g)+' kcal less than you ate',[]);
  }
};
let memo={},rev=-1,min='';
/* kept until something is saved or the hour changes (the bedtime moves with the evening) */
E.verdict=function(id){
  if(!J[id])return null;const t=E.dkey()+Math.floor(E.nowMin()/30);if(rev!==E.rev||min!==t){memo={};rev=E.rev;min=t}
  return memo[id]||(memo[id]=J[id]());
};
E.VERDICTS=['weight','ate','protein','water','sleep','training','steps'];
E.verdicts=()=>E.VERDICTS.map(E.verdict);
/* where to start: what has to be fixed before what to keep an eye on, and the ones that carry the others first */
const FIRST=['sleep','protein','ate','weight','training','water','steps'];
E.verdictFirst=function(){
  const l=E.verdicts(),by=st=>FIRST.map(id=>l.find(v=>v.id===id)).find(v=>v.st===st&&v.act);
  return by('fix')||by('watch')||(l.filter(v=>v.st==='good').length?null:by('none'))||null;
};
})();
