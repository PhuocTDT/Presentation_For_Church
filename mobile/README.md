# Bản Android (thử nghiệm)

Máy tính bảng là bảng điều khiển, TV nối HDMI là màn chiếu.

## Cấu trúc

- `www/`: bảng điều khiển. Script thường, dùng chung phạm vi toàn cục, thứ tự nạp nằm trong `index.html`.

| File | Việc |
| --- | --- |
| `core.js`, `boot.js` | cầu nối Java, kho dữ liệu, kiểu mục Schedule; khởi động và màn hình chờ |
| `live.js`, `panel.js`, `ui.js`, `menus.js` | chiếu lên TV; Schedule, Preview, Live, Media; pop-up; menu, Cài đặt |
| `add.js`, `style.js`, `files.js` | thêm bài hát/Kinh Thánh; kiểu chữ, mẫu; nhập, xuất, sao lưu |
| `ytb.js` | thêm link YouTube, tab YTB, tải video về máy |
| `drag.js` | giữ rồi kéo: sắp xếp Schedule, Media, bộ ảnh; thả Media làm nền; đổi cỡ khung |
| `pack.js` | tải kho media trên cloud |
| `band.js`, `band-net.js` | Kênh Band, chạy lại `src/band-comm/relay-client.js` của desktop |
| `editor-*.js`, `editor.css` | hộp soạn bài: đúng `index.html` + `operator.js` của desktop, đặt trong một khung |
| `kbd-guard.js`, `host-live.js`, `en.js` | chặn chạm nhầm khi đang gõ; cầu nối cho `live.html`; chữ tiếng Anh riêng của bản này |

- `build-www.mjs`: gom `www/` với `live.html`, `index.html`, `src/`, `fonts/` của desktop vào `android/app/src/main/assets/www` (không commit). Chỗ cần thay cho Android không còn khớp mã desktop thì build dừng.
- `android/`: vỏ Java.

| Lớp | Việc |
| --- | --- |
| `MainActivity` | nhận lệnh `{op}` từ trang, trả tin `{ev}` |
| `TvStage` | màn HDMI, chạy `live.html` |
| `WebContent` | phục vụ trang, `/media`, `/thumb`, `/store`, `/userfonts`, `/import` từ trong máy |
| `MediaStore`, `Thumbs`, `DocStore` | ảnh/video/font; ảnh nhỏ; thư viện, Schedule, cài đặt (JSON, ghi file tạm rồi đổi tên) |
| `SecretBox` | phiên Kênh Band, mã hóa bằng Android Keystore |
| `YtDownload`, `YtStore`, `Muxer` | tải YouTube: chạy yt-dlp, kho `files/youtube/<id>.mp4`, ghép hình và tiếng |
| `Net` | gọi mạng hộ trang, chỉ tới máy chủ của dự án và oEmbed của YouTube; yt-dlp từ trang phát hành GitHub |
| `MediaPack` | tải kho media từ R2, kiểm cỡ và SHA-256 từng file |
| `ObsServer` | phụ đề OBS qua Wi-Fi |

Build (cần JDK 17+, Node, Android SDK 35, Gradle 8.13+; đặt `ANDROID_HOME`):

```bash
cd mobile/android && gradle assembleDebug testDebugUnitTest
```

APK kèm sẵn bài hát và 4 bản Kinh Thánh của `data/`, nặng khoảng 18 MB. Build không kèm: thêm `-PkhongKemNoiDung` (bắt buộc nếu phát hành công khai, xem `docs/drafts/content-license-inventory.md`).

Màn thấp hơn 540 điểm (điện thoại) được `www/viewport.js` dựng như màn cao 540 rồi thu nhỏ cả trang; `MainActivity` phải bật `setUseWideViewPort` và `setLoadWithOverviewMode` thì mới có tác dụng.

### Phát hành

APK phát hành đi cùng bản desktop: Actions → **Release** build bản không kèm nội dung, ký rồi đính vào release nháp. Số phiên bản lấy từ `package.json`.

Phát hành đè một bản đã đăng: tăng `lanDung` trong `android/app/build.gradle`, rồi chạy Release với ô **ghi đè** được chọn. File và ghi chú của release đó được thay ngay, không qua bản nháp.

- Khóa ký nằm ở hai secret của repo: `ANDROID_KEYSTORE_BASE64` (file `.jks` mã hóa base64) và `ANDROID_KEYSTORE_PASSWORD`; alias là `presentation`.
- **Giữ file `.jks` và mật khẩu ở chỗ an toàn, không đưa vào repo.** Mất khóa thì người dùng phải gỡ app rồi cài lại mới lên được bản sau.
- Bản debug và bản phát hành ký khác khóa nên không cài đè nhau: sao lưu trong app, gỡ, cài bản mới, khôi phục.

### Tải video YouTube

