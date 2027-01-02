/**
 * 기록 지키기: 로그인하지 않아도 기록을 잃지 않게 한다.
 * 1) 기록을 다른 저장소(IndexedDB)에 날마다 한 벌씩 더 둔다. 저장값이 깨지거나 통째로 사라지면 마지막 사본으로 저절로 되살린다
 * 2) 지난 7일 가운데 하루로 되돌릴 수 있다
 * 3) 글자나 파일 하나로 다른 휴대폰·브라우저·홈 화면 앱에 옮길 수 있다. 합치는 방법은 계정 저장(cloud.js)과 같아서 여러 번 해도 두 번 세지 않는다
 * 로그인 열쇠는 사본에도, 옮기는 글자에도 넣지 않는다
 */
const KEEP_DAYS = 7;
const KEEP = (() => {
  const open = () =>
    new Promise((ok, no) => {
      const r = indexedDB.open('fp-keep', 1);
      r.onupgradeneeded = () => r.result.createObjectStore('day', { keyPath: 'day' });
      r.onsuccess = () => ok(r.result);
      r.onerror = r.onblocked = () => no(r.error || new Error('blocked'));
    });
  const run = async (mode, f) => {
    const db = await open();
    try {
      return await new Promise((ok, no) => {
        const t = db.transaction('day', mode),
          q = f(t.objectStore('day'));
        t.oncomplete = () => ok(q?.result);
        t.onerror = t.onabort = () => no(t.error);
      });
    } finally {
      db.close();
    }
  };
  const progOf = (raw) => {
    try {
      const p = JSON.parse(raw['suika-prog']);
      return p && typeof p === 'object' ? p : {};
    } catch {
      return {};
    }
  };
  /** 얼마나 많이 한 기록인지. 덜 한 기록이 더 한 사본을 덮어쓰지 않게 견준다 */
  const size = (raw) => {
    const p = progOf(raw);
    return (p.games | 0) * 100 + (p.merges | 0);
  };
  /** 새 사본부터 */
  const list = async () => ((await run('readonly', (s) => s.getAll())) || []).filter((q) => q && typeof q.day === 'string' && q.raw && typeof q.raw === 'object').sort((a, b) => (a.day < b.day ? 1 : -1));
  async function save(force = false) {
    const raw = CLOUD.raw(),
      day = dayKey();
    if (!size(raw)) return false;
    const all = await list(),
      today = all.find((q) => q.day === day);
    if (!force && today && size(today.raw) > size(raw)) return false;
    await run('readwrite', (s) => {
      for (const q of all.slice(today ? KEEP_DAYS : KEEP_DAYS - 1)) s.delete(q.day);
      return s.put({ day, at: Date.now(), raw });
    });
    try {
      localStorage.setItem('fp-keep', String(Date.now())); // 이 표시가 없는데 사본이 있으면 저장이 통째로 사라진 것
    } catch {}
    return true;
  }
  return Object.freeze({ list, save, size, progOf });
})();
let keepTimer = 0;
/** 기록이 바뀔 때마다 부른다. 4초 모았다가 한 번 남긴다 */
function keepSoon() {
  clearTimeout(keepTimer);
  keepTimer = setTimeout(() => KEEP.save().catch(() => {}), 4000);
}
/** 켤 때: 깨진 저장값(HURT)이나 통째로 사라진 기록을 마지막 사본으로 되살린다 */
async function keepCheck() {
  const all = await KEEP.list(),
    last = all.find((q) => KEEP.size(q.raw));
  if (last) {
    const lost = !KEPT && !KEEP.size(CLOUD.raw()),
      keys = lost ? Object.keys(last.raw) : HURT.filter((k) => last.raw[k]);
    if (keys.length) {
      for (const k of keys) localStorage.setItem(k, last.raw[k]);
      CLOUD.refresh();
      CLOUD.onapply?.(keys);
      toast('기록을 되살렸어요', `${dateText(last.at)}에 남긴 사본에서 가져왔어요`, 10);
    }
  }
  await KEEP.save();
  // 저장 공간이 모자랄 때 브라우저가 이 게임의 기록을 먼저 지우지 않게 부탁한다(홈 화면 앱이면 대개 들어준다)
  if (prog.games > 0) navigator.storage?.persist?.().catch(() => {});
}

