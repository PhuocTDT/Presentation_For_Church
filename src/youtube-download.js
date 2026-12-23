// Tải video YouTube về máy bằng yt-dlp + ffmpeg (chạy trong main). Không phụ thuộc Electron để test được bằng node.
// Công cụ không đóng gói theo app: tải MỘT lần từ bản phát hành chính thức (GitHub, nodejs.org), đối chiếu SHA-256 rồi
// mới chạy. yt-dlp cần trình chạy JavaScript: phải là Node.js riêng — bản đóng gói tắt fuse `runAsNode` nên file .exe
// của app không làm thay được.
// Video lưu trong <thư mục media>/youtube/<id>.mp4, tên hiển thị ghi ở index.json cạnh đó.
'use strict';

const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const { spawn } = require('child_process');
const YouTubeUtil = require('./youtube-util');

const YTDLP_BASE = 'https://github.com/yt-dlp/yt-dlp/releases/latest/download/';
const FFMPEG_BASE = 'https://github.com/yt-dlp/FFmpeg-Builds/releases/latest/download/';
const NODE_BASE = 'https://nodejs.org/dist/latest-v24.x/';
// Windows có sẵn node.exe; macOS/Linux chỉ có gói .tar.gz (tên kèm số phiên bản nên chọn theo mẫu).
function nodeAsset(platform, arch = process.arch) {
  const cpu = arch === 'arm64' ? 'arm64' : 'x64';
  if (platform === 'win32') return `win-${cpu}/node.exe`;
  return new RegExp(`^node-v[\\d.]+-${platform === 'darwin' ? 'darwin' : 'linux'}-${cpu}\\.tar\\.gz$`);
}
const SOURCES = {
  win32: { ytdlp: 'yt-dlp.exe', ffmpeg: 'ffmpeg-master-latest-win64-gpl.zip' },
  linux: { ytdlp: 'yt-dlp_linux', ffmpeg: 'ffmpeg-master-latest-linux64-gpl.tar.xz' },
  darwin: { ytdlp: 'yt-dlp_macos', ffmpeg: null }   // không có bản ffmpeg kèm checksum cho macOS → tải một file mp4 có sẵn
};

function toolPaths(toolsDir, platform = process.platform) {
  const exe = platform === 'win32' ? '.exe' : '';
  return {
    ytdlp: path.join(toolsDir, 'yt-dlp' + exe),
    ffmpeg: path.join(toolsDir, 'ffmpeg' + exe),
    ffprobe: path.join(toolsDir, 'ffprobe' + exe),
    node: path.join(toolsDir, 'node' + exe)
  };
}

function toolsReady(toolsDir, platform = process.platform) {
  const p = toolPaths(toolsDir, platform);
  const needFfmpeg = !!(SOURCES[platform] && SOURCES[platform].ffmpeg);
  return !!SOURCES[platform] && fs.existsSync(p.ytdlp) && fs.existsSync(p.node) && (!needFfmpeg || (fs.existsSync(p.ffmpeg) && fs.existsSync(p.ffprobe)));
}

// `asset` là tên chính xác hoặc RegExp; trả { name, sum } hoặc null.
function findChecksum(text, asset) {
  for (const line of String(text).split(/\r?\n/)) {
    const m = line.match(/^([0-9a-fA-F]{64})[ \t]+\*?(\S+)$/);
    if (m && (asset instanceof RegExp ? asset.test(m[2]) : m[2] === asset)) return { name: m[2], sum: m[1].toLowerCase() };
  }
  return null;
}
function parseChecksum(text, asset) {
  const found = findChecksum(text, asset);
  return found ? found.sum : null;
}

// Tải 1 file phát hành về `dest`, chỉ giữ lại nếu SHA-256 khớp file checksum cùng bản phát hành.
async function downloadVerified({ base, sumsName, asset, dest, fetchImpl, onProgress, signal }) {
  const sums = await fetchImpl(base + sumsName, { signal });
  if (!sums.ok) throw new Error('Không tải được danh sách kiểm tra (HTTP ' + sums.status + ')');
  const found = findChecksum(await sums.text(), asset);
  if (!found) throw new Error('Không thấy mã kiểm tra của ' + asset);
  const want = found.sum;
  asset = found.name;
  const res = await fetchImpl(base + asset, { signal });
  if (!res.ok || !res.body) throw new Error('Không tải được ' + asset + ' (HTTP ' + res.status + ')');
  const total = Number(res.headers.get('content-length')) || 0;
  const hash = crypto.createHash('sha256');
  const part = dest + '.part';
  const fd = fs.openSync(part, 'w');
  let done = 0;
  try {
    for await (const chunk of res.body) {
      const buf = Buffer.from(chunk);
      hash.update(buf);
      fs.writeSync(fd, buf);
      done += buf.length;
      if (total && onProgress) onProgress(Math.min(100, Math.floor(done * 100 / total)));
    }
  } finally { fs.closeSync(fd); }
  if (hash.digest('hex') !== want) {
    fs.rmSync(part, { force: true });
    throw new Error('File ' + asset + ' tải về không khớp mã kiểm tra, đã xoá.');
  }
  fs.renameSync(part, dest);
}

