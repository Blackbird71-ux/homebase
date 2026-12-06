// src/lib/secure-unlock.ts
// Utility for PIN-based secure content protection

import { createHmac, timingSafeEqual } from 'crypto'
import { cookies } from 'next/headers'
import bcrypt from 'bcryptjs'

const SALT_ROUNDS = 10
const UNLOCK_SESSION_PREFIX = 'secure_unlock_'
const UNLOCK_DURATION_MS = 15 * 60 * 1000 // 15 minutes

/**
 * Hash a PIN for storage.
 * Returns the bcrypt hash string.
 */
export async function hashPin(pin: string): Promise<string> {
  return bcrypt.hash(pin, SALT_ROUNDS)
}

/**
 * Verify a PIN against a stored hash.
 * Returns true if the PIN matches.
 */
export async function verifyPin(pin: string, hash: string): Promise<boolean> {
  return bcrypt.compare(pin, hash)
}

function unlockSecret(): string {
  const secret = process.env.AUTH_SECRET || process.env.NEXTAUTH_SECRET
  if (!secret) throw new Error('AUTH_SECRET is not set')
  return secret
}

function signUnlock(entityType: string, entityId: string, userId: string, expires: number): string {
  return createHmac('sha256', unlockSecret())
    .update(`unlock.${entityType}.${entityId}.${userId}.${expires}`)
    .digest('base64url')
}

/**
 * Create the unlock token stored in the entity's unlock cookie after a correct
 * PIN: `<expiry ms>.<HMAC>`, signed with AUTH_SECRET and bound to the entity
 * and the user. (It used to be an unsigned timestamp — any client could forge
 * one and bypass the PIN.)
 */
export function generateUnlockToken(entityType: string, entityId: string, userId: string): string {
  const expires = Date.now() + UNLOCK_DURATION_MS
  return `${expires}.${signUnlock(entityType, entityId, userId, expires)}`
}

/** True when the token was issued by this server for this entity and user, and hasn't expired. */
export function isUnlockTokenValid(token: string, entityType: string, entityId: string, userId: string): boolean {
  const [expiresStr, sig] = token.split('.')
  const expires = Number(expiresStr)
  if (!sig || !Number.isFinite(expires) || Date.now() > expires) return false
  const expected = Buffer.from(signUnlock(entityType, entityId, userId, expires))
  const given = Buffer.from(sig)
  return given.length === expected.length && timingSafeEqual(given, expected)
}

/**
 * Server-only (reads the request's cookies): true when the entity has a PIN and
 * this request carries no valid unlock cookie for it from this user.
 */
export async function isEntityLocked(
  entityType: string,
  entityId: string,
  userId: string,
  pinHash: string | null
): Promise<boolean> {
  if (!pinHash) return false
  const token = (await cookies()).get(getUnlockCookieName(entityType, entityId))?.value
  return !(token && isUnlockTokenValid(token, entityType, entityId, userId))
}

/**
 * Get the unlock session cookie name for a specific entity.
 */
export function getUnlockCookieName(entityType: string, entityId: string): string {
  return `${UNLOCK_SESSION_PREFIX}${entityType}_${entityId}`
}

export { UNLOCK_DURATION_MS }
