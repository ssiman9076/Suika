# 기술 구조

2027-01-02, v33. 새로 온 사람이 '무엇을 어디서 고치는지' 바로 찾게 하려는 문서다. 지금까지 한 일은 [PROGRESS](PROGRESS.md), 이어받는 법은 [HANDOFF](HANDOFF.md)에 있다.

## 한눈에

- 빌드가 없다. `index.html`이 `js/`의 파일 53개를 적힌 순서대로 불러온다. 물리(Matter.js), 직접 연결(PeerJS), 중계(MQTT), 잠금(TweetNaCl)은 `vendor/`에 넣어 두었다.
- 서버는 셋이다. 파일을 내주는 GitHub Pages, 로그인과 기록의 Supabase, 두 휴대폰을 이어 주는 공개 서버(PeerJS, MQTT 세 곳). 로그인하지 않으면 Supabase에는 아무것도 저장하지 않는다.
- 두 사람의 판은 **각자의 휴대폰이 계산**한다. 승패와 차례, 협동의 판정은 방장이 한다.
- 물리는 늘 60분의 1초 단위로 움직인다(`STEP`). 화면이 30번 그려지든 120번 그려지든 같은 판이 된다. 그림은 두 단계 사이를 이어 그린다.

```
손가락 ─ game.js ─→ board.js + rules.js ─→ (판의 값) ─→ mind.js ─→ render.js ─→ 화면
                       │  ▲                                          fruits.js, surface.js, boardfx.js, scene.js
                  보냄 │  │ 받음
                       ▼  │
                 online.js / session.js ── 직접 연결 · 중계(relay.js) · 이어하기
                       │
                 records.js · people.js · outcome.js ─→ store.js ─→ 휴대폰
                                                        keep.js(사본)   cloud.js ─ account.js ─→ 서버
```

## 역할마다 어느 파일인가

| 역할 | 파일 | 지킬 것 |
|---|---|---|
| 게임 규칙 | `board.js`(판, 합치기, 아이템, 필살기), `rules.js`(팡팡·카오스·연구소·별난 과일), `coop-rules.js`, `fest-rules.js`, `omok-rules.js`, `outcome.js`(결과마다 무엇이 쌓이는지), `bond-rules.js` | 화면과 저장소를 모른다. 그래서 시험이 그대로 불러 돌린다 |
| 물리 | `board.js`의 `step`과 Matter.js | 클래식의 결과는 `tests/classic-golden.json`이 지킨다 |
| 그리기 | `render.js`(판), `fruits.js`(과일과 얼굴), `surface.js`(살결과 빛), `boardfx.js`(합체·콤보·필살기 효과), `scene.js`(배경) | 판의 값을 읽기만 한다 |
| 과일의 마음 | `mind.js` | 그림에만 쓴다. 물리를 바꾸지 않는 것을 시험이 지킨다 |
| 캐릭터 | `battle.js`, 숙련도와 선물은 `extra.js`, `grow.js` | |
| 소리 | `audio.js` | 음량 통로 넷(음악, 효과음, 필살기, 오목)과 피크 막이 |
| 입력 | `game.js`, `play.js`(대상 고르기, 상대 판 크게 보기) | |
| 네트워크 | `online.js`(방과 연결), `relay.js`(우리 서버의 길), `seal.js`(잠금), `net.js`(지연 표시), `quick.js`(모르는 사람과), `party.js`(3~4명), `session.js`(이어하기, 방장 이어받기) | 받은 값은 믿지 않고 범위를 자른다 |
| 협동 | `coop.js`, `rescue.js`(구조대와 협동 합체) | 판정은 한 기기에서만, 번호는 늘기만 |
| 계정 | `account.js`, `profile.js`, `social.js`, `config.js` | 비밀 키는 어디에도 적지 않는다 |
| 이 기기에 저장 | `store.js`(쓰기, 실패, 통째로 바꾸기), `records.js`, `keep.js`(사본과 되살리기) | 직접 `localStorage`에 쓰지 말고 `store.set` |
| 서버에 저장 | `cloud.js`(합치기) | 합치는 함수는 `tests/account/cloud.test.mjs`가 무작위로 지킨다 |
| 통계 | `metrics.js`, 오류 기록은 `diag.js` | 통계는 이 기기에만 |
| 다시 보기 | `replay.js`, 오목 복기는 `omok-view.js` | |
| 오래 즐길 거리 | `fest.js`, `league.js`, `dare.js`, `dex.js`, `bond.js`, `lab.js` | |
| 화면 틀 | `modes.js`, `settings.js`, `show.js`, `tutor.js`, `index.html`, `css/style.css` | |
| 시험 | `tests/*.test.mjs`(규칙), `tests/account`(데이터베이스와 합치기), `tests/e2e`(브라우저), `tools/bench`(균형과 성능) | |

