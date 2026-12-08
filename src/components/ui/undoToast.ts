import { useEffect } from 'react'
import type { ExternalToast } from 'sonner'

/** Toast options for an action that undoes what the toast reports; Ctrl/⌘+Z triggers it while the toast shows. */
export const undoToast = (label: string, onUndo: () => void): ExternalToast => ({
  className: 'btb-toast-undo',
  action: { label, onClick: onUndo },
})

/** Ctrl/⌘+Z triggers the undo of the toast in front. Text fields keep their own undo, and an open dialog hides the toast's context. */
export function useUndoShortcut() {
  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key.toLowerCase() !== 'z' || !(event.ctrlKey || event.metaKey) || event.shiftKey || event.altKey) return
      if (event.repeat || (event.target instanceof Element && event.target.closest('input, textarea, select, [contenteditable="true"]'))) return
      if (document.querySelector('[role="dialog"][data-state="open"], [role="alertdialog"][data-state="open"]')) return
      const undo = document.querySelector<HTMLButtonElement>('.btb-toast-undo[data-front="true"] [data-action]')
      if (!undo) return
      event.preventDefault()
      undo.click()
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [])
}
