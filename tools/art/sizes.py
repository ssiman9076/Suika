# 모든 과일(0~23)을 모든 표정·크기로 그려 오류가 없는지 본다: python3 tools/art/sizes.py [루트] [저장할 그림]
import sys,os,subprocess,time
from playwright.sync_api import sync_playwright
root=os.path.abspath(sys.argv[1] if len(sys.argv)>1 else os.path.join(os.path.dirname(os.path.abspath(__file__)),'../..'))
srv=subprocess.Popen(['python3','-m','http.server','8252','-d',root],stdout=-3,stderr=-3);time.sleep(.8)
try:
    with sync_playwright() as p:
        b=p.chromium.launch(executable_path=os.environ.get('CHROME','/usr/bin/google-chrome'));bad=0
        for d in (1,2,3):
            q=b.new_context(viewport={'width':1180,'height':700},device_scale_factor=d).new_page();q.goto('http://localhost:8252/tools/art/sheet.html?part=none')
            r=q.evaluate("""()=>{const e=[],c=document.createElement('canvas');c.width=c.height=1500;const g=c.getContext('2d');
for(let l=0;l<24;l++){for(const r of [6,20,60,150,280,520])for(const m of r===60?[...Array(15).keys()]:[0,1])try{g.clearRect(0,0,1500,1500);drawFruit(g,l,750,750,r,.3,{m,w:.2,b:m%3});if(!g.getImageData(750,750,1,1).data[3])e.push([l,r,m,'비어 있음'])}catch(x){e.push([l,r,m,x.message])}
try{paintSprite(l,.5);paintSprite(l,3)}catch(x){e.push([l,'paintSprite',x.message])}}return e}""")
            print('dpr',d,r or 'ok');bad+=len(r)
        if len(sys.argv)>2:
            q.evaluate("()=>{const c=document.createElement('canvas');c.width=2400;c.height=1600;const g=c.getContext('2d');g.fillStyle='#fff1e4';g.fillRect(0,0,2400,1600);for(let l=0;l<24;l++)drawFruit(g,l,200+(l%6)*400,210+(l/6|0)*395,150,.25,{});document.body.innerHTML='';c.style.width='1180px';document.body.append(c)}");q.screenshot(path=sys.argv[2])
        b.close();sys.exit(bad>0)
finally:srv.terminate()
