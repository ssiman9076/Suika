/**
 * 친구와 쌓는 이야기의 화면: 친구 한 사람의 라이벌 기록과 단짝 단계, 단짝 보상, 기념 카드. 규칙은 js/bond-rules.js
 * 보상은 모두 눈으로 보는 것뿐이라 경기의 유불리에는 아무 영향이 없다
 */
const fusedWith = (s) => Object.entries(growth().fu || {}).filter(([, v]) => (v.p && s.keys.concat(s.ids || []).includes(v.p)) || (!v.p && v.n && v.n === s.n));
/** 이 사람과의 단짝 단계. s는 people.js의 합계(friendOf, friendsList) */
const bondWith = (s) => bondOf(s ? bondXp(s.r, s.co || {}) : 0);
const bondLvNow = () => (match.pal ? bondWith(friendOf(match.pal)).lv : 1);

/* ---------- 기록하기 ---------- */
/** 온라인 1대1 한 경기가 끝났다 */
function storyDuel(w, left) {
  const g = game;
  if (match.quick || !g) return;
  const who = foeNow(),
    low = Math.max(0, -(g.low || 0), series.low || 0);
  editRec(who, (e) => {
    e.x = addDuel(e.x, { at: Date.now(), w, my: series.chars[0], his: series.chars[1], gap: g.me.score - (g.rs | 0), low: left ? 0 : low, streak: e.st?.w === 0 ? e.st.n : 0, week: weekNo() });
  });
}
/** 온라인 협동 한 판이 끝났다 */
function storyTeam(win) {
  const g = game,
    c = g?.co;
  if (!c || g.net !== 'online') return;
  const p = findPeer(match.host ? match.guest : match.to)?.presence,
    who = p?.nick ? whoOf(p) : match.pal;
  if (!who) return;
  const was = bondWith(friendOf(who)).lv,
    // 함께 만들기의 친구는 그림만 보므로 방장이 알려 준 수를 쓴다
    t = teamCount([c.turn && !match.host ? c.all || {} : boardCount(g.me), (!c.turn && c.his) || {}]),
    now = editRec(who, (e) => {
      const co = (e.co ||= { m: 0, l: 0, w: 0 }),
        add = (k, n) => n > 0 && (co[k] = (co[k] || 0) + Math.min(5000, Math.trunc(n)));
      add('m', t.m), add('l', t.l), add('w', t.w), add('p', 1), add('t', g.t), add('h', c.fives), add('c', win ? 1 : 0);
      e.at = Date.now();
      e.x = addTeam(e.x, { at: Date.now(), his: series.chars[1], combo: c.topCombo | 0 });
    });
  bondNews(who, was, now);
}
/** 단짝 단계가 올랐으면 알린다 */
function bondNews(who, was, s) {
  const b = bondWith(s);
  if (b.lv > was) tellNews(`${who.n}님과 더 가까워졌어요`, `${b.name} · ${BOND[b.lv - 1].gift}`, 7);
}

/* ---------- 경기에서 보이는 단짝 보상 ---------- */
/** 온라인으로 단짝과 놀 때: 3단계 승리 포즈, 4단계 이모티콘, 5단계 하트 합체, 6단계 커플 왕관 */
function wearBond() {
  const g = game;
  if (!g) return;
  const on = g.mode === 'online' || g.net === 'online',
    p = on && !match.quick && !g.party ? findPeer(match.host ? match.guest : match.to)?.presence : null;
  if (p?.nick) match.pal = whoOf(p);
  g.bond = p ? bondWith(friendOf(whoOf(p))).lv : 0;
  for (const id of ['mine', 'opp']) $(id).classList.toggle('duo', g.bond >= 6);
  $('ebox').classList.toggle('bond', g.bond >= 4);
}

