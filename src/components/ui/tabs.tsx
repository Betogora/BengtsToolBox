import * as TabsPrimitive from '@radix-ui/react-tabs'
import type { LucideIcon } from 'lucide-react'
import { useLayoutEffect, useRef } from 'react'
import type * as React from 'react'

import { cn } from '@/lib/utils'

function Tabs({
  className,
  ...props
}: React.ComponentProps<typeof TabsPrimitive.Root>) {
  return (
    <TabsPrimitive.Root
      data-slot="tabs"
      className={cn('flex flex-col gap-2', className)}
      {...props}
    />
  )
}

// data-overflow-start/-end drive the edge masks in globals.css.
function useTabsOverflow() {
  const listRef = useRef<HTMLDivElement>(null)

  useLayoutEffect(() => {
    const list = listRef.current
    if (!list) return
    const fade = 48
    const measure = () => {
      list.toggleAttribute('data-overflow-start', list.scrollLeft > 1)
      list.toggleAttribute(
        'data-overflow-end',
        list.scrollLeft + list.clientWidth < list.scrollWidth - 1,
      )
    }
    const reveal = () => {
      const active = list.querySelector<HTMLElement>('[data-state="active"]')
      if (active && list.scrollWidth > list.clientWidth) {
        const start = active.offsetLeft
        const end = start + active.offsetWidth
        if (start - fade < list.scrollLeft) list.scrollLeft = Math.max(0, start - fade)
        else if (end + fade > list.scrollLeft + list.clientWidth) {
          list.scrollLeft = end + fade - list.clientWidth
        }
      }
      measure()
    }
    const resize = new ResizeObserver(reveal)
    resize.observe(list)
    const mutation = new MutationObserver(reveal)
    mutation.observe(list, { subtree: true, attributes: true, attributeFilter: ['data-state'] })
    list.addEventListener('scroll', measure, { passive: true })
    reveal()
    return () => {
      resize.disconnect()
      mutation.disconnect()
      list.removeEventListener('scroll', measure)
    }
  }, [])

  return listRef
}

function TabsList({
  className,
  ...props
}: React.ComponentProps<typeof TabsPrimitive.List>) {
  const listRef = useTabsOverflow()
  return (
    <TabsPrimitive.List
      ref={listRef}
      data-slot="tabs-list"
      className={cn('tabs-list', className)}
      {...props}
    />
  )
}

function TabsTrigger({
  className,
  children,
  Icon,
  ...props
}: React.ComponentProps<typeof TabsPrimitive.Trigger> & { Icon?: LucideIcon }) {
  const label = typeof children === 'string' ? children : undefined
  return (
    <TabsPrimitive.Trigger
      data-slot="tabs-trigger"
      data-label={Icon ? undefined : label}
      className={cn('tabs-trigger', Icon && 'tabs-trigger-with-icon', className)}
      {...props}
    >
      {Icon ? (
        <>
          <Icon aria-hidden="true" className="size-4 shrink-0" />
          <span className="tabs-trigger-label" data-label={label}>{children}</span>
        </>
      ) : (
        children
      )}
    </TabsPrimitive.Trigger>
  )
}

function TabsContent({
  className,
  ...props
}: React.ComponentProps<typeof TabsPrimitive.Content>) {
  return (
    <TabsPrimitive.Content
      data-slot="tabs-content"
      className={cn('flex-1 outline-none', className)}
      {...props}
    />
  )
}

export { Tabs, TabsContent, TabsList, TabsTrigger }
