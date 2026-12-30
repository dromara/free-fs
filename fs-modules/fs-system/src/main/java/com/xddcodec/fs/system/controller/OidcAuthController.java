package com.xddcodec.fs.system.controller;

import com.xddcodec.fs.framework.common.domain.Result;
import com.xddcodec.fs.system.service.OidcAuthService;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.HttpHeaders;
import org.springframework.http.ResponseCookie;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

import java.io.IOException;
import java.net.URLEncoder;
import java.nio.charset.StandardCharsets;
import java.time.Duration;

/**
 * OpenID Connect (OIDC) 单点登录控制器
 */
@Slf4j
@RestController
@RequestMapping("/apis/auth/oidc")
@RequiredArgsConstructor
@Tag(name = "OIDC 单点登录")
public class OidcAuthController {

    private final OidcAuthService oidcAuthService;

    @Value("${security.auth-cookie.secure:false}")
    private boolean authCookieSecure;

    @Value("${sa-token.timeout:86400}")
    private long tokenTimeout;

    @Operation(summary = "获取 OIDC 公开配置（是否启用与按钮文案）")
    @GetMapping("/config")
    public Result<OidcAuthService.PublicOidcConfig> getConfig() {
        return Result.ok(oidcAuthService.getPublicConfig());
    }

    @Operation(summary = "发起 OIDC 授权登录重定向")
    @GetMapping("/authorize")
    public void authorize(
            @RequestParam(required = false, defaultValue = "/") String redirect,
            HttpServletRequest request,
            HttpServletResponse response) throws IOException {
        try {
            String authorizeUrl = oidcAuthService.buildAuthorizeUrl(redirect, request);
            response.sendRedirect(authorizeUrl);
        } catch (Exception e) {
            log.warn("发起 OIDC 授权失败: {}", e.getMessage());
            String err = URLEncoder.encode(
                    e.getMessage() != null ? e.getMessage() : "OIDC 登录初始化失败",
                    StandardCharsets.UTF_8
            );
            response.sendRedirect("/login?oidc_error=" + err);
        }
    }

    @Operation(summary = "处理 OIDC 授权回调并签发会话")
    @GetMapping("/callback")
    public void callback(
            @RequestParam(required = false) String code,
            @RequestParam(required = false) String state,
            @RequestParam(required = false) String error,
            @RequestParam(name = "error_description", required = false) String errorDescription,
            HttpServletRequest request,
            HttpServletResponse response) throws IOException {
        if (error != null && !error.isBlank()) {
            String msg = (errorDescription != null && !errorDescription.isBlank()) ? errorDescription : error;
            response.sendRedirect("/login?oidc_error=" + URLEncoder.encode(msg, StandardCharsets.UTF_8));
            return;
        }
        try {
            OidcAuthService.OidcCallbackResult result = oidcAuthService.handleCallback(code, state, request);
            // 跨站 OIDC 回调需使用 SameSite=Lax，确保重定向回前端后携带登录 Cookie
            ResponseCookie cookie = ResponseCookie.from("Authorization", result.accessToken())
                    .httpOnly(true)
                    .secure(authCookieSecure)
                    .sameSite("Lax")
                    .path("/")
                    .maxAge(Duration.ofSeconds(tokenTimeout))
                    .build();
            response.addHeader(HttpHeaders.SET_COOKIE, cookie.toString());

            String redirectParam = URLEncoder.encode(result.redirectPath(), StandardCharsets.UTF_8);
            response.sendRedirect("/login?oidc=success&redirect=" + redirectParam);
        } catch (Exception e) {
            log.warn("OIDC 回调处理失败: {}", e.getMessage());
            String err = URLEncoder.encode(
                    e.getMessage() != null ? e.getMessage() : "OIDC 登录失败",
                    StandardCharsets.UTF_8
            );
            response.sendRedirect("/login?oidc_error=" + err);
        }
    }
}
