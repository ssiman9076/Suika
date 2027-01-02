# 눌러 보며 배우기: 처음 온 사람, 놀이 방법의 일곱 단계, 건너뛰기, 초대받은 사람, 경기 중 말풍선. 실행: CHROME=... python3 tests/e2e/tutor.py
import os,sys,time
from harness import Env,ROOT
from pang import ck,shot,live
U='http://localhost:8123/'
NEW='/*tut*/' # 처음 온 사람(suika-tut이 없음)
SIZES=[(390,797),(320,548)]
LEARN="store.get('fp-learn',null)"
MATE="tu.b.fs.find(f=>f.l===tu.b.cur)?.x"

def page(E,w=390,h=797,init=NEW):
    q=E.page(w=w,h=h,scale=2,init=init);q.goto(U);q.wait_for_function('window.gameReady')
    q.evaluate("window.offerDay=()=>{};document.querySelector('.gift.day')?.remove()");return q # 컴퓨터가 바쁘면 harness가 막기 전에 기념일 선물이 먼저 뜰 수 있다
def drag(q,x):
    """판 가운데를 누른 채 x(0~360)까지 끌어가서 뗀다"""
    r=q.locator('#tuC').bounding_box();X=lambda v:r['x']+v/360*r['width'];y=r['y']+r['height']*.5
    q.mouse.move(X(180),y);q.mouse.down();q.mouse.move(X(x),y,steps=5);q.mouse.up()
def onStep(q,k,ms=9000):q.wait_for_function(f"tu&&tu.list[tu.i]==={k}&&!tu.won",timeout=ms)
def won(q,ms=9000):q.wait_for_function("!tu||tu.won",timeout=ms)
def tapFruit(q,l):
    r=q.locator('#tuC').bounding_box();x,y=q.evaluate(f"(()=>{{const f=tu.b.fs.find(f=>f.l==={l});return[f.x,f.y]}})()");q.mouse.click(r['x']+x/360*r['width'],r['y']+y/520*r['height'])
def center(q,s):
    b=q.locator(s).first.bounding_box();q.mouse.click(b['x']+b['width']/2,b['y']+b['height']/2)
def solve(q,k,see=lambda n:None):
    """k번째 단계를 사람처럼 해낸다"""
    if k==0:drag(q,250)
    elif k in(1,2,4):drag(q,q.evaluate(MATE))
    elif k==3:center(q,'#tuG');q.wait_for_function('!!tu.b.sel');q.wait_for_timeout(250);see('pick');tapFruit(q,3)
    elif k==5:drag(q,q.evaluate(MATE));q.wait_for_function('tu.b.sp>=100',timeout=6000);q.wait_for_timeout(300);see('full');center(q,'#tuG')
    elif k==6:q.wait_for_function("tu.five.hit[1]!==null");q.wait_for_timeout(200);see('hand');center(q,'#tuB .five button')
# 누르는 칸 44px, 가로 넘침, 잘린 글자
FIT="""[...document.querySelectorAll('#tut button,#tuMenu button,#howBtn,#wTut')].filter(e=>e.offsetWidth).map(e=>{const r=e.getBoundingClientRect(),g=document.createRange();g.selectNodeContents(e);const t=g.getBoundingClientRect();
 return r.width<43.5||r.height<43.5||r.left<-1||r.right>innerWidth+1||(t.width&&(t.right>r.right+1.5||t.left<r.left-1.5))?(e.id||e.className||e.textContent)+' '+Math.round(r.width)+'x'+Math.round(r.height):0}).filter(Boolean).concat(document.documentElement.scrollWidth>innerWidth+1?['가로 넘침']:[],$('tut').hidden||$('tuS').getBoundingClientRect().bottom<=innerHeight+1?[]:['아래가 잘림'])"""

