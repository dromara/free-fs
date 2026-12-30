import { request } from './request'

export interface SetupStatus {
  initialized: boolean
  allowRegister: boolean
  localDiskTotalBytes: number
  localDiskUsableBytes: number
}

export interface CompleteSetupParams {
  username: string
  email: string
  nickname?: string
  password: string
  workspaceName: string
  workspaceSlug: string
  workspaceQuota?: number | null
  allowRegister: boolean
  defaultWorkspaceQuota?: number | null
}

export interface CompleteSetupResult {
  userId: string
  username: string
  workspaceId: string
  workspaceSlug: string
}

export const setupApi = {
  getStatus: () => request.get<SetupStatus>('/apis/setup/status'),
  complete: (data: CompleteSetupParams) =>
    request.post<CompleteSetupResult>('/apis/setup/complete', data),
}
