# Bản Android (thử nghiệm)

Máy tính bảng là bảng điều khiển, TV nối HDMI là màn chiếu.

- `www/`: bảng điều khiển (`app.js`), chặn chạm nhầm khi bàn phím mở (`kbd-guard.js`), cầu nối thay `preload.js` cho `live.html` (`host-live.js`).
- `build-www.mjs`: gom `www/` với `live.html`, `src/`, `fonts/` của desktop vào `android/app/src/main/assets/www` (không commit). Màn chiếu dùng đúng `live.html`; chỗ cần thay cho Android không còn khớp thì build dừng.
- `android/`: vỏ Java. `TvStage` màn HDMI, `WebContent` phục vụ trang và media trong máy (có Range), `MediaStore` kho ảnh/video, `ObsServer` phụ đề OBS qua Wi-Fi.

Build (cần JDK 17+, Node, Android SDK 35, Gradle 8.13+; đặt `ANDROID_HOME`):

```bash
cd mobile/android && gradle assembleDebug testDebugUnitTest
```

APK nằm ở `android/app/build/outputs/apk/debug/`. Test giao diện: `node --test test/mobile-panel.e2e.mjs` (cần `playwright`).

## Quy tắc

- Chạm vào mục hoặc slide chỉ xem trước. Chỉ GO LIVE và nút tiến/lùi mới đổi nội dung trên TV.
- Đang gõ mà chạm ra ngoài: cú chạm chỉ đóng bàn phím.
- Trang nói chuyện với Java qua `addWebMessageListener` giới hạn origin, không dùng `addJavascriptInterface` (khung YouTube sẽ gọi được).
- Phụ đề OBS nghe trên Wi-Fi nên mọi đường dẫn nằm sau mã ngẫu nhiên; giữ kiểm tra Host là địa chỉ IP, chỉ GET, không CORS.
