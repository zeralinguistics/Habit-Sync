/* engine-whoop.js: Recovery, Strain and Sleep, the three numbers of the Today screen, read the way WHOOP reads a day. No DOM here.
   Recovery is how ready the body is for today and is worked out from what happened BEFORE today's habits: last night's sleep, how hard yesterday was,
   resting heart rate against its own baseline (when Samsung Health has it) and the pain check. Ticking a habit today never moves it.
   Strain is how hard the body has worked so far today (0 to 21, a curve that gets harder to climb). Sleep is last night against what you need.
   The calorie target never changes because of any of this. Loads after engine-insight.js. */
(function(){
'use strict';
const HS=window.HS=window.HS||{};
const E=HS.E,S=()=>E.S(),dkey=E.dkey,addDays=E.addDays;
const clamp=(x,a,b)=>Math.max(a,Math.min(b,x));
const r1=x=>Math.round(x*10)/10;

E.SLEEP_NEED=7.5;                       /* hours a night the plan asks for */
E.STRAIN_TAU=600;                       /* kcal of active energy at which a day reaches about two thirds of the scale */
E.STRAIN_BASE=100;                      /* the first 100 active kcal are just being awake */

/* ---------------- sleep ---------------- */
E.sleepOf=function(k){
  k=k||dkey();const d=S().days[k];
  const h=d&&(d.sleep!=null?+d.sleep:d.hSleep!=null?+d.hSleep:null);
  if(h==null||!isFinite(h))return{h:null,pct:null,zone:null,need:E.SLEEP_NEED,stages:null,short:null};
  const pct=Math.round(clamp(h/E.SLEEP_NEED,0,1)*100),st=d.hSleepSt||null;
  return{h:Math.round(h*100)/100,pct:pct,zone:pct>=85?'green':pct>=65?'yellow':'red',need:E.SLEEP_NEED,stages:st,short:Math.max(0,Math.round((E.SLEEP_NEED-h)*100)/100)};
};

/* ---------------- strain: 0 to 21 ---------------- */
E.strainOf=function(k){
  k=k||dkey();const d=S().days[k];
  if(!d)return{v:0,kcal:0,zone:'light',pct:0,src:'none'};
  const en=E.energyDay(d,k),act=en.act!=null?en.act:0;
  const load=Math.max(0,act-E.STRAIN_BASE),v=r1(21*(1-Math.exp(-load/E.STRAIN_TAU)));
  return{v:v,kcal:Math.round(act),zone:v>=18?'allout':v>=14?'high':v>=10?'moderate':'light',pct:v/21,src:en.src||'est'};
};

/* ---------------- recovery: how ready you are today ---------------- */
E.rhrBase=function(k){
  const s=S(),xs=[];
  for(let i=1;i<=14;i++){const d=s.days[addDays(k,-i)];if(d&&d.hRhr>25&&d.hRhr<150)xs.push(d.hRhr)}
  return xs.length>=3?xs.reduce((a,x)=>a+x,0)/xs.length:null;
};
/* the pain check that counts for a day: its own, else the day before's (never today's check for a past day) */
function lightFor(k){
  const s=S();
  for(let i=0;i<2;i++){const d=s.days[addDays(k,-i)];if(d&&E.checkedIn&&E.checkedIn(d.reh))return E.light(d.reh)}
  return null;
}
/* the score itself, from its inputs alone, so tomorrow can be worked out with exactly the same rule as today:
   h last night, prev the two nights before (known ones), ys yesterday's strain (null if unknown), rhr and base resting heart rate, light the pain check */
E.recoveryFrom=function(o){
  const parts=[],h=o.h,prev=o.prev||[],ys=o.ys,light=o.light||null,hr=o.rhr>25&&o.base!=null;
  /* last night counts most; the two nights before it count a little, so one good night cannot hide a week of short ones */
  const night=x=>clamp((x-4)/(E.SLEEP_NEED-4),0,1);
  const sx=prev.length?.7*night(h)+.3*(prev.reduce((a,x)=>a+night(x),0)/prev.length):night(h);
  parts.push({id:'sleep',w:.55,x:sx,t:'Sleep '+h+' h of '+E.SLEEP_NEED});
  parts.push({id:'load',w:.2,x:ys==null?.75:1-.6*clamp((ys-6)/12,0,1),t:ys==null?'No data for yesterday':'Yesterday\u2019s strain '+ys});
  if(hr)parts.push({id:'rhr',w:.15,x:1-clamp((o.rhr-o.base)/8,0,1),t:'Resting heart rate '+o.rhr+' (usual '+Math.round(o.base)+')'});
  if(light)parts.push({id:'body',w:.1,x:light==='red'?.15:light==='amber'?.55:1,t:'Pain check: '+light});
  const tw=parts.reduce((a,p)=>a+p.w,0),score=parts.reduce((a,p)=>a+p.w*p.x,0)/tw;
  let v=Math.round(clamp(score*100,1,hr?99:95));
  /* some things cannot be averaged away: a short night, or pain, holds the number down whatever else is good */
  if(h<5)v=Math.min(v,40);else if(h<6)v=Math.min(v,66);
  if(light==='amber')v=Math.min(v,66);
  if(light==='red')v=Math.min(v,33);
  return{v:v,zone:v>=67?'green':v>=34?'yellow':'red',parts:parts,need:null,light:light};
};
E.recoveryOf=function(k){
  k=k||dkey();const s=S(),d=s.days[k]||{},sl=E.sleepOf(k);
  if(sl.h==null)return{v:null,zone:null,need:'sleep',parts:null};
  const y=addDays(k,-1);
  return E.recoveryFrom({h:sl.h,prev:[1,2].map(i=>E.sleepOf(addDays(k,-i)).h).filter(h=>h!=null),ys:s.days[y]?E.strainOf(y).v:null,rhr:d.hRhr,base:E.rhrBase(k),light:lightFor(k)});
};
E.lightFor=lightFor;

/* what a recovery asks of today: the strain band to aim for and one plain line */
E.strainBand=function(zone,rest){
  if(rest)return[0,10];   /* a rest day is for walking and play, never a push */
  return zone==='green'?[14,18]:zone==='yellow'?[10,14]:zone==='red'?[0,10]:[8,14];
};
E.whoop=function(k){
  k=k||dkey();
  const rec=E.recoveryOf(k),str=E.strainOf(k),sl=E.sleepOf(k),d=S().days[k]||{};
  const plan=E.planFor(k),sess=(d.sess||plan);
  const rest=plan==='Rest'&&!d.sess,band=E.strainBand(rec.zone,rest&&rec.v!=null);
  const done=d.workout==='done',off=d.workout==='pain'||d.workout==='pass'||d.workout==='lazy';
  const hurt=rec.light==='red',tender=rec.light==='amber';
  let line,todo;
  if(rec.v==null){line='Log last night\u2019s sleep to see how ready you are.';todo='Add your sleep'}
  else if(hurt){line='Recovery '+rec.v+'%. Rehab only today.';todo='Do your rehab, stop any set that hurts, and let the joint settle.'}
  else if(rec.zone==='green'){line='Recovery '+rec.v+'%. You are ready to push.';
    todo=done?'Your session is done. Keep the rest of the day easy.':off?'Keep today easy. Your rehab and a walk are enough.':rest?'A long walk or a game is a good use of today.':'Go for your planned top sets in '+sess+', inside your load caps.'}
  else if(rec.zone==='yellow'){line='Recovery '+rec.v+'%. Train as planned, no extra.';
    todo=done?'Your session is done. Keep the rest of the day easy.':off?'Keep today easy. Your rehab and a walk are enough.':rest?'Walk, stretch and keep it easy.':(tender?'Do '+sess+' as written, keep the weights where they are and stop sets that pinch.':'Do '+sess+' as written and keep the rests honest.')}
  else{line='Recovery '+rec.v+'%. Rest is the work today.';
    todo=done?'Your session is done. An early night helps most.':off||rest?'A walk and your rehab. An early night helps most.':'Keep '+sess+' light: one set fewer, stop 3 reps short, then your rehab. An early night helps most.'}
  const inBand=str.v>=band[0]&&str.v<=band[1];
  return{recovery:rec,strain:str,sleep:sl,band:band,inBand:inBand,over:str.v>band[1]&&rec.v!=null,line:line,todo:todo,rest:rest,done:done,off:off};
};

/* ---------------- the week, for the report ----------------
   Since version 0.15 it is the last seven finished days, judged by the same rules as Stats, so no number has two values in the app. */
E.weekReport=function(){
  const s=S(),days=E.weekDays(1),T=E.T(),out=[];
  days.forEach(w=>{
    const d=s.days[w.k],e=d?E.energyDay(d,w.k):null,tot=d?E.totals(d):{k:0,p:0},rec=E.recoveryOf(w.k),sl=E.sleepOf(w.k),st=E.strainOf(w.k);
    const logged=!!d&&(Object.keys(d.done||{}).filter(m=>d.done[m]).length>=1||tot.k>=500);
    out.push({k:w.k,dow:w.dow,today:w.today,met:w.met,state:w.state,logged:logged,ate:Math.round(tot.k),burned:e&&e.out!=null?Math.round(e.out):null,
      gap:logged&&e&&e.net!=null?Math.round(e.net):null,protein:Math.round(tot.p),proteinHit:tot.p>=T.protein,waterHit:!!(d&&(d.waterHit||d.water>=s.cfg.water)),water:d?d.water||0:0,
      sleep:sl.h,sleepPct:sl.pct,recovery:rec.v,zone:rec.zone,strain:st.v,workout:d?d.workout:null,sess:d?d.sess:null,weighed:!!(d&&d.weighed)});
  });
  const fin=out.filter(x=>!x.today),pool=fin.length>=3?fin:out;
  const avg=(arr,f)=>{const xs=arr.map(f).filter(x=>x!=null&&isFinite(x));return xs.length?xs.reduce((a,x)=>a+x,0)/xs.length:null};
  const same=(id,f)=>{const T=E.trendOf&&E.trendOf(id,28);return T&&T.avg!=null?T.avg:avg(pool,f)};
  const gaps=pool.filter(x=>x.gap!=null),withBurn=out.filter(x=>x.burned!=null);
  const tr=E.trend(),tr7=E.trendAt(E.keyOffset(-7)),nW=Object.keys(s.weights).filter(k=>k>=E.keyOffset(-14)).length;
  const sc=x=>x.met+(x.logged?.5:0),best=pool.slice().sort((a,b)=>sc(b)-sc(a))[0],worst=pool.slice().sort((a,b)=>sc(a)-sc(b))[0];
  const rep=E.report();
  /* what the scale says you burn, once it can say so: the week keeps its shape, its level is the measured one (the Energy sheet's normal day) */
  const td=E.tdee?E.tdee():null,mb=withBurn.length?withBurn.reduce((a,x)=>a+x.burned,0)/withBurn.length:0;
  if(td&&td.ready&&mb>0){const q=td.est/mb;out.forEach(x=>{if(x.burned!=null){x.burned=Math.round(x.burned*q);if(x.gap!=null)x.gap=Math.round(x.ate-x.burned)}})}
  const ga=E.gateAhead?E.gateAhead():null,food=E.verdict?E.verdict('ate'):null;
  const R={days:out,
    burned:withBurn.reduce((a,x)=>a+x.burned,0),burnedDays:withBurn.length,
    ate:Math.round(avg(pool.filter(x=>x.logged),x=>x.ate)||0),
    gap:gaps.length?Math.round(gaps.reduce((a,x)=>a+x.gap,0)/gaps.length):null,gapDays:gaps.length,
    weight:tr,change:nW>=4?r1(tr7-tr):null,pace:ga&&ga.losing?-ga.perWeek:null,food:food&&food.st!=='good'&&food.st!=='none'?food:null,
    sleep:same('sleep',x=>x.sleep),recovery:same('recovery',x=>x.recovery),strain:same('strain',x=>x.strain),
    proteinDays:out.filter(x=>x.proteinHit).length,waterDays:out.filter(x=>x.waterHit).length,sessions:out.filter(x=>x.workout==='done').length,
    best:best,worst:worst&&worst!==best?worst:null,streak:E.sparkInfo().n,lit:E.weekPillars(1).lit,target:{protein:T.protein,water:s.cfg.water},report:rep};
  R.sleep=R.sleep==null?null:Math.round(R.sleep*100)/100;R.recovery=R.recovery==null?null:Math.round(R.recovery);R.strain=R.strain==null?null:r1(R.strain);
  /* one takeaway for next week: the biggest lever the numbers show, in plain words */
  R.takeaway=takeaway(R);
  return R;
};
const hm=h=>{const m=Math.round(h*60);return Math.floor(m/60)+' h'+(m%60?' '+m%60:'')};
function takeaway(R){
  const T=R.target,fin=R.days.filter(x=>!x.today),N=fin.length||R.days.length,days=fin.length?fin:R.days;
  const pd=days.filter(x=>x.proteinHit).length,wd=days.filter(x=>x.waterHit).length,se=days.filter(x=>x.workout==='done').length,excused=days.filter(x=>x.workout==='pain'||x.workout==='pass').length;
  const camp=R.report&&R.report.advice&&R.report.advice.title==='Camp week';
  /* change is the kilos the trend lost over the week: positive is a loss */
  if(R.sleep!=null&&R.sleep<7)return{h:'Sleep is the lever',t:'You averaged '+hm(R.sleep)+' against '+hm(E.SLEEP_NEED)+'. Recovery follows sleep, so aim to be in bed 30 minutes earlier on three nights.'};
  if(R.change!=null&&R.change>.9&&!camp)return{h:'Dropping fast',t:'Your trend fell '+R.change.toFixed(1)+' kg, quicker than the plan asks. Eat your full target and your protein, and keep the sessions steady.'};
  if(R.gap!=null&&R.gap<-700&&!camp)return{h:'Eat your target',t:'You averaged '+Math.abs(R.gap)+' kcal under what you burn. Eat the full target on training days so the lifts and your knee have fuel.'};
  if(pd<=Math.floor(N/2))return{h:'Protein is the gap',t:'You hit '+T.protein+' g on '+pd+' of '+N+' days. Put a protein source in every meal and keep the backup scoop for the days it is short.'};
  if(wd<=Math.floor(N/2))return{h:'Water is the gap',t:'The water target was hit on '+wd+' of '+N+' days. A full bottle before lunch and another before dinner closes it.'};
  if(se+excused<=1&&R.days.length)return{h:'Get the sessions in',t:se+' session'+(se===1?'':'s')+' this week. Two more keeps the rotation moving, and Legs is the one that falls behind.'};
  if(camp)return{h:'Hold the camp',t:'This is a camp week: eat at maintenance and let the scale hold. Keep protein and training steady.'};
  if(R.gap!=null&&R.gap>-150&&R.change!=null&&R.change<.1)return{h:'The gap is too small',t:'You averaged '+(R.gap<=0?'':'+')+R.gap+' kcal against what you burn, so the scale had little to move. Trim one snack or add a 30 minute walk on three days.'};
  if(R.food)return{h:/uneven/.test(R.food.say)?'Even out the days':'Food is the lever',t:R.food.say+'. '+R.food.act.t+'.'};
  if(R.change!=null&&R.change>=.2&&R.change<=.9)return{h:'Right on pace',t:'You lose '+(R.pace!=null?R.pace:R.change).toFixed(1)+' kg a week. Change nothing and repeat this week.'};
  if(R.recovery!=null&&R.recovery<50)return{h:'Back off a little',t:'Recovery averaged '+R.recovery+'%. Keep the sessions but trim the extras, and protect the evenings.'};
  return{h:'Keep the rhythm',t:'A steady week. Repeat it and let the trend do the work.'};
}

E._takeaway=takeaway;

/* ---------------- the four stats, said plainly ---------------- */
E.STAT_INFO={
  STR:{name:'Strength',what:'How many sessions you have finished.',grow:'Finish a Push, Pull or Legs session.',short:'finish a session'},
  VIT:{name:'Vitality',what:'How well you feed and hydrate yourself.',grow:'Log your meals, reach your protein and drink your water.',short:'log meals, protein and water'},
  AGI:{name:'Agility',what:'How much you move outside the gym.',grow:'Walk, swim, play badminton or hit your steps.',short:'walk, swim or play a game'},
  SNS:{name:'Sense',what:'How well you listen to your body.',grow:'Weigh in, log your sleep and do your rehab.',short:'weigh in, log sleep or do rehab'}
};
})();
