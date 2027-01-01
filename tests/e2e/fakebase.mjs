// 시험용 서버: 진짜 PostgreSQL(PGlite)에 supabase/migrations를 그대로 올리고 /rpc/이름 을 HTTP로 연다
// 사람은 토큰의 sub로 알아본다. 처음 보는 sub면 사용자를 만든다. 쓰는 법: node tests/e2e/fakebase.mjs [포트]
import http from 'node:http';
import { openDb } from '../account/harness.mjs';
const t = await openDb(), known = new Set();
const sub = (h) => JSON.parse(Buffer.from((h || '').split('.')[1] || 'e30', 'base64url')).sub || null;
http.createServer(async (q, r) => {
  let b = '';
  for await (const c of q) b += c;
  const head = { 'content-type': 'application/json', 'access-control-allow-origin': '*', 'access-control-allow-headers': '*, authorization, apikey, content-type, x-client-info, x-supabase-api-version, content-profile', 'access-control-allow-methods': '*' };
  if (q.url.includes('/auth/v1/token')) {
    // 시험용 갱신 열쇠는 사용자 id 그대로다
    const id = JSON.parse(b || '{}').refresh_token, now = (Date.now() / 1000) | 0, part = (o) => Buffer.from(JSON.stringify(o)).toString('base64url');
    return r.writeHead(200, head).end(JSON.stringify({ access_token: `${part({ alg: 'HS256', typ: 'JWT' })}.${part({ sub: id, exp: now + 3600, role: 'authenticated' })}.x`, token_type: 'bearer', expires_in: 3600, expires_at: now + 3600, refresh_token: id, user: { id, aud: 'authenticated', role: 'authenticated', app_metadata: {}, user_metadata: {}, identities: [] } }));
  }
  if (q.method === 'OPTIONS' || !q.url.includes('/rpc/')) return r.writeHead(200, head).end('{}');
  try {
    const id = sub(q.headers.authorization), name = q.url.split('/').pop();
    if (id && !known.has(id)) await t.db.query('insert into auth.users (id) values ($1) on conflict do nothing', [id]), known.add(id);
    const out = await t.rpc(id, name, JSON.parse(b || '{}'));
    r.writeHead(200, head).end(JSON.stringify(out));
  } catch (e) {
    r.writeHead(400, head).end(JSON.stringify({ code: e.code || 'XX000', message: String(e.message).slice(0, 200) }));
  }
}).listen(+process.argv[2] || 8130, '127.0.0.1', () => console.log('ready'));
