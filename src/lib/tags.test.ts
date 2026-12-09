import { describe, expect, it } from 'vitest'
import { entities, hitsFor, neighbours, norm, parseAmount, parseTags, suggest, typingToken } from './tags'
describe('tags', () => {
  it('reads @ # ~ in Arabic and French', () => {
    expect(parseTags('اشتريت دفتر @مريم للمدرسة #العودة_للمدارس ~القراءة')).toEqual([{ sym: '@', name: 'مريم' }, { sym: '#', name: 'العودة_للمدارس' }, { sym: '~', name: 'القراءة' }])
    expect(parseTags('Appel @Maman #SHARPEFY @maman').length).toBe(2)
  })
  it('reads amounts with or before the currency', () => {
    expect(parseAmount('20€ @مريم دفتر')).toEqual({ value: 20, currency: 'EUR' })
    expect(parseAmount('دفعت 1500 دج')).toEqual({ value: 1500, currency: 'DZD' })
    expect(parseAmount('€ 12,5 café')).toEqual({ value: 12.5, currency: 'EUR' })
    expect(parseAmount('pas de prix')).toBeNull()
  })
  it('knows the token being typed', () => {
    expect(typingToken('اتصلت ب @مر')).toMatchObject({ sym: '@', q: 'مر' })
    expect(typingToken('fini #')).toMatchObject({ sym: '#', q: '' })
    expect(typingToken('email@x')).toBeNull()
  })
  it('normalises Arabic spellings', () => expect(norm('أمي')).toBe(norm('امي')))
  it('finds everything linked to a person, by tag and by id, and its neighbours', () => {
    const people = [{ id: 'p1', name: 'مريم', relation: 'daughter' }]
    const ents = entities({ people, items: [{ id: 'pr', kind: 'note', rec: 'project', title: 'الأكاديمية' }], paths: [] })
    expect(suggest(ents, '@', 'مر')[0].name).toBe('مريم')
    const tables = { items: [{ id: 'a', title: 'درس @مريم #القرآن' }, { id: 'b', title: 'x', person_id: 'p1' }, { id: 'c', title: 'other' }], transactions: [{ id: 't', note: '20€ @مريم #القرآن', tx_date: '2026-12-01' }] }
    const ent = ents.find(e => e.key === '@مريم')
    const hits = hitsFor('@مريم', ent, tables)
    expect(hits.map(h => h.row.id).sort()).toEqual(['a', 'b', 't'])
    expect(neighbours('@مريم', hits)[0]).toMatchObject({ key: '#القران', count: 2 })
  })
})
