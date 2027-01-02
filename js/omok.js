/**
 * 과일 오목 화면과 온라인. 규칙은 omok-rules.js에 있다.
 * 온라인은 대전과 같은 방을 쓴다. 방장의 기록(log)이 기준이고, 친구는 자기 차례에 한 수를 덧붙여 보낸다
 */
const OMOK_TURN = 30; // 온라인에서 한 번 두는 시간(초)
const OMOK_SLICE = 5; // 컴퓨터가 한 프레임에 생각하는 시간(ms)
const OMOK_AI = ['느긋한 블루베리', '꾸준한 귤', '매서운 수박', '과일 도사'];
let mini = null;

/* ---------- 상대별 전적 ---------- */
const omokRecords = () => {
  const o = store.get('fp-omok', null);
  return o && o.v === 1 && o.r && typeof o.r === 'object' ? o : { v: 1, r: {} };
};
const omokRecord = (key) => {
  const r = omokRecords().r[key]?.r;
  return Array.isArray(r) && r.length === 3 ? r : [0, 0, 0];
};
/** 사람과 둔 기록, 최근부터. 사람마다 더한다(js/people.js) */
function omokFriends() {
  const all = recAll(),
    by = {};
  for (const [k, e] of Object.entries(omokRecords().r)) {
    if (!k.startsWith('nick:') || !Array.isArray(e.r)) continue;
    const root = rootOf(all, k.slice(5)),
      s = (by[root] ||= { n: all[root]?.n || (isNickKey(root) ? root : '친구'), r: [0, 0, 0], at: 0 });
    e.r.forEach((v, i) => (s.r[i] += v | 0));
    s.at = Math.max(s.at, e.at || 0);
  }
  return Object.values(by).sort((a, b) => b.at - a.at);
}
/** 온라인 상대와의 결과를 남기고 그 사람과의 합계를 돌려준다 */
function saveOmokFriend(w, res) {
  const s = editRec(w, (e) => (e.at = Date.now()));
  saveOmok('nick:' + s.key, res);
  return s.keys.reduce((r, k) => r.map((v, i) => v + omokRecord('nick:' + k)[i]), [0, 0, 0]);
}
/** res: 0 이김, 1 짐, 2 비김 */
function saveOmok(key, res) {
  const o = omokRecords(),
    r = [...omokRecord(key)];
  r[res]++;
  o.r[key] = { r, at: Date.now() };
  o.r = Object.fromEntries(Object.entries(o.r).sort((a, b) => b[1].at - a[1].at).slice(0, 40));
  store.set('fp-omok', o);
  return r;
}

/* ---------- 시작 ---------- */
/** o.lim 한 수 제한 시간(0이면 없음, 온라인은 늘 30초), o.face 한 폰으로 둘이 할 때 마주 보는지 */
function startOmok(mode, o) {
  const seed = o.seed ?? (Math.random() * 1e9) | 0,
    n = o.seats.length;
  closeOmokView(); // 복기를 보는 사이에 다음 판이 시작됐다
  showScreen('mplay');
  omokTables(); // 컴퓨터가 읽을 모양표는 준비 시간에 미리 만든다
  // 같은 과일 친구를 고른 사람이 있어도 돌이 구별되도록 겹치지 않게 바꾼다(자리 순서대로)
  const used = new Set(),
    seats = o.seats.map((q) => {
      let c = q.c;
      while (used.has(c)) c = (c + 1) % CHARS.length;
      used.add(c);
      return { ...q, c };
    });
  mini = {
    kind: 'omok', mode, seats, seed, o,
    my: Math.max(0, seats.findIndex((q) => q.id === (mode === 'online' ? peerLink.id : 'me'))),
    t: -3, t0: Date.now() + 3000, live: false, done: false,
    rem: {}, // 온라인: 다른 사람의 최신 기록
    left: new Set(), // 방장: 나간 사람
    out: [], // 나간 사람의 자리번호
    log: [], first: mode === 'online' ? (o.first ?? seed) % n : o.first ?? 0, pick: -1, turnAt: 0, win: null,
    lim: mode === 'online' ? OMOK_TURN : OMOK_LIMITS.includes(o.lim) ? o.lim : 0,
    spent: 0, // 한 기기에서 하는 판: 이번 수에 쓴 시간(초)
    face: mode === 'local' && n === 2 && !!o.face,
    touch: null, // 손가락을 대고 있는 자리(돋보기)
    shake: null, // 둘 수 없는 자리를 눌러 도리도리하는 돌
    think: null, // 컴퓨터가 생각하는 중
    note: null, // 잠깐 보여 주는 안내
    shown: '', // 마지막으로 그린 모습(달라진 것이 없으면 다시 그리지 않는다)
  };
  $('mT').textContent = '';
  $('mSay').hidden = omokNo.hidden = true;
  $('mplay').classList.toggle('face', mini.face);
  omokGo2.hidden = !mini.face;
  $('mriv').innerHTML = seats.map(() => '<div><canvas></canvas><span><p></p><b></b></span></div>').join('');
  seats.forEach((q, i) => {
    const e = $('mriv').children[i];
    drawChar(e.querySelector('canvas'), q.c, 0);
    e.style.setProperty('--c', OMOK_SEAT[i].edge);
    e.style.setProperty('--s', OMOK_SEAT[i].bg);
  });
  nameOmok();
  drawOmokTheme();
  sfx('round');
}

const nameOmok = () => mini.seats.forEach((q, i) => ($('mriv').children[i].querySelector('p').textContent = q.n + (mini.mode === 'online' && i === mini.my ? ' (나)' : '')));

/* ---------- 이어하기 ---------- */
/** 진행 중인 판을 JSON으로 옮길 수 있는 값으로. 판이 없거나 끝났으면 null */
function omokSave() {
  return mini && !mini.done ? omokPack(mini, Date.now(), OMOK_TURN) : null;
}
/**
 * omokSave의 값으로 화면을 다시 만들고 바로 이어 간다. 규칙에 맞지 않는 값이면 아무것도 하지 않고 false.
 * 온라인: 방의 자리표(match.seats, match.seat)가 있으면 새 주소와 내 자리는 그것을 따른다
 */
function omokRestore(snap) {
  const s = omokUnpack(snap, OMOK_TURN),
    now = Date.now();
  if (!s) return false;
  const online = s.mode === 'online',
    room = online && Array.isArray(match.seats) && match.seats.length === s.seats.length ? match.seats : null,
    seats = s.seats.map((q, i) => ({ ...q, id: room?.[i]?.id ?? q.id })),
    at = seats.findIndex((q) => q.id === peerLink.id);
  startOmok(s.mode, { seats, seed: s.seed, first: s.first, ...(s.lv != null && { lv: s.lv }), lim: s.lim, face: s.face });
  const M = mini,
    e = s.log.at(-1);
  Object.assign(M, {
    log: s.log, out: s.out, left: new Set(s.out.map((i) => seats[i].id)), t: 0.001, t0: now - 1, live: true,
    my: !online ? s.my : room && Number.isInteger(match.seat) && seats[match.seat] ? match.seat : at >= 0 ? at : s.my,
    turnAt: online ? now - (OMOK_TURN - s.left) * 1000 : now,
    spent: s.lim ? s.lim - s.left : 0,
    win: e == null ? null : omokLine(omokBoard(s.log), e),
  });
  nameOmok();
  $('mCnt').hidden = true;
  return true;
}
/** 방금 둔 수로 이어진 다섯 돌(줄의 한쪽 끝부터), 없으면 null */
const omokLine = (b, e) => omokWin(b, e >> 2, e & 3)?.sort((x, y) => x - y) ?? null;

