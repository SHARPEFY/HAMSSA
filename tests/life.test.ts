import { describe, it, expect } from 'vitest'
import { warmth, nextOccurrence, upcomingDates, ageOf, freshness, powerClean, lowStock, choreShare } from '../src/lib/life'
import { review, examPlan, weightedAverage, neededFor, goldenHours, fitSession, minutesToNextPrayer, timeByProject, krProgress, noteLinks, backlinks, previews } from '../src/lib/learn'
import { toHijri } from '../src/lib/hijri'
import { planPushes } from '../src/lib/push'

describe('family', () => {
  it('warmth fades with the chosen rhythm', () => {
    expect(warmth('2026-12-08', 7, '2026-12-08').warmth).toBe(1)
    expect(warmth('2026-12-01', 7, '2026-12-11')).toMatchObject({ days: 10, overdue: 3 })
    expect(warmth(null, 7, '2026-12-08').overdue).toBe(7)
  })
  it('yearly dates in Gregorian and Hijri', () => {
    expect(nextOccurrence({ id: '1', title: 'x', cal: 'g', month: 3, day: 5 }, '2026-12-08')).toBe('2027-03-05')
    expect(nextOccurrence({ id: '1', title: 'x', cal: 'g', month: 2, day: 29 }, '2027-01-01')).toBe('2027-02-28')
    const h = nextOccurrence({ id: '2', title: 'y', cal: 'h', month: 9, day: 27 }, '2026-12-08')!
    expect(toHijri(h)).toMatchObject({ m: 9, d: 27 })
    const up = upcomingDates([{ id: 'b', title: 'b', cal: 'g', month: 12, day: 10, year: 2016 }], '2026-12-08')
    expect(up[0]).toMatchObject({ inDays: 2, age: 10 })
  })
  it('kids age', () => { expect(ageOf('2019-06-20', '2026-12-08')).toEqual({ y: 7, m: 5 }) })
})

describe('home', () => {
  it('freshness, power clean, low stock, fair share', () => {
    expect(freshness('2026-12-05', 7, '2026-12-08')).toBeCloseTo(4 / 7)
    expect(freshness(null, 7, '2026-12-08')).toBe(0)
    const pick = powerClean([{ id: 'a', minutes: 15, fresh: 0.1 }, { id: 'b', minutes: 20, fresh: 0 }, { id: 'c', minutes: 10, fresh: 0.9 }, { id: 'd', minutes: 10, fresh: 0.5 }], 30)
    expect(pick.map(p => p.id)).toEqual(['b', 'd'])
    expect(lowStock([{ id: 'p', name: 'Riz', qty: 1, min_qty: 2 }, { id: 'q', name: 'Sel', qty: 5, min_qty: 1 }], []).map(x => x.id)).toEqual(['p'])
    expect(lowStock([{ id: 'p', name: 'Riz', qty: 1, min_qty: 2 }], [{ name: 'Riz', checked: false }])).toHaveLength(0)
    expect(choreShare([{ current_date_: '2026-12-02', minutes: 15 }, { current_date_: '2026-12-03', minutes: 20, person_id: 'k' }, { current_date_: '2026-11-30', minutes: 99 }], '2026-12-01')).toEqual({ me: 15, k: 20 })
  })
})

