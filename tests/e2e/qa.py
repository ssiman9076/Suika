# 통합 QA: 요청서의 검증 항목을 브라우저 두 개(=두 기기)로 돌린다
import sys,time,json
import os,sys
sys.path.insert(0,os.path.dirname(os.path.abspath(__file__)))
from harness import Env
R=[]
def rec(no,name,ok,detail=''):
    R.append((no,name,ok,detail));print(f"{no:>3} {'통과' if ok else '실패'} {name} | {detail}",flush=True)
AUTO="window.__t=setInterval(()=>{const m=game?.me;if(!m||game.done||!game.live)return;m.aim(aiChooseX(m,40));m.drop()},%d)"
def live(P,t=9000):P.wait_for_function("game&&game.live",timeout=t)
def room(E,rtc=False,code=False):
    A=E.page();A.goto('http://localhost:8123/');A.click('#mOnline');A.fill('#nick','방장');A.click('#mk');A.wait_for_selector('#inv:enabled')
    B=E.page(block_rtc=rtc)
    if code:
        B.goto('http://localhost:8123/');B.click('#mOnline');B.fill('#nick','친구');B.fill('#code',A.inner_text('#codeTxt').lower());B.click('#jn')
    else:
        B.goto(A.inner_text('#link'))
    B.wait_for_function("document.querySelector('#wTitle').textContent.includes('준비')",timeout=25000)
    return A,B
