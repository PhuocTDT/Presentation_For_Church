# Changelog - BlessingChurch Presentation App

Tất cả các thay đổi và cập nhật quan trọng của dự án được ghi lại tại đây.

## [Chưa phát hành] - 2026-12-29 - App iPad/iPhone

- App Swift ở `mobile/ios/PresentationForChurch.swiftpm`, mở bằng Swift Playgrounds hoặc Xcode, dùng chung giao diện `mobile/www` với bản Android. Đủ chiếu TV (HDMI, AirPlay), media, nhập/lưu file, trình soạn bài, Kênh Band, OBS, kho media trên cloud. Không tải video YouTube về máy.
- `mobile/build-ios.mjs` gói phần web; workflow **iPad** biên dịch và chạy `test/ios-selftest.js` trên iPad giả lập.

## [3.6.0] - 2026-12-29 - Phát hành lại: Android tải video YouTube, tự ẩn thanh trạng thái

- **Android, tab YTB trong khung Media:** tải video YouTube về máy để chiếu không cần mạng. Tải từ nút YouTube ở Media hoặc nút "Tải về máy" dưới khung xem thử; có tiến độ, dừng, kéo vào Schedule, xóa. Video đã tải thì Preview và TV phát file trong máy (`mobile/www/ytb.js`, `YtDownload`, `YtStore`, `Muxer`).
- Android: thanh trạng thái và thanh điều hướng tự ẩn trên mọi máy, vuốt từ mép thì hiện tạm (`MainActivity.fullScreen`). Trước đây chỉ ẩn trên màn nhỏ.
- `versionCode` nay là số phiên bản x 10 + `lanDung`, để bản phát hành lại cài đè được lên bản 3.6.0 cũ và bản 3.6.1 gửi thử.
- `release.yml`: ô **ghi đè** thay file của release đã đăng cùng phiên bản.
- Bản desktop không đổi mã so với 3.6.0 trước.

## [3.6.0] - 2026-12-29 - Bản Android, Clear giữ nguyên, thư viện nhanh hơn

- Bản phát hành gồm các mục `[3.6.0]` bên dưới và toàn bộ `[3.5.0]` (3.5.0 chỉ có bản nháp, chưa đăng).
- Bỏ nút **Live** ở khung Live, chỉ còn **Go Live**. Phím Ctrl+Enter vẫn chiếu slide đang xem mà Preview đứng yên.
- **Clear** giữ nguyên cả khi Go Live hay Ctrl+Enter; chữ chỉ hiện lại khi bấm Clear lần nữa. Test: `test/live-clear.e2e.mjs`.
- `.github/workflows/release.yml` build thêm APK Android đã ký, không kèm bài hát và Kinh Thánh, đính vào release nháp. Phiên bản Android lấy từ `package.json`.

## [3.6.0] 2026-12-29 - Bản Android đủ tính năng, giao diện hai ngôn ngữ

**Android (`mobile/`, bản thử 0.2.13)**

- Giao diện mới: Schedule, Preview, Live cạnh nhau, Media hai hàng ở dưới, thanh menu, Cài đặt, giao diện Sáng/Tối. Kéo thanh giữa các khung để đổi cỡ.
- Giữ rồi kéo để sắp xếp Schedule, Media, bộ ảnh; kéo Media thả vào Schedule, vào một mục (làm nền hoặc thêm vào bộ ảnh), vào Preview, Live (đổi nền).
- Thư viện bài hát, Kinh Thánh, trình soạn bài của desktop, Style và mẫu, tìm và thay thế, font riêng, Kênh Band (chat, báo hiệu, setlist, ảnh hợp âm, người trong phòng, đổi mật khẩu phòng).
- Nhập/xuất cùng định dạng với desktop: bài hát `.txt/.docx/.json`, Kinh Thánh Zefania XML, Schedule `.bcsch`; sao lưu và khôi phục toàn bộ.
- Màn hình khởi động riêng.
- APK kèm sẵn 269 bài hát và 4 bản Kinh Thánh, nạp một lần ở lần mở đầu; thứ đã xóa không tự quay lại. Build không kèm: `-PkhongKemNoiDung`. Bản desktop vẫn không kèm nội dung.
- Chạm đúp slide ở Preview để chiếu; mục vừa lên Live thì Preview tự mở mục kế tiếp, như bản desktop.
- Đối chiếu toàn bộ với desktop và bù phần thiếu:
  - Chiếu: menu Chiếu hoặc Ctrl+Enter chiếu mà Preview đứng yên (đã bỏ nút Live, chỉ còn Go Live); bài không có nền riêng giữ nền đang chiếu; chạm đúp một ảnh trong Media đổi nền Live ngay.
  - Phím rời, bút bấm (`mobile/www/keys.js`): Space, mũi tên, Esc chỉ bật Clear, các phím Ctrl của desktop; bảng phím ở Cài đặt → Phím tắt.
  - Tìm bài dùng nguyên bộ tìm của desktop (Jesus ra Giê-xu, tìm theo số bài, đánh số và xếp theo tên); chạm đúp một bài để thêm vào Schedule.
  - Mẫu Style: đổi tên, nhân đôi, đặt làm mặc định (menu Xem); đưa kiểu chữ mặc định về ban đầu (Cài đặt). Hộp Style giữ bản đơn giản.
  - YouTube, video: tua 10 giây, tắt tiếng, đổi hình/tiếng ngay lúc xem thử hoặc đang chiếu; Go Live phát từ chỗ đang xem thử. Sửa lỗi đổi sang Chỉ tiếng mà TV vẫn phát video.
  - Kênh Band: chọn nhiều ảnh hợp âm để xóa, xóa tất cả, hỏi lại trước khi xóa, mời ra hoặc chặn; lý do khi từ chối bài mới; liên hệ hỗ trợ. Xếp lại thứ tự bản Kinh Thánh. Cỡ chữ OBS tới 250.
- Điều khiển video ở khung Live gọn lại: ảnh, tên bài, nút Dừng; lùi/tới 10 giây, phát, thanh tua và tắt tiếng chung một hàng. Bỏ thanh âm lượng, chỉnh ở máy hoặc TV.
- Thả Media lên bất kỳ chỗ nào của một bài trong Schedule đều hỏi Thêm vào Schedule hay Đặt làm nền (trước đây sát mép thì tự thêm). Mỗi bài một nền: thả vào Preview, Live chỉ đổi nền bài đó, không còn lúc thành nền chung.
- Hộp Thêm vào Schedule: ô chọn bản dịch Kinh Thánh nằm cùng hàng với hai tab, ô tìm rộng hơn.
- Dạng Text: khung monitor dưới Preview và Live nhỏ lại và tính theo tỉ lệ (cao 16% khung chứa, hình 16:9) trên cả điện thoại lẫn máy tính bảng, nhường chỗ cho lời.
- Máy tính bảng ngang khoảng 1024 điểm: nút Dừng và tắt tiếng của video không còn bị khuất mép phải (thanh tua xuống hàng riêng khi khung hẹp).
- Clear giữ nguyên khi đổi slide, đổi bài, Go Live, đổi nền; chữ chỉ hiện lại khi tắt Clear (trước đây đổi slide hoặc Go Live là chữ tự hiện).
- Tải media từ cloud có thanh tiến độ, số file, dung lượng, tốc độ; đóng Cài đặt vẫn thấy tiến độ trên thanh menu.
- Điện thoại (màn thấp hơn 540 điểm): cả giao diện thu nhỏ theo tỉ lệ và chạy toàn màn hình, vuốt từ mép để hiện thanh hệ thống. Trước đó WebView bỏ qua `viewport.js` vì thiếu `setUseWideViewPort`.
- Ảnh, video nền nằm trên R2: Cài đặt → Media và font → Tải toàn bộ. Cần đăng nhập tài khoản hội thánh, dừng và tải tiếp được. Phía server: `GET /media-pack` trong `cloud/worker/` và `upload-media-pack.mjs` (rớt mạng thì tự thử lại, chạy lại là tải tiếp); phải tạo bucket `church-media-pack` trước khi deploy. Test: `test/media-pack.test.mjs`.
- App luôn nằm ngang, lật máy chiều nào thì màn hình xoay theo chiều đó, kể cả khi máy đang khóa xoay.
- Chưa có: tải video YouTube về máy, đẩy thư viện lên cloud, skin của desktop, tự đặt phím tắt.
- Test: `test/mobile-panel.e2e.mjs`, `mobile/android/app/src/test/`.

**Co chữ (desktop, Android, `/setlist/`)**

- Lời dài phải co mà hai bên còn trống (dòng dài nhất chưa tới 88% bề ngang khung) thì chữ nhỏ đi vừa đủ để bớt một dòng, tối đa 15%. Khoảng cách dòng luôn 1.4, bỏ việc giãn dòng để lấp khung (trước giãn tới 2.0, lời bị thưa). Trước đây lấy cỡ lớn nhất rồi chia đều nên ra 4 dòng hẹp thay vì 3 dòng rộng. Câu không bớt dòng được thì chữ nằm lại dòng trên khi còn chỗ, chỉ chia đều khi dòng cuối sẽ còn trơ một hai chữ. `src/editor/text-fit.js` và bản sao `comm/setlist/text-fit.js`. Test: `test/mobile-panel.e2e.mjs`.

**Ngôn ngữ (desktop)**

- Chọn tiếng Việt thì trình soạn bài, bảng màu, menu trên cùng không còn chữ Anh (từ điển mới `src/i18n/vi.js`); chọn tiếng Anh thì bổ sung khoảng 190 chữ còn sót tiếng Việt. Tên các vùng (Schedule, Preview, Live, Media…) giữ nguyên ở cả hai.
- Bảng tên sách Kinh Thánh chuyển từ `main.js` sang `src/bible-names.js` để bản Android dùng chung.
- Test: `test/i18n.test.mjs` bắt thêm chữ Anh tĩnh chưa dịch.

## [3.6.0] 2026-12-29 - Màu lệnh xóa và màu nhãn slide

- "Xóa khỏi Schedule" có màu đỏ như lệnh Delete, ở giao diện Cổ điển và mọi skin (trước đây là màu chữ thường). Test: `test/schedule-menu.e2e.mjs`.
- Edit Song: slide có nhãn (Verse, Điệp khúc, Bridge, Kết…) có màu nhãn phủ cả đầu thẻ, chữ trắng, giống Preview/Live; xóa nhãn thì màu trở về bình thường. Test: `test/ui-skin.e2e.mjs`.
- Font Oswald không còn bị co quá nhỏ khi chiếu (câu ngắn cỡ 72 từng chỉ còn 32); áp dụng cho Preview, Screen Monitor, Screen Live, trang `/setlist/` và app Android. Trang `/setlist/` cần deploy lại `cloud/worker/`. Test: `test/bible-fit.e2e.mjs`.
- Dấu của chữ hoa ở dòng đầu (Ế, Ộ, Ẵ…) không còn bị Screen Live cắt mất phần đỉnh, rõ nhất ở font Oswald.
- Lưu Cài đặt sau khi vừa gỡ mục đang xem trước khỏi Schedule không còn báo lỗi và bỏ dở giữa chừng.

## [3.6.0] 2026-12-28 - Library và Media nhẹ hơn

- Tìm trong Library nhanh hơn khoảng 10 lần (269 bài: từ 400–470 ms còn 24–52 ms mỗi lần, đo trên máy test). Kết quả tìm không đổi (so 20 từ khóa với bản cũ).
- Library vẽ 60 mục đầu, cuộn gần tới cuối thì vẽ tiếp. Đổi từ khóa thì về đầu danh sách.
- Tab Media chỉ nạp ảnh/video của ô đang nằm trong hoặc gần khung nhìn; video cuộn đi xa được nhả ra.
- Tựa bài dài trong Library luôn một dòng, cắt "…" theo bề rộng cột; rê chuột thấy tên đầy đủ (trước đây cắt theo 9 từ nên vẫn có bài rớt hai dòng).
- Test: `test/library-media-lazy.e2e.mjs`, `test/library-title.e2e.mjs`.

## [3.6.0] 2026-12-28 - Bản Android thử nghiệm

- Thêm `mobile/`: app Android dùng máy tính bảng làm bảng điều khiển, chiếu ra TV qua HDMI bằng chính `live.html`. Có: danh sách lời/ảnh/video/YouTube (thêm, sửa, nhân đôi, sắp xếp, xóa có hoàn tác), GO LIVE, tiến/lùi, Clear, nền, phụ đề OBS qua Wi-Fi. Chưa có: thư viện bài hát, Kinh Thánh, nhập/xuất với desktop, Kênh Band.
- Đang tìm kiếm mà chạm ra ngoài: chỉ đóng bàn phím, không chọn hay chiếu mục bên dưới.
- Test: `test/mobile-panel.e2e.mjs`, `mobile/android/app/src/test/`.

## [3.6.0] 2026-12-28 - Dọn repo, gom địa chỉ viết cứng

- Địa chỉ dịch vụ và liên hệ hỗ trợ chỉ còn khai báo ở `src/app-config.js` (app) và `website/config.js` (3 trang web); trước đây lặp lại ở 9 file. `test/app-config.test.mjs` chặn viết cứng trở lại.
- Relay đọc cấu hình Cognito từ `[vars]` trong `cloud/worker/wrangler.toml` thay vì ghi trong mã; thiếu cấu hình thì từ chối đăng nhập.
- Xóa file không còn dùng: `swot_architecture_analysis.md`, `website/assets/images/app-icon.png`, `app-icon.jpg`; bỏ dòng `cloudflared` cũ trong `.gitignore`.
- **Deploy lại** `cloud/worker/` và `cloud/website/` để nhận thay đổi.

## [3.6.0] 2026-12-28 - Chữ tự co luôn lấp đầy khung

- Trước đây bài hát bị ép về tối đa 5 dòng nên chữ co nhỏ dù khung còn trống; Kinh Thánh và bài hát cũng để hở khi chữ vừa nhảy dòng. Nay `src/editor/text-fit.js` bỏ giới hạn số dòng, lấy cỡ lớn nhất còn vừa, chia câu dài thành các dòng đều nhau, rồi giãn dòng (tối đa 2.0) để lấp phần còn lại. Chữ ngắn vẫn giữ đúng cỡ đã đặt.
- Khung chữ kéo tay xuống thấp: chữ co lại thay vì tràn khỏi đáy màn chiếu.
- Bỏ cờ `paragraph` trong gói gửi Screen Live (không còn cần).
- Trang `/setlist/` dùng cùng thuật toán (`comm/setlist/text-fit.js`, bản sao). **Cần `npx wrangler deploy` ở `cloud/worker/`** để trang web nhận.

## [3.6.0] 2026-12-25 - Sửa chính tả thư viện mẫu `data/songs.json`

- Rà 286 bài, sửa 143 bài: lỗi gõ (ví dụ "ân điện" → "ân điển", "Sức dầu" → "Xức dầu", "chu thay" → "chịu thay", "thắng thiên" → "thăng thiên", "Xin Quy" → "Xin Quý"), viết thống nhất "Ha-lê-lu-gia"/"Giê-xu", dấu câu, và bỏ ký tự rác đầu dòng (`?`, `n`, `*` kèm tab).
- Sửa thêm theo người dùng xác nhận: "Trời chang nắng", "Hiển vinh", bổ sung hai câu hát bị cụt.
- Theo yêu cầu người dùng: bỏ nhãn đoạn (Verse, Chorus, Bridge, Điệp khúc, ĐK); ghi số lần lặp thống nhất kiểu `(x2)`; xóa 12 bản trùng và 5 bản rút gọn (286 → 269 bài).
- Các bản khác lời của cùng một bài và các liên khúc vẫn giữ. File này không nằm trong bản phát hành.

## [3.6.0] 2026-12-23 - Phát hành bằng GitHub Actions

- Thêm `.github/workflows/release.yml` (bấm tay, chỉ từ `main`): build Setup + Portable trên Windows, chạy unit test, tạo release **nháp** với ghi chú lấy từ `docs/release-notes/v<phiên bản>.md`.

## [3.5.0] - 2026-12-23 - Ảnh/video trong Schedule, tải video YouTube, phụ đề OBS, vá bảo mật

- Bản phát hành gồm các mục `[3.5.0]` bên dưới. Các mục về PowerPoint chỉ là lịch sử: tính năng đã bỏ trước khi phát hành.
- Sửa: khung soạn của Edit Song ngắt dòng khác màn chiếu (do kiểu cân dòng của hộp thoại lan vào; chỉ có ở bản chạy thử).
- Cập nhật `mammoth` lên 1.13.1 (vá lỗi treo khi đọc file `.docx` cố ý làm hỏng).
- **Sau khi mọi máy operator đã cài 3.5.0** mới `npx wrangler deploy` ở `cloud/worker/`, `cloud/identity/`, `cloud/website/`.

## [3.5.0] 2026-12-23 - Bỏ tính năng chiếu PowerPoint

- Bỏ hẳn mục PowerPoint trong Schedule (nút +PPT, điều khiển PowerPoint/WPS, lưới hình slide) và bản thử `scripts/ppt-trial` vì quá rườm rà khi dùng. Ảnh và video vẫn thêm và chiếu như trước.
- Lịch trình đã lưu có mục PowerPoint: mục đó được bỏ qua khi mở.
- Các mục PowerPoint bên dưới chỉ còn là lịch sử. Phần sửa ngắt dòng của hộp Phụ đề OBS được giữ.

## [3.5.0] 2026-12-23 - PowerPoint chiếu thẳng trên Screen Live; hộp OBS hết rớt chữ

- **PowerPoint:** mặc định mỗi slide là một hình chiếu trên Screen Live, không mở cửa sổ trình chiếu của PowerPoint/WPS (chương trình chỉ chạy ở nền để xuất hình, nay ở 1920px). Cách này không có hiệu ứng, chuyển cảnh hay video trong slide.
- Ô **"Giữ hiệu ứng (mở PowerPoint/WPS)"** ở đầu khung Preview giữ cách chiếu cũ cho từng mục, lưu cùng lịch trình.
- Hộp **Phụ đề OBS** và các hộp thoại: mỗi ý một dòng, không còn một chữ lẻ rớt xuống; nút "Mở cửa sổ nền xanh" đứng cùng dòng với lời giải thích.

## [3.5.0] 2026-12-23 - Phụ đề OBS: tự chỉnh cỡ chữ và độ đậm nền

- **Cỡ chữ** chọn như trong Edit Song (gõ số hoặc chọn trong danh sách, cùng đơn vị px) thay cho Nhỏ/Vừa/Lớn. Chữ chỉ tự co khi khối phụ đề cao quá nửa khung hình (trước là 1/3).
- **Nền sau chữ** chỉnh theo % (thanh kéo hoặc gõ số, 0% = không nền) thay cho ô bật/tắt với độ đậm cố định. Cửa sổ nền xanh vẫn dùng nền đặc.
- Cài đặt cũ được giữ tương đương.

## [3.5.0] 2026-12-22 - Rà soát: sửa tải YouTube trong bản cài đặt và PowerPoint

- **Tải video YouTube trong bản đóng gói:** app dùng chính file chạy của mình làm trình JavaScript cho yt-dlp, nhưng bản đóng gói đã tắt chế độ đó (đã kiểm: mở như app bình thường). Giờ tải thêm **Node.js chính thức từ nodejs.org**, đối chiếu SHA-256; hộp xác nhận ghi 3 công cụ, khoảng 320 MB. Máy đã tải công cụ cũ sẽ được hỏi tải thêm một lần.
- PowerPoint: mở file lỗi thì không còn kẹt "Đang tạo hình…"; máy không có PowerPoint/WPS thì báo đúng nguyên nhân; ô slide có chú giải đầy đủ khi chữ bị cắt.

## [3.5.0] 2026-12-22 - Hình từng slide PowerPoint ở Preview và Live

- Preview và Live hiện **lưới 3 cột hình từng slide** (kiểu tab Slides của Edit Song), một danh sách cuộn dọc: số thứ tự, chữ đầu slide, viền ô đang chọn / đang chiếu (ON AIR). Khung xem trước và Screen Monitor hiện hình slide; giữa hai nút ◀ ▶ có số slide và bước hiệu ứng.
- Hình do PowerPoint/WPS xuất ra (`Slide.Export`), lưu đệm ở `userData/ppt-thumbs/` (giữ 20 bài, làm lại khi file được sửa). Đang trình chiếu thì app không mở thêm bài khác chỉ để lấy hình.
- Sửa: mũi tên của ô "Cỡ chữ" (hộp Phụ đề OBS) đè lên chữ.
- Mới thử với PowerPoint giả lập, **chưa thử xuất hình bằng PowerPoint/WPS thật**.

## [3.5.0] 2026-12-22 - PowerPoint trong Schedule (bước 3 của plan chiếu file)

- Thêm file PowerPoint vào Schedule (nút **+PPT** ở tiêu đề khung Media, hoặc kéo thả). **GO LIVE** → PowerPoint/WPS trình chiếu lên TV; panel Live liệt kê các slide, bấm để nhảy; ↓/↑/Space/PageDown/PageUp và nút ◀ ▶ là một lần bấm trong PowerPoint (giữ hiệu ứng).
- Clear hiện lại nền của Screen Live, bỏ Clear thì trình chiếu hiện lại đúng chỗ. Chuyển sang mục khác, tắt Screen Live hoặc thoát app thì đóng trình chiếu.
- Nút bút chì trên mục Schedule mở file bằng PowerPoint/WPS để sửa. Trình chiếu dùng bản sao tạm nên không đụng cửa sổ đang sửa.
- Chỉ Windows, cần PowerPoint hoặc WPS và hai màn hình. Không nhận `.pptm`; mở chỉ đọc, tắt macro nếu chương trình cho phép. Phụ đề OBS không lấy chữ từ file PowerPoint.
- Code: `src/ppt/` (tiến trình PowerShell + giao thức), IPC `ppt-*`, `asarUnpack` cho `.ps1`. Test: `test/ppt-host.test.mjs`, `test/pptx.e2e.mjs`, thêm ca trong `test/schedule-media.test.mjs`.
- Đã chạy với PowerPoint **giả lập** (PowerShell 7 trên Linux, app Electron thật). **Chưa chạy trên Windows với PowerPoint/WPS thật.**

## [3.5.0] 2026-12-22 - Bản thử điều khiển PowerPoint (bước 2 của plan chiếu file)

- `scripts/ppt-trial/`: bấm đúp `CHAY-THU.bat` trên máy Windows có PowerPoint. Thử điều khiển qua COM, đưa trình chiếu sang TV, giữ hiệu ứng/phông; ghi kết quả ra `ket-qua-thu-powerpoint.txt`.
- `scripts/ppt-trial.zip`: bản nén của thư mục trên để tải một lần (xoá sau khi thử xong).
- `scripts/ppt-trial/bai-mau.pptx`: bài mẫu 5 slide (hiện từng dòng, mờ dần, vài phông chữ).
- Bản thử chạy cả với WPS Office (máy nhà thờ dùng WPS; slide hiện trên TV khoảng nửa giây rồi mất):
  nhận ra chương trình đang điều khiển, không đụng cửa sổ trong 6 giây đầu, ghi trạng thái cửa sổ từng bước,
  thử giữ cửa sổ trình chiếu trên cùng (lệnh `f`). Mới giả lập, chưa chạy với WPS thật.
- Mở chỉ đọc, tắt macro, chỉ tắt PowerPoint nếu chính script mở nó. Không nằm trong bản đóng gói, không sửa app.
- Đã kiểm cú pháp và chạy với PowerPoint **giả lập** (PowerShell 7 trên Linux). **Chưa chạy trên Windows với PowerPoint thật.**

## [3.5.0] 2026-12-22 - Menu chuột phải trong Schedule không còn xoá bài khỏi Library

- Trước đây chuột phải một bài trong Schedule → **Delete** xoá bài đó khỏi **Library**. Giờ menu mở từ Schedule có **Xóa khỏi Schedule** (chỉ gỡ mục, Library giữ nguyên); menu mở từ Library vẫn có Delete.
- Gỡ một mục nằm trên mục đang chiếu không còn làm nhãn LIVE nhảy sang mục khác (nút X, phím Delete và menu).
- Test: `test/schedule-menu.e2e.mjs`.

## [3.5.0] 2026-12-22 - Cửa sổ điều khiển không còn cho chạy script viết thẳng (CSP)

- **Bảo mật:** `script-src 'self'` (bỏ `'unsafe-inline'`): HTML chèn lọt vào trang không chạy được mã nữa. JavaScript chuyển từ `index.html` sang `src/renderer/`; `onclick=…` thay bằng `data-on-*` + `src/renderer/inline-events.js`, hoặc `addEventListener`. `live.html` chưa đổi.
- **Sửa lỗi có sẵn:** nút mở Kênh Band trong Cài đặt gọi hai hàm không tồn tại (`closeSettingsModal`, `window.toggleBandPanel`) nên không làm gì.
- Test mới: `test/operator-csp.e2e.mjs`; `no-remote-assets` chặn việc thêm lại script/handler viết thẳng.

## [3.5.0] 2026-12-22 - Tài khoản thành viên đăng nhập được

- **Trang phone:** thêm "Đăng nhập bằng tài khoản thành viên". Trước đây tài khoản tạo trên portal không dùng được: relay tắt đăng nhập, băm mật khẩu khác số vòng với nơi tạo (mật khẩu đúng vẫn bị từ chối) và trang phone không có ô đăng nhập.
- **Quyền vào phòng:** phòng của operator tạo tài khoản thì chỉ cần tài khoản; phòng khác phải thêm mật khẩu phòng.
- Triển khai: `npx wrangler deploy` ở `cloud/worker/` (kèm trang phone) và `cloud/website/`.
- Test: `test/member-login.test.mjs`; đã thử trang phone bằng Chromium trên relay chạy tại máy.

## [3.5.0] 2026-12-22 - "Quên mật khẩu" dùng mã xác nhận

- **Trước:** ai biết email cũng làm mật khẩu operator bị đổi (tối đa 3 lần/giờ). **Nay:** chỉ gửi mã 8 số (hiệu lực 15 phút, sai 5 lần thì hủy); mật khẩu cũ giữ nguyên tới khi nhập đúng mã. App và trang web có ô nhập mã ("Tôi đã có mã").
- App bản cũ bấm "Quên mật khẩu" vẫn nhận email mã; nhập mã trên trang web. App mới gặp Worker cũ vẫn chạy như cũ.
- Triển khai: `npx wrangler deploy` ở `cloud/identity/` **và** `cloud/website/` cùng lúc (trang web cũ không có ô nhập mã). Test: `test/identity-reset.test.mjs`.

## [3.5.0] 2026-12-22 - Khóa operator không còn nằm trên URL; số phiên bản ở chân cửa sổ

- **Kênh Band:** app gửi khóa operator bằng header khi mở WebSocket. Relay bản mới báo `wsHeaderAuth`; gặp relay bản cũ, app vẫn dùng cách cũ, nên không phụ thuộc thứ tự cập nhật. Relay vẫn nhận query cho app chưa cập nhật (bỏ khi mọi máy đã lên bản mới).
- **Chân cửa sổ** hiện đúng phiên bản app (trước ghi cứng "v1.0.5").
- Triển khai: cần `npx wrangler deploy` ở `cloud/worker/`.

## [3.5.0] 2026-12-22 - Chiếu ảnh và video trong Schedule (bước 1 của plan chiếu file)

- **Thêm vào Schedule:** kéo file từ máy (Explorer/Finder) thẳng vào Schedule, hoặc kéo từ tab Media. File được chép vào thư mục media hiện tại. Nhiều ảnh thả cùng lúc thành một bộ (mỗi ảnh một slide, mũi tên chuyển); kéo thêm ảnh lên mục → "Thêm vào bộ ảnh".
- **Ảnh:** vừa khung, nền đen. **Video:** GO LIVE như bài hát, phát có tiếng; phát/dừng/tua/âm lượng ở thanh trên khung LIVE; xem trước (tắt tiếng) ở Screen Monitor. Cần Screen Live đang bật.
- **Clear:** chỉ còn nền (video tạm dừng, bấm Clear lại thì phát tiếp). Sang mục khác rồi GO LIVE thì gỡ ảnh/video. OBS không hiện chữ.
- **Đổi hành vi:** trước đây kéo media vào Schedule tạo mục "chỉ nền" (ảnh bị cắt, video lặp không tiếng). Muốn đặt nền thì chọn "Đặt làm background". Lịch trình cũ vẫn mở như trước.
- Chưa làm: PowerPoint (bước 2–4, chưa duyệt).
- Test mới: `schedule-media` (unit + e2e, cần ffmpeg). Đã chạy trên Linux, chưa thử trên Windows.

## [3.5.0] 2026-12-22 - Tải video YouTube (tab YTB); sửa video lọt vào Library và chữ Kinh Thánh bị co

- **Tải video YouTube về máy:** nút "Tải về máy" ở Screen Monitor (mục video trong Schedule); tab **YTB** cạnh tab Media để xem, thêm vào Schedule, xoá, cập nhật công cụ. Video đã tải được xem trước, chiếu và phát nhạc bằng file trên máy (không cần mạng). Lưu ở `media/youtube/` trong thư mục dữ liệu như trước. Dùng yt-dlp + ffmpeg, app hỏi trước khi tải công cụ (khoảng 230 MB), đối chiếu SHA-256. Không có trong bản Microsoft Store. Trên macOS không tải ffmpeg nên chỉ lấy được file mp4 có sẵn (chất lượng thường thấp).
- **Video/ảnh trong Schedule lọt vào Library:** chuột phải → Edit → OK lưu thành "bài hát" mới. Nay các mục này không mở menu/hộp sửa của Library. Mục đã lỡ tạo: chuột phải trong Library → Delete.
- **Kinh Thánh câu dài bị co chữ** để vừa 5 dòng dù khung còn trống: nay chỉ co theo khung.
- **Live lần đầu dùng một font** đo bằng font thay thế nên chữ rớt thêm dòng so với xem trước: nay đo lại khi font nạp xong.
- Test mới: `youtube-download` (unit + e2e, yt-dlp giả), `bible-fit.e2e`.
- Đã thử trên Linux: cài công cụ thật qua mạng của Electron (đối chiếu SHA-256); `yt-dlp` thật đọc được video YouTube và chọn định dạng mp4, dùng Electron làm trình chạy JavaScript.
- **Chưa kiểm được:** tải trọn một video thật (mạng máy phát triển chặn máy chủ dữ liệu) và toàn bộ tính năng trên Windows.
- Triển khai: trang chính sách riêng tư đổi nội dung → cần `npx wrangler deploy` ở `cloud/website/`.

## [3.5.0] 2026-12-22 - Review bảo mật và lỗi thao tác khó chịu

- **Chạy mã từ nội dung không tin cậy (nặng):** lời/nhãn bài hát (kể cả bài thành viên gửi từ web rồi được duyệt) và đường dẫn nền trong file lịch trình được chèn thẳng vào HTML của cửa sổ điều khiển. Nay escape hết (`test/renderer-xss.e2e.mjs`).
- **Relay:** khóa operator trên WebSocket được so sánh hằng thời gian.
- **Identity:** "Quên mật khẩu" giới hạn 3 lần/giờ cho mỗi email (ai biết email cũng làm mật khẩu operator bị đổi); lỗi 500 không trả nội dung lỗi nội bộ.
- **Nạp media trùng tên** không còn ghi đè file cũ (thêm " (2)", " (3)"…; trùng nội dung thì dùng lại).
- **Clear không giữ được:** đổi slide/bài/câu là chữ hiện lại. Nay Clear là trạng thái bật/tắt (nút sáng màu cam): Live, khung xem Live và phụ đề OBS chỉ còn nền; tắt bằng bấm Clear lại hoặc Live / Go Live. Esc chỉ bật, không tắt (`test/live-clear.e2e.mjs`).
- **Phím tắt:** "Tắt màn hình Live" mặc định đổi từ Ctrl+Esc (Windows giữ cho menu Start) sang Ctrl+Shift+L, cài đặt cũ được chuyển theo. Phím tắt đã sửa (bỏ bớt Shift/Alt) không bị bù lại phím mặc định nữa.
- **Hộp thoại đang mở:** mũi tên, Space, Delete, Esc không còn điều khiển màn Live/Schedule phía sau; Esc đóng Cài đặt, OBS, Phím tắt, mã QR, menu chuột phải (`test/operator-keys.e2e.mjs`).
- Triển khai: cần `npx wrangler deploy` ở `cloud/worker/` và `cloud/identity/`.

## [3.5.0] 2026-12-22 - Screen Live tự sang TV, không che màn điều khiển; phụ đề dưới cho OBS

- **Lỗi Screen Live che màn hình máy tính, phải tắt app** — nguyên nhân: (1) rút TV làm cửa sổ toàn màn hình rơi về laptop và cỡ đó bị lưu lại; (2) TV đặt làm màn chính thì app chiếu lên laptop. Nay `src/live-display.js` không bao giờ toàn màn hình trên màn đang điều khiển, chỉ lưu cỡ khi người dùng tự kéo.
- **Lỗi lâu lâu không đẩy sang TV** — sự kiện cắm màn đến lúc đang áp dụng dở bị bỏ qua; nay hẹn lại, đồng bộ lần hai sau 2,5s và kiểm tra lại.
- Một màn hình: khung nhỏ bằng Screen Monitor, có nút ✕ và Esc. Cài đặt → "Màn hình chiếu" để chọn tay.
- **Phụ đề dưới cho OBS** (nút **OBS** ở khung Live, mặc định tắt): trang cục bộ `http://127.0.0.1:17321/` làm Browser Source, đồng bộ bài hát và Kinh Thánh; có cửa sổ nền xanh cho Window Capture.
- Test mới: `live-display`, `obs-output` (unit + e2e), `live-window.e2e`. Sửa bộ khung e2e trên Linux (tắt cả cây tiến trình, gỡ symlink).
- **Chưa kiểm được:** cắm/rút TV thật trên Windows.

## [3.5.0] 2026-12-22 - Khóa lại quyền đọc dữ liệu phòng, bổ sung chính sách riêng tư

> Thứ tự triển khai: cài bản app mới cho mọi máy operator **trước**, rồi mới `npx wrangler deploy` trong `cloud/worker/` và deploy `cloud/website/`.

- **`GET /library`** (tên + lời toàn thư viện) nay cần token phòng (`Authorization: Bearer`); trước đây chỉ cần biết mã phòng 6 ký tự. Trang `/setlist/` gửi token.
- **`/api/room/<CODE>/presence` và `/gallery`** cần token phòng; sidebar operator đọc `/gallery` bằng `X-Admin-Secret` (bản app cũ sẽ thấy danh sách ảnh trống sau khi deploy).
- **`OPERATOR_AUTH_MODE`**: `log` → `enforce`.
- **`website/privacy.html`**: thêm mục YouTube (vi/en), ghi rõ ai đọc được thư viện đồng bộ.
- **`test/rich-model.test.mjs`**: so với `schema.js` trước khi có định dạng giàu (`d361913~1`) thay vì `main`; 162/162 đạt. Thêm ca kiểm quyền đọc trong `test/relay-operator-auth.test.mjs`.

## [Tài liệu] 2026-12-22 - Đối chiếu tài liệu và tiến độ với code v3.4.0 (không đổi code)

