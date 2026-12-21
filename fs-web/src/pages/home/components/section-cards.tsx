import type { TFunction } from 'i18next'
import type { KubaiIconComponent } from 'kubai-icons-react'
import {
  FileArchive,
  FileText,
  Film,
  Image,
  Music,
} from 'kubai-icons-react/duotone'
import { ChevronRight } from 'lucide-react'
import { Link } from 'react-router-dom'
import { cn } from '@/lib/utils'

export type CategoryShortcut = {
  title: string
  href: string
  icon: KubaiIconComponent
  iconBgClass: string
  iconColorClass: string
}

export const buildCategoryShortcuts = (
  slug: string,
  t: TFunction
): CategoryShortcut[] => [
  {
    title: t('category.document'),
    href: `/w/${slug}/files?type=document`,
    icon: FileText,
    iconBgClass: 'bg-blue-500/10 dark:bg-blue-400/15',
    iconColorClass: 'text-blue-600 dark:text-blue-400',
  },
  {
    title: t('category.image'),
    href: `/w/${slug}/files?type=image`,
    icon: Image,
    iconBgClass: 'bg-rose-500/10 dark:bg-rose-400/15',
    iconColorClass: 'text-rose-600 dark:text-rose-400',
  },
  {
    title: t('category.video'),
    href: `/w/${slug}/files?type=video`,
    icon: Film,
    iconBgClass: 'bg-indigo-500/10 dark:bg-indigo-400/15',
    iconColorClass: 'text-indigo-600 dark:text-indigo-400',
  },
  {
    title: t('category.audio'),
    href: `/w/${slug}/files?type=audio`,
    icon: Music,
    iconBgClass: 'bg-amber-500/10 dark:bg-amber-400/15',
    iconColorClass: 'text-amber-600 dark:text-amber-400',
  },
  {
    title: t('category.other'),
    href: `/w/${slug}/files?type=other`,
    icon: FileArchive,
    iconBgClass: 'bg-slate-500/10 dark:bg-slate-400/15',
    iconColorClass: 'text-slate-600 dark:text-slate-300',
  },
]

export function CategoryShortcutLink({
  title,
  href,
  icon: Icon,
  iconBgClass,
  iconColorClass,
  className,
}: CategoryShortcut & { className?: string }) {
  return (
    <Link
      to={href}
      data-kubai-trigger=''
      className={cn(
        'group flex h-[66px] w-full min-w-0 items-center justify-between gap-2.5 rounded-xl border border-border bg-card px-3.5 text-foreground shadow-2xs transition-[background-color,border-color,box-shadow] duration-150',
        'hover:border-primary/25 hover:bg-accent/55 hover:shadow-xs',
        'focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:outline-none',
        className
      )}
    >
      <div className='flex min-w-0 items-center gap-3'>
        <span
          className={cn(
            'flex size-10 shrink-0 items-center justify-center rounded-[10px]',
            iconBgClass
          )}
          aria-hidden
        >
          <Icon
            size={20}
            variant='soft'
            trigger='parent'
            className={iconColorClass}
          />
        </span>
        <span className='truncate text-[13px] font-medium text-foreground'>
          {title}
        </span>
      </div>
      <ChevronRight
        className='text-muted-foreground/50 size-3.5 shrink-0 transition-transform duration-150 group-hover:translate-x-0.5 group-hover:text-primary'
        strokeWidth={1.8}
        aria-hidden
      />
    </Link>
  )
}