## 저장하는 것(이 기기)

| 열쇠 | 내용 | 서버로 |
|---|---|---|
| `suika-prog` | 판 수, 승패, 합체 수, 업적, 오늘의 도전, 꾸미기, 캐릭터 숙련도(`ch`), 도감의 첫 만남과 콤보(`dx`) | 감 |
| `suika-best` | 놀이별 최고 점수 | 감 |
| `suika-rec` | 사람마다의 전적(열쇠는 게임 ID나 기기 번호), 함께한 기록(`co`), 라이벌·단짝 기록(`x`) | 감 |
| `fp-coop` | 협동의 별, 받은 경기 번호, 함께 만든 특별한 과일(`fu`) | 감 |
| `fp-dex` `fp-fest` `suika-rnd` 등 | 연구소 도감, 축제 도장, 오늘의 미션 | 감 |
| `suika-nick` `suika-ch` `suika-opt` `fp-vol` | 이름, 고른 과일 친구, 설정 | 이름만 |
| `suika-device` | 이 기기의 번호와 비밀 값 | 번호만 |
| `fp-play` `suika-play` `fp-solo` `suika-room` | 하던 판과 방(이어하기) | 안 감 |
| `fp-omok-log` | 오목의 지난 판 열 개 | 안 감 |
| `fp-stat` `fp-learn` | 놀이 통계, 배운 것과 걸린 시간 | 안 감 |
| `fp-tx` `fp-okat` `fp-backup` | 되살리는 중인 묶음, 마지막으로 제대로 저장한 때, 되돌리기 전의 예비 사본 | 안 감 |

없앤 놀이의 이름 `run`, `tower`는 다시 쓰지 않는다. 옛 기록이 새 놀이의 것이 된다.

## 여러 값이 두 번 들어가지 않게 하는 법

| 무엇 | 어떻게 |
|---|---|
| 상태(0.1초마다 통째로) | 상태 번호가 늘어난 것만 받는다 |
| 배달·낚시·교환 | `라운드-자리-순번`이 붙고, 받은 쪽이 번호를 기억한다 |
| 공격 | 지금까지의 합계를 보낸다 |
| 협동의 별 | 경기 번호를 적어 두고, 지운 번호보다 오래된 경기는 받지 않는다 |
| 협동 합체 | 열쇠가 `과일\|경기 번호~순서`라 다시 이어 하거나 기기를 합쳐도 하나다 |
| 구조 | 구조 번호 `k`가 늘기만 한다. 끝난 번호의 소식은 버린다 |
| 전적 | 경기가 끝나는 한 곳(`outcome.js`의 정책)에서만 더한다 |

## 나중에 이어 쓸 자료 (과일 마을, OurHome)

과일 마을은 만들지 않았다. 다음 자료는 이미 번호와 이름이 바뀌지 않게 되어 있어 그대로 가져다 쓸 수 있다.

