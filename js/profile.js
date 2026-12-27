/**
 * 프로필과 친구: 이 기기의 실제 기록으로 만든 프로필. 계정 서버가 설정되어 있을 때만(ACCOUNT.ready) 로그인과 친구 화면이 열린다
 */
/* ---------- 저장 버전과 임시 프로필 ---------- */
// fp-data: 저장 구조의 버전. 예전 저장값은 그대로 두고, 처음 한 번 사본(fp-old)을 남긴다
const DATA_VERSION = 1;
const OLD_KEYS = ['suika-best', 'suika-rec', 'suika-prog', 'suika-ch', 'suika-nick'];
function migrateData() {
  const now = store.get('fp-data', null);
  if (now && Number.isInteger(now.v) && now.v >= DATA_VERSION && typeof now.lid === 'string') return now;
  const old = {};
  for (const k of OLD_KEYS)
    try {
      const v = localStorage.getItem(k);
      if (v != null) old[k] = v;
    } catch {}
  const had = 'suika-best' in old || 'suika-prog' in old || 'suika-rec' in old;
  if (had && store.get('fp-old', null) == null) store.set('fp-old', { at: Date.now(), data: old });
  const d = { v: DATA_VERSION, at: now?.at || Date.now(), from: now?.from || (had ? 'v23' : 'new'), lid: now?.lid || 'local-' + Math.random().toString(36).slice(2, 10) + Date.now().toString(36) };
  store.set('fp-data', d);
  return d;
}
const DATA = migrateData();
/** 대표 과일. 고르지 않았으면 지금 과일 친구의 과일 */
const faceFruit = () => {
  const f = store.get('fp-face', null);
  return Number.isInteger(f) && f >= 0 && f <= 10 ? f : CHARS[myChar].f;
};
/** 레벨은 실제 기록에서 바로 계산한다: 따로 쌓지 않으므로 두 번 받을 수 없다 */
function levelNow() {
  const xp = prog.games * 10 + prog.wins * 15 + Math.floor(prog.merges / 40) + Object.keys(prog.ach).length * 20 + Object.keys(dexNow().lab).length * 60 + growth().stars * 30,
    at = (l) => 50 * (l - 1) * (l - 1) + 30 * (l - 1);
  let l = 1;
  while (l < 99 && xp >= at(l + 1)) l++;
  return { l, xp, from: at(l), to: at(l + 1) };
}

