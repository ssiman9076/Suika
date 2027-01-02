# 연결되는 길 네 가지를 하나씩 막아 본다: 직접 연결, 공개 중계(MQTT), 우리 서버(실시간)
import sys,os,time,urllib.request
from harness import Env,leave
bad=0
def ck(name,ok,d=''):
    global bad;bad+=not ok;print('통과' if ok else '실패','|',name,'|',d if d!='' else '',flush=True)
OWN="window.OWN_RELAY={url:'http://127.0.0.1:8885',anonKey:'sb_publishable_t'};";NO_MQ="Object.defineProperty(window,'RELAY_URL',{get:()=>'ws://127.0.0.1:1',set(){}});";NO_OWN="window.OWN_RELAY={url:'http://127.0.0.1:1',anonKey:'sb_publishable_t'};"
# 보내는 쪽에서 센다. 받는 서버에서 세면 느린 컴퓨터에서 밀린 것까지 한꺼번에 세게 된다
out=lambda P:P.evaluate("[performance.now(),(peerLink.ways().find(w=>w.own)||{sent:0}).sent]")
per=lambda a,b:sum((y[1]-x[1])*1000/(y[0]-x[0]) for x,y in zip(a,b))
U='http://localhost:8123/'
def live(P):P.wait_for_function("game&&game.live&&!game.done",timeout=25000)
def play(E,name,a,b,rtc=False,secs=6):
    A=E.page(h=797,block_rtc=not rtc,init=a);B=E.page(h=797,block_rtc=not rtc,init=b);A.goto(U);B.goto(U);A.evaluate("hostRoom();0");A.wait_for_function("peerLink.code",timeout=20000);A.wait_for_timeout(900);t=time.time();B.evaluate("c=>{enter(c)}",A.evaluate("peerLink.code"))
    try:A.wait_for_function("match.guests.length>0",timeout=30000);B.wait_for_function("match.in",timeout=20000)
    except Exception:ck(name+': 들어감',False,B.inner_text('#nst'));return A,B,None
    d=time.time()-t;via=B.evaluate("peerLink.status(match.to)");A.click('[data-g=suika]');B.click('#wRdy');A.wait_for_selector('#wGo:enabled',timeout=12000);A.click('#wGo');live(A);live(B);n0=[out(P) for P in(A,B)]
    for P in(A,B):P.evaluate("window.__t=setInterval(()=>{const m=game?.me;if(!m||game.done||!game.live)return;m.aim(aiChooseX(m,40));m.drop()},500);0")
    A.wait_for_timeout(secs*1000);rate=per(n0,[out(P) for P in(A,B)])
    for P in(A,B):P.evaluate("clearInterval(window.__t);game.me.step=()=>{};0")
    A.wait_for_timeout(1500);s=[P.evaluate("[game.me.score,game.rs]") for P in(A,B)];ck(f'{name}: 들어가서 한 판',s[0]==s[1][::-1] and s[0][0]+s[0][1]>0,f'{d:.1f}초, {via}, 점수 {s}, 우리 서버 1초에 {rate:.1f}개');return A,B,rate
