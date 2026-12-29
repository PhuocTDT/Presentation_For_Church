package com.church.presentation.mobile;

import java.util.Locale;

final class Mime {
    private Mime() {}

    static String of(String path) {
        String p = path.toLowerCase(Locale.ROOT);
        switch (p.substring(p.lastIndexOf('.') + 1)) {
            case "html": return "text/html";
            case "js": return "text/javascript";
            case "css": return "text/css";
            case "json": return "application/json";
            case "txt": return "text/plain";
            case "xml": return "text/xml";
            case "ttf": return "font/ttf";
            case "otf": return "font/otf";
            case "woff": return "font/woff";
            case "woff2": return "font/woff2";
            case "jpg": case "jpeg": return "image/jpeg";
            case "png": return "image/png";
            case "mp4": case "m4v": case "mov": return "video/mp4";
            case "webm": return "video/webm";
            default: return "application/octet-stream";
        }
    }
}
