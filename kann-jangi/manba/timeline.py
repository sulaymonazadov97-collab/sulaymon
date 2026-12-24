# single source of timing: picture (timeline.js) and sound (sound.py) read this
import json
FPS=30; BAR=8/3; DUR=19*BAR
clips=[ # file, src start, src end, place at, tempo
 ("hook",0.05,5.10,0.05,1.0),
 ("main",0.03,5.50,5.50,1.0),
 ("main",6.50,10.42,11.05,1.0),
 ("main",11.45,15.40,16.35,1.0),
 ("main",15.93,19.15,21.70,1.0),
 ("main",19.60,21.95,26.80,1.0),
 ("main",22.27,23.90,30.00,1.0),
 ("main",24.80,29.75,32.10,1.04),
 ("main",30.35,35.78,37.10,1.0),
 ("cta",0.15,5.28,42.95,1.0),
]
words={"main":"Miloddan .08 .48,avvalgi .56 1.04,216-yil. 1.16 2.48,Kann. 2.64 3.36,Rim 3.44 3.6,piyodasi 3.68 4.24,ikki 4.36 4.48,baravar 4.56 4.88,koʻp 4.96 5.16,edi. 5.2 5.52,Gannibal 6.56 7.04,gallar 7.12 7.52,va 7.6 7.68,ispanlarni 7.76 8.28,markazga 8.32 8.8,qoʻydi. 8.84 9.44,Yarim 9.48 9.76,oy 9.84 9.92,shaklida. 9.96 10.48,Markaz 11.62 11.84,bosim 11.92 12.16,ostida 12.24 12.56,chekindi. 12.64 13.44,Rimliklar 13.52 14,tobora 14.08 14.48,ichkariga 14.56 14.96,kirdi. 15 15.92,Shu 16 16.16,payt_ 16.28 16.72,ikki 16.84 16.96,qanotdan 17.04 17.6,afrikalik 17.68 18.16,piyodalar 18.2 18.64,burildi. 18.72 19.6,Gasdrubal 19.82 20.16,otliqlari 20.24 20.72,orqadan 20.8 21.2,zarba 21.32 21.52,berdi. 21.6 22.32,Halqa 22.595 22.88,yopildi. 23.2 24.32,Liviy 24.88 25.2,hisobida 25.28 25.68,48 25.72 25.84,ming_ 25.92 26.8,Polibiy 26.92 27.2,hisobida 27.28 27.84,70 27.92 28.24,ming 28.32 28.48,rimlik 28.56 28.96,halok 29.04 29.36,boʻldi. 29.44 30.32,Rim 30.4 30.64,yengildi_ 30.72 31.52,ammo 31.6 31.84,taslim 31.92 32.24,boʻlmadi. 32.32 33.12,Kann 33.16 33.36,esa 33.52 33.68,harbiy 33.84 34.16,sanʼat 34.24 34.56,darsligiga 34.64 35.12,aylandi. 35.2 35.84"}
W=[]
for w in words["main"].split(","):
    a,b,c=w.rsplit(" ",2); b,c=float(b),float(c)
    for f,s,e,at,tp in clips:
        if f=="main" and s-.1<=b<e:
            W.append([a.replace("_",",").replace("216-yil.","216-yil,"),round(at+(b-s)/tp,3),round(at+(min(c,e)-s)/tp,3)])
# subtitle lines = split at sentence end
lines=[];cur=[]
for w in W:
    cur.append(w)
    if w[0].endswith("."): lines.append(cur);cur=[]
EV=dict(charge=0,rise=2*BAR,crescent=4*BAR,contact=6*BAR,flanks=8*BAR,cav=10*BAR,close=11*BAR,fall=12*BAR,end=14*BAR,cta=16*BAR,izoh=17.25*BAR,obuna=17.75*BAR,press=18*BAR)
if __name__=="__main__":
    json.dump(dict(fps=FPS,bar=BAR,dur=DUR,lines=lines,ev=EV),open("timeline.json","w"),ensure_ascii=False)
    open("timeline.js","w").write("window.TL="+open("timeline.json").read())
    for l in lines: print(round(l[0][1],2),round(l[-1][2],2)," ".join(x[0] for x in l))
