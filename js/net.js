/**
 * 연결 상태 보기: 지연을 고르게 다듬어 다섯 단계로 나눈다. 숫자가 잠깐 튀어도 표시가 바로 바뀌지 않는다
 */
// [이 값(ms)까지, 이름, 자세한 말]
const NET_LEVELS = [
  [100, '매우 좋음', '바로바로 전해져요'],
  [200, '좋음', '거의 바로 전해져요'],
  [400, '보통', '조금 늦게 전해질 수 있어요'],
  [800, '느림', '상대 판이 늦게 보일 수 있어요'],
  [Infinity, '매우 느림', '와이파이를 바꾸거나 가까이 가 보세요'],
];
const netShown = { level: -1, want: -1, since: 0 };
const pctOf = (a, q) => {
  if (!a?.length) return null;
  const s = [...a].sort((x, y) => x - y);
  return s[Math.min(s.length - 1, Math.floor(s.length * q))];
};
/** 지금 살펴볼 상대. 여럿이면 가장 느린 사람 */
function netPeer() {
  if (!match.host) return match.to;
  const ids = match.guest ? [match.guest] : match.guests.filter((id) => !id.startsWith('gone-'));
  return ids.sort((a, b) => (peerLink.rtt.get(b) || 0) - (peerLink.rtt.get(a) || 0))[0] || null;
}
/**
 * level 0 매우 좋음 ~ 4 매우 느림, 5 끊김. state: ok | lost(말없이 끊김, 기다리는 중) | left(스스로 나감) | offline(내 인터넷)
 */
function netInfo(now = Date.now()) {
  const id = netPeer(),
    via = id ? peerLink.status(id) : 'lost',
    a = id && peerLink.samples.get(id),
    ms = id ? peerLink.rtt.get(id) ?? null : null;
  if (navigator.onLine === false) return { level: 5, name: '내 인터넷이 끊겼어요', text: '와이파이나 데이터를 확인해 주세요', via: 'lost', state: 'offline', ms: null, p95: null };
  if (match.hostLeft) return { level: 5, name: '상대가 나갔어요', text: '스스로 나갔어요', via, state: 'left', ms: null, p95: null };
  if (via === 'lost' || match.gone) return { level: 5, name: '다시 연결하는 중', text: '상대의 연결이 잠깐 끊겼어요. 하던 판은 멈춰 두고 기다려요', via: 'lost', state: 'lost', ms: null, p95: null };
  if (ms == null) return { level: 1, name: '재는 중', text: '연결 속도를 재고 있어요', via, state: 'ok', ms: null, p95: null };
  const lv = NET_LEVELS.findIndex(([m]) => ms <= m);
  if (netShown.level < 0 || netShown.id !== id) Object.assign(netShown, { level: lv, want: lv, since: now, id });
  else if (lv !== netShown.want) Object.assign(netShown, { want: lv, since: now });
  // 새 단계가 3초 넘게 이어질 때만 바꾼다
  else if (lv !== netShown.level && now - netShown.since > 3000) netShown.level = lv;
  const L = NET_LEVELS[netShown.level];
  return { level: netShown.level, name: L[1], text: L[2], via, state: 'ok', ms, p95: pctOf(a, 0.95), max: a?.length ? Math.max(...a) : null, n: a?.length || 0 };
}
