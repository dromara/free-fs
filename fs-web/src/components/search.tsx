import { useTranslation } from 'react-i18next'
import { Search as KubaiSearch } from 'kubai-icons-react/duotone'
import { cn } from '@/lib/utils'
import { useSearch } from '@/context/search-provider'
import { Button } from '@/components/ui/button'

type SearchProps = {
  className?: string
  type?: React.HTMLInputTypeAttribute
  placeholder?: string
}

export function Search({
  className = '',
  placeholder,
}: SearchProps) {
  const { t } = useTranslation('common')
  const defaultPlaceholder = placeholder ?? t('searchShortcut')
  const { setOpen } = useSearch()
  return (
    <Button
      type='button'
      variant='ghost'
      className={cn(
        'group relative h-8 min-w-0 w-[260px] max-w-[min(100%,260px)] shrink-0 justify-start overflow-hidden rounded-full border border-border/80 bg-muted/60 px-3 text-[13px] font-normal text-muted-foreground shadow-none transition-colors hover:border-border hover:bg-muted sm:pe-12',
        className
      )}
      onClick={() => setOpen(true)}
    >
      <KubaiSearch
        size={15}
        variant='soft'
        trigger='parent'
        className='shrink-0 text-muted-foreground'
      />
      <span className='ms-2 truncate pr-1 text-left'>
        {defaultPlaceholder}
      </span>
      <kbd className='pointer-events-none absolute end-2 top-1/2 hidden h-5 -translate-y-1/2 items-center gap-0.5 rounded-md border border-border/80 bg-background/90 px-1.5 font-mono text-[10px] font-medium leading-none text-muted-foreground select-none sm:flex'>
        <span className='text-[11px]'>⌘</span>K
      </kbd>
    </Button>
  )
}
