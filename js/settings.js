/**
 * 화면 틀: 아래 탭, 설정 창, 뒤로 가기, 새 버전 알림, 글자판이 올라왔을 때
 */
/* ---------- 아래 탭 ---------- */
const TABS = {
  home: () => showScreen('home'),
  char: () => openChars(),
  friend: () => (typeof openFriends === 'function' ? openFriends() : openFriendsHere()),
  dex: () => openDex('fruit'),
  rec: () => openProfile(),
};
$('tabs').onclick = (e) => {
  const t = e.target.closest('[data-t]')?.dataset.t;
  if (t) TABS[t]();
};
/** 화면을 바꿀 때마다 showScreen이 부른다 */
function afterScreen(v) {
  const t = $(v).dataset.tab,
    cl = document.body.classList;
  $('tabs').hidden = !t;
  cl.toggle('tabbed', !!t);
  cl.toggle('at-home', v === 'home');
  for (const b of $('tabs').children) b.dataset.t === t ? b.setAttribute('aria-current', 'page') : b.removeAttribute('aria-current');
  $('netBox').hidden = $('ask').hidden = true;
  $('hand').setAttribute('hidden', '');
  $('upNote').hidden = true;
  tintEdge();
  drawPals();
  if (v === 'home') {
    drawStar();
    trySwap();
  }
  keepBack();
}
/** 첫 화면의 온라인 단추에는 내 친구와 상대가 마주 본다 */
let starKey = -1;
function drawStar() {
  if (starKey === myChar) return;
  starKey = myChar;
  [myChar, (myChar + 1) % CHARS.length].forEach((c, i) => drawChar($('mOnline').querySelectorAll('canvas')[i], c, 1));
}
/** 친구 기능이 따로 없을 때: 함께 놀았던 친구와의 기록 */
function openFriendsHere() {
  showScreen('friends');
  const el = $('frBody'),
    list = friendsList();
  el.innerHTML = `<p class="sub">${list.length ? '함께 놀았던 친구예요. 이 기기에서 센 기록이에요.' : '아직 함께 논 친구가 없어요. 방을 만들고 링크를 보내면 바로 같이 놀 수 있어요.'}</p><div class="stack"><button class="go" id="frInv">친구 부르기</button></div>` + list.map(() => '<div class="fr"></div>').join('');
  el.querySelectorAll('.fr').forEach((e, i) => friendCard(e, list[i].n, list[i]));
  $('frInv').onclick = () => $('mOnline').click();
}
$('frBack').onclick = () => showScreen('home');

