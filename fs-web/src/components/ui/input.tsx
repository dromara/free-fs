import * as React from 'react'
import { cn } from '@/lib/utils'

function Input({ className, type, ...props }: React.ComponentProps<'input'>) {
  return (
    <input
      type={type}
      data-slot='input'
      className={cn(
        'flex h-8.5 w-full min-w-0 rounded-[var(--field-radius)] border border-border bg-[var(--surface-control)] px-3 py-1 text-sm transition-[border-color,box-shadow,background-color] duration-[var(--transition-duration)] ease-out outline-none selection:bg-primary selection:text-primary-foreground file:inline-flex file:h-6 file:border-0 file:bg-transparent file:text-sm file:font-medium file:text-foreground placeholder:text-muted-foreground disabled:pointer-events-none disabled:cursor-not-allowed disabled:opacity-40',
        'hover:border-[var(--stroke-strong)] focus-visible:border-ring focus-visible:ring-[3px] focus-visible:ring-ring/12',
        'aria-invalid:border-destructive aria-invalid:ring-[3px] aria-invalid:ring-destructive/15',
        className
      )}
      {...props}
    />
  )
}

export { Input }
