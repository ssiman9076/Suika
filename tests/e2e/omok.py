# 과일 오목 통합 테스트. 실행: CHROME=/usr/bin/google-chrome python3 tests/e2e/omok.py [화면 저장 폴더]
import os,sys
sys.path.insert(0,os.path.dirname(os.path.abspath(__file__)))
from harness import Env,leave,ROOT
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
    # 마지막 수를 놓고 0.2~1.3초 사이에 다섯 돌 가운데 어느 것이 떠 있는지(1)
    hop=q.evaluate("""(()=>{const K=CanvasRenderingContext2D.prototype,tr=K.translate,now=performance.now,t0=mini.putAt,g=document.createElement('canvas').getContext('2d'),k=20;
      return [200,700,850,1000,1150,1300].map(t=>{const at=[];K.translate=function(x,y){at.push([x,y]);return tr.call(this,x,y)};performance.now=()=>t0+t;try{drawOmok(g,k*13)}finally{performance.now=now;K.translate=tr}
        return mini.win.map(i=>at.some(([x,y])=>Math.abs(x-(i%13+.5)*k)<.01&&Math.abs(y-((i/13|0)+.95)*k)<.01)?0:1).join('')})})()""")
    ck('오목: 이긴 다섯 돌이 한쪽 끝부터 차례로 뜀',hop==['00000','10000','11000','11100','01110','00111'],hop)
    # 복기: 결과 화면에서 열어 한 수씩 본다
    at=lambda P:P.evaluate("[omokV.at,omokV.log.length,$('omvK').textContent].join()")
    q.click('#omRe');a=at(q);q.click('[data-k=first]');b=at(q);off=q.is_disabled('[data-k=prev]') and q.is_disabled('[data-k=first]') and q.is_enabled('[data-k=next]')
    for i in range(3):q.click('[data-k=next]')
    c=at(q);q.click('[data-k=prev]');d=at(q);q.click('[data-k=last]');e=at(q);ck('오목 복기: 처음, 이전, 다음, 끝이 한 수씩 맞게 움직임',[a,b,c,d,e]==['9,9,9 / 9수','0,0,0 / 9수','3,3,3 / 9수','2,2,2 / 9수','9,9,9 / 9수'] and off and q.is_disabled('[data-k=next]'),[a,b,c,d,e])
    ck('오목 복기: 몇 수까지 놓인 모습이 실제로 둔 차례와 같음',q.evaluate("omokV.log.join()==mini.log.join()&&omokV.G.l.join()==mini.log.join()"))
    q.click('#omvN');q.wait_for_timeout(200);shot(q,'replay');ck('오목 복기: 수 번호를 켜면 이 기기에 남음',q.evaluate("omokV.nums&&omokV.nth[mini.log[8]>>2]==9&&omokOpt().n==1"))
    q.click('[data-k=play]');q.wait_for_function("omokV.at==0||omokV.at==1");q.wait_for_function("omokV.at>=4",timeout=15000);ck('오목 복기: 끝에서 누르면 처음부터 저절로 넘어감',q.evaluate("omokV.auto") and q.inner_text('[data-k=play]').strip()=='멈춤',at(q))
    q.click('[data-k=play]');a=at(q);q.wait_for_timeout(1300);ck('오목 복기: 멈추면 그대로',a==at(q),a);q.click('[data-k=play]');q.wait_for_function("omokV.at==9&&!omokV.auto",timeout=15000);ck('오목 복기: 끝까지 가면 스스로 멈춤',True)
    q.locator('#omvR').evaluate("e=>{e.value=5;e.dispatchEvent(new Event('input',{bubbles:true}))}");a=at(q);q.keyboard.press('ArrowRight');q.keyboard.press('ArrowLeft');q.keyboard.press('ArrowLeft');ck('오목 복기: 막대와 화살표 키로도 움직임',a=='5,5,5 / 9수' and at(q)=='4,4,4 / 9수',at(q))
    q.go_back();q.wait_for_timeout(300);ck('오목 복기: 뒤로 가기를 누르면 결과 화면으로',q.evaluate("!omokOpen()&&view=='mplay'") and q.is_visible('#again'));q.click('#omRe');q.keyboard.press('Escape');ck('오목 복기: Esc로도 닫힘',q.evaluate("!omokOpen()") and q.is_visible('#end'))
    q.click('#again');live(q);ck('오목: 다음 판은 다른 사람이 먼저',q.inner_text('#mT')=='2번 차례');ck('오목 복기: 다음 판에서는 단추가 보이지 않음',not q.is_visible('#omRe'));leave(q,'#mQuit')
    q.click('#mhM [data-m=ai2]');live(q)
    for i in range(3):
        q.wait_for_function("omokMine()>=0",timeout=9000);c=q.evaluate("omokBoard(mini.log).indexOf(-1)");put(q,c%13,c//13)
    q.wait_for_function("mini.log.length>=6",timeout=9000);ck('오목: 컴퓨터가 번갈아 둠',True,q.evaluate("mini.log.length"));leave(q,'#mQuit')
    # 전문가: 생각하는 동안 누르면 까닭을 알려 주고, 정한 시간 안에 둔다
    q.evaluate("(()=>{const f=omokThink;window.used=[];omokThink=(...a)=>{const t=f(...a),r=t.run,s=performance.now();t.run=(ms)=>{const d=r(ms);if(d&&!t.seen){t.seen=1;used.push([a[3],Math.round(t.info.used),Math.round(performance.now()-s)])}return d};return t}})()")
    q.click('#mhM [data-m=ai3]');live(q);ck('오목 전문가: 이름과 얼굴이 맞음',q.evaluate("mini.seats[1].n+mini.seats[1].c")=='과일 도사5')
    for x,y in [(6,6),(7,7),(4,8)]:
        q.wait_for_function("omokMine()>=0",timeout=9000);c=q.evaluate("([x,y])=>{const b=omokBoard(mini.log);let c=y*13+x;while(b[c]!==-1)c++;return c}",[x,y]);put(q,c%13,c//13)
        if x==7:q.wait_for_timeout(60);tap(q,1,1);ck('오목: 컴퓨터 차례에 누르면 까닭을 알려 줌',q.is_visible('#mNo') and q.inner_text('#mNo')=='컴퓨터가 생각하고 있어요' and q.evaluate("mini.pick")==-1,q.inner_text('#mNo'))
    q.wait_for_function("mini.log.length>=6",timeout=12000);u=q.evaluate("used");ck('오목 전문가: 한 수마다 생각 시간을 지킴',all(l==3 and t<=620 and w<=2300 for l,t,w in u) and len(u)==3,u)
    # 컴퓨터가 이긴 판도 남는다
    q.evaluate("(()=>{const r=(y,p)=>[2,3,4,5].map(x=>(y*13+x)*4+p),a=r(1,0),b=r(11,1);b[0]=(11*13+2)*4+1;mini.log=[];for(let i=0;i<4;i++)mini.log.push(a[i],b[i]);mini.log.push((9*13+9)*4);mini.think=null;mini.turnAt=Date.now()})()");end(q);ck('오목: 컴퓨터가 이기면 진 것으로',q.inner_text('#eT')=='아쉽게 졌어요' and '0승 1패' in q.inner_text('#eS'),q.inner_text('#eS'))
    q.click('#leave');q.click('#mhM [data-m=log]');t=q.locator('.olist button').all_inner_texts();shot(q,'log');ck('오목 지난 판: 최근 것부터 이 기기에 남음',len(t)==2 and '과일 도사에게 졌어요' in t[0] and '컴퓨터 전문가' in t[0] and '1번 승리' in t[1],t)
    q.click('.olist button:nth-child(2)');ck('오목 지난 판: 고르면 그 판을 복기',at(q)=='9,9,9 / 9수' and q.evaluate("omokV.G.m")=='local');q.click('#omvX');ck('오목 지난 판: 닫으면 목록으로',q.is_visible('.olist'));q.click('#omvX');ck('오목 지난 판: 목록도 닫힘',q.evaluate("!omokOpen()&&view=='mhome'"))
    # 한 수 시간: 고르면 남고, 창이 떠 있으면 멈추고, 다 되면 고른 자리나 아무 데나 대신 둔다
    q.click('[data-o=t][data-v="30"]');q.click('[data-o=f][data-v="1"]');q.evaluate("openMode('omok')");ck('오목 고르기: 화면을 다시 열어도 그대로',q.evaluate("[...document.querySelectorAll('.osg [aria-pressed=true]')].map(b=>b.textContent).join()")=='30초,마주 보기')
    q.click('#mhM [data-m=ai1]');live(q);q.wait_for_timeout(300);t=q.inner_text('#mS');q.evaluate("mini.spent=20");q.click('#msnd');q.wait_for_timeout(150);a=q.evaluate("mini.spent");q.wait_for_timeout(700);b=q.evaluate("mini.spent");q.click('#stX');q.wait_for_timeout(400);ck('오목 시간: 한 수에 30초이고, 설정을 여는 동안은 멈춤',t in('30초','29초') and a==b and q.evaluate("mini.spent")>b and q.inner_text('#mS').endswith('초'),[t,a,b])
    tap(q,9,3);q.evaluate("mini.spent=29.9");q.wait_for_function("mini.log.length>=1",timeout=5000);ck('오목 시간: 다 되면 고른 자리에 놓임',q.evaluate("mini.log[0]")==(3*13+9)*4 and '고른 자리' in q.evaluate("mini.note.text"),q.evaluate("mini.note.text"))
    q.wait_for_function("omokMine()>=0",timeout=9000);a=q.evaluate("mini.spent");q.evaluate("mini.spent=29.9");q.wait_for_function("mini.log.length>=3",timeout=5000);ck('오목 시간: 고른 곳이 없으면 대신 둠. 컴퓨터 차례에는 흐르지 않음',a<1 and '대신' in q.evaluate("mini.note.text"),[a,q.evaluate("mini.note.text")]);leave(q,'#mQuit')
    # 마주 보기: 둘째 사람 앞에 얼굴과 단추가 거꾸로
    q.click('#mhM [data-m=local]');live(q);put(q,6,6);a=q.evaluate("['mGo2'].concat(0).map(i=>getComputedStyle(i?$(i):$('mriv').children[1]).rotate).join()");b=q.evaluate("[$('mGo2').getBoundingClientRect().bottom<$('mc').getBoundingClientRect().top,$('mGo').getBoundingClientRect().top>$('mc').getBoundingClientRect().bottom,$('mriv').children[1].getBoundingClientRect().bottom<$('mc').getBoundingClientRect().top]")
    tap(q,7,6);q.wait_for_timeout(100);c=[q.is_enabled('#mGo2'),q.is_disabled('#mGo')];shot(q,'face');q.click('#mGo2');ck('오목 마주 보기: 위쪽 사람의 얼굴과 단추가 거꾸로이고 그 단추로 둠',a=='180deg,180deg' and all(b) and all(c) and q.evaluate("mini.log.length")==2,[a,b,c])
    tap(q,6,6);a=q.evaluate("[$('mNo').textContent,$('mNo').classList.contains('flip'),!!mini.shake].join()");put(q,6,7);tap(q,6,7);b=q.evaluate("[$('mNo').textContent,$('mNo').classList.contains('flip')].join()");ck('오목: 돌이 있는 자리를 누르면 까닭을, 차례인 사람 쪽으로 보여 줌',a=='이미 돌이 있어요,false,true' and b=='이미 돌이 있어요,true',[a,b]);q.wait_for_timeout(1700);ck('오목: 까닭은 잠깐만 보임',not q.is_visible('#mNo'))
    leave(q,'#mQuit');q.click('[data-o=t][data-v="0"]');q.click('[data-o=f][data-v="0"]');q.click('#mhM [data-m=local]');live(q);q.wait_for_timeout(200);ck('오목: 시간 없음과 같은 쪽이면 예전 그대로',q.inner_text('#mS')=='0수' and not q.is_visible('#mGo2') and q.evaluate("$('mGo').getBoundingClientRect().width>340"));leave(q,'#mQuit')
    # 좁은 화면부터 넓은 화면까지: 넘치지 않고, 누를 곳은 44px 이상
    w=[]
    for W,H in [(320,568),(360,640),(390,797),(440,956)]:
        q.set_viewport_size({'width':W,'height':H});q.wait_for_timeout(150);size="(r)=>[...document.querySelectorAll(r)].filter(b=>b.offsetParent).map(b=>{const q=b.getBoundingClientRect();return Math.min(q.width,q.height)}).reduce((a,b)=>Math.min(a,b),99)"
        m=q.evaluate(size,'#mhM button');o=q.evaluate("document.documentElement.scrollWidth-innerWidth");q.click('#mhM [data-m=log]');l=q.evaluate(size,'#omv button');q.click('.olist button');r=q.evaluate(size,'#omv button');v=q.evaluate("(()=>{const e=[...$('omv').querySelectorAll('*')].map(x=>x.getBoundingClientRect());return [Math.max(...e.map(x=>x.right))-innerWidth,Math.max(...e.map(x=>x.bottom))-innerHeight]})()")
        w.append([W,round(m),round(l),round(r),o,*[round(x) for x in v]]);q.click('#omvX');q.click('#omvX')
    ck('오목: 320~440px에서 넘치지 않고 누를 곳이 44px 이상',all(m>=44 and l>=44 and r>=44 and o<=0 and x<=0 and y<=0 for _,m,l,r,o,x,y in w),w)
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
    q.wait_for_function("mini.done||omokMine()>=0",timeout=15000);r=q.evaluate("[Math.max(...runs),runs.sort((a,b)=>a-b)[runs.length>>1],Math.max(...tot),runs.length]");ck('오목: 6배 느린 기기에서도 조금씩 나눠 생각',r[1]<25 and r[3]>6,'조각 최대 %.1f, 중앙 %.1f, 한 수 합계 최대 %.0fms, %d조각'%tuple(r))
    # 전문가도 느린 기기에서 한 수가 늘어지지 않는다
    leave(q,'#mQuit') if not q.evaluate("mini.done") else q.evaluate("quitMini()")
    q.evaluate("(()=>{const f=omokThink;window.wall=[];omokThink=(...a)=>{const t=f(...a),r=t.run,s=performance.now();t.run=(ms)=>{const d=r(ms);if(d&&!t.seen){t.seen=1;wall.push([Math.round(t.info.used),Math.round(performance.now()-s)])}return d};return t}})()")
    q.click('#mhM [data-m=ai3]');live(q)
    for c in(84,70,98):q.wait_for_function("mini.done||omokMine()>=0",timeout=20000);q.evaluate("c=>{const b=omokBoard(mini.log);while(b[c]!==-1)c++;omokPut(c,0)}",c)
    q.wait_for_function("mini.done||omokMine()>=0",timeout=20000);w=q.evaluate("wall");ck('오목 전문가: 6배 느린 기기에서도 한 수가 2.5초를 넘지 않음',len(w)>=3 and max(x[1] for x in w)<=2500,w);q.context.close()
    q=E.page(h=844,scale=2);q.goto('http://localhost:8123/');q.click('#mOmok');q.click('#mhM [data-m=local]');live(q);r=q.locator('#mc').bounding_box();k=r['width']/13
    q.evaluate("(([x,y])=>{const o={pointerId:7,pointerType:'touch',bubbles:true,cancelable:true};$('ma').dispatchEvent(new PointerEvent('pointerdown',{...o,clientX:x,clientY:y}));$('ma').dispatchEvent(new PointerEvent('pointermove',{...o,clientX:x+60,clientY:y+30}))})",[r['x']+6.5*k,r['y']+6.5*k]);q.wait_for_timeout(200);shot(q,'loupe');ck('오목: 손가락을 끌면 놓을 자리가 따라오고 돋보기가 뜸',q.evaluate("!!mini.touch&&mini.pick>=0"));q.context.close()
    # 새 화면의 접근성(글자 대비, 단추 이름, 역할). 밝은 화면과 어두운 화면 둘 다
    AXE=open(os.path.join(ROOT,'node_modules/axe-core/axe.min.js')).read();RUN="axe.run(document,{resultTypes:['violations'],runOnly:['wcag2a','wcag2aa','wcag21a','wcag21aa']}).then(r=>r.violations.map(v=>[v.id,...v.nodes.slice(0,3).map(n=>n.target.join(' ')+' '+(n.any[0]?.data?.contrastRatio??''))]))"
    for d in(False,True):
        q=E.page(h=797,dark=d);q.emulate_media(reduced_motion='reduce',color_scheme='dark' if d else 'light');q.goto('http://localhost:8123/');q.wait_for_function('window.gameReady');q.wait_for_timeout(700);q.evaluate("document.querySelectorAll('.gift,.notice').forEach(e=>e.remove())");q.evaluate(AXE+';0');w=[]
        q.evaluate("keepOmok({mode:'ai',my:0,o:{lv:3},seats:[{n:'나',c:0},{n:'과일 도사',c:5}],log:[336,341,392,397,448,453],rank:[0,1]})")
        q.click('#mOmok');w+=[['소개',x] for x in q.evaluate(RUN)];q.click('[data-m=log]');w+=[['지난 판',x] for x in q.evaluate(RUN)];q.click('.olist button');q.click('[data-k=prev]');q.click('#omvN');q.wait_for_timeout(200);w+=[['복기',x] for x in q.evaluate(RUN)];shot(q,f'replay-{"dark" if d else "light"}');q.click('#omvX');q.click('#omvX')
        q.evaluate("startOmok('local',{seats:[{id:'me',n:'1번',c:0},{id:'p2',n:'2번',c:1}],lim:30,face:1})");live(q);q.evaluate("omokPut(84,0);mini.spent=26");tap(q,6,6);q.wait_for_timeout(150);w+=[['마주 보기',x] for x in q.evaluate(RUN)]
        q.evaluate("mini.log=[0,1,2,3,4].flatMap(i=>i<4?[(26+i)*4,(52+i)*4+1]:[(26+i)*4])");end(q);q.wait_for_timeout(400);w+=[['결과',x] for x in q.evaluate(RUN)];ck(f"오목: {'어두운' if d else '밝은'} 화면의 소개, 지난 판, 복기, 마주 보기, 결과에 접근성 문제 없음",not w,w);q.context.close()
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
    A.wait_for_timeout(800);r0=A.evaluate("match.round")
    for P in(A,B):P.click('#omRe')
    l=[P.evaluate("omokV.G.l.join()") for P in(A,B)];ck('오목 온라인 복기: 4명 판도 두 쪽이 같은 차례로 봄',l[0]==l[1] and len(l[0].split(','))==18 and A.locator('.opl>div').count()==4,[A.inner_text('#omvS'),B.inner_text('#omvS')]);shot(A,'replay4');A.click('#omvX');B.click('#omvX')
    B.evaluate("setOmokOpt('t',60);setOmokOpt('f',1)");B.click('#again');B.click('#omRe');A.wait_for_timeout(400);A.click('#again');A.wait_for_function(f"match.round=={r0+1}",timeout=9000);live(A);live(B);ck('오목: 결과에서 바로 재대결',A.evaluate("mini.seats.length")==2);ck('오목 온라인 복기: 보는 사이에 다음 판이 시작되면 닫힘',B.evaluate("!omokOpen()"))
    ck('오목 온라인: 고른 시간과 앉는 쪽은 온라인에 쓰지 않음(30초 그대로)',B.evaluate("[mini.lim,mini.face,$('mGo2').hidden].join()")=='30,false,true' and B.inner_text('#mS').endswith('초'),B.inner_text('#mS'))
    a=A.evaluate("omokTheme");B.click('#mSkin');B.wait_for_timeout(500);ck('오목 온라인: 판 모양을 바꿔도 상대 화면은 그대로',A.evaluate("omokTheme")==a and B.evaluate("omokTheme")!=a,[a,B.evaluate("omokTheme")])
    # 상대가 끊긴 동안에는 시간이 멈추고 대신 두지 않는다
    r=A.evaluate("(()=>{const n=Date.now();mini.turnAt=n-29000;match.gone=n-4000;omokNet(n);const a=n-mini.turnAt;omokNet(n+60000);const b=n+60000-mini.turnAt,c=mini.log.length,k=OMOK_TURN;omokBar();const t=$('mSay').hidden?'':$('mSay').textContent;match.gone=0;miniSentAt=0;mini.heldAt=0;mini.turnAt=Date.now();return[a,b,c,t]})()")
    ck('오목: 끊긴 동안 시간이 멈춤',r==[25000,25000,0,'다시 연결하고 있어요'],r)
    # 엉뚱한 입력: 남의 차례, 이미 둔 자리
    f=A.evaluate("mini.first");F,S=(A,B) if f==0 else (B,A);ck('오목: 남의 차례에는 못 둠',S.evaluate("omokPut(5,mini.my)")==False and S.evaluate("mini.log.length")==0);tap(S,5,5);ck('오목 온라인: 상대 차례에 누르면 누구 차례인지 알려 줌','님 차례예요' in S.inner_text('#mNo') and S.evaluate("mini.pick")==-1,S.inner_text('#mNo'))
    for i in range(4):put(F,2+i,2);put(S,2+i,4)
    ck('오목: 이미 둔 자리에는 못 둠',F.evaluate("omokPut(2*13+2,mini.my)")==False)
    put(F,6,2)
    for P in(A,B):end(P)
    F.wait_for_timeout(500);shot(F,'omokwin');ck('오목: 상대별 전적이 남음',sorted([F.evaluate("Object.values(omokRecords().r)[0].r.join()"),S.evaluate("Object.values(omokRecords().r)[0].r.join()")])==['0,1,0','1,0,0'],F.inner_text('#eS'))
    ck('오목: 끝난 뒤에는 못 둠',F.evaluate("omokPut(100,0)||omokPut(100,1)")==False)
    l=[P.evaluate("JSON.stringify(omokLogs().map(g=>[g.m,g.s.length,g.l.length,g.r[0]===g.my?1:0]))") for P in(F,S)];ck('오목 온라인: 두 쪽 모두 지난 판에 남음',l==['[["online",2,9,1],["online",4,18,%d]]'%(l[0][-3]=='1'),'[["online",2,9,0],["online",4,18,%d]]'%(l[1][-3]=='1')],l)
    A.click('#toRoom');B.click('#toRoom');A.click('#wGs [data-g=suika]');B.click('#wRdy');A.wait_for_selector('#wGo:enabled');A.click('#wGo')
    for P in(A,B):P.wait_for_function("game&&game.live",timeout=15000)
    ck('같은 방에서 수박 대전으로 돌아가기',True);leave(A,'#quit')
    ck('자바스크립트 오류 없음',not E.errs,E.errs[:3])
sys.exit(bad>0)
