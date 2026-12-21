package com.xddcodec.fs.webdav.path;

import com.mybatisflex.core.query.QueryWrapper;
import com.xddcodec.fs.file.domain.FileInfo;
import com.xddcodec.fs.file.mapper.FileInfoMapper;
import com.xddcodec.fs.system.domain.SysWorkspace;
import com.xddcodec.fs.system.mapper.SysWorkspaceMapper;
import com.xddcodec.fs.webdav.auth.WebDavContext;
import com.xddcodec.fs.webdav.util.WebDavUtils;
import jakarta.servlet.http.HttpServletRequest;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Component;

import java.util.ArrayList;
import java.util.List;

import static com.xddcodec.fs.file.domain.table.FileInfoTableDef.FILE_INFO;
import static com.xddcodec.fs.system.domain.table.SysWorkspaceTableDef.SYS_WORKSPACE;

/**
 * 将 URL 路径解析为 {@link ResolvedPath}。
 * <p>
 * 工作方式：
 * 1. 从 URI 剥掉 /dav 前缀得到相对路径
 * 2. 第一段作为 workspace slug（为空则是 /dav/ 虚拟根）
 * 3. 从 FileInfo 根（parentId=null，workspaceId=ws）开始逐段匹配 displayName
 * 4. 在任意一段匹配不到时，停止；最后一段是"目标"，其余是"parent"
 */
@Component
@RequiredArgsConstructor
public class PathResolver {

    private final FileInfoMapper fileInfoMapper;
    private final SysWorkspaceMapper workspaceMapper;

    public ResolvedPath resolve(HttpServletRequest req, WebDavContext ctx) {
        return resolve(WebDavUtils.relativePath(req),
                req.getRequestURI().endsWith("/"), ctx);
    }

    public ResolvedPath resolve(String relativePath, boolean trailingSlash, WebDavContext ctx) {
        List<String> all = WebDavUtils.segments(relativePath);
        if (all.isEmpty()) {
            return new ResolvedPath(null, null, List.of(), null, null, trailingSlash);
        }

        String slug = all.get(0);
        SysWorkspace ws = ctx.workspace();
        if (ws == null || !slug.equals(ws.getSlug())) {
            // 当前已认证工作空间与 URL 不一致 → 重新查（跨工作空间不允许由上层拒绝）
            ws = workspaceMapper.selectOneByQuery(
                    QueryWrapper.create().where(SYS_WORKSPACE.SLUG.eq(slug))
            );
            if (ws == null) {
                return new ResolvedPath(slug, null, List.of(), null, null, trailingSlash);
            }
        }

        List<String> inner = all.subList(1, all.size());
        if (inner.isEmpty()) {
            return new ResolvedPath(slug, ws.getId(), List.of(), null, null, trailingSlash);
        }

        FileInfo current = null;
        FileInfo parent = null;
        int i = 0;
        for (; i < inner.size(); i++) {
            String name = inner.get(i);
            FileInfo next = lookupChild(ws.getId(), current == null ? null : current.getId(), name);
            if (next == null) {
                break;
            }
            parent = current;
            current = next;
        }

        if (i == inner.size()) {
            // 全部段都匹配上
            return new ResolvedPath(slug, ws.getId(), inner, current, parent, trailingSlash);
        }
        if (i == inner.size() - 1) {
            // 只有最后一段没匹配 → 合法的"尚不存在"路径（用于 PUT/MKCOL）
            return new ResolvedPath(slug, ws.getId(), inner, null, current, trailingSlash);
        }
        // 中间段缺失 → 整条路径都视为未解析，parent 也无效
        return new ResolvedPath(slug, ws.getId(), inner, null, null, trailingSlash);
    }

    private FileInfo lookupChild(String workspaceId, String parentId, String displayName) {
        QueryWrapper q = QueryWrapper.create()
                .where(FILE_INFO.WORKSPACE_ID.eq(workspaceId))
                .and(FILE_INFO.DISPLAY_NAME.eq(displayName))
                .and(FILE_INFO.IS_DELETED.eq(false));
        if (parentId == null) {
            q.and(FILE_INFO.PARENT_ID.isNull());
        } else {
            q.and(FILE_INFO.PARENT_ID.eq(parentId));
        }
        return fileInfoMapper.selectOneByQuery(q);
    }

    /**
     * 列出某 FileInfo 的直接子项（用于 PROPFIND Depth:1）
     */
    public List<FileInfo> listChildren(String workspaceId, String parentId) {
        QueryWrapper q = QueryWrapper.create()
                .where(FILE_INFO.WORKSPACE_ID.eq(workspaceId))
                .and(FILE_INFO.IS_DELETED.eq(false));
        if (parentId == null) {
            q.and(FILE_INFO.PARENT_ID.isNull());
        } else {
            q.and(FILE_INFO.PARENT_ID.eq(parentId));
        }
        q.orderBy(FILE_INFO.IS_DIR.desc()).orderBy(FILE_INFO.DISPLAY_NAME.asc());
        return fileInfoMapper.selectListByQuery(q);
    }

    /** 从 FileInfo 回溯到 workspace 根，构造工作空间内部路径段。 */
    public List<String> pathSegmentsOf(FileInfo info) {
        List<String> segs = new ArrayList<>();
        FileInfo cur = info;
        while (cur != null) {
            segs.add(0, cur.getDisplayName());
            if (cur.getParentId() == null) break;
            cur = fileInfoMapper.selectOneById(cur.getParentId());
        }
        return segs;
    }
}
