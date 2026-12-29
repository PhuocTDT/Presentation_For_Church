import UIKit
import WebKit

/// Chỉ có trên máy giả lập: .github/workflows/ios.yml đưa kịch bản JavaScript qua biến môi trường và đọc kết quả ở file selftest.json.
/// Kịch bản báo từng bước bằng lệnh {op:'test'}, nên bị treo giữa chừng vẫn biết đang ở đâu.
enum SelfTest {
    static func start(_ p: Panel) {
        #if targetEnvironment(simulator)
        guard script != nil else { return }
        DispatchQueue.main.asyncAfter(deadline: .now() + 1) { TvStage.shared.show(fakeTv()) }
        DispatchQueue.main.asyncAfter(deadline: .now() + 60) { if !started { run(p) } }   // trang không khởi động được: vẫn chạy để lấy lỗi
        #endif
    }

    /// Trang đã dựng xong (lệnh 'ui').
    static func ready(_ p: Panel) {
        #if targetEnvironment(simulator)
        if script != nil, !started { run(p) }
        #endif
    }

    static func note(_ s: String) {
        #if targetEnvironment(simulator)
        print("[thử]", s); fflush(stdout)
        #endif
    }

    static func write(_ s: String) {
        #if targetEnvironment(simulator)
        if script != nil { try? Data(s.utf8).write(to: Dirs.support("").appendingPathComponent("selftest.json"), options: .atomic) }
        #endif
    }

    #if targetEnvironment(simulator)
    private static var started = false, tv: UIWindow?
    private static let script = ProcessInfo.processInfo.environment["PFC_TEST"].flatMap { Data(base64Encoded: $0) }.map { String(decoding: $0, as: UTF8.self) }

    private static func run(_ p: Panel) {
        started = true
        guard let js = script, let w = p.view.subviews.compactMap({ $0 as? WKWebView }).last else { write(Json.text(["xong": true, "loi": "không có trang"])); return }
        note("trang: \(w.url?.path ?? "-")")
        w.evaluateJavaScript("(async () => {\(js)\n})().catch((e) => PFCHost.postMessage(JSON.stringify({ op: 'test', text: JSON.stringify({ xong: true, loi: String(e) }) })));0") { _, e in
            if let e { write(Json.text(["xong": true, "loi": "\(e)"])) }
        }
    }

    /// Đứng thay màn TV: một cửa sổ nhỏ ở góc.
    private static func fakeTv() -> UIWindow {
        let w = UIWindow(frame: CGRect(x: 0, y: 0, width: 320, height: 180))
        w.windowScene = UIApplication.shared.connectedScenes.first as? UIWindowScene
        w.windowLevel = .alert
        tv = w
        return w
    }
    #endif
}
