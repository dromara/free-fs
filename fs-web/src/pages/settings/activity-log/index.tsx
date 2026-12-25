import { useCallback, useEffect, useMemo, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Skeleton } from '@/components/ui/skeleton'
import dayjs from 'dayjs'
import { Search, RefreshCw, X } from 'lucide-react'
import { SimplePagination } from '@/components/data-table/pagination'
import { toast } from 'sonner'
import { getOperationLogs } from '@/api/log'
import type {
  OperationLogItem,
  OperationLogStatus,
} from '@/types/log'
import { formatOperationLogDetail } from '@/utils/format'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import { Badge } from '@/components/ui/badge'
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table'
import {
  SettingsPageDescription,
  SettingsPageTitle,
} from '../components/settings-page-header'

const DEFAULT_PAGE_SIZE = 20

const OPERATION_TYPES = [
  'UPLOAD',
  'DOWNLOAD',
  'CREATE_FOLDER',
  'COPY',
  'MOVE',
  'RENAME',
  'DELETE',
  'RESTORE',
  'PERMANENT_DELETE',
  'CLEAR_RECYCLE',
  'CREATE_SHARE',
  'CANCEL_SHARE',
  'CREATE_COLLECTION',
  'UPDATE_COLLECTION',
  'DELETE_COLLECTION',
  'COLLECTION_UPLOAD',
  'CREATE_WORKSPACE',
  'UPDATE_WORKSPACE',
  'DELETE_WORKSPACE',
  'UPDATE_MEMBER_ROLE',
  'REMOVE_MEMBER',
  'CREATE_INVITATION',
  'CANCEL_INVITATION',
  'CREATE_ROLE',
  'UPDATE_ROLE',
  'DELETE_ROLE',
  'ADD_STORAGE',
  'UPDATE_STORAGE',
  'SWITCH_STORAGE',
  'DELETE_STORAGE',
] as const

function displayValue(value?: string | null) {
  return value?.trim() || '—'
}

function isHandledError(error: unknown): boolean {
  return (
    typeof error === 'object' &&
    error !== null &&
    'handled' in error &&
    error.handled === true
  )
}

