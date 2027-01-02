/**
 * 과일 오목의 복기와 지난 판, 오목 소개 화면의 고르기.
 * 끝난 판은 이 기기에 최근 열 판까지 남긴다(fp-omok-log). 계정으로는 보내지 않는다.
 * 판은 js/omok.js의 drawOmok이 그린다. 여기서는 '몇 번째 수까지 놓인 모습'을 만들어 건네기만 한다
 */
const OMOK_LOG = 'fp-omok-log',
  OMOK_OPT = 'fp-omok-opt',
  OMOK_PLAY = 850; // 저절로 넘길 때 한 수에 걸리는 시간(ms)

/* ---------- 고르기: 이 기기에만 남는다 ---------- */
/** t 한 수 제한 시간(초, 0은 없음), f 한 폰으로 둘이 할 때 마주 보는지, n 복기에서 수 번호를 보는지 */
const omokOpt = () => {
  const o = store.get(OMOK_OPT, null) || {};
  return { t: OMOK_LIMITS.includes(o.t) ? o.t : 0, f: o.f === 1 ? 1 : 0, n: o.n === 1 ? 1 : 0 };
};
const setOmokOpt = (k, v) => store.set(OMOK_OPT, { ...omokOpt(), [k]: v });

/* ---------- 지난 판 ---------- */
const omokLogs = () => omokNotes(store.get(OMOK_LOG, null));
/** 끝난 판을 남기고 남긴 값을 돌려준다. gone은 누가 나가서 끝났는지 */
function keepOmok(M, gone = false) {
  const one = omokNote(M, Date.now(), gone);
  if (!omokNotes({ v: 1, g: [one] }).length) return null;
  store.set(OMOK_LOG, { v: 1, g: [one, ...omokLogs()].slice(0, OMOK_KEEP) });
  return one;
}
const OMOK_LV = ['쉬움', '보통', '어려움', '전문가'];
/** 누구와 두어서 어떻게 됐는지 한 줄 */
function omokTitle(G) {
  const n = G.s.length,
    foe = n === 2 ? G.s[1 - G.my][0] : '';
  if (!G.r) return '승부를 못 냈어요';
  if (G.t) return foe && G.m !== 'local' ? `${foe}${josa(foe, '과', '와')} 비겼어요` : '비겼어요';
  if (G.m === 'local') return `${G.s[G.r[0]][0]} 승리`;
  const won = G.r[0] === G.my;
  return n === 2 ? `${foe}에게 ${won ? '이겼어요' : '졌어요'}` : won ? `${n}명 가운데 이겼어요` : `${G.s[G.r[0]][0]}님이 이겼어요`;
}
/** 마지막 글자에 받침이 있으면 a, 없으면 b */
const josa = (w, a, b) => ((c) => (c >= 0 && c < 11172 && c % 28 ? a : b))(w.charCodeAt(w.length - 1) - 0xac00);
const omokWhere = (G) => (G.m === 'ai' ? '컴퓨터 ' + (OMOK_LV[G.lv] || '') : G.m === 'local' ? '한 폰으로' : '온라인').trim();
/** 작은 판 그림: 끝난 모습과 이긴 줄 */
function omokThumb(c, G) {
  const S = (c.width = c.height = 168),
    k = S / OMOK_N,
    g = c.getContext('2d'),
    T = OMOK_THEMES[omokTheme],
    line = (G.r && !G.t && omokLine(omokBoard(G.l), G.l.at(-1))) || [];
  g.fillStyle = T.a;
  g.fillRect(0, 0, S, S);
  g.strokeStyle = T.line + '55';
  g.lineWidth = 1.5;
  g.beginPath();
  for (let i = 0; i < OMOK_N; i++) {
    const q = (i + 0.5) * k;
    g.moveTo(q, k / 2);
    g.lineTo(q, S - k / 2);
    g.moveTo(k / 2, q);
    g.lineTo(S - k / 2, q);
  }
  g.stroke();
  for (const e of G.l) {
    const i = e >> 2,
      q = OMOK_SEAT[e & 3];
    g.beginPath();
    g.arc(((i % OMOK_N) + 0.5) * k, (((i / OMOK_N) | 0) + 0.5) * k, k * 0.46, 0, TAU);
    g.fillStyle = q.bg;
    g.fill();
    g.lineWidth = line.includes(i) ? 4 : 1.5;
    g.strokeStyle = line.includes(i) ? '#ff3f62' : q.edge;
    g.stroke();
  }
}

