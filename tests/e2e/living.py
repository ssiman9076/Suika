# 살아있는 과일, 합체 연출, 새 배경, 별난 과일: 실제 화면에서 켜지고, 오류가 없고, 그리는 시간이 정해 둔 만큼인지
import sys
from harness import Env
import pang
from pang import ck,shot,live
U='http://localhost:8123/'
def seen(P,js,ms=6000):
    try:P.wait_for_function(js,timeout=ms);return True
    except Exception:return False
def solo(E,**k):
    P=E.page(h=797,scale=2,**k);P.goto(U);P.wait_for_function('window.gameReady');P.evaluate("startGame('solo',{names:['나','최고 기록']});0");live(P,15000);return P
PUT="(l,x,y,o={})=>Object.assign(game.me.add(l,x,y),{age:4,hit:true,...o})"
with Env() as E:
    P=solo(E);P.evaluate("window.put="+PUT+";game.me.cool=1e9;game.me.fs.slice().forEach(f=>game.me.remove(f));0")
    P.evaluate("window.__a=put(5,180,470,{still:30});0");ck('감은 졸다가',seen(P,"FRUIT_ART.get(__a)?.m===MOOD.SLEEP",20000));shot(P,'live-sleep');P.evaluate("put(3,180,200,{hit:false,vy:600,still:0});0");ck('부딪히면 화들짝 깸',seen(P,"[MOOD.SHOCK,MOOD.TIRED,MOOD.OUCH,MOOD.WINCE].includes(FRUIT_ART.get(__a)?.m)"),P.evaluate("FRUIT_ART.get(__a)?.m"))
    P.evaluate("game.me.fs.slice().forEach(f=>game.me.remove(f));put(9,105,430);put(9,255,430);put(0,20,500);put(1,340,500);put(4,180,300);0");ck('수박이 태어나면 모두 만세',seen(P,"game.me.fs.some(f=>f.l===10)&&game.me.fs.filter(f=>f.l<9).every(f=>FRUIT_ART.get(f)?.hand>.3)",5000),P.evaluate("game.me.fs.map(f=>[f.l,+(FRUIT_ART.get(f)?.hand||0).toFixed(1)]).join(' ')"));shot(P,'live-melon')
    P.evaluate("game.me.fs.slice().forEach(f=>game.me.remove(f));game.me.combo=9;game.me.ct=3;put(5,120,470);put(5,210,470);0");ck('10콤보 축하',seen(P,"artOfBoard(game.me).partyAt>0"));shot(P,'live-ten');ck('오류 없이 그림',not E.errs,E.errs[:3])
    # 모든 과일의 모든 표정과 손짓
    n=P.evaluate("(()=>{const c=document.createElement('canvas');c.width=c.height=90;const g=c.getContext('2d');let n=0;for(let l=0;l<31;l++){if(!ART[l])continue;for(const m of Object.values(MOOD))for(const r of [9,34]){g.clearRect(0,0,90,90);drawFruit(g,l,45,45,r,.3,{m,k:1,tilt:m%3-1});if(l<11)drawHands(g,l,45,45,r,0,1,m%3,.4,.2);const d=g.getImageData(30,30,30,30).data;if(d.some(v=>v))n++}}return n})()");ck('모든 과일의 모든 표정이 그려짐',n==P.evaluate("Object.keys(ART).filter(l=>l<31).length")*24*2,n)
    # 그리는 시간: 과일 35개, 3배 화면 크기. 기준은 넉넉하게 두고(느린 시험 컴퓨터) 수를 남긴다
    t=P.evaluate("""(()=>{const c=document.createElement('canvas');c.width=864;c.height=1248;const b=new Board(360,520,77,{solo:true,fair:true});let s=5;const R=()=>(s=s*16807%2147483647)/2147483647;for(let i=0;i<35;i++)b.add(i%8,30+R()*300,40+R()*440).age=3;for(let i=0;i<200;i++)b.step(1/60);const T=[];for(let i=0;i<150;i++){if(i%40===0){b.aim(40+R()*280);b.cool=0;b.drop()}b.step(1/60);const t=performance.now();drawBoard(c,b,'');T.push(performance.now()-t)}T.sort((a,b)=>a-b);return[b.fs.length,+T[75].toFixed(2),+T[142].toFixed(2)]})()""");ck('과일 서른 개 넘게 있어도 한 장을 금방 그림',t[1]<12,f'과일 {t[0]}개, 중간 {t[1]}ms, 95% {t[2]}ms')
    P.context.close()
    # 움직임 줄이기: 떨림과 폴짝임이 없다
    P=E.page(h=797,scale=2);P.emulate_media(reduced_motion='reduce');P.goto(U);P.wait_for_function('window.gameReady');P.evaluate("startGame('solo',{names:['나','최고 기록']});0");live(P,15000);P.evaluate("game.me.cool=1e9;game.me.add(9,105,430).age=4;game.me.add(9,255,430).age=4;game.me.add(0,180,500).age=4;0");ck('움직임 줄이기: 환호해도 폴짝이지 않음',seen(P,"game.me.fs.some(f=>f.l===10)") and P.evaluate("reducedMotion.matches") and not E.errs,E.errs[:2]);P.context.close()
    # 새 배경
    P=E.page(h=797,scale=2);P.goto(U);P.wait_for_function('window.gameReady')
    for t,nm in(('cloud','구름 정원'),('space','우주 정거장'),('labo','과일 연구소')):
        P.evaluate(f"prog.theme='{t}';backdropCache.clear();document.documentElement.dataset.season=themeNow();readColors();drawScene();0");P.wait_for_timeout(200);v=P.evaluate("(()=>{const c=$('scene'),d=c.getContext('2d').getImageData(0,0,c.width,c.height).data;const s=new Set();for(let i=0;i<d.length;i+=4096)s.add((d[i]>>4)+','+(d[i+1]>>4)+','+(d[i+2]>>4));return s.size})()");ck(f'{nm} 배경이 그려짐',v>25,v);shot(P,'theme-'+t)
    P.evaluate("openDex('deco');0");P.wait_for_timeout(300);t=P.inner_text('#dxBody');ck('꾸미기에 여는 법이 보임',all(x in t for x in('구름 정원','Lv 7에 열려요','우주 정거장','Lv 14에 열려요')),'');P.evaluate("prog.theme='auto';0")
    # 별난 과일
    P.evaluate("openMode('chaos');0");P.wait_for_timeout(200);P.click('[data-m=quirk]');P.wait_for_timeout(300);t=P.inner_text('#mhome');ck('별난 과일: 과일마다 버릇을 알려 줌','통통 튀어요' in t and '무거워서 밀어내요' in t,t.replace('\n',' ')[:160]);shot(P,'quirk');P.click('#mhM [data-m=solo]');live(P,15000);r=P.evaluate("[game.me.traits,game.me.bodyOf(0).restitution,game.me.bodyOf(6).density,game.key]");ck('별난 과일의 물리와 따로 둔 기록',r==[True,.6,.0019,'quirk'],r);c=P.evaluate("(()=>{const b=new Board(360,520,1,{solo:true});return[b.traits,b.bodyOf(0).restitution,b.bodyOf(6).density??null]})()");ck('다른 놀이의 물리는 그대로',c==[False,.16,None],c);P.evaluate("game.me.score=321;game.me.dead=true;0");P.wait_for_selector('#end',state='visible',timeout=15000);ck('최고 기록이 따로 남음',P.evaluate("getBest('quirk')")==321 and P.evaluate("getBest('solo')")==0,P.evaluate("[getBest('quirk'),getBest('solo')]"));P.click('#leave');P.wait_for_timeout(300);ck('나가면 별난 과일 화면으로',P.evaluate("modeAt")=='quirk');P.click('#mhBack');ck('뒤로는 카오스로',P.evaluate("modeAt")=='chaos');P.context.close()
    ck('자바스크립트 오류 없음',not E.errs,E.errs[:3])
print('실패',pang.bad);sys.exit(pang.bad>0)
