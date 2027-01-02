/**
 * 하던 판 이어하기와 방장 이어받기
 *
 * 이름을 나눠 쓴다
 *   닉네임   보여 주기만 한다. 같아도, 바뀌어도 된다
 *   주소(id) 연결할 때마다 바뀐다. 방장의 주소만 'subak-방코드'로 고정이다
 *   표(who)  이 탭이 이 방에서 받은 비밀 번호. 돌아왔을 때 같은 사람인지는 이것으로만 안다
 *   자리(k)  경기 안에서의 순서. 주소가 바뀌어도, 방장이 바뀌어도 그대로다
 *   세대(gen) 방장이 바뀔 때마다 1씩 오른다. 두 방장이 생기면 세대가 낮은 쪽이 친구로 내려간다
 *
 * 저장은 탭마다 따로 한다(sessionStorage). 탭이 아예 닫혔을 때를 위해 사본을 localStorage에 역할별로 둔다
 */
const NETV = 25; // 방장 이어받기를 아는 버전이라는 표시
const RESUME_HOLD = 2000, // 다시 이어질 때 '곧 시작해요'를 보여 주는 시간
  BLINK = 600, // 이보다 짧게 끊긴 것은 길이 바뀐 것이다(직접 연결 ↔ 중계). 판을 멈추지 않는다
  TAKE_AFTER = 10000, // 방장이 이만큼 안 보이면 첫 번째 친구가 이어받는다
  TAKE_STEP = 7000, // 그 친구도 없으면 다음 친구가 이만큼 더 기다렸다가 이어받는다
  LEASE = 5000; // 다른 탭이 쓰고 있는 저장본인지 보는 시간
const tab = {
  get(k) {
    try {
      return JSON.parse(sessionStorage.getItem(k));
    } catch {
      return null;
    }
  },
  set(k, v) {
    try {
      v == null ? sessionStorage.removeItem(k) : sessionStorage.setItem(k, JSON.stringify(v));
    } catch {}
  },
};
const newTicket = () => Array.from(crypto.getRandomValues(new Uint8Array(12)), (b) => b.toString(36).padStart(2, '0')).join('');
/** 표의 지문. 표를 그대로 돌리지 않고 지문만 나눠서, 다른 친구가 자리를 대신 차지하기 어렵게 한다 */
function ticketMark(s) {
  let a = 0xdeadbeef,
    b = 0x41c6ce57;
  for (let i = 0; i < String(s).length; i++) {
    const c = String(s).charCodeAt(i);
    a = Math.imul(a ^ c, 2654435761);
    b = Math.imul(b ^ c, 1597334677);
  }
  a = Math.imul(a ^ (a >>> 16), 2246822507) ^ Math.imul(b ^ (b >>> 13), 3266489909);
  b = Math.imul(b ^ (b >>> 16), 2246822507) ^ Math.imul(a ^ (a >>> 13), 3266489909);
  return (4294967296 * (2097151 & b) + (a >>> 0)).toString(36);
}

/* ---------- 방 기억하기 ---------- */
const ROOM_AGE = 600000,
  PLAY_AGE = 180000;
const roleKey = (k, host) => k + (host ? '-h' : '-g');
function rememberRoom(code, host) {
  if (code && match.quick) return; // 빠른 대전은 이어 하지 않는다
  if (!code) {
    const r = tab.get('fp-room');
    tab.set('fp-room', null);
    if (r) store.set(roleKey('fp-room', r.host), null);
    store.set('suika-room', null);
    return;
  }
  const r = { code, host: !!host, who: match.who, gen: match.gen || 0, round: match.round || 0, at: Date.now() };
  if (host) Object.assign(r, { gm: match.gm, pk: match.picked ? 1 : 0, mi: coopMission }); // 고르던 놀이
  tab.set('fp-room', r);
  store.set(roleKey('fp-room', host), r);
}
const goodRoom = (r) => r && /^[A-Z0-9]{6}$/.test(r.code) && Date.now() - r.at < ROOM_AGE && Date.now() >= r.at;
/** 돌아갈 방. 이 탭의 것이 먼저이고, 없으면 닫힌 탭이 남긴 것(지금 다른 탭이 쓰는 것은 빼고) */
function lastRoom() {
  const mine = tab.get('fp-room');
  if (goodRoom(mine)) return mine;
  return (
    [true, false]
      .map((h) => store.get(roleKey('fp-room', h), null))
      .filter((r) => goodRoom(r) && Date.now() - r.at > LEASE)
      .sort((a, b) => b.at - a.at)[0] || null
  );
}

