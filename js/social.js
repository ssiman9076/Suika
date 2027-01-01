/**
 * 친구 소식. 계정이 있을 때만 움직인다.
 * 서버에서 친구 목록과 방 초대를 가져와 기억해 두고 네 곳에 쓴다: 화면 위 알림 카드, 친구 탭의 빨간 점,
 * 대기실의 "친구 바로 초대"와 "친구 신청", 결과 화면의 "친구 신청".
 * 새 서버 함수는 없다. fp_friends, fp_invites, fp_invite, fp_friend_request, fp_friend_accept, fp_search만 쓴다
 */
const pals = { at: 0, job: null, more: 0, friends: [], incoming: [], outgoing: [], blocked: [], invites: [], hidden: new Set(), sent: {}, heard: {}, tick: 0, last: null };
/** 이 공개 ID와 나의 사이. 아직 모르거나 상관없는 사람이면 빈 글자 */
function relOf(id) {
  if (!me_ || !pals.at || !okId(id || '') || id === me_.publicId) return '';
  const has = (k) => pals[k].some((q) => q.publicId === id);
  return has('blocked') ? '' : has('friends') ? 'friend' : has('incoming') ? 'incoming' : has('outgoing') ? 'outgoing' : 'none';
}
/** 친구 목록(all일 때)과 초대를 새로 가져온다. 가져오는 동안 또 부르면 끝난 뒤 한 번 더 가져온다 */
function pullPals(all = true) {
  if (!me_) return Promise.resolve();
  if (pals.job) return (pals.more = pals.more || (all ? 2 : 1)), pals.job;
  const run = async () => {
    for (let k = all ? 2 : 1; k; k = pals.more) (pals.more = 0), await fetchPals(k === 2);
  };
  return (pals.job = run().finally(() => (pals.job = null)));
}
async function fetchPals(all) {
  const [f, v] = await Promise.all([all ? ACCOUNT.friends() : null, ACCOUNT.invites()]);
  if (!me_) return;
  if (f?.ok) {
    const asked = pals.outgoing.map((q) => q.publicId);
    for (const k of ['friends', 'incoming', 'outgoing', 'blocked']) pals[k] = f.data[k] || [];
    pals.at = Date.now();
    for (const q of pals.friends) if (asked.includes(q.publicId)) toast('새 친구가 생겼어요!', `${q.nickname}님이 친구 신청을 받아 줬어요`, q.fruit);
  }
  if (v?.ok) pals.invites = v.data || [];
  drawPals();
}
function forgetPals() {
  Object.assign(pals, { at: 0, friends: [], incoming: [], outgoing: [], blocked: [], invites: [] });
  drawPals();
}

/* ---------- 화면 위 알림 카드 ---------- */
const askLink = () => {
  const a = store.get('fp-ask', null);
  return okId(a?.id || '') && Date.now() - a.at < 864e5 ? a : null;
};
/** 지금 보여 줄 소식 하나. 급한 것부터: 방 초대, 친구 링크, 친구 신청 */
function newsNow() {
  const list = [],
    a = askLink();
  for (const v of pals.invites)
    if (/^[A-Z0-9]{6}$/.test(v.roomCode) && !(Date.parse(v.expiresAt) < Date.now()))
      list.push({
        k: 'v' + v.roomCode, f: v.from?.fruit, t: `${v.from?.nickname}님이 초대했어요`, s: `${Object.hasOwn(MODES, v.mode) ? MODES[v.mode].name : '대전'} · 지금 같이 해요`, b: '들어가기',
        go: () => {
          if (match.host) leaveRoom();
          enter(v.roomCode);
        },
      });
  if (a && ACCOUNT.ready) {
    const done = () => store.set('fp-ask', null),
      r = me_ && relOf(a.id);
    if (!me_ && !ACCOUNT.hasSession()) list.push({ k: 'l', f: 7, t: '친구 링크로 들어왔어요', s: '로그인하면 바로 친구가 될 수 있어요', b: '로그인', go: () => openProfile(), x: done });
    else if (r === 'none' && a.card) list.push({ k: 'l', f: a.card.fruit, t: `${a.card.nickname}님과 친구가 될까요?`, s: `${a.id} · Lv ${a.card.level | 0}`, b: '친구 신청', go: () => befriend(a.id).then(done), x: done });
    else if (r === 'none' && !a.ask) {
      // 링크의 ID가 누구인지 서버에 한 번만 물어본다
      store.set('fp-ask', { ...a, ask: 1 });
      ACCOUNT.search(a.id).then((q) => (store.set('fp-ask', q.ok && q.data ? { ...a, ask: 1, card: q.data } : null), q.ok && !q.data && toast('친구를 찾지 못했어요', '링크가 오래됐을 수 있어요', 4), drawPals()));
    } else if (['friend', 'outgoing'].includes(r) || a.id === me_?.publicId) done();
  }
  for (const q of dares()) {
    const d = DARE.parse(q.k);
    if (q.best == null && !q.off) list.push({ k: 'd' + q.k, f: CHARS[d.c].f, t: `${d.n}님의 도전장`, s: `${DARE_KIND[d.m]} ${d.p.toLocaleString()}점을 넘어 보세요`, b: '도전', go: () => withTutorial(() => startDare(q.k)), x: () => keepDare(q.k, { off: 1 }) });
  }
  for (const q of pals.incoming) list.push({ k: 'f' + q.publicId, f: q.fruit, t: `${q.nickname}님의 친구 신청`, s: '친구가 되면 바로 초대할 수 있어요', b: '수락', go: () => befriend(q.publicId) });
  // 몇 판 해 본 사람에게만, 첫 화면에서, 한 번만 권한다
  if (view === 'home' && prog.games >= 3 && canAdd() && !store.get('fp-add-off', 0)) list.push({ k: 'add', f: 10, t: '앱처럼 바로 열어 볼까요?', s: '홈 화면에 추가하면 주소창 없이 열려요', b: '추가', go: addHome, x: () => store.set('fp-add-off', 1) });
  if (view === 'home' && moveHint()) {
    const off = () => store.set('fp-move-off', 1);
    list.push({ k: 'mv', f: 10, t: '사파리에서 하던 기록이 있나요?', s: '복사해서 그대로 가져올 수 있어요', b: '가져오기', go: () => (off(), openProfile(), KEEP_DO.move(), $('pfKeep').scrollIntoView()), x: off });
  }
  return list.find((x) => !pals.hidden.has(x.k));
}
let newsItem = null;
function drawNews() {
  const el = $('news'),
    free = !game && !mini && !document.querySelector('.notice') && !['game', 'mplay'].includes(view) && !(view === 'wait' && (match.in || match.guests.length)) && $('end').hidden,
    n = free ? newsNow() : null;
  el.hidden = !n;
  if (n && newsItem?.k !== n.k) {
    drawIcon(el.querySelector('canvas'), Math.min(10, Math.max(0, n.f | 0)), { m: 1 });
    sfx('item');
  }
  newsItem = n || null;
  if (!n) return;
  setText('newsT', n.t);
  setText('newsS', n.s);
  setText('newsGo', n.b);
}
$('newsGo').onclick = () => {
  const n = newsItem;
  if (!n) return;
  pals.hidden.add(n.k);
  drawNews();
  n.go();
};
$('newsX').onclick = () => {
  if (!newsItem) return;
  pals.hidden.add(newsItem.k);
  newsItem.x?.();
  drawNews();
};

