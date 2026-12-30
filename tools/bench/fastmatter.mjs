// Matter.js 0.19의 가장 느린 부분(다각형끼리 겹침 검사)을 같은 답이 나오게 빨리 셈한다.
// 근사하지 않는다: 멀리 떨어진 두 과일은 바로 건너뛰고, 축마다 가장 바깥 꼭짓점만 찾아서 잰다.
// check.mjs로 원래 Matter와 판 진행이 끝까지 똑같은지 확인할 수 있다.
export function fastMatter(M) {
  const { Collision, Vertices } = M;
  if (Collision.quick) return M;
  Collision.quick = true;
  // 자기 축마다 가장 바깥에 있는 꼭짓점 번호. 축과 꼭짓점은 같이 도니 한 번만 구하면 된다
  const edge = (axes, V) => {
    const out = [];
    for (const a of axes) {
      const d = V.map((v) => v.x * a.x + v.y * a.y),
        hi = Math.max(...d),
        lo = Math.min(...d),
        near = (t) => d.flatMap((q, i) => (Math.abs(q - t) < 0.02 ? [i] : [])),
        H = near(hi), L = near(lo);
      if (H.length > 2 || L.length > 2) return (axes.out = null);
      out.push(H[0], H.at(-1), L[0], L.at(-1));
    }
    return (axes.out = out);
  };
  const slow = Collision._overlapAxes;
  Collision._overlapAxes = function (result, A, B, axes) {
    const out = axes.out === undefined ? edge(axes, A) : axes.out;
    if (!out) return slow(result, A, B, axes);
    const nB = B.length, n = axes.length;
    let best = Number.MAX_VALUE, at = 0, hiB = 0, loB = nB >> 1;
    for (let i = 0; i < n; i++) {
      const ax = axes[i], x = ax.x, y = ax.y, k = i * 4;
      let v = A[out[k]], w = A[out[k + 1]], p = v.x * x + v.y * y, q = w.x * x + w.y * y;
      const maxA = p > q ? p : q;
      (v = A[out[k + 2]]), (w = A[out[k + 3]]), (p = v.x * x + v.y * y), (q = w.x * x + w.y * y);
      const minA = p < q ? p : q;
      // 볼록한 도형이므로 이웃으로 옮겨 가다 더 커지지 않으면 그곳이 끝이다
      v = B[hiB];
      let maxB = v.x * x + v.y * y;
      for (let d = 1; ; ) {
        let j = hiB + 1 === nB ? 0 : hiB + 1, moved = false;
        for (;;) {
          v = B[j];
          p = v.x * x + v.y * y;
          if (!(p > maxB)) break;
          (maxB = p), (hiB = j), (moved = true);
          j = j + 1 === nB ? 0 : j + 1;
        }
        j = hiB === 0 ? nB - 1 : hiB - 1;
        for (;;) {
          v = B[j];
          p = v.x * x + v.y * y;
          if (!(p > maxB)) break;
          (maxB = p), (hiB = j), (moved = true);
          j = j === 0 ? nB - 1 : j - 1;
        }
        if (!moved || --d < 0) break;
      }
      v = B[loB];
      let minB = v.x * x + v.y * y, j = loB + 1 === nB ? 0 : loB + 1;
      for (;;) {
        v = B[j];
        p = v.x * x + v.y * y;
        if (!(p < minB)) break;
        (minB = p), (loB = j);
        j = j + 1 === nB ? 0 : j + 1;
      }
      j = loB === 0 ? nB - 1 : loB - 1;
      for (;;) {
        v = B[j];
        p = v.x * x + v.y * y;
        if (!(p < minB)) break;
        (minB = p), (loB = j);
        j = j === 0 ? nB - 1 : j - 1;
      }
      const ab = maxA - minB, ba = maxB - minA, o = ab < ba ? ab : ba;
      if (o < best) {
        (best = o), (at = i);
        if (o <= 0) break;
      }
    }
    result.axis = axes[at];
    result.overlap = best;
  };
  // 과일(정다각형)끼리: 두 중심을 잇는 방향과 가까운 축만 재면 된다. 나머지 축은 지금 답보다 작아질 수 없다는 것이 거리로 바로 나온다
  const TAU = Math.PI * 2;
  const prep = (b) => {
    const n = b.vertices.length, v = b.vertices[0];
    b.a0 = Math.atan2(v.y - b.position.y, v.x - b.position.x) - b.angle;
    b.turn = Math.sign((v.x - b.position.x) * (b.vertices[1].y - b.position.y) - (v.y - b.position.y) * (b.vertices[1].x - b.position.x));
    b.inner = Math.cos(Math.PI / n);
  };
  let hiD = 0, loD = 0;
  const span = (B, x, y) => {
    const V = B.vertices, n = V.length;
    let k = Math.round(((Math.atan2(y, x) - B.a0 - B.angle) / TAU) * n * B.turn) % n;
    if (k < 0) k += n;
    let v = V[k], hi = v.x * x + v.y * y, j = k, q;
    for (;;) { j = j + 1 === n ? 0 : j + 1; v = V[j]; q = v.x * x + v.y * y; if (!(q > hi)) break; hi = q; }
    for (j = k; ; ) { j = j === 0 ? n - 1 : j - 1; v = V[j]; q = v.x * x + v.y * y; if (!(q > hi)) break; hi = q; }
    k = k + (n >> 1); if (k >= n) k -= n;
    v = V[k];
    let lo = v.x * x + v.y * y;
    for (j = k; ; ) { j = j + 1 === n ? 0 : j + 1; v = V[j]; q = v.x * x + v.y * y; if (!(q < lo)) break; lo = q; }
    for (j = k; ; ) { j = j === 0 ? n - 1 : j - 1; v = V[j]; q = v.x * x + v.y * y; if (!(q < lo)) break; lo = q; }
    hiD = hi; loD = lo;
  };
  const one = (A, B, axes, out, i) => {
    const ax = axes[i], x = ax.x, y = ax.y, V = A.vertices, k = i * 4;
    let v = V[out[k]], w = V[out[k + 1]], p = v.x * x + v.y * y, q = w.x * x + w.y * y;
    const maxA = p > q ? p : q;
    (v = V[out[k + 2]]), (w = V[out[k + 3]]), (p = v.x * x + v.y * y), (q = w.x * x + w.y * y);
    const minA = p < q ? p : q;
    span(B, x, y);
    const ab = maxA - loD, ba = hiD - minA;
    return ab < ba ? ab : ba;
  };
  let cur = null; // 지금 재는 두 과일
  const round = Collision._overlapAxes;
  Collision._overlapAxes = function (result, VA, VB, axes) {
    if (!cur) return round(result, VA, VB, axes);
    const A = VA === cur[0].vertices ? cur[0] : cur[1], B = A === cur[0] ? cur[1] : cur[0],
      out = axes.out === undefined ? edge(axes, VA) : axes.out;
    if (!out) return slow(result, VA, VB, axes);
    const dx = B.position.x - A.position.x, dy = B.position.y - A.position.y, n = axes.length,
      S = A.circleRadius * A.inner + B.circleRadius * B.inner - 0.05;
    let m = 0, c = -1;
    for (let i = 0; i < n; i++) {
      const q = Math.abs(dx * axes[i].x + dy * axes[i].y);
      if (q > c) (c = q), (m = i);
    }
    const top = one(A, B, axes, out, m);
    if (top <= 0) return (result.overlap = top), void (result.axis = axes[m]);
    let best = Number.MAX_VALUE, at = 0;
    for (let i = 0; i < n; i++) {
      if (i !== m && S - Math.abs(dx * axes[i].x + dy * axes[i].y) > top) continue;
      const o = i === m ? top : one(A, B, axes, out, i);
      if (o < best) {
        (best = o), (at = i);
        if (o <= 0) break;
      }
    }
    result.axis = axes[at];
    result.overlap = best;
  };
  const full = Collision.collides, two = [null, null];
  Collision.collides = function (a, b, pairs) {
    const ra = a.circleRadius, rb = b.circleRadius;
    if (!ra || !rb) return full(a, b, pairs);
    // Body.scale은 circleRadius도 같이 바꾼다. 0.1은 꼭짓점 자리 반올림(0.001)보다 훨씬 큰 여유
    const dx = a.position.x - b.position.x, dy = a.position.y - b.position.y, r = ra + rb + 0.1;
    if (dx * dx + dy * dy > r * r) return null;
    if (a.a0 === undefined) prep(a);
    if (b.a0 === undefined) prep(b);
    (two[0] = a), (two[1] = b), (cur = two);
    const got = full(a, b, pairs);
    cur = null;
    return got;
  };
  return M;
}
