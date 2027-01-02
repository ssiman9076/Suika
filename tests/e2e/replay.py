# 오늘의 명장면: 혼자, 컴퓨터, 온라인 1대1, 협동 둘에서 담기·고르기·되풀이·크게 보기·카드가 되는지, 경기 중 부담은 얼마나 되는지
import sys,time,struct
from harness import Env
import pang
from pang import ck,shot
T=[]
def test(f):T.append(f);return f
URL='http://localhost:8123/'
FAST="perf.low=false;perf.avg=16;" # 시험 컴퓨터가 느려 저절로 절전이 되지 않게
AUTO="clearInterval(window.__a);window.__a=setInterval(()=>{"+FAST+"const g=game,b=g&&g.me;if(!b||!g.live||g.done||b.cool>0||(g.co&&g.co.turn&&g.co.turn.who))return;b.aim(aiAim(b,LEVELS[2]));b.drop()},%d);0"
def st(P):return P.evaluate("(()=>{const s=REPLAY.state(),b=s.best;return {ring:s.ring,bytes:s.scene,puts:s.puts,clock:s.clock,k:b&&b.e.k,v:b&&b.e.v,n:b&&b.e.n,side:b&&b.e.side,len:b&&b.t.length,sec:b&&b.t.at(-1),hit:b&&b.hit,play:s.small&&s.small.play,t:s.small&&s.small.reel.t,loops:s.small&&s.small.reel.loops,big:!!s.big,bt:s.big&&s.big.reel.t}})()")
def go(E,js,auto=0,**k):
    P=E.page(h=797,scale=2,**k);P.goto(URL);P.wait_for_function('window.gameReady');P.evaluate(js+';0');P.wait_for_function('game&&game.live',timeout=20000)
    if auto:P.evaluate(AUTO%auto)
    return P
def end(P,js):P.evaluate(FAST+'game.t=Math.max(game.t,30);'+js+';0');P.wait_for_selector('#end',state='visible',timeout=15000);P.evaluate(FAST+'0')
def kept(P,k,t=15000):
    # 느린 컴퓨터에서는 게임 시계가 실제 시간보다 늦게 간다. 장면이 담길 때까지 기다린다
    try:P.wait_for_function("k=>REPLAY.state().best?.e.k===k",arg=k,timeout=t)
    except Exception:pass
    return st(P)
def text(P):return P.inner_text('#best').replace('\n',' / ')
def png(b):return struct.unpack('>II',b[16:24])
AI="startGame('ai',{names:['나','보통'],rule:'pang',lv:LEVELS[1],chars:[0,1]})"
CLEAR="for(const f of game.me.fs)game.me.remove(f);game.me.fs=[];"
def add(P,*l):P.evaluate("(l)=>{for(const [k,x,y] of l){const f=game.me.add(k,x,y??520-RADIUS[k]);f.age=3;f.hit=true}}",[list(q)+[None]*(3-len(q)) for q in l])

@test
def solo(E):
    P=go(E,"startGame('solo',{names:['나','최고 기록'],seed:7})",auto=700);P.wait_for_timeout(5000)
    P.evaluate("clearInterval(window.__a);"+CLEAR+"0");add(P,(9,92),(9,267))
    P.wait_for_function("game.me.melons>0",timeout=8000);s=kept(P,'melon')
    ck('혼자: 수박을 만든 순간을 고름',s['k']=='melon' and s['n']==10,s)
    end(P,'game.me.dead=true');P.wait_for_timeout(500)
    ck('혼자: 결과 화면에 명장면 칸',P.is_visible('#best') and '수박을 만들었어요' in text(P),text(P));shot(P,'rp-solo')
    a=st(P);P.wait_for_timeout(900);P.evaluate(FAST+'0');b=st(P);ck('작은 칸은 저절로 움직임',a['play'] and b['t']!=a['t'],[a['t'],b['t']])
    P.click('#best')
    with P.expect_download(timeout=20000) as D:P.click('[data-a=save]')
    D.value.save_as(pang.OUT+'rp-card-solo.png');P.keyboard.press('Escape');P.click('#again');P.wait_for_function('game.live',timeout=20000);P.wait_for_timeout(400);s=st(P)
    ck('한 판 더: 지난 명장면은 지워지고 새로 담음',not P.is_visible('#best') and s['k'] is None and s['clock']<2,s)

