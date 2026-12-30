import * as React from 'react';
import { cva, type VariantProps } from 'class-variance-authority';
import { cn } from '@/lib/utils';

const badgeVariants = cva(
  'inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-semibold transition-colors',
  {
    variants: {
      variant: {
        default: 'border-transparent bg-[#1a1a2e] text-white',
        accent: 'border-transparent bg-[#e94560] text-white',
        success: 'border-transparent bg-[#0f9b58] text-white',
        warning: 'border-transparent bg-[#f5a623] text-[#1a1a2e]',
        secondary: 'border-transparent bg-gray-100 text-gray-700',
        outline: 'border-gray-300 text-[#1a1a2e]',
        destructive: 'border-transparent bg-red-600 text-white',
      },
    },
    defaultVariants: { variant: 'default' },
  },
);

export interface BadgeProps
  extends React.HTMLAttributes<HTMLSpanElement>,
    VariantProps<typeof badgeVariants> {}

function Badge({ className, variant, ...props }: BadgeProps) {
  return <span className={cn(badgeVariants({ variant }), className)} {...props} />;
}

export { Badge, badgeVariants };
