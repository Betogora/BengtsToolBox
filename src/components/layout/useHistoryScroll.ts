import { useEffect, useLayoutEffect, useRef } from 'react'
import { useLocation, useNavigationType } from 'react-router-dom'

const STORAGE_KEY = 'bengtstoolbox.scrollPositions'
const KEPT_ENTRIES = 50
/** Frames in a row the offset has to hold before the view counts as restored. */
const HELD_FRAMES = 10
const GIVE_UP_MS = 3000
const USER_SCROLL_EVENTS = ['wheel', 'touchstart', 'keydown', 'pointerdown'] as const

const readPositions = () => {
  try {
    const stored: unknown = JSON.parse(sessionStorage.getItem(STORAGE_KEY) ?? '[]')
    return new Map(Array.isArray(stored) ? (stored as [string, number][]) : [])
  } catch {
    return new Map<string, number>()
  }
}

/**
 * Scrolls back to `top` while the page behind a history entry renders, also content that loads late: every frame sets
 * the offset until it held for a few frames, the time runs out or the user scrolls. Returns the cancel.
 */
function restoreScroll(top: number) {
  const start = performance.now()
  let held = 0
  let frame = 0
  const stop = () => {
    cancelAnimationFrame(frame)
    for (const type of USER_SCROLL_EVENTS) window.removeEventListener(type, stop, { capture: true })
  }
  const step = () => {
    window.scrollTo({ top, behavior: 'instant' })
    held = Math.abs(window.scrollY - top) < 1 ? held + 1 : 0
    if (held >= HELD_FRAMES || performance.now() - start > GIVE_UP_MS) stop()
    else frame = requestAnimationFrame(step)
  }
  for (const type of USER_SCROLL_EVENTS) window.addEventListener(type, stop, { capture: true, passive: true })
  frame = requestAnimationFrame(step)
  return stop
}

/**
 * Back and Forward return to where a page was left, also after its lazy content arrives; a new page starts at the top.
 * The browser's own restoration would run before React renders the page and stop at its empty height.
 */
export function useHistoryScroll() {
  const location = useLocation()
  const navigationType = useNavigationType()
  const positions = useRef<Map<string, number>>(null)
  const current = useRef<{ key: string; pathname: string }>(null)

  useEffect(() => {
    history.scrollRestoration = 'manual'
    const save = () => {
      if (current.current) positions.current?.set(current.current.key, window.scrollY)
    }
    // The offsets survive a reload, which restores the reloaded entry like Back.
    const persist = () => {
      const entries = [...(positions.current ?? [])].slice(-KEPT_ENTRIES)
      sessionStorage.setItem(STORAGE_KEY, JSON.stringify(entries))
    }
    window.addEventListener('scroll', save, { passive: true })
    window.addEventListener('pagehide', persist)
    return () => {
      window.removeEventListener('scroll', save)
      window.removeEventListener('pagehide', persist)
      history.scrollRestoration = 'auto'
    }
  }, [])

  useLayoutEffect(() => {
    positions.current ??= readPositions()
    const previous = current.current
    current.current = { key: location.key, pathname: location.pathname }
    if (previous?.key === location.key) return
    if (navigationType === 'POP') {
      const top = positions.current?.get(location.key)
      if (top !== undefined) return restoreScroll(top)
    } else if (location.pathname !== previous?.pathname) {
      window.scrollTo({ top: 0, behavior: 'instant' })
    }
  }, [location.key, location.pathname, navigationType])
}
