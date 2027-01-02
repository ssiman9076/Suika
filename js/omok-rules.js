/**
 * 과일 오목 규칙(화면과 관계없는 계산만)
 */
/* ---------- 과일 오목: 13×13, 다섯 개 이상 먼저 이으면 승리. 2~4명 ---------- */
const OMOK_N = 13;
const OMOK_DIRS = [[1, 0], [0, 1], [1, 1], [1, -1]];
/** 기록 한 칸은 자리번호*4 + 사람번호 */
const omokBoard = (log) => {
  const b = new Array(OMOK_N * OMOK_N).fill(-1);
  for (const e of log) b[e >> 2] = e & 3;
  return b;
};
/** cell에 놓은 p의 돌이 다섯 개 이상 이어졌으면 그 자리들을, 아니면 null */
function omokWin(b, cell, p) {
  const x = cell % OMOK_N,
    y = (cell / OMOK_N) | 0;
  for (const [dx, dy] of OMOK_DIRS) {
    const line = [cell];
    for (const s of [1, -1])
      for (let k = 1; ; k++) {
        const X = x + dx * k * s,
          Y = y + dy * k * s;
        if (X < 0 || Y < 0 || X >= OMOK_N || Y >= OMOK_N || b[Y * OMOK_N + X] !== p) break;
        line.push(Y * OMOK_N + X);
      }
    if (line.length >= 5) return line;
  }
  return null;
}
/** 다음 차례: 마지막에 둔 사람 다음부터, 나간 사람은 건너뛴다 */
function omokTurn(log, n, first, out = []) {
  let i = log.length ? ((log.at(-1) & 3) + 1) % n : first;
  for (let k = 0; k < n && out.includes(i); k++) i = (i + 1) % n;
  return i;
}
/* ---------- 컴퓨터: 돌 모양 읽기 ---------- */
/*
 * 한 자리에 돌을 놓았을 때 한 방향으로 무엇이 생기는지를 양옆 네 칸(3^8가지)만 보고 정한다.
 * 다섯 개 이상이면 이기는 자유 규칙이므로 여섯 개도 다섯으로 친다.
 */
const [OM_NONE, OM_ONE, OM_TWO, OM_OPEN2, OM_THREE, OM_OPEN3, OM_FOUR, OM_OPEN4, OM_FIVE] = [0, 1, 2, 3, 4, 5, 6, 7, 8];
/** 모양의 값: [공격할 때 자리의 값, 판 전체를 셈할 때의 값] */
const OM_MOVE = [0, 2, 8, 34, 30, 170, 200, 2600, 60000],
  OM_SUM = [0, 1, 3, 11, 12, 44, 70, 330, 0];
