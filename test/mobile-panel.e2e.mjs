// Bảng điều khiển Android (mobile/www) chạy trong Chromium với vỏ Android giả: chiếu, kéo thả, sắp xếp, nền, nhập/lưu file, soạn bài,
// Kênh Band, bàn phím ảo, và rà chữ sai ngôn ngữ ở từng hộp. Cần playwright (có sẵn trên máy chạy cloud): node --test test/mobile-panel.e2e.mjs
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
const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.png': 'image/png', '.ttf': 'font/ttf', '.woff2': 'font/woff2', '.jpg': 'image/jpeg' };
let server, browser, base, store = {}, imports = [];

before(async () => {
  if (skip) return;
  execFileSync('node', [path.join(ROOT, 'mobile/build-www.mjs'), WWW], { env: { ...process.env, PFC_CONTENT: '1' } });
  server = http.createServer((q, r) => {
    let p = decodeURIComponent(q.url.split('?')[0]), m; if (p === '/') p = '/index.html';
    const json = (v) => { r.writeHead(200, { 'content-type': 'application/json' }); r.end(JSON.stringify(v)); };
    if ((m = /^\/store\/([a-z0-9-]+)\.json$/.exec(p))) { if (store[m[1]] == null && m[1].startsWith('bible-')) p = `/seed/${m[1]}.json`; else return json(store[m[1]] ?? null); }
    if (p === '/userfonts/index.json') return json([]);
    if ((m = /^\/import\/(\d+)$/.exec(p))) { r.writeHead(200); return r.end(imports[m[1]]); }
    const f = /^\/(media|thumb|yt|ytthumb)\//.test(p) ? path.join(ROOT, 'icon.jpg') : path.join(WWW, p);
    fs.readFile(f, (e, d) => { r.writeHead(e ? 404 : 200, { 'content-type': TYPES[path.extname(f)] || 'application/octet-stream' }); r.end(d); });
  }).listen(0);
  await new Promise((r) => server.once('listening', r));
  base = 'http://127.0.0.1:' + server.address().port;
  browser = await chromium.launch();
});
after(async () => { await browser?.close(); server?.close(); fs.rmSync(WWW, { recursive: true, force: true }); });

const LYRICS = 'Verse 1\nNgợi khen Chúa muôn đời\nLòng con hân hoan\n\nĐiệp khúc\nHa-lê-lu-gia';
const SONGS = [{ id: 1, type: 'song', title: 'Ngợi khen Chúa', lyrics: LYRICS }, { id: 2, type: 'song', title: 'Đời con', lyrics: 'Đời con đã mất' }, { id: 3, type: 'song', title: 'Biết ơn', lyrics: 'Con biết ơn Ngài' }];
const ITEMS = [
  { ...SONGS[0], scheduleId: 11 }, { ...SONGS[1], scheduleId: 12 },
  { id: null, scheduleId: 13, type: 'youtube', title: 'Video YouTube', ytId: 'dQw4w9WgXcQ', ytMode: 'video' },
  { id: null, scheduleId: 14, type: 'video', title: 'Video máy', files: ['clip.mp4'] },
  { id: null, scheduleId: 15, type: 'image', title: 'Bộ ảnh', files: ['nen.jpg', 'canh.jpg'] }
];
const MEDIA = ['nen.jpg', 'canh.jpg', 'clip.mp4', 'moi.jpg'];

async function open(o = {}) {
  store = { songs: SONGS, schedule: { items: ITEMS, saved: '[]' }, seed: { v: 1 }, ...o.store }; imports = [];
  const ctx = await browser.newContext({ viewport: o.viewport || { width: 1280, height: 800 }, hasTouch: true, ...o.ctx });
  const page = await ctx.newPage(), errors = []; page.setDefaultTimeout(5000);
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('console', (m) => { if (m.type() === 'error' && !/ERR_TUNNEL|youtube/.test(m.text() + m.location().url)) errors.push(m.text()); });
  await page.addInitScript(([media, flags]) => {
    if (window.parent !== window) return;
    window.sent = []; window.say = (m) => window.PFCHost.onmessage({ data: JSON.stringify(m) });
    window.PFCHost = { postMessage(s) { const m = JSON.parse(s); window.sent.push(m); if (m.op === 'hello') setTimeout(() => {
      say({ ev: 'version', name: '1', webview: '130', ...window.flags || flags }); if (!flags.noTv) say({ ev: 'tv', connected: true, on: true, ready: true, name: 'HDMI', w: 1920, h: 1080 });
      say({ ev: 'fonts', files: [] }); say({ ev: 'media', files: media }); if (!flags.noTv) say({ ev: 'tv.ready' }); }, 10); } };
  }, [MEDIA, o.flags || {}]);
  await page.goto(base); await page.waitForSelector('#splash', { state: 'detached' });
  const ev = (f, a) => page.evaluate(f, a), say = (m) => ev((x) => window.say(x), m), sent = (op) => ev((x) => window.sent.filter((m) => m.op === x), op);
  const tv = async (ch) => (await sent('tv.send')).map((m) => m.msg).filter((m) => m.ch === ch).map((m) => m.data);
  const lastText = async () => (await tv('content')).at(-1)?.text;
  const titles = () => page.$$eval('#list .it b', (l) => l.map((x) => x.textContent));
  // chạm giữ rồi kéo, bằng sự kiện con trỏ kiểu cảm ứng
  const drag = async (from, to, { hold = 420, during } = {}) => {
    await ev(async ([a, b, wait]) => {
      const el = document.elementFromPoint(a.x, a.y), fire = (t, p) => el.dispatchEvent(new PointerEvent(t, { bubbles: true, cancelable: true, pointerId: 7, pointerType: 'touch', button: 0, clientX: p.x, clientY: p.y })), sleep = (n) => new Promise((r) => setTimeout(r, n));
      fire('pointerdown', a); await sleep(wait); for (let i = 1; i <= 6; i++) { fire('pointermove', { x: a.x + (b.x - a.x) * i / 6, y: a.y + (b.y - a.y) * i / 6 }); await sleep(25); } await sleep(60); window.drop = () => fire('pointerup', b);
    }, [from, to, hold]);
    if (during) await during(); await ev(() => window.drop()); await page.waitForTimeout(60);
  };
  const at = async (sel, fx = 0.5, fy = 0.5) => { const b = await page.locator(sel).first().boundingBox(); return { x: b.x + b.width * fx, y: b.y + b.height * fy }; };
  const shot = async (n) => { if (process.env.MOBILE_SHOTS) await page.screenshot({ path: path.join(process.env.MOBILE_SHOTS, n + '.png') }); };
  const row = (n) => `#list .it:nth-child(${n})`, md = (n) => `#strip .md >> nth=${n}`;
  const close = async () => { assert.deepEqual(errors, []); await ctx.close(); };
  return { page, errors, ev, say, sent, tv, lastText, titles, drag, at, row, md, shot, close };
}

