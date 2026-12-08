import type { LucideIcon } from 'lucide-react'
import { useRef, useState, type ReactNode } from 'react'

import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'

export interface ContextMenuAction {
  label: string
  Icon: LucideIcon
  onSelect: () => void
  destructive?: boolean
}

const LONG_PRESS_MS = 500
const LONG_PRESS_SLOP_PX = 8
// Fields, links and media keep the browser's menu (paste, open in new tab, save image).
const BROWSER_MENU = 'input, textarea, select, a[href], img, video, [contenteditable="true"]'

const keepsBrowserMenu = (target: EventTarget) => target instanceof Element && target.closest(BROWSER_MENU) !== null

/**
 * Opens `actions` as a menu at the pointer on right click, long press (iOS fires no `contextmenu`) or the context menu
 * key. The visible buttons stay; the menu is a shortcut to them.
 */
export function ContextMenuArea({
  actions,
  children,
  className,
}: {
  actions: readonly ContextMenuAction[]
  children: ReactNode
  className?: string
}) {
  const [point, setPoint] = useState<{ x: number; y: number } | null>(null)
  const press = useRef<{ timer: number; x: number; y: number } | null>(null)
  const suppressClick = useRef(false)

  const cancelPress = () => {
    if (press.current) window.clearTimeout(press.current.timer)
    press.current = null
  }

  return (
    <div
      data-context-menu-area
      className={className}
      onContextMenu={(event) => {
        if (keepsBrowserMenu(event.target)) return
        event.preventDefault()
        cancelPress()
        // The context menu key reports no pointer position.
        const anchor = event.clientX || event.clientY
          ? { x: event.clientX, y: event.clientY }
          : (() => {
              const rect = (event.target as Element).getBoundingClientRect()
              return { x: rect.left + 16, y: rect.bottom }
            })()
        setPoint(anchor)
      }}
      onPointerDown={(event) => {
        suppressClick.current = false
        if (event.pointerType !== 'touch' || keepsBrowserMenu(event.target)) return
        const { clientX: x, clientY: y } = event
        cancelPress()
        press.current = {
          x,
          y,
          timer: window.setTimeout(() => {
            press.current = null
            suppressClick.current = true
            setPoint({ x, y })
          }, LONG_PRESS_MS),
        }
      }}
      onPointerMove={(event) => {
        const start = press.current
        if (start && Math.hypot(event.clientX - start.x, event.clientY - start.y) > LONG_PRESS_SLOP_PX) cancelPress()
      }}
      onPointerUp={cancelPress}
      onPointerCancel={cancelPress}
      onClickCapture={(event) => {
        // The finger lifted after a long press would also press the button under it.
        if (!suppressClick.current) return
        suppressClick.current = false
        event.preventDefault()
        event.stopPropagation()
      }}
    >
      {children}
      <DropdownMenu
        open={point !== null}
        onOpenChange={(open) => {
          if (!open) setPoint(null)
        }}
      >
        <DropdownMenuTrigger asChild>
          <span
            aria-hidden="true"
            tabIndex={-1}
            className="pointer-events-none fixed size-0"
            style={{ left: point?.x ?? 0, top: point?.y ?? 0 }}
          />
        </DropdownMenuTrigger>
        <DropdownMenuContent align="start" sideOffset={0}>
          {actions.map(({ label, Icon, onSelect, destructive }) => (
            <DropdownMenuItem key={label} variant={destructive ? 'destructive' : 'default'} onSelect={onSelect}>
              <Icon aria-hidden="true" />
              {label}
            </DropdownMenuItem>
          ))}
        </DropdownMenuContent>
      </DropdownMenu>
    </div>
  )
}