/* ---------- 판 담기 ---------- */
/** 지금 하는 온라인 경기의 종류. 없으면 null */
function playKind() {
  if (mini?.mode === 'online' && mini.live && !mini.done) return 'omok';
  if (!game?.live || game.done) return null;
  if (game.net === 'online') return 'coop';
  return game.mode === 'online' ? (game.party ? 'party' : 'battle') : null;
}
const canResume = () => !!playKind();
const VOLATILE = ['q', 'ts', 'te', 'b', 'aw', 'co', 'ms', 'rl'];
function snapshot() {
  const k = playKind();
  if (!k) return null;
  const g = game,
    rec = { v: 2, kind: k, code: match.host ? peerLink.code || match.code : match.to.slice(6), host: match.host, gen: match.gen || 0, round: match.round, who: match.who, gm: match.gm, at: Date.now(), seats: match.seats || [], seat: match.seat || 0, marks: match.marks || [], series, wins, pal: match.pal || null, keep: null };
  if (match.host) rec.whos = match.whos; // 방장이 새로고침한 사이에 대기하던 친구도 새로고침하면 이것으로 알아본다
  if (match.host) rec.keep = Object.fromEntries(Object.entries(peerLink.mine).filter(([q]) => !VOLATILE.includes(q)));
  if (k === 'omok') return Object.assign(rec, { data: omokSave() });
  rec.t = g.t;
  if (k === 'coop') rec.data = coopSave();
  else {
    rec.data = { o: { rule: g.o.rule, seed: g.o.seed, names: g.o.names, chars: series.chars, event: g.me.event }, side: g.me.side, xs: g.xs, re: g.re, me: g.me.save(), stat: g.stat };
    if (k === 'battle') Object.assign(rec.data, { ra: g.ra, rx: g.rx, rs: g.rs, rp: g.rp, rc: g.rc, last: g.last });
    else Object.assign(rec.data, { turn: g.turn, riv: g.party.map((o) => ({ k: o.k, ra: o.ra, rx: o.rx, re: o.re, s: o.s })), out: g.out.map(seatOf), atk: Object.entries(g.at).map(([id, n]) => [seatOf(id), n]) });
  }
  return rec;
}
let savedAt = 0;
/** 0.5초마다 담는다. 닫히기 직전 저장은 덤이고, 갑자기 꺼져도 0.5초 전 판이 남아 있다 */
function savePlay(force) {
  if (match.quick) return;
  const now = Date.now();
  if (!force && now - savedAt < 500) return;
  const r = snapshot();
  if (!r) return;
  savedAt = now;
  tab.set('fp-play', r);
  // localStorage는 느리므로 2초에 한 번만. 탭이 닫혔을 때 쓴다
  if (force || now - (savePlay.copy || 0) > 2000) (savePlay.copy = now), store.set(roleKey('fp-play', r.host), r);
}
const goodPlay = (p, code) => p && p.v === 2 && p.code === code && p.data && Math.abs(Date.now() - p.at) < PLAY_AGE;
/** 이어 할 수 있는 판 */
function lastPlay(code) {
  const mine = tab.get('fp-play');
  if (goodPlay(mine, code)) return mine;
  const p = [true, false].map((h) => store.get(roleKey('fp-play', h), null)).filter((q) => goodPlay(q, code) && Date.now() - q.at > LEASE - 2000).sort((a, b) => b.at - a.at)[0];
  if (p) return p;
  // 대기실에서 새로고침한 것도 바로 그 방으로 돌아간다
  const r = tab.get('fp-room');
  return goodRoom(r) && r.code === code && Date.now() - r.at < 45000 ? { lobby: 1 } : null;
}
function clearPlay() {
  const p = tab.get('fp-play');
  tab.set('fp-play', null);
  if (p) store.set(roleKey('fp-play', p.host), null);
}
{
  // 예전 코드가 'suika-play'를 지우면 여기 것도 같이 지운다(끝난 판은 이어 하지 않는다)
  const set = store.set;
  const CLOUDY = /^(suika-(best|rec|prog|ch)|fp-(dex|coop|omok|face|rule|omok-theme|set.*))$/; // 계정에 저장하는 기록이 바뀌면 잠시 뒤 맞춘다
  store.set = (k, v) => {
    if (k === 'suika-play' && v === null) clearPlay();
    set.call(store, k, v);
    if (CLOUDY.test(k) && typeof CLOUD !== 'undefined') CLOUD.touch();
  };
}

