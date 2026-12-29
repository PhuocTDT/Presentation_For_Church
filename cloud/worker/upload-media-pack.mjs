// Đưa thư mục media/ lên kho R2 để app Android tải (GET /media-pack). Cần đã đăng nhập: npx wrangler login
//   npx wrangler r2 bucket create church-media-pack     (một lần)
//   node cloud/worker/upload-media-pack.mjs              (chạy lại chỉ tải lên file mới)
// Tên object = SHA-256 của nội dung, danh sách nằm ở index.json. File bỏ khỏi media/ biến mất khỏi danh sách, object cũ vẫn nằm trong bucket.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import crypto from 'node:crypto';
import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const HERE = path.dirname(fileURLToPath(import.meta.url)), DIR = path.resolve(HERE, '../../media'), BUCKET = 'church-media-pack';
const TYPES = { '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.png': 'image/png', '.mp4': 'video/mp4', '.m4v': 'video/mp4', '.mov': 'video/quicktime', '.webm': 'video/webm' };
const TMP = fs.mkdtempSync(path.join(os.tmpdir(), 'media-pack-'));

export function buildIndex(dir) {
  return fs.readdirSync(dir).filter((n) => TYPES[path.extname(n).toLowerCase()]).sort().map((name) => {
    const data = fs.readFileSync(path.join(dir, name)); return { name, key: crypto.createHash('sha256').update(data).digest('hex'), size: data.length };
  });
}
// Windows cần shell để chạy npx; mọi tham số ở đây là chữ cố định, mã hex hoặc đường dẫn file tạm nên không cần thoát ký tự
const wrangler = (args) => new Promise((ok) => { let out = ''; const p = spawn('npx', ['--yes', 'wrangler@4', 'r2', 'object', ...args, '--remote'], { cwd: HERE, shell: process.platform === 'win32' }); p.stdout.on('data', (d) => { out += d; }); p.stderr.on('data', (d) => { out += d; }); p.on('close', (code) => ok({ code, out })); });
const q = (p) => (process.platform === 'win32' ? `"${p}"` : p);

async function main() {
  const files = buildIndex(DIR), old = path.join(TMP, 'old.json'); let have = new Set();
  const got = await wrangler(['get', `${BUCKET}/index.json`, '--file', q(old)]);
  if (got.code === 0) have = new Set(JSON.parse(fs.readFileSync(old, 'utf8')).files.map((f) => f.key));
  else if (!/not exist|not found|404/i.test(got.out)) { console.error(got.out); process.exit(1); }
  const need = files.filter((f, i) => !have.has(f.key) && files.findIndex((x) => x.key === f.key) === i); let n = 0; console.log(`${files.length} file, cần tải lên ${need.length}`);
  await Promise.all([1, 2, 3].map(async () => {
    for (let f; (f = need.shift());) {
      const tmp = path.join(TMP, f.key); fs.copyFileSync(path.join(DIR, f.name), tmp);   // tên file gốc có dấu cách, dấu tiếng Việt
      const r = await wrangler(['put', `${BUCKET}/${f.key}`, '--file', q(tmp), '--content-type', TYPES[path.extname(f.name).toLowerCase()]]); fs.unlinkSync(tmp);
      if (r.code) { console.error(f.name + '\n' + r.out); process.exit(1); } console.log(`${++n}. ${f.name}`);
    }
  }));
  const idx = path.join(TMP, 'index.json'); fs.writeFileSync(idx, JSON.stringify({ files }));   // đưa danh sách lên sau cùng: app không bao giờ thấy file chưa có
  const r = await wrangler(['put', `${BUCKET}/index.json`, '--file', q(idx), '--content-type', 'application/json']); if (r.code) { console.error(r.out); process.exit(1); }
  console.log('Xong.');
}
if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) await main();
