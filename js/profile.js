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
const levelAt = (l) => 50 * (l - 1) * (l - 1) + 30 * (l - 1);
/** 레벨은 실제 기록에서 바로 계산한다: 따로 쌓지 않으므로 두 번 받을 수 없다 */
function levelNow() {
  const xp = prog.games * 10 + prog.wins * 15 + Math.floor(prog.merges / 40) + Object.keys(prog.ach).length * 20 + Object.keys(dexNow().lab).length * 60 + growth().stars * 30 + Math.max(0, prog.qd | 0) * 20 + (festTotal() + leagueStars()) * 25 + dayGifts().length * DAY_GIFT,
    at = levelAt;
  let l = 1;
  while (l < 99 && xp >= at(l + 1)) l++;
  return { l, xp, from: at(l), to: at(l + 1) };
}

checkWear();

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
  $('pfT').textContent = titleOf(L.l);
  $('pfX').style.width = ((L.xp - L.from) / (L.to - L.from)) * 100 + '%';
  $('pfId').textContent = me_ ? me_.publicId : '임시 프로필 · 이 기기에만 저장돼요';
  $('pfNote').textContent = me_ ? 'ID는 바뀌지 않아요. 친구에게 알려 주면 찾을 수 있어요.' : '휴대폰을 바꾸면 기록이 따라가지 않아요. ' + (ACCOUNT.ready ? '아래에서 로그인하거나 기록 옮기기를 쓰면 돼요.' : '아래의 기록 옮기기로 가져갈 수 있어요.');
  $('pfFace').innerHTML = FRUITS.slice(0, 11).map((_, i) => `<button data-f="${i}" aria-pressed="${i === faceFruit()}" aria-label="${FRUITS[i][0]}"><canvas></canvas></button>`).join('');
  $('pfFace').querySelectorAll('canvas').forEach((c, i) => drawIcon(c, i));
  const rows = [['혼자 하기 최고', best ? best.toLocaleString() + '점' : '-'], ['대전', recordText([prog.wins, lost, prog.draws | 0])], ['연승', prog.streak > 1 ? `${prog.streak}연승 중 · 최고 ${prog.bestStreak}` : prog.bestStreak ? `최고 ${prog.bestStreak}연승` : '-'], ['만든 수박', prog.made[10] + '개'], ['업적', `${ACH.filter((a) => prog.ach[a[0]]).length} / ${ACH.length}`], ['연구소 발견', `${Object.keys(dexNow().lab).length} / ${RECIPES.length}`], ['협동 별', growth().stars + '개']];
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
  drawKeep();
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
  CLOUD.touch();
  if (me_) ACCOUNT.updateProfile({ fruit: +b.dataset.f });
};
$('pfN').onchange = () => {
  $('nick').value = $('pfN').value.trim().slice(0, 10) || myNick();
  $('nick').oninput();
  CLOUD.touch();
  if (me_) ACCOUNT.updateProfile({ nickname: myNick() }).then((r) => r.ok || say_(r.error));
  drawProfile();
};

