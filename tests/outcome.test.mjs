// 경기 결과마다 기록에 무엇이 남는지. 규칙은 js/outcome.js 한 곳에 있다
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
const c = vm.createContext({});
vm.runInContext(fs.readFileSync(new URL('../js/outcome.js', import.meta.url), 'utf8') + ';globalThis.X={OUT,OUTCOME,playedEnough,whenTheyLeft,whenILeft,omokEnough,applyOutcome}', c);
const { OUT, OUTCOME, whenTheyLeft, whenILeft, omokEnough, applyOutcome } = c.X;
const fresh = () => ({ games: 7, wins: 5, losses: 2, draws: 0, streak: 4, bestStreak: 4, ch: {} });
const after = (kind, ch = 0, lv = -1) => {
  const p = fresh();
  applyOutcome(p, kind, ch, lv);
  return p;
};
const xp = (p) => p.games * 10 + p.wins * 15;

test('모든 결과에 정책이 있다', () => {
  for (const k of Object.values(OUT)) assert.ok(OUTCOME[k], k);
  assert.equal(Object.keys(OUT).length, 9);
});
test('승부를 못 낸 판, 끊긴 판, 시작하자마자 끝난 판은 아무것도 바꾸지 않는다', () => {
  for (const k of [OUT.VOID, OUT.DISCONNECTED, OUT.ABORTED]) assert.deepEqual(after(k), fresh(), k);
});
test('비긴 판은 패배가 아니고 연승을 끊지 않는다', () => {
  const p = after(OUT.DRAW);
  assert.deepEqual([p.games, p.wins, p.losses, p.draws, p.streak], [8, 5, 2, 1, 4]);
});
test('이김과 짐', () => {
  const w = after(OUT.WIN, 3, 2), l = after(OUT.LOSS, 3);
  assert.deepEqual([w.games, w.wins, w.losses, w.streak, w.bestStreak, w.ai2, w.ch[3].x, w.ch[3].w], [8, 6, 2, 5, 5, 1, 3, 1]);
  assert.deepEqual([l.games, l.wins, l.losses, l.streak, l.bestStreak, l.ch[3].x, l.ch[3].w], [8, 5, 3, 0, 4, 1, 0]);
  assert.equal(xp(w) - xp(fresh()), 25);
  assert.equal(xp(l) - xp(fresh()), 10);
});
test('내가 나간 판: 패배로 남고 연승이 끊기며 경험치와 숙련도는 없다', () => {
  const p = after(OUT.FORFEIT_LOSS);
  assert.deepEqual([p.games, p.losses, p.streak, xp(p) - xp(fresh())], [7, 3, 0, 0]);
  assert.deepEqual(p.ch, {});
});
test('친구 전적: 한쪽이 이기면 다른 쪽은 지고, 무효는 둘 다 남지 않는다', () => {
  assert.deepEqual([OUTCOME.forfeitWin.pal, OUTCOME.forfeitLoss.pal], [0, 1]);
  for (const k of ['void', 'disconnected', 'aborted', 'done']) assert.equal(OUTCOME[k].pal, null);
});
test('아무것도 안 하고 기다리기만 한 부전승은 세지 않는다(외부 검증에서 나온 경우)', () => {
  // 29초, 0 대 0, 합체 0번
  assert.equal(whenTheyLeft({ rounds: 0, t: 29, merges: 0, points: 0 }), OUT.ABORTED);
  assert.equal(whenILeft({ rounds: 0, t: 29, merges: 0, points: 0 }), OUT.ABORTED);
  // 오래 켜 두기만 해도 마찬가지다. 상대만 열심히 했어도 가만히 있던 쪽의 승리는 아니다
  assert.equal(whenTheyLeft({ rounds: 0, t: 600, merges: 0, points: 12 }), OUT.ABORTED);
  assert.equal(whenTheyLeft({ rounds: 0, t: 90, merges: 1, points: 300 }), OUT.ABORTED);
});
test('제대로 겨루다 나가면 한쪽은 부전승, 한쪽은 몰수패', () => {
  const m = { rounds: 0, t: 45, merges: 9, points: 180 };
  assert.deepEqual([whenTheyLeft(m), whenILeft(m)], [OUT.FORFEIT_WIN, OUT.FORFEIT_LOSS]);
  // 한 라운드가 끝난 뒤에는 시간과 점수를 따지지 않는다
  const r = { rounds: 1, t: 2, merges: 0, points: 0 };
  assert.deepEqual([whenTheyLeft(r), whenILeft(r)], [OUT.FORFEIT_WIN, OUT.FORFEIT_LOSS]);
});
test('오목은 세 수씩 둔 뒤부터', () => assert.deepEqual([omokEnough(0), omokEnough(5), omokEnough(6)], [false, false, true]));
