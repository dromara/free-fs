import {
  ArrowLeftRight,
  Clock,
  Folder,
  Inbox,
  PieChart,
  ScrollText,
  Server,
  Settings,
  Share2,
  ShieldCheck,
  Star,
  Trash2,
  Users,
} from 'lucide-react'
import { type SidebarData } from '../types'

export const sidebarData: SidebarData = {
  user: {
    name: '',
    email: 'user@example.com',
    avatar: '/avatars/default.jpg',
  },
  teams: [],
  navGroups: [
    {
      items: [
        {
          titleKey: 'sidebar.nav.home',
          url: '/',
          icon: PieChart,
        },
      ],
    },
    {
      titleKey: 'sidebar.groups.files',
      items: [
        {
          titleKey: 'sidebar.nav.allFiles',
          url: '/files',
          icon: Folder,
          permission: 'file:read',
        },
        {
          titleKey: 'sidebar.nav.transfer',
          url: '/transfer',
          icon: ArrowLeftRight,
        },
        {
          titleKey: 'sidebar.nav.favorites',
          url: '/files?view=favorites',
          icon: Star,
        },
        {
          titleKey: 'sidebar.nav.recents',
          url: '/files?view=recents',
          icon: Clock,
        },
      ],
    },
    {
      titleKey: 'sidebar.groups.storage',
      items: [
        {
          titleKey: 'sidebar.nav.storage',
          url: '/storage',
          icon: Server,
          permission: 'storage:manage',
        },
        {
          titleKey: 'sidebar.nav.recycle',
          url: '/files?view=recycle',
          icon: Trash2,
          permission: 'file:write',
        },
      ],
    },
    {
      titleKey: 'sidebar.groups.collaboration',
      items: [
        {
          titleKey: 'sidebar.nav.shares',
          url: '/files?view=shares',
          icon: Share2,
          permission: 'file:share',
        },
        {
          titleKey: 'sidebar.nav.collections',
          url: '/files?view=collections',
          icon: Inbox,
          permission: 'file:share',
        },
      ],
    },
    {
      titleKey: 'sidebar.groups.workspace',
      items: [
        {
          titleKey: 'sidebar.nav.members',
          url: '/members',
          icon: Users,
          permission: 'member:manage',
        },
        {
          titleKey: 'sidebar.nav.roles',
          url: '/roles',
          icon: ShieldCheck,
          permission: 'member:manage',
        },
        {
          titleKey: 'sidebar.nav.workspaceSettings',
          url: '/workspace-settings',
          icon: Settings,
          permission: 'member:manage',
        },
        {
          titleKey: 'sidebar.nav.logs',
          url: '/logs',
          icon: ScrollText,
          permission: 'log:read',
        },
      ],
    },
  ],
}
