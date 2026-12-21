package com.xddcodec.fs.webdav.xml;

import java.util.ArrayList;
import java.util.List;
import java.util.regex.Matcher;
import java.util.regex.Pattern;

/**
 * RFC 4918 §10.4 If 头解析器（简化版）。
 * <p>
 * 我们只关心其中的 Coded-URL 锁 token（用尖括号包裹的 urn:uuid:xxx）。
 * 完整语法支持 tagged-list 和 etag 匹配，但大多数客户端只发送带 Coded-URL 的 no-tag-list，
 * 足以覆盖实际需求。
 */
public final class IfHeader {

    private static final Pattern TOKEN = Pattern.compile("<([^>]+)>");

    private IfHeader() {
    }

    /** 从 If 头中提取所有 coded-url（不做 tagged-list 分发，仅整体匹配） */
    public static List<String> extractTokens(String ifHeader) {
        List<String> tokens = new ArrayList<>();
        if (ifHeader == null || ifHeader.isBlank()) return tokens;
        Matcher m = TOKEN.matcher(ifHeader);
        while (m.find()) {
            String t = m.group(1).trim();
            // 过滤 etag 形式的 <"xxxxx">
            if (!t.startsWith("\"")) {
                tokens.add(t);
            }
        }
        return tokens;
    }

    /** 从 Lock-Token 请求头中提取单个 token（UNLOCK 专用） */
    public static String parseLockToken(String lockTokenHeader) {
        if (lockTokenHeader == null) return null;
        String s = lockTokenHeader.trim();
        if (s.startsWith("<") && s.endsWith(">")) {
            return s.substring(1, s.length() - 1);
        }
        return s;
    }
}
