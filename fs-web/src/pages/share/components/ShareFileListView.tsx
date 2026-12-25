import type { FileItem, SortOrder } from '@/types/file'
import {
  ArrowDown,
  ArrowUp,
  ChevronsUpDown,
  Download,
  Eye,
} from 'lucide-react'
import { useTranslation } from 'react-i18next'
import { cn } from '@/lib/utils'
import { formatFileSize, formatFileTime } from '@/utils/format'
import { Button } from '@/components/ui/button'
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

interface ShareFileListViewProps {
  fileList: FileItem[]
  scope?: string
  onFileClick: (file: FileItem) => void
  onPreview: (file: FileItem) => void
  onDownload: (file: FileItem) => void
  orderBy: string
  orderDirection: SortOrder
  onSortChange: (field: string, direction: SortOrder) => void
}

export function ShareFileListView({
  fileList,
  scope,
  onFileClick,
  onPreview,
  onDownload,
  orderBy,
  orderDirection,
  onSortChange,
}: ShareFileListViewProps) {
  const { t } = useTranslation('share')
  const hasPreviewPermission = () => scope?.includes('preview') ?? true
  const hasDownloadPermission = () => scope?.includes('download') ?? true

  const handleRowOpen = (file: FileItem) => {
    if (file.isDir) {
      onFileClick(file)
    } else if (hasPreviewPermission()) {
      onPreview(file)
    }
  }

  const handleHeaderSort = (field: string) => {
    const nextDirection: SortOrder =
      orderBy === field
        ? orderDirection === 'ASC'
          ? 'DESC'
          : 'ASC'
        : field === 'displayName' || field === 'suffix'
          ? 'ASC'
          : 'DESC'
    onSortChange(field, nextDirection)
  }

  const renderSortIcon = (field: string) => {
    if (orderBy !== field) {
      return <ChevronsUpDown className='size-3.5 opacity-50' />
    }
    return orderDirection === 'ASC' ? (
      <ArrowUp className='size-3.5' />
    ) : (
      <ArrowDown className='size-3.5' />
    )
  }

  return (
    <TooltipProvider delayDuration={200}>
      <Table containerClassName='overflow-visible'>
        <TableHeader>
          <TableRow className='hover:bg-transparent'>
            <TableHead>
              <Button
                type='button'
                variant='ghost'
                size='sm'
                className='-ml-2 h-7 gap-1 px-2 text-xs font-medium text-muted-foreground hover:bg-transparent hover:text-foreground'
                onClick={() => handleHeaderSort('displayName')}
              >
                {t('fileList.name')}
                {renderSortIcon('displayName')}
              </Button>
            </TableHead>
            <TableHead className='w-28'>
              <Button
                type='button'
                variant='ghost'
                size='sm'
                className='-ml-2 h-7 gap-1 px-2 text-xs font-medium text-muted-foreground hover:bg-transparent hover:text-foreground'
                onClick={() => handleHeaderSort('suffix')}
              >
                {t('fileList.type')}
                {renderSortIcon('suffix')}
              </Button>
            </TableHead>
            <TableHead className='w-28 text-right'>
              <Button
                type='button'
                variant='ghost'
                size='sm'
                className='-mr-2 ml-auto h-7 gap-1 px-2 text-xs font-medium text-muted-foreground hover:bg-transparent hover:text-foreground'
                onClick={() => handleHeaderSort('size')}
              >
                {t('fileList.size')}
                {renderSortIcon('size')}
              </Button>
            </TableHead>
            <TableHead className='w-44'>
              <Button
                type='button'
                variant='ghost'
                size='sm'
                className='-ml-2 h-7 gap-1 px-2 text-xs font-medium text-muted-foreground hover:bg-transparent hover:text-foreground'
                onClick={() => handleHeaderSort('updateTime')}
              >
                {t('fileList.modified')}
                {renderSortIcon('updateTime')}
              </Button>
            </TableHead>
            <TableHead className='w-24 text-right'>
              {t('fileList.actions')}
            </TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {fileList.map((file) => (
            <TableRow
              key={file.id}
              className={cn(
                'group cursor-pointer select-none',
                !file.isDir && !hasPreviewPermission() && 'cursor-default'
              )}
              onClick={() => handleRowOpen(file)}
            >
              <TableCell>
                <div className='flex min-w-0 items-center gap-3'>
                  <FileIcon
                    type={file.isDir ? 'dir' : file.suffix || ''}
                    size={26}
                    className='shrink-0'
                  />
                  <span
                    className='min-w-0 truncate text-compact font-medium text-foreground'
                    title={file.displayName}
                  >
                    {file.displayName}
                  </span>
                </div>
              </TableCell>
              <TableCell className='text-xs text-muted-foreground'>
                {file.isDir
                  ? t('fileList.folderType')
                  : file.suffix?.toUpperCase() || t('fileList.unknownType')}
              </TableCell>
              <TableCell className='text-right text-xs tabular-nums text-muted-foreground'>
                {file.isDir ? '—' : formatFileSize(file.size)}
              </TableCell>
              <TableCell className='text-xs tabular-nums text-muted-foreground'>
                {formatFileTime(file.updateTime)}
              </TableCell>
              <TableCell
                className='text-right'
                onClick={(e) => e.stopPropagation()}
              >
                <div className='inline-flex items-center justify-end gap-0.5'>
                  {!file.isDir && hasPreviewPermission() && (
                    <Tooltip>
                      <TooltipTrigger asChild>
                        <Button
                          variant='ghost'
                          size='icon'
                          className='size-8 text-muted-foreground hover:text-foreground'
                          onClick={() => onPreview(file)}
                          aria-label={t('fileList.preview')}
                        >
                          <Eye className='size-4' />
                        </Button>
                      </TooltipTrigger>
                      <TooltipContent>{t('fileList.preview')}</TooltipContent>
                    </Tooltip>
                  )}
                  {hasDownloadPermission() && (
                    <Tooltip>
                      <TooltipTrigger asChild>
                        <Button
                          variant='ghost'
                          size='icon'
                          className='size-8 text-muted-foreground hover:text-foreground'
                          onClick={() => onDownload(file)}
                          aria-label={t('fileList.download')}
                        >
                          <Download className='size-4' />
                        </Button>
                      </TooltipTrigger>
                      <TooltipContent>{t('fileList.download')}</TooltipContent>
                    </Tooltip>
                  )}
                </div>
              </TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </TooltipProvider>
  )
}
