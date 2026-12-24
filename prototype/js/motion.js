/* motion.js: how the app moves. Things answer in the frame they are touched, follow the finger, and keep its speed when it lets go.
   1. Press: a button goes down on touch, not after the browser has decided it was a tap.
   2. Sheets: pulled by the finger, thrown away or let go; the speed of the finger carries on.
   3. Screens: the next one comes from the side it lives on, and the hunter walks across from Today to the Hunter screen instead of being redrawn.
   4. The hunter: takes what you log. Everything is transform and opacity, so the phone's compositor does the work. Loads last. */
(function(){
'use strict';
const HS=window.HS=window.HS||{};
const E=HS.E,F=HS.fx,U=HS.ui,$=U.$,calm=U.calm;

/* a spring as an easing curve: critically damped, so it settles without wobble; z below 1 adds a little life. Older WebViews without linear() get a close curve. */
const LIN=!!(window.CSS&&CSS.supports&&CSS.supports('transition-timing-function','linear(0,1)'));
function spring(z,back){
  if(!LIN)return back;const n=28,o=[],w=2*Math.PI*(z<1?1.05:.98);
  for(let i=0;i<=n;i++){const t=i/n;let y;if(z>=1)y=1-Math.exp(-w*t)*(1+w*t);else{const wd=w*Math.sqrt(1-z*z);y=1-Math.exp(-z*w*t)*(Math.cos(wd*t)+z*w/wd*Math.sin(wd*t))}o.push((i===n?1:y).toFixed(4))}
  return 'linear('+o.join(',')+')';
}
const SOFT=spring(1,'cubic-bezier(.2,.95,.25,1)'),LIVE=spring(.62,'cubic-bezier(.3,1.5,.5,1)');
document.documentElement.style.setProperty('--soft',SOFT);document.documentElement.style.setProperty('--live',LIVE);
U.SOFT=SOFT;U.LIVE=LIVE;

/* ---------------- press ---------------- */
let pressed=null;
const up=()=>{if(pressed){const p=pressed;pressed=null;setTimeout(()=>p.classList.remove('press'),50)}};
document.addEventListener('pointerdown',e=>{const b=e.target.closest&&e.target.closest('button,a,[data-a]');if(!b||b.id==='scrim'||b.id==='ov'||b.disabled)return;if(pressed)pressed.classList.remove('press');pressed=b;b.classList.add('press')},{passive:true});
['pointerup','pointercancel'].forEach(n=>document.addEventListener(n,up,{passive:true}));

/* ---------------- sheets follow the finger ---------------- */
const sheet=$('#sheet'),scrim=$('#scrim'),body=$('#shBody');
let g=null;
/* the finger may pull from the header at any time, and from the content once it is at its top */
function canPull(t){
  if(!t||t.closest('input,textarea,select,.dk,[data-nodrag]'))return false;
  if(t.closest('.shh'))return true;
  for(let n=t;n&&n!==sheet;n=n.parentElement)if(n.scrollHeight>n.clientHeight+1&&n.scrollTop>0){const o=getComputedStyle(n).overflowY;if(o==='auto'||o==='scroll')return false}
  return true;
}
function start(x,y,t,at){if(!sheet.classList.contains('on')||!canPull(t))return;g={x:x,y:y,t0:at,on:false,dy:0,h:sheet.offsetHeight,pts:[[at,y]]}}
function move(x,y,at){
  if(!g)return false;const dx=x-g.x,dy=y-g.y;
  if(!g.on){if(Math.abs(dx)<7&&Math.abs(dy)<7)return false;if(dy<=0||Math.abs(dx)>dy){g=null;return false}g.on=true;g.y=y;sheet.classList.add('drag');up()}
  const d=y-g.y;g.dy=d>0?d:-Math.pow(-d,.6);g.pts.push([at,y]);if(g.pts.length>6)g.pts.shift();
  sheet.style.transform='translateY('+g.dy.toFixed(1)+'px)';scrim.style.opacity=Math.max(0,1-Math.max(0,g.dy)/g.h).toFixed(3);return true;
}
function end(at,cancel){
  if(!g)return;const q=g;g=null;if(!q.on)return;
  const a=q.pts[0],b=q.pts[q.pts.length-1],v=b[0]>a[0]&&at-b[0]<80?(b[1]-a[1])/(b[0]-a[0]):0;   /* px per ms, over the last few moves */
  sheet.classList.remove('drag');sheet._mv=1;setTimeout(()=>{sheet._mv=0},60);   /* the click that ends a pull is not a tap */
  if(!cancel&&(v>.5||q.dy>q.h*.36&&v>-.2)){
    const left=q.h-q.dy,ms=Math.round(Math.max(130,Math.min(300,left/Math.max(.9,v)*1.25)));
    sheet.style.transition='transform '+ms+'ms cubic-bezier(.25,.5,.6,1),visibility 0s linear '+ms+'ms';scrim.style.transition='opacity '+ms+'ms linear';
    F.vib(6);U.act.close();sheet.style.transform='';scrim.style.opacity='';
    setTimeout(()=>{sheet.style.transition='';scrim.style.transition=''},ms+20);
  }else{const f=q.dy;sheet.style.transform='';scrim.style.opacity='';U.play(sheet,[{transform:'translateY('+f+'px)'},{transform:'none'}],420,SOFT)}
}
sheet.addEventListener('touchstart',e=>{if(e.touches.length===1){const t=e.touches[0];start(t.clientX,t.clientY,e.target,e.timeStamp)}else g=null},{passive:true});
sheet.addEventListener('touchmove',e=>{const t=e.touches[0];if(move(t.clientX,t.clientY,e.timeStamp)&&e.cancelable)e.preventDefault()},{passive:false});
sheet.addEventListener('touchend',e=>end(e.timeStamp),{passive:true});sheet.addEventListener('touchcancel',e=>end(e.timeStamp,true),{passive:true});
sheet.addEventListener('click',e=>{if(sheet._mv){e.preventDefault();e.stopPropagation()}},true);

/* ---------------- screens ---------------- */
/* the direction is the dock's; the Hunter opens from the hunter on Today, Settings lies left of it (it is behind the name) */
const POS={forge:-1,home:0,armory:.5,health:1,path:3,stats:4};
let dir=0,from=null;
const heroOf=()=>document.querySelector('#screen .avl');
U.leave=function(to){
  dir=Math.sign((POS[to]||0)-(POS[U.tab]||0));from=null;
  if(calm()||!((U.tab==='home'&&to==='armory')||(U.tab==='armory'&&to==='home')))return;
  const h=heroOf();if(h){const r=h.getBoundingClientRect();if(r.height>40)from={x:r.left+r.width/2,y:r.top+r.height/2,h:r.height}}
};
U.enter=function(){
  const sc=$('#screen'),d=dir;dir=0;
  if(!d){U.play(sc,[{opacity:0,transform:'translateY(10px)'},{opacity:1,transform:'none'}],260,SOFT);return}
  const h=from&&heroOf(),f=from;from=null;
  if(h){
    /* the same hunter: it glides from where it stood to where it stands now, while the rest arrives around it */
    const r=h.getBoundingClientRect();
    if(r.height>40){
      U.play(h,[{transform:'translate('+(f.x-r.left-r.width/2).toFixed(1)+'px,'+(f.y-r.top-r.height/2).toFixed(1)+'px) scale('+(f.h/r.height).toFixed(4)+')'},{transform:'none'}],460,SOFT);
      let n=h;while(n&&n.parentElement&&n.parentElement!==sc){Array.from(n.parentElement.children).forEach(c=>{if(c!==n)U.play(c,[{opacity:0,transform:'translateX('+d*26+'px)'},{opacity:1,transform:'none'}],340,SOFT)});n=n.parentElement}
      return;
    }
  }
  U.play(sc,[{opacity:0,transform:'translateX('+d*34+'px)'},{opacity:1,transform:'none'}],340,SOFT);
};

/* ---------------- the hunter takes what you log ---------------- */
const HOP=[{transform:'none'},{transform:'scale(1.05,.93)',offset:.14},{transform:'translateY(-24px) scale(.97,1.05)',offset:.42},{transform:'translateY(0) scale(1.04,.95)',offset:.72},{transform:'none'}];
const MV={hop:[HOP,560],nod:[[{transform:'none'},{transform:'translateY(5px) scale(1.02,.97)',offset:.3},{transform:'translateY(-3px)',offset:.62},{transform:'none'}],460],
  gulp:[[{transform:'none'},{transform:'scale(.98,1.035)',offset:.3},{transform:'scale(1.03,.98)',offset:.6},{transform:'none'}],520],
  power:[[{transform:'none'},{transform:'scale(1.05,.94)',offset:.25},{transform:'scale(1.1)',offset:.55},{transform:'none'}],820],
  stretch:[[{transform:'none'},{transform:'scale(.96,1.06)',offset:.45},{transform:'none'}],900]};
U.hero=function(k,does){if(HS.knight&&HS.knight.does(does||k))return;const h=document.querySelector('.td-hero .avl'),m=MV[k]||MV.hop;if(h)U.play(h,m[0],m[1],'cubic-bezier(.3,.1,.3,1)')};
/* a light travels in an arc from a to b */
function orb(a,b,col,done){
  if(calm()){done&&done();return}
  const o=document.createElement('i');o.className='lorb';o.innerHTML='<u></u>';o.style.setProperty('--c',col);document.body.appendChild(o);const u=o.firstChild,ms=520;
  u.animate([{transform:'translateY('+a.y+'px) scale(.5)',opacity:0},{opacity:1,offset:.2},{transform:'translateY('+b.y+'px) scale(1)',opacity:1}],{duration:ms,easing:'cubic-bezier(.45,-.25,.75,.6)',fill:'both'});
  const w=o.animate([{transform:'translateX('+a.x+'px)'},{transform:'translateX('+b.x+'px)'}],{duration:ms,easing:'cubic-bezier(.3,.6,.7,1)',fill:'both'});
  const fin=()=>{if(!o.isConnected)return;o.remove();done&&done()};w.onfinish=fin;setTimeout(fin,ms+200);
}
const mid=el=>{const r=el.getBoundingClientRect();return{x:r.left+r.width/2,y:r.top+r.height/2}};
const TAKE={meal:['#ffb86b','gulp','meal'],water:['#4fb4ff','gulp','drink'],workout:['#ff9a7a','power'],rehab:['#7be0a8','stretch'],mobility:['#7be0a8','stretch'],weigh:['#b48cff','nod'],activity:['#35e0ff','hop']};
let queue=[],qt=null;
/* what was logged while a sheet was open is given to the hunter once Today is in view again */
function flush(){
  clearTimeout(qt);if(!queue.length)return;
  if(U.tab!=='home'){queue=[];return}
  if(U.sh||$('#ov').classList.contains('on')||document.hidden){qt=setTimeout(flush,250);return}
  const q=queue.filter((x,i,l)=>l.indexOf(x)===i).slice(0,3);queue=[];
  q.forEach((k,i)=>setTimeout(()=>{
    const h=document.querySelector('.td-hero .avl'),go=$('.td-go');if(!h||!go||U.sh)return;const b=mid(h);b.y-=h.getBoundingClientRect().height*.08;
    orb({x:b.x+(i%2?-60:60),y:mid(go).y},b,TAKE[k][0],()=>U.hero(TAKE[k][1],TAKE[k][2]));
  },140+i*260));
}
/* the day is lit: he takes up his sword and holds it to the sky */
E.on('spark',()=>setTimeout(()=>{const f=()=>{if(U.tab!=='home')return;if(U.sh||document.hidden)return setTimeout(f,400);U.hero('power','raise')};f()},900));
const take=k=>{queue.push(k);clearTimeout(qt);qt=setTimeout(flush,120)};
E.on('meal',()=>take('meal'));E.on('water',w=>{if(!w||w.ml==null||w.ml>0)take('water')});E.on('workout',()=>take('workout'));E.on('rehab',()=>take('rehab'));E.on('mobility',()=>take('mobility'));E.on('activity',()=>take('activity'));E.on('weigh',()=>take('weigh'));
U._motion={spring:spring,queue:()=>queue.slice()};
})();
