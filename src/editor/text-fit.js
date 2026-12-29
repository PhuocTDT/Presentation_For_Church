/* Tự co chữ cho vừa khung — DÙNG CHUNG cho cửa sổ chính (xem trước trong Edit Song, Preview, màn giám sát) và cửa sổ Live
 * (live.html). Trước đây mỗi cửa sổ có một bản riêng (bên chính có giới hạn số dòng đếm bằng công thức chiều cao, bên Live
 * không) → cùng một slide ra cỡ chữ / chỗ ngắt dòng khác nhau. Nay một hàm duy nhất ⇒ Preview = Projector.
 *
 *   TextFit.fit(el, textBox, opts) → cỡ chữ cuối (px), đã ghi vào el.style.fontSize và viền chữ el.style.webkitTextStroke
 *     opts.fontSize         cỡ gốc (px)
 *     opts.strokeWidth/strokeColor  viền chữ gốc (co theo tỉ lệ cỡ chữ)
 *     opts.autoFit          false = giữ cỡ gốc
 *     opts.reserveNextVerse true = đáy khối chữ không được vượt opts.safeBottom (đơn vị khung ảo 960x540)
 *
 * Quy tắc: chữ không bao giờ to hơn cỡ gốc. Khi PHẢI co:
 *   0. câu phải ngắt dòng thì chia thành các dòng dài gần bằng nhau (text-wrap-style: balance);
 *   1. lấy cỡ lớn nhất còn vừa (không giới hạn số dòng);
 *   2. cỡ đó làm rớt một chữ lẻ xuống dòng thì được lùi vài px, miễn là khung không trống quá nhiều (FILL_LINE_HEIGHT);
 *   3. chia đều mà dòng dài nhất vẫn chưa tới WIDE bề ngang (hai bên trống) thì lùi cỡ chữ vừa đủ để BỚT MỘT DÒNG, cùng điều kiện như bước 2;
 *   4. dòng trên còn chỗ thì chữ nằm lại dòng trên (ngắt bình thường); chỉ giữ cách chia đều khi ngắt bình thường để lại dòng ngắn dưới 1/3 khung;
 * Khoảng cách dòng luôn là LINE_HEIGHT; lời không lấp hết khung thì để trống.
 * comm/setlist/text-fit.js là BẢN SAO y nguyên của file này (trang web chỉ phục vụ thư mục comm/); sửa xong thì chép lại
 * (test/text-fit.test.mjs kiểm). */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.TextFit = factory();
}(typeof self !== 'undefined' ? self : this, function () {
  'use strict';
  var SAFE_BOTTOM = 488;   // thanh next verse bắt đầu ở ~y=491 của khung ảo 960x540
  var CUSTOM_BOTTOM = 520; // khung người dùng tự kéo: chữ không được tràn khỏi đáy màn chiếu (540)
  var LINE_HEIGHT = 1.4;   // cố định: không giãn dòng để lấp khung, còn trống thì để trống
  var FILL_LINE_HEIGHT = 2; // chỉ để đo: lùi cỡ chữ mà dòng cao tới mức này vẫn chưa đầy khung thì là lùi quá nhiều
  var SHORT_LINE = 0.2;    // dòng hẹp hơn 20% bề ngang khung: coi là chữ lẻ rớt dòng
  var MIN_KEEP = 0.85;     // lùi cỡ chữ để tránh chữ lẻ hoặc bớt dòng: không dưới 85% cỡ lớn nhất
  var STUB = 1 / 3;        // ngắt bình thường mà có dòng ngắn hơn 1/3 khung thì chia đều
  var WIDE = 0.88;         // dòng dài nhất chưa tới 88% bề ngang khung: coi là còn trống hai bên

  // Gom các hình chữ nhật (mỗi mảnh chữ trên một dòng) thành số DÒNG: sắp theo tâm dọc, mảnh có tâm nằm dưới đáy dòng hiện tại
  // thì sang dòng mới. Mảnh cỡ to/nhỏ khác nhau trên cùng một dòng vẫn chồng lấn nhau theo chiều dọc nên tính là một dòng. Thuần.
  // Trả về bề ngang từng dòng, từ trên xuống.
  function lineWidths(rects) {
    var rs = [];
    for (var i = 0; i < rects.length; i++) {
      var r = rects[i];
      if (r && r.width > 0.5 && r.bottom - r.top > 0.5) rs.push({ c: (r.top + r.bottom) / 2, b: r.bottom, l: r.left, r: r.right });
    }
    rs.sort(function (a, b) { return a.c - b.c; });
    var lines = [], cur = null;
    rs.forEach(function (r) {
      if (!cur || r.c > cur.b) { cur = { b: r.b, l: r.l, r: r.r }; lines.push(cur); }
      else { cur.b = Math.max(cur.b, r.b); cur.l = Math.min(cur.l, r.l); cur.r = Math.max(cur.r, r.r); }
    });
    return lines.map(function (x) { return x.r - x.l; });
  }
  function groupLines(rects) { return lineWidths(rects).length; }

  function textRects(el) {
    var rects = [], w = document.createTreeWalker(el, 4 /* NodeFilter.SHOW_TEXT */), n, rg = document.createRange();
    while ((n = w.nextNode())) {
      if (!n.nodeValue || !n.nodeValue.replace(/\s+/g, '')) continue;
      var p = n.parentElement;
      if (p && p.closest && p.closest('.chord-mark')) continue;   // hợp âm vẽ phía trên dòng, không phải một dòng lời
      rg.selectNodeContents(n);
      var list = rg.getClientRects();
      for (var i = 0; i < list.length; i++) rects.push(list[i]);
    }
    return rects;
  }
  function lineCount(el) { return typeof document === 'undefined' ? 0 : groupLines(textRects(el)); }
  function shortLineCount(el, textBox, part) {
    var min = textBox.getBoundingClientRect().width * (part || SHORT_LINE);
    return lineWidths(textRects(el)).filter(function (w) { return w < min; }).length;
  }

  function measureOverflow(el, textBox) {
    if (!el || !textBox) return false;
    if (textBox.clientWidth <= 0 || textBox.clientHeight <= 0) return false;
    // offsetHeight, không phải scrollHeight: font có ascent + descent > LINE_HEIGHT (Oswald 1.48) làm scrollHeight luôn lớn hơn
    // khung tự cao theo chữ, nên cỡ nào cũng bị coi là tràn và chữ bị co mãi
    return Math.ceil(el.scrollWidth) > Math.ceil(textBox.clientWidth) || Math.ceil(el.offsetHeight) > Math.ceil(textBox.clientHeight);
  }

  // đáy khối chữ trong khung ảo, đo bằng hình học layout (không phụ thuộc tỉ lệ thu phóng của khung)
  function textBottomInCanvas(el, textBox) {
    var centered = /translateY\(\s*-50%\s*\)/.test(textBox.style.transform || '');
    var boxTop = textBox.offsetTop - (centered ? textBox.offsetHeight / 2 : 0);
    return boxTop + el.offsetTop + el.offsetHeight;
  }

  function fit(el, textBox, opts) {
    if (!el || !textBox) return 0;
    opts = opts || {};
    var base = Math.max(8, Math.round(Number(opts.fontSize) || 80));
    var minFs = Math.max(8, Math.min(base, 10));
    var stroke0 = Math.max(0, Number(opts.strokeWidth) || 0), strokeColor = opts.strokeColor || '#000000';
    function setSize(fs) {
      el.style.fontSize = fs + 'px';
      el.style.webkitTextStroke = Math.max(0, Math.round(stroke0 * (fs / base))) + 'px ' + strokeColor;
    }
    function setLine(lh) { el.style.lineHeight = String(lh); }
    setSize(base);
    setLine(LINE_HEIGHT);
    el.style.textWrapStyle = 'auto';
    if (opts.autoFit === false || !el.textContent || !el.textContent.trim()) return base;

    var custom = textBox.style.top && !/%|auto/.test(textBox.style.top) && !opts.reserveNextVerse;
    var bottom = opts.reserveNextVerse ? (opts.safeBottom > 0 ? opts.safeBottom : SAFE_BOTTOM) : (custom ? CUSTOM_BOTTOM : Infinity);
    function overflows() {
      return measureOverflow(el, textBox) || textBottomInCanvas(el, textBox) > bottom;
    }
    if (!overflows()) return base;
    el.style.textWrapStyle = 'balance';   // câu dài ngắt thành các dòng dài gần bằng nhau, không rớt một chữ lẻ
    // cỡ LỚN NHẤT còn vừa (tìm nhị phân; không cỡ nào vừa thì dùng cỡ nhỏ nhất)
    var lo = minFs, hi = base - 1, best = minFs;
    while (lo <= hi) {
      var mid = (lo + hi) >> 1;
      setSize(mid);
      if (!overflows()) { best = mid; lo = mid + 1; } else hi = mid - 1;
    }
    setSize(best);
    best = useWidth(avoidShortLines(best), best);
    fillLines();
    return best;

    function canFill() { setLine(FILL_LINE_HEIGHT); var full = overflows(); setLine(LINE_HEIGHT); return full; }
    function avoidShortLines(top) {
      var pick = top, fewest = shortLineCount(el, textBox);
      for (var fs = top - 1; fewest > 0 && fs >= Math.max(minFs, Math.ceil(top * MIN_KEEP)); fs--) {
        setSize(fs);
        var n = shortLineCount(el, textBox);
        if (n < fewest && !overflows() && canFill()) { fewest = n; pick = fs; }
      }
      setSize(pick);
      return pick;
    }
    function useWidth(now, top) {
      var w = lineWidths(textRects(el)), box = textBox.getBoundingClientRect().width;
      if (w.length < 2 || Math.max.apply(null, w) >= box * WIDE) return now;
      var shorts = shortLineCount(el, textBox);
      for (var fs = now - 1; fs >= Math.max(minFs, Math.ceil(top * MIN_KEEP)); fs--) {
        setSize(fs);
        if (lineCount(el) < w.length && shortLineCount(el, textBox) <= shorts && !overflows() && canFill()) return fs;
      }
      setSize(now);
      return now;
    }
    function fillLines() {
      var n = lineCount(el), stubs = shortLineCount(el, textBox, STUB);
      el.style.textWrapStyle = 'auto';
      if (lineCount(el) > n || shortLineCount(el, textBox, STUB) > stubs || overflows()) el.style.textWrapStyle = 'balance';
    }
  }

  return { fit: fit, groupLines: groupLines, lineCount: lineCount, measureOverflow: measureOverflow, textBottomInCanvas: textBottomInCanvas, SAFE_BOTTOM: SAFE_BOTTOM, LINE_HEIGHT: LINE_HEIGHT };
}));
