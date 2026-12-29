/* Hộp soạn bài: chạy đúng mã của bản desktop (editor.html do build-www.mjs sinh ra) trong một khung phủ cả màn hình.
 * Và bàn phím ảo: nó là một lớp đè lên trên, bố cục giữ nguyên, chỉ hộp đang gõ trượt lên vừa đủ để thấy con trỏ. */
'use strict';
let edF = null, edBusy = false, edZ = 1, edTarget = null;
let FW = 0, FH = 0, kbH = 0;
const TYPE = 'input:not([type=range]):not([type=checkbox]),textarea,[contenteditable]';
function edSize() { if (!edF) return; edZ = clamp(Math.min(innerWidth / 900, innerHeight / 600), 1, 1.25); Object.assign(edF.style, { width: innerWidth / edZ + 'px', height: FH / edZ + 'px', transform: `scale(${edZ})` }); }
let edNext = null;   // lệnh mở đến lúc khung còn đang nạp: chạy khi nạp xong
function edReady(cb) { if (edF) { if (edBusy) edNext = cb; else cb(); return; } edBusy = true; edNext = cb; edF = document.createElement('iframe'); edF.id = 'edf'; edF.title = 'Soạn bài hát'; edF.onload = () => { edBusy = false; const f = edNext; edNext = null; f(); }; edF.src = 'editor.html'; document.body.append(edF); edSize(); }
// Trình soạn giữ nền trong style.background, còn máy tính bảng giữ ở item.background: đổi qua lại khi mở và lưu.
let edBg = null;
const ownBg = (x) => cleanBg(x.background) || cleanBg(x.style && x.style.background) || cleanBg(x.lastBackground);
function openEditor(target, it) {
  edReady(() => {
    edTarget = target; edBg = it ? ownBg(it) : null; edF.style.display = 'block'; edSize();
    edF.contentWindow.ED.open(it && { id: 'x', type: it.type || 'song', title: it.title, lyrics: it.lyrics, style: { ...cleanStyle(it.style || opt[it.type === 'bible' ? 'bible' : 'song']), background: edBg && { ...edBg, url: mediaUrl(edBg.mediaName) } }, rich: it.rich }, opt.song, MEDIA.map((m) => ({ name: m, type: kindOf(m), url: mediaUrl(m) })), opt.lang, FONTS_OWN.map((f) => ({ name: f.name, url: '/userfonts/' + encodeURIComponent(f.file) })));
  });
}
const editItem = (it) => openEditor({ sch: it.scheduleId }, it), editSong = (s) => openEditor(s ? { lib: s.id } : {}, s);
const editorOpen = () => !!edF && edF.style.display === 'block';
window.edClosed = () => { const a = edF.contentDocument.activeElement; if (a) a.blur(); edF.blur(); edF.style.display = 'none'; window.focus(); kbd(); };
/* Lưu: một bài trong thư viện và các mục cùng bài trong Schedule luôn khớp nhau (như bản desktop). */
window.edSave = (d) => {
  const t = edTarget, old = t.sch != null ? byKey(t.sch) : null, bible = !!old && old.type === 'bible', b = { title: String(d.title || '').trim().slice(0, 300) || 'Không tên', lyrics: String(d.lyrics || '').replace(/\r\n?/g, '\n').slice(0, 100000), style: cleanStyle(d.style) }, bg = b.style.background || null, bgNew = (bg ? bg.mediaName : '') !== (edBg ? edBg.mediaName : ''); delete b.style.background; edBg = bg;
  const rich = !bible && d.rich ? RichModel.sanitizeRich(d.rich, b.lyrics) : null, apply = (x) => { const { rich: r0, ...y } = x; return { ...y, ...b, background: bgNew ? bg : cleanBg(x.background) || cleanBg(x.style && x.style.background), ...(bgNew && x.lastBackground ? { lastBackground: bg } : {}), ...(rich ? { rich } : {}) }; };
  H();
  if (bible) items = items.map((x) => (x === old ? apply(x) : x));
  else {
    let id = old ? old.id : t.lib; const at = id == null ? -1 : SONGS.findIndex((s) => same(s.id, id));
    if (at >= 0) { SONGS = SONGS.slice(); SONGS[at] = apply(SONGS[at]); items = items.map((x) => (x.type === 'song' && same(x.id, id) ? apply(x) : x)); }
    else { id = Date.now(); const s = apply({ id, type: 'song' }); SONGS = [s, ...SONGS]; if (old) items = items.map((x) => (x === old ? { ...apply(x), id } : x)); else if (t.lib == null && !$('#add').classList.contains('open')) { const it = mkSong(s); items = [...items, it]; sel = it.scheduleId; ps = 0; } edTarget = { lib: id }; toast(old || $('#add').classList.contains('open') ? 'Đã lưu vào thư viện' : 'Đã lưu vào thư viện và thêm vào Schedule'); }
    reIndex(); saveSongs(); rRes(true);
  }
  saveItems(); syncLive(); all(); return 'x';
};

/* ---------- bàn phím ảo ---------- */
hostOn.kb = (m) => { kbH = m.open ? (Number(m.part) || 0) * FH : 0; if (!m.open) closeTyping(); kbd(); };
const typingEl = () => { let a = document.activeElement; if (a && a === edF) a = editorOpen() ? edF.contentDocument.activeElement : null; return a && a.matches(TYPE) ? a : null; };
// Người dùng tự hạ bàn phím: bỏ luôn con trỏ, để cú chạm tiếp theo có tác dụng ngay
function closeTyping() { const a = typingEl(); if (a && a.ownerDocument === document) a.blur(); }
function sz() { if (innerWidth !== FW || innerHeight > FH || !typingEl()) { FW = innerWidth; FH = innerHeight; } document.documentElement.style.setProperty('--vh', FH + 'px'); edSize(); kbd(); }
let slid = null;
function kbd() {
  const top = kbH > 0 ? FH - kbH : Infinity, a = typingEl(), up = (e, n) => { if (slid && slid !== e) slid.style.translate = ''; slid = e; if (e) e.style.translate = n > 0 ? `0 ${-n}px` : ''; };
  if (edF && edF.contentWindow.ED) edF.contentWindow.ED.kb(top / edZ); $('#res').style.paddingBottom = ''; if (!a || top === Infinity || a.ownerDocument !== document) return up(null);
  const p = a.closest('.pop,.cd-dialog,#chat'); if (!p) return up(null);
  const old = parseFloat((p.style.translate || '0 0').split(' ')[1]) || 0, r = a.getBoundingClientRect(), b = p.getBoundingClientRect(); up(p, Math.min(b.top - old - 8, Math.max(0, (b.height <= top - 16 ? b.bottom : r.bottom) - old + 8 - top)));
  if (p.closest('#add')) $('#res').style.paddingBottom = Math.max(0, p.getBoundingClientRect().bottom - top) + 'px';
}
addEventListener('resize', sz); document.addEventListener('focusin', () => setTimeout(kbd)); document.addEventListener('focusout', () => setTimeout(kbd));
