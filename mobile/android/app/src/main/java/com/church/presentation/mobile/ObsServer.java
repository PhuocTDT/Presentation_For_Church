package com.church.presentation.mobile;

import java.io.BufferedInputStream;
import java.io.IOException;
import java.io.InputStream;
import java.io.OutputStream;
import java.net.InetAddress;
import java.net.InetSocketAddress;
import java.net.ServerSocket;
import java.net.Socket;
import java.net.URLDecoder;
import java.nio.charset.StandardCharsets;
import java.util.ArrayList;
import java.util.List;
import java.util.Set;
import java.util.concurrent.ConcurrentHashMap;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import java.util.concurrent.RejectedExecutionException;
import java.util.concurrent.ScheduledExecutorService;
import java.util.concurrent.SynchronousQueue;
import java.util.concurrent.ThreadPoolExecutor;
import java.util.concurrent.TimeUnit;
import java.util.regex.Pattern;

/**
 * Phụ đề dưới cho OBS, cùng trang với bản desktop (src/obs). Khác desktop: OBS chạy ở máy khác nên phải nghe trên Wi-Fi.
 * Vì vậy mọi đường dẫn nằm sau /<mã ngẫu nhiên>/; chỉ GET, chỉ file có sẵn trong assets, Host phải là địa chỉ IP
 * (chặn DNS rebinding), không CORS. Không phụ thuộc Android (test bằng JUnit).
 */
final class ObsServer {
    interface Files { InputStream open(String path) throws IOException; }

    static final int PORT = 17321;
    private static final int PORT_TRIES = 6, MAX_CLIENTS = 8, MAX_REQUEST = 8192;
    private static final Pattern HOST = Pattern.compile("\\d{1,3}(\\.\\d{1,3}){3}(:\\d{1,5})?");
    private static final Pattern FONT = Pattern.compile("fonts/[A-Za-z0-9_-]+/[^/\\\\]+\\.(ttf|otf|woff2?)");
    private static final String CSP = "default-src 'none'; script-src 'self'; style-src 'self' 'unsafe-inline'; font-src 'self'; connect-src 'self'; base-uri 'none'; form-action 'none'";

    private final Files files;
    private final Runnable onClients;
    private final Set<Socket> clients = ConcurrentHashMap.newKeySet();
    private final Set<Socket> open = ConcurrentHashMap.newKeySet();
    private volatile ServerSocket server;
    private volatile String key;
    private volatile String state = "{}";
    private ExecutorService workers;
    private ScheduledExecutorService sender;   // một luồng duy nhất ghi cho các kết nối đang nghe

    ObsServer(Files files, String key, Runnable onClients) { this.files = files; this.key = key; this.onClients = onClients; }

    synchronized int start() throws IOException {
        if (server != null) return server.getLocalPort();
        IOException last = null;
        ServerSocket s = null;
        for (int i = 0; i < PORT_TRIES && s == null; i++) {
            ServerSocket t = new ServerSocket();
            try { t.setReuseAddress(true); t.bind(new InetSocketAddress((InetAddress) null, PORT + i)); s = t; }
            catch (IOException e) { last = e; t.close(); }
        }
        if (s == null) throw last;
        server = s;
        workers = new ThreadPoolExecutor(0, 24, 20, TimeUnit.SECONDS, new SynchronousQueue<>());
        sender = Executors.newSingleThreadScheduledExecutor();
        sender.scheduleWithFixedDelay(() -> write(": ping\n\n"), 10, 10, TimeUnit.SECONDS);   // nhận ra OBS đã đóng
        ServerSocket fs = s;
        Thread t = new Thread(() -> accept(fs), "obs-accept");
        t.setDaemon(true);
        t.start();
        return s.getLocalPort();
    }

    synchronized void stop() {
        if (server == null) return;
        close(server);
        server = null;
        workers.shutdownNow();
        sender.shutdownNow();
        for (Socket c : open) close(c);
        open.clear();
        clients.clear();
    }

    int port() { ServerSocket s = server; return s == null ? 0 : s.getLocalPort(); }
    int clientCount() { return clients.size(); }
    void setKey(String k) { key = k; for (Socket c : clients) close(c); clients.clear(); }

    synchronized void update(String json) {
        state = json;
        if (server != null) sender.execute(() -> write("data: " + json + "\n\n"));
    }

    private void write(String text) {
        byte[] b = text.getBytes(StandardCharsets.UTF_8);
        boolean lost = false;
        for (Socket c : new ArrayList<>(clients)) {
            try { c.getOutputStream().write(b); c.getOutputStream().flush(); }
            catch (IOException e) { clients.remove(c); open.remove(c); close(c); lost = true; }
        }
        if (lost) onClients.run();
    }

