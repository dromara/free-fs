import { useState, useEffect, useRef, useMemo } from 'react'
import { useTranslation } from 'react-i18next'
import type { FileItem } from '@/types/file'
import {
  List,
  LayoutGrid,
  FileText,
  Upload,
  FolderPlus,
  FolderUp,
  RefreshCw,
  ArrowUp,
  ArrowDown,
  ArrowUpDown,
  ClipboardPaste,
  Search,
  X,
} from 'lucide-react'
import { useSearchParams, useNavigate, useParams } from 'react-router-dom'
import { toast } from 'sonner'
import { cn } from '@/lib/utils'
import { Button } from '@/components/ui/button'
import { Checkbox } from '@/components/ui/checkbox'
import { Input } from '@/components/ui/input'
import { NoPermission } from '@/components/no-permission'
import {
  ContextMenu,
  ContextMenuContent,
  ContextMenuItem,
  ContextMenuSeparator,
  ContextMenuTrigger,
} from '@/components/ui/context-menu'
import { usePermission } from '@/hooks/use-permission'
import {
  Empty,
  EmptyContent,
  EmptyDescription,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
} from '@/components/ui/empty'
import { ErrorState } from '@/components/error-state'
import {
  FileGridSkeleton,
  FileListSkeleton,
} from '@/components/loading-skeletons'
import { SidebarTrigger } from '@/components/ui/sidebar'
import { ToggleGroup, ToggleGroupItem } from '@/components/ui/toggle-group'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import {
  Toolbar,
  FileBreadcrumb,
  FileGridView,
  FileListView,
  CreateFolderModal,
  RenameModal,
  MoveModal,
  ShareModal,
  FileBulkSelectionBar,
  RecycleBinView,
  DeleteConfirmDialog,
  FileDetailModal,
  MySharesView,
  MyCollectionsView,
  CreateCollectionModal,
} from './components'
import UploadModal from './components/UploadModal'
import FolderDownloadPanel from './components/FolderDownloadPanel'
import { useFileList } from './hooks/useFileList'
import { useFileOperations } from './hooks/useFileOperations'
import { useMarqueeSelection } from './hooks/useMarqueeSelection'
import { useTransferStore } from '@/store/transfer'

type ViewMode = 'list' | 'grid'

