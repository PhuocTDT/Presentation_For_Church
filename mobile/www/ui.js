/* Hộp thoại, menu nhỏ, danh sách chọn, thông báo ngắn. */
'use strict';
let toastT = 0;
function toast(t, act, fn) {
  const e = $('#toast'); e.innerHTML = `<span>${esc(t)}</span>` + (act ? `<button>${esc(act)}</button>` : ''); if (act) e.lastChild.onclick = () => { e.classList.remove('on'); fn(); };
  e.classList.add('on'); clearTimeout(toastT); toastT = setTimeout(() => e.classList.remove('on'), act ? 6000 : 3000);
}
hostOn.toast = (m) => toast(m.text);
// Hộp đang mở: chạm nền thì đóng, trừ khi trong hộp có ô nhập (tránh mất chữ đang gõ)
let onShut = null;
function shut() { const b = $('#box'); if (!b.classList.contains('open')) return false; KbdGuard.close(); b.classList.remove('open'); const f = onShut; onShut = null; b.textContent = ''; if (f) f(); return true; }
$('#box').addEventListener('click', (e) => { if (e.target.id === 'box' && !e.target.querySelector('.form input,.form textarea')) shut(); });
function box(h, closed) { const f = onShut; onShut = null; if (f) f(); const b = $('#box'); b.innerHTML = h; b.classList.add('open'); onShut = closed || null; return b.firstElementChild; }
const popHead = (t) => `<div class="th"><h3>${t}</h3><button class="ic" data-c aria-label="Đóng">${IC.x}</button></div>`;
function veil(z, off) { const v = document.createElement('div'); v.className = 'catch'; v.style.zIndex = z; v.onclick = () => { v.remove(); off(); }; document.body.append(v); return v; }
// menu nhỏ cạnh phần tử (an) hoặc cạnh ngón tay (an = {x, y}). acts: [chữ, hàm, lớp, tắt]
let popMenu = null;
function menu(title, acts, an) {
  acts = acts.filter(Boolean); const m = document.createElement('div'), off = () => { popMenu = null; m.remove(); }, v = veil(40, off); popMenu = () => { v.remove(); off(); };
  m.className = 'pmenu'; m.setAttribute('role', 'menu'); m.setAttribute('aria-label', title); m.innerHTML = acts.map((a, i) => `<button role="menuitem" class="mi ${a[2] || ''}" data-i="${i}" ${a[3] ? 'disabled' : ''}>${esc(a[0])}</button>`).join(''); document.body.append(m);
  const b = an.getBoundingClientRect ? an.getBoundingClientRect() : { left: an.x, right: an.x, top: an.y }, w = m.offsetWidth, h = m.offsetHeight, x = b.right + 6 + w > innerWidth - 6 ? b.left - w - 6 : b.right + 6;
  m.style.left = Math.max(6, x) + 'px'; m.style.top = Math.max(6, Math.min(b.top, innerHeight - h - 6)) + 'px';
  m.onclick = (e) => { const c = e.target.closest('.mi'); if (!c) return; popMenu(); acts[c.dataset.i][1](); };
}
// form: ok() trả false thì giữ hộp
function form(html, ok, yes = 'Lưu', cls = 'pri') {
  const p = box(`<div class="pop form" data-kb-scope>${html}<div class="bt"><button class="btn ghost" data-c>Hủy</button><button class="btn ${cls}" data-ok>${yes}</button></div></div>`), go = () => { if (ok() !== false) shut(); };
  p.querySelector('[data-c]').onclick = shut; p.querySelector('[data-ok]').onclick = go; p.onkeydown = (e) => { if (e.key === 'Enter' && e.target.matches('input')) { e.preventDefault(); e.target.blur(); } }; return p;
}
const ask = (title, text, yes, fn, cls = 'go') => form(`<h3>${esc(title)}</h3><p>${esc(text)}</p>`, () => { setTimeout(fn); }, yes, cls);
function promptBox(title, value, fn, max = 200) { const p = form(`<h3>${esc(title)}</h3><input id="f1" type="text" maxlength="${max}" autocomplete="off" data-no-i18n>`, () => { const v = $('#f1').value.trim(); if (!v) { toast('Tên không được để trống'); return false; } return fn(v); }); $('#f1').value = value; return p; }
// bàn phím đang mở thì đóng trước, chờ khung hình ổn định rồi mới mở bảng chọn
function after(f) { if (KbdGuard.close()) setTimeout(f, 350); else f(); }
function drop(an, list, at, o, cb) {
  const l = document.createElement('div'); l.className = 'szl' + (o.grid ? ' g' : ''); if (!o.tr) l.dataset.noI18n = ''; const off = () => { popMenu = null; l.remove(); }, v = veil(40, off); popMenu = () => { v.remove(); off(); };
  l.innerHTML = list.map((n, i) => `<button data-i="${i}" class="${i === at ? 'on' : ''}">${esc(n)}</button>`).join(''); document.body.append(l);
  const a = an.getBoundingClientRect(), w = o.grid ? 290 : Math.max(a.width, o.w == null ? 230 : o.w); l.style.width = w + 'px'; l.style.maxHeight = Math.min(360, innerHeight - 16) + 'px'; const h = l.offsetHeight;
  l.style.left = Math.max(8, Math.min(a.left, innerWidth - w - 8)) + 'px'; l.style.top = Math.max(8, Math.min(a.bottom + 4, innerHeight - h - 8)) + 'px'; const c = l.querySelector('.on') || l.children[o.near || 0]; if (c) c.scrollIntoView({ block: 'center' });
  l.onclick = (e) => { const b = e.target.closest('button'); if (b) { popMenu(); cb(+b.dataset.i); } }; return l;
}
document.addEventListener('contextmenu', (e) => { if (!e.target.matches('input,textarea,.sel-ok')) e.preventDefault(); });
