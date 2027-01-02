# 온라인 마구 시험: 여러 대가 아무 때나 시작하고, 새로고침하고, 꺼지고, 끊기고, 나갔다 들어온다.
# 몇 걸음마다 가만히 두면 모두의 생각이 같아져야 한다(방장 하나, 같은 명단, 같은 판, 눌리지 않는 결과 화면 없음).
# 사용: fuzz.py [씨앗] [걸음 수] [기기 수]. 같은 씨앗이면 같은 순서로 누른다
import json,os,random,sys,time
from harness import Env
SEED=int(sys.argv[1]) if len(sys.argv)>1 else 1;STEPS=int(sys.argv[2]) if len(sys.argv)>2 else 60;N=int(sys.argv[3]) if len(sys.argv)>3 else 3
R=random.Random(SEED);U='http://localhost:8123/'
OWN="window.OWN_RELAY={url:'http://127.0.0.1:8885',anonKey:'sb_publishable_t'};";NO_MQ="Object.defineProperty(window,'RELAY_URL',{get:()=>'ws://127.0.0.1:1',set(){}});"
# 한동안 아무 말도 오가지 않게 한다(지하철, 화면 잠금)
CUT="(()=>{const g=peerLink.got,p=peerLink.presence;if(peerLink.__cut)return;peerLink.__cut=1;peerLink.got=()=>{};peerLink.presence=function(x){for(const k in x)x[k]===null?delete this.mine[k]:this.mine[k]=x[k]};const L=[...peerLink.conns].filter(c=>c.put).map(c=>[c,c.put]);for(const[c]of L)c.put=()=>{};setTimeout(()=>{peerLink.got=g;peerLink.presence=p;peerLink.__cut=0;for(const[c,f]of L)c.put=f},%d)})()"
ST="""(()=>{const g=game,m=mini,x=g||m,q=(i)=>document.getElementById(i),on=(e)=>!!e&&!e.closest('[hidden]')&&!e.disabled;return{
v:view,h:!!match.host,id:peerLink.id||'',to:match.to,inn:!!match.in,code:match.host?(peerLink.code||match.code||''):(match.to||'').slice(6),g:[...match.guests],lost:Object.keys(match.lostAt||{}).length,gone:!!match.gone,full:!!match.full,net:!!peerLink.peer,
k:playKind(),r:match.round|0,done:x?!!x.done:null,mode:x?(x.mode==='online'||x.net==='online'?'online':x.mode):null,seats:(match.seats||[]).map(s=>s.id),left:[...(g?.left||m?.left||[])],st:match.to?peerLink.status(match.to):'',hold:!!(x?.holdTo>Date.now()),
end:!q('end').hidden,card:!q('roundBox').hidden,again:on(q('again')),room:on(q('toRoom')),rdy:on(q('wRdy')),amr:!!peerLink.mine.rdy,go:on(q('wGo')),gs:[...document.querySelectorAll('#wGs button:not([disabled])')].map(b=>b.dataset.g),turn:m&&m.live&&!m.done&&typeof omokMine==='function'?omokMine():-1,
sub:view==='wait'?q('wTitle').textContent+' / '+q('wSub').textContent:view==='lobby'?q('lState').textContent:q('eT').textContent+' / '+q('eS').textContent,fatal:!q('fatal').hidden}})()"""
bad=0
class Dev:
    def __init__(s,E,i):
        s.i=i;s.net=R.choice(['direct','direct','mqtt','own']);s.skew=R.choice([0,0,0,-40000,70000]);s.away=0
        s.P=E.page(w=360,h=640,block_rtc=s.net!='direct',init=OWN+(NO_MQ if s.net=='own' else '')+(f"{{const d=Date.now;Date.now=()=>d()+({s.skew})}}" if s.skew else '')+f"try{{localStorage.setItem('suika-nick','기기{i}')}}catch{{}};")
        s.P.goto(U);s.P.wait_for_function('window.gameReady')
    def st(s):
        try:return s.P.evaluate(ST)
        except Exception as e:return {'v':'?','err':str(e)[:80],'h':False,'to':None,'net':False,'k':None}
    def js(s,c):
        try:s.P.evaluate(c);return True
        except Exception:return False
    def tap(s,q):
        try:s.P.click(q,timeout=900);return True
        except Exception:return False
