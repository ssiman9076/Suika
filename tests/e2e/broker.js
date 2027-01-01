// 테스트용 MQTT 중계 서버(웹소켓, 8884번)
const D=+process.env.RELAY_DELAY||0,J=+process.env.RELAY_JITTER||0;const a=require('aedes')({authorizeForward:(c,p)=>p});if(D||J){const pub=a.authorizePublish;a.authorizePublish=(c,p,cb)=>setTimeout(()=>cb(null),D+Math.random()*J)};const h=require('http').createServer(),W=require('ws');new W.Server({server:h}).on('connection',(s,q)=>a.handle(W.createWebSocketStream(s),q));h.listen(8884,'127.0.0.1')

// 테스트용 실시간 서버(Supabase Realtime과 같은 말을 쓴다, 8885번). /count 로 지나간 쪽지 수를 본다, /drop 은 모두 끊는다
let n=0;const H=require('http').createServer((q,r)=>{if(q.url==='/drop')for(const c of S.clients)c.terminate();r.writeHead(200,{'access-control-allow-origin':'*'});r.end(String(n))}),S=new W.Server({server:H});
S.on('connection',(s,q)=>{s.rooms=new Set();if(!/apikey=sb_/.test(q.url))return s.close();s.on('message',(b)=>{const m=JSON.parse(b);const ok=()=>s.send(JSON.stringify({ref:m.ref,event:'phx_reply',payload:{status:'ok',response:{}},topic:m.topic}));if(m.event==='phx_join')return s.rooms.add(m.topic),setTimeout(ok,300);if(m.event==='heartbeat')return ok();if(m.event==='broadcast'&&s.rooms.has(m.topic)){n++;for(const c of S.clients)if(c!==s&&c.rooms.has(m.topic))c.send(JSON.stringify({ref:null,event:'broadcast',payload:m.payload,topic:m.topic}))}})});
H.listen(8885,'127.0.0.1');
