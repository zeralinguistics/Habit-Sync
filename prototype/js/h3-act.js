/* h3-act.js: the director of the living hunter. It decides where every joint wants to be (a pose, a recorded move, a breath, a glance) and springs carry him there,
   so nothing ever jumps. No page access: it runs in his worker (h3-worker.js) and on the test bench. */
'use strict';
function H3Acts(H,M){
const sin=Math.sin,cos=Math.cos,abs=Math.abs,PI=Math.PI,clamp=(x,a,b)=>x<a?a:x>b?b:x,mix=(a,b,t)=>a+(b-a)*t,ss=(a,b,x)=>{const t=clamp((x-a)/(b-a),0,1);return t*t*(3-2*t)},bump=(a,b,x)=>{const t=clamp((x-a)/(b-a),0,1);return sin(PI*t)*sin(PI*t)},
  sub=(a,b)=>[a[0]-b[0],a[1]-b[1],a[2]-b[2]],crs=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]],dot=(a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2],nrm=a=>{const l=Math.hypot(a[0],a[1],a[2])||1;return[a[0]/l,a[1]/l,a[2]/l]};
/* directions turn, they are not stretched through the middle: v turned by the vector r (its length is the angle), the turn that leads from a to b, and a part of that turn */
const spin=(v,r)=>{const n=Math.hypot(r[0],r[1],r[2]);if(n<1e-7)return v;const u=[r[0]/n,r[1]/n,r[2]/n],c=cos(n),s=sin(n),k=crs(u,v),d=dot(u,v)*(1-c);return[v[0]*c+k[0]*s+u[0]*d,v[1]*c+k[1]*s+u[1]*d,v[2]*c+k[2]*s+u[2]*d]};
const turnTo=(a,b)=>{const k=crs(a,b),n=Math.hypot(k[0],k[1],k[2]),q=Math.atan2(n,dot(a,b));if(n<1e-4)return q<1?[0,0,0]:[q,0,0];return[k[0]/n*q,k[1]/n*q,k[2]/n*q]},arc=(a,b,w)=>{const r=turnTo(a,b);return spin(a,[r[0]*w,r[1]*w,r[2]*w])};
const OF=H.OF,NP=H.NP,X=OF.x,MV=M.moves,CH=MV.ch,CO=CH.map(c=>OF[c]),NC=CH.length*3,ci=k=>CH.indexOf(k)*3;
/* ---------------- recorded moves ---------------- */
const clip={};for(const k in MV.a){const a=MV.a[k],n=a.length/NC;let cx=0,cz=0;for(let i=0;i<n;i++)for(const f of['fL','fR']){cx+=a[i*NC+ci(f)]/n/2;cz+=a[i*NC+ci(f)+2]/n/2}
  for(let i=0;i<n;i++)for(const f of['p','hL','hR','fL','fR']){a[i*NC+ci(f)]-=cx;a[i*NC+ci(f)+2]-=cz}   /* he stands in the middle */
  clip[k]={a:a,n:n,len:(n-1)/MV.fps}}
const row=new Float32Array(NC),row2=new Float32Array(NC);
function sample(k,t,out){const c=clip[k],f=clamp(t*MV.fps,0,c.n-1.001),i=f|0,u=f-i,a=c.a,q=j=>clamp(j,0,c.n-1)*NC,A=q(i-1),B=q(i),C=q(i+1),D=q(i+2);
  for(let j=0;j<NC;j++){const p0=a[A+j],p1=a[B+j],p2=a[C+j],p3=a[D+j];out[j]=p1+.5*u*(p2-p0+u*(2*p0-5*p1+4*p2-p3+u*(3*(p1-p2)+p3-p0)))}return out}
