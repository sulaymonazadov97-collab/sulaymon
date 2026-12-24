# Original score + foley, synthesized with numpy. 90 BPM, D hijaz. Reads timeline.py
import numpy as np, subprocess
from scipy.signal import butter,sosfilt,fftconvolve,resample_poly
from scipy.ndimage import uniform_filter1d,minimum_filter1d
from scipy.io import wavfile
from timeline import *
SR=48000; N=int(round(DUR*SR)); PAD=SR*6; beat=BAR/4
rs=np.random.default_rng(216)
bus={k:np.zeros((N+PAD,2)) for k in("mus","low","fx")}
def add(b,t,x,g=1,pan=0):
    i=int(round(t*SR)); 
    if i<0: x=x[-i:]; i=0
    n=min(len(x),N+PAD-i)
    if n<=0: return
    l=np.cos((pan+1)*np.pi/4)*1.414; r=np.sin((pan+1)*np.pi/4)*1.414
    bus[b][i:i+n,0]+=x[:n]*g*l; bus[b][i:i+n,1]+=x[:n]*g*r
def filt(x,lo=None,hi=None,o=2):
    if lo and hi: s=butter(o,[lo,hi],"band",fs=SR,output="sos")
    elif lo: s=butter(o,lo,"high",fs=SR,output="sos")
    else: s=butter(o,hi,"low",fs=SR,output="sos")
    return sosfilt(s,x)
T=lambda d:np.arange(int(d*SR))/SR
hz=lambda m:440*2**((m-69)/12)
# --- instruments
def oud(m,d=1.6,br=.55):            # Karplus-Strong, doubled course
    out=np.zeros(int(d*SR))
    for det,g in((1,1),(1.004,.7)):
        f=hz(m)*det; p=SR/f; L=int(p); fr=p-L
        b=filt(rs.uniform(-1,1,L*3),hi=min(9000,1200+f*7))[L:2*L]; b-=b.mean()
        pk=int(L*.18); b=b-.8*np.roll(b,pk)
        y=np.zeros(len(out)); y[:L]=b; 
        # block-wise loop filter
        dec=.9965-.0009*(m-50)/12
        prev=np.concatenate([[0,0],b]); pos=L
        cur=b
        while pos<len(y):
            c=np.concatenate([[cur[-1]],cur]); nx=dec*(br*cur+(1-br)*c[:-1])
            k=min(L,len(y)-pos); y[pos:pos+k]=nx[:k]; cur=nx; pos+=L
        out+=g*y
    t=T(d); body=filt(out,150,900)*.8+out
    return body*np.minimum(1,t/.002)*np.exp(-t*1.3)*np.minimum(1,(d-t)/.05)/2.2
def doum(g=1):
    t=T(.7); f=70+75*np.exp(-t*26); x=np.sin(2*np.pi*np.cumsum(f)/SR)*np.exp(-t*7.5)
    x+=.45*np.sin(2*np.pi*np.cumsum(f*1.62)/SR)*np.exp(-t*13)+.25*filt(rs.normal(size=len(t)),200,1400)*np.exp(-t*50); return x*g
def tek(g=1):
    t=T(.16); return g*(.7*filt(rs.normal(size=len(t)),1500,6500)*np.exp(-t*48)+.35*np.sin(2*np.pi*620*t)*np.exp(-t*42))
def war(g=1):                        # big war drum
    t=T(1.8); f=58+62*np.exp(-t*20); x=np.sin(2*np.pi*np.cumsum(f)/SR)*np.exp(-t*3.2)+.6*np.sin(2*np.pi*np.cumsum(f*2.3)/SR)*np.exp(-t*8)
    x+=.7*filt(rs.normal(size=len(t)),120,900)*np.exp(-t*22); return np.tanh(1.5*x)*g
def horn(m,d,g=1,swell=.18):          # bronze cornu: brass-like, brightness follows level
    t=T(d); env=np.minimum(1,t/swell)*np.minimum(1,(d-t)/.25); vib=1+.0035*np.sin(2*np.pi*5.1*t)*np.minimum(1,t/.6); x=0
    for det,dl in((1,0),(1.003,.4),(.5,.9)):
        ph=2*np.pi*np.cumsum(hz(m)*det*vib*(1-.03*np.exp(-t*22)))/SR+dl
        for k in range(1,12): x=x+np.sin(k*ph)/k**(1.0+1.1*(1-env*.75))*(.9 if k%2 else .75)
    x=np.tanh(x*.55)*env; return (filt(x,110,3600))*g*.5
