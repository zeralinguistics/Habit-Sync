# the hunter, sculpted: body from MakeHuman (CC0), everything he wears from distance fields that follow it
import os,sys,time,json,pickle,numpy as np;sys.path.insert(0,os.path.dirname(os.path.abspath(__file__)))
import mh;from sculpt import *
from concurrent.futures import ProcessPoolExecutor
T=dict(mh.ATH);T.update({'torso/torso-vshape-incr':.45,'measure/measure-shoulder-dist-incr':.55,'measure/measure-upperleg-height-incr':.5,'measure/measure-lowerleg-height-incr':.55,
 'armslegs/l-upperarm-shoulder-muscle-incr':.5,'armslegs/r-upperarm-shoulder-muscle-incr':.5,'armslegs/l-lowerarm-muscle-incr':.5,'armslegs/r-lowerarm-muscle-incr':.5,'torso/torso-muscle-dorsi-incr':.5,'torso/torso-muscle-pectoral-incr':.0,
 'measure/measure-neck-circ-incr':.3,'armslegs/l-hand-scale-incr':.35,'armslegs/r-hand-scale-incr':.35})
V,F,B,W=mh.load(T)
def body_field():
    if os.path.exists('tights.pkl'):
        D,lo,h,n=pickle.load(open('tights.pkl','rb'));f=Field.__new__(Field);f.D,f.lo,f.h,f.n=D,lo,h,n;return f
    f=Field(V,F['helper-tights'],h=.07);pickle.dump((f.D,f.lo,f.h,f.n),open('tights.pkl','wb'));return f
f=body_field()
from scipy.ndimage import gaussian_filter
f2=Field.__new__(Field);f2.lo,f2.h,f2.n=f.lo,f.h,f.n;f2.D=gaussian_filter(f.D,3.2)
f3=Field.__new__(Field);f3.lo,f3.h,f3.n=f.lo,f.h,f.n;f3.D=gaussian_filter(f.D,(5,9,6))
j=lambda k,e=0:np.array(B[k][e])
SH,EL,WR,HP,KN,AN=j('upperarm01.L'),j('lowerarm01.L'),j('wrist.L'),j('upperleg01.L'),j('lowerleg01.L'),j('foot.L')
nrm=lambda v:np.asarray(v,float)/np.linalg.norm(v)
UA,FA=nrm(EL-SH),nrm(WR-EL)
CLOTH,PLATE,STEEL,SKIN,LEATHER,GLOW,TRIM,HOODC,SCARF=0,1,2,3,4,5,6,7,8
MX=np.array([-1,1,1.])
def mir(p):
    q=dict(p);q['v']=p['v']*MX;q['n']=p['n']*MX;q['t']=p['t'][:,::-1];return q
# ---------------------------------------------------------------- the pieces
def suit(P):
    d=f(P)-.085
    x,y,z=np.abs(P[...,0]),P[...,1],P[...,2]
    # quiet folds where cloth gathers: elbow, waist, behind the knee, crotch
    a=(P-EL)@UA;w=np.exp(-((ln(P-np.where(P[...,:1]<0,EL*MX,EL)))/1.25)**2);d=d+.035*w*np.sin(a*0+9*(y*.8+x*.55))
    w=np.exp(-((y-4.0)/.9)**2)*(x<3);d=d+.018*w*np.sin(7.5*y+2.2*np.sin(2*x)+z)
    k=np.where(P[...,:1]<0,KN*MX,KN);w=np.exp(-(ln(P-k)/1.3)**2);d=d+.03*w*np.sin(7*y+1.5*z)
    return smax(d,y-9.35,.05)
def cedge(x):return 4.72+.42*np.maximum(x-.1,0)**1.25                                   # the lower edge of the breastplate
def cface(P):
    x,y,z=np.abs(P[...,0]),P[...,1],P[...,2]
    return f3(P)-.40-.20*np.exp(-(x/.42)**2)*(z>0)*sstep(4.6,6.2,y)*sstep(8.9,8.0,y)-.055*sstep(-.16,.16,y-(6.42+.42*x))*sstep(-.4,.4,z)
def chest(P):
    x,y,z=np.abs(P[...,0]),P[...,1],P[...,2]
    s=cface(P);s=smax(s,-(y-cedge(x)),.07);s=smax(s,y-(8.75),.07);s=smax(s,-(f3(P)+.10),.02)
    arm=cap(P*np.where(P[...,:1]<0,MX,1),SH-UA*1.3,SH+UA*3,1.44,1.42);return smax(s,-arm,.09)
def chestrim(P):                                                                      # the bright edge of the plate
    x,y,z=np.abs(P[...,0]),P[...,1],P[...,2];s=np.sqrt(cface(P)**2+(y-cedge(x)-.03)**2)-.05
    arm=cap(P*np.where(P[...,:1]<0,MX,1),SH-UA*1.3,SH+UA*3,1.44,1.42);return smax(s,-arm+.02,.03)
CZ=float(np.interp(.56,f3(np.stack([0*np.linspace(.8,3.2,300),0*np.linspace(.8,3.2,300)+7.28,np.linspace(.8,3.2,300)],-1)),np.linspace(.8,3.2,300)))
def core(P):
    x,y,z=P[...,0],P[...,1],P[...,2];return (np.abs(x)/.24+np.abs(y-7.28)/.40+np.abs(z-CZ)/.26-1)*.18
