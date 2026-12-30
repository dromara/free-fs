package com.xddcodec.fs.file.service.impl;

import com.mybatisflex.core.query.QueryWrapper;
import com.xddcodec.fs.file.domain.FileInfo;
import com.xddcodec.fs.file.domain.FileTransferTask;
import com.xddcodec.fs.file.enums.TransferTaskStatus;
import com.xddcodec.fs.file.enums.TransferTaskType;
import com.xddcodec.fs.file.mapper.FileInfoMapper;
import com.xddcodec.fs.file.mapper.FileTransferTaskMapper;
import com.xddcodec.fs.file.service.StorageQuotaService;
import com.xddcodec.fs.framework.common.exception.BusinessException;
import com.xddcodec.fs.storage.domain.StoragePlatform;
import com.xddcodec.fs.storage.domain.StorageSetting;
import com.xddcodec.fs.storage.plugin.core.context.StoragePlatformContextHolder;
import com.xddcodec.fs.storage.service.StoragePlatformService;
import com.xddcodec.fs.storage.service.StorageSettingService;
import com.xddcodec.fs.system.domain.SysWorkspace;
import com.xddcodec.fs.system.domain.SysWorkspaceMember;
import com.xddcodec.fs.system.service.SysWorkspaceMemberService;
import com.xddcodec.fs.system.service.SysWorkspaceService;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Service;

import java.nio.file.FileStore;
import java.nio.file.Files;
import java.nio.file.Path;
import java.util.*;

import static com.xddcodec.fs.file.domain.table.FileInfoTableDef.FILE_INFO;
import static com.xddcodec.fs.file.domain.table.FileTransferTaskTableDef.FILE_TRANSFER_TASK;

/**
 * 存储空间配额校验与统计服务实现
 * <p>
 * 统计口径：工作空间/成员名下所有非目录文件（含回收站）+ 当前进行中的上传任务预占体积。
 */
@Slf4j
@Service
@RequiredArgsConstructor
public class StorageQuotaServiceImpl implements StorageQuotaService {

    private final FileInfoMapper fileInfoMapper;
    private final FileTransferTaskMapper transferTaskMapper;
    private final SysWorkspaceService workspaceService;
    private final SysWorkspaceMemberService memberService;
    private final StorageSettingService storageSettingService;
    private final StoragePlatformService storagePlatformService;

    @Value("${fs.storage.local.base-path:./upload}")
    private String localStorageBasePath;

    /** 本地磁盘安全保留水位（512 MB），防止写满宿主机磁盘导致数据库与服务崩溃 */
    private static final long LOCAL_DISK_RESERVE_BYTES = 512L * 1024 * 1024;

    private static final List<TransferTaskStatus> ACTIVE_UPLOAD_STATUSES = List.of(
            TransferTaskStatus.initialized,
            TransferTaskStatus.checking,
            TransferTaskStatus.uploading,
            TransferTaskStatus.merging
    );

    @Override
    public long getWorkspaceUsedBytes(String workspaceId) {
        if (workspaceId == null || workspaceId.isBlank()) {
            return 0L;
        }
        long filesBytes = sumFileBytes(QueryWrapper.create()
                .select(FILE_INFO.SIZE)
                .where(FILE_INFO.WORKSPACE_ID.eq(workspaceId))
                .and(FILE_INFO.IS_DIR.eq(false)));
        long inflightBytes = sumInflightUploadBytes(QueryWrapper.create()
                .select(FILE_TRANSFER_TASK.FILE_SIZE)
                .where(FILE_TRANSFER_TASK.WORKSPACE_ID.eq(workspaceId))
                .and(FILE_TRANSFER_TASK.TASK_TYPE.eq(TransferTaskType.upload))
                .and(FILE_TRANSFER_TASK.STATUS.in(ACTIVE_UPLOAD_STATUSES)));
        return filesBytes + inflightBytes;
    }

