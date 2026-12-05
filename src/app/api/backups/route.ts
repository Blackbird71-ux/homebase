import { withRouteErrors } from '@/lib/route-errors'
import { NextResponse } from 'next/server'
import { auth } from '@/lib/auth'
import type { SessionUser } from '@/types'
import { readdirSync, statSync, existsSync } from 'fs'
import { join } from 'path'

const BACKUP_DIR = process.env.BACKUP_DIR || '/data/backups'

async function _GET() {
  const session = await auth()
  const user = session?.user as SessionUser | undefined
  if (!user?.id) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })

  if (!existsSync(/*turbopackIgnore: true*/ BACKUP_DIR)) {
    return NextResponse.json({ backups: [] })
  }

  try {
    const files = readdirSync(/*turbopackIgnore: true*/ BACKUP_DIR)
      .filter((f) => f.endsWith('.db.gz'))
      .map((f) => {
        const fullPath = join(/*turbopackIgnore: true*/ BACKUP_DIR, f)
        const stats = statSync(/*turbopackIgnore: true*/ fullPath)
        return {
          filename: f,
          size: stats.size,
          createdAt: stats.mtime.toISOString(),
        }
      })
      .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime())

    return NextResponse.json({ backups: files })
  } catch {
    return NextResponse.json({ backups: [] })
  }
}

export const GET = withRouteErrors(_GET)
