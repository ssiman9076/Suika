/**
 * 계정 연결부. window.FP_SUPABASE = { url, anonKey, lib } 가 없으면 아무 일도 하지 않는다(외부 요청도, 저장도 없음).
 * lib: supabase-js UMD 파일의 위치(예: 'vendor/supabase.min.js'). 처음 필요할 때 한 번만 불러온다.
 * 모든 기능은 예외를 던지지 않고 { ok, data, error } 를 돌려준다. 실패하면 error는 화면에 보여 줄 한국어, data는 { code }.
 * 사람을 가리킬 때는 언제나 공개 ID(FP-12345678)를 쓴다. 규칙과 권한 검사는 전부 서버(supabase/migrations)가 한다.
 */
window.ACCOUNT = (() => {
  const ERRORS = {
      off: '계정 기능이 꺼져 있어요',
      load: '계정 기능을 불러오지 못했어요. 인터넷 연결을 확인해 주세요',
      login: '로그인이 필요해요',
      network: '서버에 연결하지 못했어요. 잠시 뒤 다시 해 주세요',
      server: '문제가 생겼어요. 잠시 뒤 다시 해 주세요',
      provider: '지원하지 않는 로그인 방법이에요',
      bad_id: 'ID는 FP-12345678처럼 숫자 8자리예요',
      bad_input: '입력한 내용을 다시 확인해 주세요',
      bad_nickname: '닉네임은 1~10글자로 지어 주세요',
      rate_limited: '너무 자주 시도했어요. 조금 쉬었다가 해 주세요',
      try_later: '얼마 전에 거절된 신청이에요. 내일 다시 해 주세요',
      not_found: '그 ID를 가진 친구를 찾지 못했어요',
      self: '내 ID예요. 친구의 ID를 넣어 주세요',
      you_blocked: '내가 차단한 사람이에요. 먼저 차단을 풀어 주세요',
      already_friends: '이미 친구예요',
      not_friends: '친구 사이에서만 할 수 있어요',
      no_request: '기다리는 신청이 없어요',
      not_blocked: '차단한 사람이 아니에요',
      already_coupled: '이미 단짝이 있어요',
      other_coupled: '상대에게 이미 단짝이 있어요',
      no_couple: '단짝이나 보낸 신청이 없어요',
      no_import: '이미 정리된 기록이에요',
      too_big: '저장할 내용이 너무 커요',
      too_many_devices: '기록을 가져온 기기가 너무 많아요',
      no_history: '되살릴 저장을 찾지 못했어요',
      bad_confirm: '내 게임 ID를 똑같이 적어 주세요',
      deleted: '삭제를 요청한 계정이에요. 다른 계정으로 로그인해 주세요',
      cancelled: '로그인을 그만뒀어요. 다시 할 수 있어요',
      identity_exists: '이미 다른 게임 계정에 연결된 로그인이에요. 그 계정으로 로그인하면 기록을 합칠 수 있어요',
      not_enabled: '아직 준비되지 않은 로그인 방법이에요',
      login_failed: '로그인하지 못했어요. 다시 해 주세요',
    },
    TIMEOUT = 15000,
    PROVIDERS = ['google', 'apple'],
    SAVE_VERSION = 1,
    SAVE_KEYS = ['suika-best', 'suika-rec', 'suika-prog', 'suika-ch', 'fp-dex', 'fp-coop', 'fp-omok', 'fp-face'];
  const good = (data = null) => ({ ok: true, data, error: null }),
    bad = (code) => ({ ok: false, data: { code }, error: ERRORS[code] || ERRORS.server });

  /** 브라우저에 두어도 되는 공개 키만 받는다. 관리자용 비밀 키를 잘못 넣으면 켜지지 않는다 */
  const publicKey = (key) => {
    if (/^sb_publishable_[\w-]+$/.test(key)) return true;
    try {
      return JSON.parse(atob(key.split('.')[1].replace(/-/g, '+').replace(/_/g, '/'))).role === 'anon';
    } catch {
      return false;
    }
  };
  const config = (() => {
    try {
      const { url, anonKey, lib } = window.FP_SUPABASE || {};
      if (!url || !anonKey) return null;
      const u = new URL(url);
      if (u.protocol !== 'https:' && !/^(localhost|127\.0\.0\.1)$/.test(u.hostname)) return null;
      if (!publicKey(anonKey)) {
        console.warn('FP_SUPABASE.anonKey가 공개용 키가 아니어서 계정 기능을 켜지 않았어요');
        return null;
      }
      return { url: u.origin, anonKey, lib };
    } catch {
      return null;
    }
  })();

  const text = (s) => String(s).replace(/[\ud800-\udbff][\udc00-\udfff]|[\ud800-\udfff]/g, (m) => (m.length === 2 ? m : '')); // 잘린 이모지는 서버가 받지 못한다
  const wait = (ms) => new Promise((ok) => setTimeout(ok, ms));
  /** 구글·애플에서 돌아온 주소에 적힌 실패 까닭. 주소가 정리되기 전에 읽어 둔다 */
  const landed = (() => {
    if (!config) return null;
    const q = new URLSearchParams(`${location.search || ''}&${(location.hash || '').slice(1)}`.replace('?', ''));
    return { error: q.get('error'), code: q.get('error_code'), ok: q.has('code'), back: q.has('code') };
  })();
  /** 로그인하러 나가기 전에 무엇을 하던 중인지 적어 둔다 */
  const trip = {
    set: (v) => {
      try {
        sessionStorage.setItem('fp-auth', JSON.stringify(v));
      } catch {}
    },
    take: () => {
      try {
        const v = JSON.parse(sessionStorage.getItem('fp-auth'));
        sessionStorage.removeItem('fp-auth');
        return v;
      } catch {
        return null;
      }
    },
  };
  const authError = (e) => {
    const c = e?.code || '';
    if (c === 'identity_already_exists') return bad('identity_exists');
    if (/disabled|not_supported/.test(c)) return bad('not_enabled');
    if (c === 'over_request_rate_limit') return bad('rate_limited');
    return bad(e?.status ? 'login_failed' : 'network');
  };

  /** 응답이 끝내 오지 않아도 화면이 멈추지 않게 한다 */
  const within = (promise) => {
    let t;
    return Promise.race([
      promise,
      new Promise((_, no) => {
        t = setTimeout(() => no(new Error('timeout')), TIMEOUT);
      }),
    ]).finally(() => clearTimeout(t));
  };
  const loadLib = () =>
    new Promise((yes, no) => {
      if (window.supabase?.createClient) return yes();
      if (!config.lib) return no(new Error('no lib'));
      const s = document.createElement('script');
      s.src = config.lib;
      s.onload = () => (window.supabase?.createClient ? yes() : no(new Error('bad lib')));
      s.onerror = () => {
        s.remove();
        no(new Error('lib'));
      };
      document.head.append(s);
    });
  let client = null;
  const connect = () =>
    (client ||= within(loadLib())
      .then(() => window.supabase.createClient(config.url, config.anonKey, { auth: { flowType: 'pkce', persistSession: true, autoRefreshToken: true, detectSessionInUrl: true } }))
      .catch((e) => {
        client = null; // 다음에 다시 시도할 수 있게
        throw e;
      }));
  const session = async (c) => {
    const { data, error } = await within(c.auth.getSession()),
      s = data?.session || null;
    // 로그인 열쇠를 새로 받으려는데 서버에 닿지 않은 것은 로그아웃이 아니다. 연결 문제로 알린다
    if (!s && error && (error.name === 'AuthRetryableFetchError' || !error.status || error.status >= 500)) throw error;
    landed.ok = false; // 주소의 로그인 코드는 이제 쓰였다
    return s;
  };

  /** 모든 기능의 공통 껍데기: 꺼짐, 불러오기 실패, 예상 못 한 오류를 한곳에서 처리한다 */
  const guard = async (work) => {
    if (!config) return bad('off');
    let c;
    try {
      c = await connect();
    } catch {
      return bad('load');
    }
    try {
      return await work(c);
    } catch {
      return bad('network');
    }
  };
  const call = (name, args) =>
    guard(async (c) => {
      if (!(await session(c))) return bad('login');
      // 연결이 잠깐 끊긴 것이면 두 번까지 다시 한다. 서버 함수는 모두 같은 요청이 두 번 와도 괜찮게 되어 있다
      for (let i = 0; ; i++) {
        const { data, error, status } = await within(c.rpc(name, args)).catch((e) => ({ error: { late: e.message === 'timeout' } }));
        if (!error) return data?.ok ? good(data.data) : bad(data?.code || 'server');
        if (error.code === '42501' || error.code === 'PGRST301' || status === 401) return bad('login');
        if (error.code) return bad(/account_deleted/.test(error.message) ? 'deleted' : 'server');
        if (error.late || i >= 2) return bad('network');
        await wait(500 * (i + 1));
      }
    });
  /** 구글·애플로 넘어간다. link면 지금 계정(손님)에 연결하고, 아니면 그 계정으로 로그인한다 */
  const go = async (provider, link) =>
    config && !PROVIDERS.includes(provider)
      ? bad('provider')
      : guard(async (c) => {
          if (link && !(await session(c))) return bad('login');
          trip.set({ provider, link });
          const { error } = await within(c.auth[link ? 'linkIdentity' : 'signInWithOAuth']({ provider, options: { redirectTo: location.origin + location.pathname } }));
          return error ? authError(error) : good();
        });
  /** 'fp-1234 5678'처럼 적어도 알아듣는다. 아니면 null */
  const cleanId = (id) => {
    const d = String(id ?? '').toUpperCase().replace(/^\s*FP/, '').replace(/[\s-]/g, '');
    return /^[0-9]{8}$/.test(d) ? 'FP-' + d : null;
  };
  const callId = async (name, id, more) => {
    if (!config) return bad('off');
    const p = cleanId(id);
    return p ? call(name, { p_public_id: p, ...more }) : bad('bad_id');
  };

  /** 이 기기에 있는 손님 기록 그대로 */
  const guestSave = () => {
    const out = {};
    for (const k of SAVE_KEYS)
      try {
        const v = JSON.parse(localStorage.getItem(k));
        if (v !== null) out[k] = v;
      } catch {}
    try {
      const nick = localStorage.getItem('suika-nick'); // 닉네임만 JSON이 아니라 글자 그대로 저장되어 있다
      if (nick) out['suika-nick'] = nick;
    } catch {}
    return out;
  };
  /** 기기마다 하나. 무작위 값이라 기기 정보를 담지 않는다 */
  const deviceId = () => {
    let id = null;
    try {
      id = localStorage.getItem('suika-device');
    } catch {}
    if (/^[\w-]{8,64}$/.test(id || '')) return id;
    id = Array.from(crypto.getRandomValues(new Uint8Array(16)), (b) => b.toString(16).padStart(2, '0')).join('');
    try {
      localStorage.setItem('suika-device', id);
    } catch {}
    return id;
  };

  return Object.freeze({
    ready: !!config,

    /** 로그인 화면으로 넘어간다. 돌아오면 me()로 확인한다 */
    signIn: (provider) => go(provider, false),
    /** 지금 손님 계정에 구글·애플을 연결한다. 게임 ID와 친구가 그대로 남는다. 돌아오면 redirectResult()로 확인한다 */
    link: (provider) => go(provider, true),
    /** 로그인 없이 서버 계정을 만든다(Supabase에서 익명 로그인을 켠 경우만). 이미 로그인했으면 그대로 둔다 */
    signInGuest: () =>
      guard(async (c) => {
        if (await session(c)) return good();
        const { error } = await within(c.auth.signInAnonymously());
        return error ? authError(error) : good();
      }),
    /** 저장된 로그인을 되살려 알려 준다: { signedIn, guest, providers }. 서버 프로필은 me() */
    session: () =>
      guard(async (c) => {
        const u = (await session(c))?.user;
        return good({ signedIn: !!u, guest: !!u?.is_anonymous, providers: (u?.identities || []).map((x) => x.provider) });
      }),
    /** 라이브러리를 부르지 않고 바로 답한다: 이 기기에 로그인이 남아 있거나 방금 로그인하고 돌아왔는지 */
    hasSession: () => {
      if (!config) return false;
      if (landed.ok && !client) return true;
      try {
        return Object.keys(localStorage).some((k) => /^sb-.+-auth-token$/.test(k));
      } catch {
        return false;
      }
    },
    /** 로그인하고 돌아왔을 때 한 번 부른다. 다녀온 적이 없으면 data:null, 성공이면 { provider, link }.
     *  실패의 code: identity_exists(다른 계정에 이미 연결됨 → signIn을 권한다) | cancelled | login_failed */
    redirectResult: async () => {
      if (!config) return bad('off');
      const t = trip.take(),
        { error, code } = landed;
      landed.error = null;
      if (error) {
        try {
          history.replaceState(null, '', location.pathname);
        } catch {}
        const r = bad(code === 'identity_already_exists' ? 'identity_exists' : error === 'access_denied' ? 'cancelled' : 'login_failed');
        return { ...r, data: { ...r.data, provider: t?.provider ?? null, link: !!t?.link } };
      }
      if (!t) return good();
      if (!landed.back) return bad('cancelled'); // 구글·애플 화면에서 그냥 뒤로 왔다
      return guard(async (c) => {
        const u = (await session(c))?.user;
        return u && (!t.link || u.identities?.some((x) => x.provider === t.provider)) ? good({ provider: t.provider, link: !!t.link }) : bad('login_failed');
      });
    },
    /** 이 기기에서만 로그아웃한다 */
    signOut: () =>
      guard(async (c) => {
        const { error } = await within(c.auth.signOut({ scope: 'local' }));
        return error ? bad('server') : good();
      }),
    /** { publicId, nickname, fruit, level, wins, rewards, hasSave, pendingImports } */
    me: () => call('fp_me'),
    updateProfile: ({ nickname = null, fruit = null } = {}) => call('fp_update_profile', { p_nickname: nickname === null ? null : text(nickname), p_fruit: fruit }),
    /** 스스로 계산한 레벨과 기록을 알린다. 친구에게 보이는 값이며 공식 기록이 아니다 */
    publishStats: ({ level, exp, bestSolo, wins } = {}) => call('fp_publish_stats', { p_level: level, p_exp: exp, p_best_solo: bestSolo, p_wins: wins }),
    /** 게임 자료를 모두 지운다. 되돌릴 수 없다. confirmId: 사용자가 직접 적은 자기 게임 ID.
     *  data.loginRemoved가 false면 로그인 정보는 운영자가 지워야 한다 */
    deleteAccount: async (confirmId) => {
      const r = await call('fp_delete_account', { p_confirm: cleanId(confirmId) });
      if (!r.ok) return r;
      // 게임 자료는 이미 지워졌다. 아래가 실패해도 삭제가 안 된 것처럼 알리지 않는다
      const last = await guard(async (c) => {
        const gone = await (async () => !(await within(c.functions.invoke('delete-account'))).error)().catch(() => false);
        await within(c.auth.signOut({ scope: 'local' })).catch(() => {});
        return good({ loginRemoved: gone });
      });
      return last.ok ? last : good({ loginRemoved: false });
    },

    /** data.status: imported | duplicate | conflict. 이제는 CLOUD.sync()가 대신하므로 새 화면에서는 부르지 않는다 */
    importGuest: async (save, device) => {
      if (!config) return bad('off');
      return call('fp_import_guest', { p_device_id: device ?? deviceId(), p_version: SAVE_VERSION, p_save: save ?? guestSave() });
    },
    /** choice: 'server'(서버 기록 유지) 또는 'incoming'(이 기기 기록 사용). 고르지 않은 쪽도 서버에 남는다 */
    resolveImport: async (importId, choice) =>
      config && !['server', 'incoming'].includes(choice) ? bad('bad_input') : call('fp_resolve_import', { p_import_id: importId, p_use_incoming: choice === 'incoming' }),
    loadSave: () => call('fp_load_save'),
    /** CLOUD가 쓴다: { publicId, rev, version, save, device } */
    syncLoad: () => call('fp_sync_load'),
    /** CLOUD가 쓴다: { status:'saved', rev } 또는 { status:'conflict', …syncLoad와 같음 } */
    syncSave: (rev, save, device) => call('fp_sync_save', { p_rev: rev, p_save: save, p_device: device }),
    /** 지난 저장 목록(최근 10개): [{ id, rev, version, savedAt, bytes }] */
    saveHistory: () => call('fp_save_history'),
    /** 서버만 되돌린다. 화면에서는 CLOUD.restoreServer(id)를 쓴다 */
    restoreSave: (id) => call('fp_restore_save', { p_id: id }),
    saveDiscoveries: (items) => call('fp_save_discoveries', { p_items: items }),

    /** 없으면 ok:true, data:null */
    search: (id) => callId('fp_search', id),
    request: (id) => callId('fp_friend_request', id),
    accept: (id) => callId('fp_friend_accept', id),
    decline: (id) => callId('fp_friend_decline', id),
    cancel: (id) => callId('fp_friend_cancel', id),
    remove: (id) => callId('fp_friend_remove', id),
    block: (id) => callId('fp_block', id),
    unblock: (id) => callId('fp_unblock', id),
    /** { friends, incoming, outgoing, blocked, couple, coupleIncoming, coupleOutgoing } */
    friends: () => call('fp_friends'),

    /** { selfReported:true, rows:[{ publicId, nickname, fruit, level, me, exp, bestSolo, wins }] } 점수 높은 순. 각자 알린 값이다 */
    friendBoard: () => call('fp_friend_board'),
    /** 그 친구와의 기록(둘의 보고가 맞은 경기만): { plays, playDays, versus:{wins,losses,draws}, coop:{plays,success,melons,best} } */
    friendStats: (id) => callId('fp_friend_stats', id),
    /** 내가 보고한 최근 경기 */
    recentMatches: (limit = 20) => call('fp_recent_matches', { p_limit: limit }),

    /** friendStats에 { partner, since, days, title, achievements:[{ id, name, goal, now, done }] }를 더한 것 */
    coupleStats: () => call('fp_couple_stats'),
    coupleRequest: (id) => callId('fp_couple_request', id),
    coupleAccept: (id) => callId('fp_couple_accept', id),
    coupleDecline: (id) => callId('fp_couple_decline', id),
    coupleRelease: () => call('fp_couple_release'),

    /** 'online' | 'playing' | 'offline'. 2분 동안 다시 부르지 않으면 꺼진 것으로 보인다 */
    setPresence: (status) => call('fp_set_presence', { p_status: status }),
    invite: (id, roomCode, mode = 'pang') => callId('fp_invite', id, { p_room_code: String(roomCode ?? '').trim().toUpperCase(), p_mode: mode }),
    invites: () => call('fp_invites'),
    /** 두 사람이 같은 matchKey(경기마다 새로 만든 8~64자)로 각자 부른다. 순위나 보상에는 쓰이지 않는다 */
    reportMatch: async ({ matchKey, opponent, mode, result, myScore, opponentScore } = {}) => {
      if (!config) return bad('off');
      const p = cleanId(opponent);
      return p ? call('fp_report_match', { p_match_key: matchKey, p_opponent: p, p_mode: mode, p_result: result, p_my_score: myScore, p_opponent_score: opponentScore }) : bad('bad_id');
    },
    /** 협동 결과. 두 사람이 같은 matchKey로 각자 부른다. score와 melons는 둘이 합친 수 */
    reportCoop: async ({ matchKey, partner, mission, success, score, melons } = {}) => {
      if (!config) return bad('off');
      const p = cleanId(partner);
      return p ? call('fp_report_coop', { p_match_key: matchKey, p_partner: p, p_mission: mission, p_success: success, p_score: score, p_melons: melons }) : bad('bad_id');
    },

    guestSave,
    deviceId,
  });
})();
