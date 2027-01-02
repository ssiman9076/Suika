# 통합 QA: 요청서의 검증 항목을 브라우저 두 개(=두 기기)로 돌린다
import sys,time,json
import os,sys
sys.path.insert(0,os.path.dirname(os.path.abspath(__file__)))
from harness import Env,leave
R=[]
def rec(no,name,ok,detail=''):
    R.append((no,name,ok,detail));print(f"{no:>3} {'통과' if ok else '실패'} {name} | {detail}",flush=True)
AUTO="window.__t=setInterval(()=>{const m=game?.me;if(!m||game.done||!game.live)return;m.aim(aiChooseX(m,40));m.drop()},%d)"
def live(P,t=9000):P.wait_for_function("game&&game.live&&!game.done",timeout=t)
def win_match(P,who='game.op'):
    # 3판 2선승: 상대가 두 번 질 때까지 라운드를 넘긴다
    for k in range(2):
        live(P,15000);P.evaluate(who+".dead=true");P.wait_for_timeout(1300)
        if P.is_visible('#end'):break
        P.wait_for_timeout(3600)
    P.wait_for_selector('#end',state='visible',timeout=8000)
def room(E,rtc=False,code=False):
    A=E.page();A.goto('http://localhost:8123/');A.click('#mOnline');A.fill('#nick','방장');A.click('#mk');A.wait_for_selector('#inv:enabled')
    B=E.page(block_rtc=rtc)
    if code:
        B.goto('http://localhost:8123/');B.click('#mOnline');B.fill('#nick','친구');B.fill('#code',A.inner_text('#codeTxt').lower());B.click('#jn')
    else:
        B.goto(A.inner_text('#link'))
    B.wait_for_function("document.querySelector('#wTitle').textContent.includes('들어왔')",timeout=25000)
    return A,B
def go(A,B):
    A.wait_for_timeout(700)
    if B.inner_text('#wRdy')=='준비 완료':B.click('#wRdy') # 진 쪽은 복수전 신청으로 이미 준비돼 있다
    A.wait_for_selector('#wGo:enabled',timeout=8000);A.click('#wGo')
