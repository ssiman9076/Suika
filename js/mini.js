/**
 * 미니게임 화면과 온라인: 고르기 화면, 그리기, 조작, 결과. 규칙은 minisim.js에 있다.
 * 온라인은 수박 대전과 같은 방을 쓴다. 방장이 모두의 상태(ms)를 모아 나눠 주고(mrl) 순위(mres)를 정한다
 */
const MINI = {
  suika: { name: '수박 대전', f: 10 },
  omok: {
    name: '과일 오목', f: 4, sub: '다섯 개를 먼저 이으면 승리',
    how: ['빈자리를 누르면 놓을 곳이 보이고, <b>여기에 두기</b>를 누르면 놓여요.', '가로, 세로, 대각선으로 내 과일 다섯 개를 먼저 이으면 이겨요.', '온라인에서는 2~4명이 차례로 두고, 한 번에 30초 안에 둬야 해요.'],
  },
  run: {
    name: '과일 달리기', f: 6, sub: '점프로 장애물을 넘어요',
    how: ['화면을 누르면 점프, 공중에서 한 번 더 누르면 2단 점프예요.', '상자와 잼 웅덩이는 뛰어넘고, 높이 나는 벌은 뛰지 말고 아래로 지나가요.', '하트 3개를 다 잃으면 끝나요. 과일 15개를 모으면 혼자 할 때는 하트가 차고, 대결에서는 상대에게 수박씨를 굴려요.'],
  },
  tower: {
    name: '과일탑 쌓기', f: 9, sub: '흔들리는 과일을 높이 쌓아요',
    how: ['과일이 좌우로 흔들려요. 화면을 누르면 떨어져요.', '한쪽으로 치우치면 무게를 못 이기고 무너져요. 반대쪽에 놓아 균형을 잡아요.', '하트 3개를 다 잃으면 끝나요. 딱 맞게 3번 이어 쌓으면 대결 상대에게 바람을 보내요. 대결은 90초예요.'],
  },
};
const BOT_NAMES = ['꾸준한 귤', '졸린 자두', '빠른 체리'];
const OMOK_TURN = 30; // 온라인에서 한 번 두는 시간(초)
let mini = null;

/* ---------- 고르기 화면 ---------- */
function openMini(kind) {
  const M = MINI[kind],
    best = getBest(kind);
  showScreen('mhome');
  $('mhT').textContent = M.name;
  $('mhS').textContent = M.sub + (best ? ` · 내 최고 ${best}${kind === 'run' ? 'm' : '층'}` : '');
  drawIcon($('mhC'), M.f, { m: 1 });
  $('mhHow').innerHTML = M.how.map((t) => `<li>${t}</li>`).join('');
  const row = (m, f, t, s, main) => `<button data-m="${m}"${main ? ' class="main"' : ''}><canvas data-f="${f}"></canvas><span><b>${t}</b><span class="sub">${s}</span></span></button>`;
  $('mhM').innerHTML =
    kind === 'omok'
      ? row('ai0', 0, '컴퓨터 · 쉬움', '천천히 배워요') + row('ai1', 4, '컴퓨터 · 보통', '제법 잘 막아요') + row('ai2', 10, '컴퓨터 · 어려움', '이기는 길을 찾아내요') + row('local', 7, '한 폰으로 둘이', '번갈아 놓아요') + row('online', 6, '온라인으로 친구와', '2명부터 4명까지', 1)
      : row('solo', M.f, '혼자 하기', '최고 기록에 도전해요') + row('ai', 4, '컴퓨터 셋과 대결', kind === 'run' ? '마지막까지 달리면 이겨요' : '90초 동안 가장 높이 쌓아요') + row('online', 10, '온라인으로 친구와', '2명부터 4명까지', 1);
  for (const c of $('mhM').querySelectorAll('canvas')) drawIcon(c, +c.dataset.f);
  $('mhM').onclick = (e) => {
    const m = e.target.closest('[data-m]')?.dataset.m;
    if (!m) return;
    if (m === 'online') {
      match.gm = kind;
      showScreen('lobby');
      lobbyDraw();
      return;
    }
    const me = { id: 'me', n: m === 'local' ? '1번' : '나', c: myChar },
      other = (k) => (myChar + 1 + k * 2) % CHARS.length;
    if (m === 'solo') startMini(kind, 'solo', { seats: [me] });
    else if (m === 'local') startMini(kind, 'local', { seats: [me, { id: 'p2', n: '2번', c: other(0) }] });
    else if (kind === 'omok') startMini(kind, 'ai', { seats: [me, { id: 'b0', n: ['느긋한 블루베리', '꾸준한 귤', '매서운 수박'][m[2]], c: other(0) }], lv: +m[2] });
    else startMini(kind, 'ai', { seats: [me, ...BOT_NAMES.map((n, k) => ({ id: 'b' + k, n, c: other(k) }))] });
  };
}
$('miniMenu').onclick = (e) => {
  const k = e.target.closest('[data-k]')?.dataset.k;
  if (k) openMini(k);
};
$('mhBack').onclick = () => showScreen('home');

