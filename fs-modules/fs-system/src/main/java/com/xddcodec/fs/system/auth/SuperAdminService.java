package com.xddcodec.fs.system.auth;

import cn.dev33.satoken.stp.StpUtil;
import com.xddcodec.fs.framework.common.exception.BusinessException;
import com.xddcodec.fs.system.domain.SysUser;
import com.xddcodec.fs.system.mapper.SysUserMapper;
import lombok.RequiredArgsConstructor;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Service;
import org.springframework.util.StringUtils;

import java.util.Arrays;
import java.util.Locale;
import java.util.Set;
import java.util.stream.Collectors;

/**
 * 系统超级管理员判定与鉴权服务
 * <p>
 * 通过 {@code fs.security.super-admins}（默认 {@code admin}，支持逗号分隔多个用户名）识别全站超管。
 */
@Service
@RequiredArgsConstructor
public class SuperAdminService {

    private final SysUserMapper sysUserMapper;

    @Value("${fs.security.super-admins:admin}")
    private String superAdminsConfig;

    public Set<String> getSuperAdminUsernames() {
        if (!StringUtils.hasText(superAdminsConfig)) {
            return Set.of("admin");
        }
        return Arrays.stream(superAdminsConfig.split(","))
                .map(String::trim)
                .filter(StringUtils::hasText)
                .map(s -> s.toLowerCase(Locale.ROOT))
                .collect(Collectors.toSet());
    }

    public boolean isSuperAdmin(SysUser user) {
        if (user == null) {
            return false;
        }
        if (Boolean.TRUE.equals(user.getIsSuperAdmin())) {
            return true;
        }
        if (!StringUtils.hasText(user.getUsername())) {
            return false;
        }
        return getSuperAdminUsernames().contains(user.getUsername().trim().toLowerCase(Locale.ROOT));
    }

    public boolean isSuperAdminById(String userId) {
        if (!StringUtils.hasText(userId)) {
            return false;
        }
        return isSuperAdmin(sysUserMapper.selectOneById(userId));
    }

    public boolean isCurrentUserSuperAdmin() {
        if (!StpUtil.isLogin()) {
            return false;
        }
        return isSuperAdminById(StpUtil.getLoginIdAsString());
    }

    public void requireSuperAdmin() {
        if (!isCurrentUserSuperAdmin()) {
            throw new BusinessException(403, "仅系统超级管理员可执行此操作");
        }
    }
}
