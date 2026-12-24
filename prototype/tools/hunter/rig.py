# skeleton, weights, hands in a grip, the face; packs everything into prototype/js/hunter-mesh.js
import os,sys,pickle,json,numpy as np;sys.path.insert(0,os.path.dirname(os.path.abspath(__file__)))
from build import *
BN=['pelvis','spine','chest','neck','head','clavL','uarmL','farmL','handL','clavR','uarmR','farmR','handR','thighL','shinL','footL','toeL','thighR','shinR','footR','toeR','sword','item','petB','petH','petT','petL','petR']
PAR=[-1,0,1,2,3,2,5,6,7,2,9,10,11,0,13,14,15,0,17,18,19,-1,-1,-1,23,23,23,23]
def rest():
    r={'pelvis':j('spine05'),'spine':j('spine04'),'chest':j('spine02'),'neck':j('neck01'),'head':np.array([0,9.95,.25])}
    for s,m in (('L',np.array([1,1,1.])),('R',MX)):
        r['clav'+s]=j('clavicle.L')*m;r['uarm'+s]=SH*m;r['farm'+s]=EL*m;r['hand'+s]=WR*m;r['thigh'+s]=HP*m;r['shin'+s]=KN*m;r['foot'+s]=AN*m;r['toe'+s]=j('toe1-1.L')*m
    r['sword']=np.zeros(3);r['item']=np.zeros(3);r['petB']=np.zeros(3);r['petH']=np.zeros(3);r['petT']=np.zeros(3);r['petL']=np.array([.35,1.25,0]);r['petR']=np.array([-.35,1.25,0]);return np.array([r[k] for k in BN])
R=rest()
def mapbone(k):
    s='L' if k.endswith('.L') else 'R' if k.endswith('.R') else ''
    b=k.split('.')[0]
    for pre,to in (('spine05','pelvis'),('root','pelvis'),('pelvis','pelvis'),('spine04','spine'),('spine03','spine'),('spine02','chest'),('spine01','chest'),('breast','chest'),('neck','neck'),('clavicle','clav'+s),('shoulder01','clav'+s),('upperarm','uarm'+s),('lowerarm','farm'+s),('wrist','hand'+s),('metacarpal','hand'+s),('finger','hand'+s),('upperleg','thigh'+s),('lowerleg','shin'+s),('foot','foot'+s),('toe','toe'+s)):
        if b.startswith(pre):return to
    return 'head'
def weights():
    M=np.zeros((len(V),len(BN)))
    for k,l in W.items():
        b=BN.index(mapbone(k));l=np.array(l)
        if len(l):M[l[:,0].astype(int),b]+=l[:,1]
    s=M.sum(1,keepdims=True);return np.where(s>0,M/np.maximum(s,1e-9),0)
MW=weights()
tid=np.array(sorted({i for q in F['helper-tights'] for i in q}));bid=np.array(sorted({i for q in F['body'] for i in q}));tid=tid[MW[tid].sum(1)>.5];kt=cKDTree(V[tid]);kb=cKDTree(V[bid])
def near(p,k=6,ids=tid,t=kt):
    d,i=t.query(p,k=k);w=1/(d+.03)**2;w/=w.sum(1,keepdims=True);return (MW[ids[i]]*w[...,None]).sum(1)
def one(n,**kw):
    w=np.zeros((n,len(BN)))
    for k,v in kw.items():w[:,BN.index(k)]=v
    return w