def first(E):
    """처음 온 사람: ①②만 하고 하려던 놀이가 시작된다"""
    for w,h in SIZES:
        q=page(E,w,h);q.click('#mSolo');q.wait_for_selector('#tut',state='visible')
        ck(f'{w}: 처음이면 두 단계 연습이 먼저',q.evaluate("tu.list.join()+game")=='0,1null' and q.locator('#tuN li').count()==2)
        q.wait_for_function("+$('tuH').style.opacity>.5",timeout=3000);q.wait_for_timeout(500);ck(f'{w}: 가만히 있으면 손가락이 알려 줌',True);shot(q,f'tutor-{w}-first1');no=q.evaluate(FIT)
        solve(q,0);won(q);q.wait_for_timeout(250);shot(q,f'tutor-{w}-first1ok');onStep(q,1);q.wait_for_timeout(900);shot(q,f'tutor-{w}-first2');no+=q.evaluate(FIT)
        solve(q,1);won(q);q.wait_for_timeout(200);shot(q,f'tutor-{w}-first2ok');q.wait_for_function("game?.mode==='solo'",timeout=9000)
        ck(f'{w}: 해내면 바로 하려던 놀이가 시작됨',q.evaluate("$('tut').hidden&&tu===null"));ck(f'{w}: 단추 크기와 넘침',not no,no)
        v=q.evaluate(LEARN);ck(f'{w}: 걸린 시간이 이 기기에 숫자로 남음',v['n']==[1,1,0,0,0,0,0] and v['s'][0]>0 and v['s'][1]>0 and v['f']==1 and q.evaluate("store.get('suika-tut')")==True,v)
        q.evaluate("showScreen('home');0");q.click('#mSolo');ck(f'{w}: 두 번째부터는 바로 시작',q.evaluate("!!game&&$('tut').hidden"));q.context.close()
    ck('서버로 올리는 목록에는 없음',sorted(f for f in os.listdir(ROOT+'/js') if 'fp-learn' in open(ROOT+'/js/'+f).read())==['metrics.js','tutor.js']) # metrics.js는 설정 화면에 보여 주려고 읽기만 한다
    # 손가락이 보이고 나서 그대로 따라 하면 얼마나 걸리는지(화면을 찍는 시간 없이)
    q=page(E);t=time.time();q.click('#mSolo')
    for k in(0,1):onStep(q,k);q.wait_for_function("+$('tuH').style.opacity>.5");q.wait_for_timeout(1500);solve(q,k)
    won(q);c=q.evaluate("tu.clock")+1;q.wait_for_function("game?.mode==='solo'",timeout=9000);ck('처음 연습은 20초 안(연습 시계)',c<20,[round(c,1),'이 컴퓨터에서 실제로',round(time.time()-t,1)]);q.context.close() # 시험이 몰려 컴퓨터가 느리면 실제 시간은 더 길다
    # 건너뛰기
    q=page(E);q.click('#mSolo');q.click('#tuS');onStep(q,1);q.click('#tuS');q.wait_for_function("game?.mode==='solo'");ck('단계마다 건너뛰면 바로 놀이',q.evaluate(LEARN)['k'][:2]==[1,1] and q.evaluate(LEARN)['x']==0);q.context.close()
    q=page(E);q.click('#mOnline');q.click('#tuX');ck('모두 건너뛰면 하려던 곳으로',q.evaluate("view==='lobby'&&store.get('suika-tut')") and q.evaluate(LEARN)['x']==1);q.context.close()
    q=E.page(h=797,scale=2,init=NEW);q.goto(U+'?daily=1');q.wait_for_function("!$('tut').hidden",timeout=9000);solve(q,0);onStep(q,1);solve(q,1);q.wait_for_function("game?.live!==undefined&&$('tut').hidden",timeout=9000);ck('오늘의 도전 링크로 처음 와도 연습 뒤에 이어짐',q.evaluate("!!game.o.day"),q.evaluate("game.o.sub"));q.context.close()
    # 뒤로 가기는 닫기만 한다. 다음에 다시 물어본다
    q=page(E);q.click('#mSolo');q.wait_for_selector('#tut',state='visible');q.go_back();q.wait_for_function("tu===null");ck('뒤로 가기: 닫히고 첫 화면 그대로',q.evaluate("view==='home'&&!game&&$('tut').hidden&&!store.get('suika-tut',false)"))
    # 글자판으로도 된다
    q.click('#mSolo');onStep(q,0);q.keyboard.press('ArrowRight');q.keyboard.press('Space');won(q);onStep(q,1)
    for _ in range(30):
        if q.evaluate(f"tu.b.x-{MATE}")<8:break
        q.keyboard.press('ArrowLeft')
    q.keyboard.press('Space');q.wait_for_function("game?.mode==='solo'",timeout=9000);ck('글자판만으로도 끝낼 수 있음',True);q.context.close()
    # 연습이 망가져도 놀이는 막지 않는다
    q=page(E);n=len(E.errs);q.evaluate("TUTOR[0].ok=()=>{throw new Error('시험용 오류')};0");q.click('#mSolo');q.wait_for_function("game?.mode==='solo'",timeout=5000);ck('연습에서 오류가 나도 놀이가 시작됨',q.evaluate("$('tut').hidden"));q.wait_for_timeout(200);del E.errs[n:];q.context.close()

