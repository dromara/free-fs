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
        'group flex h-[68px] w-full min-w-0 items-center justify-between gap-2.5 rounded-2xl border border-border/60 bg-card px-4 text-foreground shadow-[0_0_2px_0_rgba(145,158,171,0.2),0_12px_24px_-4px_rgba(145,158,171,0.1)] transition-[background-color,border-color,box-shadow,transform] duration-150 dark:shadow-none',
        'hover:border-border hover:shadow-[0_0_2px_0_rgba(145,158,171,0.24),0_16px_32px_-4px_rgba(145,158,171,0.16)] dark:hover:bg-accent/60',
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
