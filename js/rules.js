/**
 * 대전 규칙 묶음(화면과 관계없는 계산만). 클래식은 board.js 그대로이고, 여기 있는 것은 규칙을 골랐을 때만 켜진다
 *   pang  팡팡 대전: 과일 배달·낚시·교환·분열·자리 바꾸기 + 말랑 물리
 *   chaos 카오스: 여섯 가지 환경이 차례로 온다
 *   lab   과일 연구소: 서로 다른 두 과일을 조합한다
 *   coop  협동
 */
const RULES = {
  classic: { name: '클래식', sub: '처음부터 있던 규칙 그대로' },
  pang: { name: '팡팡', sub: '과일을 배달하고 낚고 바꿔요', skills: true, soft: true, parry: true, spRate: [0.82, 1.2, 1.02, 0.88, 0.8, 1.16, 1.85, 0.41] },
  chaos: { name: '카오스', sub: '빙판, 태풍, 화산이 번갈아 와요', env: true, parry: true },
  lab: { name: '연구소', sub: '두 과일을 조합해 새 과일 발견', lab: true, keepMelon: true, parry: true },
  coop: { name: '협동', sub: '한 팀이 되어 미션을 깨요', keepMelon: true },
  quirk: { name: '별난 과일', sub: '과일마다 튀고 구르는 게 달라요', traits: true },
};

/* ---------- 말랑 물리: 팡팡 규칙에서만 ---------- */
// bounce 튀는 정도, heavy 무게 배율, soak 부딪힌 상대의 속도를 줄이는 비율(복숭아의 충격 흡수)
const SOFT = { 0: { bounce: 0.62 }, 6: { heavy: 1.9 }, 7: { bounce: 0, soak: 0.55 } };

/* ---------- 별난 과일: 과일마다 다른 물리(혼자 하는 특별한 놀이에서만) ---------- */
/*
 * bounce 탄성, heavy 무게 배율, grip 마찰, calm 잘 안 구르는 정도(닿아 있을 때 한 단계마다 도는 힘을 이만큼 뺀다). 적지 않은 것은 클래식과 같다.
 * 마찰만 높이면 미끄러지지 않는 대신 더 굴러가서 calm을 따로 두었다.
 * 처음에는 이것만 넣는다. 끌어당기기(체리)·충격파(수박)·진동 줄이기(멜론)는 어디로 굴러갈지 알기 어려워지므로 아직 넣지 않았다(docs/BALANCE_REPORT.md)
 * 클래식·팡팡·카오스·협동의 물리는 이 표를 보지 않는다
 */
const TRAIT = {
  0: { bounce: 0.6, say: '통통 튀어요' },
  1: { bounce: 0.24, grip: 0.3, say: '매끈해서 잘 미끄러져요' },
  2: { bounce: 0.06, grip: 1.1, calm: 0.16, say: '까끌까끌해서 잘 안 굴러요' },
  3: { grip: 0.75, heavy: 1.15, calm: 0.03, say: '얌전히 굴러가요' },
  4: { bounce: 0.42, say: '부딪히면 튕겨요' },
  5: { bounce: 0, grip: 0.7, calm: 0.06, say: '말랑해서 안 튀어요' },
  6: { bounce: 0.08, heavy: 1.9, say: '무거워서 밀어내요' },
  7: { bounce: 0, heavy: 0.8, calm: 0.04, say: '폭신하고 가벼워요' },
  8: { bounce: 0.04, grip: 1.1, heavy: 1.3, calm: 0.12, say: '듬직하게 자리를 지켜요' },
  9: { bounce: 0.02, grip: 0.9, heavy: 1.15, calm: 0.08, say: '느릿느릿 움직여요' },
  10: { bounce: 0.05, heavy: 1.3, say: '아무도 못 밀어요' },
};

/* ---------- 스킬(아이템 10~14) ---------- */
/*
 * pick   고르는 순서. me 내 판, op 상대 판
 * min/max 고를 수 있는 과일 단계(수박 10, 씨앗은 언제나 보호)
 * cool   같은 스킬을 다시 쓰기까지(초), guard 당한 쪽이 다음 낚시·교환에서 보호받는 시간(초)
 * warn   도착 예고 시간(초), time 고르는 제한 시간(초). 지나면 저절로 취소되고 아이템은 그대로 남는다
 */
