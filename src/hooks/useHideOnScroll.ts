'use client'

import { useCallback, useRef, useState } from 'react'

/**
 * Hides a header while a scroll container is scrolled down and brings it back on scroll up
 * (like Chrome/Gmail on mobile). Attach `onScroll` to the scrolling element.
 *
 * Anti-jitter: direction must persist for `threshold` px; changes are ignored briefly after a toggle
 * (the header's collapse resizes the container); upward "scrolls" at the very bottom are ignored
 * (they are the browser clamping scrollTop or rubber-banding, not the user); and content that
 * barely overflows never hides the header (hiding it could make the content stop scrolling).
 */
export function useHideOnScroll({ threshold = 24, minScrollable = 160, lockMs = 300 } = {}) {
  const [hidden, setHiddenState] = useState(false)
  const hiddenRef = useRef(false)
  const lastTop = useRef(0)
  const travel = useRef(0)
  const lockUntil = useRef(0)

  const setHidden = useCallback((next: boolean) => {
    if (hiddenRef.current === next) return
    hiddenRef.current = next
    travel.current = 0
    lockUntil.current = performance.now() + lockMs
    setHiddenState(next)
  }, [lockMs])

  const onScroll = useCallback((e: React.UIEvent<HTMLElement>) => {
    const el = e.currentTarget
    const top = el.scrollTop
    const delta = top - lastTop.current
    lastTop.current = top

    if (top <= 8) { setHidden(false); return }
    if (performance.now() < lockUntil.current) return
    const atBottom = top + el.clientHeight >= el.scrollHeight - 2
    if (atBottom && delta < 0) return

    if (delta === 0 || Math.sign(delta) !== Math.sign(travel.current)) travel.current = 0
    travel.current += delta

    if (travel.current > threshold && el.scrollHeight - el.clientHeight > minScrollable) setHidden(true)
    else if (travel.current < -threshold) setHidden(false)
  }, [threshold, minScrollable, setHidden])

  const show = useCallback(() => setHidden(false), [setHidden])

  return { hidden, onScroll, show }
}
