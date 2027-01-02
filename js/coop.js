/**
 * 협동 화면과 온라인: 함께 만들기(coop, 한 판을 번갈아)와 서로 돕기(help, 각자 판에서 주고받기)
 * 온라인 판정은 방장이 한다. 함께 만들기는 방장만 판을 굴리고 친구는 입력(차례 번호와 위치)만 보낸다.
 * 서로 돕기는 각자 자기 판을 굴리고, 과일은 rules.js의 주고받기(번호마다 한 번)로 옮긴다
 */
const growth = () => cleanGrow(store.get('fp-coop', null));
let coopMission = 'melon',
  coopLevel = COOP_LEVELS.some((v) => v.id === store.get('fp-coop-lv', '')) ? store.get('fp-coop-lv', '') : 'easy'; // 처음에는 쉬움부터

/* ---------- 소개 화면의 성장과 미션 ---------- */
function drawGrowth(el) {
  const g = growth(),
    next = STAGES.find((s) => g.stars < s.need);
  el.innerHTML = `<h2>함께 키우는 수박 <em>별 ${g.stars}개</em></h2><div class="stg">${STAGES.map((s) => `<div class="${g.stars >= s.need ? 'on' : 'no'}"><canvas></canvas><b>${g.stars >= s.need ? s.name : '???'}</b><small>${g.stars >= s.need ? (g.at[s.id] ? dayKey(new Date(g.at[s.id])).slice(5).replace('-', '.') + ' 발견' : '열림') : '별 ' + s.need + '개'}</small></div>`).join('')}</div><p class="sub">${next ? `${next.hint} ${next.name.replace(/./g, '?')}을 만나요` : '모든 수박을 키웠어요!'}</p>`;
  el.querySelectorAll('canvas').forEach((c, i) => drawIcon(c, STAGES[i].art, { m: 1 }));
}
function drawMissions(el) {
  const rec = growth().rec || {},
    lv = COOP_LEVELS.find((v) => v.id === coopLevel),
    done = (m) => COOP_LEVELS.reduce((n, v) => n + (rec[m + '|' + v.id] | 0), 0),
    left = (m) => rec[`${m}|${coopLevel}|t`] | 0, // 고른 난이도에서 가장 많이 남긴 시간(초)
    W = weekMission(),
    WM = missionOf(W.mission),
    got = weekDone(W.week);
  el.innerHTML =
    `<button class="wk" data-wk aria-pressed="${coopMission === W.mission && coopLevel === W.level}"><canvas></canvas><span><small>이번 주 합동 미션</small><b>${WM.name} · ${COOP_LEVELS.find((v) => v.id === W.level).name}</b></span><em>${got ? '해냈어요 ✓' : `별 +${WEEK_STARS} 더`}</em></button>` +
    '<h2>미션 고르기</h2>' +
    MISSIONS.map((m) => `<button data-mi="${m.id}" aria-pressed="${m.id === coopMission}"><canvas></canvas><span><b>${m.name}</b><small>${done(m.id) ? `${done(m.id)}번 성공${left(m.id) ? ` · 최고 ${formatTime(left(m.id))} 남김` : ''}` : m.desc}</small></span></button>`).join('') +
    `<h2>난이도</h2><div class="clv">${COOP_LEVELS.map((v) => `<button data-lv="${v.id}" aria-pressed="${v === lv}"><b>${v.name}</b><small>별 ${v.star}개</small></button>`).join('')}</div><p class="sub">${lv.desc}${rec.top > 0 ? ` · 함께 만든 가장 큰 과일: ${FRUITS[Math.min(10, rec.top | 0)][0]}` : ''}</p>`;
  el.querySelectorAll('canvas').forEach((c, i) => drawIcon(c, i ? MISSIONS[i - 1].f : WM.f, { m: 1 }));
}
/** 이번 주 합동 미션의 별을 이미 받았는지. 받은 표시도 경기 번호와 같은 곳에 남아 기기를 바꿔도 두 번 받지 않는다 */
const weekDone = (w = weekNo()) => growth().claimed.includes('week-' + w);
for (const id of ['mhMis', 'wMis'])
  $(id).onclick = (e) => {
    const b = e.target.closest('[data-mi],[data-lv],[data-wk]');
    if (!b || (id === 'wMis' && !match.host)) return;
    if ('wk' in b.dataset) {
      coopMission = weekMission().mission;
      store.set('fp-coop-lv', (coopLevel = weekMission().level));
    } else if (b.dataset.mi) coopMission = b.dataset.mi;
    else store.set('fp-coop-lv', (coopLevel = b.dataset.lv));
    drawMissions($(id));
    if (id === 'wMis') sendState({ mi: coopMission, ml: coopLevel });
  };

