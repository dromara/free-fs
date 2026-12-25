import { useCallback, useEffect, useMemo, useState } from 'react'
import dayjs from 'dayjs'
import {
  ArrowUpRight,
  Clock,
  Copy,
  FileStack,
  FolderOpen,
  HardDrive,
  Inbox,
  MoreHorizontal,
  Power,
  RefreshCw,
  Search,
  Trash2,
  Users,
  X,
} from 'lucide-react'
import { useTranslation } from 'react-i18next'
import { useNavigate, useParams } from 'react-router-dom'
import { toast } from 'sonner'
import {
  deleteFileCollection,
  getFileCollectionPage,
  getFileCollectionSubmissions,
  updateFileCollectionStatus,
} from '@/api/collection'
import type {
  FileCollection,
  FileCollectionStatus,
  FileCollectionSubmission,
} from '@/types/collection'
import { copyTextToClipboard } from '@/utils/copy-to-clipboard'
import { formatFileSize } from '@/utils/format'
import { usePermission } from '@/hooks/use-permission'
import { cn } from '@/lib/utils'
import { ConfirmDialog } from '@/components/confirm-dialog'
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from '@/components/ui/tooltip'
import { SimplePagination } from '@/components/data-table/pagination'
import { ErrorState } from '@/components/error-state'
import { FileIcon } from '@/components/file-icon'
import { TableCardSkeleton } from '@/components/loading-skeletons'
import { Button } from '@/components/ui/button'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'
import {
  Empty,
  EmptyDescription,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
} from '@/components/ui/empty'
import { Input } from '@/components/ui/input'
import { SidebarTrigger } from '@/components/ui/sidebar'
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table'

type EffectiveStatus = 'open' | 'closed' | 'expired'

function StatusPill({
  state,
  label,
}: {
  state: EffectiveStatus
  label: string
}) {
  return (
    <span
      className={cn(
        'inline-flex items-center gap-1.5 rounded-full px-2 py-0.5 text-[11px] font-medium',
        state === 'open' &&
          'bg-[var(--success-soft)] text-[var(--success-text)]',
        state === 'closed' && 'bg-muted text-muted-foreground',
        state === 'expired' &&
          'bg-[var(--warning-soft)] text-[var(--warning-text)]'
      )}
    >
      <span
        className={cn(
          'size-1.5 rounded-full',
          state === 'open' && 'bg-[var(--success-solid)]',
          state === 'closed' && 'bg-muted-foreground/60',
          state === 'expired' && 'bg-[var(--warning-solid)]'
        )}
      />
      {label}
    </span>
  )
}

