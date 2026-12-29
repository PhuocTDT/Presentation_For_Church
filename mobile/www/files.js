/* Nhập, xuất dữ liệu. Mọi file chọn từ máy là dữ liệu lạ: giới hạn cỡ, kiểm cấu trúc, làm sạch rồi mới dùng; bài trùng cả tên lẫn lời thì bỏ qua. */
'use strict';
const MAX_SONG_FILE = 20 * 1048576, MAX_BIBLE = 60 * 1048576, MAX_SONGS = 5000;
/* ---------- chọn và lưu file qua vỏ Android ---------- */
const pickers = {};
function pickFiles(kind, cb) { pickers[kind] = cb; host('file.pick', { kind }); }
hostOn.files = async (m) => { const cb = pickers[m.kind]; delete pickers[m.kind]; if (m.error) toast(m.error); if (cb && m.files && m.files.length) { try { await cb(m.files); } finally { host('file.done'); } } };
let saver = null;
function saveFile(kind, name, data, cb) { saver = cb; host('file.save', { kind, name, data }); }
hostOn.saved = (m) => { const f = saver; saver = null; if (m.error) toast(m.error); if (f) f(m.ok ? m.name || '' : null); };
const getBytes = async (f, max) => { if (f.size > max) throw new Error('file quá lớn'); const r = await fetch(f.url); if (!r.ok) throw new Error('không đọc được'); const b = new Uint8Array(await r.arrayBuffer()); if (b.length > max) throw new Error('file quá lớn'); return b; };
function decode(b) { const u = b[0] === 0xff && b[1] === 0xfe ? 'utf-16le' : b[0] === 0xfe && b[1] === 0xff ? 'utf-16be' : 'utf-8'; return new TextDecoder(u).decode(b); }
const baseName = (n) => String(n || '').replace(/^.*[\\/]/, '').replace(/\.[^.]+$/, ''), extOf = (n) => (/\.([a-z0-9]+)$/i.exec(n || '') || ['', ''])[1].toLowerCase();

/* ---------- Schedule .bcsch (mở được trên cả bản desktop) ---------- */
function setSchedule(list, name) { H(); items = list; sel = list[0] ? list[0].scheduleId : null; ps = 0; opt.schName = name || ''; schSaved = schPrint(); saveOpt(); saveItems(); syncLive(); all(); rTitle(); }
// Còn thay đổi chưa lưu thì hỏi trước khi thay cả Schedule
function guardDirty(go) {
  if (!isDirty()) return go();
  const p = box(`<div class="pop form"><h3>Lưu Schedule hiện tại?</h3><p>Schedule hiện tại có thay đổi chưa lưu.</p><div class="bt"><button class="btn ghost" data-c>Hủy</button><button class="btn ghost" data-n>Không lưu</button><button class="btn pri" data-y>Lưu</button></div></div>`);
  p.querySelector('[data-c]').onclick = shut; p.querySelector('[data-n]').onclick = () => { shut(); go(); }; p.querySelector('[data-y]').onclick = () => { shut(); saveSch(false, go); };
}
const newSch = () => guardDirty(() => { setSchedule([], ''); host('file.forget'); toast('Đã tạo Schedule mới', 'Hoàn tác', undo); });
const openSch = () => guardDirty(() => pickFiles('schedule', async ([f]) => {
  try { const j = JSON.parse(decode(await getBytes(f, MAX_SONG_FILE))), raw = Array.isArray(j) ? j : j && Array.isArray(j.items) ? j.items : null; if (!raw) throw new Error('không phải file Schedule'); const L = cleanList(raw); if (raw.length && !L.length) throw new Error('không có mục nào dùng được'); setSchedule(L, f.name); const miss = new Set(L.flatMap((x) => (x.files || []).concat(x.background ? x.background.mediaName : [])).filter((n) => !hasMedia(n))).size; toast(miss ? `Đã mở Schedule. Thiếu ${miss} ảnh hoặc video trên máy này.` : 'Đã mở Schedule'); }
  catch (e) { toast('Không mở được Schedule: ' + (e instanceof SyntaxError ? 'file bị hỏng' : e.message)); }
}));
function saveSch(as, then) {
  if (!items.length) { toast('Schedule đang trống'); return; }
  const print = schPrint(), d = new Date(), def = opt.schName || `Schedule ${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}.bcsch`;
  saveFile(as || !opt.schName ? 'schedule' : 'schedule.again', def, JSON.stringify(items, null, 2), (n) => { if (n == null) return; schSaved = print; if (n) opt.schName = n; saveOpt(); saveItems(); rTitle(); toast('Đã lưu Schedule'); if (then) then(); });
}
function rTitle() { $('#sch h2').title = opt.schName; $('#sch-n').textContent = opt.schName ? baseName(opt.schName) : ''; }

