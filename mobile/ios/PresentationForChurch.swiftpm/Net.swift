import CryptoKit
import Foundation

/// Gọi mạng hộ trang web (CORS không cho trang gửi X-Admin-Secret). Chỉ tới máy chủ của dự án và oEmbed của YouTube, chỉ các header biết trước.
final class Net: NSObject, URLSessionWebSocketDelegate {
    private static let channel = "channel.worship-official.link", identity = "identity.worship-official.link"
    private static let maxBody = 8 * 1024 * 1024
    private let send: ([String: Any?]) -> Void   // luôn gọi trên luồng giao diện
    private lazy var session: URLSession = {
        let c = URLSessionConfiguration.ephemeral
        c.timeoutIntervalForRequest = 35
        return URLSession(configuration: c, delegate: self, delegateQueue: .main)
    }()
    private var open: [Int: URLSessionWebSocketTask] = [:]
    private var pings: Timer?

    init(send: @escaping ([String: Any?]) -> Void) {
        self.send = send
        super.init()
        pings = Timer.scheduledTimer(withTimeInterval: 30, repeats: true) { [weak self] _ in
            guard let self else { return }
            for (id, t) in self.open { t.sendPing { e in if e != nil { DispatchQueue.main.async { self.gone(id, t, error: true) } } } }
        }
    }

    static func allowed(_ url: String) -> URL? {
        guard let u = URLComponents(string: url), u.scheme == "https" || u.scheme == "wss", u.port == nil || u.port == 443, u.user == nil, u.password == nil else { return nil }
        guard u.host == channel || u.host == identity || (u.host == "www.youtube.com" && u.path == "/oembed") else { return nil }
        return u.url
    }

    private static func request(_ m: [String: Any]) -> URLRequest? {
        guard let u = allowed(m["url"] as? String ?? "") else { return nil }
        var r = URLRequest(url: u)
        if u.host != "www.youtube.com" {
            for (k, v) in m["headers"] as? [String: Any] ?? [:] where ["authorization", "x-admin-secret"].contains(k.lowercased()) { r.setValue(v as? String, forHTTPHeaderField: k) }
        }
        return r
    }

    func fetch(_ m: [String: Any]) {
        let id = m["id"] as? Int ?? 0
        guard var r = Self.request(m) else { fail(id); return }
        if m["method"] as? String == "POST" {
            r.httpMethod = "POST"
            r.httpBody = Data((m["body"] as? String ?? "").utf8)
            r.setValue("application/json", forHTTPHeaderField: "Content-Type")
        }
        session.dataTask(with: r) { [weak self] d, res, _ in
            guard let d, d.count <= Self.maxBody, let code = (res as? HTTPURLResponse)?.statusCode else { self?.fail(id); return }
            self?.send(["ev": "net", "id": id, "status": code, "body": String(decoding: d, as: UTF8.self)])
        }.resume()
    }
    private func fail(_ id: Int) { send(["ev": "net", "id": id, "status": 0, "error": "network"]) }

    // MARK: WebSocket của Kênh Band
    func openSocket(_ m: [String: Any]) {
        let id = m["id"] as? Int ?? 0
        guard (m["url"] as? String ?? "").hasPrefix("wss://\(Self.channel)/"), let r = Self.request(m) else { event(id, "error"); event(id, "close"); return }
        let t = session.webSocketTask(with: r)
        t.maximumMessageSize = 16 * 1024 * 1024
        open[id] = t
        t.resume()
        listen(id, t)
    }
    private func listen(_ id: Int, _ t: URLSessionWebSocketTask) {
        t.receive { [weak self] r in
            DispatchQueue.main.async {
                guard let self, self.open[id] === t else { return }
                switch r {
                case .success(let m): if case .string(let s) = m { self.event(id, "message", s) }; self.listen(id, t)
                case .failure: self.gone(id, t, error: true)
                }
            }
        }
    }
    private func event(_ id: Int, _ type: String, _ data: String? = nil) { send(["ev": "ws", "id": id, "type": type, "data": data]) }
    private func gone(_ id: Int, _ t: URLSessionWebSocketTask, error: Bool) {
        guard open[id] === t else { return }
        open[id] = nil
        t.cancel()
        if error { event(id, "error") }
        event(id, "close")
    }
    func sendSocket(_ id: Int, _ text: String) { open[id]?.send(.string(text)) { _ in } }
    func closeSocket(_ id: Int) { open.removeValue(forKey: id)?.cancel(with: .normalClosure, reason: nil) }
    /// Trang vừa nạp lại: bỏ mọi kết nối cũ.
    func reset() { for id in Array(open.keys) { closeSocket(id) } }

