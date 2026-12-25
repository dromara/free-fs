import {
  ChevronLeft,
  ChevronRight,
  ChevronsLeft,
  ChevronsRight,
} from 'lucide-react'
import { useTranslation } from 'react-i18next'
import { type Table } from '@tanstack/react-table'
import { cn, getPageNumbers } from '@/lib/utils'
import { Button } from '@/components/ui/button'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'

const DEFAULT_PAGE_SIZE_OPTIONS = [10, 20, 30, 50]

function formatPageSizeLabel(size: number, language: string) {
  return language.startsWith('zh') ? `${size} 条` : `${size} / page`
}

type DataTablePaginationProps<TData> = {
  table: Table<TData>
  totalCount?: number
  summary?: string
  pageSizeOptions?: number[]
  className?: string
}

export function DataTablePagination<TData>({
  table,
  totalCount,
  summary,
  pageSizeOptions = DEFAULT_PAGE_SIZE_OPTIONS,
  className,
}: DataTablePaginationProps<TData>) {
  const { t, i18n } = useTranslation('common')
  const currentPage = table.getState().pagination.pageIndex + 1
  const totalPages = table.getPageCount()
  const pageSize = table.getState().pagination.pageSize
  const pageNumbers = getPageNumbers(currentPage, totalPages)

  const resolvedCount =
    totalCount ?? table.getFilteredRowModel().rows.length
  const leftSummary =
    summary ?? t('listTotalItems', { count: resolvedCount })

  return (
    <div
      className={cn(
        'flex flex-wrap items-center justify-between gap-3',
        className
      )}
    >
      <div className='whitespace-nowrap text-compact text-muted-foreground tabular-nums'>
        {leftSummary}
      </div>

      <div className='flex items-center gap-3'>
        <Select
          value={`${pageSize}`}
          onValueChange={(value) => {
            table.setPageSize(Number(value))
          }}
        >
          <SelectTrigger size='sm' className='h-8 min-w-[78px] text-xs'>
            <SelectValue>
              {formatPageSizeLabel(pageSize, i18n.language)}
            </SelectValue>
          </SelectTrigger>
          <SelectContent side='top'>
            {pageSizeOptions.map((size) => (
              <SelectItem key={size} value={`${size}`}>
                {formatPageSizeLabel(size, i18n.language)}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>

        <div className='flex items-center gap-1'>
          <Button
            variant='ghost'
            size='icon'
            className='hidden size-8 text-muted-foreground sm:inline-flex'
            onClick={() => table.setPageIndex(0)}
            disabled={!table.getCanPreviousPage()}
          >
            <span className='sr-only'>{t('pagination.first')}</span>
            <ChevronsLeft className='size-4' />
          </Button>
          <Button
            variant='ghost'
            size='icon'
            className='size-8 text-muted-foreground'
            onClick={() => table.previousPage()}
            disabled={!table.getCanPreviousPage()}
          >
            <span className='sr-only'>{t('pagination.prev')}</span>
            <ChevronLeft className='size-4' />
          </Button>

          {pageNumbers.map((pageNumber, index) => (
            <div key={`${pageNumber}-${index}`} className='flex items-center'>
              {pageNumber === '...' ? (
                <span className='px-1.5 text-compact text-muted-foreground'>
                  ...
                </span>
              ) : (
                <Button
                  variant='ghost'
                  className={cn(
                    'h-8 min-w-8 px-2 text-compact tabular-nums',
                    currentPage === pageNumber
                      ? 'bg-brand-soft font-semibold text-brand-text hover:bg-brand-soft hover:text-brand-text'
                      : 'text-muted-foreground hover:text-foreground'
                  )}
                  onClick={() => table.setPageIndex((pageNumber as number) - 1)}
                >
                  <span className='sr-only'>
                    {t('pagination.pageSr', { n: pageNumber })}
                  </span>
                  {pageNumber}
                </Button>
              )}
            </div>
          ))}

          <Button
            variant='ghost'
            size='icon'
            className='size-8 text-muted-foreground'
            onClick={() => table.nextPage()}
            disabled={!table.getCanNextPage()}
          >
            <span className='sr-only'>{t('pagination.next')}</span>
            <ChevronRight className='size-4' />
          </Button>
          <Button
            variant='ghost'
            size='icon'
            className='hidden size-8 text-muted-foreground sm:inline-flex'
            onClick={() => table.setPageIndex(table.getPageCount() - 1)}
            disabled={!table.getCanNextPage()}
          >
            <span className='sr-only'>{t('pagination.last')}</span>
            <ChevronsRight className='size-4' />
          </Button>
        </div>
      </div>
    </div>
  )
}

type SimplePaginationProps = {
  page: number
  totalPages: number
  summary: string
  onPageChange: (nextPage: number) => void
  pageSize?: number
  onPageSizeChange?: (nextPageSize: number) => void
  pageSizeOptions?: number[]
  disabled?: boolean
  className?: string
}

/** 服务端分页统一底栏：左总数 + 右每页条数选择与无边框柔和页码 */
export function SimplePagination({
  page,
  totalPages,
  summary,
  onPageChange,
  pageSize,
  onPageSizeChange,
  pageSizeOptions = DEFAULT_PAGE_SIZE_OPTIONS,
  disabled = false,
  className,
}: SimplePaginationProps) {
  const { t, i18n } = useTranslation('common')
  const safeTotal = Math.max(1, totalPages)
  const pageNumbers = getPageNumbers(page, safeTotal)

  return (
    <div
      className={cn(
        'flex flex-wrap items-center justify-between gap-3',
        className
      )}
    >
      <span className='whitespace-nowrap text-compact text-muted-foreground tabular-nums'>
        {summary}
      </span>

      <div className='flex items-center gap-3'>
        {pageSize !== undefined && onPageSizeChange && (
          <Select
            value={`${pageSize}`}
            disabled={disabled}
            onValueChange={(value) => {
              onPageSizeChange(Number(value))
            }}
          >
            <SelectTrigger size='sm' className='h-8 min-w-[78px] text-xs'>
              <SelectValue>
                {formatPageSizeLabel(pageSize, i18n.language)}
              </SelectValue>
            </SelectTrigger>
            <SelectContent side='top'>
              {pageSizeOptions.map((size) => (
                <SelectItem key={size} value={`${size}`}>
                  {formatPageSizeLabel(size, i18n.language)}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        )}

        <div className='flex items-center gap-1'>
          <Button
            type='button'
            variant='ghost'
            size='icon'
            className='hidden size-8 text-muted-foreground sm:inline-flex'
            onClick={() => onPageChange(1)}
            disabled={disabled || page <= 1}
          >
            <span className='sr-only'>{t('pagination.first')}</span>
            <ChevronsLeft className='size-4' />
          </Button>
          <Button
            type='button'
            variant='ghost'
            size='icon'
            className='size-8 text-muted-foreground'
            onClick={() => onPageChange(Math.max(1, page - 1))}
            disabled={disabled || page <= 1}
          >
            <span className='sr-only'>{t('pagination.prev')}</span>
            <ChevronLeft className='size-4' />
          </Button>

          {pageNumbers.map((pageNumber, index) => (
            <div key={`${pageNumber}-${index}`} className='flex items-center'>
              {pageNumber === '...' ? (
                <span className='px-1.5 text-compact text-muted-foreground'>
                  ...
                </span>
              ) : (
                <Button
                  type='button'
                  variant='ghost'
                  className={cn(
                    'h-8 min-w-8 px-2 text-compact tabular-nums',
                    page === pageNumber
                      ? 'bg-brand-soft font-semibold text-brand-text hover:bg-brand-soft hover:text-brand-text'
                      : 'text-muted-foreground hover:text-foreground'
                  )}
                  disabled={disabled}
                  onClick={() => onPageChange(pageNumber as number)}
                >
                  <span className='sr-only'>
                    {t('pagination.pageSr', { n: pageNumber })}
                  </span>
                  {pageNumber}
                </Button>
              )}
            </div>
          ))}

          <Button
            type='button'
            variant='ghost'
            size='icon'
            className='size-8 text-muted-foreground'
            onClick={() => onPageChange(Math.min(safeTotal, page + 1))}
            disabled={disabled || page >= safeTotal}
          >
            <span className='sr-only'>{t('pagination.next')}</span>
            <ChevronRight className='size-4' />
          </Button>
          <Button
            type='button'
            variant='ghost'
            size='icon'
            className='hidden size-8 text-muted-foreground sm:inline-flex'
            onClick={() => onPageChange(safeTotal)}
            disabled={disabled || page >= safeTotal}
          >
            <span className='sr-only'>{t('pagination.last')}</span>
            <ChevronsRight className='size-4' />
          </Button>
        </div>
      </div>
    </div>
  )
}
