import {
  ArrowLeftRight,
  FolderOpen,
  History,
  Home,
  Inbox,
  Server,
  Share2,
  Star,
  Trash,
} from 'kubai-icons-react/duotone'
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
      titleKey: 'sidebar.groups.main',
      items: [
        {
          titleKey: 'sidebar.nav.home',
          url: '/',
          icon: Home,
        },
        {
          titleKey: 'sidebar.nav.allFiles',
          url: '/files',
          icon: FolderOpen,
          permission: 'file:read',
        },
        {
          titleKey: 'sidebar.nav.transfer',
          url: '/transfer',
          icon: ArrowLeftRight,
        },
        {
          titleKey: 'sidebar.nav.storage',
          url: '/storage',
          icon: Server,
          permission: 'storage:manage',
        },
      ],
    },
    {
      titleKey: 'sidebar.groups.common',
      items: [
        {
          titleKey: 'sidebar.nav.favorites',
          url: '/files?view=favorites',
          icon: Star,
        },
        {
          titleKey: 'sidebar.nav.recents',
          url: '/files?view=recents',
          icon: History,
        },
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
        {
          titleKey: 'sidebar.nav.recycle',
          url: '/files?view=recycle',
          icon: Trash,
          permission: 'file:write',
        },
      ],
    },
  ],
}
