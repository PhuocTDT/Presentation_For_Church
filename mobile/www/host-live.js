/* Thay preload.js của Electron cho live.html trên Android. Nhận lệnh { ch, data } từ:
 *   - vỏ Android (màn TV): window.PFCTV.onmessage
 *   - bảng điều khiển (khung xem trước / khung theo dõi): postMessage cùng origin */
(function () {
  'use strict';
  var handlers = {}, bridge = window.PFCTV || null;
  function on(ch) { return function (cb) { handlers[ch] = cb; }; }
  function deliver(raw) {
    var m = raw;
    if (typeof m === 'string') { try { m = JSON.parse(m); } catch (e) { return; } }
    if (m && typeof m === 'object' && handlers[m.ch]) handlers[m.ch](null, m.data);
  }
  function report(msg) {
    if (bridge) bridge.postMessage(JSON.stringify(msg));
    else if (window.parent !== window) window.parent.postMessage(msg, location.origin);
  }
  if (bridge) bridge.onmessage = function (e) { deliver(e.data); };
  window.addEventListener('message', function (e) {
    if (e.origin === location.origin && e.source === window.parent && window.parent !== window) deliver(e.data);
  });
  window.electronAPI = {
    onLiveUpdateContent: on('content'),
    onLiveUpdateBackground: on('background'),
    onLiveClear: on('clear'),
    onLiveYoutube: on('youtube'),
    onLiveFrameHint: on('frame-hint'),
    onLiveRefreshCustomFonts: on('fonts'),
    closeLiveWindow: function () {},
    loadCustomFonts: function () {   // font người dùng đã nhập, nằm trong máy
      return fetch('/userfonts/index.json', { cache: 'no-store' }).then(function (r) { return r.ok ? r.json() : []; }).then(function (l) {
        return l.map(function (f) { return { displayName: f.replace(/\.[^.]+$/, ''), url: '/userfonts/' + encodeURIComponent(f), format: /\.otf$/i.test(f) ? 'opentype' : 'truetype' }; });
      }).catch(function () { return []; });
    },
    youtubeReportState: function (s) { report({ ev: 'yt', state: s }); }
  };
  window.addEventListener('load', function () { report({ ev: 'ready' }); });
}());
