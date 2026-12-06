/**
 * Prisma `where` fragment for the notes a user may see or change: the family's
 * shared notes plus their own private ones. Spread it next to `familyId` in
 * every note query that serves or modifies a note for a user — another
 * member's private note must behave as if it doesn't exist.
 */
export function noteVisibleTo(userId: string) {
  return { OR: [{ isPrivate: false }, { createdBy: userId }] }
}
