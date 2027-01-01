// 휴대폰 인터넷 흉내: 요청마다 늦게 답하는 HTTP/2 서버. node h2.mjs <포트> <폴더> <늦는 시간 ms> <인증서> <열쇠>
import http2 from 'node:http2';
import fs from 'node:fs';
import path from 'node:path';
const [port, root, ms, cert, key] = process.argv.slice(2);
const T = { html: 'text/html', js: 'text/javascript', css: 'text/css', mp3: 'audio/mpeg', png: 'image/png', webmanifest: 'application/manifest+json' };
http2.createSecureServer({ cert: fs.readFileSync(cert), key: fs.readFileSync(key), allowHTTP1: true }, (req, res) => {
  const p = decodeURIComponent(req.url.split('?')[0]), f = path.join(root, p.endsWith('/') ? p + 'index.html' : p);
  setTimeout(() => {
    try {
      const b = fs.readFileSync(f), tag = `"${b.length}-${fs.statSync(f).mtimeMs}"`;
      if (req.headers['if-none-match'] === tag) return res.writeHead(304, { etag: tag }), res.end();
      res.writeHead(200, { 'content-type': T[f.split('.').pop()] || 'text/plain', etag: tag, 'cache-control': 'max-age=600' });
      res.end(b);
    } catch { res.writeHead(404); res.end(); }
  }, +ms);
}).listen(+port);
