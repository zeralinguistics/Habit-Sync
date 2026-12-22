/* insight.js: checks the real-burn model, the week table, the flat-scale reading, the five health areas and the stats scale. Pure Node, no browser.
   usage: node prototype/test/insight.js
   The scale and the log are made up from a burn we choose (2,300 kcal a day), so the model must find that number again. */
'use strict';
const fs=require('fs'),path=require('path'),vm=require('vm');
const root=path.join(__dirname,'..','js');
const store={};
class FD extends Date{constructor(...a){if(a.length===0)super(2026,11,14,12,30);else super(...a)}static now(){return new Date(2026,11,14,12,30).getTime()}}
const sandbox={console,Math,JSON,Object,Array,String,Number,Date:FD,Set,Map,isNaN,parseFloat,parseInt,setTimeout,clearTimeout,
  localStorage:{getItem:k=>k in store?store[k]:null,setItem:(k,v)=>{store[k]=String(v)},removeItem:k=>{delete store[k]}},
  navigator:{},document:{addEventListener(){},hidden:false,visibilityState:'visible'},location:{href:'file:///x'}};
sandbox.window=sandbox;sandbox.self=sandbox;
vm.createContext(sandbox);
['nutri-data.js','data.js','content.js','lifts.js','joint.js','engine.js','engine-plus.js','nutri.js','engine-v8.js','engine-insight.js','engine-whoop.js'].forEach(f=>{
  try{vm.runInContext(fs.readFileSync(path.join(root,f),'utf8'),sandbox,{filename:f})}catch(e){console.log('could not load',f,e.message);process.exit(1)}
});
const HS=sandbox.HS,E=HS.E,IX=HS.NUT_IX;
let fails=0,n=0;
const ok=(c,msg)=>{n++;if(!c){fails++;console.log('FAIL',msg)}};
const near=(a,b,tol,msg)=>ok(Math.abs(a-b)<=tol,msg+' (got '+a+', want '+b+' ± '+tol+')');

/* ---- a made-up life: 56 days, eating E kcal on logged days, burning B, weighing in daily ---- */
const FOOD='Chicken breast, cooked',per100=HS.DB[FOOD].n[IX.k];
function build(o){
  o=Object.assign({burn:2300,eat:1900,days:56,logEvery:1,weighEvery:1,startW:80},o);
  const st=E.migrate({});
  const today=E.dkey(),first=E.addDays(today,-o.days);
  st.start=first;st.startW=o.startW;st.cfg.height=166;st.cfg.age=21;
  const perDay=(o.eat-o.burn)/7700;
  for(let i=0;i<o.days;i++){
    const k=E.addDays(first,i);
    const d=E.migrate({days:{x:{}}}).days.x||{};
    const day=Object.assign({},st.days[k]||{});
    const full=E.migrate({days:{[k]:{items:[],done:{}}}}).days[k];
    if(i%o.logEvery===0){full.items=[{name:FOOD,g:o.eat/per100*100,meal:'lunch'}];full.done={breakfast:true,lunch:true,dinner:true}}
    st.days[k]=full;
    if(i%o.weighEvery===0)st.weights[k]=Math.round((o.startW+perDay*i+Math.sin(i*1.7)*.25)*10)/10;
  }
  E._set(st);
  return st;
}

/* ---- the burn is found again ---- */
build({});
let m=E.tdee();
ok(m.ready&&m.conf==='Solid','a full 56 days is Solid, got '+m.conf);
near(m.implied,2300,150,'implied burn from log and scale');
near(m.est,2300,180,'blended burn');
ok(m.est>=m.est-m.spread&&m.spread>=100&&m.spread<=400,'range is sane '+m.spread);
near(m.eaten,1900,20,'average eaten on logged days');
ok(m.coverage>.95,'coverage is complete');
ok(m.kgWeek<-.25&&m.kgWeek>-.5,'trend per week matches a 400 kcal gap: '+m.kgWeek);

