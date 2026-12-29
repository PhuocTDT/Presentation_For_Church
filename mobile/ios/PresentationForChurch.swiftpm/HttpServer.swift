import Foundation
import Network

/// Máy chủ HTTP tối thiểu: chỉ GET, mỗi kết nối một yêu cầu. Dùng cho trang của app (chỉ trong máy) và phụ đề OBS (trên Wi-Fi).
final class HttpServer {
    struct Request { let method, path, query: String; let headers: [String: String] }
    enum Body { case data(Data), file(URL, from: UInt64, count: UInt64), stream((NWConnection) -> Void) }
    struct Response {
        var status = 200
        var headers: [String: String] = [:]
        var body = Body.data(Data())
        static func error(_ code: Int) -> Response { Response(status: code) }
    }

    private static let maxHead = 16 * 1024
    private let ports: [UInt16], local: Bool, handler: (Request) -> Response
    private let queue = DispatchQueue(label: "http", attributes: .concurrent)
    private var listener: NWListener?
    private(set) var port: UInt16 = 0

    init(ports: [UInt16], local: Bool, handler: @escaping (Request) -> Response) { self.ports = ports; self.local = local; self.handler = handler }

    /// Gọi trên luồng giao diện; `done` cũng chạy trên luồng giao diện, nil = không mở được cổng nào.
    func start(done: @escaping (UInt16?) -> Void) { open(ports[...], done) }

    func stop() { listener?.stateUpdateHandler = nil; listener?.cancel(); listener = nil; port = 0 }

    private func open(_ left: ArraySlice<UInt16>, _ done: @escaping (UInt16?) -> Void) {
        guard let p = left.first else { done(nil); return }
        let params = NWParameters.tcp
        params.allowLocalEndpointReuse = true
        if local { params.requiredInterfaceType = .loopback }
        guard let port = NWEndpoint.Port(rawValue: p), let l = try? NWListener(using: params, on: port) else { open(left.dropFirst(), done); return }
        listener = l
        l.newConnectionHandler = { [weak self] c in self?.accept(c) }
        l.stateUpdateHandler = { [weak self] s in
            DispatchQueue.main.async {
                guard let self, self.listener === l else { return }
                switch s {
                case .ready: if self.port == 0 { self.port = p; done(p) }
                case .failed: self.stop(); self.open(left.dropFirst(), done)
                default: break
                }
            }
        }
        l.start(queue: queue)
    }

    private func accept(_ c: NWConnection) {
        c.stateUpdateHandler = { s in if case .failed = s { c.cancel() } }
        c.start(queue: DispatchQueue(label: "http.kết-nối", target: queue))
        read(c, Data())
    }

    private func read(_ c: NWConnection, _ got: Data) {
        c.receive(minimumIncompleteLength: 1, maximumLength: Self.maxHead) { [weak self] d, _, end, error in
            guard let self, let d, error == nil else { c.cancel(); return }
            let all = got + d
            if let cut = all.range(of: Data("\r\n\r\n".utf8)) { self.answer(c, String(decoding: all[..<cut.lowerBound], as: UTF8.self)) }
            else if end || all.count > Self.maxHead { c.cancel() }
            else { self.read(c, all) }
        }
    }

    static func parse(_ head: String) -> Request? {
        let lines = head.components(separatedBy: "\r\n"), first = lines[0].split(separator: " ")
        guard first.count == 3 else { return nil }
        let target = first[1].split(separator: "?", maxSplits: 1, omittingEmptySubsequences: false)
        guard let path = String(target[0]).removingPercentEncoding, path.hasPrefix("/") else { return nil }
        var h: [String: String] = [:]
        for l in lines.dropFirst() {
            guard let i = l.firstIndex(of: ":") else { continue }
            h[l[..<i].lowercased()] = l[l.index(after: i)...].trimmingCharacters(in: .whitespaces)
        }
        return Request(method: String(first[0]), path: path, query: target.count > 1 ? String(target[1]) : "", headers: h)
    }

    private func answer(_ c: NWConnection, _ head: String) {
        let r = Self.parse(head).map { $0.method == "GET" ? handler($0) : .error(405) } ?? .error(400)
        var h = r.headers
        switch r.body {
        case .data(let d): h["Content-Length"] = String(d.count)
        case .file(_, _, let n): h["Content-Length"] = String(n)
        case .stream: break
        }
        h["Connection"] = "close"
        h["X-Content-Type-Options"] = "nosniff"
        let top = Data(("HTTP/1.1 \(r.status) X\r\n" + h.map { "\($0): \($1)\r\n" }.joined() + "\r\n").utf8)
        switch r.body {
        case .data(let d): finish(c, top + d)
        case .file(let url, let from, let count):
            guard let f = try? FileHandle(forReadingFrom: url), (try? f.seek(toOffset: from)) != nil else { c.cancel(); return }
            c.send(content: top, completion: .contentProcessed { e in e == nil ? self.pump(c, f, count) : c.cancel() })
        case .stream(let go): c.send(content: top, completion: .contentProcessed { e in e == nil ? go(c) : c.cancel() })
        }
    }

    private func finish(_ c: NWConnection, _ d: Data) {
        c.send(content: d, contentContext: .finalMessage, isComplete: true, completion: .contentProcessed { _ in c.cancel() })
    }

    /// Gửi file từng khúc: đọc khúc sau khi khúc trước đã đi, nên video lớn không chiếm bộ nhớ.
    private func pump(_ c: NWConnection, _ f: FileHandle, _ left: UInt64) {
        let n = Int(min(left, 512 * 1024))
        guard n > 0, let d = try? f.read(upToCount: n), !d.isEmpty else { try? f.close(); finish(c, Data()); return }
        c.send(content: d, completion: .contentProcessed { e in e == nil ? self.pump(c, f, left - UInt64(d.count)) : c.cancel() })
    }
}