test('chiếu lời: chạm ở Preview không đổi TV, Go Live, chạm slide ở Live, Clear, cắm lại TV, WebView sập', { skip }, async () => {
  const a = await open(), { page } = a;
  await a.shot('chinh');
  await page.tap('#p-body .sl >> nth=1'); assert.equal(await a.lastText(), '', 'Preview không đụng tới TV');
  await page.tap('#p-body .sl >> nth=0'); await page.tap('#go');
  assert.equal(await a.lastText(), 'Ngợi khen Chúa muôn đời\nLòng con hân hoan', 'bỏ nhãn');
  assert.equal((await a.sent('obs.text')).at(-1).text, 'Ngợi khen Chúa muôn đời\nLòng con hân hoan');
  assert.equal((await a.tv('content')).at(-1).nextVerse, 'Ha-lê-lu-gia');
  await page.tap('#l-body .sl >> nth=1'); assert.equal(await a.lastText(), 'Ha-lê-lu-gia', 'chạm slide ở Live thì TV đổi');
  await page.tap('#clr'); assert.equal(await a.lastText(), ''); await page.tap('#clr'); assert.equal(await a.lastText(), 'Ha-lê-lu-gia');
  await a.ev(() => { window.sent.length = 0; }); await a.say({ ev: 'tv.ready' }); assert.equal(await a.lastText(), 'Ha-lê-lu-gia', 'cắm lại TV hiện đúng chỗ cũ');
  for (const [flags, want] of [[{ resume: true, keepTv: false }, 'Ha-lê-lu-gia'], [{ resume: false, keepTv: false }, '']]) {
    await a.ev(() => localStorage.setItem('pfc.live', JSON.stringify({ id: 11, i: 1, cleared: false })));
    await page.addInitScript((f) => { window.flags = f; }, flags); await page.reload(); await page.waitForSelector('#splash', { state: 'detached' });
    assert.equal(await a.lastText(), want, JSON.stringify(flags));
  }
  await a.close();
});

test('Clear giữ qua mọi thao tác, chữ chỉ hiện lại khi tắt Clear', { skip }, async () => {
  const a = await open(), { page } = a, last = async () => (await a.tv('content')).at(-1), on = () => page.locator('#clr').getAttribute('aria-pressed');
  await page.tap(a.row(1)); await page.tap('#go'); await page.tap('#clr'); const blank = async (t) => { const c = await last(); assert.deepEqual([c.text, c.nextVerse, c.media, await on()], ['', '', null, 'true'], t); };
  await page.tap('#l-body .sl >> nth=1'); await blank('đổi slide'); await page.keyboard.press('ArrowLeft'); await blank('phím mũi tên');
  await a.ev(() => bgToLive('moi.jpg')); await blank('đổi nền'); assert.equal((await last()).background.mediaName, 'moi.jpg', 'nền vẫn đổi');
  await page.tap(a.row(2)); await a.ev(() => showNow()); await blank('đổi bài bằng Live'); assert.match(await page.textContent('#toast'), /Đang Clear/); assert.match(await page.textContent('#l-body .sl'), /ĐANG CLEAR/); await a.shot('clear-giu');
  await page.tap(a.row(1)); await page.tap('#go'); await blank('Go Live'); await page.tap(a.row(5)); await page.tap('#go'); await blank('bộ ảnh');
  await page.tap(a.row(4)); await page.tap('#go'); assert.equal((await a.tv('youtube')).at(-1).action, 'hide', 'video nạp sẵn nhưng ẩn');
  const loads = async () => (await a.tv('youtube')).filter((x) => x.action === 'load' && x.id).length; await page.tap(a.row(3)); await page.tap('#go'); assert.equal(await loads(), 0, 'YouTube đợi tắt Clear'); await page.tap('#clr'); assert.equal(await loads(), 1); await page.tap('#clr'); assert.equal((await a.tv('youtube')).at(-1).action, 'pause');
  await page.tap(a.row(2)); await page.tap('#go'); await blank('từ video về bài hát'); await page.tap('#clr'); assert.equal((await last()).text, 'Đời con đã mất'); assert.equal(await on(), 'false');
  await page.tap(a.row(1)); await page.tap('#go'); assert.match((await last()).text, /Ngợi khen Chúa/); await a.close();
});

test('chạm đúp slide ở Preview thì chiếu; chiếu xong Preview sang mục kế', { skip }, async () => {
  const a = await open(), { page } = a, sel = () => a.ev(() => items.findIndex((x) => x.scheduleId === sel)), dbl = async (q) => { const p = await a.at(q); await page.touchscreen.tap(p.x, p.y); await page.touchscreen.tap(p.x, p.y); };
  await page.tap('#p-body .sl >> nth=0'); await page.tap('#p-body .sl >> nth=1'); assert.equal(await a.lastText(), '', 'hai slide khác nhau không phải chạm đúp');
  await page.waitForTimeout(450); await page.tap('#p-body .sl >> nth=1'); assert.equal(await a.lastText(), '', 'hai lần chạm cách xa cũng không');
  await page.waitForTimeout(450); await dbl('#p-body .sl >> nth=1'); assert.equal(await a.lastText(), 'Ha-lê-lu-gia'); assert.equal(await sel(), 1);
  assert.equal(await page.locator('#list .it.air').getAttribute('data-id'), String(await a.ev(() => items[0].scheduleId))); assert.match(await page.textContent('#p-body'), /Đời con đã mất/);
  await page.tap('#go'); assert.equal(await a.lastText(), 'Đời con đã mất'); assert.equal(await sel(), 2);
  await page.tap(a.row(5)); await page.tap('#go'); assert.equal(await sel(), 4, 'mục cuối thì đứng yên');
  await a.say({ ev: 'tv', connected: false, on: true }); await page.tap(a.row(4)); await page.tap('#go'); assert.equal(await sel(), 3, 'không chiếu được thì không nhảy'); await a.close();
});

test('lời dài: hai bên còn trống thì bớt một dòng thay vì ngắt thêm (Oswald, cỡ 120, tắt câu tiếp theo)', { skip }, async () => {
  const lyrics = 'Chính Chúa tha thứ hết, tất cả gian ác cũ. Chúa chữa cho ta, bệnh tật lui xa. (x2)', a = await open({ store: { schedule: { items: [{ id: 9, type: 'song', title: 'Hãy tôn vinh Ngài', lyrics, scheduleId: 1, style: { fontFamily: 'Oswald', fontSize: '120px' } }], saved: '[]' } } });
  await a.ev(async (t) => { opt.next = false; await document.fonts.load('bold 80px Oswald', t); syncDefault(); }, lyrics); await a.page.tap(a.row(1)); await a.page.waitForTimeout(500);
  const r = await a.ev(() => { const l = document.querySelector('#p-body .ly'), g = document.createRange(); g.selectNodeContents(l); const w = Math.max(...[...g.getClientRects()].map((x) => x.width)); return { font: getComputedStyle(l).fontFamily, lines: TextFit.lineCount(l), wide: w / l.parentElement.getBoundingClientRect().width, fs: parseInt(l.style.fontSize, 10) }; });
  assert.match(r.font, /Oswald/); assert.equal(r.lines, 3, JSON.stringify(r)); assert.equal(await a.ev(() => document.querySelector('#p-body .ly').style.lineHeight), '1.4', 'không giãn dòng'); assert.ok(r.wide > 0.95 && r.fs >= 72, JSON.stringify(r)); await a.shot('it-rot-dong');
  // Roboto: vẫn 4 dòng, nhưng dòng trên còn chỗ thì chữ không bị đẩy xuống
  await a.ev(async (t) => { await document.fonts.load('bold 80px Roboto', t); replaceItem(1, { ...items[0], style: { ...items[0].style, fontFamily: 'Roboto' } }); }, lyrics); await a.page.waitForTimeout(400);
  const w = await a.ev(() => { const l = document.querySelector('#p-body .ly'), g = document.createRange(); g.selectNodeContents(l); return [...g.getClientRects()][0].width / l.parentElement.getBoundingClientRect().width; }); assert.ok(w > 0.95, 'dòng đầu dùng hết bề ngang: ' + w); await a.close();
});

