/**
 * 경기 결과의 규칙: 결과마다 기록에 무엇을 남길지 여기서만 정한다. 화면과 저장소를 모르므로 시험에서 그대로 돌린다(tests/outcome.test.mjs).
 * '이겼다, 아니다'로만 나누면 승부를 못 낸 판이 진 것으로 세어진다(v31까지 그랬다)
 */
const OUT = Object.freeze({
  WIN: 'win',
  LOSS: 'loss',
  DRAW: 'draw',
  VOID: 'void', // 승부를 정할 수 없음
  FORFEIT_WIN: 'forfeitWin', // 상대가 스스로 나가서 이김
  FORFEIT_LOSS: 'forfeitLoss', // 내가 스스로 나감
  DISCONNECTED: 'disconnected', // 연결이 끊긴 채 기다리는 시간이 지남
  ABORTED: 'aborted', // 제대로 겨루기 전에 끝남
  DONE: 'done', // 상대가 없는 놀이(혼자 하기, 협동)를 끝까지 함
});
/*
 * g 판 수(경험치 10), w 승(경험치 15), l 패, d 무
 * st 연승: 1 하나 늘림, 0 끊음, null 그대로
 * x 캐릭터 숙련도
 * pal 친구 전적의 자리: 0 승, 1 패, 2 무, null 남기지 않음
 * q 오늘의 미션에서 한 판으로 치는지
 * 합친 수, 만든 과일처럼 실제로 한 일은 결과와 관계없이 센다(addBoard)
 */
const NOTHING = Object.freeze({ g: 0, w: 0, l: 0, d: 0, st: null, x: 0, pal: null, q: 0 });
const OUTCOME = Object.freeze({
  win: Object.freeze({ g: 1, w: 1, l: 0, d: 0, st: 1, x: 3, pal: 0, q: 1 }),
  loss: Object.freeze({ g: 1, w: 0, l: 1, d: 0, st: 0, x: 1, pal: 1, q: 1 }),
  draw: Object.freeze({ g: 1, w: 0, l: 0, d: 1, st: null, x: 1, pal: 2, q: 1 }),
  void: NOTHING,
  forfeitWin: Object.freeze({ g: 1, w: 1, l: 0, d: 0, st: 1, x: 1, pal: 0, q: 1 }), // 실력으로 이긴 것이 아니라 숙련도는 한 칸만
  forfeitLoss: Object.freeze({ g: 0, w: 0, l: 1, d: 0, st: 0, x: 0, pal: 1, q: 0 }), // 끝까지 하지 않았으므로 경험치가 없다
  disconnected: NOTHING,
  aborted: NOTHING,
  done: Object.freeze({ g: 1, w: 0, l: 0, d: 0, st: null, x: 0, pal: null, q: 1 }),
});
/**
 * 나간 것을 승패로 칠 만큼 겨뤘는지. 한 라운드가 끝났거나, 30초 넘게 하면서 둘이 합쳐 30점 넘게 냈을 때다.
 * 두 사람의 기기가 같은 값을 보고 정하므로 전적이 서로 맞는다
 */
const playedEnough = (m) => m.rounds > 0 || (m.t >= 30 && m.points >= 30);
/** 상대가 나갔다. 가만히 서 있기만 해도 이긴 것이 쌓이지 않게, 나도 실제로 하고 있었어야 한다 */
const whenTheyLeft = (m) => (playedEnough(m) && (m.rounds > 0 || m.merges >= 3) ? OUT.FORFEIT_WIN : OUT.ABORTED);
/** 내가 나간다 */
const whenILeft = (m) => (playedEnough(m) ? OUT.FORFEIT_LOSS : OUT.ABORTED);
/** 오목: 둘이 세 수씩은 두었을 때부터 */
const omokEnough = (stones) => stones >= 6;
/** 결과를 내 기록(prog)에 더한다. ch는 쓴 캐릭터(없으면 -1), lv는 컴퓨터의 세기(없으면 -1). 숙련도에 더한 수를 돌려준다 */
function applyOutcome(p, kind, ch = -1, lv = -1) {
  const R = OUTCOME[kind] || NOTHING;
  p.games += R.g;
  p.wins += R.w;
  p.losses += R.l;
  if (R.d) p.draws = (p.draws || 0) + R.d;
  if (R.st === 1) p.bestStreak = Math.max(p.bestStreak, ++p.streak);
  else if (R.st === 0) p.streak = 0;
  if (R.w && lv >= 0) p['ai' + lv] = (p['ai' + lv] || 0) + 1;
  if (ch >= 0 && R.x) {
    const c = (p.ch[ch] ||= { x: 0, w: 0, g: 0 });
    c.g += R.g;
    c.x += R.x;
    c.w += R.w;
  }
  return R;
}
