# 기록 지키기: 날마다 사본, 깨지거나 사라졌을 때 되살리기, 지난 날로 되돌리기, 글자와 파일로 다른 기기에 옮기기
import sys,os,json
from harness import Env
OUT=os.environ.get('SHOTS','/tmp/s/');os.makedirs(OUT,exist_ok=True);bad=0
def ck(name,ok,d=''):
    global bad;bad+=not ok;print('통과' if ok else '실패','|',name,'|',d if d!='' else '',flush=True)
U='http://localhost:8123/';PROG={'games':63,'wins':21,'losses':10,'merges':5200,'melons':9,'sent':300,'made':[0,900,700,500,400,300,200,120,60,20,9],'ach':{'first':1,'c5':1},'skin':5,'theme':'auto','combo':9,'daily':{},'days':3,'streak':2,'bestStreak':4,'ch':{}}
FIRST="if(!localStorage.zz){localStorage.zz=1;localStorage.setItem('suika-nick','율떵이');localStorage.setItem('suika-prog',%s);localStorage.setItem('suika-best','{\"solo\":2380}')}"%json.dumps(json.dumps(PROG))
def go(q):q.goto(U);q.wait_for_function('window.gameReady')
def until(q,js,sec=9):
    # 약속(Promise)이 참이 될 때까지 기다린다
    for _ in range(sec*5):
        if q.evaluate(js):return True
        q.wait_for_timeout(200)
    return False
