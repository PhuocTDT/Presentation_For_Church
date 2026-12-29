/* Pop-up Thêm vào Schedule: tìm bài hát trong thư viện, tra Kinh Thánh. */
'use strict';
let added = {}, tab = 'song', open = null, rows = [];
let NUMS = new Map();   // số thứ tự bài theo tên, giống bản desktop
const reIndex = () => { NUMS = Search.getSongNumberMap(SONGS); IDX = SONGS.map((s) => ({ s, n: NUMS.get(Search.key(s)) || '' })).sort((a, b) => a.n - b.n); };
/* ---------- Kinh Thánh: BIBLES = [{id,name}], BIB = [[tên sách, [[câu…]…]]…] của bản đang chọn ---------- */
let BIBLES = [], BIB = [], BNAME = [], BT = null, bver = null, bk = 0, ch = 0, bibleBusy = false;
const bkey = (x) => x.replace(/[-\s]+/g, ' ').trim();
const btext = () => { if (!BT) { BT = []; BIB.forEach((b, i) => b[1].forEach((c, j) => c.forEach((t, k) => { if (t) BT.push([i, j, k, norm(t)]); }))); } return BT; };
async function useBible(id) {
  const v = BIBLES.find((b) => b.id === id) || BIBLES[0]; bver = v ? v.id : null; BIB = []; BNAME = []; BT = null; if (!v) { rRes(); return; }
  bibleBusy = true; rRes(); const b = await Store.load('bible-' + v.id, []); if (bver !== v.id) return; bibleBusy = false;
  BIB = Array.isArray(b) ? b : []; BNAME = BIB.map((x) => bkey(norm(x[0]))); bk = clamp(bk, 0, Math.max(0, BIB.length - 1)); if (!BIB[bk] || !BIB[bk][1][ch]) ch = 0; if (tab === 'bible') rRes(); setTimeout(btext, 800);
}
const mkBible = (b, c, a, z) => () => cleanItem({ type: 'bible', title: `${BIB[b][0]} ${c + 1}` + (a === 1 && z === BIB[b][1][c].length ? '' : `:${a}${z > a ? '-' + z : ''}`), lyrics: BIB[b][1][c].slice(a - 1, z).map((t, i) => (t ? `${a + i} ${t}` : '')).filter(Boolean).join('\n\n') });
function findBible(q) {
  if (!BIB.length) return [];
  const V = (b, c, i) => ({ k: `b${b}.${c}.${i}`, t: `${BIB[b][0]} ${c + 1}:${i + 1}`, s: BIB[b][1][c][i], v: 1, mk: mkBible(b, c, i + 1, i + 1) }), chap = (b, c) => { const L = BIB[b][1][c]; return [{ k: `b${b}.${c}`, t: `${BIB[b][0]} ${c + 1}`, s: `Cả đoạn, ${L.filter(Boolean).length} câu`, ui: 1, mk: mkBible(b, c, 1, L.length) }, ...L.map((t, i) => t && V(b, c, i)).filter(Boolean)]; };
  const pick = (b, c, a, z) => { const n = BIB[b][1][c].length; a = +a; z = Math.min(n, +(z || a)); if (!a || a > n) return []; const o = []; if (z > a) o.push({ k: `b${b}.${c}.${a}-${z}`, t: `${BIB[b][0]} ${c + 1}:${a}-${z}`, s: `${z - a + 1} câu, mỗi câu một slide`, ui: 1, mk: mkBible(b, c, a, z) }); for (let i = a; i <= Math.max(a, z); i++) if (BIB[b][1][c][i - 1]) o.push(V(b, c, i - 1)); return o; };
  if (!q) return BIB[bk][1][ch] ? chap(bk, ch) : [];
  let m = /^(\d+)(?:\s*-\s*(\d+))?$/.exec(q); if (m) return pick(bk, ch, m[1], m[2]);
  m = /^(.*?\D)\s*(\d+)(?:\s*[: ]\s*(\d+)(?:\s*-\s*(\d+))?)?$/.exec(q);
  if (m) { const n = bkey(m[1]); let b = BNAME.indexOf(n); if (b < 0) b = BNAME.findIndex((x) => x.startsWith(n)); if (b >= 0 && BIB[b][1][m[2] - 1]) { bk = b; ch = m[2] - 1; return m[3] ? pick(b, ch, m[3], m[4]) : chap(b, ch); } }
  const o = []; BNAME.forEach((n, b) => { if (n.startsWith(bkey(q))) o.push({ k: 'go' + b, t: BIB[b][0], s: BIB[b][1].length + ' đoạn, chạm để mở', ui: 1, go: b }); });
  const L = btext(); for (let i = 0; i < L.length && o.length < 100; i++) if (L[i][3].includes(q)) o.push(V(L[i][0], L[i][1], L[i][2]));
  // không có câu nào khớp: thử cách gọi khác (jesus, giêsu → Giê-xu), bỏ qua dấu cách
  if (!o.length && q.length > 2) { const N = Search.getSearchVariants(q).map((x) => x.replace(/ /g, '')); for (let i = 0; i < L.length && o.length < 100; i++) { const t = L[i][4] || (L[i][4] = L[i][3].replace(/[^a-z0-9]/g, '')); if (N.some((n) => t.includes(n))) o.push(V(L[i][0], L[i][1], L[i][2])); } }
  return o;
}
/* ---------- kết quả ---------- */
// tô chữ khớp trên nguyên văn có dấu; nếu bỏ dấu làm lệch số ký tự thì thôi không tô
function hit(t, q) { t = String(t || ''); if (!q) return esc(t); const w = [...t], n = w.map((c) => norm(c) || ' ').join(''), i = n.indexOf(q); return i < 0 || n.length !== w.length ? esc(t) : esc(w.slice(0, i).join('')) + '<mark>' + esc(w.slice(i, i + q.length).join('')) + '</mark>' + esc(w.slice(i + q.length).join('')); }
function find() {
  const q = norm($('#q').value); if (tab === 'bible') return findBible(q);
  // cùng cách tìm với bản desktop: số bài, tên, rồi tới lời; hiểu cả Jesus/Giê-xu/Giêsu
  const raw = $('#q').value.trim(), L = q ? IDX.map((x) => ({ ...x, p: Search.getSearchScore(x.s, raw, { songNumber: x.n }) })).filter((x) => x.p > 0).sort((a, b) => b.p - a.p) : IDX;
  return L.map(({ s, n }) => { const ln = s.lyrics.split('\n').filter((l) => l.trim()), hitLn = q && Search.findSearchSnippet(s.lyrics, raw); return { k: 's' + s.id, song: s, n, t: s.title, h: hitLn && hitLn.highlightedHtml, s: hitLn ? hitLn.text : ln.find((l) => !Slides.stripLabel(l).label || Slides.stripLabel(l).content) || ln[0] || '', full: s.lyrics, mk: () => mkSong(s) }; });
}
let shownN = 60;
function markTitle(t) { const q = $('#q').value.trim(), h = q && Search.matchesSearchText(t, q) && Search.findHighlightRange(t, q); return h ? esc(t.slice(0, h.start)) + '<mark>' + esc(t.slice(h.start, h.end)) + '</mark>' + esc(t.slice(h.end)) : esc(t); }
const rowHtml = (r, i, q) => `<div class="r${r.v ? ' v' : ''}" data-i="${i}"><button class="m"><b data-no-i18n>${r.song ? r.n + ' - ' + markTitle(r.t) : hit(r.t, q)}</b><small${r.ui ? '' : ' data-no-i18n'}>${r.h || (r.ui || r.song ? esc(r.s) : hit(r.s, q))}</small></button>${r.mk ? `<button class="plus${added[r.k] ? ' ok' : ''}" aria-label="Thêm vào Schedule"><i>${added[r.k] ? (added[r.k] > 1 ? added[r.k] : IC.ok) : IC.plus}</i></button>` : ''}</div>${open === r.k && r.song ? `<div class="full"><div class="ac"><button class="btn ghost" data-a="edit">Sửa</button><button class="btn ghost" data-a="copy">Nhân đôi</button><button class="btn ghost dgr" data-a="del">Xóa khỏi thư viện</button></div><div data-no-i18n>${esc(r.full)}</div></div>` : ''}`;
function rRes(keep) {
  if (!$('#add').classList.contains('open')) return;
  const raw = $('#q').value, q = norm(raw), R = $('#res'), y = R.scrollTop; if (!keep) shownN = 60; rows = find(); $('#qx').style.visibility = raw ? '' : 'hidden';
  const none = tab === 'song' && !SONGS.length ? '<div class="empty"><span>Thư viện chưa có bài hát.</span><div class="ac"><button class="btn pri" data-a="new">Tạo bài mới</button><button class="btn ghost" data-a="imp">Nhập từ file</button></div></div>'
    : tab === 'bible' && !BIBLES.length ? '<div class="empty"><span>Chưa có bản Kinh Thánh nào. Nhập file XML định dạng Zefania.</span><div class="ac"><button class="btn pri" data-a="bib">Nhập Kinh Thánh</button></div></div>'
      : tab === 'bible' && bibleBusy ? empty('Đang mở Kinh Thánh…') : `<div class="empty"><span>Không tìm thấy</span><b data-no-i18n>${esc(raw)}</b></div>`;
  R.innerHTML = rows.length ? rows.slice(0, shownN).map((r, i) => rowHtml(r, i, q)).join('') : none; R.scrollTop = keep ? y : 0;
  const n = Object.values(added).reduce((a, b) => a + b, 0); $('#cnt').textContent = n ? `Đã thêm ${n} mục` : ''; $$('#add [role=tab]').forEach((b) => b.setAttribute('aria-selected', b.dataset.t === tab)); $('#q').placeholder = tab === 'song' ? 'Tìm tựa đề hoặc lời bài hát' : '16-18, Rô-ma 8:28, cụm từ…';
  $('.frow').classList.toggle('bib', tab === 'bible' && BIB.length > 0); $('#d-ver').hidden = tab !== 'bible' || BIBLES.length < 2; $('#new-song').hidden = tab !== 'song';
  if (BIB.length) { $('#d-bk').innerHTML = `<span data-no-i18n>${esc(BIB[bk][0])}</span>${IC.down}`; $('#d-ch').innerHTML = `<span>Đoạn ${ch + 1}</span>${IC.down}`; }
  const v = BIBLES.find((b) => b.id === bver); $('#d-ver').innerHTML = `<span data-no-i18n>${esc(v ? v.name : '')}</span>${IC.down}`;
}
$('#res').onscroll = () => { const R = $('#res'); if (shownN < rows.length && R.scrollTop + R.clientHeight > R.scrollHeight - 300) { const a = shownN, q = norm($('#q').value); shownN += 60; R.insertAdjacentHTML('beforeend', rows.slice(a, shownN).map((r, i) => rowHtml(r, a + i, q)).join('')); } };
$('#d-ver').onclick = () => after(() => drop($('#d-ver'), BIBLES.map((b) => b.name), BIBLES.findIndex((b) => b.id === bver), { w: 260 }, (i) => { useBible(BIBLES[i].id); }));
$('#d-bk').onclick = () => after(() => drop($('#d-bk'), BIB.map((b) => b[0]), bk, {}, (i) => { bk = i; ch = 0; $('#q').value = ''; rRes(); }));
$('#d-ch').onclick = () => after(() => drop($('#d-ch'), BIB[bk][1].map((_, i) => i + 1), ch, { grid: true }, (i) => { ch = i; $('#q').value = ''; rRes(); }));
function openAdd(t) { added = {}; open = null; if (t) tab = t; $('#q').value = ''; $('#add').classList.add('open'); rRes(); if (tab === 'bible' && !BIB.length && BIBLES.length) useBible(bver); }
function closeAdd() { if (!$('#add').classList.contains('open')) return false; KbdGuard.close(); $('#add').classList.remove('open'); return true; }
$('#b-add').onclick = () => openAdd();
$('#add').onclick = (e) => {
  if (e.target.id === 'add' || e.target.closest('[data-x]')) { closeAdd(); return; }
  const t = e.target.closest('[role=tab]'); if (t) { tab = t.dataset.t; open = null; $('#q').value = ''; rRes(); if (tab === 'bible' && !BIB.length) useBible(bver); return; }
  const a = e.target.closest('[data-a]'), full = e.target.closest('.full'), r = full ? rows[full.previousElementSibling.dataset.i] : null;
  if (a) return ({ edit: () => editSong(r.song), copy: () => { const s = { ...r.song, id: Date.now(), title: (r.song.title + ' (2)').slice(0, 300) }; SONGS = [s, ...SONGS]; reIndex(); saveSongs(); rRes(true); }, del: () => delSong(r.song), new: () => editSong(null), imp: importSongs, bib: importBible })[a.dataset.a]();
  const d = e.target.closest('.r'); if (!d) return; const w = rows[d.dataset.i];
  if (e.target.closest('.plus') && w.mk) add1(w); else if (w.go != null) { bk = w.go; ch = 0; $('#q').value = ''; rRes(); } else if (w.song) {
    const now = e.timeStamp, two = rtap && rtap.k === w.k && now - rtap.at < 400; rtap = two ? null : { k: w.k, at: now };   // chạm đúp một bài: thêm vào Schedule (như bản desktop)
    if (two) { open = null; add1(w); } else { open = open === w.k ? null : w.k; rRes(true); }
  }
};
let rtap = null;
function add1(w) { insertItems([w.mk()]); $('#list').scrollTop = 1e6; added[w.k] = (added[w.k] || 0) + 1; rRes(true); }
function delSong(s) { ask('Xóa khỏi thư viện?', 'Bài này sẽ bị xóa khỏi thư viện trên máy. Các mục đang có trong Schedule vẫn giữ nguyên.', 'Xóa', () => { const old = SONGS; SONGS = SONGS.filter((x) => x !== s); reIndex(); saveSongs(); open = null; rRes(true); toast('Đã xóa', 'Hoàn tác', () => { SONGS = old; reIndex(); saveSongs(); rRes(true); }); }); }
$('#new-song').onclick = () => editSong(null);
let qFresh = false; $('#q').onfocus = (e) => { qFresh = true; e.target.select(); }; $('#q').onclick = (e) => { if (qFresh) e.target.select(); qFresh = false; };
$('#q').oninput = () => { open = null; rRes(); }; $('#q').onkeydown = (e) => { if (e.key === 'Enter') e.target.blur(); }; $('#qx').onclick = () => { $('#q').value = ''; rRes(); $('#q').focus(); };
