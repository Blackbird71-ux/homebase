/**
 * Rich-text (contentEditable) helpers shared by the note editor and the trip
 * activity note editors. Browser-only — call from event handlers, never at
 * module load or during render.
 */

/** Typography that should come from the editor, not from wherever text was pasted or sized before. */
const TYPOGRAPHY_PROPS = ['font-size', 'font-family', 'line-height'] as const

const DROP_TAGS = new Set(['SCRIPT', 'STYLE', 'META', 'LINK', 'TITLE', 'IFRAME', 'OBJECT', 'EMBED', 'svg'])

function unwrap(el: Element) {
  const parent = el.parentNode
  if (!parent) return
  while (el.firstChild) parent.insertBefore(el.firstChild, el)
  parent.removeChild(el)
}

function wrapChildren(el: Element, tag: string) {
  const w = el.ownerDocument.createElement(tag)
  while (el.firstChild) w.appendChild(el.firstChild)
  el.appendChild(w)
}

/**
 * Clean HTML from the clipboard so it takes on the note's own font: keeps structure
 * (paragraphs, headings, lists, links, images) and bold/italic/underline/strike —
 * including when the source expressed those as inline CSS (Google Docs, Word) — and
 * drops fonts, sizes, colours, classes, scripts and event handlers.
 */
export function sanitizePastedHtml(html: string): string {
  const doc = new DOMParser().parseFromString(html, 'text/html')
  const body = doc.body

  // Comments (Word's <!--StartFragment-->, conditional comments)
  const walker = doc.createTreeWalker(body, NodeFilter.SHOW_COMMENT)
  const comments: Node[] = []
  while (walker.nextNode()) comments.push(walker.currentNode)
  comments.forEach((c) => c.parentNode?.removeChild(c))

  // Deepest first so unwrapping never skips an element
  const els = Array.from(body.querySelectorAll('*')).reverse()
  for (const el of els) {
    if (DROP_TAGS.has(el.tagName)) { el.remove(); continue }

    const style = (el as HTMLElement).style
    const weight = style?.fontWeight ?? ''
    const isBold = weight === 'bold' || weight === 'bolder' || Number(weight) >= 600
    const isNotBold = weight === 'normal' || (weight !== '' && Number(weight) > 0 && Number(weight) < 600)
    const isItalic = style?.fontStyle === 'italic'
    const deco = `${style?.textDecorationLine ?? ''} ${style?.textDecoration ?? ''}`
    const tag = el.tagName

    // Google Docs wraps the whole paste in <b style="font-weight:normal"> — that isn't bold
    if ((tag === 'B' || tag === 'STRONG') && isNotBold) { unwrap(el); continue }

    // Keep emphasis that was expressed as CSS by turning it into tags
    if (!['B', 'STRONG', 'H1', 'H2', 'H3', 'H4', 'H5', 'H6', 'TH'].includes(tag) && isBold) wrapChildren(el, 'b')
    if (tag !== 'I' && tag !== 'EM' && isItalic) wrapChildren(el, 'i')
    if (tag !== 'U' && deco.includes('underline')) wrapChildren(el, 'u')
    if (tag !== 'S' && tag !== 'STRIKE' && deco.includes('line-through')) wrapChildren(el, 's')

    // Strip every attribute except safe link/image targets
    for (const attr of Array.from(el.attributes)) {
      const name = attr.name.toLowerCase()
      const keep =
        (tag === 'A' && name === 'href') ||
        (tag === 'IMG' && (name === 'src' || name === 'alt'))
      if (!keep) el.removeAttribute(attr.name)
    }
    const url = el.getAttribute('href') ?? el.getAttribute('src')
    if (url && /^\s*(javascript|vbscript|data:text)/i.test(url)) {
      el.removeAttribute('href'); el.removeAttribute('src')
    }

    // Wrapper tags that carry no meaning once styles are gone
    if (tag === 'SPAN' || tag === 'FONT' || tag.includes(':')) unwrap(el)
  }

  return body.innerHTML
}

/** Paste handler for a contentEditable: inserts cleaned HTML so it matches the existing text. */
export function handleRichPaste(e: React.ClipboardEvent<HTMLElement>) {
  const html = e.clipboardData.getData('text/html')
  if (!html) return // plain text already takes on the surrounding style
  e.preventDefault()
  // execCommand keeps the paste on the browser's undo stack
  document.execCommand('insertHTML', false, sanitizePastedHtml(html))
}