/* ---------- 프로필 화면 ---------- */
let me_ = null; // 서버 프로필(로그인했을 때만)
function drawChip() {
  drawIcon($('chipC'), faceFruit(), { m: 1 });
  $('chipN').textContent = myNick();
  $('chipL').textContent = 'Lv ' + levelNow().l;
}
function openProfile() {
  showScreen('profile');
  drawProfile();
}
function drawProfile() {
  const L = levelNow(),
    lost = Math.max(0, prog.losses),
    best = Math.max(getBest('solo'), 0),
    rec = Object.entries(store.get('suika-rec', {})).sort((a, b) => b[1].at - a[1].at).slice(0, 5),
    om = Object.entries(omokRecords().r).filter(([k]) => k.startsWith('nick:')).sort((a, b) => b[1].at - a[1].at).slice(0, 5);
  drawIcon($('pfC'), faceFruit(), { m: 1 });
  $('pfN').value = myNick();
  $('pfL').textContent = `Lv ${L.l}`;
  $('pfX').style.width = ((L.xp - L.from) / (L.to - L.from)) * 100 + '%';
  $('pfId').textContent = me_ ? me_.publicId : '임시 프로필 · 이 기기에만 저장돼요';
  $('pfNote').textContent = me_ ? 'ID는 바뀌지 않아요. 친구에게 알려 주면 찾을 수 있어요.' : '브라우저 기록을 지우거나 휴대폰을 바꾸면 기록이 사라져요. 아직 기록을 옮기거나 친구를 검색할 수는 없어요.';
  $('pfFace').innerHTML = FRUITS.slice(0, 11).map((_, i) => `<button data-f="${i}" aria-pressed="${i === faceFruit()}" aria-label="${FRUITS[i][0]}"><canvas></canvas></button>`).join('');
  $('pfFace').querySelectorAll('canvas').forEach((c, i) => drawIcon(c, i));
  const rows = [['혼자 하기 최고', best ? best.toLocaleString() + '점' : '-'], ['대전', `${prog.wins}승 ${lost}패`], ['연승', prog.streak > 1 ? `${prog.streak}연승 중 · 최고 ${prog.bestStreak}` : prog.bestStreak ? `최고 ${prog.bestStreak}연승` : '-'], ['만든 수박', prog.made[10] + '개'], ['업적', `${ACH.filter((a) => prog.ach[a[0]]).length} / ${ACH.length}`], ['연구소 발견', `${Object.keys(dexNow().lab).length} / ${RECIPES.length}`], ['협동 별', growth().stars + '개']];
  for (const [k, n] of [['chaos', '카오스 최고'], ['lab', '연구소 최고'], ['time', '타임어택 최고']]) if (getBest(k)) rows.push([n, getBest(k).toLocaleString() + '점']);
  $('pfR').innerHTML = rows.map(([a, b]) => `<div><span>${a}</span><b>${b}</b></div>`).join('');
  const box = $('pfF');
  box.innerHTML = rec.length || om.length ? '<h2>친구와의 전적</h2><p class="sub">서로의 기기에서 센 기록이라 공식 순위에는 쓰지 않아요</p>' : '';
  for (const [n, e] of rec) {
    const d = document.createElement('div');
    d.className = 'fr';
    box.append(d);
    friendCard(d, n, e);
  }
  for (const [k, e] of om) {
    const d = document.createElement('div');
    d.className = 'fr';
    d.innerHTML = '<b></b><span></span><small>과일 오목</small>';
    d.children[0].textContent = k.slice(5);
    d.children[1].textContent = recordText(e.r);
    box.append(d);
  }
  $('pfAcc').hidden = !ACCOUNT.ready;
  if (ACCOUNT.ready) drawAccount();
}
$('chip').onclick = openProfile;
$('pfBack').onclick = () => showScreen('home');
$('pfFace').onclick = (e) => {
  const b = e.target.closest('[data-f]');
  if (!b) return;
  store.set('fp-face', +b.dataset.f);
  drawProfile();
  bounceElement($('pfC'));
  if (me_) ACCOUNT.updateProfile({ fruit: +b.dataset.f });
};
$('pfN').onchange = () => {
  $('nick').value = $('pfN').value.trim().slice(0, 10) || myNick();
  $('nick').oninput();
  if (me_) ACCOUNT.updateProfile({ nickname: myNick() }).then((r) => r.ok || say_(r.error));
  drawProfile();
};