def setting(P):                                                                       # what holds the stone
    x,y,z=P[...,0],P[...,1],P[...,2];q=(np.abs(x)/.24+np.abs(y-7.28)/.40-1)*.2;s=smax(np.abs(q-.045)-.035,np.abs(cface(P)-.0)-.11,.03);return smax(s,-(z-1),.02)
BE=[(5.35,4.30),(4.62,3.62),(3.92,2.95)]                                             # three lames between breastplate and belt
def bface(P,k):
    x,y,z=np.abs(P[...,0]),P[...,1],P[...,2];t,b=BE[k];dip=.24*np.exp(-(x/1.0)**2)*(z>0);u=sat((t-dip-y)/(t-b));return f3(P)-.24-.03*(2-k)*0-.10*u-.09*np.exp(-(x/.30)**2)*(z>0),y-(b-dip),y-(t-dip)
def belly(P):
    d=np.full(P.shape[:-1],9.)
    for k in range(3):
        s,lo,hi=bface(P,k);s=smax(s,-lo,.05);s=smax(s,hi,.05);d=np.minimum(d,s)
    return smax(d,-(f3(P)+.05),.02)
def bellyrim(P):
    d=np.full(P.shape[:-1],9.)
    for k in range(3):
        s,lo,hi=bface(P,k);d=np.minimum(d,np.sqrt((s-.01)**2+(lo-.03)**2)-.036)
    return d
def belt(P):
    x,y,z=P[...,0],P[...,1],P[...,2]
    d=smax(f3(P)-.46,np.abs(y-3.12)-.25,.09);d2=smax(f3(P)-.56,np.abs(y-2.80+.16*x)-.14,.07);return smax(np.minimum(d,d2),-(f3(P)+.10),.02)
def pouch(P):
    d=9*np.ones(P.shape[:-1])
    for an,h in ((2.25,.34),(-2.1,.34),(2.75,.30)):
        c=np.array([np.sin(an)*2.18,2.72,np.cos(an)*1.62-.05]);r=rotm([0,1,0],an);d=np.minimum(d,box(P,c,[.26,h,.13],.10,r));d=np.minimum(d,box(P,c+np.array([0,.17,0])+r@np.array([0,0,.05]),[.29,.15,.14],.07,r))
    return d
BZ=float(np.interp(.40,f3(np.stack([0*np.linspace(.6,2.6,200),0*np.linspace(.6,2.6,200)+3.12,np.linspace(.6,2.6,200)],-1)),np.linspace(.6,2.6,200)))
def buckle(P):
    b=box(P,[0,3.12,BZ],[.40,.26,.10],.08);h=box(P,[0,3.12,BZ+.24],[.23,.11,.22],.03);return smax(b,-h,.04)
def tasset(P):                                                                        # three lames over the hip
    x,y,z=P[...,0],P[...,1],P[...,2];an=np.arctan2(z-.05,x-.7)-.10;d=np.full(x.shape,9.)
    for i,(t,b,w) in enumerate([(2.95,2.05,.98),(2.35,1.40,.90),(1.72,.55,.80)]):
        k=sat((t-y)/(t-b));s=f(P)-(.36+.05*i+.13*k);s=smax(s,-(f(P)-.05),.02);s=smax(s,np.abs(an)*1.6-w*1.6,.08);s=smax(s,y-t,.05);s=smax(s,b+(.50 if i==2 else .22)*np.abs(an)**1.5-y,.06);d=np.minimum(d,s)
    return smax(d,.8-x,.05)
PO=nrm([.62,.78,.02])
def lame(P,k):
    """one lame as a shell: (distance to its middle surface, how far along the arm, the lower edge)"""
    c=SH+UA*(.06+.66*k)+np.array([.06,.12-.05*k,-.02]);r=np.array([1.50-.15*k,1.40-.14*k,1.50-.15*k]);q=P-c;al=q@UA;zz=P[...,2]-SH[2]
    fl=1+.13*sat((al+.1)/.9)**1.5;e=ell(q/fl[...,None],[0,0,0],r);side=np.exp(-(zz/(.62-.08*k))**2);e=e-(.62,.16,.12)[k]*sstep(.30,1.45,q@nrm([1,.30,0]))*side*sstep(-.2,.8,q@PO)
    e=e-.05*np.exp(-(zz/.16)**2)*(q@PO>0)
    low=(.60,.62,.66)[k]+.16*np.exp(-(zz/.55)**2)-.10*(zz/1.2)**2;return q,al,e,low,zz
def pauldron(P):
    d=np.full(P.shape[:-1],9.)
    for k in range(3):
        q,al,e,low,zz=lame(P,k);s=np.abs(e)-.07;s=smax(s,al-low,.05);s=smax(s,-(al+(1.05 if k==0 else .05)),.05);s=smax(s,-(q@PO+(.16 if k==0 else .10)),.06)
        if k==0:s=smax(s,-(q@nrm([.9,-.1,0])+.86),.06)
        d=np.minimum(d,s)
    return d
def rim(P):   # a thin raised edge on every lame
    d=np.full(P.shape[:-1],9.)
    for k in range(3):
        q,al,e,low,zz=lame(P,k);s=np.sqrt((e-.055)**2+(al-low+.02)**2)-(.055,.042,.042)[k];d=np.minimum(d,smax(s,-(q@PO+.10),.03))
    return d
