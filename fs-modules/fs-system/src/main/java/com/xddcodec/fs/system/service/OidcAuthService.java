package com.xddcodec.fs.system.service;

import cn.dev33.satoken.stp.StpUtil;
import cn.hutool.core.util.IdUtil;
import cn.hutool.json.JSONObject;
import cn.hutool.json.JSONUtil;
import com.xddcodec.fs.framework.common.exception.BusinessException;
import com.xddcodec.fs.framework.redis.repository.RedisRepository;
import com.xddcodec.fs.system.auth.PasswordHashService;
import com.xddcodec.fs.system.config.OidcProperties;
import com.xddcodec.fs.system.domain.SysUser;
import jakarta.servlet.http.HttpServletRequest;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.util.StringUtils;

import java.net.URI;
import java.net.URLEncoder;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.security.SecureRandom;
import java.time.Duration;
import java.time.LocalDateTime;
import java.util.*;

/**
 * 标准 OpenID Connect (Authorization Code + PKCE + Discovery) 认证服务
 */
@Slf4j
@Service
@RequiredArgsConstructor
public class OidcAuthService {

    private static final String STATE_KEY_PREFIX = "fs:oidc:state:";
    private static final long STATE_TTL_SECONDS = 300L;
    private static final long DISCOVERY_TTL_MS = 10 * 60 * 1000L;

    private final OidcProperties properties;
    private final RedisRepository redisRepository;
    private final SysUserService sysUserService;
    private final PasswordHashService passwordHashService;
    private final SysUserTransferSettingService userTransferSettingService;

    private final HttpClient httpClient = HttpClient.newBuilder()
            .connectTimeout(Duration.ofSeconds(10))
            .followRedirects(HttpClient.Redirect.NORMAL)
            .build();

    private volatile DiscoveryDoc cachedDiscovery;
    private volatile long discoveryLoadedAt;

    public record PublicOidcConfig(boolean enabled, String displayName) {}

    public record OidcCallbackResult(String accessToken, String redirectPath) {}

    private record DiscoveryDoc(
            String authorizationEndpoint,
            String tokenEndpoint,
            String userinfoEndpoint
    ) {}

    public PublicOidcConfig getPublicConfig() {
        boolean ready = properties.isEnabled()
                && StringUtils.hasText(properties.getIssuerUri())
                && StringUtils.hasText(properties.getClientId());
        String label = StringUtils.hasText(properties.getDisplayName())
                ? properties.getDisplayName().trim()
                : "OIDC 单点登录";
        return new PublicOidcConfig(ready, label);
    }

    public String buildAuthorizeUrl(String rawRedirect, HttpServletRequest request) {
        ensureConfigured();
        DiscoveryDoc discovery = loadDiscovery();
        String redirectUri = resolveRedirectUri(request);
        String safeRedirect = sanitizeRedirect(rawRedirect);

        String state = randomUrlSafe(24);
        String codeVerifier = randomUrlSafe(48);
        String codeChallenge = sha256Base64Url(codeVerifier);

        JSONObject statePayload = new JSONObject();
        statePayload.set("codeVerifier", codeVerifier);
        statePayload.set("redirect", safeRedirect);
        statePayload.set("redirectUri", redirectUri);
        redisRepository.setExpire(STATE_KEY_PREFIX + state, statePayload.toString(), STATE_TTL_SECONDS);

        String scope = StringUtils.hasText(properties.getScopes())
                ? properties.getScopes().trim()
                : "openid profile email";

        StringBuilder sb = new StringBuilder(discovery.authorizationEndpoint());
        sb.append(discovery.authorizationEndpoint().contains("?") ? "&" : "?");
        sb.append("response_type=code");
        sb.append("&client_id=").append(urlEncode(properties.getClientId().trim()));
        sb.append("&redirect_uri=").append(urlEncode(redirectUri));
        sb.append("&scope=").append(urlEncode(scope));
        sb.append("&state=").append(urlEncode(state));
        sb.append("&code_challenge=").append(urlEncode(codeChallenge));
        sb.append("&code_challenge_method=S256");
        return sb.toString();
    }

