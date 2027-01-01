# 이번 주 축제: 첫 화면 단추, 축제 화면, 별 막대, 결과와 도장첩, 선물, 도전장, 주가 바뀔 때, 여덟 규칙, 화면 크기
import sys,json
from harness import Env
import pang
from pang import ck,shot
U='http://localhost:8123/'
# 2027-01-06(수) 12:00 한국 시각부터 시작하는 시계. __day를 더하면 날이 지난다
CLOCK="(()=>{const D=Date,b=Date.parse('2027-01-06T12:00:00+09:00'),t0=D.now();window.__day=+(localStorage.zzday||0);const now=()=>b+(D.now()-t0)+__day*864e5;window.Date=class extends D{constructor(...a){a.length?super(...a):super(now())}static now(){return now()}}})();"
def ready(P):P.wait_for_function('window.gameReady');P.wait_for_timeout(500)
def live(P):P.wait_for_function('game?.live&&!game.done',timeout=9000)
with Env() as E:
    P=E.page(h=797,scale=2,init=CLOCK);P.goto(U);ready(P);P.wait_for_timeout(900)
    f=P.evaluate("festNow().id");ck('첫 화면에 이번 주 축제 단추',P.is_visible('#festBtn') and P.evaluate("festNow().name") in P.get_attribute('#festBtn','aria-label'),P.get_attribute('#festBtn','aria-label'));ck('아직 안 했다는 점',P.is_visible('#festBtn u'));shot(P,'fest-home')
    P.evaluate("document.querySelector('#festBtn').click()");P.wait_for_timeout(600);shot(P,'fest-page');ck('축제 화면: 규칙과 별 점수',P.is_visible('#fest') and P.evaluate("festNow().rule")==P.inner_text('#fsRule') and len(P.query_selector_all('#fsGoal div'))==3,P.inner_text('#fsLeft'));ck('남은 시간: 수요일 낮이면 4일 11~12시간',P.inner_text('#fsLeft').startswith('4일 1'),P.inner_text('#fsLeft'))
    P.click('#fsGo');live(P);ck('3분짜리 판이 축제 규칙으로 시작',P.evaluate("[game.limit,game.me.fest,game.key]")==[180,f,'fest-'+f],P.evaluate("[game.limit,game.me.fest,game.key]"));ck('별 막대가 보임',P.is_visible('#festBar') and len(P.query_selector_all('#festBar i'))==3)
    s=P.evaluate("festNow().star");P.evaluate(f"game.me.score={s[0]};0");P.wait_for_timeout(500);shot(P,'fest-star');ck('별 점수를 넘으면 별이 켜짐',len(P.query_selector_all('#festBar i.on'))==1 and P.inner_text('#gn1')=='다음 별')
    P.evaluate(f"game.me.score={s[1]+5};game.limit=game.t+.2;0");P.wait_for_selector('#end',state='visible',timeout=9000);P.wait_for_timeout(1900);shot(P,'fest-end');ck('결과: 별 둘과 다음 별까지',len(P.query_selector_all('#eStars i.on'))==2 and '별 둘' in P.inner_text('#eT') and f'{s[2]-s[1]-5}점' in P.inner_text('#eS'),P.inner_text('#eS'))
    # 도전장: 축제 규칙까지 그대로
    k=P.evaluate("DARE.pack({s:game.seed,m:'fest-'+game.o.fest,p:game.me.score,c:myChar,n:myNick(),...DARE.thin(game.line)})");d=P.evaluate("k=>DARE.parse(k)",k);ck('도전장에 축제 이름이 들어감',d['m']=='fest-'+f and d['p']==s[1]+5,k[:40]);ck('도전장 단추가 있음',P.is_visible('#share'))
    P.click('#leave');P.wait_for_timeout(500);ck('나가면 축제 화면으로, 도장이 찍힘',P.is_visible('#fest') and P.evaluate("document.querySelectorAll('#fsBook .now small i.on').length")==2);P.click('#fsBack');P.wait_for_timeout(700);ck('첫 화면 단추의 별도 바뀌고 점은 사라짐',P.evaluate("document.querySelectorAll('#festBtn b i.on').length")==2 and not P.is_visible('#festBtn u'))
    Q=E.page(h=797,init=CLOCK+"localStorage.setItem('suika-nick','받은이');");Q.goto(U+'?dare='+k);ready(Q);Q.click('.notice .go');live(Q);ck('받은 사람도 같은 규칙과 같은 순서',Q.evaluate("[game.me.fest,game.limit,game.seed]")==[f,180,d['s']] and not Q.is_visible('#festBar'),Q.evaluate("[game.me.fest,game.limit,game.seed,game.me.cur]"));Q.context.close()
    # 별이 모이면 선물
    P.evaluate("saveBest('fest-'+FESTS[(FESTS.indexOf(festNow())+1)%8].id,1e5);0");P.evaluate("document.querySelector('#festBtn').click()");P.click('#fsGo');live(P);P.evaluate("game.limit=game.t+.2;0");P.wait_for_selector('#end',state='visible',timeout=9000);P.wait_for_timeout(800);ck('별 셋 이상: 축제 머리띠를 받음',P.evaluate("skinOpen(10)&&!!prog.ach.fest3") and '축제 손님' in P.inner_text('#eAch'),P.inner_text('#eAch').replace('\n',' '))
    # 다음 주 월요일이 되면 새 축제
    P.evaluate("localStorage.zzday='5'");P.reload();ready(P);P.wait_for_timeout(600);g=P.evaluate("festNow().id");ck('월요일이 되면 다른 축제, 점이 다시 생김',g!=f and P.is_visible('#festBtn u'),[f,g]);ck('지난 축제의 별은 그대로',P.evaluate(f"festStars(festOf('{f}'),festBest('{f}'))")==2)
    # 여덟 규칙을 모두 돌려 본다
    ids=P.evaluate("FESTS.map(f=>f.id)");bad=[]
    for i in ids:
        P.evaluate(f"startGame('solo',{{names:['나','다음 별'],sub:'fest',fest:'{i}',limit:FEST_TIME}});0");live(P);P.evaluate("window.__t=setInterval(()=>{const m=game?.me;if(!m||game.done)return;m.aim(aiChooseX(m,30));m.drop()},420);0");P.wait_for_timeout(5200 if i!='seed' else 14500);P.evaluate("clearInterval(__t);0")
        r=P.evaluate("({n:game.me.fs.length,s:game.me.score,g:game.me.engine.gravity,rot:document.getElementById('c1').style.rotate,sway:game.me.sway,seed:game.me.fs.filter(f=>f.l===SEED).length+game.me.pend,cool:game.me.comboLong,pair:game.me.cur===game.me.next,d:game.me.drops})");shot(P,'fest-'+i)
        if r['n']<3 or not r['d']:bad.append([i,r])
        if i=='moon':ck('달나라: 천천히 떨어짐',r['g']['y']<.6,r['g'])
        if i=='boat':ck('흔들배: 판과 중력이 같이 기움',bool(r['rot']) and abs(r['g']['x'])>0,[r['rot'],r['g']])
        if i=='seed':ck('씨앗 소동: 수박씨가 옴',r['seed']>0,r['seed'])
    ck('여덟 축제 모두 진행됨',not bad,bad);P.evaluate("startGame('solo',{names:['나','최고']});0");live(P);ck('다른 놀이에는 축제 규칙이 남지 않음',P.evaluate("[game.me.fest??null,document.getElementById('c1').style.rotate,document.getElementById('festBar').hidden]")==[None,'',True]);P.context.close()
    # 특별한 날: 설날(2027-02-07)에 처음 열면 도장과 선물을 한 번만 준다
    day=lambda d:f"/*day*/(()=>{{const D=Date,b=Date.parse('{d}T12:00:00+09:00'),t0=D.now(),now=()=>b+(D.now()-t0);window.Date=class extends D{{constructor(...a){{a.length?super(...a):super(now())}}static now(){{return now()}}}}}})();"
    Q=E.page(h=797,scale=2,init=day('2027-02-07'));Q.goto(U+'?room=ABCD12');ready(Q);Q.wait_for_timeout(1900);ck('초대로 들어왔을 때는 선물로 막지 않음',not Q.query_selector('.gift'))
    Q=E.page(h=797,scale=2,init=day('2027-02-07'));Q.goto(U);ready(Q);x=Q.evaluate('levelNow().xp');Q.wait_for_selector('.gift.day .go',timeout=6000);Q.wait_for_timeout(900);shot(Q,'day-gift');ck('설날에 열면 선물이 옴','설날' in Q.inner_text('.gift') and '떡국' in Q.inner_text('.gift'),Q.inner_text('.gift'))
    Q.click('.gift .go');ck('닫히고 경험치가 50 오름',not Q.query_selector('.gift') and Q.evaluate('levelNow().xp')-x==50,Q.evaluate('levelNow().xp')-x);Q.reload();ready(Q);Q.wait_for_timeout(2200);ck('같은 해에는 한 번만',not Q.query_selector('.gift'));Q.evaluate("openFest()");ck('기념일 도장첩에 찍힘',Q.evaluate("[...document.querySelectorAll('#fsDays>div')].filter(e=>!e.className).map(e=>e.innerText.trim()).join()")=='설날',Q.evaluate("document.querySelector('#fsDays').innerText"))
    Q=E.page(h=797,init=day('2027-02-10'));Q.goto(U);ready(Q);Q.wait_for_timeout(2200);ck('사흘이 지나면 주지 않음',not Q.query_selector('.gift'))
    # 화면 크기: 별 막대가 판이나 위쪽 막대를 덮지 않는다
    for w,h in((320,568),(375,667),(390,675),(390,797),(430,932),(768,1024)):
        P=E.page(w=w,h=h,init=CLOCK);P.goto(U);ready(P);P.wait_for_timeout(500);b=P.evaluate("(()=>{const r=e=>{const q=document.querySelector(e).getBoundingClientRect();return[q.left,q.top,q.right,q.bottom].map(Math.round)};return{b:r('#festBtn'),g:r('.hdr'),c:r('#mOnline')}})()");ok=b['b'][1]>=b['g'][3]-4 and b['b'][3]<=b['c'][1] and b['b'][2]<=w
        P.evaluate("startFest();0");live(P);P.wait_for_timeout(400);r=P.evaluate("(()=>{const r=e=>{const q=document.querySelector(e).getBoundingClientRect();return[q.left,q.top,q.right,q.bottom].map(Math.round)};return{f:r('#festBar'),c:r('#c1'),t:r('#mine')}})()");ck(f'{w}x{h}: 축제 단추와 별 막대가 제자리',ok and r['f'][1]>=r['t'][3]-2 and r['f'][3]<=r['c'][1]+12 and r['f'][2]<=w,[b,r]);P.context.close()
    ck('자바스크립트 오류 없음',not E.errs,E.errs[:3])
print('실패',pang.bad);sys.exit(pang.bad>0)
