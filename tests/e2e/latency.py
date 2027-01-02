# 연결 품질 재기: 방 입장, 왕복 지연, 배달 반영, 새로고침 복구. latency.py [횟수] [이름 일부]
# 이 컴퓨터 안의 서버로 잰다. '늦은 망'은 데이터 채널과 중계에 정해진 지연·흔들림·손실을 넣어 흉내 낸 것이라 실제 통신망과는 다르다
import sys,time,os,json
from harness import Env,leave
from resume import ok,U
N=int(sys.argv[1]) if len(sys.argv)>1 else 10;ONLY=sys.argv[2] if len(sys.argv)>2 else ''
SIM="""(()=>{const D=%d,J=%d,L=%g;const s=RTCDataChannel.prototype.send;let last=new WeakMap();RTCDataChannel.prototype.send=function(x){const n=performance.now(),t=Math.max(last.get(this)||0,n+D+Math.random()*J+(Math.random()<L?150+2*D:0));last.set(this,t);setTimeout(()=>{try{s.call(this,x)}catch{}},t-n)}})();"""
CASES=[('직접 연결(지연 없음)',dict(),0,0),('직접 연결, 편도 25ms±10',dict(init=SIM%(25,10,0)),0,0),('직접 연결, 편도 60ms±40·손실 3%',dict(init=SIM%(60,40,.03)),0,0),('중계(지연 없음)',dict(block_rtc=True),0,0),('중계, 한 번에 60ms±30',dict(block_rtc=True),60,30)]
def pct(a,q):a=sorted(a);return a[min(len(a)-1,int(len(a)*q))]
def line(n,a):print(f"  {n}: 중앙 {pct(a,.5):.0f} · 평균 {sum(a)/len(a):.0f} · 95% {pct(a,.95):.0f} · {f'99% {pct(a,.99):.0f} · ' if len(a)>=100 else ''}최대 {max(a):.0f}ms (n={len(a)})",flush=True)
for name,k,d,j in CASES:
    if ONLY and ONLY not in name:continue
    os.environ['RELAY_DELAY']=str(d);os.environ['RELAY_JITTER']=str(j);join=[];rtt=[];dl=[];rec=[];hrec=[];fail=0;bad=0;size=[]
    with Env() as E:
        for i in range(N):
            try:
                A=E.page(h=700,**k);A.goto(U);A.click('#mOnline');A.click('#mk');A.wait_for_selector('#inv:enabled');l=A.inner_text('#link');B=E.page(h=700,**k);t=time.time();B.goto(l);B.wait_for_selector('#wRdy:visible',timeout=30000);join.append((time.time()-t)*1000)
                A.click('#wGs [data-g=pang]');B.click('#wRdy');A.wait_for_selector('#wGo:enabled');A.click('#wGo');ok(A);ok(B);B.evaluate("game.me.cool=1e9;0");A.evaluate("game.me.cool=1e9;0")
                for r in range(4):
                    # 두 탭의 시계는 같은 컴퓨터라 같다
                    x=A.evaluate("(()=>{game.me.items=[10];game.me.coolOf={};const f=game.me.add(0,60+Math.random()*240,480);f.age=3;game.me.beginSkill(0);const n=Date.now();game.me.pickFor('me',f);return n})()");n=r+1
                    y=B.evaluate("new Promise(res=>{const s=game.me.seen.size;const go=()=>{const v=[...game.me.seen.keys()].length;if(v>=%d)res(Date.now());else setTimeout(go,4)};go()})"%n);dl.append(y-x);B.wait_for_timeout(300)
                A.wait_for_timeout(1500);rtt+=A.evaluate("peerLink.samples.get(match.guest)||[]");size.append(A.evaluate("JSON.stringify(peerLink.mine).length"))
                t=time.time();B.reload();ok(B,60);rec.append((time.time()-t)*1000);ok(A,30);t=time.time();A.reload();ok(A,60);hrec.append((time.time()-t)*1000);ok(B,30)
                A.wait_for_timeout(400);bad+=A.evaluate("game.me.out.size")!=0 or B.evaluate("new Set([...game.me.seen.values()].map(q=>q.id)).size")!=4
            except Exception as e:fail+=1;print('  실패',str(e).split('\n')[0][:120])
            for c in list(E.b.contexts):c.close()
        print(name,f'· 경기 {N}번, 실패 {fail}, 배달 어긋남 {bad}, 상태 크기 {sum(size)//max(1,len(size))}글자, 오류 {len(E.errs)}');[line(*q) for q in(('방 입장',join),('왕복 지연',rtt),('배달이 상대에게 반영',dl),('친구 새로고침 복구(2초 카운트다운 포함)',rec),('방장 새로고침 복구(2초 카운트다운 포함)',hrec)) if q[1]]
