/**
 * Stands in for a real PIN hash in data sent to the browser. Clients only need
 * to know whether a PIN is set (`!!pinHash`); the hash itself must never leave
 * the server — with a 4–10 digit PIN it can be brute-forced offline in seconds.
 */
export const PIN_SET = 'set'

/** Replace a row's pinHash with PIN_SET (or null) before sending it to a client. */
export function redactPinHash<T extends { pinHash: string | null }>(row: T): T {
  return { ...row, pinHash: row.pinHash ? PIN_SET : null }
}