/* ---------- 친구 신청과 수락 ---------- */
/** 받은 신청이 있으면 수락하고, 없으면 신청한다. 같은 방에 있으면 상대 화면에도 바로 보이게 알린다 */
async function befriend(id) {
  const back = relOf(id) === 'incoming',
    r = await ACCOUNT[back ? 'accept' : 'request'](id),
    now = back || r.data?.status === 'friends';
  if (r.ok) {
    if (peerLink.code || match.to) sendState({ fq: Date.now() % 1e9 });
    await pullPals(true);
    toast(now ? '이제 친구예요!' : '친구 신청을 보냈어요', now ? '친구 탭에서 바로 초대할 수 있어요' : '상대가 받아 주면 친구가 돼요', now ? 10 : 7);
  } else toast('친구 신청을 못 보냈어요', r.error, 4);
  return r;
}
const FR_BTN = { none: '친구 신청', incoming: '신청 받기', outgoing: '신청했어요', friend: '친구' };
/** 친구 신청 단추 하나를 사이에 맞게 그린다 */
function paintAsk(b, id) {
  const r = relOf(id);
  b.hidden = !r;
  b.dataset.id = id || '';
  b.textContent = FR_BTN[r] || '';
  b.className = 'ask1 ' + r;
  b.disabled = r === 'friend' || r === 'outgoing';
}
const askTap = async (b) => {
  b.disabled = true;
  await befriend(b.dataset.id);
  drawPals();
};
for (let i = 1; i < PARTY_MAX; i++) {
  const b = document.createElement('button');
  b.hidden = true;
  b.onclick = () => askTap(b);
  $('d' + i).append(b);
}
/** 대기실: 자리마다 친구 신청 단추, 방장에게는 친구를 바로 부르는 줄 */
function drawWaitPals(seats = waitSeats()) {
  for (let i = 1; i < PARTY_MAX; i++) paintAsk($('d' + i).lastChild, seats[i]?.fp);
  const one = seats.length === 2 && okId(seats[1].fp || '');
  if (one) pals.last = { id: one, n: seats[1].n };
  const el = $('wPals'),
    here = new Set(seats.map((q) => q.fp)),
    rank = { online: 0, playing: 1 },
    list = match.host && peerLink.code && seats.length < PARTY_MAX && me_ ? pals.friends.filter((q) => okId(q.publicId) && !here.has(q.publicId)).sort((a, b) => (rank[a.presence] ?? 2) - (rank[b.presence] ?? 2)).slice(0, 8) : [],
    sent = (q) => pals.sent[q.publicId + peerLink.code] > Date.now() - 20000,
    k = JSON.stringify(list.map((q) => [q.publicId, q.nickname, q.presence, sent(q)]));
  el.hidden = !list.length;
  if (el.dataset.k === k) return;
  el.dataset.k = k;
  el.lastChild.innerHTML = list.map((q) => `<button data-id="${q.publicId}" class="${rank[q.presence] == null ? 'off' : q.presence}"${sent(q) ? ' disabled' : ''}><canvas data-f="${Math.min(10, Math.max(0, q.fruit | 0))}"></canvas><b>${esc(q.nickname)}</b><small>${sent(q) ? '보냈어요' : PRES[q.presence] || PRES.offline}</small></button>`).join('');
  paintFaces(el);
}
$('wPals').onclick = async (e) => {
  const b = e.target.closest('[data-id]');
  if (!b || b.disabled || !peerLink.code) return;
  b.disabled = true;
  const k = b.dataset.id + peerLink.code,
    r = await ACCOUNT.invite(b.dataset.id, peerLink.code, match.gm);
  if (r.ok) (pals.sent[k] = Date.now()), setTimeout(() => view === 'wait' && drawWaitPals(), 20500);
  $('wSub').textContent = r.ok ? '초대를 보냈어요. 친구가 게임을 켜고 있으면 바로 알림이 떠요' : r.error;
  $('wPals').dataset.k = '';
  drawWaitPals();
};
/** 결과 화면: 방금 같이 한 사람이 아직 친구가 아니면 바로 신청할 수 있다 */
function drawEndPals() {
  const ids = match.host ? match.guests : match.to ? [match.to] : [],
    fp = ids.length === 1 && findPeer(ids[0])?.presence.fp,
    q = ids.length !== 1 ? null : okId(fp || '') ? { id: fp, n: nickOf(findPeer(ids[0])) } : pals.last,
    r = q && !(game && game.mode !== 'online' && game.net !== 'online') ? relOf(q.id) : '';
  $('eFr').hidden = !['none', 'incoming', 'outgoing'].includes(r);
  if ($('eFr').hidden) return;
  $('eFr').firstChild.textContent = r === 'incoming' ? `${q.n}님이 친구 신청을 보냈어요` : `${q.n}님과 친구가 되면 바로 초대할 수 있어요`;
  paintAsk($('eFr').lastChild, q.id);
}
$('eFr').lastChild.onclick = (e) => askTap(e.currentTarget);
new MutationObserver(() => $('end').hidden || drawEndPals()).observe($('end'), { attributes: true, attributeFilter: ['hidden'] });

