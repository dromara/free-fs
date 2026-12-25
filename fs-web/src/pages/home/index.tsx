import * as React from 'react'
import { useTranslation } from 'react-i18next'
import { useParams } from 'react-router-dom'
import type { HomeUsedBytesUnit } from '@/api/home'
import { ChartStorageGrowth } from './components/chart-storage-growth'
import { RecentFilesTable } from './components/recent-files-table'
import {
  buildCategoryShortcuts,
  CategoryShortcutLink,
} from './components/section-cards'
import { StorageOverviewCard } from './components/storage-usage-card'

export default function HomePage() {
  const { t } = useTranslation('home')
  const { slug = '' } = useParams<{ slug: string }>()
  const [homeStorageUnit, setHomeStorageUnit] =
    React.useState<HomeUsedBytesUnit>(2)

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
                className='min-h-[348px] min-w-0 lg:col-span-8'
              />
              <StorageOverviewCard
                storageUnit={homeStorageUnit}
                className='min-h-[348px] min-w-0 lg:col-span-4'
              />
            </div>
          </div>

          {/* 底部最近文件列表 */}
          <RecentFilesTable unit={homeStorageUnit} />
        </div>
      </div>
    </div>
  )
}
