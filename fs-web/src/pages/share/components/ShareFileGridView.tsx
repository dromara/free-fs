import type { FileItem } from '@/types/file'
import { Download, Eye, MoreVertical } from 'lucide-react'
import { useTranslation } from 'react-i18next'
import { cn } from '@/lib/utils'
import { formatDate, formatFileSize } from '@/utils/format'
import { Button } from '@/components/ui/button'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'
import { FileIcon } from '@/components/file-icon'

interface ShareFileGridViewProps {
  fileList: FileItem[]
  scope?: string
  onFileClick: (file: FileItem) => void
  onPreview: (file: FileItem) => void
  onDownload: (file: FileItem) => void
}

export function ShareFileGridView({
  fileList,
  scope,
  onFileClick,
  onPreview,
  onDownload,
}: ShareFileGridViewProps) {
  const { t } = useTranslation('share')
  const hasPreviewPermission = () => scope?.includes('preview') ?? true
  const hasDownloadPermission = () => scope?.includes('download') ?? true

  const handleDoubleClick = (file: FileItem) => {
    if (file.isDir) {
      onFileClick(file)
    } else if (hasPreviewPermission()) {
      onPreview(file)
    }
  }

  return (
    <div className='grid grid-cols-[repeat(auto-fill,minmax(164px,1fr))] items-stretch gap-3'>
      {fileList.map((file) => (
        <div
          key={file.id}
          className={cn(
            'group relative flex cursor-pointer flex-col rounded-xl p-2 transition-colors duration-150 select-none',
            'hover:bg-muted/50'
          )}
          onDoubleClick={() => handleDoubleClick(file)}
        >
          {/* 卡片右上角竖三点菜单 */}
          {((!file.isDir && hasPreviewPermission()) ||
            hasDownloadPermission()) && (
            <div className='absolute top-2 right-2 z-10 opacity-0 transition-opacity group-hover:opacity-100'>
              <DropdownMenu modal={false}>
                <DropdownMenuTrigger
                  asChild
                  onClick={(e) => e.stopPropagation()}
                >
                  <Button
                    variant='ghost'
                    size='icon'
                    className='size-7 bg-background/95 shadow-sm backdrop-blur-sm transition-colors hover:bg-background'
                    onClick={(e) => e.stopPropagation()}
                  >
                    <MoreVertical className='size-4' />
                  </Button>
                </DropdownMenuTrigger>
                <DropdownMenuContent align='end'>
                  {!file.isDir && hasPreviewPermission() && (
                    <DropdownMenuItem
                      onClick={(e) => {
                        e.stopPropagation()
                        onPreview(file)
                      }}
                    >
                      <Eye className='size-4' />
                      {t('fileList.preview')}
                    </DropdownMenuItem>
                  )}
                  {hasDownloadPermission() && (
                    <DropdownMenuItem
                      onClick={(e) => {
                        e.stopPropagation()
                        onDownload(file)
                      }}
                    >
                      <Download className='size-4' />
                      {t('fileList.download')}
                    </DropdownMenuItem>
                  )}
                </DropdownMenuContent>
              </DropdownMenu>
            </div>
          )}

          {/* 无底框居中舞台（与主文件页完全一致） */}
          <div className='mb-1.5 flex h-24 w-full items-center justify-center'>
            <FileIcon
              type={file.isDir ? 'dir' : file.suffix || ''}
              size={file.isDir ? 68 : 58}
            />
          </div>

          <div className='flex items-center justify-center px-1'>
            <span
              className='max-w-full truncate text-center text-compact font-medium text-foreground'
              title={file.displayName}
            >
              {file.displayName}
            </span>
          </div>
          <div className='mt-0.5 truncate px-1 text-center text-[11px] tabular-nums text-muted-foreground'>
            {file.isDir
              ? `${t('fileList.folderType')} · ${formatDate(file.updateTime, 'YYYY/MM/DD')}`
              : `${formatFileSize(file.size)} · ${formatDate(file.updateTime, 'YYYY/MM/DD')}`}
          </div>
        </div>
      ))}
    </div>
  )
}