/* ---------- 설정 창 ---------- */
const sheet = $('sndBox');
let infoTimer = 0;
function openSettings() {
  sheet.hidden = false;
  drawSettings();
  clearInterval(infoTimer);
  infoTimer = setInterval(() => (sheet.hidden ? clearInterval(infoTimer) : drawInfo()), 1000);
  $('stX').focus({ preventScroll: true });
  keepBack();
}
function closeSettings() {
  sheet.hidden = true;
  trySwap();
}
const tog = (id, on) => $(id).setAttribute('aria-checked', !!on);
function drawSettings() {
  for (const k in VOL) {
    $('v_' + k).value = VOL[k];
    $('v_' + k).style.setProperty('--v', VOL[k] + '%');
    $('o_' + k).textContent = VOL[k] || '끔';
  }
  tog('bgm', !musicOff);
  tog('sfx', !muted);
  $('v_bgm').disabled = musicOff;
  $('v_sfx').disabled = $('v_sp').disabled = muted;
  $('oVib').hidden = !navigator.vibrate && !canKnock(); // 진동을 못 쓰는 기기에서는 숨긴다
  for (const b of $('oVibs').children) b.setAttribute('aria-pressed', +b.dataset.vib === OPT.vib);
  for (const b of sheet.querySelectorAll('[data-o]')) b.setAttribute('aria-checked', !!OPT[b.dataset.o]);
  $('oRep').hidden = !window.FP_SUPABASE?.reports;
  drawInfo();
}
const agoText = (t) => {
  const s = Math.max(0, (Date.now() - t) / 1000);
  return s < 60 ? '방금' : s < 3600 ? Math.floor(s / 60) + '분 전' : s < 86400 ? Math.floor(s / 3600) + '시간 전' : dateText(t);
};
/** 연결·계정·저장 상태. netInfo()와 accountInfo()가 있으면 그 말을 그대로 쓴다 */
function drawInfo() {
  const n = typeof netInfo === 'function' ? netInfo() : null,
    a = typeof accountInfo === 'function' ? accountInfo() : null,
    room = !!peerLink.code || match.in;
  setText('iNet', navigator.onLine === false ? '인터넷이 끊겨 있어요' : room && n?.state === 'ok' ? `${n.name}${n.ms ? ` · ${Math.round(n.ms)}ms` : ''}` : '인터넷 연결됨');
  setText('iAcc', a?.text || '이 기기에만 저장돼요');
  const at = a?.at || 0;
  setText('iSync', at ? agoText(at) : '계정에 저장한 적 없어요');
  setText('iVer', `${APP_VERSION} (${BUILD.replace('suika-', '')})`);
}
sheet.addEventListener('input', (e) => {
  const k = e.target.dataset.v;
  if (!k) return;
  setVolume(k, +e.target.value);
  e.target.style.setProperty('--v', VOL[k] + '%');
  $('o_' + k).textContent = VOL[k] || '끔';
});
// 손을 떼면 바뀐 크기를 한 번 들려준다
sheet.addEventListener('change', (e) => {
  const k = e.target.dataset.v;
  if (k === 'sfx' || k === 'all') sfx('pop', { vary: false });
  if (k === 'sp') sfx('theme' + myChar, { vary: false });
});
sheet.addEventListener('click', (e) => {
  if (e.target === sheet) return closeSettings();
  const b = e.target.closest('button'),
    k = b?.dataset.o;
  if (b?.dataset.vib != null) {
    OPT.vib = +b.dataset.vib;
    saveOpt();
    buzz(40);
  } else if (k) {
    OPT[k] = !OPT[k];
    saveOpt();
    if (k === 'eco') {
      perf.low = OPT.eco;
      perf.avg = 16;
      layout();
    }
  } else if (b?.id === 'bgm') setMute('bgm', !musicOff);
  else if (b?.id === 'sfx') {
    setMute('sfx', !muted);
    if (!muted) popSound(7);
  } else return;
  drawSettings();
});
/** 적어 둔 오류와 기기 정보를 글로 만들어 직접 보내게 한다 */
$('stBug').onclick = async () => {
  const t = diagText();
  try {
    if (navigator.share) await navigator.share({ text: t });
    else await navigator.clipboard.writeText(t), setText('stUpT', '복사했어요. 알려 줄 곳에 붙여 넣어 주세요');
  } catch (e) {
    if (e.name !== 'AbortError') setText('stUpT', '복사하지 못했어요');
  }
};
$('stX').onclick = closeSettings;
$('snd').onclick = $('msnd').onclick = $('gear').onclick = openSettings;

/* ---------- 연결 상태 자세히 ---------- */
$('net').onclick = (e) => {
  e.stopPropagation();
  $('netBox').hidden = !$('netBox').hidden;
  netAt = 0;
};
addEventListener('pointerdown', (e) => {
  if (!e.target.closest?.('#net')) $('netBox').hidden = true;
}, true);

/* ---------- 뒤로 가기 ---------- */
/*
 * 안드로이드 뒤로 단추와 브라우저 뒤로가 페이지를 떠나지 않고 창을 닫거나 앞 화면으로 가게 한다.
 * 지금 화면의 깊이만큼 방문 기록을 쌓아 두고, 뒤로를 누를 때마다 하나씩 닫는다. 기록에는 숫자만 넣는다(주소는 그대로)
 */
