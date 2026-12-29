package com.church.presentation.mobile;

import android.app.Activity;
import android.content.ClipData;
import android.content.Intent;
import android.content.SharedPreferences;
import android.content.pm.PackageInfo;
import android.database.Cursor;
import android.graphics.Color;
import android.graphics.Point;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.provider.OpenableColumns;
import android.view.Display;
import android.view.View;
import android.view.ViewGroup;
import android.view.WindowInsets;
import android.view.WindowInsetsController;
import android.view.WindowManager;
import android.webkit.RenderProcessGoneDetail;
import android.webkit.WebView;
import android.widget.FrameLayout;
import android.widget.TextView;

import androidx.webkit.JavaScriptReplyProxy;
import androidx.webkit.WebViewCompat;
import androidx.webkit.WebViewFeature;

import org.json.JSONArray;
import org.json.JSONException;
import org.json.JSONObject;

import java.io.File;
import java.io.FileOutputStream;
import java.io.IOException;
import java.io.InputStream;
import java.io.OutputStream;
import java.net.Inet4Address;
import java.net.InetAddress;
import java.net.NetworkInterface;
import java.net.SocketException;
import java.nio.charset.StandardCharsets;
import java.security.GeneralSecurityException;
import java.security.SecureRandom;
import java.util.ArrayList;
import java.util.Collections;
import java.util.List;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;

/** Nối bảng điều khiển (assets/www/index.html) với màn TV, kho media và máy chủ phụ đề OBS. */
public class MainActivity extends Activity implements TvStage.Listener {
    private static final int PICK_MEDIA = 1, PICK_FONT = 2, PICK_FILE = 3, SAVE_FILE = 4;
    private static final long MAX_IMPORT = 60L * 1024 * 1024, MAX_FONT = 30L * 1024 * 1024;
    private static final String KEY_CHARS = "23456789abcdefghjkmnpqrstuvwxyz";

    private final ExecutorService io = Executors.newSingleThreadExecutor(), packer = Executors.newSingleThreadExecutor(), loader = Executors.newSingleThreadExecutor();
    private FrameLayout root;
    private WebView web;
    private JavaScriptReplyProxy reply;
    private MediaStore media, fonts;
    private DocStore docs;
    private SecretBox secrets;
    private Net net;
    private File imports;
    private String pickKind = "", saveKind = "", saveData = "";
    private WebContent content;
    private TvStage tv;
    private ObsServer obs;
    private SharedPreferences prefs;
    private String obsText = "", obsFont = "", obsError = "";
    private float keyboardPart;
    private volatile boolean stopPack;
    private YtStore ytStore;
    private YtDownload ytDownload;
    private JSONObject ytJob;   // {id, title, stage, percent}; chỉ đụng tới trên luồng giao diện
    private boolean packing;   // chỉ đụng tới trên luồng giao diện
    private boolean webCrashed;
    private boolean tvShowing;   // màn TV hiện tại đã nhận nội dung từ bảng điều khiển

