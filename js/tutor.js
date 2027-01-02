/* ---------- 눌러 보며 배우기 ---------- */
/*
 * 글로 읽지 않고 진짜 판(Board)에서 한 가지씩 해 본다. 하던 경기(game)와 온라인 통신은 건드리지 않는다.
 *   처음 온 사람  ①②만 20초 안에 하고 하려던 놀이를 바로 시작한다(records.js의 withTutorial)
 *   놀이 방법    일곱 가지를 처음부터, 또는 하나를 골라
 *   대기실      기다리는 동안. 경기가 시작되면 바로 닫힌다
 *   경기 중     처음 만난 것을 말풍선으로 한 번만. 이 연습이 생기기 전부터 하던 사람에게는 아무것도 안 뜬다
 * 걸린 시간과 건너뛴 곳은 이 기기에만 숫자로 남는다. 서버로 올리는 목록(cloud.js의 DATA_KEYS, SETTINGS)에 넣지 않는다
 */
const LEARN = 'fp-learn';
/** 단계마다 n 해낸 횟수, s 가장 최근에 걸린 시간(초), k 건너뛴 횟수. x 한꺼번에 건너뛴 횟수, f 이 연습으로 시작한 사람(1)에게만 뜨는 말풍선 t */
const learn = (() => {
  const o = store.get(LEARN, null),
    num = (v) => (Number.isFinite(v) && v > 0 ? v : 0),
    list = (a) => Array.from({ length: 7 }, (_, i) => num(a?.[i]));
  return { n: list(o?.n), s: list(o?.s), k: list(o?.k), x: num(o?.x), f: o?.f === 1 ? 1 : 0, t: o?.t && typeof o.t === 'object' ? { ...o.t } : {} };
})();
const saveLearn = () => store.set(LEARN, learn);
const isNew = () => !store.get('suika-tut', false);
/** 배웠다: 다음부터는 놀이를 누르면 바로 시작한다 */
function learned() {
  if (isNew()) learn.f = 1;
  saveLearn();
  store.set('suika-tut', true);
}

/* ---------- 일곱 단계 ---------- */
const lay = (b, l, x) => Object.assign(b.add(l, x, b.H - RADIUS[l]), { age: 3 });
/** 서로 닿게 한 줄로 놓는다 */
function layRow(b, list, x) {
  list.forEach((l, i) => {
    if (i) x += 2 * Math.sqrt(RADIUS[list[i - 1]] * RADIUS[l]);
    lay(b, l, x);
  });
}
/** 들고 있는 것과 같은 과일 둘만 서로 끌어당긴다: 가까이 떨어졌거나, 둘 다 어딘가에 닿아 있을 때. 빗나가도 된다 */
function pullMates(b) {
  const [p, q] = b.fs.filter((f) => f.l === b.cur && !f.gone);
  if (!q || (Math.abs(q.x - p.x) > (p.r + q.r) * 2 && !(p.wasHit && q.wasHit))) return;
  const k = Math.sign(q.x - p.x) * 0.0011;
  Body.applyForce(p.body, p.body.position, { x: k * p.body.mass, y: 0 });
  Body.applyForce(q.body, q.body.position, { x: -k * q.body.mass, y: 0 });
}
/** 손가락이 짚을 곳: 들고 있는 과일의 짝 위로 끌어가 손을 뗀다 */
const overMate = (b) => {
  const f = b.fs.find((q) => q.l === b.cur && !q.gone);
  return f && { x: f.x, drag: true };
};
/*
 * name 이름, say 할 일(한 문장), yes 해냈을 때
 * give  차례로 나오는 과일, o 판에 넘길 값, set 미리 놓기, keep 매 순간 맞춰 둘 것
 * ok    해냈는지, lost 다시 놓아 줘야 하는지, hand 손가락이 짚을 곳, pal 친구 판도 보여 줌, tool 판 아래 단추
 */
