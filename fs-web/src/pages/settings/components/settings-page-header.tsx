import { cn } from '@/lib/utils'

/** 设置各页顶部一级标题（对应 md 的 #） */
export function SettingsPageTitle({
  className,
  children,
  ...props
}: React.HTMLAttributes<HTMLHeadingElement>) {
  return (
    <h2
      className={cn(
        'text-xl font-semibold tracking-[-0.015em] text-foreground',
        className
      )}
      {...props}
    >
      {children}
    </h2>
  )
}

/** 一级标题下的说明文字 */
export function SettingsPageDescription({
  className,
  children,
  ...props
}: React.HTMLAttributes<HTMLParagraphElement>) {
  return (
    <p
      className={cn(
        'mt-1 text-compact leading-relaxed text-muted-foreground',
        className
      )}
      {...props}
    >
      {children}
    </p>
  )
}
