// Gom phần web của app Android vào mobile/android/app/src/main/assets/www (không commit thư mục đó).
// Màn chiếu dùng NGUYÊN live.html + src/ của desktop. Chỉ thay vài chỗ nối với Electron; chỗ thay không còn khớp thì dừng build.
//   node mobile/build-www.mjs [thư mục đích]
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(HERE, '..');
const require = createRequire(import.meta.url);
const OUT = path.resolve(process.argv[2] || path.join(HERE, 'android/app/src/main/assets/www'));

const read = (p) => fs.readFileSync(path.join(ROOT, p), 'utf8');
function write(p, data) { const f = path.join(OUT, p); fs.mkdirSync(path.dirname(f), { recursive: true }); fs.writeFileSync(f, data); }
function swap(text, from, to, where) {
  if (text.split(from).length !== 2) throw new Error(`${where}: không thấy đúng một chỗ "${from}"`);
  return text.replace(from, () => to);
}

fs.rmSync(OUT, { recursive: true, force: true });
fs.cpSync(path.join(HERE, 'www'), OUT, { recursive: true });
for (const f of ['src/css/google-fonts.css', 'src/youtube-util.js', 'src/schedule-media.js', 'src/app-config.js', 'src/bible-names.js',
  'src/i18n/i18n.js', 'src/i18n/en.js', 'src/i18n/vi.js', 'src/band-comm/vendor/qrcode-generator.js']) write(f, read(f));
fs.cpSync(path.join(ROOT, 'src/editor'), path.join(OUT, 'src/editor'), { recursive: true });
write('slides.js', read('comm/setlist/slides.js'));
fs.cpSync(path.join(ROOT, 'fonts'), path.join(OUT, 'fonts'), { recursive: true });
for (const f of ['songs.sample.txt', 'songs.sample.json', 'bible.sample.xml']) write('samples/' + f, read('templates/import/' + f));

// Tìm bài hát: nguyên bộ tìm của operator.js (tên gọi khác của Giê-xu, Giăng…, số bài, tô chữ khớp)
{
  const op = read('src/renderer/operator.js'), from = op.indexOf('const SEARCH_ALIAS_GROUPS = ['), to = op.indexOf('function formatSongListTitle');
  if (from < 0 || to < from) throw new Error('operator.js: không thấy phần tìm bài hát');
  write('search.js', `const Search = (function (escapeHtml) {\n'use strict';\nconst getLibraryItemKey = (s) => 'song:' + (s.id != null ? s.id : s.title);\n${op.slice(from, to)}\nreturn { key: getLibraryItemKey, getSongNumberMap, getSearchScore, findSearchSnippet, findHighlightRange, matchesSearchText, getSearchVariants };\n}(esc));\n`);
}

// Kênh Band: nguyên relay-client.js của desktop, chạy với fetch/WebSocket/require/process của band-net.js
write('relay-client.js', `const createRelayClient = (function ({ fetch, WebSocket, require, process }) {\nconst module = { exports: {} };\n${read('src/band-comm/relay-client.js')}\nreturn module.exports.createRelayClient;\n}(BandNet));\n`);

// live.html: thêm cầu nối thay cho preload.js; ảnh/video nằm ở /media/ của app thay cho file: và app-media:
let live = read('live.html');
live = swap(live, '<link rel="stylesheet" href="src/css/google-fonts.css" />', '<link rel="stylesheet" href="src/css/google-fonts.css" />\n    <script src="host-live.js"></script>', 'live.html');
live = swap(live, '/^(file|app-media):/.test(media.url)', '/^\\/media\\/[^/]+$/.test(media.url)', 'live.html');
write('live.html', live);

