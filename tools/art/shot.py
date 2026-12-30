# 견본 화면을 찍는다: python3 tools/art/shot.py <저장할 파일> [part] [dpr] [루트 폴더]
import sys,os,subprocess,time
from playwright.sync_api import sync_playwright
out=sys.argv[1];part=sys.argv[2] if len(sys.argv)>2 else 'all';dpr=float(sys.argv[3]) if len(sys.argv)>3 else 1
root=sys.argv[4] if len(sys.argv)>4 else os.path.abspath(os.path.join(os.path.dirname(os.path.abspath(__file__)),'..','..'))
PORT=8231
srv=subprocess.Popen(['python3','-m','http.server',str(PORT),'-d',root],stdout=-3,stderr=-3)
try:
    time.sleep(.7)
    with sync_playwright() as p:
        b=p.chromium.launch(executable_path=os.environ.get('CHROME','/usr/bin/google-chrome'))
        q=b.new_context(viewport={'width':1180,'height':700},device_scale_factor=dpr).new_page()
        q.on('pageerror',lambda e:print('ERR',(e.stack or str(e))[:400]))
        ts=[]
        for _ in range(4):
            q.goto(f'http://localhost:{PORT}/tools/art/sheet.html?part={part}');ts.append(round(q.evaluate('window.BUILDMS')))
        print('build ms',ts,q.title())
        q.screenshot(path=out,full_page=True,type='jpeg' if out.endswith('jpg') else 'png')
        b.close()
finally:srv.terminate()