    @Transactional(rollbackFor = Exception.class)
    public OidcCallbackResult handleCallback(String code, String state, HttpServletRequest request) {
        ensureConfigured();
        if (!StringUtils.hasText(code) || !StringUtils.hasText(state)) {
            throw new BusinessException("OIDC 回调参数不完整");
        }

        String stateKey = STATE_KEY_PREFIX + state;
        Object rawState = redisRepository.get(stateKey);
        if (rawState == null) {
            throw new BusinessException("OIDC 登录状态已过期或无效，请重新发起登录");
        }
        // 单次消费，防止重放攻击
        redisRepository.del(stateKey);

        JSONObject statePayload = JSONUtil.parseObj(String.valueOf(rawState));
        String codeVerifier = statePayload.getStr("codeVerifier");
        String redirectPath = sanitizeRedirect(statePayload.getStr("redirect"));
        String redirectUri = StringUtils.hasText(statePayload.getStr("redirectUri"))
                ? statePayload.getStr("redirectUri")
                : resolveRedirectUri(request);

        DiscoveryDoc discovery = loadDiscovery();
        JSONObject tokenResp = exchangeCodeForToken(discovery.tokenEndpoint(), code, codeVerifier, redirectUri);
        String accessToken = tokenResp.getStr("access_token");
        String idToken = tokenResp.getStr("id_token");

        JSONObject claims = resolveUserClaims(discovery.userinfoEndpoint(), accessToken, idToken);
        SysUser user = findOrProvisionUser(claims);

        if (Integer.valueOf(1).equals(user.getStatus())) {
            throw new BusinessException("该账号已被禁用，请联系管理员");
        }

        user.setLastLoginAt(LocalDateTime.now());
        sysUserService.updateById(user);

        StpUtil.login(user.getId());
        String saToken = StpUtil.getTokenValue();
        return new OidcCallbackResult(saToken, redirectPath);
    }

    private SysUser findOrProvisionUser(JSONObject claims) {
        String sub = trimToNull(claims.getStr("sub"));
        String email = trimToNull(claims.getStr("email"));
        if (email != null) {
            email = email.toLowerCase(Locale.ROOT);
        }
        String preferredUsername = trimToNull(claims.getStr("preferred_username"));
        String nickname = trimToNull(claims.getStr("name"));
        String avatar = trimToNull(claims.getStr("picture"));

        SysUser user = null;
        if (email != null) {
            user = sysUserService.getByMail(email);
        }
        if (user == null && preferredUsername != null) {
            user = sysUserService.getByUsername(preferredUsername);
        }
        if (user != null) {
            return user;
        }

        if (!properties.isAutoRegister()) {
            throw new BusinessException("当前 OIDC 账号未在系统中注册，请联系管理员开通");
        }

        String baseUsername = sanitizeUsername(
                preferredUsername != null ? preferredUsername
                        : (email != null ? email.substring(0, email.indexOf('@')) : ("oidc_" + (sub != null ? sub : IdUtil.fastSimpleUUID())))
        );
        String uniqueUsername = ensureUniqueUsername(baseUsername);
        String resolvedEmail = email != null ? email : (uniqueUsername + "@oidc.local");
        String resolvedNickname = nickname != null ? nickname : uniqueUsername;

        SysUser created = new SysUser();
        created.setUsername(uniqueUsername);
        created.setPassword(passwordHashService.encode(IdUtil.fastSimpleUUID() + IdUtil.fastSimpleUUID()));
        created.setEmail(resolvedEmail);
        created.setNickname(resolvedNickname);
        created.setAvatar(avatar);
        created.setStatus(0);
        sysUserService.save(created);

        userTransferSettingService.initUserTransferSetting(created.getId());
        log.info("OIDC 自动创建用户成功: username={}, email={}", uniqueUsername, resolvedEmail);
        return created;
    }