function findFile(dir, name) {
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) { const hit = findFile(full, name); if (hit) return hit; }
    else if (entry.isFile() && entry.name === name) return full;
  }
  return null;
}

// Giải nén bằng tar của hệ điều hành (Windows 10+ có sẵn bsdtar đọc được .zip).
function extract(archive, outDir) {
  const tar = process.platform === 'win32' ? path.join(process.env.SystemRoot || 'C:\\Windows', 'System32', 'tar.exe') : 'tar';
  return new Promise((resolve, reject) => {
    const child = spawn(tar, ['-xf', archive, '-C', outDir], { stdio: 'ignore', windowsHide: true });
    child.on('error', reject);
    child.on('close', (code) => (code === 0 ? resolve() : reject(new Error('Giải nén ffmpeg thất bại (mã ' + code + ')'))));
  });
}

async function installTools({ toolsDir, platform = process.platform, fetchImpl, onProgress = () => {}, signal }) {
  const src = SOURCES[platform];
  if (!src) throw new Error('Hệ điều hành này chưa được hỗ trợ tải video.');
  fs.mkdirSync(toolsDir, { recursive: true });
  const p = toolPaths(toolsDir, platform);
  await downloadVerified({ base: YTDLP_BASE, sumsName: 'SHA2-256SUMS', asset: src.ytdlp, dest: p.ytdlp, fetchImpl, signal, onProgress: (n) => onProgress('yt-dlp', n) });
  if (platform !== 'win32') fs.chmodSync(p.ytdlp, 0o755);
  if (!fs.existsSync(p.node)) await installNode({ toolsDir, platform, fetchImpl, onProgress, signal });
  if (!src.ffmpeg || (fs.existsSync(p.ffmpeg) && fs.existsSync(p.ffprobe))) return;   // ffmpeg, Node ít đổi: cập nhật chỉ cần yt-dlp
  const tmp = fs.mkdtempSync(path.join(toolsDir, 'ffmpeg-'));
  try {
    const archive = path.join(tmp, src.ffmpeg);
    await downloadVerified({ base: FFMPEG_BASE, sumsName: 'checksums.sha256', asset: src.ffmpeg, dest: archive, fetchImpl, signal, onProgress: (n) => onProgress('ffmpeg', n) });
    await extract(archive, tmp);
    for (const [key, dest] of [['ffmpeg', p.ffmpeg], ['ffprobe', p.ffprobe]]) {
      const found = findFile(tmp, path.basename(dest));
      if (!found) throw new Error('Gói tải về thiếu ' + key);
      fs.renameSync(found, dest);
      if (platform !== 'win32') fs.chmodSync(dest, 0o755);
    }
  } finally { fs.rmSync(tmp, { recursive: true, force: true }); }
}

async function installNode({ toolsDir, platform = process.platform, arch = process.arch, fetchImpl, onProgress = () => {}, signal }) {
  const dest = toolPaths(toolsDir, platform).node;
  const asset = nodeAsset(platform, arch);
  const fetchNode = (to) => downloadVerified({ base: NODE_BASE, sumsName: 'SHASUMS256.txt', asset, dest: to, fetchImpl, signal, onProgress: (n) => onProgress('node', n) });
  fs.mkdirSync(toolsDir, { recursive: true });
  if (platform === 'win32') return fetchNode(dest);
  const tmp = fs.mkdtempSync(path.join(toolsDir, 'node-'));
  try {
    const archive = path.join(tmp, 'node.tar.gz');
    await fetchNode(archive);
    await extract(archive, tmp);
    const found = findFile(tmp, 'node');
    if (!found) throw new Error('Gói tải về thiếu node');
    fs.renameSync(found, dest);
    fs.chmodSync(dest, 0o755);
  } finally { fs.rmSync(tmp, { recursive: true, force: true }); }
}

// Đối số yt-dlp. URL chỉ dựng từ ID đã kiểm; --ignore-config để file cấu hình của máy không chèn được lệnh.
function buildArgs({ id, outDir, ffmpegDir, jsRuntime }) {
  if (!YouTubeUtil.isValidId(id)) throw new Error('ID video không hợp lệ');
  const args = ['--ignore-config', '--no-playlist', '--no-mtime', '--newline', '--progress',
    '--progress-template', 'download:PFC %(progress._percent_str)s'];
  if (jsRuntime) args.push('--js-runtimes', 'node:' + jsRuntime);
  if (ffmpegDir) {
    args.push('--ffmpeg-location', ffmpegDir, '--merge-output-format', 'mp4',
      '-f', 'bv*[vcodec^=avc1][height<=1080]+ba[ext=m4a]/b[ext=mp4][height<=1080]/bv*[height<=1080]+ba/b');
  } else {
    args.push('-f', 'b[ext=mp4][height<=1080]/b[ext=mp4]');
  }
  args.push('-o', path.join(outDir.replace(/%/g, '%%'), '%(id)s.%(ext)s'), '--', YouTubeUtil.watchUrl(id));
  return args;
}

