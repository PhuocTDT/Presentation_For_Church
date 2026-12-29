/* Chỉnh kiểu chữ: hộp Style của một mục (hoặc tất cả) và kiểu mặc định trong Cài đặt. */
'use strict';
const SIZES = [8, 10, 12, 14, 18, 24, 36, 48, 60, 72, 80, 96, 120, 150, 180, 200, 250], LIM = { fs: [8, 500], sw: [0, 40], bo: [0, 100], bw: [0, 60], br: [0, 300] }, lim = (k) => LIM[k] || [-500, 500];
const COLS = { color: ['Màu chữ', '#ffffff'], sc: ['Màu viền', '#000000'], bc: ['Màu nền khung', '#000000'], bl: ['Màu viền khung', '#ffffff'] };
const nIn = (k, v, t, u) => `<div class="fld num"><input type="text" inputmode="numeric" maxlength="4" data-n="${k}" value="${v}" aria-label="${t}"><em>${u}</em></div>`;
const quad = (p, t, s) => `<div class="rw q4"><div>${t}</div><div class="four">${[['t', 'Trên'], ['r', 'Phải'], ['b', 'Dưới'], ['l', 'Trái']].map(([k, n]) => `<label>${n}<input type="text" inputmode="numeric" maxlength="4" data-n="${p + k}" value="${s[p + k]}"></label>`).join('')}</div></div>`;
const colBtn = (k, v) => `<button class="fld col" data-col="${k}" aria-haspopup="dialog"><i style="background:${esc(v)}"></i><span data-no-i18n>${esc(v.toUpperCase())}</span>${IC.down}</button>`;
const eq = (k, v, o) => `<div class="ch eq" data-k="${k}">${o.map(([x, t]) => `<button data-v="${x}" class="${v === x ? 'on' : ''}">${t}</button>`).join('')}</div>`;
const styRows = (s) => `<div class="rw"><div>Cỡ chữ</div><div class="fld num"><input type="text" inputmode="numeric" maxlength="3" data-n="fs" value="${s.fs}" aria-label="Cỡ chữ"><em>px</em><button data-sizes aria-label="Chọn cỡ chữ">${IC.down}</button></div></div>
<div class="rw"><div>Kiểu chữ</div><div class="ch eq biu">${[['b', '<b>B</b>', 'Đậm'], ['i', '<i>I</i>', 'Nghiêng'], ['u', '<u>U</u>', 'Gạch chân']].map(([k, t, n]) => `<button data-tg="${k}" aria-label="${n}" aria-pressed="${!!s[k]}" class="${s[k] ? 'on' : ''}">${t}</button>`).join('')}</div></div>
<div class="rw"><div>Màu chữ</div>${colBtn('color', s.color)}</div>
<div class="rw"><div>Viền chữ</div><div class="fld num step"><button data-st="-1" aria-label="Giảm viền">${IC.minus}</button><input type="text" inputmode="numeric" maxlength="2" data-n="sw" value="${s.sw}" aria-label="Độ dày viền"><button data-st="1" aria-label="Tăng viền">${IC.plus}</button></div></div>
<div class="rw"><div>Màu viền</div>${colBtn('sc', s.sc)}</div>
<div class="rw"><div>Căn ngang</div>${eq('al', s.al, [['left', 'Trái'], ['center', 'Giữa'], ['right', 'Phải'], ['justify', 'Đều']])}</div><div class="rw"><div>Căn dọc</div>${eq('va', s.va, [['top', 'Trên'], ['middle', 'Giữa'], ['bottom', 'Dưới']])}</div>
${quad('m', 'Lề ngoài', s)}${quad('p', 'Lề trong', s)}
<div class="rw"><div>Khung sau chữ</div><button class="sw" role="switch" aria-checked="${!!s.bx}" data-tg="bx" aria-label="Khung sau chữ"></button></div>` + (s.bx ? `<div class="rw"><div>Màu nền khung</div>${colBtn('bc', s.bc)}</div><div class="rw"><div>Độ đậm nền</div>${nIn('bo', s.bo, 'Độ đậm nền', '%')}</div><div class="rw"><div>Viền khung</div>${nIn('bw', s.bw, 'Viền khung', 'px')}</div>
<div class="rw"><div>Màu viền khung</div>${colBtn('bl', s.bl)}</div><div class="rw"><div>Kiểu viền</div>${eq('bs', s.bs, [['solid', 'Liền'], ['dashed', 'Gạch'], ['dotted', 'Chấm']])}</div><div class="rw"><div>Bo góc</div>${nIn('br', s.br, 'Bo góc', 'px')}</div>` : '');
function styEd(host, s, chg) {
  const draw = () => { const sc = host.closest('.pg,.two') || host, y = sc.scrollTop, z = host.scrollTop; host.innerHTML = styRows(s); sc.scrollTop = y; host.scrollTop = z; }, put = (k, v) => { s[k] = v; draw(); chg(); }; draw();
  const enter = (e, end) => { const k = e.target.dataset && e.target.dataset.n; if (!k) return; const t = e.target.value.trim(), [a, b] = lim(k), n = /^-?\d+$/.test(t) ? +t : NaN; if (n >= a && n <= b) { if (n !== s[k]) { s[k] = n; chg(); } } else if (end && !isNaN(n)) { s[k] = clamp(n, a, b); chg(); } if (end) e.target.value = s[k]; };
  let fresh = false; host.oninput = (e) => enter(e); host.onkeydown = (e) => { if (e.key === 'Enter') e.target.blur(); };
  host.addEventListener('focusout', (e) => enter(e, true)); host.addEventListener('focusin', (e) => { if (e.target.dataset.n) { fresh = true; e.target.select(); } });
  host.onclick = (e) => {
    if (fresh && e.target.dataset.n) e.target.select(); fresh = false; const c = (q) => e.target.closest(q); let b;
    if ((b = c('[data-k] button'))) put(b.parentNode.dataset.k, b.dataset.v); else if ((b = c('[data-tg]'))) put(b.dataset.tg, !s[b.dataset.tg]); else if ((b = c('[data-st]'))) { const v = s.sw + +b.dataset.st; if (v >= 0 && v <= 40) put('sw', v); }
    else if (c('[data-sizes]')) after(() => drop(host.querySelector('[data-n=fs]').parentNode, SIZES, SIZES.indexOf(s.fs), { w: 0, near: 9 }, (i) => put('fs', SIZES[i])));
    else if ((b = c('[data-col]'))) { const k = b.dataset.col, [t, d] = COLS[k]; after(() => colorPop(host.querySelector(`[data-col=${k}]`), T(t), s[k], d, (v) => put(k, v))); }
  };
}
function colorPop(an, t, now, df, cb) {
  const v = veil(10040, () => ColorPicker.close()), done = (h) => { v.remove(); cb(h || df); };
  ColorPicker.open({ anchor: an, title: t, automatic: { label: T('Mặc định'), hex: df }, current: () => now, onPick: done, onMore: (c) => { v.remove(); ColorDialog.open({ color: c, fallback: df, title: t, onOK: (h) => { ColorPicker.addCustom(h); cb(h); } }); const d = $('.cd-dialog'); if (d) d.dataset.kbScope = ''; } });
}
const fontNames = () => [...window.PFC_FONTS, ...FONTS_OWN.map((f) => f.name)], fam = (n) => `"${n}","CMG Sans",sans-serif`;
// bài mang font không có trong app (vd. font Windows) thì vẫn giữ tên đó ở đầu danh sách
function fontBox(h, s, chg) {
  const N = fontNames(), L = N.includes(s.font) ? N : [s.font, ...N]; h.innerHTML = `<div>Font</div><button class="fld" aria-haspopup="listbox" aria-label="Chọn font"><span data-no-i18n></span>${IC.down}</button>`; const b = h.querySelector('button'), t = b.firstChild, set = () => { t.textContent = s.font; t.style.fontFamily = fam(s.font); }; set();
  b.onclick = () => after(() => { const l = drop(b, L, L.indexOf(s.font), {}, (i) => { s.font = L[i]; set(); chg(); document.fonts.load(`40px "${s.font}"`, 'Ăâ').then(() => h.isConnected && chg(), () => {}); }); [...l.children].forEach((x, i) => { x.style.fontFamily = fam(L[i]); }); });
}
function styleBox() {
  const it = cur(); if (!isText(it)) return; const E = cleanStyle(styleOf(it)), s = shortOf(E);
  const p = box(`<div class="pop sty" data-kb-scope>${popHead('Style')}<div class="two"><div class="lf"><div class="pv"></div><div class="fbox"></div><div class="fbox tpl"><div>Mẫu</div><button class="fld" data-tpl><span>Chọn mẫu đã lưu</span>${IC.down}</button><button class="btn ghost" data-tsave>Lưu mẫu</button></div></div><div class="op"></div></div><div class="done"><span></span><button class="btn ghost" data-all>Áp dụng cho tất cả</button><button class="btn pri" data-one>Áp dụng cho mục này</button></div></div>`);
  const pv = () => { const v = p.querySelector('.pv'); wipe(v); v.append(canvas(it, ps, { style: withShort(E, s), next: true })); mount(v); }, draw = () => { styEd(p.querySelector('.op'), s, pv); fontBox(p.querySelector('.fbox'), s, pv); pv(); }; draw();
  p.onclick = (e) => {
    const c = (q) => e.target.closest(q); if (c('[data-c]')) return shut();
    if (c('[data-tpl]')) return after(() => { if (!TEMPLATES.length) { toast('Chưa có mẫu nào. Chỉnh chữ rồi bấm Lưu mẫu.'); return; } drop(c('[data-tpl]'), TEMPLATES.map((t) => t.name), -1, {}, (i) => { Object.assign(E, cleanStyle(TEMPLATES[i].style)); Object.assign(s, shortOf(E)); draw(); }); });
    if (c('[data-tsave]')) { const st = withShort(E, s); return promptSave(st); }
    const one = c('[data-one]'); if (!one && !c('[data-all]')) return; KbdGuard.close(); const st = withShort(E, s);
    if (one) { shut(); replaceItem(it.scheduleId, { ...it, style: st }); } else applyAll(st);
  };
  // hộp nhỏ hỏi tên ngay trong hộp Style để không mất phần đang chỉnh
  function promptSave(st) { const f = p.querySelector('.tpl'), old = f.innerHTML; f.innerHTML = `<input id="tn" type="text" maxlength="60" placeholder="Tên mẫu" autocomplete="off"><button class="btn pri" data-tok>Lưu</button>`; $('#tn').focus(); f.querySelector('[data-tok]').onclick = (e) => { e.stopPropagation(); const n = $('#tn').value.trim(); KbdGuard.close(); if (n) { TEMPLATES = [...TEMPLATES.filter((t) => t.name !== n), { id: 'tpl-' + Date.now(), name: n, scope: 'both', style: st }]; saveTpl(); toast('Đã lưu mẫu'); } f.innerHTML = old; }; }
}
// Kiểu chữ mới cho mọi bài trong Schedule và làm mặc định; vị trí khung chữ riêng của từng bài giữ nguyên.
function applyAll(st) {
  H(); const { background, ...d } = st; opt.song = { ...d, textBox: BASE_STYLE.textBox }; opt.bible = opt.song;
  items = items.map((x) => (isText(x) ? { ...x, style: { ...d, textBox: styleOf(x).textBox, ...(x.style && x.style.background ? { background: x.style.background } : {}) } } : x)); saveOpt(); saveItems(); shut(); syncLive(); all(); toast('Đã áp dụng cho cả Schedule', 'Hoàn tác', undo);
}
$('#sty').onclick = styleBox;
