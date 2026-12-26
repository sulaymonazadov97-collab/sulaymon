import json,sys,math,numpy as np
from shapely.geometry import Polygon,shape,MultiPolygon,box
from shapely.ops import unary_union,transform
from shapely.validation import make_valid
from shapely import contains_xy
from scipy.ndimage import distance_transform_edt,gaussian_filter,zoom
from skimage.measure import find_contours
from pyproj import Transformer
T=Transformer.from_crs('+proj=longlat +R=6371.0','+proj=laea +lat_0=40 +lon_0=78 +R=6371.0 +units=m',always_xy=True)
D={
'turk':dict(f=[(86,46.2),(88,49.5),(95,51),(105,51.2),(110,48.5),(108,45),(99,43.2),(91,44.2)],
 p=[(36.2,45.0),(36.0,46.6),(40,48.8),(47,51.5),(56,52),(66,51.8),(78,52.4),(88,53.4),(98,53.6),(106,53.4),(114,52),(120.5,50.5),(124,47.6),(124,44.5),(119,42.6),(114,41.8),(108,41.2),(102,41.2),(97,41),(92,39.6),(86,38.6),(80,37.4),(75.5,37.4),(70,37.2),(66.5,37.3),(63.5,39),(60,41),(55.5,41.2),(52,41.5),(48,43),(43.5,43.6),(39,44.5)]),
'qora':dict(f=[(71,42.4),(72.5,44.6),(76.5,45.4),(80,44.3),(80,41.8),(78.5,39.3),(75.5,38.6),(73.5,40.2)],
 p=[(61.8,40.9),(63.8,39.2),(65.4,37.9),(67.6,37.2),(70,37.4),(72.2,38),(74.8,37.2),(78,36),(82,36),(86,37.3),(87,39.2),(84.5,41.2),(82.5,42.6),(83.2,45.3),(80.5,46.7),(75.5,46.6),(70.5,46),(66,45.6),(63.6,44.4),(62.6,42.4)]),
'xor':dict(f=[(57.3,42.4),(58.6,43.8),(60.8,43.2),(62.2,41.4),(61.2,40.3),(58.6,40.9)],
 p=[(58.5,46.3),(62,46.6),(66,46),(70,43.8),(72.6,42.2),(73.8,40.6),(72.8,38.4),(72,36.6),(71.8,34.4),(71,32.8),(70.4,30.6),(68,28.6),(66.3,26.6),(62,24.9),(57,25.3),(54,26.2),(51,28),(49.8,30.2),(47.8,32),(46.2,33.8),(45.4,36),(45.2,38.2),(46.2,39.4),(49.2,39.4),(51,37),(54,37),(54,40),(53.2,42.3),(55.5,44.6)]),
'tem':dict(f=[(62.6,39.4),(64.4,41.2),(68,42.2),(71.6,41.4),(72,39),(70.8,37),(67,35.9),(65.2,36.6)],
 p=[(38.4,38.4),(39,39.9),(41.2,41.6),(43.5,42.4),(48.6,42.3),(51,40),(53.4,42.3),(56,44.8),(60,46.4),(65,46),(69.5,44.4),(74,43),(75.8,41.4),(74.4,39.2),(73.4,37),(72.4,35.2),(72.4,33.2),(71,31),(68,28.4),(66.4,25.2),(62,24.9),(57,25.3),(53,26.2),(50,29),(47.8,29.8),(45,30.6),(42.3,33.2),(40.6,35.4),(38.6,36.8)]),
'bob':dict(f=[(66.4,33.2),(68,35.9),(70.6,36.6),(72.8,34.8),(75.5,32.6),(78,31),(80.4,28.6),(81,26.2),(78.4,25.4),(75.6,27.6),(73,30),(70.4,31.2),(67.6,31.4)],
 p=[(66.6,31.2),(66.6,33.8),(68,35.8),(71,36.5),(74,36.3),(77.4,35.2),(78.8,32.4),(81,30),(84.4,27.5),(88.2,26.7),(91,26.6),(92.2,25.2),(92.4,22.4),(90,20),(86,18),(82,14),(80.6,11),(79,10.6),(77.4,11.2),(76.4,12.6),(74.6,14.2),(72,17),(71,20),(67,21.5),(66,24.6),(67.2,27.4),(67.4,29.4)]),
'shay':dict(f=[(64.2,40),(65.4,43.6),(68.6,43.6),(69.6,41),(68.4,38.6),(65.8,38.4)],
 p=[(57.6,45.2),(61.6,45.9),(66,45.9),(70,44.3),(72.6,42.6),(74,41),(73.8,39.4),(74.2,37.4),(71.8,36),(69.2,35.2),(66.8,34.6),(63.6,33.2),(61.6,33.2),(60.4,34.8),(58.8,35.9),(57.4,37),(55.6,38.4),(54.6,40.6),(55.6,43)]),
'xiva':dict(f=[(57.4,42.3),(58.4,43.5),(60.4,43.2),(61.8,41.5),(61,40.5),(58.6,41)],
 p=[(50,44.4),(52.6,45.6),(57,46.2),(61.5,46.6),(64.6,45.6),(63.8,43.4),(62.4,41.6),(61.8,40.4),(62.8,38.8),(63.2,37.2),(62.6,36.2),(61.2,36.2),(59.4,37.5),(56.6,38.3),(53.2,37.9),(51.4,40),(51,42)]),
'bux':dict(f=[(62.8,39.2),(63.4,40.8),(66,40.9),(67.8,40.3),(67.7,38.8),(66.4,37.8),(64.4,38.2)],
 p=[(61.9,40.6),(62.8,41.9),(65.6,41.9),(67.8,41.2),(69.6,40.6),(70.4,39.8),(70.6,38.6),(70.2,37.6),(68.4,36.95),(66.4,37.25),(64.8,36.9),(63.4,37.8),(62.4,39)],
 t=[(67.8,41.2),(69,42.1),(70.6,41.9),(72.4,41.5),(73.4,40.7),(72.6,39.9),(70.4,39.8),(69.6,40.6)]),
'qoq':dict(f=[(70.2,40.2),(70.5,41.1),(71.8,41.4),(72.6,40.8),(71.9,40.1)],
 p=[(64.2,44.6),(66.4,45.5),(70.6,45.4),(74.6,45.5),(77.4,44.4),(78.6,42.6),(77.2,41.2),(75.2,40.2),(74,39.3),(74.6,37.4),(72.2,36.8),(71,37.9),(70,39.1),(69,39.6),(68.2,40.8),(66.6,42.2),(65,43.4)]),
}
CUT=[ # to'g'ri kesish kerak emas
]
def dens(pts,st=.25):
    out=[]; n=len(pts)
    for i in range(n):
        a=np.array(pts[i],float); b=np.array(pts[(i+1)%n],float); k=max(1,int(np.hypot(*(b-a))/st)); out.append(a+(b-a)*np.linspace(0,1,k,endpoint=False)[:,None])
    return np.concatenate(out)
