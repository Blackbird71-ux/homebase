import { isEntityLocked } from './secure-unlock'
import { redactPinHash } from './pin-redact'

type ContactRow = {
  id: string
  pinHash: string | null
  phone: string | null
  email: string | null
  address: string | null
  notes: string | null
}

/**
 * A contact as it may be sent to this user's browser: PIN hash redacted, and —
 * for a PIN-protected contact this request hasn't unlocked — phone, email,
 * address and notes withheld. Name, category and birthday stay visible (the
 * birthday is shown on the family calendar anyway).
 *
 * Server-only: reads the request's unlock cookie.
 */
export async function contactForClient<T extends ContactRow>(contact: T, userId: string): Promise<T> {
  const safe = redactPinHash(contact)
  if (!(await isEntityLocked('contact', contact.id, userId, contact.pinHash))) return safe
  return { ...safe, phone: null, email: null, address: null, notes: null }
}