Android chỉ cho chạy file nằm trong APK, nên Python và QuickJS được đóng sẵn (`lib/<cpu>/lib*.so`, lấy từ gói Maven `youtubedl-android` lúc build, không dùng mã Java của gói đó). yt-dlp tải từ GitHub ở lần dùng đầu, đối chiếu SHA-256 rồi mới chạy. APK nặng thêm khoảng 28 MB. Gói Python có `libreadline` (GPL-3.0); mã nguồn các gói: https://github.com/yausername/youtubedl-android và https://github.com/termux/termux-packages.

Thử trên máy ảo x86_64: thêm `-PmayAo`.

### Kho media trên R2

Ảnh, video nền không nằm trong APK. Người dùng đăng nhập tài khoản hội thánh rồi tải ở Cài đặt, mục Media và font; dừng giữa chừng thì lần sau tải tiếp phần còn thiếu. Lần đầu, chạy trong `cloud/worker/` sau `npx wrangler login`, đúng thứ tự:

```bash
npx wrangler r2 bucket create church-media-pack
node upload-media-pack.mjs
npx wrangler deploy
```

Thêm media mới vào `media/` thì chỉ chạy lại `upload-media-pack.mjs`.

APK nằm ở `android/app/build/outputs/apk/debug/`. Test giao diện: `node --test test/mobile-panel.e2e.mjs` (cần `playwright`; `MOBILE_SHOTS=<thư mục>` để lưu ảnh chụp).

## Quy tắc

- App luôn toàn màn hình trên mọi máy: thanh trạng thái, thanh điều hướng tự ẩn, vuốt từ mép để hiện tạm.
- App luôn nằm ngang (`sensorLandscape`): lật máy thì xoay 180°, không có bố cục dọc.
- Chạm một lần vào mục hoặc slide ở Preview chỉ xem trước. Go Live, chạm đúp slide ở Preview và chạm slide ở Live mới đổi nội dung trên TV.
- Đưa một mục lên Live xong thì Preview tự mở mục kế tiếp trong Schedule. Menu Chiếu (hoặc Ctrl+Enter) chiếu mà Preview đứng yên.
- Bài không có nền riêng và không có nền chung thì giữ nền đang chiếu (`liveBg`). Chạm đúp một ảnh trong Media đổi nền Live ngay.
- Mỗi mục có một nền riêng; kéo thả chỉ đổi nền của đúng mục đó. Nền chung chỉ đặt từ menu của Media.
- Phím rời nằm ở `keys.js`; Esc chỉ bật Clear, không tắt.
- Đang Clear thì TV chỉ còn nền qua mọi thao tác (đổi slide, đổi bài, Go Live, đổi nền); chỉ nút Clear hoặc Dừng chiếu tắt nó. Bản desktop cũng vậy.
- Tìm bài hát dùng đoạn mã của `operator.js` do `build-www.mjs` cắt ra (`search.js`), không viết lại.
- Xanh dương = đang chọn, đỏ = đang chiếu, vàng = Clear, xám = TV tắt.
- Đang gõ mà chạm ra ngoài: cú chạm chỉ đóng bàn phím.
- Bàn phím là một lớp đè lên trên. Bố cục không co lại; pop-up đang gõ trượt lên vừa đủ để thấy con trỏ.
- File `.bcsch`, `songs.json` và định dạng chữ giống bản desktop. Mọi file nhập vào là dữ liệu lạ: qua `cleanItem`, `cleanSong`, `cleanStyle`, `sanitizeRich`.
- Trang nói chuyện với Java qua `addWebMessageListener` giới hạn origin, không dùng `addJavascriptInterface` (khung YouTube sẽ gọi được).
- Phụ đề OBS nghe trên Wi-Fi nên mọi đường dẫn nằm sau mã ngẫu nhiên; giữ kiểm tra Host là địa chỉ IP, chỉ GET, không CORS.
- Mỗi phòng Kênh Band chỉ có một máy điều khiển: máy tính bảng vào phòng thì laptop mất vai trò đó.

## Khác bản desktop

- Hộp Style chỉ có font, mẫu, cỡ, kiểu, màu, viền, căn ngang, căn dọc; không thêm mục. Lề, khung sau chữ, căn đều của bài mang từ desktop sang vẫn được giữ và hiện đúng.
- Tải YouTube không có nút cập nhật công cụ: tải hỏng mà yt-dlp đã cũ hơn một ngày thì app tự lấy bản mới rồi thử lại. Không dùng ffmpeg.
- Không đẩy thư viện bài hát lên cloud, để không ghi đè thư viện của laptop.
- Không có các skin giao diện; chỉ có Sáng và Tối.
- Phím tắt cố định, không tự đặt lại. Mũi tên trái, phải chuyển slide trên Live (desktop: ở Preview), vì bút bấm slide gửi các phím đó.
