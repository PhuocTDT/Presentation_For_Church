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
for (const f of ['src/css/google-fonts.css', 'src/youtube-util.js', 'src/schedule-media.js',
  'src/editor/rich-model.js', 'src/editor/rich-render.js', 'src/editor/text-fit.js', 'src/editor/brush-shapes.js']) write(f, read(f));
write('slides.js', read('comm/setlist/slides.js'));
fs.cpSync(path.join(ROOT, 'fonts'), path.join(OUT, 'fonts'), { recursive: true });

// live.html: thêm cầu nối thay cho preload.js; ảnh/video nằm ở /media/ của app thay cho file: và app-media:
let live = read('live.html');
live = swap(live, '<link rel="stylesheet" href="src/css/google-fonts.css" />', '<link rel="stylesheet" href="src/css/google-fonts.css" />\n    <script src="host-live.js"></script>', 'live.html');
live = swap(live, '/^(file|app-media):/.test(media.url)', '/^\\/media\\/[^/]+$/.test(media.url)', 'live.html');
write('live.html', live);
write('src/local-player.js', swap(read('src/local-player.js'), "url.indexOf('file:') !== 0", "!/^\\/media\\/[^/]+$/.test(url)", 'local-player.js'));

// Trang phụ đề OBS: đường dẫn tương đối, vì trên máy tính bảng trang nằm dưới /<mã>/
write('obs/index.html', swap(swap(read('src/obs/lower.html'), 'href="/fonts.css"', 'href="fonts.css"', 'lower.html'), 'src="/lower.js"', 'src="lower.js"', 'lower.html'));
write('obs/lower.js', swap(read('src/obs/lower.js'), "EventSource('/events')", "EventSource('events')", 'lower.js'));
const { createObsServer } = require('../src/obs/server.js');
const obs = createObsServer({ rootDir: ROOT, port: 0 });
await obs.start();
const css = await (await fetch(obs.url + 'fonts.css')).text();
obs.stop();
write('obs/fonts.css', css.split("url('/fonts/").join("url('fonts/").split('url(/fonts/').join('url(fonts/').split('url("/fonts/').join('url("fonts/'));
console.log('www →', OUT);
