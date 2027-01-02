/**
 * 연출: 놀이로 들어갈 때의 동그란 창, 끝난 판의 과일이 하나씩 터지는 마무리, 새로 열린 꾸미기를 꺼내는 선물 상자.
 * 모두 눈요기라서 없어도 놀이는 그대로 되고, 움직임 줄이기를 켠 사람에게는 나오지 않는다
 */
/** 놀이로 들어갈 때: 내 과일 친구가 폴짝 뛰고, 그 둘레로 동그란 창이 열린다 */
function irisIn(ch = myChar) {
  document.querySelector('.iris')?.remove();
  if (reducedMotion.matches) return;
  const e = document.createElement('div');
  e.className = 'iris';
  e.setAttribute('aria-hidden', 'true');
  e.style.setProperty('--c', CHARS[ch].c);
  e.innerHTML = '<i></i><canvas></canvas>';
  document.body.append(e);
  drawChar(e.lastChild, ch, 1);
  setTimeout(() => e.remove(), 760);
}
/** 끝난 판: 남은 과일이 위에서부터 하나씩 터진 뒤 then을 부른다. 화면을 누르면 바로 넘어간다 */
function popAway(b, then) {
  const g = game;
  if (reducedMotion.matches || !OPT.fx) return void setTimeout(() => game === g && then(), 900);
  const list = b.fs.filter((f) => !f.gone).sort((p, q) => p.y - q.y),
    gap = Math.max(18, Math.min(75, 1150 / Math.max(1, list.length)));
  let i = 0,
    over = false;
  const at = performance.now(),
    end = () => {
      if (over) return;
      over = true;
      clearInterval(h);
      removeEventListener('pointerdown', tap, true);
      if (game === g) then();
    },
    tap = () => performance.now() - at > 500 && end(),
    h = setInterval(() => {
      if (game !== g) return end();
      // 화면이 느려도 정해진 시간 안에 끝나게, 밀린 만큼 한꺼번에 터뜨린다
      const want = Math.min(list.length, Math.floor((performance.now() - at - 420) / gap));
      for (; i < want; i++) {
        const f = list[i],
          l = f.l > 10 ? 10 : f.l;
        b.remove(f);
        b.burst(f.x, f.y, f.r * 0.7, f.l === SEED ? '#8b7465' : FRUITS[l][3], 4 + (l >> 1), FRUITS[l][2], i % 2 === 0);
        b.fx.push({ ring: 1, x: f.x, y: f.y, r: f.r * 0.9, t: 0, life: 0.35, c: FRUITS[l][2] });
        if (i % 2 === 0 || list.length < 16) sfx('pop', { rate: 0.75 + (i / list.length) * 0.9, vol: 0.55, vary: false });
      }
      b.fs = b.fs.filter((f) => !f.gone);
      if (i >= list.length && performance.now() - at > 420 + gap * list.length + 380) end();
    }, 30);
  addEventListener('pointerdown', tap, true);
}
/**
 * 새로 열린 스킨과 배경을 선물 상자에서 꺼내 보여 준다. 바로 입어 볼 수 있다
 * list: [{ kind 'skin'|'theme', v SKINS 번호나 THEMES 열쇠, name, why 왜 열렸는지 }]
 */
