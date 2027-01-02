/**
 * 과일 구조대와 협동 합체: 화면과 주고받기. 규칙은 js/coop-rules.js(Lifeline, FusionWatch)에 있다.
 * 구조의 판정은 위험해진 사람의 기기가, 협동 합체의 판정은 방장이 한다. 번호(k, n)가 늘기만 해서 다시 이어 하거나 늦게 와도 한 번만 처리된다
 *   상태에 싣는 것: sv 내가 부른 구조 [번호, 단계, 밧줄, 남은 초, 내가 당김, 친구가 당김, 결과, 소나기인지], sh 내가 보탠 것 [번호, 합계, 당김]
 *                  md 내가 만든 사과·복숭아·멜론·수박 수, dg 내 판의 위험도(0~100)
 */
const DUO_FRUIT = [6, 7, 9, 10];
const WORK_RATE = 1.3; // 합친 힘이 밧줄이 되는 비율
/** 시작할 때 협동 상태에 붙인다 */
function rescueState(kind, net, set, seed) {
  const mine = () => new Lifeline(SAVE.max[set.level] ?? 2);
  return {
    storm: kind === 'help' ? stormPlan(seed, set.time) : [], // 씨앗 소나기가 올 때
    stormed: 0, // 이미 온 소나기(번호마다 한 비트). 다시 이어 해도 두 번 오지 않는다
    life: kind === 'help' ? [mine(), net === 'online' ? null : mine()] : null, // 내 판, (이 기기에 있으면) 친구 판
    sos: null, // 온라인: 친구가 부른 구조
    aid: [null, null], // 내가(친구가) 보태는 중인 것 {k, base, used}
    power: [0, 0], // 모아 둔 구조 힘
    work: [null, null],
    sosDone: 0, // 이미 센 친구의 구조 번호. 친구의 앱이 꺼졌다 돌아와 같은 구조를 다시 끝내도 한 번만 센다
    saves: 0, // 내가 구해 준 수
    saved: 0, // 내가 구조받은 수
    fz: net !== 'online' || match.host ? new FusionWatch() : null,
    fuN: 0, // 처리한 협동 합체의 번호
    duoSeen: [null, null], // 지금까지 본 사과·복숭아·멜론·수박 수
    duoSig: null,
    fused: [],
    lastWho: 0, // 함께 만들기: 마지막으로 떨어뜨린 사람
  };
}
const friendIsNew = (p) => Array.isArray(p?.sv); // 옛 버전 친구는 구조를 모른다
/** 올 때가 된 씨앗 소나기를 내린다. 친구가 구해 줄 수 있을 때만 온다 */
function tickStorm(canHelp) {
  const g = game,
    c = g.co,
    online = g.net === 'online';
  c.storm.forEach((s, j) => {
    const i = !online ? s.who : s.who === c.my ? 0 : -1, // 온라인에서는 자기 판만 굴린다
      L = c.life[i],
      b = i ? g.op : g.me;
    if (i < 0 || c.stormed & (1 << j) || g.t < s.t || !b || b.dead) return;
    if (g.t - s.t > STORM.late) return void (c.stormed |= 1 << j);
    if (!canHelp || b.over > 0 || !L.call(g.t, true)) return;
    c.stormed |= 1 << j;
    b.storm(Math.round(s.t * 1000) + j);
    if (!online) joinRescue(1 - i, L.k);
    if (!i || g.two) sfx('attack', { rate: 0.7 }), buzz([20, 40, 20, 40, 20]);
  });
}
/** i번 판(0 내 판, 1 친구 판)을 도와줄 사람이 지금 보탠 힘의 합계 */
function aidSum(i, k) {
  const g = game,
    c = g.co,
    h = i ? g.me : g.op;
  if (!h) return 0;
  const A = c.aid[1 - i];
  return A?.k === k ? (workOf(h.made) - A.base) * WORK_RATE + A.used : 0;
}
/** 매 틱: 힘을 모으고, 위험하면 부르고, 밧줄을 채우고, 시간이 지난 것을 닫는다 */
function tickRescue() {
  const g = game,
    c = g.co,
    online = g.net === 'online',
    p = online ? findPeer(match.host ? match.guest : match.to)?.presence : null;
  if (!c.life) return;
  [g.me, g.op].forEach((b, i) => {
    if (!b) return;
    const w = workOf(b.made),
      d = c.work[i] === null ? 0 : w - c.work[i];
    c.work[i] = w;
    if (d > 0) c.power[i] = Math.min(SAVE.power, c.power[i] + d * 0.4);
  });
  // 온라인: 친구가 부른 구조와 친구가 보탠 힘
  if (online && p?.g === match.round && friendIsNew(p)) {
    const [k, ph, got, left, v, h, won, why] = p.sv.map((x) => +x || 0),
      o = c.sos;
    c.sos = { k, ph, got, left, hit: [v, h], won, why };
    if (ph === 1 && !(o?.k === k && o.ph >= 1)) joinRescue(0, k);
    if (ph === 2 && o && o.k === k && o.ph === 1) pullNow();
    if (o?.k === k && (o.ph === 1 || o.ph === 2) && ph === 3 && k > c.sosDone) (c.sosDone = k), rescued(1, won > 1 ? 'best' : 'win');
    if (o?.k === k && o.ph === 1 && ph === 4) g.me.label(g.me.W / 2, g.me.line + 60, '조금 늦었어요. 다음엔 꼭!');
  }
  tickStorm(!online || (friendIsNew(p) && !match.gone));
  c.life.forEach((L, i) => {
    const b = i ? g.op : g.me;
    if (!L || !b) return;
    if (!L.on && b.over > SAVE.at && !b.dead && !g.done && (!online || (friendIsNew(p) && !match.gone)) && L.call(g.t)) {
      if (!online) joinRescue(1 - i, L.k);
      sfx('warn', { vary: false });
      buzz([30, 60, 30]);
    }
    b.sos = L.on;
    if (!L.on) return;
    const sum = online ? (Array.isArray(p?.sh) && +p.sh[0] === L.k ? Math.max(0, +p.sh[1] || 0) : 0) : aidSum(i, L.k);
    if (L.help(L.k, sum, g.t) === 'pull') pullNow();
    if (online && Array.isArray(p?.sh) && +p.sh[0] === L.k && p.sh[2]) done(i, L.press(1, L.k, g.t));
    done(i, L.tick(g.t));
  });
  // 컴퓨터 친구: 내가 위험하면 서둘러 합치고, 모아 둔 힘을 보내고, 함께 당긴다
  if (g.net === 'ai') {
    const L = c.life[0],
      M = c.life[1];
    if (L.ph === 1) {
      c.ai = Math.min(c.ai, 0.75);
      if (g.t - L.at > 1.1 + (L.k % 3) * 0.3) sendPower(1);
    }
    if (L.ph === 2 && L.hit[1] === null && (L.hit[0] !== null ? g.t - L.hit[0] > 0.3 : g.t - L.at > 1.1)) rescuePress(1);
    if (M?.ph === 2 && M.hit[0] === null && (M.hit[1] !== null ? g.t - M.hit[1] > 0.3 : g.t - M.at > 1.1)) rescuePress(1);
  }
}
/** who가 구조에 나선다: 지금부터 합친 것이 밧줄이 된다 */
function joinRescue(who, k) {
  const g = game,
    b = who ? g.op : g.me;
  g.co.aid[who] = { k, base: workOf(b.made), used: 0, hit: 0 };
  if (who === 0) {
    sfx('warn', { vary: false });
    buzz([30, 60, 30, 60, 30]);
  }
}
/** 모아 둔 힘을 한꺼번에 보낸다 */
function sendPower(who) {
  const c = game?.co,
    A = c?.aid[who],
    live = who ? c?.life?.[0] : game.op ? c?.life?.[1] : c?.sos;
  if (!A || !live || A.k !== live.k || live.ph !== 1 || c.power[who] < 1) return;
  A.used += c.power[who];
  c.power[who] = 0;
  if (!who || game.two) sfx('item', { rate: 1.2 }), buzz(15);
}
function pullNow() {
  sfx('item', { rate: 1.1 });
  buzz([15, 40, 15]);
}
/** 구조가 끝난 순간(내 기기가 판정한 것) */
function done(i, what) {
  if (what === 'win' || what === 'best') rescued(i, what);
  else if (what === 'miss') {
    const b = i ? game.op : game.me;
    b.sos = false;
    b.label(b.W / 2, b.line + 60, '이번에는 못 닿았어요');
  }
}
/** who(0 나·아래쪽, 1 친구·위쪽)가 당긴다. 당길 수 있는 구조에는 모두 손을 보탠다 */
function rescuePress(who) {
  const g = game,
    c = g?.co;
  if (!c?.life || g.done || !g.live) return;
  c.life.forEach((L, i) => {
    if (L?.ph === 2) done(i, L.press(i === who ? 0 : 1, L.k, g.t));
  });
  const S = c.sos;
  if (!who && S?.ph === 2 && c.aid[0]?.k === S.k && !c.aid[0].hit) {
    c.aid[0].hit = 1;
    sendState({ sh: aidWire() });
    peerLink.flush();
  }
  if (!who || g.two) sfx('pop', { rate: 1.3 }), buzz(12);
}
/** i번 판이 구조되었다: 작은 과일을 들어 올리고 둘이 기뻐한다 */
function rescued(i, won) {
  const g = game,
    c = g.co,
    best = won === 'best',
    b = i ? g.op : g.me;
  if (b) b.liftOff(best, !!c.life[i].why);
  i ? c.saves++ : c.saved++;
  if (g.net === 'online') savePlay(true); // 바로 적어 둔다. 앱이 곧바로 꺼져도 같은 구조를 두 번 세지 않는다
  rescueScene(i, best);
  react(0, 1, 1500);
  react(1, 1, 1500);
  if (g.net === 'online') {
    const p = findPeer(match.host ? match.guest : match.to)?.presence;
    // 어느 경기의 몇 번째 구조까지 셌는지 기록에 함께 적는다. 앱이 꺼졌다 돌아와 같은 구조를 다시 봐도 한 번이다
    const f = i ? 's' : 'g',
      key = `${c.id}:${i ? c.sos?.k : c.life[0].k}`;
    if (p)
      editRec(whoOf(p), (e) => {
        if (e.rk?.[f] === key) return;
        e.rk = { ...e.rk, [f]: key };
        e.co ||= { m: 0, l: 0, w: 0 };
        e.co[f] = (e.co[f] || 0) + 1;
      });
  }
}
/** 구조대 장면: 친구의 과일이 풍선을 타고 내려와 작은 과일들을 데리고 올라간다 */
function rescueScene(i, best) {
  const g = game;
  // 협동 합체의 장면과 겹치면 글자와 그림이 뒤엉킨다. 구조를 먼저 보여 주고, 방금 시작한 합체는 그다음에 처음부터 보여 준다
  const cut = document.querySelector('.fuse') && performance.now() - fuseShown.at < 1500 ? fuseShown : null;
  document.querySelectorAll('.fuse').forEach((e) => e.remove());
  if (cut) setTimeout(() => game === g && fuseScene(cut.F, cut.first), 2150);
  for (const [box, k] of g.two ? [['a1', 0], ['a2', 1]] : [['a1', 0]]) {
    const me = i === k, // 이 자리의 사람이 구조받았는지
      e = document.createElement('div'),
      hero = series.chars[me ? 1 - k : k],
      n = (q) => g.names[q];
    e.className = 'lift' + (best ? ' best' : '') + (me ? '' : ' far');
    e.innerHTML = '<i></i><div><svg viewBox="0 0 120 150" aria-hidden="true"><path d="M60 92 34 128M60 92l26 36M60 92v34" stroke="#7a5230" stroke-width="3" fill="none"/><path d="M60 4c32 0 48 22 48 45 0 24-22 42-48 45C34 91 12 73 12 49 12 26 28 4 60 4z" fill="#ff7d7a"/><path d="M60 4c12 0 20 22 20 45 0 24-8 42-20 45-12-3-20-21-20-45C40 26 48 4 60 4z" fill="#fff3d6"/><path d="M28 24c5-7 12-11 19-13" stroke="#ffffffc0" stroke-width="5" stroke-linecap="round" fill="none"/></svg><canvas></canvas></div><b></b>';
    $(box).append(e);
    drawChar(e.querySelector('canvas'), hero, 1);
    e.lastChild.textContent = me ? (g.net === 'ai' ? '컴퓨터 친구가 구해 줬어요!' : `${n(1 - k)} 덕분에 살았어요!`) : `${n(1 - k)}, 구조 성공!`;
    if (k && !isLandscape()) e.classList.add('flip');
    setTimeout(() => e.remove(), 2100);
  }
  sfx('coop', { vol: 0.8, vary: false });
  setTimeout(() => sfx('clap', { vary: false, vol: 0.7 }), 350);
  buzz(best ? [0, 120, 40, 60, 60] : [0, 120, 50]);
  if (best && OPT.fx) setTimeout(() => game === g && confetti(), 300);
}

