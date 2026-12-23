/* Chọn màn hình cho Screen Live. Hàm thuần (không phụ thuộc Electron) để test được.
 *
 * Quy tắc: TV/máy chiếu (màn ngoài) được ưu tiên; KHÔNG BAO GIỜ phủ toàn màn hình lên màn đang điều khiển.
 * Chỉ có một màn hình thì Live là cửa sổ NHỎ (cỡ khung Screen Monitor) để không che thao tác.
 */
'use strict';

const MIN_W = 240;
const MIN_H = 135;

// Khóa nhận diện dự phòng khi Windows cấp lại id sau khi cắm/rút.
function displayKey(d) {
  const b = d.bounds || {};
  return `${d.label || ''}|${b.width}x${b.height}|${d.internal ? 1 : 0}`;
}

function findPreferred(displays, preference) {
  if (!preference || typeof preference !== 'object') return null;
  const byId = displays.find((d) => d.id === preference.id);
  if (byId) return byId;
  const same = displays.filter((d) => displayKey(d) === preference.key);
  return same.length === 1 ? same[0] : null;
}

/**
 * @returns {{display: object|null, moveOperatorTo: object|null}}
 *   display = null -> chế độ cửa sổ nhỏ; moveOperatorTo = cửa sổ điều khiển đang nằm trên màn chiếu, cần dời đi.
 */
function chooseLiveDisplay({ displays, primaryId, operatorDisplayId, preference }) {
  if (!Array.isArray(displays) || displays.length <= 1) return { display: null, moveOperatorTo: null };

  const rank = (d) => (d.id === operatorDisplayId ? 2 : 0) + (d.id === primaryId ? 1 : 0);
  const best = (list) => list.slice().sort((a, b) => rank(a) - rank(b))[0];

  let target = findPreferred(displays, preference);
  if (!target) {
    const external = displays.filter((d) => d.internal === false);
    // Có màn gắn trong (laptop) -> TV/máy chiếu là màn ngoài. Không phân biệt được thì tránh màn điều khiển.
    target = external.length && external.length < displays.length
      ? best(external)
      : best(displays.filter((d) => d.id !== operatorDisplayId));
  }

  let moveOperatorTo = null;
  if (target.id === operatorDisplayId) {
    const others = displays.filter((d) => d.id !== target.id);
    moveOperatorTo = others.find((d) => d.internal) || others.find((d) => d.id === primaryId) || others[0];
  }
  return { display: target, moveOperatorTo };
}

function clamp(v, lo, hi) { return Math.min(Math.max(v, lo), Math.max(lo, hi)); }

/**
 * Vị trí/kích thước cửa sổ Live khi chỉ có một màn hình.
 * userBounds: chỗ người dùng tự kéo/đổi cỡ lần trước; anchor: khung Screen Monitor (tọa độ màn hình).
 * Không bao giờ lớn hơn nửa vùng làm việc theo mỗi chiều.
 */
function windowedLiveBounds({ workArea, userBounds, anchor }) {
  const maxW = Math.max(MIN_W, Math.floor(workArea.width / 2));
  const maxH = Math.max(MIN_H, Math.floor(workArea.height / 2));
  const usable = (b) => !!b && [b.x, b.y, b.width, b.height].every(Number.isFinite) && b.width > 0 && b.height > 0;

  let box = null;
  if (usable(userBounds) && userBounds.width <= maxW && userBounds.height <= maxH) box = { ...userBounds };
  else if (usable(anchor)) box = { ...anchor };

  if (!box) {
    const width = Math.min(maxW, Math.max(MIN_W, Math.round(workArea.width / 4)));
    const height = Math.round(width * 9 / 16);
    box = { x: workArea.x + workArea.width - width - 24, y: workArea.y + 48, width, height };
  }

  const shrink = Math.min(1, maxW / box.width, maxH / box.height);
  const width = Math.round(clamp(box.width * shrink, MIN_W, maxW));
  const height = Math.round(clamp(box.height * shrink, MIN_H, maxH));
  return {
    x: Math.round(clamp(box.x, workArea.x, workArea.x + workArea.width - width)),
    y: Math.round(clamp(box.y, workArea.y, workArea.y + workArea.height - height)),
    width,
    height
  };
}

module.exports = { chooseLiveDisplay, windowedLiveBounds, displayKey };
