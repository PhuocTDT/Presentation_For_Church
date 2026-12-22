// E2E (app Electron thật) — phụ đề dưới cho OBS đi theo đúng nội dung đang chiếu (bài hát và Kinh Thánh).
//   node --test test/obs-output.e2e.mjs
import { test, after } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import http from 'node:http';
import { makeAppCopy, launchApp, instanceUserDataDir, removeInstanceUserData } from './_e2e-app.mjs';

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const instances = []; const copies = [];
after(() => {
  for (const c of copies) { try { c.cleanup(); } catch (e) { console.error('cleanup app copy:', e.message); } }
  for (const id of instances) { try { removeInstanceUserData(id); } catch (e) { console.error('cleanup userData:', e.message); } }
});

// Đọc trạng thái mới nhất mà một Browser Source vừa kết nối sẽ nhận.
const state = (url) => new Promise((resolve, reject) => {
  const req = http.get(url + 'events', (res) => {
    let body = '';
    res.on('data', (d) => {
      body += d;
      const line = body.split('\n').find((l) => l.startsWith('data: '));
      if (line) { req.destroy(); resolve(JSON.parse(line.slice(6))); }
    });
  });
  req.on('error', reject);
});

test('bật phụ đề OBS → Live bài hát, Kinh Thánh, Clear đều đồng bộ (không cần mở Screen Live)', async () => {
  const id = 'e2e-obs-' + Math.random().toString(36).slice(2, 8); instances.push(id);
  const ud = instanceUserDataDir(id); fs.mkdirSync(ud, { recursive: true });
  const copy = makeAppCopy(); copies.push(copy);
  const app = await launchApp({ appDir: copy.dir, instanceId: id });
  try {
    const off = await app.ev('window.electronAPI.obsGetStatus()');
    assert.equal(off.enabled, false); assert.equal(off.running, false, 'mặc định tắt, không mở cổng');

    await app.ev(`(async () => { openObsModal(); await setObs({ enabled: true }); })()`);
    const url = await app.ev(`document.getElementById('obs-url').value`);
    assert.match(url, /^http:\/\/127\.0\.0\.1:\d+\/$/);

    const live = (item) => app.ev(`(async () => {
      schedule.push(${JSON.stringify(item)}); currentScheduleIndex = schedule.length - 1; currentLiveScheduleIndex = currentScheduleIndex;
      loadToPreview(schedule[currentScheduleIndex]); goLive(currentSlides[0]);
    })()`);
    await live({ id: 1, type: 'song', title: 'Bài', lyrics: 'Verse 1\n[Am]Chúa là ánh sáng\nĐời con\n\nĐiệp khúc\nHallelujah' });
    await sleep(400);
    assert.equal((await state(url)).text, 'Chúa là ánh sáng\nĐời con', 'đúng khổ đang chiếu, đã bỏ hợp âm và nhãn');

    await live({ id: 2, type: 'bible', title: 'Giăng 3:16', lyrics: '16 Vì Đức Chúa Trời yêu thương thế gian\n\n17 Câu kế' });
    await sleep(400);
    assert.equal((await state(url)).text, '16 Vì Đức Chúa Trời yêu thương thế gian');

    await app.ev('clearLive()');
    await sleep(400);
    assert.equal((await state(url)).text, '');

    // Cài đặt chung lưu sau đó không được làm mất cấu hình phụ đề
    await app.ev('window.electronAPI.saveSettings({ ...globalSettings, obsOutput: undefined })');
    assert.equal((await app.ev('window.electronAPI.obsGetStatus()')).enabled, true);

    await app.ev('setObs({ enabled: false })');
    await assert.rejects(state(url), /ECONNREFUSED/);
    assert.deepEqual(app.exceptions, []);
  } finally {
    await app.close();
  }
});
