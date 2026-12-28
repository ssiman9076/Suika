/**
 * 게임 흐름: 화면 전환, 시작과 끝, 조작, 아이템 버튼, 도발, 매 프레임 반복
 */
/* ---------- 화면 ---------- */
let view = 'home',
  game = null;
const showScreen = (v) => {
  view = v;
  for (const i of ['home', 'profile', 'help', 'lobby', 'wait', 'level', 'chars', 'dex', 'mhome', 'mplay', 'game']) $(i).hidden = i !== v;
  $('roundBox').hidden = $('intro').hidden = true;
  $('end').hidden = $('peek').hidden = $('pickBar').hidden = $('labBox').hidden = $('want').hidden = true;
  document.querySelector('.found')?.remove();
  if (v !== 'game' && v !== 'mplay') match.again = false;
  scrollTo(0, 0);
  if (v !== 'game') game = null;
  if (v !== 'mplay') mini = null;
  if (v === 'home') match.gm = ruleKey === 'classic' ? 'suika' : 'pang';
  document.documentElement.dataset.season = themeNow();
  drawScene();
  if (v === 'home') drawRecords(), drawQuick(), drawRejoin(), drawChip();
  document.body.classList.toggle('playing', v === 'game' || v === 'mplay');
  if (v === 'game' || v === 'mplay') drawIcon($('turn').firstChild, 10);
  for (const c of $(v).querySelectorAll('canvas[data-f]')) drawIcon(c, +c.dataset.f);
};
const formatTime = (s) => {
  s = Math.max(0, Math.ceil(s));
  return ((s / 60) | 0) + ':' + String(s % 60).padStart(2, '0');
};
const isLandscape = () => innerWidth > innerHeight;
/** 판 위에 빈자리가 있으면 두 과일 친구가 판 위에 올라앉아 구경한다 */
function placePerch(area, w, h) {
  game.ropeStep = w * 0.17;
  const gap = (area.clientHeight - h) / 2,
    side = (area.clientWidth - w) / 2,
    size = Math.min(76, gap + 8),
    on = game.mode !== 'local' && !game.two && gap >= 48;
  $('a1').classList.toggle('perched', on);
  $('game').classList.toggle('pch', on); // 판 위에 친구가 앉아 있으면 막대의 얼굴은 빼고 이름을 넓게
  $('a1').classList.toggle('tugging', tugOn());
  // 판을 받치는 나무 받침
  const base = $('base');
  base.hidden = gap < 22;
  base.style.cssText = `left:${side - 9}px;width:${w + 18}px;top:${gap + h + 7}px`;
  const rope = $('rope').style;
  rope.left = side + w * 0.2 + 'px';
  rope.width = w * 0.6 + 'px';
  rope.top = gap - size * 0.38 + 'px';
  $('rope').style.setProperty('--goal', w * 0.17 + 'px');
  for (const i of [0, 1]) {
    const c = $('pe' + i);
    c.hidden = !on || (i === 1 && (game.mode === 'solo' || !!game.party));
    c.style.width = c.style.height = size + 'px';
    c.style.top = gap - size * 0.86 + 'px';
    // 줄다리기를 할 때는 가운데 쪽에 서서 밧줄을 잡는다
    c.style[i ? 'right' : 'left'] = side + (tugOn() ? w * 0.24 - size / 2 : 10) + 'px';
    if (faces[i]) faces[i].key = null;
  }
}
function layout() {
  if (!game) return;
  const two = game.mode === 'local' || !!game.two,
    G = $('game').classList;
  G.toggle('co', !!game.co);
  G.toggle('co1', !!game.co?.turn);
  G.toggle('help', game.kind === 'help');
  G.toggle('lab', game.me.isLab);
  $('coTop').hidden = !game.co;
  $('coTurn').hidden = !game.co?.turn;
  if (!game.co?.turn) $('mine').classList.remove('now'), $('opp').classList.remove('now');
  $('h1').hidden = game.kind !== 'help';
  $('h2').hidden = game.kind !== 'help' || !two;
  $('game').classList.toggle('two', two);
  $('game').classList.toggle('wide', two && isLandscape());
  $('game').classList.toggle('solo', game.mode === 'solo');
  $('game').classList.toggle('party', !!game.party);
  document.body.classList.toggle('two', two);
  for (const [i, b] of [
    [1, game.me],
    [2, two && game.op],
  ]) {
    if (!b) continue;
    const e = $('a' + i),
      k = Math.min((e.clientWidth - 14) / b.W, (e.clientHeight - 14) / b.H);
    if (k > 0) fitCanvas($('c' + i), b.W * k, b.H * k);
    if (i === 1) placePerch(e, b.W * k, b.H * k);
  }
}
const resizeWatch = new ResizeObserver(layout);
resizeWatch.observe($('a1'));
resizeWatch.observe($('a2'));
let wins = [0, 0];
function startGame(mode, o = {}) {
  const seed = o.seed ?? (Math.random() * 1e9) | 0;
  let W = 360,
    H = 520;
  showScreen('game');
  if (mode === 'local') {
    W = 400;
    const h = isLandscape() ? innerHeight - 130 : (innerHeight - 66) / 2 - 64,
      w = isLandscape() ? innerWidth / 2 - 20 : innerWidth - 24;
    H = Math.round(Math.max(320, Math.min(560, (W * h) / w)));
  }
  const solo = mode === 'solo';
  if (!solo) series.chars = o.chars || series.chars;
  const chars = series.chars,
    R = RULES[o.rule] ? o.rule : 'classic',
    lab = R === 'lab',
    // 카오스와 연구소는 그 자체로 정신없으니 라운드 이벤트를 겹치지 않는다
    event = solo || lab || R === 'chaos' ? null : (o.event ?? eventFor(series.n, seed)),
    // 온라인은 방장이 a, 친구가 b: 행동 번호가 서로 겹치지 않게 한다
    rule = (side) => ({ rule: R, envSeed: seed, side: mode === 'online' ? (match.host ? 'a' : 'b') : side, round: mode === 'online' ? match.round : series.n });
  const me = new Board(W, H, seed, {
      snd: true,
      solo,
      fair: o.sub === 'daily',
      ch: solo || lab ? -1 : chars[0],
      event,
      ...rule('a'),
    }),
    op =
      mode === 'online' || mode === 'solo'
        ? null
        : new Board(W, H, seed, {
            snd: mode === 'local',
            ch: lab ? -1 : chars[1],
            event,
            ...rule('b'),
          });
  me.frozen = true;
  if (op) op.frozen = true;
  game = {
    mode,
    me,
    op,
    o,
    names: o.names,
    t: -3,
    t0: Date.now() + 3000,
    ai: 2,
    acc: 0,
    remote: [],
    rs: 0,
    rp: null, // 온라인 상대의 점수(줄다리기를 아는 버전일 때만)
    ra: 0,
    done: false,
    last: null,
    xs: [],
    rx: 0,
    re: 0,
    em: null,
    key: bestKey(mode, o),
    limit: o.limit || (solo ? Infinity : LIMIT),
    // 3~4명 대전
    party: o.party ? o.party.map(newRival) : null,
    out: [], // 탈락한 순서
    left: new Set(), // 게임 중에 나간 사람(방장만 씀)
    at: {}, // 사람마다 지금까지 보낸 수박씨
    turn: -1, // 마지막으로 공격한 상대 자리
    watch: null,
  };
  const two = mode === 'local',
    go = (n) => {
      whoosh();
      react(0, 1, 900);
      react(1, 2, 900);
      flySeeds($('c1'), me, two ? $('c2') : $('opp'), n);
      if (!two) setTimeout(shakeOpponentCard, 520);
    };
  for (const i of [1, 2]) {
    $('t' + i).dataset.k = '';
    for (const q of $('t' + i).children) if (!q.classList.contains('emo')) q.dataset.t = '-';
  }
  $('ebox').hidden = $('bub0').hidden = $('bub1').hidden = true;
  $('opp').classList.remove('fv');
  $('net').hidden = $('netMsg').hidden = true;
  me.onMelon = () => {
    if (OPT.fx) confetti();
    react(0, 7, 3000);
    if (solo) jingle('record');
  };
  me.onSpecial = (c) => {
    cutIn(c, 'me');
    react(0, 1, 1600);
    react(1, 2, 1600);
    if (mode === 'online') game.xs = [...game.xs, [(game.xs.at(-1)?.[0] || 0) + 1, 20 + c]].slice(-8);
  };
  if (op)
    op.onSpecial = (c) => {
      cutIn(c, two ? 'me' : 'op');
      react(1, 1, 1600);
      react(0, 2, 1600);
    };
  me.onCounter = () => react(0, 1, 1200);
  me.onSend = (t) => {
    if (HIT_ITEM[t] != null) me.say(ITEMS[HIT_ITEM[t]][0] + ' 공격!');
    if (op) {
      op.suffer(t);
      if (!two) {
        shakeOpponentCard();
        if (Math.random() < 0.5)
          setTimeout(
            () => game?.op === op && showBubble('bub1', [3, 4][(Math.random() * 2) | 0]),
            700,
          );
      }
    } else {
      game.xs = [...game.xs, [(game.xs.at(-1)?.[0] || 0) + 1, t]].slice(-8);
      shakeOpponentCard();
    }
  };
  if (op)
    op.onSend = (t) => {
      if (HIT_ITEM[t] != null) op.say(ITEMS[HIT_ITEM[t]][0] + ' 공격!');
      me.suffer(t);
      if (mode === 'ai' && Math.random() < 0.6) showBubble('bub1', (Math.random() * 3) | 0);
    };
  if (op) {
    me.onAtk = (n) => {
      op.recv(n);
      go(n);
    };
    op.onAtk = (n) => {
      me.recv(n);
      react(0, 2, 900);
      react(1, 1, 900);
      if (two) flySeeds($('c2'), op, $('c1'), n);
    };
  } else me.onAtk = go;
  if (game.party) setupParty(me);
  for (const b of [me, op]) {
    if (!b) continue;
    if (lab) (b.onDiscover = (r) => (b === me || mode === 'local') && onDiscover(b, r)), b === me || (b.lab = 0);
    // 팡팡 규칙은 첫 라운드부터 바로 배달해 볼 수 있게 하나씩 주고 시작한다
    if (b.skills) b.items = [10];
  }
  if (op && me.skills) for (const [p, q] of [[me, op], [op, me]]) p.onTx = (tx) => p.handleAck(q.handleTx(tx));
  if (me.env) me.onEnv = (k) => k && (sfx('round'), k === 'volcano' && sfx('bomb', { vol: 0.5 }));
  $('rivals').hidden = !game.party;
  $('watch').hidden = $('ranks').hidden = true;
  document.querySelector('#sheet .sc').hidden = false;
  $('gn0').textContent = solo || game.party ? o.names[0] : o.names[0] + ' ' + dots(series.wins[0]);
  $('gn1').textContent = solo ? o.names[1] : o.names[1] + ' ' + dots(series.wins[1]);
  faces.forEach((f) => (f.key = null, f.until = 0));
  for (const i of [1, 2]) $('t' + i).querySelector('.sp').dataset.k = '';
  if (mode === 'solo') $('s1').textContent = $('s1').dataset.v = o.sub === 'daily' ? prog.daily[o.day] || 0 : getBest(game.key);
  delete $('a1').dataset.yank;
  layout();
  readColors();
  drawIcon($('next'), me.next);
  if (!solo) setTimeout(() => game?.me === me && showIntro(), 60);
  try {
    $('c1').focus({
      preventScroll: true,
    });
  } catch {}
}
const flySeeds = (c, b, to, n) => {
  if (reducedMotion.matches) return;
  const e = b.fx.findLast((e) => e.txt),
    p = c.getBoundingClientRect(),
    q = to.getBoundingClientRect(),
    turn = c.id === 'c2' && !isLandscape();
  let ex = (e?.x ?? b.W / 2) / b.W,
    ey = (e?.y ?? b.H / 2) / b.H;
  if (turn) {
    ex = 1 - ex;
    ey = 1 - ey;
  }
  const x = p.left + ex * p.width - 14,
    y = p.top + ey * p.height - 14,
    X = q.left + q.width / 2 - 14,
    Y = q.top + q.height / 2 - 14;
  for (let i = 0; i < Math.min(7, n); i++) {
    const s = document.createElement('canvas');
    s.className = 'fly';
    document.body.append(s);
    drawIcon(s, SEED);
    const w = (Math.random() - 0.5) * 150;
    s.animate(
      [
        {
          transform: `translate(${x}px,${y}px) scale(.4)`,
        },
        {
          transform: `translate(${(x + X) / 2 + w}px,${(y + Y) / 2 - 30}px) scale(1.5) rotate(260deg)`,
          offset: 0.5,
        },
        {
          transform: `translate(${X}px,${Y}px) scale(.6) rotate(560deg)`,
        },
      ],
      {
        duration: 520 + i * 60,
        delay: i * 45,
        easing: 'ease-in-out',
        fill: 'backwards',
      },
    ).onfinish = () => s.remove();
  }
};
const confetti = () => {
  if (reducedMotion.matches) return;
  const cs = ['#ff6b81', '#ffc04a', '#5fcf72', '#7f93ff', '#b56be0', '#ffd5c9'];
  for (let i = 0; i < 60; i++) {
    const e = document.createElement('i');
    e.className = 'cf';
    e.style.left = Math.random() * 100 + 'vw';
    e.style.background = cs[i % 6];
    document.body.append(e);
    e.animate(
      [
        {
          transform: 'translateY(0) rotate(0)',
        },
        {
          transform: `translate(${(Math.random() - 0.5) * 160}px,${innerHeight + 60}px) rotate(${Math.random() * 1400}deg)`,
        },
      ],
      {
        duration: 1700 + Math.random() * 1700,
        delay: Math.random() * 500,
        easing: 'cubic-bezier(.2,.5,.7,1)',
        fill: 'backwards',
      },
    ).onfinish = () => e.remove();
  }
};
const bounceElement = (e) => {
  e.classList.remove('pop');
  void e.offsetWidth;
  e.classList.add('pop');
};
const EMOTES = [
  [10, 1, 'ㅋㅋㅋ'],
  [4, 1, '메롱'],
  [SEED, 0, '덤벼!'],
  [2, 2, '헐!'],
  [6, 3, '살살해~'],
  [7, 0, '잘하네?'],
  [7, 1, '좋아해♥'],
  [2, 1, '화이팅!'],
  [0, 4, '졸려…'],
  [3, 6, '한 판 더?'],
  [1, 1, '뽀뽀'],
  [5, 3, '미안해'],
];
const bubbleTimers = {};
const showBubble = (el, i) => {
  const e = EMOTES[i],
    q = $(el);
  if (!e) return;
  q.innerHTML = '<canvas></canvas><span></span>';
  q.lastChild.textContent = e[2];
  q.hidden = false;
  drawIcon(q.firstChild, e[0], {
    m: e[1],
  });
  if (!reducedMotion.matches)
    q.animate(
      [
        {
          transform: 'scale(.2)',
        },
        {
          transform: 'scale(1.12)',
          offset: 0.6,
        },
        {
          transform: 'scale(1)',
        },
      ],
      {
        duration: 320,
      },
    );
  clearTimeout(bubbleTimers[el]);
  bubbleTimers[el] = setTimeout(() => (q.hidden = true), 2300);
};
$('ebox').innerHTML = EMOTES.map(
  (e, i) => `<button data-e="${i}"><canvas></canvas>${e[2]}</button>`,
).join('');
let lastEmoteAt = 0;
$('ebox').onclick = (e) => {
  const b = e.target.closest('[data-e]');
  if (!b || !game) return;
  $('ebox').hidden = true;
  if (Date.now() - lastEmoteAt < 900) return;
  lastEmoteAt = Date.now();
  const i = +b.dataset.e;
  showBubble('bub0', i);
  sfx('pop', { rate: 1.2 });
  if (game.mode === 'online') {
    game.em = [(game.em?.[0] || 0) + 1, i];
    sendState({
      e: game.em,
    });
  } else if (game.mode === 'ai' && Math.random() < 0.6) {
    const g = game;
    setTimeout(
      () => {
        if (game === g && !g.done) showBubble('bub1', (Math.random() * 6) | 0);
      },
      700 + Math.random() * 900,
    );
  }
};
for (const i of [1, 2]) {
  $('t' + i).innerHTML =
    '<button class="sp" aria-label="필살 게이지"><canvas></canvas></button><button></button><button></button><button></button>' +
    (i === 1 ? '<button class="emo">도발</button>' : '');
  $('t' + i).onclick = (e) => {
    const b = e.target.closest('button');
    if (!b || !game || game.done) return;
    if (b.className === 'emo') {
      const x = $('ebox');
      x.hidden = !x.hidden;
      if (!x.hidden)
        x.querySelectorAll('canvas').forEach((c, j) =>
          drawIcon(c, EMOTES[j][0], {
            m: EMOTES[j][1],
          }),
        );
      return;
    }
    const b0 = i === 1 ? game.me : game.op;
    if (b.classList.contains('sp')) b0.isLab ? b0.labSel ? b0.labCancel() : b0.labStart() || b0.label(b0.W / 2, b0.line + 60, '게이지가 다 차면 조합할 수 있어요') : b0.useSpecial();
    else b0.use([...b.parentNode.children].indexOf(b) - 1);
    $('c1').focus({
      preventScroll: true,
    });
  };
}
function drawItemBar(i, b) {
  const k = b.items.join() + '|' + b.mg + '|' + b.need,
    el = $('t' + i);
  if (el.dataset.k === k) return;
  el.dataset.k = k;
  const fresh = i === 1 && b.items.findIndex((t) => !(prog.seen ||= {})[t]);
  for (let j = 0; j < 3; j++) {
    const q = el.children[j + 1],
      t = b.items[j];
    if (q.dataset.t !== String(t)) {
      q.dataset.t = t;
      q.disabled = t == null;
      q.className = t == null ? '' : [0, 1, 2, 6, 7, 13, 14].includes(t) ? 'own' : t >= 10 ? 'atk give' : 'atk';
      q.innerHTML =
        t == null ? '<span>아이템</span><i></i>' : `<canvas></canvas><span>${ITEMS[t][0]}</span>`;
      if (t != null) {
        drawAnyItem(q.firstChild, t);
        bounceElement(q);
      }
    }
    const bar = q.querySelector('i');
    if (bar) bar.style.width = j === b.items.length ? (b.mg / b.need) * 100 + '%' : 0;
  }
  if (fresh !== false && fresh >= 0) {
    // 처음 얻은 아이템은 무엇인지 한 번 알려 준다
    const t = b.items[fresh],
      e = document.createElement('div');
    prog.seen[t] = 1;
    saveProg();
    e.className = 'tip2';
    e.textContent = ITEMS[t][1];
    el.children[fresh + 1].append(e);
    setTimeout(() => e.remove(), 3400);
  }
}
const shakeOpponentCard = () => {
  const e = $('opp');
  e.classList.remove('hit');
  void e.offsetWidth;
  e.classList.add('hit');
};
/** 혼자 하기가 끝났을 때 */
/** 종료 화면 아래쪽 세 칸: 가장 큰 과일, 최대 콤보, 보낸 수박씨(혼자 하기는 버틴 시간) */
function fillStats(b, solo) {
  const L = Math.max(0, b.topL),
    tiles = [
      [`<canvas></canvas>`, FRUITS[L][0] + '까지'],
      [`<b>${b.maxCombo || '-'}</b>`, '최대 콤보'],
      solo ? [`<b>${formatTime(game.t)}</b>`, '버틴 시간'] : [`<b>${b.sent}개</b>`, '보낸 수박씨'],
    ];
  $('stats').innerHTML = tiles.map(([v, k]) => `<div>${v}<span>${k}</span></div>`).join('');
  drawIcon($('stats').querySelector('canvas'), b.topL < 0 ? 0 : L, { m: 1 });
}
// 졌을 때 다시 도전하고 싶게 만드는 짧은 요령
const TIPS = [
  '큰 과일은 양쪽 구석에 모아 두면 판이 덜 막혀요.',
  '작은 과일을 큰 과일 밑에 가두지 않게 조심해요.',
  '나에게 오는 수박씨는 귤 이상을 만들어 먼저 막을 수 있어요.',
  '수박씨 옆에서 과일을 합치면 씨가 사라져요. 오래된 씨는 블루베리로 익어요.',
  '피버 게이지는 콤보로 빨리 차요. 피버 동안 공격이 1.5배예요.',
  '폭탄은 과일이 가장 높이 쌓인 곳에 떨어뜨려 보세요.',
  '떨어질 자리에 점선 동그라미가 보여요. 같은 과일 옆에 맞춰 보세요.',
  '지고 있으면 아이템이 더 빨리 생겨요. 끝까지 뒤집을 수 있어요.',
];
function showTip(on) {
  $('tip').hidden = !on;
  if (on) $('tip').textContent = '요령 · ' + TIPS[(Math.random() * TIPS.length) | 0];
}
function finishSolo(score, oldBest, newBest) {
  fillStats(game.me, true);
  const { sub, day } = game.o;
  $('eT').textContent = newBest ? '새 기록이에요!' : '게임 끝';
  $('eS').textContent =
    newBest && oldBest ? `예전 기록보다 ${score - oldBest}점 높아요` : game.me.dead ? '과일이 선을 넘었어요' : '시간이 끝났어요';
  if (sub === 'daily') $('eS').textContent = `${day.slice(5).replace('-', '월 ')}일의 도전 · ${prog.days}일 연속`;
  $('share').hidden = sub !== 'daily';
  $('share').textContent = '친구에게 자랑하기';
  $('en0').textContent = '이번 점수';
  $('en1').textContent = '최고 기록';
  $('es0').textContent = score;
  $('es1').textContent = Math.max(score, oldBest);
  drawRematch('solo');
  jingle(newBest ? 'record' : 'lose');
  showTip(!newBest);
  const g = game;
  setTimeout(() => {
    if (game !== g) return;
    $('end').hidden = false;
    if (newBest) confetti();
    drawIcon($('eC'), newBest ? 10 : 4, { m: newBest ? 1 : 3 });
    $('again').focus();
  }, 900);
}
function finishGame(w, why, final = false) {
  // w: 0 내가 이김, 1 상대가 이김, 2 무승부, 3 연결이 끊겨 무효. final이면 3판 2선승과 관계없이 경기를 끝낸다
  if (!game || game.done) return;
  if (game.co) return finishCoop('void', final ? '친구가 나갔어요' : why);
  game.done = true;
  store.set('suika-play', null); // 끝난 판은 이어 하지 않는다
  if (/줄다리기/.test(why) && w < 2) $('a1').dataset.yank = w; // 진 과일 친구가 끌려가 넘어진다
  game.me.frozen = game.me.closed = true;
  if (game.op) game.op.frozen = game.op.closed = true;
  const m = game.mode,
    n = game.names,
    score = game.me.score,
    oldBest = w === 3 ? getBest(game.key) : saveBest(game.key, score),
    newBest = w !== 3 && game.key && score > oldBest && score > 0;
  addBoard(game.me);
  $('share').hidden = $('cer').hidden = true;
  $('eC').hidden = false;
  if (m === 'solo') {
    const d = game.o.day && saveDaily(game.o.day, score);
    addGame(null);
    return game.o.day ? finishSolo(score, d, score > d) : finishSolo(score, oldBest, newBest);
  }
  if (m === 'online' && w < 3) addDuo(n[1], game.me, game.rc);
  // 3판 2선승: 아직 경기가 안 끝났으면 라운드 결과를 보여 주고 다음 라운드로
  if (w < 2) series.wins[w]++;
  if (!final && w !== 3 && Math.max(...series.wins) < 2) {
    const g = game;
    setTimeout(() => {
      if (game !== g) return;
      showRoundResult(w, why, () => {
        if (game !== g) return;
        series.n++;
        if (m !== 'online') startGame(m, { ...g.o, seed: undefined, chars: series.chars });
        else if (match.host) {
          if (findPeer(match.guest)) return hostStart();
          // 라운드 사이에 친구가 나갔으면 대기실로 돌아간다
          sendState({ pl: null });
          showScreen('wait');
          waitDraw('상대가 나갔어요. 다른 친구를 초대할 수 있어요');
        } else if (findPeer(match.to)?.presence.m !== 'host' && !match.gone) {
          leaveRoom();
          $('lState').textContent = '방이 닫혔어요';
        }
      });
    }, 700);
    return;
  }
  if (m === 'online' && match.host) sendState({ pl: null });
  w = w === 3 ? 3 : final ? w : series.wins[0] > series.wins[1] ? 0 : 1; // 경기 승자
  if (w < 2) wins[w]++;
  // w 3은 연결이 끊겨 승부를 못 낸 판: 전적에 넣지 않는다
  const together =
    m === 'online' && w < 3 ? ' · 이 친구와 ' + recordText(saveFriendResult(n[1], w)) : '',
    streak = m === 'online' && w < 3 ? streakText(addStreak(n[1], w)) : '';
  if (m !== 'local') addGame(w === 0, game.me.ch, m === 'ai' ? LEVELS.indexOf(game.o.lv) : -1);
  game.lost = w === 1;
  $('eT').textContent =
    w === 3 ? '승부를 못 냈어요' : w === 2 ? '비겼어요' : m === 'local' ? n[w] + ' 최종 승리!' : w ? '아쉽게 졌어요' : '이겼어요!';
  why = (w < 3 && !final ? `${series.wins[0]} : ${series.wins[1]} · ` : '') + why;
  $('eS').textContent =
    why +
    (wins[0] + wins[1]
      ? ` · ${wins[0]}승 ${wins[1]}패`.replace(/승 (\d+)패/, m === 'local' ? ' 대 $1' : '승 $1패')
      : '');
  if (m === 'online') $('eS').textContent = why + together + (streak && ' · ' + streak);
  const gap = Math.abs(score - (game.op ? game.op.score : game.rs));
  if (w < 2 && gap && m !== 'local') $('eS').textContent += ` · ${gap}점 차이`;
  fillStats(m === 'local' ? (w === 1 ? game.op : game.me) : game.me);
  if (newBest) $('eS').textContent += ' · 최고 점수 갱신!';
  n.forEach((x, i) => ($('en' + i).textContent = x));
  $('es0').textContent = game.me.score;
  $('es1').textContent = game.op ? game.op.score : game.rs;
  drawRematch(m);
  jingle(w === 2 || w === 3 ? 'draw' : m === 'local' || !w ? 'win' : 'lose');
  showTip(m !== 'local' && w !== 0);
  const g = game;
  setTimeout(
    () => {
      if (game !== g || !g.done) return;
      $('end').hidden = false;
      if (!w || (m === 'local' && w < 2)) confetti();
      drawIcon($('eC'), w === 1 && m !== 'local' ? SEED : 10);
      if (w < 2) {
        // 이긴 친구는 폴짝폴짝, 진 친구는 훌쩍
        $('eC').hidden = true;
        $('cer').hidden = false;
        [0, 1].forEach((i) => {
          const c = $('cer').children[i];
          c.className = i === w ? 'win' : 'lose';
          drawChar(c, series.chars[i], i === w ? 7 : 3);
        });
      }
      $('again').focus();
    },
    m === 'local' ? 700 : 900,
  );
}
$('again').onclick = () => {
  if (mini) return miniAgain();
  if (!game) return;
  const g = game;
  if (g.co) return g.net === 'online' ? askRematch() : startCoop(g.kind, g.net, { mission: g.co.mission.id });
  if (g.mode === 'online') return askRematch();
  if (g.mode === 'ai' && randCh) newSeries([(myChar = rollChar()), series.chars[1]]);
  else if (g.mode !== 'solo') newSeries(series.chars);
  startGame(g.mode, {
      ...g.o,
      seed: undefined,
      chars: undefined,
    });
};
const quitGame = () => {
  if (mini) return quitMini();
  const m = game?.mode,
    kind = game?.kind || (['chaos', 'lab'].includes(game?.o.rule) ? game.o.rule : null);
  if (m === 'online' || game?.net === 'online') leaveRoom();
  else if (kind) openMode(kind);
  else showScreen('home');
};
$('leave').onclick = quitGame;
$('quit').onclick = quitGame;

