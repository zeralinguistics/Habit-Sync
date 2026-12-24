/* cloth on a grid: verlet steps with fixed pins, kept in shape by distance limits, pushed out of capsules and off the floor.
   o: {n,m, rest: Float32Array (n*m*3) in the rest pose, pin: rows held by a bone, bone, cut(i,j): no thread between column i and i+1 at row j, r: radius to keep from bodies} */
function Cloth(o){
  const n=o.n,m=o.m,K=n*m,x=new Float32Array(o.rest),p=new Float32Array(o.rest),x0=new Float32Array(o.rest),y=new Float32Array(o.rest),r0=o.rest,C=[];
  const d=(a,b)=>Math.hypot(r0[a*3]-r0[b*3],r0[a*3+1]-r0[b*3+1],r0[a*3+2]-r0[b*3+2]);
  const id=(i,j)=>j*n+i,add=(a,b,k)=>C.push([a,b,d(a,b),k]),cut=o.cut||(()=>false);
  for(let j=0;j<m;j++)for(let i=0;i<n;i++){
    if(j+1<m)add(id(i,j),id(i,j+1),1);
    if(i+1<n&&!cut(i,j)){add(id(i,j),id(i+1,j),.9);if(j+1<m&&!cut(i,j+1)){add(id(i,j),id(i+1,j+1),.35);add(id(i+1,j),id(i,j+1),.35)}}
    if(j+2<m)add(id(i,j),id(i,j+2),o.stiff||.22);
    if(i+2<n&&!cut(i,j)&&!cut(i+1,j))add(id(i,j),id(i+2,j),(o.stiff||.22)*.8);
  }
  const A=new Uint16Array(C.length),B=new Uint16Array(C.length),L=new Float32Array(C.length),S=new Float32Array(C.length);C.forEach((c,i)=>{A[i]=c[0];B[i]=c[1];L[i]=c[2];S[i]=c[3]});
  const pin=o.pin||1,pa=new Float32Array(pin*n*3),pb=new Float32Array(pin*n*3),fix=K_=>K_<pin*n,U=2,N=(n-1)*U+1,Mm=(m-1)*U+1,out=new Float32Array(N*Mm*6),idx=[];
  const cutU=(i,j)=>{const a=Math.floor(i/U),b=Math.floor(j/U);return cut(a,b)&&cut(a,Math.min(m-1,b+1))};
  for(let j=0;j<Mm-1;j++)for(let i=0;i<N-1;i++){if(cutU(i,j))continue;const a=j*N+i;idx.push(a,a+N,a+1,a+1,a+N,a+N+1)}
  /* place: the world matrix of the bone that holds it, w: 3x3 row major, t: offset */
  const hold=(w,rx,ry,rz,tx,ty,tz)=>{pa.set(pb);for(let k=0;k<pin*n;k++){const a=r0[k*3]-rx,b=r0[k*3+1]-ry,c=r0[k*3+2]-rz;pb[k*3]=w[0]*a+w[1]*b+w[2]*c+tx;pb[k*3+1]=w[3]*a+w[4]*b+w[5]*c+ty;pb[k*3+2]=w[6]*a+w[7]*b+w[8]*c+tz}};
  /* laid out anew when a scene begins. What would lie under the ground is spread over it, away from the body: squeezed up from below it once flew over his head */
  const reset=(w,rx,ry,rz,tx,ty,tz,fl)=>{for(let k=0;k<K;k++){const a=r0[k*3]-rx,b=r0[k*3+1]-ry,c=r0[k*3+2]-rz;x[k*3]=w[0]*a+w[1]*b+w[2]*c+tx;x[k*3+1]=w[3]*a+w[4]*b+w[5]*c+ty;x[k*3+2]=w[6]*a+w[7]*b+w[8]*c+tz}
    if(fl!=null)for(let i=0;i<n;i++)for(let j=pin;j<m;j++){const k=id(i,j)*3,q=id(i,j-1)*3;if(x[k+1]>=fl&&x[q+1]>fl)continue;let dx=x[k]-tx,dz=x[k+2]-tz;const l=Math.hypot(dx,dz)||1,g=d(id(i,j-1),id(i,j)),h=Math.min(g,x[q+1]-fl),r=Math.sqrt(Math.max(0,g*g-h*h));x[k]=x[q]+dx/l*r;x[k+1]=x[q+1]-h;x[k+2]=x[q+2]+dz/l*r}
    p.set(x);x0.set(x);y.set(x);for(let k=0;k<pin*n*3;k++)pa[k]=pb[k]=x[k]};
  /* caps: [ax,ay,az,bx,by,bz,r] each. u: how far the bone has come since the last picture (0 to 1), so that two steps in one picture share its way */
  function step(dt,wx,wy,wz,t,caps,floor,it,u){
    x0.set(x);u=u==null?1:u;for(let k=0;k<pin*n*3;k++)x[k]=pa[k]+(pb[k]-pa[k])*u;
    const g=-98*dt*dt*(o.g||1),dm=Math.pow(o.damp||.965,dt*60),w2=dt*dt;
    for(let k=pin*n;k<K;k++){const i=k*3,j=(k/n)|0,c=k%n;
      const f=.55+.45*Math.sin(t*1.7+c*.55+j*.35)+.35*Math.sin(t*3.1-c*.3+j*.8);
      const vx=(x[i]-p[i])*dm,vy=(x[i+1]-p[i+1])*dm,vz=(x[i+2]-p[i+2])*dm;p[i]=x[i];p[i+1]=x[i+1];p[i+2]=x[i+2];
      x[i]+=vx+wx*f*w2;x[i+1]+=vy+g+wy*f*w2;x[i+2]+=vz+wz*f*w2;}
    const nC=A.length,kc=caps.length;
    for(let q=0;q<it;q++){
      for(let c=0;c<nC;c++){const a=A[c]*3,b=B[c]*3,fa=A[c]<pin*n,fb=B[c]<pin*n;if(fa&&fb)continue;const dx=x[b]-x[a],dy=x[b+1]-x[a+1],dz=x[b+2]-x[a+2],l=Math.sqrt(dx*dx+dy*dy+dz*dz)||1e-6;let e=(l-L[c])/l*S[c];if(S[c]<.3&&l>L[c])e*=.3;
        const ka=fa?0:fb?1:.5,kb=fb?0:fa?1:.5;x[a]+=dx*e*ka;x[a+1]+=dy*e*ka;x[a+2]+=dz*e*ka;x[b]-=dx*e*kb;x[b+1]-=dy*e*kb;x[b+2]-=dz*e*kb;}
      if(q%2===1||q===it-1)for(let k=pin*n;k<K;k++){const i=k*3;
        for(let c=0;c<kc;c++){const s=caps[c],bx=s[3]-s[0],by=s[4]-s[1],bz=s[5]-s[2],px=x[i]-s[0],py=x[i+1]-s[1],pz=x[i+2]-s[2];let h=(px*bx+py*by+pz*bz)/(bx*bx+by*by+bz*bz);h=h<0?0:h>1?1:h;const qx=px-bx*h,qy=py-by*h,qz=pz-bz*h,R=s[6]+(s[7]-s[6])*h+(o.r||.06),d2=qx*qx+qy*qy+qz*qz;
          if(d2<R*R&&d2>1e-8){const l=Math.sqrt(d2),e=(R-l)/l;x[i]+=qx*e;x[i+1]+=qy*e;x[i+2]+=qz*e;}}
        if(x[i+1]<floor){x[i+1]=floor;p[i]+=(x[i]-p[i])*.6;p[i+2]+=(x[i+2]-p[i+2])*.6}}
    }
  }
  /* a finer surface through the points, with normals */
  const cr=(a,b,c,d)=>(-a+9*b+9*c-d)/16;
  function skin(w){
    /* the cloth is reckoned in even steps and shown in between two of them, so it moves evenly at any rate of pictures; where it is held it sits on the bone exactly */
    w=w==null?1:w;for(let k=0;k<K*3;k++)y[k]=k<pin*n*3?pb[k]:x0[k]+(x[k]-x0[k])*w;
    const at=(i,j,c)=>y[(j*n+i)*3+c];
    for(let j=0;j<m;j++)for(let i=0;i<n;i++)for(let c=0;c<3;c++){out[(j*U*N+i*U)*6+c]=at(i,j,c);if(i+1<n){const l=i>0&&!cut(i-1,j)?at(i-1,j,c):2*at(i,j,c)-at(i+1,j,c),r=i+2<n&&!cut(i+1,j)?at(i+2,j,c):2*at(i+1,j,c)-at(i,j,c);out[(j*U*N+i*U+1)*6+c]=cr(l,at(i,j,c),at(i+1,j,c),r)}}
    for(let j=0;j+1<m;j++)for(let i=0;i<N;i++)for(let c=0;c<3;c++){const g=q=>out[(q*U*N+i)*6+c];const u=j>0?g(j-1):2*g(j)-g(j+1),d=j+2<m?g(j+2):2*g(j+1)-g(j);out[((j*U+1)*N+i)*6+c]=cr(u,g(j),g(j+1),d)}
    for(let j=0;j<Mm;j++)for(let i=0;i<N;i++){const k=(j*N+i)*6,a=(j*N+(i>0&&!cutU(i-1,j)?i-1:i))*6,b=(j*N+(i<N-1&&!cutU(i,j)?i+1:i))*6,c=((j>0?j-1:j)*N+i)*6,d=((j<Mm-1?j+1:j)*N+i)*6;
      const ax=out[b]-out[a],ay=out[b+1]-out[a+1],az=out[b+2]-out[a+2],bx=out[d]-out[c],by=out[d+1]-out[c+1],bz=out[d+2]-out[c+2];let X=by*az-bz*ay,Y=bz*ax-bx*az,Z=bx*ay-by*ax;const l=Math.sqrt(X*X+Y*Y+Z*Z)||1;out[k+3]=X/l;out[k+4]=Y/l;out[k+5]=Z/l}
    return out;
  }
  const energy=()=>{let e=0;for(let i=pin*n*3;i<K*3;i++){const v=x[i]-p[i];e+=v*v}return e/K};
  return{n,m,N,M:Mm,x,p,y,out,idx:new Uint16Array(idx),hold,reset,step,skin,energy,count:C.length};
}
