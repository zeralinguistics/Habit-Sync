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
    return `<div class="ix-box"><div class="ix-h"><small>YOUR REAL BURN</small></div>
      <div class="ix-big"><b>${fmt(m.prior)}</b><span>kcal a day, from your height, age and weight</span></div>
      <div class="ix-bar"><i style="width:${w}%"></i></div>
      <p class="ix-p">${Math.min(m.logged,6)} of 6 logged days · ${Math.min(m.weighIns,4)} of 4 weigh-ins${m.days<10?' · day '+m.days+' of 10':''}. Log two meals a day and weigh in, and it learns what you really burn.</p></div>`;
  }
  const rows=[['Log and scale',m.est,'me'],m.samsung?['Samsung Health',m.samsung.avg,'']:null,['Formula',m.prior,'']].filter(Boolean);
  const mx=Math.max.apply(null,rows.map(r=>r[1]))*1.05;
  return `<div class="ix-box"><div class="ix-h"><small>YOUR REAL BURN</small></div>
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
  const wk=E.weeklyEnergy(8).filter(w=>w.ate!=null||w.weighIns>0).slice(innerHeight<700?-3:-4);
  if(wk.length<2)return '';
  const mx=Math.max(3000,Math.max.apply(null,wk.map(w=>w.ate||0))*1.08,(m.est||m.prior)*1.08),burn=m.ready?m.est:m.prior;
  return `<div class="sec">Week by week<small class="sub">Bar: what you ate. Line: what you burn. Right: how your weight moved.</small></div>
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
/* the three numbers say what they mean in one tap; the rest is split in two short tabs so each fits one screen */
let eTab='today',eHelp='';
const EHELP={ate:'Food you have logged today.',burn:'What your body has used so far today: resting plus movement. It keeps growing until night.',gap:'Burned minus ate, so far today. Your eating target stays the same: do not eat the burn back.'};
function realBurn(m,g){
  if(!m.ready){
    return `<div class="ix-box"><div class="ix-h"><small>YOUR NORMAL DAY</small></div>
      <div class="ix-big"><b>${fmt(m.prior)}</b><span>kcal a day</span></div>
      <p class="ix-p">Log your meals and your weight for two weeks and this becomes your own number.</p></div>`;
  }
  const kg=Math.abs(g.kgWeek).toFixed(1),dir=g.gap>0?'lose':'gain';
  return `<div class="ix-box"><div class="ix-h"><small>YOUR NORMAL DAY</small></div>
    <div class="ix-big"><b>${fmt(m.est)}</b><span>kcal a day</span></div>
    <p class="ix-p">What you burn on an ordinary day, worked out from ${m.logged} logged days and your scale. Eating your target every day is about ${kg} kg a week to ${dir}.</p></div>`;
}
function energyToday(en,acts,T,m,g){
  const row=(l,v,s)=>`<div class="fr2"><span>${l}${s?'<small class="sb2">'+s+'</small>':''}</span><b>${v}</b></div>`;
  const left=Math.max(0,T.kcal-en.eaten);
  return `<div class="ix-today">${row('Resting',fmt(en.rest)+' kcal','your body at rest, so far today')}
    ${row('Moving',fmt(en.act)+' kcal',en.src==='samsung'?'steps, lifting and sport':'your sessions and walking today')}
    ${acts.slice(0,2).map(a=>row((E.ACTS[a.type]||E.ACTS.other).t,(a.min?a.min+' min · ':'')+fmt(a.kcal||0)+' kcal','')).join('')}
    ${row('Left to eat',fmt(left)+' kcal','of '+fmt(T.kcal)+' today'+(T.camp?' · camp week':''))}</div>${realBurn(m,g)}`;
}
function energyWeeks(m){
  return (weeksBox(m)||'<p class="ix-p">The weeks fill in as you log meals and weigh in.</p>')+flatBox();
}
function renderEnergy(){
  const d=E.day(),en=E.energyDay(),acts=E.actsOf(d),T=E.T(),gap=en.net,m=E.tdee(),g=E.gapPlan(m),under=gap<=0;
  const say=eHelp?EHELP[eHelp]:(under?`You have eaten ${fmt(Math.abs(gap))} kcal less than your body has used so far today.`:`You have eaten ${fmt(Math.abs(gap))} kcal more than your body has used so far today.`);
  const tri=(k,l,v,cls)=>`<button class="${cls||''}${eHelp===k?' on':''}" data-a="enhelp:${k}" aria-pressed="${eHelp===k}"><small>${l}</small><b>${v}</b></button>`;
  U.openSheet('Energy',
    `<div class="en3">${tri('ate','ATE',fmt(en.eaten))}${tri('burn','BURNED',fmt(en.out))}${tri('gap',under?'UNDER BY':'OVER BY',fmt(Math.abs(gap)),under?'g':'g over')}</div>
     <p class="en-say ${eTab}" id="enSay">${esc(say)}</p>
     <div class="hl-seg en-tabs" role="group" aria-label="Energy view"><button data-a="entab:today" aria-pressed="${eTab==='today'}">Today</button><button data-a="entab:weeks" aria-pressed="${eTab==='weeks'}">WEEKS</button></div>
     ${eTab==='today'?energyToday(en,acts,T,m,g):energyWeeks(m)}`,
    '<button class="btn ghost" data-a="close">Close</button>',{full:true});
}
A.enhelp=function(k){eHelp=eHelp===k?'':k;F.play('tick',110);U.keepScroll(renderEnergy)};
A.entab=function(k){eTab=k==='weeks'?'weeks':'today';F.play('tick',100);renderEnergy()};
A.energy=function(){F.play('nav');U.sh={type:'energy'};eHelp='';eTab='today';renderEnergy()};
A.plq=function(id){
  const on=!E.plateauAnswers()[id];E.setPlateauAnswer(id,on);F.play('tick',100);F.vib(5);
  U.keepScroll(renderEnergy);
};

