// Bảng điều khiển Android (mobile/www) chạy trong Chromium với vỏ Android giả: chạm ra ngoài khi đang gõ, chiếu, sửa/xóa/hoàn tác,
// màn TV nhận đúng nội dung. Cần playwright (có sẵn trên máy chạy cloud): node --test test/mobile-panel.e2e.mjs
//   MOBILE_SHOTS=<thư mục> để lưu ảnh chụp.
import { test, after, before } from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { createRequire } from 'node:module';
import http from 'node:http';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

const ROOT = path.resolve(import.meta.dirname, '..');
const require = createRequire(import.meta.url);
let chromium;
try { ({ chromium } = require('playwright')); } catch (e) { /* bỏ qua bên dưới */ }
const skip = !chromium && 'không có playwright';
const WWW = fs.mkdtempSync(path.join(os.tmpdir(), 'pfc-www-'));
const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.css': 'text/css', '.ttf': 'font/ttf', '.woff2': 'font/woff2', '.jpg': 'image/jpeg' };
let server, browser, base;

before(async () => {
  if (skip) return;
  execFileSync('node', [path.join(ROOT, 'mobile/build-www.mjs'), WWW]);
  server = http.createServer((q, r) => {
    let p = decodeURIComponent(q.url.split('?')[0]); if (p === '/') p = '/index.html';
    const f = p.startsWith('/media/') ? path.join(ROOT, 'icon.jpg') : path.join(WWW, p);
    fs.readFile(f, (e, d) => { r.writeHead(e ? 404 : 200, { 'content-type': TYPES[path.extname(f)] || 'application/octet-stream' }); r.end(d); });
  }).listen(0);
  await new Promise((r) => server.once('listening', r));
  base = 'http://127.0.0.1:' + server.address().port;
  browser = await chromium.launch();
});
after(async () => { await browser?.close(); server?.close(); fs.rmSync(WWW, { recursive: true, force: true }); });

const LYRICS = 'Verse 1\nNgợi khen Chúa muôn đời\nLòng con hân hoan\n\nĐiệp khúc\nHa-lê-lu-gia';
async function open(viewport, items) {
  const ctx = await browser.newContext({ viewport, hasTouch: true, deviceScaleFactor: 2 });
  const page = await ctx.newPage(); const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
  await page.addInitScript((its) => {
    if (window.parent !== window) return;
    window.sent = []; window.PFCHost = { postMessage: (s) => window.sent.push(JSON.parse(s)) };
    if (its && !localStorage.getItem('pfc.items')) localStorage.setItem('pfc.items', JSON.stringify(its));
  }, items);
  await page.goto(base); await page.waitForTimeout(400);
  const say = (m) => page.evaluate((x) => window.PFCHost.onmessage({ data: JSON.stringify(x) }), m);
  await say({ ev: 'tv', connected: true, on: true, ready: true, name: 'HDMI', w: 1920, h: 1080 });
  await say({ ev: 'media', files: ['nen.jpg', 'canh.jpg'] });
  const tv = () => page.evaluate(() => window.sent.filter((m) => m.op === 'tv.send').map((m) => m.msg));
  const lastText = async () => (await tv()).filter((m) => m.ch === 'content').at(-1)?.data.text;
  const shot = async (n) => { if (process.env.MOBILE_SHOTS) await page.screenshot({ path: path.join(process.env.MOBILE_SHOTS, n + '.png') }); };
  return { page, errors, say, tv, lastText, shot, close: () => ctx.close() };
}
const ITEMS = [
  { id: 'a', type: 'text', title: 'Ngợi khen Chúa', lyrics: LYRICS },
  { id: 'b', type: 'text', title: 'Đời con', lyrics: 'Đời con đã mất' },
  { id: 'y', type: 'youtube', title: 'Video YouTube', ytId: 'dQw4w9WgXcQ' },
  { id: 'v', type: 'video', title: 'Video máy', files: ['clip.mp4'] },
  { id: 'p', type: 'image', title: 'Bộ ảnh', files: ['nen.jpg', 'canh.jpg'] }
];

