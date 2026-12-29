// Địa chỉ dịch vụ chỉ được khai báo ở src/app-config.js, website/config.js và wrangler.toml; các nơi dùng chung giá trị đó.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
const ROOT = path.resolve(import.meta.dirname, '..');
const cfg = createRequire(import.meta.url)('../src/app-config.js');
const read = (p) => fs.readFileSync(path.join(ROOT, p), 'utf8');

test('link phòng: mã được mã hóa, không có mã thì không gắn ?room', () => {
  assert.equal(cfg.mobileUrl('A B&c'), 'https://channel.worship-official.link/m/?room=A%20B%26c');
  assert.equal(cfg.mobileUrl(''), 'https://channel.worship-official.link/m/');
  assert.equal(cfg.setlistUrl('X1'), 'https://channel.worship-official.link/setlist/?room=X1');
});

test('không file JS nào viết cứng lại địa chỉ dịch vụ hoặc liên hệ', () => {
  const files = ['main.js', 'preload.js', 'website/app.js', 'website/portal.js', 'website/admin.js'];
  for (const d of ['src', 'src/renderer', 'src/band-comm', 'src/editor', 'src/obs']) {
    for (const f of fs.readdirSync(path.join(ROOT, d))) if (f.endsWith('.js') && f !== 'app-config.js') files.push(d + '/' + f);
  }
  for (const f of files) assert.doesNotMatch(read(f), /https:\/\/([a-z]+\.)?worship-official\.link|tdtp2005@|84845910084/, f);
});

test('website và app trỏ cùng dịch vụ; hai Worker dùng cùng User Pool', () => {
  const site = read('website/config.js');
  assert.ok(site.includes(`'${cfg.IDENTITY}'`) && site.includes(`'${cfg.CHANNEL}'`));
  for (const p of ['index', 'portal', 'admin']) assert.match(read(`website/${p}.html`), /<script src="config\.js"><\/script>\s*<script src="(app|portal|admin)\.js">/);
  const val = (f, k) => read(f).match(new RegExp(k + '\\s*=\\s*"([^"]+)"'))[1];
  for (const k of ['AWS_REGION', 'COGNITO_USER_POOL_ID', 'COGNITO_CLIENT_ID']) assert.equal(val('cloud/worker/wrangler.toml', k), val('cloud/identity/wrangler.toml', k), k);
});

test('relay: xác minh ID token theo cấu hình [vars]; thiếu cấu hình hoặc sai client thì từ chối', async () => {
  const { createCognitoVerifier } = await import('../cloud/worker/src/cognito-verify.js');
  const env = { AWS_REGION: 'r1', COGNITO_USER_POOL_ID: 'r1_pool', COGNITO_CLIENT_ID: 'client' };
  const iss = 'https://cognito-idp.r1.amazonaws.com/r1_pool';
  const alg = { name: 'RSASSA-PKCS1-v1_5', modulusLength: 2048, publicExponent: new Uint8Array([1, 0, 1]), hash: 'SHA-256' };
  const { privateKey, publicKey } = await crypto.subtle.generateKey(alg, true, ['sign', 'verify']);
  const jwk = { ...(await crypto.subtle.exportKey('jwk', publicKey)), kid: 'k1' };
  const b64 = (v) => Buffer.from(typeof v === 'string' ? v : JSON.stringify(v)).toString('base64url');
  const sign = async (claims) => {
    const data = b64({ alg: 'RS256', kid: 'k1' }) + '.' + b64({ iss, token_use: 'id', aud: 'client', exp: Date.now() / 1000 + 60, email: 'a@b.c', ...claims });
    return data + '.' + Buffer.from(await crypto.subtle.sign(alg.name, privateKey, Buffer.from(data))).toString('base64url');
  };
  const realFetch = globalThis.fetch; const urls = [];
  globalThis.fetch = async (u) => { urls.push(String(u)); return Response.json({ keys: [jwk] }); };
  try {
    const v = createCognitoVerifier(env);
    assert.equal((await v.verifyIdToken(await sign({}))).email, 'a@b.c');
    assert.deepEqual(urls, [iss + '/.well-known/jwks.json']);
    await assert.rejects(v.verifyIdToken(await sign({ aud: 'khac' })), /aud/);
    await assert.rejects(v.verifyIdToken(await sign({ iss: 'https://cognito-idp.undefined.amazonaws.com/undefined' })), /iss/);
    const none = await sign({ iss: 'https://cognito-idp.undefined.amazonaws.com/undefined', aud: undefined });
    for (const e of [undefined, {}]) await assert.rejects(createCognitoVerifier(e).verifyIdToken(none), /Thiếu cấu hình/);
  } finally { globalThis.fetch = realFetch; }
});
