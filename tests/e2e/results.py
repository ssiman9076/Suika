# 경기가 끝나는 여러 가지 모습마다 두 사람의 기록이 맞는지: 무효, 일찍 나감, 겨루다 나감, 라운드 사이에 나감, 오목, 세 명. results.py [이름 일부]
import sys,json
from harness import Env
import pang
from pang import ck,shot
U='http://localhost:8123/';ONLY=sys.argv[1] if len(sys.argv)>1 else ''
REC="(()=>{const q=store.get('suika-rec',{}),f=Object.values(q);return {g:prog.games,w:prog.wins,l:prog.losses,d:prog.draws|0,st:prog.streak,xp:levelNow().xp-Object.keys(prog.ach).length*20-Math.floor(prog.merges/40)-(prog.qd|0)*20,f:f.length?f[0].r.join():''}})()"
OLD="localStorage.setItem('suika-prog',JSON.stringify({games:10,wins:6,losses:4,streak:4,bestStreak:4,ach:{first:1},made:[]}));"
def room(E,gm,n=1):
    P=[E.page(h=797,init=(OLD if not i else '')+f"localStorage.setItem('suika-nick','{'방장 친구 셋째'.split()[i]}');") for i in range(n+1)];A=P[0];A.goto(U);A.evaluate("hostRoom();0");A.wait_for_function("peerLink.code",timeout=20000);A.evaluate("g=>{document.querySelector(`#wGs [data-g=${g}]`).click()}",gm)
    for Q in P[1:]:Q.goto(U+'?room='+A.evaluate("peerLink.code"));Q.wait_for_selector('#wRdy:visible',timeout=25000);Q.click('#wRdy')
    A.wait_for_function(f"$('wGo').textContent.includes('{'시작' if n==1 else str(n+1)+'명'}')&&!$('wGo').disabled",timeout=15000);A.click('#wGo')
    for Q in P:Q.wait_for_function("(game?.live&&!game.done)||mini?.live",timeout=25000)
    return P
def play(P,t=40,mine=9,pts=120):
    # 실제로 겨룬 것처럼: 시각, 합친 수, 점수
    for Q in P:Q.evaluate("([t,m,s])=>{game.t0=Date.now()-t*1000;game.t=t;game.me.merges=m;game.me.score=s}",[t,mine,pts])
    P[0].wait_for_timeout(700)
def quit(Q):Q.evaluate("quitGame();0");Q.wait_for_timeout(500)
def done(Q):Q.wait_for_selector('#end',state='visible',timeout=12000)
T=[]
def test(f):T.append(f);return f
@test
def void(E):
    A,B=room(E,'suika');play([A,B]);a=A.evaluate(REC);A.evaluate("finishGame(3,'연결이 너무 오래 끊겼어요');0");done(A);r=A.evaluate(REC);ck('연결이 끊겨 승부를 못 낸 판: 판 수, 패배, 연승, 경험치, 전적이 그대로',r==a,[a,r]);ck('결과에 까닭이 나옴','승부를 못 냈어요' in A.inner_text('#eT') and '전적에 넣지' in A.inner_text('#eS'),A.inner_text('#eS'))
@test
def early(E):
    A,B=room(E,'suika');A.wait_for_timeout(1500);a=A.evaluate(REC);b=B.evaluate(REC);quit(B);done(A);ra,rb=A.evaluate(REC),B.evaluate(REC);ck('시작하자마자 나감: 두 사람 모두 기록되지 않음',ra==a and rb==b,[ra,rb]);ck('이겼다고 하지 않고 까닭을 알려 줌','상대가 나가서 끝났어요' in A.inner_text('#eT') and '전적에 넣지' in A.inner_text('#eS') and '부전승' not in A.inner_text('#eS'),A.inner_text('#eS'))
@test
def idle(E):
    # 외부 검증에서 나온 경우: 아무것도 하지 않고 기다리기만 했다
    A,B=room(E,'suika');play([A,B],t=75,mine=0,pts=0);a=A.evaluate(REC);quit(B);done(A);ck('가만히 있다가 얻은 부전승은 세지 않음',A.evaluate(REC)==a,A.evaluate(REC))
