/* Kênh Band: đăng nhập, phòng chat, báo hiệu, setlist, ảnh hợp âm, người trong phòng. Phần nối mạng là relay-client.js của desktop.
 * KHÔNG truyền getLibraryIndex/listBackgroundImages: máy tính bảng không ghi đè thư viện trên cloud do laptop đẩy lên. */
'use strict';
const REPLIES = ['Đã nhận', 'Chờ một chút', 'Lặp lại điệp khúc', 'Bài kế tiếp', 'Kết thúc'];
let bandS = {}, relay = null, bandState = 'off', bandErr = '', feed = [], clients = [], unread = 0, pendingPw = null, wantBand = false;
const seenEnv = new Set(), handled = local.get('pfc.setlists', {});
const bandSave = () => host('secret.put', { name: 'band', data: JSON.stringify(bandS) });
const hex32 = () => [...crypto.getRandomValues(new Uint8Array(32))].map((b) => b.toString(16).padStart(2, '0')).join('');
const hhmm = (t) => new Date(t || Date.now()).toTimeString().slice(0, 5);
hostOn.secret = (m) => { if (m.name === 'band') { try { const v = JSON.parse(m.data); if (isObj(v)) bandS = v; } catch (e) { /* chưa đăng nhập */ } } };
const logged = () => !!(bandS.session && bandS.session.refreshToken && bandS.cfg);
const ident = async (path, body) => { let r; try { r = await BandNet.fetch(AppConfig.IDENTITY + path, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) }); } catch (e) { throw new Error('Không kết nối được máy chủ. Kiểm tra mạng.'); } const j = await r.json().catch(() => ({})); if (!r.ok) throw new Error(j.error || 'Không thực hiện được, vui lòng thử lại.'); return j; };
async function refreshSession() { const s = bandS.session; if (!s || !s.refreshToken || (s.idToken && Date.now() < s.expiresAt - 300000)) return; try { const j = await ident('/refresh', { email: s.email, refreshToken: s.refreshToken }); if (j.idToken && bandS.session === s) { bandS.session = { ...s, idToken: j.idToken, accessToken: j.accessToken || s.accessToken, expiresAt: Date.now() + (Number(j.expiresIn) || 3600) * 1000 }; bandSave(); } } catch (e) { /* mất mạng: giữ phiên cũ */ } }
function mkRelay() {
  return createRelayClient({
    store: { load: () => bandS.cfg, save: (c) => { bandS.cfg = c; bandSave(); return c; } }, operatorAuthStore: { load: () => bandS.session || {} }, refreshOperatorSession: refreshSession, onEvent: onEnv, onSetlist,
    onPresence: (l) => { clients = l || []; rChat(); }
  });
}
async function bandStart() {
  if (!logged() || bandState === 'on' || bandState === 'wait') return; wantBand = true; bandState = 'wait'; bandErr = ''; rChat(); relay = relay || mkRelay(); const me = relay;
  try { await me.start(); if (me !== relay || !wantBand) return; bandState = 'on'; }
  catch (e) { if (me !== relay) return; me.stop(); bandState = 'err'; bandErr = String((e && e.message) || e); if (/offline|network|timeout/i.test(bandErr)) { bandErr = 'Không kết nối được máy chủ. Kiểm tra mạng.'; setTimeout(() => { if (bandState === 'err' && wantBand) { bandState = 'off'; bandStart(); } }, 30000); } }
  rChat();
}
function bandStop() { wantBand = false; if (relay) relay.stop(); relay = null; bandState = 'off'; clients = []; rChat(); }
function bandBoot() { rChat(); if (logged() && bandS.auto !== false) bandStart(); }

