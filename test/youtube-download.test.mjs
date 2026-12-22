// Unit test: tải video YouTube (không cần mạng, không cần yt-dlp thật).
//   node --test test/youtube-download.test.mjs
import { test } from 'node:test';
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { createRequire } from 'node:module';

const Y = createRequire(import.meta.url)('../src/youtube-download.js');
const ID = 'dQw4w9WgXcQ';
const tmp = () => fs.mkdtempSync(path.join(os.tmpdir(), 'pfc-ytdl-'));

test('đối số yt-dlp: URL dựng từ ID, không đọc cấu hình máy, ID xấu bị từ chối', () => {
  const args = Y.buildArgs({ id: ID, outDir: '/a/100%/youtube', ffmpegDir: '/t', jsRuntime: '/app/electron' });
  assert.equal(args.at(-1), 'https://www.youtube.com/watch?v=' + ID);
  assert.equal(args.at(-2), '--');
  assert.ok(args.includes('--ignore-config') && args.includes('--no-playlist'));
  assert.equal(args[args.indexOf('--js-runtimes') + 1], 'node:/app/electron');
  assert.equal(args[args.indexOf('-o') + 1], path.join('/a/100%%/youtube', '%(id)s.%(ext)s'), '% trong đường dẫn phải được thoát');
  assert.ok(!Y.buildArgs({ id: ID, outDir: '/a' }).includes('--merge-output-format'), 'không có ffmpeg thì chỉ lấy một file mp4');
  for (const bad of ['--exec=x', '../../etc', 'https://evil', '']) assert.throws(() => Y.buildArgs({ id: bad, outDir: '/a' }));
});

test('tiến độ: chỉ đọc đúng dòng của mẫu', () => {
  assert.equal(Y.parseProgress('PFC  45.6%'), 45);
  assert.equal(Y.parseProgress('PFC 100%'), 100);
  assert.equal(Y.parseProgress('[download] 45% of 3MiB'), null);
});

function fakeFetch(files) {
  return async (url) => {
    const name = url.split('/').pop();
    const body = files[name];
    if (body === undefined) return { ok: false, status: 404 };
    return { ok: true, status: 200, headers: new Map(), text: async () => String(body), body: (async function* () { yield Buffer.from(body); })() };
  };
}

test('công cụ tải về chỉ được giữ khi khớp SHA-256', async () => {
  const dir = tmp();
  const good = 'nội dung công cụ';
  const sum = crypto.createHash('sha256').update(good).digest('hex');
  const dest = path.join(dir, 'tool');
  await Y.downloadVerified({ base: 'x/', sumsName: 'SUMS', asset: 'a.bin', dest, fetchImpl: fakeFetch({ SUMS: `${sum}  a.bin\n`, 'a.bin': good }) });
  assert.equal(fs.readFileSync(dest, 'utf8'), good);
  const bad = path.join(dir, 'bad');
  await assert.rejects(Y.downloadVerified({ base: 'x/', sumsName: 'SUMS', asset: 'a.bin', dest: bad, fetchImpl: fakeFetch({ SUMS: `${sum}  a.bin\n`, 'a.bin': 'bị sửa' }) }), /không khớp/);
  assert.ok(!fs.existsSync(bad) && !fs.existsSync(bad + '.part'));
  await assert.rejects(Y.downloadVerified({ base: 'x/', sumsName: 'SUMS', asset: 'b.bin', dest: bad, fetchImpl: fakeFetch({ SUMS: `${sum}  a.bin\n` }) }), /mã kiểm tra/);
  fs.rmSync(dir, { recursive: true, force: true });
});

test('chạy tiến trình: báo tiến độ, lấy dòng ERROR, huỷ được', async () => {
  const seen = [];
  await Y.runDownload({ command: process.execPath, args: ['-e', 'console.log("PFC 10%"); console.log("PFC 100%")'], onProgress: (n) => seen.push(n) }).promise;
  assert.deepEqual(seen, [10, 100]);
  await assert.rejects(Y.runDownload({ command: process.execPath, args: ['-e', 'console.error("ERROR: Video unavailable"); process.exit(1)'] }).promise, /^Error: Video unavailable$/);
  const run = Y.runDownload({ command: process.execPath, args: ['-e', 'setInterval(() => {}, 1000)'] });
  setTimeout(run.cancel, 300);
  await assert.rejects(run.promise, (e) => e.cancelled === true);
});

test('danh sách đã tải: tên từ index, bỏ file dở, xoá cả file tạm', () => {
  const dir = path.join(tmp(), 'youtube');
  assert.deepEqual(Y.listDownloads(dir), []);
  Y.saveTitle(dir, ID, 'Bài\u0000 thử');
  assert.deepEqual(Y.listDownloads(dir), [], 'chưa có mp4');
  fs.writeFileSync(path.join(dir, ID + '.mp4'), 'x');
  fs.writeFileSync(path.join(dir, ID + '.f137.mp4.part'), 'x');
  fs.writeFileSync(path.join(dir, 'aaaaaaaaaaa.mp4'), '');   // rỗng = tải hỏng
  fs.writeFileSync(path.join(dir, 'khac.mp4'), 'x');
  const list = Y.listDownloads(dir);
  assert.deepEqual(list.map((x) => [x.id, x.title]), [[ID, 'Bài  thử']]);
  assert.equal(Y.downloadedFile(dir, '../' + ID), null);
  assert.equal(Y.removeDownload(dir, ID), true);
  assert.deepEqual(fs.readdirSync(dir).filter((n) => n.startsWith(ID)), []);
  assert.deepEqual(Y.listDownloads(dir), []);
  fs.rmSync(path.dirname(dir), { recursive: true, force: true });
});

test('Node.js riêng cho yt-dlp: đúng gói theo hệ điều hành, đối chiếu SHA-256', async () => {
  assert.equal(Y.nodeAsset('win32', 'x64'), 'win-x64/node.exe');
  assert.ok(Y.nodeAsset('darwin', 'arm64').test('node-v24.1.0-darwin-arm64.tar.gz'));
  assert.ok(!Y.nodeAsset('linux', 'x64').test('node-v24.1.0-linux-x64.tar.xz'));
  const dir = tmp();
  const exe = 'node giả';
  const sum = crypto.createHash('sha256').update(exe).digest('hex');
  const seen = [];
  const fetchImpl = fakeFetch({ 'SHASUMS256.txt': `${sum}  win-x64/node.exe\n`, 'node.exe': exe });
  await Y.installNode({ toolsDir: dir, platform: 'win32', arch: 'x64', fetchImpl: (url) => { seen.push(url); return fetchImpl(url); } });
  assert.equal(fs.readFileSync(path.join(dir, 'node.exe'), 'utf8'), exe);
  assert.ok(seen.every((u) => u.startsWith('https://nodejs.org/dist/')), seen.join());
  fs.writeFileSync(path.join(dir, 'yt-dlp.exe'), 'x'); fs.writeFileSync(path.join(dir, 'ffmpeg.exe'), 'x'); fs.writeFileSync(path.join(dir, 'ffprobe.exe'), 'x');
  assert.equal(Y.toolsReady(dir, 'win32'), true);
  fs.rmSync(path.join(dir, 'node.exe'));
  assert.equal(Y.toolsReady(dir, 'win32'), false, 'thiếu Node thì phải tải thêm');
  fs.rmSync(dir, { recursive: true, force: true });
});