    private void accept(ServerSocket s) {
        while (!s.isClosed()) {
            Socket c = null;
            try {
                c = s.accept();
                Socket fc = c;
                open.add(fc);
                workers.execute(() -> serve(fc));
            } catch (IOException e) {
                if (s.isClosed()) return;
            } catch (RejectedExecutionException e) {
                open.remove(c); close(c);
            }
        }
    }

    private void serve(Socket c) {
        boolean keep = false;
        try {
            c.setSoTimeout(5000);
            c.setTcpNoDelay(true);
            String[] head = readHead(c.getInputStream());
            keep = respond(c, head);
        } catch (IOException | RuntimeException e) { /* yêu cầu hỏng hoặc máy kia ngắt */ }
        finally { if (!keep) { open.remove(c); close(c); } }
    }

    private static String[] readHead(InputStream raw) throws IOException {
        InputStream in = new BufferedInputStream(raw);
        StringBuilder sb = new StringBuilder();
        for (int b; (b = in.read()) >= 0; ) {
            sb.append((char) b);
            if (sb.length() > MAX_REQUEST) throw new IOException("quá dài");
            int n = sb.length();
            if (n >= 4 && sb.charAt(n - 1) == '\n' && sb.charAt(n - 2) == '\r' && sb.charAt(n - 3) == '\n') return sb.toString().split("\r\n");
        }
        throw new IOException("thiếu header");
    }

    /** true = giữ kết nối (luồng sự kiện). */
    private boolean respond(Socket c, String[] head) throws IOException {
        OutputStream out = c.getOutputStream();
        String[] req = head[0].split(" ");
        String host = "";
        for (int i = 1; i < head.length; i++) if (head[i].regionMatches(true, 0, "host:", 0, 5)) host = head[i].substring(5).trim();
        if (req.length != 3) { status(out, 400); return false; }
        if (!HOST.matcher(host).matches()) { status(out, 403); return false; }
        if (!req[0].equals("GET")) { status(out, 405); return false; }
        String path = URLDecoder.decode(req[1].split("\\?", 2)[0].replace("+", "%2B"), "UTF-8");
        String prefix = "/" + key + "/";
        if (!path.startsWith(prefix)) { status(out, 404); return false; }
        path = path.substring(prefix.length());
        if (path.equals("events")) {
            if (clients.size() >= MAX_CLIENTS) { status(out, 503); return false; }
            out.write(header(200, "text/event-stream; charset=utf-8", -1));
            out.write("retry: 2000\n\n".getBytes(StandardCharsets.UTF_8));
            out.flush();
            clients.add(c);
            synchronized (this) { if (server != null) { String s = state; sender.execute(() -> write("data: " + s + "\n\n")); } }
            onClients.run();
            return true;
        }
        String asset = asset(path);
        if (asset == null) { status(out, 404); return false; }
        byte[] body;
        try (InputStream in = files.open(asset)) { body = readAll(in); }
        catch (IOException e) { status(out, 404); return false; }
        out.write(header(200, contentType(asset), body.length));
        out.write(body);
        out.flush();
        return false;
    }

    private static String asset(String path) {
        switch (path) {
            case "": return "obs/index.html";
            case "lower.js": return "obs/lower.js";
            case "fonts.css": return "obs/fonts.css";
            default: return FONT.matcher(path).matches() && !path.contains("..") ? path : null;
        }
    }

    private static String contentType(String p) { String m = Mime.of(p); return m.startsWith("text/") ? m + "; charset=utf-8" : m; }

    private static byte[] readAll(InputStream in) throws IOException {
        java.io.ByteArrayOutputStream o = new java.io.ByteArrayOutputStream();
        byte[] b = new byte[16384];
        for (int n; (n = in.read(b)) > 0; ) o.write(b, 0, n);
        return o.toByteArray();
    }

    private static byte[] header(int code, String type, int length) {
        String h = "HTTP/1.1 " + code + " X\r\nContent-Type: " + type + "\r\nCache-Control: no-store\r\nX-Content-Type-Options: nosniff\r\nReferrer-Policy: no-referrer\r\nContent-Security-Policy: " + CSP + "\r\n"
            + (length >= 0 ? "Content-Length: " + length + "\r\n" : "") + "Connection: close\r\n\r\n";
        return h.getBytes(StandardCharsets.UTF_8);
    }
    private static void status(OutputStream out, int code) throws IOException { out.write(header(code, "text/plain", 0)); out.flush(); }
    private static void close(java.io.Closeable c) { try { if (c != null) c.close(); } catch (IOException e) { /* đã đóng */ } }
}
