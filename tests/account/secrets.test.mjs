import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { root } from './harness.mjs';

const SKIP = new Set(['node_modules', '.git', '__pycache__']);
const TEXT = /\.(m?js|cjs|ts|json|html|css|md|sql|ya?ml|toml|txt|py|sh|webmanifest)$|\.env[^/]*$/;
function* files(dir) {
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    const p = path.join(dir, e.name);
    if (SKIP.has(e.name) || e.isSymbolicLink()) continue;
    if (e.isDirectory()) yield* files(p);
    else if (TEXT.test(e.name)) yield p;
  }
}
/** 글에서 비밀로 보이는 것을 찾는다. 공개용(anon) JWT만 허용한다 */
function secrets(text) {
  const out = [];
  for (const [t, body] of text.matchAll(/eyJ[\w-]{8,}\.(eyJ[\w-]{8,})\.[\w-]{5,}/g)) {
    let role;
    try {
      role = JSON.parse(Buffer.from(body, 'base64url')).role;
    } catch {}
    if (role !== 'anon') out.push('JWT ' + t.slice(0, 12));
  }
  for (const [t] of text.matchAll(/\bsb_secret_[\w-]{8,}|\bsbp_[0-9a-f]{20,}|-----BEGIN [A-Z ]*PRIVATE KEY-----|postgres(?:ql)?:\/\/[^\s:]+:[^\s@[<]+@/g)) out.push(t.slice(0, 14));
  for (const [t] of text.matchAll(/service_?role(?:_?key)?["']?\s*[:=]\s*["'][^"']{16,}["']/gi)) out.push(t.slice(0, 20));
  return out;
}
test('찾는 규칙이 실제로 비밀을 잡아낸다', () => {
  const jwt = (role) => [{ alg: 'HS256', typ: 'JWT' }, { role }].map((x) => Buffer.from(JSON.stringify(x)).toString('base64url')).join('.') + '.c2lnbmF0dXJl';
  assert.equal(secrets(jwt('service' + '_role')).length, 1);
  assert.equal(secrets(jwt('authenticated')).length, 1);
  assert.equal(secrets(jwt('anon')).length, 0);
  assert.equal(secrets('sb_' + 'secret_abcdefghijk').length, 1);
  assert.equal(secrets('SERVICE' + '_ROLE_KEY="abcdefghijklmnopqrst"').length, 1);
});
test('저장소에 비밀 키가 없다', () => {
  const found = [];
  let n = 0;
  for (const f of files(root)) {
    n++;
    for (const s of secrets(fs.readFileSync(f, 'utf8'))) found.push(path.relative(root, f) + ': ' + s);
  }
  assert.ok(n > 20);
  assert.deepEqual(found, []);
});
test('js 폴더에는 관리자 키라는 말조차 없다', () => {
  for (const f of files(path.join(root, 'js'))) assert.doesNotMatch(fs.readFileSync(f, 'utf8'), /service_?role|sb_secret/i, f);
});
