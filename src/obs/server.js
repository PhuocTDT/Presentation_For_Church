/* Phụ đề dưới (lower third) cho OBS — máy chủ HTTP CHỈ nghe 127.0.0.1.
 *
 * OBS thêm URL này làm "Browser Source" (nền trong suốt). main.js đẩy vào đúng nội dung nó gửi cho Screen Live
 * nên hai màn luôn cùng một câu/khổ. Không phụ thuộc Electron (test bằng node thuần).
 *
 * Bảo mật: chỉ 127.0.0.1; chỉ GET; bảng đường dẫn cố định (không ghép đường dẫn từ URL); kiểm Host để chặn
 * DNS rebinding; không có CORS nên trang web khác không đọc được luồng sự kiện.
 */
'use strict';

const http = require('http');
const fs = require('fs');
const path = require('path');

const DEFAULT_PORT = 17321;
const PORT_TRIES = 6;
const MAX_CLIENTS = 16;
const MAX_TEXT = 8000;
const CSP = "default-src 'none'; script-src 'self'; style-src 'self' 'unsafe-inline'; font-src 'self'; connect-src 'self'; base-uri 'none'; form-action 'none'";
const FONT_TYPES = { '.ttf': 'font/ttf', '.otf': 'font/otf', '.woff': 'font/woff', '.woff2': 'font/woff2' };

function cleanString(v, max) {
  return typeof v === 'string' ? v.slice(0, max) : '';
}

// size: cỡ chữ theo khung 960×540, cùng đơn vị với Edit Song. bandOpacity: độ đậm nền sau chữ (%, 0 = không nền).
const DEFAULT_OPTIONS = { size: 28, bandOpacity: 64 };
const LEGACY_SIZES = { s: 23, m: 28, l: 35 };   // cài đặt bản cũ: 'Nhỏ' / 'Vừa' / 'Lớn'

function clampInt(v, min, max, fallback) {
  const n = typeof v === 'number' || (typeof v === 'string' && v.trim()) ? Math.round(Number(v)) : NaN;
  return Number.isFinite(n) ? Math.min(max, Math.max(min, n)) : fallback;
}

/** Gộp tuỳ chọn mới vào `base`; giá trị sai thì giữ nguyên. Đọc được cả dạng cũ { size: 's'|'m'|'l', band }. */
function normalizeOptions(raw, base = DEFAULT_OPTIONS) {
  const o = raw || {};
  const legacy = Object.prototype.hasOwnProperty.call(LEGACY_SIZES, o.size) ? LEGACY_SIZES[o.size] : null;
  const fallbackBand = o.band === false ? 0 : base.bandOpacity;
  return {
    size: legacy || clampInt(o.size, 8, 250, base.size),
    bandOpacity: clampInt(o.bandOpacity, 0, 100, fallbackBand)
  };
}

