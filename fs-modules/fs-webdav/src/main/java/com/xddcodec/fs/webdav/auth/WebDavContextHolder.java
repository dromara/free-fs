package com.xddcodec.fs.webdav.auth;

import com.alibaba.ttl.TransmittableThreadLocal;

/**
 * 当前请求的 WebDAV 上下文，由过滤器注入，Handler 直接读取。
 */
public final class WebDavContextHolder {

    private static final TransmittableThreadLocal<WebDavContext> HOLDER = new TransmittableThreadLocal<>();

    private WebDavContextHolder() {
    }

    public static void set(WebDavContext ctx) {
        HOLDER.set(ctx);
    }

    public static WebDavContext get() {
        return HOLDER.get();
    }

    public static WebDavContext require() {
        WebDavContext ctx = HOLDER.get();
        if (ctx == null) {
            throw new IllegalStateException("WebDAV context not initialized");
        }
        return ctx;
    }

    public static void clear() {
        HOLDER.remove();
    }
}
