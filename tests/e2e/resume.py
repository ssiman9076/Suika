# 재접속·방장 복구·방장 이어받기(지시서 4.4). 독립된 브라우저 여러 개로 한다. 사용: resume.py [시험 이름 일부]
import sys,time
from harness import Env,leave
import pang
from pang import ck,shot
U='http://localhost:8123/';ONLY=sys.argv[1] if len(sys.argv)>1 else ''
LIVE="(game?.live&&!game.done&&!match.gone&&!(game.holdTo>Date.now()))"
def ok(P,t=45):
    s=time.time();P.wait_for_function(LIVE,timeout=t*1000);return time.time()-s
def room(E,gm,n=1,wait=True,**k):
    A=E.page(h=844,**k);A.goto(U);A.click('#mOnline');A.click('#mk');A.wait_for_selector('#inv:enabled');link=A.inner_text('#link');G=[]
    A.click(f'#wGs [data-g={gm}]')
    for i in range(n):
        P=E.page(h=844,**k);P.goto(link);G.append(P);P.wait_for_selector('#wRdy:visible',timeout=25000);P.click('#wRdy')
    A.wait_for_function(f"document.querySelector('#wGo').textContent.includes('{'시작' if n==1 else str(n+1)+'명'}')&&!document.querySelector('#wGo').disabled",timeout=15000);A.click('#wGo')
    if wait:
        for P in [A]+G:ok(P)
    return A,G
def fill(P,k=70):P.evaluate(f"for(const[l,x]of[[6,60],[4,170],[7,250]])game.me.add(l,x,300);game.me.score+={k};0")
S="JSON.stringify([match.round,game.me.fs.length,game.me.score])"
CO="JSON.stringify([game.co.turn.n,game.me.score,game.me.fs.length,Math.round(game.co.best)])"
T=[]
def test(f):T.append(f);return f
@test
def coop_host(E):
    A,(B,)=room(E,'coop');n=[P.evaluate('myNick()') for P in(A,B)]
    A.evaluate("coopDrop(0,1,100);0");A.wait_for_timeout(1200);a=A.evaluate(CO)
    def same(P):
        # 돌아온 친구의 판은 방장의 첫 소식이 와야 그려진다(느린 컴퓨터에서는 조금 늦다)
        try:P.wait_for_function(f"{CO}==={a!r}",timeout=4000);return True
        except Exception:return False
    B.reload();t=ok(B);ok(A);ck('협동: 친구 새로고침',same(B),f'{t:.1f}초 {a} {B.evaluate(CO)}')
    A.reload();t=ok(A);ok(B);ck('협동: 방장 새로고침',same(A) and same(B),f'{t:.1f}초 (멈춤 3초 포함) {A.evaluate(CO)}')
    ck('이름이 그대로',[P.evaluate('myNick()') for P in(A,B)]==n and B.evaluate("game.names[1]")==n[0],n)
    B.evaluate("game.me.aim(260);dropNow(game.me);0");A.wait_for_timeout(1500);ck('돌아온 뒤 차례가 이어짐',A.evaluate("game.co.turn.n")==3 and B.evaluate("game.co.turn.n")==3,A.evaluate(CO))
    A.reload();B.reload();t=ok(A,60);ok(B,60);ck('협동: 둘 다 동시에 새로고침',A.evaluate("game.co.turn.n")==3 and B.evaluate("game.co.turn.n")==3,f'{t:.1f}초')