/* ---------- dòng tin ---------- */
const push = (m) => { feed.push({ ts: Date.now(), ...m }); if (feed.length > 300) feed.shift(); if (!chatOpen() && !m.me && !m.old) unread++; rChat(true); };
const sysMsg = (t) => push({ k: 'sys', t, old: true });
function onEnv(env) {
  if (!env || !env.type || !env.from && env.type !== 'gallery' && env.type !== 'system') return; if (env.id) { if (seenEnv.has(env.id)) return; seenEnv.add(env.id); if (seenEnv.size > 500) seenEnv.delete(seenEnv.values().next().value); }
  if (env.type === 'alert') { push({ k: 'alert', who: env.from.name, t: env.text, from: env.from.clientId, ts: env.ts || Date.now() }); if (!chatOpen()) toast(`${env.from.name}: ${env.text}`, 'Đã nhận', () => ackMsg(feed.findLast((m) => m.k === 'alert' && !m.ack && m.t === env.text))); }
  else if (env.type === 'text') { if (env.from.clientId !== 'operator') push({ k: 'text', who: env.from.name, t: env.text, ts: env.ts || Date.now() }); }
  else if (env.type === 'gallery') { if (gal) { gal = env.meta && env.meta.images || []; rGal(); } } else if (env.type === 'system' && !/^Kênh đã sẵn sàng/.test(env.text || '')) sysMsg(env.text);
}
const lost = () => toast('Không gửi được, mất kết nối. Vui lòng thử lại.');
function ackMsg(m) { if (!m || m.ack || !relay) return; const ok = relay.operatorAck({ clientIds: [m.from], label: m.t }); if (ok && ok.length) { m.ack = true; rChat(); } else lost(); }
function sendMsg(t) { t = String(t || '').trim().slice(0, 500); if (!t) return true; if (!relay || !relay.operatorSend({ to: 'all', text: t })) { lost(); return false; } push({ me: true, k: 'text', t }); return true; }

/* ---------- hộp chat ---------- */
const chatOpen = () => $('#chat').classList.contains('open');
function rChat(bottom) {
  const o = chatOpen(), B = $('#msgs'), near = bottom && B.scrollHeight - B.scrollTop - B.clientHeight < 160, y = B.scrollTop; if (o) unread = 0; $('#bell b').textContent = unread > 99 ? '99+' : unread || ''; $('#bell').setAttribute('aria-expanded', o); if (!o) return;
  const on = bandState === 'on'; $('#chat h3').innerHTML = `<span data-no-i18n>${esc(on && bandS.cfg.room.name ? bandS.cfg.room.name : '')}</span>${on && bandS.cfg.room.name ? '' : '<span>Kênh Band</span>'}<small class="${on ? '' : 'off'}">${on ? `${clients.length} người trong phòng` : bandState === 'wait' ? 'Đang kết nối…' : ''}</small>`;
  $('#ch-m').hidden = !logged(); $('#chat form').hidden = $('#quick').hidden = !on; $('#quick').innerHTML = (bandS.replies || REPLIES).map((r) => `<button type="button" data-no-i18n>${esc(T(r))}</button>`).join('');
  if (!logged()) B.innerHTML = '<div class="empty"><span>Đăng nhập tài khoản hội thánh để trò chuyện và nhận setlist từ ban nhạc.</span><button class="btn pri" data-b="login">Đăng nhập</button></div>';
  else B.innerHTML = (bandState === 'err' ? `<div class="empty"><b>Chưa vào được phòng</b><span>${esc(bandErr)}</span><button class="btn pri" data-b="start">Thử lại</button></div>` : bandState === 'off' ? '<div class="empty"><span>Kênh đang tắt.</span><button class="btn pri" data-b="start">Mở kênh</button></div>' : feed.length ? '' : empty('Chưa có tin nào.')) + feed.map((m, i) => (m.k === 'sys' ? `<p class="sys">${esc(m.t)}</p>` : m.k === 'set' ? setCard(m, i) : `<div class="ms${m.me ? ' me' : ''}${m.k === 'alert' ? ' al' + (m.ack ? ' ok' : '') : ''}" data-i="${i}"><small data-no-i18n>${m.me ? '' : esc(m.who) + ' · '}${hhmm(m.ts)}</small><span data-no-i18n>${esc(m.t)}</span>${m.k === 'alert' ? (m.ack ? '<em>Đã tiếp nhận</em>' : '<button class="btn pri" data-b="ack">Đã nhận</button>') : ''}</div>`)).join('');
  B.scrollTop = near || !bottom && !y ? 1e6 : y;
}
function chat(v) { const o = chatOpen(); $('#chat').classList.toggle('open', v); if (o && !chatOpen()) KbdGuard.close(); if (!o && chatOpen()) $('#msgs').scrollTop = 0; rChat(); if (chatOpen()) $('#msgs').scrollTop = 1e6; return o; }
$('#ch-x').onclick = () => chat(false); $('#ch-m').onclick = (e) => menu('Kênh Band', bandMenu().slice(1).filter(Boolean).map((a) => [a[0], a[1], '', a[3]]), e.currentTarget);
$('#chat form').onsubmit = (e) => { e.preventDefault(); if (sendMsg($('#ch-i').value)) $('#ch-i').value = ''; };
$('#quick').onclick = (e) => { const b = e.target.closest('button'); if (b) sendMsg(b.textContent); };
$('#msgs').onclick = (e) => { const b = e.target.closest('[data-b]'); if (!b) return; const at = e.target.closest('[data-i]'), m = at && feed[at.dataset.i]; ({ login: loginBox, start: bandStart, ack: () => ackMsg(m), view: () => { m.open = !m.open; rChat(); }, load: () => loadSet(m), rej: () => rejectSet(m) })[b.dataset.b](); };
{ const h = $('#chat .th'); let g = null; h.onpointerdown = (e) => { if (e.target.closest('button')) return; const b = $('#chat').getBoundingClientRect(); g = [e.clientX, e.clientY, b.right, b.bottom, b.width, b.height]; h.setPointerCapture(e.pointerId); }; h.onpointermove = (e) => { if (!g) return; const c = $('#chat').style; c.right = clamp(innerWidth - g[2] - (e.clientX - g[0]), 0, innerWidth - g[4]) + 'px'; c.bottom = clamp(innerHeight - g[3] - (e.clientY - g[1]), 0, innerHeight - g[5] - 34) + 'px'; }; h.onpointerup = h.onpointercancel = () => { g = null; }; }
const bandMenu = () => { const on = bandState === 'on'; return [['Mở phòng chat Kênh Band', () => chat(true)], logged() ? 0 : ['Đăng nhập…', loginBox], ...(logged() ? [['Mời vào phòng…', roomBox, false, !on], ['Người trong phòng…', peopleBox, false, !on], ['Ảnh hợp âm…', galBox, false, !on], ['Sửa câu trả lời nhanh…', repliesBox], ['Xóa tin trên máy này', () => ask('Xóa mọi tin trên máy này?', 'Chỉ xóa trên máy tính bảng, người khác vẫn thấy.', 'Xóa', () => { feed = []; rChat(); }), false, !feed.length], 0, wantBand ? ['Tắt kênh', () => { bandS.auto = false; bandSave(); bandStop(); }] : ['Mở kênh', () => { bandS.auto = true; bandSave(); bandStart(); }], ['Đăng xuất…', logout]] : []), 0, ['Hỗ trợ qua Zalo', () => openUrl('https://zalo.me/' + AppConfig.SUPPORT.zalo.replace('+', ''))], ['Hỗ trợ qua Facebook', () => openUrl(AppConfig.SUPPORT.facebook)]]; };

