# 넘겨받는 사람에게

- 개발판: 브랜치 `night/2026-12-24`. 공개 중인 `main`은 태그 `stable-2026-12-24`와 같다.
- 빌드 과정이 없다. `index.html`을 웹 서버로 열면 된다(`npx serve .`).
- 스크립트는 순서대로 불러와 전역을 함께 쓴다: core → fruits → audio → board → minisim → render → online → records → battle → party → mini → extra → game
- 규칙 수치는 `js/board.js`의 `BALANCE`, `LEVELS`, `AI_STYLE`, `FRUIT`(재질)에 있다.
- 바꾼 뒤에는 `npm test`, `npm run qa`를 돌린다. 물리를 바꾸면 `node tools/bench/physics.mjs 40`으로 전후를 잰다.
- 저장 키: suika-best, suika-rec, suika-ch, suika-nick, suika-tut, suika-bgm, suika-sfx는 예전 그대로. suika-prog(도감·업적·꾸미기), suika-opt(설정)가 새로 생겼다.
- 온라인 메시지에 ts/te(지연), dq(탈락 시각), c(함께 미션), rv(복수전), bs(최고 기록)를 더했다. 예전 버전은 모르는 값을 무시한다.

## GitHub Pages에 올리기

1. `node_modules`를 빼고 이 폴더의 파일을 저장소 `ssiman9076/Suika`의 `main`에 덮어쓴다.
2. 커밋하고 올리면 1~2분 뒤 https://ssiman9076.github.io/Suika/ 가 바뀐다.
3. 앱을 완전히 껐다가 다시 열면 새 버전이 보인다. `sw.js`의 `VERSION`은 이미 `suika-v18`로 올려 뒀다.
4. 되돌리려면 태그 `stable-2026-12-24`(또는 백업 ZIP)의 파일로 다시 덮어쓴다.
