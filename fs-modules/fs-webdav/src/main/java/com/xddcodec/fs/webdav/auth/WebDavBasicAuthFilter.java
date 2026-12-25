package com.xddcodec.fs.webdav.auth;

import com.mybatisflex.core.query.QueryWrapper;
import com.xddcodec.fs.framework.common.context.WorkspaceContext;
import com.xddcodec.fs.storage.plugin.core.context.StoragePlatformContext;
import com.xddcodec.fs.storage.plugin.core.context.StoragePlatformContextHolder;
import com.xddcodec.fs.system.auth.PasswordHashService;
import com.xddcodec.fs.system.domain.SysUser;
import com.xddcodec.fs.system.domain.SysWorkspace;
import com.xddcodec.fs.system.domain.SysWorkspaceMember;
import com.xddcodec.fs.system.mapper.SysUserMapper;
import com.xddcodec.fs.system.mapper.SysWorkspaceMapper;
import com.xddcodec.fs.system.mapper.SysWorkspaceMemberMapper;
import com.xddcodec.fs.webdav.util.WebDavUtils;
import jakarta.servlet.Filter;
import jakarta.servlet.FilterChain;
import jakarta.servlet.ServletException;
import jakarta.servlet.ServletRequest;
import jakarta.servlet.ServletResponse;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;

import java.io.IOException;
import java.nio.charset.StandardCharsets;
import java.util.Base64;

import static com.xddcodec.fs.system.domain.table.SysUserTableDef.SYS_USER;
import static com.xddcodec.fs.system.domain.table.SysWorkspaceMemberTableDef.SYS_WORKSPACE_MEMBER;
import static com.xddcodec.fs.system.domain.table.SysWorkspaceTableDef.SYS_WORKSPACE;

/**
 * WebDAV 专用 Basic 认证过滤器。
 * <p>
 * WebDAV 客户端（Windows/macOS/Cyberduck 等）不支持 JWT，必须用 HTTP Basic。
 * 本过滤器：
 * 1. 拦截 {@code /dav/**} 请求
 * 2. 解析 {@code Authorization: Basic base64(user:pass)}，按用户名或邮箱查 {@link SysUser}
 * 3. 校验 SHA-256 密码
 * 4. 从 URL 第一段解析工作空间 slug，校验成员权限
 * 5. 将上下文写入 {@link WebDavContextHolder}、{@link WorkspaceContext}、{@link StoragePlatformContextHolder}
 * 6. 请求结束后清理
 */
@Slf4j
@RequiredArgsConstructor
public class WebDavBasicAuthFilter implements Filter {

    private static final String REALM = "free-fs WebDAV";

    private final SysUserMapper userMapper;
    private final SysWorkspaceMapper workspaceMapper;
    private final SysWorkspaceMemberMapper memberMapper;
    private final PasswordHashService passwordHashService;

    @Override
    public void doFilter(ServletRequest request, ServletResponse response, FilterChain chain)
            throws IOException, ServletException {
        HttpServletRequest req = (HttpServletRequest) request;
        HttpServletResponse res = (HttpServletResponse) response;

        String header = req.getHeader("Authorization");
        SysUser user = authenticate(header);
        if (user == null) {
            challenge(res);
            return;
        }

        String pathInfo = WebDavUtils.relativePath(req);
        String workspaceSlug = WebDavUtils.firstSegment(pathInfo);

        SysWorkspace workspace = null;
        if (workspaceSlug != null) {
            workspace = workspaceMapper.selectOneByQuery(
                    QueryWrapper.create().where(SYS_WORKSPACE.SLUG.eq(workspaceSlug))
            );
            if (workspace == null) {
                res.sendError(HttpServletResponse.SC_NOT_FOUND, "workspace not found: " + workspaceSlug);
                return;
            }
            SysWorkspaceMember member = memberMapper.findByWorkspaceAndUser(workspace.getId(), user.getId());
            if (member == null) {
                res.sendError(HttpServletResponse.SC_FORBIDDEN, "not a member of workspace");
                return;
            }
        }

        try {
            WebDavContext ctx = new WebDavContext(user, workspace, null);
            WebDavContextHolder.set(ctx);
            if (workspace != null) {
                WorkspaceContext.setWorkspaceId(workspace.getId());
            }
            StoragePlatformContextHolder.setContext(
                    StoragePlatformContext.builder()
                            .configId(null) // WebDAV 暂固定走本地存储（兼容默认行为）
                            .userId(user.getId())
                            .build()
            );
            chain.doFilter(req, res);
        } finally {
            WebDavContextHolder.clear();
            WorkspaceContext.clear();
            StoragePlatformContextHolder.clear();
        }
    }

    private SysUser authenticate(String header) {
        if (header == null || !header.regionMatches(true, 0, "Basic ", 0, 6)) {
            return null;
        }
        String encoded = header.substring(6).trim();
        String decoded;
        try {
            decoded = new String(Base64.getDecoder().decode(encoded), StandardCharsets.UTF_8);
        } catch (IllegalArgumentException e) {
            return null;
        }
        int idx = decoded.indexOf(':');
        if (idx < 0) {
            return null;
        }
        String account = decoded.substring(0, idx);
        String password = decoded.substring(idx + 1);
        if (account.isBlank() || password.isBlank()) {
            return null;
        }

        QueryWrapper q = QueryWrapper.create();
        if (account.contains("@")) {
            q.where(SYS_USER.EMAIL.eq(account));
        } else {
            q.where(SYS_USER.USERNAME.eq(account));
        }
        SysUser user = userMapper.selectOneByQuery(q);
        if (user == null || user.getStatus() != null && user.getStatus() == 1) {
            return null;
        }
        if (!passwordHashService.matches(password, user.getPassword())) {
            return null;
        }
        return user;
    }

    private void challenge(HttpServletResponse res) throws IOException {
        res.setHeader("WWW-Authenticate", "Basic realm=\"" + REALM + "\", charset=\"UTF-8\"");
        res.setStatus(HttpServletResponse.SC_UNAUTHORIZED);
        res.setContentType("text/plain;charset=UTF-8");
        res.getWriter().write("Unauthorized");
    }
}
