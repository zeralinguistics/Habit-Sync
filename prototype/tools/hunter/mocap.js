/* turns recordings of real people (CMU motion capture, .bvh) into poses of the hunter: body and head turn as theirs did, hands and feet are led to where theirs were,
   scaled to his size. Used by clips.js (writes the app's clips) and sheet.js (draws them to look at). */
const fs=require('fs'),path=require('path');
const DIR=process.env.CMU||'/home/user/una-dinosauria/cmu-mocap/data';
const rad=Math.PI/180,mm=(a,b)=>{const r=new Array(9);for(let i=0;i<3;i++)for(let j=0;j<3;j++)r[i*3+j]=a[i*3]*b[j]+a[i*3+1]*b[3+j]+a[i*3+2]*b[6+j];return r},mv=(a,v)=>[a[0]*v[0]+a[1]*v[1]+a[2]*v[2],a[3]*v[0]+a[4]*v[1]+a[5]*v[2],a[6]*v[0]+a[7]*v[1]+a[8]*v[2]],tr=a=>[a[0],a[3],a[6],a[1],a[4],a[7],a[2],a[5],a[8]],
  R={X:a=>{const c=Math.cos(a),s=Math.sin(a);return[1,0,0,0,c,-s,0,s,c]},Y:a=>{const c=Math.cos(a),s=Math.sin(a);return[c,0,s,0,1,0,-s,0,c]},Z:a=>{const c=Math.cos(a),s=Math.sin(a);return[c,-s,0,s,c,0,0,0,1]}},
  add=(a,b)=>[a[0]+b[0],a[1]+b[1],a[2]+b[2]],sub=(a,b)=>[a[0]-b[0],a[1]-b[1],a[2]-b[2]],mul=(a,s)=>[a[0]*s,a[1]*s,a[2]*s],dot=(a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2],len=a=>Math.hypot(a[0],a[1],a[2]),nrm=a=>mul(a,1/(len(a)||1)),mix=(a,b,t)=>a+(b-a)*t,ss=(a,b,x)=>{const t=Math.max(0,Math.min(1,(x-a)/(b-a)));return t*t*(3-2*t)};
