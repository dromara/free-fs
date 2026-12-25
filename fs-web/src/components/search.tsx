import { useTranslation } from 'react-i18next'
import { Search as SearchIcon } from 'lucide-react'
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
        'group relative h-8.5 min-w-0 w-[248px] max-w-[min(100%,248px)] shrink-0 justify-start overflow-hidden rounded-[var(--field-radius)] border border-border/75 bg-card px-3 text-compact font-normal text-muted-foreground shadow-none transition-[background-color,border-color,color] hover:border-[var(--stroke-strong)] hover:text-foreground sm:pe-12',
        className
      )}
      onClick={() => setOpen(true)}
    >
      <SearchIcon className='size-4 shrink-0 text-muted-foreground' />
      <span className='ms-2 truncate pr-1 text-left'>
        {defaultPlaceholder}
      </span>
      <kbd className='pointer-events-none absolute end-2 top-1/2 hidden h-5 -translate-y-1/2 items-center gap-0.5 rounded-md border border-border/80 bg-background px-1.5 font-mono text-xs font-medium leading-none text-muted-foreground select-none sm:flex'>
        <span className='text-xs'>⌘</span>K
      </kbd>
    </Button>
  )
}
