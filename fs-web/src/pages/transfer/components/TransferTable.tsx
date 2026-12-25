import * as React from 'react'
import { useTranslation } from 'react-i18next'
import type { TaskStatus, TransferTask } from '@/types/transfer'
import {
  AlertCircle,
  ArrowDown,
  ArrowUp,
  CheckCircle2,
  ChevronDown,
  ChevronRight,
  Loader2,
  Pause,
  Play,
  RotateCw,
  X,
} from 'lucide-react'
import { cn } from '@/lib/utils'
import { formatDate, formatFileSize } from '@/utils/format'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Progress } from '@/components/ui/progress'
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table'
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from '@/components/ui/tooltip'
import { FileIcon } from '@/components/file-icon'

interface TransferTableProps {
  tasks: TransferTask[]
  loading: boolean
  showActions?: boolean
  showCompleteTime?: boolean
  onPause: (taskId: string) => void
  onResume: (taskId: string) => void
  onCancel: (taskId: string) => void
  onRetry: (taskId: string) => void
}

type DisplayEntry =
  | { kind: 'single'; task: TransferTask }
  | {
      kind: 'group'
      groupId: string
      groupName: string
      taskType: 'upload' | 'download'
      tasks: TransferTask[]
    }

export const formatTransferSpeed = (bytesPerSecond: number): string => {
  if (!bytesPerSecond || bytesPerSecond <= 0) return '0 B/s'
  const units = ['B/s', 'KB/s', 'MB/s', 'GB/s']
  const k = 1024
  const i = Math.min(
    units.length - 1,
    Math.floor(Math.log(bytesPerSecond) / Math.log(k))
  )
  return `${(bytesPerSecond / Math.pow(k, i)).toFixed(2)} ${units[i]}`
}

function formatRemainingTime(
  seconds: number,
  tr: (key: string, opt?: Record<string, unknown>) => string
): string {
  if (!seconds || !isFinite(seconds) || seconds <= 0) return '--'
  if (seconds < 60) return tr('time.sec', { n: Math.max(1, Math.round(seconds)) })
  if (seconds < 3600) return tr('time.min', { n: Math.round(seconds / 60) })
  return tr('time.hour', { n: Math.round(seconds / 3600) })
}

function formatDuration(
  startMs: number | undefined,
  endMs: number | undefined,
  tr: (key: string, opt?: Record<string, unknown>) => string
): string {
  if (!startMs || !endMs || !isFinite(startMs) || !isFinite(endMs)) return '—'
  const diffSec = Math.max(0, (endMs - startMs) / 1000)
  if (diffSec < 1) return tr('time.lessThanSec')
  if (diffSec < 60) return tr('time.sec', { n: Math.round(diffSec) })
  const totalSec = Math.round(diffSec)
  if (totalSec < 3600) {
    const m = Math.floor(totalSec / 60)
    const s = totalSec % 60
    return s > 0 ? tr('time.minSec', { m, s }) : tr('time.min', { n: m })
  }
  const h = Math.floor(totalSec / 3600)
  const m = Math.floor((totalSec % 3600) / 60)
  return m > 0 ? tr('time.hourMin', { h, m }) : tr('time.hour', { n: h })
}

function getFileExtension(fileName: string): string {
  const parts = fileName.split('.')
  return parts.length > 1 ? parts[parts.length - 1].toLowerCase() : ''
}

function getSubPathHint(task: TransferTask): string | null {
  if (!task.relativePath || !task.relativePath.includes('/')) return null
  const parts = task.relativePath.split('/')
  if (parts.length <= 2) return null
  // 去掉顶层根文件夹名和文件名本身，仅显示中间子目录
  return parts.slice(1, -1).join(' / ')
}

