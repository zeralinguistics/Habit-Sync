/* ui-insight.js: the windows that read your own data. Energy (what you really burn, the weeks, the flat scale) and Health (five areas the
   micronutrients add up to). Loads after ui-session.js and takes over the energy window of the Today screen. */
(function(){
'use strict';
const HS=window.HS=window.HS||{};
const E=HS.E,F=HS.fx,U=HS.ui;
const esc=U.esc,fmt=U.fmt,IC=U.IC,$=U.$,A=U.act;
const MON=['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'];
const dm=k=>{const p=k.split('-').map(Number);return p[2]+' '+MON[p[1]-1]};
const wlabel=(a,b)=>{const x=a.split('-').map(Number),y=b.split('-').map(Number);return x[1]===y[1]?x[2]+'–'+y[2]+' '+MON[y[1]-1]:dm(a)+' – '+dm(b)};
const sgn=(n,dp)=>(n<0?'−':n>0?'+':'')+Math.abs(n).toFixed(dp==null?0:dp);

/* ======================== Energy ======================== */
function burnBox(m){
  if(!m.ready){
    const a=Math.min(1,m.logged/6),b=Math.min(1,m.weighIns/4),c=Math.min(1,m.days/10),w=Math.round(Math.min(a,b,c)*100);
    return `<div class="ix-box"><div class="ix-h"><small>YOUR REAL BURN</small><span class="ix-cw">Learning</span></div>
      <div class="ix-big"><b>${fmt(m.prior)}</b><span>kcal a day, from your height, age and weight</span></div>
      <div class="ix-bar"><i style="width:${w}%"></i></div>
      <p class="ix-p">${Math.min(m.logged,6)} of 6 logged days · ${Math.min(m.weighIns,4)} of 4 weigh-ins${m.days<10?' · day '+m.days+' of 10':''}. Log two meals a day and weigh in, and it learns what you really burn.</p></div>`;
  }
  const rows=[['Log and scale',m.est,'me'],m.samsung?['Samsung Health',m.samsung.avg,'']:null,['Formula',m.prior,'']].filter(Boolean);
  const mx=Math.max.apply(null,rows.map(r=>r[1]))*1.05;
  return `<div class="ix-box"><div class="ix-h"><small>YOUR REAL BURN</small><span class="ix-cw ${m.conf}">${m.conf}</span></div>
    <div class="ix-big"><b>${fmt(m.est)}</b><span>kcal a day</span></div>
    <div class="ix-rg">${fmt(m.est-m.spread)} to ${fmt(m.est+m.spread)} · ${m.logged} logged days, ${m.weighIns} weigh-ins since ${dm(m.from)}</div>
    <div class="ix-cmp">${rows.map(r=>`<div class="${r[2]}"><span>${r[0]}</span><i><u style="width:${Math.round(r[1]/mx*100)}%"></u></i><b>${fmt(r[1])}</b></div>`).join('')}</div>
    ${m.suspect?'<p class="ix-p">The scale says you burn less than your body needs at rest, so some meals are probably missing from the log.</p>':''}</div>`;
}
function gapBox(m,g){
  if(!m.ready)return '';
  const kg=Math.abs(g.kgWeek).toFixed(2),dir=g.gap>0?'lose':'gain';
  return `<div class="sec">At your target</div>
    <div class="fr2"><span>You ate, on logged days</span><b>${fmt(m.eaten)} kcal</b></div>
    <div class="fr2"><span>Daily target${g.camp?'<small class="sb2">camp week: '+fmt(g.target)+'</small>':''}</span><b>${fmt(g.plan)} kcal</b></div>
    <div class="fr2"><span>Real burn</span><b>${fmt(m.est)} kcal</b></div>
    <div class="fr2"><span>${g.gap>=0?'Gap at the target':'Extra at the target'}</span><b class="${g.gap>=0?'gd':'wn'}">${fmt(Math.abs(g.gap))} kcal a day</b></div>
    <p class="ix-p">Hitting the target every day is about ${kg} kg a week to ${dir}. The target stays where it is: what you burn is not eaten back.</p>`;
}
function weeksBox(m){
  const wk=E.weeklyEnergy(8).filter(w=>w.ate!=null||w.weighIns>0);
  if(wk.length<2)return '';
  const mx=Math.max(3000,Math.max.apply(null,wk.map(w=>w.ate||0))*1.08,(m.est||m.prior)*1.08),burn=m.ready?m.est:m.prior;
  return `<div class="sec">Week by week<small class="sub">The bar is what you ate on logged days, the line is what you burn, the number is your trend.</small></div>
    <div class="ix-wks">${wk.map(w=>`<div class="ix-wk"><span>${wlabel(w.from,w.to)}<em>${w.logged}/${w.days} logged</em></span>
      <div class="ix-wb">${w.ate!=null?`<u style="width:${Math.round(w.ate/mx*100)}%"></u>`:''}<s style="left:${Math.round(burn/mx*100)}%"></s>${w.ate!=null?`<b>${fmt(w.ate)}</b>`:''}</div>
      <span class="ix-dk ${w.dw<-.02?'dn':w.dw>.02?'up':''}">${sgn(Math.round(w.dw*10)/10,1)} kg</span></div>`).join('')}</div>`;
}
function flatBox(){
  const pl=E.plateau();
  let head,body='';
  if(pl.weighIns<6){head=`<div class="ix-line">Needs 6 weigh-ins in two weeks to read the scale. You have ${pl.weighIns}.</div>`}
  else if(pl.camp){head=`<div class="ix-line">Camp week: the scale is meant to hold. Trend ${sgn(pl.dw,2)} kg in two weeks.</div>`}
  else if(!pl.flat){head=`<div class="ix-line good">The scale is moving: trend ${sgn(pl.dw,2)} kg in two weeks.</div>`}
  else{
    head=`<div class="ix-line">The scale has been flat for two weeks: trend ${sgn(pl.dw,2)} kg.</div>
      <div class="ix-qs">${E.PLATEAU_QS.map(q=>`<button class="chk" data-a="plq:${q.id}" aria-pressed="${!!pl.asked[q.id]}"><i>✓</i><span>${esc(q.t)}</span></button>`).join('')}</div>`;
    body=pl.lines.length?`<div class="ix-why">${pl.lines.map(l=>'<p>'+esc(l)+'</p>').join('')}</div>`:'';
  }
  return `<div class="sec">When the scale stands still</div>${head}${body}`;
}
function renderEnergy(){
  const d=E.day(),en=E.energyDay(),acts=E.actsOf(d),T=E.T(),gap=en.net,m=E.tdee(),g=E.gapPlan(m);
  const row=(l,v,s)=>`<div class="fr2"><span>${l}${s?'<small class="sb2">'+s+'</small>':''}</span><b>${v}</b></div>`;
  U.openSheet('Energy',
    `<div class="en3"><div><small>ATE</small><b>${fmt(en.eaten)}</b></div><div><small>BURNED</small><b>${fmt(en.out)}</b></div><div class="g"><small>${gap<=0?'DEFICIT':'EXTRA'}</small><b>${gap<=0?'−':'+'}${fmt(Math.abs(gap))}</b></div></div>
     <div class="ix-today">${row('Resting',fmt(en.rest)+' kcal',en.part?'so far today':'')}
     ${row(en.src==='samsung'?'Active (Samsung Health)':'Active',fmt(en.act)+' kcal')}
     ${acts.length?acts.map(a=>row((E.ACTS[a.type]||E.ACTS.other).t,(a.min?a.min+' min · ':'')+fmt(a.kcal||0)+' kcal',a.src==='samsung'?'from Samsung':'')).join(''):''}
     ${row('Eat today',fmt(T.kcal)+' kcal',T.camp?'camp week':'')}${row('Left to eat',fmt(Math.max(0,T.kcal-en.eaten))+' kcal')}</div>
     ${burnBox(m)}${gapBox(m,g)}${weeksBox(m)}${flatBox()}`,
    '<button class="btn ghost" data-a="close">Close</button>',{full:true});
}
A.energy=function(){F.play('nav');U.sh={type:'energy'};renderEnergy()};
A.plq=function(id){
  const on=!E.plateauAnswers()[id];E.setPlateauAnswer(id,on);F.play('tick',100);F.vib(5);
  U.keepScroll(renderEnergy);
};

/* ======================== Health ======================== */
/* One screen, nothing to scroll: five rings (one per area), all seventeen nutrients as bars, the one you tap in detail, and today's supplements. */
const STATE={good:'#7be0a8',ok:'#ffd58a',low:'#ff8f9d',none:'#5c5578',prog:'#a58bff'};
const AREA_SHORT={bones:'Bones',blood:'Blood',immune:'Immunity',muscle:'Muscle',heart:'Heart'};
const amt=(x,u)=>(x>=100?fmt(x):x>=10?x.toFixed(0):x.toFixed(1).replace(/\.0$/,''))+' '+u;
let hMode='week',hArea='',hNut='';
const stOf=(sh,max)=>sh==null?'none':sh>=.85?'good':sh>=.6?'ok':'low';
function ring(a,on){
  const v=hMode==='week'?a.score:a.today,st=hMode==='week'?a.state:(a.today>=.9?'good':'prog'),C=2*Math.PI*21,pct=v==null?0:Math.min(1,v);
  return `<button class="hl-r${on?' on':''}" data-a="harea:${a.id}" aria-pressed="${on}" aria-label="${esc(a.t)}: ${v==null?'no data':Math.round(v*100)+' percent'}">
    <svg viewBox="0 0 54 54" aria-hidden="true"><circle cx="27" cy="27" r="21" fill="none" stroke="rgba(255,255,255,.09)" stroke-width="5"/>
      <circle cx="27" cy="27" r="21" fill="none" stroke="${STATE[st]}" stroke-width="5" stroke-linecap="round" stroke-dasharray="${(C*pct).toFixed(1)} ${C.toFixed(1)}" transform="rotate(-90 27 27)" style="filter:drop-shadow(0 0 4px ${STATE[st]}88)"/>
      <text x="27" y="31.5" text-anchor="middle" font-size="13" font-weight="700" fill="#fff">${v==null?'–':Math.round(v*100)}</text></svg>
    <span>${AREA_SHORT[a.id]}</span></button>`;
}
function cell(n,dim,sel){
  const sh=hMode==='week'?n.pw:n.pt,st=hMode==='week'?stOf(n.pw):(n.pt>=.9?'good':'prog');
  const val=n.kind==='max'?(hMode==='week'?n.week:n.today)/n.target:sh,w=Math.min(100,Math.round((val||0)*100));
  return `<button class="hl-n${dim?' dim':''}${sel?' sel':''}" data-a="hnut:${n.k}" aria-pressed="${sel}" style="--c:${STATE[st]}">
    <span class="hl-nh"><b>${esc(n.name)}${n.kind==='max'?'<i>max</i>':''}</b><em>${Math.round((val||0)*100)}%</em></span>
    <span class="hl-bar"><u style="width:${w}%"></u>${n.kind==='max'?'<s></s>':''}</span></button>`;
}
function detail(n){
  if(!n)return `<div class="hl-d empty">Log meals for a few days and this fills in.</div>`;
  const r=n,wk=hMode==='week',st=wk?stOf(n.pw):(n.pt>=.9?'good':'prog'),word=wk?({good:'Strong',ok:'Fair',low:'Low',none:''}[st]):(n.pt>=.9?'Done':'So far');
  const left=r.kind==='min'?Math.max(0,r.target-r.today):Math.max(0,r.target-r.today);
  let src='';
  if(r.kind==='min'){const fx=E.fixFoods(r.k,3);src=fx.length?'<b>Best sources</b> '+fx.map(f=>esc(f.name)+' <i>'+amt(f.x,r.u)+'</i>').join(' · '):''}
  else{const top=(E.nutrients(E.day()).top[r.k]||[]).slice(0,3);src=top.length?'<b>Most of it today</b> '+top.map(t=>esc(t[0])+' <i>'+amt(t[1],r.u)+'</i>').join(' · '):'<b>Nothing logged with it today</b>'}
  return `<div class="hl-d" style="--c:${STATE[st]}"><div class="hl-dh"><b>${esc(HS.RDA.find(x=>x.k===r.k).t)}</b><button class="hl-all" data-a="nutri">All<i class="chev">${IC.chev}</i></button><span><em>${word}</em>${Math.round(((wk?r.pw:r.pt)||0)*100)}%${r.kind==='max'?' of limit':''}</span></div>
    <div class="hl-ds"><div><small>7-day avg</small><b>${amt(r.week,r.u)}</b></div><div><small>Today</small><b>${amt(r.today,r.u)}</b></div><div><small>${r.kind==='max'?'Room left':'Left today'}</small><b>${left>0?amt(left,r.u):'none'}</b></div><div><small>${r.kind==='max'?'Limit':'Target'}</small><b>${amt(r.target,r.u)}</b></div></div>
    ${src?`<div class="hl-src">${src}</div>`:''}</div>`;
}
U.views.health=function(){
  const areas=E.healthAreas(7),nuts=E.healthNutrients(7).sort((x,y)=>hMode==='week'?(x.pw||0)-(y.pw||0):(x.pt||0)-(y.pt||0)),days=areas[0].days;
  const sel=nuts.find(n=>n.k===hNut)||nuts[0],supps=E.supps();
  $('#screen').innerHTML=`<section class="hl">
    <header class="hl-top"><div><h1>HEALTH</h1><small>${hMode==='today'?'today so far':days?'7 days · '+days+' logged':'no meals logged yet'}</small></div>
      <div class="hl-seg" role="group" aria-label="Period"><button data-a="hmode:week" aria-pressed="${hMode==='week'}">7 DAYS</button><button data-a="hmode:today" aria-pressed="${hMode==='today'}">TODAY</button></div></header>
    <div class="hl-rings">${areas.map(a=>ring(a,hArea===a.id)).join('')}</div>
    <div class="hl-grid">${nuts.map(n=>cell(n,hArea&&n.areas.indexOf(hArea)<0,sel&&sel.k===n.k)).join('')}</div>
    ${detail(sel)}
    <div class="hl-sp" role="group" aria-label="Supplements today">${supps.map(sp=>`<button data-a="hsupp:${esc(sp.id)}" aria-pressed="${E.suppTaken(sp.id)}"><i>${E.suppTaken(sp.id)?'✓':'+'}</i>${esc(sp.t.replace('Calcium, magnesium, zinc, D3','Ca · Mg · Zn · D3').replace('Omega-3 fish oil','Omega-3').replace('Vitamin D3 + K2','D3 + K2'))}</button>`).join('')}<button class="hl-more" data-a="nutri">All</button></div>
  </section>`;
};
/* the Health tab is opened by name; U.healthSheet stays the Samsung Health sheet from ui-health.js (steps, sleep, burned) */
U.healthTab=function(){if(U.sh)U.closeSheetQuiet();U.tab='health';U.render(true)};
A.health=function(){U.healthTab()};
A.hmode=function(v){hMode=v==='today'?'today':'week';F.play('tick',90);U.render()};
A.harea=function(v){
  hArea=hArea===v?'':v;
  if(hArea){const m=E.healthNutrients(7).filter(n=>n.areas.indexOf(hArea)>=0).sort((x,y)=>(x.pw||0)-(y.pw||0))[0];if(m)hNut=m.k}
  F.play('tick',90);U.render();
};
A.hnut=function(v){hNut=v;F.play('tick',100);U.render()};
A.hsupp=function(id){const on=E.toggleSupp(id);F.play(on?'quest':'tick',80);F.vib(on?[10,20,10]:5);U.render()};
})();
