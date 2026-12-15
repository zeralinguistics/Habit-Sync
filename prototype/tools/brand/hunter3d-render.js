/* offline 3D render of the hooded hunter (signed distance field, soft studio light): writes RGBA body + rim sprites per yaw.
   Used by build-hunter3d.js, which packs the sprites into prototype/js/hunter3d.js. Deterministic: the same code gives the same pixels. */
'use strict';
const fs=require('fs'),zlib=require('zlib');
const sat=x=>x<0?0:x>1?1:x,mix=(a,b,t)=>a+(b-a)*t,sstep=(a,b,x)=>{const t=sat((x-a)/(b-a));return t*t*(3-2*t)};
const smin=(a,b,k)=>{const h=Math.max(k-Math.abs(a-b),0)/k;return Math.min(a,b)-h*h*k*.25};
const smax=(a,b,k)=>-smin(-a,-b,k);
function ell(x,y,z,rx,ry,rz){const k0=Math.hypot(x/rx,y/ry,z/rz),k1=Math.hypot(x/(rx*rx),y/(ry*ry),z/(rz*rz));return k1<1e-9?-Math.min(rx,ry,rz):k0*(k0-1)/k1}
function rcone(x,y,z,r1,r2,h){const qx=Math.hypot(x,z),b=(r1-r2)/h,a=Math.sqrt(1-b*b),k=-qx*b+y*a;if(k<0)return Math.hypot(qx,y)-r1;if(k>a*h)return Math.hypot(qx,y-h)-r2;return qx*a+y*b-r1}
/* the figure: a bell of cloth with a hood, a face opening, soft folds */
const CAV={cx:0,cy:.72,cz:.40,rx:.34,ry:.34,rz:.36};
function cav(x,y,z){return ell(x-CAV.cx,y-CAV.cy,z-CAV.cz,CAV.rx,CAV.ry,CAV.rz)}
function body(x,y,z){
  let d=rcone(x,y+1.2,z,1.02,.50,1.45);                              /* the cloak: a bell that narrows to the neck */
  d=smin(d,ell(x,y-.18,z,.88,.34,.58),.30);                           /* shoulders */
  d=smin(d,ell(x,y-.74,z-.02,.56,.62,.56),.20);                       /* the head under the hood */
  d=smin(d,ell(x,y-1.02,z-.26,.30,.50,.34),.26);                      /* the hood peak sweeps back */
  d=smax(d,-cav(x,y,z),.06);                                          /* the opening of the hood */
  d=smax(d,-(y+1.2),.16);                                             /* a flat, rounded base */
  const fold=Math.sin(9*Math.atan2(x,z+.0001)+y*1.6)*sstep(.3,-.6,y)*.018+Math.sin(17*Math.atan2(x,z)-y*2.1)*sstep(.1,-.8,y)*.007;
  return d+fold;
}
const EPS=.0016;
function nrm(x,y,z){const k=[[1,-1,-1],[-1,-1,1],[-1,1,-1],[1,1,1]];let nx=0,ny=0,nz=0;for(const q of k){const d=body(x+q[0]*EPS,y+q[1]*EPS,z+q[2]*EPS);nx+=q[0]*d;ny+=q[1]*d;nz+=q[2]*d}const l=Math.hypot(nx,ny,nz)||1;return[nx/l,ny/l,nz/l]}
function norm3(a){const l=Math.hypot(a[0],a[1],a[2]);return[a[0]/l,a[1]/l,a[2]/l]}
const L1=norm3([-.55,.82,.55]),L2=norm3([.8,.35,-.55]),L3=norm3([-.7,.1,-.4]);
function shadow(px,py,pz,L){let t=.03,res=1;for(let i=0;i<28;i++){const d=body(px+L[0]*t,py+L[1]*t,pz+L[2]*t);if(d<.0008)return 0;res=Math.min(res,9*d/t);t+=Math.max(d,.02);if(t>3.2)break}return sat(res)}
function ao(px,py,pz,n){let o=0,s=1;for(let i=1;i<=5;i++){const h=.045*i,d=body(px+n[0]*h,py+n[1]*h,pz+n[2]*h);o+=(h-d)*s;s*=.72}return sat(1-1.9*o)}
function render(SIZE,yawDeg,SS){
  const N=SIZE*SS,th=yawDeg*Math.PI/180,cs=Math.cos(th),sn=Math.sin(th);
  const body_=new Float32Array(SIZE*SIZE*4),rim_=new Float32Array(SIZE*SIZE*4);
  const ro=[0,.12,6.6],T=.305,toF=(x,y,z)=>[x*cs-z*sn,y,x*sn+z*cs],toC=(x,y,z)=>[x*cs+z*sn,y,-x*sn+z*cs];
  const roF=toF(...ro);
  for(let j=0;j<N;j++)for(let i=0;i<N;i++){
    const u=((i+.5)/N*2-1)*T*1.0,v=-((j+.5)/N*2-1)*T*1.0;
    const rdC=norm3([u*1.0,v*1.0,-1]),rd=toF(...rdC);
    /* march */
    let t=4.2,hit=false,px=0,py=0,pz=0;
    for(let k=0;k<90;k++){px=roF[0]+rd[0]*t;py=roF[1]+rd[1]*t;pz=roF[2]+rd[2]*t;const d=body(px,py,pz);if(d<.0007){hit=true;break}t+=d*.85;if(t>9.5)break}
    if(!hit)continue;
    const nF=nrm(px,py,pz),n=toC(...nF),p=[px,py,pz];
    const L1F=toF(...L1),L2F=toF(...L2),L3F=toF(...L3);
    const vC=[-rdC[0],-rdC[1],-rdC[2]];
    const cd=cav(px,py,pz),voidk=1-sstep(.0,.06,cd);          /* 1 on the dark inside of the hood */
    const a_=ao(px,py,pz,nF),sh=shadow(px+nF[0]*.01,py+nF[1]*.01,pz+nF[2]*.01,L1F);
    const dif=sat(n[0]*L1[0]+n[1]*L1[1]+n[2]*L1[2]),wrap=sat((n[0]*L1[0]+n[1]*L1[1]+n[2]*L1[2])*.55+.45);
    const sky=.5+.5*n[1];
    const fres=Math.pow(1-sat(n[0]*vC[0]+n[1]*vC[1]+n[2]*vC[2]),3);
    const hv=norm3([L1[0]+vC[0],L1[1]+vC[1],L1[2]+vC[2]]),spec=Math.pow(sat(n[0]*hv[0]+n[1]*hv[1]+n[2]*hv[2]),22);
    const dr=sat(n[0]*L2[0]+n[1]*L2[1]+n[2]*L2[2]),dl=sat(n[0]*L3[0]+n[1]*L3[1]+n[2]*L3[2]);
    const rim=Math.pow(1-sat(n[0]*vC[0]+n[1]*vC[1]+n[2]*vC[2]),2.2)*(.25+.75*dr)*a_;
    const fm=.5+.5*Math.sin(9*Math.atan2(px,pz+.0001)+py*1.6);   /* the folds catch a little more light on their ridges */
    const alb=[.075+.03*fm,.095+.035*fm,.19+.05*fm];
    let r=0,g=0,b=0;
    const key=[1.0,.93,.84],fill=[.20,.27,.52];
    const kk=Math.pow(wrap,1.35)*(.22+.78*sh)*2.1;
    r=alb[0]*(fill[0]*sky*a_*1.25+key[0]*kk)+spec*.10*sh;
    g=alb[1]*(fill[1]*sky*a_*1.25+key[1]*kk)+spec*.11*sh;
    b=alb[2]*(fill[2]*sky*a_*1.25+key[2]*kk)+spec*.13*sh;
    const sheen=fres*.22*(.4+.6*sat(n[1]*.5+.5));r+=sheen*.30;g+=sheen*.46;b+=sheen*.85;     /* a cool sheen at the silhouette */
    const edge=dl*Math.pow(1-sat(n[0]*vC[0]+n[1]*vC[1]+n[2]*vC[2]),3)*.35;r+=edge*.5;g+=edge*.65;b+=edge;
    /* the inside of the hood is a void with a faint depth */
    const vd=[.006+.01*(1-a_),.008+.012*(1-a_),.02+.02*(1-a_)];
    r=mix(r,vd[0],voidk);g=mix(g,vd[1],voidk);b=mix(b,vd[2],voidk);
    const ri=rim*(1-voidk*.9);
    const o=((j/SS|0)*SIZE+(i/SS|0))*4;
    body_[o]+=r;body_[o+1]+=g;body_[o+2]+=b;body_[o+3]+=1;rim_[o+3]+=ri;
  }
  return{body:body_,rim:rim_,SS:SS,SIZE:SIZE};
}
function toRGBA(R){
  const S=R.SS*R.SS,n=R.SIZE*R.SIZE,body=new Uint8Array(n*4),rim=new Uint8Array(n*4);
  for(let i=0;i<n;i++){
    const a=R.body[i*4+3]/S;
    if(a>0){const k=1/R.body[i*4+3];
      for(let c=0;c<3;c++){let v=R.body[i*4+c]*k;v=v/(1+v*.35);v=Math.pow(sat(v),1/2.2);body[i*4+c]=Math.round(v*255)}
    }
    body[i*4+3]=Math.round(a*255);
    const ri=R.rim[i*4+3]/S;
    rim[i*4]=rim[i*4+1]=rim[i*4+2]=255;rim[i*4+3]=Math.round(sat(ri*1.6)*255);
  }
  return{body,rim};
}
function crc32(buf){let c,crc=0xffffffff;if(!crc32.t){crc32.t=[];for(let n=0;n<256;n++){c=n;for(let k=0;k<8;k++)c=c&1?0xedb88320^(c>>>1):c>>>1;crc32.t[n]=c>>>0}}for(let i=0;i<buf.length;i++)crc=crc32.t[(crc^buf[i])&255]^(crc>>>8);return(crc^0xffffffff)>>>0}
function png(w,h,rgba){const raw=Buffer.alloc((w*4+1)*h);for(let y=0;y<h;y++){raw[y*(w*4+1)]=0;Buffer.from(rgba.buffer,rgba.byteOffset+y*w*4,w*4).copy(raw,y*(w*4+1)+1)}
  const chunk=(t,d)=>{const b=Buffer.alloc(12+d.length);b.writeUInt32BE(d.length,0);b.write(t,4);d.copy(b,8);b.writeUInt32BE(crc32(b.subarray(4,8+d.length)),8+d.length);return b};
  const ih=Buffer.alloc(13);ih.writeUInt32BE(w,0);ih.writeUInt32BE(h,4);ih[8]=8;ih[9]=6;
  return Buffer.concat([Buffer.from([137,80,78,71,13,10,26,10]),chunk('IHDR',ih),chunk('IDAT',zlib.deflateSync(raw)),chunk('IEND',Buffer.alloc(0))])}
module.exports={render,toRGBA,png,CAV};
if(require.main===module){
  const [,,out,size,yaw,ss]=process.argv;const t0=Date.now();
  const R=render(+size||320,+yaw||0,+ss||2),P=toRGBA(R);
  fs.writeFileSync(out+'-body.png',png(R.SIZE,R.SIZE,P.body));fs.writeFileSync(out+'-rim.png',png(R.SIZE,R.SIZE,P.rim));
  console.log('rendered in',Date.now()-t0,'ms');
}