/* the same move over and over: its end melts into its beginning */
function loop(k,t,out,fade){const L=clip[k].len,F=fade||1,P=L-F;t=((t%P)+P)%P;sample(k,t+F>L?t:t,out);if(t<F){sample(k,t+P,row2);const w=1-ss(0,F,t);for(let j=0;j<NC;j++)out[j]=mix(out[j],row2[j],w)}return out}
const mean=k=>{const c=clip[k],o=new Float32Array(NC);for(let i=0;i<c.n;i++)for(let j=0;j<NC;j++)o[j]+=c.a[i*NC+j]/c.n;return o},idle0=mean('idle');
/* ---------------- where he can stand ---------------- */
const PO={
  plant:{p:[0,-.1,0],c:[.05,0,0],sp:[0,1.42,2.75],sd:[0,-1,0],hL:[1,1,3],hR:[-1,1,3],oL:[1,-.15,-.3],oR:[-1,-.15,-.3],x:[0,0,1,1,0,1,1],h:[.08,0,0],fL:[1.9,-8.32,.13],fR:[-1.9,-8.32,.13],clL:[0,0,.06],clR:[0,0,-.06]},
  scythe:{p:[.1,-.15,0],pr:[0,.15,0],c:[0,.05,0],h:[.02,-.12,0],sp:[-4.1,.75,1.3],sd:[.03,-1,0],oR:[-1,-.3,-.5],hL:[3.35,1.35,.9],oL:[1,-.1,-.7],fL:[1.7,-8.32,.7],fLr:[0,.25,0],fR:[-1.8,-8.32,-.4],fRr:[0,-.4,0],x:[0,0,0,1,0,1,0,0]},
  free:{p:[.1,-.12,0],pr:[0,.1,0],c:[-.02,.04,0],h:[.02,-.10,0],hR:[-3.35,1.35,.9],oR:[-1,-.1,-.7],hL:[3.35,1.35,.9],oL:[1,-.1,-.7],sp:[-3.4,1.3,1],sd:[.2,-1,.2],fL:[1.7,-8.32,.6],fLr:[0,.25,0],fR:[-1.8,-8.32,-.3],fRr:[0,-.35,0],x:[0,0,0,0,0,1,0,0]},
  guard:{p:[0,-1.1,-.2],pr:[.02,.75,0],s:[.10,.05,0],c:[.06,-.1,0],h:[-.05,-.62,0],sp:[-2.0,2.9,3.0],sd:[.62,.76,.20],oL:[1,-.7,0],oR:[-1,-.6,-.2],fL:[1.9,-8.32,2.4],fLr:[0,.3,0],fR:[-2.1,-8.32,-1.9],fRr:[0,-.95,0],kL:[.3,0,1],kR:[-.9,0,.8],x:[0,0,1,1,0,1]},
  fists:{p:[0,-1.0,0],pr:[.02,.5,0],s:[.12,.05,0],c:[.08,-.1,0],h:[-.10,-.40,0],hL:[1.9,5.6,4.2],hR:[-2.6,4.6,3.0],oL:[1,-.8,0],oR:[-1,-.8,0],sp:[-2.6,4.6,3.0],sd:[.3,.8,.5],fL:[1.9,-8.32,2.0],fLr:[0,.3,0],fR:[-2.1,-8.32,-1.5],fRr:[0,-.8,0],kL:[.3,0,1],kR:[-.9,0,.8],x:[0,0,0,0,0,1,0,0]},
  row:{p:[0,-1.3,-1.9],pr:[.42,0,0],s:[.22,0,0],c:[.12,0,0],n:[-.18,0,0],h:[-.42,0,0],sp:[0,-1.6,1.7],sd:[-1,0,0],oL:[.7,.3,-1],oR:[-.7,.3,-1],fL:[1.9,-8.32,.1],fR:[-1.9,-8.32,.1],kL:[.15,0,1],kR:[-.15,0,1],x:[0,0,1,1,0,1,0,0]}
};
const A={};for(const k in PO)A[k]=H.pose(PO[k]);
/* a: how he stands; sit: he is on the ground (going there he turns to shadow for a moment); cam: where the eye of the viewer is */
const CAM={far:{at:[0,1.25,0],fov:.335},sit:{at:[-.6,-4.0,2.2],fov:.225,yaw:.62},bar:{at:[0,2.2,0],fov:.40},up:{at:[0,4.2,0],fov:.47},arms:{at:[0,2.3,0],fov:.40}};
const FIRE=[-2.6,-7.7,8.6];
const ACT={
  stand:{cam:CAM.far},lit:{cam:CAM.far,glow:.55,wind:1.5},cold:{cam:CAM.far,eye:.42,wind:.6},guard:{cam:CAM.far,wind:1.4},
  fire:{cam:CAM.sit,sit:1,fire:1,wind:.35},sleep:{cam:CAM.sit,sit:1,fire:.42,wind:.2,eye:0},
  push:{cam:CAM.bar,bar:1},pull:{cam:CAM.bar,bar:1},legs:{cam:CAM.far}
};
/* ---------------- what he is doing ---------------- */
const g={hood:'mask',body:'armor',weapon:'blade',aura:'none',pet:'none'};
let act='stand',t=0,at=0,T=new Float32Array(NP),S=new Float32Array(NP),V=new Float32Array(NP),fresh=true;
let shot=null,next=null,dis=1,disV=-1.35,after=null,pulse=0,glow=0,rate=1,hush=false,quietT=0,flare=0;
const sv=[0,0,0],cv6=[0,0,0,0,0],cam={at:[0,1.25,0],fov:.335,yaw:0,pitch:0,yv:0},look={x:0,y:0,w:0,until:0},sac={x:0,y:0,at:1.2},bl={at:1.8,t:-1,two:false};
let sd0=[0,-1,0],turn=0,turnV=0,drag=null,col={g:[.21,.88,1],g2:[.50,.40,1],eye:[.62,.90,1],sc:[.05,.014,.09],lin:[.060,.018,.115],trim:[.42,.38,.46]};
/* how fast each part follows: heavy hips, quick hands */
const WW=new Float32Array(NP);{const w={p:7,pr:7,s:8,c:9,n:10,h:9,clL:9,clR:9,hL:12,oL:9,rL:11,hR:12,oR:9,rR:11,fL:12,fLr:11,fR:12,fRr:11,kL:9,kR:9,sp:11,sd:10,x:12};let i=0;for(const k in OF){const e=Object.values(OF).filter(v=>v>OF[k]).sort((a,b)=>a-b)[0]||NP;for(i=OF[k];i<e;i++)WW[i]=w[k]}}
const knife=()=>g.weapon==='dagger'||g.weapon==='twin',armed=()=>g.weapon==='blade'||g.weapon==='scythe',standing=()=>g.weapon==='blade'?A.plant:g.weapon==='scythe'?A.scythe:A.free;
const set=(a,k,x,y,z)=>{const o=OF[k];a[o]=x;a[o+1]=y;a[o+2]=z},add3=(a,k,x,y,z,w)=>{const o=OF[k];w=w==null?1:w;a[o]+=x*w;a[o+1]+=y*w;a[o+2]+=z*w};
/* a recorded move laid over the pose. full: feet and all; otherwise he keeps his footing and only the upper body plays it. keep: a hand that stays where it is */
const FULL=CH.map(()=>1),UP={p:.5,pr:1,s:1,c:1,n:1,h:1,hL:1,oL:1,hR:1,oR:1};
function lay(a,r,w,o){
  o=o||{};const bx=a[OF.p],by=a[OF.p+1],bz=a[OF.p+2];
  CH.forEach((c,i)=>{let k=o.full?1:UP[c]||0;if(o.keep&&c[1]===o.keep&&/^[ho]/.test(c)&&c.length===2)k=0;if(!k)return;const q=w*k;for(let j=0;j<3;j++)a[CO[i]+j]=mix(a[CO[i]+j],r[i*3+j],q)});
  if(!o.full){const dx=a[OF.p]-mix(bx,r[0],w),dy=a[OF.p+1]-mix(by,r[1],w),dz=a[OF.p+2]-mix(bz,r[2],w);for(const s of['hL','hR'])if(o.keep!==s[1]){a[OF[s]]+=dx;a[OF[s]+1]+=dy;a[OF[s]+2]+=dz}}
}
const letGo=(a,w)=>{if(g.weapon==='blade'){a[X+2]*=1-w;a[X+3]*=1-w}else if(g.weapon==='scythe')a[X+2]*=1-w};
/* the sword in the right hand: it points along the arm and a little up, the spring gives it its swing */
const swing=(a,w,up)=>{const h=[a[OF.hR],a[OF.hR+1],a[OF.hR+2]],d=nrm(sub(h,[-2.0+a[OF.p],6.6+a[OF.p+1],a[OF.p+2]])),q=nrm([d[0],d[1]+(up==null?.45:up),d[2]]);const e=arc(nrm([a[OF.sd],a[OF.sd+1],a[OF.sd+2]]),q,w);for(let i=0;i<3;i++){a[OF.sp+i]=mix(a[OF.sp+i],h[i],w);a[OF.sd+i]=e[i]}a[X+3]=mix(a[X+3],1,w);a[X+2]*=1-w;a[X+6]=mix(a[X+6],0,w)};
/* one thing at a time, each with a beginning and an end. f(a: where he wants to be, t, w: how much of it) */
const mv=(k,o)=>({len:clip[k].len*(1/(o&&o.v||1)),f:(a,t,w)=>{lay(a,sample(k,t*(o&&o.v||1),row),w,Object.assign({},o,o&&o.keep==='arm'?{keep:armed()?'R':''}:null));if(o&&o.go)letGo(a,w);if(o&&o.more)o.more(a,t,w)}});
const SHOT={
  yawn:Object.assign(mv('yawn',{go:1,more:(a,t,w)=>{a[X+4]=mix(a[X+4],ss(.9,1.6,t)*(1-ss(4.6,5.2,t)),w)}}),{long:1,cam:CAM.arms}),
  wave:mv('wave',{more:(a,t,w)=>{letGo(a,g.weapon==='blade'?w:0);if(g.weapon==='scythe')a[X+3]*=1-w}}),
  watch:mv('watch',{more:(a,t,w)=>{letGo(a,w)}}),
  bend:Object.assign(mv('bend',{go:1}),{long:1,cam:CAM.arms}),
  drink:mv('drink',{keep:'arm',more:(a,t,w)=>{a[X+2]*=1-w;a[X+7]=1;a[X+4]=mix(a[X+4],ss(1.0,1.4,t)*(1-ss(2.7,3.0,t)),w);if(t>1.2&&t<2.6)pulse=Math.max(pulse,.35)}}),
  slash:{len:1.75,cam:CAM.arms,f:(a,t,w)=>{lay(a,sample('slash',t*1.06,row),w,{full:0});if(armed()||g.weapon!=='none')swing(a,w);flare=Math.max(flare,bump(.35,1.1,t))}},
  slash2:{len:1.8,cam:CAM.arms,f:(a,t,w)=>{lay(a,sample('slash2',t*1.06,row),w,{full:0});if(armed()||g.weapon!=='none')swing(a,w);flare=Math.max(flare,bump(.35,1.1,t))}},
  /* he bends for the sword, takes it up and holds it to the sky */
  raise:{len:3.7,cam:CAM.up,f:(a,t,w)=>{const d=bump(-.25,.85,t),u=ss(.45,1.15,t)*(1-ss(2.9,3.6,t)),k=g.weapon!=='none';add3(a,'p',0,-1.2*d,-.4*d,w);add3(a,'s',.16*d,0,0,w);add3(a,'c',.14*d-.17*u,-.10*u,0,w);add3(a,'h',.10*d-.36*u,0,0,w);add3(a,'pr',0,-.12*u,0,w);
    const q=u*w,hx=mix(-1.6,-2.4,u),hy=mix(1.2,g.weapon==='scythe'?10.6:12.7,u),side=sin(PI*u)*1.0;if(k){const m=mix;a[OF.sp]=m(a[OF.sp],hx-side*2.4,q);a[OF.sp+1]=m(a[OF.sp+1],hy,q);a[OF.sp+2]=m(a[OF.sp+2],1.5+side,q);const e=spin(nrm([a[OF.sd],a[OF.sd+1],a[OF.sd+2]]),[-1.37*q,0,-2.70*q]);for(let i=0;i<3;i++)a[OF.sd+i]=e[i];a[X+3]=m(a[X+3],1,q);a[X+2]*=1-q;a[X+6]=m(a[X+6],0,q)}
    else{a[OF.hR]=mix(a[OF.hR],-2.6,q);a[OF.hR+1]=mix(a[OF.hR+1],13.2,q);a[OF.hR+2]=mix(a[OF.hR+2],1.2,q)}
    for(let i=0;i<3;i++)a[OF.hL+i]=mix(a[OF.hL+i],[3.3,1.7,.9][i],q);glow=Math.max(glow,1.5*u);flare=Math.max(flare,u)}},
  /* something reaches him: the stone in his chest takes it in */
  absorb:{len:1.15,f:(a,t,w)=>{const b=bump(0,.8,t);add3(a,'c',-.07*b,0,0,w);add3(a,'h',.13*bump(.05,.6,t),0,0,w);add3(a,'p',0,.10*b,0,w);pulse=Math.max(pulse,1.5*bump(-.1,1,t))}},
  nod:{len:.95,f:(a,t,w)=>{add3(a,'h',.24*bump(0,.55,t),0,0,w);add3(a,'n',.07*bump(0,.6,t),0,0,w)}},
  hop:{len:.8,f:(a,t,w)=>{const d=bump(0,.3,t);add3(a,'p',0,-.55*d+.35*bump(.22,.6,t),0,w);add3(a,'h',-.12*bump(.1,.6,t),0,.10*bump(.1,.7,t),w);add3(a,'clL',0,0,.10*bump(.1,.5,t),w);add3(a,'clR',0,0,-.10*bump(.1,.5,t),w)}},
  tilt:{len:1.7,f:(a,t,w)=>{const b=ss(0,.35,t)*(1-ss(1.2,1.6,t));add3(a,'h',-.02*b,0,.22*b,w);add3(a,'n',0,0,.07*b,w)}},
  around:{len:4.4,f:(a,t,w)=>{const y=.62*(ss(.1,.7,t)-ss(1.7,2.7,t)*1.95+ss(3.5,4.2,t)*.95);add3(a,'h',.02,y*.62,0,w);add3(a,'n',0,y*.24,0,w);add3(a,'c',0,y*.12,0,w)}},
  down:{len:3.0,f:(a,t,w)=>{const b=ss(.1,.7,t)*(1-ss(2.1,2.8,t));add3(a,'h',.30*b,0,.03*b,w);add3(a,'n',.10*b,0,0,w)}},
  roll:{len:2.5,f:(a,t,w)=>{const u=ss(0,.3,t)*(1-ss(2.1,2.5,t)),q=t*2*PI/1.15;add3(a,'clL',0,.10*sin(q)*u,.13*(1-cos(q))*.5*u,w);add3(a,'clR',0,-.10*sin(q)*u,-.13*(1-cos(q))*.5*u,w);add3(a,'h',.02,0,.13*sin(q*.5)*u,w)}},
  /* the flask is empty: he holds it upside down, shakes it, looks at you */
  empty:{len:3.6,long:1,f:(a,t,w)=>{const u=ss(.1,.6,t)*(1-ss(3.0,3.5,t)),sh=bump(.8,2.1,t)*sin(t*24)*.28;for(let i=0;i<3;i++)a[OF.hL+i]=mix(a[OF.hL+i],[3.0,6.6+sh,3.5][i],u*w);for(let i=0;i<3;i++)a[OF.oL+i]=mix(a[OF.oL+i],[1,-.9,-.1][i],u*w);a[OF.rL]=mix(a[OF.rL],0,u*w);a[X+2]*=1-w;a[X+7]=2;const l=1-ss(2.1,2.4,t);add3(a,'h',.10*l*u,.34*l*u,-.10*u*(1-l)*1.6,w)}}
};
/* ---------------- the pose the act asks for ---------------- */
let barW=2.6;
function want(a){
  const D=ACT[act],q=at;
  if(D.sit){
    a.set(A.free);lay(a,loop('sit',q*(act==='sleep'?.12:.45),row,1.2),1,{full:1});set(a,'sp',5.3,g.weapon==='scythe'?.9:1.35,-6.2);set(a,'sd',-.06,-1,.05);a[X+2]=a[X+3]=0;
    if(act==='sleep'){add3(a,'h',.40,0,.10);add3(a,'n',.26,0,.04);add3(a,'c',.14,0,0);a[X+4]=1;a[X+5]=0}
  }else if(act==='push'){a.set(A.free);loop('press',q*.92,row,.35);lay(a,row,1,{full:1});const l=ci('hL'),r=ci('hR'),d=nrm(sub([row[r],row[r+1],row[r+2]],[row[l],row[l+1],row[l+2]]));set(a,'sp',0,(row[l+1]+row[r+1])/2+.35,(row[l+2]+row[r+2])/2+.55);set(a,'sd',-1,d[1]*.35,d[2]*.2);barW=3.1;a[X+2]=a[X+3]=1;a[X+6]=0}
  else if(act==='pull'){a.set(A.row);const u=(p=>ss(0,.26,p)*(1-ss(.44,.95,p)))((q/2.3)%1);a[OF.sp+1]+=3.9*u;a[OF.sp+2]-=1.0*u;add3(a,'c',-.10*u,0,0);add3(a,'s',-.05*u,0,0);barW=2.5}
  else if(act==='legs'){a.set(A.free);loop('squat',q,row,.3);lay(a,row,1,{full:1})}
  else if(act==='guard'){a.set(g.weapon==='none'||g.weapon==='dagger'||g.weapon==='twin'?A.fists:A.guard);if(g.weapon==='dagger'||g.weapon==='twin')a[X+3]=1;add3(a,'sp',.10*sin(q*1.7),.16*sin(q*1.25),0);add3(a,'sd',.05*sin(q*1.1),0,.05*sin(q*1.45))}
  else a.set(standing());
  if(!D.sit&&!/^(push|pull|legs)$/.test(act)){   /* a living body never stands still: the sway of a real person waiting */
    loop('idle',q*.8,row,1.4);const s=armed()?.9:1.1;for(const [k,w] of[['p',.9],['pr',1],['s',1],['c',.9],['n',.7],['h',.7]]){const o=ci(k);for(let j=0;j<3;j++)a[OF[k]+j]+=(row[o+j]-idle0[o+j])*w*s}
    if(!armed()&&act!=='guard'){for(const k of['hL','hR']){const o=ci(k);for(let j=0;j<3;j++)a[OF[k]+j]+=(row[o+j]-idle0[o+j])*.8}if(knife()){for(let i=0;i<3;i++)a[OF.sp+i]=a[OF.hR+i];set(a,'sd',-.30,-.86,.42);a[X+3]=1}}
  }
  if(g.weapon==='twin'&&!D.sit&&!D.bar)a[X+7]=1;
  if(act==='cold'){add3(a,'h',.10,0,0);add3(a,'n',.05,0,0)}
}
/* ---------------- one step ---------------- */
function begin(){fresh=false;want(T);S.set(T);V.fill(0);sd0=nrm([S[OF.sd],S[OF.sd+1],S[OF.sd+2]]);sv[0]=sv[1]=sv[2]=0;H.solve(S);H.holdCloth(true);const D=ACT[act];cam.at=D.cam.at.slice();cam.fov=D.cam.fov;cam.yaw=D.cam.yaw||0;cv6.fill(0);for(let i=0;i<150;i++)H.cloth(1/60)}
/* where he needs his hands the weapon goes back into the shadow and comes out of it again: ws 1 all there, 0 gone */
let ws=1;const away=()=>act==='legs'||knife()&&(!!ACT[act].sit||!!shot&&/^(wave|yawn|bend|watch|drink|empty)$/.test(shot.k));
function sheath(h){const b=away(),was=ws;ws=dis>.9||ACT[act].sit||ACT[act].bar?+!b:clamp(ws+(b?-h/.20:h/.28),0,1);H.sheath(ss(0,1,ws));if(ws!==was&&(ws===0||was===0))dressUp()}
function dressUp(){const D=ACT[act],bare=D.bar||ws===0,pt={hood:g.hood,body:g.body,weapon:bare?'none':g.weapon,pet:g.pet,item:D.bar?'bar':D.fire?'logs':shot&&(shot.k==='drink'||shot.k==='empty')?'flask':''};H.dress(pt);H.logs([FIRE[0],-9.0,FIRE[2]]);
  const P=H.pet;if(g.pet==='wolf'){P.p=D.sit?[-5.0,-9.15,-1.2]:[g.weapon==='scythe'?5.0:4.7,-9.15,-.6];P.yaw=D.sit?.45:-.25}else if(g.pet==='drake'){P.p=D.sit?[5.3,3.6,-6.2]:[5.3,3.4,-.9];P.yaw=D.sit?.35:-.5}else P.yaw=-.4}
