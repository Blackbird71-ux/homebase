'use client'

/**
 * PdfExportButton — server-generated PDF of a report (/api/documents/generate).
 * Main click downloads the PDF; the ▾ menu offers Download or Save to
 * Document Vault instead. Menu pattern matches PrintButton.
 */

import { useState, useRef, useEffect } from 'react'
import { useRouter } from 'next/navigation'
import { FileOutput, ChevronDown, Loader2, Download, FolderInput } from 'lucide-react'
import { toast } from 'sonner'
import { downloadBlob, safeFileName } from '@/lib/download-blob'

interface PdfExportButtonProps {
  /** Builds the generate-route body (type/meta/columns/rows) — without saveToVault */
  buildRequest: () => Record<string, unknown>
  /** File / vault title without extension, e.g. "P&L - December 2026" */
  title: string
  /** Vault category (default 'financial') */
  category?: string
  /** Vault notes */
  notes?: string
  disabled?: boolean
}

export function PdfExportButton({ buildRequest, title, category = 'financial', notes, disabled = false }: PdfExportButtonProps) {
  const router = useRouter()
  const [menuOpen, setMenuOpen] = useState(false)
  const [busy, setBusy] = useState<null | 'download' | 'vault'>(null)
  const menuRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (!menuOpen) return
    function handlePointer(e: PointerEvent) {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) setMenuOpen(false)
    }
    document.addEventListener('pointerdown', handlePointer)
    return () => document.removeEventListener('pointerdown', handlePointer)
  }, [menuOpen])

  async function run(mode: 'download' | 'vault') {
    setMenuOpen(false)
    setBusy(mode)
    try {
      const body = mode === 'vault'
        ? { ...buildRequest(), saveToVault: { title, category, notes } }
        : buildRequest()
      const res = await fetch('/api/documents/generate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
      })
      if (!res.ok) {
        const err = await res.json().catch(() => ({ error: 'Export failed' }))
        throw new Error(err.error ?? 'Export failed')
      }
      if (mode === 'download') {
        downloadBlob(await res.blob(), `${safeFileName(title)}.pdf`)
      } else {
        toast.success(`"${title}" saved to Document Vault`, {
          action: { label: 'Open', onClick: () => router.push('/documents') },
        })
      }
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Failed to export PDF')
    } finally {
      setBusy(null)
    }
  }

  const btn = 'inline-flex items-center text-xs font-medium border border-border hover:bg-accent disabled:opacity-40 disabled:cursor-not-allowed transition-colors print:hidden'
  const item = 'w-full flex items-center gap-2 px-3 py-2 text-xs text-foreground hover:bg-accent transition-colors'

  return (
    <div className="relative inline-flex" ref={menuRef} data-print-hide>
      <button
        onClick={() => run('download')}
        disabled={disabled || busy !== null}
        className={`${btn} gap-1.5 px-3 py-1.5 rounded-l-lg border-r-0`}
        title={`Download PDF — ${title}`}
      >
        {busy === 'download' ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <FileOutput className="h-3.5 w-3.5" />}
        PDF
      </button>
      <button
        onClick={() => setMenuOpen(o => !o)}
        disabled={disabled || busy !== null}
        className={`${btn} px-1.5 py-1.5 rounded-r-lg`}
        title="More PDF options"
        aria-label="More PDF options"
        aria-expanded={menuOpen}
      >
        {busy === 'vault' ? <Loader2 className="h-3 w-3 animate-spin" /> : <ChevronDown className="h-3 w-3" />}
      </button>

      {menuOpen && (
        <div className="absolute right-0 top-full mt-1 z-50 w-56 rounded-lg border border-border bg-popover shadow-lg py-1">
          <button onClick={() => run('download')} className={item}>
            <Download className="h-3.5 w-3.5" />
            Download PDF
          </button>
          <button onClick={() => run('vault')} className={item}>
            <FolderInput className="h-3.5 w-3.5" />
            Save to Document Vault
          </button>
        </div>
      )}
    </div>
  )
}