/* ---------- 계정과 친구(서버가 설정되어 있을 때만) ---------- */
const say_ = (t) => ($('acMsg').textContent = t || '');
const btn_ = (t, k, id, cls = '') => `<button class="mini ${cls}" data-a="${k}" data-id="${id}">${t}</button>`;
/** 서버가 준 글자는 그대로 화면 코드에 넣지 않는다 */
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
const okId = (s) => (/^FP-\d{8}$/.test(s) ? s : '');
const person = (q, btns, extra = '') => `<div class="ps"><canvas data-f="${Math.min(10, Math.max(0, q.fruit | 0))}"></canvas><div><b>${esc(q.nickname)}</b><small>${okId(q.publicId)} · Lv ${q.level | 0}${extra}</small></div><span>${btns}</span></div>`;
async function drawAccount() {
  const r = await ACCOUNT.me();
  if (view !== 'profile') return;
  me_ = r.ok ? r.data : null;
  $('acIn').hidden = !!me_;
  $('acOn').hidden = !me_;
  if (!me_) return say_(r.data?.code === 'login' ? '' : r.error);
  $('pfId').textContent = me_.publicId;
  $('pfNote').textContent = 'ID는 바뀌지 않아요. 친구에게 알려 주면 찾을 수 있어요.';
  const imp = await ACCOUNT.importGuest();
  if (imp.ok && imp.data?.status === 'conflict') {
    $('acAsk').hidden = false;
    $('acAsk').dataset.id = imp.data.importId;
  }
  ACCOUNT.saveDiscoveries([...Object.keys(dexNow().lab).map((id) => 'lab:' + id), ...STAGES.filter((s) => growth().stars >= s.need).map((s) => 'coop:' + s.id)]);
  ACCOUNT.setPresence('online');
  drawFriends();
}
const PRES = { online: '접속 중', playing: '게임 중', offline: '꺼짐' };
async function drawFriends() {
  const [r, inv] = [await ACCOUNT.friends(), await ACCOUNT.invites()];
  if (!r.ok) return say_(r.error);
  const d = r.data,
    part = (t, list, f) => (list?.length ? `<h2>${t}</h2>` + list.map(f).join('') : ''),
    room = match.host && peerLink.code;
  $('acList').innerHTML =
    part('방 초대', inv.ok ? inv.data || [] : [], (q) => person(q.from || q, `<button class="mini go" data-a="join" data-id="${/^[A-Z0-9]{6}$/.test(q.roomCode) ? q.roomCode : ''}">들어가기</button>`)) +
    part('받은 친구 신청', d.incoming, (q) => person(q, btn_('수락', 'accept', okId(q.publicId), 'go') + btn_('거절', 'decline', okId(q.publicId)))) +
    part('단짝 신청이 왔어요', d.coupleIncoming, (q) => person(q, btn_('좋아요', 'cAccept', okId(q.publicId), 'go') + btn_('거절', 'cDecline', okId(q.publicId)))) +
    (d.couple ? `<h2>단짝</h2>` + person(d.couple, btn_('해제', 'cRelease', ''), ` · ${dateText(new Date(d.couple.since))}부터`) : '') +
    part('친구', d.friends, (q) => person(q, (room ? btn_('초대', 'invite', okId(q.publicId), 'go') : '') + (!d.couple && !d.coupleOutgoing?.length ? btn_('단짝 신청', 'couple', okId(q.publicId)) : '') + btn_('끊기', 'remove', okId(q.publicId)) + btn_('차단', 'block', okId(q.publicId)), ' · ' + (PRES[q.presence] || PRES.offline))) +
    part('보낸 신청', d.outgoing, (q) => person(q, btn_('취소', 'cancel', okId(q.publicId)))) +
    part('차단한 사람', d.blocked, (q) => person(q, btn_('풀기', 'unblock', okId(q.publicId))));
  for (const c of $('acList').querySelectorAll('canvas')) drawIcon(c, +c.dataset.f);
}
const ACTS = { accept: 'accept', decline: 'decline', cancel: 'cancel', remove: 'remove', block: 'block', unblock: 'unblock', request: 'request', couple: 'coupleRequest', cAccept: 'coupleAccept', cDecline: 'coupleDecline', cRelease: 'coupleRelease' };
$('pfAcc').onclick = async (e) => {
  const b = e.target.closest('[data-a]');
  if (!b) return;
  const { a, id } = b.dataset;
  // 되돌리기 어려운 것은 한 번 더 눌러야 한다
  if (['remove', 'block', 'cRelease'].includes(a) && !b.dataset.sure) {
    b.dataset.sure = 1;
    b.textContent = '정말요?';
    return setTimeout(() => b.isConnected && (delete b.dataset.sure, drawFriends()), 3000);
  }
  if (a === 'join') return id && (showScreen('lobby'), lobbyDraw(), enter(id));
  b.disabled = true;
  let r;
  if (a === 'google' || a === 'apple') r = await ACCOUNT.signIn(a);
  else if (a === 'out') (r = await ACCOUNT.signOut()), (me_ = null), drawProfile();
  else if (a === 'server' || a === 'incoming') {
    r = await ACCOUNT.resolveImport($('acAsk').dataset.id, a);
    if (r.ok) $('acAsk').hidden = true;
  } else if (a === 'find') {
    r = await ACCOUNT.search($('acFind').value);
    if (r.ok) $('acFound').innerHTML = r.data ? person(r.data, btn_('친구 신청', 'request', okId(r.data.publicId), 'go')) : '<p class="sub">그 ID를 가진 친구를 찾지 못했어요</p>';
    for (const c of $('acFound').querySelectorAll('canvas')) drawIcon(c, +c.dataset.f);
  } else if (a === 'invite') r = await ACCOUNT.invite(id, peerLink.code);
  else r = await ACCOUNT[ACTS[a]](id);
  b.disabled = false;
  say_(r.ok ? (a === 'invite' ? '초대를 보냈어요' : a === 'request' ? '친구 신청을 보냈어요' : '') : r.error);
  if (r.ok && ACTS[a]) drawFriends();
};
if (ACCOUNT.ready) setInterval(() => me_ && !document.hidden && ACCOUNT.setPresence(game || mini ? 'playing' : 'online'), 60000);
