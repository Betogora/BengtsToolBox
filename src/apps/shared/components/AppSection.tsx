import type { LucideIcon } from 'lucide-react'
import type { ComponentProps, ReactNode } from 'react'

import { cn } from '@/lib/utils'

type AppSectionProps = Omit<ComponentProps<'section'>, 'title'> & {
  title: ReactNode
  Icon?: LucideIcon
  actions?: ReactNode
}

export function AppSection({ title, Icon, actions, className, children, ...props }: AppSectionProps) {
  return (
    <section data-slot="app-section" className={cn('grid min-w-0 content-start gap-4', className)} {...props}>
      <div className="flex min-h-9 items-center justify-between gap-3">
        <h2 className="type-section-title flex min-w-0 items-center gap-2">
          {Icon && <Icon aria-hidden="true" className="size-5 shrink-0 text-primary" />}
          {title}
        </h2>
        {actions}
      </div>
      {children}
    </section>
  )
}
