# 지금 공개된 버전(git의 origin/main)과 이 버전이 한 방에서 같이 할 수 있는지. 방장을 바꿔 가며 팡팡, 클래식, 서로 돕기, 함께 만들기, 오목을 끝까지 한다
# 쓰는 법: python3 tests/e2e/mixed.py [놀이 이름…]   다른 버전과 하려면 OLD=커밋
import sys,os,io,subprocess,tarfile,tempfile
from harness import Env,ROOT
OLD=os.environ.get('OLD') or 'origin/main';BOX=tempfile.mkdtemp()
tarfile.open(fileobj=io.BytesIO(subprocess.check_output(['git','archive',OLD],cwd=ROOT))).extractall(BOX,filter='data')
srv=subprocess.Popen(['python3','-m','http.server','8149','-d',BOX],stdout=-3,stderr=-3)
N,O='http://localhost:8123/','http://localhost:8149/'
bad=0
def ck(n,ok,d=''):
    global bad;bad+=not ok;print('통과' if ok else '실패','|',n,'|',d,flush=True)
def nick(n):return f"localStorage.setItem('suika-nick','{n}');"
what=sys.argv[1:] or ['pang','suika','help','coop','omok']
try:
  with Env() as E:
    for h,g in((N,O),(O,N)):
        w='새 버전이 방장' if h==N else '공개된 버전이 방장'
        for gm in what:
            try:
                A=E.page(h=797,init=nick('방장'));B=E.page(h=797,init=nick('친구'));A.goto(h);B.goto(g);A.evaluate("hostRoom();0");A.wait_for_function("peerLink.code",timeout=20000);B.evaluate("c=>{enter(c)}",A.evaluate("peerLink.code"));A.wait_for_function("match.guests.length>0",timeout=25000);B.wait_for_function("match.in",timeout=20000)
                A.evaluate("g=>{document.querySelector(`#wGs [data-g=${g}]`).click()}",gm);B.click('#wRdy');A.wait_for_selector('#wGo:enabled',timeout=12000);A.click('#wGo')
                lv="(game?.live&&!game.done)||mini?.live"
                for q in(A,B):q.wait_for_function(lv,timeout=25000)
                ver=[q.evaluate('BUILD') for q in(A,B)]
                if gm in('pang','suika'):
                    for q in(B,A):
                        q.evaluate("game.me.score=40;0");q.wait_for_timeout(700);q.reload()
                        for z in(A,B):z.wait_for_function("game?.live&&!game.done&&!match.gone&&!(game.holdTo>Date.now())",timeout=30000)
                    ck(f'{w} {gm}: 번갈아 새로고침해도 이어짐',A.evaluate("game.me.score")>=40 and B.evaluate("game.me.score")>=40,ver)
                    if gm=='pang': # 씨앗을 서로 보냄
                        A.evaluate("game.me.sent+=5;game.me.onAtk?.(5);0");B.wait_for_timeout(1200);p=B.evaluate("game.me.pend+game.me.fs.filter(f=>f.l===SEED).length");B.evaluate("game.me.sent+=4;game.me.onAtk?.(4);0");A.wait_for_timeout(1200);q=A.evaluate("game.me.pend+game.me.fs.filter(f=>f.l===SEED).length");ck(f'{w} {gm}: 씨앗이 양쪽으로 오감',p>0 and q>0,[p,q])
                    for q in(A,B):q.evaluate("series.wins=[1,1];series.n=3;0")
                    A.evaluate("game.me.score=120;0");B.evaluate("game.me.score=90;0");A.wait_for_timeout(500);B.evaluate("game.me.score=560;0")
                    for q in(A,B):q.wait_for_function("game&&game.done&&!$('end').hidden",timeout=30000)
                    A.wait_for_timeout(1800);a=[A.inner_text('#eT'),A.inner_text('#es0'),A.inner_text('#es1')];b=[B.inner_text('#eT'),B.inner_text('#es0'),B.inner_text('#es1')]
                    ck(f'{w} {gm}: 점수와 승패가 같음',a[1]==b[2] and a[2]==b[1] and a[0]!=b[0],[a,b])
                elif gm in('help','coop'):
                    for q in(A,B):q.evaluate("game.co.mission.goal=3;0")
                    A.evaluate("game.me.made[6]++;0");A.wait_for_timeout(600);B.evaluate("game.me.made&&game.me.made[6]++;0");A.wait_for_timeout(900)
                    if ver[0]!=ver[1]: # 구조를 모르는 옛 버전(v32까지)에는 소나기가 오지 않아야 한다
                        M=A if h==N else B;old=not (B if h==N else A).evaluate("typeof stormPlan==='function'");M.evaluate("game.co.storm&&(game.co.storm=[{who:0,t:game.t},{who:1,t:game.t}],game.co.stormed=0);0");A.wait_for_timeout(1500);s=[q.evaluate("game.me.fs.filter(f=>f.l===SEED).length") for q in(A,B)];ck(f'{w} {gm}: 소나기는 친구가 구해 줄 수 있을 때만',(s==[0,0]) or not old,[s,old])
                    for q in(A,B):
                        q.reload()
                        for z in(A,B):z.wait_for_function("game?.live&&!game.done&&!match.gone&&!(game.holdTo>Date.now())",timeout=40000)
                    ck(f'{w} {gm}: 번갈아 새로고침해도 이어짐',True,ver)
                    for q in(A,B):q.evaluate("game.co.mission.goal=1;game.me.made[10]++;game.me.made[7]+=9;game.me.score+=2000;game.me.merges+=99;0")
                    for q in(A,B):q.wait_for_function("game&&game.done&&!$('end').hidden",timeout=30000)
                    a,b=[q.inner_text('#eT') for q in(A,B)];ck(f'{w} {gm}: 둘 다 같은 결과',a==b,[a,b])
                else:
                    F=A.evaluate("mini.first");P2=(A,B) # 방장이 0번 자리
                    for step in range(9):
                        who=(F+step)%2;q=P2[who];x,y=3+step//2,(4,7)[who]
                        q.wait_for_function(f"mini.log.length==={step}&&omokMine()>=0",timeout=12000);r=q.locator('#mc').bounding_box();k=r['width']/13;q.mouse.click(r['x']+(x+.5)*k,r['y']+(y+.5)*k);q.click('#mGo')
                        if step==4:
                            q.wait_for_timeout(500);B.reload();B.wait_for_function("mini?.live&&mini.log.length===5",timeout=30000)
                    for q in(A,B):q.wait_for_selector('#end',state='visible',timeout=20000)
                    A.wait_for_timeout(1500);t=[A.inner_text('#eT'),B.inner_text('#eT')];ck(f'{w} {gm}: 도중에 새로고침해도 끝까지 두고 승패가 서로 반대',t[0]!=t[1],[t,ver])
            except Exception as e:ck(f'{w} {gm} 끝까지 못 감',False,str(e)[:300].replace('\n',' '))
            A.context.close();B.context.close()
    ck('오류 없음',not E.errs,E.errs[:3])
finally:srv.terminate()
print('실패',bad);sys.exit(bad>0)
