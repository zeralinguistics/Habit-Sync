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
   and a morning return (3 am to 1 pm) on the day it belongs to. Falling asleep takes about a quarter of an hour, so bed is the leave plus fifteen minutes (until the owner's own lag is known, E.sleepLag).
   Council round (Luna, Vale): leaving the app is not putting the phone down, so the leave must be 9 pm or later, a night is 11 h at most, and a guess more than
   two hours above the owner's usual night is not offered (the sleep sheet is the place for that). */
E.SLEEP_LAG=15;
/* Sleep item: the screen log. While live steps are on, StepsService keeps when the screen went off and on over the last three days ([[ms, 1 on or 0 off], ...]);
   health.js hands it over (E.screenLog). The night is then the longest dark stretch between leaving the app and coming back, with short looks at the phone
   (twenty minutes or less, a notification, the time at 3 am) kept inside it: it starts at the screen-off that began it, when that is later than the leave, and
   ends at the screen-on that ended it, when that is earlier than the return. Without a log (live steps off, the web) nothing changes. */
let screen=[],tried=null;
const GLANCE=20*6e4,DARK=180*6e4;
function screenNight(away,now){
  const ev=screen.filter(x=>x[0]>away&&x[0]<=now);if(!ev.length)return null;
  const dark=[];let off=null;
  ev.forEach(x=>{if(x[1]===0){if(off==null)off=x[0]}else if(off!=null){dark.push({a:off,b:x[0],open:false});off=null}});
  if(off!=null)dark.push({a:off,b:now,open:true});
  const blocks=[];dark.forEach(d=>{const l=blocks[blocks.length-1];if(l&&d.a-l.b<=GLANCE){l.b=d.b;l.open=d.open}else blocks.push(Object.assign({},d))});
  let best=null;blocks.forEach(x=>{if(!best||x.b-x.a>best.b-best.a)best=x});
  return best&&best.b-best.a>=DARK?{down:best.a,up:best.open?null:best.b}:null;
}
E.screenLog=function(a){
  if(a===null){screen=[];tried=null;return false}   /* forget the log and the last return (a fresh start) */
  const v=(Array.isArray(a)?a:[]).filter(x=>Array.isArray(x)&&x.length>=2&&typeof x[0]==='number'&&isFinite(x[0])&&x[0]>0&&(x[1]===0||x[1]===1)).map(x=>[x[0],x[1]]).sort((p,q)=>p[0]-q[0]);
  if(v.length===screen.length&&v.every((x,i)=>x[0]===screen[i][0]&&x[1]===screen[i][1]))return false;
  screen=v;if(!tried)return false;
  const was=JSON.stringify(S().guess);E.noteReturn(tried[0],tried[1]);return JSON.stringify(S().guess)!==was;
};
/* how long falling asleep takes: the middle of the owner's own samples (five at least, 0 to 60 minutes), a quarter of an hour until then */
E.sleepLag=function(){const a=S().latency.s.map(x=>x[1]).slice(-14).sort((x,y)=>x-y);if(a.length<5)return E.SLEEP_LAG;const n=a.length,m=n%2?a[(n-1)/2]:(a[n/2-1]+a[n/2])/2;return clamp(Math.round(m/5)*5,0,60)};
/* a night's phone-down and wake minutes, kept a week, so the real start of sleep can be compared with them once it is known */
function mark(k,m,w){
  const L=S().latency,o=L.dn[k],x={m:m,w:w,gh:o?o.gh:null,gb:o?o.gb:null};
  if(o&&o.m===m&&o.w===w)return;
  L.dn[k]=x;const ks=Object.keys(L.dn).sort();ks.slice(0,Math.max(0,ks.length-7)).forEach(q=>{delete L.dn[q]});E.persist();
}
/* a sample is the gap between the phone going down and sleep beginning: Samsung's own start of the night, or a guess the owner corrected (the hours they set,
   counted back from the wake). A guess taken as it was teaches nothing (it would only repeat the lag it was made with). Gaps outside 0 to 120 minutes are
   left out (a night with the watch off, a late film). The newest answer for a night replaces an older one. */
const nm=m=>m<720?m+1440:m;   /* minutes counted on from noon */
E.sleepLearn=function(){
  const s=S(),L=s.latency;let ch=false;
  Object.keys(L.dn).forEach(k=>{
    const x=L.dn[k],d=s.days[k];if(!d)return;let st=null;
    if(d.hSleep!=null&&typeof d.bed==='number'&&d.bed!==x.gb)st=d.bed;
    else if(d.hSleep==null&&typeof d.sleep==='number'&&x.gh!=null&&Math.abs(d.sleep-x.gh)>=.25)st=((Math.round(x.w-d.sleep*60))%1440+1440)%1440;
    if(st==null)return;
    const gap=Math.round(nm(st)-nm(x.m));if(!(gap>=0&&gap<=120))return;
    const i=L.s.findIndex(y=>y[0]===k);if(i>=0&&L.s[i][1]===gap)return;
    if(i>=0)L.s.splice(i,1);L.s.push([k,gap]);L.s.sort((p,q)=>p[0]<q[0]?-1:p[0]>q[0]?1:0);if(L.s.length>14)L.s.splice(0,L.s.length-14);ch=true;
  });
  if(ch)E.persist();return ch;
};
E.on&&E.on('sleep',()=>{try{E.sleepLearn()}catch(e){}});
E.noteReturn=function(away,now){
  now=now||Date.now();if(!(away>0)||now<=away)return null;
  const gone=(now-away)/6e4,k=dkey();
  if(gone<180||gone>840)return null;
  tried=[away,now];   /* kept so a screen log that arrives a moment later can sharpen the same night */
  const sn=screenNight(away,now),down=sn?sn.down:away,up=sn&&sn.up!=null&&minOf(sn.up)>=180?sn.up:now;
  const a=minOf(down),b=minOf(up);
  if(!(a>=1260||a<270))return null;
  if(minOf(now)<180||minOf(now)>780||calKey(now)!==k)return null;
  mark(k,a,q15(b)%1440);   /* the wake as the question shows it, so hours the owner sets are counted back from the same minute */
  if(E.sleepOf(k).h!=null){E.sleepLearn();return null}
  const s=S(),g0=s.guess&&s.guess.k===k?s.guess:null;
  if(g0&&(g0.no||!sn))return g0;
  const bed=q15(a+E.sleepLag())%1440,wake=q15(b),h=Math.round(((wake-bed+1440)%1440)/60*4)/4;
  const us=E.usualSleep(),bad=h<3||h>11||(us!=null&&h>us+2);
  if(g0){
    if(bad){s.guess=null;E.persist();return null}
    if(g0.bed!==bed||g0.wake!==wake||g0.h!==h){g0.bed=bed;g0.wake=wake;g0.h=h;E.persist()}
    s.latency.dn[k].gh=h;return g0;
  }
  if(bad)return null;
  s.guess={k:k,bed:bed,wake:wake,h:h,no:false};s.latency.dn[k].gh=h;E.persist();return s.guess;
};
/* the owner's usual night: the median of the last fourteen known nights (five at least) */
E.usualSleep=function(){const k=dkey(),a=[];for(let i=1;i<=14;i++){const h=E.sleepOf(addDays(k,-i)).h;if(h!=null)a.push(h)}if(a.length<5)return null;a.sort((x,y)=>x-y);return a[Math.floor(a.length/2)]};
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
  if(d.bed==null){d.bed=g.bed;const x=s.latency.dn[g.k];if(x)x.gb=g.bed}if(d.wake==null&&g.wake>=180&&g.wake<=780)d.wake=g.wake;
  s.guess=null;E.logSleep(h);return true;
};
/* Clean-up (one tap): the line on Today is the yes. takeGuess logs the guess and returns what it changed; giveBackGuess undoes exactly that
   (the night, bed and wake, the XP and the stat point), and puts the question away for the day, because "Change" opens the sleep sheet instead. */
