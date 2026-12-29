package com.church.presentation.mobile;

import java.io.BufferedReader;
import java.io.ByteArrayOutputStream;
import java.io.File;
import java.io.FileInputStream;
import java.io.FileOutputStream;
import java.io.IOException;
import java.io.InputStream;
import java.io.InputStreamReader;
import java.io.OutputStream;
import java.nio.charset.StandardCharsets;
import java.nio.file.Files;
import java.nio.file.Paths;
import java.security.MessageDigest;
import java.security.NoSuchAlgorithmException;
import java.util.ArrayList;
import java.util.Arrays;
import java.util.List;
import java.util.Map;
import java.util.regex.Matcher;
import java.util.regex.Pattern;
import java.util.zip.ZipEntry;
import java.util.zip.ZipInputStream;

/**
 * Tải video YouTube về máy bằng yt-dlp, như src/youtube-download.js của bản desktop. Không phụ thuộc Android.
 * Android chỉ cho chạy file nằm trong APK, nên Python và QuickJS đóng sẵn dưới dạng thư viện (lib*.so); yt-dlp là mã Python nên
 * tải bản mới nhất từ GitHub, đối chiếu SHA-256 rồi mới dùng. Hình và tiếng tải thành hai file rồi ghép bằng Muxer (Android), không cần ffmpeg.
 */
final class YtDownload {
    static final String RELEASE = "https://github.com/yt-dlp/yt-dlp/releases/latest/download/";
    private static final int MAX_TOOL = 40 * 1024 * 1024;
    private static final long DAY = 24L * 3600 * 1000;
    private static final Pattern ID = Pattern.compile("[A-Za-z0-9_-]{11}"), LINE = Pattern.compile("PFC (\\S+)\\s+([\\d.]+)%"), LINK = Pattern.compile("[\\w.+-]+\\.so[\\w.]*");

    interface Source { InputStream open(String url) throws IOException; }
    interface Progress { void at(String stage, int percent); }
    /** Ghép các file vừa tải (hình, tiếng) thành một mp4. */
    interface Join { void run(List<File> parts, File out) throws IOException; }
    static final class Stopped extends IOException { }

    private final File work, python, tool, parts, bin;
    private final YtStore store;
    private volatile boolean stop;
    private volatile Process process;

    YtDownload(YtStore store, File work, File bin) {
        this.store = store; this.work = work; this.bin = bin;
        python = new File(work, "python"); tool = new File(work, "yt-dlp"); parts = new File(work, "parts");
    }

    static boolean validId(String id) { return id != null && ID.matcher(id).matches(); }

    void stop() { stop = true; Process p = process; if (p != null) p.destroyForcibly(); }

    /** Hỏng mà yt-dlp đã cũ hơn một ngày thì lấy bản mới rồi thử lại một lần: YouTube hay đổi, bản cũ sẽ ngừng chạy. */
    void run(String id, Source source, Join join, Progress progress) throws IOException {
        if (!validId(id)) throw new IOException("ID video không hợp lệ");
        stop = false;
        progress.at("tool", 0);
        unpackPython();
        if (!tool.isFile()) fetchTool(source, progress);
        try { video(id, join, progress); }
        catch (Stopped e) { throw e; }
        catch (IOException e) {
            check();
            if (System.currentTimeMillis() - tool.lastModified() < DAY) throw e;
            fetchTool(source, progress);
            video(id, join, progress);
        }
        finally { delete(parts); }
    }

    private void video(String id, Join join, Progress progress) throws IOException {
        delete(parts);
        if (!parts.mkdirs()) throw new IOException("Không lưu được file");
        progress.at("video", 0);
        List<String> cmd = new ArrayList<>(Arrays.asList(new File(bin, "libpython.so").getPath(), tool.getPath()));
        cmd.addAll(args(id, parts, new File(bin, "libqjs.so").getPath()));
        ProcessBuilder b = new ProcessBuilder(cmd);
        environment(b.environment());
        String error = null, first = null;
        check();
        Process p = b.redirectErrorStream(true).start();
        process = p;
        if (stop) p.destroyForcibly();
        try (BufferedReader r = new BufferedReader(new InputStreamReader(p.getInputStream(), StandardCharsets.UTF_8))) {
            for (String s; (s = r.readLine()) != null; ) {
                Matcher m = LINE.matcher(s);
                if (m.matches()) { if (first == null) first = m.group(1); progress.at("video", percent(m.group(1).equals(first), Double.parseDouble(m.group(2)))); }
                else if (s.startsWith("ERROR")) error = s.replaceFirst("^ERROR:\\s*", "");
            }
            int code = p.waitFor();
            check();
            if (code != 0) throw new IOException(error == null ? "yt-dlp dừng với mã " + code : error.substring(0, Math.min(200, error.length())));
        } catch (InterruptedException e) { p.destroyForcibly(); throw new Stopped(); }
        catch (IOException e) { check(); throw e; }   // bị dừng giữa lúc đang đọc
        finally { process = null; }
        File[] got = parts.listFiles((d, n) -> n.matches(".*\\.(mp4|m4a)"));
        if (got == null || got.length == 0) throw new IOException("Video này không có bản mp4");
        progress.at("join", 99);
        File out = new File(parts, "out.tmp");
        join.run(Arrays.asList(got), out);
        check();
        store.accept(id, out);
    }

