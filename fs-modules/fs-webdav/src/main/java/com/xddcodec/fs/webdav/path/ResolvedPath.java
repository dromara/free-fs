package com.xddcodec.fs.webdav.path;

import com.xddcodec.fs.file.domain.FileInfo;

import java.util.List;

/**
 * 路径解析结果：对应 URL 路径在 FileInfo 树中的位置。
 *
 * @param workspaceSlug  工作空间 slug；根 /dav/ 时为 null
 * @param workspaceId    工作空间 id；根 /dav/ 时为 null
 * @param segments       工作空间内部的剩余段数组（不含 slug）
 * @param resolved       对应的 FileInfo；null 表示该路径尚不存在（PUT/MKCOL 时可用）
 * @param parent         若 resolved==null，parent 表示其父目录 FileInfo；parent==null 代表目标位于 workspace 顶层
 * @param existsTrailing 请求 URL 是否以 '/' 结尾（客户端暗示期望是 collection）
 */
public record ResolvedPath(
        String workspaceSlug,
        String workspaceId,
        List<String> segments,
        FileInfo resolved,
        FileInfo parent,
        boolean existsTrailing
) {

    public boolean exists() {
        return resolved != null;
    }

    public boolean isWorkspaceRoot() {
        return workspaceSlug != null && segments.isEmpty();
    }

    public boolean isDavRoot() {
        return workspaceSlug == null;
    }

    public String lastSegment() {
        return segments.isEmpty() ? null : segments.get(segments.size() - 1);
    }

    /** 目标父 parentId，null 表示 workspace 顶层 */
    public String parentIdForNew() {
        return parent != null ? parent.getId() : null;
    }
}
