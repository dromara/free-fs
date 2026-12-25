import { ArrowUpRight, Files, Layers } from 'lucide-react'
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
import { Card } from '@/components/ui/card'
import { Skeleton } from '@/components/ui/skeleton'
import { cn } from '@/lib/utils'

const UNIT_FALLBACK: Record<HomeUsedBytesUnit, string> = {
  1: 'KB',
  2: 'MB',
  3: 'GB',
}

/** 48 刻度外环坐标（纯静态几何，零运行时分配） */
const DIAL_TICKS = Array.from({ length: 48 }, (_, i) => {
  const angle = (i / 48) * Math.PI * 2 - Math.PI / 2
  const isMajor = i % 6 === 0
  const rInner = isMajor ? 74 : 76.5
  const rOuter = 80
  return {
    x1: 90 + Math.cos(angle) * rInner,
    y1: 90 + Math.sin(angle) * rInner,
    x2: 90 + Math.cos(angle) * rOuter,
    y2: 90 + Math.sin(angle) * rOuter,
    isMajor,
  }
})

/**
 * 首页存储概览主角卡：
 * 100% 遵循明暗双主题语义 Surface（亮色纯净光学白+钴蓝微光，暗色深邃黑曜石+钴蓝辉光），
 * 内置精密 SVG 光学轨道表盘与真实遥测指标。
 */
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
  const unitLabel = data?.unit || UNIT_FALLBACK[storageUnit]
  const recentCount = data?.recentFiles?.length ?? 0

  if (isLoading) {
    return (
      <Card
        className={cn(
          'flex h-full min-h-[348px] flex-col justify-between rounded-xl border border-border bg-card p-5 shadow-[var(--cast-card)]',
          className
        )}
      >
        <div className='flex items-center justify-between'>
          <Skeleton className='h-4 w-24' />
          <Skeleton className='h-6 w-16 rounded-full' />
        </div>
        <div className='my-auto flex flex-col items-center justify-center py-4'>
          <Skeleton className='size-[168px] rounded-full' />
        </div>
        <div className='space-y-3'>
          <div className='grid grid-cols-2 gap-2.5'>
            <Skeleton className='h-12 rounded-lg' />
            <Skeleton className='h-12 rounded-lg' />
          </div>
          <Skeleton className='h-9 w-full rounded-lg' />
        </div>
      </Card>
    )
  }

  const displayValue =
    isError || usedStorage === undefined
      ? '—'
      : formatHomeStorageDisplay(usedStorage, unitLabel, storageUnit)

  // 将数值和单位拆分以呈现更精致的排版层级
  const [numericPart, unitPart] =
    displayValue === '—' ? ['—', ''] : displayValue.split(/\s+/)

  // 基于当前存储量级的视觉进度弧（保证有数据时至少呈现优雅的 38%~78% 弧度，避免死板）
  const hasUsage = typeof usedStorage === 'number' && usedStorage > 0
  const circumference = 2 * Math.PI * 63
  const arcRatio = !hasUsage
    ? 0.08
    : Math.min(0.82, Math.max(0.32, Math.log10(usedStorage + 10) / 4.2))
  const dashOffset = circumference * (1 - arcRatio)

  return (
    <Card
      className={cn(
        'group relative flex h-full min-h-[348px] min-w-0 flex-col justify-between overflow-hidden rounded-xl border border-border bg-card p-5 shadow-[var(--cast-card)] transition-[border-color,box-shadow] duration-200 hover:border-primary/25 hover:shadow-[var(--cast-raised)]',
        className
      )}
    >
      {/* 主题自适应背景氛围光 + 极细光学点阵（明暗双主题自然融合） */}
      <div
        aria-hidden
        className='pointer-events-none absolute -top-20 -right-16 size-56 rounded-full bg-primary/[0.08] blur-3xl dark:bg-primary/[0.16]'
      />
      <div
        aria-hidden
        className='pointer-events-none absolute inset-0 opacity-60 dark:opacity-35'
        style={{
          backgroundImage:
            'radial-gradient(color-mix(in srgb, var(--primary) 16%, transparent) 1px, transparent 1px)',
          backgroundSize: '20px 20px',
          maskImage:
            'radial-gradient(ellipse 85% 65% at 80% 10%, #000 0%, transparent 75%)',
          WebkitMaskImage:
            'radial-gradient(ellipse 85% 65% at 80% 10%, #000 0%, transparent 75%)',
        }}
      />

      {/* 顶部标题与在线状态胶囊 */}
      <div className='relative z-10 flex items-center justify-between gap-2'>
        <div className='flex items-center gap-2.5'>
          <span
            className='flex size-8 shrink-0 items-center justify-center rounded-lg bg-brand-soft text-brand-text ring-1 ring-inset ring-primary/15'
            aria-hidden
          >
            <HardDrive size={17} trigger='parent' />
          </span>
          <h3 className='text-sm font-semibold text-foreground'>
            {t('storageCard.title')}
          </h3>
        </div>

        <span className='inline-flex items-center gap-1.5 rounded-full border border-border/80 bg-muted/60 px-2.5 py-0.5 text-[11px] font-medium text-muted-foreground'>
          <span className='size-1.5 rounded-full bg-emerald-500 shadow-[0_0_6px_rgba(16,185,129,0.65)]' />
          {t('storageCard.statusLive')}
        </span>
      </div>

      {/* 中央精密 SVG 光学轨道表盘 */}
      <div className='relative z-10 my-2 flex flex-1 items-center justify-center'>
        <div className='relative flex size-[176px] items-center justify-center'>
          <svg
            viewBox='0 0 180 180'
            className='size-full overflow-visible'
            aria-hidden
          >
            <defs>
              <linearGradient
                id='storageOrbitalArc'
                x1='0%'
                y1='0%'
                x2='100%'
                y2='100%'
              >
                <stop offset='0%' stopColor='var(--primary)' />
                <stop offset='100%' stopColor='var(--muted-foreground)' />
              </linearGradient>
              <linearGradient
                id='storageSweepArc'
                x1='0%'
                y1='0%'
                x2='100%'
                y2='0%'
              >
                <stop offset='0%' stopColor='var(--foreground)' stopOpacity='0' />
                <stop
                  offset='100%'
                  stopColor='var(--foreground)'
                  stopOpacity='0.45'
                />
              </linearGradient>
            </defs>

            {/* 48 精密外刻度 */}
            <g className='stroke-border dark:stroke-white/15'>
              {DIAL_TICKS.map((tick, idx) => (
                <line
                  key={idx}
                  x1={tick.x1}
                  y1={tick.y1}
                  x2={tick.x2}
                  y2={tick.y2}
                  strokeWidth={tick.isMajor ? 1.5 : 1}
                  strokeLinecap='round'
                  className={
                    tick.isMajor ? 'stroke-primary/40 dark:stroke-primary/50' : ''
                  }
                />
              ))}
            </g>

            {/* 底部轨道底环 */}
            <circle
              cx='90'
              cy='90'
              r='63'
              fill='none'
              strokeWidth='7'
              className='stroke-muted dark:stroke-white/[0.07]'
            />

            {/* 缓慢旋转的光学扫描微弧 */}
            <g className='origin-center animate-[spin_18s_linear_infinite]'>
              <circle
                cx='90'
                cy='90'
                r='54'
                fill='none'
                stroke='url(#storageSweepArc)'
                strokeWidth='1.5'
                strokeDasharray='56 290'
                strokeLinecap='round'
              />
            </g>

            {/* 主光学用量弧 */}
            <circle
              cx='90'
              cy='90'
              r='63'
              fill='none'
              stroke='url(#storageOrbitalArc)'
              strokeWidth='7'
              strokeLinecap='round'
              strokeDasharray={circumference}
              strokeDashoffset={dashOffset}
              transform='rotate(-90 90 90)'
              className='transition-[stroke-dashoffset] duration-700 ease-out'
            />
          </svg>

          {/* 表盘中心读数 */}
          <div className='pointer-events-none absolute inset-0 flex flex-col items-center justify-center px-5 text-center'>
            <div
              className='flex max-w-full items-baseline justify-center gap-1'
              title={displayValue === '—' ? undefined : displayValue}
            >
              <span className='truncate text-2xl leading-none font-semibold tracking-[-0.02em] text-foreground tabular-nums'>
                {numericPart}
              </span>
              {unitPart ? (
                <span className='text-xs font-semibold text-brand-text'>
                  {unitPart}
                </span>
              ) : null}
            </div>
            <span className='mt-1.5 text-[11px] font-medium text-muted-foreground'>
              {t('storageCard.usedLabel')}
            </span>
          </div>
        </div>
      </div>

      {/* 底部遥测双芯片 + 管理入口 */}
      <div className='relative z-10 flex flex-col gap-3'>
        <div className='grid grid-cols-2 gap-2'>
          <div className='flex items-center gap-2.5 rounded-lg border border-border/70 bg-muted/40 px-3 py-2'>
            <Files className='size-3.5 shrink-0 text-muted-foreground' />
            <div className='min-w-0'>
              <div className='text-[10px] text-muted-foreground'>
                {t('storageCard.recentCountLabel')}
              </div>
              <div className='truncate text-xs font-semibold text-foreground tabular-nums'>
                {recentCount} {t('storageCard.recentCountUnit')}
              </div>
            </div>
          </div>

          <div className='flex items-center gap-2.5 rounded-lg border border-border/70 bg-muted/40 px-3 py-2'>
            <Layers className='size-3.5 shrink-0 text-muted-foreground' />
            <div className='min-w-0'>
              <div className='text-[10px] text-muted-foreground'>
                {t('storageCard.unitLabel')}
              </div>
              <div className='truncate font-mono text-xs font-semibold text-foreground'>
                {unitLabel}
              </div>
            </div>
          </div>
        </div>

        <Link
          to={`/w/${slug}/storage`}
          className='inline-flex h-9 w-full items-center justify-between rounded-lg bg-brand-soft px-3.5 text-compact font-medium text-brand-text transition-colors duration-150 hover:bg-primary hover:text-primary-foreground focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none'
        >
          <span>{t('storageCard.manage')}</span>
          <ArrowUpRight className='size-4 transition-transform duration-150 group-hover:translate-x-0.5 group-hover:-translate-y-0.5' />
        </Link>
      </div>
    </Card>
  )
}