const TUTOR = [
  {
    name: '과일 떨어뜨리기',
    say: '끌어서 놓아요',
    yes: '쏙! 잘했어요',
    give: [3, 4, 2],
    ok: (b) => b.fs.some((f) => f.y > b.H - f.r - 6),
    hand: (b) => ({ x: b.W * 0.72, drag: true }),
  },
  {
    name: '같은 과일 합치기',
    say: '똑같은 과일 위에 놓아요',
    yes: '하나로 커졌어요!',
    give: [2],
    set: (b) => lay(b, 2, b.W * 0.28),
    keep: pullMates,
    ok: (b) => b.merges > 0,
    hand: overMate,
  },
  {
    name: '콤보 만들기',
    say: '잇달아 합치면 콤보예요',
    yes: '와, 콤보 성공!',
    give: [1],
    o: { comboLong: 3 },
    set: (b) => layRow(b, [1, 2, 3, 4], 84),
    keep: (b) => (b.magnet = 1),
    ok: (b) => b.maxCombo >= 3,
    lost: (b) => b.merges > 0 && b.ct <= 0,
    hand: overMate,
  },
  {
    name: '과일 배달하기',
    say: (b) => (b.sel ? '보낼 과일을 눌러요' : b.items.length ? '배달 단추를 눌러요' : '친구 판으로 날아가요'),
    yes: '친구에게 도착했어요!',
    give: [0, 1],
    o: { rule: 'pang', items: [10] },
    pal: [[5, 90], [3, 250]],
    tool: 'item',
    set(b) {
      for (const [l, x] of [[1, 60], [3, 170], [4, 285]]) lay(b, l, x);
      b.onTx = (tx) => {
        b.handleAck(tu.o.handleTx(tx));
        tu.o.incoming.at(-1).left = 0.5;
        tuLater(1.5, () => (tu.good = true));
      };
    },
    keep: (b) => b.sel && (b.sel.left = 8), // 천천히 골라도 된다
    hand: (b) => (b.sel ? { f: b.fs.filter((f) => f.l < 5).sort((p, q) => p.l - q.l)[1] } : b.items.length ? { el: $('tuG') } : null),
  },
  {
    name: '씨앗 막아 반격하기',
    say: '귤을 만들어 씨앗을 막아요',
    yes: '막은 씨앗을 돌려보냈어요!',
    give: [3],
    o: { solo: false, rain() {} }, // 해낼 때까지 씨앗이 떨어지지 않는다
    pal: [[4, 80], [2, 210], [5, 290]],
    set(b) {
      layRow(b, [3, 4], 110);
      b.recv(2);
      b.pt = BALANCE.counterFrom;
      b.onAtk = (n) =>
        tuLater(0.45, () => {
          tu.o.recv(n);
          tu.o.rain();
        });
      b.onCounter = () => tuLater(0.7, () => (tu.good = true));
    },
    keep(b) {
      b.magnet = 1;
      b.pt = Math.min(b.pt, 3.2);
    },
    hand: overMate,
  },
  {
    name: '필살기 쓰기',
    say: (b) => (b.sp >= 100 ? '가득 찼어요, 눌러요!' : b.used ? '같은 과일끼리 끌려가요' : '합치면 필살 게이지가 차요'),
    yes: '필살기 성공!',
    give: [1],
    o: { solo: false, ch: 0, sp: 97 },
    tool: 'special',
    set(b) {
      for (const [l, x] of [[1, 42], [3, 125], [3, 211], [4, 300], [SEED, 82], [SEED, 168], [SEED, 252], [SEED, 348]]) lay(b, l, x);
      b.onSpecial = () => {
        b.used = true;
        tuLater(1.9, () => (tu.good = true));
      };
    },
    keep(b) {
      if (b.merges && !b.used) b.sp = 100;
      if (!b.used) pullMates(b);
    },
    hand: (b) => (b.sp >= 100 ? { el: $('tuG') } : b.used ? null : overMate(b)),
  },
  {
    name: '하이파이브',
    say: () => (tu.five.hit[1] === null ? '친구와 손을 마주쳐요' : '내 손을 눌러요'),
    yes: '짝! 과일이 쑥쑥 자랐어요',
    give: [1, 0],
    tool: 'five',
    set(b) {
      for (const [l, x] of [[0, 40], [1, 105], [0, 170], [2, 240], [1, 315]]) lay(b, l, x);
      tu.five = new HighFive({ k: 1, ph: 1, at: 0 });
      tuLater(1.3, () => tuClap(1));
    },
    keep: () => (tu.five.at = tu.clock), // 시간이 지나도 단추가 사라지지 않는다
    hand: () => (tu.five.hit[0] === null ? { el: $('tuB').querySelector('.five button') } : null),
  },
];

