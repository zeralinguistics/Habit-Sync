/* widget-art.js: draws the home-screen widgets on a canvas. The Android app turns these pictures into widget images, so they use the same
   fonts and the same mark as the app (brand.js). Three sizes: streak (2x2), week (4x1) and today (4x2).
   The look is dark glass: the 3D hooded hunter on a plate that glows in the colour of the day's mood (engine-mood.js), one number, one state,
   and rings instead of bars. The streak widget is a ring of six segments, one for each pillar of the day (it lights at three, four or five);
   the week is seven small rings; Today has the three gauges (kcal, protein, water) as concentric rings. Each widget is a loop of FRAMES
   pictures (phase t from 0 to 1) that the phone flips through with a short cross-fade: the figure breathes, sways and blinks, a light sweeps
   across the glass, small things drift around it. Every motion is periodic in t, so the loop has no seam.
   Sizes are in dp; the canvas is scaled by dpr. */
(function(){
'use strict';
const HS=window.HS=window.HS||{};
const A=HS.widgetArt={};
const TAU=Math.PI*2,clamp=(x,a,b)=>Math.max(a,Math.min(b,x));
A.FRAMES=8;
const F_NUM='"Rajdhani","Exo 2",system-ui,sans-serif',F_LAB='"Exo 2","Rajdhani",system-ui,sans-serif';
const M=m=>HS.brand.MOODS[m]||HS.brand.MOODS.calm;

/* the words under the number: the mood in two or three words */
const WORD={hungry:'FEED ME',lift:'LIFT TIME',thirsty:'SIP TIME',risk:'SAVE IT',cold:'WAKE UP',sleep:'ASLEEP'};
A.PAL=WORD;
const GAUGE=[{c:'#ffb23d',c2:'#ff7a1a'},{c:'#ff6f91',c2:'#d41f6a'},{c:'#5ee0ff',c2:'#2a9cf0'}];   /* kcal, protein, water */
const OVER={c:'#ff8a8a',c2:'#d41f4a'};

function rr(c,x,y,w,h,r){c.beginPath();c.moveTo(x+r,y);c.arcTo(x+w,y,x+w,y+h,r);c.arcTo(x+w,y+h,x,y+h,r);c.arcTo(x,y+h,x,y,r);c.arcTo(x,y,x+w,y,r);c.closePath()}
function text(c,s,x,y,size,color,o){
  o=o||{};
  c.save();c.font=(o.weight||700)+' '+size+'px '+(o.font||F_NUM);c.textAlign=o.align||'left';c.textBaseline='alphabetic';
  if('letterSpacing' in c)c.letterSpacing=(o.ls||0)+'px';
  if(o.shadow){c.shadowColor=o.shadow;c.shadowBlur=o.sb||6;c.shadowOffsetY=o.sy||2}
  c.fillStyle=color;c.fillText(s,x,y);c.restore();
}
function width(c,s,size,o){o=o||{};c.save();c.font=(o.weight||700)+' '+size+'px '+(o.font||F_NUM);if('letterSpacing' in c)c.letterSpacing=(o.ls||0)+'px';const w=c.measureText(s).width;c.restore();return w}
function ellipsize(c,s,size,o,maxW){let t=s;if(width(c,t,size,o)>maxW){while(t.length>1&&width(c,t+'…',size,o)>maxW)t=t.slice(0,-1);t=t.trim()+'…'}return t}
const fmt=n=>Math.round(n).toLocaleString('en-US');
const pc=(a,b)=>b>0?clamp(a/b,0,1):0;

/* a glowing ring: a dim track, the filled part in a gradient with a soft glow, a bright edge and a bead at the end */
function ring(c,cx,cy,r,lw,f,col,o){
  o=o||{};c.save();c.lineCap='round';c.lineWidth=lw;
  c.strokeStyle='rgba(255,255,255,'+(o.track==null?.075:o.track)+')';c.beginPath();c.arc(cx,cy,r,0,TAU);c.stroke();
  if(f>0){
    const a0=-Math.PI/2,a1=a0+TAU*clamp(f,.004,1),g=c.createLinearGradient(cx-r,cy-r,cx+r,cy+r);g.addColorStop(0,col.c2);g.addColorStop(1,col.c);
    if(o.glow!==false){c.shadowColor=col.c;c.shadowBlur=lw*(o.glowK||1.1)}
    c.strokeStyle=g;c.beginPath();c.arc(cx,cy,r,a0,a1);c.stroke();c.shadowBlur=0;
    if(lw>=5){c.strokeStyle='rgba(255,255,255,.34)';c.lineWidth=lw*.2;c.beginPath();c.arc(cx,cy,r-lw*.22,a0+.05,Math.max(a0+.06,a1-.05));c.stroke();
      c.fillStyle='rgba(255,255,255,.9)';c.beginPath();c.arc(cx+Math.cos(a1)*r,cy+Math.sin(a1)*r,lw*.14,0,TAU);c.fill()}
  }
  c.restore();
}
/* the six pillars of the day as six segments around the figure */
function pillars(c,cx,cy,r,lw,met,mood,t){
  const m=M(mood),seg=TAU/6,gap=.17,col={c:m.c,c2:m.c2};
  for(let i=0;i<6;i++){
    const a0=-Math.PI/2+i*seg+gap/2,a1=a0+seg-gap,on=i<met;
    c.save();c.lineCap='round';c.lineWidth=lw;c.strokeStyle='rgba(255,255,255,.075)';c.beginPath();c.arc(cx,cy,r,a0,a1);c.stroke();
    if(on){
      const g=c.createLinearGradient(cx-r,cy-r,cx+r,cy+r);g.addColorStop(0,col.c2);g.addColorStop(1,col.c);
      c.shadowColor=m.c;c.shadowBlur=lw*1.2;c.strokeStyle=g;c.beginPath();c.arc(cx,cy,r,a0,a1);c.stroke();c.shadowBlur=0;
      c.strokeStyle='rgba(255,255,255,.32)';c.lineWidth=lw*.2;c.beginPath();c.arc(cx,cy,r-lw*.2,a0+.04,a1-.04);c.stroke();
    }
    c.restore();
  }
  /* the newest lit segment breathes */
  if(met>0&&met<=6){const i=met-1,a0=-Math.PI/2+i*seg+gap/2,a1=a0+seg-gap;c.save();c.globalAlpha=.25+.25*(.5+.5*Math.sin(t*TAU));c.lineCap='round';c.lineWidth=lw*1.7;c.strokeStyle=m.c;c.shadowColor=m.c;c.shadowBlur=lw*1.6;c.beginPath();c.arc(cx,cy,r,a0,a1);c.stroke();c.restore()}
}

/* the native +250 ml button sits on the Today picture: its size and margins in dp. The picture keeps that corner clear and draws nothing
   under it, so the button can never cover a number or the next move. The Android layout uses the same figures. */
const BTN={w:76,h:24,mr:10,mb:8};
const btnSlot=(w,h)=>({x:w-BTN.mr-BTN.w,y:h-BTN.mb-BTN.h,w:BTN.w,h:BTN.h});
/* only for the preview in the widget picker: the button is a real Android view on the home screen */
function drawBtn(c,w,h){
  const b=btnSlot(w,h);c.save();rr(c,b.x,b.y,b.w,b.h,b.h/2);c.fillStyle='rgba(94,200,255,.2)';c.fill();c.lineWidth=1;c.strokeStyle='#5ec8ff';c.stroke();
  text(c,'+250 ml',b.x+b.w/2,b.y+b.h/2+4,11,'#9fe0ff',{weight:700,align:'center',font:F_NUM,ls:.3});c.restore();
}

/* the word under the number: how many pillars are missing, or the mood */
function statusWord(d,mood){
  if(d.blank)return'OPEN APP';
  if(mood==='lit')return d.met>=6?'PERFECT DAY':'DAY LIT';
  if(mood==='calm')return Math.max(1,(d.goal||3)-(d.met||0))+' TO LIGHT';
  return WORD[mood]||'';
}

/* ---------------- the three widgets ---------------- */
function draw(kind,w,h,dpr,d,mood,t){
  const B=HS.brand;mood=B.MOODS[mood]?mood:(B.MOODS[d.mood]?d.mood:'calm');t=t||0;
  const cv=document.createElement('canvas');cv.width=Math.round(w*dpr);cv.height=Math.round(h*dpr);
  const c=cv.getContext('2d');c.scale(dpr,dpr);
  const n=d.streak|0,m=M(mood),rad=kind==='week'?Math.min(26,h*.32):28;
  if(kind==='streak'){
    B.plate(c,0,0,w,h,rad,mood,{t:t,focus:{x:w*.5,y:h*.4,r:w*.75}});
    c.save();rr(c,0,0,w,h,rad);c.clip();streak(c,w,h,d,n,mood,m,t);c.restore();
  }else if(kind==='week'){
    B.plate(c,0,0,w,h,rad,mood,{t:t,focus:{x:h*.58,y:h*.5,r:h*.95}});
    c.save();rr(c,0,0,w,h,rad);c.clip();week(c,w,h,d,n,mood,m,t);c.restore();
  }else{
    B.plate(c,0,0,w,h,rad,mood,{t:t,focus:{x:w*.2,y:h*.45,r:h*.9}});
    c.save();rr(c,0,0,w,h,rad);c.clip();today(c,w,h,d,n,mood,m,t);c.restore();
  }
  return cv;
}
function streak(c,w,h,d,n,mood,m,t){
  const cx=w/2,cy=h*.40,R=h*.34,lw=Math.max(5.5,h*.05);
  pillars(c,cx,cy,R,lw,d.blank?0:clamp(d.met|0,0,6),mood,t);
  HS.brand.draw(c,cx,cy+h*.025,h*.29,mood,{t:t,glow:false,bits:!d.blank});
  const s=String(n),nsz=h*.2*(s.length>=3?.84:1),lsz=Math.max(8.5,h*.054),wsz=Math.max(10,h*.066);
  const word=statusWord(d,mood);
  text(c,s,cx-h*.035,h*.915,nsz,'#fff',{weight:700,align:'right',font:F_NUM,shadow:'rgba(0,0,0,.5)',sb:5,sy:1});
  text(c,'DAY STREAK',cx,h*.825,lsz,'rgba(214,224,255,.66)',{weight:600,font:F_LAB,ls:Math.max(.6,h*.006)});
  text(c,ellipsize(c,word,wsz,{font:F_NUM,ls:h*.006},w-cx-8),cx,h*.915,wsz,m.c,{weight:700,font:F_NUM,ls:h*.006});
}
function week(c,w,h,d,n,mood,m,t){
  const mh=h*.82;
  HS.brand.draw(c,h*.62,h*.5,h*.405,mood,{t:t,glow:false,bits:!d.blank});
  const s=String(n),nsz=h*.5*(s.length>=3?.84:1),nx=h*1.2,lsz=Math.max(8.5,h*.11),pad=Math.max(10,h*.16);
  const nw=width(c,s,nsz,{font:F_NUM});
  text(c,s,nx,h*.6,nsz,'#fff',{weight:700,font:F_NUM,shadow:'rgba(0,0,0,.5)',sb:5,sy:1});
  const lab=['DAY STREAK','DAYS'],lo={weight:600,font:F_LAB,ls:Math.max(.6,h*.012)};
  const room=lb=>nx+Math.max(nw,width(c,lb,lsz,lo))+Math.max(10,h*.2);
  let L=lab[0],x0=room(L);if((w-x0-pad)/7<Math.min(h*.26,19)){L=lab[1];x0=room(L)}
  text(c,L,nx,h*.86,lsz,'rgba(214,224,255,.66)',lo);
  const step=(w-x0-pad)/7,r=Math.min(h*.115,step*.36),lw=Math.max(3,r*.44),cy=h*.42,wk=d.week||[];
  for(let i=0;i<7;i++){
    const q=wk[i]||{st:'future',d:''},st=q.st==='before'?'future':q.st,cx=x0+step*(i+.5),today=!!q.today;
    const prot=st==='safe'||st==='free'||st==='shield';
    if(st==='lit')ring(c,cx,cy,r,lw,1,{c:m.c,c2:m.c2},{glowK:.9});
    else if(prot){c.save();c.lineWidth=lw*.6;c.lineCap='round';c.setLineDash([r*.5,r*.42]);c.strokeStyle='rgba(120,220,255,.65)';c.beginPath();c.arc(cx,cy,r,0,TAU);c.stroke();c.restore()}
    else if(st==='open')ring(c,cx,cy,r,lw,pc(d.met||0,6),{c:m.c,c2:m.c2},{glowK:.7});
    else ring(c,cx,cy,r,lw,0,m,{track:st==='future'?.05:.1});
    if(today){c.save();c.globalAlpha=.45+.45*(.5+.5*Math.sin(t*TAU));c.lineWidth=1.3;c.strokeStyle=m.c;c.beginPath();c.arc(cx,cy,r+lw*.95,0,TAU);c.stroke();c.restore()}
    text(c,q.d||'',cx,h*.84,Math.max(8.5,h*.115),today?m.c:'rgba(214,224,255,.55)',{weight:700,font:F_NUM,align:'center'});
  }
  void mh;
}
function today(c,w,h,d,n,mood,m,t){
  const pad=Math.max(10,Math.min(14,h*.09)),cx=w*.14;
  HS.brand.draw(c,cx,h*.4,h*.285,mood,{t:t,glow:false,bits:!d.blank});
  const s=String(n),nsz=h*.17*(s.length>=3?.84:1);
  text(c,s,cx,h*.865,nsz,'#fff',{weight:700,align:'center',font:F_NUM,shadow:'rgba(0,0,0,.5)',sb:5,sy:1});
  text(c,'DAY STREAK',cx,h*.955,Math.max(8,h*.05),'rgba(214,224,255,.6)',{weight:600,font:F_LAB,align:'center',ls:.7});
  /* the three gauges, outermost first: kcal, protein, water */
  const rcx=w*.42,rcy=h*.5,lw=Math.max(6.5,h*.052),vals=[pc(d.kcal,d.kcalT),pc(d.protein,d.proteinT),pc(d.water,d.waterT)],over=d.kcalT>0&&d.kcal>d.kcalT*1.05;
  vals.forEach((f,i)=>ring(c,rcx,rcy,h*.255-i*h*.066,lw,f,i===0&&over?OVER:GAUGE[i],{glowK:1}));
  const x=w*.6,bw=w-x-pad;
  const nl=Math.max(8.5,h*.056);
  text(c,'NEXT',x,h*.2,nl,m.c,{weight:700,font:F_NUM,ls:1.4});
  const nsz2=Math.max(13,h*.095),no={weight:600,font:F_LAB};
  text(c,ellipsize(c,d.blank?'Open the app once':(d.next||'Open Habit Sync'),nsz2,no,bw),x,h*.2+nsz2*1.2,nsz2,'#eef2ff',no);
  const rows=[{v:fmt(d.kcal),o:'/ '+fmt(d.kcalT)+' kcal',bad:over},{v:fmt(d.protein),o:'/ '+fmt(d.proteinT)+' g'},{v:((d.water||0)/1000).toFixed(1),o:'/ '+((d.waterT||0)/1000).toFixed(1)+' L'}];
  const vsz=Math.max(11,h*.07),osz=Math.max(9.5,h*.056),y0=h*.5,pitch=Math.max(16,h*.105);
  rows.forEach((r,i)=>{
    const y=y0+i*pitch,col=i===0&&over?OVER:GAUGE[i];
    c.save();c.fillStyle=col.c;c.shadowColor=col.c;c.shadowBlur=4;c.beginPath();c.arc(x+3.5,y-vsz*.34,3,0,TAU);c.fill();c.restore();
    const vw=width(c,r.v,vsz,{font:F_NUM,ls:.2});
    text(c,r.v,x+11,y,vsz,r.bad?OVER.c:'#fff',{weight:700,font:F_NUM,ls:.2});
    text(c,r.o,x+11+vw+4,y,osz,'rgba(214,224,255,.58)',{weight:600,font:F_LAB});
  });
  if(d.preview)drawBtn(c,w,h);
}
A.draw=draw;
A.sample=function(mood){const lit=(mood||'lit')==='lit';return{mood:mood||'lit',streak:60,lit:lit,met:lit?5:2,goal:3,shields:2,hour:13,kcal:1480,kcalT:2050,protein:104,proteinT:140,water:2300,waterT:3000,steps:5400,next:lit?'Chest is ready':'Push session',
  week:[{st:'lit',d:'T'},{st:'lit',d:'F'},{st:'lit',d:'S'},{st:'free',d:'S'},{st:'lit',d:'M'},{st:'lit',d:'T'},{st:lit?'lit':'open',d:'W',today:true}]}};
/* what a widget shows before the app has drawn it: an empty, friendly picture that asks for the first open */
A.blank=function(){return{blank:true,mood:'calm',streak:0,lit:false,met:0,goal:3,shields:null,hour:12,kcal:0,kcalT:2000,protein:0,proteinT:120,water:0,waterT:3000,steps:0,next:'Open the app once',
  week:['M','T','W','T','F','S','S'].map(x=>({st:'future',d:x}))}};
})();
