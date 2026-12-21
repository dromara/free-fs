import { useTranslation } from 'react-i18next'
import {
  Copy,
  Download,
  Heart,
  Inbox,
  Info,
  Move,
  Pencil,
  Share2,
  Trash,
} from 'kubai-icons-react/duotone'
import { Button } from '@/components/ui/button'
import { BulkSelectionBar } from '@/components/bulk-selection-bar'
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from '@/components/ui/tooltip'
import { RequirePermission } from '@/components/require-permission'

interface FileBulkSelectionBarProps {
  selectedCount: number
  hasUnfavorited: boolean
  onDownload: () => void
  onCopy: () => void
  onRename: () => void
  onDetail: () => void
  onShare: () => void
  onCollect?: () => void
  onFavorite: () => void
  onMove: () => void
  onDelete: () => void
  onClear: () => void
}

export function FileBulkSelectionBar({
  selectedCount,
  hasUnfavorited,
  onDownload,
  onCopy,
  onRename,
  onDetail,
  onShare,
  onCollect,
  onFavorite,
  onMove,
  onDelete,
  onClear,
}: FileBulkSelectionBarProps) {
  const { t } = useTranslation('files')
  return (
    <BulkSelectionBar
      selectedCount={selectedCount}
      onClear={onClear}
      ariaLabel={t('bulk.ariaBar')}
    >
      <RequirePermission code='file:read'>
        <Tooltip>
          <TooltipTrigger asChild>
            <Button
              type='button'
              variant='ghost'
              size='icon'
              className='size-8 shrink-0 rounded-full hover:bg-accent'
              onClick={onDownload}
              aria-label={t('bulk.ariaDownload')}
            >
              <Download size={17} variant='soft' trigger='parent' className='text-foreground' />
            </Button>
          </TooltipTrigger>
          <TooltipContent>
            <p>{t('rowMenu.download')}</p>
          </TooltipContent>
        </Tooltip>
      </RequirePermission>

      <RequirePermission code='file:write'>
        <Tooltip>
          <TooltipTrigger asChild>
            <Button
              type='button'
              variant='ghost'
              size='icon'
              className='size-8 shrink-0 rounded-full hover:bg-accent'
              onClick={onCopy}
              aria-label={t('bulk.ariaCopy')}
            >
              <Copy size={17} variant='soft' trigger='parent' className='text-foreground' />
            </Button>
          </TooltipTrigger>
          <TooltipContent>
            <p>{t('rowMenu.copy')}</p>
          </TooltipContent>
        </Tooltip>
      </RequirePermission>

      {selectedCount === 1 ? (
        <>
          <RequirePermission code='file:read'>
            <Tooltip>
              <TooltipTrigger asChild>
                <Button
                  type='button'
                  variant='ghost'
                  size='icon'
                  className='size-8 shrink-0 rounded-full hover:bg-accent'
                  onClick={onDetail}
                  aria-label={t('rowMenu.detail')}
                >
                  <Info size={17} variant='soft' trigger='parent' className='text-foreground' />
                </Button>
              </TooltipTrigger>
              <TooltipContent>
                <p>{t('rowMenu.detail')}</p>
              </TooltipContent>
            </Tooltip>
          </RequirePermission>
          <RequirePermission code='file:write'>
            <Tooltip>
              <TooltipTrigger asChild>
                <Button
                  type='button'
                  variant='ghost'
                  size='icon'
                  className='size-8 shrink-0 rounded-full hover:bg-accent'
                  onClick={onRename}
                  aria-label={t('bulk.ariaRename')}
                >
                  <Pencil size={17} variant='soft' trigger='parent' className='text-foreground' />
                </Button>
              </TooltipTrigger>
              <TooltipContent>
                <p>{t('rowMenu.rename')}</p>
              </TooltipContent>
            </Tooltip>
          </RequirePermission>
        </>
      ) : null}

      <RequirePermission code='file:share'>
        <Tooltip>
          <TooltipTrigger asChild>
            <Button
              type='button'
              variant='ghost'
              size='icon'
              className='size-8 shrink-0 rounded-full hover:bg-accent'
              onClick={onShare}
              aria-label={t('bulk.ariaShare')}
            >
              <Share2 size={17} variant='soft' trigger='parent' className='text-foreground' />
            </Button>
          </TooltipTrigger>
          <TooltipContent>
            <p>{t('rowMenu.share')}</p>
          </TooltipContent>
        </Tooltip>
      </RequirePermission>

      {onCollect ? (
        <RequirePermission code='file:share'>
          <RequirePermission code='file:write'>
            <Tooltip>
              <TooltipTrigger asChild>
                <Button
                  type='button'
                  variant='ghost'
                  size='icon'
                  className='size-8 shrink-0 rounded-full hover:bg-accent'
                  onClick={onCollect}
                  aria-label={t('rowMenu.collect')}
                >
                  <Inbox size={17} variant='soft' trigger='parent' className='text-foreground' />
                </Button>
              </TooltipTrigger>
              <TooltipContent>
                <p>{t('rowMenu.collect')}</p>
              </TooltipContent>
            </Tooltip>
          </RequirePermission>
        </RequirePermission>
      ) : null}

      <RequirePermission code='file:write'>
        <Tooltip>
          <TooltipTrigger asChild>
            <Button
              type='button'
              variant='ghost'
              size='icon'
              className='size-8 shrink-0 rounded-full hover:bg-accent'
              onClick={onFavorite}
              aria-label={t('bulk.ariaFavorite')}
            >
              <Heart
                size={17}
                variant={hasUnfavorited ? 'soft' : 'color'}
                trigger='parent'
                className={hasUnfavorited ? 'text-foreground' : 'text-rose-500'}
              />
            </Button>
          </TooltipTrigger>
          <TooltipContent>
            <p>{t('rowMenu.favorite')}</p>
          </TooltipContent>
        </Tooltip>
      </RequirePermission>

      <RequirePermission code='file:write'>
        <Tooltip>
          <TooltipTrigger asChild>
            <Button
              type='button'
              variant='ghost'
              size='icon'
              className='size-8 shrink-0 rounded-full hover:bg-accent'
              onClick={onMove}
              aria-label={t('bulk.ariaMove')}
            >
              <Move size={17} variant='soft' trigger='parent' className='text-foreground' />
            </Button>
          </TooltipTrigger>
          <TooltipContent>
            <p>{t('rowMenu.move')}</p>
          </TooltipContent>
        </Tooltip>
      </RequirePermission>

      <RequirePermission code='file:write'>
        <Tooltip>
          <TooltipTrigger asChild>
            <Button
              type='button'
              variant='ghost'
              size='icon'
              className='size-8 shrink-0 rounded-full text-destructive hover:bg-destructive/10 hover:text-destructive'
              onClick={onDelete}
              aria-label={t('bulk.ariaTrash')}
            >
              <Trash size={17} variant='soft' trigger='parent' />
            </Button>
          </TooltipTrigger>
          <TooltipContent>
            <p>{t('rowMenu.trash')}</p>
          </TooltipContent>
        </Tooltip>
      </RequirePermission>
    </BulkSelectionBar>
  )
}
