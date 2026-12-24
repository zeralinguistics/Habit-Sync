/* ui-core.js: shared UI helpers, navigation, bottom sheets, the celebration queue, and the game events turned into moments. */
(function(){
'use strict';
const HS=window.HS=window.HS||{};
const E=HS.E,F=HS.fx;
const U=HS.ui={act:{},sh:null,tab:'home',views:{},bossInfo:null,lastHype:null};

U.$=s=>document.querySelector(s);
U.esc=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
U.fmt=n=>Math.round(n).toLocaleString('en-US');
U.cap=s=>s.charAt(0).toUpperCase()+s.slice(1);
U.hhmm=m=>{const h=Math.floor(m/60),mm=m%60,ap=h>=12?'pm':'am';return ((h+11)%12+1)+(mm?':'+String(mm).padStart(2,'0'):'')+ap};
U.date=k=>new Date(k+'T12:00:00').toLocaleDateString('en-GB',{day:'numeric',month:'short'});
U.dateY=k=>new Date(k+'T12:00:00').toLocaleDateString('en-GB',{day:'numeric',month:'short',year:'numeric'});
U.DAYS=['Mon','Tue','Wed','Thu','Fri','Sat','Sun'];
U.WIN={breakfast:[480,570],lunch:[780,870],dinner:[1200,1290]};
U.MEALS=['breakfast','lunch','dinner'];
U.mealNow=function(){const t=E.nowMin();return t>=360&&t<660?'breakfast':t>=660&&t<960?'lunch':t>=1140&&t<1740?'dinner':'snack'};
/* the meal the Meals chip opens: the meal of the hour while it is open, else the earliest main meal whose time has come and is still open */
U.mealOpen=function(){const t=E.nowMin(),d=E.day(),st={breakfast:0,lunch:660,dinner:1140};const op=x=>!(d.done&&d.done[x])&&!(d.skip&&d.skip[x]),now=U.mealNow();if(now!=='snack'&&op(now))return now;return U.MEALS.find(x=>t>=st[x]&&op(x))||now};
const $=U.$,esc=U.esc,fmt=U.fmt;

const sv=d=>'<svg viewBox="0 0 24 24" aria-hidden="true">'+d+'</svg>';
const IC={
  home:sv('<path d="M6 4h12v16H6z"/><path d="M9 9h6M9 13h6M9 17h3"/>'),
  armory:sv('<path d="M4 14a8 8 0 0 1 16 0v5H4z"/><path d="M4 14h16M12 6v8M8 19v-5M16 19v-5"/>'),
  path:sv('<circle cx="6" cy="18" r="2"/><circle cx="18" cy="6" r="2"/><path d="M6 16c0-7 12-3 12-8"/>'),
  gear:sv('<circle cx="12" cy="12" r="3"/><path d="M12 2v3M12 19v3M2 12h3M19 12h3M5 5l2 2M17 17l2 2M19 5l-2 2M7 17l-2 2"/>'),
  hunter:sv('<path d="M12 3l7 4v6c0 4-3 7-7 8-4-1-7-4-7-8V7z"/><path d="M9 12l2 2 4-4"/>'),
  on:sv('<path d="M4 9v6h4l5 4V5L8 9H4z"/><path d="M16 9a4 4 0 0 1 0 6M18.5 6.5a8 8 0 0 1 0 11"/>'),
  off:sv('<path d="M4 9v6h4l5 4V5L8 9H4z"/><path d="M17 9l4 6M21 9l-4 6"/>'),
  scale:sv('<rect x="4" y="4" width="16" height="16" rx="3"/><path d="M8 10a4 4 0 0 1 8 0"/><path d="M12 10l2-2"/>'),
  plate:sv('<circle cx="12" cy="12" r="8"/><circle cx="12" cy="12" r="3.5"/>'),
  gym:sv('<path d="M3 9v6M6 7v10M18 7v10M21 9v6M6 12h12"/>'),
  rehab:sv('<path d="M12 4v16M4 12h16"/><circle cx="12" cy="12" r="9"/>'),
  moon:sv('<path d="M20 14.5A8 8 0 1 1 9.5 4a6.5 6.5 0 0 0 10.5 10.5z"/>'),
  prot:sv('<path d="M6 14c0-5 4-9 9-9 2 0 3 1 3 3 0 5-4 9-9 9-2 0-3-1-3-3z"/><path d="M7 17l-3 3"/>'),
  check:sv('<path d="M5 12.5l4.5 4.5L19 7.5"/>'),
  x:sv('<path d="M7 7l10 10M17 7L7 17"/>'),
  dash:sv('<path d="M7 12h10"/>'),
  pass:sv('<path d="M5 12h14M13 6l6 6-6 6"/>'),
  drop:sv('<path d="M12 3c4 5 6 8 6 11a6 6 0 0 1-12 0c0-3 2-6 6-11z"/>'),
  lock:sv('<rect x="5" y="11" width="14" height="9" rx="2"/><path d="M8 11V8a4 4 0 0 1 8 0v3"/>'),
  star:sv('<path d="M12 3l2.6 5.6 6 .7-4.5 4.1 1.2 6L12 16.5 6.7 19.4l1.2-6L3.4 9.3l6-.7z"/>'),
  bell:sv('<path d="M6 17V11a6 6 0 0 1 12 0v6l2 2H4z"/><path d="M10 21h4"/>'),
  chev:sv('<path d="M9 5l7 7-7 7"/>'),
  plus:sv('<path d="M12 5v14M5 12h14"/>'),
  minus:sv('<path d="M5 12h14"/>'),
  down:sv('<path d="M12 4v12M6 12l6 6 6-6"/>'),
  copy:sv('<rect x="8" y="8" width="12" height="12" rx="2"/><path d="M16 8V6a2 2 0 0 0-2-2H6a2 2 0 0 0-2 2v8a2 2 0 0 0 2 2h2"/>'),
  heart:sv('<path d="M12 20s-7-4.5-7-10a4 4 0 0 1 7-2.5A4 4 0 0 1 19 10c0 5.500-7 10-7 10z"/>'),
  bolt:sv('<path d="M13 2L5 14h6l-1 8 8-12h-6z"/>'),
  ring:sv('<circle cx="12" cy="12" r="7"/>'),
  shield:sv('<path d="M12 3l7 3v5c0 5-3 8-7 10-4-2-7-5-7-10V6z"/>'),
  flame:sv('<path d="M12 3c1 4 5 6 5 11a5 5 0 0 1-10 0c0-2 1-3 2-4 0 2 1 3 2 3 0-4-1-6 1-10z"/>'),
  info:sv('<circle cx="12" cy="12" r="9"/><path d="M12 11v6M12 7.500v.5"/>'),
  list:sv('<path d="M8 6h12M8 12h12M8 18h12M4 6h.5M4 12h.5M4 18h.5"/>'),
  user:sv('<circle cx="12" cy="8" r="4"/><path d="M4 21c0-4 4-6 8-6s8 2 8 6"/>'),
  food:sv('<path d="M7 3v8a2 2 0 0 0 4 0V3M9 11v10M17 3c-2 2-3 5-3 8h3v10"/>'),
  sleep:sv('<path d="M20 14.500A8 8 0 1 1 9.500 4a6.500 6.500 0 0 0 10.500 10.500z"/>'),
  walk:sv('<circle cx="13" cy="4.500" r="1.800"/><path d="M12 8l-3 4 3 3-1 6M12 8l3 3 3 1M9 12l-4 1"/>'),
  heartbeat:sv('<path d="M3 12h4l2-5 4 10 2-5h6"/>'),
  widget:sv('<rect x="3" y="3" width="8" height="8" rx="2"/><rect x="13" y="3" width="8" height="8" rx="2"/><rect x="3" y="13" width="8" height="8" rx="2"/><rect x="13" y="13" width="8" height="8" rx="2"/>')
};
U.IC=IC;
/* a small flame that grows with the streak */
U.flame=function(n){
  const t=n>=60?'gold':n>=30?'vio':n>=14?'blue':n>=7?'hot':n>=1?'warm':'cold';
  return '<svg class="flame f-'+t+'" viewBox="-14 -44 28 46" aria-hidden="true"><path class="fl1" d="M0 0 C-10 -4 -12 -16 -4 -24 C-3 -18 0 -16 1 -20 C2 -28 -2 -32 2 -40 C10 -30 14 -14 8 -4 C6 -1 3 0 0 0 Z"/><path class="fl2" d="M0 -2 C-5 -5 -5 -12 -1 -16 C0 -12 2 -11 3 -14 C6 -9 5 -4 0 -2Z"/></svg>';
};

/* copy text to the clipboard; resolves true only when it really worked (a rejected write must not claim success) */
U.copyText=function(text,fallbackEl){
  const viaExec=()=>{try{if(fallbackEl){fallbackEl.focus();fallbackEl.select();return!!document.execCommand('copy')}}catch(e){}return false};
  try{
    if(navigator.clipboard&&navigator.clipboard.writeText)return navigator.clipboard.writeText(text).then(()=>true,()=>viaExec());
  }catch(e){}
  return Promise.resolve(viaExec());
};

/* ---------------- toasts ---------------- */
let tSys;
U.sys=function(msg,kind,silent){
  const e=$('#sys');$('#sysT').textContent=msg;e.className='show '+(kind||'');
  if(!silent){if(kind==='bad')F.play('sharp');else if(kind==='good')F.play('quest');else F.play('pick')}
  clearTimeout(tSys);tSys=setTimeout(()=>{e.className=''},4200);
};

/* ---------------- the celebration queue ----------------
   Level ups, gates, realms and new gear arrive close together. They wait their turn and play one after another.
   Tap anywhere to move on. */
const Q=[];let showing=false,tOv=null,kick=null;
/* order of importance when several moments arrive together: a penalty, the gate, the new realm, level-ups, gear, then the rest */
const PRIO={bad:1,boss:2,gate:2,realm:3,level:4,item:5};
U.cele=function(c){
  c.prio=PRIO[c.kind]||6;
  /* two level-ups in one go: only the last one matters */
  if(c.kind==='level'){for(let i=Q.length-1;i>=0;i--)if(Q[i].kind==='level')Q.splice(i,1)}
  Q.push(c);
  if(!showing){clearTimeout(kick);kick=setTimeout(()=>{Q.sort((a,b)=>a.prio-b.prio);nextCele()},70)}
};
function defaultHtml(c){
  return '<h1>'+esc(c.h||'')+'</h1>'+(c.big?'<div class="big">'+esc(c.big)+'</div>':'')+(c.p?'<p>'+esc(c.p)+'</p>':'')+(c.btn?'<button class="btn ovbtn" data-a="'+c.btn[0]+'">'+esc(c.btn[1])+'</button>':'');
}
function nextCele(){
  const c=Q.shift();
  if(!c){showing=false;return}
  showing=true;
  const o=$('#ov');$('#ovb').innerHTML=c.html||defaultHtml(c);
  $('#ovb').className='ovb k-'+(c.kind||'plain');
  o.className='on '+(c.kind||'');
  if(c.sound)F.play(c.sound);
  if(c.vib)F.vib(c.vib);
  if(c.fx)try{c.fx()}catch(e){}
  clearTimeout(tOv);tOv=setTimeout(closeCele,c.ms||2800);
}
let closing=false;
function closeCele(){
  if(closing)return;   /* two quick taps must close one card, not skip the next one unseen */
  closing=true;clearTimeout(tOv);$('#ov').className='';
  setTimeout(()=>{closing=false;nextCele()},260);
}
U.act.ovClose=closeCele;
U.clearCele=function(){Q.length=0;freshGear=[];clearTimeout(tOv);clearTimeout(kick);$('#ov').className='';showing=false;closing=false};
U.overlay=function(kind,h,big,p,ms){U.cele({kind:kind||'',h:h,big:big,p:p,ms:ms})};

/* ---------------- the phone's Back button ----------------
   Layers from the bottom up: Today, another screen, a sheet. Every open layer owns one history entry that carries its depth, so Back always takes away the top
   one and leaves the app only from Today. A layer closed from inside the app gives its entry back a moment later: if the next one opens straight away it is reused. */
const sheetOn=()=>$('#sheet').classList.contains('on'),depth=()=>{try{return(history.state&&history.state.hs)||0}catch(e){return 0}},want=()=>(U.tab!=='home'?1:0)+(sheetOn()?1:0)+(U.scene?1:0);
U.syncHist=()=>syncHist();
let backT=null,going=false,goT=null;
function syncHist(){
  clearTimeout(backT);backT=null;if(going)return;   /* our own step back is still landing: it calls this again when it has */
  const w=want(),d=depth();
  try{
    if(d<w)for(let i=d+1;i<=w;i++)history.pushState({hs:i},'');
    else if(d>w){going=true;clearTimeout(goT);goT=setTimeout(()=>{going=false;syncHist()},900);history.go(w-d)}
  }catch(e){going=false}
}
const pushHist=syncHist,popHist=()=>{clearTimeout(backT);backT=setTimeout(syncHist,120)};
try{if(depth())history.replaceState({hs:0},'')}catch(e){}   /* a reload starts on Today with nothing open */
/* closing a sheet half way keeps what was done in it: a plate, rehab moves, a mobility drill */
U.settle=function(sh){if(U.settlePlate)U.settlePlate(sh);if(U.settleRehab)U.settleRehab(sh);if(U.settleMob)U.settleMob(sh)};

/* ---------------- sheets ---------------- */
U.openSheet=function(title,body,foot,opts){
  opts=opts||{};
  document.querySelectorAll('#sheet .shh .pmeal,#sheet .shh .shx').forEach(x=>x.remove());   /* what the last sheet put beside its title */
  if($('#shT').textContent!==title){const ub=$('#undoBar');if(ub)ub.classList.remove('on')}   /* an undo belongs to the sheet it was made in */
  $('#shT').textContent=title;const b=$('#shBody');b.innerHTML=body;b.className=opts.col?'col':'';
  $('#shFoot').innerHTML=foot||'';$('#shFoot').hidden=!foot;
  const el=$('#sheet'),was=el.classList.contains('on');el.className=(opts.full?'full ':'')+(opts.cls?opts.cls+' ':'')+(was?'':'first ')+'on';
  document.body.classList.toggle('adding',!!opts.adding);
  $('#scrim').classList.add('on');document.body.classList.add('lock');b.scrollTop=0;
  pushHist();
};
U.hideSheet=function(){
  const ae=document.activeElement;if(ae&&ae.blur&&ae!==document.body&&$('#sheet').contains(ae))ae.blur();   /* a number being typed is saved before the sheet goes */
  U.shutAdding=document.body.classList.contains('adding');
  $('#scrim').classList.remove('on');$('#sheet').classList.remove('on');document.body.classList.remove('lock','adding');
  U.sh=null;U.sheetShutAt=Date.now();
};
/* a form video on YouTube: the round button at the end of a row, or, with a channel name, one line under a move */
U.vid=function(url,what,by){
  if(!url)return'';const play='<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M8.500 5.800v12.400l10-6.200z"/></svg>';
  return `<a class="${by?'vd-l':'vd'}" href="${esc(url)}" target="_blank" rel="noopener" data-a="vidOpen" aria-label="Watch the form of ${esc(what)} on YouTube">${play}${by?'<span>Watch the form<em>'+esc(by)+'</em></span>':''}</a>`;
};
/* a running player waits while the video is watched; the link itself does the opening */
U.act.vidOpen=function(){if(U.act.mobWatch)U.act.mobWatch()};
U.closeSheet=function(){U.hideSheet();U.render();popHist()};
U.closeSheetQuiet=function(){U.hideSheet();popHist()};
window.addEventListener('popstate',()=>{
  if(going){going=false;clearTimeout(goT);syncHist();return}
  if(depth()>=want()){popHist();return}
  if(U.scene)U.scene.close(true);
  else if(sheetOn()){U.settle(U.sh);U.hideSheet();U.render()}
  else if(U.tab!=='home')U.act.tab('home');
});
U.act.close=function(){U.settle(U.sh);U.closeSheet()};
U.keepScroll=function(fn){const y=$('#shBody').scrollTop;fn();$('#shBody').scrollTop=y};

/* ---------------- navigation and rendering ---------------- */
/* U.paint puts a screen in place. A new tab is drawn whole; the same tab drawn again (after a tap, a sync, the minute tick) keeps every element that has
   not changed and touches only the ones that have, so the hunter never restarts, a ring moves on from where it was, and a tap costs a few milliseconds. */
let painted='';
const calm=()=>window.matchMedia&&window.matchMedia('(prefers-reduced-motion: reduce)').matches;
U.calm=calm;
/* a changed number rolls to its new value, at most 24 steps a second */
const numOf=t=>/^[−-]?[\d,]*\.?\d+$/.test(t)?parseFloat(t.replace(/,/g,'').replace('−','-')):null;
function roll(node,to){
  const a=numOf(node.data),b=numOf(to);
  if(a==null||b==null||a===b||calm()||document.hidden){node.data=to;return}
  const dec=(to.split('.')[1]||'').length,sep=Math.abs(b)>=1000,t0=performance.now(),dur=Math.min(520,260+Math.abs(b-a)*4);let last=0;node._to=to;
  const f=t=>{if(node._to!==to||!node.isConnected)return;const u=Math.min(1,(t-t0)/dur);
    if(u>=1){node.data=to;return}
    if(t-last>40){last=t;const v=a+(b-a)*(1-Math.pow(1-u,3));node.data=sep?v.toLocaleString('en-US',{minimumFractionDigits:dec,maximumFractionDigits:dec}):v.toFixed(dec)}
    requestAnimationFrame(f)};
  requestAnimationFrame(f);
}
const same=(a,b)=>a.nodeType===b.nodeType&&a.nodeName===b.nodeName&&(a.id||'')===(b.id||'')&&(a.nodeType!==1||(a.getAttribute('data-a')||'').split(':')[0]===(b.getAttribute('data-a')||'').split(':')[0]);
function patch(a,b){
  if(a.nodeType===3){const now=a._to||a.data;if(now!==b.data){if(a.parentNode&&a.parentNode.hasAttribute&&a.parentNode.hasAttribute('data-roll'))roll(a,b.data);else{a._to=null;a.data=b.data}}return}
  if(a.nodeType!==1)return;
  const k=b.getAttribute('data-key');if(k!=null&&k===a.getAttribute('data-key'))return;   /* a big drawing says itself when it is the same one */
  if(k!=null||/^(INPUT|SELECT|TEXTAREA|CANVAS)$/.test(a.nodeName)){if(k!=null||!a.isEqualNode(b)||a.value!==b.value)a.replaceWith(b);return}
  for(let i=a.attributes.length-1;i>=0;i--){const n=a.attributes[i].name;if(!b.hasAttribute(n))a.removeAttribute(n)}
  for(let i=0;i<b.attributes.length;i++){const at=b.attributes[i];if(a.getAttribute(at.name)!==at.value)a.setAttribute(at.name,at.value)}
  kids(a,b);
}
function kids(a,b){
  const x=Array.from(a.childNodes),y=Array.from(b.childNodes);let i=0;
  y.forEach(n=>{
    let j=i;while(j<x.length&&j<i+4&&!same(x[j],n))j++;
    if(j<x.length&&j<i+4&&same(x[j],n)){while(i<j)x[i++].remove();patch(x[i++],n)}
    else a.insertBefore(n,x[i]||null);
  });
  while(i<x.length)x[i++].remove();
}
U.paint=function(h){
  const sc=$('#screen');
  if(painted!==U.tab||fresh||!sc.firstElementChild){sc.innerHTML=h;painted=U.tab;return}
  const t=document.createElement('template');t.innerHTML=h;kids(sc,t.content);
};
let fresh=true,enteredAt=0;
/* play a small motion on an element without forcing the page to be measured */
U.play=function(el,frames,ms,ease){if(el&&el.animate&&!calm())try{return el.animate(frames,ms&&typeof ms==='object'?ms:{duration:ms||240,easing:ease||'cubic-bezier(.2,.9,.2,1)'})}catch(e){}return null};
/* the dock: four screens with the plus in the middle. The Hunter has no tab since version 0.15: it opens when you tap the hunter on Today. Settings is a page behind the name on Today and has no place in it. */
const DOCK=['home','health','add','path','stats'];U.DOCK=DOCK;
U.render=function(anim){
  F.applyTheme();
  /* a plain re-render (after logging something) must not replay the whole entrance; only tab switches and boot do */
  fresh=!!anim;if(anim)enteredAt=Date.now();
  const entering=Date.now()-enteredAt<700;   /* a sync that lands while the screen is still arriving must not cut its entrance short */
  $('#screen').classList.toggle('quiet',!entering);$('#screen').classList.toggle('in',entering);
  /* the Health and Hunter screens fill the space above the dock and only scroll if a large system font needs it */
  $('#screen').classList.toggle('hlx',U.tab==='health');$('#screen').classList.toggle('fitx',U.tab==='armory'||U.tab==='forge'||U.tab==='stats');$('#screen').classList.toggle('tdx',U.tab==='home');$('#screen').classList.toggle('jnx',U.tab==='path');
  const v=U.views[U.tab];if(v)v();
  const at=U.tab==='armory'?'home':U.tab,idx=DOCK.indexOf(at),S=E.S();
  document.querySelectorAll('#dock>button[role="tab"]').forEach(b=>{b.setAttribute('aria-selected',b.dataset.a==='tab:'+at)});
  $('#dock').classList.toggle('nosel',idx<0);if(idx>=0)$('#dockInd').style.transform='translateX('+(idx*100)+'%)';
  const dots={path:E.reviewDue()};
  /* a gold dot means something is waiting there: it is its own button and takes you straight to it (the week's report; new gear shows on the hunter itself). A backup or an update waits behind the name on Today. */
  U.dockDots(dots);
  if(HS.knight&&U.tab!=='home'&&U.tab!=='armory')HS.knight.mount();   /* a page without the hunter: he hears that he is off the screen and stops */
  if(anim)U.enter();
  fresh=false;
};
/* how a screen arrives; motion.js gives it a direction */
U.enter=function(){U.play($('#screen'),[{opacity:0,transform:'translateY(8px)'},{opacity:1,transform:'none'}],200)};
U.waiting=()=>!!(E.backupDue&&E.backupDue())||!!U.update;
const DOTS={path:['Your weekly report is ready. Open it.']};
U.dockDots=function(dots){
  const dock=$('#dock');if(!dock)return;
  let box=$('#dkdots');if(!box){box=document.createElement('div');box.id='dkdots';box.setAttribute('role','presentation');dock.appendChild(box)}
  box.innerHTML=DOCK.map((t,i)=>dots[t]?`<button class="dkd" style="left:calc(${(i+.5)*20}% + 12px)" data-a="dkdot:${t}" aria-label="${DOTS[t]?DOTS[t][0]:'Open'}"><i></i></button>`:'').join('');
};
U.act.dkdot=function(t){
  F.play('nav');F.vib(8);U.tab=t;U.render(true);syncHist();
  if(t==='path')U.reportSheet();
};
U.act.tab=function(v){
  if(sheetOn())return;
  if(v===U.tab){const sc=$('#screen');if(sc.scrollTop>4)sc.scrollTo({top:0,behavior:calm()?'auto':'smooth'});return}   /* a second tap on the open tab goes back to its top */
  $('#screen').scrollTop=0;if(U.leave)U.leave(v);U.tab=v;F.play('nav');F.vib(8);U.render(true);if(want()<depth())popHist();else syncHist();
};   /* scrolled back first: asking after the redraw would make the browser lay the page out twice */
U.act.sound=function(){
  const c=E.cfg();c.sound=!c.sound;E.save();
  if(c.sound){F.unlock();F.play('pick')}
  U.render();
};

/* ---------------- event dispatch: data-a="name:arg" ---------------- */
document.addEventListener('click',e=>{
  const b=e.target.closest('[data-a]');if(!b)return;
  /* a sheet or card that has been dismissed can still be reached by a screen reader or a keyboard: ignore it */
  const shell=b.closest('#sheet,#ov');if(shell&&!shell.classList.contains('on'))return;
  /* a quick second tap on a sheet button lands on whatever is under the sheet once it has closed: ignore taps outside a sheet for a moment */
  if(!shell&&Date.now()-(U.sheetShutAt||0)<250&&!(U.shutAdding&&b.closest('#dock')))return;   /* the plus sheet leaves the dock in place, so there the tap is meant */
  const a=b.dataset.a,i=a.indexOf(':'),k=i<0?a:a.slice(0,i),v=i<0?'':a.slice(i+1);
  const fn=U.act[k];if(fn)fn(v,b,e);
});
document.addEventListener('keydown',e=>{if(e.key==='Escape'&&sheetOn())U.act.close()});

/* ---------------- voice ---------------- */
const hashStr=s=>{let h=2166136261;for(let i=0;i<s.length;i++){h^=s.charCodeAt(i);h=Math.imul(h,16777619)}return h>>>0};
U.say=function(group,key,ctx){
  const lvl=E.cfg().roast||'playful';
  return HS.say(group,key,lvl,ctx||{seed:hashStr(E.dkey()+key+new Date().getHours())});
};
U.hype=function(key,ctx){const t=HS.say('hype',key,'playful',ctx);U.lastHype={text:t,t:Date.now()};return t};

/* ---------------- game events become moments ---------------- */
E.on('aura',n=>{
  if(!n)return;
  const e=document.createElement('div');e.className='apop '+(n<0?'neg':'pos');e.textContent=(n>0?'+':'−')+Math.abs(n)+' XP';
  document.body.appendChild(e);setTimeout(()=>e.remove(),1400);
});
const ray='<div class="rays" aria-hidden="true"></div>';
E.on('level',e=>{
  const rk=e.rankUp,line=U.hype('level'),nx=E.lv();
  const hex='<svg class="hexb" viewBox="0 0 58 64" aria-hidden="true"><polygon points="29,2 55,17 55,47 29,62 3,47 3,17"/><text x="29" y="43" text-anchor="middle">'+e.to.rank+'</text></svg>';
  U.cele({kind:'level',sound:null,ms:rk?3800:3000,
    html:ray+'<h1>'+(rk?'RANK UP':'LEVEL UP')+'</h1>'+(rk?hex:'<div class="big">LV '+e.to.L+'</div>')+(rk?'<div class="big sm">LEVEL '+e.to.L+'</div>':'')+'<p>'+esc(line)+'</p><p class="sub">Next level at '+fmt(E.LVF(e.to.L+1))+' XP.</p>'});
});
E.on('locked',()=>U.sys('Level-up locked by fatigue. Train to break it.','bad'));
E.on('protein',()=>{U.sys(U.hype('protein'),'good');if(HS.ui.bubble)HS.ui.bubble()});
E.on('fatigue',on=>{if(on)U.sys('FATIGUED. XP gains halved and levels locked until you train.','bad')});
E.on('penalty',p=>{
  const total=p.base+p.extra,roast=U.say('roast',p.why==='absent'?'absent':'skip');
  U.cele({kind:'bad',ms:p.why==='absent'?5200:4200,
    html:'<h1>'+(p.why==='absent'?'ABSENT':'QUEST FAILED')+'</h1><div class="big">−'+total+'</div><p>'+esc((p.why==='absent'?'You did not show up. ':'You skipped. ')+(p.strict==='chill'?'XP lost.':'Fatigue holds your level until you train.')+(p.extra?' Second miss in a row hits twice.':''))+'</p>'+(roast?'<p class="roast">'+esc(roast)+'</p>':'')+(E.cfg().contract?'<p class="contract">Your contract: '+esc(E.cfg().contract)+'</p>':'')+(p.why!=='absent'&&E.canReopen()?'<button class="btn ghost ovbtn" data-a="reopen">Take it back</button>':'')});
});
/* a gate falls: the shadow soldier rises from the ground */
E.on('kcal',k=>{(U.bossInfo=U.bossInfo||{}).kcal=k});
E.on('camp',c=>{(U.bossInfo=U.bossInfo||{}).camp=c});
E.on('boss',b=>{(U.bossInfo=U.bossInfo||{}).boss=b});
E.on('gate',g=>{
  const info=U.bossInfo||{};U.bossInfo=null;
  const n=E.S().gates.length,boss=!!g.boss,last=boss&&info.boss&&info.boss.last;
  const extra=[];
  if(boss&&!last&&info.kcal)extra.push('Daily target now '+info.kcal.to+' kcal (was '+info.kcal.from+').');
  if(boss&&!last&&info.camp)extra.push('Camp week: eat at '+fmt(info.camp.kcal)+' kcal for 7 days, train as normal.');
  const sold='<svg class="asold" viewBox="0 0 160 220" aria-hidden="true"><path d="'+HS.avatar.BODY+'"/><path d="'+HS.avatar.HEAD+'"/><rect class="se" x="67" y="29" width="10" height="4" rx="2"/><rect class="se" x="83" y="29" width="10" height="4" rx="2"/></svg>';
  U.cele({kind:boss?'boss':'gate',ms:boss?5200:3800,sound:'arise',vib:[40,40,40,40,220],
    fx:()=>F.burstCenter(boss?160:110),
    html:'<div class="arise"><div class="smoke">'+[0,1,2,3,4,5,6,7].map(i=>'<i style="--i:'+i+'"></i>').join('')+'</div>'+sold+'</div><h1 class="atxt">ARISE</h1><div class="big">'+g.kg+' kg</div><p>'+esc(boss?(last?'FINAL BOSS DOWN. You reached your goal.':'BOSS DOWN. A stronger shadow joins your army.'):(g.count>1?g.count+' gates fell at once. ':'Gate cleared. ')+'Shadow '+n+' joins your army.')+'</p>'+extra.map(x=>'<p class="sub">'+esc(x)+'</p>').join('')});
});
/* a new realm: the whole world changes */
E.on('realm',r=>{
  U.cele({kind:'realm',ms:4600,sound:'level',
    fx:()=>{setTimeout(()=>{F.applyTheme();U.render()},900);F.confetti(120)},
    html:ray+'<div class="kicker">NEW REALM</div><h1>'+esc(r.name.toUpperCase())+'</h1><p>'+esc(r.line)+'</p><p class="sub">The look of the whole app has changed. Change it any time in Settings, under Look and sound.</p>'});
});
E.on('realmpick',()=>{F.applyTheme();F.play('equip');U.render()});
/* gear that unlocks together is shown together: one card for one item, a grid for several */
let freshGear=[],freshT=null;
E.on('unlock',it=>{
  const S=E.S();if(S.newItems.indexOf(it.id)<0)S.newItems.push(it.id);E.persist();
  freshGear.push(it);clearTimeout(freshT);freshT=setTimeout(showGear,60);
});
function showGear(){
  const list=freshGear;freshGear=[];if(!list.length)return;
  const S=E.S();
  if(list.length===1){
    const it=list[0],slot=(HS.SLOTS.find(s=>s[0]===it.slot)||[0,it.slot])[1];
    U.cele({kind:'item',ms:3400,fx:()=>F.confetti(70),
      html:ray+'<div class="kicker">ITEM ACQUIRED</div><div class="icard">'+(it.slot==='title'?'<div class="ttl">\u00AB '+esc(it.name)+' \u00BB</div>':'<div class="iprev">'+HS.avatar.thumb(it,S.equip)+'</div>')+'<b>'+esc(it.name)+'</b><small>'+esc(slot)+' \u00B7 equipped</small></div><p>'+esc(it.desc)+'</p><button class="btn ovbtn" data-a="gotoArmory">See my gear</button>'});
    return;
  }
  U.cele({kind:'item',ms:4200,fx:()=>F.confetti(110),
    html:ray+'<div class="kicker">'+list.length+' ITEMS ACQUIRED</div><div class="igrid">'+list.slice(0,6).map(it=>'<div class="icard sm">'+(it.slot==='title'?'<div class="ttl sm">\u00AB '+esc(it.name)+' \u00BB</div>':'<div class="iprev">'+HS.avatar.thumb(it,S.equip)+'</div>')+'<b>'+esc(it.name)+'</b></div>').join('')+'</div>'+(list.length>6?'<p class="sub">and '+(list.length-6)+' more</p>':'')+'<button class="btn ovbtn" data-a="gotoArmory">See my gear</button>'});
}
U.act.gotoArmory=function(){closeCele();setTimeout(()=>{U.act.tab('armory')},120)};
E.on('goal',g=>{U.sys('Goal cleared: '+g.t+'. +'+g.aura+' XP. '+U.hype('goal'),'good',true);F.burstCenter(40)});
/* streak milestones that land together become one line (the daily streak first); payouts are unchanged */
let stkQ=[];
E.on('streak',s=>{
  stkQ.push(s);if(stkQ.length>1)return;
  setTimeout(()=>{
    const q=stkQ;stkQ=[];
    const vis=q.filter(x=>x.kind!=='clear'),top=a=>a.reduce((m,x)=>x.step>m.step?x:m),sp=vis.filter(x=>x.kind==='spark'),first=sp.length?top(sp):vis.length?top(vis):null,tot=q.reduce((a,x)=>a+(+x.aura||0),0);
    if(!first){U.sys('Streak milestone! +'+tot+' XP.','good',true);return}
    const nm=HS.STREAK_NAMES[first.kind]||'Streak',more=vis.length-1;
    U.sys(nm+': '+first.step+' days! '+U.hype('streak',{n:first.step})+' +'+tot+' XP'+(more>0?' \u00B7 '+more+' more milestone'+(more===1?'':'s'):'')+'.','good',true);F.burstCenter(70);
    if(first.kind==='spark'&&U.lastHype)U.lastHype.text=nm+': '+first.step+' days.';
  },0);
});
E.on('bonus',b=>{
  if(b.auto){U.sys('Bonus quest done: '+b.t+'. +'+b.a+' XP. '+U.hype('bonus'),'good',true);F.play('goal');F.vib([20,40,20])}
  if(U.refreshBonus)U.refreshBonus(b.id);
});
E.on('bonusall',()=>{
  U.sys(U.hype('bonusall')+' +'+E.BONUS_ALL+' XP.','good',true);F.play('streak');F.vib([30,30,30,30,90]);F.confetti(70);
  if(U.refreshBonus)U.refreshBonus();
});
E.on('equip',()=>{F.play('equip');F.vib(12)});
E.on('clear',st=>{
  const line=st.score>=3?U.hype('clear'):st.score>=1?'Part of a day banked. Tomorrow is a clean slate. Never miss twice.':'Rough one. It happens. The System logged it honestly, and that counts. Show up tomorrow.';
  F.burstCenter(st.score>=3?60:20);
  U.cele({kind:'clear',ms:6000,sound:'quest',
    html:ray+'<h1>DAY CLEARED</h1><div class="big">'+st.score+' / 6</div><div class="dsl">PILLARS LIT</div><p>'+esc(line)+'</p><button class="btn ovbtn" data-a="chestOpen">Open today\'s chest</button>'});
});
E.on('reset',()=>{F.applyTheme();U.render(true)});
/* another copy of the app saved something: show it, but never rebuild the screen under an open sheet */
E.on('external',()=>{F.applyTheme();if(!U.sh)U.render()});
E.on('storagefail',()=>U.sys('This phone refused to save. Storage may be full or blocked. Save a backup file now (Settings, Save my data).','bad'));
E.on('pwa-update',()=>U.sys('A new version is ready. Close and reopen the app to get it.','',true));

/* quest combo: finishing quests back to back builds a combo with a rising note */
let comboN=0,comboT=0;
U.bump=function(){
  const now=Date.now();
  comboN=(now-comboT<90*60000)?comboN+1:1;comboT=now;
  if(comboN<2)return;
  const e=document.createElement('div');e.className='combo2';e.innerHTML='QUEST COMBO \u00D7'+comboN+'<small>'+(comboN>=4?'ON FIRE':'KEEP IT GOING')+'</small>';
  document.body.appendChild(e);setTimeout(()=>e.remove(),1500);
  F.play('star',Math.min(comboN-2,5));
};
E.on('meal',m=>{if(m.first)U.bump()});
E.on('workout',()=>U.bump());
E.on('protein',()=>U.bump());
E.on('rehab',()=>U.bump());
E.on('clear',()=>U.bump());
E.on('water',w=>{if(w.hit)U.bump()});
/* the backdrop drifts slower than the page as you scroll */
(function(){
  const sc=document.getElementById('screen');if(!sc)return;let raf=0;
  sc.addEventListener('scroll',()=>{if(raf)return;raf=requestAnimationFrame(()=>{raf=0;sc.style.setProperty('--sy',sc.scrollTop+'px')})},{passive:true});
})();

/* ---------------- first run, boot ---------------- */
U.boot=function(){
  HS.avatar.mount();
  F.applyTheme();F.startBg();
  if(HS.pwa)HS.pwa.persist();
  E.compact();
  const sw=E.sweep(),S=E.S();E.sparkSweep();E.sparkEarn();
  E.checkUnlocks();E.checkGoals();
  U.render(true);
  if(!S.welcomed){
    if(Object.keys(S.weights).length||S.aura>0){S.welcomed=true;E.persist()}
    else setTimeout(()=>U.welcome&&U.welcome(),250);
  }
  /* Samsung Health: a quiet refresh when the app opens and whenever it comes back to the front (at most every 10 minutes) */
  const hAuto=()=>{if(HS.health&&HS.health.auto)HS.health.auto().then(r=>{U.rollDay&&U.rollDay();if(r&&r.ok&&U.tab==='home'&&!U.sh)U.render()}).catch(()=>{});if(U.foodLinkAuto)U.foodLinkAuto().catch(()=>{})};
  hAuto();document.addEventListener('visibilitychange',()=>{if(!document.hidden)hAuto()});
  if(HS.widget)HS.widget.start();
  /* steps and strain follow you while the app is open */
  if(HS.health&&HS.health.native()){
    HS.health.onMove=()=>{U.rollDay&&U.rollDay();if(!U.sh&&!U.scene&&/^(home|stats|path)$/.test(U.tab))U.render()};
    HS.health.follow();document.addEventListener('visibilitychange',()=>HS.health.follow());
    const w=HS.native.plugin('HabitWidget');if(w&&w.addListener)try{w.addListener('steps',()=>HS.health.live(true))}catch(e){}
  }
  /* what the first tap would otherwise wait for: the sound engine and the long sums, done while nothing is happening */
  const idle=window.requestIdleCallback||(f=>setTimeout(f,300));
  setTimeout(()=>{[()=>F.warm&&F.warm(),()=>E.gateAhead(),()=>E.weekdayOdds(),()=>E.works(),()=>E.muscles(),()=>{E.insights(1);if(U.tab==='home'&&!U.sh)U.render()}].forEach(f=>idle(()=>{try{f()}catch(e){}}))},900);
  if(E.unreadable)setTimeout(()=>U.sys(E.recovered?'Your saved data could not be read, so yesterday\u2019s automatic copy was restored. The unreadable text is kept aside.':'Your saved data could not be read. The text is kept aside and nothing was overwritten. In Settings, Save my data, \u201cRestore yesterday\u2019s automatic copy\u201d may help.','bad'),900);
  if(sw.length){
    const missed=sw.filter(x=>!x.pass).length,pass=sw.filter(x=>x.pass).length;
    setTimeout(()=>{
      if(missed)U.sys('The System noticed '+missed+' missed session'+(missed>1?'s':'')+'. '+(U.say('roast','absent')||'Penalty applied.'),'bad');
      else if(pass)U.sys('A missed session was covered by your weekly rest pass.','');
    },700);
  }
  /* the Android app learns when a newer build is out */
  if(HS.native&&HS.native.checkUpdate)HS.native.checkUpdate().then(u=>{if(u){U.update=u;setTimeout(()=>{U.sys('A newer version is ready (build '+u.latest+'). Open Settings to download it.','good',true);U.render()},1500)}}).catch(()=>{});
  /* manifest shortcuts: ?go=food | water | weigh */
  const go=(new URLSearchParams(location.search)).get('go');
  if(go)setTimeout(()=>{
    if(go==='food')U.plateSheet(U.mealOpen());
    else if(go==='water')U.act.water&&U.act.water();
    else if(go==='weigh')U.weighSheet();
  },500);
  /* coming back to the app after a while: new day, new windows */
  let lastDay=E.dkey();
  /* a new day (the app's day ends at 5 am, or when the owner gets up after an early night): a sheet left open belongs to yesterday, and yesterday is settled. This also runs while the app stays open overnight. */
  const rollDay=U.rollDay=()=>{
    if(E.dkey()===lastDay)return false;
    lastDay=E.dkey();if(U.sh)U.closeSheetQuiet();
    E.sweep();E.sparkSweep();E.sparkEarn();E.checkUnlocks();E.checkGoals();
    return true;
  };
  document.addEventListener('visibilitychange',()=>{
    if(document.hidden)return;
    rollDay();
    if(!U.sh)U.render();
  });
  let restTicks=0;setInterval(()=>{if(document.hidden)return;if(document.body.classList.contains("holdstill")){if(++restTicks%5)return}else restTicks=0;   /* 0.18: a resting screen refreshes every five minutes, not every minute */
    const rolled=rollDay();if(!U.sh&&U.tab==='home'&&!showing)U.render(rolled)},60000);   /* a quiet refresh: times and windows move on, the cards do not replay their entrance */
};
})();