const deg=m=>{const x=Math.asin(Math.max(-1,Math.min(1,-m[5])));return[x,Math.atan2(m[2],m[8]),Math.atan2(m[3],m[4])]};   /* back to the three angles of eu() in h3-engine.js */
function load(id){
  const f=path.join(DIR,('00'+id.split('_')[0]).slice(-3),id+'.bvh'),L=fs.readFileSync(f,'utf8').split(/\r?\n/);let i=0;const J=[],st=[];
  for(;!/^MOTION/.test(L[i]);i++){const w=L[i].trim().split(/\s+/);if(w[0]==='ROOT'||w[0]==='JOINT')J.push({n:w[1],p:st.length?st[st.length-1]:-1,ch:[]}),st.push(J.length-1);else if(w[0]==='End')J.push({n:'end',p:st[st.length-1],ch:[]}),st.push(J.length-1);else if(w[0]==='}')st.pop();else if(w[0]==='OFFSET')J[st[st.length-1]].o=w.slice(1,4).map(Number);else if(w[0]==='CHANNELS')J[st[st.length-1]].ch=w.slice(2)}
  const n=+L[i+1].split(/\s+/)[1],dt=+L[i+2].split(/\s+/).pop(),F=[];for(let k=0;k<n;k++)F.push(L[i+3+k].trim().split(/\s+/).map(Number));return{J,F,dt,id};
}
function fk(B,k){
  const v=B.F[k],W=[],X=[];let c=0;
  B.J.forEach((j,i)=>{let r=[1,0,0,0,1,0,0,0,1],t=[0,0,0];for(const h of j.ch){const a=v[c++];if(/position/.test(h))t['XYZ'.indexOf(h[0])]=a;else r=mm(r,R[h[0]](a*rad))}
    if(j.p<0){W[i]=r;X[i]=add(j.o,t)}else{W[i]=mm(W[j.p],r);X[i]=add(X[j.p],mv(W[j.p],j.o))}});
  return{W,X};
}
/* o: {from,to (seconds), fps}; H: his skeleton {bones, rest}. Gives a list of poses as named numbers */
function retarget(id,o,H){
  const B=load(id),ix={};B.J.forEach((j,i)=>{if(!(j.n in ix))ix[j.n]=i});const T=fk(B,0),hb=k=>H.rest[H.bones.indexOf(k)],q=(P,k)=>P.X[ix[k]];
  const legT=len(sub(q(T,'LeftUpLeg'),q(T,'LeftLeg')))+len(sub(q(T,'LeftLeg'),q(T,'LeftFoot'))),legH=len(sub(hb('thighL'),hb('shinL')))+len(sub(hb('shinL'),hb('footL'))),S=legH/legT;
  const armT=len(sub(q(T,'LeftArm'),q(T,'LeftForeArm')))+len(sub(q(T,'LeftForeArm'),q(T,'LeftHand'))),armH=len(sub(hb('uarmL'),hb('farmL')))+len(sub(hb('farmL'),hb('handL')));
  const a0=Math.round((o.from||0)/B.dt),a1=Math.min(B.F.length-1,Math.round((o.to||1e9)/B.dt)),step=1/(o.fps||30)/B.dt,Ps=[];for(let k=a0;k<=a1;k+=step)Ps.push(fk(B,Math.round(k)));
  /* the floor under his feet, the place he stands and the way he looks at the start */
  let fl=1e9;for(const P of Ps)for(const k of['LeftFoot','RightFoot'])fl=Math.min(fl,q(P,k)[1]);
  const d0=Ps.reduce((s,P)=>{const g=mm(P.W[ix.Hips],tr(T.W[ix.Hips]));return[s[0]+g[2],0,s[2]+g[8]]},[0,0,0]),yaw=o.keepYaw?0:-Math.atan2(d0[0],d0[2])+(o.yaw||0),Y=R.Y(yaw);
  const mid=Ps.reduce((s,P)=>add(s,mul(q(P,'Hips'),1/Ps.length)),[0,0,0]);
  const hipOff=sub(hb('pelvis'),[0,0,0]),out=[];
  for(const P of Ps){
    const G=k=>mm(Y,mm(P.W[ix[k]],tr(T.W[ix[k]]))),pos=k=>mv(Y,sub(q(P,k),[mid[0],fl,mid[2]]));
    const gp=G('Hips'),gs=G('LowerBack'),gc=G('Spine1'),gn=G('Neck1'),gh=G('Head'),a={};
    /* the pelvis: as high above the ankles as theirs, in his size */
    const hipT=mul(add(pos('LeftUpLeg'),pos('RightUpLeg')),.5),hipH=mul(add(hb('thighL'),hb('thighR')),.5),up=mv(gp,sub(hb('pelvis'),hipH)),pel=add([hipT[0]*S,hipT[1]*S-8.32,hipT[2]*S],up);
    a.p=sub(pel,hb('pelvis'));a.pr=deg(gp);a.s=deg(mm(tr(gp),gs));a.c=deg(mm(tr(gs),gc));a.n=deg(mm(tr(gc),gn));a.h=deg(mm(tr(gn),gh));
    for(const [s,L] of[['L','Left'],['R','Right']]){
      const z=s==='L'?1:-1,wx=(Math.abs(hb('thighL')[0])-len(sub(q(T,'LeftUpLeg'),q(T,'RightUpLeg')))*S/2)*z,f=pos(L+'Foot'),side=mv(gp,[wx,0,0]);a['f'+s]=[f[0]*S+side[0],f[1]*S-8.32,f[2]*S+side[2]];
      const gf=G(L+'Foot'),gt=G(L+'ToeBase'),e=deg(gf);a['f'+s+'r']=[e[0],e[1],deg(mm(tr(gf),gt))[0]];
      const kn=pos(L+'Leg'),hp=pos(L+'UpLeg'),pole=(m,x,y)=>{const d=nrm(sub(y,x)),v=sub(m,x);return sub(v,mul(d,dot(v,d)))};a['k'+s]=pole(kn,hp,f);if(len(a['k'+s])<.35)a['k'+s]=mv(gp,[.2*z,0,1]);a['k'+s]=nrm(a['k'+s]);
      /* the hand: from the shoulder when it is out, from the middle of the chest when it is near the body or the other hand */
      const sh=pos(L+'Arm'),el=pos(L+'ForeArm'),ha=pos(L+'Hand'),shH=add(pel,mv(gc,sub(hb('uarm'+s),hb('pelvis')))),far=add(shH,mul(sub(ha,sh),armH/armT)),c0=pos('Spine1'),near=add(add(pel,mv(gp,sub(hb('chest'),hb('pelvis')))),mul(sub(ha,c0),S)),lat=mv(tr(gc),sub(ha,c0))[0]*z/armT,w=ss(.05,.38,lat);
      a['h'+s]=[0,1,2].map(i=>mix(near[i],far[i],w));a['o'+s]=nrm(pole(el,sh,ha));if(len(pole(el,sh,ha))<.4)a['o'+s]=nrm(mv(gc,[.6*z,-.3,-.8]));
    }
    out.push(a);
  }
  /* soften the shake of the markers */
  const sg=(o.soft==null?.05:o.soft)*(o.fps||30);if(sg>0)for(const k of Object.keys(out[0])){const src=out.map(a=>a[k].slice()),ang=/^(pr|s|c|n|h|f.r)$/.test(k);if(ang)for(let i=1;i<src.length;i++)for(let j=0;j<3;j++){while(src[i][j]-src[i-1][j]>Math.PI)src[i][j]-=2*Math.PI;while(src[i][j]-src[i-1][j]<-Math.PI)src[i][j]+=2*Math.PI}
    out.forEach((a,i)=>{for(let j=0;j<3;j++){let s=0,w=0;for(let d=-Math.ceil(sg*2.5);d<=sg*2.5;d++){const g=Math.exp(-d*d/2/sg/sg),q=src[Math.max(0,Math.min(src.length-1,i+d))][j];s+=g*q;w+=g}a[k][j]=s/w}})}
  return out;
}
module.exports={retarget,load};
if(require.main===module)(async()=>{   /* node mocap.js sheet <out.png> 13_09:1:6 ...   ten pictures of each stretch */
  const {bench}=require('./shot.js'),out=process.argv[3],l=process.argv.slice(4),n=+(process.env.N||10),cw=Math.round(1700/n),ch=Math.round(1700/n*1.36),{b,p}=await bench(n*cw,l.length*ch),H=await p.evaluate(()=>({bones:MODEL.bones,rest:MODEL.rest}));
  for(const q of l){const [id,from,to]=q.split(':'),P=retarget(id,{from:+from||0,to:to?+to:undefined,fps:30},H),pick=Array.from({length:n},(x,i)=>P[Math.round(i*(P.length-1)/(n-1))]);
    await p.evaluate(({pick,cw,ch,t,tm})=>{const c=document.createElement('canvas');c.width=cw;c.height=ch;const E=window.EN||(window.EN=HunterEngine(window.CV=c,MODEL,{keep:1}));E.dress({weapon:'none',body:'armor'});pick.forEach((a,i)=>{const d=document.createElement('canvas');d.width=cw;d.height=ch;document.body.appendChild(d);const ps=E.pose(a);E.solve(ps);E.holdCloth(true);for(let k=0;k<40;k++)E.cloth(1/60);E.draw(ps,{fov:.38,at:[0,0,0],yaw:.25});const x=d.getContext('2d');x.drawImage(CV,0,0);x.fillStyle='#fff';x.font='11px sans-serif';x.fillText(i?tm[i]:t,4,12)})},{pick,cw,ch,t:q,tm:pick.map((x,i)=>((+from||0)+(P.length-1)/30*i/(n-1)).toFixed(1))});}
  await p.screenshot({path:out});await b.close();
})().catch(e=>{console.log('FAIL',e.stack);process.exit(1)});
