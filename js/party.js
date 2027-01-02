/**
 * 3~4명 대전(최후의 1인): 방장이 모두의 상태를 모아 다시 나눠 주고 탈락 순서와 승자를 정한다.
 * 공격은 살아 있는 상대에게 차례로 돌아간다. 두 명일 때는 online.js의 1대1 흐름을 그대로 쓴다
 */
const PARTY_MAX = 4;
/** 다른 참가자의 최신 상태. 친구끼리는 직접 연결하지 않으므로 방장이 모아 준 것(rl)을 읽는다 */
function stateOf(id) {
  if (id.startsWith('gone-')) return null;
  if (match.host || id === match.to) return findPeer(id)?.presence;
  return findPeer(match.to)?.presence?.rl?.[id];
}
const newRival = (s) => ({ id: s.id, k: s.k, n: s.n, c: s.c, s: 0, v: 0, rf: [], last: null, ra: 0, rx: 0, re: 0 });
const isOut = (id) => game.out.includes(id);
/** 공격할 상대를 직접 고른다. 같은 사람을 다시 고르면 다시 차례로 돌아간다 */
function setTarget(id) {
  if (!game?.party || game.me.dead) return false;
  game.aimAt = id && id !== game.aimAt && game.party.some((o) => o.id === id && !isOut(id)) ? id : null;
  return true;
}
/** 고른 상대가 있으면 그 사람, 없으면 마지막으로 공격한 사람 다음 자리부터 살아 있는 상대 */
function nextTarget() {
  const ps = game.party,
    pick = game.aimAt && ps.find((o) => o.id === game.aimAt);
  if (pick && !isOut(pick.id)) return pick;
  for (let k = 1; k <= ps.length; k++) {
    const o = ps[(game.turn + k + ps.length) % ps.length];
    if (!isOut(o.id)) return o;
  }
  return null;
}
/** 공격할 때마다 다음 사람으로 넘어간다. 한 동작에서 같이 나가는 씨앗과 방해는 같은 사람에게 간다 */
function takeTarget() {
  const now = performance.now();
  if (game.tgt && now - game.tgtAt < 60 && !isOut(game.tgt.id)) return game.tgt;
  const o = nextTarget();
  if (o) {
    game.turn = game.party.indexOf(o);
    game.tgt = o;
    game.tgtAt = now;
  }
  return o;
}
const tileOf = (id) => [...$('rivals').children].find((e) => e.dataset.id === id);
const shakeTile = (id) => {
  const e = tileOf(id);
  if (!e) return;
  e.classList.remove('hit');
  void e.offsetWidth;
  e.classList.add('hit');
};
const pushX = (code, to) =>
  (game.xs = [...game.xs, [(game.xs.at(-1)?.[0] || 0) + 1, code, to]].slice(-8));

