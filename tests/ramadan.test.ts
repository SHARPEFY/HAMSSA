import { describe, it, expect } from 'vitest'
import { dayScore, khatmaTarget, moonPath, oddNights, pagesPerPrayer, ramadanInfo } from '../src/lib/ramadan'
import { planPushes } from '../src/lib/push'
import { toHijri } from '../src/lib/hijri'

describe('Ramadan dates & phases', () => {
  const now = ramadanInfo('2026-12-06')!
  it('finds next Ramadan (1448) as 29–30 consecutive days of Hijri month 9', () => {
    expect(now.hYear).toBe(1448); expect(now.phase).toBe('before')
    expect(now.days.length).toBeGreaterThanOrEqual(29); expect(now.days.length).toBeLessThanOrEqual(30)
    expect(toHijri(now.days[0])).toMatchObject({ y: 1448, m: 9, d: 1 })
    expect(now.days[0] > '2027-02-01' && now.days[0] < '2027-02-15').toBe(true)
  })
  it('prep → ramadan → eid', () => {
    const d1 = now.days[0]
    const prep = ramadanInfo(now.days[0].slice(0, 8) + '01')!
    expect(['prep', 'before']).toContain(prep.phase)
    const r = ramadanInfo(now.days[11])!; expect(r.phase).toBe('ramadan'); expect(r.day).toBe(12)
    expect(ramadanInfo(now.eid)!.phase).toBe('eid'); expect(d1 < now.eid).toBe(true)
  })
  it('odd nights start the evening before', () => {
    const n = oddNights(now.days); expect(n[0]).toEqual({ n: 21, eve: now.days[19] }); expect(n.map(x => x.n)).toEqual([21, 23, 25, 27, 29])
  })
  it('khatma pace and moon drawing', () => {
    expect(khatmaTarget(6236, 1, 30, 15)).toBe(3118); expect(pagesPerPrayer(1, 30)).toBe(5); expect(pagesPerPrayer(2, 30)).toBe(9)
    expect(moonPath(0)).toBe(''); expect(moonPath(0.25)).toContain(' 0 0 0 '); expect(moonPath(0.75)).toContain(' 0 0 1 ')
    expect(dayScore({ fast: true, taraweeh: true, quran: true }, false)).toBeCloseTo(3 / 9)
    expect(dayScore({ adhkar: true }, true)).toBeCloseTo(1 / 7)
  })
})

describe('Ramadan notifications', () => {
  const r = ramadanInfo('2026-12-06')!
  const t = (k: string, v?: any) => k + (v?.n ? ':' + v.n : '')
  const plan = (today: string, profile: any, extra: any = {}) => planPushes({ items: [], events: [], plans: [], progress: [], today, now: new Date(today + 'T00:00:00Z'), idFor: (...p: string[]) => p.join('|'), t,
    profile: { timezone: 'Europe/Paris', quiet_from: '22:00', quiet_to: '07:00', notify_review: false, ...profile }, prayerTimes: () => ({ fajr: '06:30', maghrib: '18:10', isha: '19:40' } as any), ...extra })
  it('suhoor only when enabled, even in quiet hours', () => {
    expect(plan(r.days[2], {}).filter(p => p.tag.startsWith('push-suhoor'))).toHaveLength(0)
    const s = plan(r.days[2], { notify_suhoor: true, suhoor_before: 45 }).filter(p => p.tag.startsWith('push-suhoor'))
    expect(s.length).toBeGreaterThan(0); expect(s[0].fire_at).toBe(r.days[2] + 'T04:45:00.000Z')
  })
  it('odd night reminder at isha, zakat on day 27 unless paid, letter on Eid', () => {
    const q = plan(r.days[19], {}).filter(p => p.tag.startsWith('push-qadr'))
    expect(q[0].title).toContain('rm_qadr_title:21'); expect(q[0].fire_at).toBe(r.days[19] + 'T18:40:00.000Z')
    const z = (paid: boolean) => plan(r.days[25], {}, { ramadan: { hasLetter: () => true, zakatPaid: () => paid } }).filter(p => p.tag.startsWith('push-zakat'))
    expect(z(false)).toHaveLength(1); expect(z(true)).toHaveLength(0)
    const l = plan(r.days[r.days.length - 3], {}, { ramadan: { hasLetter: () => true, zakatPaid: () => true } }).filter(p => p.tag.startsWith('push-letter'))
    expect(l).toHaveLength(1); expect(l[0].fire_at.startsWith(r.eid)).toBe(true)
  })
})
