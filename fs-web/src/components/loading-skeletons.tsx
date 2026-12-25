import { cn } from '@/lib/utils'
import { Skeleton } from '@/components/ui/skeleton'

const NAME_WIDTHS = ['w-44', 'w-32', 'w-52', 'w-36', 'w-48', 'w-40', 'w-56', 'w-28']

/** 文件网格视图骨架屏：与 FileGridView 列宽和 96px 舞台严格对齐 */
export function FileGridSkeleton({
  count = 12,
  className,
}: {
  count?: number
  className?: string
}) {
  return (
    <div
      className={cn(
        'grid grid-cols-[repeat(auto-fill,minmax(152px,1fr))] items-start gap-2',
        className
      )}
      aria-busy='true'
      aria-live='polite'
    >
      {Array.from({ length: count }).map((_, index) => (
        <div
          key={index}
          className='flex flex-col items-center rounded-xl px-3 pt-3 pb-3'
        >
          <div className='mb-2 flex h-24 items-center justify-center'>
            <Skeleton className='h-16 w-14 rounded-lg' />
          </div>
          <Skeleton className={cn('h-3.5 rounded', index % 2 === 0 ? 'w-24' : 'w-20')} />
          <Skeleton className='mt-1.5 h-3 w-20 rounded' />
        </div>
      ))}
    </div>
  )
}

/** 文件列表视图骨架屏：与 FileListView 36px 表头和 44px 行高严格对齐 */
export function FileListSkeleton({
  rows = 8,
  withCheckbox = true,
  className,
}: {
  rows?: number
  withCheckbox?: boolean
  className?: string
}) {
  return (
    <div className={cn('w-full', className)} aria-busy='true' aria-live='polite'>
      {/* 模拟 36px 表头 */}
      <div className='flex h-9 items-center border-b border-border/60 px-3'>
        {withCheckbox && (
          <div className='w-8 shrink-0'>
            <Skeleton className='size-4 rounded-sm' />
          </div>
        )}
        <div className='flex-1 px-3'>
          <Skeleton className='h-3 w-12' />
        </div>
        <div className='hidden w-28 px-3 sm:block'>
          <Skeleton className='h-3 w-10' />
        </div>
        <div className='hidden w-28 justify-end px-3 sm:flex'>
          <Skeleton className='h-3 w-10' />
        </div>
        <div className='hidden w-44 px-3 md:block'>
          <Skeleton className='h-3 w-16' />
        </div>
        <div className='w-10 shrink-0' />
      </div>

      {/* 模拟 44px 数据行 */}
      <div className='divide-y divide-border/40'>
        {Array.from({ length: rows }).map((_, index) => (
          <div key={index} className='flex h-11 items-center px-3'>
            {withCheckbox && (
              <div className='w-8 shrink-0'>
                <Skeleton className='size-4 rounded-sm' />
              </div>
            )}
            <div className='flex min-w-0 flex-1 items-center gap-2.5 px-3'>
              <Skeleton className='size-6 shrink-0 rounded' />
              <Skeleton
                className={cn(
                  'h-3.5 max-w-full',
                  NAME_WIDTHS[index % NAME_WIDTHS.length]
                )}
              />
            </div>
            <div className='hidden w-28 px-3 sm:block'>
              <Skeleton className='h-3 w-12' />
            </div>
            <div className='hidden w-28 justify-end px-3 sm:flex'>
              <Skeleton className='h-3 w-14' />
            </div>
            <div className='hidden w-44 px-3 md:block'>
              <Skeleton className='h-3 w-28' />
            </div>
            <div className='w-10 shrink-0' />
          </div>
        ))}
      </div>
    </div>
  )
}

/** 卡片网格骨架屏：用于云存储配置与文件收集管理页 */
export function CardGridSkeleton({
  count = 6,
  className,
}: {
  count?: number
  className?: string
}) {
  return (
    <div
      className={cn(
        'grid gap-4 md:grid-cols-2 lg:grid-cols-3',
        className
      )}
      aria-busy='true'
      aria-live='polite'
    >
      {Array.from({ length: count }).map((_, index) => (
        <div
          key={index}
          className='flex flex-col justify-between rounded-xl border border-border bg-card p-5'
        >
          <div className='mb-6 flex items-center justify-between'>
            <Skeleton className='size-10 rounded-xl' />
            <Skeleton className='h-5 w-14 rounded-md' />
          </div>
          <div className='space-y-2'>
            <Skeleton className='h-4 w-32' />
            <Skeleton className='h-3 w-24' />
            <Skeleton className='h-3 w-full' />
            <Skeleton className='h-3 w-4/5' />
          </div>
          <div className='mt-5 flex items-center justify-between border-t border-border/60 pt-3.5'>
            <Skeleton className='h-7 w-16 rounded-md' />
            <div className='flex items-center gap-2'>
              <Skeleton className='h-7 w-12 rounded-md' />
              <Skeleton className='h-7 w-12 rounded-md' />
            </div>
          </div>
        </div>
      ))}
    </div>
  )
}