/* ---------- 시작 ---------- */
function startMini(kind, mode, o) {
  const seed = o.seed ?? (Math.random() * 1e9) | 0,
    n = o.seats.length;
  showScreen('mplay');
  // 같은 과일 친구를 고른 사람이 있어도 오목 돌이 구별되도록 겹치지 않게 바꾼다(자리 순서대로)
  const used = new Set(),
    seats = o.seats.map((q) => {
      let c = q.c;
      if (kind === 'omok') while (used.has(c)) c = (c + 1) % CHARS.length;
      used.add(c);
      return { ...q, c };
    });
  mini = {
    kind, mode, seats, seed, o,
    my: Math.max(0, seats.findIndex((q) => q.id === (mode === 'online' ? peerLink.id : 'me'))),
    t: -3, t0: Date.now() + 3000, steps: 0, live: false, done: false,
    rem: {}, // 온라인: 다른 사람의 최신 상태
    left: new Set(), // 방장: 나간 사람
    out: [], // 나간 사람의 자리번호
    at: {}, got: {}, turn: 0, fx: [], shake: 0,
  };
  const M = mini,
    solo = mode === 'solo';
  if (kind === 'omok') {
    Object.assign(M, { log: [], first: (o.first ?? seed) % n, pick: -1, turnAt: 0, win: null });
    if (mode !== 'online') M.first = o.first ?? 0;
  } else {
    const Sim = kind === 'run' ? RunSim : TowerSim;
    M.sims = seats.map((q, i) => (i === M.my ? new Sim(seed, { solo }) : mode === 'ai' ? new Sim(seed, { bot: true }) : null));
    M.sims.forEach((s, i) => s && (s.onAttack = () => miniAttack(i)));
    wireSim(M.sims[M.my]);
  }
  $('mT').textContent = '';
  $('mGo').hidden = kind !== 'omok';
  $('mHint').hidden = kind === 'omok';
  $('mHint').textContent = kind === 'run' ? '누르면 점프 · 한 번 더 누르면 2단 점프' : '누르면 과일이 떨어져요';
  $('mSay').hidden = true;
  $('mriv').hidden = solo;
  $('mriv').innerHTML = seats.map(() => '<div><canvas></canvas><span><p></p><b></b></span></div>').join('');
  seats.forEach((q, i) => {
    const e = $('mriv').children[i];
    drawChar(e.querySelector('canvas'), q.c, 0);
    e.querySelector('p').textContent = q.n + (mode === 'online' && i === M.my ? ' (나)' : '');
    e.style.setProperty('--c', CHARS[q.c].c);
  });
  sfx('round');
}
function wireSim(s) {
  const M = mini,
    pop = (txt, c = '#d92f55') => M.fx.push({ txt, c, t: 0 });
  if (M.kind === 'run') {
    s.onJump = (k) => sfx('drop', { rate: k > 1 ? 1.5 : 1.2 });
    s.onFruit = () => sfx('pop', { rate: 1.1 + (s.fruits % 15) * 0.05, vol: 0.7, vary: false });
    s.onHeart = () => (pop('하트 충전!', '#1f9d57'), sfx('item'));
    s.onHit = () => {
      M.shake = 0.35;
      sfx('hit');
      buzz(40);
      pop(s.lives ? '아야!' : '탈락!');
    };
  } else {
    s.onDrop = () => sfx('drop');
    s.onLand = (p, c) => {
      sfx('thud', { rate: 0.9 });
      if (p) {
        sfx('sparkle', { rate: 1 + c * 0.06, vary: false });
        pop(c > 1 ? `딱 맞음! ${c}연속` : '딱 맞음!', '#2272eb');
      } else if (s.lean().v > 0.7) pop('기우뚱! 조심해요', '#e07800');
      M.bump = 1;
    };
    s.onMiss = () => (pop('빗나갔어요!'), sfx('hit'), buzz(40));
    s.onCollapse = () => {
      pop('와르르!');
      M.shake = 0.6;
      sfx('bomb');
      buzz(90);
    };
  }
}
/** 자리 i가 공격한다: 살아 있는 다음 사람에게 차례로 */
function miniAttack(i) {
  const M = mini,
    n = M.seats.length;
  M.turns ??= {};
  let k = M.turns[i] ?? i;
  for (let j = 0; j < n; j++) {
    k = (k + 1) % n;
    if (k !== i && !miniState(k)?.x && !M.out.includes(k)) break;
  }
  if (k === i || miniState(k)?.x) return;
  M.turns[i] = k;
  const word = M.kind === 'run' ? '수박씨' : '바람';
  if (i === M.my) {
    M.fx.push({ txt: `${M.seats[k].n}에게 ${word}!`, c: '#2272eb', t: 0 });
    sfx('attack');
  }
  if (M.mode === 'online') M.at[M.seats[k].id] = (M.at[M.seats[k].id] || 0) + 1;
  else miniHurt(k, 1, i);
}
function miniHurt(k, n, from) {
  const M = mini;
  M.sims[k]?.attacked(n);
  if (k !== M.my || M.sims[k].dead) return;
  M.fx.push({ txt: M.kind === 'run' ? `${M.seats[from].n}의 수박씨!` : `${M.seats[from].n}의 바람!`, c: '#e07800', t: 0 });
  sfx('counter');
}
/** 자리 i의 공개 상태. x는 끝났는지, v는 순위를 정하는 값 */
function miniState(i) {
  const M = mini,
    s = M.sims?.[i];
  if (!s) return M.rem[M.seats[i].id];
  if (M.kind === 'run') return { d: s.d, X: Math.round(s.x), y: Math.round(s.y), h: s.lives, x: s.dead ? 1 : 0, v: s.d };
  return { n: s.blocks.length, d: s.top, h: s.lives, x: s.dead ? 1 : 0, v: s.top * 100000 + s.pts };
}

