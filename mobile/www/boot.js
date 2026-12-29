/* Khởi động: đọc dữ liệu đã lưu, dựng giao diện sau màn hình chờ, rồi mới mở cho dùng. */
'use strict';
let booted = false;
hostOn.back = () => {
  if (KbdGuard.close()) return; if (popMenu) { popMenu(); return; } const c = $('.cd-dialog,.cp-pop'); if (c) { ColorPicker.close(); $$('.catch').forEach((e) => e.remove()); const x = $('.cd-x'); if (x) x.click(); return; }
  if (editorOpen()) { edF.contentWindow.ED.back(); return; } if (dclose() || shut() || closeAdd() || chat(false)) return; host('exit');
};
let version = null;
function onVersion() {   // chạy khi đã có cả tin 'version' lẫn dữ liệu
  if (!version || !booted) return; const m = version; version = null; APPV.name = m.name; APPV.webview = m.webview;
  if (m.resume) { const was = local.get('pfc.live', null), it = was && byKey(was.id); if (it) { liveBg = kindOf(was.bg) ? was.bg : null; live = { it, i: clamp(was.i, 0, slidesOf(it).length - 1) }; cleared = !!was.cleared; keepTv = !!m.keepTv; all(); } }   // trang vừa tải lại (WebView sập): chiếu tiếp mục cũ
}
hostOn.version = (m) => { version = m; onVersion(); };
/* Dữ liệu của bản thử 0.1 nằm trong localStorage: chuyển sang kho mới một lần. */
function oldItems() { return local.get('pfc.items', []).map((x) => ({ ...x, type: x.type === 'text' ? 'song' : x.type, scheduleId: x.id, id: null, lyrics: x.lyrics || '' })); }
/* Bài hát, Kinh Thánh kèm trong APK: thêm vào kho một lần. Xóa đi thì không tự quay lại. */
async function seed() {
  if (await Store.load('seed', null)) return; let m, L; try { const r = await fetch('seed/index.json'); if (!r.ok) return; m = await r.json(); if (!m) return; L = await (await fetch('seed/songs.json')).json(); } catch (e) { return; }
  addSongs(L); BIBLES = [...BIBLES, ...m.bibles.filter((b) => !BIBLES.some((x) => x.id === b.id))]; saveBibles(); Store.save('seed', () => ({ v: 1 }));
}
(async () => {
  const splash = $('#splash'), say = (p) => { splash.style.setProperty('--p', p); }, t0 = performance.now(); say(0.1);
  try {
    const [o, s, sch, tpl, bib] = await Promise.all(['opts', 'songs', 'schedule', 'templates', 'bibles'].map((n) => Store.load(n, null))); say(0.45);
    opt = cleanOpt(o); applyTheme(); I18N.set(opt.lang); TEMPLATES = cleanTpl(tpl); SONGS = Array.isArray(s) ? s.filter((x) => isObj(x) && x.id != null && typeof x.title === 'string' && typeof x.lyrics === 'string') : []; reIndex(); if (!opt.bibleId && isObj(bib)) opt.bibleId = bib.def || null;
    items = cleanList(isObj(sch) ? sch.items : sch || oldItems()); schSaved = isObj(sch) && typeof sch.saved === 'string' ? sch.saved : '[]'; if (items.length) sel = items[0].scheduleId; BIBLES = isObj(bib) && Array.isArray(bib.list) ? bib.list.filter((b) => isObj(b) && /^[a-z0-9]{1,30}$/.test(b.id)).map((b) => ({ id: b.id, name: String(b.name) })) : []; say(0.65);
    await seed(); say(0.7);
    drawBar(); rTitle(); sz(); applyLay();
    await Promise.race([Promise.all([document.fonts.load('700 40px "CMG Sans"', 'Đấng'), document.fonts.load('500 14px Inter', 'Đấng'), hostObj ? new Promise((r) => { hostOn.mediaReady = r; host('hello'); }) : 0]), new Promise((r) => setTimeout(r, 4000))]);
  } catch (e) { console.error(e); toast('Không đọc được một phần dữ liệu đã lưu'); }
  booted = true; hostOn.mediaReady = null; say(1); if (opt.bg && MEDIA.length && !hasMedia(opt.bg)) opt.bg = null; onVersion(); all(); bandBoot(); if (BIBLES.length) useBible(opt.bibleId); if (tv.ready) hostOn['tv.ready']();
  setTimeout(() => { splash.classList.add('gone'); document.body.classList.remove('boot'); host('ui', { dark: opt.theme === 'dark' }); setTimeout(() => splash.remove(), 450); setTimeout(() => edReady(() => { if (!editorOpen()) edF.style.display = 'none'; }), 1500); }, Math.max(0, 700 - (performance.now() - t0)));
})();