/** 通用卡片包裹表格骨架屏：用于我的分享、回收站、设置列表 */
export function TableCardSkeleton({
  rows = 6,
  bordered = true,
  className,
}: {
  rows?: number
  bordered?: boolean
  className?: string
}) {
  return (
    <div
      className={cn(
        bordered && 'overflow-hidden rounded-xl border border-border bg-card',
        className
      )}
      aria-busy='true'
      aria-live='polite'
    >
      <div className='flex h-10 items-center gap-4 border-b border-border/60 bg-muted/40 px-4'>
        <Skeleton className='h-3 w-28' />
        <Skeleton className='h-3 w-20' />
        <Skeleton className='hidden h-3 w-24 sm:block' />
        <Skeleton className='ml-auto h-3 w-16' />
      </div>
      <div className='divide-y divide-border/50'>
        {Array.from({ length: rows }).map((_, index) => (
          <div key={index} className='flex h-12 items-center gap-4 px-4'>
            <Skeleton
              className={cn(
                'h-3.5',
                NAME_WIDTHS[index % NAME_WIDTHS.length]
              )}
            />
            <Skeleton className='h-3.5 w-16' />
            <Skeleton className='hidden h-3.5 w-24 sm:block' />
            <Skeleton className='ml-auto h-7 w-16 rounded-md' />
          </div>
        ))}
      </div>
    </div>
  )
}

/** 首页仪表盘骨架：严格镜像 HomePage 的 5 快捷卡 + 趋势图 + 右侧存储卡 + 最近文件表 */
export function HomePageSkeleton() {
  return (
    <div
      className='mx-auto flex w-full max-w-[1440px] flex-1 flex-col gap-5 px-4 py-4 md:gap-6 md:py-5 lg:px-6'
      aria-busy='true'
      aria-live='polite'
    >
      {/* 5 个全宽分类快捷卡 */}
      <div className='grid min-w-0 grid-cols-2 gap-2.5 sm:grid-cols-3 lg:grid-cols-5 lg:gap-3'>
        {Array.from({ length: 5 }).map((_, i) => (
          <div
            key={i}
            className='flex h-[74px] items-center gap-3 rounded-xl border border-border bg-card px-4'
          >
            <Skeleton className='size-10 shrink-0 rounded-xl' />
            <div className='space-y-1.5'>
              <Skeleton className='h-3.5 w-12' />
              <Skeleton className='h-2.5 w-20' />
            </div>
          </div>
        ))}
      </div>

      {/* 中部 8:4 Bento（存储趋势 + 光学轨道概览） */}
      <div className='grid min-h-0 grid-cols-1 gap-4 lg:grid-cols-12 lg:items-stretch'>
        <div className='flex min-h-[348px] flex-col justify-between rounded-xl border border-border bg-card p-5 lg:col-span-8'>
          <div className='flex items-center justify-between'>
            <div className='space-y-1.5'>
              <Skeleton className='h-4 w-28' />
              <Skeleton className='h-3 w-40' />
            </div>
            <div className='flex items-center gap-2'>
              <Skeleton className='h-8 w-44 rounded-lg' />
              <Skeleton className='h-8 w-20 rounded-lg' />
            </div>
          </div>
          <Skeleton className='mt-5 min-h-[220px] w-full flex-1 rounded-lg' />
        </div>

        <div className='flex min-h-[348px] flex-col justify-between rounded-xl border border-border bg-card p-5 lg:col-span-4'>
          <div className='flex items-center justify-between'>
            <Skeleton className='h-5 w-24' />
            <Skeleton className='h-5 w-16 rounded-full' />
          </div>
          <div className='my-auto flex items-center justify-center py-4'>
            <Skeleton className='size-[168px] rounded-full' />
          </div>
          <div className='space-y-2.5'>
            <div className='grid grid-cols-2 gap-2'>
              <Skeleton className='h-12 rounded-lg' />
              <Skeleton className='h-12 rounded-lg' />
            </div>
            <Skeleton className='h-9 w-full rounded-lg' />
          </div>
        </div>
      </div>

      {/* 最近文件表 */}
      <div>
        <div className='mb-3 flex items-center justify-between'>
          <Skeleton className='h-5 w-20' />
          <Skeleton className='h-4 w-14' />
        </div>
        <TableCardSkeleton rows={5} />
      </div>
    </div>
  )
}

