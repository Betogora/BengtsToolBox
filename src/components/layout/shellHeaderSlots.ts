import type { LucideIcon } from 'lucide-react'
import { createContext, useContext } from 'react'

export type ShellMenuAction = {
  id: string
  label: string
  Icon: LucideIcon
  disabled?: boolean
  onSelect: (returnFocusTo: HTMLElement | null) => void
}

export type ShellHeaderSlots = {
  title: HTMLElement | null
  actions: HTMLElement | null
  lead: HTMLElement | null
  registerMenuAction: (action: ShellMenuAction) => () => void
}

export const ShellHeaderSlotsContext = createContext<ShellHeaderSlots | null>(null)

export const useShellHeaderSlots = () => useContext(ShellHeaderSlotsContext)
