/**
 * 사람 알아보기와 함께한 기록. 전적은 닉네임이 아니라 사람마다 센다.
 * - fp: 로그인한 사람의 게임 ID(FP-12345678). 기기를 바꿔도 같다
 * - @pid: 로그인하지 않은 사람의 기기 번호. 그 기기에서 처음 켤 때 한 번 짓는다
 * - 닉네임은 보여 주는 이름일 뿐이다. 바꿔도 같은 사람이고, 같아도 다른 사람일 수 있다
 * - 연결 주소(peerLink.id), 방의 자리(seat), 돌아올 때 쓰는 표(match.who)는 그 방에서만 쓰고 기록에는 남기지 않는다
 * 저장(suika-rec)은 사람마다 하나: { r: [승, 패, 무], at, st 연승, co 함께 한 수, n 닉네임, ids 그 사람의 번호들, to 같은 사람인 다른 기록 }
 * v31까지는 닉네임이 열쇠였다. 그 기록은 지우지도, 멋대로 합치지도 않는다. 같은 이름을 만나면 같은 사람인지 물어본다
 */
const PID = (() => {
  let v = store.raw('fp-pid');
  if (!/^[a-z0-9]{16}$/.test(v || '')) store.text('fp-pid', (v = Array.from(crypto.getRandomValues(new Uint8Array(16)), (b) => 'abcdefghijklmnopqrstuvwxyz012345'[b & 31]).join('')));
  return v;
})();
const PEOPLE_MAX = 30;
/** 상대가 보낸 상태에서 누구인지 읽는다. 옛 버전(v31까지)은 번호를 보내지 않아 이름만 안다 */
const whoOf = (p) => ({ fp: /^FP-\d{8}$/.test(p?.fp) ? p.fp : '', pid: /^[a-z0-9]{16}$/.test(p?.pid) ? '@' + p.pid : '', n: nickOf({ presence: p }) });
const idsOf = (w) => [w.fp, w.pid].filter(Boolean);
const isNickKey = (k) => !/^(FP-\d{8}|@[a-z0-9]{16})$/.test(k);
const both = (a, b) => [...new Set([...(Array.isArray(a) ? a : []), ...b])].slice(-12);
const recAll = () => store.get('suika-rec', {});
/** 같은 사람으로 이어진 기록의 맨 위 */
function rootOf(all, k) {
  for (let i = 0; i < 6 && all[k]?.to && Object.hasOwn(all, all[k].to) && all[k].to !== k; i++) k = all[k].to;
  return k;
}
/** 이 사람의 기록이 있는 맨 위 열쇠들 */
function rootsOf(all, w) {
  const ids = idsOf(w);
  if (!ids.length) return Object.hasOwn(all, w.n) ? [rootOf(all, w.n)] : [];
  return [...new Set(Object.keys(all).filter((k) => ids.includes(k) || ids.some((i) => all[k].ids?.includes?.(i))).map((k) => rootOf(all, k)))];
}
/** 기록을 적을 자리. 없으면 만든다. 한 사람이 두 번호를 함께 보냈으면 그 둘은 확실히 같은 사람이므로 잇는다 */
function placeOf(all, w) {
  const ids = idsOf(w),
    roots = rootsOf(all, w);
  let k = roots.find((x) => x === w.fp) || roots[0];
  if (!k) all[(k = ids[0] || w.n)] = { r: [0, 0, 0], at: Date.now() };
  for (const o of roots) if (o !== k) all[o].to = k;
  const e = all[k];
  e.n = w.n;
  if (ids.length) e.ids = both(e.ids, ids);
  return k;
}
/** 이어진 기록을 모두 더한 것 */
function sumOf(all, root) {
  const s = { key: root, keys: [], ids: [], n: '', r: [0, 0, 0], at: 0, st: all[root]?.st || null, co: null, x: all[root]?.x || null };
  for (const k of Object.keys(all)) {
    if (rootOf(all, k) !== root) continue;
    const e = all[k];
    s.keys.push(k);
    if (Array.isArray(e.ids)) s.ids.push(...e.ids);
    e.r?.forEach((v, i) => (s.r[i] += v | 0));
    for (const f in e.co || {}) (s.co ||= {})[f] = (s.co[f] || 0) + (e.co[f] || 0);
    s.at = Math.max(s.at, e.at || 0);
  }
  s.n = all[root]?.n || (isNickKey(root) ? root : '친구');
  return s;
}
const hasPlayed = (s) => s.r[0] + s.r[1] + s.r[2] > 0 || (s.co?.m || 0) > 0 || (s.co?.p || 0) > 0;
/** 이 사람과의 기록. 없으면 null */
function friendOf(w) {
  const all = recAll(),
    k = w && rootsOf(all, w)[0],
    s = k && sumOf(all, k);
  return s && hasPlayed(s) ? s : null;
}
/** 같이 한 사람들, 최근부터 */
function friendsList() {
  const all = recAll();
  return Object.keys(all)
    .filter((k) => rootOf(all, k) === k)
    .map((k) => sumOf(all, k))
    .filter(hasPlayed)
    .sort((a, b) => b.at - a.at);
}
function saveRec(all) {
  // 오래 안 만난 사람부터 지운다. 이어진 기록은 함께 남거나 함께 지운다
  const keep = new Set(
    Object.keys(all)
      .filter((k) => rootOf(all, k) === k)
      .map((k) => sumOf(all, k))
      .sort((a, b) => b.at - a.at)
      .slice(0, PEOPLE_MAX)
      .flatMap((s) => s.keys),
  );
  store.set('suika-rec', Object.fromEntries(Object.entries(all).filter(([k]) => keep.has(k))));
}
/** 이 사람의 기록을 고친다. f는 기록 하나를 받아 바꾼다. 고친 뒤의 합계를 돌려준다. 고칠 때마다 때가 늘어야 기기끼리 맞출 때 나중 것이 남는다 */
function editRec(w, f) {
  const all = recAll(),
    k = placeOf(all, w),
    was = +all[k].at || 0;
  f(all[k], all);
  all[k].at = Math.max(Date.now(), was + 1);
  saveRec(all);
  return sumOf(all, k);
}

