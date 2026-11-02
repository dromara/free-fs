package com.xddcodec.fs.interceptor;

import com.xddcodec.fs.framework.common.constant.RedisKey;
import com.xddcodec.fs.framework.common.context.WorkspaceContext;
import com.xddcodec.fs.framework.redis.repository.RedisRepository;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.stereotype.Component;
import org.springframework.web.servlet.HandlerInterceptor;

/**
 * 压缩包内文件预览 token 签发接口的鉴权拦截器。
 */
@Slf4j
@Component
@RequiredArgsConstructor
public class ArchivePreviewTokenInterceptor implements HandlerInterceptor {

    private final RedisRepository redisRepository;
    private final WorkspaceInterceptor workspaceInterceptor;

    @Override
    public boolean preHandle(HttpServletRequest request, HttpServletResponse response, Object handler) throws Exception {
        String previewToken = request.getParameter("previewToken");
        if (previewToken == null || previewToken.isBlank()) {
            return workspaceInterceptor.preHandle(request, response, handler);
        }

        String archiveFileId = extractArchiveFileId(request.getRequestURI());
        Object cached = redisRepository.get(RedisKey.getPreviewTokenKey(previewToken));
        Object workspaceId = redisRepository.get(RedisKey.getPreviewWorkspaceKey(previewToken));

        if (archiveFileId != null
                && cached != null
                && archiveFileId.equals(String.valueOf(cached))
                && workspaceId != null
                && !String.valueOf(workspaceId).isBlank()) {
            WorkspaceContext.setWorkspaceId(String.valueOf(workspaceId));
            return true;
        }

        response.setStatus(HttpServletResponse.SC_UNAUTHORIZED);
        response.setContentType("application/json;charset=UTF-8");
        response.getWriter().write("{\"code\":401,\"msg\":\"预览链接已失效\"}");
        return false;
    }

    @Override
    public void afterCompletion(HttpServletRequest request, HttpServletResponse response, Object handler, Exception ex) {
        WorkspaceContext.clear();
    }

    private String extractArchiveFileId(String uri) {
        if (uri == null || uri.isBlank()) {
            return null;
        }
        String normalized = uri.endsWith("/") ? uri.substring(0, uri.length() - 1) : uri;
        int idx = normalized.lastIndexOf('/');
        return idx >= 0 ? normalized.substring(idx + 1) : null;
    }
}
