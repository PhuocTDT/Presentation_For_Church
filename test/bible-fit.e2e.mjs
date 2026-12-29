// E2E (app Electron thật) — chữ dài phải co thì lấy cỡ lớn nhất còn vừa, khoảng cách dòng luôn 1.4 (bài hát lẫn Kinh Thánh, không giới hạn 5 dòng);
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
const SONG = 'Ta yêu con, Ta kêu tên con, Chính Ta gọi tên con\nChính Ta chuộc con!\nKhi con qua sông, hay khi qua lửa, Ta cùng con!\nCứu Chúa luôn cạnh con!';
const AVAIL = 436;   // next verse bật, canh giữa: từ y=52 tới y=488

test('chữ phải co thì vừa khung, dòng không giãn, ở cả ba màn', async () => {
  const id = 'e2e-biblefit-' + Math.random().toString(36).slice(2, 8); instances.push(id);
  const copy = makeAppCopy(); copies.push(copy);
  const app = await launchApp({ appDir: copy.dir, instanceId: id });
  try {
    const probe = (sel) => `(() => { const el = document.querySelector('${sel}'); return { fs: parseInt(el.style.fontSize, 10), lines: TextFit.lineCount(el), h: el.offsetHeight, lh: el.style.lineHeight }; })()`;
    await app.ev(`schedule.push({ id: null, scheduleId: 1, type: 'bible', title: 'Ê-xơ-tê 8:9', lyrics: ${JSON.stringify(VERSE)}, style: {} },
      { id: null, scheduleId: 2, type: 'song', title: 'Khổ 4 câu', lyrics: ${JSON.stringify(SONG)}, style: {} },
      { id: null, scheduleId: 3, type: 'song', title: 'Ngắn', lyrics: 'Ngợi khen Chúa', style: {} },
      { id: null, scheduleId: 4, type: 'song', title: 'Oswald ngắn', lyrics: 'Hãy tôn vinh Ngài', style: { fontFamily: 'Oswald' } },
      { id: null, scheduleId: 5, type: 'song', title: 'Oswald dài', lyrics: ${JSON.stringify(VERSE)}, style: { fontFamily: 'Oswald' } }); renderSchedule(); selectScheduleItem(0);`);
    await sleep(600);
    await app.ev('(async () => { await toggleLiveWindow(); })()'); await sleep(2500);
    const live = await app.attach(/live\.html/);
    const preview = await app.ev(probe('#preview-lyrics-text'));
    await app.ev('goLiveFromPreview()'); await sleep(1500);   // Go Live xong Preview nhảy sang mục kế
    assert.ok(preview.lines > 5 && preview.h <= AVAIL && preview.h > AVAIL * 0.8 && preview.lh === '1.4', 'Kinh Thánh lấp đầy khung: ' + JSON.stringify(preview));
    assert.deepEqual(await app.ev(probe('#media-monitor-lyrics-text')), preview, 'Screen Monitor khớp Preview');
    assert.deepEqual(await live.ev(probe('#lyrics-text')), preview, 'Screen Live khớp Preview');

    await app.ev('selectScheduleItem(1)'); await sleep(500);
    const song = await app.ev(probe('#preview-lyrics-text'));
    await app.ev('goLiveFromPreview()'); await sleep(1500);
    assert.ok(song.fs > 42 && song.h <= AVAIL && song.h > AVAIL * 0.8 && song.lh === '1.4', 'bài hát lấp đầy khung, không bị ép về 5 dòng: ' + JSON.stringify(song));
    assert.deepEqual(await live.ev(probe('#lyrics-text')), song);

    await app.ev('selectScheduleItem(2)'); await sleep(500);
    const short = await app.ev(probe('#preview-lyrics-text'));
    assert.deepEqual([short.fs, short.lh], [80, '1.4'], 'chữ ngắn giữ nguyên cỡ đã đặt');

    // Oswald: ascent + descent = 1.48 cỡ chữ, cao hơn một dòng 1.4 → từng bị coi là tràn ở mọi cỡ và co còn ~1/3
    await app.ev('selectScheduleItem(3)'); await sleep(900);
    assert.match(await app.ev(`getComputedStyle(document.querySelector('#preview-lyrics-text')).fontFamily`), /Oswald/);
    const osw = await app.ev(probe('#preview-lyrics-text'));
    assert.deepEqual([osw.fs, osw.lh], [80, '1.4'], 'Oswald chữ ngắn giữ nguyên cỡ đã đặt');
    await app.ev('goLiveFromPreview()'); await sleep(1500);
    assert.deepEqual(await live.ev(probe('#lyrics-text')), osw, 'Screen Live khớp Preview với Oswald');
    assert.deepEqual(await live.ev(`(() => { const s = getComputedStyle(document.querySelector('#text-box')); return [s.overflowY, s.overflowClipMargin]; })()`), ['clip', '16px'], 'Screen Live không cắt dấu chữ hoa');
    await app.ev('selectScheduleItem(4)'); await sleep(900);
    const oswLong = await app.ev(probe('#preview-lyrics-text'));
    assert.ok(oswLong.fs < 80 && oswLong.h <= AVAIL && oswLong.h > AVAIL * 0.8 && oswLong.lh === '1.4', 'Oswald chữ dài vẫn co vừa khung: ' + JSON.stringify(oswLong));
    live.close();
    assert.deepEqual(app.exceptions, []);
  } finally {
    await app.close();
  }
});
