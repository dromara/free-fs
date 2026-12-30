import { Fragment, useCallback, useEffect, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Link, useLocation, useParams } from 'react-router-dom'
import { HardDrive, Shield } from 'lucide-react'
import { workspaceApi } from '@/api/workspace'
import { useWorkspaceStore } from '@/store/workspace'
import { formatFileSize } from '@/utils/format'
import type { WorkspaceDetail } from '@/types/workspace'
import { useAuth } from '@/contexts/auth-context'
import { usePermission } from '@/hooks/use-permission'
import { Logo } from '@/components/logo'
import {
  Sidebar,
  SidebarContent,
  SidebarFooter,
  SidebarHeader,
  SidebarRail,
  SidebarSeparator,
} from '@/components/ui/sidebar'
import { sidebarData } from './data/sidebar-data'
import { NavGroup } from './nav-group'
import { NavUser } from './nav-user'

function BrandHeader() {
  const { slug } = useParams<{ slug: string }>()
  const homeUrl = slug ? `/w/${slug}/` : '/'

  return (
    <Link
      to={homeUrl}
      className='flex h-10 items-center gap-2.5 rounded-[9px] px-2 transition-opacity hover:opacity-85 group-data-[collapsible=icon]:justify-center group-data-[collapsible=icon]:px-0'
    >
      <Logo className='size-[26px] shrink-0 text-brand' />
      <span className='truncate text-[15.5px] font-semibold tracking-[-0.02em] text-foreground group-data-[collapsible=icon]:hidden'>
        Free FS
      </span>
      <span className='ml-auto rounded-[5px] bg-muted px-1.5 py-0.5 font-mono text-[10.5px] leading-none text-muted-foreground/85 group-data-[collapsible=icon]:hidden'>
        3.0
      </span>
    </Link>
  )
}

function SidebarStorageQuota() {
  const { slug } = useParams<{ slug: string }>()
  const currentWorkspaceId = useWorkspaceStore((s) => s.currentWorkspaceId)
  const [detail, setDetail] = useState<WorkspaceDetail | null>(null)

  const fetchDetail = useCallback(async () => {
    if (!currentWorkspaceId) return
    try {
      const data = await workspaceApi.getCurrent()
      setDetail(data)
    } catch {
      // silently ignore
    }
  }, [currentWorkspaceId])

  useEffect(() => {
    void fetchDetail()
    const onRefresh = () => void fetchDetail()
    window.addEventListener('fs:quota-refresh', onRefresh)
    return () => window.removeEventListener('fs:quota-refresh', onRefresh)
  }, [fetchDetail])

  if (!detail) return null

  const hasMemberQuota =
    typeof detail.memberStorageQuota === 'number' && detail.memberStorageQuota > 0
  const hasWorkspaceQuota =
    typeof detail.storageQuota === 'number' && detail.storageQuota > 0

  const used = hasMemberQuota
    ? (detail.memberUsedStorage ?? 0)
    : (detail.usedStorage ?? 0)
  const limit = hasMemberQuota
    ? detail.memberStorageQuota!
    : hasWorkspaceQuota
      ? detail.storageQuota!
      : null

  const rawPct = limit ? Math.min(100, (used / limit) * 100) : 0
  const pctLabel = !limit
    ? null
    : rawPct === 0
      ? '0%'
      : rawPct < 0.1
        ? '<0.1%'
        : rawPct < 10
          ? `${rawPct.toFixed(1)}%`
          : `${Math.round(rawPct)}%`
  const barColor =
    rawPct >= 95 ? 'bg-destructive' : rawPct >= 85 ? 'bg-amber-500' : 'bg-brand'

  const content = (
    <div className='mx-2 mb-1.5 rounded-xl border border-border/70 bg-background/60 px-3 py-2.5 transition-colors hover:border-border group-data-[collapsible=icon]:hidden'>
      <div className='flex items-center justify-between gap-2 text-[11px]'>
        <span className='inline-flex items-center gap-1.5 font-medium text-muted-foreground'>
          <HardDrive className='size-3.5 text-brand' />
          <span>{hasMemberQuota ? '个人配额' : '空间存储'}</span>
        </span>
        {pctLabel ? (
          <span
            className={`font-mono text-[10.5px] font-medium tabular-nums ${
              rawPct >= 95
                ? 'text-destructive'
                : rawPct >= 85
                  ? 'text-amber-600 dark:text-amber-400'
                  : 'text-muted-foreground'
            }`}
          >
            {pctLabel}
          </span>
        ) : (
          <span className='text-[10.5px] text-muted-foreground'>不限</span>
        )}
      </div>
      {limit ? (
        <div className='mt-2 h-1.5 w-full overflow-hidden rounded-full bg-muted'>
          <div
            className={`h-full rounded-full transition-all duration-300 ${barColor}`}
            style={{ width: `${used > 0 ? Math.max(rawPct, 2) : 0}%` }}
          />
        </div>
      ) : null}
      <div className='mt-1.5 font-mono text-[10.5px] text-muted-foreground tabular-nums'>
        {limit
          ? `${formatFileSize(used)} / ${formatFileSize(limit)}`
          : `已用 ${formatFileSize(used)}`}
      </div>
      {detail.isLocalStorage !== false &&
        typeof detail.localDiskUsableBytes === 'number' &&
        detail.localDiskUsableBytes >= 0 &&
        limit !== null &&
        Math.max(0, detail.localDiskUsableBytes - 512 * 1024 * 1024) <
          Math.max(0, limit - used) && (
          <div className='mt-1 font-mono text-[10px] text-amber-600 tabular-nums dark:text-amber-400'>
            磁盘实际可写{' '}
            {formatFileSize(
              Math.max(0, detail.localDiskUsableBytes - 512 * 1024 * 1024)
            )}
          </div>
        )}
    </div>
  )

  if (!slug) return content
  return <Link to={`/w/${slug}/workspace-settings`}>{content}</Link>
}

