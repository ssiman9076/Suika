import re,random,subprocess,sys,json,os
import mido
from songs import S
MAJ=[0,2,4,5,7,9,11];MIN=[0,2,3,5,7,8,10]
def pitch(tok,key,minor):
    acc=1 if tok[0]=='#' else -1 if tok[0]=='b' else 0
    t=tok.lstrip('#b');d=int(t[0])
    return key+(MIN if minor else MAJ)[d-1]+acc+12*(t.count("'")-t.count(','))
def bars(s,key,minor,meter):
    out=[]
    for i,b in enumerate(s.split('|')):
        L=[];p=0
        for tok in b.split():
            n,_,d=tok.partition(':');d=int(d or 1)
            if n!='r':L.append((p,d,pitch(n,key,minor)))
            p+=d
        assert p==meter,(i,b,p)
        out.append(L)
    return out
def chord(c,key,minor):
    root=(MIN if minor else MAJ)[int(c[0])-1];q=c[1:]
    iv=[0,3,7] if q=='m' else [0,4,7]
    if q=='7':iv=[0,4,7,10]
    return root,[(key+root+i)%12 for i in iv]
def voice(pcs,center):
    v=[]
    for pc in pcs:
        n=center-6+((pc-(center-6))%12);v.append(n)
    return sorted(v)