with Env() as E:
    # 1 혼자
    q=E.page();q.goto('http://localhost:8123/');q.click('#mSolo');live(q);q.evaluate(AUTO%450);q.wait_for_timeout(6000)
    n=q.evaluate("game.me.fs.length");q.evaluate("clearInterval(window.__t);game.me.dead=true");q.wait_for_timeout(1500)
    rec(1,'혼자 게임 시작하기',n>3 and q.is_visible('#end'),f'과일 {n}개 떨어뜨림, 종료 화면 표시, 최고 기록 {q.evaluate("getBest(`solo`)")}점 저장')
    # 10 다시 시작
    q.click('#again');live(q);rec(10,'게임 종료 후 다시 시작하기',q.evaluate("game.me.score===0&&game.mode==='solo'"),'한 판 더 → 새 판, 점수 0에서 시작');q.click('#quit')
    # 2 AI 세 난이도
    res=[]
    for lv in range(3):
        q.click('#mAi');q.click(f'[data-lv="{lv}"]');live(q);q.evaluate(AUTO%600);q.wait_for_timeout(5000)
        ops=q.evaluate("game.op.fs.length");q.evaluate("game.op.dead=true");q.wait_for_timeout(1500);res.append((ops,q.inner_text('#eT')));q.evaluate("clearInterval(window.__t)");q.click('#leave')
    rec(2,'AI와 대전하기',all(o>=1 and t=='이겼어요!' for o,t in res),f'세 난이도 모두 컴퓨터가 과일을 떨어뜨리고 승패 화면이 나옴 {res}')
    # 3 같은 기기 2인
    q.evaluate("const d=Board.prototype.drop;Board.prototype.drop=function(){const r=d.call(this);if(r)this.drops=(this.drops||0)+1;return r};0")
    q.click('#mLocal');live(q)
    for i in range(6):
        for a in ('#a1','#a2'):
            b=q.locator(a).bounding_box();q.mouse.click(b['x']+b['width']*(.2+.1*i),b['y']+b['height']*.5)
        q.wait_for_timeout(560)
    q.evaluate("game.me.add(6,120,game.me.H-60);game.me.add(6,190,game.me.H-60)");q.wait_for_timeout(800)
    got=q.evaluate("[game.me.drops,game.op.drops,game.op.pend+game.op.fs.filter(f=>f.l===11).length]")
    q.evaluate("game.op.dead=true");q.wait_for_timeout(1200);rec(3,'같은 기기에서 2인 대전하기',got[0]==6 and got[1]==6 and got[2]>0 and '승리' in q.inner_text('#eT'),f'아래 판 6번 중 {got[0]}번, 위 판 6번 중 {got[1]}번 떨어짐, 아래→위 수박씨 {got[2]}개, 결과 "{q.inner_text("#eT")}"');q.click('#leave')
    q.context.close()
    # 4,5 초대 링크로 두 기기 대전
    A,B=room(E);rec(5,'초대 링크로 입장하기',True,'링크를 연 쪽이 로그인 없이 자동 입장')
    A.click('#wGo');live(A);live(B)
    for P in(A,B):P.evaluate(AUTO%800)
    A.wait_for_timeout(8000);s=[A.evaluate("[game.me.score,game.rs]"),B.evaluate("[game.me.score,game.rs]")]
    rec(4,'두 기기에서 온라인 대전하기(직접 연결)',abs(s[0][0]-s[1][1])<=60 and abs(s[1][0]-s[0][1])<=60,f'방장 {s[0][0]}점(친구 화면엔 {s[1][1]}), 친구 {s[1][0]}점(방장 화면엔 {s[0][1]}), 0.1초 단위 갱신이라 차이는 진행 중 지연')
    # 11 동시에 아이템과 공격
    A.evaluate("clearInterval(window.__t)");B.evaluate("clearInterval(window.__t)");A.wait_for_timeout(500)
    for P in(A,B):P.evaluate("game.me.pend=0;game.me.items=[3,4,5];game.me.fog=game.me.ice=0;window.__s0=game.me.sent;window.__r0=game.ra;0")
    for P in(A,B):P.evaluate("game.me.use(0);game.me.use(0);game.me.use(0);game.me.sent+=5;game.me.onAtk(5);0")
    A.wait_for_timeout(1500)
    sa=A.evaluate("game.me.sent-__s0");sb=B.evaluate("game.me.sent-__s0")
    ra=A.evaluate("[game.ra-__r0,game.me.fog>0,game.me.ice>0,game.me.next]");rb=B.evaluate("[game.ra-__r0,game.me.fog>0,game.me.ice>0,game.me.next]")
    rec(11,'아이템과 공격이 동시에 발생하기',ra[0]==sb and rb[0]==sa and ra[1:]==rb[1:]==[True,True,6],f'같은 순간 서로 안개·얼음·거대사과와 수박씨 → 방장 보냄 {sa}/친구 받음 {rb[0]}, 친구 보냄 {sb}/방장 받음 {ra[0]}, 방해 효과 양쪽 적용')
    # 9 연속 여러 판
    recs=[]
    for k in range(3):
        B.evaluate("game.me.dead=true");A.wait_for_function("game.done",timeout=12000);B.wait_for_function("game.done",timeout=12000)
        recs.append((A.inner_text('#eT'),B.inner_text('#eT')))
        A.wait_for_timeout(1000);A.click('#again');live(A);live(B)
    fr=A.evaluate("friendRecord(game.names[1])")
    rec(9,'게임을 연속으로 여러 판 플레이하기',all(a=='이겼어요!' and b=='아쉽게 졌어요' for a,b in recs) and fr[0]>=3,f'세 판 연속: {recs}, 방장 쪽 전적 {fr}')
    # 8 끊겼다 복구
    B.context.set_offline(True);B.evaluate("dispatchEvent(new Event('offline'));[...peerLink.conns].forEach(c=>c.close())");A.wait_for_timeout(4000)
    mid=[A.is_visible('#netMsg'),A.evaluate("document.querySelector('#net').className")]
    B.context.set_offline(False);B.evaluate("dispatchEvent(new Event('online'))");A.wait_for_timeout(7000)
    after=[A.evaluate("peerLink.status(match.guest)"),A.evaluate("game.done"),B.evaluate("game.done")]
    rec(8,'인터넷 연결이 끊겼다가 복구되기',mid[0] and after[0]=='direct' and not after[1] and not after[2],f'끊긴 동안 안내 표시 {mid}, 복구 후 연결 {after[0]}, 게임 계속 진행')
    # 7 상대가 나가기
    B.click('#quit');A.wait_for_timeout(2500);rec(7,'상대방이 중간에 나가기',A.inner_text('#eT')=='이겼어요!','방장 화면: '+A.inner_text('#eS'))
    A.context.close();B.context.close()
    # 6 방 코드로 입장 + 중계
    A,B=room(E,rtc=True,code=True);A.click('#wGo');live(A);live(B);B.evaluate("game.me.score=30");A.wait_for_timeout(1500)
    st=A.evaluate("peerLink.status(match.guest)")
    rec(6,'방 코드로 입장하기(직접 연결 막힘 → 중계)',st=='relay' and A.evaluate('game.rs')==30,f'소문자로 입력한 코드도 입장, 연결 방식 {st}, 상대 점수 전달 {A.evaluate("game.rs")}')
    A.context.close();B.context.close()
    print('ERR',E.errs)
print(f"\n{sum(1 for r in R if r[2])}/{len(R)} 통과")
sys.exit(0 if all(r[2] for r in R) else 1)
