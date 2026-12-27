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
  const session = async (c) => (await within(c.auth.getSession())).data?.session || null;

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
      const { data, error, status } = await within(c.rpc(name, args));
      if (error) return bad(error.code === '42501' || error.code === 'PGRST301' || status === 401 ? 'login' : error.code ? 'server' : 'network');
      return data?.ok ? good(data.data) : bad(data?.code || 'server');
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
    signIn: async (provider) =>
      config && !PROVIDERS.includes(provider)
        ? bad('provider')
        : guard(async (c) => {
            const { error } = await within(c.auth.signInWithOAuth({ provider, options: { redirectTo: location.origin + location.pathname } }));
            return error ? bad('server') : good();
          }),
    /** 이 기기에서만 로그아웃한다 */
    signOut: () =>
      guard(async (c) => {
        const { error } = await within(c.auth.signOut({ scope: 'local' }));
        return error ? bad('server') : good();
      }),
    /** { publicId, nickname, fruit, level, wins, rewards, hasSave, pendingImports } */
    me: () => call('fp_me'),
    updateProfile: ({ nickname = null, fruit = null } = {}) => call('fp_update_profile', { p_nickname: nickname, p_fruit: fruit }),

    /** data.status: imported | duplicate | conflict. conflict면 사용자에게 묻고 resolveImport를 부른다 */
    importGuest: async (save, device) => {
      if (!config) return bad('off');
      return call('fp_import_guest', { p_device_id: device ?? deviceId(), p_version: SAVE_VERSION, p_save: save ?? guestSave() });
    },
    /** choice: 'server'(서버 기록 유지) 또는 'incoming'(이 기기 기록 사용). 고르지 않은 쪽도 서버에 남는다 */
    resolveImport: async (importId, choice) =>
      config && !['server', 'incoming'].includes(choice) ? bad('bad_input') : call('fp_resolve_import', { p_import_id: importId, p_use_incoming: choice === 'incoming' }),
    loadSave: () => call('fp_load_save'),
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

    coupleRequest: (id) => callId('fp_couple_request', id),
    coupleAccept: (id) => callId('fp_couple_accept', id),
    coupleDecline: (id) => callId('fp_couple_decline', id),
    coupleRelease: () => call('fp_couple_release'),

    /** 'online' | 'playing' | 'offline'. 2분 동안 다시 부르지 않으면 꺼진 것으로 보인다 */
    setPresence: (status) => call('fp_set_presence', { p_status: status }),
    invite: (id, roomCode) => callId('fp_invite', id, { p_room_code: String(roomCode ?? '').trim().toUpperCase() }),
    invites: () => call('fp_invites'),
    /** 두 사람이 같은 matchKey(경기마다 새로 만든 8~64자)로 각자 부른다. 순위나 보상에는 쓰이지 않는다 */
    reportMatch: async ({ matchKey, opponent, mode, result, myScore, opponentScore } = {}) => {
      if (!config) return bad('off');
      const p = cleanId(opponent);
      return p ? call('fp_report_match', { p_match_key: matchKey, p_opponent: p, p_mode: mode, p_result: result, p_my_score: myScore, p_opponent_score: opponentScore }) : bad('bad_id');
    },

    guestSave,
    deviceId,
  });
})();