    private JSONObject exchangeCodeForToken(String tokenEndpoint, String code, String codeVerifier, String redirectUri) {
        Map<String, String> form = new LinkedHashMap<>();
        form.put("grant_type", "authorization_code");
        form.put("code", code);
        form.put("redirect_uri", redirectUri);
        form.put("client_id", properties.getClientId().trim());
        if (StringUtils.hasText(properties.getClientSecret())) {
            form.put("client_secret", properties.getClientSecret().trim());
        }
        if (StringUtils.hasText(codeVerifier)) {
            form.put("code_verifier", codeVerifier);
        }

        String body = form.entrySet().stream()
                .map(e -> urlEncode(e.getKey()) + "=" + urlEncode(e.getValue()))
                .reduce((a, b) -> a + "&" + b)
                .orElse("");

        try {
            HttpRequest req = HttpRequest.newBuilder()
                    .uri(URI.create(tokenEndpoint))
                    .timeout(Duration.ofSeconds(15))
                    .header("Content-Type", "application/x-www-form-urlencoded")
                    .header("Accept", "application/json")
                    .POST(HttpRequest.BodyPublishers.ofString(body))
                    .build();
            HttpResponse<String> resp = httpClient.send(req, HttpResponse.BodyHandlers.ofString());
            if (resp.statusCode() < 200 || resp.statusCode() >= 300) {
                log.error("OIDC token 交换失败: status={}, body={}", resp.statusCode(), resp.body());
                throw new BusinessException("OIDC 授权码换取令牌失败");
            }
            return JSONUtil.parseObj(resp.body());
        } catch (BusinessException e) {
            throw e;
        } catch (Exception e) {
            log.error("OIDC token 请求异常", e);
            throw new BusinessException("无法连接到 OIDC 认证服务器");
        }
    }

    private JSONObject resolveUserClaims(String userinfoEndpoint, String accessToken, String idToken) {
        JSONObject merged = new JSONObject();

        // 1. 先解析 id_token payload 作为兜底声明
        if (StringUtils.hasText(idToken)) {
            String[] parts = idToken.split("\\.");
            if (parts.length >= 2) {
                try {
                    byte[] decoded = Base64.getUrlDecoder().decode(parts[1]);
                    merged.putAll(JSONUtil.parseObj(new String(decoded, StandardCharsets.UTF_8)));
                } catch (Exception e) {
                    log.debug("解析 OIDC id_token payload 失败: {}", e.getMessage());
                }
            }
        }

        // 2. 优先从标准 userinfo_endpoint 获取最新身份信息
        if (StringUtils.hasText(userinfoEndpoint) && StringUtils.hasText(accessToken)) {
            try {
                HttpRequest req = HttpRequest.newBuilder()
                        .uri(URI.create(userinfoEndpoint))
                        .timeout(Duration.ofSeconds(15))
                        .header("Authorization", "Bearer " + accessToken)
                        .header("Accept", "application/json")
                        .GET()
                        .build();
                HttpResponse<String> resp = httpClient.send(req, HttpResponse.BodyHandlers.ofString());
                if (resp.statusCode() >= 200 && resp.statusCode() < 300 && StringUtils.hasText(resp.body())) {
                    merged.putAll(JSONUtil.parseObj(resp.body()));
                }
            } catch (Exception e) {
                log.warn("请求 OIDC userinfo 端点失败，回退至 id_token 声明: {}", e.getMessage());
            }
        }

        if (merged.isEmpty()) {
            throw new BusinessException("未能从 OIDC 身份源获取到有效用户信息");
        }
        return merged;
    }

