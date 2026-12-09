import { describe, expect, it } from 'vitest'
import { gradePage, hifzDay, memorizedPages } from './hifz'
const pageOf = (i: number) => 600 - Math.floor(i / 10)    // 10 ayahs per page, memorizing backwards
describe('hifz engine', () => {
  const prog = [
    { from_index: 0, to_index: 10, log_date: '2026-11-20' },
    { from_index: 10, to_index: 20, log_date: '2026-12-05' },
    { from_index: 20, to_index: 30, log_date: '2026-12-08' },
    { from_index: 30, to_index: 40, log_date: '2026-12-09' },
  ]
  it('knows which page was memorized when (and prior memorization)', () => {
    const mem = memorizedPages(prog, pageOf, [1])
    expect(mem.get(600)).toBe('2026-11-20'); expect(mem.get(597)).toBe('2026-12-09'); expect(mem.get(1)).toBe('0000-00-00')
  })
  it('near = last 7 days (not today), far = due pages, capped', () => {
    const mem = memorizedPages(prog, pageOf, [1, 2, 3])
    const d = hifzDay(mem, {}, '2026-12-09', 2)
    expect(d.near).toEqual([598, 599])
    expect(d.far.length).toBe(2)
    expect(d.far).not.toContain(597)
  })
  it('a well-known page goes away; a forgotten one comes back and is marked weak', () => {
    let s = gradePage(undefined, 'solid', '2026-12-09')
    expect(s.due! > '2026-12-09').toBe(true)
    let w = gradePage(undefined, 'forgot', '2026-12-01'); w = gradePage(w, 'forgot', '2026-12-02')
    const mem = new Map([[600, '2026-11-01'], [10, '2026-11-01']])
    const d = hifzDay(mem, { 600: s, 10: w }, '2026-12-09', 5)
    expect(d.far).toEqual([10]); expect(d.weak).toEqual([10])
  })
})
