// Trang phụ đề dưới: nhận trạng thái qua SSE, co chữ để khối không cao quá 1/3 khung hình.
(function () {
  'use strict';
  var wrap = document.getElementById('wrap');
  var box = document.getElementById('box');
  var text = document.getElementById('text');
  var SIZES = { s: 4.2, m: 5.2, l: 6.4 };   // % chiều cao khung hình
  var MAX_HEIGHT = 0.34;
  var last = { text: '', size: 'm' };
  if (/[?&]chroma=1/.test(location.search)) document.documentElement.classList.add('chroma');

  function fit() {
    var size = (SIZES[last.size] || SIZES.m) * window.innerHeight / 100;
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
    box.classList.toggle('band', state.band !== false);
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
