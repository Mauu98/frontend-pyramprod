import { describe, expect, it } from 'vitest'
import {
  isSafeFileName, listErrorMessage, migrationResultMessage, originFolder, parseExportList, parseRenameList,
  MIGRATION_FILE_TYPES,
} from './file-migration'

describe('parseExportList', () => {
  it('takes one name per line, skipping blanks and ignoring a second column', () => {
    expect(parseExportList('1002001001\n\n  1002001002 ; x \r\n')).toEqual({
      ok: true, entries: [{ code: '1002001001' }, { code: '1002001002' }],
    })
  })

  it('rejects an empty list and unsafe names with their line', () => {
    expect(parseExportList('  \n')).toEqual({ ok: false, reason: 'empty' })
    expect(parseExportList('100\n..\\x')).toMatchObject({ ok: false, reason: 'invalidName', line: 2 })
  })
})

describe('entry cap', () => {
  it('rejects more than 20000 lines with a clear message', () => {
    const many = Array.from({ length: 20001 }, (_, i) => String(i + 1)).join('\n')
    const result = parseExportList(many)
    expect(result).toEqual({ ok: false, reason: 'tooMany' })
    expect(listErrorMessage(result as never)).toContain('20000')
    expect(parseRenameList(many.split('\n').map(c => `${c};x${c}`).join('\n'))).toEqual({ ok: false, reason: 'tooMany' })
    expect(parseExportList(Array.from({ length: 20000 }, (_, i) => String(i + 1)).join('\n')).ok).toBe(true)
  })
})

describe('parseRenameList', () => {
  it('needs both columns on every line', () => {
    expect(parseRenameList('100; 101\n200;201')).toEqual({
      ok: true, entries: [{ code: '100', newName: '101' }, { code: '200', newName: '201' }],
    })
    const missing = parseRenameList('100;101\n200')
    expect(missing).toMatchObject({ ok: false, reason: 'missingNewName', line: 2 })
    expect(listErrorMessage(missing as never)).toContain('línea 2')
    expect(parseRenameList('100;a/b')).toMatchObject({ ok: false, reason: 'invalidName' })
  })
})

describe('helpers', () => {
  it('validates file names', () => {
    expect(isSafeFileName('1002001001')).toBe(true)
    expect(isSafeFileName('CONSOLE')).toBe(true)
    for (const bad of ['', '..', 'a/b', 'a\\b', 'a:b', 'x'.repeat(61), 'CON', 'nul.txt', 'COM1', 'name.', 'name ', ' name', 'a\u007fb', 'a\u0001b']) expect(isSafeFileName(bad)).toBe(false)
  })

  it('builds the origin folder with the root separator', () => {
    expect(originFolder('\\\\SERVIDOR\\Pyramprod\\', 'arch_dwg')).toBe('\\\\SERVIDOR\\Pyramprod\\arch_dwg')
    expect(originFolder('/srv/files', 'arch_pdf')).toBe('/srv/files/arch_pdf')
  })

  it('maps file types to their legacy folders', () => {
    const byType = Object.fromEntries(MIGRATION_FILE_TYPES.map(t => [t.type, t]))
    expect(byType.XLS).toMatchObject({ folder: 'arch_xls', extension: 'xlsx' })
    expect(byType.DXF.folder).toBe('arch_dwg')
    expect(byType.SLDDRW.folder).toBe('arch_slddwr')
  })

  it('explains the outdated helper and appends counts', () => {
    expect(migrationResultMessage({ resultCode: 'HELPER_OUTDATED', message: 'x' })).toContain('versión anterior')
    expect(migrationResultMessage({ resultCode: 'NO_FILES_FOUND', message: null, filesDone: 0, filesNotFound: 3, filesFailed: 0 }))
      .toContain('Sin archivo: 3')
    expect(migrationResultMessage({ resultCode: 'OK', message: 'Exportación terminada: 2 copiados.' })).toBe('Exportación terminada: 2 copiados.')
  })
})
