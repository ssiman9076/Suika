# 과일 오목 통합 테스트. 실행: CHROME=/usr/bin/google-chrome python3 tests/e2e/omok.py [화면 저장 폴더]
import os,sys
sys.path.insert(0,os.path.dirname(os.path.abspath(__file__)))
from harness import Env,leave
SHOT=sys.argv[1] if len(sys.argv)>1 else None
bad=0
def ck(name,ok,d=''):
    global bad;bad+=not ok;print('통과' if ok else '실패',name,'|',d,flush=True)
def shot(P,n):
    if SHOT:P.screenshot(path=f'{SHOT}/{n}.png')
def live(P):P.wait_for_function("mini&&mini.live",timeout=15000)
def end(P,t=9000):P.wait_for_selector('#end',state='visible',timeout=t)
def tap(P,x,y):
    r=P.locator('#mc').bounding_box();k=r['width']/13;P.mouse.click(r['x']+(x+.5)*k,r['y']+(y+.5)*k)
def put(P,x,y):
    P.wait_for_function("omokMine()>=0",timeout=9000);tap(P,x,y);P.click('#mGo')
with Env() as E:
    q=E.page(h=844);q.goto('http://localhost:8123/');shot(q,'home')
    # 오목
    q.click('#mOmok');shot(q,'omenu');q.click('#mhM [data-m=local]');live(q)
    for i in range(4):put(q,3+i,5);put(q,3+i,6)
    tap(q,3,5);ck('오목: 이미 둔 자리는 고를 수 없음',q.evaluate("mini.pick")==-1)
    tap(q,7,5);q.wait_for_timeout(200);shot(q,'omok');q.click('#mGo');end(q);ck('오목: 한 폰으로 둘이, 다섯 개로 승리',q.inner_text('#eT')=='1번 승리!',q.inner_text('#eS'))
    q.click('#again');live(q);ck('오목: 다음 판은 다른 사람이 먼저',q.inner_text('#mT')=='2번 차례');leave(q,'#mQuit')
    q.click('#mhM [data-m=ai2]');live(q)
    for i in range(3):
        q.wait_for_function("omokMine()>=0",timeout=9000);c=q.evaluate("omokBoard(mini.log).indexOf(-1)");put(q,c%13,c//13)
    q.wait_for_function("mini.log.length>=6",timeout=9000);ck('오목: 컴퓨터가 번갈아 둠',True,q.evaluate("mini.log.length"));leave(q,'#mQuit');q.click('#mhBack')
    q.context.close()
    # 판 모양, 미리 보기 끄기, 판 밖에서 떼기, 두 손가락, 이어하기, 비김
    q=E.page(320,568,scale=2);q.goto('http://localhost:8123/');q.click('#mOmok');q.click('#mhM [data-m=local]');live(q)
    q.evaluate("""window.pt=(n,x,y,id=7)=>{const r=$('mc').getBoundingClientRect(),k=r.width/13;$('ma').dispatchEvent(new PointerEvent(n,{pointerId:id,pointerType:'touch',clientX:r.left+x*k,clientY:r.top+y*k,bubbles:true,cancelable:true}))};0""")
    names=[]
    for i in range(4):names.append(q.evaluate("JSON.parse(localStorage.getItem('fp-omok-theme')||'\"wood\"')"));q.wait_for_timeout(150);shot(q,'theme-'+names[-1]);q.click('#mSkin')
    ck('오목: 판 모양 네 가지가 돌아가며 저장됨',names==['wood','farm','night','winter'] and q.evaluate("localStorage.getItem('fp-omok-theme')")=='"wood"',names)
    q.evaluate("pt('pointerdown',5.4,5.5)");a=q.evaluate("mini.pick");q.evaluate("pt('pointerdown',2.5,2.5,8);pt('pointermove',2.5,2.5,8)");b=q.evaluate("mini.pick");q.wait_for_timeout(100);shot(q,'loupe320')
    q.evaluate("pt('pointermove',-2,5.5);pt('pointerup',-2,5.5)");ck('오목: 둘째 손가락은 무시, 판 밖에서 떼면 취소',a==b==5*13+5 and q.evaluate("mini.pick")==-1 and q.evaluate("mini.log.length")==0,[a,b])
    q.evaluate("pt('pointerdown',5.4,5.5);pt('pointerup',5.4,5.5)");q.wait_for_timeout(150);ck('오목: 확인을 켜면 떼어도 놓이지 않음',q.evaluate("mini.log.length")==0 and q.is_enabled('#mGo'));q.click('#mGo')
    q.evaluate("OPT.omokConfirm=false;mini.putAt=0;pt('pointerdown',6.5,5.5)");ck('오목: 확인을 끄면 떼기 전에는 안 놓임',q.evaluate("mini.log.length")==1);q.evaluate("pt('pointerup',6.5,5.5);pt('pointerdown',8.5,8.5);pt('pointerup',8.5,8.5)");ck('오목: 떼면 놓이고, 두 번 톡톡은 한 번만',q.evaluate("mini.log.join()")==f"{(5*13+5)*4},{(5*13+6)*4+1}",q.evaluate("mini.log.join()"))
    q.wait_for_timeout(350);q.evaluate("pt('pointerdown',7.5,7.5);pt('pointercancel',7.5,7.5);pt('pointerdown',7.5,7.5);pt('pointermove',7.5,-3);pt('pointerup',7.5,-3)");ck('오목: 끊기거나 밖에서 떼면 안 놓임',q.evaluate("mini.log.length")==2)
    q.evaluate("OPT.omokConfirm=true");s1=q.evaluate("JSON.stringify(omokSave())");q.evaluate("showScreen('home')");ck('오목 이어하기: 판을 되살리고 이어 둠',q.evaluate("omokSave()")is None and q.evaluate("s=>omokRestore(JSON.parse(s))",s1) and q.evaluate("mini.live&&mini.log.length")==2 and q.evaluate("JSON.stringify(omokSave()).replace(/,.left.*/,'')")==s1.split(',"left')[0]);put(q,8,8);ck('오목 이어하기: 이어서 놓임',q.evaluate("mini.log.length")==3)
    ck('오목 이어하기: 망가진 값은 무시',q.evaluate("omokRestore({v:1})")==False and q.evaluate("mini.log.length")==3)
    # 다섯이 안 나오게 판을 채워 비김 화면
    q.evaluate("(()=>{const b=[];for(let i=0;i<169;i++){const x=i%13,y=i/13|0;b.push(((x>>1)+y)&1)}const z=[[],[]];b.forEach((p,i)=>z[p].push(i));const l=[];mini.log=[];let t=0;while(z[t].length){l.push(z[t].pop()*4+t);t^=1}window.rest=[...z[0],...z[1]];for(const i of rest)l.push(i*4+(b[i]));mini.log=l})()")
    end(q);q.wait_for_timeout(500);shot(q,'draw');ck('오목: 판이 차면 비김',q.inner_text('#eT')=='비겼어요',q.inner_text('#eS'));q.click('#again');live(q);ck('오목: 비긴 뒤 한 판 더',q.evaluate("mini.log.length")==0)
    # 컴퓨터가 생각하는 동안 화면이 멈추지 않는지(어려움, 6배 느린 기기 흉내)
    leave(q,'#mQuit');q.click('#mhM [data-m=ai2]');live(q);q.context.new_cdp_session(q).send('Emulation.setCPUThrottlingRate',{'rate':6})
    q.evaluate("(()=>{const f=omokThink;window.runs=[];window.tot=[];omokThink=(...a)=>{const t=f(...a),r=t.run;t.run=(ms)=>{if(t.done)return true;const s=performance.now(),d=r(ms);runs.push(performance.now()-s);if(d)tot.push(t.info.used);return d};return t}})()")
    for i in range(6):
        q.wait_for_function("mini.done||omokMine()>=0",timeout=15000)
        if q.evaluate("mini.done"):break
        q.evaluate("omokPut(omokMove(omokBoard(mini.log),0,[1],1),0)")
    q.wait_for_function("mini.done||omokMine()>=0",timeout=15000);r=q.evaluate("[Math.max(...runs),runs.sort((a,b)=>a-b)[runs.length>>1],Math.max(...tot),runs.length]");ck('오목: 6배 느린 기기에서도 조금씩 나눠 생각',r[1]<25 and r[3]>6,'조각 최대 %.1f, 중앙 %.1f, 한 수 합계 최대 %.0fms, %d조각'%tuple(r));q.context.close()
    q=E.page(h=844,scale=2);q.goto('http://localhost:8123/');q.click('#mOmok');q.click('#mhM [data-m=local]');live(q);r=q.locator('#mc').bounding_box();k=r['width']/13
    q.evaluate("(([x,y])=>{const o={pointerId:7,pointerType:'touch',bubbles:true,cancelable:true};$('ma').dispatchEvent(new PointerEvent('pointerdown',{...o,clientX:x,clientY:y}));$('ma').dispatchEvent(new PointerEvent('pointermove',{...o,clientX:x+60,clientY:y+30}))})",[r['x']+6.5*k,r['y']+6.5*k]);q.wait_for_timeout(200);shot(q,'loupe');ck('오목: 손가락을 끌면 놓을 자리가 따라오고 돋보기가 뜸',q.evaluate("!!mini.touch&&mini.pick>=0"));q.context.close()
    # 온라인: 4명 한 방(친구3은 중계로만 연결)
    A=E.page(h=844);A.goto('http://localhost:8123/');A.click('#mOmok');A.click('#mhM [data-m=online]');A.fill('#nick','방장');A.click('#mk');A.wait_for_selector('#inv:enabled');link=A.inner_text('#link');G=[]
    for i in range(3):
        P=E.page(h=844,block_rtc=(i==2),init=f"try{{localStorage.setItem('suika-nick','친구{i+1}')}}catch{{}};");P.goto(link);G.append(P)
        P.wait_for_function("document.querySelector('#wTitle').textContent.includes('들어왔')",timeout=25000)
    B,C,D=G;ALL=[A]+G
    ck('온라인: 친구에게도 고른 게임이 보임',all('오목' in P.inner_text('#wGs') for P in G) and A.evaluate("peerLink.status(match.guests[2])")=='relay')
    shot(A,'mwait')
    for P in G:P.click('#wRdy')
    A.wait_for_function("document.querySelector('#wGo').textContent.includes('4명')",timeout=9000);A.click('#wGo')
    for P in ALL:live(P)
    ck('오목 온라인: 같은 과일을 골라도 돌이 다 다름',len(set(A.evaluate("mini.seats.map(s=>s.c)")))==4 and A.evaluate("JSON.stringify(mini.seats)")==D.evaluate("JSON.stringify(mini.seats)"))
    f=A.evaluate("mini.first");rows=[2,4,8,10]
    # 차례인 사람이 가만히 있으면 대신 둔다
    A.evaluate("mini.turnAt-=40000;0");A.wait_for_timeout(1200);logs=[P.evaluate("mini.log.length") for P in ALL];ck('오목 온라인: 30초가 지나면 대신 둠',logs==[1]*4,logs)
    for k in range(4):
        for j in range(1,5):p=(f+j)%4;put(ALL[p],3+k,rows[p])
    A.wait_for_timeout(700);logs=[P.evaluate("mini.log.join()") for P in ALL];ck('오목 온라인: 4명이 차례로 두고 판이 모두 같음',len(set(logs))==1 and len(logs[0].split(','))==17);shot(B,'omok4')
    p=(f+1)%4;put(ALL[p],7,rows[p])
    for P in ALL:end(P)
    t=[P.inner_text('#eT') for P in ALL];ck('오목 온라인: 이긴 사람만 승리',[x=='이겼어요!' for x in t]==[i==p for i in range(4)],t)
    # 같은 방에서 다시 수박 대전
    ck('오목 온라인: 상대별 전적은 둘이 할 때만',A.evaluate("Object.keys(omokRecords().r).length")==0)
    for P in(C,D):P.click('#leave')
    A.wait_for_timeout(800);r0=A.evaluate("match.round");B.click('#again');A.wait_for_timeout(400);A.click('#again');A.wait_for_function(f"match.round=={r0+1}",timeout=9000);live(A);live(B);ck('오목: 결과에서 바로 재대결',A.evaluate("mini.seats.length")==2)
    # 상대가 끊긴 동안에는 시간이 멈추고 대신 두지 않는다
    r=A.evaluate("(()=>{const n=Date.now();mini.turnAt=n-29000;match.gone=n-4000;omokNet(n);const a=n-mini.turnAt;omokNet(n+60000);const b=n+60000-mini.turnAt,c=mini.log.length,k=OMOK_TURN;omokBar();const t=$('mSay').hidden?'':$('mSay').textContent;match.gone=0;miniSentAt=0;mini.heldAt=0;mini.turnAt=Date.now();return[a,b,c,t]})()")
    ck('오목: 끊긴 동안 시간이 멈춤',r==[25000,25000,0,'다시 연결하고 있어요'],r)
    # 엉뚱한 입력: 남의 차례, 이미 둔 자리
    f=A.evaluate("mini.first");F,S=(A,B) if f==0 else (B,A);ck('오목: 남의 차례에는 못 둠',S.evaluate("omokPut(5,mini.my)")==False and S.evaluate("mini.log.length")==0)
    for i in range(4):put(F,2+i,2);put(S,2+i,4)
    ck('오목: 이미 둔 자리에는 못 둠',F.evaluate("omokPut(2*13+2,mini.my)")==False)
    put(F,6,2)
    for P in(A,B):end(P)
    F.wait_for_timeout(500);shot(F,'omokwin');ck('오목: 상대별 전적이 남음',sorted([F.evaluate("Object.values(omokRecords().r)[0].r.join()"),S.evaluate("Object.values(omokRecords().r)[0].r.join()")])==['0,1,0','1,0,0'],F.inner_text('#eS'))
    ck('오목: 끝난 뒤에는 못 둠',F.evaluate("omokPut(100,0)||omokPut(100,1)")==False)
    A.click('#toRoom');B.click('#toRoom');A.click('#wGs [data-g=suika]');B.click('#wRdy');A.wait_for_selector('#wGo:enabled');A.click('#wGo')
    for P in(A,B):P.wait_for_function("game&&game.live",timeout=15000)
    ck('같은 방에서 수박 대전으로 돌아가기',True);leave(A,'#quit')
    ck('자바스크립트 오류 없음',not E.errs,E.errs[:3])
sys.exit(bad>0)
