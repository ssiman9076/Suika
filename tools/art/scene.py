# 배경 견본을 찍는다: python3 tools/art/scene.py <저장할 파일> [루트 폴더]
import sys,os,subprocess,time,io
from playwright.sync_api import sync_playwright
from PIL import Image
root=sys.argv[2] if len(sys.argv)>2 else os.path.abspath(os.path.join(os.path.dirname(os.path.abspath(__file__)),'..','..'))
srv=subprocess.Popen(['python3','-m','http.server','8232','-d',root],stdout=-3,stderr=-3)
try:
    time.sleep(.7)
    with sync_playwright() as p:
        b=p.chromium.launch(executable_path=os.environ.get('CHROME','/usr/bin/google-chrome'));o=Image.new('RGB',(390*3+20,1520+10),'#fff');ms=[]
        q=b.new_context(viewport={'width':390,'height':760}).new_page();q.on('pageerror',lambda e:print('ERR',str(e)[:300]))
        for i,(t,d) in enumerate([('spring',''),('summer',''),('autumn',''),('winter',''),('love',''),('summer','1')]):
            q.goto(f'http://localhost:8232/tools/art/scene.html?theme={t}&dark={d}');ms.append(round(q.evaluate('MS')))
            o.paste(Image.open(io.BytesIO(q.screenshot())),((i%3)*400,(i//3)*770))
        print('scene ms',ms);o.convert('RGB').save(sys.argv[1]);b.close()
finally:srv.terminate()
