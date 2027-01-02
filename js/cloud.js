/**
 * 클라우드 저장: 이 기기의 기록을 저장 묶음(v2)으로 만들고, 다른 기기의 것과 잃거나 두 번 세지 않게 합친다. 화면은 다루지 않는다.
 * 서버 통신은 ACCOUNT가 한다. ACCOUNT.ready가 아니면 아무것도 저장하거나 보내지 않는다.
 *
 * 합치는 원리: 어떤 순서로 몇 번을 합쳐도 결과가 같다.
 * - 쌓이는 수(판 수, 승, 합체, 전적…)는 기기마다 자기 몫만 늘린다(dev). 보이는 수는 모든 기기의 합
 * - 최고 점수는 큰 것, 발견·업적은 가장 이른 날짜, 협동 별은 경기 번호의 합집합
 * - 설정·닉네임·꾸미기는 마지막에 바꾼 것. 바꾼 때는 지난번에 본 값과 달라졌는지로 안다
 * - epoch: 지난 저장을 되살리면 하나 오른다. 큰 쪽이 통째로 이긴다
 * 재화(wallet)는 서버 장부에만 있으므로 묶음에 넣지 않고, 들어 있어도 버린다.
 */
window.CLOUD = (() => {
  const META = 'fp-cloud', // 이 기기의 합치기 상태
    BACKUP = 'fp-backup', // 마지막으로 적용하기 직전의 기록 한 벌
    REC_MAX = 90, // 게임은 서른 명을 남긴다(people.js). 한 사람의 기록이 여러 개로 나뉘어 있을 수 있다
    CO = ['m', 'l', 'w', 'p', 't', 'h', 's', 'g', 'c', 'f'], // 함께 한 수: 합체, 멜론, 수박, 판, 초, 하이파이브, 구해 줌, 구해 받음, 협동 성공, 함께 만든 특별한 과일
    OMOK_MAX = 40,
    DAY_MAX = 60,
    CLAIM_MAX = 1500,
    COUNTERS = ['games', 'wins', 'losses', 'draws', 'merges', 'melons', 'sent'],
    DATA_KEYS = ['suika-best', 'suika-rec', 'suika-prog', 'fp-dex', 'fp-coop', 'fp-omok'],
    SETTINGS = ['suika-ch', 'suika-nick', 'suika-opt', 'suika-bgm', 'suika-sfx', 'suika-rnd', 'suika-tut', 'fp-face', 'fp-rule', 'fp-omok-theme', 'fp-vol'];
  const isSetting = (k) => SETTINGS.includes(k) || /^fp-set[\w-]{0,40}$/.test(k);

  /* ---------- 값 다듬기 ---------- */
  const isObj = (v) => !!v && typeof v === 'object' && !Array.isArray(v),
    obj = (v) => (isObj(v) ? v : {}),
    num = (v) => (typeof v === 'number' && Number.isFinite(v) && v > 0 ? Math.min(Math.trunc(v), 1e12) : 0),
    time = (v) => (typeof v === 'number' && Number.isFinite(v) && v > 0 ? Math.min(Math.trunc(v), 8e15) : 0),
    // 반쪽 이모지나 빈 문자는 서버가 받지 못한다
    text = (s) => String(s).replace(/[\ud800-\udbff][\udc00-\udfff]|[\ud800-\udfff]|\u0000/g, (m) => (m.length === 2 ? m : '')),
    goodKey = (k) => k !== '__proto__' && k.length > 0 && k.length <= 200,
    parse = (s) => {
      try {
        return JSON.parse(s);
      } catch {
        return null;
      }
    };
  /** 열쇠 순서와 관계없이 같은 내용이면 같은 글자가 된다 */
  const canon = (v) =>
    Array.isArray(v) ? '[' + v.map(canon).join() + ']' : isObj(v) ? '{' + Object.keys(v).filter((k) => v[k] !== undefined).sort().map((k) => JSON.stringify(k) + ':' + canon(v[k])).join() + '}' : (JSON.stringify(v) ?? 'null');
  /** 객체의 값을 하나씩 다듬는다. f가 undefined를 돌려주면 버린다 */
  const mapOf = (o, f) => {
    const out = {};
    for (const k of Object.keys(obj(o))) {
      const n = text(k),
        v = goodKey(n) ? f(o[k], n) : undefined;
      if (v !== undefined) out[n] = v;
    }
    return out;
  };
  const positive = (f) => (v) => f(v) || undefined;
  /** 모르는 항목(앞으로 생길 것)도 버리지 않고 담는다 */
  const loose = (v, depth = 0) => {
    if (v === null || typeof v === 'boolean' || (typeof v === 'number' && Number.isFinite(v))) return v;
    if (typeof v === 'string') return v.length <= 2000 ? text(v) : undefined;
    if (depth > 4 || v === undefined) return undefined;
    if (Array.isArray(v)) return v.map((x) => loose(x, depth + 1)).filter((x) => x !== undefined);
    return mapOf(v, (x) => loose(x, depth + 1));
  };

  /* ---------- 합치기(순서와 횟수에 상관없는 연산만) ---------- */
  const joinMap = (a, b, f) => {
    const out = { ...a };
    for (const k of Object.keys(b)) out[k] = Object.hasOwn(a, k) ? f(a[k], b[k]) : b[k];
    return out;
  };
  const max = (a, b) => Math.max(a, b),
    min = (a, b) => Math.min(a, b),
    /** [시각, 값]: 늦은 쪽. 시각이 같으면 글자가 큰 쪽(어느 기기에서 합쳐도 같게) */
    later = (a, b) => (a[0] !== b[0] ? (a[0] > b[0] ? a : b) : canon(a) >= canon(b) ? a : b),
    rank = (v) => (isObj(v) ? 4 : Array.isArray(v) ? 3 : typeof v === 'number' ? 2 : 1);
  const joinLoose = (a, b) => {
    if (rank(a) !== rank(b)) return rank(a) > rank(b) ? a : b;
    if (isObj(a)) return joinMap(a, b, joinLoose);
    if (Array.isArray(a)) return Array.from({ length: Math.max(a.length, b.length) }, (_, i) => (i < a.length && i < b.length ? joinLoose(a[i], b[i]) : i < a.length ? a[i] : b[i])); // 자리마다
    if (typeof a === 'number') return Math.max(a, b);
    return canon(a) >= canon(b) ? a : b;
  };
  const newest = (o, n) => {
    const keys = Object.keys(o).sort();
    return keys.length <= n ? o : Object.fromEntries(keys.slice(-n).map((k) => [k, o[k]]));
  };
  const EMPTY = () => ({ v: 2, epoch: 0, best: {}, top: {}, ach: {}, day: {}, run: ['', 0], dex: {}, coop: { claimed: {}, at: {} }, lww: {}, rec: {}, omok: {}, dev: {}, etc: {} });
  const DAY = /^\d{4}-\d\d-\d\d$/;
  const goodStreak = (s) => (isObj(s) && (s.w === 0 || s.w === 1) && num(s.n) ? { w: s.w, n: num(s.n) } : null);
  /** 무엇이 와도 게임이 다룰 수 있는 묶음으로 만든다. 멀쩡한 값은 그대로다 */
  function normalize(s) {
    s = obj(s);
    const out = EMPTY(),
      stamp = (v) => (Array.isArray(v) && time(v[0]) ? v : null);
    out.epoch = Math.min(num(s.epoch), 1e9);
    out.best = mapOf(s.best, positive(num));
    out.top = mapOf(s.top, positive(num));
    out.ach = mapOf(s.ach, positive(time));
    out.day = newest(mapOf(s.day, (v, k) => (DAY.test(k) && typeof v === 'number' && v >= 0 ? num(v) : undefined)), DAY_MAX);
    if (Array.isArray(s.run) && DAY.test(s.run[0]) && num(s.run[1])) out.run = [s.run[0], num(s.run[1])];
    out.dex = mapOf(s.dex, (v) => (time(v?.at) ? { at: time(v.at), n: Math.max(1, num(v.n)) } : undefined));
    out.coop = { claimed: mapOf(obj(s.coop).claimed, (v) => (num(v) ? Math.min(num(v), 5) : undefined)), at: mapOf(obj(s.coop).at, positive(time)) };
    out.lww = mapOf(s.lww, (v, k) => {
      if (!stamp(v)) return undefined;
      const [key, field] = split(k);
      if (key === 'prog') return field === 'theme' ? (typeof v[1] === 'string' && v[1].length < 40 ? [time(v[0]), text(v[1])] : undefined) : ['skin', 'streak'].includes(field) && typeof v[1] === 'number' && Number.isFinite(v[1]) ? [time(v[0]), num(v[1])] : undefined;
      if (!isSetting(key) || field === '__proto__') return undefined;
      const x = field === null ? (typeof v[1] === 'string' && v[1].length <= 2000 ? text(v[1]) : undefined) : loose(v[1]);
      return x === undefined ? undefined : [time(v[0]), x];
    });
    const word = (v, max) => (typeof v === 'string' && v.length > 0 && v.length <= max ? text(v) : null),
      ids = (v) => [...new Set((Array.isArray(v) ? v : []).filter((x) => typeof x === 'string' && /^(FP-\d{8}|@[a-z0-9]{16})$/.test(x)))].sort().slice(0, 24);
    const met = (v) => {
      const e = isObj(v) && time(v.at) ? { at: time(v.at) } : undefined;
      if (!e) return e;
      if (stamp(v.st)) e.st = [time(v.st[0]), goodStreak(v.st[1])];
      // 누구인지(js/people.js): n 닉네임, ids 그 사람의 번호들, no 다른 사람이라고 한 번호들, to 같은 사람인 다른 기록, x 그 밖의 것
      if (stamp(v.n) && word(v.n[1], 40)) e.n = [time(v.n[0]), word(v.n[1], 40)];
      if (stamp(v.to) && word(v.to[1], 40)) e.to = [time(v.to[0]), word(v.to[1], 40)];
      if (ids(v.ids).length) e.ids = ids(v.ids);
      if (ids(v.no).length) e.no = ids(v.no);
      if (stamp(v.x) && isObj(v.x[1])) e.x = [time(v.x[0]), loose(v.x[1])];
      return e;
    };
    out.rec = mapOf(s.rec, met);
    out.omok = mapOf(s.omok, met);
    for (const [d, o] of Object.entries(obj(s.dev))) if (/^[\w~-]{1,200}$/.test(d) && d !== '__proto__') out.dev[d] = mapOf(o, positive(num));
    out.etc = mapOf(s.etc, (v, k) => (['suika-prog', 'fp-coop'].includes(k) && isObj(v) ? loose(v) : undefined));
    return out;
  }
  const split = (k) => {
    const i = k.indexOf('/');
    return i < 0 ? [k, null] : [k.slice(0, i), k.slice(i + 1)];
  };
  /**
   * 친구와의 이야기(js/bond-rules.js): 두 기기에서 따로 논 것을 잃지 않게 칸마다 합친다. 어느 차례로 몇 번 합쳐도 같다
   * 모르는 칸과 친구의 마지막 캐릭터(ch)는 늦은 쪽의 것
   */
  const joinStory = (a, b) => {
    const [n, o] = later(a, b) === a ? [a, b] : [b, a],
      p = n[1],
      q = o[1],
      s = { ...q, ...p },
      first = [time(p.d), time(q.d)].filter(Boolean); // 때는 num이 아니라 time으로 읽는다(num은 수를 1조에서 자른다)
    if (first.length) s.d = Math.min(...first);
    for (const k of ['bs', 'cb', 'cc']) if (num(p[k]) || num(q[k])) s[k] = Math.max(num(p[k]), num(q[k]));
    const list = {};
    for (const v of [p.h, q.h].filter(Array.isArray).flat()) if (Array.isArray(v) && time(v[0])) list[v[0]] = !list[v[0]] || canon(v) > canon(list[v[0]]) ? v : list[v[0]];
    if (Object.keys(list).length) s.h = Object.values(list).sort((x, y) => x[0] - y[0]).slice(-10);
    if (isObj(p.fc) || isObj(q.fc)) s.fc = joinMap(obj(p.fc), obj(q.fc), (x, y) => [0, 1].map((i) => Math.max(num(x?.[i]), num(y?.[i]))));
    if (Array.isArray(p.wk) && Array.isArray(q.wk)) s.wk = num(p.wk[0]) !== num(q.wk[0]) ? (num(p.wk[0]) > num(q.wk[0]) ? p.wk : q.wk) : p.wk.map((v, i) => Math.max(num(v), num(q.wk[i])));
    return [n[0], s];
  };
  const joinMet = (a, b) => {
    const e = { at: Math.max(a.at, b.at) };
    for (const k of ['st', 'n', 'to', 'x']) if (a[k] || b[k]) e[k] = a[k] && b[k] ? (k === 'x' ? joinStory : later)(a[k], b[k]) : a[k] || b[k];
    for (const k of ['ids', 'no']) if (a[k] || b[k]) e[k] = [...new Set([...(a[k] || []), ...(b[k] || [])])].sort().slice(0, 24);
    return e;
  };
  function join(a, b) {
    if (a.epoch !== b.epoch) return a.epoch > b.epoch ? a : b;
    return {
      v: 2,
      epoch: a.epoch,
      best: joinMap(a.best, b.best, max),
      top: joinMap(a.top, b.top, max),
      ach: joinMap(a.ach, b.ach, min),
      day: newest(joinMap(a.day, b.day, max), DAY_MAX),
      run: a.run[0] !== b.run[0] ? (a.run[0] > b.run[0] ? a.run : b.run) : a.run[1] >= b.run[1] ? a.run : b.run,
      dex: joinMap(a.dex, b.dex, (x, y) => ({ at: Math.min(x.at, y.at), n: Math.max(x.n, y.n) })),
      coop: { claimed: joinMap(a.coop.claimed, b.coop.claimed, max), at: joinMap(a.coop.at, b.coop.at, min) },
      lww: joinMap(a.lww, b.lww, later),
      rec: joinMap(a.rec, b.rec, joinMet),
      omok: joinMap(a.omok, b.omok, joinMet),
      dev: joinMap(a.dev, b.dev, (x, y) => joinMap(x, y, max)),
      etc: tidyEtc(joinMap(a.etc, b.etc, joinLoose)),
    };
  }
  /** 함께 만든 과일의 기록은 기기에서처럼 줄인다. 그냥 모으기만 하면 끝없이 커져서 저장 한도를 넘는다 */
  const tidyEtc = (etc) => {
    const c = etc['fp-coop'];
    return isObj(c?.fu) && typeof trimFused === 'function' ? { ...etc, 'fp-coop': { ...c, fu: trimFused(c.fu) } } : etc;
  };
  /** base는 있으면 함께 합친다. 기기별 몫으로 세므로 없어도 결과가 맞다 */
  const merge = (base, local, remote) => [base, local, remote].filter(isObj).map((s) => (s.v === 2 ? normalize(s) : upgrade(s))).reduce(join, normalize({}));

  /* ---------- 기기 기록 ↔ 묶음 ---------- */
  // 쌓이는 수의 이름: 'p|games', 'made|10', 'ch|x|3', 'rec|0|닉네임', 'omok|1|nick:귤', 'coop|x'
  /** raw: { 저장 열쇠: 글자 }에서 보이는 합계만 뽑는다 */
  function totals(raw) {
    const t = {},
      add = (k, v) => {
        if (num(v)) t[k] = (t[k] || 0) + num(v);
      },
      p = obj(parse(raw['suika-prog']));
    for (const k of COUNTERS) add('p|' + k, p[k]);
    for (const k of Object.keys(p)) if (/^ai\d$/.test(k)) add('p|' + k, p[k]);
    if (Array.isArray(p.made)) p.made.slice(0, 40).forEach((n, i) => add('made|' + i, n));
    for (const [i, c] of Object.entries(obj(p.ch))) if (/^\d{1,2}$/.test(i)) for (const f of ['x', 'w', 'g']) add(`ch|${f}|${i}`, c?.[f]);
    for (const [n, e] of Object.entries(obj(parse(raw['suika-rec'])))) {
      if (Array.isArray(e?.r)) for (const i of [0, 1, 2]) add(`rec|${i}|${text(n)}`, e.r[i]);
      for (const f of CO) add(`rec|${f}|${text(n)}`, e?.co?.[f]);
    }
    for (const [n, e] of Object.entries(obj(obj(parse(raw['fp-omok'])).r))) if (Array.isArray(e?.r)) for (const i of [0, 1, 2]) add(`omok|${i}|${text(n)}`, e.r[i]);
    return t;
  }
  const coopOf = (raw) => {
    const c = obj(parse(raw['fp-coop']));
    return { stars: num(c.stars), ids: Array.isArray(c.claimed) ? c.claimed.filter((x) => typeof x === 'string').map(text).filter(goodKey) : [], at: c.at, etc: rest(c, ['v', 'stars', 'claimed', 'at']) };
  };
  const rest = (o, known) => Object.fromEntries(Object.entries(o).filter(([k]) => !known.includes(k) && !/^ai\d$/.test(k)));
  const PROG_KNOWN = [...COUNTERS, 'streak', 'bestStreak', 'combo', 'made', 'ch', 'ach', 'daily', 'days', 'lastDay', 'skin', 'theme'];

  /**
   * 기기 기록에서 지난번(seen)보다 늘어난 만큼만 이 기기의 몫에 더한다.
   * 줄어 있으면(오래된 화면이 덮어썼거나 게임이 옛 상대를 지웠거나) 더하지 않는다: 두 번 세는 것보다 낫다
   */
  function absorb(raw, { state, seen, stars, ids }, device, now, first) {
    const t = totals(raw),
      own = { ...state.dev[device] },
      gain = (k, d) => {
        if (d > 0) own[k] = (own[k] || 0) + d;
      };
    for (const k of Object.keys(t)) gain(k, t[k] - (seen[k] || 0));
    const c = coopOf(raw),
      claimed = {},
      fresh = c.ids.filter((id) => !ids.includes(id)),
      extra = c.stars - stars - fresh.length;
    for (const id of c.ids) claimed[id] = 1;
    // 한 경기에 별을 여러 개 주게 되면 그 경기 번호에 묶는다. 번호가 남지 않은 옛 별은 기기 몫으로 센다
    if (extra > 0 && !first && fresh.length === 1 && extra <= 4) claimed[fresh[0]] = 1 + extra;
    else gain('coop|x', extra);

    const p = obj(parse(raw['suika-prog'])),
      lww = {},
      put = (k, v) => {
        if (v === undefined) return;
        const old = state.lww[k];
        if (old && canon(old[1]) === canon(v)) return;
        lww[k] = [first ? now : Math.max(now, (old?.[0] || 0) + 1), v];
      };
    for (const f of ['skin', 'theme', 'streak']) put('prog/' + f, p[f]);
    for (const k of Object.keys(raw).filter(isSetting)) {
      const v = k === 'suika-nick' ? null : parse(raw[k]);
      if (isObj(v)) for (const f of Object.keys(v)) put(k + '/' + f, v[f]);
      else put(k, text(raw[k]));
    }
    const met = (list, had) =>
      mapOf(list, (e, n) => {
        const at = time(e?.at) || 1,
          o = { at },
          // 한 경기가 전적, 연승, 이야기를 차례로 적는다. 때가 같은데 값이 다르면 나중에 적은 것이 이기게 때를 하나 올린다
          mark = (k, v) => {
            const was = obj(had[n])[k];
            return [was && was[0] === at && canon(was[1]) !== canon(v) ? at + 1 : at, v];
          };
        if (e?.st !== undefined) o.st = mark('st', goodStreak(e.st));
        for (const k of ['n', 'to', 'x']) if (e?.[k]) o[k] = mark(k, e[k]);
        for (const k of ['ids', 'no']) if (e?.[k]) o[k] = e[k];
        return o;
      });
    const local = normalize({
      epoch: state.epoch,
      best: parse(raw['suika-best']),
      top: { combo: p.combo, bestStreak: p.bestStreak },
      ach: p.ach,
      day: p.daily,
      run: [p.lastDay, p.days],
      dex: obj(parse(raw['fp-dex'])).lab,
      coop: { claimed, at: c.at },
      lww,
      rec: met(parse(raw['suika-rec']), state.rec),
      omok: met(obj(parse(raw['fp-omok'])).r, state.omok),
      dev: { [device]: own },
      etc: { 'suika-prog': rest(p, PROG_KNOWN), 'fp-coop': c.etc },
    });
    return { state: join(state, local), seen: t, stars: c.stars, ids: c.ids };
  }
  /** 예전 저장(v1: 저장 열쇠를 그대로 담은 것)을 v2로. 그 저장을 만든 기기를 알면 그 기기의 몫이 된다 */
  function upgrade(save, device) {
    const raw = {};
    for (const [k, v] of Object.entries(obj(save))) if (DATA_KEYS.includes(k) || isSetting(k)) raw[k] = typeof v === 'string' ? v : JSON.stringify(v);
    return absorb(raw, { state: { ...normalize({}), epoch: Math.min(num(obj(save).epoch), 1e9) }, seen: {}, stars: 0, ids: [] }, device || 'legacy', 2, true).state;
  }

  const sum = (state) => {
    const t = {};
    for (const d of Object.values(state.dev)) for (const k of Object.keys(d)) t[k] = (t[k] || 0) + d[k];
    return t;
  };
  /** 이어서 한 날 수. 두 기기에서 번갈아 했어도 날짜별 기록으로 다시 센다 */
  const runDays = ([last, days], daily) => {
    if (!last) return 0;
    let n = 0;
    const d = new Date(last + 'T12:00Z');
    while (Object.hasOwn(daily, d.toISOString().slice(0, 10))) n++, d.setUTCDate(d.getUTCDate() - 1);
    return Math.max(days, n);
  };
  /** 묶음을 게임이 읽는 저장 글자로. keep은 덮어쓰지 말고 이어받을 지금 기록(통째로 바꿀 때는 {}) */
  function materialize(state, keep) {
    const t = sum(state),
      out = {},
      old = (k) => obj(parse(keep[k])),
      group = (kind) => {
        const g = {};
        for (const k of Object.keys(t)) {
          const [a, f] = k.split('|', 2);
          if (a === kind) (g[k.slice(a.length + f.length + 2)] ||= {})[f] = t[k];
        }
        return g;
      },
      lww = (k, d) => state.lww[k]?.[1] ?? d,
      put = (k, v, empty) => {
        if (!empty || keep[k] !== undefined) out[k] = JSON.stringify(v);
      };
    put('suika-best', { ...old('suika-best'), ...state.best }, !Object.keys(state.best).length);

    const p = { ...old('suika-prog'), ...state.etc['suika-prog'] };
    for (const k of COUNTERS) p[k] = t['p|' + k] || 0;
    for (const k of Object.keys(t)) if (/^p\|ai\d$/.test(k)) p[k.slice(2)] = t[k];
    p.made = Array.from({ length: Math.max(11, ...Object.keys(t).filter((k) => k.startsWith('made|')).map((k) => +k.slice(5) + 1)) }, (_, i) => t['made|' + i] || 0);
    p.ch = {};
    for (const [i, c] of Object.entries(group('ch'))) p.ch[i] = { ...obj(old('suika-prog').ch)[i], x: c.x || 0, w: c.w || 0, g: c.g || 0 };
    p.combo = state.top.combo || 0;
    p.streak = lww('prog/streak', 0);
    p.bestStreak = state.top.bestStreak || 0;
    p.ach = { ...state.ach };
    p.daily = { ...state.day };
    p.lastDay = state.run[0];
    p.days = runDays(state.run, state.day);
    p.skin = lww('prog/skin', 0);
    p.theme = lww('prog/theme', 'auto');
    put('suika-prog', p);

    const people = (kind, prev, cap) => {
      const g = group(kind);
      return Object.fromEntries(
        [...new Set([...Object.keys(state[kind]), ...Object.keys(g)])]
          .map((n) => {
            const m = state[kind][n] || { at: 1 },
              c = g[n] || {},
              e = { ...obj(prev[n]), r: [c[0] || 0, c[1] || 0, c[2] || 0], at: m.at };
            if (e.co || CO.some((f) => c[f])) {
              e.co = { m: c.m || 0, l: c.l || 0, w: c.w || 0 };
              for (const f of CO) if (c[f]) e.co[f] = c[f];
            }
            if (m.st) e.st = m.st[1];
            for (const k of ['n', 'to', 'x']) if (m[k]) e[k] = m[k][1];
            for (const k of ['ids', 'no']) if (m[k]) e[k] = m[k];
            return [n, e];
          })
          .sort((a, b) => b[1].at - a[1].at || (a[0] < b[0] ? -1 : 1))
          .slice(0, cap),
      );
    };
    const rec = people('rec', old('suika-rec'), REC_MAX),
      omok = people('omok', obj(old('fp-omok').r), OMOK_MAX);
    put('suika-rec', rec, !Object.keys(rec).length);
    put('fp-omok', { v: 1, r: omok }, !Object.keys(omok).length);
    put('fp-dex', { ...old('fp-dex'), v: 1, lab: { ...state.dex } }, !Object.keys(state.dex).length);

    const ids = Object.keys(state.coop.claimed),
      stars = (t['coop|x'] || 0) + ids.reduce((a, id) => a + state.coop.claimed[id], 0),
      mine = coopOf(keep).ids.filter((id) => ids.includes(id));
    put('fp-coop', { ...state.etc['fp-coop'], v: 1, stars, claimed: [...ids.filter((id) => !mine.includes(id)).sort(), ...mine].slice(-CLAIM_MAX), at: { ...state.coop.at } }, !stars && !Object.keys(state.etc['fp-coop'] || {}).length); // 별이 없어도 함께 만든 과일은 있을 수 있다

    for (const k of Object.keys(state.lww)) {
      const [key, field] = split(k);
      if (key === 'prog') continue;
      if (field === null) out[key] ??= state.lww[k][1];
      else {
        const o = isObj(parse(out[key])) ? parse(out[key]) : { ...old(key) };
        o[field] = state.lww[k][1];
        out[key] = JSON.stringify(o);
      }
    }
    return out;
  }

  /* ---------- 이 기기의 저장소 ---------- */
  // 아직 못 남긴 값(js/store.js)이 있으면 그쪽이 새것이다
  const box = typeof store === 'object' && store?.force ? store : null,
    rawOf = (k) => (box ? box.raw(k) : localStorage.getItem(k));
  const keysNow = () => (box ? box.keys() : Object.keys(localStorage)).filter((k) => DATA_KEYS.includes(k) || isSetting(k));
  const readRaw = () => Object.fromEntries(keysNow().map((k) => [k, rawOf(k)]).filter(([, v]) => v !== null));
  const write = (k, v) => {
    if (box) return box.force(k, v);
    if (v === null || v === undefined) localStorage.removeItem(k);
    else localStorage.setItem(k, v);
    if (localStorage.getItem(k) !== (v ?? null)) throw new Error('storage');
  };
  const readMeta = () => {
    const m = obj(parse(localStorage.getItem(META)));
    return isObj(m.state)
      ? { ...m, state: normalize(m.state), seen: obj(m.seen), stars: num(m.stars), ids: Array.isArray(m.ids) ? m.ids : [] }
      : { state: normalize({}), seen: {}, stars: 0, ids: [], uid: null, at: 0, dirty: true, none: true };
  };
  const writeMeta = ({ none, ...m }) => write(META, JSON.stringify(m));
  /** 게임이 이미 읽어 둔 값도 새 기록으로 바꾼다. 안 그러면 다음 저장 때 옛 값으로 덮어쓴다 */
  const refreshGame = () => {
    try {
      if (typeof prog === 'object' && prog) {
        const p = obj(parse(rawOf('suika-prog')));
        for (const k of Object.keys(prog)) if (!(k in p) && /^ai\d$/.test(k)) delete prog[k];
        Object.assign(prog, p);
      }
      if (typeof readOpt === 'function') readOpt(rawOf('suika-opt'));
      if (typeof VOL === 'object' && VOL) Object.assign(VOL, obj(parse(rawOf('fp-vol'))));
    } catch {}
  };
  /** 이 기기 기록이 raw일 때의 기준점 */
  const mark = (raw) => ({ seen: totals(raw), stars: coopOf(raw).stars, ids: coopOf(raw).ids });

  /** 지금 기록을 묶음으로. 늘어난 몫을 기기 상태에 적어 두므로 여러 번 불러도 두 번 세지 않는다 */
  function collect(now = Date.now()) {
    let m = readMeta();
    if (m.applying) restoreRaw(m), (m = readMeta()); // 적용하다 꺼졌다면 먼저 되돌린다
    const raw = readRaw(),
      next = absorb(raw, m, ACCOUNT.deviceId(), m.none ? 1 : now, !!m.none);
    writeMeta({ ...m, ...next });
    return next.state;
  }
  function restoreRaw(m) {
    const b = obj(parse(localStorage.getItem(BACKUP)));
    if (!isObj(b.raw)) {
      if (m.applying) writeMeta({ ...m, applying: false, ...mark(readRaw()) });
      return false;
    }
    for (const k of keysNow()) if (!Object.hasOwn(b.raw, k)) write(k, null);
    for (const k of Object.keys(b.raw)) if (DATA_KEYS.includes(k) || isSetting(k)) write(k, b.raw[k]);
    writeMeta({ ...m, applying: false, ...mark(b.raw) });
    refreshGame();
    return true;
  }
  /** 합친 상태를 이 기기에 쓴다. 바뀐 저장 열쇠를 돌려준다. 하나라도 제대로 안 써지면 전부 되돌리고 예외를 던진다 */
  function put(state, extra = {}, whole = false) {
    const m = readMeta(),
      before = readRaw(),
      replace = whole || state.epoch !== m.state.epoch,
      after = materialize(state, replace ? {} : before),
      same = (k) => after[k] === before[k] || (before[k] !== undefined && k !== 'suika-nick' && canon(parse(after[k])) === canon(parse(before[k])) && parse(before[k]) !== null),
      changed = Object.keys(after).filter((k) => !same(k));
    if (replace) for (const k of DATA_KEYS) if (k in before && !(k in after)) changed.push(k);
    if (changed.length) {
      write(BACKUP, JSON.stringify({ at: Date.now(), raw: before }));
      try {
        writeMeta({ ...m, applying: true });
        for (const k of changed) write(k, after[k] ?? null);
        writeMeta({ ...m, ...extra, state, applying: false, ...mark(readRaw()) });
      } catch (e) {
        restoreRaw({ ...m, applying: true });
        throw e;
      }
      refreshGame();
      try {
        CLOUD.onapply?.(changed);
      } catch {}
    } else writeMeta({ ...m, ...extra, state, ...mark(before) });
    return changed;
  }

  /* ---------- 밖에서 쓰는 기능 ---------- */
  const fail = (code, error) => ({ ok: false, data: { code }, error });
  const good = (data = null) => ({ ok: true, data, error: null });
  const STORAGE = '이 기기에 저장할 자리가 없어요';
  /** 저장이 남지 않는 창(사생활 보호 등)에서는 기기 번호가 매번 바뀌어 기록이 불어나므로 맞추지 않는다 */
  const canStore = () => {
    try {
      const id = ACCOUNT.deviceId();
      return localStorage.getItem('suika-device') === id;
    } catch {
      return false;
    }
  };
  /** fresh: 아직 한 판도 안 한 곳이면 저절로 지은 닉네임과 처음 설정 대신 가져온 것을 쓴다 */
  const apply = (save, fresh) => {
    try {
      const mine = collect();
      return good({ changed: put(merge(null, fresh ? { ...mine, lww: {} } : mine, save)) });
    } catch {
      return fail('storage', STORAGE);
    }
  };
  /** 마지막으로 적용하기 직전으로 되돌린다(이 기기만). 그 뒤에 한 게임의 몫은 서버에 남아 있어 다시 맞추면 돌아온다 */
  const restore = () => {
    try {
      collect();
      return restoreRaw(readMeta()) ? good() : fail('no_backup', '되돌릴 기록이 없어요');
    } catch {
      return fail('storage', STORAGE);
    }
  };

  let state_ = null,
    error_ = null,
    running = null,
    timer = null,
    tries = 0,
    touched = 0;
  const setState = (s, e = null) => ((state_ = s), (error_ = e));
  /** { state: 'off'|'signedOut'|'ok'|'pending'|'error', at: 마지막으로 맞춘 때, error, code } */
  function status() {
    if (!ACCOUNT.ready) return { state: 'off', at: 0, error: null, code: null };
    const m = readMeta();
    return { state: state_ || (!ACCOUNT.hasSession() ? 'signedOut' : m.at && !m.dirty ? 'ok' : 'pending'), at: time(m.at), error: error_?.error ?? null, code: error_?.data?.code ?? null };
  }
  const read = (r) => (r.save === null ? null : r.save?.v === 2 ? normalize(r.save) : upgrade(r.save, r.device));

  async function run(choice) {
    let seen = touched,
      changed = [];
    try {
      if (!canStore()) return setState('error', fail('storage', STORAGE)), error_;
      collect();
      const r = await ACCOUNT.syncLoad();
      if (!r.ok) return down(r);
      let now = r.data;
      for (let i = 0; i < 3; i++) {
        if (now.save && num(now.save.v) > 2) return setState('error', fail('newer', '게임을 새 버전으로 바꾼 뒤 다시 해 주세요')), error_;
        const remote = read(now),
          local = collect(), // 기다리는 동안 끝난 경기도 담는다
          m = readMeta(),
          uid = now.publicId;
        if (m.uid && m.uid !== uid && !choice) return setState('error', fail('other_account', '이 기기에는 다른 계정의 기록이 있어요. 합칠지, 이 계정의 기록만 쓸지 골라 주세요')), error_;
        if (m.uid && m.uid !== uid && choice === 'merge') {
          // 다른 계정에서 센 몫은 이름을 달리해 담는다. 여러 번 합쳐도 한 번만 세진다
          const tag = '~' + m.uid.slice(3),
            moved = { ...local, epoch: remote?.epoch || 0, dev: Object.fromEntries(Object.entries(local.dev).map(([d, c]) => [d + tag, c])) };
          changed = put(join(remote || normalize({}), normalize(moved)), { uid, dirty: true });
        } else if (m.uid !== uid && choice === 'replace') changed = put(remote || normalize({}), { uid, dirty: true }, true);
        else if (!m.uid && remote?.dev[ACCOUNT.deviceId()] && now.save.v === 2) {
          // 이 기기는 맞춘 적이 있는데 그 상태만 지워졌다. 서버의 합계를 넘는 만큼만 새로 한 것으로 본다
          const raw = readRaw(),
            base = materialize(remote, {});
          changed = put(absorb(raw, { state: remote, ...mark(base) }, ACCOUNT.deviceId(), 1, true).state, { uid, dirty: true });
        } else {
          let mine = local;
          // 첫 기기의 설정에 지금 시각을 붙여, 나중에 로그인하는 새 기기의 기본값에 밀리지 않게 한다
          if (!remote) mine = { ...local, lww: mapOf(local.lww, ([t, v]) => [t < 3 ? Date.now() : t, v]) };
          changed = [...changed, ...put(remote ? join(mine, remote) : mine, { uid, dirty: true })];
        }
        choice = null;
        const next = readMeta().state;
        if (remote && now.save.v === 2 && canon(remote) === canon(next)) return done(seen, changed);
        const s = await ACCOUNT.syncSave(now.rev, next, ACCOUNT.deviceId());
        if (!s.ok) return down(s);
        if (s.data.status === 'saved') return done(seen, changed);
        now = s.data;
        if (now.publicId !== uid) return down(fail('login', '로그인이 필요해요'));
      }
      return down(fail('busy', '다른 기기와 맞추는 중이에요. 잠시 뒤 다시 할게요'));
    } catch {
      return setState('error', fail('storage', STORAGE)), error_;
    }
  }
  function done(seen, changed) {
    const m = readMeta(),
      dirty = touched !== seen; // 맞추는 사이에 또 바뀐 것이 있으면 다음 차례에
    writeMeta({ ...m, at: Date.now(), dirty });
    tries = 0;
    setState(dirty ? 'pending' : 'ok');
    if (dirty) later_(5000);
    return good({ changed: [...new Set(changed)] });
  }
  /** 실패. 인터넷 문제면 나중에 저절로 다시 한다 */
  function down(r) {
    const code = r.data?.code;
    if (code === 'login') setState('signedOut');
    else if (['network', 'load', 'rate_limited', 'busy'].includes(code)) {
      setState('pending', r);
      later_([30, 120, 600][Math.min(tries++, 2)] * 1000);
    } else setState('error', r);
    return r;
  }
  const later_ = (ms) => {
    clearTimeout(timer);
    timer = setTimeout(() => sync(), ms);
  };
  /** 지금 맞춘다. 이미 하는 중이면 그 결과를 함께 기다린다 */
  const sync = () => start();
  function start(choice) {
    if (!ACCOUNT.ready) return Promise.resolve(fail('off', '계정 기능이 꺼져 있어요'));
    if (running) return choice ? running.then(() => start(choice)) : running;
    clearTimeout(timer);
    return (running = run(choice).finally(() => (running = null)));
  }
  /** 기록이나 설정이 바뀔 때마다 부른다. 5초 동안 모았다가 한 번 맞춘다 */
  function touch() {
    if (!ACCOUNT.ready) return;
    touched++;
    try {
      collect(); // 로그인하지 않았어도 바꾼 때를 적어 둔다
      const m = readMeta();
      if (!m.dirty) writeMeta({ ...m, dirty: true });
    } catch {}
    if (!ACCOUNT.hasSession()) return void setState('signedOut');
    if (state_ !== 'error') setState('pending');
    if (!running) later_(5000);
  }
  /** 다른 계정으로 로그인했을 때의 선택. 'merge' 이 기기 기록을 합친다, 'replace' 그 계정의 기록만 쓴다(지금 것은 fp-backup에 한 벌 남는다) */
  const resolveAccount = (choice) => (['merge', 'replace'].includes(choice) ? start(choice) : Promise.resolve(fail('bad_input', '다시 골라 주세요')));
  /** 서버의 지난 저장으로 되돌리고 이 기기에도 적용한다. id는 ACCOUNT.saveHistory()의 것 */
  async function restoreServer(id) {
    if (!ACCOUNT.ready) return fail('off', '계정 기능이 꺼져 있어요');
    const first = await sync(); // 지금 것을 먼저 올려야 되돌리기를 또 되돌릴 수 있다
    if (!first.ok) return first;
    const r = await ACCOUNT.restoreSave(id);
    return r.ok ? sync() : r;
  }
  /** 계정을 지운 뒤 부른다. 게임 기록은 이 기기에 남고 계정과의 연결만 잊는다 */
  function forget() {
    clearTimeout(timer);
    setState(null);
    try {
      localStorage.removeItem(META);
      localStorage.removeItem(BACKUP);
    } catch {}
  }
  if (ACCOUNT.ready) window.addEventListener?.('online', () => status().state === 'pending' && ACCOUNT.hasSession() && sync());

  /** 묶음 속 기록의 요약(가져오기 전에 보여 준다). 쓸 수 없는 것이면 null */
  const peek = (save) => {
    if (!isObj(save) || num(save.v) !== 2) return null;
    const p = obj(parse(materialize(normalize(save), {})['suika-prog']));
    return { games: num(p.games), wins: num(p.wins), merges: num(p.merges), melons: num(p.made?.[10]) };
  };
  /**
   * 이 기기에 남겨 둔 사본(저장 열쇠 → 글자)으로 통째로 되돌린다. 지금 것은 fp-backup에 한 벌 남는다.
   * 로그인했으면 세대를 올려, 되돌린 것이 서버의 새 기록에 다시 덮이지 않게 한다(지난 것은 서버의 예전 기록에 남는다)
   */
  const rewind = (raw) => {
    try {
      const now = collect(),
        s = absorb(raw, { state: normalize({}), seen: {}, stars: 0, ids: [] }, ACCOUNT.deviceId(), Date.now(), true).state;
      return good({ changed: put({ ...s, epoch: now.epoch + (readMeta().uid ? 1 : 0) }, { dirty: true }, true) });
    } catch {
      return fail('storage', STORAGE);
    }
  };
  // 적용하다 꺼졌으면, 옛 기록과 새 기록이 섞인 채로 놀기 전에 되돌린다
  try {
    const m = readMeta();
    if (m.applying) restoreRaw(m);
  } catch {}
  return { raw: readRaw, refresh: refreshGame, peek, rewind, collect, merge, apply, restore, sync, touch, status, resolveAccount, restoreServer, forget, /** 적용으로 바뀐 저장 열쇠 목록을 받는 함수를 넣는다 */ onapply: null };
})();
