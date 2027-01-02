/**
 * 대전 중 덧붙는 화면: 스킬 대상 고르기, 상대 판 크게 보기, 알림 창, 놀이 방법
 */
/* ---------- 알림 창 ---------- */
function notice(title, text) {
  document.querySelector('.notice')?.remove();
  const e = document.createElement('div');
  e.className = 'notice';
  e.setAttribute('role', 'alertdialog');
  e.innerHTML = '<div class="card"><canvas></canvas><b></b><p></p><button class="go">알겠어요</button></div>';
  e.querySelector('b').textContent = title;
  e.querySelector('p').textContent = text;
  document.body.append(e);
  drawIcon(e.querySelector('canvas'), 2, { m: 0 });
  e.querySelector('button').onclick = () => e.remove();
  e.querySelector('button').focus();
}
/** 두 단추로 묻는 알림. go: 눌렀을 때, off: 그만뒀을 때 */
function askCard(title, text, yes, go, off) {
  notice(title, text);
  const e = document.querySelector('.notice'),
    b = e.querySelector('.go'),
    r = document.createElement('div'),
    no = document.createElement('button');
  r.className = 'row2';
  no.className = 'alt';
  no.textContent = '괜찮아요';
  b.textContent = yes;
  b.replaceWith(r);
  r.append(no, b);
  drawIcon(e.querySelector('canvas'), 10, { m: 1 });
  no.onclick = () => (e.remove(), off?.());
  b.onclick = () => (e.remove(), go());
  b.focus();
}

/* ---------- 상대 판 크게 보기 ---------- */
/** 지금 볼 수 있는 상대 판 {fs, W, H, line, n} */
function foeView(id) {
  const g = game;
  if (g.op) return { fs: g.op.fs, W: g.op.W, H: g.op.H, line: g.op.line, n: g.names[1] };
  if (g.party) {
    const o = g.party.find((q) => q.id === id) || g.party.find((q) => !isOut(q.id)) || g.party[0];
    return { fs: o.rf, W: 360, H: 520, line: 86, n: o.n, id: o.id };
  }
  return { fs: g.remote, W: 360, H: 520, line: 86, n: g.names[1] };
}
function togglePeek(id) {
  const g = game;
  if (!g || g.mode === 'solo' || g.two || g.mode === 'local' || g.co?.turn) return;
  g.peek = g.peek && (id == null || g.peek === id) ? null : id ?? 'op';
  sfx('click');
}
$('opp').onclick = () => togglePeek();
/* 3~4명 대전의 상대 칸: 작은 판을 누르면 크게 보고, 나머지를 누르면 그 사람을 노린다. 다시 누르면 차례대로 공격 */
const canAim = () => typeof setTarget === 'function' && !game.me.dead && !game.done;
function aimAt(id) {
  const g = game,
    o = g.party.find((q) => q.id === id);
  if (!o || isOut(id)) return;
  setTarget(id);
  sfx('tick', { rate: 1.3 });
  tell(g.aimAt === id ? `이제 ${o.n}님만 공격해요` : '차례대로 돌아가며 공격해요');
}
$('rivals').onclick = (e) => {
  const b = e.target.closest('button'),
    id = b?.dataset.id;
  if (!b || !game?.party) return;
  if (game.me.dead && !game.done) return void (isOut(id) || (game.watch = id));
  if (canAim() && !e.target.closest('.rb')) aimAt(id);
  else togglePeek(id);
};
$('peekT').onclick = (e) => {
  e.stopPropagation();
  const id = game?.peek;
  if (game?.party && canAim()) aimAt(id);
};
/** 상대 판에서 골라야 하면 판 전체를 덮는 큰 화면으로, 그냥 볼 때는 구석의 작은 창으로 */
function drawPeek() {
  const g = game,
    el = $('peek'),
    s = !g.two && g.mode !== 'local' ? g.me.sel : null,
    need = !!s && SKILLS[s.t].pick[s.got.length] === 'op';
  el.hidden = g.done || !(need || g.peek);
  if (el.hidden) return;
  el.className = need ? 'full' : g.me.dx > g.me.W / 2 ? 'left' : '';
  const v = foeView(g.peek),
    c = $('peekC'),
    box = $('a1').getBoundingClientRect(),
    k = need ? Math.min((box.width - 30) / v.W, (box.height - 90) / v.H) : Math.min(box.width * 0.44, 190) / v.W,
    d = Math.min(2, devicePixelRatio || 1),
    w = Math.round(v.W * k * d),
    h = Math.round(v.H * k * d);
  if (c.width !== w || c.height !== h) (c.width = w), (c.height = h), (c.style.width = v.W * k + 'px'), (c.style.height = v.H * k + 'px');
  setText('peekN', need ? v.n + '의 판' : v.n);
  $('peekT').hidden = need || !g.party || !canAim() || isOut(v.id);
  if (!$('peekT').hidden) setText('peekT', g.aimAt === v.id ? '차례대로 공격' : '이 친구 노리기');
  const x = c.getContext('2d');
  x.setTransform(k * d, 0, 0, k * d, 0, 0);
  x.imageSmoothingQuality = 'high';
  x.drawImage(backdrop(360, 520), 0, 0, v.W, v.H);
  x.strokeStyle = '#ffffffcc';
  x.lineWidth = 4;
  x.setLineDash([2, 11]);
  x.lineCap = 'round';
  x.beginPath();
  x.moveTo(0, v.line);
  x.lineTo(v.W, v.line);
  x.stroke();
  x.setLineDash([]);
  for (const f of v.fs) drawFruit(x, f.l, f.x, f.y, f.r, f.a, { m: f.y - f.r < v.line + 30 ? 8 : 0 });
  if (need) drawPicks(x, { W: v.W, H: v.H, t: g.me.t, sel: s, fs: v.fs }, 'op', v.fs, g.me);
}
$('peek').addEventListener('pointerdown', (e) => {
  if (e.target.closest('button')) return;
  e.preventDefault();
  e.stopPropagation();
  const g = game,
    s = g?.me.sel;
  if (!g) return;
  if (!$('peek').classList.contains('full')) return void (g.peek = null);
  if (!s || g.done) return;
  const v = foeView(g.peek),
    r = $('peekC').getBoundingClientRect(),
    f = fruitAt(v.fs, ((e.clientX - r.left) / r.width) * v.W, ((e.clientY - r.top) / r.height) * v.H, (q) => g.me.canPick(q, SKILLS[s.t]));
  if (f) g.me.pickFor('op', f), sfx('pop'), buzz(8);
  else tellWhy(v.fs, ((e.clientX - r.left) / r.width) * v.W, ((e.clientY - r.top) / r.height) * v.H, SKILLS[s.t]);
});