def bind(name,p):
    v=p['v'];n=len(v)
    if name in('chest','core','setting','chestrim'):w=one(n,chest=1.);return w
    if name in('belly','bellyrim'):
        t=sat((v[:,1]-3.0)/2.2);w=one(n);w[:,0]=sat(1-t*2);w[:,1]=1-np.abs(t*2-1);w[:,2]=sat(t*2-1);return w
    if name in('belt','buckle','pouch'):return one(n,pelvis=1.)
    if name=='tasset':t=sat((2.6-v[:,1])/2.2);w=one(n);w[:,0]=1-.62*t;w[:,BN.index('thighL')]=.62*t;return w
    if name=='sabaton':t=sat((v[:,2]-1.55)/.7);u=sat((v[:,1]+8.45)/.7)*(1-t);w=one(n);w[:,BN.index('toeL')]=t;w[:,BN.index('shinL')]=u;w[:,BN.index('footL')]=1-t-u;return w
    if name in('pauldron','rim'):
        a=(v-SH)@UA;t=sat((a+.2)/1.9);t=.28+.62*t;w=one(n);w[:,BN.index('clavL')]=(1-t)*.75;w[:,2]=(1-t)*.25;w[:,BN.index('uarmL')]=t;return w
    if name in('bracer','cuff'):return one(n,farmL=1.)
    if name=='elbow':return one(n,farmL=.5,uarmL=.5)
    if name=='knee':return one(n,shinL=.55,thighL=.45)
    if name=='greave':return one(n,shinL=1.)
    if name=='boot':
        t=sat((v[:,2]-1.55)/.7)*sat((-8.0-v[:,1])/.4);u=sat((v[:,1]+8.45)/.7);w=one(n);w[:,BN.index('toeL')]=t;w[:,BN.index('shinL')]=(1-t)*u;w[:,BN.index('footL')]=(1-t)*(1-u);return w
    if name=='bootcuff':return one(n,shinL=1.)
    if name=='mask':return one(n,head=1.)
    if name=='hood':
        t=sstep(8.7,10.3,v[:,1]);w=one(n);w[:,4]=t;w[:,3]=(1-t)*.45;w[:,2]=(1-t)*.55;return w
    if name=='cowl':t=sstep(8.3,9.7,v[:,1])*.35;w=one(n);w[:,3]=t;w[:,2]=1-t;return w
    if name in('blade','rune','guard','grip','pommel','dagger','dguard','dgrip','pole','sblade','srune'):return one(n,sword=1.)
    if name in('dagger2','dguard2','dgrip2','flask','flaskglow','bar','logs'):return one(n,item=1.)
    if name in('horns','crown','crownstone','halo'):return one(n,head=1.)
    if name.endswith('_body') or name=='raven_eyes':return one(n,petB=1.)
    if name.endswith('_head') or name.endswith('_eyes'):
        w=one(n,petH=1.)
        if name=='wolf_head':t=sat((v[:,1]-5.0)/.7);w[:,BN.index('petH')]=t;w[:,BN.index('petB')]=1-t
        return w
    if name.endswith('_tail'):
        t=sat((-v[:,2]-(.8 if name=='drake_tail' else 2.0))/1.0);w=one(n);w[:,BN.index('petT')]=t;w[:,BN.index('petB')]=1-t;return w
    if name=='drake_wing':return one(n,petL=1.)
    return near(v)
# the hand, bent around a handle finger by finger
def hand():
    K=mapbone;ids=np.array([i for i in bid if MW[i,BN.index('handL')]>.35]);keep=np.zeros(len(V),bool);keep[ids]=1
    X=V.copy();fw={k:np.array(l) for k,l in W.items() if k.endswith('.L') and (k.startswith('finger'))}
    kn=[np.array(B[f'finger{i}-1.L'][0]) for i in range(2,6)];across=nrm(kn[3]-kn[0]);fwd=nrm(np.mean(kn,0)-WR);palm=nrm(np.cross(fwd,across));
    if palm@(np.array(B['finger1-3.L'][1])-np.mean(kn,0))<0:palm=-palm
    out=X.copy()
    for i in range(1,6):
        js=[np.array(B[f'finger{i}-{s}.L'][0]) for s in (1,2,3)]+[np.array(B[f'finger{i}-3.L'][1])];pts=[q.copy() for q in js];Rs=[];Rc=np.eye(3)
        for s in range(3):
            dirv=nrm(js[s+1]-js[s])
            if i==1:ax=nrm(np.cross(dirv,palm*.55-across*.0+fwd*.55));an=[.35,.55,.45][s]
            else:ax=nrm(np.cross(dirv,palm));an=[1.02,1.42,.95][s]+(.05*(i-2))
            Rc=Rc@rotm(ax,an);Rs.append(Rc)
        c=[js[0]]
        for s in range(3):c.append(c[s]+Rs[s]@(js[s+1]-js[s]))
        for s in range(3):
            l=fw.get(f'finger{i}-{s+1}.L')
            if l is None or not len(l):continue
            ii=l[:,0].astype(int);w=l[:,1][:,None];out[ii]+=w*((X[ii]-js[s])@Rs[s].T+c[s]-X[ii])
    fs=[q for q in F['body'] if all(keep[a] for a in q)]
    idl=sorted({a for q in fs for a in q});m={a:n for n,a in enumerate(idl)};P=out[idl];t=[]
    for q in fs:
        q=[m[a] for a in q];t+=[[q[0],q[1],q[2]]]+([[q[0],q[2],q[3]]] if len(q)>3 else [])
    tm=trimesh.Trimesh(P,np.array(t),process=False);tm=tm.subdivide();tm=trimesh.smoothing.filter_taubin(tm,iterations=6)
    P=tm.vertices+tm.vertex_normals*.055;Z,t2=fast_simplification.simplify(P.astype(np.float32),tm.faces.astype(np.int32),target_count=900,agg=5);tm=trimesh.Trimesh(Z,t2)
    v=np.asarray(tm.vertices);w=one(len(v));t=sat(((v-WR)@FA+.25)/.5);w[:,BN.index('handL')]=t;w[:,BN.index('farmL')]=1-t
    tips=np.mean([out[fw[f'finger{i}-3.L'][:,0].astype(int)].mean(0) for i in range(2,6)],0);kc=np.mean(kn,0);gc=kc*.45+tips*.55+palm*.02
    return {'v':v,'n':np.asarray(tm.vertex_normals),'t':np.asarray(tm.faces),'mat':LEATHER},w,gc,across,palm,fwd