function parseProgress(line) {
  const m = String(line).match(/^PFC\s+([\d.]+)%/);
  return m ? Math.max(0, Math.min(100, Math.floor(Number(m[1])))) : null;
}

// Chạy yt-dlp. Trả { promise, cancel }. cancel() tắt cả cây tiến trình (yt-dlp gọi ffmpeg và trình JS).
function runDownload({ command, args, env, onProgress = () => {} }) {
  const posix = process.platform !== 'win32';
  const child = spawn(command, args, { env, stdio: ['ignore', 'pipe', 'pipe'], windowsHide: true, detached: posix });
  let cancelled = false;
  let errors = '';
  let rest = '';
  child.stdout.on('data', (d) => {
    const lines = (rest + d).split(/\r?\n/);
    rest = lines.pop();
    for (const line of lines) { const n = parseProgress(line); if (n !== null) onProgress(n); }
  });
  child.stderr.on('data', (d) => { errors = (errors + d).slice(-4000); });
  const promise = new Promise((resolve, reject) => {
    child.on('error', reject);
    child.on('close', (code) => {
      if (cancelled) return reject(Object.assign(new Error('Đã huỷ tải'), { cancelled: true }));
      if (code === 0) return resolve();
      const last = errors.split(/\r?\n/).filter((l) => /^ERROR/.test(l)).pop();
      reject(new Error(last ? last.replace(/^ERROR:\s*/, '').slice(0, 300) : 'yt-dlp dừng với mã ' + code));
    });
  });
  const cancel = () => {
    if (cancelled || child.exitCode !== null) return;
    cancelled = true;
    try {
      if (posix) process.kill(-child.pid, 'SIGKILL');
      else spawn('taskkill', ['/F', '/T', '/PID', String(child.pid)], { stdio: 'ignore', windowsHide: true });
    } catch (e) { /* đã thoát */ }
  };
  return { promise, cancel };
}

// ---- Danh sách đã tải ----
function readIndex(dir) {
  try {
    const data = JSON.parse(fs.readFileSync(path.join(dir, 'index.json'), 'utf8'));
    return data && typeof data === 'object' && !Array.isArray(data) ? data : {};
  } catch (e) { return {}; }
}

function cleanTitle(title) {
  return String(title || '').replace(/[\u0000-\u001f\u007f]/g, ' ').trim().slice(0, 200);
}

function saveTitle(dir, id, title) {
  if (!YouTubeUtil.isValidId(id)) return;
  const index = readIndex(dir);
  index[id] = { title: cleanTitle(title) };
  fs.mkdirSync(dir, { recursive: true });
  fs.writeFileSync(path.join(dir, 'index.json'), JSON.stringify(index, null, 2));
}

function downloadedFile(dir, id) {
  if (!YouTubeUtil.isValidId(id)) return null;
  const file = path.join(dir, id + '.mp4');
  try { return fs.statSync(file).isFile() && fs.statSync(file).size > 0 ? file : null; } catch (e) { return null; }
}

function listDownloads(dir) {
  let names = [];
  try { names = fs.readdirSync(dir); } catch (e) { return []; }
  const index = readIndex(dir);
  return names
    .map((name) => /^([A-Za-z0-9_-]{11})\.mp4$/.exec(name))
    .filter(Boolean)
    .map((m) => {
      const file = downloadedFile(dir, m[1]);
      if (!file) return null;
      const st = fs.statSync(file);
      const known = Object.prototype.hasOwnProperty.call(index, m[1]) ? index[m[1]] : null;
      return { id: m[1], title: cleanTitle(known && known.title) || 'YouTube ' + m[1], size: st.size, file, addedAt: st.mtimeMs };
    })
    .filter(Boolean)
    .sort((a, b) => b.addedAt - a.addedAt);
}

// Xoá video đã tải (kèm file tải dở cùng ID).
function removeDownload(dir, id) {
  if (!YouTubeUtil.isValidId(id)) return false;
  let names = [];
  try { names = fs.readdirSync(dir); } catch (e) { return false; }
  for (const name of names) {
    if (name.startsWith(id + '.')) fs.rmSync(path.join(dir, name), { force: true });
  }
  const index = readIndex(dir);
  delete index[id];
  fs.writeFileSync(path.join(dir, 'index.json'), JSON.stringify(index, null, 2));
  return true;
}

module.exports = {
  SOURCES, toolPaths, toolsReady, parseChecksum, downloadVerified, installTools, installNode, nodeAsset,
  buildArgs, parseProgress, runDownload, saveTitle, downloadedFile, listDownloads, removeDownload
};