- **`docs/data-contracts.md`**: viết lại phần Kênh Band theo relay hiện tại (bỏ mô tả LAN server, mDNS, Cloudflare Tunnel, `/api/*`); ghi rõ đăng nhập tài khoản cho ban hát hiện không hoạt động và `GET /library` không xác thực; sửa câu mâu thuẫn về CSP `frame-src` của `index.html`.
- **`docs/architecture.md`, `README.md`, `CLAUDE.md`**: bổ sung trình soạn định dạng giàu, i18n, skin, YouTube; bỏ nhắc `edit-song.html`, "LAN", "không có test".
- **`docs/ipc-audit.md`**: 88 handler, thêm 5 handler còn thiếu.
- **`docs/microsoft-store-checklist.md`, `docs/microsoft-store-readiness.md`**: thêm phần đối chiếu 2026-12-22, tick các mục đã có bằng chứng.
- **`cloud/identity-plan.md`, `swot_architecture_analysis.md`, `optimizer.md`**: thêm ghi chú trạng thái.
- Phát hiện, chưa sửa: `test/rich-model.test.mjs` có 1 ca trượt (159/160 đạt) vì đọc `main:src/schema.js` làm chuẩn so sánh, nay file đó đã `require('./editor/rich-model')`.

## [3.4.0] - YouTube nhúng: xem trước ở Screen Monitor, chiếu từ mốc bất kỳ, chế độ chỉ phát nhạc; viền nhận diện cho Screen Live

> Chỉ cần bản app mới (không đổi Worker). Cần Internet khi chiếu video; app vẫn chạy offline bình thường khi không dùng.

- **Xem trước ở Screen Monitor trước khi chiếu**: chọn mục YouTube → khung **Screen Monitor** hiện thẻ video + nút **Xem trước** (không tự phát, tránh tự bật tiếng khi app tự nhảy sang mục kế). Bấm → trình phát CỤC BỘ (tắt tiếng mặc định, có nút điều khiển của YouTube) để operator xem có quảng cáo không, **tự bấm "Bỏ qua" của YouTube** khi nút hiện, rồi **kéo thanh thời gian** (hoặc ±10s) tới đoạn cần chiếu (ví dụ video 5 phút chiếu từ phút 2). Nút **GO LIVE · m:ss** dưới Screen Monitor chiếu trên Screen Live **từ đúng mốc đó** (tham số `start`), đồng thời tắt xem trước (không có 2 luồng âm thanh). Nút Go Live ở panel Preview cũng lấy mốc từ xem trước nếu đang xem. Chưa bật Screen Live thì báo lỗi và GIỮ NGUYÊN xem trước.
- **Thanh thời gian ở khung Live xuống dòng riêng**, rộng hết khung (dễ kéo thả hơn).
- **Viền trắng 4px cho Screen Live khi đè lên màn hình điều khiển** (1 màn hình, chưa cắm HDMI/máy chiếu — nhất là theme tối): main so sánh màn hình chứa Live với màn hình chứa cửa sổ điều khiển, gửi cờ `live-frame-hint`; `live.html` vẽ viền bằng `body::after` (không bắt chuột). Khi Live đã sang màn hình riêng (chế độ mở rộng) thì viền tự tắt. Chế độ nhân bản màn hình của Windows chỉ báo 1 màn hình nên vẫn có viền.
- **Bảo mật xem trước**: CSP `index.html` nay `frame-src https://www.youtube-nocookie.com` (trước là `'none'`) — chỉ đúng một origin; iframe xem trước có `sandbox="allow-scripts allow-same-origin allow-presentation"` (không popup, không điều hướng cửa sổ chính, không form), phản hồi chỉ tin khi đúng iframe + đúng origin; IPC không đổi quyền. App KHÔNG tự bấm/chặn quảng cáo — việc bỏ qua do người vận hành bấm trên khung của YouTube.
- **Chỉ chiếu YouTube từ nút GO LIVE ở Screen Monitor**: chọn mục YouTube ở Schedule → Screen Monitor → chọn **Phát video** hoặc **Chỉ phát nhạc** → **GO LIVE**. Các đường chiếu trực tiếp cũ (nút Go Live / Live ở Preview, phím tắt, nhấp đúp thẻ slide) KHÔNG chiếu mục YouTube nữa, không tự nhảy sang mục kế, chỉ làm nút GO LIVE ở Screen Monitor nháy sáng.
- **Hai chế độ: "Phát video" / "Chỉ phát nhạc"** (lưu theo từng mục Schedule trong `.bcsch` — trường `ytMode`, chỉ nhận `audio|video`). *Phát video*: Screen Live phát video (từ mốc đã kéo), xem trước tắt. *Chỉ phát nhạc*: **Screen Live KHÔNG tải video**, chỉ hiện **tên video trên nền đen** (font theo style hiện hành; đổi nền bằng kéo-thả media vào khung Live); **video chạy ở khung Screen Monitor trên máy** và tiếng ra loa/đường dây âm thanh của máy. Chỉ có MỘT luồng, nên bấm "Bỏ qua" quảng cáo được ngay trong khung; thanh Live điều khiển chính trình phát đó. Chọn mục/bài khác nhạc KHÔNG tắt (khung được đưa ra ngoài màn hình, không bị gỡ); Stop / Clear / chiếu bài hát / đóng Screen Live thì tắt nhạc. Đổi chế độ lúc đang chiếu = bắt đầu lại ở chế độ mới từ đúng vị trí hiện tại. Khi nhạc đang phát, không xem trước được video YouTube thứ hai (chọn mục YouTube khác sẽ nhắc dừng nhạc trước).
- **Screen Monitor xem trước giống hệt Screen Live**: khung không nhận chuột (không bật thanh tiêu đề/nút), rèm đen khi tạm dừng/hết/lỗi/đang tải, tự tắt phụ đề; nút bàn tay (👆) bật tạm cho phép bấm trên khung để bấm "Bỏ qua" quảng cáo.
- **Screen Live sạch giao diện YouTube**: iframe không nhận chuột (rê chuột không bật thanh tiêu đề/nút); **rèm đen** che khi tạm dừng/hết video/lỗi/đang tải (tên kênh, "More videos", logo, video gợi ý của YouTube không lọt lên màn chiếu); **tự tắt phụ đề** (`unloadModule captions`) ở cả Screen Live và xem trước. Tiêu đề kênh nằm trong trình phát của YouTube nên không có tham số chính thức để tắt — rèm đen là cách che đáng tin cậy nhất.
- Giới hạn: app không phát hiện được quảng cáo; nếu bấm GO LIVE khi quảng cáo còn chạy thì mốc là thời gian của quảng cáo; trên Screen Live YouTube có thể phát quảng cáo đầu video một lần nữa (không bảo đảm được vì đó là quyết định của YouTube).
- **Thêm video YouTube vào Schedule**: nút `smart_display` ở header **Media** → dán link (watch / youtu.be / embed / shorts / live hoặc chỉ ID) → app lấy tên video (oEmbed, qua main) và thêm một mục Schedule có ô thumbnail đỏ. Chọn mục → xem trước là thẻ tên video; **Go Live** chiếu toàn màn hình trên Screen Live (iframe `youtube-nocookie.com`, không cookie theo dõi khi chưa phát).
- **Thanh điều khiển** trong khung Live (chỉ hiện khi đang chiếu video): tua lùi/tới 10s, phát/tạm dừng, thanh tua + thời gian, tắt/bật tiếng, dừng. Trạng thái (đang phát/tạm dừng/đệm/hết/lỗi) lấy ngược từ trình phát; lỗi hiển thị bằng chữ dễ hiểu (không cho nhúng, video riêng tư, ...). Theo màu skin đang chọn.
- Chiếu bài hát khác, **Clear**, **Stop** hoặc đóng Screen Live → video tắt hẳn (iframe bị gỡ). Chưa bật Screen Live mà Go Live → báo lỗi, không chiếu.
- **Bảo mật**: link người dùng dán chỉ được chấp nhận nếu host nằm trong allowlist YouTube (chặn `youtube.com@evil.com`, `youtube.com.evil.com`, scheme lạ) và chỉ giữ ID 11 ký tự; không bao giờ ghép chuỗi người dùng vào URL iframe. Cửa sổ điều khiển vẫn `frame-src 'none'` (không có iframe từ xa); `live.html` chỉ mở `frame-src` cho đúng `youtube-nocookie.com`, không mở script/kết nối từ xa. Lệnh điều khiển đi qua IPC có allowlist + kiểm khoảng giá trị; phản hồi từ trình phát chỉ tin khi đúng iframe và đúng origin. File `.bcsch` xấu bị làm sạch (mục YouTube có ID sai bị bỏ).
- **Referer cho trình phát**: trang `file://` không gửi Referer nên YouTube trả "Lỗi 153". Main gán `Referer: https://worship-official.link/` chỉ cho yêu cầu tới `youtube-nocookie.com` (đã kiểm chứng: bỏ dòng này → lỗi 153, có → phát bình thường).
- File mới: `src/youtube-util.js` (parse link/ID, dựng URL nhúng — dùng chung main + renderer). Test: `test/youtube-util.test.mjs` (unit), `test/youtube.e2e.mjs` (app thật, không cần mạng). Từ điển tiếng Anh có đủ chuỗi mới.
- Giới hạn đã biết: video có quảng cáo/không cho nhúng theo chính sách của chủ video; chưa có thumbnail thật (CSP renderer không tải ảnh từ xa); chưa lưu mốc bắt đầu `?t=`.

## [3.3.2] - Kênh chat giống mẫu (sửa chữ sáng trên nền pastel ở theme tối), bỏ chip "Vùng chọn", căn giữa icon

> Chỉ cần bản app mới (không đổi Worker). Cổ điển không đổi.

- **Edit Song**: bỏ chip **"Vùng chọn: “…”"** trên thanh công cụ (phần tử `#se-scope-chip`, mã cập nhật trong `seRefreshToolbar` và CSS); định dạng theo vùng chọn vẫn hoạt động như cũ. `test/rich-editor.e2e.mjs` đổi sang kiểm tra chip không còn.
- **Kênh chat giống mẫu demo (khi dùng skin)**: bong bóng tin nhắn đúng bố cục mẫu — **tên người gửi + giờ (HH:MM) nằm TRONG bong bóng**, bong bóng member nền `--u-hover`, tin của mình nền màu chọn (tên/giờ căn phải), chữ 12.5px, bo góc `radius−2`, chiều rộng tối đa 88%, khoảng cách 8px; tin "báo khẩn" của member có viền màu Kênh Band + nhấp nháy ở cả khối. Sửa lỗi **chữ sáng trên nền pastel** ở skin tối (JS gán nền pastel inline cho bong bóng member → nay skin đè lại), kể cả thẻ setlist (chờ duyệt / đã nạp / từ chối), hộp lỗi, danh sách ảnh trong khung Kênh Band. Ô nhập 30px, câu trả lời nhanh 24px như mẫu. Mã: `addFeed` thêm `<span class="tm">` (mặc định ẩn nên **Cổ điển không đổi**).
- **Căn giữa icon**: ba chấm "…" của Schedule và dấu **X** của nút đóng Kênh Band nay vẽ bằng CSS, định vị tuyệt đối đúng tâm nút (trước đây dùng ký tự/glyph của font nên lệch lên trên hoặc xuống-phải).

## [3.3.1] - Header khớp mẫu demo, khung nhãn Edit Song theo màu chủ đạo, icon Go Live/Screen Live, chấm ON/OFF

> Chỉ cần bản app mới (không đổi Worker). Sửa tinh chỉnh giao diện sau v3.3.0; Cổ điển không đổi.

- **Kích thước header/nút khớp mẫu demo** (đo trực tiếp demo ở Midnight/kiểu C): header panel **26px** (trước 24px), nút trên header **20px** (trước 18px). Viên "ON" của monitor có **chấm xanh** (xám khi OFF; `data-on` do `applyMonitorVisibility` đặt); dấu "≡" của Schedule thành **nút tròn "…"**; nút đóng Kênh Band là nút có viền, chữ × to hơn.
- **Icon cho "Go Live" (▷) và "Screen Live" (màn hình)** như mẫu; **tên phòng Kênh Band tăng 11px → 12px**.
- **Edit Song → tab Words**: khối lời đang soạn (đang focus) có **khung nhãn nền màu chủ đạo** của theme (chữ + số + biểu tượng mắt đổi sang màu tương phản) và vòng sáng theo màu chủ đạo. (Đã **hoàn tác** thay đổi nhầm ở nhãn slide Preview/Live — nhãn ở đó giữ như trước.)
- Test cập nhật theo chiều cao header mới (`test/ui-skin.e2e.mjs`).

## [3.3.0] - Chọn giao diện (8 theme + 5 kiểu header), tiếng Anh, pop-up theo theme, thanh menu và khung Kênh Band mới

> Chỉ cần bản app mới. Cognito đã chuyển sang account AWS mới và `cloud/identity` + `cloud/worker` đã deploy trước đó; lần phát hành này không đổi Worker. Giao diện **Cổ điển** vẫn là mặc định và giữ nguyên như cũ.

### Skin: mọi pop-up/hộp thoại theo theme đang chọn, nút Chat thấp hơn

- **Pop-up theo skin**: trước đây chỉ cửa sổ chính đổi theo theme, còn hộp Cài đặt, Edit Song, Kinh Thánh, Style Templates, Phím tắt, hộp xác nhận/nhập tên, menu chuột phải, cổng đăng nhập Kênh Band vẫn giữ giao diện cũ (tím/trắng). Nay tất cả lấy màu nền, viền, chữ, màu nhấn, độ bo góc từ skin (`src/css/ui-themes.css` mục 9): Cài đặt/QR map `--stg-*` → `--u-*` (cả skin tối); Edit Song đổi màu nhấn theo skin, và nền/chữ ở skin sáng (skin tối giữ nền sáng vì hộp này luôn sáng); các hộp Tailwind được ghi đè theo class; `inPageDialog` và hộp báo cáo chẩn đoán gắn class `ws-dialog-ov`/`ws-dialog`/`ws-dialog-msg`. Cổ điển KHÔNG đổi (mọi luật nằm dưới `html[data-ui-skin]`). Test: `test/ui-skin.e2e.mjs` (kiểm tra Cài đặt/Edit Song/Kinh Thánh/hộp thoại/menu chuột phải dưới Studio); `docs/ui-guidelines.md` cập nhật.
- **Nút Chat neo theo cạnh dưới**: trước đây neo giữa (`top`) nên khi hiện badge số tin chưa đọc nút dài ra cả hai phía và đè lên header "Songs". Nay neo cạnh dưới (`bottom: calc(50% + 16px)`) nên chỉ mọc lên trên. Có tin chưa đọc: nút **đập như nhịp tim** (phóng to–nhỏ 2 nhịp) + **2 vòng sóng lan toả** (màu theo theme; tin khẩn thì đỏ và nhanh hơn); tôn trọng `prefers-reduced-motion`.
- **Header Library theo mẫu**: ô tìm kiếm cao 22px, chữ 11px, kính lúp rõ hơn; **chỉ còn một nút "bài mới"** (`music_note_add`, chỉ ở tab Songs) thay cho hai nút Import/Export (vẫn dùng được ở menu File → Nhập bài hát / Kinh Thánh, Sao lưu thư viện); tab đang chọn có gạch chân màu chữ header khi header màu đặc (kiểu C — gạch màu nhấn trước đó chìm vào nền). Cổ điển giữ nguyên hai nút cũ.
- **Nhãn slide đang chọn theo màu chủ đạo**: ô nhãn ("SLIDE 1", "ĐIỆP KHÚC…") của thẻ slide đang chọn ở Preview/Live có nền màu chủ đạo của theme + chữ tương phản (các skin Candy/Studio/Cổ điển giữ màu nhãn riêng).
- **Không in đậm mục đang chọn**: thẻ slide (Preview/Live), hàng thư viện và hàng Schedule đang chọn dùng chữ thường (500) — chữ đậm rộng hơn nên câu dài bị rớt dòng khi chọn.
- **"ON AIR" theo mẫu**: viên thuốc đỏ có chấm tròn (trước là ô xám mờ 7px).
- **Edit Song → tab Slides**: thẻ slide đang chọn có NỀN màu chủ đạo của theme (trước là nền trắng viền cam); bỏ nhãn "VIDEO" đè lên hình xem trước (chỉ còn khi không dựng được khung hình xem trước).

### Skin: thanh menu tùy biến, khung Kênh Band theo mẫu, nút Chat nhỏ hơn + cao hơn

- **Thanh menu theo mẫu (khi dùng skin)**: thay thanh menu gốc của hệ điều hành bằng thanh vẽ trong trang: logo "P" + "Presentation For Church" + các menu (File/Edit/View/Channel/Trợ giúp — **dựng từ menu thật** nên luôn khớp nhãn/ngôn ngữ) + phiên bản, cao 28px, **bo 2 góc dưới**. Bấm một nút mở đúng **submenu thật** của menu ứng dụng ngay dưới nút (accelerator vẫn chạy khi thanh gốc bị ẩn). Về "Cổ điển" thì trả lại thanh gốc. IPC mới: `app-menu-labels`, `app-menu-popup`, `app-menu-custom` (`main.js` + `preload.js`; `docs/ipc-audit.md`).
- **Khung Kênh Band theo mẫu (khi dùng skin)**: thẻ bo góc nằm DƯỚI thanh menu (có vạch màu đầu thẻ ở kiểu E), nội dung chính đẩy sang phải bằng margin để thanh menu vẫn chạy hết chiều ngang; header giống header panel (24px) với **tên phòng** thay cho chữ "Kênh Band"; nút **Xóa / Kết nối thành icon** (Bắt đầu/Dừng giữ chữ); dòng **"N thành viên đang online"** cố định ngay dưới header (`#bpOnlineLine`, cập nhật cùng `bpCount`); vùng trả lời nhanh/ô nhập/tin nhắn theo tone theme. Cổ điển không đổi.
- **Khung Kênh Band — tên phòng + nút Bắt đầu**: tên phòng chữ thường 11px, không giãn chữ (trước đó bị in hoa/giãn chữ nên bị cắt "…"; nguyên nhân: luật cũ dùng kiểu chữ header nằm SAU luật mới nên thắng — nay luật mới `!important`). Nút **"Bắt đầu" là nút xanh lá có khung** (`#2f8a55`, viền đậm hơn) thay vì màu nhấn của theme (trùng màu header ở kiểu C nên không thấy khung); "Dừng" vẫn đỏ.
- **Tên phòng bỏ chữ "Channel"**: tiêu đề khung Kênh Band hiển thị "Phước Hạnh" thay cho "Phước Hạnh Channel" (`bandDisplayName`; tên chỉ có mỗi "Channel" thì giữ nguyên; chỉ đổi cách HIỂN THỊ, không đổi tên phòng thật).
- **Danh sách theo kiểu Sage (mọi skin)**: hàng thư viện BO GÓC (`--u-rbtn`), thụt lề 6px, bỏ đường kẻ ngang; hàng đang chọn (thư viện, Schedule) có **thanh trái cong theo góc bo** (`box-shadow: inset 3px 0 0` màu nhấn) — trước đó app thật là hàng vuông sát mép. Để làm được, `<table>/<tbody>/<tr>` của thư viện được chuyển `display:block` dưới skin (mỗi hàng chỉ có 1 ô nên không đổi bố cục). Khung xem trước và demo (`docs/drafts/ui-styles`, kể cả Midnight) dùng cùng kiểu thanh trái.
- **Nút Chat**: nhỏ lại (rộng ~30px, cao ~74px) nhưng chữ to hơn (**15px**, icon 18px) và **thấp xuống một chút** (`top: 40%`) để vẫn không che chữ "Songs" của header thư viện.
- **Demo thiết kế** (`docs/drafts/ui-styles`, chưa commit): Midnight đã quay lại màu chọn hổ phách; hàng được chọn có thanh dọc BO TRÒN lệch vào trong thay cho thanh sát mép.
- Test `ui-skin.e2e.mjs` thêm: thanh menu tùy biến (5 menu thật, cao 28px, bo 2 góc dưới, phiên bản; Cổ điển thì ẩn; chỉ số menu sai → `appMenuPopup` trả `false`), khung Kênh Band (nằm dưới thanh menu, bo 12px, body không dịch bằng padding, `margin-left` = `--bp-w`, dòng online, icon Xóa/Kết nối), nút Chat (15px, 24–32px, nằm trên header thư viện).

### Skin: header app thấp hơn, thanh Screen Monitor không còn chồng header, nút Chat có icon

- **Header thấp hơn**: header panel 26px → **24px**, nút/ô trên header 20px → **18px** (Candy 26px). Đo thật trong app: mọi header đúng 24px; nội dung app dày hơn bản demo web nên 26px vẫn nặng mắt khi tô màu.
- **Tách Screen Monitor thành panel riêng (mọi giao diện, kể cả Cổ điển)**: trước đây khối Screen Monitor nằm LỒNG trong panel Media (thanh "Screen Monitor" là thanh con) nên với kiểu header có màu thành hai thanh header chồng nhau. Nay hàng dưới là **3 panel**: Songs | Media | Screen Monitor, rộng 25 / 37.5 / 37.5 — thẳng cột với Schedule | Preview | Live ở hàng trên (độ rộng thực tế không đổi so với trước). Screen Monitor có header riêng (nút mắt "câu tiếp theo" + ON/OFF), thanh kéo mới `resizer-4` giữa Media và Screen Monitor (`setupResizer('resizer-4', …)`). Giữ nguyên mọi id (`media-monitor-*`, `btn-toggle-media-monitor`, `btn-toggle-next-verse`) nên mã vẽ monitor không đổi; riêng cặp class bật/tắt của nút "câu tiếp theo" đổi từ `bg-slate-800/10 … text-slate-700` (thiết kế cho thanh sáng) sang `bg-white/10` ↔ `bg-indigo-600` vì nút nay nằm trong header tối. CSS skin bỏ luật "thanh con" `.h-8.shrink-0`; Candy/Studio có màu khu vực cho panel thứ 3.
- **Nút Chat**: thêm icon bong bóng chat phía trên chữ (như bản demo; icon nằm ngang, không xoay theo chữ dọc) và chỉnh cỡ: chữ 11 → **15px**, icon **18px**, nút NHỎ lại (padding 8/6, rộng ~27px) và đặt CAO hơn (`top: 34%` thay vì giữa cửa sổ) để không che chữ "Songs" của header thư viện. Áp dụng mọi giao diện, kể cả Cổ điển.
- Test `ui-skin.e2e.mjs` cập nhật (header 24px, thanh Screen Monitor 22px và không tô màu kể cả kiểu A, nút Chat có icon và rộng ≤ 30px).

### Thêm tiếng Anh: chọn ngôn ngữ ở Cài đặt → Chung

- **Tính năng**: **Cài đặt → Chung → Ngôn ngữ** (Tiếng Việt / English). Đổi thử ngay khi chọn; "Lưu thay đổi" mới giữ, "Huỷ"/X khôi phục đúng nguyên văn tiếng Việt. Lưu ở `settings.json` (`language`, mặc định `vi`, giá trị lạ → `vi`). Dịch toàn bộ hộp Cài đặt (mọi tab), hộp đăng nhập/khung Kênh Band (nút, mô tả, thông báo, tooltip), các hộp Kinh Thánh/Style/Phím tắt/Edit Song (nhãn, mẹo), thông báo và hộp xác nhận thường gặp, tên + mô tả các skin giao diện, và **menu hệ điều hành** (File/Edit/View/Channel/Help… dựng lại ngay khi đổi ngôn ngữ).
- **Cách làm**: văn bản gốc vẫn là tiếng Việt (không sửa hàng trăm chuỗi rải rác trong `index.html`). `src/i18n/i18n.js` dịch trực tiếp trên DOM theo từ điển `src/i18n/en.js` (406 mục + 18 quy tắc regex cho chuỗi có tham số), theo dõi DOM để dịch cả nội dung do JS dựng động, và khôi phục nguyên văn khi quay về tiếng Việt; ở tiếng Việt bộ máy không chạy gì. `main.js`: `MENU_EN` + `translateMenuTemplate` + dựng lại menu trong `save-settings` khi đổi ngôn ngữ.
- **Không dịch (cố ý)**: nội dung người dùng — lời bài hát, tên bài (kể cả tên bài trùng chuỗi giao diện như "Xóa"), thẻ slide, hàng thư viện/Schedule, tin nhắn của band, ô nhập; Kinh Thánh (tên sách/nội dung); màn Live; trang điện thoại `comm/`; website. **Giới hạn đã biết**: một số thông báo do JS ghép từ nhiều mảnh (ví dụ "Đã nhập … bài mới, cập nhật …", vài toast của Kênh Band, báo cáo chẩn đoán) chưa có bản dịch nên vẫn tiếng Việt — thêm dần vào `src/i18n/en.js`.
- **Sửa kèm**: `<html lang>` trong `index.html` gốc ghi sẵn `en` dù giao diện là tiếng Việt; nay luôn khớp ngôn ngữ đang dùng (`vi`/`en`).
- **Kiểm thử**: `test/i18n.test.mjs` (6 test; có test BẮT BUỘC mọi chữ tiếng Việt tĩnh trong `index.html` — text node + title/placeholder/aria-label/alt — đều có bản dịch, MENU_EN phủ hết nhãn menu trong `main.js`, quy tắc regex đúng, `live.html` không nạp i18n) và `test/i18n.e2e.mjs` (app thật, 2 bài: mặc định Việt; chọn English đổi thử ngay + tên bài người dùng "Xóa" KHÔNG bị dịch + chuỗi động `Chưa có ai kết nối.` → `No one is connected.` + vùng `data-no-i18n` không bị dịch; Huỷ khôi phục y nguyên văn bản gốc và `saveSettings()` chạy từ chỗ khác không ghi đè; Lưu → `settings.json` + nhớ sau khi mở lại; quay lại Việt khôi phục nguyên văn; giá trị `language` lạ/file cũ → `vi`). Hồi quy: `ui-skin`, `preview-projector-layout`, `schedule-rich`, `editor-shell` e2e vẫn đạt; unit 156/157 — 1 test lỗi sẵn trên `main` (`rich-model.test.mjs` "y hệt schema.js gốc trên main"), không liên quan.

### Chọn giao diện (theme) trong Cài đặt: 8 phong cách + 5 kiểu header + khung xem trước

- **Tính năng**: **Cài đặt → Giao diện** (tab mới) cho chọn phong cách giao diện cửa sổ điều khiển. Có sẵn **8 phong cách**: Cổ điển (giao diện hiện tại, mặc định, không đổi gì), **Mist / Iris / Honey / Sage** (sáng, tối giản), **Midnight** (tối, tối giản), **Candy** (sáng, nhiều màu: mỗi khu vực một màu), **Studio** (tối, nhiều màu). **5 kiểu header** cho nhóm tối giản: A Đậm, B Than, C Đặc, D Sáng, E Vạch (mặc định: header không tô màu + vạch màu mảnh trên đầu thẻ). Khung **xem trước** (mô phỏng cửa sổ operator) nằm ĐẦU tab, và khi chọn thì **cửa sổ chính phía sau cũng đổi thử ngay** (chỉ đổi thuộc tính trên `<html>`, không ghi vào cài đặt); bấm "Lưu thay đổi" mới giữ, "Huỷ"/X thì khôi phục đúng skin ĐÃ LƯU (`closeSettings` gọi lại `applyUiSkin()`). Màu phẳng, không gradient.
- **Cách làm**: file mới `src/css/ui-themes.css` (token `--u-*` theo skin + luật ghi đè dưới `html[data-ui-skin]`, vì giao diện gốc là class Tailwind và style inline) + `index.html` (nạp CSS; tab Giao diện: `UI_SKINS`, `applyUiSkin()`, `renderUiSkinPane()`; hai trường cài đặt mới `uiSkin`, `uiHeader` trong `createDefaultGlobalSettings`/`mergeGlobalSettings`, làm sạch giá trị lạ về `classic`/`e`). KHÔNG đổi `main.js`/`preload.js` (cài đặt vẫn lưu nguyên đối tượng `globalSettings`).
- **Phạm vi**: chỉ cửa sổ operator (panel, header, hàng Schedule, thẻ slide Preview/Live, danh sách thư viện, Media, thanh trạng thái, khung Kênh Band mở/đóng). **Không đổi**: màn Live (`live.html` không nạp skin), hộp Edit Song, hộp Cài đặt, menu hệ điều hành. Skin tối ép class `dark` của Tailwind; "Cổ điển" giữ nguyên Dark Mode cũ ở tab Chung.
- **Nút thu gọn của khung Kênh Band đổi nhãn thành "Chat"** (mọi giao diện, kể cả Cổ điển; tooltip vẫn ghi "Kênh Band (Ctrl+Shift+B)"; không có mã nào đọc chữ nhãn).
- **Nút Kênh Band thu gọn** có màu RIÊNG của từng skin (khác màu nhấn của skin đó) để luôn nổi bật; vẫn dùng kiểu báo tin mới/cảnh báo sẵn có (huy hiệu + nháy) của app.
- **Lỗi bắt được khi làm**: hàng bài đang chọn trong thư viện được app gán bằng JS (`row.style.backgroundColor = '#86cdff'`) nên Chrome lưu thành `rgb(134, 205, 255)` — selector theo `#86cdff` không bao giờ khớp (thẻ slide thì khớp vì style nằm trong chuỗi HTML). Selector khớp cả hai dạng; có test giữ.
- **Kiểm thử**: `test/ui-skin.e2e.mjs` (app Electron thật, 3 bài): mặc định Cổ điển không đổi (header vẫn slate-800), tab có 8 thẻ + 5 chip, chọn chỉ đổi khung xem trước, Hủy không ghi đè (kể cả khi `saveSettings()` chạy từ chỗ khác), Lưu → `settings.json` + áp ngay + nhớ sau khi mở lại, số đo/màu thật (panel bo 12px, header 26px, màu chọn Schedule/thư viện, nút Go Live/Live, thanh trạng thái, nút Kênh Band), đổi A/Studio/quay về Cổ điển sạch thuộc tính, cài đặt xấu (`uiSkin` chứa HTML, header lạ) và file cũ thiếu trường đều về mặc định, `live.html` không nạp skin. Hồi quy: e2e `preview-projector-layout`, `schedule-rich`, `editor-shell` vẫn đạt; unit 150/151 — 1 test lỗi sẵn trên `main` (`rich-model.test.mjs` "y hệt schema.js gốc trên main": nó lấy `git show main:src/schema.js` làm bản gốc nhưng sau khi v3.2.0 merge thì `main` đã có `require('./editor/rich-model')`), không liên quan thay đổi này.
- **Bản demo thiết kế** (mock độc lập, chưa commit) nằm ở `docs/drafts/ui-styles/index.html`.

### Chuyển Cognito (AuthN) sang account AWS 966000660990

- **Email cấp tài khoản operator: tên người gửi đổi từ "Kenh Band" thành "Presentation For Church"** (`MAIL_FROM` trong `cloud/identity/wrangler.toml`; địa chỉ gửi `noreply@mail.worship-official.link` giữ nguyên vì đã xác thực với Resend). Tiêu đề thư vẫn là "Tài khoản Operator Kênh Band của bạn". Đã deploy `band-identity` Version `1d44267d-1027-4c52-9291-f1d2a23764f9`; không cần build app.
- **Việc làm**: chuyển toàn bộ User Pool đăng nhập của operator từ account AWS cũ `717090908088` sang account `966000660990` (cùng region `ap-southeast-2`). Account cũ không còn truy cập được từ máy dev (mọi khoá đã hết hạn) nên không xuất được dữ liệu từ pool cũ.
- **Tài nguyên mới (account 966000660990)**: User Pool `worship-band-users` = `ap-southeast-2_AaE3NUC4f` (đăng ký tự do TẮT — chỉ Worker tạo user qua `AdminCreateUser`; email là username; mật khẩu ≥ 8 ký tự có hoa/thường/số, đúng thông báo lỗi trong `cloud/identity/src/worker.js`; MFA tắt; khôi phục tài khoản chỉ qua admin; **bảo vệ chống xoá BẬT**; tag `Project=presentation-church`). App Client `band-identity-worker` = `5tealv7v8bos88jt2bi16ppjv7` (không secret; chỉ cho `USER_PASSWORD_AUTH`, `ADMIN_USER_PASSWORD_AUTH`, `REFRESH_TOKEN_AUTH`; `PreventUserExistenceErrors=ENABLED` nên đăng nhập sai không lộ email có tồn tại hay không).
- **Phân quyền (AuthZ) cho Worker**: IAM user mới `band-identity-worker`, policy inline `band-identity-pool-only` chỉ cho 6 action admin (`AdminCreateUser`, `AdminDeleteUser`, `AdminGetUser`, `AdminInitiateAuth`, `AdminRespondToAuthChallenge`, `AdminSetUserPassword`) và chỉ trên đúng ARN pool này. `AdminDeleteUser` được thêm so với plan cũ (`cloud/identity-plan.md` §1 chỉ ghi 5 action) vì Worker gọi nó khi xoá operator. `InitiateAuth` và `ChangePassword` là API công khai (dùng token người dùng), không cần quyền IAM. Access key mới chỉ nằm trong secret của Worker (`AWS_ACCESS_KEY_ID`/`AWS_SECRET_ACCESS_KEY`, ghi bằng `wrangler secret bulk`), không có trong repo hay log; key của account cũ đã bị ghi đè nên **không khôi phục ngược được**.
- **Mã đã đổi** (chỉ 2 chỗ hard-code): `cloud/identity/wrangler.toml` (`COGNITO_USER_POOL_ID`, `COGNITO_CLIENT_ID`) và `cloud/worker/src/cognito-verify.js` (`USER_POOL_ID`, `CLIENT_ID` — relay kiểm tra `iss`/`aud` của ID token theo hai giá trị này). App desktop và web KHÔNG chứa pool ID nên **không cần build bản mới**.
- **Đã deploy**: `band-identity` (Version `92aab94e-8ce1-41cb-952e-e5c51d89c8cc`) và `band-comm-relay` (Version `9b4cf065-a6de-4e6c-8ed6-108e2c04a65e`), xuất từ commit `HEAD` (không kèm phần `comm/setlist/*` đang sửa dở).
- **Hệ quả cần biết**: (1) mọi token/phiên đăng nhập cũ **mất hiệu lực** (`iss`/`aud` đổi) — operator phải đăng nhập lại, app desktop sẽ hiện hộp đăng nhập; (2) id `sub` của Cognito đổi — `room-relay.js` dùng `sub` làm id của tài khoản đăng nhập Cognito nên id đó đổi theo (quyền chủ phòng dựa vào **email** khớp `operatorEmail`, không dựa vào `sub`, nên phòng không bị ảnh hưởng); (3) pool mới **trống**: danh sách operator trong KV `IDENTITY_RL` (1 operator, 1 phòng, 1 member) vẫn nguyên nhưng tài khoản Cognito tương ứng phải được tạo lại (qua trang đăng ký operator của website, hoặc `admin-create-user` bằng AWS CLI) rồi dùng "Quên mật khẩu" để nhận mật khẩu tạm; (4) pool và IAM user cũ ở account `717090908088` không còn được dùng — việc dọn dẹp ở account đó do chủ dự án làm.
- **Kiểm thử thật trên production** (user thử, đã xoá sạch sau đó): `AdminCreateUser`/`AdminSetUserPassword`/`AdminInitiateAuth` bằng pool mới; bộ verify của relay (`createCognitoVerifier`) chấp nhận ID token thật từ pool mới và từ chối token bị sửa chữ ký ("Chữ ký không hợp lệ"); `POST /login` qua `identity.worship-official.link` → 200 với `iss` là pool mới, sai mật khẩu → 401; `POST /refresh` (cần cả `email` + `refreshToken`) → 200, refresh token rác → 401. Pool mới sau kiểm thử: 0 user.

