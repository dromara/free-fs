import { Fragment } from 'react'
import { useTranslation } from 'react-i18next'
import { Link, useParams } from 'react-router-dom'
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
        <NavUser user={user} />
      </SidebarFooter>
      <SidebarRail />
    </Sidebar>
  )
}
