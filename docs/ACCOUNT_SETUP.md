# 계정 기능 켜기 안내

구글·애플 로그인, 친구, 단짝, 기록 옮기기를 위한 준비 안내입니다. **지금은 꺼져 있습니다.** 아무것도 하지 않으면 게임은 예전처럼 기록을 내 휴대폰에만 저장합니다.

아래 1~4번은 본인만 할 수 있습니다. 가입, 비밀번호, 결제가 필요한 일이라 대신 해 드리지 않습니다.

## 먼저 알아 둘 것

- **비용**: Supabase(회원 정보를 보관하는 서비스)에는 무료 요금제가 있습니다. 금액과 한도는 바뀔 수 있으니 [요금 안내](https://supabase.com/pricing)에서 지금 내용을 직접 확인하세요. 카드 등록은 무료로 시험해 본 뒤 정해도 늦지 않습니다.
- **쉬는 상태**: 무료 프로젝트는 일주일쯤 거의 쓰지 않으면 멈출 수 있습니다. 멈추면 대시보드에서 다시 켭니다([설명](https://supabase.com/docs/guides/platform/free-project-pausing)).
- **애플 로그인은 나중에 해도 됩니다.** 유료 애플 개발자 계정이 필요하고, 비밀 값을 6개월마다 새로 만들어야 합니다. 구글 로그인만으로 먼저 시작하는 것을 권합니다.
- 아이폰으로도 할 수 있지만 글을 길게 복사해 붙여야 해서 컴퓨터가 훨씬 편합니다. 메뉴 이름은 바뀔 수 있습니다.

## 1. Supabase 프로젝트 만들기

1. https://supabase.com 에서 가입하고 **New project**를 누릅니다.
2. 이름은 자유롭게, 지역은 **Seoul**(없으면 Tokyo)을 고릅니다.
3. 데이터베이스 비밀번호는 비밀번호 관리 앱에만 저장합니다. 채팅이나 GitHub에 적지 마세요.

## 2. 표와 규칙 넣기

1. 이 저장소의 `supabase/migrations` 폴더에서 `0001_tables.sql`을 열고 내용을 전부 복사합니다.
2. Supabase 왼쪽 메뉴 **SQL Editor**에 붙여 넣고 **Run**을 누릅니다. 확인 창이 뜨면 파일을 그대로 붙였는지 보고 진행합니다.
3. `0002_social.sql`, `0003_saves_matches.sql`도 **번호 순서대로 한 번씩** 똑같이 합니다.
4. `supabase/checks/security_check.sql`을 붙여 넣고 실행합니다. **결과가 한 줄도 없어야 정상**입니다.

- `already exists`가 나오면 이미 넣은 파일입니다. 다음 파일로 넘어가세요.
- 다른 오류나 점검 결과가 나오면 더 진행하지 말고 화면을 캡처해 개발 담당에게 보내 주세요. `rls_auto_enable`이라는 이름만 나온다면 Supabase가 스스로 만든 함수일 수 있으니, 이것도 캡처해서 확인을 받으세요.

## 3. 구글 로그인

1. [구글 클라우드 콘솔](https://console.cloud.google.com)에서 프로젝트를 만들고 **Google Auth Platform**의 앱 이름과 이메일을 채웁니다.
2. **Clients → Create client → Web application**을 고릅니다.
3. **Authorized JavaScript origins**에 `https://ssiman9076.github.io`를 넣습니다.
4. **Authorized redirect URIs**에는 Supabase의 **Authentication → Providers → Google** 화면에 나오는 Callback URL을 복사해 넣습니다.
5. 구글이 준 Client ID와 Client Secret을 **그 Supabase 화면에만** 붙이고 켭니다.
6. 구글 쪽 상태가 Testing이면 등록한 사람만 로그인됩니다. 모두에게 열 때 Production으로 바꿉니다.

자세한 설명: [Supabase 구글 로그인 문서](https://supabase.com/docs/guides/auth/social-sign-in/auth-google)

### 애플 로그인(선택)

[Supabase 애플 로그인 문서](https://supabase.com/docs/guides/auth/social-sign-in/auth-apple)의 웹(OAuth) 순서를 따릅니다. App ID, Services ID, Signing Key(`.p8` 파일)가 필요합니다. 비밀 값을 만드는 도구가 **사파리에서는 작동하지 않는다**고 되어 있으니 컴퓨터의 크롬을 쓰세요. `.p8` 파일은 누구에게도 보내지 말고, 6개월 안에 새로 만들도록 달력에 알림을 넣으세요.

### 돌아올 주소

Supabase **Authentication → URL Configuration**에서 Site URL과 Redirect URLs에 `https://ssiman9076.github.io/Suika/`를 넣습니다. 같은 메뉴의 익명 로그인(Anonymous sign-ins)은 꺼진 그대로 두고, 쓰지 않는 이메일 로그인은 끄세요.

## 4. 개발 담당에게 줄 값 두 개

**Settings → API Keys**(또는 **Connect**)에서 다음 둘만 전달합니다.

- 프로젝트 주소: `https://....supabase.co`
- 공개 키: `sb_publishable_`로 시작하는 키. 예전 방식인 `anon` 키도 작동하지만 [없어질 예정](https://supabase.com/docs/guides/getting-started/api-keys)입니다.

이 둘은 웹 페이지에 보여도 되는 값입니다. **`sb_secret_`로 시작하는 키, `service_role` 키, 데이터베이스 비밀번호, 구글·애플 비밀 값은 절대 보내지 마세요.** 실수로 공개했다면 Supabase에서 바로 새 키로 바꾸세요.

개발 담당은 `index.html`의 `js/account.js` 앞에 이렇게 넣습니다.

```html
<script>
  window.FP_SUPABASE = { url: 'https://....supabase.co', anonKey: 'sb_publishable_...', lib: 'vendor/supabase.min.js' };
</script>
```

## 끄는 방법

- **바로 끄기**: 위의 `window.FP_SUPABASE` 부분을 지우고 다시 올립니다. 게임은 예전처럼 휴대폰에만 저장합니다. 서버의 기록은 지워지지 않습니다.
- **서버까지 멈추기**: Supabase에서 프로젝트를 일시 정지합니다.
- **완전히 없애기**: 프로젝트를 삭제하면 모든 회원 기록이 사라지고 되돌릴 수 없습니다.
- 한 사람만 지울 때는 **Authentication → Users**에서 그 사람을 삭제하면 친구와 저장 기록도 함께 지워집니다.

## 확인한 것과 아직 확인하지 못한 것

확인함(시험용 데이터베이스에서 실제로 실행):
- 남의 개인 자료를 읽지 못하고, 승수·보상·레벨·동의를 스스로 바꾸지 못함
- 친구 신청·수락·거절·취소·차단, 단짝 동의와 해제, 초대 만료, 횟수 제한
- 손님 기록 가져오기: 처음, 같은 기기 다시, 서버 기록과 다를 때(둘 다 보관하고 물어봄)
- 설정이 없으면 외부에 아무 요청도 하지 않음

아직 확인하지 못함:
- **진짜 구글·애플 로그인**과 아이폰 사파리, 홈 화면에 추가한 앱에서의 로그인
- **진짜 Supabase 서버**. 운영 서버에는 아무것도 적용하지 않았고, 시험용 데이터베이스는 Supabase와 버전이 다름
- 여러 사람이 정확히 동시에 누르는 상황
- 실시간 알림(Realtime). 지금은 화면을 열거나 새로 고칠 때 물어보는 방식이고 실시간 기능은 쓰지 않음

아직 없는 것:
- 로그인·친구 화면. 지금 만든 것은 서버 규칙과 연결 코드뿐임
- 레벨과 승수를 올리는 기능. 친구끼리 하는 경기는 서버가 지켜보지 않아 결과를 확인할 수 없으므로, 양쪽 보고가 같아도 '미확인'으로만 남고 순위나 보상에 쓰지 않음
- 가져온 뒤의 자동 저장. 기록은 기기마다 한 번만 올라가고, 그 뒤 새 기록은 아직 서버에 따라가지 않음

회원 정보를 받기 시작하면 **개인정보 처리방침**과 탈퇴 방법을 알려야 합니다. 공개하기 전에 준비하세요.
