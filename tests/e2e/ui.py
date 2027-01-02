# 화면 틀: 여러 크기에서 넘침·누르는 칸 크기·글자 잘림, 아래 탭, 설정, 뒤로 가기, 고르기 안내, 결과, 소리, 앱 업데이트. 실행: CHROME=... python3 tests/e2e/ui.py [화면 폴더]
import os,sys,re,shutil,tempfile,subprocess,time
sys.path.insert(0,os.path.dirname(os.path.abspath(__file__)))
from harness import Env,ROOT,NODAY,lib,font,leave
SHOT=sys.argv[1] if len(sys.argv)>1 else None
bad=0
def ck(name,ok,d=''):
    global bad;bad+=not ok;print('통과' if ok else '실패',name,'|',d if d!='' else '',flush=True)
U='http://localhost:8123/'
SIZES=[] if os.environ.get('SKIP_SIZES') else [(320,568),(360,800),(375,667),(390,844),(393,852),(430,932),(768,1024),(1366,768)]
# 보이는 것만 본다: 가로 넘침, 44px보다 작은 단추, 잘린 글자, 다른 것에 완전히 덮인 단추
CHECK=r"""(()=>{const sr=[...document.querySelectorAll('.sr')];for(const e of sr)e.style.display='none'; // 읽어 주기만 하는 글자는 화면에 없다
 const out=[],W=innerWidth,vis=e=>{const r=e.getBoundingClientRect(),s=getComputedStyle(e);return r.width>0&&r.height>0&&s.visibility!=='hidden'&&+s.opacity>0.05&&!e.closest('[hidden]')},id=e=>(e.id?'#'+e.id:e.tagName+'.'+String(e.className.baseVal??e.className).split(' ')[0]+(e.parentElement?.id?'<#'+e.parentElement.id:''))+':'+(e.textContent||'').trim().slice(0,14);
 const top=[...document.querySelectorAll('#ask,#sndBox,#end,#tut')].find(vis),root=top||document.body;
 if(document.documentElement.scrollWidth>W+1)out.push('가로 넘침 '+document.documentElement.scrollWidth);
 for(const e of root.querySelectorAll('button,input,select,a')){if(!vis(e))continue;const r=e.getBoundingClientRect();if(r.height<43.5||r.width<43.5)out.push('작음 '+id(e)+' '+r.width.toFixed(0)+'x'+r.height.toFixed(0));if(r.left<-1||r.right>W+1)out.push('밖 '+id(e))}
 for(const e of root.querySelectorAll('b,small,p,span,h1,h2,h3,em,button,label,dd,dt,output')){if(!vis(e)||!e.textContent.trim()||e.closest('.who,#ranks,.fly,.tip2,.sr'))continue;const s=getComputedStyle(e);if([...e.childNodes].some(n=>n.nodeType===3&&n.textContent.trim())&&s.display!=='inline'){if(/hidden|clip/.test(s.overflowX)&&e.scrollWidth>e.clientWidth+1)out.push('잘림 '+id(e)+' '+e.scrollWidth+'>'+e.clientWidth)}
   if(e.querySelector('.tip2'))continue;const g=document.createRange();g.selectNodeContents(e);const q=g.getBoundingClientRect(),b=e.closest('button');if(b&&q.width&&(q.right>b.getBoundingClientRect().right+1.5||q.left<b.getBoundingClientRect().left-1.5||q.bottom>b.getBoundingClientRect().bottom+4))out.push('단추 밖 글자 '+id(e));if(q.right>W+1||q.left<-1)out.push('화면 밖 글자 '+id(e))}
 for(const e of sr)e.style.display='';return [...new Set(out)]})()"""