E.takeGuess=function(){
  const s=S(),g=E.sleepGuess();if(!g)return null;
  const d=E.day(),u={k:g.k,g:Object.assign({},g),sleep:d.sleep,bed:d.bed,wake:d.wake,award:!!d.sleepAward,aura:s.aura,sns:(s.stats||{}).SNS};
  if(!E.answerGuess('yes'))return null;
  u.paid=s.aura-u.aura;return u;
};
E.giveBackGuess=function(u){
  if(!u||u.k!==dkey())return false;
  const s=S(),d=E.day();
  if(!u.award&&d.sleepAward){if(u.paid)E.addAura(-u.paid);if(u.sns!=null&&s.stats)s.stats.SNS=u.sns;d.sleepAward=false}
  d.sleep=u.sleep==null?null:u.sleep;['bed','wake'].forEach(f=>{if(u[f]==null)delete d[f];else d[f]=u[f]});
  s.guess=Object.assign({},u.g,{no:true});E.save();return true;
};

/* ======================== the Sleep page ======================== */
/* the energy across a waking day, 0 to 100, from wake to bed. Process S rises toward 1 while awake (time constant 18 h); process C is the body clock,
   lowest about 4 am and highest about 6 pm, with the small dip after lunch. Energy is C minus S, scaled; a short night starts S higher. */
