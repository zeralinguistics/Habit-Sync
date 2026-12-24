/* ui-loop.js: the screens of engine-loop.js (version 0.18). Loads after ui-foodlink.js.
   - Last night, guessed from the phone: one tap on Today's line logs it, the undo bar's "Change" takes it back and opens the sleep sheet.
   - The Sleep page: fourteen nights as bars, the week's average, debt and how steady the hours are, tonight's bedtime and the energy curve of the day.
   - The wind-down: the evening's bedtime line opens a breathing circle (four in, six out) and tomorrow's prophecy.
   - The reveal: the morning after, what the prophecy said beside what the scale said.
   - The chest's story page: the sentence on Today offers it once the chest is open, and the chest opens it again later that day.
   Nothing here moves by itself at rest except the breathing circle while its sheet is open (transform only, paused under holdstill like the rest). */
(function(){
'use strict';
const HS=window.HS=window.HS||{};
const E=HS.E,F=HS.fx,U=HS.ui,A=U.act;
const esc=U.esc,$=U.$;
const fmtH=h=>U.fmtH?U.fmtH(h):h+' h';

/* ---------------- the phone noticed a night ---------------- */
const back=()=>{try{E.prophesy();const g=E.noteReturn(E.S().seen,Date.now());if(g&&U.tab==='home'&&!U.sh&&!U.scene)U.render()}catch(e){}};
back();
document.addEventListener('visibilitychange',()=>{if(!document.hidden)back();else try{E.prophesy()}catch(e){}});
/* up early between 3 and 5 am: once the new day has begun, last night can be guessed */
const startBase=A.startDay;A.startDay=function(){const r=startBase.apply(this,arguments);back();return r};

/* Clean-up (Noor): one tap. The line on Today is the question and the tap on it is the yes: the night is logged at once, and the undo bar offers
   "Change", which takes the log back and opens the sleep sheet on the guessed hours. Nothing is written without that tap. */
A.sleepGuess=function(){
  const u=E.takeGuess();if(!u)return U.render();
  F.play('quest');F.vib([10,20]);U.render();
  U.undoToast('Sleep saved: '+fmtH(u.g.h)+', '+E.clock(u.g.bed)+' to '+E.clock(u.g.wake),()=>A.guessChange(u),'Change');
};
A.guessChange=function(u){
  if(!E.giveBackGuess(u))return;
  U.render();A.sleepSheet();if(U.sh)U.sh.h=Math.round(u.g.h*2)/2;
  const e=$('#slpH');if(e)e.textContent=fmtH(U.sh.h);document.querySelectorAll('.slp-q button').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.a==='slpSet:'+U.sh.h)));
};

/* ---------------- the Sleep page ---------------- */
const SL='#b48cff';
function bars(nights,need){
  const W=280,H=64,bw=W/nights.length,top=10;
  const y=h=>H-Math.min(1,h/10)*(H-top);
  return `<svg class="lp-bars" viewBox="0 0 ${W} ${H+14}" aria-hidden="true"><line x1="0" x2="${W}" y1="${y(need).toFixed(1)}" y2="${y(need).toFixed(1)}" class="nd"/>${nights.map((n,i)=>{
    const x=i*bw+bw*.18,w=bw*.64;if(n.h==null)return `<rect x="${x.toFixed(1)}" y="${H-3}" width="${w.toFixed(1)}" height="3" rx="1.5" class="no"/>`;
    const t=y(n.h);return `<rect x="${x.toFixed(1)}" y="${t.toFixed(1)}" width="${w.toFixed(1)}" height="${(H-t).toFixed(1)}" rx="3" class="${n.h>=need-.25?'ok':n.h>=6?'mid':'lo'}"/>`}).join('')}
    <text x="0" y="${H+12}">2 weeks ago</text><text x="${W}" y="${H+12}" text-anchor="end">last night</text></svg>`;
}
function curve(c){
  const W=280,H=58,p=c.pts;if(p.length<2)return'';
  const x=i=>i/(p.length-1)*W,y=v=>H-v/100*(H-6),d=p.map((q,i)=>(i?'L':'M')+x(i).toFixed(1)+' '+y(q.v).toFixed(1)).join(' ');
  const pi=p.indexOf(c.peak),di=p.indexOf(c.dip);
  return `<svg class="lp-curve" viewBox="0 0 ${W} ${H+14}" aria-hidden="true"><path d="${d} L${W} ${H} L0 ${H}Z" class="fill"/><path d="${d}" class="ln"/>
    ${c.dip?`<circle cx="${x(di).toFixed(1)}" cy="${y(c.dip.v).toFixed(1)}" r="3" class="dip"/>`:''}<circle cx="${x(pi).toFixed(1)}" cy="${y(c.peak.v).toFixed(1)}" r="3.5" class="pk"/>
    <text x="0" y="${H+12}">${esc(E.clock(p[0].m))}</text><text x="${W}" y="${H+12}" text-anchor="end">${esc(E.clock(p[p.length-1].m))}</text></svg>`;
}
A.sleepPage=function(){
  const P=E.sleepPage();F.play('nav');U.sh={type:'sleeppage'};
  const sl=E.sleepOf(E.dkey()),c=P.curve;
  U.openSheet('Your nights',`<div class="lp">
    <div class="lp-top"><div><small>WEEK</small><b>${P.avg==null?'–':fmtH(P.avg)}</b></div><div><small>BEHIND</small><b>${P.debt>0?fmtH(P.debt):'0'}</b></div><div><small>STEADY</small><b>${P.steady||'–'}</b></div></div>
    ${bars(P.nights,P.need)}
    <p class="lp-line">${esc(P.line)}</p>
    <div class="lp-c"><div class="lp-ch"><small>TODAY'S ENERGY</small><span>Best at ${esc(E.clock(c.peak.m))}${c.dip?', a dip at '+esc(E.clock(c.dip.m)):''}</span></div>${curve(c)}</div>
    <button class="dl-lk" data-a="ahead">Tonight<em>In bed by ${esc(E.clock(P.tonight.bed))}</em>${U.IC.chev}</button>
  </div>`,'<button class="btn" data-a="sleepSheet">'+(sl.h==null?'Add last night’s sleep':'Change last night’s sleep')+'</button>');
};

