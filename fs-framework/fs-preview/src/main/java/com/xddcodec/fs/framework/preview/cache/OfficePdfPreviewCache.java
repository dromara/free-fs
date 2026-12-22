package com.xddcodec.fs.framework.preview.cache;

import com.xddcodec.fs.framework.preview.office.OfficeToPdfConfig;
import jakarta.annotation.PostConstruct;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.stereotype.Component;

import java.io.IOException;
import java.nio.charset.StandardCharsets;
import java.nio.file.Files;
import java.nio.file.Path;
import java.nio.file.StandardCopyOption;
import java.nio.file.attribute.FileTime;
import java.security.MessageDigest;
import java.security.NoSuchAlgorithmException;
import java.time.Instant;
import java.util.Comparator;
import java.util.HexFormat;
import java.util.List;
import java.util.concurrent.CompletableFuture;
import java.util.concurrent.CompletionException;
import java.util.concurrent.ConcurrentHashMap;
import java.util.function.Supplier;
import java.util.stream.Stream;

/**
 * Office 转 PDF 结果缓存（本地磁盘）+ SingleFlight 并发请求合并。
 * <p>
 * 设计目标（零外部中间件依赖）：
 * <ul>
 *   <li><b>缓存复用</b>：同一文件版本（{@code fileId + size + version}）二次预览直接命中磁盘 PDF，耗时从秒级降至毫秒级。</li>
 *   <li><b>SingleFlight</b>：N 个用户同时预览同一份未缓存的 PPT/Word 时，只触发 1 次 LibreOffice/Gotenberg 转换，其余请求共享同一结果。</li>
 *   <li><b>容量保护</b>：原子写入（tmp → move）防止读到半成品，超出总量上限时按最近修改时间淘汰最旧文件。</li>
 * </ul>
 */
@Slf4j
@Component
@RequiredArgsConstructor
public class OfficePdfPreviewCache {

    /** 默认最大缓存容量：512MB */
    private static final long MAX_CACHE_BYTES = 512L * 1024 * 1024;

    private final OfficeToPdfConfig config;

    /** 进行中的转换任务表（SingleFlight） */
    private final ConcurrentHashMap<String, CompletableFuture<byte[]>> inFlight = new ConcurrentHashMap<>();

    private Path cacheDir;

    @PostConstruct
    void init() {
        String base = (config.getCachePath() != null && !config.getCachePath().isBlank())
                ? config.getCachePath()
                : "/tmp/office-convert";
        this.cacheDir = Path.of(base, "pdf-cache");
        try {
            Files.createDirectories(cacheDir);
        } catch (IOException e) {
            log.warn("无法创建 Office PDF 预览缓存目录: {}", cacheDir, e);
        }
    }

    /**
     * 获取缓存的 PDF 字节；未命中时通过 SingleFlight 仅执行一次 {@code loader} 并写入缓存。
     */
    public byte[] getOrConvert(String fileId, Long fileSize, Object version, Supplier<byte[]> loader) {
        String cacheKey = buildCacheKey(fileId, fileSize, version);
        Path cacheFile = cacheDir.resolve(cacheKey + ".pdf");

        // 1. 快路径：直接命中磁盘缓存
        byte[] hit = readCacheIfExists(cacheFile);
        if (hit != null) {
            log.debug("Office PDF 预览缓存命中: fileId={}, key={}", fileId, cacheKey);
            touchQuietly(cacheFile);
            return hit;
        }

        // 2. SingleFlight：同一 key 只允许一个线程发起转换
        CompletableFuture<byte[]> newFuture = new CompletableFuture<>();
        CompletableFuture<byte[]> existing = inFlight.putIfAbsent(cacheKey, newFuture);
        if (existing != null) {
            log.debug("Office PDF 预览合并并发请求(SingleFlight): fileId={}, key={}", fileId, cacheKey);
            return awaitFuture(existing);
        }

        try {
            // 双重检查，避免刚放进 inFlight 时前一个任务刚好落盘完成
            byte[] doubleCheck = readCacheIfExists(cacheFile);
            if (doubleCheck != null) {
                newFuture.complete(doubleCheck);
                return doubleCheck;
            }

            byte[] pdfBytes = loader.get();
            writeCacheAtomically(cacheFile, pdfBytes);
            evictIfNeeded();
            newFuture.complete(pdfBytes);
            return pdfBytes;
        } catch (Throwable t) {
            newFuture.completeExceptionally(t);
            throw t;
        } finally {
            inFlight.remove(cacheKey, newFuture);
        }
    }

