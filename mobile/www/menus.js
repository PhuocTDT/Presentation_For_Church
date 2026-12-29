/* Menu của mục Schedule, thanh menu trên cùng và hộp Cài đặt. */
'use strict';
function removeItem(it) { H(); items = items.filter((x) => x !== it); if (same(sel, it.scheduleId)) { sel = null; ps = 0; } saveItems(); rList(); rPrev(); toast('Đã xóa khỏi Schedule', 'Hoàn tác', undo); }
function itemMenu(it, an) {
  const i = items.indexOf(it), txt = isText(it), set = (x) => () => replaceItem(it.scheduleId, x), pick = () => { if (!same(sel, it.scheduleId)) { sel = it.scheduleId; ps = 0; rList(); rPrev(); } };
  const mv = (d) => () => { H(); items = items.slice(); items.splice(i, 1); items.splice(i + d, 0, it); saveItems(); rList(); };
  menu(it.title, [
    txt ? ['Sửa nội dung', () => editItem(it)] : ['Đổi tên', () => promptBox('Đổi tên mục', it.title, (v) => { replaceItem(it.scheduleId, { ...it, title: v }); })],
    txt ? ['Style', () => { pick(); styleBox(); }] : null,
    txt && it.style ? ['Về style mặc định', () => { const { style, ...x } = it; replaceItem(it.scheduleId, x); }] : null,
    it.background ? ['Bỏ nền riêng', () => setItemBg(it, null)] : null,
    it.type === 'image' && it.files.length > 1 ? ['Sắp xếp ảnh trong bộ', () => setBox(it)] : null,
    it.type === 'youtube' ? [audioOnly(it) ? 'Phát cả hình và tiếng' : 'Chỉ phát tiếng', () => setYtMode(it, audioOnly(it) ? 'video' : 'audio')] : null,
    ['Nhân đôi', () => insertItems([{ ...it, scheduleId: newId() }], i + 1)],
    ['Chuyển lên', mv(-1), '', i === 0], ['Chuyển xuống', mv(1), '', i === items.length - 1],
    ['Xóa khỏi Schedule', () => removeItem(it), 'del']
  ], an);
}
// Sắp xếp, bỏ ảnh trong một bộ ảnh
function setBox(it) {
  let L = it.files.slice(); const p = box(`<div class="pop imgs">${popHead('Sắp xếp ảnh trong bộ')}<div class="gridi"></div><div class="done"><span>Giữ rồi kéo để đổi thứ tự</span><button class="btn pri" data-ok>Lưu</button></div></div>`), G = p.querySelector('.gridi');
  const draw = () => { G.innerHTML = L.map((f, i) => `<div class="im" data-i="${i}"><img src="${esc(thumbUrl(f))}" alt="" draggable="false"><i>${i + 1}</i><button class="ic" data-del data-more aria-label="Bỏ ảnh này">${IC.x}</button></div>`).join(''); }; draw();
  sortable(G, '.im', 'g', { done(E, ok) { if (ok) L = E.map((e) => L[e.dataset.i]); draw(); } });
  p.onclick = (e) => { if (e.target.closest('[data-c]')) return shut(); const d = e.target.closest('[data-del]'); if (d) { if (L.length > 1) { L.splice(+d.parentNode.dataset.i, 1); draw(); } else toast('Bộ ảnh cần ít nhất một ảnh'); return; } if (e.target.closest('[data-ok]')) { shut(); replaceItem(it.scheduleId, { ...it, files: L }); } };
}

