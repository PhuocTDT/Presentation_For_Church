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
import java.io.IOException;
import java.io.InputStream;
import java.net.Inet4Address;
import java.net.InetAddress;
import java.net.NetworkInterface;
import java.net.SocketException;
import java.security.SecureRandom;
import java.util.ArrayList;
import java.util.Collections;
import java.util.List;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;

/** Nối bảng điều khiển (assets/www/index.html) với màn TV, kho media và máy chủ phụ đề OBS. */
public class MainActivity extends Activity implements TvStage.Listener {
    private static final int PICK_MEDIA = 1;
    private static final String KEY_CHARS = "23456789abcdefghjkmnpqrstuvwxyz";

    private final ExecutorService io = Executors.newSingleThreadExecutor();
    private FrameLayout root;
    private WebView web;
    private JavaScriptReplyProxy reply;
    private MediaStore media;
    private WebContent content;
    private TvStage tv;
    private ObsServer obs;
    private SharedPreferences prefs;
    private String obsText = "", obsFont = "", obsError = "";
    private boolean keyboardOpen;
    private boolean webCrashed;
    private boolean tvShowing;   // màn TV hiện tại đã nhận nội dung từ bảng điều khiển

    @Override protected void onCreate(Bundle state) {
        super.onCreate(state);
        getWindow().addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);
        root = new FrameLayout(this);
        root.setBackgroundColor(Color.rgb(13, 15, 20));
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
        content = new WebContent(getAssets(), media);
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
        io.shutdown();
        if (web != null) { WebView w = web; web = null; root.removeView(w); w.destroy(); }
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
        web.setBackgroundColor(Color.rgb(20, 22, 28));
        web.setOverScrollMode(View.OVER_SCROLL_NEVER);
        WebViewCompat.addWebMessageListener(web, "PFCHost", Collections.singleton(WebContent.ORIGIN), (v, msg, origin, mainFrame, r) -> {
            if (!mainFrame) return;
            reply = r;
            try { onOp(new JSONObject(msg.getData())); } catch (JSONException e) { /* tin hỏng */ }
        });
        root.addView(web, new FrameLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.MATCH_PARENT));
        web.loadUrl(WebContent.ORIGIN + "/index.html");
    }

    /** Chừa thanh hệ thống và bàn phím, để ô đang gõ luôn thấy được mà trang không bị đẩy hay phóng to. */
    private void applyInsets() {
        if (Build.VERSION.SDK_INT < 30) {
            root.setFitsSystemWindows(true);
            root.getViewTreeObserver().addOnGlobalLayoutListener(() -> {
                android.graphics.Rect r = new android.graphics.Rect();
                root.getWindowVisibleDisplayFrame(r);
                keyboard(root.getRootView().getHeight() - r.bottom > 200 * getResources().getDisplayMetrics().density);
            });
            return;
        }
        getWindow().setDecorFitsSystemWindows(false);
        root.setOnApplyWindowInsetsListener((v, in) -> {
            android.graphics.Insets i = in.getInsets(WindowInsets.Type.systemBars() | WindowInsets.Type.displayCutout() | WindowInsets.Type.ime());
            v.setPadding(i.left, i.top, i.right, i.bottom);
            keyboard(in.isVisible(WindowInsets.Type.ime()));
            return WindowInsets.CONSUMED;
        });
    }

    private void keyboard(boolean open) {
        if (open == keyboardOpen) return;
        keyboardOpen = open;
        send(json("ev", "kb", "open", open));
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
                sendMedia(null, null, null);
                onTvChanged();
                sendObs();
                if (tv.isReady()) send(json("ev", "tv.ready"));
                break;
            }
            case "tv.send": tvShowing = tv.isReady(); tv.send(m.getJSONObject("msg").toString()); break;
            case "tv.on": prefs.edit().putBoolean("tvOn", m.getBoolean("on")).apply(); tv.setOn(m.getBoolean("on")); break;
            case "media.pick": pick(); break;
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
    private void pick() {
        Intent i = new Intent(Intent.ACTION_OPEN_DOCUMENT).addCategory(Intent.CATEGORY_OPENABLE).setType("*/*")
            .putExtra(Intent.EXTRA_MIME_TYPES, new String[] { "image/jpeg", "image/png", "video/mp4", "video/quicktime", "video/webm" })
            .putExtra(Intent.EXTRA_ALLOW_MULTIPLE, true);
        try { startActivityForResult(i, PICK_MEDIA); }
        catch (android.content.ActivityNotFoundException e) { send(json("ev", "toast", "text", "Máy không có ứng dụng chọn file")); }
    }

    @Override protected void onActivityResult(int code, int result, Intent data) {
        super.onActivityResult(code, result, data);
        if (code != PICK_MEDIA || result != RESULT_OK || data == null || media == null) return;
        List<Uri> uris = new ArrayList<>();
        ClipData clip = data.getClipData();
        if (clip != null) for (int i = 0; i < clip.getItemCount(); i++) uris.add(clip.getItemAt(i).getUri());
        else if (data.getData() != null) uris.add(data.getData());
        io.execute(() -> importAll(uris));
    }

    private void importAll(List<Uri> uris) {
        String error = null;
        int n = 0;
        for (Uri u : uris) {
            String at = uris.size() > 1 ? " " + (++n) + "/" + uris.size() : "", name = null;
            long size = -1;
            try (Cursor c = getContentResolver().query(u, new String[] { OpenableColumns.DISPLAY_NAME, OpenableColumns.SIZE }, null, null, null)) {
                if (c != null && c.moveToFirst()) { name = c.getString(0); size = c.isNull(1) ? -1 : c.getLong(1); }
            } catch (RuntimeException e) { /* nguồn không cho tên: dùng tên mặc định */ }
            long total = size, last[] = { 0 };
            try (InputStream in = getContentResolver().openInputStream(u)) {
                if (in == null) throw new IOException("Không đọc được file");
                if (total > getFilesDir().getUsableSpace() - 200L * 1024 * 1024) throw new IOException("Máy không đủ chỗ trống");
                media.add(name, getContentResolver().getType(u), in, done -> {
                    long now = System.currentTimeMillis();
                    if (now - last[0] < 300) return;
                    last[0] = now;
                    String text = "Đang nhập" + at + (total > 0 ? " · " + Math.min(100, done * 100 / total) + "%" : "…");
                    runOnUiThread(() -> send(json("ev", "media.progress", "text", text)));
                });
            } catch (IOException | RuntimeException e) { error = (name == null ? "File" : name) + ": " + e.getMessage(); }
        }
        String err = error;
        runOnUiThread(() -> sendMedia(err, null, null));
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

    private static JSONObject json(Object... kv) {
        JSONObject o = new JSONObject();
        for (int i = 0; i < kv.length; i += 2) put(o, (String) kv[i], kv[i + 1]);
        return o;
    }
    private static void put(JSONObject o, String k, Object v) { try { o.put(k, v); } catch (JSONException e) { throw new IllegalArgumentException(e); } }
    private static int clamp(int v, int min, int max) { return Math.max(min, Math.min(max, v)); }
    private static String cut(String s, int max) { return s.length() > max ? s.substring(0, max) : s; }
}
