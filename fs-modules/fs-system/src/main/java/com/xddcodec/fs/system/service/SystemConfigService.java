package com.xddcodec.fs.system.service;

import com.xddcodec.fs.system.domain.SysConfig;
import com.xddcodec.fs.system.mapper.SysConfigMapper;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Service;

import java.time.LocalDateTime;

/**
 * 系统全局配置服务（优先读取数据库 sys_config，无记录时回退到 application.yml 默认值）
 */
@Slf4j
@Service
@RequiredArgsConstructor
public class SystemConfigService {

    public static final String KEY_ALLOW_REGISTER = "site.allow_register";
    public static final String KEY_DEFAULT_WORKSPACE_QUOTA = "quota.default_workspace_quota";
    public static final String KEY_DEFAULT_MEMBER_QUOTA = "quota.default_member_quota";

    private final SysConfigMapper configMapper;

    @Value("${fs.site.allow-register:true}")
    private boolean fallbackAllowRegister;

    @Value("${fs.quota.default-workspace-quota:-1}")
    private long fallbackDefaultWorkspaceQuota;

    @Value("${fs.quota.default-member-quota:-1}")
    private long fallbackDefaultMemberQuota;

    public boolean isAllowRegister() {
        String val = getRaw(KEY_ALLOW_REGISTER);
        if (val == null) {
            return fallbackAllowRegister;
        }
        return Boolean.parseBoolean(val.trim());
    }

    public long getDefaultWorkspaceQuota() {
        String val = getRaw(KEY_DEFAULT_WORKSPACE_QUOTA);
        if (val == null) {
            return fallbackDefaultWorkspaceQuota;
        }
        try {
            return Long.parseLong(val.trim());
        } catch (NumberFormatException e) {
            return fallbackDefaultWorkspaceQuota;
        }
    }

    public long getDefaultMemberQuota() {
        String val = getRaw(KEY_DEFAULT_MEMBER_QUOTA);
        if (val == null) {
            return fallbackDefaultMemberQuota;
        }
        try {
            return Long.parseLong(val.trim());
        } catch (NumberFormatException e) {
            return fallbackDefaultMemberQuota;
        }
    }

    public void setAllowRegister(boolean allowRegister) {
        upsert(KEY_ALLOW_REGISTER, String.valueOf(allowRegister), "是否开放公开注册");
    }

    public void setDefaultWorkspaceQuota(Long quotaBytes) {
        long normalized = (quotaBytes == null || quotaBytes <= 0) ? -1L : quotaBytes;
        upsert(KEY_DEFAULT_WORKSPACE_QUOTA, String.valueOf(normalized), "新建工作空间默认存储配额（字节，-1 表示不限制）");
    }

    public void setDefaultMemberQuota(Long quotaBytes) {
        long normalized = (quotaBytes == null || quotaBytes <= 0) ? -1L : quotaBytes;
        upsert(KEY_DEFAULT_MEMBER_QUOTA, String.valueOf(normalized), "新加入成员默认存储配额（字节，-1 表示不限制）");
    }

    private String getRaw(String key) {
        try {
            SysConfig cfg = configMapper.selectOneById(key);
            return cfg == null ? null : cfg.getConfigValue();
        } catch (Exception e) {
            log.debug("读取系统配置 {} 失败，回退默认值: {}", key, e.getMessage());
            return null;
        }
    }

    private void upsert(String key, String value, String description) {
        SysConfig existing = configMapper.selectOneById(key);
        LocalDateTime now = LocalDateTime.now();
        if (existing == null) {
            SysConfig cfg = new SysConfig();
            cfg.setConfigKey(key);
            cfg.setConfigValue(value);
            cfg.setDescription(description);
            cfg.setUpdatedAt(now);
            configMapper.insert(cfg);
        } else {
            existing.setConfigValue(value);
            existing.setDescription(description);
            existing.setUpdatedAt(now);
            configMapper.update(existing);
        }
    }
}
