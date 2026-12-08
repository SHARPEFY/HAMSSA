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

import { AR as AR2, AR_M, FR_M, AUDIENCE } from '../src/ui/i18n'
import { it as it2, expect as expect2 } from 'vitest'
it2('women edition; masculine overrides (future) only override existing keys', () => {
  expect2(AUDIENCE).toBe('women')
  for (const k of [...Object.keys(AR_M), ...Object.keys(FR_M)]) expect2(k in AR2).toBe(true)
})
