package com.xddcodec.fs.system.service.impl;

import com.mybatisflex.core.paginate.Page;
import com.mybatisflex.core.query.QueryWrapper;
import com.mybatisflex.core.update.UpdateChain;
import com.mybatisflex.spring.service.impl.ServiceImpl;
import com.xddcodec.fs.framework.common.exception.BusinessException;
import com.xddcodec.fs.framework.common.quota.StorageUsageProvider;
import com.xddcodec.fs.framework.common.utils.I18nUtils;
import com.xddcodec.fs.system.domain.SysWorkspace;
import com.xddcodec.fs.system.domain.SysWorkspaceMember;
import com.xddcodec.fs.system.domain.dto.CreateWorkspaceMemberCmd;
import com.xddcodec.fs.system.domain.vo.WorkspaceMemberVO;
import com.xddcodec.fs.system.mapper.SysWorkspaceMapper;
import com.xddcodec.fs.system.mapper.SysWorkspaceMemberMapper;
import com.xddcodec.fs.system.service.SysWorkspaceMemberService;
import com.xddcodec.fs.system.service.SystemConfigService;
import lombok.RequiredArgsConstructor;
import org.springframework.beans.factory.ObjectProvider;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.util.StringUtils;

import java.time.LocalDateTime;
import java.util.List;
import java.util.Map;

import static com.xddcodec.fs.system.domain.table.SysRoleTableDef.SYS_ROLE;
import static com.xddcodec.fs.system.domain.table.SysUserTableDef.SYS_USER;
import static com.xddcodec.fs.system.domain.table.SysWorkspaceMemberTableDef.SYS_WORKSPACE_MEMBER;
import static com.xddcodec.fs.system.domain.table.SysWorkspaceTableDef.SYS_WORKSPACE;

/**
 * 工作空间成员服务实现
 *
 * @Author: xddcode
 * @Date: 2026/3/31
 */
@Service
@RequiredArgsConstructor
public class SysWorkspaceMemberServiceImpl extends ServiceImpl<SysWorkspaceMemberMapper, SysWorkspaceMember> implements SysWorkspaceMemberService {

    private final SysWorkspaceMapper workspaceMapper;
    private final ObjectProvider<StorageUsageProvider> storageUsageProvider;
    private final SystemConfigService systemConfigService;

    @Override
    public Page<WorkspaceMemberVO> getMembers(String workspaceId, int pageNumber, int pageSize, String keyword) {
        QueryWrapper queryWrapper = QueryWrapper.create()
                .select(
                        SYS_WORKSPACE_MEMBER.ID,
                        SYS_WORKSPACE_MEMBER.WORKSPACE_ID,
                        SYS_USER.ID.as("userId"),
                        SYS_USER.USERNAME,
                        SYS_USER.NICKNAME,
                        SYS_USER.EMAIL,
                        SYS_USER.AVATAR,
                        SYS_USER.STATUS,
                        SYS_USER.LAST_LOGIN_AT,
                        SYS_ROLE.ID.as("roleId"),
                        SYS_ROLE.ROLE_CODE.as("roleCode"),
                        SYS_ROLE.ROLE_NAME.as("roleName"),
                        SYS_WORKSPACE_MEMBER.JOINED_AT,
                        SYS_WORKSPACE_MEMBER.STORAGE_QUOTA,
                        SYS_WORKSPACE.OWNER_ID.as("ownerId")
                )
                .from(SYS_WORKSPACE_MEMBER)
                .leftJoin(SYS_USER).on(SYS_WORKSPACE_MEMBER.USER_ID.eq(SYS_USER.ID))
                .leftJoin(SYS_ROLE).on(SYS_WORKSPACE_MEMBER.ROLE_ID.eq(SYS_ROLE.ID))
                .leftJoin(SYS_WORKSPACE).on(SYS_WORKSPACE_MEMBER.WORKSPACE_ID.eq(SYS_WORKSPACE.ID))
                .where(SYS_WORKSPACE_MEMBER.WORKSPACE_ID.eq(workspaceId));

        if (StringUtils.hasText(keyword)) {
            String trimmed = keyword.trim();
            queryWrapper.and(
                    SYS_USER.USERNAME.like(trimmed)
                            .or(SYS_USER.NICKNAME.like(trimmed))
                            .or(SYS_USER.EMAIL.like(trimmed))
            );
        }

        Page<WorkspaceMemberVO> page = mapper.paginateAs(
                Page.of(pageNumber, pageSize),
                queryWrapper,
                WorkspaceMemberVO.class
        );
        
        // 设置 isOwner 标识与存储已用量
        page.getRecords().forEach(WorkspaceMemberVO::setIsOwner);
        StorageUsageProvider usageProvider = storageUsageProvider.getIfAvailable();
        if (usageProvider != null && !page.getRecords().isEmpty()) {
            List<String> userIds = page.getRecords().stream()
                    .map(WorkspaceMemberVO::getUserId)
                    .toList();
            Map<String, Long> usageMap = usageProvider.getMembersUsedBytes(workspaceId, userIds);
            page.getRecords().forEach(vo -> vo.setUsedStorage(usageMap.getOrDefault(vo.getUserId(), 0L)));
        } else {
            page.getRecords().forEach(vo -> vo.setUsedStorage(0L));
        }

        return page;
    }

