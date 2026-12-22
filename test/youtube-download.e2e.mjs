// E2E (app Electron thật) — tải video YouTube bằng yt-dlp GIẢ (không cần mạng): nút Tải về, tab YTB, xem trước và chiếu
// bằng file trên máy, xoá. Video YouTube không được lọt vào Library. Bỏ qua trên Windows / máy không có ffmpeg.
//   node --test test/youtube-download.e2e.mjs
import { test, after } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { makeAppCopy, launchApp, instanceUserDataDir, removeInstanceUserData } from './_e2e-app.mjs';

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const instances = []; const copies = [];
after(() => {
  for (const c of copies) { try { c.cleanup(); } catch (e) { console.error('cleanup app copy:', e.message); } }
  for (const id of instances) { try { removeInstanceUserData(id); } catch (e) { console.error('cleanup userData:', e.message); } }
});
const ID = 'dQw4w9WgXcQ';
const skip = process.platform === 'win32' || spawnSync('ffmpeg', ['-version']).status !== 0;

test('tải, xem trước, chiếu từ file trên máy rồi xoá', { skip }, async () => {
  const id = 'e2e-ytdl-' + Math.random().toString(36).slice(2, 8); instances.push(id);
  const ud = instanceUserDataDir(id); const tools = path.join(ud, 'tools'); fs.mkdirSync(tools, { recursive: true });
  const sample = path.join(ud, 'sample.mp4'); const argsLog = path.join(ud, 'args.txt');
  assert.equal(spawnSync('ffmpeg', ['-loglevel', 'error', '-y', '-f', 'lavfi', '-i', 'testsrc=size=320x180:rate=15:duration=30', '-f', 'lavfi', '-i', 'sine=frequency=440:duration=30', '-c:v', 'libx264', '-pix_fmt', 'yuv420p', '-c:a', 'aac', '-shortest', '-movflags', '+faststart', sample]).status, 0);
  // yt-dlp giả: ghi lại đối số, in tiến độ, chép video mẫu ra đúng chỗ
  fs.writeFileSync(path.join(tools, 'yt-dlp'), `#!/bin/bash
printf '%s\\n' "$ELECTRON_RUN_AS_NODE" "$@" > '${argsLog}'
out=''; prev=''
for a in "$@"; do [ "$prev" = '-o' ] && out="$a"; prev="$a"; done
dir=$(dirname "$out"); vid="\${prev##*v=}"
echo 'PFC 50%'; sleep 1; cp '${sample}' "$dir/$vid.mp4"; echo 'PFC 100%'
`, { mode: 0o755 });
  for (const f of ['ffmpeg', 'ffprobe', 'node']) fs.writeFileSync(path.join(tools, f), '', { mode: 0o755 });

  const copy = makeAppCopy(); copies.push(copy);
  const app = await launchApp({ appDir: copy.dir, instanceId: id });
  try {
    const before = await app.ev('songLibrary.length');
    await app.ev(`schedule.push({ id: null, scheduleId: 1, type: 'youtube', ytId: '${ID}', ytMode: 'video', title: 'Video thử', lyrics: '', isMediaOnly: true, background: null }); renderSchedule(); selectScheduleItem(0);`);
    await sleep(500);
    assert.equal(await app.ev(`document.getElementById('ytp-download-label').textContent`), 'Tải về máy');
    // Chuột phải vào mục video trong Schedule không mở menu của Library (trước đây Edit → OK tạo "bài hát" rác)
    await app.ev(`document.querySelector('[data-schedule-item="0"]').dispatchEvent(new MouseEvent('contextmenu', { bubbles: true, cancelable: true }))`);
    await app.ev(`openSongEditor('Edit Song', schedule[0])`);
    await sleep(300);
    assert.ok(await app.ev(`document.getElementById('context-menu').classList.contains('hidden') && getComputedStyle(document.getElementById('song-editor-modal')).display === 'none'`), 'không mở menu / hộp sửa bài cho video');
    await app.ev(`document.getElementById('ytp-download').click()`);
    await sleep(500);
    assert.match(await app.ev(`document.getElementById('ytp-download-label').textContent`), /Đang tải video… \d+%/);
    await sleep(2500);
    assert.equal(await app.ev(`document.getElementById('ytp-download-label').textContent`), 'Đã tải về máy');

    const args = fs.readFileSync(argsLog, 'utf8').split('\n');
    assert.equal(args[0], '', 'không dựa vào ELECTRON_RUN_AS_NODE (bản đóng gói đã tắt)');
    assert.equal(args[args.indexOf('--js-runtimes') + 1], 'node:' + path.join(tools, 'node'), args.join(' '));
    assert.ok(args.includes('--ignore-config') && args.includes('https://www.youtube.com/watch?v=' + ID), args.join(' '));

    await app.ev(`document.getElementById('media-tab-ytb').click()`);
    await sleep(500);
    assert.equal(await app.ev(`document.querySelectorAll('#ytb-list .ytb-row').length`), 1);
    assert.equal(await app.ev(`document.querySelector('#ytb-list .ytb-name').textContent`), 'Video thử');

    await app.ev(`document.getElementById('ytp-play').click()`);
    await sleep(2000);
    const preview = await app.ev(`(() => { const v = document.querySelector('#ytp-frame-wrap video'); return v ? { t: v.currentTime, muted: v.muted, iframe: !!document.querySelector('#ytp-frame-wrap iframe') } : null; })()`);
    assert.ok(preview && preview.t > 0.3 && preview.muted && !preview.iframe, 'xem trước bằng file trên máy: ' + JSON.stringify(preview));

    await app.ev('(async () => { await toggleLiveWindow(); })()');
    await sleep(2500);
    await app.ev('startYoutubeLive(0, 5)');
    await sleep(2500);
    const live = await app.attach(/live\.html/);
    const state = () => live.ev(`(() => { const v = document.querySelector('#yt-layer video'); return v ? { t: v.currentTime, paused: v.paused, muted: v.muted, iframe: !!document.querySelector('#yt-layer iframe') } : null; })()`);
    const on = await state();
    assert.ok(on && on.t > 5.5 && !on.paused && !on.muted && !on.iframe, 'Live phát file trên máy từ giây 5: ' + JSON.stringify(on));
    assert.equal(await app.ev('ytLive.state'), 1, 'Screen Monitor nhận trạng thái đang phát');
    await app.ev(`document.getElementById('yt-toggle').click()`);
    await sleep(800);
    assert.equal((await state()).paused, true, 'nút tạm dừng điều khiển được');
    await app.ev(`document.getElementById('yt-seek').value = '20'; document.getElementById('yt-seek').dispatchEvent(new Event('change'))`);
    await sleep(800);
    assert.ok(Math.abs((await state()).t - 20) < 1, 'tua được');
    await app.ev('stopYoutube()');
    await sleep(800);
    assert.equal(await state(), null, 'dừng thì gỡ video khỏi Live');

    assert.equal(await app.ev('songLibrary.length'), before, 'video YouTube không lọt vào Library');
    const saved = JSON.parse(fs.existsSync(path.join(ud, 'songs.json')) ? fs.readFileSync(path.join(ud, 'songs.json'), 'utf8') : '[]');
    assert.ok(!saved.some((s) => s.type === 'youtube' || s.ytId), 'songs.json không có mục YouTube');

    await app.ev(`[...document.querySelectorAll('#ytb-list button')].find((b) => b.textContent === 'Xoá').click()`);
    await sleep(500);
    await app.ev(`[...document.querySelectorAll('.ws-dialog-ov button')].find((b) => b.textContent === 'Xoá').click()`);
    await sleep(1000);
    assert.equal(await app.ev(`document.querySelectorAll('#ytb-list .ytb-row').length`), 0);
    assert.ok(!fs.existsSync(path.join(ud, 'media', 'youtube', ID + '.mp4')));
    live.close();
    assert.deepEqual(app.exceptions, []);
  } finally {
    await app.close();
  }
});
