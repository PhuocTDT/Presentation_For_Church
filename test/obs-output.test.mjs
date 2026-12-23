// Phụ đề dưới cho OBS (src/obs/server.js): đồng bộ nội dung + giới hạn truy cập.
//   node --test test/obs-output.test.mjs
import { test } from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import path from 'node:path';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const { createObsServer, reduceState } = createRequire(import.meta.url)('../src/obs/server.js');

function request(url, { method = 'GET', headers = {}, stream = false } = {}) {
  return new Promise((resolve, reject) => {
    const req = http.request(url, { method, headers }, (res) => {
      let body = '';
      res.setEncoding('utf8');
      res.on('data', (d) => { body += d; });
      if (stream) resolve({ status: res.statusCode, headers: res.headers, read: () => body, close: () => req.destroy() });
      else res.on('end', () => resolve({ status: res.statusCode, headers: res.headers, body }));
    });
    req.on('error', reject);
    req.end();
  });
}
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const lastState = (raw) => JSON.parse(raw.split('\n').filter((l) => l.startsWith('data: ')).pop().slice(6));

test('gói chỉ đổi nền/kiểu không xóa chữ đang chiếu', () => {
  const s = reduceState({ text: '', fontFamily: '' }, { text: 'Câu 16', style: { fontFamily: 'CMG Sans' } });
  assert.equal(reduceState(s, { text: null, background: {} }).text, 'Câu 16');
  assert.equal(reduceState(s, { text: '' }).text, '');
});

test('trang phụ đề nhận đúng nội dung; chặn đường dẫn lạ, Host lạ, ghi', async () => {
  const server = createObsServer({ rootDir: ROOT, port: 0 });
  server.update({ text: 'Trước khi OBS kết nối' });
  await server.start();
  const base = server.url;
  try {
    assert.match(base, /^http:\/\/127\.0\.0\.1:\d+\/$/);
    const page = await request(base);
    assert.equal(page.status, 200);
    assert.match(page.headers['content-security-policy'], /default-src 'none'/);
    assert.equal(page.headers['access-control-allow-origin'], undefined);
    assert.equal((await request(base + 'lower.js')).status, 200);
    const css = (await request(base + 'fonts.css')).body;
    assert.match(css, /font-family:'CMG Sans';/);
    assert.match(css, /font-family:'CMG Sans ExtraBold Wide Outline'/);
    const fontUrl = /url\('(\/fonts\/cmg-sans\/[^']+)'\)/.exec(css)[1];
    assert.equal((await request(base + fontUrl.slice(1))).status, 200);

    const sse = await request(base + 'events', { stream: true });
    await sleep(100);
    assert.equal(lastState(sse.read()).text, 'Trước khi OBS kết nối');
    server.update({ text: 'Giăng 3:16\nVì Đức Chúa Trời yêu thương thế gian' });
    await sleep(100);
    assert.equal(lastState(sse.read()).text, 'Giăng 3:16\nVì Đức Chúa Trời yêu thương thế gian');
    server.setOptions({ size: 40, bandOpacity: 30 });
    server.clear();
    await sleep(100);
    assert.deepEqual(lastState(sse.read()), { text: '', fontFamily: '', size: 40, bandOpacity: 30 });
    assert.equal(server.clientCount, 1);
    sse.close();

    for (const bad of ['..%2f..%2fmain.js', '../main.js', 'fonts/cmg-sans/..%2f..%2fpackage.json', 'src/obs/server.js']) {
      assert.equal((await request(base + bad)).status, 404, bad);
    }
    assert.equal((await request(base, { headers: { Host: 'evil.example' } })).status, 403, 'DNS rebinding');
    assert.equal((await request(base, { method: 'POST' })).status, 405);
  } finally {
    server.stop();
  }
});

test('cổng mặc định bận thì dùng cổng kế tiếp', async () => {
  const a = createObsServer({ rootDir: ROOT, port: 0 });
  const port = await a.start();
  const b = createObsServer({ rootDir: ROOT, port });
  try {
    assert.equal(await b.start(), port + 1);
  } finally {
    a.stop(); b.stop();
  }
});

test('tuỳ chọn: cỡ chữ và % nền bị kẹp trong khoảng, giá trị sai giữ nguyên, đọc được cài đặt cũ', () => {
  const { normalizeOptions } = createRequire(import.meta.url)('../src/obs/server.js');
  assert.deepEqual(normalizeOptions(undefined), { size: 28, bandOpacity: 64 });
  assert.deepEqual(normalizeOptions({ size: 's', band: false }), { size: 23, bandOpacity: 0 });
  assert.deepEqual(normalizeOptions({ size: 'l', band: true }), { size: 35, bandOpacity: 64 });
  assert.deepEqual(normalizeOptions({ size: 999, bandOpacity: -5 }), { size: 250, bandOpacity: 0 });
  assert.deepEqual(normalizeOptions({ size: '72', bandOpacity: '35.6' }), { size: 72, bandOpacity: 36 });
  const base = { size: 48, bandOpacity: 10 };
  for (const bad of ['', 'constructor', null, {}, true, NaN]) assert.deepEqual(normalizeOptions({ size: bad, bandOpacity: bad }, base), base, String(bad));
});
