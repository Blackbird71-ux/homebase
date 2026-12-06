import { describe, it, expect } from 'vitest'
import { sanitizeHtml } from '../sanitize-html'

describe('sanitizeHtml', () => {
  it('removes scripts, event handlers and javascript: links', () => {
    expect(sanitizeHtml('<p>hi</p><script>alert(1)</script>')).toBe('<p>hi</p>')
    expect(sanitizeHtml('<img src="x" onerror="alert(1)">')).toBe('<img src="x">')
    expect(sanitizeHtml('<a href="javascript:alert(1)">x</a>')).toBe('<a>x</a>')
    expect(sanitizeHtml('<svg><script>alert(1)</script></svg>')).toBe('<svg></svg>')
  })

  it('keeps note-editor formatting: inline styles, emphasis, lists, links with target', () => {
    const html = '<p><span style="font-size: 18px">Big</span> <b>bold</b> <i>it</i> <u>u</u> <s>s</s></p><ul><li>one</li></ul>'
    expect(sanitizeHtml(html)).toBe(html)
    const link = '<a href="https://example.com" target="_blank" rel="noopener noreferrer" class="text-primary underline">ok</a>'
    expect(sanitizeHtml(link)).toBe(link)
  })

  it('keeps data: images and spreadsheet tables', () => {
    const img = '<img src="data:image/png;base64,iVBORw0KGgo=" alt="pic">'
    expect(sanitizeHtml(img)).toBe(img)
    expect(sanitizeHtml('<table id="sheet-1"><tbody><tr><td data-v="5">5</td></tr></tbody></table>'))
      .toBe('<table id="sheet-1"><tbody><tr><td data-v="5">5</td></tr></tbody></table>')
  })
})
