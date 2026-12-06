import DOMPurify from 'dompurify'

/**
 * Make untrusted HTML safe to render with dangerouslySetInnerHTML: removes
 * scripts, event handlers and javascript: URLs, keeps formatting, tables,
 * links (incl. target) and data: images.
 *
 * Browser-only. With no DOM (SSR) it returns '' rather than unsanitised HTML,
 * so only use it for content that is first rendered on the client.
 */
export function sanitizeHtml(html: string): string {
  if (typeof window === 'undefined') return ''
  return DOMPurify.sanitize(html, { ADD_ATTR: ['target'] })
}