## [3.2.0] - Trình soạn bài giàu định dạng: định dạng theo vùng chọn, nền vệt sơn/marker, hoạt ảnh, Undo/Redo, Preview = Projector

> Chỉ cần bản app mới (không cần deploy Worker). Điện thoại và `/setlist/` vẫn thấy chữ thuần. Toàn bộ unit + e2e của trình soạn: 163/163 đạt.

### Vệt sơn dùng hình mẫu thật + sửa test e2e treo ngẫu nhiên

- **Vệt sơn (Brush / Brush khô) dùng HÌNH THẬT** thay cho hình sinh ngẫu nhiên (người dùng góp ý "chưa đủ mềm mại, độ ngẫu nhiên chưa giống mẫu"): mới `src/editor/brush-shapes.js` (≈33 KB) chứa 5 vệt mềm + 4 vệt cọ khô trích từ bộ vector mẫu người dùng gửi (`133.ai`, `16577.eps`; bộ màu nước `11164.eps` là ảnh raster nên không dùng được). Mỗi hình chuẩn hoá sao cho hình chữ nhật lớn nhất ĐẶT GIỮA trọng tâm thân = hộp chữ → chữ luôn bị che kín và nằm giữa vệt; Cỡ ↔ / Đệm ↕ kéo giãn không đều như trước; ô "Hình" chọn lần lượt các mẫu. Bỏ bộ lọc nhiễu (feTurbulence/feDisplacementMap) cho brush. Nạp trong `index.html` và `live.html` trước `rich-render.js` (Preview = Projector). Hình thu nhỏ preset vẽ vệt thu nhỏ ở giữa để thấy cả sợi/đuôi.
- Công cụ dựng lại: `scripts/brush-shapes/extract.py` + `build_shapes.py` (Python, chỉ dùng khi phát triển).
- **⚠ Giấy phép:** bộ vector mẫu không kèm thông tin giấy phép (tên gói kiểu Vecteezy/Freepik — thường yêu cầu ghi nguồn hoặc giấy phép Pro khi dùng trong sản phẩm thương mại). Đã ghi nguồn vào `THIRD_PARTY_NOTICES.md` (mục "Hình vệt sơn"); giấy phép gốc VẪN CHƯA xác nhận — chủ dự án quyết định phát hành 3.2.0 trước, cần bổ sung/thay hình nếu giấy phép không cho phép.
- **Sửa test e2e treo ngẫu nhiên** (`test/_e2e-app.mjs`): cửa sổ test bị che/không có focus → Chromium ngừng vẽ, `Page.captureScreenshot`/rAF treo vô hạn (đã gây 1/6 lần `rich-editor.e2e` treo 200 s không có thông báo). Nay chạy Electron với `--disable-features=CalculateNativeWinOcclusion --disable-backgrounding-occluded-windows --disable-renderer-backgrounding --disable-background-timer-throttling`, bật `Emulation.setFocusEmulationEnabled` cho cả cửa sổ chính lẫn Live, và mọi lệnh CDP có thời hạn (mặc định 45 s, `E2E_CDP_TIMEOUT_MS`) → treo thành lỗi có tên lệnh.
- **Preview = Projector về BỐ CỤC** (người dùng báo xem trước 4 dòng nhưng màn chiếu rớt chữ "nguyên" xuống dòng 5): đo trên bài thật cho thấy Edit Song 56px / Live 59px. Nguyên nhân và cách sửa:
  - Hai thuật toán tự co khác nhau: cửa sổ chính có giới hạn số dòng nhưng ĐẾM bằng công thức `chiều cao ÷ (cỡ × 1.4)` (chữ có cỡ riêng to hơn làm dòng cao hơn → tưởng quá 5 dòng → co nhỏ hơn); live.html không có giới hạn này. Nay MỘT module dùng chung `src/editor/text-fit.js` (nạp ở cả hai cửa sổ), đếm số dòng THẬT từ hình học dòng (`Range.getClientRects`, bỏ qua hợp âm).
  - Khung chữ cửa sổ chính có `padding 1.2em/2em` (live.html không có) và thanh kéo ⠿ bị `ensureTextBoxStyleLayer` đổi sang `position: relative` → chiếm 20px trong khung, đẩy chữ thấp hơn màn chiếu. Bỏ padding, giữ thanh kéo `absolute`.
  - `.chord-line` ép `line-height: 1.2` (màn chiếu 1.4) → slide chữ thường ở Preview/màn giám sát có khoảng cách dòng và cỡ chữ khác. Nay kế thừa 1.4.
  - Lỗi có sẵn lộ ra nhờ test mới: bài **căn dưới + next verse bật** bị co về 10px ở CẢ hai cửa sổ (khung cách đáy 43px → đáy chữ luôn ở y=497 > vạch an toàn 488). Nay khung căn dưới đặt ngay trên thanh next verse (cách đáy 52px).
  - **Test mới `preview-projector-layout.e2e.mjs`**: 3 bài (gồm slide thật 4 font + cỡ riêng + 2 vệt sơn, dòng dài tự ngắt, 7 dòng, căn trên/giữa/dưới) × mọi slide × next verse bật/tắt — so cỡ chữ cuối, TỪNG dòng hiển thị, vị trí khung/chữ, viền và vị trí lớp nền (±0.6px) giữa Edit Song, Preview, màn giám sát và cửa sổ Live thật: 48/48 khớp. `text-fit.test.mjs` cho phần đếm dòng.
- **Sửa hoạt ảnh làm "mất chữ" trên màn chiếu** (người dùng báo chữ "h" trong "thu" biến mất): (1) hiệu ứng VÀO đặt Lặp/∞ làm từng ký tự chạy lại mờ→hiện liên tục, luôn có ký tự gần như trong suốt. Nay **chỉ hiệu ứng Nhấn được lặp**; vào/ra luôn 1 lần (`rich-model` đưa `repeat` về 1 khi đọc — bài đã lưu tự sửa; panel khoá ô Lặp/∞ ở giai đoạn Vào/Ra). (2) Typewriter dùng easing `steps(1, end)` thời lượng 1ms — sai số làm tròn ở khung cuối có lúc giữ ký tự ẩn hẳn; nay dùng khung hình bậc cứng (hai khung trùng vị trí). (3) Sửa `!unitAnim` sai khi chỉ số hoạt ảnh là 0.
- **Test mới `anim-visibility.e2e.mjs`**: chạy bộ render thật qua 106 tổ hợp (mọi kiểu vào/nhấn × lặp 1/3/∞ × chồng hai hoạt ảnh), tua thời gian xác định bằng `currentTime` (không phụ thuộc cửa sổ có vẽ khung hình), kiểm mọi ký tự hiện đủ và chữ không bị đổi. Bỏ bản sửa thì test bắt đúng lỗi.
- **Panel Background sắp xếp lại thành lưới 4 cột thẳng hàng** (nhãn nằm trên ô số): hàng kích thước `Đệm ↕ · Cỡ ↔ · Xoay · Dày % / Bo góc` (ô cuối chỉ hiện với Marker / Dải bo – Giấy xé), hàng vị trí `X · Y · Hình`. Trước đây "Dày %" rớt thành dòng lẻ và X/Y/Hình nằm rời.
- **Đệm cho phép số âm** (−40…80 px mỗi phía): nền thấp hơn dòng chữ; nền luôn cao tối thiểu 4px, dải marker co đều quanh tâm. Test e2e `seg-panel-controls` kiểm −10 → nền thấp hơn đúng 20px, kẹp −40, và bố cục lưới.
- **Sửa menu cỡ chữ trên thanh công cụ Edit Song không cuộn được** (chỉ thấy tới 36): CSS thiết kế lại hộp soạn đặt `overflow: hidden` đè lên `overflow-y: auto` của menu. Nay cuộn được tới 250 (test e2e `editor-shell` kiểm cuộn tới mục cuối và chọn được).
- **Test**: `rich-render.test.mjs` kiểm 9 hình (thân che TRỌN hộp chữ, giãn ngang đúng tỉ lệ, cọ khô có mảnh vụn, chọn hình theo hạt giống). Toàn bộ unit + 7 file e2e: 159/159 đạt.

### Trình soạn bài giàu định dạng, giai đoạn 5: hộp thoại More Colors + sửa luật nhãn của mô hình dữ liệu

- **Mới `src/editor/color-dialog.js` + `color-dialog.css`** — hộp thoại "More Colors…" ĐỘC LẬP với bảng thả xuống, dùng chung cho Text Color và Background Color: spectrum 2D (ngang = sắc, dọc = độ đậm) + thanh trượt dọc độ sáng; **Color model** RGB (mặc định, 0–255) hoặc HSL; ô **HEX** 6 chữ số có kiểm tra (gõ dở không báo lỗi, sai thì viền đỏ + thông báo, OK bị chặn); cả ba đồng bộ **hai chiều**; xem trước **New** (thời gian thực) và **Current** (giữ nguyên đến khi OK); **OK** áp màu và thêm vào Custom Colors (như Office), **Cancel / Esc / ×/ bấm nền mờ** bỏ mọi thay đổi chưa xác nhận; Enter = OK; Tab quay vòng trong hộp; mũi tên chỉnh spectrum/thanh sáng/ô số (Shift = bước 10). Mở hộp luôn giữ đúng màu hiện tại; màu xám/đen giữ lại sắc độ khi kéo thanh sáng.
- Nối vào `index.html`: nút "More Colors…" của bảng màu (trước đó bị khoá) gọi hộp thoại này cho cả chữ và nền.
- **Sửa lỗi giai đoạn 2:** `rich-model.splitSlides` dùng luật nhận nhãn CŨ (khớp tiền tố) trong khi app đã đổi sang luật mới (nhãn phải là cả dòng, hoặc "Nhãn: lời") → định dạng sẽ lệch slide ở bài có dòng như "Kết thúc…". Nay dùng đúng luật của `index.html`/`comm/setlist/slides.js` (có test đối chiếu với bản web).
- **`rich-model` bổ sung** (cho trình soạn): `remapItems` (dời dải khi sửa chữ: gõ ngay trước đầu/sau cuối dải thì chữ mới KHÔNG thuộc dải), `sliceItems`/`shiftItems`, `applyMarkPatch`/`toggleFlag`/`clearMarks`/`fmtSummary` (định dạng chính tắc, không chồng lấn), `stripChordsMapped` (bỏ [hợp âm] có ánh xạ vị trí cho màn chiếu), `composeSong`/`decomposeSong` (thẻ ↔ lời + rich, kể cả nhãn lệch luật), `sanitizeParts` (làm sạch ở nơi hiển thị); thêm trường nền `thick` (độ dày marker) và `shape` (biến thể hình).
- **Test**: `color-dialog.test.mjs` (3), `rich-ops.test.mjs` (11), `color-dialog.e2e.mjs` (app thật: HEX↔RGB↔HSL↔spectrum↔thanh sáng, giá trị sai, New/Current, OK/Cancel/Esc/Enter/Tab, dùng chung cho chữ và nền, Custom Colors). Unit 144/144; e2e 3 file đều đạt (chạy tuần tự `--test-concurrency=1`; chạy song song nhiều app Electron có thể treo).

### Trình soạn bài giàu định dạng, giai đoạn 4: bảng chọn màu kiểu Office dùng chung

- **Mới `src/editor/color-picker.js` + `color-picker.css`**: một bảng màu duy nhất cho **Text Color** và **Background Color**, thứ tự cố định **Automatic → Theme Colors → Standard Colors → Custom Colors → More Colors…**.
  - **Automatic**: `onPick(null)`; nơi gọi quyết định ý nghĩa (chữ = màu chữ mặc định của app; nền = bỏ nền). Được đánh dấu khi đang ở trạng thái mặc định.
  - **Theme Colors**: hàng 10 màu gốc + 5 hàng sắc độ theo cột (thuật toán lumMod/lumOff của Office, kiểm bằng số Office thật: Accent 1 Lighter 80% ≈ `#dae3f3`, Darker 25% ≈ `#2f5597`). Bộ 10 màu gốc cấu hình/lưu được qua `ColorPicker.setTheme()` (chưa có giao diện sửa).
  - **Standard Colors**: Red, Orange, Yellow, Light Green, Green, Cyan, Light Blue, Blue, Dark Blue, Purple.
  - **Custom Colors**: nằm NGAY DƯỚI Standard; nút **+** thêm màu đang chọn, **×** hoặc **Delete** để xoá, không trùng (không phân biệt hoa/thường, `#f0a` ≡ `#ff00aa`), tối đa 10 (đầy thì bỏ màu cũ nhất), lưu `localStorage['se.customColors.v1']` nên **sống qua khởi động lại app**; dữ liệu hỏng được bỏ qua.
  - **More Colors…**: có sẵn nhưng đang khoá (`onMore` chưa nối) — hộp thoại RGB/HEX riêng làm ở giai đoạn 5.
  - Bàn phím: Enter mở và focus vào trong; mũi tên di chuyển theo toạ độ thật; Esc đóng và trả focus; bấm ra ngoài / bấm lại nút để đóng. Bấm vào bảng không lấy focus nên vùng chữ đang tô chọn ở nơi khác được giữ nguyên.
- **`index.html` — hộp Edit Song**: nút **Text Color** (thay `<input type=color>` hệ thống) và nút **Background Color** mới dùng chung bảng màu. Hiện áp cho cả bài: màu chữ → `style.color` (Automatic = màu mặc định trong Cài đặt); nền → `style.boxStyle` (lớp riêng phía sau chữ; bật nền lần đầu đặt độ mờ 0.8; Automatic = `enabled:false`), nên **độ mờ nền không làm mờ chữ**. Vạch chỉ thị màu dưới hai nút luôn đồng bộ với kiểu chữ.
- **Test**: `test/color-picker.test.mjs` (8 ca thuần: chuyển màu hex/rgb/hsl/hsv khứ hồi 3000 màu, sắc độ Office, bảng theme, kho Custom, theme) và `test/color-picker.e2e.mjs` (app thật: thứ tự mục, chọn màu, Automatic, Custom thêm/trùng/xoá/Delete, bàn phím, nền và độ mờ, lưu bài, **khởi động lại app vẫn còn Custom Colors**). Unit 130/130; e2e 6/6.
- Lưu ý: đóng app quá sớm (< vài giây) sau khi thêm màu Custom có thể mất màu vừa thêm do Chromium ghi `localStorage` trễ; đóng app bình thường thì không mất.

### Trình soạn bài giàu định dạng, giai đoạn 3: vỏ giao diện hộp Edit Song

- **`index.html` — hộp Edit Song**:
  - Khung xem trước có thanh tiêu đề thật: "Preview", nhãn "Live Preview", chip nền và **nút xem trước toàn màn hình** (`seToggleFullscreen`; canvas ảo 960×540 co theo màn hình, Esc để thoát). Thay nhãn chữ "XEM TRƯỚC · 16:9" cũ (`::before`).
  - Chân hộp có **Help & Tips** (popover: tách slide, nhãn, hợp âm `[Am]`, mắt, tab Slides) thay dòng gợi ý cũ; nút Cancel/Apply/OK định vị theo id (`#se-btn-cancel|apply|ok`) thay vì `:nth-of-type`.
  - Mỗi thẻ ở tab Words có **biểu tượng mắt** mở panel **Text / Background / Animation** (mỗi lần mở một thẻ), kèm dòng **"Áp dụng cho"** = phần chữ đang tô chọn trong thẻ (vị trí ký tự tính trên chữ của thẻ đã bỏ nhãn — đúng hệ toạ độ của `rich-model`) hoặc "cả đoạn". Bấm mắt/tab không làm mất vùng tô chọn. Nội dung từng tab sẽ được thêm ở các bước sau; panel không nằm trong `.lyrics-slide-content` nên không lẫn vào lời khi lưu.
  - `seSerializeNodes`: chuỗi hoá ô sửa lời theo đúng thuật toán xuống dòng của `innerText` (`<br>`, div/li = 1 ngắt, p = 2, ngắt liên tiếp gộp lấy max và không bị nuốt bởi `<br>`) để quy đổi vùng chọn → vị trí ký tự mà không phụ thuộc layout. Test so khớp `innerText` trên 11 dạng DOM mà contenteditable tạo ra (bản đầu sai ở `<div><br></div>` và chữ theo sau thẻ khối — test bắt được).
  - Phím tắt toàn cục (mũi tên/Space/Esc điều khiển slide Live) **không chạy khi hộp Edit Song đang mở** (trước đây Esc sau khi bấm một nút trong hộp có thể xoá màn Live; nay còn có toàn màn hình xem trước nên càng cần). Tổ hợp phím có Ctrl vẫn chạy như cũ.
- **`test/editor-shell.e2e.mjs` (mới)**: app Electron thật — header/Help/mắt/panel/tab, phạm vi theo vùng chọn (tô "VUA" → ký tự 19–22), serializer khớp innerText, lời lưu y nguyên, tab Slides, toàn màn hình (phóng canvas), Esc không xoá Live, không lỗi JS.
- **`test/_e2e-app.mjs`**: cổng DevTools do HĐH cấp thay vì ngẫu nhiên trong 9400–9900 — Windows/Hyper-V đang reserve cả dải 9014–9900+ (`netsh interface ipv4 show excludedportrange protocol=tcp`) nên e2e cũ báo "Cannot start http server for devtools".
- Kiểm thử: unit 122/122; e2e `editor-shell` + `data-import-flow` 5/5. Chưa làm: Undo/Redo, nút màu nền, xoá định dạng (cần mô hình lịch sử/định dạng của các bước sau — không thêm nút chưa có chức năng).

### Trình soạn bài giàu định dạng, giai đoạn 6–10: định dạng theo vùng chọn, nền brush/marker, hoạt ảnh, Undo/Redo, Preview = Projector

- **Định dạng chữ theo vùng chọn (giai đoạn 6).** Tô chọn một đoạn chữ trong thẻ rồi dùng thanh công cụ (B/I/U, font, cỡ, màu chữ, màu nền) hoặc panel **Text**: chỉ phần đó đổi (ví dụ chỉ từ "VUA" màu vàng), phần còn lại giữ nguyên; không tô gì thì áp cho cả bài như trước. Panel Text có font, cỡ riêng, B/I/U, màu, **bóng chữ**, **viền chữ**, **Reset formatting**. Chip "Vùng chọn: …" ở thanh công cụ cho biết đang áp cho đâu. Định dạng được dời theo khi gõ/xoá chữ (kiểm bằng gõ tiếng Việt có dấu), theo khi tách thẻ (Enter đôi, dòng trống), nhân đôi, đổi thứ tự. **Undo/Redo** (nút ở chân hộp, Ctrl+Z / Ctrl+Y) cho toàn bộ trạng thái soạn: tiêu đề, kiểu chữ chung, các thẻ và định dạng. Lưu/mở lại/đổi slide giữ nguyên định dạng; bài cũ lưu lại không phát sinh trường `rich`.
- **Nền theo vùng chọn (giai đoạn 7).** Panel **Background**: 5 kiểu (Brush, Giấy xé, Dải bo tròn, Marker, Brush khô) + "Không nền"; màu (bảng màu Office dùng chung), độ mờ (chỉ nền, không làm mờ chữ), đệm, xoay, tỉ lệ, vị trí X/Y, bo góc, độ dày marker, biến thể hình, **thứ tự lớp** (Lên/Xuống), **nhiều lớp** trên cùng vùng ("Thêm lớp"), xoá/reset. Nút Background Color ở thanh công cụ với vùng chọn = thêm/đổi nền marker cho phần đó. Vệt sơn Brush dựng từ nhiều dải ngang như lông cọ (thân đặc, đầu trái xơ, đuôi phải kéo thành sợi mảnh, đứt quãng) + bộ lọc nhoè mép theo chiều ngang — giống vệt sơn thật; cùng hạt giống thì luôn ra cùng hình.
- **Hoạt ảnh (giai đoạn 8).** Panel **Animation**: Entrance (Fade, Slide Up/Down, Zoom, Typewriter, Word by Word, Character by Character), Emphasis (Pulse, Glow, Scale, Color Transition), Exit (Fade, Slide Out, Zoom Out); thời lượng, độ trễ, easing, hướng, stagger, lặp (hoặc ∞), màu; nhiều hoạt ảnh trên cùng vùng; nút "Xem thử" phát trong khung xem trước. Dùng Web Animations API (không thêm thư viện). Trên Live: hoạt ảnh vào/nhấn chạy khi slide hiện ra; hoạt ảnh **ra** chạy xong (tối đa 3 giây) mới đổi slide; gửi lại cùng nội dung hoặc đổi kiểu chữ thì không phát lại hoạt ảnh vào.
- **Đồng bộ Preview/Projector (giai đoạn 9).** `src/editor/rich-render.js` là bộ render duy nhất cho khung xem trước trong hộp soạn, hình thu nhỏ tab Slides, xem trước và màn giám sát của cửa sổ chính và `live.html`; test e2e mở cửa sổ Live THẬT và so từng đoạn chữ + kiểu giữa xem trước và màn chiếu (giống hệt), kiểm vị trí lớp nền, đổi slide, đổi cỡ chữ khi đang chiếu. Slide có định dạng không hiện [hợp âm] trên xem trước/Live (như màn chiếu) và định dạng được dời đúng vị trí sau khi bỏ hợp âm. Lịch trình (`.bcsch`) và mục lịch mang theo `rich` (chỉ giữ phần còn khớp lời, đã làm sạch). **Kinh Thánh** không áp dụng: không có biểu tượng mắt/panel, nút Background Color, Reset formatting; `rich` bị bỏ ở `migrateItem`.
- **Sửa lỗi người dùng báo — "chỉ chỉnh được 1 nền, cái thứ 2 không chỉnh được":** panel giữ nguyên lớp nền cũ làm "lớp đang chọn" khi tô chọn chỗ khác nên bấm kiểu nền chỉ sửa lớp cũ. Nay lớp chỉ tự được chọn khi trùng ĐÚNG phạm vi vùng chọn (hoặc do người dùng bấm chip), tô chọn lại bằng chuột/phím thì bỏ lựa chọn tay cũ; vùng chọn chỉ chồng một phần lên lớp khác sẽ TẠO LỚP MỚI thay vì sửa nhầm. Có test hồi quy (chỉnh độc lập hai lớp, chọn lại bằng chip, chồng một phần).
- **Sửa lỗi nội bộ:** quy ước mốc vị trí khi tạo thẻ từ dữ liệu đã lưu (nhãn bị tách) từng làm lệch định dạng của slide có nhãn khi mở lại — nay dùng nhãn/chữ đã tách sẵn. `seSerializeNodes` khớp `innerText` (đã nêu ở giai đoạn 3). Tách thẻ bằng Enter đôi không còn nuốt dấu xuống dòng của phần sau con trỏ (`innerText` của phần tử rời DOM mất xuống dòng).
- **Test:** `rich-ops.test.mjs` (11), `rich-render.test.mjs` (5: đường viền brush/marker/giấy, gom dòng, kế hoạch đoạn, keyframes), `rich-editor.e2e.mjs` (app thật + cửa sổ Live thật), `editor-shell.e2e.mjs`/`color-*.e2e.mjs` cập nhật. Unit 149/149; e2e 8/8 chạy tuần tự (`--test-concurrency=1`). Harness: `ev()` báo lỗi CDP kèm log app; lưu ý gói cả "tải bài + mở hộp" trong MỘT `evaluate` async có thể bị DevTools báo "Promise was collected" (lỗi cách gọi trong test) — tách thành hai lệnh. Cửa sổ không ở tiền cảnh bị hạ tần số khung hình nên sự kiện `fullscreenchange` bắn trễ: test chờ có giới hạn.
- **Lưu/Mở Schedule (`.bcsch`) mang theo định dạng giàu — đã kiểm bằng file thật (`test/schedule-rich.e2e.mjs`, hộp thoại Lưu/Mở giả lập trong `test/_e2e-app.mjs`):** mục trong Schedule giữ `rich` của bài; Ctrl+S ghi nguyên cả mục (không lọc trường) nên file chứa đủ marks/bgs/anims và lời vẫn là chuỗi thuần; chỉ đổi định dạng (không đổi lời) cũng đánh dấu Schedule "chưa lưu" (so sánh dấu vân tay tính cả `rich`); sửa bài ngay trong Schedule rồi Apply/OK cập nhật `rich` của mục và lưu lại có màu mới; mở lại file thì `rich` y hệt và hiển thị đúng (kể cả lớp nền). File `.bcsch` bị sửa/độc hại: lời đổi so với định dạng → bỏ định dạng của mục đó; màu/font/kiểu nền ngoài danh sách cho phép bị loại.
- **Rà soát giao diện một lượt (sau khi người dùng báo từng lỗi lẻ):**
  - **Ô tick không hiện dấu:** Tailwind đặt `appearance:none` cho mọi `input` và luật cũ của hộp soạn ép `input` nền trắng nên ô được chọn (Bóng chữ, Viền chữ, ∞) không có hình dù dữ liệu đã đổi. Nay ô tick tự vẽ (nền chàm + dấu tick, trạng thái lưng chừng, viền khi focus, bị khoá thì mờ) và **không dùng transition** để trạng thái hiện ngay.
  - **Vệt sơn lệch/không che hết chữ:** thân vệt chỉ phủ ~83% bề ngang nên không che cuối chữ, và bộ lọc nhoè mép (nhiễu premultiplied) làm CẢ vệt trôi lên/sang trái. Nay thân phủ trọn bề ngang `[0, w]` (chỉ phần đuôi kéo ra ngoài), bộ lọc ép alpha nhiễu = 1 để không còn thiên lệch; test **vẽ chính SVG ra canvas và đo vùng có mực** (phủ tới mép trái/phải, phủ chiều cao, tâm khối mực nằm giữa).
  - **Đệm = chiều cao, Cỡ = chiều ngang** (theo yêu cầu): nền không còn phóng đều mọi hướng; `scale` giãn bề ngang 50–300% so với bề ngang chữ (giữ tâm), `padding` thêm chiều cao mỗi phía; lề ngang cố định ~10px để đầu cọ không cắt vào chữ; marker dùng đệm để dày thêm.
  - **Panel mở ra tự cuộn thẻ vào vùng nhìn thấy** (nút cuối panel từng bị thanh "Thêm slide" che); hàng điều khiển nền gọn lại.
  - **`test/seg-panel-controls.e2e.mjs`:** duyệt MỌI ô của ba tab và kiểm cả hiển thị (ô tick có nền chàm + dấu tick, nút bật có màu, chip/kiểu nền đang chọn được tô); đủ mọi kiểu hoạt ảnh của 3 giai đoạn, các ô chỉ dùng cho một số kiểu (Stagger/Hướng/Màu) bị khoá đúng chỗ.
- **Giới hạn đã biết:** điện thoại và `/setlist/` chỉ thấy chữ thuần; màn giám sát của cửa sổ chính không chạy hoạt ảnh (hiện trạng thái cuối); lớp nền lớn hơn khung chữ bị cắt ở mép khung (`overflow:hidden` của khối chữ); bộ 10 màu Theme cấu hình được bằng `ColorPicker.setTheme()` nhưng chưa có giao diện sửa.

### Nền móng dữ liệu cho trình soạn bài giàu định dạng (giai đoạn 2; chưa có thay đổi giao diện)

- **Mới `src/editor/rich-model.js`** (chạy cả trong trình duyệt và Node): `splitSlides` (khớp cách `index.html` tách slide/nhãn), `hashText`, `sanitizeRich`, `makeSlideRich`, `buildRuns`. Mô hình theo khoảng: `marks` (định dạng chữ), `bgs` (nền brush/marker/...), `anims` (animation) cho từng slide; `lyrics` vẫn là chuỗi thuần.
- **`src/schema.js` `migrateItem`**: lọc `rich` bằng `sanitizeRich` (dữ liệu nhập vào là không tin cậy); Kinh Thánh luôn bỏ `rich`; bài không có `rich` không đổi hình dạng.
- **Test `test/rich-model.test.mjs` (14 ca)**: dữ liệu hợp lệ, chữ đổi chỉ làm mất slide liên quan, đầu vào độc hại (màu/font/preset chứa mã, số cực lớn, `__proto__`), giới hạn số lượng, không sửa đầu vào, ranh giới ký tự (NFD, emoji), `buildRuns`, Kinh Thánh, idempotent, và **so với `schema.js` gốc trên `main` trên 286 bài thật cho kết quả y hệt**. Toàn bộ unit test: 114/114.
- Chưa nối vào giao diện, `live.html` hay bộ render; các giai đoạn sau làm tiếp. Hộp Edit Song mới của v3.1.17 là nền cho giai đoạn giao diện tiếp theo.

## [3.1.17] - Hộp Edit Song mới (tab Slides, chọn nền, sửa lag, co chữ chừa chỗ next verse) + thành viên vào lại phòng không nhận tin cũ

> Gồm: (1) sửa lỗi relay/phone — **cần `wrangler deploy` ở `cloud/worker/`**; (2) giao diện + sửa lỗi hộp Edit Song và màn chiếu Live (cần bản app mới).

### Thành viên vào lại phòng sau buổi nhóm không còn nhận lại tin cũ

- **Triệu chứng**: người vào phòng SAU buổi nhóm (hoặc mở lại trang phone) bị đổ về hàng loạt tin trước đó mà họ chưa nhận được, hiện lần lượt từng toast như bị lặp.
- **Nguyên nhân**: `finalizeJoin` của phone bỏ qua `since` mà relay trả về lúc `/join` và giữ mốc `lastId/lastTs` CŨ lưu trong `localStorage` từ lần trước; vào lại phòng, phone gửi mốc cũ lên và relay phát lại mọi tin sau mốc đó. Kho tin (`ring`, tối đa 120 tin) không hết hạn theo thời gian nên tin của cả buổi nhóm vẫn nằm đó.
- **Sửa — relay** (`cloud/worker/src/room-relay.js`): khi kết nối chỉ bù tin trong **90 giây** gần nhất (`REPLAY_MAX_AGE_MS`, theo `ts`), bất kể mốc `since/sinceTs` nào → người vào/mở lại sau một khoảng dài không nhận gì cũ; vẫn bù tin gửi lúc rớt mạng thoáng qua. `sinceTs` giờ dùng được một mình, `sinceTs` âm/rác bị bỏ. Thành viên nhận thêm khung `hello {since, ts}` (mốc hiện tại) lúc kết nối. Cũng che chắn các trang phone cũ còn lưu mốc cũ trong bộ nhớ đệm — **có hiệu lực ngay sau khi deploy relay**, không cần người dùng cập nhật trang.
- **Sửa — phone** (`comm/mobile/app.js`): mốc chỉ sống trong bộ nhớ của phiên trang, không lưu qua lần mở lại (xoá mốc cũ do bản trước lưu); khởi tạo từ `since` của `/join` hoặc khung `hello`; reconnect gửi `since` + `sinceTs`. Mở/vào lại phòng → chỉ nhận tin MỚI từ lúc vào.
- **Giữ nguyên**: không mất tin khi rớt mạng ngắn trong lúc đang dùng; tin riêng `to:<clientId>` vẫn chỉ tới đúng người; operator không đổi.
- Kiểm thử: **trình duyệt thật** (`test/member-replay.e2e.mjs`, 12 mục: vào lần đầu, mở lại phiên đã lưu, vào lại bằng mật khẩu, tin mới tới đúng 1 lần, rớt mạng ngắn vẫn nhận, không lặp) — trước khi sửa 6/12 trượt, sau 12/12; `test/band-replay.test.mjs` +6 ca (giới hạn tuổi tin, `sinceTs` một mình, `hello`) — relay cũ trượt đúng 6 ca đó; 107 unit test; e2e `band-replay`, `phone-page`, `setlist-page`, `song-inbox` vẫn đạt. **Cần `wrangler deploy` ở `cloud/worker/`** (relay + trang `/m/`; app desktop không đổi).

### Thiết kế lại giao diện hộp "Edit Song" và các sửa lỗi kèm theo

