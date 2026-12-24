/* engine-loop.js: the daily loop of version 0.18. No DOM. Loads after engine-next.js.
   - Sleep that fills itself in: the phone put down late in the evening and picked up in the morning is a night. Without a sleep log from Samsung the app
     offers it as one question ("Slept 11:50 pm to 7:05 am?"); a yes logs it like the weigh-in sheet would. Nothing is written without that yes.
   - The Sleep page: the last fourteen nights, the debt of the last seven, how steady the hours are, tonight's bedtime and the day's energy curve
     (a two-process model: sleep pressure that builds while awake against the body clock that peaks in the early evening).
   - The evening prophecy: after 8 pm the app writes down tomorrow morning's scale reading (the trend plus where the weight forecast is heading) and the
     recovery a full night would give. After the morning weigh-in it is revealed beside the real number, and the app keeps count of how often it was right.
   - The chest tells a story: every opened chest is the next page of a serial (js/story.js), one page a day.
   - Reminders choose: at most four a day, by how likely each habit is to slip, with the ones the owner set by hand always kept. */
(function(){
'use strict';
const HS=window.HS=window.HS||{};
const E=HS.E,S=()=>E.S(),dkey=E.dkey,addDays=E.addDays;
const clamp=(x,a,b)=>Math.max(a,Math.min(b,x)),mean=a=>a.length?a.reduce((x,y)=>x+y,0)/a.length:null;
const day=k=>S().days[k];
const minOf=t=>{const d=new Date(t);return d.getHours()*60+d.getMinutes()};
const calKey=t=>{const d=new Date(t);return d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0')};
const q15=m=>Math.round(m/15)*15;

/* ======================== last night, from the phone ======================== */
/* called when the app comes back: `away` is when it was last left (S().seen). A night is an evening leave (7 pm to 4:30 am), three to fourteen hours away,
   and a morning return (3 am to 1 pm) on the day it belongs to. Falling asleep takes about a quarter of an hour, so bed is the leave plus fifteen minutes. */
E.SLEEP_LAG=15;
E.noteReturn=function(away,now){
  now=now||Date.now();if(!(away>0)||now<=away)return null;
  const gone=(now-away)/6e4,a=minOf(away),b=minOf(now),k=dkey();
  if(gone<180||gone>840)return null;
  if(!(a>=1140||a<270))return null;
  if(b<180||b>780||calKey(now)!==k)return null;
  if(E.sleepOf(k).h!=null)return null;
  const s=S();if(s.guess&&s.guess.k===k)return s.guess;
  const bed=q15(a+E.SLEEP_LAG)%1440,wake=q15(b),h=Math.round(((wake-bed+1440)%1440)/60*4)/4;
  if(h<3||h>14)return null;
  s.guess={k:k,bed:bed,wake:wake,h:h,no:false};E.persist();return s.guess;
};
/* the guess still worth asking about: today's, not answered, and no sleep known yet */
E.sleepGuess=function(){
  const g=S().guess;if(!g||g.k!==dkey()||g.no||E.sleepOf(g.k).h!=null)return null;
  return g;
};
/* yes logs it (with bed and wake for the Sleep page, unless Samsung already gave them); no puts the question away for the day; a number in hours corrects it */
E.answerGuess=function(a){
  const s=S(),g=s.guess;if(!g||g.k!==dkey())return false;
  if(a==='no'){g.no=true;E.persist();return true}
  const h=typeof a==='number'&&isFinite(a)?clamp(Math.round(a*2)/2,0,14):g.h,d=E.day();
  if(d.bed==null)d.bed=g.bed;if(d.wake==null&&g.wake>=180&&g.wake<=780)d.wake=g.wake;
  s.guess=null;E.logSleep(h);return true;
};

/* ======================== the Sleep page ======================== */
/* the energy across a waking day, 0 to 100, from wake to bed. Process S rises toward 1 while awake (time constant 18 h); process C is the body clock,
   lowest about 4 am and highest about 6 pm, with the small dip after lunch. Energy is C minus S, scaled; a short night starts S higher. */
E.energyCurve=function(wake,bed,lastH){
  wake=wake!=null?wake:E.wakeTime().min;bed=bed!=null?bed:wake+16*60;if(bed<=wake)bed+=1440;
  const debt=clamp((E.SLEEP_NEED-(lastH!=null?lastH:E.SLEEP_NEED))/E.SLEEP_NEED,0,.6),s0=.15+.5*debt,pts=[];
  for(let m=wake;m<=bed;m+=30){
    const t=(m-wake)/60,Sp=1-(1-s0)*Math.exp(-t/18),c=((m%1440)/60),C=.5+.38*Math.cos((c-18)/24*2*Math.PI)-.08*Math.exp(-Math.pow((c-14.5)/1.3,2));
    pts.push({m:m%1440,v:Math.round(clamp((C-.55*Sp+.25)/.95,0,1)*100)});
  }
  let best=pts[0],low=pts[0];pts.forEach(p=>{if(p.v>best.v)best=p});
  pts.filter(p=>p.m>=720&&p.m<=1020).forEach(p=>{if(low===pts[0]||p.v<low.v)low=p});
  return{pts:pts,peak:best,dip:low};
};
const sd=a=>{const m=mean(a);return Math.sqrt(mean(a.map(x=>(x-m)*(x-m))))};
/* bedtimes after midnight count on from 24:00, so 11:30 pm and 0:30 am lie an hour apart */
const bedN=m=>m<720?m+1440:m;
E.sleepPage=function(){
  const k=dkey(),nights=[];
  for(let i=13;i>=0;i--){const q=addDays(k,-i),d=day(q),sl=E.sleepOf(q);nights.push({k:q,h:sl.h,bed:d&&d.bed!=null?d.bed:null,wake:d&&d.wake!=null?d.wake:null})}
  const last7=nights.slice(-7).filter(n=>n.h!=null),known=nights.filter(n=>n.h!=null);
  const avg=last7.length?Math.round(mean(last7.map(n=>n.h))*10)/10:null,debt=Math.round(last7.reduce((a,n)=>a+Math.max(0,E.SLEEP_NEED-n.h),0)*10)/10;
  const beds=known.filter(n=>n.bed!=null).map(n=>bedN(n.bed)),wakes=known.filter(n=>n.wake!=null).map(n=>n.wake);
  const spread=beds.length>=4||wakes.length>=4?Math.round(Math.max(beds.length>=4?sd(beds):0,wakes.length>=4?sd(wakes):0)):null;
  const steady=spread==null?null:spread<=30?'Steady':spread<=60?'Loose':'All over';
  const t=E.tonight(),last=E.sleepOf(k).h,curve=E.energyCurve(t.wake,null,last);
  let line;
  if(!known.length)line='No nights yet. Log one at the weigh-in, or let the phone guess it.';
  else if(debt>=3)line='You are '+hm(debt)+' behind this week. Two early nights close most of it.';
  else if(steady==='All over')line='Same bedtime every night does more than one long sleep.';
  else if(avg!=null&&avg>=E.SLEEP_NEED-.25)line='Your sleep is where it should be. Keep the hours.';
  else line='In bed by '+E.clock(t.bed)+' tonight puts you back on track.';
  return{nights:nights,avg:avg,debt:debt,spread:spread,steady:steady,tonight:t,curve:curve,line:line,need:E.SLEEP_NEED};
};
const hm=h=>{const m=Math.round(h*60);return Math.floor(m/60)+' h'+(m%60?' '+(m%60)+' min':'')};
E.hm=hm;

/* ======================== the evening prophecy and the morning reveal ======================== */
/* tomorrow morning's scale: the trend plus one day of the forecast's slope, with a band of half a kilo either side (a day's water swings that much). */
E.PROPH_BAND=.5;
E.prophesy=function(){
  const s=S(),k=dkey(),m=E.nowMin(),tk=addDays(k,1),p=s.proph;
  if(m<1200)return p.last&&p.last.k===tk?p.last:null;
  if(p.last&&p.last.k===tk)return p.last;
  const a=E.weightAhead&&E.weightAhead();if(!a)return null;
  const w=Math.round(a.at(1)*10)/10,r=E.tomorrow?E.tomorrow().plan.v:null;
  const ks=Object.keys(s.weights).filter(q=>q<=k).sort(),pl=ks.length?s.weights[ks[ks.length-1]]:w;
  p.last={k:tk,w:w,lo:Math.round((w-E.PROPH_BAND)*10)/10,hi:Math.round((w+E.PROPH_BAND)*10)/10,pl:Math.round(pl*10)/10,rec:r!=null?r:null,told:false,judged:false,hit:false};
  E.persist();return p.last;
};
/* after today's weigh-in: what was foretold, what came, and the running count. Judged once. */
E.reveal=function(){
  const s=S(),k=dkey(),p=s.proph,l=p.last;if(!l||l.k!==k)return null;
  const w=s.weights[k];if(w==null)return null;
  if(!l.judged){l.judged=true;l.hit=w>=l.lo-1e-9&&w<=l.hi+1e-9;p.n++;if(l.hit)p.hit++;if(l.pl!=null&&Math.abs(w-l.pl)<=E.PROPH_BAND+1e-9)p.pn++;E.persist()}
  return{w:l.w,real:w,hit:l.hit,off:Math.round((w-l.w)*10)/10,n:p.n,right:p.hit,rec:l.rec,told:l.told};
};
/* the plainest guess is that the scale says what it said last. From 14 judged mornings on, a prophecy that is right less often than that is kept but not shown. */
E.prophecyTrusted=function(){const p=S().proph;return p.n<14||p.hit>=p.pn};
E.revealSeen=function(){const l=S().proph.last;if(l&&l.k===dkey()){l.told=true;E.persist()}};

/* ======================== the chest's story ======================== */
/* one page a day, the next one each time a chest is opened. After the last page the story starts again from the top. */
E.storyPage=function(i){const st=HS.STORY||[];if(!st.length)return null;const n=((i%st.length)+st.length)%st.length;return Object.assign({i:n,of:st.length},st[n])};
E.storyTurn=function(){
  const s=S(),y=s.story,k=dkey();
  if(y.day===k)return E.storyPage(y.p-1);
  const pg=E.storyPage(y.p);if(!pg)return null;
  y.p++;y.day=k;E.persist();return pg;
};
E.on&&E.on('chest',()=>{try{E.storyTurn()}catch(e){}});
E.storyToday=function(){const y=S().story;return y.day===dkey()?E.storyPage(y.p-1):null};
E.storyRead=function(){const y=S().story;if(y.day===dkey()&&y.read!==y.day){y.read=y.day;E.persist()}};

/* ======================== the sentence on Today ======================== */
/* the night is guessed and offered before anything else of the morning; the reveal follows the weigh-in; the evening's bedtime line opens the wind-down */
const base=E.todayLine;
E.todayLine=function(o){
  const a=base(o),m=E.nowMin();
  if(a.id==='body'||a.id==='going'||a.id==='wake')return a;
  const g=E.sleepGuess();
  if(g&&m<780)return{id:'night',t:'Slept '+E.clock(g.bed)+' to '+E.clock(g.wake)+'? '+hm(g.h)+'.',tone:'info',go:'sleepGuess'};
  const r=E.reveal();
  if(r&&!r.told&&E.prophecyTrusted())return{id:'reveal',t:r.hit?'Called it: the prophecy said '+r.w.toFixed(1)+', the scale says '+r.real.toFixed(1)+'.':'The scale beat the prophecy: '+r.w.toFixed(1)+' foretold, '+r.real.toFixed(1)+' came.',tone:r.hit?'good':'info',go:'reveal'};
  const pg=E.storyToday();
  if(pg&&S().story.read!==dkey()&&a.id!=='bed')return{id:'story',t:'Page '+(pg.i+1)+' of the story is in: '+pg.title+'.',tone:'good',go:'story'};
  if(a.id==='bed'){E.prophesy();return Object.assign({},a,{go:'windDown'})}
  return a;
};

/* ======================== how many reminders, and which ======================== */
/* A day gets four at most. The ones set by hand ring whatever happens. The others are chosen by need: how often the habit was missed on the last 28
   days the app was used, times how much it matters (training and the streak most, the second water check least). With under a week of history the
   weights alone decide. */
E.NUDGE_CAP=4;
const WEIGHT={spark:1.3,gym:1.2,rehab:1.1,weigh:1,lunch:.9,dinner:.95,breakfast:.8,water:.7,bed:.75,weak:.85,clear:.45,midwater:.5};
const MISSED={weigh:d=>!d.weighed,breakfast:d=>!(d.done&&d.done.breakfast)&&!(d.skip&&d.skip.breakfast),lunch:d=>!(d.done&&d.done.lunch)&&!(d.skip&&d.skip.lunch),
  dinner:d=>!(d.done&&d.done.dinner)&&!(d.skip&&d.skip.dinner),rehab:d=>!(d.reh&&d.reh.done),water:d=>!d.waterHit,midwater:d=>!d.waterHit,spark:d=>!d.spark,clear:d=>!d.closed&&!d.chest,
  gym:d=>d.workout!=='done'&&d.workout!=='pain'&&d.workout!=='pass'};
E.nudgeNeed=function(slot){
  const w=WEIGHT[slot]!=null?WEIGHT[slot]:.6,f=MISSED[slot];if(!f)return w*.5;
  const k=dkey();let n=0,miss=0;
  for(let i=1;i<=28;i++){const q=addDays(k,-i),d=day(q);if(!d||q<S().start)continue;if(!(d.items&&d.items.length)&&!d.weighed&&!(d.water>0)&&!d.workout)continue;
    if(slot==='gym'&&E.planFor(q)==='Rest')continue;n++;if(f(d))miss++}
  if(n<7)return w*.5;
  return w*(.15+.85*miss/n);
};
/* one day's candidates [{slot, own}] to the ones that ring */
E.nudgeChoose=function(list,cap){
  cap=cap==null?E.NUDGE_CAP:cap;const own=list.filter(x=>x.own),rest=list.filter(x=>!x.own).map(x=>Object.assign({need:E.nudgeNeed(x.slot)},x)).sort((a,b)=>b.need-a.need);
  const keep=own.slice(),room=Math.max(0,cap-own.length);rest.slice(0,room).forEach(x=>keep.push(x));
  const set=new Set(keep.map(x=>x.slot));return list.filter(x=>set.has(x.slot));
};
})();