/* ---------- Cài đặt ---------- */
let stab = 'chung', styFor = 'song';
const APPV = { name: '', webview: '' };
const sw = (k, v, n) => `<button class="sw" role="switch" aria-checked="${!!v}" data-s="${k}" aria-label="${n}"></button>`, row = (t, h, c, cls = '') => `<div class="rw ${cls}"><div>${t}${h ? `<small>${h}</small>` : ''}</div>${c}</div>`, act = (t, a, cls = 'ghost') => `<button class="btn ${cls}" data-act="${a}">${t}</button>`;
const chips = (k, v, o) => `<div class="ch" data-k="${k}">${o.map(([x, t]) => `<button data-v="${x}" class="${String(v) === String(x) ? 'on' : ''}">${t}</button>`).join('')}</div>`;
const TABS = {
  chung: ['Chung', () => row('Ngôn ngữ', '', `<div class="ch" data-k="lang" data-no-i18n>${[['vi', 'Tiếng Việt'], ['en', 'English']].map(([x, t]) => `<button data-v="${x}" class="${opt.lang === x ? 'on' : ''}">${t}</button>`).join('')}</div>`) + row('Câu tiếp theo trên màn hình Live', 'Hiện dòng đầu của slide sau ở cuối màn hình', sw('next', opt.next, 'Câu tiếp theo trên màn hình Live')) + row('Tự giảm cỡ chữ khi lời dài', '', sw('fit', opt.fit, 'Tự giảm cỡ chữ khi lời dài'))],
  giaodien: ['Giao diện', () => row('Màu giao diện', '', chips('theme', opt.theme, [['light', 'Sáng'], ['dark', 'Tối']])) + row('Số cột slide', 'Ở chế độ Slide', chips('sc', lay.sc, [[2, '2'], [3, '3'], [4, '4']])) + row('Hiện vùng Media', '', sw('media', lay.media, 'Hiện vùng Media')) + row('Kích thước các khung', 'Kéo thanh xám giữa các khung để chỉnh', act('Đặt lại', 'reset'))],
  hienthi: ['TV và OBS', () => row('Screen Live', tv.connected ? `<span data-no-i18n>${esc(tv.name || 'HDMI')} · ${tv.w}×${tv.h}</span>` : 'Chưa cắm TV. Nối máy tính bảng với TV bằng cáp HDMI.', sw('tv', tv.on, 'Screen Live')) + row('Phụ đề cho OBS qua Wi-Fi', 'Thêm Browser Source 1920×1080 trong OBS rồi dán địa chỉ này', sw('obs', obs.on, 'Phụ đề cho OBS qua Wi-Fi'))
    + (obs.on ? (obs.error ? `<p class="err">${esc(obs.error)}</p>` : `<div class="url sel-ok" data-no-i18n>${esc(obs.url || '…')}</div>`) + (obs.url || obs.error ? '' : '<p class="note">Máy chưa nối Wi-Fi nên chưa có địa chỉ.</p>') + row('Máy OBS đang nối', '', `<b data-no-i18n>${obs.clients || 0}</b>`) + row('', '', act('Gửi địa chỉ', 'obsshare') + act('Đổi mã', 'obskey')) + row('Cỡ chữ phụ đề', '', `<input type="range" data-r="size" min="8" max="250" value="${obs.size}" aria-label="Cỡ chữ phụ đề"><output data-no-i18n>${obs.size}</output>`) + row('Độ đậm nền phụ đề', '', `<input type="range" data-r="bandOpacity" min="0" max="100" value="${obs.bandOpacity}" aria-label="Độ đậm nền phụ đề"><output data-no-i18n>${obs.bandOpacity}%</output>`) : '')],
  chu: ['Chữ mặc định', () => row('Áp dụng cho', '', chips('for', styFor, [['song', 'Bài hát'], ['bible', 'Kinh Thánh']])) + '<div class="fbox"></div><div data-def data-kb-scope></div>' + row('Về kiểu ban đầu', '', act('Đặt lại', 'stdef')) + '<h4>Mẫu đã lưu</h4>' + (TEMPLATES.length ? TEMPLATES.map((t, i) => row(`<span data-no-i18n>${esc(t.name)}</span>`, '', act('Tùy chọn', 'tmenu:' + i))).join('') : '<p class="note">Chưa có mẫu nào. Mở Style của một bài, chỉnh chữ rồi bấm Lưu mẫu.</p>')],
  media: ['Media và font', () => row('Ảnh và video trong máy', `${MEDIA.length} file`, act('Nhập thêm', 'media')) + packRow() + row('Nền chung', opt.bg ? `<span data-no-i18n>${esc(opt.bg)}</span>` : 'Chưa chọn. Chạm một ảnh trong Media để đặt.', opt.bg ? act('Bỏ nền', 'nobg') : '') + row('Font riêng', 'File .ttf hoặc .otf', act('Thêm font', 'font')) + FONTS_OWN.map((f, i) => row(`<span data-no-i18n style="font-family:&quot;${esc(f.name)}&quot;">${esc(f.name)}</span>`, '', act('Xóa', 'fdel:' + i, 'ghost dgr'), 'sub')).join('')],
  phimtat: ['Phím tắt', () => '<p class="note">Dùng với bàn phím rời hoặc bút bấm slide.</p>' + KEY_HELP.map(([t, k]) => row(t, '', `<b class="kb" data-no-i18n>${k}</b>`)).join('')],
  dulieu: ['Dữ liệu', () => row('Bài hát', `${SONGS.length} bài trong thư viện`, act('Nhập', 'songs') + act('Xuất', 'xsongs')) + row('Kinh Thánh', BIBLES.length ? `${BIBLES.length} bản` : 'File XML định dạng Zefania', act('Nhập', 'bible')) + BIBLES.map((b, i) => row(`<span data-no-i18n>${esc(b.name)}</span>`, b.id === opt.bibleId ? 'Bản mặc định' : '', act('Tùy chọn', 'bmenu:' + i), 'sub')).join('') + row('Tìm và thay thế', 'Đổi một cụm từ trong cả thư viện hoặc Schedule', act('Mở', 'replace')) + row('Sao lưu toàn bộ', 'Bài hát, Schedule, mẫu, cài đặt. Không gồm ảnh, video và Kinh Thánh.', act('Sao lưu', 'backup') + act('Khôi phục', 'restore')) + row('File mẫu', 'Để soạn bài hát hoặc Kinh Thánh trên máy tính rồi nhập vào', act('Lưu file mẫu', 'sample'))],
  gioithieu: ['Giới thiệu', () => `<div class="about"><img src="logo.png" alt=""><b data-no-i18n>Presentation For Church</b><span data-no-i18n>${esc(APPV.name)} · ${window.PFC_IOS ? '' : 'WebView '}${esc(APPV.webview)}</span></div>` + row('Chính sách riêng tư', '', act('Mở', 'privacy')) + row('Liên hệ hỗ trợ', `<span data-no-i18n>${esc(AppConfig.SUPPORT.email)}</span>`, act('Gửi email', 'mail'))]
};
function settings(t) {
  stab = t || stab; const y = t ? 0 : ($('#box .pg') || {}).scrollTop || 0;
  const p = box(`<div class="pop set">${popHead('Cài đặt')}<div class="in2"><nav>${Object.entries(TABS).map(([k, v]) => `<button data-t="${k}" class="${k === stab ? 'on' : ''}">${v[0]}</button>`).join('')}</nav><div class="pg">${TABS[stab][1]()}</div></div></div>`), D = p.querySelector('[data-def]'); p.querySelector('.pg').scrollTop = y; if (pack.on) packShow();
  if (D) { const s = shortOf(opt[styFor]), ap = () => { opt[styFor] = withShort(opt[styFor], s); saveOpt(); syncDefault(); }; styEd(D, s, ap); fontBox(p.querySelector('.fbox'), s, ap); }
  p.onclick = (e) => {
    const c = (q) => e.target.closest(q); if (c('[data-c]')) return shut(); if (c('nav button')) { KbdGuard.close(); return settings(c('nav button').dataset.t); } if (c('[data-def]')) return;
    const a = c('[data-act]'); if (a) { const [k, i] = a.dataset.act.split(':'); return ACTS[k](+i, a); }
    const s = c('[data-s]'); if (s) { const k = s.dataset.s; if (k === 'media') setMediaPane(!lay.media); else if (k === 'tv') setTv(!tv.on); else if (k === 'obs') { obs.on = !obs.on; host('obs.set', { on: obs.on }); rLive(); } else { opt[k] = !opt[k]; saveOpt(); syncDefault(); } return settings(); }
    const b = c('[data-k] button'); if (b) { const k = b.parentNode.dataset.k, v = b.dataset.v; if (k === 'sc') setCols(+v); else if (k === 'for') styFor = v; else if (k === 'theme') { opt.theme = v; saveOpt(); applyTheme(); } else if (k === 'lang') setLang(v); settings(); }
  };
  p.oninput = (e) => { const r = e.target.dataset.r; if (!r) return; obs[r] = +e.target.value; e.target.nextSibling.textContent = e.target.value + (r === 'size' ? '' : '%'); host('obs.set', { [r]: +e.target.value }); };
}
// Vẽ lại khi dữ liệu nền đổi (TV, OBS, media…), trừ lúc đang gõ hoặc đang kéo thanh trượt trong hộp.
function refreshSettings() { const b = $('#box .set'); if (b && !b.contains(document.activeElement.closest('input'))) settings(); }
function syncDefault() { if (live && !onTvPlayer(live.it)) pushContent(); all(); }
const applyTheme = () => { document.documentElement.dataset.theme = opt.theme; if (booted) host('ui', { dark: opt.theme === 'dark' }); };
function setLang(l) { opt.lang = l; saveOpt(); I18N.set(l); drawBar(); all(); }
hostOn.obs = (m) => { obs = { ...m }; delete obs.ev; rLive(); refreshSettings(); };
const openUrl = (url) => host('open', { url });
const mvBible = (i, d) => { const L = BIBLES.slice(), [b] = L.splice(i, 1); L.splice(i + d, 0, b); BIBLES = L; saveBibles(); settings('dulieu'); };
const ACTS = {
  reset: () => { resetLay(); settings(); }, obsshare: () => { if (obs.url) host('share', { text: obs.url }); else toast('Chưa có địa chỉ'); },
  obskey: () => ask('Đổi mã phụ đề?', 'Địa chỉ cũ trong OBS sẽ ngừng chạy, phải dán lại địa chỉ mới.', 'Đổi mã', () => { host('obs.newkey'); settings('hienthi'); }),
  pack: () => packStart(), packstop: () => host('pack.stop'), media: pickMedia, nobg: () => { setGlobalBg(null); settings(); }, font: () => host('font.pick'), fdel: (i) => { const f = FONTS_OWN[i]; ask('Xóa font?', 'Bài đang dùng font này sẽ chuyển sang CMG Sans.', 'Xóa', () => { host('font.remove', { name: f.file }); settings('media'); }); },
  songs: importSongs, xsongs: exportSongs, bible: importBible,
  bmenu: (i, an) => { const b = BIBLES[i]; menu(b.name, [['Đặt làm mặc định', () => { opt.bibleId = b.id; saveOpt(); saveBibles(); useBible(b.id); settings(); }, '', b.id === opt.bibleId], ['Đổi tên', () => promptBox('Đổi tên bản Kinh Thánh', b.name, (v) => { BIBLES = BIBLES.map((x) => (x === b ? { ...x, name: v } : x)); saveBibles(); setTimeout(() => settings('dulieu')); }, 80)], ['Chuyển lên', () => mvBible(i, -1), '', i === 0], ['Chuyển xuống', () => mvBible(i, 1), '', i === BIBLES.length - 1], ['Xóa', () => ask('Xóa bản Kinh Thánh?', b.name, 'Xóa', () => { BIBLES = BIBLES.filter((x) => x !== b); saveBibles(); host('store.remove', { name: 'bible-' + b.id }); if (bver === b.id) useBible(null); settings('dulieu'); }), 'del']], an); },
  replace: replaceBox, backup, restore: () => restore(), sample: (i, an) => menu('File mẫu', [['Bài hát (.txt)', () => saveSample('songs.sample.txt')], ['Bài hát (.json)', () => saveSample('songs.sample.json')], ['Kinh Thánh (.xml)', () => saveSample('bible.sample.xml')]], an),
  stdef: () => ask('Về kiểu ban đầu?', 'Font, cỡ, màu, căn lề và khung chữ mặc định trở về như lúc mới cài.', 'Đặt lại', () => { opt[styFor] = BASE_STYLE; saveOpt(); syncDefault(); settings('chu'); }, 'pri'),
  tmenu: (i, an) => {
    const t = TEMPLATES[i], put = (L) => { TEMPLATES = L; saveTpl(); setTimeout(() => settings('chu')); }, free = (n) => { let k = 2, v = n; while (TEMPLATES.some((x) => x.name === v)) v = `${n} (${k++})`; return v; };
    menu(t.name, [...[['song', 'Dùng làm mặc định cho bài hát'], ['bible', 'Dùng làm mặc định cho Kinh Thánh']].map(([k, n]) => [n, () => { opt[k] = cleanStyle(t.style); delete opt[k].background; styFor = k; saveOpt(); syncDefault(); settings('chu'); toast('Đã đặt làm mặc định'); }]),
      ['Đổi tên', () => promptBox('Đổi tên mẫu', t.name, (v) => { if (TEMPLATES.some((x) => x !== t && x.name === v)) { toast('Đã có mẫu tên này'); return false; } put(TEMPLATES.map((x) => (x === t ? { ...x, name: v } : x))); return true; }, 60)],
      ['Nhân đôi', () => put([...TEMPLATES, { ...t, id: 'tpl-' + Date.now(), name: free(t.name.slice(0, 54)) }])],
      ['Xóa', () => ask('Xóa mẫu?', t.name, 'Xóa', () => put(TEMPLATES.filter((x) => x !== t))), 'del']], an);
  },
  privacy: () => openUrl(AppConfig.PRIVACY_URL), mail: () => openUrl('mailto:' + AppConfig.SUPPORT.email)
};