def chaikin(p,n=3):
    p=np.array(p,float)
    for _ in range(n):
        q=np.roll(p,-1,0); p=np.stack([.75*p+.25*q,.25*p+.75*q],1).reshape(-1,2)
    return p
def proj(p): x,y=T.transform(p[:,0],p[:,1]); return np.stack([x,y],1)
def rough(p,amp,seed):  # tabiiy notekis chegara
    pg=p; seg=np.hypot(*(np.roll(pg,-1,0)-pg).T); s=np.r_[0,np.cumsum(seg)][:-1]; L=seg.sum()
    N=int(L/6); u=np.linspace(0,L,N,endpoint=False); q=np.stack([np.interp(u,np.r_[s,L],np.r_[pg[:,i],pg[0,i]]) for i in(0,1)],1)
    rng=np.random.default_rng(seed); d=np.zeros(N); f=np.fft.rfftfreq(N,6.0)
    for lam,a in((420,1),(160,.55),(60,.3),(26,.14)):
        w=np.fft.irfft(np.fft.rfft(rng.standard_normal(N))*np.exp(-((f*lam-1)/.45)**2),N); d+=a*w/(w.std()+1e-9)
    t=np.roll(q,-1,0)-np.roll(q,1,0); t/=np.hypot(*t.T)[:,None]+1e-9
    return q+np.stack([-t[:,1],t[:,0]],1)*(d*amp)[:,None]
def load(f,flt=lambda p:True):
    gs=[]
    for x in json.load(open(f))['features']:
        if not flt(x['properties']): continue
        g=x['geometry']
        for pg in ([g['coordinates']] if g['type']=='Polygon' else g['coordinates']):
            r=np.array(pg[0])[:,:2]
            if r[:,0].max()<20 or r[:,0].min()>150 or r[:,1].max()<0: continue
            P=[dens(np.array(h)[:-1,:2],.5) for h in pg]
            Q=[proj(h) for h in P]; Q=[h[np.isfinite(h).all(1)] for h in Q]
            gs.append(make_valid(Polygon(Q[0],[h for h in Q[1:] if len(h)>3])).buffer(0))
    return gs
W=box(-4500,-4500,4500,3200)
land=unary_union(load('ne_50m_land.geojson')).intersection(W)
seas=unary_union(load('ne_10m_lakes_historic.geojson',lambda p:'Aral' in str(p.get('name'))))
cas=unary_union(load('ne_50m_lakes.geojson',lambda p:'Caspian' in str(p.get('name'))))
land=land.difference(seas).difference(cas).buffer(0)
print('land ok, caspian area',cas.area, 'aral',seas.area)
def big(g,minA):
    ps=[p for p in (g.geoms if hasattr(g,'geoms') else [g]) if p.geom_type=='Polygon' and p.area>minA]; return MultiPolygon([Polygon(p.exterior,[h for h in p.interiors if Polygon(h).area>800]) for p in ps])
