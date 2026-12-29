/* Dựng 4 khung: Schedule, Preview, Live, Media. */
'use strict';
const cur = () => byKey(sel);
/* Một khung slide thật 960x540 thu nhỏ theo bề ngang, cùng hình học với live.html (hộp chữ, viền, nền hộp, định dạng riêng, câu kế tiếp).
 * o: style (thử style), blank (đang Clear: chỉ còn nền), next (hiện câu kế tiếp như trên TV) */
const FLEX = { top: '43px', bottom: '43px' };
function canvas(it, i, o = {}) {
  const c = document.createElement('div'), n = document.createElement('div'); c.className = 'cv'; n.className = 'in'; c.append(n);
  if (!it) return c;
  const s = slidesOf(it)[i], bg = isText(it) || audioOnly(it) ? o.bg || bgName(it) : null;
  if (bg) n.style.backgroundImage = `url("${thumbUrl(bg)}")`;
  if (o.blank || !s) return c;
  if (s.file) {
    if (hasMedia(s.file)) { n.style.backgroundImage = `url("${thumbUrl(s.file)}")`; n.classList.add('fit'); }
    else n.insertAdjacentHTML('beforeend', `<div class="miss"><span>Thiếu file</span><small data-no-i18n>${esc(s.file)}</small></div>`);
  }
  if (isText(it) && s.text) {
    const S = o.style || styleOf(it), b = document.createElement('div'), l = document.createElement('div'), t = S.textBox, x = S.boxStyle, px = (v) => v + 'px', four = (m) => [m.top, m.right, m.bottom, m.left].map(px).join(' ');
    b.className = 'bx'; b.style.left = px(t.left); b.style.width = px(t.width);
    if (t.top != null) b.style.top = px(t.top); else if (S.verticalAlign === 'top') b.style.top = FLEX.top; else if (S.verticalAlign === 'bottom') { b.style.top = 'auto'; b.style.bottom = FLEX.bottom; } else { b.style.top = '50%'; b.style.transform = 'translateY(-50%)'; }
    if (x.enabled) {
      const y = document.createElement('div'); y.className = 'by'; y.style.cssText = `border:${+x.borderWidth}px ${x.borderStyle} ${x.borderColor};border-radius:${+x.borderRadius}px`;
      y.style.backgroundColor = x.backgroundColor + Math.round(x.backgroundOpacity * 255).toString(16).padStart(2, '0'); b.append(y);
    }
    l.className = 'ly'; l.dataset.noI18n = ''; Object.assign(l.style, { color: S.color, fontWeight: S.fontWeight, fontStyle: S.fontStyle, textDecoration: S.textDecoration, textAlign: S.textAlign, fontFamily: `"${S.fontFamily}","CMG Sans",sans-serif`, margin: four(S.textMargin), padding: four(S.textPadding) });
    l.textContent = shown(s.text); b.append(l); n.append(b);
    const fit = () => TextFit.fit(l, b, { fontSize: parseFloat(S.fontSize), strokeWidth: S.textStrokeWidth, strokeColor: S.textStrokeColor, autoFit: opt.fit && S.autoFitText !== false, reserveNextVerse: !!opt.next && t.top == null, safeBottom: 488 });
    c._fit = fit;
    if (s.rich) { const m = RichModel.stripChordsMapped(s.text, s.rich); RichRender.render(l, m.text, RichModel.sanitizeParts(m.parts, m.text), { baseSize: parseFloat(S.fontSize) }); c._fit = () => { fit(); if (l._richHandle) l._richHandle.relayout(); }; }
    const nx = o.next && opt.next && slidesOf(it)[i + 1]; if (nx && nx.text) { const d = document.createElement('div'), q = document.createElement('span'); d.className = 'nv'; d.dataset.noI18n = ''; q.textContent = shown(nx.text).split('\n')[0]; d.append(q); n.append(d); }
  }
  if (isVideo(it)) { c.insertAdjacentHTML('beforeend', `<span class="pl">${audioOnly(it) ? IC.note : IC.play}</span>`); if (it.type === 'youtube') c.classList.add('ytb'); }
  return c;
}
const ro = new ResizeObserver((es) => es.forEach((e) => { e.target.firstChild.style.transform = `scale(${e.contentRect.width / 960})`; }));
function mount(root) { root.querySelectorAll('.cv').forEach((c) => { if (c._ok) return; c._ok = 1; ro.observe(c); c.firstChild.style.transform = `scale(${c.clientWidth / 960})`; if (c._fit) c._fit(); }); }
function wipe(root) { root.querySelectorAll('.cv').forEach((c) => ro.unobserve(c)); root.textContent = ''; }
const empty = (t) => `<div class="empty">${t}</div>`;

