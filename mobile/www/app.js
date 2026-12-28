/* Bảng điều khiển trên máy tính bảng. Trạng thái chiếu nằm ở đây; màn TV (vỏ Android) và khung theo dõi chỉ nhận lệnh,
 * nên cắm lại HDMI thì gửi lại toàn bộ là đúng chỗ cũ (resend). */
(function () {
  'use strict';
  var $ = function (id) { return document.getElementById(id); };
  var S = window.SetlistSlides, YT = window.YouTubeUtil;
  var SHOW = { fontFamily: 'CMG Sans', fontSize: '80px', color: '#ffffff', fontWeight: 'bold', textAlign: 'center', verticalAlign: 'middle', textStrokeWidth: 5, textStrokeColor: '#000000', autoFitText: true, textBox: { left: 48, width: 864, top: null } };

  /* ---------- vỏ Android ---------- */
  var hostObj = window.PFCHost || null;
  function host(op, data) { if (hostObj) hostObj.postMessage(JSON.stringify(Object.assign({ op: op }, data || {}))); }
  if (hostObj) hostObj.onmessage = function (e) { var m; try { m = JSON.parse(e.data); } catch (x) { return; } onHost(m); };

  /* ---------- dữ liệu ---------- */
  function load(key, def) { try { var v = JSON.parse(localStorage.getItem(key)); return v == null ? def : v; } catch (e) { return def; } }
  function save(key, v) { try { localStorage.setItem(key, JSON.stringify(v)); } catch (e) { toast('Không lưu được: bộ nhớ đầy'); } }
  function cleanItem(x) {
    if (!x || typeof x !== 'object' || !x.id) return null;
    var it = { id: String(x.id), type: x.type, title: S.normalizeTitle(x.title) || 'Không tên' };
    if (x.type === 'text') it.lyrics = S.normalizeLyrics(x.lyrics);
    else if (x.type === 'youtube' && YT.isValidId(x.ytId)) it.ytId = x.ytId;
    else if ((x.type === 'image' || x.type === 'video') && Array.isArray(x.files)) it.files = x.files.filter(function (f) { return ScheduleMedia.kindOf(f) === x.type; });
    else return null;
    return it;
  }
  var stored = load('pfc.items', []);
  var items = (Array.isArray(stored) ? stored : []).map(cleanItem).filter(Boolean);
  var opts = Object.assign({ nextVerse: true, bg: null }, load('pfc.opts', {}));
  var media = [], tv = { connected: false, on: true, ready: false }, obs = { on: false };
  var sel = null, selIdx = 0, selMedia = null, mediaBusy = '';
  var live = null;          // { id, idx, cleared } mục đang chiếu
  var keepTv = false;
  var yt = { state: -1, cur: 0, dur: 0 }, volume = 100;

  function saveItems() { save('pfc.items', items); }
  function saveOpts() { save('pfc.opts', opts); }
  function byId(id) { return items.find(function (i) { return i.id === id; }) || null; }
  function newId() { return 'i' + Date.now().toString(36) + Math.random().toString(36).slice(2, 7); }
  function mediaUrl(name) { return '/media/' + encodeURIComponent(name); }
  function isVideo(it) { return !!it && (it.type === 'youtube' || it.type === 'video'); }
  function slidesOf(it) {
    if (it.type === 'text') return S.splitSlides(it.lyrics).map(function (s) { return { label: s.label, text: S.stripChords(s.content) }; });
    if (it.type === 'image') return it.files.map(function (f) { return { file: f, text: '' }; });
    return [];
  }
  function kindLabel(it) {
    if (it.type === 'text') return slidesOf(it).length + ' slide';
    if (it.type === 'image') return it.files.length + ' ảnh';
    return it.type === 'video' ? 'Video' : 'YouTube';
  }

  /* ---------- gửi lên màn chiếu ---------- */
  function toFrame(id, ch, data) { $(id).contentWindow.postMessage({ ch: ch, data: data }, location.origin); }
  function toLive(ch, data) { toFrame('monitor', ch, data); host('tv.send', { msg: { ch: ch, data: data } }); }
  function background() { return opts.bg ? { mediaName: opts.bg, mediaType: ScheduleMedia.kindOf(opts.bg), url: mediaUrl(opts.bg) } : null; }
  function contentOf(it, idx, cleared) {
    var list = it ? slidesOf(it) : [], s = list[idx], next = list[idx + 1];
    var show = s && !cleared;
    return {
      text: show ? s.text : '', rich: null, style: SHOW, background: background(),
      reserveNextVerse: !!opts.nextVerse,
      nextVerse: show && opts.nextVerse && next && next.text ? next.text.split('\n')[0] : '',
      media: show && s.file ? { kind: 'image', url: mediaUrl(s.file) } : null
    };
  }
  function pushContent() {
    var it = live && byId(live.id), c = contentOf(it, live ? live.idx : 0, live && live.cleared);
    toLive('content', c);
    host('obs.text', { text: c.text, fontFamily: SHOW.fontFamily });
  }
  function ytLoadMsg(it, start) {
    return it.type === 'youtube' ? { action: 'load', id: it.ytId, start: start } : { action: 'load', file: mediaUrl(it.files[0]), plain: true, start: start };
  }
  function ytSend(m) { host('tv.send', { msg: { ch: 'youtube', data: m } }); }
  function resendTv() {
    var it = live && byId(live.id);
    host('tv.send', { msg: { ch: 'content', data: contentOf(it, live ? live.idx : 0, live && live.cleared) } });
    if (isVideo(it)) { ytSend(ytLoadMsg(it, Math.floor(yt.cur))); ytSend({ action: 'volume', vol: volume }); if (live.cleared) videoClear(true); }
  }
  function goLive(it, idx) {
    if (isVideo(it)) {
      if (!tv.connected || !tv.on) { toast('Chưa có TV: cắm cáp HDMI hoặc bật "Chiếu ra TV" trước khi phát video'); return; }
      stopVideo();
      live = { id: it.id, idx: 0, cleared: false };
      yt = { state: -1, cur: 0, dur: 0 };
      pushContent();
      ytSend(ytLoadMsg(it, 0)); ytSend({ action: 'volume', vol: volume });
    } else {
      stopVideo();
      live = { id: it.id, idx: idx, cleared: false };
      pushContent();
      if (!tv.connected) toast('Chưa có TV: nội dung sẽ hiện khi cắm cáp HDMI');
    }
    render();
  }
  function stopVideo() { if (live && isVideo(byId(live.id))) ytSend({ action: 'stop' }); }
  function stopLive() { stopVideo(); live = null; pushContent(); render(); }
  function videoClear(on) {
    if (byId(live.id).type === 'video') ytSend({ action: on ? 'hide' : 'show' });
    else ytSend({ action: on ? 'pause' : 'play' });
  }
  function toggleClear() {
    if (!live) return;
    live.cleared = !live.cleared;
    if (isVideo(byId(live.id))) videoClear(live.cleared); else pushContent();
    render();
  }
  function step(d) {
    var it = live && byId(live.id); if (!it) return;
    var n = slidesOf(it).length, i = live.idx + d;
    if (i < 0 || i >= n) { toast(d > 0 ? 'Đã hết slide của mục này' : 'Đang ở slide đầu'); return; }
    live.idx = i; live.cleared = false;
    if (sel === it.id) selIdx = i;
    pushContent(); render();
  }

  /* ---------- dựng giao diện ---------- */
  function el(tag, props, kids) {
    var e = document.createElement(tag);
    Object.keys(props || {}).forEach(function (k) {
      if (k === 'on') e.addEventListener('click', props.on);
      else if (k === 'cls') e.className = props.cls;
      else if (k === 'aria') e.setAttribute('aria-label', props.aria);
      else e[k] = props[k];
    });
    [].concat(kids || []).forEach(function (c) { if (c) e.append(c); });
    return e;
  }
  function render() { save('pfc.live', live); renderItems(); renderDetail(); renderBar(); }

  function renderItems() {
    var q = S.searchNorm($('q').value.trim()), box = $('items');
    $('q-clear').hidden = !$('q').value;
    var list = items.filter(function (i) { return !q || S.searchNorm(i.title + ' ' + (i.lyrics || '')).indexOf(q) !== -1; });
    var top = box.scrollTop;
    box.replaceChildren.apply(box, list.map(function (it) {
      var air = live && live.id === it.id;
      return el('div', { cls: 'item' + (sel === it.id ? ' sel' : '') + (air ? ' air' : '') }, [
        el('div', { cls: 't', on: function () { select(it.id); } }, [el('b', { textContent: it.title }), el('span', { textContent: (air ? 'ĐANG CHIẾU · ' : '') + kindLabel(it) })]),
        el('button', { cls: 'more', textContent: '⋮', aria: 'Tùy chọn: ' + it.title, on: function () { itemMenu(it); } })
      ]);
    }));
    if (!list.length) box.append(el('p', { cls: 'empty', textContent: q ? 'Không tìm thấy mục nào' : 'Danh sách trống. Bấm Thêm để tạo lời bài hát, dán link YouTube hoặc chọn ảnh, video.' }));
    box.scrollTop = top;
  }
  function select(id) {
    if (sel !== id) { sel = id; selIdx = live && live.id === id ? live.idx : 0; }
    document.body.classList.add('detail');
    render(); $('d-body').scrollTop = 0;
  }

  var playerKey = '';
  function renderDetail() {
    var it = byId(sel), body = $('d-body');
    $('d-title').textContent = it ? it.title : 'Chưa chọn mục nào';
    $('d-edit').hidden = $('d-foot').hidden = !it;
    if (!it) { playerKey = ''; body.replaceChildren(el('p', { cls: 'empty', textContent: 'Chọn một mục ở danh sách để xem trước.' })); return; }
    var air = live && live.id === it.id;
    $('preview-wrap').hidden = isVideo(it);
    if (isVideo(it)) {
      var key = it.id + (air ? ':live' : ':pre') + (it.ytId || it.files[0]);
      if (key !== playerKey) { playerKey = key; body.replaceChildren(air ? videoControls() : videoPreview(it)); }
      if (air) updateVideoControls();
      $('go').hidden = air; $('go').disabled = false; $('go').textContent = 'GO LIVE';
      $('d-foot').hidden = air;
      return;
    }
    playerKey = '';
    var list = slidesOf(it); selIdx = Math.min(selIdx, Math.max(0, list.length - 1));
    var top = body.scrollTop;
    body.replaceChildren(el('div', { cls: 'slides' }, list.map(function (s, i) {
      var on = air && live.idx === i && !live.cleared;
      return el('div', {
        cls: 'slide' + (i === selIdx ? ' sel' : '') + (on ? ' air' : ''),
        on: function () { selIdx = i; render(); }   // chạm chỉ để xem trước; lên TV phải bấm GO LIVE hoặc nút tiến/lùi
      }, [
        el('i', {}, [el('span', { textContent: (i + 1) + (s.label ? ' · ' + s.label : '') }), on ? el('span', { textContent: 'ON AIR' }) : null]),
        s.file ? el('img', { src: mediaUrl(s.file), alt: s.file }) : el('p', { textContent: s.text })
      ]);
    })));
    if (!list.length) body.replaceChildren(el('p', { cls: 'empty', textContent: 'Mục này chưa có nội dung. Bấm Sửa để thêm.' }));
    body.scrollTop = top;
    var same = air && live.idx === selIdx;
    $('go').hidden = false; $('go').disabled = !list.length || (same && !live.cleared);
    $('go').textContent = !air ? 'GO LIVE' : !same ? 'CHIẾU SLIDE NÀY' : live.cleared ? 'HIỆN LẠI' : 'ĐANG CHIẾU';
    toFrame('preview', 'content', contentOf(it, selIdx, false));
  }
  function videoPreview(it) {
    var p;
    if (it.type === 'youtube') {
      p = el('iframe', { src: YT.embedUrl(it.ytId, { controls: 1 }).replace('autoplay=1', 'autoplay=0'), title: 'Xem trước YouTube' });
      p.setAttribute('sandbox', 'allow-scripts allow-same-origin allow-presentation');
      p.setAttribute('referrerpolicy', 'strict-origin-when-cross-origin');
    } else p = el('video', { src: mediaUrl(it.files[0]), controls: true, playsInline: true, preload: 'metadata' });
    return el('div', { cls: 'player' }, [p, el('p', { cls: 'note', textContent: 'Khung này chỉ để nghe thử trên máy tính bảng. Bấm GO LIVE để phát lên TV.' })]);
  }
  function videoControls() {
    return el('div', { cls: 'player card' }, [
      el('h2', { textContent: 'Đang phát trên TV' }), el('p', { id: 'v-state' }),
      el('div', { cls: 'row' }, [el('input', { id: 'v-seek', type: 'range', min: 0, max: 0, value: 0, step: 1, onchange: function () { dragging = false; yt.cur = Number(this.value); ytSend({ action: 'seek', sec: yt.cur }); updateVideoControls(); }, oninput: function () { dragging = true; $('v-time').textContent = clock(this.value); } }), el('output', { id: 'v-time' })]),
      el('div', { cls: 'row' }, [el('span', { textContent: 'Âm lượng' }), el('input', { type: 'range', min: 0, max: 100, value: volume, oninput: function () { volume = Number(this.value); $('v-vol').textContent = volume; ytSend({ action: 'volume', vol: volume }); } }), el('output', { id: 'v-vol', textContent: volume })]),
      el('div', { cls: 'btns' }, [el('button', { id: 'v-play', on: togglePlay }), el('button', { textContent: 'Dừng hẳn', on: stopLive })])
    ]);
  }
  var dragging = false;
  function clock(s) { s = Math.floor(Number(s) || 0); return Math.floor(s / 60) + ':' + ('0' + s % 60).slice(-2); }
  function playing() { return yt.state === 1 || yt.state === 3; }
  function togglePlay() {
    if (live.cleared) { toggleClear(); return; }
    ytSend({ action: playing() ? 'pause' : 'play' });
  }
  function updateVideoControls() {
    if (!$('v-seek')) return;
    $('v-state').textContent = live.cleared ? 'Đang Clear' : ({ 0: 'Đã hết', 1: 'Đang phát', 2: 'Tạm dừng', 3: 'Đang tải' }[yt.state] || 'Đang mở…');
    $('v-play').textContent = playing() && !live.cleared ? 'Tạm dừng' : 'Phát';
    $('v-seek').max = Math.floor(yt.dur);
    if (!dragging) { $('v-seek').value = Math.floor(yt.cur); $('v-time').textContent = clock(yt.cur); }
  }

  function renderBar() {
    var it = live && byId(live.id), video = isVideo(it);
    $('livebar').classList.toggle('air', !!it && !live.cleared);
    $('live-title').textContent = it ? it.title : 'Chưa chiếu gì';
    var where = !tv.connected ? 'Chưa cắm TV' : !tv.on ? 'TV đang tắt chiếu' : 'TV: ' + (tv.name || 'HDMI');
    $('live-sub').textContent = where + (it ? (live.cleared ? ' · Clear' : video ? '' : ' · ' + (live.idx + 1) + '/' + slidesOf(it).length) : '');
    $('monitor-label').textContent = video ? 'VIDEO' : '';
    $('prev').textContent = video ? (playing() ? '❚❚' : '▶') : '◀'; $('prev').setAttribute('aria-label', video ? 'Phát hoặc tạm dừng' : 'Lùi');
    $('next').textContent = video ? '■' : '▶'; $('next').setAttribute('aria-label', video ? 'Dừng hẳn' : 'Tiến');
    $('prev').disabled = $('next').disabled = $('clear').disabled = !it;
    $('clear').classList.toggle('on', !!(live && live.cleared));
  }

  function renderMedia() {
    $('media-note').textContent = mediaBusy || (media.length ? media.length + ' file' : '');
    var box = $('media');
    box.replaceChildren.apply(box, media.map(function (name) {
      var video = ScheduleMedia.kindOf(name) === 'video';
      var pic = video ? el('video', { src: mediaUrl(name) + '#t=0.5', muted: true, preload: 'metadata', playsInline: true }) : el('img', { src: mediaUrl(name), alt: '', loading: 'lazy' });
      return el('div', { cls: 'thumb' + (selMedia === name ? ' sel' : '') }, [
        el('div', { cls: 'pic', on: function () { selMedia = name; mediaMenu(name); } }, pic),
        el('div', { cls: 'cap' }, [el('span', { textContent: (opts.bg === name ? '[Nền] ' : '') + name }), el('button', { cls: 'more', textContent: '⋮', aria: 'Tùy chọn: ' + name, on: function () { mediaMenu(name); } })])
      ]);
    }));
    if (!media.length) box.append(el('p', { cls: 'empty', textContent: 'Chưa có ảnh hay video. Nhập từ máy để làm nền hoặc chiếu.' }));
  }

  function renderOutput() {
    $('tv-status').textContent = tv.connected ? (tv.name || 'Màn hình ngoài') + ' · ' + tv.w + '×' + tv.h + (tv.on ? (tv.ready ? ' · đang chiếu' : ' · đang mở') : ' · đang tắt') :
      'Chưa thấy màn hình. Cắm cáp HDMI vào máy tính bảng. Nếu cắm rồi mà TV không lên hình, cổng USB-C của máy có thể không xuất được hình.';
    $('tv-on').checked = tv.on; $('next-on').checked = !!opts.nextVerse;
    $('obs-on').checked = !!obs.on; $('obs-more').hidden = !obs.on;
    if (obs.on) {
      $('obs-status').textContent = obs.error ? obs.error : obs.url ? (obs.clients ? 'OBS đang nối (' + obs.clients + ')' : 'Dán địa chỉ này vào Browser Source của OBS (máy tính cùng Wi-Fi), cỡ 1920×1080:') : 'Máy tính bảng chưa vào Wi-Fi.';
      $('obs-url').textContent = obs.url || ''; $('obs-share').disabled = !obs.url;
      $('obs-size').value = obs.size; $('obs-size-v').textContent = obs.size;
      $('obs-band').value = obs.bandOpacity; $('obs-band-v').textContent = obs.bandOpacity + '%';
    }
  }

  /* ---------- hộp thoại ---------- */
  function openDialog(kids, onSubmit) {
    var box = $('dialog').firstElementChild;
    box.replaceChildren.apply(box, kids); box.onsubmit = function (e) { e.preventDefault(); if (onSubmit) onSubmit(); };
    $('dialog').hidden = false;
  }
  function closeDialog() { if ($('dialog').hidden) return false; KbdGuard.close(); $('dialog').hidden = true; return true; }
  function menu(title, rows) {
    openDialog([el('h2', { textContent: title }), el('div', { cls: 'menu' }, rows.filter(Boolean).map(function (r) {
      return el('button', { type: 'button', textContent: r[0], cls: r[2] || '', on: function () { closeDialog(); r[1](); } });
    }))]);
  }
  function confirmBox(title, text, yes, fn) {
    openDialog([el('h2', { textContent: title }), el('p', { textContent: text }), buttons(yes, function () { closeDialog(); fn(); }, 'danger')]);
  }
  function buttons(ok, fn, cls) {
    return el('div', { cls: 'btns' }, [el('button', { type: 'button', textContent: 'Hủy', on: closeDialog }), el('button', { type: 'button', textContent: ok, cls: cls || 'primary', on: fn })]);
  }
  var toastTimer = 0;
  function toast(text, action, fn) {
    var t = $('toast'), b = t.lastElementChild;
    t.firstElementChild.textContent = text; b.hidden = !action; b.textContent = action || '';
    b.onclick = function () { t.hidden = true; fn(); };
    t.hidden = false; clearTimeout(toastTimer); toastTimer = setTimeout(function () { t.hidden = true; }, action ? 7000 : 3500);
  }

  function addMenu() {
    menu('Thêm vào danh sách', [
      ['Lời bài hát, văn bản', function () { editText(null); }],
      ['Link YouTube', function () { editYoutube(null); }],
      ['Ảnh, video trong tab Media', function () { showTab('media'); }]
    ]);
  }
  function put(it, old) {
    if (old) items[items.indexOf(old)] = it; else items.push(it);
    saveItems();
    if (live && live.id === it.id) {   // đang chiếu mà sửa: cập nhật màn chiếu theo nội dung mới
      if (isVideo(it)) { if (old && old.ytId !== it.ytId) goLive(it, 0); }
      else { var n = slidesOf(it).length; if (n) { live.idx = Math.min(live.idx, n - 1); pushContent(); } else stopLive(); }
    }
    select(it.id);
  }
  function editText(it) {
    var title = el('input', { type: 'text', value: it ? it.title : '', placeholder: 'Tên (để trống sẽ lấy câu đầu)', maxLength: 200, autocomplete: 'off' });
    var body = el('textarea', { value: it ? it.lyrics : '', placeholder: 'Lời. Để một dòng trống để sang slide mới.', spellcheck: false });
    openDialog([el('h2', { textContent: it ? 'Sửa nội dung' : 'Lời bài hát, văn bản' }), title, body, buttons('Lưu', function () {
      var lyrics = S.normalizeLyrics(body.value); if (!lyrics) { toast('Chưa có lời'); return; }
      var first = S.splitSlides(lyrics)[0];
      closeDialog();
      put({ id: it ? it.id : newId(), type: 'text', title: S.normalizeTitle(title.value) || S.normalizeTitle((first.content || first.label).split('\n')[0]), lyrics: lyrics }, it);
    })]);
  }
  function editYoutube(it) {
    var link = el('input', { type: 'text', value: it ? YT.watchUrl(it.ytId) : '', placeholder: 'https://youtu.be/…', autocomplete: 'off', inputMode: 'url' });
    var title = el('input', { type: 'text', value: it ? it.title : '', placeholder: 'Tên hiển thị trong danh sách', maxLength: 200, autocomplete: 'off' });
    openDialog([el('h2', { textContent: it ? 'Sửa mục YouTube' : 'Thêm video YouTube' }), link, title, buttons('Lưu', function () {
      var id = YT.parseYouTubeId(link.value); if (!id) { toast('Link YouTube không đúng'); return; }
      closeDialog();
      put({ id: it ? it.id : newId(), type: 'youtube', title: S.normalizeTitle(title.value) || 'YouTube ' + id, ytId: id }, it);
    })]);
  }
  function rename(it) {
    var title = el('input', { type: 'text', value: it.title, maxLength: 200, autocomplete: 'off' });
    openDialog([el('h2', { textContent: 'Đổi tên' }), title, buttons('Lưu', function () {
      closeDialog(); it.title = S.normalizeTitle(title.value) || it.title; saveItems(); render();
    })]);
  }
  function editItem(it) { if (it.type === 'text') editText(it); else if (it.type === 'youtube') editYoutube(it); else rename(it); }
  function move(it, d) {
    var i = items.indexOf(it), j = i + d; if (j < 0 || j >= items.length) return;
    items.splice(i, 1); items.splice(j, 0, it); saveItems(); render();
  }
  function removeItem(it) {
    if (live && live.id === it.id) { toast('Mục này đang chiếu. Chuyển sang mục khác hoặc dừng trước khi xóa.'); return; }
    var i = items.indexOf(it); items.splice(i, 1); saveItems();
    if (sel === it.id) { sel = null; document.body.classList.remove('detail'); }
    render();
    toast('Đã xóa "' + it.title + '"', 'Hoàn tác', function () { items.splice(Math.min(i, items.length), 0, it); saveItems(); render(); });
  }
  function itemMenu(it) {
    var i = items.indexOf(it);
    menu(it.title, [
      ['Sửa', function () { editItem(it); }],
      ['Nhân đôi', function () { items.splice(i + 1, 0, Object.assign({}, it, { id: newId() })); saveItems(); render(); }],
      i > 0 && ['Chuyển lên', function () { move(it, -1); }],
      i < items.length - 1 && ['Chuyển xuống', function () { move(it, 1); }],
      ['Xóa', function () { removeItem(it); }, 'danger']
    ]);
  }
  function mediaMenu(name) {
    var kind = ScheduleMedia.kindOf(name), cur = byId(sel);
    renderMedia();
    menu(name, [
      ['Thêm vào danh sách', function () { put({ id: newId(), type: kind, title: name.replace(/\.[^.]+$/, ''), files: [name] }); showTab('list'); }],
      kind === 'image' && cur && cur.type === 'image' && ['Thêm vào bộ ảnh "' + cur.title + '"', function () { cur.files.push(name); saveItems(); render(); toast('Đã thêm vào bộ ảnh'); }],
      opts.bg === name ? ['Bỏ làm nền', function () { setBg(null); }] : ['Đặt làm nền', function () { setBg(name); }],
      ['Đổi tên', function () { renameMedia(name); }],
      ['Xóa khỏi máy', function () { removeMedia(name); }, 'danger']
    ]);
  }
  function setBg(name) { opts.bg = name; saveOpts(); if (!live || !isVideo(byId(live.id))) pushContent(); render(); renderMedia(); }
  function usesMedia(name) { return items.filter(function (i) { return i.files && i.files.indexOf(name) !== -1; }); }
  function renameMedia(name) {
    var ext = name.slice(name.lastIndexOf('.')), input = el('input', { type: 'text', value: name.slice(0, -ext.length), maxLength: 100, autocomplete: 'off' });
    openDialog([el('h2', { textContent: 'Đổi tên file' }), input, buttons('Lưu', function () {
      var to = input.value.trim() + ext;
      if (!input.value.trim() || !ScheduleMedia.kindOf(to)) { toast('Tên không hợp lệ'); return; }
      closeDialog(); if (to !== name) host('media.rename', { from: name, to: to });
    })]);
  }
  function removeMedia(name) {
    var used = usesMedia(name);
    if (live && used.some(function (i) { return i.id === live.id; })) { toast('File này đang chiếu. Dừng trước khi xóa.'); return; }
    confirmBox('Xóa "' + name + '"?', (used.length ? 'File đang dùng trong ' + used.length + ' mục của danh sách; ảnh/video này cũng bị bỏ khỏi các mục đó. ' : '') + 'Không hoàn tác được. File gốc trong thư viện ảnh của máy vẫn còn.', 'Xóa', function () { host('media.remove', { name: name }); });
  }

  /* ---------- tin từ vỏ Android và khung xem trước ---------- */
  function onHost(m) {
    switch (m.ev) {
      case 'tv': tv = { connected: !!m.connected, on: !!m.on, ready: !!m.ready, name: m.name, w: m.w, h: m.h };
        if (!tv.connected && live && isVideo(byId(live.id))) { yt.state = 2; toast('Mất kết nối TV'); }
        renderOutput(); renderBar(); renderDetail(); break;
      case 'tv.ready': if (keepTv) keepTv = false; else resendTv(); break;
      case 'yt': onYt(m.state); break;
      case 'media': media = (m.files || []).filter(function (f) { return ScheduleMedia.kindOf(f); }); mediaBusy = '';
        if (m.renamed) {
          items.forEach(function (i) { if (i.files) i.files = i.files.map(function (f) { return f === m.renamed.from ? m.renamed.to : f; }); });
          if (opts.bg === m.renamed.from) opts.bg = m.renamed.to;
        }
        if (m.removed) {
          items.forEach(function (i) { if (i.files) i.files = i.files.filter(function (f) { return f !== m.removed; }); });
          items = items.filter(function (i) { return !i.files || i.files.length; });
          if (sel && !byId(sel)) sel = null;
        }
        if (opts.bg && media.indexOf(opts.bg) === -1) opts.bg = null;
        if (m.renamed || m.removed) { saveItems(); if (!live || !isVideo(byId(live.id))) pushContent(); }
        saveOpts(); if (m.error) toast(m.error); renderMedia(); render(); break;
      case 'media.progress': mediaBusy = m.text; $('media-note').textContent = m.text; break;
      case 'obs': obs = m; renderOutput(); break;
      case 'kb': if (!m.open) KbdGuard.close(); break;   // bàn phím đóng bằng nút Back: bỏ con trỏ, để lần chạm sau không bị nuốt
      case 'back': onBack(); break;
      case 'version':
        if (m.resume) { var was = load('pfc.live', null); if (was && byId(was.id)) { live = was; keepTv = !!m.keepTv; render(); toFrame('monitor', 'content', contentOf(byId(live.id), live.idx, live.cleared)); } }   // trang vừa tải lại (WebView sập): chiếu tiếp mục cũ; TV còn đang chiếu thì không đụng vào
        $('version').textContent = 'Phiên bản ' + m.name + ' · WebView ' + m.webview; break;
      case 'toast': toast(m.text); break;
    }
  }
  function onBack() {
    if (KbdGuard.close() || closeDialog()) return;
    if (document.body.classList.contains('detail') && innerWidth < 720) { document.body.classList.remove('detail'); return; }
    if ($('q').value) { $('q').value = ''; renderItems(); return; }
    host('exit');
  }
  var YT_ERR = { 2: 'link không đúng', 5: 'máy không phát được video này', 100: 'video đã bị xóa hoặc để riêng tư', 101: 'chủ video không cho phát ngoài YouTube', 150: 'chủ video không cho phát ngoài YouTube', 153: 'YouTube từ chối trình phát (lỗi 153)' };
  function onYt(s) {
    if (!s || !live || !isVideo(byId(live.id))) return;
    if (s.err) toast('Không phát được: ' + (YT_ERR[s.err] || 'lỗi ' + s.err));
    if (s.state !== -2) yt.state = s.state;
    if (s.cur) yt.cur = s.cur; if (s.dur) yt.dur = s.dur;
    updateVideoControls(); renderBar();
  }
  window.addEventListener('message', function (e) {
    if (e.origin !== location.origin || !e.data || e.data.ev !== 'ready') return;
    if (e.source === $('monitor').contentWindow) toFrame('monitor', 'content', contentOf(live && byId(live.id), live ? live.idx : 0, live && live.cleared));
    if (e.source === $('preview').contentWindow) renderDetail();
  });

  /* ---------- gắn sự kiện ---------- */
  function showTab(name) {
    document.querySelectorAll('[data-pane]').forEach(function (p) { p.hidden = p.dataset.pane !== name; });
    document.querySelectorAll('[data-tab]').forEach(function (b) { b.setAttribute('aria-selected', String(b.dataset.tab === name)); });
  }
  document.querySelectorAll('[data-tab]').forEach(function (b) { b.addEventListener('click', function () { showTab(b.dataset.tab); }); });
  $('q').addEventListener('input', renderItems);
  $('q').addEventListener('keydown', function (e) { if (e.key === 'Enter') KbdGuard.close(); });
  $('q-clear').addEventListener('click', function () { $('q').value = ''; renderItems(); $('q').focus(); });
  $('add').addEventListener('click', addMenu);
  $('media-add').addEventListener('click', function () { host('media.pick'); });
  $('back').addEventListener('click', function () { document.body.classList.remove('detail'); });
  $('d-edit').addEventListener('click', function () { var it = byId(sel); if (it) editItem(it); });
  $('go').addEventListener('click', function () { var it = byId(sel); if (it) goLive(it, selIdx); });
  $('prev').addEventListener('click', function () { if (live && isVideo(byId(live.id))) togglePlay(); else step(-1); });
  $('next').addEventListener('click', function () { if (live && isVideo(byId(live.id))) stopLive(); else step(1); });
  $('clear').addEventListener('click', toggleClear);
  $('tv-on').addEventListener('change', function () { host('tv.on', { on: this.checked }); });
  $('next-on').addEventListener('change', function () { opts.nextVerse = this.checked; saveOpts(); if (live && !isVideo(byId(live.id))) pushContent(); renderDetail(); });
  $('obs-on').addEventListener('change', function () { host('obs.set', { on: this.checked }); });
  $('obs-size').addEventListener('input', function () { $('obs-size-v').textContent = this.value; host('obs.set', { size: Number(this.value) }); });
  $('obs-band').addEventListener('input', function () { $('obs-band-v').textContent = this.value + '%'; host('obs.set', { bandOpacity: Number(this.value) }); });
  $('obs-share').addEventListener('click', function () { host('share', { text: obs.url }); });
  $('obs-key').addEventListener('click', function () { confirmBox('Đổi mã phụ đề?', 'Địa chỉ cũ trong OBS sẽ ngừng chạy, phải dán lại địa chỉ mới.', 'Đổi mã', function () { host('obs.newkey'); }); });
  // chạm ra ngoài hộp: hộp có ô nhập thì giữ nguyên để không mất chữ đang gõ
  $('dialog').addEventListener('click', function (e) { if (e.target === this && !this.querySelector('input,textarea')) closeDialog(); });
  document.addEventListener('contextmenu', function (e) { if (!e.target.matches('input,textarea,.url')) e.preventDefault(); });

  showTab('list'); renderItems(); renderDetail(); renderBar(); renderMedia(); renderOutput();
  host('hello');
  window.PFCApp = { onHost: onHost };   // cho test
}());
