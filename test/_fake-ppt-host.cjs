// Host giả cho e2e (thay ppt-host.ps1): 3 slide, mỗi slide 2 lần bấm hiệu ứng. Ghi lệnh nhận được vào PFC_PPT_FAKE_LOG.
const fs = require('fs');
const log = process.env.PFC_PPT_FAKE_LOG;
const send = (e) => process.stdout.write(JSON.stringify(e) + '\n');
let slide = 1, click = 0, open = false;
const pos = () => send({ ev: 'pos', slide, click, clicks: 2 });
require('readline').createInterface({ input: process.stdin }).on('line', (line) => {
  fs.appendFileSync(log, line + '\n');
  const c = JSON.parse(line);
  if (c.cmd === 'open') { open = true; slide = c.slide || 1; click = 0; send({ ev: 'opened', count: 3, titles: ['Tựa đề', '<img src=x onerror=1>', ''], suite: 'WPS Office', window: true, macrosOff: true }); pos(); return; }
  if (c.cmd === 'close') { open = false; send({ ev: 'closed', reason: 'command' }); return; }
  if (!open) return;
  if (c.cmd === 'next') { if (click < 2) click++; else if (slide < 3) { slide++; click = 0; } pos(); }
  if (c.cmd === 'prev') { if (click > 0) click--; else if (slide > 1) slide--; pos(); }
  if (c.cmd === 'goto') { slide = c.slide; click = 0; pos(); }
}).on('close', () => { fs.appendFileSync(log, '{"cmd":"eof"}\n'); process.exit(0); });
send({ ev: 'ready' });
// test giả việc người dùng bấm Esc trên cửa sổ trình chiếu
setInterval(() => { if (open && fs.existsSync(log + '.esc')) { fs.rmSync(log + '.esc'); open = false; send({ ev: 'closed', reason: 'gone' }); } }, 100);
