import { Suspense, lazy, useEffect, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Loader2 } from 'lucide-react'
import { useAuth } from '@/contexts/auth-context'
import { usePermission } from '@/hooks/use-permission'
import { useWorkspaceStore, findBySlug } from '@/store/workspace'
import type { PermissionCodeType } from '@/types/permission'
import {
  createBrowserRouter,
  Navigate,
  Outlet,
  useNavigate,
  useParams,
} from 'react-router-dom'
import { AppLayout } from '@/components/layout/app-layout'
import {
  AppShellSkeleton,
  PageContentSkeleton,
} from '@/components/loading-skeletons'
import { SearchProvider } from '@/context/search-provider'
import { RouteErrorFallback } from '@/components/error-boundary'
import { NoPermission } from '@/components/no-permission'

const FileManagerPage = lazy(() => import('@/pages/files'))
const HomePage = lazy(() => import('@/pages/home'))
const LoginPage = lazy(() => import('@/pages/login'))
const SetupWizardPage = lazy(() => import('@/pages/setup'))
const InvitePage = lazy(() => import('@/pages/invite'))
const NewWorkspacePage = lazy(() => import('@/pages/workspace/new'))
const SharePage = lazy(() => import('@/pages/share'))
const FileCollectionPublicPage = lazy(() => import('@/pages/collection'))
const StoragePage = lazy(() => import('@/pages/storage'))
const TransferPage = lazy(() => import('@/pages/transfer'))
const AccountSettingsPage = lazy(() => import('@/pages/settings/account'))
const SystemAdminPage = lazy(() => import('@/pages/admin'))
const StandalonePreviewPage = lazy(() => import('@/pages/preview'))
const MembersPage = lazy(() =>
  import('@/pages/workspace/management-pages').then((m) => ({
    default: m.MembersPage,
  }))
)
const RolesPage = lazy(() =>
  import('@/pages/workspace/management-pages').then((m) => ({
    default: m.RolesPage,
  }))
)
const WorkspaceSettingsPage = lazy(() =>
  import('@/pages/workspace/management-pages').then((m) => ({
    default: m.WorkspaceSettingsPage,
  }))
)
const ActivityLogPage = lazy(() =>
  import('@/pages/workspace/management-pages').then((m) => ({
    default: m.ActivityLogPage,
  }))
)

function BareLoader() {
  const { t } = useTranslation('common')
  return (
    <div className='flex h-screen flex-col items-center justify-center gap-3 bg-background text-muted-foreground'>
      <Loader2 className='size-5 animate-spin text-brand' />
      <span className='text-compact'>{t('loading')}</span>
    </div>
  )
}

function LazyPage({
  children,
  fullScreen = true,
}: {
  children: React.ReactNode
  fullScreen?: boolean
}) {
  return (
    <Suspense fallback={fullScreen ? <BareLoader /> : <PageContentSkeleton />}>
      {children}
    </Suspense>
  )
}

function ProtectedRoute({
  children,
  requiredPermission,
  bare = false,
}: {
  children: React.ReactNode
  requiredPermission?: PermissionCodeType
  bare?: boolean
}) {
  const { isAuthenticated, isLoading } = useAuth()
  const { hasPermission } = usePermission()

  if (isLoading) {
    return bare ? <BareLoader /> : <AppShellSkeleton />
  }

  if (!isAuthenticated) {
    return <Navigate to='/login' replace />
  }

  if (requiredPermission && !hasPermission(requiredPermission)) {
    return <NoPermission />
  }

  return <>{children}</>
}

/** 仅需登录，不需要工作空间 */
function AuthOnlyRoute({ children }: { children: React.ReactNode }) {
  const { isAuthenticated, isLoading } = useAuth()

  if (isLoading) {
    return <BareLoader />
  }

  if (!isAuthenticated) {
    return <Navigate to='/login' replace />
  }

  return <>{children}</>
}

/** 根路径重定向：已登录 → /w/{slug}/，未登录 → /login */
function RootRedirect() {
  const { t } = useTranslation('common')
  const { isAuthenticated, isLoading, needsWorkspaceSetup } = useAuth()
  const workspaces = useWorkspaceStore((s) => s.workspaces)
  const lastId = useWorkspaceStore((s) => s.currentWorkspaceId)

  if (isLoading) {
    return <AppShellSkeleton />
  }

  if (!isAuthenticated) {
    return <Navigate to='/login' replace />
  }

  if (needsWorkspaceSetup) {
    return <Navigate to='/workspace/new' replace />
  }

  const target = workspaces.find((w) => w.id === lastId) ?? workspaces[0]
  if (!target) {
    return (
      <div className='flex h-screen flex-col items-center justify-center gap-2 px-4 text-center text-muted-foreground'>
        <p>{t('workspaceListError')}</p>
        <p className='text-sm'>{t('refreshOrRelogin')}</p>
      </div>
    )
  }
  return <Navigate to={`/w/${target.slug}/`} replace />
}

/**
 * 工作空间路由守卫：
 * 1. 从 URL 读取 :slug
 * 2. 在 store 中查找对应工作空间
 * 3. 若与当前不同则激活（加载角色权限等）
 * 4. slug 无效则回退到根路径
 */