/* ---------- 자리와 주소 ---------- */
const seatOf = (id) => (match.seats || []).findIndex((q) => q.id === id);
/** 어떤 사람의 주소가 바뀌었다(새로고침, 방장 이어받기). 경기 안의 모든 곳에서 바꿔 준다 */
function swapId(old, nu) {
  if (old === nu) return;
  const re = (a) => a.map((x) => (x === old ? nu : x));
  if (match.seats) match.seats = match.seats.map((q) => (q.id === old ? { ...q, id: nu } : q));
  if (match.guest === old) match.guest = nu;
  if (game?.party) {
    for (const o of game.party) if (o.id === old) o.id = nu;
    game.out = re(game.out);
    if (old in game.at) (game.at = { ...game.at, [nu]: game.at[old] }), delete game.at[old];
    game.xs = game.xs.map((x) => (x[2] === old ? [x[0], x[1], nu] : x));
    if (game.watch === old) game.watch = nu;
    if (game.left.delete(old)) game.left.add(nu);
  }
  if (mini?.mode === 'online') {
    mini.seats = mini.seats.map((q) => (q.id === old ? { ...q, id: nu } : q));
    if (mini.rem[old]) (mini.rem[nu] = mini.rem[old]), delete mini.rem[old];
    if (mini.left.delete(old)) mini.left.add(nu);
  }
}
/** 친구 쪽: 방장이 알려 준 자리표에서 주소가 바뀐 사람을 찾아 맞춘다 */
function syncSeats(seats) {
  if (!match.seats || !Array.isArray(seats) || seats.length !== match.seats.length) return;
  // 서로 자리를 맞바꾼 것처럼 보이지 않게 두 번에 나눠 바꾼다
  const moves = seats.map((q, i) => [match.seats[i].id, q?.id]).filter(([a, b]) => typeof b === 'string' && a !== b);
  moves.forEach(([a], i) => swapId(a, '~' + i));
  moves.forEach(([, b], i) => swapId('~' + i, b));
}

/* ---------- 혼자 하던 판 ---------- */
/*
 * 휴대폰은 다른 앱을 보는 사이에 게임을 꺼 버릴 때가 많다. 혼자 하는 판과 컴퓨터와 하는 경기도 담아 두었다가 첫 화면에서 이어 한다.
 * 셋까지 하루 동안. 새로 시작해도 하던 판을 덮어쓰지 않아서, 새 판이 끝나면 전에 하던 판이 다시 나온다. 끝난 판은 지우므로 한 판의 보상은 한 번만 받는다
 */
const SOLO_AGE = 864e5,
  SOLO_NAME = { time: '타임어택', daily: '오늘의 도전', dare: '도전장', chaos: '카오스', lab: '연구소', quirk: '별난 과일', fest: '축제' };