const kindName = (it) => (isText(it) ? slidesOf(it).length + ' slide' : it.type === 'video' ? 'Video' : it.type === 'youtube' ? (audioOnly(it) ? 'YouTube, chỉ tiếng' : 'YouTube') : it.files.length + ' ảnh');
const onAir = (it) => !!live && same(live.it.scheduleId, it.scheduleId);
function rList() {
  const L = $('#list'), y = L.scrollTop; wipe(L);
  if (!items.length) { L.innerHTML = empty('Chưa có mục nào.<br>Bấm Thêm để chọn bài hát hoặc Kinh Thánh, hoặc kéo ảnh từ Media vào đây.'); return; }
  items.forEach((it) => {
    const d = document.createElement('div'), on = onAir(it); d.className = 'it' + (same(it.scheduleId, sel) ? ' sel' : '') + (on ? ' air' : ''); d.dataset.id = it.scheduleId; d.append(canvas(it, 0));
    d.insertAdjacentHTML('beforeend', `<div class="tx"><b data-no-i18n>${esc(it.title)}</b><small>${on ? '<span class="lv">LIVE</span>' : ''}<span>${kindName(it)}</span></small></div><button class="ic" data-more aria-label="Tùy chọn">${IC.more}</button>`); L.append(d);
  });
  L.scrollTop = y; mount(L);
}
function slidesUi(root, it, i, m, air) {
  const key = it ? it.scheduleId + m : '', y = root._k === key ? root.scrollTop : 0; root._k = key; wipe(root);
  if (!it) { root.innerHTML = empty(air ? 'Chưa chiếu gì.' : 'Chạm một mục trong Schedule để xem trước.'); return; }
  const g = document.createElement('div'), badge = !tv.connected ? 'CHƯA CÓ TV' : !tv.on ? 'TV TẮT' : cleared ? 'CLEAR' : 'ON AIR', S = slidesOf(it), text = isText(it); g.className = m === 'slide' ? 'grid' : 'rows';
  S.forEach((t, k) => {
    const b = document.createElement('button'), color = t.label ? getLabelColor(t.label) || '#64748b' : ''; b.className = 'sl' + (k === i ? ' on' : ''); b.dataset.i = k;
    if (color) { b.classList.add('lab'); b.style.setProperty('--lab', color); }
    const cap = text ? (m === 'slide' ? (t.label ? `<span data-no-i18n>${esc(t.label)}</span>` : `<span>Slide ${k + 1}</span>`) : `<span>${k + 1}</span>`) : `<span>${m === 'slide' ? (it.type === 'image' ? 'Ảnh ' + (k + 1) : 'Video') : k + 1}</span>`;
    b.innerHTML = `<div class="cap">${cap}${air && k === i ? `<em>${badge}</em>` : ''}</div>`;
    if (m === 'slide' || !text) b.append(canvas(it, k, air ? { bg: liveBgName(it) } : {})); else {
      const p = document.createElement('p'); p.dataset.noI18n = '';
      if (t.label) { const u = document.createElement('u'); u.className = 'lb'; u.textContent = t.label; p.append(u); u.style.setProperty('--lb', color); }
      p.append(shown(t.text)); b.append(p);
    }
    g.append(b);
  });
  root.append(g); mount(root); root.scrollTop = y;
  const on = g.children[i]; if (on) { const a = on.getBoundingClientRect(), z = root.getBoundingClientRect(); if (a.top < z.top) root.scrollTop -= z.top - a.top + 8; else if (a.bottom > z.bottom) root.scrollTop += a.bottom - z.bottom + 8; }
}
function foot(id, show, cv, h, it, none) {
  const f = $(id); f.classList.toggle('show', show); wipe(f); if (!show) return; f.append(cv);
  f.insertAdjacentHTML('beforeend', `<div><b>${h}</b>${it ? `<span data-no-i18n>${esc(it.title)}</span>` : `<span>${none}</span>`}</div>`); mount(f);
}

