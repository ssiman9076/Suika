# 넘겨받는 사람에게

> **지금은 [docs/HANDOFF.md](docs/HANDOFF.md)가 기준이다.** 아래는 1차 개발 때의 글이라 브랜치와 버전이 옛것이다.

> 2차 개발(v25)의 기록은 `docs/` 폴더에 있다: [진행](docs/PROGRESS.md) · [오류](docs/BUG_REPORT.md) · [네트워크](docs/NETWORK_REPORT.md) · [균형](docs/BALANCE_REPORT.md) · [성능](docs/PERFORMANCE_REPORT.md) · [시험](docs/QA_REPORT.md) · [계정](docs/ACCOUNT_SETUP.md) · [다음 일](docs/NEXT_TASKS.md)

- 개발판: 브랜치 `fruits-pangpang-renewal`. 상태와 다음 작업은 `docs/PROGRESS.md`가 기준이다.
- 빌드 과정이 없다. `index.html`을 웹 서버로 열면 된다(`npx serve .`).
- 스크립트는 `index.html`에 적힌 순서대로 불러와 전역을 함께 쓴다. 파일을 더하면 `sw.js` 목록에도 넣는다(시험이 확인한다).
- 규칙 수치는 `js/board.js`의 `BALANCE`, `LEVELS`, `AI_STYLE`, `FRUIT`(재질)에 있다.
- 바꾼 뒤에는 `npm test`, `npm run qa`를 돌린다. 물리를 바꾸면 `node tools/bench/physics.mjs 40`으로 전후를 잰다.
- 저장 키: suika-best, suika-rec, suika-ch, suika-nick, suika-tut, suika-bgm, suika-sfx는 예전 그대로. suika-prog(도감·업적·꾸미기), suika-opt(설정)가 새로 생겼다. v24부터 fp-data(저장 버전), fp-old(옛 기록 사본), fp-rule, fp-face, fp-omok, fp-coop, fp-dex를 더했다. 없앤 게임의 이름 run, tower는 다시 쓰지 않는다.
- 온라인 메시지에 ts/te(지연), dq(탈락 시각), c(함께 미션), rv(복수전), bs(최고 기록)를 더했다. 예전 버전은 모르는 값을 무시한다.

## GitHub Pages에 올리기

1. `node_modules`를 빼고 이 폴더의 파일을 저장소 `ssiman9076/Suika`의 `main`에 덮어쓴다.
2. 커밋하고 올리면 1~2분 뒤 https://ssiman9076.github.io/Suika/ 가 바뀐다.
3. 앱을 완전히 껐다가 다시 열면 새 버전이 보인다. `sw.js`의 `VERSION`은 이미 `suika-v18`로 올려 뒀다.
4. 되돌리려면 태그 `stable-2026-12-24`(또는 백업 ZIP)의 파일로 다시 덮어쓴다.