/* ---------- đăng nhập ---------- */
function authForm(title, html, yes, go, extra = '') {
  const p = box(`<div class="pop form auth" data-kb-scope><h3>${title}</h3>${html}<p class="err" hidden></p><div class="bt">${extra}<button class="btn ghost" data-c>Hủy</button><button class="btn pri" data-ok>${yes}</button></div></div>`), err = p.querySelector('.err'), ok = p.querySelector('[data-ok]');
  const run = async () => { if (ok.disabled) return; err.hidden = true; ok.disabled = true; try { await go(p); } catch (e) { err.textContent = e.message; err.hidden = false; } ok.disabled = false; }; p.querySelector('[data-c]').onclick = shut; ok.onclick = run; p.onkeydown = (e) => { if (e.key === 'Enter' && e.target.matches('input')) { e.target.blur(); run(); } }; return p;
}
const inp = (id, t, type = 'text', a = '') => `<label>${t}<input id="${id}" type="${type}" autocomplete="off" autocapitalize="off" spellcheck="false" ${a}></label>`, mail = () => $('#a-m').value.trim().toLowerCase();
let afterLogin = null;   // đăng nhập để làm việc khác (tải media): không mở kênh, laptop vẫn giữ vai trò điều khiển
function loginBox(then) {
  afterLogin = typeof then === 'function' ? then : null;
  const p = authForm(afterLogin ? 'Đăng nhập tài khoản hội thánh' : 'Đăng nhập Kênh Band', inp('a-m', 'Email', 'email') + inp('a-p', 'Mật khẩu', 'password') + (afterLogin ? '<p>Dùng tài khoản hội thánh giống trên máy tính.</p>' : '<p>Dùng tài khoản hội thánh giống trên máy tính. Khi máy tính bảng vào phòng với vai trò điều khiển, laptop đang mở Kênh Band sẽ mất vai trò đó cho tới khi khởi động lại ứng dụng.</p>'), 'Đăng nhập', async () => {
    const email = mail(), password = $('#a-p').value; if (!email || !password) throw new Error('Nhập email và mật khẩu.'); const j = await ident('/login', { email, password }); if (j.challenge === 'NEW_PASSWORD_REQUIRED') { pendingPw = { email, session: j.session }; newPwBox(); return; } signedIn(email, j);
  }, '<button class="lk" data-f>Quên mật khẩu</button><button class="lk" data-r>Xin tài khoản</button><i class="sp"></i>');
  p.querySelector('[data-f]').onclick = forgotBox; p.querySelector('[data-r]').onclick = () => openUrl(AppConfig.REGISTER_URL);
}
function newPwBox() { authForm('Đặt mật khẩu mới', '<p>Đây là lần đăng nhập đầu tiên, bạn cần đặt mật khẩu mới.</p>' + inp('a-n', 'Mật khẩu mới, ít nhất 8 ký tự', 'password'), 'Lưu', async () => { const v = $('#a-n').value, w = pendingPw; if (v.length < 8) throw new Error('Mật khẩu mới cần ít nhất 8 ký tự.'); signedIn(w.email, await ident('/login', { email: w.email, session: w.session, newPassword: v })); pendingPw = null; }); }
function forgotBox() {
  authForm('Quên mật khẩu', inp('a-m', 'Email', 'email'), 'Gửi mã', async () => {
    const email = mail(); if (!email) throw new Error('Nhập email.'); await ident('/forgot-password', { email });
    authForm('Đặt lại mật khẩu', '<p>Mã xác nhận đã được gửi tới email của bạn.</p>' + inp('a-c', 'Mã xác nhận', 'text', 'inputmode="numeric"') + inp('a-n', 'Mật khẩu mới, ít nhất 8 ký tự', 'password'), 'Đổi mật khẩu', async () => { if ($('#a-n').value.length < 8) throw new Error('Mật khẩu mới cần ít nhất 8 ký tự.'); await ident('/reset-password', { email, code: $('#a-c').value.trim(), newPassword: $('#a-n').value }); toast('Đã đổi mật khẩu, hãy đăng nhập lại'); loginBox(afterLogin); });
  });
}
function signedIn(email, j) {
  if (!j.idToken || !j.refreshToken) throw new Error('Đăng nhập không thành công.'); if (!j.room || !j.room.code) throw new Error('Tài khoản này chưa có phòng.');
  bandStop(); bandS = { ...bandS, auto: true, session: { email, idToken: j.idToken, accessToken: j.accessToken, refreshToken: j.refreshToken, expiresAt: Date.now() + (Number(j.expiresIn) || 3600) * 1000 }, cfg: { cloudRoomId: j.room.code, relayAdminSecret: (bandS.cfg && bandS.cfg.room.code === j.room.code && bandS.cfg.relayAdminSecret) || hex32(), room: { code: j.room.code, name: j.room.name || '', password: j.room.password || '' } } };
  const then = afterLogin; afterLogin = null; if (then) bandS.auto = false; bandSave(); shut(); if (then) { rChat(); then(); return; } chat(true); bandStart();
}
function logout() { ask('Đăng xuất Kênh Band?', 'Bạn cần đăng nhập lại để dùng tiếp.', 'Đăng xuất', () => { bandStop(); bandS = { replies: bandS.replies }; feed = []; bandSave(); rChat(); }); }

