# 실제 주소와 실제 supabase-js로 구글 로그인 흐름을 확인한다. 구글과 서버의 대답만 흉내 낸다(밖으로 나가지 않음)
import os,sys,json,re,base64,mimetypes,time
from urllib.parse import urlparse,parse_qs
from harness import Env,ROOT
bad=0
def ck(n,ok,d=''):
    global bad;bad+=not ok;print('통과' if ok else '실패','|',n,'|',d,flush=True)
HOME='https://ssiman9076.github.io/Suika/';SB='https://sriiurefowkmoqyarfyj.supabase.co'
b=lambda o:base64.urlsafe_b64encode(json.dumps(o).encode()).decode().rstrip('=')
U={'id':'11111111-1111-4111-8111-111111111111','aud':'authenticated','role':'authenticated','email':'a@b.c','app_metadata':{'provider':'google'},'user_metadata':{},'identities':[{'provider':'google'}],'created_at':'2027-01-01T00:00:00Z'}
def site(r):
    p=urlparse(r.request.url).path[len('/Suika/'):] or 'index.html';f=os.path.join(ROOT,p)
    r.fulfill(body=open(f,'rb').read(),content_type=mimetypes.guess_type(f)[0] or 'text/plain') if os.path.isfile(f) else r.fulfill(status=404)
log=[];save={'rev':0,'save':None}
CORS={'access-control-allow-origin':'*','access-control-allow-headers':'*','access-control-allow-methods':'*'}
def server(r):
    u=urlparse(r.request.url);q=r.request
    if q.method=='OPTIONS':return r.fulfill(status=200,headers=CORS)
    log.append((u.path,parse_qs(u.query),q.post_data))
    J=lambda o,s=200:r.fulfill(status=s,headers=CORS,content_type='application/json',body=json.dumps(o))
    if u.path.endswith('/authorize'):return r.fulfill(body='google',content_type='text/html')
    if u.path.endswith('/token'):
        e=int(time.time())+3600;return J({'access_token':b({'alg':'HS256'})+'.'+b({'sub':U['id'],'exp':e,'role':'authenticated'})+'.x','token_type':'bearer','expires_in':3600,'expires_at':e,'refresh_token':'r','user':U})
    if u.path.endswith('/logout'):return J({},204)
    if '/rpc/' in u.path:
        n=u.path.split('/')[-1];a=json.loads(q.post_data or '{}');me={'publicId':'FP-12345678','nickname':'과일친구','fruit':0,'level':1}
        if n=='fp_me':d=me
        elif n=='fp_sync_load':d={'publicId':me['publicId'],'version':2,'device':None,**save}
        elif n=='fp_sync_save':save.update(rev=save['rev']+1,save=a['p_save']);d={'status':'saved','rev':save['rev']}
        elif n=='fp_friends':d={k:[] for k in('friends','incoming','outgoing','blocked','coupleIncoming','coupleOutgoing')};d['couple']=None
        else:d=None
        return J({'ok':True,'code':'ok','data':d})
    J({})
def phone(E,ua=None,init=''):
    p=E.page(h=844,init=init);c=p.context;c.route('https://ssiman9076.github.io/**',site);c.route(SB+'/**',server)
    if ua:c.add_init_script(f"Object.defineProperty(navigator,'userAgent',{{get:()=>{json.dumps(ua)}}})")
    return p
