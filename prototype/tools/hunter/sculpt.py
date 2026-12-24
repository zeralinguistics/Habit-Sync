# sculpting kit: signed distance fields on numpy grids, with the human body itself as one of the fields, so armour fits like armour
import numpy as np, time
from scipy.spatial import cKDTree
from scipy.ndimage import map_coordinates
from skimage.measure import marching_cubes
import fast_simplification, trimesh
sat=lambda x:np.clip(x,0,1)
def sstep(a,b,x):
    t=sat((x-a)/(b-a));return t*t*(3-2*t)
def smin(a,b,k):
    h=np.maximum(k-np.abs(a-b),0)/k;return np.minimum(a,b)-h*h*k*.25
def smax(a,b,k):return -smin(-a,-b,k)
def ln(v):return np.sqrt((v*v).sum(-1))
def ell(P,c,r):
    q=P-np.asarray(c);r=np.asarray(r,float);k0=ln(q/r);k1=ln(q/(r*r));return np.where(k1<1e-9,-r.min(),k0*(k0-1)/np.maximum(k1,1e-9))
def cap(P,a,b,r1,r2):
    a=np.asarray(a,float);b=np.asarray(b,float);ba=b-a;h=sat(((P-a)@ba)/(ba@ba));return ln(P-a-h[...,None]*ba)-(r1+(r2-r1)*h)
def box(P,c,h,r=0,R=None):
    q=P-np.asarray(c)
    if R is not None:q=q@np.asarray(R)
    q=np.abs(q)-np.asarray(h);return ln(np.maximum(q,0))+np.minimum(q.max(-1),0)-r
def plane(P,p,n):
    n=np.asarray(n,float);n=n/np.linalg.norm(n);return (P-np.asarray(p))@n
def rotm(ax,a):
    ax=np.asarray(ax,float);ax=ax/np.linalg.norm(ax);K=np.array([[0,-ax[2],ax[1]],[ax[2],0,-ax[0]],[-ax[1],ax[0],0]]);return np.eye(3)+np.sin(a)*K+(1-np.cos(a))*K@K
class Field:
    """a mesh turned into a smooth distance field on a grid"""
    def __init__(s,V,Fq,h=.06,band=1.3,pad=1.5):
        T=[];[T.extend([[f[0],f[i],f[i+1]] for i in range(1,len(f)-1)]) for f in Fq]
        T=np.array(T);V=np.asarray(V,float)
        # close the openings (neck, wrists), so that inside and outside are clear
        E=np.sort(np.concatenate([T[:,[0,1]],T[:,[1,2]],T[:,[2,0]]]),1);u,cn=np.unique(E,axis=0,return_counts=True);bd={tuple(e) for e in u[cn==1]};nx={}
        for t in T:
            for x,y in((t[0],t[1]),(t[1],t[2]),(t[2],t[0])):
                if (min(x,y),max(x,y)) in bd:nx[y]=x
        add=[];VV=list(V);seen=set()
        for k in list(nx):
            if k in seen:continue
            loop=[k];seen.add(k);q=nx[k]
            while q!=k and q in nx and q not in seen:loop.append(q);seen.add(q);q=nx[q]
            VV.append(V[loop].mean(0));c=len(VV)-1;add+=[[loop[i],loop[(i+1)%len(loop)],c] for i in range(len(loop))]
        V=np.array(VV);T=np.concatenate([T,np.array(add)]) if add else T
        m=trimesh.Trimesh(V,T,process=False);s.mesh=m
        for _ in range(2):m=m.subdivide()
        pts=m.vertices;nr=m.vertex_normals;use=np.unique(m.faces);pts=pts[use];nr=nr[use];s.lo=pts.min(0)-pad;hi=pts.max(0)+pad;s.h=h;n=np.ceil((hi-s.lo)/h).astype(int)+1;s.n=n
        t=cKDTree(pts);c=4;g=[np.arange(0,k+c,c) for k in n];G=np.stack(np.meshgrid(*g,indexing='ij'),-1);Q=(s.lo+G*h).reshape(-1,3);d,i=t.query(Q,workers=3)
        sg=np.sign(((Q-pts[i])*nr[i]).sum(-1));sg[sg==0]=1;d=d.reshape(G.shape[:3]);sg=sg.reshape(G.shape[:3]);up=lambda a:np.repeat(np.repeat(np.repeat(a,c,0),c,1),c,2)[:n[0],:n[1],:n[2]]
        D=(up(sg)*band).astype(np.float32);I=np.argwhere(up(d<band+c*h*1.8));Q=s.lo+I*h;dd,i=t.query(Q,workers=3,k=4);w=1/(dd+1e-4)**2;w/=w.sum(1,keepdims=True)
        q=((Q[:,None]-pts[i])*nr[i]).sum(-1);sd=(q*w).sum(1);v=np.where(dd[:,0]<h*2.2,np.clip(sd,-dd[:,0]-h,dd[:,0]+h),np.where(q[:,0]<0,-1,1)*dd[:,0]);D[tuple(I.T)]=np.clip(v,-band,band)
        s.D=D
    def __call__(s,P):
        c=((P-s.lo)/s.h);sh=c.shape[:-1];return map_coordinates(s.D,c.reshape(-1,3).T,order=1,mode='nearest').reshape(sh)
def mesh(f,lo,hi,h,tris,mat,smooth=0,flip=False):
    """the surface of f in a box, thinned to about `tris` triangles, with the exact normals of the field"""
    lo=np.asarray(lo,float);hi=np.asarray(hi,float);n=np.ceil((hi-lo)/h).astype(int)+1
    ax=[lo[i]+np.arange(n[i])*h for i in range(3)];P=np.stack(np.meshgrid(*ax,indexing='ij'),-1);D=f(P).astype(np.float32)
    if D.min()>0 or D.max()<0:raise SystemExit('empty part '+str(mat)+' '+str(D.min()))
    D=np.pad(D,1,constant_values=max(.2,h*2));v,t,_,_=marching_cubes(D,0,spacing=(h,)*3);v=v+lo-h
    if len(t)>tris*1.05:
        v,t=fast_simplification.simplify(v.astype(np.float32),t.astype(np.int32),target_count=int(tris),agg=6)
        if len(t)>tris*1.05:v,t=fast_simplification.simplify(v.astype(np.float32),t.astype(np.int32),target_count=int(tris),agg=9)
    m=trimesh.Trimesh(v,t,process=True);v=np.asarray(m.vertices);t=np.asarray(m.faces)
    v,t=v,t
    e=h*.6;g=np.stack([f(v+np.eye(3)[i]*e)-f(v-np.eye(3)[i]*e) for i in range(3)],-1);l=ln(g)[:,None];g=np.where(l>1e-9,g/np.maximum(l,1e-9),m.vertex_normals)
    # triangles wound outwards
    fn=np.cross(v[t[:,1]]-v[t[:,0]],v[t[:,2]]-v[t[:,0]]);s=(fn*g[t].mean(1)).sum(1);t[s<0]=t[s<0][:,::-1]
    return {'v':v,'n':g,'t':t,'mat':mat}