OUT=nrm(np.cross(UA,FA));                                          # the hinge of the elbow
BK=nrm(np.cross(FA,OUT))                                           # away from the crease of the elbow
def bracer(P):
    L=np.linalg.norm(WR-EL);q=P-EL;a=(q@FA)/L;b=q@BK
    s=np.abs(f2(P)-.21-.12*sat((.35-a)/.35)-.07*np.exp(-(((q@OUT))/.20)**2)*sat(b))-.07
    s=smax(s,(.20-.34*sstep(.2,1.0,b)-a)*L,.05);s=smax(s,(a-.90)*L,.05)
    return s
def cuff(P):
    L=np.linalg.norm(WR-EL);a=((P-EL)@FA)/L
    d=np.minimum(smax(np.abs(f(P)-.27)-.07,(np.abs(a-.86)-.035)*L,.05),smax(np.abs(f(P)-.28)-.06,(np.abs(a-.30)-.022)*L,.04));return smax(d,ln(P-(EL+WR)/2)-2.2,.05)
def elbow(P):
    c=EL+BK*.18;q=P-c;s=np.abs(ell(P,c,[.86,.86,.86]))-.07;s=smax(s,-(q@BK-.12),.06);return s
def knee(P):
    c=KN+np.array([-.02,.06,.30]);q=P-c;x,y,z=q[...,0],q[...,1],q[...,2]
    e=ell(P,c,[.92,1.22,.98])-.20*np.exp(-(x/.17)**2)*(z>0);s=np.abs(e)-.075;s=smax(s,-(z-.30),.06);s=smax(s,np.abs(x)*.85+np.abs(y-.05)*.72-.98,.12);return s
def greave(P):
    x,y,z=P[...,0]-np.interp(P[...,1],[AN[1],KN[1]],[AN[0],KN[0]]),P[...,1],P[...,2]
    s=np.abs(f2(P)-.20-.13*np.exp(-(x/.24)**2)*(z>.3)-.07*sat((y+4.4)/.8))-.075;top=-3.62+.55*np.exp(-(x/.55)**2)*(z>.2)-.35*(z<=.2)
    s=smax(s,y-top,.05);low=-7.55-.38*np.exp(-(x/.5)**2)*(z>.2);return smax(s,low-y,.05)
FT=nrm(np.array([.06,0,1.]))                                                          # where the toes point
def last(P):
    y=P[...,1];ax=np.array([FT[2],0,-FT[0]]);q=P-np.array([AN[0],0,AN[2]]);u=q@FT;w=q@ax;Q=np.stack([w,y,u],-1);fl=-9.05
    foot=ell(Q,[.01,fl+.36,.95],[.50,.56,1.45]);foot=smin(foot,ell(Q,[-.03,fl+.26,1.85],[.50,.36,.86]),.30);foot=smin(foot,ell(Q,[0,fl+.60,-.14],[.47,.78,.66]),.35)
    shaft=cap(Q,[0,fl+1.0,-.02],[0,-7.0,.02],.52,.72);return Q,w,y,u,fl,foot,smin(foot,shaft,.55)
def boot(P):
    Q,w,y,u,fl,foot,d=last(P);d=smax(d,-(y-fl),.08);d=d+.018*np.sin(10*(y+.35*u)+1.0)*np.exp(-(((y+8.05)/.42)**2))*np.exp(-((u-.45)/.5)**2);d=smax(d,y+6.95,.06)
    wd=.50+.07*np.exp(-((u-1.55)/.8)**2)-.05*np.exp(-((u-.45)/.4)**2);pt=.30*sat((u-1.7)/.95)**2
    so=smax(smax(np.abs(w)-wd+pt,np.abs(u-.90)-1.80,.4),np.abs(y-fl+.0)-.085,.04);heel=smax(smax(np.abs(w)-.44,np.abs(u+.36)-.42,.25),np.abs(y-fl+.10)-.15,.04);return np.minimum(d,np.minimum(so,heel))
def sabaton(P):                                                                       # four small lames from the toe to the ankle
    Q,w,y,u,fl,foot,bo=last(P);d=np.full(y.shape,9.)
    for i,(a,b) in enumerate([(1.62,2.95),(1.06,1.86),(.50,1.30),(-.02,.74)]):
        k=sat((b-u)/(b-a));s=np.abs(bo-.055-.055*(1-k)-.02*np.exp(-(w/.12)**2))-.045;edge=.22*(w/.5)**2;s=smax(s,u-b+edge,.04);s=smax(s,a-u-edge*.6,.04);s=smax(s,fl+.10+.05*i-y,.04);d=np.minimum(d,s)
    return smax(d,y-(-7.85),.05)
def bootcuff(P):
    d=smax(np.abs(ln((P-np.array([AN[0],0,AN[2]]))*np.array([1,0,1]))-.77)-.055,np.abs(P[...,1]+7.02)-.12,.05);return d
# ---------------------------------------------------------------- head
HC=np.array([0,10.72,.22])
def hood_out(P):
    x,y,z=P[...,0],P[...,1],P[...,2]
    d=ell(P,HC,[1.42,1.64,1.58]);d=smin(d,cap(P,[0,11.45,-.30],[0,11.95,-1.75],1.05,.30),1.1)     # drawn back to a point
    d=smin(d,cap(P,[0,11.98,.30],[0,11.72,1.86],.60,.16),.75)                                     # the brow that shades the face
    dr=ell(P,[0,9.30,.10],[1.86,1.12,1.52]);d=smin(d,dr,.55)
    an=np.arctan2(x,-(z-.1));k=sstep(11.2,9.5,y);d=d+.050*k*np.sin(6*an+1.7*y+.8*np.sin(3*an))+.020*k*np.sin(13*an-2.1*y)+.03*np.exp(-(x/.10)**2)*(z<.6)*sstep(10,11,y)*-1
    return smax(d,-(y-8.70-.12*np.abs(x)),.12)
