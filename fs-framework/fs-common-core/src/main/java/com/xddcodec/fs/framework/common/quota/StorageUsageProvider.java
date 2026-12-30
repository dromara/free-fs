package com.xddcodec.fs.framework.common.quota;

import java.util.Collection;
import java.util.Collections;
import java.util.Map;

/**
 * 存储空间用量提供者 SPI（由 fs-file 模块实现，供 fs-system 模块解耦查询）
 */
public interface StorageUsageProvider {

    /**
     * 获取指定工作空间已用存储空间（字节，含回收站与进行中的上传任务）
     */
    long getWorkspaceUsedBytes(String workspaceId);

    /**
     * 获取指定成员在工作空间内已用存储空间（字节）
     */
    long getMemberUsedBytes(String workspaceId, String userId);

    /**
     * 批量获取工作空间内各成员已用存储空间（字节）
     */
    default Map<String, Long> getMembersUsedBytes(String workspaceId, Collection<String> userIds) {
        return Collections.emptyMap();
    }

    /**
     * 获取全站已用存储空间（字节）
     */
    default long getGlobalUsedBytes() {
        return 0L;
    }

    /**
     * 批量获取多个工作空间各自的已用存储空间（字节）
     */
    default Map<String, Long> getWorkspacesUsedBytes(Collection<String> workspaceIds) {
        return Collections.emptyMap();
    }

    /**
     * 获取本地存储挂载盘物理总容量（字节，不可用时返回 -1）
     */
    default long getLocalDiskTotalBytes() {
        return -1L;
    }

    /**
     * 获取本地存储挂载盘物理可用容量（字节，不可用时返回 -1）
     */
    default long getLocalDiskUsableBytes() {
        return -1L;
    }

    /**
     * 当前请求上下文启用的存储引擎是否为本地存储
     */
    default boolean isActiveStorageLocal() {
        return true;
    }

    /**
     * 当前请求上下文启用的存储引擎名称（如「本地存储」、「MinIO」、「阿里云OSS」）
     */
    default String getActiveStorageName() {
        return "本地存储";
    }
}