export default function FilesPage() {
  const { t } = useTranslation('files')
  const { t: tc } = useTranslation('common')
  const [searchParams] = useSearchParams()
  const navigate = useNavigate()
  const { slug } = useParams<{ slug: string }>()
  const { hasPermission } = usePermission()

  // 视图模式
  const [viewMode, setViewMode] = useState<ViewMode>(
    (searchParams.get('viewMode') as ViewMode) || 'grid'
  )

  // 选中的文件
  const [selectedKeys, setSelectedKeys] = useState<string[]>([])

  // 上传弹窗状态
  const [uploadModalOpen, setUploadModalOpen] = useState(false)
  const [uploadDirectoryMode, setUploadDirectoryMode] = useState(false)
  const [collectionModalOpen, setCollectionModalOpen] = useState(false)
  const [collectingFolder, setCollectingFolder] = useState<FileItem | null>(null)

  // 拖拽状态
  const [dragTargetName, setDragTargetName] = useState<string | null>(null)
  const [draggedCount, setDraggedCount] = useState(0)

  const fileScrollAreaRef = useRef<HTMLDivElement>(null)

  const fileList = useFileList()
  const fileListRefreshVersion = useTransferStore(
    (state) => state.fileListRefreshVersion
  )
  const lastHandledRefreshVersionRef = useRef(0)

  /**
   * 清空选中
   */
  const clearSelection = () => {
    setSelectedKeys([])
  }

  const operations = useFileOperations(fileList.refresh, clearSelection, () => {
    // 在特殊视图中创建文件夹后，返回全部文件页面
    if (isFavoritesView || isRecentsView || isTypeFilter || isDirFilter) {
      navigate(`/w/${slug}/files?viewMode=${viewMode}`)
    }
  }, fileList.updateFileItems)

  // 计算当前视图类型
  const viewType = searchParams.get('view')
  const fileType = searchParams.get('type')
  const isDirFilter = searchParams.get('isDir') === 'true'
  const isFavoritesView = viewType === 'favorites'
  const isRecentsView = viewType === 'recents'
  const isRecycleBin = viewType === 'recycle'
  const isSharesView = viewType === 'shares'
  const isCollectionsView = viewType === 'collections'
  const isTypeFilter = !!fileType
  const canRead = hasPermission('file:read')
  const canWrite = hasPermission('file:write')
  const canShare = hasPermission('file:share')

  const specialViewTitle = useMemo(() => {
    if (isFavoritesView) return t('index.viewFavorites')
    if (isRecentsView) return t('index.viewRecents')
    if (isDirFilter) return t('index.viewFolder')
    if (fileType === 'document') return t('index.viewDocument')
    if (fileType === 'image') return t('index.viewImage')
    if (fileType === 'video') return t('index.viewVideo')
    if (fileType === 'audio') return t('index.viewAudio')
    if (fileType === 'other') return t('index.viewOther')
    return undefined
  }, [
    isFavoritesView,
    isRecentsView,
    isDirFilter,
    fileType,
    t,
  ])

  // 判断文件夹
  const selectedFiles = fileList.fileList.filter((file) =>
    selectedKeys.includes(file.id)
  )
  const hasUnfavorited = selectedFiles.some((f) => !f.isFavorite)

  /**
   * 键盘快捷键
   */
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null
      const isEditing =
        target?.matches('input, textarea, select') ||
        target?.isContentEditable ||
        Boolean(target?.closest('[contenteditable="true"]'))
      if (isEditing) return

      // ESC 键取消多选
      if (e.key === 'Escape' && selectedKeys.length > 0) {
        clearSelection()
      }

      const isCommandKey = e.ctrlKey || e.metaKey
      const key = e.key.toLowerCase()

      // Ctrl/Cmd + C：复制当前选中项到应用内剪贴板
      if (
        canWrite &&
        isCommandKey &&
        key === 'c' &&
        selectedFiles.length > 0
      ) {
        e.preventDefault()
        operations.copyToClipboard(selectedFiles)
      }

      // Ctrl/Cmd + V：粘贴到当前目录
      if (
        canWrite &&
        isCommandKey &&
        key === 'v' &&
        operations.clipboardItemCount > 0
      ) {
        e.preventDefault()
        void operations.handlePaste(fileList.currentParentId)
      }

      // F2 键重命名（仅当选中单个文件时）
      if (canWrite && e.key === 'F2' && selectedKeys.length === 1) {
        e.preventDefault()
        const selectedFile = fileList.fileList.find(
          (file) => file.id === selectedKeys[0]
        )
        if (selectedFile) {
          operations.openRenameModal(selectedFile)
        }
      }
    }

    window.addEventListener('keydown', handleKeyDown)
    return () => window.removeEventListener('keydown', handleKeyDown)
  }, [
    selectedKeys,
    selectedFiles,
    fileList.fileList,
    fileList.currentParentId,
    canWrite,
    operations,
  ])

  const {
    marqueeRect,
    handleMouseDown: handleMarqueeMouseDown,
    shouldSuppressClick,
  } = useMarqueeSelection({
    containerRef: fileScrollAreaRef,
    enabled:
      !fileList.loading && !fileList.loadError && fileList.fileList.length > 0,
    selectedKeys,
    onSelectionChange: setSelectedKeys,
  })

  /**
   * 当目录变化时清空选中状态
   */
  useEffect(() => {
    clearSelection()
  }, [fileList.currentParentId, viewType, fileType, isDirFilter])

  /**
   * 监听文件上传完成事件
   */
  useEffect(() => {
    const handleUploadComplete = (event: Event) => {
      const customEvent = event as CustomEvent<{ parentId?: string }>
      const { parentId } = customEvent.detail

      // 如果是当前目录的文件，刷新列表
      if (parentId === fileList.currentParentId) {
        fileList.refresh()
      }
    }

    window.addEventListener('file-upload-complete', handleUploadComplete)

    return () => {
      window.removeEventListener('file-upload-complete', handleUploadComplete)
    }
  }, [fileList.currentParentId, fileList.refresh])

  // 上传在其他页面完成时，补偿文件页未监听到的完成事件。
  useEffect(() => {
    if (
      fileListRefreshVersion === 0 ||
      fileListRefreshVersion === lastHandledRefreshVersionRef.current
    ) {
      return
    }

    lastHandledRefreshVersionRef.current = fileListRefreshVersion
    const timer = window.setTimeout(() => {
      fileList.refresh()
    }, 500)

    return () => window.clearTimeout(timer)
  }, [fileListRefreshVersion, fileList.refresh])

  /**
   * 打开上传弹窗
   */
  const handleOpenUploadModal = () => {
    if (!canWrite) return
    setUploadDirectoryMode(false)
    setUploadModalOpen(true)
  }

  /**
   * 打开上传文件夹弹窗
   */
  const handleOpenUploadDirectoryModal = () => {
    if (!canWrite) return
    setUploadDirectoryMode(true)
    setUploadModalOpen(true)
  }

  const handleOpenCollectionModal = (folder: FileItem) => {
    if (!canShare || !canWrite || !folder.isDir) return
    setCollectingFolder(folder)
    setCollectionModalOpen(true)
  }

  /**
   * 处理文件点击
   */
  const handleFileClick = (file: FileItem) => {
    if (file.isDir) {
      // 进入文件夹时清空选中状态
      clearSelection()

      // 如果是在特殊视图中，进入文件夹后清除筛选参数，回到全部文件
      if (isFavoritesView || isRecentsView || isTypeFilter || isDirFilter) {
        // 使用 navigate 跳转到全部文件视图
        navigate(`/w/${slug}/files?parentId=${file.id}&viewMode=${viewMode}`)
      } else {
        fileList.enterFolder(file.id, viewMode)
      }
    }
  }

  /**
   * 全选/取消全选
   */
  const handleSelectAll = (checked: boolean) => {
    if (checked) {
      setSelectedKeys(fileList.fileList.map((f) => f.id))
    } else {
      setSelectedKeys([])
    }
  }

  /**
   * 批量操作
   */
  const handleBatchDownload = () => {
    if (selectedFiles.length === 0) {
      toast.warning(t('index.toastNoDownload'))
      return
    }
    operations.handleDownload(selectedFiles)
    clearSelection()
  }

  const handleBatchCopy = () => {
    if (!canWrite || selectedFiles.length === 0) return
    operations.copyToClipboard(selectedFiles)
  }

  const handleBatchRename = () => {
    if (!canWrite) return
    if (selectedFiles.length !== 1) return
    operations.openRenameModal(selectedFiles[0])
  }

  const handleBatchDetail = () => {
    if (selectedFiles.length !== 1) return
    operations.openDetail(selectedFiles[0])
  }

  const handleBatchShare = () => {
    if (selectedFiles.length === 0) return
    operations.openBatchShareModal(selectedFiles)
  }

  const handleBatchCollect = () => {
    if (
      !canShare ||
      !canWrite ||
      selectedFiles.length !== 1 ||
      !selectedFiles[0].isDir
    ) {
      return
    }
    handleOpenCollectionModal(selectedFiles[0])
  }

  const handleBatchFavorite = async () => {
    if (!canWrite) return
    if (selectedFiles.length === 0) return
    await operations.handleFavorite(selectedFiles)
  }

  const handleBatchMove = () => {
    if (!canWrite) return
    if (selectedFiles.length === 0) return
    operations.openBatchMoveModal(selectedFiles)
  }

  const handleBatchDelete = () => {
    if (selectedFiles.length === 0) return
    operations.openBatchDeleteConfirm(selectedFiles)
  }

  /**
   * 拖拽移动文件
   */
  const handleMoveFiles = async (fileIds: string[], targetDirId: string) => {
    if (!canWrite) return
    await operations.handleMove(fileIds, targetDirId)
  }

  /**
   * 处理拖拽状态变化
   */
  const handleDragStateChange = (
    dropTargetName: string | null,
    draggedCount: number
  ) => {
    setDragTargetName(dropTargetName)
    setDraggedCount(draggedCount)
  }

  const isAllSelected =
    fileList.fileList.length > 0 &&
    selectedKeys.length === fileList.fileList.length

  // 如果是回收站或我的分享视图,显示对应的特殊组件
  if (isRecycleBin) {
    if (!canWrite) return <NoPermission />
    return <RecycleBinView />
  }

  if (isSharesView) {
    if (!canShare) return <NoPermission />
    return <MySharesView />
  }

  if (isCollectionsView) {
    if (!canShare) return <NoPermission />
    return <MyCollectionsView />
  }

  if (!canRead) {
    return <NoPermission />
  }

  return (
    <div className='flex h-full flex-col'>
      {/* 顶部标题与页面级动作栏 */}
      <div className='flex w-full flex-wrap items-center justify-between gap-3 px-6 pt-5 pb-3'>
        <div className='flex min-w-0 flex-1 items-center gap-3'>
          <SidebarTrigger className='md:hidden' />
          <div className='min-w-0 flex-1'>
            <FileBreadcrumb
              breadcrumbPath={fileList.breadcrumbPath}
              customTitle={
                fileList.breadcrumbPath.length === 0 &&
                (isFavoritesView ||
                  isRecentsView ||
                  isTypeFilter ||
                  isDirFilter)
                  ? specialViewTitle
                  : undefined
              }
              onNavigate={fileList.navigateToFolder}
            />
          </div>
        </div>

        {/* 右侧页面级操作 */}
        <Toolbar
          onUpload={handleOpenUploadModal}
          onUploadDirectory={handleOpenUploadDirectoryModal}
          onCreateFolder={operations.openCreateFolderModal}
          onRefresh={fileList.refresh}
          refreshing={fileList.loading}
          onPaste={() => operations.handlePaste(fileList.currentParentId)}
          clipboardItemCount={operations.clipboardItemCount}
          pasting={operations.pasting}
          hideActions={false}
        />
      </div>

      {/* 主内容区域：单层一体化卡片（卡片内统一筛选栏 + 网格/列表内容） */}
      <div className='flex min-h-0 flex-1 flex-col px-6 pt-2 pb-5'>
        <ContextMenu>
          <ContextMenuTrigger asChild>
            <div className='flex min-h-0 flex-1 flex-col overflow-hidden rounded-2xl border border-border/80 bg-card shadow-[var(--cast-card)]'>
              {/* 卡片内统一工具栏：搜索 + 全选（网格） + 排序 + 视图切换 */}
              <div
                className={cn(
                  'flex flex-wrap items-center justify-between gap-2.5 px-4 pt-3.5 pb-3',
                  viewMode === 'grid' && 'border-b border-border/60'
                )}
              >
                <div className='flex flex-1 flex-wrap items-center gap-2.5'>
                  <div className='relative w-full sm:w-72'>
                    <Search className='pointer-events-none absolute top-1/2 left-2.5 size-3.5 -translate-y-1/2 text-muted-foreground' />
                    <Input
                      placeholder={t('toolbar.searchPlaceholder')}
                      value={fileList.searchInput}
                      onChange={(e) => fileList.setSearchInput(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter') {
                          fileList.commitSearch(fileList.searchInput)
                        }
                      }}
                      className='h-8 bg-background pr-7 pl-8 text-compact shadow-none'
                    />
                    {fileList.searchInput ? (
                      <button
                        type='button'
                        aria-label={tc('close')}
                        onClick={() => {
                          fileList.setSearchInput('')
                          fileList.commitSearch('')
                        }}
                        className='absolute top-1/2 right-2 -translate-y-1/2 rounded p-0.5 text-muted-foreground hover:text-foreground'
                      >
                        <X className='size-3.5' />
                      </button>
                    ) : null}
                  </div>

                  {(fileList.searchInput || fileList.searchKeyword) && (
                    <Button
                      type='button'
                      variant='ghost'
                      size='sm'
                      className='h-8 gap-1 px-2 text-xs text-muted-foreground hover:text-foreground'
                      onClick={() => {
                        fileList.setSearchInput('')
                        fileList.commitSearch('')
                      }}
                    >
                      <span>{tc('reset')}</span>
                      <X className='size-3.5' />
                    </Button>
                  )}

                  {viewMode === 'grid' && fileList.fileList.length > 0 && (
                    <label className='inline-flex cursor-pointer items-center gap-2 text-xs text-muted-foreground select-none hover:text-foreground'>
                      <Checkbox
                        checked={isAllSelected}
                        onCheckedChange={handleSelectAll}
                        aria-label={t('index.ariaSelectAll')}
                      />
                      <span>
                        {selectedKeys.length > 0
                          ? t('index.selectedCount', {
                              count: selectedKeys.length,
                            })
                          : t('index.ariaSelectAll')}
                      </span>
                    </label>
                  )}
                </div>

                <div className='flex items-center gap-2'>
                  <div className='flex items-center gap-1'>
                    <Select
                      value={fileList.orderBy}
                      onValueChange={(field) =>
                        fileList.handleSortChange(
                          field,
                          fileList.orderDirection
                        )
                      }
                    >
                      <SelectTrigger
                        className='h-8 w-auto min-w-[104px] bg-background px-2.5 text-xs shadow-none'
                        size='sm'
                        aria-label={t('sort.fieldAria')}
                      >
                        <ArrowUpDown className='size-3.5 text-muted-foreground' />
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value='displayName'>
                          {t('sort.name')}
                        </SelectItem>
                        <SelectItem value='updateTime'>
                          {t('sort.modified')}
                        </SelectItem>
                        <SelectItem value='suffix'>
                          {t('sort.type')}
                        </SelectItem>
                        <SelectItem value='size'>{t('sort.size')}</SelectItem>
                      </SelectContent>
                    </Select>
                    <Button
                      type='button'
                      variant='outline'
                      size='icon'
                      className='size-8 shrink-0 bg-background text-muted-foreground shadow-none hover:text-foreground'
                      onClick={() =>
                        fileList.handleSortChange(
                          fileList.orderBy,
                          fileList.orderDirection === 'ASC' ? 'DESC' : 'ASC'
                        )
                      }
                      aria-label={
                        fileList.orderDirection === 'ASC'
                          ? t('sort.ascending')
                          : t('sort.descending')
                      }
                      title={
                        fileList.orderDirection === 'ASC'
                          ? t('sort.ascending')
                          : t('sort.descending')
                      }
                    >
                      {fileList.orderDirection === 'ASC' ? (
                        <ArrowUp className='size-3.5' />
                      ) : (
                        <ArrowDown className='size-3.5' />
                      )}
                    </Button>
                  </div>

                  <ToggleGroup
                    type='single'
                    value={viewMode}
                    onValueChange={(value) =>
                      value && setViewMode(value as ViewMode)
                    }
                    className='h-8 rounded-lg bg-muted/60 p-0.5'
                  >
                    <ToggleGroupItem
                      value='grid'
                      aria-label={t('index.ariaGrid')}
                      size='sm'
                      className='h-7 w-7 rounded-md p-0 text-muted-foreground hover:bg-transparent hover:text-foreground data-[state=on]:bg-card data-[state=on]:text-foreground data-[state=on]:shadow-xs'
                    >
                      <LayoutGrid className='size-3.5' />
                    </ToggleGroupItem>
                    <ToggleGroupItem
                      value='list'
                      aria-label={t('index.ariaList')}
                      size='sm'
                      className='h-7 w-7 rounded-md p-0 text-muted-foreground hover:bg-transparent hover:text-foreground data-[state=on]:bg-card data-[state=on]:text-foreground data-[state=on]:shadow-xs'
                    >
                      <List className='size-3.5' />
                    </ToggleGroupItem>
                  </ToggleGroup>
                </div>
              </div>

              {/* 滚动文件区域（支持左键空白处拖拽框选） */}
              <div
                ref={fileScrollAreaRef}
                className={cn(
                  'relative min-h-0 flex-1 overflow-auto',
                  viewMode === 'grid' ? 'p-4' : 'px-4 pb-4'
                )}
                onMouseDown={handleMarqueeMouseDown}
                onClick={(e) => {
                  if (shouldSuppressClick()) return
                  const tgt = e.target as HTMLElement
                  if (tgt.closest('[data-file-id]')) return
                  if (tgt.closest('thead')) return
                  if (tgt.closest('button')) return
                  clearSelection()
                }}
              >
              {marqueeRect && marqueeRect.width > 0 && marqueeRect.height > 0 && (
                <div
                  aria-hidden
                  className='pointer-events-none fixed z-40 rounded-[6px] border border-brand/70 bg-brand/12 shadow-[inset_0_0_0_1px_rgba(255,255,255,0.12)]'
                  style={{
                    left: marqueeRect.left,
                    top: marqueeRect.top,
                    width: marqueeRect.width,
                    height: marqueeRect.height,
                  }}
                />
              )}
              {fileList.loading ? (
                viewMode === 'grid' ? (
                  <FileGridSkeleton />
                ) : (
                  <FileListSkeleton />
                )
              ) : fileList.loadError ? (
                <div className='flex h-full items-center justify-center'>
                  <ErrorState onRetry={fileList.refresh} />
                </div>
              ) : fileList.fileList.length === 0 ? (
                <div className='flex h-full items-center justify-center'>
                  <Empty className='border-none'>
                    <EmptyHeader>
                      <EmptyMedia variant='icon'>
                        <FileText className='h-12 w-12' />
                      </EmptyMedia>
                      <EmptyTitle>{t('index.emptyTitle')}</EmptyTitle>
                      <EmptyDescription>
                        {t('index.emptyDesc')}
                      </EmptyDescription>
                    </EmptyHeader>
                    {!fileList.searchKeyword && (
                      <EmptyContent>
                        <div className='flex gap-2'>
                          {canWrite && (
                            <Button size='sm' onClick={handleOpenUploadModal}>
                            <Upload />
                            {t('index.uploadFile')}
                            </Button>
                          )}
                          {canWrite && (
                            <Button
                              variant='outline'
                              size='sm'
                              onClick={operations.openCreateFolderModal}
                            >
                              <FolderPlus />
                              {t('index.newFolder')}
                            </Button>
                          )}
                        </div>
                      </EmptyContent>
                    )}
                  </Empty>
                </div>
              ) : (
                <div className='h-full min-h-0'>
                  {viewMode === 'grid' ? (
                    <FileGridView
                      fileList={fileList.fileList}
                      selectedKeys={selectedKeys}
                      onSelectionChange={setSelectedKeys}
                      onFileClick={handleFileClick}
                      onDownload={operations.handleDownload}
                      onCopy={operations.copyToClipboard}
                      onShare={operations.openShareModal}
                      onCollect={canShare && canWrite ? handleOpenCollectionModal : undefined}
                      onDelete={operations.openDeleteConfirm}
                      onRename={operations.openRenameModal}
                      onMove={operations.openMoveModal}
                      onMoveFiles={handleMoveFiles}
                      onFavorite={operations.handleFavorite}
                      onPreview={(file) => operations.openPreview(file, fileList.fileList)}
                      onDetail={operations.openDetail}
                      onDragStateChange={handleDragStateChange}
                      onBatchShare={handleBatchShare}
                      onBatchCopy={handleBatchCopy}
                      onBatchMove={handleBatchMove}
                      onBatchDelete={handleBatchDelete}
                      hasMore={fileList.hasMore}
                      loadingMore={fileList.loadingMore}
                      onLoadMore={fileList.loadMore}
                      scrollRootRef={fileScrollAreaRef}
                    />
                  ) : (
                    <FileListView
                      fileList={fileList.fileList}
                      selectedKeys={selectedKeys}
                      onSelectionChange={setSelectedKeys}
                      onFileClick={handleFileClick}
                      orderBy={fileList.orderBy}
                      orderDirection={fileList.orderDirection}
                      onSortChange={fileList.handleSortChange}
                      onDownload={operations.handleDownload}
                      onCopy={operations.copyToClipboard}
                      onShare={operations.openShareModal}
                      onCollect={canShare && canWrite ? handleOpenCollectionModal : undefined}
                      onDelete={operations.openDeleteConfirm}
                      onRename={operations.openRenameModal}
                      onMove={operations.openMoveModal}
                      onMoveFiles={handleMoveFiles}
                      onFavorite={operations.handleFavorite}
                      onPreview={(file) => operations.openPreview(file, fileList.fileList)}
                      onDetail={operations.openDetail}
                      onDragStateChange={handleDragStateChange}
                      onBatchShare={handleBatchShare}
                      onBatchCopy={handleBatchCopy}
                      onBatchMove={handleBatchMove}
                      onBatchDelete={handleBatchDelete}
                      hasMore={fileList.hasMore}
                      loadingMore={fileList.loadingMore}
                      onLoadMore={fileList.loadMore}
                      scrollRootRef={fileScrollAreaRef}
                    />
                  )}
                </div>
              )}
              </div>
            </div>
          </ContextMenuTrigger>
          <ContextMenuContent>
            {canWrite && (
              <ContextMenuItem onClick={operations.openCreateFolderModal}>
                <FolderPlus className='h-3.5 w-3.5' />
                {t('index.newFolder')}
              </ContextMenuItem>
            )}
            {canWrite && (
              <ContextMenuItem onClick={handleOpenUploadModal}>
                <Upload className='h-3.5 w-3.5' />
                {t('index.uploadFile')}
              </ContextMenuItem>
            )}
            {canWrite && (
              <ContextMenuItem onClick={handleOpenUploadDirectoryModal}>
                <FolderUp className='h-3.5 w-3.5' />
                {t('index.uploadFolder')}
              </ContextMenuItem>
            )}
            {canWrite && operations.clipboardItemCount > 0 && (
              <ContextMenuItem
                disabled={operations.pasting}
                onClick={() => operations.handlePaste(fileList.currentParentId)}
              >
                <ClipboardPaste className='h-3.5 w-3.5' />
                {t('toolbar.paste', {
                  count: operations.clipboardItemCount,
                })}
              </ContextMenuItem>
            )}
            {canWrite && (
              <ContextMenuSeparator />
            )}
            <ContextMenuItem onClick={() => fileList.refresh()}>
              <RefreshCw className='h-3.5 w-3.5' />
              {t('index.refresh')}
            </ContextMenuItem>
          </ContextMenuContent>
        </ContextMenu>

        {!fileList.loading && !fileList.loadError && (
          <div className='mt-3 flex items-center justify-between px-1 text-compact text-muted-foreground tabular-nums'>
            <span>
              {selectedKeys.length > 0
                ? `${t('index.selectedCount', { count: selectedKeys.length })} · ${t('index.totalCount', { total: fileList.total })}`
                : t('index.totalCount', { total: fileList.total })}
            </span>
          </div>
        )}
      </div>

      {/* 拖拽移动提示：fixed 底部，避免插入文档流导致布局抖动 */}
      {dragTargetName && (
        <div
          className={cn(
            'pointer-events-none fixed left-1/2 z-[90] -translate-x-1/2 rounded-xl border border-brand/20 bg-brand-soft px-4 py-2.5 shadow-md',
            selectedKeys.length > 0 ? 'bottom-24' : 'bottom-6'
          )}
          role='status'
          aria-live='polite'
        >
          <div className='flex items-center gap-2 text-sm text-brand-text'>
            <svg
              className='h-4 w-4 shrink-0'
              fill='none'
              stroke='currentColor'
              viewBox='0 0 24 24'
            >
              <path
                strokeLinecap='round'
                strokeLinejoin='round'
                strokeWidth={2}
                d='M13 7l5 5m0 0l-5 5m5-5H6'
              />
            </svg>
            <span>
              {t('index.dragMoveTo', { name: dragTargetName })}{' '}
              {draggedCount > 1 &&
                t('index.dragMoveToMulti', { count: draggedCount })}
            </span>
          </div>
        </div>
      )}

      <FileBulkSelectionBar
        selectedCount={selectedKeys.length}
        hasUnfavorited={hasUnfavorited}
        onDownload={handleBatchDownload}
        onCopy={handleBatchCopy}
        onRename={handleBatchRename}
        onDetail={handleBatchDetail}
        onShare={handleBatchShare}
        onCollect={
          selectedFiles.length === 1 && selectedFiles[0].isDir
            ? handleBatchCollect
            : undefined
        }
        onFavorite={handleBatchFavorite}
        onMove={handleBatchMove}
        onDelete={handleBatchDelete}
        onClear={clearSelection}
      />

      {/* 上传弹窗 */}
      <UploadModal
        open={uploadModalOpen}
        onOpenChange={setUploadModalOpen}
        parentId={fileList.currentParentId}
        isDirectoryMode={uploadDirectoryMode}
      />

      {/* 文件夹下载进度面板 */}
      <FolderDownloadPanel
        tasks={operations.folderDownloadTasks}
        onDismiss={operations.dismissFolderDownloadTask}
        onCancel={operations.cancelFolderDownloadTask}
      />

      {/* 模态框 */}
      <CreateFolderModal
        open={operations.createFolderModalVisible}
        onOpenChange={operations.setCreateFolderModalVisible}
        parentId={fileList.currentParentId}
        onConfirm={operations.handleCreateFolder}
      />

      <RenameModal
        open={operations.renameModalVisible}
        onOpenChange={operations.setRenameModalVisible}
        file={operations.renamingFile}
        onConfirm={operations.handleRename}
      />

      <MoveModal
        open={operations.moveModalVisible}
        onOpenChange={operations.setMoveModalVisible}
        file={operations.movingFile}
        files={operations.movingFiles}
        onConfirm={operations.handleMove}
        onRefresh={fileList.refresh}
      />

      <ShareModal
        open={operations.shareModalVisible}
        onOpenChange={operations.setShareModalVisible}
        file={operations.sharingFile}
        files={operations.sharingFiles}
        onSuccess={clearSelection}
      />

      <CreateCollectionModal
        open={collectionModalOpen}
        onOpenChange={setCollectionModalOpen}
        folder={collectingFolder}
      />

      <DeleteConfirmDialog
        open={operations.deleteDialogVisible}
        onOpenChange={operations.setDeleteDialogVisible}
        files={operations.deletingFiles}
        onConfirm={operations.handleDelete}
      />

      <FileDetailModal
        open={operations.detailModalVisible}
        onOpenChange={operations.setDetailModalVisible}
        file={operations.detailFile}
        breadcrumbPath={fileList.breadcrumbPath}
      />
    </div>
  )
}