/** 传输列表页骨架：严格镜像 TransferPage 的顶部标题 + 卡片内 Tab 栏 + 传输表 */
export function TransferPageSkeleton() {
  return (
    <div className='flex h-full flex-col bg-background' aria-busy='true' aria-live='polite'>
      <div className='flex items-center justify-between gap-4 px-6 pt-4 pb-2'>
        <Skeleton className='h-6 w-24' />
        <Skeleton className='size-8 rounded-md' />
      </div>
      <div className='flex-1 overflow-auto px-6 pt-3 pb-6'>
        <div className='flex min-h-[380px] flex-col overflow-hidden rounded-xl border border-border bg-card'>
          <div className='flex items-center gap-6 border-b border-border/60 px-5 py-3.5'>
            <Skeleton className='h-4 w-16' />
            <Skeleton className='h-4 w-16' />
            <Skeleton className='h-4 w-16' />
          </div>
          <div className='p-4'>
            <TableCardSkeleton rows={5} bordered={false} />
          </div>
        </div>
      </div>
    </div>
  )
}

/** 根据当前路由与 URL 参数自动匹配 1:1 对应的页面骨架（网格/列表/首页/存储/传输各自贴合） */
export function PageContentSkeleton({ className }: { className?: string }) {
  const pathname = typeof window !== 'undefined' ? window.location.pathname : ''
  const search = typeof window !== 'undefined' ? window.location.search : ''
  const params = new URLSearchParams(search)

  // 1. 首页仪表盘 (/w/:slug 或 /w/:slug/)
  if (/^\/w\/[^/]+\/?$/.test(pathname)) {
    return <HomePageSkeleton />
  }

  // 2. 传输列表 (/w/:slug/transfer)
  if (pathname.endsWith('/transfer')) {
    return <TransferPageSkeleton />
  }

  // 3. 云存储配置 (/w/:slug/storage)
  if (pathname.endsWith('/storage')) {
    return (
      <div className={cn('flex h-full flex-col bg-background', className)} aria-busy='true' aria-live='polite'>
        <div className='flex items-center justify-between gap-4 border-b border-border/60 px-6 py-3.5'>
          <Skeleton className='h-6 w-28' />
          <div className='flex items-center gap-2'>
            <Skeleton className='hidden h-8 w-48 rounded-md sm:block' />
            <Skeleton className='size-8 rounded-md' />
            <Skeleton className='h-8 w-24 rounded-md' />
          </div>
        </div>
        <div className='flex h-10 items-center border-b border-border/60 px-6'>
          <Skeleton className='h-3.5 w-14' />
        </div>
        <div className='flex-1 p-6'>
          <CardGridSkeleton count={6} />
        </div>
      </div>
    )
  }

  // 4. 文件管理 (/w/:slug/files) — 区分网格 / 列表 / 我的分享 / 回收站 / 收集
  const view = params.get('view')
  const viewMode = params.get('viewMode') || 'grid'

  if (view === 'collections') {
    return (
      <div className={cn('flex h-full flex-col bg-background', className)} aria-busy='true' aria-live='polite'>
        <div className='flex items-center justify-between gap-4 border-b border-border/60 px-6 py-3.5'>
          <div className='space-y-1.5'>
            <Skeleton className='h-6 w-24' />
            <Skeleton className='h-3 w-44' />
          </div>
          <div className='flex items-center gap-2'>
            <Skeleton className='hidden h-8 w-48 rounded-md sm:block' />
            <Skeleton className='h-8 w-28 rounded-md' />
            <Skeleton className='size-8 rounded-md' />
          </div>
        </div>
        <div className='flex-1 p-6'>
          <CardGridSkeleton count={6} />
        </div>
      </div>
    )
  }

  if (view === 'shares' || view === 'recycle') {
    return (
      <div className={cn('flex h-full flex-col bg-background', className)} aria-busy='true' aria-live='polite'>
        <div className='flex items-center justify-between gap-4 border-b border-border/60 px-6 py-3.5'>
          <Skeleton className='h-6 w-24' />
          <div className='flex items-center gap-2'>
            <Skeleton className='hidden h-8 w-48 rounded-md sm:block' />
            <Skeleton className='h-8 w-24 rounded-md' />
          </div>
        </div>
        <div className='flex h-10 items-center border-b border-border/60 px-6'>
          <Skeleton className='h-3.5 w-16' />
        </div>
        <div className='flex-1 px-6 pt-5 pb-6'>
          <TableCardSkeleton rows={6} />
        </div>
      </div>
    )
  }

  return (
    <div
      className={cn('flex h-full flex-col bg-background', className)}
      aria-busy='true'
      aria-live='polite'
    >
      <div className='flex items-center justify-between gap-4 border-b border-border/60 px-6 py-3.5'>
        <Skeleton className='h-6 w-28' />
        <div className='flex items-center gap-2'>
          <Skeleton className='hidden h-8 w-48 rounded-md sm:block' />
          <Skeleton className='size-8 rounded-md' />
          <Skeleton className='h-8 w-24 rounded-md' />
          <Skeleton className='h-8 w-24 rounded-md' />
        </div>
      </div>
      <div className='flex h-10 items-center justify-between border-b border-border/60 px-6'>
        <Skeleton className='h-3.5 w-16' />
        <div className='flex items-center gap-2'>
          <Skeleton className='h-6 w-20 rounded-md' />
          <Skeleton className='h-6 w-14 rounded-md' />
        </div>
      </div>
      <div className='flex-1 p-6'>
        {viewMode === 'list' ? (
          <FileListSkeleton rows={7} />
        ) : (
          <FileGridSkeleton count={12} />
        )}
      </div>
    </div>
  )
}

