// 브라우저 없이 게임판 코드를 불러온다. 화면과 소리는 아무것도 하지 않는 가짜로 바꾼다.
import fs from 'node:fs';
import vm from 'node:vm';
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
const root = new URL('../', import.meta.url);
const read = (p) => fs.readFileSync(new URL(p, root), 'utf8');

export function loadGame() {
  const ctx = vm.createContext({
    Matter: require('matter-js'),
    Math,
    JSON,
    console,
    setTimeout: () => 0,
    navigator: {},
    matchMedia: () => ({ matches: true }),
    document: { getElementById: () => ({}) },
    tone() {},
    sfx() {},
    mergeSound() {},
    addEventListener() {},
    popSound() {},
  });
  vm.runInContext(read('js/core.js') + read('js/board.js') + read('js/rules.js') + read('js/coop-rules.js') + read('js/omok-rules.js'), ctx);
  return vm.runInContext('({ FRUIT, BALANCE, CHARS, LEVELS, Board, unpackBoard, aiChooseX, aiAim, BRAIN, aiWantsSpecial, aiPickItem, boardFill, AI_STYLE, RADIUS, SEED, BOMB, RAIN, OMOK_N, omokBoard, omokWin, omokTurn, omokMove, omokLegal, RULES, SKILLS, SOFT, TX_WAIT, aiTargets, aiUseSkill, ENVS, ENV_TIME, envAt, RECIPES, findRecipe, GRADES, TurnKeeper, MISSIONS, teamCount, boardCount, coopJudge, STAGES, cleanGrow, claimStar, topStage, HELP, COOP_TURN, coopSetup, Matter })', ctx);
}
export const run = (board, seconds) => {
  for (let i = 0; i < seconds * 60; i++) board.step(1 / 60);
};
