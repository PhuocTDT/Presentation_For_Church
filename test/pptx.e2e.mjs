// E2E (app Electron thật, host PowerPoint GIẢ) — thêm file, GO LIVE, mũi tên = một lần bấm, nhảy slide, Clear,
// chuyển mục thì đóng, Esc ở cửa sổ chiếu, lưu lịch trình.
//   node --test test/pptx.e2e.mjs
import { test, after } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { makeAppCopy, launchApp, instanceUserDataDir, removeInstanceUserData } from './_e2e-app.mjs';

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const HERE = path.dirname(fileURLToPath(import.meta.url));
const instances = []; const copies = [];
after(() => {
  for (const c of copies) { try { c.cleanup(); } catch (e) { console.error('cleanup app copy:', e.message); } }
  for (const id of instances) { try { removeInstanceUserData(id); } catch (e) { console.error('cleanup userData:', e.message); } }
});

test('PowerPoint trong Schedule', async () => {
  const id = 'e2e-pptx-' + Math.random().toString(36).slice(2, 8); instances.push(id);
  const ud = instanceUserDataDir(id); const src = path.join(ud, 'from-outside'); fs.mkdirSync(src, { recursive: true });
  const deck = path.join(src, 'Bài giảng.pptx'); fs.writeFileSync(deck, 'giả');
  const log = path.join(ud, 'ppt-commands.log');
  process.env.PFC_PPT_FAKE_HOST = path.join(HERE, '_fake-ppt-host.cjs');
  process.env.PFC_PPT_FAKE_LOG = log;
  const cmds = () => (fs.existsSync(log) ? fs.readFileSync(log, 'utf8').trim().split('\n').map((l) => JSON.parse(l)) : []);
  const names = () => cmds().map((c) => c.cmd).filter((c) => c !== 'thumbs');

  const copy = makeAppCopy(); copies.push(copy);
  const app = await launchApp({ appDir: copy.dir, instanceId: id });
  try {
    await app.ev(`schedule.push({ id: null, scheduleId: 1, type: 'song', title: 'Bài hát', lyrics: 'Dòng một\\n\\nDòng hai', style: {} }); renderSchedule();`);
    app.pushDialog([deck]);
    await app.ev(`document.getElementById('btn-add-pptx').click()`); await sleep(1000);
    assert.deepEqual(await app.ev(`schedule.map(s => [s.type, s.files || null])`), [['song', null], ['pptx', ['Bài giảng.pptx']]]);
    assert.ok(fs.existsSync(path.join(ud, 'media', 'Bài giảng.pptx')), 'file được chép vào thư mục media');
    assert.equal(await app.ev(`mediaLibrary.filter(m => /pptx/.test(m.name)).length`), 0, 'không hiện trong thư viện Media');

    // chưa bật Screen Live → không mở gì
    await app.ev(`window.__alerts = []; window.alert = (m) => __alerts.push(m); selectScheduleItem(1)`);
    await sleep(800);
    // phần dưới thử chế độ giữ hiệu ứng (PowerPoint/WPS tự trình chiếu)
    await app.ev(`document.querySelector('.ppt-mode input').click()`); await sleep(300);
    assert.equal(await app.ev('schedule[1].anim'), true);
    // xem trước (chưa bật Screen Live): đủ từng slide dạng lưới, có hình
    const grid = (id) => app.ev(`[...document.querySelectorAll('#${id} .ppt-thumb')].map(c => [c.querySelector('.ppt-num').textContent, c.querySelector('.ppt-title').textContent, !!c.querySelector('img') && c.querySelector('img').naturalWidth > 0])`);
    assert.deepEqual(await grid('preview-slides-container'), [['1', 'Tựa đề', true], ['2', '<img src=x onerror=1>', true], ['3', 'Slide 3', true]]);
    assert.equal(cmds().filter((c) => c.cmd === 'thumbs').length, 1);
    assert.ok(await app.ev(`!!document.querySelector('#preview-virtual-canvas .media-content-layer img')`), 'khung xem trước hiện hình slide');
    await app.ev('goLiveFromPreview()'); await sleep(500);
    assert.match(await app.ev('__alerts.join()'), /bật Screen Live/);
    assert.deepEqual(names(), []);

    await app.ev('(async () => { await toggleLiveWindow(); })()'); await sleep(2500);
    const live = await app.attach(/live\.html/);
    await app.ev('selectScheduleItem(0)'); await app.ev('goLiveFromPreview()'); await sleep(800);
    await app.ev('selectScheduleItem(1)'); await sleep(300);
    await app.ev('goLiveFromPreview()'); await sleep(1500);
    const open = cmds().find((c) => c.cmd === 'open');
    assert.ok(open && open.slide === 1 && open.hidden === false && open.w > 0 && open.h > 0, JSON.stringify(cmds()));
    assert.ok(open.path.startsWith(path.join(ud, 'ppt-show')) && open.path.endsWith('.pptx') && fs.existsSync(open.path), 'chiếu từ bản sao tạm: ' + open.path);
    assert.equal(await live.ev(`document.getElementById('lyrics-text').textContent.trim()`), '', 'chữ bài trước được gỡ');
    const cards = () => app.ev(`[...document.querySelectorAll('#live-slides-container .ppt-thumb')].map(c => [c.querySelector('.ppt-num').textContent + (c.querySelector('.ppt-onair') ? ' ON AIR' : ''), c.querySelector('.ppt-title').textContent])`);
    assert.deepEqual(await cards(), [['1 ON AIR', 'Tựa đề'], ['2', '<img src=x onerror=1>'], ['3', 'Slide 3']]);
    const monitor = () => app.ev(`(document.querySelector('.ppt-counter') || {}).textContent || ''`);
    const monitorShot = () => app.ev(`(() => { const i = document.querySelector('#media-monitor-virtual-canvas .media-content-layer img'); return i ? i.src.split('/').pop() : ''; })()`);
    assert.equal(await monitor(), '1/3 · 0/2');
    assert.equal(await monitorShot(), 'slide-1.png');

    // ↓/↑/Space/PageDown và nút ◀ ▶ = next/prev của PowerPoint (từng lần bấm), bấm thẻ slide = nhảy; ←/→ vẫn là Preview
    const key = async (k) => { await app.ev(`document.activeElement && document.activeElement.blur(); window.dispatchEvent(new KeyboardEvent('keydown', { key: '${k}', bubbles: true }))`); await sleep(400); };
    await key('ArrowDown');
    assert.equal(await monitor(), '1/3 · 1/2');
    await key(' '); await key('PageDown');
    assert.equal((await cards())[1][0], '2 ON AIR');
    assert.equal(await monitorShot(), 'slide-2.png');
    await key('ArrowUp'); await key('PageUp');
    const sent = () => cmds().filter((c) => c.cmd === 'next' || c.cmd === 'prev').map((c) => c.cmd);
    assert.deepEqual(sent(), ['next', 'next', 'next', 'prev', 'prev']);
    await app.ev(`document.querySelector('[data-ppt="next"]').click()`); await sleep(400);
    await app.ev(`document.querySelector('[data-ppt="prev"]').click()`); await sleep(400);
    assert.deepEqual(sent().slice(-2), ['next', 'prev']);
    await app.ev(`[...document.querySelectorAll('#live-slides-container .ppt-thumb')].at(-1).click()`); await sleep(500);
    assert.equal((await cards())[2][0], '3 ON AIR');
    assert.deepEqual(cmds().filter((c) => c.cmd === 'goto').at(-1), { cmd: 'goto', slide: 3 });
    assert.equal(cmds().filter((c) => c.cmd === 'open').length, 1, 'nhảy slide không mở lại file');

    if (process.env.E2E_SHOTS) await app.screenshot(path.join(process.env.E2E_SHOTS, 'pptx-live.png'));

    // đang chiếu thì nút sửa không mở file
    await app.ev(`document.querySelector('[data-act="edit-ppt"]').click()`); await sleep(400);
    assert.match(await app.ev(`document.getElementById('live-notice').textContent`), /đang chiếu/);

    // Clear: ẩn, đổi slide vẫn ẩn; bỏ Clear: hiện lại
    const from = cmds().length;
    await app.ev('clearLive()'); await sleep(500);
    await key('ArrowUp');
    assert.deepEqual(cmds().slice(from).map((c) => c.cmd), ['hide', 'prev']);
    assert.equal(await monitorShot(), '', 'Clear: khung giám sát không còn hình slide');
    await app.ev('clearLive()'); await sleep(800);
    assert.equal(names().at(-1), 'show');

    // chuyển sang bài hát thì đóng trình chiếu và chiếu lời
    await app.ev('selectScheduleItem(0)'); await app.ev('goLiveFromPreview()'); await sleep(900);
    assert.equal(names().at(-1), 'close');
    assert.equal(await live.ev(`document.getElementById('lyrics-text').textContent`), 'Dòng một');
    assert.equal(await app.ev('pptLive'), null);
    assert.equal(await app.ev('currentSlides.length >= 1 && liveSlides[0].content'), 'Dòng một');

    // người dùng bấm Esc trên cửa sổ trình chiếu
    await app.ev('selectScheduleItem(1)'); await app.ev('goLiveFromSlide(0)'); await sleep(1500);
    assert.equal((await cards()).length, 3);
    fs.writeFileSync(log + '.esc', ''); await sleep(900);
    assert.deepEqual([await app.ev('pptLive'), (await cards()).length, await app.ev('currentLiveScheduleIndex')], [null, 0, -1]);

    // tắt Screen Live khi đang chiếu → đóng trình chiếu
    await app.ev('selectScheduleItem(1)'); await app.ev('goLiveFromSlide(0)'); await sleep(1500);
    await app.ev('(async () => { await toggleLiveWindow(); })()'); await sleep(1500);
    assert.ok(names().includes('close') && names().at(-1) === 'close', names().join());
    assert.equal(await app.ev('pptLive'), null);

    // hình đã có trong bộ nhớ đệm: xem lại không xuất lại
    await app.ev('selectScheduleItem(0)'); await app.ev('selectScheduleItem(1)'); await sleep(800);
    assert.equal((await grid('preview-slides-container')).length, 3);
    assert.equal(cmds().filter((c) => c.cmd === 'thumbs').length, 1);

    // lưu rồi đọc lại lịch trình
    const back = await app.ev('normalizeScheduleList(JSON.parse(JSON.stringify(schedule))).map(s => [s.type, s.files || null])');
    assert.deepEqual(back, [['song', null], ['pptx', ['Bài giảng.pptx']]]);
    assert.equal(await app.ev('normalizeScheduleList(JSON.parse(JSON.stringify(schedule)))[1].anim'), true);

    // mặc định (bỏ tích): slide là hình trên Screen Live, không mở trình chiếu
    await app.ev('selectScheduleItem(1)'); await sleep(500);
    await app.ev(`document.querySelector('.ppt-mode input').click()`); await sleep(300);
    assert.equal(await app.ev('schedule[1].anim'), false);
    await app.ev('(async () => { await toggleLiveWindow(); })()'); await sleep(2500);
    const tv = await app.attach(/live\.html/);
    const onTv = () => tv.ev(`(() => { const l = document.getElementById('media-layer'); return l.classList.contains('hidden') ? '' : document.getElementById('media-layer-img').src.split('/').pop(); })()`);
    const before = names().length;
    await app.ev('goLiveFromSlide(0)'); await sleep(900);
    assert.equal(await onTv(), 'slide-1.png');
    await key('ArrowDown');
    assert.equal(await onTv(), 'slide-2.png');
    await app.ev('clearLive()'); await sleep(500);
    assert.equal(await onTv(), '');
    await app.ev('clearLive()'); await sleep(500);
    assert.equal(await onTv(), 'slide-2.png');
    if (process.env.E2E_SHOTS) await app.screenshot(path.join(process.env.E2E_SHOTS, 'pptx-image-live.png'));

    // chưa có hình lúc bấm chiếu: tự lên màn chiếu khi xuất xong
    await app.ev('selectScheduleItem(0)'); await app.ev('goLiveFromPreview()'); await sleep(900);
    assert.equal(await onTv(), '');
    fs.rmSync(path.join(ud, 'ppt-thumbs'), { recursive: true, force: true });
    await app.ev(`pptInfo.clear(); currentScheduleIndex = 1; currentSlides = pptPreviewSlides('Bài giảng.pptx', false); currentPreviewIndex = 0; goLiveFromSlide(0)`);
    await sleep(1500);
    assert.equal(await onTv(), 'slide-1.png');
    assert.equal(names().length, before, 'không gửi lệnh trình chiếu nào: ' + names().slice(before).join());
    assert.deepEqual(app.exceptions, []);
  } finally {
    await app.close();
    delete process.env.PFC_PPT_FAKE_HOST; delete process.env.PFC_PPT_FAKE_LOG;
  }
});
