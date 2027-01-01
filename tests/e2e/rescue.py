# 화면을 그리다 계속 오류가 날 때 갇히지 않는지, 오류 알림에 개인 정보가 들어가지 않는지
import sys,json,time
from harness import Env
bad=0
def ck(name,ok,d=''):
    global bad;bad+=not ok;print('통과' if ok else '실패','|',name,'|',d if d!='' else '',flush=True)
U='http://localhost:8123/'
def until(P,js,sec=8):
    t=time.time()
    while time.time()-t<sec:
        try:
            if P.evaluate(js):return True
        except Exception:pass
        P.wait_for_timeout(100)
    return False
SV="window.FP_SUPABASE={url:'https://srv.test',anonKey:'sb_publishable_t',lib:'vendor/supabase.min.js',providers:['google'],reports:true};"
with Env() as E:
    got=[]
    def page(init=''):
        P=E.page(h=797,init=init);P.context.route('https://srv.test/**',lambda r:(got.append((r.request.url,r.request.post_data)),r.fulfill(status=204,headers={'access-control-allow-origin':'*','access-control-allow-headers':'*'}))[1]);return P
    P=page(SV+"localStorage.setItem('suika-prog',JSON.stringify({games:3,skin:1,ach:{c5:1,c8:1,first:1,melon:1,suika:1,daily:1}}));localStorage.setItem('suika-name','\"비밀닉네임\"');");P.goto(U);P.wait_for_function('window.gameReady')
    start="startGame('solo',{names:['나','최고 기록']});0"
    # 1. 한 번 난 오류는 그냥 지나간다
    P.evaluate(start);until(P,'game?.live');P.evaluate("window.__d=drawBoard;window.__k=3;drawBoard=(...a)=>{if(__k-->0)throw Error('한 번 난 오류');return __d(...a)};0");P.wait_for_timeout(1500)
    ck('잠깐 난 오류로는 판이 끝나지 않음',P.evaluate("view==='game'&&game.live&&prog.skin===1"),P.evaluate('[view,prog.skin]'))
    # 2. 꾸미기 때문에 계속 나는 오류: 꾸미기만 벗고 판은 이어진다
    P.evaluate("window.__s=game.me.score;drawBoard=(...a)=>{if(prog.skin)throw Error('스킨 \"비밀닉네임\" 오류');return __d(...a)};0");ok=until(P,'prog.skin===0',4);P.wait_for_timeout(1200)
    ck('꾸미기 탓이면 꾸미기만 벗고 판은 그대로',ok and P.evaluate("view==='game'&&game.live&&!broken.n"),P.evaluate('[view,prog.skin,broken.n]'))
    # 3. 무엇을 해도 안 되면 첫 화면으로. 고른 꾸미기는 돌려놓는다
    P.evaluate("prog.skin=1;drawBoard=()=>{throw Error('늘 나는 오류')};0");t=time.time();ok=until(P,"view==='home'",8)
    ck('멈춘 판에서 첫 화면으로 나옴',ok and time.time()-t<5,f'{time.time()-t:.1f}초 · {P.evaluate("document.querySelector(`.toast`)?.innerText||``")!r}');ck('고른 꾸미기는 그대로',P.evaluate('prog.skin')==1)
    P.evaluate("drawBoard=__d;0");P.evaluate(start);ck('나온 뒤 새 판을 할 수 있음',until(P,'game?.live&&!broken.n'))
    # 4. 첫 화면 자체가 안 되면 한 번만 다시 연다
    P.evaluate("showScreen('home');window.__old=1;drawHero=()=>{throw Error('첫 화면 오류')};0");ok=until(P,"window.gameReady&&!window.__old",12);ck('첫 화면이 안 되면 다시 열어 고침',ok and P.evaluate("view==='home'&&!broken.n"))
    P.evaluate("window.__old=1;drawHero=()=>{throw Error('첫 화면 오류')};0");P.wait_for_timeout(9000);ck('끝없이 다시 열지는 않음',P.evaluate('window.__old===1'))
    # 5. 오류 알림
    r=[json.loads(b) for u,b in got if b and 'fp_report_error' in u];txt=json.dumps(r,ensure_ascii=False);print('   보낸 것:',txt[:420])
    ck('오류 종류마다 한 번만 보냄',len(r)==5 and len({x['p_msg'] for x in r[:4]})==4,[x['p_msg'] for x in r]);ck('닉네임, 주소가 들어가지 않음','비밀닉네임' not in txt and 'localhost' not in txt and 'http' not in txt)
    ck('버전과 기기 종류만',all(x['p_ver']>=29 and len(x['p_device'])<=60 and set(x)=={'p_ver','p_msg','p_place','p_screen','p_device'} for x in r),r[0]['p_device'])
    q=P.evaluate('''["Can't find variable: levelNow","undefined is not an object (evaluating 'a.b[0].c')","Cannot read properties of undefined (reading 'skin')",`Unexpected token '비', "비밀닉네임" is not valid JSON`,`(reading '비밀')`,"“비밀” 저장 실패"].map(noQuote)''');ck('따옴표 안의 글자만 지우고 까닭은 남김',q[:3]==["Can't find variable: levelNow","undefined is not an object (evaluating 'a.b[0].c')","Cannot read properties of undefined (reading 'skin')"] and not any('비' in x for x in q[3:]),q)
    P.context.close();n=len(got)
    P=page(SV+"localStorage.setItem('suika-opt',JSON.stringify({report:false}));");P.goto(U);P.wait_for_function('window.gameReady');P.evaluate("setTimeout(()=>{throw Error('끈 뒤 오류')});0");P.wait_for_timeout(600);ck('설정에서 끄면 보내지 않고 기기에만 적음',len(got)==n and P.evaluate("readDiag().some(e=>e.m.includes('끈 뒤'))"))
    P.context.close()
    P=E.page(h=797);P.goto(U);P.wait_for_function('window.gameReady');ck('서버가 없는 곳에서는 단추도 없음',P.evaluate("document.getElementById('oRep').hidden"));P.context.close()
    # 6. 온라인: 내 화면이 멈추면 방에서 나가고 친구에게 알려진다
    A=E.page(h=797);B=E.page(h=797);A.goto(U);B.goto(U);A.evaluate("hostRoom();0");A.wait_for_function("peerLink.code");B.evaluate("c=>{enter(c)}",A.evaluate("peerLink.code"));A.wait_for_function("match.guests.length>0",timeout=15000);A.click('[data-g=suika]');B.click('#wRdy');A.wait_for_selector('#wGo:enabled',timeout=12000);A.click('#wGo')
    for X in(A,B):X.wait_for_function("game&&game.live",timeout=20000)
    B.evaluate("drawBoard=()=>{throw Error('친구 화면 오류')};0");ok=until(B,"view==='home'",8);ck('온라인에서도 갇히지 않음',ok);ck('상대에게 나갔다고 알려짐',until(A,"!match.guests.length||game?.done",12),A.evaluate("[match.guests.length,game?.done,game?.why]"))
    bad_=[e for e in E.errs if not any(k in e for k in('오류',))];ck('다른 오류 없음',not bad_,bad_[:3])
print('실패',bad);sys.exit(bad>0)
