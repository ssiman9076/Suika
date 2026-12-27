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
  if (f) g.me.pickFor('op', f), sfx('pop');
});

/* ---------- 고르기: 안내 띠와 손가락 ---------- */
function drawPickBar() {
  const g = game,
    b = g.me.sel || g.me.sendSel ? g.me : g.op && (g.two || g.mode === 'local') && (g.op.sel || g.op.sendSel) ? g.op : null,
    el = $('pickBar');
  el.hidden = !b || g.done;
  if (!b) return;
  el.classList.toggle('up', b === g.op);
  document.querySelector('.tip2')?.remove();
  const s = b.sel;
  setText('pickT', s ? SKILLS[s.t].ask[s.got.length] : '친구에게 보낼 과일을 눌러요');
  setText('pickS', s ? Math.max(0, Math.ceil(s.left)) + '초' : '');
}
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
    if (f && b.sendHelp(f)) b.sendSel = false;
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
    if (f && p.pickFor(side, f)) sfx('pop'), buzz(8);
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
