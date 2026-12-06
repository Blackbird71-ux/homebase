/**
 * Decide how a stored document is previewed. Pure — used by both the
 * DocumentViewer (client) and /api/documents/[id]/content (server) so the
 * two can never disagree.
 *
 * Excel is tested before Word on purpose: the .xlsx mime type is
 * application/vnd.openxmlformats-officedocument.spreadsheetml.sheet, and an
 * earlier "contains officedocument → Word" test sent every .xlsx (and .pptx)
 * to the Word converter, which threw.
 */
export type DocumentKind = 'pdf' | 'image' | 'excel' | 'word' | 'text' | 'unsupported'

export function documentKind(mimeType: string | null | undefined, fileName: string): DocumentKind {
  const mime = (mimeType || '').toLowerCase()
  const ext = fileName.split('.').pop()?.toLowerCase() || ''

  if (mime === 'application/pdf' || ext === 'pdf') return 'pdf'
  if (mime.startsWith('image/')) return 'image'
  if (mime.includes('spreadsheet') || mime.includes('excel') || ext === 'xlsx' || ext === 'xls') return 'excel'
  if (mime.includes('word') || ext === 'docx') return 'word'
  if (mime.startsWith('text/') || ext === 'txt' || ext === 'md' || ext === 'csv') return 'text'
  return 'unsupported'
}
