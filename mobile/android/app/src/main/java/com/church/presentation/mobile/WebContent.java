package com.church.presentation.mobile;

import android.content.res.AssetManager;
import android.net.Uri;
import android.webkit.WebResourceRequest;
import android.webkit.WebResourceResponse;

import org.json.JSONArray;

import java.io.ByteArrayInputStream;
import java.io.File;
import java.io.FileInputStream;
import java.io.FilterInputStream;
import java.io.IOException;
import java.io.InputStream;
import java.nio.charset.StandardCharsets;
import java.util.HashMap;
import java.util.Map;

/**
 * Trả mọi yêu cầu tới ORIGIN từ trong máy: trang web của app (assets/www), media và ảnh nhỏ (/media, /thumb), video YouTube đã tải (/yt, /ytthumb), dữ liệu đã lưu (/store), font riêng (/userfonts), file vừa chọn (/import).
 * Không bao giờ ra mạng cho host này. Dùng đúng tên miền của dự án vì YouTube đòi Referer hợp lệ (thiếu thì lỗi 153),
 * giống YT_EMBED_REFERER của bản desktop.
 */
final class WebContent {
    static final String HOST = "worship-official.link";
    static final String ORIGIN = "https://" + HOST;

    private final AssetManager assets;
    private final MediaStore media, fonts;
    private final DocStore docs;
    private final YtStore yt;
    private final Thumbs thumbs;
    private final File imports;

    WebContent(AssetManager assets, MediaStore media, MediaStore fonts, DocStore docs, YtStore yt, Thumbs thumbs, File imports) {
        this.assets = assets; this.media = media; this.fonts = fonts; this.docs = docs; this.yt = yt; this.thumbs = thumbs; this.imports = imports;
    }

    /** null = không phải host của app, để WebView tự tải (YouTube). */
    WebResourceResponse handle(WebResourceRequest req) {
        Uri u = req.getUrl();
        if (!HOST.equalsIgnoreCase(u.getHost())) return null;
        String path = u.getPath() == null ? "/" : u.getPath();   // đã giải mã %xx
        try {
            if (path.startsWith("/media/")) return mediaResponse(media.file(path.substring(7)), header(req.getRequestHeaders(), "Range"));
            if (path.startsWith("/thumb/")) { File f = media.file(path.substring(7)); return f == null ? error(404) : fileResponse(thumbs.get(f), "image/jpeg"); }
            if (path.startsWith("/yt/") && path.endsWith(".mp4")) return mediaResponse(yt.file(path.substring(4, path.length() - 4)), header(req.getRequestHeaders(), "Range"));
            if (path.startsWith("/ytthumb/")) { File f = yt.file(path.substring(9)); return f == null ? error(404) : fileResponse(thumbs.get(f), "image/jpeg"); }
            if (path.equals("/userfonts/index.json")) return bytes(new JSONArray(fonts.list()).toString().getBytes(StandardCharsets.UTF_8), "application/json");
            if (path.startsWith("/userfonts/")) { File f = fonts.file(path.substring(11)); return f == null ? error(404) : fileResponse(f, Mime.of(f.getName())); }
            if (path.startsWith("/store/") && path.endsWith(".json")) { String n = path.substring(7, path.length() - 5); byte[] b = docs.get(n); if (b == null && n.startsWith("bible-") && DocStore.valid(n)) return new WebResourceResponse("application/json", "utf-8", 200, "OK", headers(), assets.open("www/seed/" + n + ".json")); return bytes(b == null ? "null".getBytes(StandardCharsets.UTF_8) : b, "application/json"); }
            if (path.matches("/import/\\d{1,4}")) { File f = new File(imports, path.substring(8)); return f.isFile() ? fileResponse(f, "application/octet-stream") : error(404); }
            if (path.equals("/")) path = "/index.html";
            if (path.contains("..")) return error(404);
            return new WebResourceResponse(Mime.of(path), isText(path) ? "utf-8" : null, 200, "OK", headers(), assets.open("www" + path));
        } catch (IOException e) {
            return error(404);
        }
    }

    private static WebResourceResponse bytes(byte[] b, String mime) { return new WebResourceResponse(mime, "utf-8", 200, "OK", headers(), new ByteArrayInputStream(b)); }
    private static WebResourceResponse fileResponse(File f, String mime) throws IOException { return new WebResourceResponse(mime, null, 200, "OK", headers(), new FileInputStream(f)); }

    /** Video cần Range: không có thì không tua được và file lớn phải đọc lại từ đầu. */
    private WebResourceResponse mediaResponse(File f, String range) throws IOException {
        if (f == null) return error(404);
        long size = f.length();
        Map<String, String> h = headers();
        h.put("Accept-Ranges", "bytes");
        long[] r = ByteRange.parse(range, size);
        if (range != null && r == null) {
            h.put("Content-Range", "bytes */" + size);
            return new WebResourceResponse("text/plain", null, 416, "Range Not Satisfiable", h, new ByteArrayInputStream(new byte[0]));
        }
        FileInputStream in = new FileInputStream(f);
        if (r == null) {
            h.put("Content-Length", String.valueOf(size));
            return new WebResourceResponse(Mime.of(f.getName()), null, 200, "OK", h, in);
        }
        try { in.getChannel().position(r[0]); } catch (IOException e) { in.close(); throw e; }
        long len = r[1] - r[0] + 1;
        h.put("Content-Range", "bytes " + r[0] + "-" + r[1] + "/" + size);
        h.put("Content-Length", String.valueOf(len));
        return new WebResourceResponse(Mime.of(f.getName()), null, 206, "Partial Content", h, new Limited(in, len));
    }

    private static Map<String, String> headers() {
        Map<String, String> h = new HashMap<>();
        h.put("Cache-Control", "no-cache");
        h.put("X-Content-Type-Options", "nosniff");
        return h;
    }

    private static WebResourceResponse error(int code) {
        return new WebResourceResponse("text/plain", "utf-8", code, "Not Found", headers(), new ByteArrayInputStream(new byte[0]));
    }

    private static String header(Map<String, String> h, String name) {
        if (h != null) for (Map.Entry<String, String> e : h.entrySet()) if (name.equalsIgnoreCase(e.getKey())) return e.getValue();
        return null;
    }

    private static boolean isText(String p) { return p.endsWith(".html") || p.endsWith(".js") || p.endsWith(".css") || p.endsWith(".json") || p.endsWith(".txt") || p.endsWith(".xml"); }

    private static final class Limited extends FilterInputStream {
        private long left;
        Limited(InputStream in, long left) { super(in); this.left = left; }
        @Override public int read() throws IOException {
            if (left <= 0) return -1;
            int b = super.read(); if (b >= 0) left--; return b;
        }
        @Override public int read(byte[] b, int off, int len) throws IOException {
            if (left <= 0) return -1;
            int n = super.read(b, off, (int) Math.min(len, left)); if (n > 0) left -= n; return n;
        }
        @Override public long skip(long n) throws IOException { long s = super.skip(Math.min(n, left)); left -= s; return s; }
        @Override public int available() throws IOException { return (int) Math.min(super.available(), left); }
        @Override public boolean markSupported() { return false; }
    }
}