E.energyCurve=function(wake,bed,lastH,shift){
  wake=wake!=null?wake:E.wakeTime().min;bed=bed!=null?bed:wake+16*60;if(bed<=wake)bed+=1440;
  const debt=clamp((E.SLEEP_NEED-(lastH!=null?lastH:E.SLEEP_NEED))/E.SLEEP_NEED,0,.6),s0=.15+.5*debt,pts=[],sh=clamp(shift||0,-180,240)/60;   /* a late sleeper's body clock runs later (Luna) */
  for(let m=wake;m<=bed;m+=30){
    const t=(m-wake)/60,Sp=1-(1-s0)*Math.exp(-t/18),c=((m%1440)/60)-sh,C=.5+.38*Math.cos((c-18)/24*2*Math.PI)-.08*Math.exp(-Math.pow((c-14.5)/1.3,2));
    pts.push({m:m%1440,v:Math.round(clamp((C-.55*Sp+.25)/.95,0,1)*100)});
  }
  let best=pts[0],low=null;pts.forEach(p=>{if(p.v>best.v)best=p});
  /* a dip is named only where the curve really turns down and up again (Vale: the edge of a window is not a low) */
  for(let i=2;i<pts.length-2;i++){const p=pts[i];if(p.v<pts[i-2].v-1&&p.v<pts[i+2].v-1&&p.v<=pts[i-1].v&&p.v<=pts[i+1].v&&(!low||p.v<low.v))low=p}
  return{pts:pts,peak:best,dip:low};
};
const sd=a=>{const m=mean(a);return Math.sqrt(mean(a.map(x=>(x-m)*(x-m))))};
/* bedtimes after midnight count on from 24:00, so 11:30 pm and 0:30 am lie an hour apart */
const bedN=m=>m<720?m+1440:m;
E.sleepPage=function(){
  const k=dkey(),nights=[];
  for(let i=13;i>=0;i--){const q=addDays(k,-i),d=day(q),sl=E.sleepOf(q);nights.push({k:q,h:sl.h,bed:d&&d.bed!=null?d.bed:null,wake:d&&d.wake!=null?d.wake:null})}
  const last7=nights.slice(-7).filter(n=>n.h!=null),known=nights.filter(n=>n.h!=null);
  /* one number, one value: the week is Stats' own (the last seven finished days, E.trendOf), and so is the debt (Ida) */
  const tr=E.trendOf?E.trendOf('sleep',28):null,wk=tr?tr.pts.slice(-7).filter(p=>p.v!=null):last7.map(n=>({v:n.h}));
  const avg=tr&&tr.avg!=null?Math.round(tr.avg*10)/10:wk.length?Math.round(mean(wk.map(p=>p.v))*10)/10:null,debt=Math.round(wk.reduce((a,p)=>a+Math.max(0,E.SLEEP_NEED-p.v),0)*10)/10;
  const beds=known.filter(n=>n.bed!=null).map(n=>bedN(n.bed)),wakes=known.filter(n=>n.wake!=null).map(n=>n.wake);
  const spread=beds.length>=4||wakes.length>=4?Math.round(Math.max(beds.length>=4?sd(beds):0,wakes.length>=4?sd(wakes):0)):null;
  const steady=spread==null?null:spread<=30?'Steady':spread<=60?'Loose':'Varied';
  const mids=known.filter(n=>n.bed!=null&&n.wake!=null).map(n=>{const b=bedN(n.bed),w=n.wake+1440;return(b+w)/2-1440}),mid=mids.length>=4?mids.sort((a,b)=>a-b)[Math.floor(mids.length/2)]:null;
  const t=E.tonight(),last=E.sleepOf(k).h,curve=E.energyCurve(t.wake,null,last,mid!=null?mid-240:0);
  let line;
  if(!known.length)line='No nights yet. Log one at the weigh-in, or let the phone guess it.';
  else if(debt>=3)line='You are '+hm(debt)+' behind this week. Thirty minutes earlier every night closes it.';
  else if(steady==='Varied')line='Same bedtime every night does more than one long sleep.';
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
  const w=Math.round(a.at(1)*10)/10,r=E.tomorrow?E.tomorrow().plan.v:null,bd=E.prophBand();
  const rw=E.realWeights(),ks=Object.keys(rw).filter(q=>q<=k).sort(),pl=ks.length?rw[ks[ks.length-1]]:w;   /* the last measured weigh-in, not a copy */
  p.last={k:tk,w:w,lo:Math.round((w-bd)*10)/10,hi:Math.round((w+bd)*10)/10,pl:Math.round(pl*10)/10,rec:r!=null?r:null,told:false,judged:false,hit:false};
  E.persist();return p.last;
};
/* after today's weigh-in: what was foretold, what came, and the running count. Judged once. */
E.reveal=function(){
  const s=S(),k=dkey(),p=s.proph,l=p.last;if(!l||l.k!==k)return null;
  const w=s.weights[k];if(w==null||E.isCopied(k))return null;   /* a copied weigh-in measured nothing: the prophecy waits for a real one */
  if(!l.judged){l.judged=true;l.hit=w>=l.lo-1e-9&&w<=l.hi+1e-9;p.n++;if(l.hit)p.hit++;const ow=Math.abs(w-l.w),pw=l.pl!=null?Math.abs(w-l.pl):ow;if(pw<=(l.hi-l.lo)/2+1e-9)p.pn++;p.e=Math.round((p.e+ow)*100)/100;p.pe=Math.round((p.pe+pw)*100)/100;p.errs=p.errs.concat([Math.round(ow*100)/100]).slice(-30);E.persist()}
  return{w:l.w,real:w,hit:l.hit,off:Math.round((w-l.w)*10)/10,n:p.n,right:p.hit,rec:l.rec,told:l.told};
};
/* the plainest guess is that the scale says what it said last. From 14 judged mornings on, a prophecy whose total error is larger than that guess's is kept
   but not shown (judged on paired error, as the weight self-check is: a wide band alone would make any guess look right; Vale) */