const getStatusBadgeStyle = (
  status: TaskStatus
): { badge: string; dot: string } => {
  switch (status) {
    case 'completed':
      return {
        badge: 'border-transparent bg-success-soft text-success-text',
        dot: 'bg-success',
      }
    case 'uploading':
    case 'downloading':
    case 'checking':
      return {
        badge: 'border-transparent bg-brand-soft text-brand-text',
        dot: 'bg-brand',
      }
    case 'paused':
    case 'merging':
      return {
        badge: 'border-transparent bg-warning-soft text-warning-text',
        dot: 'bg-warning',
      }
    case 'failed':
      return {
        badge: 'border-transparent bg-danger-soft text-danger-text',
        dot: 'bg-danger',
      }
    default:
      return {
        badge: 'border-transparent bg-muted text-muted-foreground',
        dot: 'bg-muted-foreground/50',
      }
  }
}

function deriveGroupStatus(
  tasks: TransferTask[],
  taskType: 'upload' | 'download'
): TaskStatus {
  if (
    tasks.some((t) =>
      ['uploading', 'downloading', 'checking', 'merging', 'initialized'].includes(
        t.status
      )
    )
  ) {
    return taskType === 'download' ? 'downloading' : 'uploading'
  }
  if (tasks.some((t) => t.status === 'paused')) return 'paused'
  if (tasks.some((t) => t.status === 'idle')) return 'idle'
  if (tasks.some((t) => t.status === 'failed')) return 'failed'
  if (tasks.every((t) => t.status === 'cancelled')) return 'cancelled'
  return 'completed'
}

function DirectionChip({
  taskType,
}: {
  taskType?: 'upload' | 'download'
}) {
  const isDownload = taskType === 'download'
  return (
    <Tooltip>
      <TooltipTrigger asChild>
        <span
          className={cn(
            'inline-flex size-5 shrink-0 items-center justify-center rounded-md',
            isDownload
              ? 'bg-emerald-500/10 text-emerald-600 dark:text-emerald-400'
              : 'bg-brand-soft text-brand-text'
          )}
        >
          {isDownload ? (
            <ArrowDown className='size-3' strokeWidth={2.2} />
          ) : (
            <ArrowUp className='size-3' strokeWidth={2.2} />
          )}
        </span>
      </TooltipTrigger>
      <TooltipContent>{isDownload ? '下载' : '上传'}</TooltipContent>
    </Tooltip>
  )
}

