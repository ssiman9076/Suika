# 휴대폰에서 다른 앱을 보고 돌아온 때와 비슷하게: 자바스크립트를 멈췄다가, 돌아오는 순간 모든 연결이 끊겨 있게 한다.
# 진짜 아이폰에서 해 본 것은 아니다. 사용: away.py [이어지는 길 이름 일부]
import sys,time
from harness import Env
bad=0;ONLY=sys.argv[1] if len(sys.argv)>1 else ''
def ck(n,ok,d=''):
    global bad;bad+=not ok;print('통과' if ok else '실패','|',n,'|',d,flush=True)
OWN="window.OWN_RELAY={url:'http://127.0.0.1:8885',anonKey:'sb_publishable_t'};";NO_MQ="Object.defineProperty(window,'RELAY_URL',{get:()=>'ws://127.0.0.1:1',set(){}});"
SOCK="{const W=window.WebSocket;window.__ws=[];window.WebSocket=class extends W{constructor(...a){super(...a);window.__ws.push(this)}}};";U='http://localhost:8123/'
LIVE="(game?.live&&!game.done&&!match.gone&&!(game.holdTo>Date.now()))"
WAKE="(()=>{for(const w of window.__ws)try{w.close()}catch{};for(const c of[...peerLink.conns])try{c.close?.()}catch{};document.dispatchEvent(new Event('visibilitychange'));dispatchEvent(new Event('visibilitychange'))})()"
NAME={'direct':'직접 연결','mqtt':'공개 중계','own':'우리 서버'}
def pair(E,net,gm='suika'):
    init=SOCK+OWN+(NO_MQ if net=='own' else '');A,B=[E.page(h=797,block_rtc=net!='direct',init=init+f"try{{localStorage.setItem('suika-nick','{n}')}}catch{{}};") for n in('방장','친구')]
    A.goto(U);B.goto(U);A.evaluate("hostRoom();0");A.wait_for_function("peerLink.code",timeout=20000);A.wait_for_timeout(700);B.evaluate("c=>{enter(c)}",A.evaluate("peerLink.code"));A.wait_for_function("match.guests.length>0",timeout=30000);B.wait_for_function("match.in",timeout=20000)
    A.click(f'[data-g={gm}]');B.click('#wRdy');A.wait_for_selector('#wGo:enabled',timeout=12000);A.click('#wGo')
    for P in(A,B):P.wait_for_function(LIVE,timeout=25000)
    A.evaluate("game.me.score=50;0");B.evaluate("game.me.score=30;0");A.wait_for_timeout(1200);return A,B
def sleep(F,O,sec):
    c=F.context.new_cdp_session(F);c.send('Debugger.enable');c.send('Debugger.pause');t=time.time()
    while time.time()-t<sec:O.wait_for_timeout(500)
    done=O.evaluate("game.done");c.send('Debugger.resume');c.send('Debugger.disable');F.evaluate(WAKE);return done
with Env() as E:
    for net,who,sec in(('direct','친구',12),('mqtt','방장',12),('own','친구',12),('direct','방장',40),('mqtt','친구',40),('own','방장',40)):
        if ONLY and ONLY not in net:continue
        A,B=pair(E,net);F,O=(A,B) if who=='방장' else (B,A);done=sleep(F,O,sec);t=time.time();ok=True
        for P in(F,O):
            try:P.wait_for_function(LIVE,timeout=40000)
            except Exception:ok=False
        d=time.time()-t;A.wait_for_timeout(1500);s=[P.evaluate("[game?.me.score,game?.rs,match.round,!!game?.done].join()") for P in(A,B)]
        ck(f'{NAME[net]}: {who}이 {sec}초 다른 앱을 보고 와도 같은 판이 이어짐'.replace('친구이','친구가'),ok and not done and s==['50,30,1,false','30,50,1,false'],f'{d:.1f}초(멈춤 3초 포함) {s}');A.context.close();B.context.close()
    # 1분이 넘으면 그 판은 끝난다. 돌아온 사람은 까닭을 보고 대기실에 있고, 남은 사람은 바로 다시 할 수 있다
    for net,who in(('direct','친구'),('mqtt','방장')):
        if ONLY and ONLY not in net:continue
        A,B=pair(E,net);F,O=(A,B) if who=='방장' else (B,A);done=sleep(F,O,72)
        try:F.wait_for_function("view=='wait'&&match.in",timeout=30000);O.wait_for_function("!again.disabled&&!document.getElementById('end').hidden",timeout=15000);ok=True
        except Exception:ok=False
        txt=F.inner_text('#wSub') if ok else F.evaluate('view');ck(f'{NAME[net]}: {who}이 1분 넘게 있다 오면 그 판은 끝나고 둘이 다시 만남'.replace('친구이','친구가'),done and ok and O.evaluate("localStorage.getItem('suika-rec')") is None,f'{txt} | {O.inner_text("#eS")}')
        if ok:
            O.click('#again');F.click('#wRdy')
            try:
                for P in(A,B):P.wait_for_function(LIVE,timeout=20000)
                ck('그 자리에서 다시 시작',True)
            except Exception:ck('그 자리에서 다시 시작',False,[P.evaluate("[view,match.host,match.in,match.round].join()") for P in(A,B)])
        A.context.close();B.context.close()
    ck('자바스크립트 오류 없음',not [e for e in E.errs if 'WebSocket' not in e],E.errs[:3])
print('실패',bad);sys.exit(bad>0)
