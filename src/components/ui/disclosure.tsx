import { ChevronDown } from 'lucide-react'
import type { ComponentProps } from 'react'

import { cn } from '@/lib/utils'

export function DisclosureIndicator({ isOpen, className }: { isOpen?: boolean; className?: string }) {
  return <ChevronDown
    aria-hidden="true"
    data-slot="disclosure-indicator"
    className={cn(
      'size-4 shrink-0 text-subtle-foreground transition-transform will-change-transform',
      isOpen === undefined ? 'group-open:rotate-180' : isOpen && 'rotate-180',
      className,
    )}
  />
}

export function DisclosureSummary({ className, children, ...props }: ComponentProps<'summary'>) {
  return <summary
    {...props}
    data-slot="disclosure-summary"
    className={cn(
      'type-action flex min-h-11 cursor-pointer list-none items-center justify-between gap-3 rounded-md outline-none hover:[&>[data-slot=disclosure-indicator]]:text-foreground focus-visible:ring-2 focus-visible:ring-ring [&::-webkit-details-marker]:hidden',
      className,
    )}
  >
    <span className="min-w-0">{children}</span>
    <DisclosureIndicator />
  </summary>
}

export function DisclosureSection({ className, ...props }: ComponentProps<'section'>) {
  return <section
    {...props}
    data-slot="disclosure-section"
    className={cn('min-w-0 border-t', className)}
  />
}

export function DisclosureSectionHeader({ className, ...props }: ComponentProps<'div'>) {
  return <div
    {...props}
    data-slot="disclosure-section-header"
    className={cn('flex flex-col gap-1 py-2', className)}
  />
}

export function DisclosureSectionContent({ className, ...props }: ComponentProps<'div'>) {
  return <div
    {...props}
    data-slot="disclosure-section-content"
    className={cn('pb-5', className)}
  />
}
