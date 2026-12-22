const { app, BrowserWindow, Menu, ipcMain, dialog, protocol, net, screen, shell, session, safeStorage, nativeImage } = require('electron');
const path = require('path');
const fs = require('fs');
const os = require('os');
const { pathToFileURL, fileURLToPath } = require('url');
const { validateItem, migrateItem } = require('./src/schema');
const { createStore: createBandCommStore } = require('./src/band-comm/store');
const { createOperatorAuthStore } = require('./src/band-comm/operator-auth');
const { createRelayClient } = require('./src/band-comm/relay-client');
const { autoSyncPreviousVersionsLibrary, importLibraryFromCustomPath } = require('./src/library-sync');
let pendingLibrarySyncNotification = null;
// ── Renderer hardening (trust boundary: renderer = không tin cậy) ─────────────
// 1) Mọi ipcMain.handle chỉ nhận lệnh từ đúng 2 trang của app (index.html /
//    live.html nạp từ file://). Frame lạ (điều hướng/nhúng bất ngờ) bị từ chối.
const TRUSTED_RENDERER_PAGES = ['index.html', 'live.html'];
function normalizeFsPath(p) {
  const r = path.resolve(p);
  return process.platform === 'win32' ? r.toLowerCase() : r;
}
function isTrustedRendererUrl(rawUrl) {
  try {
    const u = new URL(String(rawUrl || ''));
    if (u.protocol !== 'file:') return false;
    const p = normalizeFsPath(fileURLToPath(u));
    return TRUSTED_RENDERER_PAGES.some(name => p === normalizeFsPath(path.join(__dirname, name)));
  } catch (e) { return false; }
}
function isTrustedSender(event) {
  const frame = event && event.senderFrame;
  return !!frame && isTrustedRendererUrl(frame.url);
}
const _ipcHandle = ipcMain.handle.bind(ipcMain);
ipcMain.handle = (channel, listener) => _ipcHandle(channel, (event, ...args) => {
  if (!isTrustedSender(event)) {
    console.warn('[security] IPC bị từ chối (sender không tin cậy):', channel, event && event.senderFrame && event.senderFrame.url);
    throw new Error('Untrusted IPC sender');
  }
  return listener(event, ...args);
});

// 2) Chặn điều hướng / cửa sổ mới / webview; link ngoài chỉ qua allowlist scheme.
function openExternalSafe(url) {
  if (typeof url === 'string' && /^(https:|mailto:)/i.test(url)) {
    shell.openExternal(url);
    return true;
  }
  return false;
}
app.on('web-contents-created', (_e, contents) => {
  contents.on('will-navigate', (e, url) => {
    if (!isTrustedRendererUrl(url)) e.preventDefault();
  });
  contents.setWindowOpenHandler(({ url }) => {
    openExternalSafe(url);
    return { action: 'deny' };
  });
  contents.on('will-attach-webview', (e) => e.preventDefault());
});

// 3b) Đường dẫn file do renderer gửi lên KHÔNG được tin: chỉ chấp nhận đường dẫn
//     mà chính main process đã thấy qua dialog (hoặc mở file từ OS).
const approvedSchedulePaths = new Set();
const approvedSongImportPaths = new Set();
const approvedMediaFolders = new Set(); // thư mục media: chỉ nhận từ dialog select-folder
function approvePath(set, p) { if (typeof p === 'string' && p) set.add(normalizeFsPath(p)); }
function isApprovedPath(set, p) { return typeof p === 'string' && !!p && set.has(normalizeFsPath(p)); }

// 3) Quyền của Chromium (camera, mic, thông báo, vị trí…): từ chối mặc định,
//    chỉ cho phép những gì app thật sự dùng (copy link vào clipboard, fullscreen).
const ALLOWED_PERMISSIONS = new Set(['clipboard-sanitized-write', 'fullscreen']);
function installPermissionPolicy() {
  const ses = session.defaultSession;
  ses.setPermissionRequestHandler((_wc, permission, callback) => callback(ALLOWED_PERMISSIONS.has(permission)));
  ses.setPermissionCheckHandler((_wc, permission) => ALLOWED_PERMISSIONS.has(permission));
  // YouTube từ chối nhúng khi không có Referer (trang file:// không gửi Referer → "Lỗi 153"). Chỉ gán Referer cho ĐÚNG
  // yêu cầu tới trình phát nhúng của YouTube; mọi host khác giữ nguyên (không đụng).
  ses.webRequest.onBeforeSendHeaders({ urls: [YouTubeUtil.EMBED_ORIGIN + '/*'] }, (details, callback) => {
    const headers = Object.assign({}, details.requestHeaders);
    headers['Referer'] = YT_EMBED_REFERER;
    callback({ requestHeaders: headers });
  });
}
const YouTubeUtil = require('./src/youtube-util');
const YtDownload = require('./src/youtube-download');
const ScheduleMedia = require('./src/schedule-media');
const { createPptController, MAX_SLIDES: PPT_MAX_SLIDES } = require('./src/ppt/ppt-controller');
let ytJob = null;   // video YouTube đang tải: { id, percent, stage, cancel }
const { chooseLiveDisplay, windowedLiveBounds, displayKey } = require('./src/live-display');
const { createObsServer } = require('./src/obs/server');
const YT_EMBED_REFERER = 'https://worship-official.link/';


// CPU Usage helper
let lastCpuUsage = { idle: 0, total: 0 };
function getCpuUsage() {
  const cpus = os.cpus();
  let idle = 0;
  let total = 0;
  cpus.forEach(core => {
    for (const type in core.times) {
      total += core.times[type];
    }
    idle += core.times.idle;
  });
  
  const diffIdle = idle - lastCpuUsage.idle;
  const diffTotal = total - lastCpuUsage.total;
  lastCpuUsage = { idle, total };
  
  if (diffTotal === 0) return 0;
  return Math.round(100 * (1 - diffIdle / diffTotal));
}

// 1. Storage Helpers
function safeWriteSync(filePath, data) {
  const tmpPath = filePath + '.tmp';
  try {
    fs.writeFileSync(tmpPath, JSON.stringify(data, null, 2), 'utf8');
    fs.renameSync(tmpPath, filePath);
    return true;
  } catch (e) {
    if (fs.existsSync(tmpPath)) fs.unlinkSync(tmpPath);
    return false;
  }
}

function saveAndBackupSync(filePath, data) {
  try {
    if (fs.existsSync(filePath)) {
      for (let i = 2; i >= 1; i--) {
        const old = `${filePath.replace('.json', '')}.backup.${i}.json`;
        const next = `${filePath.replace('.json', '')}.backup.${i + 1}.json`;
        if (fs.existsSync(old)) fs.renameSync(old, next);
      }
      fs.copyFileSync(filePath, `${filePath.replace('.json', '')}.backup.1.json`);
    }
  } catch (e) {
    console.error('Backup failed:', e);
  }
  return safeWriteSync(filePath, data);
}

// Phân biệt môi trường dev (chạy bằng electron . / npm start) và production (bản cài đặt .exe)
// để cho phép mở song song cả 2 bản mà không bị ProcessSingleton tranh chấp lockfile / userData.
if (!app.isPackaged) {
  app.name = 'easyworship-app-dev';
  const devUserData = path.join(app.getPath('appData'), 'easyworship-app-dev');
  app.setPath('userData', devUserData);

  try {
    fs.mkdirSync(devUserData, { recursive: true });
    safeWriteSync(path.join(devUserData, 'datadir.json'), { path: devUserData });
    const prodUserData = path.join(app.getPath('appData'), 'easyworship-app');
    if (fs.existsSync(prodUserData) && !fs.existsSync(path.join(devUserData, 'songs.json'))) {
      const filesToCopy = ['songs.json', 'bible.json', 'settings.json', 'style-templates.json', 'bible-versions.json', 'band-comm.json'];
      for (const file of filesToCopy) {
        const src = path.join(prodUserData, file);
        const dest = path.join(devUserData, file);
        if (fs.existsSync(src) && !fs.existsSync(dest)) {
          fs.copyFileSync(src, dest);
        }
      }
    }
  } catch (e) {
    console.warn('[Dev] Không thể khởi tạo dev userData:', e);
  }
}

// Worker "band-identity" (cloud/identity/) — nơi DUY NHẤT giữ AWS credentials
// cho đăng nhập Cognito trung tâm; main process gọi thẳng, không qua comm
// server local (giống hệt cách comm/mobile/app.js gọi cho band member).
const IDENTITY_API_BASE = 'https://identity.worship-official.link';

// 2. Global State
let userDataPath, songsFilePath, bibleFilePath, settingsFilePath, defaultMediaFolderPath, userBibleDataPath, bibleVersionRegistryPath, styleTemplatesPath, customFontsPath, customFontsDir;
let liveWindow = null;
let mainWindow = null;
let bandCommStore = null;
let bandOperatorAuthStore = null;
// { session, email } giữa 2 bước đăng nhập Cognito khi mật khẩu tạm còn bắt
// buộc đổi (NEW_PASSWORD_REQUIRED) — mirror đúng pendingCognito ở
// comm/mobile/app.js, chỉ khác đây là của chính operator, không phải phone.
let pendingOperatorCognito = null;
let commServer = null; // GĐ2: instance createRelayClient() (src/band-comm/relay-client.js), không phải LAN server nữa — tên biến giữ nguyên để không phải đổi hàng trăm chỗ gọi commServer.*
let lastBandStartError = null;
let globalSettings = {};
let liveWindowTargetDisplayId = null;

function getBundledDataDirs() {
  const dirs = [];
  if (process.resourcesPath) {
    const resData = path.join(process.resourcesPath, 'data');
    if (fs.existsSync(resData)) dirs.push(resData);
  }
  const dirData = path.join(__dirname, 'data');
  if (fs.existsSync(dirData)) dirs.push(dirData);
  return [...new Set(dirs)];
}

const bundledBibleDataPath = path.join(__dirname, 'data');
const defaultBibleXmlName = 'Bible_Vietnamese_Version_1925.xml';
const bibleMigrationMarkerPath = () => path.join(userBibleDataPath || userDataPath || app.getPath('userData'), '.bible-versions-migrated');

// Bible book name mapping (English XML → Vietnamese)
const bibleBookMap = {
  "Genesis": "Sáng Thế Ký", "Exodus": "Xuất Ê-díp-tô Ký", "Leviticus": "Lê-vi Ký", "Numbers": "Dân Số Ký", "Deuteronomy": "Phục Truyền Luật Lệ Ký",
  "Joshua": "Giô-suê", "Judges": "Các Quan Xét", "Ruth": "Ru-tơ", "1 Samuel": "1 Sa-mu-ên", "2 Samuel": "2 Sa-mu-ên",
  "1 Kings": "1 Các Vua", "2 Kings": "2 Các Vua", "1 Chronicles": "1 Sử Ký", "2 Chronicles": "2 Sử Ký", "Ezra": "Ê-xơ-ra",
  "Nehemiah": "Nê-hê-mi", "Esther": "Ê-xơ-tê", "Job": "Gióp", "Psalm": "Thi Thiên", "Psalms": "Thi Thiên", "Proverbs": "Châm Ngôn",
  "Ecclesiastes": "Truyền Đạo", "Song of Solomon": "Nhã Ca", "Isaiah": "Ê-sai", "Jeremiah": "Giê-rê-mi", "Lamentations": "Ca Thương",
  "Ezekiel": "Ê-xê-chi-ên", "Daniel": "Đa-ni-ên", "Hosea": "Ô-sê", "Joel": "Giô-ên", "Amos": "A-mốt",
  "Obadiah": "Áp-đia", "Jonah": "Giô-na", "Micah": "Mi-chê", "Nahum": "Na-hum", "Habakkuk": "Ha-ba-cúc",
  "Zephaniah": "Sô-phô-ni", "Haggai": "A-ghê", "Zechariah": "Xa-cha-ri", "Malachi": "Ma-la-chi", "Matthew": "Ma-thi-ơ",
  "Mark": "Mác", "Luke": "Lu-ca", "John": "Giăng", "Acts": "Công Vụ Các Sứ Đồ", "Romans": "Rô-ma",
  "1 Corinthians": "1 Cô-rinh-tô", "2 Corinthians": "2 Cô-rinh-tô", "Galatians": "Ga-la-ti", "Ephesians": "Ê-phê-sô", "Philippians": "Phi-líp",
  "Colossians": "Cô-lô-se", "1 Thessalonians": "1 Tê-sa-lô-ni-ca", "2 Thessalonians": "2 Tê-sa-lô-ni-ca", "1 Timothy": "1 Ti-mô-thê", "2 Timothy": "2 Ti-mô-thê",
  "Titus": "Tít", "Philemon": "Phi-lê-môn", "Hebrews": "Hê-bơ-rơ", "James": "Gia-cơ", "1 Peter": "1 Phi-e-rơ",
  "2 Peter": "2 Phi-e-rơ", "1 John": "1 Giăng", "2 John": "2 Giăng", "3 John": "3 Giăng", "Jude": "Giu-đe",
  "Revelation": "Khải Huyền"
};

const bibleBookMapReverse = Object.fromEntries(
  Object.entries(bibleBookMap).map(([en, vi]) => [vi, en])
);

// Standard Bible books in order (1-66) for mapping numbers to names if needed
const bibleBooksOrdered = [
  "Genesis", "Exodus", "Leviticus", "Numbers", "Deuteronomy", "Joshua", "Judges", "Ruth", "1 Samuel", "2 Samuel",
  "1 Kings", "2 Kings", "1 Chronicles", "2 Chronicles", "Ezra", "Nehemiah", "Esther", "Job", "Psalms", "Proverbs",
  "Ecclesiastes", "Song of Solomon", "Isaiah", "Jeremiah", "Lamentations", "Ezekiel", "Daniel", "Hosea", "Joel", "Amos",
  "Obadiah", "Jonah", "Micah", "Nahum", "Habakkuk", "Zephaniah", "Haggai", "Zechariah", "Malachi", "Matthew",
  "Mark", "Luke", "John", "Acts", "Romans", "1 Corinthians", "2 Corinthians", "Galatians", "Ephesians", "Philippians",
  "Colossians", "1 Thessalonians", "2 Thessalonians", "1 Timothy", "2 Timothy", "Titus", "Philemon", "Hebrews", "James",
  "1 Peter", "2 Peter", "1 John", "2 John", "3 John", "Jude", "Revelation"
];

const bibleBooksOrderedVi = bibleBooksOrdered.map(name => bibleBookMap[name] || name);

