import * as React from 'react';
import { cva, type VariantProps } from 'class-variance-authority';
import { cn } from '@/utils/cn';

const badgeVariants = cva(
  'inline-flex items-center rounded-md border px-2.5 py-0.5 text-xs font-semibold transition-colors focus:outline-none focus:ring-2 focus:ring-zinc-700 focus:ring-offset-2',
  {
    variants: {
      variant: {
        default:
          'border-transparent bg-zinc-700 text-zinc-100',
        secondary:
          'border-transparent bg-zinc-800 text-zinc-100',
        destructive:
          'border-transparent bg-red-500/10 text-red-400',
        success:
          'border-transparent bg-green-500/10 text-green-400',
        warning:
          'border-transparent bg-yellow-500/10 text-yellow-400',
        info:
          'border-transparent bg-blue-500/10 text-blue-400',
        outline: 'text-zinc-100 border-zinc-700',
      },
    },
    defaultVariants: {
      variant: 'default',
    },
  }
);

export interface BadgeProps
  extends React.HTMLAttributes<HTMLDivElement>,
    VariantProps<typeof badgeVariants> {}

function Badge({ className, variant, ...props }: BadgeProps) {
  return (
    <div className={cn(badgeVariants({ variant }), className)} {...props} />
  );
}

export { Badge, badgeVariants };
