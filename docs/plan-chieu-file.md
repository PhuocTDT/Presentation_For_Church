# Plan: chiếu ảnh, video, PowerPoint trong app (CHỜ DUYỆT — chưa viết code)

> **2026-12-23:** phần PowerPoint đã **bỏ** theo yêu cầu (dùng rườm rà). Chỉ còn ảnh và video; phần PowerPoint bên dưới là lịch sử.

Mục tiêu: người điều phối xếp mọi thứ vào Schedule và chiếu từ một app, không bật/tắt app ngoài.

## Điều cần biết trước khi chọn

Với PowerPoint, không cách nào cho cả ba thứ cùng lúc:

| Cách | Giữ hiệu ứng + font | Sửa layout/layer trong app | Cần cài PowerPoint |
|---|---|---|---|
| A. App điều khiển PowerPoint đã cài | Đầy đủ | Không (sửa trong PowerPoint) | Có (Windows) |
| B. Xuất mỗi slide thành ảnh | Font giữ, **mất hiệu ứng** | Chỉ chèn thêm chữ đè lên | Để xuất (hoặc LibreOffice, font có thể lệch) |
| C. App tự đọc `.pptx` thành layer | Kém, nhiều slide sẽ vỡ | Có | Không |

Trình soạn slide hiện tại chỉ sửa chữ + nền + hoạt ảnh theo từng slide, **chưa có layer tự do**. Muốn sửa layer kiểu PowerPoint là phải làm một trình soạn mới; mình không đề xuất.

**Đề xuất: A cho PowerPoint (sửa vẫn làm trong PowerPoint, mở bằng một nút trong app), B làm dự phòng cho máy không có PowerPoint. Bỏ C.**

## Các bước (duyệt được từng bước)

### Bước 1 — Ảnh và video

**Đã duyệt và làm xong (2026-12-22).** Xem `docs/data-contracts.md` mục Schedule. Khác plan ở một điểm: phát/dừng/tua/âm lượng nằm ở thanh trên khung LIVE (như YouTube), Screen Monitor để xem trước.
- Mục Schedule mới: `image` (một ảnh hoặc một bộ ảnh, mỗi ảnh là một slide) và `video`.
- Kéo thả file vào Schedule; file được chép vào thư mục media hiện tại (không đổi nơi lưu).
- Ảnh: vừa khung, nền đen, mũi tên chuyển ảnh. Video: phát/dừng/tua/âm lượng ở Screen Monitor (dùng lại thanh điều khiển YouTube).
- Clear, phụ đề OBS và phím tắt hoạt động như với bài hát.
- Ước lượng phạm vi: `index.html`, `live.html`, `main.js`, `preload.js` + test. Rủi ro thấp.

### Bước 2 — Thử nghiệm PowerPoint (làm trước khi cam kết bước 3)
Một bản thử nhỏ trên **máy Windows của nhà thờ**, trả lời ba câu:
1. Điều khiển được (mở, next, previous, nhảy slide, đóng) qua COM automation gọi từ `main.js`?
2. Ép được trình chiếu sang đúng TV?
3. Giữ được hiệu ứng theo từng lần bấm và font?

Môi trường của mình là Linux, không có PowerPoint, nên bước này cần bạn chạy thử.

**2026-12-22:** bản thử đã sẵn ở `scripts/ppt-trial/` (xem `HUONG-DAN.txt`), đang chờ kết quả từ máy nhà thờ. Script nhận lệnh từng dòng qua stdin như app sẽ gửi; việc gọi từ `main.js` làm ở bước 3.

Máy nhà thờ đang mở file bằng **WPS Office**: slide hiện trên TV khoảng nửa giây rồi mất. Bản thử đã thêm bước ghi trạng thái cửa sổ để tìm nguyên nhân; bước 3 phải chạy được với cả WPS lẫn PowerPoint.

### Bước 3 — Mục Schedule `pptx`

**Đã duyệt và làm xong phần code (2026-12-22)**, xem `docs/data-contracts.md` mục Schedule. Mới thử với PowerPoint/WPS **giả lập**; còn chờ chạy thử trên máy nhà thờ: WPS có giữ cửa sổ trên TV, chuyển bước, Clear, chuyển sang bài hát rồi quay lại, nút Sửa, và bản cài đặt (`npm run build:win`).

- Chiếu: app gọi PowerPoint chạy slideshow trên màn chiếu, Next/Previous từ app; chuyển sang mục khác thì tự đóng slideshow và trả lại màn Live.
- Nút "Sửa trong PowerPoint".
- Font: PowerPoint dùng font cài trên máy. Muốn mang sang máy khác thì bật "Embed fonts" khi lưu file.
- An toàn: mở ở chế độ tắt macro, chỉ nhận đường dẫn chọn qua hộp thoại.
- Máy không có PowerPoint: báo rõ và đề nghị cách B (bước 4).

### Bước 4 — Dự phòng bằng ảnh (tuỳ chọn)
Xuất slide thành PNG, chiếu như bước 1, không còn hiệu ứng.

## Cần bạn quyết
1. Đồng ý hướng A + B, bỏ C?
2. Máy chiếu ở nhà thờ là Windows và có PowerPoint (bản nào) không?
3. Có cần sửa layer ngay trong app không? Nếu bắt buộc, đó là một dự án riêng, lớn hơn cả ba bước trên.
4. Duyệt bước 1 trước?
