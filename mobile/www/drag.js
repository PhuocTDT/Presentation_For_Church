/* Kéo thả bằng ngón tay: giữ rồi kéo để sắp xếp Schedule, Media; kéo Media ra ngoài để thêm vào Schedule, thêm vào bộ ảnh hoặc đặt làm nền.
 * Và kéo thanh giữa các khung để đổi kích thước. */
'use strict';
function sortable(root, q, axis, o) {
  let s = null, skip = false;
  const end = (ok) => {
    if (!s) return; const d = s; s = null; clearTimeout(d.t); cancelAnimationFrame(d.raf); if (!d.on) return;
    d.g.remove(); d.el.classList.remove('drag'); if (d.out) { d.out.pick = d.out.on; d.out.leave(); } skip = true; setTimeout(() => { skip = false; }, 350);
    if (ok && d.out) o.drop(d.el, d.out, d.x, d.y); else o.done([...root.querySelectorAll(q)], ok);
  };
  const start = () => {
    const r = s.el.getBoundingClientRect(); s.on = true; s.dx = s.x - r.left; s.dy = s.y - r.top; const g = s.g = s.el.cloneNode(true); g.classList.add('ghostel'); g.style.width = r.width + 'px'; g.style.height = r.height + 'px'; document.body.append(g); s.el.classList.add('drag');
    s.home = [...root.querySelectorAll(q)].indexOf(s.el);
    try { navigator.vibrate && navigator.vibrate(15); root.setPointerCapture(s.id); } catch (e) { /* máy không rung */ } tick();
  };
  const place = (i) => { const L = [...root.querySelectorAll(q)], k = L.indexOf(s.el); if (i === k || !L[i]) return; if (i > k) L[i].after(s.el); else L[i].before(s.el); };
  const tick = () => {
    if (!s) return; s.g.style.left = (s.x - s.dx) + 'px'; s.g.style.top = (s.y - s.dy) + 'px';
    const out = o.over ? o.over(s.x, s.y) : null; if (s.out && (!out || out.root !== s.out.root)) s.out.leave(); s.out = out; s.g.classList.toggle('outside', !!out);
    if (out) { place(s.home); out.move(s.x, s.y); s.raf = requestAnimationFrame(tick); return; }
    const z = root.getBoundingClientRect(), v = axis === 'y' ? [s.y - z.top, z.bottom - s.y] : [s.x - z.left, z.right - s.x], d = v[0] < 36 ? -7 : v[1] < 36 ? 7 : 0; if (d) { if (axis === 'y') root.scrollTop += d; else root.scrollLeft += d; }
    const L = [...root.querySelectorAll(q)], i = L.indexOf(s.el); let b = i, bd = 1e9; L.forEach((e, k) => { const r = e.getBoundingClientRect(), m = axis === 'y' ? Math.abs(r.top + r.height / 2 - s.y) : Math.hypot(r.left + r.width / 2 - s.x, r.top + r.height / 2 - s.y); if (m < bd) { bd = m; b = k; } });
    place(b); s.raf = requestAnimationFrame(tick);
  };
  root.addEventListener('pointerdown', (e) => { const el = e.target.closest(q); if (s || !el || e.button || e.target.closest('[data-more]')) return; s = { el, x: e.clientX, y: e.clientY, x0: e.clientX, y0: e.clientY, id: e.pointerId, touch: e.pointerType !== 'mouse' }; if (s.touch) s.t = setTimeout(() => { if (s && !s.on) start(); }, 350); });
  root.addEventListener('pointermove', (e) => { if (!s || e.pointerId !== s.id) return; s.x = e.clientX; s.y = e.clientY; if (!s.on && Math.hypot(s.x - s.x0, s.y - s.y0) > 8) { if (s.touch) end(); else start(); } });
  root.addEventListener('pointerup', (e) => { if (s && e.pointerId === s.id) end(true); }); root.addEventListener('pointercancel', () => end(false));
  root.addEventListener('touchmove', (e) => { if (s && s.on) e.preventDefault(); }, { passive: false });
  root.addEventListener('click', (e) => { if (skip) { e.stopImmediatePropagation(); e.preventDefault(); skip = false; } }, true);
}
sortable($('#list'), '.it', 'y', { done(L, ok) { const n = L.map((e) => byKey(e.dataset.id)); if (ok && n.some((x, i) => x !== items[i])) { H(); items = n; saveItems(); } rList(); } });

