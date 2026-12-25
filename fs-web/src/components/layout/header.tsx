import { useEffect, useState } from 'react'
import { cn } from '@/lib/utils'
import { Separator } from '@/components/ui/separator'
import { SidebarTrigger } from '@/components/ui/sidebar'
import { Search } from '@/components/search'

type HeaderProps = React.HTMLAttributes<HTMLElement> & {
  fixed?: boolean
  ref?: React.Ref<HTMLElement>
}

export function Header({ className, fixed, children, ...props }: HeaderProps) {
  const [offset, setOffset] = useState(0)

  useEffect(() => {
    const onScroll = () => {
      setOffset(document.body.scrollTop || document.documentElement.scrollTop)
    }

    document.addEventListener('scroll', onScroll, { passive: true })
    return () => document.removeEventListener('scroll', onScroll)
  }, [])

  return (
    <header
      className={cn(
        'z-40 h-14 border-b border-border/50 bg-background/85 backdrop-blur-md transition-colors',
        fixed && 'header-fixed peer/header sticky top-0 w-[inherit]',
        offset > 8 && fixed && 'border-border/80 bg-[var(--surface-floating)]',
        className
      )}
      {...props}
    >
      <div className='relative flex h-full w-full items-center gap-3 px-5'>
        <div className='flex min-w-0 flex-1 items-center gap-3'>
          <div className='flex shrink-0 items-center gap-2'>
            <SidebarTrigger className='-ml-1' />
            <Separator orientation='vertical' className='h-4' />
          </div>
          <Search />
          <div className='min-w-0 flex-1'>{children}</div>
        </div>
      </div>
    </header>
  )
}