/* ---- eating above the burn is found too ---- */
build({burn:2300,eat:2600});
m=E.tdee();near(m.implied,2300,150,'implied burn when eating more');
ok(m.kgWeek>0,'the trend is up when eating above the burn');

/* ---- little data gives the formula back and says it is learning ---- */
build({days:8});
m=E.tdee();ok(!m.ready&&m.conf==='Learning','8 days is Learning and not ready');
ok(m.est===m.prior,'not ready: the estimate is the formula');
build({days:30,logEvery:3,weighEvery:4});
m=E.tdee();ok(m.conf!=='Solid','sparse logs are never Solid, got '+m.conf);
ok(m.coverage<.5,'coverage reads low');
ok(m.spread>=250,'sparse logs widen the range '+m.spread);

/* ---- the gap at the target never changes the target ---- */
build({});
const kcal0=E.cfg().kcal,g=E.gapPlan();
ok(E.cfg().kcal===kcal0,'the target is not changed by reading the burn');
near(g.gap,Math.round(g.burn-g.plan),1,'gap is burn minus the daily target');
near(g.kgWeek,g.gap*7/7700,.01,'kg a week is the gap over 7,700');

/* ---- week by week ---- */
const wk=E.weeklyEnergy(8);
ok(wk.length===8,'eight weeks of table, got '+wk.length);
ok(wk.every(w=>w.days===7&&w.logged===7),'every week has 7 logged days');
near(wk[0].ate,1900,20,'week ate');
near(wk[0].dw,-.36,.5,'week trend change follows a 400 kcal gap');
ok(wk[0].to>wk[1].to,'newest week first');

/* ---- a flat scale: asks, explains, never promises ---- */
build({burn:2300,eat:2300});
let p=E.plateau();
ok(p.flat&&!p.camp,'eating at the burn is flat: '+JSON.stringify([p.flat,p.dw]));
ok(p.lines.some(l=>/close to even/.test(l)),'says why: eating close to the burn');
E.setPlateauAnswer('sleep',true);E.setPlateauAnswer('salt',true);
p=E.plateau();
ok(p.asked.sleep&&p.asked.salt&&!p.asked.out,'answers are kept');
ok(p.lines.some(l=>/Short sleep/i.test(l)),'a ticked question adds its line');
E.setPlateauAnswer('sleep',false);
ok(!E.plateau().asked.sleep,'a ticked question can be unticked');
ok(E.S().insight&&typeof E.S().insight==='object','answers live in S.insight');
const body=E.PLATEAU_QS.map(q=>q.t+' '+q.say).join(' ')+E.plateau().lines.join(' ');
ok(!/\b(fat|lazy|weak|ugly|disgust|failure|should be ashamed)\b/i.test(body),'no body words in the plateau text');
ok(!/\b(days|weeks) (until|to) (reach|hit|goal)|by (january|february|march)\b/i.test(body),'no promised timeline in the plateau text');
build({});
ok(!E.plateau().flat,'a falling scale is not flat');
build({days:10,weighEvery:5});
ok(E.plateau().weighIns<6&&!E.plateau().flat,'few weigh-ins: not judged');
/* under-logging: the log says a deficit the scale does not show */
build({burn:2300,eat:1500,days:56});
{const st=E.S();Object.keys(st.weights).forEach((k,i)=>{st.weights[k]=80+Math.sin(i*1.7)*.2});}
p=E.plateau();ok(p.flat&&p.lines.some(l=>/missing from the log/.test(l)),'flat scale with a big logged gap points at the log');