/* ---------- 옮기기: 글자나 파일 하나로 ---------- */
const MOVE = (() => {
  const HEAD = 'FPSAVE1',
    b64 = (u) => {
      let s = '';
      for (let i = 0; i < u.length; i += 8192) s += String.fromCharCode(...u.subarray(i, i + 8192));
      return btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
    },
    un64 = (s) => Uint8Array.from(atob(s.replace(/-/g, '+').replace(/_/g, '/')), (c) => c.charCodeAt(0)),
    sum = (u) => (u.reduce((h, v) => Math.imul(h ^ v, 16777619), 2166136261) >>> 0).toString(36),
    through = async (u, t) => new Uint8Array(await new Response(new Blob([u]).stream().pipeThrough(t)).arrayBuffer());
  return Object.freeze({
    async pack() {
      const raw = new TextEncoder().encode(JSON.stringify({ app: 'fruits-pangpang', at: Date.now(), nick: myNick(), save: CLOUD.collect() }));
      let u = raw,
        how = 'r';
      if (typeof CompressionStream === 'function')
        try {
          u = await through(raw, new CompressionStream('deflate-raw'));
          how = 'z';
        } catch {}
      return [HEAD, how, b64(u), sum(u)].join('.');
    },
    /** 앞뒤에 다른 글이 붙어 있거나 줄이 나뉘어도 찾아 읽는다. { at, nick, save, look } 또는 { error } */
    async open(text) {
      const t = String(text || '').slice(0, 3e6),
        m = /FPSAVE1\s*\.\s*([zr])\s*\.([\w\s-]+)\.\s*([0-9a-z]+)/.exec(t);
      if (!m) return { error: t.includes(HEAD) ? '글자가 중간에 잘린 것 같아요. 처음부터 다시 복사해 주세요' : '후르츠팡팡 기록이 아니에요. 옮길 쪽에서 [기록 복사하기]를 먼저 눌러 주세요' };
      try {
        let u = un64(m[2].replace(/\s/g, ''));
        if (sum(u) !== m[3]) return { error: '글자가 중간에 잘린 것 같아요. 처음부터 다시 복사해 주세요' };
        if (m[1] === 'z') u = await through(u, new DecompressionStream('deflate-raw'));
        const o = JSON.parse(new TextDecoder().decode(u)),
          look = o?.app === 'fruits-pangpang' && CLOUD.peek(o.save);
        if (!look) return { error: '이 기록은 열 수 없어요. 게임을 새 버전으로 바꾼 뒤 다시 해 주세요' };
        return { at: +o.at || 0, nick: [...String(o.nick || '')].slice(0, 10).join(''), save: o.save, look };
      } catch {
        return { error: '기록을 읽지 못했어요. 처음부터 다시 복사해 주세요' };
      }
    },
  });
})();

