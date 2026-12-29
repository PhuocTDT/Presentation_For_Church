import Foundation
import Network

/// Phụ đề dưới cho OBS, cùng trang với bản desktop (src/obs). OBS chạy ở máy khác nên phải nghe trên Wi-Fi: mọi đường dẫn nằm sau
/// /<mã ngẫu nhiên>/, chỉ GET, chỉ file có sẵn, Host phải là địa chỉ IP (chặn DNS rebinding), không CORS.
final class Obs {
    private static let keyChars = Array("abcdefghjkmnpqrstuvwxyz23456789"), maxClients = 8
    private static let csp = "default-src 'none'; script-src 'self'; style-src 'self' 'unsafe-inline'; font-src 'self'; connect-src 'self'; base-uri 'none'; form-action 'none'"
    private let onChange: () -> Void, prefs = UserDefaults.standard, lock = NSLock()
    private var clients: [NWConnection] = [], state = "{}", key = ""
    private var text = "", font = "", error = ""
    private var ping: Timer?
    private lazy var server = HttpServer(ports: Array(17321...17326), local: false) { [unowned self] in self.handle($0) }

    init(onChange: @escaping () -> Void) {
        self.onChange = onChange
        prefs.register(defaults: ["obsSize": 28, "obsBand": 64])
        key = prefs.string(forKey: "obsKey") ?? ""
        if key.count != 10 { newKey() }
    }

    var isOn: Bool { prefs.bool(forKey: "obsOn") }

    func newKey() {
        let k = String((0..<10).map { _ in Self.keyChars.randomElement()! })
        lock.lock(); key = k; let old = clients; clients = []; lock.unlock()
        old.forEach { $0.cancel() }
        prefs.set(k, forKey: "obsKey")
    }

    func set(_ m: [String: Any]) {
        if let v = m["size"] as? Int { prefs.set(min(250, max(8, v)), forKey: "obsSize") }
        if let v = m["bandOpacity"] as? Int { prefs.set(min(100, max(0, v)), forKey: "obsBand") }
        if let on = m["on"] as? Bool { prefs.set(on, forKey: "obsOn"); on ? start() : stop() }
        update()
    }
    func setText(_ m: [String: Any]) { text = String((m["text"] as? String ?? "").prefix(8000)); font = String((m["fontFamily"] as? String ?? "").prefix(120)); update() }

    /// Cũng dùng khi quay về app: iOS đã đóng cổng lúc app nằm nền.
    func start() {
        stop()
        update()
        server.start { [weak self] p in
            guard let self else { return }
            self.error = p == nil ? "Không mở được cổng phụ đề: \(17321)" : ""
            self.ping = Timer.scheduledTimer(withTimeInterval: 10, repeats: true) { [weak self] _ in self?.write(": ping\n\n") }
            self.onChange()
        }
    }
    func stop() {
        ping?.invalidate(); server.stop()
        lock.lock(); let old = clients; clients = []; lock.unlock()
        old.forEach { $0.cancel() }
        onChange()
    }

    var status: [String: Any?] {
        lock.lock(); let n = clients.count, k = key; lock.unlock()
        let ip = Self.address(), url = ip == nil || server.port == 0 ? "" : "http://\(ip!):\(server.port)/\(k)/"
        return ["ev": "obs", "on": isOn, "url": url, "clients": n, "error": error, "size": prefs.integer(forKey: "obsSize"), "bandOpacity": prefs.integer(forKey: "obsBand")]
    }

    private func update() {
        let s = Json.text(["text": text, "fontFamily": font, "size": prefs.integer(forKey: "obsSize"), "bandOpacity": prefs.integer(forKey: "obsBand")])
        lock.lock(); state = s; lock.unlock()
        write("data: \(s)\n\n")
    }
    private func write(_ s: String) {
        lock.lock(); let all = clients; lock.unlock()
        for c in all { c.send(content: Data(s.utf8), completion: .contentProcessed { [weak self] e in if e != nil { self?.drop(c) } }) }
    }
    private func drop(_ c: NWConnection) {
        c.cancel()
        lock.lock(); let had = clients.count; clients.removeAll { $0 === c }; let left = clients.count; lock.unlock()
        if left != had { DispatchQueue.main.async { self.onChange() } }
    }

    private func handle(_ r: HttpServer.Request) -> HttpServer.Response {
        guard (r.headers["host"] ?? "").range(of: #"^\d{1,3}(\.\d{1,3}){3}(:\d{1,5})?$"#, options: .regularExpression) != nil else { return .error(403) }
        lock.lock(); let prefix = "/\(key)/", now = state, full = clients.count >= Self.maxClients; lock.unlock()
        guard r.path.hasPrefix(prefix) else { return .error(404) }
        var h = ["Cache-Control": "no-store", "Referrer-Policy": "no-referrer", "Content-Security-Policy": Self.csp]
        let p = String(r.path.dropFirst(prefix.count))
        if p == "events" {
            if full { return .error(503) }
            h["Content-Type"] = "text/event-stream; charset=utf-8"
            return .init(headers: h, body: .stream { [weak self] c in
                guard let self else { c.cancel(); return }
                self.lock.lock(); self.clients.append(c); self.lock.unlock()
                c.send(content: Data("retry: 2000\n\ndata: \(now)\n\n".utf8), completion: .contentProcessed { _ in })
                DispatchQueue.main.async { self.onChange() }
            })
        }
        let names = ["": "obs/index.html", "lower.js": "obs/lower.js", "fonts.css": "obs/fonts.css"]
        let isFont = p.range(of: #"^fonts/[A-Za-z0-9_-]+/[^/\\]+\.(ttf|otf|woff2?)$"#, options: .regularExpression) != nil
        guard let path = names[p] ?? (isFont ? p : nil), let d = WebContent.shared.pack?[path] else { return .error(404) }
        h["Content-Type"] = Mime.of(path)
        return .init(headers: h, body: .data(d))
    }

    /// Địa chỉ trong mạng nội bộ: Wi-Fi (en0) trước, rồi cáp mạng, rồi điểm phát của máy.
    private static func address() -> String? {
        var list: UnsafeMutablePointer<ifaddrs>?
        guard getifaddrs(&list) == 0 else { return nil }
        defer { freeifaddrs(list) }
        var best: (Int, String)?
        var at = list
        while let i = at {
            at = i.pointee.ifa_next
            guard let a = i.pointee.ifa_addr, a.pointee.sa_family == UInt8(AF_INET), i.pointee.ifa_flags & UInt32(IFF_UP) != 0 else { continue }
            let n = String(cString: i.pointee.ifa_name), rank = n == "en0" ? 3 : n.hasPrefix("en") ? 2 : n.hasPrefix("bridge") ? 1 : 0
            var host = [CChar](repeating: 0, count: Int(NI_MAXHOST))
            if rank > best?.0 ?? 0, getnameinfo(a, socklen_t(a.pointee.sa_len), &host, socklen_t(host.count), nil, 0, NI_NUMERICHOST) == 0 { best = (rank, String(cString: host)) }
        }
        return best?.1
    }
}
