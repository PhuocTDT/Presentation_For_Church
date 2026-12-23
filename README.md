# Presentation For Church

Ứng dụng Electron trình chiếu cho nhà thờ — quản lý bài hát, Kinh Thánh (Tiếng Việt), media, lịch trình thờ phượng, và kênh liên lạc thời gian thực cho ban nhạc (qua Internet).

## Tính năng

**Trình chiếu**
- Quản lý thư viện bài hát (thêm, sửa, xóa); hộp Edit Song hỗ trợ định dạng theo vùng chữ (màu, cỡ, font, viền, bóng), nền vệt cọ/marker và hoạt ảnh
- Tra cứu Kinh Thánh Tiếng Việt, import thêm bản dịch XML
- Quản lý media (ảnh, video) làm background
- Lịch trình thờ phượng (Schedule) với drag & drop, lưu/mở file `.bcsch`
- Trình chiếu trực tiếp qua cửa sổ Live (HDMI/VGA), tự chuyển sang TV khi cắm vào; một màn hình thì hiện khung nhỏ. Style Templates + custom font
- Phụ đề dưới cho OBS khi phát trực tiếp (nút **OBS** ở khung Live): Browser Source nền trong suốt, cùng nội dung với màn chiếu
- Tùy chỉnh font, màu sắc, kích thước, khung chữ, tự động fit text khi tràn khung
- File PowerPoint trong Schedule (Windows, cần PowerPoint hoặc WPS Office): chiếu từng slide trên Screen Live và chuyển slide ngay trong app; tích "Giữ hiệu ứng" (cần hai màn hình) để PowerPoint/WPS trình chiếu kèm hiệu ứng và phông
- Video YouTube trong Schedule (thử nghiệm, cần Internet): xem trước ở Screen Monitor rồi chiếu từ mốc bất kỳ, hoặc chỉ phát nhạc
- Chọn giao diện (8 kiểu), ngôn ngữ Việt/Anh

**Kênh Band (liên lạc thời gian thực)**

Sidebar `#bandPanel` bên trong `index.html` (menu **Channel** hoặc `Ctrl+Shift+B`), kết nối điện thoại của ban nhạc/trưởng nhóm thờ phượng với máy vận hành. Kênh Band cần Internet; phần trình chiếu chạy offline:

- Mỗi người có bộ nút cảnh báo riêng trên điện thoại (có sẵn vài nút mặc định, sửa/xóa được; không có mức độ ưu tiên) — bấm 1 chạm để báo, ví dụ "guitar nhỏ quá", "mic rè", "đổi bài", "chữ khó đọc vì nền"
- Operator thấy cảnh báo dồn về feed, bấm vào tin nhắn là xác nhận đã tiếp nhận (không cần nút riêng); operator cũng gõ trả lời tự do
- Toast đẩy về điện thoại, tự ẩn sau 2–3s, không có khung chat che màn hình
- Thư viện ảnh hợp âm: thành viên nào cũng thêm được ảnh (chỉ tự xóa ảnh mình đăng), cả nhóm xem theo yêu cầu (vuốt ngang + dot pager), operator cũng quản lý được từ sidebar
- Soạn setlist và bài hát mới ở trang `/setlist/` (xem trước slide, lịch sử đã gửi), gửi về operator để nạp vào Schedule; nếu máy vận hành đang tắt, tin nhắn setlist được giữ tạm trên một relay cloud (Cloudflare Worker) rồi đồng bộ lại khi máy mở lên
- Không có server nào chạy trên máy operator: cả máy operator lẫn điện thoại đều kết nối ra relay trên Cloudflare (`channel.worship-official.link`), nên ban hát vào được từ bất kỳ mạng nào (Wi-Fi hay 4G). Operator đăng nhập tài khoản trước khi dùng Kênh Band; mã QR được tạo ngay trên máy.
- Phần mềm **không kèm sẵn** bài hát, Kinh Thánh hay ảnh/video nền: người dùng tự nhập theo `templates/import/HUONG-DAN-NHAP-DU-LIEU.md` (menu File → Tải file mẫu định dạng nhập dữ liệu).

Chi tiết kiến trúc và giao thức: xem `docs/architecture.md`, `docs/data-contracts.md`.

## Git Clone Project
```bash
git clone https://github.com/PhuocTDT/Presentation_For_Church.git
```

## Cài đặt và chạy

```bash
cd Presentation_For_Church
npm install
npm start
```

### Build cài đặt

```bash
npm run build        # build cả Windows + macOS
npm run build:win    # chỉ Windows (nsis + portable)
npm run build:mac    # chỉ macOS (dmg)
```

### Xử lý lỗi thường gặp

**1. Lỗi timeout khi `npm install` (ETIMEDOUT):**
Nếu bạn gặp lỗi mạng khi cài đặt, hãy thử sử dụng registry mirror tại Việt Nam/Châu Á:
```bash
npm install --registry=https://registry.npmmirror.com
```

**2. Lỗi không tìm thấy package.json (ENOENT):**
Hãy chắc chắn bạn đã vào đúng thư mục dự án trước khi chạy lệnh:
```bash
cd Presentation_For_Church
```

## Yêu cầu

- [Node.js](https://nodejs.org/) (v18+)

## Tài liệu chuẩn

Các tài liệu vận hành và quy ước phát triển nằm trong `docs/`:

- `docs/README.md` - trang mục lục
- `docs/architecture.md` - kiến trúc và luồng dữ liệu
- `docs/rules.md` - quy tắc làm việc bắt buộc
- `docs/debugging-playbook.md` - quy trình debug
- `docs/feature-workflow.md` - quy trình thêm tính năng
- `docs/ui-guidelines.md` - chuẩn giao diện
- `docs/data-contracts.md` - chuẩn dữ liệu và migration
- `band-comm-plan.md` - kế hoạch gốc của Kênh Band (lịch sử, kiến trúc LAN cũ)
- `changelog.md` - lịch sử thay đổi