@test
def ai(E):
    P=go(E,AI,auto=900);P.wait_for_timeout(4000)
    # 첫 라운드: 선을 넘었다가 살아남기
    P.evaluate("game.me.over=1.95;0");s=kept(P,'save')
    ck('컴퓨터전: 살아남은 순간을 찾음',s['k']=='save' and s['v']>60,s)
    was=s['v'];P.evaluate("game.op.dead=true;0");P.wait_for_selector('#roundBox',state='visible',timeout=9000);P.wait_for_function("game.live&&series.n===2",timeout=30000);P.wait_for_timeout(2500)
    s=st(P);ck('라운드가 바뀌어도 경기에서 가장 좋은 장면이 남음',s['k']=='save' and s['v']==was,s)
    end(P,'game.op.dead=true');P.wait_for_timeout(600);ck('컴퓨터전: 결과 화면의 칸','살아남았어요' in text(P),text(P));shot(P,'rp-ai')
    ck('결과 화면: 한 판 더 단추가 그대로 보임',P.is_visible('#again'))
    # 크게 보기
    P.click('#best');P.wait_for_timeout(700);a=st(P);P.wait_for_timeout(600);b=st(P);ck('크게 보기: 열리고 재생됨',a['big'] and a['bt']!=b['bt'],[a['bt'],b['bt']]);shot(P,'rp-big')
    ck('크게 보기: 두 사람의 점수',' : ' in P.inner_text('.rpv em') and '보통' in P.inner_text('.rpv em'),P.inner_text('.rpv em'))
    P.click('[data-a=slow]');x=st(P)['bt'];t0=time.time();P.wait_for_timeout(900);d=st(P)['bt']-x;ck('느리게: 켜지고 실제로 느려짐',P.get_attribute('[data-a=slow]','aria-pressed')=='true' and 0<d<.5*(time.time()-t0),round(d,2))
    P.click('[data-a=again]');P.wait_for_timeout(120);ck('다시: 처음부터',st(P)['bt']<.5,st(P)['bt'])
    bx=P.locator('.rps canvas').bounding_box();ck('판이 화면 안에 다 보임',bx['x']>=0 and bx['x']+bx['width']<=390 and bx['y']>0 and bx['y']+bx['height']<797,bx)
    P.keyboard.press('Escape');P.wait_for_timeout(150);ck('Escape로 닫힘. 결과 화면은 그대로',P.locator('.rpv').count()==0 and P.is_visible('#end'))
    P.click('#best');P.wait_for_timeout(200);P.evaluate("history.back()");P.wait_for_timeout(400);ck('뒤로 가기로 닫힘. 결과 화면은 그대로',P.locator('.rpv').count()==0 and P.is_visible('#end'))
    P.click('#best');P.wait_for_timeout(150);P.click('[data-a=close]');P.wait_for_timeout(100);ck('닫기 단추',P.locator('.rpv').count()==0)
    # 카드: 누를 때만
    P.evaluate("window.shared=[];window.made=0;const o=HTMLCanvasElement.prototype.toBlob;HTMLCanvasElement.prototype.toBlob=function(...a){made++;return o.apply(this,a)};0")
    P.click('#best');P.wait_for_timeout(500);ck('누르기 전에는 이미지를 만들지 않음',P.evaluate("made")==0)
    with P.expect_download(timeout=20000) as D:P.click('[data-a=save]')
    f=D.value;f.save_as(pang.OUT+'rp-card-ai.png');b=open(pang.OUT+'rp-card-ai.png','rb').read();ck('이미지로 저장: 세로 카드 PNG',png(b)==(1080,1620) and f.suggested_filename.endswith('.png'),[f.suggested_filename,png(b),len(b)])
    P.wait_for_timeout(200);ck('저장했다고 알려 줌','저장했어요' in P.inner_text('.rpv p'))
    P.evaluate("navigator.canShare=()=>true;navigator.share=async(o)=>{shared.push([o.files[0].name,o.files[0].type,o.files[0].size]);if(window.deny)throw Object.assign(new Error('x'),{name:deny})};0")
    P.click('[data-a=send]');P.wait_for_timeout(300);ck('보내기: 공유 창에 이미지 한 장',P.evaluate("shared.length")==1 and P.evaluate("shared[0][1]")=='image/png' and P.evaluate("made")==1,P.evaluate("shared"))
    P.evaluate("window.deny='AbortError';0");P.click('[data-a=send]');P.wait_for_timeout(200);ck('보내려다 그만두면 조용히',P.inner_text('.rpv p')=='')
    P.evaluate("window.deny='NotAllowedError';0");P.click('[data-a=send]');P.wait_for_timeout(200);ck('누른 표시가 지났으면 한 번 더 누르게 함','한 번 더' in P.inner_text('.rpv p'))
    P.evaluate("navigator.canShare=()=>false;0")
    with P.expect_download(timeout=20000) as D:P.click('[data-a=send]')
    ck('공유를 못 하는 기기에서는 내려받기',D.value.suggested_filename.endswith('.png'))
    P.keyboard.press('Escape');P.click('#leave');P.wait_for_timeout(500);ck('나가면 칸도 사라짐',not P.evaluate("!document.querySelector('#best').hidden") and st(P)['play'] is None,st(P)['play'])

