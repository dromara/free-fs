package com.xddcodec.fs.webdav.auth;

import com.xddcodec.fs.file.domain.FileInfo;
import com.xddcodec.fs.system.domain.SysUser;
import com.xddcodec.fs.system.domain.SysWorkspace;

/**
 * WebDAV 请求上下文
 * <p>
 * 由 {@link WebDavBasicAuthFilter} 在请求进入时构建，贯穿整个请求生命周期。
 *
 * @param user          已认证用户
 * @param workspace     当前工作空间，可能为 null（访问 /dav/ 列出所有工作空间时）
 * @param workspaceRoot 当前工作空间下的虚拟根 FileInfo 占位；真实查询以 parentId=null 表达
 */
public record WebDavContext(
        SysUser user,
        SysWorkspace workspace,
        FileInfo workspaceRoot
) {

    public boolean hasWorkspace() {
        return workspace != null;
    }

    public String userId() {
        return user.getId();
    }

    public String workspaceId() {
        return workspace != null ? workspace.getId() : null;
    }
}
