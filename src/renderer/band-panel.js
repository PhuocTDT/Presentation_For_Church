/* Tách từ index.html (CSP không cho script viết thẳng trong trang). */
(function () {
  'use strict';
  var api = window.electronAPI && window.electronAPI.bandComm;
  var $ = function (id) { return document.getElementById(id); };
  var panel = $('bandPanel'), tab = $('bandPanelTab');
  if (!api || !panel) { if (tab) tab.style.display = 'none'; return; }

  var running = false, replies = [], unread = 0;
  var readyShown = false, lastQrText = '';

  // Dòng số người online cố định dưới header (chỉ hiện khi dùng skin giao diện — xem ui-themes.css)
  function updateBpOnlineLine(n) { var el = $('bpOnlineLine'); if (el) el.textContent = n + ' thành viên đang online'; }
  // Skin: tiêu đề khung = TÊN PHÒNG (Cổ điển: giữ "Kênh Band")
  // Hiển thị tên phòng KHÔNG kèm chữ "Channel" ở cuối ("Phước Hạnh Channel" → "Phước Hạnh"); tên chỉ có mỗi "Channel" thì giữ nguyên.
  function bandDisplayName(n) { n = String(n || '').trim(); var s = n.replace(/\s+channel\s*$/i, '').trim(); return s || n; }
  window.__bandDisplayName = bandDisplayName;
  function refreshBandTitle() {
    var t = document.querySelector('#bandPanel .bp-title'); if (!t) return;
    if (!document.documentElement.hasAttribute('data-ui-skin')) { t.textContent = 'Kênh Band'; return; }
    api.getConfig().then(function (cfg) { var n = cfg && cfg.room && cfg.room.name; t.textContent = n ? bandDisplayName(n) : 'Kênh Band'; }).catch(function () {});
  }
  window.__bandRefreshTitle = refreshBandTitle;
  updateBpOnlineLine(0); refreshBandTitle();

  function revealPanel() {
    panel.classList.add('open');
    document.body.classList.add('bp-open');
  }
  // Gate đăng nhập operator (bản cài mới, xem gate script + main.js) — check
  // trước khi thật sự mở panel; window.__bandGateCheck là no-op nếu không
  // cần gate (bản cài cũ) hoặc đã đăng nhập rồi, nên đường thường không đổi gì.
  function openPanel() {
    if (window.__bandGateCheck) { window.__bandGateCheck(reallyOpenPanel); }
    else { reallyOpenPanel(); }
  }
  function reallyOpenPanel() {
    revealPanel();
    tab.classList.remove('has-unread', 'has-alert'); unread = 0;
    api.getStatus().then(applyStatus).catch(function () {});
  }
  function closePanel() {
    panel.classList.remove('open');
    document.body.classList.remove('bp-open');
  }
  function togglePanel() { panel.classList.contains('open') ? closePanel() : openPanel(); }

  // Resizable width — drag the right edge; persisted like the app's other columns.
  (function () {
    var KEY = 'bandcomm.width';
    try {
      var w0 = parseInt(localStorage.getItem(KEY), 10);
      if (w0 >= 260 && w0 <= 720) document.documentElement.style.setProperty('--bp-w', w0 + 'px');
    } catch (e) {}
    var rz = $('bpResize'), active = false;
    rz.addEventListener('mousedown', function (e) {
      e.preventDefault(); active = true; rz.classList.add('drag');
      document.body.style.cursor = 'ew-resize'; document.body.style.userSelect = 'none';
    });
    window.addEventListener('mousemove', function (e) {
      if (!active) return;
      var w = Math.min(720, Math.max(260, e.clientX));
      document.documentElement.style.setProperty('--bp-w', w + 'px');
    });
    window.addEventListener('mouseup', function () {
      if (!active) return;
      active = false; rz.classList.remove('drag');
      document.body.style.cursor = ''; document.body.style.userSelect = '';
      try {
        var w = parseInt(getComputedStyle(document.documentElement).getPropertyValue('--bp-w'), 10);
        if (w) localStorage.setItem(KEY, w);
      } catch (e) {}
    });
  })();

  tab.addEventListener('click', openPanel);
  // Nút "Mở Bảng Điều Khiển Kênh Band" trong Cài đặt
  window.toggleBandPanel = function (show) { if (show === false) closePanel(); else openPanel(); };
  $('bpClose').addEventListener('click', closePanel);
  api.onTogglePanel(function () { togglePanel(); });
  document.addEventListener('keydown', function (e) {
    if (e.key === 'Escape' && panel.classList.contains('open') && panel.contains(document.activeElement)) closePanel();
  });

  // GĐ2: chỉ còn 1 URL duy nhất — trang join cố định trên cloud
  // (comm/mobile/ phục vụ từ cloud/worker, xem worker.js's route /m/…),
  // kèm ID phòng qua ?room=. Không còn IP LAN/worship.local/Public URL
  // rời rạc như LAN cũ (band-comm-plan.md §14) — mọi mạng (WiFi hội thánh
  // lẫn 4G) đều vào được CÙNG 1 link.
  var APP = window.AppConfig, SUPPORT = APP.SUPPORT;
  var currentRoomCode = '';
  function mobileJoinUrl(code) {
    return code ? APP.mobileUrl(code) : '';
  }

  function doToggle() {
    $('bpToggle').disabled = true;
    (running ? api.stop() : api.start()).then(function (st) { $('bpToggle').disabled = false; applyStatus(st); })
      .catch(function (err) { $('bpToggle').disabled = false; addFeed('sys', '', 'Không mở được kênh: ' + (err && err.message || err)); });
  }
  $('bpToggle').addEventListener('click', doToggle);

  // Hỗ trợ kỹ thuật: chỉ hiện 3 kênh liên hệ, người dùng tự chọn —
  // không tự động hoá gì thêm, mình chỉ hỗ trợ khi họ chủ động liên hệ.
  function openExternalLink(url) {
    if (window.electronAPI && window.electronAPI.openExternal) window.electronAPI.openExternal(url);
  }
  $('bpSupportBtn').addEventListener('click', function () {
    var menu = $('bpSupportMenu');
    var show = menu.classList.contains('bp-hidden');
    if (show) {
      // Đuôi bong bóng neo dưới góc trái nút -> thân bong bóng giãn sang
      // phải, có thể lồi ra ngoài khung popup Kết nối (chủ ý).
      var r = $('bpSupportBtn').getBoundingClientRect();
      menu.style.left = Math.round(r.left - 22) + 'px';
      menu.style.top = Math.round(r.bottom + 14) + 'px';
    }
    menu.classList.toggle('bp-hidden', !show);
  });
  $('bpSupportEmail').textContent = '✉️ Email: ' + SUPPORT.email;
  $('bpSupportZalo').textContent = '💬 Zalo: ' + SUPPORT.zalo.replace(/^(\+84)/, '$1 ');
  $('bpSupportEmail').addEventListener('click', function () {
    openExternalLink('mailto:' + SUPPORT.email + '?subject=' + encodeURIComponent('Hỗ trợ Phần Mềm Worship'));
  });
  $('bpSupportZalo').addEventListener('click', function () { openExternalLink('https://zalo.me/' + SUPPORT.zalo.replace('+', '')); });
  $('bpSupportFb').addEventListener('click', function () { openExternalLink(SUPPORT.facebook); });

  // Tạo lại mật khẩu phòng — không ảnh hưởng máy đã join (token riêng),
  // chỉ chặn người mới dùng mật khẩu cũ. Chữ+số (bỏ ký tự dễ nhầm
  // 0/O/1/l/I) thay vì PIN 4 số cũ — cùng charset với randomRoomPassword()
  // ở src/band-comm/store.js (renderer không require() được module đó,
  // xem CLAUDE.md, nên khai lại ở đây).
  function genRoomPassword() {
    var chars = 'abcdefghijkmnpqrstuvwxyzABCDEFGHJKLMNPQRSTUVWXYZ23456789';
    var buf = new Uint32Array(6);
    (window.crypto || window.msCrypto).getRandomValues(buf);
    var out = '';
    for (var i = 0; i < buf.length; i++) out += chars[buf[i] % chars.length];
    return out;
  }
  $('bpPasswordReload').addEventListener('click', async function () {
    if (!(await askConfirm('Tạo mật khẩu mới cho phòng? Máy đã kết nối không bị ảnh hưởng, người vào sau phải dùng mật khẩu mới.', { okText: 'Tạo mới' }))) return;
    var btn = this;
    btn.classList.remove('spin'); void btn.offsetWidth; btn.classList.add('spin');
    setTimeout(function () { btn.classList.remove('spin'); }, 500);
    api.getConfig().then(function (cfg) {
      var room = Object.assign({}, cfg.room, { password: genRoomPassword() });
      return api.saveConfig(Object.assign({}, cfg, { room: room }));
    }).then(function (saved) {
      var password = (saved && saved.room && saved.room.password) || '—';
      $('bpPassword').textContent = password;
      addFeed('sys', '', 'Đã tạo mật khẩu mới: ' + password);
    }).catch(function () {});
  });

  // Link trang soạn setlist (/setlist/?room=<MÃ PHÒNG>, phục vụ từ Worker cloud,
  // xem comm/setlist/) — hoạt động dù laptop tắt hẳn. Dùng MÃ PHÒNG (room.code),
  // KHÔNG phải cloudRoomId: relay/KV định tuyến theo mã phòng, link cũ dùng
  // cloudRoomId (UUID) nên mở ra thư viện rỗng. Lấy qua getConfig(), không cần
  // server đang chạy để hiện link này.
  function refreshComposerLink() {
    var input = $('bpComposerLink');
    if (!input) return;
    api.getConfig().then(function (cfg) {
      var roomId = (cfg && cfg.room && cfg.room.code) || (cfg && cfg.cloudRoomId);
      input.value = roomId ? APP.setlistUrl(roomId) : '';
    }).catch(function () {});
  }
  refreshComposerLink();

  // ---- chord-sheet gallery (operator uploads & bulk manages; phones view & upload) ----
  var selectedGalIds = new Set();
  var currentGalImages = [];

  function updateGalToolbar() {
    var total = currentGalImages.length;
    var selCount = selectedGalIds.size;
    var countEl = $('bpGalCount');
    if (countEl) countEl.textContent = '(' + total + ' ảnh)';
    var selBar = $('bpGalSelectBar');
    if (selBar) selBar.style.display = total > 0 ? 'flex' : 'none';
    var delSelBtn = $('bpGalDeleteSelected');
    if (delSelBtn) delSelBtn.style.display = selCount > 0 ? 'inline-flex' : 'none';
    var selCountEl = $('bpGalSelectedCount');
    if (selCountEl) selCountEl.textContent = selCount;
    var delAllBtn = $('bpGalDeleteAll');
    if (delAllBtn) delAllBtn.style.display = total > 1 ? 'inline-flex' : 'none';
    var selAllChk = $('bpGalSelectAll');
    if (selAllChk) {
      selAllChk.checked = total > 0 && selCount === total;
      selAllChk.indeterminate = selCount > 0 && selCount < total;
    }
  }

  // Sắp xếp thứ tự ảnh hợp âm (thứ tự dùng chung cả phòng: điện thoại + máy chiếu thấy đổi theo).
  // Đổi chỗ bằng ▲▼ hoặc kéo-thả; gửi cả danh sách id mới qua IPC galleryReorder (relay
  // giữ ảnh nào bị thiếu id ở cuối nên không bao giờ làm mất ảnh).
  function applyGalOrder(ids) {
    api.galleryReorder(ids).then(function (res) {
      if (res && res.error) { showOperatorToast('Không đổi được thứ tự: ' + res.error, 'error'); api.galleryList().then(renderGal).catch(function () {}); return; }
      renderGal(res);
    }).catch(function (err) {
      showOperatorToast('Không đổi được thứ tự ảnh: ' + ((err && err.message) || err), 'error');
      api.galleryList().then(renderGal).catch(function () {});
    });
  }
  function moveGal(fromIdx, toIdx) {
    if (fromIdx === toIdx || toIdx < 0 || toIdx >= currentGalImages.length) return;
    var ids = currentGalImages.map(function (x) { return x.id; });
    var moved = ids.splice(fromIdx, 1)[0];
    ids.splice(toIdx, 0, moved);
    applyGalOrder(ids);
  }

  function renderGal(m) {
    var list = $('bpGalList'); if (!list) return;
    list.textContent = '';
    var imgs = (m && m.images) || [];
    currentGalImages = imgs;

    var validIds = new Set(imgs.map(function (x) { return x.id; }));
    var newSelected = new Set();
    selectedGalIds.forEach(function (id) {
      if (validIds.has(id)) newSelected.add(id);
    });
    selectedGalIds = newSelected;
    updateGalToolbar();

    if (!imgs.length) {
      var e = document.createElement('div');
      e.className = 'empty';
      e.textContent = 'Chưa có ảnh hợp âm nào. Nhấn "+ Thêm ảnh" để tải lên.';
      list.appendChild(e);
      return;
    }

    imgs.forEach(function (im, idx) {
      var row = document.createElement('div');
      row.className = 'gi' + (selectedGalIds.has(im.id) ? ' selected' : '');
      row.dataset.id = im.id;

      var chk = document.createElement('input');
      chk.type = 'checkbox';
      chk.className = 'chk';
      chk.checked = selectedGalIds.has(im.id);
      chk.addEventListener('change', function (e) {
        e.stopPropagation();
        if (chk.checked) {
          selectedGalIds.add(im.id);
          row.classList.add('selected');
        } else {
          selectedGalIds.delete(im.id);
          row.classList.remove('selected');
        }
        updateGalToolbar();
      });

      var num = document.createElement('span');
      num.className = 'idx';
      num.textContent = (idx + 1) + '.';

      var nm = document.createElement('span');
      nm.className = 'nm';
      nm.textContent = im.name || im.id;
      nm.title = im.name || im.id;

      var rm = document.createElement('button');
      rm.className = 'rm';
      rm.type = 'button';
      rm.textContent = '×';
      rm.title = 'Xoá ảnh này';
      rm.addEventListener('click', async function (e) {
        e.stopPropagation();
        if (!(await askConfirm('Xác nhận xoá ảnh hợp âm "' + (im.name || im.id) + '"?', { danger: true, okText: 'Xoá' }))) return;
        selectedGalIds.delete(im.id);
        api.galleryRemove(im.id)
          .then(function (res) {
            renderGal(res);
            showOperatorToast('Đã xoá 1 ảnh hợp âm.', 'success');
          })
          .catch(function (err) {
            alert('Không xoá được ảnh: ' + (err && err.message || err));
          });
      });

      var mvUp = document.createElement('button');
      mvUp.className = 'mv'; mvUp.type = 'button'; mvUp.textContent = '▲'; mvUp.title = 'Đưa lên'; mvUp.disabled = idx === 0;
      mvUp.addEventListener('click', function (e) { e.stopPropagation(); moveGal(idx, idx - 1); });
      var mvDn = document.createElement('button');
      mvDn.className = 'mv'; mvDn.type = 'button'; mvDn.textContent = '▼'; mvDn.title = 'Đưa xuống'; mvDn.disabled = idx === imgs.length - 1;
      mvDn.addEventListener('click', function (e) { e.stopPropagation(); moveGal(idx, idx + 1); });

      // Kéo-thả: kéo hàng này thả lên hàng khác để đổi vị trí
      row.draggable = true;
      row.addEventListener('dragstart', function (e) {
        row.classList.add('dragging');
        try { e.dataTransfer.effectAllowed = 'move'; e.dataTransfer.setData('text/plain', String(idx)); } catch (x) {}
      });
      row.addEventListener('dragend', function () { row.classList.remove('dragging'); });
      row.addEventListener('dragover', function (e) { e.preventDefault(); row.classList.add('dragover'); });
      row.addEventListener('dragleave', function () { row.classList.remove('dragover'); });
      row.addEventListener('drop', function (e) {
        e.preventDefault(); row.classList.remove('dragover');
        var from = parseInt((e.dataTransfer && e.dataTransfer.getData('text/plain')) || '', 10);
        if (!isNaN(from)) moveGal(from, idx);
      });

      row.appendChild(chk);
      row.appendChild(num);
      row.appendChild(nm);
      row.appendChild(mvUp);
      row.appendChild(mvDn);
      row.appendChild(rm);
      list.appendChild(row);
    });
  }

  var selAllEl = $('bpGalSelectAll');
  if (selAllEl) {
    selAllEl.addEventListener('change', function () {
      var isChecked = selAllEl.checked;
      if (isChecked) {
        currentGalImages.forEach(function (im) { selectedGalIds.add(im.id); });
      } else {
        selectedGalIds.clear();
      }
      renderGal({ images: currentGalImages });
    });
  }

  var delSelBtn = $('bpGalDeleteSelected');
  if (delSelBtn) {
    delSelBtn.addEventListener('click', async function () {
      var ids = Array.from(selectedGalIds);
      if (!ids.length) return;
      if (!(await askConfirm('Bạn có chắc chắn muốn xoá ' + ids.length + ' ảnh hợp âm đã chọn?', { danger: true, okText: 'Xoá' }))) return;
      delSelBtn.disabled = true;
      var call = (api && typeof api.galleryRemoveMany === 'function')
        ? api.galleryRemoveMany(ids)
        : Promise.all(ids.map(function (id) { return api.galleryRemove(id); }));
      Promise.resolve(call)
        .then(function (res) {
          delSelBtn.disabled = false;
          selectedGalIds.clear();
          if (res && res.images) {
            renderGal(res);
          } else {
            api.galleryList().then(renderGal).catch(function () {});
          }
          showOperatorToast('Đã xoá ' + ids.length + ' ảnh hợp âm.', 'success');
        })
        .catch(function (err) {
          delSelBtn.disabled = false;
          alert('Lỗi khi xoá ảnh: ' + (err && err.message || err));
        });
    });
  }

  var delAllBtn = $('bpGalDeleteAll');
  if (delAllBtn) {
    delAllBtn.addEventListener('click', async function () {
      var total = currentGalImages.length;
      if (!total) return;
      if (!(await askConfirm('CẢNH BÁO: Bạn có chắc chắn muốn xoá TOÀN BỘ ' + total + ' ảnh hợp âm?', { danger: true, okText: 'Xoá tất cả' }))) return;
      delAllBtn.disabled = true;
      var call = (api && typeof api.galleryClear === 'function')
        ? api.galleryClear()
        : api.galleryRemoveMany(currentGalImages.map(function (x) { return x.id; }));
      Promise.resolve(call)
        .then(function (res) {
          delAllBtn.disabled = false;
          selectedGalIds.clear();
          if (res && res.images) {
            renderGal(res);
          } else {
            api.galleryList().then(renderGal).catch(function () {});
          }
          showOperatorToast('Đã xoá toàn bộ ảnh hợp âm.', 'success');
        })
        .catch(function (err) {
          delAllBtn.disabled = false;
          alert('Lỗi khi xoá tất cả ảnh: ' + (err && err.message || err));
        });
    });
  }

  function downscaleImg(file, cb) {
    var img = new Image();
    img.onload = function () {
      var max = 1400, w = img.naturalWidth, h = img.naturalHeight;
      if (w > max || h > max) { var s = max / Math.max(w, h); w = Math.round(w * s); h = Math.round(h * s); }
      var c = document.createElement('canvas'); c.width = w; c.height = h;
      c.getContext('2d').drawImage(img, 0, 0, w, h);
      try { cb(c.toDataURL('image/jpeg', 0.82)); } catch (e) {}
      URL.revokeObjectURL(img.src);
    };
    img.onerror = function () { URL.revokeObjectURL(img.src); };
    img.src = URL.createObjectURL(file);
  }
  $('bpGalInput').addEventListener('change', function (ev) {
    var files = Array.prototype.slice.call(ev.target.files || []);
    ev.target.value = '';
    if (!files.length) return;
    showOperatorToast('Đang tải lên ' + files.length + ' ảnh hợp âm...', 'info');
    files.forEach(function (f) {
      downscaleImg(f, function (dataUrl) {
        api.galleryAdd({ name: f.name, ext: '.jpg', dataB64: dataUrl })
          .then(function (res) {
            // fetch() không reject khi server trả lỗi (400 "Ảnh quá lớn"...)
            // — trước đây .catch() rỗng nên lỗi này (và lỗi mạng thật) đều
            // bị nuốt im lặng, operator tưởng ảnh đã lên mà thực ra không.
            if (res && res.error) { showOperatorToast('Không tải lên được "' + f.name + '": ' + res.error, 'error'); return; }
            renderGal(res);
            showOperatorToast('Đã thêm ảnh "' + f.name + '".', 'success');
          })
          .catch(function () {
            showOperatorToast('Không tải lên được "' + f.name + '" (mất kết nối?).', 'error');
          });
      });
    });
  });

  // Người đang kết nối + kick/block — tách riêng API admin (có profileId)
  // khỏi envelope 'presence' công khai (chỉ clientId+name, không đủ để
  // kick/block đúng người) — xem room-relay.js's handleAdminPresence().
  function renderOnlineList(clients) {
    var wrap = $('bpOnlineList'); if (!wrap) return;
    wrap.textContent = '';
    if (!clients || !clients.length) {
      var e = document.createElement('div'); e.className = 'empty'; e.textContent = 'Chưa có ai kết nối.';
      wrap.appendChild(e); return;
    }
    clients.forEach(function (c) {
      var row = document.createElement('div'); row.className = 'gi';
      var nm = document.createElement('span'); nm.className = 'nm'; nm.textContent = c.name || 'Ẩn danh';
      row.appendChild(nm);
      var kickBtn = document.createElement('button');
      kickBtn.type = 'button'; kickBtn.className = 'act'; kickBtn.textContent = 'Kick';
      kickBtn.title = 'Ngắt kết nối ngay — vẫn vào lại được sau';
      kickBtn.addEventListener('click', async function () {
        if (!(await askConfirm('Ngắt kết nối "' + (c.name || 'Ẩn danh') + '" khỏi phòng?', { okText: 'Ngắt kết nối' }))) return;
        api.kickClient(c.clientId).then(function () { refreshOnlineList(); });
      });
      row.appendChild(kickBtn);
      var blockBtn = document.createElement('button');
      blockBtn.type = 'button'; blockBtn.className = 'act block'; blockBtn.textContent = 'Chặn';
      blockBtn.title = 'Ngắt kết nối và cấm quay lại phòng này trong 3 ngày';
      blockBtn.addEventListener('click', async function () {
        if (!(await askConfirm('Chặn "' + (c.name || 'Ẩn danh') + '" khỏi phòng này trong 3 ngày? Bạn vẫn bỏ chặn sớm hơn được bất cứ lúc nào.', { danger: true, okText: 'Chặn' }))) return;
        api.blockClient(c.clientId).then(function () { refreshOnlineList(); refreshBlockedList(); });
      });
      row.appendChild(blockBtn);
      wrap.appendChild(row);
    });
  }
  function refreshOnlineList() {
    if (!api.presenceList) return;
    api.presenceList().then(renderOnlineList).catch(function () {});
  }

  function renderBlockedList(blocked) {
    var wrap = $('bpBlockedList'); if (!wrap) return;
    wrap.textContent = '';
    var section = $('bpBlockedSection');
    if (section) section.classList.toggle('bp-hidden', !blocked || !blocked.length);
    if ($('bpBlockedCount')) $('bpBlockedCount').textContent = '(' + ((blocked && blocked.length) || 0) + ')';
    (blocked || []).forEach(function (b) {
      var row = document.createElement('div'); row.className = 'gi';
      var nm = document.createElement('span'); nm.className = 'nm'; nm.textContent = b.name || 'Ẩn danh';
      row.appendChild(nm);
      if (b.expiresAt) {
        var w = document.createElement('span'); w.className = 'bwhen'; w.textContent = 'Hết hạn ' + fmtDateShort(b.expiresAt);
        row.appendChild(w);
      }
      var unblockBtn = document.createElement('button');
      unblockBtn.type = 'button'; unblockBtn.className = 'act unblock'; unblockBtn.textContent = 'Bỏ chặn';
      unblockBtn.addEventListener('click', function () {
        api.unblockProfile(b.profileId).then(function () { refreshBlockedList(); });
      });
      row.appendChild(unblockBtn);
      wrap.appendChild(row);
    });
  }
  function refreshBlockedList() {
    if (!api.blockedList) return;
    api.blockedList().then(renderBlockedList).catch(function () {});
  }
  function fmtDateShort(ts) {
    try { var d = new Date(ts); return d.toLocaleDateString('vi-VN', { day: '2-digit', month: '2-digit' }); } catch (e) { return ''; }
  }

  // Danh sách "Đang kết nối" thu gọn mặc định (tiết kiệm không gian) —
  // bấm icon mắt để mở/đóng, chỉ fetch lúc thật sự mở ra xem.
  $('bpOnlineToggle') && $('bpOnlineToggle').addEventListener('click', function () {
    var show = $('bpOnlineSection').classList.contains('bp-hidden');
    $('bpOnlineSection').classList.toggle('bp-hidden', !show);
    $('bpOnlineToggle').classList.toggle('active', show);
    if (show) refreshOnlineList();
  });

  // "Kết nối" opens the connection info as a popup over the whole app.
  function openConnModal() {
    refreshWhoami();
    refreshQr(); api.galleryList().then(renderGal).catch(function () {});
    refreshBlockedList();
    // Luôn đóng lại danh sách "Đang kết nối" mỗi lần mở popup — nhất quán,
    // không giữ trạng thái mở/đóng lần trước.
    if ($('bpOnlineSection')) $('bpOnlineSection').classList.add('bp-hidden');
    if ($('bpOnlineToggle')) $('bpOnlineToggle').classList.remove('active');
    $('bpConn').classList.remove('bp-hidden');
  }
  function closeConnModal() { $('bpConn').classList.add('bp-hidden'); }
  $('bpDetailsToggle').addEventListener('click', openConnModal);
  $('bpLogoutBtn').addEventListener('click', doOperatorLogout);
  $('bpConnClose').addEventListener('click', closeConnModal);
  $('bpConn').addEventListener('click', function (e) { if (e.target === $('bpConn')) closeConnModal(); });
  document.addEventListener('keydown', function (e) {
    if (e.key === 'Escape' && !$('bpConn').classList.contains('bp-hidden')) closeConnModal();
  });

  function refreshQr() {
    var url = mobileJoinUrl(currentRoomCode);
    renderQr(url);
    $('bpHost').textContent = url || '—';
  }

  function renderQr(url) {
    var el = $('bpQr');
    if (!el) return;
    if (!url) {
      el.removeAttribute('src');
      el.style.display = 'none';
      return;
    }
    el.dataset.url = url;
    if (url === lastQrText && el.getAttribute('src')) {
      el.style.display = 'block';
      return;
    }
    lastQrText = url;
    try {
      var qr = qrcode(0, 'M');
      qr.addData(url);
      qr.make();
      el.src = qr.createDataURL(4, 8);
      el.style.display = 'block';
    } catch (e) {
      el.removeAttribute('src');
      el.style.display = 'none';
    }
  }

  // Đăng xuất tài khoản operator (Cognito): xoá phiên, dừng Kênh Band, mở lại hộp đăng nhập. Cần khi đăng nhập nhầm
  // email, hoặc relay từ chối vì tài khoản không phải chủ phòng ("Sai admin secret").
  function refreshWhoami() {
    if (!api.operatorAuth || !api.operatorAuth.getStatus) return;
    api.operatorAuth.getStatus().then(function (st) {
      var t = (st && st.loggedIn && st.email) ? 'Đang đăng nhập bằng: ' + st.email : '';
      ['bpWhoami', 'bpWhoamiConn'].forEach(function (id) { var e = $(id); if (e) e.textContent = t; });
    }).catch(function () {});
  }
  async function doOperatorLogout() {
    if (!api.operatorAuth || !api.operatorAuth.logout) return;
    if (!(await askConfirm('Đăng xuất tài khoản operator? Kênh Band sẽ dừng; bạn cần đăng nhập lại để dùng tiếp.', { okText: 'Đăng xuất' }))) return;
    api.operatorAuth.logout().then(function () {
      hideBandError();
      closeConnModal();
      applyStatus({});
      refreshWhoami();
      if (window.__bandGateCheck) window.__bandGateCheck(reallyOpenPanel); // mở hộp đăng nhập
    }).catch(function () { showOperatorToast('Không đăng xuất được, thử lại.', 'error'); });
  }

  var errAutoOpened = false;
  function showBandError(err) {
    var box = $('bpError');
    box.classList.remove('bp-hidden');
    box.innerHTML =
      '<b>Kênh KHÔNG khởi chạy được</b>' +
      (err.code ? 'Mã lỗi: <code>' + escapeHtml(err.code) + '</code><br>' : '') +
      (err.hint ? err.hint : '') +
      '<pre>' + escapeHtml(err.message || '') + (err.port ? '  (cổng ' + escapeHtml(err.port) + ')' : '') + '</pre>' +
      '<div class="whoami" id="bpWhoami"></div>' +
      '<button class="retry" type="button" data-act="retry">Thử lại</button>' +
      '<button class="retry alt" type="button" data-act="logout">Đăng xuất / đổi tài khoản</button>';
    box.querySelector('[data-act="retry"]').addEventListener('click', function () {
      box.querySelector('[data-act="retry"]').disabled = true;
      api.start().then(applyStatus).catch(function () {});
    });
    box.querySelector('[data-act="logout"]').addEventListener('click', doOperatorLogout);
    refreshWhoami();
    // Auto-open once so the operator can't miss it — but never fight a manual close.
    if (!errAutoOpened) { errAutoOpened = true; revealPanel(); }
  }
  function hideBandError() { $('bpError').classList.add('bp-hidden'); $('bpError').textContent = ''; errAutoOpened = false; }

  function applyStatus(st) {
    st = st || {};
    running = !!st.running;
    $('bpToggle').textContent = running ? 'Dừng' : 'Bắt đầu';
    $('bpToggle').className = 'bp-btn ' + (running ? 'stop' : 'go');
    $('bpDot').className = 'bp-dot' + (running ? ' on' : (st.error ? ' off' : ''));

    if (st.error) { showBandError(st.error); } else { hideBandError(); }

    $('bpToggle').disabled = false;
    $('bpDetailsToggle').classList.toggle('bp-hidden', !running);
    $('bpRoomCode').textContent = st.code || '—';
    $('bpPassword').textContent = st.password || '—';
    $('bpCount').textContent = (st.clients ? st.clients.length : 0);
    updateBpOnlineLine(st.clients ? st.clients.length : 0);

    // Nhắc đổi mật khẩu sau 1 thời gian dùng — không tự hết hạn, chỉ có
    // nút 🔄 thủ công, nên dễ quên nếu không ai nhắc.
    (function () {
      var hint = $('bpPasswordHint');
      var days = st.passwordSetAt ? Math.floor((Date.now() - st.passwordSetAt) / 86400000) : 0;
      if (days >= 7) {
        hint.textContent = 'Mật khẩu này đã dùng ' + days + ' ngày — cân nhắc bấm 🔄 để đổi mật khẩu mới.';
        hint.classList.remove('bp-hidden');
      } else {
        hint.classList.add('bp-hidden');
      }
    })();

    currentRoomCode = st.code || '';
    if (running) {
      refreshQr();
      $('bpEmpty').classList.add('bp-hidden');
      readyShown = true;
    } else {
      closeConnModal();
      if (!st.error) readyShown = false;
    }

    if (Array.isArray(st.operatorReplies)) { replies = st.operatorReplies; renderReplies(); }
  }

  function renderReplies() {
    var box = $('bpReplies'); box.textContent = '';
    replies.forEach(function (r) {
      var b = document.createElement('button');
      b.textContent = r;
      b.addEventListener('click', function () { doSend(r); });
      box.appendChild(b);
    });
  }

  $('bpSend').addEventListener('click', function () { doSend($('bpInput').value); $('bpInput').value = ''; });
  $('bpInput').addEventListener('keydown', function (e) { if (e.key === 'Enter') { doSend($('bpInput').value); $('bpInput').value = ''; } });
  function doSend(text) {
    text = String(text || '').trim();
    if (!text || !running) return;
    addFeed('op', 'Bạn', text);
    // api.send() giờ trả về true/false thật (đã fix relay-client.js) —
    // trước đây luôn coi như gửi thành công dù WebSocket vừa rớt mạng.
    Promise.resolve(api.send({ to: 'all', text: text })).then(function (ok) {
      if (!ok) showOperatorToast('Gửi tin không thành công (mất kết nối?). Vui lòng thử lại.', 'error');
    }).catch(function () {
      showOperatorToast('Gửi tin không thành công (mất kết nối?). Vui lòng thử lại.', 'error');
    });
  }

  api.onMessage(function (_e, env) { handle(env); });
  api.onPresence(function (_e, list) {
    $('bpCount').textContent = (list ? list.length : 0);
    updateBpOnlineLine(list ? list.length : 0);
    // Danh sách "Đang kết nối" đang mở (bấm icon mắt) -> có người vào/
    // rời/bị kick thì cập nhật luôn, không cần đóng mở lại mới thấy đúng.
    if ($('bpOnlineSection') && !$('bpOnlineSection').classList.contains('bp-hidden')) refreshOnlineList();
  });
  api.onServerStatus(function (_e, st) { applyStatus(st); });
  api.onSetlist && api.onSetlist(function (_e, sl) { showSetlistCard(sl); });

  // Xóa feed CHỈ trên màn hình operator này — không đụng relay/điện thoại.
  // Cố ý GIỮ seenEnvIds để tin vừa xóa không hiện lại nếu relay replay lúc
  // reconnect trong cùng phiên chạy.
  $('bpClear').addEventListener('click', async function () {
    var feed = $('bpFeed');
    var empty = $('bpEmpty');
    if (!feed.querySelector('.bp-fr, .bp-msg, .bp-slcard')) return;
    if (!(await askConfirm('Xóa toàn bộ tin trên màn hình Kênh Band? (chỉ xóa trên máy này)', { okText: 'Xóa' }))) return;
    Array.prototype.slice.call(feed.children).forEach(function (n) { if (n !== empty) n.remove(); });
    empty.textContent = running ? 'Đã xóa. Tin mới sẽ hiện ở đây.' : 'Bấm "Bắt đầu" rồi cho band mở địa chỉ + nhập mật khẩu phòng.';
    empty.classList.remove('bp-hidden');
    tab.classList.remove('has-unread', 'has-alert'); unread = 0;
    $('bandPanelTabCount').textContent = '0';
  });

  function showOperatorToast(msg, type) {
    var isErr = type === 'error' || type === 'reject';
    var isOk = type === 'success' || type === 'ok';
    var banner = document.createElement('div');
    banner.className = 'operator-floating-toast';
    banner.style.cssText = 'position:fixed;bottom:24px;left:24px;background:#0f172a;color:' + (isErr ? '#f87171' : (isOk ? '#34d399' : '#38bdf8')) + ';padding:10px 18px;border-radius:10px;border:1px solid ' + (isErr ? 'rgba(239,68,68,0.5)' : (isOk ? 'rgba(16,185,129,0.5)' : 'rgba(56,189,248,0.4)')) + ';box-shadow:0 10px 30px rgba(0,0,0,0.6);z-index:99999;font-size:13px;font-weight:600;display:flex;align-items:center;gap:10px;animation:fadeIn 0.25s ease;max-width:420px;';
    banner.innerHTML = '<span>' + (isErr ? '❌' : (isOk ? '✓' : 'ℹ️')) + '</span><span>' + escHtml(msg) + '</span><button style="background:none;border:none;color:#94a3b8;cursor:pointer;font-size:16px;margin-left:auto;padding:0 4px;">✕</button>';
    banner.querySelector('button').addEventListener('click', function () { banner.remove(); });
    document.body.appendChild(banner);
    setTimeout(function () { if (banner.parentElement) banner.remove(); }, 4500);
  }

  var handledSetlistIds = {};
  try {
    handledSetlistIds = JSON.parse(localStorage.getItem('band_handled_setlists') || '{}');
  } catch (e) {}

  function markSetlistHandled(id, status, reason) {
    if (!id) return;
    handledSetlistIds[id] = { status: status, reason: reason || '', ts: Date.now() };
    try {
      var keys = Object.keys(handledSetlistIds);
      if (keys.length > 100) {
        keys.sort(function(a, b) { return (handledSetlistIds[a].ts || 0) - (handledSetlistIds[b].ts || 0); });
        for (var i = 0; i < keys.length - 100; i++) delete handledSetlistIds[keys[i]];
      }
      localStorage.setItem('band_handled_setlists', JSON.stringify(handledSetlistIds));
    } catch (e) {}
  }

  // ---- setlist từ điện thoại: hiện thẻ trong feed, [Xem] / [Nạp vào Schedule] / [Từ chối] ----
  function showSetlistCard(sl) {
    if (!sl || !Array.isArray(sl.items)) return;
    var feed = $('bpFeed');
    $('bpEmpty').classList.add('bp-hidden');
    var who = (sl.from && sl.from.name) ? sl.from.name : 'Ban Hát';
    var slTitle = (sl.name && sl.name.trim()) ? sl.name.trim() : ('Setlist ' + sl.items.length + ' bài');
    var slId = sl.id || (slTitle + '_' + sl.items.length + '_' + who);

    // setlist KHÔNG nằm trong ring buffer (xem room-relay.js) nên không bị
    // dedup bằng seenEnvIds như alert/text — nhưng vẫn có thể tới 2 lần
    // (hộp thư cloud redeliver do ack thất bại, hoặc app restart trước khi
    // ack kịp gửi). Tái dùng card cũ thay vì luôn appendChild() card mới,
    // tránh hiện 2 thẻ trùng cho cùng 1 setlist trong feed.
    var card = null;
    for (var ci = 0; ci < feed.children.length; ci++) {
      if (feed.children[ci].dataset && feed.children[ci].dataset.slId === slId) { card = feed.children[ci]; break; }
    }
    var isExistingCard = !!card;
    if (!card) card = document.createElement('div');
    card.dataset.slId = slId;

    function renderCard(status, reason) {
      if (status === 'rejected') {
        card.className = 'bp-slcard rejected compact';
        card.innerHTML =
          '<div class="bp-slcard-compact-row">' +
            '<span class="bp-sl-icon">✕</span>' +
            '<div class="bp-sl-text">' +
              '<div class="bp-sl-name">Từ chối: <strong>' + escHtml(slTitle) + '</strong></div>' +
              (reason ? '<div class="bp-sl-sub">Lý do: ' + escHtml(reason) + '</div>' : '<div class="bp-sl-sub">Từ ' + escHtml(who) + '</div>') +
            '</div>' +
            '<button class="bp-btn-mini reload" data-x="reload" title="Nạp lại vào Schedule nếu từ chối nhầm">Nạp lại</button>' +
            '<button class="bp-btn-mini dismiss" data-x="dismiss" title="Ẩn thẻ">✕</button>' +
          '</div>';

        var reloadBtn = card.querySelector('[data-x="reload"]');
        if (reloadBtn) reloadBtn.addEventListener('click', function () { performLoad(true); });
        var dismissBtn = card.querySelector('[data-x="dismiss"]');
        if (dismissBtn) dismissBtn.addEventListener('click', function () { card.remove(); });
        return;
      }

      if (status === 'loaded') {
        card.className = 'bp-slcard loaded compact';
        card.innerHTML =
          '<div class="bp-slcard-compact-row">' +
            '<span class="bp-sl-icon">✓</span>' +
            '<div class="bp-sl-text">' +
              '<div class="bp-sl-name">Đã nạp: <strong>' + escHtml(slTitle) + '</strong> (' + sl.items.length + ' bài)</div>' +
              '<div class="bp-sl-sub">Từ: ' + escHtml(who) + '</div>' +
            '</div>' +
            '<button class="bp-btn-mini" data-x="view">Xem</button>' +
            '<button class="bp-btn-mini dismiss" data-x="dismiss" title="Ẩn thẻ">✕</button>' +
          '</div>' +
          '<div class="list bp-hidden"></div>';

        var listEl = card.querySelector('.list');
        listEl.textContent = sl.items.map(function (it, i) { return (i + 1) + '. ' + (it.title || it.id) + (it.webId ? '  🆕 bài mới từ web' : ''); }).join('\n');
        card.querySelector('[data-x="view"]').addEventListener('click', function () {
          listEl.classList.toggle('bp-hidden');
        });
        var dismissBtn = card.querySelector('[data-x="dismiss"]');
        if (dismissBtn) dismissBtn.addEventListener('click', function () { card.remove(); });
        return;
      }

      // Trạng thái chờ xử lý (Active)
      var newWebCount = sl.items.filter(function (it) { return it && it.webId && !libHasWebId(it.webId); }).length;
      card.className = 'bp-slcard active';
      card.innerHTML =
        '<div class="t">📋 ' + escHtml(slTitle) + ' <span style="font-size:0.75rem;font-weight:normal;color:#64748b;">(' + sl.items.length + ' bài)</span></div>' +
        '<div class="s">Gửi bởi: <strong>' + escHtml(who) + '</strong></div>' +
        (newWebCount ? '<div class="s" style="color:#6d28d9;font-weight:600;">🆕 ' + newWebCount + ' bài mới do thành viên tạo — sẽ hỏi duyệt khi bạn bấm Nạp</div>' : '') +
        '<div class="a">' +
          '<button class="bp-btn" data-x="view" title="Xem danh sách bài">Xem bài (' + sl.items.length + ')</button>' +
          '<button class="bp-btn go" data-x="load" title="Nạp vào lịch trình máy chiếu">Nạp</button>' +
          '<button class="bp-btn stop" data-x="reject" title="Từ chối nạp setlist này">Từ chối</button>' +
        '</div>' +
        '<div class="list bp-hidden"></div>';

      var listEl = card.querySelector('.list');
      listEl.textContent = sl.items.map(function (it, i) { return (i + 1) + '. ' + (it.title || it.id) + (it.webId ? '  🆕 bài mới từ web' : ''); }).join('\n');

      card.querySelector('[data-x="view"]').addEventListener('click', function () {
        listEl.classList.toggle('bp-hidden');
      });

      card.querySelector('[data-x="load"]').addEventListener('click', function () {
        performLoad(false);
      });

      card.querySelector('[data-x="reject"]').addEventListener('click', function () {
        var actionsEl = card.querySelector('.a');
        if (!actionsEl) return;
        actionsEl.style.display = 'none';

        var confirmBox = document.createElement('div');
        confirmBox.className = 'bp-reject-confirm-box';
        confirmBox.style.cssText = 'margin-top:6px;background:#fee2e2;border:1px solid #fca5a5;border-radius:6px;padding:6px 8px;display:flex;flex-direction:column;gap:5px;';
        confirmBox.innerHTML =
          '<div style="font-size:0.75rem;font-weight:700;color:#991b1b;">Xác nhận từ chối Setlist?</div>' +
          '<input type="text" class="bp-reject-reason-input" placeholder="Lý do từ chối (tùy chọn)..." style="width:100%;box-sizing:border-box;border:1px solid #fca5a5;border-radius:4px;padding:4px 6px;font-size:0.75rem;background:#fff;outline:none;color:#1e293b;" />' +
          '<div style="display:flex;gap:5px;justify-content:flex-end;">' +
            '<button class="bp-btn" data-x="cancel-reject" type="button" style="font-size:0.74rem;padding:3px 8px;">Hủy</button>' +
            '<button class="bp-btn stop" data-x="confirm-reject" type="button" style="font-size:0.74rem;padding:3px 8px;background:#dc2626;border-color:#dc2626;color:#fff;font-weight:700;">Từ chối ngay</button>' +
          '</div>';

        card.appendChild(confirmBox);

        var inputEl = confirmBox.querySelector('.bp-reject-reason-input');
        if (inputEl) inputEl.focus();

        var doExecuteReject = function () {
          var reason = (inputEl ? inputEl.value : '').trim();
          confirmBox.remove();
          markSetlistHandled(slId, 'rejected', reason);
          renderCard('rejected', reason);

          showOperatorToast('Đã từ chối nạp setlist "' + slTitle + '".', 'reject');

          var notifText = '❌ Operator đã từ chối setlist "' + slTitle + '"' + (reason ? ' (Lý do: ' + reason + ')' : '.');
          if (api && typeof api.send === 'function') {
            Promise.resolve(api.send({ to: 'all', text: notifText })).then(function (ok) {
              if (!ok) showOperatorToast('Đã từ chối, nhưng chưa báo được cho band (mất kết nối?).', 'error');
            }).catch(function () {
              showOperatorToast('Đã từ chối, nhưng chưa báo được cho band (mất kết nối?).', 'error');
            });
          }
          addFeed('sys', '', 'Đã từ chối setlist "' + slTitle + '" từ ' + who + (reason ? ' — Lý do: ' + reason : '') + '.');
        };

        confirmBox.querySelector('[data-x="confirm-reject"]').addEventListener('click', doExecuteReject);
        if (inputEl) {
          inputEl.addEventListener('keydown', function (e) {
            if (e.key === 'Enter') doExecuteReject();
            if (e.key === 'Escape') {
              confirmBox.remove();
              actionsEl.style.display = 'flex';
            }
          });
        }
        confirmBox.querySelector('[data-x="cancel-reject"]').addEventListener('click', function () {
          confirmBox.remove();
          actionsEl.style.display = 'flex';
        });
      });
    }

    function performLoad(isReload) {
      // Nạp = THAY THẾ toàn bộ Schedule. Có thay đổi chưa lưu (kể cả Schedule soạn thủ công chưa từng lưu)
      // thì hỏi Lưu / Không lưu / Hủy ở bước sau; chưa có gì cần lưu thì hỏi xác nhận như trước.
      var askFirst = isScheduleDirty() ? Promise.resolve(true)
        : askConfirm((isReload ? 'Nạp lại' : 'Nạp') + ' setlist "' + slTitle + '" — thay thế toàn bộ Schedule hiện tại?', { okText: isReload ? 'Nạp lại' : 'Nạp' });
      // Bài do thành viên TẠO MỚI trên web chưa có trong thư viện: duyệt ngay lúc nạp
      // (Duyệt = lưu vào thư viện + đưa vào Schedule; Từ chối = bỏ khỏi Schedule).
      askFirst.then(function (go) { return go ? reviewNewWebSongs(sl, slTitle) : { ok: false, skipped: [] }; }).then(function (rv) {
        if (!rv.ok) return; // operator hủy -> không nạp gì
        // Đặt SAU bước duyệt, ngay trước lúc thay thế: hủy ở đây thì không nạp, setlist vẫn chờ trên thẻ.
        return confirmSaveBeforeLeaving('nạp setlist “' + slTitle + '” (sẽ thay thế toàn bộ Schedule)').then(function (ok) {
          if (ok) finishLoad(isReload, rv);
        });
      });
    }

    function finishLoad(isReload, rv) {
      loadSetlistIntoSchedule(sl);
      markSetlistHandled(slId, 'loaded');
      renderCard('loaded');
      var loadedCount = sl.items.length - ((rv && rv.skipped) ? rv.skipped.length : 0);
      showOperatorToast('Đã nạp thành công ' + loadedCount + ' bài từ setlist "' + slTitle + '" vào Schedule.' + ((rv && rv.skipped && rv.skipped.length) ? ' Bỏ qua ' + rv.skipped.length + ' bài mới (từ chối/không còn).' : ''), 'success');
      if (api && typeof api.send === 'function') {
        var loadNotifText = isReload ? ('✅ Operator đã tiếp nhận và nạp lại setlist "' + slTitle + '" vào Schedule.') : ('✅ Operator đã nạp setlist "' + slTitle + '" vào Schedule máy chiếu.');
        Promise.resolve(api.send({ to: 'all', text: loadNotifText })).then(function (ok) {
          if (!ok) showOperatorToast('Đã nạp Schedule, nhưng chưa báo được cho band (mất kết nối?).', 'error');
        }).catch(function () {
          showOperatorToast('Đã nạp Schedule, nhưng chưa báo được cho band (mất kết nối?).', 'error');
        });
      }
    }

    var alreadyHandled = !!handledSetlistIds[slId];
    if (alreadyHandled) {
      var prev = handledSetlistIds[slId];
      renderCard(prev.status, prev.reason);
    } else {
      renderCard('active');
    }
    feed.appendChild(card);
    feed.scrollTop = feed.scrollHeight;
    // Chỉ tính "có hoạt động mới" khi đây thật sự là card mới VÀ còn cần
    // operator xử lý — card bị redeliver (đã xử lý từ trước, hoặc đang
    // update lại card đang hiện) không nên bump unread badge.
    if (!isExistingCard && !alreadyHandled) bumpUnread();
  }

  // ===== Duyệt bài mới do thành viên tạo trên web — chỉ lúc operator NẠP setlist =====
  function libHasWebId(webId) { return (songLibrary || []).some(function (s) { return s && s.origin && s.origin.webId === webId; }); }

  // Trả Promise<{ok:boolean, skipped:string[]}>. ok=false = operator hủy (không nạp gì).
  function reviewNewWebSongs(sl, slTitle) {
    var need = (sl.items || []).filter(function (it) { return it && it.webId && !libHasWebId(it.webId); });
    if (!need.length) return Promise.resolve({ ok: true, skipped: [] });
    var titles = need.map(function (it) { return it.title || 'Bài mới'; });
    if (!api || !api.songInboxPending) return Promise.resolve({ ok: true, skipped: titles });
    return api.songInboxPending().then(function (r) {
      if (r && r.error) {
        return askConfirm('Không lấy được ' + need.length + ' bài mới từ web (' + r.error + ').\nNạp setlist KHÔNG có các bài này?', { okText: 'Nạp không có các bài này' }).then(function (yes) {
          return yes ? { ok: true, skipped: titles } : { ok: false, skipped: [] };
        });
      }
      var byId = {}; ((r && r.songs) || []).forEach(function (e) { byId[e.webId] = e; });
      var entries = [], skipped = [];
      need.forEach(function (it) { if (byId[it.webId]) entries.push(byId[it.webId]); else skipped.push(it.title || 'Bài mới'); });
      if (!entries.length) return { ok: true, skipped: skipped };
      return showWebSongReview(entries, slTitle).then(function (decisions) {
        if (!decisions) return { ok: false, skipped: [] };
        var chain = Promise.resolve();
        entries.forEach(function (e) {
          chain = chain.then(function () {
            var d = decisions[e.webId] || { action: 'reject' };
            if (d.action === 'approve') {
              // Đường lưu duy nhất: save-song chống trùng theo origin.webId và tự báo relay "đã duyệt".
              return window.electronAPI.saveSong({ id: null, title: e.title, lyrics: e.lyrics, type: 'song', origin: { webId: e.webId, from: (e.from && e.from.name) || '' } })
                .then(function (res) { if (res && res.list) songLibrary = res.list; });
            }
            skipped.push(e.title);
            return api.songInboxReject({ webId: e.webId, reason: d.reason || '' });
          });
        });
        return chain.then(function () {
          if (typeof currentLibraryTab !== 'undefined' && currentLibraryTab === 'songs') renderLibrary();
          return { ok: true, skipped: skipped };
        }).catch(function (err) {
          showOperatorToast('Lỗi khi lưu bài mới: ' + ((err && err.message) || err), 'error');
          return { ok: false, skipped: [] };
        });
      });
    }).catch(function (err) {
      showOperatorToast('Không duyệt được bài mới: ' + ((err && err.message) || err), 'error');
      return { ok: false, skipped: [] };
    });
  }

  // Modal duyệt: mỗi bài mặc định "Duyệt"; có thể xem slide, hoặc "Từ chối" kèm lý do (người tạo sẽ thấy).
  function showWebSongReview(entries, slTitle) {
    return new Promise(function (resolve) {
      var decisions = {};
      var ov = document.createElement('div');
      ov.className = 'ws-dialog-ov'; ov.style.cssText = 'position:fixed;inset:0;z-index:100000;background:rgba(15,23,42,.55);display:flex;align-items:center;justify-content:center;padding:16px;';
      var box = document.createElement('div');
      box.style.cssText = 'background:#fff;color:#1e293b;border-radius:12px;max-width:640px;width:100%;max-height:88vh;display:flex;flex-direction:column;box-shadow:0 20px 60px rgba(0,0,0,.4);font-size:14px;';
      var head = document.createElement('div');
      head.style.cssText = 'padding:14px 16px 8px;border-bottom:1px solid #e2e8f0;';
      var h = document.createElement('div'); h.style.cssText = 'font-weight:700;font-size:15px;';
      h.textContent = 'Duyệt ' + entries.length + ' bài mới trước khi nạp setlist “' + slTitle + '”';
      var sub = document.createElement('div'); sub.style.cssText = 'color:#64748b;font-size:12px;margin-top:3px;';
      sub.textContent = 'Bài do thành viên tạo trên web, chưa có trong thư viện. Duyệt = lưu vào thư viện và đưa vào Schedule; Từ chối = bỏ khỏi setlist.';
      head.appendChild(h); head.appendChild(sub);
      var body = document.createElement('div'); body.style.cssText = 'padding:10px 16px;overflow:auto;display:flex;flex-direction:column;gap:10px;';

      entries.forEach(function (e) {
        decisions[e.webId] = { action: 'approve', reason: '' };
        var card = document.createElement('div'); card.style.cssText = 'border:1px solid #d6c4f0;background:#f6f0fd;border-radius:9px;padding:9px 11px;';
        var t = document.createElement('div'); t.style.cssText = 'font-weight:700;';
        t.textContent = '🎵 ' + e.title;
        var who = document.createElement('div'); who.style.cssText = 'color:#64748b;font-size:12px;';
        who.textContent = 'Tạo bởi ' + ((e.from && e.from.name) || 'thành viên') + ' · ' + e.slides + ' slide';
        var slides = document.createElement('div'); slides.style.cssText = 'display:none;margin-top:6px;';
        String(e.lyrics).split(/\n\s*\n/).filter(function (b2) { return b2.trim() !== ''; }).forEach(function (blk, i) {
          var p2 = stripLabel(blk.trim());
          var d = document.createElement('div'); d.style.cssText = 'border-top:1px dashed #d6c4f0;padding:4px 0;font-size:12px;white-space:pre-wrap;';
          if (p2.label) { var lb = document.createElement('div'); lb.style.cssText = 'font-weight:700;color:#6d28d9;'; lb.textContent = p2.label; d.appendChild(lb); }
          d.appendChild(document.createTextNode((i + 1) + '. ' + p2.content));
          slides.appendChild(d);
        });
        var row = document.createElement('div'); row.style.cssText = 'display:flex;gap:6px;margin-top:8px;flex-wrap:wrap;align-items:center;';
        function mkBtn(label, cls) { var b3 = document.createElement('button'); b3.type = 'button'; b3.className = 'ws-rv-btn' + (cls ? ' ' + cls : ''); b3.textContent = label; return b3; }
        var vBtn = mkBtn('Xem slide'); var aBtn = mkBtn('Duyệt', 'go'); var rBtn = mkBtn('Từ chối');
        var why = document.createElement('input'); why.type = 'text'; why.maxLength = 200; why.placeholder = 'Lý do (người tạo sẽ thấy)…';
        why.style.cssText = 'display:none;flex:1;min-width:140px;border:1px solid #fca5a5;border-radius:6px;padding:4px 7px;font-size:12px;';
        function paint() {
          var ap = decisions[e.webId].action === 'approve';
          aBtn.style.opacity = ap ? '1' : '.4'; rBtn.classList.toggle('stop', !ap);
          why.style.display = ap ? 'none' : 'block';
        }
        vBtn.addEventListener('click', function () { slides.style.display = slides.style.display === 'none' ? 'block' : 'none'; });
        aBtn.addEventListener('click', function () { decisions[e.webId].action = 'approve'; paint(); });
        rBtn.addEventListener('click', function () { decisions[e.webId].action = 'reject'; paint(); why.focus(); });
        why.addEventListener('input', function () { decisions[e.webId].reason = why.value.trim(); });
        row.appendChild(vBtn); row.appendChild(aBtn); row.appendChild(rBtn); row.appendChild(why);
        card.appendChild(t); card.appendChild(who); card.appendChild(row); card.appendChild(slides);
        body.appendChild(card);
        paint();
      });

      var foot = document.createElement('div'); foot.style.cssText = 'padding:10px 16px;border-top:1px solid #e2e8f0;display:flex;gap:8px;justify-content:flex-end;';
      var cancel = document.createElement('button'); cancel.type = 'button'; cancel.className = 'ws-rv-btn'; cancel.textContent = 'Hủy (không nạp)';
      var ok = document.createElement('button'); ok.type = 'button'; ok.className = 'ws-rv-btn go'; ok.textContent = 'Xác nhận & nạp';
      function close(v) { document.removeEventListener('keydown', onKey, true); ov.remove(); resolve(v); }
      function onKey(ev) { if (ev.key === 'Escape') { ev.stopPropagation(); close(null); } }
      document.addEventListener('keydown', onKey, true);
      cancel.addEventListener('click', function () { close(null); });
      ok.addEventListener('click', function () { close(decisions); });
      foot.appendChild(cancel); foot.appendChild(ok);
      box.appendChild(head); box.appendChild(body); box.appendChild(foot); ov.appendChild(box);
      document.body.appendChild(ov);
      ok.focus();
    });
  }

  function escHtml(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]; }); }

  function loadSetlistIntoSchedule(sl) {
    var out = [];
    // Nền tuỳ chọn trong setlist: it.bg (riêng bài) ưu tiên hơn sl.bg (chung cả list); = TÊN file trong thư viện media.
    // Chỉ ảnh; không có file đó trên máy này -> bỏ qua (bài giữ nền mặc định), đếm để báo.
    var bgApplied = 0, bgMissing = 0;
    function withSetlistBg(item, names) {
      if (!item) return item;
      names = names.filter(Boolean);
      if (!names.length) return item;
      for (var i = 0; i < names.length; i++) {   // nền riêng của bài trước, không có trên máy này thì thử nền chung
        var key = String(names[i]).toLowerCase();
        var m = (mediaLibrary || []).find(function (x) { return x && x.type !== 'video' && String(x.name || '').toLowerCase() === key; });
        if (m) { item.background = normalizeSlideBackground(m); bgApplied++; return item; }
      }
      bgMissing++;
      return item;
    }
    (sl.items || []).forEach(function (it) {
      // Bài tạo từ web: id web không có trong thư viện; khớp theo origin.webId (đã duyệt).
      // Chưa duyệt/bị từ chối/không còn -> bỏ khỏi Schedule (KHÔNG thêm mục rỗng).
      if (it.webId) {
        var web = (songLibrary || []).find(function (s) { return s && s.origin && s.origin.webId === it.webId; });
        if (web) { var wc = JSON.parse(JSON.stringify(web)); delete wc.scheduleId; withSetlistBg(wc, [it.bg, sl.bg]); out.push(normalizeScheduleItem(wc)); }
        return;
      }
      var src = (songLibrary || []).find(function (s) { return String(s.id) === String(it.id); });
      if (src) {
        var copy = JSON.parse(JSON.stringify(src));
        delete copy.scheduleId;
        withSetlistBg(copy, [it.bg, sl.bg]);
        out.push(normalizeScheduleItem(copy));
      } else {
        out.push(normalizeScheduleItem({ type: 'song', title: it.title || 'Bài không có trong thư viện', lyrics: '' }));
      }
    });
    out = out.filter(Boolean);
    schedule = out;                    // spec: LUÔN thay thế
    currentScheduleIndex = -1;
    currentLiveScheduleIndex = -1;
    if (typeof currentPreviewIndex !== 'undefined') currentPreviewIndex = -1;
    currentScheduleFilePath = null;
    if (typeof updateWindowTitleForSchedule === 'function') updateWindowTitleForSchedule();
    renderSchedule();
    addFeed('sys', '', 'Đã nạp setlist "' + sl.name + '" — ' + out.length + ' bài vào Schedule.'
      + (bgApplied ? ' ' + bgApplied + ' bài có nền theo setlist.' : '')
      + (bgMissing ? ' (' + bgMissing + ' bài chọn nền không có trên máy này — giữ nền mặc định.)' : ''));
  }

  // isAlert = true cho cảnh báo band bấm nút (khẩn) -> tab đỏ + pulse, khác
  // với hoạt động thường (setlist, v.v.) chỉ hiện badge vàng như cũ.
  function bumpUnread(isAlert) {
    if (panel.classList.contains('open')) return;
    unread++; tab.classList.add('has-unread');
    if (isAlert) tab.classList.add('has-alert');
    $('bandPanelTabCount').textContent = unread;
  }

  var seenEnvIds = new Set();  // dedup ring-buffer replay — operator reconnect

  function handle(env) {
    if (!env || !env.type) return;
    // Bỏ qua envelope đã render (relay replay ring buffer khi reconnect)
    if (env.id && env.type !== 'system') {
      if (seenEnvIds.has(env.id)) return;
      seenEnvIds.add(env.id);
      // Giới hạn Set để tránh memory leak (chỉ giữ 500 id gần nhất)
      if (seenEnvIds.size > 500) {
        var it = seenEnvIds.values();
        seenEnvIds.delete(it.next().value);
      }
    }
    if (env.type === 'alert') {
      // The alert message itself blinks in the feed; click it to acknowledge.
      addFeed('band', env.from.name, env.text, {
        alert: true,
        sender: env.from && env.from.clientId,
        label: env.text
      });
      bumpUnread(true);
    }
    else if (env.type === 'text') {
      // operator text is echoed back over the WebSocket — already added optimistically.
      if (env.from && env.from.clientId === 'operator') return;
      addFeed('op', env.from.name, env.text);
    }
    else if (env.type === 'gallery') { renderGal(env.meta || {}); }
    // ack / resolve: nothing to add — the source message shows "đã tiếp nhận".
    else if (env.type === 'system') {
      // Skip the routine "Kênh đã sẵn sàng" chatter; keep real notices (errors).
      if (/^Kênh đã sẵn sàng/.test(env.text || '')) { readyShown = true; return; }
      addFeed('sys', '', env.text);
    }
  }

  // Click a blinking alert message = "đã tiếp nhận" (notifies the sender).
  function ackFeedMsg(el) {
    if (!el.classList.contains('alert-pending')) return;
    el.classList.remove('alert-pending');
    el.classList.add('alert-acked');
    var mk = document.createElement('span');
    mk.className = 'ackmark';
    mk.textContent = 'đã tiếp nhận';
    el.appendChild(mk);
    if (el.dataset.sender) {
      // api.ackAlert() giờ trả mảng rỗng nếu gửi thất bại thật sự (đã fix
      // relay-client.js) — trước đây UI luôn đánh dấu "đã tiếp nhận" kể
      // cả khi WebSocket rớt mạng ngay lúc bấm, band member không hề
      // nhận được xác nhận mà operator không biết.
      Promise.resolve(api.ackAlert({ clientIds: [el.dataset.sender], label: el.dataset.label || '' })).then(function (targets) {
        if (!targets || !targets.length) {
          showOperatorToast('Không gửi được xác nhận (mất kết nối?). Vui lòng thử lại.', 'error');
          el.classList.remove('alert-acked');
          el.classList.add('alert-pending');
          if (mk.parentElement) mk.remove();
        }
      }).catch(function () {
        showOperatorToast('Không gửi được xác nhận (mất kết nối?). Vui lòng thử lại.', 'error');
      });
    }
  }

  // Stable per-user hue from the sender name.
  function userHsl(key, s, l) {
    var k = String(key || ''), h = 0;
    for (var i = 0; i < k.length; i++) h = (h * 31 + k.charCodeAt(i)) >>> 0;
    return 'hsl(' + (h % 360) + ', ' + s + '%, ' + l + '%)';
  }

  function addFeed(kind, who, text, meta) {
    $('bpEmpty').classList.add('bp-hidden');
    var feed = $('bpFeed');
    var node;
    if (kind === 'sys') {
      node = document.createElement('div');
      node.className = 'bp-msg sys';
      node.textContent = text;
    } else {
      node = document.createElement('div');
      node.className = 'bp-fr ' + kind;
      if (who) {
        var w = document.createElement('div');
        w.className = 'who';
        w.textContent = who;
        if (kind === 'band') w.style.color = userHsl(who, 45, 40);
        var tmEl = document.createElement('span');   // giờ gửi: chỉ hiện khi dùng skin (theo mẫu), Cổ điển ẩn
        tmEl.className = 'tm'; var nowD = new Date();
        tmEl.textContent = ('0' + nowD.getHours()).slice(-2) + ':' + ('0' + nowD.getMinutes()).slice(-2);
        w.appendChild(tmEl);
        node.appendChild(w);
      }
      var el = document.createElement('div');
      el.className = 'bp-msg ' + kind;
      el.appendChild(document.createTextNode(text));
      if (kind === 'band') {
        el.style.background = userHsl(who, 72, 94);
        el.style.borderColor = userHsl(who, 52, 80);
      }
      if (meta && meta.alert) {
        el.classList.add('alert-pending');
        if (meta.sender) el.dataset.sender = meta.sender;
        el.dataset.label = meta.label || text;
        el.addEventListener('click', function () { ackFeedMsg(el); });
      }
      node.appendChild(el);
    }
    feed.appendChild(node);
    if (feed.scrollHeight - feed.scrollTop - feed.clientHeight < 200) feed.scrollTop = feed.scrollHeight;
    while (feed.children.length > 300) feed.removeChild(feed.firstChild);
  }
  function rel(ts) {
    var s = Math.round((Date.now() - ts) / 1000);
    if (s < 60) return s + 's trước';
    if (s < 3600) return Math.round(s / 60) + ' phút trước';
    return Math.round(s / 3600) + ' giờ trước';
  }

  api.getStatus().then(applyStatus).catch(function () {});
})();
