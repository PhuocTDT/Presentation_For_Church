// E2E (app Electron thật): tựa bài dài trong Library chỉ chiếm một dòng, cắt bằng "…"; rê chuột thấy tên đầy đủ.
//   node --test test/library-title.e2e.mjs      (SHOT=<file.png> để chụp ảnh)
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { makeAppCopy, launchApp, removeInstanceUserData } from './_e2e-app.mjs';

test('tựa bài dài: một dòng, không kéo rộng cột, nút + vẫn nằm trong khung', async () => {
  const id = 'e2e-libtitle-' + Math.random().toString(36).slice(2, 8);
  const copy = makeAppCopy(); const app = await launchApp({ appDir: copy.dir, instanceId: id });
  try {
    const LONG = 'Nguyện Danh Giê-xu Được Tôn Cao Khắp Mọi Nơi Trên Đất Này Cho Đến Đời Đời Vô Cùng';
    const r = await app.ev(`(() => {
      songLibrary = [{ id: 'a', title: 'Ngắn', lyrics: 'x', type: 'song' }, { id: 'b', title: ${JSON.stringify(LONG)}, lyrics: 'Lời rất dài '.repeat(20), type: 'song' }, { id: 'c', title: 'KhôngCóKhoảngTrắng'.repeat(6), lyrics: 'x', type: 'song' }];
      const out = [];
      for (const q of ['', 'nguyen danh', 'loi rat dai']) {
        document.getElementById('library-search').value = q; renderLibrary();
        const box = document.querySelector('tbody').closest('table').parentElement.getBoundingClientRect();
        for (const tr of document.querySelectorAll('tbody tr')) {
          const t = tr.querySelector('[title]'), b = tr.querySelector('.library-add-hint').getBoundingClientRect();
          out.push({ q, title: t.title, h: t.getBoundingClientRect().height, line: parseFloat(getComputedStyle(t).lineHeight), cut: t.scrollWidth > t.clientWidth, inside: b.right <= box.right + 1 });
        }
      }
      document.getElementById('library-search').value = ''; renderLibrary();
      return out;
    })()`);
    assert.equal(r.filter((x) => x.q === '').length, 3);
    for (const x of r) { assert.ok(x.h <= x.line * 1.5, 'một dòng: ' + JSON.stringify(x)); assert.ok(x.inside, 'nút + bị đẩy ra ngoài: ' + JSON.stringify(x)); }
    const long = r.find((x) => x.title.includes(LONG));
    assert.ok(long.cut && long.title.endsWith(LONG), 'bị cắt nhưng tooltip đủ tên');
    if (process.env.SHOT) { const s = await app.raw('Page.captureScreenshot', { format: 'png' }); fs.writeFileSync(process.env.SHOT, Buffer.from(s.result.data, 'base64')); }
  } finally { await app.close(); removeInstanceUserData(id); copy.cleanup(); }
});
