package com.church.presentation.mobile;

import org.json.JSONException;
import org.json.JSONObject;

import java.io.IOException;
import java.util.Iterator;
import java.util.Map;
import java.util.concurrent.ConcurrentHashMap;
import java.util.concurrent.TimeUnit;
import java.util.function.Consumer;

import okhttp3.Call;
import okhttp3.Callback;
import okhttp3.HttpUrl;
import okhttp3.OkHttpClient;
import okhttp3.Request;
import okhttp3.RequestBody;
import okhttp3.Response;
import okhttp3.WebSocket;
import okhttp3.WebSocketListener;

/** Gọi mạng hộ trang web (CORS không cho trang gửi X-Admin-Secret). Chỉ tới máy chủ của dự án và oEmbed của YouTube, chỉ các header biết trước. */
final class Net {
    private static final String CHANNEL = "channel.worship-official.link", IDENTITY = "identity.worship-official.link";
    private static final long MAX_BODY = 8L * 1024 * 1024;

    private final OkHttpClient http = new OkHttpClient.Builder().followRedirects(false).followSslRedirects(false).callTimeout(35, TimeUnit.SECONDS).build();
    private final OkHttpClient sockets = http.newBuilder().callTimeout(0, TimeUnit.SECONDS).pingInterval(30, TimeUnit.SECONDS).build();
    private final OkHttpClient files = http.newBuilder().callTimeout(0, TimeUnit.SECONDS).readTimeout(30, TimeUnit.SECONDS).build();
    private final OkHttpClient tools = files.newBuilder().followRedirects(true).build();   // chỉ cho release(): GitHub chuyển tiếp, https sang https
    private final Map<Integer, WebSocket> open = new ConcurrentHashMap<>();
    private final Consumer<JSONObject> send;   // được gọi từ luồng mạng

    Net(Consumer<JSONObject> send) { this.send = send; }

    static boolean allowed(String url) {
        HttpUrl u = HttpUrl.parse(url == null ? "" : url.replaceFirst("^wss:", "https:"));
        if (u == null || !u.isHttps() || u.port() != 443 || !u.username().isEmpty()) return false;
        return u.host().equals(CHANNEL) || u.host().equals(IDENTITY) || (u.host().equals("www.youtube.com") && u.encodedPath().equals("/oembed"));
    }

    private static Request.Builder request(JSONObject m) throws JSONException, IOException {
        String url = m.optString("url");
        if (!allowed(url)) throw new IOException("địa chỉ không được phép");
        Request.Builder b = new Request.Builder().url(url.replaceFirst("^wss:", "https:"));
        JSONObject h = m.optJSONObject("headers");
        boolean own = !url.contains("youtube.com");
        if (h != null) for (Iterator<String> i = h.keys(); i.hasNext(); ) {
            String k = i.next();
            if (own && (k.equalsIgnoreCase("Authorization") || k.equalsIgnoreCase("X-Admin-Secret"))) b.header(k, h.getString(k));
        }
        return b;
    }

    void fetch(JSONObject m) {
        int id = m.optInt("id");
        try {
            Request.Builder b = request(m);
            boolean post = m.optString("method").equals("POST");
            if (post) b.post(RequestBody.create((m.isNull("body") ? "" : m.getString("body")).getBytes(java.nio.charset.StandardCharsets.UTF_8), okhttp3.MediaType.get("application/json")));
            http.newCall(b.build()).enqueue(new Callback() {
                @Override public void onFailure(Call c, IOException e) { fail(id); }
                @Override public void onResponse(Call c, Response r) {
                    try (Response x = r) {
                        okio.BufferedSource s = x.body().source();
                        if (s.request(MAX_BODY + 1)) { fail(id); return; }
                        send.accept(json("ev", "net", "id", id, "status", x.code(), "body", s.readUtf8()));
                    } catch (IOException e) { fail(id); }
                }
            });
        } catch (JSONException | IOException | IllegalArgumentException e) { fail(id); }
    }

    static final class NoAccess extends IOException { }

    /** Mở một file lớn trên máy chủ Kênh; người gọi đọc xong thì đóng. Chạy trên luồng nền. */
    java.io.InputStream download(String path, String token) throws IOException {
        Response r = files.newCall(new Request.Builder().url("https://" + CHANNEL + path).header("Authorization", "Bearer " + token).build()).execute();
        if (r.code() == 200) return r.body().byteStream();
        r.close();
        if (r.code() == 401) throw new NoAccess();
        throw new IOException("HTTP " + r.code());
    }

    /** Công cụ yt-dlp trên trang phát hành của họ (GitHub chuyển tiếp sang kho file của GitHub, luôn qua https). */
    java.io.InputStream release(String url) throws IOException {
        if (!url.startsWith(YtDownload.RELEASE)) throw new IOException("địa chỉ không được phép");
        Response r;
        try { r = tools.newCall(new Request.Builder().url(url).build()).execute(); } catch (IOException e) { throw new IOException("Không tải được công cụ, kiểm tra mạng", e); }
        if (r.isSuccessful() && r.body() != null) return r.body().byteStream();
        r.close();
        throw new IOException("Không tải được công cụ (HTTP " + r.code() + ")");
    }

    private void fail(int id) { send.accept(json("ev", "net", "id", id, "status", 0, "error", "network")); }

    void openSocket(JSONObject m) {
        int id = m.optInt("id");
        try {
            if (!m.optString("url").startsWith("wss://" + CHANNEL + "/")) throw new IOException("địa chỉ không được phép");
            open.put(id, sockets.newWebSocket(request(m).build(), new WebSocketListener() {
                private void event(String type, String data) { if (open.containsKey(id)) send.accept(json("ev", "ws", "id", id, "type", type, "data", data)); }
                private void gone() { event("close", null); open.remove(id); }
                @Override public void onOpen(WebSocket w, Response r) { event("open", null); }
                @Override public void onMessage(WebSocket w, String text) { event("message", text); }
                @Override public void onClosing(WebSocket w, int code, String reason) { w.close(1000, null); gone(); }
                @Override public void onFailure(WebSocket w, Throwable t, Response r) { event("error", null); gone(); }
            }));
        } catch (JSONException | IOException | IllegalArgumentException e) {
            send.accept(json("ev", "ws", "id", id, "type", "error"));
            send.accept(json("ev", "ws", "id", id, "type", "close"));
        }
    }
    void sendSocket(int id, String text) { WebSocket w = open.get(id); if (w != null) w.send(text); }
    void closeSocket(int id) { WebSocket w = open.remove(id); if (w != null) w.close(1000, null); }
    /** Trang vừa nạp lại hoặc app đóng: bỏ mọi kết nối cũ. */
    void reset() { for (Integer id : open.keySet()) closeSocket(id); }

    static JSONObject json(Object... kv) {
        JSONObject o = new JSONObject();
        try { for (int i = 0; i < kv.length; i += 2) o.put((String) kv[i], kv[i + 1]); } catch (JSONException e) { throw new IllegalArgumentException(e); }
        return o;
    }
}
