import { useState, useEffect, type RefObject } from 'react'
import { useTranslation } from 'react-i18next'
import type { FileItem, SortOrder } from '@/types/file'
import {
  ArrowDown,
  ArrowUp,
  ChevronsUpDown,
  Copy,
  Download,
  Edit,
  Eye,
  Heart,
  Inbox,
  Info,
  Loader2,
  MoreHorizontal,
  Move,
  Share2,
  Trash2,
} from 'lucide-react'
import { cn } from '@/lib/utils'
import { formatFileListDisplayTime, formatFileSize } from '@/utils/format'
import { usePermission } from '@/hooks/use-permission'
import { Button } from '@/components/ui/button'
import { Checkbox } from '@/components/ui/checkbox'
import {
  ContextMenu,
  ContextMenuContent,
  ContextMenuItem,
  ContextMenuSeparator,
  ContextMenuTrigger,
} from '@/components/ui/context-menu'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'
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
import { GifThumbnail } from '@/components/gif-thumbnail'
import { resolveResourceUrl } from '@/utils/resource-url'
import { useFileDragDrop } from '../hooks/useFileDragDrop'
import { useFileSelection } from '../hooks/useFileSelection'
import { FileListScrollSentinel } from './FileListScrollSentinel'

export function FileListRowActionIcon() {
  return <MoreHorizontal className='size-4' aria-hidden />
}

interface FileListViewProps {
  fileList: FileItem[]
  selectedKeys: string[]
  onSelectionChange: (keys: string[]) => void
  onFileClick: (file: FileItem) => void
  orderBy: string
  orderDirection: SortOrder
  onSortChange: (field: string, direction: SortOrder) => void
  onDownload: (file: FileItem | FileItem[]) => void
  onCopy: (file: FileItem | FileItem[]) => void
  onShare: (file: FileItem) => void
  onCollect?: (folder: FileItem) => void
  onDelete: (file: FileItem) => void
  onRename: (file: FileItem) => void
  onMove: (file: FileItem) => void
  onMoveFiles: (fileIds: string[], targetDirId: string) => Promise<void>
  onFavorite: (file: FileItem | FileItem[]) => void
  onPreview: (file: FileItem) => void
  onDetail: (file: FileItem) => void
  onDragStateChange?: (
    dropTargetName: string | null,
    draggedCount: number
  ) => void
  onBatchShare?: (files: FileItem[]) => void
  onBatchCopy?: (files: FileItem[]) => void
  onBatchMove?: (files: FileItem[]) => void
  onBatchDelete?: (files: FileItem[]) => void
  hasMore?: boolean
  loadingMore?: boolean
  onLoadMore?: () => void
  scrollRootRef?: RefObject<HTMLElement | null>
}