with Env() as E:
    A,B,r=play(E,'우리 서버만 될 때',OWN+NO_MQ,OWN+NO_MQ);ck('한도를 넘지 않음(두 사람 모두 1초에 12개까지)',r is not None and 2<r<=12,r)
    # 우리 서버 연결이 끊겼다가 다시 이어짐
    urllib.request.urlopen('http://127.0.0.1:8885/drop').read();A.wait_for_timeout(5500);ok=all(P.evaluate("peerLink.ways().some(w=>w.own&&w.on)") for P in(A,B));ck('끊겨도 저절로 다시 이어짐',ok and B.evaluate("peerLink.status(match.to)")=='relay')
    A.evaluate("game.me.score+=77;0");A.wait_for_timeout(1500);ck('다시 이어진 뒤에도 소식이 감',B.evaluate("game.rs")==A.evaluate("game.me.score"));A.context.close();B.context.close()
    A,B,r=play(E,'방장은 공개 중계, 친구는 우리 서버만',OWN,OWN+NO_MQ);A.context.close();B.context.close()
    A,B,r=play(E,'방장은 우리 서버만, 친구는 공개 중계',OWN+NO_MQ,OWN);A.context.close();B.context.close()
    A,B,r=play(E,'둘 다 될 때',OWN,OWN);ck('공개 중계가 되면 우리 서버는 거의 쓰지 않음',r is not None and r<.4,r);A.context.close();B.context.close()
    A,B,r=play(E,'직접 연결이 될 때',OWN,OWN,rtc=True);ck('직접 연결이면 우리 서버를 쓰지 않음',r is not None and r<.4 and B.evaluate("peerLink.status(match.to)")=='direct',r);A.context.close();B.context.close()
    A,B,r=play(E,'우리 서버가 꺼져 있을 때',NO_OWN,NO_OWN);A.context.close();B.context.close()
    # 하던 판에서 새로고침하면 '나갔다'가 아니라 '잠깐 자리를 비웠다'로 알고 기다린다. 나가기 단추는 바로 끝난다
    for name,a,b in(('우리 서버만',OWN+NO_MQ,OWN+NO_MQ),('공개 중계와 우리 서버가 다 될 때',OWN,OWN)):
        A,B,r=play(E,name+'(새로고침)',a,b)
        for who,P,Q in(('방장이',A,B),('친구가',B,A)):
            P.reload();P.wait_for_function('window.gameReady');ok=True
            try:
                for q in(P,Q):q.wait_for_function("game&&game.live&&!game.done&&!match.gone",timeout=15000)
                t0=[q.evaluate('game.t') for q in(P,Q)];P.wait_for_timeout(2500);ok=all(q.evaluate('game.t')>t for q,t in zip((P,Q),t0))
            except Exception:ok=False
            ck(f'{name}: {who} 새로고침해도 이어짐',ok and Q.evaluate("localStorage.getItem('suika-rec')") is None,Q.evaluate("[game?.done,document.getElementById('eS').textContent,localStorage.getItem('suika-rec')].join(' | ')"))
        leave(B);t=time.time()
        try:A.wait_for_function("game.done",timeout=6000)
        except Exception:pass
        ck(name+': 나가기 단추는 바로 끝남',A.evaluate("game.done") and '나갔어요' in A.inner_text('#eS'),f"{time.time()-t:.1f}초 {A.inner_text('#eS')}");A.context.close();B.context.close()
    # 더 느린 길로 같은 소식이 0.3초 늦게 또 와도(길이 둘이면 흔하다) 나간 사람이 되살아나지 않는다
    LATE="{const W=window.WebSocket;window.WebSocket=class extends W{get onmessage(){return super.onmessage}set onmessage(f){super.onmessage=e=>{f(e);if(this.url.includes(':8885'))setTimeout(()=>f(e),300)}}}};"
    A,B,r=play(E,'같은 소식이 늦게 또 올 때',OWN+NO_MQ+LATE,OWN+NO_MQ+LATE);A.evaluate("(()=>{const g=match.guests[0],f=peerLink.fire;window.__back=0;window.__in=()=>peerLink.P.has(g);peerLink.fire=function(){if(!this.P.has(g))window.__gone=1;else if(window.__gone)window.__back++;return f.apply(this,arguments)}})()")
    leave(B);A.wait_for_function("game.done",timeout=6000);A.wait_for_timeout(1500);ck('나간 사람이 되살아나지 않음',A.evaluate("window.__gone===1&&window.__back===0&&!window.__in()"),A.evaluate("[window.__gone,window.__back,window.__in()]"));A.context.close();B.context.close()
    # 네 명이 모두 우리 서버로만 이어졌을 때: 점수, 보내는 수, 새로고침, 방장 나가기
    Ps=[E.page(h=797,block_rtc=True,init=OWN+NO_MQ+f"try{{localStorage.setItem('suika-nick','{n}')}}catch{{}};") for n in('방장','하나','둘','셋')];A,B,C,D=Ps;A.goto(U);A.evaluate("hostRoom();0");A.wait_for_function("peerLink.code",timeout=20000);A.wait_for_timeout(900);code=A.evaluate("peerLink.code")
    for P in(B,C,D):P.goto(U);P.evaluate("c=>{enter(c)}",code)
    for P in(B,C,D):P.wait_for_function("match.in",timeout=40000);P.click('#wRdy')
    A.click('[data-g=suika]');A.wait_for_function("document.querySelector('#wGo').textContent.includes('4명')&&!document.querySelector('#wGo').disabled",timeout=15000);A.click('#wGo')
    for P in Ps:live(P)
    for P in Ps:P.evaluate("window.__t=setInterval(()=>{const m=game?.me;if(!m||game.done||!game.live)return;m.aim(aiChooseX(m,40));m.drop()},600);0")
    n0=[out(P) for P in Ps];A.wait_for_timeout(7000);rate=per(n0,[out(P) for P in Ps])
    for P in Ps:P.evaluate("clearInterval(window.__t);0")
    for _ in range(25):
        A.wait_for_timeout(200);sc=[[P.evaluate("game.me.score")]+P.evaluate("game.party.map(o=>o.s)") for P in Ps];s=[x[0] for x in sc];same=all(sc[i]==s[i:]+s[:i] for i in range(4))
        if same:break
    ck('네 명이 우리 서버로만: 네 화면의 점수가 같음',same and sum(s)>0,f'{s}, 우리 서버 1초에 {rate:.1f}개');ck('네 명이어도 1초에 48개까지',rate<=48,f'{rate:.1f}')
    C.reload()
    try:C.wait_for_function("game&&game.live&&!game.done&&game.party?.length===3",timeout=20000);good=all(P.evaluate("game.live&&!game.done&&!game.left.size") for P in(A,B,D))
    except Exception:good=False
    ck('네 명이 우리 서버로만: 새로고침해도 돌아옴',good,C.inner_text('#lState'));leave(A)
    try:
        for P in(B,C,D):P.wait_for_function("game&&game.live&&!game.done&&!match.gone&&(match.host||peerLink.status(match.to)==='relay')",timeout=25000)
        good=sum(P.evaluate("match.host") for P in(B,C,D))==1
    except Exception:good=False
    ck('네 명이 우리 서버로만: 방장이 나가도 셋이 계속',good)
    for P in Ps:P.context.close()
    # 점검용 주소: 길 하나만 골라 쓰기
    for net,want in(('own','own'),('mqtt','mqtt'),('direct','direct')):
        A=E.page(h=797,init=OWN);B=E.page(h=797,init=OWN);A.goto(U+'?net='+net);A.evaluate("hostRoom();0");A.wait_for_function("peerLink.code",timeout=20000);B.goto(U+'?net='+net+'&room='+A.evaluate("peerLink.code"))
        try:A.wait_for_function("match.guests.length>0",timeout=25000)
        except Exception:pass
        g=A.evaluate("match.guests.length?{st:peerLink.status(match.guests[0]),ways:(peerLink.ways?.()||[]).map(w=>w.own?'own':'mqtt').join()}:null");ck('?net='+net,bool(g) and(g['st']=='direct' if net=='direct' else g['st']=='relay' and g['ways']==net),g);A.context.close();B.context.close()
    ck('자바스크립트 오류 없음',not [e for e in E.errs if 'WebSocket' not in e],E.errs[:3])
print('실패',bad);sys.exit(bad>0)