@test
def coop_take(E):
    A,(B,)=room(E,'coop');A.evaluate("coopDrop(0,1,100);0");A.wait_for_timeout(1500);a=A.evaluate(CO);A.route('**/*',lambda r:r.abort());u=A.url;c=A.context;A.close();s=time.time()
    B.wait_for_function("match.host",timeout=40000);t=time.time()-s;ck('협동: 방장이 사라지면 친구가 이어받아 기다림',B.evaluate("game.co.turn.n")==2 and not B.evaluate("game.done"),f'{t:.1f}초, 판 {B.evaluate(CO)} / 전 {a}')
    A=c.new_page();A.on('pageerror',lambda e:E.errs.append(str(e)));A.goto(U);A.wait_for_timeout(300)
    if A.evaluate("view")=='home':A.click('#rejoin')
    s=time.time();ok(A,50);ok(B,30);ck('협동: 옛 방장이 친구로 돌아와 같은 판을 잇는다',not A.evaluate("match.host") and B.evaluate("match.host") and A.evaluate("game.co.turn.n")==2 and A.evaluate("game.co.my")==0,f'{time.time()-s:.1f}초 {A.evaluate(CO)}')
    B.evaluate("game.me.aim(260);dropNow(game.me);0");A.wait_for_timeout(1500);A.evaluate("game.me.aim(180);dropNow(game.me);0");A.wait_for_timeout(1500);ck('이어받은 뒤 번갈아 놓기',B.evaluate("game.co.turn.n")==4 and A.evaluate("game.co.turn.n")==4,B.evaluate(CO))
@test
def help_host(E):
    A,(B,)=room(E,'help');fill(A,50);fill(B,30);A.wait_for_timeout(1200);a=A.evaluate(S);A.reload();t=ok(A);ok(B);ck('서로 돕기: 방장 새로고침',A.evaluate(S)==a,f'{t:.1f}초')
@test
def battle(E):
    for gm in('pang','lab','chaos'):
        # 5초 넘게 들고 있으면 저절로 떨어지는 과일이 배달한 것과 섞여 세어지지 않게 끈다(느린 컴퓨터에서 가끔 그랬다)
        A,(B,)=room(E,gm,init="addEventListener('DOMContentLoaded',()=>{BALANCE.holdMax=0});");fill(A);fill(B,20);A.wait_for_timeout(1200);a=A.evaluate(S)
        A.reload();t=ok(A);ok(B);ck(gm+': 방장 새로고침',A.evaluate(S)==a and A.evaluate("game.me.rule")==gm,f'{t:.1f}초')
        if gm=='pang':
            # 배달을 보낸 순간 방장이 꺼진다
            A.evaluate("game.me.items=[10];game.me.coolOf={};0");A.evaluate("const f=game.me.add(1,300,500);f.age=3;game.me.beginSkill(0);game.me.pickFor('me',f);tickOnline(Date.now());savePlay(true);0");n=A.evaluate("game.me.fs.length");A.reload();ok(A);ok(B);A.wait_for_timeout(4000)
            ck('배달 중 끊김: 과일이 두 개가 되거나 사라지지 않음',A.evaluate("game.me.out.size")==0 and A.evaluate("game.me.fs.length")+B.evaluate("game.me.fs.filter(f=>f.l==1).length+game.me.incoming.length+game.me.made[2]")in(n+1,),[n,A.evaluate("game.me.fs.length"),B.evaluate("game.me.fs.map(f=>f.l).join()")])
            A.evaluate("game.me.sp=100;game.me.useSpecial();tickOnline(Date.now());savePlay(true);0");s=A.evaluate("game.xs.length");A.reload();ok(A);ok(B);ck('필살기 직후 끊김: 두 번 맞지 않음',B.evaluate("game.rx")==s and A.evaluate("game.me.sp")<100,[s,B.evaluate("game.rx")])
        [P.context.close() for P in(A,B)]
@test
def battle_end(E):
    A,(B,)=room(E,'pang');B.evaluate("series.wins=[0,1];0");A.evaluate("series.wins=[1,0];game.me.score=9999;0");A.wait_for_function("game.done",timeout=9000);A.reload();B.wait_for_selector('#end',state='visible',timeout=20000);A.wait_for_timeout(3000)
    ck('경기가 끝나는 순간 방장이 꺼져도 결과는 한 번',B.inner_text('#eT').startswith('아쉽') and A.evaluate("view")!='game' and A.evaluate("prog.games")==1 and B.evaluate("prog.games")==1,[B.inner_text('#eT'),A.evaluate("view"),A.evaluate("prog.wins")])
