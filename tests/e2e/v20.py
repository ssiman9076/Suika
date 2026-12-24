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
    N.evaluate("game.me.merges+=7;0");N.wait_for_timeout(700);v=N.evaluate("[tugNow(),game.done]");ck('당기면 밧줄이 온다',.3<v[0]<1 and not v[1],v)
    N.evaluate("game.me.merges+=BALANCE.tug+6;0");N.wait_for_selector('#roundBox .card',timeout=4000);ck('끝까지 당기면 라운드 승리','줄다리기' in N.inner_text('#roundBox') and N.evaluate("series.wins[0]")==1)
    N.evaluate("showScreen('home');startGame('solo',{names:['나','최고']});0");live(N);ck('혼자 하기에는 줄다리기가 없음',not N.evaluate("tugOn()") and not N.is_visible('#rope'))
    # 온라인 줄다리기: 방장이 판정하고 친구도 같은 결과를 본다
    A,B=meet(E);start(A,B)
    B.evaluate("game.me.merges+=5;0");A.wait_for_timeout(900);v=[P.evaluate("tugNow()") for P in(A,B)];ck('두 폰의 밧줄 위치가 반대로 같음',abs(v[0]+v[1])<.1 and v[1]>.2,v)
    B.evaluate("game.me.merges+=40;0");B.wait_for_function("series.wins[0]===1",timeout=5000);A.wait_for_function("series.wins[1]===1",timeout=5000);B.wait_for_selector('#roundBox .card');ck('친구가 당겨서 이기면 양쪽이 같음','줄다리기' in A.inner_text('#roundBox') and '줄다리기' in B.inner_text('#roundBox'))
    # 친구 새로고침
    live(A);code=A.evaluate("peerLink.code");B.reload();ck('친구: 돌아가기 버튼',B.is_visible('#rejoin') and code in B.inner_text('#rejoin'))
    A.wait_for_function("document.querySelector('#end:not([hidden])')",timeout=9000);A.click('#again')
    B.click('#rejoin');B.wait_for_function(IN,timeout=30000);A.wait_for_function(IN,timeout=30000);start(A,B);ck('친구가 돌아와 다시 대전함',True)
    # 방장 새로고침
    A.reload();ck('방장: 돌아가기 버튼',code in A.inner_text('#rejoin'));B.wait_for_timeout(2500)
    A.click('#rejoin');A.wait_for_function("peerLink.code",timeout=45000);ck('같은 코드로 다시 엶',A.evaluate("peerLink.code")==code,A.evaluate("peerLink.code"))
    B.wait_for_selector('#leave',timeout=9000);B.click('#leave');B.wait_for_timeout(500);print('나간 뒤 화면',B.evaluate('view'))
    B.click('#rejoin' if B.is_visible('#rejoin') else '#rejoin2');B.wait_for_function(IN,timeout=40000);A.wait_for_function(IN,timeout=40000);start(A,B);ck('방장이 돌아와 다시 대전함',True)
    A.evaluate("showScreen('wait')");B.context.close();A.click('#wBack');A.click('#lBack');ck('스스로 나간 방은 다시 권하지 않음',not A.is_visible('#rejoin'))
    ck('자바스크립트 오류 없음',not E.errs,E.errs[:3])
sys.exit(bad>0)