/* ---- the five health areas ---- */
build({});
const areas=E.healthAreas(7);
ok(areas.length===5&&areas.map(a=>a.id).join()==='bones,blood,immune,muscle,heart','five areas in order');
areas.forEach(a=>{
  ok(a.rows.length===4,a.id+' has four nutrients');
  ok(a.score!=null&&a.score>=0&&a.score<=1,a.id+' score is 0 to 1: '+a.score);
  ok(['good','ok','low'].includes(a.state),a.id+' has a state');
  a.rows.forEach(r=>ok(r.pw>=0&&r.pw<=1,a.id+' '+r.k+' share 0 to 1'));
});
ok(areas.find(a=>a.id==='heart').rows.some(r=>r.kind==='max'),'heart carries the sodium and saturated fat limits');
/* a day of only chicken has little calcium: bones must read low and not crash on missing foods */
const bones=areas.find(a=>a.id==='bones');
ok(bones.state==='low'&&bones.low.some(r=>r.k==='ca'),'bones are low on a chicken-only diet, calcium named');
ok(E.fixFoods('ca',3).length>=1,'there are foods to fix calcium');
E.S().days[E.dkey()].items=[];E.S().days[E.dkey()].done={};
ok(E.healthAreas(7).every(a=>a.state!=='none'),'last 7 finished days still count when today is empty');
build({days:1});
ok(E.healthAreas(7).every(a=>a.score==null||a.score>=0),'a nearly empty log does not crash');
E._set(E.migrate({}));
ok(E.healthAreas(7).every(a=>a.state==='none'),'no log at all reads no data');

/* ---- every nutrient once, lowest first ---- */
build({});
const hn=E.healthNutrients(7);
ok(hn.length===17,'seventeen nutrients across the five areas, got '+hn.length);
ok(new Set(hn.map(x=>x.k)).size===17,'each nutrient appears once');
ok(hn.every((x,i)=>i===0||(hn[i-1].pw||0)<=(x.pw||0)),'lowest share first');
ok(hn.every(x=>x.name&&x.name.length<=12),'short names fit one line');
ok(hn.find(x=>x.k==='mg').areas.length===2&&hn.find(x=>x.k==='zn').areas.length===2,'magnesium and zinc count for two areas');
ok(hn.every(x=>x.areas.length>=1),'every nutrient belongs to an area');

/* ---- the stats on one scale ---- */
const st=E.migrate({});st.stats={STR:97,VIT:300,AGI:50,SNS:120};E._set(st);
const sn=E.statsNorm();
ok(sn.length===4&&sn.map(x=>x.k).join()==='STR,VIT,AGI,SNS','four stats in order');
sn.forEach(x=>ok(x.lv>=0&&x.pct>=0&&x.pct<1,x.k+' level and bar are valid'));
ok(sn[0].raw===97&&sn[1].raw===300,'raw numbers are kept');
const lv=k=>sn.find(x=>x.k===k).lv;
ok(Math.abs(lv('STR')-lv('VIT'))<=2,'STR 97 and VIT 300 land within two levels of each other: '+lv('STR')+' and '+lv('VIT'));


/* ---- the rank ladder ---- */
{const s2=E.migrate({});s2.aura=E.LVF(12)+100;E._set(s2);
 const R=E.rankInfo();
 ok(R.rank==='C'&&R.level===12&&R.next==='B'&&R.nextLevel===18&&R.levelsLeft===6,'level 12 is rank C, B comes at level 18: '+JSON.stringify([R.rank,R.level,R.next,R.nextLevel]));
 ok(R.xpToNext===E.LVF(18)-s2.aura,'XP to the next rank is counted from the real XP');
 ok(R.pct>=0&&R.pct<.1&&R.ranks.join('')==='EDCBAS','the rank bar starts near empty at the first level of a rank');
 s2.aura=E.LVF(31);E._set(s2);const T=E.rankInfo();
 ok(T.rank==='S'&&T.next===null&&T.pct===1&&T.xpToNext===0,'rank S is the top: nothing next');}

