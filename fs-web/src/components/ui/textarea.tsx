import * as React from 'react'
import { cn } from '@/lib/utils'

function Textarea({ className, ...props }: React.ComponentProps<'textarea'>) {
  return (
    <textarea
      data-slot='textarea'
      className={cn(
        'flex field-sizing-content min-h-16 w-full rounded-[var(--field-radius)] border border-input bg-[var(--surface-control)] px-3 py-2 text-base shadow-[var(--shadow-field)] backdrop-blur-sm transition-[border-color,box-shadow,background-color] duration-[var(--transition-duration)] outline-none placeholder:text-muted-foreground focus-visible:border-ring focus-visible:bg-[var(--surface-glass-hover)] focus-visible:ring-[3px] focus-visible:ring-ring/15 disabled:cursor-not-allowed disabled:opacity-40 aria-invalid:border-destructive aria-invalid:ring-[3px] aria-invalid:ring-destructive/15 md:text-sm',
        className
      )}
      {...props}
    />
  )
}

export { Textarea }