def steps(E):
    """놀이 방법 > 일곱 단계를 차례로"""
    for w,h in SIZES:
        q=page(E,w,h,'');ck(f'{w}: 예전부터 하던 사람에게는 아무 기록도 없음',q.evaluate(LEARN) is None)
        q.evaluate("openHelp('basic')");q.wait_for_timeout(350);shot(q,f'tutor-{w}-menu');no=q.evaluate(FIT);q.click('#howBtn')
        for k in range(7):
            onStep(q,k);q.wait_for_timeout(500);shot(q,f'tutor-{w}-{k+1}a');no+=q.evaluate(FIT);solve(q,k,lambda n:shot(q,f'tutor-{w}-{k+1}{n}'))
            try:won(q);ok=True
            except Exception:ok=False
            q.wait_for_timeout(350);shot(q,f'tutor-{w}-{k+1}b');ck(f'{w}: {k+1}단계 {q.evaluate("tu.S.name")}',ok,[q.inner_text('#tuT'),q.evaluate("tu.tries")])
            if not ok:break
        q.wait_for_function("tu?.end",timeout=6000);q.wait_for_timeout(500);shot(q,f'tutor-{w}-end');no+=q.evaluate(FIT);ck(f'{w}: 마지막에 칭찬','다 배웠어요' in q.inner_text('#tuT'),q.inner_text('#tuT'));ck(f'{w}: 모든 단계에서 단추 크기와 넘침',not no,sorted(set(no)))
        q.click('#tuS');q.wait_for_timeout(300);shot(q,f'tutor-{w}-menu2');ck(f'{w}: 놀이 방법으로 돌아오고 해 본 표시',q.evaluate("view==='help'&&$('tut').hidden") and q.locator('#tuMenu .did').count()==7);q.context.close()
    # 하나 골라 하기, 건너뛰기, 그만하기
    q=page(E,init='');q.evaluate("openHelp('basic')");q.click('#tuMenu [data-k="4"]');onStep(q,4);ck('하나를 골라 바로 시작',q.evaluate("tu.list.join()")=='4,5,6');q.click('#tuS');onStep(q,5);q.click('#tuX');v=q.evaluate(LEARN);ck('건너뛴 곳이 숫자로 남음',v['k']==[0,0,0,0,1,1,0] and v['x']==1 and q.evaluate("$('tut').hidden&&view==='help'"),v)
    ck('예전부터 하던 사람은 연습해도 말풍선이 안 켜짐',v['f']==0)
    # 오래 걸려도 벌이 없다: 가만히 있어도 씨앗이 안 떨어지고 과일이 저절로 떨어지지 않는다
    q.click('#tuMenu [data-k="4"]');onStep(q,4);q.wait_for_timeout(7000);ck('7초 동안 가만히 있어도 그대로',q.evaluate("[tu.b.drops,tu.b.pend,tu.b.fs.length,tu.won,tu.i].join()")=='0,2,2,0,0',q.evaluate("[tu.b.drops,tu.b.pend,tu.b.fs.length,tu.won,tu.i].join()"));q.wait_for_function("+$('tuH').style.opacity>.5",timeout=4000);ck('그동안 손가락이 알려 줌',True)
    q.click('#tuX')
    # 엉뚱한 곳에서 합쳐 콤보가 끊기면 벌 없이 다시 놓아 준다
    q.click('#tuMenu [data-k="2"]');onStep(q,2);q.evaluate("tu.b.fs.filter(f=>f.l>1).forEach(f=>tu.b.remove(f));tu.b.fs=tu.b.fs.filter(f=>!f.gone);0");drag(q,q.evaluate(MATE));q.wait_for_function("tu.wait&&$('tuT').textContent.includes('괜찮아요')",timeout=8000);q.wait_for_function("!tu.wait&&tu.b.fs.length===4",timeout=6000);ck('콤보가 끊기면 괜찮다고 하고 다시 놓아 줌',True);drag(q,q.evaluate(MATE));won(q);ck('다시 하면 됨',q.evaluate("tu.won>0&&tu.tries===1"));q.click('#tuX')
    # 아무 데나 떨어뜨려도 결국 된다
    q.click('#tuMenu [data-k="1"]');onStep(q,1)
    for i in range(6):
        if q.evaluate("!!tu.won||tu.list[tu.i]!==1"):break
        drag(q,330-i*40);q.wait_for_timeout(900)
    ck('빗나가도 짝끼리 끌려가 합쳐짐',q.evaluate("!!tu.won||tu.list[tu.i]!==1"));q.context.close()

