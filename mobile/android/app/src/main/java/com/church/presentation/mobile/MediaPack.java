package com.church.presentation.mobile;

import java.io.FilterInputStream;
import java.io.IOException;
import java.io.InputStream;
import java.security.MessageDigest;
import java.security.NoSuchAlgorithmException;
import java.util.List;
import java.util.function.BooleanSupplier;

/** Tải kho media của hội thánh (R2, qua cloud/worker) vào MediaStore. File đã có thì bỏ qua, nên dừng rồi tải lại là tiếp phần còn thiếu. Không phụ thuộc Android. */
final class MediaPack {
    interface Source { InputStream open(String key) throws IOException; }
    interface Progress { void at(int file, int files, long bytes, long total); }
    static final class Item {
        final String name, key; final long size;
        Item(String name, String key, long size) { this.name = name; this.key = key; this.size = size; }
    }
    static final class Stopped extends IOException { }

    private MediaPack() { }

    /** Trả số file vừa tải. Lỗi hoặc bị dừng thì ném ngoại lệ; các file đã xong vẫn được giữ. */
    static int run(List<Item> items, MediaStore to, Source from, BooleanSupplier stop, Progress progress) throws IOException {
        long total = 0, done = 0;
        for (Item i : items) total += i.size;
        int n = 0, at = 0;
        for (Item i : items) {
            at++;
            if (!to.has(i.name)) {
                if (stop.getAsBoolean()) throw new Stopped();
                final int file = at; final long base = done, all = total;
                try (InputStream in = new Checked(from.open(i.key), i, stop)) { to.add(i.name, null, in, b -> progress.at(file, items.size(), base + b, all)); }
                n++;
            }
            done += i.size;
        }
        return n;
    }

    /** Đọc tới cuối mà sai cỡ hoặc sai mã SHA-256 thì báo lỗi, MediaStore sẽ bỏ file dở. */
    private static final class Checked extends FilterInputStream {
        private final Item item; private final BooleanSupplier stop; private final MessageDigest sha; private long read;
        Checked(InputStream in, Item item, BooleanSupplier stop) {
            super(in); this.item = item; this.stop = stop;
            try { sha = MessageDigest.getInstance("SHA-256"); } catch (NoSuchAlgorithmException e) { throw new IllegalStateException(e); }
        }
        @Override public int read(byte[] b, int off, int len) throws IOException {
            if (stop.getAsBoolean()) throw new Stopped();
            int n = in.read(b, off, len);
            if (n > 0) { sha.update(b, off, n); read += n; }
            if (read > item.size || (n < 0 && (read != item.size || !hex(sha.digest()).equals(item.key)))) throw new IOException("File tải về bị lỗi: " + item.name);
            return n;
        }
    }

    static String hex(byte[] b) { StringBuilder s = new StringBuilder(); for (byte x : b) s.append(Character.forDigit((x >> 4) & 15, 16)).append(Character.forDigit(x & 15, 16)); return s.toString(); }
}