function showGift(list) {
  const [it, ...rest] = list,
    g = game || mini;
  if (!it || document.querySelector('.gift')) return;
  const e = document.createElement('div');
  e.className = 'gift';
  e.setAttribute('role', 'dialog');
  e.setAttribute('aria-modal', 'true');
  e.setAttribute('aria-label', '선물: ' + it.name);
  e.innerHTML = '<div class="card"><small></small><div class="box"><i class="lid"></i><i class="body"></i><canvas></canvas></div><b></b><p></p><div class="row2"><button class="alt">나중에</button><button class="go">바로 쓰기</button></div></div>';
  const [no, yes] = e.querySelectorAll('button');
  e.querySelector('small').textContent = it.kind === 'skin' ? '새 과일 스킨' : '새 배경';
  e.querySelector('b').textContent = it.name;
  e.querySelector('p').textContent = it.why;
  e.classList.toggle('pic', it.kind === 'theme');
  document.body.append(e);
  const cv = e.querySelector('canvas');
  it.kind === 'skin' ? drawSkinPic(cv, it.v) : drawThemePic(cv, it.v);
  sfx('special', { vol: 0.5 });
  setTimeout(() => e.isConnected && (sfx('record', { vary: false }), OPT.fx && confetti(), buzz([20, 50, 30])), reducedMotion.matches ? 0 : 620);
  const bye = () => {
    e.remove();
    if (rest.length && (game || mini) === g) showGift(rest);
  };
  no.onclick = bye;
  yes.onclick = () => {
    wear(it.kind, it.v);
    bye();
  };
  yes.focus({ preventScroll: true });
}
/* ---------- 경기 흐름: 점수가 어떻게 오르내렸는지 한 줄로 그린다 ---------- */
/** 줄다리기를 하는 판에서 1초마다 점수 차이를 적는다. 라운드마다 { p: [차이…], e: [[몇 초, 누가(0 나, 1 상대)]…] } */
function noteFlow() {
  if (!mark || !game.live || game.done) return;
  const all = (mark.flow ||= []);
  let R = all.at(-1);
  if (!R || R.g !== game) all.push((R = { g: game, p: [], e: [], w: null }));
  const his = game.op ? game.op.score : game.rp;
  while (his != null && R.p.length <= game.t && R.p.length < 900) R.p.push(game.me.score - his);
}
/** 필살기를 쓴 때 */
const noteSpecial = (who) => mark?.flow?.at(-1)?.g === game && mark.flow.at(-1).e.push([game.t, who]);
/** 결과 화면에 그린다. 그릴 만큼 길지 않으면 숨긴다 */
function drawFlow() {
  const el = $('flow'),
    list = (mark?.flow || []).filter((R) => R.p.length > 5);
  el.hidden = !list.length || game?.party;
  const S = $('stats'),
    short = !el.hidden && S.querySelectorAll('div').length > 4;
  S.classList.toggle('short', short);
  for (const [k, v] of [['role', 'button'], ['tabindex', 0], ['aria-label', '기록 더 보기']]) short ? S.setAttribute(k, v) : S.removeAttribute(k);
  if (el.hidden) return;
  const cv = el.querySelector('canvas'),
    q = Math.min(3, devicePixelRatio || 1),
    W = cv.clientWidth || 320,
    H = cv.clientHeight || 78,
    g = ((cv.width = Math.round(W * q)), (cv.height = Math.round(H * q)), cv.getContext('2d')),
    mid = H / 2,
    total = list.reduce((n, R) => n + R.p.length, 0),
    gap = 8,
    top = Math.max(60, ...list.flatMap((R) => R.p.map(Math.abs))),
    Y = (v) => mid - (v / top) * (mid - 9),
    [mine, his] = [CHARS[series.chars[0]].c, CHARS[series.chars[1]].c];
  g.scale(q, q);
  g.lineJoin = g.lineCap = 'round';
  let x0 = 0;
  for (const [i, R] of list.entries()) {
    const w = ((W - gap * (list.length - 1)) * R.p.length) / total,
      X = (t) => x0 + 4 + (t / Math.max(1, R.p.length - 1)) * (w - 8),
      last = R.p.at(-1),
      won = R.w ?? (last > 0 ? 0 : 1);
    g.fillStyle = COLORS.bg;
    g.beginPath();
    g.roundRect(x0, 0, w, H, 12);
    g.fill();
    g.save();
    g.clip();
    // 내가 앞선 동안은 위쪽을 내 색으로, 뒤진 동안은 아래쪽을 상대 색으로 채운다
    for (const s of [1, -1]) {
      g.fillStyle = (s > 0 ? mine : his) + '59';
      g.beginPath();
      g.moveTo(X(0), mid);
      R.p.forEach((v, t) => g.lineTo(X(t), Y(s > 0 ? Math.max(0, v) : Math.min(0, v))));
      g.lineTo(X(R.p.length - 1), mid);
      g.fill();
    }
    g.restore();
    g.strokeStyle = COLORS.sub;
    g.globalAlpha = 0.4;
    g.setLineDash([3, 5]);
    g.lineWidth = 1.5;
    g.beginPath();
    g.moveTo(x0 + 6, mid);
    g.lineTo(x0 + w - 6, mid);
    g.stroke();
    g.setLineDash([]);
    g.globalAlpha = 1;
    g.strokeStyle = COLORS.ink;
    g.lineWidth = 2.5;
    g.beginPath();
    R.p.forEach((v, t) => g.lineTo(X(t), Y(v)));
    g.stroke();
    // 필살기를 쓴 자리의 별
    for (const [t, who] of R.e) {
      const x = X(Math.min(t, R.p.length - 1)),
        y = who ? H - 9 : 9;
      g.fillStyle = who ? his : mine;
      g.strokeStyle = '#ffffff';
      g.lineWidth = 1.5;
      g.beginPath();
      for (let k = 0; k < 10; k++) g.lineTo(x + Math.cos((k * TAU) / 10 - TAU / 4) * (k % 2 ? 2.4 : 5.6), y + Math.sin((k * TAU) / 10 - TAU / 4) * (k % 2 ? 2.4 : 5.6));
      g.closePath();
      g.stroke();
      g.fill();
    }
    // 라운드를 이긴 쪽의 얼굴
    const fx = x0 + w - 13,
      fy = won === 2 ? mid : won ? H - 14 : 14;
    if (w > 46) drawFruit(g, CHARS[series.chars[won === 1 ? 1 : 0]].f, fx, fy, 9, 0, { m: won === 2 ? 0 : 1 });
    if (list.length > 1) {
      g.fillStyle = COLORS.sub;
      g.font = '700 10.5px Pretendard, sans-serif';
      g.textAlign = 'left';
      g.fillText(i + 1 + 'R', x0 + 7, H - 6);
    }
    x0 += w + gap;
  }
}
/** 결과의 점수: 0에서 차르륵 올라간다 */
function rollUp(el, to, ms = 650) {
  const at = performance.now(),
    g = game;
  if (reducedMotion.matches || !(to > 9)) return void (el.textContent = to);
  const step = () => {
    const q = Math.min(1, (performance.now() - at) / ms);
    if (game !== g && q < 1) return;
    el.textContent = Math.round(to * (1 - (1 - q) ** 3));
    if (q < 1) requestAnimationFrame(step);
  };
  step();
}
/** 스킨이나 배경을 바로 입힌다(꾸미기 화면과 같은 일) */
function wear(kind, v) {
  if (kind === 'skin') applySkin((prog.skin = v));
  else {
    prog.theme = v;
    backdropCache.clear();
    document.documentElement.dataset.season = themeNow();
    readColors();
    drawScene();
  }
  saveProg();
}

