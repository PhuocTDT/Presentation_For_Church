// Host giả cho e2e (thay ppt-host.ps1): 3 slide, mỗi slide 2 lần bấm hiệu ứng. Ghi lệnh nhận được vào PFC_PPT_FAKE_LOG.
const fs = require('fs');
const path = require('path');
// Hình slide giả: ảnh 1x1; PFC_PPT_FAKE_SLIDES = thư mục có slide-N.png thật (dùng khi chụp màn hình).
const PIXEL = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==', 'base64');
const TITLES = ['Tựa đề', '<img src=x onerror=1>', ''];
const exportSlides = (id, dir) => {
  send({ ev: 'thumbs', id, count: 3, titles: TITLES });
  for (let i = 1; i <= 3; i++) {
    const real = process.env.PFC_PPT_FAKE_SLIDES && path.join(process.env.PFC_PPT_FAKE_SLIDES, `slide-${i}.png`);
    fs.writeFileSync(path.join(dir, `slide-${i}.png`), real ? fs.readFileSync(real) : PIXEL);
    send({ ev: 'thumb', id, index: i });
  }
  send({ ev: 'thumbs-done', id, ok: true });
};
const log = process.env.PFC_PPT_FAKE_LOG;
const send = (e) => process.stdout.write(JSON.stringify(e) + '\n');
let slide = 1, click = 0, open = false;
const pos = () => send({ ev: 'pos', slide, click, clicks: 2 });
require('readline').createInterface({ input: process.stdin }).on('line', (line) => {
  fs.appendFileSync(log, line + '\n');
  const c = JSON.parse(line);
  if (c.cmd === 'open') { open = true; slide = c.slide || 1; click = 0; send({ ev: 'opened', count: 3, titles: TITLES, suite: 'WPS Office', window: true, macrosOff: true }); pos(); if (c.thumbDir) exportSlides(c.thumbId, c.thumbDir); return; }
  if (c.cmd === 'thumbs') { exportSlides(c.id, c.dir); return; }
  if (c.cmd === 'close') { open = false; send({ ev: 'closed', reason: 'command' }); return; }
  if (!open) return;
  if (c.cmd === 'next') { if (click < 2) click++; else if (slide < 3) { slide++; click = 0; } pos(); }
  if (c.cmd === 'prev') { if (click > 0) click--; else if (slide > 1) slide--; pos(); }
  if (c.cmd === 'goto') { slide = c.slide; click = 0; pos(); }
}).on('close', () => { fs.appendFileSync(log, '{"cmd":"eof"}\n'); process.exit(0); });
send({ ev: 'ready' });
// test giả việc người dùng bấm Esc trên cửa sổ trình chiếu
setInterval(() => { if (open && fs.existsSync(log + '.esc')) { fs.rmSync(log + '.esc'); open = false; send({ ev: 'closed', reason: 'gone' }); } }, 100);