function SuperAdminNavEntry() {
  const { slug } = useParams<{ slug: string }>()
  const location = useLocation()
  const { user } = useAuth()
  if (!user?.isSuperAdmin || !slug) return null

  const target = `/w/${slug}/system-admin`
  const active = location.pathname === target

  return (
    <Link
      to={target}
      className={`mx-2 mb-1 flex items-center gap-2 rounded-lg px-2.5 py-2 text-xs font-medium transition-colors group-data-[collapsible=icon]:justify-center group-data-[collapsible=icon]:px-0 ${
        active
          ? 'bg-brand/10 text-brand'
          : 'text-muted-foreground hover:bg-sidebar-accent hover:text-foreground'
      }`}
      title='系统管理（超级管理员）'
    >
      <Shield className='size-4 shrink-0 text-brand' />
      <span className='truncate group-data-[collapsible=icon]:hidden'>
        系统管理
      </span>
      <span className='ml-auto rounded bg-brand/10 px-1.5 py-0.5 text-[10px] font-medium text-brand group-data-[collapsible=icon]:hidden'>
        超管
      </span>
    </Link>
  )
}

export function AppSidebar() {
  const { t } = useTranslation('layout')
  const { user: authUser } = useAuth()
  const { hasPermission } = usePermission()

  // 使用真实用户信息，如果未登录则使用占位符
  const user = authUser
    ? {
        name: authUser.nickname || authUser.username,
        email: authUser.email,
        avatar: authUser.avatar,
      }
    : { ...sidebarData.user, name: t('sidebar.userPlaceholder') }

  const navGroups = sidebarData.navGroups
    .map((group) => ({
      ...group,
      items: group.items.filter(
        (item) => !item.permission || hasPermission(item.permission)
      ),
    }))
    .filter((group) => group.items.length > 0)

  return (
    <Sidebar variant='sidebar' collapsible='icon'>
      <SidebarHeader className='h-14 justify-center py-0'>
        <BrandHeader />
      </SidebarHeader>
      <SidebarContent>
        {navGroups.map((group, index) => (
          <Fragment key={group.titleKey ?? `group-${index}`}>
            {index > 0 && (
              <SidebarSeparator className='mx-4 hidden group-data-[collapsible=icon]:block' />
            )}
            <NavGroup titleKey={group.titleKey} items={group.items} />
          </Fragment>
        ))}
      </SidebarContent>
      <SidebarFooter>
        <SuperAdminNavEntry />
        <SidebarStorageQuota />
        <NavUser user={user} />
      </SidebarFooter>
      <SidebarRail />
    </Sidebar>
  )
}