test('ảnh, video: lệnh gửi lên TV, phát tiếp sau khi cắm lại; không có TV thì không phát', { skip }, async () => {
  const a = await open(), { page } = a, yt = () => a.tv('youtube');
  await page.tap(a.row(5)); await page.tap('#go'); assert.deepEqual((await a.tv('content')).at(-1).media, { kind: 'image', url: '/media/nen.jpg' });
  await page.tap(a.row(4)); await page.tap('#go'); assert.deepEqual((await yt()).find((x) => x.action === 'load'), { action: 'load', file: '/media/clip.mp4', plain: true, start: 0 });
  await a.say({ ev: 'yt', state: { state: 1, cur: 12, dur: 60, err: 0 } }); await page.tap('[data-pl=play]'); assert.equal((await yt()).at(-1).action, 'pause');
  await a.say({ ev: 'tv.ready' }); assert.equal((await yt()).filter((x) => x.action === 'load').at(-1).start, 12);
  await page.tap(a.row(1)); await page.tap('#go'); assert.equal((await yt()).at(-1).action, 'stop');
  await a.say({ ev: 'tv', connected: false, on: true, ready: false }); const n = (await yt()).length;
  await page.tap(a.row(4)); await page.tap('#go'); assert.equal((await yt()).length, n); assert.match(await page.textContent('#toast'), /Chưa có TV/);
  await a.close();
});

test('kéo thả: sắp xếp Schedule và Media, kéo ảnh làm nền, thêm vào Schedule, thêm vào bộ ảnh; hoàn tác', { skip }, async () => {
  const a = await open(), { page } = a;
  await a.drag(await a.at(a.row(1), 0.4), await a.at(a.row(3), 0.4)); assert.deepEqual((await a.titles()).slice(0, 3), ['Đời con', 'Video YouTube', 'Ngợi khen Chúa']);
  await a.ev(() => undo()); assert.equal((await a.titles())[0], 'Ngợi khen Chúa');
  await a.drag(await a.at(a.row(1), 0.4), await a.at(a.row(3), 0.4), { hold: 0 }); assert.equal((await a.titles())[0], 'Ngợi khen Chúa', 'vuốt nhanh là cuộn, không kéo mục');
  await a.drag(await a.at(a.md(0)), await a.at(a.md(2))); assert.deepEqual(await a.ev(() => MEDIA.slice(0, 3)), ['canh.jpg', 'clip.mp4', 'nen.jpg']);
  await page.tap(a.row(1)); await a.drag(await a.at(a.md(0)), await a.at('#prev'), { during: () => a.shot('keo-nen') });
  assert.equal(await a.ev(() => items[0].background.mediaName), 'canh.jpg'); assert.equal(await a.lastText(), '', 'đổi nền ở Preview không chiếu');
  await page.tap('#go'); await a.drag(await a.at(a.md(3)), await a.at('#live')); assert.equal((await a.tv('content')).at(-1).background.mediaName, 'moi.jpg', 'thả vào Live đổi nền đang chiếu');
  await page.tap('#toast button'); assert.equal((await a.tv('content')).at(-1).background.mediaName, 'canh.jpg', 'hoàn tác nền');
  await a.drag(await a.at(a.md(0)), await a.at(a.row(2), 0.4, 0.05), { during: () => a.shot('keo-vao-muc') }); await a.shot('hoi-2-lua-chon'); assert.deepEqual(await a.ev(() => [...document.querySelectorAll('.pmenu button')].map((e) => e.textContent.trim())), ['Thêm vào Schedule', 'Đặt làm nền mục này'], 'thả sát mép mục cũng hỏi'); await page.tap('.pmenu >> text=Thêm vào Schedule'); assert.deepEqual(await a.ev(() => [items.length, items[1].type]), [6, 'image'], 'thả vào khe: chèn đúng chỗ');
  await a.drag(await a.at(a.md(3)), await a.at(a.row(6), 0.4)); await page.tap('.pmenu >> text=Thêm vào bộ ảnh'); assert.deepEqual(await a.ev(() => items[5].files), ['nen.jpg', 'canh.jpg', 'moi.jpg']);
  await a.drag(await a.at(a.md(2)), await a.at(a.row(3), 0.4)); await page.tap('.pmenu >> text=Đặt làm nền mục này'); assert.equal(await a.ev(() => items[2].background.mediaName), 'nen.jpg');
  // mỗi bài một nền: đặt nền mới thay nền cũ, bài khác và nền chung không đổi; nhớ theo bài trong thư viện
  const bgs = () => a.ev(() => [items.map((x) => bgName(x)), opt.bg || null]), b0 = await bgs(); await a.drag(await a.at(a.md(3)), await a.at(a.row(3), 0.4, 0.9)); await page.tap('.pmenu >> text=Đặt làm nền mục này'); const b1 = await bgs();
  assert.equal(b1[0][2], 'moi.jpg'); b0[0][2] = 'moi.jpg'; assert.deepEqual(b1, b0, 'chỉ đúng một bài đổi nền'); assert.equal(await a.ev(() => { const s = SONGS.find((x) => x.id === items[2].id); return s.lastBackground.mediaName; }), 'moi.jpg');
  await a.ev(() => { items = items.filter((x) => x !== live.it); all(); }); const b2 = await bgs(); await a.drag(await a.at(a.md(2)), await a.at('#live')); assert.equal((await a.tv('content')).at(-1).background.mediaName, 'nen.jpg'); assert.deepEqual(await bgs(), b2, 'bài đang chiếu đã gỡ khỏi Schedule: đổi nền không lan sang bài khác');
  const w = async () => (await page.locator('#sch').boundingBox()).width, w0 = await w(), p = await a.at('#s1');
  await page.mouse.move(p.x, p.y); await page.mouse.down(); await page.mouse.move(p.x + 60, p.y); await page.mouse.up(); assert.ok(await w() > w0 + 30, 'kéo thanh đổi bề rộng khung');
  await a.close();
});

test('bàn phím: đang gõ chạm ra ngoài chỉ đóng bàn phím; bàn phím đè lên, bố cục giữ nguyên; tìm và thêm bài', { skip }, async () => {
  const a = await open(), { page } = a;
  await page.tap('#b-add'); await page.tap('#q'); await page.keyboard.type('biet on'); assert.equal(await page.locator('#res .r').count(), 1, 'tìm không dấu');
  const h = await a.ev(() => document.querySelector('#app').clientHeight); await a.say({ ev: 'kb', open: true, part: 0.45 }); await page.waitForTimeout(50);
  assert.equal(await a.ev(() => document.querySelector('#app').clientHeight), h); assert.ok((await page.locator('#q').boundingBox()).y < 800 * 0.55 - 30, 'ô đang gõ nằm trên bàn phím'); await a.shot('ban-phim');
  const n = (await a.titles()).length; await page.tap('#res .r'); assert.equal((await a.titles()).length, n, 'cú chạm đầu chỉ đóng bàn phím'); assert.equal(await a.ev(() => document.activeElement === document.body), true);
  await a.say({ ev: 'kb', open: false }); await page.tap('#res .r .ad, #res .r button:last-child'); assert.equal((await a.titles()).at(-1), 'Biết ơn');
  await page.tap('.done [data-x]'); await a.say({ ev: 'back' }); assert.equal((await a.sent('exit')).length, 1);
  await a.close();
});