/* ---------- 조작 ---------- */
// 판 바깥 여백을 눌러도 조준되도록 판을 감싼 칸 전체에서 손가락을 받는다
for (const i of [1, 2]) {
  const area = $('a' + i),
    c = $('c' + i),
    bd = () => (i === 1 ? game?.me : game?.mode === 'local' || game?.two ? game.op : null);
  let id = null;
  const mv = (e) => {
    const b = bd();
    if (!b) return;
    const r = c.getBoundingClientRect();
    let x = Math.max(0, Math.min(1, (e.clientX - r.left) / r.width));
    if (i === 2 && !isLandscape()) x = 1 - x; // 위쪽 판은 뒤집혀 있다
    b.aim(b.steerX(x * b.W));
    if (id !== null) b.dx = b.x; // 손가락을 대고 있으면 지연 없이 바로 따라온다
  };
  area.addEventListener('pointerdown', (e) => {
    if (e.target.closest('button, #ebox, #peek, #labBox, #want') || (e.button && e.pointerType === 'mouse')) return;
    $('ebox').hidden = true;
    const b = bd();
    if (b && game.live && !game.done) {
      const r = c.getBoundingClientRect(),
        turn = i === 2 && !isLandscape();
      let X = (e.clientX - r.left) / r.width,
        Y = (e.clientY - r.top) / r.height;
      if (turn) (X = 1 - X), (Y = 1 - Y);
      if (touchPick(b, X * b.W, Y * b.H)) return e.preventDefault();
      if (game.co && !coopMine()) return e.preventDefault(); // 협동: 상대 차례
    }
    id = e.pointerId;
    try {
      area.setPointerCapture(id);
    } catch {}
    mv(e);
    e.preventDefault();
  });
  area.addEventListener('pointermove', (e) => {
    if (id === e.pointerId || (id === null && e.pointerType === 'mouse')) mv(e);
  });
  area.addEventListener('pointerup', (e) => {
    if (id !== e.pointerId) return;
    mv(e);
    id = null;
    dropNow(bd());
  });
  area.addEventListener('pointercancel', () => (id = null));
  area.addEventListener('lostpointercapture', () => (id = null));
}
/** 손을 뗐을 때: 협동 한 판은 차례를 거쳐서, 나머지는 바로 떨어뜨린다 */
function dropNow(b) {
  if (!b) return;
  const c = game.co;
  if (!c?.turn) return void b.drop();
  if (!coopMine() || game.done || !game.live) return;
  if (game.net === 'online' && c.my === 1) {
    if (b.cool <= 0) c.sent = { n: c.turn.n, a: Math.round(b.x), d: +b.x.toFixed(1) }; // 방장이 받아 줄 때까지 같은 번호로 계속 보낸다
  } else coopDrop(c.turn.who, c.turn.n, b.x);
}
const heldKeys = new Set();
addEventListener('keydown', (e) => {
  if (!game || game.done || e.target.closest?.('button')) return;
  if (/^(Arrow|Space|Key[ADSE]|Digit[1234])/.test(e.code)) {
    e.preventDefault();
    if (!e.repeat) {
      const l = game.mode === 'local';
      if (game.me.sel || game.me.labSel) return;
      if (e.code === 'Space' || e.code === 'KeyS' || (!l && e.code === 'ArrowDown')) dropNow(game.me);
      else if (l && e.code === 'ArrowDown') game.op.drop();
      else if (e.code === 'Digit4' || e.code === 'KeyE') game.me.useSpecial();
      else if (e.code[0] === 'D') game.me.use(e.code[5] - 1);
    }
    heldKeys.add(e.code);
  }
});
addEventListener('keyup', (e) => heldKeys.delete(e.code));
addEventListener('blur', () => heldKeys.clear());

