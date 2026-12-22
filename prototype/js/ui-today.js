/* ui-today.js: the Today screen of version 0.8. A slim top bar, the shadow hunter inside a halo of three rings (Move, Fuel, Recover), today's
   session and one big button, four quick chips and the energy line. Everything else lives one tap deeper. Loads after ui-home.js and takes over
   the home view, the next-move button, water and the activity sheet. */
(function(){
'use strict';
const HS=window.HS=window.HS||{};
const E=HS.E,F=HS.fx,U=HS.ui;
const esc=U.esc,fmt=U.fmt,cap=U.cap,IC=U.IC,$=U.$,A=U.act;
const EYE={eyes_ice:'#dff0ff',eyes_azure:'#5ec8ff',eyes_violet:'#b48cff',eyes_crimson:'#ff5a6e',eyes_gold:'#ffd76a'};
const prev={};

function streakChip(){
  const si=E.sparkInfo(),n=si.n,goal=E.sparkGoal(),met=E.pillarsMet(),lit=met>=goal;   /* the flame follows the pillars: taking food or water back can put it out again */
  return `<button class="hx-flame ${lit?'lit':n?'warm':'cold'}" data-a="streaks" id="skCard" aria-label="${n} day streak, ${si.freeLeft} free days left this week">${U.flame(lit||n?n:0)}<b>${n}</b></button>`;
}
function refreshStreak(){const el=$('#skCard');if(!el)return;const t=document.createElement('div');t.innerHTML=streakChip();el.replaceWith(t.firstElementChild)}

/* ---------------- what today is ---------------- */
const JNAME={knee:'knee',shoulder:'shoulder',wrist:'wrist',back:'back',recovery:'recovery'};
function dayLine(){
  const d=E.day(),plan=E.planFor(),rest=plan==='Rest'&&!d.sess,sess=d.sess||plan,rp=E.rehabProgress(),jn=JNAME[E.jointRegion()];
  const lifts=(HS.SESSION_PICKS[sess]||[]).length;
  if(d.workout==='done')return{t:sess,s:d.reh&&d.reh.done?'Session and rehab done':'Done. Cooldown next'};
  if(d.workout==='pain')return{t:sess,s:'Pain day. No penalty'};
  if(d.workout==='pass')return{t:sess,s:'Rest day taken'};
  if(d.workout==='lazy')return{t:sess,s:'Marked as skipped'};
  if(rest)return{t:'Rest',s:d.cardio||E.actMin(d)?'You moved today':'A walk, a swim or a game'};
  return{t:sess,s:lifts+' lifts, then '+(jn||'')+' rehab'};
}
/* the clock only suggests. A session that has been started stays first until it is finished, and once the app knows when the owner usually
   trains, the session comes before an open meal at that hour. Everything else is one tap away in the chips. */
const nextBase=U.nextMove;
U.nextMove=function(){
  const go=E.goingNow(),d0=E.day();
  if(go)return{id:'gym',ic:'gym',title:'Finish '+go.s,sub:'Tap when the lifts are done',reward:'+100',going:true};
  const mv=nextBase(),plan0=d0.sess||E.planFor(),ut=E.usualTime('start');
  if(U.MEALS.indexOf(mv.id)>=0&&ut&&!d0.workout&&plan0!=='Rest'&&!E.fatigued()&&E.nowMin()>=ut.min-40&&E.nowMin()<=ut.min+150)
    return{id:'gym',ic:'gym',title:'Train: '+plan0,sub:E.routine(plan0).length+' exercises',reward:'+100'};
  if(mv.id==='close'||mv.id==='rest'){
    /* ahead of the day: the next main meal still open comes first; only then is the day complete */
    const d=E.day(),open=['breakfast','lunch','dinner'].find(m=>!d.done[m]&&!d.skip[m]);
    if(open)return{id:open,ic:'plate',title:'Log '+open,sub:'Next up',reward:'+8'};
    return{id:'done',ic:'moon',title:'Day complete',sub:'Sleep is the last quest',reward:''};
  }
  return mv;
};
const moveBase=A.move;
A.move=function(){const mv=U.nextMove();if(mv.id==='done')return A.streaks();return moveBase()};
/* one tap for today's mess plate, straight from Today, with an undo */
A.quickMess=function(meal){
  const d=E.day(),before=d.items.length,n=E.addMessPlate(meal);if(!n)return;
  const r=E.finishMeal(meal);F.play('plate');F.vib([20,30,30]);
  U.undoToast(cap(meal)+': mess plate, '+r.k+' kcal',()=>{const dd=E.day();for(let i=dd.items.length-1;i>=before;i--)if(dd.items[i].meal===meal)E.removeItem(i);U.render()});
  U.render();
};
function quickMessBtn(mv){
  if(['breakfast','lunch','dinner'].indexOf(mv.id)<0)return '';
  const d=E.day();if(d.items.some(i=>i.meal===mv.id))return '';
  const p=E.messPlate(mv.id);if(!p.length)return '';
  const k=Math.round(p.reduce((a,x)=>a+E.nut(E.food(x.name),x.g).k,0));
  return `<button class="td-qm" data-a="quickMess:${mv.id}" aria-label="Log today's mess plate, ${fmt(k)} calories"><b>Mess plate</b><span>${fmt(k)} kcal</span></button>`;
}
function ctaOf(mv){
  const d=E.day(),sess=d.sess||E.planFor(),rest=E.planFor()==='Rest'&&!d.sess;
  if(mv.going)return{l:mv.title.toUpperCase(),r:mv.sub};
  if(mv.id==='gym')return{l:rest?'MOVE TODAY':'BEGIN '+String(sess).toUpperCase(),r:dayLine().s};
  if(mv.id==='rehab')return{l:'COOLDOWN',r:E.rehabProgress().total+' moves to finish the session'};
  if(mv.id==='done')return{l:'DAY COMPLETE',r:'Sleep is the last quest'};
  return{l:mv.title.replace(/^Log /,'LOG ').toUpperCase(),r:mv.sub};
}

/* ---------------- the three dials: Recovery, Strain, Sleep ---------------- */
const ZONE={green:'#7be0a8',yellow:'#ffd58a',red:'#ff7a8d'},STRAIN_C='#35e0ff',SLEEP_C='#b48cff';
function dial(o){
  const r=30,C=2*Math.PI*r,pct=o.pct==null?0:Math.max(0,Math.min(1,o.pct));
  const band=o.band?`<circle cx="40" cy="40" r="37.5" fill="none" stroke="#fff" stroke-opacity=".55" stroke-width="2.4" stroke-linecap="round" pathLength="100" stroke-dasharray="${((o.band[1]-o.band[0])*100).toFixed(1)} 200" stroke-dashoffset="${(-o.band[0]*100).toFixed(1)}" transform="rotate(-90 40 40)"/>`:'';
  return `<button class="td-dial${o.pct==null?' none':''}" data-a="dial:${o.id}" aria-label="${esc(o.aria)}">
    <svg viewBox="0 0 80 80" aria-hidden="true"><circle cx="40" cy="40" r="${r}" fill="none" stroke="#fff" stroke-opacity=".09" stroke-width="6"/>${band}
      <circle class="td-arc" cx="40" cy="40" r="${r}" fill="none" stroke="${o.color}" stroke-width="6" stroke-linecap="round" pathLength="100" stroke-dasharray="${(pct*100).toFixed(1)} 100" transform="rotate(-90 40 40)" style="filter:drop-shadow(0 0 4px ${o.color}88)"/></svg>
    <span class="td-dn"><b data-roll>${o.num}</b>${o.unit?'<i>'+o.unit+'</i>':''}</span>
    <em>${o.label}</em><small style="color:${o.subColor||'#a99bd6'}">${esc(o.sub)}</small></button>`;
}
function dialsHtml(W){
  const rec=W.recovery,str=W.strain,sl=W.sleep,B=W.band;
  const rz=rec.zone?ZONE[rec.zone]:'#6f6794';
  const recSub=rec.v==null?'Needs your sleep':rec.light==='red'?'Rehab only':rec.zone==='green'?'Ready to push':rec.zone==='yellow'?'Train as planned':'Go easy today';
  const strSub=W.over?'Past your range':rec.v==null?'So far today':'Aim '+B[0]+'–'+B[1];
  const slSub=sl.h==null?'Add your sleep':sl.short>0?'Short by '+fmtH(sl.short):'Slept enough';
  return `<div class="td-dials rise" style="--i:1">
    ${dial({id:'rec',pct:rec.v==null?null:rec.v/100,color:rz,num:rec.v==null?'–':rec.v,unit:rec.v==null?'':'%',label:'RECOVERY',sub:recSub,subColor:rec.v==null?'#a99bd6':rz,aria:'Recovery '+(rec.v==null?'not known yet':rec.v+' percent')+'. '+recSub})}
    ${dial({id:'str',pct:str.v/21,band:rec.v==null?null:[B[0]/21,B[1]/21],color:STRAIN_C,num:str.v.toFixed(1),unit:'',label:'STRAIN',sub:strSub,subColor:W.over?'#ffd58a':'#a99bd6',aria:'Strain '+str.v.toFixed(1)+' of 21. '+strSub})}
    ${dial({id:'sleep',pct:sl.h==null?null:sl.pct/100,color:SLEEP_C,num:sl.h==null?'–':fmtHm(sl.h),unit:'',label:'SLEEP',sub:slSub,subColor:sl.h==null?'#a99bd6':sl.zone==='green'?ZONE.green:sl.zone==='yellow'?ZONE.yellow:ZONE.red,aria:'Sleep '+(sl.h==null?'not logged':fmtH(sl.h))+'. '+slSub})}
  </div>`;
}
const fmtH=h=>{const m=Math.round(h*60);return Math.floor(m/60)+'h '+String(m%60).padStart(2,'0')+'m'};
const fmtHm=h=>{const m=Math.round(h*60);return Math.floor(m/60)+':'+String(m%60).padStart(2,'0')};
U.fmtH=fmtH;U.fmtHm=fmtHm;U.ZONE=ZONE;

/* ---------------- water: a bottle that fills ---------------- */
const BOTTLE='M16 4h12v8c0 4 10 6 10 18v34a6 6 0 0 1-6 6H12a6 6 0 0 1-6-6V30c0-12 10-14 10-18z';
const waterPct=()=>{const d=E.day(),c=E.cfg();return Math.max(0,Math.min(1,(d.water||0)/c.water))};
function waterChip(){
  const d=E.day(),c=E.cfg(),lv=waterPct(),y=70-lv*54,py=prev.wy!=null?prev.wy:70;
  return `<button class="td-water${d.waterHit?' hit':''}" data-a="water" id="tdWater" aria-label="Drink 250 millilitres. ${fmt(d.water||0)} of ${fmt(c.water)} millilitres.">
    <svg class="td-bot" viewBox="0 0 44 72" aria-hidden="true"><defs><clipPath id="tdclip"><path d="${BOTTLE}"/></clipPath></defs>
      <g clip-path="url(#tdclip)"><g class="wlev" id="tdLev" style="transform:translateY(${py}px)"><path class="wwave" d="M-30 0q7.500-5 15 0t15 0t15 0t15 0t15 0t15 0t15 0t15 0V80H-30z"/><path class="wwave b" d="M-22 2q7.500-5 15 0t15 0t15 0t15 0t15 0t15 0t15 0t15 0V80H-22z"/></g></g>
      <path class="botline" d="${BOTTLE}"/><rect class="botcap" x="17" y="1" width="10" height="4" rx="1.500"/></svg>
    <span class="td-wt"><b id="tdWl">${((d.water||0)/1000).toFixed(1)}<i>/${+(c.water/1000).toFixed(1)} L</i></b><small id="tdWs">${d.waterHit?'Target hit':'+250 ml'}</small></span></button>`;
}
/* ---------------- the screen ---------------- */
U.views.home=function(){
  const S=E.S(),cfg=E.cfg(),L=E.lv(),fat=E.fatigued(),d=E.day(),en=E.energyDay(),mv=U.nextMove(),cta=ctaOf(mv),line=dayLine(),W=E.whoop();
  const meals=Object.keys(d.done||{}).filter(m=>d.done[m]).length,tot=E.totals(d),pct=x=>Math.round(x*100),gap=en.net;
  const chip=(a,ok,big,lab)=>`<button class="td-c${ok?' ok':''}" data-a="${a}"><b>${big}</b><span>${lab}</span></button>`;
  const qm=quickMessBtn(mv);
  const undoHtml=E.canReopen()?`<span>${esc(line.t)}: ${esc(line.s.toLowerCase())}.</span> <button class="td-undo" data-a="reopen">Take it back</button>`:'';
  const chestHtml=E.chestReady()?`<button class="td-chest" data-a="chestOpen"><svg viewBox="0 0 64 56" aria-hidden="true"><path d="M6 26h52v26a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2z"/><path d="M6 26c0-12 10-20 26-20s26 8 26 20z"/></svg><span>${E.chestScore()>=5?'Epic chest ready':'Chest ready'}</span><i>OPEN</i></button>`:'';
  const ahead=E.aheadLine(),sayHtml=undoHtml+chestHtml;   /* a skipped day with three pillars lit offers both: take it back, and the chest */
  const h=`<div class="td${fat?' fat':''}">
    <header class="td-top rise" style="--i:0"><button class="td-id" data-a="tab:armory" aria-label="Your hunter"><b>${esc(cfg.name||'PLAYER')}</b><small>LEVEL ${L.L} · RANK ${L.rank}${L.locked||fat?' · LEVEL LOCKED':''}</small></button>${streakChip()}</header>
    <div class="td-xp" role="img" aria-label="Level progress ${pct(L.pct)} percent"><i id="xpFill" style="width:${prev.xp!=null?prev.xp:0}%"></i></div>
    ${dialsHtml(W)}
    <button class="td-hero rise" style="--i:2" data-a="poke" data-key="${esc(JSON.stringify(S.equip))+E.mood().key+(S.realm||'')}" aria-label="Poke your hunter">${HS.avatar.svg(S.equip,{mood:E.mood()})}</button>
    <p class="td-say ${sayHtml?'':ahead.tone}" id="bubble"${sayHtml?'':' data-a="ahead" role="button" tabindex="0"'}>${sayHtml||aheadHtml(ahead)}</p>
    ${U.aheadStrip?U.aheadStrip():''}
    <div class="td-cta rise" style="--i:3"><button class="td-go k-${mv.id}" data-a="move" aria-label="${esc(mv.title)}"><span><b>${esc(cta.l)}</b><small>${esc(cta.r)}</small></span><i>${IC.chev}</i></button>${qm}</div>
    <div class="td-chips rise" style="--i:4">${chip('node:weigh',d.weighed,d.weighed?'✓':'–','Check-in')}${chip('node:'+U.mealOpen(),meals>=2&&d.pAward,meals+'<i>/3</i>','<u data-roll>'+Math.round(tot.p)+'</u> g protein')}${trainChip()}${waterChip()}</div>
    <button class="td-en rise" style="--i:5" data-a="energy" aria-label="Ate ${fmt(en.eaten)} calories, burned ${fmt(en.out)}, ${gap<=0?'under':'over'} by ${fmt(Math.abs(gap))}. Tap to see what these mean.">
      <div><small>ATE</small><b data-roll>${fmt(en.eaten)}</b></div><div><small>BURNED</small><b data-roll>${fmt(en.out)}</b></div><div class="g${gap>0?' over':''}"><small>${gap<=0?'UNDER BY':'OVER BY'}</small><b data-roll>${fmt(Math.abs(gap))}</b></div></button>
  </div>`;
  U.paint(h);
  /* the level bar and the bottle move on from where they were: the new value goes in one frame later */
  const x1=L.pct*100,y1=70-waterPct()*54;
  if(prev.xp!==x1||prev.wy!==y1)requestAnimationFrame(()=>requestAnimationFrame(()=>{const x=$('#xpFill');if(x)x.style.width=x1+'%';prev.xp=x1;const lv=$('#tdLev');if(lv)lv.style.transform='translateY('+y1+'px)';prev.wy=y1}));
};
/* the arrow is tied to the last word, so it never sits on a line of its own */
const aheadHtml=l=>{const t=String(l.t).trim(),i=t.lastIndexOf(' ');return '<span>'+esc(t.slice(0,i+1))+'<span class="td-lw">'+esc(t.slice(i+1))+'<i class="td-ch">'+IC.chev+'</i></span></span>'};
/* the session is always one tap away, whatever the clock says */
function trainChip(){
  const d=E.day(),plan=d.sess||E.planFor(),rest=plan==='Rest',go=E.goingNow(),w=d.workout;
  const big=go?'ON':w==='done'?'✓':w==='pain'||w==='pass'?'Rest':w==='lazy'?'✕':rest?(E.actMin(d)>=20||d.cardio?'✓':'Move'):plan;
  const lab=go?'Finish '+go.s:w==='done'?plan+' done':w==='pain'?'Pain day':w==='pass'?'Day off':w==='lazy'?plan+' skipped':rest?'Rest day':'Train now';
  return `<button class="td-c td-tr${w==='done'||(rest&&big==='✓')?' ok':''}${go?' go':''}" data-a="node:gym" id="tdTrain"><b>${esc(big)}</b><span>${esc(lab)}</span></button>`;
}
/* the line under the hunter says how the day is going: what the body is ready for, or a voice line when you poke it */
let bubT=null;
U.bubble=function(txt,tone){
  const b=$('#bubble');if(!b)return;
  if(b.querySelector('.td-chest,.td-undo'))return;   /* the buttons in this line are not replaced by a voice line */
  clearTimeout(bubT);
  let l;
  if(txt)l={t:txt,tone:tone||'info'};
  else l=E.aheadLine();
  b.className='td-say '+l.tone;b.dataset.a='ahead';
  if(txt)b.textContent=l.t;else b.innerHTML=aheadHtml(l);
  U.play(b,[{opacity:0,transform:'translateY(4px)'},{opacity:1,transform:'none'}],320);
  if(txt&&$('#bubble')&&!E.canReopen())bubT=setTimeout(()=>{if(U.tab==='home'&&!U.sh&&$('#bubble'))U.bubble()},7000);
};
A.poke=function(){
  F.play('tap');F.vib(8);
  U.play($('.td-hero svg'),[{transform:'none'},{transform:'translateY(-22px) scale(1.06,.96)',offset:.35},{transform:'scale(.96,1.04)',offset:.7},{transform:'none'}],480,'ease-out');
  const d=E.day();pokes=pokes.filter(t=>Date.now()-t<8000);pokes.push(Date.now());
  if(pokes.length>=7&&!d.poked){d.poked=true;pokes=[];E.addAura(5);E.save();U.bubble('Okay okay, you are persistent. +5 XP. Now go do a quest.','good');F.burstCenter(30);return}
  if(Math.random()<.5){const k=E.situation();const t=k&&U.say('roast',k);if(t){U.bubble(t,'bad');return}}
  const qp=HS.VOICE.quips;U.bubble(qp[Math.floor(Math.random()*qp.length)],'info');
};
let pokes=[];
/* a skip, a pain day or a rest day tapped by mistake: one tap takes it back, and everything it cost comes back with it */
A.reopen=function(v){
  const k=v||E.dkey();
  if(U.act.ovClose)U.act.ovClose();
  if(E.reopenDay(k)){F.play('quest');U.sys('Taken back. The day is open again.','good',true);if(U.sh)U.closeSheet();else U.render()}
};

/* the sound button floats over the screen, so it steps aside once the screen is scrolled */
document.addEventListener('scroll',e=>{const t=e.target;if(t&&t.id==='screen')document.body.classList.toggle('scrolled',t.scrollTop>24)},true);
/* ---------------- water: a tap adds 250 ml, with an undo ---------------- */
let barT=null;
/* with a sheet open the bar sits just above the sheet's buttons, so Done stays free to tap; call it again if the buttons change height */
U.undoPlace=function(){
  const el=$('#undoBar');if(!el)return;
  const sh=$('#sheet'),ft=$('#shFoot');el.style.bottom=sh&&sh.classList.contains('on')&&ft&&ft.offsetHeight?Math.round(sh.getBoundingClientRect().bottom-ft.getBoundingClientRect().top+8)+'px':'';   /* the sheet sits on the bottom edge; measured this way it holds while the sheet slides in */
};
U.undoToast=function(msg,fn){
  let el=$('#undoBar');
  if(!el){el=document.createElement('div');el.id='undoBar';el.setAttribute('role','status');el.innerHTML='<span></span><button data-a="undoDo">Undo</button>';document.body.appendChild(el)}
  el.firstChild.textContent=msg;U.undoFn=fn;
  U.undoPlace();
  el.classList.add('on');
  clearTimeout(barT);barT=setTimeout(()=>{el.classList.remove('on');U.undoFn=null},8000);
};
A.undoDo=function(){const fn=U.undoFn;const el=$('#undoBar');if(el)el.classList.remove('on');U.undoFn=null;clearTimeout(barT);if(fn){fn();F.play('pick')}};
A.water=function(){
  const hit=E.addWater(250);
  if(hit){U.sys(U.hype('water')+' Water target done.','good',true);F.burstCenter(40,['#7fe3ff','#ffffff','#3aa8ff'])}
  F.play('tick',80);F.vib(8);
  U.undoToast('+250 ml \u00B7 '+((E.day().water||0)/1000).toFixed(2)+' L today',()=>{E.addWater(-250);U.render()});
  U.render();splash();
};
/* the bottle gives a small hop and a drop falls into it */
let splT=null;
function splash(){const w=$('#tdWater');if(!w)return;clearTimeout(splT);U.play(w.querySelector('.td-bot'),[{transform:'none'},{transform:'translateY(-4px) scale(1.06)',offset:.4},{transform:'none'}],420);w.classList.add('splash');splT=setTimeout(()=>{const e=$('#tdWater');if(e)e.classList.remove('splash')},720)}
A.waterUndo=function(){E.addWater(-250);F.play('tick',60);U.render()};
/* the energy window (what you ate, what you burn, the weeks) is in ui-insight.js */

/* ---------------- sports: badminton, swimming and the rest ---------------- */
const ACTDEF={badminton:45,swim:30,walk:30,run:20,cycle:30,other:30};
function actEst(t){return E.actKcal(t.min,t.type,t.level)}
function renderActivity(){
  const t=U.sh.tmp,d=E.day(),list=E.actsOf(d);
  U.openSheet('Add activity',
    `<div class="actt">${Object.keys(E.ACTS).map(k=>`<button class="act${t.type===k?' on':''}" data-a="acttype:${k}" aria-pressed="${t.type===k}">${E.ACTS[k].t}</button>`).join('')}</div>
     <div class="actmin"><button data-a="actmin:-5" aria-label="5 minutes less">−</button><div><b id="actM">${t.min}</b><span>minutes</span></div><button data-a="actmin:5" aria-label="5 minutes more">+</button></div>
     <div class="tg">${E.ACT_LEVELS.map(l=>`<button data-a="actlevel:${l[0]}" aria-pressed="${t.level===l[0]}">${l[1]}</button>`).join('')}</div>
     <div class="actest" id="actE">About ${fmt(actEst(t))} kcal burned</div>
     ${list.length?'<div class="sec">Today</div>'+list.map(a=>`<div class="actrow"><span>${(E.ACTS[a.type]||E.ACTS.other).t}</span><em>${a.min||0} min · ${fmt(a.kcal||0)} kcal${a.src==='samsung'?' · Samsung':''}</em>${a.src==='manual'?`<button data-a="actdel:${a.i}" aria-label="Remove">×</button>`:''}</div>`).join(''):''}`,
    '<button class="btn good" data-a="actsave">Save</button>');
}
A.activity=function(){F.play('nav');U.sh={type:'activity',tmp:{type:'badminton',min:ACTDEF.badminton,level:'normal'}};renderActivity()};
A.acttype=function(v){const t=U.sh.tmp;t.type=v;t.min=ACTDEF[v]||30;F.play('tick',100);U.keepScroll(renderActivity)};
A.actmin=function(v){const t=U.sh.tmp;t.min=Math.max(5,Math.min(480,t.min+ +v));F.play('tick',120);$('#actM').textContent=t.min;$('#actE').textContent='About '+fmt(actEst(t))+' kcal burned'};
A.actlevel=function(v){U.sh.tmp.level=v;F.play('tick',100);U.keepScroll(renderActivity)};
A.actdel=function(v){E.removeActivity(+v);F.play('tick',60);U.keepScroll(renderActivity)};
A.actsave=function(){
  const t=U.sh.tmp,r=E.logActivity({type:t.type,min:t.min,level:t.level});
  if(!r)return;
  F.play('quest');F.vib([12,24,12]);U.closeSheet();
  U.sys((E.ACTS[r.type]||E.ACTS.other).t+' logged: '+r.min+' min, about '+fmt(r.kcal)+' kcal'+(r.first?'. +30 XP':'')+'.','good',true);
};
E.on('activity',()=>{if(U.tab==='home'&&!U.sh)U.render()});
})();
