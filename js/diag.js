/**
 * 오류 기록: 오류가 나면 이 기기에 적어 두고, 무엇이 잘못됐는지만 우리 서버에 알린다(설정에서 끌 수 있다).
 * 닉네임, 방 코드, 계정, 기록은 보내지 않는다. 가장 먼저 불러서 다른 파일이 깨져도 적을 수 있게 한다
 */
const DIAG_KEY = 'fp-err';
const readDiag = () => {
  try {
    const a = JSON.parse(localStorage.getItem(DIAG_KEY));
    return Array.isArray(a) ? a.slice(-20) : [];
  } catch {
    return [];
  }
};
function noteError(msg, where) {
  try {
    const list = readDiag(),
      m = String(msg || '알 수 없는 오류').slice(0, 200),
      w = String(where || '').replace(/https?:\/\/[^\s/]+/g, '').slice(0, 300), // 주소는 지우고 파일과 줄만
      last = list[list.length - 1];
    // 같은 오류가 이어지면 횟수만 센다
    if (last && last.m === m && last.w === w) (last.n = (last.n || 1) + 1), (last.at = Date.now());
    else list.push({ at: Date.now(), m, w, v: document.querySelector('meta[name=fp-build]')?.content || '', s: typeof view === 'string' ? view : '' });
    localStorage.setItem(DIAG_KEY, JSON.stringify(list.slice(-20)));
    reportError(m, w);
  } catch {}
}
const reported = new Set();
const reportOn = () => {
  try {
    return JSON.parse(localStorage.getItem('suika-opt') || '{}')?.report !== false;
  } catch {
    return true;
  }
};
/** 기기는 '아이폰 18_5 · Safari 18' 정도로만 줄인다 */
const deviceName = (u = navigator.userAgent) =>
  [u.match(/iPhone OS [\d_]+|iPad|Android [\d.]+|Windows|Mac OS X/), u.match(/(KAKAOTALK|NAVER|SamsungBrowser|CriOS|FxiOS|Firefox|Edg|Chrome|Version)\/\d+/)].map((m) => m?.[0]).filter(Boolean).join(' · ').slice(0, 60);
/** 따옴표 안에는 저장된 글자가 들어갈 수 있어 지운다. (evaluating 'a.b')처럼 코드를 적은 것은 까닭을 찾는 데 필요해 남긴다 */
const noQuote = (t) => t.replace(/["'`‘“].{0,80}?["'`’”]/g, (m, i, s) => (/\((evaluating|reading|setting) $/.test(s.slice(0, i)) && /^.[\w$.[\]()]*.$/.test(m) ? m : '…'));
/** 한 번 켤 때 서로 다른 오류 다섯 개까지만. 못 보내도 다시 시도하지 않는다 */
function reportError(msg, where) {
  const s = window.FP_SUPABASE,
    lines = where.split('\n'),
    // 어느 파일 몇째 줄인지만. 크롬은 여기에 오류 글을 다시 적으므로 줄 번호가 있는 줄만 고른다
    place = noQuote([lines[0].split(' ')[0], ...lines.filter((l) => /^\s*at .+:\d+|^[^ ]*@.*:\d+/.test(l)).slice(0, 3)].join(' ').replace(/\?h=\w+/g, '').replace(/\s+/g, ' ')).slice(0, 300),
    key = msg + place.slice(0, 80);
  if (!s?.reports || reported.size >= 5 || reported.has(key) || navigator.onLine === false || !reportOn()) return;
  reported.add(key);
  fetch(s.url + '/rest/v1/rpc/fp_report_error', {
    method: 'POST',
    keepalive: true,
    headers: { apikey: s.anonKey, 'content-type': 'application/json' },
    body: JSON.stringify({
      p_ver: +(document.querySelector('meta[name=fp-build]')?.content || '').replace(/\D/g, '') || 0,
      p_msg: noQuote(msg),
      p_place: place,
      p_screen: typeof view === 'string' ? view : '',
      p_device: deviceName(),
    }),
  }).catch(() => {});
}
addEventListener('error', (e) => e.message && noteError(e.message, `${e.filename || ''}:${e.lineno || 0} ${e.error?.stack || ''}`));
addEventListener('unhandledrejection', (e) => noteError(e.reason?.message || e.reason, e.reason?.stack));
/** 사람이 읽고 보낼 수 있는 글. 닉네임, 방 코드, 기록은 넣지 않는다 */
function diagText() {
  const list = readDiag();
  return [
    `후르츠팡팡 문제 알리기 · ${document.querySelector('meta[name=fp-build]')?.content || ''}`,
    `기기: ${navigator.userAgent}`,
    `화면: ${innerWidth}x${innerHeight} (${devicePixelRatio || 1}배)`,
    list.length ? `적어 둔 오류 ${list.length}개` : '적어 둔 오류가 없어요',
    ...list.map((e) => `- ${new Date(e.at).toLocaleString('ko-KR')} [${e.s}] ${e.m}${e.n > 1 ? ` (${e.n}번)` : ''}\n  ${String(e.w).split('\n').slice(0, 3).join(' ')}`),
  ].join('\n');
}
