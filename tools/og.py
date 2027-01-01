# 링크 미리보기 그림(1200x630)을 게임의 그림으로 만든다
import sys;sys.path.insert(0,__import__('os').path.join(__import__('os').path.dirname(__import__('os').path.abspath(__file__)),'../tests/e2e'))
from harness import Env
JS=r"""()=>{
 document.querySelectorAll('.toast,.notice').forEach(e=>e.remove());
 const o=document.createElement('div');o.id='og';o.style.cssText='position:fixed;inset:0;z-index:99;overflow:hidden';
 const sc=document.createElement('canvas');sc.width=2400;sc.height=1260;sc.style.cssText='position:absolute;inset:0;width:1200px;height:630px';o.append(sc);
 const g=sc.getContext('2d');g.scale(2,2);
 const P=SCENE.orchard,K=landKit(g,1200,630,P);g.lineCap=g.lineJoin='round';
 paintFar(K,1200,630,P,400,false,[150,80,40,420]);
 const w1=K.wave(430,12,6,.4),w2=K.wave(480,14,5,2.4),w3=K.wave(545,10,4,5);
 K.land(w1,K.grad(410,520,P.hill[0],P.hill[1]),'#ffffff60',4);for(const x of[60,150,240,960,1050,1140])K.tree(x,w1(x)+4,.95);
 K.land(w2,K.grad(460,580,P.hill[1],P.hill[2]),'#ffffff50',4);
 K.land(w3,K.grad(530,630,P.grass[0],P.grass[1]),'#ffffff50',5);
 // 빛살
 g.save();g.globalAlpha=.16;g.fillStyle='#fff';for(let i=0;i<9;i++){const a=-Math.PI*.95+i*.235;g.beginPath();g.moveTo(600,470);g.lineTo(600+Math.cos(a)*1300,470+Math.sin(a)*1300);g.lineTo(600+Math.cos(a+.1)*1300,470+Math.sin(a+.1)*1300);g.fill()}g.restore();
 const put=(draw,x,y,s,rot=0,z=1)=>{const c=document.createElement('canvas');c.style.cssText=`position:absolute;left:${x-s/2}px;top:${y-s/2}px;width:${s}px;height:${s}px;z-index:${z};transform:rotate(${rot}deg);filter:drop-shadow(0 10px 10px #3a5a2a40)`;o.append(c);document.body.contains(o)||document.body.append(o);draw(c);return c};
 document.body.append(o);
 // 밧줄
 const r=document.createElement('div');r.style.cssText='position:absolute;left:300px;width:600px;top:452px;height:22px;border-radius:12px;z-index:2;background:repeating-linear-gradient(115deg,#d9a05f 0 16px,#a96d33 16px 25px);box-shadow:0 5px 0 #00000026';o.append(r);
 const f=document.createElement('div');f.style.cssText='position:absolute;left:576px;top:424px;width:48px;height:86px;z-index:3;background:linear-gradient(#ff5a70,#e42950);clip-path:polygon(0 0,100% 0,100% 100%,50% 76%,0 100%)';o.append(f);
 put(c=>drawChar(c,1,1),262,430,330,-7,4);put(c=>drawChar(c,4,2),938,430,330,7,4);
 put(c=>drawChar(c,0,1),92,522,170,-5,3);put(c=>drawChar(c,3,1),1110,522,170,5,3);
 for(const[l,x,y,s,m]of[[0,418,560,74,1],[2,488,572,88,0],[1,772,566,84,1],[0,706,580,64,1]])put(c=>drawIcon(c,l,{m}),x,y,s,0,3);
 const L=document.querySelector('.logo').cloneNode(true);L.style.cssText='position:absolute;left:0;right:0;top:44px;margin:0;z-index:5;font-size:150px;line-height:1.1;text-align:center;display:block';o.append(L);
 const t=document.createElement('div');t.textContent='링크만 누르면 바로 친구와 한 판!';t.style.cssText='position:absolute;left:50%;top:248px;transform:translateX(-50%);z-index:5;white-space:nowrap;font:400 44px/1.3 Jua;color:#5a3320;background:#fffdf6;border-radius:40px;padding:10px 38px;box-shadow:0 6px 0 #00000018';o.append(t);
}"""
with Env() as E:
    q=E.page(w=1200,h=630,scale=1);q.goto('http://localhost:8123/');q.wait_for_function('window.gameReady');q.wait_for_timeout(900);q.evaluate("prog.skin=0;applySkin(0);0");q.evaluate(JS);q.wait_for_timeout(600);q.screenshot(path=(sys.argv[1] if len(sys.argv)>1 else 'og.png'))
    print(E.errs[:3],q.evaluate("getComputedStyle(document.querySelector('#og .logo i')).fontSize"))
