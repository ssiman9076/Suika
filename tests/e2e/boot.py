# 켜기 시험: 어떤 저장 상태에서도 게임이 켜져야 한다. v25~v26에서 레벨 보상 스킨을 고르면 다음부터 켜지지 않던 오류가 있었다
import json,os,sys
from harness import Env
bad=0
def ck(n,ok,d=''):
    global bad;bad+=not ok;print('통과' if ok else '실패','|',n,'|',d,flush=True)
# 실제로 멈췄던 기록과 같은 모양(닉네임만 바꿈)
REAL={'suika-prog':{'games':3,'wins':0,'merges':297,'melons':1,'made':[0,16,29,59,67,69,33,15,7,1,1],'ach':{'c5':1,'c8':1,'first':1,'melon':1,'suika':1},'q':{'2027-01-01':{'combo':1,'daily':1,'merge':100}},'qd':4,'seen':{'0':1,'6':1},'skin':5,'theme':'auto','combo':8,'daily':{'2027-01-01':1898},'days':1,'lastDay':'2027-01-01'},
 'fp-coop':{'v':1,'stars':1,'claimed':['aawvxq-mycqzc1s'],'at':{'gold':1798793230213},'rec':{'top':10,'melon|easy':1}},'fp-rule':'pang','suika-rnd':False,'suika-tut':True}
KEYS=['fp-solo','fp-coop','fp-coop-lv','fp-data','fp-dex','fp-face','fp-old','fp-omok','fp-omok-theme','fp-rule','fp-vol','suika-best','suika-bgm','suika-ch','suika-mute','suika-opt','suika-play','suika-prog','suika-rec','suika-rnd','suika-room','suika-sfx','suika-tut','fp-err','fp-cloud','fp-learn','suika-device','suika-nick']
JUNK=['null','{}','[]','5','-1','"x"','{bad','{"a":null}','[null]','true']
PROG={'skin':[-1,99,'5',None,{}],'theme':[5,'없는배경',None,{}],'ach':[None,[],5,'x'],'made':[None,{},5,[None]],'daily':[None,5,[]],'q':[None,5,[],{'x':5}],'seen':[None,5,[]],'games':[None,'3',-5,1e300],'qd':['x',-3,None],'streak':['x',None],'lastDay':[5,None],'ch':[None,5,{'0':None}]}
with Env() as E:
    q=E.page(h=844);U='http://localhost:8123/';q.goto(U);q.wait_for_function('window.gameReady');ids=q.evaluate("Object.keys(THEMES)");skins=q.evaluate('SKINS.length')
    def boot(store,raw=False):
        q.evaluate("s=>{localStorage.clear();localStorage.setItem('suika-tut','true');for(const k in s)localStorage.setItem(k,s[k])}",{k:v if raw else json.dumps(v) for k,v in store.items()})
        E.errs.clear();q.reload();q.wait_for_timeout(60)
        try:q.wait_for_function("window.gameReady||!document.getElementById('fatal').hidden",timeout=8000)
        except Exception:pass
        return q.evaluate("!!window.gameReady&&document.getElementById('fatal').hidden&&document.getElementById('mOnline').offsetHeight>0") and not E.errs
    def many(name,cases,raw=False):
        no=[]
        for label,s in cases:
            if not boot(s,raw):no.append((label,E.errs[:1]))
        ck(f'{name} {len(cases)}가지',not no,no[:6])
    ck('실제로 멈췄던 기록',boot(REAL),E.errs[:1]);ck('고른 스킨도 그대로',q.evaluate('prog.skin')==5,q.evaluate('prog.skin'))
    many('스킨과 레벨',[((i,g),{'suika-prog':{**REAL['suika-prog'],'skin':i,'games':g}}) for i in range(skins) for g in (0,3,5000)])
    many('배경과 레벨',[((t,g),{'suika-prog':{**REAL['suika-prog'],'theme':t,'games':g}}) for t in ids+['auto'] for g in (0,3,5000)])
    many('기록 속 값이 이상할 때',[((k,v),{'suika-prog':{**REAL['suika-prog'],k:v}}) for k,l in PROG.items() for v in l])
    many('저장 열쇠마다 이상한 값',[((k,v),{k:v}) for k in KEYS for v in JUNK],True)
    # 아직 레벨이 안 되는 스킨은 벗겨져야 한다
    # 나머지 칸이 비어 있으면 기록이 깨진 것으로 보고 오늘 사본에서 되살리므로(keep.js) 온전한 기록으로 본다
    boot({'suika-prog':{**REAL['suika-prog'],'skin':9,'theme':'candy'}});ck('레벨이 모자라면 기본으로',q.evaluate('[prog.skin,prog.theme]')==[0,'auto'],q.evaluate('[prog.skin,prog.theme]'))
sys.exit(bad>0)
