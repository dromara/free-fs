package com.xddcodec.fs.webdav.service;

import cn.hutool.core.util.IdUtil;
import com.mybatisflex.core.query.QueryWrapper;
import com.mybatisflex.core.util.UpdateEntity;
import com.xddcodec.fs.file.domain.FileInfo;
import com.xddcodec.fs.file.mapper.FileInfoMapper;
import com.xddcodec.fs.file.service.StorageQuotaService;
import com.xddcodec.fs.storage.facade.StorageServiceFacade;
import com.xddcodec.fs.storage.plugin.core.IStorageOperationService;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.io.InputStream;
import java.net.URLConnection;
import java.time.LocalDateTime;
import java.util.ArrayList;
import java.util.List;
import java.util.Locale;

import static com.xddcodec.fs.file.domain.table.FileInfoTableDef.FILE_INFO;

/**
 * WebDAV 内部使用的薄文件服务。
 * <p>
 * 与 {@code FileInfoServiceImpl} 的差异：
 * <ul>
 *   <li>不依赖 Sa-Token 登录态（userId 显式传入）</li>
 *   <li>删除走硬删除或回收站都可；当前实现走"软删除到回收站"，与主业务一致</li>
 *   <li>移动/重命名不做重名冲突自动加后缀，冲突直接报错让 WebDAV 客户端感知 412</li>
 * </ul>
 */
@Slf4j
@Service
@RequiredArgsConstructor
public class WebDavFileService {

    private final FileInfoMapper fileInfoMapper;
    private final StorageServiceFacade storageServiceFacade;
    private final StorageQuotaService storageQuotaService;

    /** WebDAV 默认走本地存储；未来如按工作空间配置，可在此读表 */
    private String resolveStorageConfigId() {
        return null;
    }

    public IStorageOperationService storage() {
        return storageServiceFacade.getStorageService(resolveStorageConfigId());
    }

    @Transactional(rollbackFor = Exception.class)
    public FileInfo createDirectory(String workspaceId, String parentId, String name, String userId) {
        if (existsSibling(workspaceId, parentId, name)) {
            throw new WebDavConflict("already exists: " + name);
        }
        FileInfo dir = new FileInfo();
        dir.setId(IdUtil.fastSimpleUUID());
        dir.setOriginalName(name);
        dir.setDisplayName(name);
        dir.setIsDir(true);
        dir.setParentId(parentId);
        dir.setWorkspaceId(workspaceId);
        dir.setUserId(userId);
        dir.setStoragePlatformSettingId(resolveStorageConfigId());
        LocalDateTime now = LocalDateTime.now();
        dir.setUploadTime(now);
        dir.setUpdateTime(now);
        dir.setIsDeleted(false);
        fileInfoMapper.insert(dir);
        return dir;
    }

    /**
     * 创建或覆盖文件。
     * 若同名文件已存在且为目录 → 抛 Conflict（WebDAV PUT 到目录应返回 409）
     * 若同名文件已存在且为普通文件 → 覆盖（objectKey 保持不变，重新上传内容）
     */
    @Transactional(rollbackFor = Exception.class)
    public FileInfo putFile(String workspaceId, String parentId, String name,
                            InputStream content, long contentLength, String userId) {
        FileInfo existing = findSibling(workspaceId, parentId, name);
        if (existing != null && Boolean.TRUE.equals(existing.getIsDir())) {
            throw new WebDavConflict("target is a directory: " + name);
        }

        if (contentLength > 0) {
            long oldSize = (existing != null && existing.getSize() != null) ? existing.getSize() : 0L;
            long delta = Math.max(0L, contentLength - oldSize);
            if (delta > 0) {
                storageQuotaService.checkQuota(workspaceId, userId, delta);
            }
        }

        String configId = resolveStorageConfigId();
        IStorageOperationService storage = storage();
        String objectKey;
        FileInfo fi;
        if (existing == null) {
            objectKey = buildObjectKey(workspaceId, userId, name);
            fi = new FileInfo();
            fi.setId(IdUtil.fastSimpleUUID());
            fi.setOriginalName(name);
            fi.setDisplayName(name);
            fi.setIsDir(false);
            fi.setParentId(parentId);
            fi.setWorkspaceId(workspaceId);
            fi.setUserId(userId);
            fi.setStoragePlatformSettingId(configId);
            fi.setObjectKey(objectKey);
            fi.setSuffix(suffixOf(name));
            fi.setSize(contentLength >= 0 ? contentLength : null);
            fi.setMimeType(mimeTypeOf(name));
            LocalDateTime now = LocalDateTime.now();
            fi.setUploadTime(now);
            fi.setUpdateTime(now);
            fi.setIsDeleted(false);
        } else {
            objectKey = existing.getObjectKey();
            fi = existing;
        }

        storage.uploadFile(content, objectKey);

        if (existing == null) {
            fileInfoMapper.insert(fi);
        } else {
            FileInfo upd = UpdateEntity.of(FileInfo.class, fi.getId());
            upd.setSize(contentLength >= 0 ? contentLength : fi.getSize());
            upd.setUpdateTime(LocalDateTime.now());
            fileInfoMapper.update(upd);
        }
        return fi;
    }

