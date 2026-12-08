import type { LucideIcon } from 'lucide-react'
import { createPortal } from 'react-dom'

import { useShellHeaderSlots } from '@/components/layout/shellHeaderSlots'
import { Button } from '@/components/ui/button'
import { Tooltip } from '@/components/ui/tooltip'

/** Shows only below md; the page keeps its own button for wider screens. */
export function ShellLeadAction({
  Icon,
  label,
  onClick,
}: {
  Icon: LucideIcon
  label: string
  onClick: () => void
}) {
  const slot = useShellHeaderSlots()?.lead
  if (!slot) return null

  return createPortal(
    <Tooltip title={label} side="bottom">
      <Button size="icon" className="app-shell-lead-action" aria-label={label} onClick={onClick}>
        <Icon aria-hidden="true" />
      </Button>
    </Tooltip>,
    slot,
  )
}
