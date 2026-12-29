// E2E (app Electron thật): Library vẽ theo đợt khi cuộn, Media chỉ nạp ô trong tầm nhìn.
//   node --test test/library-media-lazy.e2e.mjs
import { test } from 'node:test';
import assert from 'node:assert/strict';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { makeAppCopy, launchApp, removeInstanceUserData } from './_e2e-app.mjs';

const ICON = pathToFileURL(path.resolve(import.meta.dirname, '..', 'icon.jpg')).href;

test('Library và Media chỉ dựng phần đang nhìn', async () => {
  const id = 'e2e-lazy-' + Math.random().toString(36).slice(2, 8);
  const copy = makeAppCopy(); const app = await launchApp({ appDir: copy.dir, instanceId: id });
  try {
    const lib = await app.ev(`(async () => {
      const wait = (ms) => new Promise((r) => setTimeout(r, ms));
      const q = document.getElementById('library-search'), box = document.querySelector('tbody').closest('table').parentElement;
      const n = () => document.querySelectorAll('tbody tr[data-library-key]').length;
      songLibrary = Array.from({ length: 300 }, (_, i) => ({ id: 's' + i, title: i === 299 ? 'Zi-ôn' : 'Bài ' + String(i).padStart(3, '0'), lyrics: 'Chúa yêu ' + i, type: 'song' }));
      q.value = ''; renderLibrary(); const first = n();
      for (let i = 0; i < 40 && n() < 300; i++) { box.scrollTop = box.scrollHeight; await wait(60); }
      const all = n(), order = [...document.querySelectorAll('tbody tr')].every((r, i) => r.dataset.libraryKey === 'song:s' + i);
      const last = document.querySelector('tbody tr:last-child'); last.click(); const selected = !!document.querySelector('tbody tr:last-child').style.backgroundColor;
      box.scrollTop = 5000; await wait(60); const before = box.scrollTop; renderLibrary(); const kept = box.scrollTop === before, redrawn = n();
      q.value = 'zi on'; renderLibrary(); const found = document.querySelector('tbody tr').dataset.libraryKey, top = box.scrollTop;
      q.value = ''; renderLibrary();
      return { first, all, order, selected, kept, redrawn, found, top };
    })()`);
    assert.equal(lib.first, 60); assert.equal(lib.all, 300); assert.ok(lib.order, 'đúng thứ tự, không trùng');
    assert.ok(lib.selected, 'chọn được bài cuối'); assert.ok(lib.kept && lib.redrawn < 300, 'vẽ lại giữ chỗ cuộn: ' + JSON.stringify(lib));
    assert.equal(lib.found, 'song:s299'); assert.equal(lib.top, 0);

    const media = await app.ev(`(async () => {
      const wait = (ms) => new Promise((r) => setTimeout(r, ms));
      const box = document.getElementById('media-library-container');
      const at = (sel) => [...box.querySelectorAll(sel)], on = (sel) => at(sel).filter((e) => e.getAttribute('src')).length;
      mediaLibrary = Array.from({ length: 200 }, (_, i) => i % 2 ? { name: 'v' + i + '.mp4', type: 'video', url: 'file:///khong-co-' + i + '.mp4' } : { name: 'a' + i + '.jpg', type: 'image', url: ${JSON.stringify(ICON)} });
      renderMedia(); await wait(400);
      const tiles = at('.grid > div').length, img = on('img'), vid = on('video'), drawn = at('img')[0].naturalWidth > 0, firstVid = !!at('video')[0].getAttribute('src');
      box.scrollTop = box.scrollHeight; await wait(400);
      return { tiles, img, vid, drawn, firstVid, lastVid: !!at('video').at(-1).getAttribute('src'), released: !at('video')[0].getAttribute('src') };
    })()`);
    assert.equal(media.tiles, 200); assert.ok(media.drawn && media.firstVid, 'ô đang nhìn có hình: ' + JSON.stringify(media));
    assert.ok(media.img > 0 && media.img < 60 && media.vid < 60, 'không nạp hết: ' + JSON.stringify(media));
    assert.ok(media.lastVid && media.released, 'cuộn xuống thì nạp ô mới, nhả ô cũ: ' + JSON.stringify(media));
    assert.deepEqual(app.exceptions, []);
  } finally { await app.close(); removeInstanceUserData(id); copy.cleanup(); }
});
