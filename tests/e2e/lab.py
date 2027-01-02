# C 단계: 과일 연구소
import sys
from harness import Env,leave
import pang
from pang import ck,shot,live,room,tapB
R=[('love',2,1),('bolt',0,4),('pink',6,7),('plum',3,5),('fairy',7,9),('gold',9,10)]
def reset(q,ls):
    q.evaluate("(ls)=>{const b=game.me;for(const f of b.fs)b.remove(f);b.fs=[];b.fx=[];b.cool=1e9;b.lab=100;b.labSel=null;b.mishap=-1e9;ls.forEach(([l,x])=>{const f=b.add(l,x,520-RADIUS[l]);f.age=3;f.hit=true})}",ls);q.wait_for_timeout(250)
with Env() as E:
    q=E.page(h=844,scale=2);q.goto('http://localhost:8123/');q.click('#newMenu [data-k=lab]');shot(q,'l-home');q.click('#mhM [data-m=solo]');live(q)
    q.evaluate("game.me.lab=40");q.click('#t1 .sp');ck('게이지가 덜 차면 시작하지 않음',q.evaluate("game.me.labSel===null"))
    for i,(k,a,b) in enumerate(R):
        if i%2:a,b=b,a
        reset(q,[[a,90],[b,260]]);t=q.evaluate("game.t");q.click('#t1 .sp');q.wait_for_timeout(250)
        if i==0:q.wait_for_timeout(500);ck('혼자 할 때는 고르는 동안 시간이 멈춤',q.evaluate("game.t")-t<.5)
        for x in(90,260):
            y=q.evaluate("(x)=>{const f=game.me.fs.find(f=>Math.abs(f.x-x)<40);return [f.x,f.y]}",x);tapB(q,*y);q.wait_for_timeout(120)
        if i in(0,5):shot(q,'l-pick'+str(i))
        ck('미리보기 '+k,q.is_enabled('#labBox [data-l=ok]'),q.inner_text('#labBox p')+' / '+q.inner_text('#labBox small'))
        q.click('#labBox [data-l=ok]');q.wait_for_selector('.found',timeout=5000);q.wait_for_timeout(300)
        if i in(0,5):shot(q,'l-found'+str(i))
        ck('발견 '+k,q.evaluate("game.me.lab")<20 and q.evaluate(f"!!dexNow().lab.{k}"),q.inner_text('.found b'));q.click('.found .go')
    reset(q,[[0,60],[1,180],[1,300]]);q.click('#t1 .sp');tapB(q,60,505);tapB(q,180,500);q.wait_for_timeout(150);ck('안 어울리는 조합은 확인 단추가 꺼짐',q.is_disabled('#labBox [data-l=ok]'),q.inner_text('#labBox p'))
    q.click('#labBox [data-l=x]');ck('취소하면 게이지와 과일 그대로',q.evaluate("game.me.lab")==100 and q.evaluate("game.me.fs.length")==3)
    # 다시 발견해도 날짜는 처음 것, 횟수만 늘고, 연출은 다시 나오지 않는다
    d=q.evaluate("dexNow().lab.love.at");reset(q,[[2,90],[1,260]]);q.click('#t1 .sp');tapB(q,90,494);tapB(q,260,501);q.click('#labBox [data-l=ok]');q.wait_for_timeout(1500);ck('두 번째 발견: 날짜 유지, 연출 없음',q.evaluate("dexNow().lab.love.at")==d and q.evaluate("dexNow().lab.love.n")==2 and not q.is_visible('.found'))
    q.reload();q.click('#qDex');q.click('#dxTabs [data-t=found]');q.wait_for_timeout(300);ck('다시 켜도 도감 유지',q.inner_text('#dxBody .sub').startswith('6 / 17'));shot(q,'l-dex')
    q.click('[data-ff=no]');ck('아직 못 찾은 것만 보기',q.locator('#dxBody .no').count()==11 and '힌트' in q.inner_text('#dxBody'));q.click('#dxBack')
    q.click('#mSolo');live(q);ck('클래식에는 조합이 없음',q.evaluate("game.me.isLab")==False and not q.is_visible('#t1 .sp'));leave(q,'#quit')
    q.context.close()
    A,(B,)=room(E,'lab');A.click('#wGo');live(A);live(B);reset(A,[[9,90],[10,250]]);B.evaluate("game.me.cool=1e9")
    A.click('#t1 .sp');A.wait_for_timeout(200)
    for l in(9,10):
        y=A.evaluate("(l)=>{const f=game.me.fs.find(f=>f.l==l);return [f.x,f.y]}",l);tapB(A,*y);A.wait_for_timeout(120)
    A.click('#labBox [data-l=ok]');A.wait_for_timeout(1200);shot(A,'l-online');ck('온라인 연구소: 황금수박이 씨앗 8개로 공격',B.evaluate("game.ra")==8,B.evaluate("game.ra"))
    ck('자바스크립트 오류 없음',not E.errs,E.errs[:3])
sys.exit(pang.bad>0)
