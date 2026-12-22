// Chọn màn chiếu + cỡ cửa sổ Live dự phòng (src/live-display.js).
//   node --test test/live-display.test.mjs
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';

const { chooseLiveDisplay, windowedLiveBounds, displayKey } = createRequire(import.meta.url)('../src/live-display.js');

const disp = (id, internal, x = 0, width = 1920, height = 1080) => ({ id, internal, label: 'M' + id, bounds: { x, y: 0, width, height } });
const laptop = disp(1, true);
const tv = disp(2, false, 1920);
const desk = disp(3, false, 3840);
const pick = (displays, operatorDisplayId, extra = {}) => {
  const r = chooseLiveDisplay({ displays, primaryId: displays[0].id, operatorDisplayId, ...extra });
  return [r.display && r.display.id, r.moveOperatorTo && r.moveOperatorTo.id];
};

test('một màn hình: không phủ toàn màn hình', () => {
  assert.deepEqual(pick([laptop], 1), [null, null]);
});

test('laptop + TV: chiếu lên TV, kể cả khi TV được đặt làm màn chính', () => {
  assert.deepEqual(pick([laptop, tv], 1), [2, null]);
  assert.deepEqual(pick([tv, laptop], 1), [2, null]);
});

test('cửa sổ điều khiển đang nằm trên TV: vẫn chiếu lên TV và dời điều khiển về laptop', () => {
  assert.deepEqual(pick([tv, laptop], 2), [2, 1]);
});

test('hai màn ngoài: chọn màn KHÔNG có cửa sổ điều khiển', () => {
  assert.deepEqual(pick([desk, tv], 3), [2, null]);
  assert.deepEqual(pick([desk, tv], 2), [3, null]);
});

test('màn hình người dùng chọn được ưu tiên, nhận lại được khi Windows đổi id', () => {
  assert.deepEqual(pick([laptop, tv, desk], 1, { preference: { id: 3, key: displayKey(desk) } }), [3, null]);
  assert.deepEqual(pick([laptop, tv, desk], 1, { preference: { id: 99, key: displayKey(desk) } }), [3, null]);
  assert.deepEqual(pick([laptop, tv], 1, { preference: { id: 3, key: displayKey(desk) } }), [2, null], 'đã rút → tự động');
});

const workArea = { x: 0, y: 0, width: 1920, height: 1040 };

test('một màn hình: cửa sổ nhỏ bằng khung Screen Monitor', () => {
  const anchor = { x: 1500, y: 700, width: 384, height: 216 };
  assert.deepEqual(windowedLiveBounds({ workArea, anchor }), anchor);
});

test('kích thước cũ choán cả màn hình (sau khi rút TV) bị bỏ qua', () => {
  const full = { x: 0, y: 0, width: 1920, height: 1080 };
  const anchor = { x: 100, y: 100, width: 384, height: 216 };
  assert.deepEqual(windowedLiveBounds({ workArea, userBounds: full, anchor }), anchor);
  const noAnchor = windowedLiveBounds({ workArea, userBounds: full });
  assert.ok(noAnchor.width <= 960 && noAnchor.height <= 520);
});

test('người dùng tự kéo cửa sổ nhỏ thì giữ chỗ đó, luôn nằm trong màn hình', () => {
  const userBounds = { x: 5000, y: -300, width: 480, height: 270 };
  assert.deepEqual(windowedLiveBounds({ workArea, userBounds }), { x: 1440, y: 0, width: 480, height: 270 });
});
