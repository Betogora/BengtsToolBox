import { useEffect } from 'react'

/** Keeps the screen on while `active`. The browser drops the lock when the tab hides, so it is taken again on return. */
export function useWakeLock(active = true) {
  useEffect(() => {
    if (!active || !('wakeLock' in navigator)) return
    let lock: WakeLockSentinel | null = null
    let stopped = false
    const request = () => {
      if (document.visibilityState !== 'visible' || (lock && !lock.released)) return
      // Denied without user activation, on low battery or by policy; the screen then just times out as usual.
      navigator.wakeLock.request('screen').then(
        (next) => {
          if (stopped) void next.release()
          else lock = next
        },
        () => {},
      )
    }
    request()
    document.addEventListener('visibilitychange', request)
    return () => {
      stopped = true
      document.removeEventListener('visibilitychange', request)
      void lock?.release()
    }
  }, [active])
}