    @Override
    @Transactional(rollbackFor = Exception.class)
    public void updateMemberRole(String workspaceId, String userId, Long roleId, String currentUserId) {
        // 不能修改自己的角色
        if (userId.equals(currentUserId)) {
            throw new BusinessException(I18nUtils.getMessage("member.cannot.modify.self"));
        }
        //不能修改所有者角色
        SysWorkspace workspace = workspaceMapper.selectOneById(workspaceId);
        if (workspace != null && workspace.getOwnerId().equals(userId)) {
            throw new BusinessException(I18nUtils.getMessage("member.cannot.modify.owner"));
        }

        // 查询成员
        SysWorkspaceMember member = mapper.findByWorkspaceAndUser(workspaceId, userId);
        if (member == null) {
            throw new BusinessException(I18nUtils.getMessage("member.not.exist"));
        }

        // 更新角色
        member.setRoleId(roleId);
        mapper.update(member);
    }

    @Override
    @Transactional(rollbackFor = Exception.class)
    public void updateMemberQuota(String workspaceId, String userId, Long storageQuota) {
        SysWorkspaceMember member = mapper.findByWorkspaceAndUser(workspaceId, userId);
        if (member == null) {
            throw new BusinessException(I18nUtils.getMessage("member.not.exist"));
        }
        Long normalizedQuota = (storageQuota == null || storageQuota <= 0) ? null : storageQuota;
        if (normalizedQuota != null) {
            SysWorkspace workspace = workspaceMapper.selectOneById(workspaceId);
            if (workspace != null && workspace.getStorageQuota() != null && workspace.getStorageQuota() > 0
                    && normalizedQuota > workspace.getStorageQuota()) {
                throw new BusinessException(400, "成员个人配额不能超过当前工作空间总配额");
            }
        }
        UpdateChain.of(SysWorkspaceMember.class)
                .set(SYS_WORKSPACE_MEMBER.STORAGE_QUOTA, normalizedQuota)
                .set(SYS_WORKSPACE_MEMBER.UPDATED_AT, LocalDateTime.now())
                .where(SYS_WORKSPACE_MEMBER.ID.eq(member.getId()))
                .update();
    }

    @Override
    @Transactional(rollbackFor = Exception.class)
    public void removeMember(String workspaceId, String userId, String currentUserId) {
        // 查询工作空间
        SysWorkspace workspace = workspaceMapper.selectOneById(workspaceId);
        if (workspace == null) {
            throw new BusinessException(I18nUtils.getMessage("workspace.not.exist"));
        }

        // 不能移除所有者
        if (workspace.getOwnerId().equals(userId)) {
            throw new BusinessException(I18nUtils.getMessage("member.cannot.remove.owner"));
        }

        // 不能移除自己
        if (userId.equals(currentUserId)) {
            throw new BusinessException(I18nUtils.getMessage("member.cannot.remove.self"));
        }

        // 查询成员
        SysWorkspaceMember member = mapper.findByWorkspaceAndUser(workspaceId, userId);
        if (member == null) {
            throw new BusinessException(I18nUtils.getMessage("member.not.exist"));
        }

        // 删除成员
        mapper.deleteById(member.getId());

        // 更新成员数量
        workspace.setMemberCount(workspace.getMemberCount() - 1);
        workspaceMapper.update(workspace);
    }

    @Override
    public SysWorkspaceMember createMember(CreateWorkspaceMemberCmd cmd) {
        SysWorkspaceMember member = new SysWorkspaceMember();
        member.setWorkspaceId(cmd.getWorkspaceId());
        member.setUserId(cmd.getUserId());
        member.setRoleId(cmd.getRoleId());
        long defaultQuota = systemConfigService.getDefaultMemberQuota();
        if (defaultQuota > 0) {
            member.setStorageQuota(defaultQuota);
        }
        member.setJoinedAt(LocalDateTime.now());
        member.setUpdatedAt(LocalDateTime.now());
        mapper.insert(member);
        return member;
    }

    @Override
    public SysWorkspaceMember findByWorkspaceAndUser(String workspaceId, String userId) {
        return mapper.findByWorkspaceAndUser(workspaceId, userId);
    }

    @Override
    public long countByWorkspaceAndRoleId(String workspaceId, Long roleId) {
        return mapper.selectCountByQuery(
                QueryWrapper.create()
                        .where(SYS_WORKSPACE_MEMBER.WORKSPACE_ID.eq(workspaceId))
                        .and(SYS_WORKSPACE_MEMBER.ROLE_ID.eq(roleId))
        );
    }
}