/* ---------- 협동 합체 ---------- */
/** 매 틱: 누가 무엇을 만들었는지 보고 짝이 맞으면 합친다. 방장(한 폰과 컴퓨터는 이 기기)만 */
function tickFusion() {
  const g = game,
    c = g.co,
    F = c.fz;
  if (!F) return;
  const online = g.net === 'online',
    p = online ? findPeer(match.guest)?.presence : null,
    counts = (b) => DUO_FRUIT.map((l) => b.made[l]);
  let ev = null;
  const see = (slot, list, who) => {
    const was = c.duoSeen[slot];
    c.duoSeen[slot] = list;
    if (was) list.forEach((n, j) => n > was[j] && (ev = F.made(who, DUO_FRUIT[j], g.t) || ev));
  };
  if (c.turn) see(0, counts(g.me), c.lastWho);
  else {
    // 누구인지는 자리 번호로 적는다. 방장을 이어받아도 자리는 바뀌지 않는다
    see(0, counts(g.me), online ? c.my : 0);
    if (g.op) see(1, counts(g.op), 1);
    else if (p?.g === match.round && Array.isArray(p.md)) see(1, DUO_FRUIT.map((_, j) => Math.max(c.duoSeen[1]?.[j] | 0, Math.min(99, p.md[j] | 0))), 1 - c.my);
  }
  const now = (b) => (b && b.ct > 0 ? b.combo : 0);
  ev = F.chain(c.turn ? now(g.me) : now(g.me) + (g.op ? now(g.op) : Math.min(30, c.his?.c | 0)), !!c.turn, g.t) || ev;
  c.duoSig = online && !c.turn && !friendIsNew(p) ? null : F.signal(g.t); // 옛 버전 친구는 신호에 답할 수 없다
  if (ev) fused(ev.id, ev.n);
}
/** 함께 만든 과일이 태어났다 */
function fused(id, n) {
  const g = game,
    c = g.co,
    F = FUSIONS.find((f) => f.id === id);
  if (!F || n <= c.fuN) return;
  c.fuN = n;
  c.fused.push(id);
  const p = g.net === 'online' ? findPeer(match.host ? match.guest : match.to)?.presence : null,
    grow = growth(),
    r = addFused(grow.fu, `${id}|${c.id}~${n}`, {
      n: p ? whoOf(p).n : g.net === 'ai' ? '컴퓨터 친구' : '옆자리 친구',
      a: Date.now(),
      s: teamCount([boardCount(g.me), g.op ? boardCount(g.op) : (!c.turn && c.his) || {}]).s,
      m: c.mission.name,
      ...(p && { p: idsOf(whoOf(p))[0] }), // 누구와 만들었는지(이름은 바뀔 수 있다)
    });
  if (r.added) {
    store.set('fp-coop', { ...grow, fu: r.all });
    if (p) editRec(whoOf(p), (e) => ((e.co ||= { m: 0, l: 0, w: 0 }), (e.co.f = (e.co.f || 0) + 1)));
  }
  // 선물: 둘의 판에서 작은 과일이 조금 자라고 구조 힘이 찬다. 함께 만들기의 친구는 그림만 보므로 방장의 판이 곧 보인다
  for (const b of !c.turn || g.net !== 'online' || match.host ? [g.me, g.op].filter(Boolean) : []) b.growSmallest(2);
  c.power = c.power.map((v) => Math.min(SAVE.power, v + 30));
  fuseScene(F, r.first);
  react(0, 1, 1500);
  react(1, 1, 1500);
}
/** 두 과일이 양쪽에서 날아와 하나가 된다 */
let fuseShown = { at: -1e9 }; // 가장 최근에 보여 준 협동 합체
function fuseScene(F, first) {
  const g = game;
  if (document.querySelector('.lift')) return void setTimeout(() => game === g && fuseScene(F, first), 400);
  fuseShown = { F, first, at: performance.now() };
  const e = document.createElement('div');
  e.className = 'fuse' + (first ? ' first' : '');
  e.setAttribute('role', 'status');
  e.innerHTML = '<i></i><canvas></canvas><canvas></canvas><canvas></canvas><small></small><b></b>';
  $(g.two ? 'game' : 'a1').append(e);
  const [a, b, z] = e.querySelectorAll('canvas'),
    l = F.l ?? 4;
  drawIcon(a, l, { m: 1 });
  drawIcon(b, l, { m: 1 });
  drawIcon(z, F.art, { m: 1 });
  e.querySelector('small').textContent = first ? '처음 발견했어요!' : '둘이 함께 만든';
  e.querySelector('b').textContent = F.name;
  setTimeout(() => sfx('big', { rate: 1.2, vol: 0.7 }), 420);
  setTimeout(() => (first ? jingle('record') : sfx('coop', { vol: 0.7, vary: false })), 480);
  buzz([0, 420, 60, 40, 60]);
  if (first && OPT.fx) setTimeout(() => game === g && confetti(), 500);
  setTimeout(() => e.remove(), first ? 2900 : 2100);
}

