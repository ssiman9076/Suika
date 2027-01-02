# v33을 내기 전 따로 한 검증(만든 사람이 아닌 눈으로 부수어 보기)에서 나온 결함이 다시 생기지 않는지. guard.py [묶음…]
# 기록 맞추기의 결함은 tests/account/story.test.mjs, 반격의 시간은 tests/rules.test.mjs에 있다
import sys,re,os
from harness import Env
import pang
from pang import ck,shot,live,room
U='http://localhost:8123/'
L=open(os.path.join(os.path.dirname(os.path.abspath(__file__)),'lifeline.py')).read()
FULL=re.search(r'^FULL="""(.*?)"""',L,re.M|re.S).group(1)
def seen(P,js,ms=8000):
    try:P.wait_for_function(js,timeout=ms);return True
    except Exception:return False
def open_(E,**k):
    P=E.page(h=797,**k);P.goto(U);P.wait_for_function('window.gameReady');return P
def duo(E,gm='help'):
    A,(B,)=room(E,gm);A.click('#wGo');live(A);live(B)
    for P in(A,B):P.evaluate("if(game.co)game.co.mission.goal=1e9,game.co.stormed=3,game.co.time=1e4;game.me.cool=1e9;0")
    return A,B
CO="(()=>Object.values(store.get('suika-rec',{}))[0]?.co||{})()"
back=lambda P:(P.evaluate("history.back();0"),P.wait_for_timeout(700))
with Env() as E:
    what=set(sys.argv[1:]) or {'back','guest','take','kill','card','turn','stat','odd'}
    if 'back' in what:
        A,(B,)=room(E,'help')
        for P,w in((B,'친구'),(A,'방장')):
            P.evaluate("openStat();0");P.wait_for_timeout(200);back(P);ck(f'대기실에서 {w}: 창을 열고 뒤로 가면 창만 닫힘',P.locator('.palbox').count()==0 and P.evaluate("view==='wait'"),P.evaluate('view'))
        ck('방은 그대로',B.evaluate('match.in') and A.evaluate("match.guests.length")==1 and A.evaluate("!!peerLink.code"));A.context.close();B.context.close()
        P=open_(E);P.evaluate("openSettings();openStat();0");P.wait_for_timeout(200);back(P);a=[P.locator('.palbox').count(),P.is_visible('#sndBox')];back(P);ck('설정 위의 통계 창: 한 번에 하나씩 닫힘',a==[0,True] and not P.is_visible('#sndBox') and P.evaluate("view==='home'"),a)
        P.evaluate("openSettings();openStat();0");P.wait_for_timeout(200);P.keyboard.press('Escape');P.wait_for_timeout(200);ck('Esc도 위의 창만 닫음',P.locator('.palbox').count()==0 and P.is_visible('#sndBox'));P.keyboard.press('Escape')
        P.evaluate("openDex('fruit');openFruit(1);0");P.wait_for_timeout(200);back(P);ck('도감의 과일 창에서 뒤로 가면 도감에 남음',P.locator('.palbox').count()==0 and P.evaluate("view==='dex'"),P.evaluate('view'));P.context.close()
    if 'guest' in what:
        # 함께 만들기의 친구는 그림만 본다: 그래도 둘의 기록이 쌓여야 한다
        A,B=duo(E,'coop');A.evaluate("game.me.merges+=14;game.me.made[9]+=1;0");A.wait_for_timeout(900);A.evaluate("game.co.best=1e9;0");[P.wait_for_selector('#end',state='visible',timeout=20000) for P in(A,B)];a,b=A.evaluate(CO),B.evaluate(CO);ck('함께 만들기: 두 사람의 기록이 같음',a['m']==b['m']>=14 and a['l']==b['l']==1 and a['p']==b['p']==1,[a,b]);ck('친구 목록에 나오고 판 수가 보임',B.evaluate("friendsList().length")==1 and '협동 1판' in B.evaluate("(()=>{const d=document.createElement('div');friendCard(d,'x',friendsList()[0]);return d.innerText||d.textContent})()"));A.context.close();B.context.close()
    if 'take' in what:
        A,B=duo(E);A.evaluate("game.me.merges=5;0");B.wait_for_timeout(900);A.goto('about:blank');ck('방장이 사라지면 친구가 이어받음',seen(B,"match.host",45000));r=B.evaluate("[!!game.co.fz,!!game.co.five]");A.goto(U);A.wait_for_function('window.gameReady');seen(A,"game?.live||!$('rejoin').hidden",30000);A.evaluate("game?.live||$('rejoin').hidden||$('rejoin').click();0")
        for P in(A,B):P.wait_for_function("game?.live&&!match.gone&&!(game.holdTo>Date.now())",timeout=45000);P.evaluate("game.co.mission.goal=1e9;game.co.stormed=3;game.me.cool=1e9;0")
        A.wait_for_timeout(1200);A.evaluate("game.me.made[7]++;0");B.wait_for_timeout(900);B.evaluate("game.me.made[7]++;0");ck('이어받은 뒤에도 협동 합체',r==[True,True] and seen(A,"game.co.fused.length===1") and seen(B,"game.co.fused.length===1"),r);B.evaluate("game.me.merges+=30;0");ck('이어받은 뒤에도 하이파이브',seen(A,"game.co.fv.ph===1",5000) or A.evaluate("game.co.fv.k")>0,A.evaluate("game.co.fv"));A.context.close();B.context.close()
    if 'kill' in what:
        # 구조가 끝난 바로 그 순간에 앱이 꺼진 것처럼: 이때부터 판을 담지 못하게 하고 새로고침
        for who in('구한 쪽','구해진 쪽'):
            A,B=duo(E);[P.evaluate("SAVE.time=60;SAVE.pull=30;0") for P in(A,B)];B.evaluate(FULL+"(game.me)");seen(A,"rescueView(0)?.kind==='help'");A.evaluate("game.me.made[4]+=6;0");[seen(P,"rescueView(0)?.kind==='pull'") for P in(A,B)];A.wait_for_timeout(700)
            K=A if who=='구한 쪽' else B;K.evaluate("(()=>{const o=Storage.prototype.setItem;Storage.prototype.setItem=function(k,v){if(/^(fp-play|suika-play)/.test(k))return;return o.call(this,k,v)}})()");[P.evaluate("rescuePress(0);0") for P in(A,B)];ok=seen(A,"game.co.saves===1") and seen(B,"game.co.saved===1");K.reload();live(K,40000);[seen(P,"!match.gone&&!(game.holdTo>Date.now())",30000) for P in(A,B)];A.wait_for_timeout(2500);[P.evaluate("rescuePress(0);0") for P in(A,B)];A.wait_for_timeout(2500);r=[A.evaluate(CO).get('s'),B.evaluate(CO).get('g')];ck(f'구조 직후 {who}의 앱이 꺼져도 한 번만 셈',ok and r==[1,1],r);A.context.close();B.context.close()
    if 'card' in what:
        P=open_(E);r=P.evaluate("Object.keys(REPLAY.TONE).filter(k=>!REPLAY.TONE[k]?.[1])");ck('명장면마다 카드 색',r==[] and P.evaluate("['rescue','fuse'].every(k=>REPLAY.TONE[k])"),r)
        P.evaluate("store.set('fp-coop',{...growth(),fu:{'twin|m1~1':{n:'<!--',a:Date.now(),s:1,m:'복숭아 다섯',c:1}}});openDex('found');0");P.wait_for_timeout(300);ck('친구 닉네임의 꺾쇠가 도감을 깨지 않음',P.locator('#dxBody>div[class]').count()+P.locator('#dxBody>div:not([class])').count()>=18 and '<!--님과' in P.inner_text('#dxBody'),P.locator('#dxBody>div').count());P.context.close()
    if 'turn' in what:
        A,B=duo(E,'suika')
        for P in(A,B):P.evaluate("game.t0-=40000;0")
        A.evaluate("series.wins=[1,0];0");B.evaluate("series.wins=[0,1];0");B.evaluate("game.me.score=170;0");A.evaluate("game.me.score=20;0");A.wait_for_timeout(900);A.evaluate("game.me.score=200;0");A.wait_for_timeout(700);B.evaluate("game.me.dead=true;0");[seen(P,"!document.querySelector('#end').hidden",20000) for P in(A,B)];x=A.evaluate("friendsList()[0].x");ck('150점을 뒤집은 것이 가장 큰 역전으로 남음',x['cb']==150,x['cb']);A.context.close();B.context.close()
    if 'stat' in what:
        A,B=duo(E);B.wait_for_timeout(1700);a=B.evaluate("STAT.data.n");B.wait_for_timeout(1700);B.reload();live(B,30000);B.wait_for_timeout(2500);b=B.evaluate("STAT.data.n");ck('경기 중 새로고침해도 시작과 참가를 한 번만 셈',b.get('start|help')==1 and b.get('join')==1,[a,b]);A.context.close();B.context.close()
    if 'odd' in what:
        n=len(E.errs);A,B=duo(E);A.evaluate("(()=>{const o=peerLink.presence;peerLink.presence=function(p){return o.call(this,p?.co?{...p,co:{...p.co,sg:[4,0,5],fu:['x',9],al:'?'}}:p)}})();0");B.wait_for_timeout(1500);ck('방장이 이상한 값을 보내도 화면이 멈추지 않음',B.evaluate("game.live&&!game.done") and len(E.errs)==n,E.errs[n:n+2]);A.context.close();B.context.close()
        P=open_(E);P.evaluate("store.set('suika-rec',{'@abcdefghijklmnop':{r:[3,1,0],at:Date.now(),n:'바다',ids:['@abcdefghijklmnop'],x:{d:1,h:[],fc:{9:[1,3]},wk:[0,0,0,0],ch:12}}});openPal('@abcdefghijklmnop');0");P.wait_for_timeout(300);ck('모르는 캐릭터의 기록이 있어도 친구 창이 열림',P.locator('.palbox').count()==1);P.evaluate("document.querySelector('.palbox [data-t=duel]').click();document.querySelector('.palbox').remove();0")
        P.evaluate("startGame('solo',{names:['나','최고 기록'],sub:'quirk',rule:'quirk'});0");live(P);P.evaluate("game.me.drops=9;game.me.score=55;for(const [l,x] of [[0,60],[6,180]])Object.assign(game.me.add(l,x,500),{age:3,hit:true});saveSolo(true);showScreen('home');0");P.wait_for_timeout(300);ck('별난 과일을 이어 할 때 제 이름이 보임','별난 과일' in P.inner_text('#soloBack'),P.inner_text('#soloBack'));P.context.close()
        P=E.page(w=797,h=390);P.goto(U);P.wait_for_function('window.gameReady');P.evaluate("startCoop('help','local',{mission:'peach',level:'easy'});0");P.wait_for_timeout(1500);ck('가로로 든 채 마주 앉아 협동하면 세로로 돌려 달라고 함',P.is_visible('#turn') and P.evaluate("game.t")<=0);P.context.close()
    ck('자바스크립트 오류 없음',not E.errs,E.errs[:3])
print('실패',pang.bad);sys.exit(pang.bad>0)
