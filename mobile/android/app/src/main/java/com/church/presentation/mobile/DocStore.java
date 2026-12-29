package com.church.presentation.mobile;

import java.io.File;
import java.io.FileOutputStream;
import java.io.IOException;
import java.nio.charset.StandardCharsets;
import java.nio.file.Files;
import java.nio.file.StandardCopyOption;
import java.util.regex.Pattern;

/** Dữ liệu của bảng điều khiển (thư viện, Schedule, cài đặt…): mỗi loại một file JSON. Ghi ra file tạm rồi đổi tên, nên mất điện giữa chừng vẫn còn bản cũ. */
final class DocStore {
    private static final Pattern NAME = Pattern.compile("[a-z0-9-]{1,40}");
    private final File dir;

    DocStore(File dir) { this.dir = dir; dir.mkdirs(); }

    static boolean valid(String name) { return name != null && NAME.matcher(name).matches(); }

    synchronized void put(String name, String json) throws IOException {
        if (!valid(name)) throw new IOException("tên không hợp lệ");
        File tmp = new File(dir, name + ".tmp");
        try (FileOutputStream out = new FileOutputStream(tmp)) {
            out.write(json.getBytes(StandardCharsets.UTF_8));
            out.getFD().sync();
        }
        Files.move(tmp.toPath(), new File(dir, name + ".json").toPath(), StandardCopyOption.REPLACE_EXISTING, StandardCopyOption.ATOMIC_MOVE);
    }

    /** null nếu chưa có. */
    synchronized byte[] get(String name) throws IOException {
        File f = new File(dir, name + ".json");
        return valid(name) && f.isFile() ? Files.readAllBytes(f.toPath()) : null;
    }

    synchronized void remove(String name) { if (valid(name)) new File(dir, name + ".json").delete(); }
}
