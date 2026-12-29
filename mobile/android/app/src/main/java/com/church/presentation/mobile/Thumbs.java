package com.church.presentation.mobile;

import android.graphics.Bitmap;
import android.graphics.BitmapFactory;
import android.graphics.Matrix;
import android.media.ExifInterface;
import android.media.MediaMetadataRetriever;

import java.io.File;
import java.io.FileOutputStream;
import java.io.IOException;

/** Ảnh nhỏ của ảnh và video đã nhập, tạo một lần rồi giữ trong cache. Màn chiếu vẫn dùng file gốc. */
final class Thumbs {
    private static final int WIDTH = 640;
    private final File dir;

    Thumbs(File cache) { dir = new File(cache, "thumbs"); dir.mkdirs(); }

    /** Làm lần lượt: mở 50 video cùng lúc sẽ hết bộ nhớ. */
    synchronized File get(File src) throws IOException {
        File out = new File(dir, Integer.toHexString(src.getName().hashCode()) + "-" + Long.toHexString(src.length()) + "-" + Long.toHexString(src.lastModified()) + ".jpg");
        if (out.isFile()) return out;
        Bitmap b = null;
        try { b = Mime.of(src.getName()).startsWith("video/") ? video(src) : image(src); } catch (RuntimeException | OutOfMemoryError e) { /* file hỏng */ }
        if (b == null) throw new IOException("không tạo được ảnh nhỏ");
        File tmp = new File(dir, out.getName() + ".tmp");
        try (FileOutputStream o = new FileOutputStream(tmp)) { b.compress(Bitmap.CompressFormat.JPEG, 82, o); }
        b.recycle();
        if (!tmp.renameTo(out)) throw new IOException("không lưu được ảnh nhỏ");
        return out;
    }

    private static Bitmap image(File f) throws IOException {
        BitmapFactory.Options o = new BitmapFactory.Options();
        o.inJustDecodeBounds = true;
        BitmapFactory.decodeFile(f.getPath(), o);
        if (o.outWidth <= 0) return null;
        o.inSampleSize = Math.max(1, Integer.highestOneBit(Math.max(1, o.outWidth / WIDTH)));
        o.inJustDecodeBounds = false;
        Bitmap b = BitmapFactory.decodeFile(f.getPath(), o);
        if (b == null) return null;
        int turn = new ExifInterface(f.getPath()).getAttributeInt(ExifInterface.TAG_ORIENTATION, 1);
        int deg = turn == 6 ? 90 : turn == 3 ? 180 : turn == 8 ? 270 : 0;
        if (deg != 0) { Matrix m = new Matrix(); m.postRotate(deg); b = Bitmap.createBitmap(b, 0, 0, b.getWidth(), b.getHeight(), m, true); }
        return small(b);
    }

    private static Bitmap video(File f) throws IOException {
        MediaMetadataRetriever r = new MediaMetadataRetriever();
        try {
            r.setDataSource(f.getPath());
            Bitmap b = r.getFrameAtTime(2_000_000);
            if (b == null) b = r.getFrameAtTime();
            return b == null ? null : small(b);
        } finally { r.release(); }
    }

    private static Bitmap small(Bitmap b) {
        if (b.getWidth() <= WIDTH) return b;
        return Bitmap.createScaledBitmap(b, WIDTH, Math.max(1, b.getHeight() * WIDTH / b.getWidth()), true);
    }
}
