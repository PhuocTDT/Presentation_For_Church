/* Lõi: cầu nối vỏ Android, kho dữ liệu, kiểu mục Schedule (cùng định dạng với bản desktop để trao đổi file .bcsch, songs.json).
 * Các file .js của bảng điều khiển là script thường, dùng chung phạm vi toàn cục; thứ tự nạp nằm trong index.html.
 * Mục, bài hát và style coi như bất biến: muốn sửa thì tạo đối tượng mới. Nhờ vậy hoàn tác chỉ cần giữ mảng cũ. */
'use strict';
const $ = (s) => document.querySelector(s), $$ = (s) => [...document.querySelectorAll(s)];
const esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const norm = (s) => String(s).normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[đĐ]/g, 'd').replace(/[^a-z0-9:\-]+/gi, ' ').trim().toLowerCase();
const isObj = (x) => !!x && typeof x === 'object' && !Array.isArray(x);
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const T = (s) => (window.I18N ? I18N.t(s) : s);
const YT = window.YouTubeUtil, Slides = window.SetlistSlides;

/* ---------- vỏ Android ---------- */
const hostObj = window.PFCHost || null, hostOn = {};
function host(op, data) { if (hostObj) hostObj.postMessage(JSON.stringify({ op, ...data })); }
if (hostObj) hostObj.onmessage = (e) => { let m; try { m = JSON.parse(e.data); } catch (x) { return; } const f = hostOn[m.ev]; if (f) f(m); };

/* ---------- kho: file JSON trong vùng riêng của app, đọc qua /store/, ghi qua vỏ Android ---------- */
const Store = {
  wait: {},
  async load(name, def) {
    try { const r = await fetch('/store/' + name + '.json', { cache: 'no-store' }); if (!r.ok) return def; const v = await r.json(); return v == null ? def : v; }
    catch (e) { return def; }
  },
  save(name, get) { clearTimeout(this.wait[name]?.t); this.wait[name] = { get, t: setTimeout(() => this.write(name), 400) }; },
  write(name) { const w = this.wait[name]; if (!w) return; clearTimeout(w.t); delete this.wait[name]; host('store.put', { name, data: JSON.stringify(w.get()) }); },
  flush() { Object.keys(this.wait).forEach((n) => this.write(n)); }
};
document.addEventListener('visibilitychange', () => { if (document.hidden) Store.flush(); });
addEventListener('pagehide', () => Store.flush());
const local = { get(k, d) { try { const v = JSON.parse(localStorage.getItem(k)); return v == null ? d : v; } catch (e) { return d; } }, set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) { /* đầy: chỉ mất trạng thái giao diện */ } } };