/* ---------- 온라인 ---------- */
/** 방장: 준비된 친구들과 시작한다 */
function hostStartOmok() {
  const ids = match.guests.filter((id) => findPeer(id)?.presence.rdy);
  if (!ids.length) return waitDraw();
  match.round++;
  match.guest = null;
  match.gone = 0;
  const seed = (Math.random() * 1e9) | 0,
    seats = [{ id: peerLink.id, n: myNick(), c: myChar }, ...ids.map((id) => ({ id, n: nickOf(findPeer(id)), c: charOf(findPeer(id).presence) }))];
  sendState({ round: match.round, ...setSeats(seats), seed, gm: 'omok', pl: 1, res: null, out: null, rl: null, ms: null, mrl: null, mout: null, mres: null });
  startOmok('online', { seats, seed });
}
/** 친구: 방장이 시작한 오목에 들어간다 */
function guestStartOmok(p, seats, r) {
  match.round = r;
  Object.assign(match, { seats, seat: seats.findIndex((q) => q?.id === peerLink.id), marks: p.wm || [] });
  sendState({ rdy: false, ms: null });
  startOmok('online', {
    seed: p.seed | 0,
    seats: seats.filter((q) => q && typeof q.id === 'string').map((q) => ({ id: q.id, n: nickOf({ presence: { nick: q.n } }), c: charOf({ ch: q.c }) })),
  });
}
let miniSentAt = 0;
function omokNet(now) {
  const M = mini;
  if (M.done) return;
  const host = match.host,
    hp = host ? null : findPeer(match.to)?.presence;
  M.seats.forEach((q, i) => {
    if (i === M.my) return;
    const st = host || q.id === match.to ? findPeer(q.id)?.presence.ms : null;
    if (st && st.r === match.round) M.rem[q.id] = st;
  });
  if (M.seats.length === 2) omokFoe(); // 누구인지 적어 둔다
  // 끊긴 동안은 시간을 멈춘다: 멈춘 만큼 차례가 시작된 때를 뒤로 민다
  if (match.gone && M.live && M.turnAt) M.turnAt += Math.max(0, now - (M.heldAt || Math.max(match.gone, M.turnAt)));
  M.heldAt = match.gone ? now : 0;
  if (host) M.out = M.seats.map((q, i) => (M.left.has(q.id) ? i : -1)).filter((i) => i >= 0);
  else if (hp?.round === match.round && Array.isArray(hp.mout)) M.out = hp.mout;
  omokSync(now);
  const res = host ? omokJudge() : null;
  if (now - miniSentAt > 100 || res) {
    miniSentAt = now;
    const o = { ms: { r: match.round, log: M.log } };
    if (host) {
      o.mout = M.out;
      if (res) o.mres = { r: match.round, ...res };
    }
    const k = JSON.stringify(o);
    if (k !== M.sentKey) {
      M.sentKey = k;
      sendState(o);
    }
  }
  if (res) return finishOmok(res);
  if (!host) {
    if (hp?.mres?.r === match.round && Array.isArray(hp.mres.rank)) {
      if (Array.isArray(hp.ms?.log)) M.log = hp.ms.log;
      return finishOmok(hp.mres);
    }
    if (match.gone && now - match.gone > GRACE_GAME) abortMini('방장과 연결이 너무 오래 끊겼어요');
  }
}
/** 끝났으면 순위를, 아니면 null. rank는 1등부터의 자리번호 */
function omokJudge() {
  const M = mini,
    all = M.seats.map((_, i) => i),
    inn = all.filter((i) => !M.out.includes(i)),
    w = M.log.length ? M.log.at(-1) & 3 : -1,
    one = (i) => ({ rank: [i, ...all.filter((k) => k !== i)] });
  if (w >= 0 && omokWin(omokBoard(M.log), M.log.at(-1) >> 2, w)) return one(w);
  if (inn.length === 1) return one(inn[0]);
  if (M.log.length === OMOK_N * OMOK_N) return { rank: all, tie: 1 };
  return null;
}
/** 오목 기록 맞추기: 방장의 기록이 기준이고, 친구는 자기 차례에 한 수를 덧붙여 보낸다 */
function omokSync(now) {
  const M = mini,
    starts = (a, b) => b.every((e, i) => a[i] === e); // a가 b로 시작하는지
  if (match.host) {
    const t = omokTurn(M.log, M.seats.length, M.first, M.out),
      L = M.rem[M.seats[t].id]?.log;
    if (t !== M.my && Array.isArray(L) && L.length === M.log.length + 1 && starts(L, M.log)) {
      const e = L.at(-1) | 0;
      if ((e & 3) === t) omokPut(e >> 2, t); // 규칙에 맞는 수만 놓인다
    }
    // 시간이 지나면 대신 둔다(친구에게는 전달 시간을 조금 더 준다)
    const b = omokBoard(M.log),
      who = omokTurn(M.log, M.seats.length, M.first, M.out);
    if (!match.gone && M.live && M.turnAt && now - M.turnAt > (OMOK_TURN + (who === M.my ? 0 : 1.5)) * 1000)
      omokPut(omokMove(b, who, M.seats.map((_, i) => i).filter((i) => i !== who), 0), who);
  } else {
    const H = M.rem[match.to]?.log;
    if (Array.isArray(H) && !(M.log.length === H.length + 1 && starts(M.log, H)) && JSON.stringify(H) !== JSON.stringify(M.log)) {
      const e = H.at(-1);
      M.log = H.slice(0, -1);
      if (e != null) omokPut(e >> 2, e & 3);
    }
  }
}
function abortMini(why) {
  if (mini && !mini.done) finishOmok({ rank: null }, why);
}