    private byte[] awaitFuture(CompletableFuture<byte[]> future) {
        try {
            return future.join();
        } catch (CompletionException e) {
            Throwable cause = e.getCause();
            if (cause instanceof RuntimeException re) {
                throw re;
            }
            throw new RuntimeException("Office 文档预览转换失败", cause);
        }
    }

    private String buildCacheKey(String fileId, Long fileSize, Object version) {
        String raw = fileId + ":" + (fileSize == null ? 0 : fileSize) + ":" + (version == null ? "" : version);
        try {
            MessageDigest md = MessageDigest.getInstance("SHA-256");
            byte[] digest = md.digest(raw.getBytes(StandardCharsets.UTF_8));
            return HexFormat.of().formatHex(digest);
        } catch (NoSuchAlgorithmException e) {
            return Integer.toHexString(raw.hashCode());
        }
    }

    private byte[] readCacheIfExists(Path cacheFile) {
        try {
            if (Files.isRegularFile(cacheFile) && Files.size(cacheFile) > 0) {
                return Files.readAllBytes(cacheFile);
            }
        } catch (IOException e) {
            log.debug("读取 PDF 预览缓存失败: {}", cacheFile, e);
        }
        return null;
    }

    private void writeCacheAtomically(Path cacheFile, byte[] pdfBytes) {
        if (pdfBytes == null || pdfBytes.length == 0) {
            return;
        }
        Path tmpFile = cacheDir.resolve(cacheFile.getFileName() + "." + Thread.currentThread().threadId() + ".tmp");
        try {
            Files.createDirectories(cacheDir);
            Files.write(tmpFile, pdfBytes);
            Files.move(tmpFile, cacheFile, StandardCopyOption.REPLACE_EXISTING, StandardCopyOption.ATOMIC_MOVE);
        } catch (IOException e) {
            try {
                Files.move(tmpFile, cacheFile, StandardCopyOption.REPLACE_EXISTING);
            } catch (IOException ex) {
                log.debug("写入 PDF 预览缓存失败: {}", cacheFile, ex);
                try {
                    Files.deleteIfExists(tmpFile);
                } catch (IOException ignored) {
                }
            }
        }
    }

    private void touchQuietly(Path cacheFile) {
        try {
            Files.setLastModifiedTime(cacheFile, FileTime.from(Instant.now()));
        } catch (IOException ignored) {
        }
    }

    private void evictIfNeeded() {
        try (Stream<Path> stream = Files.list(cacheDir)) {
            List<Path> files = stream
                    .filter(p -> p.toString().endsWith(".pdf"))
                    .toList();
            long totalSize = 0L;
            for (Path f : files) {
                totalSize += Files.size(f);
            }
            if (totalSize <= MAX_CACHE_BYTES) {
                return;
            }
            List<Path> sorted = files.stream()
                    .sorted(Comparator.comparingLong(this::lastModifiedQuietly))
                    .toList();
            for (Path f : sorted) {
                if (totalSize <= MAX_CACHE_BYTES * 8 / 10) {
                    break;
                }
                long sz = Files.size(f);
                if (Files.deleteIfExists(f)) {
                    totalSize -= sz;
                    log.debug("淘汰过期 PDF 预览缓存: {} ({}KB)", f.getFileName(), sz / 1024);
                }
            }
        } catch (IOException e) {
            log.debug("PDF 预览缓存淘汰扫描失败", e);
        }
    }

    private long lastModifiedQuietly(Path path) {
        try {
            return Files.getLastModifiedTime(path).toMillis();
        } catch (IOException e) {
            return 0L;
        }
    }
}
