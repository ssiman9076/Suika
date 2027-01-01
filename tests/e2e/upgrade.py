# 지금 공개된 버전(git의 origin/main)을 쓰던 휴대폰이 이 버전으로 넘어올 수 있는지. 서비스 워커와 10분 저장(깃허브와 같음)을 켠 채로 본다
# 쓰는 법: python3 tests/e2e/upgrade.py [옛 버전 커밋]   예) 8923e50: 레벨 보상 스킨을 고르면 멈추던 v26
import sys,os,io,shutil,subprocess,time,json,hashlib,tarfile,tempfile,threading,http.server
from playwright.sync_api import sync_playwright
ROOT=os.path.abspath(os.path.join(os.path.dirname(os.path.abspath(__file__)),'..','..'));OLD=sys.argv[1] if len(sys.argv)>1 else 'origin/main';bad=0
def ck(n,ok,d=''):
    global bad;bad+=not ok;print('통과' if ok else '실패','|',n,'|',d,flush=True)
BOX=tempfile.mkdtemp();D=BOX+'/site'
def put(src):
    shutil.rmtree(D,ignore_errors=True)
    if src==ROOT:shutil.copytree(ROOT,D,copy_function=shutil.copyfile,ignore=shutil.ignore_patterns('node_modules','.git','tests','docs'))
    else:tarfile.open(fileobj=io.BytesIO(subprocess.check_output(['git','archive',src],cwd=ROOT))).extractall(D,filter='data')
class H(http.server.SimpleHTTPRequestHandler):
    def __init__(s,*a,**k):super().__init__(*a,directory=D,**k)
    def log_message(s,*a):pass
    def end_headers(s):s.send_header('Cache-Control','max-age=600');super().end_headers()
    def send_head(s):
        f=s.translate_path(s.path);f=os.path.join(f,'index.html') if os.path.isdir(f) else f
        if not os.path.isfile(f):return super().send_head()
        b=open(f,'rb').read();tag='"'+hashlib.md5(b).hexdigest()+'"'
        if s.headers.get('If-None-Match')==tag:s.send_response(304);s.send_header('ETag',tag);s.end_headers();return None
        s.send_response(200);s.send_header('Content-Type',s.guess_type(f));s.send_header('Content-Length',str(len(b)));s.send_header('ETag',tag);s.end_headers();return io.BytesIO(b)
PROG=json.dumps({'games':63,'wins':21,'losses':10,'merges':5200,'melons':9,'sent':300,'made':[0,900,700,500,400,300,200,120,60,20,9],'ach':{'first':1,'c5':1},'skin':5,'theme':'auto','combo':9,'daily':{},'days':3,'streak':2,'bestStreak':4,'ch':{}})
with sync_playwright() as p:
    new=open(ROOT+'/js/core.js').read().split("BUILD = '")[1].split("'")[0]
    for name,prog in(('레벨 보상 스킨을 고른 사람',PROG),('새로 온 사람',None)):
        put(OLD);srv=http.server.ThreadingHTTPServer(('127.0.0.1',0),H);threading.Thread(target=srv.serve_forever,daemon=True).start();U=f'http://127.0.0.1:{srv.server_port}/'
        b=p.chromium.launch(executable_path=os.environ.get('CHROME') or None);c=b.new_context(viewport={'width':390,'height':797},service_workers='allow');c.add_init_script("addEventListener('DOMContentLoaded',()=>{window.offerDay=()=>{}})");q=c.new_page();q.goto(U);q.wait_for_timeout(1500);q.evaluate("navigator.serviceWorker.ready.then(()=>1)");q.wait_for_timeout(2500)
        q.evaluate("v=>{localStorage.setItem('suika-nick','율떵이');v&&localStorage.setItem('suika-prog',v)}",prog);q.reload();q.wait_for_timeout(2500);was=q.evaluate("typeof BUILD==='undefined'?'?':BUILD");stuck=q.is_visible('#fatal');put(ROOT);t=time.time()
        q.click('#fatal button') if stuck else q.reload()
        try:q.wait_for_function("v=>window.gameReady&&BUILD===v&&document.getElementById('fatal').hidden",arg=new,timeout=15000);ok=True
        except Exception:ok=False
        ck(f'{name}: {was} → {new}'+(' (멈춰 있던 화면에서)' if stuck else ''),ok and q.is_visible('#mOnline'),f'{time.time()-t:.1f}초')
        if prog:v=q.evaluate("[prog.skin,prog.merges,prog.wins,localStorage.getItem('suika-nick')].join()");ck('기록과 꾸미기는 그대로',v=='5,5200,21,율떵이',v)
        q.wait_for_timeout(5000);q.reload();q.wait_for_function("window.gameReady",timeout=15000);ck('다시 열어도 새 버전',q.evaluate('BUILD')==new);b.close();srv.shutdown()
shutil.rmtree(BOX);print('실패',bad);sys.exit(bad>0)