let omokCat = null; // 3^8가지 모양표. 처음 쓸 때 한 번만 만든다
let omokNear = null; // 자리마다 네 방향 양옆 네 칸의 자리번호(판 밖은 -1)
let omokZob = null; // 같은 판인지 빨리 알아보는 번호
const OM_POW = [1, 3, 9, 27, 81, 243, 729, 2187];
function omokTables() {
  if (omokCat) return;
  const memo = new Int8Array(6561).fill(-1),
    // line은 아홉 칸(가운데는 내 돌). 0 빈칸, 1 내 돌, 2 막힘
    kind = (line) => {
      let key = 0;
      for (let j = 7; j >= 0; j--) key = key * 3 + line[j < 4 ? j : j + 1];
      if (memo[key] >= 0) return memo[key];
      let l = 4,
        r = 4;
      while (l > 0 && line[l - 1] === 1) l--;
      while (r < 8 && line[r + 1] === 1) r++;
      let t = OM_NONE;
      if (r - l >= 4) t = OM_FIVE;
      else {
        let five = 0,
          best = 0;
        for (let i = 0; i < 9; i++) {
          if (line[i]) continue;
          line[i] = 1;
          const q = kind(line);
          line[i] = 0;
          if (q === OM_FIVE) five++;
          else best = Math.max(best, q);
        }
        t = five > 1 ? OM_OPEN4 : five ? OM_FOUR : [OM_NONE, OM_NONE, OM_ONE, OM_ONE, OM_TWO, OM_OPEN2, OM_THREE, OM_OPEN3][best];
      }
      return (memo[key] = t);
    },
    cat = new Uint8Array(6561),
    line = new Array(9);
  for (let i = 0; i < 6561; i++) {
    for (let j = 0, q = i; j < 8; j++, q = (q / 3) | 0) line[j < 4 ? j : j + 1] = q % 3;
    line[4] = 1;
    // 빈칸이 다섯 칸도 안 되는 줄은 아무리 놓아도 쓸모가 없다
    let l = 4,
      r = 4;
    while (l > 0 && line[l - 1] !== 2) l--;
    while (r < 8 && line[r + 1] !== 2) r++;
    cat[i] = r - l < 4 ? OM_NONE : Math.max(OM_ONE, kind(line));
  }
  omokNear = new Int16Array(OMOK_N * OMOK_N * 32).fill(-1);
  for (let c = 0; c < OMOK_N * OMOK_N; c++)
    OMOK_DIRS.forEach(([dx, dy], d) => {
      for (let j = 0; j < 8; j++) {
        const k = j < 4 ? j - 4 : j - 3,
          X = (c % OMOK_N) + dx * k,
          Y = ((c / OMOK_N) | 0) + dy * k;
        if (X >= 0 && Y >= 0 && X < OMOK_N && Y < OMOK_N) omokNear[c * 32 + d * 8 + j] = Y * OMOK_N + X;
      }
    });
  omokZob = new Int32Array(OMOK_N * OMOK_N * 4);
  for (let i = 0, r = 20230901; i < omokZob.length; i++) {
    r = (r + 0x6d2b79f5) | 0;
    let t = Math.imul(r ^ (r >>> 15), 1 | r);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    omokZob[i] = t ^ (t >>> 14);
  }
  omokCat = cat;
}
/** 돌을 놓고 무를 때마다 바뀐 줄만 고쳐 가며 모든 빈자리의 모양을 들고 있는 판 */
class OmokMind {
  constructor(b, players = 2) {
    omokTables();
    const S = b.length;
    this.b = new Int8Array(S).fill(-1);
    this.n = players;
    this.ix = Array.from({ length: players }, () => new Int16Array(S * 4)); // 자리·방향마다 줄 모양 번호
    this.sum = new Float64Array(players);
    this.cnt = Array.from({ length: players }, () => new Int16Array(9)); // 모양마다 빈자리 수
    this.hash = 0;
    this.stones = 0;
    for (let c = 0; c < S; c++)
      for (let d = 0; d < 4; d++) {
        let v = 0;
        for (let j = 0; j < 8; j++) if (omokNear[c * 32 + d * 8 + j] < 0) v += 2 * OM_POW[j];
        for (let q = 0; q < players; q++) {
          this.ix[q][c * 4 + d] = v;
          this.cnt[q][omokCat[v]]++;
          this.sum[q] += OM_SUM[omokCat[v]];
        }
      }
    for (let c = 0; c < S; c++) if (b[c] >= 0) this.put(c, b[c]);
  }
  /** s가 1이면 놓고 -1이면 무른다 */
  turn_(c, p, s) {
    for (let q = 0; q < this.n; q++) {
      const ix = this.ix[q],
        cnt = this.cnt[q];
      let sum = this.sum[q];
      for (let d = 0; d < 4; d++) {
        const t = omokCat[ix[c * 4 + d]];
        cnt[t] -= s;
        sum -= s * OM_SUM[t];
      }
      const add = (q === p ? 1 : 2) * s;
      for (let i = 0, at = c * 32; i < 32; i++, at++) {
        const e = omokNear[at];
        if (e < 0) continue;
        const k = e * 4 + (i >> 3),
          old = ix[k],
          v = (ix[k] = old + add * OM_POW[7 - (i & 7)]);
        if (this.b[e] !== -1) continue;
        const a = omokCat[old],
          z = omokCat[v];
        if (a === z) continue;
        cnt[a]--;
        cnt[z]++;
        sum += OM_SUM[z] - OM_SUM[a];
      }
      this.sum[q] = sum;
    }
  }
  put(c, p) {
    this.turn_(c, p, 1);
    this.b[c] = p;
    this.hash ^= omokZob[c * 4 + p];
    this.stones++;
  }
  undo(c) {
    const p = this.b[c];
    this.b[c] = -1;
    this.turn_(c, p, -1);
    this.hash ^= omokZob[c * 4 + p];
    this.stones--;
  }
  /** p가 c에 두면 생기는 가장 센 모양 */
  top(c, p) {
    const x = this.ix[p],
      k = c * 4;
    return Math.max(omokCat[x[k]], omokCat[x[k + 1]], omokCat[x[k + 2]], omokCat[x[k + 3]]);
  }
  /** 센 모양 묶음: 5 다섯, 4 막을 수 없는 넷(열린 넷·쌍사), 3 삼사, 2 쌍삼, 1 넷이나 열린 셋 하나, 0 없음 */
  threat(c, p) {
    const x = this.ix[p],
      k = c * 4;
    let four = 0,
      three = 0;
    for (let d = 0; d < 4; d++) {
      const t = omokCat[x[k + d]];
      if (t === OM_FIVE) return 5;
      if (t === OM_OPEN4) four += 2;
      else if (t === OM_FOUR) four++;
      else if (t === OM_OPEN3) three++;
    }
    return four > 1 ? 4 : four && three ? 3 : three > 1 ? 2 : four + three ? 1 : 0;
  }
  score(c, p) {
    const x = this.ix[p],
      k = c * 4;
    return OM_MOVE[omokCat[x[k]]] + OM_MOVE[omokCat[x[k + 1]]] + OM_MOVE[omokCat[x[k + 2]]] + OM_MOVE[omokCat[x[k + 3]]] + [0, 0, 260, 900, 2000, 0][this.threat(c, p)];
  }
  /** p가 두면 모양이 t 이상인 빈자리들 */
  cells(p, t) {
    const out = [],
      cnt = this.cnt[p];
    let any = 0;
    for (let i = t; i <= OM_FIVE; i++) any += cnt[i];
    if (any) for (let c = 0; c < this.b.length; c++) if (this.b[c] === -1 && this.top(c, p) >= t) out.push(c);
    return out;
  }
  /** 돌에서 두 칸 안에 있는 빈자리들 */
  around() {
    const out = [];
    for (let c = 0; c < this.b.length; c++) {
      if (this.b[c] !== -1) continue;
      for (let i = 0; i < 32; i++) {
        const j = i & 7;
        if (j < 2 || j > 5) continue;
        const e = omokNear[c * 32 + i];
        if (e >= 0 && this.b[e] !== -1) {
          out.push(c);
          break;
        }
      }
    }
    return out;
  }
}

