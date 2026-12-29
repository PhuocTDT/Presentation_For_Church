/* YouTube: thêm link vào Schedule, tải video về máy (Java chạy yt-dlp, xem YtDownload.java) và tab YTB trong khung Media. Video đã tải thì chiếu bằng file trong máy, không cần mạng. */
'use strict';
// iPhone, iPad không cho app chạy công cụ tải: chỉ còn thêm link
const ytCan = !window.PFC_IOS;
let mtab = 'media', ytb = { items: [], job: null };
const ytSaved = (id) => ytb.items.find((x) => x.id === id), ytUrl = (id) => '/yt/' + id + '.mp4';
const ytLocal = (it) => (it.type === 'youtube' && ytSaved(it.ytId) ? ytUrl(it.ytId) : '');
const ytItem = (id) => cleanItem({ type: 'youtube', ytId: id, title: (ytSaved(id) || {}).title || 'YouTube ' + id });
const ytWork = (j) => ({ tool: 'Đang chuẩn bị…', video: `Đang tải ${j.percent}%`, join: 'Đang ghép hình và tiếng…' })[j.stage] || 'Đang tải…';
const mNote = () => { $('#m-note').textContent = mediaBusy || (ytb.job && mtab === 'media' ? 'YouTube: ' + T(ytWork(ytb.job)) : ''); };

function rYtb(s) {
  const j = ytb.job; s.classList.toggle('none', !j && !ytb.items.length);
  s.innerHTML = (j ? `<button class="md yj" data-y="${esc(j.id)}"><b data-no-i18n>${esc(j.title)}</b><em>${ytWork(j)}</em><u><i style="width:${j.percent}%"></i></u></button>` : '')
    + ytb.items.map((x) => `<button class="md" data-y="${esc(x.id)}"><img src="/ytthumb/${esc(x.id)}" alt="" loading="lazy" draggable="false"><span data-no-i18n>${esc(x.title)}</span><i data-no-i18n>${mb(x.size)}</i></button>`).join('')
    || empty('Chưa có video nào. Bấm nút YouTube ở trên, dán link rồi chọn Tải về máy.');
}
function setMtab(t) { mtab = t; $$('#mtab button').forEach((b) => b.setAttribute('aria-pressed', b.dataset.mt === t)); $('#m-add').hidden = t === 'ytb'; $('#strip').scrollLeft = 0; rMedia(); }
$('#mtab').onclick = (e) => { const b = e.target.closest('button'); if (b) setMtab(b.dataset.mt); };
function ytMenu(id, b) {
  if (ytb.job && ytb.job.id === id) { menu(ytb.job.title, [['Dừng tải', ytStop, 'del']], b); return; }
  const x = ytSaved(id); if (!x) return;
  menu(x.title, [['Thêm vào Schedule', () => { insertItems([ytItem(id)]); $('#list').scrollTop = 1e6; toast('Đã thêm vào Schedule', 'Hoàn tác', undo); }],
    ['Xóa khỏi máy', () => {
      if (live && live.it.ytId === id) { toast('File này đang chiếu. Dừng trước khi xóa.'); return; }
      ask('Xóa video đã tải?', 'Mục trong Schedule vẫn còn, khi chiếu sẽ phát từ YouTube và cần có mạng.', 'Xóa', () => host('ytb.remove', { id }));
    }, 'del']], b);
}
// Dưới khung xem thử: nút tải, tiến độ, hoặc báo đã có trên máy
function ytSaveRow(it) { const d = document.createElement('div'); d.className = 'ln yts'; d.dataset.id = it.ytId; d.dataset.title = it.title; if (ytCan) rYtSave(d); else d.hidden = true; return d; }
function rYtSave(d) {
  const id = d.dataset.id, j = ytb.job, mine = j && j.id === id;
  d.innerHTML = ytSaved(id) ? '<small>Đã tải về máy, chiếu không cần mạng.</small>' : `<button class="btn ghost" ${j && !mine ? 'disabled' : ''}>${mine ? 'Dừng tải' : 'Tải về máy'}</button>${j ? `<small>${mine ? ytWork(j) : 'Đang tải video khác'}</small>` : ''}`;
  const b = d.querySelector('button'); if (b) b.onclick = mine ? ytStop : () => ytGet(id, d.dataset.title);
}
const ytStop = () => host('ytb.stop');
function ytGet(id, title) {
  if (ytSaved(id)) { toast('Video này đã có trên máy'); return; } if (ytb.job) { toast('Đang tải video khác, đợi xong rồi thử lại.'); return; }
  const go = () => host('ytb.get', { id, title }); if (local.get('pfc.ytok')) { go(); return; }
  ask('Tải video YouTube về máy?', 'Chỉ tải video bạn được phép sử dụng: Điều khoản YouTube cấm tải khi chưa được phép. Nên dùng Wi-Fi, giữ app mở tới khi tải xong.', 'Tải', () => { local.set('pfc.ytok', 1); go(); }, 'pri');
}
hostOn.ytb = (m) => {
  const had = ytb.items.map((x) => x.id).join(), was = ytb.job;
  ytb = { items: (m.items || []).filter((x) => YT.isValidId(x.id)), job: m.job || null };
  if (m.state === 'done') toast('Đã tải xong video, chiếu không cần mạng'); else if (m.state === 'stopped') toast('Đã dừng tải'); else if (m.state === 'error') report('Không tải được video', [], [String(m.error || '')]);
  if (!booted) return;
  if (mtab === 'ytb') rMedia(); else mNote();
  if (had !== ytb.items.map((x) => x.id).join()) rPrev(); if (was || ytb.job) $$('.yts').forEach(rYtSave);
};