const SKILLS = {
  10: { key: 'deliver', name: '과일 배달', desc: '내 작은 과일 하나를 골라 친구 판에 배달해요', pick: ['me'], min: 0, max: 4, cool: 3, guard: 0, warn: 2.4, time: 8, ask: ['보낼 과일을 눌러요'] },
  11: { key: 'fish', name: '과일 낚시', desc: '친구 판의 과일 하나를 낚아 와요', pick: ['op'], min: 0, max: 5, cool: 6, guard: 6, warn: 1, time: 9, ask: ['낚을 과일을 눌러요'] },
  12: { key: 'swap', name: '맞바꾸기', desc: '내 과일 하나와 친구 과일 하나를 맞바꿔요', pick: ['me', 'op'], min: 0, max: 6, cool: 6, guard: 6, warn: 0, time: 12, ask: ['내 과일을 눌러요', '바꿀 친구 과일을 눌러요'] },
  13: { key: 'split', name: '과일 분열', desc: '과일 하나를 한 단계 작은 과일 둘로 나눠요', pick: ['me'], min: 1, max: 7, cool: 4, guard: 0, warn: 0, time: 8, ask: ['나눌 과일을 눌러요'] },
  14: { key: 'move', name: '자리 바꾸기', desc: '내 판의 두 과일 자리를 서로 바꿔요', pick: ['me', 'me'], min: 0, max: 9, cool: 4, guard: 0, warn: 0, time: 10, ask: ['첫 번째 과일을 눌러요', '자리를 바꿀 과일을 눌러요'] },
};
const PANG_POOL = [0, 1, 2, 3, 4, 4, 5, 5, 6, 7, 8, 9, 9, 10, 10, 10, 11, 11, 12, 13, 14];
const TX_WAIT = 12; // 이 시간(초) 동안 답이 없으면 취소를 요청한다
const WHY_NOT = { over: '이미 끝난 판이에요', guard: '친구가 보호받는 중이에요', gone: '그 과일은 벌써 사라졌어요', full: '친구에게 배달이 밀려 있어요', busy: '친구가 지금은 받을 수 없대요', late: '연결이 늦어 취소했어요' };

