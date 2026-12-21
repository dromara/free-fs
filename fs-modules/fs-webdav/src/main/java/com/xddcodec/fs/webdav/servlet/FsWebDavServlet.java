package com.xddcodec.fs.webdav.servlet;

import com.mybatisflex.core.query.QueryWrapper;
import com.xddcodec.fs.file.domain.FileInfo;
import com.xddcodec.fs.storage.plugin.core.IStorageOperationService;
import com.xddcodec.fs.system.domain.SysWorkspace;
import com.xddcodec.fs.system.mapper.SysWorkspaceMapper;
import com.xddcodec.fs.webdav.auth.WebDavContext;
import com.xddcodec.fs.webdav.auth.WebDavContextHolder;
import com.xddcodec.fs.webdav.lock.WebDavLock;
import com.xddcodec.fs.webdav.lock.WebDavLockManager;
import com.xddcodec.fs.webdav.path.PathResolver;
import com.xddcodec.fs.webdav.path.ResolvedPath;
import com.xddcodec.fs.webdav.service.WebDavConflict;
import com.xddcodec.fs.webdav.service.WebDavFileService;
import com.xddcodec.fs.webdav.service.WebDavPreconditionFailed;
import com.xddcodec.fs.webdav.util.WebDavUtils;
import com.xddcodec.fs.webdav.xml.IfHeader;
import com.xddcodec.fs.webdav.xml.MultistatusRenderer;
import com.xddcodec.fs.webdav.xml.XmlUtils;
import jakarta.servlet.ServletException;
import jakarta.servlet.http.HttpServlet;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.http.HttpStatus;
import org.w3c.dom.Document;
import org.w3c.dom.Element;

import java.io.IOException;
import java.io.InputStream;
import java.io.OutputStream;
import java.io.OutputStreamWriter;
import java.io.Writer;
import java.net.URI;
import java.net.URISyntaxException;
import java.nio.charset.StandardCharsets;
import java.util.ArrayList;
import java.util.List;
import java.util.Locale;

import static com.xddcodec.fs.system.domain.table.SysWorkspaceMemberTableDef.SYS_WORKSPACE_MEMBER;
import static com.xddcodec.fs.system.domain.table.SysWorkspaceTableDef.SYS_WORKSPACE;

/**
 * WebDAV 主 servlet，将 {@code /dav/*} 下的各种方法分发到内部处理函数。
 */
@Slf4j
@RequiredArgsConstructor
public class FsWebDavServlet extends HttpServlet {

    private final PathResolver pathResolver;
    private final WebDavFileService fileService;
    private final WebDavLockManager lockManager;
    private final SysWorkspaceMapper workspaceMapper;

    private static final String DAV_COMPLIANCE = "1, 2";
    private static final String DAV_METHODS =
            "OPTIONS, GET, HEAD, POST, PUT, DELETE, MKCOL, PROPFIND, PROPPATCH, COPY, MOVE, LOCK, UNLOCK";

    // WebDAV 状态码（jakarta.servlet 未定义这些常量）
    private static final int SC_MULTI_STATUS = 207;
    private static final int SC_LOCKED = 423;

    @Override
    protected void service(HttpServletRequest req, HttpServletResponse res)
            throws ServletException, IOException {
        String method = req.getMethod().toUpperCase(Locale.ROOT);
        log.info("WebDAV {} {}", method, req.getRequestURI());
        try {
            switch (method) {
                case "OPTIONS" -> handleOptions(req, res);
                case "PROPFIND" -> handlePropfind(req, res);
                case "PROPPATCH" -> handleProppatch(req, res);
                case "GET" -> handleGet(req, res, true);
                case "HEAD" -> handleGet(req, res, false);
                case "PUT" -> handlePut(req, res);
                case "MKCOL" -> handleMkcol(req, res);
                case "DELETE" -> handleDelete(req, res);
                case "MOVE" -> handleMoveOrCopy(req, res, true);
                case "COPY" -> handleMoveOrCopy(req, res, false);
                case "LOCK" -> handleLock(req, res);
                case "UNLOCK" -> handleUnlock(req, res);
                default -> res.sendError(HttpServletResponse.SC_METHOD_NOT_ALLOWED);
            }
        } catch (WebDavConflict e) {
            res.sendError(HttpServletResponse.SC_CONFLICT, e.getMessage());
        } catch (WebDavPreconditionFailed e) {
            res.sendError(HttpServletResponse.SC_PRECONDITION_FAILED, e.getMessage());
        } catch (IOException e) {
            throw e;
        } catch (RuntimeException e) {
            log.warn("WebDAV {} {} failed: {}", method, req.getRequestURI(), e.toString(), e);
            res.sendError(HttpServletResponse.SC_INTERNAL_SERVER_ERROR, e.getMessage());
        }
    }