/* ---------- 시작 ---------- */
/** net: local 한 폰, ai 컴퓨터 친구, online. o: seed, mission, id(보상을 한 번만 주는 경기 번호), names, chars, me(0 방장, 1 친구) */
function startCoop(kind, net, o = {}) {
  const seed = o.seed ?? (Math.random() * 1e9) | 0,
    two = kind === 'help' && net === 'local';
  showScreen('game');
  document.body.classList.add('playing');
  let W = 360,
    H = 520;
  if (two) {
    W = 400;
    const h = (innerHeight - 66) / 2 - 64;
    H = Math.round(Math.max(320, Math.min(560, (W * h) / (innerWidth - 24))));
  }
  const names = o.names || (net === 'local' ? (two ? ['아래쪽', '위쪽'] : ['첫째', '둘째']) : ['나', '컴퓨터']),
    chars = o.chars || [myChar, (myChar + 3) % CHARS.length],
    mk = (side, snd) => new Board(W, H, seed + (side === 'a' ? 0 : 1), { snd, solo: true, rule: 'coop', side, round: o.round || 1, noItems: kind === 'coop' }),
    me = mk(o.me ? 'b' : 'a', true),
    op = kind === 'help' && net !== 'online' ? mk('b', two) : null;
  me.frozen = true;
  if (op) op.frozen = true;
  series = { wins: [0, 0], n: 1, chars };
  const M = missionOf(o.mission),
    S = coopSetup(M.id, kind, o.level);
  for (const b of [me, op]) b?.setupCoop(M, kind === 'coop', S);
  game = {
    mode: 'coop', kind, net, two, me, op, o: { ...o, mission: M.id }, names,
    t: -3, t0: Date.now() + 3000, acc: 0, remote: [], rs: 0, ra: 0, rx: 0, re: 0, xs: [], em: null, done: false, last: null, limit: Infinity,
    left: new Set(), out: [], party: null,
    co: {
      id: o.id || `${seed.toString(36)}-${Date.now().toString(36)}`, mission: M, level: S.level, set: S, time: S.time, best: 0,
      turn: kind === 'coop' ? new TurnKeeper(0, S.turn) : null, my: o.me || 0, ai: 1.5,
      peer: null, // 온라인: 방장이 보낸 진행 상황
      sent: null, // 친구: 아직 처리되지 않은 내 입력
      ask: null, asked: 0, // 부탁
      five: net !== 'online' || match.host ? new HighFive() : null, // 합동 찬스의 판정은 방장만
      fv: { k: 0, ph: 0, hit: [0, 0], left: 0, fill: 0 }, fives: 0, hand: 0, sum: 0, // 화면에 보이는 합동 찬스
      tip: null, tipIn: null, // 내가 가리킨 자리, 친구가 가리켜 준 자리
      ...rescueState(kind, net, S, seed), // 과일 구조대와 협동 합체(js/rescue.js)
    },
  };
  for (const b of [me, op]) {
    if (!b) continue;
    b.onMelon = () => OPT.fx && confetti();
  }
  if (op) for (const [p, q] of [[me, op], [op, me]]) p.onTx = (tx) => p.handleAck(q.handleTx(tx));
  $('rope').hidden = $('netBox').hidden = true; // 앞서 한 대전의 줄다리기와 연결 표시가 남지 않게
  for (const i of [1, 2]) $('t' + i).dataset.k = '';
  for (const i of [0, 1]) $('gn' + i).parentNode.querySelector('i').textContent = '';
  $('ebox').hidden = $('bub0').hidden = $('bub1').hidden = $('rivals').hidden = $('watch').hidden = $('ranks').hidden = true;
  $('net').hidden = $('netMsg').hidden = true;
  $('opp').classList.remove('fv');
  $('gn0').textContent = names[0];
  $('gn1').textContent = names[1];
  faces.forEach((f) => ((f.key = null), (f.until = 0)));
  $('fv1').hidden = $('fv2').hidden = true;
  game.dg = 0;
  $('opp').dataset.dg = 0;
  setText('opDg', '');
  $('coMis').textContent = `${M.name} · ${S.name}`;
  wearBond();
  freshPerch();
  layout();
  readColors();
  drawIcon($('next'), me.next);
  setTimeout(() => {
    if (game?.me !== me) return;
    const el = $('intro');
    el.className = 'ev';
    el.innerHTML = '<p class="rn"></p><b></b><span></span>';
    el.firstChild.textContent = MODES[kind].name;
    el.children[1].textContent = `${M.name} · ${S.name}`;
    el.lastChild.textContent = M.desc;
    el.hidden = false;
    sfx('round');
    setTimeout(() => game?.me === me && (el.hidden = true), 2700);
  }, 60);
}
const coopSeat = () => game.co.my; // 온라인 자리: 0 방장, 1 친구
/** 지금 이 기기에서 떨어뜨릴 수 있는 차례인지 */
const coopMine = () => {
  const c = game.co;
  if (!c.turn) return true;
  if (game.net === 'local') return true;
  return c.turn.who === coopSeat() && !c.sent;
};

/* ---------- 온라인 시작 ---------- */
function hostStartCoop(gm) {
  const id = match.guests.find((q) => findPeer(q)?.presence.rdy);
  if (!id) return waitDraw();
  match.round++;
  Object.assign(match, { guest: id, keep: null, gone: 0 });
  const seed = (Math.random() * 1e9) | 0,
    seats = [{ id: peerLink.id, n: myNick(), c: myChar }, { id, n: nickOf(findPeer(id)), c: charOf(findPeer(id).presence) }],
    co = { id: `${seed.toString(36)}-${Date.now().toString(36)}`, mi: coopMission, lv: coopLevel };
  sendState({ ...coopClean, round: match.round, ...setSeats(seats), seed, gm, pl: 1, res: null, rv: null, g: match.round, cs: co });
  startCoop(gm, 'online', { seed, mission: co.mi, level: co.lv, id: co.id, me: 0, round: match.round, names: [seats[0].n, seats[1].n], chars: [seats[0].c, seats[1].c] });
}
const coopClean = { s: 0, b: '', a: 0, x: null, e: null, d: null, dq: null, f: null, v: null, c: null, tg: null, co: null, ci: null, rq: null, ra: null, tx: null, ak: null, cc: null, ms: null, mrl: null, mout: null, mres: null, pt: null, hf: null, fv: null, out: null, rl: null, at: null, sv: null, sh: null, md: null, dg: null };
/** 친구: 방장이 시작한 협동에 들어간다 */
function guestStartCoop(p, seats, r) {
  const k = seats.findIndex((q) => q?.id === peerLink.id),
    h = seats[1 - k] || {};
  Object.assign(match, { round: r, seats, seat: k, marks: p.wm || [], snap: null });
  sendState({ ...coopClean, rdy: false, rv: null, g: r });
  startCoop(p.gm, 'online', {
    seed: p.seed | 0, mission: p.cs?.mi, level: p.cs?.lv, id: String(p.cs?.id || ''), me: k, round: r,
    names: [myNick(), nickOf({ presence: { nick: h.n } })], chars: [myChar, charOf({ ch: h.c })],
  });
}
/** 이어하기와 방장 이어받기에 쓰는 저장본. 함께 만들기는 판이 방장에게만 있으므로 방장이 이것을 친구에게도 가끔 보낸다 */
function coopSave() {
  const g = game,
    c = g.co;
  return {
    o: { ...g.o, level: c.level, id: c.id, me: c.my, names: g.names, chars: series.chars }, gk: g.kind,
    // 함께 만들기의 친구는 진짜 판이 없다(그림만 있음)
    me: c.turn && !match.host ? null : g.me.save(), re: g.re,
    turn: c.turn && { who: c.turn.who, n: c.turn.n, left: c.turn.left }, time: c.time, best: c.best, his: c.his || null, askN: c.askN || 0, asked: c.asked, five: c.five?.save() || null, fives: c.fives, rs: rescueSave(c),
  };
}
/** 저장본에서 판을 되살린다. keepSeat: 방장을 이어받는 중이라 내 자리와 이름은 그대로 두고 판만 바꾼다 */
function coopRestore(p, keepSeat) {
  const d = p.data,
    now = Date.now(),
    was = keepSeat && game?.co ? { names: game.names, chars: series.chars, my: match.seat } : null;
  startCoop(d.gk, 'online', { ...d.o, round: p.round, ...(was ? { me: was.my, names: was.names, chars: was.chars } : {}) });
  const g = game,
    c = g.co;
  Object.assign(g, { live: true, t: p.t, t0: now - p.t * 1000, re: was ? g.re : d.re, holdTo: now + RESUME_HOLD });
  if (c.turn && d.turn) Object.assign(c.turn, d.turn);
  Object.assign(c, { time: d.time, best: d.best, his: d.his, askN: d.askN, asked: d.asked, fives: d.fives | 0 });
  if (match.host) c.five = new HighFive(d.five);
  rescueLoad(c, d.rs);
  if (d.me) g.me.load(d.me);
  g.me.frozen = false;
  $('cnt').hidden = $('intro').hidden = true;
}