test('đang tìm mà chạm ra ngoài: chỉ đóng bàn phím, không chọn và không chiếu mục bên dưới', { skip }, async () => {
  const a = await open({ width: 1280, height: 800 }, ITEMS); const { page } = a;
  await page.tap('#q'); await page.keyboard.type('doi con');
  assert.equal(await page.locator('.item').count(), 1, 'tìm không dấu');
  await page.keyboard.press('Control+A'); await page.keyboard.press('Delete');
  const before = await page.evaluate(() => window.sent.length);
  await page.tap('.item:nth-child(2) .t');
  assert.equal(await page.evaluate(() => document.activeElement === document.body), true, 'bàn phím đóng');
  assert.equal(await page.locator('.item.sel').count(), 0, 'chạm đầu tiên không chọn mục');
  await page.waitForTimeout(50);
  await page.tap('.item:nth-child(2) .t');
  assert.equal(await page.locator('.item.sel b').textContent(), 'Đời con', 'chạm lần hai mới chọn');
  assert.equal(await page.evaluate(() => window.sent.length), before, 'chọn mục không gửi gì lên TV');
  // cả khi đang ở ô tìm mà chạm nút GO LIVE
  await page.tap('#q'); await page.tap('#go');
  assert.equal(await page.evaluate(() => window.sent.length), before, 'GO LIVE không bị bấm nhầm');
  // bàn phím đóng bằng Back: lần chạm sau có tác dụng ngay
  await page.tap('#q'); await a.say({ ev: 'kb', open: true }); await a.say({ ev: 'kb', open: false });
  await page.tap('.item:nth-child(1) .t');
  assert.equal(await page.locator('.item.sel b').textContent(), 'Ngợi khen Chúa');
  // nút xóa chữ cạnh ô tìm bấm được ngay và giữ bàn phím
  await page.tap('#q'); await page.keyboard.type('x'); await page.tap('#q-clear');
  assert.deepEqual(await page.evaluate(() => [document.getElementById('q').value, document.activeElement.id]), ['', 'q']);
  assert.equal(await page.evaluate(() => visualViewport.scale), 1, 'không phóng to');
  assert.deepEqual(a.errors, []); await a.close();
});

test('chiếu lời: xem trước rồi GO LIVE, tiến/lùi, Clear, cắm lại TV', { skip }, async () => {
  const a = await open({ width: 1280, height: 800 }, ITEMS); const { page } = a;
  await page.tap('.item:nth-child(1) .t'); await page.waitForTimeout(400); await a.shot('ngang-xem-truoc');
  await page.tap('.slide:nth-child(2)');
  assert.equal(await a.lastText(), undefined, 'mục chưa chiếu: chạm slide chỉ xem trước');
  await page.tap('.slide:nth-child(1)'); await page.tap('#go');
  assert.equal(await a.lastText(), 'Ngợi khen Chúa muôn đời\nLòng con hân hoan', 'bỏ nhãn');
  const obs = await page.evaluate(() => window.sent.filter((m) => m.op === 'obs.text').at(-1).text);
  assert.equal(obs, 'Ngợi khen Chúa muôn đời\nLòng con hân hoan');
  await page.tap('.slide:nth-child(2)');
  assert.match(await a.lastText(), /^Ngợi khen/, 'bài đang chiếu: chạm slide vẫn chỉ xem trước');
  await page.tap('#go'); assert.equal(await a.lastText(), 'Ha-lê-lu-gia');
  await page.tap('#prev'); await page.tap('#next'); assert.equal(await a.lastText(), 'Ha-lê-lu-gia');
  await page.waitForTimeout(300); await a.shot('ngang-dang-chieu');
  const mon = page.frame({ url: /live\.html/ }) && page.frames().filter((f) => /live\.html/.test(f.url()));
  const texts = await Promise.all(mon.map((f) => f.evaluate(() => document.getElementById('lyrics-text').textContent)));
  assert.ok(texts.includes('Ha-lê-lu-gia'), 'khung theo dõi dùng live.html thật: ' + texts);
  await page.tap('#clear'); assert.equal(await a.lastText(), '');
  await page.tap('#clear'); assert.equal(await a.lastText(), 'Ha-lê-lu-gia');
  await page.evaluate(() => { window.sent.length = 0; }); await a.say({ ev: 'tv.ready' });
  assert.equal(await a.lastText(), 'Ha-lê-lu-gia', 'cắm lại TV hiện đúng chỗ cũ');
  // WebView sập rồi mở lại: chiếu tiếp mục cũ; TV còn sống thì không gửi lại. Mở app mới thì không tự chiếu.
  for (const [flags, want] of [[{ resume: true, keepTv: false }, 'Ha-lê-lu-gia'], [{ resume: true, keepTv: true }, undefined], [{ resume: false, keepTv: false }, '']]) {
    await page.evaluate(() => localStorage.setItem('pfc.live', JSON.stringify({ id: 'a', idx: 1, cleared: false })));
    await page.reload(); await page.waitForTimeout(400);
    await a.say({ ev: 'version', name: '1', webview: '1', ...flags }); await a.say({ ev: 'tv', connected: true, on: true, ready: true, name: 'HDMI', w: 1, h: 1 }); await a.say({ ev: 'tv.ready' });
    assert.equal(await a.lastText(), want, JSON.stringify(flags));
  }
  assert.deepEqual(a.errors, []); await a.close();
});