/* ---------- 온라인 ---------- */
/** 방장: 고른 미니게임을 준비된 친구들과 시작한다 */
function hostStartMini() {
  const ids = match.guests.filter((id) => findPeer(id)?.presence.rdy);
  if (!ids.length) return waitDraw();
  match.round++;
  match.guest = null;
  match.gone = 0;
  const seed = (Math.random() * 1e9) | 0,
    seats = [{ id: peerLink.id, n: myNick(), c: myChar }, ...ids.map((id) => ({ id, n: nickOf(findPeer(id)), c: charOf(findPeer(id).presence) }))];
  sendState({ round: match.round, seats, seed, gm: match.gm, pl: 1, res: null, out: null, rl: null, ms: null, mrl: null, mout: null, mres: null });
  startMini(match.gm, 'online', { seats, seed });
}
/** 친구: 방장이 시작한 미니게임에 들어간다 */
function guestStartMini(p, seats, r) {
  match.round = r;
  sendState({ rdy: false, ms: null });
  startMini(p.gm, 'online', {
    seed: p.seed | 0,
    seats: seats.filter((q) => q && typeof q.id === 'string').map((q) => ({ id: q.id, n: nickOf({ presence: { nick: q.n } }), c: charOf({ ch: q.c }) })),
  });
}
let miniSentAt = 0;
function miniNet(now) {
  const M = mini;
  if (M.done) return;
  const host = match.host,
    hp = host ? null : findPeer(match.to)?.presence;
  // 받기
  M.seats.forEach((q, i) => {
    if (i === M.my) return;
    const st = host || q.id === match.to ? findPeer(q.id)?.presence.ms : hp?.mrl?.[q.id];
    if (!st || st.r !== match.round) return;
    M.rem[q.id] = st;
    const a = st.at?.[M.seats[M.my].id] | 0;
    if (a > (M.got[q.id] || 0)) {
      miniHurt(M.my, Math.min(3, a - (M.got[q.id] || 0)), i);
      M.got[q.id] = a;
    }
  });
  if (host) M.out = M.seats.map((q, i) => (M.left.has(q.id) ? i : -1)).filter((i) => i >= 0);
  else if (hp?.round === match.round && Array.isArray(hp.mout)) M.out = hp.mout;
  if (M.kind === 'omok') omokSync(now);
  let res = null;
  if (host) res = miniJudge();
  // 보내기
  if (now - miniSentAt > 100 || res) {
    miniSentAt = now;
    const st = M.kind === 'omok' ? { log: M.log } : miniState(M.my);
    const o = { ms: { r: match.round, ...st, at: M.at } };
    if (host) {
      o.mout = M.out;
      o.mrl = Object.fromEntries(M.seats.filter((q) => M.rem[q.id]).map((q) => [q.id, M.rem[q.id]]));
      if (M.kind === 'omok') o.mrl = null; // 오목은 방장의 기록만 있으면 된다
      if (res) o.mres = { r: match.round, ...res };
    }
    const k = JSON.stringify(o);
    if (k !== M.sentKey) {
      M.sentKey = k;
      sendState(o);
    }
  }
  if (res) return finishMini(res);
  if (!host) {
    if (hp?.mres?.r === match.round && Array.isArray(hp.mres.rank)) {
      if (Array.isArray(hp.ms?.log)) M.log = hp.ms.log;
      return finishMini(hp.mres);
    }
    if (match.gone && now - match.gone > GRACE) abortMini('방장과 연결이 너무 오래 끊겼어요');
  }
}
/** 방장과 혼자·컴퓨터 대결: 끝났으면 순위를, 아니면 null. rank는 1등부터의 자리번호 */
function miniJudge() {
  const M = mini,
    n = M.seats.length,
    all = M.seats.map((_, i) => i),
    inn = all.filter((i) => !M.out.includes(i));
  if (M.kind === 'omok') {
    const w = M.log.length ? M.log.at(-1) & 3 : -1;
    const one = (i) => ({ rank: [i, ...all.filter((k) => k !== i)] });
    if (w >= 0 && omokWin(omokBoard(M.log), M.log.at(-1) >> 2, w)) return one(w);
    if (inn.length === 1) return one(inn[0]);
    if (M.log.length === OMOK_N * OMOK_N) return { rank: all, tie: 1 };
    return null;
  }
  const alive = inn.filter((i) => !miniState(i)?.x);
  if (n > 1 && inn.length > 1 && (M.kind === 'run' ? alive.length > 1 : alive.length && M.t < TOWER.time + 6)) return null;
  if (n === 1 && alive.length) return null;
  const v = (i) => (M.out.includes(i) ? -1 : (M.kind === 'run' && alive.includes(i) ? 1e9 : 0) + (miniState(i)?.v || 0));
  return { rank: all.sort((a, b) => v(b) - v(a)) };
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
      if ((e & 3) === t && e >> 2 < OMOK_N * OMOK_N && omokBoard(M.log)[e >> 2] === -1) omokPut(e >> 2, t);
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
  if (mini && !mini.done) finishMini({ rank: null }, why);
}

