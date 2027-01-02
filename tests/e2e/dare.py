# 도전장: 혼자 한 결과를 링크로 보내고, 다른 휴대폰에서 같은 순서로 겨루고, 답장을 받는 것까지
import sys,os,time
from harness import Env,leave
OUT=os.environ.get('SHOTS','/tmp/s/');os.makedirs(OUT,exist_ok=True);bad=0
def ck(name,ok,d=''):
    global bad;bad+=not ok;print('통과' if ok else '실패','|',name,'|',d if d!='' else '',flush=True)
SHARE="Object.defineProperty(navigator,'share',{configurable:true,value:async(d)=>{window.__sent=d}});"
def phone(E,nick,w=390,h=797,init=''):return E.page(w=w,h=h,scale=2,init=SHARE+f"if(!localStorage.zz){{localStorage.zz=1;localStorage.setItem('suika-nick','{nick}')}}"+init)
U='http://localhost:8123/'
def shot(q,n):q.wait_for_timeout(500);q.screenshot(path=OUT+n+'.png')
def live(q):q.wait_for_function("game&&game.live&&!game.done",timeout=25000)
# 정해진 자리에 차례로 떨어뜨린다. 사람처럼 쉬는 시간을 두고
def play(q,n,xs):
    for i in range(n):q.evaluate("x=>{const b=game.me;b.aim(x);b.cool=0;b.drop()}",xs[i%len(xs)]);q.wait_for_timeout(170)
def end(q,score=None):
    if score is not None:q.evaluate("s=>{game.me.score=s}",score);q.wait_for_timeout(120)
    q.evaluate("game.me.dead=true;0");q.wait_for_selector('#end:not([hidden])',timeout=15000);q.wait_for_timeout(300)
    try:q.wait_for_function("document.getElementById('es0').textContent===String(game.me.score)",timeout=5000) # 점수가 올라가는 연출이 끝날 때까지
    except Exception:pass