def face():
    keep=np.zeros(len(V),bool);e=MW[:,4]>.5;ids=[i for i in bid if e[i] and V[i][1]>9.6 and V[i][2]>-.2];keep[ids]=1
    fs=[q for q in F['body'] if all(keep[a] for a in q)];idl=sorted({a for q in fs for a in q});m={a:n for n,a in enumerate(idl)};P=V[idl];t=[]
    for q in fs:
        q=[m[a] for a in q];t+=[[q[0],q[1],q[2]]]+([[q[0],q[2],q[3]]] if len(q)>3 else [])
    Z,t2=fast_simplification.simplify(P.astype(np.float32),np.array(t,np.int32),target_count=900,agg=5);tm=trimesh.Trimesh(Z,t2);return {'v':np.asarray(tm.vertices),'n':np.asarray(tm.vertex_normals),'t':np.asarray(tm.faces),'mat':SKIN},one(len(tm.vertices),head=1.)
def swapw(w):
    q=w.copy()
    for a in ('clav','uarm','farm','hand','thigh','shin','foot','toe','pet'):l,r=BN.index(a+'L'),BN.index(a+'R');q[:,l],q[:,r]=w[:,r],w[:,l]
    return q
ALONE={'blade','rune','guard','grip','pommel','dagger','dguard','dgrip','dagger2','dguard2','dgrip2','pole','sblade','srune','flask','flaskglow','bar','halo','logs'}
PETS={'wolf_body','wolf_head','wolf_tail','wolf_eyes','raven_body','raven_eyes','drake_body','drake_head','drake_eyes','drake_tail','drake_wing','drake_wingR'}
if __name__=='__main__':
    parts=pickle.load(open('parts.pkl','rb'));L=[]
    for k,(p,mr) in parts.items():
        w=bind(k,p);L.append((k,p,w))
        if mr:L.append((k+'R',mir(p),swapw(w)))
        if k in('dagger','dguard','dgrip'):L.append((k+'2',p,bind(k+'2',p)))
    h,hw,gc,ac,pl,fw=hand();L.append(('hand',h,hw));L.append(('handR',mir(h),swapw(hw)));fc,fcw=face();L.append(('face',fc,fcw))
    print('grip centre',np.round(gc,2),'axis',np.round(ac,2),'palm',np.round(pl,2),'hand tris',len(h['t']),'face',len(fc['t']))
    # ambient light that reaches each point, from rays (embree)
    big=trimesh.util.concatenate([trimesh.Trimesh(p['v'],p['t'],process=False) for k,p,w in L if k not in ALONE and k not in PETS and k not in('horns','crown','crownstone','halo')])
    ripet={g:None for g in('wolf','raven','drake')}
    from trimesh.ray.ray_pyembree import RayMeshIntersector
    ri=RayMeshIntersector(big);rng=np.random.default_rng(3);N=96;g=np.arange(N)+.5;ph=np.arccos(1-2*g/N);th=np.pi*(1+5**.5)*g;S=np.stack([np.cos(th)*np.sin(ph),np.cos(ph),np.sin(th)*np.sin(ph)],-1)
    for g in ripet:ripet[g]=RayMeshIntersector(trimesh.util.concatenate([trimesh.Trimesh(p['v'],p['t'],process=False) for k,p,w in L if k.startswith(g)]))
    def ao(p,ri=ri):
        o=p['v']+p['n']*.05;a=np.zeros(len(o));tw=np.zeros(len(o))
        for s in S:
            c=p['n']@s;m=c>.02;
            if not m.any():continue
            wt=c[m]*(.62+.38*s[1]);loc,ir,_=ri.intersects_location(o[m],np.repeat(s[None],m.sum(),0),multiple_hits=False);occ=np.zeros(m.sum())
            if len(ir):dd=ln(loc-o[m][ir]);occ[ir]=np.exp(-dd/2.6)
            a[m]+=wt*(1-occ);tw[m]+=wt
        return a/np.maximum(tw,1e-6)
    out=[]
    for k,p,w in L:
        sw=k in ALONE;a=np.ones(len(p['v'])) if sw else ao(p,ripet[k.split('_')[0]]) if k in PETS else ao(p)
        out.append((k,p['v'],p['n'],p['t'],p['mat'],a,w))
    from pack import pack
    pack(out,{'bones':BN,'par':PAR,'rest':np.round(R,4).tolist(),'grip':{'c':np.round(gc,4).tolist(),'axis':np.round(ac,4).tolist(),'palm':np.round(pl,4).tolist(),'fwd':np.round(fw,4).tolist()}},[k+'R' for k,(p,mr) in parts.items() if mr]+['handR'])
