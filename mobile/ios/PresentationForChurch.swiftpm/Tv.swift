import UIKit
import WebKit

/// Màn hình ngoài (cáp HDMI hoặc AirPlay) vừa nối hay vừa rút.
final class TvScene: UIResponder, UIWindowSceneDelegate {
    func scene(_ scene: UIScene, willConnectTo session: UISceneSession, options: UIScene.ConnectionOptions) {
        if let s = scene as? UIWindowScene { TvStage.shared.attach(s) }
    }
    func sceneDidDisconnect(_ scene: UIScene) { TvStage.shared.detach(scene) }
    func windowScene(_ s: UIWindowScene, didUpdate old: UICoordinateSpace, interfaceOrientation: UIInterfaceOrientation, traitCollection: UITraitCollection) { TvStage.shared.resized() }
}

/// Mở live.html trên màn hình ngoài. Tắt Screen Live thì màn đó đen, không để lộ bảng điều khiển.
final class TvStage: NSObject, WKScriptMessageHandler, WKNavigationDelegate {
    static let shared = TvStage()
    var onChange: () -> Void = {}
    var onMessage: ([String: Any]) -> Void = { _ in }
    private(set) var isOn = true
    private(set) var isReady = false
    private weak var scene: UIScene?
    private var window: UIWindow?
    private var web: WKWebView?

    var isConnected: Bool { window != nil }
    var size: CGSize { window.map { CGSize(width: $0.bounds.width * $0.traitCollection.displayScale, height: $0.bounds.height * $0.traitCollection.displayScale) } ?? .zero }

    func attach(_ s: UIWindowScene) {
        scene = s
        show(UIWindow(windowScene: s))
    }

    func show(_ w: UIWindow) {
        close()
        let c = UIViewController()
        c.view.backgroundColor = .black
        w.rootViewController = c
        w.isHidden = false
        window = w
        sync()
    }

    func detach(_ s: UIScene) {
        guard s === scene else { return }
        close(); window = nil; scene = nil
        onChange()
    }

    func resized() { onChange() }
    func setOn(_ v: Bool) { isOn = v; sync() }
    func send(_ json: String) { if isReady { web?.deliver("PFCTV", json) } }

    /// Gọi lại khi máy chủ trong app sẵn sàng.
    func sync() {
        if !isOn { close() }
        else if web == nil, let root = window?.rootViewController?.view, let url = WebContent.shared.url("/live.html") {
            let w = Webs.make(bridge: "PFCTV", handler: self)
            w.navigationDelegate = self
            w.backgroundColor = .black
            w.frame = root.bounds
            w.autoresizingMask = [.flexibleWidth, .flexibleHeight]
            root.addSubview(w)
            web = w
            w.load(URLRequest(url: url))
        }
        onChange()
    }

    func reload() { close(); sync() }

    private func close() {
        isReady = false
        guard let w = web else { return }
        web = nil
        w.configuration.userContentController.removeAllScriptMessageHandlers()
        w.stopLoading()
        w.loadHTMLString("", baseURL: nil)   // dừng tiếng ngay
        w.removeFromSuperview()
    }

    func userContentController(_ c: WKUserContentController, didReceive m: WKScriptMessage) {
        guard m.frameInfo.isMainFrame, m.webView === web, let o = Json.parse(m.body as? String) else { return }
        if o["ev"] as? String == "ready" { isReady = true; onChange() }
        onMessage(o)
    }
    func webView(_ w: WKWebView, decidePolicyFor a: WKNavigationAction, decisionHandler: @escaping (WKNavigationActionPolicy) -> Void) { decisionHandler(Webs.allows(a) ? .allow : .cancel) }
    func webViewWebContentProcessDidTerminate(_ w: WKWebView) { if w === web { reload() } }
}