def reed(m,d,g=1,m2=None):            # aulos-like double reed, slides
    t=T(d); mm=m+((m2-m)*np.clip((t-d*.45)/.14,0,1) if m2 else 0); f=440*2**((mm-69)/12)*(1+.007*np.sin(2*np.pi*5.6*t)*np.clip((t-.25)/.3,0,1))*(1-.02*np.exp(-t*30))
    ph=2*np.pi*np.cumsum(f)/SR; x=sum(np.sin(k*ph)*a for k,a in enumerate([.6,.9,1,.7,.45,.5,.3,.2,.12],1))
    x=filt(x,350,4200)+.05*filt(rs.normal(size=len(t)),2000,6000); env=np.minimum(1,t/.05)*np.minimum(1,(d-t)/.12); return x*env*g*.22
def pad(ms,d,g=1,cut=900):
    t=T(d); x=np.zeros(len(t))
    for m in ms:
        for det in(.996,1,1.0045): 
            ph=2*np.pi*hz(m)*det*t+rs.uniform(0,6); x+=sum(np.sin(k*ph)/k for k in range(1,9))
    return filt(x,90,cut)*np.minimum(1,t/1.0)*np.minimum(1,(d-t)/.9)*g*.06
def noise(d,lo,hi,env): 
    t=T(d); return filt(rs.normal(size=len(t)),lo,hi)*env(t)
def clang(g=1):
    t=T(.55); b=rs.uniform(1500,2700); x=sum(np.sin(2*np.pi*b*r*t+rs.uniform(0,6))*np.exp(-t*dk)*a for r,dk,a in((1,11,1),(1.51,14,.7),(2.32,19,.6),(3.17,26,.4))); return g*(x*.35+.5*noise(.55,2500,8000,lambda t:np.exp(-t*70)))
# --- drum patterns (16ths)
s16=beat/4
def groove(bar,lv,dense):
    t0=bar*BAR
    for st in(0,6,8): add("low",t0+st*s16,doum(),.55*lv)
    for st in(3,10,12)+((4,14,15) if dense else()): add("mus",t0+st*s16+rs.uniform(-.004,.004),tek(),.34*lv*rs.uniform(.8,1.1),.25)
    if dense>1:
        for st in range(16): add("mus",t0+st*s16,tek(),.12*lv*(1.3 if st%4==0 else .8),-.4)
def riff(bar,notes,g=.55,tr=0,pan=-.18):
    for st,m,l in notes: add("mus",bar*BAR+st*s16+rs.uniform(-.004,.006),oud(m+tr,min(2.2,l*s16+.5)),g*rs.uniform(.88,1.05),pan)
A=[(0,50,3),(3,57,1),(4,58,2),(6,57,2),(8,55,2),(10,54,2),(12,51,2),(14,54,2)]
A2=[(0,50,3),(3,54,1),(4,55,2),(6,57,2),(8,58,1),(9,57,1),(10,55,2),(12,54,2),(14,51,2)]
C=[(0,62,2),(2,63,2),(4,66,3),(7,63,1),(8,62,2),(10,60,2),(12,58,2),(14,57,2)]
# bars 0-1 hook : charge
add("low",0,war(),.95)
for b in(0,1):
    groove(b,.95,2); riff(b,A if b==0 else A2,.6); add("mus",b*BAR,pad([38,45,50],BAR+.8),1)
    for q in(0,2,3): add("low",b*BAR+q*beat,war(),.42)
