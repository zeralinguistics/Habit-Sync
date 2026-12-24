/* health.js: Samsung Health through Android Health Connect, read-only.
   Samsung Health writes steps, distance, floors, active calories, sleep (with stages), heart rate, weight and workouts into Health Connect, and this module reads them.
   It only runs inside the Android app. Nothing here is written back and nothing leaves the phone. */
(function(){
'use strict';
const HS=window.HS=window.HS||{};
const E=HS.E,H=HS.health={};
const P=()=>HS.native&&HS.native.plugin('Health');
const READ=['steps','distance','calories','sleep','weight','workouts','restingHeartRate','heartRate','flightsClimbed'];
/* the first version asked for these five only; an older connection has to be refreshed once to add the rest */
const CORE=['steps','calories','sleep','weight','workouts'];
H.native=()=>!!(HS.native&&HS.native.native()&&P());
H.types=READ;
H.missing=function(){const got=(E.S().health.got||[]);return E.S().health.on?READ.filter(t=>got.indexOf(t)<0):[]};

H.connect=async function(){
  const p=P();
  if(!p)return{ok:false,msg:'Samsung Health sync works in the Android app.'};
  try{
    const av=await p.isAvailable();
    if(!av.available)return{ok:false,msg:(av.reason||'Health Connect is not available on this phone.')+' On Android 13 or older, install Health Connect from the Play Store, then turn on Samsung Health inside it.'};
    const st=await p.requestAuthorization({read:READ,write:[]});
    const got=st.readAuthorized||[];
    if(!got.length)return{ok:false,msg:'No permission was granted. Open Health Connect, App permissions, Habit Sync, and allow reading.'};
    const S=E.S();S.health.on=true;S.health.got=got;E.save();
    return{ok:true,got:got};
  }catch(e){return{ok:false,msg:'Could not connect: '+((e&&e.message)||e)}}
};

/* the local day a moment belongs to (ten minutes in, so a bucket that starts at midnight is never read as the day before) */
const keyAt=t=>{const x=new Date(new Date(t).getTime()+6e5);return isNaN(x)?'':x.getFullYear()+'-'+String(x.getMonth()+1).padStart(2,'0')+'-'+String(x.getDate()).padStart(2,'0')};
const minAt=t=>{const x=new Date(t);return x.getHours()*60+x.getMinutes()};
/* asleep minutes, stages, and when the night began and ended */
function night(samples){
  let mins=0,a=null,b=null;const st={deep:0,rem:0,light:0,awake:0};
  samples.forEach(s=>{
    let m=s.value||0;
    if(s.stages&&s.stages.length){
      m-=s.stages.filter(x=>x.stage==='awake'||x.stage==='inBed').reduce((q,x)=>q+(x.durationMinutes||0),0);
      s.stages.forEach(x=>{if(st[x.stage]!=null)st[x.stage]+=x.durationMinutes||0});
    }
    mins+=Math.max(0,m);
    if(m>=120){const p=new Date(s.startDate),q=new Date(s.endDate);if(!a||p<a)a=p;if(!b||q>b)b=q}   /* a nap does not move bedtime */
  });
  return{mins:mins,st:st,bed:a?minAt(a):null,wake:b?minAt(b):null};
}
function putNight(d,n){
  d.hSleep=Math.round(n.mins/60*10)/10;
  if(n.st.deep+n.st.rem+n.st.light>0)d.hSleepSt={deep:Math.round(n.st.deep),rem:Math.round(n.st.rem),light:Math.round(n.st.light),awake:Math.round(n.st.awake)};
  if(n.bed!=null)d.bed=n.bed;
  if(n.wake!=null&&n.wake>=180&&n.wake<=780)d.wake=n.wake;
}
/* a watch often hands its numbers over late, after the day has passed. The last three days are read again: a day already in the log can grow (and gives up
   the small hours that belong to the day before it, see engine-move.js), an unknown night is filled in, and no XP is paid for any of it. */
async function late(p,S,mid){
  const from=new Date(mid.getTime()-3*864e5),today=E.dkey(),rg={startDate:from.toISOString(),endDate:mid.toISOString()};
  for(const[t,f]of[['steps','s'],['calories','a']]){
    try{
      const r=await p.queryAggregated(Object.assign({dataType:t,bucket:'day',aggregation:'sum'},rg));
      (r.samples||[]).forEach(s=>{const k=s.startDate?keyAt(s.startDate):'';if(k&&k<today)E.movePut(k,f,s.value)});
    }catch(e){}
  }
  try{
    const r=await p.readSamples({dataType:'sleep',startDate:new Date(from.getTime()-6*3600e3).toISOString(),endDate:mid.toISOString(),limit:60}),by={};
    (r.samples||[]).forEach(s=>{const k=s.endDate?keyAt(s.endDate):'';if(k&&k<today)(by[k]=by[k]||[]).push(s)});
    Object.keys(by).forEach(k=>{const x=S.days[k],n=night(by[k]);if(x&&x.hSleep==null&&n.mins>60)putNight(x,n)});
  }catch(e){}
  for(let i=3;i>0;i--)E.moveApply(E.addDays(today,-i));
}
/* once a day: which hours of the day are the active ones, from the last two weeks. It makes "how the day will end" follow the owner's own day. */
async function rhythm(p,S,mid){
  if(S.rhythm&&S.rhythm.at===E.dkey())return;
  try{
    const r=await p.queryAggregated({dataType:'steps',startDate:new Date(mid.getTime()-14*864e5).toISOString(),endDate:mid.toISOString(),bucket:'hour',aggregation:'sum'});
    const h=new Array(24).fill(0),days={};
    (r.samples||[]).forEach(s=>{const v=s.value||0;if(!(v>0)||!s.startDate)return;const t=new Date(s.startDate);if(isNaN(t))return;h[t.getHours()]+=v;days[keyAt(s.startDate)]=1});
    const n=Object.keys(days).length,tot=h.reduce((a,x)=>a+x,0);
    if(n>=5&&tot>0)S.rhythm={hours:h.map(x=>Math.round(x/tot*1e4)/1e4),n:n,at:E.dkey()};
  }catch(e){}
}
const sum=(r)=>(r&&r.samples||[]).reduce((a,s)=>a+(s.value||0),0);
/* the totals since midnight of every date the app's day touches (two of them between midnight and 5 am), and the small hours in detail */
async function moved(p,fine){
  const now=new Date(),cal=E.dateKey(now),min=now.getHours()*60+now.getMinutes(),got={},dates=[E.dkey()];if(cal!==dates[0])dates.push(cal);
  for(const[t,f]of[['steps','s'],['calories','a']]){
    try{
      for(const k of dates){
        const a=new Date(k+'T00:00:00'),b=new Date(Math.min(now,new Date(E.addDays(k,1)+'T00:00:00')));if(b<=a)continue;
        const v=Math.round(sum(await p.queryAggregated({dataType:t,startDate:a.toISOString(),endDate:b.toISOString(),bucket:'day',aggregation:'sum'})));
        if(v>=0)got[f]=(got[f]||0)+v;E.movePut(k,f,v,k===cal?min:null);
        if(fine)try{const r=await p.readSamples({dataType:t,startDate:a.toISOString(),endDate:new Date(Math.min(b,a.getTime()+216e5)).toISOString(),limit:500,ascending:true});
          E.moveFine(k,f,(r.samples||[]).filter(s=>s.startDate&&s.endDate).map(s=>({a:+new Date(s.startDate),b:+new Date(s.endDate),n:s.value||0,src:s.sourceId||s.sourceName||''})))}catch(e){}
      }
    }catch(e){got.bad=(got.bad||[]).concat(t==='steps'?'steps':'calories')}
  }
  return got;
}
/* what the phone's own counter saw (the live steps, Android app only) */
async function phone(){try{const w=HS.native.plugin('HabitWidget');if(w&&w.steps){const r=await w.steps();if(r&&r.days)E.moveFromPhone(typeof r.days==='string'?JSON.parse(r.days):r.days);screenOf(r)}}catch(e){}}
/* sleep: when the screen went off and on (kept by StepsService while live steps are on). The night guess follows the phone put down and picked up, not only
   the app; a guess that changed redraws Today. Nothing happens without the log. */
function screenOf(r){try{if(r&&r.screen!=null&&E.screenLog&&E.screenLog(typeof r.screen==='string'?JSON.parse(r.screen):r.screen)&&H.onMove)H.onMove()}catch(e){}}
H.screen=async function(){try{const w=HS.native&&HS.native.plugin('HabitWidget');if(w&&w.steps)screenOf(await w.steps())}catch(e){}};
H.screen();document.addEventListener('visibilitychange',()=>{if(!document.hidden)H.screen()});
function settle(){
  const k=E.dkey(),d=E.day(),a=E.moveApply(k),b=E.moveApply(E.addDays(k,-1));
  if(d.hSteps>0&&!d.stepsAward){d.stepsAward=true;E.stat('AGI',1)}
  return a||b;
}
/* while the app is open the steps and the strain follow you: at once when the phone's counter moves, and every minute from Health Connect */
let busy=false,timer=null;
/* between 3 and 5 am: has the owner slept and got up? Then the new day begins at that minute, not at 5 */
async function woke(p){
  if(!p||!E.smallHours())return false;
  try{
    const now=new Date(),cal=E.dateKey(now),mid=new Date(cal+'T00:00:00'),r=await p.readSamples({dataType:'sleep',startDate:new Date(mid.getTime()-6*3600e3).toISOString(),endDate:now.toISOString(),limit:30});
    const n=night((r.samples||[]).filter(s=>new Date(s.endDate)>=mid));
    if(n.mins>=180&&n.wake>=E.WAKE_FROM&&n.wake<=now.getHours()*60+now.getMinutes()){E.startDay(n.wake);return true}
  }catch(e){}
  return false;
}
H.live=async function(own){
  const p=P();if(busy||!H.native())return false;busy=true;
  try{const up=!own&&E.S().health.on&&await woke(p);await phone();if(!own&&p&&E.S().health.on)await moved(p,false);const ch=settle()||up;if(ch){E.save();if(H.onMove)H.onMove()}return ch}
  catch(e){return false}finally{busy=false}
};
H.follow=function(){
  clearTimeout(timer);if(!H.native()||document.hidden)return;
  timer=setTimeout(()=>{H.live().then(H.follow)},60000);
};
H.sync=async function(){
  const p=P(),S=E.S();
  if(!p)return{ok:false,msg:'Samsung Health sync works in the Android app.'};
  if(!S.health.on)return{ok:false,msg:'Connect Samsung Health first.'};
  await woke(p);
  const now=new Date(),k0=E.dkey(),mid=new Date(k0+'T00:00:00');   /* the app's day, which can run past midnight */
  const out={ok:true},d=E.day(),end=new Date(Math.min(now,new Date(E.addDays(k0,1)+'T00:00:00')));
  const day={startDate:mid.toISOString(),endDate:end.toISOString(),bucket:'day',aggregation:'sum'};
  const tryit=async(label,fn)=>{try{await fn()}catch(e){out.errors=(out.errors||[]).concat(label)}};
  await tryit('distance',async()=>{const v=sum(await p.queryAggregated(Object.assign({dataType:'distance'},day)));if(v>=0){out.km=Math.round(v/10)/100;d.hDist=out.km}});
  /* floors cannot be aggregated by the plugin, so the day's records are read and added up */
  await tryit('floors',async()=>{const v=Math.round(sum(await p.readSamples({dataType:'flightsClimbed',startDate:mid.toISOString(),endDate:end.toISOString(),limit:500})));if(v>=0){out.floors=v;d.hFloors=v}});
  await tryit('heartRate',async()=>{
    const a=await p.queryAggregated({dataType:'heartRate',startDate:mid.toISOString(),endDate:now.toISOString(),bucket:'day',aggregation:['average','max']});
    const b=(a&&a.samples||[])[0];
    if(b&&b.values&&b.values.average>0)d.hHr={avg:Math.round(b.values.average),max:Math.round(b.values.max||0)};
    else if(b&&b.value>0)d.hHr={avg:Math.round(b.value),max:0};
  });
  await tryit('restingHeartRate',async()=>{
    const r=await p.readSamples({dataType:'restingHeartRate',startDate:new Date(now.getTime()-3*864e5).toISOString(),endDate:now.toISOString(),limit:5,ascending:false});
    const x=(r.samples||[])[0];if(x&&x.value>25&&x.value<150){out.rhr=Math.round(x.value);d.hRhr=out.rhr}
  });
  await tryit('sleep',async()=>{
    const from=new Date(mid.getTime()-6*3600e3);   /* from 6pm yesterday */
    const r=await p.readSamples({dataType:'sleep',startDate:from.toISOString(),endDate:now.toISOString(),limit:30});
    /* a session that ended before midnight is not last night's, and one that ends after the next midnight is the night to come */
    const nx=new Date(E.addDays(k0,1)+'T00:00:00'),n=night((r.samples||[]).filter(s=>!(new Date(s.endDate)<mid)&&!(new Date(s.endDate)>=nx)));
    if(n.mins>60){putNight(d,n);out.sleep=d.hSleep;if(d.sleep==null)E.logSleep(Math.round(d.hSleep*2)/2)}
  });
  /* after the sleep, because the night decides where the day before ends */
  await phone();
  {const g=await moved(p,true);if(g.bad)out.errors=(out.errors||[]).concat(g.bad);if(g.s!=null){out.steps=g.s;if(d.hSteps==null)d.hSteps=0}if(g.a!=null){out.act=g.a;if(d.hAct==null)d.hAct=0}settle()}
  await tryit('weight',async()=>{
    const r=await p.readSamples({dataType:'weight',startDate:new Date(now.getTime()-3*864e5).toISOString(),endDate:now.toISOString(),limit:5,ascending:false});
    const s=(r.samples||[])[0];
    if(s&&s.value>30&&s.value<250){out.weight=Math.round(s.value*10)/10;d.hWeight=out.weight}
  });
  const at=k=>new Date(new Date(k+'T00:00:00').getTime()+E.cutOf(k)*6e4).toISOString();   /* a late session belongs to the evening it began in */
  await tryit('workouts',async()=>{
    const r=await p.queryWorkouts({startDate:at(k0),endDate:new Date(Math.min(now,new Date(at(E.addDays(k0,1))))).toISOString(),limit:20});
    const w=r.workouts||[];
    if(w.length){
      /* walking and running sessions on their own: these are the "walk calories". Everything else (lifting, sport) is the workout. */
      const isWalk=x=>/walking|running|hiking|treadmill/i.test(x.workoutType||''),wk=w.filter(isWalk),rest=w.filter(x=>!isWalk(x));
      const tot=a=>({min:Math.round(a.reduce((m,x)=>m+(x.duration||0),0)/60),kcal:Math.round(a.reduce((m,x)=>m+(x.totalEnergyBurned||0),0))});
      d.hWork=rest.length?Object.assign(tot(rest),{types:rest.map(x=>x.workoutType).slice(0,3)}):null;
      d.hWalk=wk.length?tot(wk):null;
      d.hSports=rest.map(x=>({type:String(x.workoutType||'').toLowerCase(),min:Math.round((x.duration||0)/60),kcal:Math.round(x.totalEnergyBurned||0)})).filter(x=>x.min>0).slice(0,6);
      out.work=d.hWork;
    }
  });
  await late(p,S,mid);await rhythm(p,S,mid);
  if(E.sleepLearn)try{E.sleepLearn()}catch(e){}   /* sleep: Samsung's start of the night against when the phone went down */
  S.health.last=Date.now();E.save();
  if(out.errors&&out.errors.length>=5){out.ok=false;out.msg='Health Connect did not answer. Open Samsung Health once, then try again.'}
  return out;
};
/* quiet refresh when the app opens, at most every 10 minutes */
H.auto=async function(){
  const S=E.S();
  if(!H.native()||!S.health.on||Date.now()-(S.health.last||0)<600000)return null;
  try{return await H.sync()}catch(e){return null}
};
})();
