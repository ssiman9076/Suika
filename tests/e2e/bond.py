# 친구와 쌓는 이야기(라이벌, 단짝), 숙련도 선물, 과일을 크게 보는 도감
import sys
from harness import Env
import pang
from pang import ck,shot,live,room
U='http://localhost:8123/'
ME="'@abcdefghijklmnop'"
FILL="""()=>{const d=Date.now(),day=864e5,h=[];for(let i=0;i<10;i++)h.push([d-(10-i)*day,[0,1,0,0,1,0,2,0,1,0][i],0,[3,3,1,3,5,3,1,3,5,3][i],[30,-20,55,80,-12,41,0,90,-66,120][i]]);
store.set('suika-rec',{'@abcdefghijklmnop':{r:[14,11,1],at:d,n:'바다',ids:['@abcdefghijklmnop'],st:{w:0,n:3},co:{m:1840,l:22,w:5,p:19,t:8400,h:31,s:6,g:4,c:11},x:{d:d-63*day,h,bs:5,cb:186,fc:{3:[8,5],1:[3,1],5:[3,5]},wk:[weekNo(),3,2,0],cc:12,ch:3}}});
store.set('fp-coop',{...growth(),fu:{'twin|a~1':{n:'바다',p:'@abcdefghijklmnop',a:d-5*day,s:400,c:1},'heart|z~1':{n:'하늘',p:'@zzzzzzzzzzzzzzzz',a:d,s:5,c:1}}})}"""
def seen(P,js,ms=6000):
    try:P.wait_for_function(js,timeout=ms);return True
    except Exception:return False
