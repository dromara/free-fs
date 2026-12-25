import * as React from 'react'
import { Slot } from '@radix-ui/react-slot'
import { cva, type VariantProps } from 'class-variance-authority'
import { cn } from '@/lib/utils'

const buttonVariants = cva(
  'inline-flex items-center justify-center gap-1.5 whitespace-nowrap rounded-[var(--radius)] text-sm font-medium transition-[background-color,border-color,color,box-shadow,transform] duration-[var(--transition-duration)] ease-out active:scale-[var(--press-scale)] focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-ring/20 disabled:pointer-events-none disabled:cursor-not-allowed disabled:opacity-40 [&_svg]:pointer-events-none [&_svg]:size-4 [&_svg]:shrink-0',
  {
    variants: {
      variant: {
        default:
          'bg-[image:var(--primary-sheen)] text-primary-foreground shadow-[var(--primary-shadow)] hover:bg-[image:var(--primary-sheen-hover)]',
        destructive:
          'bg-destructive text-destructive-foreground shadow-[var(--primary-shadow)] hover:bg-destructive/90',
        outline:
          'border border-border bg-[var(--surface-control)] text-foreground hover:bg-accent hover:border-[var(--stroke-strong)]',
        secondary:
          'bg-secondary text-secondary-foreground hover:bg-accent',
        ghost: 'text-foreground/85 hover:bg-accent hover:text-foreground',
        link: 'text-brand-text underline-offset-4 hover:underline',
      },
      size: {
        default: 'h-8.5 px-4',
        sm: 'h-7.5 px-3 text-compact [&_svg]:size-3.5',
        lg: 'h-9.5 px-5',
        icon: 'h-8.5 w-8.5',
      },
    },
    defaultVariants: {
      variant: 'default',
      size: 'default',
    },
  }
)

export interface ButtonProps
  extends
    React.ButtonHTMLAttributes<HTMLButtonElement>,
    VariantProps<typeof buttonVariants> {
  asChild?: boolean
}

const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(
  ({ className, variant, size, asChild = false, ...props }, ref) => {
    const Comp = asChild ? Slot : 'button'
    return (
      <Comp
        className={cn(buttonVariants({ variant, size, className }))}
        ref={ref}
        {...props}
      />
    )
  }
)
Button.displayName = 'Button'

export { Button, buttonVariants }
