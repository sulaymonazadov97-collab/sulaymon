import math,os,urllib.request
from concurrent.futures import ThreadPoolExecutor
def tx(lon,z): return int((lon+180)/360*2**z)
def ty(lat,z):
    r=math.radians(lat); return int((1-math.asinh(math.tan(r))/math.pi)/2*2**z)
jobs=[]
for z in range(4): pass
z=5
for x in range(32):
    for y in range(32): jobs.append((5,x,y))
z=7
for x in range(tx(36,z),tx(100,z)+1):
    for y in range(ty(54,z),ty(5,z)+1): jobs.append((z,x,y))
def g(j):
    p=f'tiles/{j[0]}_{j[1]}_{j[2]}.png'
    if os.path.exists(p): return 1
    for _ in range(4):
        try:
            d=urllib.request.urlopen('https://elevation-tiles-prod.s3.amazonaws.com/terrarium/%d/%d/%d.png'%j,timeout=30).read(); open(p,'wb').write(d); return 1
        except Exception as e: err=e
    print(j,err); return 0
with ThreadPoolExecutor(24) as ex: print(len(jobs),sum(ex.map(g,jobs)))