/* ---- the week as rings and pillar dots ---- */
{const s3=E.migrate({});s3.start=E.addDays(E.dkey(),-20);E._set(s3);
 const k1=E.keyOffset(-1),d1=E.day(k1);d1.weighed=true;d1.done={breakfast:true,lunch:true};d1.pAward=true;d1.water=3000;d1.waterHit=true;
 const k2=E.keyOffset(-2),d2=E.day(k2);d2.workout='pain';
 const wd=E.weekDays();
 ok(wd.length===7&&wd[6].today&&wd[0].k===E.keyOffset(-6),'seven days, oldest first, today last');
 ok(wd[5].met>=4&&wd[5].state==='lit','a day with four pillars lights the streak');
 ok(wd[4].state==='safe','a pain day reads as protected');
 ok(wd.every(x=>'MTWTFSS'.indexOf(x.dow)>=0),'each day has its letter');
 const wp=E.weekPillars();
 ok(wp.tot.check===1&&wp.tot.fuel===1&&wp.tot.protein===1&&wp.tot.water===1,'pillar totals count the days: '+JSON.stringify(wp.tot));
 ok(wp.lit===1&&wp.kept===2,'lit counts lit days, kept adds protected ones: '+wp.lit+', '+wp.kept);
 ok(wd.slice(0,4).every(x=>x.state==='free'||x.state==='miss')&&wd[6].state==='open','empty days read free or missed, the same as the streak, and today is open: '+wd.map(x=>x.state).join());
 const sp=E.sparkStates().map;ok(wd.every(x=>x.state===sp[x.k]),'every ring matches the streak verdict for its day');}
{const s5=E.migrate({});s5.start=E.dkey();E._set(s5);
 const wd=E.weekDays();ok(wd.slice(0,6).every(x=>x.state==='before')&&wd[6].state==='open'&&E.weekPillars().lit===0,'on the first day the six days before the start read as before, not as misses');}

/* ---- what fed each stat today ---- */
{const s4=E.migrate({});E._set(s4);
 let f=E.statToday();
 ok(['STR','VIT','AGI','SNS'].every(k=>f[k].fed===false&&f[k].next.length>5),'a blank day fed nothing and says what would');
 const d=E.day();d.workout='done';d.weighed=true;d.done={lunch:true};
 f=E.statToday();
 ok(f.STR.fed&&f.VIT.fed&&f.SNS.fed&&!f.AGI.fed,'a session, a meal and a weigh-in feed STR, VIT and SNS');
 ok(Object.keys(E.STAT_HOW).every(k=>E.STAT_HOW[k].length<=26),'each stat says what feeds it in a few words');}
{const s6=E.migrate({});E._set(s6);const d=E.day();d.waterHit=true;d.stepsAward=true;d.workout='pain';
 const f=E.statToday();
 ok(f.VIT.fed&&/water/.test(f.VIT.next),'water alone feeds Vitality and the hint says so: '+f.VIT.next);
 ok(f.AGI.fed,'any steps feed Agility, as they raise it');
 ok(f.SNS.fed&&/pain/.test(f.SNS.next),'a pain day feeds Sense, as it raises it: '+f.SNS.next);}
{const s7=E.migrate({});E._set(s7);const d=E.day();d.sleepAward=true;
 const f=E.statToday();ok(f.SNS.fed&&/sleep/.test(f.SNS.next),'sleep alone feeds Sense and the hint says so: '+f.SNS.next);}

/* ---- a save from before this version loads ---- */
const old=E.migrate({v:5,cfg:{name:'X'},weights:{},days:{}});
ok(old.insight&&typeof old.insight==='object'&&Array.isArray(old.meals)&&old.picks&&typeof old.picks==='object','old saves get insight, meals and picks');
const damaged=E.migrate({insight:'oops',meals:5,picks:[]});
ok(typeof damaged.insight==='object'&&!Array.isArray(damaged.insight)&&Array.isArray(damaged.meals)&&!Array.isArray(damaged.picks),'damaged fields are repaired');