function WorkspaceGuard({ bare = false }: { bare?: boolean }) {
  const { t } = useTranslation('common')
  const { slug } = useParams<{ slug: string }>()
  const navigate = useNavigate()
  const { isAuthenticated, isLoading, activateWorkspace } = useAuth()
  const workspaces = useWorkspaceStore((s) => s.workspaces)
  const [activating, setActivating] = useState(false)
  const [ready, setReady] = useState(false)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    if (isLoading || !isAuthenticated || !slug) return

    const workspace = findBySlug(slug)
    if (!workspace) {
      setReady(true)
      return
    }

    const { currentWorkspaceId, currentRole } =
      useWorkspaceStore.getState()
    const needsActivation =
      workspace.id !== currentWorkspaceId || !currentRole

    if (!needsActivation) {
      setError(null)
      setReady(true)
      return
    }

    if (!activating) {
      setActivating(true)
      setError(null)
      activateWorkspace(workspace.id)
        .then(() => {
          setReady(true)
        })
        .catch(() => {
          setError(t('workspaceLoadError'))
        })
        .finally(() => setActivating(false))
    }
  }, [slug, isLoading, isAuthenticated, workspaces, t])

  if (isLoading) {
    return bare ? <BareLoader /> : <AppShellSkeleton />
  }

  if (!isAuthenticated) {
    return <Navigate to='/login' replace />
  }

  if (!slug || !findBySlug(slug)) {
    return <Navigate to='/' replace />
  }

  if (error) {
    return (
      <div className='flex h-screen flex-col items-center justify-center gap-4'>
        <p className='text-destructive'>{error}</p>
        <div className='flex gap-2'>
          <button
            className='rounded-md bg-primary px-4 py-2 text-sm text-primary-foreground hover:bg-primary/90'
            onClick={() => {
              setError(null)
              setReady(false)
              setActivating(false)
            }}
          >
            {t('retry')}
          </button>
          <button
            className='rounded-md border px-4 py-2 text-sm hover:bg-muted'
            onClick={() => navigate('/')}
          >
            {t('backHome')}
          </button>
        </div>
      </div>
    )
  }

  if (!ready) {
    return bare ? <BareLoader /> : <AppShellSkeleton />
  }

  if (bare) {
    return <Outlet key={slug} />
  }

  return (
    <SearchProvider>
      <AppLayout>
        <Outlet key={slug} />
      </AppLayout>
    </SearchProvider>
  )
}

export const router = createBrowserRouter([
  {
    path: '/login',
    element: (
      <LazyPage>
        <LoginPage />
      </LazyPage>
    ),
  },
  {
    path: '/setup',
    element: (
      <LazyPage>
        <SetupWizardPage />
      </LazyPage>
    ),
  },
  {
    path: '/invite',
    element: (
      <LazyPage>
        <InvitePage />
      </LazyPage>
    ),
  },
  {
    path: '/s/:shareToken',
    element: (
      <LazyPage>
        <SharePage />
      </LazyPage>
    ),
  },
  {
    path: '/collect/:collectionId',
    element: (
      <LazyPage>
        <FileCollectionPublicPage />
      </LazyPage>
    ),
  },
  {
    path: '/workspace/new',
    element: (
      <AuthOnlyRoute>
        <LazyPage>
          <NewWorkspacePage />
        </LazyPage>
      </AuthOnlyRoute>
    ),
  },
  {
    path: '/w/:slug/preview/:fileId',
    element: (
      <ProtectedRoute bare>
        <WorkspaceGuard bare />
      </ProtectedRoute>
    ),
    children: [
      {
        index: true,
        element: (
          <LazyPage>
            <StandalonePreviewPage />
          </LazyPage>
        ),
      },
    ],
  },
  {
    path: '/w/:slug',
    errorElement: <RouteErrorFallback />,
    element: (
      <ProtectedRoute>
        <WorkspaceGuard />
      </ProtectedRoute>
    ),
    children: [
      {
        index: true,
        element: (
          <LazyPage fullScreen={false}>
            <HomePage />
          </LazyPage>
        ),
      },
      {
        path: 'files',
        element: (
          <LazyPage fullScreen={false}>
            <FileManagerPage />
          </LazyPage>
        ),
      },
      {
        path: 'storage',
        element: (
          <ProtectedRoute requiredPermission='storage:manage'>
            <LazyPage fullScreen={false}>
              <StoragePage />
            </LazyPage>
          </ProtectedRoute>
        ),
      },
      {
        path: 'transfer',
        element: (
          <LazyPage fullScreen={false}>
            <TransferPage />
          </LazyPage>
        ),
      },
      {
        path: 'members',
        element: (
          <ProtectedRoute requiredPermission='member:manage'>
            <LazyPage fullScreen={false}>
              <MembersPage />
            </LazyPage>
          </ProtectedRoute>
        ),
      },
      {
        path: 'roles',
        element: (
          <ProtectedRoute requiredPermission='member:manage'>
            <LazyPage fullScreen={false}>
              <RolesPage />
            </LazyPage>
          </ProtectedRoute>
        ),
      },
      {
        path: 'workspace-settings',
        element: (
          <ProtectedRoute requiredPermission='member:manage'>
            <LazyPage fullScreen={false}>
              <WorkspaceSettingsPage />
            </LazyPage>
          </ProtectedRoute>
        ),
      },
      {
        path: 'logs',
        element: (
          <ProtectedRoute requiredPermission='log:read'>
            <LazyPage fullScreen={false}>
              <ActivityLogPage />
            </LazyPage>
          </ProtectedRoute>
        ),
      },
      {
        path: 'account',
        element: (
          <LazyPage fullScreen={false}>
            <AccountSettingsPage />
          </LazyPage>
        ),
      },
      {
        path: 'system-admin',
        element: (
          <LazyPage fullScreen={false}>
            <SystemAdminPage />
          </LazyPage>
        ),
      },
    ],
  },
  {
    path: '/',
    element: <RootRedirect />,
  },
  {
    path: '*',
    element: <RootRedirect />,
  },
])
