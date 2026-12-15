/* ui-brand.js: the two sheets about how the app reaches you outside the app. "Your icon" shows the hunter's mark in the eight moods it wears
   (on the widgets, in reminders and on a pinned home-screen icon) and what makes it change, and "Nudge sound" lets you choose and audition
   the sound of the reminders (js/chimes.js). Both open from Settings, Look and sound. Loads after ui-insight.js. */
(function(){
'use strict';
const HS=window.HS=window.HS||{};
const E=HS.E,F=HS.fx,U=HS.ui,B=HS.brand;
const esc=U.esc,A=U.act;
const P=()=>HS.native&&HS.native.plugin('HabitWidget');

/* ---------- Your icon ---------- */
function iconSheet(){
  const info=E.MOOD_INFO,now=E.mood(),sel=(U.sh&&U.sh.type==='icon'&&U.sh.sel)||now.key,m=info[sel];
  const nat=!!(HS.native&&HS.native.native()&&P());
  U.sh={type:'icon',sel:sel};
  const live=sel===now.key;
  U.openSheet('Your icon',`<div class="ick">
    <div class="ic-hero">${B.img(sel,'big',100)}<b>${esc(m.name)}${live?'<i>now</i>':''}</b><span>${esc(live?now.line:m.when)}</span></div>
    <div class="ic-grid" role="group" aria-label="Moods">${E.MOOD_ORDER.map(k=>`<button class="ic-c${k===sel?' sel':''}${k===now.key?' cur':''}" data-a="iconPick:${k}" aria-pressed="${k===sel}">${B.img(k,'',44)}<em>${esc(info[k].name)}</em></button>`).join('')}</div>
  </div>`,
  `${nat?'<button class="btn" data-a="iconPin">Add it to the home screen</button>':''}<button class="btn ghost" data-a="close">Done</button>`);
}
A.iconSheet=function(){F.play('nav');U.sh={type:'icon'};iconSheet()};
A.iconPick=function(k){F.play('pick');F.vib&&F.vib(8);U.sh={type:'icon',sel:k};iconSheet()};
A.iconPin=async function(){
  try{
    const r=await P().pinIcon();
    U.sys(r&&r.supported?'Pick where it goes. Its picture follows your mood.':'Your launcher cannot pin an icon. The widgets and reminders still change.',r&&r.supported?'good':'');
  }catch(e){U.sys('Could not add it.','bad')}
};

/* ---------- Nudge sound ---------- */
const kinds=()=>HS.chimes.CATS;
function nudgeSheet(){
  const C=HS.chimes,cur=E.cfg().nudgeSound||'system',kind=(U.sh&&U.sh.type==='nudge'&&U.sh.kind)||'meal';
  U.sh={type:'nudge',kind:kind};
  U.openSheet('Nudge sound',`<div class="ns">
    <div class="ns-list" role="radiogroup" aria-label="Sound">${C.ORDER.map(k=>{const p=C.PACKS[k];return `<div class="ns-o${k===cur?' sel':''}" role="radio" aria-checked="${k===cur}">
      <button class="ns-pick" data-a="nsPick:${k}"><i></i><span><b>${esc(p.name)}</b><small>${esc(p.tag)}</small></span></button>
      <button class="ns-play" data-a="nsPlay:${k}" aria-label="Hear ${esc(p.name)}"><svg viewBox="0 0 24 24" width="18" height="18"><path d="M8 5v14l11-7z" fill="currentColor"/></svg></button></div>`}).join('')}</div>
    <div class="ns-kinds" role="group" aria-label="Which reminder to hear">${kinds().map(c=>`<button class="${c.id===kind?'on':''}" data-a="nsKind:${c.id}" aria-pressed="${c.id===kind}">${esc(c.name)}</button>`).join('')}</div>
    <div class="ns-hint">Meal rises, water drips, training hits, the day climbs.</div>
  </div>`,'<button class="btn ghost" data-a="close">Done</button>');
}
A.nudgeSound=function(){F.play('nav');U.sh={type:'nudge'};nudgeSheet()};
A.nsPlay=function(k){HS.chimes.play(k,U.sh&&U.sh.kind||'meal')};
A.nsKind=function(c){U.sh={type:'nudge',kind:c};nudgeSheet();HS.chimes.play(E.cfg().nudgeSound||'system',c)};
A.nsPick=function(k){
  const c=E.cfg();c.nudgeSound=k;E.save();
  nudgeSheet();HS.chimes.play(k,U.sh.kind);
  /* the reminders move to the new sound's channels */
  if(HS.notify&&HS.notify.available()&&E.S().remind.on)HS.notify.channels(true).then(()=>HS.notify.schedule());
};
})();
