/* brand.js: the app's mark, drawn on a canvas. A hooded hunter, rendered in 3D offline (tools/brand/hunter3d-render.js, packed in hunter3d.js as
   three small yaw views), standing on dark glass. The sprite is shaded in the mood's colour here, a rim light in that colour is added, and the
   eyes are drawn on top so they can carry the mood: calm, lit, hungry, lift, thirsty, risk, cold, sleep (the moods come from engine-mood.js).
   One drawing code serves the launcher icon, the widgets, the reminders' large picture and the Your icon sheet, so they are the same artwork.
   Until the sprite has decoded (B.ready) a flat vector figure with the same eyes is drawn instead and nothing it makes is cached. */
(function(){
'use strict';
const HS=window.HS=window.HS||{};
const B=HS.brand={};
const TAU=Math.PI*2,clamp=(x,a,b)=>Math.max(a,Math.min(b,x));

/* a mood is a palette and an eye shape */
B.MOODS={
  calm:{c:'#5ec8ff',c2:'#2a6fff',eye:'#bdf0ff',glow:'94,200,255',eyes:'open'},
  lit:{c:'#ffd36a',c2:'#ff7a2e',eye:'#fff0b8',glow:'255,184,70',eyes:'bright'},
  hungry:{c:'#ffb23d',c2:'#ff7a1a',eye:'#ffd9a0',glow:'255,160,50',eyes:'droop'},
  lift:{c:'#ffd84d',c2:'#ff8a1f',eye:'#fff4b0',glow:'255,200,60',eyes:'fierce'},
  thirsty:{c:'#6fe3ff',c2:'#2aa8f0',eye:'#c8f7ff',glow:'80,210,255',eyes:'droop'},
  risk:{c:'#ff6a7a',c2:'#d41f4a',eye:'#ffb0b8',glow:'255,80,100',eyes:'worried'},
  cold:{c:'#9fb4d8',c2:'#5a6f94',eye:'#d0def5',glow:'150,175,220',eyes:'dim'},
  sleep:{c:'#b48cff',c2:'#5b3fd0',eye:'#e0ccff',glow:'160,120,255',eyes:'closed'}
};
B.ORDER=['calm','lit','hungry','lift','thirsty','risk','cold','sleep'];
const MO=m=>B.MOODS[m]||B.MOODS.calm;
B.rgb=h=>[1,3,5].map(i=>parseInt(h.substr(i,2),16)).join();   /* '#rrggbb' as 'r,g,b' */
const rnd=i=>{const x=Math.sin(i*127.1+311.7)*43758.5453;return x-Math.floor(x)};
const mixc=(a,b,t)=>{const p=h=>[1,3,5].map(i=>parseInt(h.substr(i,2),16)),A=p(a),Z=p(b);return'#'+A.map((v,i)=>Math.round(v+(Z[i]-v)*t).toString(16).padStart(2,'0')).join('')};
const rgba=(h,a)=>{const p=[1,3,5].map(i=>parseInt(h.substr(i,2),16));return'rgba('+p[0]+','+p[1]+','+p[2]+','+a+')'};
const rrect=(c,x,y,w,h,r)=>{c.beginPath();if(c.roundRect)c.roundRect(x,y,w,h,r);else c.rect(x,y,w,h)};

/* ---------- the sprite ---------- */
const H3=HS.hunter3d,SP={body:[],rim:[]};
B.loaded=false;
B.ready=H3?Promise.all(['body','rim'].reduce((a,k)=>a.concat(H3[k].map((u,i)=>new Promise(r=>{const im=new Image();im.onload=im.onerror=()=>{SP[k][i]=im;r()};im.src=u}))),[])).then(()=>{
  B.loaded=['body','rim'].every(k=>SP[k].length===H3[k].length&&SP[k].every(i=>i&&i.naturalWidth>0));return B.loaded}):Promise.resolve(false);
/* the sprite graded for one mood and pixel size: darkened, tinted by the mood, rim light in the mood's colour; cached */
let gc={},gn=0;
function graded(yi,mood,q){
  const key=yi+mood+q;if(gc[key])return gc[key];
  const m=MO(mood),cv=document.createElement('canvas');cv.width=cv.height=q;const k=cv.getContext('2d');
  k.drawImage(SP.body[yi],0,0,q,q);
  k.globalCompositeOperation='source-atop';k.fillStyle='rgba(7,10,26,.44)';k.fillRect(0,0,q,q);
  k.globalCompositeOperation='soft-light';k.fillStyle=rgba(mixc('#2a3578',m.c2,.28),.55);k.fillRect(0,0,q,q);
  const rm=document.createElement('canvas');rm.width=rm.height=q;const r2=rm.getContext('2d');
  r2.drawImage(SP.rim[yi],0,0,q,q);r2.globalCompositeOperation='source-in';r2.fillStyle=m.c;r2.fillRect(0,0,q,q);
  k.globalCompositeOperation='lighter';k.globalAlpha=.95;k.drawImage(rm,0,0);
  k.globalAlpha=1;k.globalCompositeOperation='destination-in';k.drawImage(SP.body[yi],0,0,q,q);
  if(gn++>60){gc={};gn=0}
  return gc[key]=cv;
}

/* ---------- the cloak as a vector (fallback figure and themed-icon silhouette): base centre (cx,by), height h ---------- */
function cloak(c,cx,by,h){
  const P=(x,y)=>[cx+x*h,by+y*h],bz=(a,b,d,e,f,g)=>{const q1=P(a,b),q2=P(d,e),q3=P(f,g);c.bezierCurveTo(q1[0],q1[1],q2[0],q2[1],q3[0],q3[1])};
  c.beginPath();let p=P(0,-1);c.moveTo(p[0],p[1]);
  bz(.12,-1,.26,-.84,.27,-.64);bz(.28,-.5,.37,-.45,.40,-.36);bz(.43,-.22,.49,-.08,.51,0);
  const q=P(0,.045),e=P(-.51,0);c.quadraticCurveTo(q[0],q[1],e[0],e[1]);
  bz(-.49,-.08,-.43,-.22,-.40,-.36);bz(-.37,-.45,-.28,-.5,-.27,-.64);bz(-.26,-.84,-.12,-1,0,-1);c.closePath();
}
function face(c,cx,by,h){c.beginPath();c.ellipse(cx,by-.64*h,.17*h,.185*h,0,0,TAU)}

/* ---------- eyes: one vocabulary, glowing ---------- */
function eyes(c,cx,cy,sz,mood,o){
  const m=MO(mood),k=m.eyes,bl=1-(o.blink||0)*.88,col=m.eye,sp=sz*.78;
  c.save();c.lineCap='round';c.lineJoin='round';c.shadowColor='rgba('+m.glow+',.9)';c.shadowBlur=sz*1.1;
  for(const s of[-1,1]){
    const x=cx+s*sp,w=sz*.5,hh=sz*.62*(k==='bright'?1.12:1)*(k==='dim'?.7:1);
    c.fillStyle=col;c.strokeStyle=col;c.beginPath();
    if(k==='closed'){c.lineWidth=sz*.2;c.moveTo(x-w,cy-sz*.05);c.quadraticCurveTo(x,cy+sz*.45,x+w,cy-sz*.05);c.stroke();continue}
    if(k==='fierce'){c.moveTo(x-s*w*1.1,cy-hh*.55);c.lineTo(x+s*w*1.1,cy+hh*.1);c.lineTo(x+s*w*.9,cy+hh*.75*bl);c.lineTo(x-s*w*1.1,cy+hh*.2);c.closePath();c.fill()}
    else if(k==='worried'){c.ellipse(x,cy,w*1.05,hh*1.1*bl,0,0,TAU);c.fill();c.lineWidth=sz*.16;c.beginPath();c.moveTo(x-s*w*1.1,cy-hh*1.5);c.lineTo(x+s*w*1.1,cy-hh*1.15-sz*.3);c.stroke()}
    else if(k==='droop'){c.save();c.beginPath();c.ellipse(x,cy,w,hh*bl,0,0,TAU);c.clip();c.beginPath();c.moveTo(x-w*1.4,cy-hh*.1+s*hh*.22);c.lineTo(x+w*1.4,cy-hh*.1-s*hh*.22);c.lineTo(x+w*1.4,cy+hh*2);c.lineTo(x-w*1.4,cy+hh*2);c.closePath();c.fill();c.restore()}
    else if(k==='dim'){c.globalAlpha=.65;c.ellipse(x,cy+hh*.1,w*.8,hh*.7*bl,0,0,TAU);c.fill()}
    else{c.ellipse(x,cy,w*(k==='bright'?1.1:1),hh*bl,0,0,TAU);c.fill();c.shadowBlur=0;c.fillStyle='rgba(255,255,255,.9)';c.beginPath();c.arc(x-w*.28,cy-hh*.3,w*.22,0,TAU);c.fill()}
  }
  c.restore();
}
B.eyes=eyes;
/* a few small things drift around the figure, one family per mood */
/* the square a figure of radius R fills when it is drawn at (cx,cy) by B.draw */
B.box=function(cx,cy,R){const h=R*1.62,S=(B.loaded?1.32:1.12)*h,by=cy+R*.84;return{x:cx-S/2,y:B.loaded?by-S*H3.base.y:by-S*.95,s:S}};
B.EYE_Y=.340625;B.BASE_Y=.884;
B.bits=function(c,cx,cy,r,mood,t,col,grp){
  c.save();c.fillStyle=col;c.strokeStyle=col;c.textAlign='center';c.textBaseline='middle';
  const n=mood==='sleep'||mood==='risk'?4:7;
  for(let i=0;i<n;i++){
    if(grp!=null&&i%2!==grp)continue;
    const ph=(t+i/n+rnd(i)*.2)%1,x=cx+(grp!=null?(i*.618+.12)%1-.5:rnd(i+3)-.5)*r*2.1,a=Math.sin(Math.PI*ph);c.globalAlpha=grp!=null?.9:a*.9;
    if(mood==='lit'||mood==='lift'){const y=cy+r*.9-ph*r*2;c.beginPath();c.arc(x,y,r*.014+rnd(i)*r*.022,0,TAU);c.fill()}
    else if(mood==='sleep'){const y=cy-ph*r*1.1,s=r*.16+i*r*.02;c.font='700 '+s+'px Rajdhani,sans-serif';c.fillText('z',cx+r*.5+i*r*.05+ph*r*.14,y)}
    else if(mood==='thirsty'){const y=cy-r*.6+ph*r*1.8,u=r*.05;c.beginPath();c.moveTo(x,y-u*1.2);c.quadraticCurveTo(x+u,y+u*.2,x,y+u*.8);c.quadraticCurveTo(x-u,y+u*.2,x,y-u*1.2);c.fill()}
    else if(mood==='cold'){const y=cy-r*.9+ph*r*1.9;c.beginPath();c.arc(x+Math.sin(ph*6+i)*r*.06,y,r*.018+rnd(i)*r*.018,0,TAU);c.fill()}
    else if(mood==='risk'){const y=cy+r*.8-ph*r*1.8,u=r*.06;c.beginPath();c.moveTo(x,y-u*1.2);c.quadraticCurveTo(x+u,y,x,y+u);c.quadraticCurveTo(x-u,y,x,y-u*1.2);c.fill()}
    else if(mood==='hungry'){const y=cy+r*.5-ph*r*1.4,u=r*.05;c.lineWidth=Math.max(1,r*.02);c.beginPath();c.moveTo(x,y);c.bezierCurveTo(x+u,y-u,x-u,y-2*u,x,y-3*u);c.stroke()}
    else{const y=cy+r*.9-ph*r*1.5;c.beginPath();c.arc(x,y,r*.012+rnd(i)*r*.016,0,TAU);c.fill()}
  }
  c.restore();
};

/* ---------- the figure: base centre (cx,by), height h. o: t (loop phase 0 to 1), blink (0 to 1), shadow:false ---------- */
B.figure=function(c,cx,by,h,mood,o){
  o=o||{};const m=MO(mood),t=o.t||0,blink=o.part?0:o.blink!=null?o.blink:(t>.84&&t<.95?1:0);
  /* o.part draws one layer of the figure for the widgets: 'body' (no eyes) or 'eyes' (the open eyes alone, laid over it) */
  if(o.shadow!==false&&o.part!=='eyes'){
    c.save();c.globalAlpha=.55;const gy=by+h*.02,g=c.createRadialGradient(cx,gy,0,cx,gy,h*.42);g.addColorStop(0,'rgba(0,0,0,.8)');g.addColorStop(1,'rgba(0,0,0,0)');
    c.translate(cx,gy);c.scale(1,.18);c.translate(-cx,-gy);c.fillStyle=g;c.fillRect(cx-h*.5,gy-h*.5,h,h);c.restore();
  }
  const br=Math.sin(t*TAU*2)*.008*h;
  if(B.loaded){
    const S=h*1.32,x=cx-S/2,y=by-S*H3.base.y-br,sw=Math.sin(t*TAU),yi=sw<-.33?0:sw>.33?2:1;
    let sc=1;try{sc=c.getTransform().a||1}catch(e){}
    const q=clamp(Math.ceil(S*sc/32)*32,64,H3.size);
    if(o.part!=='eyes')c.drawImage(graded(yi,mood,q),x,y,S,S);
    if(o.part!=='body')eyes(c,x+S*H3.eye.x,y+S*H3.eye.y,S*.052,mood,{blink:blink});
  }else{
    c.save();c.translate(0,-br);if(o.part!=='eyes'){cloak(c,cx,by,h);
    const g=c.createLinearGradient(cx-h*.4,by-h,cx+h*.4,by);g.addColorStop(0,mixc('#2a3578',m.c2,.2));g.addColorStop(.55,'#141a3a');g.addColorStop(1,'#080b1c');c.fillStyle=g;c.fill();
    c.lineWidth=Math.max(1,h*.018);c.strokeStyle=rgba(m.c,.8);c.stroke();
    face(c,cx,by,h);c.fillStyle='#02040a';c.fill()}
    if(o.part!=='body'){c.save();face(c,cx,by,h);c.clip();eyes(c,cx,by-.645*h,h*.058,mood,{blink:blink});c.restore()}c.restore();
  }
};

/* the figure with the glow behind it and the little things drifting: R is the radius of the circle it stands in */
B.draw=function(c,cx,cy,R,mood,o){
  o=o||{};const m=MO(mood),t=o.t||0,pulse=.5+.5*Math.sin(t*TAU);
  c.save();
  if(o.glow!==false){const g=c.createRadialGradient(cx,cy-R*.1,0,cx,cy-R*.1,R*1.5);g.addColorStop(0,'rgba('+m.glow+','+(.30+.10*pulse)+')');g.addColorStop(.55,'rgba('+m.glow+',.07)');g.addColorStop(1,'rgba('+m.glow+',0)');c.fillStyle=g;c.fillRect(cx-R*1.6,cy-R*1.7,R*3.2,R*3.4)}
  if(o.bits!==false)B.bits(c,cx,cy,R*.95,mood,t,m.c);
  B.figure(c,cx,cy+R*.84,R*1.62,mood,o);
  c.restore();
};

/* dark glass: a rounded plate with the mood's glow, a light sweep that moves with t and a hairline edge */
B.plate=function(c,x,y,w,h,r,mood,o){
  o=o||{};const m=o.tone||MO(mood),t=o.t||0;
  c.save();c.translate(x,y);rrect(c,0,0,w,h,r);c.clip();
  let g=c.createLinearGradient(0,0,0,h);g.addColorStop(0,'#141c38');g.addColorStop(1,'#060912');c.fillStyle=g;c.fillRect(0,0,w,h);
  const f=o.focus||{x:w*.5,y:h*.42,r:Math.min(w,h)*.8};g=c.createRadialGradient(f.x,f.y,0,f.x,f.y,f.r);
  const gk=o.glowK==null?1:o.glowK;g.addColorStop(0,'rgba('+m.glow+','+.34*gk+')');g.addColorStop(.55,'rgba('+m.glow+','+.08*gk+')');g.addColorStop(1,'rgba('+m.glow+',0)');c.fillStyle=g;c.fillRect(0,0,w,h);
  if(o.sweep!==false){
    const sx=(t%1)*(w+h*1.2)-h*.6;c.save();c.translate(sx,0);c.transform(1,0,-.55,1,0,0);g=c.createLinearGradient(-30,0,30,0);
    g.addColorStop(0,'rgba(255,255,255,0)');g.addColorStop(.5,'rgba(255,255,255,.07)');g.addColorStop(1,'rgba(255,255,255,0)');c.fillStyle=g;c.fillRect(-30,0,60,h);c.restore();
  }
  g=c.createLinearGradient(0,0,0,h*.4);g.addColorStop(0,'rgba(255,255,255,.10)');g.addColorStop(1,'rgba(255,255,255,0)');c.fillStyle=g;c.fillRect(0,0,w,h*.4);
  c.restore();
  if(o.edge!==false){c.save();rrect(c,x+.75,y+.75,w-1.5,h-1.5,r);c.strokeStyle='rgba(255,255,255,.14)';c.lineWidth=1.5;c.stroke();c.restore()}
};
/* the icon: the plate with the figure on it. (x,y) top left, s the side */
B.tile=function(c,x,y,s,mood,o){
  o=o||{};B.plate(c,x,y,s,s,s*.225,mood,o);
  c.save();rrect(c,x,y,s,s,s*.225);c.clip();B.draw(c,x+s/2,y+s*.47,s*.455,mood,Object.assign({},o,{glow:false}));c.restore();
};

/* the figure alone as a one-colour shape, for the Android 13 themed icon: hood and cloak solid, the face cut out, two small eyes */
B.mono=function(c,cx,cy,R){
  const h=R*1.62,by=cy+R*.84;
  c.save();cloak(c,cx,by,h);c.fillStyle='#fff';c.fill();
  c.globalCompositeOperation='destination-out';face(c,cx,by,h);c.fill();
  c.globalCompositeOperation='source-over';c.fillStyle='#fff';
  [-1,1].forEach(s=>{c.beginPath();c.ellipse(cx+s*h*.05,by-.645*h,h*.026,h*.036,0,0,TAU);c.fill()});
  c.restore();
};

/* a square canvas of the mark: the icon tile, or o.bare for the figure alone on transparent */
B.canvas=function(px,mood,o){
  o=o||{};const cv=document.createElement('canvas');cv.width=cv.height=px;const c=cv.getContext('2d');
  if(o.bare)B.draw(c,px/2,px/2,px*(o.r||.4),mood,o);else B.tile(c,0,0,px,mood,o);
  return cv;
};
const cache={};
B.url=function(px,mood,o){
  const k=px+mood+(o&&o.bare?'b':'');
  if(B.loaded&&cache[k])return cache[k];
  const u=B.canvas(px,mood,o).toDataURL('image/png');
  if(B.loaded)cache[k]=u;
  return u;
};
/* the in-app picture of a mood: an img that breathes (CSS), at a pixel size */
B.img=function(mood,css,px){px=px||96;return '<img class="mk '+(css||'')+'" alt="" width="'+px+'" height="'+px+'" src="'+B.url(px*2,mood)+'">'};
})();
