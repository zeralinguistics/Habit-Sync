/* ui-quote.js: the quote scene, since version 0.15. The hunter rises out of the ground, the eyes light, the sword takes the colour of the realm, one cut crosses the
   screen and the words are standing in it. It is a real 3D figure (hero3d.js, 31 views rendered by tools/brand/build-hero3d.js): drag to turn it. A tap cuts in the
   next quote, the heart keeps one, Share makes a phone-sized picture of it (good as a wallpaper). It opens once each morning, from the hunter's page and from the line
   there. The frame loop runs only while the scene is open and visible; with animations off it is a still picture. Loads after ui-stats.js. */
(function(){
'use strict';
const HS=window.HS=window.HS||{};
const E=HS.E,F=HS.fx,U=HS.ui,esc=U.esc,A=U.act;
const TAU=Math.PI*2,clamp=(x,a,b)=>Math.max(a,Math.min(b,x)),ss=(a,b,x)=>{const t=clamp((x-a)/(b-a),0,1);return t*t*(3-2*t)},out=t=>1-Math.pow(1-clamp(t,0,1),4);
const still=()=>{try{return matchMedia('(prefers-reduced-motion: reduce)').matches}catch(e){return false}};
const col=()=>{const s=getComputedStyle(document.documentElement);return{c:s.getPropertyValue('--glr').trim()||'58,168,255',a:s.getPropertyValue('--acr').trim()||'139,92,255'}};

/* ---------------- the figure, loaded when it is first needed ---------------- */
let H=null,loading=null;
function load(){
  if(H)return Promise.resolve(H);if(loading)return loading;
  loading=new Promise(res=>{
    const go=()=>{const D=HS.hero3d;if(!D)return res(null);
      const im=u=>new Promise(r=>{const i=new Image();i.onload=()=>r(i);i.onerror=()=>r(null);i.src=u});
      Promise.all(D.body.map(im).concat(D.rim.map(im))).then(l=>{const n=D.body.length;if(l.some(x=>!x))return res(null);
        H={n:n,w:D.w,h:D.h,body:l.slice(0,n),rim:l.slice(n),eyes:D.eyes,blade:D.blade,tint:{}};res(H)})};
    if(HS.hero3d)return go();
    const s=document.createElement('script');s.src=document.querySelector('script[src^="js/"]')?'js/hero3d.js':'hero3d.js';s.async=true;s.onload=go;s.onerror=()=>{s.remove();loading=null;res(null)};document.head.appendChild(s);
  });
  return loading;
}
/* the rim light of one view in the colour of the realm */
function rimOf(i,c){
  const k=c+i;if(H.tint[k])return H.tint[k];
  const cv=document.createElement('canvas');cv.width=H.w;cv.height=H.h;const x=cv.getContext('2d');x.drawImage(H.rim[i],0,0);x.globalCompositeOperation='source-in';x.fillStyle='rgb('+c+')';x.fillRect(0,0,H.w,H.h);
  return H.tint[k]=cv;
}
/* the figure into a box: v is the view (0 to n-1, may lie between two), k how much light there is on it (0 dark, 1 full), eye and blade 0 to 1 */
let off=null;
function figure(c,x,y,w,o){
  const h=w*H.h/H.w,v=clamp(o.v,0,H.n-1),i=Math.min(H.n-1,Math.floor(v)),j=Math.min(H.n-1,i+1),a=v-i,q=Math.min(H.w*1.6,Math.round(w*(o.dpr||1))),qh=Math.round(q*H.h/H.w);
  if(!off)off=document.createElement('canvas');if(off.width!==q){off.width=q;off.height=qh}
  const z=off.getContext('2d');z.globalCompositeOperation='source-over';z.globalAlpha=1;z.clearRect(0,0,q,qh);
  z.globalCompositeOperation='lighter';z.globalAlpha=1-a;z.drawImage(H.body[i],0,0,q,qh);if(a>.001){z.globalAlpha=a;z.drawImage(H.body[j],0,0,q,qh)}
  if(o.k<1){z.globalCompositeOperation='source-atop';z.globalAlpha=(1-o.k)*.9;z.fillStyle='#04050d';z.fillRect(0,0,q,qh)}
  if(o.rim>0){z.globalCompositeOperation='lighter';z.globalAlpha=o.rim*(1-a);z.drawImage(rimOf(i,o.c),0,0,q,qh);if(a>.001){z.globalAlpha=o.rim*a;z.drawImage(rimOf(j,o.c),0,0,q,qh)}}
  z.globalAlpha=1;c.drawImage(off,x,y,w,h);
  const mix=(A,B)=>[A[0]+(B[0]-A[0])*a,A[1]+(B[1]-A[1])*a],P=p=>[x+p[0]*w,y+p[1]*h];
  c.save();c.globalCompositeOperation='lighter';
  if(o.blade>0){   /* light runs down the middle of the blade */
    const t=P(mix(H.blade[i][0],H.blade[j][0])),b=P(mix(H.blade[i][1],H.blade[j][1])),e=[t[0]+(b[0]-t[0])*o.blade*.94,t[1]+(b[1]-t[1])*o.blade*.94];c.lineCap='round';
    [[w*.050,.10],[w*.022,.28],[w*.008,.95]].forEach((l,n)=>{const g=c.createLinearGradient(t[0],t[1],e[0],e[1]),k=n===2?'255,255,255':o.c;g.addColorStop(0,'rgba('+k+','+l[1]*.5+')');g.addColorStop(1,'rgba('+k+','+l[1]+')');c.strokeStyle=g;c.lineWidth=l[0];c.beginPath();c.moveTo(t[0],t[1]+h*.03);c.lineTo(e[0],e[1]);c.stroke()});
  }
  if(o.eye>0){
    const f=1+(o.flare||0)*2.4;
    [0,1].forEach(n=>{const p=P(mix(H.eyes[i][n],H.eyes[j][n])),s=n?1:-1,r=w*.030*f,g=c.createRadialGradient(p[0],p[1],0,p[0],p[1],r*2.3);
      g.addColorStop(0,'rgba('+o.c+','+.75*o.eye+')');g.addColorStop(1,'rgba('+o.c+',0)');c.fillStyle=g;c.fillRect(p[0]-r*2.4,p[1]-r*2.4,r*4.8,r*4.8);
      const ew=w*.0215,eh=w*.0105*o.eye*(o.blink==null?1:o.blink);c.fillStyle='rgba(255,255,255,'+(.55+.45*o.eye)+')';c.beginPath();c.moveTo(p[0]-s*ew,p[1]+eh*.7);c.quadraticCurveTo(p[0],p[1]-eh*.9,p[0]+s*ew,p[1]-eh*1.5);c.quadraticCurveTo(p[0]+s*ew*.4,p[1]+eh*1.3,p[0]-s*ew,p[1]+eh*.7);c.fill()});
    if(o.flare>0){const m=P(mix(mix(H.eyes[i][0],H.eyes[i][1]),mix(H.eyes[j][0],H.eyes[j][1])));m[0]=(P(H.eyes[i][0])[0]+P(H.eyes[i][1])[0])/2;const L=w*.9*o.flare,g=c.createLinearGradient(m[0]-L,0,m[0]+L,0);g.addColorStop(0,'rgba('+o.c+',0)');g.addColorStop(.5,'rgba(255,255,255,'+.9*o.flare+')');g.addColorStop(1,'rgba('+o.c+',0)');c.fillStyle=g;c.fillRect(m[0]-L,m[1]-h*.003,L*2,h*.006)}
  }
  c.restore();
}
/* one soft round light, painted once */
const dots={};
const dot=c=>{if(dots[c])return dots[c];const v=document.createElement('canvas');v.width=v.height=128;const x=v.getContext('2d'),g=x.createRadialGradient(64,64,0,64,64,64);g.addColorStop(0,'rgba('+c+',1)');g.addColorStop(.35,'rgba('+c+',.36)');g.addColorStop(1,'rgba('+c+',0)');x.fillStyle=g;x.fillRect(0,0,128,128);return dots[c]=v};
const rnd=i=>{const x=Math.sin(i*127.1+311.7)*43758.5453;return x-Math.floor(x)};
/* everything around the figure: the light behind it, mist on the ground, sparks. t in seconds */
function air(c,W,Hh,gy,cx,o,back){
  c.save();c.globalCompositeOperation='lighter';
  if(back){
    const p=1+.05*Math.sin(o.t*1.1),R=W*1.05*p;c.globalAlpha=.50*o.k;c.drawImage(dot(o.a),cx-R,gy-Hh*.46-R,R*2,R*2);c.globalAlpha=.34*o.k;c.drawImage(dot(o.c),cx-R*.55,gy-Hh*.34-R*.55,R*1.1,R*1.1);
    for(let i=0;i<5;i++){const x=cx+(rnd(i)-.5)*W*1.1+Math.sin(o.t*.25+i*2)*W*.09,w=W*(.55+rnd(i+9)*.4);c.globalAlpha=(.10+.05*Math.sin(o.t*.6+i))*o.k;c.drawImage(dot(i%2?o.a:o.c),x-w/2,gy-w*.09,w,w*.19)}
  }else{
    for(let i=0;i<26;i++){const life=4.5+rnd(i+40)*4,f=(o.t/life+rnd(i))%1,x=cx+(rnd(i+7)-.5)*W*1.05+Math.sin(o.t*.9+i*3)*W*.02,y=gy+8-f*Hh*(.45+rnd(i+20)*.45),s=(1.4+rnd(i+3)*2.6)*(W/390)*3;c.globalAlpha=Math.sin(Math.PI*f)*.85*o.k;c.drawImage(dot(i%4?o.c:'255,255,255'),x-s,y-s,s*2,s*2)}
  }
  c.restore();
}
/* the cut: a crescent of light from the lower left to the upper right. u 0 to 1 */
function cut(c,W,Hh,y,u,cc){
  if(u<=0||u>=1)return;const L=W*1.5,hd=ss(0,.42,u),tl=ss(.30,1,u),fd=1-ss(.6,1,u);if(hd-tl<.002)return;
  c.save();c.translate(W/2,y);c.rotate(-.30);c.globalCompositeOperation='lighter';
  const x0=-L/2+L*tl,x1=-L/2+L*hd,b=v=>-Math.cos(v/L*Math.PI)*W*.10;
  [[W*.075,.16,cc],[W*.026,.5,cc],[W*.008,1,'255,255,255']].forEach(q=>{c.fillStyle='rgba('+q[2]+','+q[1]*fd+')';c.beginPath();const N=24;for(let i=0;i<=N;i++){const v=x0+(x1-x0)*i/N,w=q[0]*Math.sin(Math.PI*Math.pow(i/N,1.6));c[i?'lineTo':'moveTo'](v,b(v)-w/2)}for(let i=N;i>=0;i--){const v=x0+(x1-x0)*i/N,w=q[0]*Math.sin(Math.PI*Math.pow(i/N,1.6));c.lineTo(v,b(v)+w/2)}c.fill()});
  c.restore();
}

/* ---------------- the scene ---------------- */
const HEART='<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 20C5 15.500 3.500 11.500 4 8.500a4.300 4.300 0 0 1 8-1.500 4.300 4.300 0 0 1 8 1.500c.5 3-1 7-8 11.500z"/></svg>',SHARE='<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 15V4M8 7.500 12 3.500l4 4M5 12v7h14v-7"/></svg>';
let N=null;
const words=t=>t.split(' ').map(w=>'<span>'+esc(w)+'</span>').join(' ');
function setWords(q,cutIn){
  const b=N.el.querySelector('.qt-w'),n=q.t.length;N.q=q;
  b.innerHTML=`<blockquote class="${n>86?'l':n>52?'m':''}">${words(q.t)}</blockquote><cite>${esc(q.by)}</cite>`;
  const k=N.el.querySelector('[data-a="qtFav"]');k.setAttribute('aria-pressed',E.S().quote.fav.indexOf(q.id)>=0);
  if(N.still||!cutIn){b.style.opacity=1;return}
  b.style.opacity=1;b.querySelectorAll('span').forEach((s,i)=>U.play(s,[{opacity:0,transform:'translateY(16px) scale(1.12)'},{opacity:1,transform:'none'}],{duration:620,delay:90+i*62,easing:'cubic-bezier(.16,1,.3,1)',fill:'backwards'}));
  U.play(b.querySelector('cite'),[{opacity:0},{opacity:1}],{duration:700,delay:260+q.t.split(' ').length*62,fill:'backwards'});
}
function size(){
  const c=N.cv,r=N.el.getBoundingClientRect(),d=Math.min(2.5,window.devicePixelRatio||1);N.W=r.width;N.Hh=r.height;N.d=d;c.width=Math.round(r.width*d);c.height=Math.round(r.height*d);
  const foot=r.height<620?76:104;N.gy=r.height-foot;N.w=Math.min(r.width*1.06,(r.height-foot)*.70/1.2);   /* the figure takes the lower two thirds, the words the rest */
}
function frame(now){
  if(!N)return;if(!N.t0)N.t0=N.last=now;
  const dt=Math.min(.05,(now-N.last)/1000);N.last=now;N.T+=dt;const T=N.still?99:N.T,c=N.cx,d=N.d,cc=N.col;
  /* turning: the finger, then its swing, then a slow sway */
  if(!N.drag){N.vel*=Math.pow(.04,dt);N.view+=N.vel*dt;if(N.view<0||N.view>N.max){N.view=clamp(N.view,0,N.max);N.vel=0}
    if(Math.abs(N.vel)<.6){const home=N.max/2+Math.sin(T*.42)*N.max*.17;N.view+=(home-N.view)*(1-Math.pow(.35,dt))}}
  c.setTransform(d,0,0,d,0,0);c.clearRect(0,0,N.W,N.Hh);
  const k=ss(0,1.2,T);air(c,N.W,N.Hh,N.gy,N.W/2,{t:T,k:k,c:cc.c,a:cc.a},true);
  if(H){
    const up=out((T-.15)/1.5),h=N.w*H.h/H.w,feet=.925,y=N.gy-h*feet+(1-up)*h*.62+Math.sin(T*1.25)*h*.0022,fl=T>1.35?Math.max(0,1-(T-1.35)/.55):0;
    c.save();c.beginPath();c.rect(0,0,N.W,N.gy+h*.02);c.clip();   /* it comes out of the ground */
    figure(c,N.W/2-N.w/2,y,N.w,{v:N.view,k:.12+.88*ss(1.2,2.1,T),rim:.25+.75*ss(.5,1.8,T),c:cc.c,eye:ss(1.30,1.42,T),flare:fl*fl,blade:ss(1.5,2.2,T)*(.86+.14*Math.sin(T*2.1)),blink:blink(T),dpr:d});
    c.restore();
    if(up<1){const g=1-up;c.save();c.globalCompositeOperation='lighter';c.globalAlpha=.8*g;c.drawImage(dot(cc.c),N.W/2-N.w*.6,N.gy-N.w*.09,N.w*1.2,N.w*.2);c.restore()}
  }
  air(c,N.W,N.Hh,N.gy,N.W/2,{t:T,k:k,c:cc.c,a:cc.a},false);
  if(N.cut!=null){const u=(T-N.cut)/.62;cut(c,N.W,N.Hh,N.Hh*.24,u,cc.c);if(u>1)N.cut=null}
  if(!N.said&&(T>1.62||N.still)){N.said=true;swing();setWords(N.q,true)}
  if(!N.still&&!document.hidden)N.raf=requestAnimationFrame(frame);
}
const blink=T=>{const x=(T+1)%5.3;return x<.16?Math.abs(x-.08)/.08*.9+.1:1};
function swing(){if(N.still)return;N.cut=N.T;if(E.cfg().sound)F.play('star',1);F.vib([10,30,18])}
U.quoteScene=function(q){
  if(N)return;F.unlock&&F.unlock();
  const el=document.createElement('div');el.id='qt';el.setAttribute('role','dialog');el.setAttribute('aria-label','Quote');
  el.innerHTML=`<canvas aria-hidden="true"></canvas><div class="qt-w" aria-live="polite"></div>
    <button class="qt-x" data-a="qtClose" aria-label="Close">\u00D7</button>
    <div class="qt-b"><button data-a="qtFav" aria-label="Keep this quote" aria-pressed="false">${HEART}</button><button class="qt-n" data-a="qtNext">Next</button><button data-a="qtShare" aria-label="Share as a picture">${SHARE}</button></div>`;
  document.body.appendChild(el);
  N={el:el,cv:el.querySelector('canvas'),q:q||E.quoteToday(),T:0,t0:0,last:0,vel:0,view:0,max:30,col:col(),still:still(),said:false,taps:[]};
  N.cx=N.cv.getContext('2d');N.view=N.max*.5;size();
  const S=E.S().quote;if(S.day!==E.dkey()){S.day=E.dkey();E.persist()}
  U.scene={close:close};U.syncHist();
  U.play(el,[{opacity:0},{opacity:1}],280);
  load().then(()=>{if(!N)return;if(H){N.max=H.n-1;N.view=N.max*.5-3}if(E.cfg().sound&&!N.still)F.play('arise');N.T=0;N.t0=0;if(N.still)frame(performance.now());else N.raf=requestAnimationFrame(frame)});
  /* drag to turn, tap for the next */
  let x0=0,v0=0,lx=0,lt=0,moved=false;
  el.addEventListener('pointerdown',e=>{if(!N||e.target.closest('button'))return;N.drag=true;moved=false;x0=lx=e.clientX;v0=N.view;lt=e.timeStamp;N.vel=0;try{el.setPointerCapture(e.pointerId)}catch(x){}});
  el.addEventListener('pointermove',e=>{if(!N||!N.drag)return;const dx=e.clientX-x0;if(Math.abs(dx)>7)moved=true;N.view=clamp(v0-dx/N.W*N.max*1.35,0,N.max);const dd=e.timeStamp-lt;if(dd>0)N.vel=N.vel*.6+(-(e.clientX-lx)/N.W*N.max*1.35/(dd/1000))*.4;lx=e.clientX;lt=e.timeStamp;if(N.still)frame(performance.now())});
  const end=e=>{if(!N||!N.drag)return;N.drag=false;if(e.timeStamp-lt>80)N.vel=0;if(!moved&&e.type==='pointerup'&&N.said)A.qtNext()};
  el.addEventListener('pointerup',end);el.addEventListener('pointercancel',end);
};
function close(back){
  if(!N)return;const n=N;N=null;cancelAnimationFrame(n.raf);U.scene=null;off=null;
  const a=U.play(n.el,[{opacity:1},{opacity:0}],{duration:220,fill:'forwards'});n.el.style.pointerEvents='none';setTimeout(()=>n.el.remove(),a?210:0);
  U.syncHist();if(U.tab==='armory'&&!U.sh)U.render();
}
A.quote=function(){F.play('nav');U.quoteScene()};
A.qtClose=()=>close();
A.qtNext=function(){
  if(!N||!N.said||N.busy)return;
  /* poking the hunter seven times quickly still pays, once a day */
  const d=E.day(),t=Date.now();N.taps=N.taps.filter(x=>t-x<6000).concat(t);if(N.taps.length>=7&&!d.poked){d.poked=true;E.addAura(5);E.save();F.burstCenter(30)}
  const b=N.el.querySelector('.qt-w'),q=E.quoteNext(N.q.id),me=N;
  if(N.still){setWords(q);return}
  N.busy=true;swing();N.vel+=(N.view>N.max/2?-1:1)*16;b.style.opacity=0;U.play(b,[{opacity:1,transform:'none'},{opacity:0,transform:'translate(10px,-8px)'}],170);
  setTimeout(()=>{if(N!==me)return;N.busy=false;setWords(q,true)},190);
};
A.qtFav=function(v,el){const on=E.quoteFav(N.q.id);el.setAttribute('aria-pressed',on);F.play(on?'goal':'tap');F.vib(on?[10,30,14]:8);if(on)U.play(el.querySelector('svg'),[{transform:'scale(.6)'},{transform:'scale(1.25)',offset:.5},{transform:'none'}],420)};

/* ---------------- the picture: 1080 x 1920, to share or to use as a wallpaper ---------------- */
function lines(c,t,w){const o=[];let l='';t.split(' ').forEach(x=>{const n=l?l+' '+x:x;if(l&&c.measureText(n).width>w){o.push(l);l=x}else l=n});o.push(l);return o}
U.quotePicture=async function(q,view){
  await load();const W=1080,Hh=1920,cv=document.createElement('canvas');cv.width=W;cv.height=Hh;const c=cv.getContext('2d'),cc=col();
  const g=c.createLinearGradient(0,0,0,Hh);g.addColorStop(0,'#06060f');g.addColorStop(.6,'#0d0a1f');g.addColorStop(1,'#030308');c.fillStyle=g;c.fillRect(0,0,W,Hh);
  const gy=1700;air(c,W,Hh,gy,W/2,{t:3.1,k:1,c:cc.c,a:cc.a},true);
  if(H){const w=960,h=w*H.h/H.w;off=null;figure(c,W/2-w/2,gy-h*.925,w,{v:view==null?(H.n-1)*.42:view,k:1,rim:1,c:cc.c,eye:1,blade:1,dpr:1});off=null}
  air(c,W,Hh,gy,W/2,{t:3.1,k:1,c:cc.c,a:cc.a},false);
  let fs=q.t.length>86?58:q.t.length>52?70:86;const serif='Georgia,"Noto Serif",serif';c.font='italic 500 '+fs+'px '+serif;c.textAlign='center';c.fillStyle='#fff';c.shadowColor='rgba('+cc.c+',.55)';c.shadowBlur=36;
  const l=lines(c,q.t,W-190),lh=fs*1.28;let y=400-(l.length-1)*lh/2;l.forEach(x=>{c.fillText(x,W/2,y);y+=lh});
  c.shadowBlur=0;c.font='600 34px '+getComputedStyle(document.body).fontFamily;c.fillStyle='rgba(255,255,255,.62)';c.fillText(q.by,W/2,y+22);
  return cv;
};
A.qtShare=async function(){
  if(!N||N.sharing)return;const n=N;n.sharing=true;F.play('pick');
  try{
    const cv=await U.quotePicture(n.q,n.view),url=cv.toDataURL('image/png'),fs=HS.native&&HS.native.native()?HS.native.plugin('Filesystem'):null,sh=fs&&HS.native.plugin('Share');
    if(fs&&sh){const r=await fs.writeFile({path:'habit-sync-quote.png',data:url.split(',')[1],directory:'CACHE'});await sh.share({title:'Quote',files:[r.uri],dialogTitle:'Share or set as wallpaper'})}
    else{const a=document.createElement('a');a.href=url;a.download='habit-sync-quote.png';document.body.appendChild(a);a.click();a.remove()}
  }catch(e){}   /* closing the share sheet lands here too */
  n.sharing=false;
};
/* once each morning, when nothing else is open */
U.quoteMorning=function(){
  if(N||!E.quoteDue()||U.sh||U.tab!=='home'||document.hidden)return false;
  const o=document.getElementById('ov');if(o&&o.classList.contains('on'))return false;
  U.quoteScene();return true;
};
document.addEventListener('visibilitychange',()=>{if(document.hidden){if(N)cancelAnimationFrame(N.raf)}else{if(N&&!N.still&&N.t0){N.last=performance.now();N.raf=requestAnimationFrame(frame)}setTimeout(()=>{try{U.quoteMorning()}catch(e){}},900)}});
window.addEventListener('resize',()=>{if(N){size();if(N.still)frame(performance.now())}});
document.addEventListener('keydown',e=>{if(N&&e.key==='Escape')close()});
setTimeout(()=>{try{U.quoteMorning()}catch(e){}},1400);
})();