/* ---------- thêm link ---------- */
$('#yt').onclick = () => {
  const id = () => { const v = YT.parseYouTubeId($('#f1').value); if (!v) toast('Link YouTube chưa đúng'); return v; };
  const p = form(`<h3>Thêm video YouTube</h3><label>Link YouTube<input id="f1" type="text" inputmode="url" autocomplete="off" placeholder="https://youtu.be/…"></label><p>Dán link từ YouTube. ${ytCan ? 'Thêm vào Schedule thì khi chiếu cần có mạng; tải về máy thì chiếu không cần mạng.' : 'Khi chiếu cần có mạng.'}</p>`, () => { const v = id(); if (v) addYt(v); return !!v; }, 'Thêm vào Schedule');
  p.classList.add('ytp'); if (!ytCan) return; const b = document.createElement('button'); b.className = 'btn ghost'; b.id = 'yt-dl'; b.textContent = 'Tải về máy'; p.querySelector('.bt .pri').before(b);
  b.onclick = async () => { const v = id(); if (!v) return; shut(); setMtab('ytb'); ytGet(v, await ytTitle(v) || 'YouTube ' + v); };
};
async function ytTitle(id) {
  const r = await net('https://www.youtube.com/oembed?format=json&url=' + encodeURIComponent(YT.watchUrl(id))).catch(() => null); if (!r) return '';
  if ([401, 403, 404].includes(r.status)) { toast('Video này riêng tư, không tồn tại hoặc không cho phát ngoài YouTube.'); return ''; }
  try { return String(JSON.parse(r.body).title || '').replace(/[\u0000-\u001f]/g, ' ').trim().slice(0, 200); } catch (e) { return ''; }
}
async function addYt(id) {
  const it = ytItem(id); insertItems([it]); $('#list').scrollTop = 1e6; toast('Đã thêm vào Schedule', 'Hoàn tác', undo); if (ytSaved(id)) return;
  const t = await ytTitle(id), now = byKey(it.scheduleId); if (!t || !now) return;
  items = items.map((x) => (x === now ? { ...x, title: t } : x)); if (live && live.it === now) live.it = byKey(it.scheduleId); saveItems(); rList(); rPrev();
}
setMtab('media'); $('#mtab').hidden = !ytCan;
