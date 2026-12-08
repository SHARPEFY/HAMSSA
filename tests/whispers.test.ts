import { describe, it, expect } from 'vitest'
import { morningWhisper, eveningWhisper } from '../src/lib/whispers'
import { planPushes } from '../src/lib/push'

const base = () => ({ items: [] as any[], events: [] as any[], moods: [] as any[], gratitude: [] as any[], notes: [] as any[], progress: [] as any[], prayers: [] as any[] })
const D = '2026-12-10'

describe('smart whispers (computed on device)', () => {
  it('a heavy feeling yesterday → calming whisper', () => {
    const d = base(); d.moods.push({ log_date: '2026-12-09', feelings: ['anxious'], energy: 3 })
    expect(morningWhisper(d, D, 'ar', 'x').kind).toBe('calm')
  })
  it('many heavy days → gentle support suggestion (not diagnosis)', () => {
    const d = base(); for (let i = 1; i <= 6; i++) d.moods.push({ log_date: `2026-12-0${i + 3}`.replace('-0' + (i + 3 > 9 ? '' : ''), '-0'), feelings: ['sad'] })
    d.moods = ['2026-12-04', '2026-12-05', '2026-12-06', '2026-12-07', '2026-12-08', '2026-12-09'].map(x => ({ log_date: x, feelings: ['sad'] }))
    expect(morningWhisper(d, D, 'ar', 'x').kind).toBe('gentle_care')
  })
  it('low energy → low_energy; own priority → quoted priority', () => {
    const d = base(); d.moods.push({ log_date: '2026-12-09', feelings: ['calm'], energy: 1 })
    expect(morningWhisper(d, D, 'ar', 'x').kind).toBe('low_energy')
    const e = base(); e.notes.push({ period_type: 'day', period_key: D, priorities: ['', 'إنهاء التقرير'] })
    const w = morningWhisper(e, D, 'ar', 'x'); expect(w.kind).toBe('priority'); expect(w.text).toContain('إنهاء التقرير')
  })
  it('celebrates yesterday from real records; evening thanks for today', () => {
    const d = base()
    for (let i = 0; i < 3; i++) d.events.push({ item_id: 'i' + i, at_date: '2026-12-09', occurrence_date: '2026-12-09', event: 'done' })
    d.prayers.push({ log_date: '2026-12-09', prayer_key: 'fajr', status: 'done' })
    expect(morningWhisper(d, D, 'ar', 'x').kind).toBe('celebrate')
    const ev = eveningWhisper(d, '2026-12-09', 'fr'); expect(ev.kind).toBe('evening_celebrate'); expect(ev.text).toContain('3')
    expect(eveningWhisper(base(), D, 'ar').kind).toBe('evening_gratitude')
  })
  it('return after a pause', () => {
    const d = base(); d.events.push({ item_id: 'a', at_date: '2026-11-20', event: 'done' })
    expect(morningWhisper(d, D, 'ar', 'x').kind).toBe('return')
  })
  it('is scheduled as morning + evening push jobs (deterministic ids, no duplicates)', () => {
    const plan = planPushes({ items: [], events: [], plans: [], progress: [], profile: { timezone: 'Europe/Paris' }, today: D, now: new Date('2026-12-10T05:00:00Z'), days: 2, idFor: (...p) => p.join('|'), t: k => k, wdata: base(), lang: 'ar', fallback: () => 'همسة' })
    const ids = plan.map(p => p.id)
    expect(ids).toEqual(expect.arrayContaining(['push-whisper|2026-12-10', 'push-evening|2026-12-10', 'push-whisper|2026-12-11', 'push-evening|2026-12-11']))
    expect(new Set(ids).size).toBe(ids.length)
    expect(plan.find(p => p.id === 'push-whisper|2026-12-10')!.fire_at).toBe('2026-12-10T07:30:00.000Z')
  })
})

import { whisperOfDay, WHISPERS_AR } from '../src/content/library'
import { addDays } from '../src/lib/dates'
import { it as it3, expect as expect3 } from 'vitest'
it3('one whisper per day, no repeat until all have been seen', () => {
  const seen = new Set(Array.from({ length: WHISPERS_AR.length }, (_, i) => whisperOfDay(addDays('2026-12-08', i), 'ar').index))
  expect3(seen.size).toBe(WHISPERS_AR.length)
  expect3(whisperOfDay('2026-12-08', 'ar').text).toBe(whisperOfDay('2026-12-08', 'ar').text)
})