E.prophecyTrusted=function(){const p=S().proph;return p.errs.length<14||p.e<=p.pe};   /* counted from when errors were first kept, not from older saves' tallies */
/* the band is the owner's own: the 60th percentile of the last one-day misses (seven at least), a fifth to half a kilo; half a kilo until then */
E.prophBand=function(){const a=S().proph.errs.slice().sort((x,y)=>x-y);if(a.length<7)return E.PROPH_BAND;return clamp(Math.round(a[Math.floor(a.length*.6)]*20)/20,.2,.5)};
E.revealSeen=function(){const l=S().proph.last;if(l&&l.k===dkey()){l.told=true;E.persist()}};

/* ======================== the chest's story ======================== */
/* one page a day, the next one each time a chest is opened. */
/* after the last page the book is finished: no page is told twice (Sable) */
/* daily loop: every page carries its chapter (number and title, HS.STORY_CHAPTERS) and whether it opens the chapter */
E.storyChapter=function(n){const c=HS.STORY_CHAPTERS||[];return n>=1&&n<=c.length?{n:n,title:c[n-1]}:null};
E.storyPage=function(i){const st=HS.STORY||[];if(!st.length||i<0||i>=st.length)return null;const pg=st[i],ch=E.storyChapter(pg.ch)||{n:pg.ch,title:pg.title};
  return Object.assign({i:i,of:st.length},pg,{chapter:ch,first:!i||st[i-1].ch!==pg.ch})};