/* ---------- tìm và thay thế hàng loạt ---------- */
function replaceBox() {
  const st = { where: 'lib', field: 'all', cs: false }, p = box(`<div class="pop form rep" data-kb-scope><h3>Tìm và thay thế</h3><div class="two2"><label>Tìm<input id="rf" type="text" autocomplete="off"></label><label>Thay bằng<input id="rt" type="text" autocomplete="off"></label></div><div class="opts"></div><div class="found"></div><div class="bt"><button class="btn ghost" data-c>Hủy</button><button class="btn pri" data-ok>Thay tất cả</button></div></div>`);
  const opts = () => { p.querySelector('.opts').innerHTML = chips('where', st.where, [['lib', 'Thư viện'], ['sch', 'Schedule']]) + chips('field', st.field, [['all', 'Tựa và lời'], ['title', 'Tựa'], ['lyrics', 'Lời']]) + `<label class="lsw">${sw('cs', st.cs, 'Phân biệt hoa thường')}<span>Phân biệt hoa thường</span></label>`; };
  const scan = () => { const f = $('#rf').value, to = $('#rt').value; if (!f) return []; const re = new RegExp(f.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), st.cs ? 'g' : 'gi'); return (st.where === 'lib' ? SONGS : items.filter(isText)).map((s) => { const n = { ...s }; if (st.field !== 'lyrics') n.title = s.title.replace(re, () => to); if (st.field !== 'title') n.lyrics = s.lyrics.replace(re, () => to); return n.title !== s.title || n.lyrics !== s.lyrics ? [s, n] : null; }).filter(Boolean); };
  const show = () => { const R = scan(); p.querySelector('.found').innerHTML = $('#rf').value ? `<p>Có ${R.length} mục sẽ đổi</p>` + R.slice(0, 50).map(([s]) => `<div data-no-i18n>${esc(s.title)}</div>`).join('') : ''; p.querySelector('[data-ok]').disabled = !R.length; }; opts(); show(); p.oninput = show;
  p.onclick = (e) => {
    const c = (q) => e.target.closest(q); if (c('[data-c]')) return shut(); const b = c('[data-k] button'); if (b) { st[b.parentNode.dataset.k] = b.dataset.v; opts(); show(); return; } if (c('.lsw')) { e.preventDefault(); st.cs = !st.cs; opts(); show(); return; } if (!c('[data-ok]')) return;
    const m = new Map(scan().map(([s, n]) => [s, cleanAfter(n)])), old = SONGS; if (st.where === 'lib') { SONGS = SONGS.map((s) => m.get(s) || s); reIndex(); saveSongs(); } else { H(); items = items.map((s) => m.get(s) || s); saveItems(); syncLive(); }
    KbdGuard.close(); shut(); all(); toast(`Đã thay trong ${m.size} mục`, 'Hoàn tác', () => { if (st.where === 'lib') { SONGS = old; reIndex(); saveSongs(); } else undo(); });
  };
}
const cleanAfter = (n) => { const x = { ...n, title: n.title.trim().slice(0, 300) || 'Không tên' }; if (x.rich) { const r = RichModel.sanitizeRich(x.rich, x.lyrics); if (r) x.rich = r; else delete x.rich; } return x; };