add("mus",0,horn(50,1.9),.55,.2); add("mus",BAR+beat*0,horn(51,1.2),.45,.2); add("mus",BAR+beat*2.05,horn(50,1.2),.4,.2)
# bars 2-3 numbers : two hits on the two panels
add("low",2*BAR,war(),1.0); add("mus",2*BAR,pad([38,45,50,57],2*BAR+.5),1)
riff(2,[(0,50,4),(8,57,4),(12,58,2),(14,57,2)],.5); riff(3,[(0,55,3),(4,54,4),(8,51,4),(12,50,4)],.5)
for b in(2,3): add("low",b*BAR,doum(),.4); add("low",b*BAR+2*beat,doum(),.3); [add("mus",b*BAR+s*s16,tek(),.18,.25) for s in(3,6,11,14)]
add("low",7.333,war(),.75); add("mus",7.333,horn(45,1.1),.6,.35)
add("low",8.667,war(),.75); add("mus",8.667,oud(50,2.2),.8); add("mus",8.667,oud(57,2.2),.6); add("mus",8.667,oud(62,2.2),.6)
# bars 4-5 crescent : oud + reed theme
for b,p in((4,A),(5,A2)): groove(b,.7,1); riff(b,p,.55); add("mus",b*BAR,pad([38,50,54 if b==4 else 55],BAR+.6),.9)
for t,m,l,m2 in((0,69,2,None),(2,70,1,69),(3,66,1,None),(4,67,1.5,66),(5.5,63,.5,None),(6,62,2,None)): add("mus",4*BAR+t*beat,reed(m,l*beat+.08,m2=m2),.34,.15)
# bars 6-7 pressure : Rome's horns
for b in(6,7):
    groove(b,.9,2); riff(b,A if b==6 else A2,.5,0); add("mus",b*BAR,pad([38,45,51 if b==7 else 50],BAR+.6),1.1)
    for q in range(4): add("low",b*BAR+q*beat,war(),.4 if q else .7)
add("mus",6*BAR,horn(50,1.7),.55,.25); add("mus",6*BAR+3*beat,horn(51,2.2),.5,.25); add("mus",7*BAR+2*beat,horn(54,1.3),.5,.25)
# bars 8-9 flanks : theme an octave up, call and answer L/R
for b in(8,9):
    groove(b,1,2); riff(b,C,.5,0,-.6 if b==8 else .6); riff(b,A,.45,0,0); add("mus",b*BAR,pad([38,50,55 if b==8 else 57],BAR+.6),1.1)
    for q in(0,2): add("low",b*BAR+q*beat,war(),.6)
add("mus",9*BAR,reed(74,2*beat,m2=75),.4,.3); add("mus",9*BAR+2*beat,reed(74,2*beat,m2=70),.4,.3)
# bar 10 gallop : accelerating to the close, then everything stops
b=10; riff(b,C,.5,0,0); riff(b,[(s,50 if s%4 else 62,1) for s in range(16)],.33); add("mus",b*BAR,pad([39,46,51,58],BAR-.35),1.4,.0)
for i in range(16): add("low",b*BAR+i*s16,war() if i%4==0 else doum(),(.45 if i%4==0 else .24)*(1+i/28))
for i in range(24): add("mus",b*BAR+BAR/2+i*BAR/48,tek(),.1+.014*i,.3*(-1)**i)
add("mus",b*BAR,horn(51,BAR-.1,swell=1.8),.8,0)
CL=EV["close"]
for k in bus:                          # hard stop just before the hit
    i0=int((CL-.03)*SR); f=np.linspace(1,0,int(.03*SR))[:,None]; bus[k][i0:i0+len(f)]*=f; bus[k][i0+len(f):]=0
add("low",CL,war(),1.35); add("low",CL,doum(),.6); add("fx",CL,noise(1.2,150,2500,lambda t:np.exp(-t*7)),.5); add("fx",CL,clang(),.55)
# bars 12-13 aftermath : solo oud, low drone; 14-15 theme returns softly and lifts to the loop
add("mus",12*BAR,pad([38,45],2*BAR+1,1,500),1.2)
for st,m in((0,62),(4,63),(6,62),(8,58),(12,57),(16,55),(20,54),(24,51),(28,50)): add("mus",12*BAR+st*s16,oud(m,2.4),.62,-.1)
add("low",12*BAR,war(),.4); add("low",13*BAR,war(),.4)
add("mus",14*BAR,pad([38,45,50,57],BAR+.8),1.1); add("mus",15*BAR,pad([38,46,51],BAR+.3),1.1)
riff(14,A,.42); riff(15,A2,.45)
add("low",38.667,war(),.8); groove(14,.45,0); groove(15,.6,1)
# bars 16-18 call to action : warm theme, pops on the chips, bell on the press, lift into the loop
for b,p,ch in((16,A,[38,45,50,57]),(17,C,[38,46,50,58]),(18,A2,[38,46,51])):
    riff(b,p,.42 if b!=17 else .34); add("mus",b*BAR,pad(ch,BAR+(.6 if b<18 else .3)),1.1); groove(b,.6 if b<18 else .8,1)
