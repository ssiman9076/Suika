# 최대 4명 대전 통합 테스트: 브라우저 5개(=5대). 실행: CHROME=/usr/bin/google-chrome python3 tests/e2e/party.py [화면 저장 폴더]
import os,sys
sys.path.insert(0,os.path.dirname(os.path.abspath(__file__)))
from harness import Env,leave
SHOT=sys.argv[1] if len(sys.argv)>1 else None
bad=0
def ck(name,ok,d=''):
    global bad;bad+=not ok;print('통과' if ok else '실패',name,'|',d,flush=True)
def shot(P,n):
    if SHOT:P.screenshot(path=f'{SHOT}/{n}.png')
def live(P):P.wait_for_function("game&&game.live&&!game.done",timeout=15000)
HOLD="game.me.fs.forEach(f=>game.me.remove(f));game.me.fs=[];0"
with Env() as E:
    A=E.page(h=844);A.goto('http://localhost:8123/');A.click('#mOnline');A.fill('#nick','방장');A.click('#mk');A.wait_for_selector('#inv:enabled')
    link=A.inner_text('#link');G=[]
    # 세 번째 친구는 직접 연결을 막아 중계로만 들어오게 한다
    for i in range(3):
        P=E.page(h=844,block_rtc=(i==2),init=f"try{{localStorage.setItem('suika-nick','친구{i+1}')}}catch{{}};");P.goto(link);G.append(P)
        P.wait_for_function("document.querySelector('#wTitle').textContent.includes('들어왔')",timeout=25000)
        P.click(f'#wCh [data-c="{i+1}"]')
    B,C,D=G;A.wait_for_timeout(1500)
    ck('방에 4명이 모임',A.inner_text('#wTitle')=='친구 3명이 들어왔어요' and all(P.inner_text('#n3')!='빈자리' for P in G),A.inner_text('#wTitle')+' · 친구3 연결 '+A.evaluate("peerLink.status(match.guests[2])"))
    X=E.page();X.goto(link);X.wait_for_function("document.querySelector('#lState').textContent.includes('꽉')",timeout=20000);ck('다섯 번째는 못 들어옴',True,X.inner_text('#lState'));X.context.close()
    B.click('#wRdy');A.wait_for_selector('#wGo:enabled');ck('한 명만 준비해도(총 2명) 시작 가능',True,A.inner_text('#wGo')+' / '+A.inner_text('#wSub'))
    shot(A,'wait')
    # 2명으로 시작: 나머지는 대기실에서 기다린다
    A.click('#wGo');live(A);live(B);C.wait_for_timeout(500)
    ck('준비한 2명만 1대1로 시작, 나머지는 대기',A.evaluate("!game.party")and B.evaluate("!game.party") and C.evaluate("view")=='wait' and D.evaluate("view")=='wait',C.inner_text('#wSub'))
    for k in range(2):
        live(A);live(B);B.evaluate("game.me.dead=true");A.wait_for_timeout(1300)
        if A.is_visible('#end'):break
        A.wait_for_timeout(3600)
    A.wait_for_selector('#end',state='visible');B.wait_for_selector('#end',state='visible');A.click('#toRoom');B.click('#toRoom')
    # 4명으로 시작
    for P in G:P.click('#wRdy')
    A.wait_for_function("document.querySelector('#wGo').textContent.includes('4명')",timeout=9000);A.click('#wGo')
    A.wait_for_timeout(900);shot(A,'intro')
    for P in [A]+G:live(P)
    n=[P.evaluate("game.party.map(o=>o.n).join()") for P in [A]+G]
    ck('4명 대전 시작, 자리 순서대로 상대가 놓임',n==['친구1,친구2,친구3','친구2,친구3,방장','친구3,방장,친구1','방장,친구1,친구2'],n)
    # 차례로 공격: 방장 공격 3번 → 친구1, 2, 3 / 친구1 공격 3번 → 친구2, 친구3, 방장
    for P in(A,B):
        for k in(1,2,3):P.evaluate(f"game.me.onAtk({k});0");P.wait_for_timeout(150)
    A.wait_for_timeout(1500)
    r=[P.evaluate("game.me.pend+game.me.fs.filter(f=>f.l===SEED).length") for P in [A]+G]
    ck('공격이 차례로 다음 사람에게 감',r==[3,1,3,5],f'받은 씨앗 방장 {r[0]}(기대 3), 친구1 {r[1]}(1), 친구2 {r[2]}(3), 친구3 {r[3]}(5)')
    # 방해와 필살기: 친구2 → 친구3(친구끼리, 방장을 거쳐 전달)
    C.evaluate("game.me.onSend(3);0");D.wait_for_timeout(900)
    f=[P.evaluate("game.me.fog>0") for P in [A]+G];ck('친구끼리 방해도 한 명에게만',f==[False,False,False,True],f)
    for P in [A]+G:P.evaluate("window.__t=setInterval(()=>{const m=game?.me;if(!m||game.done)return;m.aim(aiChooseX(m,40));m.drop()},700)")
    A.wait_for_timeout(6000)
    for P in [A]+G:P.evaluate("clearInterval(window.__t)")
    # 네 화면을 차례로 읽는 사이에도 과일이 합쳐질 수 있어, 멈춘 뒤 4초 안에 같아지는지 본다
    for _ in range(20):
        A.wait_for_timeout(200);sc=[[P.evaluate("game.me.score")]+P.evaluate("game.party.map(o=>o.s)") for P in [A]+G];s=[x[0] for x in sc];same=all(sc[i]==s[i:]+s[:i] for i in range(4))
        if same:break
    ck('모두의 점수가 서로 같게 보임',same,sc)
    shot(A,'play')
    # 친구1 탈락 → 구경, 나머지는 계속
    B.evaluate("game.me.dead=true");B.wait_for_timeout(2500);shot(B,'watch')
    ck('탈락하면 구경 화면, 게임은 계속',B.is_visible('#watch') and not A.evaluate("game.done") and A.evaluate("game.out.length")==1,B.inner_text('#watch b'))
    B.locator('#rivals button').nth(2).click();B.wait_for_timeout(400);ck('칸을 눌러 다른 사람 구경','방장' in B.inner_text('#watch b'),B.inner_text('#watch b'))
    t=[]
    for k in range(3):A.evaluate("game.me.onAtk(1);0");t.append(A.evaluate("game.tgt.n"));A.wait_for_timeout(120)
    ck('탈락한 사람은 건너뛰고 공격','친구1' not in t and len(set(t))==2,t)
    # 방장이 탈락해도 나머지끼리 이어진다
    A.evaluate("game.me.dead=true");A.wait_for_timeout(1500);C.evaluate("game.me.onAtk(2);0");C.wait_for_timeout(800)
    ck('방장이 탈락해도 게임이 이어짐',not C.evaluate("game.done") and not D.evaluate("game.done") and C.evaluate("game.tgt.n")=='친구3')
    D.evaluate("game.me.dead=true")
    for P in [A]+G:P.wait_for_selector('#end',state='visible',timeout=9000)
    e=[P.inner_text('#eT') for P in [A]+G];rk=[[x.split('\n') for x in [P.inner_text('#ranks')]] for P in [A,C]]
    ck('최후의 1인과 등수',e==['3등이에요','4등이에요','최후의 1인! 우승이에요','2등이에요'],e);shot(C,'end')
    # 다시 3명으로: 게임 중 한 명이 나가면 탈락 처리
    for P in [A]+G:P.click('#toRoom')
    for P in(B,C):P.click('#wRdy')
    A.wait_for_function("document.querySelector('#wGo').textContent.includes('3명')",timeout=9000);A.click('#wGo')
    for P in(A,B,C):live(P)
    leave(B,'#quit');A.wait_for_timeout(1500)
    ck('게임 중 나간 친구는 탈락, 나머지는 계속',A.evaluate("game.out.length")==1 and not A.evaluate("game.done"),A.evaluate("game.party.map(o=>o.n+(game.out.includes(o.id)?' 탈락':'')).join()"))
    leave(A,'#quit');C.wait_for_selector('#end',state='visible',timeout=9000);ck('방장까지 스스로 나가면 남은 한 명이 이김(방을 이어받아 판정)','끝까지 살아남았' in C.inner_text('#eS'),C.inner_text('#eT')+' / '+C.inner_text('#eS'))
    ck('자바스크립트 오류 없음',not E.errs,E.errs[:3])
sys.exit(bad>0)
