/* h3-mesh.js: unpacks hunter-mesh.js (tools/hunter/pack.py writes it) into plain arrays for the graphics chip. Runs in the hunter's worker. */
'use strict';
function H3Mesh(D){
  const b=atob(D.z),u=new Uint8Array(b.length);for(let i=0;i<b.length;i++)u[i]=b.charCodeAt(i);
  return new Response(new Blob([u]).stream().pipeThrough(new DecompressionStream('deflate-raw'))).arrayBuffer().then(raw=>{
    const r=new Uint8Array(raw),own=D.parts.filter(p=>!p[1]),V0=own.reduce((s,p)=>s+p[2],0),T0=own.reduce((s,p)=>s+p[3],0),by={};own.forEach(p=>by[p[0]]=p);
    let o=0;const pl=n=>{const s=r.subarray(o,o+n);o+=n;return s},p0=pl(V0*3),p1=pl(V0*3),pn=pl(V0*2),pa=pl(V0),pb=pl(V0*4),pw=pl(V0*3),i0=pl(T0*3),i1=pl(T0*3);
    const src=p=>p[1]?by[p[2]]:p,NV=D.parts.reduce((s,p)=>s+src(p)[2],0),NT=D.parts.reduce((s,p)=>s+src(p)[3],0);
    const v=new Float32Array(NV*3),n=new Float32Array(NV*3),ao=new Float32Array(NV),m=new Uint8Array(NV),bi=new Uint8Array(NV*4),bw=new Float32Array(NV*4),t=new Uint32Array(NT*3),parts={},un=z=>z&1?-(z+1)/2:z/2;
    const at={};let q=0,qi=0;own.forEach(p=>{at[p[0]]=[q,qi];q+=p[2];qi+=p[3]*3});
    const swap=D.bones.map((k,i)=>{const e=k.slice(-1),j=e==='L'||e==='R'?D.bones.indexOf(k.slice(0,-1)+(e==='L'?'R':'L')):i;return j<0?i:j}),item=D.bones.indexOf('item');
    let a=0,ti=0;
    for(const P of D.parts){
      const S=src(P),c=S[2],mir=P[1]===2,A=at[S[0]][0],I=at[S[0]][1],s=mir?-1:1;
      for(let k=0;k<3;k++){let x=0;for(let i=0;i<c;i++){const z=A*3+k*c+i;x+=un(p0[z]|p1[z]<<8);v[(a+i)*3+k]=x/D.q*(k?1:s)}}
      let x=0,y=0;for(let i=0;i<c;i++){let z=pn[A*2+i];x=((x+un(z)+128)&255)-128;z=pn[A*2+c+i];y=((y+un(z)+128)&255)-128;let X=x/120,Y=y/120,Z=1-Math.abs(X)-Math.abs(Y);if(Z<0){const X0=X;X=(1-Math.abs(Y))*(X>=0?1:-1);Y=(1-Math.abs(X0))*(Y>=0?1:-1)}const l=Math.sqrt(X*X+Y*Y+Z*Z);n[(a+i)*3]=X/l*s;n[(a+i)*3+1]=Y/l;n[(a+i)*3+2]=Z/l}
      x=0;for(let i=0;i<c;i++){x+=un(pa[A+i]);ao[a+i]=x/63;m[a+i]=S[4];bw[(a+i)*4]=1}
      for(let k=0;k<4;k++){x=0;for(let i=0;i<c;i++){x+=un(pb[A*4+k*c+i]);bi[(a+i)*4+k]=mir?swap[x]:P[1]===1?item:x}}
      for(let k=0;k<3;k++){x=0;for(let i=0;i<c;i++){x+=un(pw[A*3+k*c+i]);bw[(a+i)*4+k+1]=x/32;bw[(a+i)*4]-=x/32}}
      let hi=0;for(let i=0;i<S[3]*3;i++){const z=hi-(i0[I+i]|i1[I+i]<<8);if(z+1>hi)hi=z+1;t[ti+(mir?i-i%3+(3-i%3)%3:i)]=a+z}
      parts[P[0]]=[a,c,ti,S[3]*3];a+=c;ti+=S[3]*3;
    }
    const F=D.moves,ch=F.ch,NC=ch.length*3,mb=atob(F.z),mu=new Uint8Array(mb.length);for(let i=0;i<mb.length;i++)mu[i]=mb.charCodeAt(i);
    return new Response(new Blob([mu]).stream().pipeThrough(new DecompressionStream('deflate-raw'))).arrayBuffer().then(raw=>{
    const mr=new Uint8Array(raw),N=mr.length/2,A={};let q=0;for(const [k,c] of F.list){const a=A[k]=new Float32Array(c*NC);ch.forEach((h,ci)=>{const S=/^(pr|s|c|n|h|f.r)$/.test(h)?400:/^[ok]/.test(h)?60:64;for(let j=0;j<3;j++){let x=0;for(let i=0;i<c;i++){x+=un(mr[q]|mr[N+q]<<8);q++;a[i*NC+ci*3+j]=x/S}}})}
    return{moves:{fps:F.fps,ch:ch,a:A},bones:D.bones,rest:D.rest,grip:D.grip,parts:parts,v:v,n:n,ao:ao,m:m,bi:bi,bw:bw,t:t}});
  });
}
