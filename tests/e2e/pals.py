# 친구 되기, 바로 초대, 친구 링크를 브라우저 여러 대와 진짜 SQL(supabase/migrations)로 확인한다
# 로그인은 시험용 열쇠를 넣어 대신한다(구글 로그인 흐름은 login.py)
import sys,os,json,base64,time,subprocess
from harness import Env,ROOT,leave
OUT=os.environ.get('SHOTS','/tmp/s/');os.makedirs(OUT,exist_ok=True);bad=0
def ck(name,ok,d=''):
    global bad;bad+=not ok;print('통과' if ok else '실패','|',name,'|',d if d!='' else '',flush=True)
b=lambda o:base64.urlsafe_b64encode(json.dumps(o).encode()).decode().rstrip('=')
U='http://localhost:8123/'
def phone(E,n,nick,login=True,w=390,h=797,url=U,**k):
    u=f'{n}1111111-1111-4111-8111-111111111111';e=int(time.time())+3600
    s={'access_token':b({'alg':'HS256','typ':'JWT'})+'.'+b({'sub':u,'exp':e,'role':'authenticated'})+'.x','token_type':'bearer','expires_in':3600,'expires_at':e,'refresh_token':u,'user':{'id':u,'aud':'authenticated','role':'authenticated','email':'a@b.c','app_metadata':{},'user_metadata':{},'identities':[],'created_at':'2027-01-01T00:00:00Z'}}
    init="window.OWN_RELAY={};window.FP_SUPABASE={url:'http://127.0.0.1:8130',anonKey:'sb_publishable_test',lib:'vendor/supabase.min.js',providers:['google']};if(!localStorage.zz){localStorage.zz=1;localStorage.setItem('suika-nick','%s');%s}"%(nick,"localStorage.setItem('sb-127-auth-token',%s)"%json.dumps(json.dumps(s)) if login else '')
    q=E.page(w=w,h=h,scale=2,init=init,**k);q.goto(url);q.key_=s
    if login:q.wait_for_function("!!me_&&pals.at>0",timeout=20000);q.evaluate("n=>ACCOUNT.updateProfile({nickname:n})",nick)
    return q
def shot(q,n):q.wait_for_timeout(450);q.screenshot(path=OUT+n+'.png')
def rel(q,o):return q.evaluate("id=>relOf(id)",o.evaluate('me_.publicId'))
def room(A,B):
    A.evaluate("hostRoom();0");A.wait_for_function("peerLink.code",timeout=20000);B.evaluate("c=>{enter(c)}",A.evaluate("peerLink.code"));A.wait_for_function("match.guests.length>0&&waitSeats()[1]?.fp!==undefined",timeout=25000);B.wait_for_function("match.in",timeout=25000)
