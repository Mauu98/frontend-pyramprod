import { describe, expect, it } from 'vitest'
import { buildSearchParams } from './item-search.service'

describe('buildSearchParams', () => {
  it('sends every condition as a repeated q and keeps commas intact', () => {
    const params = buildSearchParams({ conditions: ['a,b', 'bulón'], location: '', order: 'name' })
    expect(params.getAll('q')).toEqual(['a,b', 'bulón'])
    expect(params.get('order')).toBe('name')
    expect(params.has('location')).toBe(false)
  })

  it('skips blank conditions and sends a non-blank location', () => {
    const params = buildSearchParams({ conditions: ['  ', 'x'], location: 'galpón 2', order: 'code' })
    expect(params.getAll('q')).toEqual(['x'])
    expect(params.get('location')).toBe('galpón 2')
  })
})
