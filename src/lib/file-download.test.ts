import { describe, expect, it } from 'vitest'
import { fileNameFromDisposition } from './file-download'

describe('fileNameFromDisposition', () => {
  it('reads a quoted plain filename', () => {
    expect(fileNameFromDisposition('attachment; filename="PyramprodSetup-0.1.0.exe"')).toBe('PyramprodSetup-0.1.0.exe')
  })

  it('prefers the RFC 5987 encoded filename', () => {
    expect(fileNameFromDisposition("attachment; filename=\"a.exe\"; filename*=UTF-8''p%C3%A1.exe")).toBe('pá.exe')
  })

  it('returns null without a header or filename', () => {
    expect(fileNameFromDisposition(undefined)).toBeNull()
    expect(fileNameFromDisposition('attachment')).toBeNull()
  })
})