/* ---------- 여닫기 ---------- */
let tu = null; // 열려 있는 연습
const TU_HTML = `<div class="tu" role="dialog" aria-modal="true" aria-labelledby="tuT">
  <div class="tuh"><ol id="tuN" aria-hidden="true"></ol><button class="alt mini" id="tuX"></button></div>
  <p id="tuW" role="status" hidden></p>
  <div class="tuq"><canvas id="tuF"></canvas><p id="tuT" role="status"></p></div>
  <div class="area" id="tuB"><canvas id="tuC" tabindex="0" aria-label="연습하는 판. 좌우 화살표로 움직이고 스페이스로 떨어뜨려요"></canvas><div id="tuO"><canvas></canvas><b>친구 판</b></div></div>
  <div class="tb" id="tuA"></div>
  <button class="alt" id="tuS">이 단계 건너뛰기</button>
</div>
<svg id="tuH" viewBox="0 0 48 56" aria-hidden="true">${$('hand').innerHTML}</svg>`;
/** list 할 단계, first 처음 온 사람(끝나면 then을 부른다) */
function openTutor(list, { first = false, then = null } = {}) {
  closeTutor();
  const el = $('tut');
  if (!el.firstChild) {
    el.innerHTML = TU_HTML;
    $('tuX').onclick = quitTutor;
    $('tuS').onclick = skipStep;
    tuFingers();
  }
  tu = { list, first, then, at: view, ch: myChar, clock: 0, acc: 0, last: 0, finger: null, back: document.activeElement };
  el.hidden = false;
  $('tuX').style.visibility = '';
  $('tuX').textContent = first ? '모두 건너뛰기' : view === 'wait' ? '방으로' : '그만하기';
  keepBack();
  tuStep(0);
  $('tuC').focus({ preventScroll: true });
  requestAnimationFrame(tuFrame);
}
function closeTutor() {
  const T = tu;
  if (!T) return;
  tu = null;
  $('tut').hidden = true;
  $('tuB').querySelectorAll('.five,.clap').forEach((e) => e.remove());
  if (T.back?.isConnected && T.at === view) T.back.focus?.({ preventScroll: true });
  learnScreen(view);
}
/** 끝까지 했거나 모두 건너뛰었다: 처음 온 사람은 하려던 놀이로 간다 */
function endTutor() {
  const T = tu;
  if (T.first || (learn.n[0] && learn.n[1])) learned();
  closeTutor();
  T.then?.();
}
function quitTutor() {
  if (!tu) return;
  if (!tu.end && !tu.won) learn.k[tu.list[tu.i]]++, learn.x++, saveLearn();
  endTutor();
}
function skipStep() {
  if (!tu) return;
  if (tu.end) return endTutor();
  if (!tu.won) learn.k[tu.list[tu.i]]++, saveLearn();
  tuNext();
}
/** sec초 뒤에. 연습이 닫히거나 단계가 바뀌면 사라진다 */
const tuLater = (sec, fn) => tu.jobs.push([tu.clock + sec, fn]);
function tuNext() {
  const T = tu;
  if (T.i + 1 < T.list.length) return tuStep(T.i + 1);
  if (T.first) return endTutor();
  // 마지막: 칭찬하고, 누르면 닫힌다
  T.end = true;
  T.jobs = [];
  setText('tuT', learn.n.every(Boolean) ? '다 배웠어요!' : '참 잘했어요!');
  $('tuA').hidden = true;
  $('tuX').style.visibility = 'hidden';
  $('tuS').textContent = '좋아요';
  $('tuS').className = 'go';
  drawChar($('tuF'), T.ch, 1);
  pose($('tuF'), T.ch, 'joy', () => tu !== T);
  sfx('record');
  if (OPT.fx) confetti();
}

