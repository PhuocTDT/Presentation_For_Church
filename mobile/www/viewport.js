/* Màn thấp hơn 540 điểm (điện thoại): dựng trang như trên màn cao 540 rồi thu nhỏ cả trang theo tỉ lệ. WebView cần setUseWideViewPort (MainActivity). */
(function () {
  var meta = document.querySelector('meta[name=viewport]'), normal = meta.content;
  function fit() {
    var w = Math.max(screen.width, screen.height), h = Math.min(screen.width, screen.height);
    var c = h > 0 && h < 540 ? 'width=' + Math.round(w * 540 / h) + ', user-scalable=no, viewport-fit=cover' : normal;
    if (meta.content !== c) meta.content = c;
  }
  fit(); addEventListener('resize', fit);   // máy gập: cỡ màn đổi khi đang mở
})();
