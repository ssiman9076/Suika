# 화면 16곳을 찍는다: python3 tools/art/screens16.py <게임 폴더> <그림 폴더>
import sys,os
R=os.path.abspath(sys.argv[1]);D=os.path.abspath(sys.argv[2])+'/';sys.path.insert(0,R+'/tests/e2e')
from harness import Env
FILL="for(const[l,x]of[[9,90],[8,230],[6,330],[5,170],[4,250],[2,310],[3,60],[1,200]])game.me.add(l,x,300);game.me.score=240;0"
with Env() as E:
    q=E.page(h=844,scale=2,init="try{localStorage.setItem('fp-rule','\"pang\"')}catch{};");q.goto('http://localhost:8123/')
    def sh(n,w=900,p=None):
        p=p or q;p.wait_for_timeout(w);p.screenshot(path=D+n+'.jpg',type='jpeg',quality=82)
    def go(p=None):(p or q).wait_for_function("game&&game.live",timeout=25000)
    def step(n,f):
        try:f()
        except Exception as e:print('못 찍음',n,str(e)[:160])
        q.evaluate("(()=>{document.querySelectorAll('.notice,dialog').forEach(e=>e.remove());try{showScreen('home')}catch{}})()")
    step('home',lambda:sh('01-home',1500))
    step('profile',lambda:(q.evaluate("openProfile()"),sh('02-profile')))
    step('settings',lambda:(q.click('#gear'),sh('03-settings')))
    q.reload();q.wait_for_timeout(500)
    step('chars',lambda:(q.click('#mAi'),q.click('[data-lv="1"]'),sh('04-character')))
    def wait():
        q.evaluate("hostRoom();0");q.wait_for_function("peerLink.code",timeout=15000);c=q.evaluate("peerLink.code")
        g=E.page(h=844);g.goto('http://localhost:8123/?room='+c);q.wait_for_function("match.guests.length>0",timeout=25000);sh('05-wait',1500);q.evaluate("leaveRoom();0");g.close()
    step('wait',wait)
    def battle():
        q.evaluate("startGame('ai',{names:['나','보통'],rule:'pang',lv:LEVELS[1],chars:[1,4]});0");go();q.evaluate(FILL+";for(const[l,x]of[[7,90],[8,250],[4,170],[3,320]])game.op.add(l,x,300);game.me.items=[10,11,14];0")
    step('classic',lambda:(q.evaluate("startGame('solo',{names:['나','최고 기록']});0"),go(),q.evaluate(FILL),sh('06-classic',1600)))
    step('pang',lambda:(battle(),sh('07-pang',2600)))
    step('deliver',lambda:(battle(),q.wait_for_timeout(1200),q.evaluate("game.me.items=[10];game.me.use(0);0"),sh('08-deliver',500)))
    step('special',lambda:(battle(),q.wait_for_timeout(1200),q.evaluate("game.me.sp=100;game.me.useSpecial();0"),sh('09-special',350)))
    step('coop',lambda:(q.evaluate("startCoop('coop','ai',{mission:'melon'});0"),go(),q.evaluate("game.me.add(5,330,200);game.me.add(3,190,150);game.me.add(2,150,100);0"),sh('10-coop',1500)))
    step('chaos',lambda:(q.evaluate("startGame('solo',{names:['나','최고'],sub:'chaos',rule:'chaos'});0"),go(),q.evaluate(FILL+";game.me.over=-99;let i=0;while(envAt(game.me.env.seed,i*24+13).k!='space')i++;game.t=i*24+13;0"),sh('11-chaos',2000)))
    step('lab',lambda:(q.evaluate("startGame('solo',{names:['나','최고'],sub:'lab',rule:'lab'});0"),go(),q.evaluate("for(const[l,x]of[[9,90],[7,290],[4,200],[2,250],[1,150]])game.me.add(l,x,300);game.me.lab=100;0"),q.wait_for_timeout(1800),q.click('#t1 .sp'),q.evaluate("game.me.labPick(game.me.fs.find(f=>f.l==9));game.me.labPick(game.me.fs.find(f=>f.l==7));0"),sh('12-lab')))
    step('omok',lambda:(q.evaluate("openMode('omok')"),q.click('#mhM [data-m=ai1]'),q.wait_for_function('mini&&mini.live'),q.evaluate("mini.log=[[6,6,0],[7,6,1],[6,7,0],[7,7,1],[5,8,0],[6,5,1],[7,5,0],[5,5,1]].map(([x,y,p])=>(y*13+x)*4+p);mini.turnAt=Date.now()+1e6;mini.pick=8*13+7;0"),sh('13-omok')))
    step('dex',lambda:(q.click('#qDex' if q.locator('#qDex').count() else '#tbDex'),sh('14-dex')))
    step('friends',lambda:(q.evaluate("store.set('suika-rec',{'졸린 복숭아':{r:[5,3,0],at:Date.now()},'달콤한 멜론':{r:[2,4,1],at:Date.now()-9e7}});typeof openFriends=='function'?openFriends():openProfile()"),sh('15-friends')))
    step('result',lambda:(battle(),q.evaluate("series.wins=[1,0];game.me.score+=900;0"),q.wait_for_selector('#end',state='visible'),sh('16-result',2600)))
    print(E.errs[:4])
