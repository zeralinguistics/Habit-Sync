/* widget-art.js: draws the home-screen widgets on a canvas. The Android app turns these pictures into widget images, so they use the same
   fonts and the same mark as the app (brand.js). Four sizes: streak (2x2), week (4x1), today (4x2) and look ahead (4x2).
   The look is dark glass: the 3D hooded hunter on a plate that glows in the colour of the day's mood (engine-mood.js), one number, one state,
   and rings instead of bars.
   A widget is a SCENE (A.scene): one sharp still picture (the plate, the rings, the words) and a few small pictures laid over it, each with its own
   motion from A.MOTION: the figure breathes and sways, its eyes look around and blink, the light behind it swells, sparks (or drops, steam, snow)
   drift, a light runs along the rings, a gleam crosses the glass. The phone moves these layers itself at the full speed of its screen, so
   nothing flips from picture to picture. tools/widgets/build-motion.js writes the Android animations from A.MOTION (never edit those XML files);
   A.still(scene, ms) draws the same scene at one moment, for the previews and the checks. Sizes are in dp; canvases are scaled by dpr. */
(function(){
'use strict';
const HS=window.HS=window.HS||{};
const A=HS.widgetArt={};
const TAU=Math.PI*2,clamp=(x,a,b)=>Math.max(a,Math.min(b,x));
/* ---------- the motions ----------
   One entry is one Android animation set: ms is the length of its loop, parts run together. A part is move (dx, dy: % of the layer itself), scale (dx, dy: change in size around px, py %), turn (deg around px, py %) or fade (from, to).
   w is how a part travels through one loop: 'wave' (a full sine: there, back past the middle, and home), 'wave2' (twice), 'hump' (out and home once),
   'line' (steady) or 'ease'. Every part begins and ends a loop at the same place (or invisible), so a loop has no seam, and a phone that
   refuses to animate simply shows the still picture. at/len: a part that waits, then runs (the blink). */
A.MOTION={
  body:{ms:5200,parts:[{k:'scale',dx:-.008,dy:.02,px:50,py:88,w:'wave2'},{k:'turn',deg:1.3,px:50,py:88,w:'wave'},{k:'move',dx:.9,dy:0,w:'wave'}]},
  eyes:{ms:5200,parts:[{k:'move',dx:2.2,dy:.35,w:'wave'},{k:'scale',dx:0,dy:-.92,px:50,py:34,w:'hump',at:3300,len:190}]},
  glow:{ms:4200,parts:[{k:'fade',from:.72,to:1,w:'wave'},{k:'scale',dx:.05,dy:.05,px:50,py:50,w:'wave'}]},
  rise1:{ms:4300,parts:[{k:'move',dx:3,dy:-46,w:'line'},{k:'fade',from:0,to:1,w:'hump'}]},
  rise2:{ms:5900,parts:[{k:'move',dx:-4,dy:-58,w:'line'},{k:'fade',from:0,to:1,w:'hump'}]},
  fall1:{ms:4700,parts:[{k:'move',dx:-3,dy:46,w:'line'},{k:'fade',from:0,to:1,w:'hump'}]},
  fall2:{ms:6300,parts:[{k:'move',dx:4,dy:58,w:'line'},{k:'fade',from:0,to:1,w:'hump'}]},
  ping:{ms:2600,parts:[{k:'scale',dx:.42,dy:.42,px:50,py:50,w:'ease'},{k:'fade',from:0,to:1,w:'hump'}]},
  gleam:{ms:6400,parts:[{k:'move',dx:300,dy:0,w:'line'},{k:'fade',from:0,to:1,w:'hump'}]}
};
/* a light that runs along a ring as far as the ring is filled, in steps of a twelfth */
for(let i=1;i<=12;i++)A.MOTION['run'+i]={ms:2200+i*150,parts:[{k:'turn',deg:i*30,px:50,py:50,w:'ease'},{k:'fade',from:0,to:1,w:'hump'}]};
const WAVE={wave:x=>Math.sin(TAU*x),wave2:x=>Math.sin(2*TAU*x),hump:x=>Math.sin(Math.PI*x),line:x=>x,ease:x=>Math.cos((x+1)*Math.PI)/2+.5};
/* where a motion stands ms milliseconds after it began: how opaque (a) and how far each part has travelled (t) */
A.pose=function(name,ms){
  const mo=A.MOTION[name],o=[];let a=1;
  (mo?mo.parts:[]).forEach(p=>{
    const len=p.len||mo.ms,cyc=(p.at||0)+len,u=clamp(((ms%cyc)-(p.at||0))/len,0,1),v=WAVE[p.w](u);
    if(p.k==='fade')a*=p.from+(p.to-p.from)*v;else o.push({k:p.k,v:v,p:p});
  });
  return{a:clamp(a,0,1),t:o};
};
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
function pillars(c,cx,cy,r,lw,met,mood){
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

/* ---------------- a widget as a scene ---------------- */
const canvas=(w,h,dpr)=>{const cv=document.createElement('canvas');cv.width=Math.max(1,Math.round(w*dpr));cv.height=Math.max(1,Math.round(h*dpr));const c=cv.getContext('2d');c.scale(cv.width/w,cv.height/h);return[cv,c]};
const KINDS={streak:streak,week:week,today:today,ahead:ahead};
A.KINDS=Object.keys(KINDS);
/* {w,h,base (a canvas), layers:[{m: motion, x,y,w,h: its box in dp, id: what it shows (same id = same picture), cv: canvas}]}.
   sprite(id, draw) lets the caller keep pictures it already has: a layer's picture depends only on the mood and its size, never on the day's numbers. */
A.scene=function(kind,w,h,dpr,d,mood,o){
  o=o||{};const B=HS.brand;mood=B.MOODS[mood]?mood:(B.MOODS[d.mood]?d.mood:'calm');
  const [cv,c]=canvas(w,h,dpr),n=d.streak|0,m=M(mood),rad=kind==='week'?Math.min(26,h*.32):28,layers=[];
  /* a layer is cut to the widget's edges, so the phone can place it from the top left corner. soft: a blurry picture needs few pixels */
  const add=(m_,id,x,y,bw,bh,fn,soft)=>{
    const x0=Math.max(0,x),y0=Math.max(0,y),w1=Math.min(w,x+bw)-x0,h1=Math.min(h,y+bh)-y0;if(w1<=1||h1<=1)return;
    const s=soft?Math.max(.75,dpr*.34):dpr,key=(id+'_'+Math.round(w1*10)+'x'+Math.round(h1*10)+'_'+Math.round(s*100)).toLowerCase();
    let pic=null;if(!o.has||!o.has(key)){const q=canvas(w1,h1,s);q[1].translate(x-x0,y-y0);fn(q[1],bw,bh);pic=q[0]}
    layers.push({m:m_,id:key,x:x0,y:y0,w:w1,h:h1,s:s,cv:pic});
  };
  add.w=w;add.h=h;
  const focus=kind==='streak'?{x:w*.5,y:h*.4,r:w*.75}:kind==='week'?{x:h*.58,y:h*.5,r:h*.95}:kind==='ahead'?{x:w*.5,y:h*.42,r:h}:{x:w*.2,y:h*.45,r:h*.9};
  B.plate(c,0,0,w,h,rad,mood,{t:0,focus:focus,sweep:false,glowK:.7});
  c.save();rr(c,0,0,w,h,rad);c.clip();KINDS[kind](c,w,h,d,n,mood,m,add);c.restore();
  if(!d.blank){
    /* a gleam crosses the middle of the glass: it stays clear of the rounded corners */
    const gw=w*.2,gh=h*.8;
    add('gleam','gleam',w*.12,h*.1,gw,gh,(k,a,b)=>{k.translate(a/2,b/2);k.transform(1,0,-.35,1,0,0);k.scale(1,b/a);const g=k.createRadialGradient(0,0,0,0,0,a*.34);g.addColorStop(0,'rgba(255,255,255,.10)');g.addColorStop(1,'rgba(255,255,255,0)');k.fillStyle=g;k.fillRect(-a,-a,a*2,a*2)},true);
  }
  return{w:w,h:h,dpr:dpr,mood:mood,base:cv,layers:layers};
};
/* the figure of radius R at (cx,cy): the light behind it, the drifting things, then the body with the eyes on top */
function hunter(add,d,mood,m,cx,cy,R){
  const B=HS.brand,q=R*1.5,b=B.box(cx,cy,R),down=mood==='thirsty'||mood==='cold';
  add('glow','glow_'+mood,cx-q,cy-q*1.05,q*2,q*2,(k,a)=>{const g=k.createRadialGradient(a/2,a/2,0,a/2,a/2,a/2);g.addColorStop(0,'rgba('+m.glow+',.34)');g.addColorStop(.5,'rgba('+m.glow+',.11)');g.addColorStop(1,'rgba('+m.glow+',0)');k.fillStyle=g;k.fillRect(0,0,a,a)},true);
  if(!d.blank)[0,1].forEach(g=>add((down?'fall':'rise')+(g+1),'bits'+g+'_'+mood,cx-R*1.15,down?cy-R*1.25:cy-R*.7,R*2.3,R*1.9,(k,a,h2)=>B.bits(k,a/2,h2*.5,R*.8,mood,g?.13:.34,m.c,g)));
  add('body','body_'+mood,b.x,b.y,b.s,b.s,(k,a)=>B.figure(k,a/2,a*B.BASE_Y,R*1.62,mood,{t:0,part:'body'}));
  add('eyes','eyes_'+mood,b.x,b.y,b.s,b.s,(k,a)=>B.figure(k,a/2,a*B.BASE_Y,R*1.62,mood,{t:0,part:'eyes'}));
}
/* a light that runs along a ring as far as it is filled */
function runner(add,cx,cy,r,lw,f,col,id){
  const n=clamp(Math.floor(f*12+.02),0,12);if(n<1)return;
  const q=Math.min(r+lw*1.6,cx,cy,add.w-cx,add.h-cy);   /* never cut: it turns around its own middle */
  add('run'+n,'run_'+id,cx-q,cy-q,q*2,q*2,(k,a)=>{
    k.translate(a/2,a/2);k.lineCap='round';k.lineWidth=lw*.62;const L=Math.min(.62,TAU*n/12*.6);
    k.lineCap='butt';let st='rgba(255,255,255,.4)';
    if(k.createConicGradient){st=k.createConicGradient(-Math.PI/2-L,0,0);st.addColorStop(0,'rgba(255,255,255,0)');st.addColorStop(L/TAU,'rgba(255,255,255,.85)');st.addColorStop(Math.min(1,L/TAU+.001),'rgba(255,255,255,0)')}
    k.strokeStyle=st;k.beginPath();k.arc(0,0,r,-Math.PI/2-L,-Math.PI/2);k.stroke();
    k.shadowColor=col;k.shadowBlur=lw*1.2;k.fillStyle='#fff';k.beginPath();k.arc(0,-r,lw*.36,0,TAU);k.fill();
  });
}
/* the scene at one moment, as one picture (previews, checks). ms may be null: the resting picture */
A.still=function(sc,ms){
  const [cv,c]=canvas(sc.w,sc.h,sc.dpr);c.drawImage(sc.base,0,0,sc.w,sc.h);let body=null;
  const turn=(c,p,l)=>p.t.slice().reverse().forEach(q=>{   /* in an Android set the first part is the innermost */
    const px=l.w*(q.p.px||0)/100,py=l.h*(q.p.py||0)/100,v=q.v;
    if(q.k==='move')c.translate(l.w*q.p.dx/100*v,l.h*q.p.dy/100*v);
    else if(q.k==='turn'){c.translate(px,py);c.rotate(q.p.deg*v*Math.PI/180);c.translate(-px,-py)}
    else{c.translate(px,py);c.scale(1+q.p.dx*v,1+q.p.dy*v);c.translate(-px,-py)}
  });
  sc.layers.forEach(l=>{
    if(!l.cv)return;
    const p=ms==null?{a:/^(body|eyes|glow)$/.test(l.m)?1:0,t:[]}:A.pose(l.m,ms);
    if(l.m==='body')body={p:p,l:l};
    if(p.a<=0)return;
    c.save();c.globalAlpha=p.a;c.translate(l.x,l.y);
    if(l.m==='eyes'&&body)turn(c,body.p,body.l);   /* the eyes ride on the body */
    turn(c,p,l);c.drawImage(l.cv,0,0,l.w,l.h);c.restore();
  });
  return cv;
};
/* plays a scene on a canvas in the app, exactly as the home screen will; stops by itself when the canvas leaves the page */
A.play=function(el,sc){
  el.width=sc.base.width;el.height=sc.base.height;const c=el.getContext('2d');let t0=0;
  const step=t=>{if(!el.isConnected)return;t0=t0||t;c.clearRect(0,0,el.width,el.height);c.drawImage(A.still(sc,t-t0+2600),0,0);requestAnimationFrame(step)};
  c.drawImage(A.still(sc,2600),0,0);requestAnimationFrame(step);
};
/* one finished picture of a widget */
A.draw=function(kind,w,h,dpr,d,mood,ms){return A.still(A.scene(kind,w,h,dpr,d,mood),ms==null?null:ms)};

/* ---------------- the four widgets: what stands still, and where the layers go ---------------- */
function streak(c,w,h,d,n,mood,m,add){
  const cx=w/2,cy=h*.40,R=h*.34,lw=Math.max(5.5,h*.05);
  const met=d.blank?0:clamp(d.met|0,0,6);
  pillars(c,cx,cy,R,lw,met,mood);
  hunter(add,d,mood,m,cx,cy+h*.025,h*.29);
  runner(add,cx,cy,R,lw,met/6,m.c,'s'+met+'_'+mood);
  const s=String(n),nsz=h*.2*(s.length>=3?.84:1),lsz=Math.max(8.5,h*.054),wsz=Math.max(10,h*.066);
  const word=statusWord(d,mood);
  text(c,s,cx-h*.035,h*.915,nsz,'#fff',{weight:700,align:'right',font:F_NUM,shadow:'rgba(0,0,0,.5)',sb:5,sy:1});
  text(c,'DAY STREAK',cx,h*.825,lsz,'rgba(214,224,255,.66)',{weight:600,font:F_LAB,ls:Math.max(.6,h*.006)});
  text(c,ellipsize(c,word,wsz,{font:F_NUM,ls:h*.006},w-cx-8),cx,h*.915,wsz,m.c,{weight:700,font:F_NUM,ls:h*.006});
}
function week(c,w,h,d,n,mood,m,add){
  hunter(add,d,mood,m,h*.62,h*.5,h*.405);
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
    if(today){
      c.save();c.globalAlpha=.75;c.lineWidth=1.3;c.strokeStyle=m.c;c.beginPath();c.arc(cx,cy,r+lw*.95,0,TAU);c.stroke();c.restore();
      const q=r+lw*1.4;add('ping','ping_'+mood,cx-q,cy-q,q*2,q*2,(k,a)=>{k.lineWidth=1.6;k.strokeStyle=m.c;k.shadowColor=m.c;k.shadowBlur=3;k.beginPath();k.arc(a/2,a/2,r+lw*.95,0,TAU);k.stroke()});
    }
    text(c,q.d||'',cx,h*.84,Math.max(8.5,h*.115),today?m.c:'rgba(214,224,255,.55)',{weight:700,font:F_NUM,align:'center'});
  }
}
function today(c,w,h,d,n,mood,m,add){
  const pad=Math.max(10,Math.min(14,h*.09)),cx=w*.14;
  hunter(add,d,mood,m,cx,h*.4,h*.285);
  const s=String(n),nsz=h*.17*(s.length>=3?.84:1);
  text(c,s,cx,h*.865,nsz,'#fff',{weight:700,align:'center',font:F_NUM,shadow:'rgba(0,0,0,.5)',sb:5,sy:1});
  text(c,'DAY STREAK',cx,h*.955,Math.max(8,h*.05),'rgba(214,224,255,.6)',{weight:600,font:F_LAB,align:'center',ls:.7});
  /* the three gauges, outermost first: kcal, protein, water */
  const rcx=w*.42,rcy=h*.5,lw=Math.max(6.5,h*.052),vals=[pc(d.kcal,d.kcalT),pc(d.protein,d.proteinT),pc(d.water,d.waterT)],over=d.kcalT>0&&d.kcal>d.kcalT*1.05;
  vals.forEach((f,i)=>ring(c,rcx,rcy,h*.255-i*h*.066,lw,f,i===0&&over?OVER:GAUGE[i],{glowK:1}));
  if(!d.blank)vals.forEach((f,i)=>runner(add,rcx,rcy,h*.255-i*h*.066,lw,f,(i===0&&over?OVER:GAUGE[i]).c,'t'+i+(i===0&&over?'o':'')+'n'+Math.floor(f*12+.02)));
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
/* look ahead: recovery, strain and sleep as three rings, and what comes next: tomorrow, tonight, how the day will end */
const LT={g:{c:'#37e6a0',c2:'#12a86a'},y:{c:'#ffc43d',c2:'#f08a12'},r:{c:'#ff6b7a',c2:'#d41f4a'},n:{c:'#8fa0c8',c2:'#5a6f94'}},ST={c:'#5ec8ff',c2:'#2a7cf0'},SL={c:'#b48cff',c2:'#6a4be0'};
A.LT=LT;
function ahead(c,w,h,d,n,mood,m,add){
  const a=d.ahead||{},R=Math.min(h*.225,w*.115),lw=Math.max(6,h*.05),cy=h*.33,lab={weight:600,font:F_LAB,align:'center',ls:.7};
  const it=[
    {f:pc(a.rec,100),col:LT[a.light]||LT.n,v:a.rec==null?'–':String(a.rec),u:a.rec==null?'':'%',l:'RECOVERY'},
    {f:pc(a.strain,21),col:ST,v:a.strain==null?'–':(Math.round(a.strain*10)/10).toFixed(1),u:'',l:'STRAIN'},
    {f:pc(a.sleep,a.sleepT||7.5),col:SL,v:a.sleep==null?'–':(Math.round(a.sleep*10)/10).toFixed(1),u:a.sleep==null?'':'h',l:'SLEEP'}];
  it.forEach((q,i)=>{
    const cx=w*(.18+.32*i),vs=R*.86,us=R*.42;
    ring(c,cx,cy,R,lw,d.blank?0:q.f,q.col,{glowK:1});
    const vw=width(c,q.v,vs,{font:F_NUM}),uw=q.u?width(c,q.u,us,{font:F_NUM})+1.5:0,x0=cx-(vw+uw)/2;
    text(c,q.v,x0,cy+vs*.33,vs,'#fff',{weight:700,font:F_NUM});
    if(q.u)text(c,q.u,x0+vw+1.5,cy+vs*.33,us,'rgba(214,224,255,.7)',{weight:700,font:F_NUM});
    text(c,q.l,cx,cy+R+lw+Math.max(8.5,h*.055),Math.max(8.5,h*.053),'rgba(214,224,255,.66)',lab);
    if(!d.blank)runner(add,cx,cy,R,lw,q.f,q.col.c,'a'+i+(i?'':a.light||'n')+'n'+Math.floor(q.f*12+.02));
  });
  /* the line of what comes next: up to three facts, evenly spread */
  const rows=(a.next||[]).slice(0,3),ks=Math.max(8.5,h*.053),vs=Math.max(12.5,h*.088),step=(w-24)/Math.max(1,rows.length);
  c.save();c.fillStyle='rgba(255,255,255,.09)';c.fillRect(16,h*.735,w-32,1);c.restore();
  if(!rows.length)text(c,d.blank?'Open the app once':'Log today to look ahead',w/2,h*.89,vs,'#eef2ff',{weight:600,font:F_LAB,align:'center'});
  rows.forEach((r,i)=>{
    const cx=12+step*(i+.5),o={weight:700,font:F_NUM,align:'center',ls:.2};
    text(c,r.k.toUpperCase(),cx,h*.825,ks,'rgba(214,224,255,.6)',lab);
    text(c,ellipsize(c,r.v,vs,o,step-8),cx,h*.825+vs*1.1,vs,(LT[r.light]||{c:'#fff'}).c,o);
  });
}
A.sample=function(mood){const lit=(mood||'lit')==='lit';return{mood:mood||'lit',streak:60,lit:lit,met:lit?5:2,goal:3,shields:2,hour:13,kcal:1480,kcalT:2050,protein:104,proteinT:140,water:2300,waterT:3000,steps:5400,next:lit?'Chest is ready':'Push session',
  ahead:{rec:78,light:'g',strain:11.4,sleep:7.2,sleepT:7.5,next:[{k:'Tomorrow',v:'82%',light:'g'},{k:'Asleep by',v:'11:10 pm'},{k:'Protein ends',v:'132 g'}]},
  week:[{st:'lit',d:'T'},{st:'lit',d:'F'},{st:'lit',d:'S'},{st:'free',d:'S'},{st:'lit',d:'M'},{st:'lit',d:'T'},{st:lit?'lit':'open',d:'W',today:true}]}};
/* what a widget shows before the app has drawn it: an empty, friendly picture that asks for the first open */
A.blank=function(){return{blank:true,mood:'calm',streak:0,lit:false,met:0,goal:3,shields:null,hour:12,kcal:0,kcalT:2000,protein:0,proteinT:120,water:0,waterT:3000,steps:0,next:'Open the app once',
  week:['M','T','W','T','F','S','S'].map(x=>({st:'future',d:x}))}};
})();
