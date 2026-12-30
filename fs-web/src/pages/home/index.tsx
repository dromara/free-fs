import * as React from 'react'
import { useTranslation } from 'react-i18next'
import { useParams } from 'react-router-dom'
import { keepPreviousData, useQuery } from '@tanstack/react-query'
import {
  getHomeInfo,
  HOME_INFO_REFETCH_INTERVAL_MS,
  type HomeUsedBytesDateType,
  type HomeUsedBytesUnit,
} from '@/api/home'
import { useIsMobile } from '@/hooks/use-mobile'
import { ChartStorageGrowth } from './components/chart-storage-growth'
import { RecentFilesTable } from './components/recent-files-table'
import {
  buildCategoryShortcuts,
  CategoryShortcutLink,
} from './components/section-cards'
import { StorageOverviewCard } from './components/storage-usage-card'

function timeRangeToDateType(range: string): HomeUsedBytesDateType {
  if (range === '30d') return 1
  if (range === '7d') return 2
  return 0
}

export default function HomePage() {
  const { t } = useTranslation('home')
  const { slug = '' } = useParams<{ slug: string }>()
  const isMobile = useIsMobile()
  const [homeStorageUnit, setHomeStorageUnit] =
    React.useState<HomeUsedBytesUnit>(2)
  const [timeRange, setTimeRange] = React.useState('90d')

  React.useEffect(() => {
    if (isMobile) {
      setTimeRange('7d')
    }
  }, [isMobile])

  // 首页统一单一数据源：切单位、切时间范围、切工作空间时左右两卡与最近文件完全同步且无闪烁
  const { data: homeData, isLoading, isError, refetch } = useQuery({
    queryKey: ['homeInfo', slug, timeRange, homeStorageUnit],
    queryFn: () =>
      getHomeInfo({
        unit: homeStorageUnit,
        dateType: timeRangeToDateType(timeRange),
      }),
    staleTime: 0,
    placeholderData: keepPreviousData,
    refetchInterval: HOME_INFO_REFETCH_INTERVAL_MS,
  })

  const categoryShortcuts = React.useMemo(
    () => buildCategoryShortcuts(slug, t),
    [slug, t]
  )

  return (
    <div className='flex flex-1 flex-col'>
      <div className='@container/main flex w-full flex-1 flex-col'>
        <div className='flex flex-col gap-5 py-4 md:gap-6 md:py-5'>
          {/* 顶部五分类快捷 Bento 栏 */}
          <div className='px-4 lg:px-6'>
            <div className='grid min-w-0 grid-cols-2 gap-2.5 sm:grid-cols-3 lg:grid-cols-5 lg:gap-3'>
              {categoryShortcuts.map((item) => (
                <CategoryShortcutLink key={item.href} {...item} />
              ))}
            </div>
          </div>

          {/* 中部核心 8:4 Bento 仪表盘（存储趋势 + 光学轨道存储概览） */}
          <div className='px-4 lg:px-6'>
            <div className='grid min-h-0 grid-cols-1 gap-4 lg:grid-cols-12 lg:items-stretch'>
              <ChartStorageGrowth
                unit={homeStorageUnit}
                onUnitChange={setHomeStorageUnit}
                timeRange={timeRange}
                onTimeRangeChange={setTimeRange}
                homeData={homeData}
                isLoading={isLoading}
                isError={isError}
                className='min-h-[348px] min-w-0 lg:col-span-8'
              />
              <StorageOverviewCard
                storageUnit={homeStorageUnit}
                homeData={homeData}
                isLoading={isLoading}
                isError={isError}
                className='min-h-[348px] min-w-0 lg:col-span-4'
              />
            </div>
          </div>

          {/* 底部最近文件列表 */}
          <RecentFilesTable
            homeData={homeData}
            isLoading={isLoading}
            isError={isError}
            onRetry={() => void refetch()}
          />
        </div>
      </div>
    </div>
  )
}