/* ---------- 컴퓨터: 어려움의 수 읽기 ---------- */
/*
 * 모든 읽기는 제너레이터라서 조금 하고 쉴 수 있다(느린 폰에서도 화면이 멈추지 않는다).
 * T.end가 지나면 T.stop이 켜지고, 놓았던 돌을 모두 무르며 빠져나온다.
 */
const omokClock = () => (typeof performance === 'object' ? performance.now() : Date.now());
function* omokRest(T) {
  if (++T.nodes & 3) return;
  const now = omokClock(),
    // 쉬는 동안은 세지 않고, 실제로 계산한 시간만 센다
    used = T.used + now - T.from;
  if (used >= T.end || now >= T.due) T.stop = true;
  else if (now - T.from >= T.slice) {
    T.used = used;
    yield;
    T.from = omokClock();
  }
}
/** 한 단계의 몫만 다 쓴 것이면 멈춤을 푼다. end는 모두 합쳐 써도 되는 시간 */
const omokMore = (T, end) => {
  const now = omokClock();
  if (T.used + now - T.from < end && now < T.due) T.stop = false;
};
/**
 * 상대가 반드시 막아야 하는 수(넷, three이면 열린 셋까지)만 이어서 이길 수 있는지 읽는다.
 * me가 둘 차례. 이기는 첫 수를, 없으면 -1을 돌려준다.
 */
