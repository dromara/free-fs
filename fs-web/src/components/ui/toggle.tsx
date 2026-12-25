import * as React from 'react'
import * as TogglePrimitive from '@radix-ui/react-toggle'
import { cva, type VariantProps } from 'class-variance-authority'
import { cn } from '@/lib/utils'

const toggleVariants = cva(
  'inline-flex items-center justify-center gap-1.5 rounded-[var(--radius)] text-sm font-medium text-muted-foreground transition-colors duration-[var(--transition-duration)] hover:bg-accent hover:text-foreground focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-ring/20 disabled:pointer-events-none disabled:opacity-40 data-[state=on]:bg-brand-soft data-[state=on]:text-brand-text [&_svg]:pointer-events-none [&_svg]:size-4 [&_svg]:shrink-0',
  {
    variants: {
      variant: {
        default: 'bg-transparent',
        outline:
          'border border-input bg-[var(--surface-control)] shadow-[var(--shadow-field)] backdrop-blur-sm hover:bg-[var(--surface-glass-hover)] hover:text-foreground',
      },
      size: {
        default: 'h-8.5 px-2.5 min-w-8.5',
        sm: 'h-7.5 px-2 min-w-7.5',
        lg: 'h-9.5 px-3 min-w-9.5',
      },
    },
    defaultVariants: {
      variant: 'default',
      size: 'default',
    },
  }
)

const Toggle = React.forwardRef<
  React.ElementRef<typeof TogglePrimitive.Root>,
  React.ComponentPropsWithoutRef<typeof TogglePrimitive.Root> &
    VariantProps<typeof toggleVariants>
>(({ className, variant, size, ...props }, ref) => (
  <TogglePrimitive.Root
    ref={ref}
    className={cn(toggleVariants({ variant, size, className }))}
    {...props}
  />
))

Toggle.displayName = TogglePrimitive.Root.displayName

export { Toggle, toggleVariants }