export default function TransferTable({
  tasks,
  showActions = false,
  showCompleteTime = false,
  onPause,
  onResume,
  onCancel,
  onRetry,
}: TransferTableProps) {
  const { t } = useTranslation('transfer')
  const deferredTasks = React.useDeferredValue(tasks)
  const [expandedGroups, setExpandedGroups] = React.useState<Set<string>>(
    () => new Set()
  )

  const toggleGroup = (groupId: string) => {
    setExpandedGroups((prev) => {
      const next = new Set(prev)
      if (next.has(groupId)) {
        next.delete(groupId)
      } else {
        next.add(groupId)
      }
      return next
    })
  }

  const displayEntries = React.useMemo<DisplayEntry[]>(() => {
    const groupCounts = new Map<string, number>()
    for (const task of deferredTasks) {
      if (task.batchGroupId && task.batchGroupName) {
        groupCounts.set(
          task.batchGroupId,
          (groupCounts.get(task.batchGroupId) ?? 0) + 1
        )
      }
    }

    const entries: DisplayEntry[] = []
    const groupEntryMap = new Map<
      string,
      Extract<DisplayEntry, { kind: 'group' }>
    >()

    for (const task of deferredTasks) {
      const gid = task.batchGroupId
      const gname = task.batchGroupName
      const count = gid ? groupCounts.get(gid) ?? 0 : 0
      const shouldGroup =
        Boolean(gid && gname) &&
        (count >= 2 || Boolean(gid && gid.startsWith('folder-')))

      if (shouldGroup && gid && gname) {
        let existing = groupEntryMap.get(gid)
        if (!existing) {
          existing = {
            kind: 'group',
            groupId: gid,
            groupName: gname,
            taskType: task.taskType ?? 'upload',
            tasks: [],
          }
          groupEntryMap.set(gid, existing)
          entries.push(existing)
        }
        existing.tasks.push(task)
      } else {
        entries.push({ kind: 'single', task })
      }
    }

    return entries
  }, [deferredTasks])

  const statusMap = React.useMemo(
    () =>
      ({
        idle: t('status.idle'),
        initialized: t('status.initialized'),
        checking: t('status.checking'),
        uploading: t('status.uploading'),
        downloading: t('status.downloading'),
        paused: t('status.paused'),
        merging: t('status.merging'),
        completed: t('status.completed'),
        failed: t('status.failed'),
        cancelled: t('status.cancelled'),
      }) satisfies Record<TaskStatus, string>,
    [t]
  )

  const statusText = (status: TaskStatus) =>
    statusMap[status] ?? t('status.unknown')

  const canPause = (status: TaskStatus) =>
    status === 'uploading' || status === 'downloading'
  const canResume = (status: TaskStatus) => status === 'paused'
  const canRetry = (status: TaskStatus) => status === 'failed'
  const canCancel = (status: TaskStatus) =>
    [
      'idle',
      'initialized',
      'checking',
      'uploading',
      'downloading',
      'paused',
      'failed',
    ].includes(status)

  const renderTaskRow = (task: TransferTask, isChild = false) => {
    const progress = Math.min(100, Math.max(0, Math.round(task.progress || 0)))
    const speed = task.speed || 0
    const remainingTime = task.remainingTime || 0
    const statusStyle = getStatusBadgeStyle(task.status)
    const ext = getFileExtension(task.fileName)
    const subPath = isChild ? getSubPathHint(task) : null

    return (
      <TableRow
        key={task.taskId}
        style={{
          contentVisibility: 'auto',
          containIntrinsicSize: '56px',
        }}
        className={cn(isChild && 'bg-muted/20 hover:bg-muted/35')}
      >
        {/* 文件名 + 文件类型图标 */}
        <TableCell className={cn(isChild && 'pl-11')}>
          <div className='flex min-w-0 items-center gap-2.5'>
            {showCompleteTime && !isChild && (
              <DirectionChip taskType={task.taskType} />
            )}
            <FileIcon
              type={ext}
              size={isChild ? 22 : 28}
              className='shrink-0'
            />
            <div className='min-w-0 flex-1'>
              <div
                className={cn(
                  'truncate font-medium text-foreground',
                  isChild ? 'text-xs' : 'text-compact'
                )}
                title={task.relativePath || task.fileName}
              >
                {task.fileName}
              </div>
              {subPath && (
                <div className='truncate text-[11px] text-muted-foreground'>
                  {subPath}
                </div>
              )}
            </div>
          </div>
        </TableCell>

        {/* 文件大小 */}
        <TableCell className='tabular-nums'>
          {task.status === 'uploading' ||
          task.status === 'downloading' ||
          task.status === 'paused' ? (
            <span className='text-xs'>
              <span className='font-medium text-foreground'>
                {formatFileSize(task.uploadedBytes || 0)}
              </span>
              <span className='text-muted-foreground'>
                {' '}
                / {formatFileSize(task.fileSize)}
              </span>
            </span>
          ) : (
            <span className='text-xs text-muted-foreground'>
              {formatFileSize(task.fileSize)}
            </span>
          )}
        </TableCell>

        {/* 状态 */}
        <TableCell>
          <Badge
            variant='outline'
            className={cn(
              'gap-1.5 rounded-full px-2.5 py-0.5 text-[11px] font-medium',
              statusStyle.badge
            )}
          >
            <span className={cn('size-1.5 rounded-full', statusStyle.dot)} />
            {statusText(task.status)}
          </Badge>
        </TableCell>

        {/* 进度 */}
        <TableCell>
          {(task.status === 'idle' || task.status === 'initialized') && (
            <div className='flex items-center gap-2 text-xs text-muted-foreground'>
              <Loader2 className='size-3.5 animate-spin text-brand' />
              <span>{t('table.prep')}</span>
            </div>
          )}

          {task.status === 'checking' && (
            <div className='flex items-center gap-2 text-xs text-muted-foreground'>
              <Loader2 className='size-3.5 animate-spin text-brand' />
              <span>{t('table.checking')}</span>
            </div>
          )}

          {(task.status === 'uploading' || task.status === 'downloading') && (
            <div className='max-w-[300px] space-y-1.5'>
              <div className='flex items-baseline justify-between gap-3 text-xs tabular-nums'>
                <span className='font-mono font-semibold text-foreground'>
                  {progress}%
                </span>
                <span className='truncate text-muted-foreground'>
                  <span className='font-medium text-foreground/90'>
                    {formatTransferSpeed(speed)}
                  </span>
                  {remainingTime > 0 && (
                    <span>
                      {' '}
                      ·{' '}
                      {t('table.remaining', {
                        time: formatRemainingTime(remainingTime, t),
                      })}
                    </span>
                  )}
                </span>
              </div>
              <Progress value={progress} className='h-1.5' />
            </div>
          )}

          {task.status === 'paused' && (
            <div className='max-w-[300px] space-y-1.5'>
              <div className='flex items-baseline justify-between gap-3 text-xs tabular-nums'>
                <span className='font-mono font-medium text-muted-foreground'>
                  {progress}%
                </span>
                <span className='text-muted-foreground'>
                  {t('table.paused')}
                </span>
              </div>
              <Progress value={progress} className='h-1.5 opacity-55' />
            </div>
          )}

          {task.status === 'merging' && (
            <div className='flex items-center gap-2 text-xs text-muted-foreground'>
              <Loader2 className='size-3.5 animate-spin text-warning' />
              <span>{t('table.merging')}</span>
            </div>
          )}

          {task.status === 'completed' && (
            <div className='flex items-center gap-1.5 text-xs font-medium text-success-text tabular-nums'>
              <CheckCircle2 className='size-3.5 text-success' />
              <span>100%</span>
            </div>
          )}

          {task.status === 'failed' && (
            <div
              className='flex max-w-[300px] items-center gap-1.5 text-xs text-danger-text'
              title={task.errorMessage || t('table.uploadFailed')}
            >
              <AlertCircle className='size-3.5 shrink-0' />
              <span className='truncate'>
                {task.errorMessage || t('table.uploadFailed')}
              </span>
            </div>
          )}

          {task.status === 'cancelled' && (
            <span className='text-xs text-muted-foreground'>
              {t('table.cancelled')}
            </span>
          )}
        </TableCell>

        {/* 操作列 */}
        {showActions && (
          <TableCell>
            <div className='flex items-center justify-center gap-1'>
              {canPause(task.status) && (
                <Tooltip>
                  <TooltipTrigger asChild>
                    <Button
                      variant='ghost'
                      size='icon'
                      className='size-8 text-muted-foreground hover:text-foreground'
                      onClick={() => onPause(task.taskId)}
                      aria-label={t('table.btnPause')}
                    >
                      <Pause className='size-4' />
                    </Button>
                  </TooltipTrigger>
                  <TooltipContent>{t('table.btnPause')}</TooltipContent>
                </Tooltip>
              )}

              {canResume(task.status) && (
                <Tooltip>
                  <TooltipTrigger asChild>
                    <Button
                      variant='ghost'
                      size='icon'
                      className='size-8 text-muted-foreground hover:text-brand'
                      onClick={() => onResume(task.taskId)}
                      aria-label={t('table.btnResume')}
                    >
                      <Play className='size-4' />
                    </Button>
                  </TooltipTrigger>
                  <TooltipContent>{t('table.btnResume')}</TooltipContent>
                </Tooltip>
              )}

              {canRetry(task.status) && (
                <Tooltip>
                  <TooltipTrigger asChild>
                    <Button
                      variant='ghost'
                      size='icon'
                      className='size-8 text-muted-foreground hover:text-brand'
                      onClick={() => onRetry(task.taskId)}
                      aria-label={t('table.btnRetry')}
                    >
                      <RotateCw className='size-4' />
                    </Button>
                  </TooltipTrigger>
                  <TooltipContent>{t('table.btnRetry')}</TooltipContent>
                </Tooltip>
              )}

              {canCancel(task.status) && (
                <Tooltip>
                  <TooltipTrigger asChild>
                    <Button
                      variant='ghost'
                      size='icon'
                      className='size-8 text-muted-foreground hover:bg-danger-soft hover:text-danger-text'
                      onClick={() => onCancel(task.taskId)}
                      aria-label={t('table.btnCancel')}
                    >
                      <X className='size-4' />
                    </Button>
                  </TooltipTrigger>
                  <TooltipContent>{t('table.btnCancel')}</TooltipContent>
                </Tooltip>
              )}
            </div>
          </TableCell>
        )}

        {/* 总用时 & 完成时间 */}
        {showCompleteTime && (
          <>
            <TableCell className='text-xs text-muted-foreground tabular-nums'>
              {task.status === 'completed'
                ? formatDuration(
                    task.createdAt,
                    task.completedAt ?? task.updatedAt,
                    t
                  )
                : '—'}
            </TableCell>
            <TableCell className='text-right text-xs text-muted-foreground tabular-nums'>
              {(task.completedAt || task.updatedAt) &&
              task.status === 'completed'
                ? formatDate(
                    task.completedAt ?? task.updatedAt,
                    'YYYY-MM-DD HH:mm'
                  )
                : '—'}
            </TableCell>
          </>
        )}
      </TableRow>
    )
  }

  return (
    <TooltipProvider delayDuration={200}>
      <div className='w-full'>
        <Table>
          <TableHeader>
            <TableRow className='hover:bg-transparent'>
              <TableHead className='min-w-[240px]'>
                {t('table.colFileName')}
              </TableHead>
              <TableHead className='w-[180px]'>{t('table.colSize')}</TableHead>
              <TableHead className='w-[110px]'>
                {t('table.colStatus')}
              </TableHead>
              <TableHead className='min-w-[260px]'>
                {t('table.colProgress')}
              </TableHead>
              {showActions && (
                <TableHead className='w-[110px] text-center'>
                  {t('table.colActions')}
                </TableHead>
              )}
              {showCompleteTime && (
                <>
                  <TableHead className='w-[120px]'>
                    {t('table.colDuration')}
                  </TableHead>
                  <TableHead className='w-[170px] text-right'>
                    {t('table.colCompletedAt')}
                  </TableHead>
                </>
              )}
            </TableRow>
          </TableHeader>
          <TableBody>
            {displayEntries.map((entry) => {
              if (entry.kind === 'single') {
                return renderTaskRow(entry.task, false)
              }

              const { groupId, groupName, taskType, tasks: groupTasks } = entry
              const isExpanded = expandedGroups.has(groupId)
              const groupStatus = deriveGroupStatus(groupTasks, taskType)
              const statusStyle = getStatusBadgeStyle(groupStatus)
              const totalSize = groupTasks.reduce(
                (sum, item) => sum + (item.fileSize || 0),
                0
              )
              const transferredSize = groupTasks.reduce(
                (sum, item) =>
                  sum +
                  (item.status === 'completed'
                    ? item.fileSize || 0
                    : item.uploadedBytes || 0),
                0
              )
              const totalSpeed = groupTasks.reduce(
                (sum, item) =>
                  sum +
                  (item.status === 'uploading' || item.status === 'downloading'
                    ? item.speed || 0
                    : 0),
                0
              )
              const completedCount = groupTasks.filter(
                (item) => item.status === 'completed'
              ).length
              const failedCount = groupTasks.filter(
                (item) => item.status === 'failed'
              ).length
              const groupProgress =
                totalSize > 0
                  ? Math.min(100, Math.round((transferredSize / totalSize) * 100))
                  : Math.round((completedCount / groupTasks.length) * 100)

              const minStart = Math.min(
                ...groupTasks.map((item) => item.createdAt || Infinity)
              )
              const maxEnd = Math.max(
                ...groupTasks.map(
                  (item) => item.completedAt ?? item.updatedAt ?? 0
                )
              )

              const pausableTasks = groupTasks.filter((item) =>
                canPause(item.status)
              )
              const resumableTasks = groupTasks.filter((item) =>
                canResume(item.status)
              )
              const cancellableTasks = groupTasks.filter((item) =>
                canCancel(item.status)
              )

              return (
                <React.Fragment key={groupId}>
                  <TableRow
                    className='cursor-pointer hover:bg-accent/50'
                    onClick={() => toggleGroup(groupId)}
                  >
                    {/* 文件夹/批次名称 + 展开箭头 + 文件数量胶囊 */}
                    <TableCell>
                      <div className='flex min-w-0 items-center gap-2'>
                        <span className='inline-flex size-5 shrink-0 items-center justify-center rounded text-muted-foreground'>
                          {isExpanded ? (
                            <ChevronDown className='size-4' />
                          ) : (
                            <ChevronRight className='size-4' />
                          )}
                        </span>
                        {showCompleteTime && (
                          <DirectionChip taskType={taskType} />
                        )}
                        <FileIcon
                          type={taskType === 'download' ? 'zip' : 'dir'}
                          size={26}
                          className='shrink-0'
                        />
                        <span
                          className='min-w-0 truncate text-compact font-medium text-foreground'
                          title={groupName}
                        >
                          {groupName}
                        </span>
                        <span className='shrink-0 rounded-full bg-muted px-2 py-0.5 text-[11px] font-medium text-muted-foreground tabular-nums'>
                          {groupTasks.length} 个文件
                        </span>
                      </div>
                    </TableCell>

                    {/* 总大小 */}
                    <TableCell className='tabular-nums'>
                      {groupStatus === 'uploading' ||
                      groupStatus === 'downloading' ||
                      groupStatus === 'paused' ? (
                        <span className='text-xs'>
                          <span className='font-medium text-foreground'>
                            {formatFileSize(transferredSize)}
                          </span>
                          <span className='text-muted-foreground'>
                            {' '}
                            / {formatFileSize(totalSize)}
                          </span>
                        </span>
                      ) : (
                        <span className='text-xs text-muted-foreground'>
                          {formatFileSize(totalSize)}
                        </span>
                      )}
                    </TableCell>

                    {/* 汇总状态 */}
                    <TableCell>
                      <Badge
                        variant='outline'
                        className={cn(
                          'gap-1.5 rounded-full px-2.5 py-0.5 text-[11px] font-medium',
                          statusStyle.badge
                        )}
                      >
                        <span
                          className={cn(
                            'size-1.5 rounded-full',
                            statusStyle.dot
                          )}
                        />
                        {statusText(groupStatus)}
                      </Badge>
                    </TableCell>

                    {/* 汇总进度 */}
                    <TableCell>
                      {groupStatus === 'completed' ? (
                        <div className='flex items-center gap-1.5 text-xs font-medium text-success-text tabular-nums'>
                          <CheckCircle2 className='size-3.5 text-success' />
                          <span>100%</span>
                        </div>
                      ) : groupStatus === 'failed' ? (
                        <div className='flex items-center gap-1.5 text-xs text-danger-text tabular-nums'>
                          <AlertCircle className='size-3.5 shrink-0' />
                          <span>
                            {failedCount} 个失败 · 已完成 {completedCount}/
                            {groupTasks.length}
                          </span>
                        </div>
                      ) : (
                        <div className='max-w-[300px] space-y-1.5'>
                          <div className='flex items-baseline justify-between gap-3 text-xs tabular-nums'>
                            <span className='font-mono font-semibold text-foreground'>
                              {groupProgress}%
                            </span>
                            <span className='truncate text-muted-foreground'>
                              {totalSpeed > 0
                                ? formatTransferSpeed(totalSpeed)
                                : `${completedCount}/${groupTasks.length}`}
                            </span>
                          </div>
                          <Progress
                            value={groupProgress}
                            className={cn(
                              'h-1.5',
                              groupStatus === 'paused' && 'opacity-55'
                            )}
                          />
                        </div>
                      )}
                    </TableCell>

                    {/* 整组操作 */}
                    {showActions && (
                      <TableCell onClick={(e) => e.stopPropagation()}>
                        <div className='flex items-center justify-center gap-1'>
                          {pausableTasks.length > 0 && (
                            <Tooltip>
                              <TooltipTrigger asChild>
                                <Button
                                  variant='ghost'
                                  size='icon'
                                  className='size-8 text-muted-foreground hover:text-foreground'
                                  onClick={() =>
                                    pausableTasks.forEach((item) =>
                                      onPause(item.taskId)
                                    )
                                  }
                                  aria-label={t('table.btnPause')}
                                >
                                  <Pause className='size-4' />
                                </Button>
                              </TooltipTrigger>
                              <TooltipContent>
                                {t('table.btnPause')}
                              </TooltipContent>
                            </Tooltip>
                          )}
                          {pausableTasks.length === 0 &&
                            resumableTasks.length > 0 && (
                              <Tooltip>
                                <TooltipTrigger asChild>
                                  <Button
                                    variant='ghost'
                                    size='icon'
                                    className='size-8 text-muted-foreground hover:text-brand'
                                    onClick={() =>
                                      resumableTasks.forEach((item) =>
                                        onResume(item.taskId)
                                      )
                                    }
                                    aria-label={t('table.btnResume')}
                                  >
                                    <Play className='size-4' />
                                  </Button>
                                </TooltipTrigger>
                                <TooltipContent>
                                  {t('table.btnResume')}
                                </TooltipContent>
                              </Tooltip>
                            )}
                          {cancellableTasks.length > 0 && (
                            <Tooltip>
                              <TooltipTrigger asChild>
                                <Button
                                  variant='ghost'
                                  size='icon'
                                  className='size-8 text-muted-foreground hover:bg-danger-soft hover:text-danger-text'
                                  onClick={() =>
                                    cancellableTasks.forEach((item) =>
                                      onCancel(item.taskId)
                                    )
                                  }
                                  aria-label={t('table.btnCancel')}
                                >
                                  <X className='size-4' />
                                </Button>
                              </TooltipTrigger>
                              <TooltipContent>
                                {t('table.btnCancel')}
                              </TooltipContent>
                            </Tooltip>
                          )}
                        </div>
                      </TableCell>
                    )}

                    {/* 整组总用时 & 最新完成时间 */}
                    {showCompleteTime && (
                      <>
                        <TableCell className='text-xs text-muted-foreground tabular-nums'>
                          {groupStatus === 'completed' &&
                          Number.isFinite(minStart) &&
                          maxEnd > 0
                            ? formatDuration(minStart, maxEnd, t)
                            : '—'}
                        </TableCell>
                        <TableCell className='text-right text-xs text-muted-foreground tabular-nums'>
                          {maxEnd > 0
                            ? formatDate(maxEnd, 'YYYY-MM-DD HH:mm')
                            : '—'}
                        </TableCell>
                      </>
                    )}
                  </TableRow>

                  {isExpanded &&
                    groupTasks.map((child) => renderTaskRow(child, true))}
                </React.Fragment>
              )
            })}
          </TableBody>
        </Table>
      </div>
    </TooltipProvider>
  )
}
