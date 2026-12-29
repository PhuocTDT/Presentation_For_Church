import PhotosUI
import UIKit
import UniformTypeIdentifiers
import WebKit

/// Bảng điều khiển: mở mobile/www trong WebView và làm các lệnh trang gửi xuống ({op: …}), trả lời bằng tin {ev: …}. Danh sách lệnh giống MainActivity.java.
final class Panel: UIViewController, WKScriptMessageHandler, WKNavigationDelegate, UIDocumentPickerDelegate, PHPickerViewControllerDelegate {
    static let shared = Panel()
    private static let maxFont = 40 << 20, maxImport = 300 << 20
    private enum Pick { case media, fonts, files(String), save(String, URL) }

    private let content = WebContent.shared, tv = TvStage.shared, prefs = UserDefaults.standard
    private let io = DispatchQueue(label: "io")
    private var web: WKWebView?
    private var pick: Pick?
    private var tvShowing = false, crashed = false, keyboardPart = 0.0
    private lazy var net = Net { [weak self] in self?.send($0) }
    private lazy var obs = Obs { [weak self] in self?.sendObs() }

    // MARK: khởi động
    override func viewDidLoad() {
        super.viewDidLoad()
        view.backgroundColor = .white
        UIApplication.shared.isIdleTimerDisabled = true   // đang chiếu thì máy không tự tắt màn
        tv.onChange = { [weak self] in self?.sendTv() }
        tv.onMessage = { [weak self] m in
            if m["ev"] as? String == "ready" { self?.tvShowing = false; self?.send(["ev": "tv.ready"]) }
            else if m["ev"] as? String == "yt" { self?.send(m) }
        }
        if prefs.object(forKey: "tvOn") != nil { tv.setOn(prefs.bool(forKey: "tvOn")) }
        let c = NotificationCenter.default
        c.addObserver(self, selector: #selector(keyboard(_:)), name: UIResponder.keyboardWillChangeFrameNotification, object: nil)
        c.addObserver(self, selector: #selector(awake), name: UIApplication.willEnterForegroundNotification, object: nil)
        content.start { [weak self] ok in SelfTest.note("máy chủ: \(ok)"); ok ? self?.load() : self?.noServer() }
        if obs.isOn { obs.start() }
        SelfTest.start(self)
    }

    private func load() {
        web?.removeFromSuperview()
        let w = Webs.make(bridge: "PFCHost", handler: self)
        w.navigationDelegate = self
        w.scrollView.delegate = self
        w.translatesAutoresizingMaskIntoConstraints = false
        w.backgroundColor = .clear
        view.addSubview(w)
        // Bàn phím chỉ đè lên trên, trang không co lại; chỉ chừa mép bo tròn và tai thỏ hai bên
        let s = view.safeAreaLayoutGuide
        NSLayoutConstraint.activate([w.topAnchor.constraint(equalTo: view.topAnchor), w.bottomAnchor.constraint(equalTo: view.bottomAnchor), w.leadingAnchor.constraint(equalTo: s.leadingAnchor), w.trailingAnchor.constraint(equalTo: s.trailingAnchor)])
        web = w
        if let u = content.url("/index.html") { w.load(URLRequest(url: u)) }
        tv.sync()
    }

    private func noServer() {
        let a = UIAlertController(title: "Không mở được ứng dụng", message: "Hãy tắt hẳn ứng dụng rồi mở lại.", preferredStyle: .alert)
        a.addAction(UIAlertAction(title: "Thử lại", style: .default) { _ in self.content.start { $0 ? self.load() : self.noServer() } })
        DispatchQueue.main.async { self.present(a, animated: true) }
    }

    /// iOS đóng các cổng khi app nằm nền: mở lại. Đổi cổng thì địa chỉ trang đổi theo nên phải nạp lại trang.
    @objc private func awake() {
        content.restart { [weak self] same in
            guard let self, !same else { return }
            self.crashed = true
            if self.content.url("/") == nil { self.noServer() } else { self.tv.reload(); self.load() }
        }
        if obs.isOn { obs.start() }
    }

    @objc private func keyboard(_ n: Notification) {
        guard let end = n.userInfo?[UIResponder.keyboardFrameEndUserInfoKey] as? CGRect, let w = web, w.bounds.height > 0, let window = view.window else { return }
        let r = w.convert(window.convert(end, from: window.screen.coordinateSpace), from: window)
        let part = Double(min(1, max(0, w.bounds.intersection(r).height / w.bounds.height)))
        if part == keyboardPart { return }
        keyboardPart = part
        send(["ev": "kb", "open": part > 0, "part": part])
    }

    // MARK: WebView
    func webView(_ w: WKWebView, decidePolicyFor a: WKNavigationAction, decisionHandler: @escaping (WKNavigationActionPolicy) -> Void) { decisionHandler(Webs.allows(a) ? .allow : .cancel) }
    func webView(_ w: WKWebView, didFailProvisionalNavigation n: WKNavigation!, withError e: Error) { SelfTest.note("không nạp được trang: \(e)"); if w === web { noServer() } }
    func webViewWebContentProcessDidTerminate(_ w: WKWebView) { crashed = true; load() }   // mở lại rồi chiếu tiếp mục đang chiếu

    func userContentController(_ c: WKUserContentController, didReceive m: WKScriptMessage) {
        guard m.frameInfo.isMainFrame, m.webView === web, let o = Json.parse(m.body as? String) else { return }
        run(o)
    }

    func send(_ m: [String: Any?]) { web?.deliver("PFCHost", Json.text(m)) }
    private func toast(_ s: String) { send(["ev": "toast", "text": s]) }

    // MARK: lệnh từ trang
    private func run(_ m: [String: Any]) {
        func str(_ k: String) -> String { m[k] as? String ?? "" }
        switch m["op"] as? String {
        case "hello":
            let os = UIDevice.current
            send(["ev": "version", "name": Bundle.main.infoDictionary?["CFBundleShortVersionString"] as? String ?? "", "webview": "\(os.systemName) \(os.systemVersion)", "resume": tvShowing || crashed, "keepTv": tv.isReady && tvShowing])
            crashed = false
            net.reset()
            if let s = SecretBox.get() { send(["ev": "secret", "name": "band", "data": s]) }
            sendFonts(); sendMedia(); sendTv(); sendObs()
            if tv.isReady { send(["ev": "tv.ready"]) }
        case "tv.send":
            guard let msg = m["msg"] as? [String: Any] else { return }
            tvShowing = tv.isReady
            tv.send(Json.text(msg))
        case "tv.on": let on = m["on"] as? Bool ?? true; prefs.set(on, forKey: "tvOn"); tv.setOn(on)
        case "media.pick": choose(.media, photos: true, [.jpeg, .png, .mpeg4Movie, .quickTimeMovie, UTType("org.webmproject.webm")].compactMap { $0 })
        case "media.remove": let n = str("name"), ok = content.media.remove(n); sendMedia(error: ok ? nil : "Không xóa được file", removed: ok ? n : nil)
        case "media.rename":
            let from = str("from"), to = content.media.rename(from, str("to"))
            sendMedia(error: to == nil ? "Không đổi được tên" : nil, renamed: to.map { ["from": from, "to": $0] })
        case "pack.start": net.startPack(str("token"), m["files"] as? [[String: Any]] ?? [], into: content.media) { [weak self] in self?.sendMedia() }
        case "pack.stop": net.stopPack()
        case "font.pick": choose(.fonts, photos: false, [.font])
        case "font.remove": _ = content.fonts.remove(str("name")); sendFonts()
        case "ui": view.backgroundColor = m["dark"] as? Bool == true ? UIColor(red: 24 / 255, green: 34 / 255, blue: 47 / 255, alpha: 1) : .white; SelfTest.ready(self)
        case "test": SelfTest.write(str("text"))
        case "store.put":
            let n = str("name"), d = str("data")
            io.async { do { try self.content.docs.put(n, d) } catch { DispatchQueue.main.async { self.toast("Không lưu được: bộ nhớ đầy") } } }
        case "store.remove": let n = str("name"); io.async { self.content.docs.remove(n) }
        case "secret.put": if !SecretBox.put(str("data")) { toast("Không lưu được phiên đăng nhập") }
        case "net": net.fetch(m)
        case "ws.open": net.openSocket(m)
        case "ws.send": net.sendSocket(m["id"] as? Int ?? 0, str("text"))
        case "ws.close": net.closeSocket(m["id"] as? Int ?? 0)
        case "file.pick": let k = str("kind"); choose(.files(k), photos: k == "image", k == "image" ? [.image] : [.data])
        case "file.done": clearImports()
        case "file.forget": prefs.removeObject(forKey: "schedule")
        case "file.save": save(str("kind"), str("name"), str("data"))
        case "open": if let u = URL(string: str("url")), u.scheme == "https" || u.scheme == "mailto" { UIApplication.shared.open(u) { if !$0 { self.toast("Không mở được liên kết") } } }
        case "share": popover(UIActivityViewController(activityItems: [str("text")], applicationActivities: nil))
        case "obs.text": obs.setText(m)
        case "obs.set": obs.set(m); if m["on"] != nil { sendObs() }
        case "obs.newkey": obs.newKey(); sendObs()
        default: break
        }
    }

    private func sendTv() { let s = tv.size; send(["ev": "tv", "connected": tv.isConnected, "on": tv.isOn, "ready": tv.isReady, "name": tv.isConnected ? "HDMI/AirPlay" : "", "w": Int(s.width), "h": Int(s.height)]) }
    private func sendObs() { send(obs.status) }
    private func sendFonts(error: String? = nil) { send(["ev": "fonts", "files": content.fonts.list(), "error": error]) }
    private func sendMedia(error: String? = nil, renamed: [String: String]? = nil, removed: String? = nil) { send(["ev": "media", "files": content.media.list(), "error": error, "renamed": renamed, "removed": removed]) }

    // MARK: chọn file
    /// iPad đòi biết hộp mọc ra từ đâu; đặt ở giữa màn.
    private func popover(_ v: UIViewController) {
        v.popoverPresentationController?.sourceView = view
        v.popoverPresentationController?.sourceRect = CGRect(x: view.bounds.midX, y: view.bounds.midY, width: 0, height: 0)
        v.popoverPresentationController?.permittedArrowDirections = []
        present(v, animated: true)
    }

    private func choose(_ p: Pick, photos: Bool, _ types: [UTType]) {
        guard presentedViewController == nil else { return }
        let files = {
            let v = UIDocumentPickerViewController(forOpeningContentTypes: types)
            if case .files(let k) = p { v.allowsMultipleSelection = k != "schedule" && k != "backup" } else { v.allowsMultipleSelection = true }
            v.delegate = self
            self.pick = p
            self.present(v, animated: true)
        }
        guard photos else { files(); return }
        let en = (Json.parse(content.docs.get("opts").map { String(decoding: $0, as: UTF8.self) })?["lang"] as? String) == "en"
        let a = UIAlertController(title: en ? "Import from" : "Nhập từ", message: nil, preferredStyle: .alert)
        a.addAction(UIAlertAction(title: en ? "Photos" : "Thư viện ảnh", style: .default) { _ in
            var c = PHPickerConfiguration()
            c.selectionLimit = 0
            c.preferredAssetRepresentationMode = .compatible   // HEIC, HEVC đổi sang JPEG, H.264 để bản Windows mở được
            if case .files = p { c.filter = .images } else { c.filter = .any(of: [.images, .videos]) }
            let v = PHPickerViewController(configuration: c)
            v.delegate = self
            self.pick = p
            self.present(v, animated: true)
        })
        a.addAction(UIAlertAction(title: en ? "Files" : "Tệp", style: .default) { _ in files() })
        a.addAction(UIAlertAction(title: en ? "Cancel" : "Hủy", style: .cancel))
        present(a, animated: true)
    }

    func documentPickerWasCancelled(_ c: UIDocumentPickerViewController) {
        if case .save(_, let tmp) = pick { try? FileManager.default.removeItem(at: tmp); send(["ev": "saved", "ok": false]) }
        pick = nil
    }

    func documentPicker(_ c: UIDocumentPickerViewController, didPickDocumentsAt urls: [URL]) {
        guard let p = pick, !urls.isEmpty else { return }
        pick = nil
        switch p {
        case .media: io.async { self.importAll(urls.map { ($0, $0.lastPathComponent) }, self.content.media) }
        case .fonts: io.async { self.importAll(urls.map { ($0, $0.lastPathComponent) }, self.content.fonts) }
        case .files(let kind): io.async { self.copyForPage(urls.map { ($0, $0.lastPathComponent) }, kind) }
        case .save(let kind, let tmp):
            try? FileManager.default.removeItem(at: tmp)
            if kind == "schedule" { remember(urls[0]) }
            send(["ev": "saved", "ok": true, "name": urls[0].lastPathComponent])
        }
    }

    func picker(_ v: PHPickerViewController, didFinishPicking results: [PHPickerResult]) {
        v.dismiss(animated: true)
        guard let p = pick, !results.isEmpty else { pick = nil; return }
        pick = nil
        let dir = Dirs.cache("photos-" + UUID().uuidString)
        io.async {
            var got: [(URL, String)] = []
            for (i, r) in results.enumerated() {
                self.progress(i + 1, results.count)
                let types = [UTType.jpeg, .png, .mpeg4Movie, .quickTimeMovie, .movie, .image].map(\.identifier)
                guard let t = types.first(where: { r.itemProvider.hasItemConformingToTypeIdentifier($0) }) else { continue }
                let wait = DispatchSemaphore(value: 0)
                _ = r.itemProvider.loadFileRepresentation(forTypeIdentifier: t) { u, _ in
                    if let u {   // file tạm chỉ sống tới khi khối này xong
                        let to = dir.appendingPathComponent("\(i)." + u.pathExtension)
                        if (try? FileManager.default.copyItem(at: u, to: to)) != nil { got.append((to, u.lastPathComponent)) }
                    }
                    wait.signal()
                }
                wait.wait()
            }
            if case .files(let kind) = p { self.copyForPage(got, kind) } else { self.importAll(got, self.content.media, failed: results.count - got.count) }
            try? FileManager.default.removeItem(at: dir)
        }
    }

    private func progress(_ i: Int, _ n: Int) { let t = n > 1 ? "Đang nhập \(i)/\(n)…" : "Đang nhập…"; DispatchQueue.main.async { self.send(["ev": "media.progress", "text": t]) } }

    /// File ngoài vùng của app phải xin quyền đọc trước.
    private func reading<T>(_ u: URL, _ work: () throws -> T) rethrows -> T {
        let ok = u.startAccessingSecurityScopedResource()
        defer { if ok { u.stopAccessingSecurityScopedResource() } }
        return try work()
    }
    private static func size(_ u: URL) -> Int { (try? u.resourceValues(forKeys: [.fileSizeKey]))?.fileSize ?? 0 }

    private func importAll(_ files: [(URL, String)], _ to: FileStore, failed: Int = 0) {
        var error: String? = failed > 0 ? "File: Không đọc được file" : nil
        for (i, f) in files.enumerated() {
            progress(i + 1, files.count)
            do {
                try reading(f.0) {
                    let n = Self.size(f.0)
                    if to === content.fonts, n > Self.maxFont { throw AppError("File quá lớn") }
                    if Int64(n) > Dirs.free() - 200 << 20 { throw AppError("Máy không đủ chỗ trống") }
                    try to.add(f.0, as: f.1)
                }
            } catch let e { error = "\(f.1): " + AppError.text(e, "Không đọc được file") }
        }
        let err = error
        DispatchQueue.main.async {
            if to === self.content.fonts { self.send(["ev": "media.progress", "text": ""]); self.sendFonts(error: err) } else { self.sendMedia(error: err) }
        }
    }

    // MARK: file để trang đọc (bài hát, Kinh Thánh, Schedule…) và file trang lưu ra
    private func clearImports() { for f in (try? FileManager.default.contentsOfDirectory(at: content.imports, includingPropertiesForKeys: nil)) ?? [] { try? FileManager.default.removeItem(at: f) } }

    private func copyForPage(_ files: [(URL, String)], _ kind: String) {
        clearImports()
        var out: [[String: Any]] = [], error: String?
        for (i, f) in files.prefix(200).enumerated() {
            do {
                try reading(f.0) {
                    let n = Self.size(f.0)
                    if n > Self.maxImport { throw AppError("File quá lớn") }
                    try FileManager.default.copyItem(at: f.0, to: content.imports.appendingPathComponent(String(i)))
                    out.append(["name": f.1, "size": n, "url": "/import/\(i)"])
                    if kind == "schedule" { remember(f.0) }
                }
            } catch let e { error = "\(f.1): " + AppError.text(e, "Không đọc được file") }
        }
        let list = out, err = error
        DispatchQueue.main.async { self.send(["ev": "files", "kind": kind, "files": list, "error": err]) }
    }

    /// Nhớ file Schedule đang mở để "Lưu" ghi đè đúng nó.
    private func remember(_ u: URL) {
        let b = reading(u) { try? u.bookmarkData() }
        if let b { prefs.set(b, forKey: "schedule") } else { prefs.removeObject(forKey: "schedule") }
    }

    private func save(_ kind: String, _ name: String, _ data: String) {
        var old = false
        if kind == "schedule.again", let b = prefs.data(forKey: "schedule"), let u = try? URL(resolvingBookmarkData: b, bookmarkDataIsStale: &old), reading(u, { (try? Data(data.utf8).write(to: u)) != nil }) {
            send(["ev": "saved", "ok": true, "name": u.lastPathComponent])
            return
        }
        // Tên do trang đặt có thể chứa ký tự không dùng được trong tên file
        let clean = String(name.components(separatedBy: CharacterSet(charactersIn: "/\\:").union(.controlCharacters)).joined(separator: " ").prefix(120))
        let tmp = Dirs.cache("save").appendingPathComponent(clean.isEmpty ? "file" : clean)
        guard presentedViewController == nil, (try? Data(data.utf8).write(to: tmp)) != nil else { send(["ev": "saved", "ok": false, "error": "Không lưu được file"]); return }
        pick = .save(kind == "schedule.again" ? "schedule" : kind, tmp)
        let v = UIDocumentPickerViewController(forExporting: [tmp], asCopy: true)
        v.delegate = self
        present(v, animated: true)
    }
}

extension Panel: UIScrollViewDelegate {
    /// Trang tự đẩy ô đang gõ lên khỏi bàn phím; không cho WebKit cuộn cả trang thêm lần nữa.
    func scrollViewDidScroll(_ s: UIScrollView) { if s.contentOffset != .zero { s.contentOffset = .zero } }
}
