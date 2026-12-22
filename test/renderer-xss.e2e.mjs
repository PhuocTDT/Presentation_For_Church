// E2E (app Electron thật) — nội dung không tin cậy (lời bài hát nhập vào / thành viên gửi từ web, file lịch trình .bcsch)
// không được biến thành HTML trong cửa sổ điều khiển (cửa sổ này gọi được IPC).
//   node --test test/renderer-xss.e2e.mjs
import { test, after } from 'node:test';
import assert from 'node:assert/strict';
import { makeAppCopy, launchApp, removeInstanceUserData } from './_e2e-app.mjs';

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const instances = []; const copies = [];
after(() => {
  for (const c of copies) { try { c.cleanup(); } catch (e) { console.error('cleanup app copy:', e.message); } }
  for (const id of instances) { try { removeInstanceUserData(id); } catch (e) { console.error('cleanup userData:', e.message); } }
});

test('lời, nhãn slide và đường dẫn nền không chạy được mã trong cửa sổ điều khiển', async () => {
  const id = 'e2e-xss-' + Math.random().toString(36).slice(2, 8); instances.push(id);
  const copy = makeAppCopy(); copies.push(copy);
  const app = await launchApp({ appDir: copy.dir, instanceId: id });
  try {
    await app.ev(`(() => {
      window.__pwned = [];
      const img = (tag) => '<img src=x onerror="window.__pwned.push(\\'' + tag + '\\')">';
      const song = { id: 'x1', type: 'song', title: 'T', lyrics: '[' + img('label') + ']\\n' + img('lyrics') + '\\n\\n<b>đậm</b>' };
      loadToPreview(song);
      liveSlides = [...currentSlides]; currentLiveIndex = 0; renderLiveSlides();
      schedule = normalizeScheduleList([
        { title: 'ảnh', type: 'song', lyrics: 'a', background: { mediaName: 'a.png', mediaType: 'image', url: 'x" onerror="window.__pwned.push(\\'bg-image\\')' } },
        { title: 'video', type: 'song', lyrics: 'a', background: { mediaName: 'a.mp4', mediaType: 'video', url: 'x"><img src=x onerror="window.__pwned.push(\\'bg-video\\')"><v a="' } },
        { title: 'thumb', type: 'song', lyrics: 'a', background: { mediaName: 'b.png', mediaType: 'image', thumbnail: 'x" onerror="window.__pwned.push(\\'thumb\\')' } }
      ]);
      renderSchedule();
    })()`);
    await sleep(1500);
    assert.deepEqual(await app.ev('window.__pwned'), [], 'không có đoạn mã nào được chạy');
    // Người dùng vẫn thấy đúng chữ đã gõ
    const shown = await app.ev(`document.getElementById('preview-slides-container').textContent`);
    assert.match(shown, /<b>đậm<\/b>/);
  } finally {
    await app.close();
  }
});