/** 둘이 둘 때의 상대. 나간 뒤에도 알 수 있게 적어 둔 것을 쓴다 */
const omokFoe = () => {
  const M = mini,
    p = findPeer(M.seats[1 - M.my].id)?.presence;
  if (p?.nick) M.foe = whoOf(p);
  return M.foe || { fp: '', pid: '', n: M.seats[1 - M.my].n };
};
/* ---------- 결과 ---------- */
function finishOmok(res, why = '') {
  const M = mini;
  if (!M || M.done) return;
  M.done = true;
  if (M.mode === 'online' && match.host) sendState({ pl: null });
  const n = M.seats.length,
    rank = res.rank,
    pos = rank ? rank.indexOf(M.my) + 1 : 0,
    mine = pos === 1 || M.mode === 'local',
    w = rank && M.seats[rank[0]],
    five = rank && !res.tie && M.log.length && omokWin(omokBoard(M.log), M.log.at(-1) >> 2, rank[0]);
  M.rank = rank;
  M.tie = !!res.tie;
  // 상대가 나가서 끝났는데 몇 수 두지도 않았으면 없던 판이다
  const quit = M.mode === 'online' && rank && !res.tie && !five,
    counts = rank && (!quit || omokEnough(M.log.length));
  let title,
    sub = why;
  if (!rank) title = '승부를 못 냈어요';
  else if (res.tie) (title = '비겼어요'), (sub = '판이 가득 찼어요. 둘 다 정말 잘 막았어요');
  else {
    title = M.mode === 'local' ? w.n + ' 승리!' : pos === 1 ? '이겼어요!' : '아쉽게 졌어요';
    sub = five ? (pos === 1 && M.mode !== 'local' ? `${M.log.length}수 만에 다섯 개를 이었어요` : `${w.n}님이 다섯 개를 이었어요`) : '상대가 나갔어요';
    if (quit) (title = '상대가 나가서 끝났어요'), (sub = counts ? '부전승' : '몇 수 두기 전이라 전적에 넣지 않았어요');
  }
  // 상대별 전적: 컴퓨터는 난이도마다, 온라인은 둘이 할 때 닉네임마다. 한 폰은 남기지 않는다
  const kept = omokEnough(M.log.length) ? keepOmok(M, !five && !res.tie) : null, // 몇 수 두지 않은 판은 남기지 않는다
    how = res.tie ? 2 : pos === 1 ? 0 : 1,
    rec = !counts || n !== 2 ? null : M.mode === 'ai' ? saveOmok('ai' + M.o.lv, how) : M.mode === 'online' ? saveOmokFriend(omokFoe(), how) : null;
  if (rec) sub += ' · ' + recordText(rec);
  if (counts) {
    questAdd('game');
    questAdd('omok');
    if (pos === 1 && M.mode !== 'local' && !res.tie) questAdd('win');
  }
  $('eT').textContent = title;
  $('eS').textContent = sub;
  document.querySelector('#sheet .sc').hidden = $('tip').hidden = true;
  $('stats').innerHTML = '';
  $('share').hidden = $('cer').hidden = $('ranks').hidden = true;
  $('eC').hidden = false;
  drawRematch(M.mode);
  omokSheet(M, kept);
  // 이긴 다섯 돌이 뛸 때마다 한 음씩 올라간다
  if (five) for (let i = 0; i < M.win?.length; i++) setTimeout(() => mini === M && sfx('pop', { rate: 0.84 + i * 0.13, vol: 0.8, vary: false }), OMOK_HOP + i * OMOK_GAP);
  // 위쪽 얼굴도 기뻐하거나 시무룩해진다
  if (rank)
    M.seats.forEach((q, i) => {
      const c = $('mriv').children[i].querySelector('canvas'),
        won = !!res.tie || i === rank[0];
      drawChar(c, q.c, res.tie ? 1 : won ? 7 : 3);
      omokPose(c, q.c, won);
    });
  setTimeout(
    () => {
      if (mini !== M) return;
      jingle(!rank || res.tie ? 'draw' : mine ? 'win' : 'lose');
      $('end').hidden = false;
      if (mine && rank && !res.tie) confetti();
      if (!rank) drawIcon($('eC'), 4, { m: 0 });
      else if (n > 2 && !res.tie) drawChar($('eC'), w.c, 7), omokPose($('eC'), w.c, true);
      else if (n > 2) drawIcon($('eC'), 4, { m: 1 });
      else {
        // 이긴 친구는 저마다의 몸짓으로 기뻐하고, 진 친구는 훌쩍. 비기면 둘 다 폴짝
        $('eC').hidden = true;
        $('cer').hidden = false;
        M.seats.forEach((q, i) => {
          const c = $('cer').children[i],
            won = !!res.tie || i === rank[0];
          c.className = won ? 'win' : 'lose';
          drawChar(c, q.c, res.tie ? 1 : won ? 7 : 3);
          omokPose(c, q.c, won);
        });
      }
      $('again').focus();
    },
    five ? OMOK_HOP + OMOK_GAP * 5 + 700 : 900,
  );
}
/** 과일 친구마다 다른 몸짓(show.js의 pose). 같은 그림 자리를 다른 놀이도 쓰므로 이 판이 끝나면 거둔다 */
function omokPose(c, ch, won) {
  const M = mini;
  pose(c, ch, won ? 'joy' : 'sob', () => mini !== M);
}
function miniAgain() {
  const M = mini;
  if (M.mode === 'online') return askRematch();
  startOmok(M.mode, { ...M.o, seed: undefined, first: (M.first + 1) % M.seats.length }); // 먼저 두는 사람을 바꾼다
}
function quitMini() {
  const M = mini;
  // 둘이 두다가 내가 나가면 진 것으로 남긴다. 상대에게는 이긴 것으로 남는다
  if (M.mode === 'online' && M.live && !M.done && !match.gone && M.seats.length === 2 && omokEnough(M.log.length)) {
    saveOmokFriend(omokFoe(), 1);
    keepOmok({ ...M, rank: [1 - M.my, M.my] }, true);
  }
  if (M.mode === 'online') leaveRoom();
  else openMode(M.kind);
}
$('mQuit').onclick = () => (mini && mini.live && !mini.done && mini.log.length ? askLeave() : quitMini());

