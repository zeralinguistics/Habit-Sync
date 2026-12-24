/* knight.js: the 3D hunter who stands on Today (since version 0.15). He is the figure of the quote scene. Since 0.18 he breathes instead of turning: eleven
   front views from breathed out to breathed in (knight-idle.js, tools/brand/build-idle.js) lie on each other as finished pictures and only fade, so his chest
   fills, his shoulders rise and his coat stirs, and the app itself has nothing to do (no frame loop; the e2e check of a resting screen holds here too). The turn,
   which ghosted the sword when views ten degrees apart crossfaded, stays in the quote scene (council round, Kaito). Without knight-idle.js the turning views of
   hero3d.js are used as before. The light in his eyes and the light that runs down the blade follow him sideways. The front view is in
   knight-data.js and stands there at once; the other views come from hero3d.js when the phone has a quiet moment. His gear is on the Hunter page (avatar.js);
   what shows here of it is the colour of the eyes and the strength of the flames. */
(function(){
'use strict';
const HS=window.HS=window.HS||{};
const K=HS.knight={};
const D0=HS.knightData,N=5,SMP=78;   /* views to each side of the middle one, samples of one breath (or turn) there and back; its length is in v15.css and v18.css */
const kf=(name,fn)=>{let s='@keyframes '+name+'{';for(let i=0;i<=SMP;i++)s+=(i/SMP*100).toFixed(2)+'%{'+fn(N+N*Math.sin(i/SMP*Math.PI*2))+'}';return s+'}'};
/* how much of view j shows when he stands at p (0 to 2N): it fades in over the one before, stays while the next fades in over it, then goes. Something solid always lies below, so he never turns glassy */
K.weight=(j,p)=>p<=j-1&&j>0?0:p<j?p-(j-1):p<=j+1?1:Math.max(0,1-(p-j-1)*2);

/* ---------------- the pictures ---------------- */
let data=null;
/* the big file with all views: the quote scene uses it too */
K.data=function(){
  if(HS.hero3d)return Promise.resolve(HS.hero3d);if(data)return data;
  return data=new Promise(res=>{
    const s=document.createElement('script');s.src=document.querySelector('script[src^="js/"]')?'js/hero3d.js':'hero3d.js';s.async=true;
    s.onload=()=>res(HS.hero3d||null);s.onerror=()=>{s.remove();data=null;res(null)};document.head.appendChild(s);
  });
};
const img=u=>new Promise(r=>{const i=new Image();i.onload=()=>r(i);i.onerror=()=>r(null);i.src=u});
/* the breathing views (0.18), loaded the same way when the phone has a quiet moment */
let idle=null;
K.idle=function(){
  if(HS.knightIdle)return Promise.resolve(HS.knightIdle);if(idle)return idle;
  return idle=new Promise(res=>{
    const s=document.createElement('script');s.src=document.querySelector('script[src^="js/"]')?'js/knight-idle.js':'knight-idle.js';s.async=true;
    s.onload=()=>res(HS.knightIdle||null);s.onerror=()=>{s.remove();idle=null;res(null)};document.head.appendChild(s);
  });
};
/* one view: the shaded figure, the rim light in the realm's colour, the eyes */
function view(b,r,e,W,H,c,eye,asleep){
  const cv=document.createElement('canvas');cv.width=W;cv.height=H;const x=cv.getContext('2d'),t=document.createElement('canvas');t.width=W;t.height=H;const z=t.getContext('2d');
  z.drawImage(r,0,0,W,H);z.globalCompositeOperation='source-in';z.fillStyle='rgb('+c+')';z.fillRect(0,0,W,H);
  x.drawImage(b,0,0,W,H);x.globalCompositeOperation='lighter';x.drawImage(t,0,0);if(!asleep)x.drawImage(t,0,0);
  K.eyes(x,e.map(p=>[p[0]*W,p[1]*H]),W,eye,asleep?.22:1);
  return cv;
}
K.eyes=function(x,P,W,eye,k){
  x.save();x.globalCompositeOperation='lighter';
  P.forEach((p,n)=>{const s=n?1:-1,R=W*.06,g=x.createRadialGradient(p[0],p[1],0,p[0],p[1],R),w=W*.0225,h=W*.0112*(k<1?.5:1);
    g.addColorStop(0,'rgba('+eye+','+.8*k+')');g.addColorStop(1,'rgba('+eye+',0)');x.fillStyle=g;x.fillRect(p[0]-R,p[1]-R,R*2,R*2);
    x.fillStyle='rgba(255,255,255,'+k+')';x.beginPath();x.moveTo(p[0]-s*w,p[1]+h*.7);x.quadraticCurveTo(p[0],p[1]-h*.9,p[0]+s*w,p[1]-h*1.5);x.quadraticCurveTo(p[0]+s*w*.4,p[1]+h*1.3,p[0]-s*w,p[1]+h*.7);x.fill()});
  x.restore();
};
const css=()=>{const s=getComputedStyle(document.documentElement);return{c:s.getPropertyValue('--glr').trim()||'58,168,255',g:s.getPropertyValue('--glow').trim()||'#3aa8ff'}};
let front=null,own={},job=0,shown=false;
const tone=function(){const eq=HS.E.S().equip||{},C=css(),h=(HS.EYE_COLOR||{})[eq.eyes],plain=!h||eq.eyes===(HS.EQUIP_DEFAULT||{}).eyes,asleep=HS.E.mood().key==='sleep';
  return{c:C.c,g:C.g,eye:plain?C.c:HS.brand.rgb(h),asleep:asleep,key:[C.c,plain?'':h,asleep?1:0].join('|')}};

/* for the widgets: the front view in two parts, the body with the rim light of the realm and the eyes that carry the mood */
K.ASPECT=D0?D0.w/D0.h:1;K.EYE_Y=D0?(D0.eyes[0][1]+D0.eyes[1][1])/2:.16;K.can=()=>!!front;
K.draw=function(c,w,h,part,mood,th,cut){
  if(part==='body'){
    const t=document.createElement('canvas');t.width=D0.w;t.height=D0.h;const z=t.getContext('2d');z.drawImage(front[1],0,0);z.globalCompositeOperation='source-in';z.fillStyle='rgb('+th.glow+')';z.fillRect(0,0,D0.w,D0.h);
    c.save();c.imageSmoothingQuality='high';c.drawImage(front[0],0,0,w,h);c.globalCompositeOperation='lighter';const n=mood==='sleep'||mood==='cold'?1:3;for(let i=0;i<n;i++)c.drawImage(t,0,0,w,h);
    if(cut){c.globalCompositeOperation='destination-in';const g=c.createLinearGradient(0,cut*.7,0,cut*.99);g.addColorStop(0,'#000');g.addColorStop(1,'rgba(0,0,0,0)');c.fillStyle=g;c.fillRect(0,0,w,h)}
    c.restore();return;
  }
  const P=D0.eyes.map(p=>[p[0]*w,p[1]*h]),k=HS.brand.MOODS[mood]||HS.brand.MOODS.calm;
  if(/^(open|bright|fierce)$/.test(k.eyes))K.eyes(c,P,w*1.25,mood==='calm'?th.glow:k.glow,1);else HS.brand.eyes(c,w/2,P[0][1],w*.05,mood,{});
};

/* ---------------- on the screen ---------------- */
K.html=function(){
  const eq=HS.E.S().equip||{},still=HS.E.mood().key==='sleep';
  return '<span class="avl kn'+(still?' m-tired':'')+(eq.aura&&eq.aura!=='aura_none'?' hot':'')+'">'+(still?'':'<i class="lw"></i><i class="lw w2"></i><i class="lring"></i><i class="lsp"></i><i class="lsp s2"></i>')
    +'<span class="kf"></span><span class="kf f2"></span><span class="avb"><span class="kb"><span class="kv"></span>'+(still?'':'<span class="kx"><i class="kg" style="--ey:'+tone().eye+'"></i></span><span class="ky"><i class="kl"><u></u></i></span>')+'</span></span></span>';
};
function style(D){
  const src=D===HS.knightIdle?'idle':'turn';let s=document.getElementById('knCss');if(s&&s.dataset.src===src)return;if(s)s.remove();s=document.createElement('style');s.id='knCss';s.dataset.src=src;
  const m=(D.body.length-1)/2,at=(f,p)=>{const i=Math.floor(p),j=Math.min(2*N,i+1),a=p-i;return f(m-N+i)*(1-a)+f(m-N+j)*a},ex=i=>(D.eyes[i][0][0]+D.eyes[i][1][0])/2,bx=i=>(D.blade[i][0][0]+D.blade[i][1][0])/2;
  let t='';for(let j=0;j<=2*N;j++)t+=kf('kv'+j,p=>'opacity:'+K.weight(j,p).toFixed(3))+'.kn .kv .v'+j+'{animation-name:kv'+j+'}';
  const ey=i=>(D.eyes[i][0][1]+D.eyes[i][1][1])/2;
  t+=kf('kvx',p=>'transform:translate('+((at(ex,p)-ex(m))*100).toFixed(2)+'%,'+((at(ey,p)-ey(m))*100).toFixed(2)+'%)')+kf('kvy',p=>'transform:translateX('+((at(bx,p)-bx(m))*100).toFixed(2)+'%)')+'.kn.go .kx{animation-name:kvx}.kn.go .ky{animation-name:kvy}';
  s.textContent=t;document.head.appendChild(s);
}
function put(el,T){
  const V=el.querySelector('.kv'),l=own[T.key];if(!V||V.dataset.k===T.key+(l?'+':''))return;
  if(l){V.replaceChildren.apply(V,l);el.classList.add('go')}
  else if(front){const c=view(front[0],front[1],D0.eyes,D0.w,D0.h,T.c,T.eye,T.asleep);c.className='m';V.replaceChildren(c)}else return;
  V.dataset.k=T.key+(l?'+':'');
  [0,1].forEach(g=>{const f=el.querySelectorAll('.kf')[g],q=document.createElement('canvas');q.width=260;q.height=230;HS.widgetArt.flames(q.getContext('2d'),260,230,g,{c:T.g,glow:T.c});f.replaceChildren(q)});
  if(!shown){shown=true;const U=HS.ui;U.play(el.querySelector('.kb'),[{opacity:0,transform:'translateY(9%) scale(.95)'},{opacity:1,transform:'none'}],820,U.SOFT);U.play(el.querySelector('.kg'),[{opacity:0,transform:'scale(.3)'},{opacity:1,transform:'scale(2.1)',offset:.55},{opacity:.4,transform:'none'}],1500)}
}
const rest=()=>new Promise(r=>window.requestIdleCallback?requestIdleCallback(r,{timeout:900}):setTimeout(r,60));
/* the other views, one at a time between other work, never while a sheet is open or the finger is busy */
async function build(T){
  const me=++job,D=(await K.idle())||(await K.data());if(!D||me!==job)return;if(D===HS.knightIdle)document.body.classList.add('kn-breath');const m=(D.body.length-1)/2,l=[];
  for(let j=0;j<=2*N;j++){
    await rest();if(me!==job)return;const i=m-N+j,p=await Promise.all([img(D.body[i]),img(D.rim[i])]);if(me!==job||!p[0]||!p[1])return;
    const c=view(p[0],p[1],D.eyes[i],D.w,D.h,T.c,T.eye,T.asleep);c.className='v'+j+(j===N?' m':'');l.push(c);
  }
  style(D);own={};own[T.key]=l;K.mount();
}
K.ready=D0?Promise.all([img(D0.body),img(D0.rim)]).then(l=>{if(l[0]&&l[1]){front=l;K.mount()}return!!front}):Promise.resolve(false);
let asked='';
/* called after every drawing of Today; does nothing when he already stands there in the right colours */
K.mount=function(){
  const el=document.querySelector('#screen .avl.kn');if(!el||!front)return;const T=tone();put(el,T);
  if(!own[T.key]&&asked!==T.key&&!HS.ui.calm()){asked=T.key;setTimeout(()=>{build(T).catch(()=>{}).then(()=>{if(!own[T.key])asked=''})},700)}
};
})();