function* omokAttack(T, m, me, foe, depth, three) {
  yield* omokRest(T);
  if (T.stop) return -1;
  if (m.cnt[me][OM_FIVE]) return m.cells(me, OM_FIVE)[0];
  let must = -1;
  if (m.cnt[foe][OM_FIVE]) {
    const f = m.cells(foe, OM_FIVE);
    if (f.length > 1) return -1;
    must = f[0];
    const k = m.threat(must, me);
    if (k === 4) return must;
    if (!k || depth <= 0) return -1;
  } else if (m.cnt[me][OM_OPEN4]) return m.cells(me, OM_OPEN4)[0];
  if (depth <= 0) return -1;
  const key = (m.hash ^ Math.imul(me * 2 + (three ? 1 : 0) + 1, 0x5bd1e995)) | 0;
  if ((T.fail.get(key) ?? -1) >= depth) return -1; // 이만큼 읽어도 없었던 판
  let list;
  if (must >= 0) list = [must];
  else {
    // 상대에게 열린 셋이 있으면 넷으로만 몰아야 한다
    const t = three && !m.cnt[foe][OM_OPEN4] ? OM_OPEN3 : OM_FOUR;
    list = m.cells(me, t);
    for (const c of list) if (m.threat(c, me) === 4) return c;
    list = list
      .map((c) => [m.score(c, me) + m.score(c, foe) * 0.15 + (m.top(c, me) >= OM_FOUR ? 400 : 0), c])
      .sort((a, b) => b[0] - a[0])
      .slice(0, three ? 12 : 20)
      .map((q) => q[1]);
  }
  for (const c of list) {
    m.put(c, me);
    const ok = yield* omokHeld(T, m, me, foe, depth, three);
    m.undo(c);
    if (T.stop) return -1;
    if (ok) return c;
  }
  T.fail.set(key, depth);
  return -1;
}
/** 방금 me가 몰았다. foe가 어떻게 받아도 이기면 true */
function* omokHeld(T, m, me, foe, depth, three) {
  if (m.cnt[foe][OM_FIVE]) return false;
  if (m.cnt[me][OM_FIVE]) {
    const f = m.cells(me, OM_FIVE);
    if (f.length > 1) return true;
    m.put(f[0], foe);
    const r = yield* omokAttack(T, m, me, foe, depth - 1, three);
    m.undo(f[0]);
    return r >= 0;
  }
  if (!three || m.cnt[foe][OM_OPEN4]) return false;
  const goal = m.cells(me, OM_FOUR);
  if (!goal.some((c) => m.threat(c, me) === 4)) return false; // 위협이 아니다
  // 받는 수: 내 넷 자리를 막거나, 먼저 넷을 만들어 버틴다
  const back = new Set(goal);
  for (const c of m.cells(foe, OM_FOUR)) back.add(c);
  for (const c of [...back].sort((a, b) => m.score(b, me) + m.score(b, foe) - m.score(a, me) - m.score(a, foe))) {
    m.put(c, foe);
    const r = yield* omokAttack(T, m, me, foe, depth - 1, three);
    m.undo(c);
    if (r < 0) return false;
  }
  return true;
}
/** 얕은 곳부터 점점 깊게 읽는다. share는 전체 시간 가운데 여기까지 써도 되는 때 */
function* omokChain(T, m, me, foe, max, three, share) {
  const end = T.end;
  T.end = Math.min(end, end * share);
  let r = -1;
  for (let d = 1; d <= max && r < 0 && !T.stop; d += d < 4 ? 1 : 2) (T.at = d), (r = yield* omokAttack(T, m, me, foe, d, three));
  T.end = end;
  if (r < 0) omokMore(T, end);
  return r;
}
const OM_WIN = 1e6;
/** 지금 둘 차례인 s가 보는 판의 값 */
function omokValue(m, s, o) {
  let v = m.sum[s] * 1.25 - m.sum[o];
  if (m.cnt[o][OM_OPEN4]) v -= 260; // 막아야 하므로 한 수를 쓴다
  else if (m.cnt[s][OM_OPEN3] + m.cnt[s][OM_FOUR] > 1)
    for (let c = 0, best = 0; c < m.b.length && best < 4; c++) {
      if (m.b[c] !== -1) continue;
      const t = m.threat(c, s);
      if (t > best && t > 1) (v += [0, 0, 500, 700, 5000][t] - [0, 0, 500, 700][best]), (best = t);
    }
  return v;
}
/** 볼 만한 자리만 센 것부터 추린다 */
function omokPicks(m, s, o, width) {
  let list;
  if (m.cnt[o][OM_OPEN4]) {
    list = m.cells(o, OM_FOUR);
    for (const c of m.cells(s, OM_FOUR)) if (!list.includes(c)) list.push(c);
    width += 4;
  } else list = m.around();
  return list
    .map((c) => [m.score(c, s) * 1.15 + m.score(c, o), c])
    .sort((a, b) => b[0] - a[0])
    .slice(0, width);
}
function* omokSearch(T, m, s, o, depth, lo, hi, ply) {
  yield* omokRest(T);
  if (T.stop) return 0;
  if (m.cnt[s][OM_FIVE]) return OM_WIN - ply;
  if (m.stones >= m.b.length) return 0;
  if (m.cnt[o][OM_FIVE]) {
    const f = m.cells(o, OM_FIVE);
    if (f.length > 1) return ply + 2 - OM_WIN;
    if (ply > 16) return omokValue(m, s, o);
    m.put(f[0], s);
    const v = -(yield* omokSearch(T, m, o, s, depth, -hi, -lo, ply + 1)); // 하나뿐인 수는 깊이를 쓰지 않는다
    m.undo(f[0]);
    return v;
  }
  if (m.cnt[s][OM_OPEN4]) return OM_WIN - ply - 2;
  if (depth <= 0) return omokValue(m, s, o);
  const key = (m.hash ^ Math.imul(s + 7, 0x9e3779b1)) | 0,
    seen = T.seen.get(key);
  if (seen && seen.d >= depth && (seen.f === 0 || (seen.f > 0 ? seen.v >= hi : seen.v <= lo))) return seen.v;
  let best = -Infinity,
    move = -1;
  const from = lo,
    list = omokPicks(m, s, o, T.wide + (depth > 2 ? 9 : 7));
  if (seen) {
    const i = list.findIndex((q) => q[1] === seen.c);
    if (i > 0) list.unshift(...list.splice(i, 1));
  }
  for (const [, c] of list) {
    m.put(c, s);
    const v = -(yield* omokSearch(T, m, o, s, depth - 1, -hi, -lo, ply + 1));
    m.undo(c);
    if (T.stop) return 0;
    if (v > best) (best = v), (move = c);
    if (v > lo) lo = v;
    if (lo >= hi) break;
  }
  if (move < 0) return 0;
  T.seen.set(key, { d: depth, v: best, c: move, f: best >= hi ? 1 : best <= from ? -1 : 0 });
  return best;
}
/** 어려움과 도사: 이기는 수순 찾기 → 상대의 이기는 수순 끊기 → 남은 시간만큼 몇 수 앞 읽기. 도사(T.wide)는 더 넓고 깊게 본다 */
function* omokDeep(T, m, me, foe, rnd) {
  const W = T.wide,
    far = W ? 4 : 0, // 몰아가는 수를 몇 수 더 읽는지
    [S1, S2, S3, S4, S5] = W ? [0.1, 0.18, 0.4, 0.72, 0.93] : [0.2, 0.32, 0.6, 0.7, 0.88]; // 단계마다 전체 시간의 어디까지 써도 되는지. 도사는 막는 쪽에 더 쓴다
  if (m.stones === 1) {
    // 첫 돌에는 가운데 쪽 대각선이나 옆으로 붙는다
    const c = m.b.findIndex((q) => q >= 0),
      near = m.around().filter((i) => Math.max(Math.abs((i % OMOK_N) - (c % OMOK_N)), Math.abs(((i / OMOK_N) | 0) - ((c / OMOK_N) | 0))) === 1),
      mid = (i) => Math.hypot((i % OMOK_N) - 6, ((i / OMOK_N) | 0) - 6) - ((i % OMOK_N) !== c % OMOK_N && ((i / OMOK_N) | 0) !== ((c / OMOK_N) | 0) ? 0.5 : 0) + rnd() * 0.3;
    return near.sort((a, b) => mid(a) - mid(b))[0];
  }
  T.best = omokPicks(m, me, foe, 1)[0]?.[1] ?? T.best;
  let c = yield* omokChain(T, m, me, foe, 12 + far, false, S1); // 넷만으로 몰아서
  if (c >= 0) return c;
  let list = omokPicks(m, me, foe, 14 + W * 2).map((q) => q[1]);
  // 상대가 먼저 둔다면 이기는 수순이 있는지. 있으면 그것을 끊는 수만 남긴다
  let foeWin = yield* omokChain(T, m, foe, me, 10 + far, false, S2),
    three = false;
  if (foeWin < 0) {
    c = yield* omokChain(T, m, me, foe, 6 + far, true, S3); // 열린 셋까지 써서 몰기(쌍삼, 삼사)
    if (c >= 0) return c;
    foeWin = yield* omokChain(T, m, foe, me, 5 + far, true, S4);
    three = true;
  }
  if (foeWin >= 0) {
    const safe = [],
      deep = Math.max(5, T.at + 1),
      // 두고 나서도 상대가 이기는지 얼마나 읽을지. 도사는 얕은 곳부터, 찾아낸 길보다 한 수 더 깊이까지 본다
      reads = W ? [3, 5, 7, 9, 11, 13, 15].filter((d) => d < deep).concat(deep) : [three ? 4 : 8],
      cand = [...new Set([foeWin, ...list, ...m.cells(foe, OM_FOUR), ...m.cells(me, OM_FOUR), ...m.cells(foe, OM_OPEN3)])];
    for (const i of cand) {
      if (T.stop) break;
      m.put(i, me);
      const end = T.end;
      T.end = end * S5;
      // 내 넷이면 상대는 먼저 막아야 하고, 그 계산은 omokAttack이 알아서 한다
      let bad = -1;
      for (const d of reads) if (bad < 0 && !T.stop) bad = yield* omokAttack(T, m, foe, me, d, three);
      T.end = end;
      m.undo(i);
      if (bad < 0 && !T.stop) safe.push(i);
      if (safe.length >= 8) break;
    }
    omokMore(T, T.end);
    if (safe.length) (list = safe), (T.best = safe[0]);
    else T.best = foeWin;
  }
  // 남은 시간 동안 점점 깊게
  T.seen.clear();
  for (let depth = 2; depth <= 10 && !T.stop && list.length > 1; depth += 1) {
    let lo = -Infinity,
      top = -1;
    const vals = new Map();
    for (const i of list) {
      m.put(i, me);
      const v = -(yield* omokSearch(T, m, foe, me, depth - 1, -Infinity, -lo, 1));
      m.undo(i);
      if (T.stop) break;
      vals.set(i, v);
      if (v > lo) (lo = v), (top = i);
    }
    if (top >= 0 && (!T.stop || top !== list[0])) T.best = top; // 덜 읽었어도 앞선 최선보다 좋은 수가 나왔으면 쓴다
    if (T.stop) break;
    T.depth = depth;
    if (Math.abs(lo) > OM_WIN / 2) break;
    list.sort((a, b) => vals.get(b) - vals.get(a));
    list.unshift(...list.splice(list.indexOf(top), 1));
  }
  return T.best;
}
/** 쉬움: 눈앞의 것만 본다. 다섯도 가끔 놓치고, 열린 셋은 자주 못 본다 */
function omokEasy(m, me, others, rnd) {
  const win = m.cells(me, OM_FIVE);
  if (win.length && rnd() < 0.85) return win[0];
  const four = others.flatMap((o) => m.cells(o, OM_FIVE));
  if (four.length && rnd() < 0.7) return four[0];
  const list = m.around().filter((c) => !four.includes(c)); // 못 본 것은 정말로 못 본 것이다
  if (!list.length) return four[0] ?? m.b.indexOf(-1);
  if (rnd() < 0.15) return list[(rnd() * list.length) | 0];
  const eye = rnd() < 0.45 ? 0.9 : 0.25; // 이번에는 상대 돌을 잘 보는지
  return list.map((c) => [(Math.min(m.score(c, me), 700) + eye * Math.min(700, Math.max(...others.map((o) => m.score(c, o))))) * (0.35 + rnd()), c]).sort((a, b) => b[0] - a[0])[0][1];
}
/** 보통: 이길 수와 넷은 놓치지 않고, 열린 셋은 거의 막는다. 앞의 수는 읽지 않는다 */
function omokPlain(m, me, others, rnd) {
  const win = m.cells(me, OM_FIVE);
  if (win.length) return win[0];
  const four = others.flatMap((o) => m.cells(o, OM_FIVE));
  if (four.length) return four[0];
  const open = m.cells(me, OM_OPEN4);
  if (open.length) return open[0];
  const foe = (c) => Math.max(...others.map((o) => m.score(c, o))),
    guard = others.flatMap((o) => (m.cnt[o][OM_OPEN4] ? m.cells(o, OM_FOUR) : []));
  if (guard.length && rnd() < 0.9) return guard.sort((a, b) => foe(b) + m.score(b, me) - foe(a) - m.score(a, me))[0];
  const list = m.around();
  if (!list.length) return m.b.indexOf(-1);
  // 겹치는 위협(쌍삼·삼사)은 따로 알아보지 못하므로 줄마다의 값만 더한다
  const plain = (c, p) => {
    let v = 0;
    for (let d = 0; d < 4; d++) v += Math.min(260, OM_MOVE[omokCat[m.ix[p][c * 4 + d]]]);
    return v;
  };
  return list.map((c) => [(plain(c, me) * 1.1 + Math.max(...others.map((o) => plain(c, o)))) * (0.75 + rnd() * 0.5), c]).sort((a, b) => b[0] - a[0])[0][1];
}
/** 컴퓨터가 한 수에 쓰는 계산 시간(ms). 느린 폰에서는 덜 읽을 뿐 이보다 오래 걸리지 않는다 */
const OMOK_BUDGET = 100,
  OMOK_LONG = 500, // 도사가 쓰는 시간
  OMOK_WALL = 1800; // 조금씩 나눠 생각하느라 쉰 시간까지 더해 한 수가 이보다 오래 걸리지 않는다
