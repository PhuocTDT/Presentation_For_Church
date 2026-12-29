/* Đang gõ (bàn phím mở) mà chạm ra ngoài: chỉ đóng bàn phím. Cú chạm đó bị nuốt hẳn, không lọt xuống mục nằm dưới ngón tay.
 * Nút trong cùng [data-kb-scope] với ô đang gõ (Lưu, Hủy, nút xóa chữ…) vẫn bấm được ngay. */
(function () {
  'use strict';
  var CONTROL = 'button,input,textarea,select,label,a';
  var swallowing = false, timer = 0;
  function editing() {
    var a = document.activeElement;
    return a && a.matches('textarea,input:not([type=range]):not([type=checkbox])') ? a : null;
  }
  function kill(e) { e.preventDefault(); e.stopImmediatePropagation(); }
  function release(delay) { clearTimeout(timer); timer = setTimeout(function () { swallowing = false; }, delay); }

  document.addEventListener('pointerdown', function (e) {
    clearTimeout(timer); swallowing = false;
    var a = editing();
    if (!a || a === e.target) return;
    var scope = a.closest('[data-kb-scope]');
    if (scope && scope.contains(e.target) && e.target.closest(CONTROL)) return;
    swallowing = true;
    a.blur();
    kill(e);
  }, true);
  document.addEventListener('pointercancel', function () { swallowing = false; }, true);   // thành thao tác cuộn
  // click đến sau pointerup; giữ thêm một nhịp cho máy chậm
  document.addEventListener('pointerup', function (e) { if (swallowing) { kill(e); release(500); } }, true);
  ['mousedown', 'mouseup', 'click', 'dblclick', 'contextmenu'].forEach(function (t) {
    document.addEventListener(t, function (e) {
      if (!swallowing) return;
      kill(e);
      if (t === 'click') { clearTimeout(timer); swallowing = false; }
    }, true);
  });
  window.KbdGuard = { editing: editing, close: function () { var a = editing(); if (a) a.blur(); return !!a; } };
}());