def enc(g,tol): 
    g=g.simplify(tol); gs=list(g.geoms) if hasattr(g,'geoms') else [g]; return [[round(float(v),1) for c in r.coords[:-1] for v in c] for p in gs for r in [p.exterior,*p.interiors]]
N=66; out={}
for i,(k,d) in enumerate(D.items()):
    A0=Polygon(d['p']); 
    pk=Polygon(rough(proj(chaikin(dens(d['p'],2.5),2)),1,1)).buffer(0); size=math.sqrt(pk.area)
    amp=size*(.0075 if k=='turk' else .0125)
    pk=big(make_valid(Polygon(rough(proj(chaikin(dens(d['p'],2.0),2)),amp,i+3))).buffer(0).intersection(land),size*size*.0012)
    fo=Polygon(rough(proj(chaikin(dens(d['f'],1.5),2)),amp*.55,i+40)).buffer(0).intersection(pk); fo=big(fo.buffer(0),10)
    b=pk.bounds; st=max(b[2]-b[0],b[3]-b[1])/420; m=6
    xs=np.arange(b[0]-m*st,b[2]+m*st,st); ys=np.arange(b[1]-m*st,b[3]+m*st,st); X,Y=np.meshgrid(xs,ys)
    ip=contains_xy(pk,X,Y); iF=contains_xy(fo,X,Y)
    sd=lambda M:distance_transform_edt(~M)-distance_transform_edt(M)
    df=sd(iF)*st; dp=sd(ip)*st; rng=np.random.default_rng(i)
    nz=sum(a*(lambda q:q/q.std())(gaussian_filter(rng.standard_normal(X.shape),s)) for s,a in((30,1),(12,.45),(4,.12)))
    f=df*(1+.0*nz)+nz*size*.055*np.clip(df/(size*.12),0,1)
    v=np.sort(f[ip&~iF]); fr=[]
    for n in range(N):
        q=(n/(N-1)); 
        if n==0: fr.append(enc(fo,st*.35)); continue
        if n==N-1: fr.append(enc(pk,st*.3)); continue
        L=v[int(q*(len(v)-1))]; F=np.maximum(np.minimum(f-L,df),dp)
        cs=find_contours(np.pad(F,1,constant_values=9e3),0); r=[]
        for c in cs:
            pg=Polygon(c[:,::-1]) if len(c)>8 else None
            if pg is None or pg.area<30: continue
            c=np.array(pg.simplify(.3).exterior.coords)[:-1]; r.append([round(float(z),1) for x,y in c for z in(xs[0]+(x-1)*st,ys[0]+(y-1)*st)])
        fr.append(r)
    bb=pk.bounds; o=dict(frames=fr,bbox=[round(z) for z in bb],fbox=[round(z) for z in fo.bounds],area=round(pk.area),c=[round(z) for z in pk.centroid.coords[0]])
    if 't' in d:
        t=Polygon(rough(proj(chaikin(dens(d['t'],2.0),1)),amp*.5,77)).buffer(8).intersection(land).difference(pk); o['temp']=enc(big(t,400),2); 
    out[k]=o; print(k,'maydon mln km2',round(pk.area/1e6,2),'bbox',o['bbox'],[len(x) for x in fr][::13])
C=dict(otukan=(102.7,47.4),kerch=(36.5,45.35),toshkent=(69.25,41.3),samarqand=(66.97,39.65),buxoro=(64.42,39.77),bolasogun=(75.25,42.75),qashqar=(75.99,39.47),xotan=(79.92,37.11),ozgand=(73.3,40.77),gurganj=(59.15,42.33),xiva=(60.36,41.38),marv=(61.83,37.66),gazna=(68.42,33.55),isfahon=(51.67,32.65),nishopur=(58.8,36.21),bagdod=(44.4,33.33),tabriz=(46.29,38.08),hirot=(62.2,34.34),sheroz=(52.53,29.6),shahrisabz=(66.83,39.05),kobul=(69.17,34.53),dehli=(77.23,28.65),agra=(78.02,27.18),lohur=(74.33,31.55),avrangobod=(75.34,19.88),dakka=(90.4,23.71),panipat=(76.97,29.39),balx=(66.9,36.76),mashhad=(59.6,36.3),turkiston=(68.25,43.3),qongirot=(58.9,43.05),qarshi=(65.8,38.86),xojand=(69.62,40.28),qoqon=(70.94,40.53),oqmachit=(65.5,44.85),pishpak=(74.6,42.87),osh=(72.8,40.53),
 kaspiy=(51,41.4),orol=(60,45),qoradengiz=(34,43.3),arab=(63.5,18),balxash=(75,46.3),bengal=(88,15))
out['cities']={k:[round(z,1) for z in T.transform(*v)] for k,v in C.items()}
json.dump(out,open(sys.argv[1],'w'),separators=(',',':'))