Object.assign(Board.prototype, {
  /** 규칙에 맞게 판을 준비한다. 생성자가 부른다 */
  setupRule() {
    const R = RULES[this.rule] || RULES.classic;
    this.skills = !!R.skills;
    this.soft = !!R.soft;
    this.traits = !!R.traits;
    this.parry = !!R.parry; // 놓은 과일이 합쳐질 틈을 준다: 씨앗이 떨어지기 직전에 맞춰 합치면 반격이 된다
    this.keepMelon = !!R.keepMelon;
    this.spRate = R.spRate || BALANCE.spRate; // 필살 게이지가 차는 빠르기(과일 친구마다)
    this.isLab = !!R.lab;
    this.sel = null; // 고르는 중인 스킬
    this.incoming = []; // 곧 도착할 과일 {l, x, left, from}
    this.out = new Map(); // 답을 기다리는 내 행동
    this.seen = new Map(); // 이미 처리한 상대 행동 → 그때 준 답(같은 것이 또 와도 한 번만 처리한다)
    this.txn = 0;
    this.coolOf = {};
    this.guardT = 0;
    this.owed = []; // 돌려받을 아이템(칸이 비면 들어온다)
    this.env = R.env ? { seed: this.envSeed ?? 1, k: null, on: false, left: 0 } : null;
    this.envT = 0;
    this.lab = 0;
    this.labQuiet = 0;
    this.labSel = null;
    this.mishap = 0;
    if (this.soft)
      Events.on(this.engine, 'collisionStart', (e) => {
        for (const p of e.pairs) {
          const a = p.bodyA.plugin.fruit,
            b = p.bodyB.plugin.fruit;
          for (const [q, o] of [[a, b], [b, a]])
            if (q && o && !o.gone && SOFT[q.l]?.soak && !o.body.isStatic) Body.setVelocity(o.body, { x: o.body.velocity.x * SOFT[q.l].soak, y: o.body.velocity.y * SOFT[q.l].soak });
        }
      });
  },
  /** 과일 한 개의 재질. 클래식은 늘 같고, 규칙과 환경에 따라 달라진다 */
  bodyOf(l) {
    const slip = this.event === 'slip',
      s = this.soft ? SOFT[l] : this.traits ? TRAIT[l] : null,
      ice = this.env?.on && this.env.k === 'ice';
    return {
      restitution: this.bounce ?? s?.bounce ?? (l === SEED ? 0.3 : 0.16),
      friction: ice ? 0.004 : slip ? 0.01 : (s?.grip ?? FRUIT.friction),
      frictionStatic: ice ? 0.01 : slip ? 0.05 : s?.grip ? s.grip * 1.7 : FRUIT.frictionStatic,
      frictionAir: 0.012,
      slop: 0.03,
      ...(s?.heavy ? { density: 0.001 * s.heavy } : {}),
    };
  },

  /** 별난 과일: 잘 안 구르는 과일은 닿아 있는 동안 도는 힘과 옆으로 미는 힘이 빨리 빠진다 */
  stepTraits() {
    for (const f of this.fs) {
      const k = TRAIT[f.l]?.calm;
      if (!k || !f.wasHit || f.body.isStatic) continue;
      const v = f.body.velocity;
      Body.setAngularVelocity(f.body, f.body.angularVelocity * (1 - k));
      Body.setVelocity(f.body, { x: v.x * (1 - k * 0.5), y: v.y });
    }
  },

  /* ---------- 고르기 ---------- */
  /** 아이템 칸 i의 스킬을 쓰려고 고르기를 시작한다. 아이템은 확정될 때까지 그대로 있다 */
  beginSkill(i) {
    const t = this.items[i],
      S = SKILLS[t];
    if (!S || this.dead || this.frozen) return false;
    if (this.sel) return this.cancelSkill(), false;
    if (this.coolOf[t] > 0) return this.label(this.W / 2, this.line + 60, `${Math.ceil(this.coolOf[t])}초 뒤에 쓸 수 있어요`), false;
    if (S.pick[0] === 'me' && !this.fs.some((f) => this.canPick(f, S))) return this.label(this.W / 2, this.line + 60, '고를 과일이 없어요'), false;
    this.sel = { t, got: [], left: S.time };
    return true;
  },
  /** 고를 수 있는 과일인지: 합쳐지거나 자라는 중, 씨앗·폭탄·무지개, 수박, 방금 나뉜 과일은 안 된다 */
  canPick(f, S) {
    const full = RADIUS[f.l] * (f.puff > 0 ? BALANCE.puff : 1);
    return !f.gone && f.l < SEED && f.l !== 10 && f.l >= S.min && f.l <= S.max && !(f.wait > 0) && !(f.gift > 0 && S.key === 'deliver') && (f.age ?? 9) > 0.4 && (f.r ?? full) >= full * 0.97;
  },
  /** side 판의 과일 f를 골랐다. 다 고르면 실행한다. 온라인 상대 판은 {id, l, x, y}만 있으면 된다 */
  pickFor(side, f) {
    const s = this.sel;
    if (!s || !f || this.dead || this.frozen) return false;
    const S = SKILLS[s.t],
      want = S.pick[s.got.length];
    if (side !== want || !this.canPick(f, S) || s.got.includes(f)) return false;
    s.got.push(f);
    if (s.got.length < S.pick.length) return true;
    this.sel = null;
    return this.runSkill(s.t, s.got);
  },
  cancelSkill() {
    if (!this.sel) return false;
    this.sel = null;
    return true;
  },
  runSkill(t, got) {
    const S = SKILLS[t],
      i = this.items.indexOf(t);
    // 고르는 사이에 합쳐져 사라졌으면 쓰지 않은 것으로 한다
    if (i < 0 || S.pick.some((w, k) => w === 'me' && (got[k].gone || !this.canPick(got[k], S)))) {
      this.label(this.W / 2, this.line + 60, '과일이 사라져서 취소했어요');
      return false;
    }
    this.items.splice(i, 1);
    this.coolOf[t] = S.cool;
    if (S.key === 'split') this.splitFruit(got[0]);
    else if (S.key === 'move') this.moveFruits(got[0], got[1]);
    else {
      const tx = { id: `${this.round || 0}-${this.side || 'a'}-${++this.txn}`, k: S.key[0], t },
        mine = S.pick[0] === 'me' ? got[0] : null,
        his = S.pick.at(-1) === 'op' ? got.at(-1) : null;
      if (mine) {
        Object.assign(tx, { l: mine.l, x: +(mine.x / this.W).toFixed(3) });
        tx.back = { l: mine.l, x: mine.x, y: mine.y };
        this.takeOut(mine);
      }
      if (his) Object.assign(tx, { f: his.id, fl: his.l });
      tx.wait = 0;
      this.out.set(tx.id, tx);
      this.onTx?.(tx);
    }
    this.snd && sfx('use');
    return true;
  },
  /** 과일을 판에서 들어낸다(합체가 아니므로 점수는 없다) */
  takeOut(f) {
    this.remove(f);
    this.fs = this.fs.filter((q) => q !== f);
    this.fx.push({ fly: 1, l: f.l, x: f.x, y: f.y, r: f.r, t: 0, life: 0.45 });
  },
  /** 빈자리가 좁아도 끼지 않게 작게 넣고 제 크기로 자라게 한다 */
  putIn(l, x, y, o = {}) {
    const r = RADIUS[l],
      f = this.add(l, Math.max(r, Math.min(this.W - r, x)), Math.min(this.H - r, y), 0.45);
    return Object.assign(f, { age: 0.5, z: 0.6, zv: 5 }, o);
  },
  splitFruit(f) {
    const l = f.l - 1,
      r = RADIUS[l];
    this.takeOut(f);
    for (const s of [-1, 1]) this.push(this.putIn(l, f.x + s * r * 0.9, f.y, { wait: 1.4, tame: 1, z: 0.8 }), s * 150, -160);
    this.burst(f.x, f.y, f.r, FRUITS[f.l][3], 10, '#ffffff', true);
    this.snd && sfx('pop');
  },
  moveFruits(a, b) {
    const A = { l: a.l, x: a.x, y: a.y },
      B = { l: b.l, x: b.x, y: b.y };
    this.takeOut(a);
    this.takeOut(b);
    this.putIn(A.l, B.x, B.y);
    this.putIn(B.l, A.x, A.y);
    for (const q of [A, B]) this.fx.push({ ring: 1, x: q.x, y: q.y, r: 40, t: 0, life: 0.4 });
    this.snd && sfx('pop', { rate: 1.3 });
  },

  /* ---------- 주고받기 ---------- */
  /*
   * 판마다 주인이 자기 판을 판정한다. 보내는 쪽은 답(ack)이 올 때까지 과일과 아이템을 맡아 두고,
   * 받는 쪽은 행동 번호마다 한 번만 처리하고 같은 답을 돌려준다. 순서가 바뀌거나 여러 번 와도 결과가 같다.
   *   r 1 됨, 0 안 됨(전부 돌려받음), 2 방패에 막힘(과일은 돌아오고 아이템은 쓴 것으로)
   */
  handleTx(tx) {
    if (!tx || typeof tx.id !== 'string') return null;
    if (this.seen.has(tx.id)) return this.seen.get(tx.id);
    const ack = { id: tx.id, r: 0 },
      no = (why) => (ack.why = why),
      okL = (l) => Number.isInteger(l) && l >= 0 && l <= 9;
    if (tx.c) no('late');
    else if (this.dead || this.closed) no('over');
    else if (!['d', 'f', 's'].includes(tx.k)) no('gone');
    else if (tx.k === 'd') {
      if (!okL(tx.l) || !(tx.x >= 0 && tx.x <= 1)) no('gone');
      else if (this.incoming.length >= 3) no('full');
      else if (this.busy) no('busy');
      else if (this.shield > 0) ack.r = 2;
      else {
        ack.r = 1;
        this.incoming.push({ l: tx.l, x: tx.x * this.W, left: SKILLS[10].warn, from: tx.h ? 'help' : 'op' });
        this.label(this.W / 2, this.line + 60, tx.h ? '도움이 와요!' : '과일이 배달돼요!');
        this.snd && sfx('item');
      }
    } else {
      const f = this.fs.find((q) => q.id === tx.f && q.l === tx.fl);
      if (this.guardT > 0) no('guard');
      else if (this.shield > 0) ack.r = 2;
      else if (!f || !this.canPick(f, { ...SKILLS[tx.k === 'f' ? 11 : 12] }) || (tx.k === 's' && !okL(tx.l))) no('gone');
      else {
        ack.r = 1;
        ack.l = f.l;
        ack.x = +(f.x / this.W).toFixed(3);
        this.guardT = SKILLS[tx.k === 'f' ? 11 : 12].guard;
        this.takeOut(f);
        if (tx.k === 's') this.putIn(tx.l, f.x, f.y);
        this.label(this.W / 2, this.line + 60, tx.k === 'f' ? `${FRUITS[f.l][0]}를 낚였어요!`.replace(/(귤|감|멜론)를/, '$1을') : '과일이 바뀌었어요!');
        this.snd && sfx('hit');
      }
    }
    if (ack.r === 2) this.label(this.W / 2, this.line + 60, '방패로 막았어요!'), this.snd && sfx('shield');
    this.seen.set(tx.id, ack);
    while (this.seen.size > 40) this.seen.delete(this.seen.keys().next().value);
    return ack;
  },
  handleAck(a) {
    const tx = a && this.out.get(a.id);
    if (!tx) return false; // 이미 끝난 행동의 답은 무시한다
    this.out.delete(a.id);
    const say = (s) => this.label(this.W / 2, this.line + 60, s);
    if (a.r === 1) {
      if (tx.k === 'f') this.incoming.push({ l: tx.fl, x: (a.x ?? 0.5) * this.W, left: SKILLS[11].warn, from: 'me' }), say('낚았다!');
      else if (tx.k === 's') this.putIn(tx.fl, tx.back.x, tx.back.y), say('맞바꿨어요!');
      else say('배달 완료!');
      if (tx.k === 'd') this.gave = (this.gave || 0) + 1;
    } else if (a.r === 2) {
      say('방패에 막혔어요');
      // 한 번 돌아온 과일은 다시 튕기지 않는다(답은 한 번뿐이라 끝없이 오가지 않는다)
      if (tx.k === 'd') this.incoming.push({ l: tx.l, x: tx.x * this.W, left: 1.5, from: 'back' });
      else if (tx.back) this.putIn(tx.back.l, tx.back.x, tx.back.y);
    } else {
      if (tx.back) this.putIn(tx.back.l, tx.back.x, tx.back.y);
      if (tx.t != null) this.owed.push(tx.t), (this.coolOf[tx.t] = 0);
      say(WHY_NOT[a.why] || '취소됐어요');
    }
    return true;
  },
  /** 상대에게 보낼 만큼만 추린 행동 목록과 답 목록 */
  txWire() {
    return this.out.size ? [...this.out.values()].map(({ back, wait, t, ...q }) => q) : null;
  },
  ackWire() {
    return this.seen.size ? [...this.seen.values()].slice(-10) : null;
  },
  stepSkills(dt) {
    for (const k in this.coolOf) this.coolOf[k] -= dt;
    this.guardT -= dt;
    for (const f of this.fs) {
      if (f.wait > 0) f.wait -= dt;
      if (f.gift > 0) f.gift -= dt;
    }
    while (this.owed.length && this.items.length < 3) this.items.push(this.owed.shift());
    if (this.sel && ((this.sel.left -= dt) <= 0 || this.sel.got.some((f) => f.gone))) {
      this.label(this.W / 2, this.line + 60, this.sel.left <= 0 ? '시간이 지나 취소했어요' : '과일이 사라져서 취소했어요');
      this.sel = null;
    }
    for (const tx of this.out.values()) if ((tx.wait += dt) > TX_WAIT && !tx.c) (tx.c = 1), this.onTx?.(tx);
    if (this.frozen || this.dead) return;
    for (const q of this.incoming) q.left -= dt;
    const now = this.incoming.filter((q) => q.left <= 0);
    if (!now.length) return;
    this.incoming = this.incoming.filter((q) => q.left > 0);
    for (const q of now) {
      const r = RADIUS[q.l],
        f = this.add(q.l, Math.max(r, Math.min(this.W - r, q.x)), -r);
      f.age = -0.8; // 배달 때문에 바로 지지 않게
      if (q.from === 'op') f.gift = 7;
      this.push(f, 0, 260);
      this.snd && sfx('drop', { rate: 0.9 });
    }
  },
  /** 배달받은 과일을 금방 합치면 반격이 된다. merge가 부른다 */
  giftCounter(a, b, x, y) {
    if (!(a.gift > 0 || b.gift > 0) || this.solo) return;
    this.label(x, y - 40, '잘 받았어요! 반격 +2');
    this.snd && sfx('counter');
    this.gifts = (this.gifts || 0) + 1;
    this.sent += 2;
    this.onAtk?.(2);
    this.onCounter?.(2);
  },

  /* ---------- 카오스 환경 ---------- */
  /** 지금 시각의 환경을 켜고 끈다. T는 모두가 함께 쓰는 경기 시계 */
  stepEnv(dt) {
    const E = this.env;
    this.envT += dt;
    const now = envAt(E.seed, this.clock ?? this.envT),
      on = now.phase === 'on' && !this.dead;
    E.phase = now.phase;
    E.left = now.left;
    E.next = now.k;
    if (on !== E.on || (on && E.k !== now.k)) {
      E.k = on ? now.k : null;
      E.on = on;
      E.at = 0;
      this.applyEnv();
      if (on) this.say(ENVS[now.k].name + '!');
      this.onEnv?.(E.k);
    }
    if (!on) return;
    E.at += dt;
    const g = this.engine.gravity,
      k = E.k;
    if (k === 'wind') g.x = Math.sin((this.clock ?? this.envT) * 1.1) * 0.5;
    if (k === 'volcano') {
      const beat = Math.floor((ENV_TIME.on - now.left) / 3);
      if (beat !== E.beat) {
        E.beat = beat;
        if (beat > 0) {
          this.shake = 0.5;
          for (const f of this.fs) if (!f.body.isStatic) this.push(f, f.vx + (f.x - this.W / 2) * 0.4, f.vy - 170 - 140 * (f.y / this.H));
          this.fx.push({ ring: 1, x: this.W / 2, y: this.H, r: this.W * 0.6, t: 0, life: 0.7, c: '#ff7a3d' });
          this.snd && sfx('bomb', { vol: 0.5, rate: 0.8 });
        }
      }
    }
    if (k === 'beach')
      for (const f of this.fs) {
        if (f.body.isStatic) continue;
        const sub = Math.max(0, Math.min(1, (f.y + f.r - this.H * 0.45) / (2 * f.r)));
        if (!sub) continue;
        const v = f.body.velocity;
        Body.applyForce(f.body, f.body.position, { x: 0, y: -f.body.mass * g.y * 0.001 * sub * (f.l <= 3 ? 1.12 : 0.72) });
        Body.setVelocity(f.body, { x: v.x * 0.985, y: v.y * 0.97 });
      }
  },
  /** 환경에 맞게 물리값을 바꾸고, 끝나면 처음 값으로 되돌린다 */
  applyEnv() {
    const k = this.env?.on ? this.env.k : null,
      g = this.engine.gravity;
    g.x = 0;
    g.y = (GRAVITY / 1000) * (k === 'space' ? 0.35 : 1);
    if (this.env) this.env.beat = null;
    for (const f of this.fs) {
      const m = this.bodyOf(f.l);
      f.body.friction = m.friction;
      f.body.frictionStatic = m.frictionStatic;
    }
    for (const w of this.walls) {
      w.keep ||= [w.friction, w.frictionStatic];
      [w.friction, w.frictionStatic] = k === 'ice' ? [0.004, 0.01] : w.keep;
    }
  },

  /* ---------- 연구소 ---------- */
  chargeLab(L) {
    if (!this.isLab || this.labQuiet > 0 || this.lab >= 100) return;
    this.lab = Math.min(100, this.lab + 7 + L * 1.5);
    if (this.lab >= 100) this.say('조합 준비 완료!'), this.snd && sfx('special', { vol: 0.4 });
  },
  labStart() {
    if (!this.isLab || this.lab < 100 || this.dead || this.frozen || this.labSel) return false;
    this.labSel = { got: [], left: 20 };
    return true;
  },
  labCancel() {
    const on = !!this.labSel;
    this.labSel = null;
    return on;
  },
  /** 조합할 과일을 누른다. 다시 누르면 빠진다 */
  labPick(f) {
    const s = this.labSel;
    if (!s || !f || f.gone || f.l > 10) return false;
    if (s.got.includes(f)) s.got = s.got.filter((q) => q !== f);
    else if (s.got.length < 2) s.got.push(f);
    else s.got = [s.got[1], f];
    return true;
  },
  /** 고른 두 과일의 결과 미리보기 */
  labLook() {
    const s = this.labSel;
    if (!s) return null;
    if (s.got.some((f) => f.gone)) return { why: '고른 과일이 사라졌어요. 다시 골라 주세요' };
    if (s.got.length < 2) return { why: s.got.length ? '두 번째 과일을 눌러요' : '첫 번째 과일을 눌러요' };
    const R = findRecipe(s.got[0].l, s.got[1].l);
    if (!R) return { why: s.got[0].l === s.got[1].l ? '서로 다른 과일을 골라야 해요' : '이 둘은 어울리지 않아요' };
    return { r: R, warn: this.labWarn(R) };
  },
  /** 지금 써도 소용없는 효과면 미리 알려 준다 */
  labWarn(R) {
    const s = this.labSel?.got || [],
      rest = this.fs.filter((f) => !s.includes(f) && !f.gone && f.l < SEED),
      pairs = rest.some((f, i) => rest.some((q, j) => j > i && q.l === f.l && q.l < 10)),
      [x, y] = this.labSpot(s);
    if ((R.id === 'love' || R.id === 'bolt') && !pairs) return '지금은 합칠 짝이 없어요';
    if (R.id === 'pink' && !rest.some((f) => f.l <= 6 && Math.hypot(f.x - x, f.y - y) < PINK.range)) return '가까이에 키울 과일이 없어요';
    if (R.id === 'plum' && ![this.fog, this.ice, this.flip, this.wobble, this.blind].some((v) => v > 0) && !this.fs.some((f) => f.puff > 0) && !this.pend) return '지금은 걸린 방해가 없어요';
    if (R.id === 'gold' && this.solo && !this.fs.some((f) => f.l === SEED)) return '지금은 치울 씨앗이 없어요';
    return '';
  },
  labSpot(s) {
    return s.length < 2 ? [this.W / 2, this.H * 0.6] : [(s[0].x + s[1].x) / 2, (s[0].y + s[1].y) / 2];
  },
  /** 조합을 확정한다. 재료와 게이지는 성공할 때만, 한 번만 쓴다 */
  labConfirm() {
    const look = this.labLook(),
      s = this.labSel;
    if (!look?.r || this.lab < 100 || this.dead || this.frozen) return null;
    const R = look.r,
      [x, y] = this.labSpot(s.got),
      n = R.id;
    this.labSel = null;
    this.lab = 0;
    for (const f of s.got) this.takeOut(f);
    this.labQuiet = 4; // 효과로 이어진 합체는 게이지를 채우지 않는다
    if (n === 'love') this.magnet = 6;
    else if (n === 'bolt') this.pairUp(1), (this.magnet = 2.5);
    else if (n === 'pink') {
      const near = this.fs.filter((f) => f.l <= 6 && !f.gone && Math.hypot(f.x - x, f.y - y) < PINK.range).sort((a, b) => a.l - b.l).slice(0, PINK.max);
      for (const f of near) {
        this.takeOut(f);
        this.putIn(f.l + 1, f.x, f.y);
        this.burst(f.x, f.y, 14, '#ff9fc0', 7, '#ffffff');
      }
    } else if (n === 'plum') {
      this.fog = this.flip = this.wobble = this.blind = this.ice = 0;
      if (this.iced) this.freeze(false);
      for (const f of this.fs) f.puff = 0;
      this.pend = 0;
    } else if (n === 'fairy') this.guard = 10;
    else if (n === 'gold') {
      for (const f of this.fs)
        if ((f.l === SEED || f.l === BOMB) && Math.hypot(f.x - x, f.y - y) < 220) this.remove(f), this.burst(f.x, f.y, 14, '#ffd84a', 6, '#ffffff');
      this.fs = this.fs.filter((f) => !f.gone);
      if (!this.solo) (this.sent += 8), this.onAtk?.(8), this.onSend?.(9);
    }
    this.score += R.pts;
    this.fx.push({ made: R.art, x, y, r: 46, t: 0, life: 1.6 }, { ring: 1, x, y, r: this.W * 0.4, t: 0, life: 0.7 });
    this.burst(x, y, 60, '#ffd84a', 16, '#ff9fc0', true);
    this.say(R.name + '!');
    this.flash = 0.3;
    this.snd && sfx('special');
    this.onDiscover?.(R);
    return R;
  },
  stepLab(dt) {
    this.labQuiet -= dt;
    if (this.labSel && !this.solo && (this.labSel.left -= dt) <= 0) this.labCancel(), this.label(this.W / 2, this.line + 60, '시간이 지나 취소했어요');
    // 혼자 하는 연구소에는 가끔 사고가 난다: 방해를 푸는 조합도 쓸모가 있게
    if (this.solo && !this.frozen && !this.dead && (this.mishap += dt) > 38) {
      this.mishap = 0;
      const t = [3, 10, 0, 4][(this.luckOf() * 4) | 0];
      if (t) this.suffer(t);
      else (this.pend = Math.min(BALANCE.maxPending, this.pend + 3)), (this.pt = 0), this.say('연구소에 씨앗이 쏟아져요!');
    }
  },
});

