/**
 * 저장: 이 기기(localStorage)에 남긴다. 저장하지 못한 것을 모른 척하지 않는다.
 * - set은 저장됐는지를 돌려준다. 못 했으면 새 값을 쥐고 있다가(held) 다시 해 보고, 그동안 get은 쥐고 있는 새 값을 준다
 * - 자리가 모자라면 없어도 되는 것부터 비우고 한 번 더 해 본다
 * - 그래도 안 되면 다른 저장소(IndexedDB)에 둔다. 다음에 켤 때 거기서 옮겨 담는다(js/keep.js의 lateIn)
 * - many는 여러 값을 모두 바꾸거나 하나도 바꾸지 않는다. 도중에 꺼지면 다음에 켤 때 마저 한다
 */
const store = (() => {
  const TX = 'fp-tx', // 하다 만 묶음 저장
    OKAT = 'fp-okat', // 마지막으로 제대로 저장한 때
    SPARE = ['fp-err', 'fp-backup', 'fp-solo'], // 없어도 기록은 그대로인 것을 아깝지 않은 차례로: 오류 기록, 예비 사본, 이어 할 판
    WAIT = [2000, 10000, 30000, 60000],
    held = new Map(), // 아직 못 남긴 값
    say = []; // 저장이 안 되거나 다시 될 때 부를 함수
  let bad = null, // { why: 'full' | 'blocked' | 'other', key, at, tries }
    okAt = 0,
    noted = 0,
    timer = 0;
  const why = (e) => (e?.name === 'QuotaExceededError' || e?.name === 'NS_ERROR_DOM_QUOTA_REACHED' || e?.code === 22 || e?.code === 1014 ? 'full' : e?.name === 'SecurityError' ? 'blocked' : 'other');
  const tell = (now) => say.forEach((f) => { try { f(now); } catch {} });
  const write = (k, s) => {
    if (s === null || s === undefined) localStorage.removeItem(k);
    else localStorage.setItem(k, s);
    if (localStorage.getItem(k) !== (s ?? null)) throw Object.assign(new Error('not kept'), { name: 'NotKept' });
  };
  /** 자리가 모자라면 비워도 되는 것을 하나씩 비우며 다시 써 본다. 끝내 안 되면 예외 */
  const squeeze = (k, s) => {
    try {
      return write(k, s);
    } catch (e) {
      if (why(e) !== 'full') throw e;
      for (const q of SPARE)
        try {
          if (q === k || localStorage.getItem(q) === null) continue;
          if (q === 'fp-backup' && /"applying":true/.test(localStorage.getItem('fp-cloud') || '')) continue; // 되돌릴 때 쓸 것이다
          localStorage.removeItem(q);
          return write(k, s);
        } catch {}
      throw e;
    }
  };
  function good() {
    okAt = Date.now();
    if (okAt - noted > 20000)
      try {
        localStorage.setItem(OKAT, String((noted = okAt)));
      } catch {}
    if (bad && !held.size) {
      bad = null;
      clearTimeout(timer);
      tell(null);
    }
  }
  function fail(k, e) {
    const first = !bad;
    bad = { why: why(e), key: k, at: Date.now(), tries: first ? 0 : bad.tries };
    clearTimeout(timer);
    timer = setTimeout(flush, WAIT[Math.min(bad.tries, WAIT.length - 1)]);
    if (first) tell(bad);
  }
  /** 글자 그대로 남긴다. null이면 지운다 */
  function text(k, s) {
    try {
      squeeze(k, s);
    } catch (e) {
      held.set(k, s ?? null);
      fail(k, e);
      late(k, s ?? null);
      return false;
    }
    if (held.delete(k)) late(k);
    good();
    return true;
  }
  /** 쥐고 있던 것을 다시 남겨 본다 */
  function flush() {
    if (!held.size) return true;
    if (bad) bad.tries++;
    for (const [k, s] of [...held]) if (!text(k, s)) return false;
    return true;
  }
  const raw = (k) => {
    if (held.has(k)) return held.get(k);
    try {
      return localStorage.getItem(k);
    } catch {
      return null;
    }
  };
  /** 못 남긴 값은 다른 저장소에도 둔다. s를 빼면 지운다. js/keep.js가 이어 준다 */
  const late = (k, s) => api.late?.(k, s);
  const api = {
    get(key, fallback) {
      try {
        return JSON.parse(raw(key)) ?? fallback;
      } catch {
        return fallback;
      }
    },
    /** 저장됐으면 true. false여도 이번에 켜 있는 동안은 새 값으로 이어진다 */
    set: (key, value) => text(key, JSON.stringify(value)),
    text,
    raw,
    flush,
    keys: () => [...new Set([...Object.keys(localStorage), ...held.keys()])],
    /** 바로 쓰고, 안 되면 예외를 던진다. 스스로 되돌릴 줄 아는 쪽(js/cloud.js)이 쓴다 */
    force(k, s) {
      write(k, s);
      if (held.delete(k)) late(k);
      good();
    },
    /**
     * 여러 값을 한꺼번에: { 열쇠: 글자 또는 null(지움) }. 모두 바뀌었으면 true, 하나라도 안 되면 하나도 바꾸지 않고 false.
     * 할 일을 먼저 한 줄로 적어 두므로, 도중에 꺼져도 다음에 켤 때 finish가 마저 한다
     */
    many(pairs) {
      const keys = Object.keys(pairs),
        was = {};
      try {
        for (const k of keys) was[k] = localStorage.getItem(k);
        squeeze(TX, JSON.stringify({ at: Date.now(), pairs, was }));
      } catch (e) {
        try {
          localStorage.removeItem(TX);
        } catch {}
        fail(keys[0], e);
        if (!held.size) bad = null; // 아무것도 바꾸지 않았으므로 밀린 것이 없다
        return false;
      }
      const all = (o) => keys.forEach((k) => write(k, o[k]));
      let ok = true;
      try {
        all(pairs);
      } catch {
        ok = false;
        try {
          all(was);
        } catch {
          return false; // 적어 둔 것이 남아 있으므로 다음에 켤 때 finish가 마무리한다
        }
      }
      try {
        localStorage.removeItem(TX);
      } catch {}
      if (!ok) return false;
      for (const k of keys) if (held.delete(k)) late(k);
      good();
      return true;
    },
    /** 켤 때: 지난번에 하다 만 묶음을 마저 한다. 그래도 안 되면 처음으로 되돌린다. 마무리했으면 true */
    finish() {
      let t;
      try {
        const s = localStorage.getItem(TX);
        if (s === null) return false;
        t = JSON.parse(s);
      } catch {}
      for (const o of [t?.pairs, t?.was])
        if (o && typeof o === 'object')
          try {
            for (const k of Object.keys(o)) write(k, o[k]);
            localStorage.removeItem(TX);
            return true;
          } catch {}
      if (!t?.pairs)
        try {
          localStorage.removeItem(TX); // 읽을 수 없다: 적다가 멈춘 것이라 아직 아무것도 바꾸기 전이다
        } catch {}
      return false;
    },
    /** { bad: 지금 못 남기고 있으면 까닭, left: 밀린 수, okAt: 마지막으로 제대로 남긴 때 } */
    status: () => ({ bad, left: held.size, okAt: okAt || +raw(OKAT) || 0 }),
    watch: (f) => void say.push(f),
  };
  return api;
})();
const txDone = store.finish();
addEventListener?.('pagehide', () => store.flush());
addEventListener?.('visibilitychange', () => store.status().left && store.flush());