@test
def quiet(E):
    for name,init in[('절전',"try{localStorage.setItem('suika-opt',JSON.stringify({eco:true}))}catch{};"),('움직임 줄이기','')]:
        P=E.page(h=797,scale=2,init=init)
        if not init:P.emulate_media(reduced_motion='reduce')
        P.goto(URL);P.wait_for_function('window.gameReady');P.evaluate(AI+';0');P.wait_for_function('game.live',timeout=20000)
        P.evaluate((AUTO%900).replace(FAST,''));P.wait_for_timeout(4500);P.evaluate("game.t=30;series.wins=[1,0];game.op.dead=true;0");P.wait_for_selector('#end',state='visible',timeout=15000);P.wait_for_timeout(400)
        if not init:P.evaluate("perf.low=false;0")
        a=st(P);P.wait_for_timeout(900);b=st(P);ck(name+': 저절로 재생하지 않고 멈춘 그림',a['play'] is False and a['t']==b['t'] and P.is_visible('#best'),[a['t'],b['t']]);shot(P,'rp-quiet-'+('eco' if init else 'calm'))
        P.click('#best');P.wait_for_timeout(500);a=st(P);P.wait_for_timeout(500);b=st(P);ck(name+': 크게 보기도 멈춰 있고 재생 단추가 있음',a['bt']==b['bt'] and P.is_visible('[data-a=play]'))
        P.click('[data-a=play]');P.wait_for_timeout(700);b=st(P);ck(name+': 누르면 재생',not P.is_visible('[data-a=play]') and b['bt']!=a['bt'],b['bt'])
        P.wait_for_selector('[data-a=play]',state='visible',timeout=40000);ck(name+': 한 번만 재생하고 다시 멈춤',True);P.close()

@test
def coop(E):
    for kind in('coop','help'):
        P=go(E,f"startCoop('{kind}','ai',{{mission:'melon'}})",auto=900);P.wait_for_timeout(4500);P.evaluate("game.co.fives++;0");s=kept(P,'five')
        ck(f'협동({kind}): 하이파이브를 찾음',s['k']=='five',s);P.evaluate(FAST+"finishCoop('win');0");P.wait_for_selector('#end',state='visible',timeout=15000);P.evaluate(FAST+'0');P.wait_for_timeout(500)
        ck(f'협동({kind}): 결과 화면의 칸','하이파이브했어요' in text(P),text(P));shot(P,'rp-'+kind)
        P.wait_for_timeout(1200);P.evaluate("document.querySelector('.found button')?.click();0");P.wait_for_timeout(300) # 처음 성공하면 나오는 '새로 만난 수박' 카드
        P.click('#best',timeout=9000);P.wait_for_timeout(600);shot(P,'rp-big-'+kind);ck(f'협동({kind}): 크게 보기',P.locator('.rpv').count()==1 and '점' in P.inner_text('.rpv em') or ' : ' in P.inner_text('.rpv em'),P.inner_text('.rpv em'));P.close()