/* ---------- 고르기: 안내 띠와 손가락 ---------- */
const HELP_PICK = { key: 'help', min: 0, max: HELP.max };
/** 고를 수 없는 까닭을 짧게. 고를 수 있으면 빈 글자 */
function whyNot(f, S) {
  if (f.l === SEED) return '씨앗은 고를 수 없어요';
  if (f.l > SEED) return '아이템은 고를 수 없어요';
  if (f.l > S.max) return `${FRUITS[f.l][0]}은 너무 커요. ${FRUITS[S.max][0]}까지 돼요`.replace(/^(사과|배|복숭아|딸기|체리|블루베리|자두)은/, '$1는');
  if (f.l < S.min) return `너무 작아요. ${FRUITS[S.min][0]}부터 돼요`;
  if (f.gift > 0 && S.key === 'deliver') return '방금 온 과일이에요. 조금 뒤에 돼요';
  return '아직 자라는 중이에요. 잠깐 뒤에 눌러요';
}
let whyAt = 0;
/** 고를 수 없는 과일을 눌렀으면 까닭을 띠에 보여 준다 */
function tellWhy(list, X, Y, S) {
  const f = fruitAt(list, X, Y, (q) => !q.gone);
  setText('pickW', f ? whyNot(f, S) : '하얀 고리가 있는 과일을 눌러요');
  whyAt = performance.now();
  const el = $('pickBar');
  el.classList.remove('bad');
  void el.offsetWidth;
  el.classList.add('bad');
  sfx('thud', { vol: 0.8 });
}
const PICK_HINT = { deliver: '작은 과일만 보낼 수 있어요', fish: '상대 과일을 하나 가져와요', swap: '내 것과 상대 것을 바꿔요', split: '큰 과일을 둘로 나눠요', move: '두 과일의 자리를 바꿔요', help: '친구에게 필요한 것을 보내요' };
function drawPickBar() {
  const g = game,
    b = g.me.sel || g.me.sendSel ? g.me : g.op && (g.two || g.mode === 'local') && (g.op.sel || g.op.sendSel) ? g.op : null,
    el = $('pickBar'),
    was = el.hidden;
  el.hidden = !b || g.done;
  if (el.hidden) return void $('hand').setAttribute('hidden', '');
  el.classList.toggle('up', b === g.op);
  if (was) document.querySelector('.tip2')?.remove(), (whyAt = 0), (handAt = 0), keepBack();
  const s = b.sel,
    S = s ? SKILLS[s.t] : HELP_PICK,
    k = s ? s.t : 'h';
  if (el.dataset.k !== String(k) || was) (el.dataset.k = k), s ? drawAnyItem($('pickC'), s.t) : drawIcon($('pickC'), 1, { m: 1 });
  setText('pickT', s ? S.ask[s.got.length] : '친구에게 보낼 과일을 눌러요');
  if (performance.now() - whyAt > 1900) el.classList.remove('bad'), setText('pickW', PICK_HINT[S.key] || '');
  setText('pickS', s ? Math.max(0, Math.ceil(s.left)) + '초' : '');
  $('pickL').parentNode.hidden = !s;
  if (s) $('pickL').style.width = Math.max(0, (s.left / S.time) * 100) + '%';
  pointHand(b, S);
}
/** 손가락 그림이 고를 수 있는 과일을 하나씩 짚어 준다. 한 번이라도 골라 본 사람에게는 처음 2초만 */
let handAt = 0;
function pointHand(b, S) {
  const h = $('hand'),
    now = performance.now(),
    s = b.sel;
  handAt ||= now;
  const flip = b === game.op, // 한 폰 대전의 위쪽 사람에게는 손가락을 그리지 않는다(뒤집힌 판)
    side = s ? S.pick[s.got.length] : 'me',
    foe = side === 'op',
    done = (prog.seen ||= {})['pick' + (s ? s.t : 'h')];
  if (flip || (foe && game.mode === 'local') || (done && now - handAt > 2000)) return void h.setAttribute('hidden', '');
  const v = foe ? foeView(game.peek) : b,
    c = foe ? $('peekC') : $('c1'),
    list = v.fs.filter((f) => b.canPick(f, S) && !s?.got.includes(f)).sort((p, q) => p.x - q.x),
    f = list[Math.floor((now - handAt) / 1500) % Math.max(1, list.length)];
  if (!f) return void h.setAttribute('hidden', '');
  const r = c.getBoundingClientRect(),
    x = r.left + (f.x / v.W) * r.width - 16,
    y = r.top + ((f.y + (f.r || RADIUS[f.l]) * 0.35) / v.H) * r.height;
  h.removeAttribute('hidden');
  h.style.translate = `${x.toFixed(0)}px ${Math.min(innerHeight - 56, y).toFixed(0)}px`;
}
const picked = (t) => {
  if (!(prog.seen ||= {})['pick' + t]) (prog.seen['pick' + t] = 1), saveProg();
};
$('pickX').onclick = () => {
  for (const b of [game?.me, game?.op]) b && (b.cancelSkill(), (b.sendSel = false));
};
/**
 * 판을 눌렀을 때 고르는 중이면 과일을 고른다. 처리했으면 true(이때는 과일을 떨어뜨리지 않는다)
 * b는 누른 판, X·Y는 판 좌표
 */
