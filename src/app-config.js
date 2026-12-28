/* Địa chỉ dịch vụ và thông tin liên hệ của app: sửa ở ĐÂY, không viết lại ở file khác.
 * Main process dùng require(); cửa sổ Operator nạp bằng <script> và đọc window.AppConfig.
 * Tên miền trong CSP của các file HTML là giá trị tĩnh, đổi tên miền thì phải sửa riêng. */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.AppConfig = factory();
}(typeof self !== 'undefined' ? self : this, function () {
  'use strict';
  var WEBSITE = 'https://worship-official.link';
  var CHANNEL = 'https://channel.worship-official.link';
  function room(path) { return function (code) { return CHANNEL + path + (code ? '?room=' + encodeURIComponent(code) : ''); }; }
  return {
    WEBSITE: WEBSITE,
    CHANNEL: CHANNEL,                                    // relay Kênh Band (cloud/worker)
    IDENTITY: 'https://identity.worship-official.link',  // tài khoản (cloud/identity)
    PRIVACY_URL: WEBSITE + '/privacy',
    REGISTER_URL: WEBSITE + '/#get-account',
    mobileUrl: room('/m/'),                              // trang vào phòng cho ban nhạc
    setlistUrl: room('/setlist/'),                       // trang soạn setlist
    SUPPORT: { email: 'tdtp2005@gmail.com', zalo: '+84845910084', facebook: 'https://www.facebook.com/phuoctdt.260823/' }
  };
}));
