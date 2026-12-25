import { useState, useEffect, useCallback, useMemo } from 'react'
import FolderDownloadPanel from '@/pages/files/components/FolderDownloadPanel'
import { getCurrentWorkspaceId } from '@/store/workspace'
import type { FileItem, SortOrder } from '@/types/file'
import type { ShareThin } from '@/types/share'
import {
  Clock,
  Lock,
  RefreshCw,
  XCircle,
  FileText,
  List,
  LayoutGrid,
  Share2,
  ArrowUpDown,
  ArrowUp,
  ArrowDown,
} from 'lucide-react'
import { useTranslation } from 'react-i18next'
import { useParams, useSearchParams, useNavigate } from 'react-router-dom'
import { toast } from 'sonner'
import {
  getShareDetail,
  validateShareCode,
  getShareItemList,
} from '@/api/share'
import { getAvatarFallback } from '@/utils/avatar'
import { openFilePreviewWithToken } from '@/utils/preview'
import { Avatar, AvatarFallback } from '@/components/ui/avatar'
import {
  Breadcrumb,
  BreadcrumbItem,
  BreadcrumbLink,
  BreadcrumbList,
  BreadcrumbSeparator,
} from '@/components/ui/breadcrumb'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import { ToggleGroup, ToggleGroupItem } from '@/components/ui/toggle-group'
import {
  FileGridSkeleton,
  FileListSkeleton,
} from '@/components/loading-skeletons'
import { Logo } from '@/components/logo'
import { AnimatedThemeToggler } from '@/components/ui/animated-theme-toggler'
import { FileIcon } from '@/components/file-icon'
import { ShareFileListView, ShareFileGridView } from './components'
import { useShareFolderDownload } from './hooks/useShareFolderDownload'

type ViewMode = 'list' | 'grid'

interface BreadcrumbItem {
  name: string
  id: string
}

