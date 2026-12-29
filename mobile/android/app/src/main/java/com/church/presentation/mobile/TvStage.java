package com.church.presentation.mobile;

import android.app.Activity;
import android.app.Presentation;
import android.graphics.Color;
import android.graphics.Point;
import android.hardware.display.DisplayManager;
import android.os.Bundle;
import android.os.Handler;
import android.os.Looper;
import android.view.Display;
import android.view.WindowManager;
import android.webkit.RenderProcessGoneDetail;
import android.webkit.WebView;

import androidx.webkit.JavaScriptReplyProxy;
import androidx.webkit.WebViewCompat;

import java.util.Collections;

/** Màn TV: mở live.html ở màn hình ngoài (HDMI) và tự mở/đóng khi cắm/rút cáp. Mọi hàm chạy trên luồng giao diện. */
final class TvStage implements DisplayManager.DisplayListener {
    interface Listener { void onTvChanged(); void onTvMessage(String json); }

    private final Activity activity;
    private final WebContent content;
    private final Listener listener;
    private final DisplayManager dm;
    private boolean on = true;
    private Screen screen;

    TvStage(Activity activity, WebContent content, Listener listener) {
        this.activity = activity; this.content = content; this.listener = listener;
        dm = activity.getSystemService(DisplayManager.class);
        dm.registerDisplayListener(this, new Handler(Looper.getMainLooper()));
    }

    void destroy() { dm.unregisterDisplayListener(this); close(); }

    Display display() {
        Display[] all = dm.getDisplays(DisplayManager.DISPLAY_CATEGORY_PRESENTATION);
        return all.length > 0 ? all[0] : null;
    }
    boolean isOn() { return on; }
    boolean isReady() { return screen != null && screen.reply != null; }
    static Point size(Display d) { Point p = new Point(); d.getRealSize(p); return p; }

    void setOn(boolean v) { on = v; sync(); }
    void send(String json) { if (isReady()) screen.reply.postMessage(json); }

    void sync() {
        Display d = on ? display() : null;
        if (screen != null && (d == null || screen.getDisplay().getDisplayId() != d.getDisplayId())) close();
        if (screen == null && d != null) {
            Screen s = new Screen(d);
            try { s.show(); screen = s; }
            catch (WindowManager.InvalidDisplayException e) { s.destroyWeb(); }   // vừa rút cáp
        }
        listener.onTvChanged();
    }

    private void close() {
        Screen s = screen;
        screen = null;
        if (s == null) return;
        try { s.dismiss(); } catch (RuntimeException e) { /* màn đã mất */ }
        s.destroyWeb();
    }

    @Override public void onDisplayAdded(int id) { sync(); }
    @Override public void onDisplayRemoved(int id) { sync(); }
    @Override public void onDisplayChanged(int id) {
        if (screen != null && screen.getDisplay().getDisplayId() == id && !size(screen.getDisplay()).equals(screen.opened)) close();   // TV đổi độ phân giải
        if (screen == null || !screen.isShowing()) sync();
    }

    private final class Screen extends Presentation {
        final Point opened;
        private WebView web;
        JavaScriptReplyProxy reply;

        Screen(Display d) {
            super(activity, d);
            opened = size(d);
            setCancelable(false);
            // Presentation tự đóng khi màn đổi cấu hình; quên nó đi để sync() mở lại
            setOnDismissListener(x -> { if (screen == this) { screen = null; destroyWeb(); activity.getWindow().getDecorView().post(TvStage.this::sync); } });
        }

        @Override protected void onCreate(Bundle b) {
            super.onCreate(b);
            getWindow().addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON | WindowManager.LayoutParams.FLAG_NOT_FOCUSABLE | WindowManager.LayoutParams.FLAG_FULLSCREEN);
            web = new WebView(getContext());
            Webs.setup(web, new Webs.Client(content) {
                @Override public boolean onRenderProcessGone(WebView v, RenderProcessGoneDetail d) {
                    close(); activity.getWindow().getDecorView().post(TvStage.this::sync); return true;
                }
            });
            web.setBackgroundColor(Color.BLACK);
            web.getSettings().setTextZoom(100);   // cỡ chữ hệ thống không được làm lệch màn chiếu
            WebViewCompat.addWebMessageListener(web, "PFCTV", Collections.singleton(WebContent.ORIGIN), (v, msg, origin, mainFrame, r) -> {
                if (!mainFrame || web == null) return;
                reply = r;
                listener.onTvMessage(msg.getData());
            });
            setContentView(web);
            web.loadUrl(WebContent.ORIGIN + "/live.html");
        }

        void destroyWeb() { WebView w = web; web = null; reply = null; if (w != null) { w.stopLoading(); w.destroy(); } }
    }
}