def hood_open(P):
    q=P.copy();q[...,0]=np.abs(q[...,0])+.78;tilt=.20;y,z=q[...,1]-10.42,q[...,2]-1.95;q[...,1]=y*np.cos(tilt)-z*np.sin(tilt);q[...,2]=z*np.cos(tilt)+y*np.sin(tilt)
    return ell(q,[0,0,0],[1.74,1.60,1.74])
def hood(P):
    o=hood_out(P);inn=ell(P,HC+np.array([0,-.10,.10]),[1.27,1.48,1.44]);inn=smin(inn,ell(P,[0,9.2,.25],[1.35,1.2,1.2]),.4)
    op=hood_open(P);d=smax(o,-inn,.05);d=smax(d,-op,.06);hem=np.sqrt(o*o+op*op)-.095;return smin(d,smax(hem,-(P[...,1]-9.0),.1),.05)
fh=None
def head_field():
    global fh
    if fh is None:
        ids=[q for q in F['body'] if all(V[i][1]>9.0 and abs(V[i][0])<1.4 for i in q)];fh=Field(V,ids,h=.05,band=.6,pad=.8)
        from scipy.ndimage import gaussian_filter
        fh.D=gaussian_filter(fh.D,8.)
    return fh
def mask(P):                                                                          # a half mask from the bridge of the nose to the throat
    x,y,z=np.abs(P[...,0]),P[...,1],P[...,2];h=head_field()(P);s=h-.16-.10*np.exp(-(x/.16)**2)*(z>.6)
    top=10.34+.16*np.exp(-(x/.22)**2)-.10*sstep(.3,.9,x);s=smax(s,y-top,.05);s=smax(s,9.25-y,.05);s=smax(s,.15-z,.05);g=np.abs(y-(9.92-.35*x))-.016;s=smax(s,-smax(smax(g,-(h-.05),.02),x-.62,.02),.02);return smax(s,-(h+.10),.02)
def cowl(P):
    x,y,z=P[...,0],P[...,1],P[...,2];an=np.arctan2(x,z)
    r=np.sqrt((x/1.12)**2+((z-.12)/1.0)**2);yy=8.86+.16*np.cos(an)*-1+.10*np.sin(2*an+.6)
    d=np.sqrt((r-1.42)**2+((y-yy)*1.05)**2)-.42;d=d+.055*np.sin(9*(y-yy)+3*an+1.2*np.sin(2*an))+.03*np.sin(5*an+4*(y-yy))
    d2=np.sqrt((r-1.62)**2+((y-yy+.42+.10*np.sin(3*an))*1.1)**2)-.30;return smin(d,d2+.035*np.sin(8*(y-yy)-4*an),.10)
# ---------------------------------------------------------------- sword: along -y from the hand, edge on x
BL=10.6
def blade(P):
    x,y,z=P[...,0],P[...,1],P[...,2];t=sat(-y/BL);w=.44-.13*t+.03*np.exp(-((y+1.0)/.35)**2);tip=sat((-y-(BL-1.25))/1.25);w=w*np.sqrt(np.maximum(1-tip**1.35,0))
    d=(np.abs(x)*.26+np.abs(z)*.965)-w*.26;d=np.maximum(d,np.abs(z)-.085);d=np.maximum(d,y+.55);d=np.maximum(d,-(y+BL));ful=np.maximum(np.maximum(np.abs(x)-.085,.034-np.abs(z)),np.abs(y+4.5)-3.4);return np.maximum(d,-ful)
def rune(P):return box(P,[0,-4.6,0],[.030,3.4,.080],.014)
def guard(P):
    x,y,z=P[...,0],P[...,1],P[...,2];c=np.abs(x);d=smin(box(P,[0,-.46,0],[.30,.17,.17],.07),cap(np.stack([c,y,z],-1),[.2,-.46,0],[1.05,-.72,0],.15,.055),.12);return smin(d,cap(np.stack([c,y,z],-1),[1.05,-.72,0],[1.18,-1.05,0],.055,.012),.05)
def grip(P):
    y=P[...,1];an=np.arctan2(P[...,2],P[...,0]);return smax(np.sqrt(P[...,0]**2+(P[...,2]*1.12)**2)-.155+.012*np.sin(9*y+an*2)+.012*np.sin(9*y-an*2),np.abs(y-.62)-1.0,.04)
def pommel(P):return smin(ell(P,[0,1.72,0],[.21,.24,.21]),box(P,[0,1.55,0],[.13,.06,.13],.04),.06)
# ---------------------------------------------------------------- gear
def tube(P,pts,rs):
    """a bent horn, tail or neck: cones between points"""
    pts=np.asarray(pts,float);d=None
    for i in range(len(pts)-1):
        c=cap(P,pts[i],pts[i+1],rs[i],rs[i+1]);d=c if d is None else smin(d,c,.10)
    return d
def sym(P):
    q=P.copy();q[...,0]=np.abs(q[...,0]);return q
def horns(P):
    q=sym(P);t=np.linspace(0,1,9);pts=np.stack([.98+1.15*np.sin(t*2.1),11.35+1.9*t**1.25,.55-1.35*np.sin(t*1.5)+1.3*t*t],-1);r=.30*(1-t)**.8+.02
    d=tube(q,pts,r);al=q[...,1]*1.6+q[...,0];return d+.022*np.sin(10*al)*sat((12.9-q[...,1])/1.2)
