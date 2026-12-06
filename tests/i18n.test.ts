import { describe, it, expect } from 'vitest'
import { readFileSync, readdirSync } from 'node:fs'
import { AR, FR } from '../src/ui/i18n'

describe('i18n (acceptance 17)', () => {
  it('every Arabic key has a French translation and vice versa', () => {
    expect(Object.keys(AR).filter(k => !(k in FR))).toEqual([])
    expect(Object.keys(FR).filter(k => !(k in AR))).toEqual([])
  })
  it('every static key used in the UI exists', () => {
    const src = readdirSync('src/ui').filter(f => f.endsWith('.tsx')).map(f => readFileSync('src/ui/' + f, 'utf8')).join('\n')
    const keys = [...src.matchAll(/\bt\('([a-z0-9_]+)'[,)]/g)].map(m => m[1])
    expect([...new Set(keys)].filter(k => !(k in AR))).toEqual([])
  })
})
