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
/** cell에 p가 두면 얼마나 좋은지: cell을 지나는 다섯 칸짜리 줄마다 내 돌 수를 본다 */
function omokScore(b, cell, p) {
  const W = [1, 12, 130, 1700, 200000],
    x = cell % OMOK_N,
    y = (cell / OMOK_N) | 0;
  let sum = 0;
  for (const [dx, dy] of OMOK_DIRS)
    for (let s = -4; s <= 0; s++) {
      let c = 0;
      for (let k = 0; k < 5; k++) {
        const X = x + dx * (s + k),
          Y = y + dy * (s + k);
        if (X < 0 || Y < 0 || X >= OMOK_N || Y >= OMOK_N) {
          c = -1;
          break;
        }
        const q = b[Y * OMOK_N + X];
        if (q === p) c++;
        else if (q !== -1) {
          c = -1;
          break;
        }
      }
      if (c >= 0) sum += W[c];
    }
  return sum;
}
/** p가 cell에 두면 바로 다섯이 되는지 */
const omokFive = (b, cell, p) => omokScore(b, cell, p) >= 200000;
/** 넷을 계속 만들어 반드시 이기는 수순이 있으면 첫 수를, 없으면 -1을 돌려준다 */
let omokUntil = Infinity; // 느린 폰에서 화면이 멈추지 않게, 이 시각이 지나면 깊은 수 읽기를 그만둔다
function omokForce(b, me, others, depth = 6) {
  if (Date.now() > omokUntil) return -1;
  const free = [];
  for (let i = 0; i < b.length; i++) if (b[i] === -1) free.push(i);
  for (const i of free) if (omokFive(b, i, me)) return i;
  if (!depth) return -1;
  for (const i of free) {
    if (omokScore(b, i, me) < 1700) continue; // 셋이 있는 줄만 넷이 된다
    b[i] = me;
    const wins = free.filter((j) => j !== i && omokFive(b, j, me));
    let ok = false;
    // 상대가 먼저 다섯을 만들 수 있으면 통하지 않는다
    if (wins.length && !free.some((j) => b[j] === -1 && others.some((o) => omokFive(b, j, o)))) {
      if (wins.length > 1) ok = others.length === 1;
      else if (others.length === 1) {
        b[wins[0]] = others[0];
        ok = omokForce(b, me, others, depth - 1) >= 0;
        b[wins[0]] = -1;
      }
    }
    b[i] = -1;
    if (ok) return i;
  }
  return -1;
}
/** 컴퓨터가 둘 자리. level 0 쉬움(자주 실수), 1 보통, 2 어려움(이기는 수순을 찾고 막는다) */
function omokMove(b, me, others, level = 1, rnd = Math.random) {
  if (b.every((q) => q === -1)) return ((OMOK_N * OMOK_N) / 2) | 0;
  const cells = [];
  for (let i = 0; i < b.length; i++) {
    if (b[i] !== -1) continue;
    const x = i % OMOK_N,
      y = (i / OMOK_N) | 0;
    let near = false;
    for (let Y = Math.max(0, y - 2); Y <= Math.min(OMOK_N - 1, y + 2) && !near; Y++)
      for (let X = Math.max(0, x - 2); X <= Math.min(OMOK_N - 1, x + 2); X++) if (b[Y * OMOK_N + X] !== -1) near = true;
    if (near) cells.push(i);
  }
  if (!cells.length) return b.indexOf(-1);
  const win = cells.find((i) => omokFive(b, i, me)),
    block = cells.find((i) => others.some((o) => omokFive(b, i, o)));
  if (win != null && (level || rnd() < 0.8)) return win;
  if (block != null && (level || rnd() < 0.7)) return block;
  omokUntil = Date.now() + 120;
  if (level === 2) {
    const f = omokForce(b, me, others);
    if (f >= 0) return f;
  }
  const own = [1.1, 1.2, 1.5][level],
    spread = [1.2, 0.3, 0.05][level],
    list = cells
      .map((i) => [(omokScore(b, i, me) * own + Math.max(0, ...others.map((o) => omokScore(b, i, o)))) * (1 + rnd() * spread), i])
      .sort((p, q) => q[0] - p[0]);
  if (level === 0 && rnd() < 0.25) return list[Math.min(list.length - 1, (rnd() * 8) | 0)][1];
  if (level === 2 && others.length === 1) {
    const foe = others[0];
    // 어떻게 막아도 이기는 수순이 남는 공격(쌍삼, 삼사)을 찾는다
    for (const [, i] of list.slice(0, 10)) {
      b[i] = me;
      let sure = omokForce(b, me, others, 3) >= 0 && omokForce(b, foe, [me], 3) < 0 && Date.now() < omokUntil;
      if (sure)
        for (const j of cells) {
          if (b[j] !== -1 || omokScore(b, j, me) + omokScore(b, j, foe) < 250) continue;
          b[j] = foe;
          if (omokForce(b, me, others, 3) < 0) sure = false;
          b[j] = -1;
          if (!sure) break;
        }
      b[i] = -1;
      if (sure) return i;
    }
  }
  if (level === 2 && others.length === 1)
    // 두고 나서도 상대에게 이기는 수순이 남는 자리는 피한다
    for (const [, i] of list.slice(0, 8)) {
      b[i] = me;
      const bad = omokForce(b, others[0], [me], 4) >= 0;
      b[i] = -1;
      if (!bad) return i;
    }
  return list[0][1];
}
/** 지금 p가 cell에 둘 수 있는지: 판 안, 빈자리, 자기 차례, 아직 안 끝난 판일 때만 */
function omokLegal(log, n, first, out, cell, p) {
  if (!Number.isInteger(cell) || cell < 0 || cell >= OMOK_N * OMOK_N) return false;
  const b = omokBoard(log);
  if (b[cell] !== -1 || log.length >= OMOK_N * OMOK_N) return false;
  if (log.length && omokWin(b, log.at(-1) >> 2, log.at(-1) & 3)) return false;
  return omokTurn(log, n, first, out) === p;
}