@test
def online(E):
    A,(B,)=pang.room(E,'pang')
    A.click('#wGo')
    for P in(A,B):P.wait_for_function('game&&game.live',timeout=25000);P.evaluate(AUTO%(800 if P is A else 1100))
    A.wait_for_timeout(9000);n=[st(P)['puts'] for P in(A,B)];ck('온라인: 두 쪽 모두 담음',min(n)>25,n)
    k=A.evaluate("(()=>{const s=REPLAY.state();return game.remote.length})()");ck('온라인: 상대 판도 보임',k>0,k)
    A.evaluate("game.me.over=1.8;0");kept(A,'save')
    for P in(A,B):P.evaluate("clearInterval(window.__a);series.wins=[1,1];0")
    for P in(A,B):P.evaluate("game.t0-=30000;0") # 짧은 판에는 마지막 순간을 넣지 않으므로 오래 한 것으로 친다
    B.evaluate("game.me.dead=true;0")
    for P in(A,B):P.wait_for_selector('#end',state='visible',timeout=20000);P.evaluate(FAST+'0');P.wait_for_timeout(300)
    ck('온라인: 이긴 쪽도 진 쪽도 칸이 있음',A.is_visible('#best') and B.is_visible('#best'),[text(A),text(B)]);shot(A,'rp-net-a');shot(B,'rp-net-b')
    A.click('#best');A.wait_for_timeout(900);ck('친구와의 경기에는 친구 이름','친구1' in A.inner_text('.rpv em'),A.inner_text('.rpv em'));shot(A,'rp-big-net')
    ck('상대의 작은 판도 함께',A.evaluate("(()=>{const c=document.querySelector('.rph canvas'),d=c.getContext('2d').getImageData(0,0,c.width,c.height).data;let n=0;for(let i=3;i<d.length;i+=4)n+=d[i]>0;return !c.hidden&&n>200})()"))
    for P in(A,B):P.close()
    # 모르는 사람과의 빠른 대전
    A,(B,)=pang.room(E,'pang');A.click('#wGo')
    for P in(A,B):P.wait_for_function('game&&game.live',timeout=25000)
    A.evaluate(AUTO%800);A.wait_for_timeout(4000);A.evaluate("clearInterval(window.__a);match.quick=true;series.wins=[1,1];game.t0-=30000;0");B.evaluate("series.wins=[1,1];game.t0-=30000;game.me.dead=true;0")
    A.wait_for_selector('#end',state='visible',timeout=20000);A.evaluate(FAST+'0');A.wait_for_timeout(300);w=A.evaluate("REPLAY.state().best.who.n.join()");A.click('#best');A.wait_for_timeout(400)
    ck('모르는 사람과의 경기: 상대 이름을 넣지 않음','친구1' not in w and '친구1' not in A.inner_text('.rpv') and '상대' in w,[w,A.inner_text('.rpv em')])
    # 크게 보는 중에 새 경기가 시작되면 저절로 닫힌다
    A.evaluate("match.quick=false;0");B.click('#again');A.evaluate("askRematch();0")
    try:A.wait_for_function("game&&game.live&&!game.done",timeout=25000);A.wait_for_timeout(300);ck('크게 보는 중에 새 경기가 시작되면 닫힘',A.locator('.rpv').count()==0 and not A.is_visible('#end'))
    except Exception as e:ck('크게 보는 중에 새 경기가 시작되면 닫힘',False,str(e)[:80])