/* ---------- sao lưu ---------- */
function backup() { saveFile('songs', `backup-${new Date().toISOString().slice(0, 10)}.json`, JSON.stringify({ kind: 'pfc-backup', version: 1, songs: SONGS, schedule: items, templates: TEMPLATES, opts: opt }), (n) => { if (n != null) toast('Đã sao lưu'); }); }
const restore = () => pickFiles('backup', async ([f]) => {
  let j; try { j = JSON.parse(decode(await getBytes(f, MAX_BIBLE))); } catch (e) { toast('File bị hỏng'); return; } if (!isObj(j) || j.kind !== 'pfc-backup') { toast('Đây không phải file sao lưu của ứng dụng'); return; }
  ask('Khôi phục bản sao lưu?', 'Bài hát trong file được thêm vào thư viện, bài trùng thì bỏ qua. Schedule, mẫu và cài đặt hiện tại sẽ được thay bằng bản sao lưu.', 'Khôi phục', () => {
    const r = addSongs(Array.isArray(j.songs) ? j.songs : []); TEMPLATES = cleanTpl(j.templates); saveTpl(); const keep = opt.bibleId; opt = cleanOpt(j.opts); opt.bibleId = keep; saveOpt(); applyTheme(); I18N.set(opt.lang); drawBar(); setSchedule(cleanList(j.schedule), ''); toast(`Đã khôi phục, thêm ${r.add} bài hát`);
  });
});
const cleanTpl = (a) => (Array.isArray(a) ? a.slice(0, 200) : []).filter((t) => isObj(t) && t.name && isObj(t.style)).map((t, i) => ({ id: String(t.id || 'tpl-' + i).slice(0, 60), name: String(t.name).slice(0, 60), scope: 'both', style: cleanStyle(t.style) }));
function cleanOpt(o) {
  o = isObj(o) ? o : {}; const m = (v) => (v === 'text' ? 'text' : 'slide'), M = isObj(o.mode) ? o.mode : {};
  return { lang: o.lang === 'en' ? 'en' : 'vi', theme: o.theme === 'dark' ? 'dark' : 'light', next: o.next !== false, fit: o.fit !== false, bg: kindOf(o.bg) ? o.bg : null, song: cleanStyle(o.song), bible: cleanStyle(o.bible), mode: { p: m(M.p), l: m(M.l) }, mediaOrder: Array.isArray(o.mediaOrder) ? o.mediaOrder.filter(kindOf) : [], schName: String(o.schName || '').slice(0, 200), bibleId: typeof o.bibleId === 'string' ? o.bibleId : null };
}