    private DiscoveryDoc loadDiscovery() {
        long now = System.currentTimeMillis();
        if (cachedDiscovery != null && (now - discoveryLoadedAt) < DISCOVERY_TTL_MS) {
            return cachedDiscovery;
        }
        String issuer = properties.getIssuerUri().trim();
        while (issuer.endsWith("/")) {
            issuer = issuer.substring(0, issuer.length() - 1);
        }
        String discoveryUrl = issuer + "/.well-known/openid-configuration";
        try {
            HttpRequest req = HttpRequest.newBuilder()
                    .uri(URI.create(discoveryUrl))
                    .timeout(Duration.ofSeconds(10))
                    .header("Accept", "application/json")
                    .GET()
                    .build();
            HttpResponse<String> resp = httpClient.send(req, HttpResponse.BodyHandlers.ofString());
            if (resp.statusCode() < 200 || resp.statusCode() >= 300) {
                throw new BusinessException("OIDC Discovery 配置加载失败: HTTP " + resp.statusCode());
            }
            JSONObject doc = JSONUtil.parseObj(resp.body());
            String authEp = doc.getStr("authorization_endpoint");
            String tokenEp = doc.getStr("token_endpoint");
            String userinfoEp = doc.getStr("userinfo_endpoint");
            if (!StringUtils.hasText(authEp) || !StringUtils.hasText(tokenEp)) {
                throw new BusinessException("OIDC Discovery 文档缺少 authorization_endpoint 或 token_endpoint");
            }
            DiscoveryDoc loaded = new DiscoveryDoc(authEp, tokenEp, userinfoEp);
            this.cachedDiscovery = loaded;
            this.discoveryLoadedAt = now;
            return loaded;
        } catch (BusinessException e) {
            throw e;
        } catch (Exception e) {
            log.error("加载 OIDC Discovery 文档异常: url={}", discoveryUrl, e);
            throw new BusinessException("无法获取 OIDC 服务发现配置，请检查 issuer-uri");
        }
    }

    private void ensureConfigured() {
        if (!getPublicConfig().enabled()) {
            throw new BusinessException("当前系统未启用或未完成 OIDC 单点登录配置");
        }
    }

    private String resolveRedirectUri(HttpServletRequest request) {
        if (StringUtils.hasText(properties.getRedirectUri())) {
            return properties.getRedirectUri().trim();
        }
        String proto = firstHeader(request, "X-Forwarded-Proto");
        if (!StringUtils.hasText(proto)) {
            proto = request.getScheme();
        }
        String host = firstHeader(request, "X-Forwarded-Host");
        if (!StringUtils.hasText(host)) {
            host = request.getHeader("Host");
        }
        if (!StringUtils.hasText(host)) {
            host = request.getServerName() + ":" + request.getServerPort();
        }
        return proto + "://" + host + "/apis/auth/oidc/callback";
    }

    private String firstHeader(HttpServletRequest request, String name) {
        String val = request.getHeader(name);
        if (!StringUtils.hasText(val)) return null;
        int comma = val.indexOf(',');
        return (comma > 0 ? val.substring(0, comma) : val).trim();
    }

    private String sanitizeRedirect(String raw) {
        if (!StringUtils.hasText(raw)) return "/";
        String trimmed = raw.trim();
        if (!trimmed.startsWith("/") || trimmed.startsWith("//")) {
            return "/";
        }
        return trimmed;
    }

    private String sanitizeUsername(String raw) {
        String cleaned = raw.replaceAll("[^a-zA-Z0-9._-]", "_");
        if (cleaned.length() > 40) {
            cleaned = cleaned.substring(0, 40);
        }
        return cleaned.isBlank() ? "oidc_user" : cleaned;
    }

    private String ensureUniqueUsername(String base) {
        String candidate = base;
        int suffix = 1;
        while (sysUserService.getByUsername(candidate) != null) {
            candidate = base + "_" + suffix++;
        }
        return candidate;
    }

    private String trimToNull(String val) {
        if (!StringUtils.hasText(val)) return null;
        return val.trim();
    }

    private String randomUrlSafe(int byteLen) {
        byte[] bytes = new byte[byteLen];
        new SecureRandom().nextBytes(bytes);
        return Base64.getUrlEncoder().withoutPadding().encodeToString(bytes);
    }

    private String sha256Base64Url(String input) {
        try {
            MessageDigest md = MessageDigest.getInstance("SHA-256");
            byte[] digest = md.digest(input.getBytes(StandardCharsets.US_ASCII));
            return Base64.getUrlEncoder().withoutPadding().encodeToString(digest);
        } catch (Exception e) {
            throw new IllegalStateException("SHA-256 不可用", e);
        }
    }

    private String urlEncode(String val) {
        return URLEncoder.encode(val, StandardCharsets.UTF_8);
    }
}