    @Transactional(rollbackFor = Exception.class)
    public void softDelete(FileInfo target) {
        if (target == null || Boolean.TRUE.equals(target.getIsDeleted())) return;
        LocalDateTime now = LocalDateTime.now();
        List<FileInfo> toDelete = new ArrayList<>();
        toDelete.add(target);
        if (Boolean.TRUE.equals(target.getIsDir())) {
            collectDescendants(target.getId(), toDelete);
        }
        for (FileInfo fi : toDelete) {
            FileInfo upd = UpdateEntity.of(FileInfo.class, fi.getId());
            upd.setIsDeleted(true);
            upd.setDeletedTime(now);
            fileInfoMapper.update(upd);
        }
    }

    private void collectDescendants(String parentId, List<FileInfo> out) {
        List<FileInfo> children = fileInfoMapper.selectListByQuery(
                QueryWrapper.create()
                        .where(FILE_INFO.PARENT_ID.eq(parentId))
                        .and(FILE_INFO.IS_DELETED.eq(false))
        );
        for (FileInfo c : children) {
            out.add(c);
            if (Boolean.TRUE.equals(c.getIsDir())) {
                collectDescendants(c.getId(), out);
            }
        }
    }

    /** 移动（可重命名）。目标父目录为 newParentId，新名字为 newName。若目标存在则按 overwrite 决定 */
    @Transactional(rollbackFor = Exception.class)
    public void moveOrRename(FileInfo source, String newParentId, String newName, boolean overwrite) {
        if (source == null) throw new WebDavConflict("source not found");
        if (Boolean.TRUE.equals(source.getIsDir()) && newParentId != null
                && (newParentId.equals(source.getId()) || isDescendant(source.getId(), newParentId))) {
            throw new WebDavConflict("cannot move directory into itself");
        }
        FileInfo existing = findSibling(source.getWorkspaceId(), newParentId, newName);
        if (existing != null && !existing.getId().equals(source.getId())) {
            if (!overwrite) {
                throw new WebDavPreconditionFailed("destination exists");
            }
            softDelete(existing);
        }
        FileInfo upd = UpdateEntity.of(FileInfo.class, source.getId());
        upd.setParentId(newParentId);
        upd.setDisplayName(newName);
        upd.setUpdateTime(LocalDateTime.now());
        fileInfoMapper.update(upd);
    }

    /** 递归复制：仅元数据复制；文件对象在存储后端侧不复制（objectKey 共享，引用计数风险由业务侧接受）。
     *  更安全的做法是下载→上传一份新内容，但代价较高，后续按需优化。 */
    @Transactional(rollbackFor = Exception.class)
    public void copy(FileInfo source, String newParentId, String newName, boolean overwrite, String userId) {
        FileInfo existing = findSibling(source.getWorkspaceId(), newParentId, newName);
        if (existing != null) {
            if (!overwrite) {
                throw new WebDavPreconditionFailed("destination exists");
            }
            softDelete(existing);
        }
        long copyBytes = calculateSubtreeBytes(source);
        if (copyBytes > 0) {
            storageQuotaService.checkQuota(source.getWorkspaceId(), userId, copyBytes);
        }
        deepCopy(source, newParentId, newName, userId);
    }

