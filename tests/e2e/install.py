# 홈 화면에 추가: 안드로이드(바로 물어보기), 아이폰(방법 안내), 다른 앱 안, 이미 앱으로 연 경우
import sys,os,json
from urllib.parse import unquote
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
    # 카카오톡 같은 앱 안: 단추 하나로 사파리나 크롬에서 다시 열고, 하던 기록을 들고 간다
    GONE="window.outGo=(u)=>{window.__went=u};0";d=open_(E,PLAYED%5+ua(IPHONE+' KAKAOTALK 10.0'));d.evaluate(GONE);d.click('#newsGo');d.wait_for_selector('.addhow');ck('카카오톡 안: 사파리로 열기 단추',d.inner_text('.addhow .go')=='사파리로 열기' and '하던 기록도 함께' in d.inner_text('.addhow'));d.wait_for_timeout(300);d.screenshot(path=OUT+'i4.png');d.click('.addhow .go');d.wait_for_function('window.__went');went=d.evaluate('__went');to=unquote(went.split('url=')[1]) if 'url=' in went else '';ck('카카오톡이 정한 주소로 내보냄',went.startswith('kakaotalk://web/openExternal?url=') and to.startswith(U+'?go=add#save=FPSAVE1.'),f'{went[:60]}… {len(went)}글자')
    d.wait_for_selector('.notice');ck('안 열리면 손으로 여는 방법을 알려 줌','공유 단추' in d.inner_text('.notice'),d.inner_text('.notice b'))
    s=E.page(w=390,h=797,scale=2,init=ua(IPHONE));s.goto(to);s.wait_for_selector('.notice .row2');ck('사파리에서: 하던 기록을 가져올지 물음','5판' in s.inner_text('.notice') and s.evaluate("prog.games")==0 and '#' not in s.url,s.inner_text('.notice p'));s.wait_for_timeout(300);s.screenshot(path=OUT+'i5.png');s.click('.notice .go');s.wait_for_selector('.addhow');ck('가져온 다음 홈 화면에 추가하는 순서가 나옴',s.evaluate("prog.games")==5 and '공유 단추' in s.inner_text('.addhow'),s.evaluate("prog.games"));ck('닉네임도 함께 옴',s.evaluate("myNick()")==d.evaluate("myNick()")==s.evaluate("localStorage.getItem('suika-nick')"),[s.evaluate("myNick()"),d.evaluate("myNick()")]);s.click('.addhow .go')
    s.goto('about:blank');s.goto(to);s.wait_for_selector('.notice .row2');s.click('.notice .go');s.wait_for_timeout(500);ck('두 번 가져와도 두 번 세지 않음',s.evaluate("prog.games")==5);s.goto('about:blank');s.goto(U+'#save=FPSAVE1.z.AAAA.zzz');s.wait_for_function('window.gameReady');s.wait_for_timeout(900);ck('깨진 기록이면 묻지 않고 그냥 열림',s.evaluate("view=='home'&&!document.querySelector('.notice')&&prog.games===5"))
    for name,u,want in(('안드로이드 네이버','Mozilla/5.0 (Linux; Android 16; SM-S938N) AppleWebKit/537.36 Chrome/140.0 Mobile NAVER(inapp; search; 2000; 12.0)',('intent://localhost:8123/?go=add#save=','#Intent;scheme=https;package=com.android.chrome;end','크롬으로 열기')),('아이폰 라인',IPHONE+' Line/15.0',(U+'?go=add&openExternalBrowser=1#save=','','사파리로 열기'))):
        n=open_(E,PLAYED%5+ua(u));n.evaluate(GONE);n.click('#newsGo');n.wait_for_selector('.addhow');t=n.inner_text('.addhow .go');n.click('.addhow .go');n.wait_for_function('window.__went');w=n.evaluate('__went');ck(name+': 밖에서 여는 주소',t==want[2] and w.startswith(want[0]) and w.endswith(want[1]),w[:52]+'…'+w[-60:])
    g=open_(E,PLAYED%5+ua(IPHONE+' Instagram 300'));g.click('#newsGo');g.wait_for_selector('.addhow');ck('방법이 없는 앱: 손으로 여는 순서만','사파리로 열어요' in g.inner_text('.addhow') and g.inner_text('.addhow .go')=='알겠어요')
    e=open_(E,PLAYED%5+ua(IPHONE)+"Object.defineProperty(navigator,'standalone',{get:()=>true});");e.click('#gear');ck('이미 앱으로 열었으면 단추도 알림도 없음',not e.is_visible('#stAdd') and not e.is_visible('#news'))
    # 아이폰은 초대 링크를 누르면 홈 화면 앱이 아니라 사파리로 열린다: 앱에서는 받은 글을 복사해 와서 붙여 넣는다
    h=E.page(h=797);h.goto(U);h.evaluate("hostRoom();navigator.share=async(o)=>{window.__sh=o};0");h.wait_for_selector('#inv:enabled',timeout=20000);h.click('#inv');h.wait_for_function('window.__sh');m=h.evaluate('__sh');c=h.evaluate('peerLink.code');ck('초대 글에 방 코드가 들어 있음',f'(방 코드 {c})' in m['text'] and m['url'].endswith('?room='+c),m['text'])
    for name,text in(('초대 글 전체',m['text']+'\n'+m['url']),('링크만',m['url']),('코드만',' '+c.lower()+' ')):
        p=E.page(h=797,init=ua(IPHONE));p.context.grant_permissions(['clipboard-read','clipboard-write']);p.goto(U);p.wait_for_function('window.gameReady');p.click('#mOnline');p.evaluate("t=>navigator.clipboard.writeText(t)",text);p.click('#pst')
        try:p.wait_for_function('match.in',timeout=20000);ok=True
        except Exception:ok=False
        ck('붙여 넣으면 바로 들어감: '+name,ok,p.inner_text('#lState'));p.context.close();h.wait_for_timeout(300)
    p=E.page(h=797);p.context.grant_permissions(['clipboard-read','clipboard-write']);p.goto(U);p.wait_for_function('window.gameReady');p.click('#mOnline');p.evaluate("navigator.clipboard.writeText('오늘 저녁 뭐 먹지? https://example.com/?a=1')");p.click('#pst');p.wait_for_timeout(300);ck('초대가 아니면 까닭을 알려 줌','방 코드가 없어요' in p.inner_text('#lState') and p.evaluate("view")=='lobby');p.evaluate("t=>{const d=new DataTransfer();d.setData('text/plain',t);document.getElementById('code').dispatchEvent(new ClipboardEvent('paste',{clipboardData:d,bubbles:true,cancelable:true}))}",m['text']);ck('칸에 붙여 넣어도 코드만 남음',p.input_value('#code')==c,p.input_value('#code'));p.screenshot(path=OUT+'i6.png')
    p.set_viewport_size({'width':320,'height':548});p.evaluate("$('pst').scrollIntoView({block:'end'});scrollTo(0,1e5);document.scrollingElement.scrollTop=1e5;0");p.wait_for_timeout(200);top=p.evaluate("$('lState').getBoundingClientRect().bottom");p.click('#pst');p.wait_for_timeout(400);ck('작은 화면에서 맨 위 글이 안 보이면 알림으로',top<8 and p.is_visible('.toast') and '방 코드가 없어요' in p.inner_text('.toast'),top);p.screenshot(path=OUT+'i7.png')
    ck('자바스크립트 오류 없음',not E.errs,E.errs[:3])
print('실패',bad);sys.exit(bad>0)
