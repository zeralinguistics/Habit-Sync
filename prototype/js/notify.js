/* notify.js: friendly reminders from the System, scheduled on the phone itself (Android app only, no internet needed).
   Each day gets a different line, so the nudges never go stale. Teasing follows your roast setting and never touches the body. */
(function(){
'use strict';
const HS=window.HS=window.HS||{};
const E=HS.E,N=HS.notify={};
N.MSG=null;N.DEFAULT={weigh:'08:00',lunch:'13:00',dinner:'20:00',rehab:'18:30',spark:'21:00',clear:'21:30',water:'16:00',breakfast:'09:15',gym:'17:30',midwater:'11:30'};
const LN=()=>HS.native&&HS.native.plugin('LocalNotifications');
N.available=()=>!!(HS.native&&HS.native.native()&&LN());
const SLOTS=['weigh','lunch','dinner','rehab','spark','clear','water','breakfast','gym','midwater'];
/* each reminder says in its title what it is for and wears its own small picture (drawables in the Android project); tapping it opens exactly that screen */
const TITLE={weigh:'Morning weigh-in',lunch:'Log your lunch',dinner:'Log your dinner',rehab:'Rehab time',spark:'Keep your streak',clear:'Finish your day',water:'Drink some water',breakfast:'Log your breakfast',gym:'Gym time',midwater:'Water check'};
const ICON={weigh:'ic_stat_weigh',lunch:'ic_stat_meal',dinner:'ic_stat_meal',rehab:'ic_stat_rehab',spark:'ic_stat_flame',clear:'ic_stat_day',water:'ic_stat_water',breakfast:'ic_stat_meal',gym:'ic_stat_gym',midwater:'ic_stat_water'};
/* looking ahead: a bedtime that fits tomorrow, and the evening before the weekday that usually slips. Their ids start at 2000 (one row of ten is full). */
Object.assign(TITLE,{bed:'Wind down',weak:'Tomorrow needs a plan',morning:'The prophecy'});Object.assign(ICON,{bed:'ic_stat_hunter',weak:'ic_stat_flame',morning:'ic_stat_weigh'});
const AHEAD=['bed','weak','morning'],AMOOD={bed:'sleep',weak:'risk',morning:'calm'};   /* 0.18: the morning after a prophecy, a line to step on the scale and see it judged */
/* when a habit's reminder rings: the time the owner set by hand; else, once the app knows the owner's own hours, shortly after they usually do it
   (so it only speaks up on a late day) or, for the session, just before they usually start; else the standard time. */
const FOLLOW={weigh:['weigh',20,300,690],breakfast:['breakfast',25,360,690],lunch:['lunch',25,690,990],dinner:['dinner',25,1110,1410],rehab:['rehab',15,300,1380],gym:['start',-10,300,1320]};
N.smart=()=>E.S().remind.smart!==false;
N.timeOf=function(slot){
  const rm=E.S().remind,own=rm[slot];if(own&&(own!==N.DEFAULT[slot]||(rm.own&&rm.own[slot])))return{t:own,src:'own'};
  const f=FOLLOW[slot];
  if(f&&N.smart()&&E.usualTime){
    const u=E.usualTime(f[0]),g=!u&&slot==='gym'?E.usualTime('gym'):null,m=u?u.min+f[1]:g?g.min-75:null;
    if(m!=null){const c=Math.max(f[2],Math.min(f[3],Math.round(m/5)*5));return{t:String(Math.floor(c/60)).padStart(2,'0')+':'+String(c%60).padStart(2,'0'),src:'usual'}}
  }
  return{t:own||N.DEFAULT[slot],src:'std'};
};
/* ---- Reminders: timed to when the phone is usually picked up (E.openNear in engine-next.js) ----
   A time the app chose (never one set by hand) moves to the nearest half hour in which the owner usually opens the app: at most 45 minutes either way, never
   before the habit makes sense or after it stops making sense (SENSE), only between 6 am and 10:30 pm (never into the night), and never across the reminder before or after it,
   so the day keeps its order. This folds in the learner's time tries: where the phone gives a clear half hour that time is used as it is (try 0, no -25/+25),
   and the learner keeps comparing its three wordings; with too little data nothing moves and the tries go on as before. `src` is N.timeOf's. */
const SENSE={weigh:[330,690],breakfast:[360,690],midwater:[600,780],lunch:[690,990],water:[840,1140],gym:[360,1320],rehab:[360,1380],dinner:[1080,1410],spark:[1140,1380],clear:[1200,1410]};
N.SENSE=SENSE;N.PHONE_MAX=45;N.NIGHT=[360,1350];
const toMin=t=>{const p=String(t).split(':');return +p[0]*60+ +p[1]};
N.phoneTime=function(slot,base,src){
  const w=SENSE[slot];if(!w||!N.smart()||!E.openNear||base==null||src==='own')return null;
  let lo=Math.max(base-N.PHONE_MAX,w[0],N.NIGHT[0]),hi=Math.min(base+N.PHONE_MAX,w[1],N.NIGHT[1]-5);
  /* a time that follows the owner's own hours keeps its point: one that rings after the habit's usual time (to catch a late day) never moves earlier, the session's
     one (just before the usual start) never moves past the usual start */
  const f=FOLLOW[slot];if(src==='usual'&&f){if(f[1]>0)lo=Math.max(lo,base);else hi=Math.min(hi,base-f[1]-5)}
  SLOTS.forEach(x=>{if(x===slot)return;const m=toMin(N.timeOf(x).t);if(m>base)hi=Math.min(hi,m-10);else if(m<base)lo=Math.max(lo,m+10)});
  const m=E.openNear(base,lo,hi);return m==null?null:m;
};
/* ---- Reminders: late lines ----
   A reminder is late when it rings more than 45 minutes after the owner's usual time for the habit, or, while no usual time is known, more than 45 minutes after the slot's standard
   time. It then speaks from HS.LINES_LATE ("still time for", never "you missed"). */
const LATEREF={weigh:'weigh',breakfast:'breakfast',lunch:'lunch',dinner:'dinner',rehab:'rehab',gym:'start',water:'water'};
N.LATE_AFTER=45;
N.isLate=function(slot,min){
  if(!(HS.LINES_LATE&&HS.LINES_LATE[slot])||min==null)return false;
  const u=LATEREF[slot]&&E.usualTime?E.usualTime(LATEREF[slot]):null,ref=u?u.min:N.DEFAULT[slot]?toMin(N.DEFAULT[slot]):null;
  return ref!=null&&min>ref+N.LATE_AFTER;
};
/* the look-ahead reminders worth sending in the next week: {slot, day (0 is today), min, body} */
N.ahead=function(){
  const out=[];if(!N.smart()||!E.tonight)return out;
  try{
    const wake=E.wakeTime();
    if(wake.src!=='default'){
      const t=E.tonight(),say=E.clock(t.bed),known=E.sleepOf(E.dkey()).h!=null,v=known?E.tomorrow().plan.v:null;
      out.push({slot:'bed',day:0,min:t.bed-30,body:v!=null?'Asleep by '+say+' puts tomorrow at '+v+'% recovery.':'Asleep by '+say+' gives you '+(t.src==='habit'?t.h:t.need)+' hours.'});
      const b=E.bedFor?E.bedFor(7.5,wake.min):{bed:wake.min+1440-460,h:7.5};out.push({slot:'bed',day:1,min:b.bed-30,body:'Asleep by '+E.clock(b.bed)+' gives you '+b.h+' hours.'});   /* sleep: the owner's own bedtime when it is earlier */
    }
    const pr=E.S().proph&&E.S().proph.last,lvl=E.S().cfg.roast==='off'?'nice':E.S().cfg.roast,ml=pr?(MORNING[lvl]||MORNING.nice).map(x=>x.replace('{w}',pr.w.toFixed(1))):null;
    if(pr&&!pr.judged&&ml&&ml.length&&(!E.prophecyTrusted||E.prophecyTrusted())){const d=E.daysBetween(E.dkey(),pr.k);if(d===0||d===1)out.push({slot:'morning',day:d,min:wake.min+10,body:ml[hash(pr.k)%ml.length].replace('{n}',E.S().cfg.name||'Hunter')})}
    for(let i=0;i<7;i++){const w=E.slipDay(i+1);if(w)out.push({slot:'weak',day:i,min:1230,body:w.name+'s are your hardest day: '+w.lit+' of '+w.n+' lit. Pick one thing to do before noon.'})}
  }catch(e){}
  return out;
};
N.TITLE=TITLE;N.ICON=ICON;   /* new slots go at the end: a slot's place is part of its reminder id */
const MSG={
  weigh:{nice:['Morning, {n}. Scale first, then food. 15 XP waiting.','A quick weigh-in keeps the trend honest. Ten seconds.','New day, new data point. Step on and log last night’s sleep.'],
    playful:['The scale is lonely. Step on. It will not bite.','Weigh-in o’clock. Free XP, no cardio required.','Your streak is looking at your shoes. Step on the scale.'],
    savage:['The System cannot fix what it will not measure. Step on.','Skipping the scale does not make the number shy. It makes you blind.','Weigh in. The excuses can wait in the corridor.']},
  lunch:{nice:['Lunch window is open. Build the plate, protein first.','Log lunch while it is fresh. Takes ten seconds.','Fuel up. Three stars means protein and a veg side.'],
    playful:['Lunch will not log itself. Tap, tap, plate.','Your protein target is hungry. Feed it.','Skipped meals get logged too. The System sees everything.'],
    savage:['Lunch is open. Your protein target will not fill on vibes.','Log it or admit you ate air.','The mess has food. You have a phone. Connect the two.']},
  dinner:{nice:['Dinner window is open. Log it, then wind the day down.','Close the protein gap tonight: eggs, soya or chicken.','Log dinner now and today is almost lit.'],
    playful:['Dinner time. Plates do not log themselves.','Final meal of the day. Make it count.','The protein bar is a little short. Dinner can fix that.'],
    savage:['Dinner is the last chance to hit your protein. Do not waste it.','Another day, another plate you pretend to remember. Log it.','Eat, then log. In that order. Both.']},
  rehab:{nice:['Ten minutes of rehab now means a healthier knee later.','Rehab time. Gentle and steady wins.','Your back and knee asked for their daily session.'],
    playful:['Rehab: boring work, legendary results. Start the guided session.','Your knee wrote you a polite reminder. Start rehab.','Healing is a quest too. Cleared one move at a time.'],
    savage:['Skip rehab and you are trading a week of progress for a few minutes of nothing.','Your knee does not negotiate. Rehab. Now.','The boring work is the work. Open the guided session.']},
  spark:{nice:['Your {s}-day streak is still waiting for tonight. A couple of pillars and it is lit.','Light today before it ends: one meal logged, water, a weigh-in. Your flame will thank you.','Streak check: today is not lit yet. It only takes a few minutes.'],
    playful:['Your flame is flickering. {s} days of work. Do not let it go out on a technicality.','The streak is looking at the clock. So should you. Light today.','{s} days in a row, and tonight decides day {t}. No pressure. A little pressure.'],
    savage:['{s} days of building, and you are going to lose it to the couch? Light the day.','The flame does not care about your excuses. Light it.','Streaks end quietly, at night, when nobody is watching. Be watching.']},
  clear:{nice:['Three pillars lit opens today’s chest. Loot inside.','Almost done. Log what is left, honestly.','Wrap up the day. Sleep is the last quest.'],
    playful:['Your chest is waiting. So is your quest list.','The day ends soon. Light a pillar and claim the loot.','Plot twist: quests do not finish themselves.'],
    savage:['The day is almost over. The quest list is not. Fix one.','Midnight is when "tomorrow" lies best. Finish one more.','Open quests, closed chest. Your call.']},
  water:{nice:['Water check: a glass now keeps the afternoon steady.','Halfway through the day. How is the water going?','Two glasses before dinner and the water pillar is close.'],
    playful:['Your bottle called. It misses you.','Water pillar, still waiting. One tap per glass.','Hydration quest: drink, tap, done.'],
    savage:['The water target will not drink itself.','Your bottle is full and your log is empty. Fix one of them.','Drink a glass. Then tap. That is the whole quest.']},
  breakfast:{nice:['Breakfast window is open. Protein first, then everything else.','Log breakfast while it is fresh. Ten seconds.','Start the day fed: eggs, curd or soya, then log it.'],
    playful:['Breakfast will not log itself. Tap, tap, plate.','Your protein bar is empty and the day has just started.','Skipped meals get logged too. The System sees everything.'],
    savage:['Breakfast is open. Your protein target will not fill on vibes.','Log it or admit you ate air.','The first meal sets the day. Do not hand it away.']},
  gym:{nice:['Session time. The warm-up is half the work.','Today’s session is open. Start it and the rest follows.','Your session is waiting. One set to begin.'],
    playful:['The bar misses you. Show up.','Session open. The gym is only far until you start.','Quest board says: lift. Tap to begin.'],
    savage:['The session is open and so is the excuse. Pick one.','Nobody ever regretted the lift. Go.','Skipped sessions cost XP. Start one.']},
  midwater:{nice:['Midday water check: a glass now sets up the afternoon.','Two glasses by lunch keeps the water pillar close.','Quick sip break. Log it.'],
    playful:['Your bottle called. It misses you.','Hydration quest, part one: drink, tap, done.','Water pillar says hi. Say hi back with a glass.'],
    savage:['Half the morning gone and your bottle is still full.','The water target will not drink itself.','Drink a glass. Then tap. That is the whole quest.']}
};
N.MSG=MSG;
/* 0.18: the morning after a prophecy. {w} is what it foretold. */
/* no number in it: a weight set the night before must not become a target to chase by morning (Adeyemi) */
const MORNING={nice:['Last night the System made a prophecy. One weigh in and you will know.','The prophecy waits on the scale. Weigh in before breakfast.','A prophecy was written last night. Step on and see.'],
  playful:['The System made a call last night. Weigh in and see if it was right.','A prophecy is waiting to be judged. You are the judge. Scale, please.','Prophecy pending. The scale has the answer.'],
  savage:['A prophecy nobody checks is just a guess. Weigh in.','The System bet on last night. Settle it on the scale.','The scale has the answer. Ten seconds. Go.']};
N.MORNING=MORNING;
/* 0.18: the words come from the big bank in lines.js when it is there (eleven a tone). The learner still chooses one of three wordings: wording w is every third
   line starting at w, and the day moves along within it, so the same reminder reads differently all week. Tomorrow's streak lines cannot know the count. */
N.line=function(slot,lvl,day,k,pk,late){
  if(late&&HS.LINES_LATE&&HS.LINES_LATE[slot])return N.lateLine(slot,k,pk);
  if(slot==='spark'&&day>0)return pick(SPARK_GEN[lvl]||SPARK_GEN.nice,hash(k+slot));
  const L=HS.LINES&&HS.LINES[slot],bank=L&&L[lvl]&&L[lvl].length>=3?L[lvl]:(MSG[slot]&&(MSG[slot][lvl]||MSG[slot].nice))||[''];
  if(!pk)return pick(bank,hash(k+slot));
  const w=pk.word%3,sub=bank.filter((_,i)=>i%3===w),dn=E.dayNum?E.dayNum(k):0;
  return sub.length?sub[((dn%sub.length)+sub.length)%sub.length]:bank[w%bank.length];
};
/* Reminders: a late line, the learner's wording w picking the same angle in the late bank (every third line from w), moving along it by the day */
N.lateLine=function(slot,k,pk){
  const bank=HS.LINES_LATE[slot];if(!pk)return pick(bank,hash(k+slot+'late'));
  const sub=bank.filter((_,i)=>i%3===pk.word%3),dn=E.dayNum?E.dayNum(k):0;
  return sub.length?sub[((dn%sub.length)+sub.length)%sub.length]:bank[0];
};
/* 0.18: buttons on the reminder itself. Water adds 250 ml without opening a sheet; a meal can be marked skipped. Both act on the day the reminder was for. */
const ACT={water:'hs-water',midwater:'hs-water',breakfast:'hs-meal',lunch:'hs-meal',dinner:'hs-meal'};
N.ACT=ACT;
let acts=false;
N.actions=async function(){
  const p=LN();if(acts||!p||typeof p.registerActionTypes!=='function')return;
  try{await p.registerActionTypes({types:[{id:'hs-water',actions:[{id:'w250',title:'+250 ml'}]},{id:'hs-meal',actions:[{id:'skip',title:'Skipped it'},{id:'log',title:'Log it'}]}]});acts=true}catch(e){}
};
/* what a button does; returns a short line for the screen, or null when it should open the app as a tap would */
N.act=function(id,x){
  const k=x&&x.k,slot=x&&x.slot;if(k&&k!==E.dkey())return null;
  if(id==='w250'&&(slot==='water'||slot==='midwater')){E.addWater(250);return '+250 ml \u00B7 '+((E.day().water||0)/1000).toFixed(2)+' L today'}
  if(id==='skip'&&['breakfast','lunch','dinner'].indexOf(slot)>=0){const d=E.day();if((d.done&&d.done[slot])||(d.items||[]).some(i=>i.meal===slot))return null;d.skip[slot]=true;E.save();return slot[0].toUpperCase()+slot.slice(1)+' skipped'}
  return null;
};
const SPARK_GEN={nice:['Your streak is waiting for tonight. A couple of pillars and today is lit.','Light today before it ends: a meal logged, water, a weigh-in.'],playful:['Your flame is flickering. Light it before the day ends.','The streak is looking at the clock. So should you.'],savage:['Streaks end quietly, at night, when nobody is watching. Be watching.','Light the day. The flame does not care about your excuses.']};
const pick=(arr,seed)=>arr[seed%arr.length];
const hash=s=>{let h=2166136261;for(let i=0;i<s.length;i++){h^=s.charCodeAt(i);h=Math.imul(h,16777619)}return h>>>0};

/* the sound of a nudge (js/chimes.js): six kinds, and each kind can take its sound from another pack (S.nudge, chosen in Settings; Signature until something else is
   picked). Android fixes a channel's sound when the channel is made, so each pack and kind has its own channel; the ones not in use are removed. */
const CH=()=>HS.chimes;
N.packOf=kind=>{const k=(E.S().nudge||{})[kind];return CH()&&CH().PACKS[k]?k:'own'};
N.kindOf=slot=>(CH()&&CH().CAT_OF_SLOT[slot])||'day';
N.channelOf=slot=>{const c=N.kindOf(slot);return CH().channel(N.packOf(c),c)};
N.soundOf=slot=>{const c=N.kindOf(slot);return CH().file(N.packOf(c),c)};
/* one word for the Settings row */
N.soundName=()=>{const C=CH();if(!C)return'';const l=C.CATS.map(c=>N.packOf(c.id));return l.every(k=>k===l[0])?C.PACKS[l[0]].name:'My mix'};
let chans='',lastSig='',lastAt=0,tidied='';
const chosen=()=>CH().CATS.map(c=>N.packOf(c.id)).join();
N.channels=async function(force){
  const p=LN(),C=CH();if(!p||!C)return;
  if(!force&&chans===chosen())return;
  for(const cat of C.CATS){
    const pack=N.packOf(cat.id);
    try{await p.createChannel({id:C.channel(pack,cat.id),name:cat.nudge,description:'Reminders from the System, '+C.PACKS[pack].name+' sound',sound:C.file(pack,cat.id),importance:4,visibility:1,vibration:true})}catch(e){}
  }
  chans=chosen();
};
/* after the reminders have moved to the new channels: forget the channels no kind uses any more, and the old shared one */
N.tidyChannels=async function(){
  const p=LN(),C=CH();if(!p||!C||typeof p.deleteChannel!=='function')return;
  for(const cat of C.CATS){const use=N.packOf(cat.id);for(const k of C.ORDER){if(k===use)continue;try{await p.deleteChannel({id:C.channel(k,cat.id)})}catch(e){}}}
  try{await p.deleteChannel({id:'hs-nudges'})}catch(e){}
};
N.enable=async function(){
  const p=LN();
  if(!p)return{ok:false,msg:'Reminders work in the Android app.'};
  try{
    let st=await p.checkPermissions();
    if(st.display!=='granted')st=await p.requestPermissions();
    if(st.display!=='granted')return{ok:false,msg:'Notifications are blocked. Allow them in Android Settings, Apps, Habit Sync, Notifications.'};
    await N.channels(true);
    setTimeout(N.schedule,50);
    return{ok:true};
  }catch(e){return{ok:false,msg:'Could not turn on reminders: '+((e&&e.message)||e)}}
};
N.disable=async function(){
  const p=LN();lastSig='';if(!p)return;   /* turned on again later, everything is scheduled afresh */
  try{const pend=await p.getPending();if(pend.notifications&&pend.notifications.length)await p.cancel({notifications:pend.notifications})}catch(e){}
};
/* rebuild the next 14 days. Called on open, when the app is left, and when times change. Today's slot is skipped if it is already done. */
N.schedule=async function(){
  const p=LN(),S=E.S(),rm=S.remind;
  if(!p||!rm.on)return;
  try{
    const lvl=S.cfg.roast==='off'?'nice':S.cfg.roast,name=S.cfg.name||'Hunter',today=E.dkey(),d=S.days[today]||{};
    const ms=m=>!!(d.done&&d.done[m])||!!(d.skip&&d.skip[m]);
    const mc=E.moodCtx?E.moodCtx():null,wT=E.cfg().water||0;
    const done={water:!!d.waterHit,weigh:!!d.weighed,lunch:ms('lunch'),dinner:ms('dinner'),rehab:!!(d.reh&&d.reh.done),spark:!!d.spark||!(E.sparkInfo().n>=2),clear:!!d.closed,
      breakfast:ms('breakfast'),midwater:!!d.waterHit||(d.water||0)>=wT*.4,gym:mc?!mc.liftOpen:false};
    /* a session reminder only makes sense for the next few days, and never on a rest day; on a pain day or after a red or sharp check there is no session reminder
       today, and rehab speaks only in the gentlest words (Adeyemi). While a free day is left in the week the streak is not on the line, so no streak reminder. */
    const hurt=d.workout==='pain'||(E.light&&E.checkedIn&&E.checkedIn(d.reh)&&E.light(d.reh)==='red');
    const freeLeft=E.sparkInfo&&E.sparkInfo().freeLeft>0;
    const skipDay=(slot,k,day)=>(slot==='gym'&&(day>2||E.planFor(k)==='Rest'||(day===0&&hurt)))||(slot==='spark'&&day===0&&freeLeft);
    const learn=N.smart()&&!!E.nudgePick,kept=[];if(learn)E.nudgeSettle();
    const sn=E.sparkInfo().n;
    const list=[],now=Date.now();
    if(E.prophesy)E.prophesy();
    const ahead=N.ahead();
    const plan2={};
    for(let day=0;day<14;day++){
      const k=E.addDays(today,day);let cand=[];
      SLOTS.forEach((slot,si)=>{
        if(day===0&&done[slot])return;
        if(skipDay(slot,k,day))return;
        const own=N.timeOf(slot),base=toMin(own.t),pk=learn&&E.nudgePick&&E.nudgeLearns(slot)?E.nudgePick(slot,k,own.src==='own',3):null,ph=N.phoneTime(slot,base,own.src),min=ph!=null?ph:base+(pk?pk.shift:0),at=new Date(k+'T00:00:00');at.setHours(0,min,0,0);   /* Reminders: the phone's usual half hour replaces the learner's time try */
        if(at.getTime()<=now+30000)return;
        if(pk&&pk.quiet)return;
        const gentle=slot==='rehab'&&day===0&&hurt,body=N.line(slot,gentle?'nice':lvl,day,k,pk,!gentle&&N.isLate(slot,min)).replace('{n}',name).replace('{s}',String(sn)).replace('{t}',String(sn+1));
        cand.push({slot:slot,own:own.src==='own',keep:pk?{k:k,s:slot,min:min,arm:ph!=null?0:pk.arm,word:pk.word}:null,n:{id:1000+day*10+si,title:TITLE[slot]||'Habit Sync',body:body,extra:{slot:slot,k:k},actionTypeId:ACT[slot]||undefined,smallIcon:ICON[slot]||'ic_stat_hunter',largeIcon:'mood_'+((E.MOOD_OF_SLOT&&E.MOOD_OF_SLOT[slot])||'calm'),iconColor:'#35E0FF',channelId:N.channelOf(slot),sound:N.soundOf(slot),schedule:{at:at,allowWhileIdle:true},isExactNotification:false,autoCancel:true}});
      });
      ahead.filter(x=>x.day===day).forEach(x=>{
        const at=new Date(k+'T00:00:00');at.setMinutes(x.min);
        if(at.getTime()<=now+30000)return;
        cand.push({slot:x.slot,own:x.slot==='bed'||x.slot==='morning',extra:true,keep:null,n:{id:2000+x.day*10+AHEAD.indexOf(x.slot),title:TITLE[x.slot],body:x.body,extra:{slot:x.slot,k:k},smallIcon:ICON[x.slot],largeIcon:'mood_'+AMOOD[x.slot],iconColor:'#35E0FF',channelId:N.channelOf(x.slot),sound:N.soundOf(x.slot),schedule:{at:at,allowWhileIdle:true},isExactNotification:false,autoCancel:true}});
      });
      /* 0.18: four a day at most, the ones set by hand always among them (E.nudgeChoose). The bedtime and the prophecy's morning line ride outside the four.
         A day's four are chosen the first time that day is planned and kept (S.capPlan): a later plan only drops what is done, it never adds, so the four hold across the day. */
      if(cand.some(c=>c.slot==='morning'))cand=cand.filter(c=>c.slot!=='weigh'||c.own);   /* the prophecy's morning line already asks for the scale (Milo) */
      const extra=cand.filter(c=>c.extra&&c.own),rest=cand.filter(c=>!(c.extra&&c.own));
      const was=day<=2&&S.capPlan&&S.capPlan[k];let pickd;   /* a plan an older build kept for a later day is not trusted */
      if(was&&E.nudgeChoose)pickd=rest.filter(c=>c.own||was.indexOf(c.slot)>=0);
      else{pickd=E.nudgeChoose?E.nudgeChoose(rest):rest;if(S.capPlan&&E.nudgeChoose&&day<=2)plan2[k]=pickd.map(c=>c.slot)}   /* only the next three days are kept: further days are chosen afresh, so the session reminder (three days ahead at most) is never locked out (Milo) */
      if(was)plan2[k]=was;
      pickd=pickd.concat(extra);
      pickd.forEach(c=>{list.push(c.n);if(c.keep)kept.push(c.keep)});
    }
    if(S.capPlan){S.capPlan=plan2;E.persist&&E.persist()}
    if(learn)E.nudgeKeep(kept);
    /* nothing changed since the last plan: the phone already holds exactly these (Bolt: each leave scheduled 56 reminders again) */
    const sig=list.map(x=>x.id+'|'+(+x.schedule.at)+'|'+x.body+'|'+x.channelId).join('~');
    if(sig===lastSig&&Date.now()-lastAt<6*36e5)return;
    /* Battery: the channels and the buttons are asked of the phone only now, so the plan above (and what it keeps) is made before the first wait,
       inside the leave that writes the save once (engine.js) */
    await N.channels();await N.actions();
    /* same ids replace the old reminders, so the phone is never left with none: schedule first, then cancel only what is stale */
    if(list.length)await p.schedule({notifications:list});
    const keep=new Set(list.map(x=>x.id)),pend=await p.getPending();
    const stale=(pend.notifications||[]).filter(n=>!keep.has(n.id));
    if(stale.length)await p.cancel({notifications:stale});
    lastSig=sig;lastAt=Date.now();
    if(tidied!==chosen()){await N.tidyChannels();tidied=chosen()}
  }catch(e){}
};
document.addEventListener('visibilitychange',()=>{if(document.hidden)N.schedule()});
/* Reminders: every time the app comes to the front (and once at start) its half hour is noted (E.noteOpen), so reminders can learn when the phone is picked up */
const opened=()=>{try{if(E.noteOpen)E.noteOpen(Date.now())}catch(e){}};
setTimeout(opened,0);document.addEventListener('visibilitychange',()=>{if(!document.hidden)opened()});
/* tapping a reminder opens the screen it is about */
N.open=function(slot){
  const U=HS.ui;if(!U)return;
  try{
    if(U.scene)U.scene.close();   /* the quote scene lies over everything: a reminder would open its sheet unseen */
    if(U.sh)U.closeSheetQuiet&&U.closeSheetQuiet();
    if(U.tab!=='home'&&U.act.tab)U.act.tab('home');
    if(slot==='lunch'||slot==='dinner'||slot==='breakfast')U.plateSheet(slot);
    else if(slot==='weigh')U.weighSheet();
    else if(slot==='gym')U.gymSheet();
    else if(slot==='rehab'&&U.act.cooldown)U.act.cooldown(E.rehabPlan?E.rehabPlan().mode:'full');
    else if(slot==='bed'||slot==='weak')U.act.ahead&&U.act.ahead();
    else if(slot==='morning')(E.reveal&&E.reveal()&&U.act.reveal)?U.act.reveal():U.weighSheet();
    else if(slot==='spark')U.act.streaks&&U.act.streaks();
    else if(slot==='clear'&&E.chestReady&&E.chestReady()&&U.act.chestOpen)U.act.chestOpen();
    else if((slot==='water'||slot==='midwater'))U.act.plus('water');
  }catch(e){}
};
let tapOn=false;
function listenTaps(){
  const p=LN();if(tapOn||!p||typeof p.addListener!=='function')return;tapOn=true;
  try{const r=p.addListener('localNotificationActionPerformed',ev=>{const x=ev&&ev.notification&&ev.notification.extra,s=x&&x.slot;if(!s)return;const a=ev.actionId&&ev.actionId!=='tap'?N.act(ev.actionId,x):null;if(a){setTimeout(()=>{const U=HS.ui;if(U&&U.render){U.render();U.undoToast&&U.undoToast(a,null,'OK')}},300);return}setTimeout(()=>N.open(s),300)});if(r&&r.catch)r.catch(()=>{})}catch(e){}
}
setTimeout(listenTaps,0);
const schedBase=N.schedule;N.schedule=function(){listenTaps();return schedBase.apply(this,arguments)};
})();
