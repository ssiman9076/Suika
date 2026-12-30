# 추가 효과음을 수식으로 합성한다(남의 음원 없음). 실행: python3 tools/music/sfx.py (numpy, ffmpeg 필요)
import os,subprocess,numpy as np
SR=44100;A=os.path.join(os.path.dirname(os.path.abspath(__file__)),'../../audio/');R=np.random.default_rng(5)
def T(s):return np.arange(int(s*SR))/SR
def hz(m):return 440*2**((m-69)/12)
def add(x,y,at=0):
    i=int(at*SR);n=max(len(x),i+len(y));z=np.zeros(n);z[:len(x)]+=x;z[i:i+len(y)]+=y;return z
def low(x,f):
    a=1-np.exp(-2*np.pi*f/SR);y=np.empty_like(x);s=0.
    for i,v in enumerate(x):s+=a*(v-s);y[i]=s
    return y
def bar(m,d,v=1,bright=.35):
    """마림바 같은 막대: 기음과 4배음이 다른 빠르기로 사라진다"""
    t=T(d);f=hz(m);return v*(np.sin(2*np.pi*f*t)*np.exp(-t*6/d)+bright*np.sin(2*np.pi*f*3.93*t)*np.exp(-t*16/d)+.12*np.sin(2*np.pi*f*9.5*t)*np.exp(-t*45/d))*np.minimum(1,t/.002)
def bell(m,d,v=1):
    t=T(d);f=hz(m);return v*sum(a*np.sin(2*np.pi*f*k*t)*np.exp(-t*q/d) for k,a,q in((1,1,5),(2.01,.45,7),(3.02,.2,11),(5.4,.1,18)))*np.minimum(1,t/.002)
def sweep(f0,f1,d,v=1):
    t=T(d);f=f0*(f1/f0)**(t/d);return v*np.sin(2*np.pi*np.cumsum(f)/SR)*np.sin(np.pi*t/d)**.7
def noise(d,f,v=1):return v*low(R.standard_normal(int(d*SR)),f)
def save(x,name,peak=.6):
    f=int(.03*SR);x[-f:]*=np.linspace(1,0,f);x=x*(peak/np.abs(x).max())
    subprocess.run(['ffmpeg','-y','-v','error','-f','f32le','-ar',str(SR),'-ac','1','-i','-','-b:a','64k',A+name+'.mp3'],input=x.astype('<f4').tobytes(),check=True)
# 오목돌: 나무판에 돌이 닿는 딱 소리와 짧은 울림
t=T(.22);x=sum(a*np.sin(2*np.pi*f*t)*np.exp(-t*q) for f,a,q in((410,.9,38),(980,.8,60),(1730,.5,85),(2950,.35,120)));x=add(x,noise(.012,7000,1.2)*np.linspace(1,0,int(.012*SR)));save(x,'stone',.7)
# 큰 과일 합체: 낮은 쿵, 탱글한 튐, 밝은 화음
t=T(.5);x=np.sin(2*np.pi*np.cumsum(150*np.exp(-t*9)+52)/SR)*np.exp(-t*8);x=add(x,sweep(300,900,.09,.5),.0);x=add(x,noise(.05,2500,.5)*np.exp(-T(.05)*60));save(x,'big',.75)
# 배달: 휙 날아가고 딩동
x=noise(.34,3200,1.4)*np.sin(np.pi*T(.34)/.34)**2;x=add(x,sweep(380,1250,.3,.35));x=add(x,bell(84,.4,.5),.24);x=add(x,bell(91,.55,.5),.34);save(x,'deliver',.55)
# 콤보: 짧고 밝은 막대. 게임에서 단계마다 음을 올린다
save(add(bar(84,.32,1,.3),bell(96,.3,.25)),'combo',.5)
# 위험: 낮은 두 번의 두근거림과 부드러운 경고음
x=np.zeros(1)
for i,m in enumerate((58,55)):x=add(x,bar(m,.32,1,.2)+.35*bar(m+12,.32),.17*i)
save(x,'warn',.6)
# 함께 성공: 두 목소리가 3도로 같이 올라가 만나는 가락
x=np.zeros(1)
for i,(a,b,d) in enumerate(((67,64,.35),(72,67,.35),(76,72,.35),(79,76,.4),(84,79,1.0))):
    x=add(x,bar(a,d+.3,.8),i*.13);x=add(x,bell(b,d+.3,.5),i*.13+.012)
for m in(60,67,72,76):x=add(x,bell(m,1.1,.3),.56)
save(x,'coop',.55)
# DNA 조합 성공: 보글보글 올라가다가 반짝
x=np.zeros(1)
for i in range(9):f=420*1.17**i;x=add(x,sweep(f,f*1.5,.07,.7),i*.052)
for i,m in enumerate((79,84,88,91,96)):x=add(x,bell(m,.8-.08*i,.5),.48+i*.05)
save(x,'dna',.55)