describe('learning engine', () => {
  it('SM-2: good grows the interval, again resets', () => {
    let c = review({}, 'good', '2026-12-08'); expect(c.interval).toBe(1)
    c = review(c, 'good', '2026-12-09'); expect(c.interval).toBe(3)
    c = review(c, 'good', '2026-12-12'); expect(c.interval).toBeGreaterThanOrEqual(7)
    const lapse = review(c, 'again', '2026-12-20'); expect(lapse).toMatchObject({ interval: 1, reps: 0, lapses: 1 }); expect(lapse.ease).toBeLessThan(c.ease)
    expect(previews({}, '2026-12-08').map(p => p.days)).toEqual([1, 1, 1, 1])
  })
  it('reverse exam plan: every unit learnt, spaced reviews, last days = full review', () => {
    const plan = examPlan([{ id: 'u1' }, { id: 'u2', weight: 2 }, { id: 'u3' }], '2026-12-08', '2026-12-20', { finalDays: 2 })
    const learnt = new Set(plan.flatMap(p => p.learn)); expect([...learnt].sort()).toEqual(['u1', 'u2', 'u3'])
    expect(plan.filter(p => p.learn.includes('u2')).length).toBeGreaterThan(plan.filter(p => p.learn.includes('u1')).length)
    const last = plan[plan.length - 1]; expect(last.date).toBe('2026-12-19'); expect(last.review.sort()).toEqual(['u1', 'u2', 'u3'])
    expect(plan.some(p => p.review.includes('u1') && !p.learn.includes('u1') && p.date < '2026-12-18')).toBe(true)
  })
  it('weighted grades and what is needed', () => {
    const rows = [{ value: 14, max: 20, coef: 2 }, { value: 8, max: 10, coef: 1 }]
    expect(weightedAverage(rows)).toBeCloseTo((14 * 2 + 16) / 3)
    expect(neededFor(rows, 3, 15)).toBeCloseTo((15 * 6 - (28 + 16)) / 3)
    expect(weightedAverage([{ value: null, max: 20, coef: 1 }])).toBeNull()
  })
  it('focus: golden hours, prayer-aware length, time & earnings', () => {
    const s = [{ start_time: '09:10', quality: 5, minutes: 25 }, { start_time: '09:40', quality: 4, minutes: 25 }, { start_time: '15:00', quality: 2, minutes: 25 }, { start_time: '15:30', quality: 2, minutes: 25 }]
    expect(goldenHours(s)[0]).toMatchObject({ hour: 9, avg: 4.5 })
    const pt = { fajr: '06:40', sunrise: '08:10', dhuhr: '12:50', asr: '15:00', maghrib: '17:20', isha: '18:50' } as any
    expect(minutesToNextPrayer(12 * 60 + 30, pt)).toBe(20)
    expect(fitSession(50, 20)).toEqual({ minutes: 17, cut: true }); expect(fitSession(25, 60)).toEqual({ minutes: 25, cut: false })
    const tp = timeByProject([{ parent_id: 'p', minutes: 90, current_date_: '2026-12-05' }], [{ id: 'p', rate: 2000 }], '2026-12-01')
    expect(tp.get('p')).toEqual({ minutes: 90, earnings: 3000 })
  })
  it('OKR and linked notes', () => {
    expect(krProgress({ start: 0, target: 10, current: 4 })).toBeCloseTo(0.4)
    expect(noteLinks('voir [[Photosynthèse]] et [[ الخلية ]]')).toEqual(['Photosynthèse', 'الخلية'])
    expect(backlinks('photosynthèse', [{ id: 'a', body: 'cf [[Photosynthèse]]' }, { id: 'b', body: 'rien' }]).map(n => n.id)).toEqual(['a'])
  })
})

describe('family & kids notifications', () => {
  const base = { items: [], events: [], plans: [], progress: [], today: '2026-12-08', now: new Date('2026-12-08T00:00:00Z'), idFor: (...p: string[]) => p.join('|'), t: (k: string) => k, profile: { timezone: 'Europe/Paris', notify_review: false, quiet_from: '22:00', quiet_to: '07:00' } }
  it('birthday eve + day, who is waiting, homework due tomorrow', () => {
    const out = planPushes({ ...base, life: { dates: [{ id: 'd1', title: 'عيد ميلاد', cal: 'g', month: 12, day: 10, personName: 'سارة' }], overdue: ['أمي'], homework: [{ id: 'h', title: 'تمارين ص 12', current_date_: '2026-12-09' }] } })
    expect(out.filter(p => p.tag.startsWith('ydate')).map(p => p.fire_at)).toEqual(['2026-12-09T18:00:00.000Z', '2026-12-10T08:00:00.000Z'])
    expect(out.find(p => p.tag.startsWith('silah'))?.body).toBe('أمي')
    expect(out.find(p => p.tag.startsWith('hw'))?.fire_at).toBe('2026-12-08T17:00:00.000Z')
  })
})