    // ==================== OPTIONS ====================

    private void handleOptions(HttpServletRequest req, HttpServletResponse res) {
        res.setHeader("DAV", DAV_COMPLIANCE);
        res.setHeader("MS-Author-Via", "DAV");
        res.setHeader("Allow", DAV_METHODS);
        res.setHeader("Accept-Ranges", "bytes");
        res.setStatus(HttpServletResponse.SC_OK);
    }

    // ==================== PROPFIND ====================

    private void handlePropfind(HttpServletRequest req, HttpServletResponse res) throws IOException {
        WebDavContext ctx = WebDavContextHolder.require();
        ResolvedPath rp = pathResolver.resolve(req, ctx);
        int depth = WebDavUtils.parseDepth(req.getHeader("Depth"), 1);

        // 请求体可选；如果有，解析出 propname/prop/allprop 三种模式（当前仅用于区分哪些字段返回）
        // 简化实现：始终返回完整一组属性。
        XmlUtils.parseOrEmpty(req.getInputStream());

        MultistatusRenderer renderer = new MultistatusRenderer(req.getContextPath());

        if (rp.isDavRoot()) {
            // /dav/ 虚拟根：列出该用户有成员资格的所有工作空间
            renderer.appendDavRoot(List.of(), List.of());
            if (depth >= 1) {
                List<SysWorkspace> wss = listWorkspacesOfUser(ctx.userId());
                for (SysWorkspace ws : wss) {
                    renderer.appendWorkspaceRoot(ws, List.of(), null);
                }
            }
        } else if (rp.workspaceId() == null) {
            // slug 无效
            res.sendError(HttpServletResponse.SC_NOT_FOUND);
            return;
        } else if (rp.isWorkspaceRoot()) {
            SysWorkspace ws = findWorkspace(rp.workspaceId());
            renderer.appendWorkspaceRoot(ws, List.of(), null);
            if (depth >= 1) {
                for (FileInfo child : pathResolver.listChildren(rp.workspaceId(), null)) {
                    String relPath = "/" + rp.workspaceSlug() + "/" + child.getDisplayName();
                    renderer.appendFileInfo(relPath, child, List.of(),
                            lockManager.get(child.getId()));
                }
            }
        } else if (rp.exists()) {
            String basePath = "/" + rp.workspaceSlug() + "/" + String.join("/", rp.segments());
            renderer.appendFileInfo(basePath, rp.resolved(), List.of(),
                    lockManager.get(rp.resolved().getId()));
            if (depth >= 1 && Boolean.TRUE.equals(rp.resolved().getIsDir())) {
                for (FileInfo child : pathResolver.listChildren(rp.workspaceId(), rp.resolved().getId())) {
                    String childPath = basePath + "/" + child.getDisplayName();
                    renderer.appendFileInfo(childPath, child, List.of(),
                            lockManager.get(child.getId()));
                }
            }
        } else {
            res.sendError(HttpServletResponse.SC_NOT_FOUND);
            return;
        }

        writeXml(res, SC_MULTI_STATUS, renderer.document());
    }

    private void handleProppatch(HttpServletRequest req, HttpServletResponse res) throws IOException {
        // 我们不存储扩展属性；接受请求并回 207 表示"成功"（Windows Explorer 依赖这个）
        WebDavContext ctx = WebDavContextHolder.require();
        ResolvedPath rp = pathResolver.resolve(req, ctx);
        if (!rp.exists() && !rp.isDavRoot() && !rp.isWorkspaceRoot()) {
            res.sendError(HttpServletResponse.SC_NOT_FOUND);
            return;
        }
        XmlUtils.parseOrEmpty(req.getInputStream());
        MultistatusRenderer renderer = new MultistatusRenderer(req.getContextPath());
        if (rp.exists()) {
            String basePath = "/" + rp.workspaceSlug() + "/" + String.join("/", rp.segments());
            renderer.appendFileInfo(basePath, rp.resolved(), List.of(), null);
        } else if (rp.isWorkspaceRoot()) {
            renderer.appendWorkspaceRoot(findWorkspace(rp.workspaceId()), List.of(), null);
        } else {
            renderer.appendDavRoot(List.of(), List.of());
        }
        writeXml(res, SC_MULTI_STATUS, renderer.document());
    }

