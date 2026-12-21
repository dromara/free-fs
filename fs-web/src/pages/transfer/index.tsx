import { useState, useEffect } from 'react'
import { useTranslation } from 'react-i18next'
import { useTransferStore } from '@/store/transfer'
import { useShallow } from 'zustand/react/shallow'
import { CloudUpload } from 'kubai-icons-react/duotone'
import { RefreshCw, Trash2 } from 'lucide-react'
import { toast } from 'sonner'
import { cn } from '@/lib/utils'
import { Button } from '@/components/ui/button'
import {
  Empty,
  EmptyDescription,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
} from '@/components/ui/empty'
import { SidebarTrigger } from '@/components/ui/sidebar'
import TransferTable from './components/TransferTable'

export default function TransferPage() {
  const { t } = useTranslation('transfer')
  const { t: tc } = useTranslation('common')
  const [activeTab, setActiveTab] = useState('uploading')
  const [loading, setLoading] = useState(false)

  const {
    tasks,
    syncTasks,
    pauseTask,
    resumeTask,
    cancelTask,
    retryTask,
    clearCompletedTasks,
    sseConnected,
  } = useTransferStore(
    useShallow((state) => ({
      // 订阅任务 Map，确保上传进度变化时页面实时重新渲染。
      tasks: state.tasks,
      syncTasks: state.syncTasks,
      pauseTask: state.pauseTask,
      resumeTask: state.resumeTask,
      cancelTask: state.cancelTask,
      retryTask: state.retryTask,
      clearCompletedTasks: state.clearCompletedTasks,
      sseConnected: state.sseConnected,
    }))
  )

  const uploadingTasks = Array.from(tasks.values()).filter((task) =>
    [
      'idle',
      'initialized',
      'checking',
      'uploading',
      'paused',
      'merging',
    ].includes(task.status)
  )
  const completedTasks = Array.from(tasks.values()).filter((task) =>
    ['completed', 'failed', 'cancelled'].includes(task.status)
  )

  const currentDisplayTasks =
    activeTab === 'uploading'
      ? uploadingTasks
      : activeTab === 'downloading'
        ? []
        : completedTasks

  useEffect(() => {
    const initTransfer = async () => {
      if (sseConnected) {
        const hasCachedTasks = useTransferStore.getState().tasks.size > 0
        // 已有任务时先显示 Zustand 缓存，避免切回页面时出现全屏加载空白。
        setLoading(!hasCachedTasks)
        try {
          await syncTasks()
        } catch (error) {
          console.error('获取传输列表失败:', error)
        } finally {
          setLoading(false)
        }
      }
    }

    initTransfer()
  }, [sseConnected, syncTasks])

  // 监听tab切换，刷新数据
  useEffect(() => {
    if (sseConnected && activeTab === 'completed') {
      const refreshData = async () => {
        const hasCachedTasks = useTransferStore.getState().tasks.size > 0
        // 后台同步时保留当前列表，只有没有任何缓存数据时才显示加载状态。
        setLoading(!hasCachedTasks)
        try {
          await syncTasks()
        } catch (error) {
          console.error('刷新数据失败:', error)
        } finally {
          setLoading(false)
        }
      }
      refreshData()
    }
  }, [activeTab, sseConnected, syncTasks])

  const handleRefresh = async () => {
    try {
      await syncTasks()
    } catch (error) {
      console.error('刷新数据失败:', error)
    }
  }

  const handlePause = async (taskId: string) => {
    try {
      await pauseTask(taskId)
      toast.success(t('page.toastPause'))
    } finally {
      // 无需处理
    }
  }

  const handleResume = async (taskId: string) => {
    try {
      await resumeTask(taskId)
      toast.success(t('page.toastResume'))
    } finally {
      // 无需处理
    }
  }

  const handleCancel = async (taskId: string) => {
    try {
      await cancelTask(taskId)
      toast.success(t('page.toastCancel'))
    } finally {
      // 无需处理
    }
  }

  const handleRetry = async (taskId: string) => {
    try {
      await retryTask(taskId)
      toast.success(t('page.toastRetry'))
    } finally {
      // 无需处理
    }
  }

  const handleClearCompleted = async () => {
    if (completedTasks.length === 0) {
      toast.warning(t('page.toastClearWarn'))
      return
    }

    try {
      await clearCompletedTasks()
      toast.success(t('page.toastClearOk'))
    } finally {
      // 无需处理
    }
  }

  const tabItems = [
    {
      value: 'uploading',
      label: t('page.tabUploading'),
      count: uploadingTasks.length,
      badgeClass:
        activeTab === 'uploading'
          ? 'bg-primary text-primary-foreground'
          : 'bg-blue-500/12 text-blue-600 dark:bg-blue-400/15 dark:text-blue-400',
    },
    {
      value: 'downloading',
      label: t('page.tabDownloading'),
      count: 0,
      badgeClass:
        activeTab === 'downloading'
          ? 'bg-primary text-primary-foreground'
          : 'bg-muted text-muted-foreground',
    },
    {
      value: 'completed',
      label: t('page.tabCompleted'),
      count: completedTasks.length,
      badgeClass:
        activeTab === 'completed'
          ? 'bg-primary text-primary-foreground'
          : 'bg-emerald-500/12 text-emerald-700 dark:bg-emerald-400/15 dark:text-emerald-400',
    },
  ]

  return (
    <div className='flex h-full flex-col'>
      {/* 顶部标题与操作栏（去硬分割线） */}
      <div className='flex items-center gap-4 px-6 pt-4 pb-2'>
        <SidebarTrigger className='md:hidden' />

        <div className='flex-1'>
          <h2 className='text-xl font-semibold tracking-tight text-foreground'>
            {t('page.title')}
          </h2>
        </div>

        <Button
          variant='outline'
          size='icon'
          className='h-8 w-8 rounded-lg'
          onClick={handleRefresh}
          title='刷新'
        >
          <RefreshCw className='size-3.5 text-muted-foreground' />
        </Button>

        {activeTab === 'completed' && completedTasks.length > 0 && (
          <Button
            variant='destructive'
            size='sm'
            className='h-8 gap-1.5 rounded-lg text-[13px]'
            onClick={handleClearCompleted}
          >
            <Trash2 className='size-3.5' />
            {t('page.clearAll')}
          </Button>
        )}
      </div>

      {/* 主内容区域：MUI Minimal 单层柔和阴影卡片 */}
      <div className='flex-1 overflow-auto px-6 pt-3 pb-6'>
        <div className='flex min-h-[380px] flex-col overflow-hidden rounded-2xl border border-border/60 bg-card shadow-[0_0_2px_0_rgba(145,158,171,0.2),0_12px_24px_-4px_rgba(145,158,171,0.1)] dark:shadow-none'>
          {/* 卡片内下划线标签栏（带数量角标） */}
          <div className='flex items-center justify-between border-b border-border/60 px-5'>
            <div className='flex items-center gap-6'>
              {tabItems.map((tab) => {
                const isActive = activeTab === tab.value
                return (
                  <button
                    key={tab.value}
                    type='button'
                    onClick={() => setActiveTab(tab.value)}
                    className={cn(
                      'relative flex items-center gap-2 py-3.5 text-[13px] font-medium transition-colors',
                      isActive
                        ? 'text-foreground'
                        : 'text-muted-foreground hover:text-foreground'
                    )}
                  >
                    <span>{tab.label}</span>
                    <span
                      className={cn(
                        'inline-flex h-5 min-w-5 items-center justify-center rounded-md px-1.5 text-[11px] font-semibold tabular-nums',
                        tab.badgeClass
                      )}
                    >
                      {tab.count}
                    </span>
                    {isActive && (
                      <span className='absolute inset-x-0 bottom-0 h-0.5 rounded-full bg-foreground' />
                    )}
                  </button>
                )
              })}
            </div>

            {currentDisplayTasks.length > 0 && (
              <span className='text-xs text-muted-foreground tabular-nums'>
                {tc('listTotalItems', { count: currentDisplayTasks.length })}
              </span>
            )}
          </div>

          <div className='flex flex-1 flex-col'>
            {loading ? (
              <div className='flex flex-1 items-center justify-center py-16'>
                <p className='text-sm text-muted-foreground'>{tc('loading')}</p>
              </div>
            ) : currentDisplayTasks.length === 0 ? (
              <div className='flex flex-1 items-center justify-center py-16'>
                <Empty className='border-none'>
                  <EmptyHeader>
                    <EmptyMedia variant='icon'>
                      <CloudUpload size={36} className='text-muted-foreground' />
                    </EmptyMedia>
                    <EmptyTitle>
                      {activeTab === 'uploading'
                        ? t('page.emptyUploadingTitle')
                        : activeTab === 'downloading'
                          ? t('page.emptyDownloadingTitle')
                          : t('page.emptyCompletedTitle')}
                    </EmptyTitle>
                    <EmptyDescription>
                      {activeTab === 'uploading'
                        ? t('page.emptyUploadingDesc')
                        : activeTab === 'downloading'
                          ? t('page.emptyDownloadingDesc')
                          : t('page.emptyCompletedDesc')}
                    </EmptyDescription>
                  </EmptyHeader>
                </Empty>
              </div>
            ) : (
              <TransferTable
                tasks={currentDisplayTasks}
                loading={loading}
                showActions={activeTab === 'uploading'}
                showCompleteTime={activeTab === 'completed'}
                onPause={handlePause}
                onResume={handleResume}
                onCancel={handleCancel}
                onRetry={handleRetry}
              />
            )}
          </div>
        </div>
      </div>
    </div>
  )
}
