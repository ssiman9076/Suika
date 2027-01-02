# 빠른 대전: 모르는 사람과 바로 이어지고, 이름과 인터넷 주소가 보이지 않는지
import sys,time
from harness import Env,late_libs
import pang
from pang import ck,shot
U='http://localhost:8123/'
OWN="window.OWN_RELAY={url:'http://127.0.0.1:8885',anonKey:'sb_publishable_t'};window.__rtc=0;{const f=RTCPeerConnection.prototype.setRemoteDescription;RTCPeerConnection.prototype.setRemoteDescription=function(...a){__rtc++;return f.apply(this,a)}};"
NO_MQ="Object.defineProperty(window,'RELAY_URL',{get:()=>'ws://127.0.0.1:1',set(){}});"
def until(P,js,sec=20):
    t=time.time()
    while time.time()-t<sec:
        try:
            if P.evaluate(js):return True
        except Exception:pass
        P.wait_for_timeout(100)
    return False
def page(E,nick,extra=''):
    P=E.page(h=797,scale=2,init=OWN+extra+f"try{{localStorage.setItem('suika-nick','{nick}')}}catch{{}};");P.goto(U);P.wait_for_function('window.gameReady');P.wait_for_timeout(400);P.click('#mOnline');P.wait_for_timeout(300);return P
