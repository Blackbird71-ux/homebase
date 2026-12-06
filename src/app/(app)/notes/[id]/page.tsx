import { requireSession } from '@/lib/auth-helpers'
import { prisma } from '@/lib/prisma'
import { PIN_SET } from '@/lib/pin-redact'
import { noteVisibleTo } from '@/lib/note-access'
import { notFound } from 'next/navigation'
import { isEntityLocked } from '@/lib/secure-unlock'
import { NoteDetail } from './NoteDetail'

export default async function NoteDetailPage({
  params,
}: {
  params: Promise<{ id: string }>
}) {
  const user = await requireSession()
  const { id } = await params

  const note = await prisma.note.findFirst({
    where: { id, familyId: user.familyId, ...noteVisibleTo(user.id) },
    select: {
      id: true,
      title: true,
      content: true,
      category: true,
      tags: true,
      isPrivate: true,
      isArchived: true,
      isPinned: true,
      pinHash: true,
      createdBy: true,
      createdAt: true,
      updatedAt: true,
    },
  })

  if (!note) notFound()

  // Check if note is PIN-protected and needs unlocking
  const isLocked = await isEntityLocked('note', id, user.id, note.pinHash)

  // Fetch tag colors for note-scoped and general tags only
  const tags = await (prisma as any).tag.findMany({
    where: { familyId: user.familyId, scope: { in: ['general', 'note'] } },
    select: { name: true, color: true },
  })
  const tagColors: Record<string, string> = {}
  for (const tag of tags) {
    if (tag.color) {
      tagColors[tag.name] = tag.color
    }
  }

  const serialized = {
    id: note.id,
    title: note.title,
    content: isLocked ? '' : note.content,
    category: note.category,
    isPrivate: note.isPrivate,
    isArchived: note.isArchived,
    isPinned: note.isPinned,
    isSecured: !!note.pinHash,
    isLocked,
    pinHash: note.pinHash ? PIN_SET : null, // never send the real hash
    tags: note.tags ? JSON.parse(note.tags) as string[] : [],
    createdBy: note.createdBy,
    createdAt: note.createdAt.toISOString(),
    updatedAt: note.updatedAt.toISOString(),
  }

  return <NoteDetail note={serialized} tagColors={tagColors} />
}
