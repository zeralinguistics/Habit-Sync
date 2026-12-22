/* foodlink.js: food logged in another app (MyNetDiary and the like), read from Health Connect on the phone. Read-only; nothing leaves the phone.
   One app at a time, so nothing is counted twice; a meal that already has food logged here keeps it and is left alone. A food changed or deleted over there changes
   here too, and one taken off here is not brought back. Today earns XP like any meal; the two days before are filled in without. No screen code. */
(function(){
'use strict';
const HS=window.HS=window.HS||{};
const E=HS.E,L=HS.foodLink={};
const P=()=>HS.native&&HS.native.plugin('FoodLink');
const st=()=>E.S().foodLink;
const DAYS=3,MEALS=['breakfast','lunch','dinner','snack'],SELF='app.habitsync.hunter',cap=s=>s.charAt(0).toUpperCase()+s.slice(1);
/* grams to the unit of each column in the food table */
const MG=1e3,UG=1e6,UNIT={ch:MG,na:MG,kk:MG,ca:MG,fe:MG,mg:MG,zn:MG,ph:MG,va:UG,vc:MG,vd:UG,ve:MG,vk:UG,b1:MG,b2:MG,b3:MG,b6:MG,fo:UG};
const num=x=>typeof x==='number'&&isFinite(x)&&x>0?x:0,r2=x=>Math.round(x*100)/100;
L.native=()=>!!(HS.native&&HS.native.native()&&P());
L.on=()=>st().on;
L.name=()=>st().label||'';

/* the day a moment belongs to: the app's day ends at 3 am, but an entry stamped midnight is one that only has a date */
function dayOf(t){
  const x=new Date(t);if(isNaN(x))return'';
  const y=x.getHours()===0&&x.getMinutes()===0?x:new Date(t-(E.cfg().dayStart||0)*36e5);
  return y.getFullYear()+'-'+String(y.getMonth()+1).padStart(2,'0')+'-'+String(y.getDate()).padStart(2,'0');
}
const mealOf=r=>{const m=r.meal;if(m>=1&&m<=4)return MEALS[m-1];const h=new Date(r.t).getHours();return h>=5&&h<11?'breakfast':h>=11&&h<16?'lunch':h>=16&&h<19?'snack':'dinner'};
/* one record as the app needs it, or null when there is nothing to count */
function clean(r){
  if(!r||typeof r!=='object'||!r.id||!r.pkg||r.pkg===SELF||!(r.t>0))return null;
  const n=r.n&&typeof r.n==='object'?r.n:{},v={};HS.NUT_COLS.forEach(c=>{v[c]=num(n[c])*(UNIT[c]||1)});
  if(!v.k)v.k=4*v.p+4*v.c+9*v.f;
  if(!(v.k>0)||v.k>6000||v.p>500)return null;
  const meal=mealOf(r),k=dayOf(r.t);if(!k)return null;
  return{id:String(r.id),pkg:r.pkg,app:String(r.app||''),k:k,meal:meal,name:String(r.name||'').replace(/[<>|]/g,' ').replace(/\s+/g,' ').trim().slice(0,60)||cap(meal),v:v,sig:r2(v.k)+'|'+r2(v.p)+'|'+meal+'|'+(r.name||'')};
}
L._clean=clean;
/* the food as a row of its own: 100 parts are the portion that was first logged, so half of it later is 50 parts */
function row(x){
  const s=E.S(),same=(f)=>f&&f.link===x.pkg&&f.k100>0;
  for(let i=1;i<40;i++){
    const nm=(HS.DB[x.name]||(HS.ALIAS&&HS.ALIAS[x.name])||(s.custom[x.name]&&!s.custom[x.name].link)?x.name+' \u00B7 '+(x.app||'linked'):x.name)+(i>1?' ('+i+')':''),f=s.custom[nm];
    if(!f){const n=HS.NUT_COLS.map(c=>r2(x.v[c])),o=HS.mkRow({name:nm,unit:'portion',ug:100,sugar:false,out:false,tier:'L',src:'H',note:'',n:n});o.link=x.pkg;s.custom[nm]=o;return{f:o,g:100}}
    if(!same(f))continue;
    const q=x.v.k/f.k100,near=(a,b)=>Math.abs(a-b)<=Math.max(.6,b*.04);
    if(q>.02&&q<50&&near(f.p100*q,x.v.p)&&near((f.c100||0)*q,x.v.c)&&near((f.f100||0)*q,x.v.f))return{f:f,g:Math.round(q*1000)/10};
  }
  return null;
}
/* which apps have written food lately, the busiest first */
L.apps=list=>{const m={};list.forEach(x=>{const a=m[x.pkg]=m[x.pkg]||{pkg:x.pkg,app:x.app,n:0};a.n++;if(x.app)a.app=x.app});return Object.values(m).sort((a,b)=>b.n-a.n)};

/* put what was read into the log. recs are the raw records of the last three days. */
L.apply=function(recs){
  const s=E.S(),o=st(),all=(Array.isArray(recs)?recs:[]).map(clean).filter(Boolean),apps=L.apps(all),out={ok:true,added:0,changed:0,removed:0,kcal:0,apps:apps,ids:[]};
  if(!o.app||(!apps.some(a=>a.pkg===o.app)&&apps.length&&!o.pinned)){if(apps.length){o.app=apps[0].pkg;o.label=apps[0].app}}
  const me=apps.find(a=>a.pkg===o.app);if(me&&me.app)o.label=me.app;
  const today=E.dkey(),touched={};
  for(let i=0;i<DAYS;i++){
    const k=E.keyOffset(-i);if(k<s.start&&!s.days[k])continue;
    const want=all.filter(x=>x.pkg===o.app&&x.k===k&&!o.gone[x.id]),ids={};want.forEach(x=>{ids[x.id]=x});
    if(!want.length&&!s.days[k])continue;
    const d=E.day(k);
    /* gone or changed over there */
    for(let j=d.items.length-1;j>=0;j--){
      const it=d.items[j];if(!it.hc)continue;const x=ids[it.hc];
      if(!x){touched[k+'|'+it.meal]=1;d.items.splice(j,1);out.removed++}
      else if(it.hs!==x.sig){touched[k+'|'+it.meal]=1;const r=row(x);if(r){it.name=r.f.name;it.g=r.g;it.meal=x.meal;it.hs=x.sig;touched[k+'|'+x.meal]=1;out.changed++}}
    }
    const has={};d.items.forEach(it=>{if(it.hc)has[it.hc]=1});
    const byHand={};d.items.forEach(it=>{if(!it.hc)byHand[it.meal]=1});const linked={};d.items.forEach(it=>{if(it.hc)linked[it.meal]=1});
    want.forEach(x=>{
      if(has[x.id]||(byHand[x.meal]&&!linked[x.meal]))return;
      const r=row(x);if(!r)return;
      d.items.push({name:r.f.name,meal:x.meal,g:r.g,hc:x.id,hs:x.sig});touched[k+'|'+x.meal]=1;out.added++;out.kcal+=x.v.k;out.ids.push(x.id);
    });
  }
  out.kcal=Math.round(out.kcal);
  if(out.added||out.changed||out.removed){
    E.save();
    Object.keys(touched).forEach(t=>{
      const[k,m]=t.split('|'),d=s.days[k],any=d.items.some(it=>it.meal===m);
      if(k===today){if(any&&!(d.done&&d.done[m]))E.finishMeal(m);E.recheckDay(d,m)}
      else{   /* a day that has passed is filled in, without XP */
        if(any)d.done[m]=true;else if(d.done)delete d.done[m];
        const hit=E.totals(d).p>=E.T().protein;if(hit){d.pAward=true;d.pPaid=true}
      }
    });
  }
  const ks=Object.keys(o.gone);if(ks.length)ks.forEach(id=>{if(!(o.gone[id]>=E.keyOffset(-14)))delete o.gone[id]});
  o.last=Date.now();E.save();
  return out;
};
/* taken off here: it stays off */
const remove=E.removeItem;
E.removeItem=function(ix){const it=E.day().items[ix];if(it&&it.hc)st().gone[it.hc]=E.dkey();return remove(ix)};
/* undo of one import: those foods go, and are not read again */
L.undo=function(ids){
  const s=E.S(),set={};ids.forEach(i=>{set[i]=1;st().gone[i]=E.dkey()});
  for(let i=0;i<DAYS;i++){const d=s.days[E.keyOffset(-i)];if(!d)continue;const ms={};d.items=d.items.filter(it=>{if(!it.hc||!set[it.hc])return true;ms[it.meal]=1;return false});Object.keys(ms).forEach(m=>{if(i===0)E.recheckDay(d,m);else if(!d.items.some(x=>x.meal===m))delete d.done[m]})}
  E.save();
};

let busy=null;
L.sync=function(){
  if(busy)return busy;
  busy=(async()=>{
    const p=P();if(!p)return{ok:false,msg:'This works in the Android app.'};
    try{
      const from=new Date(E.keyOffset(-(DAYS-1))+'T00:00:00').getTime(),r=await p.read({from:from,to:Date.now()+864e5});
      return L.apply(r&&r.foods);
    }catch(e){return{ok:false,msg:'Health Connect did not answer. Try again in a moment.'}}
  })();
  return busy.finally(()=>{busy=null});
};
L.connect=async function(){
  const p=P();if(!p)return{ok:false,msg:'This works in the Android app.'};
  try{
    const r=await p.connect();
    if(!r.supported)return{ok:false,msg:'This needs Android 14 or newer.'};
    if(!r.granted)return{ok:false,msg:'Allow Nutrition for Habit Sync in Health Connect, then try again.'};
    st().on=true;E.save();return L.sync();
  }catch(e){return{ok:false,msg:'Health Connect did not answer. Try again in a moment.'}}
};
L.use=function(pkg,label){const o=st();o.app=pkg;o.label=label||'';o.pinned=true;E.save();return L.sync()};
/* what was read stays in the log; nothing new is read */
L.off=function(){const o=st();o.on=false;o.app='';o.label='';delete o.pinned;E.save()};
L.auto=async function(){if(!L.native()||!st().on||Date.now()-(st().last||0)<60000)return null;return L.sync()};
})();