def crown(P):
    x,y,z=P[...,0],P[...,1]-(12.0-.26*(P[...,2]-.1)),P[...,2]-.05;an=np.arctan2(x,z);r=np.sqrt((x/1.0)**2+(z/1.12)**2)
    pk=.62*np.maximum(0,1-np.abs(((an/(2*np.pi/9)+.5)%1)-.5)*2/.86)**1.25*(1+.45*np.exp(-(an/.42)**2));s=np.abs(r-1.20-.10*np.maximum(y,0))-.05;s=smax(s,y-.16-pk,.03);s=smax(s,-.20-y,.03)
    band=np.sqrt((r-1.25)**2+(np.abs(y+.02)-.13)**2)-.035;return np.minimum(s,band)
def crownstone(P):return ell(P,[0,12.0-.26*1.34+.06,1.43],[.12,.17,.08])
def halo(P):
    x,y,z=P[...,0],P[...,1]-11.0,P[...,2]+1.55;r=np.sqrt(x*x+y*y);an=np.arctan2(x,y);d=np.sqrt((r-2.25)**2+z*z)-.055;d=np.minimum(d,np.sqrt((r-1.98)**2+z*z)-.022)
    k=((an/(2*np.pi/16)+.5)%1-.5)*(2*np.pi/16);u=r*np.cos(k);v=r*np.sin(k);L=2.55+.34*(np.round(an/(2*np.pi/16))%2==0);return np.minimum(d,np.maximum(np.abs(v)-.075*sat((L-u)/.5),np.maximum(np.maximum(2.2-u,u-L),np.abs(z)-.03)))
def dagger(P):
    x,y,z=P[...,0],P[...,1],P[...,2];t=sat((-y-.4)/3.6);w=.30*np.maximum(1-t**2.2,0)+.0;cx=.16*np.sin(t*2.4);d=(np.abs(x-cx)*.3+np.abs(z)*.95)-w*.3;d=np.maximum(d,np.maximum(y+.38,-(y+4.0)));return d
def dguard(P):
    x,y,z=np.abs(P[...,0]),P[...,1],P[...,2];return smin(cap(np.stack([x,y,z],-1),[0,-.36,0],[.42,-.50,0],.13,.05),ell(P,[0,1.02,0],[.17,.17,.17]),.02)
def dgrip(P):
    y=P[...,1];an=np.arctan2(P[...,2],P[...,0]);return smax(np.sqrt(P[...,0]**2+P[...,2]**2)-.145+.012*np.sin(10*y+an*2),np.abs(y-.36)-.72,.04)
def pole(P):
    y=P[...,1];d=cap(P,[0,-9.2,0],[0,9.6,0],.13,.13)+.010*np.sin(14*y)*(np.abs(y)<1.2);d=smin(d,cap(P,[0,-9.9,0],[0,-9.0,0],.03,.16),.05)
    for c in(-1.5,1.7,8.7):d=smin(d,np.sqrt((np.sqrt(P[...,0]**2+P[...,2]**2)-.13)**2+(y-c)**2)-.07,.05)
    return d
def sblade(P):                                                                        # the crescent of the scythe
    x,y,z=P[...,0],P[...,1],P[...,2];c=np.array([-4.6,3.9]);r=np.sqrt((x-c[0])**2+(y-c[1])**2);an=np.arctan2(x-c[0],y-c[1]);t=sat((.72-an)/1.75);w=.82*np.maximum(1-t,0)**.62+.02;R=7.15+.25*np.sin(t*2.6)
    u=(r-(R-w*.35));e=np.abs(u)/np.maximum(w,.03);d=(np.abs(z)-.12*np.maximum(1-e,0))*.6;return np.maximum(np.maximum(d,(np.abs(u)-w)*.8),np.maximum(an-.72,-1.05-an)*3)
def srune(P):
    x,y,z=P[...,0],P[...,1],P[...,2];c=np.array([-4.6,3.9]);r=np.sqrt((x-c[0])**2+(y-c[1])**2);an=np.arctan2(x-c[0],y-c[1]);return np.maximum(np.maximum(np.abs(r-7.02)-.045,np.abs(z)-.13),np.maximum(an-.55,-.62-an)*3)
def flask(P):                                                                         # held by the neck, the opening is up
    y=P[...,1];d=smin(ell(P,[0,-1.30,0],[.98,1.15,.62]),cap(P,[0,-.5,0],[0,.75,0],.30,.17),.35);d=smin(d,cap(P,[0,.75,0],[0,.92,0],.25,.25),.04);d=smin(d,ln(np.stack([np.sqrt(P[...,0]**2+(y+1.3)**2)-.98,P[...,2]*.9],-1))-.09,.05);return d
def flaskglow(P):return np.maximum(ell(P,[0,-1.30,.05],[.52,.62,.66]),-P[...,2]+.3)
def logs(P):
    d=None
    for i in range(5):
        a=i*2*np.pi/5+.3;q=cap(P,[1.25*np.cos(a),-.02,1.25*np.sin(a)],[.12*np.cos(a),.95,.12*np.sin(a)],.20,.15);an=np.arctan2(P[...,2]-.6*np.sin(a),P[...,0]-.6*np.cos(a));q=q+.018*np.sin(9*an+7*P[...,1]);d=q if d is None else np.minimum(d,q)
    return d
