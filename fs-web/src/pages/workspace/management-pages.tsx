import type { ReactNode } from 'react'
import { SettingsLogs } from '@/pages/settings/activity-log'
import { SettingsMembers } from '@/pages/settings/members'
import { SettingsRoles } from '@/pages/settings/roles'
import { SettingsWorkspace } from '@/pages/settings/workspace'

function WorkspaceManagementShell({ children }: { children: ReactNode }) {
  return (
    <div className='flex h-full flex-1 flex-col overflow-hidden'>
      {children}
    </div>
  )
}

export function MembersPage() {
  return (
    <WorkspaceManagementShell>
      <SettingsMembers />
    </WorkspaceManagementShell>
  )
}

export function RolesPage() {
  return (
    <WorkspaceManagementShell>
      <SettingsRoles />
    </WorkspaceManagementShell>
  )
}

export function WorkspaceSettingsPage() {
  return (
    <WorkspaceManagementShell>
      <SettingsWorkspace />
    </WorkspaceManagementShell>
  )
}

export function ActivityLogPage() {
  return (
    <WorkspaceManagementShell>
      <SettingsLogs />
    </WorkspaceManagementShell>
  )
}
