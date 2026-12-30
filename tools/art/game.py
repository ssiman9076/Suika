# 실제 게임 화면을 찍는다: python3 tools/art/game.py <저장 폴더> [장면,장면…|all] [dpr] [루트 폴더] [포트]
# 장면 이름은 아래 SCENES. 과일은 늘 같은 씨앗값으로 쌓아 전후를 비교할 수 있다
import sys,os,subprocess,time
HERE=os.path.dirname(os.path.abspath(__file__));sys.path.insert(0,os.path.join(HERE,'../../tests/e2e'))
from harness import font,lib
from playwright.sync_api import sync_playwright
out=sys.argv[1];want=sys.argv[2] if len(sys.argv)>2 else 'all';dpr=float(sys.argv[3]) if len(sys.argv)>3 else 1
root=os.path.abspath(sys.argv[4] if len(sys.argv)>4 else os.path.join(HERE,'..','..'));port=sys.argv[5] if len(sys.argv)>5 else '8240'
os.makedirs(out,exist_ok=True)
FILL="(()=>{let r=9;const rnd=()=>((r=(r*1103515245+12345)%2147483648)/2147483648);const b=game.me;b.over=-1e9;LIST.forEach((l,i)=>b.add(l,30+rnd()*300,480-i*22));for(let i=0;i<150;i++)b.step(1/60);b.magnet=0;b.over=0;b.fx=[];b.combo=0;b.ct=0;b.score=640;b.gauge=40;b.fever=0;b.cur=2;b.cool=0;b.aim(210);b.dx=210})()"
A='[8,6,7,5,4,3,2,1,0,5,3,4,1,2,6,0,3,1]'
def solo(q,o="{names:['나','최고 기록']}"):q.evaluate(f"startGame('solo',{o})");q.evaluate("game.t=0");q.wait_for_timeout(120);q.evaluate(FILL.replace('LIST',A))
def ai(q,rule):
    q.evaluate(f"setRule('{rule}')");q.evaluate("startGame('ai',{names:['나','매서운 수박'],lv:2,chars:[0,1],rule:'%s'})"%rule)
    q.wait_for_function('game&&game.me',timeout=9000);q.wait_for_timeout(60);q.evaluate("(()=>{for(const e of document.querySelectorAll('#vs,#rnd,.vs'))e.hidden=true;game.t=0;game.ai=1e9;game.op.score=game.me.score=640})()");q.wait_for_timeout(200);q.evaluate(FILL.replace('LIST',A));q.evaluate("[7,5,6,4,3,2].forEach((l,i)=>game.op.add(l,60+i*50,470-i*20));game.me.frozen=false;0")