with Env() as E:
    P=E.page(h=797,scale=2);P.goto(U);P.wait_for_function('window.gameReady');P.evaluate(FILL);P.evaluate("openFriends()");P.wait_for_timeout(300);ck('친구 목록에 단짝 단계',P.inner_text('.fr .bond')=='환상의 콤비',P.inner_text('.fr'));P.click('.fr');P.wait_for_timeout(300);t=P.inner_text('.palbox');ck('단짝: 단계, 함께한 날, 구한 수, 시간','4단계 환상의 콤비' in t and '64일째' in t and '10번' in t and '2시간 20분' in t,t.replace('\n',' ')[:200]);ck('함께 발견한 과일은 그 친구와 만든 것만','쌍둥이 사과' in t and '하트 복숭아' not in t and '1/5' in t);ck('열면 맨 위부터 보임',P.evaluate("document.querySelector('.palbox .card').scrollTop")==0);b=P.locator('.palbox [data-t=duel]').bounding_box();ck('탭이 누르기 좋은 크기',b['height']>=40 and b['width']>=120,b);shot(P,'bond')
    P.click('.palbox [data-t=duel]');P.wait_for_timeout(200);t=P.inner_text('.palbox');ck('라이벌: 전적, 연승, 역전, 주력, 이번 주',all(x in t for x in('14승 11패 1무','5연승','186점','복숭아요정','멜론경비','3승 2패')) and P.locator('.last10 i').count()==10,t.replace('\n',' ')[:260]);shot(P,'bond-duel')
    w=P.evaluate("(()=>{const c=duoCard(friendsList()[0]);return[c.width,c.height,c.toDataURL('image/png').length>40000]})()");ck('기념 카드가 그려짐',w==[1080,1350,True],w);P.evaluate("window.__s=0;navigator.canShare=()=>true;navigator.share=async o=>{window.__s=o.files[0].type};0");ck('누르기 전에는 공유하지 않음',P.evaluate("window.__s")==0);P.click('.palbox [data-a=card]');ck('단추를 눌러야 공유',seen(P,"window.__s==='image/png'"));P.keyboard.press('Escape');ck('Esc로 닫힘',P.locator('.palbox').count()==0)
    # 숙련도 선물
    P.evaluate("prog.ch[0]={x:620,w:200,g:260};prog.ch[1]={x:3000,w:900,g:1400};saveProg();openChars()");P.wait_for_timeout(200);ck('숙련도: 앞의 열 단계 기준은 그대로',P.evaluate("MASTER.slice(0,10).join()")=='0,3,8,16,30,50,80,120,170,240' and P.evaluate("MASTER.length")==50 and P.evaluate("MASTER.every((v,i)=>!i||v>MASTER[i-1])"));t=P.inner_text('#mcGift');ck('열린 선물과 잠긴 선물',"칭호 '수박 대장군'" in t and P.locator('#mcGift .on').count()==6,P.locator('#mcGift .on').count());ck('특별한 색을 입음',P.evaluate("$('mcC').style.filter").startswith('hue-rotate'));P.click('[data-tint]');ck('마음에 안 들면 벗을 수 있음',P.evaluate("$('mcC').style.filter")=='' and P.evaluate("!tintOn(0)"));P.click('#mcList [data-c="1"]');P.wait_for_timeout(200);ck('숙련도 50: 마스터 왕관',P.evaluate("$('mcStage').classList.contains('mk5')") and P.locator('#mcGift .on').count()==9)
    same=P.evaluate("""(()=>{const run=x=>{let k=1;Math.random=()=>(k=k*16807%2147483647)/2147483647;Matter.Common._nextId=Matter.Common._seed=0;prog.ch[1]={x,w:0,g:0};const b=new Board(360,520,9,{solo:false,ch:1,fair:true,rule:'classic',side:'a',round:1});b.gold=masterHas(1,'fx');for(let i=0;i<40;i++){b.aim(60+i*37%240);b.cool=0;b.drop();if(i===20){b.sp=100;b.useSpecial()}for(let k=0;k<30;k++)b.step(1/60)}return [b.score,b.sent,b.sp,b.fs.length].join()};return [run(0),run(3000)]})()""");ck('숙련도가 높아도 경기의 세기는 같음',same[0]==same[1],same)
    # 도감
    P.evaluate("prog.made=[0,40,30,22,18,12,9,6,0,0,0];prog.dx={f:{5:DEX_FLIP-Date.UTC(2026,11,3)},c:{5:4},n:{5:'바다'}};saveProg();openDex('fruit')");P.wait_for_timeout(200);P.click('[data-l="5"]');P.wait_for_timeout(300);t=P.inner_text('.fruitbox');ck('과일 하나: 성격, 버릇, 처음 만난 날, 콤보, 친구',all(x in t for x in('느긋함','버릇','2026.12.3','12개','4콤보','바다님')),t.replace('\n',' ')[:200]);shot(P,'dex-fruit');P.evaluate("document.querySelector('.palbox')?.remove();openFruit(9)");t=P.inner_text('.fruitbox');ck('못 만난 과일은 이름을 숨기고 방법만','???' in t and '배 두 개를 합치면' in t and '멜론' not in t,t.replace('\n',' '));P.evaluate("document.querySelector('.palbox').remove();0")
    P.evaluate("startGame('solo',{names:['나','최고 기록']});0");live(P,15000);P.evaluate("game.me.made[8]=1;game.me.chain[8]=6;game.me.dead=true;0");P.wait_for_selector('#end',state='visible',timeout=15000);ck('처음 만든 날과 콤보가 남음',P.evaluate("dexFact(8).combo")==6 and abs(P.evaluate("dexFact(8).at-Date.now()"))<60000 and P.evaluate("dexFact(8).pal")=='',P.evaluate("dexFact(8)"));P.context.close()
    # 온라인: 실제 경기 결과가 이야기로 쌓임
    A,(B,)=room(E,'help');A.click('#wGo');live(A);live(B)
    for P in(A,B):P.evaluate("game.co.time=1e4;game.me.cool=1e9;game.t0-=65000;0")
    A.wait_for_timeout(600);A.evaluate("game.me.made[7]+=3;game.me.merges+=9;game.co.best=1e9;0");[P.wait_for_selector('#end',state='visible',timeout=20000) for P in(A,B)];s=[P.evaluate("(()=>{const f=friendsList()[0];return f&&{c:f.co.c,p:f.co.p,t:f.co.t,x:!!f.x?.d,b:bondWith(f).xp}})()") for P in(A,B)];ck('협동 한 판이 두 기기에 한 번씩',all(q and q['c']==1 and q['p']==1 and q['t']>=60 and q['x'] for q in s),s);ck('모르는 사람(빠른 대전)은 남기지 않음',A.evaluate("(()=>{const n=friendsList().length;match.quick=1;storyDuel(0);const r=friendsList().length===n&&!friendsList()[0].x.h?.length;match.quick=0;return r})()"));A.context.close();B.context.close()
    ck('자바스크립트 오류 없음',not E.errs,E.errs[:3])
print('실패',pang.bad);sys.exit(pang.bad>0)