def build(id):
    s=S[id];R=random.Random(id);m=s.get('meter',8);key=s['key'];mi=s.get('minor',0);T=480
    A=bars(s['A'],key,mi,m);B=bars(s['B'],key,mi,m);Ac=s['Ac'].split('|');Bc=s['Bc'].split('|')
    assert len(A)==len(B)==len(Ac)==len(Bc)==8
    A2,A2c=A,Ac
    if 'E' in s:A2=A[:6]+bars(s['E'],key,mi,m);A2c=Ac[:6]+s['Ec'].split('|')
    form=[(A,Ac,0),(A2,A2c,1),(B,Bc,2),(A2,A2c,3)]
    # 센 박의 멜로디가 화음에 들어 있는지 검사
    bad=[]
    for mel,ch,_ in form[1:]+form[:1]:
        for bi,(b,c) in enumerate(zip(mel,ch)):
            cs=c.split()
            for p,d,n in b:
                if p%4==0 and m==8 or p==0:
                    pcs=chord(cs[min(len(cs)-1,p*len(cs)//m)],key,mi)[1]
                    if n%12 not in pcs:bad.append((bi+1,p,n))
    ev=[] # (ch,time8,dur8,note,vel)
    swing=s['swing']
    def add(ch,t,d,n,v):
        st=t+(swing if abs(t%2-1)<1e-6 else 0)
        ev.append((ch,st+R.uniform(0,.018),d,int(n),max(1,min(127,int(v+R.uniform(-5,5))))))
    up=s.get('up',0);bar=0
    for mel,ch,part in form:
        for bi in range(8):
            t0=bar*m;last=bi==7;cs=[chord(c,key,mi) for c in ch[bi].split()]
            at=lambda p:cs[min(len(cs)-1,int(p*len(cs)//m))]
            # 멜로디
            for p,d,n in mel[bi]:
                n+=up;v=96 if p%4==0 else 86
                L=d*.92
                hi=12 if n<72 else 0
                if part==2:
                    add(1,t0+p,L,n,v-4)
                    if s['lead2'] in(13,9,12) :pass
                else:
                    add(0,t0+p,L,n,v)
                    if part==1:add(1,t0+p,L,n+hi if s['lead2'] in(9,13,12) else n,v-30)
                    if part==3:
                        pcs=at(p)[1];h=next(k for k in range(n-3,n-13,-1) if k%12 in pcs)
                        add(1,t0+p,L,h,v-24);p%2==0 and add(5,t0+p,L,n+12,v-38)
                # 두 번째 A부터 긴 음에 장식
            # 반주
            st=s['style'];prev=None
            for q in range(m):
                root,pcs=at(q);V=voice(pcs[:3],62);b=36+((key+root)%12);b=b if b>=38 else b+12;b5=b+7 if b<45 else b-5
                if st=='uke':
                    U=voice(pcs[:3],69)
                    if q in(0,2,3,5,6,7):
                        o=U if q%2==0 else U[::-1]
                        for k,n in enumerate(o):add(2,t0+q+k*.035,.7,n,(66 if q in(2,6) else 52))
                    if q in(0,4):add(3,t0+q,1.7,b if q==0 or len(cs)>1 else b5,84)
                    if q==7 and not last:add(3,t0+q,.8,b+0,58)
                elif st=='waltz':
                    if q==0:add(3,t0,1.8,b if bi%2==0 else b,84)
                    if q in(2,4):[add(2,t0+q,.8,n,54) for n in V]
                    if q%2==0:add(6,t0+q,1.8,voice(pcs[:3],74)[q//2],40)
                elif st in('pizz','offbeat'):
                    if q in(0,4) or(q==6 and st=='offbeat'):add(3,t0+q,1.2,b if q!=4 or len(cs)>1 else b5,86)
                    if q==3 and st=='pizz':add(3,t0+q,.8,b+12 if b<43 else b,60)
                    if q in((2,6,7) if st=='pizz' else (1,3,5,7)):[add(2,t0+q,.6,n,60) for n in V]
                elif st=='oompah':
                    if q in(0,4):add(3,t0+q,1.1,b if q==0 else b5,88)
                    if q in(2,6):[add(2,t0+q,.6,n,60) for n in V]
                    if q==7 and bi%2:[add(2,t0+q,.5,n,48) for n in V]
                elif st=='arp':
                    seq=[V[0],V[1],V[2],V[1]+12,V[2],V[1],V[2],V[1]]
                    add(2,t0+q,1.6,seq[q],56 if q%4 else 64)
                    if q in(0,4):add(3,t0+q,3.4,b if q==0 else b5,72)
                elif st=='walk':
                    w={0:b,2:voice(pcs[:3],b+4)[1],4:b5,6:b+(5 if b<44 else -3)}
                    if q in w:
                        n=w[q] if q!=6 else voice(pcs[:3],b+4)[1]
                        add(3,t0+q,1.5,n,80)
                    if q in(3,7):[add(2,t0+q,.6,n,52) for n in V]
                elif st=='calypso':
                    if q in(0,3,6):add(3,t0+q,1.3,b if q!=3 else b5,82)
                    if q in(1,2,4,5,7):[add(2,t0+q,.6,n,50 if q%2 else 58) for n in V]
            # 타악기
            D=lambda q,n,v:add(9,t0+q,.4,n,v)
            k=s['drums'];fill=last
            for q in range(m):
                if k=='waltz':
                    if q==0:D(q,36,58)
                    if q in(2,4):D(q,82,46);D(q,75,26)
                    continue
                if k in('clap','four','drive'):
                    kick={'clap':(0,4),'four':(0,2,4,6),'drive':(0,3,4)}[k]
                    if q in kick:D(q,36,80 if q%4==0 else 64)
                    if q in(2,6):D(q,39 if k=='clap' else 38,56 if k=='clap' else 62)
                    if k!='clap' and q in(2,6):D(q,54,40)
                    D(q,42 if k!='clap' else 82,44 if q%2 else 34)
                    if k=='clap' and q in(3,7):D(q,76,48)
                    if k=='drive' and q%2:D(q,77,40)
                if k=='shuffle':
                    if q in(0,4):D(q,36,66)
                    if q in(2,6):D(q,37,58)
                    D(q,82,42 if q%2==0 else 32)
                    if q==7:D(q,76,40)
                if k=='march':
                    if q in(0,4):D(q,36,78)
                    if q in(2,6):D(q,38,58)
                    if q in(3,7):D(q,38,34)
                    if q%2==0:D(q,54,30)
                if k=='soft' and part:
                    if q==0:D(q,36,40)
                    if q%2==0:D(q,82,30)
                    if q==4:D(q,75,28)
                if k=='brush':
                    if q==0:D(q,36,56)
                    if q in(2,6):D(q,37,40)
                    D(q,42,38 if q%2==0 else 26)
                if k=='latin':
                    if q in(0,4):D(q,36,72)
                    if q in(0,3,6):D(q,75,42)
                    if q in(2,6):D(q,63,52)
                    if q==7:D(q,64,50)
                    D(q,82,40 if q%2 else 32)
            if fill and k not in('soft','waltz'):
                for i,(q,n) in enumerate(((5,76),(6,76),(6.5,77),(7,76),(7.5,77))):D(q,n,52+i*4)
            if bi==0 and k not in('soft',):D(0,81 if k in('waltz','brush') else 49,34)
            bar+=1
    comp={'uke':24,'waltz':45,'pizz':45,'offbeat':24,'oompah':45,'arp':46,'walk':24,'calypso':24}[s['style']]
    prog={0:s['lead'],1:s['lead2'],2:comp,3:58 if s['style']=='oompah' and not mi else 70 if mi else 32,5:9,6:8}
    vol={0:112,1:104,2:78,3:104,5:60,6:64,9:92};pan={0:64,1:80,2:46,3:64,5:90,6:88,9:64};rev={0:46,1:46,2:40,3:12,5:60,6:55,9:26}
    mf=mido.MidiFile(ticks_per_beat=T);tr=mido.MidiTrack();mf.tracks.append(tr)
    tr.append(mido.MetaMessage('set_tempo',tempo=mido.bpm2tempo(s['bpm'])))
    for c in vol:
        if c!=9:tr.append(mido.Message('program_change',channel=c,program=prog[c]))
        for cc,vv in((7,vol[c]),(10,pan[c]),(91,rev[c])):tr.append(mido.Message('control_change',channel=c,control=cc,value=vv))
    tot=32*m;msgs=[]
    for rep in range(3): # 세 번 이어 연주하고 가운데를 잘라 이음매를 없앤다
        for c,t,d,n,v in ev:
            a=(rep*tot+t)*T/2;msgs.append((a+d*T/2,0,mido.Message('note_off',channel=c,note=n,velocity=0)));msgs.append((a,1,mido.Message('note_on',channel=c,note=n,velocity=v)))
    msgs.sort(key=lambda x:(x[0],x[1]));p=0
    for t,_,x in msgs:
        q=round(t);tr.append(x.copy(time=q-p));p=q
    mf.save(f'out/{id}.mid')
    return tot*30/s['bpm'],bad
PRE=.25;SR=44100
import numpy as np
def sh(*a):return subprocess.run(a,capture_output=True,text=True)
def lufs(x):
    e=subprocess.run(['ffmpeg','-hide_banner','-f','f32le','-ar',str(SR),'-ac','2','-i','-','-af','ebur128','-f','null','-'],input=x.astype('<f4').tobytes(),capture_output=True).stderr.decode()
    return float(re.findall(r'I:\s+(-?[\d.]+) LUFS',e)[-1])
# 악기 묶음별 목표 크기(LUFS): 멜로디, 둘째 멜로디, 반주, 베이스, 타악기, 반짝이
STEM=[({0},-20),({1},-20.5),({2,6},-27),({3},-26),({9},-31),({5},-33)]
def stem(id,keep):
    m=mido.MidiFile(f'out/{id}.mid');t=mido.MidiTrack();carry=0
    for x in m.tracks[0]:
        if x.type in('note_on','note_off') and x.channel not in keep:carry+=x.time;continue
        t.append(x.copy(time=x.time+carry));carry=0
    m.tracks[0]=t;m.save('/tmp/x.mid')
    sh('fluidsynth','-ni','-g','0.6','-r','44100','-R','1','-C','0','-O','float','-T','wav','-o','synth.reverb.room-size=0.35','-o','synth.reverb.level=0.5','-F','/tmp/x.wav','/usr/share/sounds/sf2/FluidR3_GM.sf2','/tmp/x.mid')
    r=subprocess.run(['ffmpeg','-v','error','-i','/tmp/x.wav','-f','f32le','-ac','2','-ar','44100','-'],capture_output=True).stdout
    return np.frombuffer(r,'<f4').reshape(-1,2)
info={}
for id in (sys.argv[1:] or S):
    L,bad=build(id);n=round(L*SR);F=int(.05*SR);mix=np.zeros((n+F,2),'f4')
    for keep,target in STEM:
        w=stem(id,keep);seg=w[n-F:2*n] # 앞의 F는 이음매를 섞는 데 쓴다
        if len(seg)<n+F:seg=np.vstack([seg,np.zeros((n+F-len(seg),2),'f4')])
        if np.abs(seg).max()<1e-4:continue
        mix+=seg*10**((target-lufs(seg))/20)
    loop=mix[F:].copy();k=np.linspace(0,1,F)[:,None]
    loop[-F:]=loop[-F:]*np.cos(k*np.pi/2)**2+mix[:F]*np.sin(k*np.pi/2)**2 # 끝이 처음 직전 소리로 자연스럽게 넘어간다
    loop*=10**((-17-lufs(loop))/20)
    p=int(PRE*SR);full=np.vstack([loop[-p:],loop,loop[:p]])
    subprocess.run(['ffmpeg','-y','-v','error','-f','f32le','-ar','44100','-ac','2','-i','-','-af','alimiter=limit=0.89:level=false:attack=2:release=60','-b:a','96k',f'out/{id}.mp3'],input=full.astype('<f4').tobytes(),check=True)
    j=np.abs(loop[0]-loop[-1]).max()
    info[id]=dict(name=S[id]['name'],use=S[id]['use'],len=round(n/SR,5),kb=os.path.getsize(f'out/{id}.mp3')//1024)
    print(id,info[id],'최대',round(float(np.abs(full).max()),2),'이음 차이',round(float(j),4))
json.dump(info,open('out/info.json','w'),ensure_ascii=False)