def bar(P):return cap(P,[-6.5,0,0],[6.5,0,0],.13,.13)
# ---- the companions, each around its own origin on the ground, looking to +z
def wolf_body(P):
    q=sym(P);x,y,z=P[...,0],P[...,1],P[...,2]
    d=cap(P,[0,1.35,-1.35],[0,3.7,.35],1.05,.92);d=smin(d,ell(P,[0,3.75,.62],[.98,1.25,.95]),.6);d=smin(d,cap(P,[0,4.2,.55],[0,5.55,.95],.92,.62),.5)   # haunch to neck
    d=smin(d,ell(q,[.82,1.0,-1.15],[.62,1.05,1.1]),.45);d=smin(d,cap(q,[.72,.42,-.6],[.86,.24,.75],.30,.27),.25)                                        # hind legs folded
    d=smin(d,cap(q,[.52,3.3,.85],[.50,1.5,1.0],.46,.27),.35);d=smin(d,cap(q,[.50,1.5,1.0],[.52,.28,1.05],.27,.23),.12);d=smin(d,ell(q,[.54,.22,1.32],[.30,.22,.44]),.15)
    an=np.arctan2(x,z);d=d+.05*np.sin(7*an+3*y)*np.exp(-((y-4.4)/1.1)**2)+.03*np.sin(6*y+5*an);return smax(d,-y,.05)
def wolf_head(P):
    q=sym(P);d=ell(P,[0,6.15,1.15],[.74,.70,.86]);d=smin(d,cap(P,[0,5.98,1.65],[0,5.72,2.75],.42,.23),.32);d=smin(d,ell(q,[.46,5.92,1.05],[.42,.52,.52]),.3);d=smin(d,cap(P,[0,5.5,1.0],[0,5.55,2.3],.36,.14),.2)
    ear=smax(cap(q,[.42,6.55,.78],[.66,7.55,.62],.34,.03),-cap(q,[.46,6.65,1.02],[.66,7.4,.80],.20,.02),.05);d=smin(d,ear,.10);return smin(d,ell(P,[0,5.80,2.95],[.13,.11,.10]),.05)
def wolf_tail(P):return tube(P,[[0,.75,-2.0],[.55,.38,-2.75],[1.45,.32,-2.7],[2.15,.36,-1.95],[2.35,.40,-1.0]],[.30,.42,.46,.36,.06])
def wolf_eyes(P):return ell(sym(P)@rotm([0,0,1],.35).T.T,sym(np.array([[.30,6.18,1.86]]))[0]@rotm([0,0,1],.35),[.15,.055,.08])
def raven_body(P):
    q=sym(P);d=smin(ell(P@rotm([1,0,0],-.55),np.array([0,.95,0])@rotm([1,0,0],-.55),[.42,.78,.46]),ell(P,[0,1.62,.42],[.30,.32,.34]),.25);d=smin(d,cap(P,[0,1.60,.66],[0,1.47,1.10],.12,.02),.06)
    d=smin(d,smax(ell(P,[0,.18,-.85],[.24,.14,.95]),-9,.01),.18);d=smin(d,cap(q,[.16,.35,.15],[.17,.02,.18],.07,.05),.05)
    w=ell((q-np.array([.40,.92,-.18]))@rotm([1,0,0],-.75),[0,0,0],[.14,.98,.40]);return smin(d,w,.05)
def raven_eyes(P):return ell(sym(P),[.235,1.70,.60],[.05,.055,.07])
def drake_body(P):
    q=sym(P);d=cap(P,[0,.2,-.7],[0,1.15,.55],.52,.62);d=smin(d,tube(P,[[0,1.3,.6],[0,2.1,1.0],[0,2.75,.95]],[.50,.32,.27]),.3);d=smin(d,cap(q,[.45,.2,-.5],[.62,-.75,-.15],.34,.12),.15);d=smin(d,cap(q,[.42,.95,.7],[.55,.05,1.15],.20,.09),.12)
    y,z=P[...,1],P[...,2];return d+.02*np.sin(14*y+9*z)
def drake_head(P):
    q=sym(P);d=smin(ell(P,[0,2.95,1.2],[.36,.33,.50]),cap(P,[0,2.88,1.5],[0,2.74,2.15],.25,.14),.15);d=smin(d,cap(q,[.20,3.15,.95],[.42,3.75,.10],.11,.015),.05);return smin(d,cap(q,[.30,2.90,.95],[.62,2.95,.45],.09,.01),.05)
def drake_eyes(P):return ell(sym(P),[.27,3.02,1.52],[.05,.05,.12])
def drake_tail(P):
    d=tube(P,[[0,.15,-.8],[0,-.35,-1.6],[.2,-.75,-2.5],[.7,-.70,-3.3],[1.3,-.30,-3.7]],[.42,.30,.20,.11,.04]);return smin(d,smax(np.abs(P[...,1]+.22)-.05,ln((P-np.array([1.45,-.25,-3.8]))*np.array([1,.5,1]))-.42,.03),.05)