/* ---------------- the wind-down ---------------- */
A.windDown=function(){
  /* nothing to read but the bedtime: a number before sleep invites turning it over in bed (Luna, Ida, Adeyemi); the prophecy is still written, quietly */
  const t=E.tonight();E.prophesy();F.play('nav');U.sh={type:'wind'};
  U.openSheet('Wind down',`<div class="lp-w"><div class="lp-b" aria-hidden="true"><i></i><span>Breathe in</span></div>
    <p>Four in, six out.</p>
    <div class="lp-wr one"><div><small>IN BED BY</small><b>${esc(E.clock(t.bed))}</b></div></div></div>`,
    '<button class="btn" data-a="windClose">Good night</button>',{col:true});
  /* the words follow the circle: four seconds in, six out, ten breaths (the circle's animation runs ten times) */
  let n=0;const sp=document.querySelector('.lp-b span');clearTimeout(A.windT);
  const step=()=>{if(!U.sh||U.sh.type!=='wind'||!sp||!sp.isConnected)return;n++;if(n>=20){sp.textContent='Sleep well';return}sp.textContent=n%2?'Breathe out':'Breathe in';A.windT=setTimeout(step,n%2?6000:4000)};
  A.windT=setTimeout(step,4000);
};
A.windClose=function(){clearTimeout(A.windT);F.play('pick');U.closeSheet()};

/* ---------------- the reveal ---------------- */
A.reveal=function(){
  const r=E.reveal();if(!r)return U.render();
  F.play(r.hit?'quest':'nav');U.sh={type:'reveal'};E.revealSeen();
  U.openSheet('The prophecy',`<div class="lp-r"><div><small>FORETOLD</small><b>${r.w.toFixed(1)}</b></div><div><small>THE SCALE</small><b class="${r.hit?'hit':''}">${r.real.toFixed(1)}</b></div></div>
    <p class="lp-line">${r.hit?'':'Off by '+Math.abs(r.off).toFixed(1)+'. The week\u2019s average decides. '}${r.right} of ${r.n} prophecies right so far.</p>`,'<button class="btn" data-a="close">Got it</button>',{col:true});
};

/* ---------------- the chest's story ---------------- */
/* daily loop: the header is the chapter, the first page of a chapter says so, and once read one line tells of the next page */
A.story=function(){
  const pg=E.storyToday();if(!pg)return U.render();
  F.play('nav');U.sh={type:'story'};E.storyRead();
  const tease=E.storyTease();
  U.openSheet(pg.chapter.title,`<div class="lp-s"><small>${pg.first?'CHAPTER '+pg.chapter.n+' BEGINS \u00B7 ':'CHAPTER '+pg.chapter.n+' \u00B7 '}PAGE ${pg.i+1}</small><p>${esc(pg.text)}</p>${tease?`<em>${esc(tease)}</em>`:''}</div>`,'<button class="btn" data-a="close">Close</button>',{col:true});
};
const chestBase=A.chest;
A.chest=function(){if(E.chestTopUp())return A.chestUp();if(E.day().chest&&E.storyToday())return A.story();return chestBase.apply(this,arguments)};

/* ---------------- the chest grows to epic (daily loop) ---------------- */
/* offered through Today's sentence (and the chest itself) once a rare chest's day reaches five pillars; paid once */
A.chestUp=function(){
  const r=E.claimTopUp();if(!r)return U.render();
  F.play('chest');F.vib([30,30,60]);F.confetti&&F.confetti(120);
  if(U.tab==='home'&&!U.sh)U.render();
  U.cele({kind:'chest tier-epic',ms:3200,html:'<div class="rays" aria-hidden="true"></div><div class="kicker">EPIC CHEST</div><div class="big">+'+r.pay+'</div><p>XP. Five pillars turned it epic.</p>'});
};

/* ---------------- long-streak titles (daily loop) ---------------- */
/* earned once, shown once; the streak sheet lists them afterwards */
function tellTitle(){
  const t=E.titleNew();if(!t)return;E.titleTold();
  const more=t.all.length-1;
  U.cele({kind:'item',ms:4200,fx:()=>{try{F.confetti(90)}catch(e){}},html:'<div class="rays" aria-hidden="true"></div><div class="kicker">'+t.n+'-DAY STREAK TITLE</div><div class="ttl">\u00AB '+esc(t.t)+' \u00BB</div><p>Yours for good.'+(more>0?' '+more+' more title'+(more===1?'':'s')+' with it.':'')+'</p>'});
}
E.on('stitle',()=>setTimeout(tellTitle,400));
/* titles a streak already held when the app opens are given quietly (they show in the streak sheet): no card or line covers the screen on opening */
try{E.checkTitles();E.titleTold()}catch(e){}
U.titlesHtml=function(n){
  const a=E.titles(),nx=E.STREAK_TITLES.find(x=>x[0]>(n||0)&&!a.some(y=>y.n===x[0]));
  if(!a.length&&!nx)return'';
  return '<div class="sec">Titles</div><div class="hint">'+(a.length?esc(a.map(x=>x.t).join(', '))+'. ':'')+(nx?'Next: '+esc(nx[1])+' at '+nx[0]+' days.':'Every title is yours.')+'</div>';
};
})();