test('soạn bài bằng trình soạn của desktop: sửa mục đang chiếu, tạo bài mới', { skip }, async () => {
  const a = await open(), { page } = a; await page.tap('#go');
  await a.ev(() => editItem(items[0])); const f = page.frameLocator('#edf'); await f.locator('.lyrics-slide-content').first().waitFor({ state: 'visible' }); await page.waitForTimeout(300); await a.shot('soan-bai');
  assert.equal(await f.locator('.lyrics-slide-block').count(), 2); await f.locator('.lyrics-slide-content').first().fill('Lời mới'); await f.locator('#se-btn-ok').click(); await page.waitForTimeout(400);
  assert.equal(await a.ev(() => editorOpen()), false); assert.equal(await a.lastText(), 'Lời mới', 'TV đổi theo'); assert.match(await a.ev(() => SONGS.find((s) => s.id === 1).lyrics), /^Verse 1\nLời mới/, 'thư viện đổi theo');
  await a.ev(() => editSong(null)); await f.locator('#song-title').fill('Bài mới'); await f.locator('.lyrics-slide-content').first().fill('Một hai'); await f.locator('#se-btn-ok').click(); await page.waitForTimeout(400);
  assert.equal((await a.titles()).at(-1), 'Bài mới'); await a.ev(() => Store.flush()); assert.ok(JSON.parse((await a.sent('store.put')).filter((m) => m.name === 'songs').at(-1).data).some((s) => s.title === 'Bài mới'));
  await a.ev(() => { setItemBg(items[0], 'nen.jpg'); editItem(items[0]); }); await page.waitForFunction(() => editorOpen()); assert.equal(await page.frame({ url: /editor\.html/ }).evaluate(() => editorStyle.background.mediaName), 'nen.jpg', 'trình soạn thấy nền của mục');
  await page.frame({ url: /editor\.html/ }).evaluate(() => { editorStyle.background = { mediaName: 'canh.jpg', mediaType: 'image' }; }); await f.locator('#se-btn-ok').click(); await page.waitForFunction(() => !editorOpen()); assert.deepEqual(await a.ev(() => [items[0].background.mediaName, bgName(items[0]), !!items[0].style.background]), ['canh.jpg', 'canh.jpg', false], 'nền chọn trong trình soạn được dùng');
  await a.ev(() => { edF && edF.remove(); edF = null; edBusy = false; edReady(() => {}); editItem(items[0]); }); await page.waitForFunction(() => editorOpen(), null, { timeout: 8000 });   // bấm Sửa lúc trình soạn còn đang nạp
  await a.ev(() => { edF.contentWindow.ED.back(); }); await page.waitForFunction(() => !editorOpen());
  await a.close();
});

test('file: nhập bài hát (trùng, hỏng), Kinh Thánh, lưu và mở Schedule', { skip }, async () => {
  const a = await open(), { page } = a, give = (kind, names) => a.say({ ev: 'files', kind, files: names.map((name, i) => ({ name, size: imports[i].length, url: '/import/' + i })) });
  imports = [Buffer.from(JSON.stringify([SONGS[0], { title: 'Mới', lyrics: 'x' }, { title: '' }])), Buffer.from('{hỏng'), Buffer.from('Bài txt\n\nDòng một')];
  await a.ev(() => importSongs()); await give('songs', ['a.json', 'b.json', 'c.txt']); await page.waitForFunction(() => /Bỏ qua/.test(document.querySelector('#box').innerText));
  const t = await page.innerText('#box'); assert.match(t, /Đã thêm 2 bài/); assert.match(t, /Bỏ qua 1 bài đã có/); assert.match(t, /b\.json: file JSON bị hỏng/); assert.equal((await a.sent('file.done')).length, 1);
  imports = [fs.readFileSync(path.join(ROOT, 'templates/import/bible.sample.xml'))]; await a.ev(() => { shut(); importBible(); }); await give('bible', ['Mau.xml']); await page.waitForFunction(() => BIBLES.length === 1); await a.ev(() => shut());
  store['bible-' + await a.ev(() => BIBLES[0].id)] = JSON.parse((await a.sent('store.put')).find((m) => m.name.startsWith('bible-')).data);
  await page.tap('#b-add'); await page.tap('[data-t=bible]'); await page.waitForSelector('#res .r'); await a.shot('kinh-thanh');
  await page.locator('#res .r button:last-child').first().tap(); assert.equal(await a.ev(() => items.at(-1).type), 'bible'); await a.ev(() => closeAdd());
  await a.ev(() => saveSch()); const saved = (await a.sent('file.save')).at(-1); assert.match(saved.name, /\.bcsch$/); assert.equal(JSON.parse(saved.data).length, 6);
  await a.say({ ev: 'saved', ok: true, name: 'Chủ nhật.bcsch' }); assert.equal(await a.ev(() => isDirty()), false); assert.equal(await page.textContent('#sch-n'), 'Chủ nhật');
  imports = [Buffer.from(saved.data)]; await a.ev(() => { newSch(); openSch(); }); assert.equal((await a.titles()).length, 0); await give('schedule', ['Cũ.bcsch']); await page.waitForFunction(() => items.length === 6);
  imports = [Buffer.from('[1,2]')]; await a.ev(() => openSch()); await give('schedule', ['x.bcsch']); await page.waitForFunction(() => /không có mục/.test(document.querySelector('#toast').textContent)); assert.equal((await a.titles()).length, 6, 'file hỏng không xóa Schedule');
  await a.close();
});

test('media: đổi tên, xóa, mục trong Schedule đổi theo; TV và OBS trong Cài đặt', { skip }, async () => {
  const a = await open(), { page } = a;
  await a.say({ ev: 'media', files: ['doi.jpg', 'canh.jpg', 'clip.mp4', 'moi.jpg'], renamed: { from: 'nen.jpg', to: 'doi.jpg' } }); assert.deepEqual(await a.ev(() => items[4].files), ['doi.jpg', 'canh.jpg']);
  await a.say({ ev: 'media', files: ['doi.jpg', 'canh.jpg', 'moi.jpg'], removed: 'clip.mp4' }); assert.equal(await a.ev(() => items.some((i) => i.type === 'video')), false);
  await a.say({ ev: 'obs', on: true, url: 'http://192.168.1.20:17321/abcdefghjk/', clients: 0, size: 28, bandOpacity: 64 }); await a.ev(() => settings('hienthi')); assert.match(await page.innerText('#box'), /192\.168\.1\.20:17321/); await a.shot('cai-dat');
  await a.close();
});

test('nội dung kèm sẵn: nạp một lần, có bài hát và Kinh Thánh ngay; bài trùng không bị nhân đôi', { skip }, async () => {
  const src = JSON.parse(fs.readFileSync(path.join(ROOT, 'data/songs.json'), 'utf8'));
  let a = await open({ store: { songs: [src[0]], schedule: null, seed: null } }); const n = await a.ev(() => SONGS.length); assert.equal(n, src.length);
  await a.page.tap('#b-add'); await a.page.tap('[data-t=bible]'); await a.page.fill('#q', 'Giăng 3:16'); await a.page.waitForFunction(() => /yêu thương thế gian/.test(document.querySelector('#res').textContent)); await a.shot('kinh-thanh-san');
  assert.ok(await a.ev(() => { const y = (q) => { const b = document.querySelector(q).getBoundingClientRect(); return (b.top + b.bottom) / 2; }; return Math.abs(y('#d-ver') - y('[data-t=bible]')) < 6; }), 'bản dịch cùng hàng với hai tab');
  const v0 = await a.page.textContent('#d-ver'); await a.page.locator('#q').blur(); await a.page.waitForTimeout(400); await a.page.tap('#d-ver'); await a.shot('chon-ban-dich'); await a.ev(() => { const o = [...document.querySelectorAll('.szl button')]; o.find((b) => b.textContent.trim() !== document.querySelector('#d-ver').textContent.trim()).click(); });
  await a.page.waitForFunction((v) => document.querySelector('#d-ver').textContent !== v && document.querySelector('#res .r'), v0); await a.page.tap('[data-t=song]'); assert.equal(await a.page.locator('#d-ver').isVisible(), false); await a.page.tap('[data-t=bible]');
  assert.equal(await a.ev(() => BIBLES.length), 4); await a.ev(() => Store.flush()); const put = Object.fromEntries((await a.sent('store.put')).map((m) => [m.name, JSON.parse(m.data)])); assert.ok(put.seed && put.songs.length === n && put.bibles.list.length === 4); await a.close();
  a = await open({ store: { songs: [], bibles: { list: [] }, schedule: null } }); assert.deepEqual(await a.ev(() => [SONGS.length, BIBLES.length]), [0, 0], 'đã xóa thì không tự quay lại'); await a.close();
});

