import { useState, useEffect, type RefObject } from 'react'
import { useTranslation } from 'react-i18next'
import type { FileItem } from '@/types/file'
import {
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
import { formatTime } from '@/utils/format'
import { usePermission } from '@/hooks/use-permission'
import { Button } from '@/components/ui/button'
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
import { FileIcon } from '@/components/file-icon'
import { GifThumbnail } from '@/components/gif-thumbnail'
import { resolveResourceUrl } from '@/utils/resource-url'
import { useFileDragDrop } from '../hooks/useFileDragDrop'
import { useFileSelection } from '../hooks/useFileSelection'
import { FileListScrollSentinel } from './FileListScrollSentinel'

interface FileGridViewProps {
  fileList: FileItem[]
  selectedKeys: string[]
  onSelectionChange: (keys: string[]) => void
  onFileClick: (file: FileItem) => void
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
  /** 主内容区滚动容器，用于触底自动加载 */
  scrollRootRef?: RefObject<HTMLElement | null>
}

export function FileGridView({
  fileList,
  selectedKeys,
  onSelectionChange,
  onFileClick,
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
}: FileGridViewProps) {
  const { t } = useTranslation('files')
  const [openMenuId, setOpenMenuId] = useState<string | null>(null)
  const { hasPermission } = usePermission()
  const canRead = hasPermission('file:read')
  const canWrite = hasPermission('file:write')
  const canShare = hasPermission('file:share')

  // 提到 map 外部，避免每个 item 重复计算
  const selectedSet = new Set(selectedKeys)
  const selectedFiles = fileList.filter((f) => selectedSet.has(f.id))
  const hasUnfavorited = selectedFiles.some((f) => !f.isFavorite)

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
    // onDragStateChange 是父组件传入的稳定引用，不加入依赖以避免无效重跑
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [dragState.dropTargetName, dragState.draggedItems.length])

  const { handleSelectClick: handleItemClick } = useFileSelection(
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

  /** 已全部拉取且无加载中时展示（仅列表超过一屏时显示，避免少量文件时悬空） */
  const showNoMoreHint =
    !hasMore && !loadingMore && fileList.length > 12

  return (
    <div className='p-2'>
      <div className='relative'>
        <div className='grid grid-cols-[repeat(auto-fill,minmax(136px,1fr))] gap-3'>
        {fileList.map((file) => {
          const isSelected = selectedSet.has(file.id)
          const isDragging = dragState.draggedItems.some(
            (f) => f.id === file.id
          )
          const isDropTarget = file.isDir && dragState.dropTargetId === file.id
          const isMultiSelected = selectedKeys.length > 1 && isSelected

          return (
            <ContextMenu key={file.id}>
              <ContextMenuTrigger asChild>
                <div
                  data-file-id={file.id}
                  style={{ contentVisibility: 'auto', containIntrinsicSize: '150px 150px' }}
                  className={cn(
                    'group relative cursor-pointer rounded-xl px-3 pt-4 pb-2.5 text-center transition-[background-color,box-shadow] duration-150 select-none',
                    'hover:bg-muted/70',
                    isSelected && 'bg-[var(--brand-soft)] ring-1 ring-[var(--brand-solid)]/45 dark:bg-[var(--brand-soft)]/50 selected',
                    isDragging && 'cursor-move opacity-50',
                    isDropTarget && 'bg-[var(--brand-soft)] ring-2 ring-[var(--brand-solid)]/60 is-folder-drop-target'
                  )}
                  draggable={canWrite && !openMenuId}
                  onDragStart={(e) => canWrite && handleDragStart(e, file)}
                  onDragEnd={() => canWrite && handleDragEnd()}
                  onDragEnter={(e) => canWrite && handleDragEnter(e, file)}
                  onDragOver={(e) => canWrite && handleDragOver(e, file)}
                  onDragLeave={(e) => canWrite && handleDragLeave(e, file)}
                  onDrop={(e) => canWrite && handleDrop(e, file)}
                  onClick={(e) => handleItemClick(file, e)}
                  onDoubleClick={() => handleDoubleClick(file)}
                >
                  {/* 左上角快捷勾选指示器（hover 或选中时显现，对齐云盘高效多选体验） */}
                  {canWrite && (
                    <div
                      className={cn(
                        'absolute top-2.5 left-2.5 z-10 flex size-5 items-center justify-center rounded-full border transition-all duration-150',
                        isSelected
                          ? 'border-[var(--brand-solid)] bg-[var(--brand-solid)] text-white opacity-100 shadow-xs'
                          : 'border-border bg-background/90 opacity-0 shadow-xs group-hover:opacity-100'
                      )}
                      aria-hidden
                    >
                      {isSelected && (
                        <svg viewBox='0 0 12 12' className='size-3 fill-none stroke-current stroke-[2]'>
                          <path d='M2.5 6.2 4.8 8.5 9.5 3.5' strokeLinecap='round' strokeLinejoin='round' />
                        </svg>
                      )}
                    </div>
                  )}

                  {/* 更多操作 */}
                  <div
                    className={cn(
                      'absolute top-2 right-2 z-10 transition-opacity',
                      openMenuId === file.id
                        ? 'opacity-100'
                        : 'opacity-0 group-hover:opacity-100'
                    )}
                    style={{ visibility: isSelected ? 'hidden' : 'visible' }}
                  >
                    <DropdownMenu
                      modal={false}
                      onOpenChange={(open) =>
                        setOpenMenuId(open ? file.id : null)
                      }
                    >
                      <DropdownMenuTrigger
                        asChild
                        onClick={(e) => e.stopPropagation()}
                      >
                        <Button
                          variant='ghost'
                          size='icon'
                          className='h-7 w-7 bg-background/95 shadow-sm backdrop-blur-sm hover:scale-105 hover:bg-background hover:shadow-md'
                          onClick={(e) => e.stopPropagation()}
                        >
                          <MoreHorizontal className='h-4 w-4' />
                        </Button>
                      </DropdownMenuTrigger>
                      <DropdownMenuContent align='end'>
                        {!file.isDir && canRead && (
                          <>
                            <DropdownMenuItem
                              onClick={(e) => {
                                e.stopPropagation()
                                onPreview(file)
                              }}
                            >
                              <Eye className='mr-2 h-4 w-4' />
                              {t('rowMenu.preview')}
                            </DropdownMenuItem>
                          </>
                        )}
                        {canShare && (
                          <DropdownMenuItem
                            onClick={(e) => {
                              e.stopPropagation()
                              onShare(file)
                            }}
                          >
                            <Share2 className='mr-2 h-4 w-4' />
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
                            <Inbox className='mr-2 h-4 w-4' />
                            {t('rowMenu.collect')}
                          </DropdownMenuItem>
                        )}
                        {canWrite && (
                          <DropdownMenuItem
                            onClick={(e) => {
                              e.stopPropagation()
                              onFavorite(file)
                            }}
                          >
                            <Heart
                              className={cn(
                                'mr-2 h-4 w-4',
                                file.isFavorite && 'fill-current text-red-500'
                              )}
                            />
                            {file.isFavorite
                              ? t('rowMenu.unfavorite')
                              : t('rowMenu.favorite')}
                          </DropdownMenuItem>
                        )}
                        {canRead && (
                          <DropdownMenuItem
                            onClick={(e) => {
                              e.stopPropagation()
                              onDownload(file)
                            }}
                          >
                            <Download className='mr-2 h-4 w-4' />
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
                            <Copy className='mr-2 h-4 w-4' />
                            {t('rowMenu.copy')}
                          </DropdownMenuItem>
                        )}
                        {canWrite && <DropdownMenuSeparator />}
                        {canWrite && (
                          <DropdownMenuItem
                            onClick={(e) => {
                              e.stopPropagation()
                              onRename(file)
                            }}
                          >
                            <Edit className='mr-2 h-4 w-4' />
                            {t('rowMenu.rename')}
                          </DropdownMenuItem>
                        )}
                        {canWrite && (
                          <DropdownMenuItem
                            onClick={(e) => {
                              e.stopPropagation()
                              onMove(file)
                            }}
                          >
                            <Move className='mr-2 h-4 w-4' />
                            {t('rowMenu.move')}
                          </DropdownMenuItem>
                        )}
                        <DropdownMenuItem
                          onClick={(e) => {
                            e.stopPropagation()
                            onDetail(file)
                          }}
                        >
                          <Info className='mr-2 h-4 w-4' />
                          {t('rowMenu.detail')}
                        </DropdownMenuItem>
                        {canWrite && (
                          <>
                            <DropdownMenuSeparator />
                            <DropdownMenuItem
                              onClick={(e) => {
                                e.stopPropagation()
                                onDelete(file)
                              }}
                              className='text-destructive'
                            >
                              <Trash2 className='mr-2 h-4 w-4' />
                              {t('rowMenu.trash')}
                            </DropdownMenuItem>
                          </>
                        )}
                      </DropdownMenuContent>
                    </DropdownMenu>
                  </div>

                  {/* 统一高度 84px 的缩略图/图标舞台，保证文件夹与图片严格对齐同一基线 */}
                  <div
                    className='mb-2.5 flex h-[84px] items-center justify-center overflow-visible'
                    onDoubleClick={(event) =>
                      handleThumbnailDoubleClick(file, event)
                    }
                  >
                    {file.thumbnailUrl && file.suffix?.toLowerCase() === 'gif' ? (
                      <GifThumbnail
                        src={resolveResourceUrl(file.thumbnailUrl)}
                        alt={file.displayName}
                        className='h-[74px] w-[96px] shrink-0 rounded-lg ring-1 ring-black/[0.06] shadow-[0_2px_8px_rgba(15,23,42,0.08)] transition-transform duration-200 group-hover:scale-[1.03] dark:ring-white/10'
                      />
                    ) : file.thumbnailUrl ? (
                      <div className='h-[74px] w-[96px] shrink-0 overflow-hidden rounded-lg ring-1 ring-black/[0.06] shadow-[0_2px_8px_rgba(15,23,42,0.08)] transition-transform duration-200 group-hover:scale-[1.03] dark:ring-white/10'>
                        <img
                          src={resolveResourceUrl(file.thumbnailUrl)}
                          alt={file.displayName}
                          loading='lazy'
                          decoding='async'
                          fetchPriority='low'
                          className='h-full w-full object-cover object-center pointer-events-none select-none'
                          draggable={false}
                          onContextMenu={(e) => e.preventDefault()}
                        />
                      </div>
                    ) : file.isDir ? (
                      <div className='flex h-[74px] w-[96px] shrink-0 items-center justify-center overflow-visible'>
                        <FileIcon
                          type='dir'
                          size={78}
                          className='transition-transform duration-200 group-hover:scale-[1.02]'
                        />
                      </div>
                    ) : (
                      <FileIcon
                        type={file.suffix || ''}
                        size={56}
                        className='drop-shadow-[0_4px_10px_rgba(15,23,42,0.08)] transition-transform duration-200 group-hover:scale-105'
                      />
                    )}
                  </div>

                  {/* 文件名（固定 2 行高度，确保整行下方时间戳严格齐平） */}
                  <div
                    className='mb-1 line-clamp-2 h-[2.5rem] break-words px-0.5 text-center text-[13px] leading-[1.25rem] font-medium text-foreground/90'
                    title={file.displayName}
                  >
                    {file.displayName}
                  </div>

                  {/* 修改时间 */}
                  <div className='text-[11px] tabular-nums text-muted-foreground/80'>
                    {formatTime(file.updateTime)}
                  </div>
                </div>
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
                        <Download className='mr-2 h-4 w-4' />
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
                        <Copy className='mr-2 h-4 w-4' />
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
                        <Share2 className='mr-2 h-4 w-4' />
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
                            'mr-2 h-4 w-4',
                            !hasUnfavorited && 'fill-current text-red-500'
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
                        <Move className='mr-2 h-4 w-4' />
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
                        <Trash2 className='mr-2 h-4 w-4' />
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
                          <Eye className='mr-2 h-4 w-4' />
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
                        <Share2 className='mr-2 h-4 w-4' />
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
                        <Inbox className='mr-2 h-4 w-4' />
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
                            'mr-2 h-4 w-4',
                            file.isFavorite && 'fill-current text-red-500'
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
                        <Download className='mr-2 h-4 w-4' />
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
                        <Copy className='mr-2 h-4 w-4' />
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
                        <Edit className='mr-2 h-4 w-4' />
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
                        <Move className='mr-2 h-4 w-4' />
                        {t('rowMenu.move')}
                      </ContextMenuItem>
                    )}
                    <ContextMenuItem
                      onClick={(e) => {
                        e.stopPropagation()
                        onDetail(file)
                      }}
                    >
                      <Info className='mr-2 h-4 w-4' />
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
                          <Trash2 className='mr-2 h-4 w-4' />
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
        </div>
      </div>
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
        <p className='mt-6 pb-2 text-center text-sm text-muted-foreground/55'>
          {t('index.noMore')}
        </p>
      )}
    </div>
  )
}
