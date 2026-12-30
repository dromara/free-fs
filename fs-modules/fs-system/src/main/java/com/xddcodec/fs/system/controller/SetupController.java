package com.xddcodec.fs.system.controller;

import cn.dev33.satoken.stp.StpUtil;
import com.mybatisflex.core.query.QueryWrapper;
import com.mybatisflex.core.update.UpdateChain;
import com.xddcodec.fs.framework.common.domain.Result;
import com.xddcodec.fs.framework.common.exception.BusinessException;
import com.xddcodec.fs.framework.common.quota.StorageUsageProvider;
import com.xddcodec.fs.system.auth.PasswordHashService;
import com.xddcodec.fs.system.domain.SysUser;
import com.xddcodec.fs.system.domain.SysWorkspace;
import com.xddcodec.fs.system.domain.dto.CreateWorkspaceCmd;
import com.xddcodec.fs.system.domain.vo.WorkspaceVO;
import com.xddcodec.fs.system.mapper.SysUserMapper;
import com.xddcodec.fs.system.service.SysUserTransferSettingService;
import com.xddcodec.fs.system.service.SysWorkspaceService;
import com.xddcodec.fs.system.service.SystemConfigService;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.servlet.http.HttpServletResponse;
import jakarta.validation.Valid;
import jakarta.validation.constraints.Email;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;
import lombok.Data;
import lombok.RequiredArgsConstructor;
import org.springframework.beans.factory.ObjectProvider;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.HttpHeaders;
import org.springframework.http.ResponseCookie;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.util.StringUtils;
import org.springframework.validation.annotation.Validated;
import org.springframework.web.bind.annotation.*;

import java.time.Duration;
import java.util.Locale;

import static com.xddcodec.fs.system.domain.table.SysWorkspaceTableDef.SYS_WORKSPACE;

/**
 * 首次部署引导初始化接口（仅当系统尚无任何用户时开放，初始化完成后永久锁定）
 */
@Validated
@RestController
@RequestMapping("/apis/setup")
@RequiredArgsConstructor
@Tag(name = "首次部署初始化向导")
public class SetupController {

    private final SysUserMapper userMapper;
    private final PasswordHashService passwordHashService;
    private final SysUserTransferSettingService userTransferSettingService;
    private final SysWorkspaceService workspaceService;
    private final SystemConfigService systemConfigService;
    private final ObjectProvider<StorageUsageProvider> storageUsageProvider;

    @Value("${security.auth-cookie.secure:false}")
    private boolean authCookieSecure;

    @Value("${security.auth-cookie.same-site:Strict}")
    private String authCookieSameSite;

    @Value("${sa-token.timeout:86400}")
    private long tokenTimeout;

    @Data
    public static class SetupStatusVO {
        private boolean initialized;
        private boolean allowRegister;
        private long localDiskTotalBytes;
        private long localDiskUsableBytes;
    }

    @Data
    public static class CompleteSetupCmd {
        @NotBlank(message = "管理员用户名不能为空")
        @Size(min = 3, max = 32, message = "用户名长度需为 3-32 位")
        @Pattern(regexp = "^[a-zA-Z0-9._-]+$", message = "用户名仅支持字母、数字、点、下划线和连字符")
        private String username;

        @NotBlank(message = "管理员邮箱不能为空")
        @Email(message = "邮箱格式不正确")
        private String email;

        private String nickname;

        @NotBlank(message = "管理员密码不能为空")
        @Size(min = 6, max = 64, message = "密码长度需为 6-64 位")
        private String password;

        @NotBlank(message = "首个工作空间名称不能为空")
        @Size(max = 65, message = "工作空间名称不能超过 65 个字符")
        private String workspaceName;

        @NotBlank(message = "工作空间 Slug 不能为空")
        @Pattern(regexp = "^[a-z0-9][a-z0-9-]{1,48}[a-z0-9]$", message = "Slug 需为 3-50 位小写字母、数字或连字符")
        private String workspaceSlug;

        /** 首个工作空间配额（字节），null 或 <= 0 表示不限制 */
        private Long workspaceQuota;

        /** 是否开放外部公开注册 */
        private Boolean allowRegister = true;

        /** 新建工作空间默认配额（字节），null 或 <= 0 表示不限制 */
        private Long defaultWorkspaceQuota;
    }