/* ---------- 카오스 시간표 ---------- */
const ENV_TIME = { calm: 9, warn: 3, on: 12 };
const ENVS = {
  ice: { name: '빙판', desc: '과일이 미끄러져요', icon: '#8fd8ff', key: 0 },
  space: { name: '우주', desc: '둥실둥실 가벼워져요', icon: '#7b6ff0', key: 1 },
  beach: { name: '해변', desc: '물에 둥둥 떠올라요', icon: '#35b8d8', key: 2 },
  wind: { name: '태풍', desc: '바람이 좌우로 불어요', icon: '#6fae9a', key: 3 },
  magnet: { name: '자석 지대', desc: '같은 과일끼리 끌려가요', icon: '#e5484d', key: 4 },
  volcano: { name: '화산', desc: '3초마다 바닥이 울려요', icon: '#ff7a3d', key: 5 },
};
/** 여섯 환경을 한 번씩 섞어서 돈다. 같은 씨앗값과 시각이면 누가 계산해도 같다 */
function envAt(seed, T) {
  const one = ENV_TIME.calm + ENV_TIME.warn + ENV_TIME.on,
    n = Math.max(0, Math.floor(T / one)),
    t = Math.max(0, T) - n * one,
    order = Object.keys(ENVS),
    lap = Math.floor(n / order.length),
    rnd = seededRandom((seed ^ 0x3c6ef372) + lap * 7919);
  for (let i = order.length - 1; i > 0; i--) {
    const j = (rnd() * (i + 1)) | 0;
    [order[i], order[j]] = [order[j], order[i]];
  }
  const k = order[n % order.length];
  if (t < ENV_TIME.calm) return { k, phase: 'calm', left: ENV_TIME.calm - t };
  if (t < ENV_TIME.calm + ENV_TIME.warn) return { k, phase: 'warn', left: ENV_TIME.calm + ENV_TIME.warn - t };
  return { k, phase: 'on', left: one - t };
}

