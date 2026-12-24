/* engine-coach.js: the insight engine. About forty small detectors look at the finished days in the log; each one either has something to say or stays silent.
   What they find is ranked by how big it is, how much can be done about it and how long ago it was last shown, so every day opens with something new.
   A card is {id, k kind, tone good|fix|info, t the headline, s what to do, viz the picture, act the one button, w how strong 0 to 1}. No DOM here.
   Rules: only finished days, a minimum number of days on each side, differences that survive redrawing the days (as in E.works), nothing about the body's looks,
   never "eat less" to someone who already eats under the range, no promise about healing. Loads after engine-predict.js and mobility.js. */
(function(){
'use strict';
const HS=window.HS=window.HS||{};
const E=HS.E,S=()=>E.S(),dkey=E.dkey,addDays=E.addDays;
const clamp=(x,a,b)=>Math.max(a,Math.min(b,x)),r0=x=>Math.round(x),r1=x=>Math.round(x*10)/10;
const mean=a=>a.length?a.reduce((x,y)=>x+y,0)/a.length:null,sum=a=>a.reduce((x,y)=>x+y,0);
const fmt=x=>Math.round(x).toLocaleString('en-US'),pct=x=>Math.round(x*100)+'%',cap=s=>s.charAt(0).toUpperCase()+s.slice(1);
const DOW=E.DOW_NAMES,D3=DOW.map(x=>x.slice(0,3)),MEALS=['breakfast','lunch','dinner'];
const day=k=>S().days[k];
const finished=n=>{const s=S(),out=[];for(let i=1;i<=n;i++){const k=addDays(dkey(),-i);if(k<s.start)break;if(day(k))out.push(k)}return out};
const logged=n=>finished(n).filter(k=>E.isLogged(day(k)));
const steps=d=>d?+d.hSteps||+d.steps||0:0;
const short=n=>String(n).replace(/ \u00B7 .*$/,'').replace(/\s*\([^)]*\)|,.*$/g,'').trim();
const mealSum=(d,m)=>{let k=0,p=0;(d.items||[]).forEach(i=>{if(i.meal!==m)return;const f=E.food(i.name);if(!f)return;const n=E.nut(f,i.g);k+=n.k;p+=n.p});return{k:k,p:p}};
const byDow=(ks,f)=>DOW.map((n,i)=>{const v=ks.filter(k=>E.dowOf(k)===i).map(f).filter(x=>x!=null&&isFinite(x));return{i:i,n:n,v:mean(v),c:v.length}});
const hi=a=>a.reduce((x,y)=>y.v>x.v?y:x),lo=a=>a.reduce((x,y)=>y.v<x.v?y:x);
/* a weekday finding is only said when it beats shuffling the weekdays over the same days (E.beatsChance in engine-predict.js) */
const dowReal=(ks,f,stat)=>{const v=ks.map(k=>({k:k,v:f(k)})).filter(x=>x.v!=null&&isFinite(x.v));return E.beatsChance(stat,v.map(x=>x.v),v.map(x=>E.dowOf(x.k)))};
/* is the difference between two groups of days real: 400 redraws with a fixed seed, so the answer never flickers */
function real(a,b,min){
  if(a.length<6||b.length<6)return null;
  const df=mean(a)-mean(b);if(Math.abs(df)<min)return null;
  let sd=11;const rnd=()=>{sd=(Math.imul(sd,1103515245)+12345)>>>0;return sd/4294967296},ds=[];
  for(let i=0;i<400;i++){let p=0,q=0;for(let j=0;j<a.length;j++)p+=a[(rnd()*a.length)|0];for(let j=0;j<b.length;j++)q+=b[(rnd()*b.length)|0];ds.push(p/a.length-q/b.length)}
  ds.sort((p,q)=>p-q);
  return ds[14]>0||ds[385]<0?df:null;
}
/* what was eaten, food by food, over the last n logged days */
function eaten(n){
  const ks=logged(n),m={};let k=0,p=0;
  ks.forEach(x=>day(x).items.forEach(i=>{const f=E.food(i.name);if(!f)return;const t=E.nut(f,i.g),o=m[i.name]=m[i.name]||{name:i.name,f:f,n:0,k:0,p:0,g:0,extra:!!(f.out||f.sugar)};o.n++;o.k+=t.k;o.p+=t.p;o.g+=+i.g||0;k+=t.k;p+=t.p}));
  return{days:ks.length,k:k,p:p,list:Object.keys(m).map(x=>m[x])};
}
const FRUIT=/\b(banana|apple|orange|papaya|watermelon|muskmelon|melon|grapes?|guava|pineapple|mango|fruits?|kiwi|pear|pomegranate|berr(y|ies)|strawberr|blueberr|peach|plum|litchi|sapota|chikoo)\b/i,NOFRUIT=/juice|chips|custard|pie|jam|candy|flavou?r|drink|soda|yogh?urt|ice|shake|cake|fry|cobbler|bar\b/i;
const POWDER=/whey|scoop|powder|protein bar/i;
const under=()=>{const ks=logged(14);return ks.length>=5&&mean(ks.map(k=>E.totals(day(k)).k))<E.T().lo};
const dots=(ks,f)=>ks.slice().reverse().map(k=>({k:k,dow:E.dowOf(k),s:f(k)}));
/* the protein food you already eat at a meal, or anywhere */
function proteinAt(meal){
  const t={};logged(42).forEach(k=>day(k).items.forEach(i=>{if(meal&&i.meal!==meal)return;const f=E.food(i.name);if(f&&f.p>=6&&f.p/Math.max(1,f.kcal)>.07&&!f.out&&!f.sugar&&!POWDER.test(i.name))t[i.name]=(t[i.name]||0)+1}));
  return Object.keys(t).sort((a,b)=>t[b]-t[a])[0]||null;
}

const DET={
  /* ======================== food ======================== */
  mealp(){
    const ks=logged(28);if(ks.length<10)return;
    const T=E.T().protein,M=MEALS.map(m=>{const v=ks.map(k=>mealSum(day(k),m)).filter(x=>x.k>60).map(x=>x.p);return{m:m,c:v.length,v:mean(v)||0}});
    if(M.some(x=>x.c<6))return;
    const a=lo(M),b=hi(M);if(a.v>.62*b.v||a.v>T/4)return;
    const f=proteinAt(a.m)||'Boiled egg',fd=E.food(f);
    return{k:'protein',tone:'fix',meal:a.m,t:cap(a.m)+' brings '+r0(a.v)+' g of protein, '+b.m+' '+r0(b.v),s:'One more '+short(f).toLowerCase()+' there adds '+r0(fd?fd.p:6)+' g before the day gets busy.',
      viz:{type:'bars',unit:'g',bars:M.map(x=>({l:cap(x.m),v:r0(x.v),on:x===a}))},act:{l:'Open '+a.m,a:'node:'+a.m},w:clamp(.5+.6*(1-a.v/b.v),0,.9)};
  },
  pday(){
    const T=E.T().protein,ks=logged(84),fp=k=>E.totals(day(k)).p,W=byDow(ks,fp);if(W.some(x=>x.c<3))return;
    const a=lo(W),b=hi(W);if(b.v-a.v<22||a.v>=T-4||!dowReal(ks,fp,E.dowSpread(3)))return;
    const bk=E.backupFood&&E.backupFood();
    return{k:'protein',tone:'fix',dow:a.i,vs:['Protein',a.v,mean(W.filter(x=>x!==a).map(x=>x.v))],t:a.n+' is your low protein day: '+r0(a.v)+' g',s:b.n+' reaches '+r0(b.v)+' g. '+(bk?'Put the scoop in on '+a.n+' morning.':'Plan one protein plate for '+a.n+'.'),
      viz:{type:'bars',unit:'g',goal:T,bars:W.map(x=>({l:D3[x.i],v:r0(x.v),on:x.i===a.i}))},act:{l:'Protein over time',a:'trends:protein'},w:clamp(.4+(T-a.v)/T,0,.8)};
  },
  kweekend(){
    const ks=logged(84),we=ks.filter(k=>E.dowOf(k)>=5),wd=ks.filter(k=>E.dowOf(k)<5),f=k=>E.totals(day(k)).k,df=real(we.map(f),wd.map(f),150);if(df==null)return;
    const by=MEALS.concat('snack').map(m=>({m:m,v:mean(we.map(k=>mealSum(day(k),m).k))-mean(wd.map(k=>mealSum(day(k),m).k))})),top=df>0?hi(by):lo(by),W=byDow(ks,f);
    if(df<0&&!under())return;
    return{k:'food',tone:'fix',t:'Weekends run '+fmt(r0(Math.abs(df)/10)*10)+' kcal '+(df>0?'higher':'lower'),s:df>0?'Most of it sits at '+top.m+'. Decide that plate before you sit down.':'Most of the gap is '+top.m+'. Eat it as you do on a weekday.',
      viz:{type:'bars',unit:'kcal',bars:W.map(x=>({l:D3[x.i],v:r0(x.v||0),on:x.i>=5}))},act:{l:'Calories over time',a:'trends:ate'},w:clamp(.35+Math.abs(df)/700,0,.85)};
  },
  range(){
    const ks=logged(24).slice(0,14),T=E.T();if(ks.length<8||T.camp)return;   /* a camp week has its own range: the days before it are not judged by it */
    const st=k=>{const v=E.totals(day(k)).k;return v<T.lo?'lo':v>T.hi?'hi':'in'},n={lo:0,hi:0,in:0};ks.forEach(k=>n[st(k)]++);
    const viz={type:'days',days:dots(ks,k=>st(k)),key:[['in','In range'],['lo','Under'],['hi','Over']]},N=ks.length;
    if(n.in>=N*.6)return{k:'food',tone:'good',t:n.in+' of your last '+N+' logged days landed in range',s:'Nothing to change here. Repeat it.',viz:viz,act:{l:'Open energy',a:'energy'},w:.42};
    if(n.lo>=n.hi)return{k:'food',tone:'fix',t:'You ate under your range on '+n.lo+' of '+N+' days',s:'Reach '+fmt(T.lo)+' kcal on training days. The lifts need the fuel.',viz:viz,act:{l:'Open energy',a:'energy'},w:clamp(.35+.6*n.lo/N,0,.9)};
    const over=ks.filter(k=>st(k)==='hi'),c={};over.forEach(k=>{const seen={};day(k).items.forEach(i=>{const f=E.food(i.name);if(f&&(f.out||f.sugar)&&!seen[i.name]){seen[i.name]=1;c[i.name]=(c[i.name]||0)+1}})});
    const x=Object.keys(c).sort((a,b)=>c[b]-c[a])[0];
    return{k:'food',tone:'fix',t:'You went over your range on '+n.hi+' of '+N+' days',s:x&&c[x]>1?short(x)+' was in '+c[x]+' of them. Log it before you eat it and plan around it.':'Log dinner before you eat it, then adjust the plate.',viz:viz,act:{l:'Open energy',a:'energy'},w:clamp(.35+.6*n.hi/N,0,.9)};
  },
  extra(){
    const e=eaten(28),x=e.list.filter(o=>o.extra).sort((a,b)=>b.k-a.k);if(e.days<14||!x.length)return;
    const t=x[0],weeks=4;if(t.n<4||t.k<900)return;
    const save=r0(t.k/weeks/2/10)*10,nm=short(t.name);
    const tip=/parotta/i.test(nm)?'Two chapati in its place save '+Math.max(0,r0(t.k/t.n-(E.food('Chapati')?E.food('Chapati').kcal*2:200)))+' kcal each time.':/soft drink|cola|coke|pepsi|sprite|fanta|thums/i.test(nm)?'The zero version saves all of it.':/juice/i.test(nm)?'The whole fruit has half of that and keeps the fibre.':/tea|coffee|chai/i.test(nm)?'Without sugar it is about half.':under()?'It fits your range. Put a protein plate beside it.':'Skipping every second one keeps '+fmt(save)+' kcal a week for real plates.';
    return{k:'food',tone:'info',t:nm+': '+t.n+' times, '+fmt(r0(t.k/10)*10)+' kcal in four weeks',s:tip,
      viz:{type:'rows',unit:'kcal',rows:x.slice(0,4).map((o,i)=>({l:short(o.name),v:r0(o.k),on:!i,n:o.n+'\u00D7'}))},act:{l:'Open energy',a:'energy'},w:clamp(.3+t.k/9000,0,.7)*(under()?.7:1)};
  },
  buy(){
    const e=eaten(42),x=e.list.filter(o=>o.n>=3&&o.f.p>=3&&o.f.p100/Math.max(1,o.f.k100)>.06&&!o.extra).map(o=>({name:o.name,v:o.f.p100/Math.max(1,o.f.k100)*100,n:o.n})).sort((a,b)=>b.v-a.v).slice(0,4);if(x.length<3)return;
    return{k:'protein',tone:'info',t:short(x[0].name)+' is your best protein buy',s:r0(x[0].v)+' g for every 100 kcal. When a day runs short, start there.',
      viz:{type:'rows',unit:'g per 100 kcal',rows:x.map((o,i)=>({l:short(o.name),v:r1(o.v),on:!i}))},act:{l:'Add food',a:'addFood'},w:.44};
  },
  snack(){
    const ks=logged(21);if(ks.length<10)return;
    const a=sum(ks.map(k=>mealSum(day(k),'snack').k)),t=sum(ks.map(k=>E.totals(day(k)).k)),pr=sum(ks.map(k=>mealSum(day(k),'snack').p)),x=a/t;if(x<.2)return;
    return{k:'food',tone:'fix',t:'Snacks are '+pct(x)+' of your calories',s:'They bring '+r0(pr/ks.length)+' g of protein a day. Trade one for roasted chana or an egg.',
      viz:{type:'rows',unit:'kcal a day',rows:MEALS.concat('snack').map(m=>({l:cap(m),v:r0(sum(ks.map(k=>mealSum(day(k),m).k))/ks.length),on:m==='snack'}))},act:{l:'Open energy',a:'energy'},w:clamp(.3+x,0,.8)};
  },
  nutrient(){
    const l=E.healthNutrients(7).filter(x=>x.kind==='min');if(!l.length||l[0].pw==null||l[0].pw>=.7||logged(7).length<3)return;
    const x=l[0],fx=E.fixFoods(x.k,8).filter(o=>!POWDER.test(o.name)),m=fx.find(o=>o.mess&&o.pct>=15)||fx[0];
    const how=!m?'':m.mess?'Today\u2019s menu has '+short(m.name).toLowerCase()+', good for '+Math.min(100,m.pct)+'% of a day.':'One serving of '+short(m.name).toLowerCase()+(m.pct>=95?' covers a whole day.':' brings '+m.pct+'% of a day.');
    return{k:'health',tone:'fix',v:x.k,t:x.name+' is at '+pct(x.pw)+' this week',s:how,viz:{type:'rows',unit:'%',max:100,rows:l.slice(0,5).map((o,i)=>({l:o.name,v:r0(o.pw*100),on:!i}))},act:{l:'Open nutrients',a:'tab:health'},w:clamp(.42+.4*(1-x.pw),0,.8)};
  },
  fruit(){
    const ks=logged(24).slice(0,14);if(ks.length<8)return;
    const has=k=>day(k).items.some(i=>FRUIT.test(i.name)&&!NOFRUIT.test(i.name)),n=ks.filter(has).length;if(n>ks.length*.6)return;
    const g=E.food('Guava'),r=(HS.RDA||[]).find(q=>q.k==='vc'),vc=g&&r?g.n[HS.NUT_IX.vc]*g.ug/100/r.v:0;
    return{k:'health',tone:'fix',t:'Fruit on '+n+' of your last '+ks.length+' days',s:vc>=.95?'One guava covers a whole day of vitamin C.':'One banana after lunch fixes the potassium and the fibre too.',
      viz:{type:'days',days:dots(ks,k=>has(k)?'in':'no'),key:[['in','Fruit'],['no','None']]},act:{l:'Add food',a:'addFood'},w:clamp(.3+.35*(1-n/ks.length),0,.62)};
  },
  nolog(){
    const ks=finished(14);if(ks.length<10)return;
    const got=(k,m)=>{const d=day(k);return!!(d.done&&d.done[m])||!!(d.skip&&d.skip[m])||(d.items||[]).some(i=>i.meal===m)},c=MEALS.map(m=>({m:m,v:ks.filter(k=>!got(k,m)).length})),x=hi(c),tot=sum(c.map(q=>q.v));
    if(x.v<3||tot<5)return;
    return{k:'food',tone:'fix',t:cap(x.m)+' went unlogged on '+x.v+' of '+ks.length+' days',s:'The mess plate logs it in one tap, even the morning after.',
      viz:{type:'grid',cols:ks.slice().reverse().map(k=>D3[E.dowOf(k)].charAt(0)),rows:MEALS.map(m=>({l:cap(m),v:ks.slice().reverse().map(k=>got(k,m)?1:0)}))},act:{l:'Log a meal',a:'addFood'},w:clamp(.3+tot/40,0,.72)};
  },
  salt(){
    const w=E.realWeights(),j=HS.NUT_IX.na,xs=logged(120).map(k=>({na:sum(day(k).items.map(i=>{const f=E.food(i.name);return f&&f.n?(f.n[j]||0)*i.g/100:0})),d:w[k]!=null&&w[addDays(k,1)]!=null?w[addDays(k,1)]-w[k]:null})).filter(x=>x.d!=null);if(xs.length<24)return;
    const c=xs.map(x=>x.na).sort((a,b)=>a-b)[Math.floor(xs.length*.67)],a=xs.filter(x=>x.na>=c).map(x=>x.d),b=xs.filter(x=>x.na<c).map(x=>x.d),df=real(a,b,.15);if(df==null||df<0)return;
    return{k:'scale',tone:'info',t:'A salty day adds '+r1(df)+' kg the next morning',s:'It is water and it leaves again in two days. Drink as usual and carry on.',
      viz:{type:'pair',unit:'kg',a:{l:'After a salty day',v:r1(mean(a)),t:sgn(mean(a))},b:{l:'After the others',v:r1(mean(b)),t:sgn(mean(b))}},act:{l:'Open the journey',a:'tab:path'},w:.5};
  },
  fuelday(){
    const ks=logged(42),tr=ks.filter(k=>day(k).workout==='done'),g=k=>{const e=E.energyDay(day(k),k);return e&&e.net!=null?-e.net:null},a=tr.map(g).filter(x=>x!=null),b=ks.filter(k=>day(k).workout!=='done').map(g).filter(x=>x!=null);
    if(a.length<6||b.length<4)return;const x=mean(a);if(x<800)return;
    return{k:'food',tone:'fix',t:'Training days end '+fmt(r0(x/10)*10)+' kcal under what you burn',s:'Rice or chapati with your protein after the lifts. Your range has the room.',
      viz:{type:'pair',unit:'kcal',a:{l:'Training days',v:r0(x),t:fmt(x)},b:{l:'Other days',v:r0(Math.max(0,mean(b))),t:fmt(Math.max(0,mean(b)))}},act:{l:'Open energy',a:'energy'},w:clamp(.3+x/2500,0,.78)};
  },
  /* ======================== water and sleep ======================== */
  water(){
    const ks=finished(14),T=E.cfg().water;if(ks.length<10)return;const n=ks.filter(k=>day(k).waterHit).length,u=E.usualTime('water');
    const viz={type:'bars',unit:'L',goal:T/1000,dense:true,bars:ks.slice().reverse().map(k=>({l:D3[E.dowOf(k)].charAt(0),v:r1((day(k).water||0)/1000),on:!!day(k).waterHit}))};
    if(n>=ks.length*.85)return{k:'water',tone:'good',t:'Water on '+n+' of the last '+ks.length+' days',s:'This one runs by itself now.',viz:viz,act:{l:'Water over time',a:'trends:water'},w:.3};
    return{k:'water',tone:'fix',t:'Water landed on '+n+' of '+ks.length+' days',s:u?'On the days it lands you are done by '+E.clock(u.min)+'. Start the first bottle at breakfast.':'One bottle before lunch and one before dinner closes it.',viz:viz,act:{l:'Add 250 ml',a:'water'},w:clamp(.34+.5*(1-n/ks.length),0,.8)};
  },
  sleepavg(){
    const v=[];for(let i=0;i<7;i++){const k=addDays(dkey(),-i),h=E.sleepOf(k).h;if(h!=null)v.push({k:k,h:h})}if(v.length<4)return;
    const a=mean(v.map(x=>x.h)),short_=E.SLEEP_NEED-a,viz={type:'bars',unit:'h',goal:E.SLEEP_NEED,bars:v.slice().reverse().map(x=>({l:D3[E.dowOf(x.k)],v:x.h,on:x.h>=E.SLEEP_NEED-.25}))};
    if(short_<.35)return{k:'sleep',tone:'good',t:'You sleep '+r1(a)+' hours a night this week',s:'That is what holds your recovery up.',viz:viz,act:{l:'Sleep over time',a:'trends:sleep'},w:.4};
    const t=E.tonight();
    return{k:'sleep',tone:'fix',t:'You are '+r0(short_*60/5)*5+' minutes of sleep short a night',s:'In bed by '+E.clock(t.bed)+' tonight starts paying it back.',viz:viz,act:{l:'See tonight',a:'ahead'},w:clamp(.5+short_/4,0,.95)};
  },
  sleepgap(){
    const ks=finished(7);if(ks.length<6)return;const n=ks.filter(k=>E.sleepOf(k).h==null).length;if(n<4)return;
    return{k:'sleep',tone:'fix',t:'Sleep is missing on '+n+' of the last '+ks.length+' mornings',s:'It sits in the check-in, right under the scale. Recovery only counts with it.',viz:{type:'days',days:dots(ks,k=>E.sleepOf(k).h==null?'no':'in'),key:[['in','Logged'],['no','Missing']]},act:{l:'Check in',a:'node:weigh'},w:clamp(.3+n/16,0,.72)};
  },
  /* ======================== moving and training ======================== */
  walk(){
    const g=E.gateAhead(),a=E.weightAhead();if(!g||!a||!a.losing||a.perWeek<-.7)return;const x=g.boss||g.goal;if(!x||x.days<14)return;
    const kc=E.actKcal(30,'walk','normal'),per=kc/7700*.75,now=x.days,then=Math.max(1,r0(now*(-a.perDay)/(-a.perDay+per))),d=now-then;if(d<3)return;
    return{k:'move',tone:'info',t:'A 30 minute walk a day reaches '+x.kg+' kg '+d+' days sooner',s:cap(E.sayDate({days:then,k:addDays(dkey(),then)}))+' instead of '+E.sayDate(x)+'.',
      viz:{type:'pair',unit:'days',low:true,a:{l:'With the walk',v:then,t:then+' days'},b:{l:'As it is now',v:now,t:now+' days'}},act:{l:'Add a walk',a:'activity'},w:clamp(.42+d/60,0,.76)};
  },
  stepday(){
    const ks=finished(70).filter(k=>steps(day(k))>500),fs=k=>steps(day(k)),W=byDow(ks,fs);if(W.some(x=>x.c<3))return;const a=lo(W),b=hi(W),m=mean(W.map(x=>x.v));if(b.v-a.v<.22*m||!dowReal(ks,fs,E.dowSpread(3)))return;
    return{k:'move',tone:'info',dow:a.i,vs:['Steps',a.v,mean(W.filter(x=>x!==a).map(x=>x.v))],t:b.n+' is your walking day, '+a.n+' the stillest',s:fmt(r0(b.v/100)*100)+' steps against '+fmt(r0(a.v/100)*100)+'. A walk after '+a.n+'\u2019s dinner evens it out.',
      viz:{type:'bars',unit:'steps',bars:W.map(x=>({l:D3[x.i],v:r0(x.v),t:r1(x.v/1000)+'k',on:x.i===b.i||x.i===a.i}))},act:{l:'Steps over time',a:'trends:steps'},w:clamp(.28+(b.v-a.v)/m*.6,0,.66)};
  },
  steprec(){
    const ks=finished(400).filter(k=>steps(day(k))>0);if(ks.length<14)return;const b=ks.reduce((x,k)=>steps(day(k))>steps(day(x))?k:x);if(E.daysBetween(b,dkey())>3)return;
    return{k:'move',tone:'good',v:b,t:fmt(steps(day(b)))+' steps on '+DOW[E.dowOf(b)]+'. Your most ever',s:'Keep today easy and let the legs catch up.',viz:{type:'bars',unit:'steps',dense:true,bars:ks.slice(0,14).reverse().map(k=>({l:D3[E.dowOf(k)].charAt(0),v:steps(day(k)),t:r1(steps(day(k))/1000)+'k',on:k===b}))},act:{l:'Steps over time',a:'trends:steps'},w:.86};
  },
  due(){
    const d=E.day(),p=d.sess||E.planFor();if(p==='Rest'||d.workout)return;
    const ks=finished(35),last=ks.find(k=>day(k).workout==='done'&&E.sessionOf(k)===p);if(!last)return;const n=E.daysBetween(last,dkey());if(n<6)return;
    const l=(E.sessionPicks(p)||[]).map(id=>HS.LIFT_BY_ID[id]).filter(Boolean)[0];
    return{k:'train',tone:'fix',v:p,t:p+' was '+n+' days ago',s:'It is up today.'+(l?' Start with '+l.n.toLowerCase()+' and the rest follows.':''),viz:strip(28),act:{l:'Open '+p,a:'node:gym'},w:clamp(.5+n/40,0,.9)};
  },
  perweek(){
    const wk=i=>{let n=0,c=0;for(let j=1;j<=7;j++){const k=addDays(dkey(),-7*i-j);if(k<S().start)continue;c++;if(day(k)&&day(k).workout==='done')n++}return c>=5?n:null},v=[];for(let i=0;i<8;i++)v.push(wk(i));
    const a=v.slice(0,4).filter(x=>x!=null),b=v.slice(4).filter(x=>x!=null);if(a.length<4||b.length<2)return;const ma=mean(a),mb=mean(b);if(Math.abs(ma-mb)<.7)return;const up=ma>mb;
    return{k:'train',tone:up?'good':'fix',t:r1(ma)+' sessions a week this month, '+r1(mb)+' before',s:up?'That is where the strength comes from. Hold it.':E.planFor()==='Rest'?'The next session is one good week away from the old pace.':E.planFor()+' is up next. One session brings the pace back.',
      viz:{type:'bars',unit:'sessions',bars:v.filter(x=>x!=null).reverse().map((x,i,l)=>({l:i===l.length-1?'Now':i===l.length-2?'Last':'',v:x,on:i>=l.length-4}))},act:{l:'Open the journey',a:'tab:path'},w:clamp(.4+Math.abs(ma-mb)/6,0,.8)};
  },
  trainday(){
    const ks=finished(84).filter(k=>{const d=day(k),w=d.workout;return w==='done'||w==='lazy'||(!w&&E.planFor(k)!=='Rest')});if(ks.length<24)return;
    const W=byDow(ks,k=>day(k).workout==='done'?1:0),base=mean(ks.map(k=>day(k).workout==='done'?1:0)),c=W.filter(x=>x.c>=5);if(c.length<4)return;const a=lo(c);if(a.v>base-.22||!dowReal(ks,k=>day(k).workout==='done'?1:0,E.dowLow(5,0)))return;
    const u=E.usualTime('gym');
    return{k:'train',tone:'fix',dow:a.i,vs:['Sessions',a.v,mean(ks.filter(k=>E.dowOf(k)!==a.i).map(k=>day(k).workout==='done'?1:0))],t:a.n+' loses the session: '+r0(a.v*a.c)+' of '+a.c+' done',s:'Put it before '+(u&&u.min<720?'breakfast':'lunch')+' on '+a.n+'s, while nothing else wants the time.',viz:{type:'bars',unit:'%',max:100,bars:W.map(x=>({l:D3[x.i],v:r0((x.v||0)*100),t:x.c?r0((x.v||0)*x.c)+'/'+x.c:'',on:x.i===a.i}))},act:{l:'Reminder times',a:'set_:remind'},w:clamp(.42+(base-a.v),0,.85)};
  },
  load(){
    const l=E.load();if(!l||(l.ratio<=1.35&&l.ratio>=.72))return;const up=l.ratio>1;
    const wk=[0,1,2,3].map(i=>{const v=[];for(let j=1;j<=7;j++){const d=day(addDays(dkey(),-7*i-j)),e=d?E.energyDay(d,addDays(dkey(),-7*i-j)):null;if(e&&e.act>0)v.push(e.act)}return r0(mean(v)||0)}).reverse();
    return{k:'move',tone:up?'fix':'info',t:up?'This week is '+pct(l.ratio-1)+' harder than your month':'A light week: '+pct(1-l.ratio)+' under your month',s:up?'Two easy days now keep the next session strong.':'There is room for one more walk or a game.',
      viz:{type:'bars',unit:'kcal a day',bars:wk.map((x,i)=>({l:i===3?'This week':i===2?'Last':'',v:x,on:i===3}))},act:{l:'Strain over time',a:'trends:strain'},w:clamp(.45+Math.abs(l.ratio-1)*.6,0,.88)};
  },
  /* ======================== the scale ======================== */
  pace(){
    const a=E.weightAhead(),t0=E.trendAt(dkey()),t4=E.trendAt(addDays(dkey(),-28)),s=S();if(!a||E.daysBetween(s.start,dkey())<28)return;const d=t4-t0;if(d<.3)return;
    const g=E.gateAhead(),has8=E.daysBetween(s.start,dkey())>=56,b=has8?E.trendAt(addDays(dkey(),-56))-t4:null;
    return{k:'scale',tone:'good',t:r1(d)+' kg down in four weeks'+(b!=null&&b>.1?', '+r1(b)+' in the four before':''),s:g&&g.next?g.next.kg+' kg comes around '+g.next.say+' at this pace.':'The line keeps going the right way.',viz:scaleLine(56,true),act:{l:'Open the journey',a:'tab:path'},w:clamp(.42+d/5,0,.8)};
  },
  lowest(){
    const w=S().weights,ks=Object.keys(w).filter(k=>k<=dkey()).sort();if(ks.length<14)return;const m=Math.min.apply(null,ks.map(k=>w[k])),k=ks.find(x=>w[x]===m);if(E.daysBetween(k,dkey())>2)return;
    const n=E.nextGates().next;
    return{k:'scale',tone:'good',v:k,t:w[k].toFixed(1)+' kg. The lightest morning so far',s:n?'The trend is at '+r1(E.trend())+'. '+n.kg+' kg is the next gate.':'The trend is at '+r1(E.trend())+' and follows.',viz:scaleLine(42),act:{l:'Open the journey',a:'tab:path'},w:.9};
  },
  flat(){
    const p=E.plateau();if(!p.flat)return;
    return{k:'scale',tone:'fix',t:'The trend has stood still for two weeks',s:'Five quick questions show what is hiding the progress.',viz:scaleLine(42),act:{l:'Find out why',a:'energy'},w:.92};
  },
  swing(){
    const w=E.realWeights(),ks=Object.keys(w).filter(k=>k>addDays(dkey(),-42)).sort();if(ks.length<18)return;const v=[];for(let i=1;i<ks.length;i++)if(E.daysBetween(ks[i-1],ks[i])===1)v.push(Math.abs(w[ks[i]]-w[ks[i-1]]));if(v.length<12)return;
    const a=mean(v);if(a<.2)return;
    return{k:'scale',tone:'info',t:'One morning moves '+r1(a)+' kg. The trend moves '+Math.abs(r0((E.trendAt(addDays(dkey(),-14))-E.trend())/14*1000))+' g a day',s:'Read the line. A single morning is mostly water.',viz:scaleLine(42),act:{l:'Open the journey',a:'tab:path'},w:.36};
  },
  scaleday(){
    const w=E.realWeights(),ks=Object.keys(w).filter(k=>k>addDays(dkey(),-84)&&k<dkey()).sort();if(ks.length<35)return;
    const fw=k=>w[k]-E.trendFit(k),W=byDow(ks,fw);if(W.some(x=>x.c<5))return;const b=hi(W),a=lo(W);if(b.v-a.v<.28||!dowReal(ks,fw,E.dowSpread(5)))return;
    return{k:'scale',tone:'info',t:b.n+' mornings read '+r1(b.v-a.v)+' kg above '+a.n+'s',s:'Compare '+b.n+' with '+b.n+'. The difference in between is food and water.',viz:{type:'bars',unit:'kg',diff:true,bars:W.map(x=>({l:D3[x.i],v:Math.round(x.v*100)/100,t:sgn(x.v),on:x.i===b.i||x.i===a.i}))},act:{l:'Open the journey',a:'tab:path'},w:.46};
  },
  burn(){
    const m=E.tdee();if(!m.ready||m.suspect||m.conf==='Learning')return;const d=m.est-m.prior;if(Math.abs(d)<120)return;
    return{k:'food',tone:'info',t:'You burn '+fmt(m.est)+' kcal a day, '+fmt(Math.abs(d))+(d>0?' more':' less')+' than the textbook',s:d>0?'That is why the scale moves quicker than the plan.':'That is why the scale moves slower than the plan. A daily walk makes up for it.',viz:{type:'pair',unit:'kcal',a:{l:'Your own log',v:m.est,t:fmt(m.est)},b:{l:'Textbook',v:m.prior,t:fmt(m.prior)}},act:{l:'Open energy',a:'energy'},w:.52};
  },
  /* ======================== the streak and the six pillars ======================== */
  run(){
    const st=E.sparkStates(),n=st.n,best=Math.max.apply(null,[0].concat(Object.keys(st.breaks).map(k=>st.breaks[k])));if(n<7)return;
    const steps_=[7,14,21,30,45,60,75,100,150,200,300,365,500,730,1000],nx=steps_.find(x=>x>n)||n+100,pv=steps_.filter(x=>x<=n).pop()||0,left=nx-n;
    const rec=best>=5&&n>best&&n-best<=3,near=best>n&&best-n<=6;
    return{k:'streak',tone:'good',v:String(rec?'r':near?'n':nx),t:rec?n+' days. Your longest run so far':near?best-n+' days to your longest run':left<=5?left+(left===1?' day':' days')+' to a '+nx+' day streak':n+' days in a row',s:near?'The record is '+best+'. Light today and it moves.':left<=5?'Light today and it is '+(left-1?left-1+' to go.':'yours.'):'Next stop: '+nx+'.',
      viz:{type:'ring',v:(n-pv)/(nx-pv),big:String(n),small:'of '+nx},act:{l:'Open the streak',a:'streaks'},w:rec?.88:near?.8:left<=5?.62:.26};
  },
  slip(){
    const o=E.weekdayOdds();if(!o||!o.weak)return;const x=o.weak;
    const ot=o.days.filter(q=>q.i!==x.i);
    return{k:'streak',tone:'fix',dow:x.i,vs:['Lit days',x.lit/x.n,sum(ot.map(q=>q.lit))/Math.max(1,sum(ot.map(q=>q.n)))],t:x.name+' is the day that slips',s:'Lit '+x.lit+' of '+x.n+'. Check in and log breakfast before noon and it is half won.',viz:{type:'bars',unit:'%',max:100,bars:o.days.map(q=>({l:D3[q.i],v:q.n?r0(q.lit/q.n*100):0,on:q.i===x.i}))},act:{l:'Open the streak',a:'streaks'},w:clamp(.45+(o.base-x.p)*1.1,0,.88)};
  },
  bounce(){
    const st=E.sparkStates().map,ks=Object.keys(st).sort();let n=0,ok=0;ks.forEach(k=>{if(st[k]!=='free'&&st[k]!=='miss')return;const q=st[addDays(k,1)];if(!q||q==='open')return;n++;if(q==='lit'||q==='safe')ok++});if(n<4||ok/n<.6)return;
    return{k:'streak',tone:'good',t:'After a slip you come straight back: '+ok+' of '+n+' times',s:'One bad day has rarely become two. That is the whole skill.',viz:{type:'ring',v:ok/n,big:pct(ok/n).replace('%',''),unit:'%',small:'next day lit'},act:{l:'Open the streak',a:'streaks'},w:.46};
  },
  pillar(){
    const ks=finished(28);if(ks.length<14)return;const c={};E.PILLAR_IDS.forEach(i=>{c[i]=0});ks.forEach(k=>E.pillarsFor(k).forEach(p=>{if(p.met)c[p.id]++}));
    const N=ks.length,L={check:['Check-in','Ten seconds in the morning, before the phone does anything else.','node:weigh'],fuel:['Fuel','Two logged meals light it. The mess plate is one tap.','addFood'],protein:['Protein','Put the protein on the plate first, then the rest.','addFood'],move:['Move','The session, or on a rest day a walk.','node:gym'],rehab:['Rehab','The daily block takes about 8 minutes. Do it before you leave the gym.','node:rehab'],water:['Water','A bottle on the desk does most of it.','water']};
    const x=E.PILLAR_IDS.slice().sort((a,b)=>c[a]-c[b])[0];if(c[x]>N*.62)return;
    return{k:x==='rehab'?'body':'streak',tone:'fix',v:x,t:L[x][0]+' lights least: '+c[x]+' of '+N+' days',s:L[x][1],viz:{type:'rows',unit:'days',max:N,rows:E.PILLAR_IDS.slice().sort((a,b)=>c[b]-c[a]).map(i=>({l:L[i][0],v:c[i],on:i===x}))},act:{l:x==='rehab'?'Start the daily block':'Open today',a:x==='rehab'?'cooldown:quick':L[x][2]},w:clamp(.46+.45*(1-c[x]/N),0,.92)};
  },
  bestweek(){
    const wk=i=>{let n=0,c=0;for(let j=1;j<=7;j++){const k=addDays(dkey(),-7*i-j);if(k<S().start)return null;c+=E.pillarsMet(k)}return c},v=[];for(let i=0;i<12;i++){const x=wk(i);if(x==null)break;v.push(x)}if(v.length<4)return;
    const b=Math.max.apply(null,v.slice(1));if(v[0]<=b)return;
    return{k:'streak',tone:'good',v:String(v[0]),t:'Your best week so far: '+v[0]+' of 42 pillars',s:'The old best was '+b+'. This is the new normal to beat.',viz:{type:'bars',unit:'pillars',bars:v.slice(0,8).reverse().map((x,i,l)=>({l:i===l.length-1?'Now':'',v:x,on:i===l.length-1}))},act:{l:'Open the week',a:'report'},w:.84};
  },
  unlock(){
    const x=E.nextUnlocks(1)[0];if(!x||x.p.pct<.75)return;
    return{k:'streak',tone:'good',v:x.it.id,t:x.it.name+' is '+pct(x.p.pct)+' unlocked',s:x.p.text+' unlocks it. You are at '+fmt(x.p.have)+'.',viz:{type:'ring',v:x.p.pct,big:String(r0(x.p.pct*100)),unit:'%',small:'unlocked'},act:{l:'Open the hunter',a:'tab:armory'},w:.4+.3*x.p.pct-.1};
  },
  /* ======================== joints ======================== */
  pain(){
    const xs=finished(90).filter(k=>E.checkedIn(day(k).reh)).map(k=>({k:k,kn:+day(k).reh.knee||0,b:+day(k).reh.back||0})).reverse();if(xs.length<8)return;
    const j=mean(xs.map(x=>x.kn))>=mean(xs.map(x=>x.b))?'kn':'b',nm=j==='kn'?'knee':'lower back',n=Math.max(3,Math.floor(xs.length/3)),a=mean(xs.slice(0,n).map(x=>x[j])),b=mean(xs.slice(-n).map(x=>x[j]));if(Math.abs(a-b)<.8)return;
    const viz={type:'line',unit:'of 10',min:0,max:10,pts:xs.map(x=>x[j]),l:[xs[0].k,xs[xs.length-1].k]};
    return b<a?{k:'body',tone:'good',t:'Your '+nm+' reads '+r1(b)+' now, '+r1(a)+' at the start',s:'Whatever you are doing after the lifts, keep doing it.',viz:viz,act:{l:'Open rehab',a:'node:rehab'},w:.8}
      :{k:'body',tone:'fix',t:'Your '+nm+' reads higher lately: '+r1(b)+', was '+r1(a),s:'Keep the loads where they are and do the daily block first.',viz:viz,act:{l:'Open rehab',a:'node:rehab'},w:.93};
  },
  painoff(){
    const ks=finished(60),k=ks.find(x=>E.checkedIn(day(x).reh)),n=k?E.daysBetween(k,dkey()):null,tr=ks.slice(0,n==null?14:Math.max(0,n-1)).filter(x=>day(x).workout==='done').length;if(E.checkedIn(E.day().reh)||tr<2)return;
    return{k:'body',tone:'fix',t:n==null?'No pain check yet, '+tr+' sessions in':'Last pain check was '+n+' days ago',s:'Two sliders after the lifts. They decide what the next session may load.',viz:strip(14,x=>E.checkedIn(day(x).reh)),act:{l:'Do the check',a:'painCheck'},w:clamp(.4+tr*.05,0,.72)};
  },
  ankle(){
    const c=E.mobChecks().filter(x=>x.al!=null&&x.ar!=null);if(c.length<2)return;const a=c[0],b=c[c.length-1],dl=b.al-a.al,dr=b.ar-a.ar,L=dl>=dr,d=L?dl:dr;if(d<.5)return;
    return{k:'body',tone:'good',v:b.k,t:(L?'Left':'Right')+' ankle: '+(L?a.al:a.ar)+' to '+(L?b.al:b.ar)+' cm',s:'Deeper, calmer squats come from here. Keep the wall rocks on Legs day.',viz:{type:'line',unit:'cm',min:0,pts:c.map(x=>L?x.al:x.ar),l:[a.k,b.k]},act:{l:'Open mobility',a:'mob:after'},w:.76};
  },
  mobcheck(){
    if(!E.mobCheckDue())return;const c=E.mobChecks(),first=!c.length;if(E.mobHold().all)return;
    return{k:'body',tone:'info',v:first?'first':c[c.length-1].k,t:first?'Two minutes to find your tightest joint':'Time to measure your joints again',s:'Ankles, hips, shoulders. The tight one goes first in your mobility.',viz:{type:'fig',figs:['m_anklerock','m_wallarms','m_thomas']},act:{l:'Start the check',a:'mobCheck'},w:first?.5:.56};
  },
  mobweek(){
    const m=E.mobMinutes(7);if(m<E.MOB_GOAL)return;
    return{k:'body',tone:'good',t:m+' minutes of mobility this week',s:'Ten a week is what moves the needle. The rest is a bonus.',viz:{type:'ring',v:Math.min(1,m/E.MOB_GOAL),big:String(m),small:'of '+E.MOB_GOAL+' min'},act:{l:'Open mobility',a:'mob:after'},w:.5};
  },
  rhr(){
    const xs=finished(60).filter(k=>day(k).hRhr>30&&day(k).hRhr<130).map(k=>({k:k,v:day(k).hRhr})).reverse();if(xs.length<14)return;const a=mean(xs.slice(0,7).map(x=>x.v)),b=mean(xs.slice(-7).map(x=>x.v)),d=a-b;if(Math.abs(d)<2)return;
    return{k:'move',tone:d>0?'good':'info',t:'Resting heart rate '+r0(b)+', it was '+r0(a),s:d>0?'A fitter heart needs fewer beats. The walks are doing that.':'It often rises after short nights or a hard week. An early night helps.',viz:{type:'line',unit:'bpm',pts:xs.map(x=>x.v),l:[xs[0].k,xs[xs.length-1].k]},act:{l:'Recovery over time',a:'trends:recovery'},w:.7};
  },
  /* ======================== what goes together ======================== */
  links(){
    const go={bf:['Open breakfast','node:breakfast'],water:['Add 250 ml','water'],steps:['Add a walk','activity'],train:['Open training','node:gym'],out:['Open energy','energy'],sleep7:['See tonight','ahead'],sport:['Add a game','activity'],weekend:['What works for you','trends:works']};
    return E.works().map(x=>{const f=x.rate?v=>pct(v):x.y==='kcal'?v=>fmt(r0(v/10)*10):x.y==='scale'?sgn:v=>r1(v)+' h',g=go[x.x]||go.weekend;
      return{id:'w-'+x.id,k:x.y==='kcal'||x.x==='out'?'food':x.y==='protein'?'protein':x.y==='water'?'water':x.y==='train'?'train':x.y==='sleep'?'sleep':x.y==='scale'?'scale':'streak',tone:'info',t:x.h,s:x.t,
        viz:{type:'pair',unit:x.rate?'%':x.y==='kcal'?'kcal':x.y==='scale'?'kg':'h',a:{l:x.yes,v:x.rate?r0(x.a*100):x.a,t:f(x.a)},b:{l:x.no,v:x.rate?r0(x.b*100):x.b,t:f(x.b)}},act:{l:g[0],a:g[1]},w:clamp(.4+x.size*.7,0,.84)}});
  }
};
/* ======================== right now ======================== */
const NOW={
  menu(){
    const m=E.nowMin(),d=E.day(),open=MEALS.filter(x=>!(d.done&&d.done[x])&&!(d.skip&&d.skip[x])&&m<({breakfast:600,lunch:870,dinner:1290})[x]);if(open.length<2)return;
    const P=MEALS.map(x=>({m:x,v:r0(sum(E.messPlate(x).map(q=>E.nut(E.food(q.name),q.g).p)))})),c=P.filter(x=>open.indexOf(x.m)>=0&&x.v>0);if(c.length<2)return;const b=hi(c),a=lo(c);if(b.v<12||b.v<a.v*1.25)return;
    return{k:'protein',tone:'info',v:b.m,t:cap(b.m)+' is the protein plate today: '+b.v+' g',s:'The plate has '+E.messPlate(b.m).map(q=>({n:q.name,p:E.nut(E.food(q.name),q.g).p})).sort((x,y)=>y.p-x.p).slice(0,2).map(q=>short(q.n).toLowerCase()).join(' and ')+'. Worth being there for.',viz:{type:'bars',unit:'g',bars:P.map(x=>({l:cap(x.m),v:x.v,on:x.m===b.m}))},act:{l:'Open '+b.m,a:'node:'+b.m},w:.54};
  },
  night(){
    if(E.nowMin()<1200)return;const t=E.tonight(),x=E.tomorrow();if(x.plan.v==null)return;   /* the recovery forecast is not trusted now */
    return{k:'sleep',tone:'info',v:dkey(),t:'In bed by '+E.clock(t.bed)+' for '+x.plan.v+'% tomorrow',s:x.sess==='Rest'?'Tomorrow is a rest day. Use the night.':'Tomorrow is '+x.sess+'. The night decides how it feels.',viz:{type:'bars',unit:'%',max:100,bars:x.what.map(w=>({l:w.h+' h',v:w.v,on:w.h===Math.round(t.need)}))},act:{l:'See what is ahead',a:'ahead'},w:.95};
  }
};
const sgn=x=>(x>0?'+':x<0?'\u2212':'')+Math.abs(x).toFixed(1);
/* the last n days as a strip: a letter for each session, a dot for the rest, or a tick where f says so */
function strip(n,f){
  const ks=[];for(let i=n;i>=1;i--)ks.push(addDays(dkey(),-i));
  return{type:'strip',days:ks.map(k=>{const d=day(k),done=d&&d.workout==='done';return{k:k,dow:E.dowOf(k),s:done?(E.sessionOf(k)||'').charAt(0):'',on:f?!!(d&&f(k)):done,off:!!d&&(d.workout==='pain'||d.workout==='pass')}})};
}
/* the mornings as dots, the trend as a line, and with ahead the dotted course to the next gate */
function scaleLine(n,ahead){
  const w=S().weights,ks=[];for(let i=n;i>=0;i--){const k=addDays(dkey(),-i);if(k>=S().start)ks.push(k)}
  const o={type:'line',unit:'kg',tight:true,pts:ks.map(k=>E.trendAt(k)),raw:ks.map(k=>w[k]!=null?w[k]:null),l:[ks[0],ks[ks.length-1]]};
  if(ahead){const g=E.gateAhead(),a=E.weightAhead();if(g&&g.next&&a&&g.next.days<=45){o.next={days:g.next.days,kg:g.next.kg,k:g.next.k}}}
  return o;
}

/* ======================== picking what to show ======================== */
const store=()=>{const s=S();if(!s.coach||typeof s.coach!=='object')s.coach={seen:{},off:{}};return s.coach};
/* the finished days change rarely, so the long sums are done once and kept until one of them does (a late sync, a meal added to yesterday) */
let memo=null;
function sig(){
  const s=S();let h=dkey()+'|'+s.start+'|'+Object.keys(s.weights).length+'|'+(s.weights[dkey()]||'')+'|'+E.cfg().kcal+'|'+E.cfg().protein+'|'+E.cfg().water+'|'+E.sparkGoal()+'|'+(s.mob&&s.mob.checks?s.mob.checks.length:0);
  for(let i=0;i<=4;i++){const d=s.days[addDays(dkey(),-i)];if(d)h+='|'+(i?(d.items||[]).length+','+(d.water||0)+','+steps(d)+','+(d.hAct||0):'')+','+d.workout+','+d.sleep+','+d.hSleep+','+(d.reh?d.reh.knee+'/'+d.reh.back+'/'+!!d.reh.done+!!d.reh.checked:'')}
  return h;
}
const run=(set,out)=>{Object.keys(set).forEach(id=>{let r=null;try{r=set[id]()}catch(e){if(HS.TEST)throw e}[].concat(r||[]).forEach(c=>{if(!c.id)c.id=id;if(c.t&&c.w>0)out.push(c)})});return out};
/* several findings about the same weekday are one finding: the day itself. The pieces step aside for it */
function root(l){
  const by={};l.forEach(c=>{if(c.dow!=null&&c.vs&&c.vs[2]>0)(by[c.dow]=by[c.dow]||[]).push(c)});
  const d=Object.keys(by).sort((a,b)=>by[b].length-by[a].length)[0];if(d==null||by[d].length<2)return l;
  const g=by[d].sort((a,b)=>a.vs[1]/a.vs[2]-b.vs[1]/b.vs[2]),nm=DOW[+d],w=g.map(c=>c.vs[0].toLowerCase()),many=w.length>2,ids=g.map(c=>c.id),we=+d>=5;
  const card={id:'weekday',v:d,k:'streak',tone:'fix',t:nm+' is where the week leaks',s:cap(w.length>1?w.slice(0,-1).join(', ')+' and '+w[w.length-1]:w[0])+(many?' all dip. ':' both dip. ')+(ids.indexOf('trainday')>=0?'Train before lunch and the rest follows.':'Check in and log breakfast before noon and it is half won.'),
    viz:{type:'rows',unit:'%',max:100,goal:100,note:nm+' against your other days',rows:g.map((c,i)=>({l:c.vs[0],v:Math.min(100,r0(c.vs[1]/c.vs[2]*100)),on:!i}))},act:{l:'Open the streak',a:'streaks'},w:clamp(.6+.09*g.length,0,.93)};
  return[card].concat(l.filter(c=>ids.indexOf(c.id)<0&&!(we&&/^w-weekend/.test(c.id))));
}
function base(){const g=sig();if(memo&&memo.g===g&&memo.s===S())return memo.v;const v=root(run(DET,[]));memo={g:g,s:S(),v:v};return v}
/* have the long sums been done for the log as it is now: a screen that must not wait asks this first */
E.insightsReady=()=>!!(memo&&memo.s===S()&&memo.g===sig());
/* something seen yesterday steps back, and comes back when its number has changed or two weeks have passed */
function fresh(c){
  const o=store().seen[c.id];if(!o)return 1;
  const last=o.k===dkey()?o.p:o.k;if(!last)return 1;
  const d=E.daysBetween(last,dkey());if(c.v!=null&&o.v!==undefined&&o.k!==dkey()&&String(o.v)!==String(c.v))return .95;
  return d<=1?.3:d<=3?.45:d<=7?.65:d<=14?.85:1;
}
/* a finding about one weekday belongs to that day and the evening before it; about one meal, to the hours before that meal */
function timely(c){
  if(c.dow!=null||c.id==='weekday'){const x=+(c.dow!=null?c.dow:c.v),t=E.dowOf(dkey());return x===t?1.15:x===(t+1)%7?1:.55}
  if(c.meal){const m=E.nowMin(),e={breakfast:600,lunch:870,dinner:1290}[c.meal];return m<e&&m>e-420?1.1:.8}
  return 1;
}
/* the ranked list. Not more than two of a kind near the top, so the deck is never seven cards about protein */
E.insights=function(max){
  const off=store().off,all=base().concat(run(NOW,[])).filter(c=>!(off[c.id]&&E.daysBetween(off[c.id],dkey())<60)).map(c=>Object.assign({r:c.w*fresh(c)*timely(c)},c)).sort((a,b)=>b.r-a.r);
  const cnt={},top=[],rest=[];all.forEach(c=>{if((cnt[c.k]||0)<2){cnt[c.k]=(cnt[c.k]||0)+1;top.push(c)}else rest.push(c)});
  const l=top.concat(rest);return max?l.slice(0,max):l;
};
E.insightSeen=function(id){
  const c=store().seen,o=c[id],x=E.insights().find(q=>q.id===id);
  if(o&&o.k===dkey()){if(x&&x.v!=null&&String(o.v)!==String(x.v)){o.v=x.v;E.persist()}return}
  c[id]={k:dkey(),p:o?o.k:null};if(x&&x.v!=null)c[id].v=x.v;
  const ks=Object.keys(c);if(ks.length>120)ks.sort((a,b)=>c[a].k<c[b].k?-1:1).slice(0,ks.length-120).forEach(k=>delete c[k]);
  E.persist();
};
E.insightOff=function(id,on){const o=store().off;if(on===false)delete o[id];else o[id]=dkey();E.persist()};
/* the one sentence on Today: what cannot wait comes first (pain, a running session, protein that will fall short, a day that usually slips, bed time), and otherwise
   the best insight of the day. It never repeats a number the rings already show. */
E.todayLine=function(o){
  const a=E.aheadLine(),t=String(a.t).replace(/^Recovery \d+%\. /,'');
  if(a.id==='body')return{id:a.id,t:t,tone:'info',go:'dial:rec'};
  if(a.id!=='rec'&&a.id!=='sleep')return{id:a.id,t:t,tone:a.tone,go:a.id==='going'?'node:gym':'ahead'};
  /* the pick is kept for the day, so the sentence does not change under the reader; until the sums are done the kept one is shown */
  const st=store(),kept=st.day&&st.day.k===dkey()?st.day:null;
  if(!E.insightsReady()&&(o&&o.quick))return kept?{id:kept.id,t:kept.t,tone:kept.tone,go:'coach:'+kept.id}:{id:'wait',t:t,tone:a.tone,go:'ahead'};
  const l=E.insights();let x=kept&&l.find(c=>c.id===kept.id);
  if(!x){
    /* yesterday's sentence counts as seen, and two days of things to fix are followed by something that works, when there is one close behind */
    const y=st.day&&st.day.k!==dkey()?st.day:null;if(y&&!st.seen[y.id])st.seen[y.id]={k:y.k,p:null};
    const c=l.filter(q=>!y||q.id!==y.id);x=c[0]||l[0];if(y&&y.tone==='fix'&&x&&x.tone==='fix'){const g=c.find(q=>q.tone==='good'&&q.r>=x.r*.7);if(g)x=g}
  }
  if(x){if(!kept||kept.id!==x.id||kept.t!==x.t){st.day={k:dkey(),id:x.id,t:x.t,tone:x.tone};E.persist()}return{id:x.id,t:x.t,tone:x.tone,go:'coach:'+x.id}}
  return a.id==='sleep'?{id:a.id,t:'Add last night\u2019s sleep to see how ready you are.',tone:'info',go:'node:weigh'}:{id:a.id,t:t,tone:a.tone,go:'ahead'};
};
E._coach={DET:DET,NOW:NOW,run:run};
})();
