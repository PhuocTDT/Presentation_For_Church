import SwiftUI
import UIKit

/// Vỏ iPad/iPhone cho bảng điều khiển ở mobile/www (dùng chung với bản Android). Màn TV mở live.html của desktop.
@main
struct PresentationApp: App {
    @UIApplicationDelegateAdaptor(AppDelegate.self) private var delegate

    var body: some Scene {
        WindowGroup {
            PanelView()
                .ignoresSafeArea()
                .statusBarHidden()
                .persistentSystemOverlays(.hidden)
        }
    }
}

private struct PanelView: UIViewControllerRepresentable {
    func makeUIViewController(context: Context) -> Panel { Panel.shared }
    func updateUIViewController(_ panel: Panel, context: Context) {}
}

final class AppDelegate: NSObject, UIApplicationDelegate {
    func application(_ app: UIApplication, configurationForConnecting session: UISceneSession, options: UIScene.ConnectionOptions) -> UISceneConfiguration {
        let c = UISceneConfiguration(name: nil, sessionRole: session.role)
        if session.role == .windowExternalDisplayNonInteractive { c.delegateClass = TvScene.self }
        return c
    }
}
