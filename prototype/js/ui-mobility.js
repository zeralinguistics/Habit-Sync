/* ui-mobility.js: the optional mobility work on screen. A short list for the session of the day, a follow-along player that needs no hands (it counts the holds and
   the slow reps, changes sides and moves on by itself, and keeps the screen on), and a two-minute self-check that puts the tightest joint first.
   The rules are in mobility.js. Loads after ui-session.js. */
(function(){
'use strict';
const HS=window.HS=window.HS||{};
const E=HS.E,F=HS.fx,U=HS.ui;
const esc=U.esc,IC=U.IC,$=U.$,A=U.act;
const play='<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M8 5.5v13l11-6.500z" fill="currentColor" stroke="none"/></svg>',pause='<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M8 5.500v13M16 5.500v13" stroke-width="4"/></svg>';
const url=o=>'https://www.youtube.com/watch?v='+o.v+(o.vt?'&t='+o.vt+'s':'');
const SIDE={L:'Left side',R:'Right side'};

/* ---------------- the list ---------------- */
U.mobSheet=function(when){
  stop();
  const w=when==='before'?'before':'after';U.sh={type:'mob',when:w,view:'list'};renderList();
};
A.mob=function(w){F.play('nav');U.mobSheet(w)};
/* "8" is 8 reps; one round of something needs no "times 1" */
const rxSay=it=>{const x=it.rx.replace(' × 1','');return /^\d+$/.test(x)?x+' slow reps':x};
function doneOf(it){return E.mobHas(it.key)}
function renderList(){
  const p=E.mobPlan(U.sh.when),n=p.items.filter(doneOf).length,left=p.items.filter(x=>!doneOf(x)),due=E.mobCheckDue(),wk=E.mobMinutes(7);
  if(!p.items.length){
    U.openSheet(p.title,'<div class="mol-none"><b>Not today</b><p>Your pain check asks for rest. The daily block is enough.</p></div>','<button class="btn ghost" data-a="close">Close</button>');return;
  }
  const row=it=>`<button class="mol-row${doneOf(it)?' ok':''}" data-a="mobOne:${it.key}" aria-label="${esc(it.name)}, ${esc(it.rx)}${doneOf(it)?', done':''}"><span class="mol-f">${HS.figSvg(it.fig,'mini')}</span><span class="mol-n"><b>${esc(it.name)}</b><small>${esc(rxSay(it))}</small></span><i>${doneOf(it)?'✓':IC.chev}</i></button>`;
  U.openSheet(p.title,`<div class="mol"><p class="mol-s">${esc(p.sub)}<span>${p.min} min</span></p>
      <div class="mol-l">${p.items.map(row).join('')}</div>
      ${p.when==='after'?`<button class="mol-c" data-a="mobCheck"><span>${p.focus?esc(HS.MOB_AREA[p.focus])+' go first':'Find your tightest joint'}</span><em>${due?'2 min check':'Check again'}</em><i>${IC.chev}</i></button>`:''}
      ${wk?`<div class="mol-w" role="img" aria-label="${wk} of ${E.MOB_GOAL} minutes this week"><i style="width:${Math.min(100,wk/E.MOB_GOAL*100)}%"></i><span>${wk} of ${E.MOB_GOAL} min this week</span></div>`:''}</div>`,
    left.length?`<button class="btn good" data-a="mobGo">${n?'Continue':'Start'}</button>`:'<button class="btn" data-a="close">Done</button>');
}
A.mobOne=function(k){begin(k)};
A.mobGo=function(){begin()};

/* ---------------- the player ---------------- */
/* every step is one hold or one run of slow reps; a lead-in names what is next. P.a is the time already spent in this phase, so a pause costs nothing. */
let P=null,lock=null;
const parse=rx=>{let m;if((m=rx.match(/(\d+)\s*sec\s*×\s*(\d+)/)))return{sec:+m[1],n:+m[2]};if((m=rx.match(/(\d+)\s*×\s*(\d+)/)))return{reps:+m[1],n:+m[2]};return{reps:1,n:1}};
function stepsOf(items){
  const out=[];
  items.forEach(it=>{const p=parse(it.rx),put=sd=>{for(let s=0;s<p.n;s++)out.push({it:it,side:sd,set:s,sets:p.n,sec:p.sec||0,reps:p.reps||0,slow:HS.MOB[it.key].slow||4})};
    if(it.sides==='each'){if(!E.mobHas(it.key,'L'))put('L');if(!E.mobHas(it.key,'R'))put('R')}else put(null)});
  return out;
}
/* the screen stays on while the player runs; a phone that cannot do that just dims as usual */
async function awake(on){try{if(on){if(navigator.wakeLock&&!lock){lock=await navigator.wakeLock.request('screen');lock.addEventListener('release',()=>{lock=null})}}else if(lock){const l=lock;lock=null;await l.release()}}catch(e){lock=null}}
function stop(){if(P){clearInterval(P.iv);P=null}awake(false)}
function begin(only){
  const pl=E.mobPlan(U.sh.when),w=U.sh.when;let items=pl.items.filter(x=>only?x.key===only:!doneOf(x));if(!items.length)items=pl.items.filter(x=>!only||x.key===only);
  let list=stepsOf(items);if(!list.length)list=stepsOf(items.map(x=>Object.assign({},x)).filter(x=>x.sides!=='each')).concat(items.filter(x=>x.sides==='each').reduce((a,x)=>{const p=parse(x.rx);['L','R'].forEach(sd=>{for(let s=0;s<p.n;s++)a.push({it:x,side:sd,set:s,sets:p.n,sec:p.sec||0,reps:p.reps||0,slow:HS.MOB[x.key].slow||4})});return a},[]));   /* doing one again */
  stop();F.unlock&&F.unlock();F.play('pick');F.vib(12);
  U.sh={type:'mob',when:w,view:'play'};
  P={list:list,i:0,phase:'lead',a:0,last:0,paused:false,said:-1};lead(5);
  draw();P.iv=setInterval(tick,80);P.last=performance.now();awake(true);
}
const cur=()=>P.list[P.i];
function lead(sec){P.phase='lead';P.a=0;P.dur=sec*1000;P.said=-1}
function work(){const s=cur();P.phase='work';P.a=0;P.dur=(s.sec||s.reps*s.slow)*1000;P.said=-1;F.play('set');F.vib(22)}
function draw(){
  const s=cur(),it=s.it,dr=P.list.map(x=>x.it.key+(x.side||'')).filter((x,i,l)=>l.indexOf(x)===i),at=dr.indexOf(it.key+(s.side||''));
  U.openSheet(U.sh.when==='before'?'Loosen up':'Mobility',`<div class="mop"><div class="gseg" role="img" aria-label="Move ${at+1} of ${dr.length}">${dr.map((x,i)=>`<i class="${i<at?'d':i===at?'n':''}"></i>`).join('')}</div>
      <div class="mop-c${s.side==='R'?' flip':''}"><svg class="mop-r" viewBox="0 0 200 200" aria-hidden="true"><circle class="t" cx="100" cy="100" r="94"/><circle class="a" id="mpA" cx="100" cy="100" r="94" pathLength="100" transform="rotate(-90 100 100)"/></svg>${HS.figSvg(it.fig,'big')}</div>
      <h3>${esc(it.name)}</h3>
      <div class="mop-m"><b id="mpN"></b><span id="mpT"></span></div>
      <p class="mop-q">${esc(it.cue)}</p>
      <a class="mop-v" href="${esc(url(it))}" target="_blank" rel="noopener" data-a="mobWatch">${play}<span>${esc(it.by)}</span></a></div>`,
    `<div class="mop-b"><button data-a="mobPrev" aria-label="Back"><svg viewBox="0 0 24 24"><path d="M17 6l-7 6 7 6M7 6v12"/></svg></button><button class="pp" id="mpP" data-a="mobPause" aria-label="Pause">${pause}</button><button data-a="mobSkip" aria-label="Skip"><svg viewBox="0 0 24 24"><path d="M7 6l7 6-7 6M17 6v12"/></svg></button></div>`);
  $('#sheet').classList.add('mopsh');paintClock();
}
/* the number and the ring: seconds left in a hold, the rep you are on, or what comes next */
function paintClock(){
  const s=cur(),n=$('#mpN'),t=$('#mpT'),a=$('#mpA');if(!n)return;
  const u=Math.min(1,P.a/P.dur);
  if(P.phase==='lead'){n.textContent=Math.max(1,Math.ceil((P.dur-P.a)/1000));t.textContent=(s.side?SIDE[s.side]+' · ':'')+(s.sets>1&&s.set?'set '+(s.set+1)+' of '+s.sets:'get ready');a.style.strokeDasharray='0 100';a.parentNode.classList.add('w')}
  else{
    a.parentNode.classList.remove('w');a.style.strokeDasharray=(u*100).toFixed(2)+' 100';
    if(s.sec){n.textContent=Math.max(0,Math.ceil((P.dur-P.a)/1000));t.textContent=(s.side?SIDE[s.side]+' · ':'')+'hold'+(s.sets>1?' '+(s.set+1)+' of '+s.sets:'')}
    else{const r=Math.min(s.reps,Math.floor(P.a/(s.slow*1000))+1);n.innerHTML=r+'<i>/'+s.reps+'</i>';t.textContent=(s.side?SIDE[s.side]+' · ':'')+'slow and smooth'}
  }
}
function tick(){
  if(!P)return;
  if(!U.sh||U.sh.type!=='mob'||U.sh.view!=='play'){stop();return}
  const now=performance.now(),dt=Math.min(400,now-P.last);P.last=now;if(P.paused||document.hidden)return;
  P.a+=dt;const s=cur();
  if(P.phase==='lead'){const c=Math.ceil((P.dur-P.a)/1000);if(c!==P.said&&c>0&&c<=3){P.said=c;F.play('tick',150)}if(P.a>=P.dur)work()}
  else{
    if(s.sec){const c=Math.ceil((P.dur-P.a)/1000);if(c!==P.said&&c>0&&c<=3){P.said=c;F.play('tick',220)}}
    else{const r=Math.floor(P.a/(s.slow*1000));if(r!==P.said&&r>0&&r<s.reps){P.said=r;F.play('tick',180+r*18);F.vib(9)}}
    if(P.a>=P.dur){advance(true);return}
  }
  paintClock();
}
function advance(did){
  const s=cur(),nx=P.list[P.i+1],same=nx&&nx.it.key===s.it.key&&nx.side===s.side;
  if(did&&!same)E.mobMark(s.it.key,s.side);
  F.play('timer');F.vib([30,40,30]);
  if(!nx)return finish();
  P.i++;lead(same?4:nx.it.key===s.it.key?4:6);if(same)paintClock();else draw();
  P.last=performance.now();
}
A.mobPause=function(){
  if(!P)return;P.paused=!P.paused;P.last=performance.now();const b=$('#mpP');if(b){b.innerHTML=P.paused?play:pause;b.setAttribute('aria-label',P.paused?'Go on':'Pause')}
  const c=$('.mop');if(c)c.classList.toggle('held',P.paused);F.play('tap');F.vib(8);awake(!P.paused);
};
const jump=d=>{
  if(!P)return;const s=cur(),id=x=>x.it.key+(x.side||'');let i=P.i;
  if(d>0){while(i<P.list.length&&id(P.list[i])===id(s))i++}
  else{const at0=P.list.findIndex(x=>id(x)===id(s));if(P.i>at0||P.a>3000||P.phase==='work'||at0===0)i=at0;else{const q=P.list[at0-1];i=P.list.findIndex(x=>id(x)===id(q))}}
  F.play('tap');F.vib(8);if(i>=P.list.length)return finish();
  P.i=i;P.paused=false;lead(4);draw();P.last=performance.now();
};
A.mobSkip=()=>jump(1);A.mobPrev=()=>jump(-1);
/* the video opens beside the app: the player waits */
A.mobWatch=function(){if(P&&!P.paused)A.mobPause()};
function finish(){
  const w=U.sh.when;stop();const r=E.mobFinish(w),wk=E.mobMinutes(7);
  U.sh={type:'mob',when:w,view:'end'};
  if(r.ok){F.play('quest');F.vib([20,30,60]);F.burstCenter(r.xp?50:24)}
  const d=E.day(),plan=E.mobSession(),go=w==='before'&&plan!=='Rest'&&!d.workout;
  U.openSheet(w==='before'?'Loosen up':'Mobility',`<div class="mol-end"><div class="mol-r"><svg viewBox="0 0 120 120" aria-hidden="true"><circle class="t" cx="60" cy="60" r="52"/><circle class="a" cx="60" cy="60" r="52" pathLength="100" transform="rotate(-90 60 60)" style="--v:${Math.min(100,wk/E.MOB_GOAL*100)}"/></svg><b>${wk}<i>min</i></b></div>
      <h3>${r.n===r.of?'All '+r.of+' done':r.n+' of '+r.of+' done'}</h3><p>${wk>=E.MOB_GOAL?'This week is covered.':'this week, of '+E.MOB_GOAL}${r.xp?' · +'+r.xp+' XP':''}</p></div>`,
    go?`<button class="btn" data-a="node:gym">Start ${esc(plan)}</button><button class="btn ghost" data-a="close">Later</button>`:'<button class="btn" data-a="close">Done</button>');
}
/* closing the sheet half way keeps what was done */
U.settleMob=function(sh){if(!sh||sh.type!=='mob')return;const was=!!P;stop();if(was)E.mobFinish(sh.when)};

/* ---------------- the self-check ---------------- */
A.mobCheck=function(){
  F.play('nav');stop();const c=E.mobChecks(),l=c[c.length-1]||{};
  U.sh={type:'mobcheck',v:{al:l.al==null?10:l.al,ar:l.ar==null?10:l.ar,ov:null,hl:null,hr:null},i:0};renderCheck();
};
const CK=['ankle','overhead','hip'];
function renderCheck(){
  const sh=U.sh,v=sh.v,id=CK[sh.i],o=HS.MOB_CHECKS[id];
  const yn=(k,t)=>`<div class="moc-y"><span>${t}</span><div class="seg2"><button data-a="mcv:${k}:1" aria-pressed="${v[k]===1}">Yes</button><button data-a="mcv:${k}:0" aria-pressed="${v[k]===0}">No</button></div></div>`;
  const st=(k,t)=>`<div class="moc-s"><span>${t}</span><button data-a="mcs:${k}:-.5" aria-label="${t} ankle half a centimetre less">−</button><b>${v[k]}<i>cm</i></b><button data-a="mcs:${k}:.5" aria-label="${t} ankle half a centimetre more">+</button></div>`;
  const body=id==='ankle'?st('al','Left')+st('ar','Right'):id==='overhead'?yn('ov','Hands touch the wall'):yn('hl','Left thigh rests flat')+yn('hr','Right thigh rests flat');
  const ok=id==='ankle'||(id==='overhead'?v.ov!=null:v.hl!=null&&v.hr!=null);
  U.openSheet('Joint check',`<div class="moc"><div class="gseg">${CK.map((x,i)=>`<i class="${i<sh.i?'d':i===sh.i?'n':''}"></i>`).join('')}</div><div class="moc-f">${HS.figSvg(o.fig,'big')}</div><h3>${esc(o.t)}</h3><p>${esc(o.how)}</p>${body}
      <a class="mop-v" href="https://www.youtube.com/watch?v=${o.v}" target="_blank" rel="noopener">${play}<span>Squat University</span></a></div>`,
    `<button class="btn" data-a="mcNext"${ok?'':' disabled'}>${sh.i<2?'Next':'See the result'}</button>`);
}
A.mcv=function(x){const p=x.split(':');U.sh.v[p[0]]=+p[1];F.play('tick',120);F.vib(6);U.keepScroll(renderCheck)};
A.mcs=function(x){const p=x.split(':'),v=U.sh.v;v[p[0]]=Math.max(0,Math.min(20,Math.round((v[p[0]]+ +p[1])*2)/2));F.play('tick',90+v[p[0]]*8);U.keepScroll(renderCheck)};
A.mcNext=function(){
  const sh=U.sh;F.play('pick');F.vib(8);if(sh.i<2){sh.i++;return renderCheck()}
  const before=E.mobChecks().filter(c=>c.k!==E.dkey()).slice(-1)[0],r=E.mobCheckSave(sh.v),f=E.mobFocus(),m=Math.min(r.al,r.ar),sd=r.al<=r.ar?'Left':'Right',g=HS.MOB_CHECKS.ankle.goal;
  const row=(t,v,ok)=>`<div class="moc-r${ok?' ok':''}"><span>${t}</span><b>${v}</b></div>`,up=before&&before.al!=null?Math.round((m-Math.min(before.al,before.ar))*10)/10:0;
  U.sh={type:'mobcheck',done:true};F.play('quest');
  U.openSheet('Joint check',`<div class="moc mc-e"><h2>${f?esc(HS.MOB_AREA[f])+' first':'Everything moves well'}</h2><p>${f?esc(HS.MOB[HS.MOB_FOCUS[f]].n)+' opens your mobility from now on.':'Keep the short routine after each session.'}${up>=.5?' Ankle up '+up+' cm since last time.':''}</p>
      ${row(sd+' ankle, the tighter one',m+' of '+g+' cm',m>=g*.95)}${row('Hands to the wall overhead',r.ov?'Yes':'Not yet',r.ov)}${row('Hips flat at the bed edge',r.hl&&r.hr?'Both':r.hl||r.hr?'One side':'Not yet',r.hl&&r.hr)}</div>`,
    '<button class="btn" data-a="mob:after">Open mobility</button><button class="btn ghost" data-a="close">Later</button>');
};
E.on('mobility',()=>{if(U.tab==='home'&&!U.sh)U.render()});
})();