/* ---------- 창 ---------- */
/*
 * 'notice'라는 이름을 함께 써서, 뒤로 가기와 Esc가 첫 단추(닫기)를 누르고, 보는 동안 새 버전으로 바뀌거나 다른 안내가 끼어들지 않는다.
 * 다른 안내 창이 뜨면 이 창은 치워지고, 돌던 것도 스스로 멈춘다
 */
let omokV = null; // 열려 있는 복기. 목록만 떠 있으면 null
const omokBox = () => document.querySelector('#omv');
const omokOpen = () => !!omokBox();
function closeOmokView() {
  omokV = null;
  omokBox()?.remove();
}
function openOmokBox(title, cls) {
  closeOmokView();
  const e = document.createElement('div');
  e.id = 'omv';
  e.className = 'notice ' + cls;
  e.setAttribute('role', 'dialog');
  e.setAttribute('aria-modal', 'true');
  e.setAttribute('aria-labelledby', 'omvT');
  e.innerHTML = `<div class="ohd"><button id="omvX" aria-label="닫기"><svg viewBox="0 0 24 24"><path d="M15 4 7 12l8 8"/></svg></button><div><b id="omvT"></b><small id="omvS"></small></div></div>`;
  e.querySelector('#omvT').textContent = title;
  document.body.append(e);
  return e;
}

/** 지난 판 목록. 고르면 복기하고, 복기를 닫으면 목록으로 돌아온다 */
function openOmokLog(focus = 0) {
  const list = omokLogs(),
    e = openOmokBox('지난 판', 'list');
  $('omvS').textContent = `이 기기에 최근 ${OMOK_KEEP}판까지 남아요`;
  const ul = document.createElement('div');
  ul.className = 'olist';
  ul.innerHTML = list.length
    ? list.map((G, i) => `<button data-i="${i}"><canvas></canvas><span><b>${esc(omokTitle(G))}</b><small>${esc(omokWhere(G))} · ${G.l.length}수${G.q && G.r ? ' · 나가서 끝남' : ''}<br>${agoText(G.at)}</small></span></button>`).join('')
    : '<p>아직 끝낸 판이 없어요.<br>한 판 두고 나면 여기에서 다시 볼 수 있어요.</p>';
  e.append(ul);
  ul.querySelectorAll('canvas').forEach((c, i) => omokThumb(c, list[i]));
  ul.onclick = (v) => {
    const i = v.target.closest('[data-i]')?.dataset.i;
    if (i == null) return;
    sfx('click');
    openOmokReplay(list[i], () => openOmokLog(+i));
  };
  $('omvX').onclick = () => {
    closeOmokView();
    if (view === 'mhome') $('mhM').querySelector('[data-m=log]')?.focus({ preventScroll: true });
  };
  (ul.children[focus]?.focus ? ul.children[focus] : $('omvX')).focus({ preventScroll: focus < 4 });
}

