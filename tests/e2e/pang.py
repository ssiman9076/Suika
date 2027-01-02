# A 단계: 팡팡 대전(배달·낚시·맞바꾸기)을 실제 두 브라우저로 확인한다
import sys,os
from harness import Env,leave
OUT=os.environ.get('SHOTS','/tmp/s/');os.makedirs(OUT,exist_ok=True);bad=0
def ck(name,ok,d=''):
    global bad;bad+=not ok;print('통과' if ok else '실패','|',name,'|',d if d!='' else '')
def shot(P,n):P.screenshot(path=OUT+n+'.jpg',type='jpeg',quality=72)
def live(P,t=20000):P.wait_for_function("game&&game.live&&!game.done",timeout=t)
def clear(P):P.evaluate("(()=>{for(const f of game.me.fs)game.me.remove(f);game.me.fs=[];game.me.cool=1e9;game.me.incoming=[]})()")
def put(P,l,x,y=None):return P.evaluate("([l,x,y])=>{const f=game.me.add(l,x,y??520-RADIUS[l]);f.age=3;f.hit=true;return f.id}",[l,x,y])
def tapB(P,x,y,c='c1'):
    r=P.locator('#'+c).bounding_box();P.mouse.click(r['x']+x/360*r['width'],r['y']+y/520*r['height'])
def fr(P):return P.evaluate("game.me.fs.filter(f=>f.l<11).map(f=>f.l).sort().join()")
def room(E,gm,n=1,**k):
    A=E.page(h=844,scale=2,**k);A.goto('http://localhost:8123/');A.click('#mOnline');A.fill('#nick','방장');A.click('#mk');A.wait_for_selector('#inv:enabled');link=A.inner_text('#link');G=[]
    A.click(f'#wGs [data-g={gm}]')
    for i in range(n):
        P=E.page(h=844,scale=2,init=f"try{{localStorage.setItem('suika-nick','친구{i+1}')}}catch{{}};");P.goto(link);G.append(P)
        P.wait_for_function("document.querySelector('#wTitle').textContent.includes('들어왔')",timeout=25000);P.click('#wRdy')
    A.wait_for_selector('#wGo:enabled',timeout=15000);return A,G
