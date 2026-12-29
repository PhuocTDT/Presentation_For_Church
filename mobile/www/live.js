/* Chiếu lên TV. Trạng thái nằm ở đây; màn TV chỉ nhận lệnh, nên cắm lại HDMI thì gửi lại toàn bộ là đúng chỗ cũ. */
'use strict';
let ytp = { state: -1, cur: 0, dur: 0 }, keepTv = false, dragSeek = false;
const tvOut = () => tv.connected && tv.on;
const toTv = (ch, data) => host('tv.send', { msg: { ch, data } }), ytSend = (m) => toTv('youtube', m);
const audioOnly = (it) => !!it && it.type === 'youtube' && it.ytMode === 'audio', onTvPlayer = (it) => isVideo(it) && !audioOnly(it);

// Nền trên màn chiếu: mục có nền riêng thì dùng nền đó, không thì nền chung, không có nữa thì giữ nền đang chiếu (như bản desktop)
let liveBg = null;
const liveBgName = (it) => (isText(it) || audioOnly(it) ? bgName(it) : null) || (liveBg && hasMedia(liveBg) ? liveBg : null);
function contentOf(it, i, off) {
  const list = slidesOf(it), s = !off && it && list[i], next = list[i + 1];
  let text = s ? s.text : '', rich = null;
  if (audioOnly(it)) text = off ? '' : '♪ ' + it.title;
  else if (s && s.rich) { const m = RichModel.stripChordsMapped(s.text, s.rich); text = m.text; rich = RichModel.partsEmpty(m.parts) ? null : m.parts; }
  else text = text.replace(/\[.*?\]/g, '');
  const { background, ...style } = styleOf(it);
  return {
    text, rich, style: { ...style, autoFitText: opt.fit && style.autoFitText !== false }, background: it ? bgObj(liveBgName(it)) : null,
    reserveNextVerse: !!opt.next, nextVerse: s && opt.next && isText(it) && next ? shown(next.text).split('\n')[0] : '',
    media: s && it.type === 'image' && hasMedia(s.file) ? { kind: 'image', url: mediaUrl(s.file) } : null
  };
}
function pushContent() {
  const it = live && live.it, c = contentOf(it, live ? live.i : 0, cleared);
  if (c.background) liveBg = c.background.mediaName;
  toTv('content', c);
  host('obs.text', { text: isText(it) ? c.text : '', fontFamily: c.style.fontFamily });
}
const loadMsg = (it, start) => (it.type === 'youtube' && !ytLocal(it) ? { action: 'load', id: it.ytId, start } : { action: 'load', file: ytLocal(it) || mediaUrl(it.files[0]), plain: true, start });
// Nạp video lên TV. Đang Clear thì video máy nạp sẵn nhưng ẩn, còn YouTube đợi tắt Clear mới nạp (trình phát của họ không ẩn được từ đầu).
let waitClear = false, embedded = null;   // embedded: TV đang mở trình phát của YouTube (true) hay file trong máy (false); null = app vừa mở lại, TV vẫn đang phát
function loadTv(it, start) {
  embedded = it.type === 'youtube' && !ytLocal(it); waitClear = cleared && embedded; if (waitClear) return;
  ytSend(loadMsg(it, start)); ytSend({ action: 'volume', vol: 100 }); if (muted) ytSend({ action: 'mute' }); if (cleared) videoClear(true);
}
function resendTv() {
  pushContent();
  if (live && onTvPlayer(live.it)) loadTv(live.it, Math.floor(ytp.cur));
}
const saveLive = () => local.set('pfc.live', live && { id: live.it.scheduleId, i: live.i, cleared, bg: liveBg });
function stopVideo() { if (live && onTvPlayer(live.it)) ytSend({ action: 'stop' }); }
function goLive(it, i, from) {
  if (!it) return;
  if (onTvPlayer(it) && !tvOut()) { toast(tv.connected ? 'Screen Live đang tắt. Bật lên rồi mới phát được video.' : 'Chưa có TV: cắm cáp HDMI trước khi phát video.', tv.connected ? 'Bật' : '', () => setTv(true)); return; }
  if (it.type === 'video' && !hasMedia(it.files[0])) { toast('Máy này không có file video đó'); return; }
  const start = from == null ? takePreviewTime(it) : Math.floor(from);
  stopVideo(); const off = !!live && cleared; live = { it, i }; cleared = off; muted = false; ytp = { state: -1, cur: start, dur: 0 };
  pushContent();
  if (onTvPlayer(it)) loadTv(it, start);
  saveLive(); rList(); rPrev(); rLive();
  if (cleared) toast('Đang Clear: TV chỉ hiện nền', 'Tắt Clear', () => { if (cleared) clear(); });
  else if (!onTvPlayer(it) && !audioOnly(it)) { if (!tv.connected) toast('Chưa có TV: nội dung sẽ hiện khi cắm cáp HDMI'); else if (!tv.on) toast('Screen Live đang tắt, TV chưa hiện gì', 'Bật', () => setTv(true)); }
}
// Đưa mục ở Preview lên Live rồi mở sẵn mục kế tiếp ở Preview (như bản desktop). Mục cuối, hoặc chưa chiếu được, thì đứng yên.
function goPreview() {
  const it = cur(), n = items[items.indexOf(it) + 1]; goLive(it, ps); if (!it || !n || !live || live.it !== it || onTvPlayer(it) && !tvOut()) return;
  sel = n.scheduleId; ps = 0; rList(); rPrev(); $('#list .sel').scrollIntoView({ block: 'nearest' });
}
// Menu Chiếu và Ctrl+Enter: đưa slide đang xem lên TV, Preview đứng yên
const showNow = () => goLive(cur(), ps);
// Đổi nền đang chiếu ngay (chạm đúp một ảnh trong Media)
function bgToLive(name) {
  const it = live && live.it; if (!it) { toast('Chưa chiếu gì'); return; } if (!isText(it) && !audioOnly(it)) { toast('Ảnh và video không dùng nền'); return; }
  if (byKey(it.scheduleId)) { setItemBg(it, name); toast('Đã đổi nền đang chiếu', 'Hoàn tác', undo); } else { live.it = { ...it, background: { mediaName: name, mediaType: kindOf(name) } }; pushContent(); saveLive(); rLive(); toast('Đã đổi nền đang chiếu'); }
}
function liveSlide(i) { if (!live || i < 0 || i >= slidesOf(live.it).length) return; live.i = i; pushContent(); saveLive(); rLive(); }
function videoClear(on) { if (!(embedded ?? (live.it.type === 'youtube' && !ytLocal(live.it)))) ytSend({ action: on ? 'hide' : 'show' }); else ytSend({ action: on ? 'pause' : 'play' }); }
// Clear là trạng thái: đổi slide, đổi bài, Go Live, đổi nền đều giữ; chỉ nút Clear (hoặc Dừng chiếu) tắt nó
function clear() { if (!live) return; cleared = !cleared; if (onTvPlayer(live.it)) { if (waitClear && !cleared) loadTv(live.it, Math.floor(ytp.cur)); else videoClear(cleared); } else pushContent(); saveLive(); rLive(); }
function stopLive() { stopVideo(); live = null; cleared = false; liveBg = null; pushContent(); saveLive(); all(); }
function setTv(on) { tv.on = on; host('tv.on', { on }); rLive(); }
// Mục đang chiếu vừa bị sửa hoặc xóa khỏi Schedule: sửa thì TV đổi theo, xóa thì vẫn chiếu tiếp bản đang có.
function syncLive() {
  if (!live) return; const n = byKey(live.it.scheduleId); if (!n || n === live.it) return;
  const old = live.it; live.it = n; if (isText(old) && bgName(old) && !bgName(n)) liveBg = null; live.i = clamp(live.i, 0, slidesOf(n).length - 1);
  if (isVideo(n)) { if (old.ytId !== n.ytId || old.ytMode !== n.ytMode) { if (onTvPlayer(old)) ytSend({ action: 'stop' }); goLive(n, 0, old.ytId === n.ytId ? ytp.cur : 0); } } else pushContent();
}
const playing = () => ytp.state === 1 || ytp.state === 3;
const skip = (d) => { ytp.cur = clamp(ytp.cur + d, 0, ytp.dur || 1e6); ytSend({ action: 'seek', sec: ytp.cur }); rPlayer(); };
let muted = false;
function mute() { muted = !muted; ytSend({ action: muted ? 'mute' : 'unmute' }); rPlayer(); }
function togglePlay() { if (cleared) clear(); else ytSend({ action: playing() ? 'pause' : 'play' }); }
const clock = (s) => { s = Math.floor(Number(s) || 0); return Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0'); };
const YT_ERR = { 2: 'link không đúng', 5: 'máy không phát được video này', 100: 'video đã bị xóa hoặc để riêng tư', 101: 'chủ video không cho phát ngoài YouTube', 150: 'chủ video không cho phát ngoài YouTube', 153: 'YouTube từ chối trình phát (lỗi 153)' };

hostOn.tv = (m) => {
  tv = { connected: !!m.connected, on: !!m.on, ready: !!m.ready, name: String(m.name || ''), w: m.w, h: m.h };
  if (!tvOut() && live && onTvPlayer(live.it) && playing()) { ytp.state = 2; if (!tv.connected) toast('Mất kết nối TV'); }
  rLive(); refreshSettings();
};
hostOn['tv.ready'] = () => { if (keepTv) keepTv = false; else resendTv(); };
hostOn.yt = (m) => {
  const s = m.state; if (!s || !live || !onTvPlayer(live.it)) return;
  if (s.err) toast('Không phát được: ' + (YT_ERR[s.err] || 'lỗi ' + s.err));
  if (s.state !== -2 && s.state != null) ytp.state = s.state;
  if (s.cur) ytp.cur = s.cur; if (s.dur) ytp.dur = s.dur;
  rPlayer();
};
