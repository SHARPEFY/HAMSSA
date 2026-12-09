import { describe, expect, it } from 'vitest'
// @ts-ignore node builtin in tests only
import { readFileSync } from 'node:fs'
import { Mushaf } from './quran'
import { JUZ_NAMES, coverage, divState, growth, markPages, pagesOf, thumnCount } from './hifzmap'
const hafs = new Mushaf(JSON.parse(readFileSync('public/quran/hafs.json', 'utf8')))
const warsh = new Mushaf(JSON.parse(readFileSync('public/quran/warsh.json', 'utf8')))
describe('memorization map', () => {
  it('has the 30 juz names', () => { expect(JUZ_NAMES).toHaveLength(30); expect(JUZ_NAMES[29]).toBe('عمّ') })
  it('finds the pages of a juz, a surah and a page range in each riwaya', () => {
    const amma = pagesOf(hafs, 'juz', 30); expect(amma[0]).toBeGreaterThan(580); expect(amma[amma.length - 1]).toBe(604)
    expect(pagesOf(hafs, 'surah', 1)).toEqual([1]); expect(pagesOf(hafs, 'page', 10, 12)).toEqual([10, 11, 12])
    const wAmma = pagesOf(warsh, 'juz', 30); expect(wAmma[wAmma.length - 1]).toBe(604)
    expect(thumnCount(warsh)).toBe(480); expect(pagesOf(warsh, 'thumn', 1).length).toBeGreaterThan(0)
  })
  it('marks, measures and colours a division', () => {
    const pages = pagesOf(hafs, 'juz', 30)
    let map = markPages({}, pages, 'solid', '2025-01-01', 'prior')
    expect(divState(map, pages)).toBe('solid'); expect(coverage(map, pages).pct).toBe(100)
    map = markPages(map, pages.slice(0, 2), 'weak')
    expect(divState(map, pages)).toBe('weak'); expect(map[pages[0]].src).toBe('prior'); expect(map[pages[0]].since).toBe('2025-01-01')
    map = markPages(map, pages.slice(0, 1), null)
    expect(divState(map, pages)).toBe('partial')
  })
  it('grows over time, undated prior pages counting from the start', () => {
    const map = { 1: { s: 'solid' as const }, 2: { s: 'solid' as const, since: '2026-01-02' }, 3: { s: 'weak' as const, since: '2026-02-01' }, 4: { s: 'learning' as const, since: '2026-03-01' } }
    expect(growth(map)).toEqual([{ date: '2026-01-02', pages: 2 }, { date: '2026-02-01', pages: 3 }])
  })
})

import { rebuildReview } from './hifz'
describe('review log can be edited', () => {
  it('rebuilds page strength from the log in date order', () => {
    const rows = [{ review_page: 5, grade: 'forgot', log_date: '2026-12-02' }, { review_page: 5, grade: 'solid', log_date: '2026-12-01' }]
    const st = rebuildReview(rows)
    expect(st[5].last).toBe('2026-12-02')
    expect(st[5].lapses).toBeGreaterThan(0)
    expect(rebuildReview(rows.slice(1))[5].lapses || 0).toBe(0)
  })
})