/* ---------- 조작 ---------- */
/** 규칙에 맞을 때만 놓는다. 이미 둔 자리, 남의 차례, 끝난 판이면 아무 일도 없다 */
function omokPut(cell, p) {
  const M = mini;
  if (!omokLegal(M.log, M.seats.length, M.first, M.out, cell, p)) return false;
  M.log = [...M.log, cell * 4 + p];
  M.pick = -1;
  M.touch = null;
  M.putAt = performance.now();
  M.turnAt = Date.now();
  M.spent = 0;
  M.think = null;
  omokNo.hidden = true;
  sfx('stone', { rate: 0.92 + p * 0.1 });
  buzz(12);
  M.win = omokLine(omokBoard(M.log), cell * 4 + p);
  if (M.win) sfx('fever');
  return true;
}
/** 지금 이 기기에서 둘 수 있는 자리번호, 아니면 -1 */
function omokMine() {
  const M = mini;
  if (!M.live || M.done || M.win || M.log.length >= OMOK_N * OMOK_N) return -1;
  const t = omokTurn(M.log, M.seats.length, M.first, M.out);
  return M.mode === 'local' || t === M.my ? t : -1;
}
/** '여기에 두기'. 마주 보고 할 때는 둘째 사람 앞에도 하나 더 있다 */
const omokGo2 = $('mGo').cloneNode(true);
omokGo2.id = 'mGo2';
omokGo2.hidden = true;
$('mriv').before(omokGo2);
$('mGo').onclick = omokGo2.onclick = () => {
  const p = omokMine();
  if (p >= 0 && mini.pick >= 0) omokPut(mini.pick, p);
};
/** 둘 수 없는 까닭을 누른 자리 옆에 잠깐 보여 준다 */
const omokNo = document.createElement('div');
omokNo.id = 'mNo';
omokNo.hidden = true;
omokNo.setAttribute('role', 'status');
$('ma').append(omokNo);
/** 누른 자리(x, y는 판에서의 비율)에 둘 수 없는 까닭. 둘 수 있으면 빈 글자 */
function omokWhy(x, y) {
  const M = mini;
  if (M.done || M.win) return '끝난 판이에요';
  if (!M.live) return '곧 시작해요';
  const t = omokTurn(M.log, M.seats.length, M.first, M.out);
  if (omokMine() < 0) return M.mode === 'ai' ? '컴퓨터가 생각하고 있어요' : `${M.seats[t].n}님 차례예요`;
  const c = Math.floor(x * OMOK_N),
    r = Math.floor(y * OMOK_N);
  if (omokSnap(omokBoard(M.log), x * OMOK_N, y * OMOK_N) >= 0) return '';
  return c < 0 || r < 0 || c >= OMOK_N || r >= OMOK_N ? '판 안을 눌러 주세요' : '이미 돌이 있어요';
}
function omokRefuse(e) {
  const M = mini,
    r = $('mc').getBoundingClientRect(),
    a = $('ma').getBoundingClientRect(),
    x = (e.clientX - r.left) / r.width,
    y = (e.clientY - r.top) / r.height,
    why = omokWhy(x, y);
  if (!why) return;
  const flip = M.face && omokTurn(M.log, 2, M.first) === 1, // 마주 보는 사람 쪽에서 읽히게
    cell = Math.floor(y * OMOK_N) * OMOK_N + Math.floor(x * OMOK_N);
  omokNo.textContent = why;
  omokNo.hidden = false;
  omokNo.classList.toggle('flip', flip);
  const w = omokNo.offsetWidth / 2 + 4,
    h = omokNo.offsetHeight,
    up = flip ? e.clientY - a.top + 26 : e.clientY - a.top - h - 26;
  omokNo.style.left = Math.max(w, Math.min(a.width - w, e.clientX - a.left)) + 'px';
  omokNo.style.top = Math.max(2, Math.min(a.height - h - 2, up)) + 'px';
  clearTimeout(omokRefuse.t);
  omokRefuse.t = setTimeout(() => (omokNo.hidden = true), 1400);
  bounceElement(omokNo);
  // 그 자리에 있던 돌은 도리도리
  if (x >= 0 && y >= 0 && x < 1 && y < 1 && M.log.some((q) => q >> 2 === cell)) M.shake = { cell, at: performance.now() };
  sfx('thud', { rate: 1.25, vol: 0.5 });
  buzz(8);
}
/** '여기에 두기'로 한 번 더 확인하는지. 꺼져 있으면 손을 떼는 순간 놓인다 */
const omokAsk = () => OPT.omokConfirm !== false;
/** 누르고 움직이면 놓을 자리가 따라오고, 손가락에 가린 자리는 돋보기로 보인다. 판 밖으로 나가면 고른 것이 풀린다 */
const omokAim = (e, fresh) => {
  const r = $('mc').getBoundingClientRect(),
    x = (e.clientX - r.left) / r.width,
    y = (e.clientY - r.top) / r.height,
    i = omokSnap(omokBoard(mini.log), x * OMOK_N, y * OMOK_N, fresh ? -1 : mini.pick);
  mini.touch = { id: e.pointerId, x, y, mouse: e.pointerType === 'mouse' };
  if (mini.pick !== i && i >= 0) sfx('tick', { rate: 1.3, vol: 0.6 });
  mini.pick = i;
};
$('ma').addEventListener('pointerdown', (e) => {
  if (!mini) return;
  e.preventDefault();
  if (mini.touch || (e.pointerType === 'mouse' && e.button)) return; // 둘째 손가락은 무시한다
  if (!omokAsk() && performance.now() - (mini.putAt || 0) < 300) return; // 두 번 톡톡 눌러 다음 사람 돌까지 놓이는 것을 막는다
  if (omokMine() < 0) return omokRefuse(e);
  try {
    $('ma').setPointerCapture(e.pointerId); // 판 밖에서 떼는 것도 알 수 있게
  } catch {}
  omokAim(e, true);
  mini.pick < 0 ? omokRefuse(e) : (omokNo.hidden = true);
});
$('ma').addEventListener('pointermove', (e) => mini?.touch?.id === e.pointerId && omokMine() >= 0 && omokAim(e));
$('ma').addEventListener('pointerup', (e) => {
  if (mini?.touch?.id !== e.pointerId) return;
  const p = omokMine();
  if (p >= 0) omokAim(e);
  mini.touch = null;
  if (p >= 0 && mini.pick >= 0 && !omokAsk()) omokPut(mini.pick, p);
});
// 전화가 오거나 알림이 끼어들면 고르던 것을 없던 일로 한다
for (const t of ['pointercancel', 'lostpointercapture'])
  $('ma').addEventListener(t, (e) => {
    if (mini?.touch?.id === e.pointerId) (mini.touch = null), (mini.pick = -1);
  });
$('ma').addEventListener('touchstart', (e) => e.preventDefault(), { passive: false }); // 두 번 눌러 확대되는 것을 막는다
addEventListener('keydown', (e) => {
  if (!mini || mini.done || e.target.closest?.('button')) return;
  const d = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[e.code];
  if (d) {
    e.preventDefault();
    const c = mini.pick < 0 ? ((OMOK_N * OMOK_N) / 2) | 0 : mini.pick,
      x = Math.max(0, Math.min(OMOK_N - 1, (c % OMOK_N) + d[0])),
      y = Math.max(0, Math.min(OMOK_N - 1, ((c / OMOK_N) | 0) + d[1]));
    mini.pick = y * OMOK_N + x;
  } else if (e.code === 'Space' || e.code === 'Enter') {
    e.preventDefault();
    $('mGo').onclick();
  }
});

/* ---------- 매 프레임 ---------- */
function omokTick(dt) {
  const M = mini;
  if (sidewaysPhone.matches && M.mode !== 'online') return;
  if (M.mode === 'online') M.t = (Date.now() - M.t0) / 1000;
  else M.t += dt;
  if (M.t >= 0 && !M.live && !M.done) {
    M.live = true;
    M.turnAt = Date.now();
    sfx('go');
  }
  if (M.mode === 'ai' && M.live && !M.done && !M.win) {
    const t = omokTurn(M.log, 2, M.first),
      b = omokBoard(M.log);
    if (t !== M.my && b.includes(-1) && !omokHush()) {
      // 한 프레임에 조금씩만 생각해서 느린 폰에서도 화면이 멈추지 않는다
      M.think ||= omokThink(b, t, [M.my], M.o.lv);
      if (M.think.run(OMOK_SLICE) && Date.now() - M.turnAt > 650 + (M.log.length % 3) * 250) omokPut(M.think.move, t);
    }
  }
  if (M.mode === 'online') omokNet(Date.now());
  else if (!M.done && M.live) {
    omokClockRun(dt);
    const r = omokJudge();
    if (r) finishOmok(r);
  }
}
/** 한 기기에서 하는 판은 설정이나 나가기 창이 떠 있는 동안 멈춘다 */
const omokHush = () => mini.mode !== 'online' && (!$('sndBox').hidden || !$('ask').hidden);
/** 한 기기에서 하는 판의 한 수 시간. 다 되면 고른 자리에, 고른 곳이 없으면 아무 데나 대신 둔다(온라인과 같은 수) */
function omokClockRun(dt) {
  const M = mini,
    p = omokMine();
  if (!M.lim || p < 0 || omokHush()) return;
  const was = Math.ceil(M.lim - M.spent),
    left = Math.ceil(M.lim - (M.spent += dt));
  if (left !== was && left > 0 && left <= 5) sfx('tick', { rate: 1.5, vary: false });
  if (M.spent < M.lim) return;
  const b = omokBoard(M.log),
    own = M.pick >= 0 && b[M.pick] === -1;
  M.touch = null;
  omokPut(own ? M.pick : omokMove(b, p, M.seats.map((_, i) => i).filter((i) => i !== p), 0), p);
  M.note = { text: own ? '시간이 다 돼서 고른 자리에 놓았어요' : '시간이 다 돼서 대신 놓았어요', until: performance.now() + 1900, p };
}
/** 이번 수에 남은 시간(초). 시간을 정하지 않았거나 재는 중이 아니면 null */
const omokLeft = (M) => (!M.lim || !M.live || M.done || M.win ? null : Math.max(0, M.mode === 'online' ? M.lim - (Date.now() - M.turnAt) / 1000 : omokMine() < 0 ? M.lim : M.lim - M.spent));
setInterval(() => document.hidden && mini?.mode === 'online' && omokTick(0), 500);