def drake_wing(P):                                                                    # the left one, spread; membrane between three fingers
    r=np.array([.35,1.25,.0]);w=np.array([1.9,2.75,-.25]);tp=[np.array([4.7,2.55,-.7]),np.array([4.0,.45,-.8]),np.array([2.5,-.75,-.7])];d=tube(P,[r,w],[.16,.10])
    for t in tp:d=smin(d,tube(P,[w,(w+t)/2+np.array([.12,.18,.05]),t],[.09,.065,.02]),.05)
    pts=[r,w,tp[0],tp[1],tp[2],np.array([.45,.25,-.35])];x,y,z=P[...,0],P[...,1],P[...,2];zz=-.02-.14*x-.05*np.sin(x*1.5);poly=np.array([p[:2] for p in pts]);s=np.full(x.shape,-1e9);ins=np.zeros(x.shape,bool);dd=np.full(x.shape,1e9)
    for i in range(len(poly)):
        a,b=poly[i],poly[(i+1)%len(poly)];e=b-a;h=sat(((x-a[0])*e[0]+(y-a[1])*e[1])/(e@e));dd=np.minimum(dd,np.hypot(x-a[0]-e[0]*h,y-a[1]-e[1]*h));c=((a[1]>y)!=(b[1]>y))&(x<(b[0]-a[0])*(y-a[1])/((b[1]-a[1]) or 1e-9)+a[0]);ins^=c
    m=np.where(ins,-dd,dd)
    for i,(a,b) in enumerate([(tp[0],tp[1]),(tp[1],tp[2]),(tp[2],pts[5])]):c=(a+b)/2;m=np.maximum(m,-(np.hypot((x-c[0]-.25*(c[0]-w[0])),(y-c[1]-.25*(c[1]-w[1])))-.62*np.linalg.norm(a[:2]-b[:2])/1.15))
    return smin(d,smax(np.abs(z-zz)-.035,m,.03),.04)