const BACKS = { profile: 'pfBack', help: 'hpBack', lobby: 'lBack', wait: 'wBack', level: 'vBack', chars: 'cBack', dex: 'dxBack', mhome: 'mhBack', mychar: 'mcBack', friends: 'frBack', quest: 'quBack' };
let backN = history.state?.fp || 0;
const open_ = (id) => !$(id).hidden;
/** 열려 있는 창을 위에서부터 하나 닫는다. 닫았으면 true */
function closeTop() {
  const n = document.querySelector('.notice, .found:not(.brief)');
  if (n) return n.querySelector('button')?.click(), true;
  const box = [...document.querySelectorAll('.palbox')].pop(); // 친구 기록, 과일 하나, 놀이 통계
  if (box) return box.querySelector('[data-a=close]').click(), true;
  if (open_('ask')) return ($('ask').hidden = true);
  if (open_('sndBox')) return closeSettings(), true;
  if (open_('netBox')) return ($('netBox').hidden = true);
  if (open_('tut')) return ($('tut').hidden = true);
  if (view === 'game' && open_('ebox')) return ($('ebox').hidden = true);
  if (view === 'game' && open_('pickBar')) return $('pickX').onclick(), true;
  if (game?.peek) return (game.peek = null), true;
  return false;
}
const depth = () => (view === 'home' ? 0 : ['chars', 'game', 'mplay', 'wait'].includes(view) ? 2 : 1) + (open_('sndBox') || open_('tut') || document.querySelector('.palbox') ? 1 : 0);
function keepBack() {
  try {
    while (backN < depth()) history.pushState({ fp: ++backN }, '');
  } catch {}
}
let leaveAt = 0;
addEventListener('popstate', (e) => {
  backN = e.state?.fp || 0;
  if (closeTop()) return keepBack();
  if (view === 'game' || view === 'mplay') {
    if (open_('end')) $('leave').click();
    else askLeave();
  } else if (view !== 'home') $(BACKS[view])?.click();
  else if (backN > 0) history.go(-backN); // 첫 화면인데 남은 기록이 있으면 한꺼번에 비운다
  else if (Date.now() - leaveAt > 2500) {
    leaveAt = Date.now();
    tell('한 번 더 뒤로 가면 게임을 나가요');
  }
  keepBack();
});
/** 경기 중 뒤로: 바로 나가지 않고 물어본다. 온라인이 아니면 그동안 멈춘다 */
function askLeave() {
  const on = (game || mini)?.mode === 'online' || game?.net === 'online';
  const lose = on && !match.gone && (mini ? mini.seats.length === 2 && omokEnough(mini.log.length) : game.mode === 'online' && !(game.party && game.me.dead) && whenILeft(playedNow()) === OUT.FORFEIT_LOSS);
  $('askD').textContent = on ? `지금 나가면 ${lose ? '진 것으로 기록되고' : '이 판은 끝나고'}, ${match.quick ? '상대' : '친구'}에게 나갔다고 알려져요.` : soloKept() ? '하던 판은 남아 있어요. 첫 화면에서 이어 할 수 있어요.' : '지금까지 한 판은 기록되지 않아요.';
  $('ask').hidden = false;
  $('askN').focus({ preventScroll: true });
}
$('askN').onclick = () => ($('ask').hidden = true);
$('askY').onclick = () => {
  $('ask').hidden = true;
  if (view === 'game' || view === 'mplay') quitGame();
};
addEventListener('keydown', (e) => {
  if (e.key === 'Escape') closeTop();
});
/** 아래쪽에 잠깐 뜨는 한 줄 */
function tell(text) {
  document.querySelector('.tell')?.remove();
  const e = document.createElement('div');
  e.className = 'tell';
  e.setAttribute('role', 'status');
  e.textContent = text;
  document.body.append(e);
  setTimeout(() => e.remove(), 2400);
}

/* ---------- 글자판과 화면 돌리기 ---------- */
const typing = (e) => !!e?.matches?.('input:not([type=range])');
function fitView() {
  const v = window.visualViewport,
    h = v ? v.height : innerHeight,
    up = typing(document.activeElement) && innerHeight - h > 120;
  document.body.classList.toggle('typing', typing(document.activeElement));
  document.documentElement.style.setProperty('--kb', up ? Math.round(innerHeight - h) + 'px' : '0px');
  if (up) document.activeElement.scrollIntoView({ block: 'center' });
}
addEventListener('focusin', () => setTimeout(fitView, 60));
addEventListener('focusout', () => setTimeout(fitView, 60));
window.visualViewport?.addEventListener('resize', fitView);
addEventListener('orientationchange', () => setTimeout(() => (layout(), drawScene()), 250));

/* ---------- 새 버전 ---------- */
/*
 * 새 파일을 다 받아 두면 '기다리는 중'이 된다. 경기나 방에 있을 때는 절대 바꾸지 않고,
 * 첫 화면에 있거나 돌아왔을 때만 바꾼 뒤 한 번 새로고침한다
 */
let swReg = null,
  swNew = false,
  swGo = false,
  swCut = false, // 이미 새로 여는 중
  swTimer = 0;
