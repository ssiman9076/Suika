# 스크립트들이 전역을 함께 쓰므로 맨 바깥 이름이 겹치는지 본다: python3 tools/art/globals.py
import re,glob,os,collections
r=os.path.join(os.path.dirname(os.path.abspath(__file__)),'../../');d=collections.defaultdict(set)
for f in glob.glob(r+'js/*.js'):
    s=open(f).read();top=re.findall(r'^(?:async )?(?:function\*?|const|let|class|var) +([A-Za-z_$][\w$]*)',s,re.M)
    for m in re.finditer(r'^(?:const|let) .*?;$',s,re.M|re.S):top+=re.findall(r',(?: *//.*)?\n  ([A-Za-z_$][\w$]*) = ',m[0])
    for n in top:d[n].add(os.path.basename(f))
bad={n:v for n,v in d.items() if len(v)>1};print(bad or 'ok')
