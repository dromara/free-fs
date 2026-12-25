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
  subtitle: string
  href: string
  icon: KubaiIconComponent
  iconBgClass: string
  iconColorClass: string
  glowClass: string
}

export const buildCategoryShortcuts = (
  slug: string,
  t: TFunction
): CategoryShortcut[] => [
  {
    title: t('category.document'),
    subtitle: 'PDF · DOC · XLS',
    href: `/w/${slug}/files?type=document`,
    icon: FileText,
    iconBgClass: 'bg-chart-1/12 ring-chart-1/15',
    iconColorClass: 'text-chart-1',
    glowClass: 'bg-chart-1/15',
  },
  {
    title: t('category.image'),
    subtitle: 'PNG · JPG · SVG',
    href: `/w/${slug}/files?type=image`,
    icon: Image,
    iconBgClass: 'bg-chart-5/12 ring-chart-5/15',
    iconColorClass: 'text-chart-5',
    glowClass: 'bg-chart-5/15',
  },
  {
    title: t('category.video'),
    subtitle: 'MP4 · MOV · MKV',
    href: `/w/${slug}/files?type=video`,
    icon: Film,
    iconBgClass: 'bg-chart-4/12 ring-chart-4/15',
    iconColorClass: 'text-chart-4',
    glowClass: 'bg-chart-4/15',
  },
  {
    title: t('category.audio'),
    subtitle: 'MP3 · FLAC · WAV',
    href: `/w/${slug}/files?type=audio`,
    icon: Music,
    iconBgClass: 'bg-chart-3/12 ring-chart-3/15',
    iconColorClass: 'text-chart-3',
    glowClass: 'bg-chart-3/15',
  },
  {
    title: t('category.other'),
    subtitle: 'ZIP · TAR · ALL',
    href: `/w/${slug}/files?type=other`,
    icon: FileArchive,
    iconBgClass: 'bg-muted ring-border/80',
    iconColorClass: 'text-muted-foreground',
    glowClass: 'bg-primary/10',
  },
]

export function CategoryShortcutLink({
  title,
  subtitle,
  href,
  icon: Icon,
  iconBgClass,
  iconColorClass,
  glowClass,
  className,
}: CategoryShortcut & { className?: string }) {
  return (
    <Link
      to={href}
      data-kubai-trigger=''
      className={cn(
        'group relative flex h-[74px] w-full min-w-0 items-center justify-between gap-2.5 overflow-hidden rounded-xl border border-border bg-card px-4 text-foreground shadow-[var(--cast-card)] transition-[transform,border-color,box-shadow,background-color] duration-200',
        'hover:-translate-y-0.5 hover:border-primary/30 hover:shadow-[var(--cast-raised)]',
        'focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:outline-none',
        className
      )}
    >
      {/* 悬停时柔和的分类色环境光 */}
      <span
        aria-hidden
        className={cn(
          'pointer-events-none absolute -top-8 -right-8 size-24 rounded-full opacity-0 blur-2xl transition-opacity duration-300 group-hover:opacity-100',
          glowClass
        )}
      />

      <div className='relative z-10 flex min-w-0 items-center gap-3'>
        <span
          className={cn(
            'flex size-10 shrink-0 items-center justify-center rounded-xl ring-1 ring-inset transition-transform duration-200 group-hover:scale-[1.04]',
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
        <div className='flex min-w-0 flex-col gap-0.5'>
          <span className='truncate text-compact font-semibold text-foreground'>
            {title}
          </span>
          <span className='truncate font-mono text-[10px] tracking-[0.04em] text-muted-foreground'>
            {subtitle}
          </span>
        </div>
      </div>

      <ChevronRight
        className='relative z-10 size-4 shrink-0 text-muted-foreground/70 transition-transform duration-200 group-hover:translate-x-0.5 group-hover:text-brand-text'
        strokeWidth={1.75}
        aria-hidden
      />
    </Link>
  )
}
