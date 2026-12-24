/* the living hunter: skeleton with springs and two-bone limbs, cloth, light. No page access: it runs in a worker or on the page. */
'use strict';
function HunterEngine(cv,M,opt){
opt=opt||{};
const sin=Math.sin,cos=Math.cos,abs=Math.abs,sqrt=Math.sqrt,PI=Math.PI,clamp=(x,a,b)=>x<a?a:x>b?b:x,mix=(a,b,t)=>a+(b-a)*t,ss=(a,b,x)=>{const t=clamp((x-a)/(b-a),0,1);return t*t*(3-2*t)};
const add=(a,b)=>[a[0]+b[0],a[1]+b[1],a[2]+b[2]],sub=(a,b)=>[a[0]-b[0],a[1]-b[1],a[2]-b[2]],mul=(a,s)=>[a[0]*s,a[1]*s,a[2]*s],dot=(a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2],len=a=>sqrt(dot(a,a)),
  crs=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]],nrm=a=>{const l=len(a)||1;return[a[0]/l,a[1]/l,a[2]/l]},mx3=(a,b,t)=>[mix(a[0],b[0],t),mix(a[1],b[1],t),mix(a[2],b[2],t)],perp=(v,n)=>nrm(sub(v,mul(n,dot(v,n))));
const I3=[1,0,0,0,1,0,0,0,1],mm=(a,b)=>{const r=new Array(9);for(let i=0;i<3;i++)for(let j=0;j<3;j++)r[i*3+j]=a[i*3]*b[j]+a[i*3+1]*b[3+j]+a[i*3+2]*b[6+j];return r},tr=a=>[a[0],a[3],a[6],a[1],a[4],a[7],a[2],a[5],a[8]],mv=(a,v)=>[a[0]*v[0]+a[1]*v[1]+a[2]*v[2],a[3]*v[0]+a[4]*v[1]+a[5]*v[2],a[6]*v[0]+a[7]*v[1]+a[8]*v[2]],
  cl=(x,y,z)=>[x[0],y[0],z[0],x[1],y[1],z[1],x[2],y[2],z[2]],RX=a=>{const c=cos(a),s=sin(a);return[1,0,0,0,c,-s,0,s,c]},RY=a=>{const c=cos(a),s=sin(a);return[c,0,s,0,1,0,-s,0,c]},RZ=a=>{const c=cos(a),s=sin(a);return[c,-s,0,s,c,0,0,0,1]},eu=(x,y,z)=>mm(RY(y),mm(RX(x),RZ(z))),
  ax=(u,a)=>{const c=cos(a),s=sin(a),k=1-c,x=u[0],y=u[1],z=u[2];return[c+x*x*k,x*y*k-z*s,x*z*k+y*s,y*x*k+z*s,c+y*y*k,y*z*k-x*s,z*x*k-y*s,z*y*k+x*s,c+z*z*k]},fr=(x,y)=>cl(x,y,crs(x,y));
const m4=(a,b)=>{const r=new Float32Array(16);for(let i=0;i<4;i++)for(let j=0;j<4;j++){let s=0;for(let k=0;k<4;k++)s+=a[k*4+j]*b[i*4+k];r[i*4+j]=s}return r},persp=(f,a,n,z)=>{const t=1/Math.tan(f/2);return new Float32Array([t/a,0,0,0,0,t,0,0,0,0,(z+n)/(n-z),-1,0,0,2*z*n/(n-z),0])},
  orth=(w,h,n,f)=>new Float32Array([1/w,0,0,0,0,1/h,0,0,0,0,-2/(f-n),0,0,0,-(f+n)/(f-n),1]),look=(e,c,u)=>{const z=nrm(sub(e,c)),x=nrm(crs(u,z)),y=crs(z,x);return new Float32Array([x[0],y[0],z[0],0,x[1],y[1],z[1],0,x[2],y[2],z[2],0,-dot(x,e),-dot(y,e),-dot(z,e),1])};
const NB=M.bones.length,B={};M.bones.forEach((k,i)=>B[k]=i);const R=M.rest,FL=-9.15;
const mir=v=>[-v[0],v[1],v[2]],GR={L:{c:sub(M.grip.c,R[B.handL]),a:nrm(M.grip.axis),f:nrm(M.grip.fwd)}};GR.R={c:mir(GR.L.c),a:mir(GR.L.a),f:mir(GR.L.f)};
/* ---------------- the pose: plain numbers, so that every one of them can be sprung ---------------- */
const KEYS={p:3,pr:3,s:3,c:3,n:3,h:3,clL:3,clR:3,hL:3,oL:3,rL:3,hR:3,oR:3,rR:3,fL:3,fLr:3,fR:3,fRr:3,kL:3,kR:3,sp:3,sd:3,x:8};   /* x: sword roll, sword held by the right hand, grip L, grip R, lids, eye light, -, - */
const OF={};let NP=0;for(const k in KEYS){OF[k]=NP;NP+=KEYS[k]}
const REST={p:[0,0,0],pr:[0,0,0],s:[0,0,0],c:[0,0,0],n:[0,0,0],h:[0,0,0],clL:[0,0,0],clR:[0,0,0],hL:[3.1,2.0,1.2],oL:[.7,-.2,-1],rL:[0,0,0],hR:[-3.1,2.0,1.2],oR:[-.7,-.2,-1],rR:[0,0,0],
  fL:[1.55,-8.32,.13],fLr:[0,.22,0],fR:[-1.55,-8.32,.13],fRr:[0,-.22,0],kL:[.25,0,1],kR:[-.25,0,1],sp:[0,0,0],sd:[0,-1,0],x:[0,0,0,0,0,1,0,0]};