/* ---------- 한 단계 ---------- */
function tuStep(i) {
  const T = tu,
    S = TUTOR[T.list[i]];
  Object.assign(T, { i, S, t: 0, idle: 0, won: 0, tries: 0 });
  $('tuN').innerHTML = T.list.map((k, j) => `<li class="${j < i ? 'ok' : j === i ? 'now' : ''}"></li>`).join('');
  $('tuB').classList.toggle('pal', !!S.pal);
  $('tuS').textContent = '이 단계 건너뛰기';
  $('tuS').className = 'alt';
  const A = $('tuA');
  A.hidden = !['item', 'special'].includes(S.tool);
  A.innerHTML = S.tool === 'item' ? '<button class="atk give" id="tuG"><canvas></canvas><span>과일 배달</span></button>' : S.tool === 'special' ? '<button class="sp" id="tuG" aria-label="필살기"><canvas></canvas></button>' : '';
  drawChar($('tuF'), T.ch, 0);
  tuLay();
  if (S.tool === 'item') drawAnyItem($('tuG').firstChild, 10);
  if (S.tool === 'special') {
    drawChar($('tuG').firstChild, T.b.ch, 1);
    $('tuG').style.setProperty('--c', CHARS[T.b.ch].c);
  }
  if ($('tuG')) $('tuG').onclick = tuTool;
}
/** 판을 새로 차린다. 처음에도, 꼬였을 때 다시 놓아 줄 때도 */
function tuLay() {
  const T = tu,
    S = T.S;
  let n = 0;
  T.jobs = [];
  T.good = T.wait = false;
  T.finger = null;
  $('tuB').querySelectorAll('.five,.clap').forEach((e) => e.remove());
  const more = { solo: true, noItems: true, snd: true, pick: () => S.give[n++ % S.give.length], ...S.o, ...(S.o?.items && { items: [...S.o.items] }) };
  T.b = new Board(360, 520, 1, more);
  Object.defineProperty(T.b, 'holdLimit', { value: 0 }); // 오래 들고 있어도 저절로 떨어지지 않는다
  T.o = S.pal ? new Board(360, 520, 2, { solo: true, noItems: true, rule: 'pang' }) : null;
  if (T.o) for (const [l, x] of S.pal) lay(T.o, l, x);
  S.set?.(T.b);
  if (S.tool === 'five') tuFive();
  tuFit();
}
/** 판을 칸에 맞춘다. 친구 판과 나란히 둘 때는 칸을 판 높이로 줄여 단추가 바로 아래에 온다 */
function tuFit() {
  const e = $('tuB'),
    { b, o } = tu;
  tu.box = tuBox();
  e.style.flex = '';
  const side = o ? Math.min(118, e.clientWidth * 0.25) : 0,
    k = Math.min((e.clientWidth - 14 - (side && side + 24)) / b.W, (e.clientHeight - 18) / b.H);
  if (!(k > 0)) return;
  fitCanvas($('tuC'), b.W * k, b.H * k);
  if (!o) return;
  fitCanvas($('tuO').firstChild, side, (side * o.H) / o.W);
  e.style.flex = `0 0 ${Math.ceil(b.H * k + 18)}px`;
}
const tuBox = () => [innerWidth, $('tut').clientHeight, $('tuT').offsetHeight, $('tuW').offsetHeight].join();
function tuWin() {
  const T = tu,
    k = T.list[T.i];
  T.won = T.clock;
  learn.n[k]++;
  learn.s[k] = Math.round(T.t * 10) / 10;
  saveLearn();
  setText('tuT', T.S.yes);
  $('tuN').children[T.i].className = 'ok';
  drawChar($('tuF'), T.ch, 1);
  pose($('tuF'), T.ch, 'joy', () => tu !== T || !T.won);
  bounceElement($('tuT'));
  for (const x of [0.25, 0.5, 0.75]) T.b.burst(T.b.W * x, T.b.H * 0.34, 26, '#ffd84a', 9, '#ff8fa3', true);
  sfx('coop', { vol: 0.7 });
  buzz([12, 40, 24]);
}
function tuFrame(now) {
  const T = tu;
  if (!T) return;
  if ($('tut').hidden) return closeTutor(); // 뒤로 가기로 닫았다
  requestAnimationFrame(tuFrame);
  try {
    const gone = Math.max(0, (now - (T.last || now)) / 1000);
    T.last = now;
    if (!T.won) T.t += Math.min(1, gone); // 걸린 시간: 화면이 가려졌던 동안은 뺀다
    tuTick(Math.min(0.07, gone));
  } catch (e) {
    endTutor(); // 연습이 망가져도 놀이는 막지 않는다
    throw e;
  }
}
function tuTick(dt) {
  const T = tu,
    { b, o, S } = T;
  T.clock += dt;
  T.idle = T.finger === null ? T.idle + dt : 0;
  T.acc = Math.min(0.07, T.acc + dt);
  for (; T.acc >= 1 / 60; T.acc -= 1 / 60) {
    if (!T.won) S.keep?.(b);
    b.step(1 / 60);
    o?.step(1 / 60);
  }
  b.alpha = T.acc * 60;
  if (o) o.alpha = b.alpha;
  for (const j of T.jobs.filter(([at]) => at <= T.clock)) {
    T.jobs.splice(T.jobs.indexOf(j), 1);
    j[1]();
    if (tu !== T || T.S !== S || T.b !== b) return;
  }
  if (!T.end) {
    if (T.won) {
      if (T.clock - T.won > (T.first ? 1 : 1.5)) return tuNext();
    } else if (T.good || S.ok?.(b)) tuWin();
    else {
      setText('tuT', T.wait ? '괜찮아요, 다시 해 봐요' : typeof S.say === 'string' ? S.say : S.say(b));
      if (!T.wait && (S.lost?.(b) || b.dead || b.fs.length > 14)) {
        // 꼬였다: 벌은 없고 다시 놓아 준다
        T.wait = true;
        T.tries++;
        tuLater(1, () => T.won || tuLay());
      }
    }
  }
  if (T.at === 'wait') $('tuW').hidden = false, setText('tuW', $('wTitle').textContent);
  else $('tuW').hidden = true;
  if (T.box !== tuBox()) tuFit();
  drawBoard($('tuC'), b);
  if (o) drawBoard($('tuO').firstChild, o);
  if (S.tool === 'special') {
    $('tuG').style.setProperty('--p', Math.floor(b.sp) + '%');
    $('tuG').classList.toggle('ready', b.sp >= 100);
  }
  if (S.tool === 'item') $('tuG').disabled = !b.items.length;
  tuHand();
}
/** 판 아래 단추 */
function tuTool() {
  const T = tu,
    b = T?.b;
  if (!b || T.won || T.end) return;
  T.idle = 0;
  if (T.S.tool === 'item') b.use(0);
  else if (!b.useSpecial()) bounceElement($('tuG'));
}