/** 整页应用壳骨架：像素级对齐真实 Sidebar 宽度（14.5rem / compact 5.5rem），消除 F5 晃动 */
export function AppShellSkeleton() {
  const isCompact =
    typeof window !== 'undefined' &&
    localStorage.getItem('app-layout') === 'compact'

  return (
    <div
      className='flex h-svh w-full overflow-hidden bg-background'
      aria-busy='true'
      aria-live='polite'
    >
      {/* 左侧雾灰侧栏骨架（与 Sidebar SIDEBAR_WIDTH=14.5rem / SIDEBAR_WIDTH_ICON=5.5rem 严格一致） */}
      <aside
        className={cn(
          'hidden shrink-0 flex-col border-r border-sidebar-border bg-sidebar md:flex',
          isCompact ? 'w-[5.5rem] items-center p-2' : 'w-[14.5rem] p-2'
        )}
      >
        {isCompact ? (
          <>
            <Skeleton className='mt-2 mb-4 size-8 rounded-lg' />
            <div className='flex flex-1 flex-col items-center gap-3 pt-2'>
              <Skeleton className='size-12 rounded-lg' />
              <Skeleton className='size-12 rounded-lg' />
              <Skeleton className='size-12 rounded-lg' />
            </div>
            <div className='flex flex-col items-center gap-2 pb-2'>
              <Skeleton className='size-10 rounded-lg' />
              <Skeleton className='size-10 rounded-full' />
            </div>
          </>
        ) : (
          <>
            {/* 工作空间切换器 */}
            <div className='mb-3 flex items-center gap-2.5 px-2 py-2'>
              <Skeleton className='size-8 shrink-0 rounded-lg' />
              <Skeleton className='h-4 flex-1' />
            </div>

            {/* 导航分组 */}
            <div className='flex-1 space-y-5 px-2 pt-2'>
              <div className='space-y-1.5'>
                <Skeleton className='mb-2 h-3 w-12' />
                <Skeleton className='h-8 w-full rounded-md' />
                <Skeleton className='h-8 w-full rounded-md' />
              </div>
              <div className='space-y-1.5'>
                <Skeleton className='mb-2 h-3 w-14' />
                <Skeleton className='h-8 w-full rounded-md' />
                <Skeleton className='h-8 w-full rounded-md' />
                <Skeleton className='h-8 w-full rounded-md' />
              </div>
            </div>

            {/* 底部设置与用户 */}
            <div className='space-y-2 border-t border-sidebar-border/60 px-2 pt-3 pb-1'>
              <div className='flex items-center justify-between gap-2'>
                <Skeleton className='h-8 flex-1 rounded-md' />
                <Skeleton className='size-8 rounded-md' />
              </div>
              <div className='flex items-center gap-2.5 pt-1'>
                <Skeleton className='size-8 shrink-0 rounded-lg' />
                <div className='flex-1 space-y-1.5'>
                  <Skeleton className='h-3.5 w-20' />
                  <Skeleton className='h-3 w-28' />
                </div>
              </div>
            </div>
          </>
        )}
      </aside>

      {/* 右侧主区域骨架（顶栏与 Header 一致，静止时无底线） */}
      <div className='flex min-w-0 flex-1 flex-col'>
        <header className='flex h-14 shrink-0 items-center gap-3 px-4'>
          <Skeleton className='size-7 rounded-md' />
          <Skeleton className='h-8 w-60 rounded-lg' />
        </header>
        <div className='min-h-0 flex-1'>
          <PageContentSkeleton />
        </div>
      </div>
    </div>
  )
}
