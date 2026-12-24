/* ui-today.js: the Today screen, calm since version 0.13. From the top: your name (Settings is behind it) and the streak, three rings, the hunter, one sentence
   (what your own log says today), one big button (the next move) and the day line (how many of the six are done; it opens the day sheet).
   Everything you can add is behind the plus in the dock (ui-add.js). Loads after ui-home.js and takes over the home view, the next-move button and water. */
(function(){
'use strict';
const HS=window.HS=window.HS||{};
const E=HS.E,F=HS.fx,U=HS.ui;
const esc=U.esc,fmt=U.fmt,cap=U.cap,IC=U.IC,$=U.$,A=U.act;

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
/* one tap for today's mess plate, from the plus, with an undo */
A.quickMess=function(meal){
  const d=E.day(),before=d.items.length,n=E.addMessPlate(meal);if(!n)return;
  const r=E.finishMeal(meal);F.play('plate');F.vib([20,30,30]);
  U.undoToast(cap(meal)+': mess plate, '+r.k+' kcal',()=>{const dd=E.day();for(let i=dd.items.length-1;i>=before;i--)if(dd.items[i].meal===meal)E.removeItem(i);U.render()});
  U.render();
};
function ctaOf(mv){
  const d=E.day(),sess=d.sess||E.planFor(),rest=E.planFor()==='Rest'&&!d.sess;
  if(mv.going)return{l:mv.title,r:mv.sub};
  if(mv.id==='gym')return{l:rest?'Move today':'Start '+sess,r:dayLine().s};
  if(mv.id==='rehab')return{l:'Cooldown',r:E.rehabProgress().total+' moves to finish the session'};
  if(mv.id==='done')return{l:'Day complete',r:'Sleep is the last quest'};
  return{l:mv.title,r:mv.sub};
}

/* ---------------- the three dials: Recovery, Strain, Sleep ---------------- */
const ZONE={green:'#7be0a8',yellow:'#ffd58a',red:'#ff7a8d'},STRAIN_C='#35e0ff',SLEEP_C='#b48cff';
function dial(o){
  const pct=o.pct==null?0:Math.max(0,Math.min(1,o.pct));
  const band=o.band?`<circle class="bd" cx="44" cy="44" r="42" pathLength="100" stroke-dasharray="${((o.band[1]-o.band[0])*100).toFixed(1)} 200" stroke-dashoffset="${(-o.band[0]*100).toFixed(1)}" transform="rotate(-90 44 44)"/>`:'';
  return `<button class="td-dial${o.pct==null?' none':''}" style="--c:${o.color}" data-a="dial:${o.id}" aria-label="${esc(o.aria)}">
    <span class="td-dw"><svg viewBox="0 0 88 88" aria-hidden="true"><circle class="tk" cx="44" cy="44" r="36"/>${band}<circle class="td-arc" cx="44" cy="44" r="36" pathLength="100" stroke-dasharray="${(pct*100).toFixed(1)} 100" transform="rotate(-90 44 44)"/></svg>
    <span class="td-dn"><b data-roll>${o.num}</b>${o.unit?'<i>'+o.unit+'</i>':''}</span></span><em>${o.label}</em></button>`;
}
function dialsHtml(W){
  const rec=W.recovery,str=W.strain,sl=W.sleep,B=W.band,none=rec.v==null;
  const rs=none?'Needs your sleep':rec.light==='red'?'Rehab only':rec.zone==='green'?'Ready to push':rec.zone==='yellow'?'Train as planned':'Go easy today';
  const ss=W.over?'Past your range':none?'So far today':'Aim for '+B[0]+' to '+B[1],ls=sl.h==null?'Add your sleep':sl.short>0?'Short by '+fmtH(sl.short):'Slept enough';
  return `<div class="td-dials rise" style="--i:1">
    ${dial({id:'rec',pct:none?null:rec.v/100,color:rec.zone?ZONE[rec.zone]:'#6f6794',num:none?'–':rec.v,unit:none?'':'%',label:'Recovery',aria:'Recovery '+(none?'not known yet':rec.v+' percent')+'. '+rs})}
    ${dial({id:'str',pct:str.v/21,band:none?null:[B[0]/21,B[1]/21],color:STRAIN_C,num:str.v.toFixed(1),label:'Strain',aria:'Strain '+str.v.toFixed(1)+' of 21. '+ss})}
    ${dial({id:'sleep',pct:sl.h==null?null:sl.pct/100,color:SLEEP_C,num:sl.h==null?'–':fmtHm(sl.h),label:'Sleep',aria:'Sleep '+(sl.h==null?'not logged':fmtH(sl.h))+'. '+ls})}
  </div>`;
}
const fmtH=h=>{const m=Math.round(h*60);return Math.floor(m/60)+'h '+String(m%60).padStart(2,'0')+'m'};
const fmtHm=h=>{const m=Math.round(h*60);return Math.floor(m/60)+':'+String(m%60).padStart(2,'0')};
U.fmtH=fmtH;U.fmtHm=fmtHm;U.ZONE=ZONE;

/* ---------------- the screen ---------------- */
let litWas=null;
U.views.home=function(){
  const S=E.S(),cfg=E.cfg(),L=E.lv(),fat=E.fatigued(),mv=U.nextMove(),cta=ctaOf(mv),line=dayLine(),W=E.whoop(),met=E.pillarsMet(),goal=E.sparkGoal(),wait=U.waiting();
  /* a skipped day with three pillars lit offers both: take it back, and the chest. They stand in for the sentence. */
  const undoHtml=E.canReopen()?`<span>${esc(line.t)}: ${esc(line.s.toLowerCase())}.</span> <button class="td-undo" data-a="reopen">Take it back</button>`:'';
  const chestHtml=E.chestReady()?`<button class="td-chest" data-a="chestOpen"><svg viewBox="0 0 64 56" aria-hidden="true"><path d="M6 26h52v26a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2z"/><path d="M6 26c0-12 10-20 26-20s26 8 26 20z"/></svg><span>${E.chestScore()>=5?'Epic chest ready':'Chest ready'}</span><i>OPEN</i></button>`:'';
  const say=undoHtml+chestHtml,q=E.quoteToday(),one=say?null:E.todayLine({quick:true}),fresh_=litWas!=null&&met>litWas?met-1:-1;litWas=met;
  const tm=E.nowMin(),tod=tm<300?'night':tm<600?'dawn':tm<1020?'day':tm<1260?'eve':'night';   /* 0.18: the light of the hour behind Today */
  U.paint(`<div class="td${fat?' fat':''} tod-${tod}">
    <header class="td-top rise" style="--i:0"><button class="td-id" data-a="tab:forge" aria-label="${esc(cfg.name||'Player')}, level ${L.L}. Open settings${wait?'. Something is waiting there':''}"><b>${esc(cfg.name||'PLAYER')}${wait?'<i class="td-dot"></i>':''}</b><small>Level ${L.L}${L.locked||fat?' · locked until you train':''}</small></button>${streakChip()}</header>
    ${dialsHtml(W)}
    <button class="td-hero rise" style="--i:2" data-a="hunter" data-key="${esc(JSON.stringify(S.equip))+E.mood().key+HS.knight.act()+(S.realm||'')+(S.newItems.length?1:0)+q.id}" aria-label="${S.newItems.length?'New gear. Open your hunter':'Open your hunter'}. ${esc(q.t)} ${esc(q.by)}">${S.newItems.length?'<em class="td-new">New gear</em>':''}${HS.knight.html('home')}<span class="hn-q" data-a="quote"><q>${esc(q.t)}</q><small>${esc(q.by)}</small></span></button>
    ${say?`<div class="td-say" id="bubble">${say}</div>`:`<button class="td-say" id="bubble" data-a="${esc(one.go)}">${sayHtml(one.t)}</button>`}
    <div class="td-cta rise" style="--i:3"><button class="td-go k-${mv.id}" data-a="move" aria-label="${esc(mv.title)}"><span><b>${esc(cta.l)}</b><small>${esc(cta.r)}</small></span><i>${IC.chev}</i></button><button class="td-w${E.day().waterHit?' ok':''}" data-a="water" aria-label="Add 250 millilitres of water. ${fmt(E.day().water||0)} of ${fmt(cfg.water)} today"><u style="transform:scaleY(${Math.min(1,(E.day().water||0)/cfg.water).toFixed(3)})"></u>${IC.drop}</button></div>
    <button class="td-day${met>=goal?' lit':''}" data-a="dayline" aria-label="${met} of 6 done today, ${goal} light the day. Open the day."><b><u data-roll>${met}</u> of 6</b><span>${[0,1,2,3,4,5].map(i=>`<i class="${i<met?'on':''}${i===fresh_?' new':''}${i===goal-1?' g':''}"></i>`).join('')}</span>${IC.chev}</button>
  </div>`);
  HS.knight.mount();
};
/* the arrow is tied to the last word, so it never sits on a line of its own */
const sayHtml=x=>{const t=String(x).trim(),i=t.lastIndexOf(' ');return '<span>'+esc(t.slice(0,i+1))+'<span class="td-lw">'+esc(t.slice(i+1))+'<i class="td-ch">'+IC.chev+'</i></span></span>'};
/* the hunter can speak over the sentence for a moment: when poked, or when something was reached */
let bubT=null;
U.bubble=function(txt,tone){
  const b=$('#bubble');if(!b||b.querySelector('.td-chest,.td-undo'))return;   /* the buttons in this line are not replaced by a voice line */
  clearTimeout(bubT);const one=txt?null:E.todayLine({quick:true});
  b.className='td-say'+(txt?' v '+(tone||'info'):'');if(txt)b.textContent=txt;else{b.dataset.a=one.go;b.innerHTML=sayHtml(one.t)}
  U.play(b,[{opacity:0,transform:'translateY(6px)'},{opacity:1,transform:'none'}],320);
  if(txt)bubT=setTimeout(()=>{if(U.tab==='home'&&!U.sh&&$('#bubble'))U.bubble()},6000);
};
/* the hunter is the way to the Hunter screen: gear, stats, unlocks. New gear opens at once. */
A.hunter=function(){const n=E.S().newItems.length;A.tab('armory');if(n&&U.tab==='armory')U.gearSheet()};
A.poke=function(){
  F.play('tap');F.vib(8);
  U.hero('hop');
  if(U.tab==='armory')U.play(document.querySelector('.hn-hero .avl'),[{transform:'none'},{transform:'scale(1.05,.93)',offset:.14},{transform:'translateY(-18px) scale(.97,1.05)',offset:.42},{transform:'none'}],520);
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

/* ---------------- water: a tap adds 250 ml, with an undo ---------------- */
let barT=null;
/* with a sheet open the bar sits just above the sheet's buttons, so Done stays free to tap; call it again if the buttons change height */
U.undoPlace=function(){
  const el=$('#undoBar');if(!el)return;
  const sh=$('#sheet'),ft=$('#shFoot');if(document.body.classList.contains('adding')){el.style.bottom=(sh.offsetHeight+10)+'px';return}   /* above the plus sheet, whose dock stays in place */
  el.style.bottom=sh&&sh.classList.contains('on')&&ft&&ft.offsetHeight?Math.round(sh.getBoundingClientRect().bottom-ft.getBoundingClientRect().top+8)+'px':'';   /* the sheet sits on the bottom edge; measured this way it holds while the sheet slides in */
};
U.undoToast=function(msg,fn,label){
  let el=$('#undoBar');
  if(!el){el=document.createElement('div');el.id='undoBar';el.setAttribute('role','status');el.innerHTML='<span></span><button data-a="undoDo">Undo</button>';document.body.appendChild(el)}
  el.firstChild.textContent=msg;el.lastChild.textContent=label||'Undo';U.undoFn=fn;
  U.undoPlace();
  el.classList.add('on');
  clearTimeout(barT);barT=setTimeout(()=>{el.classList.remove('on');U.undoFn=null},8000);
};
A.undoDo=function(){const fn=U.undoFn;const el=$('#undoBar');if(el)el.classList.remove('on');U.undoFn=null;clearTimeout(barT);if(fn){fn();F.play('pick')}};
A.water=function(){
  const hit=E.addWater(250);
  if(hit){U.sys(U.hype('water')+' Water target done.','good',true);F.burstCenter(40,['#7fe3ff','#ffffff','#3aa8ff'])}
  F.play('tick',80);F.vib(8);
  const again=()=>{U.render();if(U.refreshAdd)U.refreshAdd()};
  U.undoToast('+250 ml \u00B7 '+((E.day().water||0)/1000).toFixed(2)+' L today',()=>{E.addWater(-250);again()});
  again();
};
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