/* ---------- 화면(기록 탭) ---------- */
const keepSay = (t) => ($('kpMsg').textContent = t || '');
const lookText = (l) => `${l.games.toLocaleString()}판 · ${l.wins.toLocaleString()}승 · 수박 ${l.melons.toLocaleString()}개`;
async function drawKeep() {
  const last = (await KEEP.list().catch(() => []))[0];
  $('kpT').textContent = last ? `날마다 사본을 한 벌씩 남겨요. 마지막 사본 ${dateText(last.at)} ${new Date(last.at).toTimeString().slice(0, 5)}` : '한 판 하고 나면 날마다 사본을 한 벌씩 남겨요';
}
function keepPanel(html) {
  $('kpBox').innerHTML = html;
  keepSay('');
  if (html) $('kpMsg').scrollIntoView({ block: 'end' });
}
let moving = null; // 가져오려는 기록
async function keepIn(text) {
  const r = await MOVE.open(text);
  moving = r.error ? null : r;
  if (r.error) return keepSay(r.error);
  keepPanel(`<div class="ask"><b>${esc(r.nick || '친구')}님의 기록이에요</b><p class="sub">${lookText(r.look)}${r.at ? ` · ${dateText(r.at)} 저장` : ''}<br>합치면 두 기록 가운데 좋은 쪽이 모두 남아요.</p><div class="row2"><button class="alt" data-k="no">그만두기</button><button class="go" data-k="yes">합치기</button></div></div>`);
}
const KEEP_DO = {
  move: () => keepPanel(`<div class="ask"><b>다른 휴대폰이나 홈 화면 앱으로 옮기기</b><p class="sub">지금 여기서 <b>기록 복사하기</b>를 누르고, 옮길 곳에서 게임을 열어 <b>붙여넣기</b>를 누르면 돼요. 여기 기록은 그대로 남아요.</p><div class="row2"><button class="go" data-k="copy">기록 복사하기</button><button class="alt" data-k="paste">붙여넣기</button></div><div class="row2"><button class="alt" data-k="file">파일로 저장</button><button class="alt" data-k="pick">파일 열기</button></div><textarea id="kpText" rows="3" hidden placeholder="복사한 글자를 여기에 붙여 넣어 주세요" aria-label="복사한 기록"></textarea></div>`),
  async copy() {
    const t = await MOVE.pack();
    try {
      await navigator.clipboard.writeText(t);
      keepSay('복사했어요. 옮길 곳에서 게임을 열고 기록 탭의 [붙여넣기]를 눌러 주세요');
    } catch {
      const e = $('kpText');
      e.hidden = false;
      e.value = t;
      e.select();
      keepSay('글자를 길게 눌러 모두 복사해 주세요');
    }
  },
  async paste() {
    const typed = $('kpText')?.value.trim();
    if (typed) return keepIn(typed);
    try {
      await keepIn(await navigator.clipboard.readText());
    } catch {
      $('kpText').hidden = false;
      $('kpText').focus();
      keepSay('복사한 글자를 칸에 붙여 넣고 [붙여넣기]를 한 번 더 눌러 주세요');
    }
  },
  async file() {
    const f = new File([`후르츠팡팡 기록이에요. 게임의 기록 탭 > 기록 옮기기 > 파일 열기로 가져올 수 있어요.\n\n${await MOVE.pack()}\n`], `후르츠팡팡 기록 ${dayKey()}.txt`, { type: 'text/plain' });
    if (navigator.canShare?.({ files: [f] }))
      try {
        return await navigator.share({ files: [f] });
      } catch (e) {
        if (e.name === 'AbortError') return;
      }
    const a = document.createElement('a');
    a.href = URL.createObjectURL(f);
    a.download = f.name;
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 5000);
    keepSay('파일로 저장했어요');
  },
  pick() {
    const i = document.createElement('input');
    i.type = 'file';
    i.accept = '.txt,text/plain';
    i.onchange = async () => i.files[0] && keepIn(await i.files[0].text());
    i.click();
  },
  no: () => ((moving = null), keepPanel('')),
  async yes() {
    const m = moving;
    if (!m) return;
    moving = null;
    await KEEP.save(true).catch(() => {});
    const r = CLOUD.apply(m.save, !prog.games);
    keepPanel('');
    if (!r.ok) return keepSay(r.error);
    CLOUD.touch();
    drawProfile();
    keepSoon();
    toast('기록을 합쳤어요', lookText(CLOUD.peek(CLOUD.collect())), 10);
  },
  async days() {
    const all = await KEEP.list().catch(() => []);
    keepPanel(
      all.length
        ? all.map((q) => `<div class="ps"><div><b>${esc(dateText(q.at))} ${esc(new Date(q.at).toTimeString().slice(0, 5))}</b><small>${lookText({ games: KEEP.progOf(q.raw).games | 0, wins: KEEP.progOf(q.raw).wins | 0, melons: KEEP.progOf(q.raw).made?.[10] | 0 })}</small></div><span><button class="mini" data-k="back" data-day="${esc(q.day)}">되돌리기</button></span></div>`).join('')
        : '<p class="sub">아직 사본이 없어요. 한 판 하고 나면 생겨요.</p>',
    );
  },
  async back(b) {
    if (!b.dataset.sure) return (b.dataset.sure = 1), (b.textContent = '정말요?'), keepSay('그 뒤에 한 기록은 사라져요. 괜찮으면 한 번 더 눌러 주세요');
    const q = (await KEEP.list()).find((x) => x.day === b.dataset.day);
    if (!q) return keepSay('그 사본을 찾지 못했어요');
    const r = CLOUD.rewind(q.raw);
    if (!r.ok) return keepSay(r.error);
    await KEEP.save(true).catch(() => {});
    keepPanel('');
    drawProfile();
    if (me_) syncNow();
    toast('기록을 되돌렸어요', `${dateText(q.at)}의 기록이에요`, 10);
  },
};
$('pfKeep').onclick = (e) => {
  const b = e.target.closest('[data-k]');
  if (b && !b.disabled) KEEP_DO[b.dataset.k]?.(b);
};
/** 다른 앱 안에서 하던 기록을 주소에 들고 왔으면(js/profile.js의 goOut) 합칠지 묻는다. 여러 번 합쳐도 두 번 세지 않는다. then: 그다음에 할 것 */
let carry = /^#save=(FPSAVE1\.[\w.-]+)$/.exec(location.hash)?.[1] || '';
if (carry)
  try {
    history.replaceState(history.state, '', location.pathname + location.search);
  } catch {}
async function askCarry(then) {
  const r = carry ? await MOVE.open(carry) : null;
  carry = '';
  if (!r || r.error || !r.look.games) return then?.();
  askCard('하던 기록을 가져올까요?', `${r.nick ? r.nick + '님의 기록 ' : ''}${lookText(r.look)}. 합치면 두 기록 가운데 좋은 쪽이 모두 남아요.`, '가져오기', () => ((moving = r), KEEP_DO.yes().then(then)), then);
}
/** 아이폰은 사파리와 홈 화면 앱의 기록이 따로다. 앱을 처음 열었으면 한 번 알려 준다 */
const moveHint = () => onHome && isIOS && prog.games === 0 && !store.get('fp-move-off', 0);
setTimeout(() => keepCheck().catch(() => {}), 1500);