test('ảnh và video: lệnh gửi lên TV; không có TV thì không phát video', { skip }, async () => {
  const a = await open({ width: 1280, height: 800 }, ITEMS); const { page } = a;
  await page.tap('.item:nth-child(5) .t'); await page.tap('#go');
  assert.deepEqual((await a.tv()).at(-1).data.media, { kind: 'image', url: '/media/nen.jpg' });
  await page.tap('.item:nth-child(4) .t'); await page.tap('#go');
  const yt = async () => (await a.tv()).filter((m) => m.ch === 'youtube').map((m) => m.data);
  assert.deepEqual((await yt())[0], { action: 'load', file: '/media/clip.mp4', plain: true, start: 0 });
  await a.say({ ev: 'yt', state: { state: 1, cur: 12, dur: 60, err: 0 } });
  await page.waitForTimeout(100); await a.shot('ngang-video');
  await page.tap('#prev'); assert.equal((await yt()).at(-1).action, 'pause');
  await a.say({ ev: 'tv.ready' });
  assert.equal((await yt()).filter((x) => x.action === 'load').at(-1).start, 12, 'cắm lại TV phát tiếp chỗ cũ');
  await page.tap('.item:nth-child(1) .t'); await page.tap('#go');
  assert.equal((await yt()).at(-1).action, 'stop', 'chiếu lời thì dừng video');
  await a.say({ ev: 'tv', connected: false, on: true, ready: false });
  const n = (await yt()).length;
  await page.tap('.item:nth-child(4) .t'); await page.tap('#go');
  assert.equal((await yt()).length, n);
  assert.match(await page.textContent('#toast'), /Chưa có TV/);
  await a.close();
});

test('thêm, sửa khi đang chiếu, xóa có hoàn tác, đổi tên và xóa media', { skip }, async () => {
  const a = await open({ width: 390, height: 780 }, []); const { page } = a;
  await page.tap('#add'); await page.tap('.menu button:nth-child(1)');
  await page.fill('#dialog textarea', LYRICS); await a.shot('dung-soan'); await page.tap('#dialog .primary');   // Lưu bấm được ngay lúc đang gõ
  assert.equal(await page.textContent('#d-title'), 'Ngợi khen Chúa muôn đời');
  await page.tap('#go'); await page.waitForTimeout(300); await a.shot('dung-dang-chieu');
  await page.tap('#d-edit'); await page.fill('#dialog textarea', 'Lời mới'); await page.tap('#dialog .primary');
  assert.equal(await a.lastText(), 'Lời mới', 'sửa mục đang chiếu thì TV đổi theo');
  await a.say({ ev: 'back' });
  assert.equal(await page.isVisible('#side'), true, 'Back về danh sách');
  await a.shot('dung-danh-sach');
  await page.tap('.item .more'); await page.tap('.menu .danger');
  assert.equal(await page.locator('.item').count(), 1, 'không xóa mục đang chiếu');
  await page.tap('.item .more'); await page.tap('text=Nhân đôi');
  await page.tap('.item:nth-child(2) .more'); await page.tap('.menu .danger');
  assert.equal(await page.locator('.item').count(), 1); await page.tap('#toast button');
  assert.equal(await page.locator('.item').count(), 2, 'hoàn tác');
  await page.tap('#add'); await page.tap('.menu button:nth-child(2)');
  await page.fill('#dialog input >> nth=0', 'https://evil.com/watch?v=dQw4w9WgXcQ'); await page.tap('#dialog .primary');
  assert.equal(await page.isVisible('#dialog'), true, 'link lạ bị từ chối');
  await page.fill('#dialog input >> nth=0', 'https://youtu.be/dQw4w9WgXcQ'); await page.tap('#dialog .primary');
  await a.say({ ev: 'back' });
  await page.tap('[data-tab=media]'); await page.waitForTimeout(150); await a.shot('dung-media');
  await page.tap('.thumb .more'); await page.tap('text=Thêm vào danh sách');
  await a.say({ ev: 'media', files: ['moi.jpg', 'canh.jpg'], renamed: { from: 'nen.jpg', to: 'moi.jpg' } });
  assert.deepEqual(await page.evaluate(() => JSON.parse(localStorage.getItem('pfc.items')).at(-1).files), ['moi.jpg']);
  await a.say({ ev: 'media', files: ['canh.jpg'], removed: 'moi.jpg' });
  assert.equal(await page.evaluate(() => JSON.parse(localStorage.getItem('pfc.items')).some((i) => i.files)), false);
  await a.say({ ev: 'obs', on: true, url: 'http://192.168.1.20:17321/abcdefghjk/', clients: 0, size: 28, bandOpacity: 64 });
  await a.say({ ev: 'back' }); await page.tap('[data-tab=output]'); await a.shot('dung-tv-obs');
  assert.equal(await page.textContent('#obs-url'), 'http://192.168.1.20:17321/abcdefghjk/');
  await a.close();
});
