import { useEffect, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { cn } from '@/lib/utils'
import { AnimatedThemeToggler } from '@/components/ui/animated-theme-toggler'
import { Separator } from '@/components/ui/separator'
import { SidebarTrigger } from '@/components/ui/sidebar'
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from '@/components/ui/tooltip'
import { useTheme } from '@/components/theme-provider'
import { Search } from '@/components/search'

type HeaderProps = React.HTMLAttributes<HTMLElement> & {
  fixed?: boolean
  ref?: React.Ref<HTMLElement>
}

export function Header({ className, fixed, children, ...props }: HeaderProps) {
  const { t } = useTranslation('layout')
  const [offset, setOffset] = useState(0)
  const { theme } = useTheme()

  // 判断当前是否是暗色主题
  const isDark =
    theme === 'dark' ||
    (theme === 'system' &&
      window.matchMedia('(prefers-color-scheme: dark)').matches)

  useEffect(() => {
    const onScroll = () => {
      setOffset(document.body.scrollTop || document.documentElement.scrollTop)
    }

    // Add scroll listener to the body
    document.addEventListener('scroll', onScroll, { passive: true })

    // Clean up the event listener on unmount
    return () => document.removeEventListener('scroll', onScroll)
  }, [])

  return (
    <header
      className={cn(
        'z-40 h-12 border-b border-border/70 bg-background/85 backdrop-blur-md transition-colors',
        fixed && 'header-fixed peer/header sticky top-0 w-[inherit]',
        offset > 8 && fixed && 'border-border bg-background/95',
        className
      )}
      {...props}
    >
      <div className='relative flex h-full w-full items-center gap-3 px-4'>
        <div className='flex min-w-0 flex-1 items-center gap-3'>
          <div className='flex shrink-0 items-center gap-2'>
            <SidebarTrigger className='-ml-1' />
            <Separator orientation='vertical' className='h-4' />
          </div>
          <Search />
          <div className='min-w-0 flex-1'>{children}</div>
        </div>
        <div className='flex shrink-0 items-center justify-end gap-1'>
          <TooltipProvider>
            <Tooltip>
              <TooltipTrigger asChild>
                <div>
                  <AnimatedThemeToggler className='inline-flex h-9 w-9 items-center justify-center rounded-md text-sm font-medium transition-colors hover:bg-accent hover:text-accent-foreground' />
                </div>
              </TooltipTrigger>
              <TooltipContent>
                <p>
                  {isDark ? t('header.lightMode') : t('header.darkMode')}
                </p>
              </TooltipContent>
            </Tooltip>
          </TooltipProvider>
        </div>
      </div>
    </header>
  )
}