/* ---------- 계정(서버가 설정되어 있을 때만) ---------- */
const say_ = (t) => document.querySelectorAll('.acMsg').forEach((e) => (e.textContent = t || ''));
const btn_ = (t, k, id = '', cls = '') => `<button class="mini ${cls}" data-a="${k}" data-id="${id}">${t}</button>`;
/** 서버가 준 글자는 그대로 화면 코드에 넣지 않는다 */
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
const okId = (s) => (/^FP-\d{8}$/.test(s) ? s : '');
const person = (q, btns, extra = '') => `<div class="ps"><canvas data-f="${Math.min(10, Math.max(0, q.fruit | 0))}"></canvas><div><b>${esc(q.nickname)}</b><small>${okId(q.publicId)} · Lv ${q.level | 0}${extra}</small></div><span>${btns}</span></div>`;
const paintFaces = (el) => {
  for (const c of el.querySelectorAll('canvas[data-f]')) drawIcon(c, +c.dataset.f);
};
let session_ = null; // {signedIn, guest, providers}
const SYNC_TEXT = { off: '이 휴대폰에만 저장돼요', signedOut: '로그인하지 않았어요', ok: '계정에 저장됐어요', pending: '저장할 것이 남아 있어요', error: '저장하지 못했어요' };
/** 설정 화면에 보여 줄 계정 상태 */
function accountInfo() {
  const c = CLOUD.status();
  return { state: c.state, text: c.state === 'error' && c.error ? c.error : SYNC_TEXT[c.state] || SYNC_TEXT.off, at: c.at || null, id: me_?.publicId || null };
}
/** 다른 기기의 기록을 합친 뒤 화면에서 쓰는 값을 다시 읽는다 */
CLOUD.onapply = (keys) => {
  if (keys.includes('suika-ch')) myChar = Math.min(CHARS.length - 1, Math.max(0, store.get('suika-ch', 0) | 0));
  if (keys.includes('suika-nick'))
    try {
      nick = localStorage.getItem('suika-nick') || nick;
      $('nick').value = nick;
      tab.set('fp-nick', nick);
    } catch {}
  if (keys.includes('fp-rule')) setRule(store.get('fp-rule', 'pang') === 'classic' ? 'classic' : 'pang');
  if (keys.includes('suika-prog')) applySkin(prog.skin);
  if (view === 'home') showScreen('home');
  if (view === 'profile') drawProfile();
};
/** 기록을 맞추고 결과를 화면에 알린다. 묻거나 되돌릴 일이 있으면 그때만 물어본다 */
async function syncNow(show) {
  if (show) say_('기록을 맞추는 중이에요');
  const r = await CLOUD.sync();
  if (r.ok) {
    say_(show ? '기록을 맞췄어요' : '');
    const l = levelNow();
    ACCOUNT.publishStats({ level: l.l, exp: l.xp, bestSolo: getBest('solo'), wins: prog.wins });
  } else if (r.data?.code === 'other_account') $('acAsk').hidden = false;
  else if (show || !['network', 'busy', 'login'].includes(r.data?.code)) say_(r.error);
  return r;
}
/** 다른 앱(카카오톡 등) 안에서 열린 화면인지. 구글은 이런 화면에서의 로그인을 막고, 홈 화면에 추가할 수도 없다 */
const UA_ = navigator.userAgent,
  IN_APP = /KAKAOTALK|NAVER\(|Instagram|FBAN|FBAV|Line\/|DaumApps/i.test(UA_),
  OUT_TO = /Android/.test(UA_) ? '크롬으로' : '사파리로';
/** 사파리나 크롬으로 다시 여는 주소를 만든다. 카카오톡과 라인은 정해진 방법이 있고, 안드로이드는 크롬을 바로 부른다. 방법이 없는 앱은 null */
const outWay = !IN_APP
  ? null
  : /KAKAOTALK/i.test(UA_)
    ? (u) => 'kakaotalk://web/openExternal?url=' + encodeURIComponent(u)
    : /Line\//i.test(UA_)
      ? (u) => (u.searchParams.set('openExternalBrowser', 1), u.href)
      : /Android/.test(UA_)
        ? (u) => 'intent://' + u.href.replace(/^https?:\/\//, '') + '#Intent;scheme=https;package=com.android.chrome;end'
        : null;
function outGo(u) {
  location.href = u;
}
/**
 * 다른 앱 안의 화면에서 나가 사파리나 크롬으로 연다. go: 열고 나서 할 것(js/game.js의 ?go=).
 * 저쪽은 저장 공간이 달라서, 하던 기록이 있으면 주소의 # 뒤에 붙여 보낸다. # 뒤는 서버로 가지 않는다. 받는 쪽은 js/keep.js의 askCarry
 */
async function goOut(go) {
  const u = new URL(location.origin + location.pathname),
    t = prog.games > 0 ? await MOVE.pack().catch(() => '') : '';
  u.searchParams.set('go', go);
  if (t && t.length < 12000) u.hash = 'save=' + t;
  outGo(outWay(u));
  setTimeout(() => !document.hidden && notice(`${OUT_TO} 열리지 않았나요?`, /Android/.test(UA_) ? '오른쪽 위 메뉴에서 ‘다른 브라우저로 열기’를 눌러 주세요.' : '화면에 있는 공유 단추를 누르고 사파리를 골라 주세요.'), 2500);
}
const ACC_HTML = `<h2>계정</h2>
  <div id="acIn"><p class="sub">로그인하면 휴대폰을 바꿔도 기록을 가져올 수 있고, 친구를 찾을 수 있어요. 지금까지의 기록은 그대로 옮겨져요.</p><div class="stack">${IN_APP ? '<div class="ask"><b>지금 화면에서는 구글 로그인을 할 수 없어요</b><p class="sub">카카오톡 같은 앱 안에서 열린 화면이에요. ' + (outWay ? `${OUT_TO} 열면 할 수 있어요. 여기서 한 기록도 함께 가져가요.</p></div><button class="go" data-a="ext">${OUT_TO} 열기</button>` : '공유 단추나 메뉴에서 사파리로 열어 주세요.</p></div>') : '<button class="go" data-a="google">Google로 계속하기</button>' + (window.FP_SUPABASE?.providers?.includes('apple') ? '<button class="alt" data-a="apple">Apple로 계속하기</button>' : '')}</div><p class="sub">로그인하면 이메일과 게임 기록이 서버에 저장돼요. <a href="privacy.html" target="_blank" rel="noopener">개인정보 안내</a></p></div>
  <div id="acOff" hidden><div class="ask"><b>지금은 계정을 확인하지 못했어요</b><p class="sub">로그인은 그대로 남아 있어요. 인터넷에 연결되면 저절로 이어지고, 그동안의 기록은 이 휴대폰에 저장돼요.</p><button class="alt" data-a="again">다시 확인하기</button></div></div>
  <div id="acOn" hidden>
    <div class="ask" id="acAsk" hidden><b>이 휴대폰에 다른 계정의 기록이 있어요</b><p class="sub">합치면 두 기록 가운데 좋은 쪽이 모두 남아요. 계정 기록만 쓰면 이 휴대폰의 기록은 사본으로 남겨 둬요.</p><div class="row2"><button class="alt" data-a="merge">합치기</button><button class="alt" data-a="replace">계정 기록만 쓰기</button></div></div>
    <p class="sub" id="acSync"></p>
    <div class="row2"><button class="alt" data-a="sync">지금 맞추기</button><button class="alt" data-a="hist">예전 기록 보기</button></div>
    <div id="acHist"></div>
    <button class="alt" data-a="out">로그아웃</button>
    <button class="txt" data-a="del">계정 지우기</button>
    <div class="ask" id="acDel" hidden><b>계정을 지울까요?</b><p class="sub">서버에 있는 기록, 친구, 단짝이 모두 지워지고 되돌릴 수 없어요. 이 휴대폰의 기록은 남아요. 지우려면 내 ID를 그대로 적어 주세요.</p><div class="row2"><input id="acDelId" autocomplete="off" maxlength="14"><button class="alt" data-a="delOk">지우기</button></div></div>
  </div>
  <p class="sub acMsg" role="status"></p>`;
async function drawAccount() {
  if (!$('acIn')?.dataset.v2) ($('pfAcc').innerHTML = ACC_HTML), ($('acIn').dataset.v2 = 1);
  const s = await ACCOUNT.session(),
    r = !s.ok ? s : s.data?.signedIn ? await ACCOUNT.me() : { ok: false, data: { code: 'login' } },
    off = !r.ok && ACCOUNT.hasSession() && ['network', 'load', 'server'].includes(r.data?.code); // 로그인은 되어 있는데 서버에 닿지 않음
  session_ = s.data;
  me_ = r.ok ? r.data : off ? me_ : null;
  if (view !== 'profile') return;
  $('acIn').hidden = !!me_ || off;
  $('acOff').hidden = !off;
  $('acOn').hidden = !me_ || off;
  if (!me_ || off) return say_(off || r.data?.code === 'login' ? '' : r.error);
  $('pfId').textContent = me_.publicId;
  $('pfNote').textContent = 'ID는 바뀌지 않아요. 친구에게 알려 주면 찾을 수 있어요. ID만으로는 아무도 로그인할 수 없어요.';
  await syncNow();
  const a = accountInfo();
  $('acSync').textContent = a.text + (a.at ? ` · ${dateText(a.at)} ${new Date(a.at).toTimeString().slice(0, 5)}` : '');
}
const ACC_DO = {
  ext: () => goOut('rec'),
  again: () => drawAccount().then(() => ({ ok: true })),
  google: () => ACCOUNT.signIn('google'),
  apple: () => ACCOUNT.signIn('apple'),
  out: async () => {
    const r = await ACCOUNT.signOut();
    if (r.ok) (me_ = null), forgetPals(), drawProfile();
    return r;
  },
  sync: () => syncNow(true),
  merge: () => CLOUD.resolveAccount('merge').then((r) => (r.ok && ($('acAsk').hidden = true), r)),
  replace: () => CLOUD.resolveAccount('replace').then((r) => (r.ok && ($('acAsk').hidden = true), r)),
  hist: async () => {
    const r = await ACCOUNT.saveHistory();
    if (r.ok) $('acHist').innerHTML = r.data.length ? r.data.map((h) => `<div class="ps"><div><b>${dateText(h.savedAt)} ${esc(new Date(h.savedAt).toTimeString().slice(0, 5))}</b><small>${Math.ceil(h.bytes / 1024)}KB</small></div>${btn_('이때로 되돌리기', 'back', esc(h.id))}</div>`).join('') : '<p class="sub">아직 예전 기록이 없어요</p>';
    return r;
  },
  back: (id) => CLOUD.restoreServer(id),
  del: async () => (($('acDel').hidden = !$('acDel').hidden), { ok: true }),
  delOk: async () => {
    const r = await ACCOUNT.deleteAccount($('acDelId').value);
    if (r.ok) {
      CLOUD.forget();
      me_ = null;
      forgetPals();
      drawProfile();
      toast('계정을 지웠어요', r.data?.loginRemoved ? '서버의 기록과 로그인 정보를 모두 지웠어요' : '기록은 모두 지웠어요. 로그인 정보는 운영자가 지울게요', 4);
    }
    return r;
  },
};
/** 되돌리기 어려운 단추는 한 번 더 눌러야 한다. 처음 눌렀으면 true */
function askTwice(b, list) {
  if (!list.includes(b.dataset.a) || b.dataset.sure) return false;
  const old = b.textContent;
  b.dataset.sure = 1;
  b.textContent = '정말요?';
  setTimeout(() => b.isConnected && (delete b.dataset.sure, (b.textContent = old)), 3000);
  return true;
}
$('pfAcc').onclick = async (e) => {
  const b = e.target.closest('[data-a]');
  if (!b || askTwice(b, ['back', 'delOk', 'replace', 'out'])) return;
  b.disabled = true;
  const r = await ACC_DO[b.dataset.a]?.(b.dataset.id);
  if (b.isConnected) b.disabled = false;
  if (r && !r.ok) say_(r.error);
};

/* ---------- 친구 화면 ---------- */
const PRES = { online: '접속 중', playing: '게임 중', offline: '꺼짐' };
const MODE_ASK = { pang: '대전', coop: '협동', omok: '오목' };
/** 서버 없이도 되는 것: 링크·QR 초대, 이 기기에서 센 함께한 기록. 서버가 있으면 그 아래에 친구 기능이 더해진다 */
function openFriends() {
  showScreen('friends');
  const el = $('frBody'),
    rec = Object.entries(store.get('suika-rec', {})).sort((a, b) => b[1].at - a[1].at).slice(0, 8);
  el.innerHTML = `<div class="stack"><button class="go" data-a="room">방 만들고 초대하기</button></div>
    <p class="sub note">링크나 QR을 보내면 친구는 로그인 없이 바로 들어와요.</p>
    <div id="frDare">${dareList()}</div>
    <div id="frOn"></div>
    <h2>최근에 같이 한 친구</h2><div id="frRec">${rec.length ? '' : '<p class="sub">아직 없어요. 첫 판을 같이 해 보세요!</p>'}</div>
    <p class="sub acMsg" role="status"></p>`;
  for (const [n, e] of rec) {
    const d = document.createElement('div');
    d.className = 'fr';
    $('frRec').append(d);
    friendCard(d, n, e);
  }
  for (const c of $('frDare').querySelectorAll('canvas')) drawChar(c, +c.dataset.ch, 1);
  if (ACCOUNT.ready) drawFriends();
  else $('frOn').innerHTML = '<p class="sub note">친구 찾기와 친구 목록은 계정 기능이 열리면 쓸 수 있어요. 지금은 초대 링크로 만나 주세요.</p>';
}
async function drawFriends() {
  session_ = (await ACCOUNT.session()).data;
  if (view !== 'friends') return;
  if (!session_?.signedIn) return void ($('frOn').innerHTML = '<div class="ask"><b>로그인하면 친구를 찾을 수 있어요</b><p class="sub">친구 ID로 찾고, 접속 중인지 보고, 바로 초대할 수 있어요.</p><button class="go" data-a="login">로그인하러 가기</button></div>');
  me_ ||= (await ACCOUNT.me()).data;
  const [r, inv, board, pair] = await Promise.all([ACCOUNT.friends(), ACCOUNT.invites(), ACCOUNT.friendBoard(), ACCOUNT.coupleStats()]);
  if (view !== 'friends') return;
  if (!r.ok) return say_(r.error);
  for (const k of ['friends', 'incoming', 'outgoing', 'blocked']) pals[k] = r.data[k] || [];
  pals.at = Date.now();
  if (inv.ok) pals.invites = inv.data || [];
  drawPals();
  const d = r.data,
    part = (t, list, f) => (list?.length ? `<h2>${t}</h2>` + list.map(f).join('') : ''),
    id = (q) => okId(q.publicId),
    p = pair.ok ? pair.data : null,
    canPair = !d.couple && !d.coupleOutgoing?.length;
  $('frOn').innerHTML =
    `<p class="myid">내 ID <b>${okId(me_?.publicId)}</b>${btn_('복사', 'copy')}</p><button class="alt" data-a="mylink">내 친구 링크 보내기</button><div class="row2"><input id="acFind" aria-label="친구 ID" placeholder="FP-12345678" maxlength="14" autocomplete="off" inputmode="numeric"><button class="go" data-a="find">찾기</button></div><div id="acFound"></div>` +
    part('방 초대가 왔어요', inv.ok ? inv.data || [] : [], (q) => person(q.from || q, btn_('들어가기', 'join', /^[A-Z0-9]{6}$/.test(q.roomCode) ? q.roomCode : '', 'go'), ` · ${MODE_ASK[q.mode] || '대전'}`)) +
    part('받은 친구 신청', d.incoming, (q) => person(q, btn_('수락', 'accept', id(q), 'go') + btn_('거절', 'decline', id(q)))) +
    part('단짝 신청이 왔어요', d.coupleIncoming, (q) => person(q, btn_('좋아요', 'cAccept', id(q), 'go') + btn_('거절', 'cDecline', id(q)))) +
    (d.couple
      ? `<h2>단짝</h2>${person(d.couple, btn_('해제', 'cRelease'), p ? ` · ${esc(p.title || '')}` : '')}` +
        (p ? `<div class="pair"><div><b>${p.days | 0}일</b><span>함께한 날</span></div><div><b>${p.plays | 0}번</b><span>같이 한 판</span></div><div><b>${p.coop?.melons | 0}개</b><span>함께 만든 수박</span></div><div><b>${p.versus?.wins | 0}:${p.versus?.losses | 0}</b><span>맞대결</span></div></div>` + (p.achievements || []).map((a) => `<div class="goal${a.done ? ' done' : ''}"><b>${a.done ? '✓ ' : ''}${esc(a.name)}</b><u><s style="width:${Math.min(100, (a.now / a.goal) * 100 || 0)}%"></s></u><small>${a.now | 0} / ${a.goal | 0}</small></div>`).join('') : '')
      : '') +
    part('친구', d.friends, (q) => person(q, Object.entries(MODE_ASK).map(([k, n]) => btn_(n, 'invite:' + k, id(q), k === 'pang' ? 'go' : '')).join('') + btn_('더 보기', 'more', id(q)), ' · ' + (PRES[q.presence] || PRES.offline)) + `<div class="more_" id="m-${id(q)}" hidden>${canPair ? btn_('단짝 신청', 'couple', id(q)) : ''}${btn_('친구 끊기', 'remove', id(q))}${btn_('차단', 'block', id(q))}<p class="sub"></p></div>`) +
    part('보낸 신청', d.outgoing, (q) => person(q, btn_('취소', 'cancel', id(q)))) +
    (board.ok && board.data?.rows?.length > 1 ? '<h2>친구 순위</h2><p class="sub">혼자 하기 최고 점수예요. 각자의 휴대폰에서 보낸 기록이라 공식 순위는 아니에요.</p>' + board.data.rows.slice().sort((a, b) => b.bestSolo - a.bestSolo).map((q, i) => `<div class="rk${q.me ? ' me' : ''}"><i>${i + 1}</i><canvas data-f="${Math.min(10, Math.max(0, q.fruit | 0))}"></canvas><b>${esc(q.nickname)}</b><span>${(q.bestSolo | 0).toLocaleString()}점</span></div>`).join('') : '') +
    part('차단한 사람', d.blocked, (q) => person(q, btn_('풀기', 'unblock', id(q))));
  paintFaces($('frOn'));
}
const ACTS = { accept: 'accept', decline: 'decline', cancel: 'cancel', remove: 'remove', block: 'block', unblock: 'unblock', request: 'request', couple: 'coupleRequest', cAccept: 'coupleAccept', cDecline: 'coupleDecline', cRelease: 'coupleRelease' };
const NEXT_ACT = { accept: '이제 친구예요!', request: '친구 신청을 보냈어요', couple: '단짝 신청을 보냈어요. 상대가 받아 주면 단짝이 돼요', cAccept: '단짝이 됐어요!' };
/** 방을 열고(이미 있으면 그대로) 친구에게 초대를 보낸다 */
async function inviteFriend(id, mode) {
  if (!match.host || !peerLink.code) {
    match.gm = mode;
    hostRoom();
    for (let i = 0; i < 60 && !peerLink.code; i++) await new Promise((ok) => setTimeout(ok, 200));
    if (!peerLink.code) return { ok: false, error: '방을 만들지 못했어요' };
    match.gm = mode;
    match.picked = true;
    sendState({ gm: mode });
    waitDraw();
  }
  return ACCOUNT.invite(id, peerLink.code, mode);
}
$('frBody').onclick = async (e) => {
  const b = e.target.closest('[data-a]');
  if (!b) return;
  const { a, id } = b.dataset;
  if (a === 'room') return withTutorial(() => hostRoom());
  if (a === 'dare') return withTutorial(() => startDare(id));
  if (a === 'login') return openProfile();
  if (a === 'mylink') return shareMyLink(b);
  if (a === 'join') return id && enter(id);
  if (a === 'copy') {
    try {
      await navigator.clipboard.writeText(me_.publicId);
      b.textContent = '복사했어요';
    } catch {}
    return;
  }
  if (a === 'more') {
    const m = $('m-' + id);
    m.hidden = !m.hidden;
    if (m.hidden) return;
    const r = await ACCOUNT.friendStats(id);
    if (r.ok) m.querySelector('p').textContent = `같이 ${r.data.plays | 0}판 · 맞대결 ${r.data.versus.wins | 0}승 ${r.data.versus.losses | 0}패 · 협동 성공 ${r.data.coop.success | 0}번`;
    return;
  }
  if (askTwice(b, ['remove', 'block', 'cRelease'])) return;
  b.disabled = true;
  let r;
  if (a === 'find') {
    r = await ACCOUNT.search($('acFind').value);
    if (r.ok) $('acFound').innerHTML = r.data ? person(r.data, btn_('친구 신청', 'request', okId(r.data.publicId), 'go')) : '<p class="sub">그 ID를 가진 친구를 찾지 못했어요</p>';
    paintFaces($('acFound'));
  } else if (a.startsWith('invite:')) {
    r = await inviteFriend(id, a.slice(7));
    if (r.ok) $('wSub').textContent = '초대를 보냈어요. 친구가 들어오면 여기에 보여요';
  } else r = await ACCOUNT[ACTS[a]](id);
  if (b.isConnected) b.disabled = false;
  if (r.ok && ACTS[a]) await drawFriends();
  say_(r.ok ? NEXT_ACT[a] || '' : r.error);
};

/* ---------- 켤 때와 판이 끝날 때 ---------- */
/** 경기가 끝나면 부른다. 계정이 있으면 5초 뒤 저장되고, 상대도 친구 계정이면 서로의 기록으로 남는다 */
function afterMatch(info) {
  CLOUD.touch();
  const op = info?.opponent && okId(info.opponent);
  if (!me_ || !op) return;
  if (info.coop) ACCOUNT.reportCoop({ matchKey: info.key, partner: op, mission: info.mission, success: info.success, score: info.score, melons: info.melons });
  else ACCOUNT.reportMatch({ matchKey: info.key, opponent: op, mode: info.mode, result: info.result, myScore: info.my, opponentScore: info.his });
}
/** 저장된 로그인을 조용히 되살린다. 인터넷이 없어서 못 했으면 연결될 때 다시 한다 */
let waking = false;
async function wakeAccount() {
  if (me_ || waking || !ACCOUNT.hasSession()) return;
  waking = true;
  const r = await ACCOUNT.me();
  waking = false;
  if (!r.ok) return;
  me_ = r.data;
  ACCOUNT.setPresence(game || mini ? 'playing' : 'online');
  pullPals(true);
  await syncNow();
  ACCOUNT.saveDiscoveries([...Object.keys(dexNow().lab).map((id) => 'lab:' + id), ...STAGES.filter((s) => growth().stars >= s.need).map((s) => 'coop:' + s.id)]);
}
if (ACCOUNT.ready) {
  const start = async () => {
    const back = await ACCOUNT.redirectResult();
    if (!back.ok && back.error) toast('로그인하지 못했어요', back.error, 4);
    await wakeAccount();
  };
  // 뒤에 오는 파일(social.js 등)까지 모두 읽은 다음에 시작한다
  if (ACCOUNT.hasSession()) document.readyState === 'loading' ? addEventListener('DOMContentLoaded', start, { once: true }) : start();
  addEventListener('online', () => setTimeout(wakeAccount, 1500));
  setInterval(() => (me_ ? !document.hidden && ACCOUNT.setPresence(game || mini ? 'playing' : 'online') : navigator.onLine && !document.hidden && wakeAccount()), 60000);
}
