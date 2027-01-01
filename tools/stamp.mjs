// 코드 파일 주소에 내용 꼬리표(?h=)를 붙인다. js, css, vendor를 고친 뒤 꼭 한 번: npm run stamp
// 꼬리표가 같으면 내용도 같으므로 휴대폰은 받아 둔 파일을 바로 열고, 바뀐 파일만 새로 받는다.
// 쓰는 법: node tools/stamp.mjs [폴더] [--check]  (--check: 고치지 않고 오래됐으면 실패)
import fs from 'node:fs';
import path from 'node:path';
import { createHash } from 'node:crypto';
import { fileURLToPath } from 'node:url';

const args = process.argv.slice(2), check = args.includes('--check');
const dir = path.resolve(args.find((a) => !a.startsWith('--')) ?? fileURLToPath(new URL('..', import.meta.url)));
const at = (p) => path.join(dir, p), read = (p) => fs.readFileSync(at(p), 'utf8');
const hash = (b) => createHash('sha256').update(b).digest('hex').slice(0, 10);

const code = []; // 화면이 부르는 순서 그대로
let html = read('index.html').replace(/\b(src|href)="((?:js|css|vendor)\/[\w./-]+\.(?:js|css))(?:\?h=[0-9a-f]*)?"/g, (_, k, file) => {
  const url = `${file}?h=${hash(fs.readFileSync(at(file)))}`;
  code.push(url);
  return `${k}="${url}"`;
});
let sw = read('sw.js').replace(/const CODE = \[[\s\S]*?\];/, `const CODE = [\n${code.map((u) => `  '${u}',`).join('\n')}\n];`);
// 나머지 파일(소리, 아이콘 등)까지 합친 묶음 꼬리표. 하나라도 바뀌면 새 저장 칸을 쓴다
const rest = [...sw.match(/const FILES = \[([\s\S]*?)\];/)[1].matchAll(/'([^'?]+)[^']*'/g)].map((m) => m[1]);
const tagged = rest.map((f) => (f === 'index.html' ? f : `${f}?h=${hash(fs.readFileSync(at(f)))}`)); // index.html은 자기 꼬리표(fp-stamp)로 확인한다
sw = sw.replace(/const FILES = \[[\s\S]*?\];/, `const FILES = [\n${tagged.map((u) => `  '${u}',`).join('\n')}\n];`);
const plain = (s) => s.replace(/(name="fp-stamp" content=")[^"]*/, '$1');
const stamp = hash(code.join() + tagged.join() + hash(plain(html)));
html = html.replace(/(name="fp-stamp" content=")[^"]*/, `$1${stamp}`);
sw = sw.replace(/const STAMP = '[^']*'/, `const STAMP = '${stamp}'`);

const old = ['index.html', 'sw.js'].filter((f) => read(f) !== (f === 'sw.js' ? sw : html));
if (check) {
  if (old.length) console.error('꼬리표가 오래됐어요. npm run stamp를 실행하세요: ' + old.join(', ')), process.exit(1);
} else {
  fs.writeFileSync(at('index.html'), html);
  fs.writeFileSync(at('sw.js'), sw);
  console.log(`${code.length}개 파일, 꼬리표 ${stamp}${old.length ? '' : ' (그대로)'}`);
}