function touchPick(b, X, Y) {
  const g = game,
    foe = b === g.me ? g.op : g.me;
  if (b.labSel) {
    const f = fruitAt(b.fs, X, Y, (q) => q.l <= 10);
    if (f && b.labPick(f)) sfx('pop', { rate: 1.2 }), buzz(8);
    return true;
  }
  if (b.sendSel) {
    const f = fruitAt(b.fs, X, Y, (q) => b.canPick(q, { key: 'help', min: 0, max: HELP.max }));
    if (f && b.sendHelp(f)) (b.sendSel = false), picked('h'), sfx('deliver');
    else if (!f) tellWhy(b.fs, X, Y, HELP_PICK);
    return true;
  }
  // 한 폰 대전: 상대가 고르는 중이고 이 판에서 골라야 하면 이 판을 누른 것이 상대의 선택이다
  for (const [p, side] of [[b, 'me'], [foe, 'op']]) {
    const s = p?.sel;
    if (!s || (side === 'op' && g.mode !== 'local')) continue;
    if (SKILLS[s.t].pick[s.got.length] !== side) {
      if (side === 'me') return true;
      continue;
    }
    const f = fruitAt(b.fs, X, Y, (q) => p.canPick(q, SKILLS[s.t]) && !s.got.includes(q));
    const t = s.t;
    if (f && p.pickFor(side, f)) sfx('pop'), buzz(8), picked(t);
    else if (!f) tellWhy(b.fs, X, Y, SKILLS[t]);
    return true;
  }
  return false;
}

/* ---------- 놀이 방법(상황별 도움말) ---------- */
let helpTab = 'basic';
const HELPS = {
  basic: '기본',
  item: '아이템',
  skill: '팡팡',
  friend: '친구들',
};
function openHelp(tab = helpTab) {
  helpTab = tab;
  showScreen('help');
  for (const b of $('hpTabs').children) b.setAttribute('aria-pressed', b.dataset.t === tab);
  for (const k in HELPS) $('hp-' + k).hidden = k !== tab;
}
$('hpTabs').innerHTML = Object.entries(HELPS).map(([k, n]) => `<button data-t="${k}">${n}</button>`).join('');
$('hpTabs').onclick = (e) => {
  const t = e.target.closest('[data-t]')?.dataset.t;
  if (t) openHelp(t);
};
$('hpBack').onclick = () => showScreen('home');
$('mHelp').onclick = () => openHelp('basic');
$('skills').innerHTML = Object.keys(SKILLS).map((k) => `<div><canvas data-i="${k}"></canvas><p><b>${SKILLS[k].name}</b>${SKILLS[k].desc}</p></div>`).join('');