/** 같은 판인지 가르는 값. 혼자 하는 판은 씨앗이 판마다 다르고, 컴퓨터와 하는 경기는 라운드마다 씨앗이 바뀌므로 상대로 가른다 */
const soloKey = (o, seed) => [o.sub || (o.lv ? 'ai' : 'solo'), o.day || o.fest || (o.lg ?? ''), o.dare?.k || '', o.lv ? '' : seed].join('|');
/** 이어 할 수 있는 판들. 새것부터 */
function soloSaves() {
  const a = store.get('fp-solo', []),
    now = Date.now(),
    board = (b) => Array.isArray(b?.fs) && Array.isArray(b.made);
  return Array.isArray(a) ? a.filter((r) => r?.v === 1 && Array.isArray(r.o?.names) && board(r.me) && (!r.sr || (board(r.op) && Array.isArray(r.sr.wins) && Array.isArray(r.o.lv))) && now - r.at < SOLO_AGE && r.at < now + 60000 && (r.o.sub !== 'daily' || r.o.day === dayKey())) : [];
}
let soloAt = 0;
/** 지금 나가도 남는 판인지. 막 시작한 판(다섯 개까지)은 담지 않는다 */
const soloKept = (g = game) => (g?.mode === 'solo' || g?.mode === 'ai') && !g.co && !!g.live && !g.done && !g.me.dead && !g.op?.dead && g.me.drops >= 5;
/** next: 라운드가 막 끝났다. 다음 라운드부터 이어 한다 */
function saveSolo(force, next) {
  const g = game,
    now = Date.now();
  if (!next && (!soloKept() || g.back > 0 || (!force && now - soloAt < 2000))) return;
  soloAt = now;
  const k = soloKey(g.o, g.seed),
    old = soloSaves().filter((r) => r.k !== k).sort((a, b) => b.s - a.s).slice(0, 2), // 자리가 모자라면 점수가 높은 판을 남긴다
    { n, rounds, time, combo, top, gave, sent, flow = [] } = mark || newMark();
  store.set('fp-solo', [
    {
      v: 1, k, at: now, o: g.o, seed: g.seed, t: g.t, s: g.me.score, line: g.line, low: g.low, high: g.high, ai: g.ai, next: next ? 1 : undefined,
      me: g.me.save(), op: g.op?.save(), sr: g.op ? series : undefined,
      mk: { n, rounds, time, combo, top, gave, sent, flow: flow.map(({ p, e, w }) => ({ p, e, w })) },
    },
    ...old.sort((a, b) => b.at - a.at),
  ]);
}
/** 끝난 판은 지운다 */
function dropSolo(o, seed) {
  const a = soloSaves(),
    k = soloKey(o, seed);
  if (a.some((r) => r.k === k)) store.set('fp-solo', a.filter((r) => r.k !== k));
}
/** 담아 둔 판을 펼쳐 놓고 셋을 센 뒤 이어 한다 */
function resumeSolo(r) {
  try {
    if (r.sr) (wins = [0, 0]), (series = { wins: [...r.sr.wins], n: r.sr.n + (r.next ? 1 : 0), chars: r.sr.chars });
    startGame(r.sr ? 'ai' : 'solo', { ...r.o, seed: r.next ? undefined : r.seed });
    const g = game;
    Object.assign(mark, r.mk, { flow: (r.mk?.flow || []).map((q, i, a) => ({ ...q, g: !r.next && i === a.length - 1 ? g : null })) });
    if (r.next) return;
    g.me.load(r.me);
    g.op?.load(r.op);
    Object.assign(g, { t: r.t, back: 3, resumed: true, ai: r.ai ?? 2, line: Array.isArray(r.line) ? r.line : g.line, low: r.low, high: r.high });
    for (const b of [g.me, g.op]) if (b) b.frozen = true;
    drawIcon($('next'), g.me.next);
  } catch (e) {
    dropSolo(r.o, r.seed);
    showScreen('home');
    noteError(e.message, e.stack);
  }
}
function drawSoloBack() {
  const r = soloSaves()[0];
  $('soloBack').hidden = !r || !$('rejoin').hidden;
  if (!r) return;
  const o = r.o,
    name = r.sr ? (o.sub === 'league' ? `리그 ${RIVALS[o.lg]?.name}` : '컴퓨터와 하던 경기') : (o.fest && FESTS.find((f) => f.id === o.fest)?.name) || SOLO_NAME[o.sub] || '혼자 하던 판';
  $('soloBack').lastChild.textContent = `${name} 이어하기 · ${r.sr ? r.sr.wins.join(' 대 ') : (r.s | 0).toLocaleString() + '점'}`;
}
$('soloBack').onclick = () => {
  const r = soloSaves()[0];
  r ? resumeSolo(r) : drawSoloBack();
};
setInterval(saveSolo, 1000);
addEventListener('pagehide', () => saveSolo(true));
addEventListener('visibilitychange', () => document.hidden && saveSolo(true));