/* ---------- bài hát ---------- */
const print = (t, l) => [t, l].map((v) => String(v || '').replace(/\s+/g, ' ').trim().toLowerCase()).join('\u0001');
function addSongs(raw) {
  const seen = new Set(SONGS.map((s) => print(s.title, s.lyrics))), ids = new Set(SONGS.map((s) => String(s.id))), out = []; let dup = 0, bad = Math.max(0, raw.length - MAX_SONGS), id = Date.now();
  for (const r of raw.slice(0, MAX_SONGS)) {
    const s = cleanSong(r); if (!s) { bad++; continue; } const f = print(s.title, s.lyrics); if (seen.has(f)) { dup++; continue; }
    if (s.id == null) s.id = id++; while (ids.has(String(s.id))) s.id = id++; ids.add(String(s.id)); seen.add(f); out.push(s);
  }
  if (out.length) { SONGS = [...SONGS, ...out]; reIndex(); saveSongs(); } return { add: out.length, dup, bad };
}
function cleanSong(r) {
  if (!isObj(r) || r.type === 'bible' || typeof r.title !== 'string' || !r.title.trim() || r.title.length > 300 || typeof r.lyrics !== 'string' || !r.lyrics.trim() || r.lyrics.length > 100000) return null;
  const { scheduleId, ...s } = cleanItem({ ...r, type: 'song' }); if (!r.style) delete s.style; const lb = cleanBg(r.lastBackground); if (lb) s.lastBackground = lb; if (isObj(r.origin) && typeof r.origin.webId === 'string') s.origin = { webId: r.origin.webId.slice(0, 64) }; return s;
}
async function unzipOne(b, name, max) {   // đọc đúng một mục trong file .docx (zip)
  const v = new DataView(b.buffer, b.byteOffset, b.length); let e = b.length - 22; while (e >= 0 && v.getUint32(e, true) !== 0x06054b50) e--; if (e < 0) throw new Error('file bị hỏng');
  let p = v.getUint32(e + 16, true); const n = v.getUint16(e + 10, true), td = new TextDecoder();
  for (let i = 0; i < n && v.getUint32(p, true) === 0x02014b50; i++) {
    const how = v.getUint16(p + 10, true), sz = v.getUint32(p + 20, true), nl = v.getUint16(p + 28, true), at = v.getUint32(p + 42, true);
    if (td.decode(b.subarray(p + 46, p + 46 + nl)) === name) {
      const s = at + 30 + v.getUint16(at + 26, true) + v.getUint16(at + 28, true), z = b.subarray(s, s + sz); if (how === 0) return z; if (how !== 8) break;
      const rd = new Blob([z]).stream().pipeThrough(new DecompressionStream('deflate-raw')).getReader(), parts = []; let len = 0; for (;;) { const { done, value } = await rd.read(); if (done) break; len += value.length; if (len > max) { rd.cancel(); throw new Error('file quá lớn'); } parts.push(value); }
      return new Uint8Array(await new Blob(parts).arrayBuffer());
    }
    p += 46 + nl + v.getUint16(p + 30, true) + v.getUint16(p + 32, true);
  }
  throw new Error('không đọc được file .docx');
}
async function docxText(b) {
  const x = new DOMParser().parseFromString(decode(await unzipOne(b, 'word/document.xml', MAX_SONG_FILE)), 'application/xml'), P = [...x.getElementsByTagName('w:p')].map((p) => [...p.getElementsByTagName('*')].map((n) => (n.nodeName === 'w:t' ? n.textContent : n.nodeName === 'w:br' ? '\n' : n.nodeName === 'w:tab' ? ' ' : '')).join('').trim());
  return P.join(P.some((t, i) => !t && P.slice(0, i).some(Boolean) && P.slice(i).some(Boolean)) ? '\n' : '\n\n').trim();   // không có dòng trống: mỗi đoạn một slide
}
const importSongs = () => pickFiles('songs', async (L) => {
  const raw = [], err = [];
  for (const f of L) try {
    const b = await getBytes(f, MAX_SONG_FILE), x = extOf(f.name);
    if (x === 'json') { let j = JSON.parse(decode(b)); if (isObj(j)) j = Array.isArray(j.songs) ? j.songs : [j]; if (!Array.isArray(j)) throw new Error('không phải danh sách bài hát'); raw.push(...j); }
    else if (x === 'txt' || x === 'docx') raw.push({ title: baseName(f.name), lyrics: Slides.normalizeLyrics(x === 'txt' ? decode(b) : await docxText(b)) }); else throw new Error('chỉ nhận .txt, .docx, .json');
  } catch (e) { err.push(f.name + ': ' + (e instanceof SyntaxError ? 'file JSON bị hỏng' : e.message)); }
  const r = addSongs(raw); rRes(); refreshSettings(); report('Nhập bài hát', [`Đã thêm ${r.add} bài hát.`, r.dup && `Bỏ qua ${r.dup} bài đã có trong thư viện.`, r.bad && `Bỏ qua ${r.bad} mục thiếu tên hoặc lời.`], err);
});
function report(t, lines, err) { $('#toast').classList.remove('on'); const p = box(`<div class="pop form"><h3>${t}</h3>${lines.filter(Boolean).map((l) => `<p>${esc(l)}</p>`).join('')}${err.map((x) => `<p class="err">${esc(x)}</p>`).join('')}<div class="bt"><button class="btn pri" data-c>Đóng</button></div></div>`); p.querySelector('[data-c]').onclick = shut; }
function exportSongs() { if (!SONGS.length) { toast('Thư viện chưa có bài hát.'); return; } saveFile('songs', `songs-${new Date().toISOString().slice(0, 10)}.json`, JSON.stringify(SONGS, null, 2), (n) => { if (n != null) toast(`Đã xuất ${SONGS.length} bài hát`); }); }
async function saveSample(f) { try { saveFile('any', f, await (await fetch('samples/' + f)).text(), (n) => { if (n != null) toast('Đã lưu file mẫu'); }); } catch (e) { toast('Không đọc được file mẫu'); } }

