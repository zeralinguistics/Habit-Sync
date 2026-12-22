/* ui-session.js: today's session. One screen for Push, Pull or Legs: no exercise-by-exercise logging, just the ranked lifts of the day (S, A and B
   tier, each with a looping animation and a link to the right moment of the video), Start, Finish, and then the rehab cooldown. A skip, a pain day
   or a rest day tapped by mistake is one tap to take back. Loads after ui-today.js. */
(function(){
'use strict';
const HS=window.HS=window.HS||{};
const E=HS.E,F=HS.fx,U=HS.ui;
const esc=U.esc,fmt=U.fmt,IC=U.IC,$=U.$,A=U.act;
const oldGym=U.gymSheet,oldRehab=U.rehabSheet;
U.oldGymSheet=oldGym;U.oldRehabSheet=oldRehab;   /* the first-generation sheets still do the cardio log and the rehab player */
const SESS=['Push','Pull','Legs'];
const JN={knee:'right knee',shoulder:'left shoulder',wrist:'left wrist',back:'lower back',recovery:'recovery'};

const picks=sess=>E.sessionPicks(sess).map(id=>HS.LIFT_BY_ID[id]).filter(Boolean);
const tier=t=>`<i class="tt t${t}">${t}</i>`;
const liftRow=(l,extra)=>`<button class="lr" data-a="lift:${l.id}">${tier(l.tier)}<span><b>${esc(l.n)}</b><small>${esc(l.part)}${l.cap?' · your 40 kg limit':''}</small></span>${extra||'<em>›</em>'}</button>`;
const penalty=()=>{const s=E.cfg().strict;return s==='chill'?'Skipping costs 30 XP.':s==='hard'?'Skipping costs 100 XP, 1 Strength and fatigue.':'Skipping costs 60 XP and fatigue.'};

/* the optional mobility around a session: moving drills before the lifts, holds after them */
function mobRow(when){const p=E.mobPlan(when);if(!p.items.length)return '';const ok=when==='after'?E.mobDone():p.items.every(x=>E.mobHas(x.key));return `<button class="ss-mob${ok?' ok':''}" data-a="mob:${when}"><span>${when==='before'?'Loosen up first':'Mobility'}</span><em>${ok?'Done':p.min+' min'}</em></button>`}
U.gymSheet=function(){
  const d=E.day(),plan=E.planFor(),go=E.goingNow();   /* a session that was started is picked up where it was, even after the app was closed */
  U.sh={type:'session',view:'main',step:d.workout==='done'?'done':go?'lift':'start',armed:null,open:false,sess:go?go.s:d.sess||plan};
  render();
};

function render(){
  const sh=U.sh;
  if(sh.view==='lift')return renderLift();
  if(sh.view==='browse')return renderBrowse();
  const d=E.day(),plan=E.planFor(),rest=plan==='Rest'&&!d.sess&&d.workout!=='done',sess=sh.sess,jr=E.jointRegion(),rp=E.rehabProgress(),list=picks(sess);
  /* a skip, a pain day or a rest day already marked */
  if(d.workout==='lazy'||d.workout==='pain'||d.workout==='pass'){
    const what=d.workout==='lazy'?'skipped':d.workout==='pain'?'a pain day':'a rest day';
    U.openSheet(sess,`<div class="ss-state"><h1>${esc(sess)}</h1><p>Marked as ${what}.</p>
      ${d.workout==='lazy'?`<p class="ss-sub">${esc(penalty())} Taking it back gives all of it back.</p>`:d.workout==='pain'?'<p class="ss-sub">No penalty. The session is still due next.</p>':'<p class="ss-sub">No penalty. The session is still due next.</p>'}</div>`,
      '<button class="btn" data-a="reopen">Take it back</button><button class="btn ghost" data-a="close">Close</button>');
    return;
  }
  /* done: the cooldown is next */
  if(d.workout==='done'||sh.step==='offer'){
    const rd=!!(d.reh&&d.reh.done);
    U.openSheet(sess+' done',`<div class="ss-state"><h1>${esc(d.sess||sess)}</h1><p>Session done.</p>
      <div class="ss-path">${nodeHtml('✓','Lifts','Done',true)}${nodeHtml(rd?'✓':'2','Cooldown',rd?'Done. Rehab lit your day':JN[jr]+' rehab, about '+Math.max(8,Math.round(rp.total*2.4))+' min',rp.ok)}${nodeHtml('✦','Day complete','XP, streak and a shadow drop',false)}</div>${rd?mobRow('after'):''}</div>`,
      rd?'<button class="btn ghost" data-a="close">Close</button>':'<button class="btn" data-a="cooldown:full">Start cooldown</button><button class="btn ghost" data-a="cooldown:quick">Just the daily block</button>');
    return;
  }
  /* a rest day */
  if(rest){
    U.openSheet('Rest day',`<div class="ss-state"><h1>Rest</h1><p>Rest from lifting. Move if you feel like it.</p></div>
      <div class="ss-acts"><button class="btn" data-a="activity">Add badminton, swimming or a walk</button>
      <button class="btn ghost" data-a="cardioStart2">Log a run or a treadmill walk</button>
      <button class="btn ghost" data-a="cooldown:full">Rehab: ${esc(JN[jr])}${rp.ok?' (done)':''}</button>${mobRow('after')}</div>
      <div class="sec">Feeling strong and want to lift anyway?</div>${segHtml(sess)}`,
      '<button class="btn ghost" data-a="close">Close</button>');
    return;
  }
  /* before the lifts */
  if(sh.step==='lift'){
    U.openSheet(sess+' in progress',`<div class="ss-lifts">${list.map(l=>liftRow(l)).join('')}</div>
      <p class="ss-note">Lift in the order that suits you. Tap a lift to see how it is done.</p>
      <div class="ss-did"><button data-a="stopLifts">Not training after all</button></div>`,
      '<button class="btn good" data-a="finishLifts">Finish lifts</button>');
    return;
  }
  const done=d.workout==='done';
  U.openSheet(sess,`<div class="ss-hero"><p>then ${esc(JN[jr])} rehab</p>${U.muscleLine?`<button class="ss-fr${E.sessionFresh(sess).ready?' f':''}" data-a="muscles"><i></i>${esc(U.muscleLine(sess))}</button>`:''}${mobRow('before')}</div>
    <div class="ss-path">
      <div class="ss-node on"><i>1</i><div><b>Lift</b><p>${list.length} lifts, best-ranked first</p>
        <button class="ss-tiers" data-a="sstoggle" aria-expanded="${!!sh.open}">${list.map(l=>tier(l.tier)).join('')}<u>${sh.open?'hide':'see the lifts'}</u></button>
        ${sh.open?`<div class="ss-lifts">${list.map(l=>liftRow(l)).join('')}<button class="ss-more" data-a="browse">All ranked lifts</button></div>`:''}
      </div></div>
      ${nodeHtml('2','Rehab cooldown',JN[jr]+': reset, stability and joint work',false,'Opens when you finish lifting')}
      ${nodeHtml('✦','Day complete','XP, streak and a shadow drop',false)}
    </div>
    <div class="ss-alt"><span>Something else today?</span>${segHtml(sess,true)}</div>
    <div class="ss-out"><span>Not training today?</span>
      <button data-a="gym2:pain">Pain day</button>${E.passLeft()?'<button data-a="gym2:pass">Rest day</button>':''}<button class="${sh.armed==='lazy'?'arm':''}" data-a="gym2:lazy">${sh.armed==='lazy'?'Tap again to skip':'Skip'}</button></div>
    ${sh.armed==='lazy'?`<p class="ss-pen">${esc(penalty())}</p>`:''}
    <div class="ss-did"><button data-a="didit2:${sess}" class="${sh.armed==='did'?'arm':''}">${sh.armed==='did'?'Tap again: '+esc(sess)+' was done':'Already trained today? Mark it done'}</button></div>`,
    '<button class="btn" data-a="startLifts">Start '+esc(sess)+'</button>');
}
function nodeHtml(i,t,s,on,note){return `<div class="ss-node${on?' ok':''}"><i>${i}</i><div><b>${esc(t)}</b><p>${esc(s)}</p>${note?`<em>${esc(note)}</em>`:''}</div></div>`}
function segHtml(sess,sport){return `<div class="ss-seg${sport?' four':''}">${SESS.map(t=>`<button data-a="sess2:${t}" aria-pressed="${t===sess}">${t}</button>`).join('')}${sport?'<button data-a="activity">Sport</button>':''}</div>`}

/* ---------------- one lift: animation, where it is in the video, swap ---------------- */
function renderLift(){
  const sh=U.sh,l=HS.LIFT_BY_ID[sh.lid];if(!l){sh.view='main';return render()}
  const url=HS.liftUrl(l),hasT=l.t>0;
  U.openSheet(l.n,`<div class="ss-lift"><div class="ss-fig gfig">${HS.figSvg(l.fig,'big')}</div>
    <div class="ss-lt">${tier(l.tier)}<span>${esc(l.part)}${l.cap?' · your 40 kg limit':''}</span></div>
    ${url?`<a class="ss-watch" href="${esc(url)}" target="_blank" rel="noopener"><span class="pl">▶</span><b>Watch it explained</b><small>Jeff Nippard${hasT?', from '+HS.liftTime(l):''}</small></a>`:''}
    </div>`,
    (sh.swap?`<button class="btn" data-a="useLift">Use this lift</button>`:`<button class="btn ghost" data-a="swapLift">Swap for another ${esc(l.part.toLowerCase())} lift</button>`)+'<button class="btn ghost" data-a="ssback">Back</button>');
}
A.lift=function(id){F.play('tap');const sh=U.sh;sh.prev=sh.view;sh.lid=id;sh.view='lift';render()};
A.ssback=function(){
  const sh=U.sh;if(!sh)return;
  if(sh.view==='lift'&&sh.prev==='browse'){sh.view='browse';return render()}
  sh.view='main';sh.swap=null;render();
};
A.sstoggle=function(){U.sh.open=!U.sh.open;F.play('tick',80);U.keepScroll(render)};
A.sess2=function(v){
  const sh=U.sh;if(SESS.indexOf(v)<0)return;sh.armed=null;
  E.setSession(v);E.save();sh.sess=v;F.play('pick');render();
};
A.stopLifts=function(){if(U.sh&&U.sh.t0&&Date.now()-U.sh.t0<500)return;E.stopSession();F.play('tick',90);U.closeSheet()};
A.startLifts=function(){E.startSession(U.sh.sess);U.sh.step='lift';U.sh.t0=Date.now();F.play('pick');F.vib(10);render()};
/* a finished session carries the usual calorie estimate: the last session's minutes, nothing to type */
function stampBurn(){const d=E.day(),m=E.lastMins();if(!d.mins)d.mins={lift:m.lift,walk:0,run:0};if(!(d.burn>0))d.burn=E.burnEst(E.trend()||E.S().startW,d.mins.lift||60,0,0);E.save()}
A.finishLifts=function(){
  if(!U.sh||(U.sh.t0&&Date.now()-U.sh.t0<500))return;   /* a double tap on Start must not finish the session: the button changes in place */
  const sess=U.sh.sess,r=E.completeWorkout(sess,{full:true});stampBurn();
  U.justRow='gym';F.play('quest');F.vib([20,30,30]);
  U.sh.step='offer';render();
  U.sys(sess+' done. +'+r.award+' XP. Next: '+E.ROT[E.S().rot.i]+'.','good',true);
};
A.didit2=function(v){
  const sh=U.sh,d=E.day();
  if(d.workout==='done'||SESS.indexOf(v)<0)return;
  if(sh.armed!=='did'){sh.armed='did';F.play('tick',90);U.keepScroll(render);return}
  sh.armed=null;
  const r=E.completeWorkout(v,{full:true});stampBurn();
  U.justRow='gym';F.play('quest');F.vib([20,30,30]);sh.step='offer';render();
  U.sys(v+' marked as done. +'+r.award+' XP.','good',true);
};
/* pain day, rest day, skip: each can be taken back with one tap, here and on the Today screen */
A.gym2=function(v){
  const sh=U.sh;
  if(v==='lazy'&&sh.armed!=='lazy'){sh.armed='lazy';F.play('tick',90);U.keepScroll(render);return}
  sh.armed=null;
  const label=v==='pain'?'Pain day logged. No penalty.':v==='pass'?'Rest day taken. No penalty.':'Skipped.';
  if(v==='pain')E.painDay();else if(v==='pass'){if(!E.restPass())return}else E.skipWorkout();
  U.justRow='gym';F.play(v==='lazy'?'sharp':'pick');
  U.closeSheet();
  U.undoToast(label,()=>{E.reopenDay();U.render()});
};
A.cardioStart2=function(){oldGym();A.cardioStart()};
A.cooldown=function(v){
  oldRehab('today');
  U.sh.onlyBlock=v==='quick';
  A.rguide();
};
U.rehabSheet=function(tab){if(tab)return oldRehab(tab);A.cooldown('full')};

/* ---------------- all ranked lifts, by muscle and by part ---------------- */
function renderBrowse(){
  const sh=U.sh,sw=sh.swap,mus=sw?(HS.LIFT_BY_ID[sw.from]||{}).m:sh.mus||'chest',cur=mus||'chest';
  const chips=sw?'':`<div class="ss-mus">${HS.MUSCLES.map(m=>`<button data-a="bmus:${m.id}" aria-pressed="${m.id===cur}">${m.t}</button>`).join('')}</div>`;
  const groups=HS.liftsOf(cur).map(g=>`<div class="sec">${esc(g.part)}</div>${['S','A','B'].map(t=>{const l=g.list.filter(x=>x.tier===t);return l.length?`<div class="ss-tg"><span class="ss-th">${t} tier</span>${l.map(x=>liftRow(x,x.chk?'<em class="ss-q" title="Placement varies between sources">?</em>':'')).join('')}</div>`:''}).join('')}`).join('');
  U.openSheet(sw?'Swap a lift':'Ranked lifts',chips+groups,'<button class="btn ghost" data-a="ssback">Back</button>',{full:true});
}
A.browse=function(){const sh=U.sh;sh.view='browse';sh.swap=null;sh.mus=sh.mus||'chest';render()};
A.bmus=function(v){U.sh.mus=v;F.play('tick',100);render();$('#shBody').scrollTop=0};
A.swapLift=function(){
  const sh=U.sh,l=HS.LIFT_BY_ID[sh.lid],list=E.sessionPicks(sh.sess),i=list.indexOf(l.id);
  sh.swap={from:l.id,sess:sh.sess,i:i};sh.prev='lift';sh.view='browse';render();
};
A.useLift=function(){
  const sh=U.sh,sw=sh.swap;if(!sw)return;
  if(E.setPick(sw.sess,sw.i<0?E.sessionPicks(sw.sess).length:sw.i,sh.lid)){F.play('quest');sh.view='main';sh.swap=null;sh.open=true;render()}
  else U.sys('That lift is already in today’s session.','bad');
};
})();
