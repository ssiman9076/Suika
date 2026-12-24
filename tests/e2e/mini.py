# 미니게임 통합 테스트. 실행: CHROME=/usr/bin/google-chrome python3 tests/e2e/mini.py [화면 저장 폴더]
import os,sys
sys.path.insert(0,os.path.dirname(os.path.abspath(__file__)))
from harness import Env
SHOT=sys.argv[1] if len(sys.argv)>1 else None
bad=0
def ck(name,ok,d=''):
    global bad;bad+=not ok;print('통과' if ok else '실패',name,'|',d,flush=True)
def shot(P,n):
    if SHOT:P.screenshot(path=f'{SHOT}/{n}.png')
def live(P):P.wait_for_function("mini&&mini.live",timeout=15000)
def end(P,t=9000):P.wait_for_selector('#end',state='visible',timeout=t)
def tap(P,x,y):
    r=P.locator('#mc').bounding_box();k=r['width']/13;P.mouse.click(r['x']+(x+.5)*k,r['y']+(y+.5)*k)
def put(P,x,y):
    P.wait_for_function("omokMine()>=0",timeout=9000);tap(P,x,y);P.click('#mGo')
BOT="mini.sims[mini.my].bot=true;0"
with Env() as E:
    q=E.page(h=844);q.goto('http://localhost:8123/');shot(q,'home')
    # 오목
    q.click('#miniMenu [data-k=omok]');shot(q,'omenu');q.click('[data-m=local]');live(q)
    for i in range(4):put(q,3+i,5);put(q,3+i,6)
    tap(q,3,5);ck('오목: 이미 둔 자리는 고를 수 없음',q.evaluate("mini.pick")==-1)
    tap(q,7,5);q.wait_for_timeout(200);shot(q,'omok');q.click('#mGo');end(q);ck('오목: 한 폰으로 둘이, 다섯 개로 승리',q.inner_text('#eT')=='1번 승리!',q.inner_text('#eS'))
    q.click('#again');live(q);ck('오목: 다음 판은 다른 사람이 먼저',q.inner_text('#mT')=='2번 차례');q.click('#mQuit')
    q.click('[data-m=ai2]');live(q)
    for i in range(3):
        q.wait_for_function("omokMine()>=0",timeout=9000);c=q.evaluate("omokBoard(mini.log).indexOf(-1)");put(q,c%13,c//13)
    q.wait_for_function("mini.log.length>=6",timeout=9000);ck('오목: 컴퓨터가 번갈아 둠',True,q.evaluate("mini.log.length"));q.click('#mQuit');q.click('#mhBack')
    # 달리기
    q.click('#miniMenu [data-k=run]');q.click('[data-m=solo]');live(q);y=[]
    q.mouse.click(200,400);q.wait_for_timeout(150);y=q.evaluate("mini.sims[0].y");ck('달리기: 누르면 점프',y>20,y)
    q.wait_for_function("mini.sims[0].y===0");r=q.locator('#rSlide').bounding_box();q.mouse.move(r['x']+30,r['y']+30);q.mouse.down();q.wait_for_timeout(700);a=q.evaluate("mini.sims[0].sliding");q.mouse.up();q.wait_for_timeout(250);b=q.evaluate("mini.sims[0].sliding||mini.sims[0].down");ck('달리기: 누르는 동안 슬라이드, 떼면 일어남',a and not b,[a,b])
    r=q.locator('#rJump').bounding_box();q.mouse.move(r['x']+30,r['y']+30);q.mouse.down();q.wait_for_timeout(120);y=q.evaluate("mini.sims[0].y");q.mouse.up();ck('달리기: 점프 단추',y>20,y)
    q.evaluate(BOT);q.wait_for_timeout(5000);shot(q,'run')
    q.evaluate("mini.sims[0].lives=1;mini.sims[0].inv=0;mini.sims[0].bot=false;mini.sims[0].hurt()");end(q);b=q.evaluate("getBest('run')");ck('달리기: 끝나면 기록 저장',b>20 and '새 기록' in q.inner_text('#eT'),f'{b}m')
    q.click('#again');live(q);q.click('#mQuit');q.click('[data-m=ai]');live(q);q.evaluate(BOT);q.wait_for_timeout(7000);shot(q,'runai')
    q.evaluate("mini.sims.slice(1).forEach(s=>{s.lives=1;s.inv=0;s.hurt()})");end(q);ck('달리기: 컴퓨터 셋을 이기면 우승',q.inner_text('#eT').startswith('최후의 1인'),q.inner_text('#ranks').replace('\n',' '));shot(q,'runend');q.click('#leave');q.click('#mhBack')
    # 탑
    q.click('#miniMenu [data-k=tower]');q.click('[data-m=solo]');live(q);q.keyboard.press('Space');q.wait_for_timeout(900);ck('탑: 누르면 떨어짐',q.evaluate("mini.sims[0].blocks.length+3-mini.sims[0].lives")==1)
    q.evaluate(BOT);q.wait_for_timeout(14000);shot(q,'tower');n=q.evaluate("mini.sims[0].top")
    q.evaluate("mini.sims[0].die()");end(q);ck('탑: 끝나면 기록 저장',q.evaluate("getBest('tower')")==n and n>2,f'{n}층');q.click('#leave');q.click('[data-m=ai]');live(q);q.evaluate("mini.sims.forEach(s=>s.t=89)");end(q);ck('탑: 컴퓨터 대결은 90초에 끝나고 순위가 나옴',q.locator('#ranks li').count()==4,q.inner_text('#eT'));q.context.close()
    # 온라인: 4명 한 방(친구3은 중계로만 연결)
    A=E.page(h=844);A.goto('http://localhost:8123/');A.click('#miniMenu [data-k=omok]');A.click('[data-m=online]');A.fill('#nick','방장');A.click('#mk');A.wait_for_selector('#inv:enabled');link=A.inner_text('#link');G=[]
    for i in range(3):
        P=E.page(h=844,block_rtc=(i==2),init=f"try{{localStorage.setItem('suika-nick','친구{i+1}')}}catch{{}};");P.goto(link);G.append(P)
        P.wait_for_function("document.querySelector('#wTitle').textContent.includes('들어왔')",timeout=25000)
    B,C,D=G;ALL=[A]+G
    ck('온라인: 친구에게도 고른 게임이 보임',all('과일 오목' in P.inner_text('#wGs') for P in G) and A.evaluate("peerLink.status(match.guests[2])")=='relay')
    shot(A,'mwait')
    for P in G:P.click('#wRdy')
    A.wait_for_function("document.querySelector('#wGo').textContent.includes('4명')",timeout=9000);A.click('#wGo')
    for P in ALL:live(P)
    ck('오목 온라인: 같은 과일을 골라도 돌이 다 다름',len(set(A.evaluate("mini.seats.map(s=>s.c)")))==4 and A.evaluate("JSON.stringify(mini.seats)")==D.evaluate("JSON.stringify(mini.seats)"))
    f=A.evaluate("mini.first");rows=[2,4,8,10]
    # 차례인 사람이 가만히 있으면 대신 둔다
    A.evaluate("mini.turnAt-=40000;0");A.wait_for_timeout(1200);logs=[P.evaluate("mini.log.length") for P in ALL];ck('오목 온라인: 30초가 지나면 대신 둠',logs==[1]*4,logs)
    for k in range(4):
        for j in range(1,5):p=(f+j)%4;put(ALL[p],3+k,rows[p])
    A.wait_for_timeout(700);logs=[P.evaluate("mini.log.join()") for P in ALL];ck('오목 온라인: 4명이 차례로 두고 판이 모두 같음',len(set(logs))==1 and len(logs[0].split(','))==17);shot(B,'omok4')
    p=(f+1)%4;put(ALL[p],7,rows[p])
    for P in ALL:end(P)
    t=[P.inner_text('#eT') for P in ALL];ck('오목 온라인: 이긴 사람만 승리',[x=='이겼어요!' for x in t]==[i==p for i in range(4)],t)
    # 달리기
    for P in ALL:P.click('#again')
    A.click('#wGs [data-g=run]')
    for P in G:P.click('#wRdy')
    A.wait_for_function("document.querySelector('#wGo').textContent.includes('4명')",timeout=9000);A.click('#wGo')
    for P in ALL:live(P)
    ck('달리기 온라인: 모두 같은 코스',len({P.evaluate("mini.sims[mini.my].obs.slice(0,4).map(o=>o.k+':'+o.x).join()") for P in ALL})==1)
    B.evaluate("mini.sims[mini.my].onAttack();0");C.wait_for_timeout(900);s=[P.evaluate("mini.sims[mini.my].seeds.length") for P in ALL];ck('달리기 온라인: 친구1의 공격이 친구2에게만',s==[0,0,1,0],s)
    for P in ALL:P.evaluate(BOT)
    A.wait_for_timeout(2500);shot(D,'run4')
    K="Object.assign(mini.sims[mini.my],{lives:1,inv:0,bot:false}).hurt()"
    D.evaluate(K);D.wait_for_timeout(1500);shot(D,'runout');ck('달리기 온라인: 탈락하면 구경',D.is_visible('#mSay') and not A.evaluate("mini.done"),D.inner_text('#mSay'))
    A.evaluate(K);A.wait_for_timeout(500);C.evaluate(K)
    for P in ALL:end(P)
    t=[P.inner_text('#eT') for P in ALL];ck('달리기 온라인: 등수',t==['3등이에요','최후의 1인! 우승이에요','2등이에요','4등이에요'],t)
    # 탑: 3명, 도중에 한 명이 나감
    for P in ALL:P.click('#again')
    A.click('#wGs [data-g=tower]')
    for P in(B,C):P.click('#wRdy')
    A.wait_for_function("document.querySelector('#wGo').textContent.includes('3명')",timeout=9000);A.click('#wGo')
    for P in(A,B,C):live(P);P.evaluate(BOT)
    ck('준비 안 한 친구는 대기실에 남음',D.evaluate("view")=='wait')
    A.evaluate("miniAttack(mini.my)");B.wait_for_timeout(700);ck('탑 온라인: 바람 공격',B.evaluate("mini.sims[mini.my].wind>0") and not C.evaluate("mini.sims[mini.my].wind>0"))
    A.wait_for_timeout(5000);shot(A,'tower3');C.click('#mQuit');A.wait_for_timeout(1200);ck('탑 온라인: 나간 친구는 빼고 계속',A.evaluate("mini.out.length")==1 and not A.evaluate("mini.done"))
    for P in(A,B):P.evaluate("mini.sims[mini.my].die()")
    for P in(A,B):end(P)
    r=[P.inner_text('#ranks').split('\n') for P in(A,B)];ck('탑 온라인: 양쪽 순위가 같음',[x.replace(' (나)','') for x in r[0]]==[x.replace(' (나)','') for x in r[1]] and '나감' in r[0],r[0])
    # 같은 방에서 다시 수박 대전
    A.click('#again');B.click('#again');A.click('#wGs [data-g=suika]');B.click('#wRdy');A.wait_for_selector('#wGo:enabled');A.click('#wGo')
    for P in(A,B):P.wait_for_function("game&&game.live",timeout=15000)
    ck('같은 방에서 수박 대전으로 돌아가기',True);A.click('#quit')
    ck('자바스크립트 오류 없음',not E.errs,E.errs[:3])
sys.exit(bad>0)