/* ---------- 손가락 ---------- */
/** 판에서 손가락을 받는다: 진짜 경기와 같이 누른 채 움직이고 떼면 떨어진다 */
function tuFingers() {
  const e = $('tuB'),
    c = $('tuC'),
    at = (ev) => {
      const r = c.getBoundingClientRect(),
        b = tu.b;
      return [((ev.clientX - r.left) / r.width) * b.W, ((ev.clientY - r.top) / r.height) * b.H];
    },
    aim = (ev) => {
      const b = tu.b;
      b.aim(at(ev)[0]);
      if (tu.finger !== null) b.dx = b.x;
    };
  e.addEventListener('pointerdown', (ev) => {
    if (!tu || tu.end || ev.target.closest('button') || (ev.button && ev.pointerType === 'mouse')) return;
    ev.preventDefault();
    const b = tu.b;
    if (b.sel) {
      const f = fruitAt(b.fs, ...at(ev), (q) => b.canPick(q, SKILLS[b.sel.t]));
      tu.idle = 0;
      if (f && b.pickFor('me', f)) sfx('pop'), buzz(8);
      return;
    }
    tu.finger = ev.pointerId;
    try {
      e.setPointerCapture(ev.pointerId);
    } catch {}
    aim(ev);
  });
  e.addEventListener('pointermove', (ev) => tu && (tu.finger === ev.pointerId || (tu.finger === null && ev.pointerType === 'mouse')) && aim(ev));
  e.addEventListener('pointerup', (ev) => {
    if (!tu || tu.finger !== ev.pointerId) return;
    aim(ev);
    tu.finger = null;
    tuDrop();
  });
  for (const k of ['pointercancel', 'lostpointercapture']) e.addEventListener(k, () => tu && (tu.finger = null));
  e.addEventListener('pointerdown', (ev) => {
    const t = ev.target.closest('.five button');
    if (t && !t.disabled) ev.preventDefault(), tuClap(0);
  });
  e.addEventListener('click', (ev) => ev.detail === 0 && ev.target.closest('.five button:not(:disabled)') && tuClap(0)); // 키보드
  addEventListener('keydown', (ev) => {
    if (!tu || tu.end || ev.target.closest?.('button')) return;
    const d = { ArrowLeft: -1, KeyA: -1, ArrowRight: 1, KeyD: 1 }[ev.code];
    if (d) tu.b.aim(tu.b.x + d * 14), (tu.idle = 0);
    else if ((ev.code === 'Space' || ev.code === 'ArrowDown') && !ev.repeat) tuDrop();
    else return;
    ev.preventDefault();
  });
  // 창이 열려 있는 동안 초점이 뒤 화면으로 빠지지 않게 한다
  addEventListener('focusin', (ev) => tu && !$('tut').contains(ev.target) && !ev.target.closest?.('#ask,#sndBox,.notice') && c.focus({ preventScroll: true }));
}
function tuDrop() {
  tu.idle = 0;
  if (!tu.won) tu.b.drop();
}
/** 가만히 있으면 손가락 그림이 어떻게 하는지 보여 준다. 처음 온 사람에게는 바로 */
function tuHand() {
  const T = tu,
    h = $('tuH'),
    to = !T.won && !T.end && !T.wait && T.finger === null && T.idle > (T.first || T.tries ? 0.6 : T.b.drops ? 1.6 : 2.2) ? T.S.hand?.(T.b) : null;
  if (!to || (!to.drag && !to.el && !to.f)) return void (h.style.opacity = 0);
  const calm = reducedMotion.matches,
    r = (to.el || $('tuC')).getBoundingClientRect(),
    { b } = T;
  let x = r.left + r.width / 2,
    y = r.top + r.height * 0.62,
    z = 1,
    a = 1;
  if (to.el || to.f) {
    // 누르기: 톡톡
    if (to.f) (x = r.left + (to.f.x / b.W) * r.width), (y = r.top + ((to.f.y + to.f.r * 0.3) / b.H) * r.height);
    z = calm ? 1 : 1 - 0.14 * Math.max(0, Math.sin(T.clock * 7));
  } else {
    // 누른 채 끌어가서 떼기
    const q = ((T.clock * 1000) % 2300) / 2300,
      go = calm ? 1 : Math.max(0, Math.min(1, (q - 0.16) / 0.42)),
      s = go * go * (3 - 2 * go),
      up = calm ? 0 : Math.max(0, Math.min(1, (q - 0.72) / 0.14));
    x = r.left + ((b.x + (to.x - b.x) * s) / b.W) * r.width;
    y = r.top + r.height * 0.5 - up * 16;
    z = 0.88 + up * 0.24;
    a = q < 0.08 && !calm ? q / 0.08 : 1 - Math.max(0, (q - 0.86) / 0.14) * (calm ? 0 : 1);
  }
  h.style.opacity = a;
  h.style.transform = `translate(${(x - 20).toFixed(1)}px,${(Math.min(innerHeight - 58, y)).toFixed(1)}px) scale(${z.toFixed(3)})`;
}

