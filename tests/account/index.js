// Node 22의 `node --test tests/account/`는 폴더를 직접 받지 못하고 이 파일을 연다. 폴더의 시험을 모두 부른다.
const fs = require('node:fs');
for (const f of fs.readdirSync(__dirname).filter((f) => f.endsWith('.test.mjs')).sort()) import('./' + f);
