package com.xddcodec.fs.webdav.util;

import jakarta.servlet.http.HttpServletRequest;

import java.net.URI;
import java.net.URISyntaxException;
import java.nio.charset.StandardCharsets;
import java.text.SimpleDateFormat;
import java.time.Instant;
import java.time.LocalDateTime;
import java.time.ZoneId;
import java.time.ZonedDateTime;
import java.time.format.DateTimeFormatter;
import java.util.ArrayList;
import java.util.Date;
import java.util.List;
import java.util.Locale;
import java.util.TimeZone;

/**
 * WebDAV 通用工具：路径切分、URL 编解码、时间格式化、href 构造等。
 */
public final class WebDavUtils {

    /** Servlet 注册前缀 */
    public static final String DAV_PREFIX = "/dav";

    private WebDavUtils() {
    }

    /**
     * 取 request 相对 /dav 的路径。例如 /dav/my-ws/a/b.txt → /my-ws/a/b.txt
     * 始终以 '/' 开头；如果是 /dav 或 /dav/ 则返回 "/"
     */
    public static String relativePath(HttpServletRequest req) {
        String uri = req.getRequestURI();
        String decoded = urlDecode(uri);
        if (decoded.startsWith(DAV_PREFIX)) {
            decoded = decoded.substring(DAV_PREFIX.length());
        }
        if (decoded.isEmpty()) {
            return "/";
        }
        return decoded;
    }

    /** 切分为不含空段的路径数组，例如 /a/b/c → [a,b,c]，/ → [] */
    public static List<String> segments(String path) {
        List<String> list = new ArrayList<>();
        if (path == null) return list;
        for (String s : path.split("/")) {
            if (!s.isEmpty()) list.add(s);
        }
        return list;
    }

    /** 路径第一段（workspace slug）。空路径返回 null。 */
    public static String firstSegment(String path) {
        List<String> s = segments(path);
        return s.isEmpty() ? null : s.get(0);
    }

    /**
     * 从相对路径中除去 workspace 段，返回工作空间内部的路径。
     * /my-ws         → []
     * /my-ws/a       → [a]
     * /my-ws/a/b.txt → [a, b.txt]
     */
    public static List<String> innerSegments(String path) {
        List<String> all = segments(path);
        if (all.isEmpty()) return all;
        return all.subList(1, all.size());
    }

    /**
     * 构造 href，用于 PROPFIND 响应中的 {@code <D:href>}。
     * 需要对每段做 URL 编码。
     */
    public static String buildHref(String contextPath, String relativePath, boolean isCollection) {
        StringBuilder sb = new StringBuilder();
        sb.append(contextPath == null ? "" : contextPath);
        sb.append(DAV_PREFIX);
        for (String seg : segments(relativePath)) {
            sb.append('/').append(urlEncodeSegment(seg));
        }
        if (isCollection && sb.charAt(sb.length() - 1) != '/') {
            sb.append('/');
        }
        return sb.toString();
    }

    public static String urlEncodeSegment(String segment) {
        try {
            // URI 构造器会处理 reserved/unreserved 字符；用单段方式编码
            return new URI(null, null, segment, null).toASCIIString();
        } catch (URISyntaxException e) {
            return segment;
        }
    }

    public static String urlDecode(String s) {
        if (s == null) return null;
        try {
            return java.net.URLDecoder.decode(s, StandardCharsets.UTF_8);
        } catch (IllegalArgumentException e) {
            return s;
        }
    }

    /** RFC 1123 格式（WebDAV Last-Modified） */
    public static String httpDate(LocalDateTime dt) {
        if (dt == null) return httpDate(LocalDateTime.now());
        ZonedDateTime z = dt.atZone(ZoneId.systemDefault()).withZoneSameInstant(ZoneId.of("GMT"));
        return DateTimeFormatter.RFC_1123_DATE_TIME.format(z);
    }

    /** ISO8601 格式（WebDAV creationdate） */
    public static String isoDate(LocalDateTime dt) {
        if (dt == null) return isoDate(LocalDateTime.now());
        ZonedDateTime z = dt.atZone(ZoneId.systemDefault()).withZoneSameInstant(ZoneId.of("UTC"));
        return DateTimeFormatter.ISO_INSTANT.format(z);
    }

    /** 解析 Depth 请求头；默认值用调用方给定。 */
    public static int parseDepth(String value, int defaultDepth) {
        if (value == null || value.isBlank()) return defaultDepth;
        String v = value.trim().toLowerCase(Locale.ROOT);
        return switch (v) {
            case "0" -> 0;
            case "1" -> 1;
            case "infinity" -> Integer.MAX_VALUE;
            default -> defaultDepth;
        };
    }

    /** 从 XML 命名空间 "DAV:" 取本地名；处理 D: 或默认命名空间两种常见前缀。 */
    public static boolean isDav(org.w3c.dom.Node n) {
        return n != null && "DAV:".equals(n.getNamespaceURI());
    }
}