/* ---------- 이어하기 ---------- */
function drawRejoin() {
  const r = lastRoom(),
    p = r && lastPlay(r.code);
  for (const id of ['rejoin', 'rejoin2']) {
    $(id).hidden = !r;
    if (r) $(id).lastChild.textContent = p && !p.lobby ? '하던 게임 이어하기' : `하던 방으로 돌아가기 (${r.code})`;
  }
  drawSoloBack();
}
$('rejoin').onclick = $('rejoin2').onclick = () => {
  const r = lastRoom();
  if (!r) return drawRejoin();
  if (peerLink.peer) peerLink.close();
  match.who = r.who || newTicket();
  if (!r.host) return enter(r.code, r.who);
  if (resumeHost(r.code)) return;
  if (Object.hasOwn(MODES, r.gm)) match.gm = r.gm;
  if (MISSIONS.some((m) => m.id === r.mi)) coopMission = r.mi;
  hostRoom(r.code, r.gen, r.round | 0);
  match.picked = !!r.pk;
};
/** 담아 둔 판을 화면에 되살린다. 누가 방장인지는 이미 match에 정해져 있다 */
function resumePlay(p) {
  Object.assign(match, { round: p.round, gm: p.gm, seat: p.seat, seats: match.seats || p.seats, back: null });
  series = p.series;
  wins = p.wins || [0, 0];
  match.pal = p.pal || null;
  const d = p.data,
    now = Date.now();
  if (p.kind === 'omok') omokRestore(d);
  else if (p.kind === 'coop') coopRestore(p);
  else {
    const party = p.kind === 'party' ? orderFrom(match.seats, p.seat) : null;
    startGame('online', { ...d.o, party });
    const g = game;
    Object.assign(g, { live: true, t: p.t, t0: now - p.t * 1000, resumed: true, xs: d.xs, re: d.re, stat: d.stat || g.stat });
    g.me.side = d.side;
    if (party) {
      g.turn = d.turn;
      for (const r of d.riv) Object.assign(g.party.find((o) => o.k === r.k) || {}, r);
      g.out = d.out.map((k) => match.seats[k]?.id).filter(Boolean);
      g.at = Object.fromEntries(d.atk.map(([k, n]) => [match.seats[k]?.id, n]));
    } else {
      Object.assign(g, { ra: d.ra, rx: d.rx, rs: d.rs, rp: d.rp, rc: d.rc });
      if (d.last) g.remote = mergeRemote([], d.last);
    }
    g.me.load(d.me);
    g.me.frozen = false;
    g.holdTo = now + RESUME_HOLD;
  }
  $('cnt').hidden = $('mCnt').hidden = $('intro').hidden = true;
}
/** 내 다음 자리부터 차례로 늘어놓은 상대들 */
const orderFrom = (seats, k) => [...seats.map((q, i) => ({ ...q, k: i })).slice(k + 1), ...seats.map((q, i) => ({ ...q, k: i })).slice(0, k)];
/** 방장: 같은 코드로 방을 다시 열고 하던 판을 멈춘 채로 보여 준다. 친구들이 다시 붙으면 이어진다 */
function resumeHost(code) {
  const p = lastPlay(code);
  if (!p || p.lobby || !p.host || !p.keep) return false;
  const now = Date.now(),
    others = p.seats.filter((_, i) => i !== p.seat).map((q) => q.id),
    waiting = (p.keep.guests || []).filter((id) => !others.includes(id));
  Object.assign(match, {
    host: true, code, to: null, gen: p.gen, who: p.who, marks: p.marks, seats: p.seats, seat: p.seat, rosterKey: '',
    guests: [...others, ...waiting], lostAt: Object.fromEntries([...others, ...waiting].map((id) => [id, now])), whos: p.whos || {},
    guest: p.kind === 'party' || p.kind === 'omok' ? null : others[0], gone: now, regroup: now + 25000, keep: p.keep, hp: null,
  });
  sendState({ ...p.keep, gen: p.gen });
  resumePlay(p);
  peerLink.host(code);
  return true;
}
/** 친구: 방장이 내 자리에 새 주소를 넣어 주면 하던 판으로 들어간다 */
function resumeGuest(p, seats) {
  const b = match.back;
  if (!b || b.lobby || game || mini) return;
  if (!p.pl || p.round !== b.round || p.res?.r === b.round || p.mres?.r === b.round) {
    // 그사이에 끝난 판
    match.back = null;
    if (!p.pl) waitDraw(OVER);
    return;
  }
  const k = seats.findIndex((q) => q?.id === peerLink.id);
  if (k < 0) return;
  Object.assign(match, { seats, seat: k, marks: p.wm || [] });
  resumePlay({ ...b, seat: k });
  sendState({ rj: null });
}
const lostNow = (now = Date.now()) => !!match.gone && now - match.gone > BLINK;
/** 상대가 없는 동안과 돌아온 직후 잠깐은 게임을 멈춘다. 멈춘 만큼 게임 시계도 늦춘다 */
function holdOnline(now) {
  const g = game;
  if (g.done || !g.live) return false;
  let stop = lostNow(now);
  // 여럿이 할 때: 방장을 잃었거나, 방장이 바뀐 직후 모두 다시 붙을 때까지만 멈춘다. 한 친구만 끊겼으면 계속한다
  if (g.party && match.host) stop = match.regroup > now && Object.keys(match.lostAt).some((id) => !id.startsWith('gone-') && !g.left.has(id));
  if (stop) g.holdTo = now + RESUME_HOLD;
  const on = (g.holdTo || 0) > now;
  if (on) g.t0 = now - g.t * 1000;
  g.me.held = on ? 0 : g.me.held;
  return on;
}