test('Kênh Band: đăng nhập, vào phòng, tin nhắn, báo hiệu, setlist; không gửi thư viện lên cloud', { skip }, async () => {
  const a = await open(), { page } = a, room = { code: 'ABC123', name: 'Hội Thánh', password: 'k3k3k3' };
  await a.ev((r) => {   // máy chủ giả sau lớp mạng của vỏ
    const old = PFCHost.postMessage; let sock = 0; window.cloud = (o) => say({ ev: 'ws', id: sock, type: 'message', data: JSON.stringify(o) });
    PFCHost.postMessage = (s) => { old(s); const m = JSON.parse(s); if (m.op === 'net') setTimeout(() => say({ ev: 'net', id: m.id, status: 200, body: JSON.stringify(/login$/.test(m.url) ? { idToken: 'a', accessToken: 'b', refreshToken: 'c', expiresIn: 3600, room: r } : { ok: true, songs: [], images: [] }) }), 5); if (m.op === 'ws.open') { sock = m.id; setTimeout(() => say({ ev: 'ws', id: sock, type: 'open' }), 5); } };
  }, room);
  await page.tap('#bell'); await page.tap('[data-b=login]'); await page.fill('#a-m', 'x@example.com'); await page.fill('#a-p', 'mat-khau'); await page.tap('.auth [data-ok]');
  await page.waitForFunction(() => bandState === 'on', null, { timeout: 5000 }).catch(async (e) => { throw new Error(await a.ev(() => bandState + ' ' + bandErr + ' ' + JSON.stringify(sent.filter((m) => /net|ws/.test(m.op))).slice(0, 1500))); });
  const urls = (await a.sent('net')).map((m) => m.url); assert.ok(!urls.some((u) => /library-sync|backgrounds/.test(u)), 'không ghi đè thư viện trên cloud: ' + urls);
  assert.ok((await a.sent('secret.put')).length > 0); assert.ok(!(await a.ev(() => JSON.stringify(localStorage))).includes('refreshToken'), 'phiên chỉ nằm trong kho mã hóa');
  await a.ev(() => onEnv({ id: 'e1', type: 'text', text: '<img src=x onerror=1>', from: { clientId: 'p1', name: 'Nam' }, ts: 1 })); await a.ev(() => onEnv({ id: 'e1', type: 'text', text: 'lặp', from: { clientId: 'p1', name: 'Nam' } }));
  assert.equal(await page.locator('#msgs .ms').count(), 1, 'tin phát lại không bị nhân đôi'); assert.equal(await page.locator('#msgs img').count(), 0);
  await a.ev(() => { chat(false); onEnv({ id: 'e2', type: 'alert', text: 'Lặp lại', from: { clientId: 'p1', name: 'Nam' } }); }); assert.equal(await page.textContent('#bell b'), '1');
  await a.ev(() => { roomBox(); }); await page.tap('[data-act=newpw]'); await page.locator('#box .bt .pri').tap(); await page.waitForFunction(() => bandS.cfg.room.password !== 'k3k3k3' && document.querySelector('#box .room'), null, { timeout: 3000 });
  const cfgs = (await a.sent('net')).filter((m) => /admin\/config/.test(m.url)), pw = await a.ev(() => bandS.cfg.room.password); assert.equal(JSON.parse(cfgs.at(-1).body).password, pw, 'mật khẩu mới được gửi lên phòng'); await a.ev(() => shut());
  await page.tap('#bell'); await a.ev(() => onSetlist({ id: 's1', name: 'Chủ nhật', from: { name: 'Lan' }, bg: 'moi.jpg', items: [{ id: 3, title: 'Biết ơn' }, { id: 99, title: 'Bài lạ' }] })); await a.shot('kenh-band');
  await page.tap('[data-b=load]'); await page.locator('#box .pop .bt button', { hasText: /Không lưu|Nạp/ }).first().tap(); assert.deepEqual(await a.titles(), ['Biết ơn', 'Bài lạ']); assert.equal(await a.ev(() => items[0].background.mediaName), 'moi.jpg');
  await a.close();
});

test('kho media trên cloud: đăng nhập, tải, tiến độ, token hết hạn, dừng; không mở Kênh Band', { skip }, async () => {
  const a = await open(), { page } = a, K = 'a'.repeat(64);
  await a.ev((k) => {
    const old = PFCHost.postMessage; window.logins = 0;
    PFCHost.postMessage = (s) => { old(s); const m = JSON.parse(s); if (m.op === 'net') setTimeout(() => say({ ev: 'net', id: m.id, status: 200, body: JSON.stringify(/login$/.test(m.url) ? { idToken: 'tok1', refreshToken: 'c', expiresIn: 3600, room: { code: 'ABC123', password: 'x' } } : /refresh$/.test(m.url) ? { idToken: 'tok2', expiresIn: 3600 } : { files: [{ name: 'nen.jpg', key: k, size: 5e6 }, { name: 'Moi 1.mp4', key: k, size: 30e6 }, { name: '../x.jpg', key: 'z', size: 1 }] }) }), 5); };
  }, K);
  await a.ev(() => settings('media')); await page.tap('[data-act=pack]'); await page.fill('#a-m', 'x@example.com'); await page.fill('#a-p', 'mat-khau'); await page.tap('.auth [data-ok]');
  await page.locator('#box .bt .pri', { hasText: 'Tải' }).waitFor(); assert.match(await page.textContent('#box'), /Còn 1 file, 30 MB/); await a.shot('tai-media'); await page.locator('#box .bt .pri').tap();
  await page.locator('#pk').waitFor(); const st = await a.sent('pack.start'); assert.equal(st.length, 1); assert.equal(st[0].token, 'tok1'); assert.deepEqual(st[0].files.map((f) => f.name), ['nen.jpg', 'Moi 1.mp4']);
  assert.equal((await a.sent('ws.open')).length, 0, 'chỉ tải media thì không giành vai trò điều khiển của laptop'); assert.equal(await a.ev(() => bandState), 'off');
  await a.say({ ev: 'pack', state: 'run', file: 2, files: 2, bytes: 20e6, total: 35e6 }); assert.match(await page.textContent('#pk'), /^File 2\/2 · 20 MB \/ 35 MB · 57%/); await page.waitForTimeout(500); await a.shot('dang-tai-media');
  const w = await a.ev(() => document.querySelector('.dlb i').offsetWidth / document.querySelector('.dlb').offsetWidth); assert.ok(Math.abs(w - 0.57) < 0.02, 'thanh tiến độ ' + w); await a.ev(() => shut()); assert.equal(await page.innerText('#dl'), '57%'); await a.shot('dang-tai-thu-nho'); await page.tap('#dl'); assert.equal(await page.locator('.dlb').getAttribute('aria-valuenow'), '57');
  await a.say({ ev: 'pack', state: 'auth' }); await page.waitForFunction(() => sent.filter((m) => m.op === 'pack.start').length === 2); assert.equal((await a.sent('pack.start'))[1].token, 'tok2');
  await page.tap('[data-act=packstop]'); assert.equal((await a.sent('pack.stop')).length, 1); await a.say({ ev: 'pack', state: 'stopped' }); assert.equal(await page.locator('#dl').isVisible(), false); assert.equal(await page.locator('[data-act=pack]').count(), 1);
  await a.close();
});