def inroom(x):return bool(x['h'] or x['to'])
def acts(d,x,code):
    """지금 이 기기가 할 수 있는 일: (이름, 무게, 할 일)"""
    P=d.P;A=[]
    def back(silent,wait):
        if silent:d.js("peerLink.peer=null;0")
        if wait:P.goto('about:blank');time.sleep(wait)
        P.goto(U);P.wait_for_function('window.gameReady',timeout=20000)
    if not inroom(x) and x['v']=='wait':return [('새로고침',1,lambda:back(0,0)),('꺼졌다 켬',1,lambda:back(1,0)),('기다리기',3,lambda:0),('그만두기',1,lambda:d.tap('#wBack'))] # 아직 연결하는 중
    if not inroom(x):
        if code:A.append(('들어가기',6,lambda:d.js(f"enter('{code}');0")))
        else:A.append(('방 만들기',6,lambda:d.js("hostRoom();0")))
        A.append(('새로고침',1,lambda:back(0,0)));return A
    A+=[('새로고침',2,lambda:back(0,0)),('꺼졌다 켬',1.5,lambda:back(1,0)),('나갔다 3초 뒤',1,lambda:back(0,3)),('꺼졌다 9초 뒤',.7,lambda:back(1,9)),('2초 끊김',1,lambda:d.js(CUT%2000)),('9초 끊김',.8,lambda:d.js(CUT%9000))]
    if x['v']=='wait':
        A.append(('방 나가기',.5,lambda:d.tap('#wBack')))
        if x['h']:
            if x['gs']:g=R.choice(x['gs']);A.append(('놀이 '+g,2,lambda:d.tap(f'#wGs [data-g={g}]')))
            if x['go']:A.append(('시작',9,lambda:d.tap('#wGo')))
        elif x['rdy']:A.append(('준비' if not x['amr'] else '준비 취소',7 if not x['amr'] else .6,lambda:d.tap('#wRdy')))
    elif x['k']:
        A+=[('나가기',.5,lambda:(d.tap('#quit:visible, #mQuit:visible'),d.tap('#askY'))),('떨어뜨리기',3,lambda:d.js("(()=>{const m=game?.me;if(m&&game.live&&!game.done&&!game.co){m.aim(60+Math.random()*250);m.drop()}})()"))]
        if x['k'] in('battle','party'):A+=[('내가 짐',3,lambda:d.js("game.me.dead=true;0")),('공격',1,lambda:d.js("game.me.onAtk(2);0"))]
        if x['k']=='coop':A.append(('시간 거의 끝',2,lambda:d.js("game.co.time=Math.min(game.co.time,2);0")))
        if x['k']=='omok' and x['turn']>=0:A.append(('두기',6,lambda:d.js("(()=>{const e=[];for(let i=0;i<169;i++)if(!mini.log.some(l=>(Array.isArray(l)?l[0]:l)===i))e.push(i);omokPut(e[Math.random()*e.length|0],mini.my)})()")))
    elif x['end']:
        if x['again']:A.append(('한 판 더',6,lambda:d.tap('#again')))
        if x['room']:A.append(('대기실로',3,lambda:d.tap('#toRoom')))
        A.append(('결과에서 나가기',.7,lambda:d.tap('#leave')))
    return A