/* ---------- 방장 이어받기 ---------- */
/** 방장이 사라진 뒤 내가 이어받을 차례인지 1초마다 본다 */
function takeWatch(now) {
  if (match.host || !match.to || !match.in || !match.hp || match.quick) return; // 모르는 사람과의 방은 이어받지 않는다
  const p = match.hp,
    away = match.gone,
    left = match.hostLeft; // 스스로 나갔으면 기다리지 않는다
  if (!away && !left) return;
  if (!(p.nv >= NETV) || (p.roster || []).some((r) => r.id !== peerLink.id && !(r.nv >= NETV))) return; // 옛 버전이 섞여 있으면 예전처럼
  const busy = playKind(),
    line = (p.guests || []).filter((id) => id !== match.to),
    rank = line.indexOf(peerLink.id);
  if (rank < 0) return;
  const wait = left ? 600 + rank * 5000 : (busy === 'battle' ? 25000 : TAKE_AFTER) + rank * TAKE_STEP;
  if (now - (left || away) > wait) takeOver(!!left);
}
function takeOver(quit) {
  const p = match.hp,
    code = match.to.slice(6),
    addr = match.to,
    me = peerLink.id,
    gen = (p.gen | 0) + 1,
    ghost = 'gone-' + gen,
    kind = playKind(),
    coopState = kind === 'coop' && game.co.turn ? match.snap : null,
    since = match.gone || Date.now(),
    vol = Object.fromEntries(Object.entries(peerLink.mine).filter(([k]) => !['m', 'to', 'who', 'rdy', 'ci', 'q', 'ts', 'te', 'aw'].includes(k)));
  // 자리표: 옛 방장 자리는 빈 이름으로, 내 자리는 방장 주소로
  swapId(addr, ghost);
  swapId(me, addr);
  const others = (p.guests || []).filter((id) => id !== me),
    now = Date.now(),
    inGame = kind && !quit;
  peerLink.close();
  Object.assign(match, {
    host: true, to: null, in: false, gone: 0, hostLeft: 0, hp: null, gen, code, took: now, rosterKey: '',
    round: Math.max(match.round, +p.round || 0),
    guests: inGame ? [...others, ghost] : others,
    lostAt: Object.fromEntries(others.map((id) => [id, now])), whos: {},
    guest: kind === 'coop' || kind === 'battle' ? ghost : null, guestWho: null, regroup: now + 12000,
  });
  if (inGame) match.lostAt[ghost] = kind === 'party' || kind === 'omok' ? now : since;
  if (quit && game?.party) game.left.add(ghost);
  if (quit && mini) mini.left.add(ghost);
  if (match.guest) match.gone = since;
  const keep = {};
  for (const k of ['seed', 'pl', 'mr', 'sw', 'cs', 'res', 'mres', 'wm', 'mi']) if (p[k] != null) keep[k] = p[k];
  if (kind === 'battle') keep.sw = series.wins;
  sendState({
    ...hostState(), ...keep, ...vol, m: 'host', gen, round: match.round, gm: Object.hasOwn(MODES, p.gm) ? p.gm : 'suika', guests: match.guests, seats: match.seats || null,
    roster: (p.roster || []).filter((r) => r.id !== me), pl: kind ? 1 : null,
  });
  match.gm = peerLink.mine.gm;
  if (kind === 'coop' && game?.co?.turn && !coopState) finishCoop('void', '방장이 나갔어요');
  if (kind === 'coop' && coopState) coopRestore({ ...coopState, seat: match.seat }, true);
  if (kind === 'coop' && game?.co) {
    const c = game.co;
    c.my = match.seat;
    c.five ||= new HighFive({ k: c.fv.k, base: (c.sum || 0) - Math.round((c.fv.fill || 0) * FIVE.need) }); // 모으던 마음과 번호를 이어 간다
    c.fz ||= new FusionWatch({ n: c.fuN });
  }
  rememberRoom(code, true);
  peerLink.host(code, 0, true);
  if (game?.mid) showScreen('wait');
  if (view === 'wait') waitDraw('방장이 나가서 이 방을 이어받았어요');
  else notifyHost('이제 내가 방장이에요');
}
const notifyHost = (t) => (game ? game.me.say(t) : toast?.(t, '방을 이어받았어요', 10));
/** 방장: 더 새로운 방장이 있으면 친구로 내려간다. 하던 판은 담아 두었다가 자리를 되찾아 잇는다 */
function stepDown() {
  const code = peerLink.code || match.code,
    who = match.who,
    rec = snapshot() || (lastPlay(code)?.lobby ? null : lastPlay(code));
  peerLink.close();
  Object.assign(match, { host: false, code: '', guests: [], lostAt: {}, guest: null, keep: null, gone: 0, regroup: 0, in: false, to: null, hp: null });
  game = null;
  mini = null;
  if (rec) (rec.host = false), tab.set('fp-play', rec);
  rememberRoom(code, false);
  enter(code, who, rec);
}
/**
 * 방장: 있던 사람이 새 주소로 다시 들어오면 같은 자리로 받아 준다. 하던 판의 자리는 표의 지문으로, 대기실의 자리는 표로 찾는다.
 * 대기실에서 이것을 하지 않으면 한 사람이 둘로 보이고, 네 명이 꽉 찬 방에서는 돌아올 수 없다
 */
