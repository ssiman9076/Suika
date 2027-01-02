# 통합 테스트 도우미: 이 컴퓨터에 게임 서버, PeerJS 서버, MQTT 중계 서버를 띄우고 브라우저 여러 개를 연다
# 브라우저 하나하나가 '휴대폰 한 대' 역할을 한다
import subprocess,time,sys,os
from playwright.sync_api import sync_playwright
HERE=os.path.dirname(os.path.abspath(__file__))
ROOT=os.path.abspath(os.path.join(HERE,'..','..'))
NM=os.path.join(ROOT,'node_modules')+'/'
LIBS={'matter':NM+'matter-js/build/matter.min.js','peerjs':NM+'peerjs/dist/peerjs.min.js','mqtt':NM+'mqtt/dist/mqtt.min.js'}
import re,mimetypes
JUA=NM+'@fontsource/jua/'
PRE=NM+'pretendard/dist/web/static/'
def font(r):
    # 글꼴은 있으면 쓰고, 없으면 기본 글꼴로 테스트한다
    try:
        return _font(r)
    except Exception:
        return r.abort()
def _font(r):
    u=r.request.url
    if 'fonts.googleapis' in u:
        css=open(JUA+'index.css').read().replace('./files/','https://fonts.gstatic.com/jua/')
        return r.fulfill(body=css,content_type='text/css')
    if 'fonts.gstatic.com/jua/' in u:
        return r.fulfill(body=open(JUA+'files/'+u.split('/jua/')[1],'rb').read(),content_type='font/woff2')
    r.abort()
def lib(r):
    u=r.request.url
    if 'pretendard' in u:
        rel=u.split('/dist/web/static/')[1].replace('.min.css','.css') # 줄인 파일은 jsdelivr가 만들어 주는 것이라 꾸러미에는 없다
        p=PRE+rel
        try:return r.fulfill(body=open(p,'rb').read(),content_type=mimetypes.guess_type(p)[0] or 'text/css')
        except FileNotFoundError:return r.abort()
    for k,v in LIBS.items():
        if k in u and u.endswith('.js'):return r.fulfill(body=open(v).read(),content_type='text/javascript')
    r.abort()
# 기념일 선물과 새로 열린 꾸미기의 선물 상자가 시험이 누를 단추를 가리지 않게 한다. 그것을 보는 시험은 init에 /*day*/나 /*gift*/를 적는다
NODAY="addEventListener('DOMContentLoaded',()=>{window.offerDay=()=>{}});"
NOGIFT="addEventListener('DOMContentLoaded',()=>{window.showGift=()=>{}});"
class Env:
    def __enter__(s):
        import fcntl;s.lk=open('/tmp/fp-e2e.lock','w');os.environ.get('FP_NS') or fcntl.flock(s.lk,fcntl.LOCK_EX) # 포트를 같이 쓰므로 한 번에 하나만
        s.pr=[subprocess.Popen([NM+'.bin/peerjs','--port','9000','--host','127.0.0.1'],cwd=ROOT,stdout=-3,stderr=-3),
              subprocess.Popen(['node',os.path.join(HERE,'broker.js')],cwd=ROOT),
              subprocess.Popen(['python3','-m','http.server','8123','-d',ROOT],stderr=-3,stdout=-3)]
        time.sleep(2.5);s.p=sync_playwright().start();s.b=s.p.chromium.launch(executable_path=os.environ.get('CHROME') or None);s.errs=[];return s
    def page(s,w=390,h=675,block_rtc=False,dark=False,init='',video=None,scale=1):
        c=s.b.new_context(viewport={'width':w,'height':h},device_scale_factor=scale,record_video_dir=video,record_video_size={'width':w,'height':h} if video else None,color_scheme='dark' if dark else 'light',service_workers='block')
        c.add_init_script(("" if init.startswith('/*day*/') else NODAY)+("" if '/*day*/' in init or '/*gift*/' in init else NOGIFT)+("" if init.startswith('/*tut*/') else "try{localStorage.setItem('suika-tut','true');localStorage.setItem('fp-rule','\"classic\"')}catch{};")+"window.RELAY_URL='ws://127.0.0.1:8884';window.PEER_OPTIONS={host:'127.0.0.1',port:9000,path:'/',config:{iceServers:[]}};"+init)
        if block_rtc:c.add_init_script("RTCPeerConnection.prototype.setRemoteDescription=()=>new Promise(()=>{})")
        c.route('**cdn.jsdelivr.net/**',lib);c.route('**fonts.g*/**',font)
        q=c.new_page();q.on('pageerror',lambda e:s.errs.append(str(e)));q.on('console',lambda m:m.type=='error' and 'net::' not in m.text and 'Failed to load' not in m.text and 'navigator.vibrate' not in m.text and s.errs.append(m.text));return q
    def __exit__(s,*a):
        s.b.close();s.p.stop()
        for x in s.pr:x.terminate();x.wait()
        s.lk.close()

def late_libs(wait,port=8124):
    # 같은 게임을 다른 포트로 내보내되, 온라인 도구(vendor의 defer 파일)만 늦게 준다. 느린 인터넷에서 처음 연 것과 같다
    import http.server,threading,functools
    class H(http.server.SimpleHTTPRequestHandler):
        def do_GET(s):
            if '/vendor/' in s.path and 'matter' not in s.path:time.sleep(wait)
            try:super().do_GET()
            except (BrokenPipeError,ConnectionResetError):pass
        def log_message(s,*a):pass
    v=http.server.ThreadingHTTPServer(('127.0.0.1',port),functools.partial(H,directory=ROOT));v.daemon_threads=True
    threading.Thread(target=v.serve_forever,daemon=True).start();return v,f'http://localhost:{port}/'

def leave(p,b='#quit'):
    # 경기 중이면 '그만하기'를 한 번 더 누른다
    p.click(b);p.wait_for_timeout(60)
    if p.is_visible('#ask'):p.click('#askY')