/* ---------- 주고받기 ---------- */
const aidWire = () => {
  const c = game.co,
    A = c.aid[0];
  return A ? [A.k, Math.round((workOf(game.me.made) - A.base) * WORK_RATE + A.used), A.hit] : null;
};
/** 내 상태에 싣는다 */
function rescueWire(st) {
  const g = game,
    c = g.co;
  if (c.life) {
    const L = c.life[0];
    st.sv = [L.k, L.ph, Math.round(L.got), +Math.max(0, L.ph === 1 ? SAVE.time - (g.t - L.at) : L.ph === 2 ? SAVE.pull - (g.t - L.at) : 0).toFixed(1), +(L.hit[0] !== null), +(L.hit[1] !== null), L.won === 'best' ? 2 : L.won ? 1 : 0, L.why];
    st.sh = aidWire();
    st.md = DUO_FRUIT.map((l) => g.me.made[l]);
    st.dg = Math.round(dangerOf(g.me) * 100);
  }
  if (c.fz && st.co) {
    const S = c.duoSig,
      o = c.fz.last;
    st.co.fu = o ? [o.n, FUSIONS.findIndex((f) => f.id === o.id)] : null;
    st.co.sg = S ? [FUSIONS.findIndex((f) => f.id === S.id), S.who, +S.left.toFixed(1)] : null;
  }
}
/** 친구의 상태에서 읽는다(협동 합체는 방장이 보낸 것만) */
function rescueRead(p) {
  const c = game.co;
  if (Number.isFinite(p.dg)) c.hisDg = Math.max(0, Math.min(100, p.dg)) / 100;
  if (match.host || !p.co) return;
  const fu = p.co.fu,
    sg = p.co.sg;
  if (Array.isArray(fu) && fu[0] > c.fuN && FUSIONS[fu[1]]) fused(FUSIONS[fu[1]].id, +fu[0]);
  c.duoSig = Array.isArray(sg) && FUSIONS[sg[0]]?.l ? { id: FUSIONS[sg[0]].id, who: +sg[1], left: +sg[2] || 0 } : null;
}
const rescueSave = (c) => ({ life: c.life?.[0].save() || null, stormed: c.stormed, sosDone: c.sosDone, aid: c.aid[0], power: c.power[0], saves: c.saves, saved: c.saved, fz: c.fz?.save() || null, fuN: c.fuN, fused: c.fused, sos: c.sos });
function rescueLoad(c, d) {
  if (!d) return;
  if (c.life && d.life) c.life[0] = new Lifeline(c.life[0].max, d.life);
  c.stormed = d.stormed | 0;
  c.sosDone = d.sosDone | 0;
  c.aid[0] = d.aid || null;
  c.power[0] = Math.max(0, Math.min(SAVE.power, +d.power || 0));
  Object.assign(c, { saves: d.saves | 0, saved: d.saved | 0, fuN: d.fuN | 0, fused: Array.isArray(d.fused) ? d.fused : [], sos: d.sos || null });
  // 방장을 이어받았으면 저장본에 없을 수 있다. 번호가 뒤로 가면 새로 만든 것이 무시되므로 처리한 번호부터 잇는다
  if (c.fz) c.fz = new FusionWatch({ ...d.fz, n: Math.max(d.fz?.n | 0, c.fuN) });
}

