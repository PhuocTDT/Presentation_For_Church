// E2E (app Electron thật) — thả file ảnh/video vào Schedule, chiếu, Clear, phát/dừng/tua/âm lượng, lưu rồi đọc lại lịch.
// Cần ffmpeg để tạo file mẫu (bỏ qua nếu không có).
//   node --test test/schedule-media.e2e.mjs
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
const skip = spawnSync('ffmpeg', ['-version']).status !== 0;

test('ảnh và video trong Schedule', { skip }, async () => {
  const id = 'e2e-media-' + Math.random().toString(36).slice(2, 8); instances.push(id);
  const ud = instanceUserDataDir(id); const src = path.join(ud, 'from-outside'); fs.mkdirSync(src, { recursive: true });
  const ff = (args) => assert.equal(spawnSync('ffmpeg', ['-loglevel', 'error', '-y', ...args]).status, 0);
  ff(['-f', 'lavfi', '-i', 'color=c=red:size=400x600', '-frames:v', '1', path.join(src, 'poster.png')]);
  ff(['-f', 'lavfi', '-i', 'color=c=blue:size=640x360', '-frames:v', '1', path.join(src, 'notice.jpg')]);
  ff(['-f', 'lavfi', '-i', 'testsrc=size=320x180:rate=15:duration=30', '-f', 'lavfi', '-i', 'sine=frequency=440:duration=30', '-c:v', 'libx264', '-pix_fmt', 'yuv420p', '-c:a', 'aac', '-shortest', '-movflags', '+faststart', path.join(src, 'clip.mp4')]);
  fs.writeFileSync(path.join(src, 'note.txt'), 'không phải media');

  const copy = makeAppCopy(); copies.push(copy);
  const app = await launchApp({ appDir: copy.dir, instanceId: id });
  try {
    await app.ev(`schedule.push({ id: null, scheduleId: 1, type: 'song', title: 'Bài hát', lyrics: 'Dòng một\\n\\nDòng hai', style: {} }); renderSchedule();`);
    // Thả file THẬT từ ngoài vào khoảng trống của Schedule (đúng đường File → preload → main)
    const box = await app.ev(`(() => { const r = document.getElementById('schedule-container').getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.bottom - 8 }; })()`);
    const data = { items: [], files: ['poster.png', 'notice.jpg', 'clip.mp4', 'note.txt'].map((f) => path.join(src, f)), dragOperationsMask: 1 };
    for (const type of ['dragEnter', 'dragOver', 'drop']) await app.raw('Input.dispatchDragEvent', { type, x: box.x, y: box.y, data });
    await sleep(2500);
    assert.deepEqual(await app.ev(`schedule.map(s => [s.type, s.files || null])`), [['song', null], ['image', ['poster.png', 'notice.jpg']], ['video', ['clip.mp4']]]);
    assert.ok(fs.existsSync(path.join(ud, 'media', 'poster.png')) && !fs.existsSync(path.join(ud, 'media', 'note.txt')), 'chỉ chép media vào thư mục media');

    await app.ev('(async () => { await toggleLiveWindow(); })()'); await sleep(2500);
    const live = await app.attach(/live\.html/);
    const layer = () => live.ev(`(() => { const l = document.getElementById('media-layer'), i = document.getElementById('media-layer-img'); return l.classList.contains('hidden') ? null : { name: decodeURIComponent(i.src.split('/').pop()), w: i.naturalWidth, fit: getComputedStyle(i).objectFit }; })()`);

    // Ảnh: GO LIVE, mũi tên chuyển ảnh, Clear ẩn ảnh rồi hiện lại, sang bài hát thì gỡ
    await app.ev('selectScheduleItem(1)'); await sleep(500);
    assert.equal(await app.ev(`document.querySelectorAll('#preview-slides-container img.slide-media-thumb').length`), 2);
    assert.ok(await app.ev(`!!document.querySelector('#preview-virtual-canvas .media-content-layer img')`), 'Preview Output hiện ảnh');
    await app.ev('goLiveFromSlide(0)'); await sleep(800);
    assert.deepEqual(await layer(), { name: 'poster.png', w: 400, fit: 'contain' });
    await app.ev('goLiveSlide(1)'); await sleep(800);
    assert.equal((await layer()).name, 'notice.jpg');
    await app.ev('clearLive()'); await sleep(500);
    assert.equal(await layer(), null, 'Clear: chỉ còn nền');
    assert.ok(await app.ev(`!document.querySelector('#media-monitor-virtual-canvas .media-content-layer')`));
    await app.ev('goLiveSlide(0)'); await sleep(500);
    assert.equal(await layer(), null, 'đang Clear thì đổi ảnh vẫn không hiện');
    await app.ev('clearLive()'); await sleep(800);
    assert.equal((await layer()).name, 'poster.png');
    await app.ev('selectScheduleItem(0)'); await sleep(300);
    await app.ev('goLiveFromPreview()'); await sleep(800);
    assert.equal(await layer(), null, 'sang bài hát thì gỡ ảnh');
    assert.equal(await live.ev(`document.getElementById('lyrics-text').textContent`), 'Dòng một');

    // Video: GO LIVE như bài hát, phát có tiếng, tạm dừng giữ hình, tua, âm lượng, Clear, chuyển mục thì tắt
    const video = () => live.ev(`(() => { const v = document.querySelector('#yt-layer video'); return v ? { t: v.currentTime, paused: v.paused, muted: v.muted, vol: Math.round(v.volume * 100), shown: !document.getElementById('yt-layer').classList.contains('hidden'), curtain: !!document.getElementById('yt-curtain') } : null; })()`);
    await app.ev('selectScheduleItem(2)'); await sleep(800);
    assert.ok(await app.ev(`document.getElementById('screen-monitor-panel').classList.contains('yt-file') && getComputedStyle(document.querySelector('#ytp-bar .yt-seg')).display === 'none'`), 'xem trước ở Screen Monitor, ẩn nút riêng của YouTube');
    await app.ev('goLiveFromPreview()'); await sleep(2000);
    let v = await video();
    assert.ok(v && v.shown && !v.paused && !v.muted && v.t > 0.5 && !v.curtain, 'video phát: ' + JSON.stringify(v));
    assert.equal(await app.ev('ytLive.mode + ":" + ytLive.state'), 'file:1');
    assert.ok(await app.ev(`getComputedStyle(document.getElementById('yt-mode')).display === 'none'`));
    await app.ev(`document.getElementById('yt-toggle').click()`); await sleep(700);
    assert.ok((await video()).paused && (await video()).shown, 'tạm dừng giữ nguyên hình');
    await app.ev(`document.getElementById('yt-seek').value = '20'; document.getElementById('yt-seek').dispatchEvent(new Event('change'))`);
    await app.ev(`const s = document.getElementById('yt-vol'); s.value = '40'; s.dispatchEvent(new Event('input'))`);
    await sleep(700);
    v = await video();
    assert.ok(Math.abs(v.t - 20) < 1 && v.vol === 40, 'tua + âm lượng: ' + JSON.stringify(v));
    await app.ev(`document.getElementById('yt-toggle').click()`); await sleep(500);
    await app.ev('clearLive()'); await sleep(700);
    v = await video();
    assert.ok(!v.shown && v.paused, 'Clear: ẩn và tạm dừng');
    await app.ev('clearLive()'); await sleep(900);
    v = await video();
    assert.ok(v.shown && !v.paused && v.t >= 20, 'bỏ Clear: phát tiếp');
    await app.ev('selectScheduleItem(0)'); await sleep(300);
    await app.ev('goLiveFromPreview()'); await sleep(800);
    assert.equal(await video(), null, 'sang bài hát thì tắt video');
    assert.equal(await app.ev('ytLive'), null);

    // Lịch trình chỉ lưu tên file; đọc lại giữ nguyên, tên có đường dẫn bị bỏ
    const saved = await app.ev(`JSON.stringify(schedule)`);
    assert.ok(!saved.includes(ud.replace(/\\/g, '\\\\')), 'không lưu đường dẫn');
    assert.deepEqual(await app.ev(`normalizeScheduleList(JSON.parse(${JSON.stringify(saved)}).concat([{ type: 'video', files: ['../../x.mp4'], scheduleId: 9 }, { type: 'pptx', files: ['cu.pptx'], scheduleId: 10 }])).map(s => s.type)`), ['song', 'image', 'video']);
    live.close();
    assert.deepEqual(app.exceptions, []);
  } finally {
    await app.close();
  }
});