/* ---------- 매 틱 ---------- */
function tickCoop(dt) {
  const g = game,
    c = g.co,
    { me, op } = g,
    now = Date.now(),
    online = g.net === 'online';
  if (!online && sidewaysPhone.matches) return;
  if (online) {
    if (holdOnline(now)) return netCoop(now);
    if (!g.done) g.t = (now - g.t0) / 1000; // 끝나면 시계도 멈춘다
  } else if (!g.done) g.t += dt;
  const cnt = $('cnt');
  cnt.hidden = g.t >= 0;
  if (g.t < 0) {
    const n = String(Math.ceil(-g.t));
    if (cnt.textContent !== n) (cnt.textContent = n), bounceElement(cnt), sfx('tick');
  } else if (!g.live && !g.done) {
    g.live = true;
    me.frozen = false;
    if (op) op.frozen = false;
    sfx('go');
  }
  const guestView = online && c.turn && !match.host; // 함께 만들기의 친구 쪽: 방장의 판을 보여 주기만 한다
  if (g.live && !g.done && c.turn && !guestView) {
    c.turn.left -= dt;
    if (c.queue && g.me.cool <= 0) coopDrop(c.queue.who, c.queue.n, c.queue.x), (c.queue = null);
    const who = c.turn.who,
      tip = c.tip?.n === c.turn.n ? c.tip : null;
    if (g.net === 'ai' && who === 1 && tip && !tip.ok) {
      // 컴퓨터 친구는 내가 가리킨 자리를 들어준다
      tip.ok = true;
      c.ai = Math.max(c.ai, 0.45);
      react(1, 1, 900);
    }
    // 내가 오래 망설이면 컴퓨터 친구가 좋은 자리를 가리켜 준다
    if (g.net === 'ai' && who === 0 && c.hintN !== c.turn.n && c.turn.turn - c.turn.left > 4.5) {
      c.hintN = c.turn.n;
      c.tipIn = { n: c.turn.n, x: aiAim(me, LEVELS[2]) };
    }
    if (g.net === 'ai' && who === 1 && (c.ai -= dt) <= 0) {
      me.aim(tip ? tip.x : aiAim(me, LEVELS[2]));
      if (coopDrop(1, c.turn.n, me.x)) c.ai = 1.3 + Math.random() * 0.6;
    } else if (c.turn.left <= 0) coopDrop(who, c.turn.n, me.x);
  }
  if (g.live && !g.done && op && g.net === 'ai') {
    // 컴퓨터 친구: 자기 판을 채우면서, 내가 부탁하면 보내 주고 가끔 필요한 것을 먼저 보낸다
    c.ai -= dt;
    if (c.ai <= 0) {
      if (op.items.length) op.use(0);
      op.aim(aiAim(op, LEVELS[2]));
      op.drop();
      c.ai = 1.5 + Math.random() * 0.5;
      const want = c.ask && now - c.ask.at > 900 ? c.ask.l : null,
        gift = want != null ? op.fs.find((f) => f.l === want && op.canPick(f, { key: 'help', min: 0, max: 9 })) : Math.random() < 0.12 ? op.fs.find((f) => f.l >= 3 && op.canPick(f, { key: 'help', min: 0, max: 9 }) && me.fs.filter((q) => q.l === f.l).length % 2 === 1 && op.fs.filter((q) => q.l === f.l).length === 1) : null;
      if (gift && op.sendHelp(gift) && want != null) c.ask = null;
    }
  }
  g.acc = Math.min(0.07, g.acc + dt);
  while (g.acc >= 1 / 60) {
    g.acc -= 1 / 60;
    if (!guestView && (!g.done || me.fx.length)) me.step(1 / 60);
    if (op && (!g.done || op.fx.length)) op.step(1 / 60);
  }
  if (guestView) coopMirror(dt);
  else me.alpha = g.acc * 60;
  if (op) op.alpha = g.acc * 60;
  if (c.ask && now - c.ask.at > HELP.ask * 1000) c.ask = null;
  if (online) netCoop(now);
  if (g.live && !g.done) tickRescue();
  if (g.done || !g.live || guestView || (online && !match.host)) return;
  // 판정: 한 폰이면 여기서, 온라인이면 방장이
  c.time -= dt;
  const list = [boardCount(me)];
  if (op) list.push(boardCount(op));
  if (online && !c.turn && c.his) list.push(c.his);
  tickFive(teamCount(list).m);
  tickFusion();
  c.topCombo = Math.max(c.topCombo | 0, teamCount(list).c);
  c.now = c.mission.get(teamCount(list));
  c.best = Math.max(c.best, c.now);
  const ph = coopJudge(c.mission, c.best, c.time, me.dead || op?.dead || (online && !c.turn && c.hisDead));
  if (ph) {
    if (online) c.ph = ph, netCoop(now, true);
    finishCoop(ph);
  }
}
/** 함께 만들기: who가 n번째 차례에 x에 떨어뜨린다. 차례와 번호가 맞을 때만, 한 번만 받는다 */
function coopDrop(who, n, x) {
  const g = game,
    c = g.co;
  if (g.done || !g.live || !c.turn.ok(who, n)) return false;
  if (g.me.cool > 0) return (c.queue = { who, n, x }), false; // 조금 일찍 눌렀으면 버리지 않고 준비되는 대로 놓는다
  c.queue = null;
  g.me.aim(x);
  if (!g.me.drop()) return false;
  g.me.cool = g.me.cd = 0.8;
  c.lastWho = who; // 이 뒤에 합쳐지는 것은 이 사람이 만든 것이다
  c.turn.next();
  react(who === c.my || g.net === 'local' ? 0 : 1, 1, 700);
  return true;
}
/** 친구 쪽: 방장이 보낸 판을 내 화면의 판으로 이어 그린다 */
function coopMirror(dt) {
  const g = game,
    b = g.me;
  glideRemote(g.remote, dt);
  b.t += dt;
  b.alpha = 1;
  b.cool -= dt;
  b.flash -= dt;
  b.shake -= dt;
  for (const e of b.fx) {
    e.t += dt;
    if (e.p) (e.vy += 900 * dt), (e.x += e.vx * dt), (e.y += e.vy * dt);
  }
  b.fx = b.fx.filter((e) => e.t < (e.life || 1.1));
  const old = b.fs;
  b.fs = g.remote.map((f) => {
    f.joy = Math.max(0, (f.joy || 0) - dt);
    return Object.assign(f, { px: f.x, py: f.y, pa: f.a, vx: 0, vy: 0, sq: 0, sn: 0, still: 0, age: 9, z: 1, hit: true, ouch: 0 });
  });
  // 새로 생긴 큰 과일은 합쳐진 것: 파편과 소리를 낸다
  if (old !== g.remote && g.coSeen)
    for (const f of b.fs)
      if (!g.coSeen.has(f.id) && f.y > b.line + 10 && !f.told) {
        f.told = 1;
        f.joy = 1;
        b.burst(f.x, f.y, f.r * 0.8, FRUITS[f.l][3], 7, FRUITS[f.l][2], true);
        mergeSound(f.l, 1);
      }
  g.coSeen = new Set(b.fs.map((f) => f.id));
}