    func urlSession(_ s: URLSession, webSocketTask t: URLSessionWebSocketTask, didOpenWithProtocol p: String?) { if let id = open.first(where: { $0.value === t })?.key { event(id, "open") } }
    func urlSession(_ s: URLSession, webSocketTask t: URLSessionWebSocketTask, didCloseWith c: URLSessionWebSocketTask.CloseCode, reason: Data?) { if let id = open.first(where: { $0.value === t })?.key { gone(id, t, error: false) } }
    func urlSession(_ s: URLSession, task: URLSessionTask, willPerformHTTPRedirection r: HTTPURLResponse, newRequest: URLRequest, completionHandler: @escaping (URLRequest?) -> Void) { completionHandler(nil) }

    // MARK: kho media trên cloud
    private var packTask: URLSessionDownloadTask?
    private var packOn = false

    func stopPack() { guard packOn else { return }; packOn = false; packTask?.cancel() }

    /// File đã có thì bỏ qua, nên dừng rồi tải lại là tiếp phần còn thiếu.
    func startPack(_ token: String, _ files: [[String: Any]], into store: FileStore, stored: @escaping () -> Void) {
        guard !packOn, packTask == nil else { return }
        let items = files.prefix(2000).compactMap { f -> (name: String, key: String, size: Int64)? in
            guard let n = f["name"] as? String, let k = f["key"] as? String, let s = (f["size"] as? NSNumber)?.int64Value, store.valid(n), k.range(of: "^[0-9a-f]{64}$", options: .regularExpression) != nil else { return nil }
            return (n, k, s)
        }
        let total = items.reduce(0) { $0 + $1.size }
        func end(_ state: String, _ error: String? = nil) { packOn = false; packTask = nil; stored(); send(["ev": "pack", "state": state, "error": error]) }
        if items.filter({ !store.has($0.name) }).reduce(0, { $0 + $1.size }) > Dirs.free() - 200 << 20 { end("error", "Máy không đủ chỗ trống"); return }
        packOn = true
        func next(_ i: Int, _ done: Int64) {
            guard packOn else { end("stopped"); return }
            guard i < items.count else { end("done"); return }
            let f = items[i]
            if store.has(f.name) { DispatchQueue.main.async { next(i + 1, done + f.size) }; return }
            if i % 12 == 11 { stored() }
            var r = URLRequest(url: URL(string: "https://\(Self.channel)/media-pack/\(f.key)")!)
            r.setValue("Bearer \(token)", forHTTPHeaderField: "Authorization")
            var clock: Timer?
            // Khối này chạy trên luồng giao diện (delegateQueue); file tạm bị xóa ngay khi nó trả về
            let t = session.downloadTask(with: r) { [weak self] tmp, res, _ in
                clock?.invalidate()
                guard let self else { return }
                let code = (res as? HTTPURLResponse)?.statusCode ?? 0
                guard self.packOn else { end("stopped"); return }
                if code == 401 { end("auth"); return }
                guard code == 200, let tmp else { end("error"); return }
                let keep = tmp.deletingLastPathComponent().appendingPathComponent(UUID().uuidString)
                guard (try? FileManager.default.moveItem(at: tmp, to: keep)) != nil else { end("error"); return }
                DispatchQueue.global().async {
                    let good = Net.sha256(keep) == f.key && (try? store.add(keep, as: f.name, move: true)) != nil
                    try? FileManager.default.removeItem(at: keep)
                    DispatchQueue.main.async { good ? next(i + 1, done + f.size) : end("error", "File tải về bị lỗi: " + f.name) }
                }
            }
            packTask = t
            clock = Timer.scheduledTimer(withTimeInterval: 0.4, repeats: true) { [weak self] _ in
                self?.send(["ev": "pack", "state": "run", "file": i + 1, "files": items.count, "bytes": done + min(f.size, t.countOfBytesReceived), "total": total])
            }
            t.resume()
        }
        next(0, 0)
    }

    static func sha256(_ u: URL) -> String? {
        guard let f = try? FileHandle(forReadingFrom: u) else { return nil }
        defer { try? f.close() }
        var h = SHA256()
        while let d = try? f.read(upToCount: 1 << 20), !d.isEmpty { h.update(data: d) }
        return h.finalize().map { String(format: "%02x", $0) }.joined()
    }
}
