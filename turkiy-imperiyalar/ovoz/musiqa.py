"""Fon musiqasi: doira zarbi, tanbursimon torlar va past guvillash. Hammasi kodda sintez qilingan, begona yozuv yo'q."""
import sys,numpy as np
from scipy.signal import butter,sosfilt,fftconvolve
from scipy.io import wavfile
SR=48000; DUR=60.0; N=int(SR*DUR); rng=np.random.default_rng(7); L=np.zeros(N+SR*4); R=L.copy(); W=L.copy()
def f(m): return 440*2**((m-69)/12)
def bp(x,lo,hi): return sosfilt(butter(2,[lo,hi],'band',fs=SR,output='sos'),x)
def lp(x,h): return sosfilt(butter(2,h,'low',fs=SR,output='sos'),x)
def put(t,x,g,pan=0,wet=.25):
    i=int(t*SR)
    if i<0 or i>=N: return
    n=min(len(x),len(L)-i); L[i:i+n]+=x[:n]*g*np.sqrt((1-pan)/2)*1.41; R[i:i+n]+=x[:n]*g*np.sqrt((1+pan)/2)*1.41; W[i:i+n]+=x[:n]*g*wet
def dum(big=False):
    d=.9 if big else .5; t=np.arange(int(d*SR))/SR; p=2*np.pi*np.cumsum(62+(46 if big else 70)*np.exp(-t*26))/SR
    return np.sin(p)*np.exp(-t*(4.2 if big else 8))+bp(rng.standard_normal(len(t)),200,900)*np.exp(-t*60)*.5
def tak(h=0):
    t=np.arange(int(.2*SR))/SR; return bp(rng.standard_normal(len(t)),1500+h,5200+h)*np.exp(-t*38)*1.3+np.sin(2*np.pi*410*t)*np.exp(-t*45)*.4
def jing():
    t=np.arange(int(.22*SR))/SR; return bp(rng.standard_normal(len(t)),6500,12000)*np.exp(-t*24)
def pluck(m,d=1.6):   # Karplus-Strong
    n=int(SR/f(m)); b=lp(rng.uniform(-1,1,n),5200); o=np.empty(int(d*SR)); k=int(len(o)*1.05)//n+2; cur=b
    out=[]
    for _ in range(k): out.append(cur); cur=.4985*(cur+np.roll(cur,1))
    o=np.concatenate(out); q=(n+.5)*f(m)/SR; o=np.interp(np.arange(int(d*SR*.97))*q,np.arange(len(o)),o); return o*np.exp(-np.arange(len(o))/SR*1.1)
INTRO,S,FIN=2.9,5.8,55.1; BEAT=S/12     # har davlat = 12 zarb (3 takt), ~124 BPM
# past guvillash: D, sahnaga qarab bosh tovush
roots=[38,38,41,38,43,41,38,36,38]; t=np.arange(N)/SR; dr=np.zeros(N)
def pad(t0,t1,ms,g):
    i0,i1=int(max(0,t0)*SR),int(min(DUR,t1)*SR); u=np.arange(i1-i0)/SR; e=np.minimum(1,u/.9)*np.minimum(1,(u[-1]-u)/.9); x=0
    for m in ms:
        for dt in(-.05,.04): 
            w=f(m+dt); x=x+sum(np.sin(2*np.pi*w*k*u+k)/k**1.5 for k in range(1,7))
    dr[i0:i1]+=x*e*g
pad(-.0,INTRO+.6,[38,45],.10)
for i,r in enumerate(roots): pad(INTRO+i*S-.4,INTRO+(i+1)*S+.5,[r,r+7]+([r+12] if i>2 else []),.085)
pad(FIN-.4,DUR,[38,45,50,57],.10)
dr*=.27; L[:N]+=dr;R[:N]+=np.roll(dr,190);W[:N]+=dr*.3
put(0.02,dum(True),1.0,wet=.6)
for k in range(5): put(INTRO-1.45+k*.29,dum(),.28+.1*k,wet=.4)
sc=[62,63,66,67,69,70,72,74]  # hijoz pardasi (D)
mel=[[0,None,2,3,4,None,3,2,1,None,0,None],[4,None,5,4,3,None,2,3,4,None,None,None],[7,None,6,5,4,None,3,4,2,1,0,None]]
for i in range(9):
    T=INTRO+i*S; put(T,dum(True),.95,wet=.5); I=.62+.045*i
    for b in range(12):
        tt=T+b*BEAT; m=b%4
        if m==0 and b: put(tt,dum(),.62*I)
        if m==1: put(tt+BEAT/2,dum(),.42*I)
        if m in(1,3): put(tt,tak(),.55*I,.25)
        if m==2: put(tt+BEAT/2,tak(500),.34*I,-.3)
        for h in(0,.5): put(tt+h*BEAT,jing(),(.11 if h else .17)*I,.35)
        if b==11: put(tt+BEAT*.75,tak(),.25*I,-.2)
        n=mel[i%3][b]
        if n is not None and i>0:
            p=sc[n]-(0 if i%2 else 12)+(roots[i]-38 if roots[i] in(43,) else 0); put(tt,pluck(p)+.5*pluck(p+12),.62,-.22,.45); put(tt+BEAT*.5,pluck(p,.8),.12,.3,.45)
        elif i==0 and b%4==0: put(tt,pluck(50+[0,7,12][b//4]),.36,-.2,.5)
    put(T+3.6,dum(True),.55,wet=.5)      # chegara to'lgan payt
put(FIN,dum(True),1.1,wet=.7)
for k,n in enumerate([0,2,3,4,7]): put(FIN+.3+k*BEAT,pluck(sc[n],2.4),.36,(-1)**k*.25,.6)
for m in(50,57,62,66): put(FIN+3.0,pluck(m,2.6),.26,0,.7)
put(FIN+3.0,dum(True),.8,wet=.7)
ir=rng.standard_normal((2,int(1.9*SR)))*np.exp(-np.arange(int(1.9*SR))/SR*3.2); ir=np.stack([bp(c,180,5200) for c in ir]); ir/=np.sqrt((ir**2).sum(1))[:,None]
o=np.stack([L+fftconvolve(W,ir[0])[:len(L)]*.9,R+fftconvolve(W,ir[1])[:len(R)]*.9])[:,:N]
o*=np.minimum(1,(DUR-np.arange(N)/SR)/1.1)
o=np.tanh(o/np.percentile(np.abs(o),99.7)*1.1); o*=.8/np.abs(o).max()
wavfile.write(sys.argv[1],SR,(o.T*32767).astype(np.int16)); print('ok')
