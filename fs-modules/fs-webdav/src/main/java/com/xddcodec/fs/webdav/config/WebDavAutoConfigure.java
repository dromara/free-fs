package com.xddcodec.fs.webdav.config;

import com.xddcodec.fs.file.mapper.FileInfoMapper;
import com.xddcodec.fs.system.mapper.SysUserMapper;
import com.xddcodec.fs.system.mapper.SysWorkspaceMapper;
import com.xddcodec.fs.system.mapper.SysWorkspaceMemberMapper;
import com.xddcodec.fs.webdav.auth.WebDavBasicAuthFilter;
import com.xddcodec.fs.webdav.lock.WebDavLockManager;
import com.xddcodec.fs.webdav.path.PathResolver;
import com.xddcodec.fs.webdav.service.WebDavFileService;
import com.xddcodec.fs.webdav.servlet.FsWebDavServlet;
import com.xddcodec.fs.webdav.util.WebDavUtils;
import jakarta.servlet.Filter;
import jakarta.servlet.Servlet;
import org.springframework.boot.web.servlet.FilterRegistrationBean;
import org.springframework.boot.web.servlet.ServletRegistrationBean;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.core.Ordered;

/**
 * WebDAV 自动装配：注册 servlet + Basic 认证过滤器。
 */
@Configuration
public class WebDavAutoConfigure {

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
                                                       SysWorkspaceMemberMapper memberMapper) {
        return new WebDavBasicAuthFilter(userMapper, workspaceMapper, memberMapper);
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