- **Yêu cầu**: giao diện hộp sửa bài hát (kiểu Windows cổ điển: viền xám, nút phẳng, rất nhỏ) trông chưa bắt mắt; làm lại theo phong cách tối giản như các hộp khác của app, **không dùng gradient**, và gọn.
- **Thay đổi** (`index.html`, chỉ lớp trình bày — không đổi logic/ID): thanh tiêu đề nền trắng + viền mảnh (biểu tượng ô vuông nhạt, nút đóng trong suốt, cao 36px); dòng tên bài và thanh công cụ nhỏ gọn (nút 24px, hộp font 138px); **thẻ slide dạng card** (số thứ tự trong ô tròn góc, viền sáng + vòng focus khi đang gõ, màu viền trái theo loại đoạn Verse/Chorus/End nhờ `getLabelColor` — trước đây JS đặt màu nhưng không có độ rộng viền nên không hiện); tab Words dạng viên thuốc; nút "＋ Thêm slide" rộng có chữ; khung xem trước bo góc nổi khối; chân hộp: Cancel · Apply · **OK (nút chính màu accent)** + gợi ý "Enter 2 lần / Ctrl+Enter để tách slide"; nền sau hộp mờ nhẹ. Khung mặc định 820×~544 (trước 770×480).
- Bảng màu `--se-*` đồng bộ với token `--stg-*` của hộp Cài đặt (accent `#5048e5`). Hộp luôn nền sáng như trước (JS đặt vài màu inline giả định nền sáng).
- Sửa luôn: ô nhãn slide trước đây bị ép nền trắng (khối trắng lệch trong tiêu đề thẻ); vạch chỉ thị màu chữ màu trắng chìm vào nền sáng nên thêm viền.
- Tài liệu: `docs/ui-guidelines.md`, `CLAUDE.md`, `docs/architecture.md` — bỏ mô tả "giữ kiểu Windows cổ điển có chủ đích".
- Kiểm thử trên Electron thật (`#song-editor-modal`): mở hộp, gõ cập nhật xem trước, Enter đôi tách slide, thêm slide, màu nhãn, cỡ chữ (gõ tay + dropdown), căn lề, popover hình nền, kéo thả thanh tiêu đề, thứ tự nút, Cancel — đều đạt, không lỗi JS, không hộp thoại gốc, `songs.json` không đổi.
- **Sửa lỗi kéo khung chữ trong hộp xem trước bị "nhảy"**: khi kéo (hoặc đổi độ rộng) khung chữ, khung tự nhảy sang một vị trí cố định khác rồi mới căn chỉnh được. Nguyên nhân: mã kéo/đổi cỡ (`getEditorCanvasScale`, `getTextBoxPixelPos`, `beginTextBoxDrag`) tính theo hệ toạ độ 1920×1080, trong khi khung ảo thật là **960×540** (`scaleVirtualCanvas`, `positionTextBox`, `live.html`). Hệ quả: lần kéo đầu, khi khung đang canh giữa/trên/dưới chưa có toạ độ (`textBox.top = null`), vị trí khởi đầu bị suy ra thành `(1080 − cao)/2` thay vì `(540 − cao)/2` nên khung nhảy (đo được: canh giữa nhảy ~279, canh dưới ~496 đơn vị), và tỉ lệ chuột→khung sai gấp đôi (chuột đi 1px khung đi ~2px). Sửa: **đo vị trí hiển thị thật** của khung bằng `getBoundingClientRect` rồi đổi sang đơn vị ảo (không suy ra từ `editorStyle`), tỉ lệ lấy từ canvas thật, giới hạn biên theo 960×540. Toạ độ đã lưu của các bài cũ vẫn hợp lệ (vốn đã ở hệ 960×540). Kiểm thử trên Electron thật với 3 kiểu canh dọc (giữa/trên/dưới): nhích chuột 2px khung chỉ nhích ~4 đơn vị, kéo lần 2 đúng tỉ lệ, đổi độ rộng không nhảy.
- **Hoàn thiện tab "Slides"** (trước đây chỉ là nhãn tĩnh, bấm không làm gì): xem bài hát dưới dạng **lưới slide thu nhỏ** vẽ bằng chính đường dựng chữ của app (`applyStyleToElement` + khung ảo 960×540, bỏ [hợp âm] như màn Live) nên khớp bản xem trước/Live về font, cỡ, màu, viền chữ, tự co, nền ảnh. Bấm một hình = chọn + hiện ở khung xem trước lớn; **bấm đúp / Enter / nút ✎ = về tab Words và đặt con trỏ đúng slide đó**; nút **nhân đôi** và **xoá** (hỏi bằng hộp trong trang) hiện khi rê chuột (nút nhỏ 14px, biểu tượng 10px); **kéo thả để đổi thứ tự** (đánh lại số thứ tự); phím ←/→ chuyển slide, Delete xoá; nút "Thêm slide" dùng được ở cả hai tab. Đổi font/cỡ/màu/nền hoặc kéo khung chữ trong lúc ở tab Slides thì các hình vẽ lại. Hình thu nhỏ dựng theo lô để bài nhiều slide không làm đơ. Hộp luôn mở ở tab Words.
- **Quyết định thiết kế quan trọng**: khung Words KHÔNG được ẩn bằng `display:none` khi sang tab Slides — `innerText` của phần tử không render mất dấu xuống dòng nên Lưu từ tab Slides sẽ làm hỏng lời bài. Thay vào đó khung được thu về chiều cao 0 (vẫn render) kèm `inert`; có test xác nhận `getLyricsFromEditor()` giống hệt ở cả hai tab.
- **Viền thẻ slide đậm hơn**: viền thường `#b9bdd3`, rê chuột `#8f95b5`, đang gõ = viền chàm đặc + vòng sáng 4px.
- Kiểm thử trên Electron thật (`test`: tab Slides 18 mục — số hình = số slide, đúng font/màu bài, chọn/bấm đúp, sửa Words → Slides cập nhật, nhân đôi, kéo đổi chỗ, xoá, đổi cỡ chữ vẽ lại, thêm slide, lời bài không đổi giữa hai tab, đóng/mở lại): đạt; không hộp thoại gốc, không lỗi JS, `songs.json` không đổi.
- **Chọn nền ngay trên khung xem trước và ở tab Slides**: chip **"Nền"** (hình nhỏ + tên + nút bỏ) nằm ở góc khung xem trước và **cùng hàng với hai tab Words/Slides** khi ở tab Slides; bấm để mở bộ chọn ảnh/video nền (cùng bộ chọn với nút ảnh trên thanh công cụ), chọn là khung xem trước lớn **và mọi hình thu nhỏ đổi nền ngay**, nút ✕ để bỏ nền. Nền là của cả bài (`editorStyle.background`). Bộ chọn tự đặt đúng chỗ theo chip vừa bấm (không tràn khỏi cửa sổ, hết chỗ thì mở lên trên), chuyển chip khi đang mở thì dời chứ không đóng, bấm ra ngoài thì đóng. Nền **video** hiện khung hình đầu trong hình thu nhỏ (bài nhiều hơn 30 slide chỉ hiện nhãn VIDEO cho nhẹ). Thư viện trống: thông báo tiếng Việt "Chưa có ảnh/video nền — thêm bằng File → Import Media". Kiểm thử trên Electron thật (`bg_pick`: 19 mục) đạt; không lỗi JS, không hộp thoại gốc, `songs.json` không đổi.
- **Sửa lag khi gõ trong Edit Song (kết quả `/code-review` + đo thật)**. Đo trên slide dài (9 dòng, 80px, viền chữ dày), 40 phím liên tiếp: trước **38,4 ms/phím, 1.670 ms tới khi UI yên, 41 gói IPC đẩy sang cửa sổ Live**; sau **0,3 ms/phím, 60 ms, 0 gói**. Nguyên nhân và cách sửa:
  - `applyEditorStyle()` chạy trọn vẹn ở MỖI phím (dựng lại xem trước + Preview + màn giám sát + đẩy sang Live). Giờ gõ chữ chỉ cập nhật chữ xem trước, gom theo khung hình (`queueEditorPreview`, `requestAnimationFrame`); phần nền / chip nền / đồng bộ Preview-Live chỉ chạy khi nền hoặc kiểu chữ thật sự **thay đổi** (so chữ ký JSON).
  - `fitTextToBox` co chữ giảm từng 1px, mỗi bước ép reflow (tới ~70 lần/lần gọi) → **tìm nhị phân** cỡ chữ lớn nhất còn vừa (~7 lần).
  - **Sửa bài B làm đổi kiểu chữ của bài A đang chiếu**: kiểu chữ chưa lưu của bài đang sửa bị đẩy sang Preview/Live bất kể bài nào đang phát. Giờ chỉ đẩy khi bài đang sửa chính là mục ở Preview/Live (`editorTargetsItem`, cùng quy tắc khớp `scheduleId`/`id` với `saveSong`); mở hộp không đẩy gì.
  - **Cancel không khôi phục**: kiểu chữ đã đẩy ra Preview/Live nay được nạp lại từ bản đã lưu của Schedule khi đóng hộp.
  - **Video nền xem trước vẫn giải mã sau khi đóng hộp**: `closeSongEditor` nay giải phóng (`clearEditorBackgroundPreview`) và đặt lại chữ ký nền.
  - `saveSong` gọi `renderLibrary()` hai lần liên tiếp (dựng lại cả bảng thư viện + sắp xếp `localeCompare`) → bỏ lần thừa.
  - `setFontSize` nhận cả giá trị rỗng/không phải số/0/âm (lưu `"px"`, `"abcpx"`, `"-5px"`) → kiểm tra, khôi phục ô nhập, chặn trong 1–500.