/* ---------- 닉네임으로만 세던 옛 기록 ---------- */
/** 이름이 같은 옛 기록. 이미 이었거나, 다른 사람이라고 했거나, 빈 기록이면 null */
function oldTwin(w) {
  const all = recAll(),
    e = all[w.n],
    ids = idsOf(w);
  return ids.length && e && isNickKey(w.n) && !e.to && !e.ids?.length && !ids.some((i) => e.no?.includes?.(i)) && hasPlayed(sumOf(all, w.n)) ? sumOf(all, w.n) : null;
}
function answerTwin(w, same) {
  const all = recAll(),
    e = all[w.n];
  if (!e) return;
  if (same) e.to = placeOf(all, w);
  else e.no = both(e.no, idsOf(w));
  saveRec(all);
}

/** 대기실의 카드: 이름이 같은 옛 기록이 있으면 같은 사람인지 묻는다. 답하지 않아도 놀 수 있고, 그동안의 기록은 따로 쌓인다 */
function askTwin(card, w, old) {
  card.innerHTML = '<b></b><span></span><div class="row2"><button class="alt">다른 사람</button><button class="go">같은 친구</button></div>';
  card.children[0].textContent = `${w.n}님과 한 옛 기록이 있어요`;
  card.children[1].textContent = `${recordText(old.r)} · 같은 친구인가요?`;
  // 답하기 전에는 누구의 기록인지 모르니 카드를 눌러도 기록 화면이 열리지 않는다
  card.onclick = card.onkeydown = null;
  card.removeAttribute('role');
  card.removeAttribute('tabindex');
  const answer = (same) => (ev) => {
    ev.stopPropagation(); // 답하면 카드가 곧바로 기록 카드로 바뀐다. 같은 누름이 거기까지 올라가면 기록 화면이 저절로 열린다
    answerTwin(w, same);
    waitDraw();
  };
  const [no, yes] = card.querySelectorAll('button');
  no.onclick = answer(false);
  yes.onclick = answer(true);
}

/* ---------- 지금 겨루는 상대 ---------- */
/** 1대1 상대가 누구인지. 나간 뒤에도 알 수 있게 경기를 시작할 때 match.pal에 적어 둔다 */
const foeNow = () => {
  const p = findPeer(match.host ? match.guest : match.to)?.presence;
  if (p && p.nick) match.pal = whoOf(p);
  return match.pal || { fp: '', pid: '', n: game?.names?.[1] || '친구' };
};
/** 온라인 1대1의 결과 [승, 패, 무]. left: 누가 나가서 끝난 경기라 두 사람의 보고가 맞아야 하는 서버 기록에는 보내지 않는다 */
function saveFriendResult(w, result, left = false) {
  if (match.quick) return [0, 0, 0]; // 모르는 사람은 전적에 남기지 않는다
  if (w.fp && !left && typeof afterMatch === 'function')
    afterMatch({ opponent: w.fp, key: `B-${peerLink.code || match.code || match.to?.slice(6)}-${game.o.seed}-${match.round}`, mode: match.gm, result: ['win', 'loss', 'draw'][result], my: game.me.score, his: game.rs });
  return editRec(w, (e) => {
    e.r[result]++;
    e.at = Date.now();
  }).r;
}
const recordText = (r) => `${r[0]}승 ${r[1]}패` + (r[2] ? ` ${r[2]}무` : '');