// Font: @font-face của CMG Sans lấy từ live.html; danh sách chọn font = ô font của trình sửa, bỏ font chỉ có trên Windows
const cmg = live.match(/@font-face \{ font-family: 'CMG Sans[^}]*\}/g) || [];
write('cmg-fonts.css', cmg.join('\n') + '\n');
const index = read('index.html'), shipped = new Set([...(cmg.join() + read('src/css/google-fonts.css')).matchAll(/font-family: '([^']+)'/g)].map((m) => m[1]));
const picker = index.slice(index.indexOf('id="font-family"'), index.indexOf('</select>', index.indexOf('id="font-family"')));
const fonts = [...picker.matchAll(/value="([^"]+)"/g)].map((m) => m[1]).filter((f) => shipped.has(f));
if (fonts.length < 20) throw new Error('index.html: chỉ đọc được ' + fonts.length + ' font');
write('fonts.js', `window.PFC_FONTS = ${JSON.stringify(fonts)};\n`);

// Trình sửa bài: nguyên index.html + operator.js của desktop, không khởi động phần còn lại của ứng dụng
let ed = index;
for (const m of ed.matchAll(/<link[^>]+href="(src\/[^"]+\.css)"/g)) write(m[1], read(m[1]));
ed = ed.replace(/<script src="src\/(renderer\/band|band-comm)[^"]*"[^>]*><\/script>/g, '');
for (const m of ed.matchAll(/<script src="(src\/[^"]+)"/g)) if (!fs.existsSync(path.join(OUT, m[1]))) write(m[1], read(m[1]));
ed = swap(ed, '<script src="src/app-config.js"></script>', '<script src="editor-pre.js"></script>\n    <script src="src/app-config.js"></script>', 'index.html');
ed = swap(ed, '<script src="src/i18n/vi.js"></script>', '<script src="src/i18n/vi.js"></script>\n    <script src="en.js"></script>', 'index.html');
ed = swap(ed, '</head>', '<link rel="stylesheet" href="editor.css" />\n</head>', 'index.html');
const end = ed.lastIndexOf('</body>');
write('editor.html', ed.slice(0, end) + '<script src="editor-post.js"></script>\n' + ed.slice(end));
write('src/renderer/operator.js', swap(read('src/renderer/operator.js'), "window.addEventListener('DOMContentLoaded'", "window.addEventListener('pfc-khong-khoi-dong'", 'operator.js'));
write('src/local-player.js', swap(read('src/local-player.js'), "url.indexOf('file:') !== 0", "!/^\\/(media|yt)\\/[^/]+$/.test(url)", 'local-player.js'));

// Trang phụ đề OBS: đường dẫn tương đối, vì trên máy tính bảng trang nằm dưới /<mã>/
write('obs/index.html', swap(swap(read('src/obs/lower.html'), 'href="/fonts.css"', 'href="fonts.css"', 'lower.html'), 'src="/lower.js"', 'src="lower.js"', 'lower.html'));
write('obs/lower.js', swap(read('src/obs/lower.js'), "EventSource('/events')", "EventSource('events')", 'lower.js'));
const { createObsServer } = require('../src/obs/server.js');
const obs = createObsServer({ rootDir: ROOT, port: 0 });
await obs.start();
const css = await (await fetch(obs.url + 'fonts.css')).text();
obs.stop();
write('obs/fonts.css', css.split("url('/fonts/").join("url('fonts/").split('url(/fonts/').join('url(fonts/').split('url("/fonts/').join('url("fonts/'));

// Nội dung kèm sẵn (chỉ khi PFC_CONTENT=1, build.gradle đặt): bài hát và Kinh Thánh của data/. Kinh Thánh được đọc sẵn thành đúng dạng kho /store/ dùng.
if (process.env.PFC_CONTENT === '1') {
  const src = read('mobile/www/files.js'), a = src.indexOf('const ENT = '), z = src.indexOf('const saveBibles');
  if (a < 0 || z < a) throw new Error('files.js: không thấy parseBible');
  const parseBible = new Function('window', src.slice(a, z) + '\nreturn parseBible;')({ BibleNames: require('../src/bible-names.js') });
  const bibles = [['btt1925', 'Truyền Thống 1925', 'Bible_Vietnamese_Version_1925.xml'], ['bdm', 'Bản Dịch Mới', 'Bản_Dịch_Mới.xml'], ['bpt', 'Bản Phổ Thông', 'Bản_Phổ_Thông.xml'], ['niv', 'English NIV', 'EnglishNIVBible.xml']];
  for (const [id, , f] of bibles) { const b = parseBible(read('data/' + f), f); if (!b || b.length < 60) throw new Error(f + ': không đọc được'); write(`seed/bible-${id}.json`, JSON.stringify(b)); }
  write('seed/songs.json', read('data/songs.json'));
  write('seed/index.json', JSON.stringify({ bibles: bibles.map(([id, name]) => ({ id, name })) }));
} else write('seed/index.json', 'null');
console.log('www →', OUT);