@test
def off(E):
    A,(B,)=room(E,'pang');fill(A)
    CUT="(()=>{const g=peerLink.got,p=peerLink.presence;peerLink.got=()=>{};peerLink.presence=function(x){for(const k in x)x[k]===null?delete this.mine[k]:this.mine[k]=x[k]};const w=peerLink.wireState;for(const c of peerLink.conns)if(c.put)c.put=()=>{};setTimeout(()=>{peerLink.got=g;peerLink.presence=p},%d)})()"
    for P,Q,w in((B,A,'친구'),(A,B,'방장')):
        n=P.evaluate("game.me.score");Q.evaluate("window.__g=0;clearInterval(window.__gi);window.__gi=setInterval(()=>{if(match.gone&&!game.done)window.__g=1},50);0");P.evaluate(CUT%9500);P.wait_for_timeout(9700);h=Q.evaluate("window.__g===1&&!game.done");t=ok(P,60);ok(Q,40);ck(w+' 인터넷 9초 끊김: 멈췄다가 이어짐',h and P.evaluate("game.me.score")>=n,f'돌아온 뒤 {t:.1f}초')
@test
def party(E):
    A,(B,C)=room(E,'suika',2);
    for P,k in((A,50),(B,30),(C,10)):fill(P,k)
    A.wait_for_timeout(1500);b=[P.evaluate(S) for P in(A,B,C)]
    B.reload();t=ok(B);A.wait_for_timeout(500);ck('3인: 친구가 새로고침해도 같은 판으로',B.evaluate(S)==b[1] and not A.evaluate("isOut(match.seats[1].id)"),f'{t:.1f}초')
    A.reload();t=ok(A);ok(B);ok(C);ck('3인: 방장이 새로고침해도 모두 이어짐',[P.evaluate("match.round+':'+game.out.length") for P in(A,B,C)]==['1:0']*3 and A.evaluate("game.me.score")>=50,f'{t:.1f}초')
    B.evaluate("for(let i=0;i<2;i++){game.tgtAt=0;game.me.onAtk(3)}0");A.wait_for_timeout(1500);r=[P.evaluate("game.party.find(o=>o.k==1).ra") for P in(A,C)];z=B.evaluate("Object.values(game.at).reduce((a,b)=>a+b,0)");ck('3인: 이어진 뒤 공격이 두 사람에게, 보낸 만큼만',sum(r)==z>=6 and min(r)>0,[r,z])
    A.context.close();s=time.time();B.wait_for_function("match.host",timeout=40000);ok(B,40);ok(C,40);ck('3인: 방장이 사라지면 다음 친구가 이어받아 계속',C.evaluate("findPeer(match.to)?.presence.gen")==1 and B.evaluate("game.party.length")==2,f'{time.time()-s:.1f}초')
    B.wait_for_function("game.out.length==1",timeout=45000);C.wait_for_function("game.out.length==1",timeout=9000);C.evaluate("game.me.dead=true;0");[P.wait_for_selector('#end',state='visible',timeout=60000) for P in(B,C)];ck('3인: 옛 방장은 탈락, 결과가 양쪽에서 같음',B.inner_text('#eT').startswith('최후') and '2등' in C.inner_text('#eT'),[B.inner_text('#eT'),C.inner_text('#eT')])
@test
def party_quit(E):
    A,(B,C,D)=room(E,'chaos',3);A.wait_for_timeout(800);leave(A,'#quit');s=time.time();B.wait_for_function("match.host",timeout=20000);[ok(P,30) for P in(B,C,D)];ck('4인: 방장이 나가기를 눌러도 셋이 계속',[P.evaluate("game.out.length") for P in(B,C,D)]==[1]*3,f'{time.time()-s:.1f}초')
    leave(B,'#quit');C.wait_for_function("match.host",timeout=20000);ok(C,30);ok(D,30);ck('4인: 새 방장까지 나가도 둘이 계속',C.evaluate("match.gen")==2 and C.evaluate("game.out.length")==2 and not D.evaluate("game.done"),C.evaluate("game.out.length"))
