/* Thay preload.js cho trình sửa bài: chỉ có lưu bài là việc thật, các lời gọi khác trả rỗng. Chạy trước mọi script của desktop. */
'use strict';
window.electronAPI = new Proxy({}, { get: (t, k) => {
  if (k === 'saveSong') return async (d) => { const id = parent.edSave(d), item = { ...d, id }; return { success: true, item, list: [item] }; };
  if (k === 'loadSettings') return async () => null;
  if (/youtube/i.test(k)) return () => new Promise(() => {});
  return /^on[A-Z]/.test(k) ? () => () => {} : async () => [];
} });
