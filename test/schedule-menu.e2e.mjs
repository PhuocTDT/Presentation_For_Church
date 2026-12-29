// E2E (app Electron thật): menu chuột phải trong Schedule chỉ gỡ khỏi Schedule, không xoá bài trong Library.
//   node --test test/schedule-menu.e2e.mjs
import { test, after } from 'node:test';
import assert from 'node:assert/strict';
import { makeAppCopy, launchApp, removeInstanceUserData } from './_e2e-app.mjs';

const instances = []; const copies = [];
after(() => {
  for (const c of copies) { try { c.cleanup(); } catch (e) { console.error('cleanup app copy:', e.message); } }
  for (const id of instances) { try { removeInstanceUserData(id); } catch (e) { console.error('cleanup userData:', e.message); } }
});

test('Schedule: gỡ mục không đụng Library; nhãn LIVE ở đúng mục', async () => {
  const id = 'e2e-menu-' + Math.random().toString(36).slice(2, 8); instances.push(id);
  const copy = makeAppCopy(); copies.push(copy);
  const app = await launchApp({ appDir: copy.dir, instanceId: id });
  try {
    await app.ev(`(async () => {
      for (const t of ['A', 'B', 'C']) await window.electronAPI.saveSong({ title: t, type: 'song', lyrics: 'loi ' + t });
      await loadLibrary(); renderLibrary();
      for (const s of [...songLibrary].sort((a, b) => a.title.localeCompare(b.title))) addToSchedule(s);
      selectScheduleItem(2); goLiveFromPreview(); return 1; })()`);
    const titles = () => app.ev('schedule.map((s) => s.title)');
    const liveTitle = () => app.ev('currentLiveScheduleIndex >= 0 ? schedule[currentLiveScheduleIndex].title : null');
    const rightClick = (sel) => app.ev(`(() => { document.querySelectorAll('${sel}')[0].dispatchEvent(new MouseEvent('contextmenu', { bubbles: true, cancelable: true, clientX: 50, clientY: 60 })); return 1; })()`);
    const visibleItems = () => app.ev(`[...document.querySelectorAll('#context-menu button')].filter((b) => b.getClientRects().length).map((b) => b.textContent.trim())`);
    assert.deepEqual(await titles(), ['A', 'B', 'C']);
    assert.equal(await liveTitle(), 'C');

    await rightClick('#schedule-container [data-schedule-item]');
    assert.deepEqual(await visibleItems(), ['Edit', 'Xóa khỏi Schedule']);
    await app.ev(`document.getElementById('ctx-remove-schedule').click()`);
    assert.deepEqual(await titles(), ['B', 'C']);
    assert.equal(await app.ev('songLibrary.length'), 3);
    assert.equal(await app.ev('(async () => (await window.electronAPI.loadSongs()).length)()'), 3);
    assert.equal(await liveTitle(), 'C', 'nhãn LIVE đi theo mục đang chiếu');

    await app.ev('removeFromSchedule(1)');
    assert.equal(await liveTitle(), null, 'gỡ chính mục đang chiếu thì không mục nào còn LIVE');

    await rightClick('tbody tr');
    assert.deepEqual(await visibleItems(), ['Edit', 'Delete']);
    // Lệnh xoá luôn màu đỏ, kể cả khi bật skin; lệnh thường thì không
    const red = `(async (skin) => { globalSettings.uiSkin = skin; applySettings(); await new Promise((r) => setTimeout(r, 250));
      return ['#ctx-delete-song', '#ctx-remove-schedule', '#context-menu [data-on-click=contextMenuEditSong]'].map((q) => { const [r, g, b] = getComputedStyle(document.querySelector(q)).color.match(/\\d+/g).map(Number); return r > 200 && g < 100 && b < 120; }); })`;
    for (const skin of ['classic', ...await app.ev('UI_SKINS.map((x) => x.id)')]) assert.deepEqual(await app.ev(`${red}('${skin}')`), [true, true, false], skin);
    assert.deepEqual(app.exceptions, []);
  } finally {
    await app.close();
  }
});