    // ==================== GET / HEAD ====================

    private void handleGet(HttpServletRequest req, HttpServletResponse res, boolean body) throws IOException {
        WebDavContext ctx = WebDavContextHolder.require();
        ResolvedPath rp = pathResolver.resolve(req, ctx);
        if (!rp.exists()) {
            res.sendError(HttpServletResponse.SC_NOT_FOUND);
            return;
        }
        FileInfo fi = rp.resolved();
        if (Boolean.TRUE.equals(fi.getIsDir())) {
            // 浏览器 GET 目录：返回简单 HTML 列表
            renderDirectoryListing(req, res, rp, body);
            return;
        }

        String mime = fi.getMimeType() != null ? fi.getMimeType() : "application/octet-stream";
        long size = fi.getSize() == null ? -1 : fi.getSize();
        res.setContentType(mime);
        if (size >= 0) res.setHeader("Content-Length", String.valueOf(size));
        res.setHeader("Last-Modified", WebDavUtils.httpDate(fi.getUpdateTime()));
        res.setHeader("Accept-Ranges", "bytes");

        if (!body) {
            res.setStatus(HttpServletResponse.SC_OK);
            return;
        }

        IStorageOperationService storage = fileService.storage();
        try (InputStream in = storage.getFileStream(fi.getObjectKey());
             OutputStream out = res.getOutputStream()) {
            in.transferTo(out);
        }
    }

    private void renderDirectoryListing(HttpServletRequest req, HttpServletResponse res,
                                        ResolvedPath rp, boolean body) throws IOException {
        res.setContentType("text/html;charset=UTF-8");
        if (!body) {
            res.setStatus(HttpServletResponse.SC_OK);
            return;
        }
        StringBuilder sb = new StringBuilder();
        sb.append("<!DOCTYPE html><html><head><meta charset=\"utf-8\"/><title>WebDAV</title></head><body>");
        sb.append("<h1>").append(req.getRequestURI()).append("</h1><ul>");
        List<FileInfo> children = pathResolver.listChildren(rp.workspaceId(),
                rp.resolved() == null ? null : rp.resolved().getId());
        for (FileInfo c : children) {
            sb.append("<li><a href=\"").append(WebDavUtils.urlEncodeSegment(c.getDisplayName()));
            if (Boolean.TRUE.equals(c.getIsDir())) sb.append("/");
            sb.append("\">").append(c.getDisplayName()).append("</a></li>");
        }
        sb.append("</ul></body></html>");
        res.getWriter().write(sb.toString());
    }

    // ==================== PUT ====================

    private void handlePut(HttpServletRequest req, HttpServletResponse res) throws IOException {
        WebDavContext ctx = WebDavContextHolder.require();
        if (!ctx.hasWorkspace()) {
            res.sendError(HttpServletResponse.SC_CONFLICT, "cannot upload to virtual root");
            return;
        }
        ResolvedPath rp = pathResolver.resolve(req, ctx);
        if (rp.segments().isEmpty()) {
            res.sendError(HttpServletResponse.SC_METHOD_NOT_ALLOWED);
            return;
        }
        String name = rp.lastSegment();
        FileInfo existing = rp.resolved();
        FileInfo parent = rp.parent();
        // 如果中间路径不存在（parent null 且不在 workspace 顶层）→ 409
        if (existing == null && parent == null && rp.segments().size() > 1) {
            res.sendError(HttpServletResponse.SC_CONFLICT, "parent does not exist");
            return;
        }

        // 锁校验
        List<String> tokens = IfHeader.extractTokens(req.getHeader("If"));
        WebDavLock blocker = lockManager.checkWriteAllowed(existing, parent, tokens);
        if (blocker != null) {
            res.sendError(HttpStatus.LOCKED.value());
            return;
        }

        long contentLength = parseContentLength(req);
        try (InputStream in = req.getInputStream()) {
            FileInfo saved = fileService.putFile(
                    ctx.workspaceId(),
                    parent != null ? parent.getId() : null,
                    name, in, contentLength, ctx.userId()
            );
            res.setStatus(existing == null ? HttpServletResponse.SC_CREATED : HttpServletResponse.SC_NO_CONTENT);
            res.setHeader("ETag",
                    "\"" + saved.getId() + "-" + (saved.getUpdateTime() == null ? "0" : saved.getUpdateTime().hashCode()) + "\"");
        }
    }