/** Paste handler for a one-line contentEditable (note title): plain text, line breaks become spaces. */
export function handleSingleLinePaste(e: React.ClipboardEvent<HTMLElement>) {
  e.preventDefault()
  const text = e.clipboardData.getData('text/plain').replace(/\s*[\r\n]+\s*/g, ' ')
  document.execCommand('insertText', false, text)
}

function editableRootOf(node: Node | null): HTMLElement | null {
  const el = node instanceof Element ? node : node?.parentElement
  const root = el?.closest('[contenteditable="true"]')
  return root instanceof HTMLElement ? root : null
}

/** True when the range covers all of the element's contents. */
function rangeCovers(range: Range, el: Element): boolean {
  const r = document.createRange()
  r.selectNodeContents(el)
  return range.compareBoundaryPoints(Range.START_TO_START, r) <= 0 &&
    range.compareBoundaryPoints(Range.END_TO_END, r) >= 0
}

/**
 * Removes font size/family/line-height (inline CSS and <font>) from everything the
 * range fully covers. Only attributes change — no nodes move — so the live selection
 * stays exactly where it was (moving nodes would collapse it).
 */
function clearTypography(root: HTMLElement, range: Range) {
  root.querySelectorAll('*').forEach((el) => {
    if (!rangeCovers(range, el)) return
    const style = (el as HTMLElement).style
    if (style) {
      TYPOGRAPHY_PROPS.forEach((p) => style.removeProperty(p))
      if (!el.getAttribute('style')?.trim()) el.removeAttribute('style')
    }
    if (el.tagName === 'FONT') { el.removeAttribute('size'); el.removeAttribute('face') }
  })
}

/**
 * Sets the size of the selected text, across paragraphs and over earlier sizes or
 * pasted fonts (select all + Normal makes the whole note uniform). `size` is a CSS
 * length, or null for the editor's normal size.
 */
export function applyFontSize(size: string | null) {
  const sel = window.getSelection()
  if (!sel || sel.rangeCount === 0 || sel.isCollapsed) return
  const root = editableRootOf(sel.getRangeAt(0).commonAncestorContainer)
  if (!root) return

  clearTypography(root, sel.getRangeAt(0))
  if (!size) return

  // fontSize=7 marks every selected run with <font size="7"> (splitting across
  // blocks for us); each marker then becomes a span with the real size.
  document.execCommand('styleWithCSS', false, 'false')
  document.execCommand('fontSize', false, '7')
  const spans: HTMLElement[] = []
  root.querySelectorAll('font[size="7"]').forEach((font) => {
    const span = document.createElement('span')
    span.style.fontSize = size
    // Inner sizes would compound with or override the new one
    font.querySelectorAll<HTMLElement>('[style]').forEach((el) => el.style.removeProperty('font-size'))
    while (font.firstChild) span.appendChild(font.firstChild)
    font.replaceWith(span)
    spans.push(span)
  })

  // Swapping the markers drops the selection — keep the text selected so another size can be picked
  if (spans.length) {
    const r = document.createRange()
    r.setStartBefore(spans[0])
    r.setEndAfter(spans[spans.length - 1])
    sel.removeAllRanges()
    sel.addRange(r)
  }
}

/** Snapshot of the selection inside a contentEditable, for controls (e.g. a native select) that take focus. */
export function captureEditorRange(): Range | null {
  const sel = window.getSelection()
  if (!sel || sel.rangeCount === 0) return null
  const range = sel.getRangeAt(0)
  return editableRootOf(range.commonAncestorContainer) ? range.cloneRange() : null
}

/** Puts a captured selection back and focuses its editor. */
export function restoreEditorRange(range: Range | null) {
  if (!range) return
  const root = editableRootOf(range.commonAncestorContainer)
  root?.focus()
  const sel = window.getSelection()
  sel?.removeAllRanges()
  sel?.addRange(range)
}

/** "Clear formatting": the browser's removeFormat plus fonts/sizes it leaves behind (pasted or block-level). */
export function clearFormatting() {
  document.execCommand('removeFormat')
  const sel = window.getSelection()
  if (!sel || sel.rangeCount === 0 || sel.isCollapsed) return
  const root = editableRootOf(sel.getRangeAt(0).commonAncestorContainer)
  if (root) clearTypography(root, sel.getRangeAt(0))
}
