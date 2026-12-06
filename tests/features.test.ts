import { describe, it, expect } from 'vitest'
import { angleDiff, compassPoint, headingFromEvent, qiblaBearing, distanceToKaaba } from '../src/lib/qibla'
import { periodReview, reviewInsights, isEmptyReview } from '../src/lib/review'
import { duaMoment, planPushes } from '../src/lib/push'
import { weekDays } from '../src/lib/dates'

describe('qibla', () => {
  it('known bearings (±1°)', () => {
    expect(Math.abs(qiblaBearing(48.8566, 2.3522) - 119.2)).toBeLessThan(1)     // Paris
    expect(Math.abs(qiblaBearing(40.7128, -74.006) - 58.5)).toBeLessThan(1)     // New York
    expect(Math.abs(qiblaBearing(-6.2088, 106.8456) - 295.1)).toBeLessThan(1)   // Jakarta
    expect(compassPoint(qiblaBearing(36.7538, 3.0588))).toBe('e')               // Algiers ≈ east-south-east
    expect(Math.round(distanceToKaaba(48.8566, 2.3522) / 100)).toBe(45)         // ≈ 4500 km
  })
  it('heading from sensors and turn direction', () => {
    expect(headingFromEvent({ alpha: 90, absolute: true })).toBe(270)
    expect(headingFromEvent({ alpha: 90, absolute: false })).toBeNull()            // relative-only → not a compass
    expect(headingFromEvent({ alpha: 0, webkitCompassHeading: 45 })).toBe(45)      // iOS
    expect(angleDiff(10, 350)).toBe(20); expect(angleDiff(350, 10)).toBe(-20); expect(angleDiff(180, 0)).toBe(180)
  })
})

const empty = () => ({ items: [] as any[], events: [] as any[], moods: [] as any[], journal: [] as any[], progress: [] as any[], prayers: [] as any[], dhikr: [] as any[], duas: [] as any[] })

describe('weekly review (from records only)', () => {
  const days = weekDays('2026-12-10') // Sat 5 → Fri 11
  it('empty week is empty', () => { expect(isEmptyReview(periodReview(days, '2026-12-11', empty()))).toBe(true) })
  it('counts prayers (excused not counted against), quran, gratitude, answered duas, steadiest habit', () => {
    const d = empty()
    d.items.push({ id: 'h1', title: 'مشي', recurrence: { freq: 'daily' }, original_date: '2026-12-01', kind: 'habit' })
    for (const x of days.slice(0, 5)) d.events.push({ item_id: 'h1', at_date: x, occurrence_date: x, event: 'done', created_at: x })
    for (const k of ['fajr', 'dhuhr', 'asr', 'maghrib', 'isha']) d.prayers.push({ log_date: '2026-12-07', prayer_key: k, status: 'done' })
    for (const k of ['fajr', 'dhuhr']) d.prayers.push({ log_date: '2026-12-08', prayer_key: k, status: 'excused' })
    d.prayers.push({ log_date: '2026-12-08', prayer_key: 'fast', status: 'done' })
    d.progress.push({ log_date: '2026-12-07', from_index: 0, to_index: 20 })
    d.journal.push({ kind: 'gratitude', day: '2026-12-07', body: 'صحة أمي\nفنجان قهوة' })
    d.duas.push({ category: 'dua', text_ar: 'اللهم وظيفة', added_on: '2026-11-01', answered_at: '2026-12-09' })
    d.moods.push({ log_date: '2026-12-07', feelings: ['calm'], energy: 4 })
    const r = periodReview(days, '2026-12-11', d)
    expect(r.prayers).toEqual({ done: 5, possible: 7 * 5 - 2 })
    expect(r.fasts).toBe(1); expect(r.quran.ayat).toBe(20)
    expect(r.gratitude.highlights).toEqual(['صحة أمي', 'فنجان قهوة'])
    expect(r.duas.answered).toEqual(['اللهم وظيفة'])
    expect(r.habits.best?.title).toBe('مشي'); expect(r.habits.best?.done).toBe(5)
    expect(r.bestDay).toBe('2026-12-07')
    expect(reviewInsights(r).map(i => i.k)).toContain('ins_best_habit')
  })
  it('future days are not counted', () => {
    const r = periodReview(days, '2026-12-07', empty()); expect(r.days).toBe(3); expect(r.prayers.possible).toBe(15)
  })
})

describe('dua & review notifications', () => {
  const t = (k: string) => k
  const base = { items: [], events: [], plans: [], progress: [], today: '2026-12-06', now: new Date('2026-12-06T08:00:00Z'), idFor: (...p: string[]) => p.join('|'), t }
  const profile = { timezone: 'Europe/Paris', quiet_from: '22:00', quiet_to: '07:00' }
  it('Friday = moment of answer', () => { expect(duaMoment('2026-12-11', 0)).toBe('friday'); expect(duaMoment('2026-12-10', 0)).toBeNull() })
  it('dua reminder only with open duas, one hour before maghrib, with the dua text', () => {
    const none = planPushes({ ...base, profile, duas: [] }).filter(p => p.tag.startsWith('dua'))
    expect(none).toHaveLength(0)
    const duas = [{ id: 'a', category: 'dua', text_ar: 'اللهم اشفِ أمي' }, { id: 'b', category: 'dua', text_ar: 'مستجابة', answered_at: '2026-12-01' }]
    const out = planPushes({ ...base, profile, duas, prayerTimes: () => ({ maghrib: '17:00' } as any) }).filter(p => p.tag.startsWith('dua'))
    expect(out).toHaveLength(1)
    expect(out[0].fire_at).toBe('2026-12-11T15:00:00.000Z')   // 16:00 Paris = 15:00 UTC
    expect(out[0].body).toBe('اللهم اشفِ أمي'); expect(out[0].url).toContain('/worship/duas')
    expect(planPushes({ ...base, profile: { ...profile, notify_duas: false }, duas }).filter(p => p.tag.startsWith('dua'))).toHaveLength(0)
  })
  it('weekly review on the last day of the week (Friday), opens the week', () => {
    const r = planPushes({ ...base, profile }).filter(p => p.tag.startsWith('review'))
    expect(r).toHaveLength(1); expect(r[0].fire_at).toBe('2026-12-11T19:00:00.000Z'); expect(r[0].url).toBe('/#/week/2026-12-11')
    const m = planPushes({ ...base, today: '2026-12-28', now: new Date('2026-12-28T08:00:00Z'), profile }).filter(p => p.tag.startsWith('review'))
    expect(m.map(x => x.url)).toEqual(['/#/month/2026-12-31', '/#/week/2027-01-01'])
  })
})