/**
 * 컴퓨터의 생각. run(ms)을 부를 때마다 그만큼만 계산하고, 다 정하면 true를 돌려준다. 그때 move에 자리번호가 있다.
 * level 0 쉬움(자주 실수), 1 보통(눈앞만 본다), 2 어려움(이기는 수순을 읽고 막는다), 3 도사(더 오래, 더 넓고 깊게 읽는다)
 */
function omokThink(b, me, others, level = 1, rnd = Math.random, budget = level > 2 ? OMOK_LONG : OMOK_BUDGET, wall = OMOK_WALL) {
  const T = { nodes: 0, used: 0, from: 0, end: budget, due: omokClock() + wall, slice: Infinity, stop: false, best: -1, depth: 0, wide: level > 2 ? 3 : 0, fail: new Map(), seen: new Map() },
    out = { done: false, move: -1, info: T };
  const work = (function* () {
    if (b.every((q) => q === -1)) return ((OMOK_N * OMOK_N) / 2) | 0;
    const m = new OmokMind(b, Math.max(2, me + 1, ...others.map((o) => o + 1)));
    if (!m.around().length) return b.indexOf(-1);
    if (level <= 0) return omokEasy(m, me, others, rnd);
    if (level < 2 || others.length !== 1) return omokPlain(m, me, others, rnd);
    const win = m.cells(me, OM_FIVE);
    if (win.length) return win[0];
    const four = m.cells(others[0], OM_FIVE);
    if (four.length) return four[0];
    return yield* omokDeep(T, m, me, others[0], rnd);
  })();
  out.run = (ms = Infinity) => {
    if (out.done) return true;
    T.slice = ms;
    T.from = omokClock();
    if (T.last && T.from - T.last > 1000) T.due += T.from - T.last; // 앱을 내려 두거나 창을 띄워 멈춘 동안은 세지 않는다
    const r = work.next();
    T.last = omokClock();
    if (r.done) {
      T.used += omokClock() - T.from;
      out.done = true;
      out.move = b[r.value] === -1 ? r.value : b.indexOf(-1);
    }
    return out.done;
  };
  return out;
}
/** 컴퓨터가 둘 자리를 바로 돌려준다 */
function omokMove(b, me, others, level = 1, rnd = Math.random) {
  const t = omokThink(b, me, others, level, rnd);
  t.run();
  return t.move;
}
/** 지금 p가 cell에 둘 수 있는지: 판 안, 빈자리, 자기 차례, 아직 안 끝난 판일 때만 */
function omokLegal(log, n, first, out, cell, p) {
  if (!Number.isInteger(cell) || cell < 0 || cell >= OMOK_N * OMOK_N) return false;
  const b = omokBoard(log);
  if (b[cell] !== -1 || log.length >= OMOK_N * OMOK_N) return false;
  if (log.length && omokWin(b, log.at(-1) >> 2, log.at(-1) & 3)) return false;
  return omokTurn(log, n, first, out) === p;
}

