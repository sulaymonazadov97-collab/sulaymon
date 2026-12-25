# Ovozni 0 soniyadan qo'yib qayta aralashtiradi: dvigatel uni 0,25 s kechiktiradi, subtitrlar esa asl vaqtga mos.
# python aralash.py <dvigatel-papkasi> <chiqish.wav>
import inspect,json,os,re,sys
sys.path.insert(0,os.path.join(sys.argv[1],'core/audio'))
import mix_master as m
R=os.path.dirname(os.path.abspath(__file__))
src=open(R+'/index.html',encoding='utf-8').read()
ev=[{'t':float(a),'sfx':b,'gain':float(g)} for a,b,g in re.findall(r'\{t:([\d.]+),sfx:"(\w+)",gain:([\d.]+)\}',src)]
f=next(o for _,o in inspect.getmembers(m,inspect.isfunction) if 'voice_offset' in inspect.signature(o).parameters)
p=inspect.signature(f).parameters
print(f.__name__,list(p),len(ev),'effekt')
kw={'voice_path':R+'/audio/ovoz-taktika.mp3','voice_offset':0.0}
for k in p:
    if k=='duration':kw[k]=58.0
    elif k in('events','events_list'):kw[k]=ev
    elif k in('bgm','bgm_style','bgm_name'):kw[k]='docu_drone'
    elif k in('out','out_wav','out_path'):kw[k]=sys.argv[2]
print(f(**kw))