/* ---- round 1 (0.9): taking food or water back takes the pillar back, and XP is paid once ---- */
{const s8=E.migrate({});E._set(s8);const d=E.day(),T=E.T();
 E.addFood('Chicken breast, cooked',1000,'lunch');E.finishMeal('lunch');
 const a1=E.S().aura;ok(d.pAward&&d.pPaid&&d.done.lunch,'a big chicken lunch lights protein and the meal');
 E.removeItem(0);
 ok(!d.pAward&&!d.done.lunch,'removing it turns the protein pillar and the empty meal off again');
 E.addFood('Chicken breast, cooked',1000,'lunch');
 ok(d.pAward&&E.S().aura-a1<60,'lighting protein again pays no second 60 XP (got +'+(E.S().aura-a1)+')');
 E.addWater(T.water||E.cfg().water);ok(d.waterHit&&d.wPaid,'water target hit');
 const a2=E.S().aura;E.addWater(-250);ok(!d.waterHit,'an undo below the target turns the water pillar off');
 E.addWater(250);ok(d.waterHit&&E.S().aura===a2,'hitting it again pays nothing twice');}
{const old=E.migrate({days:{'2026-12-01':{items:[],pAward:true,waterHit:true}}});
 ok(old.days['2026-12-01'].pPaid===true&&old.days['2026-12-01'].wPaid===true,'an old day that already earned protein and water keeps them as paid');}
{const s9=E.migrate({});E._set(s9);const m=(E.addFood('Chapati',80,'dinner'),E.saveMeal('Roti night','dinner'));
 ok(m&&m.meal==='dinner','a saved meal remembers which meal it was');}

/* round 4: a damaged backup loads without NaN */
{const bad=E.migrate({startW:'abc',cfg:{kcal:'0',protein:'x',water:-5,bossEvery:'3'},weights:{'2026-12-01':'83.4','oops':80,'2026-12-02':null,'2026-12-03':900},
   meals:[{name:'ok',meal:'lunch',items:[{name:'Chapati',g:'80'},{name:'Rice'},null]},{name:5},null],remind:{on:true,lunch:1300,dinner:'20:00'},
   days:{'2026-12-01':{items:[{name:'Chapati',g:'x'},{name:'Chapati',g:'40'}]}}});
 ok(bad.startW===84&&bad.cfg.kcal===2050&&bad.cfg.protein===140&&bad.cfg.water===3000&&bad.cfg.bossEvery===3,'numbers in a damaged save fall back to sensible values');
 ok(JSON.stringify(bad.weights)==='{"2026-12-01":83.4}','only real weights are kept, as numbers');
 ok(bad.meals.length===1&&bad.meals[0].items.length===2&&bad.meals[0].items[0].g===80&&bad.meals[0].items[1].g===0,'saved meals are repaired, not lost');
 ok(bad.remind.lunch===undefined&&bad.remind.dinner==='20:00'&&bad.remind.on===true,'a reminder time that is not a time falls back to the default');
 const it=bad.days['2026-12-01'].items;ok(it.length===2&&it[0].g===0&&it[1].g===40,'food with a broken amount is kept at 0 g, never NaN');}

/* round 4: camp week advice, one meaning of a logged day */
{const s10=E.migrate({});E._set(s10);s10.camp={from:E.dkey(),until:E.dkey(),kcal:2500};
 const r=E.report();ok(r.advice.title==='Camp week'&&/2500/.test(r.advice.text)&&/flat trend is the plan/.test(r.advice.text),'a camp week says a flat trend is the plan: '+r.advice.text);
 s10.camp=null;ok(E.report().advice.title!=='Camp week','no camp, no camp advice');
 ok(typeof E.isLogged==='function'&&!E.isLogged({done:{lunch:1},items:[]}),'a day with one meal is not a logged day');}