/* ---------- 과일 친구마다 다른 몸짓 ---------- */
// 한 줄이 한 동작: [가로, 세로, 기울기, 가로 배율, 세로 배율, 진하기]. 순서는 CHARS와 같다
const POSES = {
  // 기쁨: 수박대장 쿵쿵, 귤폭탄 들썩, 자두기사 칼을 치켜들듯, 복숭아요정 하늘하늘, 사과마법사 빙그르르, 멜론경비 가슴 펴기, 블루베리닌자 좌우로 휙휙, 체리셰프 까딱까딱
  joy: [
    [[0, 0, 0, 1.1, 0.88], [0, -16, 0, 0.95, 1.06], [0, 0, 0, 1.12, 0.86]],
    [[0, 0, -10, 0.94, 0.94], [0, 0, 10, 1.12, 1.12], [0, 0, -10, 0.94, 0.94]],
    [[0, 0, 0, 1, 1], [5, -12, 14, 1, 1], [0, 0, 0, 1, 1]],
    [[-7, -3, -7, 1, 1], [0, -13, 0, 1, 1], [7, -3, 7, 1, 1], [0, -13, 0, 1, 1], [-7, -3, -7, 1, 1]],
    [[0, 0, 0, 1, 1], [0, 0, 180, 1.08, 1.08], [0, 0, 360, 1, 1], [0, 0, 360, 1, 1]],
    [[0, 0, 0, 1, 1], [0, 0, 0, 1.12, 1.06], [0, 0, 0, 1.12, 1.06], [0, 0, 0, 1, 1]],
    [[-12, 0, -9, 1, 1], [12, 0, 9, 1, 1], [-12, 0, -9, 1, 1]],
    [[0, 0, -12, 1, 1], [0, -10, 0, 1, 1], [0, 0, 12, 1, 1], [0, -10, 0, 1, 1], [0, 0, -12, 1, 1]],
  ],
  // 숙련도 15: 높이 뛰어 한 바퀴 돌고 멋지게 착지한다
  ace: [[[0, 0, 0, 1.08, 0.86], [0, -26, 120, 1.05, 1.05], [0, -32, 260, 1.1, 1.1], [0, 0, 360, 1.24, 0.74], [0, 0, 360, 0.96, 1.08], [0, 0, 360, 1, 1], [0, 0, 360, 1, 1]]],
  // 단짝 3단계: 둘이 서로에게 기대며 하트를 그린다
  love: [
    [[0, 0, 0, 1, 1], [14, -6, 12, 1.04, 1.04], [18, 0, 15, 1.06, 1.06], [14, -6, 12, 1.04, 1.04], [0, 0, 0, 1, 1]],
  ],
  sob: [
    [[0, 0, 0, 1.05, 0.93], [0, 2, 0, 1.1, 0.87], [0, 0, 0, 1.05, 0.93]],
    [[0, 0, -4, 1, 1], [0, 0, 4, 1, 1], [0, 0, -4, 1, 1]],
    [[0, 0, 9, 1, 1], [0, 2, 13, 1, 1], [0, 0, 9, 1, 1]],
    [[0, 0, 0, 1, 1], [0, 5, 0, 0.96, 0.96], [0, 0, 0, 1, 1]],
  ],
  // 공격: 크게 뛰어 쿵, 돌면서 펑, 찌르기, 날아오르기, 주문 외우기, 몸으로 밀기, 사라졌다 나타나기, 프라이팬처럼 뒤집기
  hit: [
    [[0, 0, 0, 1, 1], [0, -20, 0, 1.04, 1.04], [0, -22, -6, 1, 1], [0, 0, 0, 1.28, 0.7], [0, 0, 0, 0.95, 1.07], [0, 0, 0, 1, 1]],
    [[0, 0, 0, 1, 1], [0, 0, -20, 0.82, 0.82], [0, -6, 360, 1.3, 1.3], [0, 0, 360, 1, 1]],
    [[0, 0, 0, 1, 1], [-9, 0, -14, 1, 1], [20, 0, 18, 1.08, 1.08], [17, 0, 16, 1.05, 1.05], [0, 0, 0, 1, 1]],
    [[0, 0, 0, 1, 1], [-4, -18, -10, 1, 1], [4, -24, 10, 1.05, 1.05], [-2, -18, -8, 1, 1], [0, 0, 0, 1, 1]],
    [[0, 0, 0, 1, 1], [0, 0, -13, 1.05, 1.05], [0, 0, 13, 1.1, 1.1], [0, -9, 0, 1.24, 1.24], [0, 0, 0, 1, 1]],
    [[0, 0, 0, 1, 1], [-7, 0, -4, 1.14, 0.9], [18, 0, 6, 0.9, 1.14], [15, 0, 4, 1, 1], [0, 0, 0, 1, 1]],
    [[0, 0, 0, 1, 1], [-14, 0, -8, 0.7, 0.7, 0], [24, 0, 8, 1.15, 1.15], [24, -4, 8, 0.7, 0.7, 0], [0, 0, 0, 1, 1]],
    [[0, 0, 0, 1, 1], [0, 4, 0, 1.14, 0.82], [0, -24, 180, 1, 1], [0, 0, 360, 1.16, 0.84], [0, 0, 360, 1, 1]],
  ],
};
/** e가 몸짓을 한다. kind는 POSES의 열쇠, side -1이면 왼쪽을 보고 한다. over를 주면 참이 될 때까지 되풀이하고, 없으면 한 번만 */
function pose(e, ch, kind, over, side = 1) {
  for (const a of e.getAnimations?.() || []) if (!a.animationName) a.cancel();
  if (reducedMotion.matches || !e.animate) return;
  const list = POSES[kind],
    move = list[ch % list.length],
    spin = move.some((m) => m[2] >= 180), // 한 바퀴 돌 때는 발이 아니라 몸 가운데를 중심으로
    a = e.animate(
      move.map(([x, y, r, w, h, o = 1]) => ({ transform: `translate(${x * side}px,${y}px) rotate(${r * side}deg) scale(${w},${h})`, opacity: o, ...(spin && { transformOrigin: '50% 50%' }) })),
      { duration: kind === 'joy' ? 760 + (ch % 3) * 90 : kind === 'sob' ? 1700 : kind === 'ace' ? 1150 : kind === 'love' ? 1500 : 640, iterations: over ? 40 : 1, easing: 'ease-in-out' },
    );
  if (over) {
    const watch = setInterval(() => (over() || a.playState === 'finished') && (a.cancel(), clearInterval(watch)), 300);
  }
}
/** 결과 화면의 두 과일 친구. 결과 창이 닫히면 멈춘다 */
const posePair = (chars, moods) => {
  $('cer').classList.toggle('love', moods[0] === 'love');
  moods.forEach((k, i) => k && pose($('cer').children[i], chars[i], k, () => $('end').hidden, i ? -1 : 1));
};
