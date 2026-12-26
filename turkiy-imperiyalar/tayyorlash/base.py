import json,math,sys,numpy as np
from PIL import Image,ImageDraw,ImageFilter
from scipy.ndimage import map_coordinates,gaussian_filter
from pyproj import Transformer
OUT=sys.argv[1]
P='+proj=laea +lat_0=40 +lon_0=78 +R=6371.0 +units=m'   # units come out in km
fwd=Transformer.from_crs('+proj=longlat +R=6371.0',P,always_xy=True); 
def mosaic(z,x0,x1,y0,y1):
    H=np.zeros(((y1-y0+1)*256,(x1-x0+1)*256),np.float32)
    for x in range(x0,x1+1):
        for y in range(y0,y1+1):
            a=np.asarray(Image.open(f'tiles/{z}_{x}_{y}.png').convert('RGB')).astype(np.float32)
            H[(y-y0)*256:(y-y0+1)*256,(x-x0)*256:(x-x0+1)*256]=a[...,0]*256+a[...,1]+a[...,2]/256-32768
    return H
def tx(lon,z): return (lon+180)/360*2**z*256
def ty(lat,z): r=np.radians(np.clip(lat,-85,85)); return (1-np.arcsinh(np.tan(r))/math.pi)/2*2**z*256
import glob
k=[tuple(map(int,f[6:-4].split('_'))) for f in glob.glob('tiles/7_*.png')]
xs=[a[1] for a in k]; ys=[a[2] for a in k]; B7=(min(xs),max(xs),min(ys),max(ys))
M7=mosaic(7,*B7); M5=mosaic(5,0,31,0,31)
def elev(lon,lat):
    e=map_coordinates(M5,[ty(lat,5)-.5,tx(lon,5)-.5],order=1,mode='nearest')
    X=tx(lon,7)-.5-B7[0]*256; Y=ty(lat,7)-.5-B7[2]*256
    ok=(X>1)&(Y>1)&(X<M7.shape[1]-2)&(Y<M7.shape[0]-2)
    e2=map_coordinates(M7,[Y,X],order=1,mode='nearest')
    return np.where(ok,e2,e)
def rings(g):
    if g['type']=='Polygon': yield g['coordinates']
    else: yield from g['coordinates']
def dens(r):
    r=np.array(r)[:,:2]; out=[]
    for a,b in zip(r[:-1],r[1:]):
        n=max(1,int(np.hypot(*(b-a))/1.0)); out.append(a+(b-a)*np.linspace(0,1,n,endpoint=False)[:,None])
    return np.concatenate(out+[r[-1:]]) if out else r
def render(name,x0,x1,y0,y1,res,rivmax,rw):
    W=int((x1-x0)/res); H=int((y1-y0)/res)
    xx,yy=np.meshgrid(x0+(np.arange(W)+.5)*res,y1-(np.arange(H)+.5)*res)
    lon,lat=fwd.transform(xx,yy,direction='INVERSE'); bad=~np.isfinite(lon); lon=np.where(bad,0,lon); lat=np.where(bad,0,lat)
    e=elev(lon,lat).astype(np.float32); e=np.maximum(e,-50)
    SS=2; mask=Image.new('L',(W*SS,H*SS),0); d=ImageDraw.Draw(mask)
    def px(r):
        r=dens(r); X,Y=fwd.transform(r[:,0],r[:,1]); X=np.array(X);Y=np.array(Y)
        if not np.isfinite(X).all(): 
            f=np.isfinite(X); X=X[f];Y=Y[f]
        return list(zip((X-x0)/res*SS,(y1-Y)/res*SS))
    def poly(f,val,flt=lambda p:True):
        for x in json.load(open(f))['features']:
            if not flt(x['properties']): continue
            for pg in rings(x['geometry']):
                p=px(pg[0])
                if len(p)>2 and max(abs(a[0])+abs(a[1]) for a in p)<1e6: d.polygon(p,fill=val)
                for h in pg[1:]:
                    q=px(h)
                    if len(q)>2: d.polygon(q,fill=255-val)
    poly('ne_50m_land.geojson',255)
    poly('ne_50m_lakes.geojson',0,lambda p:'eserv' not in str(p.get('featurecla')) and p.get('name') not in ('Aral Sea','Sarygamysh Köli','Sarykamyshskoye Ozero','Lake Tharthar'))
    poly('ne_10m_lakes_historic.geojson',0,lambda p:'Aral' in str(p.get('name')))
    land=np.asarray(mask.resize((W,H),Image.BOX)).astype(np.float32)/255
    # shading: two scales, light from north-west
    sh=np.zeros_like(e)
    for s,w,zf in((0.6,.62,9),(3.0,.5,16),(9,.35,30)):
        g=gaussian_filter(e,s); gy,gx=np.gradient(g,res*1000); gx*=zf; gy*=zf
        n=np.sqrt(gx*gx+gy*gy+1); l=(-gx*-.55*-1+ -gy*-.55*-1)  # placeholder
        l=(gx*.55+gy*.55+.63)/n   # NW light: rising to SE is lit
        sh+=w*(l-.63)
    ramp=np.array([[0,104,98,70],[250,122,108,74],[900,134,112,74],[1800,120,94,62],[3000,112,90,68],[4300,150,136,116],[5500,205,198,186],[8000,235,232,226]],float)
    col=np.stack([np.interp(e,ramp[:,0],ramp[:,i]) for i in(1,2,3)],-1)
    rng=np.random.default_rng(5); gr=gaussian_filter(rng.standard_normal((H,W)),1.1)*1.0+gaussian_filter(rng.standard_normal((H,W)),14)*14
    col*= (1+np.clip(sh,-.6,.75)*1.25)[...,None]*(1+gr*.035)[...,None]
    # sea
    dist=gaussian_filter(land,26/res*2)
    sea=np.array([22,46,58])*(1-dist[...,None])+np.array([52,92,100])*dist[...,None]
    sea=sea*(1+gr*.03)[...,None]
    img=col*land[...,None]+sea*(1-land[...,None])
    edge=np.clip(gaussian_filter(land,.9)*(1-gaussian_filter(land,.9))*4,0,1)*.55
    img=img*(1-edge[...,None])+np.array([28,26,22])*edge[...,None]
    img[bad]=(16,34,44)
    im=Image.fromarray(np.clip(img,0,255).astype(np.uint8))
    lay=Image.new('L',(W*SS,H*SS),0); d2=ImageDraw.Draw(lay)
    for x in json.load(open('ne_10m_rivers_lake_centerlines.geojson'))['features']:
        g=x['geometry']; sr=x['properties'].get('scalerank',9)
        if not g or sr>rivmax: continue
        for l in ([g['coordinates']] if g['type']=='LineString' else g['coordinates']):
            p=px(l)
            if len(p)>1 and max(abs(a[0])+abs(a[1]) for a in p)<1e6: d2.line(p,fill=255,width=max(1,int(round(rw*SS*(1.35-.09*sr)))),joint='curve')
    lay=lay.resize((W,H),Image.BOX); a=np.asarray(lay).astype(float)/255*land*.95
    img=np.asarray(im)*(1-a[...,None])+np.array([66,122,136])*a[...,None]
    Image.fromarray(img.astype(np.uint8)).save(f'{OUT}/{name}.jpg',quality=88); print(name,W,H)
which=sys.argv[2]
if which=='wide': render('wide',-5600,5600,-7000,7000,4.0,3,1.0)
else: render('near',-3900,2300,-4000,1900,1.3,7,1.7)
