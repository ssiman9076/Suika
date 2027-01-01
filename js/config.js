/**
 * 계정 서버 주소. 공개해도 되는 값만 적는다(비밀 키와 비밀번호는 절대 적지 않는다).
 * 구글 로그인은 등록한 주소로만 돌아올 수 있으므로 실제 게임 주소에서만 켠다. 끄려면 아래 줄을 지운다.
 * reports: 오류가 났을 때 무엇이 잘못됐는지만 서버에 알린다(diag.js)
 */
if (location.hostname === 'ssiman9076.github.io')
  window.FP_SUPABASE = { url: 'https://sriiurefowkmoqyarfyj.supabase.co', anonKey: 'sb_publishable_nxWw92RUQyKbW4KF_QAq4w_OvxfUY4s', lib: 'vendor/supabase.min.js', providers: ['google'], reports: true };
