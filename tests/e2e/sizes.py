# 실제 폰 화면 크기마다 대전 화면의 자리를 잰다: 줄다리기 밧줄과 친구가 보이는지, 서로 겹치지 않는지, 아래가 잘리지 않는지
import sys,os
from harness import Env
OUT=os.environ.get('SHOTS','/tmp/s/');os.makedirs(OUT,exist_ok=True);bad=0
def ck(name,ok,d=''):
    global bad;bad+=not ok;print('통과' if ok else '실패','|',name,'|',d if d!='' or ok else '',flush=True)
# 너비, 높이, 아래 안전 영역. 앱으로 열었을 때와 브라우저 주소창이 있을 때를 섞었다
SIZES=[(390,844,0),(390,797,34),(393,805,34),(402,812,34),(430,873,34),(440,894,34),(375,765,34),(375,647,0),(390,664,0),(360,740,0),(360,640,0),(360,616,0),(412,785,0),(412,750,0),(384,700,0),(320,548,0)]
BOX="e=>{const b=(typeof e==='string'?$(e):e).getBoundingClientRect();return {t:b.top,b:b.bottom,l:b.left,r:b.right,w:b.width,h:b.height}}"
JS="""()=>{const r=%s,p=[],c=r('c1'),t=r('t1'),hud=Math.max(r('mine').b,r('opp').b),H=innerHeight-%d;
 if($('rope').hidden)p.push('밧줄이 안 보임');
 for(const i of['pe0','pe1']){const q=r(i);if($(i).hidden||q.w<30)p.push(i+' 안 보임 '+Math.round(q.w));else{if(q.t+q.h*.1<hud-2)p.push(i+' 점수판과 겹침 '+Math.round(hud-q.t-q.h*.1));if(q.b>c.t+q.h*.4)p.push(i+' 판을 가림')}}
 const x=r('ropeTxt');if(x.t<hud-3)p.push('글이 점수판과 겹침 '+Math.round(hud-x.t));if(x.b>c.t+6)p.push('글이 판과 겹침 '+Math.round(x.b-c.t));if(x.l<0||x.r>innerWidth)p.push('글이 화면 밖');
 if(c.b>t.t+1)p.push('판이 단추와 겹침');if(t.b>H+1)p.push('단추가 화면 밖 '+Math.round(t.b-H));if(c.l<0||c.r>innerWidth)p.push('판이 화면 밖');
 for(const b of $('t1').querySelectorAll('button:not(.sp):not(.emo)')){const s=b.querySelector('span');if(s&&(s.offsetWidth<8||s.offsetWidth>b.clientWidth))p.push('아이템 이름 '+s.textContent+' '+s.offsetWidth+'/'+b.clientWidth)}
 return p.concat(['판 '+Math.round(c.w)+'x'+Math.round(c.h)])}"""
with Env() as E:
    for w,h,sb in SIZES:
        q=E.page(w=w,h=h,init="localStorage.setItem('fp-rule','\"pang\"');");q.context.new_cdp_session(q).send('Emulation.setSafeAreaInsetsOverride',{'insets':{'bottom':sb}});q.goto('http://localhost:8123/');out=[]
        for rule,items in(('pang',[10,11,14]),('classic',[5,7,2]),('pang',[13,12,8])):
            q.evaluate("([r,it])=>{startGame('ai',{names:['나','보통'],rule:r,lv:LEVELS[1],chars:[1,4]});game.me.items=it;game.me.score=340;game.op.score=120}",[rule,items]);q.wait_for_function('game&&game.live',timeout=20000);q.wait_for_timeout(450)
            for s in(340,120,-60):
                q.evaluate("s=>{game.me.score=s+120}",s);q.wait_for_timeout(250);got=q.evaluate(JS%(BOX,sb));size=got.pop();out+=[x for x in got if x not in out]
        ck(f'{w}x{h}: 밧줄, 친구, 글, 단추 자리',not out,out or size)
        # 협동 두 가지: 마음 단추가 판과 친구를 가리지 않고, 판이 화면 안에 있다
        for kind in('coop','help'):
            q.evaluate("k=>{startCoop(k,'ai',{mission:'melon'})}",kind);q.wait_for_function('game&&game.live',timeout=20000);q.wait_for_timeout(350)
            out=q.evaluate("()=>{const r=%s,h=r('coEmo'),c=r('c1'),p=[],hit=(a,b)=>a.l<b.r-1&&b.l<a.r-1&&a.t<b.b-1&&b.t<a.b-1;if(h.w<44||h.h<44)p.push('단추가 작음');if(hit(h,c))p.push('단추가 판을 가림');if(!$('pe1').hidden&&hit(h,r('pe1')))p.push('단추가 친구를 가림');if(c.b>innerHeight-%d+1)p.push('판이 화면 밖');if(r('coTop').b>c.t+1)p.push('띠가 판과 겹침');return p}"%(BOX,sb));ck(f'{w}x{h}: '+('함께 만들기' if kind=='coop' else '서로 돕기'),not out,out)
        q.evaluate("startGame('local',{names:['나','친구'],rule:'classic',chars:[1,4]});game.me.score=340;game.op.score=120");q.wait_for_function('game&&game.live',timeout=20000);q.wait_for_timeout(400)
        out=q.evaluate("()=>{const r=%s,a=r('c1'),b=r('c2'),p=[];if(b.b>a.t)p.push('두 판이 겹침');if(b.t<0||r('t2').t<0)p.push('위 판이 화면 밖');if(r('t1').b>innerHeight-%d+1)p.push('아래 단추가 화면 밖');if(game.me.tugBar==null)p.push('밧줄 없음');return p}"%(BOX,sb));ck(f'{w}x{h}: 한 폰 대전',not out,out)
        q.context.close()
    # 크기에 따라 배경이 맨 아랫줄을 다 덮지 못해, 과일 그림자가 쌓여 검은 줄이 되던 것
    ROW="(()=>{const c=$('c1'),d=c.getContext('2d').getImageData(0,c.height-1,c.width,1).data;let m=0;for(let i=0;i<d.length;i+=4)m=Math.max(m,d[i+3]/255*(1-(d[i]*.3+d[i+1]*.6+d[i+2]*.1)/255));return +m.toFixed(2)})()";dark=[]
    for w,h,s in((600,900,1),(390,797,3),(412,785,2.625),(768,1024,1)):
        q=E.page(w=w,h=h,scale=s);q.goto('http://localhost:8123/');q.evaluate("startGame('solo',{names:['나','최고 기록'],seed:7});0");q.wait_for_function("game.live",timeout=20000);q.evaluate("for(const [l,x] of [[5,58],[3,122],[4,180],[3,236],[5,300]])game.me.add(l,x,500-RADIUS[l]);0");q.wait_for_timeout(1800);dark.append(q.evaluate(ROW));q.context.close()
    ck('판 맨 아래에 검은 줄이 생기지 않음',max(dark)<.85,dark)
    ck('자바스크립트 오류 없음',not E.errs,E.errs[:3])
print('실패',bad);sys.exit(bad>0)