function go(k){if(k===act){if(after){after=null;disV=-2.1}return}const a=ACT[act],b=ACT[k],jump=!!a.sit!==!!b.sit||!!a.bar!==!!b.bar||(b.bar&&a.bar);const doIt=()=>{act=k;at=0;shot=null;next=null;fresh=jump;dressUp()};if(jump&&dis<.9){after=doIt;disV=2.9}else doIt()}
function once(k,o){const q=SHOT[k];if(!q||ACT[act].sit&&!/^(absorb|nod|tilt)$/.test(k)||ACT[act].bar&&!/^(absorb|nod)$/.test(k)||act==='legs'&&!/^(absorb|nod)$/.test(k)||act==='guard'&&/^(yawn|bend|watch|down)$/.test(k))return false;const n={k:k,q:q,t:0,w:0};if(shot&&!(o&&o.now)&&!shot.end){if(shot.k===k&&!q.again)return true;shot.end=true;next=n}else{shot=n;dressUp()}return true}
const IDLE=['around','down','roll','tilt'];let idleAt=4.2;
function step(dt,real){
  if(hush){quietT+=real||dt;if(shot&&quietT>1.4)shot.end=true}else quietT=0;   /* told to be quiet in the middle of a move: he lets it go instead of finishing it unseen */
  rate+=((hush&&!(shot&&shot.q.len-shot.t>.2)&&dis<.02&&!after&&at>1.5?0:1)-rate)*(1-Math.exp(-Math.min(real||dt,.5)*(hush?hush>1?7:2.6:9)));if(hush&&rate<.02)rate=0;const h=Math.min(dt,.05)*rate;t+=h;at+=h;
  if(disV){dis=clamp(dis+disV*h,0,1);if(disV>0&&dis>=1){disV=-2.1;if(after){const f=after;after=null;f();flare=0}}else if(disV<0&&dis<=0)disV=0}
  if(fresh){ws=+!away();begin();dressUp()}
  pulse*=Math.exp(-h*3.2);flare*=Math.exp(-h*4);glow+=((ACT[act].glow||0)-glow)*(1-Math.exp(-h*2.2));
  want(T);
  if(!shot&&!hush&&t>idleAt&&!ACT[act].bar&&act!=='legs'&&act!=='sleep'){idleAt=t+4.5+Math.random()*4;once(IDLE[Math.random()*IDLE.length|0])}
  if(shot){const q=shot;q.t+=h;const L=q.q.len;if(q.t>L-.45)q.end=true;q.w=clamp(q.w+(q.end?-h/.42:h/.30),0,1);q.q.f(T,Math.min(q.t,L),ss(0,1,q.w));if(q.w<=0&&q.end){shot=next;next=null;dressUp();idleAt=Math.max(idleAt,t+3.5)}}
  /* where he looks: at the finger, else at you, with the small jumps every eye makes */
  if(t>sac.at){sac.at=t+1.1+Math.random()*2.8;const f=Math.random()<.45;sac.x=f?0:(Math.random()-.5)*.26;sac.y=f?0:(Math.random()-.5)*.10}
  look.w+=((t<look.until?1:0)-look.w)*(1-Math.exp(-h*6));const gx=mix(sac.x,look.x,look.w),gy=mix(sac.y,look.y,look.w),gw=ACT[act].sit&&act==='sleep'?0:ACT[act].bar?.3:shot&&shot.q.long?.2:1;
  add3(T,'h',gy*.62,gx*.60,0,gw);add3(T,'n',gy*.22,gx*.24,0,gw);add3(T,'c',gy*.05,gx*.12,0,gw);
  const follow=shot||ACT[act].bar||act==='legs'?1.75:1;
  for(let i=0;i<NP;i++){const w=i===X+6?7:WW[i]*follow,x=S[i]-T[i],q=(V[i]+w*x)*h,e=Math.exp(-w*h);S[i]=T[i]+(x+q)*e;V[i]=(V[i]-w*q)*e}   /* a critically damped spring, exact for any step */
  /* the same spring for the way the sword points, on the sphere */
  {const o=OF.sd,b=nrm([T[o],T[o+1],T[o+2]]),x=turnTo(b,sd0),w=WW[o]*follow,e=Math.exp(-w*h),r=[0,0,0];for(let i=0;i<3;i++){const q=(sv[i]+w*x[i])*h;r[i]=(x[i]+q)*e;sv[i]=(sv[i]-w*q)*e}sd0=nrm(spin(b,r));for(let i=0;i<3;i++){S[o+i]=sd0[i];V[o+i]=0}}
  /* breath, on top of everything */
  const P=S.slice(),sl=act==='sleep',bt=t*2*PI/(sl?5.4:ACT[act].bar||act==='legs'?1.9:4.1),b=sin(bt)-.18*sin(2*bt),ba=sl?1.7:1;P[OF.c]-=.017*b*ba;P[OF.clL+2]+=.022*b*ba;P[OF.clR+2]-=.022*b*ba;P[OF.p+1]+=.035*b*ba;P[OF.h]+=.010*b*ba;if(!armed()||ACT[act].sit){P[OF.hL+1]+=.06*b*ba;P[OF.hR+1]+=.06*b*ba}
  if(t>bl.at&&bl.t<0){bl.t=0}if(bl.t>=0){bl.t+=h;const k=bl.t<.07?bl.t/.07:1-(bl.t-.07)/.12;P[X+4]=Math.max(P[X+4],clamp(k,0,1));if(bl.t>.19){bl.t=-1;bl.two=!bl.two&&Math.random()<.2;bl.at=t+(bl.two?.12:2.2+Math.random()*3.6)}}
  const D=ACT[act];P[X+5]=clamp(P[X+5]*(D.eye==null?1:D.eye)+flare*.5+pulse*.25,0,1.6);if(shot&&shot.q.f&&(shot.k==='drink'||shot.k==='empty'))P[X+7]=ss(0,1,shot.w);else P[X+7]=Math.round(P[X+7]);
  H.hands(D.bar?barW:0,shot&&shot.k==='empty',g.weapon==='twin'?(act==='guard'?[-.25,.80,.55]:[.30,-.86,.42]):null);
  if(!drag){turn+=turnV*h;turnV*=Math.exp(-h*2.2);if(abs(turnV)<.05)turn-=turn*(1-Math.exp(-h*.55))}
  const wi=(D.wind||1)*(1+.35*sin(t*.37)+glow*.9+flare*1.2),wa=-turn-cam.yaw;H.setWind([(-6*cos(wa)+10*sin(wa))*wi,(1+glow*.9)*wi,(-10*cos(wa)-6*sin(wa))*wi]);
  const C=shot&&shot.q.cam&&!shot.end?shot.q.cam:D.cam,e6=Math.exp(-6*h),ez=(x,to,i)=>{const d=x-to,q=(cv6[i]+6*d)*h;cv6[i]=(cv6[i]-6*q)*e6;return to+(d+q)*e6};for(let i=0;i<3;i++)cam.at[i]=ez(cam.at[i],C.at[i],i);cam.fov=ez(cam.fov,C.fov,3);cam.yaw=ez(cam.yaw,C.yaw||0,4);
  if(H.pet.k){const q=H.pet,s=q.k==='raven'?2.4:1;q.hy=.32*sin(t*.31*s)*ss(.2,.6,abs(sin(t*.17*s)))+gx*.4;q.hx=.05*sin(t*.9)+gy*.2;q.hz=.10*sin(t*.23*s);q.tail=.22*sin(t*1.5);if(q.k==='drake'){q.p[1]=D.sit?3.75:3.4+.32*sin(t*1.5);q.wing=D.sit?.72+.05*sin(t*1.1):.30+.42*sin(t*4.6);q.sweep=.15+.15*sin(t*4.6+.8);q.tilt=.12}}
  airStep(h);sheath(h);H.solve(P,h||1e-4);if(h>0)H.cloth(h);cur=P;
}
let cur=null;
/* ---------------- the air around him: it lives by his clock ---------------- */
const AIR={stand:[.82,1,1],lit:[1.12,1.3,1.6],cold:[.42,.8,.5],guard:[1,1.6,1.2],push:[.95,.6,1.3],pull:[.95,.6,1.3],legs:[.95,.6,1.3]};
const rnd=i=>{const x=sin(i*127.1+311.7)*43758.5453;return x-Math.floor(x)};
let airF=0,airW=0,airS=0,place='',hot=false,scene0=0;
function airStep(h){const q=!place||place==='scene'?[0,0,0]:AIR[act]||[0,0,0],k=1-Math.exp(-h*1.8);airF+=(q[0]*(hot?1.22:1)*(1-dis)+flare*.35-airF)*k;airW+=(q[1]-airW)*k;airS+=(q[2]-airS)*k;scene0=place==='scene'?Math.min(1,scene0+h/1.2):0}
/* hw, hh: half of what is seen, in units */
function airOf(hw,hh){
  if(!place)return null;const g1=col.g,g2=col.g2,W1=[.92,.97,1],back=[],front=[],up=(i,life)=>t/life+rnd(i),live=f=>Math.pow(sin(PI*f),.7);
  if(place==='scene'){
    const k=ss(0,1,scene0),W=hw*2,p=1+.05*sin(t*1.1),R=W*1.05*p;back.push([0,hh*.62,R*.55,R*.55,...g1,.34*k,0],[0,hh*.84,R,R,...g2,.50*k,0]);
    for(let i=0;i<5;i++){const w=W*(.55+rnd(i+9)*.4)/2;back.push([(rnd(i)-.5)*W*1.1+sin(t*.25+i*2)*W*.09,.2,w,w*.19,...(i%2?g2:g1),(.11+.05*sin(t*.6+i))*k,0])}
    for(let i=0;i<26;i++){const u=up(i,4.5+rnd(i+40)*4),f=u-Math.floor(u),s=(1.4+rnd(i+3)*2.6)*W/130;front.push([(rnd(i+7)-.5)*W*1.05+sin(t*.9+i*3)*W*.02,-.4+f*hh*(.9+rnd(i+20)*.9),s,s,...(i%4?g1:W1),sin(PI*f)*.85*k,0])}
    return{t:t,flame:0,back:back,front:front}}
  const D=ACT[act],sp=airS*rate;
  if(D.fire){for(let i=0;i<(act==='sleep'?4:9);i++){const u=up(i,2.2+rnd(i+5)*1.6),f=u-Math.floor(u),j=i+31*Math.floor(u),s=.07+.09*rnd(j);front.push([FIRE[0]*.45+2.4+(rnd(j)-.5)*1.6+sin(t*1.7+i*2)*.35*f,1.6+f*(5+3*rnd(j+3)),s,s,1,.55,.18,live(f)*.9*D.fire*(1-dis),0])}}
  /* sparks that rise with the flames */
  if(sp>.02)for(let i=0;i<18;i++){const u=up(i,2.6+rnd(i+40)*2.6),f=u-Math.floor(u),j=i+17*Math.floor(u),x=(rnd(j*1.7)-.5)*15,s=(.13+.20*rnd(j+3))*(1-.45*f);(i%5?back:front).push([x*(1-.30*f)+sin(t*1.3+i*2)*.45,.1+f*(9+11*rnd(j+9)),s,s,...(rnd(j+1)<.3?W1:g1),live(f)*Math.min(1,.75*airS),0])}
  /* wind: thin streaks from right to left */
  const wk=airW*rate*rate;if(wk>.02)for(let i=0;i<8;i++){const L=1.7+rnd(i+60)*1.5,u=t/L+rnd(i+70),f=u-Math.floor(u),j=i+23*Math.floor(u),len=hw*(.16+.16*rnd(j)),y=2+rnd(j+5)*18;back.push([hw*(1.25-2.5*f*(.8+.4*rnd(j+2))),y,len,.055+.05*rnd(j+7),...g1,Math.pow(sin(PI*f),1.4)*.62*Math.min(1.2,wk),1])}
  /* a ripple of light over the ground, once in a while */
  if(airF>.05&&!D.sit){const f=(t/4.6)%1/.62;if(f<1){const r=2.5+11*(1-Math.pow(1-f,2));back.push([0,.15,r,r*.115,...g1,Math.pow(1-f,1.6)*ss(0,.12,f)*.75*Math.min(1,airF)*rate,2])}}
  return{t:t,flame:airF*.95,high:20.5+1.6*sin(t*.45)+(hot?2.2:0),wide:8.6,back:back,front:front}}
