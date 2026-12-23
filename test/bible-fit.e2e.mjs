// E2E (app Electron thật) — câu Kinh Thánh dài KHÔNG bị co chữ chỉ để vừa 5 dòng; bài hát giữ giới hạn cũ;
// Preview, Screen Monitor và Screen Live cùng cỡ chữ.
//   node --test test/bible-fit.e2e.mjs
import { test, after } from 'node:test';
import assert from 'node:assert/strict';
import { makeAppCopy, launchApp, removeInstanceUserData } from './_e2e-app.mjs';

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const instances = []; const copies = [];
after(() => {
  for (const c of copies) { try { c.cleanup(); } catch (e) { console.error('cleanup app copy:', e.message); } }
  for (const id of instances) { try { removeInstanceUserData(id); } catch (e) { console.error('cleanup userData:', e.message); } }
});

const VERSE = 'Bấy giờ, là ngày hai mươi ba tháng ba, tức là tháng Si-van, người ta gọi các thơ ký của vua; theo điều Mạc-đô-chê truyền dặn về việc dân Giu-đa, họ viết chiếu chỉ cho các quan trấn thủ, các quan cai, và các quan trưởng của một trăm hai mươi bảy tỉnh từ Ấn Độ cho đến Ê-thi-ô-bi.';

test('câu Kinh Thánh dài chỉ co theo khung, không theo số dòng', async () => {
  const id = 'e2e-biblefit-' + Math.random().toString(36).slice(2, 8); instances.push(id);
  const copy = makeAppCopy(); copies.push(copy);
  const app = await launchApp({ appDir: copy.dir, instanceId: id });
  try {
    const probe = (sel) => `(() => { const el = document.querySelector('${sel}'); return { fs: parseInt(el.style.fontSize, 10), lines: TextFit.lineCount(el), h: el.offsetHeight }; })()`;
    await app.ev(`schedule.push({ id: null, scheduleId: 1, type: 'bible', title: 'Ê-xơ-tê 8:9', lyrics: ${JSON.stringify(VERSE)}, style: {} },
      { id: null, scheduleId: 2, type: 'song', title: 'Dòng dài', lyrics: ${JSON.stringify(VERSE)}, style: { fontSize: '48px' } }); renderSchedule(); selectScheduleItem(0);`);
    await sleep(600);
    await app.ev('(async () => { await toggleLiveWindow(); })()'); await sleep(2500);
    const live = await app.attach(/live\.html/);
    const preview = await app.ev(probe('#preview-lyrics-text'));
    await app.ev('goLiveFromPreview()'); await sleep(1500);   // Go Live xong Preview nhảy sang mục kế
    assert.ok(preview.lines > 5 && preview.fs > 38 && preview.h <= 454, 'Kinh Thánh: hơn 5 dòng, vẫn trong khung: ' + JSON.stringify(preview));
    assert.deepEqual(await app.ev(probe('#media-monitor-lyrics-text')), preview, 'Screen Monitor khớp Preview');
    assert.deepEqual(await live.ev(probe('#lyrics-text')), preview, 'Screen Live khớp Preview');

    await app.ev('selectScheduleItem(1)'); await sleep(500);
    const song = await app.ev(probe('#preview-lyrics-text'));
    await app.ev('goLiveFromPreview()'); await sleep(1500);
    assert.ok(song.lines <= 5 && song.fs < preview.fs, 'bài hát giữ giới hạn 5 dòng: ' + JSON.stringify(song));
    assert.deepEqual(await live.ev(probe('#lyrics-text')), song);
    live.close();
    assert.deepEqual(app.exceptions, []);
  } finally {
    await app.close();
  }
});
