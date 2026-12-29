// Gói phần web cho app iPad/iPhone: tạo www.pack trong mobile/ios/PresentationForChurch.swiftpm (không commit).
// Một file duy nhất vì Swift Playgrounds chậm khi dự án có hàng trăm file. Cách đọc: WwwPack trong WebContent.swift.
//   node mobile/build-ios.mjs [--zip <file.zip>]     PFC_CONTENT=1 để kèm bài hát, Kinh Thánh của data/
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

const HERE = import.meta.dirname, APP = path.join(HERE, 'ios/PresentationForChurch.swiftpm');
const version = JSON.parse(fs.readFileSync(path.join(HERE, '../package.json'), 'utf8')).version;
if (!fs.readFileSync(path.join(APP, 'Package.swift'), 'utf8').includes(`displayVersion: "${version}"`)) throw new Error('Package.swift: displayVersion phải là ' + version);

const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'pfc-ios-'));
execFileSync('node', [path.join(HERE, 'build-www.mjs'), tmp], { stdio: 'inherit' });
const index = {}, parts = [];
let at = 0;
for (const f of fs.readdirSync(tmp, { recursive: true, withFileTypes: true })) {
  if (!f.isFile()) continue;
  const full = path.join(f.parentPath, f.name), b = fs.readFileSync(full);
  index[path.relative(tmp, full).split(path.sep).join('/')] = [at, b.length];
  parts.push(b); at += b.length;
}
fs.rmSync(tmp, { recursive: true, force: true });
const head = Buffer.from(JSON.stringify(index)), size = Buffer.alloc(4);
size.writeUInt32BE(head.length);
fs.writeFileSync(path.join(APP, 'www.pack'), Buffer.concat([size, head, ...parts]));
console.log('www.pack:', (at / 1048576).toFixed(1), 'MB,', parts.length, 'file');

const z = process.argv.indexOf('--zip');
if (z > 0) {
  const out = path.resolve(process.argv[z + 1]);
  fs.rmSync(out, { force: true });
  execFileSync('zip', ['-qr', out, path.basename(APP), '-x', '*/.build/*', '*/.swiftpm/*', '*.DS_Store'], { cwd: path.dirname(APP) });
  console.log('→', out);
}