/* ---------- 메뉴 ---------- */
$('mLocal').onclick = () => withTutorial(() => startLocal());
/** rule을 안 주면 고르는 화면에서 팡팡/클래식을 고른다 */
const startLocal = (rule, back = 'home') =>
  pickChar('아래쪽 친구를 골라요', '아래쪽에 앉은 사람이 골라요', (a) =>
    pickChar('위쪽 친구를 골라요', '이제 위쪽에 앉은 사람이 골라요', (b) => {
      newSeries([a, b]);
      startLocal2(rule || ruleKey);
    }, back, !rule),
    back, !rule,
  );
const startLocal2 = (rule) => {
  wins = [0, 0];
  startGame('local', {
    rule,
    names: isLandscape() ? ['왼쪽', '오른쪽'] : ['아래쪽', '위쪽'],
  });
};
let levelRule = null,
  levelBack = 'home';
const openLevels = (rule = null, back = 'home') => {
  levelRule = rule;
  levelBack = back;
  showScreen('level');
};
$('mAi').onclick = () => openLevels();
$('mSolo').onclick = () => withTutorial(() => startGame('solo', { names: ['나', '최고 기록'] }));
$('howBtn').onclick = () => {
  store.set('suika-tut', false);
  withTutorial();
};
$('vBack').onclick = () => showScreen(levelBack);
$('lvs').onclick = (e) => {
  const b = e.target.closest('[data-lv]');
  if (b) {
    wins = [0, 0];
    const v = LEVELS[b.dataset.lv];
    withTutorial(() =>
      pickChar(
        '과일 친구를 골라요',
        `상대: ${v[0]}`,
        (ch) => {
          myChar = ch;
          store.set('suika-ch', ch);
          newSeries([ch, (Math.random() * CHARS.length) | 0]);
          startGame('ai', { names: ['나', v[0]], lv: v, rule: levelRule || ruleKey });
        },
        'level',
        !levelRule,
      ),
    );
  }
};