/* ---------- 친구 한 사람의 화면 ---------- */
const spanText = (sec) => (sec >= 3600 ? `${Math.floor(sec / 3600)}시간 ${Math.floor((sec % 3600) / 60)}분` : `${Math.floor(sec / 60)}분`);
const dayText = (t) => new Date(t).toLocaleDateString('ko-KR', { year: 'numeric', month: 'long', day: 'numeric' });
/** 두 사람의 대표 캐릭터 [나, 친구] */
function pairChars(s) {
  const f = foeFacts(s.x),
    x = cleanStory(s.x);
  return [myChar, CHARS[f.main] ? f.main : CHARS[x.ch] ? x.ch : 3]; // 새 버전에서 생긴 캐릭터의 기록을 옛 버전이 읽을 수도 있다
}
function openPal(key, tab = 'bond') {
  const s = friendsList().find((q) => q.key === key);
  if (!s) return;
  document.querySelector('.palbox')?.remove();
  const e = document.createElement('div'),
    b = bondWith(s),
    chars = pairChars(s);
  e.className = 'palbox';
  e.setAttribute('role', 'dialog');
  e.setAttribute('aria-label', s.n + '님과의 기록');
  e.innerHTML = `<div class="card"><div class="duohead bd${b.lv}"><canvas></canvas><i aria-hidden="true">♥</i><canvas></canvas><b></b><em></em></div><u class="bar"><s style="width:${(b.p * 100).toFixed(1)}%"></s></u><small class="nx"></small><div class="tabs"><button data-t="bond">단짝</button><button data-t="duel">라이벌</button></div><div class="pbody"></div><div class="row2"><button class="alt" data-a="close">닫기</button><button class="go" data-a="card">기념 카드</button></div></div>`;
  document.body.append(e);
  e.querySelectorAll('.duohead canvas').forEach((c, i) => drawChar(c, chars[i], 1));
  e.querySelector('.duohead b').textContent = `${myNick()} · ${s.n}`;
  e.querySelector('.duohead em').textContent = `${b.lv}단계 ${b.name}`;
  e.querySelector('.nx').textContent = b.to ? `${b.to - b.xp}만큼 더 놀면 '${BOND[b.lv].name}' · ${BOND[b.lv].gift}` : '가장 높은 단계예요!';
  const show = (t) => {
    for (const q of e.querySelectorAll('.tabs button')) q.setAttribute('aria-pressed', q.dataset.t === t);
    (t === 'bond' ? drawBond : drawRival)(e.querySelector('.pbody'), s, b);
  };
  const close = () => {
    e.remove();
    removeEventListener('keydown', esc_);
  };
  const esc_ = (ev) => (ev.key === 'Escape' || !e.isConnected) && close();
  addEventListener('keydown', esc_);
  e.onclick = (ev) => {
    const q = ev.target.closest('button')?.dataset;
    if (ev.target === e || q?.a === 'close') close();
    else if (q?.t) show(q.t);
    else if (q?.a === 'card') shareDuoCard(s);
  };
  show(tab);
  e.querySelector('[data-a=close]').focus({ preventScroll: true });
  keepBack();
}
const cell = (v, k) => `<div><b>${v}</b><span>${k}</span></div>`;
function drawBond(el, s, b) {
  const co = s.co || {},
    x = cleanStory(s.x),
    fu = fusedWith(s),
    kinds = FUSIONS.filter((f) => fu.some(([k]) => k.startsWith(f.id + '|'))),
    days = x.d ? Math.floor((Date.now() - x.d) / 864e5) + 1 : 0;
  el.innerHTML =
    `<div class="cells">${cell(x.d ? `${days}일째` : '-', '처음 만난 날부터')}${cell(co.t ? spanText(co.t) : '-', '함께한 시간')}${cell((co.c | 0) + '번', '협동 미션 성공')}${cell((co.s | 0) + (co.g | 0) + '번', '서로 구한 수')}${cell((co.h | 0) + '번', '하이파이브')}${cell((co.w | 0) + '개', '함께 만든 수박')}${cell(x.cc ? x.cc + '콤보' : '-', '최고 협동 콤보')}${cell((co.m | 0).toLocaleString() + '번', '함께한 합체')}</div>` +
    `<p class="sub">${x.d ? `${dayText(x.d)}에 처음 만났어요${(co.s | 0) + (co.g | 0) ? ` · 내가 ${co.s | 0}번, 친구가 ${co.g | 0}번 구해 줬어요` : ''}` : '다음에 같이 놀면 여기에 추억이 쌓여요'}</p>` +
    `<h3>함께 발견한 특별한 과일 <em>${kinds.length}/${FUSIONS.length}</em></h3><div class="fzs">${FUSIONS.map((f) => `<span class="${kinds.includes(f) ? '' : 'no'}"><canvas></canvas><small>${kinds.includes(f) ? f.name : '???'}</small></span>`).join('')}</div>` +
    `<h3>단짝 선물</h3><ol class="gifts">${BOND.map((q, i) => `<li class="${i < b.lv ? 'on' : ''}"><b>${q.name}</b><span>${q.gift}</span><em>${i < b.lv ? '열렸어요' : `${i + 1}단계`}</em></li>`).join('')}</ol>`;
  el.querySelectorAll('.fzs canvas').forEach((c, i) => drawIcon(c, FUSIONS[i].art, { m: 1 }));
}
function drawRival(el, s) {
  const [w, l, d] = s.r,
    n = w + l + d,
    x = cleanStory(s.x),
    F = foeFacts(x),
    wk = x.wk[0] === weekNo() ? x.wk : [0, 0, 0, 0],
    who = (c) => (c >= 0 && CHARS[c] ? CHARS[c].name : '-');
  el.innerHTML =
    `<p class="nick2"></p><div class="vs"><b>${w}</b><u><s style="width:${n ? ((w + d / 2) / n) * 100 : 50}%"></s></u><b>${l}</b></div><p class="sub">${n ? `${recordText(s.r)} · ${n}판` : '아직 겨룬 적이 없어요'}</p>` +
    `<h3>최근 ${Math.max(x.h.length, 0)}경기</h3><div class="last10">${x.h.length ? [...x.h].reverse().map(([t, r, , his, gap]) => `<i class="r${r}" title="${dateText(t)}" aria-label="${dateText(t)} ${['이김', '짐', '비김'][r]}${Number.isFinite(gap) ? ` ${Math.abs(gap)}점 차` : ''}">${['승', '패', '무'][r]}<canvas data-c="${his | 0}"></canvas></i>`).join('') : '<p class="sub">다음 대전부터 여기에 남아요</p>'}</div>` +
    `<div class="cells">${cell(x.bs ? x.bs + '연승' : '-', '내 최대 연승')}${cell(x.cb >= 10 ? x.cb + '점' : '-', '가장 큰 역전')}${cell(who(F.main), '친구의 주력 캐릭터')}${cell(who(F.hard), '내가 자주 지는 캐릭터')}${cell(`${wk[1]}승 ${wk[2]}패`, '이번 주')}${cell(streakText(s.st) || '-', '지금')}</div>` +
    `<button class="go" data-go>${s.st?.w === 1 || l > w ? '복수전 하러 가기' : '한 판 더 겨루기'}</button><p class="sub">${ACCOUNT.ready ? '방을 만들어 초대하거나 친구 목록에서 불러요' : '방을 만들어 링크를 보내면 바로 겨뤄요'}</p>`;
  el.querySelector('.nick2').textContent = `“${rivalTitle(s.r, x, s.co || {})}”`;
  el.querySelectorAll('.last10 canvas').forEach((c) => drawChar(c, Math.min(CHARS.length - 1, +c.dataset.c), 0));
  el.querySelector('[data-go]').onclick = (ev) => {
    ev.stopPropagation();
    document.querySelector('.palbox')?.remove();
    if (view !== 'wait') $('mOnline').click(); // 이미 그 친구와 한 방에 있으면 기록만 닫는다
  };
}

