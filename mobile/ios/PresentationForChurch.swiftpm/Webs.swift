import WebKit

/// Cài đặt chung cho hai WebView: chỉ mở trang trong app và khung YouTube, video tự chạy được, không cho phóng to.
enum Webs {
    static func make(bridge: String, handler: WKScriptMessageHandler) -> WKWebView {
        let c = WKWebViewConfiguration()
        c.allowsInlineMediaPlayback = true
        c.mediaTypesRequiringUserActionForPlayback = []
        c.dataDetectorTypes = []
        c.userContentController.add(handler, name: "pfc")
        // Cùng tên cầu nối với bản Android để dùng nguyên mobile/www
        let js = "window.PFC_IOS=true;window.\(bridge)={onmessage:null,postMessage:function(s){window.webkit.messageHandlers.pfc.postMessage(String(s))}};"
        c.userContentController.addUserScript(WKUserScript(source: js, injectionTime: .atDocumentStart, forMainFrameOnly: true))
        let w = WKWebView(frame: .zero, configuration: c)
        w.isOpaque = false
        w.allowsLinkPreview = false
        w.scrollView.contentInsetAdjustmentBehavior = .never
        w.scrollView.isScrollEnabled = false
        w.scrollView.bounces = false
        w.scrollView.pinchGestureRecognizer?.isEnabled = false
        return w
    }

    static func allows(_ a: WKNavigationAction) -> Bool {
        guard let u = a.request.url else { return false }
        if a.targetFrame?.isMainFrame == false { return u.scheme == "https" || u.scheme == "about" || WebContent.shared.owns(u) }
        return a.targetFrame != nil && (WebContent.shared.owns(u) || u.absoluteString == "about:blank")
    }
}

extension WKWebView {
    func deliver(_ bridge: String, _ json: String) {
        guard let d = try? JSONSerialization.data(withJSONObject: [json]), let a = String(data: d, encoding: .utf8) else { return }
        evaluateJavaScript("window.\(bridge)&&\(bridge).onmessage&&\(bridge).onmessage({data:\(a)[0]});0", completionHandler: nil)
    }
}

enum Json {
    static func parse(_ s: String?) -> [String: Any]? {
        guard let d = s?.data(using: .utf8) else { return nil }
        return (try? JSONSerialization.jsonObject(with: d)) as? [String: Any]
    }
    /// Giá trị nil được bỏ qua.
    static func text(_ o: [String: Any?]) -> String {
        let clean = o.compactMapValues { $0 }
        guard let d = try? JSONSerialization.data(withJSONObject: clean) else { return "{}" }
        return String(data: d, encoding: .utf8) ?? "{}"
    }
}

struct AppError: LocalizedError {
    let text: String
    init(_ text: String) { self.text = text }
    var errorDescription: String? { text }
    /// Lỗi của hệ thống không đưa cho người dùng đọc, dùng câu thay thế.
    static func text(_ e: Error, _ other: String) -> String { (e as? AppError)?.text ?? other }
}
