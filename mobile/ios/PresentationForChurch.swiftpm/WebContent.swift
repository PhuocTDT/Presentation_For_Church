import AVFoundation
import Foundation
import ImageIO
import UniformTypeIdentifiers

/// Các trang trong www.pack: [4 byte độ dài][mục lục JSON {đường dẫn: [vị trí, cỡ]}][nội dung các file nối nhau]. Tạo bởi mobile/build-ios.mjs.
final class WwwPack {
    private let data: Data, base: Int, index: [String: [Int]]
    init?(_ url: URL?) {
        guard let url, let d = try? Data(contentsOf: url, options: .mappedIfSafe), d.count > 4 else { return nil }
        let n = d.prefix(4).reduce(0) { $0 << 8 | Int($1) }
        guard d.count >= 4 + n, let j = try? JSONSerialization.jsonObject(with: d.subdata(in: 4..<4 + n)) as? [String: [Int]] else { return nil }
        data = d; base = 4 + n; index = j
    }
    subscript(path: String) -> Data? {
        guard let i = index[path], i.count == 2 else { return nil }
        return data.subdata(in: base + i[0]..<base + i[0] + i[1])
    }
}

/// Trả mọi trang cho hai WebView qua http://localhost. YouTube đòi Referer http(s) (thiếu thì lỗi 153) nên không dùng được scheme riêng.
/// App khác trên máy cũng gọi được localhost, nên mọi yêu cầu phải có cookie ngẫu nhiên của lần mở app này.
final class WebContent {
    static let shared = WebContent()
    let media = FileStore("media", ["jpg", "jpeg", "png", "mp4", "m4v", "mov", "webm"], "JPG, PNG, MP4, MOV, WEBM")
    let fonts = FileStore("fonts", ["ttf", "otf"], "TTF, OTF")
    let docs = DocStore()
    let imports = Dirs.cache("import")
    let pack = WwwPack(Bundle.main.url(forResource: "www", withExtension: "pack") ?? Bundle.module.url(forResource: "www", withExtension: "pack"))
    private let key = UUID().uuidString + UUID().uuidString
    private let thumbs = Thumbs()
    private lazy var server = HttpServer(ports: Array(17340...17349), local: true) { [unowned self] in self.handle($0) }

    func start(done: @escaping (Bool) -> Void) { server.start { done($0 != nil) } }
    /// iOS đóng cổng khi app nằm nền lâu; mở lại cùng cổng khi quay về.
    func restart(done: @escaping (Bool) -> Void) { let old = server.port; server.stop(); start { done($0 && self.server.port == old) } }

    var origin: String { "http://localhost:\(server.port)" }
    func url(_ path: String) -> URL? { server.port == 0 ? nil : URL(string: "\(origin)/mo?\(key)&\(path)") }
    func owns(_ u: URL) -> Bool { server.port != 0 && u.scheme == "http" && u.host == "localhost" && u.port == Int(server.port) }

    private func handle(_ r: HttpServer.Request) -> HttpServer.Response {
        guard r.headers["host"] == "localhost:\(server.port)" else { return .error(403) }
        if r.path == "/mo" {
            let p = r.query.split(separator: "&", maxSplits: 1)
            guard p.count == 2, p[0] == key, ["/index.html", "/live.html"].contains(p[1]) else { return .error(403) }
            return .init(status: 302, headers: ["Location": String(p[1]), "Set-Cookie": "pfc=\(key); Path=/; HttpOnly; SameSite=Strict", "Cache-Control": "no-store"])
        }
        let cookies = (r.headers["cookie"] ?? "").components(separatedBy: ";").map { $0.trimmingCharacters(in: .whitespaces) }
        guard cookies.contains("pfc=\(key)") else { return .error(403) }
        func tail(_ prefix: String) -> String? { r.path.hasPrefix(prefix) ? String(r.path.dropFirst(prefix.count)) : nil }
        if let n = tail("/media/") { return file(media.file(n), r.headers["range"]) }
        if let n = tail("/thumb/") { return media.file(n).flatMap { thumbs.get($0) }.map { data($0, "image/jpeg") } ?? .error(404) }
        if r.path == "/userfonts/index.json" { return data((try? JSONSerialization.data(withJSONObject: fonts.list())) ?? Data("[]".utf8), "application/json") }
        if let n = tail("/userfonts/") { return file(fonts.file(n), nil) }
        if let n = tail("/store/"), n.hasSuffix(".json") {
            let name = String(n.dropLast(5))
            return data(docs.get(name) ?? (name.hasPrefix("bible-") ? pack?["seed/\(name).json"] : nil) ?? Data("null".utf8), "application/json")
        }
        if let n = tail("/import/") { return n.count <= 4 && n.allSatisfy(\.isNumber) ? file(imports.appendingPathComponent(n), nil) : .error(404) }
        let p = String(r.path.dropFirst())
        return pack?[p].map { data($0, Mime.of(p)) } ?? .error(404)
    }

