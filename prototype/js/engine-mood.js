/* engine-mood.js: which mood the app's mark is in right now, and when it will change. No DOM here.
   The mark (the hooded hunter) is the app's face on the widgets, in reminders and in the Your icon sheet. Like a good mascot it reacts to the
   day: calm when nothing is waiting, hungry when a meal window has passed unlogged, ready to lift when the session is still open in the evening,
   thirsty when water is behind, worried when the streak is on the line, cold when there is no streak, asleep late at night, and lit when
   today is lit. Only a skipped habit ever changes it; nothing here is about the body. The widgets ask for the whole timeline of the rest of the
   day, so they can change face by themselves while the app is closed. */
(function(){
'use strict';
const HS=window.HS=window.HS||{};
const E=HS.E,S=()=>E.S();

/* the same meal windows as the Today screen (ui-core U.WIN); a meal counts as missed half an hour after its window closes */
const WIN={breakfast:[480,570],lunch:[780,870],dinner:[1200,1290]};
const MISSED={breakfast:600,lunch:900,dinner:1320};
const LIFT_AT=1050,THIRST_AT=840,RISK_AT=1080,SLEEP_AT=1380,SLEEP_UNTIL=330,dayEnd=()=>1440+(E.cfg().dayStart||0)*60;
E.MOOD_ORDER=['calm','lit','hungry','lift','thirsty','risk','cold','sleep'];
/* name and trigger, for the Your icon sheet; the trigger is the plain rule the mood follows */
E.MOOD_INFO={
  calm:{name:'Ready',when:'Nothing is waiting'},
  lit:{name:'Lit',when:'Today is lit'},
  hungry:{name:'Hungry',when:'A meal window has passed unlogged'},
  lift:{name:'Lift',when:'The session is still open in the evening'},
  thirsty:{name:'Thirsty',when:'Water is behind the day'},
  risk:{name:'On the line',when:'The streak is at risk after 6 pm'},
  cold:{name:'Cold',when:'No streak yet, light today'},
  sleep:{name:'Asleep',when:'Late at night'}
};
const cap=s=>s.charAt(0).toUpperCase()+s.slice(1);

/* everything about the day that does not depend on the clock, read once */
E.moodCtx=function(){
  const d=E.day(),plan=E.planFor(),si=E.sparkInfo(),st=E.sparkStates?E.sparkStates():{breaks:{}},cfg=E.cfg();
  const lit=!!d.spark||E.pillarsMet()>=E.sparkGoal();
  const rest=plan==='Rest'&&!d.sess;
  const started=E.daysBetween(S().start,E.dkey())>=1;
  return{
    up:E.startOf(E.dkey())<(E.cfg().dayStart||0)*60?0:SLEEP_UNTIL,   /* up before the day would have begun by itself */
    d:d,plan:d.sess||plan,n:si.n,lit:lit,closed:!!d.closed,
    meals:['breakfast','lunch','dinner'].filter(m=>!(d.done&&d.done[m])&&!(d.skip&&d.skip[m])),
    liftOpen:!rest&&!d.workout,
    water:d.water||0,waterT:cfg.water||0,
    cold:si.n===0&&started,
    goal:E.sparkGoal(),going:E.goingNow?E.goingNow():null
  };
};
/* the mood at a minute of the day (0 to 1740, as E.nowMin counts it), given the day's context */
E.moodFor=function(x,min){
  const mk=(key,line)=>({key:key,name:E.MOOD_INFO[key].name,line:line});
  if(!x.lit&&x.n>=2&&min>=RISK_AT&&min<SLEEP_AT)return mk('risk',x.n+'-day streak on the line');
  if(min>=SLEEP_AT||min<Math.min(SLEEP_UNTIL,x.up))return mk('sleep','Time to rest');
  if(x.going&&min-x.going.t<240)return mk('lift',x.going.s+' in progress');   /* the owner is in the gym: a meal can wait */
  const miss=x.meals.find(m=>min>=MISSED[m]);
  if(miss)return mk('hungry',cap(miss)+' still open');
  if(x.liftOpen&&min>=LIFT_AT)return mk('lift',x.plan+' day still open');
  const pace=Math.round(x.waterT*Math.max(0,Math.min(1,(min-480)/(22*60-480)))/50)*50;
  if(min>=THIRST_AT&&x.water<x.waterT&&x.water<pace-500)return mk('thirsty','Water is behind');
  if(x.lit)return mk('lit','Today is lit');
  if(x.cold)return mk('cold','Light today to restart');
  return mk('calm','All on track');
};
E.moodAt=function(min){return E.moodFor(E.moodCtx(),min)};
E.mood=function(){return E.moodAt(E.nowMin())};
/* every change of mood from now until the day ends at 5 am: [{at: epoch ms, mood, line}], the first entry is now */
E.moodTimeline=function(){
  const x=E.moodCtx(),now=E.nowMin(),DAY_END=dayEnd(),t0=Date.now(),out=[];let last=null;
  for(let m=now;m<DAY_END;m+=5){
    const r=E.moodFor(x,m);
    if(r.key!==last){out.push({at:m===now?t0:t0+(m-now)*60000,mood:r.key,line:r.line});last=r.key}
  }
  if(!out.length)out.push({at:t0,mood:'calm',line:'All on track'});
  return out;
};
/* which mood a reminder wears, so its large picture matches what it asks for */
E.MOOD_OF_SLOT={weigh:'calm',lunch:'hungry',dinner:'hungry',breakfast:'hungry',rehab:'lift',gym:'lift',spark:'risk',clear:'lit',water:'thirsty',midwater:'thirsty'};
})();
