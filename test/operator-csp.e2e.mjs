// E2E (app Electron thật): CSP cấm script viết thẳng, mọi nút tĩnh vẫn chạy (handler nằm ở src/renderer/inline-events.js).
//   node --test test/operator-csp.e2e.mjs
import { test, after } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { makeAppCopy, launchApp, removeInstanceUserData } from './_e2e-app.mjs';

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const instances = []; const copies = [];
after(() => {
  for (const c of copies) { try { c.cleanup(); } catch (e) { console.error('cleanup app copy:', e.message); } }
  for (const id of instances) { try { removeInstanceUserData(id); } catch (e) { console.error('cleanup userData:', e.message); } }
});

test('cửa sổ điều khiển chạy đủ khi CSP không còn unsafe-inline', async () => {
  const id = 'e2e-csp-' + Math.random().toString(36).slice(2, 8); instances.push(id);
  const copy = makeAppCopy(); copies.push(copy);
  const app = await launchApp({ appDir: copy.dir, instanceId: id });
  try {
    await app.ev(`window.__csp = []; document.addEventListener('securitypolicyviolation', (e) => __csp.push(e.violatedDirective + ' ' + (e.sample || e.blockedURI))); 1`);
    // Chứng minh CSP có hiệu lực: onclick= viết thẳng bị chặn
    assert.equal(await app.ev(`(() => { const d = document.createElement('div'); d.innerHTML = '<button onclick="window.__ran=1">x</button>'; document.body.appendChild(d); d.firstChild.click(); d.remove(); return window.__ran || 0; })()`), 0);
    await sleep(200);
    assert.ok((await app.ev('__csp.length')) > 0);
    await app.ev('__csp.length = 0; 1');

    // Mọi hàm mà bảng handler gọi đều phải tồn tại
    const table = fs.readFileSync(new URL('../src/renderer/inline-events.js', import.meta.url), 'utf8').split('const TYPES')[0];
    const names = [...new Set([...table.matchAll(/(?<![\w.'-])([A-Za-z_$][\w$]*)\(/g)].map((m) => m[1]))].filter((n) => !['function', 'if'].includes(n));
    assert.ok(names.length > 60, 'tìm thấy ' + names.length);
    const missing = await app.ev(`${JSON.stringify(names)}.filter((n) => { try { return (0, eval)('typeof ' + n) !== 'function' && typeof window[n] !== 'function'; } catch (e) { return true; } })`);
    assert.deepEqual(missing, []);

    // Gán el.onclick = … trước đây THAY onclick= trong HTML; nay hai cái cùng chạy, nên không được có phần tử dính cả hai.
    assert.deepEqual(await app.ev(`['click','change','input','keydown','mousedown','mouseup','focus','blur','drop','dragover','dragleave'].flatMap((t) => [...document.querySelectorAll('[data-on-' + t + ']')].filter((el) => el['on' + t]).map((el) => (el.id || el.getAttribute('data-on-' + t)) + ':' + t))`), []);

    const click = (key, nth = 0) => app.ev(`(() => { const el = document.querySelectorAll('[data-on-click="${key}"]')[${nth}]; if (!el) return false; el.click(); return true; })()`);
    const shown = (sel) => app.ev(`(() => { const e = document.querySelector('${sel}'); if (!e) return false; const s = getComputedStyle(e); return s.display !== 'none' && s.visibility !== 'hidden' && e.getClientRects().length > 0; })()`);

    // Đổi tab thư viện
    assert.ok(await click('switchLibraryTab-bible')); await sleep(200);
    assert.equal(await app.ev('typeof currentLibraryTab === "string" ? currentLibraryTab : null'), 'bible');
    await click('switchLibraryTab-songs');
    // Mở/đóng hộp soạn bài hát và gõ tìm kiếm (oninput)
    assert.ok(await click('currentEditingSong-null-openSongEditor-Create-Ne')); await sleep(500);
    assert.ok(await shown('#song-editor-modal'), 'mở trình soạn bài hát');
    assert.ok(await click('closeSongEditor')); await sleep(300);
    // Phím tắt: thêm dòng (nút dựng lúc chạy)
    await app.ev('openShortcutsModal()'); await sleep(200);
    const rows = await app.ev(`document.querySelectorAll('[data-shortcut-kind="custom"][data-shortcut-field="action"]').length`);
    await app.ev(`document.querySelector('[data-act="add-shortcut-row"]').click()`);
    assert.equal(await app.ev(`document.querySelectorAll('[data-shortcut-kind="custom"][data-shortcut-field="action"]').length`), rows + 1);
    await click('closeShortcutsModal'); await sleep(200);
    assert.ok(!(await shown('#shortcuts-modal')));
    // Mục Schedule: nút X dựng lúc chạy vẫn xoá đúng mục mà không chọn nó
    await app.ev(`schedule.push({ id: null, scheduleId: 1, type: 'song', title: 'A', lyrics: 'a', style: {} }, { id: null, scheduleId: 2, type: 'song', title: 'B', lyrics: 'b', style: {} }); renderSchedule(); 1`);
    await app.ev(`document.querySelector('#schedule-container [data-act="remove"]').click()`);
    assert.deepEqual(await app.ev('schedule.map((s) => s.title)'), ['B']);
    assert.equal(await app.ev('currentScheduleIndex'), -1);
    // Cổng đăng nhập Kênh Band: bước nhập mã đặt lại mật khẩu
    await app.ev(`document.getElementById('bandGateModal').classList.add('open'); document.getElementById('opgateLoginEmail').value = 'a@b.co'; document.getElementById('opgateHaveCodeBtn').click(); 1`);
    assert.ok(await shown('#opgateResetStep') && !(await shown('#opgateLoginStep')));
    await app.ev(`document.getElementById('opgateResetBackBtn').click()`);
    assert.ok(await shown('#opgateLoginStep'));
    await app.ev(`document.getElementById('opgateClose').click()`);

    // Nút mở Kênh Band trong Cài đặt: phải mở panel (hoặc cổng đăng nhập trước panel)
    await app.ev('openSettings(); 1'); await sleep(300);
    assert.ok(await click('closeSettings-if-window-toggleBandPanel-win')); await sleep(800);
    assert.ok(await app.ev(`document.getElementById('bandPanel').classList.contains('open') || document.getElementById('bandGateModal').classList.contains('open')`), 'bấm nút phải mở Kênh Band');
    await app.ev(`document.getElementById('opgateClose').click(); window.toggleBandPanel(false); 1`);

    // Bấm mọi nút tĩnh còn lại (bỏ nút mở hộp thoại hệ thống / mạng): không lỗi, không vi phạm CSP
    await app.ev(`(() => { const skip = /Import|Export|Folder|Sync|Reload|Obs|LiveWindow|importCustomFont|import|scan|backup/i; window.confirm = () => false; window.alert = () => {}; window.prompt = () => null;
      for (const el of document.querySelectorAll('[data-on-click]')) { if (!skip.test(el.getAttribute('data-on-click'))) el.click(); } return 1; })()`);
    await sleep(1500);
    assert.deepEqual(await app.ev('__csp'), []);
    assert.deepEqual(app.exceptions, []);
  } finally {
    await app.close();
  }
});
