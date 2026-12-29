// E2E (app Electron thật) — Clear giữ nguyên khi đổi slide/bài/câu; kể cả Go Live; chỉ tắt khi bấm Clear lại.
//   node --test test/live-clear.e2e.mjs
import { test, after } from 'node:test';
import assert from 'node:assert/strict';
import { makeAppCopy, launchApp, removeInstanceUserData } from './_e2e-app.mjs';

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const instances = []; const copies = [];
after(() => {
  for (const c of copies) { try { c.cleanup(); } catch (e) { console.error('cleanup app copy:', e.message); } }
  for (const id of instances) { try { removeInstanceUserData(id); } catch (e) { console.error('cleanup userData:', e.message); } }
});

test('Clear: Live chỉ còn nền qua mọi lần chuyển, kể cả Go Live, tới khi bấm Clear lại', async () => {
  const id = 'e2e-clear-' + Math.random().toString(36).slice(2, 8); instances.push(id);
  const copy = makeAppCopy(); copies.push(copy);
  const app = await launchApp({ appDir: copy.dir, instanceId: id });
  try {
    await app.ev(`(async () => {
      await toggleLiveWindow();
      loadToPreview({ id: 's1', type: 'song', title: 'A', lyrics: 'một\\n\\nhai' });
      liveCurrent();
    })()`);
    await sleep(2500);
    const live = await app.attach(/live\.html/);
    const shown = async () => {
      await sleep(500);
      return {
        live: (await live.ev(`document.getElementById('lyrics-text').textContent + '|' + document.getElementById('next-verse-text').textContent`)).replace('|', ''),
        monitor: await app.ev(`document.getElementById('media-monitor-lyrics-text').textContent.trim()`)
      };
    };
    const blank = { live: '', monitor: '' };
    const pressed = () => app.ev(`document.getElementById('btn-clear').getAttribute('aria-pressed')`);
    assert.equal((await shown()).monitor, 'một');

    await app.ev('clearLive()');
    assert.deepEqual(await shown(), blank, 'bấm Clear');
    assert.equal(await pressed(), 'true');
    await app.ev('goLiveSlide(1)');
    assert.deepEqual(await shown(), blank, 'chuyển slide');
    await app.ev(`loadToPreview({ id: 's2', type: 'song', title: 'B', lyrics: 'ba\\n\\nbốn' })`);
    assert.deepEqual(await shown(), blank, 'đổi bài ở Preview');
    await app.ev(`loadToPreview({ id: 'b1', type: 'bible', title: 'Giăng 3', lyrics: '16 Vì Đức Chúa Trời\\n\\n17 Vì chưng' }); goLiveFromSlide(1)`);
    assert.deepEqual(await shown(), blank, 'đổi câu Kinh Thánh bằng nhấp đúp');

    await app.ev('clearLive()');
    assert.equal((await shown()).monitor, '17 Vì chưng', 'bấm Clear lại thì hiện đúng slide đang chọn');
    assert.equal(await pressed(), 'false');

    await app.ev('clearLive(); liveCurrent()');
    assert.deepEqual(await shown(), blank, 'Live hiện tại (Ctrl+Enter) vẫn giữ Clear');
    assert.equal(await pressed(), 'true');

    await app.ev('setLiveCleared(true); setLiveCleared(true)');
    assert.deepEqual(await shown(), blank, 'bật hai lần (Esc Esc) vẫn là Clear');
    await app.ev(`goLiveFromPreview()`);
    assert.deepEqual(await shown(), blank, 'GO LIVE vẫn giữ Clear');
    assert.equal(await app.ev(`document.querySelector('button[data-on-click="liveCurrent"]')`), null, 'không còn nút Live');
    await app.ev('clearLive()');
    assert.notEqual((await shown()).live, '', 'tắt Clear thì chữ hiện lại');
    assert.equal(await pressed(), 'false');
    live.close();
    assert.deepEqual(app.exceptions, []);
  } finally {
    await app.close();
  }
});