const pose=o=>{const a=new Float32Array(NP);for(const k in KEYS){const v=(o&&o[k])||REST[k];for(let i=0;i<KEYS[k];i++)a[OF[k]+i]=v[i]===undefined?REST[k][i]:v[i]}return a};
const W=[],X=[];const pet={k:''};let item='',idir=null,barW=0,flip=false,logsAt=[0,-99,0];const g3=(a,k)=>[a[OF[k]],a[OF[k]+1],a[OF[k]+2]];
const off=(a,b)=>sub(R[B[b]],R[B[a]]);
/* a limb that is asked to reach farther than it is long comes near its full length and never quite gets there: a joint that snaps straight would jump */
const soft=(L,m,k)=>{const a=m*k;return L<=a?L:a+(m-a)*(1-Math.exp(-(L-a)/(m-a)))};
const LB={};for(const s of['L','R']){for(const [a,b,e] of[['uarm','farm','hand'],['thigh','shin','foot']]){const ru=nrm(off(a+s,b+s)),rf=nrm(off(b+s,e+s));let h=nrm(crs(ru,rf));if(a==='thigh')h=[-1,0,0].map(q=>q),h=nrm(sub([1,0,0],mul(ru,ru[0])));LB[a+s]={l1:len(off(a+s,b+s)),l2:len(off(b+s,e+s)),fu:tr(fr(ru,perp(h,ru))),ff:tr(fr(rf,perp(h,rf))),leg:a==='thigh'}}}
const U=new Float32Array(NB*12);
/* which way the palm faces round the grip: it follows the forearm, but turns there like a hand and never flips over */
const PM={L:null,R:null};let OW=0,odir=null,WS=1;
function solve(a,dt){
  if(!(dt>0))PM.L=PM.R=null;
  const put=(k,w,x)=>{W[B[k]]=w;X[B[k]]=x},fk=(k,p,l)=>{const w=l?mm(W[B[p]],l):W[B[p]];put(k,w,add(X[B[p]],mv(W[B[p]],off(p,k))))},E=k=>eu(a[OF[k]],a[OF[k]+1],a[OF[k]+2]),x=OF.x;
  put('pelvis',E('pr'),add(R[0],g3(a,'p')));
  /* the knees keep a little bend: hips that want to be higher than the legs are long stay lower, softly, so the feet hold their place and no knee snaps */
  {let dn=0;for(const s of['L','R']){const l=LB['thigh'+s],m=(l.l1+l.l2)*.996,q=add(X[0],mv(W[0],off('pelvis','thigh'+s))),t=g3(a,'f'+s),h2=(q[0]-t[0])*(q[0]-t[0])+(q[2]-t[2])*(q[2]-t[2]),L=sqrt(h2+(q[1]-t[1])*(q[1]-t[1])),g=soft(L,m,.955);if(q[1]>t[1]&&g<L){const v=(q[1]-t[1]-sqrt(Math.max(.01,g*g-h2)))*ss(.55,.85,(q[1]-t[1])/L);dn=dn>0?sqrt(dn*dn+v*v):v}}if(dn>0)X[0][1]-=dn}
  fk('spine','pelvis',E('s'));fk('chest','spine',E('c'));fk('neck','chest',E('n'));fk('head','neck',E('h'));
  /* two bones reach a target; pole: where the elbow or knee points */
  const limb=(k,b,e,from,t,pole)=>{const l=LB[k],x0=add(X[B[from]],mv(W[B[from]],off(from,k)));let d=sub(t,x0),L=len(d);const dir=nrm(d);L=l.leg?clamp(L,abs(l.l1-l.l2)+.1,(l.l1+l.l2)*.9992):Math.max(abs(l.l1-l.l2)+.1,soft(L,(l.l1+l.l2)*.997,.95));
    const c=clamp((l.l1*l.l1+L*L-l.l2*l.l2)/(2*l.l1*L),-1,1),s=sqrt(1-c*c),po=perp(pole,dir),el=add(x0,add(mul(dir,l.l1*c),mul(po,l.l1*s))),en=add(x0,mul(dir,L)),u=nrm(sub(el,x0)),f=nrm(sub(en,el));
    const h=l.leg?crs(dir,po).map(q=>-q):crs(po,dir);put(k,mm(fr(u,perp(h,u)),l.fu),x0);put(b,mm(fr(f,perp(h,f)),l.ff),el);return en};
  /* a far reach starts in the shoulder: the collar bone turns towards what the hand wants, the farther the more */
  const reach=(s,t)=>{const c='clav'+s,u='uarm'+s,l=LB[u],m=(l.l1+l.l2)*.997,o=mv(W[B[c]],off(c,u)),L=len(sub(t,add(X[B[c]],o))),e=L-soft(L,m,.93);if(e<1e-3)return;const a=nrm(o),d=nrm(sub(t,X[B[c]])),k=crs(a,d),n=len(k);if(n<1e-5)return;W[B[c]]=mm(ax(mul(k,1/n),Math.min(.5*(1-Math.exp(-e*.8)),Math.atan2(n,dot(a,d))*.6)),W[B[c]])};
  /* the sword first: in the world, or in the right hand */
  const hold=a[x+1];let sd=nrm(g3(a,'sd')),sp=g3(a,'sp');
  const swR=(d,roll)=>{const y=mul(d,-1),q=perp(abs(y[2])<.95?[0,0,1]:[1,0,0],y),z=mv(ax(y,roll),q);return cl(crs(y,z),y,z)};
  let Sw=swR(sd,a[x]);
  for(const s of['R','L']){
    const c=OF['cl'+s];fk('clav'+s,'chest',eu(a[c],a[c+1],a[c+2]));
    /* the second dagger: his left hand closes round it and opens again, it does not snap */
    const own0=s==='L'&&!!idir&&item==='dagger';if(s==='L'){if(own0)odir=idir;OW=!dt?+own0:clamp(OW+(own0?dt/.40:-dt/.30),0,1)}
    const own=s==='L'&&OW>0,gr=own?ss(0,1,OW):clamp(a[x+(s==='L'?2:3)],0,1),t0=g3(a,'h'+s),po=nrm(g3(a,'o'+s)),H='hand'+s,F='farm'+s,G=GR[s];let en=t0,fw=[0,-1,0],Rh=null;
    if(gr>.001){const at=own?t0:add(sp,mv(Sw,[0,barW?(s==='R'?-barW:barW):s==='R'?.35:1.12,0]));/* x6: 1 a hand laid on the sword that stands before him, 0 a hand that holds it to strike. Between the two the hand turns over, as a hand does */
      const A0=own?mul(odir,-1):mul(sd,barW&&s==='R'?-1:1),tu=own?0:PI*(1-ss(0,1,a[x+6]||0));const st=PM[s];let w=nrm(sub(at,add(X[B['clav'+s]],[0,-2,0])));
      /* where the forearm comes from, reckoned without asking the palm: if each followed the other the hand would tremble */
      en=limb('uarm'+s,F,H,'clav'+s,mx3(t0,sub(at,mul(w,len(G.c))),gr),po);const wa=nrm(sub(at,X[B[F]]));
      for(let i=st?2:0;i<3;i++){const f=st?perp(st.f,A0):perp(w,A0),A=tu?add(mul(A0,cos(tu)),mul(crs(f,A0),sin(tu)*(s==='R'?1:-1))):A0;Rh=mm(fr(A,f),tr(fr(G.a,perp(G.f,G.a))));const wr=sub(at,mv(Rh,G.c));if(i===2)reach(s,mx3(t0,wr,gr));en=limb('uarm'+s,F,H,'clav'+s,mx3(t0,wr,gr),po);w=nrm(sub(en,X[B[F]]))}
      /* the forearm says where the palm goes; when it runs along the grip that says nothing, and the palm keeps to its usual side. A hand that lets go or takes hold does not turn */
      const l=st?perp(st.f,A0):perp(w,A0),r=nrm(add(sub(wa,mul(A0,dot(wa,A0))),mul(perp(a[x+6]>.5?[s==='R'?.8:-.8,0,.6]:[0,.2,1],A0),.16))),x0=-Math.atan2(dot(crs(l,r),A0),dot(l,r))*(st?ss(.95,1,gr):1),v0=st?st.v*ss(.5,.95,gr):0,W0=11,q=(v0+W0*x0)*(dt||0),e=Math.exp(-W0*(dt||0));
      PM[s]=st?{f:mv(ax(A0,(x0+q)*e-x0),l),v:(v0-W0*q)*e}:{f:r,v:0}}
    else{reach(s,t0);en=limb('uarm'+s,F,H,'clav'+s,t0,po);if(PM[s])PM[s].v=0}
    let free=mm(W[B[F]],eu(a[OF['r'+s]],a[OF['r'+s]+1],a[OF['r'+s]+2])),hw=free;
    if(Rh){hw=gr>.999?Rh:orth3(mixM(free,Rh,gr))}
    /* half of the turn of the hand is taken by the forearm */
    const f=nrm(sub(en,X[B[F]])),q1=mv(hw,GR[s].a),q0=mv(W[B[F]],GR[s].a),p1=perp(q1,f),p0=perp(q0,f);let an=Math.atan2(dot(crs(p0,p1),f),dot(p0,p1));if(gr>.001||abs(a[OF['r'+s]+1])>.01){W[B[F]]=mm(ax(f,an*.55),W[B[F]])}
    put(H,hw,en);
  }
  for(const s of['L','R']){const en=limb('thigh'+s,'shin'+s,'foot'+s,'pelvis',g3(a,'f'+s),nrm(g3(a,'k'+s))),q=OF['f'+s+'r'];put('foot'+s,eu(a[q],a[q+1],0),en);fk('toe'+s,'foot'+s,RX(a[q+2]))}
  if(hold>.001){const h=W[B.handR],at=add(X[B.handR],mv(h,GR.R.c)),d=mv(h,mul(GR.R.a,-1)),Sh=swR(d,a[x]);const p=sub(at,mv(Sh,[0,.35,0]));Sw=hold>.999?Sh:orth3(mixM(Sw,Sh,hold));sp=mx3(sp,p,hold)}
  put('sword',WS<1?Sw.map(q=>q*WS):Sw,sp);
  const it=a[x+7],is=it<0?'R':'L';if(abs(it)>.01){const h=W[B['hand'+is]],d=mv(h,mul(GR[is].a,it<0||item==='dagger'?-1:1)),Sh=swR(item==='flask'&&flip?[.12,1,.1]:item==='dagger'&&idir?idir:d,0);const gw=ss(.05,1,abs(it))*(item==='dagger'?WS:1);put('item',gw<1?Sh.map(q=>q*gw):Sh,sub(add(X[B['hand'+is]],mv(h,GR[is].c)),mv(Sh,[0,item==='flask'?.1*gw:.3*gw,0])))}else if(item==='bar')put('item',mm(Sw,RZ(PI/2)),sp);else if(item==='logs')put('item',I3,logsAt);else put('item',I3,[0,-99,0]);
  if(pet.k){const q=pet;let P0=q.p||[0,FL,0],R0=RY(q.yaw||0);if(q.k==='raven'){const u=B.clavL;P0=add(X[B.uarmL],mv(W[u],[.35,1.62,-.05]));R0=mm(W[u],RY((q.yaw||0)))}else if(q.k==='drake')R0=mm(R0,RX(q.tilt||0));
    put('petB',R0,P0);const hp=q.k==='wolf'?[0,5.1,.8]:q.k==='raven'?[0,1.4,.2]:[0,2.6,1.],Rh=mm(R0,eu(q.hx||0,q.hy||0,q.hz||0));put('petH',Rh,add(P0,sub(mv(R0,hp),mv(Rh,hp))));
    const tp=q.k==='wolf'?[0,.7,-2.0]:[0,-.1,-1.0],Rt=mm(R0,RY(q.tail||0));put('petT',Rt,add(P0,sub(mv(R0,tp),mv(Rt,tp))));
    for(const s of['L','R']){const w=q.wing||0,z=s==='L'?1:-1;put('pet'+s,mm(R0,mm(RZ(z*w),RY(-z*(q.sweep||0)))),add(P0,mv(R0,R[B['pet'+s]])))}}else for(const k of['petB','petH','petT','petL','petR'])put(k,I3,[0,-99,0]);
  for(let i=0;i<NB;i++){const w=W[i],y=X[i],q=mv(w,R[i]);for(let k=0;k<3;k++){U[i*12+k*4]=w[k*3];U[i*12+k*4+1]=w[k*3+1];U[i*12+k*4+2]=w[k*3+2];U[i*12+k*4+3]=y[k]-q[k]}}
}
const mixM=(a,b,t)=>a.map((v,i)=>mix(v,b[i],t)),orth3=m=>{const x=nrm([m[0],m[3],m[6]]),y=perp([m[1],m[4],m[7]],x);return cl(x,y,crs(x,y))};
/* ---------------- cloth ---------------- */
const q0=v=>.15+.85*v,ring=(n,m,a0,a1,f)=>{const r=new Float32Array(n*m*3);for(let j=0;j<m;j++)for(let i=0;i<n;i++){const v=f(mix(a0,a1,i/(n-1)),j/(m-1),i,j);r.set(v,(j*n+i)*3)}return r};
const cn=25,cm=10,mid=(cn-1)/2;
const coat=Cloth({n:cn,m:cm,pin:1,stiff:.10,damp:.955,r:.10,cut:(i,j)=>j>3&&i===mid-1&&false,rest:ring(cn,cm,.50,2*PI-.50,(a,v,i,j)=>{const f=1+.055*sin(a*8)*q0(v),q=Math.pow(v,.9);return[sin(a)*mix(2.02,3.5,q)*f,mix(3.05,-7.1,v),cos(a)*mix(1.56,2.9,q)*f-.05-.25*q]})});
const tail=(k,l,w)=>Cloth({n:4,m:12,pin:1,stiff:.10,damp:.97,g:.30,r:.10,rest:ring(4,12,-1,1,(u,v)=>[1.05+k*.42+u*w*(1-.55*v*v)*.5,8.95-u*.10-v*l,-1.05-k*.22-.35*Math.sin(v*2.2)+u*.12])});
const sc1=tail(0,7.2,.95),sc2=tail(-1,5.2,.75);
const cape=Cloth({n:13,m:12,pin:1,stiff:.10,damp:.960,g:.9,r:.42,rest:ring(13,12,-1,1,(u,v)=>{const q=Math.pow(v,.8);return[u*mix(2.0,3.4,q)*(1+.04*sin(u*11)),mix(8.75-.35*u*u,-6.9,v),-1.05-.55*q+.75*u*u*(1-q*.4)+.16*sin(u*9)*q]})});
const CL=[{c:coat,bone:'pelvis',mat:7,lin:1,w:18},{c:sc1,bone:'chest',mat:8,lin:0,w:5.2},{c:sc2,bone:'chest',mat:8,lin:0,w:5.1},{c:cape,bone:'chest',mat:7,lin:1,w:17,off:true}];
const caps=()=>{const c=[],J=(k)=>X[B[k]],q=(a,b,r1,r2)=>c.push([a[0],a[1],a[2],b[0],b[1],b[2],r1,r2]);for(const s of['L','R']){q(J('thigh'+s),J('shin'+s),1.18,.92);q(J('shin'+s),J('foot'+s),.98,.74);const f=J('foot'+s);q(f,add(f,mv(W[B['foot'+s]],[0,-.5,1.9])),.6,.5)}q(J('pelvis'),add(J('pelvis'),mv(W[0],[0,-.9,0])),1.45,1.35);return c};
const capsU=()=>{const c=[],J=k=>X[B[k]],q=(a,b,r1,r2)=>c.push([a[0],a[1],a[2],b[0],b[1],b[2],r1,r2]);q(add(J('chest'),mv(W[B.chest],[0,2.6,.1])),J('spine'),1.95,1.5);q(J('spine'),J('pelvis'),1.6,1.75);q(J('head'),add(J('head'),mv(W[B.head],[0,1.1,.1])),1.25,1.2);for(const s of['L','R'])q(J('thigh'+s),J('shin'+s),1.2,.9);return c};
let wind=[-6,1,-10];
function holdCloth(first){if(first){ca=cb=null;acc=0}for(const q of CL){const b=B[q.bone],w=W[b],r=R[b],x=X[b];const neu=q.neu&&!q.off;if(neu)q.neu=false;(first||neu?q.c.reset:q.c.hold)(w,r[0],r[1],r[2],x[0],x[1],x[2],FL+.05)}}
const HS_=1/90;let acc=0,time=0,ca=null,cb=null;
const between=(p,q,u)=>q.map((c,i)=>c.map((v,k)=>p[i][k]+(v-p[i][k])*u));
function cloth(dt){
  const h=HS_,was=acc;acc=Math.min(acc+dt,.05);holdCloth(false);const a1=caps(),b1=capsU();if(!ca){ca=a1;cb=b1}let i=0;
  while(acc>=h){acc-=h;time+=h;i++;const u=dt>0?clamp((i*h-was)/dt,0,1):1,a=u<1?between(ca,a1,u):a1,b=u<1?between(cb,b1,u):b1;
    coat.step(h,wind[0]*.5,wind[1]*.5,wind[2]*.8,time,a,FL+.06,5,u);sc1.step(h,wind[0]*5.0,wind[1]*11,wind[2]*.9,time,b,FL+.06,5,u);sc2.step(h,wind[0]*4.4,wind[1]*9,wind[2]*.8,time+3,b,FL+.06,5,u);if(!CL[3].off)cape.step(h,wind[0]*.7,wind[1]*2,wind[2]*1.5,time+1,b.concat(a),FL+.06,5,u)}
  ca=a1;cb=b1;
}
/* ---------------- light ---------------- */
const gl=cv.getContext('webgl2',{alpha:true,antialias:true,premultipliedAlpha:true,preserveDrawingBuffer:!!opt.keep,powerPreference:'low-power',failIfMajorPerformanceCaveat:!opt.soft});if(!gl)return null;
const v=M.v,nn=M.n,t=M.t,ao=M.ao,mt=M.m,bi=M.bi,bw=M.bw,NV=v.length/3;
const VS=`#version 300 es
layout(location=0)in vec3 aP;layout(location=1)in vec3 aN;layout(location=2)in vec4 aI;layout(location=3)in vec4 aW;layout(location=4)in vec2 aM;
uniform vec4 uB[${NB*3}];uniform mat4 uVP,uSM;uniform float uSk,uMir;invariant gl_Position;out vec3 vP,vN,vR;out vec4 vS;out float vA;flat out int vM;
void main(){vec4 p=vec4(aP,1.);vec3 q=vec3(0.),k=vec3(0.);
if(uSk>.5){for(int i=0;i<4;i++){float w=aW[i];if(w<=0.)continue;int b=int(aI[i])*3;q+=w*vec3(dot(uB[b],p),dot(uB[b+1],p),dot(uB[b+2],p));k+=w*vec3(dot(uB[b].xyz,aN),dot(uB[b+1].xyz,aN),dot(uB[b+2].xyz,aN));}vR=aP;}else{q=aP;k=aN;vR=aW.xyz;}
vP=q;vN=k;vA=aM.x;vM=int(aM.y+.5);vS=uSM*vec4(q,1.);if(uMir>.5)q.y=${(2*FL).toFixed(2)}-q.y;gl_Position=uVP*vec4(q,1.);}`;
/* noise and what is cut away: torn hems of the cloth, and the whole figure when he turns to shadow */
const NZ=`uniform highp sampler3D uN;
vec4 nz(vec3 x){vec3 i=floor(x),f=fract(x);f=f*f*(3.-2.*f);return texture(uN,(i+f+.5)/32.);}
float torn(vec3 r){float u=r.x*r.z;return .10*nz(vec3(u*.55,.5,r.z)).r+.05*nz(vec3(u*1.9,3.5,r.z)).g+.018*nz(vec3(u*6.,7.5,r.z)).b;}
float dust(vec3 p){return nz(p*1.15).r*.75+nz(p*3.1).g*.25;}`;
const SF=`#version 300 es
precision highp float;precision highp int;in vec3 vP,vN,vR;in vec4 vS;in float vA;flat in int vM;uniform float uDis;${NZ}
void main(){if((vM==7||vM==8)&&vR.z>5.&&vR.y>1.-torn(vR))discard;if(uDis>0.&&dust(vP)<uDis*1.1-.05)discard;}`;
const FS=`#version 300 es
precision highp float;precision highp int;precision highp sampler2DShadow;in vec3 vP,vN,vR;in vec4 vS;in float vA;flat in int vM;out vec4 o;
uniform vec3 uE,uK,uG,uG2,uKl,uKr,uSc,uLin,uEy,uTr;uniform sampler2DShadow uS;uniform float uGlow,uMir,uFi,uDis,uPu;uniform vec3 uFp;
const vec4 MA[13]=vec4[13](vec4(.0095,.010,.0155,0.),vec4(.085,.092,.122,1.),vec4(.62,.66,.74,1.),vec4(.004,.004,.007,0.),vec4(.0125,.0115,.015,0.),vec4(0.),vec4(.42,.38,.46,1.),vec4(.0085,.009,.0155,0.),vec4(.05,.014,.09,0.),vec4(.085,.092,.122,1.),vec4(.085,.092,.122,1.),vec4(.085,.092,.122,1.),vec4(.0075,.008,.0125,0.));
const vec4 MB[13]=vec4[13](vec4(.62,.45,0.,0.),vec4(.32,.0,0.,0.),vec4(.20,.0,0.,0.),vec4(.6,.05,0.,0.),vec4(.42,.22,0.,0.),vec4(1.,0.,1.,0.),vec4(.25,0.,0.,0.),vec4(.70,.70,0.,0.),vec4(.62,.80,0.,0.),vec4(.30,.0,0.,0.),vec4(.32,.0,0.,0.),vec4(.32,.0,0.,0.),vec4(.50,.9,0.,0.));
${NZ}
float box(vec3 r,vec3 d,vec3 u,vec2 s,float f){float z=dot(r,d);if(z<=0.)return 0.;vec3 a=normalize(cross(u,d)),b=cross(d,a);vec2 q=abs(vec2(dot(r,a),dot(r,b))/z);return smoothstep(s.x+f,s.x-f,q.x)*smoothstep(s.y+f,s.y-f,q.y);}
vec3 env(vec3 r,float g){float f=.10+g*1.1,e=1.-.35*g;vec3 c=mix(vec3(.006,.007,.011),vec3(.075,.085,.125),smoothstep(-.4,1.,r.y));
c+=vec3(1.75,1.8,1.95)*box(r,uK,vec3(0,1,0),vec2(.28,.42),f)*e;c+=uG*2.8*box(r,uKr,vec3(0,1,0),vec2(.18,.95),f)*e;c+=uG2*2.5*box(r,uKl,vec3(0,1,0),vec2(.18,.95),f)*e;c+=vec3(.42,.45,.54)*box(r,vec3(.05,.99,.1),vec3(0,0,1),vec2(.5,.35),f);return c;}
float sg(vec2 p,vec2 a,vec2 b){vec2 d=b-a;return length(p-a-d*clamp(dot(p-a,d)/dot(d,d),0.,1.));}
float li(float d,float w){float f=max(fwidth(d),1e-4);return 1.-smoothstep(w-f*.5,w+f,d);}
void main(){if(uMir>.5&&vP.y>${(FL+2.6).toFixed(2)})discard;bool cl=(vM==7||vM==8)&&vR.z>5.;float ed=1.;if(cl){ed=1.-torn(vR)-vR.y;if(ed<0.)discard;}
float bu=0.;if(uDis>0.){float q=dust(vP)-(uDis*1.1-.05);if(q<0.)discard;bu=(1.-smoothstep(0.,.10,q));}
vec3 N=normalize(vN),V=normalize(uE-vP);bool back=false;if(vM>=7&&vM<=8&&!gl_FrontFacing){N=-N;back=true;}vec4 a=MA[vM],b=MB[vM];
float fade=1.;if(uMir>.5)fade=.36*(1.-smoothstep(${FL.toFixed(2)},${(FL+2.6).toFixed(2)},vP.y));
if(b.z>.5){o=vec4((vR.y>20.?uEy:uG)*(1.5+1.1*uGlow),1.)*fade;return;}
/* fine wear, so that no surface is perfectly even */
float w0=nz(vR*5.).a;vec3 bump=nz(vR*17.).rgb-.5;N=normalize(N+bump*(vM==2?.012:a.w>.5?.035:cl?.05:vM==12?.42:.10));
float nv=dot(N,V);if(nv<.02){N=normalize(N+(.02-nv)*V);nv=.02;}
if(vM==8)a.rgb=uSc;if(vM==6)a.rgb=uTr;if(vM==7&&back&&cl)a.rgb=uLin;
float X=abs(vR.x),gr=0.,gw=0.;
if(vM==9&&vR.z>0.){float d=abs(vR.y-(6.42+.42*X));gr=li(d,.030);vec2 p=vec2(X,vR.y);
 float g1=min(sg(p,vec2(.34,7.28),vec2(1.02,7.42)),sg(p,vec2(1.02,7.42),vec2(1.72,8.16)));g1=min(g1,min(sg(p,vec2(.10,6.76),vec2(.10,6.02)),sg(p,vec2(.10,6.02),vec2(.34,5.72))));g1=min(g1,min(sg(p,vec2(.30,6.98),vec2(.78,6.96)),sg(p,vec2(.78,6.96),vec2(1.30,7.36))));gw=li(g1,.017)+.35*exp(-g1*g1*90.);}
else if(vM==11&&vR.z>.2){float c=X-mix(${(M.rest[14][0]).toFixed(3)},${(M.rest[15][0]).toFixed(3)},clamp((vR.y-(${(M.rest[14][1]).toFixed(3)}))/${(M.rest[15][1]-M.rest[14][1]).toFixed(3)},0.,1.));float y=vR.y+.9*abs(c);gr=max(li(abs(y+4.15),.028),li(abs(y+6.9),.028));float g1=min(max(abs(abs(c)-.30)-.0,abs(vR.y+5.5)-1.05),9.);gw=li(g1,.015)*.9;}
else if(vM==10){vec3 q=vec3(X,vR.yz)-vec3(${M.rest[7].map(v=>v.toFixed(3)).join(',')});vec3 fa=normalize(vec3(${M.rest[8].map(v=>v.toFixed(3)).join(',')})-vec3(${M.rest[7].map(v=>v.toFixed(3)).join(',')}));float t=dot(q,fa);vec3 ot=normalize(cross(normalize(vec3(${M.rest[7].map((v,i)=>(v-M.rest[6][i]).toFixed(3)).join(',')})),fa));float s=dot(q,ot);vec3 bk=cross(fa,ot);if(dot(q,bk)>0.){gr=li(abs(abs(s)-.26),.024);float g1=max(abs(s)-.0,abs(t-1.55)-.55);gw=li(max(abs(abs(s)-.0),abs(t-1.55)-.55),.018);}}
else if(cl){float su=min(vR.x,1.-vR.x)*vR.z;gr=0.;float d=min(abs(su-.16),abs(vR.y-.80)*9.);float t=(vM==7?li(d,.030):0.);if(!back&&t>0.){a=mix(a,vec4(uTr*.55,1.),t*.8);b.x=mix(b.x,.35,t);}}
else if(vM==7){vec3 q=vec3(X+.78,vR.y-10.42,vR.z-1.95);q.yz=vec2(q.y*.980-q.z*.199,q.z*.980+q.y*.199);float d=length(q/vec3(1.74,1.60,1.74));float t=li(abs(d-1.115)*1.6,.030);a=mix(a,vec4(uTr*.6,1.),t*.8);b.x=mix(b.x,.35,t);}
vec3 s=vS.xyz/vS.w*.5+.5;float sh=0.,bs=.0014+.0035*(1.-max(dot(N,uK),0.));for(int i=0;i<4;i++){vec2 q=vec2(float(i&1)-.5,float(i>>1)-.5)*1.9/1024.;sh+=texture(uS,vec3(s.xy+q,s.z-bs));}sh*=.25;
float ao=min(vA,1.);ao=ao*ao*.35+ao*.65;ao*=1.-.75*gr;vec3 al=a.rgb;float g=clamp(b.x+(w0-.5)*(a.w>.5?.16:.08),.08,1.);
float nl=dot(N,uK),kd=max((nl+.15)/1.15,0.)*sh;
vec3 d=vec3(2.7,2.72,2.85)*kd+mix(vec3(.03,.03,.045)+uG*.05,vec3(.22,.24,.33),N.y*.5+.5)*ao;
float ff=pow(1.-nv,5.);vec3 Rr=reflect(-V,N),F0=mix(vec3(.032),al*3.4,a.w),F=F0+(1.-F0)*ff*(1.-g*.6);
float kr=max(dot(N,uKr),0.),kl=max(dot(N,uKl),0.),r2=pow(1.-nv,2.4);
vec3 rim=(uG*kr+uG2*kl)*(.025+.95*r2)*(.20+.80*ao);
float so=mix(1.,ao,.85)*mix(.5,1.,sh);
vec3 c=al*(1.-a.w)*d+env(Rr,g)*F*so*(1.+a.w*.6)+rim*(a.w>.5?.30:.46+b.y*.5)*(vM==3?.10:1.)+al*b.y*pow(1.-nv,3.)*ao*3.;
c*=1.-.6*gr;c+=uG*gw*(.55+1.1*uPu)*(uMir>.5?.5:1.);
/* the light of eyes and stone on what is around them */
vec3 e0=vec3(X,vR.yz)-vec3(.335,10.58,1.75);if(!cl&&vM!=12&&vM!=2){c+=uEy*exp(-dot(e0,e0)*5.5)*.16*(vM==3?.4:1.);vec3 e1=vR-vec3(0.,7.28,2.35);c+=uG*exp(-dot(e1,e1)*4.5)*.20;}
if(uFi>0.){vec3 L=uFp-vP;float q=length(L);L/=q;float w=max((dot(N,L)+.2)/1.2,0.)*uFi/(1.+q*q*.03);c+=vec3(1.,.42,.12)*w*(al*(1.-a.w)*3.+F0*pow(max(dot(Rr,L),0.),8.)*3.+.02);}
c+=uG*bu*bu*3.;c=c*(2.51*c+.03)/(c*(2.43*c+.59)+.14);o=vec4(pow(clamp(c,0.,1.),vec3(1./2.2)),1.)*fade;}`;
const GV=`#version 300 es
layout(location=0)in vec2 aQ;uniform mat4 uVP;uniform vec3 uC,uA,uBv;out vec2 q;void main(){q=aQ;gl_Position=uVP*vec4(uC+uA*aQ.x+uBv*aQ.y,1.);}`;
/* k 0: soft light, 1: eye, 2: pool on the floor, 3: soft shadow on the floor, 4: fire */
const GF=`#version 300 es
precision highp float;in vec2 q;uniform vec4 uCo;uniform float uKi,uT,uP;out vec4 o;
float h(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}float n(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y);}
float fb(vec2 p){float a=.5,s=0.;for(int i=0;i<4;i++){s+=a*n(p);p=p*2.03+7.1;a*=.5;}return s;}
void main(){float r=length(q);vec4 c=vec4(0.);
if(uKi<.5){float a=pow(max(1.-r,0.),2.4);c=vec4(uCo.rgb*a*uCo.a,0.);}
else if(uKi<1.5){vec2 p=q;p.y-=p.x*.34;float lid=mix(.015,.34,uP),k=1.-p.x*p.x;float up=lid*k*(.80-.34*p.x),dn=-lid*k*(1.05+.10*p.x);float e=min(up-p.y,p.y-dn);float a=smoothstep(-.02,.09,e)*step(abs(p.x),1.);c=vec4(mix(uCo.rgb,vec3(1.),smoothstep(.04,.24,e)*.9)*a*uCo.a,a);}
else if(uKi<2.5){float a=pow(max(1.-r,0.),1.7);c=vec4(uCo.rgb*a*uCo.a,0.);}
else if(uKi<3.5){float a=(1.-smoothstep(.1,1.,r))*uCo.a;c=vec4(0.,0.,0.,a);}
else{vec2 p=q*vec2(1.,.5)+vec2(0.,.5);float y=p.y;float w=fb(vec2(p.x*3.+3.,y*3.2-uT*2.1))*.9+fb(vec2(p.x*7.,y*6.-uT*3.4))*.35;p.x+=(fb(vec2(y*2.6-uT*1.7,4.))-.45)*.55*y;float s=1.02-abs(p.x)*(1.25+y*1.35)-y*1.02+w*.78-.42;s*=smoothstep(0.,.10,y+.08*(1.-abs(p.x)));float a=smoothstep(.0,.30,s);vec3 k=mix(vec3(1.,.16,.02),vec3(1.,.78,.30),smoothstep(.1,.65,s));c=vec4(k*a,a*.55)*uCo.a*smoothstep(0.,.06,y);}
o=c;}`;
/* ---------------- the air: flames, wind, sparks, a ripple on the ground, and in the quote scene light and mist ----------------
   All of it lies in the plane he stands in and moves by his clock, so it slows down and stands still with him. The flames are soft: they are drawn on a small picture
   (a quarter of the size each way) and laid behind him; the small lights are one drawing. */
