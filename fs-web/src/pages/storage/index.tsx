import { type ChangeEvent, useMemo, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { useParams } from 'react-router-dom'
import { useQuery } from '@tanstack/react-query'
import {
  Cloud,
  Plus,
  RefreshCw,
  Search,
  X,
} from 'lucide-react'
import { getUserStorageSettings } from '@/api/storage'
import { cn } from '@/lib/utils'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import { RequirePermission } from '@/components/require-permission'
import { ErrorState } from '@/components/error-state'
import { CardGridSkeleton } from '@/components/loading-skeletons'
import { SidebarTrigger } from '@/components/ui/sidebar'
import { AddStorageModal } from './components/AddStorageModal'
import { StorageSettingCard } from './components/StorageSettingCard'
import {
  extractCardPreviewFields,
  parseConfigData,
  parseConfigScheme,
} from './components/storage-helpers'
import { StoragePlatformLogo } from './components/StoragePlatformLogo'

type StatusFilter = 'all' | 'enabled' | 'disabled'

export default function StoragePage() {
  const { t } = useTranslation('storage')
  const { t: tc } = useTranslation('common')
  const { slug } = useParams<{ slug: string }>()
  const [searchTerm, setSearchTerm] = useState('')
  const [statusFilter, setStatusFilter] = useState<StatusFilter>('all')
  const [sort, setSort] = useState<'asc' | 'desc'>('asc')
  const [addModalVisible, setAddModalVisible] = useState(false)

  const {
    data: userSettings = [],
    isLoading,
    isFetching,
    isError,
    refetch,
  } = useQuery({
    queryKey: ['userStorageSettings', slug],
    queryFn: getUserStorageSettings,
    staleTime: 30_000,
  })

  const activeSetting = useMemo(
    () => userSettings.find((item) => item.enabled === 1) ?? null,
    [userSettings]
  )

  const activePreview = useMemo(() => {
    if (!activeSetting) return null
    const schemes = parseConfigScheme(activeSetting.storagePlatform.configScheme)
    const data = parseConfigData(activeSetting.configData)
    const fields = extractCardPreviewFields(schemes, data)
    return { fields }
  }, [activeSetting])

  // 不修改原缓存数组；始终将运行中的主存储置顶，再按名称排序
  const filteredSettings = useMemo(() => {
    return [...userSettings]
      .filter((s) => {
        if (statusFilter === 'enabled' && s.enabled !== 1) return false
        if (statusFilter === 'disabled' && s.enabled === 1) return false
        if (!searchTerm.trim()) return true
        const keyword = searchTerm.trim().toLowerCase()
        return (
          s.storagePlatform.name.toLowerCase().includes(keyword) ||
          s.storagePlatform.identifier.toLowerCase().includes(keyword) ||
          (s.remark || '').toLowerCase().includes(keyword)
        )
      })
      .sort((a, b) => {
        if (a.enabled !== b.enabled) return b.enabled - a.enabled
        return sort === 'asc'
          ? a.storagePlatform.name.localeCompare(b.storagePlatform.name)
          : b.storagePlatform.name.localeCompare(a.storagePlatform.name)
      })
  }, [userSettings, statusFilter, searchTerm, sort])

  const handleSearch = (e: ChangeEvent<HTMLInputElement>) => {
    setSearchTerm(e.target.value)
  }

  const handleSortChange = (value: 'asc' | 'desc') => {
    setSort(value)
  }

  const hasActiveFilter = Boolean(searchTerm.trim()) || statusFilter !== 'all'

  const statusTabs: { value: StatusFilter; label: string }[] = [
    { value: 'all', label: t('page.filterAll') },
    { value: 'enabled', label: t('page.filterEnabled') },
    { value: 'disabled', label: t('page.filterDisabled') },
  ]

  return (
    <div className='flex h-full flex-col'>
      {/* 顶部标题与页面级动作栏 */}
      <div>
        <div className='flex w-full flex-wrap items-center justify-between gap-3 px-6 pt-5 pb-3'>
          <div className='flex min-w-0 items-center gap-3'>
            <SidebarTrigger className='md:hidden' />
            <div className='min-w-0'>
              <h1 className='text-xl font-semibold tracking-[-0.01em] text-foreground'>
                {t('page.title')}
              </h1>
              <p className='mt-0.5 text-xs text-muted-foreground'>
                {t('page.subtitle')}
              </p>
            </div>
          </div>

          <div className='flex items-center gap-2'>
            <Button
              variant='outline'
              size='sm'
              className='h-8 gap-1.5 text-compact'
              onClick={() => void refetch()}
              disabled={isFetching}
            >
              <RefreshCw
                className={cn('size-3.5', isFetching && 'animate-spin')}
              />
              <span>{tc('refresh')}</span>
            </Button>
            <RequirePermission code='storage:manage'>
              <Button
                size='sm'
                className='h-8'
                onClick={() => setAddModalVisible(true)}
              >
                <Plus className='size-3.5' />
                {t('page.add')}
              </Button>
            </RequirePermission>
          </div>
        </div>
      </div>

      {/* 主内容区 */}
      <div className='flex-1 overflow-auto'>
        <div className='w-full space-y-4 px-6 pt-2 pb-6'>
          {/* 当前运行中的主存储引擎状态条 */}
          {!isLoading && !isError && (
            <div className='flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-border/80 bg-card px-5 py-3.5 shadow-[var(--cast-card)]'>
              <div className='flex min-w-0 items-center gap-3.5'>
                <StoragePlatformLogo
                  identifier={
                    activeSetting?.storagePlatform.identifier ?? 'local'
                  }
                  name={activeSetting?.storagePlatform.name ?? 'Local'}
                  size='md'
                  className={cn(activeSetting && 'border-brand/30')}
                />
                <div className='min-w-0'>
                  <div className='flex flex-wrap items-center gap-2'>
                    <span className='text-xs text-muted-foreground'>
                      {t('page.activeBannerLabel')}
                    </span>
                    <span className='text-sm font-semibold text-foreground'>
                      {activeSetting
                        ? activeSetting.storagePlatform.name
                        : t('page.activeDefaultTitle')}
                    </span>
                    <Badge
                      variant='outline'
                      className='gap-1.5 rounded-full border-transparent bg-success-soft px-2 py-0 text-[11px] font-medium text-success-text'
                    >
                      <span className='size-1.5 rounded-full bg-success' />
                      {t('card.statusOn')}
                    </Badge>
                    {activeSetting?.remark && (
                      <span className='rounded-md bg-muted px-2 py-0.5 text-[11px] text-muted-foreground'>
                        {activeSetting.remark}
                      </span>
                    )}
                  </div>
                  <p className='mt-0.5 truncate text-xs text-muted-foreground'>
                    {activeSetting && activePreview?.fields.length
                      ? activePreview.fields
                          .map((f) => `${f.label}: ${f.value}`)
                          .join(' · ')
                      : t('page.activeDefaultDesc')}
                  </p>
                </div>
              </div>

              <div className='shrink-0 text-xs text-muted-foreground tabular-nums'>
                {t('page.configuredCount', { count: userSettings.length })}
              </div>
            </div>
          )}

          {/* 主配置列表卡片 */}
          <div className='overflow-hidden rounded-2xl border border-border/80 bg-card shadow-[var(--cast-card)]'>
            {/* 贴合式筛选栏 */}
            <div className='flex flex-wrap items-center justify-between gap-2.5 border-b border-border/70 px-4 py-3'>
              <div className='flex flex-1 flex-wrap items-center gap-2'>
                <div className='relative w-full sm:w-72'>
                  <Search className='pointer-events-none absolute top-1/2 left-2.5 size-3.5 -translate-y-1/2 text-muted-foreground' />
                  <Input
                    placeholder={t('page.searchPlaceholder')}
                    className='h-8 bg-background pr-7 pl-8 text-compact shadow-none'
                    value={searchTerm}
                    onChange={handleSearch}
                  />
                  {searchTerm ? (
                    <button
                      type='button'
                      aria-label={tc('close')}
                      onClick={() => setSearchTerm('')}
                      className='absolute top-1/2 right-2 -translate-y-1/2 rounded p-0.5 text-muted-foreground hover:text-foreground'
                    >
                      <X className='size-3.5' />
                    </button>
                  ) : null}
                </div>

                {/* 状态筛选 */}
                <div className='inline-flex h-8 items-center rounded-lg bg-muted/60 p-0.5'>
                  {statusTabs.map((tab) => {
                    const active = statusFilter === tab.value
                    return (
                      <button
                        key={tab.value}
                        type='button'
                        onClick={() => setStatusFilter(tab.value)}
                        className={cn(
                          'h-7 rounded-md px-2.5 text-xs font-medium transition-colors',
                          active
                            ? 'bg-card text-foreground shadow-xs'
                            : 'text-muted-foreground hover:text-foreground'
                        )}
                      >
                        {tab.label}
                      </button>
                    )
                  })}
                </div>

                <Select value={sort} onValueChange={handleSortChange}>
                  <SelectTrigger
                    size='sm'
                    className='h-8 w-24 bg-background text-xs'
                  >
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value='asc'>A → Z</SelectItem>
                    <SelectItem value='desc'>Z → A</SelectItem>
                  </SelectContent>
                </Select>

                {hasActiveFilter && (
                  <Button
                    type='button'
                    variant='ghost'
                    size='sm'
                    className='h-8 gap-1 px-2 text-xs text-muted-foreground hover:text-foreground'
                    onClick={() => {
                      setSearchTerm('')
                      setStatusFilter('all')
                    }}
                  >
                    <span>{tc('reset')}</span>
                    <X className='size-3.5' />
                  </Button>
                )}
              </div>
            </div>

            {/* 卡片网格区 */}
            <div className='p-5'>
              {isLoading ? (
                <CardGridSkeleton count={6} />
              ) : isError ? (
                <ErrorState onRetry={() => void refetch()} />
              ) : userSettings.length === 0 ? (
                <div className='flex flex-col items-center justify-center py-16 text-center'>
                  <div className='mb-4 flex size-12 items-center justify-center rounded-2xl bg-muted/70 text-muted-foreground'>
                    <Cloud className='size-6' strokeWidth={1.6} />
                  </div>
                  <h3 className='text-sm font-semibold text-foreground'>
                    {t('page.empty')}
                  </h3>
                  <p className='mt-1.5 max-w-md text-xs leading-relaxed text-muted-foreground'>
                    {t('page.emptyDesc')}
                  </p>
                  <RequirePermission code='storage:manage'>
                    <Button
                      size='sm'
                      className='mt-5 h-8'
                      onClick={() => setAddModalVisible(true)}
                    >
                      <Plus className='size-3.5' />
                      {t('page.addFirst')}
                    </Button>
                  </RequirePermission>
                </div>
              ) : filteredSettings.length === 0 ? (
                <div className='flex flex-col items-center justify-center py-14 text-center'>
                  <div className='mb-3 flex size-10 items-center justify-center rounded-xl bg-muted/70 text-muted-foreground'>
                    <Search className='size-4' />
                  </div>
                  <p className='text-sm font-medium text-foreground'>
                    {t('page.noMatch')}
                  </p>
                  <p className='mt-1 text-xs text-muted-foreground'>
                    {t('page.noMatchDesc')}
                  </p>
                  <Button
                    variant='outline'
                    size='sm'
                    className='mt-4 h-8 gap-1 text-xs'
                    onClick={() => {
                      setSearchTerm('')
                      setStatusFilter('all')
                    }}
                  >
                    <span>{tc('resetFilter')}</span>
                    <X className='size-3.5' />
                  </Button>
                </div>
              ) : (
                <ul className='grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3'>
                  {filteredSettings.map((setting) => (
                    <StorageSettingCard
                      key={setting.id}
                      setting={setting}
                      onRefresh={() => void refetch()}
                    />
                  ))}
                </ul>
              )}
            </div>
          </div>

          {!isLoading && !isError && filteredSettings.length > 0 && (
            <div className='px-1 text-compact text-muted-foreground tabular-nums'>
              {tc('listTotalItems', { count: filteredSettings.length })}
            </div>
          )}
        </div>
      </div>

      {/* 添加存储配置弹窗 */}
      <AddStorageModal
        open={addModalVisible}
        onOpenChange={setAddModalVisible}
        onSuccess={() => void refetch()}
      />
    </div>
  )
}
