import * as React from 'react'
import { useTranslation } from 'react-i18next'
import { useQuery } from '@tanstack/react-query'
import { Area, AreaChart, CartesianGrid, XAxis, YAxis } from 'recharts'
import {
  getHomeInfo,
  HOME_INFO_REFETCH_INTERVAL_MS,
  type HomeUsedBytesDateType,
  type HomeUsedBytesUnit,
} from '@/api/home'
import {
  formatHomeStorageDisplay,
  formatHomeStorageNumber,
} from '@/utils/format'
import { cn } from '@/lib/utils'
import { useIsMobile } from '@/hooks/use-mobile'
import {
  Card,
  CardAction,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card'
import {
  ChartContainer,
  ChartTooltip,
  ChartTooltipContent,
  type ChartConfig,
} from '@/components/ui/chart'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import { Skeleton } from '@/components/ui/skeleton'

const UNIT_LABELS: Record<HomeUsedBytesUnit, string> = {
  1: 'KB',
  2: 'MB',
  3: 'GB',
}

const Y_AXIS_WIDTH: Record<HomeUsedBytesUnit, number> = {
  1: 58,
  2: 48,
  3: 44,
}

function timeRangeToDateType(range: string): HomeUsedBytesDateType {
  if (range === '30d') return 1
  if (range === '7d') return 2
  return 0
}

/** 将 Y 轴最大值向上取整到整洁刻度（消除类似 16.072 的杂乱刻度） */
function getNiceCeiling(max: number): number {
  if (!Number.isFinite(max) || max <= 0) return 10
  const padded = max * 1.15
  const exponent = Math.floor(Math.log10(padded))
  const magnitude = Math.pow(10, exponent)
  const fraction = padded / magnitude
  let niceFraction: number
  if (fraction <= 1) niceFraction = 1
  else if (fraction <= 2) niceFraction = 2
  else if (fraction <= 2.5) niceFraction = 2.5
  else if (fraction <= 5) niceFraction = 5
  else niceFraction = 10
  return niceFraction * magnitude
}

type ChartAreaInteractiveProps = {
  className?: string
  /** 由首页提升状态，与存储概览等单位联动 */
  unit: HomeUsedBytesUnit
  onUnitChange: (unit: HomeUsedBytesUnit) => void
}

export function ChartAreaInteractive({
  className,
  unit,
  onUnitChange,
}: ChartAreaInteractiveProps) {
  const { t, i18n } = useTranslation('home')
  const isMobile = useIsMobile()
  const [timeRange, setTimeRange] = React.useState('90d')
  const dateLocale = i18n.language?.startsWith('zh') ? 'zh-CN' : 'en-US'

  React.useEffect(() => {
    if (isMobile) {
      setTimeRange('7d')
    }
  }, [isMobile])

  const { data: home, isLoading, isError } = useQuery({
    queryKey: ['homeInfo', 'chart', timeRange, unit],
    queryFn: () =>
      getHomeInfo({
        unit,
        dateType: timeRangeToDateType(timeRange),
      }),
    /** 切换单位/时间范围后需重新请求，避免命中旧缓存不发起网络请求 */
    staleTime: 0,
    refetchInterval: HOME_INFO_REFETCH_INTERVAL_MS,
  })

  const unitLabel = home?.unit ?? UNIT_LABELS[unit]

  const chartConfig = React.useMemo(
    () =>
      ({
        used: {
          label: t('chart.seriesLabel', { unit: unitLabel }),
          color: 'var(--chart-1)',
        },
      }) satisfies ChartConfig,
    [unitLabel, t]
  )

  const chartData = React.useMemo(() => {
    const rawList = home?.usedBytes
    if (!rawList?.length) return []
    return rawList.map((row) => ({
      date: row.date,
      used: Number(row.usedBytes),
    }))
  }, [home?.usedBytes])

  const maxUsed = React.useMemo(
    () => chartData.reduce((m, d) => Math.max(m, d.used), 0),
    [chartData]
  )

  const yCeiling = React.useMemo(() => getNiceCeiling(maxUsed), [maxUsed])

  const timeRangeOptions = React.useMemo(
    () => [
      { value: '90d', label: t('chart.range90d') },
      { value: '30d', label: t('chart.range30d') },
      { value: '7d', label: t('chart.range7d') },
    ],
    [t]
  )

  return (
    <Card
      className={cn(
        '@container/card flex h-full min-h-0 flex-col gap-3 rounded-xl border border-border bg-card py-5 shadow-[var(--cast-card)]',
        className
      )}
    >
      <CardHeader className='shrink-0 space-y-1 pb-0'>
        <div className='flex flex-wrap items-center gap-2.5'>
          <CardTitle className='text-sm font-semibold text-foreground'>
            {t('chart.title')}
          </CardTitle>
          {!isLoading && !isError && maxUsed > 0 ? (
            <span className='inline-flex items-center gap-1 rounded-full bg-brand-soft px-2 py-0.5 text-[11px] font-medium text-brand-text tabular-nums'>
              <span>{t('chart.peakLabel')}</span>
              <span>{formatHomeStorageDisplay(maxUsed, unitLabel, unit)}</span>
            </span>
          ) : null}
        </div>
        <CardDescription className='text-xs'>
          <span className='hidden @[540px]/card:block'>
            {t('chart.descDesktop', { unit: unitLabel })}
          </span>
          <span className='@[540px]/card:hidden'>
            {t('chart.descMobile')}
          </span>
        </CardDescription>
        <CardAction className='flex flex-wrap items-center justify-end gap-2'>
          {/* Apple / Linear 风格分段时间控制器 */}
          <div
            role='group'
            aria-label={t('chart.timeRangeAria')}
            className='hidden items-center rounded-lg border border-border/60 bg-muted/65 p-0.5 @[640px]/card:inline-flex'
          >
            {timeRangeOptions.map((opt) => {
              const active = timeRange === opt.value
              return (
                <button
                  key={opt.value}
                  type='button'
                  onClick={() => setTimeRange(opt.value)}
                  className={cn(
                    'h-7 rounded-md px-3 text-xs font-medium transition-[background-color,color,box-shadow] duration-150',
                    active
                      ? 'bg-card text-foreground shadow-xs'
                      : 'text-muted-foreground hover:text-foreground'
                  )}
                >
                  {opt.label}
                </button>
              )
            })}
          </div>

          <Select
            value={String(unit)}
            onValueChange={(v) =>
              onUnitChange(Number(v) as HomeUsedBytesUnit)
            }
          >
            <SelectTrigger
              className='h-8 w-20 shrink-0 rounded-lg bg-card text-xs font-medium'
              size='sm'
              aria-label={t('chart.unitAria')}
            >
              <SelectValue />
            </SelectTrigger>
            <SelectContent className='rounded-xl'>
              <SelectItem value='1' className='rounded-lg'>
                KB
              </SelectItem>
              <SelectItem value='2' className='rounded-lg'>
                MB
              </SelectItem>
              <SelectItem value='3' className='rounded-lg'>
                GB
              </SelectItem>
            </SelectContent>
          </Select>

          <Select value={timeRange} onValueChange={setTimeRange}>
            <SelectTrigger
              className='flex h-8 w-32 rounded-lg text-xs @[640px]/card:hidden'
              size='sm'
              aria-label={t('chart.timeRangeAria')}
            >
              <SelectValue placeholder={t('chart.range90d')} />
            </SelectTrigger>
            <SelectContent className='rounded-xl'>
              {timeRangeOptions.map((opt) => (
                <SelectItem
                  key={opt.value}
                  value={opt.value}
                  className='rounded-lg'
                >
                  {opt.label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </CardAction>
      </CardHeader>

      <CardContent className='flex min-h-0 flex-1 flex-col px-2 pb-1 pt-2 sm:px-5 sm:pb-2'>
        {isLoading ? (
          <Skeleton className='min-h-[220px] w-full flex-1 rounded-lg sm:min-h-[250px]' />
        ) : isError ? (
          <div className='flex min-h-[220px] flex-1 items-center justify-center rounded-lg border border-dashed text-sm text-muted-foreground sm:min-h-[250px]'>
            {t('chart.loadFailed')}
          </div>
        ) : chartData.length === 0 ? (
          <div className='flex min-h-[220px] flex-1 items-center justify-center rounded-lg border border-dashed text-sm text-muted-foreground sm:min-h-[250px]'>
            {t('chart.noData')}
          </div>
        ) : (
          <ChartContainer
            config={chartConfig}
            className='min-h-[220px] w-full flex-1 aspect-auto text-xs sm:min-h-[250px] [&_.recharts-responsive-container]:h-full'
          >
            <AreaChart
              data={chartData}
              margin={{ top: 10, right: 12, bottom: 0, left: 4 }}
            >
              <defs>
                <linearGradient id='fillUsed' x1='0' y1='0' x2='0' y2='1'>
                  <stop
                    offset='0%'
                    stopColor='var(--color-used)'
                    stopOpacity={0.28}
                  />
                  <stop
                    offset='85%'
                    stopColor='var(--color-used)'
                    stopOpacity={0.03}
                  />
                  <stop
                    offset='100%'
                    stopColor='var(--color-used)'
                    stopOpacity={0}
                  />
                </linearGradient>
              </defs>
              <CartesianGrid
                vertical={false}
                strokeDasharray='3 6'
                className='stroke-border/70'
              />
              <YAxis
                domain={[0, yCeiling]}
                tickCount={5}
                tickLine={false}
                axisLine={false}
                tickMargin={8}
                width={Y_AXIS_WIDTH[unit]}
                tickFormatter={(v) =>
                  typeof v === 'number'
                    ? formatHomeStorageNumber(v, unit)
                    : String(v)
                }
              />
              <XAxis
                dataKey='date'
                tickLine={false}
                axisLine={false}
                tickMargin={10}
                minTickGap={32}
                tickFormatter={(value) => {
                  const date = new Date(value)
                  return date.toLocaleDateString(dateLocale, {
                    month: 'short',
                    day: 'numeric',
                  })
                }}
              />
              <ChartTooltip
                cursor={{
                  stroke: 'var(--primary)',
                  strokeWidth: 1,
                  strokeDasharray: '4 4',
                  strokeOpacity: 0.45,
                }}
                content={
                  <ChartTooltipContent
                    labelFormatter={(value) => {
                      const d = new Date(value as string)
                      if (Number.isNaN(d.getTime())) return String(value)
                      return d.toLocaleDateString(dateLocale, {
                        month: 'short',
                        day: 'numeric',
                      })
                    }}
                    formatter={(value) => (
                      <div className='flex w-full items-center justify-between gap-3'>
                        <span className='text-muted-foreground'>
                          {t('chart.areaName')}
                        </span>
                        <span className='font-mono font-semibold tabular-nums text-foreground'>
                          {typeof value === 'number'
                            ? formatHomeStorageDisplay(value, unitLabel, unit)
                            : String(value)}
                        </span>
                      </div>
                    )}
                    indicator='dot'
                  />
                }
              />
              <Area
                name={t('chart.areaName')}
                dataKey='used'
                type='monotone'
                fill='url(#fillUsed)'
                stroke='var(--color-used)'
                strokeWidth={2}
                activeDot={{
                  r: 4.5,
                  strokeWidth: 2,
                  stroke: 'var(--card)',
                  fill: 'var(--color-used)',
                }}
              />
            </AreaChart>
          </ChartContainer>
        )}
      </CardContent>
    </Card>
  )
}
