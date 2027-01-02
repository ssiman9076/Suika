/**
 * 도감 2.0: 과일 하나를 크게 보고, 성격과 버릇, 처음 만난 날, 가장 긴 콤보, 그때 함께 있던 친구를 모아 본다.
 * 기록은 prog.dx에 둔다: f 처음 만든 때(가장 이른 것이 남도록 9e12에서 뺀 값), c 가장 긴 콤보, n 그때 함께한 친구
 */
const DEX_FLIP = 9e12; // 클라우드는 모르는 숫자를 큰 쪽으로 합친다. 이른 날짜가 남게 뒤집어 둔다(js/cloud.js의 joinLoose)
const HABIT = [
  '큰 과일이 다가오면 몸을 움츠리고 바들바들 떨어요',
  '옆에 있는 친구에게 윙크해요. 딸기가 받으면 얼굴이 빨개져요',
  '같은 딸기가 가까이 오면 볼이 빨개지고 눈을 피해요',
  '세게 부딪혀도 아무렇지 않은 척 새침하게 굴어요',
  '합쳐질 것 같으면 신이 나서 들썩거려요',
  '금세 꾸벅꾸벅 졸아요. 부딪히면 화들짝 깨요',
  '무거운 과일에 눌려도 씩 웃으면서 버텨요',
  '옆에 있는 과일을 바라보며 방긋 웃어요',
  '부딪히면 안경이 삐뚤어졌다가 슬쩍 고쳐 써요',
  '곁에 있는 작은 과일을 보며 미소 지어요',
  '태어나면 온 판이 만세를 불러요. 잠깐 왕관도 써요',
];
/** 한 판이 끝날 때(prog.made에 더하기 전에) 부른다 */
function noteDex(b) {
  const d = (prog.dx = prog.dx && typeof prog.dx === 'object' && !Array.isArray(prog.dx) ? prog.dx : {}),
    f = (d.f ||= {}),
    c = (d.c ||= {}),
    n = (d.n ||= {}),
    g = game,
    pal = g && !match.quick && (g.mode === 'online' || g.net === 'online') && !g.party ? match.pal?.n || g.names?.[1] : '';
  b.made.forEach((v, l) => {
    if (!v) return;
    if (!prog.made[l] && !f[l]) {
      f[l] = DEX_FLIP - Date.now();
      if (pal) n[l] = pal;
    }
    c[l] = Math.max(c[l] | 0, b.chain?.[l] | 0);
  });
}
const dexFact = (l) => {
  const d = prog.dx || {},
    at = d.f?.[l];
  return { at: at > 0 ? DEX_FLIP - at : 0, combo: d.c?.[l] | 0, pal: typeof d.n?.[l] === 'string' ? d.n[l] : '' };
};
/** 과일 하나를 크게 본다. 성격대로 표정과 몸짓을 바꾸며 논다 */
function openFruit(l) {
  const seen = l < 5 || prog.made[l] > 0,
    N = NATURE[l],
    F = dexFact(l),
    e = document.createElement('div');
  document.querySelector('.palbox')?.remove();
  e.className = 'palbox fruitbox';
  e.setAttribute('role', 'dialog');
  e.setAttribute('aria-label', seen ? FRUITS[l][0] : '아직 만나지 못한 과일');
  e.innerHTML =
    `<div class="card"><div class="stagef" style="--f:${ART[l].c[0]};--g:${ART[l].c[1]}"><canvas></canvas><b>${seen ? FRUITS[l][0] : '???'}</b><em>${seen ? N.who : '아직 못 만났어요'}</em></div>` +
    (seen
      ? `<p class="say2">${DEX[l]}</p><p class="habit"><b>버릇</b> ${HABIT[l]}</p>` +
        `<div class="cells">${cell(F.at ? dateText(F.at) : l < 5 && !prog.made[l] ? '처음부터' : '오래전', '처음 만난 날')}${cell(`${(prog.made[l] | 0).toLocaleString()}개`, '지금까지 만든 수')}${cell(F.combo > 1 ? F.combo + '콤보' : '-', '이 과일로 이은 최고 콤보')}${cell('', '처음 만들 때 함께')}</div>` +
        `<h3>입어 볼 수 있는 스킨 <em>${SKINS.filter((_, i) => skinOpen(i)).length}/${SKINS.length}</em></h3><div class="skins">${SKINS.map(([n], i) => `<button data-k="${i}" class="${skinOpen(i) ? '' : 'no'}" aria-pressed="false"><canvas></canvas><small>${skinOpen(i) ? n : '???'}</small></button>`).join('')}</div>`
      : `<p class="say2">${FRUITS[l - 1][0]} 두 개를 합치면 만날 수 있어요</p>`) +
    '<div class="row2"><button class="alt" data-a="prev">이전</button><button class="alt" data-a="next">다음</button></div><button class="go" data-a="close">닫기</button></div>';
  document.body.append(e);
  if (seen) {
    const c = e.querySelectorAll('.cells b')[3];
    c.textContent = F.pal ? F.pal + '님' : l < 5 ? '-' : '혼자서';
    const keep = prog.skin;
    e.querySelectorAll('.skins canvas').forEach((q, i) => (applySkin((prog.skin = i)), drawIcon(q, l, { m: 0 })));
    applySkin((prog.skin = keep));
  }
  const cv = e.querySelector('.stagef canvas'),
    s = (cv.width = cv.height = Math.round(190 * Math.min(3, devicePixelRatio || 1))),
    g = cv.getContext('2d'),
    own = [[MOOD.NERVOUS, MOOD.JOY], [MOOD.CALM, MOOD.JOY], [MOOD.BLUSH, MOOD.SMILE], [MOOD.COOL, MOOD.CALM], [MOOD.SPARKLE, MOOD.WIN], [MOOD.SLEEP, MOOD.SHOCK], [MOOD.STURDY, MOOD.JOY], [MOOD.SMILE, MOOD.JOY], [MOOD.FOCUS, MOOD.JOY], [MOOD.SMILE, MOOD.JOY], [MOOD.STAR, MOOD.WIN]][l],
    t0 = performance.now();
  (function play() {
    if (!e.isConnected) return;
    const t = (performance.now() - t0) / 1000,
      still = reducedMotion.matches,
      u = (t % 5) / 5, // 평소 → 버릇 → 기쁨을 5초마다 되풀이한다
      m = !seen || still ? MOOD.CALM : u < 0.35 ? MOOD.CALM : u < 0.72 ? own[0] : own[1],
      hop = m === own[1] && !still && own[1] !== MOOD.CALM ? Math.abs(Math.sin(t * 7)) * 12 * (N.hop / 0.3) : 0,
      shake = m === MOOD.NERVOUS ? Math.sin(t * 42) * 1.6 : 0;
    g.setTransform(s / 200, 0, 0, s / 200, 0, 0);
    g.clearRect(0, 0, 200, 200);
    g.globalAlpha = 0.28;
    g.fillStyle = '#3a1c34';
    g.beginPath();
    g.ellipse(100, 182, 52 - hop, 8, 0, 0, TAU);
    g.fill();
    g.globalAlpha = 1;
    drawFruit(g, l, 100 + shake, 108 - hop, m === MOOD.NERVOUS ? 66 : 72, still ? 0 : Math.sin(t * 1.6) * 0.06, { m, s: still ? 0 : Math.sin(t * N.breath * 1.4) * 0.02, n: -TAU / 4, b: m === MOOD.CALM && t % 2.4 < 0.14 ? 1 : m === MOOD.CALM && N.wink && t % 5 > 1.1 && t % 5 < 1.6 ? 2 : 0, tilt: N.glasses && m === own[0] ? Math.sin(t * 9) * 0.8 : 0, lx: still ? 0 : Math.sin(t * 0.9) * 4, ly: 0, bare: !seen });
    if (seen && m === own[1] && own[1] !== MOOD.SHOCK && !still) drawHands(g, l, 100 + shake, 108 - hop, 72, 0, 1, 0, t, 0.3);
    if (!seen) (g.globalCompositeOperation = 'source-atop'), (g.fillStyle = '#4a4058'), g.fillRect(0, 0, 200, 200), (g.globalCompositeOperation = 'source-over');
    requestAnimationFrame(play);
  })();
  const close = () => {
    e.remove();
    removeEventListener('keydown', key);
  };
  const key = (ev) => ev.key === 'Escape' && close();
  addEventListener('keydown', key);
  e.onclick = (ev) => {
    const b = ev.target.closest('button'),
      a = b?.dataset.a;
    if (ev.target === e || a === 'close') return close();
    if (a) return close(), openFruit((l + (a === 'next' ? 1 : 10)) % 11);
    if (b?.dataset.k) {
      const i = +b.dataset.k;
      if (!skinOpen(i)) return;
      applySkin((prog.skin = i));
      saveProg();
      for (const q of e.querySelectorAll('.skins button')) q.setAttribute('aria-pressed', +q.dataset.k === i);
    }
  };
  for (const q of e.querySelectorAll('.skins button')) q.setAttribute('aria-pressed', +q.dataset.k === prog.skin);
  e.querySelector('[data-a=close]').focus({ preventScroll: true });
  keepBack();
}