S={'home':('auto',0,lambda q:q.wait_for_timeout(1500)),'solo':('summer',0,solo),'dark':('summer',1,solo),'homedark':('summer',1,lambda q:q.wait_for_timeout(1200)),
 **{t:(t,0,solo) for t in ['spring','autumn','winter','love','night']},
 'battle':('summer',0,lambda q:ai(q,'classic')),'lab':('summer',0,lambda q:ai(q,'lab')),'chaos':('summer',0,lambda q:(ai(q,'chaos'),q.evaluate("(()=>{game.t=19;})()"),q.wait_for_timeout(1800))),
 'empty':('orchard',0,lambda q:(q.evaluate("startGame('solo',{names:['나','최고 기록']})"),q.evaluate('game.t=0'),q.wait_for_timeout(400))),'esum':('summer',0,lambda q:(q.evaluate("startGame('solo',{names:['나','최고 기록']})"),q.evaluate('game.t=0'),q.wait_for_timeout(400))),
 'espr':('spring',0,lambda q:(q.evaluate("startGame('solo',{names:['나','최고 기록']})"),q.evaluate('game.t=0'),q.wait_for_timeout(400))),'space':('summer',0,lambda q:(ai(q,'chaos'),q.evaluate("(()=>{for(let i=0;i<200;i++){const e=envAt(game.me.env.seed,i);if(e.k==='space'&&e.phase==='on'&&e.left>9){game.t=i;break}}})()"),q.wait_for_timeout(1500))),
 'danger':('summer',0,lambda q:(solo(q),q.evaluate("(()=>{const b=game.me;b.over=.9;const s=b.step.bind(b);b.step=(d)=>{s(d);b.over=.9}})()"),q.wait_for_timeout(900))),
 'fever':('summer',0,lambda q:(solo(q),q.evaluate("(()=>{const b=game.me;b.fever=8;b.combo=5;b.ct=5})()"),q.wait_for_timeout(500))),
 'wide':('orchard',0,lambda q:(q.set_viewport_size({'width':1366,'height':768}),q.wait_for_timeout(300),q.evaluate("startGame('solo',{names:['나','최고 기록']})"),q.evaluate('game.t=0'),q.wait_for_timeout(500))),'tab':('spring',0,lambda q:(q.set_viewport_size({'width':768,'height':1024}),q.wait_for_timeout(300),solo(q))),
 'won':('orchard',0,lambda q:(solo(q),q.evaluate('game.me.won=true;0'),q.wait_for_timeout(700))),'lost':('night',0,lambda q:(solo(q),q.evaluate("(()=>{game.done=true;game.me.dead=true;game.me.fx=[]})()"),q.wait_for_timeout(2300))),'counter':('summer',0,lambda q:(ai(q,'classic'),q.evaluate("(()=>{const b=game.me;b.label(150,330,'반격! +3');b.combo=7;b.ct=.8;for(let i=0;i<4;i++)b.push(b.add(SEED,60+i*70,120+i*20),0,420)})()"),q.wait_for_timeout(1))),'merge':('summer',0,lambda q:(solo(q),q.evaluate("(()=>{const b=game.me;const f=b.fs.filter(f=>f.l<9).sort((p,q)=>q.l-p.l)[1];b.add(f.l,f.x,f.y-f.r*2.02)})()"),q.wait_for_timeout(230))),
 'melon':('summer',0,lambda q:(solo(q),q.evaluate("(()=>{const b=game.me;b.add(9,120,150);b.add(9,240,150)})()"),q.wait_for_timeout(520))),
 'pend':('summer',0,lambda q:(ai(q,'pang'),q.evaluate("(()=>{const b=game.me;b.pend=7;b.pt=2.7;b.incoming.push({l:3,x:90,left:2,from:'op'});game.op.recv(3)})()"),q.wait_for_timeout(250))),
 'end':('summer',0,lambda q:(solo(q),q.evaluate("game.me.dead=true;0"),q.wait_for_timeout(500)))}
if __name__=='__main__':
    srv=subprocess.Popen(['python3','-m','http.server',port,'-d',root],stdout=-3,stderr=-3);time.sleep(.8)
    try:
        with sync_playwright() as p:
            b=p.chromium.launch(executable_path=os.environ.get('CHROME','/usr/bin/google-chrome'))
            for n in (S if want=='all' else want.split(',')):
                th,dk,fn=S[n];c=b.new_context(viewport={'width':390,'height':844},device_scale_factor=dpr,color_scheme='dark' if dk else 'light',service_workers='block')
                c.add_init_script("localStorage.setItem('suika-tut','true');localStorage.setItem('fp-rule','\"classic\"')")
                c.route('**cdn.jsdelivr.net/**',lib);c.route('**fonts.g*/**',font);q=c.new_page();q.on('pageerror',lambda e:print('ERR',n,str(e)[:300]))
                q.goto(f'http://localhost:{port}/');q.wait_for_function('window.gameReady');q.evaluate("Object.defineProperty(perf,'low',{get:()=>false,set(){}})")
                if th!='auto':q.evaluate(f"(()=>{{prog.theme='{th}';backdropCache.clear();document.documentElement.dataset.season=themeNow();readColors();drawScene()}})()")
                try:fn(q)
                except Exception as e:print('ERR',n,str(e)[:300])
                q.wait_for_timeout(350);q.screenshot(path=f'{out}/{n}.png');c.close()
            b.close()
    finally:srv.terminate()
