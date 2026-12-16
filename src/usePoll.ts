import { useEffect, useRef } from 'react'

/** Runs fn now and then `ms` after each run finishes. Pauses while the tab is hidden. */
export function usePoll(fn: () => Promise<unknown>, ms: number) {
  const fnRef = useRef(fn)
  fnRef.current = fn
  useEffect(() => {
    let timer: number | undefined
    let stopped = false
    let running = false
    const tick = async () => {
      clearTimeout(timer)
      if (stopped || running || document.hidden) return
      running = true
      await fnRef.current().catch(() => {})
      running = false
      if (!stopped) timer = window.setTimeout(tick, ms)
    }
    const onVisible = () => { if (!document.hidden) tick() }
    document.addEventListener('visibilitychange', onVisible)
    tick()
    return () => {
      stopped = true
      clearTimeout(timer)
      document.removeEventListener('visibilitychange', onVisible)
    }
  }, [ms])
}