@test
def late(E):
    A,B=room(E,'suika');play([A,B]);B.evaluate("prog.streak=3;0");a=A.evaluate(REC);b=B.evaluate(REC);B.click('#quit');B.wait_for_selector('#ask:visible');ck('나가기 전에 진 것으로 기록된다고 알려 줌','진 것으로 기록되고' in B.inner_text('#askD'),B.inner_text('#askD'));B.click('#askY');B.wait_for_timeout(500);done(A);ra,rb=A.evaluate(REC),B.evaluate(REC)
    ck('겨루다 나감: 남은 사람은 1승',[ra[k]-a[k] for k in('g','w','l','st','xp')]==[1,1,0,1,25] and ra['f']=='1,0,0',ra);ck('겨루다 나감: 나간 사람은 1패, 연승이 끊기고 경험치는 없음',[rb[k]-b[k] for k in('g','w','l','xp')]==[0,0,1,0] and rb['st']==0 and rb['f']=='0,1,0',rb);ck('부전승이라고 나옴','부전승' in A.inner_text('#eS'),A.inner_text('#eS'))
@test
def between(E):
    for w,X,Y in(('친구가',1,0),('방장이',0,1)):
        P=room(E,'suika');S=P[Y];L=P[X];a,b=S.evaluate(REC),L.evaluate(REC);L.evaluate("game.me.dead=true;0");[Q.wait_for_function("game.done&&game.mid",timeout=9000) for Q in P];S.wait_for_timeout(1700);quit(L);done(S);ra,rb=S.evaluate(REC),L.evaluate(REC);S.wait_for_timeout(5500)
        ck(w+' 라운드 사이에 나감: 부전승과 몰수패',[ra['w']-a['w'],rb['l']-b['l'],ra['f'],rb['f']]==[1,1,'1,0,0','0,1,0'] and S.is_visible('#end') and S.evaluate("$('roundBox').hidden&&view==='game'"),[ra,rb,S.evaluate("view")]);[Q.context.close() for Q in P]
@test
def gone(E):
    # 끊긴 상대를 기다리다 나가는 것은 진 것이 아니다
    A,B=room(E,'suika');play([A,B]);a=A.evaluate(REC);B.evaluate("peerLink.peer=null;0");B.goto(U+'about.html');A.wait_for_function("lostNow()",timeout=20000);quit(A);ck('끊긴 상대를 기다리다 나가면 그대로',A.evaluate(REC)==a,A.evaluate(REC))
@test
def party(E):
    P=room(E,'suika',2);play(P);A,B,C=P;b=B.evaluate(REC);quit(B);A.wait_for_timeout(600);rb=B.evaluate(REC);ck('세 명: 하다가 나간 사람은 1패',rb['l']-b['l']==1 and rb['g']==b['g'],rb);a=A.evaluate(REC);c=C.evaluate(REC);C.evaluate("game.me.dead=true;0");done(A);ra,rc=A.evaluate(REC),C.evaluate(REC);ck('세 명: 끝까지 남으면 1승, 탈락하면 1패',ra['w']-a['w']==1 and rc['l']-c['l']==1 and rc['g']-c['g']==1,[ra,rc]);[Q.context.close() for Q in P]
    P=room(E,'suika',2);A.wait_for_timeout(300) if False else P[0].wait_for_timeout(600);a=P[0].evaluate(REC);quit(P[1]);quit(P[2]);done(P[0]);ck('세 명: 둘이 바로 나가면 우승이 아님',P[0].evaluate(REC)==a and '우승' not in P[0].inner_text('#eT'),P[0].inner_text('#eT')+P[0].inner_text('#eS'))