SCREENS={
 '첫 화면':"showScreen('home')",'캐릭터':"openChars()",'친구':"TABS.friend()",'도감':"openDex('fruit')",'도감 꾸미기':"openDex('deco')",'도감 발견':"openDex('found')",'기록':"openProfile()",
 '놀이 방법':"openHelp('basic')",'놀이 방법 스킬':"openHelp('skill')",'온라인':"showScreen('lobby');lobbyDraw()",'컴퓨터 단계':"openLevels()",'친구 고르기':"pickChar('과일 친구를 골라요','상대: 보통',()=>{},'home',true)",
 '축제':"openFest()",'리그':"openLeague()",'협동 소개':"openMode('coop')",'연구소 소개':"openMode('lab')",'오목 소개':"openMode('omok')",'설정':"showScreen('home');openSettings()",'튜토리얼':"closeSettings();store.set('suika-tut',false);withTutorial(()=>{})",
 '컴퓨터전':"$('tut').hidden=true;store.set('suika-tut',true);newSeries([3,1]);startGame('ai',{names:['졸린블루베리공주님','어려움 컴퓨터'],lv:LEVELS[2],rule:'pang'});game.me.score=2814;game.op.score=2756;game.me.items=[10,11,12];game.op.fever=5;game.me.pend=7;$('intro').hidden=true",
 '배달 고르기':"game.t=3;game.live=true;game.me.frozen=false;for(const[l,x]of[[1,60],[6,200],[4,300]]){const f=game.me.add(l,x,game.me.H-RADIUS[l]);f.age=3}game.me.use(0)",
 '결과':"game.me.sel=null;game.me.merges+=80;game.me.maxCombo=7;series.wins=[1,1];series.n=3;game.op.score=2756;finishGame(0,'과일이 선을 넘었어요')",
 '혼자':"showScreen('home');startGame('solo',{names:['나','최고 기록']})",'한 폰':"showScreen('home');newSeries([0,3]);startGame('local',{names:['아래쪽','위쪽'],rule:'pang'});$('intro').hidden=true",
 '나가기 확인':"askLeave()",
}
def sw_test():
    """앱 업데이트: 임시 폴더에 복사한 앱을 새 버전으로 바꿔, 경기 중에는 안 바뀌고 첫 화면에서만 바뀌는지. 서버가 오류를 내거나 꺼져도 열리는지"""
    from playwright.sync_api import sync_playwright
    d=tempfile.mkdtemp();app=d+'/app';shutil.copytree(ROOT,app,ignore=shutil.ignore_patterns('node_modules','.git','docs','tests','tools'))
    srv=subprocess.Popen([sys.executable,os.path.join(ROOT,'tests/e2e/flaky.py'),'8129',app],stdout=-3,stderr=-3);time.sleep(.8)
    def mode(m):open(app+'/.mode','w').write(m)
    def bump(a,b):
        for f in('sw.js','js/core.js','index.html'):
            s=open(app+'/'+f).read();open(app+'/'+f,'w').write(s.replace(a,b))
        subprocess.run(['node',os.path.join(ROOT,'tools/stamp.mjs'),app],check=True,stdout=-3)
    hits=lambda:open(app+'/.log').read().split() if os.path.exists(app+'/.log') else []
    def clear():open(app+'/.log','w').close()
    try:
        with sync_playwright() as p:
            c=p.chromium.launch_persistent_context(d+'/user',executable_path=os.environ.get('CHROME') or None,headless=True,viewport={'width':390,'height':844},service_workers='allow')
            c.add_init_script(NODAY+"try{localStorage.setItem('suika-tut','true')}catch{};window.__born??=Math.random()");c.route('**cdn.jsdelivr.net/**',lambda r:r.abort());c.route('**fonts.g*/**',lambda r:r.abort()) # 글꼴까지 받은 진짜와 같은 때는 swap.py가 본다
            q=c.new_page();q.goto('http://localhost:8129/');cur=q.evaluate('BUILD');q.evaluate("localStorage.setItem('suika-best','{\"solo\":4321}')")
            q.wait_for_function("navigator.serviceWorker.ready.then(r=>r.active?.state==='activated')",timeout=60000);q.reload();q.wait_for_function("window.gameReady&&!!navigator.serviceWorker.controller")
            ck('앱: 저장 목록이 모두 받아짐',q.evaluate("caches.keys().then(k=>caches.open(k.find(x=>x.startsWith(BUILD)))).then(c=>c.keys()).then(k=>k.length)")>=70)
            clear();q.reload();q.wait_for_function('window.gameReady');h=[x for x in hits() if 'sw.js' not in x];ck('앱: 다시 열 때는 화면 파일 하나만 물어봄',h==['/'],h[:6])
            # 서버 말썽
            mode('503');q.reload();q.wait_for_function('window.gameReady',timeout=15000);ck('앱: 서버가 오류로 답해도 열림',q.evaluate("document.getElementById('fatal').hidden"))
            mode('hang');t=time.time();q.reload(wait_until='commit');q.wait_for_function('window.gameReady',timeout=15000);ck('앱: 서버가 답이 없어도 3초 안에 열림',time.time()-t<3.5,round(time.time()-t,1));mode('')
            # 새 버전: 경기 중
            q.reload();q.wait_for_function('window.gameReady');q.click('#mSolo');q.wait_for_function('game&&game.live',timeout=15000);b0=q.evaluate('__born');bump(cur,'suika-v991');clear()
            q.evaluate("caches.open('suika-v90').then(()=>swReg.update())");q.wait_for_function('swNew',timeout=60000);q.wait_for_timeout(5000)
            ck('앱: 경기 중에는 새 버전이 와도 새로고침하지 않음',q.evaluate('__born')==b0 and q.evaluate("BUILD+game.live")==cur+'true' and not q.is_visible('#upNote'))
            j=[x for x in hits() if x.startswith(('/js/','/vendor/','/css/'))];ck('앱: 바뀐 코드 파일만 새로 받음',len(j)==1 and 'core.js' in j[0],j[:4])
            leave(q,'#quit');q.wait_for_selector('#upNote',state='visible');ck('앱: 첫 화면에 새 버전 알림','새 버전' in q.inner_text('#upNote'))
            q.wait_for_function("window.gameReady&&BUILD==='suika-v991'",timeout=30000);q.wait_for_timeout(700)
            ck('앱: 첫 화면에서 새 버전으로 바뀌고 기록은 그대로',q.evaluate("getBest('solo')")==4321);k=q.evaluate('caches.keys()');ck('앱: 옛 저장본 정리',len(k)==1 and k[0].startswith('suika-v991.'),k)
            b1=q.evaluate('__born');q.wait_for_timeout(5000);ck('앱: 새로고침이 되풀이되지 않음',q.evaluate('__born')==b1)
            q.click('#gear');ck('설정에 바뀐 버전이 보임','v991' in q.inner_text('#iVer'),q.inner_text('#iVer'))
            q.click('#stUp');q.wait_for_function("$('stUpT').textContent.includes('가장 새')",timeout=15000);ck('업데이트 확인 단추',True,q.inner_text('#stUpT'))
            # 새 버전: 앱을 새로 열 때. 바로 새 화면이 나오고, 뒤에서 조용히 바뀐다
            bump('suika-v991','suika-v992');q.reload();q.wait_for_function("window.gameReady&&BUILD==='suika-v992'",timeout=30000);b2=q.evaluate('__born');ck('앱: 새로 열면 바로 새 버전',True)
            q.wait_for_function("caches.keys().then(k=>k.length===1&&k[0].startsWith('suika-v992.'))",timeout=40000);q.wait_for_timeout(4500);ck('앱: 이미 새 버전이면 다시 새로고침하지 않음',q.evaluate('__born')==b2 and not q.is_visible('#upNote'))
            # 배포하는 순간 옛 파일이 섞여 오면 그 묶음은 받지 않는다
            bump('suika-v992','suika-v993');mode('stale');s=open(app+'/js/core.js').read();open(app+'/js/core.js.old','w').write(s.replace('suika-v993','suika-v992'));q.evaluate("swReg.update().catch(()=>0)");q.wait_for_timeout(3500);k=q.evaluate('caches.keys()');ck('앱: 내용이 다른 파일이 섞이면 받지 않음',not any('v993' in x for x in k),k);mode('')
            srv.terminate();srv.wait();q.reload();q.wait_for_function('window.gameReady',timeout=40000);ck('앱: 서버가 꺼져도 열림',q.evaluate('BUILD')=='suika-v992',q.evaluate('BUILD'));c.close()
            # 켜는 중에 코드가 멈추면: 까닭을 보여 주고, 다음에는 꾸미기를 기본으로 놓고 켠다
            e=p.chromium.launch(executable_path=os.environ.get('CHROME') or None);o=e.new_context(viewport={'width':390,'height':844},service_workers='block');o.add_init_script(NODAY);o.route('**cdn.jsdelivr.net/**',lib);o.route('**fonts.g*/**',font)
            srv2=subprocess.Popen([sys.executable,os.path.join(ROOT,'tests/e2e/flaky.py'),'8128',app],stdout=-3,stderr=-3);time.sleep(.8)
            try:
                src=open(app+'/js/game.js').read();o.route('**/js/game.js*',lambda r:r.fulfill(body="if(JSON.parse(localStorage.getItem('suika-prog')||'{}').skin===1&&!window.safeBoot)throw new Error('시험용 멈춤');"+src,content_type='text/javascript'))
                z=o.new_page();z.add_init_script("try{if(!localStorage.zz){localStorage.zz=1;localStorage.setItem('suika-tut','true');localStorage.setItem('suika-prog',JSON.stringify({games:9,wins:3,skin:1,ach:{suika:1}}))}}catch{}")
                z.goto('http://localhost:8128/');z.wait_for_selector('#fatal',state='visible');t=z.inner_text('#fatal');ck('멈추면: 까닭이 화면에 보임','시험용 멈춤' in t and '기록은 그대로' in t,t.replace('\n',' '))
                if SHOT:z.screenshot(path=SHOT+'/fatal.png')
                z.click('#fatal .go');z.wait_for_function('window.gameReady',timeout=15000);z.wait_for_timeout(300);ck('멈춘 다음: 꾸미기를 기본으로 놓고 켜지고 기록은 그대로',z.evaluate("$('fatal').hidden&&prog.skin===0&&prog.games===9&&prog.wins===3"))
                z.reload();z.wait_for_function('window.gameReady');ck('그다음부터는 평소대로',z.evaluate('window.safeBoot')==False)
                o.unroute('**/js/game.js*');n=[0]
                def once(r):
                    n[0]+=1
                    r.abort() if n[0]<=1 else r.continue_()
                o.route('**/js/lab.js*',once);z.reload();z.wait_for_function("window.gameReady&&$('fatal').hidden",timeout=20000);ck('파일을 못 받으면 저절로 다시 열림',n[0]==2,n[0])
                o.unroute('**/js/lab.js*');o.route('**/js/lab.js*',lambda r:r.abort());z.reload();z.wait_for_function("$('fatal').innerText.includes('불러오지 못했어요')",timeout=20000);ck('계속 못 받으면 멈추고 안내',z.is_visible('#fatal .go') and 'lab.js' in z.inner_text('#fatal'),z.inner_text('#fatal').replace('\n',' '))
            finally:srv2.terminate();e.close()
    finally:srv.terminate();shutil.rmtree(d,ignore_errors=True)
