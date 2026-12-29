package com.church.presentation.mobile;

import java.util.regex.Matcher;
import java.util.regex.Pattern;

/** Header Range một đoạn: "bytes=a-b", "bytes=a-", "bytes=-n". */
final class ByteRange {
    private static final Pattern P = Pattern.compile("bytes=(\\d{0,18})-(\\d{0,18})");

    private ByteRange() {}

    /** {đầu, cuối} (tính cả cuối), hoặc null nếu không có / không hợp lệ. */
    static long[] parse(String range, long size) {
        if (range == null) return null;
        Matcher m = P.matcher(range.trim());
        if (!m.matches()) return null;
        String a = m.group(1), b = m.group(2);
        if (a.isEmpty() && b.isEmpty()) return null;
        long start, end;
        if (a.isEmpty()) { start = Math.max(0, size - Long.parseLong(b)); end = size - 1; }
        else { start = Long.parseLong(a); end = b.isEmpty() ? size - 1 : Math.min(size - 1, Long.parseLong(b)); }
        return start > end || start >= size ? null : new long[] { start, end };
    }
}
