# loads the MakeHuman base mesh (CC0), applies body-shape targets, returns vertices (metres-ish, y up, facing +z), faces by group, joints and weights
import numpy as np, json, os, glob
D='/home/user/makehumancommunity/makehuman/makehuman/data/'
def load(targets):
    V=[];F={};g=None
    for l in open(D+'3dobjs/base.obj'):
        if l.startswith('v '):V.append([float(x) for x in l.split()[1:4]])
        elif l.startswith('g '):g=l.split()[1];F.setdefault(g,[])
        elif l.startswith('f '):F[g].append([int(t.split('/')[0])-1 for t in l.split()[1:]])
    V=np.array(V)
    for t,w in targets.items():
        for l in open(D+'targets/'+t+'.target'):
            if l[0]=='#' or not l.strip():continue
            i,x,y,z=l.split();V[int(i)]+=w*np.array([float(x),float(y),float(z)])
    r=json.load(open(D+'rigs/default.mhskel'));J={k:V[v].mean(0) for k,v in r['joints'].items()}
    W=json.load(open(D+'rigs/default_weights.mhw'))['weights']
    B={k:(J[b['head']],J[b['tail']],b['parent']) for k,b in r['bones'].items()}
    return V,F,B,W
ATH={'macrodetails/caucasian-male-young':1.0,'macrodetails/universal-male-young-maxmuscle-averageweight':.75,'macrodetails/universal-male-young-averagemuscle-averageweight':.25,
     'macrodetails/proportions/male-young-maxmuscle-averageweight-idealproportions':1.0,'macrodetails/height/male-young-maxmuscle-averageweight-maxheight':.35}