E.storyTurn=function(){
  const s=S(),y=s.story,k=dkey();
  if(y.day===k)return E.storyPage(y.p-1);
  const pg=E.storyPage(y.p);if(!pg)return null;
  y.p++;y.day=k;E.persist();return pg;
};
E.on&&E.on('chest',()=>{try{E.storyTurn()}catch(e){}});
E.storyToday=function(){const y=S().story;return y.day===dkey()?E.storyPage(y.p-1):null};
E.storyRead=function(){const y=S().story;if(y.day===dkey()&&y.read!==y.day){y.read=y.day;E.persist()}};
/* daily loop: once today's page is read, one line for the next one; it names the next chapter when the chapter changes. Nothing after the last page. */
E.storyTease=function(){
  const pg=E.storyToday();if(!pg||S().story.read!==dkey())return null;
  const nx=E.storyPage(pg.i+1);if(!nx)return null;
  return 'Page '+(nx.i+1)+' is in tomorrow\u2019s chest.'+(nx.first?' Chapter '+nx.chapter.n+' begins: '+nx.chapter.title+'.':'');
};

/* ======================== the chest grows (daily loop) ======================== */
/* a chest opened as rare (three or four pillars) is offered once more that day when the day reaches five: it grows to epic and pays the gap between the
   two tiers at one roll (epic 60 + 61r against rare 30 + 41r, so 30 to 50 XP). Once a day, only today, never for an epic chest; the chest keeps its tier. */
E.chestTopUp=function(){
  const d=E.day(),c=d.chest;if(!c||typeof c!=='object'||c.tier!=='rare'||c.up)return null;
  const sc=E.chestScore()+(d.bonusAll?1:0);if(sc<5)return null;
  return{from:'rare',to:'epic',score:sc};
};
E.claimTopUp=function(){
  const t=E.chestTopUp();if(!t)return null;
  const c=E.day().chest,pay=30+Math.floor(E.rng()*21);
  c.was=c.tier;c.tier='epic';c.up=pay;c.aura=(+c.aura||0)+pay;
  E.addAura(pay);E.persist();E.emit('chestUp',{pay:pay,tier:'epic'});
  return{pay:pay,chest:c};
};

/* ======================== long-streak titles (daily loop) ======================== */
/* names earned along the daily streak, kept for good in S.stitles ([{n, k, told}]): a streak that ends takes none of them back. */
E.STREAK_TITLES=[[7,'Lamplighter'],[14,'Keeper of the Lamp'],[30,'Tower Warden'],[60,'Raven\u2019s Friend'],[100,'Hundred Lamp Hunter'],[200,'Ember Gate Walker'],[365,'Bell of the Summit']];
E.streakTitleOf=function(n){const t=E.STREAK_TITLES.find(x=>x[0]===n);return t?t[1]:null};
E.checkTitles=function(){
  const s=S();if(!Array.isArray(s.stitles))s.stitles=[];
  const n=E.sparkInfo?E.sparkInfo().n:0,have=new Set(s.stitles.map(x=>x.n)),got=[];
  E.STREAK_TITLES.forEach(([m,t])=>{if(n>=m&&!have.has(m)){const x={n:m,k:dkey(),told:false};s.stitles.push(x);got.push({n:m,t:t})}});
  if(got.length){s.stitles.sort((a,b)=>a.n-b.n);E.persist();E.emit('stitle',got)}
  return got;
};
/* the titles earned so far, oldest first, and the newest one not yet celebrated */
E.titles=function(){return(S().stitles||[]).map(x=>({n:x.n,t:E.streakTitleOf(x.n),k:x.k})).filter(x=>x.t)};
E.titleNew=function(){const a=(S().stitles||[]).filter(x=>!x.told);return a.length?{n:a[a.length-1].n,t:E.streakTitleOf(a[a.length-1].n),all:a.map(x=>x.n)}:null};
E.titleTold=function(){let ch=false;(S().stitles||[]).forEach(x=>{if(!x.told){x.told=true;ch=true}});if(ch)E.persist()};
E.on&&['spark','streak'].forEach(ev=>E.on(ev,()=>{try{E.checkTitles()}catch(e){}}));