/* round 5: an activity pays its XP once a day; a change of the streak goal never pays a milestone twice */
{const s11=E.migrate({});E._set(s11);const a0=E.S().aura;
 for(let i=0;i<3;i++){E.logActivity({type:'walk',min:30});E.removeActivity(0)}
 E.logActivity({type:'walk',min:30});
 ok(E.S().aura-a0===30&&E.day().aPaid===true,'logging, removing and logging an activity again pays 30 XP once (got +'+(E.S().aura-a0)+')');
 const old=E.migrate({days:{'2026-12-01':{items:[],acts:[{type:'walk',min:20}]}}});
 ok(old.days['2026-12-01'].aPaid===true,'an old day with an activity counts as paid');}
{const s12=E.migrate({});E._set(s12);const today=E.dkey();s12.start=E.addDays(today,-20);s12.cfg.sparkGoal=3;
 for(let i=0;i<=20;i++){const k=E.addDays(s12.start,i),d=E.day(k);d.weighed=true;d.done={breakfast:true,lunch:true};d.pAward=true;d.pPaid=true;
   if(i>=11){d.reh={done:true};d.water=3000;d.waterHit=true}}
 E.save();E.checkGoals();const a1=E.S().aura,st1=E.sparkInfo();
 E.keepClaims(()=>{s12.cfg.sparkGoal=5});E.checkGoals();const st2=E.sparkInfo();
 ok(st2.start!==st1.start,'the stricter goal moves where the run starts ('+st1.start+' to '+st2.start+')');
 ok(E.S().aura===a1,'changing the streak goal pays no milestone twice (aura '+a1+' to '+E.S().aura+')');
 E.keepClaims(()=>{s12.cfg.sparkGoal=3});E.checkGoals();
 ok(E.S().aura===a1,'changing it back pays nothing either');}

/* the Hunter tab points at what to chase and what to grow */
{const s13=E.migrate({});E._set(s13);E.ensureOwned();
 const nx=E.nextUnlocks(2);
 ok(nx.length===2&&nx.every(x=>!E.S().owned[x.it.id]&&x.p.need>0&&x.p.text),'the closest unlocks are locked pieces with a requirement ('+nx.map(x=>x.it.name).join(', ')+')');
 ok(nx[0].p.pct>=nx[1].p.pct,'the closest unlock comes first');
 ok(E.nextUnlock().it.id===nx[0].it.id,'the single next unlock is the first of the list');
 s13.stats={STR:200,VIT:35,AGI:70,SNS:140};
 const w=E.weakStat();ok(w.k==='STR'||w.k==='VIT'||w.k==='AGI'||w.k==='SNS','the weakest stat is one of the four');
 const nm=E.statsNorm();ok(nm.every(x=>x.lv+x.pct>=w.lv+w.pct),'the weakest stat has the lowest level on the common scale ('+w.k+')');
 s13.stats={STR:0,VIT:0,AGI:0,SNS:0};ok(E.weakStat().k==='STR','a tie goes to the first stat');}

