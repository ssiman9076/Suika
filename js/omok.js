/**
 * 과일 오목 화면과 온라인. 규칙은 omok-rules.js에 있다.
 * 온라인은 대전과 같은 방을 쓴다. 방장의 기록(log)이 기준이고, 친구는 자기 차례에 한 수를 덧붙여 보낸다
 */
const OMOK_TURN = 30; // 온라인에서 한 번 두는 시간(초)
const OMOK_AI = ['느긋한 블루베리', '꾸준한 귤', '매서운 수박'];
/** 자리마다 바탕색이 다르다: 먼저 두는 자리는 진하고 다음 자리는 밝다. 어떤 과일을 골라도 누구 돌인지 헷갈리지 않는다 */
const OMOK_SEAT = [
  { bg: '#3a3550', edge: '#221e33', dot: '#fff' },
  { bg: '#fffaf0', edge: '#d9c6a4', dot: '#3a3550' },
  { bg: '#8fd6a0', edge: '#3f9a5c', dot: '#fff' },
  { bg: '#ffb3a7', edge: '#d8604f', dot: '#fff' },
];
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
function startOmok(mode, o) {
  const seed = o.seed ?? (Math.random() * 1e9) | 0,
    n = o.seats.length;
  showScreen('mplay');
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
    touch: null, // 손가락을 대고 있는 자리(돋보기)
  };
  $('mT').textContent = '';
  $('mSay').hidden = true;
  $('mriv').innerHTML = seats.map(() => '<div><canvas></canvas><span><p></p><b></b></span></div>').join('');
  seats.forEach((q, i) => {
    const e = $('mriv').children[i];
    drawChar(e.querySelector('canvas'), q.c, 0);
    e.querySelector('p').textContent = q.n + (mode === 'online' && i === mini.my ? ' (나)' : '');
    e.style.setProperty('--c', OMOK_SEAT[i].edge);
    e.style.setProperty('--s', OMOK_SEAT[i].bg);
  });
  sfx('round');
}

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
  sendState({ round: match.round, seats, seed, gm: 'omok', pl: 1, res: null, out: null, rl: null, ms: null, mrl: null, mout: null, mres: null });
  startOmok('online', { seats, seed });
}
/** 친구: 방장이 시작한 오목에 들어간다 */
function guestStartOmok(p, seats, r) {
  match.round = r;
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
    if (match.gone && now - match.gone > GRACE) abortMini('방장과 연결이 너무 오래 끊겼어요');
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
    if (M.live && M.turnAt && now - M.turnAt > (OMOK_TURN + (who === M.my ? 0 : 1.5)) * 1000)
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
  let title,
    sub = why;
  if (!rank) title = '승부를 못 냈어요';
  else if (res.tie) (title = '비겼어요'), (sub = '판이 가득 찼어요. 둘 다 정말 잘 막았어요');
  else {
    title = M.mode === 'local' ? w.n + ' 승리!' : pos === 1 ? '이겼어요!' : '아쉽게 졌어요';
    sub = five ? (pos === 1 && M.mode !== 'local' ? `${M.log.length}수 만에 다섯 개를 이었어요` : `${w.n}님이 다섯 개를 이었어요`) : '상대가 나갔어요';
  }
  // 상대별 전적: 컴퓨터는 난이도마다, 온라인은 둘이 할 때 닉네임마다. 한 폰은 남기지 않는다
  const key = !rank || n !== 2 ? null : M.mode === 'ai' ? 'ai' + M.o.lv : M.mode === 'online' ? 'nick:' + M.seats[1 - M.my].n : null;
  if (key) sub += ' · ' + recordText(saveOmok(key, res.tie ? 2 : pos === 1 ? 0 : 1));
  $('eT').textContent = title;
  $('eS').textContent = sub;
  document.querySelector('#sheet .sc').hidden = $('tip').hidden = true;
  $('stats').innerHTML = '';
  $('share').hidden = $('cer').hidden = $('ranks').hidden = true;
  $('eC').hidden = false;
  drawRematch(M.mode);
  setTimeout(
    () => {
      if (mini !== M) return;
      jingle(!rank || res.tie ? 'draw' : mine ? 'win' : 'lose');
      $('end').hidden = false;
      if (mine && rank && !res.tie) confetti();
      if (rank && !res.tie) drawChar($('eC'), w.c, 1);
      else drawIcon($('eC'), 4, { m: 0 });
      $('again').focus();
    },
    five ? 1900 : 900,
  );
}
function miniAgain() {
  const M = mini;
  if (M.mode === 'online') return askRematch();
  startOmok(M.mode, { ...M.o, seed: undefined, first: (M.first + 1) % M.seats.length }); // 먼저 두는 사람을 바꾼다
}
function quitMini() {
  const M = mini;
  if (M.mode === 'online') leaveRoom();
  else openMode(M.kind);
}
$('mQuit').onclick = quitMini;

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
  sfx('drop', { rate: 0.8 + p * 0.15 });
  sfx('thud', { rate: 1.3, vol: 0.5 });
  buzz(12);
  const w = omokWin(omokBoard(M.log), cell, p);
  if (w) {
    M.win = w;
    sfx('fever');
  }
  return true;
}
/** 지금 이 기기에서 둘 수 있는 자리번호, 아니면 -1 */
function omokMine() {
  const M = mini;
  if (!M.live || M.done || M.win || M.log.length >= OMOK_N * OMOK_N) return -1;
  const t = omokTurn(M.log, M.seats.length, M.first, M.out);
  return M.mode === 'local' || t === M.my ? t : -1;
}
$('mGo').onclick = () => {
  const p = omokMine();
  if (p >= 0 && mini.pick >= 0) omokPut(mini.pick, p);
};
/** 누르고 움직이면 놓을 자리가 따라오고, 손가락에 가린 자리는 돋보기로 보인다 */
const omokAim = (e) => {
  const r = $('mc').getBoundingClientRect(),
    k = r.width / OMOK_N,
    x = Math.floor((e.clientX - r.left) / k),
    y = Math.floor((e.clientY - r.top) / k);
  if (x < 0 || y < 0 || x >= OMOK_N || y >= OMOK_N) return;
  const i = y * OMOK_N + x;
  mini.touch = { id: e.pointerId, x: (e.clientX - r.left) / r.width, y: (e.clientY - r.top) / r.width, mouse: e.pointerType === 'mouse' };
  if (omokBoard(mini.log)[i] !== -1) return;
  if (mini.pick !== i) sfx('tick', { rate: 1.3, vol: 0.6 });
  mini.pick = i;
};
$('ma').addEventListener('pointerdown', (e) => {
  if (!mini) return;
  e.preventDefault();
  if (omokMine() < 0) return;
  omokAim(e);
});
$('ma').addEventListener('pointermove', (e) => mini?.touch?.id === e.pointerId && omokMine() >= 0 && omokAim(e));
for (const t of ['pointerup', 'pointercancel', 'pointerleave']) $('ma').addEventListener(t, () => mini && (mini.touch = null));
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
    const t = omokTurn(M.log, 2, M.first);
    if (t !== M.my && Date.now() - M.turnAt > 650 + (M.log.length % 3) * 250) {
      const b = omokBoard(M.log);
      if (b.includes(-1)) omokPut(omokMove(b, t, [M.my], M.o.lv), t);
    }
  }
  if (M.mode === 'online') omokNet(Date.now());
  else if (!M.done && M.live) {
    const r = omokJudge();
    if (r) finishOmok(r);
  }
}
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
  if (M !== mini) return;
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
  g.setTransform(1, 0, 0, 1, 0, 0);
  g.imageSmoothingQuality = 'high';
  drawOmok(g, cv.width);
}
function omokBar() {
  const M = mini,
    turn = omokTurn(M.log, M.seats.length, M.first, M.out),
    mine = omokMine(),
    left = Math.max(0, Math.ceil(OMOK_TURN - (Date.now() - M.turnAt) / 1000));
  setText('mT', M.done || M.win ? '끝!' : !M.live ? '준비' : M.mode === 'local' ? M.seats[turn].n + ' 차례' : mine >= 0 ? '내 차례예요' : M.seats[turn].n + ' 차례');
  setText('mS', M.mode === 'online' && M.live && !M.done ? left + '초' : M.log.length + '수');
  $('mGo').disabled = mine < 0 || M.pick < 0;
  setText('mGo', mine < 0 ? (M.done || M.win ? '끝났어요' : '상대가 두는 중이에요') : M.pick < 0 ? '놓을 자리를 눌러요' : '여기에 두기');
  const lost = M.mode === 'online' && !match.host && match.gone && !M.done;
  $('mSay').hidden = !lost;
  if (lost) setText('mSay', '방장과 다시 연결하고 있어요');
  M.seats.forEach((q, i) => {
    const e = $('mriv').children[i],
      out = M.out.includes(i),
      on = i === turn && !M.done && !M.win,
      cls = [on && 'next', out && 'out', i === M.my && 'me'].filter(Boolean).join(' '),
      txt = out ? '나감' : on ? '두는 중' : '대기',
      b = e.querySelector('b');
    if (e.className !== cls) e.className = cls;
    if (b.textContent !== txt) b.textContent = txt;
  });
}

