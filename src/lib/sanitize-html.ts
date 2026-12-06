import DOMPurify from 'isomorphic-dompurify'

/**
 * Make untrusted HTML safe to render with dangerouslySetInnerHTML: removes
 * scripts, event handlers and javascript: URLs, keeps formatting, tables,
 * inline styles, links (incl. target) and data: images.
 *
 * Works in the browser (DOMPurify) and during SSR (DOMPurify on jsdom), so
 * server-rendered HTML such as notes is sanitised on first paint too.
 */
export function sanitizeHtml(html: string): string {
  return DOMPurify.sanitize(html, { ADD_ATTR: ['target'] })
}
