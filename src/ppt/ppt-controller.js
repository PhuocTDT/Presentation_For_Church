/* Điều khiển PowerPoint / WPS qua tiến trình nền ppt-host.ps1 (mỗi lệnh, mỗi sự kiện là một dòng JSON).
 * Không phụ thuộc Electron để test bằng node. Đường dẫn file do main kiểm TRƯỚC khi gọi; ở đây chỉ chuyển qua stdin,
 * không bao giờ ghép vào dòng lệnh.
 */
'use strict';
const { spawn } = require('child_process');

const MAX_SLIDES = 300;
const MAX_LINE = 200000;
const ERROR_CODES = ['no-powerpoint', 'open-failed', 'show-failed', 'command-failed', 'host-failed'];

const int = (v, lo, hi) => Math.max(lo, Math.min(hi, Math.floor(Number(v) || 0)));
const text = (v, max) => String(v == null ? '' : v).replace(/[\u0000-\u001f]+/g, ' ').trim().slice(0, max);

const titlesOf = (list) => (Array.isArray(list) ? list : list == null ? [] : [list]).slice(0, MAX_SLIDES).map((t) => text(t, 120));

/** Sự kiện từ host → dạng đã làm sạch cho renderer, hoặc null nếu dòng không hợp lệ. */
function parseEvent(line) {
  let d;
  try { d = JSON.parse(String(line).replace(/^﻿/, '')); } catch (e) { return null; }
  if (!d || typeof d !== 'object') return null;
  if (d.ev === 'ready') return { ev: 'ready' };
  if (d.ev === 'pos') return { ev: 'pos', slide: int(d.slide, 0, 10000), click: int(d.click, 0, 10000), clicks: int(d.clicks, 0, 10000) };
  if (d.ev === 'closed') return { ev: 'closed', reason: d.reason === 'command' ? 'command' : 'gone' };
  if (d.ev === 'opened') {
    return { ev: 'opened', count: int(d.count, 0, 10000), titles: titlesOf(d.titles), suite: d.suite === 'WPS Office' ? 'WPS Office' : 'Microsoft PowerPoint', window: d.window === true, macrosOff: d.macrosOff === true };
  }
  if (d.ev === 'thumbs') return { ev: 'thumbs', id: text(d.id, 64), count: int(d.count, 0, 10000), titles: titlesOf(d.titles) };
  if (d.ev === 'thumb') return { ev: 'thumb', id: text(d.id, 64), index: int(d.index, 0, MAX_SLIDES) };
  if (d.ev === 'thumbs-done') return { ev: 'thumbs-done', id: text(d.id, 64), ok: d.ok === true, cancelled: d.cancelled === true, code: d.code === 'no-powerpoint' ? 'no-powerpoint' : '' };
  if (d.ev === 'error') return { ev: 'error', code: ERROR_CODES.includes(d.code) ? d.code : 'command-failed', detail: text(d.detail, 300) };
  return null;
}

/**
 * @param {{command: string, args: string[], env?: object, onEvent: Function, log?: Function}} options
 */
function createPptController({ command, args, env, onEvent, log = () => {} }) {
  let child = null;

  function start() {
    if (child) return child;
    const proc = spawn(command, args, { stdio: ['pipe', 'pipe', 'pipe'], windowsHide: true, env: env || process.env });
    child = proc;
    let buffer = '';
    proc.stdout.setEncoding('utf8');
    proc.stdout.on('data', (chunk) => {
      buffer += chunk;
      let at;
      while ((at = buffer.indexOf('\n')) !== -1) {
        const event = parseEvent(buffer.slice(0, at).trim());
        buffer = buffer.slice(at + 1);
        if (event && child === proc) onEvent(event);
      }
      if (buffer.length > MAX_LINE) buffer = '';
    });
    proc.stderr.setEncoding('utf8');
    proc.stderr.on('data', (d) => log(text(d, 500)));
    proc.stdin.on('error', () => {});   // host đã thoát: sự kiện 'exit' xử lý
    let gone = false;
    const onGone = (detail) => {
      if (gone) return;
      gone = true;
      if (child !== proc) return;   // đã stop() chủ động
      child = null;
      log('ppt-host thoát: ' + detail);
      onEvent({ ev: 'error', code: 'host-failed', detail });
      onEvent({ ev: 'closed', reason: 'gone' });
    };
    proc.on('error', (e) => onGone(e.message));
    proc.on('exit', (code) => onGone('mã ' + code));
    return proc;
  }

  function send(cmd) {
    if (!child || !child.stdin.writable) return false;
    child.stdin.write(JSON.stringify(cmd) + '\n');
    return true;
  }

  return {
    open({ path, rect, slide = 1, hidden = false, thumbs = null }) {
      start();
      const extra = thumbs ? { thumbId: thumbs.id, thumbDir: thumbs.dir } : {};
      return send({ cmd: 'open', path, x: Math.round(rect.x), y: Math.round(rect.y), w: Math.round(rect.width), h: Math.round(rect.height), slide: int(slide, 1, 10000), hidden: !!hidden, ...extra });
    },
    thumbs({ id, path, dir }) {
      start();
      return send({ cmd: 'thumbs', id, path, dir });
    },
    next: () => send({ cmd: 'next' }),
    prev: () => send({ cmd: 'prev' }),
    goto: (slide) => send({ cmd: 'goto', slide: int(slide, 1, 10000) }),
    hide: () => send({ cmd: 'hide' }),
    show: () => send({ cmd: 'show' }),
    close: () => send({ cmd: 'close' }),
    /** Đóng stdin để host tự đóng trình chiếu rồi thoát; quá hạn thì buộc tắt. */
    stop(timeoutMs = 4000) {
      const proc = child;
      if (!proc) return null;
      child = null;
      return new Promise((resolve) => {
        const timer = setTimeout(() => { try { proc.kill(); } catch (e) { /* đã thoát */ } resolve(); }, timeoutMs);
        proc.on('exit', () => { clearTimeout(timer); resolve(); });
        try { proc.stdin.end(); } catch (e) { /* đã đóng */ }
      });
    },
    running: () => !!child
  };
}

module.exports = { createPptController, parseEvent, MAX_SLIDES };