DARK=12                                                                               # fur, feathers and scales: shadow with a rim of light
GEAR={
 'horns':(horns,[-2.6,10.8,-1.6],[2.6,13.9,2.0],.045,1100,TRIM,0),'crown':(crown,[-1.7,11.0,-1.8],[1.7,13.6,1.9],.04,1500,TRIM,0),'crownstone':(crownstone,[-.2,11.4,1.2],[.2,12.1,1.6],.03,60,GLOW,0),'halo':(halo,[-3.1,7.9,-1.7],[3.1,14.1,-1.4],.045,1500,GLOW,0),
 'dagger':(dagger,[-.5,-4.1,-.2],[.6,-.3,.2],.03,300,STEEL,0),'dguard':(dguard,[-.6,-.7,-.25],[.6,1.3,.25],.03,220,TRIM,0),'dgrip':(dgrip,[-.25,-.5,-.25],[.25,1.2,.25],.03,200,LEATHER,0),
 'pole':(pole,[-.3,-10.1,-.3],[.3,9.9,.3],.05,700,LEATHER,0),'sblade':(sblade,[-9.6,8.2,-.25],[1.2,12.2,.25],.045,900,STEEL,0),'srune':(srune,[-9.0,8.4,-.2],[1.0,11.6,.2],.035,220,GLOW,0),
 'flask':(flask,[-1.2,-2.7,-.8],[1.2,1.2,.8],.05,460,PLATE,0),'flaskglow':(flaskglow,[-.7,-2.1,.1],[.7,-.5,.9],.035,90,GLOW,0),'logs':(logs,[-1.6,-.3,-1.6],[1.6,1.3,1.6],.05,420,LEATHER,0),'bar':(bar,[-6.8,-.3,-.3],[6.8,.3,.3],.06,220,STEEL,0),
 'wolf_body':(wolf_body,[-1.8,-.1,-2.7],[1.8,6.6,2.1],.07,1900,DARK,0),'wolf_head':(wolf_head,[-1.2,4.9,-.1],[1.2,7.8,3.2],.05,1100,DARK,0),'wolf_tail':(wolf_tail,[-.6,-.2,-3.4],[2.9,1.3,-.7],.06,300,DARK,0),'wolf_eyes':(wolf_eyes,[-.7,5.9,1.6],[.7,6.5,2.1],.02,80,GLOW,0),
 'raven_body':(raven_body,[-.9,-.1,-2.0],[.9,2.1,1.3],.035,900,DARK,0),'raven_eyes':(raven_eyes,[-.4,1.55,.45],[.4,1.85,.75],.015,60,GLOW,0),
 'drake_body':(drake_body,[-1.2,-1.0,-1.6],[1.2,3.2,1.6],.05,1100,DARK,0),'drake_head':(drake_head,[-.9,2.3,-.1],[.9,4.0,2.4],.035,600,DARK,0),'drake_eyes':(drake_eyes,[-.4,2.9,1.3],[.4,3.15,1.75],.015,60,GLOW,0),'drake_tail':(drake_tail,[-.6,-1.1,-4.4],[2.1,.7,-.4],.045,400,DARK,0),'drake_wing':(drake_wing,[-.1,-1.4,-1.1],[5.0,3.3,.4],.04,900,DARK,1),
}
JOBS={ # name: (field, box low, box high, step, triangles, material, mirrored)
 'suit':(suit,[-6.6,-7.7,-1.9],[6.6,9.5,2.6],.085,8200,CLOTH,0),
 'chest':(chest,[-2.9,4.4,-2.2],[2.9,8.9,2.8],.05,2400,9,0),'chestrim':(chestrim,[-2.9,4.4,-2.2],[2.9,8.9,2.8],.04,800,TRIM,0),'core':(core,[-.4,6.7,CZ-.4],[.4,7.8,CZ+.4],.03,80,GLOW,0),'setting':(setting,[-.5,6.6,1.2],[.5,7.9,3.0],.03,260,TRIM,0),
 'belly':(belly,[-2.7,2.5,-2.1],[2.7,5.6,2.6],.045,1700,PLATE,0),'bellyrim':(bellyrim,[-2.7,2.5,-2.1],[2.7,5.6,2.6],.03,1000,TRIM,0),'belt':(belt,[-2.8,2.2,-2.2],[2.8,3.6,2.5],.05,1000,LEATHER,0),'pouch':(pouch,[-2.7,2.0,-2.2],[2.7,3.3,1.2],.045,620,LEATHER,0),'buckle':(buckle,[-.7,2.7,BZ-.4],[.7,3.6,BZ+.4],.035,240,STEEL,0),
 'tasset':(tasset,[.6,.2,-2.0],[3.4,3.1,2.4],.045,1000,PLATE,1),'pauldron':(pauldron,[1.0,5.0,-2.0],[6.2,10.8,2.4],.045,2400,PLATE,1),'rim':(rim,[1.0,5.0,-2.0],[6.2,10.8,2.4],.03,900,TRIM,1),
 'bracer':(bracer,[4.0,3.8,-.6],[7.0,6.6,3.0],.04,900,10,1),'cuff':(cuff,[4.0,3.8,-.6],[7.0,6.6,3.0],.04,420,TRIM,1),'elbow':(elbow,[3.5,4.6,-1.0],[5.8,6.9,1.6],.045,300,PLATE,1),
 'knee':(knee,[.5,-4.3,-.4],[3.0,-1.2,2.0],.045,420,PLATE,1),'greave':(greave,[.9,-8.2,-1.4],[3.3,-2.8,1.7],.045,1000,11,1),'boot':(boot,[1.2,-9.4,-1.2],[3.5,-6.8,3.2],.045,900,LEATHER,1),'sabaton':(sabaton,[1.2,-9.4,-1.2],[3.5,-7.6,3.4],.03,900,PLATE,1),'bootcuff':(bootcuff,[1.2,-7.3,-1.2],[3.4,-6.8,1.4],.04,260,LEATHER,1),
 'hood':(hood,[-2.3,8.4,-2.5],[2.3,12.9,2.7],.05,3600,HOODC,0),'mask':(mask,[-1.2,9.0,-.1],[1.2,10.8,2.2],.035,700,PLATE,0),'cowl':(cowl,[-2.7,7.6,-2.2],[2.7,9.8,2.5],.06,1500,SCARF,0),
 'blade':(blade,[-.6,-10.8,-.18],[.6,-.4,.18],.035,460,STEEL,0),'rune':(rune,[-.1,-8.2,-.14],[.1,-1.0,.14],.02,60,GLOW,0),'guard':(guard,[-1.4,-1.2,-.35],[1.4,-.1,.35],.035,420,TRIM,0),'grip':(grip,[-.25,-.5,-.25],[.25,1.7,.25],.03,360,LEATHER,0),'pommel':(pommel,[-.3,1.4,-.3],[.3,2.05,.3],.03,160,TRIM,0),
}
def blade_mesh():
    ys=[-.52,-1.0,-3.,-5.,-7.,-9.,-9.4,-9.8,-10.2,-BL];v=[];n=[];t=[]
    def ring(y):
        q=-y/BL;w=.45-.12*q;tip=sat((-y-(BL-1.6))/1.6);w*=max(1-tip**1.15,0);h=.085*min(1,w/.2);return w,h
    for sx in(1,-1):
        for sz in(1,-1):
            o=len(v)
            for y in ys:
                w,h=ring(y);v+=[[0,y,sz*h],[sx*w*.62,y,sz*h*.62],[sx*w,y,0]];m1=nrm([sx*.10,0,sz]);m2=nrm([sx*.42,0,sz]);n+=[m1,m1,m2]
            for i in range(len(ys)-1):
                for c in range(2):
                    a,b,d,e=o+i*3+c,o+i*3+c+1,o+i*3+c+3,o+i*3+c+4
                    for q in([a,d,b],[b,d,e]):
                        p=[np.array(v[k]) for k in q];t.append(q if np.cross(p[1]-p[0],p[2]-p[0])@np.array([sx*.3,0,sz])>=0 else q[::-1])
    return {'v':np.array(v,float),'n':np.array(n,float),'t':np.array(t),'mat':STEEL}
JOBS.update(GEAR)
def run(k):
    fn,lo,hi,h,n,m,mr=JOBS[k];p=blade_mesh() if k=='blade' else mesh(fn,lo,hi,h,n,m);p['name']=k;return k,p,mr
# ---------------------------------------------------------------- hands and face straight from the body
def sub(faces,keep):
    fs=[q for q in faces if all(keep[i] for i in q)];ids=sorted({i for q in fs for i in q});m={i:n for n,i in enumerate(ids)};return ids,[[m[i] for i in q] for q in fs]
if __name__=='__main__':
    t=time.time();names=sys.argv[1:] or list(JOBS);parts=pickle.load(open('parts.pkl','rb')) if sys.argv[1:] and os.path.exists('parts.pkl') else {}
    with ProcessPoolExecutor(3) as ex:
        for k,p,mr in ex.map(run,names):parts[k]=(p,mr);print(k,len(p['v']),len(p['t']),'mirrored' if mr else '')
    pickle.dump(parts,open('parts.pkl','wb'));print('total tris',sum(len(p['t'])*(2 if mr else 1) for p,mr in parts.values()),round(time.time()-t,1),'s')