/* ======================== the sentence on Today ======================== */
/* the night is guessed and offered before anything else of the morning; the reveal follows the weigh-in; the evening's bedtime line opens the wind-down */
const base=E.todayLine;
E.todayLine=function(o){
  const a=base(o),m=E.nowMin();
  if(a.id==='body'||a.id==='going'||a.id==='wake')return a;
  const g=E.sleepGuess();
  if(g&&m<780)return{id:'night',t:'Slept '+E.clock(g.bed)+' to '+E.clock(g.wake)+'? '+hm(g.h)+'.',tone:'info',go:'sleepGuess'};
  const r=E.reveal();
  /* only a hit opens the morning; a miss is counted quietly, so the scale never starts the day as an opponent (Sable, Adeyemi) */
  if(r&&!r.told&&r.hit&&E.prophecyTrusted())return{id:'reveal',t:'Called it: the prophecy said '+r.w.toFixed(1)+', the scale says '+r.real.toFixed(1)+'.',tone:'good',go:'reveal'};
  if(E.chestTopUp())return{id:'topup',t:'Five pillars lit. Your chest grows to epic.',tone:'good',go:'chestUp'};   /* daily loop */
  const pg=E.storyToday();
  if(pg&&S().story.read!==dkey()&&a.id!=='bed')return{id:'story',t:pg.first?'Chapter '+pg.chapter.n+' begins: '+pg.chapter.title+'.':'Page '+(pg.i+1)+' of the story is in: '+pg.chapter.title+'.',tone:'good',go:'story'};
  if(a.id==='bed'){E.prophesy();return Object.assign({},a,{go:'windDown'})}
  return a;
};

/* ======================== how many reminders, and which ======================== */
/* A day gets four at most. The ones set by hand ring whatever happens. The others are chosen by need: how often the habit was missed on the last 28
   days the app was used, times how much it matters (training and the streak most, the second water check least). With under a week of history the
   weights alone decide. */
E.NUDGE_CAP=4;
const WEIGHT={spark:.9,gym:1.2,rehab:1.1,weigh:1,lunch:.9,dinner:.95,breakfast:.8,water:.7,bed:.75,weak:.85,clear:.45,midwater:.5};
const MISSED={weigh:d=>!d.weighed,breakfast:d=>!(d.done&&d.done.breakfast)&&!(d.skip&&d.skip.breakfast),lunch:d=>!(d.done&&d.done.lunch)&&!(d.skip&&d.skip.lunch),
  dinner:d=>!(d.done&&d.done.dinner)&&!(d.skip&&d.skip.dinner),rehab:d=>!(d.reh&&d.reh.done)&&d.workout!=='pain',water:d=>!d.waterHit,midwater:d=>!d.waterHit,spark:d=>!d.spark,clear:d=>!d.closed&&!d.chest,
  gym:d=>d.workout!=='done'&&d.workout!=='pain'&&d.workout!=='pass'};
E.nudgeNeed=function(slot){
  const w=WEIGHT[slot]!=null?WEIGHT[slot]:.6,f=MISSED[slot];if(!f)return w*.5;
  if((slot==='breakfast'||slot==='lunch'||slot==='dinner')&&E.eats&&!E.eats(slot))return 0;   /* a meal the owner does not eat needs no reminder (Vale) */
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
