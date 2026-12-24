/* knight.js: the hunter on the page. Since version 0.19 he is alive: one 3D figure with real cloth and recorded human moves (h3-*.js, tools/hunter) that lives in a thread
   of his own and moves with the owner's day: he trains while a session runs, sits by the fire on rest and pain days, drinks when water is logged, looks at his watch when
   a meal is late, sleeps at night, and wears the gear. There is one canvas for the whole app; it is carried from Today to his own page and into the quote scene.
   He is drawn only while the app is being touched: after ten quiet seconds, under a sheet and in the background he stands still and nothing runs (e2e counts his pictures).
   The flames, the wind and the sparks around him are in the same picture (0.20), so they move by his clock and rest with him.
   Phones without 3D graphics, and the widgets, get the same hunter as a still picture (knight-data.js). */
(function(){
'use strict';
const HS=window.HS=window.HS||{};
const K=HS.knight={},D0=HS.knightData;
const img=u=>new Promise(r=>{const i=new Image();i.onload=()=>r(i);i.onerror=()=>r(null);i.src=u});
const E=()=>HS.E,U=()=>HS.ui;

/* ---------------- the still ---------------- */
let front=null;
K.eyes=function(x,P,W,eye,k){
  x.save();x.globalCompositeOperation='lighter';
  P.forEach((p,n)=>{const s=n?1:-1,R=W*.05,g=x.createRadialGradient(p[0],p[1],0,p[0],p[1],R),w=W*.0165,h=W*.0098*(k<1?.5:1);
    g.addColorStop(0,'rgba('+eye+','+.8*k+')');g.addColorStop(1,'rgba('+eye+',0)');x.fillStyle=g;x.fillRect(p[0]-R,p[1]-R,R*2,R*2);
    x.fillStyle='rgba(255,255,255,'+k+')';x.beginPath();x.moveTo(p[0]-s*w,p[1]+h*.7);x.quadraticCurveTo(p[0],p[1]-h*.9,p[0]+s*w,p[1]-h*1.5);x.quadraticCurveTo(p[0]+s*w*.4,p[1]+h*1.3,p[0]-s*w,p[1]+h*.7);x.fill()});
  x.restore();
};
const css=()=>{const s=getComputedStyle(document.documentElement),g=k=>s.getPropertyValue(k).trim();return{c:g('--glr')||'53,224,255',a:g('--acr')||'139,92,255',g:g('--glow')||'#35e0ff'}};
const tone=function(){const eq=E().S().equip||{},C=css(),h=(HS.EYE_COLOR||{})[eq.eyes],plain=!h||eq.eyes===(HS.EQUIP_DEFAULT||{}).eyes;return{c:C.c,a:C.a,g:C.g,eye:plain?null:HS.brand.rgb(h)}};
/* the body, the light of the realm on it, the eyes */
function view(T,asleep){
  const W=D0.w,H=D0.h,cv=document.createElement('canvas');cv.width=W;cv.height=H;const x=cv.getContext('2d'),t=document.createElement('canvas');t.width=W;t.height=H;const z=t.getContext('2d');
  z.drawImage(front[1],0,0,W,H);z.globalCompositeOperation='source-in';z.fillStyle='rgb('+T.c+')';z.fillRect(0,0,W,H);
  x.drawImage(front[0],0,0,W,H);x.globalCompositeOperation='lighter';x.drawImage(t,0,0);if(!asleep)K.eyes(x,D0.eyes.map(p=>[p[0]*W,p[1]*H]),W,T.eye||T.c,1);
  return cv;
}
K.still=()=>view(tone(),false);
/* for the widgets: the still in two parts, the body with the light of the realm and the eyes that carry the mood */
K.ASPECT=D0?D0.w/D0.h:1;K.EYE_Y=D0?(D0.eyes[0][1]+D0.eyes[1][1])/2:.16;K.can=()=>!!front;
K.draw=function(c,w,h,part,mood,th,cut){
  if(part==='body'){
    const t=document.createElement('canvas');t.width=D0.w;t.height=D0.h;const z=t.getContext('2d');z.drawImage(front[1],0,0);z.globalCompositeOperation='source-in';z.fillStyle='rgb('+th.glow+')';z.fillRect(0,0,D0.w,D0.h);
    /* small and on dark glass: a little more light on him than on the screen */
    const dim=mood==='sleep'||mood==='cold';c.save();c.imageSmoothingEnabled=true;c.imageSmoothingQuality='high';c.drawImage(front[0],0,0,w,h);c.globalCompositeOperation='lighter';
    [[front[0],dim?.35:.95],[t,dim?.6:1],[t,dim?0:.25]].forEach(q=>{if(q[1]){c.globalAlpha=q[1];c.drawImage(q[0],0,0,w,h)}});c.globalAlpha=1;
    if(cut){c.globalCompositeOperation='destination-in';const g=c.createLinearGradient(0,cut*.7,0,cut*.99);g.addColorStop(0,'#000');g.addColorStop(1,'rgba(0,0,0,0)');c.fillStyle=g;c.fillRect(0,0,w,h)}
    c.restore();return;
  }
  const P=D0.eyes.map(p=>[p[0]*w,p[1]*h]),k=HS.brand.MOODS[mood]||HS.brand.MOODS.calm;
  if(/^(open|bright|fierce)$/.test(k.eyes))K.eyes(c,P,w*1.12,mood==='calm'?th.glow:k.glow,1);else HS.brand.eyes(c,(P[0][0]+P[1][0])/2,P[0][1],w*.027,mood,{});
};

/* ---------------- his thread ---------------- */
let wk=null,cv=null,state='off',tries=0,sent={},el=null,ids=0,waits={},ro=null,arrived=false,bootAt=0;
K.on=()=>state==='on';K.live=()=>state==='on'&&!!cv&&cv.isConnected;
const calm=()=>U().calm&&U().calm(),post=(m,t)=>{if(wk)wk.postMessage(m,t||[])};
/* the model lies beside the page, like the big food table, and comes when the page has a quiet moment */
let model=null;
const load=()=>model||(model=new Promise(res=>{if(HS.hunterMesh)return res(HS.hunterMesh);const s=document.createElement('script');s.src=document.querySelector('script[src^="js/"]')?'js/hunter-mesh.js':'hunter-mesh.js';s.async=true;s.onload=()=>res(HS.hunterMesh||null);s.onerror=()=>{s.remove();model=null;res(null)};document.head.appendChild(s)}));
const able=()=>!HS.no3d&&typeof Worker==='function'&&typeof DecompressionStream==='function'&&window.HTMLCanvasElement&&HTMLCanvasElement.prototype.transferControlToOffscreen;
function drop(){if(wk){try{wk.terminate()}catch(e){}wk=null}if(cv){cv.remove();cv=null}sent={};Object.keys(waits).forEach(k=>{waits[k](null);delete waits[k]});if(el)el.classList.remove('live')}
function start(){
  if(state!=='off'||!able())return;state='loading';
  load().then(D=>{
    if(!D){state='off';return}
    const src=[H3Mesh,Cloth,HunterEngine,H3Acts,H3Worker].map(String).join('\n')+'\nH3Worker();',url=URL.createObjectURL(new Blob([src],{type:'text/javascript'}));
    cv=document.createElement('canvas');cv.className='kcv';cv.setAttribute('aria-hidden','true');
    try{wk=new Worker(url);const off=cv.transferControlToOffscreen();wk.onmessage=hear;wk.onerror=()=>gone();post(Object.assign({k:'init',cv:off,D:D,soft:!!HS.soft3d},pace()),[off])}catch(e){drop();state='none'}
    setTimeout(()=>URL.revokeObjectURL(url),4000);
  });
}
/* no 3D graphics, far too slow, or his thread broke: the still stands in, with the air of the page around it */
const gone=()=>{drop();state='none';document.querySelectorAll('.avl.kn').forEach(h=>{h.outerHTML=K.html(h.dataset.at)});K.mount()};
/* how sharp this phone can draw him without stumbling, kept for three days */
const QKEY='habitsync.heroq',pace=()=>{try{const o=JSON.parse(localStorage.getItem(QKEY)||'null');return o&&o.q>=.5&&o.q<=1&&Date.now()-o.t<2592e5&&Date.now()>=o.t?{q:o.q,half:!!o.half}:{}}catch(e){return{}}};
function hear(e){
  const m=e.data;
  if(m.k==='ready'){state='on';bootAt=performance.now();K.mount()}
  else if(m.k==='none'||m.k==='slow')gone();
  else if(m.k==='q'){try{localStorage.setItem(QKEY,JSON.stringify({q:+m.q.toFixed(3),half:m.half,t:Date.now()}))}catch(x){}}
  else if(m.k==='lost'){drop();state='off';if(el)still(el,true);if(++tries<4)setTimeout(()=>K.mount(),1200)}   /* the phone took the graphics away (long in the background): a new start */
  else if(m.k==='first'){if(el)el.classList.add('live');if(!arrived){arrived=true;K.hi()}}
  else if(m.k==='poster'){const r=new FileReader();r.onload=()=>{last={k:m.key,u:r.result};try{localStorage.setItem(PKEY,JSON.stringify(last))}catch(x){}};r.readAsDataURL(m.b)}
  else if(m.k==='snap'||m.k==='stat'){const f=waits[m.id];delete waits[m.id];if(f)f(m.k==='snap'?m.b||null:m)}
}
const ask=m=>new Promise(r=>{if(!K.on())return r(null);const id=++ids;waits[id]=r;post(Object.assign(m,{id:id}));setTimeout(()=>{if(waits[id]){delete waits[id];r(null)}},6000)});
/* only what changed is sent */
function tell(o){const m={k:'set'};let any=false;for(const k in o){const j=JSON.stringify(o[k]);if(sent[k]!==j){sent[k]=j;m[k]=o[k];any=true}}if(any)post(m);return any}

/* ---------------- what he wears, what he does ---------------- */
const lin=(c,k)=>c.map(v=>Math.pow(v/255,2.2)*k);
/* scarf and lining: the second colour of the realm, dark. A dark gold would look like mud, so there the first colour takes its place */
const cloth=(a,c,top)=>{const q=a[0]>a[2]*1.6&&a[1]>a[0]*.62&&a[1]>a[2]*1.5?c:a,l=lin(q,1),m=Math.max(l[0],l[1],l[2])||1;return l.map(v=>v/m*top)};
K.gear=function(){const q=E().S().equip||{},f=(s,d)=>String(q[s]||d).split('_')[1];const b=f('body','body_robe');return{hood:f('hood','hood_plain'),body:b,weapon:f('weapon','wpn_none'),pet:f('pet','pet_none')}};
K.colours=function(){const T=tone(),n=s=>s.split(',').map(Number),c=n(T.c),a=n(T.a),e=T.eye?n(T.eye):c.map(v=>v+(255-v)*.45);
  return{g:c.map(v=>v/255),g2:a.map(v=>v/255*.92),eye:e.map(v=>Math.min(1,v/255*1.05)),sc:cloth(a,c,.105),lin:cloth(a,c,.13)}};
K.act=function(){
  const X=E(),d=X.day(),m=X.mood().key,go=X.goingNow&&X.goingNow();
  if(m==='sleep')return'sleep';
  if(go){const s=/push/i.test(go.s)?'push':/pull/i.test(go.s)?'pull':/leg/i.test(go.s)?'legs':null;if(s)return s}
  if(d.workout==='pain'||d.workout==='pass'||(X.planFor()==='Rest'&&!d.sess))return'fire';
  if(X.fatigued())return'cold';
  return m==='risk'?'guard':m==='cold'?'cold':m==='lit'||d.spark?'lit':'stand';
};
/* the thing he does when Today comes into view, once for each reason and day */
const HI={hungry:'watch',thirsty:'empty',lift:'bend'};let hiDone='';
K.hi=function(o){
  if(!K.live()||calm()||place()!=='home')return;const k=E().dkey()+E().mood().key,s=o||HI[E().mood().key];
  if(o){K.once(o);return}if(!s||hiDone===k)return;hiDone=k;setTimeout(()=>{if(K.live()&&place()==='home'&&!document.body.classList.contains('lock'))K.once(s)},1500);
};
K.once=(s,o)=>{if(K.live())post({k:'once',s:s,o:o})};
K.look=(x,y,s)=>{if(K.live())post({k:'look',x:x,y:y,s:s})};
K.turn=(d,v)=>{if(K.live())post({k:'turn',d:d,v:v})};
K.stat=()=>ask({k:'stat'});
/* for a picture of him: wait until he stands there whole (under a second on a phone); where that takes longer than two and a half he finishes unseen */
K.composed=async function(){const t=Date.now();while(Date.now()-t<8000){const s=await K.stat();if(!s||s.dis===0&&!s.wait&&/^(stand|lit)$/.test(s.act))return;if(Date.now()-t>2500)post({k:'whole'});await new Promise(r=>setTimeout(r,100))}};
/* a big picture of him, as he stands now */
K.snap=(w,h,v)=>ask({k:'snap',w:w,h:h,view:v});
/* what the owner logs reaches him */
const DO={drink:'drink',meal:'absorb',power:'slash',stretch:'roll',nod:'nod',hop:'hop',raise:'raise'};
K.does=k=>{if(!K.live()||!DO[k])return false;K.once(DO[k]);return true};

/* ---------------- on the screen ---------------- */
const PKEY='habitsync.hero',place=()=>el&&el.isConnected?el.dataset.at:'';
let last=null;try{last=JSON.parse(localStorage.getItem(PKEY)||'null')}catch(e){}
const flat=()=>state==='none'||!able();   /* no 3D on this phone: the air is made of pictures of the page */
const aura=()=>{const a=(E().S().equip||{}).aura;return!!a&&a!=='aura_none'};
K.html=function(at){
  const eq=E().S().equip||{},a=K.act(),quiet=!flat()||a==='sleep'||a==='fire'||at==='scene';
  return '<span class="avl kn a-'+a+(aura()?' hot '+eq.aura:'')+'" data-at="'+(at||'home')+'">'+(at==='scene'?'':'<span class="kfx">'+(quiet?'':'<i class="lw"></i><i class="lw w2"></i><i class="lring"></i><i class="lsp"></i><i class="lsp s2"></i><span class="kf"></span><span class="kf f2"></span>')+'</span>')+'<span class="kst"><span class="kv"></span></span></span>';
};
const pkey=()=>[K.act(),JSON.stringify(K.gear()),JSON.stringify(K.colours()),HS.VERSION].join('|');
/* until he moves: the last picture of him if he still looks like that, else the still from the file */
function still(h,now){
  const V=h.querySelector('.kv');if(!V||V.firstChild||h.classList.contains('live'))return;const at=h.dataset.at;
  if(at==='home'&&last&&last.k===pkey()){const i=new Image();i.alt='';i.src=last.u;i.className='kp';V.replaceChildren(i);return}
  if(!front)return;const put=()=>{if(!V.isConnected||h.classList.contains('live')||V.firstChild)return;const c=view(tone(),K.act()==='sleep');c.className='ks';const v=at==='scene'&&K.frame||{k:1,y:0},hh=D0.fit[0]/v.k,mid=.5+(D0.fit[1]-.5+v.y/26.42)/v.k;c.style.height=(hh*100).toFixed(2)+'%';c.style.top=((mid-hh/2)*100).toFixed(2)+'%';V.replaceChildren(c);const u=U();if(u.play)u.play(c,[{opacity:0},{opacity:1}],420)};
  /* he is on his way: the still only stands in when that takes long or never happens */
  if(!now&&able()&&state!=='none')setTimeout(put,at==='scene'?250:1300);else put();
}
function flames(h){
  if(h.dataset.f===tone().c)return;h.dataset.f=tone().c;h.querySelectorAll('.kf').forEach((f,g)=>{const q=document.createElement('canvas');q.width=260;q.height=230;const T=tone();HS.widgetArt.flames(q.getContext('2d'),260,230,g,{c:T.g,glow:T.c});f.replaceChildren(q)});
}
/* he moves only while he is seen and the app is in use */
function flow(){
  if(!K.on())return;const b=document.body.classList,vis=!!cv&&cv.isConnected&&!document.hidden,sc=place()==='scene';
  const quiet=b.contains('lock')&&!sc?2:b.contains('holdstill')?1:0,c=!!calm();   /* a sheet covers him: he stops quickly. A quiet screen: he comes to rest */
  tell({run:vis,hush:quiet,calm:c});
}
function fit(){
  if(!K.live())return;const s=cv.parentNode,w=s.clientWidth,h=s.clientHeight;if(!w||!h)return;
  /* while he moves two dots to a point are enough for the eye, and never more than a small graphics chip fills in time; standing still he gets them all */
  const r=window.devicePixelRatio||1,f=(d,most)=>{const k=Math.min(d,Math.sqrt(most/(w*h)));return[Math.round(w*k),Math.round(h*k)]},a=f(Math.min(r,2),9e5),b=f(Math.min(r,2.5),1.25e6);
  tell({w:a[0],h:a[1],fw:b[0],fh:b[1]});
}
K.frame=null;   /* the quote scene frames him itself: {k, y} */
/* called after every drawing of a screen that holds him; does nothing when he already stands there as he should */
K.mount=function(){
  const h=(U().scene&&document.querySelector('#qt .avl.kn'))||document.querySelector('#screen .avl.kn');el=h;
  if(!h){flow();return}
  flames(h);still(h);
  if(state==='off'){if(h.dataset.at==='scene')start();else (window.requestIdleCallback||(f=>setTimeout(f,200)))(()=>start(),{timeout:900});return}
  if(!K.on())return;
  const st=h.querySelector('.kst'),moved=cv.parentNode!==st;
  if(moved){st.appendChild(cv);if(ro)ro.disconnect();ro=typeof ResizeObserver==='function'?new ResizeObserver(fit):null;if(ro)ro.observe(st);if(arrived)h.classList.add('live')}
  const at=h.dataset.at,act=at==='home'?K.act():K.act()==='lit'?'lit':'stand',first=!('act' in sent),same=first&&at==='home'&&last&&last.k===pkey();
  const o={gear:K.gear(),col:K.colours(),view:at==='scene'&&K.frame?K.frame:{k:1,y:0},air:{at:at==='scene'?'scene':'home',hot:aura()},act:act};
  o.poster=at!=='home'||last&&last.k===pkey()?null:pkey();   /* his picture for the next start, taken when he comes to rest on Today */
  if(first){tell(Object.assign(o,same?{shown:1}:{}));delete sent.shown}else tell(o);
  if(!ro)fit();   /* the observer measures him once the page is laid out: asking here would make the phone lay it out twice */
  flow();if(moved&&at==='home'&&arrived)K.hi();
};
K.ready=D0?Promise.all([img(D0.body),img(D0.rim)]).then(l=>{if(l[0]&&l[1]){front=l;if(HS.ui&&document.querySelector('.avl.kn'))K.mount()}return!!front}):Promise.resolve(false);
if(typeof MutationObserver==='function'&&document.body)new MutationObserver(flow).observe(document.body,{attributes:true,attributeFilter:['class']});
document.addEventListener('visibilitychange',()=>{flow();if(!document.hidden&&state==='off')K.mount()});
/* he looks at the finger */
document.addEventListener('pointerdown',e=>{
  if(!K.live())return;const r=cv.getBoundingClientRect();if(!r.height)return;const x=(e.clientX-r.left-r.width/2)/Math.max(140,r.width*.5),y=(e.clientY-r.top-r.height*.2)/(window.innerHeight*.62);K.look(x*.95,y*.75,1.5);
},{passive:true,capture:true});
/* on his own page the finger turns him: a short tap still opens the quote */
let g=null,swallow=0;
document.addEventListener('pointerdown',e=>{const h=e.target.closest&&e.target.closest('.hn-hero');if(h&&K.live())g={x:e.clientX,y:e.clientY,l:e.clientX,t:e.timeStamp,v:0,on:false,w:Math.max(200,h.clientWidth)}},{passive:true,capture:true});
document.addEventListener('pointermove',e=>{if(!g)return;if(!g.on){if(Math.abs(e.clientX-g.x)<7)return;if(Math.abs(e.clientY-g.y)>Math.abs(e.clientX-g.x)*1.4){g=null;return}g.on=true}
  const d=(e.clientX-g.l)/g.w*3.6,q=(e.timeStamp-g.t)/1000;if(q>0)g.v=g.v*.6+d/q*.4;g.l=e.clientX;g.t=e.timeStamp;K.turn(d)},{passive:true,capture:true});
const up=e=>{if(!g)return;const q=g;g=null;if(q.on){K.turn(0,e.timeStamp-q.t>90?0:q.v);swallow=e.timeStamp+350}};
document.addEventListener('pointerup',up,{passive:true,capture:true});document.addEventListener('pointercancel',up,{passive:true,capture:true});
document.addEventListener('click',e=>{if(swallow>e.timeStamp&&e.target.closest&&e.target.closest('.hn-hero')){swallow=0;e.preventDefault();e.stopPropagation()}},true);
K._=()=>({state:state,cv:cv,sent:sent,wk:wk,drop:drop});
})();
