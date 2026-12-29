/* Bàn phím rời, bút bấm slide. Phím giống bản desktop; khác một chỗ: mũi tên trái, phải cũng chuyển slide trên Live, vì bút bấm gửi các phím đó. */
'use strict';
const topOpen = () => !!(popMenu || mo || $('#box').classList.contains('open') || $('#add').classList.contains('open') || $('.cd-dialog,.cp-pop'));
const KEYS = {
  'c+s': () => saveSch(false), 'c+o': () => importSongs(), 'c+z': undo, 'c+l': () => setTv(!tv.on), 'c+s+l': () => setTv(false), 'c+h': clear,
  'c+f': () => openAdd(), 'c+s+a': () => openAdd(), 'c+1': () => openAdd('bible'), 'c+2': () => openAdd('song'), 'c+s+enter': goPreview, 'c+enter': showNow,
  'c+a+1': () => { if (MEDIA[0]) setItemBg(cur(), MEDIA[0]); }, 'c+a+2': () => { if (MEDIA[1]) setItemBg(cur(), MEDIA[1]); }, 'c+s+p': () => settings(), 'c+s+b': () => chat(), 'c+s+q': () => host('exit'), delete: () => { if (cur()) removeItem(cur()); }
};
const STEP = { ArrowRight: 1, ArrowDown: 1, PageDown: 1, ' ': 1, ArrowLeft: -1, ArrowUp: -1, PageUp: -1 };
document.addEventListener('keydown', (e) => {
  if (!booted || editorOpen()) return;
  const typing = !!(e.target.closest && e.target.closest('input,textarea,select,[contenteditable]')), over = topOpen(), ctrl = e.ctrlKey || e.metaKey;
  // Esc: đóng hộp trên cùng; không có hộp nào thì Clear. Chỉ bật Clear, không tắt, để bấm vội hai lần không làm chữ hiện lại.
  if (e.key === 'Escape') { e.preventDefault(); if (over || typing || chatOpen()) hostOn.back(); else if (live && !cleared) clear(); return; }
  if (ctrl || e.key === 'Delete') {
    const digit = /^Digit(\d)$/.exec(e.code), k = (ctrl ? 'c+' : '') + (e.altKey ? 'a+' : '') + (e.shiftKey ? 's+' : '') + (digit ? digit[1] : e.key.toLowerCase()), f = KEYS[k];
    if (!f || typing && /^(delete|c\+z)$/.test(k)) return; e.preventDefault(); if (!over || /^c\+(s\+)?[lh]$/.test(k)) f(); return;
  }
  const d = STEP[e.key]; if (!d || typing || over) return; if (live && !isVideo(live.it)) { e.preventDefault(); liveSlide(live.i + d); }
});
const KEY_HELP = [['Slide sau, slide trước trên Live', '→ ↓ Space · ← ↑'], ['Clear', 'Esc · Ctrl+H'], ['Go Live', 'Ctrl+Shift+Enter'], ['Chiếu slide đang xem, giữ nguyên Preview', 'Ctrl+Enter'], ['Bật, tắt Screen Live', 'Ctrl+L'], ['Tìm và thêm bài hát, Kinh Thánh', 'Ctrl+F · Ctrl+2 · Ctrl+1'], ['Xóa mục đang chọn khỏi Schedule', 'Delete'], ['Hoàn tác thay đổi Schedule', 'Ctrl+Z'], ['Lưu Schedule', 'Ctrl+S'], ['Nhập bài hát', 'Ctrl+O'], ['Nền từ ảnh Media thứ 1, thứ 2', 'Ctrl+Alt+1 · Ctrl+Alt+2'], ['Mở phòng chat Kênh Band', 'Ctrl+Shift+B'], ['Cài đặt', 'Ctrl+Shift+P'], ['Thoát', 'Ctrl+Shift+Q']];
