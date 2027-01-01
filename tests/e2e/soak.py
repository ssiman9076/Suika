# 오래 켜 두기: 여러 놀이를 번갈아 끝까지 가며 메모리, 화면 요소, 듣개가 계속 불어나지 않는지 본다
# 쓰는 법: [ROUNDS=12] python3 tests/e2e/soak.py   (한 바퀴에 여덟 판)
import sys,os,json
from harness import Env
bad=0;N=int(os.environ.get('ROUNDS','10'))
def ck(n,ok,d=''):
    global bad;bad+=not ok;print('통과' if ok else '실패','|',n,'|',d,flush=True)
PLAY="window.__t=setInterval(()=>{const m=game?.me;if(!m||game.done||!game.live)return;m.aim(aiChooseX(m,40));m.drop()},260);0"
GAMES=[("혼자","startGame('solo',{names:['나','최고']})"),("팡팡","newSeries([0,2]);startGame('ai',{names:['나','컴'],rule:'pang',lv:LEVELS[2]})"),("축제","startFest()"),("리그","startRival(3)"),("카오스","newSeries([1,5]);startGame('ai',{names:['나','컴'],sub:'chaos',rule:'chaos',lv:LEVELS[1]})"),("연구소","startGame('solo',{names:['나','최고'],sub:'lab',rule:'lab'})"),("협동","startCoop('coop','ai',{mission:'melon'})"),("한 폰","newSeries([0,3]);startGame('local',{names:['아래','위'],rule:'pang'})")]
with Env() as E:
    P=E.page(h=797);C=P.context.new_cdp_session(P);C.send('Performance.enable');C.send('HeapProfiler.enable')
    P.goto('http://localhost:8123/');P.wait_for_function('window.gameReady');P.mouse.click(5,5);P.evaluate("store.set('fp-vol',{...store.get('fp-vol',{})});"+PLAY)
    def meter():
        for _ in range(2):C.send('HeapProfiler.collectGarbage')
        m={x['name']:x['value'] for x in C.send('Performance.getMetrics')['metrics']};return[round(m['JSHeapUsedSize']/1e6,2),int(m['Nodes']),int(m['JSEventListeners'])]
    log=[]
    for r in range(N):
        for name,js in GAMES:
            P.evaluate(f"document.querySelectorAll('.gift,.notice').forEach(e=>e.remove());showScreen('home');{js};0");P.wait_for_function('game?.live&&!game.done',timeout=15000);P.wait_for_timeout(1500)
            P.evaluate("game.me.sp=100;game.me.useSpecial?.();game.co?finishGame(0,'끝'):game.mode==='solo'?(game.limit=game.t):(series.wins=[1,0],finishGame(0,'끝'));0")
            P.wait_for_selector('#end',state='visible',timeout=12000);P.wait_for_timeout(250)
        P.evaluate("document.querySelectorAll('.gift,.notice').forEach(e=>e.remove());showScreen('home');0");P.wait_for_timeout(1500);log.append(meter());print(r+1,'바퀴',log[-1],flush=True)
    a,z=log[1],log[-1];ck(f'{N*8}판 뒤에도 메모리가 그대로(2바퀴째의 1.25배 안)',z[0]<a[0]*1.25+2,[a,z]);ck('화면 요소가 쌓이지 않음',z[1]<a[1]*1.2+200,[a[1],z[1]]);ck('듣개가 쌓이지 않음',z[2]<a[2]*1.2+40,[a[2],z[2]])
    f=P.evaluate("new Promise(r=>{let n=0;const t=performance.now();const g=()=>++n<120?requestAnimationFrame(g):r(Math.round(120000/(performance.now()-t)));g()})");ck('첫 화면이 여전히 매끄러움',f>40,f'{f} fps')
    k=P.evaluate("Object.keys(localStorage).reduce((s,k)=>s+k.length+localStorage.getItem(k).length,0)");ck('저장 공간이 작음(200KB 안)',k<200000,f'{k:,}자');ck('자바스크립트 오류 없음',not E.errs,E.errs[:3])
print('실패',bad);sys.exit(bad>0)