// ---- nơi thả Media ----
const inside = (e, x, y) => { const r = e.getBoundingClientRect(); return x >= r.left && x <= r.right && y >= r.top && y <= r.bottom; };
const dropList = { root: $('#list'), at: 0, on: null,
  leave() { $$('#list .ins,#list .into').forEach((e) => e.classList.remove('ins', 'aft', 'into')); $('#sch').classList.remove('dropz'); this.on = null; },
  // thả lên bất kỳ chỗ nào của một mục: hỏi thêm vào Schedule hay làm nền (như desktop). Vạch ở mép trên/dưới cho biết chỗ sẽ chèn nếu chọn thêm.
  move(x, y) {
    this.leave(); const R = this.root, z = R.getBoundingClientRect(); if (y - z.top < 30) R.scrollTop -= 7; else if (z.bottom - y < 30) R.scrollTop += 7; const L = [...R.querySelectorAll('.it')]; this.at = L.length;
    for (let i = 0; i < L.length; i++) { const r = L[i].getBoundingClientRect(); if (y > r.bottom + 2) continue; const f = (y - r.top) / r.height; this.on = byKey(L[i].dataset.id); this.at = f < 0.5 ? i : i + 1; L[i].classList.add('into', 'ins'); L[i].classList.toggle('aft', f >= 0.5); return; }
    if (L.length) L[L.length - 1].classList.add('ins', 'aft'); else $('#sch').classList.add('dropz');
  } };
const dropPane = (id) => ({ root: $(id), leave() { this.root.classList.remove('dropz'); }, move() { this.root.classList.add('dropz'); } }), dropPrev = dropPane('#prev'), dropLive = dropPane('#live');
function setItemBg(it, name) {
  if (!it || !isText(it) && !audioOnly(it)) return;
  const { background, ...st } = it.style || {}; replaceItem(it.scheduleId, { ...it, ...(it.style ? { style: st } : {}), background: name ? { mediaName: name, mediaType: kindOf(name) } : null });
  // nhớ nền cho lần sau thêm bài này từ thư viện (giống bản desktop)
  const i = it.type === 'song' && it.id != null ? SONGS.findIndex((s) => same(s.id, it.id)) : -1; if (i >= 0) { const { background: b2, ...s2 } = SONGS[i].style || {}; SONGS[i] = { ...SONGS[i], ...(SONGS[i].style ? { style: s2 } : {}), background: null, lastBackground: name ? { mediaName: name, mediaType: kindOf(name) } : null }; saveSongs(); }
}
function setGlobalBg(name) { opt.bg = name; saveOpt(); if (live && !onTvPlayer(live.it)) pushContent(); all(); }
function addToSet(it, name) { if (it.files.length >= ScheduleMedia.MAX_FILES) return; replaceItem(it.scheduleId, { ...it, files: [...it.files, name] }); toast('Đã thêm vào bộ ảnh'); }
sortable($('#strip'), '.md', 'x', {
  over(x, y) { if (inside($('#media'), x, y)) return null; if (inside($('#sch'), x, y)) return dropList; if (mtab === 'ytb') return null; if (inside($('#prev'), x, y)) return dropPrev; if (inside($('#live'), x, y)) return dropLive; return null; },
  drop(el, to, x, y) {
    if (el.dataset.y) { rMedia(); insertItems([ytItem(el.dataset.y)], to.at); toast('Đã thêm vào Schedule', 'Hoàn tác', undo); return; }
    const name = MEDIA[el.dataset.i]; rMedia();
    if (to === dropList) {
      const it = to.pick, at = to.at, add = () => { insertItems([mkMedia(name)], at); toast('Đã thêm vào Schedule', 'Hoàn tác', undo); };
      const own = it && (isText(it) || audioOnly(it) ? ['Đặt làm nền mục này', () => { setItemBg(it, name); toast('Đã đổi nền của mục', 'Hoàn tác', undo); }] : it.type === 'image' && kindOf(name) === 'image' ? ['Thêm vào bộ ảnh', () => addToSet(it, name)] : null);
      if (own) menu(it.title, [['Thêm vào Schedule', add], own], { x, y }); else add(); return;
    }
    // nền chỉ gắn vào đúng một mục; nền chung cho mọi bài chỉ đặt từ menu của Media
    if (to === dropLive) return bgToLive(name);
    const it = cur(); if (!it) toast('Chưa chọn mục nào');
    else if (isText(it) || audioOnly(it)) { setItemBg(it, name); toast('Đã đổi nền của mục', 'Hoàn tác', undo); }
    else if (it.type === 'image' && kindOf(name) === 'image') addToSet(it, name);
    else toast('Ảnh và video không dùng nền');
  },
  done(L, ok) { if (ok && mtab === 'media') { const o = L.map((e) => MEDIA[e.dataset.i]); if (o.some((m, i) => m !== MEDIA[i])) { MEDIA = o; opt.mediaOrder = o; saveOpt(); } } rMedia(); }
});

