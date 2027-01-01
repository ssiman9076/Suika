# 연결되는 길 네 가지를 하나씩 막아 본다: 직접 연결, 공개 중계(MQTT), 우리 서버(실시간)
import sys,os,time,urllib.request
from harness import Env,leave
bad=0
def ck(name,ok,d=''):
    global bad;bad+=not ok;print('통과' if ok else '실패','|',name,'|',d if d!='' else '',flush=True)
OWN="window.OWN_RELAY={url:'http://127.0.0.1:8885',anonKey:'sb_publishable_t'};";NO_MQ="Object.defineProperty(window,'RELAY_URL',{get:()=>'ws://127.0.0.1:1',set(){}});";NO_OWN="window.OWN_RELAY={url:'http://127.0.0.1:1',anonKey:'sb_publishable_t'};"
count=lambda:int(urllib.request.urlopen('http://127.0.0.1:8885/count').read());U='http://localhost:8123/'
def live(P):P.wait_for_function("game&&game.live&&!game.done",timeout=25000)
def play(E,name,a,b,rtc=False,secs=6):
    A=E.page(h=797,block_rtc=not rtc,init=a);B=E.page(h=797,block_rtc=not rtc,init=b);A.goto(U);B.goto(U);A.evaluate("hostRoom();0");A.wait_for_function("peerLink.code",timeout=20000);A.wait_for_timeout(900);t=time.time();B.evaluate("c=>{enter(c)}",A.evaluate("peerLink.code"))
    try:A.wait_for_function("match.guests.length>0",timeout=30000);B.wait_for_function("match.in",timeout=20000)
    except Exception:ck(name+': 들어감',False,B.inner_text('#nst'));return A,B,None
    d=time.time()-t;via=B.evaluate("peerLink.status(match.to)");A.click('[data-g=suika]');B.click('#wRdy');A.wait_for_selector('#wGo:enabled',timeout=12000);A.click('#wGo');live(A);live(B);n0=count();t=time.time()
    for P in(A,B):P.evaluate("window.__t=setInterval(()=>{const m=game?.me;if(!m||game.done||!game.live)return;m.aim(aiChooseX(m,40));m.drop()},500);0")
    A.wait_for_timeout(secs*1000);rate=(count()-n0)/(time.time()-t)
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
    # 점검용 주소: 길 하나만 골라 쓰기
    for net,want in(('own','own'),('mqtt','mqtt'),('direct','direct')):
        A=E.page(h=797,init=OWN);B=E.page(h=797,init=OWN);A.goto(U+'?net='+net);A.evaluate("hostRoom();0");A.wait_for_function("peerLink.code",timeout=20000);B.goto(U+'?net='+net+'&room='+A.evaluate("peerLink.code"))
        try:A.wait_for_function("match.guests.length>0",timeout=25000)
        except Exception:pass
        g=A.evaluate("match.guests.length?{st:peerLink.status(match.guests[0]),ways:(peerLink.ways?.()||[]).map(w=>w.own?'own':'mqtt').join()}:null");ck('?net='+net,bool(g) and(g['st']=='direct' if net=='direct' else g['st']=='relay' and g['ways']==net),g);A.context.close();B.context.close()
    ck('자바스크립트 오류 없음',not [e for e in E.errs if 'WebSocket' not in e],E.errs[:3])
print('실패',bad);sys.exit(bad>0)