export function FileListView({
  fileList,
  selectedKeys,
  onSelectionChange,
  onFileClick,
  orderBy,
  orderDirection,
  onSortChange,
  onDownload,
  onCopy,
  onShare,
  onCollect,
  onDelete,
  onRename,
  onMove,
  onMoveFiles,
  onFavorite,
  onPreview,
  onDetail,
  onDragStateChange,
  onBatchShare,
  onBatchCopy,
  onBatchMove,
  onBatchDelete,
  hasMore = false,
  loadingMore = false,
  onLoadMore,
  scrollRootRef,
}: FileListViewProps) {
  const { t } = useTranslation('files')
  const [openMenuId, setOpenMenuId] = useState<string | null>(null)
  const { hasPermission } = usePermission()
  const canRead = hasPermission('file:read')
  const canWrite = hasPermission('file:write')
  const canShare = hasPermission('file:share')

  // 拖拽功能
  const {
    dragState,
    handleDragStart,
    handleDragEnd,
    handleDragEnter,
    handleDragOver,
    handleDragLeave,
    handleDrop,
  } = useFileDragDrop(selectedKeys, fileList, onMoveFiles)

  // 通知父组件拖拽状态变化
  useEffect(() => {
    if (onDragStateChange) {
      onDragStateChange(dragState.dropTargetName, dragState.draggedItems.length)
    }
  }, [
    dragState.dropTargetName,
    dragState.draggedItems.length,
    onDragStateChange,
  ])

  const handleSelectChange = (fileId: string, checked: boolean) => {
    if (checked) {
      onSelectionChange([...selectedKeys, fileId])
    } else {
      onSelectionChange(selectedKeys.filter((id) => id !== fileId))
    }
  }

  const handleSelectAll = (checked: boolean) => {
    if (checked) {
      onSelectionChange(fileList.map((f) => f.id))
    } else {
      onSelectionChange([])
    }
  }

  const { handleSelectClick: handleRowClick } = useFileSelection(
    selectedKeys,
    fileList,
    onSelectionChange
  )

  const handleDoubleClick = (file: FileItem) => {
    if (file.isDir) {
      onFileClick(file)
    } else if (canRead) {
      onPreview(file)
    }
  }

  const handleThumbnailDoubleClick = (
    file: FileItem,
    event: React.MouseEvent<HTMLDivElement>
  ) => {
    if (!file.thumbnailUrl) return
    event.stopPropagation()
    if (canRead) onPreview(file)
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

  const isAllSelected =
    fileList.length > 0 && selectedKeys.length === fileList.length

  const showNoMoreHint =
    !hasMore && !loadingMore && fileList.length > 0

  return (
    <TooltipProvider delayDuration={200}>
      <div className='min-w-0'>
        <Table containerClassName='overflow-visible'>
          <TableHeader className='sticky top-0 z-10'>
            <TableRow className='hover:bg-transparent'>
              <TableHead className='w-11 px-3'>
                <Checkbox
                  checked={isAllSelected}
                  onCheckedChange={handleSelectAll}
                  aria-label={t('list.ariaSelectAll')}
                />
              </TableHead>
              <TableHead>
                <Button
                  type='button'
                  variant='ghost'
                  size='sm'
                  className='-ml-2 h-7 gap-1 px-2 text-xs font-medium text-muted-foreground hover:bg-transparent hover:text-foreground'
                  onClick={() => handleHeaderSort('displayName')}
                >
                  {t('table.colName')}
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
                  {t('table.colType')}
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
                  {t('table.colSize')}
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
                  {t('table.colModified')}
                  {renderSortIcon('updateTime')}
                </Button>
              </TableHead>
              <TableHead className='w-24 text-right'>
                {t('list.ariaMore')}
              </TableHead>
            </TableRow>
          </TableHeader>
        <TableBody>
          {fileList.map((file) => {
            const isSelected = selectedKeys.includes(file.id)
            const isDragging = dragState.draggedItems.some(
              (f) => f.id === file.id
            )
            const isDropTarget =
              file.isDir && dragState.dropTargetId === file.id
            const isMultiSelected = selectedKeys.length > 1 && isSelected
            const selectedFiles = fileList.filter((f) =>
              selectedKeys.includes(f.id)
            )
            const hasUnfavorited = selectedFiles.some((f) => !f.isFavorite)
            return (
              <ContextMenu key={file.id}>
                <ContextMenuTrigger asChild>
                  <TableRow
                    data-file-id={file.id}
                    style={{ contentVisibility: 'auto', containIntrinsicSize: '44px' }}
                    className={cn(
                      'group h-11 border-b border-border/40 transition-colors duration-100 select-none last:border-b-0',
                      'hover:bg-accent/60',
                      isSelected &&
                        !isDropTarget &&
                        'bg-brand-soft hover:bg-brand-soft selected',
                      isDragging && 'cursor-move opacity-50',
                      isDropTarget && 'bg-brand-soft ring-1 ring-inset ring-brand/50 is-folder-drop-target'
                    )}
                    draggable={canWrite && !openMenuId}
                    onDragStart={(e) => canWrite && handleDragStart(e, file)}
                    onDragEnd={() => canWrite && handleDragEnd()}
                    onDragEnter={(e) => canWrite && handleDragEnter(e, file)}
                    onDragOver={(e) => canWrite && handleDragOver(e, file)}
                    onDragLeave={(e) => canWrite && handleDragLeave(e, file)}
                    onDrop={(e) => canWrite && handleDrop(e, file)}
                    onClick={(e) => handleRowClick(file, e)}
                    onDoubleClick={() => handleDoubleClick(file)}
                  >
                    <TableCell
                      className='h-11 px-3 py-1 align-middle'
                      onClick={(e) => e.stopPropagation()}
                    >
                      <Checkbox
                        checked={isSelected}
                        onCheckedChange={(checked) =>
                          handleSelectChange(file.id, checked as boolean)
                        }
                      />
                    </TableCell>
                    <TableCell className='align-middle'>
                      <div
                        className='flex min-w-0 items-center gap-3'
                        onDoubleClick={(event) =>
                          handleThumbnailDoubleClick(file, event)
                        }
                      >
                        <div className='flex size-7 shrink-0 items-center justify-center'>
                          {file.thumbnailUrl && file.suffix?.toLowerCase() === 'gif' ? (
                            <GifThumbnail
                              src={resolveResourceUrl(file.thumbnailUrl)}
                              alt={file.displayName}
                              className='size-7 rounded-md ring-1 ring-border/60'
                              width={56}
                              height={56}
                            />
                          ) : file.thumbnailUrl ? (
                            <img
                              src={resolveResourceUrl(file.thumbnailUrl)}
                              alt={file.displayName}
                              loading='lazy'
                              decoding='async'
                              fetchPriority='low'
                              className='pointer-events-none size-7 rounded-md object-cover ring-1 ring-border/60 select-none'
                              draggable={false}
                              onContextMenu={(e) => e.preventDefault()}
                            />
                          ) : (
                            <FileIcon
                              type={file.isDir ? 'dir' : file.suffix || ''}
                              size={26}
                              className='shrink-0'
                            />
                          )}
                        </div>
                        <span
                          className={cn(
                            'min-w-0 truncate text-compact font-medium transition-colors',
                            isSelected ? 'text-brand-text' : 'text-foreground'
                          )}
                          title={file.displayName}
                        >
                          {file.displayName}
                        </span>
                        {file.isFavorite && (
                          <Heart className='size-3.5 shrink-0 fill-danger text-danger' />
                        )}
                      </div>
                    </TableCell>
                    <TableCell className='align-middle text-xs text-muted-foreground'>
                      {file.isDir
                        ? t('table.folderType')
                        : file.suffix?.toUpperCase() || t('table.unknownType')}
                    </TableCell>
                    <TableCell className='text-right align-middle text-xs tabular-nums text-muted-foreground'>
                      {file.isDir ? '—' : formatFileSize(file.size)}
                    </TableCell>
                    <TableCell className='align-middle text-xs tabular-nums text-muted-foreground'>
                      {formatFileListDisplayTime(file.updateTime)}
                    </TableCell>
                    <TableCell
                      className='text-right align-middle'
                      onClick={(e) => e.stopPropagation()}
                    >
                      <div className='inline-flex items-center justify-end gap-0.5'>
                        {canRead && (
                          <Tooltip>
                            <TooltipTrigger asChild>
                              <Button
                                variant='ghost'
                                size='icon'
                                className={cn(
                                  'size-8 text-muted-foreground opacity-0 transition-opacity group-hover:opacity-100 focus-visible:opacity-100 hover:text-foreground',
                                  (isSelected || openMenuId === file.id) &&
                                    'opacity-100'
                                )}
                                onClick={(e) => {
                                  e.stopPropagation()
                                  onDownload(file)
                                }}
                                aria-label={t('rowMenu.download')}
                              >
                                <Download className='size-4' />
                              </Button>
                            </TooltipTrigger>
                            <TooltipContent>
                              {t('rowMenu.download')}
                            </TooltipContent>
                          </Tooltip>
                        )}
                        <DropdownMenu
                          modal={false}
                          onOpenChange={(open) =>
                            setOpenMenuId(open ? file.id : null)
                          }
                        >
                          <Tooltip>
                            <TooltipTrigger asChild>
                              <DropdownMenuTrigger asChild>
                                <Button
                                  variant='ghost'
                                  size='icon'
                                  className={cn(
                                    'size-8 text-muted-foreground/70 transition-colors hover:text-foreground',
                                    (isSelected || openMenuId === file.id) &&
                                      'text-foreground',
                                    openMenuId === file.id && 'bg-accent'
                                  )}
                                  onClick={(e) => e.stopPropagation()}
                                  aria-label={t('list.ariaMore')}
                                >
                                  <FileListRowActionIcon />
                                </Button>
                              </DropdownMenuTrigger>
                            </TooltipTrigger>
                            <TooltipContent>
                              {t('list.ariaMore')}
                            </TooltipContent>
                          </Tooltip>
                        <DropdownMenuContent align='end'>
                          {!file.isDir && canRead && (
                            <DropdownMenuItem
                              onClick={(e) => {
                                e.stopPropagation()
                                onPreview(file)
                              }}
                            >
                              <Eye className='size-4' />
                              {t('rowMenu.preview')}
                            </DropdownMenuItem>
                          )}
                          {canShare && (
                            <DropdownMenuItem
                              onClick={(e) => {
                                e.stopPropagation()
                                onShare(file)
                              }}
                            >
                              <Share2 className='size-4' />
                              {t('rowMenu.share')}
                            </DropdownMenuItem>
                          )}
                          {canShare && canWrite && file.isDir && onCollect && (
                            <DropdownMenuItem
                              onClick={(e) => {
                                e.stopPropagation()
                                onCollect(file)
                              }}
                            >
                              <Inbox className='size-4' />
                              {t('rowMenu.collect')}
                            </DropdownMenuItem>
                          )}
                          {canRead && (
                            <DropdownMenuItem
                              onClick={(e) => {
                                e.stopPropagation()
                                onDownload(file)
                              }}
                            >
                              <Download className='size-4' />
                              {t('rowMenu.download')}
                            </DropdownMenuItem>
                          )}
                          {canWrite && (
                            <DropdownMenuItem
                              onClick={(e) => {
                                e.stopPropagation()
                                onCopy(file)
                              }}
                            >
                              <Copy className='size-4' />
                              {t('rowMenu.copy')}
                            </DropdownMenuItem>
                          )}
                          {canWrite && (
                            <DropdownMenuItem
                              onClick={(e) => {
                                e.stopPropagation()
                                onMove(file)
                              }}
                            >
                              <Move className='size-4' />
                              {t('rowMenu.move')}
                            </DropdownMenuItem>
                          )}
                          {canWrite && (
                            <DropdownMenuItem
                              onClick={(e) => {
                                e.stopPropagation()
                                onRename(file)
                              }}
                            >
                              <Edit className='size-4' />
                              {t('rowMenu.rename')}
                            </DropdownMenuItem>
                          )}
                          <DropdownMenuItem
                            onClick={(e) => {
                              e.stopPropagation()
                              onDetail(file)
                            }}
                          >
                            <Info className='size-4' />
                            {t('rowMenu.detail')}
                          </DropdownMenuItem>
                          {canWrite && (
                            <DropdownMenuItem
                              onClick={(e) => {
                                e.stopPropagation()
                                onFavorite(file)
                              }}
                            >
                              <Heart
                                className={cn(
                                  'size-4',
                                  file.isFavorite && 'fill-current text-danger'
                                )}
                              />
                              {file.isFavorite
                                ? t('rowMenu.unfavorite')
                                : t('rowMenu.favorite')}
                            </DropdownMenuItem>
                          )}
                          {canWrite && (
                            <>
                              <DropdownMenuSeparator className='bg-border' />
                              <DropdownMenuItem
                                onClick={(e) => {
                                  e.stopPropagation()
                                  onDelete(file)
                                }}
                                className='text-destructive focus:text-destructive'
                              >
                                <Trash2 className='size-4' />
                                {t('rowMenu.trash')}
                              </DropdownMenuItem>
                            </>
                          )}
                        </DropdownMenuContent>
                      </DropdownMenu>
                      </div>
                    </TableCell>
                  </TableRow>
                </ContextMenuTrigger>
                <ContextMenuContent>
                  {isMultiSelected ? (
                    // 多选菜单
                    <>
                      {canRead && selectedFiles.length > 0 && (
                        <ContextMenuItem
                          onClick={(e) => {
                            e.stopPropagation()
                            onDownload(selectedFiles)
                          }}
                        >
                          <Download className='h-3.5 w-3.5' />
                          {t('rowMenu.download')}
                        </ContextMenuItem>
                      )}
                      {canWrite && onBatchCopy && selectedFiles.length > 0 && (
                        <ContextMenuItem
                          onClick={(e) => {
                            e.stopPropagation()
                            onBatchCopy(selectedFiles)
                          }}
                        >
                          <Copy className='h-3.5 w-3.5' />
                          {t('rowMenu.copy')}
                        </ContextMenuItem>
                      )}
                      {canShare && onBatchShare && (
                        <ContextMenuItem
                          onClick={(e) => {
                            e.stopPropagation()
                            onBatchShare(selectedFiles)
                          }}
                        >
                          <Share2 className='h-3.5 w-3.5' />
                          {t('rowMenu.share')}
                        </ContextMenuItem>
                      )}
                      {canWrite && (
                        <ContextMenuItem
                          onClick={(e) => {
                            e.stopPropagation()
                            onFavorite(selectedFiles)
                          }}
                        >
                          <Heart
                            className={cn(
                              'h-3.5 w-3.5',
                              !hasUnfavorited && 'fill-current text-danger'
                            )}
                          />
                          {hasUnfavorited
                            ? t('rowMenu.favorite')
                            : t('rowMenu.unfavorite')}
                        </ContextMenuItem>
                      )}
                      {canWrite && <ContextMenuSeparator />}
                      {canWrite && onBatchMove && (
                        <ContextMenuItem
                          onClick={(e) => {
                            e.stopPropagation()
                            onBatchMove(selectedFiles)
                          }}
                        >
                          <Move className='h-3.5 w-3.5' />
                          {t('rowMenu.move')}
                        </ContextMenuItem>
                      )}
                      {canWrite && onBatchDelete && (
                        <ContextMenuItem
                          onClick={(e) => {
                            e.stopPropagation()
                            onBatchDelete(selectedFiles)
                          }}
                          className='text-destructive focus:text-destructive'
                        >
                          <Trash2 className='h-3.5 w-3.5' />
                          {t('rowMenu.trash')}
                        </ContextMenuItem>
                      )}
                    </>
                  ) : (
                    // 单选菜单
                    <>
                      {!file.isDir && canRead && (
                        <>
                          <ContextMenuItem
                            onClick={(e) => {
                              e.stopPropagation()
                              onPreview(file)
                            }}
                          >
                            <Eye className='h-3.5 w-3.5' />
                            {t('rowMenu.preview')}
                          </ContextMenuItem>
                        </>
                      )}
                      {canShare && (
                        <ContextMenuItem
                          onClick={(e) => {
                            e.stopPropagation()
                            onShare(file)
                          }}
                        >
                          <Share2 className='h-3.5 w-3.5' />
                          {t('rowMenu.share')}
                        </ContextMenuItem>
                      )}
                      {canShare && canWrite && file.isDir && onCollect && (
                        <ContextMenuItem
                          onClick={(e) => {
                            e.stopPropagation()
                            onCollect(file)
                          }}
                        >
                          <Inbox className='h-3.5 w-3.5' />
                          {t('rowMenu.collect')}
                        </ContextMenuItem>
                      )}
                      {canWrite && (
                        <ContextMenuItem
                          onClick={(e) => {
                            e.stopPropagation()
                            onFavorite(file)
                          }}
                        >
                          <Heart
                            className={cn(
                              'h-3.5 w-3.5',
                              file.isFavorite && 'fill-current text-danger'
                            )}
                          />
                          {file.isFavorite
                            ? t('rowMenu.unfavorite')
                            : t('rowMenu.favorite')}
                        </ContextMenuItem>
                      )}
                      {canRead && (
                        <ContextMenuItem
                          onClick={(e) => {
                            e.stopPropagation()
                            onDownload(file)
                          }}
                        >
                          <Download className='h-3.5 w-3.5' />
                          {t('rowMenu.download')}
                        </ContextMenuItem>
                      )}
                      {canWrite && (
                        <ContextMenuItem
                          onClick={(e) => {
                            e.stopPropagation()
                            onCopy(file)
                          }}
                        >
                          <Copy className='h-3.5 w-3.5' />
                          {t('rowMenu.copy')}
                        </ContextMenuItem>
                      )}
                      {canWrite && <ContextMenuSeparator />}
                      {canWrite && (
                        <ContextMenuItem
                          onClick={(e) => {
                            e.stopPropagation()
                            onRename(file)
                          }}
                        >
                          <Edit className='h-3.5 w-3.5' />
                          {t('rowMenu.rename')}
                        </ContextMenuItem>
                      )}
                      {canWrite && (
                        <ContextMenuItem
                          onClick={(e) => {
                            e.stopPropagation()
                            onMove(file)
                          }}
                        >
                          <Move className='h-3.5 w-3.5' />
                          {t('rowMenu.move')}
                        </ContextMenuItem>
                      )}
                      <ContextMenuItem
                        onClick={(e) => {
                          e.stopPropagation()
                          onDetail(file)
                        }}
                      >
                        <Info className='h-3.5 w-3.5' />
                        {t('rowMenu.detail')}
                      </ContextMenuItem>
                      {canWrite && (
                        <>
                          <ContextMenuSeparator />
                          <ContextMenuItem
                            onClick={(e) => {
                              e.stopPropagation()
                              onDelete(file)
                            }}
                            className='text-destructive focus:text-destructive'
                          >
                            <Trash2 className='h-3.5 w-3.5' />
                            {t('rowMenu.trash')}
                          </ContextMenuItem>
                        </>
                      )}
                    </>
                  )}
                </ContextMenuContent>
              </ContextMenu>
            )
          })}
        </TableBody>
        </Table>
      {scrollRootRef && onLoadMore && (
        <FileListScrollSentinel
          scrollRootRef={scrollRootRef}
          hasMore={!!hasMore}
          onLoadMore={onLoadMore}
        />
      )}
      {loadingMore && (
        <div className='flex justify-center py-4'>
          <Loader2
            className='h-5 w-5 shrink-0 animate-spin text-muted-foreground'
            aria-hidden
          />
          <span className='sr-only'>{t('list.loading')}</span>
        </div>
      )}
      {showNoMoreHint && (
        <p className='py-6 text-center text-xs text-muted-foreground'>
          {t('index.noMore')}
        </p>
      )}
      </div>
    </TooltipProvider>
  )
}
