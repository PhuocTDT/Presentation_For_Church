/* Kho media trên cloud (R2, qua cloud/worker): người dùng tự bấm tải trong Cài đặt. Java tải thẳng vào kho; trang chỉ hỏi, gửi token và hiện tiến độ. */
'use strict';
let pack = { on: false, text: '' }, packList = null, packTry = 0;
const mb = (n) => (n >= 1e9 ? (n / 1e9).toFixed(1) + ' GB' : Math.max(1, Math.round(n / 1e6)) + ' MB');
const packRow = () => row('Kho media trên cloud', pack.on ? `<span id="pk">${esc(pack.text)}</span>` : 'Tải toàn bộ ảnh, video nền của hội thánh về máy. Nên dùng Wi-Fi.', pack.on ? act('Dừng', 'packstop') : act('Tải toàn bộ', 'pack'));
async function packStart() {
  if (pack.on) return; if (!(bandS.session && bandS.session.refreshToken)) { loginBox(() => { settings('media'); packStart(); }); return; }
  toast('Đang xem kho media…'); await refreshSession(); let r, j; try { r = await net(AppConfig.CHANNEL + '/media-pack', { headers: { Authorization: 'Bearer ' + bandS.session.idToken } }); j = JSON.parse(r.body); } catch (e) { toast('Không kết nối được máy chủ. Kiểm tra mạng.'); return; }
  if (r.status === 401) { loginBox(() => { settings('media'); packStart(); }); return; } if (r.status !== 200 || !Array.isArray(j.files)) { toast('Kho media chưa sẵn sàng'); return; }
  packList = j.files.filter((f) => isObj(f) && kindOf(f.name) && /^[0-9a-f]{64}$/.test(f.key) && f.size > 0); const need = packList.filter((f) => !hasMedia(f.name)); if (!need.length) { toast('Máy đã có đủ media trong kho'); return; }
  ask('Tải media về máy?', `Còn ${need.length} file, ${mb(need.reduce((a, f) => a + f.size, 0))}. Có thể dừng và tải tiếp sau.`, 'Tải', () => { packTry = 0; packGo(); settings('media'); }, 'pri');
}
function packGo() { pack = { on: true, text: 'Đang tải…' }; host('pack.start', { token: bandS.session.idToken, files: packList.map(({ name, key, size }) => ({ name, key, size })) }); }
hostOn.pack = async (m) => {
  if (m.state === 'run') { pack = { on: true, text: `Đang tải ${m.file}/${m.files} · ${Math.min(100, Math.floor(m.bytes * 100 / m.total))}%` }; const e = $('#pk'); if (e) e.textContent = pack.text; else refreshSettings(); return; }
  pack = { on: false, text: '' };
  if (m.state === 'auth' && packTry++ < 5) { bandS.session.expiresAt = 0; await refreshSession(); if (bandS.session.expiresAt) { packGo(); refreshSettings(); return; } }   // tải lâu hơn một giờ: token hết hạn, lấy token mới rồi tải tiếp
  toast(m.state === 'done' ? 'Đã tải xong media' : m.state === 'stopped' ? 'Đã dừng. Bấm Tải toàn bộ để tải tiếp.' : m.state === 'auth' ? 'Phiên đăng nhập đã hết hạn, vui lòng đăng nhập lại' : m.error || 'Mất kết nối khi đang tải. Bấm Tải toàn bộ để tải tiếp.'); refreshSettings();
};