/* ---------- 그리기 ---------- */
let omokWood = null;
/** 나무판은 크기가 바뀔 때 한 번만 그린다 */
function woodPic(W) {
  if (omokWood?.width === W) return omokWood;
  const c = document.createElement('canvas'),
    k = W / OMOK_N;
  c.width = c.height = W;
  const g = c.getContext('2d'),
    wood = g.createLinearGradient(0, 0, W, W);
  wood.addColorStop(0, '#ffe9bd');
  wood.addColorStop(1, '#f3c27a');
  g.fillStyle = wood;
  g.fillRect(0, 0, W, W);
  // 나뭇결과 왼쪽 위에서 오는 빛
  g.strokeStyle = '#c98f4522';
  g.lineWidth = Math.max(1, W / 300);
  for (let i = 0; i < 26; i++) {
    const y = (i + 0.3) * (W / 26);
    g.beginPath();
    g.moveTo(0, y);
    g.bezierCurveTo(W * 0.3, y + Math.sin(i * 1.7) * k * 0.4, W * 0.7, y - Math.cos(i * 2.3) * k * 0.4, W, y + Math.sin(i) * k * 0.2);
    g.stroke();
  }
  const lit = g.createRadialGradient(W * 0.15, W * 0.1, 0, W * 0.15, W * 0.1, W * 1.1);
  lit.addColorStop(0, '#ffffff66');
  lit.addColorStop(1, '#ffffff00');
  g.fillStyle = lit;
  g.fillRect(0, 0, W, W);
  for (const [o, col] of [[Math.max(1, W / 500), '#ffffff80'], [0, '#9c652a99']]) {
    g.strokeStyle = col;
    g.lineWidth = Math.max(1, W / 420);
    g.beginPath();
    for (let i = 0; i < OMOK_N; i++) {
      const q = (i + 0.5) * k + o;
      g.moveTo(q, k / 2);
      g.lineTo(q, W - k / 2);
      g.moveTo(k / 2, q);
      g.lineTo(W - k / 2, q);
    }
    g.stroke();
  }
  g.fillStyle = '#9c652a';
  for (const [x, y] of [[3, 3], [9, 3], [6, 6], [3, 9], [9, 9]]) {
    g.beginPath();
    g.arc((x + 0.5) * k, (y + 0.5) * k, k * 0.09, 0, TAU);
    g.fill();
  }
  return (omokWood = c);
}
const stonePics = new Map();
/** 도톰한 돌: 자리 색 받침 위에 과일 친구. 크기와 자리마다 한 번만 그려 둔다 */
function stonePic(p, c, m, k) {
  const key = [p, c, m, Math.round(k)].join();
  if (stonePics.has(key)) return stonePics.get(key);
  if (stonePics.size > 40) stonePics.clear();
  const S = OMOK_SEAT[p],
    cv = document.createElement('canvas'),
    w = (cv.width = cv.height = Math.ceil(k * 1.2)),
    g = cv.getContext('2d'),
    x = w / 2,
    y = w / 2 - k * 0.03,
    r = k * 0.46;
  g.fillStyle = S.edge;
  g.beginPath();
  g.arc(x, y + k * 0.07, r, 0, TAU);
  g.fill();
  const f = g.createRadialGradient(x - r * 0.45, y - r * 0.5, r * 0.1, x, y, r);
  f.addColorStop(0, '#ffffff');
  f.addColorStop(0.35, S.bg);
  f.addColorStop(1, S.bg);
  g.fillStyle = p === 0 ? S.bg : f;
  g.beginPath();
  g.arc(x, y, r, 0, TAU);
  g.fill();
  g.strokeStyle = S.edge;
  g.lineWidth = Math.max(1, k * 0.03);
  g.stroke();
  g.imageSmoothingQuality = 'high';
  drawFruit(g, CHARS[c].f, x, y + k * 0.01, k * 0.33, 0, { m });
  stonePics.set(key, cv);
  return cv;
}
function drawOmok(g, W) {
  const M = mini,
    k = W / OMOK_N,
    b = omokBoard(M.log),
    now = performance.now(),
    calm = reducedMotion.matches,
    px = (i) => ((i % OMOK_N) + 0.5) * k,
    py = (i) => (((i / OMOK_N) | 0) + 0.5) * k,
    last = M.log.length ? M.log.at(-1) >> 2 : -1,
    since = now - (M.putAt || 0);
  g.drawImage(woodPic(W), 0, 0);
  const stone = (i, p, alpha = 1) => {
    const x = px(i),
      y = py(i),
      won = M.win?.includes(i),
      fresh = i === last && !calm && alpha === 1,
      // 위에서 톡 떨어져 눌렸다가 돌아온다
      fall = fresh && since < 130 ? (1 - since / 130) * k * 0.9 : 0,
      sq = fresh && since >= 130 && since < 420 ? Math.sin(((since - 130) / 290) * Math.PI) * 0.16 * (1 - (since - 130) / 290) : 0,
      up = won && !calm ? Math.abs(Math.sin(now / 170 + M.win.indexOf(i) * 0.7)) * k * 0.16 : 0,
      pic = stonePic(p, M.seats[p].c, won ? 1 : 0, k);
    g.globalAlpha = alpha * 0.28;
    g.fillStyle = '#5a3210';
    g.beginPath();
    g.ellipse(x + k * 0.05, y + k * 0.4, k * 0.42 * (1 - fall / k / 3), k * 0.13, 0, 0, TAU);
    g.fill();
    g.globalAlpha = alpha;
    g.save();
    g.translate(x, y - fall - up + k * 0.4 * sq);
    g.scale(1 + sq, 1 - sq);
    g.drawImage(pic, -pic.width / 2, -pic.height / 2);
    g.restore();
    g.globalAlpha = 1;
  };
  b.forEach((p, i) => p >= 0 && stone(i, p));
  if (M.win) {
    // 이긴 다섯 돌을 잇는 줄
    const s = [...M.win].sort((a, c) => a - c),
      q = calm ? 1 : Math.min(1, Math.max(0, (since - 250) / 500));
    g.lineCap = 'round';
    for (const [w, col] of [[0.2, '#fff'], [0.11, '#ff5d73']]) {
      g.strokeStyle = col;
      g.lineWidth = k * w;
      g.globalAlpha = 0.85;
      g.beginPath();
      g.moveTo(px(s[0]), py(s[0]));
      g.lineTo(px(s[0]) + (px(s.at(-1)) - px(s[0])) * q, py(s[0]) + (py(s.at(-1)) - py(s[0])) * q);
      g.stroke();
    }
    g.globalAlpha = 1;
  } else if (last >= 0) {
    // 마지막에 둔 자리: 색과 모양(네 귀퉁이 꺾쇠)으로 함께 알린다
    const x = px(last),
      y = py(last),
      r = k * 0.55,
      q = k * 0.17;
    g.strokeStyle = '#e42950';
    g.lineWidth = k * 0.075;
    g.lineCap = 'round';
    g.beginPath();
    for (const [sx, sy] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) {
      g.moveTo(x + sx * r, y + sy * (r - q));
      g.lineTo(x + sx * r, y + sy * r);
      g.lineTo(x + sx * (r - q), y + sy * r);
    }
    g.stroke();
  }
  const p = omokMine();
  if (p >= 0 && M.pick >= 0 && b[M.pick] === -1) {
    stone(M.pick, p, 0.62);
    g.strokeStyle = '#2272eb';
    g.lineWidth = k * 0.09;
    g.setLineDash([k * 0.22, k * 0.16]);
    g.beginPath();
    g.arc(px(M.pick), py(M.pick), k * (0.62 + (calm ? 0 : 0.05 * Math.sin(now / 150))), 0, TAU);
    g.stroke();
    g.setLineDash([]);
    if (M.touch && !M.touch.mouse) drawLoupe(g, W, k, px(M.pick), py(M.pick));
  }
}
/** 돋보기: 손가락 위쪽(자리가 없으면 옆)에 고른 자리를 두 배로 보여 준다 */
function drawLoupe(g, W, k, cx, cy) {
  const r = k * 2.1,
    z = 1.7,
    tx = mini.touch.x * W,
    ty = mini.touch.y * W;
  let x = Math.max(r + 4, Math.min(W - r - 4, tx)),
    y = ty - r - k * 1.9;
  if (y < r + 4) (y = Math.max(r + 4, ty - k)), (x = tx < W / 2 ? Math.min(W - r - 4, tx + r + k * 2) : Math.max(r + 4, tx - r - k * 2));
  const c = (drawLoupe.c ||= document.createElement('canvas')),
    s = Math.ceil((r * 2) / z);
  c.width = c.height = s;
  c.getContext('2d').drawImage(g.canvas, cx - s / 2, cy - s / 2, s, s, 0, 0, s, s);
  g.save();
  g.beginPath();
  g.arc(x, y, r, 0, TAU);
  g.fillStyle = '#f7cf8d';
  g.fill();
  g.clip();
  g.drawImage(c, x - r, y - r, r * 2, r * 2);
  g.restore();
  g.lineWidth = k * 0.16;
  g.strokeStyle = '#fff';
  g.beginPath();
  g.arc(x, y, r, 0, TAU);
  g.stroke();
  g.lineWidth = k * 0.05;
  g.strokeStyle = '#2272eb';
  g.stroke();
}