/* ---------- Kinh Thánh (Zefania XML) ---------- */
const ENT = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ' };
const unent = (t) => t.replace(/&(#x?[0-9a-f]+|\w+);/gi, (m, k) => { if (k[0] !== '#') return ENT[k.toLowerCase()] || m; const n = /^#x/i.test(k) ? parseInt(k.slice(2), 16) : +k.slice(1); return n > 31 && n < 0x110000 ? String.fromCodePoint(n) : ''; });
// Quét tuyến tính theo thẻ mở, không dùng regex lồng nhau (file độc hại sẽ làm quét lặp lại cả file).
function parseBible(xml, name) {
  const N = window.BibleNames, lang = N.detectBibleLanguage(xml, name), re = /<(BIBLEBOOK|book|CHAPTER|VERS|verse)\s([^>]*)>/gi, at = (s, k) => { const m = new RegExp('\\b(?:' + k + ')\\s*=\\s*["\']([^"\']*)["\']', 'i').exec(s); return m && m[1]; }, books = []; let b = null, c = null, m, total = 0;
  while ((m = re.exec(xml))) {
    const t = m[1].toLowerCase();
    if (t === 'biblebook' || t === 'book') { const r = at(m[2], 'bname') || at(m[2], 'bnumber|number'); c = null; b = r ? [N.resolveBibleBookName(unent(r).trim(), lang), []] : null; if (b) books.push(b); }
    else if (t === 'chapter') { const n = parseInt(at(m[2], 'cnumber|number'), 10); c = b && n > 0 && n <= 200 ? (b[1][n - 1] = []) : null; }
    else if (c && !/\/$/.test(m[2])) { const n = parseInt(at(m[2], 'vnumber|number'), 10), z = xml.indexOf('</' + m[1], re.lastIndex); if (z < 0) break; if (n > 0 && n <= 300) { c[n - 1] = unent(xml.slice(re.lastIndex, z).replace(/<[^>]*>/g, '')).replace(/\u00D0/g, '\u0110').replace(/\s+/g, ' ').trim(); total++; } re.lastIndex = z; }
  }
  const fill = (a, f) => Array.from(a, (x) => (x == null ? f() : x)); return total ? books.map(([n, C]) => [n, fill(C, () => []).map((V) => fill(V, () => ''))]).filter((x) => x[1].some((V) => V.length)) : null;
}
const saveBibles = () => Store.save('bibles', () => ({ list: BIBLES, def: opt.bibleId }));
const importBible = () => pickFiles('bible', async (L) => {
  const ok = [], err = [];
  for (const f of L) try {
    toast('Đang đọc ' + f.name + '…'); const xml = decode(await getBytes(f, MAX_BIBLE)), B = parseBible(xml, f.name); if (!B) throw new Error('không đúng định dạng Zefania XML');
    const id = Date.now().toString(36) + BIBLES.length, name = baseName(f.name).replace(/_/g, ' ').trim().slice(0, 80) || 'Kinh Thánh'; BIBLES = [...BIBLES, { id, name }]; host('store.put', { name: 'bible-' + id, data: JSON.stringify(B) }); ok.push(name); bver = id; BIB = B; BNAME = B.map((x) => bkey(norm(x[0]))); BT = null; bk = 0; ch = 0;
  } catch (e) { err.push(f.name + ': ' + e.message); }
  if (ok.length) saveBibles(); rRes(); refreshSettings(); report('Nhập Kinh Thánh', [`Đã thêm ${ok.length} bản Kinh Thánh.`], err);
});

/* ---------- media, font ---------- */
hostOn.media = (m) => {
  const got = (m.files || []).filter(kindOf), old = MEDIA, order = [...new Set([...opt.mediaOrder, ...old])]; mediaBusy = '';
  const rn = m.renamed, map = rn ? (n) => (n === rn.from ? rn.to : n) : (n) => n, pos = order.map(map); MEDIA = [...got.filter((n) => pos.includes(n)).sort((a, b) => pos.indexOf(a) - pos.indexOf(b)), ...got.filter((n) => !pos.includes(n))]; opt.mediaOrder = MEDIA;
  const bgMap = (b) => (b ? { ...b, mediaName: map(b.mediaName) } : b);
  if (rn) { items = items.map((x) => ({ ...x, background: bgMap(x.background), ...(x.files ? { files: x.files.map(map) } : {}) })); if (opt.bg === rn.from) opt.bg = rn.to; if (liveBg === rn.from) liveBg = rn.to; SONGS = SONGS.map((s) => ({ ...s, background: bgMap(s.background), lastBackground: bgMap(s.lastBackground) })); reIndex(); saveSongs(); hist = []; }
  if (m.removed) { items = items.map((x) => (x.files ? { ...x, files: x.files.filter((f) => f !== m.removed) } : x)).filter((x) => !x.files || x.files.length); if (sel && !byKey(sel)) sel = null; hist = []; }
  if (rn || m.removed) { saveItems(); syncLive(); } if (opt.bg && booted && !hasMedia(opt.bg)) opt.bg = null; saveOpt(); if (m.error) toast(m.error); if (live && booted && !onTvPlayer(live.it) && old.length !== MEDIA.length) pushContent(); all(); refreshSettings(); if (hostOn.mediaReady) hostOn.mediaReady();
};
hostOn['media.progress'] = (m) => { mediaBusy = m.text; $('#m-note').textContent = m.text; };
hostOn.fonts = (m) => {
  FONTS_OWN = (m.files || []).map((f) => ({ file: f, name: baseName(f).replace(/["'\\]/g, '') })); if (m.error) toast(m.error); let st = $('#own-fonts'); if (!st) { st = document.createElement('style'); st.id = 'own-fonts'; document.head.append(st); }
  st.textContent = FONTS_OWN.map((f) => `@font-face{font-family:"${f.name}";src:url("/userfonts/${encodeURIComponent(f.file)}");font-display:swap}`).join('\n'); toTv('fonts', null); refreshSettings();
};
const pickMedia = () => host('media.pick'); $('#m-add').onclick = pickMedia;
let mtap = null;   // chạm một lần mở menu, chạm đúp đổi nền đang chiếu ngay (như bản desktop)
document.addEventListener('click', (e) => { const t = mtap; if (!t || e.timeStamp - t.at > 400 || Math.hypot(e.clientX - t.x, e.clientY - t.y) > 30) return; mtap = null; e.stopPropagation(); e.preventDefault(); if (popMenu) popMenu(); bgToLive(t.m); }, true);
const usesMedia = (n) => items.filter((x) => (x.files || []).includes(n) || (x.background && x.background.mediaName === n));
$('#strip').onclick = (e) => {
  const b = e.target.closest('.md'); if (!b) return; const m = MEDIA[b.dataset.i]; mtap = { m, at: e.timeStamp, x: e.clientX, y: e.clientY }; const it = cur(), ext = m.slice(m.lastIndexOf('.'));
  menu(m, [['Thêm vào Schedule', () => { insertItems([mkMedia(m)]); $('#list').scrollTop = 1e6; toast('Đã thêm vào Schedule', 'Hoàn tác', undo); }],
    it && it.type === 'image' && kindOf(m) === 'image' ? ['Thêm vào bộ ảnh đang chọn', () => addToSet(it, m)] : null,
    isText(it) ? (it.background && it.background.mediaName === m ? ['Bỏ nền của mục đang chọn', () => setItemBg(it, null)] : ['Làm nền mục đang chọn', () => setItemBg(it, m)]) : null,
    live && (isText(live.it) || audioOnly(live.it)) ? ['Đổi nền đang chiếu ngay', () => bgToLive(m)] : null,
    m === opt.bg ? ['Bỏ nền chung', () => setGlobalBg(null)] : ['Làm nền chung', () => setGlobalBg(m)],
    ['Đổi tên', () => promptBox('Đổi tên file', m.slice(0, -ext.length), (v) => { const to = v + ext; if (!kindOf(to)) { toast('Tên không hợp lệ'); return false; } if (to !== m) host('media.rename', { from: m, to }); return true; }, 100)],
    ['Xóa khỏi máy', () => { const u = usesMedia(m); if (live && ((live.it.files || []).includes(m) || bgName(live.it) === m)) { toast('File này đang chiếu. Dừng trước khi xóa.'); return; } ask('Xóa file khỏi máy?', (u.length ? `File đang dùng trong ${u.length} mục của Schedule. ` : '') + 'Không hoàn tác được. File gốc trong thư viện ảnh của máy vẫn còn.', 'Xóa', () => host('media.remove', { name: m })); }, 'del']], b);
};

/* ---------- YouTube ---------- */
$('#yt').onclick = () => {
  form('<h3>Thêm video YouTube</h3><label>Link YouTube<input id="f1" type="text" inputmode="url" autocomplete="off" placeholder="https://youtu.be/…"></label><p>Dán link từ YouTube. Video được thêm vào cuối Schedule, khi chiếu cần có mạng.</p>', () => { const id = YT.parseYouTubeId($('#f1').value); if (!id) { toast('Link YouTube chưa đúng'); return false; } addYt(id); return true; }, 'Thêm').classList.add('ytp');
};
async function addYt(id) {
  const it = cleanItem({ type: 'youtube', ytId: id, title: 'YouTube ' + id }); insertItems([it]); $('#list').scrollTop = 1e6; toast('Đã thêm vào Schedule', 'Hoàn tác', undo);
  const r = await net('https://www.youtube.com/oembed?format=json&url=' + encodeURIComponent(YT.watchUrl(id))).catch(() => null), now = byKey(it.scheduleId); if (!r || !now) return;
  if ([401, 403, 404].includes(r.status)) { toast('Video này riêng tư, không tồn tại hoặc không cho phát ngoài YouTube.'); return; }
  try { const t = String(JSON.parse(r.body).title || '').replace(/[\u0000-\u001f]/g, ' ').trim().slice(0, 200); if (t) { items = items.map((x) => (x === now ? { ...x, title: t } : x)); if (live && live.it === now) live.it = byKey(it.scheduleId); saveItems(); rList(); rPrev(); } } catch (e) { /* giữ tên tạm */ }
}
/* ---------- mạng: WebView bị chặn CORS nên vỏ Android gọi hộ, chỉ tới các máy chủ của app ---------- */
const nets = {}; let netN = 0;
function net(url, o = {}) { return new Promise((ok, no) => { if (!hostObj) { no(new Error('offline')); return; } const id = ++netN; nets[id] = { ok, no }; host('net', { id, url, method: o.method || 'GET', headers: o.headers || {}, body: o.body == null ? null : String(o.body) }); setTimeout(() => { if (nets[id]) { delete nets[id]; no(new Error('timeout')); } }, 40000); }); }
hostOn.net = (m) => { const p = nets[m.id]; delete nets[m.id]; if (p) { if (m.status) p.ok({ status: m.status, body: m.body || '' }); else p.no(new Error(m.error || 'network')); } };
