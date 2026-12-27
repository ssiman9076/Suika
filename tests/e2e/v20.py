# 과일 줄다리기, 방으로 돌아가기, 처음 온 사람 화면. 실행: CHROME=... python3 tests/e2e/v20.py
import os,sys
sys.path.insert(0,os.path.dirname(os.path.abspath(__file__)))
from harness import Env
bad=0
def ck(name,ok,d=''):
    global bad;bad+=not ok;print('통과' if ok else '실패',name,'|',d,flush=True)
U='http://localhost:8123/'
IN="document.querySelector('#wTitle').textContent.includes('들어왔')"
def live(P):P.wait_for_function("game&&game.live&&!game.done",timeout=20000)
def meet(E,**k):
    A=E.page(**k);A.goto(U);A.click('#mOnline');A.click('#mk');A.wait_for_selector('#inv:enabled',timeout=15000)
    B=E.page(**k);B.goto(A.inner_text('#link'));B.wait_for_function(IN,timeout=30000);A.wait_for_function(IN,timeout=30000);return A,B
def start(A,B):
    B.click('#wRdy');A.wait_for_selector('#wGo:enabled',timeout=9000);A.click('#wGo');live(A);live(B)
with Env() as E:
    N=E.page(init='/*tut*/');N.goto(U)
    ck('처음에는 대전 네 가지만 보임',N.is_visible('#mAi') and not N.is_visible('#qDex') and not N.is_visible('#miniMenu'))
    N.click('#more');ck('더 보기를 누르면 모두 보임',N.is_visible('#qDex') and N.is_visible('#miniMenu'))
    N.reload();ck('다음에도 모두 보임',N.is_visible('#qDex'))
    N.click('#mSolo');ck('첫 놀이 방법은 4장',N.locator('#tutSteps>div').count()==4)
    # 컴퓨터전 줄다리기
    N.click('#tutOk');N.evaluate("showScreen('home');newSeries([3,1]);startGame('ai',{names:['나','컴'],lv:LEVELS[1]});0");live(N)
    N.evaluate("game.me.score+=200;0");N.wait_for_timeout(700);v=N.evaluate("[tugNow(),game.done]");ck('당기면 밧줄이 온다',.3<v[0]<1 and not v[1],v)
    N.evaluate("game.me.score+=BALANCE.tug+6;0");N.wait_for_selector('#roundBox .card',timeout=4000);ck('끝까지 당기면 라운드 승리','줄다리기' in N.inner_text('#roundBox') and N.evaluate("series.wins[0]")==1)
    N.evaluate("showScreen('home');startGame('solo',{names:['나','최고']});0");live(N);ck('혼자 하기에는 줄다리기가 없음',not N.evaluate("tugOn()") and not N.is_visible('#rope'))
    # 온라인 줄다리기: 방장이 판정하고 친구도 같은 결과를 본다
    A,B=meet(E);start(A,B)
    B.evaluate("game.me.score+=150;0");A.wait_for_timeout(900);v=[P.evaluate("tugNow()") for P in(A,B)];ck('두 폰의 밧줄 위치가 반대로 같음',abs(v[0]+v[1])<.1 and v[1]>.2,v)
    B.evaluate("game.me.score+=500;0");B.wait_for_function("series.wins[0]===1",timeout=5000);A.wait_for_function("series.wins[1]===1",timeout=5000);B.wait_for_selector('#roundBox .card');ck('친구가 당겨서 이기면 양쪽이 같음','줄다리기' in A.inner_text('#roundBox') and '줄다리기' in B.inner_text('#roundBox'))
    # 이어하기: 2라운드 중에 새로고침해도 같은 판에서 이어진다
    S="({s:game.me.score,n:game.me.fs.length,p:game.me.picks,c:game.me.cur,r:match.round,w:series.wins.join()})"
    GO="game&&game.live&&!game.done&&!match.gone&&!(game.holdTo>Date.now())"
    def fill(P,k):P.evaluate(f"for(const[l,x]of[[6,60],[5,150],[7,250],[3,330]])game.me.add(l,x,300);game.me.score+={k};0")
    live(A);live(B);fill(A,70);fill(B,30);A.wait_for_timeout(1800);code=A.evaluate("peerLink.code")
    for who,P,Q in(('친구',B,A),('방장',A,B),('친구(한 번 더)',B,A)):
        a=P.evaluate(S);o=Q.evaluate(S);P.reload();Q.wait_for_function("!!match.gone",timeout=15000);Q.wait_for_timeout(600);t0=Q.evaluate("game.me.t");Q.wait_for_timeout(1500)
        ck(who+' 새로고침: 남은 사람은 멈춰서 기다림',Q.evaluate("game.me.t")==t0 and Q.is_visible('#netMsg') and not Q.evaluate("game.done"),Q.inner_text('#netMsg'))
        P.wait_for_function(GO,timeout=45000);Q.wait_for_function(GO,timeout=30000);b=P.evaluate(S);q=Q.evaluate(S)
        ck(who+': 같은 판에서 이어짐',abs(a['s']-b['s'])<40 and abs(a['n']-b['n'])<=2 and a['r']==b['r'] and a['w']==b['w'] and b['p']-a['p'] in(0,1),(a,b))
        s0=P.evaluate("game.me.sent");P.evaluate("game.me.sent+=3;game.me.onAtk(3);0");Q.wait_for_timeout(1200);ck(who+': 이어진 뒤 공격이 전달됨',Q.evaluate("game.ra")==s0+3,(Q.evaluate("game.ra"),s0+3))
        v=[X.evaluate("tugNow()") for X in(P,Q)];ck(who+': 밧줄과 점수가 양쪽에서 맞음',abs(v[0]+v[1])<.1 and (v[0]>0)==(P.evaluate("game.me.score>game.rs")),v)
    # 끝까지 진행되고 두 폰의 결과가 같은지
    B.evaluate("game.me.score+=900;0");A.wait_for_selector('#end:not([hidden])',timeout=9000);B.wait_for_selector('#end:not([hidden])',timeout=9000);ck('이어한 판의 결과가 양쪽에서 같음','이겼' in B.inner_text('#eT') and '졌' in A.inner_text('#eT'))
    A.click('#again');B.click('#again');start(A,B)
    # 둘 다 새로고침
    fill(A,50);A.wait_for_timeout(900);A.reload();B.wait_for_timeout(300);B.reload();A.wait_for_function(GO,timeout=60000);B.wait_for_function(GO,timeout=60000);ck('둘 다 새로고침해도 이어짐',A.evaluate("match.round")==B.evaluate("match.round"))
    # 스스로 나가면 바로 끝난다
    B.click('#quit');A.wait_for_selector('#end:not([hidden])',timeout=9000);ck('나가기를 누르면 바로 끝나고 이어하기는 안 나옴','나갔' in A.inner_text('#eS') and B.evaluate("lastPlay(lastRoom()?.code)")is None)
    B.context.close();A.click('#again');A.click('#wBack');A.click('#lBack');ck('스스로 나간 방은 다시 권하지 않음',not A.is_visible('#rejoin'))
    # 랜덤으로 고르기
    A.click('#mAi');A.click('[data-lv="0"]');A.click('.rnd[data-r=charList]');A.wait_for_timeout(1900);c=A.evaluate("[...$('charList').children].findIndex(b=>b.getAttribute('aria-pressed')==='true')");A.click('#cGo');live(A);ck('랜덤: 뽑힌 친구로 시작',A.evaluate("game.me.ch")==c>=0,c)
    A.evaluate("showScreen('lobby')");A.click('.rnd[data-r=myCh]');A.wait_for_timeout(1900);r=A.evaluate("[randCh,myChar,[...$('myCh').children].findIndex(b=>b.getAttribute('aria-pressed')==='true')]");A.click('#myCh [data-c="2"]');ck('랜덤: 로비에서 뽑고, 직접 고르면 꺼짐',r[0] and r[1]==r[2] and A.evaluate("!randCh&&myChar===2"),r)
    # 앱이 강제로 꺼져 '나간다'는 신호를 못 보낸 경우, 직접 연결이 안 되어 중계로 하는 경우, 초대 링크로 다시 연 경우
    KILL="addEventListener('pagehide',e=>e.stopImmediatePropagation(),true);"
    for name,k in(('강제 종료',dict(init=KILL)),('중계 연결',dict(block_rtc=True)),('중계+강제 종료',dict(block_rtc=True,init=KILL))):
        A.context.close() if name=='강제 종료' else None
        X,Y=meet(E,**k);start(X,Y);fill(X,60);fill(Y,20);X.wait_for_timeout(1500);link='http://localhost:8123/?room='+X.evaluate("peerLink.code")
        for who,P,Q in(('친구',Y,X),('방장',X,Y)):
            a=P.evaluate(S);P.goto(link);P.wait_for_function(GO,timeout=60000);Q.wait_for_function(GO,timeout=60000);b=P.evaluate(S);s0=P.evaluate("game.me.sent");P.evaluate("game.me.sent+=2;game.me.onAtk(2);0");Q.wait_for_timeout(1500)
            ck(f'{name}: {who}이 링크로 다시 열어도 이어짐',abs(a['s']-b['s'])<40 and a['r']==b['r'] and Q.evaluate("game.ra")==s0+2,(a,b))
        X.context.close();Y.context.close()
    ck('자바스크립트 오류 없음',not E.errs,E.errs[:3])
sys.exit(bad>0)
