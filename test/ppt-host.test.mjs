// Trình điều khiển PowerPoint/WPS: bộ lọc sự kiện (luôn chạy) và ppt-host.ps1 THẬT qua createPptController,
// với PowerPoint + cửa sổ Windows giả (cần PowerShell: biến PWSH hoặc `pwsh`/`powershell` trên PATH).
//   node --test test/ppt-host.test.mjs
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const require = createRequire(import.meta.url);
const { createPptController, parseEvent } = require(path.join(ROOT, 'src/ppt/ppt-controller.js'));
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

test('sự kiện từ host được làm sạch', () => {
  assert.equal(parseEvent('không phải json'), null);
  assert.equal(parseEvent('{"ev":"lạ"}'), null);
  assert.deepEqual(parseEvent('﻿{"ev":"ready","x":1}'), { ev: 'ready' });
  const opened = parseEvent(JSON.stringify({ ev: 'opened', count: 2, titles: ['a\u0007b', 'x'.repeat(500)], suite: '<img>', window: 'yes' }));
  assert.equal(opened.titles[0], 'a b');
  assert.equal(opened.titles[1].length, 120);
  assert.equal(opened.suite, 'Microsoft PowerPoint');
  assert.equal(opened.window, false);
  assert.deepEqual(parseEvent('{"ev":"opened","count":1,"titles":"một slide"}').titles, ['một slide']);   // PowerShell có thể bỏ mảng 1 phần tử
  assert.equal(parseEvent('{"ev":"error","code":"rm -rf"}').code, 'command-failed');
});

const shell = [process.env.PWSH, 'pwsh', 'powershell'].filter(Boolean)
  .find((c) => spawnSync(c, ['-NoProfile', '-Command', 'exit 0']).status === 0);

// Thay ppt-win32.ps1: PowerPoint và cửa sổ giả, ghi lại mọi lệnh vào calls.log. File flags/*.on đổi hành vi.
const STUB = String.raw`
$script:log = Join-Path $PSScriptRoot 'calls.log'
function Note($t) { [IO.File]::AppendAllText($script:log, "$t` + '`' + String.raw`n") }
function Flag($n) { Test-Path (Join-Path $PSScriptRoot "$n.on") }
function Get-OfficeProcessNames { if (Flag 'running') { 'wpp' } else { @() } }
function New-PptApplication {
    Note 'new-app'
    $view = [pscustomobject]@{ CurrentShowPosition = 1; Click = 0; State = 1 }
    $view | Add-Member ScriptMethod GetClickIndex { $this.Click }
    $view | Add-Member ScriptMethod GetClickCount { 2 }
    $view | Add-Member ScriptMethod Next { Note 'Next'; if ($this.Click -lt 2) { $this.Click++ } else { $this.CurrentShowPosition++; $this.Click = 0 } }
    $view | Add-Member ScriptMethod Previous { Note 'Previous'; if ($this.Click -gt 0) { $this.Click-- } else { $this.CurrentShowPosition-- } }
    $view | Add-Member ScriptMethod GotoSlide { param($n) Note "GotoSlide $n"; $this.CurrentShowPosition = $n; $this.Click = 0 }
    $view | Add-Member ScriptMethod Exit { Note 'Exit' }
    $global:fakeView = $view
    $settings = [pscustomobject]@{ ShowType = 0; ShowPresenterView = 1 }
    $settings | Add-Member ScriptMethod Run { Note 'Run'; [pscustomobject]@{ View = $global:fakeView } }
    $slides = [pscustomobject]@{ Count = 3 }
    $slides | Add-Member ScriptMethod Item { param($i)
        $slide = [pscustomobject]@{ Index = $i; Shapes = @([pscustomobject]@{ HasTextFrame = $true; TextFrame = [pscustomobject]@{ HasText = $true; TextRange = [pscustomobject]@{ Text = "Bài số $i" } } }) }
        $slide | Add-Member ScriptMethod Export { param($file, $type, $w, $h) Note "Export $($this.Index) $type $($w)x$($h)"; [IO.File]::WriteAllText($file, 'png') }
        $slide }
    $global:fakePres = [pscustomobject]@{ Slides = $slides; SlideShowSettings = $settings; Saved = 0; PageSetup = [pscustomobject]@{ SlideWidth = 720; SlideHeight = 540 } }
    $global:fakePres | Add-Member ScriptMethod Close { Note "Close saved=$($this.Saved)" }
    $presentations = [pscustomobject]@{ Count = 0 }
    $presentations | Add-Member ScriptMethod Open { param($path, $ro, $untitled, $window) Note "Open $path ro=$ro window=$window security=$($global:fakeApp.AutomationSecurity)"; if (Flag 'badfile') { throw 'hỏng' }; $global:fakePres }
    $shows = [pscustomobject]@{}
    $shows | Add-Member ScriptProperty Count { if (Flag 'exited') { 0 } else { 1 } }
    $global:fakeApp = [pscustomobject]@{ Name = 'WPS Presentation'; Path = 'C:\Kingsoft'; AutomationSecurity = 1; Presentations = $presentations; SlideShowWindows = $shows }
    $global:fakeApp | Add-Member ScriptMethod Quit { Note 'Quit' }
    $global:fakeApp
}
function Get-OfficeWindowHandles { 11 }
function Find-ShowWindow($ssw, $before) { Note "find before=$($before -join ',')"; if (Flag 'nowindow') { 0 } else { 77 } }
function Test-ShowWindow($handle) { -not (Flag 'gone') }
function Set-ShowWindowFront($handle, $rect) { Note "front $handle $($rect.X),$($rect.Y) $($rect.W)x$($rect.H)" }
function Repair-ShowWindow($handle, $rect) { if (Flag 'minimized') { Remove-Item (Join-Path $PSScriptRoot 'minimized.on'); Set-ShowWindowFront $handle $rect }; $false }
`;