with Env() as E:
    # 1 혼자
    q=E.page();q.goto('http://localhost:8123/');q.click('#mSolo');live(q);q.evaluate(AUTO%450);q.wait_for_timeout(6000)
    n=q.evaluate("game.me.fs.length");q.evaluate("clearInterval(window.__t);game.me.dead=true");q.wait_for_timeout(1500)
    rec(1,'혼자 게임 시작하기',n>3 and q.is_visible('#end'),f'과일 {n}개 떨어뜨림, 종료 화면 표시, 최고 기록 {q.evaluate("getBest(`solo`)")}점 저장')
    # 10 다시 시작
    q.click('#again');live(q);rec(10,'게임 종료 후 다시 시작하기',q.evaluate("game.me.score===0&&game.mode==='solo'"),'한 판 더 → 새 판, 점수 0에서 시작');leave(q,'#quit')
    # 2 AI 세 난이도
    res=[]
    for lv in range(3):
        q.click('#mAi');q.click(f'[data-lv="{lv}"]');q.click(f'#charList [data-c="{lv}"]');q.click('#cGo');live(q);q.evaluate(AUTO%600);q.wait_for_timeout(5000)
        ops=q.evaluate("game.op.fs.length");q.evaluate("clearInterval(window.__t)");win_match(q);res.append((ops,q.inner_text('#eT'),q.evaluate('series.wins')));q.click('#leave')
    rec(2,'AI와 대전하기',all(o>=1 and t=='이겼어요!' and w==[2,0] for o,t,w in res),f'세 난이도 모두 과일 친구 고르기 → 컴퓨터가 두고 → 3판 2선승 2:0 승리 화면 {res}')
    # 3 같은 기기 2인
    q.evaluate("const d=Board.prototype.drop;Board.prototype.drop=function(){const r=d.call(this);if(r)this.seenN=(this.seenN||0)+1;return r};0")
    q.click('#mLocal');q.click('#charList [data-c="0"]');q.click('#cGo');q.click('#charList [data-c="3"]');q.click('#cGo');live(q)
    for i in range(6):
        for a in ('#a1','#a2'):
            b=q.locator(a).bounding_box();q.mouse.click(b['x']+b['width']*(.2+.1*i),b['y']+b['height']*.5)
        q.wait_for_timeout(560)
    q.evaluate("game.me.add(6,120,game.me.H-60);game.me.add(6,190,game.me.H-60)");q.wait_for_timeout(800)
    got=q.evaluate("[game.me.seenN,game.op.seenN,game.op.pend+game.op.fs.filter(f=>f.l===11).length]")
    ch=q.evaluate("[game.me.ch,game.op.ch]");win_match(q);rec(3,'같은 기기에서 2인 대전하기',got[0]==6 and got[1]==6 and got[2]>0 and ch==[0,3] and '최종 승리' in q.inner_text('#eT'),f'두 사람이 과일 친구 {ch}를 고름, 아래 판 6번 중 {got[0]}번, 위 판 6번 중 {got[1]}번 떨어짐, 아래→위 수박씨 {got[2]}개, 결과 "{q.inner_text("#eT")}"');q.click('#leave')
    q.context.close()
    # 4,5 초대 링크로 두 기기 대전
    A,B=room(E);rec(5,'초대 링크로 입장하기',True,'링크를 연 쪽이 로그인 없이 자동 입장')
    go(A,B);live(A);live(B)
    for P in(A,B):P.evaluate(AUTO%800)
    A.wait_for_timeout(8000);s=[A.evaluate("[game.me.score,game.rs]"),B.evaluate("[game.me.score,game.rs]")]
    rec(4,'두 기기에서 온라인 대전하기(직접 연결)',abs(s[0][0]-s[1][1])<=60 and abs(s[1][0]-s[0][1])<=60,f'방장 {s[0][0]}점(친구 화면엔 {s[1][1]}), 친구 {s[1][0]}점(방장 화면엔 {s[0][1]}), 0.1초 단위 갱신이라 차이는 진행 중 지연')
    # 11 동시에 아이템과 공격
    A.evaluate("clearInterval(window.__t)");B.evaluate("clearInterval(window.__t)");A.wait_for_timeout(500)
    for P in(A,B):P.evaluate("game.me.pend=0;game.me.items=[3,4,5];game.me.fog=game.me.ice=0;window.__s0=game.me.sent;window.__r0=game.ra;0")
    for P in(A,B):P.evaluate("game.me.use(0);game.me.use(0);game.me.use(0);game.me.sent+=5;game.me.onAtk(5);0")
    A.wait_for_timeout(600)
    eff=[A.evaluate("[game.me.fog>0,game.me.ice>0,game.me.next]"),B.evaluate("[game.me.fog>0,game.me.ice>0,game.me.next]")]
    # 두 판을 멈춰 새 공격이 안 생기게 한 뒤, 이번 판 전체의 '보낸 총량 = 받은 총량'을 비교한다
    for P in(A,B):P.evaluate("game.me.step=()=>{};0")
    A.wait_for_timeout(1500)
    sa=A.evaluate("game.me.sent");sb=B.evaluate("game.me.sent");ra=A.evaluate("game.ra");rb=B.evaluate("game.ra")
    rec(11,'아이템과 공격이 동시에 발생하기',ra==sb and rb==sa and eff[0]==eff[1]==[True,True,6],f'같은 순간 서로 안개·얼음·거대사과와 수박씨 5개 → 이번 판 전체 방장 보냄 {sa}/친구 받음 {rb}, 친구 보냄 {sb}/방장 받음 {ra}, 방해 효과 양쪽 적용 {eff[0]==eff[1]}')
    # 9 연속 여러 판
    recs=[]
    for k in range(3):
        for r in range(2):
            live(A,15000);live(B,15000);B.evaluate("game.me.dead=true");A.wait_for_function("game.done",timeout=12000);B.wait_for_function("game.done",timeout=12000);A.wait_for_timeout(1300)
            if A.is_visible('#end'):break
            A.wait_for_timeout(3600)
        A.wait_for_selector('#end',state='visible',timeout=8000);B.wait_for_selector('#end',state='visible',timeout=8000)
        recs.append((A.inner_text('#eT'),B.inner_text('#eT'),A.evaluate('series.wins')))
        A.wait_for_timeout(500);A.click('#toRoom');B.click('#toRoom');go(A,B);live(A);live(B)
    fr=A.evaluate("friendOf(foeNow())?.r||[0,0,0]")
    rec(9,'게임을 연속으로 여러 판 플레이하기',all(a=='이겼어요!' and b=='아쉽게 졌어요' and w==[2,0] for a,b,w in recs) and fr[0]>=3,f'3판 2선승 경기를 세 번 연속: {recs}, 방장 쪽 전적 {fr}')
    # 8 끊겼다 복구
    B.context.set_offline(True);B.evaluate("dispatchEvent(new Event('offline'));[...peerLink.conns].forEach(c=>c.close())");A.wait_for_timeout(4000)
    mid=[A.is_visible('#netMsg'),A.evaluate("document.querySelector('#net').className")]
    B.context.set_offline(False);B.evaluate("dispatchEvent(new Event('online'))");A.wait_for_timeout(7000)
    after=[A.evaluate("peerLink.status(match.guest)"),A.evaluate("game.done"),B.evaluate("game.done")]
    rec(8,'인터넷 연결이 끊겼다가 복구되기',mid[0] and after[0]=='direct' and not after[1] and not after[2],f'끊긴 동안 안내 표시 {mid}, 복구 후 연결 {after[0]}, 게임 계속 진행')
    # 7 상대가 나가기
    leave(B,'#quit');A.wait_for_timeout(2500);rec(7,'상대방이 중간에 나가기',A.inner_text('#eT')=='상대가 나가서 끝났어요' and '부전승' in A.inner_text('#eS'),'방장 화면: '+A.inner_text('#eS'))
    A.context.close();B.context.close()
    # 13 친구도 과일 친구를 고르고 준비해야 시작
    A,B=room(E)
    A.click('#wCh [data-c="1"]');B.click('#wCh [data-c="2"]');A.wait_for_timeout(1200)
    before=[A.is_disabled('#wGo'),A.inner_text('#wGo'),A.inner_text('#n1')]
    A.evaluate("hostStart()");A.wait_for_timeout(800);started_early=A.evaluate("!!(game&&game.live)")
    B.click('#wRdy');A.wait_for_selector('#wGo:enabled',timeout=8000);after=A.inner_text('#r1')
    A.click('#wGo');live(A);live(B);chs=[A.evaluate('series.chars'),B.evaluate('series.chars')]
    for k in range(2):
        live(A,15000);live(B,15000);B.evaluate("game.me.dead=true");A.wait_for_timeout(1300)
        if A.is_visible('#end'):break
        A.wait_for_timeout(3600)
    A.wait_for_selector('#end',state='visible',timeout=8000);B.wait_for_selector('#end',state='visible',timeout=8000)
    A.click('#toRoom');B.click('#toRoom');A.wait_for_timeout(1200)
    again=[A.evaluate('view'),B.evaluate('view'),A.is_disabled('#wGo'),B.inner_text('#wRdy')]
    rec(13,'친구가 과일을 고르고 준비해야 시작',before[0] and not started_early and after=='준비 완료' and chs==[[1,2],[2,1]] and again==['wait','wait',True,'준비 완료'],
        f'준비 전 시작 버튼 잠김 {before}, 억지로 시작해도 안 됨 {not started_early}, 준비 뒤 "{after}" → 시작, 과일 친구 방장 {chs[0]} / 친구 {chs[1]}, 경기 뒤 둘 다 대기실·다시 준비 필요 {again}')
    A.context.close();B.context.close()
    # 12 온라인 3판 2선승, 필살기, 라운드 이벤트
    A,B=room(E);go(A,B);live(A);live(B)
    A.evaluate("game.me.ch=1;game.me.sp=100;game.me.useSpecial()");B.wait_for_timeout(1200);got=B.evaluate("game.me.pend")
    evs=[]
    for k,who in enumerate([B,A,B]):
        live(A,15000);live(B,15000);evs.append((A.evaluate('game.me.event'),B.evaluate('game.me.event')))
        who.evaluate("game.me.dead=true");A.wait_for_function("game.done",timeout=12000);B.wait_for_function("game.done",timeout=12000);A.wait_for_timeout(1300)
        if k<2:A.wait_for_timeout(3600)
    A.wait_for_selector('#end',state='visible',timeout=8000)
    rec(12,'온라인 3판 2선승과 필살기',got==7 and all(a==b for a,b in evs) and A.evaluate('series.wins')==[2,1] and B.evaluate('series.wins')==[1,2],f'방장 필살기 → 친구가 수박씨 {got}개 받음, 라운드별 이벤트 양쪽 같음 {evs}, 최종 방장 {A.evaluate("series.wins")} / 친구 {B.evaluate("series.wins")}')
    A.context.close();B.context.close()
    # 6 방 코드로 입장 + 중계
    A,B=room(E,rtc=True,code=True);go(A,B);live(A);live(B);B.evaluate("game.me.score=30");A.wait_for_timeout(1500)
    st=A.evaluate("peerLink.status(match.guest)")
    rec(6,'방 코드로 입장하기(직접 연결 막힘 → 중계)',st=='relay' and A.evaluate('game.rs')==30,f'소문자로 입력한 코드도 입장, 연결 방식 {st}, 상대 점수 전달 {A.evaluate("game.rs")}')
    A.context.close();B.context.close()
    print('ERR',E.errs)
print(f"\n{sum(1 for r in R if r[2])}/{len(R)} 통과")
sys.exit(0 if all(r[2] for r in R) else 1)