@test
def lobby(E):
    A=E.page(h=844);A.goto(U);A.click('#mOnline');A.click('#mk');A.wait_for_selector('#inv:enabled');l=A.inner_text('#link');B=E.page(h=844);C=E.page(h=844)
    for P in(B,C):P.goto(l);P.wait_for_selector('#wRdy:visible',timeout=25000)
    A.reload();A.wait_for_function("match.guests?.length==2&&view=='wait'",timeout=25000);ck('대기실: 방장이 새로고침해도 방 유지',True)
    # 방장이 새로고침한 뒤에는 먼저 돌아온 친구가 다음 차례다. 둘 가운데 누가 이어받아도 맞다
    A.click('#wBack');t=time.time()
    while time.time()-t<20 and not(B.evaluate("match.host") or C.evaluate("match.host")):B.wait_for_timeout(200)
    H,G=(C,B) if C.evaluate("match.host") else (B,C);G.wait_for_function("match.in&&!match.gone&&!match.host&&findPeer(match.to)?.presence.gen==1",timeout=25000);G.click('#wRdy');H.wait_for_selector('#wGo:enabled',timeout=9000);H.click('#wGo');ok(H);ok(G);ck('대기실: 방장이 나가면 친구가 방장이 되어 시작할 수 있음',True)
@test
def four(E):
    # 네 명이 꽉 찬 방에서도 나갔다 온 사람은 '꽉 찼어요'가 아니라 자기 자리로 돌아온다. 처음 온 다섯 번째는 바로 못 들어온다
    KILL="peerLink.peer=null;0" # 앱이 갑자기 꺼지면 '잠깐 나간다'는 말을 못 남긴다(온라인이 아닌 것처럼 보여 pagehide가 그냥 지나간다)
    IN="match.in&&view=='wait'&&!document.getElementById('wRdy').hidden";SEATS="[match.guests.length,new Set(match.guests).size,Object.keys(match.lostAt).length].join()"
    A=E.page(h=844);A.goto(U);A.click('#mOnline');A.click('#mk');A.wait_for_selector('#inv:enabled');l=A.inner_text('#link');G=[]
    for i in range(3):
        P=E.page(h=844,block_rtc=i==1);P.goto(l);P.wait_for_selector('#wRdy:visible',timeout=25000);G.append(P)
        if not i:P.reload();P.wait_for_function(IN,timeout=20000);A.wait_for_timeout(300);ck('대기실: 새로고침한 친구가 둘로 보이지 않음',A.evaluate(SEATS)=='1,1,0',A.evaluate(SEATS))
    B,C,D=G;A.wait_for_function("match.guests.length==3",timeout=9000);X=E.page(h=844);X.goto(l);t=time.time();X.wait_for_function("document.querySelector('#lState').textContent.includes('꽉')",timeout=20000);ck('다섯 번째는 기다리지 않고 바로 앎',time.time()-t<4,f'{time.time()-t:.1f}초');X.context.close()
    for w,P in(('직접 연결',B),('중계',C)):
        for how in('새로고침','갑자기 꺼졌다 켬'):
            if how!='새로고침':P.evaluate(KILL)
            P.reload();t=time.time()
            try:P.wait_for_function(IN,timeout=20000);A.wait_for_timeout(300);good=A.evaluate(SEATS)=='3,3,0'
            except Exception:good=False
            ck(f'대기실 네 명({w}): {how}',good,f"{time.time()-t:.1f}초 {A.evaluate(SEATS)} {P.inner_text('#lState')}")
    for P in G:P.click('#wRdy')
    A.click('#wGs [data-g=suika]');A.wait_for_function("document.querySelector('#wGo').textContent.includes('4명')&&!document.querySelector('#wGo').disabled",timeout=15000);A.click('#wGo')
    for P in[A]+G:ok(P)
    for w,P,k in(('직접 연결',B,30),('중계',C,20)):
        fill(P,k);P.wait_for_timeout(1200);a=P.evaluate(S)
        for how in('새로고침','갑자기 꺼졌다 켬'):
            if how!='새로고침':P.evaluate(KILL)
            P.reload()
            try:t=ok(P,25);good=P.evaluate(S)==a and A.evaluate("game.party.length==3&&!game.left.size&&!game.done")
            except Exception:t=25;good=False
            ck(f'경기 네 명({w}): {how}',good,f"{t:.1f}초 {P.inner_text('#lState')}")
