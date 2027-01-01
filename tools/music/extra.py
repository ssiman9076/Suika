# 합체 음(마림바·종), 과일 친구 주제음, 대전 음악에 얹는 긴장 타악기 층을 만든다. 실행: python3 tools/music/extra.py (fluidsynth, ffmpeg, FluidR3 필요)
import subprocess,sys,os,re,random
import mido,numpy as np
sys.path.insert(0,os.path.dirname(os.path.abspath(__file__)))
from songs import S
ROOT=os.path.join(os.path.dirname(os.path.abspath(__file__)),'../..');SR=44100
def render(notes,progs,bpm=120,tail=1.5,cc={}):
    """notes: (채널, 시작 박, 길이 박, 음, 세기)"""
    T=480;mf=mido.MidiFile(ticks_per_beat=T);tr=mido.MidiTrack();mf.tracks.append(tr);tr.append(mido.MetaMessage('set_tempo',tempo=mido.bpm2tempo(bpm)))
    for c,p in progs.items():
        if c!=9:tr.append(mido.Message('program_change',channel=c,program=p))
        tr.append(mido.Message('control_change',channel=c,control=91,value=cc.get(c,30)))
    ms=[];end=0
    for c,t,d,n,v in notes:
        ms+=[(t*T,1,mido.Message('note_on',channel=c,note=n,velocity=v)),((t+d)*T,0,mido.Message('note_off',channel=c,note=n,velocity=0))];end=max(end,t+d)
    ms.sort(key=lambda x:(x[0],x[1]));p=0
    for t,_,x in ms:q=round(t);tr.append(x.copy(time=q-p));p=q
    mf.save('/tmp/mus/x.mid')
    subprocess.run(['fluidsynth','-ni','-g','0.6','-r','44100','-R','1','-C','0','-O','float','-T','wav','-F','/tmp/mus/x.wav','/usr/share/sounds/sf2/FluidR3_GM.sf2','/tmp/mus/x.mid'],capture_output=True)
    r=subprocess.run(['ffmpeg','-v','error','-i','/tmp/mus/x.wav','-f','f32le','-ac','2','-ar','44100','-'],capture_output=True).stdout
    return np.frombuffer(r,'<f4').reshape(-1,2).copy()
def save(x,path,peak=None,rate='64k',ch='1'):
    if peak:x=x*(peak/np.abs(x).max())
    subprocess.run(['ffmpeg','-y','-v','error','-f','f32le','-ar','44100','-ac','2','-i','-','-ac',ch,'-b:a',rate,path],input=x.astype('<f4').tobytes(),check=True)
def cut(x,sec):
    x=x[:int(sec*SR)].copy();f=int(.12*SR);x[-f:]*=np.linspace(1,0,f)[:,None];return x
os.makedirs('/tmp/mus',exist_ok=True)
A=ROOT+'/audio/'
save(cut(render([(0,0,.5,72,104)],{0:12}),.9),A+'mallet.mp3',.8)      # 도5 마림바
save(cut(render([(0,0,1,84,96)],{0:9}),1.3),A+'bell.mp3',.6)          # 도6 글로켄슈필
save(cut(render([(9,0,.1,39,127),(9,.035,.1,39,118),(9,.02,.1,40,58),(1,.16,.3,84,70),(1,.16,.3,88,62),(1,.3,.6,91,66)],{1:9,9:0},bpm=120,cc={9:18,1:40}),.95),A+'clap.mp3',.85)  # 손뼉(두 사람)과 밝은 종
# 과일 친구 주제음: (악기, [(박, 길이, 음)…]). 모두 다장조로 만들고 게임에서 음악의 조에 맞춘다
M=[(79,[(0,.4,72),(.5,.4,76),(1,.4,79),(1.5,1.2,84)]),          # 0
   (56,[(0,.3,67),(.33,.3,67),(.66,.3,67),(1,1.2,76)]),
   (75,[(0,.25,84),(.25,.25,88),(.5,.25,91),(.75,.9,96)]),
   (10,[(0,.5,76),(.5,.5,83),(1,.5,88),(1.5,1.2,91)]),
   (60,[(0,.5,60),(.5,.5,67),(1,1.4,72)]),
   (107,[(0,.2,84),(.2,.2,82),(.4,.2,79),(.6,.9,72)]),
   (13,[(0,.25,72),(.25,.25,74),(.5,.25,76),(.75,.25,79),(1,.9,84)]),
   (8,[(0,.3,84),(.3,.3,80),(.6,.3,84),(.9,1.2,91)])]
M=[M[i] for i in (1,6,4,3,7,0,5,2)] # 수박대장 트럼펫, 귤폭탄 실로폰, 자두기사 호른, 복숭아요정 오르골, 사과마법사 첼레스타, 멜론경비 오카리나, 블루베리닌자 고토, 체리셰프 팬플루트
for i,(p,ns) in enumerate(M):
    x=render([(0,t,d,n,104) for t,d,n in ns]+[(1,ns[-1][0],ns[-1][1],ns[-1][2]-12 if ns[-1][2]>72 else ns[-1][2]+12,70)],{0:p,1:11},bpm=150)
    save(cut(x,min(2,(ns[-1][0]+ns[-1][1])*.4+.5)),A+f'theme{i}.mp3',.62)
# 긴장 층: 대전 곡과 같은 길이로 도는 타악기와 낮은 맥박. 이음매 처리는 make.py와 같다
s=S['battle1'];tot=32*8;L=tot*30/s['bpm'];n=round(L*SR);R=random.Random(7);ev=[]
root={'1':0,'2':2,'3':4,'4':5,'5':7,'6':9,'7':11}
form=(s['Ac'].split('|')*2+s['Bc'].split('|')+s['Ac'].split('|'))
for rep in range(3):
    for b in range(32):
        t0=(rep*32+b)*4
        for q in range(16):
            t=t0+q/4
            ev.append((9,t,.1,42,(58 if q%4==2 else 34)+R.randint(-4,4)))
            if q in(0,3,6,8,11,14):ev.append((9,t,.1,(45,47,50)[(q//3)%3],56+R.randint(-4,4)))
            if q in(4,12):ev.append((9,t,.1,39,60))
        cs=form[b].split()
        for q in range(8):
            k=root[cs[min(len(cs)-1,q*len(cs)//8)][0]];p=(s['key']+k)%12+36
            ev.append((0,t0+q/2,.35,p,74 if q%2==0 else 58))
x=render(ev,{0:38,9:0},bpm=s['bpm'],cc={0:0,9:14});F=int(.05*SR);seg=x[n-F:2*n]
loop=seg[F:].copy();k=np.linspace(0,1,F)[:,None];loop[-F:]=loop[-F:]*np.cos(k*np.pi/2)**2+seg[:F]*np.sin(k*np.pi/2)**2
def lufs(x):
    e=subprocess.run(['ffmpeg','-hide_banner','-f','f32le','-ar','44100','-ac','2','-i','-','-af','ebur128','-f','null','-'],input=x.astype('<f4').tobytes(),capture_output=True).stderr.decode()
    return float(re.findall(r'I:\s+(-?[\d.]+) LUFS',e)[-1])
loop*=10**((-21-lufs(loop))/20);p=int(.25*SR)
save(np.clip(np.vstack([loop[-p:],loop,loop[:p]]),-.89,.89),ROOT+'/music/heat1.mp3',rate='80k',ch='2')
print('긴장 층',round(L,5),'초')
