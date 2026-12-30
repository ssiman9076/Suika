# 섞인 소리의 크기를 귀가 아니라 숫자로 잰다: 브라우저의 OfflineAudioContext로 게임의 믹서(buildMixer)를 그대로 돌리고 ffmpeg로 LUFS와 최고점을 잰다.
# 실행: CHROME=/usr/bin/google-chrome python3 tools/music/mix.py   (사람이 들어 본 결과가 아니다)
import subprocess,sys,os,time,base64,re
ROOT=os.path.abspath(os.path.join(os.path.dirname(os.path.abspath(__file__)),'../..'));sys.path.insert(0,ROOT+'/tests/e2e')
from harness import lib,font
from playwright.sync_api import sync_playwright
JS=r"""async([kind,vol])=>{
  const SR=44100,SEC=20,ctx=new OfflineAudioContext(2,SR*SEC,SR),load=async n=>{const r=await fetch((n.startsWith('m:')?'music/'+n.slice(2):'audio/'+n)+'.mp3');return ctx.decodeAudioData(await r.arrayBuffer())};
  if(vol)Object.assign(VOL,vol);
  let M;
  const old=kind.startsWith('old');
  if(old){ // 예전 길: 효과음·음악 → 압축기 → 0.86
    const c=ctx.createDynamicsCompressor(),o=ctx.createGain(),s=ctx.createGain(),m=ctx.createGain();c.threshold.value=-10;c.knee.value=8;c.ratio.value=6;c.attack.value=.004;c.release.value=.16;o.gain.value=.86;c.connect(o).connect(ctx.destination);s.connect(c);m.connect(c);M={music:m,sfx:s,sp:s}
  }else{M=buildMixer(ctx);M.music.gain.value=1}
  const B={};const play=async(n,t,v=1,r=1)=>{B[n]??=await load(n);const q=ctx.createBufferSource(),g=ctx.createGain();q.buffer=B[n];q.playbackRate.value=r;g.gain.value=v*(SFX_GAIN[n]??1);q.connect(g).connect(SPECIAL.has(n)?M.sp:M.sfx);q.start(t)};
  if(/music|both|storm/.test(kind)){const q=ctx.createBufferSource(),g=ctx.createGain();q.buffer=await load('m:battle1');g.gain.value=TRACKS.battle.vol;q.connect(g).connect(M.music);q.start(0,.25)}
  if(/sfx|both/.test(kind))for(let i=0;i<17;i++){const t=.3+i*1.1;await play('drop',t,.7);await play('thud',t+.35,.7);
      if(i%2){const big=i%6==5,cb=(i>>1)%5+1;await play('pop',t+.5,.5,.8);await play('mallet',t+.5,.4,1.2);if(!old&&cb>2)await play('combo',t+.55,.8);if(big){await play('bell',t+.57,.2);await play('bell',t+.65,.2,1.2);if(!old)await play('big',t+.5,.8)}}
      if(i%5==3)await play('attack',t+.6,.8);if(i%8==6)await play('counter',t+.7)}
  if(/-?sp$/.test(kind))for(let i=0;i<4;i++){await play('theme'+i*2,1+i*4.5);await play('special',1+i*4.5,.5)}
  if(/storm/.test(kind))for(let k=0;k<5;k++)for(let i=0;i<18;i++){const t=1+k*3.5+i*.006;await play(['pop','mallet',old?'thud':'big','bell','bomb','hit'][i%6],t,1,1+i*.01)}
  const b=await ctx.startRendering(),L=b.getChannelData(0),R=b.getChannelData(1),o=new Float32Array(L.length*2);let pk=0,cl=0;for(let i=0;i<L.length;i++){o[2*i]=L[i];o[2*i+1]=R[i];const a=Math.max(Math.abs(L[i]),Math.abs(R[i]));pk=Math.max(pk,a);if(a>=1)cl++}
  const u=new Uint8Array(o.buffer);let s='';for(let i=0;i<u.length;i+=32768)s+=String.fromCharCode(...u.subarray(i,i+32768));return[btoa(s),pk,cl]}"""
srv=subprocess.Popen(['python3','-m','http.server','8232','-d',ROOT],stdout=-3,stderr=-3);time.sleep(.6)
try:
    with sync_playwright() as p:
        b=p.chromium.launch(executable_path=os.environ.get('CHROME') or None);q=b.new_page(service_workers='block');q.route('**cdn.jsdelivr.net/**',lib);q.route('**fonts.g*/**',font);q.goto('http://localhost:8232/');q.wait_for_function('window.gameReady')
        FULL={'all':100,'bgm':100,'sfx':100,'sp':100};BASE={'all':80,'bgm':30,'sfx':70,'sp':65}
        for name,kind,vol in[('예전 음악','old-music',None),('예전 효과음','old-sfx',None),('예전 함께','old-both',None),('예전 필살기','old-sp',None),('예전 폭주','old-storm',None),('지금 음악','music',BASE),('지금 효과음','sfx',BASE),('지금 함께','both',BASE),('지금 필살기','sp',BASE),('지금 폭주(18겹)','storm',BASE),('지금 폭주, 모두 100','storm',FULL),('지금 함께, 모두 100','both',FULL)]:
            d,pk,cl=q.evaluate(JS,[kind,vol]);r=subprocess.run(['ffmpeg','-hide_banner','-nostats','-f','f32le','-ar','44100','-ac','2','-i','-','-af','ebur128=peak=true','-f','null','-'],input=base64.b64decode(d),capture_output=True).stderr.decode()
            print(f"{name:<18} {re.findall(r'I: +(-?[0-9.]+)',r)[-1]:>6} LUFS  표본 최고 {pk:.3f}  찢어진 표본 {cl}",flush=True)
finally:srv.terminate();srv.wait()