/* ---------- 하이파이브 ---------- */
const tuPal = () => (tu.ch + 1) % CHARS.length;
function tuFive() {
  const e = document.createElement('div');
  e.className = 'five';
  e.innerHTML = '<button aria-label="하이파이브, 손 들기"><canvas></canvas></button><span><b>하이파이브!</b></span><button aria-label="친구의 손" disabled><canvas></canvas></button>';
  $('tuB').append(e);
  drawHand(e.children[0].firstChild, CHARS[tu.ch].c);
  drawHand(e.children[2].firstChild, CHARS[tuPal()].c, true);
}
/** who(0 나, 1 친구)가 손을 든다. 둘 다 들면 마주친다 */
function tuClap(who) {
  const T = tu,
    F = T?.five,
    e = $('tuB').querySelector('.five');
  if (!F || !e || T.won || T.end) return;
  const r = F.press(who, F.k, T.clock, 0);
  if (!r) return;
  T.idle = 0;
  e.children[who ? 2 : 0].classList.add('up');
  sfx('pop', { rate: 1.3 });
  if (r === 'wait') {
    e.querySelector('b').textContent = who ? '친구가 손 들었어요!' : '친구를 기다려요';
    if (!who) tuLater(0.4, () => tuClap(1));
    return;
  }
  const c = document.createElement('div'),
    best = r === 'best';
  e.remove();
  c.className = 'clap' + (best ? ' best' : '');
  c.innerHTML = '<i></i><canvas></canvas><canvas></canvas><b></b>';
  $('tuB').append(c);
  drawHand(c.children[1], CHARS[T.ch].c);
  drawHand(c.children[2], CHARS[tuPal()].c, true);
  c.lastChild.textContent = best ? '딱 맞았어요!' : '짝!';
  tuLater(0.13, () => sfx('clap', { vary: false }));
  tuLater(0.35, () => T.b.cheerUp(best));
  tuLater(1.3, () => (T.good = true));
  buzz([0, 130, 40]);
}

