// 계정 삭제의 마지막 단계: 로그인 정보(auth.users)를 지운다. 아직 실제 서버에서 실행해 보지 않았다.
// 기기는 먼저 fp_delete_account로 게임 자료를 지우고, 이어서 이 함수를 부른다.
// 비밀 키는 Supabase가 서버 안에서만 넣어 주는 값을 쓴다. 이 파일이나 저장소에 적지 않는다.
import { createClient } from 'npm:@supabase/supabase-js@2';

const ORIGIN = 'https://ssiman9076.github.io';
const headers = { 'Access-Control-Allow-Origin': ORIGIN, 'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type', 'Content-Type': 'application/json' };
const reply = (status: number, body: unknown) => new Response(JSON.stringify(body), { status, headers });

Deno.serve(async (req: Request) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers });
  if (req.method !== 'POST') return reply(405, { ok: false });
  const token = req.headers.get('Authorization')?.replace(/^Bearer /, '');
  if (!token) return reply(401, { ok: false });
  const admin = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!, { auth: { persistSession: false } });
  // 지울 사람은 요청 내용이 아니라 확인된 로그인 토큰에서만 정한다
  const { data, error } = await admin.auth.getUser(token);
  if (error || !data.user) return reply(401, { ok: false });
  const asked = await admin.from('account_deletions').select('user_id').eq('user_id', data.user.id).maybeSingle();
  if (asked.error) return reply(500, { ok: false });
  if (!asked.data) return reply(409, { ok: false }); // 본인이 확인 절차를 거치지 않았다
  const done = await admin.auth.admin.deleteUser(data.user.id);
  return done.error ? reply(500, { ok: false }) : reply(200, { ok: true });
});
