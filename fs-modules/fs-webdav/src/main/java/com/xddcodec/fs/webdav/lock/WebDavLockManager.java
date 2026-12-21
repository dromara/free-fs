package com.xddcodec.fs.webdav.lock;

import com.xddcodec.fs.file.domain.FileInfo;
import com.xddcodec.fs.file.mapper.FileInfoMapper;
import lombok.RequiredArgsConstructor;
import org.springframework.data.redis.core.StringRedisTemplate;
import org.springframework.stereotype.Component;

import java.time.Duration;
import java.util.Collection;
import java.util.UUID;

/**
 * Redis 存储的 WebDAV 锁管理器。
 * <p>
 * Key 约定：
 * <ul>
 *   <li>{@code webdav:lock:{fileId}} → 序列化后的 {@link WebDavLock}，TTL=锁剩余秒数</li>
 * </ul>
 * <p>
 * Depth=infinity 锁通过"向上查"实现：在对某 fileId 操作前，从它开始沿 parentId 回溯祖先，
 * 如果任一祖先持有 infinity 锁且 token 不匹配，则拒绝。实现简单、不需要反向索引。
 */
@Component
@RequiredArgsConstructor
public class WebDavLockManager {

    private static final String KEY_PREFIX = "webdav:lock:";
    private static final long DEFAULT_TIMEOUT = 600L;
    private static final long MAX_TIMEOUT = 3600L;

    private final StringRedisTemplate redis;
    private final FileInfoMapper fileInfoMapper;

    public WebDavLock acquire(String fileId, String owner, int depth, long timeoutSec, String userId) {
        long t = clampTimeout(timeoutSec);
        String token = "urn:uuid:" + UUID.randomUUID();
        WebDavLock lock = new WebDavLock(
                fileId, token, owner, depth, t,
                System.currentTimeMillis() + t * 1000, userId
        );
        Boolean ok = redis.opsForValue().setIfAbsent(
                KEY_PREFIX + fileId, LockCodec.encode(lock), Duration.ofSeconds(t)
        );
        return Boolean.TRUE.equals(ok) ? lock : null;
    }

    public WebDavLock refresh(String fileId, String token, long timeoutSec) {
        WebDavLock lock = get(fileId);
        if (lock == null || !lock.token().equals(token)) {
            return null;
        }
        long t = clampTimeout(timeoutSec);
        WebDavLock updated = new WebDavLock(
                lock.fileId(), lock.token(), lock.owner(), lock.depth(),
                t, System.currentTimeMillis() + t * 1000, lock.ownerUserId()
        );
        redis.opsForValue().set(
                KEY_PREFIX + fileId, LockCodec.encode(updated), Duration.ofSeconds(t)
        );
        return updated;
    }

    public boolean release(String fileId, String token) {
        WebDavLock lock = get(fileId);
        if (lock == null || !lock.token().equals(token)) {
            return false;
        }
        redis.delete(KEY_PREFIX + fileId);
        return true;
    }

    public WebDavLock get(String fileId) {
        if (fileId == null) return null;
        String raw = redis.opsForValue().get(KEY_PREFIX + fileId);
        if (raw == null) return null;
        WebDavLock lock = LockCodec.decode(raw);
        if (lock != null && lock.expired()) {
            redis.delete(KEY_PREFIX + fileId);
            return null;
        }
        return lock;
    }

    /**
     * 校验对某 FileInfo 的写操作是否被锁阻止。
     *
     * @param target     目标 FileInfo，可为 null（表示目标尚不存在，则检查 parent）
     * @param parent     parent FileInfo，可为 null
     * @param suppliedTokens 客户端 If 头中携带的所有锁 token
     * @return null 表示通过；非 null 为阻碍操作的锁
     */
    public WebDavLock checkWriteAllowed(FileInfo target, FileInfo parent, Collection<String> suppliedTokens) {
        if (target != null) {
            WebDavLock direct = get(target.getId());
            if (direct != null && !tokenMatches(direct, suppliedTokens)) {
                return direct;
            }
        }
        FileInfo start = target != null ? target : parent;
        FileInfo cur = start;
        while (cur != null && cur.getParentId() != null) {
            cur = fileInfoMapper.selectOneById(cur.getParentId());
            if (cur == null) break;
            WebDavLock l = get(cur.getId());
            if (l != null && l.isInfinite() && !tokenMatches(l, suppliedTokens)) {
                return l;
            }
        }
        return null;
    }

    private boolean tokenMatches(WebDavLock lock, Collection<String> tokens) {
        if (tokens == null || tokens.isEmpty()) return false;
        return tokens.contains(lock.token());
    }

    private long clampTimeout(long sec) {
        if (sec <= 0) return DEFAULT_TIMEOUT;
        return Math.min(sec, MAX_TIMEOUT);
    }
}
