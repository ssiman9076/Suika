# 변경 후 화면을 docs/after에 찍고, docs/before와 나란히 붙인 비교 그림을 만든다. CHROME=... python3 tools/art/after.py
import sys,os
R=os.path.abspath(os.path.join(os.path.dirname(os.path.abspath(__file__)),'..','..'));sys.path.insert(0,R+'/tests/e2e')
from harness import Env
from PIL import Image,ImageDraw,ImageFont
D=R+'/docs/after/';L="window.__u=[]"
FILL="for(const[l,x]of[[9,90],[8,230],[6,330],[5,170],[4,250],[2,310],[3,60],[1,200]])game.me.add(l,x,300);game.me.score=240;0"
with Env() as E:
    q=E.page(h=844,scale=1);q.goto('http://localhost:8123/')
    def sh(n):q.wait_for_timeout(900);q.screenshot(path=D+n+'.jpg',type='jpeg',quality=84)
    def go():q.wait_for_function("game&&game.live",timeout=20000)
    H="showScreen('home');0"
    sh('01-home');q.click('#mOnline');sh('02-lobby');q.evaluate(H);q.click('#mAi');sh('03-level');q.click('[data-lv="1"]');q.click('[data-rule=pang]');sh('04-character');q.click('#cGo');go();q.evaluate(FILL);q.wait_for_timeout(1500);q.evaluate("game.me.items=[10,11,14];0");q.wait_for_timeout(3200);sh('05-battle')
    q.evaluate("series.wins=[1,0];game.me.score+=900;0");q.wait_for_selector('#end',state='visible');q.wait_for_timeout(1800);sh('06-result');q.evaluate(H);q.click('#mSolo');go();q.evaluate(FILL);sh('07-solo');q.evaluate(H)
    q.click('#qDex');sh('08-collection');q.evaluate(H);q.click('#mOmok');q.click('#mhM [data-m=ai1]');q.wait_for_function('mini&&mini.live');q.evaluate("mini.log=[[6,6,0],[7,6,1],[6,7,0],[7,7,1],[5,8,0],[6,5,1],[7,5,0],[5,5,1]].map(([x,y,p])=>(y*13+x)*4+p);mini.turnAt=Date.now()+1e6;mini.pick=8*13+7;0");sh('09-omok')
    q.evaluate("startCoop('coop','ai',{mission:'melon'});0");go();q.evaluate("game.me.add(5,330,200);game.me.add(3,190,150);game.me.add(2,150,100);0");sh('10-coop')
    q.evaluate("startGame('solo',{names:['나','최고'],sub:'chaos',rule:'chaos'});0");go();q.evaluate(FILL+";game.me.over=-99;let i=0;while(envAt(game.me.env.seed,i*24+13).k!='space')i++;game.t=i*24+13;0");q.wait_for_timeout(1500);sh('11-chaos')
    q.evaluate("startGame('solo',{names:['나','최고'],sub:'lab',rule:'lab'});0");go();q.evaluate("for(const[l,x]of[[9,90],[7,290],[4,200],[2,250],[1,150]])game.me.add(l,x,300);game.me.lab=100;0");q.wait_for_timeout(1800);q.click('#t1 .sp');q.evaluate("game.me.labPick(game.me.fs.find(f=>f.l==9));game.me.labPick(game.me.fs.find(f=>f.l==7));0");sh('12-lab')
    q.evaluate(H);q.click('#chip');sh('13-profile');print(E.errs)
F=ImageFont.truetype(next(p for p in ['/usr/share/fonts/opentype/noto/NotoSansCJK-Bold.ttc','/usr/share/fonts/truetype/nanum/NanumGothicBold.ttf','/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf'] if os.path.exists(p)),24)
def strip(rows,out):
    w,h=300,649;o=Image.new('RGB',((w+14)*len(rows[0][1])+14,sum(h+52 for _ in rows)+10),'#fff8ea');d=ImageDraw.Draw(o);y=8
    for t,fs in rows:
        d.text((16,y),t,font=F,fill='#33231f')
        for i,f in enumerate(fs):o.paste(Image.open(f).resize((w,h),Image.LANCZOS),(14+i*(w+14),y+38))
        y+=h+52
    o.save(out,quality=86)
B=R+'/docs/before/';K=['01-home','04-character','05-battle','06-result','09-omok']
strip([('변경 전',[B+k+'.jpg' for k in K]),('변경 후',[D+k+'.jpg' for k in K])],R+'/docs/before-after.jpg')
strip([('새로 생긴 놀이: 함께 만들기, 카오스, 연구소, 프로필',[D+k+'.jpg' for k in('10-coop','11-chaos','12-lab','13-profile')])],R+'/docs/new-modes.jpg')
