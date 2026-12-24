/* offline 3D render of the full-body hunter for the quote scene: a hooded figure with both hands on a sword planted in front of it, a coat to the ground and a
   scarf in the wind. Same method as hunter3d-render.js (a signed distance field, ray marched, soft studio light, deterministic), portrait format, and every yaw is
   one frame, so in the app the figure can be turned with a finger. The eyes and the light in the blade are not in the sprite: their places are written next to it
   and the app draws them, so they can ignite, blink and take the colour of the realm. Used by build-hero3d.js. */
'use strict';
const H=require('./hunter3d-render.js');
const sat=x=>x<0?0:x>1?1:x,mix=(a,b,t)=>a+(b-a)*t,sstep=(a,b,x)=>{const t=sat((x-a)/(b-a));return t*t*(3-2*t)};
const smin=(a,b,k)=>{const h=Math.max(k-Math.abs(a-b),0)/k;return Math.min(a,b)-h*h*k*.25};
const smax=(a,b,k)=>-smin(-a,-b,k);
function ell(x,y,z,rx,ry,rz){const k0=Math.hypot(x/rx,y/ry,z/rz),k1=Math.hypot(x/(rx*rx),y/(ry*ry),z/(rz*rz));return k1<1e-9?-Math.min(rx,ry,rz):k0*(k0-1)/k1}
function cap(x,y,z,a,b,r1,r2){const bx=b[0]-a[0],by=b[1]-a[1],bz=b[2]-a[2],px=x-a[0],py=y-a[1],pz=z-a[2],h=sat((px*bx+py*by+pz*bz)/(bx*bx+by*by+bz*bz));return Math.hypot(px-bx*h,py-by*h,pz-bz*h)-mix(r1,r2,h)}
function box(x,y,z,hx,hy,hz,r){const qx=Math.abs(x)-hx,qy=Math.abs(y)-hy,qz=Math.abs(z)-hz;return Math.hypot(Math.max(qx,0),Math.max(qy,0),Math.max(qz,0))+Math.min(Math.max(qx,qy,qz),0)-r}
const EYES=[[-.082,.985,.205],[.082,.985,.205]],BLADE=[[0,-.16,.70],[0,-1.50,.70]];
let W=0;   /* the phase of the wind, one step per frame */
/* the breath (0.18): -1 is breathed out, 1 breathed in. The chest and shoulders fill and the upper body rises a little; the blade, the hands on the hilt and the
   coat's hem stay where they are. 0 leaves every pixel as it was, so the front view of knight-data.js and the widgets do not change. */