/* ---------- 온라인 주고받기 ---------- */
let coopSentAt = 0;
function netCoop(now, force) {
  const g = game,
    c = g.co,
    b = g.me,
    host = match.host,
    p = findPeer(host ? match.guest : match.to)?.presence;
  if (match.gone && now - match.gone > GRACE_GAME && !g.done) return finishCoop('void', '연결이 너무 오래 끊겼어요');
  if (p && p.g === match.round && !g.done) {
    if (Array.isArray(p.pt) && Number.isFinite(p.pt[1]) && c.turn) {
      if (c.tipIn?.n !== p.pt[0] && p.pt[0] === c.turn.n) sfx('pop', { rate: 1.5, vol: 0.6 }), buzz(8);
      c.tipIn = { n: p.pt[0], x: Math.max(0, Math.min(b.W, +p.pt[1])) };
    }
    if (host) {
      if (c.five && p.hf && p.hf === c.five.k) fivePress(1);
    } else if (Array.isArray(p.co?.hf)) {
      const [k, ph, a, z, left, fill] = p.co.hf.map(Number);
      fiveView({ k, ph, hit: [a, z], left, fill, best: ph === 2 && left > 0 });
    }
    rescueRead(p);
    if (Array.isArray(p.e) && p.e[0] > g.re) (g.re = +p.e[0]), EMOTES[p.e[1] | 0] && (showBubble('bub1', p.e[1] | 0), sfx('pop', { rate: 1.4, vol: 0.7 }));
    if (c.turn) {
      if (host && p.ci && p.ci.n === c.turn.n && c.turn.who !== c.my) {
        if (Number.isFinite(p.ci.a)) b.aim(p.ci.a);
        if (Number.isFinite(p.ci.d)) coopDrop(c.turn.who, p.ci.n, p.ci.d);
      }
      if (!host && p.co) {
        const o = p.co;
        Object.assign(c.turn, { who: o.w, n: o.n, left: o.l });
        if (c.sent && o.n !== c.sent.n) c.sent = null;
        Object.assign(b, { cur: Math.min(4, o.c | 0), next: Math.min(4, o.x | 0), score: o.s | 0, combo: o.k | 0 });
        if (o.w !== c.my || c.sent) b.x = b.dx = +o.a || b.W / 2;
        if (Array.isArray(o.al)) c.all = { s: o.al[0], p: o.al[1], w: o.al[2], c: o.al[3], l: o.al[4], m: o.al[5], k: o.al[6] }; // 결과에 남길 수(내 판은 그림이라 세지 못한다)
        if (c.seenN !== o.n) (c.seenN = o.n), (b.cool = b.cd = 0.8);
        b.over = o.o ? 0.5 : 0;
      }
    } else {
      if (Array.isArray(p.tx)) for (const t of p.tx.slice(0, 6)) b.handleTx(t);
      if (Array.isArray(p.ak)) for (const a of p.ak) b.handleAck(a);
      if (p.cc) c.his = { s: p.cc[0], p: p.cc[1], w: p.cc[2], c: p.cc[3], l: p.cc[4], m: p.cc[5], k: p.cc[6] };
      c.hisDead = !!p.d;
      g.rs = c.his?.s | 0;
      if (Array.isArray(p.rq) && p.rq[0] > c.asked && p.rq[1] >= 0 && p.rq[1] <= HELP.max) (c.asked = +p.rq[0]), (c.want = { id: +p.rq[0], l: p.rq[1] | 0, at: now }), b.say('친구의 부탁!'), sfx('item');
      if (Array.isArray(p.ra) && c.ask && p.ra[0] === c.ask.id) {
        if (!p.ra[1]) b.label(b.W / 2, b.line + 60, '친구가 지금은 어렵대요');
        c.ask = null;
      }
    }
    if (p.b !== g.last && (!host || !c.turn)) (g.last = p.b), (g.remote = mergeRemote(g.remote, p.b));
    if (!host && p.co) {
      Object.assign(c, { best: p.co.p, now: p.co.v, time: p.co.t });
      if (p.co.ph) {
        finishCoop(p.co.ph);
        return;
      }
    }
  }
  if (c.want && now - c.want.at > HELP.ask * 1000) c.want = null;
  if (!force && now - coopSentAt < 100) return;
  coopSentAt = now;
  const st = { g: match.round, fv: 1, pt: c.tip ? [c.tip.n, c.tip.x] : null };
  if (!host) st.hf = c.hand || null;
  if (host) {
    const T = c.turn;
    st.co = { p: c.best, v: c.now || 0, t: +Math.max(0, c.time).toFixed(1), ph: c.ph || null };
    if (c.five) st.co.hf = [c.fv.k, c.fv.ph, +!!c.fv.hit[0], +!!c.fv.hit[1], c.fv.ph === 2 ? +!!c.fv.best : +c.fv.left.toFixed(1), +c.fv.fill.toFixed(2)];
    if (T) Object.assign(st.co, { w: T.who, n: T.n, l: +T.left.toFixed(1), c: b.cur, x: b.next, a: Math.round(b.x), s: b.score, k: b.ct > 0 ? b.combo : 0, o: b.over > 0.3 ? 1 : 0, al: Object.values(boardCount(b)) });
  }
  if (c.turn) {
    if (host) st.b = b.pack();
    else st.ci = c.sent || { n: c.turn.n, a: c.turn.who === c.my ? Math.round(b.x) : null };
  } else Object.assign(st, { b: b.pack(), s: b.score, cc: Object.values(boardCount(b)), d: b.dead ? 1 : null, tx: b.txWire(), ak: b.ackWire(), rq: c.rq || null, ra: c.ra || null });
  rescueWire(st);
  sendState(st);
  savePlay();
  // 함께 만들기: 차례가 바뀔 때마다(늦어도 1.5초마다) 판 전체를 친구에게도 맡겨 둔다. 방장이 사라져도 이어진다
  if (host && c.turn && (c.snapN !== c.turn.n || now - (c.snapAt || 0) > 1500) && peerLink.tell(match.guest, { snap: snapshot() })) (c.snapN = c.turn.n), (c.snapAt = now);
}