/* ---------- nghe thử video, YouTube ngay trên máy tính bảng ---------- */
function ytFrame(it, auto, start) {
  const f = document.createElement('iframe'); f.src = YT.embedUrl(it.ytId, { controls: 1, start }).replace('autoplay=1', auto ? 'autoplay=1' : 'autoplay=0'); f.title = 'YouTube';
  f.setAttribute('sandbox', 'allow-scripts allow-same-origin allow-presentation'); f.setAttribute('referrerpolicy', 'strict-origin-when-cross-origin'); f.allow = 'autoplay; encrypted-media';
  f.onload = () => { let n = 0; const t = setInterval(() => { if (++n > 8 || !f.isConnected) clearInterval(t); else f.contentWindow.postMessage('{"event":"listening","id":1,"channel":"widget"}', YT.EMBED_ORIGIN); }, 500); }; return f;
}
// YouTube báo vị trí đang phát: xem thử tới đâu thì Go Live phát từ đó, đổi hình/tiếng cũng phát tiếp đúng chỗ
addEventListener('message', (e) => {
  if (e.origin !== YT.EMBED_ORIGIN) return; const f = $$('.player iframe').find((x) => x.contentWindow === e.source); if (!f) return; let d; try { d = JSON.parse(e.data); } catch (x) { return; }
  const c = d && d.event === 'infoDelivery' && d.info && d.info.currentTime; if (typeof c !== 'number') return; f._t = c; if (f.closest('#live') && live && audioOnly(live.it)) ytp.cur = c;
});
const modeChips = (it) => { const d = document.createElement('div'); d.className = 'ch ytm'; d.innerHTML = [['video', 'Cả hình và tiếng'], ['audio', 'Chỉ tiếng']].map(([v, t]) => `<button data-ym="${v}" class="${(audioOnly(it) ? 'audio' : 'video') === v ? 'on' : ''}">${t}</button>`).join(''); return d; };
const setYtMode = (it, m) => { if (it && it.type === 'youtube' && m !== (audioOnly(it) ? 'audio' : 'video')) { if (m === 'video' && onAir(it) && !tvOut()) { toast('Chưa có TV: cắm cáp HDMI trước khi phát video.'); return; } if (byKey(it.scheduleId)) replaceItem(it.scheduleId, { ...it, ytMode: m }); else goLive({ ...it, ytMode: m }, 0, ytp.cur); } };
function player(root, key, make) { if (root._pl === key) return; root._pl = key; root._k = ''; wipe(root); const d = document.createElement('div'); d.className = 'player'; d.append(...make()); root.append(d); mount(root); }
const para = (t) => { const p = document.createElement('p'); p.textContent = t; return p; };
function takePreviewTime(it) { const v = $('#p-body video'), f = $('#p-body iframe'); return !same(it.scheduleId, sel) ? 0 : v && it.type === 'video' ? Math.floor(v.currentTime) : f && it.type === 'youtube' ? Math.floor(f._t || 0) : 0; }
function rPrev() {
  const it = cur(), B = $('#p-body'); ps = clamp(ps, 0, Math.max(0, slidesOf(it).length - 1));
  $('#go').disabled = $('#now').disabled = !it; $('#sty').disabled = !isText(it);
  if (it && isVideo(it)) {
    foot('#p-ft', false);
    const busy = onAir(it);
    player(B, 'v' + it.scheduleId + busy + it.ytMode + hasMedia(it.files && it.files[0]), () => {
      if (busy || (it.type === 'video' && !hasMedia(it.files[0]))) return [canvas(it, 0), para(busy ? 'Mục này đang chiếu. Điều khiển ở khung Live.' : 'Máy này không có file video đó')];
      let v; if (it.type === 'youtube') v = ytFrame(it); else { v = document.createElement('video'); Object.assign(v, { src: mediaUrl(it.files[0]), controls: true, playsInline: true, preload: 'metadata', disablePictureInPicture: true }); v.setAttribute('controlslist', 'nodownload nofullscreen'); }
      return [v, ...(it.type === 'youtube' ? [modeChips(it)] : []), para(audioOnly(it) ? 'Khung này để nghe thử. Go Live sẽ phát tiếng ở loa máy tính bảng, TV chỉ hiện tên.' : 'Khung này để xem thử trên máy tính bảng. Bấm Go Live để phát lên TV.')];
    });
    return;
  }
  B._pl = '';
  const m = opt.mode.p; foot('#p-ft', m === 'text', canvas(it, ps, { next: true }), 'PREVIEW OUTPUT', it, 'Chưa chọn mục'); slidesUi(B, it, ps, m, false);
}
function rLive() {
  const it = live && live.it, i = live ? live.i : 0, L = $('#live'), out = tvOut(), B = $('#l-body'), m = opt.mode.l;
  L.classList.toggle('clr', cleared && out); L.classList.toggle('off', !out);
  if (it && isVideo(it)) {
    foot('#l-ft', false);
    player(B, 'v' + it.scheduleId + it.ytMode, () => (audioOnly(it) ? [ytFrame(it, true, ytp.cur), audioUi(it), para('Tiếng phát từ máy tính bảng. TV hiện tên bài trên nền.')] : [playerUi(it)])); rPlayer();
  } else { B._pl = ''; foot('#l-ft', m === 'text', canvas(it, i, { blank: cleared || !out, next: true, bg: liveBgName(it) }), !tv.connected ? 'CHƯA CÓ TV' : !tv.on ? 'SCREEN LIVE ĐANG TẮT' : cleared ? 'ĐANG CLEAR' : 'MIRROR LIVE', it, 'Chưa chiếu gì'); slidesUi(B, it, i, m, true); }
  $('#clr').disabled = !live; $('#clr').setAttribute('aria-pressed', cleared); $('#scr').setAttribute('aria-pressed', tv.on); $('#obs').setAttribute('aria-pressed', !!obs.on);
  const s = $('#tvst'); s.className = out ? 'on' : ''; s.lastElementChild.textContent = !tv.connected ? 'Chưa cắm TV' : tv.on ? 'TV: ' + (tv.name || 'HDMI') : 'TV đang tắt';
}
const stopHtml = `<button class="btn ghost stp" data-pl="stop">${IC.stop}<span>Dừng</span></button>`;
// Thanh điều khiển video trên TV: ảnh và tên bài, thanh tua, một hàng nút, âm lượng, chọn hình hay chỉ tiếng (YouTube)
function playerUi(it) {
  const d = document.createElement('div'); d.className = 'plc';
  d.innerHTML = `<div class="now"><div class="tt"><b data-no-i18n>${esc(it.title)}</b><small data-st></small></div></div>
  <div class="ln"><output data-tm>0:00</output><input type="range" data-seek min="0" max="0" step="1" value="0" aria-label="Vị trí phát"><output data-du>0:00</output></div>
  <div class="ln sk"><button class="btn ghost" data-pl="back" aria-label="Lùi 10 giây">${IC.back10}</button><button class="btn pri" data-pl="play"></button><button class="btn ghost" data-pl="fwd" aria-label="Tới 10 giây">${IC.fwd10}</button>${stopHtml}</div>
  <div class="ln"><button class="btn ghost mu" data-pl="mute"></button><input type="range" data-vol min="0" max="100" value="${volume}" aria-label="Âm lượng"><output data-vv>${volume}</output></div>`;
  d.querySelector('.now').prepend(canvas(it, 0)); if (it.type === 'youtube') d.append(modeChips(it)); return d;
}
function audioUi(it) { const d = document.createElement('div'); d.className = 'ln'; d.append(modeChips(it)); d.insertAdjacentHTML('beforeend', stopHtml); return d; }
function rPlayer() {
  const d = $('#l-body .plc'); if (!d || !live) return; const q = (s) => d.querySelector(s), on = playing() && !cleared, key = on ? 'pause' : 'play', open = ytp.dur > 0;
  q('[data-st]').textContent = cleared ? 'Đang Clear' : { 0: 'Đã hết', 1: 'Đang phát trên TV', 2: 'Đang tạm dừng', 3: 'Đang tải' }[ytp.state] || 'Đang mở…'; d.classList.toggle('run', on);
  const b = q('[data-pl=play]'); if (b.dataset.st !== key) { b.dataset.st = key; b.innerHTML = IC[key] + `<span>${on ? 'Tạm dừng' : 'Phát'}</span>`; }
  const m = q('[data-pl=mute]'), mk = muted ? 'volx' : 'vol'; if (m.dataset.st !== mk) { m.dataset.st = mk; m.innerHTML = IC[mk]; m.setAttribute('aria-label', muted ? 'Bật tiếng' : 'Tắt tiếng'); m.setAttribute('aria-pressed', muted); d.classList.toggle('mut', muted); }
  q('[data-seek]').disabled = q('[data-pl=back]').disabled = q('[data-pl=fwd]').disabled = !open; q('[data-seek]').max = Math.floor(ytp.dur); q('[data-du]').textContent = clock(ytp.dur);
  if (!dragSeek) { q('[data-seek]').value = Math.floor(ytp.cur); q('[data-tm]').textContent = clock(ytp.cur); }
}
$('#l-body').addEventListener('input', (e) => { const t = e.target; if (t.matches('[data-seek]')) { dragSeek = true; t.parentNode.querySelector('[data-tm]').textContent = clock(t.value); } else if (t.matches('[data-vol]')) { volume = +t.value; if (muted) mute(); t.parentNode.querySelector('output').textContent = volume; ytSend({ action: 'volume', vol: volume }); } });
$('#l-body').addEventListener('change', (e) => { if (e.target.matches('[data-seek]')) { dragSeek = false; ytp.cur = +e.target.value; ytSend({ action: 'seek', sec: ytp.cur }); rPlayer(); } });

