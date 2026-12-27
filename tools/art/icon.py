# 앱 아이콘을 다시 만든다: python3 tools/art/icon.py
import os,subprocess,time,io
from playwright.sync_api import sync_playwright
from PIL import Image
root=os.path.abspath(os.path.join(os.path.dirname(os.path.abspath(__file__)),'..','..'))
srv=subprocess.Popen(['python3','-m','http.server','8234','-d',root],stdout=-3,stderr=-3)
try:
    time.sleep(.7)
    with sync_playwright() as p:
        b=p.chromium.launch(executable_path=os.environ.get('CHROME','/usr/bin/google-chrome'));q=b.new_page(viewport={'width':1024,'height':1024})
        q.on('pageerror',lambda e:print('ERR',e))
        for n,s,m in [('icon-512',512,''),('icon-192',192,''),('apple-touch-icon',180,''),('maskable-512',512,'1')]:
            # 두 배로 그린 뒤 줄여서 가장자리를 매끈하게
            q.goto(f'http://localhost:8234/tools/art/icon.html?s={s*2}&mask={m}')
            im=Image.open(io.BytesIO(q.locator('#c').screenshot() if s<512 else __import__('base64').b64decode(q.evaluate("$('c').toDataURL().split(',')[1]")))).convert('RGB').resize((s,s),Image.LANCZOS)
            im.save(f'{root}/icons/{n}.png',optimize=True)
        b.close()
finally:srv.terminate()