    /** File hình lớn hơn nhiều so với file tiếng: 0-92% cho file đầu, phần còn lại cho file sau. */
    static int percent(boolean first, double p) { p = Math.max(0, Math.min(100, p)); return (int) (first ? p * 0.92 : 92 + p * 0.06); }

    static List<String> args(String id, File out, String qjs) {
        if (!validId(id)) throw new IllegalArgumentException("id");
        return Arrays.asList("--ignore-config", "--no-playlist", "--no-mtime", "--no-cache-dir", "--newline", "--progress", "--fixup", "never",
            "--progress-template", "download:PFC %(info.format_id)s %(progress._percent_str)s", "--js-runtimes", "quickjs:" + qjs,
            "-f", "(bv[vcodec^=avc1][height<=1080][ext=mp4][protocol=https],ba[ext=m4a][protocol=https])/b[ext=mp4][height<=1080][protocol=https]",
            "-o", out.getPath().replace("%", "%%") + "/%(id)s.%(format_id)s.%(ext)s", "--", "https://www.youtube.com/watch?v=" + id);
    }

    private void environment(Map<String, String> e) {
        String usr = python.getPath() + "/usr";
        e.put("LD_LIBRARY_PATH", usr + "/lib");
        e.put("SSL_CERT_FILE", usr + "/etc/tls/cert.pem");
        e.put("PYTHONHOME", usr);
        e.put("PYTHONDONTWRITEBYTECODE", "1");
        e.put("PYTHONIOENCODING", "utf-8");
        e.put("HOME", work.getPath());
        e.put("TMPDIR", parts.getPath());
    }

    private void check() throws Stopped { if (stop) throw new Stopped(); }

    /* ---------- công cụ ---------- */

    /** Giải nén Python một lần cho mỗi bản app (nhận ra bằng cỡ gói). */
    void unpackPython() throws IOException {
        File zip = new File(bin, "libpython.zip.so"), mark = new File(python, "ok-" + zip.length());
        if (mark.isFile()) return;
        delete(python);
        try (InputStream in = new FileInputStream(zip)) { unzip(in, python); }
        if (!mark.createNewFile()) throw new IOException("Không lưu được file");
    }

    /** Gói của Termux: liên kết tượng trưng được ghi thành file nhỏ chứa tên file đích. */
    void unzip(InputStream in, File to) throws IOException {
        String root = to.getCanonicalPath() + File.separator;
        byte[] buf = new byte[64 * 1024];
        try (ZipInputStream z = new ZipInputStream(in)) {
            for (ZipEntry e; (e = z.getNextEntry()) != null; ) {
                check();
                File f = new File(to, e.getName());
                if (!f.getCanonicalPath().startsWith(root)) throw new IOException("Gói công cụ bị hỏng");
                if (e.isDirectory()) { f.mkdirs(); continue; }
                f.getParentFile().mkdirs();
                try (OutputStream out = new FileOutputStream(f)) { for (int n; (n = z.read(buf)) > 0; ) out.write(buf, 0, n); }
                if (f.length() < 64 && LINK.matcher(f.getName()).matches()) {
                    String target = new String(Files.readAllBytes(f.toPath()), StandardCharsets.UTF_8);
                    if (LINK.matcher(target).matches()) { Files.delete(f.toPath()); Files.createSymbolicLink(f.toPath(), Paths.get(target)); }
                }
            }
        }
    }

    void fetchTool(Source source, Progress progress) throws IOException {
        progress.at("tool", 0);
        String want = checksum(new String(read(source.open(RELEASE + "SHA2-256SUMS"), 1024 * 1024), StandardCharsets.UTF_8), "yt-dlp");
        byte[] b = read(source.open(RELEASE + "yt-dlp"), MAX_TOOL);
        MessageDigest sha;
        try { sha = MessageDigest.getInstance("SHA-256"); } catch (NoSuchAlgorithmException e) { throw new IllegalStateException(e); }
        if (want == null || !want.equals(MediaPack.hex(sha.digest(b)))) throw new IOException("Công cụ tải về không khớp mã kiểm tra");
        File tmp = new File(work, "yt-dlp.part");
        work.mkdirs();
        try (OutputStream out = new FileOutputStream(tmp)) { out.write(b); }
        if (!tmp.renameTo(tool)) throw new IOException("Không lưu được file");
        tool.setLastModified(System.currentTimeMillis());
    }

    static String checksum(String sums, String name) {
        Matcher m = Pattern.compile("(?m)^([0-9a-fA-F]{64})[ \\t]+\\*?" + Pattern.quote(name) + "\\r?$").matcher(sums);
        return m.find() ? m.group(1).toLowerCase(java.util.Locale.ROOT) : null;
    }

    private byte[] read(InputStream from, int max) throws IOException {
        try (InputStream in = from) {
            ByteArrayOutputStream out = new ByteArrayOutputStream();
            byte[] buf = new byte[64 * 1024];
            for (int n; (n = in.read(buf)) > 0; ) { check(); out.write(buf, 0, n); if (out.size() > max) throw new IOException("File tải về quá lớn"); }
            return out.toByteArray();
        }
    }

    static void delete(File f) {
        File[] in = Files.isSymbolicLink(f.toPath()) ? null : f.listFiles();
        if (in != null) for (File x : in) delete(x);
        f.delete();
    }
}