def seen(E):
    """예전부터 하던 사람(suika-tut만 true)에게는 아무것도 안 뜬다"""
    q=page(E,init='');q.evaluate("newSeries([3,1]);startGame('ai',{names:['나','컴'],lv:LEVELS[0],rule:'pang'});game.t=-.05;game.ai=1e9;0");live(q);q.evaluate("$('intro').hidden=true;game.me.sp=100;game.me.recv(3);game.me.score+=200;0")
    hit=False
    for _ in range(12):q.wait_for_timeout(500);hit=hit or not q.evaluate("tipBox.hidden")
    ck('예전부터 하던 사람의 경기에는 말풍선이 없음',not hit and q.evaluate(LEARN) is None);q.context.close()

def tips(E):
    """경기 중 말풍선: 처음 만난 순간에 한 번만, 경기는 그대로"""
    for w,h in SIZES:
        q=page(E,w,h,NEW+"try{localStorage.setItem('suika-tut','true');localStorage.getItem('fp-learn')||localStorage.setItem('fp-learn','{\"f\":1}')}catch{}")
        def ai():
            q.evaluate("$('end').hidden=true;showScreen('home');newSeries([3,1]);startGame('ai',{names:['나','컴'],lv:LEVELS[0],rule:'pang'});game.t=-.05;game.ai=1e9;0");live(q);q.evaluate("$('intro').hidden=true;game.me.items=[];prog.seen={10:1};document.querySelector('.tip2')?.remove();0")
        def tip(k,js,t='!tipBox.hidden'):
            q.evaluate(f"tipAt=0;tipBox.hidden=true;{js};0")
            try:q.wait_for_function(f"!tipBox.hidden&&learn.t.{k}",timeout=3000)
            except Exception:return ck(f'{w}: 말풍선 {k}',False,q.evaluate("JSON.stringify([learn.t,game?.t])"))
            q.wait_for_timeout(350);a=q.evaluate("game.t");shot(q,f'tutor-{w}-tip-{k}');q.wait_for_timeout(200);r=q.evaluate("(()=>{const r=tipBox.getBoundingClientRect();return[r.left,r.right,r.top,r.bottom,innerWidth,innerHeight]})()")
            ck(f'{w}: 말풍선 {k}, 경기는 그대로 흐름',q.evaluate("game.t")>a and r[0]>=0 and r[1]<=r[4] and r[2]>=0 and r[3]<=r[5],q.evaluate("tipBox.textContent"))
        ai();tip('deliver',"game.me.items=[10]");tip('seed',"game.me.recv(3)");n=q.evaluate("game.me.drops");r=q.evaluate("(()=>{const r=tipBox.getBoundingClientRect();return[(r.left+r.right)/2,(r.top+r.bottom)/2]})()");q.mouse.click(*r);q.wait_for_timeout(200);ck(f'{w}: 말풍선을 눌러도 과일이 떨어짐',q.evaluate("game.me.drops")==n+1)
        tip('special',"game.me.sp=100");tip('rope',"game.me.score=game.op.score+150")
        q.wait_for_timeout(3900);ck(f'{w}: 저절로 사라짐',q.evaluate("tipBox.hidden"))
        ai();q.evaluate("tipAt=0;game.me.items=[10];game.me.sp=100;game.me.recv(3);game.me.score+=150;0");q.wait_for_timeout(1500);ck(f'{w}: 두 번째부터는 안 뜸',q.evaluate("tipBox.hidden"))
        q.evaluate("showScreen('home');startCoop('coop','ai',{mission:'peach',level:'easy'});0");q.wait_for_function('game?.live',timeout=9000);q.evaluate("game.co.time=1e4;0");tip('five',"game.me.merges+=FIVE.need");q.context.close()

