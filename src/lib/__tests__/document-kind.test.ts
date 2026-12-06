import { describe, it, expect } from 'vitest'
import { documentKind } from '../document-kind'

describe('documentKind', () => {
  it('routes .xlsx (officedocument spreadsheet mime) to excel, not word', () => {
    expect(documentKind('application/vnd.openxmlformats-officedocument.spreadsheetml.sheet', 'a.xlsx')).toBe('excel')
  })
  it('routes legacy .xls and csv-with-excel-mime to excel', () => {
    expect(documentKind('application/vnd.ms-excel', 'a.xls')).toBe('excel')
    expect(documentKind('application/vnd.ms-excel', 'a.csv')).toBe('excel')
  })
  it('routes .docx to word', () => {
    expect(documentKind('application/vnd.openxmlformats-officedocument.wordprocessingml.document', 'a.docx')).toBe('word')
    expect(documentKind('', 'a.docx')).toBe('word')
  })
  it('does not send .pptx to the word converter', () => {
    expect(documentKind('application/vnd.openxmlformats-officedocument.presentationml.presentation', 'a.pptx')).toBe('unsupported')
  })
  it('falls back to the extension when the mime is missing', () => {
    expect(documentKind(null, 'Budget.XLSX')).toBe('excel')
    expect(documentKind('application/octet-stream', 'notes.md')).toBe('text')
  })
  it('handles pdf, image and text', () => {
    expect(documentKind('application/pdf', 'x')).toBe('pdf')
    expect(documentKind('image/jpeg', 'x.jpg')).toBe('image')
    expect(documentKind('text/plain', 'x.txt')).toBe('text')
    expect(documentKind('application/zip', 'x.zip')).toBe('unsupported')
  })
})