/* ---------- 기념 카드 ---------- */
/** 단계마다 다른 배경색 [위, 아래, 무늬] */
const BOND_BG = [['#ffe9c8', '#ffd3a0', '#ffffff'], ['#d9f4c4', '#9fdc8a', '#ffffff'], ['#ffdbe6', '#ffb0c8', '#ffffff'], ['#d9e8ff', '#a9c6ff', '#ffffff'], ['#ffe3c9', '#ff9fae', '#fff3a8'], ['#3b2f80', '#8a5cc8', '#ffe27a']];
function duoCard(s) {
  const W = 1080,
    H = 1350,
    c = document.createElement('canvas'),
    g = c.getContext('2d'),
    b = bondWith(s),
    [c0, c1, dot] = BOND_BG[b.lv - 1],
    co = s.co || {},
    x = cleanStory(s.x),
    dark = b.lv === 6,
    ink = dark ? '#fff6e0' : '#4a2a1c';
  c.width = W;
  c.height = H;
  const bg = g.createLinearGradient(0, 0, 0, H);
  bg.addColorStop(0, c0);
  bg.addColorStop(1, c1);
  g.fillStyle = bg;
  g.fillRect(0, 0, W, H);
  const k = brushes(g);
  for (let i = 0; i < 46; i++) {
    const px = ((i * 0.618) % 1) * W,
      py = ((i * 0.3247) % 1) * H,
      r = 8 + (i % 5) * 5;
    g.globalAlpha = 0.5;
    if (b.lv >= 6) k.spark(px, py, r, dot);
    else if (b.lv === 2) k.leaf(px, py, i, r * 2.4, r * 0.7);
    else if (b.lv >= 3) k.heart(px, py, r, dot);
    else k.ell(px, py, r * 0.7, r * 0.7, dot);
  }
  g.globalAlpha = 1;
  const text = (t, y, size, col = ink, line) => {
    g.font = gameFont(size);
    g.textAlign = 'center';
    let z = size;
    while (g.measureText(t).width > W - 140 && z > 20) g.font = gameFont((z -= 4));
    if (line) (g.lineWidth = size * 0.22), (g.lineJoin = 'round'), (g.strokeStyle = line), g.strokeText(t, W / 2, y);
    g.fillStyle = col;
    g.fillText(t, W / 2, y);
  };
  text('후르츠팡팡', 128, 56);
  text(b.name, 232, 92, '#ffffff', dark ? '#c9760a' : '#e0567a');
  g.fillStyle = dark ? '#ffffff24' : '#ffffffb8';
  g.beginPath();
  g.roundRect(70, 290, W - 140, 470, 60);
  g.fill();
  pairChars(s).forEach((ch, i) => {
    const t = document.createElement('canvas');
    t.style.cssText = 'position:fixed;left:-999px;width:330px;height:330px';
    document.body.append(t);
    drawChar(t, ch, 1);
    g.drawImage(t, i ? W / 2 + 60 : W / 2 - 390, 330, 330, 330);
    t.remove();
  });
  k.heart(W / 2, 500, 52, '#ff5f86', '#a81f4c', 12);
  text(`${myNick()} ♥ ${s.n}`, 720, 58);
  const rows = [
    [x.d ? `${Math.floor((Date.now() - x.d) / 864e5) + 1}일째` : '오늘부터', '함께한 날'],
    [co.t ? spanText(co.t) : '-', '함께한 시간'],
    [`${co.c | 0}번`, '협동 미션 성공'],
    [`${(co.s | 0) + (co.g | 0)}번`, '서로 구한 수'],
    [`${co.w | 0}개`, '함께 만든 수박'],
    [`${s.r[0] + s.r[1] + s.r[2]}판`, '겨룬 경기'],
  ];
  rows.forEach(([v, t], i) => {
    const px = W * (0.2 + (i % 3) * 0.3),
      py = 880 + Math.floor(i / 3) * 170;
    g.textAlign = 'center';
    g.fillStyle = ink;
    g.font = gameFont(v.length > 7 ? 42 : 58);
    g.fillText(v, px, py);
    g.globalAlpha = 0.75;
    g.font = gameFont(32);
    g.fillText(t, px, py + 50);
    g.globalAlpha = 1;
  });
  const fu = fusedWith(s),
    kinds = FUSIONS.filter((f) => fu.some(([q]) => q.startsWith(f.id + '|')));
  kinds.forEach((f, i) => drawFruit(g, f.art, W / 2 + (i - (kinds.length - 1) / 2) * 128, 1200, 50, 0, { m: 1, k: 1 }));
  text(dayText(Date.now()), H - 50, 32);
  return c;
}
/** 저장하거나 공유하는 것은 사람이 단추를 눌렀을 때만 */
async function shareDuoCard(s) {
  const blob = await new Promise((ok) => duoCard(s).toBlob(ok, 'image/png')),
    f = new File([blob], `후르츠팡팡 단짝 카드 ${dayKey()}.png`, { type: 'image/png' });
  if (navigator.canShare?.({ files: [f] }))
    try {
      return await navigator.share({ files: [f], title: '후르츠팡팡 단짝 카드' });
    } catch (e) {
      if (e.name === 'AbortError') return;
    }
  const a = document.createElement('a');
  a.href = URL.createObjectURL(f);
  a.download = f.name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 5000);
  toast('기념 카드', '사진으로 저장했어요', 7);
}
