// Trang phụ đề dưới: nhận trạng thái qua SSE. Cỡ chữ theo khung 960×540 (như Edit Song); chữ chỉ tự co khi khối
// cao quá nửa khung hình.
(function () {
  'use strict';
  var wrap = document.getElementById('wrap');
  var box = document.getElementById('box');
  var text = document.getElementById('text');
  var BASE_HEIGHT = 540;
  var MAX_HEIGHT = 0.5;
  var last = { text: '', size: 28 };
  if (/[?&]chroma=1/.test(location.search)) document.documentElement.classList.add('chroma');

  function fit() {
    var size = (Number(last.size) || 28) * window.innerHeight / BASE_HEIGHT;
    var min = window.innerHeight * 0.022;
    text.style.fontSize = size + 'px';
    while (box.offsetHeight > window.innerHeight * MAX_HEIGHT && size > min) {
      size *= 0.94;
      text.style.fontSize = size + 'px';
    }
  }

  function render(state) {
    last = state;
    var content = String(state.text || '').trim();
    var band = Number(state.bandOpacity);
    if (!isFinite(band)) band = 64;
    box.classList.toggle('band', band > 0);
    box.style.setProperty('--band', String(Math.min(100, Math.max(0, band)) / 100));
    wrap.classList.toggle('on', !!content);
    if (!content) return;   // giữ chữ cũ để mờ dần, không nháy khung rỗng
    text.textContent = content;
    text.style.fontFamily = state.fontFamily ? "'" + String(state.fontFamily).replace(/['"\\]/g, '') + "', 'Segoe UI', sans-serif" : '';
    fit();
  }

  var events = new EventSource('/events');
  events.onmessage = function (e) {
    try { render(JSON.parse(e.data)); } catch (err) { /* gói hỏng: bỏ qua */ }
  };
  // App tắt: ẩn phụ đề để không kẹt chữ cũ trên sóng.
  events.onerror = function () { wrap.classList.remove('on'); };
  window.addEventListener('resize', fit);
  if (document.fonts && document.fonts.addEventListener) document.fonts.addEventListener('loadingdone', fit);
}());