@test
def local(E):
    P=go(E,"startGame('local',{names:['왼쪽','오른쪽'],chars:[0,1]})");P.wait_for_timeout(1500)
    P.evaluate("(()=>{const b=game.op;for(const f of b.fs)b.remove(f);b.fs=[];for(const x of [112,287]){const f=b.add(9,x,b.H-90);f.age=3;f.hit=true}})()");P.wait_for_function("game.op.melons>0",timeout=8000);s=kept(P,'melon')
    ck('한 폰으로 둘이: 상대편 판의 장면도 고름',s['k']=='melon' and s['side']==1,s);end(P,'series.wins=[1,0];game.op.dead=true');P.wait_for_timeout(400);ck('누구의 장면인지 적힘','오른쪽' in text(P),text(P));shot(P,'rp-local');P.click('#best');P.wait_for_timeout(500);shot(P,'rp-big-local')

@test
def others(E):
    # 명장면이 없는 놀이(오목)의 결과 화면에 지난 칸이 남지 않는다. 너무 짧은 판에는 칸이 없다
    P=go(E,AI,auto=900);P.wait_for_timeout(4000);end(P,'series.wins=[1,0];game.op.dead=true');P.wait_for_timeout(300);a=P.is_visible('#best');P.click('#leave');P.wait_for_timeout(300)
    P.evaluate("startGame('solo',{names:['나','최고 기록'],seed:7});0");P.wait_for_function('game.live',timeout=20000);P.evaluate("game.me.dead=true;0");P.wait_for_selector('#end',state='visible',timeout=9000);P.wait_for_timeout(200)
    ck('시작하자마자 끝난 판에는 칸이 없음',a and not P.is_visible('#best'));ck('시험 중 화면 오류 없음',not E.errs,E.errs[:3])

@test
def cost(E):
    P=go(E,AI);P.evaluate(CLEAR+"0")
    r=P.evaluate("""(()=>{const fs=[...Array(60)].map((_,i)=>({id:i,l:i%7,x:i*6,y:500-i*6,a:i*.3,r:30})),T=new REPLAY.Tape(2),b=game.me,o=game.op,N=20000,t=performance.now();
      for(let i=0;i<N;i++)T.put(i/12,[{fs,b},{fs,b:o}]);const put=(performance.now()-t)/N*1000,S=REPLAY.newSpotter(),u=performance.now();
      for(let i=0;i<N;i++)REPLAY.spot(S,{t:i/12,pts:i,foe:i+9,combo:i%4,over:0,dead:false,top:5,melon:0,big:0,counter:0,sp:0,five:0,left:Infinity});
      const c=T.take(0,1e9),v=performance.now();T.take(c.t[0],1e9);return {put,spot:(performance.now()-u)/N*1000,ring:T.bytes,scene:T.take((N-90)/12,1e9).bytes}})()""")
    ck('기록 한 번(두 판, 과일 60개씩)에 드는 시간',r['put']+r['spot']<100,f"담기 {r['put']:.1f}µs + 찾기 {r['spot']:.1f}µs, 초당 12번이면 1초에 {(r['put']+r['spot'])*12/1000:.2f}ms")
    ck('메모리: 고리 기록과 가장 긴 장면 하나',r['ring']<400e3 and r['scene']<220e3,f"고리 {r['ring']/1024:.0f}KB(두 판), 과일 60개씩 7.5초 장면 {r['scene']/1024:.0f}KB")
    P.evaluate(AUTO%700);P.wait_for_timeout(1000)
    q=P.evaluate("""new Promise(ok=>{const o=REPLAY.see;let n=0,ms=0,max=0;const f=()=>{const t=performance.now();for(let i=0;i<50;i++)REPLAY.see(game,0);const d=(performance.now()-t)/50;ms+=d;n++;if(n<120)requestAnimationFrame(f);else ok(ms/n*1000)};f()})""")
    ck('담지 않는 프레임의 부담',q<20,f'{q:.2f}µs')

if __name__=='__main__':
    only=sys.argv[1:]
    for f in T:
        if only and f.__name__ not in only:continue
        with Env() as E:
            try:f(E)
            except Exception as e:ck(f.__name__+' 끝까지 진행',False,str(e)[:300])
            for x in E.errs[:5]:ck(f.__name__+' 화면 오류',False,x[:200])
    print('실패',pang.bad);sys.exit(bool(pang.bad))
