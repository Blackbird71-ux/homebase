/**
 * Offline queueing for the dashboard sticky notes (client-safe, no server imports).
 *
 * A save is replayed as PUT /api/dashboard/sticky-note — a whole-content
 * overwrite, so replay is idempotent. Queued under a FIXED per-scope id so
 * every keystroke-save made offline collapses into one entry holding the
 * latest text (IndexedDB put() overwrites on the same key).
 */
import type { StickyNoteScope } from '@/types'
import { broadcastQueueCount, getAllMutations, queueOfflineMutation, removeMutation } from './offline-queue'

/** Scope key used as `listId` so OFFLINE_QUEUE_FLUSHED can target the sticky-note cards. */
export const STICKY_NOTE_SCOPE = 'sticky-note'

const queueId = (scope: StickyNoteScope) => `stickynote_${scope}`

/** Queue a sticky-note save made while offline (replaces any earlier queued save for the scope). */
export async function queueStickyNoteSave(scope: StickyNoteScope, content: string): Promise<void> {
  await queueOfflineMutation({
    id: queueId(scope),
    listId: STICKY_NOTE_SCOPE,
    queuedAt: Date.now(),
    endpoint: '/api/dashboard/sticky-note',
    method: 'PUT',
    body: { scope, content },
  })
}

/**
 * Drop a queued save for this scope — call after a newer save reached the
 * server, so the older queued text can't replay over it.
 */
export async function clearQueuedStickyNote(scope: StickyNoteScope): Promise<void> {
  try {
    await removeMutation(queueId(scope))
    await broadcastQueueCount()
  } catch {
    // IndexedDB unavailable — nothing was queued
  }
}

/** The text of a save still waiting to sync for this scope, or null if none. */
export async function pendingStickyNote(scope: StickyNoteScope): Promise<string | null> {
  try {
    const queued = (await getAllMutations()).find((m) => m.id === queueId(scope))
    const content = queued?.body?.content
    return typeof content === 'string' ? content : null
  } catch {
    return null // IndexedDB unavailable
  }
}
