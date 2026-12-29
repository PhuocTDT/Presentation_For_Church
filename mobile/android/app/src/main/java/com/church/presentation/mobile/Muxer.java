package com.church.presentation.mobile;

import android.media.MediaCodec;
import android.media.MediaExtractor;
import android.media.MediaFormat;
import android.media.MediaMuxer;

import java.io.File;
import java.io.IOException;
import java.nio.ByteBuffer;
import java.util.ArrayList;
import java.util.List;

/** Ghép file hình và file tiếng thành một mp4, chép nguyên dữ liệu, không nén lại. */
final class Muxer {
    private Muxer() { }

    static void join(List<File> parts, File out) throws IOException {
        List<MediaExtractor> in = new ArrayList<>();
        MediaMuxer mux = null;
        try {
            mux = new MediaMuxer(out.getPath(), MediaMuxer.OutputFormat.MUXER_OUTPUT_MPEG_4);
            List<Integer> track = new ArrayList<>();
            int max = 1 << 20;
            boolean video = false, audio = false;
            for (File f : parts) {
                MediaExtractor x = new MediaExtractor();
                in.add(x);
                x.setDataSource(f.getPath());
                int at = -1;
                for (int i = 0; i < x.getTrackCount(); i++) {
                    MediaFormat m = x.getTrackFormat(i);
                    String mime = m.getString(MediaFormat.KEY_MIME);
                    boolean v = mime != null && mime.startsWith("video/"), a = mime != null && mime.startsWith("audio/");
                    if (v && video || a && audio || !v && !a) continue;
                    if (at >= 0) {   // file có sẵn cả hình lẫn tiếng: mở thêm một lần cho đường thứ hai
                        x = new MediaExtractor();
                        in.add(x);
                        x.setDataSource(f.getPath());
                    }
                    x.selectTrack(i);
                    at = i;
                    track.add(mux.addTrack(m));
                    if (m.containsKey(MediaFormat.KEY_MAX_INPUT_SIZE)) max = Math.max(max, m.getInteger(MediaFormat.KEY_MAX_INPUT_SIZE));
                    if (v) video = true; else audio = true;
                }
                if (at < 0) { in.remove(x); x.release(); }
            }
            if (!video) throw new IOException("File tải về không có hình");
            mux.start();
            ByteBuffer buf = ByteBuffer.allocate(max);
            MediaCodec.BufferInfo b = new MediaCodec.BufferInfo();
            // Luôn chép mẫu có mốc thời gian nhỏ nhất, để hình và tiếng nằm xen kẽ (tua không phải đọc khắp file)
            for (;;) {
                int k = -1;
                long t = Long.MAX_VALUE;
                for (int i = 0; i < in.size(); i++) { long s = in.get(i).getSampleTime(); if (s >= 0 && s < t) { t = s; k = i; } }
                if (k < 0) break;
                MediaExtractor x = in.get(k);
                int n = x.readSampleData(buf, 0);
                if (n < 0) break;
                b.set(0, n, t, (x.getSampleFlags() & MediaExtractor.SAMPLE_FLAG_SYNC) != 0 ? MediaCodec.BUFFER_FLAG_KEY_FRAME : 0);
                mux.writeSampleData(track.get(k), buf, b);
                x.advance();
            }
            mux.stop();
        } catch (IllegalStateException | IllegalArgumentException e) {
            throw new IOException("Không ghép được hình và tiếng", e);
        } finally {
            for (MediaExtractor x : in) x.release();
            if (mux != null) try { mux.release(); } catch (IllegalStateException e) { /* chưa kịp chạy */ }
        }
    }
}