/* ---------- 부탁하기 ---------- */
/** 내 판에 하나만 남은 과일 중 큰 것부터 세 가지를 보여 준다 */
function askChoices(b) {
  const n = new Array(11).fill(0);
  for (const f of b.fs) if (f.l < 10) n[f.l]++;
  const one = [];
  for (let l = 9; l >= 0; l--) if (n[l] % 2) one.push(l);
  return one.slice(0, 3);
}
function coopAsk(b, l) {
  const g = game,
    c = g.co;
  if (c.ask) return;
  c.ask = { id: (c.askN = (c.askN || 0) + 1) + g.t0, l, at: Date.now(), b };
  c.rq = [c.ask.id, l];
  b.label(b.W / 2, b.line + 60, FRUITS[l][0] + ' 부탁했어요');
  sfx('pop');
  if (g.net === 'local') c.want = { l, at: Date.now(), to: b === g.me ? g.op : g.me };
  if (g.net === 'ai') c.ask.at = Date.now();
}
/** 친구의 부탁에 답한다. ok면 그 과일을 골라 보낸다 */
function coopAnswer(ok) {
  const g = game,
    c = g.co,
    w = c.want,
    b = w?.to || g.me;
  if (!w) return;
  if (ok) {
    const f = b.fs.filter((q) => q.l === w.l && b.canPick(q, { key: 'help', min: 0, max: 9 })).sort((p, q) => p.y - q.y)[0];
    if (!f) return b.label(b.W / 2, b.line + 60, `지금은 ${FRUITS[w.l][0]} 없어요`);
    if (!b.sendHelp(f)) return b.label(b.W / 2, b.line + 60, '잠깐 뒤에 보낼 수 있어요');
  } else if (g.net === 'local') (b === g.me ? g.op : g.me).label(b.W / 2, b.line + 60, '친구가 지금은 어렵대요');
  c.ra = [w.id, ok ? 1 : 0];
  c.want = null;
  if (g.net === 'local') c.ask = null;
}

/* ---------- 화면 ---------- */
function drawCoop(dt) {
  const g = game,
    c = g.co,
    { me, op } = g,
    best = Math.min(c.mission.goal, c.mission.id === 'combo' ? c.best : c.now || c.best || 0);
  setText('time', formatTime(c.time));
  $('time').classList.toggle('hot', c.time <= 20);
  setText('coNum', `${best.toLocaleString()} / ${c.mission.goal.toLocaleString()}${c.mission.unit}`);
  $('coBar').style.width = Math.min(100, (best / c.mission.goal) * 100) + '%';
  if (c.turn) {
    const mine = g.net === 'local' ? null : c.turn.who === c.my,
      who = g.net === 'local' ? c.turn.who : mine ? 0 : 1,
      txt = g.net === 'local' ? g.names[c.turn.who] + ' 차례' : mine ? '내 차례예요!' : g.names[1] + ' 차례';
    setText('coTurn', txt + ' · ' + Math.max(0, Math.ceil(c.turn.left)) + '초');
    $('coTurn').className = 'turn' + (mine === false ? ' wait' : '') + ' p' + who;
    $('mine').classList.toggle('now', who === 0);
    $('opp').classList.toggle('now', who === 1);
    if (c.told !== c.turn.n && g.live) {
      c.told = c.turn.n;
      if (mine) sfx('tick', { rate: 1.4 }), buzz(10);
    }
    me.dim = mine === false; // 상대 차례에는 조준선을 옅게
    const t = mine ? c.tipIn : mine === false ? c.tip : null;
    me.tip = t && t.n === c.turn.n && g.live && !g.done && me.cool <= 0 ? { x: t.x, i: mine ? 1 : 0 } : null;
    if (mine === false && g.live && !c.taught) {
      c.taught = true;
      if (!store.get('fp-pt', false)) store.set('fp-pt', true), tell(`${g.net === 'ai' ? '컴퓨터' : '친구'} 차례에 판을 누르면 놓을 자리를 알려 줘요`);
    }
  }
  drawFive();
  drawRescue();
  drawFaces();
  drawBoard($('c1'), me, g.two && g.names[0]);
  if (g.two) {
    drawBoard($('c2'), op, g.names[1]);
    $('c2').style.transform = isLandscape() ? '' : 'rotate(180deg)';
  }
  if (!c.turn) {
    drawHelpBar(1, me);
    if (g.two) drawHelpBar(2, op);
    if (op && !g.two) drawMiniBoard(op.fs, op.W, op.H, op.line);
    else if (g.net === 'online') glideRemote(g.remote, dt), drawMiniBoard(g.remote, 360, 520, 86);
    drawWant();
  }
  countUp('s0', me.score);
  if (!c.turn) countUp('s1', op ? op.score : g.rs);
  if (shownNext !== me.next) (shownNext = me.next), drawIcon($('next'), me.next), bounceElement($('next'));
  if (g.net === 'online') drawNetStatus();
}
/** 서로 돕기의 아래 단추: 부탁 세 가지와 '보내기' */
function drawHelpBar(i, b) {
  const el = $('h' + i),
    ls = askChoices(b),
    c = game.co,
    cool = Math.max(0, Math.ceil(b.coolOf.help || 0)),
    k = ls.join() + '|' + !!c.ask + '|' + !!b.sendSel + '|' + cool + '|' + !!b.busy,
    pw = Math.round((c.power[i - 1] / SAVE.power) * 100) + '%';
  if (el.dataset.k === k) return void (el.dataset.pw !== pw && ((el.dataset.pw = pw), (el.lastChild.firstChild.style.width = pw)));
  el.dataset.pw = '';
  el.dataset.k = k;
  el.innerHTML =
    `<button data-h="send"${cool ? ' disabled' : ''}>${b.sendSel ? '취소' : cool ? cool + '초 뒤' : '보내기'}</button>` +
    ls.map((l) => `<button data-h="${l}"${c.ask ? ' disabled' : ''}><canvas data-f="${l}"></canvas><small>부탁</small></button>`).join('') +
    `<button data-h="busy" aria-pressed="${!!b.busy}">${b.busy ? '안 받는 중' : '받는 중'}</button><u class="pw" role="img" aria-label="친구를 구할 힘"><s></s></u>`;
  for (const q of el.querySelectorAll('canvas')) drawIcon(q, +q.dataset.f);
}
for (const i of [1, 2])
  $('h' + i).onclick = (e) => {
    const k = e.target.closest('[data-h]')?.dataset.h,
      b = i === 1 ? game?.me : game?.op;
    if (!k || !b || game.done || !game.live) return;
    if (k === 'send') b.sendSel = !b.sendSel;
    else if (k === 'busy') b.busy = !b.busy;
    else coopAsk(b, +k);
  };