export function MyCollectionsView() {
  const { t } = useTranslation('collection')
  const { t: tc } = useTranslation('common')
  const navigate = useNavigate()
  const { slug } = useParams<{ slug: string }>()
  const { hasPermission } = usePermission()
  const canShare = hasPermission('file:share')
  const canWrite = hasPermission('file:write')

  const [keywordInput, setKeywordInput] = useState('')
  const [keyword, setKeyword] = useState('')
  const [status, setStatus] = useState<'ALL' | FileCollectionStatus>('ALL')
  const [page, setPage] = useState(1)
  const [pageSize, setPageSize] = useState(10)
  const [total, setTotal] = useState(0)
  const [loading, setLoading] = useState(false)
  const [loadError, setLoadError] = useState(false)
  const [collections, setCollections] = useState<FileCollection[]>([])

  const [recordsOpen, setRecordsOpen] = useState(false)
  const [activeCollection, setActiveCollection] =
    useState<FileCollection | null>(null)
  const [records, setRecords] = useState<FileCollectionSubmission[]>([])
  const [recordsLoading, setRecordsLoading] = useState(false)
  const [recordsPage, setRecordsPage] = useState(1)
  const [recordsPageSize, setRecordsPageSize] = useState(10)
  const [recordsTotal, setRecordsTotal] = useState(0)

  const [deleteDialogOpen, setDeleteDialogOpen] = useState(false)
  const [deletingCollection, setDeletingCollection] =
    useState<FileCollection | null>(null)
  const [deleting, setDeleting] = useState(false)

  const fetchCollections = useCallback(async () => {
    setLoading(true)
    setLoadError(false)
    try {
      const result = await getFileCollectionPage({
        keyword: keyword || undefined,
        status: status === 'ALL' ? undefined : status,
        page,
        pageSize,
        orderBy: 'createdAt',
        orderDirection: 'DESC',
      })
      setCollections(result.records)
      setTotal(Number(result.total || 0))
    } catch {
      setLoadError(true)
    } finally {
      setLoading(false)
    }
  }, [keyword, page, pageSize, status])

  useEffect(() => {
    const trimmed = keywordInput.trim()
    if (trimmed === keyword) return
    const timer = window.setTimeout(() => {
      setPage(1)
      setKeyword(trimmed)
    }, 300)
    return () => window.clearTimeout(timer)
  }, [keywordInput, keyword])

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    void fetchCollections()
  }, [fetchCollections])

  const fetchRecords = useCallback(async () => {
    if (!activeCollection) return
    setRecordsLoading(true)
    try {
      const result = await getFileCollectionSubmissions(activeCollection.id, {
        page: recordsPage,
        pageSize: recordsPageSize,
      })
      setRecords(result.records)
      setRecordsTotal(Number(result.total || 0))
    } finally {
      setRecordsLoading(false)
    }
  }, [activeCollection, recordsPage, recordsPageSize])

  useEffect(() => {
    if (recordsOpen) {
      // eslint-disable-next-line react-hooks/set-state-in-effect
      void fetchRecords()
    }
  }, [recordsOpen, fetchRecords])

  const collectionUrl = (collection: FileCollection) =>
    `${window.location.origin}/collect/${collection.id}`

  const handleCopyLink = async (collection: FileCollection) => {
    await copyTextToClipboard(collectionUrl(collection))
    toast.success(t('manager.copied'))
  }

  const handleStatus = async (collection: FileCollection) => {
    const nextStatus: FileCollectionStatus =
      collection.status === 'OPEN' ? 'CLOSED' : 'OPEN'
    if (nextStatus === 'OPEN' && !canWrite) return
    await updateFileCollectionStatus(collection.id, nextStatus)
    toast.success(t('manager.statusUpdated'))
    void fetchCollections()
  }

  const requestDelete = (collection: FileCollection) => {
    setDeletingCollection(collection)
    setDeleteDialogOpen(true)
  }

  const confirmDelete = async () => {
    if (!deletingCollection || deleting) return

    const collection = deletingCollection
    setDeleting(true)
    try {
      await deleteFileCollection(collection.id)
      toast.success(t('manager.deleted'))
      setDeleteDialogOpen(false)
      setDeletingCollection(null)

      if (activeCollection?.id === collection.id) {
        setRecordsOpen(false)
        setActiveCollection(null)
      }

      const shouldGoToPreviousPage = collections.length === 1 && page > 1
      setCollections((current) =>
        current.filter((item) => item.id !== collection.id)
      )
      setTotal((current) => Math.max(0, current - 1))

      if (shouldGoToPreviousPage) {
        setPage((current) => Math.max(1, current - 1))
      } else {
        void fetchCollections()
      }
    } catch (error: unknown) {
      const handled =
        typeof error === 'object' &&
        error !== null &&
        'handled' in error &&
        error.handled === true
      if (!handled) toast.error(t('manager.deleteFailed'))
    } finally {
      setDeleting(false)
    }
  }

  const openRecords = (collection: FileCollection) => {
    setActiveCollection(collection)
    setRecords([])
    setRecordsPage(1)
    setRecordsOpen(true)
  }

  const effectiveStatus = (collection: FileCollection): EffectiveStatus => {
    if (collection.expired) return 'expired'
    return collection.status === 'OPEN' ? 'open' : 'closed'
  }

  const stats = useMemo(() => {
    let activeCount = 0
    let submissionSum = 0
    let sizeSum = 0
    for (const c of collections) {
      if (!c.expired && c.status === 'OPEN') activeCount += 1
      submissionSum += Number(c.submissionCount || 0)
      sizeSum += Number(c.totalSize || 0)
    }
    return { activeCount, submissionSum, sizeSum }
  }, [collections])

  const totalPages = Math.max(1, Math.ceil(total / pageSize))
  const recordPages = Math.max(1, Math.ceil(recordsTotal / recordsPageSize))

  const statusTabs: { value: 'ALL' | FileCollectionStatus; label: string }[] = [
    { value: 'ALL', label: t('manager.allStatus') },
    { value: 'OPEN', label: t('manager.open') },
    { value: 'CLOSED', label: t('manager.closed') },
  ]

  return (
    <div className='flex h-full flex-col'>
      {/* 顶部标题与页面级动作栏（仅保留全局操作，筛选贴合表格） */}
      <div>
        <div className='flex w-full flex-wrap items-center justify-between gap-3 px-6 pt-5 pb-3'>
          <div className='flex min-w-0 items-center gap-3'>
            <SidebarTrigger className='md:hidden' />
            <div className='min-w-0'>
              <div className='flex items-center gap-2.5'>
                <h1 className='text-xl font-semibold tracking-[-0.01em] text-foreground'>
                  {t('manager.title')}
                </h1>
                {!loading && total > 0 ? (
                  <span className='inline-flex h-5 min-w-5 items-center justify-center rounded-full bg-muted px-2 font-mono text-[11px] font-medium text-muted-foreground tabular-nums'>
                    {total}
                  </span>
                ) : null}
              </div>
              <p className='mt-0.5 text-xs text-muted-foreground'>
                {t('manager.subtitle')}
              </p>
            </div>
          </div>

          <div className='flex items-center gap-2'>
            <Button
              variant='outline'
              size='sm'
              className='h-8 gap-1.5 text-compact'
              onClick={() => void fetchCollections()}
              disabled={loading}
            >
              <RefreshCw className={cn('size-3.5', loading && 'animate-spin')} />
              <span>{tc('refresh')}</span>
            </Button>
          </div>
        </div>
      </div>

      {/* 主内容区（全宽布局，筛选栏与表格合为一体） */}
      <div className='flex-1 overflow-auto'>
        <div className='flex w-full flex-col gap-5 px-6 pt-2 pb-6'>
          {/* 顶部 4 卡概览指标条（筛选/搜索为空时保持稳定，避免页面剧烈跳动） */}
          {!loadError ? (
            <div className='grid grid-cols-2 gap-3 lg:grid-cols-4'>
              <div className='flex items-center justify-between rounded-2xl border border-border/80 bg-card px-4 py-3.5 shadow-[var(--cast-card)]'>
                <div>
                  <div className='text-xs text-muted-foreground'>
                    {t('manager.statTotal')}
                  </div>
                  <div className='mt-1 text-xl font-semibold tracking-[-0.02em] text-foreground tabular-nums'>
                    {total}
                  </div>
                </div>
                <span className='flex size-9 items-center justify-center rounded-lg bg-brand-soft text-brand-text'>
                  <Inbox className='size-4' />
                </span>
              </div>

              <div className='flex items-center justify-between rounded-2xl border border-border/80 bg-card px-4 py-3.5 shadow-[var(--cast-card)]'>
                <div>
                  <div className='text-xs text-muted-foreground'>
                    {t('manager.statActive')}
                  </div>
                  <div className='mt-1 flex items-center gap-2 text-xl font-semibold tracking-[-0.02em] text-foreground tabular-nums'>
                    <span>{stats.activeCount}</span>
                    <span className='size-2 rounded-full bg-[var(--success-solid)]' />
                  </div>
                </div>
                <span className='flex size-9 items-center justify-center rounded-lg bg-[var(--success-soft)] text-[var(--success-text)]'>
                  <Power className='size-4' />
                </span>
              </div>

              <div className='flex items-center justify-between rounded-2xl border border-border/80 bg-card px-4 py-3.5 shadow-[var(--cast-card)]'>
                <div>
                  <div className='text-xs text-muted-foreground'>
                    {t('manager.statSubmissions')}
                  </div>
                  <div className='mt-1 text-xl font-semibold tracking-[-0.02em] text-foreground tabular-nums'>
                    {stats.submissionSum}
                  </div>
                </div>
                <span className='flex size-9 items-center justify-center rounded-lg bg-muted text-muted-foreground'>
                  <Users className='size-4' />
                </span>
              </div>

              <div className='flex items-center justify-between rounded-2xl border border-border/80 bg-card px-4 py-3.5 shadow-[var(--cast-card)]'>
                <div>
                  <div className='text-xs text-muted-foreground'>
                    {t('manager.statVolume')}
                  </div>
                  <div className='mt-1 text-xl font-semibold tracking-[-0.02em] text-foreground tabular-nums'>
                    {formatFileSize(stats.sizeSum)}
                  </div>
                </div>
                <span className='flex size-9 items-center justify-center rounded-lg bg-muted text-muted-foreground'>
                  <HardDrive className='size-4' />
                </span>
              </div>
            </div>
          ) : null}

          {/* 一体化数据卡片：顶部贴合筛选栏 + 正下方数据表格 */}
          <div className='overflow-hidden rounded-2xl border border-border/80 bg-card p-4 shadow-[var(--cast-card)]'>
            {/* 贴合式筛选栏（左对齐，紧邻首列） */}
            <div className='mb-3.5 flex flex-wrap items-center justify-between gap-2.5'>
              <div className='flex flex-1 flex-wrap items-center gap-2'>
                <div className='relative w-full sm:w-72'>
                  <Search className='pointer-events-none absolute top-1/2 left-2.5 size-3.5 -translate-y-1/2 text-muted-foreground' />
                  <Input
                    value={keywordInput}
                    className='h-8 bg-background pr-7 pl-8 text-compact shadow-none'
                    placeholder={t('manager.searchPlaceholder')}
                    onChange={(event) => setKeywordInput(event.target.value)}
                    onKeyDown={(event) => {
                      if (event.key === 'Enter') {
                        setPage(1)
                        setKeyword(keywordInput.trim())
                      }
                    }}
                  />
                  {keywordInput ? (
                    <button
                      type='button'
                      aria-label={tc('close')}
                      onClick={() => {
                        setKeywordInput('')
                        if (keyword) {
                          setPage(1)
                          setKeyword('')
                        }
                      }}
                      className='absolute top-1/2 right-2 -translate-y-1/2 rounded p-0.5 text-muted-foreground hover:text-foreground'
                    >
                      <X className='size-3.5' />
                    </button>
                  ) : null}
                </div>

                <div
                  role='group'
                  className='inline-flex h-8 items-center rounded-lg border border-border/60 bg-muted/65 p-0.5'
                >
                  {statusTabs.map((tab) => {
                    const active = status === tab.value
                    return (
                      <button
                        key={tab.value}
                        type='button'
                        onClick={() => {
                          setPage(1)
                          setStatus(tab.value)
                        }}
                        className={cn(
                          'h-7 rounded-md px-2.5 text-xs font-medium transition-[background-color,color,box-shadow] duration-150',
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

                {(keyword || status !== 'ALL') && (
                  <Button
                    type='button'
                    variant='ghost'
                    size='sm'
                    className='h-8 gap-1 px-2 text-xs text-muted-foreground hover:text-foreground'
                    onClick={() => {
                      setKeywordInput('')
                      setKeyword('')
                      setStatus('ALL')
                      setPage(1)
                    }}
                  >
                    <span>{tc('reset')}</span>
                    <X className='size-3.5' />
                  </Button>
                )}
              </div>
            </div>

            {loading ? (
              <TableCardSkeleton rows={5} bordered={false} />
            ) : loadError ? (
              <div className='py-14'>
                <ErrorState onRetry={() => void fetchCollections()} />
              </div>
            ) : (
              <Table>
                  <TableHeader>
                    <TableRow className='hover:bg-transparent'>
                      <TableHead>{t('manager.name')}</TableHead>
                      <TableHead>{t('manager.target')}</TableHead>
                      <TableHead>{t('manager.expire')}</TableHead>
                      <TableHead className='text-right'>
                        {t('manager.submissions')}
                      </TableHead>
                      <TableHead className='text-right'>
                        {t('manager.files')}
                      </TableHead>
                      <TableHead className='text-right'>
                        {t('manager.size')}
                      </TableHead>
                      <TableHead className='w-[150px] text-right'>
                        {t('manager.actions')}
                      </TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {collections.length === 0 ? (
                      <TableRow className='hover:bg-transparent'>
                        <TableCell colSpan={7} className='h-56 text-center'>
                          <Empty className='border-none py-6'>
                            <EmptyHeader>
                              <EmptyMedia variant='icon'>
                                {keyword || status !== 'ALL' ? (
                                  <Search className='size-5' />
                                ) : (
                                  <Inbox className='size-6' />
                                )}
                              </EmptyMedia>
                              <EmptyTitle>
                                {keyword || status !== 'ALL'
                                  ? t('manager.noMatch', {
                                      defaultValue: '没有匹配的文件收集',
                                    })
                                  : t('manager.empty')}
                              </EmptyTitle>
                              <EmptyDescription>
                                {keyword || status !== 'ALL'
                                  ? t('manager.noMatchHint', {
                                      defaultValue:
                                        '调整搜索词或状态筛选，或重置筛选查看全部',
                                    })
                                  : t('manager.emptyHint')}
                              </EmptyDescription>
                            </EmptyHeader>
                            {(keyword || status !== 'ALL') && (
                              <Button
                                type='button'
                                variant='outline'
                                size='sm'
                                className='mt-3 h-8 gap-1 text-xs'
                                onClick={() => {
                                  setKeywordInput('')
                                  setKeyword('')
                                  setStatus('ALL')
                                  setPage(1)
                                }}
                              >
                                <span>{tc('resetFilter')}</span>
                                <X className='size-3.5' />
                              </Button>
                            )}
                          </Empty>
                        </TableCell>
                      </TableRow>
                    ) : (
                      collections.map((collection) => {
                      const state = effectiveStatus(collection)
                      return (
                        <TableRow
                          key={collection.id}
                          className='group h-14 border-b border-border/50 last:border-b-0 transition-colors hover:bg-muted/35'
                        >
                          <TableCell className='px-4'>
                            <div className='flex min-w-0 items-center gap-3'>
                              <span
                                className={cn(
                                  'flex size-8 shrink-0 items-center justify-center rounded-lg',
                                  state === 'open'
                                    ? 'bg-brand-soft text-brand-text'
                                    : 'bg-muted text-muted-foreground'
                                )}
                              >
                                <Inbox className='size-4' />
                              </span>
                              <div className='flex min-w-0 items-center gap-2'>
                                <span
                                  className='max-w-[220px] truncate text-compact font-semibold text-foreground'
                                  title={collection.collectionName}
                                >
                                  {collection.collectionName}
                                </span>
                                <StatusPill
                                  state={state}
                                  label={t(`manager.${state}`)}
                                />
                              </div>
                            </div>
                          </TableCell>

                          <TableCell className='px-4'>
                            <div className='flex max-w-[200px] items-center gap-2'>
                              <FileIcon type='folder' size={18} />
                              <span
                                className='truncate text-compact text-foreground'
                                title={collection.targetFolderName}
                              >
                                {collection.targetFolderName}
                              </span>
                            </div>
                          </TableCell>

                          <TableCell className='px-4 text-xs text-muted-foreground tabular-nums'>
                            <div className='inline-flex items-center gap-1.5'>
                              <Clock className='size-3.5 text-muted-foreground/70' />
                              <span>
                                {collection.expireTime
                                  ? dayjs(collection.expireTime).format(
                                      'YYYY-MM-DD HH:mm'
                                    )
                                  : t('manager.permanent')}
                              </span>
                            </div>
                          </TableCell>

                          <TableCell className='px-4 text-right text-compact font-medium text-foreground tabular-nums'>
                            {collection.submissionCount}
                          </TableCell>

                          <TableCell className='px-4 text-right text-compact text-muted-foreground tabular-nums'>
                            {collection.fileCount}
                          </TableCell>

                          <TableCell className='px-4 text-right text-xs font-medium text-muted-foreground tabular-nums'>
                            {formatFileSize(collection.totalSize || 0)}
                          </TableCell>

                          <TableCell className='px-4 text-right'>
                            <TooltipProvider>
                              <div className='inline-flex items-center justify-end gap-0.5'>
                                <Tooltip>
                                  <TooltipTrigger asChild>
                                    <Button
                                      variant='ghost'
                                      size='icon'
                                      className='size-8 rounded-lg text-muted-foreground transition-colors hover:bg-brand-soft hover:text-brand-text'
                                      onClick={() => void handleCopyLink(collection)}
                                      aria-label={t('manager.copyLink')}
                                    >
                                      <Copy className='size-4' />
                                    </Button>
                                  </TooltipTrigger>
                                  <TooltipContent>
                                    {t('manager.copyLink')}
                                  </TooltipContent>
                                </Tooltip>

                                <Tooltip>
                                  <TooltipTrigger asChild>
                                    <Button
                                      variant='ghost'
                                      size='icon'
                                      className='size-8 rounded-lg text-muted-foreground transition-colors hover:bg-accent hover:text-foreground'
                                      onClick={() => openRecords(collection)}
                                      aria-label={t('manager.records')}
                                    >
                                      <FileStack className='size-4' />
                                    </Button>
                                  </TooltipTrigger>
                                  <TooltipContent>
                                    {t('manager.records')}
                                  </TooltipContent>
                                </Tooltip>

                                <DropdownMenu>
                                  <DropdownMenuTrigger asChild>
                                    <Button
                                      variant='ghost'
                                      size='icon'
                                      className='size-8 rounded-lg text-muted-foreground transition-colors hover:bg-accent hover:text-foreground data-[state=open]:bg-accent data-[state=open]:text-foreground'
                                      aria-label={tc('more')}
                                    >
                                      <MoreHorizontal className='size-4' />
                                    </Button>
                                  </DropdownMenuTrigger>
                                  <DropdownMenuContent align='end' className='w-40'>
                                    <DropdownMenuItem
                                      disabled={
                                        collection.status === 'CLOSED' && !canWrite
                                      }
                                      onClick={() => void handleStatus(collection)}
                                    >
                                      <Power className='size-4' />
                                      {collection.status === 'OPEN'
                                        ? t('manager.close')
                                        : t('manager.reopen')}
                                    </DropdownMenuItem>
                                    <DropdownMenuSeparator />
                                    <DropdownMenuItem
                                      disabled={!canShare || !canWrite}
                                      className='text-destructive focus:text-destructive'
                                      onClick={() => requestDelete(collection)}
                                    >
                                      <Trash2 className='size-4' />
                                      {t('manager.delete')}
                                    </DropdownMenuItem>
                                  </DropdownMenuContent>
                                </DropdownMenu>
                              </div>
                            </TooltipProvider>
                          </TableCell>
                        </TableRow>
                      )
                    })
                    )}
                  </TableBody>
                </Table>
            )}
          </div>

          {/* 卡片外置简洁分页栏（始终锚定，避免空结果时底部消失） */}
          {!loadError && (
            <SimplePagination
              className='px-1'
              page={page}
              totalPages={totalPages}
              pageSize={pageSize}
              onPageSizeChange={(size) => {
                setPageSize(size)
                setPage(1)
              }}
              summary={t('manager.totalCount', { count: total })}
              onPageChange={setPage}
              disabled={loading}
            />
          )}
        </div>
      </div>

      {/* 提交记录弹窗 */}
      <Dialog open={recordsOpen} onOpenChange={setRecordsOpen}>
        <DialogContent className='flex max-h-[85vh] flex-col gap-0 overflow-hidden p-0 sm:max-w-5xl'>
          <DialogHeader className='border-b border-border/70 px-6 py-4'>
            <div className='flex flex-wrap items-center gap-2.5 pr-6'>
              <span className='flex size-8 shrink-0 items-center justify-center rounded-lg bg-brand-soft text-brand-text'>
                <FileStack className='size-4' />
              </span>
              <div className='min-w-0'>
                <div className='flex items-center gap-2'>
                  <DialogTitle className='truncate text-base font-semibold'>
                    {t('manager.records')} · {activeCollection?.collectionName}
                  </DialogTitle>
                  {activeCollection ? (
                    <StatusPill
                      state={effectiveStatus(activeCollection)}
                      label={t(`manager.${effectiveStatus(activeCollection)}`)}
                    />
                  ) : null}
                </div>
                {activeCollection ? (
                  <DialogDescription className='mt-0.5 text-xs tabular-nums'>
                    {t('manager.recordsSummary', {
                      count: recordsTotal || activeCollection.submissionCount || 0,
                      files: activeCollection.fileCount || 0,
                      size: formatFileSize(activeCollection.totalSize || 0),
                    })}
                  </DialogDescription>
                ) : null}
              </div>
            </div>
          </DialogHeader>

          <div className='flex-1 overflow-y-auto px-6 py-4'>
            {recordsLoading ? (
              <TableCardSkeleton rows={4} />
            ) : records.length === 0 ? (
              <div className='py-10'>
                <Empty>
                  <EmptyHeader>
                    <EmptyMedia variant='icon'>
                      <Inbox className='size-6' />
                    </EmptyMedia>
                    <EmptyTitle>{t('manager.noRecords')}</EmptyTitle>
                  </EmptyHeader>
                </Empty>
              </div>
            ) : (
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead className='whitespace-nowrap'>
                      {t('manager.submitter')}
                    </TableHead>
                    <TableHead className='whitespace-nowrap'>
                      {t('manager.submittedAt')}
                    </TableHead>
                    <TableHead className='whitespace-nowrap'>
                      {t('manager.completedAt')}
                    </TableHead>
                    <TableHead className='whitespace-nowrap text-right'>
                      {t('manager.files')}
                    </TableHead>
                    <TableHead className='whitespace-nowrap text-right'>
                      {t('manager.size')}
                    </TableHead>
                    <TableHead className='whitespace-nowrap'>
                      {t('manager.ip')}
                    </TableHead>
                    <TableHead className='w-[72px] whitespace-nowrap text-right'>
                      {t('manager.actions')}
                    </TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {records.map((record) => {
                    const isDone = record.status === 'COMPLETED'
                    const initial =
                      record.submitterName?.trim().slice(0, 1).toUpperCase() ||
                      '?'
                    return (
                      <TableRow key={record.id}>
                        <TableCell>
                          <div className='flex items-center gap-2.5'>
                            <span className='flex size-7 shrink-0 items-center justify-center rounded-full bg-brand-soft text-xs font-semibold text-brand-text'>
                              {initial}
                            </span>
                            <div className='flex min-w-0 items-center gap-2'>
                              <span
                                className='max-w-[160px] truncate text-compact font-medium text-foreground'
                                title={record.submitterName}
                              >
                                {record.submitterName}
                              </span>
                              <span
                                className={cn(
                                  'inline-flex shrink-0 items-center gap-1 whitespace-nowrap rounded-full px-2 py-0.5 text-[11px] font-medium',
                                  isDone
                                    ? 'bg-[var(--success-soft)] text-[var(--success-text)]'
                                    : 'bg-[var(--warning-soft)] text-[var(--warning-text)]'
                                )}
                              >
                                <span
                                  className={cn(
                                    'size-1.5 rounded-full',
                                    isDone
                                      ? 'bg-[var(--success-solid)]'
                                      : 'bg-[var(--warning-solid)]'
                                  )}
                                />
                                {isDone
                                  ? t('manager.completed')
                                  : t('manager.uploading')}
                              </span>
                            </div>
                          </div>
                        </TableCell>

                        <TableCell className='whitespace-nowrap text-xs text-muted-foreground tabular-nums'>
                          {dayjs(record.createdAt).format('YYYY-MM-DD HH:mm')}
                        </TableCell>

                        <TableCell className='whitespace-nowrap text-xs text-muted-foreground tabular-nums'>
                          {record.completedAt
                            ? dayjs(record.completedAt).format(
                                'YYYY-MM-DD HH:mm'
                              )
                            : '—'}
                        </TableCell>

                        <TableCell className='whitespace-nowrap text-right text-compact font-medium text-foreground tabular-nums'>
                          {record.fileCount}
                        </TableCell>

                        <TableCell className='whitespace-nowrap text-right text-xs font-medium text-muted-foreground tabular-nums'>
                          {formatFileSize(record.totalSize || 0)}
                        </TableCell>

                        <TableCell className='whitespace-nowrap'>
                          {record.submitterIp ? (
                            <span className='inline-flex rounded-md bg-muted/80 px-2 py-0.5 font-mono text-[11px] text-muted-foreground'>
                              {record.submitterIp}
                            </span>
                          ) : (
                            <span className='text-xs text-muted-foreground'>
                              —
                            </span>
                          )}
                        </TableCell>

                        <TableCell className='text-right'>
                          <TooltipProvider>
                            <Tooltip>
                              <TooltipTrigger asChild>
                                <Button
                                  variant='ghost'
                                  size='icon'
                                  className='size-8 rounded-lg text-muted-foreground transition-colors hover:bg-brand-soft hover:text-brand-text'
                                  aria-label={t('manager.openFolder')}
                                  onClick={() => {
                                    setRecordsOpen(false)
                                    navigate(
                                      `/w/${slug}/files?parentId=${record.folderId}`
                                    )
                                  }}
                                >
                                  <FolderOpen className='size-4' />
                                </Button>
                              </TooltipTrigger>
                              <TooltipContent>
                                {t('manager.openFolder')}
                              </TooltipContent>
                            </Tooltip>
                          </TooltipProvider>
                        </TableCell>
                      </TableRow>
                    )
                  })}
                </TableBody>
              </Table>
            )}
          </div>

          {recordsTotal > 0 && (
            <div className='border-t border-border/60 px-6 py-3'>
              <SimplePagination
                page={recordsPage}
                totalPages={recordPages}
                pageSize={recordsPageSize}
                onPageSizeChange={(size) => {
                  setRecordsPageSize(size)
                  setRecordsPage(1)
                }}
                summary={t('manager.totalCount', { count: recordsTotal })}
                onPageChange={setRecordsPage}
                disabled={recordsLoading}
              />
            </div>
          )}
        </DialogContent>
      </Dialog>

      <ConfirmDialog
        open={deleteDialogOpen}
        onOpenChange={(open) => {
          setDeleteDialogOpen(open)
          if (!open && !deleting) setDeletingCollection(null)
        }}
        title={t('manager.deleteTitle')}
        desc={t('manager.deleteDescription', {
          name: deletingCollection?.collectionName ?? '',
        })}
        cancelBtnText={tc('cancel')}
        confirmText={deleting ? t('manager.deleting') : t('manager.delete')}
        destructive
        isLoading={deleting}
        handleConfirm={() => void confirmDelete()}
      />
    </div>
  )
}
