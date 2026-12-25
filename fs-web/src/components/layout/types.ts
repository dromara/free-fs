import type { PermissionCodeType } from '@/types/permission'
import type { LucideIcon } from 'lucide-react'

/** 侧边栏导航图标：统一采用轻量 Lucide 线性图标 */
type SidebarNavIcon = LucideIcon

type User = {
  name: string
  email: string
  avatar: string
}

type Team = {
  name: string
  logo: React.ElementType
  plan: string
}

type BaseNavItem = {
  /** i18n key under `layout` namespace, e.g. sidebar.nav.home */
  titleKey: string
  badge?: string
  icon?: SidebarNavIcon
  permission?: PermissionCodeType
}

type NavLink = BaseNavItem & {
  url: string
  items?: never
}

type NavCollapsible = BaseNavItem & {
  items: (BaseNavItem & { url: string })[]
  url?: never
}

type NavItem = NavCollapsible | NavLink

type NavGroup = {
  titleKey?: string
  items: NavItem[]
}

type SidebarData = {
  user: User
  teams: Team[]
  navGroups: NavGroup[]
}

export type {
  SidebarData,
  NavGroup,
  NavItem,
  NavCollapsible,
  NavLink,
  SidebarNavIcon,
}
