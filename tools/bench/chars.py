# duel.mjs chars 결과 두 조각을 합쳐 표로 보여 준다: python3 chars.py 조각0.json 조각1.json
import json,sys
N=['수박대장','귤폭탄','자두기사','복숭아요정','사과마법사','멜론경비','블루베리닌자','체리셰프']
P=[json.load(open(f)) for f in sys.argv[1:]]
W=[[next((p['W'][a][b] for p in P if p['W'][a][b] is not None),None) for b in range(8)] for a in range(8)]
U=[sum(p['use'][a] for p in P) for a in range(8)];T=sorted(sum((p['ts'] for p in P),[]))
for a in sorted(range(8),key=lambda a:-sum(x for x in W[a] if x is not None)):
    r=[x for x in W[a] if x is not None];print(f"{N[a]:7} {sum(r)/len(r)*100:5.1f}%  한 판 필살기 {U[a]:.1f}회 | "+' '.join(' - ' if x is None else f'{x*100:3.0f}' for x in W[a]))
print('한 판 중간',round(T[len(T)//2]),'초, 하위10%',round(T[len(T)//10]),'상위10%',round(T[len(T)*9//10]))