BUSY="clearInterval(window.__bz);window.__bz=setInterval(()=>{if(!game||game.done||!game.live)return;for(let i=0;i<%d;i++){const x=40+Math.random()*280;game.me.add(1,x,470);game.me.add(1,x+12,470)}game.me.fs.length>46&&game.me.fs.slice(0,20).forEach(f=>game.me.remove(f))},%d);0" # 쉬지 않고 합쳐지게 한다
srv=subprocess.Popen(['node',os.path.join(ROOT,'tests/e2e/fakebase.mjs'),'8130'],stdout=subprocess.PIPE,text=True);assert srv.stdout.readline().strip()=='ready'
try:
  with Env() as E:
    A=phone(E,'a','율떵이');B=phone(E,'b','귤대장');ck('로그인한 두 사람은 아직 남',rel(A,B)=='none' and rel(B,A)=='none')
    room(A,B);A.wait_for_selector('#d1 .ask1:visible',timeout=8000);B.wait_for_selector('#d1 .ask1:visible',timeout=8000)
    ck('대기실: 서로에게 친구 신청 단추',A.inner_text('#d1 .ask1')=='친구 신청' and B.inner_text('#d1 .ask1')=='친구 신청');shot(A,'p1-wait')
    t=time.time();A.click('#d1 .ask1');B.wait_for_function("document.querySelector('#d1 .ask1').textContent==='신청 받기'",timeout=9000);d=time.time()-t;A.wait_for_function("document.querySelector('#d1 .ask1').textContent==='신청했어요'",timeout=9000);ck('신청하면 같은 방 친구에게 바로 보임',True,f'{d:.1f}초');shot(B,'p2-incoming')
    t=time.time();B.click('#d1 .ask1');A.wait_for_function("document.querySelector('#d1 .ask1').textContent==='친구'",timeout=9000);ck('받으면 둘 다 친구가 됨',rel(A,B)=='friend' and rel(B,A)=='friend',f'{time.time()-t:.1f}초');shot(A,'p3-friends')
    # 둘이 실제로 끝낸 판: 두 휴대폰의 점수가 같고 서버에 같이 한 판으로 남는다
    for n,(ka,kb,ms) in enumerate([(3,1,140),(1,2,90),(1,3,140)]):
        if n:
            for q in(A,B):q.evaluate("showScreen('wait');waitDraw()")
        B.wait_for_timeout(400);B.evaluate("peerLink.mine.rdy||$('wRdy').click()");A.wait_for_selector('#wGo:enabled',timeout=9000);A.click('[data-g=suika]');A.click('#wGo')
        for q,k in((A,ka),(B,kb)):q.wait_for_function("game&&game.live&&!game.done",timeout=25000);q.evaluate("series.wins=[1,1];series.n=3;0");q.evaluate(BUSY%(k,ms))
        for q in(A,B):q.wait_for_function("game&&game.done&&!$('end').hidden",timeout=60000)
        for q in(A,B): # 점수가 올라가는 연출이 끝날 때까지
            try:q.wait_for_function("document.getElementById('es0').textContent===String(game.me.score)&&document.getElementById('es1').textContent===String(game.op?game.op.score:game.rs)",timeout=6000)
            except Exception:pass
        A.wait_for_timeout(700);a=[A.inner_text('#es0'),A.inner_text('#es1')];z=[B.inner_text('#es1'),B.inner_text('#es0')];win=A if ka>kb else B;lose=B if ka>kb else A
        ck(f'끝난 점수가 두 휴대폰에서 같음 {n+1}',a==z and a[0]!=a[1],[a,z]);ck('까닭도 자기 쪽에서 본 말',('끌어왔어요' in win.inner_text('#eS')) and ('끌려갔어요' in lose.inner_text('#eS')))
    st=A.evaluate("i=>ACCOUNT.friendStats(i)",B.evaluate('me_.publicId'))['data'];ck('서버의 친구 기록에 세 판이 모두 남음',st['plays']==3 and st['versus']['wins']==1 and st['versus']['losses']==2,st['versus'])
    # 방을 나가고, 방장이 친구를 바로 부른다
    B.evaluate("leaveRoom();showScreen('home')");A.evaluate("leaveRoom();hostRoom();0");A.wait_for_selector('#wPals:visible',timeout=20000)
    ck('대기실: 접속 중인 친구를 바로 부르는 줄','귤대장' in A.inner_text('#wPals') and '접속 중' in A.inner_text('#wPals'),A.inner_text('#wPals').replace('\n',' '));shot(A,'p4-invite')
    A.click('[data-g=coop]');t=time.time();A.click('#wPals [data-id]');A.wait_for_function("$('wPals').innerText.includes('보냈어요')",timeout=8000);ck('보낸 뒤 표시',True)
    B.wait_for_selector('#news:visible',timeout=26000);ck('친구 화면에 초대 알림이 저절로 뜸',B.inner_text('#newsT')=='율떵이님이 초대했어요' and '함께 만들기' in B.inner_text('#newsS'),f"{time.time()-t:.1f}초 | {B.inner_text('#newsS')}");ck('친구 탭에 빨간 점',B.evaluate("$('tbFriend').classList.contains('dot')"));shot(B,'p5-news')
    B.click('#newsGo');A.wait_for_function("match.guests.length>0",timeout=25000);ck('들어가기를 누르면 같은 방',B.evaluate("match.in&&view==='wait'") and not B.is_visible('#news'));ck('친구가 들어오면 부르는 줄에서 빠짐',not A.is_visible('#wPals'))
    B.evaluate("leaveRoom();showScreen('home')");B.wait_for_timeout(300);ck('이미 쓴 초대는 다시 뜨지 않음',not B.is_visible('#news'));A.evaluate("leaveRoom();showScreen('home');pullPals(true)");A.wait_for_timeout(700)
    ck('첫 화면: 접속 중인 친구 이름','귤대장님 접속 중' in A.inner_text('#ctaSub'),A.inner_text('#ctaSub'));shot(A,'p6-home')
    # 처음 만난 사람과 한 판: 결과 화면에서 신청
    C=phone(E,'c','사과왕',w=360,h=640);room(A,C);C.click('#wRdy');A.wait_for_selector('#wGo:enabled',timeout=9000);A.click('[data-g=suika]');A.click('#wGo');C.wait_for_function("game&&game.live",timeout=25000);A.wait_for_function("game&&game.live",timeout=25000)
    ck('경기 중에는 알림 카드가 뜨지 않음',not A.is_visible('#news'));A.evaluate("series.wins=[1,0];0");C.evaluate("series.wins=[0,1];0");A.evaluate("game.me.score=9999;0");A.wait_for_selector('#end:not([hidden])',timeout=25000);C.wait_for_selector('#end:not([hidden])',timeout=25000)
    C.wait_for_selector('#eFr:visible',timeout=9000);ck('결과 화면: 방금 같이 한 사람에게 신청','율떵이' in C.inner_text('#eFr') and '친구 신청' in C.inner_text('#eFr'),C.inner_text('#eFr').replace('\n',' '));shot(C,'p7-result')
    C.click('#eFr button');A.wait_for_function("document.querySelector('#eFr button').textContent==='신청 받기'",timeout=12000);C.wait_for_function("document.querySelector('#eFr button')?.textContent==='신청했어요'",timeout=9000);ck('결과 화면에서 바로 받을 수 있음',True,A.inner_text('#eFr').replace('\n',' '));shot(A,'p8-result-in')
    A.click('#eFr button');C.wait_for_function("relOf('%s')==='friend'"%A.evaluate('me_.publicId'),timeout=12000);A.wait_for_function("id=>relOf(id)==='friend'&&$('eFr').hidden",arg=C.evaluate('me_.publicId'),timeout=9000);ck('친구가 되면 줄이 사라짐',True);A.evaluate("leaveRoom();showScreen('home')");C.evaluate("leaveRoom();showScreen('home')")
    # 친구 링크: 로그인 전 → 로그인 → 신청 → 상대에게 알림
    pid=A.evaluate('me_.publicId');D=phone(E,'d','복숭아',login=False,url=U+'?friend='+pid);D.wait_for_selector('#news:visible',timeout=9000);ck('친구 링크: 로그인 전에는 로그인을 권함',D.inner_text('#newsGo')=='로그인' and 'friend' not in D.url,D.inner_text('#newsS'));shot(D,'p9-link')
    D.click('#newsGo');ck('누르면 로그인 화면',D.is_visible('[data-a=google]'));D.evaluate("s=>localStorage.setItem('sb-127-auth-token',s)",json.dumps(D.key_));D.reload();D.wait_for_function("!!me_&&pals.at>0",timeout=20000);D.evaluate("ACCOUNT.updateProfile({nickname:'복숭아'})")
    D.wait_for_function("$('newsGo').textContent==='친구 신청'&&!$('news').hidden",timeout=15000);ck('로그인하고 오면 누구인지 보여 주고 신청을 권함','율떵이님과 친구가' in D.inner_text('#newsT'),D.inner_text('#newsS'));shot(D,'p10-link2');D.click('#newsGo');D.wait_for_function("relOf('%s')==='outgoing'"%pid,timeout=9000);ck('한 번 쓴 링크는 지워짐',D.evaluate("store.get('fp-ask',null)")==None and not D.is_visible('#news'))
    A.evaluate("pullPals(true)");A.wait_for_selector('#news:visible',timeout=9000);ck('받은 사람에게 신청 알림',A.inner_text('#newsT')=='복숭아님의 친구 신청');A.click('#newsX');A.evaluate("pullPals(true)");A.wait_for_timeout(600);ck('닫으면 다시 안 뜨고 점은 남음',not A.is_visible('#news') and A.evaluate("$('tbFriend').classList.contains('dot')"))
    A.click('#tbFriend');A.wait_for_selector('[data-a=accept]');shot(A,'p11-tab');ck('친구 화면에 내 친구 링크 단추',A.is_visible('[data-a=mylink]'));A.click('[data-a=accept]');A.wait_for_function("!document.querySelector('[data-a=accept]')",timeout=9000);ck('친구 탭에서 수락하면 점이 사라짐',not A.evaluate("$('tbFriend').classList.contains('dot')") and rel(A,D)=='friend')
    # 차단한 사람에게는 신청 단추가 없다
    A.evaluate("ACCOUNT.block('%s').then(()=>pullPals(true))"%D.evaluate('me_.publicId'));A.wait_for_timeout(900);ck('차단한 사람에게는 단추가 없음',rel(A,D)=='')
    # 인터넷이 없을 때
    A.evaluate("showScreen('home')");A.context.set_offline(True);A.click('#tbRec');A.wait_for_selector('#acOff:visible',timeout=25000);ck('인터넷이 없을 때: 로그인 단추 대신 까닭',not A.is_visible('[data-a=google]') and '그대로 남아' in A.inner_text('#acOff'));A.locator('#acOff').scroll_into_view_if_needed();shot(A,'p12-off')
    A.context.set_offline(False);A.click('[data-a=again]');A.wait_for_selector('#acOn:visible',timeout=20000);ck('다시 이어지면 계정이 보임',not A.is_visible('#acOff'))
    # 인터넷 없이 켰다가 나중에 이어짐
    F=phone(E,'f','늦은감',login=False);F.route('**/rpc/**',lambda r:r.abort());F.evaluate("s=>localStorage.setItem('sb-127-auth-token',s)",json.dumps(F.key_));F.reload();F.wait_for_timeout(3500);was=F.evaluate('!!me_');F.unroute('**/rpc/**');F.evaluate("dispatchEvent(new Event('online'))");F.wait_for_function('!!me_',timeout=12000);ck('연결 없이 켜도 나중에 저절로 로그인됨',not was)
    # 로그인 열쇠를 새로 받아야 하는데 서버에 닿지 않을 때(며칠 뒤 다시 열었을 때)
    G=phone(E,'e','오래간만',login=False);old=dict(G.key_,expires_at=int(time.time())-90000);G.route('**/127.0.0.1:8130/**',lambda r:r.abort());G.route('http://127.0.0.1:8130/**',lambda r:r.abort());G.evaluate("s=>localStorage.setItem('sb-127-auth-token',s)",json.dumps(old));G.reload();G.wait_for_timeout(1500);G.click('#tbRec');G.wait_for_selector('#acOff:visible',timeout=40000)
    ck('오래된 로그인: 서버에 닿지 않아도 로그인이 풀린 것으로 보이지 않음',not G.is_visible('[data-a=google]') and G.evaluate("ACCOUNT.hasSession()"));G.unroute('http://127.0.0.1:8130/**');G.unroute('**/127.0.0.1:8130/**');G.click('[data-a=again]');G.wait_for_selector('#acOn:visible',timeout=40000);ck('닿으면 로그인이 그대로 이어짐',G.evaluate('!!me_'))
    # 로그아웃하면 친구 소식이 모두 사라진다
    C.evaluate("openProfile()");C.wait_for_selector('#acOn:visible');x=C.locator('[data-a=out]');x.click();x.click();C.wait_for_function('!me_',timeout=9000);ck('로그아웃하면 친구 소식도 비움',C.evaluate("pals.friends.length+pals.at")==0)
    ck('자바스크립트 오류 없음',not E.errs,E.errs[:4])
finally:srv.terminate()
print('실패',bad);sys.exit(bad>0)
