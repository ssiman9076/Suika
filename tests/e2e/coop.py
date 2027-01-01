# B 단계: 협동(함께 만들기, 서로 돕기)과 카오스를 실제 두 브라우저로 확인한다
import sys
from harness import Env,leave
import pang
from pang import ck,shot,live,room,put,fr,tapB
def both(A,B,e):return [P.evaluate(e) for P in(A,B)]
STAR="growth().stars"
with Env() as E:
    A,(B,)=room(E,'coop');shot(A,'c-wait');ck('방장이 고른 미션이 친구에게도 보임',B.is_visible('#wMis'))
    A.click('#wMis [data-mi=peach]');A.wait_for_timeout(300);A.click('#wGo');live(A);live(B)
    ck('두 쪽 모두 같은 미션과 첫 차례',both(A,B,"game.co.mission.id+game.co.turn.who")==['peach0']*2,both(A,B,"game.co.mission.id+game.co.turn.who"))
    # 친구가 남의 차례에 눌러도 떨어지지 않는다
    tapB(B,100,300);B.wait_for_timeout(500);ck('남의 차례에는 떨어뜨릴 수 없음',A.evaluate("game.me.drops")==0)
    tapB(A,60,300);A.wait_for_timeout(700);shot(A,'c-play');ck('방장이 놓으면 차례가 넘어감',A.evaluate("game.me.drops")==1 and both(A,B,"game.co.turn.who")==[1,1])
    B.wait_for_timeout(700)
    # 친구가 조준하는 모습이 방장에게 보인다
    r=B.locator('#c1').bounding_box();B.mouse.move(r['x']+r['width']*.8,r['y']+300);B.mouse.down();B.wait_for_timeout(500);ck('친구의 조준이 방장에게 보임',abs(A.evaluate("game.me.x")-288)<25,A.evaluate("game.me.x"));B.mouse.up();B.wait_for_timeout(900)
    ck('친구가 놓은 과일은 한 번만 떨어짐',A.evaluate("game.me.drops")==2 and both(A,B,"game.co.turn.n")==[3,3],both(A,B,"game.co.turn.n"))
    # 같은 차례의 입력을 여러 번 보내도 거절
    n=A.evaluate("game.co.turn.n");B.evaluate(f"sendState({{ci:{{n:{n-1},a:100,d:100}}}})");B.wait_for_timeout(600);ck('지난 차례 번호의 입력은 거절',A.evaluate("game.me.drops")==2)
    ck('두 화면의 판이 같음',B.evaluate("game.me.fs.length")==A.evaluate("game.me.fs.length"))
    # 친구가 새로고침해도 돌아온다
    B.reload();live(B,30000);B.wait_for_timeout(4500);ck('친구가 새로고침해도 같은 판으로 돌아옴',B.evaluate("game.co.my")==1 and B.evaluate("game.me.fs.length")==A.evaluate("game.me.fs.length") and not A.evaluate("game.done"),both(A,B,"game.co.turn.n"))
    k=A.evaluate("game.me.drops");w=A.evaluate("game.co.turn.who");(A if w==0 else B).wait_for_timeout(300);tapB(A if w==0 else B,200,300);A.wait_for_timeout(1200);ck('돌아온 뒤에도 차례대로 진행',A.evaluate("game.me.drops")==k+1)
    # 성공: 두 사람 모두 별 하나
    A.evaluate("game.me.made[7]=5");[P.wait_for_selector('#end',state='visible',timeout=15000) for P in(A,B)];A.wait_for_timeout(500);shot(B,'c-win')
    ck('함께 성공, 두 사람 모두 별 1개',both(A,B,STAR)==[1,1] and '해냈어요' in B.inner_text('#eT'),both(A,B,STAR))
    A.wait_for_timeout(900);ck('새 수박(황금수박)을 처음 만나는 연출',A.is_visible('.found') and '황금수박' in A.inner_text('.found'));shot(A,'c-found')
    # 같은 경기의 결과가 또 와도 별은 그대로
    ck('같은 경기 보상은 한 번만',B.evaluate("(()=>{const r=claimStar(growth(),game.co.id);return r.got})()")==False)
    for P in(A,B):P.click('.found .go')
    B.click('#again');A.wait_for_timeout(500);r0=A.evaluate("match.round");A.click('#again');A.wait_for_function(f"match.round=={r0+1}",timeout=9000);live(B);ck('협동도 바로 다시 하기',B.evaluate("game.co.id")==A.evaluate("game.co.id") and both(A,B,STAR)==[1,1])
    leave(B,'#quit');A.wait_for_selector('#end',state='visible',timeout=15000);ck('친구가 나가면 별 없이 끝남',A.evaluate(STAR)==1 and '못했어요' in A.inner_text('#eT'),A.inner_text('#eS'));A.context.close();B.context.close()

    # 서로 돕기
    A,(B,)=room(E,'help');A.click('#wMis [data-mi=melon]');A.click('#wGo');live(A);live(B)
    for P in(A,B):P.evaluate("(()=>{for(const f of game.me.fs)game.me.remove(f);game.me.fs=[];game.me.cool=1e9})()")
    put(A,9,100);put(B,9,250);put(B,0,60);A.wait_for_timeout(500)
    A.click('#h1 [data-h="9"]');B.wait_for_selector('#want',state='visible',timeout=6000);B.wait_for_timeout(300);shot(B,'h-want');ck('부탁: 친구에게 카드가 뜸','멜론' in B.inner_text('#want'))
    B.click('#wantX');A.wait_for_timeout(700);ck('거절: 과일은 그대로, 부탁은 끝남',fr(B)=='0,9' and A.evaluate("game.co.ask===null"),fr(B))
    A.click('#h1 [data-h="9"]');B.wait_for_selector('#want',state='visible',timeout=6000);B.click('#wantY');A.wait_for_timeout(1200);shot(A,'h-incoming')
    [P.wait_for_selector('#end',state='visible',timeout=15000) for P in(A,B)]
    ck('보낸 멜론으로 수박을 만들어 함께 성공',both(A,B,STAR)==[1,1],both(A,B,"$('eT').textContent"))
    for P in(A,B):
        P.wait_for_timeout(900)
        if P.is_visible('.found .go'):P.click('.found .go')
    A.click('#again');B.click('#again');A.wait_for_timeout(800);live(A);live(B)
    A.evaluate("game.me.cool=1e9");B.evaluate("game.me.cool=1e9;game.me.busy=true");put(A,2,100);A.wait_for_timeout(300);A.click('#h1 [data-h=send]');tapB(A,100,495);A.wait_for_timeout(1300);ck('안 받는 중이면 과일이 돌아옴','2' in fr(A).split(',') and B.evaluate("game.me.incoming.length")==0,fr(A))
    B.evaluate("game.me.dead=true");[P.wait_for_selector('#end',state='visible',timeout=15000) for P in(A,B)];ck('한 명이 넘치면 함께 실패',all('아쉬워요' in P.inner_text('#eT') for P in(A,B)));A.context.close();B.context.close()

    # 카오스: 4명까지 같은 시각에 같은 환경
    A,G=room(E,'chaos',2);A.click('#wGo');ALL=[A]+G
    for P in ALL:live(P);P.evaluate("game.me.over=-1e9")
    J="game.t0-=(9.5-game.t)*1000,0"
    for P in ALL:P.evaluate(J)
    A.wait_for_timeout(400);s=[P.evaluate("game.me.env.phase+game.me.env.next") for P in ALL];ck('카오스: 3명 모두 같은 예고',len(set(s))==1 and s[0].startswith('warn'),s);shot(A,'x-warn')
    A.wait_for_timeout(3600);s=[P.evaluate("game.me.env.on+game.me.env.k") for P in ALL];ck('카오스: 3명 모두 같은 환경',len(set(s))==1 and s[0].startswith('true'),s)
    leave(A,'#quit');[P.context.close() for P in ALL]
    # 여섯 환경의 그림
    q=E.page(h=844,scale=2);q.goto('http://localhost:8123/');q.click('#newMenu [data-k=chaos]');q.click('#mhM [data-m=solo]');live(q)
    q.evaluate("(()=>{const b=game.me;b.over=-1e9;b.cool=1e9;[[8,80],[6,220],[4,310],[3,150],[2,290],[1,40],[0,200],[0,120],[5,260]].forEach(([l,x],i)=>{b.add(l,x,440-i*36)})})()");q.wait_for_timeout(1500)
    for k in ['ice','space','beach','wind','magnet','volcano']:
        q.evaluate(f"(()=>{{let i=0;while(envAt(game.me.env.seed,i*24+13).k!='{k}')i++;game.t=i*24+13.2}})()");q.wait_for_timeout(2300);shot(q,'x-'+k);ck('환경 '+k,q.evaluate("game.me.env.k")==k and q.evaluate("game.me.fs.every(f=>f.x>-5&&f.x<365&&f.y<530)"))
    q.evaluate("game.t=24*6+1");q.wait_for_timeout(400);ck('끝나면 물리값이 처음으로',q.evaluate("JSON.stringify([game.me.engine.gravity.x,game.me.engine.gravity.y,game.me.fs.every(f=>f.body.friction===FRUIT.friction)])")=='[0,1.5,true]')
    leave(q,'#quit');ck('나가면 카오스 화면으로',q.evaluate("view")=='mhome');q.click('#mhBack');q.click('#mSolo');live(q);ck('클래식 혼자 하기에는 환경이 없음',q.evaluate("game.me.env===null&&game.me.rule==='classic'"));leave(q,'#quit')
    # 한 폰, 컴퓨터 친구
    q.click('#newMenu [data-k=coop]');shot(q,'c-home');q.click('#mhM [data-m=ai]');live(q);tapB(q,100,300);q.wait_for_timeout(3200);ck('컴퓨터 친구도 자기 차례에만 놓음',q.evaluate("game.me.drops")==2 and q.evaluate("game.co.turn.who")==0,q.evaluate("game.me.drops"));leave(q,'#quit')
    q.click('#mhTabs [data-k=help]');q.click('#mhM [data-m=local]');live(q);shot(q,'h-local');ck('한 폰 서로 돕기: 두 판과 단추 두 줄',q.is_visible('#h1') and q.is_visible('#h2') and q.is_visible('#c2'));leave(q,'#quit')
    ck('자바스크립트 오류 없음',not E.errs,E.errs[:3])
sys.exit(pang.bad>0)
