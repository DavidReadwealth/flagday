import * as React from 'react';
import { cn } from '@/lib/utils';

/** Native select styled to match the design system (shadcn-style API). */
const Select = React.forwardRef<HTMLSelectElement, React.SelectHTMLAttributes<HTMLSelectElement>>(
  ({ className, children, ...props }, ref) => (
    <select
      ref={ref}
      className={cn(
        'flex h-10 w-full rounded-md border border-gray-300 bg-white px-3 py-2 text-sm text-[#1a1a2e] shadow-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1a1a2e] disabled:cursor-not-allowed disabled:opacity-50',
        className,
      )}
      {...props}
    >
      {children}
    </select>
  ),
);
Select.displayName = 'Select';

export { Select };