/* ---------- phòng, người, câu trả lời nhanh, ảnh hợp âm ---------- */
function roomBox() {
  const R = bandS.cfg.room, url = AppConfig.mobileUrl(R.code), q = qrcode(0, 'M'); q.addData(url); q.make();
  const p = box(`<div class="pop room">${popHead('Mời vào phòng')}<div class="two"><img class="qr" src="${q.createDataURL(6, 12)}" alt="Mã QR"><div>${row('Mã phòng', '', `<b data-no-i18n>${esc(R.code)}</b>`)}${row('Mật khẩu phòng', '', `<b data-no-i18n>${esc(R.password || '—')}</b>${act('Đổi', 'newpw')}`)}<p class="note">Quét mã bằng điện thoại để vào phòng, rồi nhập mật khẩu.</p>${act('Gửi link vào phòng', 'join', 'pri')} ${act('Gửi link soạn setlist', 'set')}</div></div></div>`);
  p.onclick = (e) => { if (e.target.closest('[data-c]')) shut(); const a = e.target.closest('[data-act]'); if (a && a.dataset.act === 'newpw') return newRoomPw(); if (a) host('share', { text: a.dataset.act === 'join' ? url : AppConfig.setlistUrl(R.code) }); };
}
const PW_CHARS = 'abcdefghijkmnpqrstuvwxyzABCDEFGHJKLMNPQRSTUVWXYZ23456789';   // giống src/band-comm/store.js
function newRoomPw() {
  ask('Đổi mật khẩu phòng?', 'Người đang trong phòng vẫn ở lại. Lần vào sau cần mật khẩu mới.', 'Đổi mật khẩu', async () => {
    const old = bandS.cfg, me = relay; if (!me) return lost(); bandS.cfg = { ...old, room: { ...old.room, passwordSetAt: Date.now(), password: [...crypto.getRandomValues(new Uint8Array(6))].map((b) => PW_CHARS[b % PW_CHARS.length]).join('') } };
    try { await me.rotateSecret(); bandSave(); roomBox(); toast('Đã đổi mật khẩu phòng'); } catch (e) { if (me === relay) bandS.cfg = old; toast('Không đổi được mật khẩu phòng. Kiểm tra mạng.'); }
  }, 'pri');
}
async function peopleBox() {
  const p = box(`<div class="pop set ppl">${popHead('Người trong phòng')}<div class="pg">${empty('Đang tải…')}</div></div>`), G = p.querySelector('.pg');
  const draw = async () => { let a = [], b = []; try { [a, b] = await Promise.all([relay.presenceList(), relay.blockedList()]); } catch (e) { if (p.isConnected) G.innerHTML = empty('Không tải được danh sách.'); return; } if (!p.isConnected) return; const nm = (x) => `<span data-no-i18n>${esc(x.name || '?')}</span>`; G.innerHTML = (a.length ? a.map((c) => row(nm(c), '', `<button class="btn ghost" data-k1="kickClient" data-id="${esc(c.clientId)}">Mời ra</button><button class="btn ghost dgr" data-k1="blockClient" data-id="${esc(c.clientId)}">Chặn 3 ngày</button>`)).join('') : '<p class="note">Chưa có ai trong phòng.</p>') + (b.length ? '<h4>Đang bị chặn</h4>' + b.map((c) => row(nm(c), '', `<button class="btn ghost" data-k1="unblockProfile" data-id="${esc(c.profileId)}">Bỏ chặn</button>`)).join('') : ''); };
  p.onclick = async (e) => { if (e.target.closest('[data-c]')) return shut(); const k = e.target.closest('[data-k1]'); if (!k) return; const f = k.dataset.k1, id = k.dataset.id, run = async () => { try { await relay[f](id); } catch (x) { lost(); } };
    if (f === 'unblockProfile') { k.disabled = true; await run(); setTimeout(draw, 400); return; } const n = k.closest('.rw').querySelector('span').textContent;
    ask(f === 'kickClient' ? 'Mời ra khỏi phòng?' : 'Chặn 3 ngày?', n, f === 'kickClient' ? 'Mời ra' : 'Chặn', async () => { await run(); setTimeout(peopleBox, 400); }); }; draw();
}
function repliesBox() { form('<h3>Câu trả lời nhanh</h3><p>Mỗi dòng là một câu.</p><textarea id="f1" style="height:180px"></textarea>', () => { const L = $('#f1').value.split('\n').map((x) => x.trim().slice(0, 80)).filter(Boolean).slice(0, 12); bandS.replies = L.length ? L : undefined; bandSave(); rChat(); }); $('#f1').value = (bandS.replies || REPLIES.map(T)).join('\n'); }
let gal = null, galSel = new Set();
// Xóa ảnh hợp âm: hỏi lại rồi mở lại danh sách
function delGal(ids, all) { ask('Xóa ảnh hợp âm?', all ? `Xóa toàn bộ ${ids.length} ảnh. Cả ban nhạc sẽ không xem được nữa.` : `Xóa ${ids.length} ảnh đã chọn. Cả ban nhạc sẽ không xem được nữa.`, 'Xóa', async () => { try { if (all) await relay.galleryClear(); else await relay.galleryRemoveMany(ids); } catch (e) { lost(); } galBox(); }); }
async function galBox() {
  const p = box(`<div class="pop imgs">${popHead('Ảnh hợp âm')}<div class="gridi">${empty('Đang tải…')}</div><div class="done"><span>Chạm để chọn, giữ rồi kéo để đổi thứ tự</span><button class="btn ghost dgr" data-gd hidden></button><button class="btn pri" data-up>Thêm ảnh</button></div></div>`, () => { gal = null; }), G = p.querySelector('.gridi'); gal = []; galSel = new Set();
  sortable(G, '.im', 'g', { done(E, ok) { if (!ok) return rGal(); gal = E.map((e) => gal[e.dataset.i]); rGal(); relay.galleryReorder(gal.map((x) => x.id)).catch(lost); } });
  p.onclick = (e) => { if (e.target.closest('[data-c]')) return shut(); if (e.target.closest('[data-up]')) return pickFiles('image', upGal); if (e.target.closest('[data-gd]')) return galSel.size ? delGal([...galSel]) : delGal(gal.map((x) => x.id), true);
    const im = e.target.closest('.im'); if (!im) return; const x = gal[im.dataset.i]; if (e.target.closest('[data-del]')) return delGal([x.id]); if (galSel.has(x.id)) galSel.delete(x.id); else galSel.add(x.id); rGal(); };
  const m = await relay.galleryManifest(); if (gal) { gal = m.images || []; rGal(); }
}
function rGal() { const G = $('#box .gridi'); if (!G || !gal) return; galSel = new Set([...galSel].filter((id) => gal.some((x) => x.id === id))); const D = $('#box [data-gd]'); D.hidden = !gal.length; D.textContent = galSel.size ? `Xóa ${galSel.size} ảnh` : 'Xóa tất cả'; G.innerHTML = gal.length ? gal.map((g, i) => `<div class="im nm${galSel.has(g.id) ? ' on' : ''}" data-i="${i}"><b>${i + 1}</b><span data-no-i18n>${esc(g.name || g.id)}</span><button class="ic" data-del data-more aria-label="Xóa ảnh này">${IC.x}</button></div>`).join('') : empty('Chưa có ảnh hợp âm.'); }
async function upGal(L) {
  for (const f of L) try { const im = await createImageBitmap(new Blob([await getBytes(f, MAX_SONG_FILE)])), k = Math.min(1, 1400 / Math.max(im.width, im.height)), c = document.createElement('canvas'); c.width = Math.round(im.width * k); c.height = Math.round(im.height * k); c.getContext('2d').drawImage(im, 0, 0, c.width, c.height); const r = await relay.galleryAdd({ name: f.name, ext: '.jpg', dataB64: c.toDataURL('image/jpeg', 0.82) }); if (r.error) throw new Error(r.error); if (gal) { gal = r.images || gal; rGal(); } }
  catch (e) { toast(`Không tải lên được ${f.name}`); }
}

