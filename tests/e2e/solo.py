# 혼자 하던 판 이어하기: 앱이 꺼지거나 나가도 판이 남아 있고, 펼치면 그대로이며, 끝나면 지워진다
import json,os,sys,time
from harness import Env
bad=0;U='http://localhost:8123/';SHOT=os.environ.get('SHOTS')
def ck(n,ok,d=''):
    global bad;bad+=not ok;print('통과' if ok else '실패','|',n,'|',d if d!='' else '',flush=True)
def shot(P,n):
    if SHOT:P.screenshot(path=f'{SHOT}solo-{n}.jpg',type='jpeg',quality=72)
LIVE="game?.live&&!game.done&&!(game.back>0)"
PLAY="window.__t=setInterval(()=>{const m=game?.me;if(!m||!game.live||game.done||game.back>0)return;m.aim(aiChooseX(m,30));m.drop()},260);0"
# 판을 견줄 값. 과일은 종류와 자리(1px 단위), 나머지는 그대로
LOOK="(()=>{const b=game.me;return{s:b.score,t:Math.round(game.t),cur:b.cur,next:b.next,picks:b.picks,lucks:b.lucks,it:b.items.join(),g:Math.round(b.gauge),dr:b.drops,mg:b.merges,made:b.made.join(),fs:b.fs.map(f=>[f.l,Math.round(f.x),Math.round(f.y)].join(':')).sort().join(' ')}})()"
NEXT="(()=>{const b=game.me,a=[];for(let i=0;i<8;i++)a.push(b.pick());return a.join()})()" # 앞으로 나올 과일 여덟(보고 나면 판을 버린다)
def boot(P):P.goto(U);P.wait_for_function('window.gameReady');P.wait_for_timeout(250)
SAVED="soloSaves()[0]?.me.fs.map(f=>[f[0],Math.round(f[1]),Math.round(f[2])].join(':')).sort().join(' ')" # 저장된 것. 담은 뒤 꺼지기까지 과일이 더 구르므로 화면이 아니라 이것과 견준다
def near(a,b):
    fa,fb=[[list(map(int,x.split(':'))) for x in q['fs'].split()] for q in(a,b)]
    return len(fa)==len(fb) and [x[0] for x in fa]==[x[0] for x in fb] and all(abs(p[1]-q[1])<4 and abs(p[2]-q[2])<4 for p,q in zip(sorted(fa),sorted(fb)))
