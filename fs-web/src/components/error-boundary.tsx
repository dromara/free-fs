import React from 'react'
import { AlertTriangle, Home, RefreshCw } from 'lucide-react'
import { useTranslation } from 'react-i18next'
import { useRouteError } from 'react-router-dom'
import { Button } from '@/components/ui/button'

function isChunkLoadError(error: unknown): boolean {
  const message =
    error instanceof Error
      ? error.message
      : typeof error === 'string'
        ? error
        : ''
  return /Failed to fetch dynamically imported module|Importing a module script failed|Loading chunk|ChunkLoadError/i.test(
    message
  )
}

function ErrorFallbackView({
  error,
  onReset,
}: {
  error: unknown
  onReset?: () => void
}) {
  const { t } = useTranslation('common')
  const isChunk = isChunkLoadError(error)

  const handleReload = () => {
    window.location.reload()
  }

  const handleBackHome = () => {
    onReset?.()
    window.location.assign('/')
  }

  return (
    <div className='flex min-h-svh w-full items-center justify-center bg-background p-6'>
      <div className='flex w-full max-w-md flex-col items-center rounded-xl border border-border bg-card p-8 text-center'>
        <div className='mb-4 flex size-12 items-center justify-center rounded-xl bg-danger-soft text-danger'>
          <AlertTriangle className='size-6' strokeWidth={1.75} />
        </div>
        <h1 className='text-xl font-semibold tracking-[-0.01em] text-foreground'>
          {isChunk ? t('errorBoundary.chunkTitle') : t('errorBoundary.title')}
        </h1>
        <p className='mt-2 text-sm text-muted-foreground'>
          {isChunk
            ? t('errorBoundary.chunkDescription')
            : t('errorBoundary.description')}
        </p>
        <div className='mt-6 flex items-center gap-2'>
          <Button type='button' onClick={handleReload}>
            <RefreshCw />
            {t('errorBoundary.reload')}
          </Button>
          <Button type='button' variant='outline' onClick={handleBackHome}>
            <Home />
            {t('errorBoundary.backHome')}
          </Button>
        </div>
      </div>
    </div>
  )
}

/** React Router 路由级 errorElement 兜底 */
export function RouteErrorFallback() {
  const error = useRouteError()
  return <ErrorFallbackView error={error} />
}

interface ErrorBoundaryState {
  hasError: boolean
  error: unknown
}

/** 应用级 React ErrorBoundary，兜底非路由层运行期崩溃 */
export class ErrorBoundary extends React.Component<
  { children: React.ReactNode },
  ErrorBoundaryState
> {
  constructor(props: { children: React.ReactNode }) {
    super(props)
    this.state = { hasError: false, error: null }
  }

  static getDerivedStateFromError(error: unknown): ErrorBoundaryState {
    return { hasError: true, error }
  }

  render() {
    if (this.state.hasError) {
      return (
        <ErrorFallbackView
          error={this.state.error}
          onReset={() => this.setState({ hasError: false, error: null })}
        />
      )
    }
    return this.props.children
  }
}