/* ---- Recovery, Strain and Sleep: WHOOP style, from what happened before today ---- */
{const sw=E.migrate({});E._set(sw);const today=E.dkey(),yk=E.addDays(today,-1);
 const day=k=>{sw.days[k]=sw.days[k]||E.migrate({days:{[k]:{items:[],done:{}}}}).days[k];return sw.days[k]};
 ok(E.recoveryOf(today).v===null&&E.recoveryOf(today).need==='sleep','no sleep logged: recovery is not guessed');
 ok(E.whoop(today).line.indexOf('sleep')>0&&E.whoop(today).todo==='Add your sleep','without sleep the Today line asks for it');
 day(today).sleep=8;day(yk).hAct=300;
 const good=E.recoveryOf(today);
 ok(good.v>=75&&good.v<=99&&good.zone==='green','a full night after an easy day reads green ('+good.v+')');
 /* ticking today's habits never moves it */
 const d0=day(today);d0.weighed=true;d0.done={breakfast:true,lunch:true,dinner:true};d0.water=3000;d0.waterHit=true;d0.workout='done';
 ok(E.recoveryOf(today).v===good.v,'habits ticked today do not change recovery');
 day(today).sleep=5;
 const poor=E.recoveryOf(today);ok(poor.v<good.v&&poor.v<=70,'five hours of sleep lowers it ('+poor.v+')');
 day(today).sleep=8;day(yk).hAct=1200;
 const hard=E.recoveryOf(today);ok(hard.v<good.v,'a very hard yesterday lowers it ('+hard.v+' against '+good.v+')');
 day(yk).hAct=300;
 for(let i=2;i<=8;i++)day(E.addDays(today,-i)).hRhr=52;
 day(today).hRhr=62;const hr=E.recoveryOf(today);ok(hr.v<good.v&&hr.parts.some(p=>p.id==='rhr'),'a resting heart rate well above its usual lowers it ('+hr.v+')');
 day(today).hRhr=51;ok(E.recoveryOf(today).v>=good.v-1,'a normal resting heart rate does not');
 ok(E.recoveryOf(today).v<=99,'recovery never shows 100');
 /* strain */
 const d1=day(today);d1.hAct=0;d1.burn=0;d1.hAct=null;
 ok(E.strainOf(today).v===0,'a day with no movement has no strain');
 d1.hAct=250;const s1=E.strainOf(today).v;d1.hAct=600;const s2=E.strainOf(today).v;d1.hAct=1200;const s3=E.strainOf(today).v;
 ok(s1>0&&s1<s2&&s2<s3&&s3<21,'strain climbs with active energy and never reaches 21 ('+s1+', '+s2+', '+s3+')');
 ok(s2>=9&&s2<=14,'about 600 active kcal is a moderate to high day ('+s2+')');
 ok(E.strainBand('green')[0]>E.strainBand('yellow')[0]&&E.strainBand('red')[1]<=10,'the strain band to aim for follows recovery');
 /* safety: pain and short nights cannot be averaged away */
 day(today).sleep=8;day(today).hAct=null;day(yk).hAct=300;delete day(today).hRhr;
 const base0=E.recoveryOf(today);ok(base0.v>=75&&base0.light===null,'a full night with no pain check reads green ('+base0.v+')');
 day(today).reh={items:{},day:0,knee:7,back:0,sharp:false,done:false,n:0,checked:true};
 const red=E.recoveryOf(today),wr0=E.whoop(today);
 ok(red.zone==='red'&&red.v<=33&&red.light==='red','a red pain check turns recovery red whatever the sleep ('+red.v+')');
 ok(/Rehab only/.test(wr0.line)&&/stop any set that hurts/.test(wr0.todo),'a red pain check says rehab only and stop any set that hurts');
 day(today).reh={items:{},day:0,knee:4,back:0,sharp:false,done:false,n:0,checked:true};
 const amb=E.recoveryOf(today);ok(amb.zone==='yellow'&&amb.v<=66,'an amber pain check holds recovery at yellow or lower ('+amb.v+')');
 day(today).reh=null;
 day(today).sleep=5.5;ok(E.recoveryOf(today).v<=66,'under six hours caps recovery at yellow');
 day(today).sleep=4.5;ok(E.recoveryOf(today).v<=40,'under five hours caps it at 40');
 day(today).sleep=8;
 ok(E.strainBand('green',true)[1]<=10,'a rest day never asks for a hard strain, even with green recovery');
 ok(!/full effort/.test(E.whoop(today).todo),'the green line does not tell anyone to go at full effort');
 {const R={days:[],sleep:7.6,recovery:80,change:.5,gap:-300,proteinDays:6,waterDays:6,sessions:4,target:{protein:140,water:3000},report:{advice:{title:'On pace'}}};
  for(let i=0;i<7;i++)R.days.push({today:i===6,proteinHit:true,waterHit:true,workout:'done'});
  ok(E._takeaway(R).h==='Right on pace','losing half a kilo a week reads as right on pace (positive change is a loss)');
  R.change=1.2;ok(E._takeaway(R).h==='Dropping fast','losing more than 0.9 kg a week is called out');
  R.change=.5;R.gap=-900;ok(E._takeaway(R).h==='Eat your target','a very large average gap says to eat the target');
  R.gap=-300;R.change=0;R.gap=-50;ok(E._takeaway(R).h==='The gap is too small','a flat trend with no gap says the gap is too small');
  R.report={advice:{title:'Camp week'}};R.change=0;R.gap=-900;ok(E._takeaway(R).h==='Hold the camp','a camp week never says to cut more');
  R.report={advice:{title:'On pace'}};R.gap=-300;R.change=.5;R.days.forEach((x,i)=>{x.proteinHit=i===6;x.workout=i<2?'done':null});
  ok(E._takeaway(R).h==='Protein is the gap','the takeaway counts finished days (protein on 0 of 6 past days)');
  R.days.forEach(x=>{x.proteinHit=true;x.workout=x.today?null:'pain'});R.days[0].workout=null;
  ok(E._takeaway(R).h!=='Get the sessions in','pain days explain a low session count');}
 /* sleep */
 day(today).sleep=6;day(today).hSleepSt={deep:70,rem:80,light:200,awake:20};
 const sl=E.sleepOf(today);ok(sl.h===6&&sl.pct===80&&sl.zone==='yellow'&&sl.short===1.5&&sl.stages.deep===70,'sleep is hours against the 7.5 h need ('+sl.pct+'%, short by '+sl.short+')');
 ok(E.whoop(today).sleep.pct===80,'the Today bundle carries the same sleep');
 /* the week */
 for(let i=0;i<8;i++){const k=E.addDays(today,-i),dd=day(k);dd.done={breakfast:true,lunch:true,dinner:true};dd.items=[{name:'Chicken breast, cooked',g:i%2?600:300,meal:'lunch'}];dd.sleep=6+i%3;dd.hAct=400+i*80;dd.pAward=!!(i%2);dd.water=i%3===0?3000:1000;dd.waterHit=i%3===0}
 E.save();const wr=E.weekReport();
 ok(wr.days.length===7&&!wr.days.some(x=>x.today)&&wr.days[6].k===E.addDays(today,-1),'the weekly report is the last seven finished days');
 ok(wr.burned>0&&wr.burnedDays===7,'total calories burned adds up the week ('+wr.burned+')');
 ok(wr.best&&wr.worst&&wr.best.k!==wr.worst.k,'a best and a worst day are named');
 ok(wr.proteinDays===4&&wr.waterDays===2,'protein and water hit days are counted ('+wr.proteinDays+', '+wr.waterDays+')');
 ok(wr.takeaway&&wr.takeaway.h&&wr.takeaway.t.length>20,'one takeaway for next week: '+wr.takeaway.h);
 ok(!/\b(fat|obese|lazy|ugly)\b/i.test(JSON.stringify(wr.takeaway)),'the takeaway has no body words');
 ok(Object.keys(E.STAT_INFO).length===4&&Object.keys(E.STAT_INFO).every(k=>E.STAT_INFO[k].name&&E.STAT_INFO[k].what&&E.STAT_INFO[k].grow),'every stat has a plain name, what it is and how to grow it');}