/** 게임을 시작할 때 내 판의 공격을 '차례로 다음 사람'에게 잇고 상대 칸을 만든다 */
function setupParty(me) {
  me.onSpecial = (c) => {
    cutIn(c, 'me');
    react(0, 1, 1600);
    pushX(20 + c, '*');
  };
  me.onAtk = (n) => {
    const o = takeTarget();
    if (!o) return;
    game.at[o.id] = (game.at[o.id] || 0) + n;
    whoosh();
    react(0, 1, 900);
    const e = tileOf(o.id);
    if (e) flySeeds($('c1'), me, e, n);
    setTimeout(() => shakeTile(o.id), 520);
  };
  me.onSend = (t) => {
    const o = takeTarget();
    if (!o) return;
    if (HIT_ITEM[t] != null) me.say(ITEMS[HIT_ITEM[t]][0] + ' 공격!');
    pushX(t, o.id);
    shakeTile(o.id);
  };
  $('rivals').innerHTML = game.party
    .map(() => '<button><canvas class="ra"></canvas><span><p></p><b class="num">0</b></span><canvas class="rb"></canvas><i></i></button>')
    .join('');
  game.party.forEach((o, i) => {
    const e = $('rivals').children[i];
    e.dataset.id = o.id;
    e.querySelector('p').textContent = o.n;
    drawChar(e.querySelector('.ra'), o.c, 0);
  });
}
/** 다른 사람들의 점수, 판, 나를 향한 공격을 읽는다 */
function readParty() {
  const myId = peerLink.id;
  if (!match.host) {
    const h = findPeer(match.to)?.presence;
    if (h && h.round === match.round && Array.isArray(h.out)) {
      game.out = h.out;
      syncClock(h);
      if (isOut(myId)) game.me.dead = true;
    }
  }
  let top = 0;
  for (const o of game.party) {
    const p = stateOf(o.id);
    if (!p || p.g !== match.round) continue;
    o.s = Math.max(0, Math.min(999999, p.s | 0));
    o.v = p.v === 1;
    if (Array.isArray(p.st)) o.foe = readFoe(p.st);
    if (!isOut(o.id)) top = Math.max(top, o.s);
    const a = Math.min(9999, p.at?.[myId] | 0);
    if (a > o.ra) {
      const n = Math.min(40, a - o.ra);
      o.ra = a;
      game.me.recv(n);
      if (!game.me.dead) {
        react(0, 2, 900);
        game.me.label(game.me.W / 2, game.me.line + 90, o.n + '의 공격!');
      }
    }
    if (Array.isArray(p.x))
      for (const q of p.x.slice(-8))
        if (Array.isArray(q) && q[0] > o.rx) {
          o.rx = +q[0];
          if (q[1] >= 3 && q[1] <= 10) {
            if (q[2] === myId) game.me.suffer(q[1]);
          } else if (q[1] >= 20 && q[1] < 20 + CHARS.length) cutIn(q[1] - 20, 'op', o.n + '의 필살기');
        }
    if (Array.isArray(p.e) && p.e[0] > o.re) {
      o.re = +p.e[0];
      if (EMOTES[p.e[1] | 0]) {
        showBubble('bub1', p.e[1] | 0);
        $('bub1').lastChild.textContent = o.n + ': ' + EMOTES[p.e[1] | 0][2];
        sfx('pop', { rate: 1.4, vol: 0.7 });
      }
    }
    if (p.b !== o.last) {
      o.last = p.b;
      o.rf = mergeRemote(o.rf, p.b);
    }
  }
  game.rs = top;
}
let partySentAt = 0;
function tickParty(now) {
  if (game.done) return;
  readParty();
  const b = game.me,
    myId = peerLink.id,
    all = [myId, ...game.party.map((o) => o.id)];
  let res = null;
  if (match.host) {
    // 새로 탈락한 사람. 같은 순간이면 점수가 낮은 쪽이 먼저 탈락한 것으로 본다
    const fell = [];
    if (b.dead && !isOut(myId)) fell.push([myId, b.score]);
    for (const o of game.party) {
      const p = stateOf(o.id);
      if (!isOut(o.id) && (game.left.has(o.id) || (p?.g === match.round && p.d))) fell.push([o.id, o.s]);
    }
    if (fell.length) game.out = [...game.out, ...fell.sort((x, y) => x[1] - y[1]).map((x) => x[0])];
    const alive = all.filter((id) => !isOut(id));
    if (alive.length <= 1) res = { r: match.round, rank: [...alive, ...[...game.out].reverse()], q: alive.length && all.every((id) => id === alive[0] || game.left.has(id)) ? 1 : 0 }; // q: 모두 나가서 혼자 남았다
  }
  if (now - partySentAt > 100 || res) {
    partySentAt = now;
    const st = { g: match.round, s: b.score, b: b.pack(), at: game.at, x: game.xs, v: b.fever > 0 ? 1 : null, d: b.dead ? 1 : null, st: foeWire(b) };
    if (match.host) {
      st.out = game.out;
      st.ht = game.holdTo > now ? null : +game.t.toFixed(2);
      st.rl = {};
      for (const o of game.party) {
        const p = findPeer(o.id)?.presence;
        if (p?.g === match.round) {
          o.keep = {};
          for (const k of ['g', 's', 'b', 'at', 'x', 'v', 'd', 'e', 'st']) if (p[k] != null) o.keep[k] = p[k];
        }
        if (o.keep) st.rl[o.id] = o.keep;
      }
      if (res) st.res = res;
    }
    sendState(st);
    savePlay();
  }
  if (res) return finishParty(res.rank, '', res.q);
  if (!match.host) {
    const r = findPeer(match.to)?.presence?.res;
    if (r?.r === match.round && Array.isArray(r.rank)) return finishParty(r.rank, '', r.q);
    if (match.gone && now - match.gone > GRACE_GAME) return finishParty(null, '방장과 연결이 너무 오래 끊겼어요');
  }
}
// 화면이 가려지면 매 프레임 반복이 멈추므로, 방장은 따로 상태를 계속 나눠 준다
setInterval(() => document.hidden && match.host && game?.party && !game.done && game.live && tickParty(Date.now()), 500);

