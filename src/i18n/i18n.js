/* i18n nhẹ cho cửa sổ operator (index.html): tiếng Việt (gốc, mặc định) ↔ tiếng Anh.
   Cách làm: văn bản gốc trong index.html/JS vẫn là tiếng Việt. Khi chọn "en", bộ máy dịch TRỰC TIẾP trên DOM:
   tra từ điển (src/i18n/en.js) theo nguyên văn tiếng Việt cho text node + thuộc tính title/placeholder/aria-label/alt,
   rồi theo dõi DOM (MutationObserver) để dịch cả nội dung do JS dựng động. Đổi về "vi" thì khôi phục nguyên văn.
   Một ít chữ gốc trong mã là tiếng Anh (nút của hộp soạn bài, bảng màu, hoạt ảnh…): khi chọn "vi" chúng được dịch sang tiếng Việt
   theo đúng cách trên, bằng từ điển src/i18n/vi.js. Tên sản phẩm (Schedule, Preview, Live, Style, Media…) giữ nguyên ở cả hai ngôn ngữ.
   KHÔNG dịch nội dung người dùng: lời bài hát, tên bài, thẻ slide, tin nhắn của band, ô nhập. */
(function (global) {
  'use strict';
  var packs = { en: { dict: {}, rules: [], byId: {} }, vi: { dict: {}, rules: [], byId: {} } };
  var lang = 'vi';
  var observer = null;
  // Vùng chứa nội dung của NGƯỜI DÙNG/dữ liệu — không bao giờ dịch.
  var SKIP = 'script,style,textarea,input,[contenteditable="true"],[data-no-i18n],#lyrics-editor-container .lyrics-slide-content,' +
    '#preview-slides-container,#live-slides-container,tr[data-library-key],[data-schedule-item],.text-layer-box,' +
    '.bp-msg:not(.sys),.bp-sl-sub,#bpOnlineList,#song-title-input,.se-slide-text';
  // Thuộc tính title/placeholder/aria-label là chữ GIAO DIỆN kể cả trên <input>/<textarea> → chỉ loại các vùng chứa nội dung người dùng.
  var SKIP_ATTR = SKIP.replace('textarea,input,', '');
  var ATTRS = ['title', 'placeholder', 'aria-label', 'alt'];

  function norm(s) { return String(s).replace(/\s+/g, ' ').trim(); }

  function find(key, el) {
    if (!key) return null;
    var P = packs[lang], id = el && el.id;
    if (id && Object.prototype.hasOwnProperty.call(P.byId, id) && Object.prototype.hasOwnProperty.call(P.dict, key)) return P.byId[id];
    if (Object.prototype.hasOwnProperty.call(P.dict, key)) return P.dict[key];
    for (var i = 0; i < P.rules.length; i++) {
      var m = key.match(P.rules[i].re);
      if (m) return key.replace(P.rules[i].re, P.rules[i].to);
    }
    return null;
  }
  // Thông báo nhiều dòng: thử cả khối trước, không có thì dịch từng dòng (giữ nguyên chỗ xuống dòng).
  function lookup(text, el) {
    var out = find(norm(text), el);
    if (out != null || !/\S\s*\n\s*\S/.test(text)) return out;
    var hit = false, lines = String(text).trim().split('\n').map(function (l) { var o = find(norm(l), el); if (o == null) return l; hit = true; return o; });
    return hit ? lines.join('\n') : null;
  }

  function skipped(el) { return !el || (el.closest && el.closest(SKIP)); }

  // ---- text node ----
  function tx(node) {
    var v = node.nodeValue;
    if (node.__en !== undefined && v === node.__en) return;            // chính là bản dịch ta vừa ghi
    var parent = node.parentElement;
    if (!parent || skipped(parent)) { delete node.__vi; delete node.__en; return; }
    var out = lookup(v, parent);
    if (out == null) { delete node.__vi; delete node.__en; return; }
    node.__vi = v;
    node.__en = v.match(/^\s*/)[0] + out + v.match(/\s*$/)[0];
    node.nodeValue = node.__en;
  }

  // ---- thuộc tính ----
  function at(el, name) {
    if (!el.getAttribute) return;
    var v = el.getAttribute(name);
    if (v == null) return;
    var st = el.__i18nA || (el.__i18nA = {});
    if (st[name] && st[name].en === v) return;
    if (el.closest && el.closest(SKIP_ATTR)) { delete st[name]; return; }
    var out = lookup(v, el);
    if (out == null) { delete st[name]; return; }
    st[name] = { vi: v, en: out };
    el.setAttribute(name, out);
  }

  function walk(root) {
    if (!root) return;
    if (root.nodeType === 3) { tx(root); return; }
    if (root.nodeType !== 1) return;
    if (root.matches && root.matches(SKIP)) return;
    var w = document.createTreeWalker(root, NodeFilter.SHOW_TEXT, null);
    var n;
    while ((n = w.nextNode())) tx(n);
    var sel = '[title],[placeholder],[aria-label],[alt]';
    if (root.matches && root.matches(sel)) ATTRS.forEach(function (a) { at(root, a); });
    root.querySelectorAll(sel).forEach(function (el) { ATTRS.forEach(function (a) { at(el, a); }); });
  }

  function restore(root) {
    var w = document.createTreeWalker(root, NodeFilter.SHOW_TEXT, null), n;
    while ((n = w.nextNode())) {
      if (n.__en !== undefined && n.nodeValue === n.__en && n.__vi !== undefined) n.nodeValue = n.__vi;
      delete n.__vi; delete n.__en;
    }
    root.querySelectorAll('*').forEach(function (el) {
      var st = el.__i18nA; if (!st) return;
      Object.keys(st).forEach(function (a) { if (el.getAttribute(a) === st[a].en) el.setAttribute(a, st[a].vi); });
      delete el.__i18nA;
    });
  }

  function onMutations(muts) {
    for (var i = 0; i < muts.length; i++) {
      var m = muts[i];
      if (m.type === 'childList') { for (var j = 0; j < m.addedNodes.length; j++) walk(m.addedNodes[j]); }
      else if (m.type === 'characterData') tx(m.target);
      else if (m.type === 'attributes') at(m.target, m.attributeName);
    }
    observer.takeRecords();   // bỏ các bản ghi do chính việc dịch vừa tạo ra
  }

  function startObserver() {
    if (observer || !global.MutationObserver) return;
    observer = new MutationObserver(onMutations);
    observer.observe(document.body, { childList: true, subtree: true, characterData: true, attributes: true, attributeFilter: ATTRS });
  }
  function stopObserver() { if (observer) { observer.disconnect(); observer = null; } }

  var API = {
    get lang() { return lang; },
    // Đăng ký từ điển cho một ngôn ngữ; gọi trước hoặc sau set() đều được.
    register: function (pack) {
      if (!pack || !packs[pack.lang]) return;
      packs[pack.lang] = { dict: {}, rules: [], byId: pack.byId || {} };
      API.extend(pack);
    },
    // Ghép thêm vào từ điển đã có (app Android dùng chung từ điển này rồi thêm chữ riêng của nó).
    extend: function (pack) {
      var P = packs[pack.lang];
      P.dict = Object.assign({}, P.dict, pack.dict);
      P.rules = P.rules.concat((pack.rules || []).map(function (r) { return { re: new RegExp(r[0]), to: r[1] }; }));
      if (pack.lang === lang && document.body) { walk(document.body); startObserver(); }
    },
    set: function (l) {
      l = l === 'en' ? 'en' : 'vi';
      document.documentElement.setAttribute('lang', l);   // luôn đúng ngôn ngữ đang dùng (index.html gốc ghi sẵn lang="en")
      if (l === lang && observer) return;
      stopObserver(); restore(document.body);
      lang = l;
      walk(document.body); startObserver();
      try { global.dispatchEvent(new CustomEvent('i18n-change', { detail: { lang: l } })); } catch (e) { /* bỏ qua */ }
    },
    // Dịch một chuỗi tiếng Việt do JS tự dựng (không đi qua DOM); không có bản dịch → trả nguyên văn.
    t: function (vi) {
      var out = lookup(vi, null);
      return out == null ? vi : out;
    }
  };
  global.I18N = API;
})(typeof window !== 'undefined' ? window : globalThis);
