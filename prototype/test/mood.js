/* mood.js: checks which mood the app's mark is in through the day, and the timeline the widgets use to change face on their own. Pure Node, no browser.
   usage: node prototype/test/mood.js
   The clock is ours to set and the streak is stubbed, so every rule is tested at the minute it should change. */
'use strict';
const fs=require('fs'),path=require('path'),vm=require('vm');
const root=path.join(__dirname,'..','js');
const store={};
let CLOCK=new Date(2026,11,14,12,30).getTime();
class FD extends Date{constructor(...a){if(a.length===0)super(CLOCK);else super(...a)}static now(){return CLOCK}}
const sandbox={console,Math,JSON,Object,Array,String,Number,Date:FD,Set,Map,isNaN,parseFloat,parseInt,setTimeout,clearTimeout,
  localStorage:{getItem:k=>k in store?store[k]:null,setItem:(k,v)=>{store[k]=String(v)},removeItem:k=>{delete store[k]}},
  navigator:{},document:{addEventListener(){},hidden:false,visibilityState:'visible'},location:{href:'file:///x'}};
sandbox.window=sandbox;sandbox.self=sandbox;
vm.createContext(sandbox);
['nutri-data.js','data.js','content.js','lifts.js','joint.js','engine.js','engine-plus.js','nutri.js','engine-v8.js','engine-insight.js','engine-whoop.js','engine-mood.js'].forEach(f=>{
  try{vm.runInContext(fs.readFileSync(path.join(root,f),'utf8'),sandbox,{filename:f})}catch(e){console.log('could not load',f,e.message);process.exit(1)}
});
const HS=sandbox.HS,E=HS.E;
let fails=0,n=0;
const ok=(c,msg)=>{n++;if(!c){fails++;console.log('FAIL',msg)}};
const at=(h,m)=>{CLOCK=new Date(2026,11,14,h,m).getTime()};   /* hours past midnight count as the same day until 5 am, as the app does */
const atNext=(h,m)=>{CLOCK=new Date(2026,11,15,h,m).getTime()};

function fresh(o){
  o=Object.assign({n:5,met:0,plan:'Push',workout:null,water:0,done:{},skip:{},started:true},o);
  const st=E.migrate({});
  const today='2026-12-14';
  st.start=o.started?E.addDays(today,-30):today;
  st.cfg.water=3000;
  E._set(st);
  const d=E.day(today);
  d.done=Object.assign({breakfast:false,lunch:false,dinner:false},o.done);d.skip=Object.assign({},o.skip);d.water=o.water;
  if(o.workout)d.workout=o.workout;
  E.planFor=()=>o.plan;
  E.sparkInfo=()=>({n:o.n,start:null,safe:0,freeLeft:2,freeUsed:[]});
  E.sparkStates=()=>({map:{},n:o.n,breaks:{},freeLeft:2});
  E.pillarsMet=()=>o.met;
  E.sparkGoal=()=>3;
  return d;
}
const key=(h,m)=>{at(h,m);return E.mood().key};

/* ---- the quiet start of a day ---- */
fresh({n:5});
ok(key(7,30)==='calm','07:30 with nothing missed is calm');
ok(key(9,59)==='calm','just before 10 the breakfast window has not been missed yet');
ok(key(10,0)==='hungry','at 10:00 an unlogged breakfast makes it hungry');
ok(E.mood().line==='Breakfast still open','the line names the meal');
/* ---- logged and skipped meals are never missed ---- */
fresh({n:5,done:{breakfast:true}});
ok(key(10,30)==='calm','breakfast logged: calm at 10:30');
fresh({n:5,skip:{breakfast:true}});
ok(key(10,30)==='calm','a skipped meal is a decision, not a miss');
fresh({n:5,done:{breakfast:true}});
ok(key(15,0)==='hungry','lunch missed from 15:00');
ok(E.mood().line==='Lunch still open','lunch named');
fresh({n:5,met:3,done:{breakfast:true,lunch:true},water:3000,workout:'done'});
ok(key(21,59)==='lit','21:59 with dinner open but today lit is lit, not hungry');
ok(key(22,0)==='hungry','from 22:00 an unlogged dinner is hungry even on a lit day');
ok(E.mood().line==='Dinner still open','dinner named');

/* ---- training ---- */
fresh({n:5,done:{breakfast:true,lunch:true,dinner:true},water:3000});
ok(key(16,0)==='calm','a training day is calm before 17:30');
ok(key(17,30)==='lift','17:30 with the session still open: lift');
ok(E.mood().line==='Push day still open','the line names the session');
fresh({n:5,done:{breakfast:true,lunch:true,dinner:true},water:3000,workout:'done'});
ok(key(18,0)!=='lift','a finished session is never lift');
fresh({n:5,done:{breakfast:true,lunch:true,dinner:true},water:3000,workout:'pain'});
ok(key(17,45)!=='lift','a pain day is never punished: not lift');
fresh({n:5,done:{breakfast:true,lunch:true,dinner:true},water:3000,workout:'pass'});
ok(key(17,45)!=='lift','a rest pass is never punished: not lift');
fresh({n:5,done:{breakfast:true,lunch:true,dinner:true},water:3000,plan:'Rest'});
ok(key(17,45)!=='lift','a rest day has no lift mood');

