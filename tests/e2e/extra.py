# 오늘의 도전, 타임어택, 도감, 업적, 설정, 꾸미기, 둘만의 기록. 실행: CHROME=... python3 tests/e2e/extra.py [화면 폴더]
import os,sys
sys.path.insert(0,os.path.dirname(os.path.abspath(__file__)))
from harness import Env,leave
SHOT=sys.argv[1] if len(sys.argv)>1 else None
bad=0
def ck(name,ok,d=''):
    global bad;bad+=not ok;print('통과' if ok else '실패',name,'|',d,flush=True)
def shot(P,n):
    P.wait_for_timeout(300)
    if SHOT:P.screenshot(path=f'{SHOT}/{n}.png')
def live(P):P.wait_for_function("game&&game.live&&!game.done",timeout=15000)
def end(P):P.wait_for_selector('#end',state='visible',timeout=12000)
with Env() as E:
    q=E.page(h=844,init="try{if(!localStorage.getItem('suika-best')){localStorage.setItem('suika-best','{\"solo\":1234}');localStorage.setItem('suika-rec','{\"옛친구\":{\"r\":[3,1,0],\"at\":1}}')}}catch{};")
    q.goto('http://localhost:8123/');q.wait_for_timeout(600);shot(q,'x_home')
    q.click('#chip');q.wait_for_timeout(300)
    ck('예전 기록이 그대로 보임','1,234점' in q.inner_text('#profile') and '옛친구' in q.inner_text('#profile'))
    ck('예전 기록으로 업적 인정',q.evaluate("!!prog.ach.s1000"))
    ck('옛 저장값의 사본을 남김',q.evaluate("JSON.parse(store.get('fp-old').data['suika-best']).solo")==1234 and q.evaluate("store.get('suika-best').solo")==1234);q.click('#pfBack')
    # 오늘의 도전: 두 기기가 같은 순서
    q.click('#qDay');live(q);r=q.context.browser.new_context();a=q.evaluate("[game.me.cur,game.me.next,game.o.seed]");b=q.evaluate("(()=>{const s=(b)=>{const o=[];for(let i=0;i<30;i++)o.push(b.pick(),b.luckOf());return o.join()};return s(new Board(360,520,9,{solo:true,fair:true}))===s(new Board(360,520,9,{solo:true,fair:true}))})()")
    ck('오늘의 도전: 과일과 아이템 순서가 날짜로 정해짐',b and a[2]==q.evaluate("daySeed(dayKey())"),a);r.close()
    q.evaluate("game.me.score=321;game.me.dead=true");end(q);shot(q,'x_daily');ck('오늘의 도전: 결과와 자랑하기',q.is_visible('#share') and '연속' in q.inner_text('#eS') and q.evaluate("prog.daily[dayKey()]")==321,q.inner_text('#eS'))
    q.click('#leave');ck('첫 화면에 오늘 점수','321점' in q.inner_text('#qDay'))
    q.click('#qTime');live(q);t0=q.inner_text('#time');q.evaluate("game.t=119;0");end(q);ck('타임어택: 2분에 끝남',t0 in('2:00','1:59') and '시간이 끝났어요' in q.inner_text('#eS'),t0+' '+q.inner_text('#eS'));q.click('#leave')
    # 혼자 하기 수박: 남아 있고 축하
    q.click('#mSolo');live(q);q.evaluate("game.me.merge(game.me.add(9,130,420),game.me.add(9,230,420))");q.wait_for_timeout(400);ck('혼자 하기: 수박이 판에 남음',q.evaluate("game.me.fs.filter(f=>f.l===10).length")==1);shot(q,'x_melon')
    q.evaluate("game.me.dead=true");end(q);ck('업적: 수박이다!',q.evaluate("!!prog.ach.suika&&prog.made[10]===1"));q.click('#leave')
    q.click('#qDex')
    for t in('fruit','ach','char','deco','stat'):
        q.click(f'#dxTabs [data-t={t}]');shot(q,'x_dex_'+t)
    q.click('#dxTabs [data-t=deco]');q.click('[data-s="1"]');q.click('[data-b=spring]');ck('꾸미기: 스킨과 배경 바꾸기',q.evaluate("prog.skin===1&&themeNow()==='spring'"));shot(q,'x_deco2')
    q.reload();ck('꾸미기: 다시 열어도 유지',q.evaluate("prog.skin===1&&prog.theme==='spring'"))
    q.click('#gear');q.click('#oShake');ck('설정: 흔들림 끄기 저장',q.evaluate("OPT.shake===false&&JSON.parse(localStorage.getItem('suika-opt')).shake===false"));q.mouse.click(5,800)
    # 전문가 컴퓨터
    q.click('#mAi');ck('컴퓨터 난이도 4개',q.locator('#lvs [data-lv]').count()==4);q.click('[data-lv="3"]');q.click('#cGo');live(q);q.wait_for_timeout(6000);n=q.evaluate("game.op.merges+game.op.fs.length");ck('전문가 컴퓨터가 둠',n>=3,n)
    for k in range(2):
        live(q);q.evaluate("game.op.dead=true");q.wait_for_timeout(1300)
        if q.is_visible('#end'):break
        q.wait_for_timeout(3600)
    end(q);shot(q,'x_win');ck('이기면 세리머니, 숙련도',q.is_visible('#cer .win') and q.evaluate("prog.ch[myChar].x")>=3);q.context.close()
    # 둘이서
    A=E.page(h=844);A.goto('http://localhost:8123/');A.click('#mOnline');A.fill('#nick','하늘');A.click('#mk');A.wait_for_selector('#inv:enabled')
    B=E.page(h=844,init="try{localStorage.setItem('suika-nick','바다');localStorage.setItem('suika-best','{\"solo\":777}')}catch{};");B.goto(A.inner_text('#link'));B.wait_for_function("document.querySelector('#wTitle').textContent.includes('들어왔')",timeout=25000)
    A.wait_for_timeout(500);ck('서로의 최고 기록 비교','777점' in A.inner_text('#bests'),A.inner_text('#bests'))
    B.click('#wRdy');A.wait_for_selector('#wGo:enabled');A.click('#wGo')
    for r in range(2):
        live(A);live(B);
        for P in(A,B):P.evaluate("game.me.merges+=7;game.me.made[9]+=1")
        A.wait_for_timeout(500);B.evaluate("game.me.dead=true");A.wait_for_timeout(1300)
        if A.is_visible('#end'):break
        A.wait_for_timeout(3600)
    end(A);end(B);co=[P.evaluate(f"JSON.stringify(Object.values(store.get('suika-rec',{{}})).find(r=>r.n==='{n}')?.co||null)") for P,n in((A,'바다'),(B,'하늘'))];ck('함께 미션: 두 사람 기록이 같음',co[0]==co[1] and '"l":4' in co[0],co)
    ck('진 쪽은 복수전 신청',B.inner_text('#again')=='복수전 하기');shot(B,'x_lose');B.click('#toRoom');A.click('#toRoom');A.wait_for_timeout(900);rv='복수전 신청!' in A.inner_text('#duo');B.click('#wRdy');A.wait_for_timeout(900);shot(A,'x_wait');ck('복수전 신청이 상대에게 보이고, 준비하면 시작 가능',rv and A.is_enabled('#wGo'))
    A.click('#wGo');live(A);live(B);A.click('.emo');shot(A,'x_emo');A.click('[data-e="6"]');B.wait_for_timeout(600);ck('새 이모티콘이 상대에게 보임','좋아해' in B.inner_text('#bub1'))
    ck('자바스크립트 오류 없음',not E.errs,E.errs[:3])
sys.exit(bad>0)
