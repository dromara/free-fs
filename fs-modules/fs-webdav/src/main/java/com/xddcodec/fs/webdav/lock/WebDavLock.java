package com.xddcodec.fs.webdav.lock;

/**
 * WebDAV 活动锁记录。对应 RFC 4918 的 activelock。
 *
 * @param fileId     被锁定的 FileInfo id
 * @param token      lock token，形如 {@code urn:uuid:xxxxxxxx-...}
 * @param owner      客户端发来的 owner XML 片段（原样存回 PROPFIND 响应）
 * @param depth      0 或 Integer.MAX_VALUE（infinity）
 * @param timeoutSec 过期秒数
 * @param expiresAt  绝对到期时间（epoch 毫秒）
 * @param ownerUserId 发起锁的系统用户 id（用于权限校验辅助）
 */
public record WebDavLock(
        String fileId,
        String token,
        String owner,
        int depth,
        long timeoutSec,
        long expiresAt,
        String ownerUserId
) {

    public boolean expired() {
        return System.currentTimeMillis() > expiresAt;
    }

    public boolean isInfinite() {
        return depth == Integer.MAX_VALUE;
    }
}