const canSwap = () => view === 'home' && !game && !mini && !peerLink.code && sheet.hidden && $('tut').hidden && !document.querySelector('.notice') && !typing(document.activeElement);
function trySwap() {
  clearTimeout(swTimer);
  if (!swNew) return;
  $('upNote').hidden = view !== 'home';
  $('upNote').lastChild.textContent = '새 버전 준비됨 · 곧 바꿔요';
  swTimer = setTimeout(() => canSwap() && applySwap(), 3500);
}
function applySwap() {
  swGo = true;
  $('upNote').lastChild.textContent = '새 버전으로 바꾸는 중';
  if (!swReg?.waiting) return location.reload();
  swReg.waiting.postMessage('apply');
  // 옛 서비스 워커가 글꼴 같은 것을 받는 중이면 다 받을 때까지 바뀌지 않는다. 4초가 지나면 새로 열어 받던 것을 끊는다(한 번 켠 동안 한 번만)
  clearTimeout(swTimer);
  swTimer = setTimeout(() => {
    if (!canSwap()) return void (swGo = false); // 그사이 놀이를 시작했다: 첫 화면으로 돌아오면 다시 바꾼다
    if (tab.get('fp-swap')) return;
    tab.set('fp-swap', '1');
    swCut = true;
    location.reload();
  }, 4000);
}
$('upNote').onclick = () => canSwap() && applySwap();
function newReady() {
  if (swNew) return;
  swNew = true;
  setText('stUpT', '새 버전을 받았어요. 첫 화면에서 저절로 바뀌어요.');
  trySwap();
}
$('stUp').onclick = async () => {
  const b = $('stUp');
  if (swNew) return closeSettings(), canSwap() ? applySwap() : tell('경기가 끝나고 첫 화면에서 바뀌어요');
  if (!swReg) return setText('stUpT', '이 브라우저에서는 열 때마다 새 버전을 받아요.');
  b.disabled = true;
  setText('stUpT', '확인하고 있어요');
  try {
    await swReg.update();
    await new Promise((ok) => setTimeout(ok, 700));
    if (!swNew) setText('stUpT', swReg.installing ? '새 버전을 받고 있어요. 잠시만 기다려 주세요.' : '지금이 가장 새 버전이에요.');
  } catch {
    setText('stUpT', '확인하지 못했어요. 인터넷 연결을 봐 주세요.');
  }
  b.disabled = false;
};
/* ---------- 홈 화면에 추가 ---------- */
// 홈 화면에 두면 주소창 없이 앱처럼 열리고, 인터넷이 없어도 혼자 놀 수 있다. 안드로이드는 바로 추가하고, 아이폰은 방법을 알려 준다
const onHome = matchMedia('(display-mode:standalone)').matches || navigator.standalone === true,
  isIOS = /iPhone|iPad|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
