import { describe, it, expect } from 'vitest'
import { toHijri, fastingInfo, qadaBalance, upcomingFasts, hijriLabel } from '../src/lib/hijri'
import { methodForCountry } from '../src/ui/location'

const keys = (d: string, off = 0) => fastingInfo(d, off).map(r => r.key)

describe('Hijri calendar & fasting', () => {
  it('converts dates (Umm al-Qura) and honours the moon-sighting offset', () => {
    expect(toHijri('2026-02-18')).toEqual({ y: 1447, m: 9, d: 1 })
    expect(toHijri('2026-02-18', -1)).toEqual({ y: 1447, m: 8, d: 29 })
    expect(hijriLabel(toHijri('2026-02-18'), 'ar')).toContain('رمضان')
  })
  it('flags Ramadan, Eid, Tashreeq, Arafah, Ashura, white days and Mon/Thu', () => {
    expect(keys('2026-02-20')).toContain('ramadan')
    expect(fastingInfo('2026-03-20')[0]).toMatchObject({ key: 'eid_fitr', kind: 'forbidden' })
    expect(keys('2026-05-26')).toContain('arafah')
    expect(fastingInfo('2026-05-27')[0].key).toBe('eid_adha')
    expect(fastingInfo('2026-05-29')[0].key).toBe('tashreeq')            // 12 Dhul-Hijjah
    expect(keys('2026-06-25')).toContain('ashura')                       // 10 Muharram 1448
    const white = ['2026-12-23', '2026-12-24', '2026-12-25'].filter(d => keys(d).includes('white_days')).length
    expect(white).toBeGreaterThanOrEqual(2)
    expect(keys('2026-12-07')).toContain('monday')
    expect(keys('2026-02-23')).not.toContain('monday')                   // Ramadan: no "Monday sunnah" label
  })
  it('counts qada from Ramadan excused/missed days minus qada fasts', () => {
    const logs = [
      { log_date: '2026-02-20', status: 'excused' }, { log_date: '2026-02-21', status: 'excused' }, { log_date: '2026-02-22', status: 'missed' },
      { log_date: '2026-02-23', status: 'done', fast_type: 'ramadan' },
      { log_date: '2026-04-06', status: 'done', fast_type: 'qada' },
      { log_date: '2026-04-09', status: 'excused' },                     // outside Ramadan: not owed
    ]
    expect(qadaBalance(logs, 0, 2)).toEqual({ owed: 5, made: 1, remaining: 4 })
  })
  it('lists upcoming notable fasts and suggests a prayer method by country', () => {
    const up = upcomingFasts('2026-05-20', 15)
    expect(up.some(u => u.reasons.some(r => r.key === 'arafah'))).toBe(true)
    expect(methodForCountry('DZ')).toBe('algeria'); expect(methodForCountry('fr')).toBe('france12'); expect(methodForCountry('JP')).toBe('mwl')
  })
})