const OMV_ICON = {
  first: '<path d="M6 5v14M18 5l-9 7 9 7z"/>',
  prev: '<path d="M15 5l-8 7 8 7z"/>',
  play: '<path d="M8 4.500l11 7.500-11 7.500z"/>',
  stop: '<path d="M8 5v14M16 5v14"/>',
  next: '<path d="M9 5l8 7-8 7z"/>',
  last: '<path d="M18 5v14M6 5l9 7-9 7z"/>',
};
/** 한 판을 한 수씩 다시 본다. G는 남겨 둔 판, back은 닫을 때 할 일 */
function openOmokReplay(G, back) {
  const e = openOmokBox('복기', 'play'),
    n = G.l.length,
    here = view, // 이 화면을 떠나면 창도 닫는다
    base = mini,
    five = G.r && !G.t ? omokLine(omokBoard(G.l), G.l.at(-1)) : null,
    V = (omokV = {
      G, n, at: n, auto: false, next: 0,
      // drawOmok이 읽는 것들
      log: G.l, seats: G.s.map(([name, c]) => ({ n: name, c })), win: five, putAt: 0, pick: -1, touch: null, face: false, shake: null, nums: !!omokOpt().n, nth: {},
    });
  G.l.forEach((m, i) => (V.nth[m >> 2] = i + 1));
  $('omvS').textContent = `${omokTitle(G)} · ${omokWhere(G)}`;
  e.querySelector('.ohd').insertAdjacentHTML('beforeend', `<button id="omvN" class="tg1" aria-pressed="${V.nums}"><i>1</i>수 번호</button>`);
  e.insertAdjacentHTML(
    'beforeend',
    `<div class="opl n${G.s.length}">${G.s.map(([name]) => `<div><canvas></canvas><span><b>${esc(name)}</b><small></small></span></div>`).join('')}</div>
    <div class="obd"><canvas id="omvC" role="img"></canvas></div>
    <div class="osl"><input type="range" id="omvR" min="0" max="${n}" step="1" value="${n}" aria-label="몇 번째 수까지 볼지"><output id="omvK" class="num"></output></div>
    <div class="oct">${[['first', '처음'], ['prev', '이전'], ['play', '저절로'], ['next', '다음'], ['last', '끝']].map(([k, t]) => `<button data-k="${k}"><svg viewBox="0 0 24 24">${OMV_ICON[k]}</svg><span>${t}</span></button>`).join('')}</div>`,
  );
  const seats = [...e.querySelectorAll('.opl>div')],
    btn = (k) => e.querySelector(`[data-k=${k}]`);
  seats.forEach((d, i) => {
    drawChar(d.querySelector('canvas'), G.s[i][1], G.r ? (G.t ? 1 : i === G.r[0] ? 1 : 0) : 0);
    d.style.setProperty('--c', OMOK_SEAT[i].edge);
    d.style.setProperty('--s', OMOK_SEAT[i].bg);
    d.querySelector('small').textContent = !G.r ? '승부 없음' : G.t ? '비김' : i === G.r[0] ? '이김' : '짐';
    d.classList.toggle('won', !!G.r && !G.t && i === G.r[0]);
  });
  /** 지금 몇 번째 수인지에 맞춰 단추와 글을 고친다 */
  const show = () => {
    const m = V.at ? G.l[V.at - 1] : -1,
      c = m >> 2;
    $('omvR').value = V.at;
    $('omvR').style.setProperty('--v', (V.at / n) * 100 + '%');
    $('omvK').textContent = `${V.at} / ${n}수`;
    seats.forEach((d, i) => d.classList.toggle('now', m >= 0 && (m & 3) === i));
    btn('first').disabled = btn('prev').disabled = !V.at;
    btn('next').disabled = btn('last').disabled = V.at === n;
    const p = btn('play');
    p.setAttribute('aria-pressed', V.auto);
    p.querySelector('svg').innerHTML = OMV_ICON[V.auto ? 'stop' : 'play'];
    p.querySelector('span').textContent = V.auto ? '멈춤' : V.at === n ? '처음부터' : '저절로';
    $('omvC').setAttribute('aria-label', m < 0 ? '아직 아무것도 놓이지 않은 판' : `${V.at}번째 수, ${G.s[m & 3][0]}, 가로 ${(c % OMOK_N) + 1}째 세로 ${((c / OMOK_N) | 0) + 1}째 줄`);
    V.shown = '';
  };
  /** to번째 수까지 놓인 모습으로 */
  const go = (to) => {
    to = Math.max(0, Math.min(n, to));
    if (to === V.at) return show();
    const on = to > V.at;
    V.at = to;
    V.log = G.l.slice(0, to);
    V.win = to === n ? five : null;
    V.putAt = on ? performance.now() : 0; // 앞으로 갈 때만 돌이 떨어진다
    if (on) sfx('stone', { rate: 0.92 + (G.l[to - 1] & 3) * 0.1, vol: 0.7 });
    if (V.win) sfx('fever', { vol: 0.6 });
    show();
  };
  const auto = (on) => {
    V.auto = on;
    V.next = performance.now() + (V.at && V.at < n ? 250 : 500);
    if (on && V.at === n) go(0);
    else show();
  };
  const act = { first: () => go(0), prev: () => go(V.at - 1), next: () => go(V.at + 1), last: () => go(n) };
  e.querySelector('.oct').onclick = (v) => {
    const k = v.target.closest('[data-k]')?.dataset.k;
    if (k === 'play') return auto(!V.auto);
    if (!act[k]) return;
    V.auto = false;
    act[k]();
  };
  $('omvR').oninput = (v) => {
    V.auto = false;
    go(+v.target.value);
  };
  $('omvN').onclick = () => {
    V.nums = !V.nums;
    setOmokOpt('n', V.nums ? 1 : 0);
    $('omvN').setAttribute('aria-pressed', V.nums);
    sfx('click');
    V.shown = '';
  };
  $('omvX').onclick = () => {
    closeOmokView();
    back?.();
  };
  e.onkeydown = (v) => {
    const k = { ArrowLeft: 'prev', ArrowRight: 'next', Home: 'first', End: 'last' }[v.key];
    if (v.key === ' ' && v.target.tagName !== 'BUTTON') v.preventDefault(), auto(!V.auto);
    if (!k) return;
    v.preventDefault();
    v.stopPropagation();
    V.auto = false;
    act[k]();
  };
  const turn = () => {
    if (omokV !== V) return;
    if (!e.isConnected || view !== here || mini !== base || (base && $('end').hidden)) return closeOmokView(); // 그사이 다음 판이 시작됐거나 다른 안내가 떴다
    const now = performance.now();
    if (V.auto && now >= V.next) {
      V.next = now + OMOK_PLAY;
      if (V.at + 1 >= n) V.auto = false;
      go(V.at + 1);
    }
    drawOmokView(V);
    requestAnimationFrame(turn);
  };
  show();
  turn();
  btn('prev').focus({ preventScroll: true });
}
/** 달라진 것이 없으면 다시 그리지 않는다 */
function drawOmokView(V) {
  const c = $('omvC'),
    a = c.parentElement,
    w = Math.min(a.clientWidth, a.clientHeight),
    d = perf.low ? 1.5 : Math.min(3, devicePixelRatio || 1);
  if (w < 20) return;
  if (c.width !== Math.round(w * d)) {
    c.width = c.height = Math.round(w * d);
    c.style.width = c.style.height = w + 'px';
  }
  const busy = (V.win || performance.now() - V.putAt < 1200) && !(reducedMotion.matches && performance.now() - V.putAt > 1200),
    key = [c.width, V.at, V.nums, omokTheme].join();
  if (!busy && key === V.shown) return;
  V.shown = busy ? '' : key;
  const g = c.getContext('2d');
  g.setTransform(1, 0, 0, 1, 0, 0);
  g.imageSmoothingQuality = 'high';
  drawOmok(g, c.width, V);
}