function miniFrame(dt) {
  omokTick(dt);
  const M = mini;
  if (!M) return;
  const c = $('mCnt');
  c.hidden = M.t >= 0;
  if (M.t < 0) {
    const n = String(Math.ceil(-M.t));
    if (c.textContent !== n) {
      c.textContent = n;
      bounceElement(c);
      sfx('tick');
    }
  }
  omokBar();
  if (M !== mini || omokOpen()) return; // 복기가 판을 가리고 있다
  const area = $('ma'),
    w = Math.min(area.clientWidth, area.clientHeight),
    cv = $('mc');
  if (w < 20) return;
  const d = perf.low ? 1.5 : Math.min(3, devicePixelRatio || 1);
  if (cv.width !== Math.round(w * d)) {
    cv.width = cv.height = Math.round(w * d);
    cv.style.width = cv.style.height = w + 'px';
  }
  const g = cv.getContext('2d');
  // 달라진 것도 움직이는 것도 없으면 그대로 둔다(배터리)
  if (M.shake && performance.now() - M.shake.at > 600) M.shake = null;
  const still = !M.touch && !M.win && !M.shake && performance.now() - (M.putAt || 0) > 1200,
    key = [cv.width, M.log.length, M.pick, omokTheme, omokMine(), M.out.length, M.done].join();
  if (still && key === M.shown && (M.pick < 0 || reducedMotion.matches)) return;
  M.shown = still ? key : '';
  g.setTransform(1, 0, 0, 1, 0, 0);
  g.imageSmoothingQuality = 'high';
  drawOmok(g, cv.width);
}
function omokBar() {
  const M = mini,
    turn = omokTurn(M.log, M.seats.length, M.first, M.out),
    mine = omokMine(),
    rest = omokLeft(M),
    left = rest === null ? 0 : Math.ceil(rest),
    hot = rest !== null && left <= 5 && (M.mode === 'online' || mine >= 0);
  setText('mT', M.done || M.win ? '끝!' : !M.live ? '준비' : M.mode === 'local' ? M.seats[turn].n + ' 차례' : mine >= 0 ? '내 차례예요' : M.seats[turn].n + ' 차례');
  setText('mS', rest !== null ? left + '초' : M.log.length + '수');
  $('mS').classList.toggle('hot', hot);
  const ask = omokAsk() || !M.touch,
    taken = M.pick >= 0 && M.log.some((e) => e >> 2 === M.pick);
  // 마주 보고 할 때는 단추가 둘이고, 차례인 사람의 것만 켜진다
  for (const [id, p] of M.face ? [['mGo', 0], ['mGo2', 1]] : [['mGo', mine]]) {
    const wait = mine < 0 || mine !== p,
      off = wait || M.pick < 0 || taken || !ask,
      go = $(id);
    go.disabled = off;
    // 안내 글을 읽어야 하므로 흐리게 하지 않고 색만 가라앉힌다(대기실 단추와 같은 색)
    if (go.dataset.off !== String(off)) (go.dataset.off = off), (go.style.cssText = off ? 'opacity:1;background:#a9c9b4;color:#1d3a28' : '');
    setText(
      id,
      M.done || M.win ? '끝났어요' : !M.live ? '곧 시작해요' : wait ? '상대가 두는 중이에요' : taken ? '이미 돌이 있어요' : M.touch && M.pick < 0 ? '여기에는 둘 수 없어요' : M.pick < 0 ? (omokAsk() ? '놓을 자리를 눌러요' : M.face ? '누르고 떼면 놓여요' : '눌러서 고르고, 떼면 놓여요') : ask ? '여기에 두기' : '손을 떼면 놓여요',
    );
  }
  const lost = M.mode === 'online' && match.gone && !M.done;
  if (M.note && performance.now() > M.note.until) M.note = null;
  $('mSay').hidden = !lost && !M.note;
  if (lost || M.note) setText('mSay', lost ? '다시 연결하고 있어요' : M.note.text);
  $('mSay').classList.toggle('flip', !lost && M.face && M.note?.p === 1);
  M.seats.forEach((q, i) => {
    const e = $('mriv').children[i],
      out = M.out.includes(i),
      on = i === turn && !M.done && !M.win,
      clock = on && rest !== null && (M.mode === 'online' || mine >= 0), // 남은 시간을 아래쪽 줄로도 보여 준다
      cls = [on && 'next', out && 'out', i === M.my && 'me', clock && 'clock', clock && hot && 'hot'].filter(Boolean).join(' '),
      bar = clock ? String(Math.ceil((rest / M.lim) * 150) / 150) : '',
      txt = out ? '나감' : M.rank ? (M.tie ? '비겼어요' : i === M.rank[0] ? '이겼어요!' : '아쉬워요') : on ? (M.face && clock ? left + '초 남았어요' : '두는 중') : '대기',
      b = e.querySelector('b');
    if (e.className !== cls) e.className = cls;
    if (b.textContent !== txt) b.textContent = txt;
    if (bar && e.dataset.q !== bar) e.style.setProperty('--q', (e.dataset.q = bar));
  });
}