/* ---------- 첫 화면 장식 ---------- */
let heroBoard;
const resetHero = () => {
  const w = $('hero').clientWidth || 400,
    h = $('hero').clientHeight || 260;
  heroBoard = new Board(440, (440 * h) / w, 7, {
    demo: true,
    solo: true,
    wait: 0,
  });
  // 낮은 화면에서는 위로 잘리지 않게 작은 과일로 쌓는다
  (heroBoard.H < 330
    ? [[10, 115], [7, 290], [5, 392], [4, 340], [3, 245], [2, 400], [1, 215], [0, 300]]
    : [[10, 120], [8, 300], [6, 390], [5, 235], [4, 330], [3, 40], [7, 200], [2, 280], [1, 90]]
  ).forEach(([l, x], i) => heroBoard.add(l, x, i < 3 ? heroBoard.H - RADIUS[l] : -i * 60));
  for (let i = 0; i < (reducedMotion.matches ? 240 : 50); i++) heroBoard.step(1 / 60);
};
function drawHero(dt) {
  const c = $('hero');
  if (!heroBoard || Math.abs(heroBoard.H / heroBoard.W - c.clientHeight / c.clientWidth) > 0.02)
    resetHero();
  if (!reducedMotion.matches) {
    heroBoard.wait += dt;
    if (heroBoard.wait > 1.4 && heroBoard.t < 60) {
      heroBoard.wait = 0;
      if (heroBoard.fs.every((f) => f.y - f.r > 30 || f.age < 1) && heroBoard.fs.length < 26)
        ((heroBoard.dx = 40 + Math.random() * 360),
          heroBoard.add((Math.random() * 5) | 0, heroBoard.dx, -40));
      else resetHero();
    }
    heroBoard.acc = Math.min(0.07, (heroBoard.acc || 0) + dt);
    while (heroBoard.acc >= 1 / 60) {
      heroBoard.acc -= 1 / 60;
      heroBoard.step(1 / 60);
    }
  }
  const d = Math.min(2, devicePixelRatio || 1),
    w = Math.round(c.clientWidth * d),
    h = Math.round(c.clientHeight * d);
  if (c.width !== w || c.height !== h) {
    c.width = w;
    c.height = h;
  }
  const g = c.getContext('2d'),
    k = w / heroBoard.W;
  g.setTransform(k, 0, 0, k, 0, 0);
  g.imageSmoothingQuality = 'high';
  g.drawImage(backdrop(440, Math.round(heroBoard.H), true), 0, 0, heroBoard.W, heroBoard.H);
  drawFruits(g, heroBoard);
}