let BR=0;
const breathe=(x,y,z)=>{if(!BR)return[x,y,z];const u=sstep(-.30,.45,y),k=Math.exp(-Math.pow((y-.25)/.38,2)),sx=1+BR*.022*k,sz=1+BR*.034*k;return[x/sx,y-BR*.016*u,z/sz]};
/* cloth, plates and steel are kept apart, because each takes the light in its own way */
function cloth(x,y,z){
  const low=sat((.1-y)/1.7),sw=low*low;
  let cx=x-.10*sw*Math.sin(y*2.2+W),cz=z+.16*sw+.06*sw*Math.cos(y*2.6+W);
  const an=Math.atan2(cx,cz+.0001),fold=(Math.sin(8*an+y*1.1+W)*.03+Math.sin(15*an-y*2.3-W)*.010)*sstep(.05,.8,low);
  const rad=mix(.29,.82,Math.pow(low,1.25));
  let d=(Math.hypot(cx,cz*1.22)-rad)*.72+fold;                         /* the coat */
  d=smax(d,y-.15,.1);d=smax(d,-(y+1.62)+.03*Math.sin(6*an+W*2),.05);
  const slit=Math.abs(cx+.05*sw)-.02-.20*sw;d=smax(d,-Math.max(slit,-(cz-.1)),.05);   /* open at the front, so the blade stands clear */
  d=smin(d,ell(x,y-.18,z,.36,.46,.25),.12);                            /* chest */
  d=smin(d,ell(x,y-.50,z+.02,.52,.18,.25),.14);                         /* shoulders */
  const ax=Math.abs(x);
  d=smin(d,cap(ax,y,z,[.50,.44,.0],[.60,-.02,.24],.145,.115),.06);d=smin(d,cap(ax,y,z,[.60,-.02,.24],[.09,.02,.66],.12,.075),.05);   /* arms to the hilt */
  d=smin(d,ell(x,y-.62,z-.0,.31,.14,.28),.10);
  let h=ell(x,y-.97,z+.02,.285,.33,.31);h=smin(h,cap(x,y,z,[0,1.12,-.06],[0,1.33,-.30],.19,.05),.12);h=smin(h,cap(x,y,z,[0,1.20,.0],[0,1.13,.27],.13,.055),.14);   /* hood with a brow that shades the face */
  h=smax(h,-ell(x,y-.93,z-.26,.185,.225,.26),.035);
  d=smin(d,h,.07);
  return d;
}
function scarf(x,y,z){   /* two long tails from the back of the neck, blown to one side, each ending in a point */
  let d=9;
  for(let k=0;k<2;k++){
    const len=1.42-k*.40,u=sat((-x+.10)/len),yy=.60-k*.07-.10*u-.42*u*u*(k?1:.55)+.15*Math.sin(u*6.2+W+k*1.7)*u,zz=-.24-.16*u+.20*Math.cos(u*5.0+W+k*2.1)*u,wd=(k?.085:.115)*Math.pow(1-u,.45)+.004;
    const q=Math.max(Math.abs(y-yy)*.70-wd*.70,Math.abs(z-zz)*.66-.013,-x-len+.10,x-.12);d=Math.min(d,q);
  }
  return Math.min(d*.55,ell(x,y-.62,z,.36,.115,.33)+.0);                /* and the part that goes round the neck */
}
function plate(x,y,z){
  const ax=Math.abs(x);let d=9;
  for(let k=0;k<3;k++){const o=k*.088,tip=.10*sat((ax-.52)/.24)*(k===0?1:.45),q=smax(ell(ax-.560-o*.40,y-.52+o-tip,z,.235-.018*k,.16,.225),-ell(ax-.545-o*.40,y-.47+o-tip,z,.225,.17,.215),.012);d=Math.min(d,q)}   /* three lames on each shoulder */
  d=Math.min(d,cap(ax,y,z,[.545,-.0,.31],[.26,.02,.55],.128,.098));   /* bracers */
  d=Math.min(d,Math.max(Math.abs(Math.abs(x)*.80+(y-.44)*.62)-.030,Math.abs(ell(x,y-.18,z,.375,.475,.265))-.014,-z,y-.52,-(y+.12)));   /* two straps crossing the chest */
  d=Math.min(d,cap(x,y,z,[0,.50,.235],[0,.50,.265],.062,.045));        /* the clasp of the cloak */
  d=Math.min(d,Math.max(Math.hypot(x,(z+.02)*1.15)-.325,Math.abs(y+.155)-.038));   /* belt */
  d=Math.min(d,smin(ell(ax-.20,y+1.60,z-.16,.105,.075,.27),cap(ax,y,z,[.20,-1.58,.0],[.19,-.9,-.02],.10,.12),.06));               /* boots */
  return smax(d,-(y+1.66),.01);
}
function steel(x,y,z){
  const zz=z-.70,t=sat((-.16-y)/1.34),w=y<-1.32?.088*sat((y+1.50)/.18):.092;
  let d=Math.max((Math.abs(x)*.30+Math.abs(zz)*.95)-w*.30,y+.14,-(y+1.50))*.86;
  d=Math.max(d,-(Math.max(Math.abs(x)-.016,.012-Math.abs(zz),Math.abs(y+.72)-.46)));     /* the fuller, a channel for the light */
  d=Math.min(d,smin(box(x,y+.12-.10*x*x*4,zz,.27,.022,.030,.012),ell(Math.abs(x)-.28,y+.155-.03,zz,.045,.055,.045),.03));   /* guard */
  d=Math.min(d,cap(x,y,zz,[0,-.10,0],[0,.24,0],.036,.032),ell(x,y-.285,zz,.055,.06,.055));
  return d;
}
function hand(x,y,z){const ax=Math.abs(x);let d=ell(x-.028,y-.115,z-.70,.088,.070,.088);d=smin(d,ell(x+.028,y+.01,z-.70,.088,.070,.088),.03);
  for(let k=0;k<4;k++)d=smin(d,ell(x+.06-k*.036,y-.115,z-.775,.017,.056,.022),.012);return d}
