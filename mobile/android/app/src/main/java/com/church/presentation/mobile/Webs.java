package com.church.presentation.mobile;

import android.net.Uri;
import android.webkit.WebResourceRequest;
import android.webkit.WebResourceResponse;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;

/** Cài đặt chung cho hai WebView: chỉ mở trang trong app, không đọc file/content, không cho trang tự chuyển đi nơi khác. */
final class Webs {
    private Webs() {}

    static void setup(WebView w, Client client) {
        WebSettings s = w.getSettings();
        s.setJavaScriptEnabled(true);
        s.setDomStorageEnabled(true);
        s.setAllowFileAccess(false);
        s.setAllowContentAccess(false);
        s.setMixedContentMode(WebSettings.MIXED_CONTENT_NEVER_ALLOW);
        s.setMediaPlaybackRequiresUserGesture(false);
        s.setSupportZoom(false);
        s.setBuiltInZoomControls(false);
        s.setSupportMultipleWindows(false);
        w.setWebViewClient(client);
        WebView.setWebContentsDebuggingEnabled(BuildConfig.DEBUG);
    }

    static class Client extends WebViewClient {
        private final WebContent content;
        Client(WebContent content) { this.content = content; }
        @Override public WebResourceResponse shouldInterceptRequest(WebView v, WebResourceRequest r) { return content.handle(r); }
        @Override public boolean shouldOverrideUrlLoading(WebView v, WebResourceRequest r) {
            Uri u = r.getUrl();
            if (!r.isForMainFrame()) return !("https".equals(u.getScheme()) || "about".equals(u.getScheme()));   // khung YouTube
            return !WebContent.HOST.equals(u.getHost());
        }
    }
}