export default function SharePage() {
  const { t } = useTranslation('share')
  const { t: tc } = useTranslation('common')
  const { shareToken } = useParams<{ shareToken: string }>()
  const [searchParams] = useSearchParams()
  const navigate = useNavigate()

  const [isLoading, setIsLoading] = useState(true)
  const [hasError, setHasError] = useState(false)
  const [errorMessage, setErrorMessage] = useState('')
  const [isVerified, setIsVerified] = useState(false)
  const [accessCode, setAccessCode] = useState('')
  const [verifying, setVerifying] = useState(false)
  const [shareData, setShareData] = useState<ShareThin>({
    id: '',
    shareName: '',
    expireTime: '',
    hasCheckCode: false,
    isExpire: false,
  })
  const [fileList, setFileList] = useState<FileItem[]>([])
  const [bodyLoading, setBodyLoading] = useState(false)
  const [breadcrumbs, setBreadcrumbs] = useState<BreadcrumbItem[]>([])
  const [orderBy, setOrderBy] = useState('updateTime')
  const [orderDirection, setOrderDirection] = useState<SortOrder>('DESC')
  const [viewMode, setViewMode] = useState<ViewMode>(
    (searchParams.get('viewMode') as ViewMode) || 'list'
  )

  const parentId = searchParams.get('parentId') || undefined
  const folderDownload = useShareFolderDownload(shareToken)

  const sortedFileList = useMemo(() => {
    const direction = orderDirection === 'ASC' ? 1 : -1
    return [...fileList].sort((left, right) => {
      if (left.isDir !== right.isDir) return left.isDir ? -1 : 1

      let comparison = 0
      if (orderBy === 'displayName') {
        comparison = (
          left.displayName ||
          left.originalName ||
          ''
        ).localeCompare(
          right.displayName || right.originalName || '',
          undefined,
          { numeric: true, sensitivity: 'base' }
        )
      } else if (orderBy === 'suffix') {
        comparison = (left.suffix || '').localeCompare(
          right.suffix || '',
          undefined,
          {
            numeric: true,
            sensitivity: 'base',
          }
        )
      } else if (orderBy === 'size') {
        comparison = (left.size || 0) - (right.size || 0)
      } else {
        comparison =
          new Date(left.updateTime || 0).getTime() -
          new Date(right.updateTime || 0).getTime()
      }

      if (comparison === 0) {
        comparison = (
          left.displayName ||
          left.originalName ||
          ''
        ).localeCompare(
          right.displayName || right.originalName || '',
          undefined,
          { numeric: true, sensitivity: 'base' }
        )
      }
      return comparison * direction
    })
  }, [fileList, orderBy, orderDirection])

  // 验证提取码
  const handleVerify = async () => {
    if (!accessCode.trim()) {
      toast.warning(t('toast.enterCode'))
      return
    }
    setVerifying(true)
    try {
      const result = await validateShareCode({
        shareId: shareToken!,
        shareCode: accessCode,
      })
      if (result) {
        setIsVerified(true)
        const params = new URLSearchParams(searchParams)
        params.set('shareCode', accessCode)
        navigate(`/s/${shareToken}?${params.toString()}`, { replace: true })
      } else {
        toast.error(t('toast.codeWrong'))
      }
    } finally {
      setVerifying(false)
    }
  }

  // 获取分享信息
  const fetchShare = async () => {
    setIsLoading(true)
    setHasError(false)
    setErrorMessage('')

    try {
      const data = await getShareDetail(shareToken!)
      setShareData(data)

      if (data.isExpire) {
        setIsLoading(false)
        return
      }

      if (!data.hasCheckCode) {
        setIsVerified(true)
      } else {
        const urlCode = searchParams.get('shareCode')
        if (urlCode) {
          setAccessCode(urlCode)
          handleVerify()
        }
      }
    } catch (error: any) {
      setHasError(true)
      if (
        error.message?.includes('Network Error') ||
        error.code === 'ERR_NETWORK'
      ) {
        setErrorMessage(t('errors.network'))
      } else if (error.response?.status === 404) {
        setErrorMessage(t('errors.notFound'))
      } else if (error.response?.status >= 500) {
        setErrorMessage(t('errors.server'))
      } else {
        setErrorMessage(error.message || t('errors.generic'))
      }
    } finally {
      setIsLoading(false)
    }
  }

  // 获取分享文件列表
  const fetchShareFile = async () => {
    if (!isVerified) return
    setBodyLoading(true)
    try {
      const data = await getShareItemList(shareToken!, parentId)
      setFileList(data)
    } finally {
      setBodyLoading(false)
    }
  }

  // 处理文件点击
  const handleFileClick = (file: FileItem) => {
    if (file.isDir) {
      if (parentId === file.id) return
      setBreadcrumbs((current) => {
        if (current.at(-1)?.id === file.id) return current
        return [...current, { name: file.originalName, id: file.id }]
      })
      const params = new URLSearchParams(searchParams)
      params.set('parentId', file.id)
      params.set('viewMode', viewMode)
      navigate(`/s/${shareToken}?${params.toString()}`)
    }
  }

  // 处理面包屑导航
  const handleBreadcrumb = (index: number) => {
    const params = new URLSearchParams(searchParams)
    if (index === -1) {
      setBreadcrumbs([])
      params.delete('parentId')
    } else {
      const target = breadcrumbs[index]
      setBreadcrumbs(breadcrumbs.slice(0, index + 1))
      params.set('parentId', target.id)
    }
    navigate(`/s/${shareToken}?${params.toString()}`)
  }

  // 格式化到期时间
  const formatExpireTime = useCallback(
    (expireTime: string | null) => {
      if (!expireTime) return t('expire.permanent')

      const expireDate = new Date(expireTime)
      const now = new Date()
      const diffTime = expireDate.getTime() - now.getTime()
      const diffDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24))

      if (diffDays < 0) return t('expire.expired')
      if (diffDays === 0) return t('expire.today')
      if (diffDays === 1) return t('expire.tomorrow')
      if (diffDays <= 7) return t('expire.inDays', { days: diffDays })

      const year = expireDate.getFullYear()
      const month = String(expireDate.getMonth() + 1).padStart(2, '0')
      const day = String(expireDate.getDate()).padStart(2, '0')
      return t('expire.onDate', { date: `${year}/${month}/${day}` })
    },
    [t]
  )

  // 处理预览
  const handlePreview = async (file: FileItem) => {
    await openFilePreviewWithToken(file, import.meta.env.VITE_API_BASE_URL, sortedFileList)
  }

  const handleSortChange = (field: string, direction: SortOrder) => {
    setOrderBy(field)
    setOrderDirection(direction)
  }

  // 处理下载
  const handleDownload = (file: FileItem) => {
    if (file.isDir) {
      void folderDownload.downloadFolder(file)
      return
    }

    try {
      const workspaceId = getCurrentWorkspaceId()

      // 认证凭据由 HttpOnly Cookie 自动携带，URL 中只保留工作空间上下文。
      const params = new URLSearchParams()
      if (workspaceId) {
        params.set('X-Workspace-Id', workspaceId)
      }

      const downloadUrl = `${import.meta.env.VITE_API_BASE_URL}/apis/share/${shareToken}/download/${file.id}?${params.toString()}`

      const link = document.createElement('a')
      link.href = downloadUrl
      link.download = file.originalName
      link.style.display = 'none'
      document.body.appendChild(link)
      link.click()
      document.body.removeChild(link)
      toast.success(t('toast.downloadStart'))
    } catch {
      toast.error(t('toast.downloadFail'))
    }
  }

  useEffect(() => {
    if (shareToken) {
      fetchShare()
    }
  }, [shareToken])

  useEffect(() => {
    if (isVerified) {
      fetchShareFile()
      if (!parentId) {
        setBreadcrumbs([])
      }
    }
  }, [isVerified, parentId])

  // 加载中状态
  if (isLoading) {
    return (
      <div className='flex min-h-screen items-center justify-center bg-background'>
        <div className='text-center'>
          <div className='mx-auto mb-3 size-8 animate-spin rounded-full border-2 border-brand border-t-transparent' />
          <p className='text-sm text-muted-foreground'>{t('loading.fetching')}</p>
        </div>
      </div>
    )
  }

  // 错误状态
  if (hasError) {
    return (
      <div className='flex min-h-screen flex-col items-center justify-center bg-background p-4'>
        <div className='mb-6 flex items-center gap-2.5'>
          <Logo className='size-7 text-brand' />
          <span className='text-base font-semibold tracking-[-0.01em] text-foreground'>
            Free FS
          </span>
        </div>
        <div className='w-full max-w-md rounded-2xl border border-border/80 bg-card p-10 text-center shadow-[var(--cast-card)]'>
          <div className='mx-auto mb-5 flex size-14 items-center justify-center rounded-2xl bg-danger-soft text-danger-text'>
            <XCircle className='size-7' />
          </div>
          <h2 className='mb-2 text-lg font-semibold text-foreground'>{errorMessage}</h2>
          <p className='mb-6 text-sm text-muted-foreground'>{t('errorState.hint')}</p>
          <Button size='sm' className='h-9 gap-1.5 px-4' onClick={fetchShare}>
            <RefreshCw className='size-3.5' />
            {t('errorState.reload')}
          </Button>
        </div>
      </div>
    )
  }

  // 已过期状态
  if (shareData.isExpire) {
    return (
      <div className='flex min-h-screen flex-col items-center justify-center bg-background p-4'>
        <div className='mb-6 flex items-center gap-2.5'>
          <Logo className='size-7 text-brand' />
          <span className='text-base font-semibold tracking-[-0.01em] text-foreground'>
            Free FS
          </span>
        </div>
        <div className='w-full max-w-md rounded-2xl border border-border/80 bg-card p-10 text-center shadow-[var(--cast-card)]'>
          <div className='mx-auto mb-5 flex size-14 items-center justify-center rounded-2xl bg-muted text-muted-foreground'>
            <Clock className='size-7' />
          </div>
          <h2 className='mb-2 text-lg font-semibold tracking-[-0.01em] text-foreground'>{t('expired.title')}</h2>
          <p className='mb-6 text-sm text-muted-foreground'>{t('expired.desc')}</p>
          <div className='space-y-2 rounded-xl border border-border/60 bg-muted/45 p-4'>
            <div className='flex items-center justify-center gap-2 text-sm font-medium text-foreground'>
              <Share2 className='size-4 text-muted-foreground' />
              <span>{shareData.shareName}</span>
            </div>
            {shareData.expireTime && (
              <div className='flex items-center justify-center gap-2 text-xs text-muted-foreground tabular-nums'>
                <Clock className='size-3.5' />
                <span>{t('expired.at', { time: shareData.expireTime })}</span>
              </div>
            )}
          </div>
        </div>
      </div>
    )
  }

  // 需要验证码状态
  if (!isVerified) {
    const avatarFallback = getAvatarFallback(
      shareData.shareName || t('verify.defaultBrand')
    )

    return (
      <div className='flex min-h-screen flex-col items-center justify-center bg-background p-4'>
        <div className='mb-6 flex items-center gap-2.5'>
          <Logo className='size-7 text-brand' />
          <span className='text-base font-semibold tracking-[-0.01em] text-foreground'>
            Free FS
          </span>
        </div>
        <div className='w-full max-w-md rounded-2xl border border-border/80 bg-card p-8 shadow-[var(--cast-card)] sm:p-10'>
          <div className='mb-7 text-center'>
            <Avatar className='mx-auto mb-4 size-14 ring-4 ring-brand-soft'>
              <AvatarFallback className='bg-brand-soft text-lg font-semibold text-brand-text'>
                {avatarFallback}
              </AvatarFallback>
            </Avatar>
            <h2 className='mb-1.5 text-xl font-semibold tracking-[-0.01em] text-foreground'>
              {t('verify.title', {
                name: shareData.shareName || t('verify.defaultBrand'),
              })}
            </h2>
            <p className='text-sm text-muted-foreground'>{t('verify.needCode')}</p>
          </div>
          <div className='space-y-4'>
            <div className='relative'>
              <Lock className='absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground' />
              <Input
                type='text'
                placeholder={t('verify.placeholder')}
                value={accessCode}
                onChange={(e) => setAccessCode(e.target.value)}
                onKeyDown={(e) => e.key === 'Enter' && handleVerify()}
                className='h-10 pl-10'
              />
            </div>
            <Button
              className='h-10 w-full'
              onClick={handleVerify}
              disabled={verifying}
            >
              {verifying ? t('verify.verifying') : t('verify.submit')}
            </Button>
          </div>
        </div>
      </div>
    )
  }

  // 文件浏览状态
  return (
    <div className='flex min-h-screen flex-col bg-background'>
      {/* 顶部公共导航栏 */}
      <header className='sticky top-0 z-30 border-b border-border/60 bg-card/85 backdrop-blur-md'>
        <div className='mx-auto flex h-14 w-full max-w-6xl items-center justify-between gap-4 px-6'>
          <div className='flex min-w-0 items-center gap-3'>
            <div className='flex shrink-0 items-center gap-2'>
              <Logo className='size-6 text-brand' />
              <span className='hidden text-sm font-semibold tracking-[-0.01em] text-foreground sm:inline'>
                Free FS
              </span>
            </div>
            <span className='text-border'>/</span>
            <div className='flex min-w-0 items-center gap-2'>
              <span className='truncate text-sm font-semibold text-foreground'>
                {shareData.shareName}
              </span>
              {shareData.expireTime && (
                <span className='hidden shrink-0 items-center gap-1 rounded-full bg-muted px-2 py-0.5 text-[11px] text-muted-foreground sm:inline-flex'>
                  <Clock className='size-3' />
                  {formatExpireTime(shareData.expireTime)}
                </span>
              )}
            </div>
          </div>

          <div className='flex shrink-0 items-center gap-2'>
            <Button
              variant='outline'
              size='sm'
              className='h-8 gap-1.5 text-compact'
              onClick={fetchShareFile}
              disabled={bodyLoading}
            >
              <RefreshCw
                className={`size-3.5 ${bodyLoading ? 'animate-spin' : ''}`}
              />
              <span>{tc('refresh')}</span>
            </Button>
            <AnimatedThemeToggler className='inline-flex size-8 items-center justify-center rounded-lg text-muted-foreground transition-colors hover:bg-accent hover:text-foreground' />
          </div>
        </div>
      </header>

      {/* 主体区域 */}
      <main className='mx-auto flex w-full max-w-6xl flex-1 flex-col px-6 py-5'>
        <div className='flex flex-1 flex-col overflow-hidden rounded-2xl border border-border/80 bg-card shadow-[var(--cast-card)]'>
          {/* 单层整合工具栏：左侧面包屑 + 右侧排序与视图切换 */}
          <div
            className={`flex flex-wrap items-center justify-between gap-3 px-4 pt-3.5 pb-3 ${viewMode === 'grid' ? 'border-b border-border/60' : ''}`}
          >
            <div className='min-w-0 flex-1'>
              <Breadcrumb>
                <BreadcrumbList>
                  <BreadcrumbItem>
                    <BreadcrumbLink
                      onClick={() => handleBreadcrumb(-1)}
                      className='flex cursor-pointer items-center gap-1.5 text-compact font-medium'
                    >
                      <FileIcon type='dir' size={16} />
                      {t('browse.root')}
                    </BreadcrumbLink>
                  </BreadcrumbItem>
                  {breadcrumbs.map((item, index) => (
                    <span key={item.id} className='inline-flex items-center gap-1.5'>
                      <BreadcrumbSeparator />
                      <BreadcrumbItem>
                        <BreadcrumbLink
                          onClick={() => handleBreadcrumb(index)}
                          className='cursor-pointer text-compact'
                        >
                          {item.name}
                        </BreadcrumbLink>
                      </BreadcrumbItem>
                    </span>
                  ))}
                </BreadcrumbList>
              </Breadcrumb>
            </div>

            <div className='flex items-center gap-2'>
              <div className='flex items-center gap-1'>
                <Select
                  value={orderBy}
                  onValueChange={(field) =>
                    handleSortChange(field, orderDirection)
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
                    <SelectItem value='displayName'>{t('sort.name')}</SelectItem>
                    <SelectItem value='updateTime'>
                      {t('sort.modified')}
                    </SelectItem>
                    <SelectItem value='suffix'>{t('sort.type')}</SelectItem>
                    <SelectItem value='size'>{t('sort.size')}</SelectItem>
                  </SelectContent>
                </Select>
                <Button
                  type='button'
                  variant='outline'
                  size='icon'
                  className='size-8 shrink-0 bg-background text-muted-foreground shadow-none hover:text-foreground'
                  onClick={() =>
                    handleSortChange(
                      orderBy,
                      orderDirection === 'ASC' ? 'DESC' : 'ASC'
                    )
                  }
                  aria-label={
                    orderDirection === 'ASC'
                      ? t('sort.ascending')
                      : t('sort.descending')
                  }
                  title={
                    orderDirection === 'ASC'
                      ? t('sort.ascending')
                      : t('sort.descending')
                  }
                >
                  {orderDirection === 'ASC' ? (
                    <ArrowUp className='size-3.5' />
                  ) : (
                    <ArrowDown className='size-3.5' />
                  )}
                </Button>
              </div>

              <ToggleGroup
                type='single'
                value={viewMode}
                onValueChange={(value) => value && setViewMode(value as ViewMode)}
                className='h-8 rounded-lg bg-muted/60 p-0.5'
              >
                <ToggleGroupItem
                  value='grid'
                  aria-label={t('browse.gridView')}
                  size='sm'
                  className='h-7 w-7 rounded-md p-0 text-muted-foreground hover:bg-transparent hover:text-foreground data-[state=on]:bg-card data-[state=on]:text-foreground data-[state=on]:shadow-xs'
                >
                  <LayoutGrid className='size-3.5' />
                </ToggleGroupItem>
                <ToggleGroupItem
                  value='list'
                  aria-label={t('browse.listView')}
                  size='sm'
                  className='h-7 w-7 rounded-md p-0 text-muted-foreground hover:bg-transparent hover:text-foreground data-[state=on]:bg-card data-[state=on]:text-foreground data-[state=on]:shadow-xs'
                >
                  <List className='size-3.5' />
                </ToggleGroupItem>
              </ToggleGroup>
            </div>
          </div>

          {/* 文件内容区 */}
          <div className={`flex-1 overflow-auto ${viewMode === 'grid' ? 'p-4' : 'px-4 pb-4'}`}>
            {bodyLoading ? (
              viewMode === 'list' ? (
                <FileListSkeleton withCheckbox={false} />
              ) : (
                <FileGridSkeleton className='p-2' />
              )
            ) : fileList.length === 0 ? (
              <div className='flex min-h-[320px] items-center justify-center'>
                <div className='text-center'>
                  <div className='mx-auto mb-3 flex size-12 items-center justify-center rounded-2xl bg-muted/70 text-muted-foreground'>
                    <FileText className='size-5' />
                  </div>
                  <p className='text-sm text-muted-foreground'>{t('browse.empty')}</p>
                </div>
              </div>
            ) : viewMode === 'list' ? (
              <ShareFileListView
                fileList={sortedFileList}
                scope={shareData.scope}
                onFileClick={handleFileClick}
                onPreview={handlePreview}
                onDownload={handleDownload}
                orderBy={orderBy}
                orderDirection={orderDirection}
                onSortChange={handleSortChange}
              />
            ) : (
              <ShareFileGridView
                fileList={sortedFileList}
                scope={shareData.scope}
                onFileClick={handleFileClick}
                onPreview={handlePreview}
                onDownload={handleDownload}
              />
            )}
          </div>
        </div>

        {/* 卡片底部外置统计与版权 */}
        <div className='mt-3 flex flex-wrap items-center justify-between gap-2 px-1 text-xs text-muted-foreground tabular-nums'>
          <span>{t('browse.totalFiles', { count: fileList.length })}</span>
          <span>{t('browse.footer')}</span>
        </div>
      </main>
      <FolderDownloadPanel
        tasks={folderDownload.tasks}
        onDismiss={folderDownload.dismissTask}
        onCancel={folderDownload.cancelTask}
      />
    </div>
  )
}