/* ---------- 결과 ---------- */
function finishMini(res, why = '') {
  const M = mini;
  if (!M || M.done) return;
  M.done = true;
  if (M.mode === 'online' && match.host) sendState({ pl: null });
  const n = M.seats.length,
    rank = res.rank,
    pos = rank ? rank.indexOf(M.my) + 1 : 0,
    unit = M.kind === 'run' ? 'm' : '층',
    mine = M.kind === 'omok' ? 0 : miniState(M.my).d,
    old = M.kind === 'omok' || !rank ? 0 : saveBest(M.kind, mine),
    rec = mine > old && mine > 0;
  let win = pos === 1,
    title,
    sub = why;
  if (!rank) title = '승부를 못 냈어요';
  else if (n === 1) {
    win = rec;
    title = rec ? '새 기록이에요!' : '게임 끝';
    sub = `${mine}${unit}` + (rec ? (old ? ` · 예전 기록 ${old}${unit}` : '') : ` · 최고 ${old}${unit}`);
  } else if (res.tie) title = '비겼어요';
  else if (M.kind === 'omok') {
    const w = M.seats[rank[0]];
    title = M.mode === 'local' ? w.n + ' 승리!' : win ? '이겼어요!' : '아쉽게 졌어요';
    sub = M.log.length && omokWin(omokBoard(M.log), M.log.at(-1) >> 2, rank[0]) ? (win && M.mode !== 'local' ? `${M.log.length}수 만에 다섯 개를 이었어요` : `${w.n}님이 다섯 개를 이었어요`) : '상대가 나갔어요';
    if (M.mode === 'local') win = true;
  } else {
    title = win ? (M.kind === 'run' ? '최후의 1인! 우승이에요' : '가장 높이 쌓았어요!') : pos + '등이에요';
    sub = `내 기록 ${mine}${unit}` + (rec ? ' · 새 기록!' : '');
  }
  $('eT').textContent = title;
  $('eS').textContent = sub;
  document.querySelector('#sheet .sc').hidden = $('tip').hidden = true;
  $('stats').innerHTML = '';
  $('share').hidden = $('cer').hidden = true;
  $('eC').hidden = false;
  const box = $('ranks');
  box.hidden = !rank || n === 1 || M.kind === 'omok';
  box.innerHTML = box.hidden ? '' : rank.map(() => '<li><i></i><canvas></canvas><span></span><b class="num"></b></li>').join('');
  if (!box.hidden)
    rank.forEach((i, k) => {
      const e = box.children[k],
        q = M.seats[i];
      e.className = i === M.my ? 'me' : '';
      e.children[0].textContent = k + 1 + '등';
      drawChar(e.children[1], q.c, k ? 0 : 1);
      e.children[2].textContent = q.n + (i === M.my && M.mode === 'online' ? ' (나)' : '');
      e.children[3].textContent = M.out.includes(i) ? '나감' : (miniState(i)?.d ?? 0) + unit;
    });
  const canGo = M.mode !== 'online' || match.host || findPeer(match.to)?.presence.m === 'host';
  $('again').disabled = !canGo;
  $('again').textContent = !canGo ? '방장이 나갔어요' : M.mode === 'online' ? '대기실로 가서 다시 하기' : '한 판 더';
  setTimeout(
    () => {
      if (mini !== M) return;
      jingle(!rank || res.tie ? 'draw' : n === 1 && rec ? 'record' : win ? 'win' : 'lose');
      $('end').hidden = false;
      if (win && rank && !res.tie) confetti();
      drawIcon($('eC'), win ? MINI[M.kind].f : rank ? SEED : 4, { m: 1 });
      $('again').focus();
    },
    M.kind === 'omok' && rank ? 1900 : 1100,
  );
}
function miniAgain() {
  const M = mini;
  if (M.mode === 'online') {
    if (!match.host) sendState({ rdy: false });
    showScreen('wait');
    waitDraw();
  } else startMini(M.kind, M.mode, { ...M.o, seed: undefined, first: M.kind === 'omok' ? (M.first + 1) % M.seats.length : undefined });
}
function quitMini() {
  const M = mini;
  if (M.mode === 'online') leaveRoom();
  else openMini(M.kind);
}
$('mQuit').onclick = quitMini;