/* ---------- 결과 화면 ---------- */
/** 결과 화면의 '복기하기'. 오목 화면 위의 결과에서만 보인다(css/style.css) */
const omokRe = document.createElement('button');
omokRe.id = 'omRe';
omokRe.className = 'alt';
omokRe.textContent = '복기하기';
omokRe.hidden = true;
$('again').after(omokRe);
/** 마주 보고 한 판: 둘째 사람이 읽을 결과를 위쪽에 거꾸로 */
const omokTop = document.createElement('b');
omokTop.id = 'omTop';
omokTop.hidden = true;
$('end').append(omokTop);
function omokSheet(M, G) {
  omokRe.hidden = !G;
  omokRe.onclick = () => {
    sfx('click');
    openOmokReplay(G, () => !$('end').hidden && omokRe.focus({ preventScroll: true }));
  };
  omokTop.hidden = !M.face || !M.rank;
  omokTop.textContent = M.tie ? '비겼어요' : M.rank?.[0] === 1 ? '이겼어요!' : '아쉽게 졌어요';
}

/* ---------- 오목 소개 화면 ---------- */
/** 컴퓨터 세기 넷. 기록이 있으면 기록을, 없으면 어떤 상대인지를 적는다 */
const omokLevels = (rec) =>
  `<div class="olv" role="group" aria-label="컴퓨터와 두기"><p>컴퓨터와</p>${OMOK_LV.map((t, i) => `<button data-m="ai${i}"><canvas data-f="${LEVELS[i][2]}"></canvas><span><b>${t}</b><span class="sub">${rec('ai' + i).replace(' · ', '') || OMOK_AI[i]}</span></span></button>`).join('')}</div>`;
/** 한 수 시간과 앉는 쪽 고르기, 지난 판 */
function omokExtras() {
  const o = omokOpt(),
    seg = (k, list) => `<div class="osg n${list.length}" role="group">${list.map(([v, t]) => `<button data-o="${k}" data-v="${v}" aria-pressed="${o[k] === v}">${t}</button>`).join('')}</div>`,
    n = omokLogs().length;
  return (
    `<div class="oopt"><div><b>한 수 시간</b><small>컴퓨터와, 한 폰으로 둘 때. 온라인은 30초예요</small>${seg('t', [[0, '없음'], [30, '30초'], [60, '60초']])}</div>` +
    `<div><b>한 폰으로 둘이 앉는 쪽</b><small>마주 보면 둘째 사람 쪽 글과 얼굴이 뒤집혀요</small>${seg('f', [[0, '같은 쪽'], [1, '마주 보기']])}</div></div>` +
    (n ? `<button data-m="log" class="olg"><canvas data-f="4"></canvas><span><b>지난 판</b><span class="sub">최근 ${n}판 다시 보기</span></span></button>` : '')
  );
}
$('mhM').addEventListener('click', (e) => {
  const b = e.target.closest('[data-o]');
  if (!b) return;
  setOmokOpt(b.dataset.o, +b.dataset.v);
  for (const q of b.parentElement.children) q.setAttribute('aria-pressed', q === b);
  sfx('click');
});