/* ---------- 화면 ---------- */
/** who의 자리에 지금 보여 줄 구조 {kind: 'pull'|'help'|'wait'|'pulled', got, left} */
function rescueView(who) {
  const g = game,
    c = g.co,
    of = (L) => L?.on && { k: L.k, why: L.why, ph: L.ph, got: L.got, left: (L.ph === 1 ? SAVE.time : SAVE.pull) - (g.t - L.at), hit: L.hit.map((h) => h !== null) },
    mine = of(c.life[who]),
    S = c.sos,
    his = g.op ? of(c.life[1 - who]) : !who && S && (S.ph === 1 || S.ph === 2) ? { k: S.k, why: S.why, ph: S.ph, got: S.got, left: S.left, hit: [!!S.hit[0], !!(S.hit[1] || (c.aid[0]?.k === S.k && c.aid[0].hit))] } : null;
  if (mine?.ph === 2 && !mine.hit[0]) return { kind: 'pull', ...mine };
  if (his?.ph === 2 && !his.hit[1]) return { kind: 'pull', ...his };
  if (his?.ph === 1) return { kind: 'help', ...his };
  if (mine?.ph === 1) return { kind: 'wait', ...mine };
  const on = mine?.ph === 2 ? mine : his?.ph === 2 ? his : null;
  return on && { kind: 'pulled', ...on };
}
const sosBox = [1, 2].map((i) => {
  const e = document.createElement('div');
  e.className = 'sos';
  e.hidden = true;
  e.setAttribute('role', 'status');
  e.innerHTML = '<canvas></canvas><div><b></b><u><s></s></u><small></small></div><button></button>';
  $('a' + i).append(e);
  const act = () => {
    const v = game?.co?.life && rescueView(i - 1);
    if (v?.kind === 'pull') rescuePress(i - 1);
    else if (v?.kind === 'help') sendPower(i - 1);
  };
  const b = e.querySelector('button');
  b.addEventListener('pointerdown', (ev) => (ev.stopPropagation(), ev.preventDefault(), act()));
  b.addEventListener('click', (ev) => ev.detail === 0 && act()); // 키보드
  return e;
});
const sigBox = [1, 2].map((i) => {
  const e = document.createElement('div');
  e.className = 'sig';
  e.hidden = true;
  e.innerHTML = '<canvas></canvas><span></span>';
  $('a' + i).append(e);
  return e;
});
function drawRescue() {
  const g = game,
    c = g.co;
  for (const who of [0, 1]) {
    const e = sosBox[who],
      v = c.life && !g.done && g.live && (!who || g.two) ? rescueView(who) : null;
    if (v && e.hidden) {
      // 과일이 쌓인 아래쪽을 가리지 않게, 위가 비어 있으면 선 바로 아래에 띄운다. 떠 있는 동안에는 자리를 바꾸지 않는다
      const B = who ? g.op : g.me,
        r = $('c' + (who + 1)).getBoundingClientRect(),
        q = $('a' + (who + 1)).getBoundingClientRect(),
        flip = who && !isLandscape(), // 마주 앉은 친구의 판은 거꾸로다
        small = g.two || r.height < 460,
        free = Math.min(B.H, ...B.fs.filter((f) => f.l < SEED && f.age > 0.8).map((f) => f.y - f.r)) > B.line + 120,
        t = $('h' + (who + 1)).getBoundingClientRect();
      e.dataset.s = +small; // 작은 판에서는 두 줄로 줄이고, 한 폰으로 둘이 할 때는 판 대신 아래 단추 줄 위에 얹는다
      e.dataset.up = g.two ? 2 : +free;
      e.style.setProperty('--y', Math.round(g.two ? (flip ? t.top - q.top : q.bottom - t.bottom) : (flip ? q.bottom - r.bottom : r.top - q.top) + (r.height * (B.line + 9)) / B.H) + 'px');
    }
    e.hidden = !v;
    if (v) {
      const friend = g.net === 'ai' ? '컴퓨터 친구' : g.names[1 - who],
        k = v.kind + v.k,
        btn = e.querySelector('button');
      if (e.dataset.k !== k) {
        e.dataset.k = k;
        e.className = 'sos ' + v.kind;
        drawChar(e.querySelector('canvas'), series.chars[v.kind === 'wait' ? who : 1 - who], v.kind === 'help' ? 8 : v.kind === 'wait' ? 3 : 1);
        e.querySelector('b').textContent = { help: v.why ? `${friend}${/친구$/.test(friend) ? '' : '님'} 판에 씨앗이 쏟아져요!` : `${friend}${/친구$/.test(friend) ? '가' : '님이'} 위험해요!`, wait: v.why ? '씨앗 소나기! 친구를 불렀어요' : '구조 요청을 보냈어요', pull: '지금 같이 당겨요!', pulled: '친구를 기다려요' }[v.kind];
        btn.hidden = v.kind === 'wait' || v.kind === 'pulled';
      }
      e.querySelector('s').style.width = (v.ph === 2 ? 100 : v.got) + '%';
      const t = Math.max(0, Math.ceil(v.left)) + '초',
        small = e.querySelector('small'),
        say = e.dataset.s === '1' ? t : { help: `합치면 밧줄이 길어져요 · ${t}`, wait: `친구가 밧줄을 만들고 있어요 · ${t}`, pull: `거의 동시에 당기면 더 많이 구해요 · ${t}`, pulled: t }[v.kind];
      if (small.textContent !== say) small.textContent = say;
      if (!btn.hidden) {
        const n = Math.round(c.power[who]),
          txt = v.kind === 'pull' ? '당기기' : n ? `힘 보내기 ${n}` : '합쳐 줘요';
        if (btn.textContent !== txt) btn.textContent = txt;
        btn.disabled = v.kind === 'help' && !n;
      }
    }
    // 협동 합체의 신호
    const s = sigBox[who],
      S = !g.done && g.live && (!who || g.two) && !v ? c.duoSig : null,
      my = g.net === 'online' ? c.my : who;
    s.hidden = !S;
    if (!S) continue;
    const F = FUSIONS.find((f) => f.id === S.id),
      mine = S.who === my && !(c.turn && g.net === 'local'),
      name = FRUITS[F.l][0],
      to = /[근감론박]$/.test(name) || name === '멜론' ? '을' : '를',
      key = S.id + S.who;
    if (s.dataset.k !== key) (s.dataset.k = key), drawIcon(s.firstChild, F.l, { m: 6 }), s.classList.toggle('mine', mine);
    const say = mine ? `${name} 신호를 보냈어요 · ${Math.ceil(S.left)}초` : `${name}${to} 만들면 둘이 합체! · ${Math.ceil(S.left)}초`;
    if (s.lastChild.textContent !== say) s.lastChild.textContent = say;
  }
  // 친구 판의 위험도: 대전과 똑같이 작은 판의 테두리 색과 글자로
  if (!c.turn && !g.two) {
    const lv = g.done ? 0 : dangerLv(g.op ? dangerOf(g.op) : c.hisDg || 0, g.dg || 0);
    if (g.dg !== lv) (g.dg = lv), ($('opp').dataset.dg = lv), setText('opDg', DANGER[lv]);
  }
}
/** 결과 화면: 함께 만든 과일과 서로 구한 수 */
function rescueResult() {
  const c = game.co,
    el = $('coMade'),
    list = FUSIONS.filter((f) => c.fused.includes(f.id)),
    n = c.saves + c.saved;
  el.hidden = !list.length && !n;
  if (el.hidden) return;
  el.innerHTML = (n ? `<p><b>${n}번</b> 서로 구했어요${c.saves && c.saved ? ` · 내가 ${c.saves}번, 친구가 ${c.saved}번` : ''}</p>` : '') + (list.length ? `<div>${list.map((f) => `<span><canvas></canvas>${f.name}${c.fused.filter((x) => x === f.id).length > 1 ? ` x${c.fused.filter((x) => x === f.id).length}` : ''}</span>`).join('')}</div>` : '');
  el.querySelectorAll('canvas').forEach((cv, i) => drawIcon(cv, list[i].art, { m: 1 }));
}
/** 도감의 '발견' 목록에 들어갈 둘이 함께 만든 과일 */
function fusedItems() {
  const fu = growth().fu;
  return FUSIONS.map((f, i) => {
    const r = fusedOf(fu, f.id);
    return { art: f.art, name: f.name, g: [2, 2, 3, 4, 3][i], on: !!r, from: '둘이서', fz: f.id, sub: r ? f.text : f.how + ' 나타나요', date: r ? `${dateText(r.first.a)} ${esc(r.first.n || '친구')}님과 처음 · ${r.n}번 만듦` : '' };
  });
}
/** 함께 만든 날, 친구, 그때의 기록 */
function showFused(id) {
  const f = FUSIONS.find((q) => q.id === id),
    r = fusedOf(growth().fu, id),
    day = (t) => new Date(t).toLocaleDateString('ko-KR', { year: 'numeric', month: 'long', day: 'numeric' });
  if (!r) return;
  showFound({ art: f.art, name: f.name, tag: '둘이 함께 만든 과일', color: '#e0567a', text: f.text, quiet: true });
  const list = document.createElement('ul');
  list.className = 'fzl';
  for (const v of [...r.list].reverse().slice(0, 5)) {
    const li = document.createElement('li');
    li.textContent = `${day(v.a)} · ${v.n || '친구'}님과 · ${v.m || '협동'} · 둘이 ${(v.s | 0).toLocaleString()}점`;
    list.append(li);
  }
  document.querySelector('.found p').after(list);
  const s = document.querySelector('.found small');
  s.textContent = `지금까지 ${r.n}번 만들었어요`;
}