/* ---------- Media ---------- */
function arrows() { const s = $('#strip'); $('#ml').disabled = s.scrollLeft < 4; $('#mr').disabled = s.scrollLeft + s.clientWidth > s.scrollWidth - 4; }
let mediaBusy = '';
function rMedia() {
  const s = $('#strip'), x = s.scrollLeft; $('#m-note').textContent = mediaBusy; s.classList.toggle('none', !MEDIA.length);
  s.innerHTML = MEDIA.length ? MEDIA.map((m, i) => `<button class="md${m === opt.bg ? ' bg' : ''}" data-i="${i}"><img src="${esc(thumbUrl(m))}" alt="" loading="lazy" draggable="false"><span data-no-i18n>${esc(m.replace(/\.[^.]+$/, ''))}</span>${kindOf(m) === 'video' ? '<i>Video</i>' : ''}${m === opt.bg ? '<i class="b">Nền</i>' : ''}</button>`).join('') : empty('Chưa có ảnh hay video. Bấm nút thêm ảnh ở trên để nhập từ máy.');
  s.scrollLeft = x; arrows();
}
const rSeg = () => $$('.seg[data-seg]').forEach((s) => s.querySelectorAll('button').forEach((b) => b.setAttribute('aria-pressed', opt.mode[s.dataset.seg] === b.dataset.m)));
function all() { rList(); rPrev(); rLive(); rMedia(); rSeg(); }

