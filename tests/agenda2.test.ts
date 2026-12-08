import { describe, it, expect } from 'vitest'
import { resolveAnchor, resolveItems, windowOf } from '../src/lib/anchors'
import { occurrencesOn } from '../src/lib/agenda'
import { balance, capacityContext, predictedPeriodDays, proposeRebalance, dayLoad } from '../src/lib/capacity'
import { extractMentions, extractTags, onThisDay, mirror, isSealed, daySnapshot } from '../src/lib/journal'
import { planPushes } from '../src/lib/push'
import { addDays } from '../src/lib/dates'

const PT = { fajr: '06:40', sunrise: '08:10', dhuhr: '12:50', asr: '15:00', maghrib: '17:20', isha: '18:50' } as any
const PT_SUMMER = { fajr: '04:00', sunrise: '05:50', dhuhr: '13:40', asr: '17:40', maghrib: '21:30', isha: '23:00' } as any

describe('prayer-anchored tasks', () => {
  it('resolve to clock time and follow the season', () => {
    expect(resolveAnchor({ p: 'after_asr' }, PT)).toBe('15:15')
    expect(resolveAnchor({ p: 'after_asr' }, PT_SUMMER)).toBe('17:55')
    expect(resolveAnchor({ p: 'before_fajr', off: -60 }, PT)).toBe('05:40')
    expect(resolveAnchor({ p: 'after_asr' }, null)).toBeNull()
  })
  it('appear in the agenda with the resolved time and keep duration', () => {
    const it = { id: 'a', kind: 'task', title: 'ورد', anchor: { p: 'after_maghrib' }, duration_min: 30, current_date_: '2026-12-08', original_date: '2026-12-08' }
    const occ = occurrencesOn('2026-12-08', [it], [], '2026-12-08', false, () => PT)
    expect(occ[0].item.start_time).toBe('17:35'); expect(occ[0].item.end_time).toBe('18:05'); expect(occ[0].item.anchored).toBe(true)
    expect(resolveItems([it], PT)[0]).not.toBe(it)
    expect(windowOf('17:35', PT)).toBe('maghrib'); expect(windowOf('05:00', PT)).toBe('night_end'); expect(windowOf('10:00', PT)).toBe('duha')
  })
  it('reminders use the anchored time', () => {
    const it = { id: 'a', kind: 'task', title: 'ورد', anchor: { p: 'after_asr' }, reminder: 0, current_date_: '2026-12-09', original_date: '2026-12-09' }
    const out = planPushes({ items: [it], events: [], plans: [], progress: [], profile: { timezone: 'Europe/Paris', notify_review: false }, today: '2026-12-08', now: new Date('2026-12-08T00:00:00Z'), idFor: (...p: string[]) => p.join('|'), t: k => k, prayerTimes: () => PT })
      .filter(p => p.tag.startsWith('item-'))
    expect(out[0].fire_at).toBe('2026-12-09T14:15:00.000Z')
  })
})

describe('balance of days', () => {
  const ctx0 = (extra: any = {}) => capacityContext({ profile: { daily_capacity_min: 240 }, moods: [], cycle: [], prayers: [], health: [], from: '2026-12-01', to: '2026-12-31', today: '2026-12-08', useCycle: true, ...extra })
  it('fasting and short sleep reduce capacity, with reasons', () => {
    const ctx = ctx0({ prayers: [{ log_date: '2026-12-10', prayer_key: 'fast', status: 'done' }], health: [{ log_date: '2026-12-09', kind: 'sleep', value: 5 }] })
    const b = balance([], '2026-12-10', ctx)
    expect(b.cap).toBe(Math.round(240 * 0.8 * 0.85)); expect(b.reasons.map(r => r.k)).toEqual(['cap_fasting', 'cap_short_sleep'])
  })
  it('predicts period days from her own cycles', () => {
    const cyc = ['2026-09-01', '2026-09-29', '2026-10-27', '2026-11-24'].flatMap(s => [0, 1, 2, 3].map(i => ({ log_date: addDays(s, i), flow: 'period' })))
    const p = predictedPeriodDays(cyc, '2026-12-01', '2026-12-31')
    expect([...p]).toEqual(['2026-12-22', '2026-12-23', '2026-12-24'])
  })
  it('rebalance moves only flexible one-off tasks to lighter days', () => {
    const mk = (id: string, extra: any = {}) => ({ item: { id, kind: 'task', title: id, duration_min: 90, priority: 'normal', ...extra }, date: '2026-12-08', occurrenceDate: '2026-12-08', status: 'open' as const })
    const occByDay: any = { '2026-12-08': [mk('a'), mk('b'), mk('c'), mk('appt', { kind: 'appointment' }), mk('h', { recurrence: { freq: 'daily' } })], '2026-12-09': [], '2026-12-10': [mk('x')] }
    expect(dayLoad(occByDay['2026-12-08'])).toBe(450)
    const moves = proposeRebalance(['2026-12-08', '2026-12-09', '2026-12-10'], occByDay, ctx0(), '2026-12-08')
    expect(moves.map(m => m.item.id)).toEqual(['a', 'b', 'c']); expect(moves.map(m => m.to)).toEqual(['2026-12-09', '2026-12-09', '2026-12-10']); expect(moves.every(m => m.to > m.from)).toBe(true)
  })
})

describe('journal intelligence', () => {
  const people = [{ id: 'p1', name: 'أمي' }, { id: 'p2', name: 'أم علي' }]
  it('mentions and tags', () => {
    expect(extractMentions('اتصلت بـ @أم علي ثم @أمي', people).sort()).toEqual(['p1', 'p2'])
    expect(extractTags('يوم #العمل طويل و#travail_lourd')).toEqual(['العمل', 'travail_lourd'])
  })
  it('on this day: Gregorian and Hijri, capsules stay hidden', () => {
    const e = [{ id: '1', day: '2025-12-08', body: 'a' }, { id: '2', day: '2025-12-19', body: 'b' }, { id: '3', day: '2025-12-08', body: 'c', template: 'capsule', unlock_on: '2027-01-01' }]
    const r = onThisDay(e, '2026-12-08')
    expect(r.greg.map(x => x.id)).toEqual(['1'])
    expect(r.hijri.map(x => x.id)).toEqual(['2'])   // ≈ 354/355 days earlier = same Hijri day
    expect(isSealed(e[2], '2026-12-08')).toBe(true)
  })
  it('mirror: topic written about on heavier days (needs enough samples)', () => {
    const entries = Array.from({ length: 8 }, (_, i) => ({ id: String(i), day: `2026-11-0${i + 1}`, body: i < 4 ? 'ضغط #العمل' : 'نزهة #البحر', tone: i < 4 ? -1 : 1 }))
    const m = mirror(entries, [], [], [], [], '2026-12-08')
    expect(m.find(l => l.key === 'العمل')?.dir).toBe('heavier'); expect(m.find(l => l.key === 'البحر')?.dir).toBe('lighter')
  })
  it('snapshot of the day', () => {
    const s = daySnapshot('2026-12-08', { moods: [{ log_date: '2026-12-08', feelings: ['calm'], energy: 4 }], prayers: [{ log_date: '2026-12-08', prayer_key: 'fajr', status: 'done' }], events: [{ at_date: '2026-12-08', event: 'done' }] })
    expect(s).toMatchObject({ feelings: ['calm'], energy: 4, prayers: 1, done: 1, fast: false }); expect(s.hijri?.y).toBe(1448)
  })
})