/* ---------- 반복 ---------- */
let lastFrameAt = performance.now(),
  shownNext = -1;
const sidewaysPhone = matchMedia('(orientation:landscape) and (max-height:500px)');
function tickGame(dt) {
  const { me, op, mode } = game,
    now = Date.now();
  if (game.paused || (mode === 'solo' && me.labSel && !me.labSel.got.some((f) => f.gone))) return; // 혼자 하는 연구소: 고르는 동안 멈춘다
  // 세로로 돌리라는 안내가 떠 있으면 혼자 하기와 컴퓨터전은 잠시 멈춘다
  if (sidewaysPhone.matches && (mode === 'solo' || mode === 'ai')) return;
  if (mode === 'online') {
    if (holdOnline(now)) return tickOnline(now); // 상대를 기다리는 동안은 둘 다 멈춘다
    game.t = (now - game.t0) / 1000;
  } else if (!game.done) game.t += dt;
  const c = $('cnt');
  c.hidden = game.t >= 0;
  if (game.t < 0) {
    const n = String(Math.ceil(-game.t));
    if (c.textContent !== n) {
      c.textContent = n;
      bounceElement(c);
      sfx('tick');
    }
  } else if (!game.live && !game.done) {
    game.live = true;
    me.frozen = false;
    if (op) op.frozen = false;
    sfx('go');
  }
  if (game.t >= game.limit) me.frozen = true;
  const os = op ? op.score : game.rs;
  me.trail = os - me.score > 60;
  // 80점 넘게 지다가 앞서면 역전 연출
  if (mode !== 'solo' && game.live && !game.done && !me.dead) {
    const gap = me.score - os;
    game.low = Math.min(game.low ?? 0, gap);
    game.high = Math.max(game.high ?? 0, gap);
    if (gap > 0 && game.low <= -80) {
      game.low = 0;
      game.high = gap;
      me.say('역전!');
      me.flash = 0.3;
      jingle('turn');
      if (mode === 'local') op.say('역전당했어요!');
    } else if (gap < 0 && game.high >= 80) {
      game.high = 0;
      game.low = gap;
      if (mode === 'local') {
        op.say('역전!');
        jingle('turn');
      } else me.say('역전당했어요!');
    }
  }
  if (op) op.trail = me.score - op.score > 60;
  const mv = (b, l, r) => {
    const d = (heldKeys.has(r) ? 1 : 0) - (heldKeys.has(l) ? 1 : 0);
    if (d) b.aim(b.x + (b.flip > 0 ? -d : d) * dt * 330);
  };
  mv(me, 'KeyA', 'KeyD');
  mv(mode === 'local' ? op : me, 'ArrowLeft', 'ArrowRight');
  if (mode === 'ai' && game.live && !game.done) {
    const v = game.o.lv;
    game.ai -= dt;
    if (game.ai <= 0) {
      const st = AI_STYLE[op.ch] || { gap: 1, noise: 1 },
        it = aiPickItem(op, me, v[5] > 0);
      if (it >= 0) op.items[it] >= 10 ? aiUseSkill(op, me, it) : op.use(it);
      if (op.isLab) aiLab(op);
      if (aiWantsSpecial(op, me, v[5] > 0)) op.useSpecial();
      // 안개와 거꾸로는 사람처럼 컴퓨터도 헷갈리게 한다
      const hard = (op.fog > 0 ? 3 : 1) * (op.flip > 0 ? 2 : 1);
      op.aim(aiAim(op, v, st.noise * hard, hard > 1 ? 40 : 0));
      op.drop();
      game.ai = v[3] * st.gap * (0.8 + Math.random() * 0.4) * (op.ice > 0 ? 1.6 : 1) * (v[5] && boardFill(op) > 0.8 ? 1.25 : 1);
    }
  }
  me.clock = game.t; // 카오스 환경은 모두가 같은 경기 시계를 본다
  if (op) op.clock = game.t;
  game.acc = Math.min(0.07, game.acc + dt);
  while (game.acc >= 1 / 60) {
    game.acc -= 1 / 60;
    if (!game.done || me.fx.length) me.step(1 / 60);
    if (op && (!game.done || op.fx.length)) op.step(1 / 60);
  }
  me.alpha = game.acc * 60;
  if (op) op.alpha = game.acc * 60;
  if (mode === 'online') tickOnline(now);
  else if (mode === 'solo') {
    if ((me.dead || game.t >= game.limit) && !game.done) finishGame(1, '');
  } else if (!game.done) {
    const tug = tugNow();
    if (Math.abs(tug) >= 1) finishGame(tug > 0 ? 0 : 1, '줄다리기로 끝까지 끌어왔어요(400점 차이)');
    else if (me.dead || op.dead)
      finishGame(me.dead && op.dead ? 2 : me.dead ? 1 : 0, '과일이 선을 넘었어요');
    else if (game.t >= LIMIT)
      finishGame(me.score === op.score ? 2 : me.score > op.score ? 0 : 1, '시간이 끝났어요');
  }
}
/** 게임 중 연결 상태: 초록 직접, 주황 중계, 빨강 끊김 */
function drawNetStatus() {
  const s = game.done || (game.party && match.host) ? 'direct' : peerLink.status(match.host ? match.guest : match.to),
    dot = $('net'),
    msg = $('netMsg'),
    offline = navigator.onLine === false,
    ms = peerLink.rtt.get(match.host ? match.guest : match.to);
  dot.hidden = false;
  // 지연이 크면 상대 이름 옆에 숫자를 보여 준다
  const lag = ms > 250 && s !== 'lost' ? ms + 'ms' : '';
  if (dot.dataset.ms !== lag) dot.dataset.ms = lag;
  if (dot.className !== s) {
    dot.className = s;
    dot.setAttribute('aria-label', { direct: '직접 연결됨', relay: '중계로 연결됨', lost: '연결 끊김' }[s]);
  }
  const lost = !game.done && (offline || match.gone),
    soon = !lost && !game.done && game.live && game.holdTo > Date.now();
  msg.hidden = !lost && !soon;
  if (soon) {
    const n = Math.ceil((game.holdTo - Date.now()) / 1000);
    if (msg.dataset.k !== 's' + n) {
      msg.dataset.k = 's' + n;
      msg.innerHTML = `<b>${n}</b><span>곧 이어서 시작해요</span>`;
      sfx('tick');
    }
  }
  if (lost) {
    const left = Math.max(0, Math.ceil(((game.party ? GRACE : GRACE_GAME) - (Date.now() - (match.gone || Date.now()))) / 1000)),
      t = offline ? '인터넷이 끊겼어요' : game.party ? '방장과 연결이 끊겼어요' : '상대를 기다리고 있어요',
      k = t + left;
    if (msg.dataset.k !== k) {
      msg.dataset.k = k;
      msg.innerHTML = '<b></b><span></span>';
      msg.firstChild.textContent = t;
      msg.lastChild.textContent = game.party
        ? `다시 연결하는 중이에요 · ${left}초 안에 안 되면 무효가 돼요`
        : `게임을 멈춰 뒀어요. 돌아오면 이어서 해요 · ${left}초 뒤에는 무효가 돼요`;
    }
  }
}
let lastSecond = 0;
const countUp = (i, v) => {
  const e = $(i),
    n = +e.dataset.v || 0;
  if (v < n || !v) e.dataset.v = e.textContent = v;
  else if (v > n) {
    const q = n + Math.ceil((v - n) * 0.18);
    if (n === (+e.dataset.p || 0) || v !== +e.dataset.g) {
      bounceElement(e);
      e.dataset.g = v;
    }
    e.dataset.v = e.dataset.p = e.textContent = q;
  }
};
const setText = (i, v) => {
  v = String(v);
  if ($(i).textContent !== v) $(i).textContent = v;
};
function onFrame(now) {
  const dt = Math.max(0, Math.min(0.07, (now - lastFrameAt) / 1000));
  lastFrameAt = now;
  if (game?.live && !game.done && dt > 0) {
    perf.avg += (dt * 1000 - perf.avg) * 0.02;
    if (!perf.low && perf.avg > 28) {
      perf.low = true; // 초당 35프레임 아래로 꾸준히 떨어지면 절전 모드
      layout();
    }
  }
  if (view === 'home') drawHero(dt);
  else if (mini) miniFrame(dt);
  else if (game?.co) {
    tickCoop(dt);
    if (game?.co) drawCoop(dt), drawPickBar();
  } else if (game) {
    tickGame(dt);
    if (!game) return void requestAnimationFrame(onFrame);
    const { me, op, mode } = game,
      untimed = !isFinite(game.limit),
      left = untimed ? 999 : game.limit - Math.max(0, game.t);
    setText('time', formatTime(untimed ? Math.max(0, game.t) : left));
    $('time').classList.toggle('hot', left <= 20);
    const sec = Math.ceil(left);
    if (sec !== lastSecond) {
      lastSecond = sec;
      if (sec <= 10 && sec > 0 && !game.done) {
        bounceElement($('time'));
        sfx('tick', { rate: 1.5, vary: false });
      }
    }
    const two = mode === 'local';
    drawItemBar(1, me);
    if (two) drawItemBar(2, op);
    drawSpecial(1, me);
    if (two) drawSpecial(2, op);
    drawFaces();
    drawTug(dt);
    drawPickBar();
    if (me.isLab) drawLabBox();
    drawBoard($('c1'), (game.party && spectate(dt)) || me, two && game.names[0]);
    if (two) {
      drawBoard($('c2'), op, game.names[1]);
      $('c2').style.transform = isLandscape() ? '' : 'rotate(180deg)';
    } else {
      countUp('s0', me.score);
      if (mode !== 'solo') countUp('s1', op ? op.score : game.rs);
      if (op) $('opp').classList.toggle('fv', op.fever > 0);
      const fg = $('fg');
      fg.classList.toggle('on', me.fever > 0);
      fg.firstChild.style.width = (me.fever > 0 ? (me.fever / 8) * 100 : me.gauge) + '%';
      const nx = me.blind > 0 ? -1 : me.next;
      if (shownNext !== nx) {
        shownNext = nx;
        if (nx < 0) {
          const c = $('next'), g = c.getContext('2d');
          g.clearRect(0, 0, c.width, c.height);
          g.fillStyle = '#4d5bd6';
          g.font = `400 ${c.width * 0.6}px Jua, sans-serif`;
          g.textAlign = 'center';
          g.textBaseline = 'middle';
          g.fillText('?', c.width / 2, c.height / 2 + 2);
        } else drawIcon($('next'), shownNext);
        bounceElement($('next'));
      }
      drawPeek();
      if (mode === 'online') drawNetStatus();
      if (op) drawMiniBoard(op.fs, op.W, op.H, op.line);
      else if (game.party) drawRivals(dt);
      else if (mode === 'online') {
        glideRemote(game.remote, dt);
        drawMiniBoard(game.remote, 360, 520, 86);
      }
    }
  }
  requestAnimationFrame(onFrame);
}
setInterval(() => {
  if (document.hidden && game?.net === 'online') tickCoop(0);
  if (document.hidden && game?.mode === 'online') {
    if (!holdOnline(Date.now())) game.t = (Date.now() - game.t0) / 1000;
    tickOnline(Date.now());
  }
}, 500);
drawRecords();
drawQuick();
document.documentElement.dataset.season = themeNow();
readColors();
drawScene();
drawRejoin();
if (prog.skin) applySkin(prog.skin);
drawSteps($('homeSteps'));
// 첫 화면 과일 친구 소개와 로비의 과일 친구 고르기
$('homeChars').innerHTML = CHARS.map((c, i) => `<div class="ch" style="--c:${c.c}"><canvas></canvas><b>${c.name}</b><em>${c.sp}</em><small>${c.desc}</small></div>`).join('');
$('homeChars').querySelectorAll('canvas').forEach((cv, i) => drawChar(cv, i, 1));
function drawPicker() {
  for (const id of ['myCh', 'wCh']) {
    $(id).innerHTML = CHARS.map((c, i) => `<button data-c="${i}" aria-pressed="${i === myChar}" style="--c:${c.c}"><canvas></canvas>${c.name}</button>`).join('');
    $(id).querySelectorAll('canvas').forEach((cv, i) => drawChar(cv, i, i === myChar ? 1 : 0));
  }
}
drawPicker();
setRandom(randCh);
$('myCh').onclick = $('wCh').onclick = (e) => {
  const b = e.target.closest('[data-c]');
  if (!b) return;
  setChar(+b.dataset.c);
  sfx('click');
};
for (const c of document.querySelectorAll('#home canvas[data-f]')) drawIcon(c, +c.dataset.f);
for (const c of document.querySelectorAll('canvas[data-i]')) drawAnyItem(c, +c.dataset.i);
drawChip();
setRule(ruleKey);
match.gm = ruleKey === 'classic' ? 'suika' : 'pang';
requestAnimationFrame(onFrame);
const q = new URLSearchParams(location.search).get('room');
// 하던 판이 있으면 단추를 누르지 않아도 바로 이어 한다(초대 링크로 다시 열어도 같다)
const back = lastRoom(),
  resuming = !!back && !!lastPlay(back.code) && (!q || q.toUpperCase() === back.code);
