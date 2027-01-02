# 프레임 시간, 입력 반응, 다시 시작 뒤 메모리·이벤트 리스너를 잰다. python3 tools/bench/perf.py [게임 폴더] [배율]
# 예전 버전과 비교하려면 예전 폴더를 넘긴다. 같은 컴퓨터, 같은 크롬, 같은 판으로 잰다
import sys,os,time,subprocess
sys.path.insert(0,os.path.join(os.path.dirname(os.path.abspath(__file__)),'../../tests/e2e'))
import harness
from harness import font,lib
from playwright.sync_api import sync_playwright
root=os.path.abspath(sys.argv[1] if len(sys.argv)>1 else '.');slow=float(sys.argv[2]) if len(sys.argv)>2 else 1
srv=subprocess.Popen(['python3','-m','http.server','8133','-d',root],stdout=-3,stderr=-3);time.sleep(1)
FILL="(()=>{let r=5;const rnd=()=>((r=(r*1103515245+12345)%2147483648)/2147483648);const b=game.me;b.over=-1e9;for(let i=0;i<45;i++)b.add([0,1,2,3,0,4,1,2,5,0,3][i%11],20+rnd()*320,470-i*11);b.magnet=0})()"
LOOP="(ms)=>new Promise(res=>{const d=[],c=[];let last=performance.now();const t0=last;const real=window.requestAnimationFrame;const f=()=>{const n=performance.now();d.push(n-last);last=n;if(n-t0<ms)real(f);else{d.shift();d.sort((a,b)=>a-b);res([d.length,d[d.length>>1],d[Math.floor(d.length*.95)],d[d.length-1]])}};real(f)})"
WORK="(()=>{const o=[];let r=performance.now();for(let i=0;i<120;i++){const t=performance.now();game.me.step(1/60);drawBoard($('c1'),game.me,false);o.push(performance.now()-t)}o.sort((a,b)=>a-b);return [o[60],o[114]]})()"
with sync_playwright() as p:
    b=p.chromium.launch(executable_path=os.environ.get('CHROME'),args=['--js-flags=--expose-gc','--enable-precise-memory-info'])
    c=b.new_context(viewport={'width':390,'height':844},device_scale_factor=2,service_workers='block');c.add_init_script("addEventListener('DOMContentLoaded',()=>{window.offerDay=window.showGift=()=>{}});localStorage.setItem('suika-tut','true');localStorage.setItem('suika-all','true');window.__n=0;const a=EventTarget.prototype.addEventListener,r=EventTarget.prototype.removeEventListener;EventTarget.prototype.addEventListener=function(...x){window.__n++;return a.apply(this,x)};EventTarget.prototype.removeEventListener=function(...x){window.__n--;return r.apply(this,x)};const si=setInterval;window.__i=0;window.setInterval=(...x)=>{window.__i++;return si(...x)}")
    c.route('**cdn.jsdelivr.net/**',lib);c.route('**fonts.g*/**',font)
    q=c.new_page();s=c.new_cdp_session(q)
    t=time.time();q.goto('http://localhost:8133/');q.wait_for_function('window.gameReady');load=time.time()-t
    if slow>1:s.send('Emulation.setCPUThrottlingRate',{'rate':slow})
    q.wait_for_timeout(800);q.click('#mSolo');q.wait_for_function('game&&game.live',timeout=30000);q.evaluate(FILL);q.wait_for_timeout(2500)
    fr=q.evaluate(LOOP,5000);w=q.evaluate(WORK)
    inp=q.evaluate("new Promise(res=>{const o=[];let k=0;const go=()=>{const r=$('c1').getBoundingClientRect(),x=r.left+40+(k*37)%280,t=performance.now();$('a1').dispatchEvent(new PointerEvent('pointermove',{pointerType:'mouse',clientX:x,clientY:300,bubbles:true}));requestAnimationFrame(()=>requestAnimationFrame(()=>{o.push(performance.now()-t);if(++k<30)go();else{o.sort((a,b)=>a-b);res([o[15],o[28]])}}))};go()})")
    if slow>1:s.send('Emulation.setCPUThrottlingRate',{'rate':1})
    m=lambda:(q.evaluate("(gc(),gc(),performance.memory.usedJSHeapSize/1048576)"),q.evaluate('[window.__n,window.__i,document.querySelectorAll("*").length]'))
    def again():
        q.evaluate("startGame('solo',{names:['나','최고 기록']})");q.wait_for_timeout(60);q.evaluate("game.t=0;0");q.wait_for_timeout(60);q.evaluate(FILL);q.wait_for_timeout(120)
    for _ in range(3):again()
    m0=m()
    for _ in range(30):again()
    m1=m()
    print(f"{os.path.basename(root)} x{slow}: 열리기 {load:.2f}초 | 프레임 {fr[0]/5:.0f}fps 중앙 {fr[1]:.1f} 95% {fr[2]:.1f} 최대 {fr[3]:.1f}ms | 계산+그리기 중앙 {w[0]:.2f} 95% {w[1]:.2f}ms | 조준 반응 중앙 {inp[0]:.1f} 95% {inp[1]:.1f}ms | 30번 다시 시작: 메모리 {m0[0]:.1f}→{m1[0]:.1f}MB, 리스너 {m0[1][0]}→{m1[1][0]}, 반복 타이머 {m0[1][1]}→{m1[1][1]}, 화면 요소 {m0[1][2]}→{m1[1][2]}")
    b.close()
srv.terminate()