/* ---- amounts said in units a person uses: "3 eggs", "2 chapati", "1½ katori" ---- */
{const DB=HS.DB,q=(name,g)=>E.qty(DB[name],g);
 ok(q('Boiled egg',150)==='3 eggs'&&q('Boiled egg',50)==='1 egg','eggs are counted ("3 eggs", "1 egg")');
 ok(q('Chapati',80)==='2 chapati'&&q('Chapati',20)==='½ chapati','chapati stay chapati, with halves');
 ok(q('Curd',225)==='1½ katori','a bowl food shows katori with a half');
 ok(q('Milk',400)==='2 glasses','plurals are right ("2 glasses")');
 ok(q('Egg white',66)==='2 egg whites','egg whites are counted');
 ok(E.qtyStep(DB['Boiled egg'])===50&&E.qtyStep(DB['Chapati'])===40,'countable foods step by one whole item');
 ok(E.qtyStep(DB['Curd'])===75,'a bowl food steps by half a serving');
 const all=Object.values(DB),bad=all.filter(f=>/NaN|undefined|Infinity/.test(E.qty(f,f.ug)+E.qty(f,f.ug*1.5)+E.qty(f,f.ug*.5))||!(E.qtyStep(f)>0));
 ok(bad.length===0,'every food in the table has a readable amount and a step ('+bad.length+' bad)');
 ok(E.qty({name:'Custom',ug:100},150)!==''&&!/NaN/.test(E.qty(undefined,150)),'a custom or missing food never shows NaN');}

console.log(n-fails+' passed, '+fails+' failed');
process.exit(fails?1:0);
