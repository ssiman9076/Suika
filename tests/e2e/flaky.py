# 말썽 부리는 서버: 폴더의 .mode 파일에 따라 503을 주거나, 답을 안 하거나, 옛 파일(.old)을 준다. 받은 요청은 .log에 적는다
import http.server,os,sys,time
port,root=int(sys.argv[1]),sys.argv[2]
class H(http.server.SimpleHTTPRequestHandler):
    def __init__(s,*a,**k):super().__init__(*a,directory=root,**k)
    def log_message(s,*a):pass
    def do_GET(s):
        p=s.path.split('?')[0];m=open(root+'/.mode').read() if os.path.exists(root+'/.mode') else ''
        with open(root+'/.log','a') as f:f.write(p+'\n')
        if m=='503':return s.send_error(503)
        if m=='hang':time.sleep(20);return
        if m=='stale' and os.path.exists(root+p+'.old'):
            b=open(root+p+'.old','rb').read();s.send_response(200);s.send_header('Content-Type','text/javascript');s.send_header('Content-Length',str(len(b)));s.end_headers();s.wfile.write(b);return
        super().do_GET()
http.server.ThreadingHTTPServer(('127.0.0.1',port),H).serve_forever()
