/* ui-add.js: the plus in the dock and the day sheet. The plus holds everything you can add: six tiles, water without leaving, a tick on what is done. The dock stays
   where it is, and the plus itself turns into the way out. The day sheet is the day as a short list: the six that light it, then what lies behind it.
   Loads after ui-today.js, ui-coach.js and ui-mobility.js. */
(function(){
'use strict';
const HS=window.HS=window.HS||{};
const E=HS.E,F=HS.fx,U=HS.ui;
const esc=U.esc,fmt=U.fmt,IC=U.IC,$=U.$,A=U.act,cap=U.cap;
const sv=d=>'<svg viewBox="0 0 24 24" aria-hidden="true">'+d+'</svg>';
const I={food:sv('<path d="M4 11h16a8 8 0 0 1-16 0zM9 7.500c0-2 2-2 2-4M14 7.500c0-2 2-2 2-4"/>'),water:IC.drop,train:sv('<path d="M4 9v6M7 6v12M17 6v12M20 9v6M7 12h10"/>'),mess:IC.plate,
  sport:sv('<path d="M5 19l5-5M12 5a5 5 0 0 1 7 7l-3 3-7-7zM10 8l6 6"/>'),check:IC.scale};
const messMeal=()=>U.MEALS.filter(m=>{const d=E.day();return !(d.done&&d.done[m])&&!(d.skip&&d.skip[m])&&!d.items.some(i=>i.meal===m)&&E.messPlate(m).length});
function tiles(){
  const d=E.day(),c=E.cfg(),open=messMeal(),now=U.mealOpen(),mm=open.indexOf(now)>=0?now:open[0],plan=d.sess||E.planFor(),w=d.water||0;
  return[
    {id:'food',a:'addFood',t:'Food',c:'#ffd58a',ok:U.MEALS.every(m=>d.done&&d.done[m]),aria:'Add food'},
    {id:'water',a:'addWater',t:'Water',c:'#4fb4ff',ok:!!d.waterHit,fill:Math.min(1,w/c.water),aria:'Add 250 millilitres of water. '+fmt(w)+' of '+fmt(c.water)},
    {id:'train',a:'node:gym',t:'Train',c:'#ff9a7a',ok:d.workout==='done',aria:plan==='Rest'?'Train or move':'Train: '+plan},
    {id:'mess',a:mm?'addMess:'+mm:'addFood',t:'Mess plate',c:'#ffd58a',ok:!mm,aria:mm?'Log today\u2019s mess '+mm+' in one tap':'Mess plates are logged'},
    {id:'sport',a:'activity',t:'Sport',c:'#7be0a8',ok:E.actsOf(d).length>0,aria:'Add a sport or a walk'},
    {id:'check',a:'node:weigh',t:'Check-in',c:'#b48cff',ok:!!d.weighed,aria:'Morning check-in: weight and sleep'}];
}
const tile=t=>`<button class="ad-t${t.ok?' ok':''}" id="ad_${t.id}" style="--c:${t.c}" data-a="${t.a}" aria-label="${esc(t.aria)}${t.ok?'. Done':''}">${t.fill!=null?`<u class="ad-w"><i style="transform:translateY(${((1-t.fill)*100).toFixed(1)}%)"></i></u>`:''}${I[t.id]}<b>${t.t}</b>${t.ok?`<em>${IC.check}</em>`:''}</button>`;
A.plus=function(hint){
  if(document.body.classList.contains('adding')){F.play('tap');return A.close()}
  F.play('nav');F.vib(10);U.sh={type:'add'};
  U.openSheet('Add','<div class="ad" id="ad">'+tiles().map(tile).join('')+'</div>','',{cls:'adds',adding:true});
  if(hint)setTimeout(()=>U.play($('#ad_'+hint),[{transform:'none'},{transform:'scale(1.08)'},{transform:'none'},{transform:'scale(1.05)'},{transform:'none'}],900),380);
};
/* a tile changes in place: the water rises, a tick appears */
U.refreshAdd=function(){
  if(!U.sh||U.sh.type!=='add')return;
  tiles().forEach(t=>{const el=$('#ad_'+t.id);if(!el)return;const f=el.querySelector('.ad-w i');if(f)f.style.transform='translateY('+((1-t.fill)*100).toFixed(1)+'%)';
    el.dataset.a=t.a;el.setAttribute('aria-label',t.aria+(t.ok?'. Done':''));
    if(t.ok!==el.classList.contains('ok')){el.classList.toggle('ok',t.ok);const k=el.querySelector('em');if(!t.ok&&k)k.remove();if(t.ok&&!k){const e=document.createElement('em');e.innerHTML=IC.check;el.appendChild(e)}}});
};
A.addWater=function(v,el){A.water();U.play(el&&el.querySelector('svg'),[{transform:'none'},{transform:'translateY(5px) scale(1.12,.9)',offset:.3},{transform:'translateY(-3px)',offset:.65},{transform:'none'}],420)};
A.addMess=function(m){U.closeSheet();A.quickMess(m)};

/* ---------------- the day ---------------- */
A.dayline=function(){F.play('nav');F.vib(6);U.sh={type:'day'};renderDay()};
function renderDay(){
  const d=E.day(),c=E.cfg(),T=E.T(),t=E.totals(d),en=E.energyDay(),P={};E.pillarsFor(E.dkey()).forEach(p=>{P[p.id]=p.met});
  const plan=d.sess||E.planFor(),rest=plan==='Rest',rp=E.rehabProgress(),rd=!!(d.reh&&d.reh.done),w=d.water||0,mob=E.mobPlan('after'),x=E.tomorrow(),kg=E.S().weights[E.dkey()],n=E.pillarsMet();
  const mv=d.workout==='done'?plan+' done':d.workout==='pain'?'Pain day':d.workout==='pass'?'Day off':d.workout==='lazy'?'Skipped':rest?(E.actMin(d)?E.actMin(d)+' min':'Rest day'):plan;
  const row=(id,a,l,v,p,col)=>`<button class="dy-r${P[id]?' ok':''}" data-a="${a}" aria-label="${l}, ${esc(String(v).replace(/<[^>]*>/g,''))}${P[id]?', done':''}"><i>${P[id]?IC.check:''}</i><b>${l}</b><span>${v}</span>${p==null?'':`<u><s style="width:${Math.min(100,p*100).toFixed(1)}%;background:${col}"></s></u>`}</button>`;
  const more=(a,l,v)=>`<button class="dy-m" data-a="${a}"><b>${l}</b><span>${v}</span>${IC.chev}</button>`;
  U.openSheet('Today',`<div class="dy"><div class="dy-n">${n} of 6</div>
    ${row('check','node:weigh','Check-in',kg?kg.toFixed(1)+' <i>kg</i>':'')}
    ${row('fuel','addFood','Food',fmt(t.k)+' <i>of '+fmt(T.kcal)+'</i>',t.k/T.kcal,'#ffb86b')}
    ${row('protein','node:protein','Protein',Math.round(t.p)+' <i>of '+T.protein+' g</i>',t.p/T.protein,'#ff8fb1')}
    ${row('move','node:gym','Move',esc(mv))}
    ${row('rehab','node:rehab','Rehab',rd?'Done':rp.done?rp.done+' <i>of '+rp.total+'</i>':'')}
    ${row('water','water','Water',String(+(w/1000).toFixed(2))+' <i>of '+(c.water/1000)+' L</i>',w/c.water,'#4fb4ff')}
    <div class="dy-g">${mob.items.length?more('mob:after','Mobility',E.mobDone()?'Done':mob.min+' <i>min</i>'):''}${more('energy','Burned',fmt(en.out)+' <i>kcal</i>')}${more('ahead','What\u2019s ahead',x.plan.v+'% <i>tomorrow</i>')}${more('coach','Insights',E.insights().length>7?'7 <i>for you</i>':'')}</div></div>`,'',{cls:'dysh'});
}
E.on('water',()=>{if(U.sh&&U.sh.type==='day')setTimeout(()=>{if(U.sh&&U.sh.type==='day')U.keepScroll(renderDay)},0)});
})();
