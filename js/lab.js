/**
 * 과일 연구소 화면: 조합 단추, 미리보기, 처음 발견했을 때의 연출, 발견 도감. 규칙은 rules.js에 있다
 */
/* ---------- 발견 기록(이 기기에만) ---------- */
// lab은 연구소 조합, 협동에서 열린 수박(fp-coop)과는 따로 둔다: 이름이 같은 황금수박도 출처가 다르다
const cleanDex = (o) => {
  const lab = {};
  if (o && o.v === 1 && o.lab && typeof o.lab === 'object') for (const r of RECIPES) if (Number.isFinite(o.lab[r.id]?.at)) lab[r.id] = { at: o.lab[r.id].at, n: Math.max(1, o.lab[r.id].n | 0) };
  return { v: 1, lab };
};
const dexNow = () => cleanDex(store.get('fp-dex', null));
/** 발견을 적는다. 처음이면 true. 발견 날짜는 처음 것만 남는다 */
function recordFound(id, now = Date.now()) {
  const d = dexNow(),
    first = !d.lab[id];
  d.lab[id] = first ? { at: now, n: 1 } : { ...d.lab[id], n: d.lab[id].n + 1 };
  store.set('fp-dex', d);
  return first;
}
const dateText = (t) => {
  const d = new Date(t);
  return `${d.getFullYear()}.${d.getMonth() + 1}.${d.getDate()}`;
};

