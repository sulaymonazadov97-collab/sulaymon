# Tayyor diktor ovoziga jang qismida to'rtta pauza qo'shadi (so'zlar o'zgarmaydi) va subtitrlarni shunga suradi.
import json,os,subprocess
R=os.path.dirname(os.path.abspath(__file__));V=R+'/../anqara-video'
P=[(26.34,1.5),(29.10,1.5),(30.99,3.0),(33.57,2.0)]          # (asl ovozdagi jimlik nuqtasi, qo'shiladigan soniya)
s=lambda t:round(t+sum(d for c,d in P if t>=c),3)
cues=json.load(open(V+'/data/subtitr.json'))
for q in cues:
    e=max(w['e'] for w in q['words'])+.12;q['end']=min(s(q['start'])+q['end']-q['start'],s(q['start'])+e-q['start']);q['start']=s(q['start'])
    for w in q['words']:w['s'],w['e']=s(w['s']),round(w['e']+s(w['s'])-w['s'],3)
json.dump(cues,open(R+'/data/subtitr.json','w'),ensure_ascii=False,separators=(',',':'))
f=lambda t:'%02d:%02d:%02d,%03d'%(t//3600,t//60%60,int(t)%60,round(t%1*1000)%1000)
open(R+'/subtitr.srt','w').write('\n'.join(f"{i+1}\n{f(c['start'])} --> {f(c['end'])}\n{' '.join(w['w'] for w in c['words'])}\n" for i,c in enumerate(cues)))
c=[0]+[x for x,_ in P]+[None];fl=[];n=len(P)+1
for i in range(n):
    a=f"[0:a]atrim=start={c[i]}"+(f":end={c[i+1]}" if c[i+1] else '')+",asetpts=PTS-STARTPTS"
    if i:a+=",afade=t=in:d=0.02"
    if i<n-1:a+=f",afade=t=out:st={c[i+1]-c[i]-.02:.3f}:d=0.02,apad=pad_dur={P[i][1]}"
    fl.append(a+f"[a{i}]")
fl.append(''.join(f'[a{i}]' for i in range(n))+f'concat=n={n}:v=0:a=1[o]')
subprocess.run(['ffmpeg','-v','error','-y','-i',V+'/audio/ovoz.mp3','-filter_complex',';'.join(fl),'-map','[o]','-b:a','192k',R+'/audio/ovoz-taktika.mp3'],check=True)