def shot(q,n):q.wait_for_timeout(400);q.screenshot(path=OUT+n+'.png')
S="()=>[prog.games,prog.wins,prog.skin,getBest('solo'),myNick()].join()"
with Env() as E:
    a=E.page(h=797,scale=2,init=FIRST);go(a);until(a,"KEEP.list().then(l=>l.length===1)");ck('켜면 오늘 사본이 생김',a.evaluate("KEEP.list().then(l=>KEEP.progOf(l[0].raw).games)")==63);ck('사본에 로그인 열쇠가 없음',not a.evaluate("KEEP.list().then(l=>Object.keys(l[0].raw).some(k=>/auth|token|device/.test(k)))"))
    # 저장이 중간에 깨짐
    a.evaluate("localStorage.setItem('suika-prog','{\"games\":63,\"wi')");a.reload();a.wait_for_function('window.gameReady');a.wait_for_function("prog.games===63",timeout=9000);ck('깨진 기록을 저절로 되살림',a.evaluate(S)=='63,21,5,2380,율떵이',a.evaluate(S));ck('알려 줌',until(a,"[...document.querySelectorAll('.toast')].some(e=>e.textContent.includes('되살렸어요'))",12))
    a.reload();a.wait_for_function('window.gameReady');a.wait_for_timeout(2500);ck('되살린 뒤에는 다시 알리지 않음',a.locator('.toast').count()==0 and a.evaluate('prog.games')==63)
    # 저장이 통째로 사라짐
    a.evaluate("localStorage.clear();localStorage.zz=1;sessionStorage.clear()");a.reload();a.wait_for_function('window.gameReady');a.wait_for_function("prog.games===63",timeout=9000);ck('통째로 사라져도 되살림',a.evaluate(S)=='63,21,5,2380,율떵이',a.evaluate(S));shot(a,'k1')
    # 판을 하면 사본도 새로워짐
    a.evaluate("addGame(OUT.WIN,0)");until(a,"KEEP.list().then(l=>KEEP.progOf(l[0].raw).games===64)");ck('한 판 하면 사본도 새로워짐',True)
    # 지난 날로 되돌리기
    a.evaluate("""()=>new Promise(ok=>{const r=indexedDB.open('fp-keep',1);r.onsuccess=()=>{const t=r.result.transaction('day','readwrite'),s=t.objectStore('day');KEEP.list().then(l=>{const s2=r.result.transaction('day','readwrite').objectStore('day');for(let i=1;i<=8;i++){const raw={...l[0].raw,'suika-prog':JSON.stringify({...JSON.parse(l[0].raw['suika-prog']),games:60-i,wins:20})};s2.put({day:'2026-12-'+(31-i),at:Date.now()-i*864e5,raw})}s2.transaction.oncomplete=()=>{r.result.close();ok()}})}})""")
    a.evaluate("addGame(OUT.LOSS,0)");ck('사본은 7일까지만 남김',until(a,"KEEP.list().then(l=>l.length===7)"))
    a.click('#tbRec');a.click('[data-k=days]');a.wait_for_selector('[data-k=back]');a.locator('#pfKeep').scroll_into_view_if_needed();shot(a,'k2');ck('지난 기록 목록',a.locator('[data-k=back]').count()==7 and '59판' in a.inner_text('#kpBox'),a.inner_text('#kpBox').replace('\n',' ')[:90])
    b=a.locator('[data-k=back]').nth(1);b.click();ck('한 번 더 물어봄',b.inner_text()=='정말요?' and a.evaluate('prog.games')==65);b.click();a.wait_for_function("prog.games===59",timeout=6000);ck('그날로 되돌림',a.evaluate('prog.wins')==20);a.reload();a.wait_for_function('window.gameReady');a.wait_for_timeout(2500);ck('다시 켜도 되돌린 채로',a.evaluate('prog.games')==59)
    # 글자로 옮기기
    a.context.grant_permissions(['clipboard-read','clipboard-write']);a.click('#tbRec');a.click('[data-k=move]');shot(a,'k3');a.click('[data-k=copy]');a.wait_for_function("$('kpMsg').textContent.includes('복사했어요')");code=a.evaluate("navigator.clipboard.readText()");ck('기록을 글자로 복사',code.startswith('FPSAVE1.'),f'{len(code)}글자')
    c=E.page(w=360,h=640,scale=2);go(c);c.evaluate("addGame(OUT.WIN,0);addGame(OUT.WIN,0)");c.click('#tbRec');c.click('[data-k=move]');c.evaluate("navigator.clipboard.readText=()=>Promise.reject(new Error('no'));0");c.click('[data-k=paste]');c.wait_for_selector('#kpText:visible');c.fill('#kpText','엄마 이거 '+code+' 붙여넣어');c.click('[data-k=paste]');c.wait_for_selector('[data-k=yes]');ck('가져오기 전에 누구의 기록인지 보여 줌','율떵이님의 기록' in c.inner_text('#kpBox') and '59판' in c.inner_text('#kpBox'),c.inner_text('#kpBox').replace('\n',' ')[:80]);c.locator('#kpBox').scroll_into_view_if_needed();shot(c,'k4')
    c.click('[data-k=yes]');c.wait_for_function('prog.games===61',timeout=6000);ck('두 기록을 더함',c.evaluate('[prog.wins,getBest("solo"),prog.skin].join()')=='22,2380,5',c.evaluate('[prog.games,prog.wins].join()'))
    for _ in range(2):c.click('[data-k=move]');c.evaluate("$('kpText').value=%s"%json.dumps(code));c.click('[data-k=paste]');c.wait_for_selector('[data-k=yes]');c.click('[data-k=yes]');c.wait_for_timeout(300)
    ck('여러 번 가져와도 두 번 세지 않음',c.evaluate('prog.games')==61);c.click('[data-k=move]');c.evaluate("$('kpText').value=%s"%json.dumps(code[:200]));c.click('[data-k=paste]');c.wait_for_function("$('kpMsg').textContent.includes('잘린')");ck('잘린 글자는 까닭을 알려 줌',c.evaluate('prog.games')==61,c.inner_text('#kpMsg'))
    # 파일로 옮기기
    with a.expect_download() as d:a.click('[data-k=file]')
    f=OUT+'save.txt';d.value.save_as(f);ck('파일로 저장',d.value.suggested_filename.endswith('.txt') and 'FPSAVE1.' in open(f).read(),d.value.suggested_filename);g=E.page(h=797);go(g);g.click('#tbRec');g.click('[data-k=move]')
    with g.expect_file_chooser() as fc:g.click('[data-k=pick]')
    fc.value.set_files(f);g.wait_for_selector('[data-k=yes]');g.click('[data-k=yes]');g.wait_for_function('prog.games===59',timeout=6000);ck('파일에서 가져오기',g.evaluate(S).startswith('59,20,5,2380'),g.evaluate(S))
    # 새로 온 사람에게는 아무 일도 없다
    n=E.page(h=797);go(n);n.wait_for_timeout(2500);ck('새로 온 사람: 알림도 사본도 없음',n.locator('.toast').count()==0 and n.evaluate("KEEP.list().then(l=>l.length)")==0)
    # IndexedDB를 쓸 수 없는 브라우저
    x=E.page(h=797,init=FIRST+"Object.defineProperty(window,'indexedDB',{get(){throw new Error('no')}});");go(x);x.wait_for_timeout(2000);x.click('#tbRec');ck('사본을 못 쓰는 브라우저에서도 게임은 그대로',x.evaluate('prog.games')==63 and x.is_visible('#pfKeep'))
    # 저장이 안 될 때: 알려 주고, 쥐고 있다가 다시 되면 저장한다. 그사이에 꺼져도 다른 저장소에서 가져온다
    FULL="window.__set??=Storage.prototype.setItem;Storage.prototype.setItem=function(k,v){if(this===localStorage)throw new DOMException('x','QuotaExceededError');return __set.call(this,k,v)};0";G="JSON.parse(localStorage.getItem('suika-prog')).games"
    f=E.page(w=390,h=797,scale=2);go(f);f.evaluate("addGame(OUT.WIN,0)");n=f.evaluate(G);f.evaluate(FULL);f.evaluate("addGame(OUT.WIN,0);addGame(OUT.LOSS,0)");f.wait_for_function("[...document.querySelectorAll('.toast')].some(e=>e.innerText.includes('저장하지 못하고')&&e.innerText.includes('저장 공간'))",timeout=12000);ck('저장이 안 되면 알려 줌',True);shot(f,'k9')
    ck('그동안 보이는 기록은 새것',f.evaluate("store.get('suika-prog').games")==n+2 and f.evaluate(G)==n,[f.evaluate("store.get('suika-prog').games"),f.evaluate(G)]);f.click('#tbRec');f.wait_for_timeout(300);ck('기록 탭에 까닭과 마지막으로 저장한 때','저장하지 못하고 있어요(저장 공간 부족)' in f.inner_text('#kpT') and '마지막으로 저장한 때' in f.inner_text('#kpT'),f.inner_text('#kpT'))
    f.evaluate("Storage.prototype.setItem=__set;0");f.wait_for_function(f"{G}=={n+2}",timeout=15000);ck('자리가 생기면 저절로 저장됨',f.evaluate("store.status().left===0&&!store.status().bad"),f.evaluate("JSON.stringify(store.status())"));f.wait_for_timeout(300);ck('다시 저장된다고 바뀜','마지막 저장' in f.inner_text('#kpT'),f.inner_text('#kpT'))
    f.evaluate(FULL);f.evaluate("addGame(OUT.WIN,0);0");f.wait_for_timeout(900);f.reload();f.wait_for_function('window.gameReady');f.wait_for_function(f"{G}=={n+3}&&prog.games=={n+3}",timeout=9000);ck('저장 못 한 채 꺼져도 다음에 켜면 가져옴',True,f.evaluate(G));f.reload();f.wait_for_function('window.gameReady');f.wait_for_timeout(2200);ck('두 번 가져오지 않음',f.evaluate('prog.games')==n+3);f.context.close()
    # 되살리는 도중에 저장이 안 되면 하나도 바꾸지 않고 사본도 그대로 둔다
    g=E.page(w=390,h=797,init="/*day*/");go(g);g.evaluate("addGame(OUT.WIN,0);saveBest('solo',777);KEEP.save(true)");g.wait_for_timeout(400);g.evaluate("localStorage.setItem('suika-best','{깨짐');localStorage.setItem('suika-prog','{깨짐')");g.context.add_init_script("{const o=Storage.prototype.setItem;Storage.prototype.setItem=function(k,v){if(this===localStorage&&k==='fp-tx'&&!sessionStorage.ok)throw new DOMException('x','QuotaExceededError');return o.call(this,k,v)}}");g.reload();g.wait_for_function('window.gameReady');g.wait_for_function("[...document.querySelectorAll('.toast')].some(e=>e.innerText.includes('되살리지 못했어요'))",timeout=9000);ck('되살리지 못하면 까닭을 알리고 사본은 그대로',g.evaluate("KEEP.list().then(a=>JSON.parse(a[0].raw['suika-best']).solo)")==777);g.evaluate("sessionStorage.ok=1;0");g.evaluate("localStorage.setItem('suika-best','{깨짐');localStorage.setItem('suika-prog','{깨짐')");g.reload();g.wait_for_function("getBest('solo')===777",timeout=9000);ck('자리가 생기면 되살아남',g.evaluate('prog.games')>=1);g.context.close()
    ck('자바스크립트 오류 없음',not E.errs,E.errs[:4])
print('실패',bad);sys.exit(bad>0)
