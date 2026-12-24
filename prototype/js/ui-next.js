/* ui-next.js: the screens of engine-next.js, as small as they can be: one question about a meal nobody logged, and the short rehab. Also the rest of the app: when nobody
   has touched it for a while everything that drifts holds still until the next touch, and the phone may slow its screen down. Loads after ui-plate.js. */
(function(){
'use strict';
const HS=window.HS=window.HS||{};
const E=HS.E,F=HS.fx,U=HS.ui,A=U.act;

/* ---------------- yesterday's missing meal: two answers ---------------- */
A.askMeal=function(){
  const q=E.askMeal();if(!q)return U.render();
  F.play('nav');U.sh={type:'ask',q:q};
  U.openSheet('Yesterday’s '+q.meal,`<div class="aq"><p>It is not in your log. One tap keeps your week right.</p></div>`,
    '<button class="btn" data-a="askAns:ate">I ate, the usual</button><button class="btn ghost" data-a="askAns:skip">I skipped it</button>',{col:true});
};
A.askAns=function(a){
  const q=U.sh&&U.sh.q;if(!q)return;
  E.answerMeal(q.k,q.meal,a);F.play('pick');F.vib(8);U.closeSheet();U.render();
  U.undoToast(a==='ate'?'Counted as your usual '+q.meal:'Counted as skipped',()=>{E.answerMeal(q.k,q.meal,null);U.render()});
};
/* up early: today starts now */
A.startDay=function(){
  const old=JSON.stringify(E.S()),go=()=>{E.save();if(U.rollDay)U.rollDay();U.render(true)};
  E.startDay();E.away=0;F.play('pick');F.vib(8);go();
  U.undoToast('Good morning. The new day has started',()=>{E._set(E.migrate(JSON.parse(old)));go()});
};
const seen=()=>{const s=E.S();E.away=s.seen>0?Math.max(0,(Date.now()-s.seen)/6e4):0};seen();
document.addEventListener('visibilitychange',()=>{if(document.hidden){E.S().seen=Date.now();E.persist()}else{seen();if(E.wakeAsk()&&!U.sh&&!U.scene)U.render()}});
/* the line about rehab opens the version it speaks of */
A.rehabGo=function(){A.cooldown(E.rehabPlan().mode)};

/* ---------------- rest ---------------- */
/* Ten seconds without a touch and the clouds hold still where they are (one class, animation-play-state) and the hunter comes to rest, so the screen has nothing
   to draw. The next touch, key or scroll wakes them. The moment is chosen: in the last two seconds of the ten the circles are looked at, and everything stops between
   two beats, never in the middle of one. MainActivity.java lets the display leave its fastest mode just after that. */
const REST=U.REST_MS=10000,EARLY=1950;let t=null,resting=false;
const rest=()=>{if(resting||(U.sh&&U.sh.type==='wind'))return arm();   /* 0.18: someone breathing with the wind-down circle does not touch the screen */
  resting=true;document.body.classList.add('holdstill')};
const quietIn=()=>{   /* how long until the three circles are between two beats */
  const b=U.tab==='home'&&!U.sh&&!U.scene&&document.querySelector('.td-dial:not(.none) .td-dw');if(!b||!b.getAnimations)return EARLY-50;
  const a=b.getAnimations({subtree:true}).find(x=>x.animationName==='dbeat'),q=a&&a.playState==='running'&&a.effect.getComputedTiming();if(!q||q.progress==null)return EARLY-50;
  /* the third circle beats .7 s after the first: all three are quiet from .86 to 1 of the first one's round */
  const p=(q.progress*q.duration+(BEAT[[...b.closest('.td-dials,.td').querySelectorAll('.td-dial')].indexOf(b.closest('.td-dial'))]||0))%q.duration,at=q.duration*.93;return Math.min(EARLY-50,(at-p+q.duration)%q.duration)};
const BEAT=[0,350,700];
const arm=()=>{clearTimeout(t);t=setTimeout(()=>{t=setTimeout(rest,quietIn())},REST-EARLY)};
const wake=U.wake=function(){if(resting){resting=false;document.body.classList.remove('holdstill');if(U.scene&&U.scene.roll)U.scene.roll()}arm()};
['pointerdown','keydown','wheel','touchmove'].forEach(n=>document.addEventListener(n,wake,{passive:true,capture:true}));
document.addEventListener('scroll',wake,{passive:true,capture:true});
document.addEventListener('visibilitychange',()=>{if(document.hidden)clearTimeout(t);else wake()});
arm();
})();
