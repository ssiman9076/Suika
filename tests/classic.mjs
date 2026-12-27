// 클래식 규칙이 예전과 똑같이 움직이는지 재는 도우미. 정해진 난수로 두 판을 60초 돌린 결과를 숫자로 요약한다
export function playClassic(G, { solo = false, seed = 5, event = null, ch = 2, seconds = 60 } = {}) {
  let r = 7;
  const real = Math.random;
  Math.random = () => ((r = (r * 1103515245 + 12345) % 2147483648) / 2147483648);
  try {
    const mk = (c) => new G.Board(360, 520, seed, solo ? { solo: true, ch: -1 } : { ch: c, event }),
      a = mk(ch),
      b = mk((ch + 3) % 8);
    if (!solo)
      for (const [p, q] of [[a, b], [b, a]]) (p.onAtk = (n) => q.recv(n)), (p.onSend = (t) => q.suffer(t));
    for (let i = 0; i < seconds * 60; i++) {
      if (i % 66 === 0)
        for (const p of solo ? [a] : [a, b]) {
          if (p.items.length && i % 132 === 0) p.use(0);
          if (p.sp >= 100) p.useSpecial();
          p.aim(40 + Math.random() * 280);
          p.drop();
        }
      a.step(1 / 60);
      if (!solo) b.step(1 / 60);
    }
    return (solo ? [a] : [a, b]).map((p) => [p.score, p.merges, p.sent, p.drops, +p.dead, p.items.join(''), p.fs.map((f) => [f.l, f.x.toFixed(3), f.y.toFixed(3)].join(':')).join(' ')].join('|'));
  } finally {
    Math.random = real;
  }
}
export const CASES = [{ solo: true }, { solo: true, seed: 9 }, { ch: 0 }, { ch: 4, seed: 11, event: 'tilt' }, { ch: 7, seed: 21, event: 'slip' }, { ch: 1, seed: 31, event: 'rain' }];