/* ---------- thanh menu ---------- */
const MENUS = {
  'Tệp': () => [['Tạo Schedule mới', newSch], ['Mở Schedule…', openSch], ['Lưu Schedule', () => saveSch(false)], ['Lưu Schedule thành file khác…', () => saveSch(true)], 0, ['Tạo bài hát mới', () => editSong(null)], ['Nhập bài hát…', importSongs], ['Nhập Kinh Thánh…', importBible], ['Nhập ảnh, video…', pickMedia], ['Xuất thư viện bài hát…', exportSongs], 0, ['Cài đặt…', () => settings()], ['Thoát', () => host('exit')]],
  'Sửa': () => [['Hoàn tác thay đổi Schedule', undo, false, !hist.length], ['Thêm vào Schedule…', () => openAdd()], ['Mục đang chọn…', () => itemMenu(cur(), $('#list .sel') || $('#bar .m')), false, !cur()], ['Tìm và thay thế…', replaceBox]],
  'Xem': () => [['Preview dạng Slide', () => setMode('p', 'slide'), opt.mode.p === 'slide'], ['Preview dạng Text', () => setMode('p', 'text'), opt.mode.p === 'text'], 0, ['Live dạng Slide', () => setMode('l', 'slide'), opt.mode.l === 'slide'], ['Live dạng Text', () => setMode('l', 'text'), opt.mode.l === 'text'], 0, ...[2, 3, 4].map((n) => [`Slide ${n} cột`, () => setCols(n), lay.sc === n]), 0, ['Hiện vùng Media', () => setMediaPane(!lay.media), lay.media], ['Đặt lại kích thước khung', resetLay]],
  'Chiếu': () => [['Bật Screen Live', () => setTv(!tv.on), tv.on], ['Clear màn hình Live', clear, cleared, !live], ['Dừng chiếu', stopLive, false, !live], 0, ['Go Live', goPreview, false, !cur()], ['Chiếu slide đang xem, giữ nguyên Preview', showNow, false, !cur()], 0, ['Địa chỉ phụ đề cho OBS…', () => settings('hienthi')]],
  'Kênh Band': () => bandMenu(),
  'Trợ giúp': () => [['Phím tắt', () => settings('phimtat')], ['Chính sách riêng tư', ACTS.privacy], ['Liên hệ hỗ trợ', ACTS.mail], ['Giới thiệu', () => settings('gioithieu')]]
};
let mo = null;
const dclose = () => { if (!mo) return false; mo = null; $('#dd').style.display = $('#dv').style.display = 'none'; $$('#bar .m').forEach((b) => b.setAttribute('aria-expanded', 'false')); return true; };
function drawBar() { dclose(); $('#menus').innerHTML = Object.keys(MENUS).map((k) => `<button class="m" role="menuitem" aria-expanded="false" data-m="${k}">${k}</button>`).join(''); }
$('#menus').onclick = (e) => {
  const b = e.target.closest('.m'); if (!b) return; const k = b.dataset.m; if (mo === k) { dclose(); return; } dclose(); mo = k; b.setAttribute('aria-expanded', 'true'); const a = MENUS[k](), D = $('#dd');
  D.innerHTML = a.map((x, i) => (x ? `<button role="menuitem" data-i="${i}" class="${x[2] ? 'ck' : ''}" ${x[3] ? 'disabled' : ''}>${esc(x[0])}</button>` : '<hr>')).join(''); D.style.display = $('#dv').style.display = 'block'; D.style.left = b.getBoundingClientRect().left + 'px';
  D.onclick = (v) => { const c = v.target.closest('button'); if (c) { dclose(); a[c.dataset.i][1](); } };
};
$('#dv').onclick = dclose; $('#gear').onclick = () => { dclose(); settings(); }; $('#bell').onclick = () => { dclose(); chat(); }; $('#obs').onclick = () => settings('hienthi');
