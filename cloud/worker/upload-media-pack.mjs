// Đưa thư mục media/ lên kho R2 để app Android tải (GET /media-pack). Cần đã đăng nhập: npx wrangler login
//   npx wrangler r2 bucket create church-media-pack     (một lần)
//   node cloud/worker/upload-media-pack.mjs              (rớt mạng thì tự thử lại; chạy lại là tiếp phần còn thiếu)
// Tên object = SHA-256 của nội dung, danh sách nằm ở index.json. File bỏ khỏi media/ biến mất khỏi danh sách, object cũ vẫn nằm trong bucket.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import crypto from 'node:crypto';
import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const HERE = path.dirname(fileURLToPath(import.meta.url)), DIR = path.resolve(HERE, '../../media'), BUCKET = 'church-media-pack';
const TYPES = { '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.png': 'image/png', '.mp4': 'video/mp4', '.m4v': 'video/mp4', '.mov': 'video/quicktime', '.webm': 'video/webm' };
const DONE = path.join(HERE, '.wrangler', 'media-pack-done.txt');   // mã các file đã lên R2; tạo lại bucket thì xóa file này
const WAIT = Number(process.env.MEDIA_PACK_WAIT_MS) || 5000, TRIES = 6;

export function buildIndex(dir) {
  return fs.readdirSync(dir).filter((n) => TYPES[path.extname(n).toLowerCase()]).sort().map((name) => {
    const data = fs.readFileSync(path.join(dir, name)); return { name, key: crypto.createHash('sha256').update(data).digest('hex'), size: data.length };
  });
}
// Windows cần shell để chạy npx; mọi tham số ở đây là chữ cố định, mã hex hoặc đường dẫn file tạm nên không cần thoát ký tự
const once = (args) => new Promise((ok) => { let out = ''; const p = spawn('npx', ['--yes', 'wrangler@4', 'r2', 'object', ...args, '--remote'], { cwd: HERE, shell: process.platform === 'win32' }); p.stdout.on('data', (d) => { out += d; }); p.stderr.on('data', (d) => { out += d; }); p.on('close', (code) => ok({ code, out })); });
const missing = (r) => /not exist|not found|404/i.test(r.out);
async function wrangler(args) {
  for (let i = 1; ; i++) {
    const r = await once(args); if (r.code === 0 || i === TRIES || missing(r)) return r;
    await new Promise((ok) => setTimeout(ok, WAIT * i));
  }
}
const q = (p) => (process.platform === 'win32' ? `"${p}"` : p);

async function main(TMP) {
  const files = buildIndex(DIR), old = path.join(TMP, 'old.json'), have = new Set(fs.existsSync(DONE) ? fs.readFileSync(DONE, 'utf8').split('\n') : []);
  const got = await wrangler(['get', `${BUCKET}/index.json`, '--file', q(old)]);
  if (got.code === 0) JSON.parse(fs.readFileSync(old, 'utf8')).files.forEach((f) => have.add(f.key));
  else if (!missing(got)) { console.error(got.out); return 1; }
  const need = files.filter((f, i) => !have.has(f.key) && files.findIndex((x) => x.key === f.key) === i), all = need.length, failed = []; let n = 0; console.log(`${files.length} file, cần tải lên ${all}`);
  fs.mkdirSync(path.dirname(DONE), { recursive: true });
  await Promise.all([1, 2].map(async () => {
    for (let f; failed.length < 3 && (f = need.shift());) {   // hỏng 3 file trong một lần chạy: mạng hoặc tài khoản có vấn đề, dừng
      const tmp = path.join(TMP, f.key); fs.copyFileSync(path.join(DIR, f.name), tmp);   // tên file gốc có dấu cách, dấu tiếng Việt
      const r = await wrangler(['put', `${BUCKET}/${f.key}`, '--file', q(tmp), '--content-type', TYPES[path.extname(f.name).toLowerCase()]]); fs.unlinkSync(tmp);
      if (r.code) { failed.push(f.name); console.error(`Chưa lên được: ${f.name}\n${r.out}`); continue; }
      fs.appendFileSync(DONE, f.key + '\n'); console.log(`${++n}/${all}. ${f.name}`);
    }
  }));
  if (failed.length) { console.error(`Còn ${all - n} file chưa lên. Chạy lại lệnh này để tải tiếp.`); return 1; }
  const idx = path.join(TMP, 'index.json'); fs.writeFileSync(idx, JSON.stringify({ files }));   // đưa danh sách lên sau cùng: app không bao giờ thấy file chưa có
  const r = await wrangler(['put', `${BUCKET}/index.json`, '--file', q(idx), '--content-type', 'application/json']); if (r.code) { console.error(r.out + '\nChưa đưa được danh sách lên. Chạy lại lệnh này.'); return 1; }
  console.log('Xong.'); return 0;
}
if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'media-pack-'));
  try { process.exitCode = await main(tmp); } finally { fs.rmSync(tmp, { recursive: true, force: true }); }
}