with Env() as E:
    A=page(E,'김실명');ck('온라인 화면에 빠른 대전 단추',A.is_visible('#qk'));shot(A,'qk-lobby');A.click('#qk');ck('찾는 화면만 보임',until(A,"document.body.classList.contains('quick')&&!document.getElementById('qkBox').hidden",3) and not A.is_visible('#wGo') and not A.is_visible('#codeBox'),A.inner_text('#qkT'));A.wait_for_timeout(1500);shot(A,'qk-seek')
    B=page(E,'박실명');t=time.time();B.click('#qk');ok=until(A,"game?.mode==='online'&&game.live",25) and until(B,"game?.mode==='online'&&game.live",5);d=time.time()-t;ck('두 사람이 찾으면 저절로 시작',ok,f'{d:.1f}초(3초 세기 포함)')
    n=[P.evaluate("game.names") for P in(A,B)];ck('서로 별명만 보임','실명' not in str(n) and n[0][1]==n[1][0] and n[0][0]==n[1][1],n);ck('기기끼리 바로 잇지 않음(주소가 안 보임)',[P.evaluate("[__rtc,peerLink.status(match.host?match.guest:match.to)]") for P in(A,B)]==[[0,'relay']]*2,[P.evaluate("__rtc") for P in(A,B)]);ck('게임 ID와 닉네임을 보내지 않음',[P.evaluate("[peerLink.mine.fp??null,JSON.stringify(peerLink.mine).includes('실명')]") for P in(A,B)]==[[None,False]]*2)
    for P in(A,B):P.evaluate("window.__t=setInterval(()=>{const m=game?.me;if(!m||game.done||!game.live)return;m.aim(aiChooseX(m,40));m.drop()},450);0")
    A.wait_for_timeout(6000)
    for P in(A,B):P.evaluate("clearInterval(__t);0")
    for _ in range(40):
        A.wait_for_timeout(250);s=[P.evaluate("[game.me.score,game.rs]") for P in(A,B)]
        if s[0]==s[1][::-1]:break
    ck('점수가 서로 맞음',s[0]==s[1][::-1] and sum(s[0])>0,s);ck('광장에서는 나감',[P.evaluate("QUICK.state.st") for P in(A,B)]==['play']*2);shot(A,'qk-play')
    # 경기가 끝나면 다른 상대 찾기. 별명은 전적에 남지 않는다
    A.evaluate("series.wins=[1,0];0");B.evaluate("series.wins=[0,1];0");B.evaluate("game.me.dead=true;0");[P.wait_for_selector('#end',state='visible',timeout=20000) for P in(A,B)];A.wait_for_timeout(700);shot(A,'qk-end');ck('결과: 다른 상대 찾기, 친구 신청 없음',A.inner_text('#toRoom')=='다른 상대 찾기' and not A.is_visible('#eFr'),A.inner_text('#toRoom'));ck('전적에 별명이 남지 않음',A.evaluate("Object.keys(store.get('suika-rec',{})).length")==0);ck('돌아가기 기록도 없음',A.evaluate("localStorage.getItem('fp-room-h')===null&&!lastRoom()"))
    # 먼저 나가는 쪽은 방을 만들지 않은 사람(X), 남는 쪽은 방을 만든 사람(Y)
    X,Y,yn=(A,B,'박실명') if B.evaluate("match.host") else (B,A,'김실명');NEXT="(()=>{const a=document.getElementById('again');return a.textContent==='다른 상대 찾기'&&!a.disabled&&document.getElementById('toRoom').hidden})()";noGift="document.querySelector('.gift')?.remove();0"
    X.evaluate(noGift);X.click('#toRoom');ck('바로 다시 찾음',until(X,"QUICK.state?.st==='seek'",5) and X.is_visible('#qkBox'));X.click('#qkX')
    ck('상대가 나가면 큰 단추가 다른 상대 찾기로 바뀜',until(Y,NEXT,12),Y.inner_text('#again'));Y.evaluate(noGift);shot(Y,'qk-next');Y.click('#again');ck('누르면 바로 다시 찾음',until(Y,"QUICK.state?.st==='seek'",5) and Y.is_visible('#qkBox'));Y.click('#qkX');Y.wait_for_timeout(300);ck('그만두면 내 닉네임으로 돌아옴',Y.evaluate("myNick()")==yn and not Y.evaluate("QUICK.on") and not Y.evaluate("document.body.classList.contains('quick')"));A.click('#qk')
    # 세 사람: 둘만 이어지고 한 사람은 계속 찾는다
    C=page(E,'최실명',NO_MQ);B.click('#qk');C.click('#qk');P3=[A,B,C];t=time.time()
    while time.time()-t<30 and sum(bool(P.evaluate("QUICK.state?.st==='play'&&game?.live&&!game.done")) for P in P3)<2:A.wait_for_timeout(200)
    r=[P.evaluate("QUICK.state?.st") for P in P3];ck('셋이 찾으면 둘만 이어지고 하나는 계속 찾음',sorted(r)==['play','play','seek'],[r,f'{time.time()-t:.1f}초']);L=P3[r.index('seek')] if 'seek' in r else A;G=sorted([P for P in P3 if P is not L],key=lambda P:not P.evaluate('match.host'))
    # 경기 중에 창을 닫으면 상대가 바로 안다
    G[0].reload();ck('새로고침하면 그 판은 끝나고 상대는 기다리지 않음',until(G[1],"game.done",9),G[1].evaluate("[game.done,document.getElementById('eT').textContent]"));ck('방을 만든 사람이 나가도 다른 상대를 찾을 수 있음',until(G[1],NEXT,6),G[1].evaluate("[again.textContent,again.disabled,toRoom.hidden]"));G[0].wait_for_function('window.gameReady');G[0].wait_for_timeout(600);ck('새로고침한 쪽은 첫 화면',G[0].evaluate("view")=='home',G[0].evaluate("view"))
    # 앱이 갑자기 꺼지면(아무 말도 못 남김) 20초쯤 기다렸다가 끝나고, 바로 다른 상대를 찾을 수 있다
    G[1].evaluate(noGift);G[1].click('#again');K=[G[1],L];[until(P,"QUICK.state?.st==='play'&&game?.live&&!game.done",40) for P in K];K.sort(key=lambda P:not P.evaluate('match.host'));K[0].evaluate("peerLink.peer=null;0");K[0].goto('about:blank');t=time.time();ck('상대 앱이 꺼지면 오래 기다리지 않음',until(K[1],"game.done&&!document.getElementById('end').hidden",45) and until(K[1],NEXT,6) and not K[1].evaluate('match.host'),f"{time.time()-t:.0f}초 {K[1].inner_text('#eS')}");K[0].goto(U);K[0].wait_for_function('window.gameReady');K[0].click('#mOnline');K[0].click('#qk');L=K[0]
    # 오래 못 찾으면 컴퓨터와
    L.evaluate("QUICK.stop();QUICK.start();const s=QUICK.state;0");L.evaluate("Date.__n=Date.now;Date.now=()=>Date.__n()+21000;0");ck('20초가 지나면 컴퓨터와 겨루기를 권함',until(L,"!document.getElementById('qkMore').hidden",4));shot(L,'qk-late');L.click('#qkAi');L.wait_for_timeout(300);ck('누르면 찾기를 그만두고 컴퓨터 화면으로',L.evaluate("view==='level'&&!QUICK.on"))
    for P in(A,B,C):P.context.close()
    # 홈 화면 아이콘의 바로 가기로 들어와 온라인 도구가 오기 전에 누른다
    srv,S=late_libs(3);P=E.page(h=797,init=OWN);P.goto(S+'?go=online',wait_until='commit');P.wait_for_function('window.gameReady');P.wait_for_timeout(200);was=P.evaluate("typeof nacl");see=P.is_visible('#qk');ck('바로 가기로 들어와도 빠른 대전 단추가 보임',see and was=='undefined',was)
    if see:P.click('#qk');P.wait_for_timeout(200);t=P.inner_text('#lState');ck('도구가 오기 전에 누르면 기다렸다가 찾음','준비' in t and until(P,"QUICK.state?.st==='seek'",12),t)
    P.context.close();P=E.page(h=797,init=OWN);P.goto(S+'?go=online',wait_until='commit');P.wait_for_function('window.gameReady');P.wait_for_timeout(200);P.evaluate("startQuick();showScreen('home');0");P.wait_for_function("typeof nacl!='undefined'",timeout=15000);P.wait_for_timeout(900);ck('돌아간 뒤에는 저절로 찾지 않음',P.evaluate("view=='home'&&!QUICK.on"));P.context.close();srv.shutdown()
    # 서버가 없는 곳에서는 단추가 없다
    P=E.page(h=797);P.goto(U);P.wait_for_function('window.gameReady');P.click('#mOnline');P.wait_for_timeout(300);ck('서버가 없으면 단추도 없음',not P.is_visible('#qk'));P.context.close()
    bad=[e for e in E.errs if 'WebSocket' not in e];ck('자바스크립트 오류 없음',not bad,bad[:3])
print('실패',pang.bad);sys.exit(pang.bad>0)
