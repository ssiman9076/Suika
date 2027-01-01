# 모든 화면의 접근성(WCAG 2 A·AA: 글자 대비, 단추 이름, 역할)을 axe-core로 본다. 밝은 화면과 어두운 화면 둘 다
import sys,os
from harness import Env,ROOT
bad=0
def ck(n,ok,d=''):
    global bad;bad+=not ok;print('통과' if ok else '실패','|',n,'|',d if not ok else '',flush=True)
AXE=open(os.path.join(ROOT,'node_modules/axe-core/axe.min.js')).read()
RUN="axe.run(document,{resultTypes:['violations'],runOnly:['wcag2a','wcag2aa','wcag21a','wcag21aa']}).then(r=>r.violations.map(v=>[v.id,...v.nodes.slice(0,4).map(n=>n.target.join(' ')+' '+(n.any[0]?.data?.contrastRatio??'')+' '+(n.any[0]?.data?.fgColor??'')+' '+(n.any[0]?.data?.bgColor??''))]))"
src=open(os.path.join(ROOT,'tests/e2e/ui.py')).read();i=src.index('SCREENS={');box={};exec(src[i:src.index('\n}',i)+2],box);S=box['SCREENS']
CLEAR="document.querySelectorAll('.gift,.notice,.found,.toast').forEach(e=>e.remove());"
HOME=CLEAR+"$('tut').hidden=true;store.set('suika-tut',true);closeSettings?.();showScreen('home');"
MORE={ # 이름: (할 일, 기다릴 조건)
 '선물 상자':(HOME+"showGift([{kind:'skin',v:10,name:'축제 머리띠',why:'업적 선물이에요'}])",None),
 '기념일 선물':(HOME+"window.specialDay=()=>({...SPECIAL_DAYS[1],year:2027,gap:0});offerDay__()",None),
 '도전장':(HOME+"askDare(DARE.pack({s:5,m:'solo',p:2380,c:3,n:'율떵이',step:1,line:[1,2]}))",None),
 '리그 결과와 경기 흐름':(HOME+"startRival(0);setTimeout(()=>{game.me.score=330;series.wins=[1,0];finishGame(0,'친구 과일판이 가득 찼어요')},5200)","!document.getElementById('end').hidden"),
 '축제 판':(HOME+"startFest()","game?.live"),
 '축제 결과':("game.me.score=900;game.limit=game.t","!document.getElementById('end').hidden"),
 '협동':(HOME+"startCoop('coop','ai',{mission:'melon'})","game?.live"),
 '서로 돕기':(HOME+"startCoop('help','ai',{mission:'melon'})","game?.live"),
 '카오스':(HOME+"startGame('solo',{names:['나','최고'],sub:'chaos',rule:'chaos'})","game?.live"),
 '연구소':(HOME+"startGame('solo',{names:['나','최고'],sub:'lab',rule:'lab'})","game?.live"),
 '오목':(HOME+"startOmok('ai',{seats:[{id:'me',n:'나',c:0},{id:'b0',n:'컴',c:1}],lv:1})","mini?.live"),
 '대기실':(HOME+"hostRoom()","peerLink.code"),
}
with Env() as E:
    for d in(False,True):
        q=E.page(h=797,dark=d,init="/*day*/if(!localStorage.zz){localStorage.zz=1;localStorage.setItem('suika-best',JSON.stringify({'fest-moon':700,'d-new-2027':1,'d-kid-2027':1,solo:2300}));localStorage.setItem('suika-prog',JSON.stringify({games:12,wins:5,merges:400}));localStorage.setItem('fp-lgtry','{\"i\":0,\"n\":2}');localStorage.setItem('fp-festpals','{\"율떵이\":[1,[9,8,7,6,5,4,3,2]]}')};addEventListener('DOMContentLoaded',()=>{window.offerDay__=window.offerDay;window.offerDay=()=>{}})")
        q.emulate_media(reduced_motion='reduce',color_scheme='dark' if d else 'light');q.goto('http://localhost:8123/');q.wait_for_function('window.gameReady');q.wait_for_timeout(900);q.evaluate(AXE+';0');n=0;out=[]
        def ax(name):
            global n
            for v in q.evaluate(RUN):out.append([name,*v])
        for name,js in S.items():q.evaluate("()=>{"+js+"}");q.wait_for_timeout(450);ax(name)
        for name,(js,until) in MORE.items():
            q.evaluate("()=>{"+js+"}");until and q.wait_for_function(until,timeout=20000);q.wait_for_timeout(1300 if until else 700);ax(name)
        for f in('about','privacy'):q.goto(f'http://localhost:8123/{f}.html');q.evaluate(AXE+';0');ax(f)
        ck(f"{'어두운' if d else '밝은'} 화면 {len(S)+len(MORE)+2}개에 접근성 문제 없음",not out,'\n'+'\n'.join(map(str,out)));q.context.close()
    ck('자바스크립트 오류 없음',not E.errs,E.errs[:3])
print('실패',bad);sys.exit(bad>0)