if __name__=='__main__':
  with Env() as E:
    A,(B,)=room(E,'pang');shot(A,'a-wait');A.click('#wGo');live(A);live(B)
    ck('두 쪽 모두 팡팡 규칙',[P.evaluate("game.me.rule") for P in(A,B)]==['pang']*2)
    ck('첫 라운드부터 배달 아이템',A.evaluate("game.me.items.join()")=='10')
    for P in(A,B):clear(P)
    put(A,1,90);put(A,6,280);put(B,1,90);A.wait_for_timeout(300)
    A.click('#t1 button:nth-child(2)');A.wait_for_timeout(250);shot(A,'a-pick')
    ck('고르는 동안 안내 띠와 취소 단추',A.is_visible('#pickBar') and '보낼 과일' in A.inner_text('#pickBar'))
    A.click('#pickX');ck('취소: 과일과 아이템 그대로',fr(A)=='1,6' and A.evaluate("game.me.items.join()")=='10')
    A.click('#t1 button:nth-child(2)');tapB(A,280,470);ck('큰 과일은 고를 수 없음',A.evaluate("!!game.me.sel"))
    tapB(A,90,501);A.wait_for_timeout(700);shot(B,'b-incoming')
    ck('배달: 내 판에서 하나 줄고 상대에게 예고',fr(A)=='6' and B.evaluate("game.me.incoming.length")==1)
    B.wait_for_timeout(3600);ck('배달받은 과일이 상대의 합체를 돕고 반격',fr(B)=='2' and B.evaluate("game.me.gifts")==1,[fr(B),A.evaluate("game.ra")])
    A.wait_for_timeout(300);ck('반격 씨앗 2개 도착',A.evaluate("game.ra")==2)
    # 낚시: 상대 판이 크게 뜨고 눌러서 고른다
    A.evaluate("game.me.pend=0;game.me.items=[11,12]");put(B,4,250);B.wait_for_timeout(500)
    A.click('#t1 button:nth-child(2)');A.wait_for_timeout(300);ck('낚시: 상대 판이 크게 보임',A.is_visible('#peek.full'));shot(A,'a-fish')
    r=A.locator('#peekC').bounding_box();A.mouse.click(r['x']+250/360*r['width'],r['y']+480/520*r['height']);A.wait_for_timeout(1900)
    ck('낚시: 상대에게서 빠지고 내 판에 들어옴',fr(A)=='4,6' and fr(B)=='2',[fr(A),fr(B)])
    # 보호 중 맞바꾸기 → 실패하면 전부 돌려받음
    A.wait_for_timeout(1500);A.evaluate("game.me.coolOf={}");x=A.evaluate("(()=>{const f=game.me.fs.find(f=>f.l==4);return [f.x,f.y]})()")
    A.click('#t1 button:nth-child(2)');tapB(A,*x);A.wait_for_timeout(200);y=B.evaluate("(()=>{const f=game.me.fs.find(f=>f.l==2);return [f.x,f.y]})()")
    r=A.locator('#peekC').bounding_box();A.mouse.click(r['x']+y[0]/360*r['width'],r['y']+y[1]/520*r['height']);A.wait_for_timeout(1200)
    ck('맞바꾸기: 보호 중이면 과일과 아이템을 돌려받음',fr(A)=='4,6' and A.evaluate("game.me.items.join()")=='12' and fr(B)=='2',[fr(A),A.evaluate("game.me.items.join()")])
    B.evaluate("game.me.guardT=0");A.evaluate("game.me.coolOf={}");A.wait_for_timeout(300);x=A.evaluate("(()=>{const f=game.me.fs.find(f=>f.l==4);return [f.x,f.y]})()")
    A.click('#t1 button:nth-child(2)');tapB(A,*x);A.wait_for_timeout(200)
    r=A.locator('#peekC').bounding_box();A.mouse.click(r['x']+y[0]/360*r['width'],r['y']+y[1]/520*r['height']);A.wait_for_timeout(1300)
    ck('맞바꾸기: 두 과일이 서로 바뀜',fr(A)=='2,6' and fr(B)=='4',[fr(A),fr(B)])
    # 연결이 끊긴 사이 보낸 배달: 돌아오면 한 번만 처리된다
    A.evaluate("game.me.items=[10];game.me.coolOf={}")
    B.reload();A.wait_for_timeout(300);z=A.evaluate("(()=>{const f=game.me.fs.find(f=>f.l==2);return [f.x,f.y]})()")
    A.evaluate("game.me.beginSkill(0),game.me.pickFor('me',game.me.fs.find(f=>f.l==2))")
    live(B,30000);B.wait_for_timeout(6500);B.evaluate("game.me.cool=1e9")
    n=A.evaluate("game.me.fs.filter(f=>f.l<11).length")+B.evaluate("game.me.fs.filter(f=>f.l<11).length+game.me.incoming.length+game.me.merges");
    ck('새로고침 사이의 배달도 한 번만 처리',A.evaluate("game.me.out.size")==0 and fr(A)=='6' and '2' in fr(B),[fr(A),fr(B)])
    # 상대 판 눌러서 확대
    A.click('#opp');A.wait_for_timeout(300);ck('상대 판을 누르면 크게 보임',A.is_visible('#peek') and not A.is_visible('#peek.full'));shot(A,'a-peek');A.click('#peek');A.wait_for_timeout(100);ck('다시 누르면 닫힘',not A.is_visible('#peek'))
    # 경기 끝 → 결과에서 바로 재대결
    B.evaluate("series.wins=[0,1]");A.evaluate("series.wins=[1,0];game.me.score=9999");A.wait_for_selector('#end',state='visible',timeout=15000);B.wait_for_selector('#end',state='visible',timeout=15000);A.wait_for_timeout(700);shot(A,'a-result');r0=A.evaluate("match.round")
    A.click('#again');A.wait_for_timeout(900);ck('친구가 누르기 전에는 시작하지 않음',A.evaluate("match.round")==r0 and '기다려요' in A.inner_text('#again'))
    B.click('#again');A.wait_for_function(f"match.round=={r0+1}",timeout=9000);live(A);live(B);ck('둘 다 누르면 대기실 없이 바로 재대결',A.evaluate("series.n")==1 and B.evaluate("game.me.rule")=='pang')
    leave(A,'#quit');B.wait_for_selector('#end',state='visible',timeout=15000);ck('방장이 나가면 친구에게 알림',B.is_disabled('#again'),B.inner_text('#again'))
    # 옛 버전 친구와는 새 놀이를 시작할 수 없다
    A,(B,)=room(E,'suika');B.evaluate("sendState({ver:null})");A.wait_for_timeout(500);A.click('#wGs [data-g=pang]');A.wait_for_timeout(500);ck('옛 버전 친구면 팡팡을 막고 이유를 알림',A.is_disabled('#wGo') and '옛 버전' in A.inner_text('#wSub'),A.inner_text('#wSub'))
    A.click('#wGs [data-g=suika]');A.wait_for_timeout(300);ck('클래식은 옛 버전과도 됨',A.is_enabled('#wGo'));
    # 없앤 게임을 고른 옛 방장
    A.evaluate("sendState({gm:'run'})");B.wait_for_selector('.notice',timeout=9000);ck('없앤 게임이면 안내하고 첫 화면으로',B.evaluate("view")=='home' and '달리기' in B.inner_text('.notice'),B.inner_text('.notice b'));shot(B,'b-gone')
    # 컴퓨터전: 팡팡 규칙으로 40초
    q=E.page(h=844,scale=2);q.goto('http://localhost:8123/');q.click('#mAi');q.click('[data-lv="2"]');q.wait_for_timeout(300);shot(q,'chars');q.click('#cGo');live(q)
    q.evaluate("(()=>{const b=game.me;setInterval(()=>{if(game?.live&&!game.done){b.aim(aiAim(b,LEVELS[2]));b.drop();if(b.items.length)b.items[0]>=10?aiUseSkill(b,game.op,0):b.use(0);if(b.sp>=100)b.useSpecial()}},900)})()")
    q.wait_for_timeout(26000);shot(q,'ai-battle');ck('컴퓨터전 진행',q.evaluate("series.n>1||game.op.drops>8"),q.evaluate("[series.n,+game.t.toFixed(1),game.op.drops,game.me.score,game.op.score].join()")) # 느린 컴퓨터에서는 이 사이에 첫 라운드가 끝나기도 한다
    ck('자바스크립트 오류 없음',not E.errs,E.errs[:3])
  sys.exit(bad>0)
