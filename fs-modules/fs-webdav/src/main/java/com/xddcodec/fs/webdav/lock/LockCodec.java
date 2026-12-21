package com.xddcodec.fs.webdav.lock;

/**
 * 把 {@link WebDavLock} 用管道分隔文本编码，避免引入 JSON 依赖。
 * 字段顺序与 {@link WebDavLock} 一致；owner 内部换行替换为 \n，管道替换为转义序列。
 */
final class LockCodec {

    private static final String SEP = "||";

    private LockCodec() {
    }

    static String encode(WebDavLock l) {
        StringBuilder sb = new StringBuilder();
        sb.append(nullSafe(l.fileId())).append(SEP);
        sb.append(nullSafe(l.token())).append(SEP);
        sb.append(escape(nullSafe(l.owner()))).append(SEP);
        sb.append(l.depth()).append(SEP);
        sb.append(l.timeoutSec()).append(SEP);
        sb.append(l.expiresAt()).append(SEP);
        sb.append(nullSafe(l.ownerUserId()));
        return sb.toString();
    }

    static WebDavLock decode(String s) {
        if (s == null) return null;
        String[] p = s.split("\\|\\|", -1);
        if (p.length < 7) return null;
        try {
            return new WebDavLock(
                    p[0].isEmpty() ? null : p[0],
                    p[1].isEmpty() ? null : p[1],
                    p[2].isEmpty() ? null : unescape(p[2]),
                    Integer.parseInt(p[3]),
                    Long.parseLong(p[4]),
                    Long.parseLong(p[5]),
                    p[6].isEmpty() ? null : p[6]
            );
        } catch (RuntimeException e) {
            return null;
        }
    }

    private static String nullSafe(String s) {
        return s == null ? "" : s;
    }

    private static String escape(String s) {
        return s.replace("\\", "\\\\").replace("||", "\\p");
    }

    private static String unescape(String s) {
        return s.replace("\\p", "||").replace("\\\\", "\\");
    }
}