/** 상대 칸: 점수, 작은 판, 다음에 공격할 사람 표시, 탈락 순위 */
let rivalsDrawnAt = 0;
function drawRivals(dt) {
  const total = game.party.length + 1,
    next = game.done || game.me.dead ? null : nextTarget(),
    now = performance.now(),
    draw = now - rivalsDrawnAt > 90;
  if (draw) rivalsDrawnAt = now;
  game.party.forEach((o, i) => {
    glideRemote(o.rf, dt);
    const e = $('rivals').children[i],
      out = isOut(o.id),
      lost = match.host && !out && !!match.lostAt[o.id],
      tag = out ? total - game.out.indexOf(o.id) + '등' : lost ? '연결 중' : game.aimAt === o.id ? '조준' : o === next ? '다음' : '';
    const cls = [out && 'out', o === next && 'next', game.aimAt === o.id && !out && 'aim', !out && o.foe?.danger > 0.6 && 'dgr', !out && o.foe?.sp >= 100 && 'rdy', o.v && !out && 'fv', game.watch === o.id && game.me.dead && 'watch', e.classList.contains('hit') && 'hit'].filter(Boolean).join(' ');
    if (e.className !== cls) e.className = cls;
    const s = e.querySelector('b'),
      t = e.lastChild;
    if (s.textContent !== String(o.s)) s.textContent = o.s;
    if (t.textContent !== tag) t.textContent = tag;
    if (out && !o.sad) {
      o.sad = true;
      drawChar(e.querySelector('.ra'), o.c, 3);
    }
    if (draw) drawMiniBoard(o.rf, 360, 520, 86, e.querySelector('.rb'));
  });
}
/** 탈락하면 남은 사람의 판을 큰 화면으로 보여 준다. 볼 판이 없으면 null */
let watchBoard = null;
function spectate(dt) {
  const g = game,
    box = $('watch');
  if (!g.me.dead || g.done) {
    box.hidden = true;
    return null;
  }
  g.deadAt ??= performance.now();
  if (performance.now() - g.deadAt < 1300) return null;
  let o = g.party.find((q) => q.id === g.watch && !isOut(q.id));
  if (!o) {
    o = g.party.find((q) => !isOut(q.id));
    if (!o) return null;
    g.watch = o.id;
  }
  watchBoard ||= Object.assign(new Board(360, 520, 1), { frozen: true, alpha: 1 });
  watchBoard.t += dt;
  watchBoard.fever = 0;
  watchBoard.fs = o.rf.map((f) => ({ ...f, px: f.x, py: f.y, pa: f.a, vx: 0, vy: 0, sq: 0, sn: 0, joy: 0, still: 0, age: 1, z: 1, hit: true, ox: 0, oy: 0 }));
  const i = g.out.indexOf(peerLink.id),
    t = (i < 0 ? '탈락!' : g.party.length + 1 - i + '등으로 탈락!') + ' ' + o.n + ' 구경 중';
  box.hidden = false;
  if (box.firstChild.textContent !== t) box.firstChild.textContent = t;
  return watchBoard;
}
/** 최후의 1인이 정해졌다. rank는 1등부터의 순서이고, null이면 승부를 내지 못한 것. quit: 모두 나가서 혼자 남았다 */
function finishParty(rank, why = '', quit = 0) {
  if (!game || game.done) return;
  const g = game,
    myId = peerLink.id,
    kind = !rank ? OUT.VOID : rank[0] !== myId ? OUT.LOSS : quit ? whenTheyLeft(playedNow()) : OUT.WIN;
  if (kind === OUT.ABORTED) (rank = null), (why = '모두 나가서 끝났어요 · 전적에 넣지 않았어요');
  g.done = true;
  g.me.frozen = true;
  addBoard(g.me);
  $('share').hidden = $('cer').hidden = true;
  $('eC').hidden = false;
  if (match.host) sendState({ pl: null });
  if (rank) saveBest(g.key, g.me.score);
  addGame(kind, g.me.ch);
  const pos = rank ? rank.indexOf(myId) + 1 : 0,
    who = (id) => (id === myId ? { id, n: g.names[0], c: g.me.ch, s: g.me.score } : g.party.find((o) => o.id === id));
  $('eT').textContent = !rank ? '승부를 못 냈어요' : pos === 1 ? '최후의 1인! 우승이에요' : pos + '등이에요';
  $('eS').textContent = why || (pos === 1 ? `${rank.length}명 중 끝까지 살아남았어요` : `${who(rank[0]).n}님이 우승했어요`);
  document.querySelector('#sheet .sc').hidden = true;
  const box = $('ranks');
  box.hidden = !rank;
  box.innerHTML = (rank || []).map(() => '<li><i></i><canvas></canvas><span></span><b class="num"></b></li>').join('');
  (rank || []).forEach((id, i) => {
    const o = who(id),
      e = box.children[i];
    if (!o) return;
    e.className = id === myId ? 'me' : '';
    e.children[0].textContent = i + 1 + '등';
    drawChar(e.children[1], o.c, i ? 0 : 1);
    e.children[2].textContent = o.n + (id === myId ? ' (나)' : '');
    e.children[3].textContent = o.s + '점';
  });
  fillStats(g.me);
  drawRematch('online');
  jingle(!rank ? 'draw' : pos === 1 ? 'win' : 'lose');
  showTip(pos > 1);
  endScene(rank && (pos === 1 ? '우승!' : pos ? pos + '등' : ''), pos === 1 ? 'win' : 'lose', rank ? 1800 : 900, () => {
    if (game !== g) return;
    $('end').hidden = false;
    if (pos === 1) confetti();
    drawIcon($('eC'), pos > 1 ? SEED : 10);
    $('again').focus();
  });
}
