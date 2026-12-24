/* engine-predict.js: what is coming. Tonight, tomorrow's recovery, how today will end, when the next gate falls, which weekday slips, what goes together
   in the owner's own days, and the time each habit usually happens. No DOM here. Loads after engine-whoop.js.
   Everything is worked out from the log on this phone with small, readable rules. Each rule was back-tested on 76 real days before it was allowed on a
   screen; what did not beat a plain guess is not shown (protein before lunch, for one). CLAUDE.md has the numbers. */
(function(){
'use strict';
const HS=window.HS=window.HS||{};
const E=HS.E,S=()=>E.S(),dkey=E.dkey,addDays=E.addDays;
const clamp=(x,a,b)=>Math.max(a,Math.min(b,x)),r1=x=>Math.round(x*10)/10;
const mean=a=>a.length?a.reduce((x,y)=>x+y,0)/a.length:null;
const quant=(a,q)=>{if(!a.length)return null;const s=a.slice().sort((x,y)=>x-y),i=(s.length-1)*q,l=Math.floor(i);return s[l]+(s[Math.min(s.length-1,l+1)]-s[l])*(i-l)};
const median=a=>quant(a,.5);
const MEALS=['breakfast','lunch','dinner'];
const dowOf=k=>{const p=k.split('-').map(Number);return(new Date(Date.UTC(p[0],p[1]-1,p[2])).getUTCDay()+6)%7};
const DOW=['Monday','Tuesday','Wednesday','Thursday','Friday','Saturday','Sunday'];
E.DOW_NAMES=DOW;E.dowOf=dowOf;

/* worked-out numbers are kept until something is saved, the day turns or five minutes pass, so drawing a screen never repeats the sums */
let memoS=null,memoK='',memo={};
function keep(name,fn){
  const k=E.rev+'|'+dkey()+'|'+Math.floor(E.nowMin()/5);
  if(memoS!==S()||memoK!==k){memoS=S();memoK=k;memo={}}
  if(!(name in memo))memo[name]=fn();
  return memo[name];
}
/* the same, for sums that only depend on one thing (the weigh-ins): they are not repeated because a glass of water was saved */
const memoBy={};
function keepBy(name,key,fn){const m=memoBy[name];if(m&&m.k===key&&m.s===S())return m.v;const v=fn();memoBy[name]={k:key,s:S(),v:v};return v}
/* the last n finished days, newest first (today is never one of them) */
const finished=n=>{const s=S(),out=[];for(let i=1;i<=n;i++){const k=addDays(dkey(),-i);if(k<s.start)break;out.push(k)}return out};
const dayAt=k=>S().days[k];
const actOf=k=>{const d=dayAt(k);if(!d)return null;const e=E.energyDay(d,k);return e.act>0?e.act:null};

/* ======================== more than chance ========================
   A pattern about a weekday, or about two habits that go together, is only said when it is more than the luck of the draw: the same days are shuffled
   200 times (a fixed seed, so the same log always gives the same answer) and the pattern is claimed only when fewer than 5% of the shuffles show one at
   least as strong. On coin-flip logs the weekday that slips was named in about half of them before this (Vale). */
E.SHUFFLES=200;
const shuffler=()=>{let sd=7;return()=>{sd=(Math.imul(sd,1103515245)+12345)>>>0;return sd/4294967296}};
/* stat(y, labels) -> a number, bigger is stronger. True when fewer than 5% of the shuffled labels reach the strength of the real ones */
E.beatsChance=function(stat,y,lab){
  const obs=stat(y,lab);if(obs==null||!isFinite(obs))return false;
  const rnd=shuffler(),L=lab.slice(),lim=E.SHUFFLES*.05;let beat=0;
  for(let p=0;p<E.SHUFFLES;p++){
    for(let i=L.length-1;i>0;i--){const j=(rnd()*(i+1))|0,t=L[i];L[i]=L[j];L[j]=t}
    const v=stat(y,L);if(v!=null&&v>=obs-1e-9&&++beat>=lim)return false;
  }
  return true;
};
/* the strengths used for a weekday: how far the weakest day sits under the rest (k pulls a small day toward the average), and the spread from best to worst */
const dowSums=(y,lab)=>{const s=[0,0,0,0,0,0,0],c=[0,0,0,0,0,0,0];for(let i=0;i<y.length;i++){s[lab[i]]+=y[i];c[lab[i]]++}return{s:s,c:c}};
E.dowLow=(minC,k)=>(y,lab)=>{const g=dowSums(y,lab),b=mean(y);let w=null;for(let i=0;i<7;i++)if(g.c[i]>=minC){const p=(g.s[i]+(k||0)*b)/(g.c[i]+(k||0));if(w==null||p<w)w=p}return w==null?null:b-w};
E.dowSpread=minC=>(y,lab)=>{const g=dowSums(y,lab);let lo=null,hi=null;for(let i=0;i<7;i++)if(g.c[i]>=minC){const p=g.s[i]/g.c[i];if(lo==null||p<lo)lo=p;if(hi==null||p>hi)hi=p}return lo==null?null:hi-lo};

/* ======================== when things happen ========================
   The first time a habit is done each day, its minute is kept in d.at. After a few days the app knows the owner's own rhythm, and the suggestion on Today
   and the reminders follow that instead of a fixed clock. Taking the habit back forgets the minute. */
const DID={
  weigh:d=>!!d.weighed,sleep:d=>d.sleep!=null,breakfast:d=>!!(d.done&&d.done.breakfast),lunch:d=>!!(d.done&&d.done.lunch),dinner:d=>!!(d.done&&d.done.dinner),
  gym:d=>d.workout==='done',rehab:d=>!!(d.reh&&d.reh.done),water:d=>!!d.waterHit
};
E.beforeSave=function(){
  const s=S(),d=s&&s.days[dkey()];if(!d)return;
  const at=d.at&&typeof d.at==='object'?d.at:null,now=E.nowMin();let a=at;
  for(const id in DID){
    const on=DID[id](d);
    if(on&&!(a&&a[id]!=null)){a=a||{};a[id]=now}
    else if(!on&&a&&a[id]!=null)delete a[id];
  }
  if(a)d.at=a;
  if(d.workout&&d.going)d.going=null;
};
/* the usual minute of a habit: the middle of the last days that have one, once there are at least four */
E.usualTime=function(id){
  return keep('ut'+id,()=>{
    const xs=finished(28).map(k=>{const d=dayAt(k);return d&&d.at?d.at[id]:null}).filter(x=>x!=null&&isFinite(x)).slice(0,14);
    if(xs.length<4)return null;
    return{min:Math.round(median(xs)/5)*5,n:xs.length,spread:Math.round(quant(xs,.75)-quant(xs,.25))};
  });
};
/* the session has begun: Today, the mood and the widget stay with it until it is finished or marked another way */
E.startSession=function(sess){
  const d=E.day();if(d.workout)return false;
  d.going={s:sess||d.sess||E.planFor(),t:E.nowMin()};
  d.at=d.at||{};d.at.start=E.nowMin();
  E.save();E.emit('going',d.going);return true;
};
E.stopSession=function(){const d=E.day();if(!d.going)return false;d.going=null;E.save();return true};
/* a session left open is forgotten after four hours */
E.goingNow=function(){const d=S().days[dkey()],g=d&&d.going;return g&&!d.workout&&E.nowMin()-g.t<240&&E.nowMin()>=g.t?g:null};

/* ======================== how active the rest of the day usually is ======================== */
/* share of a day's active energy by hour. A common shape until Samsung Health has given the owner's own hours (S.rhythm.hours, filled by health.js) */
const SHAPE=[0,0,0,0,0,.01,.03,.06,.08,.07,.07,.06,.07,.06,.05,.05,.06,.09,.09,.06,.05,.03,.01,0];
E.doneShare=function(min){
  const r=S().rhythm,h=r&&Array.isArray(r.hours)&&r.hours.length===24&&r.n>=5?r.hours:SHAPE,tot=h.reduce((a,x)=>a+x,0)||1;
  if(min>=1440)return 1;
  const i=Math.floor(min/60);let a=0;for(let j=0;j<i;j++)a+=h[j];
  return clamp((a+h[i]*(min%60)/60)/tot,0,1);
};
E.usualAct=function(){return keep('uact',()=>{const xs=finished(28).map(actOf).filter(x=>x!=null);return xs.length>=5?Math.round(median(xs)):null})};
const strainFrom=act=>r1(21*(1-Math.exp(-Math.max(0,act-E.STRAIN_BASE)/E.STRAIN_TAU)));
E.strainFrom=strainFrom;
/* does this forecast still beat its plainest guess (E.selfCheck in engine-next.js); true until it has been judged 14 times */
const tr=id=>!E.trusts||E.trusts(id);

/* ======================== how today ends ======================== */
/* what each meal usually is: the logged ones of the last four weeks, the same weekday counting three times */
function mealUsual(){
  return keep('meals',()=>{
    const wd=dowOf(dkey()),out={};let all=0;
    MEALS.concat('snack').forEach(m=>{out[m]={w:0,k:0,p:0}});
    finished(35).forEach((k,i)=>{
      const d=dayAt(k);if(!d||d.compact||!(d.items||[]).length||E.totals(d).k<900)return;
      const w=Math.pow(.5,i/21)*(dowOf(k)===wd?3:1);all+=w;
      const by={};d.items.forEach(it=>{const f=E.food(it.name);if(!f)return;const n=E.nut(f,it.g),o=by[it.meal]=by[it.meal]||{k:0,p:0};o.k+=n.k;o.p+=n.p});
      for(const m in by)if(out[m]){out[m].w+=w;out[m].k+=w*by[m].k;out[m].p+=w*by[m].p}
    });
    for(const m in out){const o=out[m];if(o.w>0){o.k/=o.w;o.p/=o.w}o.rate=all>0?o.w/all:0}
    out.ready=all>=3;return out;
  });
}
E.endOfDay=function(){
  return keep('eod',()=>{
    const d=E.day(),T=E.T(),m=E.nowMin(),tot=E.totals(d),U=mealUsual(),en=E.energyDay(d),left=1-E.doneShare(m);
    const open=MEALS.filter(x=>!(d.done&&d.done[x])&&!(d.skip&&d.skip[x])&&!(d.items||[]).some(i=>i.meal===x)&&m<({breakfast:720,lunch:1020,dinner:1500})[x]);
    let k=tot.k,p=tot.p;
    if(U.ready){open.forEach(x=>{k+=U[x].k;p+=U[x].p});if(m<1260&&!(d.items||[]).some(i=>i.meal==='snack')){k+=U.snack.k*U.snack.rate*.7;p+=U.snack.p*U.snack.rate*.7}}
    const ua=E.usualAct(),act=Math.round((en.act||0)+(ua!=null?ua*left:0)),strain=strainFrom(act),burn=en.bmr+act;
    const wd=finished(21).map(x=>dayAt(x)).filter(x=>x&&x.water>0).map(x=>x.water),wf=clamp((m-450)/(1350-450),0,1),water=Math.round((d.water||0)+(wd.length>=5?median(wd)*(1-wf):0));
    const main=MEALS.filter(x=>d.done&&d.done[x]).length;
    const o={ready:U.ready,kcal:Math.round(k),kcalT:T.kcal,lo:T.lo,hi:T.hi,protein:Math.round(p),proteinT:T.protein,open:open,act:act,strain:strain,burn:Math.round(burn),gap:Math.round(k-burn),water:Math.max(d.water||0,Math.min(water,Math.max(d.water||0,E.cfg().water*1.1))),waterT:E.cfg().water,
      /* on the real days a protein guess only beat "you will hit the target" once lunch was in */
      sureP:U.ready&&(main>=2||(!!(d.done&&d.done.lunch))||m>=960)};
    /* which parts a screen may show as a forecast: one that does worse than its plain guess shows what is logged instead (Predictions) */
    o.sure={kcal:tr('kcal'),water:tr('water'),strain:tr('strain'),protein:tr('protein')};
    o.short=Math.max(0,Math.round(T.protein-p));
    o.fix=o.short>5?proteinFix(o.short,open):null;
    return o;
  });
};
/* the smallest thing that closes the gap: one scoop when a scoop is enough, else a protein food at the next open meal (and a scoop on top if it is still short) */
const POWDER=/whey|scoop|powder|protein bar/i;
function proteinFix(short,open){
  const said=E.rescueSay?E.rescueSay(short,open[0]):'';if(said)return said;
  const bk=E.backupFood&&E.backupFood(),bp=bk?bk.p:0;
  if(bp>0&&short<=bp+4)return'One scoop closes it.';
  const meal=open[0]||'dinner',pick=E.picks(meal).filter(n=>!POWDER.test(n))[0];
  if(pick)return'Add '+pick.replace(/\s*\([^)]*\)|,.*$/g,'').toLowerCase()+(bp>0&&short>bp+20?' and a scoop':'')+(open.length?' at '+meal:'')+'.';
  return bp>0?'A scoop and a protein plate close it.':'Put protein first in the next meal.';
}

/* ======================== tonight and tomorrow ======================== */
const nights=n=>{const out=[];for(let i=0;i<n;i++){const h=E.sleepOf(addDays(dkey(),-i)).h;if(h!=null)out.push(h)}return out};
/* when you are usually up: what you set, else Samsung Health's wake times, else a little before the first thing you log, else 7:00 */
E.wakeTime=function(){
  const c=E.cfg().wake;if(c>=180&&c<=780)return{min:c,src:'set'};
  return keep('wake',()=>{
    const f=finished(21).map(dayAt).filter(Boolean),w=f.map(d=>d.wake).filter(x=>x>=180&&x<=780);
    if(w.length>=3)return{min:Math.round(median(w)/5)*5,src:'samsung'};
    const a=f.map(d=>d.at?Math.min.apply(null,['weigh','breakfast','sleep'].map(x=>d.at[x]==null?1e9:d.at[x])):1e9).filter(x=>x>=240&&x<=690);
    if(a.length>=5)return{min:clamp(Math.round((median(a)-15)/5)*5,300,600),src:'log'};
    return{min:420,src:'default'};
  });
};
/* Sleep item: the owner's own bedtime, the middle of the nights of the last four weeks that have one (Samsung's start of the night, the sleep log, a guess the
   owner took), five at least. Counted on from noon, so 11:30 pm and 0:30 am lie an hour apart; kept between 9 pm and 2 am. */
E.usualBed=function(){
  return keep('ubed',()=>{
    const a=[];for(let i=0;i<28;i++){const k=addDays(dkey(),-i),d=dayAt(k),b=d&&d.bed;if(typeof b==='number'&&isFinite(b)&&(b>=1080||b<360)&&E.sleepOf(k).h!=null)a.push(b<720?b+1440:b)}
    return a.length>=5?{min:clamp(Math.round(median(a)/5)*5,1260,1560),n:a.length}:null;
  });
};
/* when to be asleep for `need` hours before the usual wake: the owner's own bedtime when that already gives them, else the time that does (minutes counted
   on from noon, as in E.tonight). h is what that bedtime gives, to the half hour. */
E.bedFor=function(need,wake){
  const rule=Math.round((wake+1440-Math.round(need*60)-10)/5)*5,u=E.usualBed(),bed=u&&u.min<rule?u.min:rule;
  return{bed:bed,src:u&&u.min<rule?'habit':'rule',usual:u?u.min:null,h:Math.round((wake+1440-bed-10)/30)/2};
};
E.tonight=function(){
  return keep('tonight',()=>{
    const e=E.endOfDay(),known=nights(3),debt=known.reduce((a,h)=>a+Math.max(0,E.SLEEP_NEED-h),0),hard=.5*clamp((e.strain-12)/6,0,1),pay=Math.min(.75,debt*.35);
    const need=clamp(Math.round((E.SLEEP_NEED+hard+pay)*4)/4,7,9),wake=E.wakeTime().min,b=E.bedFor(need,wake);
    const why=pay>=.25&&hard>=.25?'a hard day and a short night behind you':pay>=.25?'making up a short night':hard>=.25?'a hard day':'';
    return{need:need,wake:wake,bed:b.bed,src:b.src,usual:b.usual,h:b.h,debt:r1(debt),why:why};
  });
};
/* tomorrow's recovery if you sleep h hours, by the same rule that will score it in the morning */
E.tomorrowIf=function(h){
  const prev=[0,1].map(i=>E.sleepOf(addDays(dkey(),-i)).h).filter(x=>x!=null),d=E.day(),light=E.checkedIn&&E.checkedIn(d.reh)?E.light(d.reh):null;
  const r=E.recoveryFrom({h:h,prev:prev,ys:E.endOfDay().strain,light:light});
  return{h:h,v:r.v,zone:r.zone};
};
E.tomorrow=function(){
  return keep('tmr',()=>{
    const k=addDays(dkey(),1),t=E.tonight(),sess=E.planFor(k),best=E.tomorrowIf(t.need),rest=sess==='Rest',sure=tr('rec');
    /* a recovery forecast that has done worse than "tomorrow is like today" keeps its zone for the strain range but shows no number */
    return{k:k,dow:DOW[dowOf(k)],sess:sess,plan:sure?best:Object.assign({},best,{v:null}),what:sure?[6,7,8,9].map(E.tomorrowIf):[],sure:sure,band:E.strainBand(best.zone,rest),usual:nights(10).length>=3?r1(median(nights(10))):null};
  });
};

/* ======================== the strain to aim for, from your own month ======================== */
/* a fixed 14 to 18 means nothing to someone whose normal day is 11. With two weeks of data the range is set from your usual strain and today's
   recovery, and it stops climbing when the last week is already well above the month. */
E.strainBase=function(){return keep('sbase',()=>{const xs=finished(28).map(actOf).filter(x=>x!=null).map(strainFrom);return xs.length>=14?r1(mean(xs)):null})};
E.load=function(){
  return keep('load',()=>{
    const f=finished(28).map(actOf),a=f.slice(0,7).filter(x=>x!=null),c=f.filter(x=>x!=null);
    if(a.length<5||c.length<20)return null;
    const r=mean(a)/mean(c);
    return{ratio:Math.round(r*100)/100,week:Math.round(mean(a)),month:Math.round(mean(c)),word:r<.8?'Light week':r<=1.3?'Steady':r<=1.5?'Building':'Big jump'};
  });
};
const bandBase=E.strainBand;
E.strainBandFixed=bandBase;
/* the range from your own month; it falls back to the fixed one when the self-check finds the fixed one closer to how the days really end */
E.strainBand=function(zone,rest){return tr('band')?E.strainBandOwn(zone,rest):bandBase(zone,rest)};
E.strainBandOwn=function(zone,rest){
  const b=E.strainBase();if(b==null||!zone)return bandBase(zone,rest);
  if(rest)return[0,Math.max(8,Math.round(b))];
  const f=zone==='green'?[1,1.3]:zone==='yellow'?[.75,1]:[.35,.65],ld=E.load();
  let lo=b*f[0],hi=b*f[1];
  if(ld&&ld.ratio>1.4)hi=Math.min(hi,b);
  hi=Math.round(clamp(hi,6,18));lo=Math.round(clamp(Math.min(lo,hi-3),0,15));
  return[lo,hi];
};

/* ======================== which muscles are fresh ========================
   Each session loads its own muscles (Push: chest, front of the shoulders, triceps...), sport and runs load theirs a little. The load fades: about two days for
   the big groups, a day and a half for the small ones. The lower back never gets a date, because that one belongs to the physio's plan and the pain check. */
E.MUSCLES={chest:'Chest',delts:'Shoulders',rear:'Rear shoulders',tri:'Triceps',bi:'Biceps',fore:'Forearms',lats:'Back',core:'Core',low:'Lower back',glutes:'Glutes',quads:'Quads',hams:'Hamstrings',calves:'Calves'};
const LOADS={
  Push:{chest:1,delts:.9,tri:.9,core:.2},Pull:{lats:1,rear:.8,bi:.9,fore:.6,low:.3},Legs:{quads:1,hams:1,glutes:.9,calves:.8,low:.35,core:.25},
  badminton:{calves:.4,quads:.35,delts:.3,fore:.35,glutes:.25},swim:{lats:.45,delts:.4,rear:.3,core:.3},run:{calves:.5,quads:.4,hams:.4,glutes:.3},cycle:{quads:.5,glutes:.3,calves:.2},walk:{calves:.12,quads:.08},other:{core:.2}
};
const FADE={chest:30,lats:30,quads:32,hams:32,glutes:30,delts:26,rear:26,tri:24,bi:24,fore:22,core:22,calves:26,low:30},FRESH=.22;
const CARDIO={run:'run',walk:'walk',treadmill:'walk',jog:'run'};
E.muscles=function(){
  return keep('mus',()=>{
    const load={},s=S(),nowH=E.nowMin()/60;for(const m in E.MUSCLES)load[m]=0;
    for(let i=0;i<=6;i++){
      const k=addDays(dkey(),-i),d=s.days[k];if(!d)continue;
      const put=(map,at,f)=>{if(!map)return;const h=Math.max(0,i*24+nowH-at/60);for(const m in map)load[m]+=map[m]*f*Math.exp(-h/FADE[m])};
      if(d.workout==='done')put(LOADS[E.sessionOf(k)],d.at&&d.at.gym!=null?d.at.gym:1080,1);
      (E.actsOf?E.actsOf(d):[]).forEach(a=>put(LOADS[a.type]||LOADS[CARDIO[a.type]]||LOADS.other,1080,clamp((a.min||0)/45,.3,1.4)));
    }
    const out={};
    for(const m in load){const v=Math.min(1,load[m]),h=v>FRESH?Math.log(v/FRESH)*FADE[m]:0;out[m]={v:Math.round(v*100)/100,fresh:v<=FRESH,hours:Math.round(h)}}
    return out;
  });
};
/* the muscles of a session: how many of them are fresh, and when all of them will be */
E.sessionFresh=function(sess){
  const map=LOADS[sess];if(!map)return null;
  const M=E.muscles(),main=Object.keys(map).filter(m=>map[m]>=.6),tired=main.filter(m=>!M[m].fresh),h=tired.reduce((a,m)=>Math.max(a,M[m].hours),0);
  return{ready:!tired.length,tired:tired,main:main,hours:h,when:h?whenIn(h):'now'};
};
const whenIn=h=>{const t=E.nowMin()+h*60,off=Math.floor(t/1440);return off<=0?'later today':off===1?'tomorrow':DOW[dowOf(addDays(dkey(),off))]};
E.whenIn=whenIn;

/* ======================== the scale ahead ======================== */
/* the slope of the last eight weeks, three quarters of it carried forward (weight loss slows, and a straight line overshoots) */
const DAMP=.75,WIN=56;
function slopeAt(ks,w,k){
  const x0=k,pts=[];for(let i=ks.length-1;i>=0;i--){const x=E.daysBetween(x0,ks[i]);if(x>0)continue;if(x<=-WIN)break;pts.push([x,w[ks[i]]])}
  if(pts.length<8||pts[0][0]-pts[pts.length-1][0]<10)return null;
  const mx=mean(pts.map(p=>p[0])),my=mean(pts.map(p=>p[1]));let a=0,b=0;pts.forEach(p=>{a+=(p[0]-mx)*(p[1]-my);b+=(p[0]-mx)*(p[0]-mx)});
  return b?a/b*DAMP:null;
}
/* level and pace of the scale, one step a day (a Kalman filter: a weigh-in is off by about .4 kg, the level drifts by .05, the pace by a hair) */
function follow(ks,w){
  const o={},r=.16;let x=w[ks[0]],v=0,a=1,b=0,c=.01,prev=ks[0];
  ks.forEach(k=>{
    for(let i=E.daysBetween(prev,k);i>0;i--){x+=v;a+=2*b+c+.0025;b+=c;c+=2e-6}
    const s=a+r,p=a/s,q=b/s,e=w[k]-x;x+=p*e;v+=q*e;c-=q*b;b-=p*b;a-=p*a;prev=k;o[k]={x:x,v:v};
  });
  return o;
}
const wKey=()=>{const w=S().weights,c=S().wcopy||{};let h=0,n=0;for(const k in w){n++;h=(h*31+Math.round(w[k]*100)+E.dayNum(k)*7+(c[k]?3:0))%1e9}return dkey()+'|'+n+'|'+h+'|'+S().startW+'|'+(S().camp?JSON.stringify(S().camp):'')+'|'+E.cfg().camp};
E.weightAhead=function(){
  return keepBy('wa',wKey(),()=>{
    /* weigh-ins saved untouched (copies of the day before) are left out of the fit: they only repeat what was measured */
    const s=S(),w=E.realWeights(),ks=Object.keys(w).filter(k=>k<=dkey()).sort(),lv=E.trendFit(dkey());
    if(ks.length<8)return null;
    /* Since 0.16 three methods are averaged: the line through eight weeks, and a filter that follows level and pace day by day (as it is, and slowed a little).
       Replayed on the owner's own 76 days the average was closer than the line alone at 7, 14 and 28 days (.57, .58, .55 kg against .62, .60, .66), and
       closer than switching to whichever had been winning, which was worse than doing nothing (.66 at 7 days). */
    const F=follow(ks,w),b0=slopeAt(ks,w,dkey());if(b0==null)return null;
    const lastK=ks[ks.length-1],f0=F[lastK],sl=(b0+1.85*f0.v)/3,lift=clamp(2*(f0.x+f0.v*E.daysBetween(lastK,dkey())-lv)/3,-.6,.6);
    /* how far off this same rule was on your own past weeks: the width of the band ahead */
    const tr={};let t=s.startW;ks.forEach(k=>{t+=.25*(w[k]-t);tr[k]=t});
    const off={7:[],14:[],28:[]};
    ks.forEach((k,i)=>{if(i<8)return;const l=slopeAt(ks.slice(0,i+1),w,k);if(l==null)return;const b=(l+1.85*F[k].v)/3,up=clamp(2*(F[k].x-tr[k])/3,-.6,.6);[7,14,28].forEach(h=>{const q=ks.find(z=>E.daysBetween(k,z)>=h);if(q)off[h].push(Math.abs(tr[k]+up+b*E.daysBetween(k,q)-tr[q]))})});
    const def={7:.7,14:.9,28:1.4},wd={};[7,14,28].forEach(h=>{wd[h]=off[h].length>=12?clamp(quant(off[h],.8),def[h]*.6,def[h]*1.6):def[h]});
    wd[14]=Math.max(wd[14],wd[7]);wd[28]=Math.max(wd[28],wd[14]);
    const band=h=>h<=7?wd[7]*Math.sqrt(h/7):h<=14?wd[7]+(wd[14]-wd[7])*(h-7)/7:h<=28?wd[14]+(wd[28]-wd[14])*(h-14)/14:wd[28]*Math.sqrt(h/28);
    const camp=E.campInfo&&E.campInfo(),hold=camp?camp.left:0;
    return{level:lv,perDay:sl,perWeek:Math.round(sl*7*100)/100,band:band,hold:hold,losing:sl<=-.012,at:h=>lv+lift*Math.min(1,Math.max(0,h)/7)+sl*Math.max(0,h-hold)};
  });
};
/* the day a weight is reached, or null when the scale is holding. A boss on the way adds its camp week. */
E.reach=function(kg){
  const a=E.weightAhead();if(!a||!a.losing||a.level<=kg)return null;
  const bosses=E.bossKgs().filter(b=>b>kg&&b<a.level).length*(E.cfg().camp!==false?7:0);
  let n=1;while(n<=730&&a.at(n)>kg)n++;const days=n+bosses;
  return days>730?null:{days:days,k:addDays(dkey(),days),pm:days>4?clamp(Math.round(.5*a.band(days)/-a.perDay),1,6):0};
};
const MON=['January','February','March','April','May','June','July','August','September','October','November','December'];
/* the further away, the rounder the date: a day for the next three weeks, a part of the month for three months, then the month */
E.sayDate=function(r){
  if(!r)return'';
  const p=r.k.split('-').map(Number);
  if(r.days<=21){
    if(!r.pm)return p[2]+' '+MON[p[1]-1].slice(0,3);
    const lo=addDays(r.k,-r.pm),nx=addDays(dkey(),1),x=(lo<nx?nx:lo).split('-').map(Number),y=addDays(r.k,r.pm).split('-').map(Number),m=q=>' '+MON[q[1]-1].slice(0,3);
    return x[2]+(x[1]===y[1]?'':m(x))+' to '+y[2]+m(y);
  }
  if(r.days<=90)return(p[2]<=10?'early ':p[2]<=20?'mid ':'late ')+MON[p[1]-1];
  return MON[p[1]-1]+(p[0]!==+dkey().slice(0,4)&&r.days>300?' '+p[0]:'');
};
E.gateAhead=function(){
  return keep('gate',()=>{
    const a=E.weightAhead();if(!a)return null;
    const ng=E.nextGates(),goal=E.cfg().goalW,f=kg=>{const r=E.trusts&&!E.trusts('weight')?null:E.reach(kg);return r?Object.assign({kg:kg,say:E.sayDate(r)},r):null};
    return{losing:a.losing,perWeek:a.perWeek,next:ng.next?f(ng.next.kg):null,boss:ng.boss?f(ng.boss.kg):null,goal:f(goal),nextKg:ng.next?ng.next.kg:null,hold:a.hold};
  });
};

/* ======================== the weekday that slips ======================== */
E.weekdayOdds=function(){
  return keep('wdo',()=>{
    const f=finished(112).filter(dayAt),lit=k=>dayAt(k).spark?1:0,n=f.length;if(n<21)return null;
    const base=mean(f.map(lit)),out=DOW.map((name,i)=>{const a=f.filter(k=>dowOf(k)===i),h=a.reduce((x,k)=>x+lit(k),0);return{i:i,name:name,lit:h,n:a.length,p:(h+3*base)/(a.length+3)}});
    const worst=out.filter(x=>x.n>=5).sort((a,b)=>a.p-b.p)[0];
    const real=!!worst&&worst.p<=base-.15&&E.beatsChance(E.dowLow(5,3),f.map(lit),f.map(dowOf));
    return{base:base,days:out,weak:real?worst:null};
  });
};
/* is today (or tomorrow) the weak one */
E.slipDay=function(off){const w=E.weekdayOdds();if(!w||!w.weak)return null;return w.weak.i===dowOf(addDays(dkey(),off||0))?w.weak:null};

/* ======================== what goes together in your own days ======================== */
/* yes days against no days of the same person. Only pairs that hold up are kept: at least 8 days on each side, a difference big enough to matter,
   and one that chance does not make: the days' outcomes are shuffled against the habits 200 times (a fixed seed, so the answer never flickers), and a
   pair is kept only when fewer than 5% of the shuffles bring any pair as strong. Counting the strongest pair of each shuffle is what keeps fourteen
   pairs from finding one by luck (Vale: a third of coin-flip logs showed a card before). */
const hasMeal=(d,m)=>!!(d.done&&d.done[m])||(d.items||[]).some(i=>i.meal===m);
const outside=d=>(d.items||[]).some(i=>{const f=E.food(i.name);return f&&(f.out||f.sugar)});
const X={
  bf:{yes:'Breakfast',no:'Without',f:d=>hasMeal(d,'breakfast')},
  weekend:{yes:'Weekend',no:'Weekday',f:(d,k)=>dowOf(k)>=5},
  water:{yes:'Water hit',no:'Missed',f:d=>!!d.waterHit},
  steps:{yes:'12k steps',no:'Fewer',f:d=>(+d.hSteps||+d.steps||0)>=12000},
  train:{yes:'Session',no:'No session',f:d=>d.workout==='done'},
  out:{yes:'Outside',no:'Without',f:outside},
  sleep7:{yes:'7 h slept',no:'Less',f:(d,k)=>{const h=E.sleepOf(k).h;return h==null?null:h>=7}},
  sport:{yes:'Sport',no:'Without',f:d=>E.actMin(d)>=20}
};
const pctY=f=>({f:f,rate:true});
let RW=null;   /* the measured weigh-ins, read once for a whole E.works() */
const Y={
  protein:pctY(d=>d.pAward?1:0),water:pctY(d=>d.waterHit?1:0),train:pctY(d=>d.workout==='done'?1:0),lit:pctY(d=>d.spark?1:0),
  kcal:{f:d=>{const k=E.totals(d).k;return k>900?k:null},min:100},
  scale:{f:(d,k)=>{const w=RW||E.realWeights(),n=addDays(k,1);return w[k]!=null&&w[n]!=null&&w[k]!==w[n]?w[n]-w[k]:null},min:.15},
  sleep:{f:(d,k)=>E.sleepOf(addDays(k,1)).h,min:.4}
};
const P=x=>Math.round(x*100)+'%';
const LINKS=[
  {x:'bf',y:'protein',t:(a,b)=>['Breakfast sets up protein','You hit protein on '+P(a)+' of days with breakfast logged, and '+P(b)+' without.']},
  {x:'weekend',y:'protein',t:(a,b)=>a<b?['Weekends lose the protein','You hit it on '+P(a)+' of weekend days and '+P(b)+' of weekdays.']:['Weekends win the protein','You hit it on '+P(a)+' of weekend days and '+P(b)+' of weekdays.']},
  {x:'weekend',y:'water',t:(a,b)=>['Weekends and water','You hit water on '+P(a)+' of weekend days and '+P(b)+' of weekdays.']},
  {x:'weekend',y:'lit',t:(a,b)=>['Weekends and the streak',P(a)+' of weekend days are lit, '+P(b)+' of weekdays.']},
  {x:'water',y:'protein',t:(a,b)=>['Water and protein travel together','Protein lands on '+P(a)+' of days you hit water, and '+P(b)+' of the others.']},
  {x:'steps',y:'protein',t:(a,b)=>['Moving days are fed days','You hit protein on '+P(a)+' of days past 12,000 steps, and '+P(b)+' of the others.']},
  {x:'steps',y:'train',t:(a,b)=>['Steps come with sessions','You trained on '+P(a)+' of days past 12,000 steps, and '+P(b)+' of the others.']},
  {x:'train',y:'water',t:(a,b)=>['A session pulls water along','You hit water on '+P(a)+' of session days and '+P(b)+' of the rest.']},
  {x:'out',y:'kcal',t:(a,b)=>a>b?['Outside food adds '+Math.round((a-b)/10)*10+' kcal','Those days end near '+(Math.round(a/10)*10).toLocaleString('en-US')+' kcal, the others near '+(Math.round(b/10)*10).toLocaleString('en-US')+'.']:null},
  {x:'out',y:'scale',t:(a,b)=>a>b?['Outside food shows next morning','The scale moves '+sg(a)+' kg after it, '+sg(b)+' kg after other days. Most of that is water.']:null},
  {x:'sleep7',y:'train',t:(a,b)=>['Sleep and sessions','You trained on '+P(a)+' of days after 7 hours, and '+P(b)+' after less.']},
  {x:'sleep7',y:'protein',t:(a,b)=>['Sleep and protein','You hit protein on '+P(a)+' of days after 7 hours, and '+P(b)+' after less.']},
  {x:'sport',y:'sleep',t:(a,b)=>['Sport and the night after','You sleep '+r1(a)+' h after sport and '+r1(b)+' h after other days.']},
  {x:'sport',y:'protein',t:(a,b)=>['Sport days and protein','You hit protein on '+P(a)+' of days with sport, and '+P(b)+' without.']}
];
const sg=x=>(x>0?'+':'\u2212')+Math.abs(x).toFixed(1);
/* how far apart the yes days and the no days are, in units of their own spread (null when a side has fewer than 8 days) */
function tOf(xs,ys,ix){
  let na=0,nb=0,sa=0,sb=0,qa=0,qb=0;
  for(let i=0;i<xs.length;i++){const x=xs[i];if(x==null)continue;const y=ys[ix?ix[i]:i];if(y==null)continue;if(x){na++;sa+=y;qa+=y*y}else{nb++;sb+=y;qb+=y*y}}
  if(na<8||nb<8)return null;
  const ma=sa/na,mb=sb/nb,va=Math.max(0,qa/na-ma*ma),vb=Math.max(0,qb/nb-mb*mb);
  return{t:(ma-mb)/Math.sqrt(va/na+vb/nb+1e-4),a:ma,b:mb,na:na,nb:nb};
}
E.works=function(){
  return keep('works',()=>{
    const ks=finished(120).filter(k=>dayAt(k)&&!dayAt(k).compact),res=[];if(ks.length<21)return[];
    RW=E.realWeights();const Ys={},yOf=id=>Ys[id]||(Ys[id]=ks.map(k=>{const y=Y[id].f(dayAt(k),k);return y==null||!isFinite(y)?null:y})),Xs={},xOf=id=>Xs[id]||(Xs[id]=ks.map(k=>{const x=X[id].f(dayAt(k),k);return x==null?null:!!x}));
    const cand=[];
    LINKS.forEach(L=>yOf(L.y));RW=null;
    LINKS.forEach(L=>{
      const fy=Y[L.y],o=tOf(xOf(L.x),yOf(L.y));if(!o)return;
      const df=o.a-o.b;if(Math.abs(df)<(fy.rate?.15:fy.min))return;
      const t=L.t(o.a,o.b);if(!t)return;cand.push({L:L,o:o,txt:t});
    });
    if(!cand.length)return[];
    /* the shuffles: which day's outcomes go with which day's habits; each shuffle keeps its strongest pair */
    const rnd=shuffler(),ix=ks.map((_,i)=>i),top=[];
    for(let p=0;p<E.SHUFFLES;p++){
      for(let i=ix.length-1;i>0;i--){const j=(rnd()*(i+1))|0,t=ix[i];ix[i]=ix[j];ix[j]=t}
      let m=0;LINKS.forEach(L=>{const o=tOf(xOf(L.x),yOf(L.y),ix);if(o&&Math.abs(o.t)>m)m=Math.abs(o.t)});top.push(m);
    }
    cand.forEach(c=>{
      const L=c.L,fy=Y[L.y],o=c.o,df=o.a-o.b;
      if(top.filter(m=>m>=Math.abs(o.t)-1e-9).length>=E.SHUFFLES*.05)return;
      const size=fy.rate?Math.abs(df):Math.abs(df)/(fy.min*4);
      res.push({id:L.x+'-'+L.y,x:L.x,y:L.y,yes:X[L.x].yes,no:X[L.x].no,h:c.txt[0],t:c.txt[1],a:o.a,b:o.b,rate:!!fy.rate,na:o.na,nb:o.nb,size:size});
    });
    /* the strongest few, no habit and no outcome more than twice */
    const cx={},cy={};
    return res.sort((p,q)=>q.size-p.size).filter(r=>{if((cx[r.x]||0)>=2||(cy[r.y]||0)>=2)return false;cx[r.x]=(cx[r.x]||0)+1;cy[r.y]=(cy[r.y]||0)+1;return true}).slice(0,4);
  });
};

/* ======================== one number over time ======================== */
const logged=d=>!!d&&E.totals(d).k>=900&&!E.halfDay(d);
E.METRICS={
  recovery:{t:'Recovery',u:'%',f:k=>E.recoveryOf(k).v,up:1,d:0},
  strain:{t:'Strain',u:'',f:k=>{const a=actOf(k);return a==null?null:strainFrom(a)},up:0,d:1},
  sleep:{t:'Sleep',u:' h',f:k=>E.sleepOf(k).h,up:1,d:1},
  steps:{t:'Steps',u:'',f:k=>{const d=dayAt(k),v=d?+d.hSteps||+d.steps||0:0;return v>0?v:null},up:1,d:0},
  burned:{t:'Burned',u:' kcal',f:k=>{const d=dayAt(k),e=d?E.energyDay(d,k):null;return e&&e.act>0?Math.round(e.bmr+e.act):null},up:0,d:0},
  ate:{t:'Food',u:' kcal',f:k=>logged(dayAt(k))?Math.round(E.totals(dayAt(k)).k):null,up:0,d:0,target:()=>E.T().kcal},
  protein:{t:'Protein',u:' g',f:k=>logged(dayAt(k))?Math.round(E.totals(dayAt(k)).p):null,up:1,d:0,target:()=>E.T().protein},
  water:{t:'Water',u:' L',f:k=>{const d=dayAt(k);return d&&d.water>0?d.water/1000:null},up:1,d:1,target:()=>E.cfg().water/1000}
};
E.trendOf=function(id,days){
  const M=E.METRICS[id];if(!M)return null;days=days||28;
  return keep('tr'+id+days,()=>{
    const pts=[];for(let i=days;i>=1;i--){const k=addDays(dkey(),-i);pts.push({k:k,dow:dowOf(k),v:k<S().start?null:M.f(k)})}
    const v=pts.filter(p=>p.v!=null),last=v.filter(p=>p.k>=addDays(dkey(),-7)).map(p=>p.v),before=v.filter(p=>p.k<addDays(dkey(),-7)).map(p=>p.v);
    const all=finished(84).map(k=>({dow:dowOf(k),v:M.f(k)})).filter(p=>p.v!=null),o={id:id,m:M,pts:pts,n:v.length,avg:mean(last),before:before.length>=5?mean(before):null,usual:null,best:null,worst:null,target:M.target?M.target():null,today:M.f(dkey())};
    if(v.length>=8)o.usual=[quant(v.map(p=>p.v),.2),quant(v.map(p=>p.v),.8)];
    if(o.avg!=null&&o.before)o.change=(o.avg-o.before)/o.before;
    if(all.length>=28){
      const g=DOW.map((n,i)=>{const a=all.filter(p=>p.dow===i).map(p=>p.v);return{n:n,v:mean(a),c:a.length}}).filter(x=>x.c>=3).sort((a,b)=>b.v-a.v);
      if(g.length>=5&&g[0].v-g[g.length-1].v>=.15*mean(all.map(p=>p.v))&&E.beatsChance(E.dowSpread(3),all.map(p=>p.v),all.map(p=>p.dow))){o.best=g[0];o.worst=g[g.length-1]}
    }
    return o;
  });
};

/* ======================== the one line on Today ======================== */
const clock=m=>{m=((m%1440)+1440)%1440;const h=Math.floor(m/60),x=m%60;return(h%12||12)+':'+String(x).padStart(2,'0')+(h<12?' am':' pm')};
E.clock=clock;
/* what is worth knowing right now, looking forward. Pain and a missing night come first, then the evening, then what today is heading for. */
E.aheadLine=function(){
  const W=E.whoop(),m=E.nowMin(),d=E.day(),e=E.endOfDay(),rec=W.recovery;
  if(rec.light==='red'||rec.zone==='red')return{id:'body',t:W.line,tone:'info'};
  if(E.goingNow())return{id:'going',t:'Session on. Everything else can wait.',tone:'good'};
  if(m>=1230||(m>=1140&&d.done&&d.done.dinner)){
    const t=E.tonight(),x=E.tomorrow();
    if(m<t.bed+30)return{id:'bed',t:'In bed by '+clock(t.bed)+(x.plan.v!=null?' for '+x.plan.v+'% tomorrow.':'.'),tone:'info'};
    return{id:'bed',t:'Every half hour of sleep counts now.',tone:'info'};
  }
  if(e.sureP&&!d.pAward&&e.short>=10&&m>=780&&(!E.trusts||E.trusts('protein')))return{id:'protein',t:'On course for '+e.protein+' g protein. '+(e.fix||''),tone:'info'};
  const slip=E.slipDay(0);
  if(slip&&!d.spark&&m<1080)return{id:'slip',t:slip.name+'s slip: '+slip.lit+' of '+slip.n+' lit. Win this one early.',tone:'info'};
  if(rec.v==null)return{id:'sleep',t:W.line,tone:'info'};
  if(e.sureP&&e.sure.kcal&&d.pAward&&e.kcal<e.lo-150&&m>=1020)return{id:'eat',t:'Heading for '+(e.lo-e.kcal)+' kcal under your range. Eat a real dinner.',tone:'info'};
  const g=E.gateAhead();
  if(g&&g.next&&g.next.days<=4)return{id:'gate',t:g.next.kg+' kg gate within reach, around '+g.next.say+'.',tone:'good'};
  return{id:'rec',t:W.line,tone:rec.zone==='green'?'good':'info'};
};
})();
