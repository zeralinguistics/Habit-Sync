/* engine-next.js: from "this is how it stands" to "this is what to do about it" (since version 0.16). No DOM.
   The owner almost never loses the streak (one day in 76), so nothing here warns about it. What slips is protein (half the days), rehab (a quarter) and the third
   meal of a food log. So: a protein forecast that ends in one food and one amount, a short rehab on the days it usually falls away, one question about a meal that
   was never logged, reminders that keep the time and the words that work, and a quiet check of the app's own forecasts: one that does no better than a plain
   guess is not shown. Loads after engine-coach.js. */
(function(){
'use strict';
const HS=window.HS=window.HS||{};
const E=HS.E,S=()=>E.S(),dkey=E.dkey,addDays=E.addDays,MAIN=['breakfast','lunch','dinner'];
const clamp=(x,a,b)=>Math.max(a,Math.min(b,x)),mean=a=>a.reduce((x,y)=>x+y,0)/a.length;
const day=k=>S().days[k];

/* ======================== protein: what closes the gap ======================== */
const short=n=>String(n).replace(/ \u00B7 .*$/,'').replace(/\s*\([^)]*\)|,.*$/g,'').trim().toLowerCase();
/* "4 eggs", "1\u00BD katori soya chunks", "1 scoop": the amount in its own unit, and the name unless the unit already says it */
function say(f,g){
  const q=E.qty(f,g),n=short(f.name),u=q.replace(/^[^a-z]*/i,'').toLowerCase(),stem=u.replace(/s$/,'');
  if(/scoop/.test(u))return q+' of powder';
  return u&&(n.indexOf(stem)>=0)?(/^egg/.test(stem)&&/white/.test(n)?q+' (white)':q):q+' '+n;
}
/* up to three ways to add so much protein at that meal: food the owner eats anyway or the mess serves then, never more than a plate holds (45 g of protein, twice
   the usual amount), and the powder. When one alone is not enough, E.rescueSay puts two together */
E.rescueOf=function(gap,meal){
  if(!(gap>0))return[];
  meal=meal||(E.nowMin()>=1080?'dinner':'snack');
  const seen={},usual=E.usualAmounts(meal),bk=E.backupFood&&E.backupFood(),pool=new Set(E.poolFor(meal==='snack'?'dinner':meal));
  for(let i=0;i<60;i++){const d=day(addDays(dkey(),-i));if(d)(d.items||[]).forEach(x=>{seen[x.name]=(seen[x.name]||0)+1})}
  const own=Object.keys(seen).filter(n=>seen[n]>=3&&HS.STAPLES.indexOf(n)>=0),out=[];
  Array.from(new Set(Array.from(pool).concat(own,bk?[bk.name]:[]))).forEach(n=>{
    const f=E.food(n);if(!f||f.sugar||f.out)return;const isBk=!!bk&&f.name===bk.name;
    if(!isBk&&/scoop|powder/i.test(f.name))return;   /* one powder is enough: the owner's */
    const gr=/ g$/.test(E.qty(f,f.ug>0?f.ug:100)),u=isBk?(f.ug>0?f.ug:33):gr?50:f.ug>0?f.ug:100,pu=E.nut(f,u).p;
    if(!isBk&&(pu<4||f.p<8))return;
    const most=isBk?1:Math.max(1,Math.min(Math.floor(45/pu),Math.round(2*usual(n)/u))),need=Math.max(1,Math.ceil((gap-4)/pu)),c=Math.min(need,most),g=c*u,t=E.nut(f,g);
    if(!isBk&&t.k/Math.max(1,t.p)>16)return;   /* a food that brings mostly other energy is not a protein answer */
    out.push({name:f.name,g:g,p:Math.round(t.p),k:Math.round(t.k),n:c,many:c>1,closes:t.p>=gap-4,seen:seen[n]||0,bk:isBk,say:say(f,g)});
  });
  out.sort((a,b)=>(b.closes-a.closes)||(b.seen>=3)-(a.seen>=3)||(b.closes?(a.k/a.p)-(b.k/b.p):b.p-a.p)||b.seen-a.seen);
  const nm={},top=out.filter(x=>{const s=short(x.name);if(nm[s])return false;return nm[s]=true}).slice(0,3),b=out.find(x=>x.bk);if(b&&top.indexOf(b)<0)top[Math.min(2,top.length)]=b;
  return top;
};
/* the sentence: what to add, one food or two */
E.rescueSay=function(gap,meal){
  const w=E.rescueOf(gap,meal);if(!w.length)return'';
  const a=w[0],b=a.closes?null:w.find(x=>x.name!==a.name&&(x.bk||a.bk))||w[1],x=a.say+(b?' and '+b.say:'');
  return meal?'Add '+x+' to '+meal+'.':'Have '+x+' now.';
};
/* the state of protein right now: how much is missing and the ways to close it */
E.rescue=function(){
  const e=E.endOfDay(),d=E.day(),open=e.open[0]||null;
  if(d.pAward||e.short<1)return null;
  return{short:e.short,heading:e.protein,target:e.proteinT,meal:open||(E.nowMin()>=1080?'dinner':'snack'),open:!!open,ways:E.rescueOf(e.short,open)};
};

/* ======================== a meal nobody explained ======================== */
/* yesterday has two meals in the log and the third is missing: one question, answered with one tap */
E.askMeal=function(){
  const k=addDays(dkey(),-1),d=day(k);if(!d||k<S().start||!E.halfDay(d))return null;
  const m=E.openMeals(d).find(x=>!(d.fd&&d.fd[x]));return m?{k:k,meal:m}:null;
};
E.answerMeal=function(k,meal,a){
  const d=day(k);if(!d||MAIN.indexOf(meal)<0)return false;
  const fd=Object.assign({},d.fd||{});if(a==='ate'||a==='skip')fd[meal]=a;else delete fd[meal];
  d.fd=Object.keys(fd).length?fd:null;E.save();return true;
};

/* ======================== up before the day ends ======================== */
/* Between 3 and 5 am the app cannot tell a late night from an early morning until the sleep log arrives. After three hours without the app it asks. */
E.away=0;
E.wakeAsk=function(){return E.smallHours()&&E.away>=180?['Sunday','Monday','Tuesday','Wednesday','Thursday','Friday','Saturday'][new Date().getDay()]:null};

/* ======================== rehab: the short one on the days it falls away ======================== */
/* 'full' is the whole cooldown; 'quick' is the physio's daily block alone, which already counts the day. Which one is offered follows the last four weeks */
E.rehabOdds=function(sess){
  let n=0,y=0;for(let i=1;i<=28;i++){const k=addDays(dkey(),-i),d=day(k);if(!d||k<S().start)continue;if((d.workout==='done')!==!!sess)continue;n++;if(d.reh&&d.reh.done)y++}
  return n>=4?y/n:null;
};
E.rehabPlan=function(){
  const d=E.day(),p=E.rehabProgress(),done=d.workout==='done',o=E.rehabOdds(done);
  const quick=p.block>0&&p.blockDone<p.block&&(o!=null?o<.5:!done);
  return{mode:quick?'quick':'full',moves:quick?p.block-p.blockDone:p.total-p.done,odds:o};
};

/* ======================== the sentence on Today ======================== */
const base=E.todayLine;
E.todayLine=function(o){
  E.noteForecasts();
  const a=base(o),m=E.nowMin(),d=E.day();
  if(a.id==='body'||a.id==='going')return a;
  const w=E.wakeAsk();if(w)return{id:'wake',t:'Up early? Start '+w+' now.',tone:'info',go:'startDay'};
  const q=E.askMeal();
  if(q&&m<780)return{id:'ask',t:'Did you have '+q.meal+' yesterday?',tone:'info',go:'askMeal'};
  /* rehab speaks before dinner and again once dinner is in; between the two the protein can still be changed */
  const r=d.reh||{},gone=d.workout==='pain'||E.light(E.checkedIn(r)?r:null)==='red',free=!!d.workout||E.planFor()==='Rest',fed=!!(d.done&&d.done.dinner)||!!(d.skip&&d.skip.dinner);
  if(!r.done&&!gone&&((free&&m>=1020&&m<1110)||(fed&&m>=1020&&m<1290))){
    const p=E.rehabPlan();if(p.moves>0)return p.mode==='quick'?{id:'rehab',t:'Only the daily rehab tonight: '+p.moves+' moves.',tone:'info',go:'rehabGo'}:{id:'rehab',t:'Rehab closes the day: '+p.moves+' moves.',tone:'info',go:'rehabGo'};
  }
  if(a.id==='protein')return Object.assign({},a,{go:'rescue'});
  return a;
};

/* ======================== the app checks itself ======================== */
/* Once a day each forecast a screen shows is written down beside the plainest guess, and judged once its day is over:
   protein (you do what you usually do), the weight in seven days (the scale stays where it is), how much food, water and strain the day ends with
   (the target; what you usually drink; what you usually move), tomorrow's recovery for the hours slept (the same as today) and the strain range from
   your own month (the fixed range). From 14 judged calls on, a forecast that misses more than its plain guess is not shown (Predictions: every forecast). */
const LIST={protein:'p',weight:'w',kcal:'k',water:'a',strain:'s',rec:'r',band:'b'};
E.FORECASTS=Object.keys(LIST);
const fcOf=id=>{const f=S().fc,l=LIST[id];if(!Array.isArray(f[l]))f[l]=[];return f[l]};
const fcPut=(id,row)=>{S().fc[LIST[id]]=fcOf(id).concat([row]).slice(-90)};
const fcHas=(id,k)=>fcOf(id).some(x=>x[0]===k);
const med=a=>{if(!a.length)return null;const s=a.slice().sort((x,y)=>x-y),i=(s.length-1)/2;return(s[Math.floor(i)]+s[Math.ceil(i)])/2};
const r2=x=>Math.round(x*100)/100;
E.noteForecasts=function(){
  const s=S(),k=dkey(),m=E.nowMin(),d=E.day();let ch=false;
  if(m>=840&&m<1080){
    const e=E.endOfDay(),past=[];for(let i=1;i<=28;i++){const q=addDays(k,-i);if(q<s.start)break;past.push(q)}
    if(!fcHas('protein',k)&&e.sureP&&!d.pAward){let n=0,y=0;past.forEach(q=>{const x=day(q);if(x&&E.isLogged(x)){n++;if(E.totals(x).p>=e.proteinT)y++}});
      if(n>=8){fcPut('protein',[k,e.short<10?1:0,y/n>=.5?1:0]);ch=true}}
    if(!fcHas('kcal',k)&&e.ready){fcPut('kcal',[k,e.kcal,E.T().kcal]);ch=true}
    if(!fcHas('water',k)){const u=med(past.slice(0,21).map(day).filter(x=>x&&x.water>0).map(x=>x.water));if(u!=null){fcPut('water',[k,e.water,Math.max(d.water||0,u)]);ch=true}}
    if(!fcHas('strain',k)){const u=med(past.map(q=>E.METRICS.strain.f(q)).filter(x=>x!=null)),now=E.METRICS.strain.f(k)||0;if(u!=null){fcPut('strain',[k,r2(e.strain),r2(Math.max(now,u))]);ch=true}}
    if(!fcHas('band',k)&&E.strainBase()!=null){const z=E.recoveryOf(k).zone,rest=E.planFor()==='Rest'&&!d.sess;if(z){const o=E.strainBandOwn(z,rest),f=E.strainBandFixed(z,rest);fcPut('band',[k,o[0],o[1],f[0],f[1]]);ch=true}}
  }
  /* tomorrow's recovery for six to nine hours, against "tomorrow is like today"; judged by the hours really slept */
  const tk=addDays(k,1),rv=E.recoveryOf(k).v;
  if(m>=1200&&rv!=null&&!fcHas('rec',tk)){fcPut('rec',[tk].concat([6,7,8,9].map(h=>E.tomorrowIf(h).v),[rv]));ch=true}
  if(!fcHas('weight',k)){const a=E.weightAhead();if(a){fcPut('weight',[k,r2(a.at(7)),r2(a.level)]);ch=true}}
  if(ch)E.persist();
};
/* the miss of the forecast and of the plain guess for one written-down call, or null while it cannot be judged */
const JUDGE={
  protein:x=>{const d=day(x[0]);if(x[0]>=dkey()||!d||!E.isLogged(d))return null;const y=E.totals(d).p>=E.T().protein-1?1:0;return[x[1]!==y?1:0,x[2]!==y?1:0]},
  weight:x=>{const k=addDays(x[0],7);if(k>dkey()||S().weights[k]==null||E.isCopied(k))return null;const y=E.trendFit(k);return[Math.abs(x[1]-y),Math.abs(x[2]-y)]},
  kcal:x=>{const d=day(x[0]);if(x[0]>=dkey()||!d||!E.isLogged(d))return null;const y=E.totals(d).k;return[Math.abs(x[1]-y),Math.abs(x[2]-y)]},
  water:x=>{const d=day(x[0]);if(x[0]>=dkey()||!d||!(d.water>0))return null;return[Math.abs(x[1]-d.water),Math.abs(x[2]-d.water)]},
  strain:x=>{if(x[0]>=dkey())return null;const y=E.METRICS.strain.f(x[0]);if(y==null)return null;return[Math.abs(x[1]-y),Math.abs(x[2]-y)]},
  rec:x=>{if(x[0]>dkey())return null;const y=E.recoveryOf(x[0]).v,h=E.sleepOf(x[0]).h;if(y==null||h==null)return null;
    const t=Math.max(6,Math.min(9,h))-6,i=Math.min(2,Math.floor(t)),own=x[1+i]+(x[2+i]-x[1+i])*(t-i);return[Math.abs(own-y),Math.abs(x[5]-y)]},
  band:x=>{if(x[0]>=dkey())return null;const y=E.METRICS.strain.f(x[0]);if(y==null)return null;const out=(lo,hi)=>y<lo?lo-y:y>hi?y-hi:0;return[out(x[1],x[2]),out(x[3],x[4])]}
};
/* how a forecast has done: {n, own: its misses, plain: the misses of the plain guess}, on the last six weeks that can be judged */
E.selfCheck=function(id){
  const from=addDays(dkey(),-45),o={n:0,own:0,plain:0},J=JUDGE[id];if(!J)return o;
  fcOf(id).forEach(x=>{if(x[0]<from)return;const r=J(x);if(!r)return;o.n++;o.own+=r[0];o.plain+=r[1]});
  return o;
};
let tS=null,tK='',tV={};
E.trusts=function(id){
  const f=S().fc,k=dkey()+'|'+E.rev+'|'+E.FORECASTS.map(i=>(f[LIST[i]]||[]).length).join(',');if(tS!==S()||tK!==k){tS=S();tK=k;tV={}}
  if(!(id in tV)){const c=E.selfCheck(id);tV[id]=c.n<14||c.own<=c.plain}
  return tV[id];
};

/* ======================== reminders that learn ========================
   A reminder worked when the habit was done within two hours after it rang. Three times (as planned, 25 minutes earlier or later) and three wordings each earn a
   share; the better ones come more often, the others now and then, and a wording just used waits. Six in a row without an answer and it speaks every third day,
   until one is answered. A time set by hand is never moved and never silenced. */
E.NUDGE_SHIFT=[0,-25,25];
const HOW={weigh:'weigh',breakfast:'breakfast',lunch:'lunch',dinner:'dinner',rehab:'rehab',gym:'start'};
const hash=s=>{let h=2166136261;for(let i=0;i<s.length;i++){h^=s.charCodeAt(i);h=Math.imul(h,16777619)}h^=h>>>15;h=Math.imul(h,2246822507);h^=h>>>13;return(h>>>0)/4294967296};
const doneAt=(d,s)=>{const a=d&&d.at;if(!a)return null;const v=s==='gym'?(a.start!=null?a.start:a.gym):a[HOW[s]];return v!=null&&isFinite(v)?v:null};
E.nudgeLearns=slot=>!!HOW[slot];
/* what rang is judged once its two hours are over */
E.nudgeSettle=function(){
  const n=S().nud,today=dkey(),now=E.nowMin();let ch=false;
  Object.keys(n.plan).sort().forEach(k=>{
    if(k>today)return;const p=n.plan[k],d=day(k);
    Object.keys(p).forEach(s=>{
      const x=p[s];if(k===today&&now<x[0]+120)return;
      const t=doneAt(d,s);delete p[s];ch=true;
      if(t!=null&&t<=x[0])return;   /* done before it was due: it never rang */
      if(!d||!d.at)return;          /* a day the app was not opened says nothing about one reminder */
      n.log.push([k,s,x[1],x[2],t!=null&&t<=x[0]+120?1:0]);
    });
    if(!Object.keys(p).length)delete n.plan[k];
  });
  if(ch){n.log=n.log.slice(-300);E.persist()}
};
const share=(log,i,v)=>{let a=1,b=2;log.forEach((x,j)=>{if(x[i]!==v)return;const w=Math.pow(.96,log.length-1-j);b+=w;a+=w*x[4]});return a/b};
const draw=(sc,u)=>{const e=sc.map(x=>Math.exp(x/.12)),t=e.reduce((a,b)=>a+b,0);let c=0;for(let i=0;i<e.length;i++){c+=e[i]/t;if(u<c)return i}return e.length-1};
/* for one day and one reminder: {shift in minutes, which wording, quiet} */
E.nudgePick=function(slot,k,fixed,words){
  const n=S().nud,log=n.log.filter(x=>x[1]===slot),W=words||3,last={};
  log.slice(-3).forEach((x,i,a)=>{last[x[3]]=a.length-i});
  /* 0.18: only days that have begun count, so planning again gives the same words and nothing is sent twice for nothing (Bolt) */
  const td=dkey();Object.keys(n.plan).forEach(q=>{if(q>td)return;const x=n.plan[q][slot],g=E.daysBetween(q,k);if(x&&g>0&&g<3)last[x[2]]=Math.min(last[x[2]]||9,g)});
  const arm=fixed||log.length<4?0:draw(E.NUDGE_SHIFT.map((_,i)=>share(log,2,i)),hash('t'+k+slot));
  const v=draw(Array.from({length:W},(_,i)=>share(log,3,i)-(last[i]===1?.5:last[i]===2?.2:0)),hash('w'+k+slot));
  const six=log.slice(-6),deaf=!fixed&&six.length===6&&six.every(x=>!x[4]);
  return{arm:arm,shift:E.NUDGE_SHIFT[arm],word:v,quiet:deaf&&((E.dayNum(k)%3)+3)%3!==0};
};
/* kept so it can be judged later; a reminder that is no longer needed is forgotten, one that has already rung stays */
E.nudgeKeep=function(list){
  const n=S().nud,today=dkey(),now=E.nowMin(),p={};
  Object.keys(n.plan).forEach(k=>Object.keys(n.plan[k]).forEach(s=>{if(k<today||(k===today&&n.plan[k][s][0]<=now))(p[k]=p[k]||{})[s]=n.plan[k][s]}));
  list.forEach(x=>{(p[x.k]=p[x.k]||{})[x.s]=[x.min,x.arm,x.word]});
  n.plan=p;E.persist();
};
/* ======================== when the phone is usually picked up (Reminders) ========================
   Each day keeps the half hours (0 to 47, by the clock) in which the app was opened, for the last 28 days (S.opens). A half hour counts once a day, however often
   the app is opened in it, so one busy evening cannot outweigh a habit. A half hour is "usual" when the app was opened in it on at least 40% of the days that have
   any open, and on five days at least; nothing is said before ten such days. Today is left out, so a day's reminder times do not move while it is lived. */
E.OPEN_DAYS=28;E.OPEN_MIN_DAYS=10;
E.noteOpen=function(t){
  const s=S();if(!s)return false;
  const k=E.dayOf?E.dayOf(t):dkey();if(!/^\d{4}-\d\d-\d\d$/.test(k))return false;
  const x=new Date(t),h=Math.floor((x.getHours()*60+x.getMinutes())/30);
  const o=s.opens&&typeof s.opens==='object'&&!Array.isArray(s.opens)?s.opens:(s.opens={}),a=Array.isArray(o[k])?o[k]:(o[k]=[]);
  if(a.indexOf(h)>=0)return false;
  a.push(h);a.sort((p,q)=>p-q);
  const old=addDays(dkey(),-E.OPEN_DAYS);Object.keys(o).forEach(q=>{if(q<old)delete o[q]});
  E.persist();return true;
};
/* {days, count[48]} over the finished days of the last four weeks */
E.openHist=function(){
  const o=S().opens||{},td=dkey(),old=addDays(td,-E.OPEN_DAYS),c=new Array(48).fill(0);let n=0;
  Object.keys(o).forEach(k=>{if(k>=td||k<old||!Array.isArray(o[k])||!o[k].length)return;n++;o[k].forEach(h=>{if(h>=0&&h<48)c[h]++})});
  return{days:n,count:c};
};
/* the start (minute of the day) of the usual half hour nearest to `base` inside [lo, hi], or null. When `base` already lies in a usual half hour it stays. */
E.openNear=function(base,lo,hi){
  const H=E.openHist();if(H.days<E.OPEN_MIN_DAYS||!(lo<=hi))return null;
  const need=Math.max(5,Math.ceil(H.days*.4)),ok=h=>H.count[h]>=need;
  const bh=Math.floor(base/30);if(bh>=0&&bh<48&&ok(bh))return base;
  let best=null;
  for(let h=0;h<48;h++){if(!ok(h))continue;const m=h*30;if(m<lo||m>hi)continue;const dist=Math.abs(m-base);if(!best||dist<best.d||(dist===best.d&&H.count[h]>best.c))best={m:m,d:dist,c:H.count[h]}}
  return best?best.m:null;
};
})();
