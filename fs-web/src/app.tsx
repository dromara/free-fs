import { AuthProvider } from '@/contexts/auth-context'
import { router } from '@/router'
import { RouterProvider } from 'react-router-dom'
import { useSSEConnection } from '@/hooks/useSSEConnection'
import { useUploadGuard } from '@/hooks/useUploadGuard'
import { Toaster } from '@/components/ui/sonner'
import { NavigationProgress } from '@/components/navigation-progress'
import { ErrorBoundary } from '@/components/error-boundary'
import { FilePreviewModal } from '@/components/file-preview/FilePreviewModal'

// SSE 初始化组件（必须在 AuthProvider 内部）
function SSEInitializer() {
  useSSEConnection()
  useUploadGuard()
  return null
}

export default function App() {
  return (
    <ErrorBoundary>
      <AuthProvider>
        <SSEInitializer />
        <NavigationProgress />
        <RouterProvider router={router} />
        <FilePreviewModal />
        <Toaster />
      </AuthProvider>
    </ErrorBoundary>
  )
}