function detectBibleLanguage(xmlData = '', xmlName = '') {
  const sample = `${xmlName}\n${xmlData.slice(0, 2000)}`.toLowerCase();

  if (/translation\s*=\s*["'][^"']*english|english niv|niv|esv|kjv/.test(sample)) return 'en';
  if (/translation\s*=\s*["'][^"']*vietnamese|bpt|nvb|viet|thánh kinh|kinh thánh|ban đầu thượng đế|thượng đế/.test(sample)) return 'vi';
  if (/bible_vietnamese|ban[_ -]?pho[_ -]?thong|ban[_ -]?dich[_ -]?moi|englishnivbible/i.test(xmlName)) {
    return /englishnivbible/i.test(xmlName) ? 'en' : 'vi';
  }

  const hasVietnameseDiacritics = /[àáạảãâầấậẩẫăằắặẳẵèéẹẻẽêềếệểễìíịỉĩòóọỏõôồốộổỗơờớợởỡùúụủũưừứựửữỳýỵỷỹđ]/i.test(sample);
  if (hasVietnameseDiacritics || /thượng đế|đức chúa trời|ban đầu|buổi chiều|buổi sáng|phúc âm/i.test(sample)) {
    return 'vi';
  }

  const firstBookMatch = xmlData.match(/<(?:BIBLEBOOK|book)\s+[^>]*(?:bname|number)=['"]([^'"]+)['"]/i);
  if (firstBookMatch) {
    const bookRef = firstBookMatch[1];
    if (bibleBookMap[bookRef]) return 'en';
    if (bibleBookMapReverse[bookRef]) return 'vi';
    if (/^\d+$/.test(bookRef)) return 'unknown';
  }

  return 'unknown';
}

function getBibleLanguageLabel(language) {
  if (language === 'en') return 'English';
  if (language === 'vi') return 'Tiếng Việt';
  return 'Không rõ ngôn ngữ';
}

function getBibleVersionDisplayName(fileName, language = 'unknown') {
  const baseName = path.basename(fileName).replace(/\.xml$/i, '').replace(/_/g, ' ').trim();
  return `${baseName} - ${getBibleLanguageLabel(language)}`;
}

function resolveBibleBookName(bookRef, language = 'unknown') {
  if (/^\d+$/.test(String(bookRef))) {
    const idx = parseInt(bookRef, 10) - 1;
    if (language === 'en') return bibleBooksOrdered[idx] || `Book ${bookRef}`;
    if (language === 'vi') return bibleBooksOrderedVi[idx] || `Sách ${bookRef}`;
    return bibleBooksOrderedVi[idx] || bibleBooksOrdered[idx] || `Book ${bookRef}`;
  }

  if (language === 'en') {
    return bookRef;
  }

  if (language === 'vi') {
    return bibleBookMap[bookRef] || bookRef;
  }

  return bibleBookMap[bookRef] || bookRef;
}

// Electron mặc định lưu userData ở %APPDATA%\<appName> — LUÔN nằm ở ổ hệ
// thống (thường là ổ C) bất kể Windows/app cài ở đâu. App lưu khá nhiều dữ
// liệu ở đây (songs, bible, media mặc định, backup…) — ổ C đầy thì không ghi
// được nữa, coi như không dùng được app. Cho phép chọn ổ khác ngay từ lần
// đầu mở app, ghi lại lựa chọn vào 1 file marker nhỏ (datadir.json) ngay tại
// vị trí mặc định — file này CHỈ vài chục byte nên vẫn ghi được dù ổ C gần
// đầy, và là nơi duy nhất app luôn biết chắc để tìm lại lựa chọn thật.
// Phase 1 — chạy NGAY lúc module load, TRƯỚC app.whenReady() và trước
// bootstrapGpuAccelerationPreference() (hàm đó bắt buộc chạy trước ready, và
// cần đọc đúng settings.json ở vị trí ĐÃ redirect nếu có, không phải vị trí
// mặc định). Chỉ đọc file, KHÔNG hiện dialog — app chưa ready, dialog không
// an toàn ở giai đoạn này. Trả 'first-run'/'invalid' nếu cần hỏi sau khi
// ready, false nếu đã xử lý xong (đã redirect hoặc xác nhận dùng mặc định).
function applyStoredUserDataLocation() {
  const defaultUserData = app.getPath('userData');
  const markerPath = path.join(defaultUserData, 'datadir.json');

  try {
    if (fs.existsSync(markerPath)) {
      const marker = JSON.parse(fs.readFileSync(markerPath, 'utf8'));
      if (marker && typeof marker.path === 'string' && marker.path) {
        if (fs.existsSync(marker.path)) {
          if (marker.path !== defaultUserData) app.setPath('userData', marker.path);
          return false;
        }
        // Nếu thư mục chưa có nhưng ổ đĩa/thư mục cha vẫn tồn tại và ghi được -> tự động tạo lại
        try {
          const parentDir = path.dirname(marker.path);
          if (fs.existsSync(parentDir)) {
            fs.mkdirSync(marker.path, { recursive: true });
            const probe = path.join(marker.path, '.write-test');
            fs.writeFileSync(probe, 'ok');
            fs.unlinkSync(probe);
            if (marker.path !== defaultUserData) app.setPath('userData', marker.path);
            return false;
          }
        } catch (err) {}
        return 'invalid'; // ổ ngoài/thư mục cũ thực sự không còn -> hỏi lại sau khi ready
      }
    }
  } catch (e) {
    console.error('Không đọc được datadir.json:', e);
  }

  // Thư mục mặc định đã có dữ liệu thật -> bản cài cũ nâng cấp lên bản có
  // tính năng này, không phải first-run. Âm thầm ghi marker trỏ về mặc định,
  // KHÔNG hỏi gì cả — tránh làm người dùng cũ hoảng vì tưởng mất dữ liệu.
  const looksLikeExistingInstall = fs.existsSync(path.join(defaultUserData, 'songs.json')) ||
    fs.existsSync(path.join(defaultUserData, 'settings.json'));
  if (looksLikeExistingInstall) {
    try { fs.mkdirSync(defaultUserData, { recursive: true }); } catch (e) {}
    safeWriteSync(markerPath, { path: defaultUserData });
    return false;
  }

  return 'first-run';
}

// Phase 2 — chạy trong app.whenReady(), trước initializeData(). An toàn để
// hiện dialog. Chỉ làm gì đó khi phase 1 báo cần hỏi.
function promptUserDataLocationIfNeeded(pending) {
  if (!pending) return;
  const defaultUserData = app.getPath('userData');
  const markerPath = path.join(defaultUserData, 'datadir.json');

  if (pending === 'invalid') {
    let oldPath = '(không đọc được)';
    try { oldPath = JSON.parse(fs.readFileSync(markerPath, 'utf8')).path || oldPath; } catch (e) {}
    dialog.showMessageBoxSync({
      type: 'warning',
      title: 'Không tìm thấy nơi lưu dữ liệu',
      message: `Không truy cập được thư mục dữ liệu đã chọn trước đó:\n${oldPath}\n\nCó thể ổ đĩa/thư mục đó đã bị ngắt kết nối hoặc xoá. App sẽ dùng lại vị trí mặc định (ổ C) cho lần chạy này — cắm lại ổ đĩa đó rồi mở app lại nếu muốn tiếp tục dùng dữ liệu cũ.`
    });
    try { fs.mkdirSync(defaultUserData, { recursive: true }); } catch (e) {}
    safeWriteSync(markerPath, { path: defaultUserData });
    return;
  }

  // 'first-run'
  const choice = dialog.showMessageBoxSync({
    type: 'question',
    title: 'Chọn nơi lưu dữ liệu',
    message: 'Phần mềm sẽ lưu bài hát, lịch trình, media, cấu hình… ở một thư mục cố định trong suốt quá trình dùng.\n\nMặc định là ổ C — nếu ổ C của bạn ít dung lượng trống (nhất là khi thêm nhiều ảnh/video làm nền), nên chọn ổ khác ngay từ bây giờ.',
    buttons: ['Chọn thư mục khác…', 'Dùng mặc định (ổ C)'],
    defaultId: 1,
    cancelId: 1,
    noLink: true
  });

  if (choice === 0) {
    const picked = dialog.showOpenDialogSync({
      title: 'Chọn thư mục lưu dữ liệu',
      properties: ['openDirectory', 'createDirectory']
    });
    if (picked && picked[0]) {
      const target = path.join(picked[0], 'PresentationForChurch-Data');
      try {
        fs.mkdirSync(target, { recursive: true });
        const probe = path.join(target, '.write-test');
        fs.writeFileSync(probe, 'ok');
        fs.unlinkSync(probe);
        fs.mkdirSync(defaultUserData, { recursive: true });
        safeWriteSync(markerPath, { path: target });
        app.setPath('userData', target);
        return;
      } catch (e) {
        dialog.showMessageBoxSync({
          type: 'error',
          title: 'Không ghi được vào thư mục đã chọn',
          message: `Lỗi: ${e.message}\n\nApp sẽ dùng vị trí mặc định (ổ C) thay thế.`
        });
      }
    }
  }

  try { fs.mkdirSync(defaultUserData, { recursive: true }); } catch (e) {}
  safeWriteSync(markerPath, { path: defaultUserData });
}

function bootstrapGpuAccelerationPreference() {
  try {
    const bootstrapSettingsPath = path.join(app.getPath('userData'), 'settings.json');
    if (!fs.existsSync(bootstrapSettingsPath)) return;
    const saved = JSON.parse(fs.readFileSync(bootstrapSettingsPath, 'utf8'));
    if (saved && saved.gpuAcceleration === false) {
      app.disableHardwareAcceleration();
    }
  } catch (e) {
    console.error('Failed to bootstrap GPU acceleration preference:', e);
  }
}

// 3. Helper Functions
// Tên để chép file media vào thư viện: trùng tên VÀ trùng nội dung → dùng lại file cũ; trùng tên khác nội dung →
// thêm " (2)", " (3)"… Bài hát/lịch trình trỏ tới nền theo TÊN file, ghi đè là đổi nền của chúng và mất file cũ.
function freeMediaName(dir, sourcePath) {
  const ext = path.extname(sourcePath);
  const base = path.basename(sourcePath, ext);
  const sameContent = (other) => {
    try {
      return fs.statSync(other).size === fs.statSync(sourcePath).size && fileSha1(other) === fileSha1(sourcePath);
    } catch (e) { return false; }
  };
  for (let n = 1; ; n++) {
    const name = n === 1 ? base + ext : `${base} (${n})${ext}`;
    const dest = path.join(dir, name);
    if (!fs.existsSync(dest) || sameContent(dest)) return name;
  }
}

// Đọc theo khối để video vài GB không phải nạp hết vào RAM.
function fileSha1(filePath) {
  const hash = require('crypto').createHash('sha1');
  const buf = Buffer.alloc(1024 * 1024);
  const fd = fs.openSync(filePath, 'r');
  try {
    let n;
    while ((n = fs.readSync(fd, buf, 0, buf.length, null)) > 0) hash.update(buf.subarray(0, n));
  } finally { fs.closeSync(fd); }
  return hash.digest('hex');
}

function getMediaFolderPath() {
  return (globalSettings && globalSettings.mediaPath) ? globalSettings.mediaPath : defaultMediaFolderPath;
}

// ---- Ảnh nền thư viện -> cloud (trang /setlist/ xem trước slide) ----
// Chỉ ẢNH (jpg/jpeg/png); video bỏ qua. `key` đổi khi file đổi (tên|size|mtime) để
// relay biết ảnh nào cần tải lại. Thumb thu nhỏ ~960px JPEG ≤400KB bằng nativeImage
// (không thêm thư viện); relay-client gọi tuần tự nên không đè UI.
function listBackgroundImagesForCloud() {
  try {
    const dir = getMediaFolderPath();
    if (!dir || !fs.existsSync(dir)) return [];
    const out = [];
    for (const f of fs.readdirSync(dir)) {
      if (!/\.(jpe?g|png)$/i.test(f)) continue;
      let st; try { st = fs.statSync(path.join(dir, f)); } catch (e) { continue; }
      if (!st.isFile()) continue;
      out.push({ name: f, key: require('crypto').createHash('sha1').update(`${f}|${st.size}|${Math.round(st.mtimeMs)}`).digest('hex') });
    }
    return out.sort((a, b) => a.name.localeCompare(b.name));
  } catch (e) { return []; }
}

async function makeBackgroundThumbForCloud(name) {
  await new Promise((r) => setImmediate(r)); // nhường event loop giữa các ảnh
  if (!name || path.basename(name) !== name) return null; // chống path traversal
  const full = path.join(getMediaFolderPath(), name);
  let img = nativeImage.createFromPath(full);
  if (!img || img.isEmpty()) return null;
  if (img.getSize().width > 960) img = img.resize({ width: 960, quality: 'good' });
  for (const q of [80, 65, 50]) {
    const buf = img.toJPEG(q);
    if (buf.length <= 400 * 1024) return buf;
  }
  const small = img.resize({ width: 640 }).toJPEG(60);
  return small.length <= 400 * 1024 ? small : null;
}

function ensureJsonFile(filePath, fallbackData) {
  if (!filePath || fs.existsSync(filePath)) return;
  safeWriteSync(filePath, fallbackData);
}

function sanitizeLiveWindowBounds(bounds) {
  if (!bounds || typeof bounds !== 'object') return null;
  const normalized = {
    x: Math.round(Number(bounds.x)),
    y: Math.round(Number(bounds.y)),
    width: Math.round(Number(bounds.width)),
    height: Math.round(Number(bounds.height))
  };
  if (!Number.isFinite(normalized.x) || !Number.isFinite(normalized.y) ||
      !Number.isFinite(normalized.width) || !Number.isFinite(normalized.height)) {
    return null;
  }
  if (normalized.width < 240 || normalized.height < 135) return null;
  return normalized;
}

let liveBoundsSaveTimer = null;
function persistLiveWindowBounds(bounds) {
  const normalized = sanitizeLiveWindowBounds(bounds);
  if (!normalized) return;
  globalSettings = { ...(globalSettings || {}), liveWindowUserBounds: normalized };
  clearTimeout(liveBoundsSaveTimer);
  liveBoundsSaveTimer = setTimeout(() => {
    try {
      if (settingsFilePath) safeWriteSync(settingsFilePath, globalSettings);
    } catch (e) {
      console.error('Failed to save live window bounds:', e);
    }
  }, 250);
}

function flushLiveWindowBounds() {
  if (liveBoundsSaveTimer) {
    clearTimeout(liveBoundsSaveTimer);
    liveBoundsSaveTimer = null;
  }
  try {
    if (settingsFilePath) safeWriteSync(settingsFilePath, globalSettings);
  } catch (e) {
    console.error('Failed to flush live window bounds:', e);
  }
}

function normalizeBibleFileName(fileName) {
  return path.basename(String(fileName || '')).normalize('NFC');
}

function getBibleDataDirs() {
  const dirs = [];
  if (userBibleDataPath && fs.existsSync(userBibleDataPath)) {
    dirs.push(userBibleDataPath);
  }
  dirs.push(...getBundledDataDirs());
  return [...new Set(dirs.filter(Boolean))];
}

function loadBibleVersionRegistrySync() {
  try {
    if (!bibleVersionRegistryPath || !fs.existsSync(bibleVersionRegistryPath)) {
      return { versions: {} };
    }

    const raw = JSON.parse(fs.readFileSync(bibleVersionRegistryPath, 'utf8'));
    if (!raw || typeof raw !== 'object') return { versions: {} };
    if (!raw.versions || typeof raw.versions !== 'object') raw.versions = {};
    if (!Array.isArray(raw.order)) raw.order = [];
    if (!raw.defaultVersion) raw.defaultVersion = null;
    return raw;
  } catch (e) {
    console.error('[Bible] Failed to load bible version registry:', e);
    return { versions: {} };
  }
}

function saveBibleVersionRegistrySync(registry) {
  const normalized = registry && typeof registry === 'object' ? registry : { versions: {} };
  if (!normalized.versions || typeof normalized.versions !== 'object') {
    normalized.versions = {};
  }
  return safeWriteSync(bibleVersionRegistryPath, normalized);
}

function getBibleVersionMeta(fileName) {
  const registry = loadBibleVersionRegistrySync();
  return registry.versions[normalizeBibleFileName(fileName)] || null;
}

function updateBibleVersionMeta(fileName, updates = {}) {
  const normalizedFileName = normalizeBibleFileName(fileName);
  if (!normalizedFileName) return null;

  const registry = loadBibleVersionRegistrySync();
  const existing = registry.versions[normalizedFileName] || {};
  const next = {
    ...existing,
    ...updates,
    fileName: normalizedFileName
  };

  if (!next.displayName || !String(next.displayName).trim()) {
    delete next.displayName;
  } else {
    next.displayName = String(next.displayName).trim();
  }

  registry.versions[normalizedFileName] = next;
  saveBibleVersionRegistrySync(registry);
  return next;
}

function removeBibleVersionMeta(fileName) {
  const normalizedFileName = normalizeBibleFileName(fileName);
  if (!normalizedFileName) return;
  const registry = loadBibleVersionRegistrySync();
  if (registry.versions[normalizedFileName]) {
    delete registry.versions[normalizedFileName];
    saveBibleVersionRegistrySync(registry);
  }
}

function removeBibleVersionCache(fileName) {
  const normalizedFileName = normalizeBibleFileName(fileName);
  if (!normalizedFileName || !userDataPath) return;
  const cacheName = `bible-cache-${normalizedFileName.replace(/[^a-zA-Z0-9.-]/g, '_')}.json`;
  const cachePath = path.join(userDataPath, cacheName);
  try {
    if (fs.existsSync(cachePath)) {
      fs.unlinkSync(cachePath);
    }
  } catch (e) {
    console.error('[Bible] Failed to remove cache:', e);
  }
}

function loadStyleTemplatesSync() {
  try {
    if (!styleTemplatesPath || !fs.existsSync(styleTemplatesPath)) return { templates: [] };
    const raw = JSON.parse(fs.readFileSync(styleTemplatesPath, 'utf8'));
    return {
      templates: Array.isArray(raw && raw.templates) ? raw.templates : []
    };
  } catch (e) {
    console.error('[Templates] Failed to load style templates:', e);
    return { templates: [] };
  }
}

function saveStyleTemplatesSync(payload) {
  const normalized = {
    templates: Array.isArray(payload && payload.templates) ? payload.templates : []
  };
  const ok = safeWriteSync(styleTemplatesPath, normalized);
  if (!ok) {
    throw new Error('Không thể ghi file style-templates.json');
  }
  return normalized;
}

function sanitizeFontDisplayName(name = '') {
  return String(name || '').trim().replace(/\s+/g, ' ');
}

function loadCustomFontsRegistrySync() {
  try {
    if (!customFontsPath || !fs.existsSync(customFontsPath)) return { fonts: [] };
    const raw = JSON.parse(fs.readFileSync(customFontsPath, 'utf8'));
    return {
      fonts: Array.isArray(raw && raw.fonts) ? raw.fonts : []
    };
  } catch (e) {
    console.error('[Fonts] Failed to load custom fonts registry:', e);
    return { fonts: [] };
  }
}

function saveCustomFontsRegistrySync(payload) {
  const normalized = {
    fonts: Array.isArray(payload && payload.fonts) ? payload.fonts : []
  };
  const ok = safeWriteSync(customFontsPath, normalized);
  if (!ok) {
    throw new Error('Không thể ghi file custom-fonts.json');
  }
  return normalized;
}

function listCustomFonts() {
  const registry = loadCustomFontsRegistrySync();
  return registry.fonts
    .filter(font => font && font.fileName)
    .map(font => {
      const fullPath = path.join(customFontsDir, font.fileName);
      if (!fs.existsSync(fullPath)) return null;
      return {
        ...font,
        fullPath,
        url: pathToFileURL(fullPath).toString()
      };
    })
    .filter(Boolean);
}

function getSupportedFontFormat(fileName = '') {
  const ext = path.extname(String(fileName || '')).toLowerCase();
  if (ext === '.ttf') return 'truetype';
  if (ext === '.otf') return 'opentype';
  return '';
}

function resolveBibleXmlPath(fileName) {
  const normalizedName = normalizeBibleFileName(fileName);
  if (!normalizedName) return null;

  for (const dir of getBibleDataDirs()) {
    const directPath = path.join(dir, normalizedName);
    if (fs.existsSync(directPath)) return directPath;

    const nfdPath = path.join(dir, normalizedName.normalize('NFD'));
    if (fs.existsSync(nfdPath)) return nfdPath;
  }

  return null;
}

function listBibleXmlFiles() {
  const versions = new Map();
  const registry = loadBibleVersionRegistrySync();

  for (const dir of getBibleDataDirs()) {
    if (!fs.existsSync(dir)) continue;

    let files = [];
    try {
      files = fs.readdirSync(dir);
    } catch (e) {
      continue;
    }

    for (const file of files) {
      if (!file.toLowerCase().endsWith('.xml')) continue;

      const normalizedName = normalizeBibleFileName(file);
      if (!normalizedName || versions.has(normalizedName)) continue;
      const meta = registry.versions[normalizedName] || {};
      if (meta.hidden) continue;

      versions.set(normalizedName, {
        fileName: normalizedName,
        fullPath: path.join(dir, file),
        source: dir === userBibleDataPath ? 'user' : 'bundled',
        displayName: meta.displayName || '',
        hidden: !!meta.hidden
      });
    }
  }

  return [...versions.values()];
}

function listBibleXmlFilesForManager() {
  const versions = new Map();
  const registry = loadBibleVersionRegistrySync();

  for (const dir of getBibleDataDirs()) {
    if (!fs.existsSync(dir)) continue;

    let files = [];
    try {
      files = fs.readdirSync(dir);
    } catch (e) {
      continue;
    }

    for (const file of files) {
      if (!file.toLowerCase().endsWith('.xml')) continue;

      const normalizedName = normalizeBibleFileName(file);
      if (!normalizedName || versions.has(normalizedName)) continue;
      const meta = registry.versions[normalizedName] || {};
      if (meta.hidden) continue;

      const fullPath = path.join(dir, file);
      let language = meta.language || detectBibleLanguage('', file);
      if (!meta.language) {
        try {
          const sample = fs.readFileSync(fullPath, 'utf8').slice(0, 2000);
          const detected = detectBibleLanguage(sample, file);
          if (detected !== 'unknown') language = detected;
        } catch (e) {}
      }

      versions.set(normalizedName, {
        fileName: normalizedName,
        fullPath,
        source: dir === userBibleDataPath ? 'user' : 'bundled',
        displayName: meta.displayName || getBibleVersionDisplayName(normalizedName, language),
        language,
        isDefault: registry.defaultVersion === normalizedName
      });
    }
  }

  const result = [...versions.values()];
  
  // Sort by registry order
  if (Array.isArray(registry.order) && registry.order.length > 0) {
    result.sort((a, b) => {
      let idxA = registry.order.indexOf(a.fileName);
      let idxB = registry.order.indexOf(b.fileName);
      if (idxA === -1) idxA = 999;
      if (idxB === -1) idxB = 999;
      return idxA - idxB;
    });
  }

  return result;
}

// Màn đang chứa cửa sổ điều khiển (getNormalBounds: cửa sổ thu nhỏ trả tọa độ -32000 trên Windows).
function getOperatorDisplay() {
  if (mainWindow && !mainWindow.isDestroyed()) return screen.getDisplayMatching(mainWindow.getNormalBounds());
  return screen.getPrimaryDisplay();
}

function listSystemFonts() {
  return [
    'Arial',
    'Arial Black',
    'Calibri',
    'Cambria',
    'Candara',
    'Comic Sans MS',
    'Courier New',
    'Georgia',
    'Helvetica',
    'Tahoma',
    'Times New Roman',
    'Trebuchet MS',
    'Verdana',
    'Segoe UI',
    'CMG Sans'
  ];
}

let lastKnownMonitorCount = 0;
let lastKnownDisplayId = null;
let liveAnchorBounds = null;   // khung Screen Monitor (tọa độ màn hình) — cỡ cửa sổ Live khi chỉ có một màn hình
let liveWindowSyncTimer = null;
let liveWindowSyncReason = 'unknown';
let liveWindowSyncForce = false;
let liveWindowVerifyTimer = null;
let isApplyingLiveWindowState = false;

// Renderer gửi khung Screen Monitor theo tọa độ trong trang -> đổi sang tọa độ màn hình.
function anchorToScreenBounds(rect) {
  if (!rect || !mainWindow || mainWindow.isDestroyed()) return null;
  const content = mainWindow.getContentBounds();
  const zoom = mainWindow.webContents.getZoomFactor() || 1;
  return sanitizeLiveWindowBounds({
    x: content.x + Number(rect.x) * zoom,
    y: content.y + Number(rect.y) * zoom,
    width: Number(rect.width) * zoom,
    height: Number(rect.height) * zoom
  });
}

function normalizeWindowBounds(bounds) {
  return sanitizeLiveWindowBounds(bounds);
}

function areBoundsEqual(a, b) {
  if (!a || !b) return false;
  return Math.abs(a.x - b.x) <= 1 &&
         Math.abs(a.y - b.y) <= 1 &&
         Math.abs(a.width - b.width) <= 1 &&
         Math.abs(a.height - b.height) <= 1;
}

function computeDesiredLiveWindowState() {
  const displays = screen.getAllDisplays();
  if (!displays.length) return null;
  const operator = getOperatorDisplay();
  const { display, moveOperatorTo } = chooseLiveDisplay({
    displays,
    primaryId: screen.getPrimaryDisplay().id,
    operatorDisplayId: operator && operator.id,
    preference: globalSettings.liveDisplay
  });
  if (display) {
    return { monitorCount: displays.length, targetId: display.id, bounds: { ...display.bounds }, shouldFullscreen: true, skipTaskbar: true, moveOperatorTo };
  }
  const bounds = windowedLiveBounds({
    workArea: operator.workArea || operator.bounds,
    userBounds: sanitizeLiveWindowBounds(globalSettings.liveWindowUserBounds),
    anchor: liveAnchorBounds
  });
  return { monitorCount: displays.length, targetId: operator.id, bounds, shouldFullscreen: false, skipTaskbar: false, moveOperatorTo: null };
}

// Cửa sổ điều khiển đang nằm trên màn sẽ chiếu (ví dụ TV được đặt làm màn chính) -> dời sang màn còn lại.
function moveOperatorWindow(display) {
  if (!display || !mainWindow || mainWindow.isDestroyed() || mainWindow.isMinimized()) return;
  const area = display.workArea || display.bounds;
  const wasMaximized = mainWindow.isMaximized();
  if (wasMaximized) mainWindow.unmaximize();
  const cur = mainWindow.getBounds();
  const width = Math.min(cur.width, area.width);
  const height = Math.min(cur.height, area.height);
  mainWindow.setBounds({ x: area.x + Math.round((area.width - width) / 2), y: area.y + Math.round((area.height - height) / 2), width, height });
  if (wasMaximized) mainWindow.maximize();
}

function syncLiveWindowToPreferredDisplay(reason = 'manual', force = false) {
  if (!liveWindow || liveWindow.isDestroyed()) return;
  // Đang áp dụng dở (Windows bắn liên tiếp nhiều sự kiện khi cắm TV): HẸN LẠI, không bỏ qua.
  if (isApplyingLiveWindowState) {
    scheduleLiveWindowSync(reason, force, 300);
    return;
  }

  const desired = computeDesiredLiveWindowState();
  if (!desired) return;

  const currentBounds = normalizeWindowBounds(liveWindow.getBounds());
  const isFullscreen = liveWindow.isFullScreen();
  const wasVisible = liveWindow.isVisible();
  const displayChanged = desired.targetId !== lastKnownDisplayId;
  const monitorCountChanged = desired.monitorCount !== lastKnownMonitorCount;
  const fullscreenChanged = isFullscreen !== desired.shouldFullscreen;
  const boundsChanged = !areBoundsEqual(currentBounds, desired.bounds);

  const shouldApply = force ||
    displayChanged ||
    monitorCountChanged ||
    fullscreenChanged ||
    (!desired.shouldFullscreen && boundsChanged);

  liveWindowTargetDisplayId = desired.targetId;
  lastKnownMonitorCount = desired.monitorCount;
  lastKnownDisplayId = desired.targetId;

  if (!shouldApply) return;

  console.log(`[LiveWindow] Sync ${reason}: display=${desired.targetId} fullscreen=${desired.shouldFullscreen} force=${force}`);
  isApplyingLiveWindowState = true;

  try {
    if (desired.moveOperatorTo) moveOperatorWindow(desired.moveOperatorTo);
    if (desired.shouldFullscreen) {
      if (isFullscreen && screen.getDisplayMatching(liveWindow.getBounds()).id !== desired.targetId) liveWindow.setFullScreen(false);
      if (!liveWindow.isFullScreen()) {
        liveWindow.setBounds(desired.bounds, false);
        liveWindow.setFullScreen(true);
      }
    } else {
      if (isFullscreen) liveWindow.setFullScreen(false);
      liveWindow.setBounds(desired.bounds, false);
    }
    try {
      liveWindow.setSkipTaskbar(desired.skipTaskbar);
    } catch (e) {}

    if (!wasVisible) {
      // showInactive: màn chiếu hiện lên mà KHÔNG lấy focus của cửa sổ điều khiển (Live không nhận phím nào).
      if (mainWindow && !mainWindow.isDestroyed() && mainWindow.isVisible()) liveWindow.showInactive();
      else liveWindow.show();
    }

    // đang trình chiếu PowerPoint/WPS: cửa sổ Live phải nằm DƯỚI trình chiếu
    liveWindow.setAlwaysOnTop(!pptCoversLive, 'screen-saver');
    if (desired.shouldFullscreen && !pptCoversLive) {
      try {
        liveWindow.moveTop();
      } catch (e) {}
    }
  } finally {
    setTimeout(() => {
      isApplyingLiveWindowState = false;
    }, 200);
  }
  scheduleLiveFrameHint(500);
  verifyLiveWindow(0);
}

// Windows đôi khi bỏ qua setBounds/setFullScreen ngay sau khi màn hình vừa cắm/rút -> kiểm tra lại và làm lại.
function verifyLiveWindow(attempt) {
  clearTimeout(liveWindowVerifyTimer);
  liveWindowVerifyTimer = setTimeout(() => {
    if (!liveWindow || liveWindow.isDestroyed()) return;
    const desired = computeDesiredLiveWindowState();
    if (!desired) return;
    const bounds = liveWindow.getBounds();
    const ok = desired.shouldFullscreen
      ? liveWindow.isFullScreen() && screen.getDisplayMatching(bounds).id === desired.targetId
      : !liveWindow.isFullScreen() && bounds.width <= desired.bounds.width + 2 && bounds.height <= desired.bounds.height + 2;
    if (ok || attempt >= 2) return;
    console.log(`[LiveWindow] Chưa đúng màn hình, thử lại lần ${attempt + 1}`);
    if (liveWindow.isFullScreen()) liveWindow.setFullScreen(false);
    liveWindow.setBounds(desired.bounds, false);
    if (desired.shouldFullscreen) liveWindow.setFullScreen(true);
    scheduleLiveFrameHint(500);
    verifyLiveWindow(attempt + 1);
  }, 800);
}

function scheduleLiveWindowSync(reason = 'screen-change', force = false, delay = 200) {
  liveWindowSyncReason = reason;
  liveWindowSyncForce = liveWindowSyncForce || force;
  if (liveWindowSyncTimer) clearTimeout(liveWindowSyncTimer);
  liveWindowSyncTimer = setTimeout(() => {
    liveWindowSyncTimer = null;
    const nextReason = liveWindowSyncReason;
    const nextForce = liveWindowSyncForce;
    liveWindowSyncReason = 'unknown';
    liveWindowSyncForce = false;
    syncLiveWindowToPreferredDisplay(nextReason, nextForce);
  }, delay);
}

// TV bắt tay HDMI mất vài giây: đồng bộ ngay, rồi đồng bộ lại khi độ phân giải đã ổn định.
function onDisplaysChanged(reason) {
  scheduleLiveWindowSync(reason, true, 250);
  setTimeout(() => scheduleLiveWindowSync(reason + '-settled', false, 0), 2500);
  scheduleLiveFrameHint(900);
}

function loadBundledSongsSync() {
  const dirs = getBundledDataDirs();
  for (const dir of dirs) {
    const bundledSongs = path.join(dir, 'songs.json');
    if (fs.existsSync(bundledSongs)) {
      try {
        const content = fs.readFileSync(bundledSongs, 'utf8');
        const parsed = JSON.parse(content);
        if (Array.isArray(parsed) && parsed.length > 0) {
          return { content, parsed, dir };
        }
      } catch (e) {
        console.error('[Songs] Failed to parse bundled songs from:', bundledSongs, e);
      }
    }
  }
  return null;
}

function migrateBundledBibleVersionsToUserData(force = false) {
  if (!userBibleDataPath) return 0;
  try {
    if (!fs.existsSync(userBibleDataPath)) {
      fs.mkdirSync(userBibleDataPath, { recursive: true });
    }
  } catch (e) {
    console.error('[Bible] Cannot create userBibleDataPath:', e);
    return 0;
  }

  const markerPath = bibleMigrationMarkerPath();
  if (!force) {
    try {
      if (fs.existsSync(markerPath)) {
        const existingXmls = fs.readdirSync(userBibleDataPath).filter(f => f.toLowerCase().endsWith('.xml'));
        if (existingXmls.length > 0) return 0;
      }
    } catch (e) {}
  }

  const bundledDirs = getBundledDataDirs();
  let copiedCount = 0;

  for (const dir of bundledDirs) {
    try {
      const bundledFiles = fs.readdirSync(dir).filter(file => file.toLowerCase().endsWith('.xml'));
      for (const file of bundledFiles) {
        const source = path.join(dir, file);
        const target = path.join(userBibleDataPath, normalizeBibleFileName(file));
        let shouldCopy = force || !fs.existsSync(target);
        if (!shouldCopy) {
          try {
            const stat = fs.statSync(target);
            if (stat.size === 0) shouldCopy = true;
          } catch (e) {
            shouldCopy = true;
          }
        }
        if (shouldCopy && fs.existsSync(source)) {
          try {
            const xmlData = fs.readFileSync(source);
            fs.writeFileSync(target, xmlData);
            copiedCount++;
            console.log(`[Bible] Migrated XML Bible: ${file} -> ${target}`);
          } catch (copyErr) {
            console.error(`[Bible] Failed to copy ${file}:`, copyErr);
          }
        }
      }
    } catch (e) {
      console.error('[Bible] Error reading bundled Bible dir:', dir, e);
    }
  }

  try {
    fs.writeFileSync(markerPath, JSON.stringify({
      migratedAt: new Date().toISOString(),
      copiedCount,
      userBibleDataPath
    }, null, 2), 'utf8');
  } catch (e) {}

  return copiedCount;
}

function isVideo(fileName) {
  const ext = fileName.toLowerCase();
  return ext.endsWith('.mp4') || ext.endsWith('.mov') || ext.endsWith('.m4v') || ext.endsWith('.webm');
}

function isSupportedMedia(fileName) {
  const ext = fileName.toLowerCase();
  return ['.jpg', '.jpeg', '.png', '.mp4', '.mov', '.m4v', '.webm'].some(e => ext.endsWith(e));
}

function getMediaMimeType(fileName) {
  const ext = fileName.toLowerCase();
  if (ext.endsWith('.webm')) return 'video/webm';
  if (ext.endsWith('.mov')) return 'video/quicktime';
  if (ext.endsWith('.m4v') || ext.endsWith('.mp4')) return 'video/mp4';
  if (ext.endsWith('.png')) return 'image/png';
  if (ext.endsWith('.jpeg') || ext.endsWith('.jpg')) return 'image/jpeg';
  return 'application/octet-stream';
}

function escapeRegExp(str) {
  return String(str || '').replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function buildReplaceRegex(findText, caseSensitive = false) {
  return new RegExp(escapeRegExp(findText), caseSensitive ? 'g' : 'gi');
}

function countRegexMatches(text, regex) {
  if (!text) return 0;
  const matches = String(text).match(regex);
  return matches ? matches.length : 0;
}

function replaceWithRegex(text, regex, replaceText) {
  return String(text || '').replace(regex, replaceText);
}

// ── Import dữ liệu do người dùng tự chuẩn bị (bài hát JSON, Kinh Thánh XML) ─────────
// Phần mềm không kèm sẵn nội dung; người dùng nhập file theo định dạng trong
// templates/import/HUONG-DAN-NHAP-DU-LIEU.md. Mọi file nhập vào đều là dữ liệu KHÔNG tin
// cậy: kiểm tra kích thước, schema, loại trùng theo nội dung.
const MAX_IMPORT_FILE_BYTES = 20 * 1024 * 1024;       // .txt/.docx/.json
const MAX_BIBLE_XML_BYTES = 60 * 1024 * 1024;         // 1 bản Kinh Thánh đầy đủ ~6 MB
const MAX_IMPORT_SONGS_PER_FILE = 5000;
const MAX_SONG_TITLE_CHARS = 300;
const MAX_SONG_LYRICS_CHARS = 100000;

function songFingerprint(song) {
  const norm = (v) => String((v == null) ? '' : v).replace(/\s+/g, ' ').trim().toLowerCase();
  return norm(song && song.title) + '\u0001' + norm(song && song.lyrics);
}

// Gộp một mảng bài hát (từ file JSON) vào songs.json. Trả về số liệu để báo người dùng.
function importSongArray(rawSongs) {
  let existing = [];
  try {
    const parsed = JSON.parse(fs.readFileSync(songsFilePath, 'utf8') || '[]');
    if (Array.isArray(parsed)) existing = parsed;
  } catch (e) { existing = []; }
  const usedIds = new Set(existing.map((s) => String(s && s.id)));
  const seenContent = new Set(existing.map(songFingerprint));
  let nextId = Date.now();
  let added = 0, skipped = 0, invalid = 0;
  const list = rawSongs.slice(0, MAX_IMPORT_SONGS_PER_FILE);
  invalid += Math.max(0, rawSongs.length - list.length);
  for (const raw of list) {
    if (!raw || typeof raw !== 'object' || Array.isArray(raw)) { invalid++; continue; }
    if (raw.type === 'bible') { invalid++; continue; } // Kinh Thánh nhập bằng file XML, không nhập qua danh sách bài hát
    const song = migrateItem(raw);
    song.type = 'song';
    if (song.id === undefined || song.id === null || song.id === '') song.id = nextId++;
    const check = validateItem(song);
    if (!check.valid || song.title.length > MAX_SONG_TITLE_CHARS || song.lyrics.length > MAX_SONG_LYRICS_CHARS) { invalid++; continue; }
    const fp = songFingerprint(song);
    if (seenContent.has(fp)) { skipped++; continue; } // trùng cả tên lẫn lời
    // id trùng nhưng nội dung khác (ví dụ 2 file cùng đánh số 1..n): cấp id mới, không bỏ bài
    while (usedIds.has(String(song.id))) song.id = nextId++;
    usedIds.add(String(song.id));
    seenContent.add(fp);
    existing.push(song);
    added++;
  }
  if (added > 0) {
    saveAndBackupSync(songsFilePath, existing);
    if (commServer) commServer.syncLibraryToCloud();
  }
  return { added, skipped, invalid, total: rawSongs.length };
}

// Kiểm tra nhanh file Kinh Thánh XML trước khi nhận: phải có sách → chương → câu đúng
// kiểu parser trong 'load-bible-parsed' đọc được. Trả { ok } hoặc { ok:false, error }.
function validateBibleXmlText(xml) {
  const text = String(xml || '');
  // Quét TUYẾN TÍNH (sách → chương → câu, mỗi bước tìm tiếp từ vị trí trước). Không dùng một
  // regex lồng [\s\S]*? vì file XML độc hại nhiều thẻ sách mà không có chương sẽ làm quét lặp
  // lại toàn bộ file cho từng thẻ (độ phức tạp bình phương).
  const bookRe = /<(?:BIBLEBOOK|book)\s+[^>]*?(?:bnumber|bname|number)=['"][^'"]+['"][^>]*>/i;
  const chapRe = /<(?:CHAPTER|chapter)\s+[^>]*?(?:cnumber|number)=['"][^'"]+['"][^>]*>/ig;
  const versRe = /<(?:VERS|verse)\b/ig;
  const book = bookRe.exec(text);
  if (!book) {
    return { ok: false, error: 'File không đúng định dạng: không thấy thẻ <BIBLEBOOK bnumber="…"> (sách). Xem file mẫu trong Cài đặt → Dữ liệu → "Tải file mẫu định dạng".' };
  }
  chapRe.lastIndex = book.index + book[0].length;
  const chap = chapRe.exec(text);
  if (!chap) {
    return { ok: false, error: 'File không đúng định dạng: sách không có thẻ <CHAPTER cnumber="…"> (chương).' };
  }
  versRe.lastIndex = chap.index + chap[0].length;
  if (!versRe.exec(text)) {
    return { ok: false, error: 'File không đúng định dạng: chương không có thẻ <VERS vnumber="…"> (câu).' };
  }
  return { ok: true };
}

function initializeData() {
  userDataPath = app.getPath('userData');
  songsFilePath = path.join(userDataPath, 'songs.json');
  bibleFilePath = path.join(userDataPath, 'bible.json');
  settingsFilePath = path.join(userDataPath, 'settings.json');
  defaultMediaFolderPath = path.join(userDataPath, 'media');
  userBibleDataPath = path.join(userDataPath, 'bible-versions');
  bibleVersionRegistryPath = path.join(userDataPath, 'bible-versions.json');
  styleTemplatesPath = path.join(userDataPath, 'style-templates.json');
  customFontsPath = path.join(userDataPath, 'custom-fonts.json');
  customFontsDir = path.join(userDataPath, 'custom-fonts');

  if (!fs.existsSync(defaultMediaFolderPath)) fs.mkdirSync(defaultMediaFolderPath, { recursive: true });
  if (!fs.existsSync(userBibleDataPath)) fs.mkdirSync(userBibleDataPath, { recursive: true });
  if (!fs.existsSync(customFontsDir)) fs.mkdirSync(customFontsDir, { recursive: true });
  ensureJsonFile(bibleVersionRegistryPath, { versions: {} });
  ensureJsonFile(styleTemplatesPath, { templates: [] });
  ensureJsonFile(customFontsPath, { fonts: [] });
  migrateBundledBibleVersionsToUserData();
  
  let needSeedSongs = false;
  if (!fs.existsSync(songsFilePath)) {
    needSeedSongs = true;
  } else {
    try {
      const existing = JSON.parse(fs.readFileSync(songsFilePath, 'utf8'));
      if (!Array.isArray(existing) || existing.length === 0) {
        needSeedSongs = true;
      }
    } catch (e) {
      needSeedSongs = true;
    }
  }

  if (needSeedSongs) {
    const bundled = loadBundledSongsSync();
    if (bundled) {
      try {
        fs.writeFileSync(songsFilePath, bundled.content, 'utf8');
        console.log(`[Songs] Initialized ${bundled.parsed.length} default songs into userData from ${bundled.dir}`);
      } catch (e) {
        console.error('[Songs] Failed to write default songs:', e);
        safeWriteSync(songsFilePath, bundled.parsed);
      }
    } else {
      safeWriteSync(songsFilePath, []);
    }
  }

  // Tự động quét và đồng bộ thư viện bài hát từ các phiên bản cũ đã cài đặt trên máy tính
  try {
    const syncRes = autoSyncPreviousVersionsLibrary({
      currentUserDataPath: userDataPath,
      appDataRoot: app.getPath('appData'),
      localAppDataRoot: process.env.LOCALAPPDATA,
      exeDir: path.dirname(app.getPath('exe')),
      saveAndBackupSync,
      safeWriteSync,
      migrateItem
    });
    if (syncRes && (syncRes.addedCount > 0 || syncRes.updatedCount > 0)) {
      pendingLibrarySyncNotification = syncRes;
      console.log(`[LibrarySync] Đã tự động đồng bộ: thêm ${syncRes.addedCount} bài mới, cập nhật ${syncRes.updatedCount} bài từ bản cũ.`);
    }
  } catch (syncErr) {
    console.warn('[LibrarySync] Không thể tự động đồng bộ bản cũ:', syncErr);
  }
  
  if (!fs.existsSync(bibleFilePath)) safeWriteSync(bibleFilePath, []);
  
  // Default Settings
  if (!fs.existsSync(settingsFilePath)) {
    globalSettings = {
      theme: 'light',
      gpuAcceleration: true,
      fontFamilySong: 'CMG Sans',
      fontFamilyBible: 'Times New Roman',
      fontSize: '80px',
      color: '#ffffff',
      fontWeight: 'bold',
      textAlign: 'center',
      verticalAlign: 'middle',
      textStrokeWidth: 5,
      textStrokeColor: '#000000',
      textMargin: { top: 0, right: 0, bottom: 0, left: 0 },
      textPadding: { top: 0, right: 0, bottom: 0, left: 0 },
      mediaPath: defaultMediaFolderPath,
      allowSingleDisplayLiveWindow: true,
      autoFitText: true,
      liveWindowUserBounds: null,
      liveDisplay: null,
      shortcuts: {
        nextSlide: 'ArrowRight',
        prevSlide: 'ArrowLeft',
        clearScreen: 'Escape'
      }
    };
    safeWriteSync(settingsFilePath, globalSettings);
  } else {
    try {
      globalSettings = JSON.parse(fs.readFileSync(settingsFilePath, 'utf8'));
      if (!globalSettings.mediaPath) {
        globalSettings.mediaPath = defaultMediaFolderPath;
      }
      if (typeof globalSettings.allowSingleDisplayLiveWindow !== 'boolean') {
        globalSettings.allowSingleDisplayLiveWindow = true;
      }
      if (typeof globalSettings.autoFitText !== 'boolean') {
        globalSettings.autoFitText = true;
      }
      globalSettings.liveWindowUserBounds = sanitizeLiveWindowBounds(globalSettings.liveWindowUserBounds);
      delete globalSettings.liveWindowBounds;   // khóa cũ: có thể đang giữ cỡ toàn màn hình sau khi rút TV
    } catch (e) {
      console.error('Failed to load settings:', e);
    }
  }
}

// Screen Live đè lên chính màn hình của cửa sổ điều khiển (1 màn hình, chưa cắm HDMI/máy chiếu) thì dễ chìm vào
// giao diện tối → live.html vẽ viền trắng dày. Khi Live đã nằm trên màn hình RIÊNG (đã cắm dây, chế độ mở rộng)
// thì tắt viền để không lọt lên màn chiếu. (Chế độ nhân bản màn hình HĐH chỉ báo 1 màn hình nên vẫn có viền.)
let liveFrameHintTimer = null;
function scheduleLiveFrameHint(ms = 300) {
  clearTimeout(liveFrameHintTimer);
  liveFrameHintTimer = setTimeout(updateLiveFrameHint, ms);
}
function updateLiveFrameHint() {
  if (!liveWindow || liveWindow.isDestroyed() || liveWindow.webContents.isDestroyed()) return;
  let overlap = false;
  try {
    if (screen.getAllDisplays().length <= 1) overlap = true;
    else if (mainWindow && !mainWindow.isDestroyed()) {
      overlap = screen.getDisplayMatching(liveWindow.getBounds()).id === screen.getDisplayMatching(mainWindow.getBounds()).id;
    }
  } catch (e) { overlap = false; }
  liveWindow.webContents.send('live-frame-hint', overlap);
}

function createLiveWindow(anchorRect = null) {
  liveAnchorBounds = anchorToScreenBounds(anchorRect) || liveAnchorBounds;
  if (liveWindow) {
    syncLiveWindowToPreferredDisplay('reuse-window', true);
    return;
  }

  const desired = computeDesiredLiveWindowState();
  if (!desired) return;
  liveWindowTargetDisplayId = desired.targetId;

  liveWindow = new BrowserWindow({
    x: desired.bounds.x,
    y: desired.bounds.y,
    width: desired.bounds.width,
    height: desired.bounds.height,
    frame: false,
    fullscreen: false,
    kiosk: false,
    simpleFullscreen: false,
    fullscreenable: true,
    alwaysOnTop: true,
    visibleOnAllWorkspaces: true,
    skipTaskbar: desired.skipTaskbar,
    autoHideMenuBar: true,
    hasShadow: false,
    show: false,
    backgroundColor: '#000000',
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
      backgroundThrottling: false, // màn hình Live phải luôn vẽ đủ khung hình dù bị che
      autoplayPolicy: 'no-user-gesture-required'
    }
  });

  liveWindow.setAlwaysOnTop(true, 'screen-saver');
  liveWindow.setVisibleOnAllWorkspaces(true, { visibleOnFullScreen: true });
  // Màn Live chỉ để chiếu (live.html không xử lý phím nào) nhưng vẫn là cửa sổ nhận focus được: mỗi lần
  // setFullScreen/moveTop (máy chiếu bật/tắt, cắm lại HDMI, đổi DPI…) Windows có thể chuyển focus sang nó,
  // còn cửa sổ điều khiển trông vẫn bình thường — bấm vào Edit Song không có con trỏ. Trả focus về ngay.
  liveWindow.on('focus', () => {
    setTimeout(() => {
      try {
        if (!mainWindow || mainWindow.isDestroyed() || !mainWindow.isVisible() || mainWindow.isMinimized()) return;
        if (!liveWindow || liveWindow.isDestroyed() || !liveWindow.isFocused()) return;
        // Chỉ trả lại khi focus vừa bị lấy từ CỬA SỔ CHÍNH; Live lấy từ app khác thì không kéo cửa sổ chính lên.
        if (Date.now() - mainWindowBlurAt > 1500) return;
        mainWindow.focus();
        if (!mainWindow.webContents.isDestroyed()) mainWindow.webContents.focus();
        setTimeout(() => ensurePageFocus('live-window-focus'), 60);
      } catch (e) {}
    }, 0);
  });
  liveWindow.setMenuBarVisibility(false);
  liveWindow.loadFile('live.html');

  // Chỉ nhớ vị trí/cỡ khi NGƯỜI DÙNG tự kéo (will-move/will-resize) ở chế độ một màn hình.
  // Windows tự dời cửa sổ toàn màn hình về laptop khi rút TV — không được lưu cỡ đó.
  let userDragging = false;
  const rememberUserBounds = () => {
    if (!userDragging || isApplyingLiveWindowState || !liveWindow || liveWindow.isDestroyed()) return;
    if (screen.getAllDisplays().length === 1 && !liveWindow.isFullScreen()) persistLiveWindowBounds(liveWindow.getBounds());
  };
  liveWindow.on('will-move', () => { userDragging = true; });
  liveWindow.on('will-resize', () => { userDragging = true; });
  liveWindow.on('move', rememberUserBounds);
  liveWindow.on('resize', rememberUserBounds);
  // Đang ở cửa sổ nhỏ trên máy: Esc tắt Screen Live.
  liveWindow.webContents.on('before-input-event', (event, input) => {
    if (input.type === 'keyDown' && input.key === 'Escape' && liveWindow && !liveWindow.isDestroyed() && !liveWindow.isFullScreen()) {
      event.preventDefault();
      liveWindow.destroy();
    }
  });
  // live.html sập -> đóng hẳn (bỏ màn đen kẹt trên TV), nút Live về trạng thái tắt để bật lại.
  liveWindow.webContents.on('render-process-gone', () => {
    if (liveWindow && !liveWindow.isDestroyed()) liveWindow.destroy();
  });
  liveWindow.on('move', () => scheduleLiveFrameHint(400));
  liveWindow.on('resize', () => scheduleLiveFrameHint(400));
  liveWindow.webContents.on('did-finish-load', () => scheduleLiveFrameHint(150));

  liveWindow.once('ready-to-show', () => {
    if (!liveWindow || liveWindow.isDestroyed()) return;
    syncLiveWindowToPreferredDisplay('ready-to-show', true);
    scheduleLiveFrameHint(500);
    if (mainWindow && !mainWindow.isDestroyed()) {
      mainWindow.webContents.send('live-window-opened');
    }
  });
  liveWindow.on('closed', () => {
    pptCoversLive = false;
    if (pptController) pptController.close();
    liveWindow = null;
    liveWindowTargetDisplayId = null;
    lastKnownMonitorCount = 0;
    lastKnownDisplayId = null;
    clearTimeout(liveWindowVerifyTimer);
    if (mainWindow && !mainWindow.isDestroyed()) {
      mainWindow.webContents.send('live-window-closed');
    }
  });
}

// ---- PowerPoint / WPS (mục Schedule "pptx", src/ppt/) ----
// Chương trình ngoài tự vẽ trình chiếu lên TV; app chỉ ra lệnh và xếp thứ tự cửa sổ: trình chiếu nằm trên Screen Live,
// bấm Clear hoặc chuyển mục thì Screen Live nổi lên lại.
let pptController = null;
let pptCoversLive = false;
let pptOpenHidden = false;

// Chỉ dùng cho test (bản chưa đóng gói): thay PowerShell bằng một script node giả.
const pptFakeHost = () => (!app.isPackaged && process.env.PFC_PPT_FAKE_HOST) || '';
const pptSupported = () => process.platform === 'win32' || !!pptFakeHost();

function getPptController() {
  if (pptController) return pptController;
  const fake = pptFakeHost();
  const script = path.join(__dirname.replace(/app\.asar(?=$|[\\/])/, 'app.asar.unpacked'), 'src', 'ppt', 'ppt-host.ps1');
  pptController = createPptController(fake
    ? { command: process.execPath, args: [fake], env: { ...process.env, ELECTRON_RUN_AS_NODE: '1' }, onEvent: onPptEvent, log: (m) => console.log('[PowerPoint]', m) }
    : {
      command: path.join(process.env.SystemRoot || 'C:\\Windows', 'System32', 'WindowsPowerShell', 'v1.0', 'powershell.exe'),
      args: ['-NoProfile', '-NonInteractive', '-STA', '-ExecutionPolicy', 'Bypass', '-File', script],
      onEvent: onPptEvent, log: (m) => console.log('[PowerPoint]', m)
    });
  return pptController;
}

function setPptCoversLive(covers) {
  pptCoversLive = covers;
  if (!liveWindow || liveWindow.isDestroyed()) return;
  liveWindow.setAlwaysOnTop(!covers, 'screen-saver');
  if (!covers) { try { liveWindow.moveTop(); } catch (e) {} }
}

// Hình từng slide (Preview/Live): PowerPoint/WPS xuất PNG vào userData/ppt-thumbs/<khóa theo tên+cỡ+giờ sửa>.
const PPT_THUMB_KEEP = 20;          // giữ hình của số bài gần nhất
const thumbJobs = new Map();        // khóa → { name, dir, source }
const thumbRoot = () => path.join(userDataPath, 'ppt-thumbs');
const thumbUrl = (dir, i) => pathToFileURL(path.join(dir, `slide-${i}.png`)).toString();

function thumbKey(file) {
  const st = fs.statSync(file);
  return require('crypto').createHash('sha1').update(`${path.basename(file)}|${st.size}|${st.mtimeMs}`).digest('hex').slice(0, 16);
}

function readThumbCache(dir) {
  try {
    const meta = JSON.parse(fs.readFileSync(path.join(dir, 'meta.json'), 'utf8'));
    const count = Math.min(PPT_MAX_SLIDES, Math.floor(Number(meta.count) || 0));
    const urls = [];
    for (let i = 1; i <= count; i++) {
      if (!fs.existsSync(path.join(dir, `slide-${i}.png`))) return null;
      urls.push(thumbUrl(dir, i));
    }
    return count ? { count, titles: Array.isArray(meta.titles) ? meta.titles.slice(0, count).map(String) : [], urls } : null;
  } catch (e) { return null; }
}

function startThumbJob(name, file) {
  const id = thumbKey(file);
  const dir = path.join(thumbRoot(), id);
  if (!thumbJobs.has(id)) {
    fs.mkdirSync(dir, { recursive: true });
    thumbJobs.set(id, { name, dir, source: '', count: 0, titles: [] });
  }
  return { id, dir, job: thumbJobs.get(id) };
}

function pruneThumbs() {
  try {
    const dirs = fs.readdirSync(thumbRoot()).map((d) => path.join(thumbRoot(), d))
      .filter((d) => !thumbJobs.has(path.basename(d)))
      .sort((a, b) => fs.statSync(b).mtimeMs - fs.statSync(a).mtimeMs);
    for (const d of dirs.slice(PPT_THUMB_KEEP)) fs.rmSync(d, { recursive: true, force: true });
  } catch (e) { /* chưa có thư mục hoặc đang bị giữ */ }
}

function sendPptEvent(event) {
  if (mainWindow && !mainWindow.isDestroyed()) mainWindow.webContents.send('ppt-event', event);
}

function finishThumbJob(id, ok, cancelled) {
  const job = thumbJobs.get(id);
  if (!job) return;
  thumbJobs.delete(id);
  try {
    if (job.source) fs.rmSync(job.source, { force: true });
    if (ok && job.count) fs.writeFileSync(path.join(job.dir, 'meta.json'), JSON.stringify({ count: job.count, titles: job.titles }));
  } catch (e) { console.warn('[PowerPoint] hình slide:', e.message); }
  sendPptEvent({ ev: 'thumbs-done', name: job.name, ok, cancelled });
  pruneThumbs();
}

function onPptThumbEvent(event) {
  if (event.ev === 'thumbs-done') { finishThumbJob(event.id, event.ok, event.cancelled); return; }
  const job = thumbJobs.get(event.id);
  if (!job) return;
  if (event.ev === 'thumbs') {
    job.count = Math.min(PPT_MAX_SLIDES, event.count);
    job.titles = event.titles;
    sendPptEvent({ ev: 'thumbs', name: job.name, count: job.count, titles: job.titles });
    if (!pptCoversLive) setTimeout(refocusMainWindow, 300);   // có bản mở hẳn cửa sổ khi đọc file
  } else if (event.index >= 1 && event.index <= job.count) {
    sendPptEvent({ ev: 'thumb', name: job.name, index: event.index, url: thumbUrl(job.dir, event.index) });
  }
}

function onPptEvent(event) {
  if (event.ev === 'thumbs' || event.ev === 'thumb' || event.ev === 'thumbs-done') { onPptThumbEvent(event); return; }
  if (event.ev === 'error' && event.code === 'host-failed') for (const id of [...thumbJobs.keys()]) finishThumbJob(id, false, false);
  if (event.ev === 'opened') {
    if (!pptOpenHidden) setPptCoversLive(true);
    setTimeout(refocusMainWindow, 300);   // PowerPoint vừa lấy bàn phím
  } else if (event.ev === 'closed' || (event.ev === 'error' && event.code !== 'command-failed')) {
    setPptCoversLive(false);
  }
  sendPptEvent(event);
}

// Renderer chỉ gửi TÊN file trong thư mục media.
function presentationFile(name) {
  if (ScheduleMedia.kindOf(name) !== 'pptx' || name !== path.basename(name)) return null;
  const full = path.join(getMediaFolderPath(), name);
  try { return fs.statSync(full).isFile() ? full : null; } catch (e) { return null; }
}

// Trình chiếu từ một BẢN SAO tạm: người dùng có thể đang mở bản trong thư mục media để sửa; nếu chiếu chính file đó,
// lúc đóng trình chiếu có thể đóng luôn cửa sổ soạn thảo và mất phần chưa lưu. Tên bản sao không trùng file nào đang mở.
function copyForShow(file) {
  const dir = path.join(userDataPath, 'ppt-show');
  fs.mkdirSync(dir, { recursive: true });
  for (const old of fs.readdirSync(dir)) {
    try { fs.unlinkSync(path.join(dir, old)); } catch (e) { /* bản đang chiếu còn bị giữ: lần sau xóa */ }
  }
  const ext = path.extname(file);
  const copy = path.join(dir, `${Date.now()}-${path.basename(file, ext).slice(0, 60)}${ext}`);
  fs.copyFileSync(file, copy);
  return copy;
}

// ---- Phụ đề dưới cho OBS (src/obs/) — cùng nội dung với Screen Live ----
let obsServer = null;
let obsWindow = null;
let obsError = '';

function obsSettings() {
  const o = (globalSettings && globalSettings.obsOutput) || {};
  return { enabled: o.enabled === true, band: o.band !== false, size: ['s', 'm', 'l'].includes(o.size) ? o.size : 'm' };
}

function getObsServer() {
  if (!obsServer) {
    obsServer = createObsServer({
      rootDir: __dirname,
      listCustomFonts: () => listCustomFonts().map((f) => ({ displayName: f.displayName, filePath: f.fullPath }))
    });
  }
  return obsServer;
}

async function applyObsSettings() {
  const s = obsSettings();
  const server = getObsServer();
  server.setOptions(s);
  obsError = '';
  if (s.enabled) {
    try { await server.start(); } catch (e) { obsError = (e && e.message) || 'Không mở được cổng'; }
  } else {
    if (obsWindow && !obsWindow.isDestroyed()) obsWindow.destroy();
    server.stop();
  }
}

function obsStatus() {
  const server = getObsServer();
  return { ...obsSettings(), running: server.running, url: server.url, clients: server.clientCount, windowOpen: !!(obsWindow && !obsWindow.isDestroyed()), error: obsError };
}

async function setObsSettings(patch) {
  const next = { ...obsSettings() };
  if (patch && typeof patch.enabled === 'boolean') next.enabled = patch.enabled;
  if (patch && typeof patch.band === 'boolean') next.band = patch.band;
  if (patch && ['s', 'm', 'l'].includes(patch.size)) next.size = patch.size;
  globalSettings = { ...(globalSettings || {}), obsOutput: next };
  if (settingsFilePath) safeWriteSync(settingsFilePath, globalSettings);
  await applyObsSettings();
  return obsStatus();
}

// Cửa sổ thường (kéo, đổi cỡ, đóng được) nền xanh — cho ai muốn quay bằng Window Capture thay vì Browser Source.
async function openObsWindow() {
  if (!obsSettings().enabled) await setObsSettings({ enabled: true });
  const server = getObsServer();
  if (!server.running) return obsStatus();
  if (obsWindow && !obsWindow.isDestroyed()) { obsWindow.focus(); return obsStatus(); }
  obsWindow = new BrowserWindow({
    width: 960,
    height: 540,
    useContentSize: true,
    title: 'Phụ đề dưới (OBS)',
    backgroundColor: '#00b140',
    autoHideMenuBar: true,
    webPreferences: { contextIsolation: true, nodeIntegration: false, sandbox: true, backgroundThrottling: false }
  });
  obsWindow.setMenuBarVisibility(false);
  obsWindow.on('closed', () => { obsWindow = null; });
  obsWindow.loadURL(server.url + '?chroma=1');
  return obsStatus();
}

// ---- Band Comm: the chat channel lives as a left sidebar INSIDE index.html
// (toggled by the "Channel" menu). The main process only runs the LAN comm
// server and relays messages to the operator renderer. See band-comm-plan.md §6. ----

// Fan an inbound envelope / presence / status out to the operator renderer.
function broadcastToRenderers(channel, payload) {
  if (mainWindow && !mainWindow.isDestroyed()) {
    try { mainWindow.webContents.send(channel, payload); } catch (e) {}
  }
}

function sendBandStatus(extra) {
  if (!commServer) return;
  const st = commServer.getStatus();
  st.operatorReplies = bandCommStore ? bandCommStore.load().operatorReplies : [];
  broadcastToRenderers('band-comm-status-changed', Object.assign(st, extra || {}));
}

// A system line for the operator sidebar feed only (not sent over WebSocket to phones).
function bandSystemLine(text) {
  broadcastToRenderers('band-comm-event', {
    id: 'sys-' + Date.now(), ts: Date.now(), type: 'system',
    from: { clientId: 'server', name: 'Hệ thống' },
    to: 'all', text: String(text || ''), meta: {}
  });
}

function bandStartupHint(err) {
  const code = err && err.code;
  if (code === 'EADDRINUSE') return `Cổng ${err.port || (bandCommStore && bandCommStore.load().port)} đang bận. Có thể app đang mở sẵn ở nơi khác, hoặc phần mềm khác giữ cổng. Đóng bớt rồi bấm Thử lại, hoặc đổi "port" trong band-comm.json.`;
  if (code === 'EACCES') return 'Hệ điều hành từ chối mở cổng này (cần quyền hoặc bị firewall chặn). Thử đổi "port" trong band-comm.json sang số > 1024, hoặc cho phép app qua Windows Firewall.';
  if (code === 'EADDRNOTAVAIL') return 'Không gán được địa chỉ mạng. Kiểm tra máy đã nối Wi-Fi/LAN chưa.';
  if (/admin secret/i.test(String(err && err.message || ''))) return 'Relay từ chối máy này vì chưa chứng minh được là CHỦ PHÒNG (khóa quản trị của máy khác với khóa đã ghim trên relay, và tài khoản đăng nhập không phải chủ phòng hoặc phiên đã hết hạn). Bấm "Đăng xuất / đổi tài khoản" bên dưới rồi đăng nhập lại bằng đúng email chủ phòng.';
  return 'Bấm Thử lại. Nếu vẫn lỗi, chép nội dung lỗi bên dưới để kiểm tra.';
}

// Start (or restart) kết nối tới relay, báo kết quả lên sidebar. Dùng cả lúc
// auto-start khi mở app lẫn khi bấm "Thử lại". GĐ2: không còn mDNS/tunnel —
// relay-client.js tự nối ra ngoài, không có gì để announce/tunnel cả.
async function startBandComm() {
  // Gate bắt buộc: KHÔNG khởi động Kênh Band nếu operator chưa đăng nhập
  // Cognito (band-comm-plan.md, operator-auth.js). Trước đây gate này chỉ
  // được thực thi ở lúc app boot (xem app.whenReady) — ipcMain.handle
  // 'band-comm-start' gọi thẳng hàm này không qua check, nên gọi IPC trực
  // tiếp (vd từ DevTools console) là bỏ qua được đăng nhập hoàn toàn. Kiểm
  // tra ngay trong hàm dùng chung này để MỌI caller đều bị chặn như nhau.
  if (!bandOperatorAuthStore || !bandOperatorAuthStore.isLoggedIn()) {
    const detail = { code: 'NOT_LOGGED_IN', message: 'Chưa đăng nhập tài khoản operator.', hint: 'Đăng nhập ở sidebar Kênh Band trước khi mở kênh.' };
    lastBandStartError = detail;
    return { running: false, error: detail };
  }
  initBandComm();
  try {
    const st = await commServer.start();
    lastBandStartError = null;
    sendBandStatus({ error: null });
    bandSystemLine(`Kênh đã sẵn sàng · phòng "${st.roomName || ''}"`);
    return commServer.getStatus();
  } catch (err) {
    const detail = {
      code: err && err.code || null,
      message: err && err.message || String(err),
      syscall: err && err.syscall || null,
      port: (err && err.port) ? err.port : null,
      hint: bandStartupHint(err)
    };
    lastBandStartError = detail;
    console.error('[BandComm] server failed to start:', detail);
    sendBandStatus({ error: detail });
    bandSystemLine(`Kênh KHÔNG khởi chạy được: ${detail.code || ''} ${detail.message}`);
    return { running: false, error: detail };
  }
}

let isShuttingDown = false;
// ---- Hỏi lưu Schedule chưa lưu trước khi thoát (đóng cửa sổ chính HOẶC app.quit từ menu) ----
// Hỏi renderer qua executeJavaScript (không thêm IPC mới): window.__scheduleIsDirty() do index.html cấp.
// Mọi lỗi/treo/renderer chết -> cho thoát (KHÔNG BAO GIỜ kẹt người dùng trong app).
let exitConfirmed = false;
let askingToSaveBeforeExit = false;
async function confirmSaveBeforeExit() {
  const win = mainWindow;
  if (exitConfirmed || isShuttingDown || !win || win.isDestroyed()) return true;
  try {
    const wc = win.webContents;
    if (wc.isDestroyed() || wc.isCrashed()) return true;
    const dirty = await Promise.race([
      wc.executeJavaScript('!!(window.__scheduleIsDirty && window.__scheduleIsDirty())', true),
      new Promise((resolve) => setTimeout(() => resolve(false), 2500))
    ]);
    if (!dirty) return true;
    const { response } = await dialog.showMessageBox(win, {
      type: 'question',
      buttons: ['Lưu', 'Không lưu', 'Hủy'],
      defaultId: 0,
      cancelId: 2,
      noLink: true,
      title: 'Lưu Schedule?',
      message: 'Schedule hiện tại có thay đổi chưa lưu.',
      detail: 'Bạn có muốn lưu trước khi thoát không?'
    });
    if (response === 2) return false;   // Hủy -> ở lại
    if (response === 1) return true;    // Không lưu -> thoát
    // Lưu: false = người dùng bấm Hủy ở hộp "Lưu thành…" hoặc lưu lỗi -> ở lại để họ chọn lại
    const saved = await wc.executeJavaScript('window.__saveScheduleForExit ? window.__saveScheduleForExit() : false', true);
    return !!saved;
  } catch (e) {
    console.warn('[App] Không hỏi được lưu Schedule trước khi thoát, cho thoát:', e && e.message);
    return true;
  }
}

// Trả focus bàn phím cho TRANG sau hộp thoại native / mở file từ ngoài: mainWindow.focus() chỉ lo cửa sổ,
// webContents.focus() mới đưa focus vào trang để ô nhập (lời bài hát, tên bài…) nhận phím ngay.
function refocusMainWindow() {
  try {
    if (mainWindow && !mainWindow.isDestroyed()) {
      mainWindow.focus();
      if (!mainWindow.webContents.isDestroyed()) mainWindow.webContents.focus();
    }
  } catch (e) {}
  ensurePageFocus('refocus', true);
}

// Lỗi Electron/Windows "popup Edit mở được nhưng bấm vào ô không có con trỏ": cửa sổ đang active, phía
// trình duyệt tưởng trang đã có focus (webContents.isFocused() = true) nhưng trong trang document.hasFocus()
// = false → webContents.focus() thành no-op, tự chữa ở v3.1.13 không ăn. Ở đây HỎI LẠI chính trang sau mỗi
// bước và leo thang tới khi trang thật sự có focus: (1) focus thường, (2) blurWebView + focusOnWebView ép
// chuyển trạng thái, (3) blur rồi focus lại cả cửa sổ (mẹo quen thuộc cho lỗi này sau hộp thoại native) —
// mức 3 làm cửa sổ chớp nên chỉ dùng khi người dùng vừa bấm vào trang / vừa đóng hộp thoại (allowHard).
let pageFocusHealing = null;
let mainWindowBlurAt = 0; // lúc cửa sổ chính mất focus gần nhất (để biết Live có vừa "cướp" focus của nó không)
const pageFocusStats = { runs: 0, healed: 0, failed: 0, lastLevel: 0, lastReason: '' };
function ensurePageFocus(reason, allowHard = false) {
  if (pageFocusHealing) return pageFocusHealing;
  const win = mainWindow;
  if (!win || win.isDestroyed() || win.webContents.isDestroyed() || !win.isVisible() || win.isMinimized()) return Promise.resolve(null);
  const wc = win.webContents;
  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
  const pageHasFocus = () => wc.executeJavaScript('document.hasFocus()', true).then((v) => v === true, () => null);
  const steps = [
    () => { win.focus(); wc.focus(); },
    () => { win.blurWebView(); win.focusOnWebView(); },
    () => {
      win.blur(); win.focus(); wc.focus();
      // Windows có thể từ chối đưa cửa sổ lên lại (foreground lock) → đừng để cửa sổ tụt ra sau app khác.
      setTimeout(() => { try { if (!win.isDestroyed() && !win.isFocused()) { win.show(); win.moveTop(); win.focus(); } } catch (e) {} }, 80);
    }
  ];
  pageFocusHealing = (async () => {
    // Chỉ chữa khi CỬA SỔ đang được chọn — không giành focus khi người dùng đã chuyển sang app khác.
    if (!win.isFocused()) return { ok: false, level: 0, skipped: 'window-not-focused' };
    const before = await pageHasFocus();
    if (before !== false) return { ok: before === true, level: 0 };
    pageFocusStats.runs++;
    const maxSteps = allowHard ? steps.length : steps.length - 1;
    for (let i = 0; i < maxSteps; i++) {
      if (win.isDestroyed() || wc.isDestroyed()) return null;
      try { steps[i](); } catch (e) {}
      await sleep(i === 2 ? 150 : 50);
      if ((await pageHasFocus()) === true) {
        pageFocusStats.healed++; pageFocusStats.lastLevel = i + 1; pageFocusStats.lastReason = reason;
        console.log(`[Focus] Trang mất focus bàn phím (${reason}) — đã chữa ở mức ${i + 1}.`);
        return { ok: true, level: i + 1 };
      }
    }
    pageFocusStats.failed++; pageFocusStats.lastLevel = -1; pageFocusStats.lastReason = reason;
    console.warn(`[Focus] Trang mất focus bàn phím (${reason}) — chưa chữa được sau ${maxSteps} mức.`);
    return { ok: false, level: maxSteps };
  })().finally(() => { pageFocusHealing = null; });
  return pageFocusHealing;
}

function cleanupAndExit() {
  if (isShuttingDown) return;
  isShuttingDown = true;
  console.log('[App] Dọn dẹp và tắt tiến trình hoàn toàn...');
  try {
    flushLiveWindowBounds();
  } catch (e) {}
  if (liveWindowSyncTimer) {
    try { clearTimeout(liveWindowSyncTimer); } catch (e) {}
    liveWindowSyncTimer = null;
  }
  try {
    stopBandComm();
  } catch (e) {}
  try { if (ytJob) ytJob.cancel(); } catch (e) {}
  try {
    if (obsWindow && !obsWindow.isDestroyed()) obsWindow.destroy();
    if (obsServer) obsServer.stop();
  } catch (e) {}
  if (liveWindow && !liveWindow.isDestroyed()) {
    try { liveWindow.destroy(); } catch (e) {}
    liveWindow = null;
  }
  if (mainWindow && !mainWindow.isDestroyed()) {
    try { mainWindow.destroy(); } catch (e) {}
    mainWindow = null;
  }
  for (const w of BrowserWindow.getAllWindows()) {
    try {
      if (!w.isDestroyed()) w.destroy();
    } catch (e) {}
  }
  const closingShow = pptController ? pptController.stop() : null;
  if (closingShow) closingShow.then(() => app.exit(0));
  else app.exit(0);
}

function stopBandComm() {
  if (commServer) {
    try { commServer.stop(); } catch (e) {}
  }
}

// Mã hóa token operator at-rest bằng DPAPI (Windows) / Keychain (macOS) qua Electron
// safeStorage. Chỉ dùng được sau app.whenReady() — initBandComm() chạy sau đó.
const operatorSecretBox = {
  available: () => { try { return safeStorage.isEncryptionAvailable(); } catch (e) { return false; } },
  encrypt: (str) => safeStorage.encryptString(str).toString('base64'),
  decrypt: (b64) => safeStorage.decryptString(Buffer.from(b64, 'base64'))
};

// Làm mới idToken của operator (qua identity /refresh) khi sắp/đã hết hạn. Lỗi mạng hay
// refresh token hết hạn thì bỏ qua: không xóa phiên (gate đăng nhập vẫn dựa refreshToken).
async function refreshOperatorSessionIfNeeded() {
  if (!bandOperatorAuthStore) return;
  const s = bandOperatorAuthStore.load();
  if (!s || !s.refreshToken || !s.email) return;
  if (s.idToken && s.expiresAt && Date.now() < s.expiresAt - 5 * 60 * 1000) return; // còn > 5 phút
  try {
    const r = await fetch(`${IDENTITY_API_BASE}/refresh`, {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: s.email, refreshToken: s.refreshToken }),
      signal: AbortSignal.timeout(10000)
    });
    if (!r.ok) return;
    const j = await r.json();
    if (!j || !j.idToken) return;
    bandOperatorAuthStore.save({
      email: s.email, idToken: j.idToken, accessToken: j.accessToken || s.accessToken, refreshToken: s.refreshToken,
      expiresAt: Date.now() + (Number(j.expiresIn) || 3600) * 1000
    });
  } catch (e) { /* offline / refresh token hết hạn: giữ nguyên phiên cũ */ }
}

function initBandComm() {
  if (commServer) return;
  bandCommStore = createBandCommStore(userDataPath, safeWriteSync, operatorSecretBox);
  bandOperatorAuthStore = createOperatorAuthStore(userDataPath, safeWriteSync, operatorSecretBox);
  commServer = createRelayClient({
    store: bandCommStore,
    operatorAuthStore: bandOperatorAuthStore,
    refreshOperatorSession: refreshOperatorSessionIfNeeded,
    onEvent: (env) => {
      broadcastToRenderers('band-comm-event', env);
      // Nudge the taskbar when a fresh band alert lands and the app is unfocused.
      if (env.type === 'alert' && env.from && env.from.clientId !== 'operator') {
        if (mainWindow && !mainWindow.isDestroyed() && !mainWindow.isFocused()) {
          try { mainWindow.flashFrame(true); } catch (e) {}
        }
      }
    },
    onPresence: (list) => broadcastToRenderers('band-comm-presence', list),
    // Chỉ mục thư viện bài hát cho /api/library (điện thoại soạn setlist).
    listBackgroundImages: listBackgroundImagesForCloud,
    makeBackgroundThumb: makeBackgroundThumbForCloud,
    getLibraryIndex: () => {
      try {
        const raw = JSON.parse(fs.readFileSync(songsFilePath, 'utf8') || '[]');
        return raw.map(migrateItem)
          .filter(s => s && s.title)
          .map(s => {
            const st = s.style || {};
            // Chỉ các trường đủ để web vẽ preview slide giống màn chiếu — KHÔNG
            // gửi nguyên style (boxStyle/textBox… to, không cần).
            const bgRef = (st.background && st.background.mediaName) || (s.lastBackground && s.lastBackground.mediaName) || null;
            return {
              id: s.id, title: s.title, lyrics: s.lyrics || '',
              style: {
                fontFamily: st.fontFamily, fontSize: st.fontSize, color: st.color,
                textAlign: st.textAlign, verticalAlign: st.verticalAlign,
                textStrokeWidth: st.textStrokeWidth, textStrokeColor: st.textStrokeColor
              },
              bg: bgRef,
              // bài vốn do thành viên tạo trên web (đã duyệt): web khử trùng với danh sách bài web
              webId: (s.origin && s.origin.webId) || null
            };
          });
      } catch (e) { return []; }
    },
    onSetlist: (sl) => {
      broadcastToRenderers('band-comm-setlist', sl);
      if (mainWindow && !mainWindow.isDestroyed() && !mainWindow.isFocused()) {
        try { mainWindow.flashFrame(true); } catch (e) {}
      }
    }
  });
}

function createWindow() {
  const appVer = `v${app.getVersion()}`;
  const baseTitle = `Presentation For Church - ${appVer}`;
  const fullBaseTitle = !app.isPackaged ? `${baseTitle} [DEV]` : baseTitle;

  const win = new BrowserWindow({
    width: 1400,
    height: 900,
    title: fullBaseTitle,
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
      backgroundThrottling: false, // không hạ tốc timer/vẽ khi cửa sổ bị che hay ở nền
      autoplayPolicy: 'no-user-gesture-required'
    }
  });

  mainWindow = win;
  // Tự chữa "cửa sổ vẽ bình thường, chuột trúng ô nhưng không gõ/không có con trỏ": sau hộp thoại native
  // (alert/confirm/dialog.*), cửa sổ lấy lại focus Win32 nhưng TRANG (webContents) vẫn chưa được nhận focus bàn phím.
  // Không tin webContents.isFocused() (chính nó có thể báo sai) — ensurePageFocus hỏi thẳng trang.
  win.on('focus', () => { setTimeout(() => ensurePageFocus('window-focus'), 0); });
  win.on('blur', () => { mainWindowBlurAt = Date.now(); });
  win.on('move', () => scheduleLiveFrameHint(600));
  win.setTitle(fullBaseTitle);
  win.on('page-title-updated', (e, title) => {
    e.preventDefault();
    if (!title || title === 'Presentation For Church' || title === 'easyworship-app') {
      win.setTitle(fullBaseTitle);
    } else {
      const cleanTitle = title.replace(/\s*[-—]\s*Presentation For Church.*$/i, '').trim();
      if (!cleanTitle || cleanTitle === 'Presentation For Church') {
        win.setTitle(fullBaseTitle);
      } else {
        win.setTitle(`${cleanTitle} - ${fullBaseTitle}`);
      }
    }
  });
  win.loadFile('index.html');
  setupMenu(win);

  // Đóng cửa sổ chính (nút X / Alt+F4): hỏi lưu nếu Schedule có thay đổi chưa lưu.
  win.on('close', (e) => {
    if (exitConfirmed || isShuttingDown) return;
    e.preventDefault();
    if (askingToSaveBeforeExit) return;
    askingToSaveBeforeExit = true;
    confirmSaveBeforeExit().then((ok) => { return ok; }, () => true).then((ok) => {
      askingToSaveBeforeExit = false;
      if (ok) { exitConfirmed = true; if (!win.isDestroyed()) win.close(); }
    });
  });
  // Tắt máy/đăng xuất Windows: không được chặn.
  win.on('session-end', () => { exitConfirmed = true; });

  // Push a queued .bcsch again once the page is up (covers the launch-with-file
  // case even if the renderer wired its listener after the first send).
  win.webContents.on('did-finish-load', () => {
    if (scheduleToOpen && mainWindow && !mainWindow.isDestroyed()) {
      mainWindow.webContents.send('open-schedule-file', scheduleToOpen);
      scheduleToOpen = null;
    }
    if (pendingLibrarySyncNotification && !win.isDestroyed()) {
      win.webContents.send('library-sync-notification', pendingLibrarySyncNotification);
      pendingLibrarySyncNotification = null;
    }
  });

  // The operator window is the app itself. Closing it must shut everything
  // down — including the Screen Live window on the projector — so the user
  // never has to kill a stray process from Task Manager.
  win.on('closed', () => {
    if (mainWindow === win) {
      const remaining = BrowserWindow.getAllWindows().filter(w => w !== liveWindow && w !== obsWindow && w !== win && !w.isDestroyed());
      mainWindow = remaining.length > 0 ? remaining[0] : null;
    }
    const openWindows = BrowserWindow.getAllWindows().filter(w => w !== liveWindow && w !== obsWindow && !w.isDestroyed());
    if (openWindows.length === 0) {
      cleanupAndExit();
    }
  });
}

function sendMenuAction(win, action) {
  const targetWin = BrowserWindow.getFocusedWindow() || win || mainWindow;
  if (targetWin && !targetWin.isDestroyed()) {
    targetWin.webContents.send('menu-action', action);
  }
}

// Nhãn menu hệ điều hành khi ngôn ngữ = 'en' (khóa = nhãn tiếng Việt). Không có trong bảng → giữ nguyên.
const MENU_EN = {
  'Tạo Schedule mới': 'New Schedule', 'Mở Schedule...': 'Open Schedule...', 'Lưu Schedule': 'Save Schedule',
  'Tạo Bài hát mới': 'New Song', 'Nhập bài hát / Kinh Thánh...': 'Import Songs / Bible...', 'Nhập Media...': 'Import Media...',
  'Tải file mẫu định dạng nhập dữ liệu...': 'Download data import template...', 'Sao lưu thư viện ra file...': 'Back up library to file...',
  'Đồng bộ thư viện từ bản cũ...': 'Sync library from an older version...', 'Thêm vào Schedule': 'Add to Schedule',
  'Bật/Tắt màn hình Live': 'Toggle Live window', 'Xóa màn hình Live': 'Clear Live screen', 'Cửa sổ mới': 'New Window',
  'Cài đặt...': 'Settings...', 'Thoát ứng dụng': 'Quit', 'Kênh Band (sidebar)': 'Band Channel (sidebar)', 'Trợ giúp': 'Help',
  'Chính sách riêng tư': 'Privacy Policy', 'Liên hệ hỗ trợ': 'Contact Support'
};
function translateMenuTemplate(items, lang) {
  if (lang !== 'en' || !Array.isArray(items)) return items;
  for (const it of items) {
    if (it && typeof it.label === 'string' && Object.prototype.hasOwnProperty.call(MENU_EN, it.label)) it.label = MENU_EN[it.label];
    if (it && Array.isArray(it.submenu)) translateMenuTemplate(it.submenu, lang);
  }
  return items;
}

function setupMenu(win) {
  const template = [
    {
      label: 'File',
      // Nhóm theo chức năng. Phím tắt và hành động giữ nguyên như trước; tên khớp bảng lệnh trong app.
      submenu: [
        // Lịch trình (Schedule)
        { label: 'Tạo Schedule mới', click: () => sendMenuAction(win, 'new-schedule') },
        { label: 'Mở Schedule...', click: () => sendMenuAction(win, 'open-schedule') },
        { label: 'Lưu Schedule', accelerator: 'CmdOrCtrl+S', click: () => sendMenuAction(win, 'save-schedule') },
        { type: 'separator' },
        // Thư viện: tạo / nhập dữ liệu
        { label: 'Tạo Bài hát mới', click: () => sendMenuAction(win, 'new-song') },
        { label: 'Nhập bài hát / Kinh Thánh...', accelerator: 'CmdOrCtrl+O', click: () => sendMenuAction(win, 'import-file') },
        { label: 'Nhập Media...', click: () => sendMenuAction(win, 'import-media') },
        { label: 'Tải file mẫu định dạng nhập dữ liệu...', click: () => sendMenuAction(win, 'export-import-templates') },
        { type: 'separator' },
        // Thư viện: sao lưu / khôi phục
        { label: 'Sao lưu thư viện ra file...', click: () => sendMenuAction(win, 'export-songs') },
        { label: 'Đồng bộ thư viện từ bản cũ...', click: () => sendMenuAction(win, 'sync-previous-library') },
        { type: 'separator' },
        // Trình chiếu
        { label: 'Thêm vào Schedule', accelerator: 'CmdOrCtrl+Shift+A', click: () => sendMenuAction(win, 'add-selected-to-schedule') },
        { label: 'Bật/Tắt màn hình Live', accelerator: 'CmdOrCtrl+L', click: () => sendMenuAction(win, 'toggle-live-window') },
        { label: 'Xóa màn hình Live', accelerator: 'CmdOrCtrl+H', click: () => sendMenuAction(win, 'clear-live') },
        { type: 'separator' },
        // Ứng dụng
        { label: 'Cửa sổ mới', accelerator: 'CmdOrCtrl+Shift+N', click: () => createWindow() },
        { label: 'Cài đặt...', accelerator: 'CmdOrCtrl+Shift+P', click: () => sendMenuAction(win, 'open-settings') },
        { type: 'separator' },
        { label: 'Thoát ứng dụng', accelerator: 'CmdOrCtrl+Q', click: () => cleanupAndExit() }
      ]
    },
    {
      label: 'Edit',
      submenu: [{ role: 'undo' }, { role: 'redo' }, { type: 'separator' }, { role: 'cut' }, { role: 'copy' }, { role: 'paste' }]
    },
    {
      label: 'View',
      submenu: [{ role: 'reload' }, { role: 'forceReload' }, { role: 'toggleDevTools' }, { type: 'separator' }, { role: 'resetZoom' }, { role: 'zoomIn' }, { role: 'zoomOut' }]
    },
    {
      label: 'Channel',
      submenu: [
        { label: 'Kênh Band (sidebar)', accelerator: 'CmdOrCtrl+Shift+B', click: () => {
          const targetWin = BrowserWindow.getFocusedWindow() || win || mainWindow;
          if (targetWin && !targetWin.isDestroyed()) targetWin.webContents.send('band-comm-toggle-panel');
        } }
      ]
    },
    {
      label: 'Trợ giúp',
      submenu: [
        { label: 'Chính sách riêng tư', click: () => openExternalSafe('https://worship-official.link/privacy') },
        { label: 'Liên hệ hỗ trợ', click: () => openExternalSafe('mailto:tdtp2005@gmail.com') }
      ]
    }
  ];
  translateMenuTemplate(template, globalSettings && globalSettings.language === 'en' ? 'en' : 'vi');
  const menu = Menu.buildFromTemplate(template);
  Menu.setApplicationMenu(menu);
}

// 4. App Lifecycle

// --- Open a .bcsch schedule file passed on the command line / by the OS ---
// Windows & Linux: the path is an argv entry when the file is double-clicked.
// macOS: the `open-file` event (can fire before `ready`).
//
// Timing is race-prone (did-finish-load vs. the renderer wiring its IPC
// listeners), so we do BOTH: stash the parsed file in `scheduleToOpen` for the
// renderer to pull on startup via 'get-pending-schedule', AND push it live for
// the already-running case (second-instance).
let scheduleToOpen = null;

function findSchedulePathInArgv(argv) {
  return (argv || []).find(a =>
    typeof a === 'string' && a.toLowerCase().endsWith('.bcsch') && fs.existsSync(a)
  ) || null;
}

function deliverSchedulePath(p) {
  if (!p) return;
  let data;
  try {
    data = JSON.parse(fs.readFileSync(p, 'utf8'));
  } catch (e) {
    console.error('[Schedule] cannot read', p, e);
    if (mainWindow && !mainWindow.isDestroyed()) {
      dialog.showMessageBox(mainWindow, { type: 'error', message: 'Không đọc được file lịch trình:\n' + p, detail: String(e && e.message || e) });
    }
    return;
  }
  console.log('[Schedule] queued from file:', p);
  approvePath(approvedSchedulePaths, p);
  scheduleToOpen = { filePath: p, data };
  if (mainWindow && !mainWindow.isDestroyed()) {
    mainWindow.webContents.send('open-schedule-file', scheduleToOpen);
    scheduleToOpen = null; // consumed; don't clobber edits on a later reload
  }
}

// Hỗ trợ chế độ multi-instance nếu người dùng muốn mở nhiều bản chạy song song:
// Ví dụ: "Presentation For Church.exe" --multi-instance hoặc --instance=2
let instanceId = null;
for (const arg of process.argv) {
  if (typeof arg === 'string') {
    if (arg === '--multi-instance' || arg === '--new-instance') {
      instanceId = '2';
    } else if (arg.startsWith('--instance=')) {
      instanceId = arg.split('=')[1] || '2';
    }
  }
}

if (instanceId) {
  const multiAppName = `${app.name || 'easyworship-app'}-instance-${instanceId}`;
  app.name = multiAppName;
  const multiUserData = path.join(app.getPath('appData'), multiAppName);
  try { fs.mkdirSync(multiUserData, { recursive: true }); } catch (e) {}
  app.setPath('userData', multiUserData);
}

// Chạy redirect userData từ datadir.json TRƯỚC requestSingleInstanceLock
// để Chromium lockfile nằm đúng vào thư mục dữ liệu thực tế.
const pendingUserDataPrompt = (!instanceId && app.isPackaged) ? applyStoredUserDataLocation() : null;

// Single instance: a second launch (e.g. double-clicking another .bcsch) must
// reuse this window, not spin up a rival process that fights over userData /
// the comm-server port.
const hasInstanceLock = app.requestSingleInstanceLock();
if (!hasInstanceLock) {
  app.quit();
} else {
  app.on('second-instance', (_e, argv) => {
    if (mainWindow && !mainWindow.isDestroyed()) {
      if (mainWindow.isMinimized()) mainWindow.restore();
      mainWindow.show();
      mainWindow.focus();
    } else {
      createWindow();
    }
    deliverSchedulePath(findSchedulePathInArgv(argv));
    setTimeout(refocusMainWindow, 300); // sau khi renderer nhận file Schedule
  });
  app.on('open-file', (e, p) => { e.preventDefault(); deliverSchedulePath(p); });
  deliverSchedulePath(findSchedulePathInArgv(process.argv));
}

bootstrapGpuAccelerationPreference();

// Chống "giao diện đứng / không bấm được / không vẽ lại" trên một số máy (máy ảo, điều khiển từ xa, nhiều màn hình,
// driver đồ họa lạ): Chromium tự đoán cửa sổ đang BỊ CHE rồi ngừng vẽ + giảm tốc timer, nên cửa sổ vẫn nhìn thấy
// nhưng không phản hồi chuột/phím cho tới khi kéo/đổi cỡ cửa sổ. Với phần mềm trình chiếu càng không được phép: màn
// hình Live chạy video/slide trên máy chiếu. Tắt hẳn việc đoán che khuất và việc hạ ưu tiên renderer nền.
app.commandLine.appendSwitch('disable-features', 'CalculateNativeWinOcclusion');
app.commandLine.appendSwitch('disable-renderer-backgrounding');
app.commandLine.appendSwitch('disable-backgrounding-occluded-windows');

app.whenReady().then(() => {
  if (!hasInstanceLock) return; // a rival instance — we're already quitting
  installPermissionPolicy();
  promptUserDataLocationIfNeeded(pendingUserDataPrompt);
  initializeData();
  // Band Comm: server auto-starts in the background (see band-comm-plan.md B1)
  // — TRỪ khi chưa đăng nhập operator (gate bắt buộc cho MỌI bản cài, xem
  // operator-auth.js). Chưa đăng nhập thì KHÔNG có server/QR/tunnel nào khởi
  // động cả — sidebar tự hiện màn đăng nhập khi operator bấm mở Channel
  // (band-operator-auth-status IPC).
  // Result is reported to the operator sidebar via band-comm-status-changed +
  // a system feed line; the sidebar also re-reads state via band-comm-status.
  initBandComm();
  if (bandOperatorAuthStore.isLoggedIn()) {
    startBandComm();
  }
  screen.on('display-added', () => onDisplaysChanged('display-added'));
  screen.on('display-removed', () => onDisplaysChanged('display-removed'));
  screen.on('display-metrics-changed', () => onDisplaysChanged('display-metrics-changed'));
  applyObsSettings().catch((e) => console.error('[OBS]', e.message));

  // Register app-media:// protocol to serve local media files
  protocol.handle('app-media', (request) => {
    try {
      const match = request.url.match(/^app-media:\/\/+(.+)$/);
      if (!match) return new Response('Invalid URL', { status: 400 });
      const fileName = decodeURIComponent(match[1]).split(/[?#]/)[0].replace(/\/+$/, '');
      const mediaRoot = path.resolve(getMediaFolderPath());
      const fullPath = path.resolve(path.join(mediaRoot, fileName));
      // background.mediaName trong file .bcsch (lịch trình, người dùng chia sẻ
      // qua email/USB giữa các máy) không được validate nội dung — chặn "../"
      // thoát ra ngoài thư mục media, không chỉ dựa vào path.join().
      if (fullPath !== mediaRoot && !fullPath.startsWith(mediaRoot + path.sep)) {
        return new Response('Forbidden', { status: 403 });
      }
      if (!fs.existsSync(fullPath) || !fs.statSync(fullPath).isFile()) return new Response('Not Found', { status: 404 });
      return net.fetch(pathToFileURL(fullPath).toString());
    } catch (e) { return new Response('Error', { status: 500 }); }
  });

  // --- IPC Handlers ---
  ipcMain.handle('get-app-version', () => app.getVersion());
  // Thanh menu tùy biến (skin giao diện): trang tự vẽ thanh menu, ẩn thanh gốc của HĐH; nút bấm mở submenu THẬT của menu ứng dụng.
  ipcMain.handle('app-menu-labels', () => {
    const m = Menu.getApplicationMenu();
    return m ? m.items.map((i) => String(i.label)) : [];
  });
  ipcMain.handle('app-menu-popup', (event, args) => {
    const m = Menu.getApplicationMenu();
    const idx = Number(args && args.index);
    const item = m && Number.isInteger(idx) ? m.items[idx] : null;
    const w = BrowserWindow.fromWebContents(event.sender);
    if (!item || !item.submenu || !w || w.isDestroyed()) return false;
    item.submenu.popup({ window: w, x: Math.round(Number(args.x) || 0), y: Math.round(Number(args.y) || 0) });
    return true;
  });
  ipcMain.handle('app-menu-custom', (event, on) => {
    const w = BrowserWindow.fromWebContents(event.sender);
    if (w && !w.isDestroyed()) w.setMenuBarVisibility(!on);   // accelerator của menu vẫn hoạt động khi thanh gốc bị ẩn
    return true;
  });
  // Renderer phát hiện trang không có focus bàn phím lúc người dùng bấm chuột / vừa đóng alert-confirm → xin lấy lại.
  ipcMain.handle('refocus-page', async () => {
    if (!mainWindow || mainWindow.isDestroyed()) return null;
    if (!mainWindow.isFocused()) { try { mainWindow.focus(); } catch (e) {} } // người dùng vừa bấm vào cửa sổ này
    const r = await ensurePageFocus('renderer', true);
    return Object.assign({ win: mainWindow.isFocused(), page: mainWindow.webContents.isFocused() }, r || {}, { stats: pageFocusStats });
  });
  ipcMain.handle('select-folder', async () => {
    const r = await dialog.showOpenDialog({ properties: ['openDirectory'] });
    if (!r.canceled && r.filePaths.length > 0) {
      approvePath(approvedMediaFolders, r.filePaths[0]);
      return r.filePaths[0];
    }
    return null;
  });

  ipcMain.handle('load-settings', () => {
    try {
      if (fs.existsSync(settingsFilePath)) {
        return JSON.parse(fs.readFileSync(settingsFilePath, 'utf8'));
      }
    } catch (e) {
      console.error('Failed to load settings:', e);
    }
    return null;
  });

  ipcMain.handle('load-system-fonts', () => {
    return listSystemFonts();
  });

  ipcMain.handle('load-style-templates', () => {
    return loadStyleTemplatesSync().templates;
  });

  ipcMain.handle('save-style-template', (event, payload) => {
    try {
      console.log('[Templates] Saving style template:', payload ? payload.name : 'null');
      const template = payload && typeof payload === 'object' ? { ...payload } : {};
      if (!template.id) template.id = `tpl-${Date.now()}-${Math.random().toString(16).slice(2, 8)}`;
      template.name = String(template.name || '').trim();
      if (!template.name) return { success: false, error: 'Tên template không được để trống.' };
      template.scope = ['song', 'bible', 'both'].includes(template.scope) ? template.scope : 'both';
      template.style = template.style && typeof template.style === 'object' ? template.style : {};

      const store = loadStyleTemplatesSync();
      const existingIndex = store.templates.findIndex(item => item.id === template.id);
      if (existingIndex >= 0) store.templates[existingIndex] = template;
      else store.templates.push(template);
      saveStyleTemplatesSync(store);
      return { success: true, template, templates: store.templates };
    } catch (e) {
      console.error('[Templates] Save failed:', e);
      return { success: false, error: e.message || 'Save failed' };
    }
  });

  ipcMain.handle('delete-style-template', (event, templateId) => {
    try {
      const id = String(templateId || '').trim();
      const store = loadStyleTemplatesSync();
      store.templates = store.templates.filter(item => item.id !== id);
      saveStyleTemplatesSync(store);
      return { success: true, templates: store.templates };
    } catch (e) {
      console.error('[Templates] Delete failed:', e);
      return { success: false, error: e.message || 'Delete failed' };
    }
  });

  ipcMain.handle('duplicate-style-template', (event, templateId) => {
    try {
      const id = String(templateId || '').trim();
      const store = loadStyleTemplatesSync();
      const original = store.templates.find(item => item.id === id);
      if (!original) return { success: false, error: 'Không tìm thấy template để nhân bản.' };
      const duplicate = {
        ...original,
        id: `tpl-${Date.now()}-${Math.random().toString(16).slice(2, 8)}`,
        name: `${original.name} Copy`
      };
      store.templates.push(duplicate);
      saveStyleTemplatesSync(store);
      return { success: true, template: duplicate, templates: store.templates };
    } catch (e) {
      console.error('[Templates] Duplicate failed:', e);
      return { success: false, error: e.message || 'Duplicate failed' };
    }
  });

  ipcMain.handle('load-custom-fonts', () => {
    return listCustomFonts();
  });

  ipcMain.handle('import-custom-font', async () => {
    try {
      const result = await dialog.showOpenDialog({
        properties: ['openFile'],
        filters: [{ name: 'Fonts', extensions: ['ttf', 'otf'] }]
      });
      if (result.canceled || !result.filePaths.length) return null;
      const sourcePath = result.filePaths[0];
      const format = getSupportedFontFormat(sourcePath);
      if (!format) {
        return { success: false, error: 'Chỉ hỗ trợ font .ttf hoặc .otf.' };
      }

      const baseName = path.basename(sourcePath);
      const fileName = `${Date.now()}-${baseName}`;
      const displayName = sanitizeFontDisplayName(path.basename(baseName, path.extname(baseName)));
      const registry = loadCustomFontsRegistrySync();
      if (registry.fonts.some(font => sanitizeFontDisplayName(font.displayName) === displayName)) {
        return { success: false, error: 'Đã tồn tại một font custom có cùng tên hiển thị.' };
      }

      const targetPath = path.join(customFontsDir, fileName);
      fs.copyFileSync(sourcePath, targetPath);
      const font = {
        id: `font-${Date.now()}-${Math.random().toString(16).slice(2, 8)}`,
        displayName,
        fileName,
        format
      };
      registry.fonts.push(font);
      saveCustomFontsRegistrySync(registry);

      if (liveWindow && !liveWindow.isDestroyed()) {
        liveWindow.webContents.send('live-refresh-custom-fonts');
      }

      return {
        success: true,
        font: {
          ...font,
          fullPath: targetPath,
          url: pathToFileURL(targetPath).toString()
        }
      };
    } catch (e) {
      console.error('[Fonts] Import failed:', e);
      return { success: false, error: e.message || 'Import failed' };
    }
  });

  ipcMain.handle('save-settings', (event, data) => {
    try {
      const incoming = data && typeof data === 'object' ? { ...data } : {};
      // mediaPath là gốc của app-media:// — renderer không được tự đặt thành thư mục
      // bất kỳ (vd ổ C:) để đọc file tùy ý; chỉ nhận giá trị hiện tại hoặc thư mục
      // vừa chọn qua dialog select-folder.
      if (typeof incoming.mediaPath === 'string' && incoming.mediaPath) {
        const cur = globalSettings && globalSettings.mediaPath;
        const unchanged = !!cur && normalizeFsPath(cur) === normalizeFsPath(incoming.mediaPath);
        if (!unchanged && !isApprovedPath(approvedMediaFolders, incoming.mediaPath)) {
          console.warn('[security] save-settings từ chối mediaPath chưa qua dialog:', incoming.mediaPath);
          incoming.mediaPath = cur || '';
        }
      }
      // Vị trí cửa sổ Live do main quản lý: renderer giữ bản cũ, không được ghi đè.
      incoming.liveWindowUserBounds = sanitizeLiveWindowBounds(globalSettings.liveWindowUserBounds);
      delete incoming.liveWindowBounds;
      if (globalSettings.obsOutput) incoming.obsOutput = globalSettings.obsOutput; else delete incoming.obsOutput;
      const displayPrefChanged = JSON.stringify(incoming.liveDisplay || null) !== JSON.stringify(globalSettings.liveDisplay || null);
      const prevLang = globalSettings && globalSettings.language === 'en' ? 'en' : 'vi';
      globalSettings = incoming; // Update local copy
      safeWriteSync(settingsFilePath, globalSettings);
      if (displayPrefChanged) scheduleLiveWindowSync('display-preference', true, 50);
      // Đổi ngôn ngữ → dựng lại menu hệ điều hành (File/Edit/View/Channel/Trợ giúp) theo ngôn ngữ mới
      if ((incoming.language === 'en' ? 'en' : 'vi') !== prevLang && mainWindow && !mainWindow.isDestroyed()) setupMenu(mainWindow);
      return { success: true };
    } catch (e) {
      console.error('Failed to save settings:', e);
      return { success: false, error: e.message };
    }
  });

  ipcMain.handle('load-songs', () => {
    try {
      const items = JSON.parse(fs.readFileSync(songsFilePath, 'utf8') || '[]');
      return items.map(migrateItem);
    } catch (e) { return []; }
  });

  ipcMain.handle('load-bible', () => {
    try {
      const items = JSON.parse(fs.readFileSync(bibleFilePath, 'utf8') || '[]');
      return items.map(migrateItem);
    } catch (e) { return []; }
  });

  ipcMain.handle('load-bible-xml', () => {
    try {
      const p = resolveBibleXmlPath(defaultBibleXmlName) || resolveBibleXmlPath('Bible_Vietnamese.xml');
      if (p && fs.existsSync(p)) {
        return fs.readFileSync(p, 'utf8');
      }
      return null;
    } catch (e) {
      return null;
    }
  });



  ipcMain.handle('load-bible-versions', () => {
    try {
      return listBibleXmlFilesForManager();
    } catch (e) { return []; }
  });

  ipcMain.handle('load-bible-version-manager-list', () => {
    try {
      return listBibleXmlFilesForManager();
    } catch (e) {
      console.error('[Bible] Failed to load manager list:', e);
      return [];
    }
  });

  ipcMain.handle('import-bible-version', async () => {
    try {
      const r = await dialog.showOpenDialog({ 
        properties: ['openFile'], 
        filters: [{ name: 'Bible XML', extensions: ['xml'] }] 
      });
      if (!r.canceled && r.filePaths.length > 0) {
        const src = r.filePaths[0];
        if (path.extname(src).toLowerCase() !== '.xml') {
          return { success: false, error: 'Chỉ hỗ trợ file XML cho bản dịch Kinh Thánh.' };
        }
        const name = normalizeBibleFileName(path.basename(src));
        const dest = path.join(userBibleDataPath, name);
        if (fs.existsSync(dest) && path.resolve(src) !== path.resolve(dest)) {
          return { success: false, error: 'Đã tồn tại một bản dịch có cùng tên file XML.' };
        }
        // Kiểm tra TRƯỚC khi chép: file lạ/không đúng định dạng không được vào thư mục dữ liệu.
        let srcSize = 0;
        try { srcSize = fs.statSync(src).size; } catch (e) { return { success: false, error: 'Không đọc được file đã chọn.' }; }
        if (srcSize > MAX_BIBLE_XML_BYTES) return { success: false, error: 'File quá lớn (giới hạn 60 MB).' };
        const verdict = validateBibleXmlText(fs.readFileSync(src, 'utf8'));
        if (!verdict.ok) return { success: false, error: verdict.error };
        if (path.resolve(src) !== path.resolve(dest)) {
          fs.copyFileSync(src, dest);
        }
        let language = 'unknown';
        try {
          const sample = fs.readFileSync(dest, 'utf8').slice(0, 2000);
          language = detectBibleLanguage(sample, name);
        } catch (e) {
          // ignore
        }
        updateBibleVersionMeta(name, {
          displayName: getBibleVersionDisplayName(name, language),
          language,
          source: 'user',
          hidden: false
        });
        return {
          success: true,
          name: name.replace(/\.xml$/i, '').replace(/_/g, ' '),
          displayName: getBibleVersionDisplayName(name, language),
          language,
          fileName: name,
          source: 'user'
        };
      }
      return { success: false, error: 'No file selected' };
    } catch (e) {
      console.error('[Bible] Import failed:', e);
      return { success: false, error: e.message || 'Import failed' };
    }
  });

  ipcMain.handle('rename-bible-version', (event, payload) => {
    try {
      const fileName = normalizeBibleFileName(payload && payload.fileName);
      const displayName = String(payload && payload.displayName || '').trim();
      if (!fileName) return { success: false, error: 'Thiếu fileName.' };
      if (!displayName) return { success: false, error: 'Tên phiên bản không được để trống.' };
      const existing = listBibleXmlFilesForManager().find(item => item.fileName === fileName);
      if (!existing) return { success: false, error: 'Không tìm thấy bản dịch cần sửa.' };

      let language = detectBibleLanguage('', fileName);
      try {
        const sample = fs.readFileSync(existing.fullPath, 'utf8').slice(0, 2000);
        const detected = detectBibleLanguage(sample, fileName);
        if (detected !== 'unknown') language = detected;
      } catch (e) {}

      updateBibleVersionMeta(fileName, {
        displayName,
        language,
        source: existing.source,
        hidden: false
      });
      return { success: true };
    } catch (e) {
      console.error('[Bible] Rename failed:', e);
      return { success: false, error: e.message || 'Rename failed' };
    }
  });

  ipcMain.handle('delete-bible-version', (event, payload) => {
    try {
      const fileName = normalizeBibleFileName(payload && payload.fileName);
      if (!fileName) return { success: false, error: 'Thiếu fileName.' };
      const existing = listBibleXmlFilesForManager().find(item => item.fileName === fileName);
      if (!existing) return { success: false, error: 'Không tìm thấy bản dịch cần xoá.' };

      if (existing.source === 'user') {
        try {
          if (fs.existsSync(existing.fullPath)) {
            fs.unlinkSync(existing.fullPath);
          }
        } catch (e) {
          return { success: false, error: 'Không thể xóa file XML của bản dịch.' };
        }
        removeBibleVersionMeta(fileName);
      } else {
        updateBibleVersionMeta(fileName, { hidden: true });
      }

      // Cleanup registry
      const registry = loadBibleVersionRegistrySync();
      if (Array.isArray(registry.order)) {
        registry.order = registry.order.filter(f => f !== fileName);
      }
      if (registry.defaultVersion === fileName) {
        registry.defaultVersion = null;
      }
      saveBibleVersionRegistrySync(registry);

      removeBibleVersionCache(fileName);
      
      let fallbackFileName = null;
      const remaining = listBibleXmlFilesForManager();
      if (remaining.length > 0) {
        fallbackFileName = remaining[0].fileName;
      }

      return { success: true, fallbackFileName };
    } catch (error) {
      console.error('[Bible] Failed to delete version:', error);
      return { success: false, error: error.message };
    }
  });

  ipcMain.handle('set-default-bible-version', (event, payload) => {
    console.log('[Bible] Setting default version:', payload);
    try {
      const fileName = normalizeBibleFileName(payload && payload.fileName);
      if (!fileName) return { success: false, error: 'Missing fileName' };
      const registry = loadBibleVersionRegistrySync();
      registry.defaultVersion = fileName;
      saveBibleVersionRegistrySync(registry);
      console.log('[Bible] Default version saved:', fileName);
      return { success: true };
    } catch (error) {
      console.error('[Bible] Failed to set default version:', error);
      return { success: false, error: error.message };
    }
  });

  ipcMain.handle('save-bible-version-order', (event, payload) => {
    console.log('[Bible] Saving version order:', payload);
    try {
      const order = payload && payload.order;
      if (!Array.isArray(order)) return { success: false, error: 'Invalid order data.' };
      const registry = loadBibleVersionRegistrySync();
      registry.order = order;
      saveBibleVersionRegistrySync(registry);
      console.log('[Bible] Version order saved.');
      return { success: true };
    } catch (error) {
      console.error('[Bible] Failed to save order:', error);
      return { success: false, error: error.message };
    }
  });

  ipcMain.handle('load-bible-parsed', (event, fileName) => {
    const xmlName = normalizeBibleFileName(fileName || defaultBibleXmlName);
    const cacheName = `bible-cache-${xmlName.replace(/[^a-zA-Z0-9.-]/g, '_')}.json`;
    const cachePath = path.join(userDataPath, cacheName);
    const xmlPath = resolveBibleXmlPath(xmlName);
    const sourceStat = xmlPath && fs.existsSync(xmlPath) ? fs.statSync(xmlPath) : null;

    console.log(`[Bible] Loading Version: ${xmlName}`);

    // Try loading from cache first
    try {
      if (fs.existsSync(cachePath)) {
        const cached = JSON.parse(fs.readFileSync(cachePath, 'utf8'));

        const cachedItems = Array.isArray(cached)
          ? cached
          : (cached && Array.isArray(cached.items) ? cached.items : null);

        if (cachedItems && cachedItems.length > 0) {
          const cachedSource = cached && !Array.isArray(cached) ? cached.source : null;
          const cacheMatchesSource = !!(sourceStat && cachedSource && cachedSource.mtimeMs === sourceStat.mtimeMs && cachedSource.size === sourceStat.size);

          if (!sourceStat || cacheMatchesSource) {
            console.log(`[Bible] ${cachedItems.length} chapters loaded from cache.`);
            return cachedItems;
          }
        }

        fs.unlinkSync(cachePath);
      }
    } catch (e) {
      if (fs.existsSync(cachePath)) fs.unlinkSync(cachePath);
    }

    // Parse XML and build cache
    try {
      if (!xmlPath) {
        console.error(`[Bible] File not found: ${xmlName}`);
        return [];
      }

      let xmlData = fs.readFileSync(xmlPath, 'utf8');
      console.log(`[Bible] Reading file, size: ${xmlData.length} bytes`);

      // Fix legacy encoding for Vietnamese
      xmlData = xmlData.replace(/\u00D0/g, '\u0110');
      const bibleLanguage = detectBibleLanguage(xmlData, xmlName);
      console.log(`[Bible] Detected language: ${bibleLanguage}`);

      const bibleLibrary = [];

      // Improved robust regex
      const bookRegex = /<(BIBLEBOOK|book)\s+([^>]*?)>([\s\S]*?)<\/\1>/gi;
      const chapterRegex = /<(CHAPTER|chapter)\s+([^>]*?)>([\s\S]*?)<\/\1>/gi;
      const verseRegex = /<(VERS|verse)\s+([^>]*?)>([\s\S]*?)<\/\1>/gi;

      let bookMatch;
      while ((bookMatch = bookRegex.exec(xmlData)) !== null) {
        const bookAttrs = bookMatch[2];
        const bookContent = bookMatch[3];

        // Extract bname or number from attributes
        const nameMatch = bookAttrs.match(/(bname|number)=['"]([^'"]*)['"]/i);
        if (!nameMatch) continue;

        const attrValue = nameMatch[2];
        const bookTitle = resolveBibleBookName(attrValue, bibleLanguage).trim();

        chapterRegex.lastIndex = 0;
        let chapterMatch;
        while ((chapterMatch = chapterRegex.exec(bookContent)) !== null) {
          const chapterAttrs = chapterMatch[2];
          const chapterContent = chapterMatch[3];

          const cNumMatch = chapterAttrs.match(/(cnumber|number)=['"]([^'"]*)['"]/i);
          if (!cNumMatch) continue;
          const cnumber = cNumMatch[2];

          let versesText = '';
          verseRegex.lastIndex = 0;
          let verseMatch;
          while ((verseMatch = verseRegex.exec(chapterContent)) !== null) {
            const vAttrs = verseMatch[2];
            const vContent = verseMatch[3];

            const vNumMatch = vAttrs.match(/(vnumber|number)=['"]([^'"]*)['"]/i);
            const vnumber = vNumMatch ? vNumMatch[2] : '';

            const text = vContent.replace(/<[^>]*>/g, '').trim();
            versesText += `${vnumber} ${text}\n\n`;
          }

          bibleLibrary.push({
            title: `${bookTitle} ${cnumber}`,
            lyrics: versesText.trim(),
            type: 'bible'
          });
        }
      }

      if (bibleLibrary.length > 0) {
        safeWriteSync(cachePath, {
          source: sourceStat ? {
            fileName: xmlName,
            size: sourceStat.size,
            mtimeMs: sourceStat.mtimeMs
          } : null,
          items: bibleLibrary
        });
        console.log(`[Bible] Successfully parsed ${bibleLibrary.length} chapters.`);
      } else {
        console.warn(`[Bible] Warning: 0 chapters parsed from ${xmlName}.`);
      }
      return bibleLibrary;
    } catch (e) {
      console.error('[Bible] Critical error parsing XML:', e);
      return [];
    }
  });

  ipcMain.handle('save-song', (event, rawSong) => {
    try {
      let song = { ...rawSong };
      // `origin` = bài do thành viên gửi từ trang web /setlist/ (đã được operator
      // duyệt). Chỉ giữ 2 trường đã làm sạch; không tin object tuỳ ý.
      const webId = song.origin && /^[A-Za-z0-9_-]{8,64}$/.test(String(song.origin.webId || '')) ? String(song.origin.webId) : null;
      if (webId) song.origin = { webId, from: String((song.origin && song.origin.from) || '').slice(0, 60) };
      else delete song.origin;

      // Chống trùng: duyệt/lưu cùng 1 bài web 2 lần (bấm đúp, retry sau mất mạng,
      // vừa Duyệt vừa Chỉnh sửa…) cho ra ĐÚNG 1 bài trong thư viện.
      let existingItems = null;
      let dupHit = false;
      if (webId && !song.id) {
        try { existingItems = JSON.parse(fs.readFileSync(songsFilePath, 'utf8') || '[]'); } catch (e) { existingItems = []; }
        const dup = existingItems.find((s) => s && s.origin && s.origin.webId === webId);
        if (dup) { song.id = dup.id; dupHit = true; }
      }
      if (!song.id) song.id = Date.now();
      song = migrateItem(song);

      const validation = validateItem(song);
      if (!validation.valid) throw new Error(`Invalid data: ${validation.errors.join(', ')}`);

      const filePath = song.type === 'bible' ? bibleFilePath : songsFilePath;
      let items = fs.existsSync(filePath) ? JSON.parse(fs.readFileSync(filePath, 'utf8') || '[]') : [];
      
      const idx = items.findIndex(s => s.id === song.id);
      const isNewEntry = idx === -1;
      if (idx !== -1) items[idx] = song; else items.push(song);

      saveAndBackupSync(filePath, items);
      // Đồng bộ thư viện lên cloud để trang soạn setlist (/setlist/) tra
      // cứu được — chỉ khi đụng tới songs.json (không phải Bible). Fire-and-forget.
      if (filePath === songsFilePath && commServer) commServer.syncLibraryToCloud();
      // Báo relay "bài web này đã nạp" để trang web đổi trạng thái. Lỗi mạng KHÔNG
      // làm hỏng việc lưu — lần duyệt lại (dupHit) hoặc band-song-pending ở dưới tự chữa
      // (bài đã có origin.webId trong thư viện thì tự resolve approve).
      if (webId && (isNewEntry || dupHit) && filePath === songsFilePath && commServer) {
        Promise.resolve(commServer.resolveSong({ webId, action: 'approve', songId: song.id }))
          .catch((e) => console.warn('[BandComm] resolve approve thất bại:', e && e.message));
      }
      return { success: true, item: song, list: items };
    } catch (e) { throw e; }
  });

  ipcMain.handle('delete-song', (event, data) => {
    try {
      const filePath = data.type === 'bible' ? bibleFilePath : songsFilePath;
      let items = JSON.parse(fs.readFileSync(filePath, 'utf8') || '[]');
      items = items.filter(i => i.id !== data.id);
      saveAndBackupSync(filePath, items);
      if (filePath === songsFilePath && commServer) commServer.syncLibraryToCloud();
      return items;
    } catch (e) { throw e; }
  });

  ipcMain.handle('export-songs-to-file', async () => {
    try {
      const songs = JSON.parse(fs.readFileSync(songsFilePath, 'utf8') || '[]').map(migrateItem);
      const stamp = new Date().toISOString().slice(0, 10);
      const r = await dialog.showSaveDialog({
        defaultPath: `songs-export-${stamp}.json`,
        filters: [{ name: 'Songs JSON', extensions: ['json'] }]
      });
      if (r.canceled || !r.filePath) return null;
      safeWriteSync(r.filePath, songs);
      return { filePath: r.filePath, count: songs.length };
    } catch (e) {
      console.error('Failed to export songs:', e);
      return { error: e.message || 'Export failed' };
    }
  });

  ipcMain.handle('scan-and-sync-previous-library', async () => {
    try {
      const res = autoSyncPreviousVersionsLibrary({
        currentUserDataPath: userDataPath,
        appDataRoot: app.getPath('appData'),
        localAppDataRoot: process.env.LOCALAPPDATA,
        exeDir: path.dirname(app.getPath('exe')),
        saveAndBackupSync,
        safeWriteSync,
        migrateItem
      });
      if (res.addedCount > 0 && commServer) {
        commServer.syncLibraryToCloud();
      }
      return res;
    } catch (e) {
      console.error('scan-and-sync-previous-library error:', e);
      return { success: false, error: e.message || 'Lỗi khi quét thư viện cũ' };
    }
  });

  ipcMain.handle('import-library-from-folder', async () => {
    try {
      const r = await dialog.showOpenDialog({
        title: 'Chọn thư mục dữ liệu hoặc file songs.json từ phiên bản cũ',
        properties: ['openDirectory', 'openFile'],
        filters: [{ name: 'Dữ liệu bài hát', extensions: ['json'] }]
      });
      if (r.canceled || !r.filePaths || r.filePaths.length === 0) return { canceled: true };
      const selectedPath = r.filePaths[0];
      const res = importLibraryFromCustomPath(selectedPath, userDataPath, saveAndBackupSync, migrateItem);
      if (res.success && res.addedCount > 0 && commServer) {
        commServer.syncLibraryToCloud();
      }
      return res;
    } catch (e) {
      console.error('import-library-from-folder error:', e);
      return { success: false, error: e.message || 'Lỗi khi nhập thư mục' };
    }
  });

  ipcMain.handle('get-data-path-info', async () => {
    let songsCount = 0;
    let bibleCount = 0;
    try {
      if (fs.existsSync(songsFilePath)) {
        const data = JSON.parse(fs.readFileSync(songsFilePath, 'utf8'));
        if (Array.isArray(data)) songsCount = data.length;
      }
    } catch (e) {}

    try {
      const list = listBibleXmlFiles();
      bibleCount = list.length;
    } catch (e) {}

    return {
      userDataPath,
      songsFilePath,
      userBibleDataPath,
      songsCount,
      bibleCount,
      mediaPath: getMediaFolderPath(),
      // Bản MSIX/Microsoft Store: %APPDATA% bị ảo hóa theo gói → gỡ app là xóa dữ liệu,
      // và bản cài thường (NSIS) không thấy dữ liệu của bản Store (docs/microsoft-store-readiness.md A4).
      isStoreBuild: !!process.windowsStore,
      // Bản không đóng gói dữ liệu mẫu: UI ẩn nút "Nạp lại dữ liệu gốc" (không có gì để nạp).
      hasBundledData: getBundledDataDirs().length > 0
    };
  });

  ipcMain.handle('open-data-folder', async () => {
    if (userDataPath && fs.existsSync(userDataPath)) {
      await shell.openPath(userDataPath);
      return { success: true };
    }
    return { success: false, error: 'Thư mục không tồn tại' };
  });

  ipcMain.handle('change-data-folder', async () => {
    const result = await dialog.showOpenDialog(mainWindow, {
      title: 'Chọn thư mục lưu trữ dữ liệu mới cho phần mềm',
      properties: ['openDirectory', 'createDirectory'],
      buttonLabel: 'Chọn thư mục này'
    });

    if (result.canceled || !result.filePaths || !result.filePaths[0]) {
      return { canceled: true };
    }

    const selectedBase = result.filePaths[0];
    const target = path.join(selectedBase, 'PresentationForChurch-Data');
    
    try {
      fs.mkdirSync(target, { recursive: true });
      const probe = path.join(target, '.write-test');
      fs.writeFileSync(probe, 'ok');
      fs.unlinkSync(probe);

      const oldUserDataPath = userDataPath;
      const defaultUserData = app.getPath('appData') ? path.join(app.getPath('appData'), app.name || 'easyworship-app') : app.getPath('userData');
      const markerPath = path.join(defaultUserData, 'datadir.json');

      // Copy existing data from old folder to new folder if target does not have them
      const filesToCopy = ['songs.json', 'bible.json', 'settings.json', 'style-templates.json', 'bible-versions.json', 'band-comm.json', 'custom-fonts.json'];
      for (const f of filesToCopy) {
        const src = path.join(oldUserDataPath, f);
        const dst = path.join(target, f);
        if (fs.existsSync(src) && !fs.existsSync(dst)) {
          try { fs.copyFileSync(src, dst); } catch (e) {}
        }
      }
      // Copy bible-versions directory
      const oldBibles = path.join(oldUserDataPath, 'bible-versions');
      const newBibles = path.join(target, 'bible-versions');
      if (fs.existsSync(oldBibles)) {
        if (!fs.existsSync(newBibles)) fs.mkdirSync(newBibles, { recursive: true });
        const bFiles = fs.readdirSync(oldBibles);
        for (const bf of bFiles) {
          const bSrc = path.join(oldBibles, bf);
          const bDst = path.join(newBibles, bf);
          if (fs.existsSync(bSrc) && !fs.existsSync(bDst)) {
            try { fs.copyFileSync(bSrc, bDst); } catch (e) {}
          }
        }
      }

      // Save marker
      try { fs.mkdirSync(defaultUserData, { recursive: true }); } catch (e) {}
      safeWriteSync(markerPath, { path: target });
      
      // Update active paths in main process
      app.setPath('userData', target);
      initializeData();

      return { success: true, newPath: target };
    } catch (err) {
      console.error('Failed to change data folder:', err);
      return { success: false, error: err.message || String(err) };
    }
  });

  ipcMain.handle('reload-default-data', async () => {
    try {
      // 1. Force re-copy bundled songs
      const bundled = loadBundledSongsSync();
      let songsReloaded = 0;
      if (bundled) {
        let currentSongs = [];
        try {
          if (fs.existsSync(songsFilePath)) {
            currentSongs = JSON.parse(fs.readFileSync(songsFilePath, 'utf8'));
            if (!Array.isArray(currentSongs)) currentSongs = [];
          }
        } catch (e) {
          currentSongs = [];
        }

        if (currentSongs.length === 0) {
          fs.writeFileSync(songsFilePath, bundled.content, 'utf8');
          songsReloaded = bundled.parsed.length;
          if (commServer) commServer.syncLibraryToCloud();
        } else {
          const existingTitles = new Set(currentSongs.map(s => String(s.title || '').trim().toLowerCase()));
          let added = 0;
          for (const s of bundled.parsed) {
            const t = String(s.title || '').trim().toLowerCase();
            if (t && !existingTitles.has(t)) {
              currentSongs.push(s);
              existingTitles.add(t);
              added++;
            }
          }
          if (added > 0) {
            saveAndBackupSync(songsFilePath, currentSongs);
            if (commServer) commServer.syncLibraryToCloud();
          }
          songsReloaded = currentSongs.length;
        }
      }

      // 2. Force re-copy bundled Bible XML files
      const biblesCopied = migrateBundledBibleVersionsToUserData(true);

      // 3. Clear bible caches
      const bFiles = listBibleXmlFiles();
      for (const b of bFiles) {
        removeBibleVersionCache(b.fileName);
      }

      return {
        success: true,
        songsCount: songsReloaded,
        biblesCopied,
        totalBibles: bFiles.length
      };
    } catch (err) {
      console.error('Failed to reload default data:', err);
      return { success: false, error: err.message || String(err) };
    }
  });

  ipcMain.handle('bulk-replace-library-text', async (event, payload) => {
    try {
      const mode = payload && payload.mode === 'apply' ? 'apply' : 'preview';
      const findText = String(payload && payload.findText || '');
      const replaceText = String(payload && payload.replaceText || '');
      const target = String(payload && payload.target || 'songs');
      const field = String(payload && payload.field || 'all');
      const caseSensitive = !!(payload && payload.caseSensitive);

      if (!findText.trim()) {
        return { success: false, error: 'Vui lòng nhập nội dung cần tìm.' };
      }

      const regex = buildReplaceRegex(findText, caseSensitive);
      const summary = {
        success: true,
        mode,
        target,
        field,
        caseSensitive,
        songs: { changedItems: 0, totalMatches: 0 },
        bible: { changedFiles: 0, totalMatches: 0 }
      };

      if (target === 'songs' || target === 'all') {
        let songs = fs.existsSync(songsFilePath) ? JSON.parse(fs.readFileSync(songsFilePath, 'utf8') || '[]') : [];
        let changedSongs = false;

        songs = songs.map(rawSong => {
          const song = migrateItem(rawSong);
          let changed = false;
          let titleMatches = 0;
          let lyricsMatches = 0;

          if (field === 'all' || field === 'title') {
            titleMatches = countRegexMatches(song.title, regex);
            if (titleMatches > 0) {
              summary.songs.totalMatches += titleMatches;
              if (mode === 'apply') {
                song.title = replaceWithRegex(song.title, regex, replaceText);
                changed = true;
              }
            }
          }

          if (field === 'all' || field === 'lyrics') {
            lyricsMatches = countRegexMatches(song.lyrics, regex);
            if (lyricsMatches > 0) {
              summary.songs.totalMatches += lyricsMatches;
              if (mode === 'apply') {
                song.lyrics = replaceWithRegex(song.lyrics, regex, replaceText);
                changed = true;
              }
            }
          }

          if (changed || titleMatches > 0 || lyricsMatches > 0) {
            summary.songs.changedItems += 1;
          }
          if (changed) {
            changedSongs = true;
          }
          return song;
        });

        if (mode === 'apply' && changedSongs) {
          saveAndBackupSync(songsFilePath, songs);
          if (commServer) commServer.syncLibraryToCloud();
        }
      }

      if (target === 'bible' || target === 'all') {
        const bibleFiles = fs.existsSync(userBibleDataPath)
          ? fs.readdirSync(userBibleDataPath).filter(file => file.toLowerCase().endsWith('.xml'))
          : [];

        for (const file of bibleFiles) {
          const filePath = path.join(userBibleDataPath, file);
          const xmlContent = fs.readFileSync(filePath, 'utf8');
          const matchCount = countRegexMatches(xmlContent, regex);
          if (matchCount <= 0) continue;

          summary.bible.changedFiles += 1;
          summary.bible.totalMatches += matchCount;

          if (mode === 'apply') {
            fs.writeFileSync(filePath, replaceWithRegex(xmlContent, regex, replaceText), 'utf8');
            removeBibleVersionCache(file);
          }
        }
      }

      return summary;
    } catch (e) {
      console.error('Bulk replace failed:', e);
      return { success: false, error: e.message || 'Bulk replace failed' };
    }
  });

  ipcMain.handle('show-open-dialog', async () => {
    // Parent the dialog to the window — a modeless native dialog on Windows can
    // leave the BrowserWindow without keyboard/mouse focus ("app feels locked").
    const r = await dialog.showOpenDialog(mainWindow, { properties: ['openFile'], filters: [{ name: 'Worship Schedule', extensions: ['bcsch'] }] });
    refocusMainWindow();
    if (!r.canceled && r.filePaths.length > 0) {
      try {
        approvePath(approvedSchedulePaths, r.filePaths[0]);
        return { filePath: r.filePaths[0], data: JSON.parse(fs.readFileSync(r.filePaths[0], 'utf8')) };
      } catch (e) {
        return { error: String(e && e.message || e) };
      }
    }
    return null;
  });

  ipcMain.handle('show-save-dialog', async (e, d) => {
    const r = await dialog.showSaveDialog(mainWindow, { filters: [{ name: 'Worship Schedule', extensions: ['bcsch'] }] });
    refocusMainWindow();
    if (!r.canceled && r.filePath) { approvePath(approvedSchedulePaths, r.filePath); safeWriteSync(r.filePath, d); return r.filePath; }
    return null;
  });

  // Overwrite an already-known schedule file (Ctrl+S after Open) without a dialog.
  ipcMain.handle('save-schedule-to-path', (e, payload) => {
    const filePath = payload && payload.filePath;
    if (!filePath || typeof filePath !== 'string' || !filePath.toLowerCase().endsWith('.bcsch')) return false;
    if (!isApprovedPath(approvedSchedulePaths, filePath)) {
      console.warn('[security] save-schedule-to-path từ chối đường dẫn chưa qua dialog:', filePath);
      return false;
    }
    return safeWriteSync(filePath, payload.data);
  });

  // Chép 1 file vào thư mục media (dùng cho Import Media và kéo thả file vào Schedule).
  const importMediaFile = (p) => {
    const mediaPath = getMediaFolderPath();
    fs.mkdirSync(mediaPath, { recursive: true });
    const name = freeMediaName(mediaPath, p);   // không ghi đè file khác đã nạp trùng tên
    const dest = path.join(mediaPath, name);
    if (!fs.existsSync(dest)) fs.copyFileSync(p, dest);
    if (commServer && /\.(jpe?g|png)$/i.test(name)) commServer.syncBackgroundsToCloud(); // gom lại (debounce) nên import nhiều file vẫn chỉ 1 lượt
    const type = ScheduleMedia.kindOf(name) === 'pptx' ? 'pptx' : isVideo(name) ? 'video' : 'image';
    return { name, path: dest, url: pathToFileURL(dest).toString(), type, mimeType: getMediaMimeType(name) };
  };

  ipcMain.handle('import-media', async () => {
    const r = await dialog.showOpenDialog({ properties: ['openFile', 'multiSelections'], filters: [{ name: 'Media Files', extensions: ['jpg', 'jpeg', 'png', 'mp4', 'mov', 'm4v', 'webm'] }] });
    if (!r.canceled && r.filePaths.length > 0) return r.filePaths.map(importMediaFile);
    return null;
  });

  // Đường dẫn do preload lấy từ File người dùng thật sự thả vào (webUtils); vẫn chỉ nhận đúng loại media, file thường.
  ipcMain.handle('import-dropped-media', (_e, paths) => {
    const out = [];
    for (const p of (Array.isArray(paths) ? paths : []).slice(0, 200)) {
      try {
        if (typeof p !== 'string' || !path.isAbsolute(p) || !(isSupportedMedia(p) || ScheduleMedia.kindOf(path.basename(p)) === 'pptx') || !fs.statSync(p).isFile()) continue;
        out.push(importMediaFile(p));
      } catch (e) { console.warn('[Media] Không chép được file thả vào:', e.message); }
    }
    return out;
  });

  ipcMain.handle('load-media', () => {
    try {
      const mediaPath = getMediaFolderPath();
      if (!fs.existsSync(mediaPath)) return [];
      return fs.readdirSync(mediaPath)
        .filter(f => fs.statSync(path.join(mediaPath, f)).isFile() && isSupportedMedia(f))
        .map(f => {
          const fullPath = path.join(mediaPath, f);
          return { name: f, path: fullPath, url: pathToFileURL(fullPath).toString(), type: isVideo(f) ? 'video' : 'image', mimeType: getMediaMimeType(f) };
        });
    } catch (e) { return []; }
  });

  ipcMain.handle('ppt-import', async () => {
    const r = await dialog.showOpenDialog(mainWindow, { properties: ['openFile', 'multiSelections'], filters: [{ name: 'PowerPoint', extensions: ['pptx', 'ppt', 'ppsx', 'pps'] }] });
    refocusMainWindow();
    if (r.canceled) return [];
    return r.filePaths.filter((p) => ScheduleMedia.kindOf(path.basename(p)) === 'pptx').map(importMediaFile);
  });

  ipcMain.handle('ppt-open', (_e, d) => {
    if (!pptSupported()) return { ok: false, error: 'unsupported' };
    const file = presentationFile(d && d.name);
    if (!file) return { ok: false, error: 'missing-file' };
    if (!liveWindow || liveWindow.isDestroyed()) return { ok: false, error: 'no-live' };
    const desired = computeDesiredLiveWindowState();
    // một màn hình: trình chiếu toàn màn sẽ che mất app
    if (!desired || (!desired.shouldFullscreen && !pptFakeHost())) return { ok: false, error: 'one-screen' };
    const rect = process.platform === 'win32' ? screen.dipToScreenRect(null, desired.bounds) : desired.bounds;
    let thumbs = null;
    try {
      if (!readThumbCache(path.join(thumbRoot(), thumbKey(file)))) thumbs = startThumbJob(d.name, file);   // chưa có hình: xuất từ bài đang chiếu
    } catch (e) { console.warn('[PowerPoint] hình slide:', e.message); }
    let copy;
    try { copy = copyForShow(file); } catch (e) { console.warn('[PowerPoint] không chép được bản chiếu:', e.message); return { ok: false, error: 'open-failed' }; }
    getObsServer().clear();
    pptOpenHidden = !!d.hidden;
    getPptController().open({ path: copy, rect, slide: d.slide, hidden: pptOpenHidden, thumbs });
    return { ok: true };
  });

  ipcMain.handle('ppt-thumbs', (_e, name) => {
    if (!pptSupported()) return { ok: false };
    const file = presentationFile(name);
    if (!file) return { ok: false };
    try {
      const id = thumbKey(file);
      const dir = path.join(thumbRoot(), id);
      const cached = readThumbCache(dir);
      if (cached) return { ok: true, pending: false, ...cached };
      const running = thumbJobs.get(id);
      if (running) {   // đang làm dở: trả phần đã có
        const urls = Array.from({ length: running.count }, (_, i) => (fs.existsSync(path.join(dir, `slide-${i + 1}.png`)) ? thumbUrl(dir, i + 1) : ''));
        return { ok: true, pending: true, count: running.count, titles: running.titles, urls };
      }
      const { job } = startThumbJob(name, file);
      job.source = path.join(dir, `src-${id}${path.extname(file)}`);   // PowerPoint không mở hai file trùng tên
      fs.copyFileSync(file, job.source);
      getPptController().thumbs({ id, path: job.source, dir });
      return { ok: true, pending: true, count: 0, titles: [], urls: [] };
    } catch (e) { console.warn('[PowerPoint] hình slide:', e.message); return { ok: false }; }
  });

  ipcMain.handle('ppt-command', (_e, d) => {
    if (!pptController || !d || typeof d !== 'object') return false;
    switch (d.action) {
      case 'next': return pptController.next();
      case 'prev': return pptController.prev();
      case 'goto': return pptController.goto(d.slide);
      case 'hide': pptOpenHidden = true; setPptCoversLive(false); return pptController.hide();
      case 'show': {
        pptOpenHidden = false;
        const sent = pptController.show();
        setTimeout(() => { if (!pptOpenHidden && sent) setPptCoversLive(true); }, 300);   // trình chiếu nổi lên rồi mới hạ Live
        return sent;
      }
      case 'close': setPptCoversLive(false); return pptController.close();   // Live nổi lên TRƯỚC rồi mới đóng: không lộ desktop
      default: return false;
    }
  });

  ipcMain.handle('ppt-edit', async (_e, name) => {
    const file = presentationFile(name);
    if (!file) return false;
    return !(await shell.openPath(file));   // mở bằng PowerPoint/WPS mặc định của máy
  });

  ipcMain.handle('list-displays', () => {
    const operatorId = getOperatorDisplay().id;
    const primaryId = screen.getPrimaryDisplay().id;
    return screen.getAllDisplays().map((d) => ({
      id: d.id,
      key: displayKey(d),
      label: String(d.label || ''),
      width: Math.round(d.bounds.width * d.scaleFactor),
      height: Math.round(d.bounds.height * d.scaleFactor),
      internal: !!d.internal,
      primary: d.id === primaryId,
      operator: d.id === operatorId
    }));
  });
  ipcMain.handle('open-live-window', (e, anchorRect) => {
    const displayCount = screen.getAllDisplays().length;
    if (displayCount <= 1 && globalSettings.allowSingleDisplayLiveWindow === false) {
      return { opened: false, reason: 'external-required' };
    }
    createLiveWindow(anchorRect);
    return { opened: true, windowed: displayCount <= 1 };
  });
  ipcMain.handle('close-live-window', () => {
    if (liveWindow && !liveWindow.isDestroyed()) {
      flushLiveWindowBounds();
      liveWindow.destroy();
    }
    return true;
  });
  ipcMain.handle('obs-get-status', () => obsStatus());
  ipcMain.handle('obs-set', (_e, patch) => setObsSettings(patch));
  ipcMain.handle('obs-open-window', () => openObsWindow());
  ipcMain.handle('live-send-content', (e, d) => {
    getObsServer().update(d);
    if (liveWindow && !liveWindow.isDestroyed()) {
      liveWindow.webContents.send('live-update-content', d);
    }
  });
  ipcMain.handle('live-send-background', (e, d) => {
    if (liveWindow && !liveWindow.isDestroyed()) {
      liveWindow.webContents.send('live-update-background', d);
    }
  });
  ipcMain.handle('live-send-clear', () => {
    getObsServer().clear();
    if (liveWindow && !liveWindow.isDestroyed()) {
      liveWindow.webContents.send('live-clear');
    }
  });

  // ---- YouTube nhúng trên Screen Live ----
  // Renderer KHÔNG tự dựng URL: chỉ gửi ID/lệnh, main kiểm lại (allowlist lệnh + ID 11 ký tự) rồi mới chuyển cho Live.
  // 'load-media' = video trong thư mục media (mục Schedule "video"), dùng chung trình phát/điều khiển với YouTube đã tải.
  const YT_ACTIONS = new Set(['load', 'load-media', 'play', 'pause', 'stop', 'mute', 'unmute', 'seek', 'volume', 'hide', 'show']);
  const mediaVideoFile = (name) => {
    if (typeof name !== 'string' || name !== path.basename(name) || !isVideo(name)) return null;
    const full = path.join(getMediaFolderPath(), name);
    try { return fs.statSync(full).isFile() ? full : null; } catch (e) { return null; }
  };
  ipcMain.handle('youtube-resolve', async (_e, input) => {
    const id = YouTubeUtil.parseYouTubeId(input);
    if (!id) return { ok: false, error: 'invalid-link' };
    // Lấy tên video qua oEmbed (công khai, không cần khoá). Lỗi mạng/ẩn video → vẫn trả ID, tên để renderer đặt mặc định.
    let title = null;
    try {
      const url = 'https://www.youtube.com/oembed?format=json&url=' + encodeURIComponent(YouTubeUtil.watchUrl(id));
      const res = await net.fetch(url, { signal: AbortSignal.timeout(6000) });
      if (res.ok) {
        const text = await res.text();
        if (text.length <= 65536) {
          const j = JSON.parse(text);
          if (j && typeof j.title === 'string') title = j.title.replace(/[\u0000-\u001f\u007f]/g, ' ').trim().slice(0, 200) || null;
        }
      } else if (res.status === 401 || res.status === 403 || res.status === 404) {
        return { ok: false, error: 'not-embeddable', status: res.status };   // riêng tư / không tồn tại / cấm nhúng
      }
    } catch (_) { /* offline hoặc timeout: vẫn cho thêm, báo offline */ }
    return { ok: true, id, title, online: title !== null };
  });
  ipcMain.handle('live-send-youtube', (_e, d) => {
    if (!d || typeof d !== 'object' || !YT_ACTIONS.has(d.action)) return false;
    const msg = { action: d.action };
    if (d.action === 'load') {
      if (!YouTubeUtil.isValidId(d.id)) return false;
      msg.id = d.id;
      getObsServer().clear();   // đang chiếu video: không để lời bài cũ đè trên sóng
      msg.start = Math.max(0, Math.min(86400, Math.floor(Number(d.start) || 0)));   // giây bắt đầu (đã chọn ở Screen Monitor)
      const local = YtDownload.downloadedFile(ytDir(), d.id);
      if (local) msg.file = pathToFileURL(local).toString();   // đã tải: phát file trên máy, không cần mạng (đường dẫn do main tự dựng)
    }
    if (d.action === 'load-media') {
      const file = mediaVideoFile(d.name);
      if (!file) return false;
      getObsServer().clear();
      msg.action = 'load'; msg.plain = true;   // video của người dùng: tạm dừng thì giữ khung hình, không phủ rèm đen
      msg.start = Math.max(0, Math.min(86400, Math.floor(Number(d.start) || 0)));
      msg.file = pathToFileURL(file).toString();
    }
    if (d.action === 'seek') { msg.sec = Math.max(0, Math.min(86400, Number(d.sec) || 0)); }
    if (d.action === 'volume') { msg.vol = Math.max(0, Math.min(100, Math.round(Number(d.vol) || 0))); }
    if (!liveWindow || liveWindow.isDestroyed()) return false;
    liveWindow.webContents.send('live-youtube', msg);
    return true;
  });
  // ---- Tải video YouTube về máy (src/youtube-download.js). Bản Microsoft Store không có tính năng này. ----
  const ytDir = () => path.join(getMediaFolderPath(), 'youtube');
  const ytToolsDir = () => path.join(userDataPath, 'tools');
  const ytSupported = () => !process.windowsStore && !!YtDownload.SOURCES[process.platform];
  const ytNotify = () => {
    if (mainWindow && !mainWindow.isDestroyed()) {
      mainWindow.webContents.send('youtube-download-progress', ytJob ? { id: ytJob.id, percent: ytJob.percent, stage: ytJob.stage } : null);
    }
  };
  const ytProgress = (stage, percent) => {
    if (!ytJob || (ytJob.stage === stage && ytJob.percent === percent)) return;
    ytJob.stage = stage; ytJob.percent = percent; ytNotify();
  };
  const ytInstallTools = (signal) => YtDownload.installTools({
    toolsDir: ytToolsDir(), signal, fetchImpl: (url, opts) => net.fetch(url, opts),
    onProgress: (name, percent) => ytProgress(name, percent)
  });

  ipcMain.handle('youtube-downloads', () => {
    const supported = ytSupported();
    return {
      supported,
      toolsReady: supported && YtDownload.toolsReady(ytToolsDir()),
      job: ytJob ? { id: ytJob.id, percent: ytJob.percent, stage: ytJob.stage } : null,
      items: supported ? YtDownload.listDownloads(ytDir()).map((x) => ({ id: x.id, title: x.title, size: x.size, url: pathToFileURL(x.file).toString() })) : []
    };
  });

  // { id, title, installTools } hoặc { updateTools: true } (chỉ cập nhật yt-dlp). Mỗi lúc một việc.
  ipcMain.handle('youtube-download', async (_e, d) => {
    const update = !!(d && d.updateTools);
    const id = d && d.id;
    if (!ytSupported()) return { ok: false, error: 'unsupported' };
    if (!update && !YouTubeUtil.isValidId(id)) return { ok: false, error: 'invalid-id' };
    if (ytJob) return { ok: false, error: 'busy' };
    if (!update && YtDownload.downloadedFile(ytDir(), id)) return { ok: true };
    if (!update && !YtDownload.toolsReady(ytToolsDir()) && !d.installTools) return { ok: false, error: 'tools-missing' };
    const abort = new AbortController();
    ytJob = { id: update ? '' : id, percent: 0, stage: update || !YtDownload.toolsReady(ytToolsDir()) ? 'yt-dlp' : 'video', cancel: () => abort.abort() };
    ytNotify();
    try {
      if (update || !YtDownload.toolsReady(ytToolsDir())) await ytInstallTools(abort.signal);
      if (update) return { ok: true };
      if (abort.signal.aborted) return { ok: false, cancelled: true };
      const dir = ytDir();
      fs.mkdirSync(dir, { recursive: true });
      ytProgress('video', 0);
      const tools = YtDownload.toolPaths(ytToolsDir());
      const run = YtDownload.runDownload({
        command: tools.ytdlp,
        args: YtDownload.buildArgs({ id, outDir: dir, ffmpegDir: fs.existsSync(tools.ffmpeg) ? ytToolsDir() : null, jsRuntime: process.execPath }),
        env: { ...process.env, ELECTRON_RUN_AS_NODE: '1' },   // yt-dlp cần trình chạy JavaScript: dùng chính Electron
        onProgress: (percent) => ytProgress('video', percent)
      });
      ytJob.cancel = run.cancel;
      await run.promise;
      if (!YtDownload.downloadedFile(dir, id)) return { ok: false, error: 'Không có file mp4 sau khi tải.' };
      YtDownload.saveTitle(dir, id, d.title);
      return { ok: true };
    } catch (e) {
      console.warn('[YouTube download]', e && e.message);
      return { ok: false, cancelled: !!(e && (e.cancelled || abort.signal.aborted)), error: String((e && e.message) || e).slice(0, 300) };
    } finally {
      ytJob = null;
      ytNotify();
    }
  });

  ipcMain.handle('youtube-download-cancel', () => { if (ytJob) ytJob.cancel(); return true; });

  ipcMain.handle('youtube-download-remove', (_e, id) => {
    if (ytJob && ytJob.id === id) return false;
    try { return YtDownload.removeDownload(ytDir(), id); } catch (e) { return false; }
  });

  // Live → Operator: trạng thái trình phát (đang chạy/tạm dừng/hết/lỗi + thời gian). Chỉ nhận số/enum, không nhận chuỗi tự do.
  ipcMain.handle('youtube-state', (_e, s) => {
    if (!s || typeof s !== 'object') return false;
    const out = {
      state: Number.isInteger(s.state) && s.state >= -2 && s.state <= 5 ? s.state : -2,   // -2 = chỉ cập nhật thời gian
      cur: Math.max(0, Math.min(86400, Number(s.cur) || 0)),
      dur: Math.max(0, Math.min(86400, Number(s.dur) || 0)),
      err: Number.isInteger(s.err) ? s.err : 0
    };
    if (mainWindow && !mainWindow.isDestroyed()) mainWindow.webContents.send('youtube-state', out);
    return true;
  });

  // ---- Band Comm (sidebar in index.html) ----
  // Retry after a failed auto-start ("Thử lại" button). Never throws — the
  // result (running, or a detailed error object) is what the sidebar renders.
  ipcMain.handle('band-comm-start', async () => {
    const st = await startBandComm();
    return { ...st, operatorReplies: bandCommStore.load().operatorReplies, error: lastBandStartError };
  });

  ipcMain.handle('band-comm-stop', () => {
    stopBandComm();
    sendBandStatus();
    return commServer ? commServer.getStatus() : { running: false };
  });

  // One-click: add a Windows Firewall inbound-allow rule for this app so phones
  // on the LAN can reach the comm server + mDNS. Triggers a UAC prompt. The
  // elevated script writes a result file we read back to know if it truly worked.
  ipcMain.handle('band-comm-status', () => {
    initBandComm();
    const st = commServer.getStatus();
    st.operatorReplies = bandCommStore.load().operatorReplies;
    st.error = lastBandStartError;
    return st;
  });

  // relayAdminSecret = khóa xác thực của máy operator với relay (X-Admin-Secret).
  // Renderer không bao giờ cần nó (chỉ relay-client.js ở main dùng) nên KHÔNG trả về
  // renderer — renderer bị chiếm cũng không lấy được khóa để giả danh operator.
  function bandConfigForRenderer(cfg) {
    const { relayAdminSecret, ...safe } = cfg || {};
    return safe;
  }

  ipcMain.handle('band-comm-get-config', () => {
    initBandComm();
    return bandConfigForRenderer(bandCommStore.load());
  });

  ipcMain.handle('band-comm-save-config', async (e, cfg) => {
    initBandComm();
    // Renderer không có (và không được đặt) relayAdminSecret/cloudRoomId: giữ giá trị
    // hiện có ở main, nếu không store sẽ sinh secret mới và làm hỏng xác thực với relay.
    const cur = bandCommStore.load();
    const saved = bandCommStore.save({
      ...(cfg && typeof cfg === 'object' ? cfg : {}),
      relayAdminSecret: cur.relayAdminSecret,
      cloudRoomId: cur.cloudRoomId
    });
    // GĐ2: MỌI thay đổi config (tên/code/password/accountsEnabled/…) đều cần
    // đẩy lại lên relay — không chỉ 3 cờ auth như trước (LAN cũ chỉ cần
    // rotateSecret cục bộ cho việc đó; giờ commServer.rotateSecret() = gọi
    // lại /admin/config trên relay, tác dụng phụ ĐÚNG Ý: relay luôn khớp
    // band-comm.json mới nhất VÀ tự rotate secret nếu password đổi).
    if (commServer && commServer.isRunning()) {
      try { await commServer.rotateSecret(); } catch (err) { console.error('[BandComm] sync config lên relay thất bại:', err); }
    }
    sendBandStatus();
    return bandConfigForRenderer(saved);
  });

  // ---- Đăng nhập tài khoản (band-comm-plan.md §11) — operator (laptop) là
  // nơi DUY NHẤT tạo/sửa/xoá tài khoản; band member chỉ đăng nhập qua tài
  // khoản này ở comm/mobile. relay-client.js đã có sẵn accountsList/Create/
  // Update/UpdatePassword/SetActive/Remove gọi thẳng room-relay.js's
  // /admin/accounts/* — preload.js cũng đã expose electronAPI.bandComm.accounts.*
  // từ trước, chỉ thiếu wiring ipcMain.handle ở đây (sót lại từ lúc migrate GĐ2).
  ipcMain.handle('band-accounts-list', async () => {
    initBandComm();
    if (!commServer) return [];
    return commServer.accountsList();
  });

  ipcMain.handle('band-accounts-create', async (e, payload) => {
    initBandComm();
    if (!commServer) return { error: 'Kênh Band chưa khởi động' };
    return commServer.accountsCreate(payload);
  });

  ipcMain.handle('band-accounts-update', async (e, payload) => {
    initBandComm();
    if (!commServer) return { error: 'Kênh Band chưa khởi động' };
    return commServer.accountsUpdate(payload);
  });

  ipcMain.handle('band-accounts-update-password', async (e, payload) => {
    initBandComm();
    if (!commServer) return { error: 'Kênh Band chưa khởi động' };
    return commServer.accountsUpdatePassword(payload);
  });

  ipcMain.handle('band-accounts-set-active', async (e, payload) => {
    initBandComm();
    if (!commServer) return { error: 'Kênh Band chưa khởi động' };
    return commServer.accountsSetActive(payload);
  });

  ipcMain.handle('band-accounts-remove', async (e, id) => {
    initBandComm();
    if (!commServer) return { error: 'Kênh Band chưa khởi động' };
    return commServer.accountsRemove(id);
  });

  // ---- Ảnh hợp âm (Gallery) — kết nối với relay-client (Durable Object & R2) ----
  ipcMain.handle('band-comm-gallery-list', async () => {
    initBandComm();
    if (!commServer) return { images: [], updatedAt: 0 };
    return commServer.galleryManifest();
  });

  ipcMain.handle('band-comm-gallery-add', async (e, payload) => {
    initBandComm();
    if (!commServer) return { images: [], updatedAt: 0 };
    return commServer.galleryAdd(payload);
  });

  ipcMain.handle('band-comm-gallery-remove', async (e, id) => {
    initBandComm();
    if (!commServer) return { images: [], updatedAt: 0 };
    return commServer.galleryRemove(id);
  });

  ipcMain.handle('band-comm-gallery-remove-many', async (e, ids) => {
    initBandComm();
    if (!commServer) return { images: [], updatedAt: 0 };
    return commServer.galleryRemoveMany(ids);
  });

  ipcMain.handle('band-comm-gallery-clear', async () => {
    initBandComm();
    if (!commServer) return { images: [], updatedAt: 0 };
    return commServer.galleryClear();
  });

  ipcMain.handle('band-comm-gallery-reorder', async (e, ids) => {
    initBandComm();
    if (!commServer) return { images: [], updatedAt: 0 };
    return commServer.galleryReorder(ids);
  });

  // ---- Ai đang online + kick/block (sidebar, popup "Kết nối") ----
  ipcMain.handle('band-comm-presence-list', async () => {
    initBandComm();
    if (!commServer) return [];
    return commServer.presenceList();
  });

  ipcMain.handle('band-comm-blocked-list', async () => {
    initBandComm();
    if (!commServer) return [];
    return commServer.blockedList();
  });

  // Hộp thư bài hát mới từ web: renderer kéo danh sách chờ duyệt / từ chối.
  // (DUYỆT đi qua 'save-song' với origin.webId — một đường lưu duy nhất.)
  ipcMain.handle('band-song-pending', async () => {
    initBandComm();
    if (!commServer) return { error: 'Kênh Band chưa khởi động', songs: [] };
    try {
      const list = await commServer.fetchPendingSongs();
      // Tự chữa: bài ĐÃ có trong thư viện (đã duyệt nhưng resolve lên relay chưa kịp) -> báo relay, bỏ khỏi danh sách.
      let inLib = new Set();
      try {
        JSON.parse(fs.readFileSync(songsFilePath, 'utf8') || '[]').forEach((s) => { if (s && s.origin && s.origin.webId) inLib.add(s.origin.webId); });
      } catch (e) {}
      const fresh = [];
      for (const it of list) {
        if (inLib.has(it.webId)) Promise.resolve(commServer.resolveSong({ webId: it.webId, action: 'approve' })).catch(() => {});
        else fresh.push(it);
      }
      return { songs: fresh };
    }
    catch (e) { return { error: String((e && e.message) || e), songs: [] }; }
  });

  ipcMain.handle('band-song-reject', async (e, { webId, reason } = {}) => {
    initBandComm();
    if (!commServer) return { error: 'Kênh Band chưa khởi động' };
    return commServer.resolveSong({ webId: String(webId || ''), action: 'reject', reason: String(reason || '').slice(0, 200) });
  });

  ipcMain.handle('band-comm-kick', async (e, clientId) => {
    initBandComm();
    if (!commServer) return { error: 'Kênh Band chưa khởi động' };
    return commServer.kickClient(clientId);
  });

  ipcMain.handle('band-comm-block', async (e, clientId) => {
    initBandComm();
    if (!commServer) return { error: 'Kênh Band chưa khởi động' };
    return commServer.blockClient(clientId);
  });

  ipcMain.handle('band-comm-unblock', async (e, profileId) => {
    initBandComm();
    if (!commServer) return { error: 'Kênh Band chưa khởi động' };
    return commServer.unblockProfile(profileId);
  });

  // ---- Đăng nhập CỦA OPERATOR (gate mở Kênh Band, bắt buộc mọi bản cài) ----
  // Gọi thẳng Worker "band-identity" bằng tài khoản Cognito trung tâm — cùng
  // tài khoản mà website/ (mục Tải Về) cho phép "Yêu cầu qua email". Khác hẳn
  // band-accounts-*: đó là operator CẤP tài khoản cho band member; đây là
  // CHÍNH operator đăng nhập để mở khoá tính năng trên máy của họ.
  ipcMain.handle('band-operator-auth-status', () => {
    initBandComm();
    const session = bandOperatorAuthStore.load();
    return {
      required: true,
      loggedIn: bandOperatorAuthStore.isLoggedIn(),
      email: session && session.email || null,
      running: !!(commServer && commServer.isRunning())
    };
  });

  // "Yêu cầu tài khoản" ngay trong app — cùng endpoint website/ (mục Tải Về)
  // gọi. Không lộ email đã có tài khoản hay chưa (Worker luôn trả {ok:true}).
  ipcMain.handle('band-operator-request-access', async (e, { email } = {}) => {
    const emailNorm = String(email || '').trim().toLowerCase();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(emailNorm)) return { error: 'Email không hợp lệ.' };
    try {
      const r = await fetch(`${IDENTITY_API_BASE}/request-access`, {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: emailNorm }),
        signal: AbortSignal.timeout(15000)
      });
      const j = await r.json().catch(() => ({}));
      if (!r.ok) return { error: j.error || 'Không gửi được, thử lại sau.' };
      return { ok: true };
    } catch (err) {
      return { error: 'Không kết nối được máy chủ, kiểm tra mạng rồi thử lại.' };
    }
  });

  // "Quên mật khẩu?" của chính operator — cùng nguyên tắc không lộ email tồn
  // tại hay không (Worker luôn trả {ok:true}, xem /forgot-password).
  ipcMain.handle('band-operator-forgot-password', async (e, { email } = {}) => {
    const emailNorm = String(email || '').trim().toLowerCase();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(emailNorm)) return { error: 'Email không hợp lệ.' };
    try {
      const r = await fetch(`${IDENTITY_API_BASE}/forgot-password`, {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: emailNorm }),
        signal: AbortSignal.timeout(15000)
      });
      const j = await r.json().catch(() => ({}));
      if (!r.ok) return { error: j.error || 'Không gửi được, thử lại sau.' };
      return { ok: true, codeSent: j.codeSent === true };   // máy chủ bản cũ gửi mật khẩu tạm, không có bước nhập mã
    } catch (err) {
      return { error: 'Không kết nối được máy chủ, kiểm tra mạng rồi thử lại.' };
    }
  });

  // Bước 2 của "Quên mật khẩu": đổi mật khẩu bằng mã nhận qua email.
  ipcMain.handle('band-operator-reset-password', async (e, { email, code, newPassword } = {}) => {
    const emailNorm = String(email || '').trim().toLowerCase();
    if (!emailNorm || !code) return { error: 'Nhập email và mã trong thư.' };
    if (typeof newPassword !== 'string' || newPassword.length < 8) return { error: 'Mật khẩu mới tối thiểu 8 ký tự.' };
    try {
      const r = await fetch(`${IDENTITY_API_BASE}/reset-password`, {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: emailNorm, code: String(code).trim(), newPassword }),
        signal: AbortSignal.timeout(15000)
      });
      const j = await r.json().catch(() => ({}));
      if (!r.ok) return { error: j.error || 'Không đổi được mật khẩu, thử lại sau.' };
      return { ok: true };
    } catch (err) {
      return { error: 'Không kết nối được máy chủ, kiểm tra mạng rồi thử lại.' };
    }
  });

  ipcMain.handle('band-operator-auth-login', async (e, { email, password } = {}) => {
    initBandComm();
    const emailNorm = String(email || '').trim().toLowerCase();
    if (!emailNorm || !password) return { error: 'Nhập email và mật khẩu.' };
    try {
      const r = await fetch(`${IDENTITY_API_BASE}/login`, {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: emailNorm, password }),
        signal: AbortSignal.timeout(15000)
      });
      const j = await r.json().catch(() => ({}));
      if (!r.ok) return { error: j.error || 'Đăng nhập không thành công.' };
      if (j.challenge === 'NEW_PASSWORD_REQUIRED') {
        pendingOperatorCognito = { session: j.session, email: emailNorm };
        return { needsNewPassword: true };
      }
      bandOperatorAuthStore.save({
        email: emailNorm, idToken: j.idToken, accessToken: j.accessToken,
        refreshToken: j.refreshToken, expiresAt: Date.now() + (Number(j.expiresIn) || 3600) * 1000
      });
      if (j.room && j.room.code) {
        const curCfg = bandCommStore.load();
        bandCommStore.save({
          ...curCfg,
          room: {
            ...curCfg.room,
            code: j.room.code,
            name: j.room.name || curCfg.room.name,
            password: j.room.password || curCfg.room.password
          }
        });
      }
      if (!commServer.isRunning()) await startBandComm();
      return { ok: true, room: j.room };
    } catch (err) {
      return { error: 'Không kết nối được máy chủ đăng nhập. Cần có mạng để đăng nhập.' };
    }
  });

  ipcMain.handle('band-operator-auth-new-password', async (e, { newPassword } = {}) => {
    initBandComm();
    const pending = pendingOperatorCognito;
    if (!pending) return { error: 'Phiên đăng nhập đã hết hạn, vui lòng đăng nhập lại.' };
    if (typeof newPassword !== 'string' || newPassword.length < 8) return { error: 'Mật khẩu mới tối thiểu 8 ký tự.' };
    try {
      const r = await fetch(`${IDENTITY_API_BASE}/login`, {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: pending.email, session: pending.session, newPassword }),
        signal: AbortSignal.timeout(15000)
      });
      const j = await r.json().catch(() => ({}));
      if (!r.ok || !j.idToken) return { error: j.error || 'Không đổi được mật khẩu, vui lòng đăng nhập lại.' };
      pendingOperatorCognito = null;
      bandOperatorAuthStore.save({
        email: pending.email, idToken: j.idToken, accessToken: j.accessToken,
        refreshToken: j.refreshToken, expiresAt: Date.now() + (Number(j.expiresIn) || 3600) * 1000
      });
      if (j.room && j.room.code) {
        const curCfg = bandCommStore.load();
        bandCommStore.save({
          ...curCfg,
          room: {
            ...curCfg.room,
            code: j.room.code,
            name: j.room.name || curCfg.room.name,
            password: j.room.password || curCfg.room.password
          }
        });
      }
      if (!commServer.isRunning()) await startBandComm();
      return { ok: true, room: j.room };
    } catch (err) {
      return { error: 'Không kết nối được máy chủ đăng nhập. Cần có mạng để đăng nhập.' };
    }
  });

  // Đăng xuất operator — dừng hẳn Kênh Band ngay để trạng thái "đã đăng xuất"
  // là thật, không phải chỉ xoá session mà server vẫn chạy ngầm.
  ipcMain.handle('band-operator-auth-logout', () => {
    initBandComm();
    bandOperatorAuthStore.clear();
    stopBandComm();
    sendBandStatus();
    return { ok: true };
  });

  ipcMain.handle('band-comm-send', (e, payload) => {
    if (!commServer) return null;
    return commServer.operatorSend(payload || {});
  });

  ipcMain.handle('band-comm-ack', (e, payload) => {
    if (!commServer) return [];
    return commServer.operatorAck(payload || {});
  });

  ipcMain.handle('band-comm-resolve', (e, payload) => {
    if (!commServer) return null;
    return commServer.operatorResolve(payload || {});
  });


  // Đã gỡ các IPC chết từ GĐ2: band-comm-open-firewall, band-comm-tunnel-check-login/-login/-create.

  // Chép bộ file mẫu định dạng nhập (bài hát JSON/TXT, Kinh Thánh XML, hướng dẫn) ra thư mục
  // do người dùng chọn qua dialog. Nguồn cố định trong gói app, không nhận đường dẫn từ renderer.
  ipcMain.handle('export-import-templates', async () => {
    try {
      const srcDir = path.join(__dirname, 'templates', 'import');
      if (!fs.existsSync(srcDir)) return { success: false, error: 'Không tìm thấy bộ file mẫu trong ứng dụng.' };
      const parent = mainWindow && !mainWindow.isDestroyed() ? mainWindow : undefined;
      const opts = { title: 'Chọn nơi lưu file mẫu định dạng nhập dữ liệu', properties: ['openDirectory', 'createDirectory'], buttonLabel: 'Lưu vào thư mục này' };
      const r = parent ? await dialog.showOpenDialog(parent, opts) : await dialog.showOpenDialog(opts);
      if (r.canceled || !r.filePaths || !r.filePaths[0]) return { canceled: true };
      const target = path.join(r.filePaths[0], 'PresentationForChurch-MauNhapDuLieu');
      fs.mkdirSync(target, { recursive: true });
      const copied = [];
      for (const f of fs.readdirSync(srcDir)) {
        const from = path.join(srcDir, f);
        if (!fs.statSync(from).isFile()) continue;
        fs.copyFileSync(from, path.join(target, f));
        copied.push(f);
      }
      try { shell.openPath(target); } catch (e) {}
      return { success: true, path: target, files: copied };
    } catch (e) {
      console.error('export-import-templates error:', e);
      return { success: false, error: e.message || String(e) };
    }
  });

  // Mở link ngoài (icon "Hỗ trợ" trong sidebar Kênh Band) qua trình duyệt/app
  // mặc định của hệ điều hành thay vì điều hướng cả cửa sổ renderer. Allowlist
  // scheme phòng khi sau này URL không còn hardcode trong index.html nữa.
  ipcMain.handle('open-external', (e, url) => {
    return openExternalSafe(url);
  });

  ipcMain.handle('quit-app', () => {
    app.quit();
    return true;
  });

  ipcMain.handle('get-cpu-usage', () => {
    return getCpuUsage();
  });

  // Chỉ dùng cho import bài hát: không nhận options tùy ý từ renderer (title/filters
  // cố định), và ghi nhớ file đã chọn để import-songs-from-file chỉ đọc đúng các file này.
  ipcMain.handle('show-open-dialog-multi', async (event, options) => {
    const title = options && typeof options.title === 'string' ? options.title.slice(0, 120) : 'Import bài hát';
    const parent = mainWindow && !mainWindow.isDestroyed() ? mainWindow : undefined;
    const dialogOptions = {
      title,
      filters: [{ name: 'Song files', extensions: ['txt', 'docx', 'json'] }],
      properties: ['openFile', 'multiSelections']
    };
    const result = parent ? await dialog.showOpenDialog(parent, dialogOptions) : await dialog.showOpenDialog(dialogOptions);
    if (!result.canceled) result.filePaths.forEach(p => approvePath(approvedSongImportPaths, p));
    return result;
  });

  ipcMain.handle('import-songs-from-file', async (event, filePaths) => {
    let mammoth = null;
    try { mammoth = require('mammoth'); } catch (e) { /* not installed */ }
    const results = [];
    if (!Array.isArray(filePaths)) return results;
    for (const filePath of filePaths) {
      if (!isApprovedPath(approvedSongImportPaths, filePath)) {
        console.warn('[security] import-songs-from-file từ chối đường dẫn chưa qua dialog:', filePath);
        continue;
      }
      const ext = path.extname(filePath).toLowerCase();
      const title = path.basename(filePath, ext);
      let lyrics = '';
      try {
        if (fs.statSync(filePath).size > MAX_IMPORT_FILE_BYTES) {
          console.warn('[Import] bỏ qua file quá lớn:', filePath);
          results.push({ type: 'rejected', file: path.basename(filePath), reason: 'Quá lớn (>20 MB)' });
          continue;
        }
      } catch (e) { continue; }
      const resultsBefore = results.length;
      if (ext === '.txt') {
        lyrics = fs.readFileSync(filePath, 'utf8').replace(/\r\n/g, '\n').trim();
        results.push({ title, lyrics, ext });
      } else if (ext === '.docx' && mammoth) {
        const r = await mammoth.extractRawText({ path: filePath });
        lyrics = r.value.trim();
        results.push({ title, lyrics, ext });
      } else if (ext === '.json') {
        try {
          let content = JSON.parse(fs.readFileSync(filePath, 'utf8'));
          // Cho phép bọc dạng { "songs": [ ... ] } (khớp file xuất từ các bản cũ)
          if (content && !Array.isArray(content) && Array.isArray(content.songs)) content = content.songs;
          if (Array.isArray(content)) {
            const summary = importSongArray(content);
            console.log(`[Import] ${path.basename(filePath)}: thêm ${summary.added}, trùng ${summary.skipped}, lỗi ${summary.invalid}.`);
            results.push({ type: 'json-array', imported: true, added: summary.added, skipped: summary.skipped, invalid: summary.invalid, total: summary.total, file: path.basename(filePath) });
          } else if (content && typeof content === 'object') {
            results.push({ type: 'json-object', data: content });
          } else {
            results.push({ type: 'rejected', file: path.basename(filePath), reason: 'JSON phải là một bài hát hoặc một mảng các bài hát' });
          }
        } catch (e) {
          console.error('Failed to parse JSON file:', filePath, e);
          results.push({ type: 'rejected', file: path.basename(filePath), reason: 'File JSON không hợp lệ: ' + (e && e.message || e) });
        }
      }
      // Định dạng không hỗ trợ (hoặc .docx mà thư viện đọc không có) → báo, không bỏ qua im lặng
      if (results.length === resultsBefore) {
        results.push({ type: 'rejected', file: path.basename(filePath), reason: ext === '.docx' ? 'Không đọc được file .docx' : 'Định dạng không hỗ trợ (chỉ .txt, .docx, .json)' });
      }
    }
    return results;
  });

  createWindow();

});


app.on('window-all-closed', () => {
  cleanupAndExit();
});

app.on('before-quit', (e) => {
  // app.quit() (menu Thoát…) đi đường này, KHÔNG qua sự kiện 'close' của cửa sổ -> hỏi lưu ở đây.
  if (!exitConfirmed && !isShuttingDown && mainWindow && !mainWindow.isDestroyed()) {
    e.preventDefault();
    if (askingToSaveBeforeExit) return;
    askingToSaveBeforeExit = true;
    confirmSaveBeforeExit().then((ok) => ok, () => true).then((ok) => {
      askingToSaveBeforeExit = false;
      if (ok) { exitConfirmed = true; app.quit(); }
    });
    return;
  }
  cleanupAndExit();
});
