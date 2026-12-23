// Đặt lại mật khẩu bằng mã (cloud/identity). Cần `npm ci` trong cloud/identity (aws4fetch), thiếu thì bỏ qua.
//   node --test test/identity-reset.test.mjs
import { test } from 'node:test';
import assert from 'node:assert/strict';

const worker = await import('../cloud/identity/src/worker.js').then((m) => m.default, () => null);
const skip = !worker;

const calls = []; let mail = null; let weak = false;
globalThis.fetch = async (input, init) => {
  const req = input instanceof Request ? input : new Request(input, init);
  if (req.url.includes('api.resend.com')) { mail = await req.json(); return new Response('{}'); }
  const action = (req.headers.get('X-Amz-Target') || '').split('.').pop();
  const body = await req.json();
  calls.push({ action, body });
  if (action === 'AdminGetUser' && body.Username !== 'op@church.org') return new Response(JSON.stringify({ __type: 'UserNotFoundException' }), { status: 400 });
  if (action === 'AdminSetUserPassword' && weak) return new Response(JSON.stringify({ __type: 'InvalidPasswordException' }), { status: 400 });
  return new Response('{}');
};
const kv = new Map();
const env = {
  IDENTITY_RL: { get: async (k) => kv.get(k) ?? null, put: async (k, v) => { kv.set(k, v); }, delete: async (k) => { kv.delete(k); } },
  AWS_REGION: 'x', AWS_ACCESS_KEY_ID: 'a', AWS_SECRET_ACCESS_KEY: 'b', COGNITO_USER_POOL_ID: 'p', RESEND_API_KEY: 'r', MAIL_FROM: 'n@x'
};
const post = async (path, body) => {
  const res = await worker.fetch(new Request('https://id.test' + path, { method: 'POST', body: JSON.stringify(body) }), env);
  return { status: res.status, ...(await res.json()) };
};
const passwordCalls = () => calls.filter((c) => c.action === 'AdminSetUserPassword');
const sentCode = () => /: (\d{8})/.exec(mail.text)[1];
const reset = () => { kv.clear(); calls.length = 0; mail = null; weak = false; };

test('quên mật khẩu chỉ gửi mã, KHÔNG đụng tới mật khẩu; mã đúng mới đổi', { skip }, async () => {
  reset();
  const r = await post('/forgot-password', { email: 'OP@church.org' });
  assert.deepEqual([r.status, r.codeSent], [200, true]);
  assert.equal(passwordCalls().length, 0, 'mật khẩu cũ giữ nguyên');
  const code = sentCode();
  assert.ok(!kv.get('pwreset:op@church.org').includes(code), 'KV chỉ giữ hash');
  assert.equal((await post('/reset-password', { email: 'op@church.org', code, newPassword: 'ngan' })).status, 400);
  weak = true;
  assert.equal((await post('/reset-password', { email: 'op@church.org', code, newPassword: 'matkhauyeu' })).status, 400);
  weak = false;
  const ok = await post('/reset-password', { email: 'op@church.org', code, newPassword: 'Matkhau123' });
  assert.equal(ok.status, 200, 'mật khẩu yếu không làm mất mã');
  const set = passwordCalls().at(-1).body;
  assert.deepEqual([set.Username, set.Password, set.Permanent], ['op@church.org', 'Matkhau123', true]);
  assert.equal((await post('/reset-password', { email: 'op@church.org', code, newPassword: 'Matkhau456' })).status, 400, 'mã dùng 1 lần');
});

test('sai 5 lần thì mã bị hủy; mã hết hạn không dùng được', { skip }, async () => {
  reset();
  await post('/forgot-password', { email: 'op@church.org' });
  const code = sentCode(), wrong = code === '00000000' ? '00000001' : '00000000';
  for (let i = 0; i < 5; i++) assert.equal((await post('/reset-password', { email: 'op@church.org', code: wrong, newPassword: 'Matkhau123' })).status, 400);
  assert.equal((await post('/reset-password', { email: 'op@church.org', code, newPassword: 'Matkhau123' })).status, 400);
  await post('/forgot-password', { email: 'op@church.org' });
  const rec = JSON.parse(kv.get('pwreset:op@church.org'));
  kv.set('pwreset:op@church.org', JSON.stringify({ ...rec, exp: Date.now() - 1 }));
  assert.equal((await post('/reset-password', { email: 'op@church.org', code: sentCode(), newPassword: 'Matkhau123' })).status, 400);
  assert.equal(passwordCalls().length, 0);
});

test('email lạ → 404; gửi mã tối đa 3 lần/giờ', { skip }, async () => {
  reset();
  assert.equal((await post('/forgot-password', { email: 'la@church.org' })).status, 404);
  assert.equal(mail, null);
  for (let i = 0; i < 3; i++) assert.equal((await post('/forgot-password', { email: 'op@church.org' })).status, 200);
  assert.equal((await post('/forgot-password', { email: 'op@church.org' })).status, 429);
});