    // ==================== MKCOL ====================

    private void handleMkcol(HttpServletRequest req, HttpServletResponse res) throws IOException {
        WebDavContext ctx = WebDavContextHolder.require();
        if (!ctx.hasWorkspace()) {
            res.sendError(HttpServletResponse.SC_METHOD_NOT_ALLOWED);
            return;
        }
        // RFC 4918 §9.3: 请求体不允许 → 415 Unsupported Media Type
        if (req.getContentLength() > 0) {
            res.sendError(HttpServletResponse.SC_UNSUPPORTED_MEDIA_TYPE, "request body not allowed");
            return;
        }
        ResolvedPath rp = pathResolver.resolve(req, ctx);
        if (rp.segments().isEmpty()) {
            res.sendError(HttpServletResponse.SC_METHOD_NOT_ALLOWED);
            return;
        }
        if (rp.exists()) {
            res.sendError(HttpServletResponse.SC_METHOD_NOT_ALLOWED, "already exists");
            return;
        }
        FileInfo parent = rp.parent();
        if (parent == null && rp.segments().size() > 1) {
            res.sendError(HttpServletResponse.SC_CONFLICT, "parent missing");
            return;
        }

        List<String> tokens = IfHeader.extractTokens(req.getHeader("If"));
        WebDavLock blocker = lockManager.checkWriteAllowed(null, parent, tokens);
        if (blocker != null) {
            res.sendError(HttpStatus.LOCKED.value());
            return;
        }

        fileService.createDirectory(
                ctx.workspaceId(),
                parent != null ? parent.getId() : null,
                rp.lastSegment(), ctx.userId()
        );
        res.setStatus(HttpServletResponse.SC_CREATED);
    }

    // ==================== DELETE ====================

    private void handleDelete(HttpServletRequest req, HttpServletResponse res) throws IOException {
        WebDavContext ctx = WebDavContextHolder.require();
        if (!ctx.hasWorkspace()) {
            res.sendError(HttpServletResponse.SC_FORBIDDEN);
            return;
        }
        ResolvedPath rp = pathResolver.resolve(req, ctx);
        if (!rp.exists() || rp.isWorkspaceRoot()) {
            res.sendError(HttpServletResponse.SC_NOT_FOUND);
            return;
        }
        List<String> tokens = IfHeader.extractTokens(req.getHeader("If"));
        WebDavLock blocker = lockManager.checkWriteAllowed(rp.resolved(), rp.parent(), tokens);
        if (blocker != null) {
            res.sendError(HttpStatus.LOCKED.value());
            return;
        }
        fileService.softDelete(rp.resolved());
        res.setStatus(HttpServletResponse.SC_NO_CONTENT);
    }

    // ==================== MOVE / COPY ====================

