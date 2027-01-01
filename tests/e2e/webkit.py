# 사파리와 같은 엔진(WebKitGTK)으로 여는 확인. 실제 아이폰 사파리와 똑같지는 않다(소리, 안전 영역, 주소창은 볼 수 없음)
# apt install webkit2gtk-driver xvfb && pip install selenium 뒤: xvfb-run -s "-screen 0 1400x1200x24" python3 tests/e2e/webkit.py [화면 저장 폴더]
import sys,os,time,subprocess,glob
from selenium import webdriver
from selenium.webdriver.webkitgtk.options import Options
from selenium.webdriver.webkitgtk.service import Service
ROOT=os.path.abspath(os.path.join(os.path.dirname(os.path.abspath(__file__)),'..','..'));OUT=sys.argv[1] if len(sys.argv)>1 else None;bad=0
srv=subprocess.Popen(['python3','-m','http.server','8141','-d',ROOT],stdout=-3,stderr=-3);time.sleep(1)
def ck(n,ok,d=''):
    global bad;bad+=not ok;print('통과' if ok else '실패','| 웹킷:',n,'|',d,flush=True)
o=Options();o.binary_location=glob.glob('/usr/lib/*/webkit2gtk-4*/MiniBrowser')[0];o.add_argument('--automation')
D=webdriver.WebKitGTK(options=o,service=Service('/usr/bin/WebKitWebDriver'))
J=D.execute_script
def wait(e,t=20):
    s=time.time()
    while time.time()-s<t:
        if J('return !!('+e+')'):return True
        time.sleep(.1)
    raise TimeoutError(e)