def invited(E):
    """초대받아 처음 온 사람: 막지 않고 들어가고, 대기실에서 연습할 수 있고, 시작하면 바로 닫힌다"""
    A=E.page(h=797,scale=2);A.goto(U);A.click('#mOnline');A.fill('#nick','방장');A.click('#mk');A.wait_for_selector('#inv:enabled',timeout=15000);ck('예전부터 하던 방장의 대기실은 그대로',not A.is_visible('#wTut'))
    B=E.page(h=797,scale=2,init=NEW);B.goto(A.inner_text('#link'));A.wait_for_function("document.querySelector('#wTitle').textContent.includes('들어왔')",timeout=30000)
    B.wait_for_function("view==='wait'&&document.querySelector('#wTitle').textContent.includes('들어왔')",timeout=30000);ck('링크로 오면 막지 않고 바로 방으로',B.evaluate("$('tut').hidden&&tu===null") and B.is_visible('#wTut'));B.wait_for_timeout(300);shot(B,'tutor-wait')
    B.click('#wTut');onStep(B,0);B.wait_for_timeout(600);shot(B,'tutor-wait-open');ck('연습하는 동안에도 방은 이어져 있음',A.evaluate("match.guests.length")==1 and '들어왔' in B.inner_text('#tuW'),B.inner_text('#tuW'));solve(B,0);won(B);onStep(B,1)
    B.click('#tuX');ck('방으로 돌아옴',B.evaluate("view==='wait'&&$('tut').hidden") and not B.evaluate("store.get('suika-tut',false)"));B.click('#wRdy');B.click('#wTut');onStep(B,1)
    A.wait_for_selector('#wGo:enabled',timeout=15000);A.click('#wGo');B.wait_for_function("view==='game'",timeout=9000);ck('시작하면 연습이 바로 닫힘',B.evaluate("$('tut').hidden&&tu===null&&!!game"));B.wait_for_function("!tipBox.hidden",timeout=20000);shot(B,'tutor-wait-tip');ck('연습을 안 했으면 첫 경기에서 말풍선으로','끌어서 놓아요' in B.evaluate("tipBox.textContent"),B.evaluate("tipBox.textContent"));live(A);live(B)
    B.evaluate("game.me.drops=5;game.me.merges=2;tipAt=0;0");B.wait_for_function("store.get('suika-tut',false)===true",timeout=5000);ck('한 번 해 봤으면 다음부터 묻지 않음',B.evaluate(LEARN)['f']==1);A.context.close();B.context.close()

if __name__=='__main__':
    want=sys.argv[1:]
    with Env() as E:
        for f in(first,steps,seen,tips,invited):
            if not want or f.__name__ in want:f(E)
        ck('화면 오류 없음',not E.errs,E.errs[:4])
    import pang;sys.exit(pang.bad>0)