/* ---------- 조합 단추와 미리보기 ---------- */
/** 필살기 단추 자리에 플라스크 게이지를 그린다 */
function drawLabButton(i, b) {
  const btn = $('t' + i).querySelector('.sp'),
    p = Math.floor(b.lab),
    key = 'lab' + p + !!b.labSel;
  if (btn.dataset.k === key) return;
  btn.dataset.k = key;
  btn.dataset.ch = 'lab';
  btn.style.setProperty('--c', '#12a594');
  btn.style.setProperty('--p', p + '%');
  const c = btn.querySelector('canvas');
  drawFlask(c, p / 100);
  if (p >= 100 && !btn.classList.contains('ready')) bounceElement(btn);
  btn.classList.toggle('ready', p >= 100);
  btn.setAttribute('aria-label', p >= 100 ? '두 과일 조합하기' : `조합 게이지 ${p}%`);
}
function drawFlask(c, v) {
  const s = (c.width = c.height = 132),
    g = c.getContext('2d');
  g.scale(s / 100, s / 100);
  g.lineJoin = g.lineCap = 'round';
  const body = () => {
    g.beginPath();
    g.moveTo(40, 14);
    g.lineTo(40, 40);
    g.lineTo(17, 78);
    g.quadraticCurveTo(12, 90, 26, 90);
    g.lineTo(74, 90);
    g.quadraticCurveTo(88, 90, 83, 78);
    g.lineTo(60, 40);
    g.lineTo(60, 14);
  };
  g.save();
  body();
  g.fillStyle = '#e9fbf8';
  g.fill();
  g.clip();
  const y = 88 - v * 46,
    f = g.createLinearGradient(0, y, 0, 90);
  f.addColorStop(0, v >= 1 ? '#ff8fb0' : '#5fe0cf');
  f.addColorStop(1, v >= 1 ? '#ff5d73' : '#12a594');
  g.fillStyle = f;
  g.fillRect(0, y, 100, 90);
  g.fillStyle = '#ffffffb0';
  for (const [x, dy, r] of [[38, 12, 5], [58, 22, 4], [48, 32, 3]]) g.beginPath(), g.arc(x, y + dy, r, 0, TAU), g.fill();
  g.restore();
  body();
  g.strokeStyle = '#0b6f64';
  g.lineWidth = 6;
  g.stroke();
  g.beginPath();
  g.moveTo(34, 13);
  g.lineTo(66, 13);
  g.stroke();
  g.strokeStyle = '#ffffffcc';
  g.lineWidth = 5;
  g.beginPath();
  g.moveTo(34, 62);
  g.lineTo(27, 74);
  g.stroke();
}
/** 고르는 동안 판 아래에 뜨는 카드 */
function drawLabBox() {
  const two = game.two,
    b = game.me.labSel ? game.me : two && game.op?.labSel ? game.op : null,
    el = $('labBox');
  el.hidden = !b || game.done;
  if (!b) return;
  el.classList.toggle('up', !!two && b === game.op);
  const look = b.labLook(),
    s = b.labSel.got,
    key = s.map((f) => f.id + ':' + f.l + (f.gone ? 'x' : '')).join() + '|' + (look.r?.id || look.why) + '|' + look.warn + '|' + (game.mode === 'solo' ? '' : Math.ceil(b.labSel.left));
  if (el.dataset.k === key) return;
  el.dataset.k = key;
  el.classList.toggle('wait', s.length < 2); // 고르는 동안에는 과일을 가리지 않게 작게
  const known = look.r && dexNow().lab[look.r.id];
  el.innerHTML = `<div class="mix"><i></i><b>+</b><i></i><b>=</b><i class="out${look.r ? '' : ' no'}"></i></div><p></p><small></small><div class="btns"><button class="alt" data-l="x">취소</button><button class="go" data-l="ok"${look.r ? '' : ' disabled'}>조합하기</button></div>`;
  const slot = el.querySelectorAll('.mix i');
  [0, 1].forEach((k) => {
    if (!s[k] || s[k].gone) return;
    const c = document.createElement('canvas');
    slot[k].append(c);
    drawIcon(c, s[k].l, { m: 1 });
  });
  if (look.r) {
    const c = document.createElement('canvas');
    slot[2].append(c);
    drawIcon(c, look.r.art, { m: 1 });
    if (!known) slot[2].classList.add('mys');
    slot[2].style.setProperty('--c', GRADES[look.r.g][1]);
    el.children[1].innerHTML = `<em style="background:${GRADES[look.r.g][1]}">${GRADES[look.r.g][0]}</em> ${known ? look.r.name : '새로운 과일!'}`;
    el.children[2].textContent = look.warn ? look.warn + '. 그래도 조합할 수는 있어요' : look.r.eff;
    el.children[2].className = look.warn ? 'warn' : '';
  } else {
    el.children[1].textContent = look.why;
    el.children[2].textContent = s.length === 2 ? '조합 게이지는 그대로 있어요' : '이미 고른 과일을 누르면 빠져요';
  }
}
$('labBox').onclick = (e) => {
  const k = e.target.closest('[data-l]')?.dataset.l,
    b = game?.me.labSel ? game.me : game?.op;
  if (!k || !b?.labSel) return;
  if (k === 'x') b.labCancel();
  else b.labConfirm();
};
/** 조합에 성공했을 때 부른다(한 조합에 한 번) */
function onDiscover(b, R) {
  const first = recordFound(R.id);
  if (game?.mode !== 'solo') jingle('turn');
  if (first) {
    const g = game;
    setTimeout(() => game === g && showFound({ art: R.art, name: R.name, tag: GRADES[R.g][0], color: GRADES[R.g][1], text: R.eff, quick: g.mode !== 'solo' }), 900);
  }
}
/** 처음 만난 과일을 크게 보여 준다. 대전 중에는 짧게 지나간다 */
function showFound({ art, name, tag, color, text, quick, quiet }) {
  document.querySelector('.found')?.remove();
  const e = document.createElement('div');
  e.className = 'found' + (quick ? ' brief' : '');
  e.style.setProperty('--c', color);
  e.setAttribute('role', 'dialog');
  e.innerHTML = `<div class="card"><small>새로운 발견!</small><canvas></canvas><em></em><b></b><p></p>${quick ? '' : '<button class="go">좋아요</button>'}</div>`;
  e.querySelector('em').textContent = tag;
  e.querySelector('b').textContent = name;
  e.querySelector('p').textContent = text;
  document.body.append(e);
  drawIcon(e.querySelector('canvas'), art, { m: 1 });
  if (!quiet) jingle('record');
  const g = game;
  if (g?.mode === 'solo' && !g.done) g.paused = true;
  const bye = () => {
    e.remove();
    if (g) g.paused = false;
  };
  if (quick) setTimeout(bye, 1900);
  else {
    if (!quiet) confetti();
    e.querySelector('button').onclick = bye;
    e.querySelector('button').focus();
  }
}

