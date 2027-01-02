# 과일 마을 리그, 경기 흐름, 선물 상자, 들어갈 때와 끝날 때의 연출
import sys
from harness import Env,leave
import pang
from pang import ck,shot,room
U='http://localhost:8123/'
def ready(P):P.wait_for_function('window.gameReady');P.wait_for_timeout(500)
def live(P,t=12000):P.wait_for_function('game?.live&&!game.done',timeout=t)
def nogift(P):P.evaluate("document.querySelector('.gift')?.remove();0")
def end(P,w,rounds='[1,0]',extra=''):
    P.evaluate(f"{extra};series.wins={rounds};finishGame({w},'친구 과일판이 가득 찼어요');0");P.wait_for_selector('#end',state='visible',timeout=9000)
with Env() as E:
    P=E.page(h=797,scale=2);P.goto(U);ready(P);P.click('#mAi');P.wait_for_timeout(400);ck('컴퓨터 화면에 리그와 연습 상대',P.is_visible('#lgOpen') and P.locator('#lvs [data-lv]').count()==4 and '1번째 상대' in P.inner_text('#lgCard'),P.inner_text('#lgOpen').replace('\n',' '));shot(P,'lg-level')
    P.click('#lgOpen');P.wait_for_timeout(400);ck('첫 상대만 열려 있음',P.evaluate("[...document.querySelectorAll('#lgList>div>button')].map(b=>+!b.disabled).join('')")=='10000000' and '???' in P.inner_text('#lgList'),P.inner_text('#lgSum'));shot(P,'lg-list')
    P.click('[data-go="0"]');P.wait_for_timeout(300);P.click('#cGo');P.wait_for_timeout(60);ck('들어갈 때 동그란 창',P.locator('.iris').count()==1);live(P);ck('동그란 창은 저절로 사라짐',P.locator('.iris').count()==0);ck('상대의 실력과 이름',P.evaluate("[game.names[1],game.o.sub,game.o.lg,series.chars[1],game.key]")==['콩알 닌자','league',0,6,None],P.evaluate("[game.names[1],game.o.sub,game.o.lg,series.chars[1],game.key]"))
    # 지면 별 없이 다시 도전
    end(P,1,'[0,1]');P.wait_for_timeout(400);nogift(P);ck('지면 별이 없고 다시 도전',P.locator('#eStars i.on').count()==0 and P.inner_text('#again')=='다시 도전하기' and '빨라요' in P.inner_text('#eS'),P.inner_text('#eS'));P.wait_for_timeout(1600);nogift(P);P.click('#again');live(P);ck('다시 같은 상대',P.evaluate('game.o.lg')==0)
    ck('지고 나면 친구들이 줄을 당겨 줌',P.evaluate("game.me.score===60&&lgLost(0)===1&&lgLost(1)===0&&Math.abs(tugNow()-.15)<1e-9"),P.evaluate("[game.me.score,tugNow()]"));P.evaluate("store.set('fp-lgtry',{i:0,n:9});0");ck('아무리 져도 네 번까지만',P.evaluate("lgLost(0)")==4);P.evaluate("store.set('fp-lgtry',{i:0,n:1});0");leave(P);P.wait_for_timeout(300);P.evaluate("openLeague(0);0");P.wait_for_timeout(300);shot(P,'lg-cheer');ck('응원을 화면에 알려 줌','줄을 60점 당겨 놓고' in P.inner_text('#lgList .now'),P.inner_text('#lgList .now'));P.evaluate("startRival(0);0");live(P)
    # 2:0, 씨앗 목표까지: 별 셋
    P.evaluate("mark.sent=50;0");end(P,0);P.wait_for_timeout(700);shot(P,'lg-win');ck('별 셋과 다음 상대',P.locator('#eStars i.on').count()==3 and P.inner_text('#again')=='다음 상대 만나기' and P.evaluate("leagueStars()")==3 and P.evaluate("lgLost(0)")==0,P.inner_text('#eRec'));P.wait_for_timeout(2300);nogift(P);P.click('#again');P.wait_for_timeout(500);ck('다음 상대가 열려 있음',P.evaluate("lgNext()")==1 and P.is_visible('[data-go="1"]'))
    # 1:1에서 이기면 둘째 별은 없다. 진 경기의 목표는 세지 않는다
    P.evaluate("startRival(1);0");live(P);ck('셰프는 아이템 두 개를 더 들고 옴',P.evaluate("game.op.items.join()")=='10,5,9',P.evaluate("game.op.items.join()"));end(P,0,'[1,1]');P.wait_for_timeout(300);ck('2:1로 이기면 첫째 별만',P.evaluate("[lgHas(1,'a'),lgHas(1,'b'),lgHas(1,'c')]")==[True,False,False]);P.wait_for_timeout(2400);nogift(P)
    # 상대마다 다른 규칙
    for i,js,want in((2,"game.me.event+game.op.event",'smallsmall'),(4,"game.me.event",'slip'),(5,"game.op.event",'tilt'),(6,"game.op.guard>8&&!(game.me.guard>0)",True),(7,"game.me.rule+(game.op.sp>=50)",'chaostrue')):
        P.evaluate(f"startRival({i});0");live(P);v=P.evaluate(js);ck(P.evaluate(f"RIVALS[{i}].name")+': '+P.evaluate(f"RIVALS[{i}].twist"),v==want,v)
    P.evaluate("startRival(3);0");live(P);ck('불꽃 귤은 필살기가 1.3배 빨리 참',P.evaluate("Math.abs(game.op.spRate[1]/game.me.spRate[1]-1.3)<1e-9"));P.evaluate("series.n=2;startGame('ai',{...game.o});0");live(P);ck('둘째 라운드에도 그대로',P.evaluate("Math.abs(game.op.spRate[1]/game.me.spRate[1]-1.3)<1e-9&&game.o.lg===3"))
    # 컴퓨터가 실제로 두면서 경기 흐름이 쌓이는지
    P.evaluate("newSeries([0,1]);startGame('ai',{names:['나','불꽃 귤'],rule:'pang',lv:lgLevel(RIVALS[3]),sub:'league',lg:3});window.__t=setInterval(()=>{const m=game?.me;if(!m||game.done||!game.live)return;m.aim(aiChooseX(m,40));m.drop()},500);0");live(P);P.wait_for_timeout(9000);P.evaluate("game.me.sp=100;game.me.useSpecial();0");P.wait_for_timeout(1500);P.evaluate("clearInterval(__t);0");f=P.evaluate("({n:mark.flow.at(-1).p.length,t:game.t,e:mark.flow.at(-1).e,last:mark.flow.at(-1).p.at(-1),now:game.me.score-game.op.score})");ck('1초마다 점수 차이를 적음',abs(f['n']-f['t'])<2 and len(f['e'])>=1,f)
    end(P,0);P.wait_for_timeout(600);ck('결과에 경기 흐름',P.is_visible('#flow canvas') and P.evaluate("(()=>{const c=document.querySelector('#flow canvas'),d=c.getContext('2d').getImageData(0,0,c.width,c.height).data;let n=0;for(let i=3;i<d.length;i+=4)n+=d[i]>200;return n>2000})()"));ck('나머지 기록은 접혀 있다가 누르면 펼쳐짐',not P.is_visible('#stats div:nth-of-type(6)'));P.wait_for_timeout(2400);nogift(P);P.click('#stats');ck('펼침',P.is_visible('#stats div:nth-of-type(6)'));shot(P,'lg-flow');P.context.close()
    # 네 명을 이기면 밀짚모자가 선물 상자에서 나온다. 바로 쓰기
    P=E.page(h=797,scale=2,init="/*gift*/if(!localStorage.zz){localStorage.zz=1;localStorage.setItem('suika-best',JSON.stringify({lg0a:1,lg1a:1,lg2a:1}));localStorage.setItem('suika-prog',JSON.stringify({games:2,ach:{first:1}}))};");P.goto(U);ready(P);P.evaluate("startRival(3);0");live(P);end(P,0);P.wait_for_selector('.gift',timeout=6000);
    while P.locator('.gift b').inner_text()!='밀짚모자':P.click('.gift .alt');P.wait_for_timeout(200)
    P.wait_for_timeout(1100);shot(P,'lg-gift');ck('선물 상자: 밀짚모자','리그 도전자' in P.inner_text('.gift p'),P.inner_text('.gift').replace('\n',' '));P.click('.gift .go');P.wait_for_timeout(300);ck('바로 쓰기를 누르면 입음',P.evaluate("prog.skin")==12 and P.locator('.gift').count()==0);P.reload();ready(P);ck('다시 열어도 입고 있음',P.evaluate("prog.skin")==12);P.context.close()
    # 혼자 하기가 끝나면 남은 과일이 하나씩 터지고, 그동안 점수가 바뀌지 않는다
    P=E.page(h=797);P.goto(U);ready(P);P.evaluate("startGame('solo',{names:['나','최고']});0");live(P);P.evaluate("for(const[l,x]of[[5,60],[5,120],[3,200],[3,240],[1,300],[1,320],[7,180]])game.me.add(l,x,200);game.me.score=321;game.me.cool=1e9;0");P.wait_for_timeout(120);P.evaluate("game.limit=game.t;0");P.wait_for_function('game.done');n0=P.evaluate("game.me.fs.length");P.wait_for_timeout(750);n1=P.evaluate("game.me.fs.length");s=P.evaluate("game.me.score");P.wait_for_selector('#end',state='visible',timeout=6000);P.wait_for_timeout(900);ck('끝나면 남은 과일이 차례로 터짐',n0>=4 and n1<n0 and P.evaluate("game.me.fs.length")==0,[n0,n1]);ck('그동안 점수는 그대로, 결과와 같음',P.evaluate("game.me.score")==s and P.inner_text('#es0')==str(s),[s,P.inner_text('#es0')])
    # 누르면 기다리지 않고 바로 결과
    P.click('#again');live(P);P.evaluate("for(let i=0;i<20;i++)game.me.add(i%5,30+i*15,200);game.limit=game.t;0");P.wait_for_function('game.done');P.wait_for_timeout(560);P.mouse.click(195,400);P.wait_for_timeout(250);ck('누르면 바로 결과',P.is_visible('#end'));P.context.close()
    # 과일 친구마다 다른 몸짓: 공격할 때 한 번, 결과 화면에서는 되풀이하다가 창이 닫히면 멈춘다. 움직임 줄이기에서는 하지 않는다
    P=E.page(h=797);P.goto(U);ready(P);ck('공격과 기쁨의 몸짓이 여덟 가지씩 서로 다름',P.evaluate("[POSES.hit,POSES.joy].map(l=>new Set(l.map(m=>JSON.stringify(m))).size).join()")=='8,8');P.evaluate("newSeries([6,1]);startGame('ai',{names:['나','컴'],rule:'pang',lv:LEVELS[0]});0");live(P);P.evaluate("window.own=e=>e.getAnimations().filter(a=>!a.animationName&&a.playState==='running').length;faces[0].busy=0;react(0,1,900);0");ck('공격하면 내 친구가 몸짓을 함',P.evaluate("own($('pe0'))")==1);P.wait_for_timeout(900);ck('한 번만 하고 제자리로',P.evaluate("own($('pe0'))")==0)
    end(P,0);P.wait_for_timeout(300);ck('결과에서 이긴 친구와 진 친구의 몸짓',P.evaluate("[...$('cer').children].map(own).join()")=='1,1');P.evaluate("document.querySelectorAll('.gift').forEach(e=>e.remove());showScreen('home');0");P.wait_for_timeout(700);ck('결과 창이 닫히면 멈춤',P.evaluate("[...$('cer').children].map(own).join()")=='0,0')
    P.emulate_media(reduced_motion='reduce');P.evaluate("newSeries([0,1]);startGame('ai',{names:['나','컴'],rule:'pang',lv:LEVELS[0]});0");live(P);P.evaluate("faces[0].busy=0;react(0,1,900);0");ck('움직임 줄이기에서는 몸짓이 없음',P.evaluate("own($('pe0'))")==0);P.context.close()
    # 온라인에서는 선물 상자가 방해하지 않고, 경기 흐름은 두 쪽이 서로 반대
    A,(B,)=room(E,'pang');A.click('#wGo');live(A,20000);live(B,20000);A.evaluate("game.me.score=90;0");B.evaluate("game.me.score=30;0");A.wait_for_timeout(8000);a,b=[Q.evaluate("mark.flow.at(-1).p.at(-1)") for Q in(A,B)];ck('온라인: 내가 앞선 만큼 친구는 뒤짐',a==60 and b==-60,[a,b])
    ck('자바스크립트 오류 없음',not E.errs,E.errs[:3])
print('실패',pang.bad);sys.exit(pang.bad>0)