def shot(n):time.sleep(.5);OUT and D.save_screenshot(f'{OUT}/wk-{n}.png')
def click(s):J("document.querySelector(arguments[0]).click()",s)
try:
    D.set_window_size(390,844);D.get('http://127.0.0.1:8141/');J("localStorage.setItem('suika-tut','true');window.__e=[];");D.refresh();J("window.__e=[];addEventListener('error',e=>__e.push(e.message));addEventListener('unhandledrejection',e=>__e.push(String(e.reason)))")
    print(J('return navigator.userAgent'),J('return [innerWidth,innerHeight]'))
    ck('첫 화면',wait('window.gameReady&&document.querySelector("#mOnline").offsetHeight>0'));shot('home')
    click('#mSolo');wait('game&&game.live');J("for(let i=0;i<9;i++)game.me.add(i%6,40+i*34,200);game.me.add(2,100,60)");time.sleep(2);shot('solo');ck('혼자 하기 물리와 합체',J('return game.me.fs.length>3&&game.me.t>1'))
    f=J("return new Promise(r=>{let n=0;const t=performance.now();const f=()=>++n<90?requestAnimationFrame(f):r(Math.round(90000/(performance.now()-t)));f()})");print('프레임',f,'fps(가상 화면)')
    def quit():
        click('#quit')
        if J("return !!document.querySelector('#ask')&&getComputedStyle(document.querySelector('#ask')).display!='none'"):click('#askY')
    quit();J("newSeries([0,3]);startGame('ai',{names:['나','컴'],lv:LEVELS[2],rule:'pang'})");wait('game&&game.live');J("const b=game.me;b.cool=1e9;for(const [l,x] of [[1,90],[6,280]])Object.assign(b.add(l,x,520-RADIUS[l]),{age:3});b.beginSkill(0);");shot('pick')
    ck('배달',J("const b=game.me,f=b.fs.find(f=>f.l==1);return b.pickFor('me',f)&&game.op.incoming.length==1"));quit()
    for k in ('ice','space','beach'):
        J("startGame('solo',{names:['나','최고'],sub:'chaos',rule:'chaos'})");wait('game&&game.live');J("let i=0;while(envAt(game.me.env.seed,i*24+13).k!=arguments[0])i++;game.t=i*24+13;for(let j=0;j<6;j++)game.me.add(j,40+j*55,400)",k);time.sleep(1.6);shot(k);ck('환경 '+k,J('return game.me.env.k')==k)
    quit();J("startGame('solo',{names:['나','최고'],sub:'lab',rule:'lab'})");wait('game&&game.live');J("const b=game.me;b.lab=100;for(const [l,x] of [[2,90],[1,260]])Object.assign(b.add(l,x,520-RADIUS[l]),{age:3});b.labStart();b.fs.forEach(f=>b.labPick(f))");shot('lab');click('#labBox [data-l=ok]');wait("document.querySelector('.found')");shot('found');ck('연구소 발견',J("return !!dexNow().lab.love"));click('.found .go')
    quit();J("startCoop('coop','ai',{mission:'melon'})");wait('game&&game.live');shot('coop');J("dropNow(game.me)");time.sleep(3.4);ck('함께 만들기 차례',J('return game.me.drops==2&&game.co.turn.who==0'),J('return game.me.drops'))
    quit();J("startOmok('ai',{seats:[{id:'me',n:'나',c:0},{id:'b0',n:'컴',c:1}],lv:1})");wait('mini&&mini.live');J('omokPut(84,0)');time.sleep(2);shot('omok');ck('오목',J('return mini.log.length')==2)
    # v28에서 새로 만든 것: 밧줄, 도전장, 알림 카드, 홈 화면 추가 안내, 맨 위 띠, 레벨 보상 스킨으로 다시 켜기
    def box(i):return J("const b=document.getElementById(arguments[0]).getBoundingClientRect();return [b.left,b.top,b.right,b.bottom].map(Math.round)",i)
    quit();J("showScreen('home');startGame('ai',{names:['나','컴'],lv:LEVELS[1],rule:'pang',chars:[1,4]})");wait('game&&game.live');J("game.me.score=340;game.op.score=120");time.sleep(.8);r,p0,c=box('rope'),box('pe0'),box('c1');ck('밧줄과 친구가 판 위에 보임',J("return !$('rope').hidden&&!$('pe0').hidden&&!$('pe1').hidden") and r[2]-r[0]>100 and p0[3]-p0[1]>=30 and r[1]<c[1]+6,[r,p0,c]);ck('점수 차이 글',J("return $('ropeTxt').textContent").find('점')>0,J("return $('ropeTxt').textContent"));shot('rope')
    quit();J("showScreen('home')");k=J("return DARE.pack({s:-7,m:'solo',p:420,c:4,n:'율떵이',step:1,line:[5,20,60,150,420]})");D.get('http://127.0.0.1:8141/?dare='+k);J("window.__e=[];addEventListener('error',e=>__e.push(e.message));addEventListener('unhandledrejection',e=>__e.push(String(e.reason)))");wait("document.querySelector('.dare .card')");shot('dare');ck('도전장이 열림',J("return document.querySelector('.dare b').textContent")=='율떵이님의 도전장' and 'dare' not in D.current_url)
    click('.dare .go');wait('game&&game.live');J("for(let i=0;i<3;i++){game.me.cool=0;game.me.aim(60+i*90);game.me.drop()}");time.sleep(.6);ck('친구의 그때 점수',J('return game.rs')==60,J('return game.rs'));shot('dare-play');J("game.me.score=500;game.me.dead=true");wait("!$('end').hidden");time.sleep(.6);ck('도전장 결과',J("return $('eT').textContent")=='율떵이님을 이겼어요!' and J("return !$('share').hidden"));shot('dare-end')
    click('#leave');J("keepDare(DARE.pack({s:9,m:'time',p:300,c:2,n:'귤대장',step:1,line:[1]}));showScreen('home')");ck('알림 카드',J("return !$('news').hidden&&$('newsT').textContent")=='귤대장님의 도전장');shot('news');J("addHelp()");ck('홈 화면 추가 안내',J("return document.querySelectorAll('.addhow li').length")==3);shot('addhow');click('.addhow .go')
    ck('맨 위 띠의 색이 하늘색으로',J("const c=getComputedStyle($('topEdge')).backgroundColor;return c!=='rgba(0, 0, 0, 0)'&&c") and J("return document.querySelector('meta[name=theme-color]').content")!='#fff8ea',J("return getComputedStyle($('topEdge')).backgroundColor"))
    J("localStorage.setItem('suika-prog',JSON.stringify({games:63,wins:21,losses:10,merges:5200,melons:9,sent:300,made:[0,900,700,500,400,300,200,120,60,20,9],ach:{},skin:5,theme:'auto',combo:9,daily:{},days:3,streak:2,bestStreak:4,ch:{}}))");e=J('return __e');D.refresh();ck('리본 스킨으로 다시 켜짐',wait("window.gameReady&&document.getElementById('fatal').hidden") and J('return prog.skin')==5);shot('ribbon')
    ck('자바스크립트 오류 없음',e==[] and J('return document.getElementById("fatal").hidden'),e)
finally:
    D.quit();srv.terminate()
sys.exit(bad>0)
