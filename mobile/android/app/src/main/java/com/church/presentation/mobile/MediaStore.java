package com.church.presentation.mobile;

import java.io.File;
import java.io.FileOutputStream;
import java.io.IOException;
import java.io.InputStream;
import java.io.OutputStream;
import java.util.ArrayList;
import java.util.Collections;
import java.util.List;
import java.util.Locale;
import java.util.function.LongConsumer;
import java.util.regex.Pattern;

/** Ảnh/video (hoặc font) đã nhập: một thư mục phẳng trong vùng riêng của app. Không phụ thuộc Android (test bằng JUnit). */
final class MediaStore {
    private static final int MAX_NAME = 120;
    private final File dir;
    private final Pattern allowed;
    private final String refuse;

    MediaStore(File dir) { this(dir, "jpe?g|png|mp4|m4v|mov|webm", "JPG, PNG, MP4, MOV, WEBM"); }
    static MediaStore fonts(File dir) { return new MediaStore(dir, "ttf|otf", "TTF, OTF"); }

    private MediaStore(File dir, String ext, String names) {
        this.dir = dir;
        allowed = Pattern.compile("(?i).+\\.(" + ext + ")");
        refuse = "Loại file không hỗ trợ (chỉ " + names + ")";
        dir.mkdirs();
        File[] left = dir.listFiles((d, n) -> n.endsWith(".part"));   // nhập dở lần trước
        if (left != null) for (File f : left) f.delete();
    }

    boolean valid(String name) {
        if (name == null || name.length() > MAX_NAME + 10 || name.startsWith(".") || !allowed.matcher(name).matches()) return false;
        for (int i = 0; i < name.length(); i++) { char c = name.charAt(i); if (c == '/' || c == '\\' || c < 32) return false; }
        return true;
    }

    /** File có thật với tên hợp lệ, hoặc null. */
    File file(String name) {
        if (!valid(name)) return null;
        File f = new File(dir, name);
        return f.isFile() ? f : null;
    }

    List<String> list() {
        List<String> out = new ArrayList<>();
        String[] names = dir.list();
        if (names != null) for (String n : names) if (valid(n)) out.add(n);
        Collections.sort(out, String.CASE_INSENSITIVE_ORDER);
        return out;
    }

    /** Đã có file mang đúng tên này (dùng khi nạp media kèm sẵn: chạy lại không tạo bản trùng). */
    boolean has(String display) { String n = cleanName(display, null); return n != null && file(n) != null; }

    /** Tên hiển thị do app khác đưa vào là dữ liệu lạ: làm sạch, đuôi suy từ kiểu MIME nếu thiếu, trùng thì thêm số. */
    String cleanName(String display, String mime) {
        String n = display == null ? "" : display.replaceAll("[\\\\/:*?\"<>|\\p{Cntrl}#%]", " ").replaceAll("\\s+", " ").replaceAll("^[. ]+", "").trim();
        if (!allowed.matcher(n).matches()) {
            String ext = extFor(mime);
            if (ext == null) return null;
            n = (n.isEmpty() ? "media" : n) + ext;
            if (!allowed.matcher(n).matches()) return null;   // vd. chọn nhầm ảnh ở chỗ thêm font
        }
        int dot = n.lastIndexOf('.');
        String base = n.substring(0, dot).trim();
        if (base.isEmpty()) base = "media";
        if (base.length() > MAX_NAME) base = base.substring(0, MAX_NAME);
        return base + n.substring(dot).toLowerCase(Locale.ROOT);
    }

    private static String extFor(String mime) {
        if (mime == null) return null;
        switch (mime) {
            case "image/jpeg": return ".jpg";
            case "image/png": return ".png";
            case "video/mp4": return ".mp4";
            case "video/quicktime": return ".mov";
            case "video/webm": return ".webm";
            default: return null;
        }
    }

    String add(String display, String mime, InputStream in, LongConsumer progress) throws IOException {
        String name = cleanName(display, mime);
        if (name == null) throw new IOException(refuse);
        name = unique(name);
        File part = new File(dir, name + ".part");
        boolean ok = false;
        try {
            try (OutputStream out = new FileOutputStream(part)) {
                byte[] buf = new byte[256 * 1024];
                long done = 0;
                for (int n; (n = in.read(buf)) > 0; ) { out.write(buf, 0, n); done += n; progress.accept(done); }
            }
            ok = part.renameTo(new File(dir, name));
            if (!ok) throw new IOException("Không lưu được file");
            return name;
        } finally {
            if (!ok) part.delete();
        }
    }

    private String unique(String name) {
        int dot = name.lastIndexOf('.');
        String out = name;
        for (int i = 2; new File(dir, out).exists(); i++) out = name.substring(0, dot) + " (" + i + ")" + name.substring(dot);
        return out;
    }

    boolean remove(String name) { File f = file(name); return f != null && f.delete(); }

    /** Tên mới sau khi đổi, hoặc null nếu không đổi được. */
    String rename(String from, String to) {
        File f = file(from);
        String clean = cleanName(to, null);
        if (f == null || clean == null) return null;
        if (clean.equals(from)) return from;
        clean = unique(clean);
        return f.renameTo(new File(dir, clean)) ? clean : null;
    }
}