/* ---------- 손가락 → 자리 ---------- */
/**
 * 판 위의 점(x, y는 칸 단위, 0~13)에서 가장 가까운 빈자리. 판 밖이거나 가까운 빈자리가 없으면 -1.
 * prev는 같은 손가락이 방금 고른 자리: 경계에서 떨려도 다른 칸으로 튀지 않게 조금 더 붙잡아 둔다
 */
function omokSnap(b, x, y, prev = -1) {
  const m = 0.45, // 판 가장자리 바깥으로 이만큼은 봐준다
    N = OMOK_N;
  if (!(x > -m && y > -m && x < N + m && y < N + m)) return -1;
  x = Math.max(0, Math.min(N, x));
  y = Math.max(0, Math.min(N, y));
  if (prev >= 0 && b[prev] === -1 && Math.max(Math.abs(x - (prev % N) - 0.5), Math.abs(y - ((prev / N) | 0) - 0.5)) < 0.62) return prev;
  let best = -1,
    far = 0.85; // 이미 돌이 있는 칸의 한가운데를 누르면 옆 칸으로 옮기지 않는다
  const cx = Math.min(N - 1, x | 0),
    cy = Math.min(N - 1, y | 0);
  for (let Y = Math.max(0, cy - 1); Y <= Math.min(N - 1, cy + 1); Y++)
    for (let X = Math.max(0, cx - 1); X <= Math.min(N - 1, cx + 1); X++) {
      const d = Math.hypot(x - X - 0.5, y - Y - 0.5);
      if (b[Y * N + X] === -1 && d < far) (far = d), (best = Y * N + X);
    }
  return best;
}

