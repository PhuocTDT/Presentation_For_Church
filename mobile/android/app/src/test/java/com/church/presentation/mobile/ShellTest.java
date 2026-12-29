package com.church.presentation.mobile;

import static org.junit.Assert.assertArrayEquals;
import static org.junit.Assert.assertEquals;
import static org.junit.Assert.assertFalse;
import static org.junit.Assert.assertNotNull;
import static org.junit.Assert.assertNull;
import static org.junit.Assert.assertTrue;

import org.junit.Rule;
import org.junit.Test;
import org.junit.rules.TemporaryFolder;

import java.io.BufferedReader;
import java.io.ByteArrayInputStream;
import java.io.File;
import java.io.FileNotFoundException;
import java.io.IOException;
import java.io.InputStream;
import java.io.InputStreamReader;
import java.net.Socket;
import java.nio.charset.StandardCharsets;
import java.util.Arrays;

public class ShellTest {
    @Rule public TemporaryFolder tmp = new TemporaryFolder();

    @Test public void byteRange() {
        assertArrayEquals(new long[] { 0, 99 }, ByteRange.parse("bytes=0-", 100));
        assertArrayEquals(new long[] { 10, 19 }, ByteRange.parse("bytes=10-19", 100));
        assertArrayEquals(new long[] { 90, 99 }, ByteRange.parse("bytes=90-500", 100));
        assertArrayEquals(new long[] { 95, 99 }, ByteRange.parse("bytes=-5", 100));
        for (String bad : new String[] { null, "", "bytes=-", "bytes=100-", "bytes=20-10", "bytes=0-1,3-4", "x" }) assertNull(bad, ByteRange.parse(bad, 100));
        assertNull(ByteRange.parse("bytes=0-", 0));
    }

    private static InputStream data() { return new ByteArrayInputStream(new byte[] { 1, 2, 3 }); }

    @Test public void mediaStore() throws IOException {
        File dir = tmp.newFolder("media");
        MediaStore m = new MediaStore(dir);
        assertEquals("Nền đẹp.jpg", m.add("Nền đẹp.JPG", "image/jpeg", data(), n -> {}));
        assertEquals("Nền đẹp (2).jpg", m.add("Nền đẹp.jpg", "image/jpeg", data(), n -> {}));
        assertEquals("media.mp4", m.add(null, "video/mp4", data(), n -> {}));
        String odd = m.add("../../databases/x.png", "image/png", data(), n -> {});
        assertFalse(odd, odd.contains("/"));
        assertEquals(4, m.list().size());
        assertEquals(4, dir.list().length);
        for (String bad : new String[] { "../a.jpg", "a/b.jpg", "..", "", null, ".jpg", "khongco.jpg", "a.txt" }) assertNull(bad, m.file(bad));
        assertEquals("Mới.jpg", m.rename("Nền đẹp.jpg", "Mới.jpg"));
        assertNull(m.rename("khongco.jpg", "a.jpg"));
        assertNotNull(m.file("Mới.jpg"));
        assertTrue(m.remove("Mới.jpg"));
        assertNull(m.file("Mới.jpg"));
        try { m.add("virus.apk", "application/zip", data(), n -> {}); throw new AssertionError("phải từ chối"); } catch (IOException e) { /* đúng */ }
        InputStream broken = new InputStream() { @Override public int read() throws IOException { throw new IOException("mất kết nối"); } };
        try { m.add("dang-do.mp4", "video/mp4", broken, n -> {}); throw new AssertionError("phải lỗi"); } catch (IOException e) { /* đúng */ }
        assertEquals("nhập dở không để lại rác", 3, dir.list().length);
    }

    private static String get(int port, String path, String host, String method) throws IOException {
        try (Socket s = new Socket("127.0.0.1", port)) {
            s.setSoTimeout(3000);
            s.getOutputStream().write((method + " " + path + " HTTP/1.1\r\nHost: " + host + "\r\n\r\n").getBytes(StandardCharsets.UTF_8));
            BufferedReader r = new BufferedReader(new InputStreamReader(s.getInputStream(), StandardCharsets.UTF_8));
            StringBuilder b = new StringBuilder();
            for (String l; (l = r.readLine()) != null; ) b.append(l).append('\n');
            return b.toString();
        }
    }