test('giống desktop: giữ nền đang chiếu, nút Live không nhảy mục, chạm đúp Media, phím rời', { skip }, async () => {
  const a = await open(), { page } = a, bg = async () => (await a.tv('content')).at(-1).background?.mediaName, sel = () => a.ev(() => items.findIndex((x) => x.scheduleId === sel)), key = (k) => page.keyboard.press(k);
  await a.ev(() => setItemBg(items[0], 'nen.jpg')); await a.ev(() => showNow()); assert.equal(await a.lastText(), 'Ngợi khen Chúa muôn đời\nLòng con hân hoan'); assert.equal(await sel(), 0, 'nút Live: Preview đứng yên'); assert.equal(await bg(), 'nen.jpg'); await a.shot('nut-live');
  await page.tap(a.row(2)); await a.ev(() => showNow()); assert.equal(await bg(), 'nen.jpg', 'bài không có nền riêng giữ nền đang chiếu');
  const p = await a.at(a.md(3)); await page.touchscreen.tap(p.x, p.y); await page.touchscreen.tap(p.x, p.y); assert.equal(await bg(), 'moi.jpg', 'chạm đúp Media đổi nền Live'); assert.equal(await page.locator('.pmenu').count(), 0);
  await a.ev(() => setItemBg(items[1], null)); assert.equal(await bg(), undefined, 'bỏ nền riêng của bài đang chiếu thì hết nền');
  await page.waitForTimeout(450); await page.touchscreen.tap(p.x, p.y); assert.equal(await page.locator('.pmenu').count(), 1, 'chạm một lần vẫn mở menu'); await key('Escape'); assert.equal(await page.locator('.pmenu').count(), 0); assert.equal(await a.lastText(), 'Đời con đã mất', 'Esc đóng menu trước, chưa Clear');
  await page.tap(a.row(1)); await key('Control+Enter'); await key('Space'); assert.equal(await a.lastText(), 'Ha-lê-lu-gia'); await key('PageUp'); assert.match(await a.lastText(), /^Ngợi khen/);
  await key('Escape'); assert.equal(await a.lastText(), ''); await key('Escape'); assert.equal(await a.lastText(), '', 'Esc lần hai không bật chữ lại'); await key('Control+h'); assert.match(await a.lastText(), /^Ngợi khen/);
  await key('Control+Shift+Enter'); assert.equal(await sel(), 1); await key('Delete'); assert.equal((await a.titles()).length, 4); await key('Control+z'); assert.equal((await a.titles()).length, 5);
  await key('Control+l'); assert.equal((await a.sent('tv.on')).at(-1).on, false); await key('Control+f'); assert.equal(await page.locator('#add.open').count(), 1); await page.tap('#q'); await page.keyboard.type('a b'); assert.equal(await page.inputValue('#q'), 'a b'); await key('Escape'); await key('Escape'); assert.equal(await page.locator('#add.open').count(), 0);
  await a.close();
});

test('giống desktop: tìm Jesus ra Giê-xu, số bài, chạm đúp thêm bài; Style giữ đơn giản; mẫu; YouTube tua và chỉ tiếng', { skip }, async () => {
  const a = await open({ store: { songs: [...SONGS, { id: 4, type: 'song', title: 'Vua Giê-xu', lyrics: 'Giê-xu là Vua' }] } }), { page } = a, q = async (t) => { await page.fill('#q', t); return page.$$eval('#res .r b', (l) => l.map((x) => x.textContent)); };
  await page.tap('#b-add'); assert.deepEqual(await page.$$eval('#res .r b', (l) => l.map((x) => x.textContent)), ['01 - Biết ơn', '02 - Đời con', '03 - Ngợi khen Chúa', '04 - Vua Giê-xu']);
  assert.deepEqual(await q('jesus'), ['04 - Vua Giê-xu']); assert.deepEqual(await q('03'), ['03 - Ngợi khen Chúa']); assert.equal((await q('ha le lu')).length, 1); assert.match(await page.textContent('#res small'), /Ha-lê-lu-gia/); await a.shot('tim-bai');
  await page.locator('#q').blur(); await page.waitForTimeout(400); const r = await a.at('#res .r .m'); await page.touchscreen.tap(r.x, r.y); await page.touchscreen.tap(r.x, r.y); assert.equal((await a.titles()).at(-1), 'Ngợi khen Chúa'); assert.equal((await a.titles()).length, 6); await a.ev(() => closeAdd());
  // bài từ desktop có sẵn lề và khung: đổi cỡ chữ trong Style không làm mất
  await a.ev(() => { items[0].style = cleanStyle({ textMargin: { top: 30 }, boxStyle: { enabled: true, backgroundOpacity: 0.6 } }, opt.style || BASE_STYLE); });
  await page.tap('#sty'); assert.deepEqual(await a.ev(() => [...document.querySelectorAll('.sty .op .rw>div:first-child')].map((e) => e.textContent)), ['Cỡ chữ', 'Kiểu chữ', 'Màu chữ', 'Viền chữ', 'Màu viền', 'Căn ngang', 'Căn dọc'], 'Style giữ đơn giản'); await a.shot('style-khung'); await page.tap('.sty [data-tg=i]'); await page.tap('[data-one]'); assert.equal(await a.ev(() => items[0].style.fontStyle), 'italic');
  assert.deepEqual(await a.ev(() => [items[0].style.textMargin.top, items[0].style.boxStyle.enabled, items[0].style.boxStyle.backgroundOpacity]), [30, true, 0.6]); await a.ev(() => showNow()); assert.equal((await a.tv('content')).at(-1).style.boxStyle.backgroundOpacity, 0.6);
  await a.ev(() => { TEMPLATES = [{ id: 't', name: 'Mẫu 1', scope: 'both', style: items[0].style }]; settings('chu'); }); await a.shot('mau'); await page.locator('[data-act="tmenu:0"]').tap(); await page.tap('.pmenu >> text=Nhân đôi'); await page.locator('[data-act="tmenu:1"]').waitFor(); assert.equal(await a.ev(() => TEMPLATES[1].name), 'Mẫu 1 (2)'); await a.ev(() => shut());
  await page.tap(a.row(3)); await a.ev(() => { document.querySelector('#p-body iframe')._t = 42.6; }); await page.tap('#go'); const yt = () => a.tv('youtube'); assert.deepEqual((await yt()).find((x) => x.action === 'load'), { action: 'load', id: 'dQw4w9WgXcQ', start: 42 }, 'phát từ chỗ đang xem thử');
  await a.say({ ev: 'yt', state: { state: 1, cur: 50, dur: 200, err: 0 } }); await page.tap('[data-pl=fwd]'); assert.deepEqual((await yt()).at(-1), { action: 'seek', sec: 60 }); await page.tap('[data-pl=mute]'); assert.equal((await yt()).at(-1).action, 'mute'); await a.shot('youtube-live'); await page.tap('[data-pl=mute]'); assert.equal((await yt()).at(-1).action, 'unmute');
  await page.tap('#l-body [data-ym=audio]'); assert.equal((await yt()).at(-1).action, 'stop'); assert.match(await page.locator('#l-body iframe').getAttribute('src'), /start=60/, 'đổi sang chỉ tiếng thì phát tiếp đúng chỗ'); assert.equal(await a.lastText(), '♪ Video YouTube'); await a.shot('youtube-tieng');
  await a.close();
});

