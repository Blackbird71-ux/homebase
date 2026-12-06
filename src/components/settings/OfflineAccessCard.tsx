'use client'

import { useEffect, useState, useSyncExternalStore } from 'react'
import { CloudDownload, Loader2 } from 'lucide-react'
import { toast } from 'sonner'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { useFamilyTimezone } from '@/hooks/useFamilyTimezone'
import { formatInTz } from '@/lib/timezone'

type Progress = { phase: 'pages' | 'files'; done: number; total: number }

const noopSubscribe = () => () => {}
const hasServiceWorker = () => 'serviceWorker' in navigator

/**
 * Settings → Data → Offline access. Asks the service worker (public/sw.js) to
 * save every page, its app files and the latest data for offline use now,
 * instead of waiting for the automatic 12-hourly refresh.
 */
export function OfflineAccessCard() {
  const tz = useFamilyTimezone()
  const supported = useSyncExternalStore(noopSubscribe, hasServiceWorker, () => true)
  const [lastComplete, setLastComplete] = useState<number | null>(null)
  const [running, setRunning] = useState(false)
  const [progress, setProgress] = useState<Progress | null>(null)

  useEffect(() => {
    if (!('serviceWorker' in navigator)) return
    function onMessage(e: MessageEvent) {
      const msg = e.data
      if (msg?.type === 'WARM_STATUS') {
        setLastComplete(msg.lastCompleteWarm ?? null)
        setRunning(!!msg.running)
      } else if (msg?.type === 'WARM_PROGRESS') {
        setRunning(true)
        setProgress({ phase: msg.phase, done: msg.done, total: msg.total })
      } else if (msg?.type === 'WARM_DONE') {
        setRunning(false)
        setProgress(null)
        if (msg.ok) {
          setLastComplete(Date.now())
          toast.success(`Saved for offline — ${msg.pages} pages`)
        } else {
          toast.error('Couldn’t save for offline — check you’re online and signed in')
        }
      }
    }
    navigator.serviceWorker.addEventListener('message', onMessage)
    navigator.serviceWorker.ready
      .then((reg) => reg.active?.postMessage({ type: 'WARM_STATUS' }))
      .catch(() => {})
    return () => navigator.serviceWorker.removeEventListener('message', onMessage)
  }, [])

  async function start() {
    if (!navigator.onLine) {
      toast.error('You’re offline — connect first, then save for offline')
      return
    }
    try {
      const reg = await navigator.serviceWorker.ready
      if (!reg.active) throw new Error('no active service worker')
      reg.active.postMessage({ type: 'WARM_CACHE', force: true })
      setRunning(true)
      setProgress(null)
    } catch {
      toast.error('Offline support isn’t ready yet — reload the page and try again')
    }
  }

  const status = running
    ? progress
      ? progress.phase === 'pages'
        ? `Saving pages… ${progress.done} of ${progress.total}`
        : `Saving app files… ${progress.done} of ${progress.total}`
      : 'Starting…'
    : lastComplete
      ? `Last saved ${formatInTz(new Date(lastComplete), tz, { day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' })}`
      : 'Not fully saved on this device yet'

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <CloudDownload className="h-5 w-5" />
          Offline access
        </CardTitle>
        <CardDescription>
          Save every page and the latest data on this device so HomeBase works without a connection.
          It refreshes automatically about every 12 hours — use this before a trip or after big changes.
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-3">
        {!supported ? (
          <p className="text-sm text-muted-foreground">This browser doesn’t support offline use.</p>
        ) : (
          <>
            <div className="flex flex-wrap items-center gap-3">
              <Button onClick={start} disabled={running}>
                {running ? <Loader2 className="h-4 w-4 mr-2 animate-spin" /> : <CloudDownload className="h-4 w-4 mr-2" />}
                {running ? 'Saving…' : 'Make available offline'}
              </Button>
              <span className="text-sm text-muted-foreground" aria-live="polite">{status}</span>
            </div>
            {running && progress && progress.total > 0 && (
              <div className="h-1.5 w-full rounded-full bg-muted overflow-hidden">
                <div
                  className="h-full bg-primary transition-all"
                  style={{ width: `${Math.round((progress.done / progress.total) * 100)}%` }}
                />
              </div>
            )}
            <ul className="text-xs text-muted-foreground list-disc pl-4 space-y-1">
              <li>Offline you can open every page, notes, recipes, trips, contacts and the latest lists, calendar, chores and meal plan.</li>
              <li>Changes to lists, calendar events, chores, the meal plan and the home-page sticky notes are saved and sync when you reconnect.</li>
              <li>Pages that load their figures live — documents, finance and most settings — open offline, but their data needs a connection.</li>
              <li>PIN-protected notes aren’t saved on the device.</li>
              <li>Saved separately on each device and browser.</li>
            </ul>
          </>
        )}
      </CardContent>
    </Card>
  )
}
