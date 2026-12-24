/* ui-quote.js: the quote scene, since version 0.15. The hunter steps out of the shadow, one cut crosses the screen and the words are standing in it. Since 0.19 he is the
   living one (knight.js), and the light, mist and sparks around him are in his own picture: drag to turn him all the way round. A tap makes him strike and cuts in the next quote, the heart keeps one, Share makes a phone-sized picture
   (good as a wallpaper). It opens once a day by itself (the first time the app is opened), from the hunter's page and from the line there. The frame loop here
   draws the cut, and the air only on a phone without 3D; it stops as soon as there is nothing to move; with animations off it is a still picture. Loads after ui-stats.js. */
(function(){
'use strict';
const HS=window.HS=window.HS||{};
const E=HS.E,F=HS.fx,U=HS.ui,esc=U.esc,A=U.act;
const TAU=Math.PI*2,clamp=(x,a,b)=>Math.max(a,Math.min(b,x)),ss=(a,b,x)=>{const t=clamp((x-a)/(b-a),0,1);return t*t*(3-2*t)},out=t=>1-Math.pow(1-clamp(t,0,1),4);
const still=()=>{try{return matchMedia('(prefers-reduced-motion: reduce)').matches}catch(e){return false}};
const col=()=>{const s=getComputedStyle(document.documentElement);return{c:s.getPropertyValue('--glr').trim()||'58,168,255',a:s.getPropertyValue('--acr').trim()||'139,92,255'}};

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
const T0=26.42,FLOOR=-9.3;   /* what the hunter's own camera sees of his world: so many units from top to bottom, his soles at FLOOR */
/* his feet stand on the ground line and he takes the lower part, the words the rest. The same for the screen and for the shared picture */
function place(W,Hh,foot){const tall=Math.min(W*1.20,(Hh-foot)*.60),u=21.8/tall;return{k:Hh*u/T0,y:FLOOR-foot*u+Hh*u/2-1.25}}
function size(){
  const r=N.el.getBoundingClientRect(),d=Math.min(2,window.devicePixelRatio||1);N.W=r.width;N.Hh=r.height;N.d=d;[N.cv,N.cf].forEach(c=>{c.width=Math.round(r.width*d);c.height=Math.round(r.height*d)});
  const foot=r.height<620?76:104;N.gy=r.height-foot;HS.knight.frame=place(r.width,r.height,foot);HS.knight.mount();
}
function frame(now){
  if(!N)return;if(!N.t0)N.t0=N.last=now;
  const dt=Math.min(.05,(now-N.last)/1000);N.last=now;N.T+=dt;const T=N.still?99:N.T,cc=N.col,k=ss(0,1.2,T);
  /* he brings his own air; until he is there, and without 3D, it is painted here */
  const his=HS.knight.live();if(his&&!N.his){N.his=true;[N.cv,N.cf].forEach((c,i)=>{if(i)N.fx.clearRect(0,0,N.W,N.Hh);else U.play(c,[{opacity:1},{opacity:0}],{duration:700,fill:'forwards'})})}
  [[N.cx,true],[N.fx,false]].forEach(q=>{const c=q[0];if(his&&q[1])return;c.setTransform(N.d,0,0,N.d,0,0);if(!his||N.cut!=null)c.clearRect(0,0,N.W,N.Hh);if(!his)air(c,N.W,N.Hh,N.gy,N.W/2,{t:T,k:k,c:cc.c,a:cc.a},q[1])});
  if(N.cut!=null){const u=(T-N.cut)/.62;cut(N.fx,N.W,N.Hh,N.Hh*.24,u,cc.c);if(u>1)N.cut=null}
  if(!N.said&&(T>1.35||N.still)){N.said=true;swing();setWords(N.q,true)}
  N.raf=0;if(!N.still&&!document.hidden&&(!N.said||N.cut!=null||!his&&!document.body.classList.contains('holdstill')))N.raf=requestAnimationFrame(frame);
}
/* the loop starts again when there is something to move */
function roll(){if(N&&!N.still&&!N.raf&&!document.hidden){N.last=performance.now();N.raf=requestAnimationFrame(frame)}}
function swing(){if(N.still)return;N.cut=N.T;roll();if(E.cfg().sound)F.play('star',1);F.vib([10,30,18])}
U.quoteScene=function(q,due){
  if(N)return;F.unlock&&F.unlock();
  const old=document.getElementById('qt');if(old)old.remove();const el=document.createElement('div');el.id='qt';el.setAttribute('role','dialog');el.setAttribute('aria-label','Quote');
  el.innerHTML=`<canvas class="qt-k" aria-hidden="true"></canvas>${HS.knight.html('scene')}<canvas class="qt-f" aria-hidden="true"></canvas><div class="qt-w" aria-live="polite"></div>
    <button class="qt-x" data-a="qtClose" aria-label="Close">\u00D7</button>
    <div class="qt-b"><button data-a="qtFav" aria-label="Keep this quote" aria-pressed="false">${HEART}</button><button class="qt-n" data-a="qtNext">Next</button><button data-a="qtShare" aria-label="Share as a picture">${SHARE}</button></div>`;
  document.body.appendChild(el);
  N={el:el,cv:el.querySelector('.qt-k'),cf:el.querySelector('.qt-f'),q:q||E.quoteToday(),T:0,t0:0,last:0,col:col(),still:still(),said:false,taps:[],due:!!due};
  N.cx=N.cv.getContext('2d');N.fx=N.cf.getContext('2d');U.scene={close:close,roll:roll};size();U.syncHist();
  const S=E.S().quote;if(S.day!==E.dkey()){S.day=E.dkey();E.persist()}
  
  U.play(el,[{opacity:0},{opacity:1}],280);
  if(E.cfg().sound&&!N.still)F.play('arise');if(N.still)frame(performance.now());else N.raf=requestAnimationFrame(frame);
  /* drag to turn, tap for the next */
  let x0=0,lx=0,lt=0,v=0,moved=false,drag=false;
  el.addEventListener('pointerdown',e=>{if(!N||e.target.closest('button'))return;drag=true;moved=false;x0=lx=e.clientX;lt=e.timeStamp;v=0;try{el.setPointerCapture(e.pointerId)}catch(x){}});
  el.addEventListener('pointermove',e=>{if(!N||!drag)return;if(Math.abs(e.clientX-x0)>7)moved=true;if(!moved)return;const d=(e.clientX-lx)/N.W*4.2,q=(e.timeStamp-lt)/1000;if(q>0)v=v*.6+d/q*.4;lx=e.clientX;lt=e.timeStamp;HS.knight.turn(d)});
  const end=e=>{if(!N||!drag)return;drag=false;if(moved)HS.knight.turn(0,e.timeStamp-lt>80?0:v);else if(e.type==='pointerup'&&N.said)A.qtNext()};
  el.addEventListener('pointerup',end);el.addEventListener('pointercancel',end);
};
function close(back){
  if(!N)return;const n=N;N=null;cancelAnimationFrame(n.raf);U.scene=null;HS.knight.frame=null;
  const a=U.play(n.el,[{opacity:1},{opacity:0}],{duration:220,fill:'forwards'});n.el.style.pointerEvents='none';setTimeout(()=>n.el.remove(),a?210:0);
  U.syncHist();if(U.tab==='armory'&&!U.sh)U.render();
  HS.knight.turn(0,0);HS.knight.mount();if(n.due&&U.tab==='home'&&E.nowMin()<720)HS.knight.hi('yawn');   /* the first look of the day: he has just got up too */
}
A.quote=function(){F.play('nav');U.quoteScene()};
A.qtClose=()=>close();
A.qtNext=function(){
  if(!N||!N.said||N.busy)return;
  /* poking the hunter seven times quickly still pays, once a day */
  const d=E.day(),t=Date.now();N.taps=N.taps.filter(x=>t-x<6000).concat(t);if(N.taps.length>=7&&!d.poked){d.poked=true;E.addAura(5);E.save();F.burstCenter(30)}
  const b=N.el.querySelector('.qt-w'),q=E.quoteNext(N.q.id),me=N;
  if(N.still){setWords(q);return}
  N.busy=true;swing();HS.knight.once(N.sl=N.sl==='slash'?'slash2':'slash');b.style.opacity=0;U.play(b,[{opacity:1,transform:'none'},{opacity:0,transform:'translate(10px,-8px)'}],170);
  setTimeout(()=>{if(N!==me)return;N.busy=false;setWords(q,true)},190);
};
A.qtFav=function(v,el){const on=E.quoteFav(N.q.id);el.setAttribute('aria-pressed',on);F.play(on?'goal':'tap');F.vib(on?[10,30,14]:8);if(on)U.play(el.querySelector('svg'),[{transform:'scale(.6)'},{transform:'scale(1.25)',offset:.5},{transform:'none'}],420)};

/* ---------------- the picture: 1080 x 1920, to share or to use as a wallpaper ---------------- */
function lines(c,t,w){const o=[];let l='';t.split(' ').forEach(x=>{const n=l?l+' '+x:x;if(l&&c.measureText(n).width>w){o.push(l);l=x}else l=n});o.push(l);return o}
U.quotePicture=async function(q){
  const W=1080,Hh=1920,cv=document.createElement('canvas');cv.width=W;cv.height=Hh;const c=cv.getContext('2d'),cc=col(),foot=230,gy=Hh-foot,v=place(W,Hh,foot);
  const g=c.createLinearGradient(0,0,0,Hh);g.addColorStop(0,'#06060f');g.addColorStop(.6,'#0d0a1f');g.addColorStop(1,'#030308');c.fillStyle=g;c.fillRect(0,0,W,Hh);
  air(c,W,Hh,gy,W/2,{t:3.1,k:1,c:cc.c,a:cc.a},true);
  await HS.knight.ready;await HS.knight.composed();const p=await HS.knight.snap(W,Hh,v);if(p){c.drawImage(p,0,0);if(p.close)p.close()}else if(HS.knight.can()){const s=HS.knight.still(),h=Math.min(W*1.20,(Hh-foot)*.60)/.80,w=h*HS.knight.ASPECT;c.drawImage(s,W/2-w/2,gy-h*.925,w,h)}
  air(c,W,Hh,gy,W/2,{t:3.1,k:1,c:cc.c,a:cc.a},false);
  let fs=q.t.length>86?58:q.t.length>52?70:86;const serif='Georgia,"Noto Serif",serif';c.font='italic 500 '+fs+'px '+serif;c.textAlign='center';c.fillStyle='#fff';c.shadowColor='rgba('+cc.c+',.55)';c.shadowBlur=36;
  const l=lines(c,q.t,W-190),lh=fs*1.28;let y=400-(l.length-1)*lh/2;l.forEach(x=>{c.fillText(x,W/2,y);y+=lh});
  c.shadowBlur=0;c.font='600 34px '+getComputedStyle(document.body).fontFamily;c.fillStyle='rgba(255,255,255,.62)';c.fillText(q.by,W/2,y+22);
  return cv;
};
A.qtShare=async function(){
  if(!N||N.sharing)return;const n=N;n.sharing=true;F.play('pick');
  try{
    const cv=await U.quotePicture(n.q),url=cv.toDataURL('image/png'),fs=HS.native&&HS.native.native()?HS.native.plugin('Filesystem'):null,sh=fs&&HS.native.plugin('Share');
    if(fs&&sh){const r=await fs.writeFile({path:'habit-sync-quote.png',data:url.split(',')[1],directory:'CACHE'});await sh.share({title:'Quote',files:[r.uri],dialogTitle:'Share or set as wallpaper'})}
    else{const a=document.createElement('a');a.href=url;a.download='habit-sync-quote.png';document.body.appendChild(a);a.click();a.remove()}
  }catch(e){}   /* closing the share sheet lands here too */
  n.sharing=false;
};
/* once a day, when nothing else is open */
U.quoteMorning=function(){
  if(N||!E.quoteDue()||U.sh||U.tab!=='home'||document.hidden)return false;
  const o=document.getElementById('ov');if(o&&o.classList.contains('on'))return false;
  U.quoteScene(null,true);return true;
};
document.addEventListener('visibilitychange',()=>{if(document.hidden){if(N){cancelAnimationFrame(N.raf);N.raf=0}}else{if(N&&N.t0)roll();setTimeout(()=>{try{U.quoteMorning()}catch(e){}},900)}});
window.addEventListener('resize',()=>{if(N){size();if(N.still)frame(performance.now())}});
document.addEventListener('keydown',e=>{if(N&&e.key==='Escape')close()});
setTimeout(()=>{try{U.quoteMorning()}catch(e){}},1400);
})();
