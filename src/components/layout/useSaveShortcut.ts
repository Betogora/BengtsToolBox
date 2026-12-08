import { useEffect } from 'react'

/**
 * Ctrl/⌘+S submits the editor in front instead of saving the web page: the form of the topmost open dialog, else the
 * form holding the focus. Without such a form nothing happens.
 */
export function useSaveShortcut() {
  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key.toLowerCase() !== 's' || !(event.ctrlKey || event.metaKey) || event.shiftKey || event.altKey) return
      event.preventDefault()
      if (event.repeat) return
      const dialogs = document.querySelectorAll('[role="dialog"][data-state="open"], [role="alertdialog"][data-state="open"]')
      const scope = dialogs[dialogs.length - 1]
      const form = scope
        ? scope.querySelector('form')
        : event.target instanceof Element ? event.target.closest('form') : null
      form?.requestSubmit()
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [])
}