@test
def four_wait(E):
    # 둘이 겨루고 둘이 기다리는 꽉 찬 방: 기다리던 친구와 방장이 같이 새로고침해도 둘 다 돌아온다
    A=E.page(h=844);A.goto(U);A.click('#mOnline');A.click('#mk');A.wait_for_selector('#inv:enabled');l=A.inner_text('#link');G=[]
    for i in range(3):P=E.page(h=844,block_rtc=i==2);P.goto(l);P.wait_for_selector('#wRdy:visible',timeout=25000);G.append(P)
    B,C,D=G;B.click('#wRdy');A.click('#wGs [data-g=suika]');A.wait_for_selector('#wGo:enabled',timeout=15000);A.click('#wGo');ok(A);ok(B);A.wait_for_timeout(1500)
    for w,P in(('직접 연결',C),('중계',D)):
        P.evaluate("peerLink.peer=null;0");P.reload();A.reload();t=time.time()
        try:P.wait_for_function("match.in&&view=='wait'",timeout=20000);ok(A,25);ok(B,25);good=True
        except Exception:good=False
        ck(f'기다리던 친구({w})와 방장이 같이 새로고침',good and A.evaluate("match.guests.length===3&&new Set(match.guests).size===3&&match.round===1"),f"{time.time()-t:.1f}초 {A.evaluate('match.guests.length')} {P.inner_text('#lState')}")
