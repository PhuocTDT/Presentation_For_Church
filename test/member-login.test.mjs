// Tài khoản thành viên tạo trên portal đăng nhập vào phòng (RoomRelay thật, mock ctx + KV).
//   node --test test/member-login.test.mjs
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { pbkdf2Sync, randomBytes } from 'node:crypto';

const { RoomRelay } = await import('../cloud/worker/src/room-relay.js');
// Số vòng băm phải lấy đúng từ nơi TẠO tài khoản (identity), nếu lệch thì mật khẩu đúng cũng bị từ chối.
const ITERATIONS = Number(/const PBKDF2_ITERATIONS = (\d+);/.exec(fs.readFileSync(new URL('../cloud/identity/src/worker.js', import.meta.url), 'utf8'))[1]);

function user(username, password, createdBy, extra = {}) {
  const salt = randomBytes(16);
  return { id: 'usr-' + username, username, name: 'Tên ' + username, active: true, createdBy, passwordSalt: salt.toString('hex'), passwordHash: pbkdf2Sync(password, salt, ITERATIONS, 32, 'sha256').toString('hex'), ...extra };
}
async function room() {
  const kv = new Map(Object.entries({
    'room:ABC123': JSON.stringify({ code: 'ABC123', operatorEmail: 'me@church.org' }),
    'user:hoa': JSON.stringify(user('hoa', 'matkhau1', 'me@church.org')),
    'user:la': JSON.stringify(user('la', 'matkhau2', 'khac@nhom.org')),
    'user:nghi': JSON.stringify(user('nghi', 'matkhau3', 'me@church.org', { active: false }))
  }));
  const store = new Map([['config', { code: 'ABC123', name: 'Phòng', password: 'phong1' }]]);
  const ctx = { storage: { get: async (k) => store.get(k), put: async (k, v) => { store.set(k, v); } }, blockConcurrencyWhile: (fn) => fn(), acceptWebSocket() {}, getWebSockets: () => [] };
  const relay = new RoomRelay(ctx, { GLOBAL_USERS: { get: async (k) => kv.get(k) ?? null } });
  await relay.ready;
  let n = 0;
  relay.login = async (body) => {   // mỗi lần một IP khác để giới hạn thử sai không chen vào
    const res = await relay.fetch(new Request('https://x/login', { method: 'POST', headers: { 'CF-Connecting-IP': '10.0.0.' + (++n) }, body: JSON.stringify({ code: 'ABC123', ...body }) }));
    return { status: res.status, ...(await res.json()) };
  };
  return relay;
}

test('thành viên của phòng: chỉ cần tài khoản, token dùng được', async () => {
  const relay = await room();
  const r = await relay.login({ username: 'Hoa', password: 'matkhau1' });
  assert.equal(r.status, 200);
  assert.equal(r.name, 'Tên hoa');
  assert.deepEqual((await relay.verifyToken(r.token)).profileId, 'usr-hoa');
});

test('sai mật khẩu, tài khoản khoá, không tồn tại → 403 cùng một lời báo', async () => {
  const relay = await room();
  const errors = [];
  for (const body of [{ username: 'hoa', password: 'sai' }, { username: 'nghi', password: 'matkhau3' }, { username: 'ai-do', password: 'x' }]) {
    const r = await relay.login(body);
    assert.equal(r.status, 403);
    errors.push(r.error);
  }
  assert.equal(new Set(errors).size, 1);
});

test('tài khoản của nhóm KHÁC: phải có thêm mật khẩu phòng', async () => {
  const relay = await room();
  const no = await relay.login({ username: 'la', password: 'matkhau2' });
  assert.deepEqual([no.status, no.needsRoomPassword, no.token], [403, true, undefined]);
  assert.equal((await relay.login({ username: 'la', password: 'matkhau2', roomPassword: 'sai1' })).status, 403);
  assert.equal((await relay.login({ username: 'la', password: 'matkhau2', roomPassword: 'phong1' })).status, 200);
});

test('người bị operator chặn thì không đăng nhập lại được; đoán mật khẩu bị giãn', async () => {
  const relay = await room();
  relay.blocked['usr-hoa'] = { blockedAt: Date.now() };
  assert.equal((await relay.login({ username: 'hoa', password: 'matkhau1' })).status, 403);
  for (let i = 0; i < 12; i++) await relay.login({ username: 'la', password: 'sai' });
  assert.equal((await relay.login({ username: 'la', password: 'matkhau2', roomPassword: 'phong1' })).status, 429);
});