function cssString(v) {
  return String(v).replace(/[\\']/g, '\\$&').replace(/[\r\n<>]/g, ' ');
}

/** Gộp gói tin gửi cho Screen Live vào trạng thái phụ đề. text null/không có = giữ chữ đang hiện. */
function reduceState(state, data) {
  const next = { ...state };
  if (!data || typeof data !== 'object') return next;
  if (typeof data.text === 'string') next.text = data.text.slice(0, MAX_TEXT);
  if (data.style && typeof data.style === 'object') {
    next.fontFamily = cleanString(data.style.fontFamily, 120);
  }
  return next;
}

function createObsServer({ rootDir, listCustomFonts = () => [], port = DEFAULT_PORT, log = console }) {
  let server = null;
  let boundPort = 0;
  const clients = new Set();
  let state = { text: '', fontFamily: '' };
  let options = { ...DEFAULT_OPTIONS };

  const obsDir = path.join(rootDir, 'src', 'obs');
  const read = (file) => fs.readFileSync(file);

  function staticFiles() {
    const files = new Map([
      ['/', [path.join(obsDir, 'lower.html'), 'text/html; charset=utf-8']],
      ['/lower.js', [path.join(obsDir, 'lower.js'), 'text/javascript; charset=utf-8']]
    ]);
    for (const sub of ['cmg-sans', 'google']) {
      let names = [];
      try { names = fs.readdirSync(path.join(rootDir, 'fonts', sub)); } catch (e) { /* thư mục không có */ }
      for (const name of names) {
        const type = FONT_TYPES[path.extname(name).toLowerCase()];
        if (type) files.set(`/fonts/${sub}/${encodeURIComponent(name)}`, [path.join(rootDir, 'fonts', sub, name), type]);
      }
    }
    for (const font of listCustomFonts()) {
      const type = font && font.filePath && FONT_TYPES[path.extname(font.filePath).toLowerCase()];
      if (type) files.set(`/fonts/custom/${encodeURIComponent(path.basename(font.filePath))}`, [font.filePath, type]);
    }
    return files;
  }

  function fontsCss() {
    let css = '';
    // CMG Sans: tên họ suy từ tên file, giống khai báo trong live.html.
    const WEIGHT_NAMES = { Regular: '', RegularCn: 'Condensed', MediumCn: 'Condensed Medium', SemiBoldCn: 'Condensed SemiBold', BoldCn: 'Condensed Bold' };
    let names = [];
    try { names = fs.readdirSync(path.join(rootDir, 'fonts', 'cmg-sans')); } catch (e) { /* không có */ }
    for (const name of names) {
      const m = /^CMGSans-([A-Za-z]+)\.ttf$/.exec(name);
      if (!m) continue;
      const suffix = m[1] in WEIGHT_NAMES ? WEIGHT_NAMES[m[1]] : m[1].replace(/([a-z])([A-Z])/g, '$1 $2').replace('Extra Bold', 'ExtraBold').replace('Extra Light', 'ExtraLight').replace('Semi Bold', 'SemiBold');
      const family = suffix ? `CMG Sans ${suffix}` : 'CMG Sans';
      css += `@font-face{font-family:'${family}';src:url('/fonts/cmg-sans/${encodeURIComponent(name)}') format('truetype')}\n`;
    }
    try {
      css += read(path.join(rootDir, 'src', 'css', 'google-fonts.css')).toString('utf8').split('../../fonts/google/').join('/fonts/google/');
    } catch (e) { /* không có */ }
    for (const font of listCustomFonts()) {
      if (!font || !font.filePath || !font.displayName) continue;
      css += `\n@font-face{font-family:'${cssString(font.displayName)}';src:url('/fonts/custom/${encodeURIComponent(path.basename(font.filePath))}')}`;
    }
    return css;
  }

  const payload = () => `data: ${JSON.stringify({ ...state, ...options })}\n\n`;
  const broadcast = () => { const p = payload(); for (const res of clients) res.write(p); };

  function handle(req, res) {
    const host = String(req.headers.host || '').toLowerCase();
    if (host !== `127.0.0.1:${boundPort}` && host !== `localhost:${boundPort}`) { res.writeHead(403).end(); return; }
    if (req.method !== 'GET') { res.writeHead(405).end(); return; }
    const pathname = String(req.url || '/').split('?')[0];
    const base = { 'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff', 'Content-Security-Policy': CSP };

    if (pathname === '/events') {
      if (clients.size >= MAX_CLIENTS) { res.writeHead(503).end(); return; }
      res.writeHead(200, { ...base, 'Content-Type': 'text/event-stream; charset=utf-8', Connection: 'keep-alive' });
      res.write('retry: 2000\n\n' + payload());
      clients.add(res);
      req.on('close', () => clients.delete(res));
      return;
    }
    if (pathname === '/fonts.css') {
      res.writeHead(200, { ...base, 'Content-Type': 'text/css; charset=utf-8' }).end(fontsCss());
      return;
    }
    const entry = staticFiles().get(pathname);
    if (!entry) { res.writeHead(404).end(); return; }
    let body;
    try { body = read(entry[0]); } catch (e) { res.writeHead(404).end(); return; }
    res.writeHead(200, { ...base, 'Content-Type': entry[1] }).end(body);
  }

  function listen(candidate) {
    return new Promise((resolve, reject) => {
      const s = http.createServer(handle);
      s.once('error', reject);
      s.listen(candidate, '127.0.0.1', () => { s.removeListener('error', reject); resolve(s); });
    });
  }

  // Giữ cổng cố định để URL trong OBS không đổi; bận thì thử vài cổng kế tiếp.
  let starting = null;
  function start() {
    if (server) return Promise.resolve(boundPort);
    if (starting) return starting;
    starting = (async () => {
      let lastError = null;
      for (let i = 0; i < PORT_TRIES; i++) {
        try {
          server = await listen(port ? port + i : 0);
          boundPort = server.address().port;
          server.on('error', (e) => log.error('[OBS] server:', e.message));
          return boundPort;
        } catch (e) { lastError = e; }
      }
      throw lastError;
    })().finally(() => { starting = null; });
    return starting;
  }

  function stop() {
    for (const res of clients) res.end();
    clients.clear();
    if (server) { server.close(); server.closeAllConnections?.(); }
    server = null;
    boundPort = 0;
  }

  return {
    start,
    stop,
    update(data) { state = reduceState(state, data); broadcast(); },
    clear() { state = { ...state, text: '' }; broadcast(); },
    setOptions(next) {
      options = normalizeOptions(next, options);
      broadcast();
    },
    get url() { return server ? `http://127.0.0.1:${boundPort}/` : ''; },
    get running() { return !!server; },
    get clientCount() { return clients.size; }
  };
}

module.exports = { createObsServer, reduceState, normalizeOptions, DEFAULT_PORT };