@test
def early(E):
    # 시작하는 중(셋을 세는 동안)과 라운드 사이에는 담아 둔 판이 없다. 그때 새로고침해도 한 사람만 판에 남으면 안 된다
    ON="(()=>{const g=game||mini;return !!g&&!g.done&&(g.live||!!mini)&&!match.gone&&!(g.holdTo>Date.now())})()";WAIT="view=='wait'&&(match.host?match.guests.length>0&&!Object.keys(match.lostAt).length:match.in&&!match.gone)"
    def both(A,B,js,t=30):
        s=time.time()
        try:
            for P in(A,B):P.wait_for_function(js,timeout=t*1000)
            return time.time()-s
        except Exception:return None
    look=lambda A,B:[P.evaluate("[view,match.host,match.round,playKind(),!!(game||mini)?.done].join()") for P in(A,B)]
    def again(A,B):
        # 대기실로 돌아온 뒤 다시 시작할 수 있는지
        B.click('#wRdy');A.wait_for_selector('#wGo:enabled',timeout=9000);A.click('#wGo');return both(A,B,ON) is not None and A.evaluate("match.round")==B.evaluate("match.round")
    for gm in('suika','pang','coop','help','lab','omok'):
        A,(B,)=room(E,gm,wait=False);B.wait_for_function("view!='wait'",timeout=9000);B.reload();t=both(A,B,ON);ck(f'{gm}: 시작하는 중에 친구가 새로고침',t is not None and A.evaluate("match.round")==B.evaluate("match.round"),f'{t} {look(A,B)}');A.context.close();B.context.close()
    for gm in('suika','coop','omok'):
        A,(B,)=room(E,gm,wait=False);A.wait_for_function("view!='wait'",timeout=9000);A.reload();t=both(A,B,f"({WAIT})||{ON}");same=A.evaluate("view=='wait'")==B.evaluate("view=='wait'");ck(f'{gm}: 시작하는 중에 방장이 새로고침하면 둘이 같은 곳에',t is not None and same,f'{t} {look(A,B)} {B.inner_text("#wSub") if same else ""}')
        if A.evaluate("view=='wait'"):ck(f'{gm}: 고르던 놀이 그대로 다시 시작할 수 있음',A.evaluate("match.gm")==gm and again(A,B),look(A,B))
        A.context.close();B.context.close()
    # 라운드 사이
    A,(B,)=room(E,'suika');B.evaluate("game.me.dead=true;0");B.wait_for_function("game.done",timeout=9000);B.wait_for_timeout(600);B.reload();A.wait_for_function("match.round==2&&game.live",timeout=40000);t=both(A,B,ON+"&&match.round==2");ck('라운드 사이에 친구가 새로고침해도 다음 라운드로',t is not None and A.evaluate("series.wins.join()")=='1,0' and B.evaluate("series.wins.join()")=='0,1',[look(A,B),A.evaluate("series.wins.join()"),B.evaluate("series.wins.join()")])
    B.evaluate("game.me.dead=true;0");[P.wait_for_selector('#end',state='visible',timeout=30000) for P in(A,B)];ck('그 경기가 2 대 0으로 끝남','2 : 0' in A.inner_text('#eS') and '0 : 2' in B.inner_text('#eS'),[A.inner_text('#eS'),B.inner_text('#eS')]);A.context.close();B.context.close()
    A,(B,)=room(E,'suika');B.evaluate("game.me.dead=true;0");A.wait_for_function("game.done",timeout=9000);A.wait_for_timeout(600);A.reload();t=both(A,B,WAIT);ck('라운드 사이에 방장이 새로고침하면 둘 다 대기실로',t is not None,f'{t} {look(A,B)}');ck('그 뒤 다시 시작할 수 있음',t is not None and again(A,B),look(A,B))
@test
def tabs(E):
    A=E.page(h=844);A.goto(U);A.click('#mOnline');A.click('#mk');A.wait_for_selector('#inv:enabled');B=A.context.new_page();B.goto(A.inner_text('#link'));B.wait_for_selector('#wRdy:visible',timeout=25000);A.click('#wGs [data-g=coop]');B.click('#wRdy');A.wait_for_selector('#wGo:enabled');A.click('#wGo');ok(A);ok(B);n=[P.evaluate('myNick()') for P in(A,B)]
    A.evaluate("coopDrop(0,1,100);0");A.wait_for_timeout(1200);B.reload();ok(B);A.reload();ok(A);ok(B);ck('같은 브라우저 탭 두 개: 둘 다 새로고침해도 역할과 이름이 섞이지 않음',A.evaluate("match.host") and not B.evaluate("match.host") and n==[P.evaluate('myNick()') for P in(A,B)] and n[0]!=n[1],n);B.close();A.context.close()
    # 방을 만들어 둔 지 한참 뒤에 같은 브라우저의 다른 탭으로 들어온다: 표가 달라야 하고, 표가 같아지더라도(뒤에 가려져 오래 쉰 탭) 새로고침하면 그 판으로 돌아온다
    for w in('따로','같음'):
        A=E.page(h=844);A.goto(U);A.evaluate("hostRoom();0");A.wait_for_selector('#inv:enabled');A.wait_for_timeout(6500)
        if w=='같음':A.evaluate("(()=>{const f=rememberRoom;const o=Storage.prototype.setItem;Storage.prototype.setItem=function(k,v){if(k==='fp-room-h'){const r=JSON.parse(v);if(r)r.at-=60000;v=JSON.stringify(r)}return o.call(this,k,v)}})();0");A.wait_for_timeout(3500)
        B=A.context.new_page();B.goto(U+'?room='+A.evaluate("peerLink.code"));B.wait_for_selector('#wRdy:visible',timeout=25000);one=A.evaluate("match.who")==B.evaluate("match.who");B.click('#wRdy');A.wait_for_selector('#wGo:enabled');A.click('#wGo');ok(A);ok(B);A.wait_for_timeout(1200)
        try:B.reload();ok(B,20);ok(A,20);A.reload();ok(A,20);ok(B,20);good=True
        except Exception:good=False
        ck(f'같은 브라우저 탭 두 개, 표가 {w}: 둘 다 새로고침해도 이어짐',good and one==(w=='같음') and A.evaluate("match.host&&match.guests.length==1") and not B.evaluate("match.host"),[one,good]+[P.evaluate("[view,match.host,match.guests.length,match.in].join()") for P in(A,B)]);A.context.close()
