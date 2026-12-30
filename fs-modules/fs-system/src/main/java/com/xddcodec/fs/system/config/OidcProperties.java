package com.xddcodec.fs.system.config;

import lombok.Data;
import org.springframework.boot.context.properties.ConfigurationProperties;
import org.springframework.stereotype.Component;

/**
 * 标准 OpenID Connect (OIDC) 单点登录配置
 * 兼容 Authentik、Authelia、Keycloak、Casdoor、Logto、Okta、Azure AD、GitLab 等标准 OIDC 身份源
 */
@Data
@Component
@ConfigurationProperties(prefix = "fs.oidc")
public class OidcProperties {

    /**
     * 是否启用 OIDC 单点登录
     */
    private boolean enabled = false;

    /**
     * 登录页按钮展示名称
     */
    private String displayName = "OIDC 单点登录";

    /**
     * OIDC Issuer 地址（将自动拉取 {issuerUri}/.well-known/openid-configuration）
     */
    private String issuerUri;

    /**
     * OAuth2 / OIDC Client ID
     */
    private String clientId;

    /**
     * OAuth2 / OIDC Client Secret
     */
    private String clientSecret;

    /**
     * 回调地址（留空则自动根据当前请求来源拼接 {origin}/apis/auth/oidc/callback）
     */
    private String redirectUri;

    /**
     * 请求的 Scope，默认 openid profile email
     */
    private String scopes = "openid profile email";

    /**
     * 首次通过 OIDC 登录且系统中无匹配账号时，是否自动创建本地用户
     */
    private boolean autoRegister = true;
}