if __name__=='__main__':
  with Env() as E:
    for w,h in SIZES:
        q=E.page(w=w,h=h);q.goto(U);q.wait_for_function('window.gameReady');q.wait_for_timeout(400);prob=[]
        for n,js in SCREENS.items():
            q.evaluate(f"(()=>{{{js}}})()");q.wait_for_timeout(1500 if n=='결과' else 260)
            if n=='컴퓨터전':q.wait_for_timeout(150)
            r=q.evaluate(CHECK)
            if r:prob.append((n,r[:5]))
            if n=='첫 화면':
                f=q.evaluate("[document.documentElement.scrollHeight-innerHeight,$('tabs').getBoundingClientRect().top-$('qDay').getBoundingClientRect().bottom,$('hero').clientHeight]")
                if (h>=660 and f[0]>1) or f[0]>60 or (h>=660 and f[1]<0) or f[2]<90:prob.append((n,['한 화면에 안 담김',f]))
            if SHOT:q.screenshot(path=f"{SHOT}/{w}x{h}-{list(SCREENS).index(n):02d}.png")
        ck(f'{w}x{h}: 화면 {len(SCREENS)}개에서 넘침·잘림·작은 단추 없음',not prob,prob);q.context.close()
    # 아래 탭
    q=E.page(h=844);q.goto(U);q.wait_for_timeout(500)
    for b,v in(('#tbChar','mychar'),('#tbFriend','friends'),('#qDex','dex'),('#tbRec','profile'),('#tbHome','home')):
        q.click(b);ck('탭 '+v,q.evaluate('view')==v and q.is_visible('#tabs') and q.locator(b).get_attribute('aria-current')=='page')
    q.click('#tbChar');q.click('#mcList [data-c="6"]');q.click('#mcGo');ck('캐릭터 탭에서 대표 정하기',q.evaluate("myChar===6&&store.get('suika-ch')===6") and q.is_disabled('#mcGo'))
    q.click('#mcBack');q.click('#mAi');ck('안쪽 화면과 경기에서는 탭이 숨음',not q.is_visible('#tabs'));q.click('#vBack')
    # 설정: 예전 저장값 옮기기, 음량, 진동, 저장
    o=E.page(init="try{if(!localStorage.getItem('zz')){localStorage.setItem('zz','1');localStorage.setItem('suika-bgm','0');localStorage.setItem('suika-sfx','1');localStorage.setItem('suika-opt','{\"shake\":false,\"vib\":false,\"eco\":false,\"later\":7}')}}catch{};");o.goto(U);o.wait_for_timeout(300);o.click('#gear')
    ck('예전 설정을 잃지 않음',o.evaluate("[musicOff,muted,OPT.shake,OPT.fx,OPT.vib,OPT.later,OPT.omokConfirm].join()")=='true,false,false,true,0,7,true',o.evaluate("JSON.stringify(OPT)"))
    ck('기본 음량',o.evaluate("Object.values(VOL).join()")=='80,30,70,65')
    o.evaluate("$('v_sp').value=20;$('v_sp').dispatchEvent(new Event('input',{bubbles:true}))");o.click('#bgm');o.click('[data-vib="3"]');o.click('#oOmok');o.reload();o.wait_for_function('window.gameReady')
    ck('바꾼 설정이 저장됨',o.evaluate("[musicOff,VOL.sp,OPT.vib,OPT.omokConfirm,OPT.later].join()")=='false,20,3,false,7');o.context.close()
    # 뒤로 가기
    q.click('#gear');q.go_back();ck('뒤로: 설정이 닫히고 첫 화면에 그대로',not q.is_visible('#sndBox') and q.evaluate('view')=='home')
    q.click('#mAi');q.click('[data-lv="0"]');q.go_back();a=q.evaluate('view');q.go_back();ck('뒤로: 앞 화면으로 차례차례',[a,q.evaluate('view')]==['level','home'],a)
    q.click('#mSolo');q.wait_for_function('game&&game.live',timeout=15000);q.go_back();q.wait_for_timeout(200);t=q.evaluate('game.t');q.wait_for_timeout(600)
    ck('뒤로: 경기 중에는 물어보고 그동안 멈춤',q.is_visible('#ask') and q.evaluate('game.t')==t);q.click('#askN');q.wait_for_timeout(400);ck('계속하기를 누르면 이어짐',q.evaluate('game.t')>t);q.go_back();q.click('#askY');ck('나가기',q.evaluate('view')=='home')
    # 배달 고르기 안내
    q.evaluate("newSeries([3,1]);startGame('ai',{names:['나','컴'],lv:LEVELS[0],rule:'pang'});game.t=-.05;game.ai=1e9;0");q.wait_for_function('game.live');q.evaluate("$('intro').hidden=true;game.me.cool=1e9;for(const[l,x]of[[1,60],[6,200],[4,310]]){const f=game.me.add(l,x,520-RADIUS[l]);f.age=3}0");q.wait_for_timeout(300)
    q.click('#t1 button:nth-child(2)');q.wait_for_timeout(300);ck('고르기: 안내, 손가락, 남은 시간',q.is_visible('#pickBar') and q.locator('#hand').get_attribute('hidden') is None and '초' in q.inner_text('#pickS'),q.inner_text('#pickBar'))
    r=q.locator('#c1').bounding_box();tap=lambda x,y:q.mouse.click(r['x']+x/360*r['width'],r['y']+y/520*r['height'])
    tap(200,463);q.wait_for_timeout(120);ck('고르기: 큰 과일은 까닭을 알려 줌','너무 커요' in q.inner_text('#pickW') and q.evaluate('!!game.me.sel'),q.inner_text('#pickW'))
    q.evaluate("(()=>{const f=game.me.add(SEED,120,509);f.age=3})()");tap(120,509);q.wait_for_timeout(120);ck('고르기: 씨앗은 못 고름','씨앗' in q.inner_text('#pickW'),q.inner_text('#pickW'))
    q.click('#pickX');q.wait_for_timeout(100);ck('고르기: 취소하면 손가락도 사라짐',q.locator('#hand').get_attribute('hidden') is not None and q.evaluate("game.me.items.includes(10)"))
    # 상대 정보
    q.evaluate("game.op.sp=100;game.op.fever=6;0");q.wait_for_timeout(200);ck('상대 필살기 예고',q.inner_text('#opFx')=='필살 준비!');q.evaluate("game.op.sp=30;0");q.wait_for_timeout(200);ck('상대 피버 표시',q.inner_text('#opFx')=='피버!')
    q.evaluate("game.op.step=()=>{};game.op.fs=[];for(let y=480;y>150;y-=70)for(const x of[60,180,300]){const f=game.op.add(6,x,y);f.age=5}0");q.wait_for_timeout(500);ck('상대 위험 표시',q.inner_text('#opDg')=='위험!',q.evaluate('dangerOf(game.op)'));m=q.locator('#mini').bounding_box();ck('상대 판이 예전(32x44)보다 큼',m['width']>=56 and m['height']>=80,m)
    # 결과: 실제로 한 일의 수, 경험치
    q.evaluate("$('end').hidden=true;showScreen('home');newSeries([3,1]);startGame('ai',{names:['나','컴'],lv:LEVELS[0],rule:'pang'});game.t=-.05;game.ai=1e9;0");q.wait_for_function('game.live')
    q.evaluate("game.me.onAtk(4);game.me.onAtk(2);game.me.onCounter(1);game.me.sp=100;game.me.useSpecial();window.__x=mark.lv.xp;game.t=36;game.me.score+=40;game.me.merges+=5;finishGame(0,'상대가 나갔어요',true)");q.wait_for_selector('#end',state='visible');s=q.inner_text('#stats')
    ck('결과: 공격·반격·필살기 수',re.search(r'2\s*성공한 공격',s) and re.search(r'1\s*반격',s) and re.search(r'1\s*필살기',s),s.replace('\n',' '));ck('결과: 상대가 나간 승리는 따로 표시',q.inner_text('#eT')=='상대가 나가서 끝났어요' ,q.inner_text('#eT'))
    ck('결과: 얻은 경험치가 실제 차이와 같음',q.inner_text('#xpG').startswith('+%d EXP'%q.evaluate('levelNow().xp-__x')),q.inner_text('#xpG'));q.click('#leave')
    # 소리: 곡은 하나만, 겹침 제한, 앱 전환 뒤 되살아남
    q.wait_for_timeout(1500);q.evaluate("window.__src=0;const _s=AudioBufferSourceNode.prototype.start;AudioBufferSourceNode.prototype.start=function(...a){if(this.loop)__src++,this.addEventListener('ended',()=>__src--);else window.__fx=(window.__fx||0)+1;return _s.apply(this,a)};playTrack(null);0")
    q.wait_for_timeout(2200)
    for i in range(6):q.evaluate("playTrack('battle')");q.evaluate("playTrack('title')")
    q.wait_for_timeout(3500);n=q.evaluate('__src');ck('배경음악이 겹쳐 나오지 않음',n==1,n)
    q.evaluate("window.__fx=0;for(let i=0;i<60;i++)sfx(['pop','big','bell','bomb','hit','thud'][i%6]);0");ck('효과음이 몰려도 8개까지',q.evaluate('__fx')<=8,q.evaluate('__fx'))
    q.evaluate("audioCtx.suspend()");q.wait_for_timeout(2600);ck('소리가 멈추면 스스로 되살림',q.evaluate('audioCtx.state')=='running')
    z=E.page(init="delete window.AudioContext;delete window.webkitAudioContext;Object.defineProperty(Navigator.prototype,'vibrate',{value:undefined});");z.goto(U);z.click('#mSolo');z.wait_for_function('game&&game.live',timeout=15000);z.click('#snd');ck('소리와 진동이 없는 기기에서도 됨',z.is_visible('#sndBox') and not z.is_visible('#oVib'));z.context.close()
    # 회전, 글자 칸
    q.set_viewport_size({'width':844,'height':390});q.wait_for_timeout(400);q.set_viewport_size({'width':390,'height':844});q.wait_for_timeout(500);f=q.evaluate("[document.documentElement.scrollWidth<=innerWidth,document.documentElement.scrollHeight-innerHeight]");ck('돌렸다가 돌아오면 원래대로',f[0] and f[1]<=1,f)
    q.click('#tbRec');q.click('#pfN');q.wait_for_timeout(200);ck('글자를 쓰는 동안 탭이 비켜 줌',not q.is_visible('#tabs'))
    ck('자바스크립트 오류 없음',not E.errs,E.errs[:3])
  sw_test()
  sys.exit(bad>0)