@test
def omok(E):
    L="(mini?.live&&!mini.done&&!match.gone&&!(mini.holdTo>Date.now()))";G="JSON.stringify(mini.log)"
    A=E.page(h=844);A.goto(U);A.click('#mOnline');A.click('#mk');A.wait_for_selector('#inv:enabled');link=A.inner_text('#link');A.click('#wGs [data-g=omok]')
    B=E.page(h=844);B.goto(link);B.wait_for_selector('#wRdy:visible',timeout=25000);B.click('#wRdy');A.wait_for_function("!document.querySelector('#wGo').disabled",timeout=15000);A.click('#wGo')
    for P in(A,B):P.wait_for_function(L,timeout=25000)
    def turn():
        # 지금 차례인 사람이 다음 빈자리에 둔다
        n=A.evaluate("mini.log.length");c=[[6,6],[7,6],[6,8],[8,6],[4,4],[9,9],[2,2],[10,3]][n]
        for P in(A,B):
            if P.evaluate("omokMine()>=0"):P.evaluate(f"omokPut({c[1]}*13+{c[0]},mini.my);0");break
        for P in(A,B):P.wait_for_function(f"mini.log.length=={n+1}",timeout=8000)
    turn();turn();turn()
    for n,Rs in(('친구',[B]),('방장',[A]),('둘 다',[A,B])):
        a=A.evaluate(G);s=time.time();[P.reload() for P in Rs];[P.wait_for_function(L,timeout=45000) for P in(A,B)];ck('오목: '+n+' 새로고침',A.evaluate(G)==a==B.evaluate(G) and A.evaluate("match.host"),f'{time.time()-s:.1f}초');turn()
    a=A.evaluate(G);A.close();s=time.time();B.wait_for_function("match.host",timeout=40000);ck('오목: 방장이 사라지면 이어받음',B.evaluate(G)==a and not B.evaluate("mini.done"),f'{time.time()-s:.1f}초')
@test
def split(E):
    A,(B,)=room(E,'coop');A.evaluate("coopDrop(0,1,100);0");A.wait_for_timeout(1500)
    A.context.set_offline(True);A.evaluate("[...peerLink.conns].forEach(c=>c.close?.())");B.wait_for_function("match.host",timeout=40000);A.wait_for_timeout(1500);A.context.set_offline(False);A.evaluate("dispatchEvent(new Event('online'))");A.wait_for_function("!match.host",timeout=40000);ok(A,60);ok(B,30);ck('방장이 둘이 되면 옛 방장이 친구로 내려감',B.evaluate("match.host") and A.evaluate("game.co.turn.n")==B.evaluate("game.co.turn.n"))
if __name__=='__main__':
  with Env() as E:
    for f in T:
        if ONLY and ONLY not in f.__name__:continue
        try:f(E)
        except Exception as e:ck(f.__name__+' 끝까지 못 감',False,str(e).split('\n')[0][:150])
        for c in list(E.b.contexts):c.close()
    ck('자바스크립트 오류 없음',not E.errs,E.errs[:3])
  sys.exit(pang.bad>0)