/* ---------- setlist từ ban hát ---------- */
function onSetlist(sl) { if (feed.some((m) => m.k === 'set' && m.sl.id === sl.id)) return; push({ k: 'set', sl, who: sl.from.name, st: (handled[sl.id] || {}).st || '', old: !!handled[sl.id] }); if (!handled[sl.id] && !chatOpen()) toast(`Có setlist mới từ ${sl.from.name}`, 'Xem', () => chat(true)); }
const mark = (m, st) => { m.st = st; handled[m.sl.id] = { st, ts: Date.now() }; const k = Object.keys(handled).sort((a, b) => handled[a].ts - handled[b].ts); while (k.length > 100) delete handled[k.shift()]; local.set('pfc.setlists', handled); rChat(); };
const setCard = (m, i) => `<div class="ms sl0" data-i="${i}"><small data-no-i18n>${esc(m.who)} · ${hhmm(m.ts)}</small><b data-no-i18n>${esc(m.sl.name)}</b><span>${m.sl.items.length} bài${m.st === 'ok' ? ', đã nạp' : m.st === 'no' ? ', đã từ chối' : ''}</span>${m.open ? `<ol data-no-i18n>${m.sl.items.map((x) => `<li>${esc(x.title || x.id)}</li>`).join('')}</ol>` : ''}<div class="ac"><button class="btn ghost" data-b="view">${m.open ? 'Thu gọn' : 'Xem bài'}</button><button class="btn pri" data-b="load">${m.st ? 'Nạp lại' : 'Nạp'}</button>${m.st ? '' : '<button class="btn ghost" data-b="rej">Từ chối</button>'}</div></div>`;
function rejectSet(m) { form(`<h3>Từ chối setlist?</h3><label>Lý do, không bắt buộc<input id="f1" type="text" maxlength="200" autocomplete="off"></label>`, () => { const why = $('#f1').value.trim(); mark(m, 'no'); sendMsg(`❌ Operator đã từ chối setlist "${m.sl.name}"${why ? ` (Lý do: ${why})` : '.'}`); }, 'Từ chối', 'go'); }
const webSong = (id) => SONGS.find((s) => s.origin && s.origin.webId === id);
async function loadSet(m) {
  const sl = m.sl, need = sl.items.filter((x) => x && x.webId && !webSong(x.webId)); let found = [];
  if (need.length) { toast('Đang lấy bài mới…'); try { const all = await relay.fetchPendingSongs(); found = need.map((x) => all.find((s) => s.webId === x.webId)).filter(Boolean); } catch (e) { toast('Không lấy được bài mới từ web'); } }
  const go = () => guardDirty(() => {
    let miss = 0; const L = sl.items.map((x) => { const s = x.webId ? webSong(x.webId) : SONGS.find((y) => same(y.id, x.id)); if (!s) { miss++; return x.webId ? null : cleanItem({ type: 'song', title: x.title || 'Không tên', lyrics: '' }); } const bg = [x.bg, sl.bg].filter(Boolean).map((n) => MEDIA.find((f) => f.toLowerCase() === String(n).toLowerCase())).find(Boolean), it = mkSong(s); return bg ? { ...it, background: { mediaName: bg, mediaType: kindOf(bg) } } : it; }).filter(Boolean);
    setSchedule(L, ''); host('file.forget'); mark(m, 'ok'); sendMsg(`✅ Operator đã nạp setlist "${sl.name}" vào Schedule máy chiếu.`); toast(miss ? `Đã nạp setlist. ${miss} bài không có trong thư viện máy này.` : 'Đã nạp setlist vào Schedule', 'Hoàn tác', undo);
  });
  if (!found.length) { if (isDirty()) go(); else ask('Nạp setlist?', 'Setlist sẽ thay toàn bộ Schedule hiện tại.', 'Nạp', go, 'pri'); return; }
  const why = {}, yes = new Set(found.map((s) => s.webId)), p = box(`<div class="pop form rev"><h3>Duyệt bài mới</h3><p>Những bài này do thành viên tạo trên web. Bài được duyệt sẽ lưu vào thư viện.</p><div class="found"></div><div class="bt"><button class="btn ghost" data-c>Hủy</button><button class="btn pri" data-ok>Xác nhận và nạp</button></div></div>`), draw = () => { p.querySelector('.found').innerHTML = found.map((s, i) => `<details><summary><b data-no-i18n>${esc(s.title)}</b>${sw(i, yes.has(s.webId), 'Duyệt bài này')}</summary><small>Tạo bởi <span data-no-i18n>${esc((s.from && s.from.name) || '?')}</span></small><pre data-no-i18n>${esc(s.lyrics)}</pre></details>${yes.has(s.webId) ? '' : `<input type="text" data-w="${i}" maxlength="200" autocomplete="off" placeholder="Lý do, người tạo sẽ thấy" value="${esc(why[s.webId] || '')}">`}`).join(''); }; draw(); p.oninput = (e) => { if (e.target.dataset.w) why[found[e.target.dataset.w].webId] = e.target.value.trim(); };
  p.onclick = async (e) => {
    const c = (q) => e.target.closest(q); if (c('[data-c]')) return shut(); const s = c('[data-s]'); if (s) { e.preventDefault(); const id = found[s.dataset.s].webId; if (yes.has(id)) yes.delete(id); else yes.add(id); draw(); return; } if (!c('[data-ok]')) return; shut();
    for (const x of found) { const ok = yes.has(x.webId); let songId = null; if (ok) { const n = cleanSong({ title: String(x.title || 'Không tên').slice(0, 300), lyrics: String(x.lyrics || ''), origin: { webId: x.webId } }); if (!n) continue; n.id = songId = newId(); SONGS = [n, ...SONGS]; reIndex(); saveSongs(); } relay.resolveSong({ webId: x.webId, action: ok ? 'approve' : 'reject', reason: ok ? '' : why[x.webId] || '', songId }).catch(lost); } go();
  };
}
