import type { PageResult } from '@/types/permission'
import { request } from './request'

export interface AdminOverview {
  totalUsers: number
  activeUsers: number
  totalWorkspaces: number
  globalUsedBytes: number
  totalAllocatedQuotaBytes: number
  unlimitedWorkspaceCount: number
  localDiskTotalBytes: number
  localDiskUsableBytes: number
  defaultWorkspaceQuota: number
  defaultMemberQuota: number
  allowRegister: boolean
  oidcEnabled: boolean
  oidcDisplayName: string
}

export interface AdminWorkspaceItem {
  id: string
  name: string
  slug: string
  description?: string
  ownerId: string
  ownerUsername?: string
  ownerNickname?: string
  memberCount: number
  storageQuota?: number | null
  usedStorage: number
  createdAt: string
}

export interface AdminUserItem {
  id: string
  username: string
  nickname?: string
  email: string
  avatar?: string
  status: number
  isSuperAdmin?: boolean
  workspaceCount: number
  createdAt: string
  lastLoginAt?: string
}

export const adminApi = {
  getOverview: () => request.get<AdminOverview>('/apis/admin/overview'),

  listWorkspaces: (params: { page: number; size: number; keyword?: string }) =>
    request.get<PageResult<AdminWorkspaceItem>>('/apis/admin/workspaces', {
      params: {
        pageNumber: params.page,
        pageSize: params.size,
        keyword: params.keyword || undefined,
      },
    }),

  updateWorkspaceQuota: (workspaceId: string, storageQuota: number | null) =>
    request.put(`/apis/admin/workspaces/${workspaceId}/quota`, {
      storageQuota,
    }),

  listUsers: (params: { page: number; size: number; keyword?: string }) =>
    request.get<PageResult<AdminUserItem>>('/apis/admin/users', {
      params: {
        pageNumber: params.page,
        pageSize: params.size,
        keyword: params.keyword || undefined,
      },
    }),

  updateUserStatus: (userId: string, status: 0 | 1) =>
    request.put(`/apis/admin/users/${userId}/status`, { status }),

  updateSystemSettings: (data: {
    allowRegister?: boolean
    defaultWorkspaceQuota?: number
    defaultMemberQuota?: number
  }) => request.put('/apis/admin/settings', data),
}
