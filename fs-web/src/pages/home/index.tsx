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
      <div className='@container/main mx-auto flex w-full max-w-[1440px] flex-1 flex-col gap-2'>
        <div className='flex flex-col gap-5 py-4 md:gap-6 md:py-5'>
          <div className='px-4 lg:px-6'>
            <div className='flex flex-col gap-4'>
              <div className='grid min-h-0 grid-cols-1 gap-3.5 lg:grid-cols-6 lg:items-stretch'>
                <div className='grid min-w-0 grid-cols-2 gap-2.5 sm:grid-cols-3 lg:col-span-5 lg:row-start-1 lg:grid-cols-5 lg:gap-3'>
                  {categoryShortcuts.map((item) => (
                    <CategoryShortcutLink key={item.href} {...item} />
                  ))}
                </div>
                <ChartStorageGrowth
                  unit={homeStorageUnit}
                  onUnitChange={setHomeStorageUnit}
                  className='min-h-[340px] min-w-0 sm:min-h-[380px] lg:col-span-5 lg:row-start-2 lg:min-h-[340px]'
                />
                <div className='flex min-h-0 min-w-0 flex-col gap-3 lg:col-span-1 lg:col-start-6 lg:row-span-2 lg:row-start-1'>
                  <StorageOverviewCard
                    storageUnit={homeStorageUnit}
                    className='min-h-0 flex-1'
                  />
                </div>
              </div>
            </div>
          </div>
          <RecentFilesTable unit={homeStorageUnit} />
        </div>
      </div>
    </div>
  )
}
