// Kho media cho app Android: Worker chỉ đưa file cho người đăng nhập (ID token Cognito ký RS256), và script đưa media lên R2.
//   node --test test/media-pack.test.mjs
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import crypto from 'node:crypto';
import { spawnSync } from 'node:child_process';
import worker from '../cloud/worker/src/worker.js';
import { buildIndex } from '../cloud/worker/upload-media-pack.mjs';

const env = { AWS_REGION: 'r', COGNITO_USER_POOL_ID: 'pool', COGNITO_CLIENT_ID: 'app' }, KEY = 'a'.repeat(64);
const { publicKey, privateKey } = crypto.generateKeyPairSync('rsa', { modulusLength: 2048 });
const b64 = (x) => Buffer.from(typeof x === 'string' ? x : JSON.stringify(x)).toString('base64url');
function token(claims = {}, signer = privateKey) {
  const t = b64({ alg: 'RS256', kid: 'k1' }) + '.' + b64({ iss: 'https://cognito-idp.r.amazonaws.com/pool', aud: 'app', token_use: 'id', exp: Date.now() / 1000 + 600, ...claims });
  return t + '.' + crypto.sign('sha256', Buffer.from(t), signer).toString('base64url');
}
globalThis.fetch = async () => Response.json({ keys: [{ ...publicKey.export({ format: 'jwk' }), kid: 'k1', alg: 'RS256' }] });
const R2 = { 'index.json': '{"files":[]}', [KEY]: 'noi dung' };
env.MEDIA_PACK = { get: async (k) => (k in R2 ? { body: R2[k], size: R2[k].length, httpMetadata: {} } : null) };
const get = (p, auth, method = 'GET') => worker.fetch(new Request('https://x' + p, { method, headers: auth ? { Authorization: 'Bearer ' + auth } : {} }), env);

test('chưa đăng nhập, token sai hoặc hết hạn thì không lấy được gì', async () => {
  const other = crypto.generateKeyPairSync('rsa', { modulusLength: 2048 }).privateKey;
  for (const bad of [null, 'x'.repeat(30), token({ exp: 1 }), token({ aud: 'khac' }), token({ token_use: 'access' }), token({}, other)]) for (const p of ['/media-pack', '/media-pack/' + KEY]) assert.equal((await get(p, bad)).status, 401);
});
test('đã đăng nhập: danh sách và file; tên lạ thì 404', async () => {
  const t = token(); assert.deepEqual(await (await get('/media-pack', t)).json(), { files: [] });
  const r = await get('/media-pack/' + KEY, t); assert.equal(await r.text(), 'noi dung'); assert.match(r.headers.get('cache-control'), /private/); assert.equal(r.headers.get('access-control-allow-origin'), null);
  for (const p of ['/media-pack/', '/media-pack/' + 'b'.repeat(64), '/media-pack/..%2Fx']) assert.notEqual((await get(p, t)).headers.get('content-type'), 'application/octet-stream');
  assert.equal((await get('/media-pack/' + 'b'.repeat(64), t)).status, 404); assert.equal((await get('/media-pack', t, 'POST')).status, 405);
});
test('danh sách đưa lên: chỉ ảnh/video, đúng cỡ và mã SHA-256', () => {
  const d = fs.mkdtempSync(path.join(os.tmpdir(), 'pack-')); fs.writeFileSync(path.join(d, 'Nền đẹp.JPG'), 'abc'); fs.writeFileSync(path.join(d, 'ghi-chu.txt'), 'x');
  const L = buildIndex(d); fs.rmSync(d, { recursive: true }); assert.equal(L.length, 1); assert.equal(L[0].size, 3); assert.equal(L[0].key, 'ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad');
});

test('đưa lên R2: rớt mạng thì tự thử lại; dừng hẳn thì lần sau tải tiếp, danh sách chỉ lên khi đủ file', { skip: process.platform === 'win32' && 'dùng npx giả bằng sh' }, () => {
  const d = fs.mkdtempSync(path.join(os.tmpdir(), 'pack-')), W = path.join(d, 'cloud/worker'), log = path.join(d, 'log'); fs.mkdirSync(W, { recursive: true }); fs.mkdirSync(path.join(d, 'media')); fs.mkdirSync(path.join(d, 'bin'));
  fs.copyFileSync(new URL('../cloud/worker/upload-media-pack.mjs', import.meta.url), path.join(W, 'up.mjs')); for (let i = 0; i < 8; i++) fs.writeFileSync(path.join(d, 'media', `nền ${i}.jpg`), 'x' + i);
  // npx giả: chưa có index.json; mỗi lệnh put lỗi mạng ở lần gọi chẵn; MAX = số file được phép lên rồi mất mạng hẳn
  fs.writeFileSync(path.join(d, 'bin/npx'), `#!/usr/bin/env node
const fs = require('fs'), a = process.argv.slice(2), L = ${JSON.stringify(log)}, op = a[4], key = a[5].split('/')[1];
const seen = fs.existsSync(L) ? fs.readFileSync(L, 'utf8').trim().split('\\n') : [];
if (op === 'get') { console.error('The specified key does not exist.'); process.exit(1); }
const tried = seen.includes('try ' + key), ok = tried && seen.filter((x) => x.startsWith('ok')).length < +process.env.MAX;
fs.appendFileSync(L, (ok ? 'ok ' : 'try ') + key + '\\n'); if (!ok) { console.error('fetch failed'); process.exit(1); }
`, { mode: 0o755 });
  const run = (MAX) => spawnSync(process.execPath, [path.join(W, 'up.mjs')], { encoding: 'utf8', env: { ...process.env, PATH: path.join(d, 'bin') + ':' + process.env.PATH, MEDIA_PACK_WAIT_MS: '1', MAX } });
  const ups = () => fs.readFileSync(log, 'utf8').split('\n').filter((x) => x.startsWith('ok')).map((x) => x.slice(3));
  const a = run('3'); assert.equal(a.status, 1, a.stdout + a.stderr); assert.match(a.stderr, /Còn 5 file chưa lên/); assert.ok(!ups().includes('index.json'));
  const b = run('99'); assert.equal(b.status, 0, b.stdout + b.stderr); assert.match(b.stdout, /8 file, cần tải lên 5[\s\S]*Xong\./);
  assert.equal(ups().length, 9); assert.equal(new Set(ups()).size, 9, 'không file nào lên hai lần'); assert.equal(ups().at(-1), 'index.json'); fs.rmSync(d, { recursive: true });
});
