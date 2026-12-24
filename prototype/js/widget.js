/* widget.js: the bridge to the Android home-screen widgets (Streak, Streak week, Steps, Today and Look ahead). The web app tells the native side what to show,
   and collects water poured from a widget while the app was closed. Android app only; in a browser everything here is a no-op.
   Nothing leaves the phone: the numbers go to private app storage on the same device. */
(function(){
'use strict';
const HS=window.HS=window.HS||{};
const E=HS.E,W=HS.widget={};
const P=()=>HS.native&&HS.native.plugin('HabitWidget');
W.available=()=>!!(HS.native&&HS.native.native()&&P());
/* what the pictures need to know */
W.data=function(){
  const d=E.day(),T=E.T(),tot=E.totals(d),cfg=E.cfg(),th=HS.fx&&HS.fx.THEMES?HS.fx.THEMES[HS.fx.themeId()]:null,si=E.sparkInfo(),met=E.pillarsMet(),mv=HS.ui&&HS.ui.nextMove?HS.ui.nextMove():null,mo=E.mood?E.mood():{key:'calm',line:''};
  return{streak:si.n,lit:!!d.spark||met>=E.sparkGoal(),met:met,goal:E.sparkGoal(),shields:E.sparkInfo().freeLeft,hour:Math.floor(E.nowMin()/6)/10,mood:mo.key,
    kcal:Math.round(tot.k),kcalT:T.kcal,protein:Math.round(tot.p),proteinT:T.protein,water:d.water||0,waterT:cfg.water,steps:+d.hSteps||+d.steps||0,
    theme:th?{c:th.glow,c2:th.acc,rgb:th.glr}:null,stepGoal:E.stepGoal?E.stepGoal():8000,stepDays:W.stepDays(),act:E.activity?E.activity():null,
    next:mv?mv.title:'',ahead:W.ahead(),week:E.sparkWeek().map(x=>({st:x.st,d:x.d,today:x.today}))};
};
/* the steps of the last seven days, today last */
W.stepDays=function(){
  const o=[];for(let i=6;i>=0;i--){const k=E.keyOffset(-i),d=E.S().days[k];o.push({k:k,d:'SMTWTFS'[new Date(k+'T12:00:00').getDay()],n:d?Math.max(0,Math.round(+d.hSteps||+d.steps||0)):0})}
  return o;
};
/* the phone counts by itself, app open or closed: 'on', 'ask' (it can, once allowed), or '' (it cannot) */
W.steps='';
W.allowSteps=async function(on){
  try{const r=await P().allowSteps({on:on!==false});W.steps=(r&&r.steps)||''}catch(e){}
  if(W.steps==='on')W.push(true);
  return W.steps;
};
/* where each night is cut and what was walked before it, so the phone counts a day exactly as the app does (engine-move.js) */
W.stepRule=function(days){
  const cut={},night={},ks=days.map(x=>x.k);ks.push(E.addDays(ks[ks.length-1],1));
  ks.forEach(k=>{cut[k]=E.cutOf(k);night[k]=E.moveNight(k,'s')});return{cut:cut,night:night};
};
/* recovery, strain and sleep now, and up to three things to come */
W.ahead=function(){
  if(!E.whoop||!E.tonight)return{next:[]};
  const w=E.whoop(),e=E.endOfDay(),n=[],L=z=>z==='green'?'g':z==='yellow'?'y':z==='red'?'r':'n',g=E.gateAhead();
  if(w.recovery.v!=null){const t=E.tomorrow();if(t.plan.v!=null)n.push({k:'Tomorrow',v:t.plan.v+'%',light:L(t.plan.zone)})}
  n.push({k:'Asleep by',v:E.clock(E.tonight().bed)});
  if(e.sureP&&!(e.sure&&e.sure.protein===false))n.push({k:'Protein ends',v:e.protein+' g',light:e.short<=5?'g':'y'});
  else if(g&&g.next)n.push({k:g.next.kg+' kg gate',v:g.next.say});
  return{rec:w.recovery.v,light:L(w.recovery.zone),strain:w.strain.v,sleep:w.sleep.h,sleepT:E.SLEEP_NEED,next:n};
};
let last='',lastAt=0,t=null,fontsReady=false,busy=false,again=false;
/* Each widget is a scene (widget-art.js): one sharp still picture plus a few small layers that the phone itself moves. Every mood still to come today
   gets its scene, and the native side swaps them at the times in the timeline, even while the app is closed. A picture is named after what is on it,
   and only pictures the phone does not have yet are sent: a glass of water sends one small still per widget and mood, never the figure again. */
const tick=()=>new Promise(r=>setTimeout(r,0));
const pack=cv=>{let u=cv.toDataURL('image/webp',.92);if(u.indexOf('data:image/webp')!==0)u=cv.toDataURL('image/png');return u.split(',')[1]};
const hash=s=>{let a=0x811c9dc5,b=5381;for(let i=0;i<s.length;i++){const c=s.charCodeAt(i);a=Math.imul(a^c,16777619);b=(Math.imul(b,33)+c)|0}return(a>>>0).toString(36)+(b>>>0).toString(36)};
/* the moods worth drawing now: the current one and every one coming before the day ends (never more than five) */
W.plan=function(){
  const tl=(E.moodTimeline?E.moodTimeline():[]).slice(0,5),moods=[];
  tl.forEach(x=>{if(moods.indexOf(x.mood)<0)moods.push(x.mood)});
  if(!moods.length)moods.push('calm');
  return{timeline:tl.map(x=>({at:x.at,mood:x.mood})),moods:moods};
};
/* pixels per dp: the screen's own (3 at most), less only when a widget's pictures would weigh more than Android accepts */
W.scale=function(w,h,dpr,budget){return Math.max(1,Math.min(dpr,Math.sqrt((budget||5e6)/(4*3*Math.max(1,w*h)))))};
W.push=async function(force){
  if(!W.available())return false;
  if(busy){again=true;return true}
  busy=true;
  try{
    const sz=await P().sizes();
    const list=(sz&&sz.widgets)||[];W.steps=(sz&&sz.steps)||'';
    if(W.steps==='ask'&&list.some(w=>w.kind==='steps')&&HS.ui&&HS.ui.stepsOffer)HS.ui.stepsOffer();
    if(!list.length)return true;
    const data=W.data(),pl=W.plan(),key=JSON.stringify([data,list,pl,E.S().wmove]);
    if(!force&&key===last)return true;
    if(!fontsReady){try{await document.fonts.load('600 20px "Exo 2"');await document.fonts.load('700 20px "Rajdhani"');await document.fonts.ready;if(HS.brand&&HS.brand.ready)await HS.brand.ready;if(HS.knight)await HS.knight.ready}catch(e){}fontsReady=true}
    const dpr=Math.min(3,Math.max(1.5,sz.density||2)),cfg=E.cfg(),ver='v'+hash(String(HS.VERSION))+'_',have=new Set(sz.have||[]),r2=x=>Math.round(x*100)/100;
    let chunk=[];const scenes=[];
    const send=async(name,b64)=>{have.add(name);chunk.push({name:name,png:b64});if(chunk.length>=6){const c=chunk;chunk=[];await P().update({images:c})}else await tick()};
    for(const w of list){
      const s=W.scale(w.w,w.h,dpr,sz.budget);
      for(const m of pl.moods){
        const sc=HS.widgetArt.scene(w.kind,w.w,w.h,s,Object.assign({},data,{mood:m}),m,{has:k=>have.has(ver+k)});
        const b=pack(sc.base),bn='b_'+hash(b);if(!have.has(bn))await send(bn,b);
        for(const l of sc.layers)if(l.cv&&!have.has(ver+l.id))await send(ver+l.id,pack(l.cv));
        scenes.push({id:w.id,mood:m,json:JSON.stringify({w:w.w,h:w.h,s:s,base:bn,live:sc.live?sc.live.at:undefined,layers:sc.layers.map(l=>({m:l.m,b:l.b?1:undefined,p:ver+l.id,x:r2(l.x),y:r2(l.y),w:r2(l.w),h:r2(l.h)}))})});
      }
    }
    await P().update({images:chunk,commit:true,motion:E.S().wmove||'full',day:E.dkey(),dayStart:cfg.dayStart==null?5:cfg.dayStart,steps:JSON.stringify(Object.assign({goal:data.stepGoal,act:data.act?Object.assign({day:E.dkey()},data.act):undefined,days:data.stepDays.reduce((a,x)=>(a[x.k]=x.n,a),{})},W.stepRule(data.stepDays))),timeline:JSON.stringify(pl.timeline),mood:pl.moods[0],moods:pl.moods,scenes:scenes});
    last=key;lastAt=Date.now();return true;
  }catch(e){return false}
  finally{busy=false;if(again){again=false;W.schedule()}}
};
W.schedule=function(){clearTimeout(t);t=setTimeout(()=>{W.push()},900)};
/* water poured from a widget while the app was closed */
W.consume=async function(){
  if(!W.available())return 0;
  try{
    const r=await P().consume(),ml=r&&r.water>0?r.water:0;
    if(ml){E.addWater(ml);if(HS.ui&&HS.ui.sys)HS.ui.sys('Added '+ml+' ml of water.','good',true)}
    /* 0.18: a launcher shortcut asked for a screen */
    const go=r&&r.go;if(go&&HS.ui)setTimeout(()=>W.go(go),400);
    return ml;
  }catch(e){return 0}
};
W.go=function(go){
  const U=HS.ui;if(!U)return;
  try{if(U.sh||U.scene)return;   /* a sheet already open (the welcome, a plate) is never closed under the owner's hands */
    if(U.tab!=='home'&&U.act.tab)U.act.tab('home');
    if(go==='meal')U.plateSheet(U.mealOpen?U.mealOpen():(U.mealNow&&U.mealNow()!=='snack'?U.mealNow():'lunch'));else if(go==='weigh')U.weighSheet()}catch(e){}
};
W.start=async function(){
  if(!W.available())return;
  await W.consume();W.push();
  const prev=E.afterSave;E.afterSave=function(){if(prev)prev();W.schedule()};
  /* 0.18: leaving the app redraws every widget scene only when something on them changed, or half an hour after the last full drawing; before, each leave drew
     and encoded every scene of every mood again although the phone already had them */
  document.addEventListener('visibilitychange',()=>{if(document.hidden)W.push(Date.now()-lastAt>18e5);else W.consume().then(()=>W.push())});
  /* the quick-settings tile is tapped with the app still open behind the shade: no visibilitychange, but the window gets its focus back (0.18) */
  window.addEventListener('focus',()=>{W.consume().then(ml=>{if(ml)W.push()})});
};
})();