    @Override
    public long getMemberUsedBytes(String workspaceId, String userId) {
        if (workspaceId == null || workspaceId.isBlank() || userId == null || userId.isBlank()) {
            return 0L;
        }
        long filesBytes = sumFileBytes(QueryWrapper.create()
                .select(FILE_INFO.SIZE)
                .where(FILE_INFO.WORKSPACE_ID.eq(workspaceId))
                .and(FILE_INFO.USER_ID.eq(userId))
                .and(FILE_INFO.IS_DIR.eq(false)));
        long inflightBytes = sumInflightUploadBytes(QueryWrapper.create()
                .select(FILE_TRANSFER_TASK.FILE_SIZE)
                .where(FILE_TRANSFER_TASK.WORKSPACE_ID.eq(workspaceId))
                .and(FILE_TRANSFER_TASK.USER_ID.eq(userId))
                .and(FILE_TRANSFER_TASK.TASK_TYPE.eq(TransferTaskType.upload))
                .and(FILE_TRANSFER_TASK.STATUS.in(ACTIVE_UPLOAD_STATUSES)));
        return filesBytes + inflightBytes;
    }

    @Override
    public Map<String, Long> getMembersUsedBytes(String workspaceId, Collection<String> userIds) {
        if (workspaceId == null || workspaceId.isBlank() || userIds == null || userIds.isEmpty()) {
            return Collections.emptyMap();
        }
        Map<String, Long> usage = new HashMap<>();
        List<FileInfo> files = fileInfoMapper.selectListByQuery(QueryWrapper.create()
                .select(FILE_INFO.USER_ID, FILE_INFO.SIZE)
                .where(FILE_INFO.WORKSPACE_ID.eq(workspaceId))
                .and(FILE_INFO.USER_ID.in(userIds))
                .and(FILE_INFO.IS_DIR.eq(false)));
        for (FileInfo f : files) {
            if (f.getUserId() != null && f.getSize() != null && f.getSize() > 0) {
                usage.merge(f.getUserId(), f.getSize(), Long::sum);
            }
        }
        return usage;
    }

    @Override
    public long getGlobalUsedBytes() {
        return sumFileBytes(QueryWrapper.create()
                .select(FILE_INFO.SIZE)
                .where(FILE_INFO.IS_DIR.eq(false)));
    }

    @Override
    public Map<String, Long> getWorkspacesUsedBytes(Collection<String> workspaceIds) {
        if (workspaceIds == null || workspaceIds.isEmpty()) {
            return Collections.emptyMap();
        }
        Map<String, Long> usage = new HashMap<>();
        List<FileInfo> files = fileInfoMapper.selectListByQuery(QueryWrapper.create()
                .select(FILE_INFO.WORKSPACE_ID, FILE_INFO.SIZE)
                .where(FILE_INFO.WORKSPACE_ID.in(workspaceIds))
                .and(FILE_INFO.IS_DIR.eq(false)));
        for (FileInfo f : files) {
            if (f.getWorkspaceId() != null && f.getSize() != null && f.getSize() > 0) {
                usage.merge(f.getWorkspaceId(), f.getSize(), Long::sum);
            }
        }
        return usage;
    }

    @Override
    public long getLocalDiskTotalBytes() {
        try {
            Path path = resolveExistingPath(localStorageBasePath);
            if (path != null) {
                FileStore store = Files.getFileStore(path);
                return store.getTotalSpace();
            }
        } catch (Exception e) {
            log.debug("读取本地存储磁盘总容量失败: {}", e.getMessage());
        }
        return -1L;
    }

    @Override
    public long getLocalDiskUsableBytes() {
        try {
            Path path = resolveExistingPath(localStorageBasePath);
            if (path != null) {
                FileStore store = Files.getFileStore(path);
                return store.getUsableSpace();
            }
        } catch (Exception e) {
            log.debug("读取本地存储磁盘可用容量失败: {}", e.getMessage());
        }
        return -1L;
    }

    @Override
    public boolean isActiveStorageLocal() {
        String configId = StoragePlatformContextHolder.getConfigId();
        return configId == null || configId.isBlank() || "local".equalsIgnoreCase(configId.trim());
    }

    @Override
    public String getActiveStorageName() {
        if (isActiveStorageLocal()) {
            return "本地存储";
        }
        try {
            String configId = StoragePlatformContextHolder.getConfigId();
            StorageSetting setting = storageSettingService.getById(configId);
            if (setting != null && setting.getPlatformIdentifier() != null) {
                StoragePlatform platform = storagePlatformService.getStoragePlatformByIdentifier(setting.getPlatformIdentifier());
                if (platform != null && platform.getName() != null && !platform.getName().isBlank()) {
                    return platform.getName();
                }
                return setting.getPlatformIdentifier();
            }
        } catch (Exception e) {
            log.debug("读取当前存储平台名称失败: {}", e.getMessage());
        }
        return "云存储";
    }

