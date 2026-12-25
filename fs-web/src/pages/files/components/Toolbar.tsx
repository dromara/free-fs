import {
  ChevronDown,
  ClipboardPaste,
  FolderPlus,
  FolderUp,
  Loader2,
  RefreshCw,
  Upload,
} from 'lucide-react'
import { useTranslation } from 'react-i18next'
import { cn } from '@/lib/utils'
import { Button } from '@/components/ui/button'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'
import { RequirePermission } from '@/components/require-permission'

interface ToolbarProps {
  onUpload: () => void
  onUploadDirectory?: () => void
  onCreateFolder: () => void
  onRefresh: () => void
  refreshing?: boolean
  onPaste?: () => void
  clipboardItemCount?: number
  pasting?: boolean
  hideActions?: boolean
}

export function Toolbar({
  onUpload,
  onUploadDirectory,
  onCreateFolder,
  onRefresh,
  refreshing = false,
  onPaste,
  clipboardItemCount = 0,
  pasting = false,
  hideActions = false,
}: ToolbarProps) {
  const { t } = useTranslation('files')
  const { t: tc } = useTranslation('common')

  return (
    <div className='flex flex-wrap items-center gap-2'>
      <Button
        variant='outline'
        size='sm'
        className='h-8 gap-1.5 text-compact'
        onClick={onRefresh}
        disabled={refreshing}
      >
        <RefreshCw className={cn('size-3.5', refreshing && 'animate-spin')} />
        <span>{tc('refresh')}</span>
      </Button>
      {!hideActions && (
        <>
          {onPaste && clipboardItemCount > 0 && (
            <RequirePermission code='file:write'>
              <Button
                onClick={onPaste}
                variant='outline'
                size='sm'
                className='h-8 gap-1.5 text-compact'
                disabled={pasting}
              >
                {pasting ? (
                  <Loader2 className='size-3.5 animate-spin text-muted-foreground' />
                ) : (
                  <ClipboardPaste className='size-3.5 text-muted-foreground' />
                )}
                {t('toolbar.paste', { count: clipboardItemCount })}
              </Button>
            </RequirePermission>
          )}
          <RequirePermission code='file:write'>
            <Button
              onClick={onCreateFolder}
              variant='outline'
              size='sm'
              className='h-8 gap-1.5 text-compact'
            >
              <FolderPlus className='size-3.5 text-muted-foreground' />
              {t('index.newFolder')}
            </Button>
          </RequirePermission>
          <RequirePermission code='file:write'>
            {onUploadDirectory ? (
              <div className='inline-flex items-center'>
                <Button
                  onClick={onUpload}
                  size='sm'
                  className='h-8 gap-1.5 rounded-r-none pr-3 text-compact'
                >
                  <Upload className='size-3.5' />
                  {t('index.uploadFile')}
                </Button>
                <DropdownMenu>
                  <DropdownMenuTrigger asChild>
                    <Button
                      size='icon'
                      className='h-8 w-7 rounded-l-none border-l border-primary-foreground/20 px-0'
                      aria-label={t('index.uploadFolder')}
                    >
                      <ChevronDown className='size-3.5' />
                    </Button>
                  </DropdownMenuTrigger>
                  <DropdownMenuContent align='end' className='w-40'>
                    <DropdownMenuItem onClick={onUpload}>
                      <Upload className='size-4 text-muted-foreground' />
                      <span>{t('index.uploadFile')}</span>
                    </DropdownMenuItem>
                    <DropdownMenuItem onClick={onUploadDirectory}>
                      <FolderUp className='size-4 text-muted-foreground' />
                      <span>{t('index.uploadFolder')}</span>
                    </DropdownMenuItem>
                  </DropdownMenuContent>
                </DropdownMenu>
              </div>
            ) : (
              <Button
                onClick={onUpload}
                size='sm'
                className='h-8 gap-1.5 text-compact'
              >
                <Upload className='size-3.5' />
                {t('index.uploadFile')}
              </Button>
            )}
          </RequirePermission>
        </>
      )}
    </div>
  )
}