/* ---------- 그리기 ---------- */
let omokTheme = store.get('fp-omok-theme', 'wood');
if (!Object.hasOwn(OMOK_THEMES, omokTheme)) omokTheme = 'wood';
// 판 모양 바꾸기 단추: 소리 단추 옆에 지금 판의 색을 작게 보여 준다
const omokSkin = document.createElement('button');
omokSkin.id = 'mSkin';
omokSkin.append(document.createElement('canvas'));
omokSkin.firstChild.style.cssText = 'width:30px;height:30px;display:block;margin:auto;border-radius:9px';
$('msnd').before(omokSkin);
function drawOmokTheme() {
  const c = omokSkin.firstChild,
    T = OMOK_THEMES[omokTheme],
    S = (c.width = c.height = 90),
    g = c.getContext('2d');
  g.drawImage(woodPic(S, 3), 0, 0);
  for (const [x, y, p] of [[S * 0.33, S * 0.66, 0], [S * 0.67, S * 0.33, 1]]) {
    g.fillStyle = OMOK_SEAT[p].bg;
    g.strokeStyle = OMOK_SEAT[p].edge;
    g.lineWidth = 4;
    g.beginPath();
    g.arc(x, y, S * 0.16, 0, TAU);
    g.fill();
    g.stroke();
  }
  g.strokeStyle = T.line;
  g.lineWidth = 8;
  g.beginPath();
  g.roundRect?.(0, 0, S, S, 26);
  g.stroke();
  omokSkin.setAttribute('aria-label', `판 모양 바꾸기, 지금은 ${T.name}`);
}
omokSkin.onclick = () => {
  const all = Object.keys(OMOK_THEMES);
  omokTheme = all[(all.indexOf(omokTheme) + 1) % all.length];
  store.set('fp-omok-theme', omokTheme);
  sfx('click');
  drawOmokTheme();
  if (mini) mini.note = { text: OMOK_THEMES[omokTheme].name + ' 판', until: performance.now() + 1100 };
};
/* 판 귀퉁이와 바탕의 꾸밈. 줄과 돌보다 옅게 그려서 읽는 데 방해되지 않게 한다 */
const OMOK_DECO = {
  wood(g, W, k) {
    g.strokeStyle = '#b9782f2b';
    g.lineWidth = Math.max(1, W / 260);
    for (let i = 0; i < 26; i++) {
      const y = (i + 0.3) * (W / 26);
      g.beginPath();
      g.moveTo(0, y);
      g.bezierCurveTo(W * 0.3, y + Math.sin(i * 1.7) * k * 0.4, W * 0.7, y - Math.cos(i * 2.3) * k * 0.4, W, y + Math.sin(i) * k * 0.2);
      g.stroke();
    }
  },
  farm(g, W, k) {
    // 잔디 줄무늬와 잎사귀
    g.fillStyle = '#7fb54a24';
    for (let i = 0; i < 7; i += 2) g.fillRect(0, (i * W) / 7, W, W / 7);
    for (let i = 0; i < 26; i++) {
      const x = ((i * 0.7549 + 0.1) % 1) * W,
        y = ((i * 0.5698 + 0.11) % 1) * W;
      g.save();
      g.translate(x, y);
      g.rotate(i * 2.4);
      g.fillStyle = i % 5 ? '#5f9a3438' : '#ff8a7a4d';
      g.beginPath();
      g.ellipse(0, 0, k * 0.34, k * (i % 5 ? 0.15 : 0.3), 0, 0, TAU);
      g.fill();
      g.restore();
    }
  },
  night(g, W, k) {
    // 별과 초승달
    for (let i = 0; i < 46; i++) {
      const x = ((i * 0.7549) % 1) * W,
        y = ((i * 0.5698 + 0.07) % 1) * W,
        r = k * (0.05 + (i % 4) * 0.022);
      g.fillStyle = '#fff7cf8c';
      g.beginPath();
      for (let j = 0; j < 8; j++) g.lineTo(x + Math.cos((j * TAU) / 8) * (j % 2 ? r * 0.4 : r * 1.7), y + Math.sin((j * TAU) / 8) * (j % 2 ? r * 0.4 : r * 1.7));
      g.fill();
    }
    g.fillStyle = '#fff3b84d';
    g.beginPath();
    g.arc(W - k * 2, k * 2, k * 1.15, 0.4, 0.4 + Math.PI * 1.35);
    g.quadraticCurveTo(W - k * 2.2, k * 1.7, W - k * 2 + Math.cos(0.4) * k * 1.15, k * 2 + Math.sin(0.4) * k * 1.15);
    g.fill();
  },
  winter(g, W, k) {
    g.strokeStyle = '#ffffffd9';
    g.lineCap = 'round';
    for (let i = 0; i < 20; i++) {
      const x = ((i * 0.7549 + 0.04) % 1) * W,
        y = ((i * 0.5698 + 0.2) % 1) * W,
        r = k * (0.22 + (i % 3) * 0.12);
      g.lineWidth = k * 0.05;
      g.beginPath();
      for (let j = 0; j < 6; j++) {
        const a = (j * TAU) / 6 + i,
          X = Math.cos(a),
          Y = Math.sin(a);
        g.moveTo(x, y);
        g.lineTo(x + X * r, y + Y * r);
        for (const s of [0.7, -0.7]) {
          g.moveTo(x + X * r * 0.55, y + Y * r * 0.55);
          g.lineTo(x + X * r * 0.55 + Math.cos(a + s) * r * 0.32, y + Y * r * 0.55 + Math.sin(a + s) * r * 0.32);
        }
      }
      g.stroke();
    }
  },
};
let omokWood = null;
/** 판은 크기나 테마가 바뀔 때 한 번만 그린다. n이 있으면 단추에 넣을 작은 그림(담아 두지 않는다) */
function woodPic(W, n = OMOK_N) {
  if (n === OMOK_N && omokWood?.width === W && omokWood.theme === omokTheme) return omokWood;
  const c = document.createElement('canvas'),
    T = OMOK_THEMES[omokTheme],
    k = W / n;
  c.width = c.height = W;
  c.theme = omokTheme;
  const g = c.getContext('2d'),
    base = g.createLinearGradient(0, 0, W, W);
  base.addColorStop(0, T.a);
  base.addColorStop(1, T.b);
  g.fillStyle = base;
  g.fillRect(0, 0, W, W);
  if (n === OMOK_N) OMOK_DECO[omokTheme](g, W, k);
  const lit = g.createRadialGradient(W * 0.15, W * 0.1, 0, W * 0.15, W * 0.1, W * 1.1);
  lit.addColorStop(0, omokTheme === 'night' ? '#ffffff18' : '#ffffff55');
  lit.addColorStop(1, '#ffffff00');
  g.fillStyle = lit;
  g.fillRect(0, 0, W, W);
  for (const [o, col] of [[Math.max(1, W / 500), T.lite], [0, T.line]]) {
    g.strokeStyle = col;
    g.lineWidth = Math.max(1, W / 400);
    g.beginPath();
    for (let i = 0; i < n; i++) {
      const q = (i + 0.5) * k + o;
      g.moveTo(q, k / 2);
      g.lineTo(q, W - k / 2);
      g.moveTo(k / 2, q);
      g.lineTo(W - k / 2, q);
    }
    g.stroke();
  }
  if (n !== OMOK_N) return c;
  // 바깥 줄은 조금 굵게
  g.lineWidth = Math.max(1.5, W / 230);
  g.strokeRect(k / 2, k / 2, W - k, W - k);
  g.fillStyle = T.line;
  for (const [x, y] of [[3, 3], [9, 3], [6, 6], [3, 9], [9, 9]]) {
    g.beginPath();
    g.arc((x + 0.5) * k, (y + 0.5) * k, k * 0.1, 0, TAU);
    g.fill();
  }
  return (omokWood = c);
}
const stonePics = new Map();
/** 도톰한 돌: 자리 색 받침 위에 과일 친구. 크기와 자리마다 한 번만 그려 둔다. turn이면 얼굴이 거꾸로(마주 앉은 사람의 돌) */
function stonePic(p, c, m, k, turn = false) {
  const key = [p, c, m, Math.round(k * 4), turn].join();
  if (stonePics.has(key)) return stonePics.get(key);
  if (stonePics.size > 40) stonePics.clear();
  const S = OMOK_SEAT[p],
    cv = document.createElement('canvas'),
    w = (cv.width = cv.height = Math.ceil(k * 1.2)),
    g = cv.getContext('2d'),
    x = w / 2,
    y = w / 2 - k * 0.03,
    r = k * 0.45,
    disc = (Y, R, col) => {
      g.fillStyle = col;
      g.beginPath();
      g.arc(x, Y, R, 0, TAU);
      g.fill();
    };
  disc(y + k * 0.065, r, S.edge); // 두께
  disc(y, r, S.edge);
  disc(y, r - Math.max(1, k * 0.035), S.bg);
  // 윗면의 둥근 빛과 아랫면의 그늘
  g.save();
  g.beginPath();
  g.arc(x, y, r - Math.max(1, k * 0.035), 0, TAU);
  g.clip();
  const sh = g.createRadialGradient(x, y - r * 0.35, r * 0.55, x, y, r * 1.05);
  sh.addColorStop(0, '#00000000');
  sh.addColorStop(1, p === 0 ? '#00000059' : '#00000026');
  g.fillStyle = sh;
  g.fillRect(0, 0, w, w);
  g.restore();
  g.imageSmoothingQuality = 'high';
  drawFruit(g, CHARS[c].f, x, y + k * 0.015, k * 0.315, turn ? Math.PI : 0, { m });
  // 돌 위에 맺힌 반짝임
  g.strokeStyle = p === 0 ? '#ffffff8c' : '#ffffffe6';
  g.lineWidth = Math.max(1, k * 0.05);
  g.lineCap = 'round';
  g.beginPath();
  g.arc(x, y, r * 0.86, Math.PI * 1.08, Math.PI * 1.38);
  g.stroke();
  stonePics.set(key, cv);
  return cv;
}
/** 돌 위의 수 번호: 얼굴을 자리 색으로 덮고 또렷한 글씨로 */
function stoneNum(g, p, n, k) {
  const S = OMOK_SEAT[p];
  g.fillStyle = S.bg;
  g.globalAlpha = 0.86;
  g.beginPath();
  g.arc(0, -k * 0.48, k * 0.36, 0, TAU);
  g.fill();
  g.globalAlpha = 1;
  g.fillStyle = p === 0 ? '#ffffff' : S.edge;
  g.font = `800 ${k * (n > 99 ? 0.38 : n > 9 ? 0.47 : 0.54)}px Pretendard,sans-serif`;
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.fillText(n, 0, -k * 0.455);
}
/** 말랑한 반동: 떨어져 닿은 뒤 지난 시간 t(ms) → 눌린 정도(+ 납작, - 길쭉) */
const omokJelly = (t) => (t < 0 || t > 700 ? 0 : 0.24 * Math.exp(-t / 150) * Math.cos(t / 48));
const OMOK_HOP = 640, // 마지막 돌을 놓고 이긴 첫 돌이 뛰기까지(ms)
  OMOK_GAP = 150; // 다음 돌이 이어서 뛰기까지