    private void handleMoveOrCopy(HttpServletRequest req, HttpServletResponse res, boolean isMove) throws IOException {
        WebDavContext ctx = WebDavContextHolder.require();
        ResolvedPath src = pathResolver.resolve(req, ctx);
        if (!src.exists() || src.isWorkspaceRoot() || src.isDavRoot()) {
            res.sendError(HttpServletResponse.SC_NOT_FOUND);
            return;
        }

        String destHeader = req.getHeader("Destination");
        if (destHeader == null || destHeader.isBlank()) {
            res.sendError(HttpServletResponse.SC_BAD_REQUEST, "missing Destination");
            return;
        }
        String destPath = extractDestinationPath(destHeader, req);
        if (destPath == null) {
            res.sendError(HttpServletResponse.SC_BAD_GATEWAY, "destination outside /dav");
            return;
        }
        ResolvedPath dest = pathResolver.resolve(destPath, destPath.endsWith("/"), ctx);
        if (dest.isDavRoot() || dest.isWorkspaceRoot()) {
            res.sendError(HttpServletResponse.SC_FORBIDDEN, "cannot overwrite workspace root");
            return;
        }
        if (dest.workspaceId() == null || !dest.workspaceId().equals(src.workspaceId())) {
            res.sendError(HttpServletResponse.SC_BAD_GATEWAY, "cross-workspace not supported");
            return;
        }
        FileInfo destParent = dest.parent();
        if (destParent == null && dest.segments().size() > 1) {
            res.sendError(HttpServletResponse.SC_CONFLICT, "destination parent missing");
            return;
        }
        boolean overwrite = !"F".equalsIgnoreCase(req.getHeader("Overwrite"));

        List<String> tokens = IfHeader.extractTokens(req.getHeader("If"));
        WebDavLock blocker = lockManager.checkWriteAllowed(dest.resolved(), destParent, tokens);
        if (blocker != null) {
            res.sendError(HttpStatus.LOCKED.value());
            return;
        }
        if (isMove) {
            WebDavLock srcBlocker = lockManager.checkWriteAllowed(src.resolved(), src.parent(), tokens);
            if (srcBlocker != null) {
                res.sendError(HttpStatus.LOCKED.value());
                return;
            }
        }

        boolean destExisted = dest.exists();
        String newName = dest.lastSegment();
        String newParentId = destParent != null ? destParent.getId() : null;

        if (isMove) {
            fileService.moveOrRename(src.resolved(), newParentId, newName, overwrite);
        } else {
            fileService.copy(src.resolved(), newParentId, newName, overwrite, ctx.userId());
        }
        res.setStatus(destExisted ? HttpServletResponse.SC_NO_CONTENT : HttpServletResponse.SC_CREATED);
    }

    private String extractDestinationPath(String destHeader, HttpServletRequest req) {
        try {
            URI u = new URI(destHeader);
            String path = u.getPath();
            String decoded = WebDavUtils.urlDecode(path);
            String prefix = (req.getContextPath() == null ? "" : req.getContextPath()) + WebDavUtils.DAV_PREFIX;
            if (!decoded.startsWith(prefix)) return null;
            String rel = decoded.substring(prefix.length());
            if (rel.isEmpty()) rel = "/";
            return rel;
        } catch (URISyntaxException e) {
            return null;
        }
    }

    // ==================== LOCK / UNLOCK ====================

    private void handleLock(HttpServletRequest req, HttpServletResponse res) throws IOException {
        WebDavContext ctx = WebDavContextHolder.require();
        if (!ctx.hasWorkspace()) {
            res.sendError(HttpServletResponse.SC_FORBIDDEN, "cannot lock virtual root");
            return;
        }
        ResolvedPath rp = pathResolver.resolve(req, ctx);

        // LOCK refresh：若请求体为空且 If 头带 token，则刷新现有锁
        Document body = XmlUtils.parseOrEmpty(req.getInputStream());
        List<String> providedTokens = IfHeader.extractTokens(req.getHeader("If"));
        long timeoutSec = parseTimeoutHeader(req.getHeader("Timeout"));

        if (body == null) {
            if (!rp.exists()) {
                res.sendError(HttpServletResponse.SC_PRECONDITION_FAILED);
                return;
            }
            WebDavLock existing = lockManager.get(rp.resolved().getId());
            if (existing == null || providedTokens.isEmpty() || !providedTokens.contains(existing.token())) {
                res.sendError(HttpServletResponse.SC_PRECONDITION_FAILED);
                return;
            }
            WebDavLock refreshed = lockManager.refresh(existing.fileId(), existing.token(), timeoutSec);
            writeLockResponse(res, refreshed, existing.token(), HttpServletResponse.SC_OK);
            return;
        }

        // 新建锁：解析 lockinfo
        int depth = WebDavUtils.parseDepth(req.getHeader("Depth"), Integer.MAX_VALUE);
        String owner = extractLockOwner(body);

        // 若目标不存在，先创建空文件（锁用于保留名字，RFC 4918 §9.10.4：LOCK NULL resource）
        FileInfo target = rp.resolved();
        boolean createdEmpty = false;
        if (target == null) {
            FileInfo parent = rp.parent();
            if (parent == null && rp.segments().size() > 1) {
                res.sendError(HttpServletResponse.SC_CONFLICT, "parent missing");
                return;
            }
            target = fileService.putFile(
                    ctx.workspaceId(),
                    parent != null ? parent.getId() : null,
                    rp.lastSegment(),
                    InputStream.nullInputStream(), 0L, ctx.userId()
            );
            createdEmpty = true;
        }

        // 校验是否已被其他锁占用
        WebDavLock existing = lockManager.get(target.getId());
        if (existing != null) {
            res.sendError(HttpStatus.LOCKED.value());
            return;
        }
        WebDavLock blocker = lockManager.checkWriteAllowed(target, null, providedTokens);
        if (blocker != null) {
            res.sendError(HttpStatus.LOCKED.value());
            return;
        }

        WebDavLock lock = lockManager.acquire(target.getId(), owner, depth, timeoutSec, ctx.userId());
        if (lock == null) {
            res.sendError(HttpStatus.LOCKED.value());
            return;
        }
        writeLockResponse(res, lock, null,
                createdEmpty ? HttpServletResponse.SC_CREATED : HttpServletResponse.SC_OK);
    }