with Env() as E:
    A=phone(E,'율떵이');A.goto(U);A.click('#mSolo');live(A);play(A,24,[60,120,180,240,300]);orderA=A.evaluate("game.me.drops");end(A)
    p=A.evaluate("game.me.score");ck('혼자 한 뒤 도전장 단추',A.is_visible('#share') and A.inner_text('#share')=='친구에게 도전장 보내기',p);shot(A,'d1-solo-end')
    A.click('#share');A.wait_for_function("!!window.__sent");s=A.evaluate('__sent');url=s['url'];ck('공유 글과 링크',f'{p:,}점' in s['text'] and '?dare=1.' in url,f"{s['text']} | {len(url)}글자");ck('이 휴대폰에 보낸 것으로 남음',A.evaluate("Object.keys(store.get('fp-dare-sent',{})).length")==1)
    # 받은 친구: 처음 온 사람(놀이 방법을 본 적 없음)
    B=phone(E,'귤대장',w=360,h=640);B.goto(url);B.wait_for_selector('.dare .card');ck('도전장을 열면 이름과 점수',B.inner_text('.dare b')=='율떵이님의 도전장' and B.inner_text('.dare strong')==f'{p:,}점' and 'dare' not in B.url,B.inner_text('.dare p'));shot(B,'d2-open')
    B.click('.dare .alt');B.wait_for_timeout(200);B.evaluate("showScreen('home')");B.wait_for_timeout(200);ck('나중에를 누르면 첫 화면 알림으로 남음',B.is_visible('#news') and B.inner_text('#newsT')=='율떵이님의 도전장',B.inner_text('#newsS'));shot(B,'d3-news')
    B.click('#newsGo');live(B);ck('같은 씨앗으로 시작',B.evaluate("game.seed")==A.evaluate("game.seed"));ck('밧줄과 상대 친구가 보임',B.evaluate("!$('rope').hidden&&!$('pe1').hidden&&$('gn1').textContent")=='율떵이',B.inner_text('#ropeTxt'))
    a=A.evaluate("DARE.parse(new URL(__sent.url).searchParams.get('dare')).line");n=max(12,next((i+1 for i,v in enumerate(a) if v>0),12));play(B,n,[300,200,100]);B.wait_for_timeout(300);g=B.evaluate("[game.rs,DARE.at(game.dare,game.me.drops)]");ck('친구의 그때 점수가 따라 올라감',g[0]==g[1]==(a[n-1] if B.evaluate("game.dare.step")==1 else g[1]) and g[0]>0,[g,a[:14]]);shot(B,'d4-play')
    # 같은 과일 순서: 두 사람이 받은 과일을 견준다
    seq="(s)=>{const b=new Board(360,520,s,{solo:true,fair:true,ch:-1}),o=[];for(let i=0;i<40;i++)o.push(b.cur),b.cur=b.next,b.next=b.pick();return o.join()}"
    ck('과일 순서가 같음',A.evaluate(seq,A.evaluate("game.seed"))==B.evaluate(seq,B.evaluate("game.seed")))
    end(B,p+120);ck('이기면: 제목, 두 점수, 차이',B.inner_text('#eT')=='율떵이님을 이겼어요!' and B.inner_text('#es0')==str(p+120) and B.inner_text('#es1')==str(p) and '120점 차이' in B.inner_text('#eGap'),B.inner_text('#eS'));ck('이긴 친구가 크게 보임',B.is_visible('#cer') and not B.is_visible('#eC'));ck('답장 단추',B.inner_text('#share')=='답장 보내기' and B.inner_text('#again')=='다시 도전하기');ck('혼자 하기 최고 기록으로도 남음',B.evaluate("getBest('solo')")==p+120);shot(B,'d5-win')
    B.click('#share');B.wait_for_function("!!window.__sent");r=B.evaluate('__sent');ck('답장 글','이겼어요' in r['text'],r['text'])
    # 다시 도전하면 또 같은 순서
    s0=B.evaluate("game.seed");B.click('#again');live(B);ck('다시 도전해도 같은 순서',B.evaluate("game.seed")==s0 and B.evaluate("!!game.dare"));end(B,max(1,p-30));ck('지면: 제목과 단추',B.inner_text('#eT')=='아쉽게 못 넘었어요' and B.inner_text('#share')=='내 점수도 보내기');shot(B,'d6-lose')
    B.query_selector('.gift') and B.click('.gift .go') # 새로 생긴 꾸미기 선물이 먼저 뜨기도 한다
    B.click('#leave');B.click('#tbFriend');B.wait_for_selector('#frDare .ps');ck('친구 탭에 받은 도전장과 내 최고 점수','율떵이' in B.inner_text('#frDare') and f'{p+120:,}점' in B.inner_text('#frDare') and '이겼어요' in B.inner_text('#frDare'),B.inner_text('#frDare').replace('\n',' '));shot(B,'d7-list');ck('해 본 도전장은 알림으로 다시 뜨지 않음',not B.is_visible('#news'))
    # 답장을 받은 사람
    A.goto(r['url']);A.wait_for_selector('.dare .card');ck('답장: 졌으면 차이를 알려 줌',A.inner_text('.dare b')=='귤대장님의 답장이 왔어요' and f'내 {p:,}점을 120점 차이로' in A.inner_text('.dare p'),A.inner_text('.dare p'));shot(A,'d8-reply');A.click('.dare .go');live(A);ck('답장에서 바로 다시 겨룸',A.evaluate("game.dare.n")=='귤대장');leave(A)
    # 2분 승부
    A.evaluate("showScreen('home')");A.evaluate("window.__sent=null");A.click('#qTime');live(A);play(A,6,[80,200]);A.evaluate("game.t=61;0");A.wait_for_timeout(200);A.evaluate("game.me.score=Math.max(game.me.score,300);game.t=119.9;0");A.wait_for_selector('#end:not([hidden])',timeout=15000);A.wait_for_timeout(300);A.click('#share');A.wait_for_function("!!window.__sent");t=A.evaluate('__sent')
    C=phone(E,'감사해');C.goto(t['url']);C.wait_for_selector('.dare .card');ck('2분 승부 도전장','2분 승부' in C.inner_text('.dare p'));C.click('.dare .go');live(C);ck('2분 제한도 그대로',C.evaluate("game.limit")==120);C.evaluate("game.t=60;0");C.wait_for_timeout(200);x=C.evaluate("game.rs");C.evaluate("game.t=118;0");C.wait_for_timeout(250);y=C.evaluate("game.rs");ck('시간에 맞춰 친구 점수가 올라감',0<=x<=y,[x,y]);leave(C)
    # 오늘의 도전: 다시 해도 같은 순서, 도전장도 보낼 수 있음
    C.evaluate("showScreen('home')");C.click('#qDay');live(C);z=C.evaluate("game.seed");end(C,50);ck('오늘의 도전에서도 보낼 수 있음',C.is_visible('#share'));C.click('#again');live(C);ck('오늘의 도전은 다시 해도 같은 순서',C.evaluate("game.seed")==z and C.evaluate("game.o.sub")=='daily');leave(C)
    # 카오스·연구소, 0점에는 단추가 없다
    C.evaluate("startGame('solo',{names:['나','최고'],sub:'chaos',rule:'chaos'});0");live(C);end(C,500);ck('카오스에는 도전장 단추가 없음',not C.is_visible('#share'));C.evaluate("startGame('solo',{names:['나','최고 기록']});0");live(C);end(C,0);ck('0점이면 단추가 없음',not C.is_visible('#share'))
    # 잘린 링크, 나쁜 이름
    D=phone(E,'디');D.goto(url[:-9]);D.wait_for_selector('.notice');ck('잘린 링크는 까닭을 알려 줌','잘린' in D.inner_text('.notice'),D.inner_text('.notice p'))
    k=D.evaluate("DARE.pack({s:5,m:'solo',p:900,c:1,n:'<img src=x onerror=__x=1>'.slice(0,10),step:1,line:[1,2]})");D.goto(U+'?dare='+k);D.wait_for_selector('.dare b');ck('이름의 코드는 글자로만 보임','<img' in D.inner_text('.dare b') and not D.evaluate('window.__x'));D.click('.dare .alt');D.evaluate("openFriends()");ck('목록에서도 글자로만','<img' in D.inner_text('#frDare') and D.locator('#frDare img').count()==0)
    ck('자바스크립트 오류 없음',not E.errs,E.errs[:4])
print('실패',bad);sys.exit(bad>0)