    @Test public void obsServer() throws Exception {
        ObsServer o = new ObsServer(p -> { if (!Arrays.asList("obs/index.html", "obs/lower.js").contains(p)) throw new FileNotFoundException(p); return new ByteArrayInputStream("nội dung".getBytes(StandardCharsets.UTF_8)); }, "khoa", () -> {});
        int port = o.start();
        String ip = "192.168.1.5:" + port;
        try {
            String ok = get(port, "/khoa/", ip, "GET");
            assertTrue(ok, ok.startsWith("HTTP/1.1 200") && ok.contains("nội dung") && ok.contains("Content-Security-Policy") && !ok.contains("Access-Control"));
            assertTrue(get(port, "/", ip, "GET").startsWith("HTTP/1.1 404"));
            assertTrue(get(port, "/sai/events", ip, "GET").startsWith("HTTP/1.1 404"));
            assertTrue(get(port, "/khoa/fonts/a/../../index.html", ip, "GET").startsWith("HTTP/1.1 404"));
            assertTrue(get(port, "/khoa/", "evil.com", "GET").startsWith("HTTP/1.1 403"));
            assertTrue(get(port, "/khoa/", ip, "POST").startsWith("HTTP/1.1 405"));
            o.update("{\"text\":\"một\"}");
            try (Socket s = new Socket("127.0.0.1", port)) {
                s.setSoTimeout(3000);
                s.getOutputStream().write(("GET /khoa/events HTTP/1.1\r\nHost: " + ip + "\r\n\r\n").getBytes(StandardCharsets.UTF_8));
                BufferedReader r = new BufferedReader(new InputStreamReader(s.getInputStream(), StandardCharsets.UTF_8));
                assertEquals("data: {\"text\":\"một\"}", nextData(r));
                o.update("{\"text\":\"hai\"}");
                String next = nextData(r);
                while ("data: {\"text\":\"một\"}".equals(next)) next = nextData(r);   // máy vừa nối có thể nhận trạng thái cũ hai lần, vô hại
                assertEquals("data: {\"text\":\"hai\"}", next);
                assertEquals(1, o.clientCount());
                o.setKey("moi");
                assertNull("đổi mã thì ngắt kết nối cũ", nextData(r));
            }
            assertTrue(get(port, "/khoa/", ip, "GET").startsWith("HTTP/1.1 404"));
        } finally { o.stop(); }
        assertEquals(0, o.port());
        assertTrue("bật lại được", o.start() > 0);
        o.stop();
    }

    private static String nextData(BufferedReader r) throws IOException {
        for (String l; (l = r.readLine()) != null; ) if (l.startsWith("data:")) return l;
        return null;
    }

    @Test public void docStore() throws IOException {
        File dir = tmp.newFolder("store");
        DocStore d = new DocStore(dir);
        assertNull(d.get("songs"));
        d.put("songs", "[\"Đấng\"]");
        d.put("songs", "[]");
        assertEquals("[]", new String(new DocStore(dir).get("songs"), StandardCharsets.UTF_8));
        assertArrayEquals("không để lại file tạm", new String[] { "songs.json" }, dir.list());
        for (String bad : new String[] { "", "../x", "a/b", "A", "x.json", null }) {
            assertFalse(DocStore.valid(bad));
            try { d.put(bad, "x"); throw new AssertionError(bad); } catch (IOException e) { /* đúng */ }
        }
        d.remove("songs");
        assertNull(d.get("songs"));
    }

    @Test public void netAllowsOnlyOwnServers() {
        for (String ok : new String[] { "https://channel.worship-official.link/api/room/A/admin/config", "wss://channel.worship-official.link/ws", "https://identity.worship-official.link/login", "https://www.youtube.com/oembed?format=json&url=x" }) assertTrue(ok, Net.allowed(ok));
        for (String bad : new String[] { null, "", "http://identity.worship-official.link/", "https://identity.worship-official.link:8443/", "https://identity.worship-official.link@evil.example/", "https://a@identity.worship-official.link/", "https://identity.worship-official.link.evil.example/", "https://www.youtube.com/watch?v=x", "https://www.youtube.com/oembed/../watch", "file:///etc/hosts", "https://127.0.0.1/" }) assertFalse(bad, Net.allowed(bad));
    }

    @Test public void fontStore() throws IOException {
        MediaStore f = MediaStore.fonts(tmp.newFolder("fonts"));
        assertEquals("Lora.ttf", f.add("Lora.TTF", "font/ttf", data(), n -> {}));
        try { f.add("x.jpg", "image/jpeg", data(), n -> {}); throw new AssertionError(); } catch (IOException e) { /* đúng */ }
        assertEquals(Arrays.asList("Lora.ttf"), f.list());
        assertNull(f.file("../store/songs.json"));
    }

    @Test public void mediaPackResumesAndRejectsDamagedFiles() throws IOException {
        MediaStore m = new MediaStore(tmp.newFolder("pack"));
        String ok = "039058c6f2c0cb492c533b0a4d14ef77cc0f78abccced5287d84a1a2011cfb81";   // SHA-256 của 1,2,3
        MediaPack.Item a = new MediaPack.Item("a.jpg", ok, 3), b = new MediaPack.Item("b.mp4", ok, 3), bad = new MediaPack.Item("c.jpg", ok.replace('0', '1'), 3), shorter = new MediaPack.Item("d.jpg", ok, 4);
        int[] opened = { 0 };
        MediaPack.Source src = k -> { opened[0]++; return data(); };
        boolean[] stop = { false };
        try { MediaPack.run(Arrays.asList(a, b), m, src, () -> stop[0], (f, n, d, t) -> stop[0] = true); throw new AssertionError(); } catch (MediaPack.Stopped e) { /* đúng */ }
        assertTrue("dừng giữa chừng không để lại file dở", m.list().size() < 2);
        long[] end = { 0, 0 };
        MediaPack.run(Arrays.asList(a, b), m, src, () -> false, (f, n, d, t) -> { end[0] = d; end[1] = t; });
        assertEquals(Arrays.asList("a.jpg", "b.mp4"), m.list());
        assertArrayEquals(new long[] { 6, 6 }, end);
        opened[0] = 0;
        assertEquals(0, MediaPack.run(Arrays.asList(a, b), m, src, () -> false, (f, n, d, t) -> {}));
        assertEquals("đã có thì không tải lại", 0, opened[0]);
        for (MediaPack.Item i : new MediaPack.Item[] { bad, shorter }) try { MediaPack.run(Arrays.asList(i), m, src, () -> false, (f, n, d, t) -> {}); throw new AssertionError(i.name); } catch (IOException e) { assertNull(m.file(i.name)); }
    }