function welcomeBack(ps, myId) {
  for (const o of ps) {
    const who = o.presence.who;
    if (o.sameTab || o.presence.m !== 'join' || o.presence.to !== myId || !who) continue;
    match.whos[o.peer] = who;
    let k = seatOf(o.peer) >= 0 || !match.seats ? -1 : seatByTicket(who, myId);
    // 스스로 나갔거나 탈락한 사람이 담아 둔 판 없이 다시 오면 그 판에는 못 끼고 다음 판을 기다린다(나갔다 와서 판을 비우는 것을 막는다)
    if (k >= 0 && o.presence.rj !== 1 && isGone(match.seats[k]?.id)) k = -1;
    const old = k >= 0 ? match.seats[k]?.id : match.guests.find((id) => id !== o.peer && match.whos[id] === who);
    if (!old || old === myId) continue;
    if (findPeer(old) && !match.lostAt[old] && (!o.presence.rj || match.guests.includes(o.peer))) continue; // 그 사람이 아직 연결되어 있다(같은 표로 탭을 또 연 경우)
    for (const c of [...peerLink.conns])
      if (c.peer === old) {
        peerLink.conns.delete(c);
        try {
          c.close?.();
        } catch {}
      }
    peerLink.P.delete(old);
    peerLink.lastQ.delete(old);
    roomPeers = roomPeers.filter((q) => q.peer !== old);
    delete match.lostAt[old];
    delete match.whos[old];
    match.guests = match.guests.includes(o.peer) ? match.guests.filter((id) => id !== old) : match.guests.includes(old) ? match.guests.map((id) => (id === old ? o.peer : id)) : [...match.guests, o.peer];
    swapId(old, o.peer);
    if (game?.left?.delete(o.peer)) game.out = game.out.filter((id) => id !== o.peer);
    // 담아 둔 판 없이 온 사람은 빈 판으로 다시 시작한다(guestStart). 공격과 말의 번호도 처음부터 센다
    const z = k >= 0 && o.presence.rj !== 1 && game && !game.done && (game.party ? game.party.find((q) => q.id === o.peer) : game);
    if (z) z.ra = z.rx = z.re = 0;
    if (match.guest === o.peer) match.gone = 0;
    sendState({ guests: match.guests, seats: match.seats });
  }
}
/** 표의 지문으로 자리를 찾는다. 한 브라우저의 탭 두 개로 하면 표가 같을 수 있으므로, 방장 자신의 자리는 빼고 끊겨 있는 자리부터 고른다 */
function seatByTicket(who, myId) {
  const m = ticketMark(who),
    at = match.seats.map((_, i) => i).filter((i) => match.marks?.[i] === m && match.seats[i].id !== myId);
  return at.find((i) => match.lostAt[match.seats[i].id] || !findPeer(match.seats[i].id)) ?? at[0] ?? -1;
}
const isGone = (id) => (game?.party && !game.done && (game.left.has(id) || game.out.includes(id))) || (mini?.mode === 'online' && !mini.done && mini.left.has(id));
/** 경기를 시작할 때 자리표와 표의 지문을 정한다(방장) */
function setSeats(seats) {
  match.seats = seats;
  match.seat = 0;
  match.marks = seats.map((q, i) => ticketMark(i ? findPeer(q.id)?.presence.who || 'x' + i : match.who));
  rememberRoom(peerLink.code || match.code, true); // 판 번호까지 기억해야 새로고침한 뒤에 친구들이 새 판을 알아본다
  return { seats, wm: match.marks };
}