const AV=`#version 300 es
layout(location=0)in vec2 aQ;out vec2 q;void main(){q=aQ;gl_Position=vec4(aQ,0.,1.);}`;
const AF=`#version 300 es
precision highp float;precision highp int;in vec2 q;uniform vec4 uM,uF;uniform vec3 uG,uG2;out vec4 o;${NZ}
void main(){vec2 p=vec2(q.x*uM.x-uM.z,q.y*uM.y+uM.w);float y=p.y/uF.z,t=uF.x;o=vec4(0.);if(y<0.||y>1.3)return;
/* three layers of the same rising air, each finer and faster, each bent by the one before */
vec4 a=nz(vec3(p.x*.21,p.y*.075-t*.60,t*.16)),b=nz(vec3(p.x*.50+a.g*1.5,p.y*.14-t*1.10,t*.27+9.)),c=nz(vec3(p.x*1.25+b.g*1.4,p.y*.27-t*1.95,t*.45+4.));
float x=p.x+(a.b-.5)*5.*y,w=uF.w*(1.15-.55*y),d=x/w;d*=d;
float f=1.02-y*1.22-d*.80+(a.r-.5)*1.55+(b.r-.5)*1.45+(c.r-.5)*.80,e=smoothstep(0.,.20,f),i=smoothstep(.1,1.15,f);
float edge=e*(1.-smoothstep(.12,.55,f)),low=smoothstep(0.,.07,y);
vec3 k=mix(uG2*.55,uG,smoothstep(.0,.8,f))*(e*.26+i*.62)+mix(uG,vec3(1.),.25)*edge*.30+uG*.16*exp(-d*2.2-y*y*9.);
k*=low*uF.y*(1.-smoothstep(.55,1.08,y));o=vec4(k,max(k.r,max(k.g,k.b)));}`;
const AC=`#version 300 es
precision highp float;in vec2 q;uniform sampler2D uT;out vec4 o;void main(){vec4 c=texture(uT,q*.5+.5);float n=fract(sin(dot(gl_FragCoord.xy,vec2(12.99,78.23)))*43758.55)-.5;o=c.a<.004?vec4(0.):max(c+n/255.,0.);}`;
const PV=`#version 300 es
layout(location=0)in vec2 aQ;layout(location=1)in vec4 aC;layout(location=2)in vec4 aK;layout(location=3)in float aT;uniform vec4 uM;out vec2 q;out vec4 k;flat out float ty;
void main(){q=aQ;k=aK;ty=aT;gl_Position=vec4((aC.x+uM.z+aQ.x*aC.z)/uM.x,(aC.y-uM.w+aQ.y*aC.w)/uM.y,0.,1.);}`;
/* 0: soft light, 1: a streak of wind, bright in front, 2: a ring */
const PF=`#version 300 es
precision highp float;in vec2 q;in vec4 k;flat in float ty;out vec4 o;void main(){float r=length(q),a;
if(ty<.5)a=pow(max(1.-r,0.),2.4);else if(ty<1.5){float u=q.x*.5+.5;a=smoothstep(0.,.05,u)*pow(1.-u,1.6)*(1.-q.y*q.y)*(1.-q.y*q.y);}else a=smoothstep(.70,.92,r)*(1.-smoothstep(.93,1.,r));
vec3 c=k.rgb*a*k.a;o=vec4(c,max(c.r,max(c.g,c.b)));}`;
const px=gl.getExtension('KHR_parallel_shader_compile'),sh=(ty,s)=>{const x=gl.createShader(ty);gl.shaderSource(x,s);gl.compileShader(x);return x};
const prog=(a,b)=>{const p=gl.createProgram(),x=[sh(gl.VERTEX_SHADER,a),sh(gl.FRAGMENT_SHADER,b)];x.forEach(q=>gl.attachShader(p,q));gl.linkProgram(p);return{p,x,u:{}}};
const P=prog(VS,FS),D=prog(VS,SF),G=prog(GV,GF),Q=prog(AV,AF),C=prog(AV,AC),T=prog(PV,PF),PR=[P,D,G,Q,C,T];
/* the graphics driver builds them side by side; asking too early would hold up the whole screen */
let linked=false;const busy=()=>!linked&&!!px&&PR.some(q=>!gl.getProgramParameter(q.p,px.COMPLETION_STATUS_KHR));
const link=()=>{if(linked)return;linked=true;for(const q of PR){if(!gl.getProgramParameter(q.p,gl.LINK_STATUS))throw new Error(gl.getProgramInfoLog(q.p)+q.x.map(x=>gl.getShaderInfoLog(x)).join(' '));const c=gl.getProgramParameter(q.p,gl.ACTIVE_UNIFORMS);for(let i=0;i<c;i++){const k=gl.getActiveUniform(q.p,i).name.replace('[0]','');q.u[k]=gl.getUniformLocation(q.p,k)}}};
const buf=(d,l,s,ty,st,of,us)=>{const b=gl.createBuffer();gl.bindBuffer(gl.ARRAY_BUFFER,b);gl.bufferData(gl.ARRAY_BUFFER,d,us||gl.STATIC_DRAW);if(l!=null){gl.enableVertexAttribArray(l);gl.vertexAttribPointer(l,s,ty||gl.FLOAT,false,st||0,of||0)}return b};
const vao=gl.createVertexArray();gl.bindVertexArray(vao);buf(v,0,3);buf(nn,1,3);buf(bi,2,4,gl.UNSIGNED_BYTE);buf(bw,3,4);const am=new Float32Array(NV*2);for(let i=0;i<NV;i++){am[i*2]=ao[i];am[i*2+1]=mt[i]}buf(am,4,2);
/* what the floor can mirror: only what stands low (feet, shins, sword, animal). Kept as a second, shorter list of triangles */
const LOW=new Set(['thighL','thighR','shinL','shinR','footL','footR','toeL','toeR','sword','item','petB','petH','petT','petL','petR'].map(k=>B[k])),tl=[],lowOf={};
for(const k in M.parts){const p=M.parts[k],s0=tl.length;for(let i=p[2];i<p[2]+p[3];i+=3){let on=false;for(let j=0;j<3&&!on;j++){const q=t[i+j]*4;for(let w=0;w<4;w++)if(bw[q+w]>.25&&LOW.has(bi[q+w])){on=true;break}}if(on)tl.push(t[i],t[i+1],t[i+2])}lowOf[k]=[s0,tl.length-s0]}
const il=gl.createBuffer(),ib=gl.createBuffer();gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,ib);gl.bufferData(gl.ELEMENT_ARRAY_BUFFER,t,gl.STATIC_DRAW);gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,il);gl.bufferData(gl.ELEMENT_ARRAY_BUFFER,new Uint32Array(tl),gl.STATIC_DRAW);
for(const q of CL){q.vao=gl.createVertexArray();gl.bindVertexArray(q.vao);q.vb=buf(q.c.out,0,3,gl.FLOAT,24,0,gl.DYNAMIC_DRAW);gl.enableVertexAttribArray(1);gl.vertexAttribPointer(1,3,gl.FLOAT,false,24,12);const a=new Float32Array(q.c.N*q.c.M*2);for(let j=0;j<q.c.M;j++)for(let i=0;i<q.c.N;i++){a[(j*q.c.N+i)*2]=q.lin?.42+.58*Math.pow(j/q.c.M,.6):.55+.45*j/q.c.M;a[(j*q.c.N+i)*2+1]=q.mat}buf(a,4,2);const w=new Float32Array(q.c.N*q.c.M*4);for(let j=0;j<q.c.M;j++)for(let i=0;i<q.c.N;i++)w.set([i/(q.c.N-1),j/(q.c.M-1),q.w,0],(j*q.c.N+i)*4);buf(w,3,4);q.ib=gl.createBuffer();gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,q.ib);gl.bufferData(gl.ELEMENT_ARRAY_BUFFER,q.c.idx,gl.STATIC_DRAW)}
const qv=gl.createVertexArray();gl.bindVertexArray(qv);buf(new Float32Array([-1,-1,1,-1,-1,1,1,1]),0,2);gl.bindVertexArray(null);
const st=gl.createTexture();gl.bindTexture(gl.TEXTURE_2D,st);gl.texImage2D(gl.TEXTURE_2D,0,gl.DEPTH_COMPONENT24,1024,1024,0,gl.DEPTH_COMPONENT,gl.UNSIGNED_INT,null);for(const [k,x] of[[gl.TEXTURE_MIN_FILTER,gl.LINEAR],[gl.TEXTURE_MAG_FILTER,gl.LINEAR],[gl.TEXTURE_COMPARE_MODE,gl.COMPARE_REF_TO_TEXTURE],[gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE],[gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE]])gl.texParameteri(gl.TEXTURE_2D,k,x);
const sf=gl.createFramebuffer();gl.bindFramebuffer(gl.FRAMEBUFFER,sf);gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.DEPTH_ATTACHMENT,gl.TEXTURE_2D,st,0);gl.drawBuffers([gl.NONE]);gl.bindFramebuffer(gl.FRAMEBUFFER,null);
/* the table of noise: 32 x 32 x 32 points of four chance values each, always the same */
const nt=gl.createTexture();{const d=new Uint8Array(32*32*32*4);let r=20261;for(let i=0;i<d.length;i++){r=(r*48271)%2147483647;d[i]=r>>>9&255}gl.bindTexture(gl.TEXTURE_3D,nt);gl.texImage3D(gl.TEXTURE_3D,0,gl.RGBA8,32,32,32,0,gl.RGBA,gl.UNSIGNED_BYTE,d);for(const k of[gl.TEXTURE_MIN_FILTER,gl.TEXTURE_MAG_FILTER])gl.texParameteri(gl.TEXTURE_3D,k,gl.LINEAR);for(const k of[gl.TEXTURE_WRAP_S,gl.TEXTURE_WRAP_T,gl.TEXTURE_WRAP_R])gl.texParameteri(gl.TEXTURE_3D,k,gl.REPEAT)}
/* the small picture of the flames, and the list of small lights */
let fw=0,fh=0;const ft=gl.createTexture(),ff=gl.createFramebuffer(),LN=64,ld=new Float32Array(LN*9),lv=gl.createVertexArray(),lb=gl.createBuffer();
gl.bindVertexArray(lv);buf(new Float32Array([-1,-1,1,-1,-1,1,1,1]),0,2);gl.bindBuffer(gl.ARRAY_BUFFER,lb);gl.bufferData(gl.ARRAY_BUFFER,ld.byteLength,gl.DYNAMIC_DRAW);[[1,4,0],[2,4,16],[3,1,32]].forEach(q=>{gl.enableVertexAttribArray(q[0]);gl.vertexAttribPointer(q[0],q[1],gl.FLOAT,false,36,q[2]);gl.vertexAttribDivisor(q[0],1)});gl.bindVertexArray(null);
/* o: {t, flame, high, wide, back:[[x,y,rx,ry,r,g,b,a,kind]…], front:[…]}; x from his middle, y from the ground */
function air(o,map,g,g2){
  gl.disable(gl.DEPTH_TEST);gl.depthMask(false);
  const lights=(l)=>{const n=Math.min(l.length,LN);if(!n)return;for(let i=0;i<n;i++)ld.set(l[i],i*9);gl.useProgram(T.p);gl.uniform4fv(T.u.uM,map);gl.bindVertexArray(lv);gl.bindBuffer(gl.ARRAY_BUFFER,lb);gl.bufferSubData(gl.ARRAY_BUFFER,0,ld.subarray(0,n*9));gl.drawArraysInstanced(gl.TRIANGLE_STRIP,0,4,n)};
  if(o.flame>.01){
    const w=Math.max(2,cv.width+3>>2),h=Math.max(2,cv.height+3>>2);gl.bindTexture(gl.TEXTURE_2D,ft);
    if(w!==fw||h!==fh){fw=w;fh=h;gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA8,w,h,0,gl.RGBA,gl.UNSIGNED_BYTE,null);for(const [k,x] of[[gl.TEXTURE_MIN_FILTER,gl.LINEAR],[gl.TEXTURE_MAG_FILTER,gl.LINEAR],[gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE],[gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE]])gl.texParameteri(gl.TEXTURE_2D,k,x)}
    gl.disable(gl.BLEND);gl.bindFramebuffer(gl.FRAMEBUFFER,ff);gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.COLOR_ATTACHMENT0,gl.TEXTURE_2D,ft,0);gl.viewport(0,0,w,h);gl.useProgram(Q.p);gl.uniform1i(Q.u.uN,1);gl.uniform4fv(Q.u.uM,map);gl.uniform4f(Q.u.uF,o.t,o.flame,o.high,o.wide);gl.uniform3fv(Q.u.uG,g);gl.uniform3fv(Q.u.uG2,g2);gl.bindVertexArray(qv);gl.drawArrays(gl.TRIANGLE_STRIP,0,4);
    gl.bindFramebuffer(gl.FRAMEBUFFER,null);gl.viewport(0,0,cv.width,cv.height);
  }
  /* behind him: only where nothing has been drawn yet */
  gl.enable(gl.BLEND);gl.blendFunc(gl.ONE_MINUS_DST_ALPHA,gl.ONE);lights(o.back||[]);
  if(o.flame>.01){gl.useProgram(C.p);gl.uniform1i(C.u.uT,0);gl.bindVertexArray(qv);gl.drawArrays(gl.TRIANGLE_STRIP,0,4)}
  gl.blendFunc(gl.ONE,gl.ONE_MINUS_SRC_ALPHA);lights(o.front||[]);gl.bindTexture(gl.TEXTURE_2D,st);
}
/* which parts are drawn */
let ranges=[],lows=[];const show=f=>{ranges=[];lows=[];const put=(r,a,n)=>{if(!n)return;const l=r[r.length-1];if(l&&l[0]+l[1]===a)l[1]+=n;else r.push([a,n])};for(const k in M.parts){if(!f(k))continue;const p=M.parts[k];put(ranges,p[2],p[3]);put(lows,lowOf[k][0],lowOf[k][1])}};show(()=>true);
const PLATED=['chest','chestrim','core','setting','bracer','cuff','belly','bellyrim'],HEAVY=['pauldron','rim','elbow','knee','greave','sabaton','tasset'],base=k=>k.replace(/(R|2)$/,'');
const WPN={dagger:['dagger','dguard','dgrip'],twin:['dagger','dguard','dgrip'],blade:['blade','rune','guard','grip','pommel'],scythe:['pole','sblade','srune'],none:[]};
/* g: {hood,body,weapon,pet,item} by their short names */
function dress(g){
  const w=WPN[g.weapon||'blade']||[],bd=g.body||'armor';item=g.item||(g.weapon==='twin'?'dagger':'');pet.k=g.pet&&g.pet!=='none'?g.pet:'';
  show(k=>{const b=base(k);if(b==='mask')return g.hood!=='plain';if(b==='horns')return g.hood==='horn';if(b==='crown'||b==='crownstone')return g.hood==='crown';if(b==='halo')return g.hood==='halo';
    if(/2$/.test(k))return item==='dagger'&&g.weapon==='twin';if(['dagger','dguard','dgrip','blade','rune','guard','grip','pommel','pole','sblade','srune'].includes(b))return w.includes(b);if(b==='flask'||b==='flaskglow')return item==='flask';if(b==='bar'||b==='logs')return item===b;
    if(/^(wolf|raven|drake)_/.test(k))return k.startsWith(pet.k+'_')&&!!pet.k;
    if(PLATED.includes(b))return bd!=='robe'||b==='cuff';if(HEAVY.includes(b))return bd==='armor'||bd==='regalia'||(bd==='cape'&&(b==='pauldron'||b==='rim'));return true});
  const off=!(bd==='cape'||bd==='regalia');if(CL[3].off&&!off)CL[3].neu=true;CL[3].off=off;   /* put on just now: it begins where he is */
}
const EY=[[.335,10.60,1.70],[-.335,10.60,1.70]];
function draw(a,c){
  c=c||{};const yaw=c.yaw||0,pit=c.pitch||0,ds=c.dist||78,ct=c.at||[0,1.2,0],e=add(ct,[sin(yaw)*cos(pit)*ds,sin(pit)*ds,cos(yaw)*cos(pit)*ds]),vw=look(e,ct,[0,1,0]),vp=m4(persp(c.fov||.32,cv.width/cv.height,20,160),vw);
  const cy=cos(yaw),sy=sin(yaw),tu=q=>[q[0]*cy+q[2]*sy,q[1],-q[0]*sy+q[2]*cy],K=nrm(tu([-.55,.74,.60])),Kr=nrm(tu([.95,.14,-.42])),Kl=nrm(tu([-.95,.12,-.46])),sm=m4(orth(13,13,10,70),look(add([0,1.2,0],mul(K,40)),[0,1.2,0],[0,1,0]));
  const g=c.g||[.21,.88,1],g2=c.g2||[.50,.40,1],x=OF.x;
  for(const q of CL){if(q.off)continue;gl.bindBuffer(gl.ARRAY_BUFFER,q.vb);gl.bufferData(gl.ARRAY_BUFFER,q.c.skin(acc/HS_),gl.DYNAMIC_DRAW)}
  link();gl.activeTexture(gl.TEXTURE1);gl.bindTexture(gl.TEXTURE_3D,nt);gl.activeTexture(gl.TEXTURE0);gl.bindTexture(gl.TEXTURE_2D,st);
  const scene=(pr,low)=>{gl.uniform1i(pr.u.uN,1);gl.uniform1f(pr.u.uSk,1);gl.bindVertexArray(vao);gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,low?il:ib);for(const r of low?lows:ranges)gl.drawElements(gl.TRIANGLES,r[1],gl.UNSIGNED_INT,r[0]*4);gl.uniform1f(pr.u.uSk,0);for(const q of CL){if(q.off)continue;gl.bindVertexArray(q.vao);gl.drawElements(gl.TRIANGLES,q.c.idx.length,gl.UNSIGNED_SHORT,0)}};
  gl.enable(gl.DEPTH_TEST);gl.disable(gl.BLEND);gl.depthMask(true);
  gl.useProgram(D.p);gl.uniform1f(D.u.uDis,c.dis||0);gl.uniform4fv(D.u.uB,U);gl.uniformMatrix4fv(D.u.uVP,false,sm);gl.uniform1f(D.u.uMir,0);gl.bindFramebuffer(gl.FRAMEBUFFER,sf);gl.viewport(0,0,1024,1024);gl.clear(gl.DEPTH_BUFFER_BIT);gl.enable(gl.POLYGON_OFFSET_FILL);gl.polygonOffset(2,4);scene(D);gl.disable(gl.POLYGON_OFFSET_FILL);
  gl.bindFramebuffer(gl.FRAMEBUFFER,null);gl.viewport(0,0,cv.width,cv.height);gl.clearColor(0,0,0,0);gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);
  const quad=(k,ce,u,w,co,p)=>{gl.uniform1f(G.u.uKi,k);gl.uniform3fv(G.u.uC,ce);gl.uniform3fv(G.u.uA,u);gl.uniform3fv(G.u.uBv,w);gl.uniform4fv(G.u.uCo,co);if(G.u.uP)gl.uniform1f(G.u.uP,p||0);gl.drawArrays(gl.TRIANGLE_STRIP,0,4)};
  const G0=()=>{gl.useProgram(G.p);gl.uniformMatrix4fv(G.u.uVP,false,vp);if(G.u.uT)gl.uniform1f(G.u.uT,time);gl.bindVertexArray(qv);gl.enable(gl.BLEND);gl.blendFunc(gl.ONE,gl.ONE_MINUS_SRC_ALPHA);gl.depthMask(false)};
  const F0=add([X[0][0],FL+.02,X[0][2]],[0,0,0]);
  const main=(mi)=>{gl.useProgram(P.p);gl.uniform4fv(P.u.uB,U);gl.uniformMatrix4fv(P.u.uVP,false,vp);gl.uniformMatrix4fv(P.u.uSM,false,sm);gl.uniform1f(P.u.uMir,mi);gl.uniform3fv(P.u.uE,e);gl.uniform3fv(P.u.uK,K);gl.uniform3fv(P.u.uKr,Kr);gl.uniform3fv(P.u.uKl,Kl);gl.uniform3fv(P.u.uG,g);gl.uniform3fv(P.u.uG2,g2);gl.uniform3fv(P.u.uSc,c.sc||[.05,.014,.09]);gl.uniform3fv(P.u.uLin,c.lin||[.060,.018,.115]);gl.uniform1f(P.u.uGlow,c.glow||0);gl.uniform1i(P.u.uS,0);gl.uniform1f(P.u.uFi,c.fire||0);gl.uniform1f(P.u.uDis,c.dis||0);gl.uniform1f(P.u.uPu,c.pulse||0);gl.uniform3fv(P.u.uEy,(c.eye||[.62,.90,1]).map(v=>v*a[x+5]));gl.uniform3fv(P.u.uTr,c.trim||[.42,.38,.46]);gl.uniform3fv(P.u.uFp,c.fp||[4,-7,5]);scene(P,mi&&X[0][1]>-3)};
  /* floor: the figure mirrored, then a pool of light and his shadow over it */
  if(!c.bare){gl.disable(gl.BLEND);main(1);G0();gl.disable(gl.DEPTH_TEST);quad(2,F0,tu([9.5,0,0]),tu([0,0,9.5]),[...g,.20*(c.pool==null?1:c.pool)]);for(const s of['L','R']){const f=X[B['foot'+s]],hh=clamp(1-(f[1]-FL-.8)/4,0,1);quad(3,[f[0],FL+.02,f[2]+.5],[1.7,0,0],[0,0,2.3],[0,0,0,.85*hh])}gl.enable(gl.DEPTH_TEST);gl.depthMask(true);gl.clear(gl.DEPTH_BUFFER_BIT)}
  /* first only how far away everything is, then the light: so every dot of the screen is lit once, however many plates lie behind each other */
  gl.disable(gl.BLEND);gl.colorMask(false,false,false,false);gl.useProgram(D.p);gl.uniformMatrix4fv(D.u.uVP,false,vp);
  /* the first depth lies a hair further back, so a chip that reckons the two rounds a little differently never leaves a hole in him */
  gl.enable(gl.POLYGON_OFFSET_FILL);gl.polygonOffset(.4,2);scene(D);gl.disable(gl.POLYGON_OFFSET_FILL);gl.colorMask(true,true,true,true);main(0);
  /* eyes: painted on the face, with their light in the air */
  G0();const lid=clamp(1-a[x+4],0,1),el=a[x+5]*(.35+.65*lid),ey=c.eye||[.62,.90,1],Hw=W[B.head],Hx=X[B.head],r=[vw[0],vw[4],vw[8]],u=[vw[1],vw[5],vw[9]];
  if(!c.noeye)for(let i=0;i<2;i++){const s=i?-1:1,q=add(Hx,mv(Hw,sub(EY[i],R[B.head]))),fw=mv(Hw,nrm([s*.34,0,1]));if(dot(fw,nrm(sub(e,q)))<.12)continue;const hx=mv(Hw,nrm([s*.94,0,-.34])),hy=mv(Hw,[0,1,0]);quad(1,add(q,mul(fw,.10)),mul(hx,.36),mul(hy,.36),[...ey,clamp(el*1.1,0,1)],lid);quad(0,add(q,mul(fw,.35)),mul(r,1.15),mul(u,.85),[...ey,.50*el])}
  if(c.glowSword){const sw=B.sword,m=add(X[sw],mv(W[sw],[0,-4.4,0])),d=mv(W[sw],[0,1,0]),sx=perp(sub(e,m),d),w=nrm(crs(d,sx));quad(0,m,mul(w,1.3),mul(d,5.4),[...g,.55*c.glowSword])}
  if(c.core!==0){const q=add(X[B.chest],mv(W[B.chest],sub([0,7.28,2.45],R[B.chest])));if(dot(mv(W[B.chest],[0,0,1]),nrm(sub(e,q)))>.1)quad(0,q,mul(r,1.1),mul(u,1.1),[...g,.40])}
  if(c.fire){quad(4,add(c.fp||[4,-7,5],[0,.55,0]),mul(r,1.9),[0,2.5,0],[1,1,1,c.fire]);quad(0,c.fp||[4,-7,5],mul(r,4.5),mul(u,4.5),[1,.42,.12,.35*c.fire])}
  if(c.air){const hh=Math.tan((c.fov||.32)/2)*ds;air(c.air,[hh*cv.width/cv.height,hh,dot(sub(X[0],ct),r),ct[1]-FL],g,g2)}
  gl.depthMask(true);gl.disable(gl.BLEND);gl.bindVertexArray(null);
}
return{busy,link,sheath:v=>{WS=v},lerp:()=>acc/HS_,dress,pet,hands:(b,f,d)=>{barW=b;flip=!!f;idir=d||null},logs:p=>{logsAt=p},pose,solve,cloth,holdCloth,draw,show,CL,OF,NP,W,X,B,R,gl,FL,setWind:w=>{wind=w},GR,M,caps};
}