    private func data(_ d: Data, _ mime: String) -> HttpServer.Response { .init(headers: ["Content-Type": mime, "Cache-Control": "no-cache"], body: .data(d)) }

    /// Video cần Range: thiếu thì WebKit không phát.
    private func file(_ url: URL?, _ range: String?) -> HttpServer.Response {
        guard let url, let size = (try? FileManager.default.attributesOfItem(atPath: url.path))?[.size] as? UInt64 else { return .error(404) }
        var h = ["Content-Type": Mime.of(url.lastPathComponent), "Cache-Control": "no-cache", "Accept-Ranges": "bytes"]
        guard let range else { return .init(headers: h, body: .file(url, from: 0, count: size)) }
        guard let (a, b) = ByteRange.parse(range, size) else { h["Content-Range"] = "bytes */\(size)"; return .init(status: 416, headers: h) }
        h["Content-Range"] = "bytes \(a)-\(b)/\(size)"
        return .init(status: 206, headers: h, body: .file(url, from: a, count: b - a + 1))
    }
}

/// Header Range một đoạn: "bytes=a-b", "bytes=a-", "bytes=-n". Trả (đầu, cuối), tính cả cuối.
enum ByteRange {
    static func parse(_ s: String, _ size: UInt64) -> (UInt64, UInt64)? {
        guard s.hasPrefix("bytes="), size > 0 else { return nil }
        let p = s.dropFirst(6).split(separator: "-", omittingEmptySubsequences: false)
        guard p.count == 2 else { return nil }
        if p[0].isEmpty { guard let n = UInt64(p[1]), n > 0 else { return nil }; return (size - min(n, size), size - 1) }
        guard let a = UInt64(p[0]), a < size, let b = p[1].isEmpty ? size - 1 : UInt64(p[1]), b >= a else { return nil }
        return (a, min(b, size - 1))
    }
}

enum Mime {
    static func of(_ path: String) -> String {
        switch path.split(separator: ".").last?.lowercased() ?? "" {
        case "html": return "text/html; charset=utf-8"
        case "js": return "text/javascript; charset=utf-8"
        case "css": return "text/css; charset=utf-8"
        case "json": return "application/json"
        case "txt": return "text/plain; charset=utf-8"
        case "xml": return "text/xml; charset=utf-8"
        case "ttf": return "font/ttf"
        case "otf": return "font/otf"
        case "woff": return "font/woff"
        case "woff2": return "font/woff2"
        case "jpg", "jpeg": return "image/jpeg"
        case "png": return "image/png"
        case "mp4", "m4v": return "video/mp4"
        case "mov": return "video/quicktime"
        case "webm": return "video/webm"
        default: return "application/octet-stream"
        }
    }
}

/// Ảnh nhỏ của ảnh và video, giữ trong bộ nhớ đệm của máy. Làm lần lượt để không hết bộ nhớ.
final class Thumbs {
    private let dir = Dirs.cache("thumbs"), lock = NSLock()
    func get(_ f: URL) -> Data? {
        lock.lock(); defer { lock.unlock() }
        let a = try? FileManager.default.attributesOfItem(atPath: f.path)
        let at = Int((a?[.modificationDate] as? Date)?.timeIntervalSince1970 ?? 0), size = a?[.size] as? Int ?? 0
        let out = dir.appendingPathComponent("\(size)-\(at)-" + (Data(f.lastPathComponent.utf8).base64EncodedString().replacingOccurrences(of: "/", with: "_").suffix(120)) + ".jpg")
        if let d = try? Data(contentsOf: out) { return d }
        guard let i = Mime.of(f.lastPathComponent).hasPrefix("video/") ? video(f) : image(f) else { return nil }
        let d = NSMutableData()
        guard let w = CGImageDestinationCreateWithData(d, UTType.jpeg.identifier as CFString, 1, nil) else { return nil }
        CGImageDestinationAddImage(w, i, [kCGImageDestinationLossyCompressionQuality: 0.82] as CFDictionary)
        guard CGImageDestinationFinalize(w) else { return nil }
        try? (d as Data).write(to: out)
        return d as Data
    }
    private func image(_ f: URL) -> CGImage? {
        guard let s = CGImageSourceCreateWithURL(f as CFURL, nil) else { return nil }
        return CGImageSourceCreateThumbnailAtIndex(s, 0, [kCGImageSourceCreateThumbnailFromImageAlways: true, kCGImageSourceCreateThumbnailWithTransform: true, kCGImageSourceThumbnailMaxPixelSize: 480] as CFDictionary)
    }
    private func video(_ f: URL) -> CGImage? {
        let g = AVAssetImageGenerator(asset: AVURLAsset(url: f))
        g.appliesPreferredTrackTransform = true
        g.maximumSize = CGSize(width: 480, height: 480)
        return (try? g.copyCGImage(at: CMTime(seconds: 2, preferredTimescale: 600), actualTime: nil)) ?? (try? g.copyCGImage(at: .zero, actualTime: nil))
    }
}
