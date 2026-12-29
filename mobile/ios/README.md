# App iPad / iPhone

Lớp vỏ viết bằng Swift, mở được bằng **Swift Playgrounds** trên iPad (không cần máy Mac, không cần tài khoản trả phí) hoặc bằng Xcode. Giao diện là `mobile/www`, dùng chung với bản Android; màn TV là `live.html` của desktop.

## Mở bằng Swift Playgrounds

1. Lấy `PresentationForChurch.swiftpm.zip`: Actions → **iPad** → lần chạy mới nhất → Artifacts, hoặc tự tạo:

   ```bash
   node mobile/build-ios.mjs --zip PresentationForChurch.swiftpm.zip
   ```

   Kèm bài hát, Kinh Thánh của `data/` (chỉ cho máy của mình, không chia sẻ): đặt `PFC_CONTENT=1` trước lệnh trên.
2. Chép file vào iPad, chạm vào nó trong app **Tệp** để giải nén.
3. Chạm `PresentationForChurch` để mở bằng Swift Playgrounds, rồi bấm ▶.

Cần iPadOS 16.4 trở lên. TV nối bằng cáp USB-C/Lightning sang HDMI hoặc AirPlay (Phản chiếu màn hình).

## Cấu trúc

| File | Việc |
|---|---|
| `App.swift` | điểm vào, nhận màn hình ngoài |
| `Panel.swift` | bảng điều khiển, các lệnh `{op}` như `MainActivity.java`, chọn và lưu file |
| `Tv.swift` | màn TV |
| `WebContent.swift`, `HttpServer.swift` | trả trang và media qua `http://localhost` |
| `Stores.swift` | media, font, dữ liệu, Keychain |
| `Net.swift` | gọi mạng hộ trang, WebSocket Kênh Band, kho media trên cloud |
| `Obs.swift` | phụ đề OBS |
| `SelfTest.swift` | chỉ có trên máy giả lập, chạy `test/ios-selftest.js` |

- `www.pack` do `mobile/build-ios.mjs` tạo, không commit. Sửa `mobile/www` xong phải chạy lại lệnh này.
- Trang chạy trên `http://localhost` vì YouTube đòi Referer http(s). App khác cũng gọi được localhost nên mọi yêu cầu phải có cookie ngẫu nhiên của lần mở app; giữ kiểm tra này và kiểm tra Host.
- Thêm lệnh `{op}` mới thì thêm ở cả `MainActivity.java` và `Panel.swift`.
- Không dùng các hàm WebKit chỉ có ở Swift (`callAsyncJavaScript` trả `Result`, `evaluateJavaScript(in:in:)`): chúng cần `libswiftWebKit`, máy nào thiếu thì app sập ngay khi mở. Workflow kiểm việc này.
- Khác bản Android: không tải được video YouTube về máy, vì iOS không cho app chạy công cụ ngoài (`window.PFC_IOS` ẩn phần đó).
