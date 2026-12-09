import { describe, expect, it } from 'vitest'
import { detectPauses, isoAt, clock, logEntries, type LogData } from './lifelog'
const empty: LogData = { items: [], events: [], prayers: [], quran: [], plans: [], tx: [], moods: [], journal: [], health: [], captures: [] }
describe('life log', () => {
  it('collects actions from every part of life in time order', () => {
    const d: LogData = { ...empty,
      items: [{ id: 'i1', title: 'Rapport', domain: 'work' }],
      events: [{ id: 'e1', item_id: 'i1', event: 'done', at_date: '2026-12-09', done_at: '2026-12-09T10:00:00Z' }],
      prayers: [{ id: 'p1', log_date: '2026-12-09', prayer_key: 'fajr', status: 'done', done_at: '2026-12-09T06:30:00Z' }],
      tx: [{ id: 't1', tx_date: '2026-12-09', direction: 'out', amount: 20, created_at_local: '2026-12-09T12:00:00Z' }] }
    expect(logEntries('2026-12-09', d).map(e => e.id)).toEqual(['p1', 'e1', 't1'])
    expect(logEntries('2026-12-10', d)).toEqual([])
  })
  it('edits a moment in her time zone and shows it back', () => {
    const iso = isoAt('2026-12-09', '07:15', 'Europe/Paris')
    expect(clock(iso, 'Europe/Paris')).toBe('07:15')
    expect(iso).toBe('2026-12-09T06:15:00.000Z')
  })
  it('finds a pause of 3+ low days against her own rhythm', () => {
    const days = Array.from({ length: 14 }, (_, i) => `2026-12-${String(i + 1).padStart(2, '0')}`)
    const act: Record<string, number> = Object.fromEntries(days.map(d => [d, 8]))
    act['2026-12-05'] = 1; act['2026-12-06'] = 0; act['2026-12-07'] = 2
    const p = detectPauses(days, act, new Set(), [], '2026-12-14')
    expect(p).toHaveLength(1); expect(p[0]).toMatchObject({ from: '2026-12-05', to: '2026-12-07', days: 3 })
  })
  it('a single bad day is not a pause; manual pauses count', () => {
    const days = ['2026-12-01', '2026-12-02', '2026-12-03', '2026-12-04']
    const act = { '2026-12-01': 6, '2026-12-02': 0, '2026-12-03': 6, '2026-12-04': 6 }
    expect(detectPauses(days, act, new Set(), [], '2026-12-04')).toEqual([])
    expect(detectPauses(days, act, new Set(), [{ from: '2026-12-03' }], '2026-12-04')[0]).toMatchObject({ manual: true, ongoing: true, to: '2026-12-04' })
  })
})