/* ---------- 도감 ---------- */
function drawLabStrip(el) {
  const d = dexNow().lab;
  el.innerHTML = `<h2>발견한 과일 <em>${Object.keys(d).length} / ${RECIPES.length}</em></h2><div class="stg six">${RECIPES.map((r) => `<div class="${d[r.id] ? 'on' : 'no'}"><canvas></canvas><b>${d[r.id] ? r.name : '???'}</b></div>`).join('')}</div>`;
  el.querySelectorAll('canvas').forEach((c, i) => drawIcon(c, RECIPES[i].art, { m: 1 }));
}
let foundFilter = 'all';
/** 도감의 '발견' 칸: 연구소 조합 6가지와 협동 수박 4가지. 출처를 함께 적는다 */
function drawFoundDex(el) {
  const d = dexNow().lab,
    g = growth(),
    items = [
      ...RECIPES.map((r) => ({ art: r.art, name: r.name, g: r.g, on: !!d[r.id], from: '연구소', sub: d[r.id] ? `${FRUITS[r.a][0]} + ${FRUITS[r.b][0]} · ${r.eff}` : r.hint, date: d[r.id] ? `${dateText(d[r.id].at)} 처음 발견 · ${d[r.id].n}번 조합` : '' })),
      ...STAGES.map((s, i) => ({ art: s.art, name: s.name, g: Math.min(4, i + 1), on: g.stars >= s.need, from: '협동', sub: g.stars >= s.need ? `별 ${s.need}개로 함께 키웠어요. 모으는 과일이라 효과는 없어요` : s.hint, date: g.at[s.id] ? dateText(g.at[s.id]) + ' 처음 만남' : '' })),
      ...fusedItems(),
    ],
    ok = { all: () => true, on: (q) => q.on, no: (q) => !q.on, lab: (q) => q.from === '연구소', coop: (q) => q.from === '협동', duo: (q) => q.from === '둘이서' }[foundFilter],
    list = items.filter(ok);
  el.className = 'dxa';
  el.innerHTML =
    `<p class="sub">${items.filter((q) => q.on).length} / ${items.length}가지 발견</p><div class="flt">${[['all', '전체'], ['on', '발견함'], ['no', '아직'], ['lab', '연구소'], ['coop', '협동'], ['duo', '둘이서']].map(([k, n]) => `<button data-ff="${k}" aria-pressed="${k === foundFilter}">${n}</button>`).join('')}</div>` +
    (list.length ? '' : '<p class="sub none">여기에 맞는 과일이 없어요</p>') +
    list.map((q) => `<div class="${q.on ? '' : 'no sil'}"${q.fz && q.on ? ` data-fz="${q.fz}" role="button" tabindex="0"` : ''}><canvas></canvas><div><b>${q.on ? q.name : '???'} <span class="gr" style="background:${GRADES[q.g][1]}">${GRADES[q.g][0]}</span></b><small>${q.on ? '' : '힌트: '}${q.sub}</small><i>${q.from}${q.date ? ' · ' + q.date : ''}</i></div></div>`).join('');
  el.querySelectorAll('canvas').forEach((c, i) => drawIcon(c, list[i].art, { m: 1 }));
  el.querySelectorAll('[data-fz]').forEach((e) => (e.onclick = e.onkeydown = (ev) => (!ev.key || ev.key === 'Enter' || ev.key === ' ') && showFused(e.dataset.fz)));
}
