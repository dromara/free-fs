import { Suspense, lazy, useEffect, useState } from 'react'
import {
  ArrowLeft,
  ChevronLeft,
  ChevronRight,
  Download,
  ExternalLink,
  FileWarning,
  Loader2,
  X,
} from 'lucide-react'
import { Button } from '@/components/ui/button'
import { FileIcon } from '@/components/file-icon'
import { formatFileSize } from '@/utils/format'
import { buildPreviewStreamUrl, getPreviewMeta } from './api'
import type { PreviewMeta } from './types'

const ImageRenderer = lazy(() => import('./renderers/ImageRenderer'))
const MediaRenderer = lazy(() => import('./renderers/MediaRenderer'))
const PdfRenderer = lazy(() => import('./renderers/PdfRenderer'))
const CodeRenderer = lazy(() => import('./renderers/CodeRenderer'))
const MarkdownRenderer = lazy(() => import('./renderers/MarkdownRenderer'))
const ExcelRenderer = lazy(() => import('./renderers/ExcelRenderer'))
const ArchiveRenderer = lazy(() => import('./renderers/ArchiveRenderer'))

function RendererFallback() {
  return (
    <div className='text-muted-foreground flex h-full w-full items-center justify-center gap-2'>
      <Loader2 className='text-primary h-6 w-6 animate-spin' />
      <span className='text-sm'>正在加载预览模块...</span>
    </div>
  )
}

export interface FilePreviewCoreProps {
  fileId: string
  fallbackName?: string
  fallbackExtension?: string
  fallbackSize?: number
  /** 页码提示（如 "1 / 12"） */
  counterLabel?: string
  canPrev?: boolean
  canNext?: boolean
  onPrev?: () => void
  onNext?: () => void
  /** 点击“在新标签页打开” */
  onOpenInNewTab?: () => void
  /** 关闭弹窗（独立标签页模式下可不传） */
  onClose?: () => void
  /** 独立标签页模式下的返回按钮回调 */
  onBackToFiles?: () => void
}

