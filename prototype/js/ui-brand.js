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
const KIC={meal:'M7 3v7a2.500 2.500 0 0 0 5 0V3M9.500 12.500V21M17 3c-2 1.500-2.500 4-2.500 7.500H17V21',water:'M12 3.500c3.500 4 5.500 6.700 5.500 9.500a5.500 5.500 0 0 1-11 0c0-2.800 2-5.500 5.500-9.500z',train:'M3 12h2M19 12h2M6.500 7.500v9M9.500 9.500v5M14.500 9.500v5M17.500 7.500v9M9.500 12h5',rehab:'M12 5.500a2 2 0 1 0 0-.01M4 20l5-4 3-6 3 6 5 4M8 10h8',sleep:'M19 14.500A7.500 7.500 0 1 1 10 5a6 6 0 0 0 9 9.500z',day:'M12 3l2.200 6.200L20.500 12l-6.300 2.800L12 21l-2.200-6.200L3.500 12l6.300-2.800z'};
const SAMPLE={meal:'Lunch and dinner',water:'Time to drink',train:'Your session is due',rehab:'The cooldown',sleep:'In bed on time',day:'Weigh-in and streak'};
const WAVE='<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M8.500 5.800v12.400l10-6.200z" fill="currentColor"/></svg>';
/* one row per kind: tap it to hear it, tap the name on the right to give it another sound */
function nudgeSheet(){
  const C=HS.chimes,N=HS.notify,open=U.sh&&U.sh.type==='nudge'?U.sh.open:null,one=C.ORDER.filter(k=>C.CATS.every(c=>N.packOf(c.id)===k))[0]||'';
  U.sh={type:'nudge',open:open};
  const row=c=>{const p=N.packOf(c.id),on=open===c.id;return `<div class="nk${on?' on':''}" data-key="${c.id}">
      <button class="nk-p" data-a="nsPlay:${c.id}" aria-label="Hear the ${esc(c.name)} sound"><i class="k-${c.id}"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="${KIC[c.id]}"/></svg></i><span><b>${esc(c.name)}</b><small>${esc(SAMPLE[c.id])}</small></span><u>${WAVE}</u></button>
      <button class="nk-c" data-a="nsKind:${c.id}" aria-expanded="${on}">${esc(C.PACKS[p].name)}</button></div>${on?`<div class="nk-o" role="radiogroup" aria-label="Sound for ${esc(c.name)}">${C.ORDER.map(k=>`<button role="radio" aria-checked="${k===p}" data-a="nsPick:${k}">${esc(C.PACKS[k].name)}</button>`).join('')}</div>`:''}`};
  U.openSheet('Nudge sounds',`<div class="ns2"><div class="nk-all" role="group" aria-label="One set for everything">${C.ORDER.map(k=>`<button data-a="nsAll:${k}" aria-pressed="${k===one}">${esc(C.PACKS[k].name)}</button>`).join('')}</div>${kinds().map(row).join('')}</div>`,'<button class="btn ghost" data-a="close">Done</button>');
}
const moved=()=>{E.save();if(HS.notify&&HS.notify.available()&&E.S().remind.on)HS.notify.channels(true).then(()=>HS.notify.schedule())};   /* the reminders move to the new sound's channels */
A.nudgeSound=function(){F.play('nav');U.sh={type:'nudge',open:null};nudgeSheet()};
A.nsPlay=function(c,el){HS.chimes.play(HS.notify.packOf(c),c);const u=el&&el.querySelector('u');if(u)U.play(u,[{transform:'none'},{transform:'scale(1.35)'},{transform:'none'}],420)};
A.nsKind=function(c){U.sh.open=U.sh.open===c?null:c;F.play('tick',100);U.keepScroll(nudgeSheet)};
A.nsPick=function(k){const c=U.sh.open;if(!c)return;E.S().nudge[c]=k;moved();U.keepScroll(nudgeSheet);HS.chimes.play(k,c)};
A.nsAll=function(k){HS.chimes.CATS.forEach(c=>{E.S().nudge[c.id]=k});E.cfg().nudgeSound=k==='own'?'system':k;moved();U.keepScroll(nudgeSheet);HS.chimes.play(k,U.sh.open||'meal')};
})();