    @Data
    public static class CompleteSetupResultVO {
        private String userId;
        private String username;
        private String workspaceId;
        private String workspaceSlug;
    }

    @Operation(summary = "查询系统初始化状态与公开注册开关")
    @GetMapping("/status")
    public Result<SetupStatusVO> status() {
        long userCount = userMapper.selectCountByQuery(QueryWrapper.create());
        SetupStatusVO vo = new SetupStatusVO();
        vo.setInitialized(userCount > 0);
        vo.setAllowRegister(systemConfigService.isAllowRegister());

        StorageUsageProvider provider = storageUsageProvider.getIfAvailable();
        if (!vo.isInitialized() && provider != null) {
            vo.setLocalDiskTotalBytes(provider.getLocalDiskTotalBytes());
            vo.setLocalDiskUsableBytes(provider.getLocalDiskUsableBytes());
        } else {
            vo.setLocalDiskTotalBytes(-1L);
            vo.setLocalDiskUsableBytes(-1L);
        }
        return Result.ok(vo);
    }

    @Operation(summary = "执行首次部署初始化（创建超管 + 首个工作空间 + 系统策略并自动登录）")
    @PostMapping("/complete")
    @Transactional(rollbackFor = Exception.class)
    public Result<CompleteSetupResultVO> complete(
            @Valid @RequestBody CompleteSetupCmd cmd,
            HttpServletResponse response) {
        long userCount = userMapper.selectCountByQuery(QueryWrapper.create());
        if (userCount > 0) {
            throw new BusinessException(403, "系统已完成初始化，禁止重复执行");
        }

        // 1. 创建系统超级管理员账号
        SysUser admin = new SysUser();
        admin.setUsername(cmd.getUsername().trim());
        admin.setEmail(cmd.getEmail().trim().toLowerCase(Locale.ROOT));
        admin.setNickname(StringUtils.hasText(cmd.getNickname()) ? cmd.getNickname().trim() : cmd.getUsername().trim());
        admin.setPassword(passwordHashService.encode(cmd.getPassword()));
        admin.setStatus(0);
        admin.setIsSuperAdmin(true);
        userMapper.insert(admin);

        userTransferSettingService.initUserTransferSetting(admin.getId());

        // 2. 写入系统全局配置
        systemConfigService.setAllowRegister(Boolean.TRUE.equals(cmd.getAllowRegister()));
        systemConfigService.setDefaultWorkspaceQuota(cmd.getDefaultWorkspaceQuota());

        // 3. 登录超管并创建首个工作空间
        StpUtil.login(admin.getId());
        String token = StpUtil.getTokenValue();

        CreateWorkspaceCmd wsCmd = new CreateWorkspaceCmd();
        wsCmd.setName(cmd.getWorkspaceName().trim());
        wsCmd.setSlug(cmd.getWorkspaceSlug().trim().toLowerCase(Locale.ROOT));
        WorkspaceVO ws = workspaceService.createWorkspace(wsCmd);

        // 如显式设置了首个空间配额，覆盖默认配额
        Long normalizedWsQuota = (cmd.getWorkspaceQuota() == null || cmd.getWorkspaceQuota() <= 0)
                ? null
                : cmd.getWorkspaceQuota();
        UpdateChain.of(SysWorkspace.class)
                .set(SYS_WORKSPACE.STORAGE_QUOTA, normalizedWsQuota)
                .where(SYS_WORKSPACE.ID.eq(ws.getId()))
                .update();

        // 4. 下发 HttpOnly 会话 Cookie，实现免二次登录直达工作台
        ResponseCookie cookie = ResponseCookie.from("Authorization", token)
                .httpOnly(true)
                .secure(authCookieSecure)
                .sameSite(authCookieSameSite)
                .path("/")
                .maxAge(Duration.ofSeconds(tokenTimeout))
                .build();
        response.addHeader(HttpHeaders.SET_COOKIE, cookie.toString());

        CompleteSetupResultVO result = new CompleteSetupResultVO();
        result.setUserId(admin.getId());
        result.setUsername(admin.getUsername());
        result.setWorkspaceId(ws.getId());
        result.setWorkspaceSlug(ws.getSlug());
        return Result.ok(result);
    }
}
