# 판 한 번 그리는 데 드는 시간(명령 기록 + 실제 칠하기): python3 tools/art/draw_bench.py <게임 폴더> [느리게 할 배율]
# getImageData로 칠하기까지 끝내고 재므로 화면이 없는 컴퓨터에서도 앞뒤를 비교할 수 있다. 쉬는 판과 움직이는 판을 따로 잰다
import sys,os,subprocess,time
sys.path.insert(0,os.path.join(os.path.dirname(os.path.abspath(__file__)),'../../tests/e2e'))
from harness import font,lib
from playwright.sync_api import sync_playwright
root=os.path.abspath(sys.argv[1]);slow=float(sys.argv[2]) if len(sys.argv)>2 else 1
FILL="(()=>{let r=5;const rnd=()=>((r=(r*1103515245+12345)%2147483648)/2147483648);const b=game.me;b.over=-1e9;for(let i=0;i<45;i++)b.add([0,1,2,3,0,4,1,2,5,0,3][i%11],20+rnd()*320,470-i*11);b.magnet=0;for(let i=0;i<400;i++)b.step(1/60);b.fever=b.gauge=b.combo=b.ct=b.flash=0;b.fx=[];b.say=()=>{};return b.fs.length})()"
RUN="""([shake,n])=>{const b=game.me,c=$('c1'),g=c.getContext('2d'),o=[],p=[];for(let i=0;i<n;i++){if(shake)for(const f of b.fs){f.a+=.03;f.pa=f.a;f.still=0;f.hit=true}else b.t+=1/60;
const t=performance.now();drawBoard(c,b,false);const m=performance.now();g.getImageData(0,0,1,1);const e=performance.now();if(i>20)o.push(e-t),p.push(m-t);const w=e+6;while(performance.now()<w);}
o.sort((a,b)=>a-b);p.sort((a,b)=>a-b);const at=(l,k)=>l[l.length*k|0];return [at(o,.1),at(o,.5),at(p,.5)].map(v=>+v.toFixed(2))}"""
srv=subprocess.Popen(['python3','-m','http.server','8251','-d',root],stdout=-3,stderr=-3);time.sleep(.8)
try:
    with sync_playwright() as p:
        b=p.chromium.launch(executable_path=os.environ.get('CHROME','/usr/bin/google-chrome'))
        c=b.new_context(viewport={'width':390,'height':844},device_scale_factor=2,service_workers='block');c.add_init_script("localStorage.setItem('suika-tut','true');localStorage.setItem('suika-all','true');localStorage.setItem('fp-rule','\"classic\"')")
        c.route('**cdn.jsdelivr.net/**',lib);c.route('**fonts.g*/**',font);q=c.new_page();q.on('pageerror',lambda e:print('ERR',str(e)[:200]))
        q.goto('http://localhost:8251/');q.wait_for_function('window.gameReady');q.wait_for_timeout(600)
        q.evaluate("startGame('solo',{names:['나','최고 기록']})");q.evaluate('game.t=0');q.wait_for_timeout(300);n=q.evaluate(FILL)
        if len(sys.argv)>3:q.evaluate('0')
        q.evaluate("Object.defineProperty(perf,'low',{get:()=>false,set(){}});window.requestAnimationFrame=()=>0");q.wait_for_timeout(200)
        if slow>1:c.new_cdp_session(q).send('Emulation.setCPUThrottlingRate',{'rate':slow})
        for off in (sys.argv[3].split(',') if len(sys.argv)>3 else []):
            q.evaluate(off+'=()=>{}' if '=' not in off else off);print('끔',off,q.evaluate(RUN,[0,120]),q.evaluate(RUN,[1,120]))
        print(os.path.basename(root),f'x{slow:g} 과일 {n}개 | 쉬는 판 하위10%·중앙·기록만 ms',q.evaluate(RUN,[0,160]),'| 모두 구르는 판',q.evaluate(RUN,[1,160]));b.close()
finally:srv.terminate()