export function FilePreviewCore({
  fileId,
  fallbackName = '',
  fallbackExtension = '',
  fallbackSize,
  counterLabel,
  canPrev = false,
  canNext = false,
  onPrev,
  onNext,
  onOpenInNewTab,
  onClose,
  onBackToFiles,
}: FilePreviewCoreProps) {
  const [metaStack, setMetaStack] = useState<PreviewMeta[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  const activeMeta =
    metaStack.length > 0 ? metaStack[metaStack.length - 1] : null
  const isInsideArchive = metaStack.length > 1

  useEffect(() => {
    let cancelled = false

    void (async () => {
      setLoading(true)
      setError(null)
      setMetaStack([])
      try {
        const meta = await getPreviewMeta(fileId)
        if (!cancelled) {
          setMetaStack([meta])
        }
      } catch (err: unknown) {
        if (!cancelled) {
          setError(err instanceof Error ? err.message : '获取文件预览信息失败')
        }
      } finally {
        if (!cancelled) setLoading(false)
      }
    })()

    return () => {
      cancelled = true
    }
  }, [fileId])

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        if (metaStack.length > 1) {
          setMetaStack((prev) => prev.slice(0, -1))
        } else if (onClose) {
          onClose()
        }
      } else if (e.key === 'ArrowLeft' && !isInsideArchive && canPrev && onPrev) {
        onPrev()
      } else if (e.key === 'ArrowRight' && !isInsideArchive && canNext && onNext) {
        onNext()
      }
    }
    window.addEventListener('keydown', handleKeyDown)
    return () => window.removeEventListener('keydown', handleKeyDown)
  }, [metaStack.length, isInsideArchive, canPrev, canNext, onClose, onPrev, onNext])

  const displayName = activeMeta?.fileName || fallbackName || '文件预览'
  const displayExt = activeMeta?.extension || fallbackExtension
  const displaySize = activeMeta?.fileSize ?? fallbackSize

  const handleDownload = () => {
    if (!activeMeta?.streamUrl) return
    const link = document.createElement('a')
    link.href = buildPreviewStreamUrl(activeMeta.streamUrl)
    link.download = activeMeta.fileName
    document.body.appendChild(link)
    link.click()
    document.body.removeChild(link)
  }

  const handleOpenInnerArchiveFile = (innerMeta: PreviewMeta) => {
    setMetaStack((prev) => [...prev, innerMeta])
  }

  const handleBackArchive = () => {
    setMetaStack((prev) => (prev.length > 1 ? prev.slice(0, -1) : prev))
  }

  const renderContent = () => {
    if (loading) {
      return (
        <div className='text-muted-foreground flex h-full w-full items-center justify-center gap-2'>
          <Loader2 className='text-primary h-7 w-7 animate-spin' />
          <span className='text-sm'>正在准备预览...</span>
        </div>
      )
    }

    if (error || !activeMeta) {
      return (
        <div className='text-muted-foreground flex h-full w-full flex-col items-center justify-center gap-3 p-6 text-center'>
          <FileWarning className='text-destructive h-10 w-10' />
          <p className='text-foreground text-base font-semibold'>预览失败</p>
          <p className='max-w-md text-xs'>{error || '未知错误'}</p>
        </div>
      )
    }

    if (!activeMeta.supported || !activeMeta.streamUrl) {
      return (
        <div className='text-muted-foreground flex h-full w-full flex-col items-center justify-center gap-4 p-6 text-center'>
          <FileWarning className='text-muted-foreground h-12 w-12' />
          <div className='space-y-1'>
            <p className='text-foreground text-base font-semibold'>
              {activeMeta.message || '暂不支持在线预览此格式'}
            </p>
            <p className='text-xs'>
              {activeMeta.fileName}
              {activeMeta.fileSize ? ` · ${formatFileSize(activeMeta.fileSize)}` : ''}
            </p>
          </div>
          {activeMeta.streamUrl && (
            <Button onClick={handleDownload} className='gap-2'>
              <Download className='h-4 w-4' />
              下载文件
            </Button>
          )}
        </div>
      )
    }

    const { fileType, streamUrl, fileName, extension, needConvert, fileId: activeFileId } =
      activeMeta

    if (fileType === 'image') {
      return <ImageRenderer key={streamUrl} streamUrl={streamUrl} fileName={fileName} />
    }
    if (fileType === 'video' || fileType === 'audio') {
      return (
        <MediaRenderer
          key={streamUrl}
          streamUrl={streamUrl}
          fileName={fileName}
          mode={fileType}
        />
      )
    }
    if (
      fileType === 'pdf' ||
      fileType === 'word' ||
      fileType === 'ppt' ||
      needConvert
    ) {
      return (
        <PdfRenderer
          key={streamUrl}
          streamUrl={streamUrl}
          fileName={fileName}
          needConvert={Boolean(needConvert)}
        />
      )
    }
    if (fileType === 'excel') {
      return <ExcelRenderer key={streamUrl} streamUrl={streamUrl} />
    }
    if (fileType === 'markdown') {
      return <MarkdownRenderer key={streamUrl} streamUrl={streamUrl} />
    }
    if (fileType === 'code' || fileType === 'text') {
      return (
        <CodeRenderer
          key={streamUrl}
          streamUrl={streamUrl}
          extension={extension}
        />
      )
    }
    if (fileType === 'archive') {
      return (
        <ArchiveRenderer
          key={activeFileId}
          fileId={activeFileId}
          onOpenInnerFile={handleOpenInnerArchiveFile}
        />
      )
    }

    return (
      <div className='text-muted-foreground flex h-full w-full flex-col items-center justify-center gap-4 p-6 text-center'>
        <FileWarning className='h-12 w-12' />
        <p className='text-foreground text-base font-semibold'>
          暂不支持在线预览此格式（.{extension || 'unknown'}）
        </p>
        <Button onClick={handleDownload} className='gap-2'>
          <Download className='h-4 w-4' />
          下载文件
        </Button>
      </div>
    )
  }

  return (
    <div className='bg-background/95 flex h-full w-full flex-col backdrop-blur-md'>
      <header className='border-border/60 bg-card/80 flex h-14 shrink-0 items-center justify-between gap-4 border-b px-4 backdrop-blur-md'>
        <div className='flex min-w-0 items-center gap-2.5'>
          {isInsideArchive ? (
            <Button
              variant='ghost'
              size='sm'
              className='h-8 gap-1 px-2 text-xs'
              onClick={handleBackArchive}
            >
              <ArrowLeft className='h-4 w-4' />
              返回压缩包
            </Button>
          ) : (
            onBackToFiles && (
              <Button
                variant='ghost'
                size='sm'
                className='h-8 gap-1 px-2 text-xs'
                onClick={onBackToFiles}
              >
                <ArrowLeft className='h-4 w-4' />
                返回文件
              </Button>
            )
          )}
          <FileIcon
            type={displayExt || 'other'}
            size={20}
            className='shrink-0'
          />
          <span
            className='text-foreground truncate text-sm font-medium'
            title={displayName}
          >
            {displayName}
          </span>
          {displayExt && (
            <span className='bg-muted text-muted-foreground rounded px-1.5 py-0.5 font-mono text-xs uppercase'>
              {displayExt}
            </span>
          )}
          {displaySize != null && (
            <span className='text-muted-foreground hidden text-xs sm:inline'>
              {formatFileSize(displaySize)}
            </span>
          )}
        </div>

        <div className='flex shrink-0 items-center gap-2'>
          {!isInsideArchive && counterLabel && (
            <span className='text-muted-foreground mr-1 text-xs tabular-nums'>
              {counterLabel}
            </span>
          )}
          {onOpenInNewTab && !isInsideArchive && (
            <Button
              variant='outline'
              size='sm'
              className='h-8 gap-1.5 text-xs'
              onClick={onOpenInNewTab}
              title='在新标签页打开'
            >
              <ExternalLink className='h-3.5 w-3.5' />
              <span className='hidden sm:inline'>新标签页</span>
            </Button>
          )}
          {activeMeta?.streamUrl && (
            <Button
              variant='outline'
              size='sm'
              className='h-8 gap-1.5 text-xs'
              onClick={handleDownload}
            >
              <Download className='h-3.5 w-3.5' />
              <span className='hidden sm:inline'>下载</span>
            </Button>
          )}
          {onClose && (
            <Button
              variant='secondary'
              size='icon'
              className='size-8 rounded-lg text-muted-foreground hover:text-foreground'
              onClick={onClose}
              title='关闭预览 (Esc)'
              aria-label='关闭预览'
            >
              <X className='size-4' />
            </Button>
          )}
        </div>
      </header>

      <main className='relative min-h-0 flex-1 overflow-hidden'>
        <Suspense fallback={<RendererFallback />}>{renderContent()}</Suspense>

        {!isInsideArchive && canPrev && onPrev && (
          <Button
            variant='secondary'
            size='icon'
            onClick={onPrev}
            title='上一个文件 (←)'
            className='bg-card/80 border-border/60 hover:bg-card absolute top-1/2 left-4 z-20 h-11 w-11 -translate-y-1/2 rounded-full border shadow-lg backdrop-blur-md'
          >
            <ChevronLeft className='h-5 w-5' />
          </Button>
        )}

        {!isInsideArchive && canNext && onNext && (
          <Button
            variant='secondary'
            size='icon'
            onClick={onNext}
            title='下一个文件 (→)'
            className='bg-card/80 border-border/60 hover:bg-card absolute top-1/2 right-4 z-20 h-11 w-11 -translate-y-1/2 rounded-full border shadow-lg backdrop-blur-md'
          >
            <ChevronRight className='h-5 w-5' />
          </Button>
        )}
      </main>
    </div>
  )
}