/* ---------- kích thước khung ---------- */
const saveLay = () => local.set('pfc.lay', lay);
function applyLay() {
  const A = $('#app'), s = A.style; s.setProperty('--c1', lay.a + 'fr'); s.setProperty('--c2', lay.b + 'fr'); s.setProperty('--c3', lay.c + 'fr'); s.setProperty('--sc', lay.sc); A.classList.toggle('nomedia', !lay.media);
  const h = A.clientHeight, mh = Math.max(120, Math.min(h - 190, lay.m ? lay.m * h : Math.min(236, h * 0.33))); s.setProperty('--mh', mh + 'px'); $('#strip').style.setProperty('--th', Math.floor((mh - 36 - 2 - 18) / 2) + 'px'); arrows();
}
const setCols = (n) => { lay.sc = n; saveLay(); applyLay(); }, setMediaPane = (v) => { lay.media = v; saveLay(); applyLay(); }, resetLay = () => { lay = { ...LAY0 }; saveLay(); applyLay(); };
['s1', 's2', 's3'].forEach((id) => {
  const e = $('#' + id); let g = null; const w = (q) => $(q).getBoundingClientRect().width;
  e.onpointerdown = (v) => { e.setPointerCapture(v.pointerId); e.classList.add('act'); g = { x: v.clientX, y: v.clientY, w: [w('#sch'), w('#prev'), w('#live')], m: $('#media').getBoundingClientRect().height }; v.preventDefault(); };
  e.onpointermove = (v) => {
    if (!g) return; if (id === 's3') { const h = $('#app').clientHeight; lay.m = clamp(g.m - (v.clientY - g.y), 120, h - 190) / h; }
    else { const a = g.w.slice(), k = id === 's1' ? 0 : 1, lo = k ? 250 : 150; let d = v.clientX - g.x; d = Math.max(lo - a[k], Math.min(a[k + 1] - 250, d)); a[k] += d; a[k + 1] -= d; const t = a[0] + a[1] + a[2]; [lay.a, lay.b, lay.c] = a.map((x) => x / t * 100); } applyLay();
  };
  e.onpointerup = e.onpointercancel = () => { if (g) { g = null; e.classList.remove('act'); saveLay(); } };
  e.ondblclick = () => { if (id === 's3') lay.m = 0; else { lay.a = 25; lay.b = 37; lay.c = 38; } saveLay(); applyLay(); };
});
addEventListener('resize', applyLay);