/* ---------- 모두 다시 그리기와 때맞춰 가져오기 ---------- */
function drawPals() {
  const n = pals.incoming.length + pals.invites.length,
    on = pals.friends.filter((q) => q.presence === 'online' || q.presence === 'playing');
  $('tbFriend').classList.toggle('dot', n > 0);
  setText('ctaSub', on.length ? `${on[0].nickname}님${on.length > 1 ? ` 외 ${on.length - 1}명` : ''} 접속 중 · 바로 초대해요` : '링크만 보내면 바로 시작');
  drawNews();
  if (view === 'wait') drawWaitPals();
  if (!$('end').hidden) drawEndPals();
}
/** 같은 방 사람이 친구 신청을 보냈거나 받았다고 알리면 바로 가져온다 */
function hearPals() {
  if (!me_) return;
  for (const id of match.host ? match.guests : match.to ? [match.to] : []) {
    const v = findPeer(id)?.presence.fq | 0;
    if (!v || pals.heard[id] === v) continue;
    const wait = (pals.ask || 0) + 3000 - Date.now(); // 너무 자주 묻지 않는다
    if (wait > 0) return void setTimeout(hearPals, wait);
    pals.ask = Date.now();
    pals.heard[id] = v;
    pullPals(true);
  }
}
// 첫 화면이나 대기실에 있을 때만 20초마다 초대를, 1분마다 친구 목록을 본다
setInterval(() => {
  if (!me_ || document.hidden || ((game || mini) && $('end').hidden)) return;
  const all = !(pals.tick++ % 3);
  if (all || pals.friends.length) pullPals(all);
  else drawNews();
}, 20000);
document.addEventListener('visibilitychange', () => document.hidden || game || mini || pullPals(true));

/* ---------- 내 친구 링크 ---------- */
async function shareMyLink(b) {
  const url = `${location.origin}${location.pathname}?friend=${me_.publicId}`,
    old = b.textContent;
  try {
    if (navigator.share) return await navigator.share({ title: '후르츠팡팡', text: `${me_.nickname}님과 후르츠팡팡 친구가 되어 주세요`, url });
    await navigator.clipboard.writeText(url);
    b.textContent = '복사했어요';
    setTimeout(() => (b.textContent = old), 1500);
  } catch (e) {
    if (e.name !== 'AbortError') say_('링크를 복사하지 못했어요. 내 ID를 알려 주세요');
  }
}
{
  // 친구 링크로 들어왔으면 적어 두고 주소를 정리한다. 로그인하고 돌아온 뒤에도 이어진다
  const id = okId(new URLSearchParams(location.search).get('friend') || '');
  if (id) {
    if (ACCOUNT.ready) store.set('fp-ask', { id, at: Date.now() });
    history.replaceState(null, '', location.pathname);
  }
}
