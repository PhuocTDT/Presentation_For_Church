import UIKit

/// Chỉ có trên máy giả lập: .github/workflows/ios.yml đưa kịch bản JavaScript qua biến môi trường và đọc kết quả ở file selftest.json.
enum SelfTest {
    static func run(_ p: Panel) {
        #if targetEnvironment(simulator)
        guard let b64 = ProcessInfo.processInfo.environment["PFC_TEST"], let d = Data(base64Encoded: b64) else { return }
        TvStage.shared.show(fakeTv)
        DispatchQueue.main.asyncAfter(deadline: .now() + 8) {
            p.evaluate(String(decoding: d, as: UTF8.self)) { text in
                try? Data(text.utf8).write(to: Dirs.support("").appendingPathComponent("selftest.json"))
            }
        }
        #endif
    }
    #if targetEnvironment(simulator)
    /// Đứng thay màn TV: một cửa sổ nhỏ ở góc.
    private static let fakeTv: UIWindow = {
        let w = UIWindow(frame: CGRect(x: 0, y: 0, width: 320, height: 180))
        w.windowScene = UIApplication.shared.connectedScenes.first as? UIWindowScene
        w.windowLevel = .alert
        return w
    }()
    #endif
}

#if targetEnvironment(simulator)
extension Panel {
    func evaluate(_ js: String, _ done: @escaping (String) -> Void) {
        guard let w = view.subviews.compactMap({ $0 as? WKWebView }).last else { done("{\"loi\":\"không có trang\"}"); return }
        w.callAsyncJavaScript(js, arguments: [:], in: nil, in: .page) { r in
            switch r { case .success(let v): done(v as? String ?? "null"); case .failure(let e): done(Json.text(["loi": "\(e)"])) }
        }
    }
}
import WebKit
#endif
