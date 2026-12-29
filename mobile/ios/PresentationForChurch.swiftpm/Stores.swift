import Foundation
import Security

enum Dirs {
    static func support(_ name: String) -> URL { make(.applicationSupportDirectory, name) }
    static func cache(_ name: String) -> URL { make(.cachesDirectory, name) }
    private static func make(_ d: FileManager.SearchPathDirectory, _ name: String) -> URL {
        let u = FileManager.default.urls(for: d, in: .userDomainMask)[0].appendingPathComponent(name, isDirectory: true)
        try? FileManager.default.createDirectory(at: u, withIntermediateDirectories: true)
        return u
    }
    static func free() -> Int64 { (try? support("").resourceValues(forKeys: [.volumeAvailableCapacityForImportantUsageKey]).volumeAvailableCapacityForImportantUsage) ?? 0 }
}

/// Ảnh/video (hoặc font) đã nhập: một thư mục phẳng trong vùng riêng của app. Tên file từ ngoài vào là dữ liệu lạ.
final class FileStore {
    private static let maxName = 120
    private let dir: URL, types: Set<String>, refuse: String

    init(_ name: String, _ types: Set<String>, _ names: String) {
        dir = Dirs.support(name); self.types = types; refuse = "Loại file không hỗ trợ (chỉ \(names))"
        for f in (try? FileManager.default.contentsOfDirectory(at: dir, includingPropertiesForKeys: nil)) ?? [] where f.pathExtension == "part" { try? FileManager.default.removeItem(at: f) }
    }

    func valid(_ n: String) -> Bool {
        !n.hasPrefix(".") && n.count <= Self.maxName + 10 && types.contains((n as NSString).pathExtension.lowercased()) && !n.unicodeScalars.contains { $0 == "/" || $0 == "\\" || $0.value < 32 }
    }
    func file(_ n: String) -> URL? {
        guard valid(n) else { return nil }
        let u = dir.appendingPathComponent(n)
        return FileManager.default.fileExists(atPath: u.path) ? u : nil
    }
    func list() -> [String] {
        ((try? FileManager.default.contentsOfDirectory(atPath: dir.path)) ?? []).map(\.precomposedStringWithCanonicalMapping).filter(valid).sorted { $0.lowercased() < $1.lowercased() }
    }
    func has(_ display: String) -> Bool { clean(display).flatMap(file) != nil }

    func clean(_ display: String) -> String? {
        let bad = CharacterSet(charactersIn: "\\/:*?\"<>|#%").union(.controlCharacters)
        var n = display.precomposedStringWithCanonicalMapping.components(separatedBy: bad).joined(separator: " ").split(whereSeparator: \.isWhitespace).joined(separator: " ")
        while n.hasPrefix(".") || n.hasPrefix(" ") { n.removeFirst() }
        let ext = (n as NSString).pathExtension.lowercased()
        guard types.contains(ext) else { return nil }
        let base = String((n as NSString).deletingPathExtension.prefix(Self.maxName)).trimmingCharacters(in: .whitespaces)
        return (base.isEmpty ? "media" : base) + "." + ext
    }

    private func unique(_ n: String) -> String {
        let b = (n as NSString).deletingPathExtension, e = (n as NSString).pathExtension
        var out = n, i = 2
        while FileManager.default.fileExists(atPath: dir.appendingPathComponent(out).path) { out = "\(b) (\(i)).\(e)"; i += 1 }
        return out
    }

    /// Chép file vào kho; file dở mang đuôi .part nên bị dừng giữa chừng cũng không lọt vào danh sách.
    func add(_ from: URL, as display: String, move: Bool = false) throws {
        guard let c = clean(display) else { throw AppError(refuse) }
        let name = unique(c), part = dir.appendingPathComponent(name + ".part"), fm = FileManager.default
        do {
            if move { try fm.moveItem(at: from, to: part) } else { try fm.copyItem(at: from, to: part) }
            try fm.moveItem(at: part, to: dir.appendingPathComponent(name))
        } catch { try? fm.removeItem(at: part); throw AppError("Không lưu được file") }
    }

    func remove(_ n: String) -> Bool { file(n).map { (try? FileManager.default.removeItem(at: $0)) != nil } ?? false }

    /// Tên mới sau khi đổi, hoặc nil nếu không đổi được.
    func rename(_ from: String, _ to: String) -> String? {
        guard let f = file(from), let c = clean(to) else { return nil }
        if c == from { return from }
        let n = unique(c)
        return (try? FileManager.default.moveItem(at: f, to: dir.appendingPathComponent(n))) == nil ? nil : n
    }
}

/// Dữ liệu của bảng điều khiển (thư viện, Schedule, cài đặt…): mỗi loại một file JSON, ghi nguyên khối nên mất điện vẫn còn bản cũ.
final class DocStore {
    private let dir = Dirs.support("store")
    static func valid(_ n: String) -> Bool { !n.isEmpty && n.count <= 40 && n.unicodeScalars.allSatisfy { ("a"..."z").contains($0) || ("0"..."9").contains($0) || $0 == "-" } }
    private func url(_ n: String) -> URL { dir.appendingPathComponent(n + ".json") }
    func put(_ n: String, _ json: String) throws { guard Self.valid(n) else { return }; try Data(json.utf8).write(to: url(n), options: .atomic) }
    func get(_ n: String) -> Data? { Self.valid(n) ? try? Data(contentsOf: url(n)) : nil }
    func remove(_ n: String) { if Self.valid(n) { try? FileManager.default.removeItem(at: url(n)) } }
}

/// Phiên đăng nhập và khóa Kênh Band, cất trong Keychain và không theo bản sao lưu sang máy khác.
enum SecretBox {
    private static let item: [CFString: Any] = [kSecClass: kSecClassGenericPassword, kSecAttrService: "pfc-band", kSecAttrAccount: "band"]
    static func get() -> String? {
        var out: CFTypeRef?
        guard SecItemCopyMatching(item.merging([kSecReturnData: true]) { $1 } as CFDictionary, &out) == errSecSuccess, let d = out as? Data else { return nil }
        return String(data: d, encoding: .utf8)
    }
    static func put(_ s: String) -> Bool {
        SecItemDelete(item as CFDictionary)
        return SecItemAdd(item.merging([kSecValueData: Data(s.utf8), kSecAttrAccessible: kSecAttrAccessibleAfterFirstUnlockThisDeviceOnly]) { $1 } as CFDictionary, nil) == errSecSuccess
    }
}
