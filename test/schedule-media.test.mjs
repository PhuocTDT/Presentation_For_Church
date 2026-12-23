// Unit test: mục Schedule ảnh/video (dữ liệu từ file lịch trình là không tin cậy).
//   node --test test/schedule-media.test.mjs
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';

const M = createRequire(import.meta.url)('../src/schedule-media.js');

test('chỉ nhận tên file trần đúng loại', () => {
  assert.equal(M.kindOf('a.JPG'), 'image');
  assert.equal(M.kindOf('b.mp4'), 'video');
  for (const bad of ['../a.jpg', 'x/a.jpg', 'x\\a.jpg', '', '.', 'a.exe', 'a\u0000.jpg', 5]) assert.equal(M.kindOf(bad), null, String(bad));
});

test('mục đọc từ .bcsch bị làm sạch', () => {
  const item = M.sanitizeItem({ type: 'image', scheduleId: 7, files: ['a.jpg', '../../etc/passwd', 'v.mp4', 'b.png'], title: 'x'.repeat(300), lyrics: 'bỏ', background: { url: 'https://evil' }, extra: 1 });
  assert.deepEqual(item.files, ['a.jpg', 'b.png']);
  assert.equal(item.title.length, 200);
  assert.deepEqual([item.background, item.lyrics, item.isMediaOnly, item.id, item.extra], [null, '', true, null, undefined]);
  assert.equal(M.sanitizeItem({ type: 'video', files: ['a.mp4', 'b.mp4'] }).files.length, 1);
  assert.equal(M.sanitizeItem({ type: 'image', files: ['../a.jpg'] }), null);
  assert.equal(M.sanitizeItem({ type: 'song', files: ['a.jpg'] }), null);
});

test('thả nhiều file: ảnh gom một bộ, mỗi video một mục, mỗi ảnh một slide', () => {
  let n = 0;
  const items = M.groupDropped(['1.jpg', 'v.mp4', '2.png', 'w.webm', 'z.txt'], () => ++n);
  assert.deepEqual(items.map((i) => [i.type, i.files]), [['image', ['1.jpg', '2.png']], ['video', ['v.mp4']], ['video', ['w.webm']]]);
  const slides = M.slides(items[0], (name) => 'file:///m/' + name);
  assert.deepEqual(slides.map((s) => [s.label, s.content, s.media.url]), [['Ảnh 1/2', '', 'file:///m/1.jpg'], ['Ảnh 2/2', '', 'file:///m/2.png']]);
});

test('mục PowerPoint: một file, không nhận file có macro', () => {
  assert.equal(M.kindOf('Bài giảng.PPTX'), 'pptx');
  assert.equal(M.kindOf('cũ.ppt'), 'pptx');
  assert.equal(M.kindOf('co-macro.pptm'), null);
  const item = M.sanitizeItem({ type: 'pptx', scheduleId: 1, files: ['../a.pptx', 'a.pptx', 'b.pptx'], title: 'T' });
  assert.deepEqual([item.type, item.files, item.isMediaOnly], ['pptx', ['a.pptx'], true]);
  assert.equal(M.sanitizeItem({ type: 'pptx', files: ['a.jpg'] }), null);
  assert.deepEqual(M.groupDropped(['a.pptx', 'x.png'], () => 2).map((i) => i.type), ['pptx', 'image']);
  assert.deepEqual(M.slides(item, () => 'u'), [{ content: '', isBible: false, label: 'PowerPoint', pptx: { name: 'a.pptx', anim: false } }]);
  assert.equal(item.anim, false);
  assert.equal(M.sanitizeItem({ type: 'pptx', files: ['a.pptx'], anim: true }).anim, true);
  assert.equal(M.sanitizeItem({ type: 'pptx', files: ['a.pptx'], anim: 'yes' }).anim, false);
});