/* ---------- 이어하기용 저장 ---------- */
const OMOK_LIMITS = [0, 30, 60]; // 컴퓨터와 둘 때, 한 폰으로 둘 때 고를 수 있는 한 수 시간(초). 0은 없음. 온라인은 늘 30초
/** 진행 중인 판을 JSON으로 옮길 수 있는 값으로. left는 이번 차례에 남은 시간(초) */
function omokPack(M, now, turn = 30) {
  const own = M.mode !== 'online' && M.lim > 0; // 한 기기에서 시간을 정하고 두는 판
  return {
    v: 1, mode: M.mode, my: M.my, seats: M.seats.map((q) => ({ id: q.id, n: q.n, c: q.c })), seed: M.seed, first: M.first,
    lv: M.o?.lv ?? null, log: [...M.log], out: [...M.out],
    left: own ? Math.round(Math.max(0, M.lim - (M.spent || 0)) * 10) / 10 : M.live && M.turnAt ? Math.round(Math.max(0, Math.min(turn, turn - (now - M.turnAt) / 1000)) * 10) / 10 : turn,
    ...(own && { lim: M.lim }), ...(M.face && { face: 1 }),
  };
}
/** 저장한 값을 확인해서 깨끗한 값으로 돌려준다. 규칙에 맞지 않는 기록이면 null */
function omokUnpack(s, turn = 30) {
  const int = (v, lo, hi) => Number.isInteger(v) && v >= lo && v <= hi;
  if (!s || s.v !== 1 || !['online', 'local', 'ai'].includes(s.mode) || !Array.isArray(s.seats) || !Array.isArray(s.log) || !Array.isArray(s.out)) return null;
  const n = s.seats.length;
  if (!int(n, 2, 4) || !int(s.first, 0, n - 1) || !int(s.my, 0, n - 1) || !s.seats.every((q) => q && typeof q.id === 'string' && typeof q.n === 'string' && int(q.c, 0, 7))) return null;
  if (!s.out.every((i) => int(i, 0, n - 1)) || (s.mode === 'ai' && !int(s.lv, 0, 3)) || s.log.length > OMOK_N * OMOK_N) return null;
  const b = new Array(OMOK_N * OMOK_N).fill(-1),
    lim = s.mode !== 'online' && OMOK_LIMITS.includes(s.lim) ? s.lim : 0;
  let t = s.first;
  for (let k = 0; k < s.log.length; k++) {
    const e = s.log[k];
    if (!int(e, 0, OMOK_N * OMOK_N * 4 - 1) || b[e >> 2] !== -1 || (e & 3) >= n) return null;
    for (let i = 0; i < n && t !== (e & 3); i++) {
      if (!s.out.includes(t)) return null; // 나가지 않은 사람의 차례를 건너뛰었다
      t = (t + 1) % n;
    }
    b[e >> 2] = e & 3;
    if (k < s.log.length - 1 && omokWin(b, e >> 2, e & 3)) return null; // 끝난 뒤에 더 둔 기록
    t = (t + 1) % n;
  }
  return {
    v: 1, mode: s.mode, my: s.my, seats: s.seats.map((q) => ({ id: q.id, n: q.n.slice(0, 24), c: q.c })), seed: s.seed | 0, first: s.first, lv: s.lv ?? null,
    log: [...s.log], out: [...new Set(s.out)], left: Number.isFinite(s.left) ? Math.max(0, Math.min(lim || turn, s.left)) : lim || turn,
    ...(lim && { lim }), ...(s.mode === 'local' && s.face === 1 && { face: 1 }),
  };
}

