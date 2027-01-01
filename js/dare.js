/**
 * 도전장: 같이 켜고 있지 않은 친구와 겨루는 방법. 서버도 로그인도 쓰지 않는다.
 * 혼자 하기(보통, 2분 승부, 오늘의 도전, 이번 주 축제)의 결과를 링크 하나에 담아 보내면, 받은 사람은 똑같은 과일 순서로 하면서
 * "친구는 이때 몇 점이었는지"와 겨룬다. 끝나면 같은 방법으로 답장을 보낸다.
 * 링크에 든 것: 과일 순서(씨앗), 놀이 종류, 점수, 과일 친구, 닉네임, 점수 흐름(최대 60칸), 잘린 링크를 알아보는 검사 글자.
 * 점수는 보낸 사람이 말한 값이다. 친구끼리 하는 놀이라 공식 기록이나 순위에는 쓰지 않는다
 */
const DARE = (() => {
  const MAX = 60,
    num = (v) => Math.round(v).toString(36),
    sum = (s) => ([...s].reduce((h, c) => (Math.imul(h, 31) + c.charCodeAt(0)) | 0, 17) >>> 0).toString(36).slice(-4).padStart(4, '0'),
    enc = (s) => btoa(String.fromCharCode(...new TextEncoder().encode(s))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, ''),
    dec = (s) => new TextDecoder('utf-8', { fatal: true }).decode(Uint8Array.from(atob(s.replace(/-/g, '+').replace(/_/g, '/')), (c) => c.charCodeAt(0))),
    SHAPE = /^1\.([0-9a-z]{1,7})\.(s|t|f\d)\.([0-9a-z]{1,4})\.([0-9a-z])\.([0-9a-z]{1,3})\.([0-9a-z-]{0,400})\.([\w-]{0,80})\.([0-9a-z]{4})$/;
  /** 점수 흐름을 60칸 이하로 줄인다. line[i]는 과일을 i+1개 떨어뜨렸을 때(2분 승부는 2초마다)의 점수 */
  const thin = (line) => {
    const step = Math.max(1, Math.ceil(line.length / MAX));
    return { step, line: line.filter((_, i) => i % step === step - 1) };
  };
  return Object.freeze({
    thin,
    /** { s 씨앗, m 'solo'|'time'|'fest-이름', p 점수, c 과일 친구, n 닉네임, step, line } → 링크에 넣을 글자 */
    pack(d) {
      let was = 0;
      const steps = d.line.map((v) => [num(Math.max(0, v - was)), (was = v)][0]).join('-'),
        body = ['1', (d.s >>> 0).toString(36), d.m === 'time' ? 't' : d.m.startsWith('fest-') ? 'f' + FESTS.findIndex((f) => 'fest-' + f.id === d.m) : 's', num(Math.min(999999, d.p)), num(d.c), num(d.step), steps, enc([...String(d.n)].slice(0, 10).join(''))].join('.');
      return body + '.' + sum(body);
    },
    /** 잘리거나 망가진 링크면 null */
    parse(text) {
      const t = String(text || ''),
        m = SHAPE.exec(t);
      if (!m || sum(t.slice(0, -5)) !== m[8]) return null;
      const n = (i) => parseInt(m[i], 36);
      try {
        let at = 0;
        const line = m[6] ? m[6].split('-').map((v) => (at += parseInt(v, 36) || 0)) : [],
          p = n(3),
          name = [...dec(m[7]).replace(/[\u0000-\u001f\u007f\u200b-\u200f\u2028-\u202e]/g, '').trim()].slice(0, 10).join('');
        const fest = m[2][0] === 'f' ? FESTS[+m[2][1]] : null;
        if ((m[2][0] === 'f' && !fest) || !(p > 0) || p > 999999 || line.length > MAX || at > p || !n(5)) return null;
        return { s: n(1) | 0, m: fest ? 'fest-' + fest.id : m[2] === 't' ? 'time' : 'solo', p, c: Math.min(CHARS.length - 1, n(4)), step: n(5), line, n: name || '친구' };
      } catch {
        return null;
      }
    },
    /** 친구가 과일 x개째(2분 승부는 x칸째)에 몇 점이었는지. 칸 사이는 고르게 이어 준다 */
    at(d, x) {
      const k = Math.max(0, x) / d.step,
        i = Math.floor(k);
      if (i >= d.line.length) return d.p;
      const a = i ? d.line[i - 1] : 0;
      return Math.round(a + (d.line[i] - a) * (k - i));
    },
  });
})();
const DARE_KIND = { solo: '혼자 하기', time: '2분 승부', ...Object.fromEntries(FESTS.map((f) => ['fest-' + f.id, f.name])) };
/** 받은 도전장 [{ k 링크 글자, at, best 내 점수(아직이면 null), off 닫음 }] 새것부터 12장 */
const dares = () => store.get('fp-dares', []).filter((q) => q && typeof q.k === 'string' && DARE.parse(q.k));
function keepDare(k, more = {}) {
  const all = dares(),
    old = all.find((q) => q.k === k);
  store.set('fp-dares', [{ k, at: Date.now(), best: null, ...old, ...more }, ...all.filter((q) => q.k !== k)].slice(0, 12));
}
function startDare(k) {
  const d = DARE.parse(k);
  if (!d) return;
  keepDare(k);
  startGame('solo', { names: ['나', d.n], sub: 'dare', seed: d.s, limit: d.m === 'time' ? TIME_ATTACK : d.m.startsWith('fest-') ? FEST_TIME : undefined, fest: d.m.startsWith('fest-') ? d.m.slice(5) : undefined, dare: { ...d, k } });
}
/** 지금 친구의 점수. 게임 화면이 매번 부른다 */
function tickDare() {
  const g = game,
    x = g.o.limit ? g.t / 2 : g.me.drops;
  if (g.live && !g.done) while (g.line.length < Math.floor(x) && g.line.length < 3000) g.line.push(g.me.score);
  if (g.dare) g.rs = g.rp = DARE.at(g.dare, x);
}
/** 이 결과로 도전장을 보낼 수 있는지 */
const canDare = (g) => g?.mode === 'solo' && [undefined, 'time', 'daily', 'dare', 'fest'].includes(g.o.sub) && g.me.score > 0;
async function sendDare(b) {
  const g = game;
  if (!canDare(g)) return;
  const p = g.me.score,
    m = g.o.fest ? 'fest-' + g.o.fest : g.o.limit ? 'time' : 'solo',
    k = DARE.pack({ s: g.seed, m, p, c: myChar, n: myNick(), ...DARE.thin(g.line) }),
    url = `${location.origin}${location.pathname}?dare=${k}`,
    won = g.dare && p > g.dare.p,
    text = won ? `내가 ${p.toLocaleString()}점으로 이겼어요! 똑같은 과일 순서로 다시 도전해 보세요` : `후르츠팡팡 ${DARE_KIND[m]} ${p.toLocaleString()}점! 똑같은 과일 순서로 이 점수를 넘어 보세요`,
    sent = store.get('fp-dare-sent', {}),
    old = b.textContent;
  sent[g.seed] = { p, at: Date.now() };
  store.set('fp-dare-sent', Object.fromEntries(Object.entries(sent).sort((a, c) => c[1].at - a[1].at).slice(0, 20)));
  try {
    if (navigator.share) return await navigator.share({ title: '후르츠팡팡 도전장', text, url });
    await navigator.clipboard.writeText(text + '\n' + url);
    b.textContent = '복사했어요. 친구에게 붙여 넣어 주세요';
  } catch (e) {
    if (e.name === 'AbortError') return;
    b.textContent = '보내지 못했어요';
  }
  setTimeout(() => (b.textContent = old), 2200);
}
/** 도전장을 연 화면. 내가 보낸 도전장의 답장이면 누가 이겼는지부터 알려 준다 */
function askDare(k) {
  const d = DARE.parse(k);
  if (!d) return;
  if (d.m.startsWith('fest-')) festMeet(d.n, FESTS.map((f) => (f.id === d.m.slice(5) ? d.p : 0))); // 친구들과 견주기에도 적어 둔다
  const mine = store.get('fp-dare-sent', {})[d.s]?.p,
    p = d.p.toLocaleString(),
    e = document.createElement('div'),
    lost = mine && d.p > mine;
  document.querySelector('.notice')?.remove();
  e.className = 'notice dare';
  e.setAttribute('role', 'alertdialog');
  e.setAttribute('aria-modal', 'true');
  e.innerHTML = '<div class="card"><small></small><canvas></canvas><b></b><strong class="num"></strong><p></p><div class="row2"><button class="alt"></button><button class="go"></button></div></div>';
  const [tag, pic, title, big, body] = e.firstChild.children,
    [no, yes] = e.querySelectorAll('button');
  tag.textContent = mine ? '답장' : '도전장';
  title.textContent = mine ? `${d.n}님의 답장이 왔어요` : `${d.n}님의 도전장`;
  big.textContent = `${p}점`;
  body.textContent = !mine
    ? `${DARE_KIND[d.m]} 점수예요. 똑같은 과일 순서로 이 점수를 넘으면 이겨요`
    : lost
      ? `내 ${mine.toLocaleString()}점을 ${(d.p - mine).toLocaleString()}점 차이로 넘었어요. 다시 겨뤄 볼까요?`
      : d.p === mine
        ? '나와 똑같은 점수예요! 한 번 더 겨뤄 볼까요?'
        : `내가 ${(mine - d.p).toLocaleString()}점 차이로 이겼어요!`;
  no.textContent = mine && !lost ? '좋아요' : '나중에';
  yes.textContent = mine ? '다시 도전' : '도전하기';
  document.body.append(e);
  drawChar(pic, d.c, mine && !lost && d.p < mine ? 3 : 1);
  sfx('round');
  no.onclick = () => e.remove();
  yes.onclick = () => {
    e.remove();
    withTutorial(() => startDare(k));
  };
  yes.focus();
}
/** 결과 화면을 도전장에 맞게 바꾼다. 이기면 true */
function endDare(score) {
  const d = game.dare,
    w = score > d.p ? 0 : score < d.p ? 1 : 2,
    gap = Math.abs(score - d.p),
    was = dares().find((q) => q.k === d.k)?.best ?? 0;
  keepDare(d.k, { best: Math.max(was, score) });
  game.lost = w === 1;
  $('eT').textContent = w === 2 ? '똑같은 점수예요!' : w ? '아쉽게 못 넘었어요' : `${d.n}님을 이겼어요!`;
  $('eS').textContent = `${d.n}님의 도전장 · ${DARE_KIND[d.m]} · 같은 과일 순서`;
  $('eGap').hidden = !gap;
  $('eGap').textContent = `${gap.toLocaleString()}점 차이`;
  $('en0').textContent = '나';
  $('en1').textContent = d.n;
  $('es1').textContent = d.p;
  return w;
}
/** 친구 탭의 받은 도전장 목록 */
function dareList() {
  const all = dares().slice(0, 6);
  return all.length
    ? '<h2>받은 도전장</h2>' +
        all
          .map((q) => {
            const d = DARE.parse(q.k),
              r = q.best == null ? '아직 안 했어요' : q.best > d.p ? `내 ${q.best.toLocaleString()}점 · 이겼어요!` : `내 ${q.best.toLocaleString()}점`;
            return `<div class="ps"><canvas data-ch="${d.c}"></canvas><div><b>${esc(d.n)} ${d.p.toLocaleString()}점</b><small>${DARE_KIND[d.m]} · ${r}</small></div><span><button class="mini ${q.best == null ? 'go' : ''}" data-a="dare" data-id="${esc(q.k)}">${q.best == null ? '도전' : '다시'}</button></span></div>`;
          })
          .join('')
    : '';
}
{
  // 도전장 링크로 들어왔으면 적어 두고 주소를 정리한다
  const k = new URLSearchParams(location.search).get('dare');
  if (k) {
    history.replaceState(null, '', location.pathname);
    addEventListener(
      'DOMContentLoaded',
      () => {
        if (!DARE.parse(k)) return notice('도전장을 열지 못했어요', '링크가 중간에 잘린 것 같아요. 친구에게 다시 보내 달라고 해 주세요.');
        keepDare(k);
        // 하던 온라인 판으로 돌아가는 중이면 방해하지 않는다. 첫 화면 알림으로 남는다
        if (!resuming) askDare(k);
      },
      { once: true },
    );
  }
}