export function SettingsLogs() {
  const { t } = useTranslation('settings')
  const { t: tc } = useTranslation('common')
  const [logs, setLogs] = useState<OperationLogItem[]>([])
  const [total, setTotal] = useState(0)
  const [page, setPage] = useState(1)
  const [pageSize, setPageSize] = useState(DEFAULT_PAGE_SIZE)
  const [keywordInput, setKeywordInput] = useState('')
  const [keyword, setKeyword] = useState('')
  const [operationType, setOperationType] = useState('ALL')
  const [status, setStatus] = useState('ALL')
  const [loading, setLoading] = useState(false)

  const totalPages = Math.max(1, Math.ceil(total / pageSize))

  const fetchLogs = useCallback(async () => {
    setLoading(true)
    try {
      const result = await getOperationLogs({
        page,
        pageSize,
        keyword: keyword || undefined,
        operationType:
          operationType === 'ALL' ? undefined : operationType,
        status:
          status === 'ALL' ? undefined : (Number(status) as OperationLogStatus),
      })
      setLogs(result?.records ?? [])
      setTotal(result?.total ?? 0)
    } catch (error: unknown) {
      if (!isHandledError(error)) toast.error(t('logs.loadFailed'))
    } finally {
      setLoading(false)
    }
  }, [keyword, operationType, page, pageSize, status, t])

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
    // 筛选条件变化后需要主动请求服务端数据。
    // eslint-disable-next-line react-hooks/set-state-in-effect
    void fetchLogs()
  }, [fetchLogs])

  const operationLabel = useMemo(
    () => (type: string, fallback?: string) => {
      const key = `logs.operationTypes.${type}`
      const translated = t(key)
      return translated === key ? displayValue(fallback) : translated
    },
    [t]
  )

  const handleSearch = (event: React.FormEvent) => {
    event.preventDefault()
    setPage(1)
    setKeyword(keywordInput.trim())
  }

  const handleFilterChange = (setter: (value: string) => void, value: string) => {
    setter(value)
    setPage(1)
  }

  return (
    <div className='flex h-full flex-col'>
      <div>
        <div className='flex w-full flex-wrap items-center justify-between gap-3 px-6 pt-5 pb-3'>
          <div className='min-w-0'>
            <SettingsPageTitle>{t('logs.pageTitle')}</SettingsPageTitle>
            <SettingsPageDescription>
              {t('logs.pageDescription')}
            </SettingsPageDescription>
          </div>
          <div className='flex items-center gap-2'>
            <Button
              type='button'
              variant='outline'
              size='sm'
              className='h-8 gap-1.5 text-compact'
              onClick={() => void fetchLogs()}
              disabled={loading}
            >
              <RefreshCw className={loading ? 'size-3.5 animate-spin' : 'size-3.5'} />
              <span>{tc('refresh')}</span>
            </Button>
          </div>
        </div>
      </div>

      <div className='flex-1 overflow-auto'>
        <div className='w-full px-6 pt-2 pb-6'>
          <div className='max-w-full overflow-hidden rounded-2xl border border-border/80 bg-card p-4 shadow-[var(--cast-card)]'>
          <form
            onSubmit={handleSearch}
            className='mb-3.5 flex w-full flex-wrap items-center gap-2'
          >
            <div className='relative w-full sm:w-64'>
              <Search className='pointer-events-none absolute top-1/2 left-2.5 size-3.5 -translate-y-1/2 text-muted-foreground' />
              <Input
                value={keywordInput}
                onChange={(event) => setKeywordInput(event.target.value)}
                placeholder={t('logs.searchPlaceholder')}
                className='h-8 bg-background pr-7 pl-8 text-compact shadow-none'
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
            <Select
              value={operationType}
              onValueChange={(value) =>
                handleFilterChange(setOperationType, value)
              }
            >
              <SelectTrigger size='sm' className='h-8 w-36 bg-background'>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value='ALL'>{t('logs.allOperations')}</SelectItem>
                {OPERATION_TYPES.map((type) => (
                  <SelectItem key={type} value={type}>
                    {operationLabel(type)}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            <Select
              value={status}
              onValueChange={(value) => handleFilterChange(setStatus, value)}
            >
              <SelectTrigger size='sm' className='h-8 w-28 bg-background'>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value='ALL'>{t('logs.allStatuses')}</SelectItem>
                <SelectItem value='0'>{t('logs.success')}</SelectItem>
                <SelectItem value='1'>{t('logs.failure')}</SelectItem>
              </SelectContent>
            </Select>
            {(keywordInput ||
              keyword ||
              operationType !== 'ALL' ||
              status !== 'ALL') && (
              <Button
                type='button'
                variant='ghost'
                size='sm'
                className='h-8 gap-1 px-2 text-xs text-muted-foreground hover:text-foreground'
                onClick={() => {
                  setKeywordInput('')
                  setKeyword('')
                  setOperationType('ALL')
                  setStatus('ALL')
                  setPage(1)
                }}
              >
                <span>{tc('reset')}</span>
                <X className='size-3.5' />
              </Button>
            )}
          </form>

          <Table
            className='min-w-[760px] table-fixed'
            containerClassName='max-w-full overflow-x-auto'
          >
            <TableHeader>
              <TableRow>
                <TableHead className='w-[17%]'>{t('logs.colTime')}</TableHead>
                <TableHead className='w-[12%]'>{t('logs.colOperator')}</TableHead>
                <TableHead className='w-[15%]'>{t('logs.colOperation')}</TableHead>
                <TableHead className='w-[19%]'>{t('logs.colTarget')}</TableHead>
                <TableHead className='w-[13%]'>{t('logs.colIp')}</TableHead>
                <TableHead className='w-[16%]'>{t('logs.colDetail')}</TableHead>
                <TableHead className='w-[8%] text-center'>{t('logs.colStatus')}</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {loading && logs.length === 0 ? (
                Array.from({ length: 6 }).map((_, i) => (
                  <TableRow key={i}>
                    <TableCell><Skeleton className='h-3.5 w-28' /></TableCell>
                    <TableCell><Skeleton className='h-3.5 w-16' /></TableCell>
                    <TableCell><Skeleton className='h-3.5 w-20' /></TableCell>
                    <TableCell><Skeleton className='h-3.5 w-28' /></TableCell>
                    <TableCell><Skeleton className='h-3.5 w-20' /></TableCell>
                    <TableCell><Skeleton className='h-3.5 w-24' /></TableCell>
                    <TableCell><Skeleton className='mx-auto h-5 w-12 rounded-md' /></TableCell>
                  </TableRow>
                ))
              ) : logs.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={7} className='py-10 text-center text-muted-foreground'>
                    {t('logs.empty')}
                  </TableCell>
                </TableRow>
              ) : (
                logs.map((log) => (
                  <TableRow key={log.id}>
                    <TableCell className='whitespace-nowrap text-xs text-muted-foreground'>
                      {log.operationTime
                        ? dayjs(log.operationTime).format('YYYY-MM-DD HH:mm:ss')
                        : '—'}
                    </TableCell>
                    <TableCell>
                      <div className='max-w-[110px] truncate text-sm' title={displayValue(log.operatorName || log.operatorId)}>
                        {displayValue(log.operatorName || log.operatorId)}
                      </div>
                    </TableCell>
                    <TableCell>
                      <div className='max-w-[140px] truncate text-sm' title={operationLabel(log.operationType, log.operationName)}>
                        {operationLabel(log.operationType, log.operationName)}
                      </div>
                    </TableCell>
                    <TableCell>
                      <div className='truncate text-sm' title={displayValue(log.targetName || log.targetId)}>
                        {displayValue(log.targetName || log.targetId)}
                      </div>
                    </TableCell>
                    <TableCell className='text-xs text-muted-foreground'>
                      {displayValue(log.operationIp)}
                    </TableCell>
                    <TableCell>
                      <div className='truncate text-xs text-muted-foreground' title={formatOperationLogDetail(log.detail || log.errorMessage)}>
                        {displayValue(formatOperationLogDetail(log.detail || log.errorMessage))}
                      </div>
                    </TableCell>
                    <TableCell className='text-center'>
                      <Badge
                        className='whitespace-nowrap'
                        variant={log.status === 0 ? 'secondary' : 'destructive'}
                      >
                        {log.status === 0 ? t('logs.success') : t('logs.failure')}
                      </Badge>
                    </TableCell>
                  </TableRow>
                ))
              )}
            </TableBody>
          </Table>
        </div>

        <SimplePagination
          className='mt-4 px-1'
          page={page}
          totalPages={totalPages}
          pageSize={pageSize}
          onPageSizeChange={(size) => {
            setPageSize(size)
            setPage(1)
          }}
          summary={t('logs.total', { count: total })}
          onPageChange={setPage}
          disabled={loading}
        />
        </div>
      </div>
    </div>
  )
}
