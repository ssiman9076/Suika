# 홈 화면에 추가: 안드로이드(바로 물어보기), 아이폰(방법 안내), 다른 앱 안, 이미 앱으로 연 경우
import sys,os,json
from harness import Env
OUT=os.environ.get('SHOTS','/tmp/s/');os.makedirs(OUT,exist_ok=True);bad=0
def ck(name,ok,d=''):
    global bad;bad+=not ok;print('통과' if ok else '실패','|',name,'|',d if d!='' else '',flush=True)
U='http://localhost:8123/';PLAYED="if(!localStorage.zz){localStorage.zz=1;localStorage.setItem('suika-prog',JSON.stringify({games:%d,wins:1}))}"
ua=lambda s:"Object.defineProperty(navigator,'userAgent',{get:()=>%s});"%json.dumps(s)
IPHONE='Mozilla/5.0 (iPhone; CPU iPhone OS 27_2 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/27.0 Mobile/15E148 Safari/604.1'
FIRE="(()=>{const e=new Event('beforeinstallprompt',{cancelable:true});window.__asked=0;e.prompt=()=>{__asked++};e.userChoice=Promise.resolve({outcome:'accepted'});dispatchEvent(e);window.__stopped=e.defaultPrevented})()"
def open_(E,init,**k):
    q=E.page(w=390,h=797,scale=2,init=init,**k);q.goto(U);q.wait_for_function('window.gameReady');q.wait_for_timeout(900);return q
with Env() as E:
    a=open_(E,PLAYED%5);a.click('#gear');ck('브라우저가 추가할 수 없다고 하면 단추가 없음',not a.is_visible('#stAdd'));a.evaluate('closeSettings()');a.evaluate(FIRE);a.wait_for_timeout(300)
    ck('안드로이드: 몇 판 해 본 사람에게 첫 화면에서 권함',a.is_visible('#news') and a.inner_text('#newsGo')=='추가' and a.evaluate('__stopped'),a.inner_text('#newsS'));a.screenshot(path=OUT+'i1.png')
    a.click('#newsGo');a.wait_for_timeout(200);ck('추가를 누르면 바로 물어봄',a.evaluate('__asked')==1);a.reload();a.wait_for_function('window.gameReady');a.evaluate(FIRE);a.wait_for_timeout(300);ck('한 번 권한 뒤에는 다시 뜨지 않음',not a.is_visible('#news'));a.click('#gear');ck('설정에서는 언제나 추가할 수 있음',a.is_visible('#stAdd'));a.locator('#stAdd').scroll_into_view_if_needed();a.screenshot(path=OUT+'i2.png');a.click('#stAdd');a.wait_for_timeout(200);ck('설정의 단추도 바로 물어봄',a.evaluate('__asked')==1)
    b=open_(E,PLAYED%1);b.evaluate(FIRE);b.wait_for_timeout(300);ck('처음 온 사람에게는 권하지 않음',not b.is_visible('#news'))
    c=open_(E,PLAYED%5+ua(IPHONE));ck('아이폰: 첫 화면에서 권함',c.is_visible('#news'));c.click('#newsGo');c.wait_for_selector('.addhow');ck('아이폰: 순서를 알려 줌','공유 단추' in c.inner_text('.addhow') and c.locator('.addhow li').count()==3);c.wait_for_timeout(300);c.screenshot(path=OUT+'i3.png');c.click('.addhow .go');ck('닫힘',c.locator('.addhow').count()==0)
    d=open_(E,PLAYED%5+ua(IPHONE+' KAKAOTALK 10.0'));d.click('#newsGo');d.wait_for_selector('.addhow');ck('카카오톡 안: 사파리로 열라고 안내','다른 브라우저로 열기' in d.inner_text('.addhow'))
    e=open_(E,PLAYED%5+ua(IPHONE)+"Object.defineProperty(navigator,'standalone',{get:()=>true});");e.click('#gear');ck('이미 앱으로 열었으면 단추도 알림도 없음',not e.is_visible('#stAdd') and not e.is_visible('#news'))
    ck('자바스크립트 오류 없음',not E.errs,E.errs[:3])
print('실패',bad);sys.exit(bad>0)