/* far from a part its box is near enough, and much cheaper */
const bb=(x,y,z,cx,cy,cz,hx,hy,hz)=>{const a=Math.max(Math.abs(x-cx)-hx,0),b=Math.max(Math.abs(y-cy)-hy,0),c=Math.max(Math.abs(z-cz)-hz,0);return Math.sqrt(a*a+b*b+c*c)};
function map(x,y,z){
  if(BR){const q=breathe(x,y,z);x=q[0];y=q[1];z=q[2]}
  let d=bb(x,y,z,0,-.1,0,.98,1.62,1.0);if(d<.12)d=cloth(x,y,z);let q;
  q=bb(x,y,z,-.55,.38,-.2,.95,.55,.62);if(q<d)d=Math.min(d,q>.12?q:scarf(x,y,z));
  q=bb(x,y,z,0,-.45,.15,.90,1.28,.62);if(q<d)d=Math.min(d,q>.12?q:plate(x,y,z));
  q=bb(x,y,z,0,-.58,.70,.36,.95,.10);if(q<d)d=Math.min(d,q>.12?q:steel(x,y,z));
  q=bb(x,y,z,0,.06,.71,.14,.17,.13);if(q<d)d=Math.min(d,q>.12?q:hand(x,y,z));
  return d;
}
function mat(x,y,z){if(BR){const q=breathe(x,y,z);x=q[0];y=q[1];z=q[2]}const l=[cloth(x,y,z),scarf(x,y,z),plate(x,y,z),steel(x,y,z),hand(x,y,z)];let m=0;for(let i=1;i<5;i++)if(l[i]<l[m])m=i;return m}
const voidOf=(x,y,z)=>ell(x,y-.93,z-.26,.185,.225,.26);
const EPS=.0014;
function nrm(x,y,z){const k=[[1,-1,-1],[-1,-1,1],[-1,1,-1],[1,1,1]];let a=0,b=0,c=0;for(const q of k){const d=map(x+q[0]*EPS,y+q[1]*EPS,z+q[2]*EPS);a+=q[0]*d;b+=q[1]*d;c+=q[2]*d}const l=Math.hypot(a,b,c)||1;return[a/l,b/l,c/l]}
const n3=a=>{const l=Math.hypot(a[0],a[1],a[2]);return[a[0]/l,a[1]/l,a[2]/l]},dot=(a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2];
const L1=n3([-.62,.80,.60]),L2=n3([.85,.30,-.62]),L3=n3([-.85,.25,-.55]);
/* the camera stands low and looks up a little, which makes the figure tall */
const CAM=[0,-.55,7.4],T=.205,RAT=1.2,CY=.046;
function project(p,yaw){const th=yaw*Math.PI/180,cs=Math.cos(th),sn=Math.sin(th),x=p[0]*cs+p[2]*sn,y=p[1],z=-p[0]*sn+p[2]*cs,d=CAM[2]-z;return{x:.5+(x/d)/T/2,y:.5-((y-CAM[1])/d-CY)/(T*RAT)/2,z:z}}
/* W px wide, W*RAT high */
function render(PX,yawDeg,SS,phase,breath){
  W=phase||0;BR=breath||0;const HP=Math.round(PX*RAT),NX=PX*SS,NY=HP*SS,th=yawDeg*Math.PI/180,cs=Math.cos(th),sn=Math.sin(th);
  const B=new Float32Array(PX*HP*4),R=new Float32Array(PX*HP);
  const toF=v=>[v[0]*cs-v[2]*sn,v[1],v[0]*sn+v[2]*cs],toC=v=>[v[0]*cs+v[2]*sn,v[1],-v[0]*sn+v[2]*cs],ro=toF(CAM),l1=toF(L1);
  /* a coarse look first: tiles where nothing is near are left out */
  const TL=12,TX=Math.ceil(NX/TL),TY=Math.ceil(NY/TL),near=new Uint8Array(TX*TY),px=6.2*T*2/NX*TL*.75;
  for(let j=0;j<TY;j++)for(let i=0;i<TX;i++){const rd=toF(n3([((i+.5)*TL/NX*2-1)*T,-((j+.5)*TL/NY*2-1)*T*RAT+CY,-1]));let t=5.2;for(let k=0;k<160;k++){const d=map(ro[0]+rd[0]*t,ro[1]+rd[1]*t,ro[2]+rd[2]*t);if(d<px*1.6){near[j*TX+i]=1;break}t+=Math.max(d*.7,.01);if(t>9.3)break}}
  for(let j=0;j<NY;j++)for(let i=0;i<NX;i++){
    if(!near[(j/TL|0)*TX+(i/TL|0)])continue;
    const rc=n3([((i+.5)/NX*2-1)*T,-((j+.5)/NY*2-1)*T*RAT+CY,-1]),rd=toF(rc);
    let t=5.6,hit=false,p=null;
    for(let k=0;k<140;k++){p=[ro[0]+rd[0]*t,ro[1]+rd[1]*t,ro[2]+rd[2]*t];const d=map(p[0],p[1],p[2]);if(d<.0009){hit=true;break}t+=d*.82;if(t>9.3)break}
    if(!hit)continue;
    const nF=nrm(p[0],p[1],p[2]),n=toC(nF),v=[-rc[0],-rc[1],-rc[2]],m=mat(p[0],p[1],p[2]);
    let o=0,s=1;for(let q=1;q<=5;q++){const h=.035*q,d=map(p[0]+nF[0]*h,p[1]+nF[1]*h,p[2]+nF[2]*h);o+=(h-d)*s;s*=.72}const ao=sat(1-2.1*o);
    let st=.03,sh=1;for(let q=0;q<26;q++){const d=map(p[0]+nF[0]*.012+l1[0]*st,p[1]+nF[1]*.012+l1[1]*st,p[2]+nF[2]*.012+l1[2]*st);if(d<.0009){sh=0;break}sh=Math.min(sh,8*d/st);st+=Math.max(d,.022);if(st>2.6)break}sh=sat(sh);
    const ndv=sat(dot(n,v)),dif=sat(dot(n,L1)),wrap=sat(dot(n,L1)*.6+.4),sky=.5+.5*n[1],hv=n3([L1[0]+v[0],L1[1]+v[1],L1[2]+v[2]]),ndh=sat(dot(n,hv));
    const vk=m===0?1-sstep(.0,.045,voidOf(p[0],p[1],p[2])):0;
    const A=[[.017,.021,.050],[.080,.022,.150],[.040,.047,.078],[.20,.235,.31],[.012,.014,.028]][m],sp=[[.035,16],[.08,18],[.62,38],[1.3,80],[.14,24]][m];
    const kk=(m>=2&&m<4?dif*1.2+.12:Math.pow(wrap,1.3))*(.16+.84*sh)*2.3,fl=sky*ao*1.35,spc=Math.pow(ndh,sp[1])*sp[0]*sh,fr=Math.pow(1-ndv,4);
    let r=A[0]*(.20*fl+1.0*kk)+spc*.95,g=A[1]*(.27*fl+.93*kk)+spc*.95,b=A[2]*(.54*fl+.86*kk)+spc;
    if(m===3||m===2){const e=.5+.5*Math.sin(n[1]*5+n[0]*3),q=(m===3?.13:.030)*ao;r+=e*q*.7;g+=e*q*.85;b+=e*q*1.15}     /* a soft room reflected in the metal */
    r+=fr*.10*ao;g+=fr*.15*ao;b+=fr*.30*ao;
    const vd=.004+.008*(1-ao);r=mix(r,vd,vk);g=mix(g,vd*1.2,vk);b=mix(b,vd*2.6,vk);
    const back=Math.max(sat(dot(n,L2)),.85*sat(dot(n,L3))),ri=Math.pow(1-ndv,2.0)*(.08+.92*back)*(.35+.65*ao)*(1-vk*.95);
    const fade=sstep(-1.68,-1.25,p[1]);r*=.35+.65*fade;g*=.35+.65*fade;b*=.35+.65*fade;                      /* the ground takes the light away */
    const q=((j/SS|0)*PX+(i/SS|0));B[q*4]+=r;B[q*4+1]+=g;B[q*4+2]+=b;B[q*4+3]+=1;R[q]+=ri*(.3+.7*fade);
  }
  const N=PX*HP,S=SS*SS,body=new Uint8Array(N*4),rim=new Uint8Array(N*4);
  for(let i=0;i<N;i++){const c=B[i*4+3];if(c>0)for(let k=0;k<3;k++){let v=B[i*4+k]/c;v=v/(1+v*.35);body[i*4+k]=Math.round(Math.pow(sat(v),1/2.2)*255)}body[i*4+3]=Math.round(c/S*255);
    rim[i*4]=rim[i*4+1]=rim[i*4+2]=255;rim[i*4+3]=Math.round(sat(R[i]/S*1.7)*255)}
  const vis=e=>{const u=sstep(-.30,.45,e[1]);return project([e[0],e[1]+BR*.016*u,e[2]],yawDeg)};
  return{w:PX,h:HP,body:body,rim:rim,eyes:EYES.map(e=>{const q=vis(e);return[+q.x.toFixed(4),+q.y.toFixed(4)]}),blade:BLADE.map(e=>{const q=vis(e);return[+q.x.toFixed(4),+q.y.toFixed(4)]})};
}
module.exports={render:render,png:H.png,RAT:RAT};
if(require.main===module){const a=process.argv,t0=Date.now(),r=render(+a[3]||200,+a[4]||0,+a[5]||1,+a[6]||0);require('fs').writeFileSync(a[2]+'-body.png',H.png(r.w,r.h,r.body));require('fs').writeFileSync(a[2]+'-rim.png',H.png(r.w,r.h,r.rim));console.log(Date.now()-t0+' ms',JSON.stringify([r.eyes,r.blade]))}