    @Override
    public void checkQuota(String workspaceId, String userId, long additionalBytes) {
        if (additionalBytes <= 0 || workspaceId == null || workspaceId.isBlank()) {
            return;
        }

        // 1. 校验成员个人配额
        if (userId != null && !userId.isBlank()) {
            SysWorkspaceMember member = memberService.findByWorkspaceAndUser(workspaceId, userId);
            if (member != null && member.getStorageQuota() != null && member.getStorageQuota() > 0) {
                long memberUsed = getMemberUsedBytes(workspaceId, userId);
                if (memberUsed + additionalBytes > member.getStorageQuota()) {
                    long remain = Math.max(0L, member.getStorageQuota() - memberUsed);
                    throw new BusinessException(400,
                            "个人存储空间不足：当前剩余 " + formatBytes(remain) + "，需要 " + formatBytes(additionalBytes));
                }
            }
        }

        // 2. 校验工作空间总配额
        SysWorkspace workspace = workspaceService.getById(workspaceId);
        if (workspace != null && workspace.getStorageQuota() != null && workspace.getStorageQuota() > 0) {
            long wsUsed = getWorkspaceUsedBytes(workspaceId);
            if (wsUsed + additionalBytes > workspace.getStorageQuota()) {
                long remain = Math.max(0L, workspace.getStorageQuota() - wsUsed);
                throw new BusinessException(400,
                        "工作空间存储空间不足：空间剩余 " + formatBytes(remain) + "，需要 " + formatBytes(additionalBytes));
            }
        }

        // 3. 本地存储物理磁盘安全水位兜底（即使逻辑配额均设为不限制，也防止把宿主机硬盘写满）
        String activeStorageId = StoragePlatformContextHolder.getConfigId();
        boolean isLocalStorage = activeStorageId == null || activeStorageId.isBlank()
                || "local".equalsIgnoreCase(activeStorageId.trim());
        if (isLocalStorage) {
            long usable = getLocalDiskUsableBytes();
            if (usable >= 0) {
                long safeAvailable = Math.max(0L, usable - LOCAL_DISK_RESERVE_BYTES);
                if (additionalBytes > safeAvailable) {
                    throw new BusinessException(400,
                            "服务器本地磁盘剩余空间不足：当前安全可用 " + formatBytes(safeAvailable) + "，需要 " + formatBytes(additionalBytes));
                }
            }
        }
    }

    private long sumFileBytes(QueryWrapper query) {
        List<FileInfo> files = fileInfoMapper.selectListByQuery(query);
        long total = 0L;
        for (FileInfo f : files) {
            if (f.getSize() != null && f.getSize() > 0) {
                total += f.getSize();
            }
        }
        return total;
    }

    private long sumInflightUploadBytes(QueryWrapper query) {
        List<FileTransferTask> tasks = transferTaskMapper.selectListByQuery(query);
        long total = 0L;
        for (FileTransferTask t : tasks) {
            if (t.getFileSize() != null && t.getFileSize() > 0) {
                total += t.getFileSize();
            }
        }
        return total;
    }

    private Path resolveExistingPath(String rawPath) {
        if (rawPath == null || rawPath.isBlank()) {
            return null;
        }
        Path p = Path.of(rawPath).toAbsolutePath().normalize();
        while (p != null && !Files.exists(p)) {
            p = p.getParent();
        }
        return p;
    }

    private String formatBytes(long bytes) {
        if (bytes < 1024L) {
            return bytes + " B";
        }
        double kb = bytes / 1024.0;
        if (kb < 1024.0) {
            return String.format(Locale.ROOT, "%.1f KB", kb);
        }
        double mb = kb / 1024.0;
        if (mb < 1024.0) {
            return String.format(Locale.ROOT, "%.1f MB", mb);
        }
        double gb = mb / 1024.0;
        if (gb < 1024.0) {
            return String.format(Locale.ROOT, "%.2f GB", gb);
        }
        return String.format(Locale.ROOT, "%.2f TB", gb / 1024.0);
    }
}
