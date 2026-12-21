import { useTranslation } from 'react-i18next'
import {
  ClipboardPaste,
  CloudUpload,
  FolderOpen,
  FolderPlus,
  Search,
} from 'kubai-icons-react/duotone'
import { Loader2, RefreshCw } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { RequirePermission } from '@/components/require-permission'

interface ToolbarProps {
  searchKeyword: string
  onSearchChange: (keyword: string) => void
  onSearch: (keyword: string) => void
  onUpload: () => void
  onUploadDirectory?: () => void
  onCreateFolder: () => void
  onRefresh: () => void
  onPaste?: () => void
  clipboardItemCount?: number
  pasting?: boolean
  hideActions?: boolean
}

export function Toolbar({
  searchKeyword,
  onSearchChange,
  onSearch,
  onUpload,
  onUploadDirectory,
  onCreateFolder,
  onRefresh,
  onPaste,
  clipboardItemCount = 0,
  pasting = false,
  hideActions = false,
}: ToolbarProps) {
  const { t } = useTranslation('files')
  const handleSearchKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Enter') {
      onSearch(searchKeyword)
    }
  }

  return (
    <div className='flex flex-wrap items-center gap-2'>
      <div className='relative w-44 sm:w-52'>
        <Search
          size={14}
          variant='soft'
          className='pointer-events-none absolute top-1/2 left-2.5 -translate-y-1/2 text-muted-foreground'
        />
        <Input
          placeholder={t('toolbar.searchPlaceholder')}
          value={searchKeyword}
          onChange={(e) => onSearchChange(e.target.value)}
          onKeyDown={handleSearchKeyDown}
          className='h-8 rounded-lg border-transparent bg-muted/50 pl-8 text-[13px] shadow-none transition-colors hover:border-border/80 focus-visible:border-input focus-visible:bg-background'
        />
      </div>
      <Button
        variant='outline'
        size='icon'
        className='h-8 w-8 rounded-lg'
        onClick={onRefresh}
        title='刷新'
      >
        <RefreshCw className='size-3.5 text-muted-foreground' />
      </Button>
      {!hideActions && (
        <>
          {onPaste && clipboardItemCount > 0 && (
            <RequirePermission code='file:write'>
              <Button
                onClick={onPaste}
                variant='outline'
                size='sm'
                className='h-8 gap-1.5 rounded-lg text-[13px]'
                disabled={pasting}
              >
                {pasting ? (
                  <Loader2 className='size-3.5 animate-spin' />
                ) : (
                  <ClipboardPaste size={16} variant='soft' trigger='parent' />
                )}
                {t('toolbar.paste', { count: clipboardItemCount })}
              </Button>
            </RequirePermission>
          )}
          <RequirePermission code='file:write'>
            <Button
              onClick={onUpload}
              size='sm'
              className='h-8 gap-1.5 rounded-lg px-3.5 text-[13px] font-medium shadow-xs'
            >
              <CloudUpload size={16} variant='color' trigger='parent' />
              {t('index.uploadFile')}
            </Button>
          </RequirePermission>
          {onUploadDirectory && (
            <RequirePermission code='file:write'>
              <Button
                onClick={onUploadDirectory}
                variant='outline'
                size='sm'
                className='h-8 gap-1.5 rounded-lg text-[13px]'
              >
                <FolderOpen
                  size={16}
                  variant='soft'
                  trigger='parent'
                  className='text-foreground/75'
                />
                {t('index.uploadFolder')}
              </Button>
            </RequirePermission>
          )}
          <RequirePermission code='file:write'>
            <Button
              onClick={onCreateFolder}
              variant='outline'
              size='sm'
              className='h-8 gap-1.5 rounded-lg text-[13px]'
            >
              <FolderPlus
                size={16}
                variant='soft'
                trigger='parent'
                className='text-foreground/75'
              />
              {t('index.newFolder')}
            </Button>
          </RequirePermission>
        </>
      )}
    </div>
  )
}