def check(S):
    """모두의 생각이 같은지. 다르면 까닭"""
    for i,x in enumerate(S):
        if x.get('err') or x.get('fatal'):return f'{i}번 화면이 멈춤 {x.get("err","")}'
        if x['full'] and x['v']=='wait':return f'{i}번이 꽉 찬 방 앞에서 기다림'
        if x['v']=='wait' and not inroom(x):return f'{i}번이 아직 연결하는 중'
        if x['v'] in('game','mplay') and x['done'] and not x['end'] and not x['card']:return f'{i}번이 끝난 판에 갇힘'
        if x['card']:return f'{i}번이 라운드 결과를 보는 중'
    rooms={}
    for i,x in enumerate(S):
        if inroom(x):rooms.setdefault(x['code'],[]).append(i)
    for c,ids in rooms.items():
        H=[i for i in ids if S[i]['h']];G=[i for i in ids if not S[i]['h']]
        if len(H)!=1:return f'방 {c}: 방장이 {len(H)}명'
        h=S[H[0]]
        for i in G:
            x=S[i]
            if not x['inn'] or x['gone'] or x['st']=='lost':return f'{i}번이 방장과 이어지지 않음(들어감 {x["inn"]}, 끊김 {x["gone"]}, {x["st"]})'
        if sorted(h['g'])!=sorted(S[i]['id'] for i in G):return f'방 {c}: 명단이 다름 {len(h["g"])}명 / 실제 {len(G)}명'
        if h['lost']:return f'방 {c}: 끊긴 사람을 기다리는 중'
        for i in ids:
            x=S[i]
            if x['hold']:return f'{i}번 판이 멈춰 있음'
            if x['k'] and x['r']!=h['r']:return f'{i}번의 판 번호가 다름 {x["r"]}/{h["r"]}'
            if x['id'] in h['seats'] and x['id'] not in h['left'] and bool(x['k'])!=bool(h['k']) and not(x['done'] or h['done']):return f'{i}번만 판 {x["k"]} / 방장 {h["k"]}'
            if x['k'] and not h['k'] and not h['done']:return f'{i}번만 판에 있음 {x["k"]}'
            if x['end'] and x['done'] and x['mode']=='online' and len(ids)>1 and not x['room'] and not x['again']:return f'{i}번 결과 화면에서 누를 것이 없음'
    return ''
with Env() as E:
    D=[Dev(E,i) for i in range(N)];log=[];code='';seen=0;print('기기',[(d.net,d.skew) for d in D],flush=True);t0=time.time();slow=0
    for s in range(1,STEPS+1):
        S=[d.st() for d in D];code=next((x['code'] for x in S if x['h'] and x['code']),code if any(inroom(x) for x in S) else '');d=R.choice(D);x=S[d.i];L=acts(d,x,code)
        if L:
            n,_,f=R.choices(L,[a[1] for a in L])[0];log.append(f'{s}:{d.i}번 {n}({x["v"]}{"/"+x["k"] if x["k"] else ""}{"*" if x["h"] else ""})')
            try:f()
            except Exception as e:log.append('  !'+str(e)[:80].replace('\n',' '))
        time.sleep(R.choice([.05,.2,.5,1,1.8]))
        while len(E.errs)>seen:bad+=1;print('오류',s,E.errs[seen][:240],'|',' > '.join(log[-6:]),flush=True);seen+=1
        if s%8 and s<STEPS:continue
        t=time.time();why='?';hist=[]
        # 1대1은 상대를 1분까지 기다린다. 그보다 오래 어긋나 있으면 잘못이다
        while time.time()-t<80:
            S=[q.st() for q in D];why=check(S)
            if why and(not hist or hist[-1][1]!=why):hist.append((round(time.time()-t),why))
            if not why:break
            time.sleep(.4)
        slow=max(slow,time.time()-t)
        if why:
            bad+=1;print('어긋남',s,why,'|',' > '.join(log[-16:]),flush=True)
            for i,x in enumerate(S):print('   ',i,D[i].net,json.dumps({k:v for k,v in x.items() if k not in('gs','rdy','go','turn','amr')},ensure_ascii=False)[:520],flush=True)
            for q in D:q.js("leaveRoom();showScreen('home');0")
            code=''
        else:
            if time.time()-t>12:print(f'느림 {s}: {time.time()-t:.0f}초',hist,'|',' > '.join(log[-10:]),flush=True)
            log.append(f'[{time.time()-t:.0f}초 뒤 맞음]')
    if os.environ.get('LOG'):print(' > '.join(log))
    print(('통과' if not bad else '실패'),f'| 씨앗 {SEED}: {STEPS}걸음, 기기 {N}대, 어긋남과 오류 {bad}, 맞는 데 가장 오래 {slow:.0f}초, 모두 {time.time()-t0:.0f}초',flush=True)
sys.exit(bad>0)
