import { describe, it, expect } from 'vitest'
import { addDays } from '../src/lib/dates'
import { bbtShift, contractionStats, cycleStats, dueFromLmp, gestation, nextSide, periodStarts, phaseOf, postpartum, predict } from '../src/lib/repro'

const period = (start: string, n = 5) => Array.from({ length: n }, (_, i) => ({ log_date: addDays(start, i), flow: 'period' }))
const cycle = [...period('2026-09-01'), ...period('2026-09-29'), ...period('2026-10-27', 4), ...period('2026-11-24')]

describe('cycle', () => {
  it('starts, average and period length', () => {
    expect(periodStarts(cycle)).toEqual(['2026-09-01', '2026-09-29', '2026-10-27', '2026-11-24'])
    const s = cycleStats(cycle); expect(s.avg).toBe(28); expect(s.periodLen).toBe(5); expect(s.irregular).toBe(false)
  })
  it('predicts ovulation 14 days before the next period and a 7-day fertile window', () => {
    const p = predict(cycleStats(cycle), 1)
    expect(p[0]).toEqual({ start: '2026-11-24', end: '2026-11-28', ovulation: '2026-12-08', fertileFrom: '2026-12-03', fertileTo: '2026-12-09' })
    expect(p[1].start).toBe('2026-12-22')
  })
  it('phase of a day', () => {
    const s = cycleStats(cycle), logged = new Set(cycle.map(c => c.log_date))
    expect(phaseOf('2026-11-25', s, logged)).toMatchObject({ phase: 'period', day: 2 })
    expect(phaseOf('2026-12-08', s, logged).phase).toBe('ovulation')
    expect(phaseOf('2026-12-05', s, logged).phase).toBe('fertile')
    expect(phaseOf('2026-12-15', s, logged)).toMatchObject({ phase: 'luteal', nextPeriod: '2026-12-22' })
    expect(phaseOf('2026-12-23', s, logged).phase).toBe('predicted_period')
  })
  it('irregular cycles are flagged', () => { expect(cycleStats([...period('2026-08-01'), ...period('2026-08-20'), ...period('2026-10-05'), ...period('2026-10-25')]).irregular).toBe(true) })
  it('BBT shift', () => {
    const temps = [36.3, 36.35, 36.3, 36.4, 36.35, 36.3, 36.35, 36.7, 36.75, 36.7].map((v, i) => ({ log_date: addDays('2026-12-01', i), bbt: v }))
    expect(bbtShift(temps, '2026-12-01')).toBe('2026-12-07')
  })
})
describe('pregnancy & after birth', () => {
  it('due date and gestation', () => {
    expect(dueFromLmp('2026-03-01')).toBe('2026-12-06')
    expect(gestation('2026-03-01', '2026-06-01')).toMatchObject({ weeks: 13, rem: 1, trimester: 1 })
    expect(gestation('2026-03-01', '2026-09-20').trimester).toBe(3)
  })
  it('contractions 5-1-1', () => {
    const now = Date.now(), list = Array.from({ length: 7 }, (_, i) => ({ start: now - (6 - i) * 270_000 - 60_000, end: now - (6 - i) * 270_000 + 5_000 }))
    const s = contractionStats(list, now)!; expect(s.interval).toBe(270); expect(s.rule511).toBe(true)
  })
  it('postpartum and feeding side', () => {
    expect(postpartum('2026-12-01', '2026-12-08')).toMatchObject({ day: 8, weeks: 1 })
    expect(nextSide([{ side: 'left', at: '2026-12-08T10:00' }, { side: 'right', at: '2026-12-08T07:00' }])).toBe('right')
  })
})