/** 친구의 부탁 카드 */
function drawWant() {
  const w = game.co.want,
    el = $('want'),
    k = w ? w.l + '|' + w.at : '';
  el.hidden = !w || game.done;
  el.classList.toggle('up', !!w && w.to === game.op && !!game.two);
  if (!w) return;
  setText('wantT', `${Math.max(0, Math.ceil(HELP.ask - (Date.now() - w.at) / 1000))}`);
  if (el.dataset.k === k) return;
  el.dataset.k = k;
  drawIcon($('wantC'), w.l, { m: 1 });
  setText('wantN', `${FRUITS[w.l][0]}${/[귤감멜론]$/.test(FRUITS[w.l][0]) ? '을' : '를'} 부탁해요`);
}
$('wantY').onclick = () => coopAnswer(true);
$('wantX').onclick = () => coopAnswer(false);

/* ---------- 가리키기: 친구 차례에 놓을 자리를 알려 준다 ---------- */
function coopPoint(x, first) {
  const g = game,
    c = g?.co;
  if (!c?.turn || g.net === 'local' || !g.live || g.done) return;
  const r = RADIUS[g.me.cur];
  if (first && c.tip?.n !== c.turn.n) sfx('pop', { rate: 1.5, vol: 0.5 });
  c.tip = { n: c.turn.n, x: Math.round(Math.max(r, Math.min(g.me.W - r, x))), ok: c.tip?.n === c.turn.n && c.tip.ok };
}
/** 가리킨 자리: 위에서 통통 튀는 화살표와, 누가 가리켰는지 보여 주는 얼굴 */
function drawTip(g, b) {
  const { x, i } = b.tip,
    col = CHARS[series.chars[i]].c,
    near = !b.dim && Math.abs(b.x - x) < 12, // 그 자리에 맞췄다
    hop = reducedMotion.matches ? 0 : Math.abs(Math.sin(b.t * 5)) * 7,
    y = b.line + 44 - hop;
  g.save();
  g.lineJoin = 'round';
  g.beginPath();
  g.moveTo(x - 9, y - 30);
  g.lineTo(x + 9, y - 30);
  g.lineTo(x + 9, y - 14);
  g.lineTo(x + 20, y - 14);
  g.lineTo(x, y + 8);
  g.lineTo(x - 20, y - 14);
  g.lineTo(x - 9, y - 14);
  g.closePath();
  g.strokeStyle = '#ffffff';
  g.lineWidth = 9;
  g.stroke();
  g.fillStyle = near ? '#1f9d55' : col;
  g.fill();
  g.strokeStyle = '#3a2a2433';
  g.lineWidth = 1.5;
  g.stroke();
  const side = x > b.W / 2 ? -1 : 1;
  g.beginPath();
  g.arc(x + side * 34, y - 16, 15, 0, TAU);
  g.fillStyle = '#ffffff';
  g.fill();
  drawFruit(g, CHARS[series.chars[i]].f ?? 10, x + side * 34, y - 16, 12, 0, { m: near ? 1 : 0 });
  g.restore();
}

