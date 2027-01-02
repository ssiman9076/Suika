/**
 * 게임 흐름: 화면 전환, 시작과 끝, 조작, 아이템 버튼, 도발, 매 프레임 반복
 */
/* ---------- 화면 ---------- */
let view = 'home',
  game = null,
  /** 첫 화면에 안 보이는 그림 그리기. 첫 화면이 뜬 다음 하나씩 하고, 다른 화면으로 가면 바로 다 한다 */
  laterJobs = [];
const doLater = (all) => {
  do laterJobs.shift()?.();
  while (all && laterJobs.length);
  if (laterJobs.length) setTimeout(doLater, 30);
};
const showScreen = (v) => {
  if (v !== 'home') doLater(true);
  const was = view;
  view = v;
  for (const e of document.querySelectorAll('main')) e.hidden = e.id !== v;
  document.querySelector('.gift')?.remove();
  document.querySelector('.palbox')?.remove(); // 대기실에서 기록을 보는 사이 경기가 시작되면 판을 가렸다
  if (v === 'game' || v === 'mplay') {
    startMark(was);
    if (was !== 'game' && was !== 'mplay') irisIn();
  } else if (was !== v) document.body.classList.add('moved');
  $('roundBox').hidden = $('intro').hidden = true;
  $('end').hidden = $('peek').hidden = $('pickBar').hidden = $('labBox').hidden = $('festBar').hidden = $('want').hidden = $('fv1').hidden = $('fv2').hidden = true;
  document.querySelector('.clap')?.remove();
  $('c1').style.rotate = ''; // 흔들배 축제에서 기울어진 판
  document.querySelector('.found')?.remove();
  if (v !== 'game' && v !== 'mplay') match.again = false;
  scrollTo(0, 0);
  if (v !== 'game') game = null;
  if (v !== 'mplay') mini = null;
  if (v === 'home') match.gm = ruleKey === 'classic' ? 'suika' : 'pang';
  document.documentElement.dataset.season = themeNow();
  drawScene();
  if (v === 'home') drawRecords(), drawQuick(), drawRejoin(), drawChip(), drawFestBtn();
  document.body.classList.toggle('playing', v === 'game' || v === 'mplay');
  if (v === 'game' || v === 'mplay') drawIcon($('turn').firstChild, 10);
  for (const c of $(v).querySelectorAll('canvas[data-f]')) drawIcon(c, +c.dataset.f);
  afterScreen(v);
  learnScreen(v);
};
const formatTime = (s) => {
  s = Math.max(0, Math.ceil(s));
  return ((s / 60) | 0) + ':' + String(s % 60).padStart(2, '0');
};
const isLandscape = () => innerWidth > innerHeight;
/** 줄다리기를 하는 판은 위에 밧줄과 과일 친구가 설 자리를 언제나 남긴다. 한 폰으로 둘이 할 때는 자리가 없어 판 안쪽에 그린다 */
const ROPE_ROOM = 34;
const ropeRoom = () => (game.o?.sub === 'fest' ? ROPE_ROOM : tugOn() && game.mode !== 'local' && !game.two ? ROPE_ROOM : 0);
/** 판 위에 빈자리가 있으면 두 과일 친구가 판 위에 올라앉아 구경한다. 줄다리기를 할 때는 밧줄을 당긴다 */
function placePerch(area, w, h) {
  game.ropeStep = w * 0.17;
  const slack = area.clientHeight - h,
    one = game.mode !== 'local' && !game.two,
    // 남는 자리는 위쪽에 더 준다. 아래에는 나무 받침만 있으면 된다
    gap = one ? Math.max(slack / 2, Math.min(slack - (slack > 56 ? 14 : 7), 60)) : slack / 2,
    side = (area.clientWidth - w) / 2,
    size = Math.min(76, gap + 8),
    on = one && gap >= (ropeRoom() || 48);
  area.style.setProperty('--up', gap + 'px');
  $('c1').style.translate = `0 ${gap - slack / 2}px`;
  $('a1').classList.toggle('perched', on);
  $('game').classList.toggle('pch', on); // 판 위에 친구가 앉아 있으면 막대의 얼굴은 빼고 이름을 넓게
  $('a1').classList.toggle('tugging', tugOn());
  // 판을 받치는 나무 받침
  const base = $('base');
  base.hidden = slack - gap < 22;
  base.style.cssText = `left:${side - 9}px;width:${w + 18}px;top:${gap + h + 7}px`;
  const rope = $('rope').style;
  rope.left = side + w * 0.2 + 'px';
  rope.width = w * 0.6 + 'px';
  rope.top = gap - size * 0.38 + 'px';
  $('rope').classList.toggle('tiny', gap < 46); // 자리가 좁으면 깃발 대신 점수 차이를 밧줄 가운데에 적는다
  $('rope').style.setProperty('--goal', w * 0.17 + 'px');
  for (const i of [0, 1]) {
    const c = $('pe' + i);
    c.hidden = !on || (i === 1 && ((game.mode === 'solo' && !game.dare) || !!game.party));
    c.style.width = c.style.height = size + 'px';
    c.style.top = gap - size * 0.86 + 'px';
    // 줄다리기를 할 때는 가운데 쪽에 서서 밧줄을 잡는다
    c.style[i ? 'right' : 'left'] = side + (tugOn() ? w * 0.24 - size / 2 : 10) + 'px';
    if (faces[i]) faces[i].key = null;
  }
}
/** 판 위에 앉는 친구의 그림판을 새로 만든다. 사파리 계열은 숨겼다가 바로 다시 보인 그림판에 예전 친구가 겹쳐 남는다 */
function freshPerch() {
  for (const i of [0, 1]) {
    const old = $('pe' + i),
      c = old.cloneNode(false);
    c.hidden = true;
    c.className = 'perch';
    old.replaceWith(c);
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
  // 상대가 한 명이고 판이 따로 있을 때만 위쪽 막대를 두 줄 높이로 써서 상대 판을 크게 보여 준다
  G.toggle('netty', game.mode === 'online' || game.net === 'online');
  G.toggle('duel', !two && game.mode !== 'solo' && !game.party && !game.co?.turn);
  document.body.classList.toggle('two', two && !game.co); // 마주 앉아 하는 협동은 가로로 들면 판이 손톱만 해져서, 혼자 할 때처럼 세로로 돌려 달라고 한다
  for (const [i, b] of [
    [1, game.me],
    [2, two && game.op],
  ]) {
    if (!b) continue;
    const e = $('a' + i),
      k = Math.min((e.clientWidth - 14) / b.W, (e.clientHeight - 14 - (i === 1 ? Math.max(0, ropeRoom() - 7) : 0)) / b.H);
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
      fair: solo, // 아이템 운까지 씨앗으로 정한다. 그래야 도전장을 받은 친구와 조건이 같다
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
  if (o.fest) me.setupFest(o.fest);
  me.gold = mode !== 'local' && me.ch >= 0 && masterHas(me.ch, 'fx'); // 보이는 것만 다르다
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
    seed,
    dare: o.dare || null, // 도전장(js/dare.js)
    line: solo ? [] : null, // 점수 흐름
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
  $('net').hidden = $('netMsg').hidden = $('netBox').hidden = true;
  wearBond();
  me.onMelon = () => {
    if (OPT.fx) confetti();
    react(0, 7, 3000);
    if (solo) jingle('record');
  };
  me.onSpecial = (c) => {
    count('special');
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
  me.onCounter = () => {
    count('counter');
    react(0, 1, 1200);
  };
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
  // 결과 화면에 쓰려고 내가 보낸 공격과 필살기를 센다(3~4명 대전은 setupParty가 새로 이으므로 그 뒤에 감싼다)
  {
    const atk = me.onAtk,
      sp = me.onSpecial;
    me.onAtk = (n) => {
      count('attack');
      count('seeds', n);
      atk?.(n);
    };
    if (game.party) me.onSpecial = (c) => (count('special'), sp?.(c));
  }
  for (const b of [me, op]) {
    if (!b) continue;
    if (lab) (b.onDiscover = (r) => (b === me || mode === 'local') && (sfx('dna', { vary: false }), onDiscover(b, r))), b === me || (b.lab = 0);
    // 팡팡 규칙은 첫 라운드부터 바로 배달해 볼 수 있게 하나씩 주고 시작한다
    if (b.skills) b.items = [10];
  }
  if (o.sub === 'league') rivalTwist(me, op, o.lg);
  if (op && me.skills) for (const [p, q] of [[me, op], [op, me]]) p.onTx = (tx) => (sendSound(p, tx), p.handleAck(q.handleTx(tx)));
  else if (me.skills) me.onTx = (tx) => sendSound(me, tx); // 온라인은 online.js가 보낸다. 여기서는 소리만
  if (me.env) me.onEnv = (k) => k && (sfx('round'), k === 'volcano' && sfx('bomb', { vol: 0.5 }));
  $('rivals').hidden = !game.party;
  $('watch').hidden = $('ranks').hidden = true;
  document.querySelector('#sheet .sc').hidden = false;
  // 이름과 이긴 라운드 수. 이름이 길어도 라운드 수는 잘리지 않게 따로 둔다
  [0, 1].forEach((i) => {
    const e = $('gn' + i);
    e.textContent = o.names[i];
    e.parentNode.querySelector('i').textContent = solo || game.party ? '' : dots(series.wins[i]);
  });
  $('rnd').hidden = solo || !!game.party; // 2선승으로 겨룰 때만 지금 몇 라운드인지
  $('rnd').textContent = `${series.n}라운드`;
  faces.forEach((f) => (f.key = null, f.until = 0));
  for (const i of [1, 2]) $('t' + i).querySelector('.sp').dataset.k = '';
  if (mode === 'solo') $('s1').textContent = $('s1').dataset.v = o.sub === 'daily' ? prog.daily[o.day] || 0 : getBest(game.key);
  delete $('a1').dataset.yank;
  freshPerch();
  layout();
  readColors();
  drawIcon($('next'), me.next);
  if (!solo) setTimeout(() => game?.me === me && !game.resumed && showIntro(), 60); // 이어 하는 판은 소개 없이 바로 보여 준다
  try {
    $('c1').focus({
      preventScroll: true,
    });
  } catch {}
}
/** 배달·낚시·맞바꾸기를 보낼 때. 되돌릴 때(c)는 소리를 내지 않는다 */
const sendSound = (b, tx) => b.snd && !tx.c && sfx(tx.k === 'd' ? 'deliver' : 'attack', { vol: tx.k === 'd' ? 1 : 0.7 });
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
  // 단짝 4단계부터(js/bond.js). 번호로 주고받으므로 늘 맨 뒤에 둔다
  [27, 1, '우리 최고!'],
  [30, 1, '찰떡궁합'],
];
const BOND_EMOTE = 12;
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
  (e, i) => `<button data-e="${i}"${i >= BOND_EMOTE ? ' class="bd"' : ''}><canvas></canvas>${e[2]}</button>`,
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
  if (game.o.sub === 'time' || game.dare?.m === 'time') questAdd('time');
  fillStats(game.me, true);
  const { sub, day } = game.o;
  $('eT').textContent = newBest ? '새 기록이에요!' : '게임 끝';
  $('eS').textContent =
    newBest && oldBest ? `예전 기록보다 ${score - oldBest}점 높아요` : game.me.dead ? '과일이 선을 넘었어요' : '시간이 끝났어요';
  $('eGap').hidden = true;
  if (sub === 'daily') $('eS').textContent = `${day.slice(5).replace('-', '월 ')}일의 도전 · ${prog.days}일 연속`;
  $('en0').textContent = '이번 점수';
  $('en1').textContent = '최고 기록';
  $('es0').textContent = score;
  $('es1').textContent = Math.max(score, oldBest);
  const r = game.dare ? endDare(score) : null, // 도전장: 0 이김, 1 짐, 2 비김
    good = r === null ? newBest : !r;
  drawRematch('solo');
  if (sub === 'fest') endFest(score, oldBest);
  if (game.dare) $('again').textContent = '다시 도전하기';
  $('share').hidden = !canDare(game);
  $('share').textContent = r === null ? '친구에게 도전장 보내기' : r ? '내 점수도 보내기' : '답장 보내기';
  jingle(r === 0 ? 'win' : newBest ? 'record' : r === 2 ? 'draw' : 'lose');
  showTip(!good && sub !== 'fest');
  const g = game;
  popAway(g.me, () => {
    $('end').hidden = false;
    REPLAY.show();
    rollUp($('es0'), score);
    if (good || newBest) confetti();
    if (sub !== 'fest') drawIcon($('eC'), good ? 10 : 4, { m: good ? 1 : 3 });
    if (r === 0 || r === 1) {
      $('eC').hidden = true;
      $('cer').hidden = false;
      [myChar, g.dare.c].forEach((c, i) => {
        const e = $('cer').children[i];
        e.className = i === r ? 'win' : 'lose';
        drawChar(e, c, i === r ? 7 : 3);
      });
      posePair([myChar, g.dare.c], r ? ['sob', 'joy'] : ['joy', 'sob']);
    }
    $('again').focus();
  });
}
/** 결과 창이 덮기 전에 이긴 과일과 진 과일의 몸짓을 잠깐 보여 준다. 판을 누르면 바로 넘어간다 */
function endScene(text, kind, ms, then) {
  let done = false;
  const e = text ? document.createElement('div') : null,
    go = () => {
      if (done) return;
      done = true;
      e?.remove();
      removeEventListener('pointerdown', tap, true);
      then();
    },
    at = performance.now(),
    tap = () => performance.now() - at > 600 && go();
  if (e) {
    e.className = 'endmark ' + kind;
    e.innerHTML = '<b></b>';
    e.firstChild.textContent = text;
    document.body.append(e);
  }
  addEventListener('pointerdown', tap, true);
  setTimeout(go, ms);
}
/** 지금까지 얼마나 겨뤘는지: 나간 것을 승패로 칠지 정하는 데 쓴다(js/outcome.js) */
const playedNow = () => {
  const g = game;
  return { rounds: g.party ? 0 : series.n - 1 + (g.mid ? 1 : 0), t: g.t, merges: g.me.merges, points: g.me.score + (g.party ? g.party.reduce((a, o) => a + (o.s | 0), 0) : g.rs | 0) };
};
/** 라운드 하나가 끝났다. w: 0 내가 이김, 1 상대가 이김, 2 무승부, 3 연결이 끊겨 승부를 못 냄. left면 상대가 스스로 나가서 경기가 끝난 것 */
function finishGame(w, why, left = false) {
  if (!game) return;
  if (game.done) return void (left && game.mid && !game.co && finishMatch(whenTheyLeft(playedNow()), why)); // 라운드 사이에 나갔다
  if (game.co) return finishCoop('void', left ? '친구가 나갔어요' : why);
  const leftAs = left && whenTheyLeft(playedNow());
  game.done = true;
  store.set('suika-play', null); // 끝난 판은 이어 하지 않는다
  if (game.mode === 'solo' || game.mode === 'ai') dropSolo(game.o, game.seed);
  if (/줄다리기/.test(why) && w < 2) $('a1').dataset.yank = w; // 진 과일 친구가 끌려가 넘어진다
  game.me.frozen = game.me.closed = true;
  if (game.op) game.op.frozen = game.op.closed = true;
  if (game.mode !== 'solo' && w < 2) {
    // 이긴 판은 폴짝폴짝, 진 판은 하나씩 시무룩
    game.me[w ? 'lost' : 'won'] = true;
    if (game.op) game.op[w ? 'won' : 'lost'] = true;
  }
  if (mark?.flow?.at(-1)?.g === game) mark.flow.at(-1).w = w < 3 ? w : 2; // 경기 흐름에 이긴 쪽을 표시한다
  const m = game.mode,
    n = game.names,
    score = game.me.score,
    oldBest = w === 3 ? getBest(game.key) : saveBest(game.key, score),
    newBest = w !== 3 && game.key && score > oldBest && score > 0;
  addBoard(game.me);
  addRound(game.me);
  $('share').hidden = $('cer').hidden = true;
  $('eC').hidden = false;
  if (m === 'solo') {
    const d = game.o.day && saveDaily(game.o.day, score);
    addGame(OUT.DONE);
    return game.o.day ? finishSolo(score, d, score > d) : finishSolo(score, oldBest, newBest);
  }
  if (m === 'online' && w < 3 && leftAs !== OUT.ABORTED && !match.quick) addDuo(foeNow(), game.me, game.rc);
  // 3판 2선승: 아직 경기가 안 끝났으면 라운드 결과를 보여 주고 다음 라운드로
  if (w < 2 && !left) series.wins[w]++;
  if (!left && w !== 3 && Math.max(...series.wins) < 2) {
    const g = game;
    if (m === 'online') g.mid = true; // 라운드 사이: 경기가 아직 안 끝났다
    if (m === 'ai') saveSolo(true, true);
    const over = () => game !== g || (m === 'online' && !g.mid); // 그사이에 상대가 나가서 경기가 끝났을 수 있다
    setTimeout(() => {
      if (over()) return;
      showRoundResult(w, why, () => {
        if (over()) return;
        series.n++;
        if (m !== 'online') startGame(m, { ...g.o, seed: undefined, chars: series.chars });
        else if (match.host) {
          if (findPeer(match.guest)) return hostStart();
          // 기다려도 안 돌아왔다
          sendState({ pl: null });
          showScreen('wait');
          waitDraw('상대가 나갔어요. 다른 친구를 초대할 수 있어요');
        } else if (findPeer(match.to)?.presence.m !== 'host' && !match.gone) {
          leaveRoom();
          $('lState').textContent = '방이 닫혔어요';
        }
        // 친구가 라운드 사이에 새로고침했으면 돌아올 때까지(20초) 기다린다
      }, () => m === 'online' && match.host && match.guest && !!match.lostAt[match.guest]);
    }, 1300);
    return;
  }
  const k = w === 3 ? OUT.DISCONNECTED : leftAs || (series.wins[0] === series.wins[1] ? OUT.DRAW : series.wins[0] > series.wins[1] ? OUT.WIN : OUT.LOSS);
  finishMatch(k, why, newBest);
}
/** 경기가 끝났다: kind(js/outcome.js의 OUT)대로 기록을 남기고 결과 화면을 띄운다 */
function finishMatch(kind, why, newBest = false) {
  const g = game,
    m = g.mode,
    n = g.names,
    R = OUTCOME[kind],
    w = kind === OUT.WIN || kind === OUT.FORFEIT_WIN ? 0 : kind === OUT.LOSS ? 1 : kind === OUT.DRAW ? 2 : 3, // 화면에 쓸 이긴 쪽
    score = g.me.score,
    gone = kind === OUT.FORFEIT_WIN || kind === OUT.ABORTED, // 상대가 나갔다
    walkover = kind === OUT.FORFEIT_WIN, // 상대가 나가서 이긴 것은 실력으로 이긴 것과 다르게 보여 준다
    pal = m === 'online' && !match.quick && R.pal !== null;
  g.mid = false;
  $('roundBox').hidden = true;
  $('share').hidden = $('cer').hidden = true;
  $('eC').hidden = false;
  if (m === 'online' && match.host) sendState({ pl: null });
  if (w < 2) wins[w]++;
  const was = pal ? bondLvNow() : 0,
    together = pal ? `${n[1]}님과 ${recordText(saveFriendResult(foeNow(), R.pal, gone))}` : '',
    streak = pal ? streakText(addStreak(foeNow(), R.pal)) : '';
  if (pal) storyDuel(R.pal, gone), bondNews(foeNow(), was, friendOf(foeNow()));
  if (m !== 'local') addGame(kind, g.me.ch, m === 'ai' ? LEVELS.indexOf(g.o.lv) : -1);
  g.lost = w === 1;
  $('eT').textContent =
    gone ? '상대가 나가서 끝났어요' : w === 3 ? '승부를 못 냈어요' : w === 2 ? '비겼어요' : m === 'local' ? n[w] + ' 최종 승리!' : w ? '아쉽게 졌어요' : '이겼어요!';
  why = (w < 3 && !gone ? `${series.wins[0]} : ${series.wins[1]} · ` : '') + why;
  $('eS').textContent =
    why +
    (wins[0] + wins[1]
      ? ` · ${wins[0]}승 ${wins[1]}패`.replace(/승 (\d+)패/, m === 'local' ? ' 대 $1' : '승 $1패')
      : '');
  if (m === 'online') $('eS').textContent = why + (walkover ? ' · 부전승' : w === 3 ? ' · 전적에 넣지 않았어요' : '');
  $('eRec').hidden = !together;
  $('eRec').textContent = together + (streak && ' · ' + streak);
  const gap = Math.abs(score - (game.op ? game.op.score : game.rs));
  $('eGap').hidden = !(w < 2 && gap);
  $('eGap').textContent = `${series.n > 1 ? '마지막 라운드 ' : ''}${gap.toLocaleString()}점 차이`;
  fillStats(m === 'local' ? (w === 1 ? game.op : game.me) : game.me);
  if (newBest) $('eS').textContent += ' · 최고 점수 갱신!';
  $('eS').textContent = $('eS').textContent.replaceAll(' · ', '\u00a0· '); // 줄이 바뀔 때 가운뎃점이 앞에 오지 않게
  n.forEach((x, i) => ($('en' + i).textContent = x));
  $('es0').textContent = game.me.score;
  $('es1').textContent = game.op ? game.op.score : game.rs;
  drawRematch(m);
  if (game.o.sub === 'league') {
    endRival(w);
    $('again').textContent = w ? '다시 도전하기' : game.o.lg < RIVALS.length - 1 ? '다음 상대 만나기' : '한 번 더 겨루기';
  }
  jingle(w === 2 || w === 3 || walkover ? 'draw' : m === 'local' || !w ? 'win' : 'lose');
  showTip(m !== 'local' && w !== 0);
  const show = w < 2 && !walkover && m !== 'local';
  endScene(
    show && (w ? '아쉬워요' : '승리!'), w ? 'lose' : 'win', show ? 2000 : m === 'local' ? 1200 : 900,
    () => {
      if (game !== g || !g.done) return;
      $('end').hidden = false;
      REPLAY.show(w);
      rollUp($('es0'), game.me.score);
      rollUp($('es1'), game.op ? game.op.score : game.rs);
      if ((!w && !walkover) || (m === 'local' && w < 2)) confetti();
      drawIcon($('eC'), w === 1 && m !== 'local' ? SEED : 10);
      if (w < 2) {
        // 이긴 친구는 폴짝폴짝, 진 친구는 훌쩍
        $('eC').hidden = true;
        $('cer').hidden = false;
        [0, 1].forEach((i) => {
          const c = $('cer').children[i];
          c.className = i === w ? 'win' : 'lose';
          drawChar(c, series.chars[i], walkover ? (i ? 4 : 0) : i === w ? 7 : 3);
          if (walkover) c.className = i ? 'gone' : 'stay';
        });
        posePair(series.chars, walkover ? [] : w ? ['sob', 'joy'] : [m !== 'local' && masterHas(series.chars[0], 'pose') ? 'ace' : 'joy', 'sob']);
        if (m !== 'local') wearTint($('cer').children[0], series.chars[0]);
      }
      $('again').focus();
    },
  );
}
$('again').onclick = () => {
  if (mini) return miniAgain();
  if (!game) return;
  const g = game;
  if (g.co) return g.net === 'online' ? askRematch() : startCoop(g.kind, g.net, { mission: g.co.mission.id, level: g.co.level });
  if (g.mode === 'online') return $('again').dataset.next ? nextFoe() : askRematch();
  if (g.o.sub === 'league') return rivalAgain();
  if (g.mode === 'ai' && randCh) newSeries([(myChar = rollChar()), series.chars[1]]);
  else if (g.mode !== 'solo') newSeries(series.chars);
  if (g.o.sub === 'daily') return startDaily(); // 오늘의 도전은 다시 해도 같은 순서
  startGame(g.mode, {
      ...g.o,
      seed: g.dare ? g.seed : undefined,
      chars: undefined,
    });
};
/** 하던 온라인 경기에서 내가 스스로 나간다: 승패로 칠 만큼 겨뤘으면 진 것으로 남긴다. 상대에게는 이긴 것으로 남는다 */
function forfeit() {
  const g = game;
  if (g?.mode !== 'online' || !g.live || (g.done && !g.mid) || match.gone) return; // 끊긴 상대를 기다리다 나가는 것은 진 것이 아니다
  const kind = g.party && g.me.dead ? OUT.LOSS : whenILeft(playedNow()); // 여럿이 할 때 이미 탈락했으면 끝까지 한 것이다
  if (!g.done) addBoard(g.me);
  if (!g.party && !match.quick && OUTCOME[kind].pal !== null) saveFriendResult(foeNow(), 1, true), addStreak(foeNow(), 1), storyDuel(1, true);
  addGame(kind, g.me.ch);
}
const quitGame = () => {
  if (mini) return quitMini();
  forfeit();
  saveSolo(true); // 혼자 하던 판은 나가도 남는다
  const m = game?.mode,
    kind = game?.kind || (['chaos', 'lab', 'quirk'].includes(game?.o.rule) ? game.o.rule : null);
  if (m === 'online' || game?.net === 'online') leaveRoom();
  else if (kind) openMode(kind);
  else if (game?.o.sub === 'fest') openFest();
  else if (game?.o.sub === 'league') openLeague();
  else showScreen('home');
};
$('leave').onclick = quitGame;
/** 왼쪽 위 화살표: 하는 중이면 먼저 묻는다(잘못 눌러 판을 잃지 않게) */
$('quit').onclick = () => (game && ((game.live && !game.done) || game.mid) ? askLeave() : quitGame());

/* ---------- 조작 ---------- */
// 판 바깥 여백을 눌러도 조준되도록 판을 감싼 칸 전체에서 손가락을 받는다
for (const i of [1, 2]) {
  const area = $('a' + i),
    c = $('c' + i),
    bd = () => (i === 1 ? game?.me : game?.mode === 'local' || game?.two ? game.op : null);
  let id = null,
    pointing = false; // 협동에서 친구 차례에 자리를 가리키는 중
  const mv = (e) => {
    const b = bd();
    if (!b) return;
    const r = c.getBoundingClientRect();
    let x = Math.max(0, Math.min(1, (e.clientX - r.left) / r.width));
    if (i === 2 && !isLandscape()) x = 1 - x; // 위쪽 판은 뒤집혀 있다
    if (pointing) return coopPoint(x * b.W);
    b.aim(b.steerX(x * b.W));
    if (id !== null) b.dx = b.x; // 손가락을 대고 있으면 지연 없이 바로 따라온다
  };
  area.addEventListener('pointerdown', (e) => {
    if (e.target.closest('button, #ebox, #peek, #labBox, #want, .five') || (e.button && e.pointerType === 'mouse')) return;
    $('ebox').hidden = true;
    const b = bd();
    if (b && game.live && !game.done) {
      const r = c.getBoundingClientRect(),
        turn = i === 2 && !isLandscape();
      let X = (e.clientX - r.left) / r.width,
        Y = (e.clientY - r.top) / r.height;
      if (turn) (X = 1 - X), (Y = 1 - Y);
      if (touchPick(b, X * b.W, Y * b.H)) return e.preventDefault();
      pointing = !!game.co && !coopMine(); // 협동: 상대 차례에는 떨어뜨리지 않고 자리만 가리킨다
      if (pointing) coopPoint(X * b.W, true);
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
    if (pointing) pointing = false;
    else dropNow(bd());
  });
  for (const k of ['pointercancel', 'lostpointercapture']) area.addEventListener(k, () => ((id = null), (pointing = false)));
}
/** 손을 뗐을 때: 협동 한 판은 차례를 거쳐서, 나머지는 바로 떨어뜨린다 */
function dropNow(b) {
  if (!b) return;
  const c = game.co;
  if (!c?.turn) return void b.drop();
  if (!coopMine() || game.done || !game.live) return;
  if (game.net === 'online' && !match.host) {
    c.sent = { n: c.turn.n, a: Math.round(b.x), d: +b.x.toFixed(1) }; // 방장이 받아 줄 때까지 같은 번호로 계속 보낸다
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
  $('lgOpen').hidden = !!rule; // 카오스·연구소의 연습 상대를 고를 때는 리그가 나오지 않는다
  const i = lgNext(),
    n = leagueWins();
  $('lgCard').textContent = n === RIVALS.length ? '챔피언이 됐어요!' : `${i + 1}번째 상대 · ${RIVALS[i].name}`;
  $('lgCardS').textContent = `${n} / ${RIVALS.length}명 이김 · 별 ${leagueStars()} / ${RIVALS.length * 3}`;
  drawChar($('lgOpen').firstChild, RIVALS[i].ch, 1);
};
$('mAi').onclick = () => openLevels();
$('lgOpen').onclick = () => openLeague();
$('mSolo').onclick = () => withTutorial(() => startGame('solo', { names: ['나', '최고 기록'] }));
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

/* ---------- 첫 화면: 내 과일 친구가 사는 작은 세계 ---------- */
let heroBoard;
const hero = { r: 90, x: 0, y: 0, hop: 0, pic: null, key: '', mood: 0, until: 0, say: 0 };
/** 가운데에 내 과일 친구가 서 있고, 그 둘레에 다른 과일들이 쌓인다 */
const resetHero = () => {
  const w = $('hero').clientWidth || 390,
    h = $('hero').clientHeight || 260,
    W = 440 * Math.max(1, w / 440), // 넓은 화면에서는 과일을 키우지 않고 세계를 넓힌다
    H = (W * h) / w,
    mid = (W - 440) / 2;
  heroBoard = new Board(W, H, 7, { demo: true, solo: true, wait: 0 });
  hero.r = Math.max(40, Math.min(118, (H - 14) / 2.7)); // 왕관까지 다 보이게
  hero.x = W / 2;
  hero.y = H - hero.r - 12;
  Matter.Composite.add(heroBoard.engine.world, Matter.Bodies.circle(hero.x, hero.y, hero.r * 0.97, { isStatic: true, friction: 0.05 }));
  const f = CHARS[myChar].f,
    side = H > 300 ? [[8, 60], [6, 385], [7, 380], [4, 40], [5, 110], [3, 330], [2, 60], [1, 400], [0, 350], [2, 30]] : H > 190 ? [[6, 58], [7, 372], [3, 40], [2, 410], [1, 330], [0, 90]] : [[5, 50], [6, 382], [2, 120], [0, 330], [1, 20]];
  let y = 0;
  for (const [l, x] of side) heroBoard.add(l === f ? (l + 1) % 9 : l, x + mid, y < 2 ? H - RADIUS[l] - 2 : H * 0.55 - y * 46), y++;
  for (let i = 0; i < (reducedMotion.matches ? 300 : 90); i++) heroBoard.step(1 / 60);
};
function heroStar(now) {
  const c = $('hero'),
    px = Math.round((((hero.r * 2.65) / charFit(myChar)[0]) * c.width) / heroBoard.W),
    m = now < hero.until ? hero.mood : Math.floor(now / 4200) % 5 === 4 ? 1 : 0,
    key = myChar + '|' + m + '|' + px + '|' + prog.skin;
  if (hero.key !== key) {
    // drawChar는 화면에 놓인 크기(clientWidth)로 그리므로, 화면 밖 그림판에는 크기를 직접 알려 준다
    const p = document.createElement('canvas');
    Object.defineProperty(p, 'clientWidth', { value: px / Math.min(3, devicePixelRatio || 1) });
    drawChar(p, myChar, m);
    Object.assign(hero, { key, pic: p });
  }
  return hero.pic;
}
function drawHero(dt) {
  const c = $('hero');
  if (!c.clientHeight) return;
  if (!heroBoard || Math.abs(heroBoard.H / heroBoard.W - c.clientHeight / c.clientWidth) > 0.02) resetHero();
  const B = heroBoard,
    now = performance.now();
  if (!reducedMotion.matches) {
    B.wait += dt;
    if (B.wait > 2.2 && B.t < 70) {
      B.wait = 0;
      if (B.fs.length < (B.H > 300 ? 15 : B.H > 190 ? 8 : 6) && B.fs.every((f) => f.y - f.r > 20 || f.age < 1)) {
        const l = (Math.random() * 4) | 0;
        if (l !== CHARS[myChar].f) B.add(l, B.W / 2 + (Math.random() < 0.5 ? -1 : 1) * (120 + Math.random() * 70), -40);
      }
    } else if (B.t >= 70) resetHero();
    B.acc = Math.min(0.07, (B.acc || 0) + dt);
    while (B.acc >= 1 / 60) {
      B.acc -= 1 / 60;
      B.step(1 / 60);
    }
    hero.hop = Math.max(0, hero.hop - dt * 1.9);
  }
  const d = Math.min(perf.low ? 1.5 : 3, devicePixelRatio || 1),
    w = Math.round(c.clientWidth * d),
    h = Math.round(c.clientHeight * d);
  if (c.width !== w || c.height !== h) (c.width = w), (c.height = h), (hero.key = '');
  const g = c.getContext('2d'),
    k = w / B.W;
  g.setTransform(1, 0, 0, 1, 0, 0);
  g.clearRect(0, 0, w, h);
  g.setTransform(k, 0, 0, k, 0, 0);
  g.imageSmoothingQuality = 'high';
  drawFruits(g, heroBoard);
  // 주인공: 숨쉬듯 부풀고, 누르면 폴짝 뛴다
  const pic = heroStar(now),
    s = (hero.r * 2.65) / charFit(myChar)[0],
    calm = reducedMotion.matches,
    br = calm ? 0 : Math.sin(now / 520) * 0.018,
    j = Math.sin(hero.hop * Math.PI),
    foot = hero.y + hero.r;
  g.save();
  g.translate(hero.x, foot - j * hero.r * 0.55);
  g.rotate(calm ? 0 : Math.sin(now / 1300) * 0.03);
  g.scale(1 - br - j * 0.03, 1 + br + j * 0.05);
  g.drawImage(pic, -s / 2, -hero.r - s * (0.5 + charFit(myChar)[1]), s, s);
  g.restore();
}
const HERO_SAY = ['오늘도 팡팡!', '같이 놀자!', '한 판 어때?', '간지러워!', '준비됐어!'];
$('hero').onpointerdown = (e) => {
  if (!heroBoard) return;
  const r = $('hero').getBoundingClientRect(),
    X = ((e.clientX - r.left) / r.width) * heroBoard.W,
    Y = ((e.clientY - r.top) / r.width) * heroBoard.W;
  if (Math.hypot(X - hero.x, Y - hero.y) < hero.r) {
    Object.assign(hero, { hop: 1, mood: 7, until: performance.now() + 1300 });
    const q = $('heroSay');
    q.textContent = HERO_SAY[hero.say++ % HERO_SAY.length];
    q.style.bottom = ((heroBoard.H - hero.y + hero.r * 1.15) / heroBoard.W) * r.width + 'px';
    q.hidden = false;
    bounceElement(q);
    clearTimeout(hero.tm);
    hero.tm = setTimeout(() => (q.hidden = true), 1500);
    sfx('pop', { rate: 0.9 });
    buzz(10);
    return;
  }
  const f = fruitAt(heroBoard.fs, X, Y, () => true);
  if (f) heroBoard.push(f, (f.x - X) * 6 + (Math.random() - 0.5) * 60, -420), (f.joy = 1), sfx('pop', { rate: 1.6 - f.l * 0.08, vol: 0.7 });
};

/* ---------- 반복 ---------- */
let lastFrameAt = performance.now(),
  shownNext = -1;
const sidewaysPhone = matchMedia('(orientation:landscape) and (max-height:500px)');
/** 담아 둔 판을 이어 하거나 다른 앱을 보고 돌아왔을 때: 판을 보여 주며 셋을 센 뒤 이어 한다 */
function tickBack(dt) {
  const c = $('cnt'),
    n = String(Math.max(0, Math.ceil((game.back -= dt))));
  c.hidden = game.back <= 0;
  if (game.back <= 0) {
    game.live = true;
    for (const b of [game.me, game.op]) if (b) b.frozen = false;
    sfx('go');
  } else if (c.textContent !== n) {
    c.textContent = n;
    bounceElement(c);
    sfx('tick');
  }
}
let hidAt = 0;
addEventListener('visibilitychange', () => {
  const g = game,
    now = Date.now();
  if (document.hidden) return void (hidAt = now);
  // 시간이 흐르거나 상대가 있는 판은 돌아오자마자 움직이면 놓친다
  if (now - hidAt < 3000 || !g?.live || g.done || g.co || !(g.mode === 'ai' || g.mode === 'local' || (g.mode === 'solo' && g.o.limit))) return;
  g.back = 3;
  for (const b of [g.me, g.op]) if (b) b.frozen = true;
});
function tickGame(dt) {
  const { me, op, mode } = game,
    now = Date.now();
  if (game.paused || (mode !== 'online' && !$('sndBox').hidden) || !$('ask').hidden && mode !== 'online' || (mode === 'solo' && me.labSel && !me.labSel.got.some((f) => f.gone))) return; // 혼자 하는 연구소: 고르는 동안 멈춘다
  // 세로로 돌리라는 안내가 떠 있으면 혼자 하기와 컴퓨터전은 잠시 멈춘다
  if (sidewaysPhone.matches && (mode === 'solo' || mode === 'ai')) return;
  if (game.back > 0) return tickBack(dt);
  if (mode === 'online') {
    if (holdOnline(now)) return tickOnline(now); // 상대를 기다리는 동안은 둘 다 멈춘다
    if (!game.done) game.t = (now - game.t0) / 1000; // 끝나면 시계도 멈춘다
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
  me.trail = !game.dare && os - me.score > 60;
  // 80점 넘게 지다가 앞서면 역전 연출
  if ((mode !== 'solo' || game.dare) && game.live && !game.done && !me.dead) {
    const gap = me.score - os;
    game.low = Math.min(game.low ?? 0, gap);
    game.high = Math.max(game.high ?? 0, gap);
    if (gap > 0 && game.low <= -80) {
      series.low = Math.max(series.low || 0, -game.low); // 친구와의 기록에 남길 가장 큰 역전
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
  if (game.line) tickDare();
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
    const end = (w, y) => finishGame(w, whyText(y, w, mode === 'local'));
    if (Math.abs(tug) >= 1) end(tug > 0 ? 0 : 1, 2);
    else if (me.dead || op.dead) end(me.dead && op.dead ? 2 : me.dead ? 1 : 0, 0);
    else if (game.t >= LIMIT) end(me.score === op.score ? 2 : me.score > op.score ? 0 : 1, 1);
  }
}
/* ---------- 연결 상태 표시 ---------- */
const NET = ['끊김', '매우 느림', '느림', '보통', '좋음', '매우 좋음'];
let netSmooth = 0,
  netLv = 0,
  netAt = 0;
/** 지금 연결 상태. bars는 막대 수(5 매우 좋음 ~ 1 매우 느림, 0 끊김). net.js의 netInfo()가 있으면 그것을(level은 0이 가장 좋음), 없으면 왕복 시간으로 정한다 */
function netState() {
  if (typeof netInfo === 'function') {
    const n = netInfo();
    if (n && Number.isFinite(n.level)) return { ...n, bars: Math.max(0, 5 - n.level) };
  }
  const id = match.host ? match.guest : match.to,
    via = game?.done || (game?.party && match.host) ? 'direct' : peerLink.status(id),
    ms = peerLink.rtt.get(id);
  if (via === 'lost' || navigator.onLine === false) return { bars: 0, name: NET[0], via: 'lost', state: 'lost' };
  if (ms > 0) {
    // 한 번 튄 값으로 깜빡이지 않게: 천천히 따라가고, 경계를 15% 넘어야 단계를 바꾼다
    netSmooth = netSmooth ? netSmooth + (ms - netSmooth) * 0.02 : ms;
    const lv = (v) => (v <= 100 ? 5 : v <= 200 ? 4 : v <= 400 ? 3 : v <= 800 ? 2 : 1);
    if (!netLv || lv(netSmooth * 1.15) > netLv || lv(netSmooth / 1.15) < netLv) netLv = lv(netSmooth);
  }
  return { bars: netLv || 4, state: 'ok', name: NET[netLv || 4], ms: ms > 0 ? Math.round(netSmooth) : null, via };
}
/** 막대의 연결 그림: 막대 수와 색이 같이 바뀌고, 끊기면 X가 된다. 자세한 숫자는 누르면 나온다 */
function drawNetStatus() {
  const dot = $('net'),
    msg = $('netMsg'),
    offline = navigator.onLine === false,
    now = performance.now();
  if (dot.hidden || now - netAt > 250) {
    netAt = now;
    const n = netState(),
      ok = n.state === 'ok' && !offline,
      name = ok ? '연결 ' + n.name : n.name;
    dot.hidden = false;
    if (dot.className !== n.via) dot.className = n.via;
    const lv = String(ok ? n.bars : 0);
    if (dot.dataset.l !== lv) dot.dataset.l = lv;
    if (dot.title !== name) (dot.title = name), dot.setAttribute('aria-label', name + '. 누르면 자세히 보여요');
    if (!$('netBox').hidden) {
      setText('nbN', name);
      setText('nbT', !ok ? '' : [n.ms != null && `왕복 ${Math.round(n.ms)}ms`, n.p95 != null && `느릴 때 ${Math.round(n.p95)}ms`].filter(Boolean).join(' · ') || '재고 있어요');
      setText('nbD', [n.text, ok && (n.via === 'relay' ? '중계 서버를 거쳐 연결했어요' : '두 기기가 바로 연결됐어요')].filter(Boolean).join('. '));
    }
  }
  const lost = !game.done && (offline || lostNow()),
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
    // 다시 연결되면 하던 판이 이어진다. 끝나는 시각은 얼마 안 남았을 때만 알려 준다
    const left = Math.max(0, Math.ceil((graceGame() - (Date.now() - (match.gone || Date.now()))) / 1000)),
      t = offline ? '인터넷이 끊겼어요' : match.hostLeft ? '상대가 나갔어요' : '다시 연결하고 있어요',
      u = offline ? '와이파이나 데이터를 확인해 주세요. 하던 판은 그대로 있어요' : left <= 20 ? `하던 판은 그대로 있어요 · ${left}초 더 기다려요` : '하던 판은 그대로 있어요',
      k = t + u;
    if (msg.dataset.k !== k) {
      msg.dataset.k = k;
      msg.innerHTML = '<b></b><span></span>';
      msg.firstChild.textContent = t;
      msg.lastChild.textContent = u;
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
/** 그리다가 한 번 오류가 나도 게임이 멈추지 않게, 다음 프레임은 늘 이어서 부른다(오류는 그대로 알린다) */
const broken = { at: 0, n: 0, step: 0 };
function onFrame(now) {
  try {
    drawFrame(now);
    broken.n = broken.step = 0;
  } catch (e) {
    if (!broken.n++) broken.at = now;
    rescue(now - broken.at);
    throw e;
  } finally {
    requestAnimationFrame(onFrame);
  }
}
/** 매 프레임 오류가 나면 화면이 멈춘 것과 같다. 꾸미기를 기본으로 바꿔 보고, 그래도 안 되면 첫 화면으로 나오고, 끝까지 안 되면 한 번 다시 연다 */
function rescue(ms) {
  const wear = (skin, theme) => ((prog.skin = skin), (prog.theme = theme), applySkin(skin)),
    go = (step, at) => broken.step < step && ms > at && broken.n > step * 20 && (broken.step = step);
  try {
    if (go(1, 600)) {
      broken.wear = [prog.skin, prog.theme];
      wear(0, 'auto');
    } else if (go(2, 2500)) {
      if (broken.wear) wear(...broken.wear); // 꾸미기 탓이 아니었다
      if (view === 'home') return;
      toast('첫 화면으로 돌아왔어요', '화면을 그리다 문제가 생겼어요. 기록은 그대로예요', 2);
      store.set('suika-play', null); // 하던 판을 이으면 또 멈출 수 있다
      if (game && game.mode !== 'online') dropSolo(game.o, game.seed), (game.done = true);
      if (match.host || match.to) leaveRoom();
      else if (game?.net === 'online' || mini) quitGame();
      showScreen('home');
    } else if (go(3, 6000) && !tab.get('fp-heal')) {
      tab.set('fp-heal', 1);
      location.reload();
    }
  } catch {}
}
function drawFrame(now) {
  const dt = Math.max(0, Math.min(0.07, (now - lastFrameAt) / 1000));
  lastFrameAt = now;
  if (game?.live && !game.done && dt > 0) {
    perf.avg += (dt * 1000 - perf.avg) * 0.02;
    if (!perf.low && perf.avg > 28) {
      perf.low = true; // 초당 35프레임 아래로 꾸준히 떨어지면 절전 모드
      layout();
    }
  }
  if (view === 'home') tu || drawHero(dt); // 연습하는 동안 뒤에 가린 첫 화면은 쉰다
  else if (mini) miniFrame(dt);
  else if (game?.co) {
    tickCoop(dt);
    if (game?.co) REPLAY.see(game, dt), drawCoop(dt), drawPickBar();
  } else if (game) {
    tickGame(dt);
    if (!game) return;
    REPLAY.see(game, dt); // 명장면으로 다시 보여 줄 판의 모습을 담는다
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
      if (mode !== 'solo' || game.dare) countUp('s1', op ? op.score : game.rs);
      else if (game.o.sub === 'fest') drawFestBar();
      if (mode !== 'solo') drawHud(me, op);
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
  if ((game || mini)?.done && !$('end').hidden) drawGains();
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
laterJobs.push(drawFestBtn);
document.documentElement.dataset.season = themeNow();
readColors();
drawScene();
drawRejoin();
if (prog.skin) applySkin(prog.skin);
// 놀이 방법의 과일 친구 소개와 로비의 과일 친구 고르기
$('homeChars').innerHTML = CHARS.map((c, i) => `<div class="ch" style="--c:${c.c}"><canvas></canvas><b>${c.name}</b><em>${c.sp}</em><small>${c.desc}</small></div>`).join('');
laterJobs.push(
  () => drawSteps($('homeSteps')),
  () => $('homeChars').querySelectorAll('canvas').forEach((cv, i) => drawChar(cv, i, 1)),
);
const PICKERS = ['myCh', 'wCh'];
for (const id of PICKERS) $(id).innerHTML = CHARS.map((c, i) => `<button data-c="${i}" aria-pressed="${i === myChar}" style="--c:${c.c}"><canvas></canvas>${c.name}</button>`).join('');
const paintPicker = (id) =>
  [...$(id).children].forEach((b, i) => {
    b.setAttribute('aria-pressed', i === myChar);
    drawChar(b.firstChild, i, i === myChar ? 1 : 0);
  });
const drawPicker = () => PICKERS.forEach(paintPicker);
laterJobs.push(...PICKERS.map((id) => () => paintPicker(id)));
setRandom(randCh);
$('myCh').onclick = $('wCh').onclick = (e) => {
  const b = e.target.closest('[data-c]');
  if (!b) return;
  setChar(+b.dataset.c);
  sfx('click');
};
for (const c of document.querySelectorAll('canvas[data-mi]')) drawModeIcon(c, c.dataset.mi);
laterJobs.push(() => document.querySelectorAll('canvas[data-i]').forEach((c) => drawAnyItem(c, +c.dataset.i)));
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
    history.replaceState(history.state, '', location.pathname);
  } catch {}
  setTimeout(() => $('rejoin').onclick());
}
if (new URLSearchParams(location.search).has('daily') && !q) {
  try {
    history.replaceState(history.state, '', location.pathname);
  } catch {}
  withTutorial(startDaily);
}
// 홈 화면의 아이콘을 길게 눌러 고른 것(manifest의 shortcuts). 하던 판이 있으면 그쪽이 먼저다
const goTo = new URLSearchParams(location.search).get('go');
if (goTo && !q) {
  try {
    history.replaceState(history.state, '', location.pathname);
  } catch {}
  if (!resuming) goTo === 'online' ? $('mOnline').click() : goTo === 'fest' ? openFest() : goTo === 'rec' && openProfile();
}
// 다른 앱 안에서 열었던 화면에서 넘어왔으면 하던 기록을 가져올지 먼저 묻는다
addEventListener('DOMContentLoaded', () => askCarry(goTo === 'add' ? () => canAdd() && addHome() : null), { once: true });
if (q && !resuming) {
  try {
    history.replaceState(history.state, '', location.pathname);
  } catch {}
  showScreen('lobby');
  lobbyDraw();
  $('code').value = q.slice(0, 6);
  enter(q); // 링크로 처음 온 친구도 막지 않고 들여보낸다. 연습은 대기실의 단추로(tutor.js)
}

afterScreen(view);
setTimeout(doLater, 120);
window.gameReady = true; // 여기까지 왔으면 게임은 할 수 있다. 중간에 작은 오류가 있었더라도 화면을 막지 않는다(index.html의 check)
setTimeout(() => !q && !resuming && offerDay(), 1600);
if (window.safeBoot) toast('꾸미기와 설정을 기본으로 놓고 켰어요', '지난번에 켜지다 멈춰서 그랬어요. 기록은 그대로예요', 2);
