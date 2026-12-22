// 테스트용 MQTT 중계 서버(웹소켓, 8884번)
const a=require('aedes')(),h=require('http').createServer(),W=require('ws');new W.Server({server:h}).on('connection',(s,q)=>a.handle(W.createWebSocketStream(s),q));h.listen(8884,'127.0.0.1')