/* ---------- 여는 곳 ---------- */
/** 처음 온 사람: ①②만 짧게 하고 then */
const firstTutor = (then) => openTutor([0, 1], { first: true, then });
const fromStep = (k) => openTutor(TUTOR.map((_, i) => i).slice(k));
/** 아직 안 해 본 첫 단계. 다 해 봤으면 처음부터 */
const nextStep = () => Math.max(0, learn.n.findIndex((n) => !n));
/** 화면이 바뀔 때마다 부른다(showScreen). 경기가 시작되면 하던 연습은 바로 닫힌다 */
function learnScreen(v) {
  if (tu && v !== tu.at) return closeTutor();
  if (v === 'help') {
    for (const e of $('tuMenu').children) e.classList.toggle('did', learn.n[e.dataset.k] > 0), (e.lastChild.textContent = learn.n[e.dataset.k] ? '해 봤어요' : '');
    $('howBtn').textContent = learn.n.every(Boolean) ? '처음부터 다시' : learn.n.some(Boolean) ? '이어서 하기' : '처음부터 하기';
  }
  if (v === 'wait') $('wTut').hidden = !isNew() && !(learn.f && learn.n.includes(0)); // 처음 온 사람과 배우다 만 사람에게만
}
$('tuMenu').innerHTML = TUTOR.map((s, k) => `<button data-k="${k}"><i>${k + 1}</i><span>${s.name}</span><small></small></button>`).join('');
$('tuMenu').onclick = (e) => {
  const k = e.target.closest('[data-k]')?.dataset.k;
  if (k) fromStep(+k);
};
$('howBtn').onclick = $('wTut').onclick = () => fromStep(nextStep());