@test
def omok(E):
    L="[6*13+6,7*13+7,5*13+6,8*13+7,4*13+2,2*13+2]"
    for n,name,want in((2,'두 수만 두고',['','']),(6,'세 수씩 두고',['1,0,0','0,1,0'])):
        A,B=room(E,'omok');A.evaluate(f"(()=>{{const f=mini.first;mini.log={L}.slice(0,{n}).map((c,i)=>c<<2|(f+i)%2)}})();0");B.wait_for_function(f"mini.log.length=={n}",timeout=9000);quit(B);done(A);R="Object.values(omokRecords().r).map(x=>x.r.join()).join()";r=[Q.evaluate(R) for Q in(A,B)];ck(f'오목: {name} 나감',r==want,[r,A.inner_text('#eT'),A.inner_text('#eS')]);[Q.context.close() for Q in(A,B)]
@test
def twins(E):
    # 이름이 같은 두 사람: 전적이 섞이지 않고, 이름으로만 세던 옛 기록은 물어본 다음에 잇는다
    OLDREC="localStorage.setItem('suika-rec',JSON.stringify({친구:{r:[5,1,0],at:5000}}));"
    A=E.page(h=797,init="localStorage.setItem('suika-nick','방장');"+"if(!localStorage.zz){localStorage.zz=1;"+OLDREC+"}");A.goto(U);A.evaluate("hostRoom();0");A.wait_for_function("peerLink.code",timeout=20000);url=U+'?room='+A.evaluate("peerLink.code")
    B=E.page(h=797,init="localStorage.setItem('suika-nick','친구');");B.goto(url);A.wait_for_selector('#duoCard:visible',timeout=25000);ck('이름이 같은 옛 기록이 있으면 같은 친구인지 물음','같은 친구인가요' in A.inner_text('#duoCard') and '5승 1패' in A.inner_text('#duoCard'),A.inner_text('#duoCard').replace('\n',' '));shot(A,'twin');A.click('#duoCard .go');A.wait_for_timeout(200);ck('같은 친구라고 하면 이어짐','5승 1패' in A.inner_text('#duoCard') and A.evaluate("friendsList().length")==1,A.inner_text('#duoCard').replace('\n',' '));ck('답했을 뿐인데 기록 화면이 열리지 않음',A.query_selector('.palbox') is None)
    B.click('#wBack') if B.is_visible('#wBack') else None;B.context.close();A.wait_for_function("match.guests.length===0",timeout=30000)
    C=E.page(h=797,init="localStorage.setItem('suika-nick','친구');");C.goto(url);C.wait_for_selector('#wRdy:visible',timeout=25000);A.wait_for_timeout(600);ck('이름이 같은 다른 사람에게는 그 기록이 보이지 않음',not A.is_visible('#duoCard') or '5승' not in A.inner_text('#duoCard'));A.evaluate("document.querySelector('#wGs [data-g=suika]').click()");C.click('#wRdy');A.wait_for_selector('#wGo:enabled',timeout=15000);A.click('#wGo');[Q.wait_for_function("game?.live&&!game.done",timeout=25000) for Q in(A,C)];play([A,C]);quit(C);done(A);f=A.evaluate("friendsList().map(s=>s.n+' '+s.r.join())");ck('두 사람의 전적이 따로 쌓임',sorted(f)==['친구 1,0,0','친구 5,1,0'],f)
@test
def clock(E):
    # 결과가 나온 뒤에는 시계와 안내가 움직이지 않는다
    A,B=room(E,'suika');play([A,B]);quit(B);done(A);t=A.evaluate("[game.t,$('time').textContent]");A.wait_for_timeout(3200);u=A.evaluate("[game.t,$('time').textContent]");ck('끝난 뒤 시계가 멈춰 있음',t==u,[t,u]);ck('끝난 뒤 다시 연결한다는 안내가 없음',A.evaluate("$('msg')?.hidden??true"))
if __name__=='__main__':
    with Env() as E:
        for f in T:
            if ONLY and ONLY not in f.__name__:continue
            try:f(E)
            except Exception as e:ck(f.__name__+' 끝까지 못 감',False,str(e).split('\n')[0][:160])
            for c in list(E.b.contexts):c.close()
        ck('자바스크립트 오류 없음',not E.errs,E.errs[:3])
    print('실패',pang.bad);sys.exit(pang.bad>0)
