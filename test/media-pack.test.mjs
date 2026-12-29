// Kho media cho app Android: Worker chỉ đưa file cho người đăng nhập (ID token Cognito ký RS256), và script đưa media lên R2.
//   node --test test/media-pack.test.mjs
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import crypto from 'node:crypto';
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
