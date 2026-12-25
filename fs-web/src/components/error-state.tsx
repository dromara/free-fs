import { AlertCircle, RefreshCw } from 'lucide-react'
import { useTranslation } from 'react-i18next'
import { cn } from '@/lib/utils'
import { Button } from '@/components/ui/button'

interface ErrorStateProps {
  title?: string
  description?: string
  onRetry?: () => void
  retryText?: string
  className?: string
}

/** 统一的页面/区块加载失败态：克制、清晰、带一键重试 */
export function ErrorState({
  title,
  description,
  onRetry,
  retryText,
  className,
}: ErrorStateProps) {
  const { t } = useTranslation('common')

  return (
    <div
      className={cn(
        'flex min-h-64 flex-col items-center justify-center px-6 py-12 text-center',
        className
      )}
      role='alert'
    >
      <div className='mb-3 flex size-11 items-center justify-center rounded-xl bg-danger-soft text-danger'>
        <AlertCircle className='size-5' strokeWidth={1.75} />
      </div>
      <h3 className='text-base font-semibold text-foreground'>
        {title ?? t('errorState.title')}
      </h3>
      <p className='mt-1 max-w-sm text-compact text-muted-foreground'>
        {description ?? t('errorState.description')}
      </p>
      {onRetry && (
        <Button
          type='button'
          variant='outline'
          size='sm'
          className='mt-4'
          onClick={onRetry}
        >
          <RefreshCw />
          {retryText ?? t('errorState.retry')}
        </Button>
      )}
    </div>
  )
}
