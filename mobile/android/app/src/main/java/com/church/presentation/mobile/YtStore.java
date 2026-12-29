package com.church.presentation.mobile;

import java.io.File;
import java.io.IOException;
import java.nio.charset.StandardCharsets;
import java.nio.file.Files;
import java.util.ArrayList;
import java.util.List;

/** Video YouTube đã tải: thư mục phẳng, mỗi video là ID.mp4 và ID.txt (tên hiển thị). Không phụ thuộc Android. */
final class YtStore {
    static final class Item {
        final String id, title; final long size, at;
        Item(String id, String title, long size, long at) { this.id = id; this.title = title; this.size = size; this.at = at; }
    }
    private final File dir;

    YtStore(File dir) { this.dir = dir; dir.mkdirs(); }

    File file(String id) {
        if (!YtDownload.validId(id)) return null;
        File f = new File(dir, id + ".mp4");
        return f.isFile() && f.length() > 0 ? f : null;
    }

    void accept(String id, File from) throws IOException {
        if (!YtDownload.validId(id) || from.length() == 0 || !from.renameTo(new File(dir, id + ".mp4"))) throw new IOException("Không lưu được file");
    }

    void title(String id, String title) throws IOException {
        if (!YtDownload.validId(id)) return;
        String t = title == null ? "" : title.replaceAll("\\p{Cntrl}", " ").trim();
        Files.write(new File(dir, id + ".txt").toPath(), t.substring(0, Math.min(200, t.length())).getBytes(StandardCharsets.UTF_8));
    }

    /** Mới tải đứng trước. */
    List<Item> list() {
        List<Item> out = new ArrayList<>();
        String[] names = dir.list();
        if (names != null) for (String n : names) {
            String id = n.endsWith(".mp4") ? n.substring(0, n.length() - 4) : null;
            File f = file(id);
            if (f == null) continue;
            String t = "";
            try { t = new String(Files.readAllBytes(new File(dir, id + ".txt").toPath()), StandardCharsets.UTF_8); } catch (IOException e) { /* chưa có tên */ }
            out.add(new Item(id, t.isEmpty() ? "YouTube " + id : t, f.length(), f.lastModified()));
        }
        out.sort((a, b) -> Long.compare(b.at, a.at));
        return out;
    }

    boolean remove(String id) {
        File f = file(id);
        if (f == null || !f.delete()) return false;
        new File(dir, id + ".txt").delete();
        return true;
    }
}
