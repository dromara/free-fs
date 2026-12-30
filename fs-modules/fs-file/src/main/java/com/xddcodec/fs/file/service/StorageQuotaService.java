package com.xddcodec.fs.file.service;

import com.xddcodec.fs.framework.common.quota.StorageUsageProvider;

/**
 * 存储空间配额校验与统计服务
 */
public interface StorageQuotaService extends StorageUsageProvider {

    /**
     * 校验指定工作空间与成员是否有足够剩余配额容纳新增字节数；超额时抛出 BusinessException
     *
     * @param workspaceId     工作空间 ID
     * @param userId          操作用户 ID（可为 null，仅校验空间总配额）
     * @param additionalBytes 新增字节数
     */
    void checkQuota(String workspaceId, String userId, long additionalBytes);
}