same=lambda a,b:all(a[k]==b[k] for k in a if k not in('fs','t','g')) and 0<=b['t']-a['t']<=2 and abs(a['g']-b['g'])<=3 # 견줄 값을 읽은 뒤 꺼지기까지 시간은 조금 흐르고 게이지는 조금 준다
with Env() as E:
    P=E.page(h=797,scale=2);boot(P);ck('처음에는 단추가 없음',not P.is_visible('#soloBack'))
    P.click('#mSolo');P.wait_for_function(LIVE,timeout=9000);P.evaluate(PLAY);P.wait_for_function("game.me.score>150",timeout=60000);P.evaluate("clearInterval(window.__t);0");P.wait_for_timeout(2600);a=P.evaluate(LOOK)
    # 앱이 갑자기 꺼짐: 창이 닫힌다는 말도 없이
    P.evaluate("window.saveSolo_=1;addEventListener('pagehide',()=>{});0");boot(P);txt=P.inner_text('#soloBack');ck('첫 화면에 이어하기와 점수',P.is_visible('#soloBack') and f"{a['s']:,}점" in txt,txt);shot(P,'home')
    a['fs']=P.evaluate(SAVED);P.click('#soloBack');P.wait_for_function("view==='game'&&game.back>0",timeout=4000);P.wait_for_timeout(300);ck('셋을 세는 동안 판이 보이고 멈춰 있음',P.is_visible('#cnt') and not P.evaluate("!!game.live"),P.inner_text('#cnt'));shot(P,'count');b=P.evaluate(LOOK)
    ck('점수, 다음 과일, 아이템, 게이지, 시간이 그대로',same(a,b),{k:(a[k],b[k]) for k in a if k!='fs' and a[k]!=b[k]});ck('과일이 모두 같은 자리에',near(a,b),f"{len(a['fs'].split())}개")
    P.wait_for_function(LIVE,timeout=6000);P.evaluate("game.me.aim(180);game.me.drop();0");P.wait_for_timeout(900);ck('이어서 떨어뜨릴 수 있음',P.evaluate("game.me.drops")==a['dr']+1)
    # 앞으로 나올 과일과 아이템 운이 처음부터 한 판과 같다
    seed=P.evaluate("game.seed");n=P.evaluate("game.me.picks");u=P.evaluate("game.me.lucks");q=P.evaluate(f"(()=>{{const b=new Board(360,520,{seed},{{solo:true,fair:true}});while(b.picks<{n})b.pick();while(b.lucks<{u})b.luckOf();return [Array.from({{length:8}},()=>b.pick()).join(),[b.luckOf(),b.luckOf()].join()]}})()");r=P.evaluate("(()=>{const b=game.me;return [Array.from({length:8},()=>b.pick()).join(),[b.luckOf(),b.luckOf()].join()]})()");ck('앞으로 나올 과일과 아이템 운도 그대로',q==r,[q,r])
    # 나가기
    boot(P);P.click('#soloBack');P.wait_for_function(LIVE,timeout=9000);P.evaluate("game.me.drops+=5;game.me.aim(90);game.me.drop();0");P.wait_for_timeout(700);P.click('#quit');ck('나가기 물음에 판이 남는다고 알려 줌','남아 있어요' in P.inner_text('#askD'),P.inner_text('#askD'));d=P.evaluate("game.me.drops");P.click('#askY');P.wait_for_timeout(300);ck('나가면 첫 화면에 이어하기',P.evaluate("view")=='home' and P.is_visible('#soloBack'),P.inner_text('#soloBack'));P.click('#soloBack');P.wait_for_timeout(400);ck('나가기 바로 전 판 그대로',P.evaluate("game.me.drops")==d)
    # 끝나면 지워지고 보상은 한 번만
    P.wait_for_function(LIVE,timeout=9000);g0=P.evaluate("prog.games|0");P.evaluate("game.me.dead=true;0");P.wait_for_selector('#end',state='visible',timeout=15000);ck('끝나면 지워지고 한 판으로 셈',P.evaluate("store.get('fp-solo',[]).length")==0 and P.evaluate("prog.games|0")==g0+1,[P.evaluate("store.get('fp-solo',[]).length"),g0,P.evaluate("prog.games|0")]);P.evaluate("document.querySelector('.gift,.found')?.remove();0");P.click('#leave');P.wait_for_timeout(300);ck('첫 화면에 단추가 없음',not P.is_visible('#soloBack'));P.context.close()
    # 놀이마다
    starts=[('타임어택',"startTime()"),('오늘의 도전',"startDaily()"),('카오스',"startGame('solo',{names:['나','최고 기록'],sub:'chaos',rule:'chaos'})"),('연구소',"startGame('solo',{names:['나','최고 기록'],sub:'lab',rule:'lab'})")]
    P=E.page(h=797);boot(P);fests=P.evaluate("FESTS.map(f=>[f.id,f.name])");starts+=[('축제 '+n,f"startGame('solo',{{names:['나','다음 별'],sub:'fest',fest:'{i}',limit:FEST_TIME}})") for i,n in fests]
    k=P.evaluate("DARE.pack({s:12345,m:'solo',p:400,c:2,n:'친구',step:1,line:[10,40,90,160,260,400]})");starts.append(('도전장',f"startDare('{k}')"))
    no=[]
    for name,js in starts:
        boot(P);P.evaluate("store.set('fp-solo',[]);0");P.evaluate(js+";0");P.wait_for_function(LIVE,timeout=9000);P.evaluate(PLAY);P.wait_for_timeout(3600);P.evaluate("clearInterval(window.__t);0");P.wait_for_timeout(900)
        try:P.wait_for_function("game.me.fs.every(f=>f.hit&&Math.hypot(f.vx,f.vy)<12)&&game.me.ct<=0",timeout=6000) # 구르던 과일이 읽은 뒤에 합쳐지면 견줄 수 없다
        except Exception:pass
        P.evaluate("saveSolo(true);0");a=P.evaluate(LOOK);lim=P.evaluate("game.limit");pair=P.evaluate("game.me.pair??null");rs=P.evaluate("[game.rs,game.dare?.p??0].join()");boot(P)
        if not P.is_visible('#soloBack'):no.append((name,'단추 없음'));continue
        t=P.inner_text('#soloBack');a['fs']=P.evaluate(SAVED);P.click('#soloBack');P.wait_for_timeout(300);b=P.evaluate(LOOK);ok=same(a,b) and near(a,b) and P.evaluate("game.limit")==lim and P.evaluate("game.me.pair??null")==pair and P.evaluate("[DARE_AT(),game.dare?.p??0].join()".replace('DARE_AT()','game.dare?DARE.at(game.dare,game.me.drops):game.rs'))==rs
        P.wait_for_function(LIVE,timeout=9000);P.evaluate(PLAY);P.wait_for_timeout(700)
        if not ok or P.evaluate("game.me.drops")<=a['dr']:no.append((name,t,{x:(a[x],b[x]) for x in a if a[x]!=b[x] and x!='fs'},near(a,b)))
    ck(f'놀이 {len(starts)}가지 모두 이어짐',not no,no[:3])
    # 여러 놀이를 하다 말면 가장 최근 것이 첫 화면에, 셋까지만 담는다
    boot(P);P.evaluate("store.set('fp-solo',[]);0")
    for name,js in starts[:4]:P.evaluate(js+";0");P.wait_for_function(LIVE,timeout=9000);P.evaluate("game.me.drops=5;game.me.drop();0");P.wait_for_timeout(500);P.evaluate("quitGame();showScreen('home');0")
    ck('가장 최근 놀이가 보이고 셋까지만',P.evaluate("soloSaves().length")==3 and '연구소' in P.inner_text('#soloBack'),P.inner_text('#soloBack'))
    # 새로 시작해도 하던 판을 덮어쓰지 않는다: 높은 점수의 판을 남기고, 새 판이 끝나면 전에 하던 판이 다시 나온다
    P.evaluate("store.set('fp-solo',[]);0")
    for sc in(5000,40,30,20):P.evaluate("startGame('solo',{names:['나','최고 기록']});0");P.wait_for_function(LIVE,timeout=9000);P.evaluate(f"game.me.drops=9;game.me.score={sc};0");P.wait_for_timeout(150);P.evaluate("quitGame();0")
    v=P.evaluate("soloSaves().map(r=>r.s)");P.click('#soloBack');P.wait_for_function(LIVE,timeout=9000);P.evaluate("game.me.dead=true;0");P.wait_for_selector('#end',state='visible',timeout=15000);P.evaluate("quitGame();0");w1=P.evaluate("soloSaves().map(r=>r.s)");ck('새 판을 여러 번 시작해도 점수가 높은 판이 남고, 끝내면 그것이 다시 나옴',v==[20,40,5000] and w1==[40,5000],[v,w1,P.inner_text('#soloBack')])
    P.evaluate("startGame('solo',{names:['나','최고 기록']});0");P.wait_for_function(LIVE,timeout=9000);P.evaluate("game.me.drop();0");P.wait_for_timeout(300);P.click('#quit');q0=P.inner_text('#askD');P.click('#askY');ck('막 시작한 판은 담지 않음','기록되지 않아요' in q0 and P.evaluate("soloSaves().length")==2,P.evaluate("soloSaves().map(r=>r.s)"))
    # 하루가 지나거나 깨진 것은 권하지 않는다
    P.evaluate("store.set('fp-solo',soloSaves().map(r=>({...r,at:Date.now()-9e7})));drawRejoin();0");ck('하루가 지나면 권하지 않음',not P.is_visible('#soloBack'))
    w=[]
    for v in('null','{}','[null]','[{}]','[{"v":1}]','5','{bad','[{"v":1,"at":%d,"o":{},"me":{"fs":[],"made":[]}}]'%(time.time()*1000),'[{"v":1,"at":%d,"o":{"sub":"fest","fest":"없는것"},"me":{"fs":[[99,1,1]],"made":[]}}]'%(time.time()*1000)):
        P.evaluate("v=>localStorage.setItem('fp-solo',v)",v);boot(P)
        if P.is_visible('#soloBack'):P.click('#soloBack');P.wait_for_timeout(500)
        if not P.evaluate("['home','game'].includes(view)&&document.getElementById('fatal').hidden"):w.append(v[:40])
    ck('깨진 저장에도 멈추지 않음',not w,w);P.context.close()
    # 컴퓨터와 하는 경기와 리그: 두 판, 이긴 라운드, 경기 흐름까지
    BOTH="(()=>{const f=b=>[b.score,b.drops,b.sent,b.pend,b.made.join(),b.items.join(),Math.round(b.sp),b.cur,b.next].join('/');return[f(game.me),f(game.op),series.wins.join(),series.n,series.chars.join(),mark.rounds,game.me.event||'']})()"
    for name,js,label in(('컴퓨터',"newSeries([3,5]);startGame('ai',{names:['나','보통'],lv:LEVELS[1],rule:'pang'})",'컴퓨터와 하던 경기'),('리그',"startRival(0)",'리그 콩알 닌자')):
        P=E.page(h=797);boot(P);P.evaluate(js+";0");P.wait_for_function(LIVE,timeout=15000);P.evaluate(PLAY);P.wait_for_timeout(6500);P.evaluate("clearInterval(window.__t);0");P.wait_for_timeout(700);P.evaluate("saveSolo(true);0");a=P.evaluate(BOTH);P.evaluate("Object.defineProperty(document,'hidden',{get:()=>false});window.saveSolo=()=>{};0");fl=P.evaluate("mark.flow.at(-1).p.length");boot(P);t=P.inner_text('#soloBack').replace('↩','').strip();ck(f'{name}: 첫 화면에 이어하기',label in t and '0 대 0' in t,t);P.click('#soloBack');P.wait_for_timeout(350);b=P.evaluate(BOTH)
        # 담은 바로 뒤에도 컴퓨터가 한 번 더 둘 수 있어, 저장된 값과 견준다
        ck(f'{name}: 두 판과 라운드가 그대로',a==b or (a[0]==b[0] and a[2:]==b[2:]),[x for x in zip(a,b) if x[0]!=x[1]]);ck(f'{name}: 소개 없이 바로 판이 보임',not P.is_visible('#intro') and P.is_visible('#cnt'));P.wait_for_function(LIVE,timeout=9000);P.wait_for_timeout(1500);ck(f'{name}: 경기 흐름도 이어짐',P.evaluate("mark.flow.length")==1 and P.evaluate("mark.flow[0].p.length")>=fl,[fl,P.evaluate("mark.flow.map(r=>r.p.length)")])
        # 라운드가 끝난 바로 뒤에 꺼지면 다음 라운드부터
        P.evaluate("game.op.dead=true;0");P.wait_for_function("game.done",timeout=5000);P.wait_for_timeout(500);boot(P);t=P.inner_text('#soloBack').replace('↩','').strip();P.click('#soloBack');P.wait_for_function(LIVE,timeout=15000);ck(f'{name}: 라운드 사이에 꺼지면 다음 라운드부터','1 대 0' in t and P.evaluate("[series.wins.join(),series.n,mark.rounds,game.t<2].join()")=='1,0,2,1,true',[t,P.evaluate("[series.wins.join(),series.n,mark.rounds,game.t].join()")])
        P.evaluate("game.op.dead=true;0");P.wait_for_selector('#end',state='visible',timeout=20000);ck(f'{name}: 끝나면 2 대 0, 저장이 지워짐',P.evaluate("series.wins.join()")=='2,0' and P.evaluate("soloSaves().length")==0 and (name!='리그' or P.evaluate("lgHas(0,'a')&&lgHas(0,'b')")),P.inner_text('#eS'));P.context.close()
    # 컴퓨터전: 다른 앱을 보고 돌아오면 셋을 세고 이어진다
    P=E.page(h=797);boot(P);P.evaluate("startGame('ai',{names:['나','컴퓨터'],lv:1,chars:[0,1]});0");P.wait_for_function("game.live",timeout=15000);P.evaluate("(()=>{const h=v=>Object.defineProperty(document,'hidden',{get:()=>v,configurable:true});window.__h=h;h(true);dispatchEvent(new Event('visibilitychange'))})()");P.wait_for_timeout(3300);P.evaluate("__h(false);dispatchEvent(new Event('visibilitychange'));0");P.wait_for_timeout(200);z=P.evaluate("[game.back>0,game.me.frozen,game.op.frozen]");t0=P.evaluate("game.t");P.wait_for_timeout(1000);ck('돌아오면 셋을 세는 동안 둘 다 멈춤',z==[True]*3 and P.evaluate("game.t")==t0 and P.is_visible('#cnt'),z);P.wait_for_function(LIVE,timeout=5000);P.wait_for_timeout(600);ck('그 뒤 이어짐',P.evaluate("game.t")>t0 and not P.evaluate("game.me.frozen||game.op.frozen"));P.context.close()
    ck('자바스크립트 오류 없음',not E.errs,E.errs[:3])
print('실패',bad);sys.exit(bad>0)