$('#list').onclick = (e) => { const d = e.target.closest('.it'); if (!d) return; const it = byKey(d.dataset.id), m = e.target.closest('[data-more]'); if (m) return itemMenu(it, m); if (!same(sel, it.scheduleId)) { sel = it.scheduleId; ps = onAir(it) ? live.i : 0; rList(); rPrev(); } };
// chạm một lần: chọn slide; chạm đúp cùng một slide: chiếu. Tự đếm vì khung được vẽ lại sau mỗi lần chạm.
let tapped = null;
$('#p-body').onclick = (e) => { const y = e.target.closest('[data-ym]'); if (y) return setYtMode(cur(), y.dataset.ym); const b = e.target.closest('.sl'); if (!b) return; const i = +b.dataset.i, t = tapped; tapped = { sel, i, at: e.timeStamp }; if (t && same(t.sel, sel) && t.i === i && e.timeStamp - t.at < 400) { tapped = null; ps = i; goPreview(); } else { ps = i; rPrev(); } };
$('#l-body').onclick = (e) => { const p = e.target.closest('[data-pl]'), b = e.target.closest('.sl'); const y = e.target.closest('[data-ym]'); if (y) setYtMode(live && live.it, y.dataset.ym); else if (p) ({ stop: stopLive, play: togglePlay, back: () => skip(-10), fwd: () => skip(10), mute })[p.dataset.pl](); else if (b) liveSlide(+b.dataset.i); };
$('#go').onclick = goPreview; $('#now').onclick = showNow; $('#clr').onclick = clear; $('#scr').onclick = () => setTv(!tv.on);
$$('.seg[data-seg]').forEach((s) => { s.onclick = (e) => { const b = e.target.closest('button'); if (b) setMode(s.dataset.seg, b.dataset.m); }; });
function setMode(k, m) { opt.mode = { ...opt.mode, [k]: m }; saveOpt(); rSeg(); if (k === 'p') rPrev(); else rLive(); }
$('#strip').onscroll = arrows; const page = (d) => () => { const s = $('#strip'); s.scrollBy({ left: d * s.clientWidth * 0.8, behavior: 'smooth' }); }; $('#ml').onclick = page(-1); $('#mr').onclick = page(1);
