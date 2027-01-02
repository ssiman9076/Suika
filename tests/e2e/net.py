# 느린 인터넷에서 온라인 대전: 지연 350~650ms, 동시 탈락, 공격 누락·중복. 실행: CHROME=... python3 tests/e2e/net.py
import os,sys
sys.path.insert(0,os.path.dirname(os.path.abspath(__file__)))
from harness import Env,leave,late_libs
bad=0
def ck(name,ok,d=''):
    global bad;bad+=not ok;print('통과' if ok else '실패',name,'|',d,flush=True)
SLOW="""(()=>{const s=RTCDataChannel.prototype.send;RTCDataChannel.prototype.send=function(d){const n=performance.now();this.__at=Math.max(this.__at||0,n+175+Math.random()*150);const b=d instanceof ArrayBuffer?d.slice(0):ArrayBuffer.isView(d)?new Uint8Array(d).slice():d;setTimeout(()=>{try{this.readyState==='open'&&s.call(this,b)}catch{}},this.__at-n)}})();"""
def live(P):P.wait_for_function("game&&game.live&&!game.done",timeout=20000)
AUTO="window.__t=setInterval(()=>{const m=game?.me;if(!m||game.done||!game.live)return;m.aim(aiChooseX(m,40));m.drop()},650)"
with Env() as E:
    A=E.page(init=SLOW);A.goto('http://localhost:8123/');A.click('#mOnline');A.click('#mk');A.wait_for_selector('#inv:enabled')
    B=E.page(init=SLOW);B.goto(A.inner_text('#link'));B.wait_for_function("document.querySelector('#wTitle').textContent.includes('들어왔')",timeout=30000)
    A.wait_for_timeout(9000);ms=[A.evaluate("peerLink.rtt.get(match.guests[0])"),B.evaluate("peerLink.rtt.get(match.to)")];ck('지연시간을 잼(왕복 350~650ms를 넣음)',all(300<x<900 for x in ms),f'{ms} / {A.inner_text("#nst")}')
    def start():
        B.click('#wRdy');A.wait_for_selector('#wGo:enabled',timeout=9000);A.click('#wGo')
    start();live(A);live(B)
    for P in(A,B):P.evaluate(AUTO)
    A.wait_for_timeout(25000)
    for P in(A,B):P.evaluate("clearInterval(window.__t);game.me.step=()=>{};0")
    A.wait_for_timeout(3000);s=[P.evaluate("[game.me.sent,game.ra]") for P in(A,B)]
    ck('느려도 공격이 빠지거나 두 번 가지 않음',s[0][0]==s[1][1] and s[1][0]==s[0][1] and s[0][0]+s[1][0]>0,s)
    # 동시 탈락과 0.5초 차이 탈락
    res=[]
    for first,gap in((A,0),(B,0),(A,700),(B,700)):
        o=B if first is A else A
        live(A);live(B);A.wait_for_timeout(300)
        t=A.evaluate("game.t")+1.2
        for P,k in((first,0),(o,gap/1000)):P.evaluate(f"(()=>{{const g=game,h=setInterval(()=>{{if(g.t>={t+k}){{clearInterval(h);g.me.dead=true}}}},5)}})()")
        A.wait_for_timeout(5500);w=[P.evaluate("JSON.stringify(series.wins)") for P in(A,B)];res.append((('방장' if first is A else '친구')+f' 먼저 {gap}ms',w))
        if A.is_visible('#end'):
            A.wait_for_timeout(500);A.click('#toRoom');B.click('#toRoom');A.wait_for_timeout(1500)
            if B.inner_text('#wRdy')=='준비 완료':B.click('#wRdy')
            A.wait_for_selector('#wGo:enabled',timeout=9000);A.click('#wGo')
    mir=all(eval(a)==eval(b)[::-1] for _,(a,b) in res);ck('동시·시간차 탈락에도 양쪽 판정이 같음',mir,res)
    for P in(A,B):P.context.close()
    # 처음 여는 느린 인터넷: 온라인 도구가 4초 늦게 와도 초대 링크와 방 만들기가 된다. 기기끼리 직접 이어지지 않는 친구는 중계로 들어온다
    srv,S=late_libs(4);A=E.page(h=797,block_rtc=True);A.goto('http://localhost:8123/');A.evaluate("hostRoom();0");A.wait_for_function("peerLink.code",timeout=20000)
    B=E.page(h=797,block_rtc=True);B.goto(S+'?room='+A.evaluate("peerLink.code"),wait_until='commit');B.wait_for_function("window.gameReady",timeout=20000);was=B.evaluate("typeof Peer")
    try:A.wait_for_function("match.guests.length>0",timeout=20000);B.wait_for_function("match.in",timeout=9000);ok=True
    except Exception:ok=False
    ck('도구가 늦게 와도 초대 링크로 들어옴(중계)',ok and was=='undefined',[was,ok,B.inner_text('#wSub')]);B.context.close();A.context.close()
    C=E.page(h=797);C.goto(S,wait_until='commit');C.wait_for_function("window.gameReady",timeout=20000);C.click('#mOnline');C.click('#mk');was=C.evaluate("[typeof Peer,view,$('wTitle').textContent].join()")
    try:C.wait_for_selector('#inv:enabled',timeout=15000);ok=True
    except Exception:ok=False
    ck('도구가 오기 전에 방 만들기를 눌러도 됨',ok and was=='undefined,wait,방을 만들고 있어요',[was,C.inner_text('#wTitle')])
    # 눌러 놓고 도구가 오기 전에 돌아가면 나중에 저절로 방이 열리지 않는다
    D=E.page(h=797);D.goto(S,wait_until='commit');D.wait_for_function("window.gameReady",timeout=20000);D.click('#mOnline');D.click('#mk');D.evaluate("leaveRoom();showScreen('home');0");D.wait_for_function("typeof nacl!='undefined'",timeout=15000);D.wait_for_timeout(1200);ck('돌아간 뒤에는 방이 열리지 않음',D.evaluate("view=='home'&&!peerLink.peer&&!peerLink.code"),D.evaluate("[view,!!peerLink.peer].join()"));srv.shutdown()
    ck('자바스크립트 오류 없음',not E.errs,E.errs[:3])
sys.exit(bad>0)
