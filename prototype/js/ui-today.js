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

/* ---------------- the shadow hunter: one dark silhouette, rim-lit, eyes in the colour of the gaze you wear ---------------- */
function shadow(eye,id){
  return `<svg viewBox="0 0 220 380" class="hx-sil" aria-hidden="true"><defs>
    <linearGradient id="cl${id}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#1c1134"/><stop offset="1" stop-color="#05030c"/></linearGradient>
    <linearGradient id="rm${id}" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#e2d3ff"/><stop offset=".5" stop-color="var(--glow)"/><stop offset="1" stop-color="#3a2290"/></linearGradient>
    <radialGradient id="ey${id}"><stop offset="0" stop-color="#fff"/><stop offset=".4" stop-color="${eye}"/><stop offset="1" stop-color="${eye}" stop-opacity="0"/></radialGradient>
    <filter id="bl${id}" x="-60%" y="-30%" width="220%" height="160%"><feGaussianBlur stdDeviation="6"/></filter></defs>
  <path d="M150 150 C190 190 214 290 206 350 C190 330 176 350 160 340 C150 300 150 220 138 160 Z" fill="url(#cl${id})" stroke="url(#rm${id})" stroke-width="1.2"/>
  <path d="M72 112 C52 150 30 250 22 352 C44 340 60 356 80 346 C96 356 120 356 138 346 C160 356 176 340 182 336 C176 250 156 150 140 112 Q106 96 72 112Z" fill="url(#cl${id})" stroke="url(#rm${id})" stroke-width="1.4"/>
  <path d="M86 150 C80 220 72 290 70 344 M110 130 C112 220 112 290 110 350 M132 150 C138 220 148 290 152 344" fill="none" stroke="#6a45d6" stroke-opacity=".45"/>
  <path d="M62 118 Q48 108 40 126 Q54 140 76 136Z" fill="#0d0820" stroke="url(#rm${id})" stroke-width="1.4"/><path d="M150 118 Q168 106 178 126 Q162 140 142 136Z" fill="#0d0820" stroke="url(#rm${id})" stroke-width="1.4"/>
  <path d="M110 38 C96 38 86 48 86 62 C86 78 96 92 110 98 C124 92 134 78 134 62 C134 48 124 38 110 38Z" fill="#0a0618" stroke="url(#rm${id})" stroke-width="1.4"/>
  <path d="M88 52 L80 22 L96 40 L110 14 L124 40 L140 22 L132 52" fill="#0a0618" stroke="url(#rm${id})" stroke-width="1.4" stroke-linejoin="round"/>
  <path d="M92 66 L106 70 L106 73 L93 70Z M128 66 L114 70 L114 73 L127 70Z" fill="${eye}"/><circle cx="99" cy="69" r="9" fill="url(#ey${id})" opacity=".9"/><circle cx="121" cy="69" r="9" fill="url(#ey${id})" opacity=".9"/>
  <path d="M110 124 L120 140 L110 156 L100 140Z" fill="none" stroke="#b69bff" stroke-width="1.2"/>
  <path d="M180 170 L196 352" stroke="var(--glow)" stroke-width="9" stroke-linecap="round" opacity=".35" filter="url(#bl${id})"/><path d="M180 170 L196 352" stroke="#e9dcff" stroke-width="2.4" stroke-linecap="round"/><path d="M172 166 L190 172" stroke="#b69bff" stroke-width="3" stroke-linecap="round"/></svg>`;
}
/* a partial ring (78 percent of a circle, open at the bottom) */
function arc(r,w,pct,c){
  const C=2*Math.PI*r,span=.78,len=C*span,rot='rotate(131 195 200)';
  return `<circle cx="195" cy="200" r="${r}" fill="none" stroke="${c}" stroke-opacity=".16" stroke-width="${w}" stroke-linecap="round" stroke-dasharray="${len.toFixed(1)} ${C.toFixed(1)}" transform="${rot}"/>
    <circle class="hx-arc" cx="195" cy="200" r="${r}" fill="none" stroke="${c}" stroke-width="${w}" stroke-linecap="round" stroke-dasharray="${(len*Math.max(.005,pct)).toFixed(1)} ${C.toFixed(1)}" transform="${rot}" style="filter:drop-shadow(0 0 5px ${c})"/>`;
}
function ticks(){
  let o='';
  for(let i=0;i<90;i++){const a=i/90*Math.PI*2,r=168,l=i%5?3:7;o+=`<line x1="${(195+Math.cos(a)*r).toFixed(1)}" y1="${(200+Math.sin(a)*r).toFixed(1)}" x2="${(195+Math.cos(a)*(r+l)).toFixed(1)}" y2="${(200+Math.sin(a)*(r+l)).toFixed(1)}" stroke="#b69bff" stroke-opacity="${i%5?.16:.38}"/>`}
  return o;
}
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
const nextBase=U.nextMove;
U.nextMove=function(){
  const mv=nextBase();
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
  return `<button class="hx-qm" data-a="quickMess:${mv.id}"><b>Today's mess plate</b><span>${p.length} dishes · ${fmt(k)} kcal</span></button>`;
}
function ctaOf(mv){
  const d=E.day(),sess=d.sess||E.planFor();
  if(mv.id==='gym')return{l:E.planFor()==='Rest'&&!d.sess?'MOVE':'BEGIN',r:(HS.SESSION_PICKS[sess]||[]).length+' lifts'};
  if(mv.id==='rehab')return{l:'COOLDOWN',r:E.rehabProgress().total+' moves'};
  if(mv.id==='done')return{l:'ALL DONE',r:''};
  return{l:mv.title.replace(/^Log /,'LOG ').toUpperCase(),r:mv.sub.length>22?'':mv.sub};
}