/* Mở lần lượt từng hộp, báo mọi chữ sai ngôn ngữ (trừ nội dung người dùng có data-no-i18n và tên sản phẩm). */
const KEEP = /^(Cam.*|ON AIR|Schedule|SCHEDULE|Preview|PREVIEW( OUTPUT)?|LIVE|MIRROR LIVE|Live|MEDIA|Media|Slide|Text|YTB|Style|Go Live|Screen Live|OBS|Clear|YouTube|Video|TV: HDMI|Font|Email|Xem|Xong|Chung|\d+ slide|\d+ file|Link YouTube|https:.*|Ctrl\+Enter|Tab|Video YouTube|(?:Ctrl.*))$/;
const STEPS = [
  ...[0, 2, 3, 4].map((i) => `popMenu&&popMenu();sel=items[${i}].scheduleId;ps=0;goLive(cur(),0);setMode('p',${i % 2 ? "'slide'" : "'text'"});itemMenu(items[${i}],document.querySelectorAll('#list [data-more]')[${i}])`),
  `popMenu();document.querySelector('#b-add').click()`, `document.querySelector('[data-t=bible]').click()`, `closeAdd();sel=items[0].scheduleId;all();document.querySelector('#sty').click()`,
  ...['chung', 'giaodien', 'hienthi', 'chu', 'media', 'phimtat', 'dulieu', 'gioithieu'].map((t) => `settings('${t}')`), 'replaceBox()', `pack={on:true,text:'57%',pct:57};settings('media')`, `pack={on:false,text:''};packShow();opt.song=withShort(opt.song,{...shortOf(opt.song),bx:true});settings('chu')`, `TEMPLATES=[{id:'a',name:'M1',style:opt.song}];settings('chu');ACTS.tmenu(0,document.querySelector('#gear'))`, `popMenu();sel=items[2].scheduleId;goLive(cur(),0);sel=items[3].scheduleId;all()`, `loginBox(()=>{})`,
  ...[0, 1, 2, 3, 4, 5].map((i) => `shut();dclose();document.querySelectorAll('#menus button')[${i}].click()`), `dclose();document.querySelector('#yt').click()`, `shut();setMtab('ytb');say({ev:'ytb',items:[{id:'dQw4w9WgXcQ',title:'C',size:5e7}],job:{id:'aaaaaaaaaaa',title:'C',stage:'video',percent:40}})`, `ytMenu('dQw4w9WgXcQ',document.querySelector('#strip .md'))`, `popMenu();ask('x','x','Xóa',()=>{});say({ev:'ytb',items:[],job:null});shut()`, `say({ev:'ytb',items:[],job:{id:'aaaaaaaaaaa',title:'C',stage:'tool',percent:0}});sel=items[2].scheduleId;live=null;all()`, `say({ev:'ytb',items:[],job:null});ytGet('aaaaaaaaaaa','C')`, 'shut();setMtab(`media`);chat(true)', 'loginBox()', 'forgotBox()', 'newPwBox()',
  `bandS={session:{refreshToken:'x'},cfg:{room:{code:'A',name:'',password:'b'}}};bandState='on';roomBox()`, `shut();feed=[{k:'alert',who:'N',t:'x',ts:1},{k:'alert',who:'N',t:'x',ts:1,ack:1},{k:'set',who:'L',sl:{id:'s',name:'C',from:{name:'L'},items:[{title:'a',id:1}]},ts:1,st:'',open:true}];rChat()`, 'repliesBox()',
  `shut();ACTS;box('<div class="pop imgs"><div class="gridi"></div><button data-gd></button></div>');gal=[{id:'1',name:'x'}];rGal()`, 'gal=null;delGal([1,2])', 'shut();chat(false);setBox(items[4])', 'shut();editItem(items[0])', ...['.se-eye', '[data-seg-tab=bg]', '[data-seg-tab=anim]', '#se-help-btn', '#text-color-btn'].map((q) => `edF.contentDocument.querySelector('${q}').click()`)
];
test('YTB: tải về máy, tiến độ, dừng, chiếu bằng file trong máy, Clear ẩn được, xóa', { skip }, async () => {
  const a = await open(), { page } = a, ID = 'dQw4w9WgXcQ', job = (stage, percent) => ({ id: ID, title: 'Video YouTube', stage, percent }), it = { id: ID, title: 'Tên video', size: 52428800 }, yt = () => a.tv('youtube');
  await page.tap(a.row(3)); await page.tap('.yts button'); assert.match(await page.textContent('#box'), /được phép sử dụng/); await page.tap('#box [data-ok]'); await page.waitForTimeout(30);
  assert.deepEqual((await a.sent('ytb.get')).map((m) => [m.id, m.title]), [[ID, 'Video YouTube']]);
  await a.say({ ev: 'ytb', items: [], job: job('video', 40) }); assert.match(await page.textContent('.yts'), /Đang tải 40%/); assert.match(await page.textContent('#m-note'), /40%/); assert.equal(await page.locator('#p-body iframe').count(), 1, 'đang tải thì xem thử không bị nạp lại');
  await page.tap('[data-mt=ytb]'); assert.match(await page.textContent('#strip .yj'), /40%/); await a.shot('ytb-dang-tai'); await page.tap('#strip .yj'); await page.tap('.pmenu .mi'); assert.equal((await a.sent('ytb.stop')).length, 1);
  await a.say({ ev: 'ytb', items: [], job: null, state: 'error', error: 'HTTP Error 403' }); assert.match(await page.textContent('#box'), /403/); await page.tap('#box [data-c]');
  await a.say({ ev: 'ytb', items: [it], job: null, state: 'done' }); assert.equal(await page.locator('#p-body iframe').count(), 0); assert.match(await page.locator('#p-body video').getAttribute('src'), /\/yt\/dQw4w9WgXcQ\.mp4$/); assert.match(await page.textContent('.yts'), /Đã tải/); await a.shot('ytb-da-tai');
  await page.tap('#go'); const load = (await yt()).find((m) => m.action === 'load'); assert.deepEqual([load.file, load.plain, load.id], ['/yt/' + ID + '.mp4', true, undefined]); await page.tap('#clr'); assert.equal((await yt()).at(-1).action, 'hide'); await page.tap('#clr'); assert.equal((await yt()).at(-1).action, 'show');
  await page.tap('#strip .md'); await page.tap('.pmenu .mi >> nth=1'); assert.match(await page.textContent('#toast'), /đang chiếu/); await a.ev(() => stopLive());
  const n = (await a.titles()).length; await a.drag(await a.at('#strip .md'), await a.at(a.row(1), 0.4, 0.2)); assert.equal((await a.titles())[0], 'Tên video', 'kéo vào Schedule'); await page.waitForTimeout(400); await page.tap('#strip .md'); await page.tap('.pmenu .mi >> nth=0'); assert.equal((await a.titles()).length, n + 2);
  await page.tap('#strip .md'); await page.tap('.pmenu .mi >> nth=1'); await page.tap('#box [data-ok]'); await page.waitForTimeout(30); assert.equal((await a.sent('ytb.remove'))[0].id, ID); await a.say({ ev: 'ytb', items: [], job: null }); assert.match(await page.textContent('#strip'), /Chưa có video/);
  await page.tap('#yt'); await page.fill('#f1', 'https://youtu.be/abcdefghijk'); await page.tap('#yt-dl'); await a.ev(() => { const m = window.sent.findLast((x) => x.op === 'net'); say({ ev: 'net', id: m.id, status: 200, body: '{"title":"Mới"}' }); }); await page.waitForTimeout(30); assert.deepEqual((await a.sent('ytb.get')).slice(1).map((m) => [m.id, m.title]), [['abcdefghijk', 'Mới']]);
  await page.tap('[data-mt=media]'); assert.equal(await page.locator('#strip .md').count(), 4); await a.close();
});
test('monitor ở dạng Text thu theo tỉ lệ khung trên mọi cỡ màn', { skip }, async () => {
  for (const [n, width, height] of [['dien-thoai', 800, 360], ['tablet', 1280, 800], ['tablet-nho', 1024, 600], ['tablet-4-3', 1024, 768], ['tablet-lon', 1600, 1000]]) {
    const size = { width, height }, a = await open({ viewport: size, ctx: height < 540 ? { screen: size, isMobile: true, deviceScaleFactor: 2.5 } : {} });
    for (const s of ['p', 'l']) await a.page.tap(`[data-seg=${s}] [data-m=text]`); await a.page.tap(a.row(1)); await a.page.tap('#go'); await a.page.waitForTimeout(150); await a.shot('monitor-' + n);
    for (const p of ['prev', 'live']) {
      const [pane, w, h, ft, inner] = await a.ev((q) => { const e = document.querySelector('#' + q), c = e.querySelector('.ft .cv'); return [e.clientHeight, c.offsetWidth, c.offsetHeight, e.querySelector('.ft').offsetHeight, c.querySelector('.in').getBoundingClientRect().width]; }, p);
      assert.ok(Math.abs(h / pane - 0.16) < 0.01 && Math.abs(w / h - 16 / 9) < 0.05 && Math.abs(inner - w) < 2 && ft < pane * 0.22, `${n} ${p}: khung ${pane}, monitor ${w}x${h}, chân ${ft}, hình ${inner}`);
    }
    await a.close();
  }
});
test('điện thoại 800x360: cả trang thu nhỏ theo tỉ lệ, không hộp nào tràn ra ngoài', { skip }, async () => {
  const size = { width: 800, height: 360 }, a = await open({ viewport: size, ctx: { screen: size, isMobile: true, deviceScaleFactor: 2.5 } }), out = [];
  const [w, h, sch, live, med] = await a.ev(() => [innerWidth, innerHeight, ...['#sch', '#live', '#media'].map((q) => document.querySelector(q).getBoundingClientRect().toJSON())]);
  assert.ok(Math.abs(w - 1200) < 3 && Math.abs(h - 540) < 3, `trang ${w}x${h}`); assert.ok(live.right <= w && med.bottom <= h && sch.height > 200, 'các khung nằm trọn trong màn');
  await a.shot('dt-chinh'); let n = 0;
  await a.ev(() => { goLive(items[2], 0); say({ ev: 'yt', state: { state: 1, cur: 50, dur: 200, err: 0 } }); }); assert.ok(await a.ev(() => { const B = document.querySelector('#l-body'); return B.scrollHeight <= B.clientHeight + 1; }), 'nút điều khiển video không bị khuất'); await a.shot('dt-video');
  assert.equal(await a.ev(() => new Set([...document.querySelectorAll('.sk>*')].map((e) => { const b = e.getBoundingClientRect(); return Math.round((b.top + b.bottom) / 2 / 4); })).size), 1, 'nút và thanh tua cùng một hàng');
  for (const s of STEPS) {
    await a.page.evaluate(s); await a.page.waitForTimeout(s.includes('editItem') ? 1500 : 60);
    const bad = await a.ev(() => [...document.querySelectorAll('#box.open>*,#add.open .pop,#chat.open,.pmenu,.szl,#dd')].filter((e) => e.checkVisibility()).map((e) => [e.className || e.id, e.getBoundingClientRect()]).filter(([, b]) => b.left < -1 || b.top < -1 || b.right > innerWidth + 1 || b.bottom > innerHeight + 1).map(([c, b]) => `${c} ${Math.round(b.top)}-${Math.round(b.bottom)}`));
    if (bad.length) out.push(s.slice(0, 40) + ': ' + bad); await a.shot('dt-' + n++);
  }
  assert.deepEqual(out, []); await a.close();
});
for (const [width, height] of [[962, 601], [1024, 768], [1280, 800], [1600, 1000]]) test(`máy tính bảng ${width}x${height}: các khung vừa màn, không hộp nào tràn, chữ trên nút không bị cắt`, { skip }, async () => {
  const a = await open({ viewport: { width, height } }), out = [];
  const check = async (s) => { const bad = await a.ev(() => [
    ...[...document.querySelectorAll('.pane,#media,#box.open>*,#add.open .pop,#chat.open,.pmenu,.szl,#dd')].filter((e) => e.checkVisibility()).filter((e) => { const b = e.getBoundingClientRect(); return b.left < -1 || b.top < -1 || b.right > innerWidth + 1 || b.bottom > innerHeight + 1; }).map((e) => 'tràn màn: ' + (e.id || e.className)),
    ...[...document.querySelectorAll('.pane button,.pane input,.pane output,.pane .ft *,.pop button,.pop input,.pop select')].filter((e) => { if (!e.checkVisibility()) return false; const b = e.getBoundingClientRect(), p = e.closest('.pane,.pop').getBoundingClientRect(); return b.width > 0 && (b.left < p.left - 1 || b.right > p.right + 1); }).map((e) => 'khuất mép: ' + (e.id || e.className) + ' ' + e.textContent.trim().slice(0, 30)),
    ...[...document.querySelectorAll('.hd button,.pop button')].filter((e) => { if (!e.checkVisibility() || !e.textContent.trim()) return false; const g = document.createRange(); g.selectNodeContents(e); const t = g.getBoundingClientRect(), b = e.getBoundingClientRect(); return t.width > b.width + 1; }).map((e) => 'chữ tràn nút: ' + (e.id || e.className) + ' ' + e.textContent.trim().slice(0, 30))]); if (bad.length) out.push(s.slice(0, 50) + ': ' + bad); };
  await a.page.tap(a.row(1)); await a.page.tap('#go'); await check('slide'); await a.shot(`tab-${width}`);
  await a.ev(() => { goLive(items[2], 0); say({ ev: 'yt', state: { state: 1, cur: 50, dur: 200, err: 0 } }); }); await check('video'); await a.shot(`tab-${width}-video`);
  for (const [n, s] of STEPS.entries()) { await a.page.evaluate(s); await a.page.waitForTimeout(s.includes('editItem') ? 1500 : 60); await check(s); await a.shot(`tab-${width}-${n}`); }
  assert.deepEqual(out, []); await a.close();
});
for (const lang of ['vi', 'en']) test('ngôn ngữ: mọi hộp chỉ có chữ ' + (lang === 'en' ? 'tiếng Anh' : 'tiếng Việt'), { skip }, async () => {
  const a = await open({ store: { opts: { lang } } }), bad = new Set();
  for (const s of ['', ...STEPS]) {
    await a.page.evaluate(s); await a.page.waitForTimeout(s.includes('editItem') ? 1500 : 60);
    for (const t of await a.ev((en) => {
      const VI = /[àáạảãâầấậẩẫăằắặẳẵèéẹẻẽêềếệểễìíịỉĩòóọỏõôồốộổỗơờớợởỡùúụủũưừứựửữỳýỵỷỹđ]/i, out = [], docs = [document], f = document.querySelector('#edf'); if (f && f.style.display !== 'none') docs.push(f.contentDocument);
      for (const d of docs) for (const e of d.querySelectorAll('body *')) {
        if (e.closest('[data-no-i18n],script,style,option,.lyrics-slide-content,.material-symbols-outlined,.ed-hide,.se-slide-text,.text-layer-box') || !e.checkVisibility()) continue;
        const L = [...e.childNodes].filter((n) => n.nodeType === 3).map((n) => n.nodeValue.trim()); for (const k of ['title', 'aria-label', 'placeholder']) L.push(e.getAttribute(k) || '');
        for (const t of L) if (en ? VI.test(t) : t && !VI.test(t) && /[A-Za-z]{3}/.test(t)) out.push(t);
      } return out;
    }, lang === 'en')) if (lang === 'en' ? !/^Verse, Chorus/.test(t) && !['Ngợi khen Chúa', 'Video máy', 'Bộ ảnh'].includes(t) : !KEEP.test(t)) bad.add(t);
  }
  assert.deepEqual([...bad], [], 'thêm vào mobile/www/en.js, src/i18n/en.js hoặc src/i18n/vi.js'); await a.close();
});