add("low",16*BAR,war(),.7); add("fx",42.2,noise(1.5,250,3500,lambda t:np.sin(np.pi*np.clip(t/1.5,0,1))**2),.2)
for k,m in(("izoh",74),("obuna",78)): add("fx",EV[k],oud(m,.9),.55); add("fx",EV[k],tek(),.35)
add("fx",EV["press"],tek(),.5)
for f,g in((1174.7,1),(2349.3,.5),(3520,.3),(1762,.35)): tt=T(1.6); add("fx",EV["press"]+.03,np.sin(2*np.pi*f*tt)*np.exp(-tt*(3+f/1500)),.16*g)
for i in range(12): add("low",18*BAR+2*beat+i*beat/6,doum(),.12+.03*i)
add("fx",DUR-1.37,noise(1.3,300,5000,lambda t:np.sin(np.pi*np.clip(t/1.3,0,1))**2),.22)
# --- foley from the timeline
def march(a,b,g,rate=4.8):
    t=a
    while t<b: add("fx",t,noise(.12,120,900,lambda x:np.exp(-x*38)),g*rs.uniform(.7,1.1),rs.uniform(-.5,.5)); t+=1/rate/2*rs.uniform(.9,1.1)
march(0,5.2,.2); march(16,21.3,.2); march(21.8,25.4,.14)
def battle(a,b,rate,g):
    t=a
    while t<b: add("fx",t,clang(),g*rs.uniform(.35,1),rs.uniform(-.8,.8)); t+=rs.exponential(1/rate)
battle(2.6,5.25,9,.13); battle(16.8,CL-.05,8,.10); battle(29.9,33.9,3,.05); battle(34.7,36.3,3,.05)
crowd=lambda d:noise(d,280,1300,lambda t:(.7+.3*np.sin(2*np.pi*.7*t+1)*np.sin(2*np.pi*1.9*t))*np.minimum(1,t/.8)*np.minimum(1,(d-t)/.5))
add("fx",0,crowd(5.3),.16); add("fx",16,crowd(CL-16),.13)
def gallop(a,b,g0,g1):
    t=a
    while t<b:
        u=(t-a)/(b-a)
        for o in(0,.085,.17): add("fx",t+o,noise(.09,90,700,lambda x:np.exp(-x*45)),(g0+(g1-g0)*u)*rs.uniform(.8,1.1),rs.uniform(-.3,.3))
        t+=.31
gallop(17,20,.12,.12); gallop(26.5,CL-.2,.15,.5)
for t0,p in((21.75,-.7),(21.75,.7),(27,0),(11.2,0)): add("fx",t0,noise(.7,500,4000,lambda t:np.sin(np.pi*np.clip(t/.7,0,1))**2),.16,p)
add("fx",EV["rise"],noise(.9,200,3000,lambda t:np.exp(-t*6)),.3)
# --- voice
def load(f,s,e,tp):
    raw=subprocess.run(["ffmpeg","-v","error","-ss",str(s),"-to",str(e),"-i",f"vo/{f}.mp3","-af",f"atempo={tp}" if tp!=1 else "anull","-ac","1","-ar",str(SR),"-f","f32le","-"],capture_output=True).stdout
    x=np.frombuffer(raw,np.float32).astype(float); n=int(.012*SR); x[:n]*=np.linspace(0,1,n); x[-n*3:]*=np.linspace(1,0,n*3); return x
vo=np.zeros(N)
for f,s,e,at,tp in clips:
    x=load(f,s,e,tp); i=int(at*SR); n=min(len(x),N-i); vo[i:i+n]+=x[:n]