const T0=Math.tan(CAM.far.fov/2);
/* view: how the page frames him. k: how much more of the world fits in the height, y: how far the middle lies above his own (both seen from the far camera) */
function draw(o){o=o||{};const D=ACT[act],c=col,vw=o.view||{k:1,y:0},tf=Math.tan(cam.fov/2),at=vw.y?[cam.at[0],cam.at[1]+vw.y*tf/T0,cam.at[2]]:cam.at;if(!cur)step(0);const asp=H.gl.canvas&&H.gl.canvas.height?H.gl.canvas.width/H.gl.canvas.height:1,hh=tf*vw.k*78;H.draw(cur,Object.assign({air:o.noair?null:airOf(hh*asp,hh),at:at,fov:2*Math.atan(tf*vw.k),yaw:turn+cam.yaw,g:c.g,g2:c.g2,eye:c.eye,sc:c.sc,lin:c.lin,trim:c.trim,glow:glow,pulse:pulse,glowSword:Math.max(glow*.7,flare),dis:dis,fire:D.fire?D.fire*(.86+.14*sin(t*9.1)+.08*sin(t*23)):0,fp:FIRE},o))}
return{step,draw,go,once,
  gear:x=>{let d=false;for(const k in x)if(g[k]!==x[k]){g[k]=x[k];d=true}if(d&&!fresh){dressUp();if(dis<.05){dis=.55;disV=-1.5}flare=.6}return d},
  colours:x=>{Object.assign(col,x)},look:(x,y,s)=>{look.x=clamp(x,-1.1,1.1);look.y=clamp(y,-.7,.8);look.until=t+(s||1.6)},
  air:(p,q)=>{const n=p||'';if(n!==place&&n==='scene')scene0=0;place=n;hot=!!q},turn:(d,v)=>{drag=v==null;if(drag)turn+=d;else turnV=clamp(v,-9,9)},hush:v=>{hush=v},fidget:v=>{idleAt=v?t+4.2:1/0},still:()=>hush&&rate===0,get settled(){return!after&&!shot&&dis===0&&at>1.4},get waiting(){return next&&next.k},/* a change of scene or a move that waits is lived through at once, unseen: the picture to share never shows half of him */whole:()=>{for(let i=0;i<300&&(dis>0||after||next);i++)step(1/60)},enter:()=>{dis=1;disV=-1.35;fresh=true},shown:()=>{dis=0;disV=0;airStep(9)},get wind(){return+airF.toFixed(3)},put:k=>{dressUp();cur=A[k].slice();H.solve(cur);H.holdCloth(true);for(let i=0;i<260;i++)H.cloth(1/60);dis=0;return cur},
  get act(){return act},get shot(){return shot&&shot.k},get t(){return t},get dis(){return dis},ACT,SHOT,clip,state:()=>S,g};
}
