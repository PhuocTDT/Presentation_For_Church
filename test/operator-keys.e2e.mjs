// E2E (app Electron thật) — phím tắt không phá màn đang chiếu khi một hộp thoại đang mở; mặc định tắt Live không dùng Ctrl+Esc.
//   node --test test/operator-keys.e2e.mjs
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

test('hộp thoại đang mở thì mũi tên/Esc không đụng màn Live; Esc đóng hộp; mặc định cũ Ctrl+Esc được thay', async () => {
  const id = 'e2e-keys-' + Math.random().toString(36).slice(2, 8); instances.push(id);
  const ud = instanceUserDataDir(id); fs.mkdirSync(ud, { recursive: true });
  // Cài đặt từ bản cũ: tắt Live = Ctrl+Esc; dòng "thêm vào schedule" đã bỏ Shift
  const row = (key1, key2, key3, action) => ({ key1, key2, key3, action });
  fs.writeFileSync(ud + '/settings.json', JSON.stringify({ defaultShortcutRows: [
    row('Ctrl', '', 'O', 'import-file'), row('Ctrl', '', 'S', 'save-schedule'), row('Ctrl', '', 'L', 'toggle-live-window'),
    row('Ctrl', '', 'Esc', 'close-live-window'), row('Ctrl', '', 'H', 'clear-live'), row('Ctrl', '', 'A', 'add-selected-to-schedule')
  ] }));
  const copy = makeAppCopy(); copies.push(copy);
  const app = await launchApp({ appDir: copy.dir, instanceId: id });
  try {
    const rows = await app.ev(`globalSettings.defaultShortcutRows.map((r) => [r.key1, r.key2, r.key3].filter(Boolean).join('+') + ' ' + r.action)`);
    assert.ok(rows.includes('Ctrl+Shift+L close-live-window'), rows.join(' | '));
    assert.ok(rows.includes('Ctrl+A add-selected-to-schedule'), 'phím người dùng đã sửa được giữ nguyên: ' + rows.join(' | '));
    assert.equal(await app.ev('hasOpenOverlay()'), false, 'không có hộp nào đang mở lúc bình thường');

    const press = async (key) => { await app.ev(`document.activeElement.blur(); document.body.dispatchEvent(new KeyboardEvent('keydown', { key: ${JSON.stringify(key)}, bubbles: true, cancelable: true }))`); await sleep(150); };
    await app.ev(`loadToPreview({ id: 'k', type: 'song', title: 'T', lyrics: 'một\\n\\nhai' }); liveSlides = [...currentSlides]; currentLiveIndex = 0; renderLiveSlides();`);
    await press('ArrowDown');
    assert.equal(await app.ev('currentLiveIndex'), 1, 'bình thường mũi tên vẫn chuyển slide');

    for (const [open, modal] of [['openSettings()', 'settings-modal'], ['openObsModal()', 'obs-modal']]) {
      await app.ev(`(async () => { await ${open}; })()`);
      await sleep(400);
      assert.equal(await app.ev('hasOpenOverlay()'), true, modal);
      await press('ArrowUp');
      assert.equal(await app.ev('currentLiveIndex'), 1, modal + ': mũi tên không chuyển slide Live');
      await press('Escape');
      assert.equal(await app.ev('liveSlides.length'), 2, modal + ': Esc không xoá màn Live');
      assert.equal(await app.ev(`document.getElementById('${modal}').getClientRects().length`), 0, modal + ': Esc đóng hộp');
    }
    assert.deepEqual(app.exceptions, []);
  } finally {
    await app.close();
  }
});