    private long calculateSubtreeBytes(FileInfo node) {
        if (node == null) {
            return 0L;
        }
        if (!Boolean.TRUE.equals(node.getIsDir())) {
            return node.getSize() != null && node.getSize() > 0 ? node.getSize() : 0L;
        }
        long total = 0L;
        List<FileInfo> children = fileInfoMapper.selectListByQuery(
                QueryWrapper.create()
                        .where(FILE_INFO.PARENT_ID.eq(node.getId()))
                        .and(FILE_INFO.IS_DELETED.eq(false))
        );
        for (FileInfo c : children) {
            total += calculateSubtreeBytes(c);
        }
        return total;
    }

    private void deepCopy(FileInfo source, String newParentId, String newName, String userId) {
        FileInfo copy = new FileInfo();
        copy.setId(IdUtil.fastSimpleUUID());
        copy.setOriginalName(newName);
        copy.setDisplayName(newName);
        copy.setIsDir(source.getIsDir());
        copy.setParentId(newParentId);
        copy.setWorkspaceId(source.getWorkspaceId());
        copy.setUserId(userId);
        copy.setStoragePlatformSettingId(source.getStoragePlatformSettingId());
        copy.setObjectKey(source.getObjectKey());
        copy.setSuffix(source.getSuffix());
        copy.setSize(source.getSize());
        copy.setMimeType(source.getMimeType());
        copy.setContentMd5(source.getContentMd5());
        LocalDateTime now = LocalDateTime.now();
        copy.setUploadTime(now);
        copy.setUpdateTime(now);
        copy.setIsDeleted(false);
        fileInfoMapper.insert(copy);

        if (Boolean.TRUE.equals(source.getIsDir())) {
            List<FileInfo> children = fileInfoMapper.selectListByQuery(
                    QueryWrapper.create()
                            .where(FILE_INFO.PARENT_ID.eq(source.getId()))
                            .and(FILE_INFO.IS_DELETED.eq(false))
            );
            for (FileInfo c : children) {
                deepCopy(c, copy.getId(), c.getDisplayName(), userId);
            }
        }
    }

    public boolean existsSibling(String workspaceId, String parentId, String name) {
        return findSibling(workspaceId, parentId, name) != null;
    }

    public FileInfo findSibling(String workspaceId, String parentId, String name) {
        QueryWrapper q = QueryWrapper.create()
                .where(FILE_INFO.WORKSPACE_ID.eq(workspaceId))
                .and(FILE_INFO.DISPLAY_NAME.eq(name))
                .and(FILE_INFO.IS_DELETED.eq(false));
        if (parentId == null) q.and(FILE_INFO.PARENT_ID.isNull());
        else q.and(FILE_INFO.PARENT_ID.eq(parentId));
        return fileInfoMapper.selectOneByQuery(q);
    }

    public boolean isDescendant(String ancestorId, String candidateId) {
        FileInfo cur = fileInfoMapper.selectOneById(candidateId);
        while (cur != null && cur.getParentId() != null) {
            if (cur.getParentId().equals(ancestorId)) return true;
            cur = fileInfoMapper.selectOneById(cur.getParentId());
        }
        return false;
    }

    private String buildObjectKey(String workspaceId, String userId, String name) {
        return String.format("webdav/%s/%s/%s-%s",
                workspaceId, userId, IdUtil.fastSimpleUUID(), name);
    }

    private String suffixOf(String name) {
        int idx = name.lastIndexOf('.');
        return idx > 0 ? name.substring(idx + 1).toLowerCase(Locale.ROOT) : "";
    }

    private String mimeTypeOf(String name) {
        String guess = URLConnection.guessContentTypeFromName(name);
        return guess != null ? guess : "application/octet-stream";
    }
}
