// E2E (app Electron thật) — Screen Live trên MỘT màn hình: cửa sổ nhỏ bằng khung Screen Monitor, tắt được ngay trên nó.
// Chọn màn khi có TV/màn phụ được kiểm ở test/live-display.test.mjs (hàm thuần).
//   node --test test/live-window.e2e.mjs
import { test, after } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { makeAppCopy, launchApp, instanceUserDataDir, removeInstanceUserData } from './_e2e-app.mjs';

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const instances = []; const copies = [];
after(() => {
  for (const c of copies) { try { c.cleanup(); } catch (e) { console.error('cleanup app copy:', e.message); } }
  for (const id of instances) { try { removeInstanceUserData(id); } catch (e) { console.error('cleanup userData:', e.message); } }
});

test('một màn hình: Live nhỏ, bỏ qua cỡ toàn màn hình đã lưu, có nút tắt; Cài đặt liệt kê màn hình', async () => {
  const id = 'e2e-live-' + Math.random().toString(36).slice(2, 8); instances.push(id);
  const ud = instanceUserDataDir(id); fs.mkdirSync(ud, { recursive: true });
  // Cài đặt cũ giữ cỡ toàn màn hình (lỗi sau khi rút TV)
  fs.writeFileSync(ud + '/settings.json', JSON.stringify({ liveWindowBounds: { x: 0, y: 0, width: 4000, height: 3000 } }));
  const copy = makeAppCopy(); copies.push(copy);
  const app = await launchApp({ appDir: copy.dir, instanceId: id });
  try {
    const info = await app.ev(`(async () => {
      await toggleLiveWindow();
      const box = document.getElementById('media-monitor-output-box').getBoundingClientRect();
      return { boxW: box.width, boxH: box.height, open: isLiveWindowOpen, screenW: screen.availWidth, screenH: screen.availHeight, notice: (document.getElementById('live-notice') || {}).textContent || '' };
    })()`);
    assert.equal(info.open, true);
    assert.match(info.notice, /Win\+P/);
    await sleep(2500);
    const live = await app.attach(/live\.html/);
    const win = await live.ev(`({ w: window.innerWidth, h: window.innerHeight, close: getComputedStyle(document.getElementById('live-close')).display })`);
    assert.ok(win.w <= info.screenW / 2 + 2 && win.h <= info.screenH / 2 + 2, 'Live phải nhỏ: ' + JSON.stringify({ win, info }));
    assert.ok(Math.abs(win.w - Math.max(240, info.boxW)) <= 2, 'Live rộng bằng khung Screen Monitor: ' + JSON.stringify({ win, info }));
    assert.equal(win.close, 'block', 'có nút ✕ khi Live nằm trên màn điều khiển');

    const displays = await app.ev('window.electronAPI.listDisplays()');
    assert.equal(displays.length, 1);
    assert.equal(displays[0].operator, true);
    await app.ev('(async () => { await fillLiveDisplayOptions(); })()');
    assert.equal(await app.ev(`document.getElementById('settings-live-display').options.length`), 2);

    await live.ev(`document.getElementById('live-close').click()`);
    await sleep(1200);
    assert.equal(await app.ev('isLiveWindowOpen'), false, 'nút ✕ tắt Live và nút Live cập nhật trạng thái');
    live.close();
    assert.deepEqual(app.exceptions, []);
  } finally {
    await app.close();
  }
});