    @Override protected void onCreate(Bundle state) {
        super.onCreate(state);
        getWindow().addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);
        root = new FrameLayout(this);
        root.setBackgroundResource(R.drawable.splash);
        setContentView(root);
        if (!WebViewFeature.isFeatureSupported(WebViewFeature.WEB_MESSAGE_LISTENER)) {
            TextView t = new TextView(this);
            t.setText("Android System WebView trên máy đã cũ. Hãy cập nhật \"Android System WebView\" và Chrome trong Play Store rồi mở lại ứng dụng.");
            t.setTextColor(Color.WHITE); t.setTextSize(18); t.setPadding(48, 96, 48, 48);
            root.addView(t);
            return;
        }
        prefs = getSharedPreferences("app", MODE_PRIVATE);
        media = new MediaStore(new File(getFilesDir(), "media"));
        fonts = MediaStore.fonts(new File(getFilesDir(), "fonts"));
        ytStore = new YtStore(new File(getFilesDir(), "youtube"));
        ytDownload = new YtDownload(ytStore, new File(getNoBackupFilesDir(), "yt-dlp"), new File(getApplicationInfo().nativeLibraryDir));
        docs = new DocStore(new File(getFilesDir(), "store"));
        secrets = new SecretBox(getFilesDir());
        net = new Net(m -> runOnUiThread(() -> send(m)));
        imports = new File(getCacheDir(), "import");
        content = new WebContent(getAssets(), media, fonts, docs, ytStore, new Thumbs(getCacheDir()), imports);
        obs = new ObsServer(p -> getAssets().open("www/" + p), obsKey(false), () -> runOnUiThread(this::sendObs));
        applyInsets();
        createWeb();
        tv = new TvStage(this, content, this);
        tv.setOn(prefs.getBoolean("tvOn", true));
        if (prefs.getBoolean("obsOn", false)) startObs();
    }

    @Override protected void onDestroy() {
        if (tv != null) tv.destroy();
        if (obs != null) obs.stop();
        if (net != null) net.reset();
        io.shutdown();
        stopPack = true;
        packer.shutdown();
        if (ytDownload != null) ytDownload.stop();
        loader.shutdown();
        if (web != null) { WebView w = web; web = null; reply = null; root.removeView(w); w.destroy(); }
        super.onDestroy();
    }

    @Override protected void onResume() { super.onResume(); if (tv != null) { tv.sync(); sendObs(); } }   // Wi-Fi có thể đã đổi

    private void createWeb() {
        web = new WebView(this);
        Webs.setup(web, new Webs.Client(content) {
            @Override public boolean onRenderProcessGone(WebView v, RenderProcessGoneDetail d) {
                root.removeView(web); web.destroy(); reply = null; webCrashed = true; createWeb(); return true;   // mở lại rồi chiếu tiếp mục đang chiếu
            }
        });
        web.setBackgroundColor(Color.TRANSPARENT);   // thấy màn khởi động của cửa sổ cho tới khi trang vẽ xong
        web.getSettings().setUseWideViewPort(true);        // thiếu hai dòng này thì WebView bỏ qua bề ngang do www/viewport.js đặt
        web.getSettings().setLoadWithOverviewMode(true);
        web.getSettings().setTextZoom(100);                // cỡ chữ hệ thống không được làm vỡ bố cục
        web.setOverScrollMode(View.OVER_SCROLL_NEVER);
        WebViewCompat.addWebMessageListener(web, "PFCHost", Collections.singleton(WebContent.ORIGIN), (v, msg, origin, mainFrame, r) -> {
            if (!mainFrame) return;
            reply = r;
            try { onOp(new JSONObject(msg.getData())); } catch (JSONException e) { /* tin hỏng */ }
        });
        root.addView(web, new FrameLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.MATCH_PARENT));
        web.loadUrl(WebContent.ORIGIN + "/index.html");
    }

    /** Thanh hệ thống ẩn (xem fullScreen); máy nào không cho ẩn thì chừa chỗ cho nó. Bàn phím chỉ đè lên trên: trang không co lại, chỉ được báo phần bị che để đẩy ô đang gõ lên. */
    @SuppressWarnings("deprecation")
    private void applyInsets() {
        if (Build.VERSION.SDK_INT >= 30) getWindow().setDecorFitsSystemWindows(false);
        else root.setSystemUiVisibility(View.SYSTEM_UI_FLAG_LAYOUT_STABLE | View.SYSTEM_UI_FLAG_LAYOUT_HIDE_NAVIGATION | View.SYSTEM_UI_FLAG_LAYOUT_FULLSCREEN);
        root.setOnApplyWindowInsetsListener((v, in) -> {
            int cover;
            if (Build.VERSION.SDK_INT >= 30) {
                android.graphics.Insets i = in.getInsets(WindowInsets.Type.systemBars() | WindowInsets.Type.displayCutout());
                v.setPadding(i.left, i.top, i.right, i.bottom);
                cover = in.isVisible(WindowInsets.Type.ime()) ? in.getInsets(WindowInsets.Type.ime()).bottom - i.bottom : 0;
            } else {
                v.setPadding(0, 0, 0, 0);
                cover = in.getSystemWindowInsetBottom() - v.getPaddingBottom();
            }
            int page = v.getHeight() - v.getPaddingTop() - v.getPaddingBottom();
            keyboard(cover > 0 && page > 0 ? Math.min(1f, (float) cover / page) : 0f);
            return Build.VERSION.SDK_INT >= 30 ? WindowInsets.CONSUMED : in.consumeSystemWindowInsets();
        });
    }

    /** Mọi máy: ẩn thanh trạng thái và thanh điều hướng; vuốt từ mép thì hiện tạm rồi tự ẩn. Gọi lại khi quay về app và khi đóng bàn phím. */
    @SuppressWarnings("deprecation")
    private void fullScreen() {
        if (Build.VERSION.SDK_INT >= 30) {
            WindowInsetsController c = getWindow().getInsetsController();
            if (c == null) return;
            c.setSystemBarsBehavior(WindowInsetsController.BEHAVIOR_SHOW_TRANSIENT_BARS_BY_SWIPE);
            c.hide(WindowInsets.Type.systemBars());
        } else {
            View d = getWindow().getDecorView();
            int hide = View.SYSTEM_UI_FLAG_IMMERSIVE_STICKY | View.SYSTEM_UI_FLAG_FULLSCREEN | View.SYSTEM_UI_FLAG_HIDE_NAVIGATION, f = d.getSystemUiVisibility();
            d.setSystemUiVisibility(f | hide);
        }
    }

    @Override public void onWindowFocusChanged(boolean focus) { super.onWindowFocusChanged(focus); if (focus) fullScreen(); }

    private void keyboard(float part) {
        if (part == keyboardPart) return;
        keyboardPart = part;
        if (part == 0) fullScreen();
        send(json("ev", "kb", "open", part > 0, "part", (double) part));
    }

    /** Màu thanh trạng thái theo giao diện Sáng/Tối của trang; gọi khi trang đã dựng xong nên cũng là lúc bỏ hình khởi động. */
    @SuppressWarnings("deprecation")
    private void theme(boolean dark) {
        root.setBackgroundColor(dark ? Color.rgb(24, 34, 47) : Color.WHITE);
        int f = getWindow().getDecorView().getSystemUiVisibility(), light = View.SYSTEM_UI_FLAG_LIGHT_STATUS_BAR | View.SYSTEM_UI_FLAG_LIGHT_NAVIGATION_BAR;
        getWindow().getDecorView().setSystemUiVisibility(dark ? f & ~light : f | light);
    }

    @SuppressWarnings("deprecation")
    @Override public void onBackPressed() { if (reply != null) send(json("ev", "back")); else super.onBackPressed(); }

    /* ---------- lệnh từ bảng điều khiển ---------- */
    private void onOp(JSONObject m) throws JSONException {
        switch (m.optString("op")) {
            case "hello": {
                PackageInfo p = WebViewCompat.getCurrentWebViewPackage(this);
                send(json("ev", "version", "name", BuildConfig.VERSION_NAME, "webview", p == null ? "?" : p.versionName, "resume", tvShowing || webCrashed, "keepTv", tv.isReady() && tvShowing));
                webCrashed = false;
                net.reset();
                String secret = secrets.get();
                if (secret != null) send(json("ev", "secret", "name", "band", "data", secret));
                sendFonts(null);
                sendMedia(null, null, null);
                sendYt(null, null);
                onTvChanged();
                sendObs();
                if (tv.isReady()) send(json("ev", "tv.ready"));
                break;
            }
            case "tv.send": tvShowing = tv.isReady(); tv.send(m.getJSONObject("msg").toString()); break;
            case "tv.on": prefs.edit().putBoolean("tvOn", m.getBoolean("on")).apply(); tv.setOn(m.getBoolean("on")); break;
            case "media.pick": pick(PICK_MEDIA, true, "image/jpeg", "image/png", "video/mp4", "video/quicktime", "video/webm"); break;
            case "pack.start": startPack(m.getString("token"), m.getJSONArray("files")); break;
            case "pack.stop": stopPack = true; break;
            case "ytb.get": startYt(m.getString("id"), cut(m.optString("title"), 200)); break;
            case "ytb.stop": if (ytJob != null) ytDownload.stop(); break;
            case "ytb.remove": { String id = m.getString("id"); if (ytStore.remove(id)) sendYt("removed", null); break; }
            case "font.pick": pick(PICK_FONT, true, "*/*"); break;
            case "font.remove": fonts.remove(m.getString("name")); sendFonts(null); break;
            case "ui": theme(m.optBoolean("dark")); break;
            case "store.put": { String n = m.getString("name"), d = m.getString("data"); io.execute(() -> { try { docs.put(n, d); } catch (IOException e) { toast("Không lưu được: bộ nhớ đầy"); } }); break; }
            case "store.remove": { String n = m.getString("name"); io.execute(() -> docs.remove(n)); break; }
            case "secret.put": { String d = m.getString("data"); io.execute(() -> { try { secrets.put(d); } catch (GeneralSecurityException | IOException e) { toast("Không lưu được phiên đăng nhập"); } }); break; }
            case "net": net.fetch(m); break;
            case "ws.open": net.openSocket(m); break;
            case "ws.send": net.sendSocket(m.getInt("id"), m.getString("text")); break;
            case "ws.close": net.closeSocket(m.getInt("id")); break;
            case "file.pick": pickKind = m.getString("kind"); pick(PICK_FILE, !pickKind.equals("schedule") && !pickKind.equals("backup"), pickKind.equals("image") ? "image/*" : "*/*"); break;
            case "file.done": clearImports(); break;
            case "file.forget": prefs.edit().remove("schedule").apply(); break;
            case "file.save": save(m.getString("kind"), cut(m.getString("name"), 120), m.getString("data")); break;
            case "open": openLink(m.getString("url")); break;
            case "media.remove": { String n = m.getString("name"); boolean ok = media.remove(n); sendMedia(ok ? null : "Không xóa được file", null, ok ? n : null); break; }
            case "media.rename": {
                String from = m.getString("from"), to = media.rename(from, m.getString("to"));
                sendMedia(to == null ? "Không đổi được tên" : null, to == null ? null : json("from", from, "to", to), null);
                break;
            }
            case "obs.text": obsText = cut(m.optString("text"), 8000); obsFont = cut(m.optString("fontFamily"), 120); updateObs(); break;
            case "obs.set": {
                SharedPreferences.Editor e = prefs.edit();
                if (m.has("size")) e.putInt("obsSize", clamp(m.getInt("size"), 8, 250));
                if (m.has("bandOpacity")) e.putInt("obsBand", clamp(m.getInt("bandOpacity"), 0, 100));
                if (m.has("on")) e.putBoolean("obsOn", m.getBoolean("on"));
                e.apply();
                if (m.has("on")) { if (m.getBoolean("on")) startObs(); else obs.stop(); sendObs(); }
                updateObs();
                break;
            }
            case "obs.newkey": obs.setKey(obsKey(true)); sendObs(); break;
            case "share": startActivity(Intent.createChooser(new Intent(Intent.ACTION_SEND).setType("text/plain").putExtra(Intent.EXTRA_TEXT, m.getString("text")), null)); break;
            case "exit": moveTaskToBack(true); break;
            default: break;
        }
    }

    private void send(JSONObject m) { if (reply != null) reply.postMessage(m.toString()); }

    /* ---------- TV ---------- */
    @Override public void onTvChanged() {
        if (tv == null) return;
        Display d = tv.display();
        Point p = d == null ? new Point() : TvStage.size(d);
        send(json("ev", "tv", "connected", d != null, "on", tv.isOn(), "ready", tv.isReady(), "name", d == null ? "" : d.getName(), "w", p.x, "h", p.y));
    }

    @Override public void onTvMessage(String data) {
        try {
            JSONObject m = new JSONObject(data);
            if (m.optString("ev").equals("ready")) { tvShowing = false; onTvChanged(); send(json("ev", "tv.ready")); }
            else if (m.optString("ev").equals("yt")) send(m);
        } catch (JSONException e) { /* tin hỏng */ }
    }

    /* ---------- media ---------- */
    private void pick(int code, boolean many, String... types) {
        Intent i = new Intent(Intent.ACTION_OPEN_DOCUMENT).addCategory(Intent.CATEGORY_OPENABLE).setType(types.length == 1 ? types[0] : "*/*").putExtra(Intent.EXTRA_ALLOW_MULTIPLE, many);
        if (types.length > 1) i.putExtra(Intent.EXTRA_MIME_TYPES, types);
        start(i, code);
    }

    private void start(Intent i, int code) {
        try { startActivityForResult(i, code); } catch (android.content.ActivityNotFoundException e) { toast("Máy không có ứng dụng chọn file"); }
    }

    private void openLink(String url) {
        Uri u = Uri.parse(url);
        if (!"https".equals(u.getScheme()) && !"mailto".equals(u.getScheme())) return;
        try { startActivity(new Intent("mailto".equals(u.getScheme()) ? Intent.ACTION_SENDTO : Intent.ACTION_VIEW, u)); } catch (android.content.ActivityNotFoundException e) { toast("Không mở được liên kết"); }
    }

    private void toast(String text) { runOnUiThread(() -> send(json("ev", "toast", "text", text))); }

    @Override protected void onActivityResult(int code, int result, Intent data) {
        super.onActivityResult(code, result, data);
        if (media == null) return;
        List<Uri> uris = new ArrayList<>();
        ClipData clip = result != RESULT_OK || data == null ? null : data.getClipData();
        if (clip != null) for (int i = 0; i < clip.getItemCount(); i++) uris.add(clip.getItemAt(i).getUri());
        else if (result == RESULT_OK && data != null && data.getData() != null) uris.add(data.getData());
        if (code == SAVE_FILE) {
            String kind = saveKind, text = saveData;
            saveData = "";
            if (uris.isEmpty()) send(json("ev", "saved", "ok", false));
            else if (text.isEmpty()) toast("Không lưu được file, vui lòng lưu lại");   // Android đã thu hồi app lúc hộp chọn chỗ lưu đang mở: đừng ghi đè bằng file rỗng
            else io.execute(() -> write(uris.get(0), kind, text));
        }
        else if (uris.isEmpty()) return;
        else if (code == PICK_MEDIA) io.execute(() -> importAll(uris, media));
        else if (code == PICK_FONT) io.execute(() -> importAll(uris, fonts));
        else if (code == PICK_FILE) { String kind = pickKind; io.execute(() -> copyForPage(uris, kind)); }
    }

    /** Tên và cỡ file do ứng dụng khác đưa vào; cỡ -1 = không biết. */
    private Object[] info(Uri u) {
        String name = null;
        long size = -1;
        try (Cursor c = getContentResolver().query(u, new String[] { OpenableColumns.DISPLAY_NAME, OpenableColumns.SIZE }, null, null, null)) {
            if (c != null && c.moveToFirst()) { name = c.getString(0); size = c.isNull(1) ? -1 : c.getLong(1); }
        } catch (RuntimeException e) { /* nguồn không cho tên */ }
        return new Object[] { name, size };
    }

    private void importAll(List<Uri> uris, MediaStore to) {
        String error = null;
        int n = 0;
        for (Uri u : uris) {
            String at = uris.size() > 1 ? " " + (++n) + "/" + uris.size() : "";
            Object[] f = info(u);
            String name = (String) f[0];
            long total = (long) f[1], last[] = { 0 };
            try (InputStream in = getContentResolver().openInputStream(u)) {
                if (in == null) throw new IOException("Không đọc được file");
                if (to == fonts && total > MAX_FONT) throw new IOException("File quá lớn");
                if (total > getFilesDir().getUsableSpace() - 200L * 1024 * 1024) throw new IOException("Máy không đủ chỗ trống");
                to.add(name, getContentResolver().getType(u), in, done -> {
                    long now = System.currentTimeMillis();
                    if (now - last[0] < 300) return;
                    last[0] = now;
                    String text = "Đang nhập" + at + (total > 0 ? " · " + Math.min(100, done * 100 / total) + "%" : "…");
                    runOnUiThread(() -> send(json("ev", "media.progress", "text", text)));
                });
            } catch (IOException | RuntimeException e) { error = (name == null ? "File" : name) + ": " + (e instanceof IOException && e.getMessage() != null ? e.getMessage() : "Không đọc được file"); }
        }
        String err = error;
        runOnUiThread(() -> { if (to == fonts) { send(json("ev", "media.progress", "text", "")); sendFonts(err); } else sendMedia(err, null, null); });
    }

    /** Tải kho media trên cloud. Đang tải mà gọi lại thì bỏ qua; tiến độ báo về trang bằng tin {ev:'pack'}. */
    private void startPack(String token, JSONArray files) throws JSONException {
        if (packing) return;
        List<MediaPack.Item> items = new ArrayList<>();
        long need = 0;
        for (int i = 0; i < Math.min(files.length(), 2000); i++) {
            JSONObject f = files.getJSONObject(i);
            String key = f.getString("key");
            if (!key.matches("[0-9a-f]{64}") || !media.valid(f.getString("name"))) continue;
            items.add(new MediaPack.Item(f.getString("name"), key, f.getLong("size")));
            if (!media.has(f.getString("name"))) need += f.getLong("size");
        }
        if (need > getFilesDir().getUsableSpace() - 200L * 1024 * 1024) { packEvent("error", "Máy không đủ chỗ trống"); return; }
        packing = true; stopPack = false;
        long[] last = { 0 };
        int[] shown = { 0 };
        packer.execute(() -> {
            String state = "done", error = null;
            try {
                MediaPack.run(items, media, key -> net.download("/media-pack/" + key, token), () -> stopPack, (file, count, bytes, total) -> {
                    long now = System.currentTimeMillis();
                    if (now - last[0] < 400) return;
                    last[0] = now;
                    boolean more = file - shown[0] >= 12;
                    if (more) shown[0] = file;
                    runOnUiThread(() -> { send(json("ev", "pack", "state", "run", "file", file, "files", count, "bytes", bytes, "total", total)); if (more) sendMedia(null, null, null); });
                });
            } catch (MediaPack.Stopped e) { state = "stopped"; }
            catch (Net.NoAccess e) { state = "auth"; }
            catch (IOException | RuntimeException e) { state = "error"; error = e.getMessage() != null && e.getMessage().startsWith("File tải về") ? e.getMessage() : null; }
            String st = state, er = error;
            runOnUiThread(() -> { packing = false; sendMedia(null, null, null); packEvent(st, er); });
        });
    }

    private void packEvent(String state, String error) { JSONObject m = json("ev", "pack", "state", state); put(m, "error", error); send(m); }

    /** Tải một video YouTube về máy. Mỗi lúc một video; tiến độ báo về trang bằng tin {ev:'ytb', job}. */
    private void startYt(String id, String title) {
        if (ytJob != null || !YtDownload.validId(id)) return;
        if (ytStore.file(id) != null) { sendYt("done", null); return; }
        if (getFilesDir().getUsableSpace() < 500L * 1024 * 1024) { sendYt("error", "Máy không đủ chỗ trống"); return; }
        ytJob = json("id", id, "title", title, "stage", "tool", "percent", 0);
        sendYt(null, null);
        int[] last = { -1 };
        loader.execute(() -> {
            String state = "done", error = null;
            try {
                ytDownload.run(id, net::release, Muxer::join, (stage, percent) -> {
                    int key = stage.hashCode() * 101 + percent;
                    if (key == last[0]) return;
                    last[0] = key;
                    runOnUiThread(() -> { put(ytJob, "stage", stage); put(ytJob, "percent", percent); sendYt(null, null); });
                });
                ytStore.title(id, title);
            } catch (YtDownload.Stopped e) { state = "stopped"; }
            catch (IOException | RuntimeException e) { state = "error"; error = e.getMessage() == null ? "Không tải được video" : cut(e.getMessage(), 200); android.util.Log.w("YtDownload", e); }
            String st = state, er = error;
            runOnUiThread(() -> { ytJob = null; sendYt(st, er); });
        });
    }

    private void sendYt(String state, String error) {
        JSONArray items = new JSONArray();
        for (YtStore.Item i : ytStore.list()) items.put(json("id", i.id, "title", i.title, "size", i.size));
        JSONObject m = json("ev", "ytb", "items", items);
        put(m, "job", ytJob); put(m, "state", state); put(m, "error", error);
        send(m);
    }

    private void sendFonts(String error) { JSONObject m = json("ev", "fonts", "files", new JSONArray(fonts.list())); put(m, "error", error); send(m); }

    /* ---------- file để trang đọc (bài hát, Kinh Thánh, Schedule…) và file trang lưu ra ---------- */
    private void clearImports() { File[] old = imports.listFiles(); if (old != null) for (File f : old) f.delete(); }

    private void copyForPage(List<Uri> uris, String kind) {
        clearImports();
        imports.mkdirs();
        JSONArray out = new JSONArray();
        String error = null;
        for (int i = 0; i < Math.min(uris.size(), 200); i++) {
            Uri u = uris.get(i);
            String name = (String) info(u)[0];
            if (name == null) name = "file";
            File f = new File(imports, String.valueOf(i));
            try (InputStream in = getContentResolver().openInputStream(u); OutputStream o = new FileOutputStream(f)) {
                if (in == null) throw new IOException("Không đọc được file");
                byte[] buf = new byte[256 * 1024];
                long done = 0;
                for (int n; (n = in.read(buf)) > 0; ) { done += n; if (done > MAX_IMPORT) throw new IOException("File quá lớn"); o.write(buf, 0, n); }
                out.put(json("name", name, "size", done, "url", "/import/" + i));
                if (kind.equals("schedule")) remember(u);
            } catch (IOException | RuntimeException e) { f.delete(); error = name + ": " + (e instanceof IOException && e.getMessage() != null ? e.getMessage() : "Không đọc được file"); }
        }
        JSONObject m = json("ev", "files", "kind", kind, "files", out);
        put(m, "error", error);
        runOnUiThread(() -> send(m));
    }

    /** Nhớ file Schedule đang mở để "Lưu" ghi đè đúng nó; nguồn không cho ghi thì lần lưu sau sẽ hỏi chỗ mới. */
    private void remember(Uri u) {
        int rw = Intent.FLAG_GRANT_READ_URI_PERMISSION | Intent.FLAG_GRANT_WRITE_URI_PERMISSION;
        try { getContentResolver().takePersistableUriPermission(u, rw); prefs.edit().putString("schedule", u.toString()).apply(); }
        catch (SecurityException e) { prefs.edit().remove("schedule").apply(); }
    }

    private void save(String kind, String name, String data) {
        String uri = prefs.getString("schedule", null);
        if (kind.equals("schedule.again") && uri != null) {
            io.execute(() -> { if (!writeTo(Uri.parse(uri), data)) runOnUiThread(() -> ask("schedule", name, data)); else saved(Uri.parse(uri)); });
            return;
        }
        ask(kind.equals("schedule.again") ? "schedule" : kind, name, data);
    }

    private void ask(String kind, String name, String data) {
        saveKind = kind; saveData = data;
        start(new Intent(Intent.ACTION_CREATE_DOCUMENT).addCategory(Intent.CATEGORY_OPENABLE).setType("application/octet-stream").putExtra(Intent.EXTRA_TITLE, name), SAVE_FILE);
    }

    private void write(Uri u, String kind, String data) {
        if (!writeTo(u, data)) { runOnUiThread(() -> send(json("ev", "saved", "ok", false, "error", "Không lưu được file"))); return; }
        if (kind.equals("schedule")) remember(u);
        saved(u);
    }

    private void saved(Uri u) { String n = (String) info(u)[0]; runOnUiThread(() -> send(json("ev", "saved", "ok", true, "name", n == null ? "" : n))); }

    private boolean writeTo(Uri u, String data) {
        try (OutputStream o = getContentResolver().openOutputStream(u, "wt")) {
            if (o == null) return false;
            o.write(data.getBytes(StandardCharsets.UTF_8));
            return true;
        } catch (IOException | RuntimeException e) { return false; }
    }

    private void sendMedia(String error, JSONObject renamed, String removed) {
        JSONObject m = json("ev", "media", "files", new JSONArray(media.list()));
        put(m, "error", error); put(m, "renamed", renamed); put(m, "removed", removed);
        send(m);
    }

    /* ---------- OBS ---------- */
    private String obsKey(boolean renew) {
        String k = prefs.getString("obsKey", "");
        if (renew || k.length() != 10) {
            SecureRandom r = new SecureRandom();
            StringBuilder b = new StringBuilder();
            for (int i = 0; i < 10; i++) b.append(KEY_CHARS.charAt(r.nextInt(KEY_CHARS.length())));
            k = b.toString();
            prefs.edit().putString("obsKey", k).apply();
        }
        return k;
    }

    private void startObs() {
        obsError = "";
        try { obs.start(); updateObs(); } catch (IOException e) { obsError = "Không mở được cổng phụ đề: " + e.getMessage(); }
        sendObs();
    }

    private void updateObs() {
        obs.update(json("text", obsText, "fontFamily", obsFont, "size", prefs.getInt("obsSize", 28), "bandOpacity", prefs.getInt("obsBand", 64)).toString());
    }

    private void sendObs() {
        if (isDestroyed()) return;
        String ip = lanAddress();
        send(json("ev", "obs", "on", prefs.getBoolean("obsOn", false), "url", ip == null || obs.port() == 0 ? "" : "http://" + ip + ":" + obs.port() + "/" + obsKey(false) + "/",
            "clients", obs.clientCount(), "error", obsError, "size", prefs.getInt("obsSize", 28), "bandOpacity", prefs.getInt("obsBand", 64)));
    }

    /** Địa chỉ trong mạng nội bộ; ưu tiên Wi-Fi, rồi điểm phát Wi-Fi của máy, rồi cáp mạng. */
    private static String lanAddress() {
        String best = null;
        int rank = 0;
        try {
            for (NetworkInterface n : Collections.list(NetworkInterface.getNetworkInterfaces())) {
                if (!n.isUp() || n.isLoopback()) continue;
                String name = n.getName();
                int r = name.startsWith("wlan") ? 3 : name.startsWith("ap") || name.startsWith("swlan") ? 2 : name.startsWith("eth") ? 1 : 0;
                for (InetAddress a : Collections.list(n.getInetAddresses()))
                    if (r > rank && a instanceof Inet4Address && a.isSiteLocalAddress()) { rank = r; best = a.getHostAddress(); }
            }
        } catch (SocketException e) { /* không có mạng */ }
        return best;
    }

    private static JSONObject json(Object... kv) { return Net.json(kv); }
    private static void put(JSONObject o, String k, Object v) { try { o.put(k, v); } catch (JSONException e) { throw new IllegalArgumentException(e); } }
    private static int clamp(int v, int min, int max) { return Math.max(min, Math.min(max, v)); }
    private static String cut(String s, int max) { return s.length() > max ? s.substring(0, max) : s; }
}