/* ---------- 지난 판: 끝난 판을 이 기기에 남겨 복기한다 ---------- */
const OMOK_KEEP = 10; // 최근 몇 판까지 남기는지
/** 끝난 판을 남길 값으로. rank는 1등부터의 자리번호(승부를 못 냈으면 null), gone은 나간 사람 때문에 끝났는지 */
const omokNote = (M, at, gone = false) => ({
  at, m: M.mode, my: M.my, lv: M.o?.lv ?? null, s: M.seats.map((q) => [q.n, q.c]), l: [...M.log], r: M.rank ? [...M.rank] : null, t: M.tie ? 1 : 0, q: gone ? 1 : 0,
});
/** 저장한 목록에서 볼 수 있는 판만, 최근 것부터. 망가진 판은 건너뛴다 */
function omokNotes(o) {
  const int = (v, lo, hi) => Number.isInteger(v) && v >= lo && v <= hi;
  return (o?.v === 1 && Array.isArray(o.g) ? o.g : [])
    .filter((e) => {
      const n = e?.s?.length,
        l = e?.l;
      return (
        Number.isFinite(e?.at) && ['ai', 'local', 'online'].includes(e.m) && Array.isArray(e.s) && int(n, 2, 4) && e.s.every((q) => Array.isArray(q) && typeof q[0] === 'string' && int(q[1], 0, 7)) &&
        int(e.my, 0, n - 1) && Array.isArray(l) && int(l.length, 1, OMOK_N * OMOK_N) && l.every((c) => int(c, 0, OMOK_N * OMOK_N * 4 - 1) && (c & 3) < n) && new Set(l.map((c) => c >> 2)).size === l.length &&
        (e.r === null || (Array.isArray(e.r) && e.r.length === n && new Set(e.r).size === n && e.r.every((i) => int(i, 0, n - 1))))
      );
    })
    .sort((a, b) => b.at - a.at)
    .slice(0, OMOK_KEEP);
}

/* ---------- 색: 밝기 대비를 시험으로 확인하므로 여기에 둔다 ---------- */
/** 자리마다 바탕색이 다르다: 먼저 두는 자리는 진하고 다음 자리는 밝다. 셋째와 넷째는 색을 잘 구별하지 못해도 갈리는 파랑과 주황 */
const OMOK_SEAT = [
  { bg: '#3a3550', edge: '#1d192c' },
  { bg: '#fffaf0', edge: '#7d5f3c' },
  { bg: '#5aa9e6', edge: '#0f3a5e' },
  { bg: '#ee7a1c', edge: '#5c2500' },
];
/** 판 테마. a, b 판의 밝은 쪽과 어두운 쪽, line 줄, lite 줄 옆의 빛, mark 마지막에 둔 자리, pick 놓을 자리 */
const OMOK_THEMES = {
  wood: { name: '기본 나무', a: '#ffe9bd', b: '#f3c27a', line: '#8f5a20', lite: '#ffffff80', mark: '#d01740', pick: '#1558c9' },
  farm: { name: '과수원', a: '#e6f6c4', b: '#b5dc86', line: '#4b7429', lite: '#ffffff80', mark: '#d01740', pick: '#1558c9' },
  night: { name: '밤', a: '#828cc7', b: '#727db9', line: '#262b57', lite: '#b9c1ee66', mark: '#ffe45c', pick: '#fff6b8' },
  winter: { name: '겨울', a: '#f1f9ff', b: '#c3e0f4', line: '#3f7398', lite: '#ffffffb0', mark: '#d01740', pick: '#1558c9' },
};
