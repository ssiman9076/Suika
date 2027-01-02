/**
 * 놀이 통계: 이 기기에만 세어 두고 어디로도 보내지 않는다(설정의 '놀이 통계'에서 보고 지울 수 있다).
 * 나중에 사람들과 시험할 때 무엇을 어떻게 잴지 정해 둔 틀이다. 서버로 모으려면 개인정보 안내와 동의를 먼저 만들어야 한다(docs/NEXT_TASKS.md)
 * 저장(fp-stat): { v, t0 처음 켠 때, d {날짜: 논 초}, n {이름: 횟수}, ft 처음 켜고 첫 판을 시작하기까지 걸린 초 }
 * 세는 것: start|놀이, end|놀이, quit|놀이(끝내지 않고 나감), again 다시 하기, room 방 만듦, guest 친구가 들어옴, join 초대받아 들어감, coopwin, cooplose
 */
const STAT = (() => {
  const KEY = 'fp-stat',
    DAYS = 120,
    N_MAX = 80; // 이름의 수. 놀이가 늘어도 끝없이 커지지 않게
  const clean = (o) => {
    const ok = o && o.v === 1 && Number.isFinite(o.t0),
      map = (m) => Object.fromEntries(Object.entries(m && typeof m === 'object' && !Array.isArray(m) ? m : {}).filter(([k, v]) => k.length < 40 && Number.isFinite(v) && v >= 0));
    return { v: 1, t0: ok ? o.t0 : Date.now(), d: ok ? map(o.d) : {}, n: ok ? map(o.n) : {}, ft: ok && Number.isFinite(o.ft) ? o.ft : null };
  };
  let S = null,
    wait = 0;
  const load = () => (S ||= clean(store.get(KEY, null))),
    save = () => {
      clearTimeout(wait);
      wait = 0;
      // 자리가 모자랄 때 store.set은 이어 할 판을 비워 자리를 만든다. 통계는 그만한 값이 없으므로 안 되면 그냥 둔다
      try {
        localStorage.setItem(KEY, JSON.stringify(S));
      } catch {}
    },
    later = () => (wait ||= setTimeout(save, 1500));
  const day = (t = Date.now()) => dayKey(new Date(t));
  /** 하나 센다 */
  function add(k, n = 1) {
    const s = load();
    if (!(k in s.n) && Object.keys(s.n).length >= N_MAX) return;
    s.n[k] = (s.n[k] || 0) + n;
    later();
  }
  let open = null; // 지금 하는 놀이
  /** again이면 이어 하는 판이라 새로 세지 않고 시간만 잰다 */
  function start(kind, again) {
    const s = load();
    if (again) return void (open = { kind, at: Date.now() });
    if (s.ft === null) s.ft = Math.round((Date.now() - s.t0) / 1000);
    open = { kind, at: Date.now() };
    add('start|' + kind);
  }
  /** 끝났다. left면 끝내지 않고 나간 것 */
  function stop(left) {
    if (!open) return;
    const s = load(),
      sec = Math.min(3600, Math.round((Date.now() - open.at) / 1000)),
      k = day();
    s.d[k] = (s.d[k] || 0) + sec;
    for (const old of Object.keys(s.d).sort().slice(0, -DAYS)) delete s.d[old];
    add((left ? 'quit|' : 'end|') + open.kind);
    open = null;
  }
  /** 켠 날을 남긴다(놀지 않고 열기만 해도 0초로) */
  function visit() {
    const s = load();
    s.d[day()] ||= 0;
    later();
  }
  /** 보여 줄 값으로 바꾼다. now를 주면 그때를 기준으로 */
  function report(now = Date.now(), s = load()) {
    const sum = (p) => Object.entries(s.n).filter(([k]) => k.startsWith(p)).reduce((a, [, v]) => a + v, 0),
      n = (k) => s.n[k] || 0,
      rate = (a, b) => (b ? a / b : null),
      back = (d) => {
        // 처음 켠 날부터 d일 뒤에 다시 왔는지. 아직 그날이 안 됐으면 null
        const t = s.t0 + d * 864e5;
        return now < t ? null : day(t) in s.d;
      },
      starts = sum('start|'),
      ends = sum('end|'),
      days = Object.keys(s.d).length,
      secs = Object.values(s.d).reduce((a, v) => a + v, 0),
      modes = Object.entries(s.n).filter(([k]) => k.startsWith('start|')).map(([k, v]) => [k.slice(6), v]).sort((a, b) => b[1] - a[1]);
    return {
      first: s.ft, starts, ends, quit: rate(sum('quit|'), starts), avg: rate(secs, ends + sum('quit|')), perDay: rate(starts, days), again: rate(n('again'), ends),
      invite: rate(n('guest'), n('room')), coop: rate(n('coopwin'), n('coopwin') + n('cooplose')), d1: back(1), d7: back(7), d30: back(30), days, secs, modes,
    };
  }
  const wipe = () => {
    S = clean(null);
    save();
  };
  return { add, start, stop, visit, report, wipe, clean, get data() { return load(); } };
})();
const STAT_NAME = { solo: '혼자', time: '타임어택', daily: '오늘의 도전', chaos: '카오스', lab: '연구소', quirk: '별난 과일', fest: '축제', ai: '컴퓨터', local: '한 폰', online: '온라인 대전', party: '여럿이', coop: '함께 만들기', help: '서로 돕기', omok: '오목', dare: '도전장', league: '리그' };
/** 설정의 '놀이 통계' */
function openStat() {
  const r = STAT.report(),
    learn = store.get('fp-learn', null),
    pct = (v) => (v === null ? '아직' : Math.round(v * 100) + '%'),
    yes = (v) => (v === null ? '아직' : v ? '왔어요' : '안 왔어요'),
    e = document.createElement('div');
  document.querySelector('.palbox')?.remove();
  e.className = 'palbox';
  e.setAttribute('role', 'dialog');
  e.setAttribute('aria-label', '놀이 통계');
  e.innerHTML =
    `<div class="card"><h3>놀이 통계</h3><p class="sub">이 기기에서만 세고 어디로도 보내지 않아요.</p><div class="cells">${cell(`${r.starts}판`, '시작한 판')}${cell(r.secs ? spanText(r.secs) : '-', '논 시간')}${cell(r.avg ? Math.round(r.avg) + '초' : '-', '한 판 평균')}${cell(r.perDay ? r.perDay.toFixed(1) + '판' : '-', '하루에')}${cell(r.first === null ? '-' : r.first + '초', '첫 판까지')}${cell(pct(r.quit), '하다가 나간 판')}${cell(pct(r.again), '다시 하기')}${cell(pct(r.coop), '협동 성공')}${cell(pct(r.invite), '초대에 친구가 옴')}${cell(learn ? (learn.done || learn.ok ? '끝냄' : '하는 중') : '-', '처음 연습')}${cell(yes(r.d1), '다음 날')}${cell(`${yes(r.d7)} · ${yes(r.d30)}`, '7일 뒤 · 30일 뒤')}</div>` +
    `<h3>많이 한 놀이</h3><div class="bars2">${r.modes.slice(0, 8).map(([k, v]) => `<div><span>${STAT_NAME[k] || esc(k)}</span><u><s style="width:${(v / r.modes[0][1]) * 100}%"></s></u><b>${v}</b></div>`).join('') || '<p class="sub">아직 없어요</p>'}</div><div class="row2"><button class="alt" data-a="wipe">통계 지우기</button><button class="go" data-a="close">닫기</button></div></div>`;
  document.body.append(e);
  e.onclick = (ev) => {
    const a = ev.target.closest('button')?.dataset.a;
    if (a === 'wipe') STAT.wipe(), e.remove(), openStat();
    else if (a === 'close' || ev.target === e) e.remove();
  };
  e.querySelector('[data-a=close]').focus({ preventScroll: true });
  keepBack();
}
/* 1초에 한 번 지금 무엇을 하는지만 본다. 놀이 코드에는 세는 줄을 넣지 않는다 */
{
  let cur = null,
    done = false,
    room = null,
    full = false;
  const ROOM = 'fp-stat-room'; // 새로고침해도 같은 방을 두 번 세지 않는다(탭마다)
  try {
    room = sessionStorage.getItem(ROOM);
  } catch {}
  const kindOf = (g) => (mini ? 'omok' : g.co ? g.kind : g.dare ? 'dare' : g.party ? 'party' : ['time', 'daily', 'chaos', 'lab', 'quirk', 'fest', 'league'].includes(g.o?.sub) ? g.o.sub : g.mode);
  setInterval(() => {
    if (!window.gameReady || document.hidden) return;
    const g = mini || game,
      id = mini || (game ? mark || game : null), // 3판 2선승의 라운드는 한 경기로 센다
      over = !!g?.done && !g.mid;
    if (id !== cur) {
      if (cur && !done) STAT.stop(true);
      cur = id;
      done = false;
      if (g && !over) STAT.start(kindOf(g), !!(g.resumed || g.holdTo) || (mini ? mini.log?.length > 3 : g.t > 4)); // 처음 봤는데 이미 한참 지났으면 이어 하는 판이다
      else done = true;
    }
    if (cur && !done && over) {
      done = true;
      STAT.stop(false);
      if (g.co) STAT.add(g.me.won ? 'coopwin' : 'cooplose');
    }
    const code = match.host ? peerLink.code : match.in ? match.to : null;
    if (code && code !== room) {
      room = code;
      full = false;
      STAT.add(match.host ? 'room' : 'join');
      try {
        sessionStorage.setItem(ROOM, code);
      } catch {}
    }
    if (code && match.host && !full && match.guests?.length) (full = true), STAT.add('guest');
    if (!code && !match.back && view === 'home') room = null;
  }, 1000);
  document.addEventListener('click', (e) => e.target.closest?.('#again') && STAT.add('again'), true);
  addEventListener('load', () => STAT.visit());
}
$('stStat').onclick = openStat;