if (resuming) {
  try {
    history.replaceState(null, '', location.pathname);
  } catch {}
  setTimeout(() => $('rejoin').onclick());
}
if (new URLSearchParams(location.search).has('daily') && !q) {
  try {
    history.replaceState(null, '', location.pathname);
  } catch {}
  withTutorial(startDaily);
}
if (q && !resuming) {
  try {
    history.replaceState(null, '', location.pathname);
  } catch {}
  showScreen('lobby');
  lobbyDraw();
  $('code').value = q.slice(0, 6);
  enter(q);
  withTutorial(); // 링크로 처음 온 친구에게도 놀이 방법을 보여 준다(연결은 그동안 계속된다)
}

/* 홈 화면에 추가하면 앱처럼 열리고, 인터넷이 없어도 혼자 하기와 컴퓨터전은 된다 */
if ('serviceWorker' in navigator && isSecureContext) {
  // 홈 화면 앱은 껐다 켜도 예전 화면이 그대로 이어지므로, 다시 볼 때마다 새 버전을 확인한다
  let had = !!navigator.serviceWorker.controller,
    fresh = false;
  const swap = () => fresh && view === 'home' && location.reload(); // 게임 중에는 기다렸다가 첫 화면에서 바꾼다
  navigator.serviceWorker.addEventListener('controllerchange', () => {
    if (had) fresh = true;
    had = true;
    swap();
  });
  navigator.serviceWorker
    .register('sw.js', { updateViaCache: 'none' })
    .then((r) => {
      const check = () => !document.hidden && r.update().catch(() => {});
      addEventListener('visibilitychange', () => {
        check();
        setTimeout(check, 4000); // 다시 켠 직후에는 인터넷이 아직 안 붙어 있을 수 있다
      });
      setInterval(check, 600000);
      setInterval(swap, 1500);
    })
    .catch(() => {});
}

window.gameReady = true;
