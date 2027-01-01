/**
 * 오류 기록: 오류가 나면 이 기기에만 적어 둔다. 저절로 어디에도 보내지 않고, 설정의 '문제 알리기'를 누른 사람만 직접 보낼 수 있다.
 * 가장 먼저 불러서 다른 파일이 깨져도 적을 수 있게 한다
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
  } catch {}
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