/* ---------- 경기 중 말풍선: 처음 만난 순간에 한 번만 ---------- */
// 경기는 멈추지 않고, 누르는 것도 가로막지 않는다
//   when 언제, off 이러면 일찍 사라짐, el 가리킬 것. 판을 가리킬 때는 at [가로 0~1, 판의 세로 위치]
const FIRSTS = {
  drag: { when: (g, b) => isNew() && !b.drops, off: (g, b) => b.drops > 0, at: () => [0.5, 180], say: '과일을 끌어서 놓아요' },
  seed: { when: (g, b) => b.pend > 0 && b.pt < 1, off: (g, b) => !b.pend, at: (b) => [0.25, b.line + 40], say: '얼른 귤을 만들어 막아요' },
  five: { when: (g) => g.co?.fv.ph === 1, off: (g) => g.co?.fv.ph !== 1, el: () => $('fv1'), say: '친구와 같이 눌러요' },
  special: { when: (g, b) => b.ch >= 0 && b.sp >= 100 && g.mode !== 'solo', off: (g, b) => b.sp < 100, el: () => $('t1').querySelector('.sp'), say: '필살기가 찼어요! 눌러 봐요' },
  deliver: { when: (g, b) => b.items.includes(10) && !b.sel && !prog.seen?.pick10, off: (g, b) => !!b.sel || !b.items.includes(10), el: (b) => $('t1').children[b.items.indexOf(10) + 1], say: '누르고 나서 보낼 과일을 골라요' },
  rope: { when: () => tugOn() && Math.abs(tugNow()) > 0.2, el: () => $('rope'), at: () => [0.5, 36], say: '밧줄을 다 끌어오면 바로 이겨요' },
};
const tipBox = document.createElement('div');
tipBox.id = 'tuTip';
tipBox.hidden = true;
tipBox.setAttribute('role', 'status');
document.body.append(tipBox);
let tipAt = 0,
  tipOn = null;
function showFirst(key, b) {
  const T = FIRSTS[key],
    e = T.el?.(b),
    r = (e?.offsetWidth ? e : $('c1')).getBoundingClientRect(),
    onBoard = !e?.offsetWidth;
  if (onBoard && !T.at) return false;
  tipBox.textContent = T.say;
  tipBox.hidden = false;
  const w = tipBox.offsetWidth,
    h = tipBox.offsetHeight,
    [px, py] = onBoard ? T.at(b) : [0.5, 0],
    mid = r.left + r.width * px,
    x = Math.max(10, Math.min(innerWidth - w - 10, mid - w / 2)),
    up = !onBoard && r.top - h - 14 > 60, // 가리킬 것의 위쪽에 자리가 있으면 위에
    y = onBoard ? r.top + (py / b.H) * r.height : up ? r.top - h - 14 : r.bottom + 12;
  tipBox.className = up ? '' : 'below';
  tipBox.style.translate = `${Math.round(x)}px ${Math.round(y)}px`;
  tipBox.style.setProperty('--ax', Math.round(Math.max(18, Math.min(w - 18, mid - x))) + 'px');
  tipAt = Date.now();
  tipOn = T;
  learn.t[key] = 1;
  saveLearn();
  return true;
}
setInterval(() => {
  if (!window.gameReady) return; // 느린 인터넷에서는 game.js가 아직 안 왔을 수 있다
  const g = game,
    now = Date.now();
  if (!tipBox.hidden && (!g?.live || g.done || now - tipAt > 3600 || tipOn.off?.(g, g.me))) tipBox.hidden = true;
  if (!g?.live || g.done || g.paused || tu || now - tipAt < 5000) return;
  if (!learn.f && !isNew()) return;
  if (isNew() && g.me.drops > 3 && g.me.merges) return learned(); // 초대받아 바로 시작한 사람: 해 봤으니 다음부터 묻지 않는다
  if (!$('ask').hidden || !$('sndBox').hidden || !$('intro').hidden || document.querySelector('.tip2,.clap')) return;
  for (const k in FIRSTS) if (!learn.t[k] && FIRSTS[k].when(g, g.me) && showFirst(k, g.me)) return;
}, 250);
