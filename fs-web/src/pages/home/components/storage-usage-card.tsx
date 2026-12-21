import { ExternalLink } from 'lucide-react'
import { HardDrive } from 'kubai-icons-react/duotone'
import { useTranslation } from 'react-i18next'
import { useQuery } from '@tanstack/react-query'
import { Link, useParams } from 'react-router-dom'
import {
  getHomeInfo,
  HOME_INFO_REFETCH_INTERVAL_MS,
  type HomeUsedBytesUnit,
} from '@/api/home'
import { formatHomeStorageDisplay } from '@/utils/format'
import { Button } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
import { Skeleton } from '@/components/ui/skeleton'
import { cn } from '@/lib/utils'

/** 存储概览卡：克制清晰的数据层次，拒绝渐变字与装饰光斑 */
export function StorageOverviewCard({
  className,
  storageUnit,
}: {
  className?: string
  storageUnit: HomeUsedBytesUnit
}) {
  const { t } = useTranslation('home')
  const { slug } = useParams<{ slug: string }>()

  const { data, isLoading, isError } = useQuery({
    queryKey: ['homeInfo', 'summary', slug, storageUnit],
    queryFn: () => getHomeInfo({ unit: storageUnit }),
    staleTime: 30_000,
    refetchInterval: HOME_INFO_REFETCH_INTERVAL_MS,
  })

  const usedStorage = data?.usedStorage
  const unitLabel = data?.unit ?? ''

  if (isLoading) {
    return (
      <Card
        className={cn(
          'flex min-h-[220px] flex-col justify-between rounded-2xl border-border/60 bg-card p-5 shadow-[0_0_2px_0_rgba(145,158,171,0.2),0_12px_24px_-4px_rgba(145,158,171,0.1)] dark:shadow-none lg:min-h-0',
          className
        )}
      >
        <div className='space-y-4'>
          <div className='flex items-center justify-between'>
            <Skeleton className='h-4 w-20' />
            <Skeleton className='size-8 rounded-lg' />
          </div>
          <div className='space-y-2 pt-4'>
            <Skeleton className='h-8 w-32' />
            <Skeleton className='h-3.5 w-16' />
          </div>
        </div>
        <Skeleton className='h-8 w-full rounded-lg' />
      </Card>
    )
  }

  const displayValue =
    isError || usedStorage === undefined
      ? '—'
      : formatHomeStorageDisplay(usedStorage, unitLabel, storageUnit)

  return (
    <Card
      className={cn(
        'flex h-full min-h-0 min-w-0 flex-col justify-between rounded-2xl border-border/60 bg-card p-5 shadow-[0_0_2px_0_rgba(145,158,171,0.2),0_12px_24px_-4px_rgba(145,158,171,0.1)] dark:shadow-none lg:min-h-0',
        className
      )}
    >
      <div className='flex items-center justify-between gap-2'>
        <h3 className='text-[13px] font-medium text-muted-foreground'>
          {t('storageCard.title')}
        </h3>
        <span
          className='flex size-9 shrink-0 items-center justify-center rounded-xl bg-blue-500/10 text-blue-600 dark:bg-blue-400/15 dark:text-blue-400'
          aria-hidden
        >
          <HardDrive size={19} trigger='parent' />
        </span>
      </div>

      <div className='my-auto flex flex-col gap-1.5 py-5'>
        <span
          className='max-w-full break-all text-[26px] font-semibold leading-tight tracking-[-0.025em] text-foreground tabular-nums'
          title={displayValue === '—' ? undefined : displayValue}
        >
          {displayValue}
        </span>
        <span className='text-xs text-muted-foreground'>
          {t('storageCard.usedLabel')}
        </span>
      </div>

      <Button
        variant='secondary'
        className='h-8 w-full justify-between rounded-lg px-3 text-[12.5px] font-medium'
        asChild
      >
        <Link to={`/w/${slug}/storage`}>
          <span>{t('storageCard.manage')}</span>
          <ExternalLink className='size-3.5 text-muted-foreground' />
        </Link>
      </Button>
    </Card>
  )
}
