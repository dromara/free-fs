import { useState, useEffect, useCallback, memo } from 'react'
import { useTranslation } from 'react-i18next'
import { useTransferStore } from '@/store/transfer'
import { Upload, X, FileIcon, FolderUp } from 'lucide-react'
import { toast } from 'sonner'
import { Button } from '@/components/ui/button'
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from '@/components/ui/dialog'
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from '@/components/ui/tooltip'

interface UploadModalProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  parentId?: string
  isDirectoryMode?: boolean
}

interface FileWithPath extends File {
  webkitRelativePath: string
}

// 单个文件 item，memo 避免无关重渲染
const FileItem = memo(
  ({
    index,
    displayName,
    onRemove,
  }: {
    file: FileWithPath
    index: number
    displayName: string
    onRemove: (index: number) => void
  }) => (
    <div className='flex animate-in items-center justify-between rounded-lg bg-accent p-3 fade-in slide-in-from-top-1'>
      <div className='flex min-w-0 flex-1 items-center gap-2'>
        <FileIcon className='h-4 w-4 flex-shrink-0' />
        <Tooltip>
          <TooltipTrigger asChild>
            <span
              className='text-sm break-words whitespace-normal'
              style={{ wordBreak: 'break-all' }}
            >
              {displayName}
            </span>
          </TooltipTrigger>
          <TooltipContent>
            <p>{displayName}</p>
          </TooltipContent>
        </Tooltip>
      </div>
      <X
        className='h-4 w-4 flex-shrink-0 cursor-pointer text-muted-foreground hover:text-destructive'
        onClick={() => onRemove(index)}
      />
    </div>
  )
)

