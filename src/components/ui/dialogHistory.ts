/**
 * History entries of open dialogs, so Back (also Android's back gesture) closes the topmost dialog before it leaves the
 * page. A dialog's entry repeats URL and state of the entry below it, so React Router sees no navigation, and adds the
 * dialog's depth.
 */
const DEPTH_KEY = 'btbDialogDepth'

export interface DialogHistoryTarget {
  history: Pick<History, 'state' | 'pushState' | 'go'>
  addEventListener: (type: 'popstate', listener: (event: PopStateEvent) => void) => void
}

const depthOf = (state: unknown) => {
  const depth = state && typeof state === 'object' ? (state as Record<string, unknown>)[DEPTH_KEY] : undefined
  return typeof depth === 'number' ? depth : 0
}

export function createDialogHistory(target: DialogHistoryTarget) {
  /** Close callbacks of the dialogs with an entry, bottom first; `entries[i]` has depth i + 1. */
  const entries: (() => void)[] = []
  /** Popstates of steps this module took itself. */
  let ownSteps = 0

  target.addEventListener('popstate', (event) => {
    if (ownSteps) {
      ownSteps -= 1
      return
    }
    // Back reached a lower entry: every dialog above it closes, topmost first.
    entries.splice(depthOf(event.state)).reverse().forEach((close) => close())
  })

  return {
    /** Gives an opened dialog an entry that Back closes it with; returns what to call once it has closed itself. */
    open(close: () => void) {
      entries.push(close)
      const state = target.history.state && typeof target.history.state === 'object' ? target.history.state : {}
      target.history.pushState({ ...state, [DEPTH_KEY]: entries.length }, '')
      return () => {
        const index = entries.indexOf(close)
        if (index < 0) return
        const removed = entries.length - index
        entries.splice(index)
        // A navigation from inside the dialog left its entry behind; going back would undo that navigation.
        if (depthOf(target.history.state) !== index + removed) return
        ownSteps += 1
        target.history.go(-removed)
      }
    },
  }
}

export const dialogHistory = typeof window === 'undefined' ? null : createDialogHistory(window)