vo=filt(vo,lo=85); vo+=.35*filt(vo,2500,6500)
a=int(.008*SR); lev=np.sqrt(np.maximum(uniform_filter1d(vo**2,a*3),0)); th=.11; vo*=np.where(lev>th,(np.maximum(lev,1e-6)/th)**-.45,1); vo/=np.abs(vo).max()
# --- reverb, wrap tails for the loop, duck, master
ir=np.stack([rs.normal(size=int(1.9*SR))*np.exp(-T(1.9)*3.6) for _ in(0,1)],1); ir=np.stack([filt(ir[:,c],200,5200) for c in(0,1)],1); ir/=np.sqrt((ir**2).sum(0))
def rev(x,w): return x+w*np.stack([fftconvolve(x[:,c],ir[:,c])[:len(x)] for c in(0,1)],1)
def wrap(x): y=x[:N].copy(); y[:PAD]+=x[N:N+PAD]; return y
m=wrap(rev(bus["mus"],.42)); lo=wrap(rev(bus["low"],.16)); fx=wrap(rev(bus["fx"],.3))
lo=np.stack([filt(lo[:,c],lo=48) for c in(0,1)],1)
env=uniform_filter1d((np.abs(vo)>.03).astype(float),int(.22*SR)); env=np.clip(env*2.2,0,1)[:,None]
lo=np.tanh(lo*1.1)/1.1
m=m-.62*env*np.stack([sosfilt(butter(1,[500,3200],'band',fs=SR,output='sos'),m[:,c]) for c in(0,1)],1)
bed=m*.50*(1-.66*env)+lo*.34*(1-.58*env)+fx*.46*(1-.68*env)
bed=np.stack([filt(bed[:,c],lo=42) for c in(0,1)],1)
mix=bed+(vo*.74)[:,None]+.03*np.stack([fftconvolve(vo,ir[:,c])[:N] for c in(0,1)],1)
np.save("bed.npy",bed)
import pyloudnorm as pyln
from scipy.ndimage import minimum_filter1d,uniform_filter1d
def limit(x,c=.72):
    from scipy.signal import resample_poly
    pk=np.abs(resample_poly(x,4,1,axis=0)).max(1).reshape(-1,4).max(1); g=np.minimum(1,c/np.maximum(pk,1e-9)); w=int(.006*SR); g=uniform_filter1d(minimum_filter1d(g,2*w+1,mode="wrap"),w,mode="wrap"); return x*g[:,None],20*np.log10(g.min())
M=pyln.Meter(SR); g=1
for _ in range(6): y,gr=limit(mix*g); L=M.integrated_loudness(y); g*=10**((-14-L)/20)
y,gr=limit(mix*g); k=96; y[:k]*=np.linspace(0,1,k)[:,None]; y[-k:]*=np.linspace(1,0,k)[:,None]; wavfile.write("mix.wav",SR,(y*32767).astype(np.int16))
b,_=limit(bed*g*1.25); wavfile.write("music_only.wav",SR,(b*32767).astype(np.int16))
print("LUFS",round(M.integrated_loudness(y),2),"max GR dB",round(gr,1),"voice/bed dB while speaking",round(20*np.log10(np.sqrt((vo[env[:,0]>.9]**2).mean())*.74/np.sqrt((bed[env[:,0]>.9]**2).mean())),1))
r=lambda a,b:round(20*np.log10(np.sqrt((bed[int(a*SR):int(b*SR)]**2).mean())+1e-9),1)
print("bed RMS per bar",[r(i*BAR,(i+1)*BAR) for i in range(16)],"silence 30.6-31.9",r(30.6,31.9))

def band(x): return filt(x,300,4000)
sp=env[:,0]>.9; print("speech-band voice/bed dB",round(20*np.log10(np.sqrt((band(vo*.74)[sp]**2).mean())/np.sqrt((band(bed.mean(1))[sp]**2).mean())),1))
seg=[(c[3],c[3]+(c[2]-c[1])/c[4]) for c in clips]; print("per clip",[round(20*np.log10(np.sqrt((band(vo*.74)[int(p*SR):int(q*SR)]**2).mean())/np.sqrt((band(bed.mean(1))[int(p*SR):int(q*SR)]**2).mean())),1) for p,q in seg])
pk=np.abs(vo).max(); print("seam step",np.abs(y[0]-y[-1]).max().round(4))