/* ======================== Health ======================== */
/* One screen, nothing to scroll: five rings (one per area), all seventeen nutrients as bars, the one you tap in detail, and today's supplements. */
const STATE={good:'#7be0a8',ok:'#ffd58a',low:'#ff8f9d',none:'#5c5578',prog:'#a58bff'};
const AREA_SHORT={bones:'Bones',blood:'Blood',immune:'Immunity',muscle:'Muscle',heart:'Heart'};
const amt=(x,u)=>(x>=100?fmt(x):x>=10?x.toFixed(0):x.toFixed(1).replace(/\.0$/,''))+' '+u;
let hMode='today',hPick=false,hArea='',hNut='';   /* until a period is picked: today once something was eaten, the week before that */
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
const lcf=t=>/^[A-Z][a-z]/.test(t)?t.charAt(0).toLowerCase()+t.slice(1):t;
function fixLine(r){
  const seen=new Set(),nm=E.fixFoods(r.k,6).map(f=>f.name.split(/[,(]/)[0].trim()).filter(x=>x&&!seen.has(x)&&seen.add(x)).slice(0,3).map(lcf);
  if(!nm.length)return '';
  return 'Add '+(nm.length>1?nm.slice(0,-1).join(', ')+' or '+nm[nm.length-1]:nm[0])+'.';
}
function detail(n,first){
  if(!n)return `<div class="hl-d empty">Log a meal and this fills in.</div>`;
  const r=n,wk=hMode==='week',sh=(wk?r.pw:r.pt)||0,st=wk?stOf(r.pw):(r.pt>=.9?'good':r.pt>=.5?'ok':'low');
  const left=Math.max(0,r.target-r.today),nm=esc(HS.RDA.find(x=>x.k===r.k).t);
  let head,body='';
  if(r.kind==='min'){
    head=st==='good'?nm+' is covered':st==='low'?'Low on '+nm:nm+': getting there';
    body=st==='good'?'Nothing to fix here.':fixLine(r)||'Eat more of it today.';
  }else{
    const top=(E.nutrients(E.day()).top[r.k]||[]).slice(0,2).map(t=>lcf(esc(t[0].split(/[,(]/)[0].trim())));
    const over=(wk?r.week:r.today)>r.target;   /* the share is capped at 1, so the limit is judged on the amounts */
    head=over?nm+' is over the limit':nm+' is within the limit';
    body=over?(top.length?'Most of it came from '+top.join(' and ')+'.':'Go lighter for the rest of the day.'):'Room left: '+amt(left,r.u)+'.';
  }
  return `<div class="hl-d ${st}" style="--c:${STATE[st]}">${first?'<small class="hl-fx">FIX FIRST</small>':''}<div class="hl-dh"><b>${head}</b><button class="hl-all" data-a="nutri">All<i class="chev">${IC.chev}</i></button></div>
    <p class="hl-fix">${body}</p>
    <div class="hl-ds"><div><small>${wk?'7-day avg':'Today'}</small><b>${amt(wk?r.week:r.today,r.u)}</b></div><div><small>${r.kind==='max'?'Room left':'Still needed'}</small><b>${left>0?amt(left,r.u):'none'}</b></div><div><small>${r.kind==='max'?'Limit':'Target'}</small><b>${amt(r.target,r.u)}</b></div></div></div>`;
}
U.views.health=function(){
  if(!hPick)hMode=E.day().items.length||!E.healthAreas(7)[0].days?'today':'week';
  const areas=E.healthAreas(7),nuts=E.healthNutrients(7).sort((x,y)=>hMode==='week'?(x.pw||0)-(y.pw||0):(x.pt||0)-(y.pt||0)),days=areas[0].days;
  const all7=E.healthNutrients(7),fixN=all7.filter(n=>n.kind==='min'&&(n.pt||0)<.9).sort((x,y)=>(x.pw||0)-(y.pw||0))[0]||null;
  const sel=nuts.find(n=>n.k===hNut)||(hMode==='today'&&fixN?nuts.find(n=>n.k===fixN.k):null)||nuts[0],supps=E.supps(),isFix=!!(fixN&&sel&&sel.k===fixN.k&&hMode==='today'&&!hNut);
  U.paint(`<section class="hl">
    <header class="hl-top"><button class="hl-b" data-a="tab:stats" aria-label="Back to Stats">${IC.chev}</button><div><h1>Nutrients</h1><small>${hMode==='today'?'today so far':days?'7 days · '+days+' logged':'no meals logged yet'}</small></div>
      <div class="hl-seg" role="group" aria-label="Period"><button data-a="hmode:today" aria-pressed="${hMode==='today'}">Today</button><button data-a="hmode:week" aria-pressed="${hMode==='week'}">7 days</button></div></header>
    <div class="hl-rings">${areas.map(a=>ring(a,hArea===a.id)).join('')}</div>
    <div class="hl-grid">${nuts.map(n=>cell(n,hArea&&n.areas.indexOf(hArea)<0,sel&&sel.k===n.k)).join('')}</div>
    ${detail(sel,isFix)}
    <div class="hl-sp" role="group" aria-label="Supplements today">${supps.map(sp=>`<button data-a="hsupp:${esc(sp.id)}" aria-pressed="${E.suppTaken(sp.id)}"><i>${E.suppTaken(sp.id)?'✓':'+'}</i>${esc(sp.t.replace('Calcium, magnesium, zinc, D3','Ca · Mg · Zn · D3').replace('Omega-3 fish oil','Omega-3').replace('Vitamin D3 + K2','D3 + K2'))}</button>`).join('')}<button class="hl-more" data-a="nutri">All</button></div>
  </section>`);
};
/* the Health tab is opened by name; U.healthSheet stays the Samsung Health sheet from ui-health.js (steps, sleep, burned) */
U.healthTab=function(){if(U.sh)U.closeSheetQuiet();U.tab='health';U.render(true)};
A.health=function(){U.healthTab()};
A.hmode=function(v){hPick=true;hMode=v==='today'?'today':'week';hNut='';F.play('tick',90);U.render()};
A.harea=function(v){
  hArea=hArea===v?'':v;
  if(hArea){const m=E.healthNutrients(7).filter(n=>n.areas.indexOf(hArea)>=0).sort((x,y)=>(x.pw||0)-(y.pw||0))[0];if(m)hNut=m.k}
  F.play('tick',90);U.render();
};
A.hnut=function(v){hNut=v;F.play('tick',100);U.render()};
A.hsupp=function(id){const on=E.toggleSupp(id);F.play(on?'quest':'tick',80);F.vib(on?[10,20,10]:5);U.render()};
})();