| 자료 | 지금 있는 곳 | 바꾸지 않기로 한 것 |
|---|---|---|
| 계정 | 서버 `profiles`의 게임 ID(`FP-숫자 8개`) | 게임 ID는 다시 쓰지 않는다 |
| 단짝 관계 | 서버 `couples`(마을을 위한 빈 표 `couple_villages`도 있다)와 `suika-rec`의 `x`(처음 만난 날, 최근 열 경기) | 사람의 열쇠(게임 ID 또는 `@기기 번호`) |
| 보유 캐릭터 | `CHARS`의 차례(0~7)와 `prog.ch[번호]` | 차례를 바꾸지 않고 뒤에만 더한다 |
| 보유 스킨·배경 | `SKINS`의 차례, `THEMES`의 이름. 열렸는지는 `skinOpen`, `themeOpen`이 기록에서 계산 | 번호와 이름 |
| 공동 기록 | `suika-rec`의 `co`, `fp-coop`의 `fu`와 `rec` | 경기 번호, 미션 id, 합체 id |
| 도감 | `prog.made`, `prog.dx`, `fp-dex` | 과일 번호 |
| 숙련도 | `prog.ch[번호].x`에서 계산 | 1~10레벨의 기준 |
| 재화 | 서버 `wallet_ledger`(장부 표만 있고 쓰는 곳은 없다) | 잔액을 적지 않고 오간 것만 더한다 |
| 꾸미기 아이템 | 아직 없음 | |

## 팔 것을 붙인다면 (지금은 결제가 없다)

- 꾸미기가 열렸는지는 `skinOpen`, `themeOpen`(extra.js), `masterHas`(grow.js), `bondWith`의 단계(bond.js) 네 곳에서만 정한다. 산 것도 여기에 '가지고 있음' 하나를 더하면 된다. 가진 것은 서버의 표가 기준이어야 한다.
- **팔지 않는다**: 공격력, 승률, 필살기, 아이템, 과일 순서, 구조 횟수. 경기에 들어가는 값은 `board.js`, `rules.js`, `coop-rules.js`에만 있고, 이 파일들은 꾸미기를 모른다. 꾸미기가 경기 결과를 바꾸지 않는 것은 `tests/e2e/bond.py`(금빛 필살기)와 `tests/mind.test.mjs`가 지킨다.
- 팔 만한 것: 스킨, 배경, 단짝 세트(두 사람이 같은 테두리와 배경), 응원 말풍선, 이기는 몸짓, 합체 효과, 기념 카드의 무늬.
- 먼저 있어야 할 것: 사업자와 스토어 계정, 환불 규정, 미성년자 결제 안내, 산 것을 적는 서버 표. 모두 사용자의 결정과 승인이 필요하다.

## 알고 있는 약한 곳

- **전역을 함께 쓴다.** 파일 53개에 전역 이름이 1,180개쯤이다. 이름이 겹치면 켤 때 바로 오류가 나고 `boot.py`가 잡지만, 어느 파일이 어느 값을 바꾸는지는 읽어 봐야 안다. 새 파일(`metrics.js`, `replay.js`, `store.js`, `cloud.js`)은 안쪽을 가리고 쓸 것만 내놓았다.
- **긴 함수**: 80줄이 넘는 함수가 40개다. 가장 긴 것은 `drawBoard`(367줄), `drawFace`(315줄), `startGame`(195줄), `liveFruits`(200줄쯤), `step`(174줄). `startGame`과 `step`은 놀이마다 갈라지는 곳이 많아 다음에 나눌 첫 번째 후보다. 나누기 전에 지켜야 할 시험(클래식의 고정 결과, 놀이별 브라우저 시험)은 이미 있다.
- **결과를 서버가 확인하지 않는다.** 친구끼리는 괜찮지만 공식 순위에는 쓸 수 없다([SEASON_DESIGN](SEASON_DESIGN.md)).
- **공개 연결 서버**에 기댄다. 가동 약속이 없다([NETWORK_REPORT](NETWORK_REPORT.md)).

## 파일을 고친 뒤

1. `node tools/stamp.mjs` : `index.html`과 `sw.js`의 꼬리표를 내용에 맞춘다. 빼먹으면 `npm test`가 알려 준다.
2. 새 파일은 `index.html`의 `<script>`와 `sw.js`의 목록에 함께 넣는다.
3. 버전은 네 곳이 같아야 한다: `js/core.js`, `index.html`의 `fp-build`, `sw.js`의 `VERSION`, `package.json`.
4. `npm test`, 그리고 고친 곳의 브라우저 시험.