/** M은 지금 두는 판이거나, 복기에서 몇 수까지만 놓인 판(js/omok-view.js). M.nums면 돌마다 몇 번째 수인지 적는다 */
function drawOmok(g, W, M = mini) {
  const T = OMOK_THEMES[omokTheme],
    k = W / OMOK_N,
    b = omokBoard(M.log),
    now = performance.now(),
    calm = reducedMotion.matches,
    FALL = 110,
    px = (i) => ((i % OMOK_N) + 0.5) * k,
    py = (i) => (((i / OMOK_N) | 0) + 0.5) * k,
    last = M.log.length ? M.log.at(-1) >> 2 : -1,
    since = M.putAt ? now - M.putAt : 1e9,
    over = M.win && since > 260 ? M.log.at(-1) & 3 : -1; // 이긴 자리번호(승부가 난 뒤)
  g.drawImage(woodPic(W), 0, 0);
  const stone = (i, p, alpha = 1) => {
    const won = over >= 0 ? M.win.indexOf(i) : -1,
      fresh = i === last && !calm && alpha === 1,
      fall = fresh && since < FALL ? 1 - (since / FALL) ** 2 : 0;
    let sq = fresh ? omokJelly(since - FALL) : 0;
    if (!fresh && !calm && last >= 0 && alpha === 1 && since < 900) {
      // 바로 옆의 돌들도 살짝 출렁인다
      const d = Math.hypot((i % OMOK_N) - (last % OMOK_N), ((i / OMOK_N) | 0) - ((last / OMOK_N) | 0));
      if (d < 2.3) sq = (omokJelly(since - FALL - d * 45) * 0.35) / d;
    }
    let up = 0;
    if (won >= 0 && !calm) {
      // 이긴 다섯 돌이 한쪽 끝부터 차례로 폴짝. 다 뛰면 잠깐 쉬고 다시 뛴다
      const t = (now - (M.putAt || 0) - OMOK_HOP - won * OMOK_GAP) % (OMOK_GAP * M.win.length + 900);
      if (t >= 0 && t < 400) (up = Math.sin((t / 400) * Math.PI) * k * 0.62), (sq = -0.1 * Math.cos((t / 400) * TAU));
      else if (t >= 400) sq = omokJelly(t - 400) * 0.6;
    }
    // 이미 돌이 있는 자리를 누르면 그 돌이 도리도리
    const no = M.shake?.cell === i ? now - M.shake.at : 1e9,
      x = px(i) + (no < 600 && !calm ? Math.sin(no / 34) * k * 0.13 * (1 - no / 600) : 0),
      y = py(i),
      pic = stonePic(p, M.seats[p].c, over < 0 ? (no < 600 ? 3 : 0) : won >= 0 ? 7 : p === over ? 1 : 3, k, M.face && p === 1);
    g.globalAlpha = alpha * 0.26 * (1 - fall * 0.5 - (up / k) * 0.6);
    g.fillStyle = '#2a1608';
    g.beginPath();
    g.ellipse(x + k * 0.05, y + k * 0.42, k * 0.42 * (1 - fall * 0.35 + sq), k * 0.13, 0, 0, TAU);
    g.fill();
    g.globalAlpha = alpha;
    g.save();
    g.translate(x, y - fall * k * 1.1 - up + k * 0.45); // 바닥을 붙잡고 눌린다
    g.scale(1 + sq, 1 - sq);
    g.drawImage(pic, -pic.width / 2, -pic.height / 2 - k * 0.45);
    if (M.nums) stoneNum(g, p, M.nth[i], k);
    g.restore();
    g.globalAlpha = 1;
  };
  b.forEach((p, i) => p >= 0 && !(over >= 0 && M.win.includes(i)) && stone(i, p));
  if (over >= 0) {
    // 나머지 판을 살짝 어둡게 해서 이긴 줄만 도드라지게
    g.fillStyle = `rgba(28,20,40,${0.34 * Math.min(1, (since - 260) / 300)})`;
    g.fillRect(0, 0, W, W);
    const s = M.win,
      q = calm ? 1 : Math.min(1, Math.max(0, (since - 300) / 400)),
      ex = px(s[0]) + (px(s.at(-1)) - px(s[0])) * q,
      ey = py(s[0]) + (py(s.at(-1)) - py(s[0])) * q;
    // 다섯 돌을 잇는 띠. 돌 뒤로 지나가서 얼굴을 가리지 않는다
    g.lineCap = 'round';
    for (const [w, col] of [[1.24, '#ff3f62'], [1.06, '#ffd84a'], [0.9, '#fff7d6']]) {
      g.strokeStyle = col;
      g.lineWidth = k * w;
      g.beginPath();
      g.moveTo(px(s[0]), py(s[0]));
      g.lineTo(ex, ey);
      g.stroke();
    }
    for (const i of s) stone(i, over);
    if (!calm && OPT.fx && since < 1700)
      // 띠가 다 이어지면 별가루가 퍼진다
      for (let j = 0; j < 20; j++) {
        const t = (since - 620 - (j % 5) * 60) / 900;
        if (t <= 0 || t >= 1) continue;
        const i = s[j % s.length],
          a = j * 2.4,
          d = k * (0.6 + 1.5 * (1 - (1 - t) ** 2)),
          r = k * 0.17 * (1 - t);
        g.fillStyle = ['#ffd84a', '#ff8fa3', '#ffffff', '#8fe3ff'][j % 4];
        g.beginPath();
        for (let h = 0; h < 10; h++) {
          const e = (h * TAU) / 10 + a + t * 2,
            R = h % 2 ? r * 0.45 : r;
          g.lineTo(px(i) + Math.cos(a) * d + Math.cos(e) * R, py(i) + Math.sin(a) * d + t * t * k + Math.sin(e) * R);
        }
        g.fill();
      }
  } else if (last >= 0) {
    const x = px(last),
      y = py(last);
    if (!calm && since > FALL && since < FALL + 380) {
      // 닿는 순간 퍼지는 물결
      const t = (since - FALL) / 380;
      g.strokeStyle = T.mark;
      g.globalAlpha = 0.55 * (1 - t);
      g.lineWidth = k * 0.09 * (1 - t) + 1;
      g.beginPath();
      g.arc(x, y, k * (0.5 + 0.55 * t), 0, TAU);
      g.stroke();
      g.globalAlpha = 1;
    }
    // 마지막에 둔 자리: 색과 모양(네 귀퉁이 꺾쇠)으로 함께 알린다
    const r = k * 0.53,
      q = k * 0.19;
    g.lineCap = g.lineJoin = 'round';
    g.beginPath();
    for (const [sx, sy] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) {
      const X = Math.max(k * 0.07, Math.min(W - k * 0.07, x + sx * r)), // 가장자리에서도 잘리지 않게
        Y = Math.max(k * 0.07, Math.min(W - k * 0.07, y + sy * r));
      g.moveTo(X, Y - sy * q);
      g.lineTo(X, Y);
      g.lineTo(X - sx * q, Y);
    }
    g.strokeStyle = omokTheme === 'night' ? '#262b57' : '#ffffffd9';
    g.lineWidth = k * 0.17;
    g.stroke();
    g.strokeStyle = T.mark;
    g.lineWidth = k * 0.09;
    g.stroke();
  }
  const p = M === mini ? omokMine() : -1;
  if (p >= 0 && M.pick >= 0 && b[M.pick] === -1) {
    // 고른 자리의 가로줄과 세로줄을 짚어 준다. 가운데에서 멀어질수록 옅다
    const X = px(M.pick),
      Y = py(M.pick);
    for (const [x0, y0, x1, y1] of [[k / 2, Y, W - k / 2, Y], [X, k / 2, X, W - k / 2]]) {
      const f = g.createLinearGradient(x0, y0, x1, y1),
        at = (x0 === x1 ? Y - k / 2 : X - k / 2) / (W - k);
      f.addColorStop(0, T.pick + '00');
      f.addColorStop(Math.max(0, Math.min(1, at)), T.pick + 'b0');
      f.addColorStop(1, T.pick + '00');
      g.strokeStyle = f;
      g.lineWidth = k * 0.085;
      g.beginPath();
      g.moveTo(x0, y0);
      g.lineTo(x1, y1);
      g.stroke();
    }
    b.forEach((q, i) => q >= 0 && (i % OMOK_N === M.pick % OMOK_N || ((i / OMOK_N) | 0) === ((M.pick / OMOK_N) | 0)) && stone(i, q)); // 줄이 돌 위로 지나가지 않게
    stone(M.pick, p, 0.66);
    g.beginPath();
    g.arc(px(M.pick), py(M.pick), k * (0.6 + (calm ? 0 : 0.04 * Math.sin(now / 150))), 0, TAU);
    g.setLineDash([k * 0.24, k * 0.14]);
    g.strokeStyle = omokTheme === 'night' ? '#262b57' : '#ffffffd9';
    g.lineWidth = k * 0.17;
    g.stroke();
    g.strokeStyle = T.pick;
    g.lineWidth = k * 0.09;
    g.stroke();
    g.setLineDash([]);
    if (M.touch && !M.touch.mouse) drawLoupe(g, W, k, px(M.pick), py(M.pick));
  }
}
/** 돋보기: 손가락 위쪽(자리가 없으면 옆)에 고른 자리를 크게 보여 준다. 칸이 작은 화면일수록 더 크게 */
function drawLoupe(g, W, k, cx, cy) {
  const far = mini.face && omokMine() === 1, // 마주 앉은 사람의 손은 위쪽에서 온다
    css = W / $('mc').clientWidth, // 화면 1px이 그림에서 몇 px인지
    z = Math.max(1.7, (46 * css) / k),
    r = Math.min(W * 0.24, Math.max(k * 2.1, 62 * css)),
    tx = mini.touch.x * W,
    ty = mini.touch.y * W,
    gap = Math.max(k * 1.4, 36 * css); // 손가락 끝에서 떨어진 거리
  let x = Math.max(r + 4, Math.min(W - r - 4, tx)),
    y = far ? ty + r + gap : ty - r - gap;
  if (far ? y > W - r - 4 : y < r + 4) (y = far ? Math.min(W - r - 4, ty + k) : Math.max(r + 4, ty - k)), (x = tx < W / 2 ? Math.min(W - r - 4, tx + r + gap) : Math.max(r + 4, tx - r - gap));
  const c = (drawLoupe.c ||= document.createElement('canvas')),
    s = Math.ceil((r * 2) / z);
  c.width = c.height = s;
  c.getContext('2d').drawImage(g.canvas, cx - s / 2, cy - s / 2, s, s, 0, 0, s, s);
  g.save();
  g.beginPath();
  g.arc(x, y, r, 0, TAU);
  g.fillStyle = OMOK_THEMES[omokTheme].b;
  g.fill();
  g.clip();
  g.imageSmoothingQuality = 'high';
  g.drawImage(c, x - r, y - r, r * 2, r * 2);
  g.restore();
  g.beginPath();
  g.arc(x, y, r, 0, TAU);
  for (const [w, col] of [[7, '#0000002e'], [5, '#fff'], [1.8, '#1558c9']]) {
    g.lineWidth = w * css;
    g.strokeStyle = col;
    g.stroke();
  }
}