/* ---------- 연구소 조합표 ---------- */
const GRADES = [['일반', '#5c6f88'], ['희귀', '#1f66d6'], ['영웅', '#8a49c9'], ['전설', '#b45f00'], ['신화', '#d8204a']]; // 흰 글자가 잘 보이는 색
const PINK = { range: 150, max: 4 };
// id와 순서는 저장에 쓰이므로 바꾸거나 다시 쓰지 않는다. a·b는 재료, art는 그림 번호, g는 등급
const RECIPES = [
  { id: 'love', name: '러브베리', a: 2, b: 1, art: 14, g: 0, pts: 20, eff: '6초 동안 가까운 같은 과일끼리 끌어당겨요', hint: '빨간 과일 둘이 만나면 사랑에 빠져요' },
  { id: 'bolt', name: '번개베리', a: 0, b: 4, art: 15, g: 1, pts: 30, eff: '한 쌍을 바로 합치고 연쇄 합체를 노려요', hint: '가장 작은 과일과 새콤한 주황 과일' },
  { id: 'pink', name: '핑크애플', a: 6, b: 7, art: 16, g: 1, pts: 40, eff: '가까운 과일을 4개까지 한 단계 키워요', hint: '빨간 볼과 분홍 볼이 닮았어요' },
  { id: 'plum', name: '마법자두', a: 3, b: 5, art: 17, g: 2, pts: 50, eff: '안개, 얼음, 거꾸로 같은 방해를 모두 풀어요', hint: '보라색 과일이 가을 과일을 만나면' },
  { id: 'fairy', name: '요정멜론', a: 7, b: 9, art: 18, g: 3, pts: 80, eff: '10초 동안 선을 넘어도 지지 않아요', hint: '부끄럼쟁이와 새침데기가 친해지면' },
  { id: 'gold', name: '황금수박', a: 9, b: 10, art: 19, g: 4, pts: 150, eff: '둘레의 씨앗을 없애고, 대전에서는 씨앗 8개로 공격해요', hint: '가장 큰 두 과일이 힘을 합치면' },
];
const findRecipe = (l, m) => RECIPES.find((r) => (r.a === l && r.b === m) || (r.a === m && r.b === l)) || null;