with Env() as E:
    q=phone(E,init="if(!localStorage.zz){localStorage.zz=1;localStorage.setItem('suika-prog',JSON.stringify({games:12,wins:8,merges:300}));localStorage.setItem('suika-nick','나나')}")
    q.goto(HOME);q.wait_for_timeout(800);ck('로그인 전에는 서버에 아무것도 보내지 않음',not log,log[:2])
    q.click('#chip');q.wait_for_selector('#acIn:visible');ck('구글 단추만 보임',q.is_visible('[data-a=google]') and q.locator('[data-a=apple]').count()==0);ck('개인정보 안내 링크',q.is_visible('#acIn a[href="privacy.html"]'))
    q.locator('#acIn').scroll_into_view_if_needed();q.screenshot(path=os.environ.get('SHOTS','/tmp/')+'login.jpg',type='jpeg')
    ck('누르기 전에도 서버에 보내지 않음',not log,log[:2])
    q.click('[data-a=google]');q.wait_for_url(SB+'/**');a=log[-1][1];ck('구글로 넘어가고 게임 주소로 돌아오게 함',a['provider']==['google'] and a['redirect_to']==[HOME] and 'code_challenge' in a,a)
    q.goto(HOME+'?code=abc123');q.wait_for_function("me_&&CLOUD.status().state==='ok'",timeout=15000);ck('돌아오면 로그인되고 기록이 저장됨',save['save'] is not None,q.evaluate('me_.publicId'))
    ck('주소에 로그인 코드가 남지 않음','code' not in q.url,q.url);ck('원래 기록이 그대로',q.evaluate('[prog.games,prog.wins,prog.merges]')==[12,8,300],q.evaluate('[prog.games,prog.wins,prog.merges]'))
    q.click('#chip');q.wait_for_selector('#acOn:visible');ck('내 ID가 보임',q.inner_text('#pfId')=='FP-12345678');q.screenshot(path=os.environ.get('SHOTS','/tmp/')+'login2.jpg',type='jpeg',full_page=True)
    q.wait_for_function("/20/.test($('acSync').textContent)",timeout=15000);ck('저장한 때가 지금으로 보임',q.evaluate("Math.abs(Date.now()-CLOUD.status().at)<60000"),q.inner_text('#acSync'))
    ck('업적도 그대로 서버까지',q.evaluate('Object.keys(prog.ach).length')>0 and len(save['save'].get('ach',{}))>0,save['save'].get('ach'))
    q.evaluate('openProfile()');q.wait_for_timeout(600);q.screenshot(path=os.environ.get('SHOTS','/tmp/')+'login2.jpg',type='jpeg',full_page=True)
    q.reload();q.wait_for_function('!!me_',timeout=15000);ck('새로고침해도 로그인 유지',True)
    n=phone(E);n.goto(HOME+'?error=access_denied&error_code=x');n.wait_for_timeout(800);ck('구글에서 취소해도 게임은 열림',n.is_visible('#mOnline'))
    w=phone(E);w.goto(HOME+'?code=zzz');w.wait_for_timeout(300)
    r=phone(E);r.goto(HOME);r.click('#chip');r.wait_for_selector('[data-a=google]');r.click('[data-a=google]');r.wait_for_url(SB+'/**');r.goto(HOME+'?code=second');r.wait_for_function("me_&&prog.games===12",timeout=15000);ck('새 휴대폰에서 로그인하면 기록을 가져옴',r.evaluate('prog.wins')==8 and r.evaluate('myNick()')=='나나',r.evaluate('myNick()'))
    k=phone(E,ua='Mozilla/5.0 (iPhone) KAKAOTALK 10');k.goto(HOME);k.click('#chip');k.wait_for_selector('#acIn:visible');ck('카카오톡 안에서는 로그인 대신 사파리로 열기',k.locator('[data-a=google]').count()==0 and k.inner_text('[data-a=ext]')=='사파리로 열기');k.evaluate("window.outGo=(u)=>{window.__went=u};0");k.click('[data-a=ext]');k.wait_for_function('window.__went');k.goto(HOME+'?go=rec');k.wait_for_selector('#acIn:visible');ck('열고 나면 기록 화면이 바로 나옴',k.evaluate("view")=='profile')
    l=E.page(h=844);l.goto('http://localhost:8123/');ck('다른 주소에서는 계정 기능이 꺼짐',l.evaluate('ACCOUNT.ready')==False)
    ck('자바스크립트 오류 없음',not E.errs,E.errs[:3])
sys.exit(bad>0)