/* ---------- 합동 찬스: 하이파이브 ---------- */
/** 방장(한 폰과 컴퓨터는 이 기기): 마음을 모으고 찬스를 열고 닫는다. sum은 둘이 합친 수 */
function tickFive(sum) {
  const g = game,
    c = g.co,
    F = c.five;
  c.sum = sum;
  if (!F || (g.net === 'online' && !findPeer(match.guest)?.presence.fv)) return; // 옛 버전 친구에게는 단추가 없다
  if (F.tick(sum, g.t) === 'open') c.aiHand = g.t + 0.9 + Math.random() * 1.1;
  if (g.net === 'ai' && F.ph === 1 && F.hit[1] === null && (g.t > c.aiHand || (F.hit[0] !== null && g.t - F.hit[0] > 0.35))) F.press(1, F.k, g.t, sum);
  fiveView({ k: F.k, ph: F.ph, hit: F.hit.map((v) => +(v !== null)), left: Math.max(0, FIVE.open - (g.t - F.at)), fill: F.fill(sum), best: F.won === 'best' });
}
/** who(0 나·첫째·방장, 1 친구·둘째)가 손을 든다 */
function fivePress(who) {
  const g = game,
    c = g?.co;
  if (!c || g.done || !g.live || c.fv.ph !== 1 || c.fv.hit[who]) return;
  if (!c.five) {
    if (c.hand === c.fv.k) return;
    c.hand = c.fv.k; // 방장이 받을 때까지 상태에 계속 실어 보낸다
    sendState({ hf: c.hand });
    peerLink.flush();
  } else if (!c.five.press(who, c.five.k, g.t, c.sum)) return;
  else tickFive(c.sum);
  if (c.fv.ph === 1) sfx('pop', { rate: 1.3 }), buzz(12);
}
/** 보이는 상태를 바꾼다. 찬스가 열리고, 마주치고, 놓친 순간에 한 번씩만 효과를 낸다 */
function fiveView(v) {
  const g = game,
    c = g.co,
    o = c.fv,
    { me, op } = g;
  c.fv = v;
  if (v.ph === 1 && !(o.k === v.k && o.ph === 1)) {
    sfx('item', { rate: 1.1 });
    buzz([15, 40, 15]);
  }
  if (o.k !== v.k || o.ph !== 1 || v.ph < 2) return;
  if (v.ph === 3) return void me.label(me.W / 2, me.line + 60, '다음에는 같이 눌러요');
  c.fives++;
  // 함께 만들기의 친구는 그림만 보므로 방장의 판에서 자란 것이 곧 보인다
  const mine = !c.turn || g.net !== 'online' || match.host ? [me, op].filter(Boolean) : [];
  for (const b of mine) b.cheerUp(v.best);
  clapScene(v.best);
}
/** 펼친 손. 과일 친구의 색으로 그린다 */
function drawHand(cv, color, flip) {
  const s = (cv.width = cv.height = Math.round(cv.clientWidth * Math.min(3, devicePixelRatio || 1)) || 104),
    g = cv.getContext('2d'),
    k = s / 100;
  g.setTransform(flip ? -k : k, 0, 0, k, flip ? s : 0, 0);
  const shape = (pad) => {
    g.beginPath();
    for (const [x, y, w, h, a] of [[29, 15, 13.5, 46, -0.15], [43, 7, 14, 52, -0.03], [58, 9, 14, 50, 0.08], [71, 20, 13, 42, 0.22], [32, 42, 15, 38, -0.98]]) {
      g.save();
      g.translate(x + w / 2, y + h);
      g.rotate(a);
      g.roundRect ? g.roundRect(-w / 2 - pad, -h - pad, w + pad * 2, h + pad * 2, w / 2 + pad) : g.rect(-w / 2 - pad, -h - pad, w + pad * 2, h + pad * 2);
      g.restore();
    }
    g.ellipse(55, 69, 27 + pad, 25 + pad, 0, 0, TAU);
  };
  g.fillStyle = '#ffffff';
  shape(6);
  g.fill();
  g.fillStyle = '#3a2a24';
  shape(3);
  g.fill();
  g.fillStyle = color;
  shape(0);
  g.fill();
  // 윤기와 웃는 얼굴
  g.fillStyle = '#ffffff55';
  g.beginPath();
  g.ellipse(42, 60, 8, 4.5, -0.6, 0, TAU);
  g.fill();
  g.fillStyle = '#3a2a24';
  g.beginPath();
  g.arc(47, 69, 3, 0, TAU);
  g.arc(64, 69, 3, 0, TAU);
  g.fill();
  g.strokeStyle = '#3a2a24';
  g.lineWidth = 2.6;
  g.lineCap = 'round';
  g.beginPath();
  g.arc(55.5, 73, 6, 0.25, Math.PI - 0.25);
  g.stroke();
}
/** 하이파이브 단추. 한 폰으로 한 판을 같이 하면 양쪽 손을 한 사람씩 누르고, 나머지는 왼쪽이 내 손이다 */
function drawFive() {
  const g = game,
    c = g.co,
    v = c.fv,
    both = g.net === 'local' && !g.two;
  coHeart.style.setProperty('--p', Math.round(v.fill * 100) + '%');
  coHeart.classList.toggle('full', v.ph === 1);
  for (const i of [1, 2]) {
    const el = $('fv' + i),
      on = v.ph === 1 && !g.done && (i === 1 || g.two);
    if (!on) {
      el.hidden = true;
      continue;
    }
    const my = g.net === 'online' ? c.my : i - 1,
      hit = [v.hit[my] || (g.net === 'online' && !c.five && c.hand === v.k), v.hit[1 - my]];
    if (el.hidden || +el.dataset.n !== v.k) {
      el.hidden = false;
      el.dataset.n = v.k;
      el.dataset.k = '';
      el.innerHTML = '<button><canvas></canvas></button><span><b></b><u><s></s></u></span><button><canvas></canvas></button>';
      const cv = $('c' + i),
        b = i === 1 ? g.me : g.op;
      el.style.top = cv.offsetTop + (parseFloat(getComputedStyle(cv).translate.split(' ')[1]) || 0) + (b.line + (g.two ? 12 : 60)) * (cv.clientHeight / b.H) + 'px';
      [0, 1].forEach((q) => {
        const t = el.children[q * 2];
        t.dataset.w = q ? 1 - my : my;
        t.disabled = !!q && !both;
        t.setAttribute('aria-label', q ? (both ? '둘째 손 들기' : '친구의 손') : both ? '첫째 손 들기' : '하이파이브, 손 들기');
        drawHand(t.firstChild, CHARS[series.chars[g.net === 'online' ? q : q ? 2 - i : i - 1]].c, !!q);
      });
    }
    el.querySelector('s').style.width = Math.min(100, (v.left / FIVE.open) * 100) + '%';
    const k = hit.map(Number).join('');
    if (el.dataset.k === k) continue;
    el.dataset.k = k;
    el.children[0].classList.toggle('up', !!hit[0]);
    el.children[2].classList.toggle('up', !!hit[1]);
    el.querySelector('b').textContent = both ? (k === '00' ? '같이 눌러요!' : '한 명 더!') : hit[0] ? '친구를 기다려요' : hit[1] ? '친구가 손 들었어요!' : '하이파이브!';
  }
}
for (const i of [1, 2])
  $('fv' + i).addEventListener('pointerdown', (e) => {
    const b = e.target.closest('button');
    e.stopPropagation();
    if (b && !b.disabled) e.preventDefault(), fivePress(game?.net === 'online' ? game.co.my : +b.dataset.w);
  });
for (const i of [1, 2])
  $('fv' + i).addEventListener('click', (e) => {
    const b = e.target.closest('button');
    if (b && !b.disabled && e.detail === 0) fivePress(game?.net === 'online' ? game.co.my : +b.dataset.w); // 키보드
  });
/** 두 손이 날아와 마주친다 */
/** say를 주면 미션을 이룬 마지막 하이파이브 */
function clapScene(best, say) {
  const g = game,
    e = document.createElement('div');
  e.className = 'clap' + (best ? ' best' : '') + (say ? ' last' : '');
  e.innerHTML = '<i></i><canvas></canvas><canvas></canvas><b></b>';
  $(g.two ? 'game' : 'a1').append(e);
  drawHand(e.children[1], CHARS[series.chars[0]].c);
  drawHand(e.children[2], CHARS[series.chars[1]].c, true);
  e.lastChild.textContent = say || (best ? '딱 맞았어요!' : '짝! 쑥쑥 자라요');
  setTimeout(() => sfx('clap', { vary: false }), 130);
  setTimeout(() => sfx('coop', { vol: 0.5 }), 260);
  buzz(best ? [0, 130, 40, 40, 60] : [0, 130, 40]);
  react(0, 1, 1200);
  react(1, 1, 1200);
  if (best && OPT.fx) setTimeout(() => game === g && confetti(), 200);
  setTimeout(() => e.remove(), 1500);
}

