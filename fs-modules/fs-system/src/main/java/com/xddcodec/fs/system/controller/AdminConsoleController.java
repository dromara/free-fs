package com.xddcodec.fs.system.controller;

import cn.dev33.satoken.stp.StpUtil;
import com.fasterxml.jackson.annotation.JsonFormat;
import com.mybatisflex.core.paginate.Page;
import com.mybatisflex.core.query.QueryWrapper;
import com.mybatisflex.core.update.UpdateChain;
import com.xddcodec.fs.framework.common.domain.Result;
import com.xddcodec.fs.framework.common.exception.BusinessException;
import com.xddcodec.fs.framework.common.quota.StorageUsageProvider;
import com.xddcodec.fs.framework.common.utils.DateUtils;
import com.xddcodec.fs.system.auth.SuperAdminService;
import com.xddcodec.fs.system.domain.SysUser;
import com.xddcodec.fs.system.domain.SysWorkspace;
import com.xddcodec.fs.system.domain.dto.UpdateMemberQuotaCmd;
import com.xddcodec.fs.system.mapper.SysUserMapper;
import com.xddcodec.fs.system.mapper.SysWorkspaceMapper;
import com.xddcodec.fs.system.mapper.SysWorkspaceMemberMapper;
import com.xddcodec.fs.system.service.OidcAuthService;
import com.xddcodec.fs.system.service.SystemConfigService;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import lombok.Data;
import lombok.RequiredArgsConstructor;
import org.springframework.beans.factory.ObjectProvider;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.util.StringUtils;
import org.springframework.web.bind.annotation.*;

import java.time.LocalDateTime;
import java.util.List;
import java.util.Map;

import static com.xddcodec.fs.system.domain.table.SysUserTableDef.SYS_USER;
import static com.xddcodec.fs.system.domain.table.SysWorkspaceMemberTableDef.SYS_WORKSPACE_MEMBER;
import static com.xddcodec.fs.system.domain.table.SysWorkspaceTableDef.SYS_WORKSPACE;

/**
 * 系统超级管理员控制台接口（全站概览、全局空间配额分配、全站用户启禁用）
 */
@RestController
@RequestMapping("/apis/admin")
@RequiredArgsConstructor
@Tag(name = "系统管理控制台（超管）")
public class AdminConsoleController {

    private final SuperAdminService superAdminService;
    private final SysUserMapper userMapper;
    private final SysWorkspaceMapper workspaceMapper;
    private final SysWorkspaceMemberMapper memberMapper;
    private final ObjectProvider<StorageUsageProvider> storageUsageProvider;
    private final OidcAuthService oidcAuthService;
    private final SystemConfigService systemConfigService;

    @Data
    public static class AdminOverviewVO {
        private long totalUsers;
        private long activeUsers;
        private long totalWorkspaces;
        private long globalUsedBytes;
        private long totalAllocatedQuotaBytes;
        private long unlimitedWorkspaceCount;
        private long localDiskTotalBytes;
        private long localDiskUsableBytes;
        private long defaultWorkspaceQuota;
        private long defaultMemberQuota;
        private boolean allowRegister;
        private boolean oidcEnabled;
        private String oidcDisplayName;
    }

    @Data
    public static class UpdateSystemSettingsCmd {
        private Boolean allowRegister;
        private Long defaultWorkspaceQuota;
        private Long defaultMemberQuota;
    }

    @Data
    public static class AdminWorkspaceVO {
        private String id;
        private String name;
        private String slug;
        private String description;
        private String ownerId;
        private String ownerUsername;
        private String ownerNickname;
        private Integer memberCount;
        private Long storageQuota;
        private Long usedStorage;
        @JsonFormat(pattern = DateUtils.DATE_TIME_PATTERN)
        private LocalDateTime createdAt;
    }

    @Data
    public static class AdminUserVO {
        private String id;
        private String username;
        private String nickname;
        private String email;
        private String avatar;
        private Integer status;
        private Boolean isSuperAdmin;
        private Long workspaceCount;
        @JsonFormat(pattern = DateUtils.DATE_TIME_PATTERN)
        private LocalDateTime createdAt;
        @JsonFormat(pattern = DateUtils.DATE_TIME_PATTERN)
        private LocalDateTime lastLoginAt;
    }

    @Data
    public static class UpdateUserStatusCmd {
        private Integer status;
    }