    private void handleUnlock(HttpServletRequest req, HttpServletResponse res) throws IOException {
        WebDavContext ctx = WebDavContextHolder.require();
        ResolvedPath rp = pathResolver.resolve(req, ctx);
        if (!rp.exists()) {
            res.sendError(HttpServletResponse.SC_NOT_FOUND);
            return;
        }
        String token = IfHeader.parseLockToken(req.getHeader("Lock-Token"));
        if (token == null) {
            res.sendError(HttpServletResponse.SC_BAD_REQUEST, "missing Lock-Token");
            return;
        }
        boolean ok = lockManager.release(rp.resolved().getId(), token);
        res.setStatus(ok ? HttpServletResponse.SC_NO_CONTENT : HttpServletResponse.SC_CONFLICT);
    }

    // ==================== helpers ====================

    private List<SysWorkspace> listWorkspacesOfUser(String userId) {
        QueryWrapper q = QueryWrapper.create()
                .select(SYS_WORKSPACE.ALL_COLUMNS)
                .from(SYS_WORKSPACE)
                .innerJoin(SYS_WORKSPACE_MEMBER)
                .on(SYS_WORKSPACE_MEMBER.WORKSPACE_ID.eq(SYS_WORKSPACE.ID))
                .where(SYS_WORKSPACE_MEMBER.USER_ID.eq(userId));
        return workspaceMapper.selectListByQuery(q);
    }

    private SysWorkspace findWorkspace(String id) {
        return workspaceMapper.selectOneById(id);
    }

    private long parseContentLength(HttpServletRequest req) {
        String v = req.getHeader("Content-Length");
        if (v == null) return -1;
        try {
            return Long.parseLong(v);
        } catch (NumberFormatException e) {
            return -1;
        }
    }

    private long parseTimeoutHeader(String header) {
        if (header == null) return 600L;
        for (String part : header.split(",")) {
            String p = part.trim();
            if (p.equalsIgnoreCase("Infinite")) return 3600L;
            if (p.toLowerCase(Locale.ROOT).startsWith("second-")) {
                try {
                    return Long.parseLong(p.substring(7).trim());
                } catch (NumberFormatException ignored) {
                }
            }
        }
        return 600L;
    }

    private String extractLockOwner(Document body) {
        if (body == null || body.getDocumentElement() == null) return null;
        Element lockinfo = body.getDocumentElement();
        Element owner = XmlUtils.findDavChild(lockinfo, "owner");
        if (owner == null) return null;
        return owner.getTextContent();
    }

    private void writeLockResponse(HttpServletResponse res, WebDavLock lock, String existingToken, int status)
            throws IOException {
        Document d = MultistatusRenderer.lockResponse(lock);
        res.setStatus(status);
        res.setContentType("application/xml;charset=UTF-8");
        res.setHeader("Lock-Token", "<" + lock.token() + ">");
        try (Writer w = new OutputStreamWriter(res.getOutputStream(), StandardCharsets.UTF_8)) {
            XmlUtils.write(d, w);
        }
    }

    private void writeXml(HttpServletResponse res, int status, Document doc) throws IOException {
        res.setStatus(status);
        res.setContentType("application/xml;charset=UTF-8");
        try (Writer w = new OutputStreamWriter(res.getOutputStream(), StandardCharsets.UTF_8)) {
            XmlUtils.write(doc, w);
        }
    }
}