    /* ---------- tải YouTube ---------- */
    private static final String YT = "dQw4w9WgXcQ";

    @Test public void ytArgsOnlyFromValidId() {
        java.util.List<String> a = YtDownload.args(YT, new File("/a/100%/x"), "/lib/libqjs.so");
        assertEquals("https://www.youtube.com/watch?v=" + YT, a.get(a.size() - 1));
        assertEquals("--", a.get(a.size() - 2));
        assertTrue(a.contains("--ignore-config") && a.contains("/a/100%%/x/%(id)s.%(format_id)s.%(ext)s"));
        for (String bad : new String[] { "--exec=x", "../../etc/x", "", "dQw4w9WgXcQ1", "dQw4w9WgXc\n" }) assertFalse(bad, YtDownload.validId(bad));
        assertEquals(46, YtDownload.percent(true, 50));
        assertEquals(98, YtDownload.percent(false, 100));
    }

    @Test public void ytToolNeedsMatchingChecksum() throws Exception {
        File d = java.nio.file.Files.createTempDirectory("yt").toFile();
        byte[] tool = "yt".getBytes();
        String sum = MediaPack.hex(java.security.MessageDigest.getInstance("SHA-256").digest(tool)), other = sum.replace(sum.charAt(0), sum.charAt(0) == 'a' ? 'b' : 'a');
        for (String list : new String[] { other + "  yt-dlp\n" + sum + "  yt-dlp.exe\n", "" }) {
            YtDownload y = new YtDownload(new YtStore(new File(d, "v")), new File(d, "w"), d);
            try { y.fetchTool(u -> new java.io.ByteArrayInputStream(u.endsWith("SUMS") ? list.getBytes() : tool), (s, p) -> { }); org.junit.Assert.fail(); } catch (java.io.IOException e) { /* đúng */ }
            assertFalse(new File(d, "w/yt-dlp").exists());
        }
        new YtDownload(new YtStore(new File(d, "v")), new File(d, "w"), d).fetchTool(u -> new java.io.ByteArrayInputStream(u.endsWith("SUMS") ? (sum + "  yt-dlp\n").getBytes() : tool), (s, p) -> { });
        assertEquals(2, new File(d, "w/yt-dlp").length());
        YtDownload.delete(d);
    }

    @Test public void ytUnzipMakesLinksAndStaysInside() throws Exception {
        File d = java.nio.file.Files.createTempDirectory("yt").toFile();
        YtDownload y = new YtDownload(new YtStore(new File(d, "v")), d, d);
        y.unzip(zip("usr/lib/liba.so.1.2", "ELF", "usr/lib/liba.so", "liba.so.1.2"), new File(d, "p"));
        assertTrue(java.nio.file.Files.isSymbolicLink(new File(d, "p/usr/lib/liba.so").toPath()));
        assertEquals(3, new File(d, "p/usr/lib/liba.so").length());
        try { y.unzip(zip("../../x", "a"), new File(d, "p")); org.junit.Assert.fail(); } catch (java.io.IOException e) { /* đúng */ }
        YtDownload.delete(d);
    }
    private static java.io.InputStream zip(String... kv) throws java.io.IOException {
        java.io.ByteArrayOutputStream b = new java.io.ByteArrayOutputStream();
        try (java.util.zip.ZipOutputStream z = new java.util.zip.ZipOutputStream(b)) { for (int i = 0; i < kv.length; i += 2) { z.putNextEntry(new java.util.zip.ZipEntry(kv[i])); z.write(kv[i + 1].getBytes()); } }
        return new java.io.ByteArrayInputStream(b.toByteArray());
    }

    @Test public void ytStoreListsAndRemoves() throws Exception {
        File d = java.nio.file.Files.createTempDirectory("yt").toFile(), f = new File(d, "tmp");
        YtStore s = new YtStore(new File(d, "v"));
        java.nio.file.Files.write(f.toPath(), new byte[5]);
        s.accept(YT, f);
        assertEquals("YouTube " + YT, s.list().get(0).title);
        s.title(YT, "Tên\n1");
        assertEquals("Tên 1", s.list().get(0).title);
        assertEquals(null, s.file("../v/" + YT));
        assertTrue(s.remove(YT) && s.list().isEmpty() && !s.remove(YT));
        YtDownload.delete(d);
    }
}
