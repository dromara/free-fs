import { useEffect, useMemo, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { useTransferStore } from '@/store/transfer'
import {
  CheckCircle2,
  Download,
  Pause,
  Play,
  RefreshCw,
  Search,
  SlidersHorizontal,
  Trash2,
  UploadCloud,
  X,
} from 'lucide-react'
import { toast } from 'sonner'
import { cn } from '@/lib/utils'
import { formatFileSize } from '@/utils/format'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Progress } from '@/components/ui/progress'
import { ErrorState } from '@/components/error-state'
import { TableCardSkeleton } from '@/components/loading-skeletons'
import { SidebarTrigger } from '@/components/ui/sidebar'
import TransferTable, { formatTransferSpeed } from './components/TransferTable'
import TransferSettingModal from './components/TransferSettingModal'

type TransferTab = 'uploading' | 'downloading' | 'completed'

export default function TransferPage() {
  const { t } = useTranslation('transfer')
  const { t: tc } = useTranslation('common')
  const [activeTab, setActiveTab] = useState<TransferTab>('uploading')
  const [searchTerm, setSearchTerm] = useState('')
  const [settingOpen, setSettingOpen] = useState(false)
  const [loading, setLoading] = useState(false)
  const [refreshing, setRefreshing] = useState(false)
  const [loadError, setLoadError] = useState(false)
  const reselectInputRef = useRef<HTMLInputElement | null>(null)
  const pendingReselectRef = useRef<{
    taskId: string
    mode: 'resume' | 'retry'
  } | null>(null)

  // 直接订阅 tasks Map 引用与稳定 action，避免 useShallow 包装导致的状态更新漏订阅
  const tasks = useTransferStore((state) => state.tasks)
  const syncTasks = useTransferStore((state) => state.syncTasks)
  const pauseTask = useTransferStore((state) => state.pauseTask)
  const resumeTask = useTransferStore((state) => state.resumeTask)
  const resumeTaskWithFile = useTransferStore(
    (state) => state.resumeTaskWithFile
  )
  const cancelTask = useTransferStore((state) => state.cancelTask)
  const retryTask = useTransferStore((state) => state.retryTask)
  const clearCompletedTasks = useTransferStore(
    (state) => state.clearCompletedTasks
  )
  const sseConnected = useTransferStore((state) => state.sseConnected)

  const allTasks = Array.from(tasks.values())

  const uploadingTasks = allTasks.filter(
    (task) =>
      task.taskType !== 'download' &&
      [
        'idle',
        'initialized',
        'checking',
        'uploading',
        'paused',
        'merging',
      ].includes(task.status)
  )
  const downloadingTasks = allTasks.filter(
    (task) =>
      task.taskType === 'download' &&
      ['idle', 'initialized', 'downloading', 'paused'].includes(task.status)
  )
  const completedTasks = allTasks
    .filter((task) =>
      ['completed', 'failed', 'cancelled'].includes(task.status)
    )
    .sort((a, b) => {
      const timeA = a.completedAt ?? a.updatedAt ?? a.createdAt ?? 0
      const timeB = b.completedAt ?? b.updatedAt ?? b.createdAt ?? 0
      return timeB - timeA
    })

  const rawDisplayTasks =
    activeTab === 'uploading'
      ? uploadingTasks
      : activeTab === 'downloading'
        ? downloadingTasks
        : completedTasks

  const currentDisplayTasks = useMemo(() => {
    const q = searchTerm.trim().toLowerCase()
    if (!q) return rawDisplayTasks
    return rawDisplayTasks.filter((task) =>
      task.fileName.toLowerCase().includes(q)
    )
  }, [rawDisplayTasks, searchTerm])

  const activeQueueTasks =
    activeTab === 'downloading' ? downloadingTasks : uploadingTasks

  // 聚合当前标签页的实时传输遥测数据（上传中 / 下载中）
  const telemetry = useMemo(() => {
    if (activeTab === 'completed') return null
    if (activeQueueTasks.length === 0) return null
    let activeCount = 0
    let pausedCount = 0
    let totalBytes = 0
    let uploadedBytes = 0
    let totalSpeed = 0

    for (const task of activeQueueTasks) {
      totalBytes += task.fileSize || 0
      uploadedBytes += task.uploadedBytes || 0
      if (task.status === 'paused') {
        pausedCount += 1
      } else {
        activeCount += 1
        totalSpeed += task.speed || 0
      }
    }

    const overallPercent =
      totalBytes > 0
        ? Math.min(100, Math.round((uploadedBytes / totalBytes) * 100))
        : 0

    return {
      isDownload: activeTab === 'downloading',
      activeCount,
      pausedCount,
      totalBytes,
      uploadedBytes,
      totalSpeed,
      overallPercent,
    }
  }, [activeQueueTasks, activeTab])

  const hasActiveQueueRunning = activeQueueTasks.some(
    (task) => task.status === 'uploading' || task.status === 'downloading'
  )
  const hasPausedQueue = activeQueueTasks.some(
    (task) => task.status === 'paused'
  )

  // 页面进入及 SSE 恢复时无条件同步一次任务列表（不再被 sseConnected=false 阻塞）
  useEffect(() => {
    const initTransfer = async () => {
      const hasCachedTasks = useTransferStore.getState().tasks.size > 0
      setLoading(!hasCachedTasks)
      setLoadError(false)
      try {
        await syncTasks()
      } catch (error) {
        console.error('获取传输列表失败:', error)
        if (!hasCachedTasks) setLoadError(true)
      } finally {
        setLoading(false)
      }
    }

    void initTransfer()
  }, [sseConnected, syncTasks])

  useEffect(() => {
    if (activeTab === 'completed') {
      const refreshData = async () => {
        const hasCachedTasks = useTransferStore.getState().tasks.size > 0
        setLoading(!hasCachedTasks)
        try {
          await syncTasks()
        } catch (error) {
          console.error('刷新数据失败:', error)
        } finally {
          setLoading(false)
        }
      }
      void refreshData()
    }
  }, [activeTab, syncTasks])

  const handleRefresh = async () => {
    setRefreshing(true)
    try {
      await syncTasks()
    } catch (error) {
      console.error('刷新数据失败:', error)
    } finally {
      setRefreshing(false)
    }
  }

  const handlePause = async (taskId: string) => {
    try {
      await pauseTask(taskId)
      toast.success(t('page.toastPause'))
    } catch (error) {
      if (error instanceof Error && !(error as any).handled) {
        toast.error(error.message)
      }
    }
  }

  const handleResume = async (taskId: string) => {
    try {
      await resumeTask(taskId)
      toast.success(t('page.toastResume'))
    } catch (error) {
      if ((error as any)?.code === 'NEED_RESELECT_FILE') {
        pendingReselectRef.current = { taskId, mode: 'resume' }
        toast.info('请选择原文件以从断点继续上传')
        reselectInputRef.current?.click()
        return
      }
      if (error instanceof Error && !(error as any).handled) {
        toast.error(error.message)
      }
    }
  }

  const handlePauseAll = async () => {
    const targets = activeQueueTasks.filter(
      (task) => task.status === 'uploading' || task.status === 'downloading'
    )
    await Promise.allSettled(targets.map((task) => pauseTask(task.taskId)))
    if (targets.length > 0) {
      toast.success(t('page.toastPause'))
    }
  }

  const handleResumeAll = async () => {
    const targets = activeQueueTasks.filter((task) => task.status === 'paused')
    for (const task of targets) {
      await handleResume(task.taskId)
    }
  }

  const handleCancel = async (taskId: string) => {
    try {
      await cancelTask(taskId)
      toast.success(t('page.toastCancel'))
    } catch (error) {
      if (error instanceof Error && !(error as any).handled) {
        toast.error(error.message)
      }
    }
  }

  const handleRetry = async (taskId: string) => {
    try {
      await retryTask(taskId)
      toast.success(t('page.toastRetry'))
    } catch (error) {
      if ((error as any)?.code === 'NEED_RESELECT_FILE') {
        pendingReselectRef.current = { taskId, mode: 'retry' }
        toast.info('请选择原文件以重新上传')
        reselectInputRef.current?.click()
        return
      }
      if (error instanceof Error && !(error as any).handled) {
        toast.error(error.message)
      }
    }
  }

  const handleReselectFileChange = async (
    event: React.ChangeEvent<HTMLInputElement>
  ) => {
    const file = event.target.files?.[0]
    event.target.value = ''
    const pending = pendingReselectRef.current
    pendingReselectRef.current = null
    if (!file || !pending) return

    try {
      if (pending.mode === 'resume') {
        await resumeTaskWithFile(pending.taskId, file)
        toast.success(t('page.toastResume'))
      } else {
        await retryTask(pending.taskId, file)
        toast.success(t('page.toastRetry'))
      }
    } catch (error) {
      if (error instanceof Error && !(error as any).handled) {
        toast.error(error.message)
      }
    }
  }

  const handleClearCompleted = async () => {
    if (completedTasks.length === 0) {
      toast.warning(t('page.toastClearWarn'))
      return
    }

    await clearCompletedTasks()
    toast.success(t('page.toastClearOk'))
  }

  const tabItems: { value: TransferTab; label: string; count: number }[] = [
    {
      value: 'uploading',
      label: t('page.tabUploading'),
      count: uploadingTasks.length,
    },
    {
      value: 'downloading',
      label: t('page.tabDownloading'),
      count: downloadingTasks.length,
    },
    {
      value: 'completed',
      label: t('page.tabCompleted'),
      count: completedTasks.length,
    },
  ]

  const EmptyIcon =
    activeTab === 'uploading'
      ? UploadCloud
      : activeTab === 'downloading'
        ? Download
        : CheckCircle2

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
              onClick={() => setSettingOpen(true)}
            >
              <SlidersHorizontal className='size-3.5' />
              <span>{t('settings.title')}</span>
            </Button>
            <Button
              variant='outline'
              size='sm'
              className='h-8 gap-1.5 text-compact'
              onClick={() => void handleRefresh()}
              disabled={refreshing}
            >
              <RefreshCw
                className={cn('size-3.5', refreshing && 'animate-spin')}
              />
              <span>{tc('refresh')}</span>
            </Button>

            {(activeTab === 'uploading' || activeTab === 'downloading') &&
              hasActiveQueueRunning && (
                <Button
                  variant='outline'
                  size='sm'
                  className='h-8 gap-1.5 text-compact'
                  onClick={() => void handlePauseAll()}
                >
                  <Pause className='size-3.5' />
                  <span>{t('page.pauseAll')}</span>
                </Button>
              )}

            {(activeTab === 'uploading' || activeTab === 'downloading') &&
              !hasActiveQueueRunning &&
              hasPausedQueue && (
                <Button
                  size='sm'
                  className='h-8 gap-1.5 text-compact'
                  onClick={() => void handleResumeAll()}
                >
                  <Play className='size-3.5' />
                  <span>{t('page.resumeAll')}</span>
                </Button>
              )}

            {activeTab === 'completed' && completedTasks.length > 0 && (
              <Button
                variant='outline'
                size='sm'
                className='h-8 gap-1.5 text-compact text-destructive hover:bg-danger-soft hover:text-danger-text'
                onClick={() => void handleClearCompleted()}
              >
                <Trash2 className='size-3.5' />
                <span>{t('page.clearAll')}</span>
              </Button>
            )}
          </div>
        </div>
      </div>

      {/* 主内容区域 */}
      <div className='flex-1 overflow-auto'>
        <div className='w-full space-y-4 px-6 pt-2 pb-6'>
          {/* 实时传输遥测概览条（仅在存在上传队列时出现） */}
          {telemetry && (
            <div className='flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-border/80 bg-card px-5 py-3.5 shadow-[var(--cast-card)]'>
              <div className='flex min-w-0 items-center gap-3.5'>
                <div
                  className={cn(
                    'flex size-10 shrink-0 items-center justify-center rounded-xl',
                    telemetry.activeCount > 0
                      ? 'bg-brand-soft text-brand'
                      : 'bg-warning-soft text-warning-text'
                  )}
                >
                  {telemetry.activeCount > 0 ? (
                    telemetry.isDownload ? (
                      <Download className='size-[18px]' strokeWidth={1.85} />
                    ) : (
                      <UploadCloud className='size-[18px]' strokeWidth={1.85} />
                    )
                  ) : (
                    <Pause className='size-[18px]' strokeWidth={1.85} />
                  )}
                </div>
                <div className='min-w-0'>
                  <div className='flex flex-wrap items-center gap-2'>
                    <span className='text-sm font-semibold text-foreground'>
                      {telemetry.activeCount > 0
                        ? telemetry.isDownload
                          ? t('page.activeDownloadSummary', {
                              count: telemetry.activeCount,
                            })
                          : t('page.activeSummary', {
                              uploading: telemetry.activeCount,
                            })
                        : telemetry.isDownload
                          ? t('page.allDownloadPausedSummary', {
                              paused: telemetry.pausedCount,
                            })
                          : t('page.allPausedSummary', {
                              paused: telemetry.pausedCount,
                            })}
                    </span>
                    {telemetry.activeCount > 0 && telemetry.pausedCount > 0 && (
                      <span className='rounded-full bg-warning-soft px-2 py-0.5 text-[11px] font-medium text-warning-text'>
                        {t('page.activeSummaryPaused', {
                          paused: telemetry.pausedCount,
                        })}
                      </span>
                    )}
                  </div>
                  <p className='mt-0.5 text-xs text-muted-foreground tabular-nums'>
                    {formatFileSize(telemetry.uploadedBytes)} /{' '}
                    {formatFileSize(telemetry.totalBytes)}
                    {telemetry.activeCount === 0 && (
                      <span> · {t('page.allPausedHint')}</span>
                    )}
                  </p>
                </div>
              </div>

              <div className='flex flex-1 items-center justify-end gap-5 sm:max-w-md'>
                <div className='hidden flex-1 space-y-1.5 sm:block'>
                  <div className='flex items-center justify-between text-xs tabular-nums'>
                    <span className='text-muted-foreground'>
                      {t('page.totalProgress')}
                    </span>
                    <span className='font-mono font-semibold text-foreground'>
                      {telemetry.overallPercent}%
                    </span>
                  </div>
                  <Progress
                    value={telemetry.overallPercent}
                    className={cn(
                      'h-1.5',
                      telemetry.activeCount === 0 && 'opacity-55'
                    )}
                  />
                </div>

                {telemetry.activeCount > 0 && (
                  <div className='shrink-0 text-right tabular-nums'>
                    <div className='text-[11px] text-muted-foreground'>
                      {t('page.totalSpeed')}
                    </div>
                    <div className='font-mono text-sm font-semibold text-foreground'>
                      {formatTransferSpeed(telemetry.totalSpeed)}
                    </div>
                  </div>
                )}
              </div>
            </div>
          )}

          {/* 主表格卡片（统一 3.0 内嵌圆角表头规范） */}
          <div className='rounded-2xl border border-border/80 bg-card p-4 shadow-[var(--cast-card)]'>
            {/* 卡片内筛选栏：分段标签 + 文件名搜索 */}
            <div className='mb-3 flex flex-wrap items-center justify-between gap-2.5'>
              <div className='inline-flex h-8 items-center rounded-lg bg-muted/60 p-0.5'>
                {tabItems.map((tab) => {
                  const isActive = activeTab === tab.value
                  return (
                    <button
                      key={tab.value}
                      type='button'
                      onClick={() => setActiveTab(tab.value)}
                      className={cn(
                        'inline-flex h-7 items-center gap-1.5 rounded-md px-3 text-xs font-medium transition-colors',
                        isActive
                          ? 'bg-card text-foreground shadow-xs'
                          : 'text-muted-foreground hover:text-foreground'
                      )}
                    >
                      <span>{tab.label}</span>
                      <span
                        className={cn(
                          'inline-flex h-4 min-w-4 items-center justify-center rounded-full px-1 text-[10.5px] font-semibold tabular-nums',
                          isActive
                            ? 'bg-brand-soft text-brand-text'
                            : 'bg-muted text-muted-foreground'
                        )}
                      >
                        {tab.count}
                      </span>
                    </button>
                  )
                })}
              </div>

              <div className='flex w-full items-center gap-2 sm:w-auto'>
                <div className='relative w-full sm:w-64'>
                  <Search className='pointer-events-none absolute top-1/2 left-2.5 size-3.5 -translate-y-1/2 text-muted-foreground' />
                  <Input
                    placeholder={t('page.searchPlaceholder')}
                    className='h-8 bg-background pr-7 pl-8 text-compact shadow-none'
                    value={searchTerm}
                    onChange={(e) => setSearchTerm(e.target.value)}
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
                {searchTerm.trim() && (
                  <Button
                    type='button'
                    variant='ghost'
                    size='sm'
                    className='h-8 shrink-0 gap-1 px-2 text-xs text-muted-foreground hover:text-foreground'
                    onClick={() => setSearchTerm('')}
                  >
                    <span>{tc('reset')}</span>
                    <X className='size-3.5' />
                  </Button>
                )}
              </div>
            </div>

            {loading ? (
              <TableCardSkeleton rows={5} bordered={false} />
            ) : loadError && rawDisplayTasks.length === 0 ? (
              <div className='flex min-h-[280px] items-center justify-center'>
                <ErrorState onRetry={() => void handleRefresh()} />
              </div>
            ) : currentDisplayTasks.length === 0 ? (
              <div className='flex min-h-[280px] flex-col items-center justify-center py-12 text-center'>
                <div className='mb-3 flex size-11 items-center justify-center rounded-2xl bg-muted/70 text-muted-foreground'>
                  {searchTerm.trim() ? (
                    <Search className='size-5' strokeWidth={1.6} />
                  ) : (
                    <EmptyIcon className='size-5' strokeWidth={1.6} />
                  )}
                </div>
                <p className='text-sm font-medium text-foreground'>
                  {searchTerm.trim()
                    ? t('page.emptySearchTitle')
                    : activeTab === 'uploading'
                      ? t('page.emptyUploadingTitle')
                      : activeTab === 'downloading'
                        ? t('page.emptyDownloadingTitle')
                        : t('page.emptyCompletedTitle')}
                </p>
                <p className='mt-1 text-xs text-muted-foreground'>
                  {searchTerm.trim()
                    ? t('page.emptySearchDesc')
                    : activeTab === 'uploading'
                      ? t('page.emptyUploadingDesc')
                      : activeTab === 'downloading'
                        ? t('page.emptyDownloadingDesc')
                        : t('page.emptyCompletedDesc')}
                </p>
              </div>
            ) : (
              <TransferTable
                tasks={currentDisplayTasks}
                loading={loading}
                showActions={
                  activeTab === 'uploading' ||
                  activeTab === 'downloading' ||
                  completedTasks.some((task) => task.status === 'failed')
                }
                showCompleteTime={activeTab === 'completed'}
                onPause={handlePause}
                onResume={handleResume}
                onCancel={handleCancel}
                onRetry={handleRetry}
              />
            )}
          </div>

          {!loading && !loadError && currentDisplayTasks.length > 0 && (
            <div className='px-1 text-compact text-muted-foreground tabular-nums'>
              {tc('listTotalItems', { count: currentDisplayTasks.length })}
            </div>
          )}
        </div>
      </div>

      <input
        ref={reselectInputRef}
        type='file'
        className='hidden'
        onChange={handleReselectFileChange}
      />

      <TransferSettingModal
        open={settingOpen}
        onOpenChange={setSettingOpen}
      />
    </div>
  )
}