/* ---------- 컴퓨터가 스킬 대상을 고르는 법 ---------- */
/** 스킬 t로 고를 과일들. 마땅한 것이 없으면 null */
function aiTargets(b, foe, t) {
  const S = SKILLS[t],
    mine = b.fs.filter((f) => b.canPick(f, S)),
    his = foe.fs.filter((f) => foe.canPick(f, S)),
    count = (fs, l) => fs.reduce((n, f) => n + (f.l === l), 0),
    lone = mine.filter((f) => count(b.fs, f.l) === 1).sort((p, q) => p.y - q.y),
    want = his.filter((f) => count(b.fs, f.l) % 2 === 1).sort((p, q) => q.l - p.l);
  if (S.key === 'deliver') return lone[0] ? [lone[0]] : null;
  if (S.key === 'fish') return want[0] ? [want[0]] : null;
  if (S.key === 'swap') return want[0] && lone.find((f) => f.l !== want[0].l) ? [lone.find((f) => f.l !== want[0].l), want[0]] : null;
  if (S.key === 'split') {
    const f = mine.find((q) => count(b.fs, q.l - 1) >= 1 && count(b.fs, q.l) === 1);
    return f ? [f] : null;
  }
  const near = (f, x, y, r) => Math.hypot(f.x - x, f.y - y) < f.r + r + 8;
  for (const p of mine)
    for (const q of mine)
      if (p !== q && p.l !== q.l && b.fs.some((f) => f !== p && f !== q && f.l === p.l && near(f, q.x, q.y, p.r)) && !b.fs.some((f) => f !== p && f.l === p.l && near(f, p.x, p.y, p.r))) return [p, q];
  return null;
}
/** 컴퓨터: 게이지가 차면 만들 수 있는 조합 가운데 쓸모 있고 등급이 높은 것을 고른다 */
function aiLab(b) {
  if (b.lab < 100 || !b.labStart()) return false;
  for (const R of [...RECIPES].reverse()) {
    const p = b.fs.find((f) => f.l === R.a && !f.gone),
      q = b.fs.find((f) => f.l === R.b && !f.gone);
    if (!p || !q) continue;
    b.labSel.got = [p, q];
    if (!b.labWarn(R)) return !!b.labConfirm();
  }
  b.labCancel();
  return false;
}
/** 컴퓨터: 칸 i의 스킬을 바로 쓴다 */
function aiUseSkill(b, foe, i) {
  const t = b.items[i],
    got = aiTargets(b, foe, t);
  if (!got || !b.beginSkill(i)) return false;
  const ok = got.every((f, k) => b.pickFor(SKILLS[t].pick[k], f));
  if (!ok) b.cancelSkill();
  return ok;
}