    @Operation(summary = "获取全站系统概览")
    @GetMapping("/overview")
    public Result<AdminOverviewVO> overview() {
        superAdminService.requireSuperAdmin();

        AdminOverviewVO vo = new AdminOverviewVO();
        vo.setTotalUsers(userMapper.selectCountByQuery(QueryWrapper.create()));
        vo.setActiveUsers(userMapper.selectCountByQuery(QueryWrapper.create().where(SYS_USER.STATUS.eq(0))));
        vo.setTotalWorkspaces(workspaceMapper.selectCountByQuery(QueryWrapper.create()));

        List<SysWorkspace> allWorkspaces = workspaceMapper.selectListByQuery(
                QueryWrapper.create().select(SYS_WORKSPACE.STORAGE_QUOTA));
        long allocatedSum = 0L;
        long unlimitedCount = 0L;
        for (SysWorkspace ws : allWorkspaces) {
            if (ws.getStorageQuota() != null && ws.getStorageQuota() > 0) {
                allocatedSum += ws.getStorageQuota();
            } else {
                unlimitedCount++;
            }
        }
        vo.setTotalAllocatedQuotaBytes(allocatedSum);
        vo.setUnlimitedWorkspaceCount(unlimitedCount);

        vo.setAllowRegister(systemConfigService.isAllowRegister());
        vo.setDefaultWorkspaceQuota(systemConfigService.getDefaultWorkspaceQuota());
        vo.setDefaultMemberQuota(systemConfigService.getDefaultMemberQuota());

        OidcAuthService.PublicOidcConfig oidc = oidcAuthService.getPublicConfig();
        vo.setOidcEnabled(oidc.enabled());
        vo.setOidcDisplayName(oidc.displayName());

        StorageUsageProvider provider = storageUsageProvider.getIfAvailable();
        if (provider != null) {
            vo.setGlobalUsedBytes(provider.getGlobalUsedBytes());
            vo.setLocalDiskTotalBytes(provider.getLocalDiskTotalBytes());
            vo.setLocalDiskUsableBytes(provider.getLocalDiskUsableBytes());
        } else {
            vo.setGlobalUsedBytes(0L);
            vo.setLocalDiskTotalBytes(-1L);
            vo.setLocalDiskUsableBytes(-1L);
        }
        return Result.ok(vo);
    }

    @Operation(summary = "分页查询全站工作空间与配额")
    @GetMapping("/workspaces")
    public Result<Page<AdminWorkspaceVO>> listWorkspaces(
            @RequestParam(defaultValue = "1") int pageNumber,
            @RequestParam(defaultValue = "10") int pageSize,
            @RequestParam(required = false) String keyword) {
        superAdminService.requireSuperAdmin();

        QueryWrapper qw = QueryWrapper.create()
                .select(
                        SYS_WORKSPACE.ID,
                        SYS_WORKSPACE.NAME,
                        SYS_WORKSPACE.SLUG,
                        SYS_WORKSPACE.DESCRIPTION,
                        SYS_WORKSPACE.OWNER_ID,
                        SYS_WORKSPACE.MEMBER_COUNT,
                        SYS_WORKSPACE.STORAGE_QUOTA,
                        SYS_WORKSPACE.CREATED_AT,
                        SYS_USER.USERNAME.as("ownerUsername"),
                        SYS_USER.NICKNAME.as("ownerNickname")
                )
                .from(SYS_WORKSPACE)
                .leftJoin(SYS_USER).on(SYS_WORKSPACE.OWNER_ID.eq(SYS_USER.ID));

        if (StringUtils.hasText(keyword)) {
            String trimmed = keyword.trim();
            qw.where(SYS_WORKSPACE.NAME.like(trimmed)
                    .or(SYS_WORKSPACE.SLUG.like(trimmed))
                    .or(SYS_USER.USERNAME.like(trimmed)));
        }
        qw.orderBy(SYS_WORKSPACE.CREATED_AT.desc());

        Page<AdminWorkspaceVO> page = workspaceMapper.paginateAs(
                Page.of(pageNumber, pageSize), qw, AdminWorkspaceVO.class);

        StorageUsageProvider provider = storageUsageProvider.getIfAvailable();
        if (provider != null && !page.getRecords().isEmpty()) {
            List<String> wsIds = page.getRecords().stream().map(AdminWorkspaceVO::getId).toList();
            Map<String, Long> usageMap = provider.getWorkspacesUsedBytes(wsIds);
            page.getRecords().forEach(w -> w.setUsedStorage(usageMap.getOrDefault(w.getId(), 0L)));
        } else {
            page.getRecords().forEach(w -> w.setUsedStorage(0L));
        }

        return Result.ok(page);
    }