/* ---------- 조작 ---------- */
function omokPut(cell, p) {
  const M = mini;
  M.log = [...M.log, cell * 4 + p];
  M.pick = -1;
  M.putAt = performance.now();
  M.turnAt = Date.now();
  sfx('drop', { rate: 0.8 + p * 0.15 });
  const w = omokWin(omokBoard(M.log), cell, p);
  if (w) {
    M.win = w;
    sfx('fever');
  }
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
const miniAct = () => {
  const s = mini?.sims?.[mini.my];
  if (!s || !mini.live || mini.done) return;
  mini.kind === 'run' ? s.jump() : s.release();
};
$('ma').addEventListener('pointerdown', (e) => {
  if (!mini) return;
  e.preventDefault();
  if (mini.kind !== 'omok') return miniAct();
  if (omokMine() < 0) return;
  const r = $('mc').getBoundingClientRect(),
    k = r.width / OMOK_N,
    x = Math.floor((e.clientX - r.left) / k),
    y = Math.floor((e.clientY - r.top) / k);
  if (x < 0 || y < 0 || x >= OMOK_N || y >= OMOK_N) return;
  const i = y * OMOK_N + x;
  if (omokBoard(mini.log)[i] !== -1) return;
  if (mini.pick !== i) sfx('tick', { rate: 1.3, vol: 0.6 });
  mini.pick = i;
});
$('ma').addEventListener('touchstart', (e) => e.preventDefault(), { passive: false }); // 두 번 눌러 확대되는 것을 막는다
addEventListener('keydown', (e) => {
  if (!mini || mini.done || e.target.closest?.('button')) return;
  if (mini.kind !== 'omok') {
    if (/^(Space|ArrowUp|KeyW)$/.test(e.code)) {
      e.preventDefault();
      if (!e.repeat) miniAct();
    }
    return;
  }
  const d = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[e.code];
  if (d) {
    e.preventDefault();
    const c = mini.pick < 0 ? ((OMOK_N * OMOK_N) / 2) | 0 : mini.pick,
      x = Math.max(0, Math.min(OMOK_N - 1, (c % OMOK_N) + d[0])),
      y = Math.max(0, Math.min(OMOK_N - 1, ((c / OMOK_N) | 0) + d[1]));
    mini.pick = y * OMOK_N + x;
  } else if (e.code === 'Space' || e.code === 'Enter') {
    e.preventDefault();
    if (mini.pick >= 0 && omokBoard(mini.log)[mini.pick] === -1) $('mGo').onclick();
  }
});

/* ---------- 매 프레임 ---------- */
function miniTick(dt) {
  const M = mini;
  if (sidewaysPhone.matches && M.mode !== 'online') return;
  if (M.mode === 'online') M.t = (Date.now() - M.t0) / 1000;
  else M.t += dt;
  if (M.t >= 0 && !M.live && !M.done) {
    M.live = true;
    M.turnAt = Date.now();
    sfx('go');
  }
  if (M.sims) {
    // 온라인은 시계를 기준으로 맞춰서, 잠깐 멈췄다 돌아와도 모두 같은 자리를 달린다
    const target = Math.floor(M.t * 60);
    for (let n = 0; M.steps < target && n < 1200; n++, M.steps++) {
      if (M.done && M.kind === 'run') break;
      for (const s of M.sims) s?.step(1 / 60);
    }
  } else if (M.mode === 'ai' && M.live && !M.done && !M.win) {
    const t = omokTurn(M.log, 2, M.first);
    if (t !== M.my && Date.now() - M.turnAt > 650 + (M.log.length % 3) * 250) {
      const b = omokBoard(M.log);
      if (b.includes(-1)) omokPut(omokMove(b, t, [M.my], M.o.lv), t);
    }
  }
  if (M.mode === 'online') miniNet(Date.now());
  else if (!M.done && M.live) {
    const r = miniJudge();
    if (r) finishMini(r);
  }
}
setInterval(() => document.hidden && mini?.mode === 'online' && miniTick(0), 500);

function miniFrame(dt) {
  miniTick(dt);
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
  M.shake = Math.max(0, M.shake - dt);
  for (const e of M.fx) e.t += dt;
  M.fx = M.fx.filter((e) => e.t < 1.1).slice(-3);
  miniBar();
  const area = $('ma'),
    W = area.clientWidth,
    H = area.clientHeight,
    cv = $('mc');
  if (W < 20 || H < 20) return;
  const w = M.kind === 'omok' ? Math.min(W, H) : W,
    h = M.kind === 'omok' ? w : H,
    d = perf.low ? 1 : Math.min(2, devicePixelRatio || 1);
  if (cv.width !== Math.round(w * d) || cv.height !== Math.round(h * d)) {
    cv.width = Math.round(w * d);
    cv.height = Math.round(h * d);
    cv.style.width = w + 'px';
    cv.style.height = h + 'px';
  }
  const g = cv.getContext('2d');
  g.setTransform(1, 0, 0, 1, 0, 0);
  g.imageSmoothingQuality = 'high';
  ({ omok: drawOmok, run: drawRun, tower: drawTower })[M.kind](g, cv.width, cv.height, dt);
}
const hearts = (n) => '♥'.repeat(Math.max(0, n)) + '♡'.repeat(Math.max(0, 3 - n));
function miniBar() {
  const M = mini,
    me = M.sims && miniState(M.my),
    turn = M.kind === 'omok' ? omokTurn(M.log, M.seats.length, M.first, M.out) : -1;
  if (M.kind === 'omok') {
    const mine = omokMine(),
      left = Math.max(0, Math.ceil(OMOK_TURN - (Date.now() - M.turnAt) / 1000));
    setText('mT', M.done || M.win ? '끝!' : !M.live ? '준비' : M.mode === 'local' ? M.seats[turn].n + ' 차례' : mine >= 0 ? '내 차례예요' : M.seats[turn].n + ' 차례');
    setText('mS', M.mode === 'online' && M.live && !M.done ? left + '초' : M.log.length + '수');
    $('mGo').disabled = mine < 0 || M.pick < 0;
    setText('mGo', mine < 0 ? '상대가 두는 중이에요' : M.pick < 0 ? '놓을 자리를 눌러요' : '여기에 두기');
  } else {
    setText('mT', M.kind === 'run' ? me.d + 'm' : me.n + '층');
    setText('mS', hearts(me.h) + (M.kind === 'tower' && M.mode !== 'solo' ? ` · ${Math.max(0, Math.ceil(TOWER.time - Math.max(0, M.t)))}초` : M.kind === 'run' ? ` · 과일 ${M.sims[M.my].fruits % RUN.attackEvery}/${RUN.attackEvery}` : ''));
    const wait = me.x && !M.done && M.seats.length > 1;
    $('mSay').hidden = !wait;
    if (wait) setText('mSay', M.kind === 'run' ? '탈락! 남은 친구들을 구경해요' : '끝! 다른 사람을 기다려요');
  }
  if (M.mode === 'online' && !match.host && match.gone && !M.done) {
    $('mSay').hidden = false;
    setText('mSay', '방장과 다시 연결하고 있어요');
  } else if (M.kind === 'omok') $('mSay').hidden = true;
  if (M.mode === 'solo') return;
  M.seats.forEach((q, i) => {
    const e = $('mriv').children[i],
      st = M.sims || M.kind !== 'omok' ? miniState(i) : null,
      out = M.out.includes(i),
      cls = (M.kind === 'omok' ? (i === turn && !M.done ? 'next' : '') : st?.x ? 'out' : '') + (out ? ' out' : '') + (i === M.my ? ' me' : ''),
      txt = out ? '나감' : M.kind === 'omok' ? (i === turn && !M.done ? '두는 중' : '대기') : M.kind === 'run' ? (st?.x ? '탈락' : hearts(st?.h ?? 3)) : `${st?.n ?? 0}층`;
    if (e.className !== cls) e.className = cls;
    const b = e.querySelector('b');
    if (b.textContent !== txt) b.textContent = txt;
  });
}

/* ---------- 그리기 ---------- */
const charPics = new Map();
/** 장식까지 그린 과일 친구 그림(반지름 = 폭 / 2.65) */
function charPic(c, m) {
  const k = c + '|' + m;
  if (!charPics.has(k)) {
    const cv = document.createElement('canvas');
    Object.defineProperty(cv, 'clientWidth', { value: 96 });
    drawChar(cv, c, m);
    charPics.set(k, cv);
  }
  return charPics.get(k);
}
function drawBuddy(g, c, x, y, r, m = 0, a = 0) {
  const s = r * 2.65;
  g.save();
  g.translate(x, y);
  g.rotate(a);
  g.drawImage(charPic(c, m), -s / 2, -s / 2, s, s);
  g.restore();
}
function drawPops(g, W, y) {
  g.textAlign = 'center';
  g.lineJoin = 'round';
  mini.fx.forEach((e, i) => {
    const z = reducedMotion.matches ? 1 : easeBack(e.t * 5);
    g.save();
    g.globalAlpha = Math.min(1, (1.1 - e.t) * 3);
    g.translate(W / 2, y + i * 40 - e.t * 24);
    g.scale(z, z);
    g.font = gameFont(28);
    g.lineWidth = 8;
    g.strokeStyle = '#fff';
    g.strokeText(e.txt, 0, 0);
    g.fillStyle = e.c;
    g.fillText(e.txt, 0, 0);
    g.restore();
  });
}
function drawOmok(g, W) {
  const M = mini,
    k = W / OMOK_N,
    b = omokBoard(M.log),
    now = performance.now();
  const wood = g.createLinearGradient(0, 0, W, W);
  wood.addColorStop(0, '#ffe3ad');
  wood.addColorStop(1, '#f7c981');
  g.fillStyle = wood;
  g.fillRect(0, 0, W, W);
  g.strokeStyle = '#a8713066';
  g.lineWidth = Math.max(1, W / 420);
  g.beginPath();
  for (let i = 0; i < OMOK_N; i++) {
    const q = (i + 0.5) * k;
    g.moveTo(q, k / 2);
    g.lineTo(q, W - k / 2);
    g.moveTo(k / 2, q);
    g.lineTo(W - k / 2, q);
  }
  g.stroke();
  g.fillStyle = '#a87130';
  for (const [x, y] of [[3, 3], [9, 3], [6, 6], [3, 9], [9, 9]]) {
    g.beginPath();
    g.arc((x + 0.5) * k, (y + 0.5) * k, k * 0.09, 0, TAU);
    g.fill();
  }
  const last = M.log.length ? M.log.at(-1) >> 2 : -1,
    stone = (i, p, alpha = 1) => {
      const x = ((i % OMOK_N) + 0.5) * k,
        y = (((i / OMOK_N) | 0) + 0.5) * k,
        c = M.seats[p].c,
        z = i === last && !reducedMotion.matches ? easeBack((now - (M.putAt || 0)) / 260) : 1,
        won = M.win?.includes(i),
        up = won && !reducedMotion.matches ? Math.abs(Math.sin(now / 160 + i)) * k * 0.14 : 0;
      g.globalAlpha = alpha;
      g.fillStyle = '#7a4b2540';
      g.beginPath();
      g.ellipse(x, y + k * 0.4, k * 0.36, k * 0.1, 0, 0, TAU);
      g.fill();
      // 바탕 원의 색으로 누구 돌인지 한눈에 보이게 한다
      g.fillStyle = CHARS[c].c;
      g.beginPath();
      g.arc(x, y - up, k * 0.46 * z, 0, TAU);
      g.fill();
      g.strokeStyle = won ? '#fff' : '#ffffffb0';
      g.lineWidth = k * (won ? 0.1 : 0.05);
      g.stroke();
      drawFruit(g, CHARS[c].f, x, y - up, k * 0.36 * z, 0, { m: won ? 1 : 0 });
      if (i === last && !won) {
        g.fillStyle = '#e42950';
        g.strokeStyle = '#fff';
        g.lineWidth = k * 0.05;
        g.beginPath();
        g.arc(x + k * 0.33, y - k * 0.33, k * 0.11, 0, TAU);
        g.fill();
        g.stroke();
      }
      g.globalAlpha = 1;
    };
  b.forEach((p, i) => p >= 0 && stone(i, p));
  const p = omokMine();
  if (p >= 0 && M.pick >= 0 && b[M.pick] === -1) {
    stone(M.pick, p, 0.6);
    const x = ((M.pick % OMOK_N) + 0.5) * k,
      y = (((M.pick / OMOK_N) | 0) + 0.5) * k;
    g.strokeStyle = '#2272eb';
    g.lineWidth = k * 0.09;
    g.setLineDash([k * 0.22, k * 0.16]);
    g.beginPath();
    g.arc(x, y, k * (0.6 + 0.05 * Math.sin(now / 150)), 0, TAU);
    g.stroke();
    g.setLineDash([]);
  }
  g.setTransform(W / 360, 0, 0, W / 360, 0, 0);
  drawPops(g, 360, 150);
}
function miniSky(g, W, H, x) {
  const s = g.createLinearGradient(0, 0, 0, H);
  s.addColorStop(0, '#bfe6ff');
  s.addColorStop(0.75, '#fff3dc');
  g.fillStyle = s;
  g.fillRect(0, 0, W, H);
  g.fillStyle = '#ffffffd0';
  for (let i = 0; i < 4; i++) {
    const X = ((((i * 190 - x * 0.12) % (W + 200)) + W + 200) % (W + 200)) - 100,
      Y = H * (0.1 + (i % 3) * 0.13);
    g.beginPath();
    g.ellipse(X, Y, 46, 15, 0, 0, TAU);
    g.ellipse(X - 14, Y - 11, 20, 16, 0, 0, TAU);
    g.ellipse(X + 12, Y - 15, 22, 20, 0, 0, TAU);
    g.fill();
  }
}
const crate = (g, x, y, w, h) => {
  g.fillStyle = '#d99a55';
  g.strokeStyle = '#8f5a26';
  g.lineWidth = 3;
  g.beginPath();
  g.roundRect(x, y, w, h, 5);
  g.fill();
  g.stroke();
  g.beginPath();
  g.moveTo(x + 5, y + h * 0.33);
  g.lineTo(x + w - 5, y + h * 0.33);
  g.moveTo(x + 5, y + h * 0.67);
  g.lineTo(x + w - 5, y + h * 0.67);
  g.stroke();
};
function drawRun(g, cw, ch) {
  const M = mini,
    s = M.sims[M.my],
    W = RUN.view,
    k = cw / W,
    H = ch / k,
    G = H * 0.74, // 땅 높이
    X = (x) => x - s.x + RUN.at,
    calm = reducedMotion.matches;
  g.setTransform(k, 0, 0, k, 0, 0);
  if (M.shake > 0 && OPT.shake && !calm) g.translate(Math.sin(s.t * 70) * 12 * M.shake, 0);
  miniSky(g, W, H, s.x);
  for (const [sp, col, base, amp] of [[0.2, '#cdebc0', 90, 26], [0.45, '#a9dba0', 44, 18]]) {
    g.fillStyle = col;
    g.beginPath();
    g.moveTo(-20, H);
    for (let x = -20; x <= W + 20; x += 20) g.lineTo(x, G - base - Math.sin((x + s.x * sp) / 90) * amp - Math.sin((x + s.x * sp) / 37) * amp * 0.3);
    g.lineTo(W + 20, H);
    g.fill();
  }
  g.fillStyle = '#8fcf6e';
  g.fillRect(-20, G, W + 40, H - G);
  g.fillStyle = '#6fb653';
  g.fillRect(-20, G, W + 40, 9);
  g.fillStyle = '#7cc05e';
  for (let i = -1; i < 10; i++) for (let r = 0; r < 3; r++) {
    g.beginPath();
    g.ellipse(((i * 60 + r * 27 - (s.x % 60)) | 0) + 0.5, G + 34 + r * 30, 13, 4, 0, 0, TAU);
    g.fill();
  }
  for (const c of s.coins) drawFruit(g, c.l, X(c.x), G - c.y - (calm ? 0 : Math.sin(s.t * 5 + c.x) * 3), 12, 0, { m: 1 });
  for (const o of s.obs) {
    const x = X(o.x);
    if (x > W + 60 || x < -160) continue;
    if (o.k < 2) for (let y = 0; y < o.h; y += 38) crate(g, x, G - y - 38, o.w, 38);
    else if (o.k === 2) {
      g.fillStyle = '#c21f45';
      g.beginPath();
      g.ellipse(x + o.w / 2, G + 5, o.w / 2 + 6, 11, 0, 0, TAU);
      g.fill();
      g.fillStyle = '#ff7b93';
      g.beginPath();
      g.ellipse(x + o.w * 0.35, G + 2, o.w * 0.16, 3, 0, 0, TAU);
      g.fill();
    } else {
      const cx = x + o.w / 2,
        cy = G - o.y - o.h / 2 + (calm ? 0 : Math.sin(s.t * 7 + o.id) * 3);
      g.fillStyle = '#e8f6ffdd';
      for (const q of [-1, 1]) {
        g.beginPath();
        g.ellipse(cx + q * 6, cy - 17, 7, 12 + (calm ? 0 : Math.sin(s.t * 50) * 3), q * 0.5, 0, TAU);
        g.fill();
      }
      g.save();
      g.beginPath();
      g.ellipse(cx, cy, 21, 15, 0, 0, TAU);
      g.fillStyle = '#ffc928';
      g.fill();
      g.clip();
      g.fillStyle = '#3f2b1c';
      g.fillRect(cx - 1, cy - 16, 6, 32);
      g.fillRect(cx + 10, cy - 16, 6, 32);
      g.restore();
      g.fillStyle = '#3f2b1c';
      g.beginPath();
      g.arc(cx - 11, cy - 3, 3, 0, TAU);
      g.fill();
    }
  }
  for (const q of s.seeds) if (X(q.x) < W + 40) drawFruit(g, SEED, X(q.x), G - 15, 15, -q.x / 15);
  // 달리는 과일: 다른 사람은 반투명하게 뒤에, 나는 맨 앞에
  const body = (c, x, y, st, al, name) => {
    const run = y <= 0 && !st.x && M.live && !M.done,
      q = s.t * 16 + c;
    g.globalAlpha = al * 0.25;
    g.fillStyle = '#2b402b';
    g.beginPath();
    g.ellipse(x, G + 4, Math.max(8, 20 - y / 12), 4, 0, 0, TAU);
    g.fill();
    g.globalAlpha = al;
    g.fillStyle = '#5a3a2a';
    for (const f of [0, Math.PI]) {
      g.beginPath();
      g.ellipse(x + (run ? Math.cos(q + f) * 9 : f ? 7 : -7), G - y - 1 - (run ? Math.max(0, Math.sin(q + f)) * 7 : 0), 7, 4.5, 0, 0, TAU);
      g.fill();
    }
    drawBuddy(g, c, x, G - y - RUN.r - 3 - (run && !calm ? Math.abs(Math.sin(q)) * 2 : 0), RUN.r, st.m, y > 0 ? -0.12 : 0.08);
    if (name) {
      g.fillStyle = '#33231f';
      g.font = gameFont(12);
      g.textAlign = 'center';
      g.fillText(name, x, G - y - 58);
    }
    g.globalAlpha = 1;
  };
  let slot = 0;
  M.seats.forEach((p, i) => {
    if (i === M.my) return;
    const st = miniState(i);
    slot++;
    if (!st || st.x || M.out.includes(i)) return;
    // 늦게 도착한 상태는 조금 뒤처져 보이므로 가까이 모아 그린다
    M.gy ??= {};
    M.gy[i] = (M.gy[i] ?? 0) + ((st.y || 0) - (M.gy[i] ?? 0)) * 0.45;
    body(p.c, s.dead ? RUN.at + (slot - 1) * 52 : RUN.at - 22 * slot + 8, M.gy[i] < 2 ? 0 : M.gy[i], { m: 0 }, s.dead ? 1 : 0.5, s.dead && p.n);
  });
  if (!s.dead && (s.inv <= 0 || calm || Math.sin(s.t * 40) > -0.2)) body(M.seats[M.my].c, RUN.at, s.y, { m: s.inv > 0.9 ? 2 : s.y > 0 ? 1 : 0 }, 1);
  drawPops(g, W, H * 0.3);
}
const blockPics = [];
/** 네모난 과일: 과일 그림을 둥근 네모로 자른 것 */
function blockPic(l) {
  if (blockPics[l]) return blockPics[l];
  const c = document.createElement('canvas'),
    w = TOWER.w * 2,
    h = TOWER.h * 2;
  c.width = w;
  c.height = h;
  const g = c.getContext('2d');
  g.beginPath();
  g.roundRect(3, 3, w - 6, h - 6, 30);
  g.fillStyle = FRUITS[l][3];
  g.fill();
  g.save();
  g.clip();
  const r = 128,
    k = (r * SPRITE_HALF) / 100;
  g.drawImage(fruitSprites[l], w / 2 - k, h / 2 - k, k * 2, k * 2);
  g.fillStyle = '#ffffff40';
  g.beginPath();
  g.roundRect(18, 12, w - 36, 14, 7);
  g.fill();
  g.fillStyle = '#00000018';
  g.fillRect(0, h - 18, w, 18);
  g.restore();
  g.strokeStyle = FRUITS[l][3];
  g.lineWidth = 5;
  g.beginPath();
  g.roundRect(3, 3, w - 6, h - 6, 30);
  g.stroke();
  return (blockPics[l] = c);
}
function drawBlock(g, l, x, y, m = 0, a = 0) {
  g.save();
  g.translate(x, y);
  g.rotate(a);
  g.drawImage(blockPic(l), -TOWER.w / 2, -TOWER.h / 2, TOWER.w, TOWER.h);
  g.drawImage(faceImage(l, { m }, 110), -27, -29, 54, 54);
  g.restore();
}
function drawTower(g, cw, ch, dt) {
  const M = mini,
    s = M.sims[M.my],
    W = 360,
    k = cw / W,
    H = ch / k,
    T = TOWER,
    calm = reducedMotion.matches,
    n = s.blocks.length;
  // 카메라: 탑 꼭대기가 화면 아래쪽 3분의 1에 오게 따라간다
  const want = Math.max(0, n * T.h - H * 0.3);
  M.cam = (M.cam ?? 0) + (want - (M.cam ?? 0)) * Math.min(1, dt * 5);
  M.bump = Math.max(0, (M.bump || 0) - dt * 5);
  const G = H - 46 + M.cam, // 바닥의 화면 높이
    w = s.lean(),
    sway = calm ? 0 : Math.sin(s.t * 2.2) * Math.min(1, w.v) * 0.012 + w.s * Math.max(0, w.v - 0.5) * 0.02,
    X = (x, i) => W / 2 + x + sway * i * T.h,
    Y = (y) => G - y - T.h / 2;
  g.setTransform(k, 0, 0, k, 0, 0);
  if (M.shake > 0 && OPT.shake && !calm) g.translate(Math.sin(s.t * 70) * 10 * M.shake, 0);
  // 높이 올라갈수록 하늘이 진해진다
  miniSky(g, W, H, s.t * 40 + M.cam * 2);
  g.fillStyle = `rgba(52,64,150,${Math.min(0.55, M.cam / 5200)})`;
  g.fillRect(-20, 0, W + 40, H);
  if (G < H + 60) {
    g.fillStyle = '#8fcf6e';
    g.fillRect(-20, G + 12, W + 40, 200);
    g.fillStyle = '#b97b3e';
    g.beginPath();
    g.roundRect(W / 2 - 86, G, 172, 18, 8);
    g.fill();
  }
  g.font = gameFont(13);
  g.textAlign = 'left';
  for (let f = 5; f <= n + 8; f += 5) {
    const y = G - f * T.h;
    if (y < 0 || y > H) continue;
    g.fillStyle = '#ffffffb0';
    g.fillRect(0, y - 1, 22, 2);
    g.fillStyle = '#33231f';
    g.fillText(f + '층', 5, y - 5);
  }
  s.blocks.forEach((b, i) => {
    const y = Y(i * T.h);
    if (y > H + 60) return;
    drawBlock(g, b.l, X(b.x, i), y + (i === n - 1 && !calm ? M.bump * 3 : 0), w.v > 0.75 ? 3 : i === n - 1 && s.combo ? 1 : 0, sway);
  });
  for (const f of s.fallen) {
    const t = Math.max(0, f.t);
    drawBlock(g, f.l, W / 2 + f.x + f.s * t * 190, Y(f.y) + 700 * t * t - 60 * t, 2, f.s * t * 3);
  }
  if (!s.dead) {
    const top = 64,
      cx = W / 2 + s.craneX;
    g.strokeStyle = '#8a6b58';
    g.lineWidth = 4;
    g.beginPath();
    g.moveTo(W / 2 + s.craneX * 0.55, -10);
    g.lineTo(cx, top - T.h / 2 - 4);
    g.stroke();
    if (!s.drop && s.cool <= 0) {
      drawBlock(g, s.cur, cx, top, s.wind > 0 ? 2 : 0, calm ? 0 : -Math.cos(s.ph) * 0.12);
    }
    if (s.drop) {
      // 떨어지는 높이는 화면의 크레인 위치에서 시작하도록 맞춘다
      const y1 = Y(n * T.h);
      drawBlock(g, s.drop.l, W / 2 + s.drop.x, y1 - (s.drop.y / T.drop) * (y1 - top), 2);
    }
    if (s.wind > 0) {
      g.strokeStyle = '#ffffffd0';
      g.lineWidth = 3;
      for (let i = 0; i < 5; i++) {
        const x = ((i * 97 + s.t * 420) % (W + 120)) - 60,
          y = 40 + i * 34;
        g.beginPath();
        g.moveTo(x, y);
        g.quadraticCurveTo(x + 25, y - 8, x + 50, y);
        g.stroke();
      }
    }
  }
  drawPops(g, W, H * 0.36);
}
