/* Mục Schedule "ảnh" và "video" (chiếu file). Thuần, dùng ở index.html và test bằng node.
 * Mục chỉ lưu TÊN FILE trong thư mục media (không lưu đường dẫn/URL), nên file lịch trình từ máy khác không trỏ được ra ngoài.
 *   { type:'image', files:['a.jpg','b.png'], title, isMediaOnly:true, ... }   mỗi ảnh là một slide
 *   { type:'video', files:['c.mp4'], ... }
 *   { type:'pptx',  files:['d.pptx'], anim, ... }         slide là hình trên Screen Live; anim: true = PowerPoint/WPS tự trình chiếu
 */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.ScheduleMedia = factory();
}(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  var IMAGE = /\.(jpe?g|png)$/i;
  var VIDEO = /\.(mp4|mov|m4v|webm)$/i;
  var PPTX = /\.(pptx?|ppsx?)$/i;   // không nhận .pptm (có macro)
  var TYPES = ['image', 'video', 'pptx'];
  var MAX_FILES = 200;

  function safeName(name) {
    return typeof name === 'string' && name.length > 0 && name.length <= 255 &&
      !/[\/\\\u0000-\u001f]/.test(name) && name !== '.' && name !== '..';
  }

  function kindOf(name) {
    if (!safeName(name)) return null;
    return IMAGE.test(name) ? 'image' : (VIDEO.test(name) ? 'video' : (PPTX.test(name) ? 'pptx' : null));
  }

  function isItem(item) {
    return !!(item && TYPES.indexOf(item.type) !== -1 && Array.isArray(item.files) && item.files.length);
  }

  // Dựng lại mục từ dữ liệu không tin cậy: chỉ giữ đúng các trường cần, bỏ tên file sai loại/có đường dẫn.
  function sanitizeItem(raw) {
    if (!raw || TYPES.indexOf(raw.type) === -1 || !Array.isArray(raw.files)) return null;
    var files = raw.files.filter(function (f) { return kindOf(f) === raw.type; }).slice(0, raw.type === 'image' ? MAX_FILES : 1);
    if (!files.length) return null;
    var item = {
      id: null, scheduleId: raw.scheduleId, type: raw.type, files: files, isMediaOnly: true,
      title: String(raw.title || '').slice(0, 200) || files[0], lyrics: '', background: null
    };
    if (raw.type === 'pptx') item.anim = raw.anim === true;   // giữ hiệu ứng (PowerPoint/WPS tự trình chiếu)
    return item;
  }

  function createItem(names, scheduleId) {
    var type = kindOf(names && names[0]);
    if (!type) return null;
    return sanitizeItem({ type: type, files: names, title: names[0], scheduleId: scheduleId });
  }

  // Các file vừa thả vào → các mục: mọi ảnh gom thành MỘT bộ, mỗi video một mục (giữ thứ tự xuất hiện đầu tiên).
  function groupDropped(names, nextId) {
    var items = [], images = null;
    (names || []).forEach(function (name) {
      var kind = kindOf(name);
      if (kind === 'video' || kind === 'pptx') items.push(createItem([name], nextId()));
      else if (kind === 'image') {
        if (images) images.files.push(name);
        else { images = createItem([name], nextId()); items.push(images); }
      }
    });
    return items;
  }

  // Slide của mục. urlOf(name) trả URL file trên máy này.
  function slides(item, urlOf) {
    // PowerPoint: số slide chỉ biết sau khi chương trình mở file, trước đó là một thẻ đại diện
    if (item.type === 'pptx') return [{ content: '', isBible: false, label: 'PowerPoint', pptx: { name: item.files[0], anim: item.anim === true } }];
    return item.files.map(function (name, i) {
      return {
        content: '', isBible: false,
        label: item.type === 'video' ? 'Video' : 'Ảnh ' + (i + 1) + '/' + item.files.length,
        media: { kind: item.type, name: name, url: urlOf(name) }
      };
    });
  }

  return { safeName: safeName, kindOf: kindOf, isItem: isItem, sanitizeItem: sanitizeItem, createItem: createItem, groupDropped: groupDropped, slides: slides, MAX_FILES: MAX_FILES };
}));