test('ppt-host.ps1: mở, chuyển bước, giữ cửa sổ, đóng', { skip: !shell && 'không có PowerShell' }, async () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'pfc-ppt-'));
  fs.copyFileSync(path.join(ROOT, 'src/ppt/ppt-host.ps1'), path.join(dir, 'ppt-host.ps1'));
  fs.writeFileSync(path.join(dir, 'ppt-win32.ps1'), '﻿' + STUB);
  const flag = (n, on = true) => (on ? fs.writeFileSync(path.join(dir, n + '.on'), '') : fs.rmSync(path.join(dir, n + '.on'), { force: true }));
  const events = [];
  const ppt = createPptController({ command: shell, args: ['-NoProfile', '-NonInteractive', '-File', path.join(dir, 'ppt-host.ps1')], onEvent: (e) => events.push(e), log: (m) => events.push({ ev: 'log', m }) });
  const calls = () => (fs.existsSync(path.join(dir, 'calls.log')) ? fs.readFileSync(path.join(dir, 'calls.log'), 'utf8').trim().split('\n') : []);
  const until = async (fn, what) => {
    for (let i = 0; i < 100; i++) { if (fn()) return; await sleep(100); }
    assert.fail(what + ' — sự kiện: ' + JSON.stringify(events) + ' — lệnh: ' + JSON.stringify(calls()));
  };
  const pos = () => events.filter((e) => e.ev === 'pos').at(-1);
  const rect = { x: 1920, y: 0, width: 1280, height: 720 };
  const file = path.join(dir, "Bài 'thử'; $x.pptx");   // tên có dấu, dấu nháy, ký tự PowerShell
  try {
    ppt.open({ path: file, rect });
    await until(() => events.some((e) => e.ev === 'opened'), 'mở file');
    const opened = events.find((e) => e.ev === 'opened');
    assert.deepEqual([opened.count, opened.suite, opened.window, opened.macrosOff], [3, 'WPS Office', true, true]);
    assert.deepEqual(opened.titles, ['Bài số 1', 'Bài số 2', 'Bài số 3']);
    assert.deepEqual(calls().slice(0, 5), ['new-app', `Open ${file} ro=-1 window=0 security=3`, 'Run', 'find before=11', 'front 77 1920,0 1280x720']);

    ppt.next(); await until(() => pos()?.click === 1, 'next = một lần bấm');
    ppt.goto(3); await until(() => pos()?.slide === 3, 'nhảy slide');
    ppt.goto(99); ppt.next(); ppt.next(); await until(() => pos()?.click === 2, 'bước cuối');
    const before = calls().filter((c) => c === 'Next').length;
    ppt.next(); ppt.prev(); await until(() => pos()?.click === 1, 'lùi');
    assert.equal(calls().filter((c) => c === 'Next').length, before, 'ở bước cuối thì không thoát trình chiếu');
    assert.ok(!calls().includes('GotoSlide 99'));

    flag('minimized');   // WPS tự thu nhỏ → kéo lại
    const fronts = () => calls().filter((c) => c.startsWith('front')).length;
    const n = fronts(); await until(() => fronts() > n, 'kéo lại cửa sổ bị thu nhỏ');
    ppt.hide(); await sleep(600); flag('minimized'); const m = fronts(); await sleep(1200);
    assert.equal(fronts(), m, 'đang Clear thì không kéo lên');
    flag('minimized', false); ppt.show(); await until(() => fronts() > m, 'bỏ Clear');

    ppt.close(); await until(() => events.some((e) => e.ev === 'closed' && e.reason === 'command'), 'đóng');
    assert.ok(calls().includes('Exit') && calls().includes('Close saved=-1'));

    events.length = 0;
    ppt.open({ path: file, rect, slide: 2, hidden: true });
    await until(() => pos()?.slide === 2, 'mở ở slide 2 khi đang Clear');
    assert.equal(calls().filter((c) => c === 'new-app').length, 1, 'dùng lại chương trình đang mở');
    flag('gone'); await until(() => events.some((e) => e.ev === 'closed' && e.reason === 'gone'), 'người dùng thoát trình chiếu');
    flag('gone', false);

    // chương trình chỉ giấu cửa sổ khi thoát: danh sách trình chiếu rỗng là đủ để coi như đã đóng
    events.length = 0;
    ppt.open({ path: file, rect });
    await until(() => events.some((e) => e.ev === 'opened'), 'mở lại');
    flag('exited'); await until(() => events.some((e) => e.ev === 'closed' && e.reason === 'gone'), 'thoát mà cửa sổ còn');
    flag('exited', false);

    events.length = 0; flag('badfile');
    ppt.open({ path: file, rect });
    await until(() => events.some((e) => e.ev === 'error' && e.code === 'open-failed'), 'file hỏng');
    flag('badfile', false);

    // hình từng slide: mở riêng (chỉ đọc, không cửa sổ), xuất đúng tỉ lệ, đóng lại
    events.length = 0;
    const out = path.join(dir, 'hình'); fs.mkdirSync(out);
    const exports = () => calls().filter((c) => c.startsWith('Export'));
    const done = () => events.find((e) => e.ev === 'thumbs-done');
    ppt.thumbs({ id: 'k1', path: file, dir: out });
    await until(done, 'xuất hình');
    assert.deepEqual([done().id, done().ok], ['k1', true]);
    assert.equal(events.find((e) => e.ev === 'thumbs').count, 3);
    assert.deepEqual(exports(), ['Export 1 PNG 1920x1440', 'Export 2 PNG 1920x1440', 'Export 3 PNG 1920x1440']);
    assert.deepEqual(fs.readdirSync(out).sort(), ['slide-1.png', 'slide-2.png', 'slide-3.png']);
    assert.deepEqual(events.filter((e) => e.ev === 'thumb').map((e) => e.index), [1, 2, 3]);

    // đang trình chiếu: không mở bài khác chỉ để lấy hình, làm sau khi đóng
    events.length = 0;
    ppt.open({ path: file, rect });
    await until(() => events.some((e) => e.ev === 'opened'), 'mở để chiếu');
    const opens = () => calls().filter((c) => c.startsWith('Open')).length;
    const before2 = opens();
    ppt.thumbs({ id: 'k2', path: file + '.khác.pptx', dir: out });
    await sleep(1200);
    assert.equal(opens(), before2, 'chưa mở thêm khi đang chiếu');
    ppt.close();
    await until(done, 'xuất hình sau khi đóng');
    assert.deepEqual([done().id, done().ok], ['k2', true]);

    // chiếu bài chưa có hình: xuất dần từ chính bài đang chiếu
    events.length = 0;
    const opens3 = opens();
    ppt.open({ path: file, rect, thumbs: { id: 'k3', dir: out } });
    await until(done, 'xuất hình từ bài đang chiếu');
    assert.equal(opens(), opens3 + 1, 'không mở file lần hai');
    assert.deepEqual([done().id, done().ok], ['k3', true]);
    ppt.close();

    await ppt.stop();
    assert.ok(calls().includes('Quit'), 'app tự mở thì tự tắt');
  } finally {
    await ppt.stop();
    fs.rmSync(dir, { recursive: true, force: true });
  }
});
