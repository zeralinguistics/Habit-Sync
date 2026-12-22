/* engine-v8.js: the day-to-day layer of version 0.8. The streak with two free days instead of shields, the three rings (Move, Fuel, Recover),
   sports (badminton, swimming and the rest), the energy balance that always has a burned number, and the food shortcuts that learn what you eat.
   It loads after engine-plus.js and nutri.js and replaces a few of their functions. No DOM here. */
(function(){
'use strict';
const HS=window.HS=window.HS||{};
const E=HS.E,S=()=>E.S(),dkey=E.dkey,addDays=E.addDays;

/* ======================== the streak: two free days in any seven ========================
   A day is lit when enough of the six pillars are done. A pain day or a rest pass is protected. A day with nothing is a miss, and the first two
   misses in any seven days are free: they neither add nor break. The third miss in seven days ends the run. Shields are gone (old ones still read
   as protected days, so no old streak is cut short). */
E.SPARK_FREE=2;
const protectedDay=(d,k)=>!!(d&&(d.workout==='pain'||d.workout==='pass'))||!!(S().shield&&S().shield.used&&S().shield.used[k]);
E.sparkStates=function(){
  const s=S(),map={},breaks={},today=dkey(),span=Math.max(0,E.daysBetween(s.start,today));
  let n=0,start=null,safe=0,misses=[];
  for(let i=0;i<=span;i++){
    const k=addDays(s.start,i),d=s.days[k];
    if(E.pillarsMet(k)>=E.sparkGoal()){map[k]='lit';n++;if(start==null)start=k;continue}
    if(protectedDay(d,k)){map[k]='safe';safe++;continue}
    if(k===today){map[k]='open';continue}
    misses=misses.filter(m=>E.daysBetween(m,k)<7);
    if(misses.length<E.SPARK_FREE){misses.push(k);map[k]='free';continue}
    map[k]='miss';breaks[k]=n;n=0;start=null;misses=[];
  }
  const live=misses.filter(m=>E.daysBetween(m,today)<7);
  return{map:map,n:n,start:start,safe:safe,breaks:breaks,freeLeft:Math.max(0,E.SPARK_FREE-live.length),freeUsed:live};
};
E.sparkDay=function(k){
  const st=E.sparkStates().map[k];
  if(st)return st;
  return k<S().start?'before':k>dkey()?'future':'miss';
};
E.sparkInfo=function(){const r=E.sparkStates();return{n:r.n,start:r.start,safe:r.safe,freeLeft:r.freeLeft,freeUsed:r.freeUsed}};
E.sparkFree=function(){const r=E.sparkStates();return{left:r.freeLeft,used:r.freeUsed}};
/* on open: tell the owner once when a run ended in the last three days (there is nothing to spend any more, so no shield is used) */
E.sparkSweep=function(){
  const s=S();s.shield=s.shield||{n:0,used:{},checked:{}};s.shield.checked=s.shield.checked||{};
  const r=E.sparkStates(),out=[];
  for(let i=3;i>=1;i--){
    const k=addDays(dkey(),-i);
    if(k<=s.start||s.shield.checked[k])continue;
    s.shield.checked[k]=1;
    if(r.breaks[k]>=2)out.push({k:k,saved:false,run:r.breaks[k]});
  }
  if(out.length){E.persist();out.forEach(o=>E.emit('streakend',o))}
  return out;
};
E.sparkEarn=function(){};
E.sparkWeek=function(){
  const out=[],names=['S','M','T','W','T','F','S'],r=E.sparkStates();
  for(let i=6;i>=0;i--){
    const k=addDays(dkey(),-i),dow=new Date(k+'T12:00:00').getDay();
    out.push({k:k,d:names[dow],st:r.map[k]||(k<S().start?'before':'miss'),today:i===0,n:E.pillarsMet(k)});
  }
  return out;
};

/* ======================== sports ========================
   Badminton, swimming and the like. Net energy, the same way as every other number in the app: (MET - 1) x body weight x hours.
   Samsung Health's own workout list is read as well (health.js keeps it in day.hSports); a sport typed in by hand wins over the same sport from Samsung. */
E.ACTS={
  badminton:{t:'Badminton',ic:'bolt',met:{easy:4.5,normal:5.5,hard:7}},
  swim:{t:'Swimming',ic:'drop',met:{easy:5.8,normal:7,hard:9.8}},
  walk:{t:'Walk',ic:'walk',met:{easy:2.8,normal:3.8,hard:4.8}},
  run:{t:'Run',ic:'walk',met:{easy:7,normal:9,hard:11.5}},
  cycle:{t:'Cycling',ic:'walk',met:{easy:4,normal:6.8,hard:9}},
  other:{t:'Other sport',ic:'bolt',met:{easy:4,normal:6,hard:8}}
};
E.ACT_LEVELS=[['easy','Easy'],['normal','Normal'],['hard','Hard']];
const kindOfSport=t=>{t=String(t||'').toLowerCase();return /badminton/.test(t)?'badminton':/swim/.test(t)?'swim':/cycl|bik/.test(t)?'cycle':null};
E.actKcal=function(min,type,level,k){
  const a=E.ACTS[type]||E.ACTS.other,met=a.met[level]||a.met.normal,kg=(E.trendAt?E.trendAt(k||dkey()):E.trend())||S().startW;
  return Math.max(0,Math.round((met-1)*kg*(min/60)));
};
/* what the day holds: sports typed in, plus Samsung's, minus a Samsung duplicate of something typed in */
E.actsOf=function(d){
  d=d||E.day();
  const own=(d.acts||[]).map((a,i)=>Object.assign({i:i,src:'manual'},a));
  const have=new Set(own.map(a=>a.type));
  const sam=(d.hSports||[]).map(x=>({type:kindOfSport(x.type)||'other',min:x.min,kcal:x.kcal,src:'samsung',name:x.type})).filter(a=>!(a.type!=='other'&&have.has(a.type)));
  return own.concat(sam);
};
E.actMin=d=>E.actsOf(d).reduce((m,a)=>m+(a.min||0),0);
E.sportKcal=d=>E.actsOf(d).reduce((m,a)=>m+(a.kcal||0),0);
E.logActivity=function(o,k){
  const type=E.ACTS[o.type]?o.type:'other',min=Math.max(1,Math.min(480,Math.round(+o.min||0)));
  if(!min)return null;
  const level=['easy','normal','hard'].indexOf(o.level)>=0?o.level:'normal';
  const d=E.day(k);d.acts=d.acts||[];
  const kcal=o.kcal>0?Math.round(o.kcal):E.actKcal(min,type,level,k),first=!d.aPaid&&!d.acts.length&&!(d.hSports&&d.hSports.length);
  d.acts.push({type:type,min:min,level:level,kcal:kcal,t:Date.now()});
  if(first){d.aPaid=true;E.addAura(30);E.stat('AGI',1)}
  E.save();E.checkSpark&&E.checkSpark();E.emit('activity',{type:type,min:min,kcal:kcal,first:first,k:k||dkey()});
  return{type:type,min:min,kcal:kcal,first:first};
};
E.removeActivity=function(ix,k){const d=E.day(k);if(!d.acts||!d.acts[ix])return false;d.acts.splice(ix,1);E.save();E.emit('activity',{removed:true});return true};
/* a sport on a rest day is movement: it lights the Move pillar like a walk or a run does */
const pillarsBase=E.pillarsFor;
E.pillarsFor=function(k){
  const out=pillarsBase(k),kk=k||dkey(),d=S().days[kk]||{},mv=out.find(p=>p.id==='move');
  if(mv&&!mv.met&&E.planFor(kk)==='Rest'&&!d.sess&&E.actMin(d)>=20){mv.met=true;mv.s='Done'}
  return out;
};

/* ======================== energy: eaten, burned, gap ========================
   Burned is always there: Samsung Health's active kcal when it has told us, otherwise our own estimate of the session, walk and sports.
   Resting energy is counted for the hours that have passed, so today's gap is a fair running total. */
const energyBase=E.energyDay;
E.energyDay=function(d,k){
  d=d||E.day();
  const r=energyBase(d,k);
  if(r.act!=null)return Object.assign(r,{src:'samsung',sport:E.sportKcal(d)});
  const est=Math.round((d.burn||0)+E.sportKcal(d)),isToday=!k||k===dkey(),
    frac=isToday?Math.max(.05,Math.min(1,(E.nowMin()-(S().cfg.dayStart||0)*60)/1440)):1,rest=Math.round(r.bmr*frac);
  return Object.assign(r,{rest:rest,act:est,walk:Math.max(0,est-E.sportKcal(d)),lift:0,out:rest+est,net:r.eaten-(rest+est),part:frac<1,src:'est',sport:E.sportKcal(d)});
};

/* ======================== the three rings ======================== */
E.rings=function(k){
  k=k||dkey();const s=S(),d=s.days[k]||{},T=E.T(),plan=E.planFor(k),tw=s.cfg.water||3000,items={items:d.items||[]};
  const meals=Object.keys(d.done||{}).filter(m=>d.done[m]).length,tot=E.totals(items),min=E.actMin(d),steps=+d.hSteps||+d.steps||0;
  const protein=T.protein>0?Math.min(1,tot.p/T.protein):0,water=tw>0?Math.min(1,(d.water||0)/tw):0;
  const fuel=Math.min(1,.3*Math.min(1,meals/3)+.5*protein+.2*water);
  const restDay=plan==='Rest'&&!d.sess;
  const train=d.workout==='done'?1:(d.workout==='pain'||d.workout==='pass')?.6:restDay?((d.cardio||min>=20)?1:0):0;
  const act=Math.min(1,Math.max(min/45,steps/10000,(d.hAct||0)/500));
  const move=Math.min(1,.6*train+.6*act);
  const rp=E.rehabProgress?E.rehabProgress():{done:0,total:0},reh=d.reh&&d.reh.done?1:(rp.total?Math.min(1,rp.done/rp.total):0);
  const sleep=d.sleep!=null?Math.min(1,d.sleep/7.5):null;
  const recover=sleep==null?.6*reh+.4*(d.weighed?1:0):.5*reh+.25*(d.weighed?1:0)+.25*sleep;
  return{move:move,fuel:fuel,recover:recover,parts:{meals:meals,protein:tot.p,water:d.water||0,steps:steps,min:min,reh:reh,sleep:sleep}};
};

/* ======================== the day's lifts: ranked picks, swappable ======================== */
E.sessionPicks=function(sess){
  const s=S(),mine=s.picks&&s.picks[sess];
  const ids=(Array.isArray(mine)&&mine.length?mine:HS.SESSION_PICKS[sess])||[];
  return ids.filter(id=>HS.LIFT_BY_ID[id]);
};
E.setPick=function(sess,i,id){
  const s=S();if(!HS.LIFT_BY_ID[id]||!(HS.SESSION_PICKS[sess]))return false;
  s.picks=s.picks&&typeof s.picks==='object'?s.picks:{};
  const cur=E.sessionPicks(sess).slice();
  if(cur.indexOf(id)>=0&&cur[i]!==id)return false;
  cur[i]=id;s.picks[sess]=cur;E.save();return true;
};

/* the daily chest comes the moment three pillars are lit; there is no Clear the day button to press first */
E.chestReady=function(){const d=E.day();return !d.chest&&(d.closed?d.score>=3:E.pillarsMet()>=3)};
E.chestScore=function(){const d=E.day();return d.closed&&d.score!=null?d.score:E.pillarsMet()};

/* ======================== settle the day on its own (there is no Clear the day button any more) ======================== */
E.autoClose=function(){
  const s=S();let n=0;
  for(let i=3;i>=1;i--){
    const k=addDays(dkey(),-i),d=s.days[k];
    if(!d||k<=s.start||d.closed||d.settled)continue;
    if(!(d.items&&d.items.length)&&!d.weighed&&!d.workout&&!d.cardio)continue;
    const T=E.T(),tot=E.totals(d);
    d.settled=true;d.closed=true;d.score=E.pillarsMet(k);d.calOk=tot.k>=T.lo&&tot.k<=T.hi;
    if(d.calOk){E.addAura(80);E.stat('VIT',2)}
    n++;
  }
  if(n)E.save();
  return n;
};

/* ======================== food shortcuts that learn ======================== */
const MEALS=['breakfast','lunch','dinner','snack'];
const dayList=(n)=>{const s=S(),out=[];for(let i=1;i<=n;i++){const k=addDays(dkey(),-i),d=s.days[k];if(d&&d.items&&d.items.length)out.push({k:k,d:d,wd:new Date(k+'T12:00:00').getDay()})}return out};
const median=a=>{a=a.slice().sort((x,y)=>x-y);return a.length?a[Math.floor(a.length/2)]:0};
/* the foods you usually eat at this meal, newest and same-weekday first, with the amount you usually take */
E.usualFoods=function(meal,n){
  const today=new Date(dkey()+'T12:00:00').getDay(),tally={};
  dayList(42).forEach((x,i)=>{
    x.d.items.forEach(it=>{
      if(it.meal!==meal||!E.food(it.name))return;
      const t=tally[it.name]=tally[it.name]||{name:it.name,w:0,n:0,g:[]};
      t.w+=(x.wd===today?2:1)*(1-i/80);t.n++;t.g.push(it.g);
    });
  });
  return Object.values(tally).filter(t=>t.n>=2).sort((a,b)=>b.w-a.w).slice(0,n||6).map(t=>({name:t.name,g:Math.round(median(t.g)),n:t.n}));
};
/* the amount you usually take of a food: at this meal if you have had it there, otherwise at any meal. One pass over two months, asked for once per open sheet. */
E.usualAmounts=function(meal){
  const at={},any={};dayList(60).forEach(x=>x.d.items.forEach(it=>{if(!(it.g>0))return;(any[it.name]=any[it.name]||[]).push(it.g);if(it.meal===meal)(at[it.name]=at[it.name]||[]).push(it.g)}));
  return name=>{const f=E.food(name),l=at[name]||any[name];return l?Math.round(median(l)):f?f.ug:100};
};
/* copy one meal (or every meal) from an earlier day onto today */
E.mealOfDay=function(k,meal){const d=S().days[k];return d&&d.items?d.items.filter(i=>i.meal===meal&&E.food(i.name)):[]};
E.copyMeal=function(fromKey,meal,toMeal){
  const src=E.mealOfDay(fromKey,meal);if(!src.length)return 0;
  src.forEach(it=>E.addFood(it.name,it.g,toMeal||meal));
  return src.length;
};
E.copyDay=function(fromKey){let n=0;['breakfast','lunch','dinner'].forEach(m=>{const c=E.copyMeal(fromKey,m);if(c){n+=c;E.day().done[m]=true}});E.save();return n};
E.lastMealKey=function(meal){const l=dayList(14).find(x=>x.d.items.some(i=>i.meal===meal));return l?l.k:null};
/* saved meals: "my usual lunch" in one tap */
E.savedMeals=function(){const s=S();if(!Array.isArray(s.meals))s.meals=[];return s.meals};
E.saveMeal=function(name,meal,k){
  const src=E.mealOfDay(k||dkey(),meal);name=String(name||'').trim().slice(0,30);
  if(!src.length||!name)return null;
  const list=E.savedMeals(),m={id:'m'+Date.now().toString(36),name:name,meal:meal,items:src.map(i=>({name:i.name,g:i.g}))};
  list.unshift(m);if(list.length>20)list.length=20;E.save();return m;
};
E.deleteSavedMeal=function(id){const l=E.savedMeals(),i=l.findIndex(m=>m.id===id);if(i<0)return false;l.splice(i,1);E.save();return true};
E.addSavedMeal=function(id,meal){const m=E.savedMeals().find(x=>x.id===id);if(!m)return 0;m.items.forEach(it=>E.addFood(it.name,it.g,meal));return m.items.length};
/* today's mess plate: the dishes on today's menu that you usually take, in the amounts you usually take. With no history it is the staples of a plate. */
const SKIP_DISH=/pickle|pappad|papad|fryums|tea|coffee|milk|jam|butter|cornflakes|corn flakes|chocos|fruit|papaya|guava|banana|watermelon|salad|chutney|sambar|rasam|sweet|halwa|boondi|ice-cream|gulab|kheer|custard|balushahi/i;
const CORE_DISH=[/rice|pulao|biryani|bath/i,/chapati|phulka|roti|puri|paratha|dosa|idli|upma|poha|pav|vada/i,/dal|khichdi|chole|rajma|kadala|pappu/i,/chicken|fish|egg|paneer|soya|omelette|kofta/i];
E.messPlate=function(meal){
  const menu=HS.menuFor(meal,E.di()).filter(n=>E.food(n));
  const usual={};dayList(60).forEach(x=>x.d.items.forEach(it=>{if(it.meal===meal){(usual[it.name]=usual[it.name]||[]).push(it.g)}}));
  let pick=menu.filter(n=>usual[n]&&usual[n].length>=2);
  /* a plate is more than one dish: top up what you usually take with the staples of the day (rice, bread, dal, a protein) */
  if(pick.length<4){const used=new Set(pick);CORE_DISH.forEach(re=>{if(pick.length>=4||pick.some(n=>re.test(n)))return;const f=menu.find(n=>!used.has(n)&&re.test(n)&&!SKIP_DISH.test(n));if(f){used.add(f);pick.push(f)}})}
  return pick.slice(0,6).map(n=>({name:n,g:usual[n]?Math.round(median(usual[n])):E.food(n).ug}));
};
E.addMessPlate=function(meal){const p=E.messPlate(meal);p.forEach(x=>E.addFood(x.name,x.g,meal));return p.length};
/* the day settles on its own when the app opens (a skipped day is already marked by the sweep) */
const sweepBase=E.sweep;
E.sweep=function(){const out=sweepBase();E.autoClose();return out};

/* an amount in the words you would say it: "3 eggs", "2 chapati", "1½ katori", "200 g". E.qtyStep is one tap of the plus on a plate row. */
const QF={1:'¼',2:'½',3:'¾'};
const QPLURAL=/^(egg|banana|apple|orange|date|slice|bar|can|scoop|cup|glass|plate|bowl|piece|almond|walnut|cashew|biscuit|cookie|samosa|momo|roll|wrap|pack|sandwich|burger|cutlet|kebab|handful|fillet|container|bag|bottle|pouch|cracker|stick|strip|bun|bagel|burrito|taco|fajita|enchilada|tamale|pancake|waffle|crepe|muffin|doughnut|croissant|cupcake|pastry|pie|tart|link|steak|chop|wing|drumstick|thigh|breast|leg|shot|drink|cone|sundae|ear|stalk|spear|wedge|ring|ball|block|hamburger|cheeseburger|tortilla|pita|carrot|plantain|olive|fig|apricot|nut|half|shell|sub|crab|lobster|clam|oyster|fritter|breadstick|pizza|order)$/;
const QCOUNT=/^(pc|piece|slice|bar|can|egg|eggs|date|dates|slices)$/;
const QT1=/(roll|wrap|sandwich|burger|momos?|vada pav)\b/,QT2=/(egg white|egg|roti|paratha|parotta|dosa|idli|vada|samosa|puri|appam|pakoda|jamun|chikki|biscuits?|banana|apple|orange|omelette|cutlet|kebab|pappad|phulka|chapati|bhatura|naan|kulcha|bread|pav)\b/;
function qNoun(f,unit){
  if(unit!=='pc'&&unit!=='piece')return /(ss|ch|sh)$/.test(unit)?unit:unit.replace(/s$/,'');
  if(f.tier==='W')return 'piece';
  const nm=String(f.name||'').replace(/\(.*?\)/g,'').split(',')[0].trim().toLowerCase();
  if(/^ice[- ]?cream/.test(nm))return 'scoop';
  let a=QT1.exec(nm);if(!a){const re=new RegExp(QT2.source,'g');let m;while((m=re.exec(nm)))a=m}
  if(a)return a[1].replace(/^momos$/,'momo').replace(/^biscuits$/,'biscuit');
  return /^[a-z-]+$/.test(nm)?nm:'piece';
}
function qSplit(f){const m=/^(\d+)\s+(.+)$/.exec(f.unit||'');return m?{mult:+m[1],unit:m[2].trim().toLowerCase()}:{mult:1,unit:String(f.unit||'serving').trim().toLowerCase()}}
E.qty=function(f,g){
  g=+g||0;
  if(!f||!(f.ug>0))return Math.round(g)+' g';
  const u=qSplit(f);
  if(/^(serving|half)$/.test(u.unit))return Math.round(g)+' g';
  let n=g/f.ug*u.mult;
  if(n<0.125)return Math.round(g)+' g';
  n=n>=8?Math.round(n):n>=3?Math.round(n*2)/2:Math.round(n*4)/4;
  const w=Math.floor(n+1e-9),fr=Math.round((n-w)*4);
  const num=fr===0?String(w):(w?String(w):'')+QF[fr];
  let noun=qNoun(f,u.unit);
  if(n>1&&(QPLURAL.test(noun)||noun==='egg white'))noun+=/(ss|ch|sh|x)$/.test(noun)?'es':'s';
  return num+' '+noun;
};
/* the amount as it stands between minus and plus: the count alone, or grams with their unit */
E.qtyNum=function(f,g){const q=E.qty(f,g),i=q.indexOf(' '),n=i<0?q:q.slice(0,i);return{n:n,u:q.slice(i+1)==='g'?'g':''}};
/* foods that are counted in pieces (eggs, chapati): how much one weighs, or 0 */
E.qtyPiece=function(f){const u=qSplit(f);return f&&f.ug>0&&QCOUNT.test(u.unit)?f.ug/u.mult:0};
E.qtyStep=function(f){
  const u=qSplit(f);
  return QCOUNT.test(u.unit)?Math.max(1,Math.round(f.ug/u.mult)):Math.max(5,Math.round(f.ug/2/5)*5);
};
})();