/* ---------------- the screen ---------------- */
U.views.home=function(){
  const S=E.S(),cfg=E.cfg(),L=E.lv(),fat=E.fatigued(),d=E.day(),R=E.rings(),en=E.energyDay(),mv=U.nextMove(),cta=ctaOf(mv),line=dayLine();
  const eye=EYE[S.equip.eyes]||'#ff5a6e',meals=Object.keys(d.done||{}).filter(m=>d.done[m]).length,tot=E.totals(d),T=E.T();
  const pct=x=>Math.round(x*100),gap=en.net,wt=d.water||0;
  const chip=(a,ok,big,lab)=>`<button class="hx-c${ok?' ok':''}" data-a="${a}"><b>${big}</b><span>${lab}</span></button>`;
  const h=`<div class="hx${fat?' fat':''}"><div class="hx-fog"></div><div class="hx-dots"></div>
    <header class="hx-top rise" style="--i:0"><button class="hx-id" data-a="tab:armory" aria-label="Your hunter"><b>${esc(cfg.name||'PLAYER')}</b><small>LV ${L.L} · ${L.rank} RANK${L.locked?' · LOCKED':''}${fat?' · FATIGUED':''}</small></button>${streakChip()}</header>
    <div class="hx-xp" role="img" aria-label="Level progress ${pct(L.pct)} percent"><i id="xpFill" style="width:${prev.xp!=null?prev.xp:0}%"></i></div>
    <section class="hx-halo rise" style="--i:1">
      <svg viewBox="0 0 390 420" class="hx-rings" aria-hidden="true">${ticks()}${arc(150,5,R.move,'#35e0ff')}${arc(138,5,R.fuel,'#ffb23d')}${arc(126,5,R.recover,'#b48cff')}</svg>
      <button class="hx-hunter" data-a="poke" aria-label="Poke your hunter">${shadow(eye,'h')}</button>
      <div class="hx-leg" role="img" aria-label="Move ${pct(R.move)}, Fuel ${pct(R.fuel)}, Recover ${pct(R.recover)} percent"><span><i style="background:#35e0ff"></i>MOVE ${pct(R.move)}</span><span><i style="background:#ffb23d"></i>FUEL ${pct(R.fuel)}</span><span><i style="background:#b48cff"></i>RECOVER ${pct(R.recover)}</span></div>
    </section>
    <p class="hx-say info" id="bubble"></p>
    <section class="hx-sheet rise" style="--i:2"><div class="hx-grab"></div>
      <div class="hx-day"><small>TODAY</small><b>${esc(line.t)}</b><em>${esc(line.s)}</em>${E.canReopen()?'<button class="hx-undo" data-a="reopen">Take it back</button>':''}</div>
      <button class="hx-go k-${mv.id}" data-a="move" aria-label="${esc(mv.title)}"><span>${esc(cta.l)}</span><i>${esc(cta.r)}</i></button>
      <div class="hx-chips">${chip('node:weigh',d.weighed,d.weighed?'✓':'–','Check-in')}${chip('node:'+U.mealOpen(),meals>=2,meals+'/3','Meals')}${chip('node:protein',d.pAward,Math.round(tot.p),'Protein g')}${chip('water',d.waterHit,(wt/1000).toFixed(1),'Water L')}</div>
      ${quickMessBtn(mv)}
      ${E.chestReady()?'<button class="hx-chest" data-a="chestOpen"><svg viewBox="0 0 64 56" aria-hidden="true"><path d="M6 26h52v26a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2z"/><path d="M6 26c0-12 10-20 26-20s26 8 26 20z"/><path d="M30 26v12h4V26" class="b"/></svg><span>'+(E.chestScore()>=5?'Epic chest ready':'Rare chest ready \u00b7 '+(5-E.chestScore())+' more for Epic')+'</span><i>OPEN</i></button>':''}
      <button class="hx-act" data-a="activity">+ Badminton, swimming or a walk${E.actMin(d)?' · '+E.actMin(d)+' min today':''}</button>
      <button class="hx-en" data-a="energy" aria-label="Energy: eaten ${fmt(en.eaten)}, burned ${fmt(en.out)}, gap ${fmt(gap)}">
        <div><small>ATE</small><b>${fmt(en.eaten)}</b></div><div><small>BURNED</small><b>${fmt(en.out)}</b></div><div class="g"><small>${gap<=0?'DEFICIT':'EXTRA'}</small><b>${gap<=0?'':'+'}${fmt(Math.abs(gap))}</b></div></button>
    </section></div>`;
  $('#screen').innerHTML=h;
  U.bubble();
  requestAnimationFrame(()=>{const x=$('#xpFill');if(!x)return;x.style.width=(L.pct*100)+'%';prev.xp=L.pct*100});
};
U.bubble=function(txt,tone){
  const b=$('#bubble');if(!b)return;
  const l=txt?{t:txt,tone:tone||'info'}:U.bubbleLine();
  b.className='hx-say '+l.tone;b.textContent=l.t;
  b.classList.remove('pop');void b.offsetWidth;b.classList.add('pop');
};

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
U.undoToast=function(msg,fn){
  let el=$('#undoBar');
  if(!el){el=document.createElement('div');el.id='undoBar';el.setAttribute('role','status');el.innerHTML='<span></span><button data-a="undoDo">Undo</button>';document.body.appendChild(el)}
  el.firstChild.textContent=msg;U.undoFn=fn;
  /* with a sheet open the bar sits just above the sheet's buttons, so Done stays free to tap */
  const sh=$('#sheet'),ft=$('#shFoot');el.style.bottom=sh&&sh.classList.contains('on')&&ft&&ft.offsetHeight?Math.round(sh.getBoundingClientRect().bottom-ft.getBoundingClientRect().top+8)+'px':'';   /* the sheet sits on the bottom edge; measured this way it holds while the sheet slides in */
  el.classList.add('on');
  clearTimeout(barT);barT=setTimeout(()=>{el.classList.remove('on');U.undoFn=null},8000);
};
A.undoDo=function(){const fn=U.undoFn;const el=$('#undoBar');if(el)el.classList.remove('on');U.undoFn=null;clearTimeout(barT);if(fn){fn();F.play('pick')}};
A.water=function(){
  const hit=E.addWater(250);
  if(hit){U.sys(U.hype('water')+' Water target done.','good',true);F.burstCenter(40,['#7fe3ff','#ffffff','#3aa8ff'])}
  F.play('tick',80);F.vib(8);
  U.undoToast('+250 ml \u00B7 '+((E.day().water||0)/1000).toFixed(2)+' L today',()=>{E.addWater(-250);U.render()});
  U.render();
};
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