/* ---- water ---- */
fresh({n:5,done:{breakfast:true,lunch:true},water:200,plan:'Rest'});
ok(key(13,0)==='calm','water is not judged before 14:00');
ok(key(15,0)==='thirsty','200 ml at 15:00 is behind: thirsty');
fresh({n:5,done:{breakfast:true,lunch:true},water:2000,plan:'Rest'});
ok(key(15,0)==='calm','water on pace is calm');

/* ---- the streak ---- */
fresh({n:12,met:1,done:{breakfast:true,lunch:true,dinner:true},water:3000,plan:'Rest'});
ok(key(17,59)==='calm','before 18:00 the streak is not yet at risk');
ok(key(18,0)==='risk','from 18:00 an unlit day with a streak is on the line');
ok(E.mood().line==='12-day streak on the line','the line says how long the streak is');
fresh({n:12,met:3,done:{breakfast:true,lunch:true,dinner:true},water:3000,plan:'Rest'});
ok(key(19,0)==='lit','three pillars lit: lit, not at risk');
fresh({n:1,met:0,done:{breakfast:true,lunch:true,dinner:true},water:3000,plan:'Rest'});
ok(key(19,0)==='calm','a one-day streak is not worth a scare');
fresh({n:0,met:0,done:{breakfast:true,lunch:true},water:2000,plan:'Rest'});
ok(key(9,0)==='cold','no streak after the first day: cold');
fresh({n:0,met:0,started:false,done:{breakfast:true},plan:'Rest'});
ok(key(9,0)==='calm','the very first day is calm, not cold');
fresh({n:0,met:3,done:{breakfast:true,lunch:true,dinner:true},plan:'Rest'});
ok(key(12,0)==='lit','lighting the day warms a cold mark');

/* ---- night ---- */
fresh({n:5,met:3,done:{breakfast:true,lunch:true,dinner:true},water:3000,workout:'done'});
ok(key(22,59)==='lit','22:59 is still awake');
ok(key(23,0)==='sleep','23:00 is asleep');
ok(key(1,0)==='sleep','1 am is asleep');
atNext(4,0);
ok(E.mood().key==='sleep','4 am the next morning is still asleep');
E.startDay();ok(E.mood().key!=='sleep','up early and the day started: awake');
fresh({n:12,met:0,done:{breakfast:true,lunch:true,dinner:true},water:3000,plan:'Rest'});
ok(key(22,0)==='risk','an unlit day with a streak is on the line even late');
ok(key(23,30)==='sleep','from 23:00 the mark sleeps (the streak line has gone to bed too)');

/* ---- the timeline ---- */
fresh({n:12,met:0,done:{},water:0,plan:'Push'});
at(8,0);
const tl=E.moodTimeline();
ok(tl.length>=4,'a day with nothing logged changes mood several times ('+tl.map(x=>x.mood).join(',')+')');
ok(tl[0].mood===E.mood().key,'the first entry is the mood right now');
ok(tl[0].at<=Date.now()+1000,'the first entry starts now');
ok(tl.every((x,i)=>i===0||x.at>tl[i-1].at),'times only go forward');
ok(tl.every((x,i)=>i===0||x.mood!==tl[i-1].mood),'only real changes are listed');
const first=m=>{const e=tl.find(x=>x.mood===m);return e?Math.round((e.at-tl[0].at)/60000)+480:null};
ok(first('hungry')===600,'hungry begins at 10:00 ('+first('hungry')+')');
ok(first('risk')!==null&&first('risk')<=1080+5,'risk is on the list by 18:00');
ok(tl[tl.length-1].mood==='sleep'||tl[tl.length-1].mood==='risk','the day ends asleep or on the line');
ok(tl.every(x=>E.MOOD_ORDER.indexOf(x.mood)>=0),'every mood is one the art knows');
at(23,50);
ok(E.moodTimeline().every(x=>x.mood==='sleep'),'late at night the timeline is a single sleeping entry');

/* ---- the table the Your icon sheet and reminders read ---- */
ok(E.MOOD_ORDER.every(k=>E.MOOD_INFO[k]&&E.MOOD_INFO[k].name&&E.MOOD_INFO[k].when),'every mood has a name and a plain trigger');
ok(Object.keys(E.MOOD_OF_SLOT).every(s=>E.MOOD_ORDER.indexOf(E.MOOD_OF_SLOT[s])>=0),'every reminder maps to a real mood');
const body=/\b(fat|obese|lazy|ugly|chubby|skinny|overweight)\b/i;
ok(!E.MOOD_ORDER.some(k=>body.test(E.MOOD_INFO[k].name+' '+E.MOOD_INFO[k].when)),'no mood text is about the body');
for(let h=0;h<27;h++)for(let m=0;m<60;m+=15){fresh({n:3,met:1,water:500});CLOCK=new Date(2026,11,14,h%24,m).getTime()+(h>=24?86400000:0);const r=E.mood();if(!r||!r.key||!r.line)ok(false,'a mood and a line at every quarter hour (h='+h+' m='+m+')')}
ok(true,'a mood and a line at every quarter hour');

console.log('\n'+(n-fails)+' passed, '+fails+' failed');
process.exit(fails?1:0);