/* ---------- style (định dạng desktop) và dạng gọn cho các ô chỉnh ---------- */
const BASE_STYLE = {
  fontFamily: 'CMG Sans', fontSize: '80px', color: '#ffffff', fontWeight: 'bold', fontStyle: 'normal', textDecoration: 'none', textAlign: 'center', verticalAlign: 'middle',
  textStrokeWidth: 5, textStrokeColor: '#000000', textMargin: { top: 0, right: 0, bottom: 0, left: 0 }, textPadding: { top: 0, right: 0, bottom: 0, left: 0 },
  boxStyle: { enabled: false, backgroundColor: '#000000', backgroundOpacity: 0.35, borderColor: '#ffffff', borderWidth: 0, borderStyle: 'solid', borderRadius: 0 },
  autoFitText: true, textBox: { left: 48, width: 864, top: null }
};
const hex = (v, d) => (/^#[0-9a-f]{6}$/i.test(v) ? v : /^#[0-9a-f]{3}$/i.test(v) ? '#' + [...v.slice(1)].map((c) => c + c).join('') : d);
const num = (v, a, b, d) => { const n = parseFloat(v); return Number.isFinite(n) ? clamp(n, a, b) : d; };
const one = (v, list, d) => (list.includes(v) ? v : d);
const box4 = (b) => { b = isObj(b) ? b : {}; const o = {}; for (const k of ['top', 'right', 'bottom', 'left']) o[k] = num(b[k], -500, 500, 0); return o; };
// Style từ file là dữ liệu lạ: chỉ giữ các trường biết trước, đúng kiểu và trong khoảng cho phép.
function cleanStyle(s, base) {
  const d = base || BASE_STYLE; if (!isObj(s)) return JSON.parse(JSON.stringify(d));
  const b = isObj(s.boxStyle) ? s.boxStyle : d.boxStyle, t = isObj(s.textBox) ? s.textBox : d.textBox, B = BASE_STYLE.boxStyle;
  const out = {
    fontFamily: String(s.fontFamily || d.fontFamily).replace(/["'\\;{}<>\n\r]/g, '').slice(0, 100) || d.fontFamily,
    fontSize: num(typeof s.fontSize === 'string' && /pt$/.test(s.fontSize) ? parseFloat(s.fontSize) * 2 / 3 : s.fontSize, 8, 500, parseFloat(d.fontSize)) + 'px',
    color: hex(s.color || s.fontColor, d.color), fontWeight: one(String(s.fontWeight), ['bold', 'normal', '100', '200', '300', '400', '500', '600', '700', '800', '900'], d.fontWeight),
    fontStyle: one(s.fontStyle, ['italic', 'normal'], 'normal'), textDecoration: one(s.textDecoration, ['underline', 'none'], 'none'),
    textAlign: one(s.textAlign, ['left', 'center', 'right', 'justify'], d.textAlign), verticalAlign: one(s.verticalAlign === 'center' ? 'middle' : s.verticalAlign, ['top', 'middle', 'bottom'], d.verticalAlign),
    textStrokeWidth: num(s.textStrokeWidth, 0, 40, d.textStrokeWidth), textStrokeColor: hex(s.textStrokeColor, d.textStrokeColor),
    textMargin: box4(s.textMargin), textPadding: box4(s.textPadding),
    boxStyle: { enabled: b.enabled === true, backgroundColor: hex(b.backgroundColor, B.backgroundColor), backgroundOpacity: num(b.backgroundOpacity, 0, 1, B.backgroundOpacity), borderColor: hex(b.borderColor, B.borderColor), borderWidth: num(b.borderWidth, 0, 60, 0), borderStyle: one(b.borderStyle, ['solid', 'dashed', 'dotted'], 'solid'), borderRadius: num(b.borderRadius, 0, 300, 0) },
    autoFitText: s.autoFitText !== false, textBox: { left: num(t.left, -900, 900, 48), width: num(t.width, 40, 1900, 864), top: t.top == null ? null : num(t.top, -500, 900, null) }
  };
  const bg = cleanBg(s.background); if (bg) out.background = bg;
  return out;
}
const SIDES = [['t', 'top'], ['r', 'right'], ['b', 'bottom'], ['l', 'left']], four = (s, p) => Object.fromEntries(SIDES.map(([k, n]) => [n, s[p + k]]));
const shortOf = (e) => ({ font: e.fontFamily, fs: Math.round(parseFloat(e.fontSize)) || 72, b: e.fontWeight === 'bold' || +e.fontWeight >= 600, i: e.fontStyle === 'italic', u: e.textDecoration === 'underline', color: e.color, sw: +e.textStrokeWidth, sc: e.textStrokeColor, al: e.textAlign, va: e.verticalAlign, ...Object.fromEntries(SIDES.flatMap(([k, n]) => [['m' + k, e.textMargin[n]], ['p' + k, e.textPadding[n]]])), bx: e.boxStyle.enabled, bc: e.boxStyle.backgroundColor, bo: Math.round(e.boxStyle.backgroundOpacity * 100), bw: e.boxStyle.borderWidth, bl: e.boxStyle.borderColor, bs: e.boxStyle.borderStyle, br: e.boxStyle.borderRadius });
const withShort = (e, s) => ({ ...e, fontFamily: s.font, fontSize: s.fs + 'px', fontWeight: s.b ? 'bold' : 'normal', fontStyle: s.i ? 'italic' : 'normal', textDecoration: s.u ? 'underline' : 'none', color: s.color, textStrokeWidth: s.sw, textStrokeColor: s.sc, textAlign: s.al, verticalAlign: s.va, textMargin: four(s, 'm'), textPadding: four(s, 'p'), boxStyle: { enabled: s.bx, backgroundColor: s.bc, backgroundOpacity: s.bo / 100, borderColor: s.bl, borderWidth: s.bw, borderStyle: s.bs, borderRadius: s.br } });

/* ---------- trạng thái ---------- */
let items = [], sel = null, ps = 0, live = null, cleared = false, hist = [];
let SONGS = [], IDX = [], MEDIA = [], TEMPLATES = [], FONTS_OWN = [];
let tv = { connected: false, on: true, ready: false }, obs = { on: false };
let opt = { lang: 'vi', theme: 'light', next: true, fit: true, bg: null, song: BASE_STYLE, bible: BASE_STYLE, mode: { p: 'slide', l: 'slide' }, mediaOrder: [], schName: '' };
let schSaved = '[]';
const LAY0 = { a: 25, b: 37, c: 38, m: 0, sc: 3, media: true };
let lay = { ...LAY0, ...local.get('pfc.lay', {}) };
const saveOpt = () => Store.save('opts', () => opt), saveItems = () => Store.save('schedule', () => ({ items, saved: schSaved }));
const saveSongs = () => Store.save('songs', () => SONGS), saveTpl = () => Store.save('templates', () => TEMPLATES);
const newId = () => Date.now() + Math.floor(Math.random() * 1e6) / 1e6;
const same = (a, b) => String(a) === String(b);
const byKey = (id) => items.find((x) => same(x.scheduleId, id)) || null;

/* ---------- media, nền ---------- */
const mediaUrl = (n) => '/media/' + encodeURIComponent(n), thumbUrl = (n) => '/thumb/' + encodeURIComponent(n), kindOf = (n) => ScheduleMedia.kindOf(n);
const hasMedia = (n) => MEDIA.includes(n);
function cleanBg(b) { const n = isObj(b) ? b.mediaName || b.name || b.fileName : null, k = kindOf(n); return k ? { mediaName: n, mediaType: k } : null; }
const bgName = (it) => { for (const b of [it && it.background, it && it.style && it.style.background]) if (b && hasMedia(b.mediaName)) return b.mediaName; return opt.bg && hasMedia(opt.bg) ? opt.bg : null; };
const bgObj = (n) => (n ? { mediaName: n, mediaType: kindOf(n), url: mediaUrl(n) } : null);

/* ---------- mục Schedule ---------- */
function cleanItem(x) {
  if (!isObj(x)) return null;
  const scheduleId = typeof x.scheduleId === 'number' || typeof x.scheduleId === 'string' ? x.scheduleId : newId(), title = String(x.title || '').replace(/\s+/g, ' ').trim().slice(0, 300);
  if (x.type === 'youtube') return YT.isValidId(x.ytId) ? { id: null, scheduleId, type: 'youtube', ytId: x.ytId, ytMode: x.ytMode === 'audio' ? 'audio' : 'video', isMediaOnly: true, title: title || 'YouTube ' + x.ytId, lyrics: '', background: null } : null;
  if (x.type === 'image' || x.type === 'video') return ScheduleMedia.sanitizeItem({ ...x, scheduleId });
  if (x.type === 'pptx' || typeof x.lyrics !== 'string') return null;
  const type = x.type === 'bible' ? 'bible' : 'song', lyrics = x.lyrics.replace(/\r\n?/g, '\n').slice(0, 100000);
  const it = { id: typeof x.id === 'number' || typeof x.id === 'string' ? x.id : null, scheduleId, type, title: title || 'Không tên', lyrics, background: cleanBg(x.background) };
  if (x.style) it.style = cleanStyle(x.style, opt[type]);
  if (type === 'song' && x.rich) { const r = RichModel.sanitizeRich(x.rich, lyrics); if (r) it.rich = r; }
  return it;
}
const cleanList = (a) => { const seen = new Set(); return (Array.isArray(a) ? a.slice(0, 2000) : []).map(cleanItem).filter(Boolean).map((it) => { if (seen.has(String(it.scheduleId))) it = { ...it, scheduleId: newId() }; seen.add(String(it.scheduleId)); return it; }); };
const isText = (it) => !!it && (it.type === 'song' || it.type === 'bible'), isVideo = (it) => !!it && (it.type === 'video' || it.type === 'youtube');
const slideMemo = new WeakMap();
function slidesOf(it) {
  if (!it) return []; let r = slideMemo.get(it); if (r) return r;
  if (it.type === 'image') r = it.files.map((f) => ({ text: '', label: '', file: f }));
  else if (isVideo(it)) r = [{ text: '', label: '', file: it.files && it.files[0] }];
  else {
    const rich = it.rich && it.type !== 'bible' ? it.rich.slides : null;
    r = it.lyrics.split(/\n\s*\n/).filter((s) => s.trim()).map((s, i) => { const p = it.type === 'bible' ? { label: '', content: s.trim() } : Slides.stripLabel(s.trim()); return { text: p.content, label: p.label, rich: rich && rich[i] || null }; });
    if (!r.length) r = [{ text: '', label: '', rich: null }];
  }
  slideMemo.set(it, r); return r;
}
const shown = (t) => t.replace(/\[.*?\]/g, '').trim();
const styleOf = (it) => (it && it.style) || opt[it && it.type === 'bible' ? 'bible' : 'song'];
function getLabelColor(label) {
  if (/verse|đoạn/i.test(label)) return '#3366ff';
  if (/chorus|điệp khúc/i.test(label)) return '#993366';
  if (/end|kết/i.test(label)) return '#800000';
  if (/bridge/i.test(label)) return '#800080';
  return '';
}
function mkSong(s) { const bg = s.background || (s.style && s.style.background) || s.lastBackground; return cleanItem({ ...s, type: 'song', scheduleId: newId(), background: bg }); }
const mkMedia = (names) => ScheduleMedia.createItem([].concat(names), newId());

/* ---------- hoàn tác Schedule ---------- */
const H = () => { hist.push([items.slice(), sel, ps]); if (hist.length > 40) hist.shift(); };
function undo() { const h = hist.pop(); if (!h) return; [items, sel, ps] = h; syncLive(); saveItems(); all(); }
// Thay một mục bằng bản mới; nếu mục đang chiếu thì màn TV đổi theo.
function replaceItem(id, next) { const i = items.findIndex((x) => same(x.scheduleId, id)); if (i < 0) return; H(); items = items.slice(); items[i] = next; saveItems(); syncLive(); if (same(sel, id)) ps = clamp(ps, 0, slidesOf(next).length - 1); all(); }
function insertItems(list, at) { if (!list.length) return; H(); items = items.slice(); items.splice(at == null ? items.length : clamp(at, 0, items.length), 0, ...list); saveItems(); if (sel == null) { sel = list[0].scheduleId; ps = 0; rPrev(); } rList(); }
const schPrint = () => JSON.stringify(items.map(({ scheduleId, ...x }) => x)), isDirty = () => items.length > 0 && schPrint() !== schSaved;