export default function UploadModal({
  open,
  onOpenChange,
  parentId,
  isDirectoryMode = false,
}: UploadModalProps) {
  const { t } = useTranslation('files')
  const [fileList, setFileList] = useState<FileWithPath[]>([])
  const [emptyDirs, setEmptyDirs] = useState<string[]>([])
  const [isDragging, setIsDragging] = useState(false)

  const { startUploadSession, createTask, createTasksWithDirectory } =
    useTransferStore()

  useEffect(() => {
    if (!open) {
      setFileList([])
      setEmptyDirs([])
    }
  }, [open])

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files || []) as FileWithPath[]
    e.target.value = ''
    if (files.length === 0) return

    if (isDirectoryMode) {
      // 目录模式：不限制数量
      setFileList((prev) => [...prev, ...files])
    } else {
      setFileList((prev) => [...prev, ...files])
    }
  }

  const handleRemoveFile = useCallback((index: number) => {
    setFileList((prev) => prev.filter((_, i) => i !== index))
  }, [])

  const handleDragOver = useCallback((e: React.DragEvent) => {
    e.preventDefault()
    setIsDragging(true)
  }, [])

  const handleDragLeave = useCallback((e: React.DragEvent) => {
    e.preventDefault()
    setIsDragging(false)
  }, [])

  const handleDrop = useCallback(async (e: React.DragEvent) => {
    e.preventDefault()
    setIsDragging(false)

    const items = Array.from(e.dataTransfer.items)
    const files: FileWithPath[] = []
    const droppedEmptyDirs: string[] = []

    const readAllEntries = (
      reader: FileSystemDirectoryReader
    ): Promise<FileSystemEntry[]> =>
      new Promise((resolve, reject) => {
        const all: FileSystemEntry[] = []
        const readBatch = () => {
          reader.readEntries((batch) => {
            if (batch.length === 0) {
              resolve(all)
              return
            }
            all.push(...batch)
            readBatch()
          }, reject)
        }
        readBatch()
      })

    // 递归读取文件夹，并行处理同级 entries，同时保留空文件夹路径
    const readEntry = async (entry: any, path = ''): Promise<void> => {
      if (entry.isFile) {
        const file = await new Promise<File>((resolve, reject) =>
          (entry as FileSystemFileEntry).file(resolve, reject)
        )
        // 直接复用原始 File 对象，避免重新构造 blob
        Object.defineProperty(file, 'webkitRelativePath', {
          value: path + file.name,
          writable: false,
          configurable: true,
        })
        files.push(file as FileWithPath)
      } else if (entry.isDirectory) {
        const dirPath = path + entry.name
        const children = await readAllEntries(
          (entry as FileSystemDirectoryEntry).createReader()
        )
        if (children.length === 0) {
          droppedEmptyDirs.push(dirPath)
          return
        }
        await Promise.all(
          children.map((childEntry) =>
            readEntry(childEntry, dirPath + '/')
          )
        )
      }
    }

    const entries = items
      .map((item) => item.webkitGetAsEntry?.())
      .filter((entry): entry is FileSystemEntry => Boolean(entry))

    if (entries.length > 0) {
      try {
        // 并行处理所有顶层拖拽项（支持单文件、多文件、文件夹、混合拖拽）
        await Promise.all(entries.map((entry) => readEntry(entry)))
      } catch {
        toast.error(t('upload.readFolderFailed'))
        return
      }
      if (files.length > 0 || droppedEmptyDirs.length > 0) {
        if (files.length > 0) {
          setFileList((prev) => [...prev, ...files])
        }
        if (droppedEmptyDirs.length > 0) {
          setEmptyDirs((prev) =>
            Array.from(new Set([...prev, ...droppedEmptyDirs]))
          )
        }
        return
      }
    }

    // fallback：使用传统方式
    const fallbackFiles = Array.from(e.dataTransfer.files) as FileWithPath[]
    if (fallbackFiles.length > 0) {
      setFileList((prev) => [...prev, ...fallbackFiles])
    }
  }, [t])

  const handleSubmit = () => {
    if (fileList.length === 0 && emptyDirs.length === 0) {
      toast.warning(
        isDirectoryMode ? t('upload.pickFolder') : t('upload.pickFile')
      )
      return
    }

    const selectedFiles = [...fileList]
    const selectedEmptyDirs = [...emptyDirs]
    const hasDirectoryStructure =
      isDirectoryMode ||
      selectedEmptyDirs.length > 0 ||
      selectedFiles.some((f) => f.webkitRelativePath?.includes('/'))
    const sessionId = startUploadSession()

    // 先关闭弹窗并让浏览器完成一帧渲染，避免大量文件的路径解析和
    // 上传任务初始化阻塞弹窗关闭动画。
    onOpenChange(false)

    requestAnimationFrame(() => {
      window.setTimeout(() => {
        void (async () => {
          try {
            if (hasDirectoryStructure) {
              await createTasksWithDirectory(
                selectedFiles,
                parentId,
                sessionId,
                selectedEmptyDirs
              )
            } else {
              // 分批初始化多文件上传，避免大量文件同时打爆 init 接口
              const INIT_BATCH_SIZE = 5
              for (let i = 0; i < selectedFiles.length; i += INIT_BATCH_SIZE) {
                const batch = selectedFiles.slice(i, i + INIT_BATCH_SIZE)
                await Promise.all(
                  batch.map((file) => createTask(file, parentId, sessionId))
                )
              }
            }

            toast.success(
              hasDirectoryStructure
                ? t('operations.uploadFolderAdded')
                : t('operations.uploadFileAdded'),
              {
                description: t('operations.uploadCheckProgress'),
              }
            )
          } catch (error) {
            console.error('添加上传任务失败:', error)
            toast.error('添加到上传列表失败', {
              description:
                error instanceof Error ? error.message : '请稍后重试',
            })
          }
        })()
      }, 0)
    })
  }

  // 获取显示的文件名（混合上传或目录模式均展示相对路径）
  const getDisplayName = (file: FileWithPath) => {
    if (file.webkitRelativePath && file.webkitRelativePath.includes('/')) {
      return file.webkitRelativePath
    }
    return file.name
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className='max-w-xl'>
        <DialogHeader>
          <DialogTitle>
            {isDirectoryMode ? t('upload.titleFolder') : t('upload.titleFile')}
          </DialogTitle>
        </DialogHeader>

        <div className='py-4'>
          <input
            type='file'
            multiple={!isDirectoryMode}
            {...(isDirectoryMode ? { webkitdirectory: '', directory: '' } : {})}
            onChange={handleFileChange}
            className='hidden'
            id='file-upload'
          />

          <label
            htmlFor='file-upload'
            className={`flex cursor-pointer flex-col items-center justify-center rounded-lg border-2 border-dashed p-10 transition-colors ${
              isDragging
                ? 'border-primary bg-primary/5'
                : 'border-border hover:border-primary hover:bg-accent'
            }`}
            onDragOver={handleDragOver}
            onDragLeave={handleDragLeave}
            onDrop={handleDrop}
          >
            {isDirectoryMode ? (
              <FolderUp className='mb-4 h-12 w-12 text-primary' />
            ) : (
              <Upload className='mb-4 h-12 w-12 text-primary' />
            )}
            <div className='text-base font-semibold text-foreground'>
              {isDirectoryMode
                ? t('upload.dropFolder')
                : t('upload.dropFile')}
            </div>
            <div className='mt-2 text-sm text-muted-foreground'>
              {isDirectoryMode
                ? t('upload.hintFolder')
                : t('upload.hintFile')}
            </div>
          </label>

          {(fileList.length > 0 || emptyDirs.length > 0) && (
            <TooltipProvider>
              <div className='mt-4 max-h-60 space-y-2 overflow-y-auto'>
                {emptyDirs.map((dir) => (
                  <div
                    key={`empty-dir-${dir}`}
                    className='flex items-center justify-between gap-2 rounded-lg border bg-card p-3 transition-colors hover:bg-accent/50'
                  >
                    <div className='flex min-w-0 flex-1 items-center gap-3'>
                      <FolderUp className='h-4 w-4 shrink-0 text-primary' />
                      <div className='min-w-0 flex-1'>
                        <p className='truncate text-sm font-medium'>{dir}</p>
                        <p className='text-xs text-muted-foreground'>空文件夹</p>
                      </div>
                    </div>
                    <Button
                      variant='ghost'
                      size='icon'
                      className='h-8 w-8 shrink-0'
                      onClick={() =>
                        setEmptyDirs((prev) => prev.filter((d) => d !== dir))
                      }
                    >
                      <X className='h-4 w-4' />
                    </Button>
                  </div>
                ))}
                {fileList.map((file, index) => (
                  <FileItem
                    key={index}
                    file={file}
                    index={index}
                    displayName={getDisplayName(file)}
                    onRemove={handleRemoveFile}
                  />
                ))}
              </div>
            </TooltipProvider>
          )}
        </div>

        <DialogFooter>
          <Button variant='outline' onClick={() => onOpenChange(false)}>
            {t('common.cancel')}
          </Button>
          <Button
            onClick={handleSubmit}
            disabled={fileList.length === 0 && emptyDirs.length === 0}
          >
            {t('upload.addToList')}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