- **Chữ trong khung xem trước bị co về 10px dù khung còn rất trống** (slide nhiều dòng): `fitTextToBox` của `index.html` có thêm giới hạn **tối đa 5 dòng** (4 nếu có hợp âm + "next verse") ngoài việc phải vừa khung. Khi nội dung đã có nhiều **dòng cứng** hơn giới hạn thì co chữ không bao giờ thoả → vòng lặp cứ giảm tới cỡ nhỏ nhất 10px. Màn chiếu thật (`live.html`) **không có** giới hạn này nên xem trước nhỏ hơn Live. Sửa: nới giới hạn bằng đúng số dòng cứng (chỉ còn ràng buộc "vừa khung" như Live). Đo: 6 dòng 54px, 9 dòng 36px (trước 10px); slide ≤ 5 dòng không đổi hành vi. Phần còn lại của giới hạn 5 dòng và `live.html` được xử lý ở mục "cách C" bên dưới.
- Kiểm thử trên Electron thật: bộ `perf` (đo trước/sau + #1, #5, #6, #10, giới hạn dòng) và 4 bộ hồi quy (chức năng hộp, kéo khung chữ, tab Slides, chọn nền) đạt; 100/100 unit test; không lỗi JS, `songs.json` không đổi.
- **Next verse bật: chữ không còn đè lên thanh next verse (co chữ "cách C")**. `fitTextToBox` (xem trước/Preview/màn giám sát) và `live.html` so chiều cao đoạn văn với CẢ khung (454px, gồm phần đệm) trong khi khung `overflow: visible` → khoảng nửa số slide có dòng cuối tràn xuống y≈510–530, đè thanh next verse (từ y≈491). Giờ khi next verse **bật** và khung **tự canh** (chưa kéo tay), đáy khối chữ ≤ `NEXT_VERSE_SAFE_BOTTOM` = 488 (đo bằng hình học layout nên không phụ thuộc tỉ lệ thu phóng). Next verse **tắt** hoặc khung kéo tay: giữ nguyên hành vi cũ. Live nhận cờ mới **`reserveNextVerse`** trong gói nội dung (slide cuối có `nextVerse` rỗng nên không thể suy ra "bật"); bật/tắt khi đang chiếu thì chữ đang hiện co/lớn lại ngay. **Đo trên toàn thư viện (292 bài, 1.619 slide)**: tắt next verse → 1.618/1.619 slide **không đổi** (slide duy nhất đổi là ca nhãn bên dưới); bật → 926 slide (57%) nhỏ đi, **trung vị 8,8% (tức ~80px→73px)**, trung bình 7,2% trong số slide đổi (4,1% tính cả thư viện), tối đa 27,5%, **không slide nào tụt ≤ 12px**; đáy chữ chạm thanh next verse: 925 → **0**. Slide ngắn không bị ảnh hưởng. Muốn giảm ít hơn: tăng `NEXT_VERSE_SAFE_BOTTOM` (cả `index.html` và `live.html`).
- **Sửa nhận nhãn slide (#8)**: trước đây dòng đầu chỉ cần BẮT ĐẦU bằng Verse/Chorus/Bridge/Pre-Chorus/Tag/End/Đoạn/Điệp khúc/Kết là cả dòng bị coi là nhãn và **không được chiếu** (ví dụ "Kết thúc…", "Endless…", "Đoạn đường…"). Nay (`splitSlideLabel` trong `index.html`, cùng quy tắc ở `comm/setlist/slides.js`) chỉ coi là nhãn khi CẢ DÒNG là nhãn (`Verse 1`, `Điệp khúc`, `Chorus x2`, `Verse 1 (nhẹ)`, `Kết`…) hoặc `Nhãn: lời` (tách nhãn, **giữ lời**). Trình soạn thảo dùng cùng quy tắc. Trên thư viện thật: cả 16 nhãn cũ vẫn là nhãn; ca "Chorus: Ha-lê-lu-gia, ngợi Đấng…" trước đây mất dòng lời khi chiếu, nay chiếu đủ. Kinh Thánh không đi qua hàm này khi chiếu nên không bị ảnh hưởng.
- **Sửa Enter đôi chậm làm trình soạn thảo lệch màn chiếu (#9)**: Enter đôi chỉ tách thẻ ngay khi nhấn nhanh (<400ms); nhấn chậm hơn thì thẻ có dòng trống bên trong → trình soạn thảo hiện N thẻ trong khi Preview/Live (tách theo dòng trống) có N+1 slide và tab Slides đếm sai cho tới khi mở lại bài. Nay thẻ có dòng trống bên trong tự **tách thành các thẻ** khi rời thẻ, khi sang tab Slides và trước khi lưu (`splitBlankLinesInBlock`, `normalizeEditorBlocks`). Enter đôi nhanh/Ctrl+Enter giữ nguyên; Enter ở cuối thẻ không tạo thẻ thừa.
- Kiểm thử trên Electron thật: so cỡ chữ 1.619 slide trước/sau (tắt/bật next verse), cửa sổ **Live thật** (cờ, slide cuối, bật/tắt khi đang chiếu, khung kéo tay), tách thẻ + nhãn (10 mục), lưu sau Enter đôi chậm (đã sao lưu/khôi phục dữ liệu dev), 101 unit test, các bộ hồi quy cũ — đạt.
- **Video nền hiển thị TĨNH ở xem trước**: trong Edit Song và ở khung Preview, nền video không còn tự chạy/lặp mà chỉ hiện một khung hình (giây ~0,5): đỡ CPU/GPU khi soạn và đỡ rối mắt. Dùng chung `setStaticVideoFrame` (bỏ `autoplay loop` khỏi `#preview-bg-video` và `#editor-bg-video`; hình thu nhỏ ở tab Slides vốn đã tĩnh). **Màn giám sát "mirror Live" và cửa sổ Live thật vẫn phát video bình thường.** Kiểm thử bằng video webm thật tự tạo trong trang: trước khi sửa Edit/Preview `paused:false, autoplay, loop` và thời gian phát tiến; sau khi sửa `paused:true`, thời gian đứng yên, màn giám sát vẫn chạy.

## [3.1.16] - Bỏ hộp thoại gốc (alert/confirm/prompt) khỏi giao diện: sửa "không gõ được sau khi xác nhận / nạp list"

- **Triệu chứng báo cáo (bản 3.1.15)**: bấm "Đăng xuất / đổi tài khoản" rồi xác nhận thì hộp đăng nhập **không nhận phím bàn phím**; sau khi **nạp list** cũng không sửa được bài (mất focus).
- **Nguyên nhân**: `confirm()`/`alert()`/`prompt()` gốc của Electron chặn luồng giao diện và trên Windows trả lại cửa sổ mà **trang không còn focus bàn phím** (chuột vẫn trúng ô nhưng không gõ được). Các cơ chế "tự chữa focus" ở 3.1.13/3.1.14 chỉ chữa sau khi lỗi đã xảy ra và không đảm bảo; nút đăng xuất ở 3.1.15 và luồng nạp setlist đều dùng `confirm()` gốc nên đúng là đường dẫn tới lỗi này.
- **Sửa** (`index.html`): thay bằng hộp thoại **trong trang** (DOM thường — không chặn, không đụng focus hệ điều hành, đóng xong trả focus về phần tử đang dùng): `askConfirm()`, `askPrompt()`, và `alert()` giờ là hộp thông báo không chặn. Hộp xoá/nguy hiểm mặc định focus vào "Hủy" (lỡ Enter không xoá nhầm); Escape = Hủy; Enter trong ô nhập = OK. Đã chuyển TẤT CẢ 15 điểm gọi: đăng xuất operator, **nạp setlist** (xác nhận thay thế + hỏi khi không lấy được bài web), xoá/chặn/ngắt kết nối thành viên, xoá ảnh hợp âm (1/nhiều/tất cả), tạo mật khẩu phòng, xoá tin Kênh Band, xoá bài/template/bản dịch Kinh Thánh, đổi tên bản dịch, thay thế hàng loạt, đóng Style manager. (Hộp "Lưu Schedule?" vốn đã ở trong trang từ 3.1.12.)
- **Còn lại hộp thoại hệ điều hành**: chọn/lưu file (mở/lưu `.bcsch`, nhập/xuất) và hỏi lưu lúc thoát app — đã gắn cửa sổ cha và có cơ chế trả focus (`ensurePageFocus`).
- Kiểm thử trên Electron thật: 0 hộp thoại gốc trong cả kịch bản; đăng xuất → hộp đăng nhập mở → gõ được; `alert` trả về ngay (4ms); Escape/Enter/Hủy đúng. **Chưa kiểm được bằng phím thật của hệ điều hành** (Windows không cho tiến trình nền chiếm foreground) — cần xác nhận trên máy gặp lỗi.

## [3.1.15] - Nút "Đăng xuất" cho tài khoản operator + gợi ý rõ khi relay từ chối ("Sai admin secret")
- **Triệu chứng báo cáo**: sidebar Kênh Band hiện "Kênh KHÔNG khởi chạy được — Sai admin secret" và **không có chỗ nào để đăng xuất** để đăng nhập lại bằng tài khoản khác. Backend đăng xuất (`band-operator-auth-logout`, `preload.js` `bandComm.operatorAuth.logout`) đã có từ trước nhưng giao diện không có nút nào gọi nó.
- **Ý nghĩa lỗi (AuthZ)**: `POST /admin/config` chỉ được relay chấp nhận khi (1) khóa quản trị (`X-Admin-Secret`) khớp khóa đã ghim cho phòng, hoặc (2) Cognito ID token hợp lệ có email trùng `operatorEmail` của phòng (`room-relay.js` `handleAdminConfig`, `bearerIsRoomOwner`). Máy mới/cài lại/đổi tài khoản Windows có khóa khác và đăng nhập nhầm email (hoặc token hết hạn, hoặc bản ghi phòng thiếu `operatorEmail`) thì bị `403 Sai admin secret` (mật khẩu phòng cố ý KHÔNG còn được tính, B-19).
- **Sửa**: `index.html` — hộp lỗi Kênh Band có thêm dòng **"Đang đăng nhập bằng: <email>"** và nút **"Đăng xuất / đổi tài khoản"**; khung "Kết nối" cũng có nút **Đăng xuất**. Bấm (có hỏi xác nhận) → xoá phiên, dừng Kênh Band, mở lại hộp đăng nhập. `main.js` `bandStartupHint` — lỗi "admin secret" giờ có gợi ý tiếng Việt giải thích và chỉ cách xử lý thay vì câu chung chung.
- Kiểm thử thật trên app dev (relay giả không tới được, đã sao lưu và khôi phục file phiên): hộp lỗi hiện, có email + nút, đăng xuất xoá phiên (`loggedIn=false`), hộp lỗi ẩn, hộp đăng nhập hiện, không lỗi JS.

## [3.1.14] - Sửa tận gốc "popup Edit mở được nhưng bấm vào ô không có con trỏ"

- **Nguyên nhân cơ chế tự chữa ở v3.1.13 không ăn**: trong trạng thái lỗi, cửa sổ được chọn và `webContents.isFocused()` vẫn báo **`true`**, chỉ có trong trang `document.hasFocus()` là **`false`**. `win.on('focus')` của v3.1.13 chỉ chữa khi `isFocused()` = `false` → không làm gì; còn `win.focus()` + `webContents.focus()` (IPC `refocus-page`, sau hộp Lưu/Mở) là no-op vì phía trình duyệt tưởng trang đã có focus. Đã tái hiện trạng thái này trên app thật và xác nhận cả hai cách cũ đều không chữa được.
- **Sửa** (`main.js`): hàm mới `ensurePageFocus()` **hỏi thẳng trang** (`document.hasFocus()`) sau mỗi bước và leo thang tới khi trang thật sự có focus: (1) `focus()`, (2) `blurWebView()` + `focusOnWebView()` ép chuyển trạng thái, (3) `blur()` + `focus()` cả cửa sổ — chỉ dùng khi người dùng vừa bấm vào trang hoặc vừa đóng hộp thoại (cửa sổ có thể chớp), kèm bước kéo cửa sổ lên lại nếu Windows từ chối. Chỉ chạy khi cửa sổ chính đang được chọn (không giành focus khi người dùng đã sang app khác), chống chạy chồng. Dùng cho `win.on('focus')`, IPC `refocus-page` (trả kèm mức đã chữa + số liệu lũy kế) và `refocusMainWindow()`. Thử trên app thật: chữa được ở mức 2 qua cả ba đường (bấm chuột, cửa sổ nhận focus, sau hộp thoại).
- **Cửa sổ Live không còn giành focus** (`main.js`): Live chỉ để chiếu (không xử lý phím nào) nhưng là cửa sổ nhận focus được, luôn nằm trên cùng; khi đồng bộ màn hình (máy chiếu bật/tắt, cắm lại HDMI, đổi DPI) `show()`/`setFullScreen()`/`moveTop()` có thể chuyển focus sang nó trong khi cửa sổ điều khiển trông vẫn bình thường — có thể là lý do lỗi chỉ xảy ra "lâu lâu". Nay hiện Live bằng `showInactive()` khi cửa sổ chính đang hiện, và nếu Live lỡ nhận focus **ngay sau khi cửa sổ chính mất focus** thì trả về cửa sổ chính (Live lấy focus từ app khác thì không kéo cửa sổ chính lên).
- **Đặt con trỏ đúng chỗ bấm** (`index.html`): sau khi tự chữa lúc bấm chuột, khối lời đặt con trỏ tại điểm vừa bấm (`caretRangeFromPoint`) thay vì về đầu khối; ô nhập thường vẫn được focus như trước.
- **Chẩn đoán**: báo cáo Ctrl+Alt+D thêm "lần cuối: chữa được ở mức N / CHƯA chữa được" và lũy kế của main; log main ghi `[Focus] …`. `docs/debugging-playbook.md` có mục mới cho lỗi này.
- Chưa thử trên Windows (môi trường kiểm thử là Linux); cần xác nhận trên máy từng bị lỗi.


## [3.1.13] - Giảm tải KV (hạn mức Cloudflare) + nền tuỳ chọn trong setlist + tự chữa mất focus bàn phím + tab "Đã gửi"

### Giảm tải Workers KV (email Cloudflare "đã dùng 50% hạn mức")
- **Nguyên nhân**: app operator poll hộp thư setlist `GET /setlist` **mỗi 60 giây** (`CLOUD_POLL_MS`), mỗi lượt = 1 `list` KV; hạn mức free chỉ ~1.000 lượt `list`/ngày chung cho mọi nhà thờ, mà 1 máy mở cả ngày = 1.440 lượt. Hộp thư KV chỉ có tin khi lúc gửi máy operator **offline** (online thì setlist đi thẳng qua WebSocket).
- **Client** (`src/band-comm/relay-client.js`): bỏ `setInterval` 60s; hỏi hộp thư **mỗi khi WebSocket mở** (lần đầu và mỗi lần kết nối lại — vét tin gửi lúc offline) + vòng an toàn thưa (`cloudPollOnlineMs` 15 phút khi đang kết nối — vét trường hợp socket chết ngầm; `cloudPollOfflineMs` 5 phút khi mất kết nối) + khoảng cách tối thiểu `cloudPollMinGapMs` 2 phút giữa 2 lượt hỏi (mạng chập chờn không đốt KV). ~1.440 → ~100 lượt/ngày/máy.
- **Worker** (`cloud/worker/src/worker.js`) — có tác dụng ngay cả với các bản app cũ chưa cập nhật (vẫn poll 60s): `GET /setlist` ghi nhớ "hộp thư trống" bằng marker KV `emp:<room>` và trả `{setlists:[]}` mà **không `list`** (chỉ 2 lượt `get`, hạn mức đọc 100.000/ngày). Marker chỉ được tin khi hộp thư trống đã được xác nhận SAU lần ghi hộp thư gần nhất (`slpost:<room>`, ghi trong `POST /setlist`) cộng 70 giây chờ KV đồng bộ giữa các điểm biên → không bao giờ che setlist mới, kể cả khi `list` ngay sau `put` chưa thấy tin. Marker TTL 6 giờ, dọn cùng phòng khi xoá phòng (`room-relay.js`).
- Test: `test/cloud-poll.test.mjs` (WebSocket giả: 1 lượt lúc start, không hỏi liên tục, hỏi lại khi reconnect, chống dồn), `test/mailbox-empty.test.mjs` (50 lần poll = 1 list; tin mới thấy ngay; kịch bản race KV; marker có hiệu lực lại sau 70s). Cần `wrangler deploy` ở `cloud/worker/` (phần Worker) + build app mới (phần client).
- Các điểm KV còn lại: `POST /setlist` (hộp thư dự phòng) vẫn tốn 1 `list` + 3 `put` mỗi lần gửi (hiếm); đồng bộ thư viện 2 `put`/lần thay đổi (đã gom 3 giây).


### Nền tuỳ chọn trong setlist (không bắt buộc)
- **Trang `/setlist/`**: ô **"Nền cho cả list"** và nút **🖼 từng bài** (hộp chọn nền dùng ảnh thư viện máy chiếu đã đồng bộ; "Mặc định" = bỏ chọn). Nhãn `🖼 tên-ảnh` hiện cạnh bài; nút 👁 xem trước slide với đúng nền đã chọn. Không chọn gì thì hành vi y như cũ (bài giữ nền vốn có). Ô nền ẩn nếu máy chiếu chưa đồng bộ ảnh nền nào.
- **Giao thức**: `setlist.bg` (nền chung) và `setlist.items[].bg` (nền riêng) = **tên file ảnh** trong thư viện media của máy chiếu (không phải đường dẫn). Relay (`room-relay.js`) và hộp thư KV (`worker.js`) làm sạch bằng `cleanBgName` (bỏ ký tự điều khiển và `< > / \ : * ? " |`, ≤200 ký tự); lịch sử "Đã gửi" lưu + gửi lại đủ cả hai, "Mở để sửa" khôi phục. `relay-client.js` `ingestSetlist` trước đây chép đúng 5 trường nên sẽ làm rơi `bg` chung — đã giữ lại.
- **Desktop** (`loadSetlistIntoSchedule`, `index.html`): khi nạp, mỗi bài lấy nền riêng, không có/không tìm thấy trên máy này thì rơi về nền chung (khớp tên không phân biệt hoa thường; chỉ **ảnh**, bỏ qua video) và gán vào `item.background` như khi kéo ảnh vào mục Schedule. Feed báo "N bài có nền theo setlist" và "M bài chọn nền không có trên máy này".
- Test: `test/setlist-bg.test.mjs` (làm sạch, phát envelope, lịch sử), `test/setlist-page.e2e.mjs` (+13 ca UI thật: chọn nền chung/riêng, operator nhận đúng, tab Đã gửi, mở để sửa). Cần `wrangler deploy` ở `cloud/worker/` (relay + trang `/setlist/`).

### Tự chữa mất focus bàn phím ("sửa bài không đặt được con trỏ" còn thỉnh thoảng sau v3.1.12)
- **Dấu vết thu được** từ báo cáo Ctrl+Alt+D trên máy lỗi: `visibilityState=visible` (không còn là lỗi che khuất), chuột trúng đúng ô, không lỗi JS, nhưng **`document.hasFocus()=false`** — cửa sổ vẫn vẽ bình thường nhưng trang không có focus bàn phím. Đây là lỗi Electron/Windows quen thuộc sau hộp thoại native (`alert/confirm/prompt` gốc, `dialog.*`). `index.html` có ~65 `alert()`, 14 `confirm()`, 1 `prompt()` nên vá từng chỗ là không đủ.
- **Sửa ở tầng chung**: (1) `main.js`: cửa sổ nhận lại focus thì đẩy focus vào trang (`win.on('focus')` → `webContents.focus()`); (2) `index.html`: bọc `window.alert/confirm/prompt` để trả focus ngay sau khi đóng; (3) `index.html`: nếu người dùng **bấm chuột mà trang không có focus** thì xin main trả focus (IPC mới `refocus-page` ↔ `electronAPI.refocusPage()`, `main.js` + `preload.js` đổi cùng lúc) rồi đặt lại focus vào đúng ô vừa bấm. Báo cáo chẩn đoán có thêm "số lần tự chữa focus" để biết cơ chế có chạy không.

### Trang `/setlist/`: tab "Đã gửi" (lưu + gửi lại setlist của phòng)

- **Tab mới "Đã gửi"** (`comm/setlist/`), nằm giữa "Soạn setlist" và "Bài mới": liệt kê mọi setlist thành viên trong phòng đã gửi (tên, người gửi, giờ gửi, số lần gửi, danh sách bài; bài không còn trong thư viện bị đánh dấu). Mỗi bản có **Gửi lại** (hỏi xác nhận, đẩy lại cho người vận hành qua cùng đường gửi — relay trực tiếp, máy chiếu tắt thì hộp thư cloud), **Mở để sửa** (đưa vào tab Soạn setlist, hỏi trước khi thay nháp đang có) và **Xoá** (chỉ người đã gửi). Huy hiệu trên tab = số setlist đã lưu.
- **Relay** (`cloud/worker/src/room-relay.js`, cần `wrangler deploy`): Durable Object lưu `slHistory` (≤50 bản/phòng, giữ 90 ngày); `POST /setlist` có token tự ghi lịch sử và nhận `resendOf` — gửi lại dùng **id mới** (desktop khử trùng setlist theo `id`, gửi lại cùng id sẽ bị bỏ qua) nhưng cập nhật bản cũ (`sendCount`, `lastSentAt`) thay vì nhân đôi. Endpoint mới: `GET /setlists/history`, `POST /setlists/history/delete` (cùng token thành viên). Xoá phòng cũng dọn lịch sử. Lời bài web không bao giờ được lưu trong lịch sử.
- Tách `deliverSetlist()` trong `setlist.js` dùng chung cho Gửi setlist và Gửi lại; lỗi validate 4xx từ relay giờ báo thẳng thay vì rơi sang hộp thư.
- Test: `test/setlist-history.test.mjs` (6 ca: auth, lưu/riêng tư, setlist rỗng, gửi lại không nhân đôi, quyền xoá, giới hạn 50 + bền qua evict). Docs: `docs/data-contracts.md`.

## [3.1.12] - Gia cố "không sửa được sau khi mở file" + chế độ chẩn đoán + chống ngừng vẽ khi bị che

- **Triệu chứng báo cáo**: mở file `.bcsch` bằng double-click rồi Edit Song (chuột phải bài trong Schedule) thì **không đặt được con trỏ vào ô**; trên máy phát triển sửa được, trên máy khác thì không. Không tái hiện được ở phía mã: đã thử bản dev và bản đóng gói (mở bằng tham số như file association, mở lần 2 khi app đang chạy, khởi động lại), đường dẫn cài có dấu tiếng Việt + khoảng trắng, bản Portable (giải nén vào thư mục tạm), 5 loại mục (bài + nền, Kinh Thánh, chỉ media, lời rỗng không id, bài thường), gõ phím THẬT của hệ điều hành sau alert/confirm/hộp Lưu/Mở — tất cả đều gõ và lưu được, không có IPC nào bị `[security]` từ chối. Kết luận: lỗi phụ thuộc máy (cảm ứng, DPI, GPU, bộ gõ, lớp phủ…) nên cần thu thập dữ liệu ngay trên máy lỗi.
- **Chế độ chẩn đoán `Ctrl+Alt+D`** (`index.html`): hộp báo cáo (chỉ đọc, không gửi đi đâu) gồm phiên bản, UA/Windows, màn hình + DPR, cảm ứng, focus bàn phím, phần tử đang focus, Tailwind/phông nạp chưa, thư mục dữ liệu, Schedule + trạng thái chưa lưu, và khi Edit Song đang mở thì **ô Tên bài / khối Lời / nút Apply có nhận chuột không (nếu bị che: bị che bởi phần tử nào)**, liệt kê mọi **lớp phủ toàn màn hình** đang chặn chuột, cùng 40 lỗi JS gần nhất (`error`/`unhandledrejection`/`console.error`). Số liệu được đo TRƯỚC khi hiện hộp để không bị chính hộp báo cáo làm sai. Nút Sao chép + Esc để đóng.
- **Nguyên nhân khả dĩ nhất đã tái hiện được — Chromium "ngừng vẽ khi cửa sổ bị che"** (`main.js`): trên bản 3.1.11 đóng gói, khi cửa sổ app bị cửa sổ khác phủ lên, trang chuyển sang `document.visibilityState === 'hidden'` và **mọi thao tác chuột không được phản hồi** (click vào ô Tên bài/khối Lời treo — đo bằng puppeteer). Một số máy (máy ảo, điều khiển từ xa, nhiều màn hình, driver đồ họa) đoán sai là "bị che" ngay cả khi cửa sổ đang hiển thị, ra đúng triệu chứng "Edit Song mở được nhưng không đặt được con trỏ vào ô" chỉ ở máy đó. Luồng "Nạp setlist → Lưu → double-click mở lại → sửa" tự nó chạy 13/13 trên bản đóng gói (5 mục: bài thư viện, bài web có `origin`, mục không có trong thư viện lời rỗng) nên không phải lỗi dữ liệu file. Sửa: `app.commandLine.appendSwitch('disable-features','CalculateNativeWinOcclusion')`, `disable-renderer-backgrounding`, `disable-backgrounding-occluded-windows` (trước `ready`) và `webPreferences.backgroundThrottling:false` cho cả cửa sổ chính lẫn cửa sổ Live (màn hình Live chạy video/slide nên không được ngừng vẽ). Đã kiểm chứng: cùng điều kiện bị che, code mới giữ `visible` và click được, bản cũ `hidden` và treo. Báo cáo `Ctrl+Alt+D` có thêm dòng `visibilityState` để xác nhận trên máy lỗi.
- **Gia cố focus**: `main.js` `refocusMainWindow()` trả focus cho cả TRANG (`webContents.focus()`, không chỉ cửa sổ) sau hộp Lưu/Mở và sau khi nhận file Schedule từ lần mở thứ hai; `index.html` focus lại trang sau khi nạp file Schedule; hộp "Lưu Schedule hiện tại?" không còn kẹt nếu `saveSchedule()` gặp lỗi bất ngờ.

## [3.1.11] - Trang `/setlist/` riêng + tạo bài hát mới từ web (duyệt khi nạp setlist) + xem trước slide + sắp xếp ảnh hợp âm

### Trang web mới `comm/setlist/` (phục vụ ở `channel.worship-official.link/setlist/`)
- **Tách trang soạn setlist** khỏi chuỗi HTML nhúng trong `worker.js` (`COMPOSER_HTML`, đã xoá) thành trang riêng `comm/setlist/` (`index.html`, `setlist.js`, `setlist.css`, `slides.js`, font CMG Sans). Worker: `[assets] directory` đổi thành `comm/` (`/m/*` → `/mobile/*`, `/setlist/*` → `/setlist/*`); `/composer` cũ redirect 302 sang `/setlist/`; `GET /setlist` không có `roomId` redirect sang trang (có `roomId` vẫn là API hộp thư của desktop). Link ở sidebar/Settings/portal đổi sang `/setlist/?room=<mã phòng>` — **sửa luôn lỗi link sidebar dùng `cloudRoomId` (UUID) khiến mở ra thư viện rỗng**.
- **Bảo mật**: trang yêu cầu đăng nhập ID phòng + mật khẩu phòng (token như phone); mở bằng link `?room=` luôn đòi mật khẩu. Soạn setlist gửi qua đường có token của relay (fallback hộp thư KV khi máy chiếu tắt), không còn `POST /setlist` ẩn danh từ trang.
- **Tạo bài hát mới**: dán/gõ lời, **Enter đôi (một hoặc nhiều dòng trống) = ngắt slide**, hiện ngay danh sách slide + nhãn, giới hạn 6000 ký tự, nút "Tạo & gửi duyệt" (idempotent theo `webId`, gửi lại không trùng), mục "Bài của tôi" theo dõi *Chờ duyệt / Đã nạp / Bị từ chối (lý do)*.
- **Xem trước slide**: khung 16:9 mô phỏng `live.html` (canvas 960×540, hộp chữ 864×454, viền chữ, tự giảm cỡ chữ cho vừa), dùng style của bài; chọn **nền từ thư viện desktop** (chỉ ảnh), bài có nền riêng thì chọn sẵn.

### Relay / Worker (`cloud/worker/`) — cần `wrangler deploy`, và tạo bucket R2 `band-comm-backgrounds` trước (`npx wrangler r2 bucket create band-comm-backgrounds`)
- **Bài mới từ web — lưu ngay, duyệt khi nạp setlist** (Durable Object `songInbox`): `POST /song-submit` lưu bài ngay vào danh sách chung (`GET /songs/web`, cả phòng thấy + thêm vào setlist được), `GET /songs/mine`, `GET /admin/songs/pending`, `POST /admin/songs/resolve`. Setlist mang `webId` của bài web (KHÔNG mang lời — desktop lấy lời từ relay). Hạn mức 10 bài/giờ/thành viên, 50 bài chờ/phòng; bài chờ quá 30 ngày tự dọn; bản đã xử lý giữ 7 ngày. Chuẩn hoá lời giống hệt web. **Không còn thẻ/duyệt riêng lẻ.**
- **Ảnh nền**: bucket R2 riêng `BGS` (không hết hạn 4 ngày), manifest trong DO; `/admin/backgrounds/{list,put,remove}`, `GET /backgrounds` (token), `GET /backgrounds/image/<code>/<id>` (công khai theo id ngẫu nhiên, cache 1 ngày). Chỉ JPEG ≤400KB, ≤200 ảnh/phòng.
- `/library-sync` nhận thêm `style` rút gọn (whitelist) và `bg`.

### Desktop
- **Đồng bộ thư viện lên web ổn định hơn** (`relay-client.js`): `syncLibraryToCloud()` giờ **gom (debounce 3s)**, **thử lại lùi dần** khi 429/lỗi mạng, không còn nuốt lỗi, gọi thêm sau `reload-default-data`, và gửi kèm `style`/`bg`. Trước đây import >30 bài làm vượt giới hạn 30 lượt/5 phút của Worker và cloud có thể cũ mãi. Đã xác nhận tạo/sửa bài ở desktop hiện trên web (e2e).
- **Duyệt bài mới LÚC NẠP setlist** (`index.html`): thẻ setlist ghi "🆕 N bài mới do thành viên tạo"; bấm Nạp → hộp "Duyệt N bài mới trước khi nạp" (mặc định Duyệt, Xem slide, Từ chối kèm lý do; Hủy = không nạp gì). Duyệt = lưu thư viện (qua `save-song` với `origin.webId`, chống trùng, id số `Date.now()`, tự báo relay, đồng bộ lên web); Từ chối = bỏ khỏi Schedule và người tạo thấy lý do. Bài web đã duyệt từ trước nạp thẳng. IPC: `band-song-pending` (tự chữa bài đã có trong thư viện), `band-song-reject`.
- **Đồng bộ ảnh nền**: quét thư mục media, thu nhỏ ~960px JPEG bằng `nativeImage`, chỉ tải ảnh thiếu/đổi và xoá ảnh đã bỏ; chạy sau khi kết nối, sau `import-media`, mỗi 10 phút.

### Phone `/m/` + ảnh hợp âm + nút mặc định (cùng đợt)
- **Setlist trên phone sang trang riêng**: nút "📋 Setlist" của `/m/` mở `/setlist/` (không còn khối soạn setlist nhúng trong `/m/`, đã xoá HTML/CSS/JS tương ứng). Trang mới tự nhận lại phiên đăng nhập của `/m/` (không hỏi mật khẩu lại, vẫn kiểm tra token). Ô "Tên setlist" nằm trên ô tìm bài.
- **Sắp xếp thứ tự ảnh hợp âm** (mới, dùng chung cả phòng): phone có nút "↕ Sắp xếp" (bảng ▲▼, lưu 1 lần); operator có ▲▼ + kéo-thả trong popup "Kết nối". Relay: `POST /gallery/reorder` cho thành viên (giới hạn 500 id, 30 lần/5 phút), logic chung `reorderGallery()` — ảnh không có trong danh sách luôn được giữ ở cuối.
- **Nút mặc định trên điện thoại cũ**: nguyên nhân điện thoại không có nút mặc định còn laptop thì có là bộ mặc định chỉ nạp cho thiết bị HOÀN TOÀN MỚI (không có nút và không khôi phục được hồ sơ). Nay bổ sung 1 lần cho thiết bị đã có nút (bỏ qua nút trùng id/nhãn, tôn trọng nút mặc định đã xoá) + nút "Nút mặc định" để thêm lại.
- `comm/mobile/app.js`: `CLOUD_API_BASE = location.origin` (trước ghi cứng domain production nên chạy trên relay local vẫn gọi nhầm production).
- Hộp duyệt có style riêng (`.ws-rv-btn`) vì `.bp-btn` chỉ áp dụng trong `#bandPanel`.

### Hỏi lưu Schedule trước khi nạp setlist / tạo mới / thoát (cùng đợt)
- **Trước đây**: nạp setlist đè lên toàn bộ Schedule mà không hỏi lưu bản hiện tại; app cũng không có khái niệm "chưa lưu" và thoát (nút X hoặc menu Thoát) không hỏi gì — mất cả Schedule soạn thủ công chưa từng lưu ra file.
- `index.html`: theo dõi **chưa lưu** bằng dấu vân tay nội dung Schedule (`scheduleFingerprint`/`markScheduleSaved`/`isScheduleDirty`, bỏ `scheduleId`) nên không phải hook từng thao tác sửa và bắt được cả Schedule soạn thủ công chưa có file. Hộp **"Lưu Schedule hiện tại?"** (Lưu / Không lưu / Hủy, Esc = Hủy; Lưu mà hủy hộp "Lưu thành…" thì ở lại hộp) hiện khi: **Nạp setlist** (sau bước duyệt bài mới, ngay trước lúc thay thế; không còn confirm trình duyệt chồng thêm khi đã hỏi lưu), **Schedule mới**, **Đóng Schedule**, **Mở Schedule khác** và mở file `.bcsch` bằng double-click. Schedule vừa nạp từ setlist tính là chưa lưu.
- `main.js`: **hỏi lưu khi thoát** — cả đóng cửa sổ chính (`win.on('close')`) lẫn `app.quit()` từ menu (`before-quit`, trước đây gọi thẳng `cleanupAndExit()` nên bỏ qua mọi hỏi han). Hỏi renderer qua `executeJavaScript` (`window.__scheduleIsDirty`/`__saveScheduleForExit`, không thêm IPC); hộp native Lưu / Không lưu / Hủy. Mọi lỗi/treo/renderer chết/tắt máy Windows (`session-end`) đều cho thoát — không bao giờ kẹt người dùng.
- Trang `/setlist/`: thêm nút **"‹ Quay lại"** (về `/m/`, vào thẳng phòng nhờ dùng chung phiên).

### Test & tài liệu
- Thêm `test/library-sync.test.mjs`, `song-inbox.test.mjs` (gồm `/songs/web`, setlist mang `webId`, sắp xếp ảnh), `setlist-slides.test.mjs` (gồm so khớp 300 chuỗi ngẫu nhiên giữa web và relay), `backgrounds.test.mjs`; e2e `song-inbox.e2e.mjs` (relay local + operator thật), `phone-page.e2e.mjs` (Chrome thật, trang `/m/`) và `setlist-page.e2e.mjs` (Chrome thật qua `puppeteer-core`, 34 kiểm tra gồm đăng nhập, Enter đôi, preview, nền, duyệt, đồng bộ desktop→web).
- Cập nhật `docs/data-contracts.md`, `docs/architecture.md`; `CLAUDE.md` sửa ghi chú sai (`src/library-sync.js` không đẩy lên cloud — bộ đẩy là `relay-client.js`).
- **Relay test local**: bootstrap phòng nay chỉ cho chủ phòng có Cognito (B-19) nên e2e chạy relay qua `node test/start-test-relay.mjs` (entry `cloud/worker/test/relay-test-entry.js` chỉ ghi đè `bearerIsRoomOwner`, không nằm trong bản deploy) và truyền `operatorAuthStore` giả cho `createRelayClient`.
- Đã kiểm chứng trên app Electron thật (qua CDP, relay local): hộp duyệt khi nạp (Hủy/Duyệt/Từ chối), thu nhỏ ảnh bằng `nativeImage`, sắp xếp ảnh ▲▼ và kéo-thả ở sidebar operator, hộp hỏi lưu khi nạp setlist/tạo mới/đóng Schedule, và hộp native khi đóng cửa sổ (Hủy ở lại; Không lưu thoát; Lưu tạo file `.bcsch` rồi thoát; hủy hộp "Lưu thành…" thì ở lại) — bấm bằng Win32/UI Automation.

## [3.1.10] - 2026-10-03 - Gia cố bảo mật, chuẩn bị Microsoft Store, nhập dữ liệu do người dùng tự chuẩn bị

### Phát hành 3.1.10 (2026-10-03)
- **Deploy `cloud/worker` lên production** (Version ID `97505555-14e0-4618-aeca-22bb89171285`, `wrangler deploy` đã kiểm bindings bằng `--dry-run`, R2 `band-comm-backgrounds`/`band-comm-gallery` đã tồn tại). Bản deploy gồm B-17 + B-19 và cả phần chưa commit trước đó của repo (trang `/setlist/`, binding `BGS`). `OPERATOR_AUTH_MODE = "log"` — **chưa chuyển `enforce`**: đợi mọi máy operator cài app 3.1.10 (trước đó app chỉ gửi `X-Admin-Secret` từ 3.1.10 trở đi).
  - Kiểm chứng production: `/health` 200; `POST /api/room/<mã giả>/admin/config` bằng mật khẩu phòng hoặc không token → 403 (không ghi gì); `/library-sync` và `/gallery/remove` với secret sai → 403; `/m/` và `/setlist/` vẫn 200.
- **Tăng version 3.1.9 → 3.1.10** (`package.json`, `package-lock.json`) và build `npm run build:win`: `dist/Presentation.For.Church.Setup.3.1.10.exe` (nsis) + `Presentation.For.Church.Portable.3.1.10.exe`. Kiểm bản đóng gói thật: offline + profile mới → Tailwind/phông/icon đầy đủ, 0 script ngoài; fuses đúng (RunAsNode/NodeOptions/NodeCliInspect off; AsarIntegrity/OnlyLoadAppFromAsar on); không còn `cloudflared`, `edit-song.html`, `server.js` trong `app.asar`.
- **Quyết định chủ dự án (2026-10-03): bản phát hành KHÔNG đóng gói `data/` (Kinh Thánh, bài hát) và media; người dùng tự nhập theo định dạng chuẩn.**
  - `package.json` + `electron-builder.store.js`: bỏ `data/**/*` khỏi `files` và bỏ `extraResources: data`; thêm `templates/**/*`. Bộ cài nhỏ hơn ~11 MB. `asar` kiểm tra: 0 mục `data/`, chỉ có file mẫu giả trong `templates/import/`. (Thư mục `media/` ở gốc repo vốn không nằm trong gói.)
  - **Người dùng cũ không ảnh hưởng — đã kiểm chứng trên chính `.exe` đã đóng gói** với hồ sơ có sẵn dữ liệu: bài hát (kể cả nội dung và kiểu chữ), bản Kinh Thánh trong `bible-versions/`, cài đặt, media đều nạp bình thường, không exception; nút "Nạp lại dữ liệu gốc" không xóa dữ liệu. Lý do an toàn: các bản trước đã chép Kinh Thánh/bài hát đóng gói vào thư mục dữ liệu người dùng (`bible-versions/`, `songs.json`) ở lần chạy đầu. **Ngoại lệ cần biết:** máy chưa từng chạy bản có bước chép đó (rất cũ) sẽ không có file `.xml` trong `bible-versions/` → phải import lại.
  - **Luồng import đã có sẵn từ trước (Import bài hát .txt/.docx/.json ở tab Songs, Import Kinh Thánh XML ở tab Bible, Import Media ở menu File)**, nhưng thiếu kiểm tra và hướng dẫn. Đã bổ sung:
    - `main.js` `import-songs-from-file`: kiểm tra schema từng bài (thiếu tên/lời, sai `type`, quá lớn → lỗi), loại trùng theo **nội dung** (tên+lời) thay vì chỉ `id`; `id` trùng nhưng nội dung khác thì cấp `id` mới (trước đây bài thứ hai bị mất âm thầm, và `id` thiếu bị gán số thực `Date.now()+Math.random()`); nhận dạng `{ "songs": [...] }`; giới hạn 20 MB/file, 5.000 bài/file; file định dạng lạ hoặc JSON hỏng trả `rejected` thay vì im lặng. Renderer báo số bài đã nhập / trùng / lỗi / bị từ chối (trước đây đếm sai: tính cả bài bị bỏ qua).
    - `main.js` `import-bible-version`: kiểm tra TRƯỚC khi chép (sách → chương → câu, quét tuyến tính nên file độc hại 60.000 thẻ sách xử lý < 5 giây), giới hạn 60 MB; file sai định dạng bị từ chối với lý do cụ thể và **không** vào thư mục dữ liệu (trước đây file bất kỳ `.xml` được nhận và tạo ra bản dịch rỗng).
    - Thư viện trống (bài hát hoặc Kinh Thánh) hiện hướng dẫn nhập + nút "Tải file mẫu định dạng"; Cài đặt → Dữ liệu có nút "Tải file mẫu định dạng nhập dữ liệu..." (IPC `export-import-templates`, nguồn cố định trong gói, thư mục đích chọn qua dialog); khối "Nạp lại Dữ liệu gốc" tự ẩn khi bản không có dữ liệu mẫu (`hasBundledData`).
    - `templates/import/` (mới): `HUONG-DAN-NHAP-DU-LIEU.md` (định dạng bài hát JSON/TXT/DOCX, Kinh Thánh Zefania XML, media), `songs.sample.json`, `songs.sample.txt`, `bible.sample.xml` — nội dung mẫu tự viết, không có bản quyền.
  - Test e2e chạy app Electron thật từ bản sao không có `data/`: `test/data-import-flow.e2e.mjs` (4 test: người dùng cũ giữ nguyên dữ liệu; người dùng mới thấy hướng dẫn; import bài hát JSON/TXT/DOCX/file lạ; import Kinh Thánh đúng/sai/độc hại/trùng tên + xuất file mẫu) với helper `test/_e2e-app.mjs` (giả lập dialog mở file). Chạy: `node --test test/data-import-flow.e2e.mjs` (~1 phút, mở cửa sổ Electron).
  - **Kết quả kiểm tra import (2026-10-03):** test DOCX trước đó bị tự bỏ qua âm thầm (`tar` không tạo được zip) nên chưa từng được kiểm; đã sửa test tạo docx bằng `jszip` và bắt buộc chạy — đạt. Thử thêm bằng file THẬT qua đúng luồng import: 5 bản Kinh Thánh trong `data/` (4,8–5,8 MB) đều nhận được, mỗi bản đọc ra 1.189 chương (~31.100 câu, đủ 66 sách), nhập 0,1–0,3 giây, đọc 0,4–1,2 giây; `songs.json` 286 bài: 0 lỗi, nhập lại cùng file không nhân đôi, không trùng id, 286/286 bài có style.
  - **Vẫn còn đóng gói và chưa quyết định:** phông CMG Sans (`fonts/cmg-sans/`, `comm/setlist/fonts/CMGSans-Regular.ttf`) — cần xác nhận giấy phép (xem `docs/drafts/content-license-inventory.md` #7).
- **Phông CMG Sans đã xác nhận giấy phép** (nguồn https://www.churchmotiongraphics.com/cmg-sans/): SIL OFL 1.1 (bản phái sinh Montserrat + ký tự Open Sans Apache-2.0), khớp metadata nhúng trong file `.ttf`. Thêm `THIRD_PARTY_NOTICES.md` (phông + 26 gói npm production, sinh tự động từ `npm ls --omit=dev`) và `licenses/fonts/` (văn bản OFL của CMG Sans/Montserrat, Inter, Open Sans, Roboto, Lato, Oswald, Raleway, Lobster; Apache-2.0 cho Material Symbols và Open Sans trong CMG) — tải từ kho `google/fonts` và apache.org; đưa cả hai vào `build.files` (NSIS/portable và Store). Chưa lấy được file giấy phép riêng của Material Symbols (dùng Apache-2.0 chung).
- **Gỡ phụ thuộc không dùng `jose`** khỏi `package.json` (không còn `require` nào sau khi xóa code LAN cũ).
- **Sắp xếp lại menu File** (`main.js` `setupMenu`): nhóm theo chức năng — Schedule (Tạo/Mở/Lưu) · Thư viện nhập dữ liệu (Tạo Bài hát mới, Nhập bài hát / Kinh Thánh, Nhập Media, Tải file mẫu định dạng) · Sao lưu/đồng bộ thư viện · Trình chiếu (Thêm vào Schedule, Bật/Tắt Live, Xóa Live) · Cửa sổ mới, Cài đặt · Thoát. Đồng nhất tiếng Việt và tên theo bảng lệnh trong app (trước đó lẫn Anh–Việt; Mở Schedule bị tách khỏi Lưu Schedule bởi các lệnh thư viện). **Giữ nguyên toàn bộ phím tắt và hành động** (kiểm trên menu Electron thật: 13 mục bấm thử đều gửi đúng action); chỉ thêm mục "Tải file mẫu định dạng nhập dữ liệu..." (action `export-import-templates`, thêm case ở `executeAction` trong `index.html`; kiểm đủ chuỗi menu → giao diện → xuất 4 file mẫu). Lưu ý: `Ctrl+O` vẫn là "Nhập bài hát / Kinh Thánh" (không phải mở Schedule như thông lệ) để không đổi thói quen người dùng.
- **Đã đăng ký Partner Center và giữ tên app (2026-10-03).** Identity do Partner Center cấp ghi vào `build/store-identity.json` (không phải bí mật): `PhuocTDT.PresentationForChurch`, `CN=7AC85BE8-EB2F-4CC6-BD67-37D5C5204F9B`, PublisherDisplayName `PhuocTDT` (PFN `PhuocTDT.PresentationForChurch_xvnw5eq7vrsmj`). `electron-builder.store.js` đọc file này (biến `STORE_*` nếu có sẽ ghi đè; thiếu giá trị thì báo lỗi rõ). `npm run build:store` giờ không cần đặt biến môi trường. Gói `dist-store/Presentation For Church 3.1.10.appx` (không ký, Microsoft ký lại khi duyệt): manifest khớp đúng 3 giá trị, `Version="3.1.10.0"`, có `runFullTrust` và file association `.bcsch`, không có `data/`, không có `cloudflared`.
- **Chính sách riêng tư và quyền xóa dữ liệu (2026-10-03, CHƯA deploy):**
  - `website/privacy.html` (mới): chính sách song ngữ Việt/Anh viết từ hành vi thật của code (dữ liệu nào đi đâu, thời hạn lưu: tin nhắn 120 tin gần nhất, setlist 7 ngày, bài hát gửi lên 7 ngày sau khi xử lý, ảnh hợp âm 4 ngày — đã xác nhận quy tắc `expire-4d` trên bucket R2 thật —, thư viện đồng bộ 30 ngày). Còn ô `{{CONTACT_EMAIL}}`; `scripts/check-privacy-page.js [email]` điền email và chặn đăng khi còn ô trống. Footer `website/index.html` có link. Test `test/privacy-page.test.mjs` (6 test) giữ chính sách khớp hằng số trong code và xác nhận app desktop không gọi dịch vụ phân tích/QR/Google Fonts.
  - **Phát hiện khi viết chính sách:** lệnh xóa tài khoản của identity KHÔNG xóa dữ liệu thời gian thực của phòng trên relay (tin nhắn, hồ sơ nút bấm, ảnh, setlist…). Đã thêm `POST /api/room/<mã>/admin/purge` vào `room-relay.js` (`handlePurge`): xóa toàn bộ storage của Durable Object, ảnh R2 (gallery, backgrounds), khóa KV của phòng (`sl:`, `ack:`, `lib:`), ngắt kết nối; quyền gọi: đúng `adminSecret`, hoặc chủ phòng (token Cognito), hoặc quản trị viên có `env.ADMIN_PURGE_KEY` (header `X-Purge-Key`, so sánh hằng thời gian). `test/relay-purge.test.mjs` (6 test, gồm cả việc phòng khác còn nguyên và phân trang). **Cần deploy `cloud/worker` và `wrangler secret put ADMIN_PURGE_KEY` thì mới dùng được**; quy trình ở `docs/runbooks/xoa-du-lieu-nguoi-dung.md`. Không đăng chính sách trước khi deploy, vì chính sách hứa xóa toàn bộ dữ liệu phòng.
  - Mâu thuẫn cần chủ dự án quyết định: footer website ghi "Phát hành theo Giấy phép Mã nguồn mở" nhưng repo **không có file LICENSE**.
- **`website/index.html`: thêm đoạn đồng ý + liên kết "Chính sách riêng tư" ngay trên nút "Đăng Ký Tài Khoản Operator"** (nơi thu họ tên, SĐT, email, Hội Thánh, khu vực); trước đó chỉ có một liên kết nhỏ ở chân trang. **Đã deploy 2026-10-03** (chủ dự án cho phép): Version `6337be3c-42e8-411f-8503-387a50204e3d`, chỉ `index.html` thay đổi, 26 file còn lại giữ nguyên; `/privacy` 200, `/v2/` và `/serve-website.js` vẫn 404.
- **`main.js`: thêm menu "Trợ giúp"** với "Chính sách riêng tư" (mở `https://worship-official.link/privacy` qua `openExternalSafe`) và "Liên hệ hỗ trợ" (`mailto:tdtp2005@gmail.com`), để chính sách có thể truy cập ngay trong app. unit 84/84, e2e 4/4. Thay đổi này **chưa nằm trong gói Store 3.1.12 đã nộp** — cần phiên bản mới (3.1.13) khi phát hành.
- **Logo Store listing đổi sang 1080×1080 (2026-10-03):** Partner Center từ chối ảnh 300×300 ("exactly 1080 x 1080, 2160 x 2160"); tạo `docs/drafts/store-assets/store-logo-1080x1080.png` từ `icon.jpg` (phóng 732→1080, bicubic) và giữ thêm `store-logo-300x300.png` cho ô logo 300×300 nếu có, cập nhật hướng dẫn trong `docs/drafts/store-listing.vi.md` và checklist.
- **Chuẩn bị hồ sơ Store (2026-10-03):** `scripts/make-store-screenshots.mjs` chụp 4 ảnh 1920×1080 từ app thật với dữ liệu mẫu tự viết (`docs/drafts/screenshots/`); logo MSIX đủ scale 100/125/150/200/400 trong `build/appx/` và logo Store 300×300 (`docs/drafts/store-assets/`); helper `test/_e2e-app.mjs` thêm `attach()`, `raw`, `logs`. Đã loại ảnh Cài đặt → Dữ liệu vì lộ đường dẫn có tên tài khoản Windows.
- **Dọn code chết và tài liệu:** xóa `src/js/core.js`, `src/js/utils.js`, `src/css/styles.css`, `edit-song.html` (không còn tham chiếu; e2e 4/4 vẫn đạt); viết lại `docs/architecture.md` theo kiến trúc hiện tại (relay Cloudflare, không LAN/mDNS/tunnel, mô hình bảo mật, cấu trúc dữ liệu); `band-comm-plan.md` gắn nhãn tài liệu lịch sử; sửa `README.md`, `CLAUDE.md`. SBOM CycloneDX: `sbom/cyclonedx.json` (23 thành phần production).
- **Relay đã deploy bản có `/admin/purge` (2026-10-03, do chủ dự án chạy `wrangler deploy`, Version `947002f4-2dba-4545-baac-5a1839892ddd`) và đã đặt secret `ADMIN_PURGE_KEY`.** Kiểm chứng production: không khóa → 403, khóa sai → 403, mã phòng sai → 400, `/health` 200. Chưa thử xóa thật vì không có phòng giả hợp lệ để xóa an toàn.
- **Gói Store dựng lại ở 3.1.12 (2026-10-03)** sau khi phiên làm việc kia (3.1.11/3.1.12) tạm dừng và build xong: `dist-store/Presentation For Church 3.1.12.appx`, SHA-256 `a93cfc9271924c6344b232b4360dd9f82c6a231c9766a2936ed2f1dad0145db8`; manifest khớp identity Partner Center, `Version="3.1.12.0"`, 24 file logo scale, không có `data/`/`cloudflared`. unit 84/84, e2e 4/4 trên mã nguồn 3.1.12. **Gói 3.1.10 đã tải lên Partner Center phải được thay bằng gói này.**
- **Website đã deploy (2026-10-03, chủ dự án cho phép):** Version `307e5461-b204-4891-9aac-c48c6e07885e`; chỉ 2 file thay đổi (`privacy.html`, `index.html` thêm link footer), 25 file còn lại giữ nguyên. Kiểm chứng: `https://worship-official.link/privacy` và `/privacy.html` trả 200 (song ngữ, email liên hệ đã điền, 0 ô trống, không script, CSP chặt); `/v2/` và `/serve-website.js` trả 404 (đã được `.assetsignore` loại). URL dùng cho Partner Center: `https://worship-official.link/privacy`.
- **Sửa tiêu đề changelog:** phiên kia đã đổi lại tiêu đề nên các mục 3.1.10 của tôi nằm nhầm dưới `[3.1.9]`; đã đặt lại `[3.1.10]` và trả phần 09-23 về `[3.1.9]`. Không mất mục nào (đã đối chiếu 14 mục chính).
- **`scripts/kill-running.js`**: bỏ `cloudflared.exe` khỏi danh sách tiến trình bị kill.
- **`docs/drafts/content-license-inventory.md`**: ghi lời chủ dự án về nguồn Kinh Thánh/bài hát, kèm đánh giá vì sao chưa đủ làm giấy phép phân phối lại và 3 phương án A/B/C (chờ quyết định).

### Hardening cho bản Microsoft Store — G1 (2026-10-03)
Sửa các mục B-01…B-07, B-09, B-12 trong `docs/microsoft-store-readiness.md`. Đã chạy app thật qua CDP: 0 request ra ngoài, 0 vi phạm CSP (operator + live), UI khớp ảnh đối chứng bản CDN cũ, IPC/đường dẫn lạ bị từ chối, điều hướng ra ngoài bị chặn, token mã hóa/di trú đúng (DPAPI thật).
- **`index.html`, `live.html`, `src/css/`, `fonts/google/`, `tailwind.config.js`, `scripts/fetch-google-fonts.js`**: bỏ Tailwind Play CDN (`cdn.tailwindcss.com`) và Google Fonts runtime → CSS Tailwind build tĩnh (`npm run build:css` → `src/css/tailwind.generated.css`, được commit) + 54 file woff2 cục bộ (latin/latin-ext/vietnamese). Link Tailwind đặt CUỐI `<head>` để giữ đúng thứ tự cascade như CDN cũ (đặt trước thì icon Material bị to hơn). App chạy được offline. **Sau khi đổi class Tailwind trong `index.html` phải chạy `npm run build:css`.**
- **`index.html`, `live.html`**: thêm CSP `<meta>` (không script/font/ảnh từ ngoài; `connect-src 'self'`; `object-src`/`base-uri`/`frame-src`/`form-action` đóng). Còn `script-src 'unsafe-inline'` vì ~124 inline handler — chưa refactor.
- **`index.html`**: bỏ nhánh dự phòng `api.qrserver.com` (URL kèm Room Code từng bị gửi sang bên thứ ba) và 2 chỗ `placehold.co`.
- **`main.js`**: (1) bọc toàn bộ `ipcMain.handle` — từ chối nếu `senderFrame` không phải `index.html`/`live.html` từ `file://`; (2) chặn `will-navigate`, `window.open` (link ngoài chỉ qua `openExternalSafe`: `https:`/`mailto:`), `webview`; (3) quyền Chromium deny-by-default (chỉ `clipboard-sanitized-write`, `fullscreen`); (4) `save-schedule-to-path`, `import-songs-from-file` chỉ nhận đường dẫn đã qua dialog/mở file từ OS, `show-open-dialog-multi` không còn nhận `options` tùy ý; (5) `sandbox`/`contextIsolation`/`nodeIntegration` khai báo tường minh cho cả live window.
- **`src/band-comm/operator-auth.js` + `main.js`**: token Cognito của operator mã hóa at-rest bằng `safeStorage` (module vẫn không phụ thuộc Electron, nhận `secretBox` từ `main.js`); file cũ dạng rõ tự được mã hóa lại lần đọc đầu; giải mã lỗi = yêu cầu đăng nhập lại; không có `safeStorage` thì giữ hành vi cũ.
- **`package.json`, `package-lock.json`**: `npm audit fix` → phụ thuộc production 0 lỗ hổng (trước đó 1 high ở `@xmldom/xmldom` qua `mammoth`); còn 13 cảnh báo high thuộc chuỗi build (`electron-builder`, Tailwind v3), chỉ vá bằng nâng major. Thêm devDependencies `tailwindcss@3`, `@tailwindcss/forms`, `@tailwindcss/container-queries`. Bỏ hook `postinstall` (không còn tải `cloudflared`), bỏ `cloudflared` khỏi `extraResources` và `edit-song.html` khỏi `files`. Thêm scripts `build:css`, `build:store`; `build:win/mac/all` tự chạy `build:css`.
- **`electron-builder.store.js`, `build/appx/`**: config MSIX cho Store (cần `STORE_IDENTITY_NAME`, `STORE_PUBLISHER`, `STORE_PUBLISHER_DISPLAY_NAME` từ Partner Center) + 4 logo kích thước gốc. Build thử với identity giả OK; manifest có `runFullTrust`, file association `.bcsch`, không có `cloudflared`. Chưa cài thử gói (cần ký thử).
- **`build/installer.nsh`**: installer NSIS không còn `taskkill electron.exe` (từng giết cả VS Code/Discord… của người dùng), chỉ đóng đúng exe của app.
- **`CLAUDE.md`**: cập nhật phần build/cloudflared và thêm quy ước renderer hardening, Tailwind tĩnh.
- **`main.js`, `preload.js` — gỡ 4 IPC chết** `band-comm-open-firewall`, `band-comm-tunnel-check-login`, `band-comm-tunnel-login`, `band-comm-tunnel-create` (không có caller nào ở renderer). `open-firewall` ghi script PowerShell vào `%TEMP%` rồi chạy nâng quyền qua UAC với `-ExecutionPolicy Bypass` (ghi đè script được trước khi chạy → lấy quyền admin) và thêm luật tường lửa inbound. Còn lại 80 handler.
- **`main.js` — `save-settings` khóa `mediaPath`**: trước đây renderer đặt `mediaPath` thành thư mục bất kỳ (vd ổ `C:`) là biến `app-media://` thành đọc file tùy ý. Giờ chỉ nhận giá trị hiện tại hoặc thư mục vừa chọn qua dialog `select-folder` (`approvedMediaFolders`). Đã test: gửi `C:/` bị bỏ qua, lưu lại giá trị cũ vẫn OK.
- **`main.js` — `relayAdminSecret` không còn lộ cho renderer** (B-18): `band-comm-get-config`/`save-config` lọc khóa này khỏi phản hồi; `save-config` giữ giá trị và `cloudRoomId` hiện có (nếu không `store.save` sẽ sinh secret mới, hỏng xác thực với relay). Đã test: secret giả do renderer gửi bị bỏ qua, file trên đĩa không đổi. Chưa mã hóa secret at-rest.
- **`docs/ipc-audit.md`** (mới): bảng audit 80 IPC handler, đánh dấu handler đã đọc code (🔍) và chỉ phân loại theo tên (📝), việc còn lại.
- **B-11 đã kiểm chứng (2026-10-03):** probe production — `cloud/identity` đã chạy bản vá (không token / JWT giả → 401 trên `/operator/users/*`). Phát hiện mới **B-17** ở `cloud/worker` (endpoint ghi chỉ xác thực bằng `roomId` 6 ký tự, rate-limit theo room) — ghi trong `docs/microsoft-store-readiness.md`, chưa sửa.
- **B-17 + B-19 — relay (`cloud/worker/`, CẦN `wrangler deploy`):**
  - **B-19 (High)**: `POST /admin/config` cho phép chiếm quyền operator của phòng bằng mật khẩu phòng (mọi thành viên biết) hoặc bằng token Cognito của bất kỳ operator nào; đã tái hiện bằng `RoomRelay` thật. Giờ chỉ đúng adminSecret hiện tại, hoặc Cognito ID token có email == `operatorEmail` của phòng (bản ghi identity trong KV dùng chung) mới đặt lại được secret; bỏ nhánh "mật khẩu phòng khớp" và "chưa có config"; phòng không có `operatorEmail` → từ chối. `checkAdminSecret` đổi sang so sánh hằng thời gian. Thêm route `/admin/verify` (chỉ đọc).
  - **B-17**: `worker.js` — `/library-sync`, `/setlist/ack`, `GET /setlist`, `/gallery`, `/gallery/remove` yêu cầu `X-Admin-Secret` (xác minh qua DO), đoán sai >20 lần/IP/5 phút → 429; `POST /setlist` của thành viên giữ nguyên. `wrangler.toml` thêm `vars = { OPERATOR_AUTH_MODE = "log" }` (giai đoạn chuyển tiếp: thiếu header cho qua + log, secret sai luôn bị từ chối); **đổi sang `"enforce"` sau khi mọi operator cập nhật app**. `src/band-comm/relay-client.js` gửi `X-Admin-Secret` ở 3 chỗ gọi (poll setlist, ack, library-sync).
  - Test: `test/relay-operator-auth.test.mjs` (17 test, `node --test`); chạy lại trên `worker.js` cũ thì 9/11 test B-17 thất bại. Toàn bộ `test/*.test.mjs`: 56/56 đạt.
  - Thứ tự triển khai khuyến nghị: (1) `npx wrangler deploy` trong `cloud/worker/` (B-19 có hiệu lực ngay; B-17 ở chế độ log) → (2) phát hành app mới → (3) đổi `OPERATOR_AUTH_MODE` thành `"enforce"` + deploy lại. Rủi ro đã biết: operator có secret lệch (cài lại/đổi máy) giờ phải vừa đăng nhập Cognito (token còn hạn ~1 giờ) mới lấy lại được quyền — app chưa tự làm mới idToken, nhưng đăng nhập lại luôn cấp token mới nên luồng thường không bị ảnh hưởng.
- **Mất UI khi không có mạng — nguyên nhân và xác nhận (2026-10-03):** bản v3.1.9 đã cài trên máy còn nạp **Tailwind Play CDN** (`cdn.tailwindcss.com`, `<script>`) và **Google Fonts** lúc chạy. Máy chưa có cache + không Internet thì script Tailwind không tải được → mọi class tiện ích (`flex`, `hidden`, màu, bo góc…) vô hiệu, phông Inter/Material Symbols không tải → icon hiện thành chữ ("upload", "download", "library_add"…), bố cục sụp đổ. Đã tái hiện bằng cách chạy bản HEAD với DNS bị chặn và profile mới (Tailwind không hoạt động, 0 phông tải được); bản hiện tại trong cùng điều kiện hiển thị đầy đủ (Tailwind CSS tĩnh + phông cục bộ, 0 script ngoài). Trên máy dev trước đó không tái hiện được vì Chromium còn cache CDN. **Bản đã cài vẫn lỗi cho tới khi cài bản build mới** (`npm run build:win`). Thêm `test/no-remote-assets.test.mjs` (9 test) chặn việc đưa lại phụ thuộc ngoài vào `index.html`/`live.html`; chạy trên HTML cũ thì 6/9 thất bại.
- **Mã hóa `relayAdminSecret` at-rest** (hoàn tất B-18): `src/band-comm/store.js` nhận `secretBox` (Electron `safeStorage`), lưu `relayAdminSecretEnc` thay cho `relayAdminSecret`; file cũ tự di trú; giải mã lỗi → sinh khóa mới (chủ phòng lấy lại quyền qua đăng nhập Cognito, xem B-19). Đã test 12 kịch bản với DPAPI thật.
- **`main.js` + `relay-client.js` — tự làm mới idToken operator** trước `POST /admin/config` (qua identity `/refresh`) vì sau B-19 token Cognito còn hạn là điều kiện lấy lại quyền; lỗi mạng/hết hạn thì giữ phiên cũ.
- **Xóa code chết** (không còn caller; git giữ lịch sử): `src/band-comm/{server,ws,mdns,accounts,cognito-jwks,protocol}.js`, `scripts/fetch-cloudflared.js`, và trong `main.js` các hàm `resolveCloudflaredCmd`, `spawnAsync`, `syncBandTunnel`, `stopBandTunnel`, biến `bandTunnel*`, `cloudflaredCertPath` (141 dòng). `CLAUDE.md` cập nhật tương ứng. Unit test 56/56 + app khởi động sạch sau khi xóa.
- **Cảnh báo bản Store trong Cài đặt → Dữ liệu** (`index.html`, `get-data-path-info` trả `isStoreBuild = process.windowsStore`): nói rõ dữ liệu ở thư mục mặc định sẽ bị xóa khi gỡ app và hướng dẫn "Đổi thư mục..." sang thư mục ngoài (cũng là cách dùng chung dữ liệu với bản cài thường). Không thêm tính năng sao lưu mới: "Đổi thư mục dữ liệu", "Sao lưu thư viện" và "Nhập từ thư mục cũ" đã có sẵn.
- **Tài liệu nháp** (`docs/drafts/`): `privacy-policy.vi.md` (từ dữ liệu code thật thu thập/lưu), `content-license-inventory.md` (bảng kê bản quyền B-08, cột giấy phép để trống vì chỉ chủ sở hữu điền được), `SECURITY.md` (mẫu). Có các ô **[CẦN BẠN ĐIỀN]**, chưa đăng/chưa dùng.
- **Electron fuses (`package.json` + `electron-builder.store.js`):** `runAsNode`, `enableNodeOptionsEnvironmentVariable`, `enableNodeCliInspectArguments` = off; `enableEmbeddedAsarIntegrityValidation`, `onlyLoadAppFromAsar` = on. Chặn: biến app thành Node shell qua `ELECTRON_RUN_AS_NODE`, tiêm `NODE_OPTIONS`, gắn debugger `--inspect`, sửa `app.asar`, nạp thư mục `app/` giả. **Không tắt `grantFileProtocolExtraPrivileges`**: bản thử có fuse này = off không nạp được `index.html` (`ERR_FILE_NOT_FOUND`) vì app tải giao diện từ `file://`; bỏ riêng fuse đó thì bản đóng gói chạy đúng (đã kiểm: 0 request ngoài, 0 vi phạm CSP, IPC/đường dẫn lạ bị từ chối, `@electron/fuses read` xác nhận 5 fuse đúng trạng thái). Muốn tắt fuse đó sau này phải đổi cách nạp giao diện sang custom protocol.
- Chưa làm: bảng audit 82 IPC, `SECURITY.md`, chính sách riêng tư, bảng kê bản quyền (B-08), Export/Import dữ liệu MSIX.

### Tài liệu chuẩn bị Microsoft Store (2026-10-02)
- **`docs/microsoft-store-readiness.md`** (mới) + dòng trỏ trong `docs/README.md`: quy trình đưa app lên Microsoft Store (MSIX, Partner Center, WACK, hồ sơ listing, ảo hóa dữ liệu MSIX) và đợt review mức enterprise với 15 phát hiện (B-01…B-15) có bằng chứng file/dòng (CDN script + không CSP + IPC không kiểm tra `senderFrame`, token lưu plaintext, QR rò Room Code sang bên thứ ba, `npm audit`, `cloudflared` dead code, nội dung Bible/bài hát/font chưa có giấy phép phân phối, chính sách riêng tư). Chỉ là tài liệu — chưa sửa code nào; các mục trong tài liệu là việc cần làm tiếp.
- **`docs/microsoft-store-checklist.md`** (mới, 2026-10-03): checklist tiến độ theo 6 cổng (G0 quyết định/tài khoản → G5 phát hành), mỗi mục gắn mức chặn nộp (🔴/🟡/⚪) và mã B-xx. Chỉ là tài liệu.

## [3.1.9] - Security & code review fixes, fix tin cũ đổ về lại sau reconnect (2026-10-03)

### Landing page v2 (local preview)
- **`website/v2/index.html`**: chuyển Hero sang video ghim toàn màn hình, điều khiển theo cuộn 2200px; dùng target time trung gian, chỉ seek khi decoder rảnh và gom cập nhật bằng `requestAnimationFrame` để tránh dồn lệnh khi cuộn nhanh. Có poster dự phòng và hỗ trợ reduced motion.
- Áp dụng header kính mờ trên video, tông kem ấm/vàng hổ phách, đường nối bo cong, hiệu ứng reveal và thư viện 4 ảnh có lightbox. Giữ nội dung Presentation For Church; chuyển khối đặt phòng thành CTA tải phần mềm và khối review thành giới thiệu ba vai trò trong hội thánh, kèm video ambient có nút tạm dừng/tiếp tục.
- Mô phỏng lịch trình hỗ trợ kéo thả thủ công và tự đổi thứ tự có hoạt ảnh như v1, nghỉ 0,7 giây giữa các lượt và tạm dừng khi người xem tương tác.
- Gỡ số liệu/so sánh không có căn cứ; đánh dấu hình ảnh và giao diện minh họa; chỉ phục vụ xem thử local; thêm clip người dùng chọn tại `website/v2/assets/worship-story.mp4`.
- Không deploy.

Kết quả từ 2 đợt code review toàn diện (website/channel web, rồi toàn bộ app + backend cloud). Backend (`cloud/identity/`, `cloud/worker/`) cần `wrangler deploy` lại mới có hiệu lực trên production.

### Theo dõi lỗi lặp/duplicate (báo cáo theo yêu cầu, sau đợt review)
- **`test/band-replay.test.mjs`** (mới, `node --test test/band-replay.test.mjs`): 8 test chạy trên `RoomRelay` thật (mock ctx/WebSocketPair) và `createRelayClient` thật (mock WebSocket) — phủ since hợp lệ/lạ/thiếu, `sinceTs` hợp lệ/rác, lọc tin riêng, và cursor client không bị presence/gallery/setlist làm đổi. Đã xác nhận test FAIL trên code cũ (HEAD) và PASS trên code mới.
- **Điều tra lần 2 — tin cũ đã xử lý đổ về lại sau 5–10 phút trên máy cài mới (2026-10-02)**: nguyên nhân gốc là chuỗi 3 lỗi: (1) bản đã build v3.1.8 vẫn gán `lastEnvelopeId` cho cả envelope `presence` (đổi liên tục khi điện thoại vào/ra), (2) `room-relay.js` thấy `since` không có trong ring thì replay **toàn bộ ring (tối đa 120 tin, gồm cả alert đã `resolve`)**, (3) `seenEnvIds` ở renderer chỉ nằm trong RAM nên máy mới cài không có gì để lọc. WS rớt ~5–10 phút (idle/NAT) → reconnect kèm `since` là id presence → ring đổ về nguyên. Sửa phía server: `since` không còn trong ring thì KHÔNG replay cả ring nữa — chỉ bù tin có `ts > sinceTs` (client gửi kèm), không có `sinceTs` thì không replay gì. `relay-client.js` và `comm/mobile/app.js` gửi thêm `&sinceTs=` (mobile persist `lastTs` cùng `lastId`). Cần `wrangler deploy` trong `cloud/worker/` **và** build/cài lại app mới hết lỗi hẳn; chỉ deploy server cũng đã chặn được cho cả client cũ có gửi id presence (không gửi sinceTs → không replay).
- **`src/band-comm/relay-client.js` + `comm/mobile/app.js`**: WS reconnect dùng `since=<id tin cuối cùng>` để chỉ đồng bộ tin mới, nhưng code cũ lấy id từ MỌI loại envelope kể cả `gallery`/`presence`/`setlist` — 3 loại này không hề nằm trong ring buffer server-side. Hậu quả: nếu tin cuối cùng nhận được tình cờ là 1 trong 3 loại đó, lần reconnect kế tiếp khiến server replay lại TOÀN BỘ ring (tối đa 120 tin) thay vì chỉ tin mới — tin/alert cũ hiện lại thành trùng lặp. Giờ chỉ dùng id của `alert`/`text`/`ack`/`resolve` (loại thật sự nằm trong ring) làm cursor. Operator side vốn đã có `seenEnvIds` dedup nên không thấy trùng, nhưng mobile không có gì chặn — đã thêm dedup tương tự cho mobile.
- **`index.html`**: setlist không nằm trong ring buffer (chủ đích, xem room-relay.js) nên có thể bị gửi lại qua hộp thư cloud (ack thất bại + reconnect/restart) — không hỏi lại quyết định (đã lưu đúng ở `localStorage`) nhưng từng hiện thêm 1 thẻ trùng trong feed. `showSetlistCard()` giờ tái dùng thẻ cũ theo `slId` thay vì luôn tạo thẻ mới.
- Đã audit riêng luồng ảnh hợp âm (gallery) — cả 2 phía (`renderChords()` mobile, `renderGal()` operator) đều idempotent theo thiết kế (so sánh diff / clear-rebuild), không có bug loop/duplicate.
- Đã audit hardcode/secret trong toàn bộ codebase — không tìm thấy secret nào bị lộ; mọi AWS/Cognito/Resend credential đều qua Worker secrets (`wrangler secret put`), không commit vào repo.

### Tính năng
- **`index.html` (sidebar Kênh Band)**: thêm nút **Xóa** ở header — xóa toàn bộ tin/thẻ setlist đang hiện trên màn hình operator (chỉ cục bộ, có hỏi xác nhận, reset badge chưa đọc). Giữ nguyên `seenEnvIds` nên tin đã xóa không hiện lại khi relay replay lúc reconnect trong cùng phiên; khởi động lại app thì dựa vào bản vá `sinceTs` ở trên.
- **`comm/mobile/app.js`**: thêm bộ nút cảnh báo mặc định (13 nút: Tăng/Giảm piano, guitar, mic hướng dẫn; Guitar/Piano mất tiếng, Loa sub có vấn đề; Dạo, Quay lại điệp khúc, Chuyển bài; Ok) — seed cho thiết bị/hồ sơ hoàn toàn mới (không có nút cục bộ VÀ server không khôi phục được hồ sơ cũ theo profileId/tên). Lý do: từ lúc bỏ hệ thống tài khoản đăng nhập sang chỉ join bằng mật khẩu phòng, `profileId` gắn với trình duyệt/thiết bị (localStorage) chứ không phải người dùng thật — đổi máy/xoá cache là mất bộ nút cũ, trước đây phải tạo lại từ đầu (màn hình trắng). Band member vẫn tự sửa/xoá/thêm nút thoải mái sau khi đã có bộ mặc định.

### Critical — bảo mật
- **`cloud/identity/src/worker.js`**: vá lỗ hổng bypass xác thực hoàn toàn trên mọi endpoint `/operator/*` — trước đây server tin `email` do client tự khai (body/JWT không verify chữ ký/query string). Giờ verify chữ ký ID token Cognito thật (JWKS, RS256, tự viết bằng Web Crypto — xem `cloud/worker/src/cognito-verify.js` làm mẫu). Thêm kiểm tra quyền sở hữu trước khi xoá/đổi mật khẩu band member (`/operator/users/delete`, `/operator/users/update-password` — trước đây endpoint sau hoàn toàn không có auth check nào). Bỏ rate-limit bypass hardcode cho 1 email cụ thể + `@example.com`. Bỏ `stack` trace khỏi response lỗi 500. So sánh `ADMIN_KEY` constant-time + thêm rate-limit cho toàn bộ route `/admin/*`. Chặn ký tự `< >` ở các trường tự do (name/phone/church/area/room name) trước khi lưu.
- **`main.js`**: gate đăng nhập Cognito bắt buộc cho Kênh Band trước đây chỉ nằm ở UI — gọi trực tiếp IPC `band-comm-start` (vd qua DevTools console) là bỏ qua được. Kiểm tra `isLoggedIn()` ngay trong `startBandComm()` để mọi caller đều bị chặn như nhau. Vá path traversal ở protocol `app-media://` (file `.bcsch` độc hại với `mediaName: "../../..."` có thể đọc file ngoài thư mục media).
- **`cloud/worker/src/room-relay.js`**: `profileId` (bearer secret client tự sinh) từng bị lộ công khai qua field `ownerId` trong gallery manifest — ai đọc được là tự xưng lại đúng profileId đó để xoá ảnh/ghi đè hồ sơ nút của người khác. Giờ chỉ trả boolean `mine` cá nhân hoá theo người xem, không lộ giá trị gốc (xem `docs/data-contracts.md`). Envelope `text` (tin riêng operator→1 band member) cũng bị broadcast nhầm cho cả phòng giống lỗi `ack` đã fix trước đó — giờ dùng `sendTo()` unicast khi có `to` cụ thể.

### Important
- `index.html`: 2 lỗi XSS lưu trữ — `renderChordsHTML()` chỉ escape phần khớp regex `[Chord]`, phần lyric còn lại lọt thẳng vào `innerHTML`; `addSlideToEditor()` không escape label/lyrics trước khi ghép `innerHTML`. Cả hai nhận input từ file bài hát/Bible XML import (không tin cậy được).
- `main.js`/`preload.js`: hoàn thiện 6 IPC handler `band-accounts-*` còn thiếu (đã expose ở preload.js, đã implement ở `relay-client.js`, nhưng chưa wiring ở main.js — sót lại từ lúc migrate GĐ2).
- `live.html`: video nền không dừng khi chuyển sang background khác (rò rỉ CPU/GPU nếu chạy nhiều giờ); nút Clear/blackout cắt hình đột ngột thay vì crossfade mượt như các chuyển cảnh khác.
- `index.html`: rò rỉ event listener trên drag-handle của Song Editor (mở/đóng nhiều lần → chồng listener); các thao tác gửi tin/xác nhận cho band member (`doSend`, `ackFeedMsg`, thông báo accept/reject setlist, upload ảnh hợp âm) giờ kiểm tra kết quả gửi thật và báo lỗi thay vì luôn hiển thị "đã gửi" dù WebSocket vừa rớt mạng — gốc rễ nằm ở `relay-client.js`'s `operatorSend()`/`operatorAck()` trước đây luôn trả `true` bất kể `sendRaw()` thành công hay không.
- `cloud/worker/src/room-relay.js`: khôi phục dedup tin nhắn double-tap bị rớt lúc port từ LAN server cũ (`DUP_WINDOW_MS` khai báo mà không dùng); thêm rate-limit cho `/gallery/add` (trước đây không giới hạn, khác `worker.js`'s `/gallery`).

### Dọn dẹp
- `index.html`: xoá ~90 dòng dead code (wizard Cloudflare Tunnel cũ, các `id` tham chiếu không còn tồn tại trong HTML từ GĐ2); xoá `escapeHtml()` khai báo trùng; escape `data-filename` cho tên file Bible version.
- `website/`: xem chi tiết ở đợt review trước — CSP chặn nút admin (chuyển `onclick` sang `addEventListener` + `data-act`), `escHtml()` không escape quote, CSS logo trùng lặp, path traversal ở `serve-website.js`, `refreshToken` không được dùng để làm mới session.
- `comm/mobile/app.js`: `removeChord()` không check `res.ok` (gallery hiện rỗng khi xoá lỗi); `slDraft` không bị xoá khi đổi phòng.
- `CLAUDE.md`: sửa "Typical Change Paths" trỏ nhầm `edit-song.html` (dead code — main.js không bao giờ load file này, editor thật là `#song-editor-modal` trong `index.html`).

## [3.1.8] - 2026-09-20

### Fix & Stability Enhancements
- **Xử lý triệt để Từ chối / Nạp Setlist**: Chuyển đổi hộp thoại hỏi lý do từ chối sang dạng Inline UI trong thẻ (tránh lỗi bị Electron chặn `window.prompt()`).
- **Ghi nhớ trạng thái Setlist**: Lưu trữ trạng thái `Từ chối` / `Đã nạp` vào `localStorage`, tự động thu gọn thẻ và không bao giờ lặp lại yêu cầu nạp khi mở lại app.
- **Tự động dọn dẹp KV Mailbox**: Cập nhật Cloudflare Worker xóa vĩnh viễn các Setlist đã được người vận hành tiếp nhận/xử lý.
- **Tự động phục hồi thư mục dữ liệu**: Tự động tạo lại thư mục dữ liệu trên ổ đĩa nếu ổ đĩa còn tồn tại, tránh popup cảnh báo giả.

## [3.1.7] - 2026-09-20

### Fix & Feature Enhancements
- **Window Title & Versioning**: Sửa lỗi nhân đôi tiêu đề ứng dụng (Double Title) trên thanh tiêu đề Windows; hiển thị định dạng chuẩn `Presentation For Church - v3.1.7` (kèm tên file lịch trình khi mở).
- **Cơ chế Từ chối Setlist (Kênh Band)**: Bổ sung nút `[Từ chối]` cho thẻ Setlist trong sidebar người vận hành với hộp thoại nhập lý do tùy chọn, gửi thông báo đính chính tức thì về điện thoại ban hát; bổ sung nút `[Nạp lại]` tiện lợi nếu người vận hành lỡ bấm từ chối nhầm.
- **Deduplication & Ring Buffer**: Ngăn chặn trùng lặp tin nhắn/setlist khi client/operator kết nối lại phòng Durable Object.
- **Website & Documentation**: Đồng bộ giao diện mô phỏng Kênh Band và cập nhật số phiên bản v3.1.7 trên trang chủ.

## [Unreleased] - Kênh Band LAN (P1 + P2 + P2.5 + P4)

### chore(band): website hosting + đổi tên domain relay + dọn tunnel cũ (2026-09-19)
- **`website/` deploy lên Cloudflare Worker (assets-only)** — `cloud/website/wrangler.toml`
  mới, project `worship-official-website`, custom domain `worship-official.link`
  (domain gốc). Không dùng Cloudflare Pages: `wrangler pages` đã bị Cloudflare
  gộp vào Workers ở bản CLI hiện tại, lệnh `pages project create` tự delegate
  sang Workers rồi lỗi (thiếu entry-point) — chuyển thẳng sang Worker
  assets-only (`[assets]`, không `main`) cho gọn, cùng kỹ thuật đã dùng cho
  `/m/`. `website/.assetsignore` loại `serve-website.js` (chỉ là dev server
  local) khỏi bundle deploy.
- **Đổi domain relay `api.worship-official.link` → `channel.worship-official.link`**
  — tên `api` không phản ánh đúng bản chất (đây là điểm vào DÙNG CHUNG cho
  mọi user/phòng, đã cách ly qua Durable Object theo Room Code, không phải
  1 API riêng tư). Đổi `pattern` trong `cloud/worker/wrangler.toml` + mọi nơi
  hardcode domain này: `comm/mobile/app.js` (`CLOUD_API_BASE`), `comm/mobile/index.html`
  (CSP), `src/band-comm/relay-client.js` (`RELAY_HTTP_BASE_DEFAULT`),
  `src/band-comm/server.js` (dead code, sửa cho nhất quán), `index.html`
  (`MOBILE_JOIN_BASE` + link composer), `website/index.html` + `website/app.js`
  (link join hiển thị), `docs/data-contracts.md`, `SETUP.md`, `band-comm-plan.md`.
- **Xoá subdomain `blessing.worship-official.link`** — tàn dư kiến trúc Named
  Tunnel TRƯỚC GĐ2 (`main.js`'s `syncBandTunnel()` không còn nơi nào gọi tới
  từ khi chuyển sang relay online, xác nhận qua grep — dead code, không xoá
  hàm khỏi `main.js` trong đợt này). Xoá 3 tunnel mồ côi trên Cloudflare
  (`blessing-band`, `blessing-church`, `blessing-church-local`, không cái nào
  có connection) qua `cloudflared tunnel delete -f`, xoá `cloud/tunnel/start-tunnel.bat`
  (script chạy tunnel này, không còn tác dụng), dọn `config.yml` cục bộ mồ côi.
  DNS CNAME record `blessing.worship-official.link` cần xoá tay trên dashboard
  Cloudflare (không có tool xoá raw DNS record từ CLI/wrangler).
- **Cập nhật `CLAUDE.md`** — phần mô tả Kênh Band vẫn nói "LAN server + luôn
  tự spawn cloudflared tunnel" dù GĐ2 đã thay hẳn bằng relay online; sửa lại
  cho khớp thực tế + đổi chỗ trỏ "Typical Change Paths" từ `server.js` (dead)
  sang `room-relay.js`/`relay-client.js` (code thật đang chạy).
- Còn treo: deploy thật `cloud/worker` (route mới `channel.`) + `cloud/website`
  (nội dung join link đã đổi) — cả 2 bị chặn bởi permission classifier
  "[Production Deploy]", user tự chạy `npx wrangler deploy` trong từng thư mục.

### feat(band): GĐ2 — chuyển Kênh Band từ LAN sang relay online (Durable Object) (2026-09-18)
- **Quyết định kiến trúc lớn**: bỏ hẳn LAN HTTP+WS server + mDNS + Cloudflare
  Tunnel cho Kênh Band. App trình chiếu vẫn offline; chỉ Kênh Band chuyển
  100% online. Cả operator (laptop) lẫn band member (điện thoại) giờ là
  WebSocket CLIENT nối ra ngoài tới 1 relay trung tâm — không ai host server,
  không cổng nào mở ra Internet từ máy operator.
- **`cloud/worker/src/room-relay.js`** (Durable Object mới) — join, WebSocket
  Hibernation API, chống brute-force, tài khoản local (PBKDF2 qua Web
  Crypto — Workers không có `scryptSync`), Cognito (verify RS256 tự viết,
  0 dependency), gallery (lưu thẳng R2, không cache đĩa), profile cá nhân,
  setlist thời gian thực. `cloud/worker/src/worker.js` route
  `/api/room/<ROOM_CODE>/…` tới đúng DO — định tuyến bằng CHÍNH Room Code
  (không phải cloudRoomId UUID, vì điện thoại biết code TRƯỚC khi join).
- **`comm/mobile/` giờ phục vụ từ cloud** (`/m/`, qua Cloudflare Assets
  binding) — URL cố định, không đổi theo máy operator nữa.
- **`comm/mobile/app.js`** rewire toàn bộ networking sang relay: nút cảnh
  báo/tin nhắn gửi qua WebSocket thay vì `fetch('api/message')`, gallery/
  profile/setlist qua `roomUrl()`, tự dò `/mode` theo Room Code.
- **`main.js`** đổi `createCommServer()` (LAN server) →
  `createRelayClient()` (`src/band-comm/relay-client.js`, mới) — bỏ mDNS,
  bỏ tự spawn `cloudflared`. `band-accounts-*` IPC đổi sang gọi relay (tài
  khoản giờ sống trong Durable Object, không còn file cục bộ).
- Sidebar `index.html`: QR/link giờ chỉ 1 URL relay cố định thay vì IP LAN/
  host.local/Public URL đa chế độ; bỏ nút "Mở cổng Firewall".
- **Test thật, không đoán**: 100+ case qua `wrangler dev` + WebSocket thật +
  **app Electron thật đang chạy** (curl xác nhận `admin/config` tới đúng
  relay, operator WebSocket thật xuất hiện trong `/presence`, gửi tin nhắn
  thật từ band member giả tới app thật thành công). Bắt + vá được 1 lỗi bảo
  mật thật lúc test (band member không có `profileId` xoá được ảnh người
  khác đăng) và 2 lỗi sẽ làm sidebar crash lúc dọn UI cũ.
- **Chưa xong**: deploy `cloud/worker/` lên production, test điện thoại
  thật, dọn hẳn code chết (`mdns.js`, `ws.js`, `server.js`, `accounts.js`,
  `cognito-jwks.js`, tunnel wizard) — xem `band-comm-plan.md` §14.

### feat(band): Room Code + gate đăng nhập bắt buộc mọi bản cài + mustChangePassword + Quên mật khẩu (2026-09-18)
- **Room Code** — ID phòng 6 ký tự gõ tay được (`store.js`'s `randomRoomCode()`,
  bảng chữ bỏ ký tự dễ nhầm), sinh cho mọi bản cài kể cả cũ (persist ngay lần
  `load()` đầu, không đợi `save()` sau). Không phải bí mật (giống Meeting ID
  Zoom) — chỉ xác định đúng phòng. Validate ở `/api/join`/`/api/login`
  TRƯỚC mật khẩu/username, lỗi riêng "Sai ID phòng". Hiện trong sidebar
  operator (`#bpRoomCode`) và cả 3 form join mobile.
- **Gate đăng nhập operator bắt buộc MỌI bản cài** — bỏ hẳn field
  `requireOperatorLogin` (trước đây chỉ bản cài mới có diện miễn trừ cho máy
  cũ, khiến user không thấy form đăng nhập trên máy họ).
- **`mustChangePassword`** — operator tick lúc tạo tài khoản, hoặc bật mặc
  định mỗi lần tự reset mật khẩu 1 account. Band member bị chặn vào phòng,
  bắt đổi mật khẩu qua `POST /api/change-password` mới (endpoint) trước khi
  dùng tiếp — ngoại lệ hẹp duy nhất cho nguyên tắc "band member không tự đổi
  mật khẩu" (chỉ dùng được khi đang thực hiện đúng yêu cầu operator đặt ra).
- **Quên mật khẩu** (tài khoản trung tâm Cognito) — `cloud/identity/src/worker.js`'s
  `POST /forgot-password`, tái dùng `AdminSetUserPassword(Permanent:false)` +
  `sendAccessEmail()` có sẵn, giữ nguyên nguyên tắc không lộ email tồn tại.
  Có ở cả màn đăng nhập Cognito mobile lẫn gate đăng nhập operator.
- Verify bằng node script gọi server thật (không đoán): 20/20 case PASS —
  Room Code sinh/persist đúng cho cả config mới lẫn config cũ nâng cấp,
  mustChangePassword set/clear đúng qua toàn bộ vòng đời (tạo → login →
  đổi mật khẩu → login lại), validate code đúng thứ tự ưu tiên lỗi.
- Cập nhật `docs/data-contracts.md`, `band-comm-plan.md` §13.

### refactor(band): bỏ hẳn phân biệt vai trò band/leader (2026-09-17)
- Rà lại lúc duyệt form tạo tài khoản: `role` (band/leader) chỉ được lưu/
  truyền/hiển thị từ lúc P1 tới giờ — không route hay UI nào từng rẽ nhánh
  theo giá trị này để cấp quyền hay đổi hành vi (grep xác nhận trên
  `server.js`, `accounts.js`, `store.js`, `protocol.js`, `comm/mobile/app.js`,
  `index.html`, cả 2 Worker). `ROLES` export ở `protocol.js` không ai import.
  Chỗ duy nhất có rẽ nhánh theo role là `role === 'operator'` (lọc echo tin +
  nháy taskbar) — khác hẳn phạm vi band/leader, thay bằng check
  `clientId === 'operator'` (tương đương, đã sẵn có).
- Xoá hẳn field `role` khỏi toàn hệ thống: token phiên 6 phần → **5 phần**
  (bỏ segment role); mọi client record/presence/envelope (`alert`, `text`,
  setlist `from`); schema account (`accounts.js`); `store.saveProfile()`;
  UI chọn "Bạn là" ở **cả 2** màn join còn dùng (mật khẩu phòng cũ + Cognito);
  dropdown Vai trò trong form tạo tài khoản operator.
- Verify bằng node script gọi server thật (không đoán): 15/15 case PASS —
  token đúng 5 phần, không response/envelope nào còn field `role`, gallery
  `ownerId` vẫn hoạt động đúng qua `profileId` (không bị ảnh hưởng). Đã
  restart app + curl trực tiếp xác nhận behavior thật trên máy đang chạy.
- Cập nhật `docs/data-contracts.md`, `docs/architecture.md` (2 chỗ còn nhắc
  `role`/`uploaderPin` cũ đã lỗi thời), `band-comm-plan.md` §1 + §12.

### fix(band): mã PIN phòng (4 số) đổi thành mật khẩu phòng chữ+số (2026-09-17)
- PIN 4-8 số chỉ tối đa 10.000 khả năng — không đủ chống brute-force nếu
  không có khoá backoff gánh gần hết việc chặn (lý do y hệt Zoom đổi từ PIN
  sang passcode chữ+số cho meeting). Đổi `room.pin` → `room.password`, charset
  chữ hoa/thường + số (bỏ ký tự dễ nhầm `0/O/1/l/I`), mặc định sinh 6 ký tự
  (~57^6 khả năng), operator vẫn chỉnh tay được 4-12 ký tự.
- Đổi tên nhất quán xuyên suốt: field `room.pin/pinSetAt/pinRequiredWithAccounts`
  → `room.password/passwordSetAt/passwordRequiredWithAccounts`; API field
  `pin` → `password` (`/api/join`, `/api/join-room`); response
  `needsRoomPin` → `needsRoomPassword`; UI "Mã PIN" → "Mật khẩu phòng"
  (sidebar, Settings, comm/mobile — cả label lẫn id phần tử liên quan như
  `#bpPin`→`#bpPassword`, `#roomPin`→`#roomPassword2`).
- **Tương thích ngược không cần migrate tay**: `store.js` vẫn đọc được
  `room.pin`/`pinSetAt`/`pinRequiredWithAccounts` của bản cài cũ (chữ số vốn
  là tập con hợp lệ của chữ+số), tự ghi lại dưới tên field mới ngay lần load
  đầu tiên sau khi cập nhật.
- Test thật: 20 case PASS (config mới, config cũ tự nâng cấp + xoá key cũ
  trên đĩa, validation, luồng `/api/join`/`/api/login`/`/api/join-room` đầy
  đủ với mật khẩu chữ+số) + verify UI thật qua Electron/CDP (sidebar hiển
  thị/tạo lại mật khẩu mới, toggle Settings đổi tên đúng lưu được).

### feat(band): đăng nhập tài khoản trung tâm qua Cloudflare + AWS Cognito (2026-09-17)
- Vấn đề với mô hình cục bộ vừa xong (mục dưới): band member chơi ở nhiều nhà
  thờ khác nhau phải có tài khoản/mật khẩu riêng cho từng máy — không có 1
  danh tính dùng chung. Cân nhắc lại lý do trước đó từ chối Cognito (đòi
  Internet lúc đang họp) — giải quyết được bằng **verify chữ ký JWT OFFLINE
  bằng JWKS cache**: chỉ bước ĐĂNG NHẬP (có mạng ngoài venue, kiểu Zoom) cần
  Internet, lúc đang họp trong LAN không phát sinh request mạng nào để verify.
- Kiến trúc **hybrid, không dồn hết về AWS**: Cloudflare (đã dùng sẵn cho
  `cloud/worker/`) làm hạ tầng chính — Worker mới `cloud/identity/` (deploy
  `identity.worship-official.link`) gọi Cognito CHỈ để xác thực (SigV4 qua
  `aws4fetch`, không Lambda/API Gateway/S3), gửi mail mời qua Resend (không
  SES — gọi `fetch()` thuần, không cần ký SigV4). Xem `cloud/identity-plan.md`
  cho toàn bộ lý do/lịch sử quyết định.
- **Resource thật đã tạo + verify** (không phải mock): Cognito User Pool
  `worship-band-users` + App Client + IAM user phạm vi hẹp (5 action, đúng 1
  User Pool) trên AWS; KV namespace `IDENTITY_RL` + Worker `band-identity`
  trên Cloudflare. AWS access key nằm trong Worker secret
  (`wrangler secret put`), không có trong bất kỳ file repo nào.
- **`cloud/identity/src/worker.js`**: `POST /request-access` (tạo user +
  mật khẩu tạm qua `AdminCreateUser`, gửi mail Resend — luôn trả `{ok:true}`
  dù email đã tồn tại, tránh lộ roster), `POST /login` (2 dạng body: mật khẩu
  thường, hoặc `{session, newPassword}` trả lời challenge
  `NEW_PASSWORD_REQUIRED`), `POST /refresh`. Verify thật bằng Cognito thật:
  tạo → đổi mật khẩu tạm → nhận JWT → refresh, cả 3 case lỗi (sai mật
  khẩu/email lạ/email sai định dạng) đều trả lỗi chung chung như nhau.
- **`src/band-comm/cognito-jwks.js`** (mới, dependency `jose` — dependency
  đầu tiên của `src/band-comm/`): cache JWKS ra `userData/cognito-jwks.json`,
  tự refresh 24h/lần khi có mạng, verify offline bằng cache cũ khi mất mạng.
- **`server.js`**: `store.js` thêm `authMode: 'local'|'cognito'` (mặc định
  `'local'`, không ảnh hưởng bản cài nào chưa đổi). `POST /api/login` nhánh
  `cognito` nhận `{idToken, name, role}` thay vì username/password — verify
  bằng JWKS cache, `profileId = sub` claim (tái dùng nguyên cơ chế `profileId`
  đã có, không sửa gallery/bộ nút cảnh báo). `POST /api/join-room` giữ
  nguyên 100% — fix 1 bug lúc code: nhánh cognito không được gọi
  `accountsStore.findById()` ở bước 2 vì `sub` không tồn tại trong
  `accounts.js`, phải dùng thẳng name/role đã lưu ở `pendingLogins` từ bước 1.
  Test thật bằng JWT thật lấy từ Worker: 16 case PASS gồm cả "ngắt hẳn
  `global.fetch` giữa chừng vẫn login được" (chứng minh không gọi mạng khi đã
  cache) + hồi quy 5 case mô hình cục bộ vẫn đúng.
- **`comm/mobile/`**: `GET /api/mode` thêm `authMode`; màn join thêm
  `#joinCognitoFields` (tên tự khai + email/mật khẩu, gọi thẳng
  Worker — KHÔNG qua LAN server) + bước đổi mật khẩu tạm + nút "Yêu cầu qua
  email". Settings → Media & Band thêm chọn "Kiểu tài khoản" — verify thật
  qua Electron + CDP: toggle đúng UI, `saveConfig` round-trip đúng qua IPC.
- **Domain Resend đã verify xong** (`mail.worship-official.link`, DNS qua
  Cloudflare — 2 CNAME + 1 TXT DKIM), `RESEND_API_KEY` đã set trên Worker
  (`wrangler secret put`). Verify thật đầu-cuối: gọi `/request-access` bằng
  email thật → `AdminCreateUser` tạo tài khoản Cognito thật (xác nhận qua
  `admin-get-user`) → theo dõi Worker log trực tiếp (`wrangler tail`) lúc gọi
  lại, không có lỗi Resend nào — mail mật khẩu tạm gửi thành công. Không còn
  việc nào treo lại từ đợt build tính năng này.
- **Đã biết, chưa làm** (không chặn dùng): chưa có refresh-token tự động ở
  mobile (JWT hết hạn phải đăng nhập lại, cần mạng lúc đó — chấp nhận được
  cho v1).

### feat(band): đăng nhập tài khoản — thay/kèm PIN phòng dùng chung (2026-09-17)
- Yêu cầu: chỉ dùng PIN phòng thì không đủ an toàn (ai biết PIN cũng tự gõ
  tên/vai trò bất kỳ) — muốn operator (laptop) là nơi DUY NHẤT tạo tài khoản
  cho từng thành viên, web chỉ đăng nhập. Đã cân nhắc AWS Cognito, quyết định
  không dùng — cần Internet cho cả bước đăng nhập lẫn "operator tạo tài
  khoản qua Admin API", ngược nguyên tắc LAN-first của Kênh Band (chi tiết:
  `band-comm-plan.md` §11).
- **Mới `src/band-comm/accounts.js`**: `userData/band-comm-accounts.json`
  tách riêng khỏi `band-comm.json` (giống lý do tách gallery). Password hash
  bằng `crypto.scryptSync` (0 dependency) — chỉ chống lộ file trần, KHÔNG
  chống brute-force offline nếu file lộ + password yếu (ghi rõ trong docs,
  không để ai hiểu nhầm hash là đủ). Mật khẩu do operator tự đặt lúc tạo,
  band member không tự đổi được.
- **`server.js`**: `POST /api/login` (username+password) + `POST
  /api/join-room` (bước 2 tuỳ chọn — mã PIN phòng, dùng lại nguyên field
  `room.pin` sẵn có thay vì tạo "mật khẩu phòng" mới) + `GET /api/mode`
  (public, không lộ roster) cho mobile biết vẽ màn nào. **Không có**
  `GET/POST /api/accounts` liệt kê danh sách tài khoản — tránh lộ roster qua
  Cloudflare Tunnel công khai mặc định bật.
  - `profileId` trong token = `account.id` khi đăng nhập qua tài khoản
    (không phải field mới) — mọi cơ chế theo-`profileId` đã có (bộ nút cảnh
    báo, `ownerId` gallery vừa refactor sáng cùng ngày) tự động hoạt động
    đúng khi 1 người dùng nhiều máy, không cần sửa gallery lần nữa.
  - `tempToken` (bước 2) là nonce ngẫu nhiên lưu `Map` RAM riêng
    (`pendingLogins`), KHÔNG đi qua `makeToken()`/`verifyToken()` — fail-
    closed theo cấu trúc (route khác lỡ dùng nhầm tự 401) thay vì dựa vào
    quy ước.
  - Rate-limit brute-force (tái dùng `joinAttempts` đã có) mở rộng khoá theo
    `accountId` cho `/api/login`, bên cạnh khoá theo IP đã có.
  - `/api/join` (luồng PIN phòng cũ, vẫn chạy song song — feature-flag
    `accountsEnabled` mặc định tắt) chặn `profileId` tự khai trùng
    `accounts[].id` thật, tránh 1 client chiếm quyền của 1 tài khoản mà
    không cần đăng nhập.
  - Đổi mật khẩu/khoá/xoá account, hoặc bật/tắt `accountsEnabled`/
    `room.pinRequiredWithAccounts` → `commServer.rotateSecret()` — mọi
    token cũ verify-fail ngay, không cần cơ chế "kick" riêng.
- **`index.html`**: tab "Tài khoản" mới trong Settings → Media & Band —
  danh sách + thêm/đổi mật khẩu/khoá/xoá, cộng 2 toggle (`accountsEnabled`,
  `room.pinRequiredWithAccounts`).
- **`comm/mobile/`**: màn join giờ có 2 chế độ, tự chọn qua `GET api/mode`
  lúc tải trang — PIN phòng + tên tự gõ (mặc định) hoặc đăng nhập tài
  khoản (username+password, thêm màn PIN phòng nếu operator bật).
- Verify: 3 bộ test độc lập, 48/48 PASS — backend (Node, không cần
  Electron): token expiry/brute-force/tempToken fail-closed/profileId
  collision/rotateSecret đều test bằng request HTTP thật vào server thật;
  operator UI (Electron, DOM + IPC thật): tạo/khoá tài khoản qua đúng nút
  bấm thật; mobile UI (Electron load qua HTTP thật vào server thật): cả 3
  luồng (PIN phòng cũ, đăng nhập 1 bước, đăng nhập 2 bước) qua đúng
  input/click thật, không giả lập.

### refactor(band): bỏ "1 người phụ trách ảnh" — ai đã vào phòng cũng thêm được, chỉ tự xoá ảnh mình đăng (2026-09-17)
- Yêu cầu: cơ chế cũ (giành quyền qua `room.uploaderPin`, chỉ 1 người online
  giữ quyền tại 1 thời điểm) khiến cả nhóm phụ thuộc vào đúng 1 người cầm
  điện thoại — người đó thoát app/mất mạng/zombie connection (xem entry
  ngay dưới) là cả nhóm không ai thêm được ảnh hợp âm nữa.
- Đổi mô hình: **mọi client đã join phòng hợp lệ (có token) đều thêm ảnh
  được**. Xoá thì **chỉ được xoá ảnh chính mình đã đăng**, tránh 1 người xoá
  nhầm/cố ý ảnh người khác — so theo `profileId` (định danh ổn định điện
  thoại tự sinh 1 lần, đã có sẵn cho tính năng phục hồi bộ nút cảnh báo),
  không dùng `clientId` (đổi mỗi lần join lại).
- Xoá hẳn (không giữ code chết): route `POST /api/gallery/claim`, field
  `room.uploaderPin`, biến `isUploader`/`hasUploaderPin` phía server + mobile
  + operator sidebar, ô "Mã phụ trách" trong sidebar.
- Đổi token phiên từ 5 phần sang 6 phần để mang thêm `profileId`
  (`clientId.issued.<b64url(name)>.role.<b64url(profileId)>.<hmac>`) —
  `profileId` giờ phải sống sót qua *mọi* lần rebuild client record từ token
  (WS reconnect, request HTTP sau khi RAM server mất client record), không
  chỉ lúc `/api/join` như trước.
- Gallery manifest (`{images:[{id,name}], ...}`) thêm field `ownerId` mỗi
  ảnh; ảnh operator thêm qua sidebar (IPC) có `ownerId: null` — operator vẫn
  luôn xoá được mọi ảnh vì IPC gọi thẳng hàm core, không qua check quyền.
- Mobile: nút "🎼 Hợp âm" và "+ Thêm ảnh" giờ **luôn hiện** cho mọi client
  (bỏ điều kiện "đã bật quyền phụ trách"); nút "Xoá" trên từng ảnh chỉ hiện
  khi `ảnh.ownerId === profileId` của chính điện thoại đó.
- Verify bằng test thật (`node` script gọi server thật qua HTTP/WS, không
  đoán): (a) 2 client khác `profileId` cùng join, cả 2 đều `POST
  /api/gallery/add` thành công; (b) client B thử `POST /api/gallery/remove`
  ảnh của client A → `403`; client A xoá ảnh của chính mình → `200`; (c)
  disconnect + reconnect WS bằng token cũ, `profileId` vẫn giữ nguyên trong
  client record (verify qua vẫn xoá được ảnh mình đã đăng trước đó).

### fix(band): CSP chặn cả upload ảnh lẫn xem qua cloud + fallback setlist cloud (2026-09-17)
- Báo lỗi kèm ảnh chụp DevTools Console: `Content-Security-Policy` của
  `comm/mobile/index.html` chặn cả `blob:` (dùng để nén ảnh qua canvas trước
  khi upload — `downscaleChordImg()`) lẫn domain `api.worship-official.link`
  (ảnh xem qua cloud mới thêm hôm nay).
- Phát hiện thêm khi rà soát toàn bộ điểm kết nối ra ngoài: `connect-src`
  cũng thiếu domain đó — `sendSetlistToCloud()` (M2, fallback gửi setlist
  qua cloud khi LAN lỗi) **nhiều khả năng chưa từng hoạt động trên trình
  duyệt thật** từ lúc thêm, vì mọi test trước giờ chỉ chạy qua Node script
  (không bị CSP áp) chứ chưa qua trình duyệt thật có bật CSP.
- Fix: `img-src` thêm `blob:` + domain Worker; `connect-src` thêm domain
  Worker. Đã rà lại toàn bộ `fetch()`/`<img src>`/`new Image()`/WebSocket
  trong `comm/mobile/app.js` để chắc chắn không còn điểm nào khác bị chặn.
- **Giới hạn công cụ**: không có trình duyệt thật để tự bấm-thử ở môi trường
  này (không có browser automation) — đã sửa đúng theo phân tích CSP, nhưng
  cần bạn tự xác nhận lại trên điện thoại + xem DevTools Console không còn
  dòng đỏ nào về CSP nữa.

### fix(band): zombie WebSocket connection khiến "người phụ trách ảnh" bị kẹt vĩnh viễn (2026-09-17)
- Báo lỗi: sau khi fix upload không báo lỗi, debug trực tiếp trên server thật
  lộ ra nguyên nhân gốc — `POST /api/gallery/claim` trả 409 "Đã có người phụ
  trách ảnh (...) đang online" dù người đó đã rời từ lâu, kéo theo mọi lần
  upload đều 403.
- Nguyên nhân thật: `src/band-comm/ws.js`'s `ping()` trước đây chỉ GỬI frame
  PING, không hề theo dõi PONG có phản hồi hay không. `isAlive()` chỉ dựa vào
  sự kiện TCP `'close'/'error'/'end'` — nếu điện thoại rời mạng đột ngột
  (khoá màn hình lâu, mất sóng, đổi WiFi/4G giữa chừng, app bị kill) mà
  không có gói FIN/RST nào được gửi, OS có thể giữ socket ở trạng thái
  "half-open" rất lâu KHÔNG BAO GIỜ phát sự kiện lỗi — server tưởng client đó
  còn sống mãi mãi. Ảnh hưởng không chỉ upload ảnh mà cả đếm presence
  ("Đang nối: N người" có thể sai).
- Fix: `ping()` giờ tự theo dõi — nếu lần ping TRƯỚC chưa được trả lời (bất
  kỳ dữ liệu nào từ client, không riêng PONG, đều tính là "còn sống") thì
  coi kết nối đã chết, tự đóng ngay thay vì tiếp tục ping vô thời hạn vào
  một socket không ai lắng nghe. Trình duyệt tự trả PONG theo chuẩn WebSocket
  (không cần sửa gì ở `comm/mobile/app.js`).
- Verify thật: mô phỏng client TCP thật bắt tay WebSocket thật rồi cố ý im
  lặng không trả PONG — xác nhận bị phát hiện + đóng đúng sau 2 chu kỳ ping
  (~30s); ca đối chứng (client trả PONG bình thường như trình duyệt thật)
  xác nhận không bị ảnh hưởng gì — PASS cả 2.

### feat(band): ảnh hợp âm mirror lên Cloudflare R2, tự xoá sau 4 ngày (2026-09-17)
- Lý do: band cần xem lại ảnh hợp âm ổn định (tối T6 tập, Chủ nhật mới diễn)
  mà không phụ thuộc Cloudflare Tunnel còn sống lúc đang xem; không cần lưu
  dài hạn — 4 ngày là đủ trải hết chu kỳ tập→diễn.
- `cloud/worker/`: tạo R2 bucket `band-comm-gallery` (bind `GALLERY`), lifecycle
  rule `expire-4d` tự xoá object sau 4 ngày (đặt trên bucket, không cần code
  dọn tay). 3 route mới trên Worker: `POST /gallery` (mirror 1 ảnh), `GET
  /gallery/image/<roomId>/<id>` (phục vụ bytes trực tiếp cho điện thoại),
  `POST /gallery/remove`. Dùng chung `cloudRoomId`/rate-limit/cap kích thước
  8MB với các route đã có.
- `src/band-comm/server.js`: `galleryAdd()`/`galleryRemove()` gọi mirror
  fire-and-forget ngay sau khi thao tác local thành công — không chặn
  response, ảnh vẫn dùng được qua LAN nếu mirror lỗi. **Danh sách ảnh nào tồn
  tại vẫn do local quyết định như cũ** (WS `gallery` envelope), Worker chỉ
  lưu/phục vụ bytes chứ không phải nguồn sự thật.
- `comm/mobile/app.js` (`renderChords()`): `<img>` ưu tiên URL cloud, `onerror`
  tự rớt về URL local nếu cloud lỗi/chưa kịp mirror — không có điểm hỏng đơn.
- Verify thật đầy đủ: (1) upload/xem/xoá trực tiếp qua Worker+R2 — PASS; (2)
  toàn chuỗi thật local→mirror→xem qua cloud→xoá→cloud cũng mất theo — PASS.

### fix(band): upload ảnh hợp âm thất bại âm thầm, không báo lỗi (2026-09-17)
- Báo lỗi: "đã upload nhưng ảnh không hiển thị" — server hoàn toàn bình
  thường (verify thật: file ghi đúng đĩa, manifest đúng), lỗi chỉ ở client.
- Nguyên nhân: `comm/mobile/app.js` gọi `fetch('api/gallery/add').then(r =>
  r.json()).then(renderChords)` — `fetch()` KHÔNG coi status lỗi (403 "không
  phải người phụ trách", 413 quá dung lượng...) là promise reject, nên khi
  server từ chối, code cũ vẫn gọi `renderChords({error:...})` — bị hiểu nhầm
  thành gallery rỗng, không có gì báo cho người dùng biết là đã thất bại.
- Fix: kiểm tra `r.ok` trước khi render, toast đúng lỗi từ server khi thất bại.
- Verify thật bằng server thật: upload khi đang là uploader -> 200 + file
  thật trên đĩa; upload khi KHÔNG phải uploader -> 403 + body `{error}` —
  đúng chính xác ca mà code cũ nuốt mất.

### feat(security): hardening thêm cho API requests (2026-09-17)
- **Token phiên tự hết hạn sau 12h** (`TOKEN_MAX_AGE_MS`, `src/band-comm/server.js`
  `verifyToken()`) — trước đây token sống vô thời hạn tới khi ai đó restart
  server (restart thì MỌI phone mất, không chỉ 1 token bị lộ). Timestamp
  `issued` vốn đã nằm trong token, chỉ chưa bị kiểm tra. Phone bị `401` sau
  12h; `comm/mobile/app.js`'s `scheduleReconnect()` đã tự xử lý đúng case này
  từ trước (xoá token cũ + bung màn hình nhập PIN), không cần sửa gì thêm
  phía mobile. Verify bằng test giả lập đồng hồ (mint token với `issued` giả
  13h trước, xác nhận bị từ chối; 11h trước vẫn được chấp nhận).
- **Rate-limit Cloudflare Worker theo `roomId`** (`cloud/worker/src/worker.js`):
  tối đa 30 lượt ghi (`POST /setlist`, `POST /setlist/ack`)/5 phút/phòng, đếm
  qua KV (`rl:<roomId>:<bucket>`). Worker này dùng chung cho mọi bản cài app
  (không auth thật, chỉ roomId làm namespace) nên trước đây 1 roomId có thể
  gọi liên tục không giới hạn, đốt quota request/KV chung của mọi nhà thờ
  khác. Verify bằng test đếm giả lập: 30 lượt đầu qua, lượt 31+ bị chặn,
  roomId khác không bị ảnh hưởng.
- **Nhắc đổi PIN định kỳ**: `store.js` thêm `room.pinSetAt` (stamp lại mỗi khi
  PIN thật sự đổi giá trị, không đổi khi save các field khác), sidebar hiện
  dòng nhắc màu vàng cạnh Mã PIN sau 7 ngày dùng cùng 1 mã.

### fix(security): stored XSS qua tiêu đề bài trong setlist Kênh Band (2026-09-16)
- `/api/setlist` chỉ `String()` + cắt 200 ký tự cho `item.title`, không lọc
  HTML. Khi `item.id` không khớp bài trong thư viện local,
  `loadSetlistIntoSchedule()` (`index.html`) dùng thẳng `title` chưa escape
  để tạo item Schedule mới → `renderSchedule()` ghi vào `div.innerHTML`
  không qua `escapeHtml()`. Điện thoại đã join (biết PIN, hoặc qua Quick
  Tunnel công khai) có thể chèn HTML/JS chạy trong renderer chính của
  operator — có quyền gọi `window.electronAPI` đầy đủ (đọc/ghi file, xoá bài
  hát, `openExternal`...).
- Fix 2 lớp: `escapeHtml(item.title)` ở điểm render (`index.html:6069`) + lọc
  `<`/`>` phía server trong `/api/setlist` (defense-in-depth). Verify bằng
  test gửi payload `<img onerror>` thật, xác nhận bị strip trước khi tới
  renderer.
- Phát hiện qua `/security-review` — 5 agent review song song + chấm điểm
  tin cậy độc lập cho từng phát hiện, chỉ giữ lại phát hiện ≥8/10; quét
  hardcoded secrets riêng trên toàn bộ lịch sử git — sạch, không có gì cần fix.

### fix(band): 4 vấn đề từ code review PR #5 (2026-09-16)
- **`readJson()` bị treo vĩnh viễn với body quá 12MB** (`src/band-comm/server.js`):
  `req.destroy()` không tham số chỉ phát `'close'`, không phát `'end'`/`'error'`
  — promise cũ không bao giờ resolve, treo request mãi mãi trên `/api/join`
  (endpoint duy nhất không cần xác thực). Fix: thêm listener `'close'` +
  resolve ngay khi vượt giới hạn, có guard chống resolve 2 lần. Verify bằng
  test đơn vị mô phỏng đúng hành vi `destroy()` thật của Node.
- **`spawnSync` làm đứng hình toàn bộ app** (`main.js`, 2 IPC handler
  `band-comm-open-firewall` + `band-comm-tunnel-create`): `spawnSync` chặn cả
  main process Electron (mọi cửa sổ, mọi IPC khác) trong lúc chờ UAC prompt
  (tới 120s) hoặc gọi API Cloudflare. Thêm helper `spawnAsync()` (dựa trên
  `spawn` bất đồng bộ, giữ nguyên shape `{status,stdout,stderr}`) thay thế cả 2
  chỗ.
- **`profileId` không lọc → có thể ghi `__proto__`** (`src/band-comm/store.js`,
  `saveProfile()`): `cur.profiles[profileId] = entry` với `profileId` từ
  client, gửi `"__proto__"` sẽ đổi prototype của object `profiles`. Thêm
  `isSafeProfileId()` chặn `__proto__`/`constructor`/`prototype`, áp dụng cả
  lúc ghi (`store.saveProfile`) lẫn lúc đọc (`/api/join`'s restore-by-id).
- **`datadir.json` ghi bằng `fs.writeFileSync` thô** (`main.js`, tính năng
  chọn nơi lưu dữ liệu): đổi cả 4 chỗ sang `safeWriteSync` (tmp+rename) —
  nhất quán với mọi file dữ liệu khác trong app, tránh việc ghi dở bị ngắt
  quãng làm marker hỏng, âm thầm hỏi lại "chọn nơi lưu" dù user đã chọn rồi.
- **`hasUploaderPin`/`setlistEnabled` bị "đông cứng" từ lúc join** (bug mà 2
  fix trước đó chưa xử lý hết): nếu operator đặt mã phụ trách ảnh SAU KHI điện
  thoại đã join, điện thoại đó không có cách nào biết — reconnect chỉ gọi lại
  `/api/ping`, không gọi lại `/api/join`. Thêm envelope type mới `'room'`
  (`protocol.js`'s `MSG_TYPES`) + `announceRoomConfig()` trong `server.js`
  (mirror `announceGallery()`), gọi từ `main.js` mỗi khi `band-comm-save-config`
  hoặc wizard Named Tunnel đổi `uploaderPin`/`tunnelName`; `comm/mobile/app.js`
  nghe type `'room'` để cập nhật UI ngay không cần rejoin.
- Sửa 2 comment còn ghi "SSE" sót lại từ đợt chuyển sang WebSocket
  (`index.html`, `main.js`).
- Sửa mô tả sai/tự mâu thuẫn về hành vi Quick Tunnel mặc định trong
  `CLAUDE.md`, `docs/architecture.md`, `docs/data-contracts.md` — cả 3 trước
  đây nói tunnelName rỗng = "không tự chạy gì"/"không do main.js spawn", thực
  tế app luôn tự chạy Quick Tunnel mặc định (public URL ngẫu nhiên đổi mỗi
  lần chạy) từ commit `94276e3`.
- Verify: test Node độc lập (không cần Electron) cho cả 4 vấn đề kỹ thuật —
  11/11 PASS; test riêng phát hiện `announceRoomConfig()` ban đầu không gửi
  được vì `makeEnvelope()` tự hạ type lạ về `'system'` — phải thêm `'room'`
  vào `MSG_TYPES` mới hoạt động thật.

### fix(band): bug thứ 2 cùng họ — bấm "Hợp âm" xong section vẫn ẩn (2026-09-16)
- Fix trước chỉ sửa được nút TOGGLE hiện ra; bấm vào thì `renderChords()` tính
  `show = isUploader || (chOpen && ids.length)` — thư viện trống thì `ids.length`
  vẫn = 0 nên `show` vẫn sai dù đã bấm mở, section (chứa nút "Phụ trách ảnh")
  tiếp tục ẩn, `updateUploaderUI()` không bao giờ được gọi.
- Fix: `show = isUploader || (chOpen && (ids.length || hasUploaderPin))`.
- Xoá nút "Âm/rung" ở topbar mobile (`#gearBtn`) theo yêu cầu — sound/vibrate
  giữ nguyên mặc định bật (không còn cách tắt qua UI).
- Verify: bảng chân trị 6 kịch bản (trống+có mã, trống+không mã, đã có ảnh,
  đã có ảnh nhưng chưa bấm mở, đã là uploader×2 trạng thái gallery) — chạy
  đúng biểu thức thật trong code, PASS cả 6.

### fix(band): nút "Hợp âm" bị kẹt vòng lặp không lối ra khi thư viện còn trống (2026-09-16)
- Báo lỗi: join role "người hướng dẫn" chỉ thấy nút Setlist, không thấy chỗ
  upload ảnh hợp âm dù operator đã đặt mã phụ trách.
- Nguyên nhân: `updateChToggle()` (`comm/mobile/app.js`) chỉ hiện nút "🎼 Hợp
  âm" khi `chIds.length || isUploader` — lúc thư viện CÒN TRỐNG và CHƯA AI
  giành quyền phụ trách, cả 2 điều kiện đều sai nên nút không bao giờ hiện.
  Nút "Phụ trách ảnh" (để giành quyền lần đầu) lại nằm BÊN TRONG section chỉ
  mở được bằng cách bấm đúng nút đang bị ẩn đó — kẹt vòng lặp không lối ra,
  không phải do role.
- Fix: thêm `hasUploaderPin` vào điều kiện hiện nút — operator đã bật tính
  năng (đặt mã) thì nút phải hiện để có người bấm vào giành quyền lần đầu,
  không phụ thuộc thư viện đã có ảnh hay chưa.
- Verify thật: server thật với mã phụ trách đã đặt + gallery trống — xác
  nhận `/api/join` trả đúng `hasUploaderPin:true` cùng `gallery.images:[]`.

### fix(band): chống brute force mã PIN + UI đi kèm (2026-09-16)
- `src/band-comm/server.js`: `/api/join` giờ khoá tạm theo IP nguồn sau 5 lần
  sai PIN liên tiếp — 30s → 5 phút → 30 phút tuỳ số lần sai, trả `429` +
  `Retry-After`, không bỏ qua khoá kể cả gõ đúng PIN lúc đang bị khoá. Dọn
  entry cũ mỗi nhịp heartbeat. PIN mặc định chỉ 4 số nên trước đây dò được
  toàn bộ (10.000 khả năng) chỉ bằng vài giây gọi HTTP thô, không có gì chặn.
- `index.html` sidebar: nút 🔄 cạnh "Mã PIN" trong popup Kết nối — tạo PIN mới
  ngay lập tức (xác nhận trước), không cần khởi động lại server; hữu ích nếu
  nghi mã bị dò/lộ.
- `index.html` sidebar: khung "Hỗ trợ kỹ thuật" đổi từ list tĩnh sang
  speech-bubble nổi neo dưới nút 🆘 (tail nhọn chỉ lên nút), không còn chiếm
  chỗ cố định trong popup.

### feat(ui): viết lại Settings modal — sidebar danh mục + tìm kiếm (2026-09-16)
- Thay hẳn Settings cũ (list dài cuộn, style "classic Windows" lệch chuẩn UI
  của `index.html` — docs ghi rõ operator window phải "hiện đại, dark-ish,
  dense") bằng thiết kế mới: sidebar 6 danh mục (Chung / Hiển thị Live / Chữ
  & kiểu mặc định / Media & Band / Phím tắt / Dữ liệu), ô tìm kiếm lọc theo
  `data-search` trên từng dòng, nút chuyển theme (☀️/🌙) ngay trên header áp
  dụng ngay lập tức cho cả app (không cần bấm Lưu).
- Toàn bộ ~20 control giữ nguyên ID + hành vi thật (`openSettings()`/
  `saveSettings()` chỉ đổi 2 chỗ: GPU Acceleration + Tự co chữ chuyển từ
  `<select>` sang toggle switch thật — đọc `.checked` thay vì `.value`).
  Tab "Media & Band" giữ nguyên field Thư mục Media + toàn bộ wizard Named
  Tunnel đã chuyển vào đây trước đó. Tab "Dữ liệu" giữ nguyên đầy đủ công cụ
  Tìm & thay thế hàng loạt (không rút gọn như bản mockup ban đầu).
- Màu sắc đồng bộ với app thật: lấy `primary:#5048e5`/`background-light:
  #f6f6f8`/`background-dark:#121121` từ chính `tailwind.config` của
  `index.html` (không dùng màu vàng/cam của bản mockup gốc).
- CSS scope hoàn toàn dưới `#settings-modal` (biến `--stg-*`), không đụng
  `.win-modal-container` dùng chung với `song-editor-modal`/`shortcuts-modal`.

### fix: cho chọn nơi lưu dữ liệu, không cố định ổ C (2026-09-16)
- Lý do: `app.getPath('userData')` mặc định của Electron luôn ở `%APPDATA%`
  (ổ hệ thống, thường là ổ C) — ổ C đầy (dễ xảy ra khi thêm nhiều ảnh/video
  làm nền) thì app không ghi được gì nữa, coi như không dùng được.
- `main.js`: `applyStoredUserDataLocation()` (chạy trước `app.whenReady()`,
  cần thiết vì `bootstrapGpuAccelerationPreference()` cũng chạy trước ready
  và phải đọc đúng `settings.json` ở vị trí đã redirect) + `promptUserDataLocationIfNeeded()`
  (chạy trong `whenReady()`, an toàn hiện dialog). Lần đầu mở app (chưa có
  dữ liệu) → hỏi chọn thư mục khác hoặc dùng mặc định; lựa chọn ghi vào
  marker `datadir.json` tại vị trí mặc định (vài chục byte, luôn ghi được dù
  ổ C gần đầy). Bản cài cũ đã có `songs.json`/`settings.json` sẵn → im lặng
  coi như đã chọn mặc định, KHÔNG hỏi gì (tránh làm người dùng cũ hoảng vì
  tưởng mất dữ liệu). Thư mục cũ không truy cập được (ổ ngoài rút mất) →
  cảnh báo + tự dùng lại mặc định cho lần chạy đó.
- Verify thật: chạy trên máy đang có dữ liệu sẵn ở ổ C — xác nhận app khởi
  động thẳng, không hiện dialog, marker tự ghi đúng, band-comm/tunnel vẫn
  hoạt động bình thường sau đó.

### fix(ui): chuyển wizard Named Tunnel vào File → Cài đặt + fix Email xuống dòng (2026-09-16)
- Wizard "⚙️ Thiết lập domain riêng tự động" + `#bpTunnelName` chuyển từ popup
  Kết nối (sidebar Kênh Band) sang `#settings-modal` (File → Cài đặt) — tách
  "cấu hình 1 lần" khỏi "thông tin kết nối hằng ngày" (QR/PIN/Public URL vẫn
  ở popup Kết nối). Style đổi theo quy ước classic-Windows của Settings
  (`win-button`, `border-win-border`) thay vì `.bp-btn` của Kênh Band; dùng
  Tailwind `hidden` thay `.bp-hidden` vì phần tử giờ nằm ngoài `#bandPanel`.
  Logic JS không đổi chỗ, chỉ HTML — event listener vẫn hoạt động bình
  thường. `openSettings()` gọi thêm `bandComm.getConfig()` để refresh
  `#bpTunnelName` phòng khi mở Settings trước khi band-comm kịp phát status.
- Bong bóng "🆘 Hỗ trợ kỹ thuật": dòng Email bị xuống dòng do box cố định
  236px không đủ rộng — đổi `width: max-content` + `white-space: nowrap`
  cho từng dòng, box tự giãn theo nội dung dài nhất, mọi dòng luôn 1 hàng.

### feat(band): wizard tự động thiết lập Named Tunnel domain riêng (2026-09-15)
- Sidebar Kênh Band, popup Kết nối: nút "⚙️ Thiết lập domain riêng tự động"
  mở wizard 2 bước — thay thế hoàn toàn việc gõ tay `cloudflared tunnel
  login/create/route dns` trong terminal.
- `main.js`: 3 IPC handler mới — `band-comm-tunnel-check-login` (đọc
  cert.pem), `band-comm-tunnel-login` (spawn login, bắt URL, mở trình
  duyệt, chờ tới khi xong), `band-comm-tunnel-create({name,domain})`
  (create → route dns -f → ghi config.yml → lưu tunnelName+publicUrl →
  syncBandTunnel()). `preload.js` expose cả 3 + event `onTunnelLoginUrl`.
- **Bug tìm thấy + fix qua test thật (cùng họ với bug Quick Tunnel)**:
  `cloudflared tunnel route dns <name> <domain>` bỏ qua tên tunnel truyền
  trên CLI nếu máy đã có `~/.cloudflared/config.yml` từ trước — domain mới
  bị trỏ NHẦM sang tunnel cũ trong config đó. Test thật tái hiện đúng lỗi
  (domain test bị trỏ sang `blessing-band` dù tạo tunnel khác). Fix: mọi
  lệnh wizard dùng `--config <file rỗng riêng>` + `-f` để cô lập + cho phép
  ghi đè.
- Verify thật toàn chuỗi bằng tunnel/domain throwaway: create → route dns
  (đúng tunnel, không bị đè) → config.yml → chạy → domain trả 200 qua
  origin thật — PASS, đã dọn sạch tunnel/DNS test sau khi xong.
- Ghi chú: phát hiện có phiên Claude Code khác đang làm việc song song trên
  cùng repo (thêm nút "Tạo mã PIN mới" trong sidebar) — đã nhắn phối hợp để
  tránh đụng độ, không có xung đột code thực sự xảy ra.

### feat(band): bundle cloudflared + tự động Quick Tunnel mặc định (2026-09-15)
- Lý do: app sắp phân phối cho nhiều nhà thờ khác, không phải ai cũng có
  Cloudflare account/domain/cloudflared cài sẵn — cần zero-setup cho ai cũng
  ra internet được ngay khi mở app.
- `scripts/fetch-cloudflared.js` (mới) — tải binary `cloudflared` chính thức
  (GitHub Releases) vào `vendor/cloudflared/win/`, chạy tự động qua
  `npm run postinstall`; lỗi mạng chỉ cảnh báo, không phá install.
  `.gitignore` thêm `vendor/cloudflared/` (không commit binary).
- `package.json`: `build.win.extraResources` đóng gói binary vào bộ cài.
- `main.js`: `syncBandTunnel()` viết lại — 2 mode `named:<tên>` (như cũ) và
  `quick` (MẶC ĐỊNH khi `tunnelName` rỗng): tự spawn `cloudflared tunnel
  --url http://127.0.0.1:<port>`, tự bắt URL `*.trycloudflare.com` từ
  stdout/stderr, tự lưu vào `publicUrl` — không cần gõ tay. `resolveCloudflaredCmd()`
  ưu tiên binary đóng gói > bản dev > PATH hệ thống.
- **Bug tìm thấy + fix qua test thật**: Quick Tunnel bị `cloudflared` tự nạp
  nhầm `config.yml` mặc định của Named Tunnel (nếu máy có), áp catch-all
  `http_status:404` đè lên `--url` → mọi request qua Quick Tunnel trả 404 dù
  origin sống. Fix: truyền `--config` trỏ file rỗng riêng (`userData/cloudflared-quick.yml`).
- Verify thật đầy đủ: Quick Tunnel tự spawn + tự điền publicUrl + HTTP 200
  qua domain `*.trycloudflare.com` thật; sau đó test hồi quy Named Tunnel
  (`blessing-band`) vẫn hoạt động đúng sau khi refactor chung 1 hàm.

### feat(ui): icon Hỗ trợ kỹ thuật trong sidebar Kênh Band (2026-09-15)
- Popup Kết nối thêm nút "🆘 Hỗ trợ kỹ thuật" → hiện 3 kênh liên hệ (Email,
  Zalo, Facebook) — người dùng tự chọn, không tự động gửi gì cả.
- `main.js`: IPC `open-external` mở link qua `shell.openExternal` (allowlist
  `https:`/`mailto:`), thay vì điều hướng cả cửa sổ renderer.
- `preload.js`: expose `electronAPI.openExternal(url)`.

### fix(band): setlist chỉ bật khi có Named Tunnel (2026-09-15)
- Lý do: app sắp phân phối cho nhiều nhà thờ khác, đa số sẽ dùng Quick Tunnel
  (URL đổi mỗi lần chạy) hoặc chỉ LAN — không có link cố định để band soạn
  setlist từ xa, nên tính năng vô nghĩa/gây hiểu lầm nếu vẫn hiện ra.
- `src/band-comm/server.js`: `setlistEnabled() = !!store.load().tunnelName`,
  áp cho `GET /api/library`, `GET/POST /api/setlist` (404 khi tắt); `POST
  /api/join` trả thêm `setlistEnabled`.
- `comm/mobile/app.js` + `index.html`: nút "📋 Setlist" mặc định `hidden`,
  chỉ hiện khi `setlistEnabled` từ response join.
- Test thật bằng server thật cả 2 nhánh (tunnelName rỗng vs có giá trị) —
  PASS: rỗng → 404 + ẩn nút; có → 200 + hiện nút.

### cloud/worker hardening (2026-09-15)
- Worker `api.worship-official.link` dùng chung cho MỌI bản cài app (không
  auth thật, roomId làm namespace) — thêm cap cứng 40 setlist/phòng (dọn cũ
  nhất trước khi ghi thêm), cắt độ dài field `id` (trước đây không giới hạn),
  chặn sớm mảng `items` > 500 phần tử. Verify thật trên production: cap từ
  45 xuống 41 (soft cap, xê dịch do KV eventually-consistent), id 5000 ký tự
  bị cắt đúng còn 100.
- Domain `worship-official.link`: xác nhận đã bật auto-renew + transfer-lock
  sẵn (hết hạn 2027) — không cần làm thêm cho rủi ro hết hạn/bị cướp domain.

### fix(ui): header Kênh Band đồng bộ style + cảnh báo đỏ khi đóng khung (2026-09-15)
- `.bp-head` (header sidebar Kênh Band, gồm chấm trạng thái + "Kênh Band" + nút
  Kết nối/Bắt đầu-Dừng + ×) đổi sang cùng style với header Schedule/Preview/Live:
  nền `#1e293b`, chữ trắng, bo góc trên `7px`.
  Chấm xanh khi đang kết nối (`.bp-dot.on`) có hiệu ứng lan sóng (vòng tròn giãn
  ra + mờ dần, lặp lại) qua `::after` + `@keyframes bpDotWave`.
- Tab thu gọn (`#bandPanelTab`) khi có **cảnh báo band bấm nút** (khẩn) lúc
  khung đang đóng → chuyển đỏ + hiệu ứng pulse (`@keyframes bpTabPulse`), thay
  vì chỉ badge vàng như trước (dễ bị bỏ sót). Hoạt động thường (setlist…) vẫn
  chỉ hiện badge vàng, không đỏ hoá tràn lan. `bumpUnread(isAlert)` nhận thêm
  cờ để phân biệt 2 mức; xoá cả `has-unread` + `has-alert` khi mở panel.

### M2 — app tự chạy Named Tunnel cùng band-comm (2026-09-15)
- `band-comm.json`: thêm `tunnelName` (rỗng mặc định — không ảnh hưởng máy chưa
  cấu hình cloudflared).
- `main.js`: `syncBandTunnel()`/`stopBandTunnel()` — tự spawn `cloudflared tunnel
  run <tunnelName>` ngay sau khi band-comm server start, tự kill lúc dừng/app
  quit; đổi tên lúc đang chạy tự restart, xoá trắng tự dừng; lỗi (ENOENT, tunnel
  không tồn tại…) chỉ log vào feed sidebar, không chặn LAN.
- Sidebar Kênh Band: thêm ô "Tên Cloudflare Named Tunnel" cạnh Public URL.
- Test cô lập bằng tunnel thật (`blessing-band`): rỗng không spawn, tên sai
  không crash app, tên đúng ra PID thật, gọi lại không trùng, dừng sạch không
  mồ côi tiến trình — cả 5 kịch bản PASS.

### M2 — Named Tunnel: domain cố định thay Quick Tunnel (2026-09-15)
- Tạo Cloudflare Named Tunnel `blessing-band` (`cloudflared tunnel login` → `create` →
  `route dns`), trỏ `blessing.worship-official.link` cố định — không còn URL đổi mỗi
  lần chạy như Quick Tunnel. Config (`%USERPROFILE%\.cloudflared\config.yml`) ingress
  về `127.0.0.1:7071`, credentials không commit vào repo.
- `cloud/tunnel/start-tunnel.bat` — script chạy tunnel (`cloudflared tunnel run
  blessing-band`), thay cho lệnh Quick Tunnel gõ tay trước đây.
- Verify thật: chạy server band-comm thật + tunnel thật, `GET
  https://blessing.worship-official.link/` trả 200 đúng nội dung trang mobile.
- Việc còn lại: đặt Public URL trong sidebar Kênh Band = domain cố định này (1 lần).

### M2 — hộp thư setlist cloud khi laptop tắt hẳn (2026-09-15)
- Hạ tầng mới `cloud/worker/`: Cloudflare Worker + Workers KV (`band-comm-relay`),
  domain riêng `api.worship-official.link` (Route 53 trỏ NS sang Cloudflare, DNS/route
  thật nằm ở Cloudflare; deploy kiểu Custom Domain để tự tạo DNS record). Endpoints
  `POST/GET /setlist`, `POST/GET /setlist/ack`, `GET /health`. Verify thật qua
  `curl`/test script — POST/GET/ack đều PASS trên KV thật.
- `src/band-comm/store.js`: thêm `cloudRoomId` (UUID sinh 1 lần, ổn định qua restart
  và qua nâng cấp từ config cũ chưa có field này — đã test cả 2 kịch bản).
- `src/band-comm/server.js`: `ingestSetlist()` — điểm nhận chung cho setlist từ LAN
  lẫn cloud (idempotent theo `id`, không trùng dù về từ 2 đường). `pollCloud()` chạy
  lúc `start()` (vét hộp thư sau khi laptop mở lại) + định kỳ 60s trong lúc chạy, ack
  lại từng id đã nhận. `POST /api/join` trả thêm `cloudRoomId`.
- `comm/mobile/app.js`: `sendSetlist()` thử LAN trước; lỗi mạng (không phải lỗi
  validate) mới fallback gửi thẳng lên Worker bằng `state.cloudRoomId`. Toast báo rõ
  khi gửi qua đường cloud.
- Còn lại của M2: chuyển Cloudflare Tunnel từ Quick Tunnel sang Named Tunnel gắn
  `band.worship-official.link`.

### M1b — setlist LAN: UI soạn trên điện thoại (2026-09-09)
- `comm/mobile`: nút "📋 Setlist" ở topbar → section soạn: danh sách bài đã chọn
  (nút ↑ ↓ ×), ô tìm bài (khớp không dấu theo tiêu đề + lời), chạm để thêm/bỏ,
  ô tên + nút "Gửi". `GET /api/library` (cache `state.slLibCache` cho lần sau /
  lúc mạng chờn). Draft giữ trong `localStorage` (`state.slDraft`) — không mất khi
  đóng app. Gửi 200 → xoá draft + đóng section; lỗi → giữ draft, báo "máy chiếu
  chưa online" (retry queue = M2/M3).

### M1a — setlist LAN: server + operator nhận (2026-09-09)
- `src/band-comm/server.js`: `createCommServer` nhận thêm `getLibraryIndex` + `onSetlist`.
  - `GET /api/library` → chỉ mục thư viện bài hát `{id,title,lyrics}` (điện thoại chọn bài).
  - `POST /api/setlist {name, items}` → lưu RAM phiên (≤30, idempotent theo `id`), phát `onSetlist`; `items` lọc `type:'song'` ≤60; rỗng → 400. `GET /api/setlist` xem lại.
  - `stop()` xoá `setlists` + `receivedSetlistIds`.
- `main.js`: `getLibraryIndex` (đọc `songs.json` + `migrateItem`), `onSetlist` → `broadcastToRenderers('band-comm-setlist', sl)` + nháy taskbar.
- `preload.js`: `bandComm.onSetlist(cb)`.
- `index.html` sidebar: nhận `onSetlist` → thẻ "📋 Setlist" trong feed với [Xem] (bung danh sách bài) / [Nạp vào Schedule] (xác nhận → **luôn thay thế** `schedule`; bài khớp `id` lấy đủ, không khớp → item tạm).
- Còn M1b: UI soạn setlist trên điện thoại.

### M0 — thư viện ảnh hợp âm: điện thoại upload + xem theo yêu cầu (2026-09-09)
- **Điện thoại upload (người phụ trách ảnh)**:
  - `room.uploaderPin` (4–8 số, đặt ở sidebar operator — ô "Mã phụ trách"). Trống = điện thoại không upload được.
  - `POST /api/gallery/claim {pin}` — giành quyền; chỉ **1 người online** giữ, người cũ offline > 25s bị thay; người thứ 2 → `409`.
  - `POST /api/gallery/add` / `POST /api/gallery/remove` — chỉ người phụ trách. `readJson` nới giới hạn body 1MB → 12MB cho ảnh base64.
  - `POST /api/join` trả thêm `hasUploaderPin`; `getStatus()` trả `uploaderPin` cho sidebar.
  - Mobile: nút "Phụ trách ảnh" (nhập PIN, nhớ trong `localStorage` để tự giành lại sau reconnect) → hiện nút "＋ Thêm ảnh" (nén canvas ≤ 1400px q0.82) + nút "Xoá" trên mỗi ảnh.
- **Xem theo yêu cầu (M0c)**: ảnh hợp âm **không tự hiện** với người xem. Topbar mobile có nút **"🎼 Hợp âm"** (chấm đỏ khi bộ ảnh đổi, ẩn cho tới khi có ảnh) → bấm mới mở khu xem. Người phụ trách vẫn thấy khu này thường trực.
- Sidebar operator: khu "Ảnh hợp âm" tự refresh khi nhận envelope `gallery` (kể cả do điện thoại upload).
- Docs: `docs/data-contracts.md` — cập nhật endpoints gallery + `hasUploaderPin` + `uploaderPin`; sửa "SSE `/api/stream`" → "WebSocket `/api/ws`" cho khớp transport hiện tại.

### UI nâng cấp + thư viện ảnh hợp âm (2026-08-31)
- **Feed operator**: tên người gửi ra **ngoài** bong bóng chat (gọn hơn, dễ nhận ra ai gửi). **Mỗi user một màu** (hash tên → hue pastel) thay vì cam đồng loạt. Cảnh báo band vẫn nhấp nháy (giờ bằng box-shadow nên hợp mọi màu) → bấm = "đã tiếp nhận".
- **Toast operator→điện thoại**: 2s → **3s**, đổi sang **xanh đậm đặc `#1256b8` chữ trắng** — nổi bật hẳn trên theme sáng.
- **Thư viện ảnh hợp âm (P4)**:
  - Operator upload trong popup "Kết nối" (chọn nhiều ảnh → canvas nén cạnh dài ≤ 1400px, JPEG q0.82 → server). Danh sách + nút xoá.
  - Server: `/api/gallery` (manifest) + `/api/gallery/image/:id?token=` (bytes, cache 1 năm); ảnh lưu `band-comm-media/`, manifest ở `band-comm-gallery.json` (không đụng `store.js`); phát envelope `gallery` khi đổi.
  - Điện thoại: khu "Hợp âm" **ngay dưới các nút** (càng nhiều nút, ảnh càng xuống dưới). **Vuốt ngang** đổi ảnh (flex + scroll-snap); **hàng chấm** ở dưới theo dõi vị trí, **bấm chấm** để nhảy tới ảnh đó. Không có ảnh thì khu này ẩn.
  - IPC mới: `bandComm.galleryList / galleryAdd / galleryRemove / galleryReorder`.

### Cloud tunnel: transport SSE → WebSocket (2026-08-31)
- **Nguyên nhân**: đưa kênh ra ngoài LAN qua **Cloudflare Quick Tunnel** — chiều điện thoại→operator (POST) chạy, nhưng chiều operator→điện thoại **không tới**: `cloudflared` (và nhiều reverse proxy) **buffer response SSE**. `--protocol quic` treo, `--protocol http2` trả 502. SSE qua localhost thì bình thường.
- **Fix**: downstream đổi từ SSE sang **WebSocket** — proxy được từng frame nên chạy cả qua tunnel lẫn LAN. Giữ **0 dependency**: WS server tự viết `src/band-comm/ws.js` (handshake RFC 6455 + framing tối giản, chỉ text frame, xử lý mask/continuation/ping-pong/close).
  - `server.js`: bỏ `/api/stream`, thêm `server.on('upgrade')` → `/api/ws?token=&since=<lastId>`; `fanout` gửi JSON qua `ws.send`; ring buffer lưu `env` thay vì frame SSE; heartbeat = WS ping; presence coi WS-alive là online.
  - `comm/mobile/app.js`: `EventSource` → `WebSocket` (`wss:` khi trang https, `ws:` khi http); tự reconnect với backoff + kiểm token (WS không auto-retry như EventSource); track `lastId` làm con trỏ replay. CSP mobile thêm `ws: wss:` vào `connect-src`.
- **Ô "Public URL"** trong sidebar Kênh Band: dán URL cloud (Cloudflare Tunnel / domain) → lưu `band-comm.json` (`publicUrl`), QR encode URL đó. Nút xoay QR: **Public URL → IP LAN → worship.local**. Chuyển Quick Tunnel ↔ Named Tunnel sau này chỉ là dán lại 1 dòng.

### P2.5 UI refinements (2026-08-31)
- **Firewall**: nút "Mở cổng Firewall" giờ tạo rule bằng `netsh` + đọc file kết quả để xác nhận thật (bản cũ báo thành công giả). QR mặc định dùng **địa chỉ IP** (Android Chrome không phân giải `.local`); `worship.local` chỉ là dòng "cố định" + nút đổi.
- **Sidebar**: là dock trái thật (đẩy Schedule/Library sang phải, không đè); **kéo cạnh phải để đổi độ rộng** (nhớ `localStorage`); thu gọn = **tab xanh nhỏ nhô ra** (không còn dải phẳng). Bỏ transition (đơ trong môi trường GPU yếu). Sửa double-tin operator.
- **Sidebar gọn**: phần kết nối (QR + PIN + IP + Firewall...) **thu vào sau nút "Kết nối"**, mặc định chỉ hiện 1 dòng `ip:port · PIN · N người`. Bỏ mọi icon/emoji (tab, pill, feed).
- **Bỏ bảng cảnh báo riêng ở đầu**. Cảnh báo band giờ **là tin nhắn trong feed**: tin đó **nhấp nháy** cho tới khi operator **bấm vào tin = "đã tiếp nhận"** (tự báo người gửi). Không nút, không dedup/đếm, không bước "resolve".
- **Mobile client**: **theme sáng**, **bỏ toàn bộ icon** (nút text-only, bỏ trình chọn emoji), thu gọn khoảng cách. **Bỏ khu "Trao đổi"** (feed) — chỉ còn **toast 2 giây** để không che màn hình. Nút **"Tạo nút" chuyển lên đầu** danh sách.
- `operatorReplies` mặc định bỏ emoji; `store.js` tự lọc emoji khi load.

### P2.5 fixes (2026-08-31)
- **Sidebar là dock thật**: khi mở, body được chừa `padding-left` = bề rộng sidebar (336px) → **không còn đè lên cột Schedule / Library**. Đóng lại còn 22px gutter cho tab.
- **QR mặc định dùng địa chỉ IP** (`http://<ip>:<port>`) — mọi điện thoại mở được ngay. `worship.local` chuyển thành dòng "🔖 lưu lại" + nút **QR: dùng worship.local** để đổi (cho iPhone / Android mới).
- **Nút "🛡️ Mở cổng Firewall"** trong sidebar — thêm inbound-allow rule cho app qua UAC, để điện thoại LAN vào được (nguyên nhân hay gặp: Windows Firewall chặn cổng 7071 + mDNS 5353).
- mDNS: join/gửi multicast trên đúng card LAN (`addMembership` + `setMulticastInterface` theo IP LAN).
- Sửa **double tin**: tin operator gửi đi bị hiện 2 lần trong feed (bản lạc quan + bản echo qua SSE) → bỏ bản echo.

### P2.5 — Auto-start + QR ổn định (2026-08-31)
- **Comm server tự khởi chạy ngầm khi mở app** (không cần bấm "Bắt đầu"). Kết quả báo về sidebar: chạy OK → dòng `Kênh đã sẵn sàng · <URL>` + chấm xanh; lỗi → **hộp lỗi đỏ chi tiết** (`code` / `message` / `port` / gợi ý xử lý) tự bung sidebar + nút **Thử lại**. Cổng cố định (từ `band-comm.json`) — bận thì báo lỗi, không nhảy cổng khác.
- **mDNS `worship.local`** — `src/band-comm/mdns.js` (tự viết, 0 dependency): trả lời truy vấn A cho `<hostname>.local` với IP LAN hiện tại. IP laptop đổi (DHCP) thì QR / bookmark vẫn dùng được.
- **Mã QR trong sidebar** — encoder `qrcode-generator` (MIT) vendor vào `src/band-comm/vendor/`, **không** thêm vào `package.json`. QR mã hoá `http://worship.local:<port>`; dưới QR hiện thêm IP thật `192.168.x.x:<port>` để gõ tay khi máy không resolve `.local`.
- `band-comm.json` thêm `room.hostname` (mặc định `worship`) và `room.uploaderPin` (cho P4).

### P2 — Chuyển kênh operator thành sidebar
- Kênh operator **không còn là cửa sổ Electron riêng** — giờ là **sidebar trắng trong `index.html`**, mở bằng **menu Channel** (kế bên View, `Ctrl+Shift+B`) hoặc tab "💬 Kênh Band" ở mép trái. `bandchat.html` đã xoá; `settings.json → bandChatWindowBounds` không còn dùng.

### P1 (Added)
- **Kênh liên lạc trong mạng cho band & người trình chiếu** (`band-comm-plan.md`):
    - **Comm server** chạy trong main process (`src/band-comm/server.js`): HTTP + SSE, không thêm dependency. Bật/tắt bằng nút "Bắt đầu kênh".
        - Điện thoại vào bằng trình duyệt: URL LAN + mã PIN 4 số → token phiên ký HMAC (name + role nằm trong token nên phone bị sập nền / reload vẫn tự vào lại).
        - SSE có ring buffer + `Last-Event-ID` để nhận bù tin khi rớt mạng; heartbeat 15s; presence 25s.
        - Ưu tiên IP Wi-Fi/LAN thật, đẩy các card ảo (WSL, Hyper-V, VM) xuống cuối; cho operator chọn IP nếu máy có nhiều card.
    - **Mobile client** (`comm/mobile/`): mỗi người **tự tạo bộ nút cảnh báo của riêng mình** (nhãn + icon + nhóm), lưu `localStorage` + backup lên server theo hồ sơ. Không có nút cấu hình sẵn, **không phân loại mức độ** — mọi tin xử lý như nhau, chỉ phân biệt hướng (band / người vận hành). Toast trượt 1 tin/lần, rung + beep tùy chọn.
    - **Bảng cảnh báo gộp** ở cửa sổ Kênh Band: cảnh báo trùng (chuẩn hoá bỏ dấu) gộp thành 1 pill có bộ đếm. Pill mới **nhấp nháy** tới khi operator bấm → **tiếp nhận** (tự gửi "Người vận hành đã tiếp nhận: …" riêng cho từng người đã gửi). Nút **Đã xử lý** phát `resolve` cho mọi máy. Nháy taskbar khi có tin mới lúc cửa sổ khuất.
    - Operator gõ chữ tự do / bấm câu trả lời nhanh gửi cho cả band.
- **IPC mới:** namespace `electronAPI.bandComm` (`start`, `stop`, `getStatus`, `getConfig`, `saveConfig`, `send`, `ackAlert`, `resolveAlert`) + sự kiện `onMessage` / `onPresence` / `onServerStatus` / `onTogglePanel`.

### Thay đổi (Changed)
- `main.js`: khởi tạo + auto-start comm server + mDNS; menu top-level **Channel**; dọn dẹp khi thoát app.
- `preload.js`: expose namespace `bandComm`.
- `package.json`: thêm `comm/**/*` vào `build.files` (đã bỏ `bandchat.html`).

### Ghi chú
- Chưa làm: thư viện ảnh hợp âm (P4 — 1 người upload, xem theo yêu cầu), P3 (nhắm 1 người), P5. Không đụng `src/schema.js`. `settings.json` không thêm khoá mới.

## [1.1.6] - 2026-05-15

### Đã thêm (Added)
- **Giao diện Soạn thảo (Song Editor UI):**
    - Tối giản thanh công cụ: Loại bỏ nhãn chữ dư thừa, chuyển sang các nút icon chuyên nghiệp để tăng không gian làm việc.
    - Thêm trình chọn Media trực tiếp trong thanh công cụ, cho phép gán hình nền riêng cho từng bài hát ngay khi soạn thảo.
    - Tự động hiển thị thumbnail hình nền đã chọn trong danh sách Schedule (Lịch trình).
- **Trình chọn Media (Media Picker):**
    - Giao diện lưới (Grid) 3 cột chuyên nghiệp với tỉ lệ khung hình 4:3 chuẩn.
    - Icon "Play" nổi bật cho các tệp video để dễ dàng phân biệt với ảnh tĩnh.
    - Hiệu ứng hover và tương tác mượt mà hơn khi chọn media.

### Thay đổi (Changed)
- **Cải tiến hiển thị lời bài hát & hợp âm:**
    - Nâng độ cao hợp âm thêm 5px để tránh đè lên các chữ viết hoa (A, G, C...).
    - Rút ngắn khoảng cách dòng (line-height) xuống 1.2 giúp bố cục gọn gàng hơn.
    - Giới hạn tự động cỡ chữ: Đảm bảo lời bài hát tối đa 4 dòng khi có hợp âm và câu tiếp theo (Next Verse) để tránh chồng lấp.
    - Giữ hợp âm và từ đi kèm luôn nằm trên cùng một dòng (no-wrap).
- **Tối ưu hiệu suất:**
    - Danh sách Schedule giờ đây sử dụng ảnh thumbnail tĩnh thay vì nạp toàn bộ video, giúp ứng dụng chạy nhẹ hơn đáng kể.
    - Đồng bộ hóa logic gán background: Ưu tiên background riêng của bài hát, sau đó mới đến background mặc định của hệ thống.

### Đã sửa (Fixed)
- **Lỗi hiển thị Dark Mode:** Cưỡng bức màu chữ đen cho các menu chọn Font và ô nhập liệu trong trình soạn thảo khi ở chế độ tối, giải quyết vấn đề "chữ trắng trên nền trắng".
- **Vị trí "Next Verse":** Hạ thấp vị trí câu tiếp theo xuống sát đáy màn hình để không bao giờ bị đè bởi dòng lyric cuối cùng.
- **Lỗi đồng bộ Schedule:** Sửa lỗi bài hát trong Schedule hiển thị sai hình nền so với lựa chọn trong Editor.

## [1.1.5] - 2026-05-13 (Unreleased)

### Đã thêm (Added)
- Thêm export thư viện bài hát ra JSON từ UI Songs.
- Thêm nút chọn nhanh Sách/Chương cho tab Bible.
- Chia khu vực Media thành danh sách media và screen monitor nội bộ mirror Live.
- Thêm nút bật/tắt monitor nhỏ gọn cho Preview, Live và Media monitor.
- Thêm tùy chọn Settings để cho phép hoặc chặn mở `Screen Live` khi không có màn hình phụ.
- Thêm Bible Version Manager trong tab Bible để quản lý danh sách bản dịch XML đã lưu.
- Thêm công cụ tìm kiếm và thay thế hàng loạt trong Settings cho Songs và Bible XML, có preview số match trước khi áp dụng.
- Thêm tùy chọn `Auto-fit text` trong Settings để tự giảm font khi lời bài hát hoặc câu Kinh Thánh quá dài.
- Bỏ giới hạn cứng `3 dòng` trong phần phím tắt tùy chỉnh và thêm nút `+` để tạo thêm dòng cấu hình phím tắt ngay trong modal.
- Thêm `Style Templates` cạnh `Preview Output`, có `Style mặc định`, `Apply`, `Apply All`, `Manage`, và manager modal để tạo/sửa/xóa preset style.
- Thêm hỗ trợ upload font custom `.ttf`/`.otf` để dùng lại trong template và renderer.
- Thêm nút `ADD NEW SONG` ở footer tab Songs để mở nhanh modal `Edit Song` và nhập thủ công bài hát mới vào thư viện.

### Thay đổi (Changed)
- Ghi nhớ vị trí Live window bền vững hơn bằng `settings.json` khi dùng một màn hình.
- Đồng bộ cơ chế co chữ tự động giữa Editor preview, Preview, Live monitor trong app và cửa sổ `Screen Live`.
- Hỗ trợ lưu style override theo từng schedule item để áp template cho buổi trình chiếu mà không ghi đè style bài gốc trong library.

### Đã sửa (Fixed)
- Ổn định lại logic `Screen Live` khi có màn hình phụ để tránh vòng lặp ép fullscreen gây nhấp nháy liên tục.
- Khi không có màn hình phụ, `Screen Live` giờ neo vào monitor trong app thay vì đè lên danh sách Live slides.
- Khôi phục `index.html` về bản renderer đầy đủ sau khi lần tách module làm file bị cắt dở, gây lỗi cú pháp `Unexpected token '<'` và chặn toàn bộ luồng load Songs, Bible, Media khi mở ứng dụng.
- Nâng cấp tìm kiếm thông minh cho Songs và Bible: chuẩn hóa alias tên riêng (`Jesus`/`Giê-xu`/`Gie-su`, `John`/`Giăng`, `Peter`/`Phi-e-rơ`, `Paul`/`Phao-lô`, `James`/`Gia-cơ`) và ưu tiên kết quả khớp nguyên câu lời bài hát ngay dưới khớp tiêu đề.
- Hoàn thiện snippet tìm kiếm cho Songs và Bible với highlight an toàn theo query không dấu/alias, đồng thời escape HTML để tránh render nội dung độc hại trong kết quả thư viện.
- Thu gọn khung chọn bản dịch Kinh Thánh và bổ sung metadata registry để đổi tên hiển thị, xóa version user, và ẩn version bundled khỏi UI một cách bền vững.
- Sửa false-positive search trong tab Bible khi tìm theo tham chiếu chương như `Giăng 15`, đổi màu highlight sang nền vàng/chữ đỏ, thay nút import header bằng icon, và thay nút import footer bằng action `Add To Schedule`.
- Sửa crash startup ở renderer do dùng biến `editorStyle` trước khi khai báo trong `applySettings()`, vốn làm ngắt chuỗi `DOMContentLoaded` và khiến Songs cùng Media không load dù Bible vẫn còn hoạt động.
- Mở rộng renderer Preview/Live/Screen Live với `boxStyle` để template có thể thêm khung nền, viền và bo góc cho vùng chữ.
- Sửa lỗi lưu `Style Template` không báo lỗi đúng khi ghi file thất bại; giờ `Save Template` trả lỗi rõ ràng thay vì im lặng, và renderer có `try/catch` để hiển thị thông báo.
- Sửa lỗi duplicate khi tạo bài hát mới: nếu đã `Apply` rồi bấm `OK` mà không chỉnh gì thêm thì modal chỉ đóng, không tạo thêm một bản ghi mới.

## [1.0.5] - 2026-05-11

### Đã thêm (Added)
- **Hệ thống (System):** Hiển thị **Phần trăm CPU thực tế** (cập nhật mỗi 3 giây) trên thanh trạng thái thay vì con số tĩnh 14%.
- **Phím tắt (Shortcuts):**
    - Bổ sung phím tắt mặc định mới: `Ctrl+F` (Tìm kiếm), `Ctrl+Enter` (Go Preview), `Ctrl+Shift+Enter` (Go Live), `Ctrl+1/2` (Chuyển Tab), `Ctrl+Alt+1/2` (Chọn Background), `Ctrl+Shift+Q` (Thoát).
    - Phím tắt `Ctrl+Esc` để tắt nhanh màn hình Screen Live.
    - Thêm action **Xóa khỏi Schedule** vào danh sách phím tắt (mặc định phím `Delete`).
- **Tìm kiếm (Search):** Hỗ trợ `Ctrl+A` để chọn tất cả text ngay trong ô tìm kiếm.

### Thay đổi (Changed)
- **Màn hình trình chiếu (Live Window):**
    - Cơ chế hiển thị thông minh: Tự động chiếu **Full Screen** trên màn hình thứ 2 nếu có kết nối.
    - Tự động hiển thị đè lên khung danh sách Slide (Live Panel) ở màn hình chính khi không có màn hình phụ, giúp dễ dàng kiểm tra nội dung tại chỗ.
    - Hỗ trợ kéo thả để di chuyển cửa sổ Live và tự động ghi nhớ vị trí trong suốt phiên làm việc.
    - Cải tiến nút **Clear**: Chỉ xóa phần văn bản (lyrics), vẫn giữ nguyên hình nền đang phát trên Screen Live.
- **Phím tắt (Shortcuts):**
    - Việt hóa toàn bộ nhãn chức năng trong hộp thoại cấu hình phím tắt để thân thiện hơn.
    - Cải tiến phím tắt `Ctrl+F`: tự động focus và bôi đen toàn bộ nội dung ô tìm kiếm để gõ đè nhanh.
    - Refactor logic lưu phím tắt để hỗ trợ danh sách phím mặc định có độ dài linh hoạt.
- **Giao diện (UI):**
    - Đồng bộ cấu trúc 3 ô phím cho cả phím tắt mặc định và tùy chỉnh.
    - Sửa lỗi không xóa trạng thái chọn bài hát khi chuyển đổi giữa tab Bài hát và Kinh Thánh.
- **Tính ổn định (Stability):**
    - Sửa lỗi rò rỉ biến toàn cục trong logic tính toán CPU.
    - Thêm cơ chế bảo vệ (try/catch) cho hệ thống backup dữ liệu tự động.
    - Cải thiện độ chính xác của việc ghi nhớ vị trí cửa sổ Screen Live khi thay đổi cấu hình màn hình.

## [1.0.3] - 2026-05-11

### Đã thêm (Added)
- Hỗ trợ build release cho cả Windows (`nsis`, `portable`) và macOS (`dmg`) trong cùng cấu hình `electron-builder`.
- Chuẩn hóa tên artifact release theo mẫu `Presentation.For.Church.Setup.[version].[ext]`.
- Bổ sung thêm các bản Kinh Thánh XML (VI/EN) để mở rộng nội dung trình chiếu.

### Đã sửa (Fixed)
- Sửa lỗi `Import Media` không phản hồi do callback menu bị nuốt.
- Sửa luồng load video media (MIME type, `playsinline`, autoplay policy) để preview/live ổn định hơn.
- Sửa các trường hợp video hiển thị nền đen dù file đã import.
- Tăng độ ổn định cửa sổ Screen Live với ưu tiên hiển thị và đồng bộ trạng thái foreground.
- Thay icon text fallback bằng nhãn chữ ở các nút chính để không còn hiện slug như `play_arrow`, `upload_file`, `cast`, `play_circle`.
- Rút gọn danh sách font khởi tạo xuống bộ font cơ bản 10-15 font và không chặn startup bằng bước load font hệ thống.

### Thay đổi (Changed)
- Nâng cấp trải nghiệm Bible: truy cập trực tiếp theo chương, chọn bản dịch ngay trong tab Bible, cải tiến tìm kiếm.
- Thêm hệ thống Settings toàn cục (theme, font, cỡ chữ, màu, căn lề, phím tắt) và lưu cấu hình bền vững.
- Đồng bộ cấu trúc dữ liệu/style giữa editor, preview, schedule và live output để giảm lệch trạng thái hiển thị.

## [1.1.5] - 2026-05-11

### Đã thêm (Added)
- Thêm target Windows `portable` bên cạnh installer `nsis`.
- Đổi tên artifact đóng gói theo mẫu `Presentation.For.Church.Setup.[version].[type]`.

### Thay đổi (Changed)
- Đồng bộ cấu hình build để xuất được file `.exe` cho Windows và `.dmg` cho macOS từ cùng một `electron-builder` config.

## [1.1.4] - 2026-05-11

### Đã sửa (Fixed)
- Sửa luồng load video media để thumbnail, preview, live output và Screen Live dùng MIME type đúng và `playsinline`.
- Giới hạn các định dạng video được nạp vào nhóm phát ổn định hơn để giảm trường hợp file hiện nhưng chỉ ra nền đen.
- Loại bỏ lỗi menu action bị nuốt khiến `Import Media` không phản hồi.

### Thay đổi (Changed)
- Đồng bộ lại cách nhận diện video giữa `load-media`, `import-media` và renderer.

## [1.1.3] - 2026-05-11

### Đã sửa (Fixed)
- Sửa menu `Import Media` để callback menu action không bị nuốt và có thể mở hộp thoại import bình thường.
- Cải thiện luồng load video media bằng MIME type đúng, `playsinline`, và autoplay policy phù hợp cho Electron.
- Giới hạn định dạng video vào nhóm phát ổn định hơn để tránh trường hợp file xuất hiện nhưng chỉ hiện nền đen.

### Thay đổi (Changed)
- Đồng bộ lại cách render thumbnail và background video giữa media library, preview, live output và Screen Live.

## [1.1.2] - 2026-05-11

### Đã sửa (Fixed)
- Media loading giờ dùng URL tuyệt đối từ main process, giúp preview, schedule và live output không còn phụ thuộc hoàn toàn vào `app-media://`.
- Background cũ được normalize theo đuôi file để nhận đúng ảnh/video thay vì mặc định về ảnh.
- Screen Live được tăng ưu tiên hiển thị bằng `always-on-top`, `moveTop()`, và kiosk mode khi có màn hình phụ.
- Mỗi lần gửi content/background/clear đều re-assert lại trạng thái luôn nổi của Screen Live.

### Thay đổi (Changed)
- Thêm changelog cho đợt sửa ổn định media và cửa sổ live này.

## [1.1.1] - 2026-05-11

### Đã thêm (Added)
- **Bộ tài liệu vận hành chuẩn:**
    - Thêm `docs/` với các hướng dẫn về architecture, rules, debugging, feature workflow, UI guidelines và data contracts.
    - Thêm skill repo-local để thống nhất quy trình phân tích, debug và mở rộng tính năng.

### Đã sửa (Fixed)
- **Bible parser và selector:**
    - Bổ sung fallback rõ hơn cho XML không có header ngôn ngữ.
    - Hiển thị tên version kèm ngôn ngữ trong selector để dễ nhận biết bản đang dùng.
    - Đồng bộ tên sách theo đúng ngôn ngữ của từng version Kinh Thánh.
- **Giao diện modal Edit Song / Bible / Settings:**
    - Tăng tương phản text, icon, toolbar, input, placeholder và border trên nền trắng.
    - Sửa lỗi font name và các label trong modal bị chìm do kế thừa màu sáng từ shell.

### Thay đổi (Changed)
- **Chuẩn hóa data và hiển thị:**
    - Cập nhật contract style/background, schedule normalization và các helper liên quan để giảm lỗi lệch trạng thái giữa preview, editor và live window.
    - Chuẩn hóa thêm cấu trúc import/export schedule và Bible version metadata.

## [1.1.0] - 2026-05-11

### Đã thêm (Added)
- **Hệ thống Cài đặt (Global Settings):**
    - Thêm mục "Settings" vào menu File của Electron.
    - Hộp thoại Cài đặt hệ thống cho phép tùy chỉnh: Giao diện (Dark/Light), Font chữ mặc định, Kích thước chữ, Màu sắc, Căn lề.
    - Cấu hình phím tắt (Keyboard Shortcuts) cho Slide tiếp theo, Slide trước đó và Xóa màn hình nhanh (Clear).
    - Lưu trữ cài đặt bền vững trong file `settings.json`.
- **Quản lý Media linh hoạt:**
    - Cho phép chọn thư mục Media tùy ý trong Settings.
    - Tự động copy file media vào thư mục đã chọn khi Import.
    - Tự động quét và hiển thị toàn bộ media từ thư mục cấu hình mỗi khi khởi động.
- **Trải nghiệm Kinh Thánh mới (Direct Bible Access):**
    - Liệt kê trực tiếp toàn bộ Chương Kinh Thánh trong thư viện sidebar (tương tự như Bài hát).
    - Thêm ô chọn bản dịch (Version selector) ngay trong tab Bible.
    - Hỗ trợ tìm kiếm nội dung câu gốc trực tiếp từ thanh Search thư viện.
- **Nút Import thông minh:**
    - Tự động chuyển đổi giữa "IMPORT SONG" và "IMPORT BIBLE" tùy theo tab đang chọn.
    - Hỗ trợ import trực tiếp dữ liệu bài hát từ file `.json` và bản dịch Kinh Thánh từ file `.xml`.

### Đã sửa (Fixed)
- **Lỗi hiển thị dữ liệu:** Sửa lỗi cú pháp trong `index.html` gây mất danh sách bài hát và Kinh Thánh.
- **Lỗi lưu trữ Import:** Dữ liệu import hiện đã được ghi đè bền vững vào `songs.json` trong `userData`.
- **Độ tin cậy Bible:** Nâng cấp bộ phân tích XML (Regex) mạnh mẽ hơn, hỗ trợ nhiều định dạng và tự động sửa lỗi cache.
- **Cải tiến tìm kiếm:** Gộp 2 khung tìm kiếm thành 1 khung duy nhất, hỗ trợ tìm kiếm linh hoạt hơn (chứa từ khóa thay vì chỉ bắt đầu bằng).
- **Khôi phục giao diện:** Sửa lỗi vô tình xóa mất hộp thoại chọn Kinh Thánh trong các phiên bản cập nhật trước.

### Thay đổi (Changed)
- **Cơ chế ưu tiên Style:** Cập nhật logic hiển thị để ưu tiên Style riêng của từng bài hát, nếu không có sẽ tự động lấy thông số mặc định từ Settings hệ thống.
- **Dữ liệu bài hát:** Import thành công 286 bài hát từ `data/songs.json` vào cơ sở dữ liệu chính của ứng dụng.

---
*Ghi chú: Phiên bản này tập trung vào tính ổn định của dữ liệu và trải nghiệm người dùng trong việc cấu hình hệ thống.*
