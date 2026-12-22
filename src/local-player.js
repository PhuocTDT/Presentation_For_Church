/* Trình phát video đã tải, dùng chung cho Screen Monitor (index.html) và Screen Live (live.html).
 * Nhận cùng tên lệnh và báo cùng mã trạng thái như trình phát YouTube nhúng (1 phát, 2 tạm dừng, 3 đệm, 0 hết),
 * nên các nút điều khiển sẵn có dùng được nguyên, không cần mạng.
 */
(function (root) {
  'use strict';

  function createLocalPlayer(url, opts) {
    opts = opts || {};
    if (typeof url !== 'string' || url.indexOf('file:') !== 0) return null;   // chỉ phát file trên máy
    var onState = opts.onState || function () {};
    var v = document.createElement('video');
    var lastTick = 0;
    var dead = false;
    v.playsInline = true;
    v.preload = 'auto';
    v.muted = !!opts.muted;
    var report = function (state, err) {
      if (!dead) onState(state, v.currentTime || 0, isFinite(v.duration) ? v.duration : 0, err || 0);
    };
    v.addEventListener('loadedmetadata', function () {
      var start = Math.max(0, Number(opts.start) || 0);
      if (start > 0 && start < v.duration) v.currentTime = start;
      report(v.paused ? -1 : 1);
    });
    v.addEventListener('playing', function () { report(1); });
    v.addEventListener('pause', function () { if (!v.ended) report(2); });
    v.addEventListener('waiting', function () { report(3); });
    v.addEventListener('ended', function () { report(0); });
    v.addEventListener('error', function () { report(-1, 5); });
    v.addEventListener('timeupdate', function () {
      var now = Date.now();
      if (now - lastTick > 500) { lastTick = now; report(v.paused ? 2 : 1); }
    });
    v.src = url;
    var play = function () { var p = v.play(); if (p && p.catch) p.catch(function () {}); };
    play();
    return {
      el: v,
      command: function (func, args) {
        var a = args && args[0];
        if (func === 'playVideo') play();
        else if (func === 'pauseVideo') v.pause();
        else if (func === 'mute') v.muted = true;
        else if (func === 'unMute') v.muted = false;
        else if (func === 'seekTo') v.currentTime = Math.max(0, Number(a) || 0);
        else if (func === 'setVolume') v.volume = Math.max(0, Math.min(1, (Number(a) || 0) / 100));
      },
      destroy: function () {
        dead = true;
        v.pause();
        v.removeAttribute('src');
        v.load();
        v.remove();
      }
    };
  }

  root.createLocalPlayer = createLocalPlayer;
}(typeof self !== 'undefined' ? self : this));
