# 협동의 가리키기, 하이파이브, 이번 주 합동 미션: 컴퓨터 친구, 한 폰, 온라인(옛 버전 친구 포함)
import sys
from harness import Env
import pang
from pang import ck,shot,live,room,put,tapB
def both(A,B,e):return [P.evaluate(e) for P in(A,B)]
U='http://localhost:8123/'
def start(E,kind,net,o='{}',h=797):
    P=E.page(h=h,scale=2);P.goto(U);P.wait_for_function('window.gameReady');P.evaluate(f"startCoop('{kind}','{net}',Object.assign({{mission:'peach',level:'easy'}},{o}));0");P.wait_for_function('game?.live',timeout=9000);return P
def hit(P,q):
    b=P.locator(q).bounding_box();P.mouse.click(b['x']+b['width']/2,b['y']+b['height']/2) # 단추가 통통 튀고 있어 자리를 재서 누른다
def seen(P,js,ms=4000):
    # 느린 컴퓨터에서도 되게, 화면이 그렇게 될 때까지 잠깐 기다려 본다
    try:P.wait_for_function(js,timeout=ms);return True
    except Exception:return False
HOLD="game.co.time=1e4;game.co.turn&&(game.co.turn.left=1e4);0"
OPEN="game.me.merges+=FIVE.need;0"
with Env() as E:
    # 컴퓨터 친구와: 가리키면 그 자리에 놓고, 망설이면 가리켜 준다
    P=start(E,'coop','ai');tapB(P,60,300);P.wait_for_function("game.co.turn.who===1");tapB(P,300,300);P.wait_for_timeout(150);ck('컴퓨터 차례에 누르면 자리를 가리킴',P.evaluate("game.co.tip.x")>270 and P.evaluate("game.me.drops")==1,P.evaluate("game.co.tip"));P.wait_for_function("game.me.tip||game.co.turn.who===0");shot(P,'five-tip')
    P.wait_for_function("game.co.turn.who===0");x=P.evaluate("Math.max(...game.me.fs.map(f=>f.x))");ck('컴퓨터 친구가 가리킨 자리에 놓음',x>260,round(x))
    P.evaluate("game.co.turn.left=game.co.turn.turn-4.4;0");P.wait_for_timeout(900);ck('망설이면 컴퓨터 친구가 자리를 가리켜 줌',P.evaluate("!!game.me.tip&&game.me.tip.i===1"),P.evaluate("game.me.tip"));shot(P,'five-hint')
    # 하이파이브
    P.evaluate(HOLD);P.evaluate("for(const [l,x] of [[0,40],[1,120],[2,200],[3,300]]){const f=game.me.add(l,x,500-RADIUS[l]);f.age=3;f.hit=true};0");P.wait_for_timeout(500);P.evaluate(OPEN);P.wait_for_selector('#fv1',state='visible',timeout=3000);P.wait_for_timeout(250);shot(P,'five-open')
    s=P.evaluate("game.me.fs.reduce((a,f)=>a+2**f.l,0)");b=P.locator('#fv1 button').first.bounding_box();ck('손 단추가 누르기 좋은 크기',b['width']>=56 and b['height']>=56,b);P.mouse.click(b['x']+30,b['y']+30);P.wait_for_selector('.clap',state='attached',timeout=3000);P.wait_for_timeout(420);shot(P,'five-clap');ck('하이파이브: 작은 과일이 자람',P.evaluate("game.me.fs.reduce((a,f)=>a+2**f.l,0)")>s and P.evaluate('game.co.fives')==1,[s,P.evaluate("game.me.fs.reduce((a,f)=>a+2**f.l,0)")])
    ck('누르는 동안 과일이 떨어지지 않음',P.evaluate("game.me.drops")==2);ck('끝나면 단추가 사라짐',not P.is_visible('#fv1'))
    P.evaluate("game.me.made[7]=5");P.wait_for_selector('#end',state='visible',timeout=9000);P.wait_for_timeout(500);shot(P,'five-end');ck('결과에 하이파이브 횟수','하이파이브' in P.inner_text('#stats'),P.inner_text('#stats').replace('\n',' '));P.context.close()
    # 놓쳤을 때
    P=start(E,'help','ai');P.evaluate(HOLD+";0");P.evaluate("game.me.cool=1e9;game.co.ai=1e9;0");P.evaluate(OPEN);P.wait_for_selector('#fv1',state='visible');P.wait_for_timeout(2600);shot(P,'five-help');ck('컴퓨터 친구가 먼저 손을 듦',P.evaluate("game.co.fv.hit.join()")=='0,1');P.wait_for_timeout(5200);ck('안 누르면 사라지고 마음이 반 남음',not P.is_visible('#fv1') and .4<P.evaluate("game.co.fv.fill")<.7,P.evaluate("game.co.fv.fill"));P.context.close()
    # 한 폰: 한 판은 양쪽 손, 두 판은 각자 판에
    P=start(E,'coop','local');P.evaluate(HOLD);P.evaluate(OPEN);P.wait_for_selector('#fv1',state='visible');P.wait_for_timeout(300);shot(P,'five-local');hit(P,'#fv1 button:first-child');ck('한 사람만 누르면 기다림',seen(P,"document.querySelector('#fv1').innerText.includes('한 명 더')"),P.inner_text('#fv1'));hit(P,'#fv1 button:last-child');P.wait_for_selector('.clap',state='attached');ck('한 폰: 두 손을 모두 눌러야 성공',P.evaluate('game.co.fives')==1);P.context.close()
    P=start(E,'help','local');P.evaluate("game.me.cool=game.op.cool=1e9;game.co.time=1e4;0");P.evaluate(OPEN);P.wait_for_selector('#fv2',state='visible');P.wait_for_timeout(300);shot(P,'five-two');hit(P,'#fv1 button:first-child');hit(P,'#fv2 button:first-child');P.wait_for_selector('.clap',state='attached');P.wait_for_timeout(300);shot(P,'five-two-clap');ck('마주 앉아: 각자 판에서 누름',P.evaluate('game.co.fives')==1);P.context.close()
    # 온라인
    A,(B,)=room(E,'coop');ck('이번 주 합동 미션이 방에도 보임',A.is_visible('#wMis .wk') and B.is_visible('#wMis .wk'),A.inner_text('#wMis .wk').replace('\n',' '));A.click('#wMis .wk');A.wait_for_timeout(300);ck('누르면 그 미션과 난이도로',A.evaluate("coopMission===weekMission().mission&&coopLevel===weekMission().level") and B.evaluate("document.querySelector('#wMis .wk').getAttribute('aria-pressed')")=='true');A.click('#wGo');live(A);live(B)
    for P in(A,B):P.evaluate("game.co.time=1e4;0")
    A.evaluate("game.co.turn.left=1e4;0");tapB(B,300,300);B.wait_for_timeout(500);ck('친구가 가리킨 자리가 방장에게 보임',(A.evaluate("game.me.tip?.x")or 0)>270 and A.evaluate("game.me.tip.i")==1,A.evaluate("game.me.tip"));shot(A,'five-online-tip');tapB(A,300,300);A.wait_for_timeout(1000);ck('놓고 나면 표시가 사라짐',A.evaluate("!game.me.tip") and B.evaluate("!game.me.tip"))
    A.evaluate("game.co.turn.left=1e4;0");tapB(A,60,300);B.wait_for_timeout(500);ck('방장이 가리킨 자리가 친구에게 보임',0<(B.evaluate("game.me.tip?.x")or 0)<100,B.evaluate("game.me.tip"))
    A.evaluate("for(const [l,x] of [[0,40],[1,120],[2,200]]){const f=game.me.add(l,x,500-RADIUS[l]);f.age=3;f.hit=true};0");A.wait_for_timeout(400);A.evaluate(OPEN);[P.wait_for_selector('#fv1',state='visible',timeout=5000) for P in(A,B)];hit(B,'#fv1 button:first-child')
    # 단추가 막 새로 그려지는 순간에 누르면 시험의 손이 빗나갈 수 있다. 내 화면에 눌린 것이 안 보이면 한 번 더 누른다
    if not seen(B,"document.querySelector('#fv1').innerText.includes('기다려')"):hit(B,'#fv1 button:first-child')
    A.wait_for_function("game.co.fv.hit[1]",timeout=4000);ck('친구가 손 든 것이 방장에게 보임','손 들었' in A.inner_text('#fv1') and '기다려' in B.inner_text('#fv1'),[P.inner_text('#fv1') for P in(A,B)]);shot(A,'five-online');s=A.evaluate("game.me.fs.reduce((a,f)=>a+2**f.l,0)");hit(A,'#fv1 button:first-child');[P.wait_for_selector('.clap',state='attached',timeout=4000) for P in(A,B)];A.wait_for_timeout(900)
    ck('온라인 하이파이브: 두 화면 모두 한 번씩',both(A,B,'game.co.fives')==[1,1] and A.evaluate("game.me.fs.reduce((a,f)=>a+2**f.l,0)")>s);ck('판도 같음',A.evaluate("game.me.fs.map(f=>f.l).sort().join()")==B.evaluate("game.me.fs.map(f=>f.l).sort().join()"))
    B.reload();live(B,30000);B.wait_for_timeout(4500);ck('새로고침해도 지난 하이파이브가 다시 나오지 않음',B.evaluate('game.co.fives')==1 and B.locator('.clap').count()==0 and not B.is_visible('#fv1') and B.evaluate("game.co.fv.k")==1,B.evaluate("game.co.fv"))
    st=both(A,B,"growth().stars");A.evaluate("game.co.best=1e9;game.co.mission.goal=0;0");[P.wait_for_selector('#end',state='visible',timeout=15000) for P in(A,B)];A.wait_for_timeout(500);e=both(A,B,"growth().stars");lv=A.evaluate("game.co.set.stars");ck('이번 주 미션은 별을 더 받음',[q-w for q,w in zip(e,st)]==[lv+3]*2 and '이번 주' in A.inner_text('#eS'),[st,e,A.inner_text('#eS')]);ck('한 주에 한 번만',both(A,B,"weekDone()")==[True,True]);A.context.close();B.context.close()
    # 서로 돕기 온라인: 각자 자기 판이 자란다
    A,(B,)=room(E,'help');A.click('#wGo');live(A);live(B)
    for P in(A,B):P.evaluate("game.me.cool=1e9;game.co.time=1e4;for(const [l,x] of [[0,40],[1,120],[2,200]]){const f=game.me.add(l,x,500-RADIUS[l]);f.age=3;f.hit=true};0")
    B.evaluate("game.me.merges+=8;0");A.evaluate("game.me.merges+=8;0");[P.wait_for_selector('#fv1',state='visible',timeout=5000) for P in(A,B)];s=both(A,B,"game.me.fs.reduce((a,f)=>a+2**f.l,0)");hit(A,'#fv1 button:first-child');hit(B,'#fv1 button:first-child');[P.wait_for_selector('.clap',state='attached',timeout=4000) for P in(A,B)];A.wait_for_timeout(500);e=both(A,B,"game.me.fs.reduce((a,f)=>a+2**f.l,0)");ck('서로 돕기: 둘이 합친 수로 열리고 두 판 모두 자람',all(q>w for q,w in zip(e,s)),[s,e]);A.context.close();B.context.close()
    # 옛 버전 친구(하이파이브를 모름)에게는 단추가 없다
    A,(B,)=room(E,'coop');A.click('#wGo');live(A);live(B);B.evaluate("(()=>{const o=peerLink.presence;peerLink.presence=function(p){p={...p};if('fv' in p)p.fv=null;return o.call(this,p)}})();0");A.wait_for_timeout(500);A.evaluate(OPEN);A.wait_for_timeout(1000);ck('옛 버전 친구와는 하이파이브가 나오지 않음',not A.is_visible('#fv1') and A.evaluate("game.co.five.ph")==0)
    # 끝: 마지막 하이파이브, 둘이 나란히, 가장 많이 남긴 시간. 새로운 발견 카드와 선물 상자가 겹치지 않는다
    P=E.page(h=797,scale=2,init='/*gift*/');P.goto('http://localhost:8123/');P.wait_for_function('window.gameReady')
    def win(left):
        P.evaluate("document.querySelectorAll('.gift,.found').forEach(e=>e.remove());startCoop('coop','ai',{mission:'melon'});0");P.wait_for_function('game?.live&&!game.done',timeout=15000);P.evaluate(f"game.co.time={left};game.me.add(9,90,300);game.me.add(9,290,300);game.me.cool=1e9;0")
    win(61);P.wait_for_selector('.clap.last',state='attached',timeout=9000);P.wait_for_timeout(300);ck('이루면 마지막 하이파이브',P.inner_text('.clap b')=='우리가 해냈어요!');P.wait_for_selector('#end',state='visible',timeout=9000);P.wait_for_timeout(500);ck('결과에 두 과일 친구가 나란히',P.evaluate("[...document.querySelectorAll('#cer>*')].filter(e=>e.className==='win'&&e.offsetWidth>50).length")==2 and not P.is_visible('#eC'))
    P.wait_for_selector('.found',timeout=5000);P.wait_for_timeout(2500);ck('새로운 발견 카드가 떠 있는 동안 선물은 기다림',P.locator('.gift').count()==0);P.click('.found .go');P.wait_for_selector('.gift',timeout=3000);ck('카드를 닫으면 선물',P.locator('.found').count()==0);P.click('.gift .alt')
    win(90);P.wait_for_selector('#end',state='visible',timeout=12000);ck('더 빨리 이루면 새 기록','남은 시간 1:' in P.inner_text('#eS') and '(새 기록!)' in P.inner_text('#eS'),P.inner_text('#eS'));P.evaluate("document.querySelectorAll('.gift,.found').forEach(e=>e.remove());showScreen('home');coopLevel='normal';openMode('coop')");P.wait_for_timeout(300);t=P.inner_text('[data-mi=melon]');ck('미션 목록에 최고 기록','2번 성공 · 최고 1:' in t and '남김' in t,t.replace('\n',' '));P.context.close()
    # 손을 든 채로 새로고침해도(방장, 친구 차례로) 든 손과 남은 시간이 그대로고, 성공은 한 번만
    for w in('방장','친구'):
        A,(B,)=room(E,'coop');A.click('#wGo');live(A);live(B);[P.evaluate("game.co.time=1e4;0") for P in(A,B)];A.evaluate("game.co.turn.left=1e4;0");A.evaluate("for(const [l,x] of [[0,40],[1,120],[2,200]]){const f=game.me.add(l,x,500-RADIUS[l]);f.age=3;f.hit=true};0");A.wait_for_timeout(300);A.evaluate("FIVE.open=30;0");A.context.add_init_script("addEventListener('DOMContentLoaded',()=>{FIVE.open=30})");A.evaluate(OPEN);[P.wait_for_selector('#fv1',state='visible',timeout=5000) for P in(A,B)];B.evaluate("fivePress(1);0");up=seen(A,"game.co.five.hit[1]!==null");k=A.evaluate("game.co.five.k");A.wait_for_timeout(700)
        R=A if w=='방장' else B;R.reload();[P.wait_for_function("game?.live&&!match.gone&&!(game.holdTo>Date.now())",timeout=20000) for P in(A,B)];was=A.evaluate("[game.co.five.k,game.co.five.ph,game.co.five.hit[1]!==null,game.co.fives]");n=A.evaluate("game.me.fs.reduce((a,f)=>a+2**f.l,0)");A.evaluate("fivePress(0);0");ok=seen(B,"game.co.fv.ph===2",5000);A.wait_for_timeout(1200)
        ck(f'하이파이브: 손을 든 채 {w}이 새로고침해도 이어져 성공'.replace('친구이','친구가'),up and was==[k,1,True,0] and ok and A.evaluate("game.co.fives")==1 and A.evaluate("game.me.fs.reduce((a,f)=>a+2**f.l,0)")>n,[was,A.evaluate("game.co.fives")]);[P.context.close() for P in(A,B)]
    ck('자바스크립트 오류 없음',not E.errs,E.errs[:3])
print('실패',pang.bad);sys.exit(pang.bad>0)
