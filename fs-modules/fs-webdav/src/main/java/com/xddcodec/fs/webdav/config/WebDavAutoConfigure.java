package com.xddcodec.fs.webdav.config;

import cn.dev33.satoken.exception.FirewallCheckException;
import cn.dev33.satoken.strategy.SaFirewallStrategy;
import com.xddcodec.fs.file.mapper.FileInfoMapper;
import com.xddcodec.fs.system.auth.PasswordHashService;
import com.xddcodec.fs.system.mapper.SysUserMapper;
import com.xddcodec.fs.system.mapper.SysWorkspaceMapper;
import com.xddcodec.fs.system.mapper.SysWorkspaceMemberMapper;
import com.xddcodec.fs.webdav.auth.WebDavBasicAuthFilter;
import com.xddcodec.fs.webdav.lock.WebDavLockManager;
import com.xddcodec.fs.webdav.path.PathResolver;
import com.xddcodec.fs.webdav.service.WebDavFileService;
import com.xddcodec.fs.webdav.servlet.FsWebDavServlet;
import com.xddcodec.fs.webdav.util.WebDavUtils;
import jakarta.annotation.PostConstruct;
import jakarta.servlet.Filter;
import jakarta.servlet.Servlet;
import org.springframework.boot.web.servlet.FilterRegistrationBean;
import org.springframework.boot.web.servlet.ServletRegistrationBean;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.core.Ordered;

import java.util.Locale;
import java.util.Set;

/**
 * WebDAV 自动装配：注册 servlet + Basic 认证过滤器。
 */
@Configuration
public class WebDavAutoConfigure {

    private static final Set<String> ALLOWED_HTTP_METHODS = Set.of(
            "GET", "POST", "PUT", "DELETE", "PATCH", "HEAD", "OPTIONS",
            "PROPFIND", "PROPPATCH", "MKCOL", "COPY", "MOVE", "LOCK", "UNLOCK"
    );

    /**
     * Sa-Token 1.45 防火墙默认仅放行标准 HTTP Method，会拦截 WebDAV 的 PROPFIND/MKCOL/COPY/MOVE/LOCK/UNLOCK。
     * 此处仅替换 HTTP Method 检查钩子以放行 RFC 4918 WebDAV 方法，保留其余所有防火墙安全策略。
     */
    @PostConstruct
    public void allowWebDavHttpMethods() {
        SaFirewallStrategy.instance.checkHooks.removeIf(
                hook -> "SaFirewallCheckHookForHttpMethod".equals(hook.getClass().getSimpleName())
        );
        SaFirewallStrategy.instance.registerHook((req, res, extArg) -> {
            String method = req.getMethod();
            if (method == null || !ALLOWED_HTTP_METHODS.contains(method.toUpperCase(Locale.ROOT))) {
                throw new FirewallCheckException("非法请求 Method：" + method);
            }
        });
    }

    @Bean
    public FsWebDavServlet fsWebDavServlet(PathResolver pathResolver,
                                           WebDavFileService fileService,
                                           WebDavLockManager lockManager,
                                           SysWorkspaceMapper workspaceMapper) {
        return new FsWebDavServlet(pathResolver, fileService, lockManager, workspaceMapper);
    }

    @Bean
    public ServletRegistrationBean<Servlet> fsWebDavServletRegistration(FsWebDavServlet servlet) {
        ServletRegistrationBean<Servlet> reg = new ServletRegistrationBean<>(
                servlet, WebDavUtils.DAV_PREFIX, WebDavUtils.DAV_PREFIX + "/*");
        reg.setName("fsWebDavServlet");
        reg.setLoadOnStartup(1);
        return reg;
    }

    @Bean
    public WebDavBasicAuthFilter webDavBasicAuthFilter(SysUserMapper userMapper,
                                                       SysWorkspaceMapper workspaceMapper,
                                                       SysWorkspaceMemberMapper memberMapper,
                                                       PasswordHashService passwordHashService) {
        return new WebDavBasicAuthFilter(userMapper, workspaceMapper, memberMapper, passwordHashService);
    }

    @Bean
    public FilterRegistrationBean<Filter> webDavAuthFilterRegistration(WebDavBasicAuthFilter filter) {
        FilterRegistrationBean<Filter> reg = new FilterRegistrationBean<>(filter);
        reg.addUrlPatterns(WebDavUtils.DAV_PREFIX, WebDavUtils.DAV_PREFIX + "/*");
        reg.setName("webDavBasicAuthFilter");
        // 早于 Spring Security / Sa-Token 拦截器（Sa-Token 已排除 /dav/**，此处只是为了稳健）
        reg.setOrder(Ordered.HIGHEST_PRECEDENCE + 10);
        return reg;
    }
}