/* ---------- 마음 전하기 ---------- */
// 응원, 고마워, 미안해. 판을 가리지 않게 위쪽 띠의 단추로 열고, 2초에 한 번만 보낸다
const coHeart = document.createElement('button'); // 테두리는 하이파이브까지 모인 마음
{
  const b = coHeart;
  b.id = 'coEmo';
  b.setAttribute('aria-label', '마음 전하기');
  b.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 20.500s-7.500-4.600-7.500-10A4.300 4.300 0 0 1 12 7.600a4.300 4.300 0 0 1 7.500 2.900c0 5.400-7.500 10-7.500 10z"/></svg>';
  $('coTop').append(b);
  b.onclick = () => {
    const x = $('ebox');
    x.hidden = !x.hidden;
    if (!x.hidden) x.querySelectorAll('canvas').forEach((c, j) => drawIcon(c, EMOTES[j][0], { m: EMOTES[j][1] }));
  };
  let at = 0;
  $('ebox').addEventListener('click', (e) => {
    const k = e.target.closest('[data-e]')?.dataset.e,
      g = game;
    if (k == null || !g?.co || Date.now() - at < 2000) return;
    at = Date.now();
    if (g.net === 'online') sendState({ e: (g.em = [(g.em?.[0] || 0) + 1, +k]) }), peerLink.flush();
    else if (g.net === 'ai') setTimeout(() => game === g && !g.done && showBubble('bub1', [7, 6, 3][(Math.random() * 3) | 0]), 900);
  });
}

/* ---------- 결과 ---------- */
function finishCoop(ph, why = '') {
  const g = game;
  if (!g || g.done) return;
  const c = g.co;
  g.done = true;
  g.me.frozen = g.me.closed = true;
  if (g.op) g.op.frozen = g.op.closed = true;
  $('fv1').hidden = $('fv2').hidden = true;
  drawRescue();
  g.me.tip = null;
  store.set('suika-play', null);
  if (g.net === 'online' && match.host) sendState({ pl: null });
  const win = ph === 'win';
  if (win) g.me.won = true;
  if (win && g.op) g.op.won = true;
  let open = null,
    got = 0,
    weekly = 0,
    quickest = false; // 가장 많은 시간을 남기고 성공했다
  // 함께 만든 가장 큰 과일은 성공하지 못한 판에서도 남긴다
  const topL = Math.max(g.me.topL, g.op ? g.op.topL : -1);
  if (ph !== 'void') {
    const w = growth();
    if (topL > (w.rec?.top | 0)) store.set('fp-coop', { ...w, rec: { ...w.rec, top: topL } });
  }
  if (win) {
    const r = claimStar(growth(), c.id, Date.now(), c.set.stars);
    if (r.got) {
      const rec = (r.grow.rec ||= {}),
        k = c.mission.id + '|' + c.level;
      quickest = rec[k] > 0 && Math.floor(c.time) > (rec[k + '|t'] | 0);
      rec[k] = (rec[k] | 0) + 1;
      rec[k + '|t'] = Math.max(rec[k + '|t'] | 0, Math.floor(c.time));
      got = r.stars;
    }
    if (r.got) store.set('fp-coop', r.grow);
    open = r.open;
    // 이번 주 합동 미션이면 한 주에 한 번 별을 더 받는다
    const W = weekMission();
    if (r.got && c.mission.id === W.mission && c.level === W.level) {
      const w = claimStar(growth(), 'week-' + W.week, Date.now(), WEEK_STARS);
      if (w.got) {
        store.set('fp-coop', w.grow);
        weekly = w.stars;
        open = w.open || open;
      }
    }
  }
  addRound(g.me);
  if (ph !== 'void') addBoard(g.me), addGame(OUT.DONE), questAdd('coop'), storyTeam(win);
  const fp = g.net === 'online' && ph !== 'void' && findPeer(match.host ? match.guest : match.to)?.presence.fp;
  if (fp) {
    const n = teamCount([boardCount(g.me), c.his || {}]);
    afterMatch({ opponent: fp, coop: true, key: 'C-' + c.id, mission: c.mission.id, success: win, score: n.s, melons: n.w });
  }
  $('share').hidden = $('tip').hidden = $('ranks').hidden = true;
  document.querySelector('#sheet .sc').hidden = true;
  $('eC').hidden = true;
  // 둘이 한 팀이므로 두 과일 친구가 나란히 기뻐하거나 아쉬워한다
  $('cer').hidden = false;
  series.chars.slice(0, 2).forEach((ch, i) => {
    const e = $('cer').children[i];
    e.className = win ? 'win' : 'stay';
    drawChar(e, ch, win ? 7 : ph === 'void' ? 0 : 3);
  });
  $('eT').textContent = win ? '함께 해냈어요!' : ph === 'void' ? '미션을 끝내지 못했어요' : '아쉬워요, 다시 해 볼까요?';
  $('eS').textContent =
    why || (win ? `${c.mission.name} · ${c.set.name} 성공 · 남은 시간 ${formatTime(c.time)}${quickest ? '(새 기록!)' : ''}${got ? ` · 별 +${got}` : ''}${weekly ? ` · 이번 주 미션 별 +${weekly}` : ''}` : `${c.mission.name} · ${Math.min(c.best, c.mission.goal)}/${c.mission.goal}${c.mission.unit}까지 했어요`);
  const st = growth().stars;
  $('stats').innerHTML = [[`${g.net === 'online' || g.op ? teamCount([boardCount(g.me), g.op ? boardCount(g.op) : c.his || {}]).s : g.me.score}점`, '함께 낸 점수'], c.fives && c.mission.id !== 'combo' ? [`${c.fives}번`, '하이파이브'] : [`${g.me.maxCombo || '-'}`, '최대 콤보'], [`${st}개`, '모은 별']].map(([v, k]) => `<div><b>${v}</b><span>${k}</span></div>`).join('');
  rescueResult();
  jingle(win ? (open ? 'record' : 'win') : ph === 'void' ? 'draw' : 'lose');
  drawRematch(g.net);
  if (win) setTimeout(() => game === g && $('end').hidden && clapScene(true, '우리가 해냈어요!'), 600);
  endScene(ph !== 'void' && (win ? '미션 성공!' : '아쉬워요'), win ? 'win' : 'lose', ph === 'void' ? 900 : 2000, () => {
    if (game !== g) return;
    $('end').hidden = false;
    REPLAY.show(win ? 0 : 1);
    posePair(series.chars, win ? (g.bond >= 3 ? ['love', 'love'] : ['joy', 'joy']) : ph === 'void' ? [] : ['sob', 'sob']);
    if (win) confetti();
    if (open) setTimeout(() => game === g && showFound({ art: open.art, name: open.name, tag: '함께 키운 수박', color: '#e07800', text: `별 ${open.need}개를 모아 처음 만났어요!` }), 700);
    $('again').focus();
  });
}