    @Operation(summary = "超管调整任意工作空间总配额")
    @PutMapping("/workspaces/{workspaceId}/quota")
    public Result<Void> updateWorkspaceQuota(
            @PathVariable String workspaceId,
            @RequestBody UpdateMemberQuotaCmd cmd) {
        superAdminService.requireSuperAdmin();

        SysWorkspace ws = workspaceMapper.selectOneById(workspaceId);
        if (ws == null) {
            throw new BusinessException("工作空间不存在");
        }
        Long raw = cmd == null ? null : cmd.getStorageQuota();
        Long normalized = (raw == null || raw <= 0) ? null : raw;
        UpdateChain.of(SysWorkspace.class)
                .set(SYS_WORKSPACE.STORAGE_QUOTA, normalized)
                .where(SYS_WORKSPACE.ID.eq(workspaceId))
                .update();
        return Result.ok();
    }

    @Operation(summary = "分页查询全站用户")
    @GetMapping("/users")
    public Result<Page<AdminUserVO>> listUsers(
            @RequestParam(defaultValue = "1") int pageNumber,
            @RequestParam(defaultValue = "10") int pageSize,
            @RequestParam(required = false) String keyword) {
        superAdminService.requireSuperAdmin();

        QueryWrapper qw = QueryWrapper.create()
                .select(
                        SYS_USER.ID,
                        SYS_USER.USERNAME,
                        SYS_USER.NICKNAME,
                        SYS_USER.EMAIL,
                        SYS_USER.AVATAR,
                        SYS_USER.STATUS,
                        SYS_USER.CREATED_AT,
                        SYS_USER.LAST_LOGIN_AT
                )
                .from(SYS_USER);

        if (StringUtils.hasText(keyword)) {
            String trimmed = keyword.trim();
            qw.where(SYS_USER.USERNAME.like(trimmed)
                    .or(SYS_USER.NICKNAME.like(trimmed))
                    .or(SYS_USER.EMAIL.like(trimmed)));
        }
        qw.orderBy(SYS_USER.CREATED_AT.desc());

        Page<AdminUserVO> page = userMapper.paginateAs(
                Page.of(pageNumber, pageSize), qw, AdminUserVO.class);

        var superAdmins = superAdminService.getSuperAdminUsernames();
        for (AdminUserVO u : page.getRecords()) {
            u.setIsSuperAdmin(u.getUsername() != null
                    && superAdmins.contains(u.getUsername().trim().toLowerCase()));
            long wsCount = memberMapper.selectCountByQuery(
                    QueryWrapper.create().where(SYS_WORKSPACE_MEMBER.USER_ID.eq(u.getId())));
            u.setWorkspaceCount(wsCount);
        }

        return Result.ok(page);
    }

    @Operation(summary = "超管启用或禁用用户账号")
    @PutMapping("/users/{userId}/status")
    public Result<Void> updateUserStatus(
            @PathVariable String userId,
            @RequestBody UpdateUserStatusCmd cmd) {
        superAdminService.requireSuperAdmin();

        if (cmd == null || cmd.getStatus() == null || (cmd.getStatus() != 0 && cmd.getStatus() != 1)) {
            throw new BusinessException("状态值无效（仅支持 0-正常 / 1-禁用）");
        }
        String currentUserId = StpUtil.getLoginIdAsString();
        if (currentUserId.equals(userId)) {
            throw new BusinessException("不能禁用当前登录的管理员账号");
        }
        SysUser user = userMapper.selectOneById(userId);
        if (user == null) {
            throw new BusinessException("用户不存在");
        }
        if (superAdminService.isSuperAdmin(user) && cmd.getStatus() == 1) {
            throw new BusinessException("不能禁用系统超级管理员账号");
        }
        UpdateChain.of(SysUser.class)
                .set(SYS_USER.STATUS, cmd.getStatus())
                .where(SYS_USER.ID.eq(userId))
                .update();
        if (cmd.getStatus() == 1) {
            StpUtil.kickout(userId);
        }
        return Result.ok();
    }

    @Operation(summary = "超管更新系统全局设置（公开注册开关、默认配额等）")
    @PutMapping("/settings")
    public Result<Void> updateSystemSettings(@RequestBody UpdateSystemSettingsCmd cmd) {
        superAdminService.requireSuperAdmin();
        if (cmd == null) {
            return Result.ok();
        }
        if (cmd.getAllowRegister() != null) {
            systemConfigService.setAllowRegister(cmd.getAllowRegister());
        }
        if (cmd.getDefaultWorkspaceQuota() != null) {
            systemConfigService.setDefaultWorkspaceQuota(cmd.getDefaultWorkspaceQuota());
        }
        if (cmd.getDefaultMemberQuota() != null) {
            systemConfigService.setDefaultMemberQuota(cmd.getDefaultMemberQuota());
        }
        return Result.ok();
    }
}