let addEvt = null;
const canAdd = () => !onHome && (!!addEvt || isIOS || !!outWay);
const drawAdd = () => (($('stAdd').hidden = !canAdd()), drawNews());
addEventListener('beforeinstallprompt', (e) => {
  e.preventDefault(); // 브라우저가 아무 때나 띄우지 않게 하고, 단추를 누르면 연다
  addEvt = e;
  drawAdd();
});
addEventListener('appinstalled', () => {
  addEvt = null;
  drawAdd();
  tell('홈 화면에 추가했어요');
});
async function addHome() {
  store.set('fp-add-off', 1); // 권하는 것은 한 번만
  if (!addEvt) return addHelp();
  const e = addEvt;
  addEvt = null; // 한 번만 쓸 수 있다
  e.prompt();
  await e.userChoice?.catch(() => {});
  drawAdd();
}
/** 아이폰: 사파리의 공유 단추에서만 추가할 수 있어 순서를 알려 준다. 다른 앱 안의 화면이면 먼저 사파리나 크롬으로 연다 */
function addHelp() {
  const e = document.createElement('div'),
    steps = IN_APP
      ? ['지금은 다른 앱 안에서 열린 화면이라 추가할 수 없어요', outWay ? `아래 단추를 누르면 ${OUT_TO} 열려요. 하던 기록도 함께 가져가요` : '공유 단추나 메뉴에서 사파리로 열어요', outWay ? '거기서 바로 추가할 수 있어요' : '사파리에서 이 단추를 다시 눌러요']
      : ['사파리의 공유 단추(네모에서 화살표가 나가는 그림)를 눌러요', '‘홈 화면에 추가’를 골라요', '홈 화면에 생긴 수박을 눌러 열어요'];
  document.querySelector('.notice')?.remove();
  e.className = 'notice addhow';
  e.setAttribute('role', 'dialog');
  e.setAttribute('aria-modal', 'true');
  e.innerHTML = `<div class="card"><canvas></canvas><b>홈 화면에 추가하기</b><ol>${steps.map((t) => `<li>${t}</li>`).join('')}</ol><p></p><button class="go">알겠어요</button></div>`;
  e.querySelector('p').textContent = IN_APP ? '' : me_ ? '새로 생긴 앱에서 구글 로그인을 한 번 더 하면 기록이 그대로 이어져요.' : '아이폰은 사파리와 앱의 기록을 따로 둬요. 기록 탭의 ‘기록 옮기기’로 가져갈 수 있어요.';
  document.body.append(e);
  drawIcon(e.querySelector('canvas'), 10, { m: 1 });
  const b = e.querySelector('button');
  if (outWay) b.textContent = `${OUT_TO} 열기`;
  b.onclick = () => (e.remove(), outWay && goOut('add'));
  b.focus();
}
$('stAdd').onclick = () => {
  closeSettings();
  addHome();
};
setTimeout(drawAdd); // 모든 파일을 읽은 다음에
/* 인터넷이 없어도 열리게 하고, 새 버전을 미리 받아 둔다 */
if ('serviceWorker' in navigator && isSecureContext) {
  const had = !!navigator.serviceWorker.controller;
  /** 그 워커가 가진 파일 묶음이 지금 화면과 같은지. 화면은 늘 새것을 먼저 받으므로 이미 새 버전일 때가 많다 */
  const sameAsPage = (w) =>
    new Promise((ok) => {
      const c = new MessageChannel();
      c.port1.onmessage = (e) => ok(e.data?.stamp === document.querySelector('meta[name=fp-stamp]')?.content);
      w.postMessage('version', [c.port2]);
      setTimeout(() => ok(false), 1500);
    });
  let quiet = false;
  /** 새 묶음을 다 받았다. 화면이 이미 그 버전이면 새로고침 없이 조용히 바꿔 끼운다 */
  const arrived = async (w) => {
    if (await sameAsPage(w)) (quiet = true), w.postMessage('apply');
    else newReady();
  };
  navigator.serviceWorker.addEventListener('controllerchange', async () => {
    if (swCut) return;
    if (swGo && canSwap()) return location.reload();
    if (swGo) return void (swGo = false); // 늦게 바뀌었는데 이미 놀이 중이다. 새로고침은 첫 화면으로 돌아왔을 때
    if (quiet || !had) return;
    if (!(await sameAsPage(navigator.serviceWorker.controller))) newReady(); // 다른 탭이 바꿨다: 이 탭은 첫 화면에 있을 때 따라 바꾼다
  });
  navigator.serviceWorker
    .register('sw.js', { updateViaCache: 'none' })
    .then((r) => {
      swReg = r;
      const watch = (w) => w?.addEventListener('statechange', () => w.state === 'installed' && navigator.serviceWorker.controller && arrived(w));
      if (r.waiting && navigator.serviceWorker.controller) arrived(r.waiting);
      watch(r.installing);
      r.addEventListener('updatefound', () => watch(r.installing));
      // 홈 화면 앱은 껐다 켜도 예전 화면이 그대로 이어지므로, 다시 볼 때마다 새 버전을 확인한다
      const check = () => !document.hidden && r.update().catch(() => {});
      addEventListener('visibilitychange', () => {
        check();
        setTimeout(check, 4000); // 다시 켠 직후에는 인터넷이 아직 안 붙어 있을 수 있다
      });
      setInterval(check, 600000);
    })
    .catch(() => {});
}
/* 화면 파일과 코드 파일의 버전이 섞이면(배포하는 순간에 연 경우) 한 번만 다시 연다 */
if (document.querySelector('meta[name=fp-build]')?.content !== BUILD)
  try {
    if (!sessionStorage.getItem('fp-mix')) sessionStorage.setItem('fp-mix', '1'), location.reload();
  } catch {}
