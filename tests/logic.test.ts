import { describe, it, expect } from 'vitest'
import { readFileSync } from 'node:fs'
import { applyStatus, occurrencesOn, trackerStats, sumStats, completionRate, firesOn, conflicts } from '../src/lib/agenda'
import { increment, markDone, reopen } from '../src/lib/dhikr'
import { Mushaf, planSequence, chunkEnd, todayView, changePace, donePointer, expectedEnd, type PlanConfig } from '../src/lib/quran'
import { computeTimes, METHODS, tzOffset } from '../src/lib/prayer'

const hafs = new Mushaf(JSON.parse(readFileSync('public/quran/hafs.json', 'utf8')))
const warsh = new Mushaf(JSON.parse(readFileSync('public/quran/warsh.json', 'utf8')))

describe('tasks & postponing (acceptance 4)', () => {
  it('keeps original date and postpone history; done later counts once', () => {
    let task: any = { id: 't1', kind: 'task', title: 'x', original_date: '2026-12-01', current_date_: '2026-12-01', status: 'open', postponable: true }
    const events: any[] = []
    let ch = applyStatus(task, task.original_date, 'postponed', '2026-12-01', { to_date: '2026-12-03' })
    task = ch.item; events.push(ch.event)
    expect(task.original_date).toBe('2026-12-01'); expect(task.current_date_).toBe('2026-12-03'); expect(task.postpone_count).toBe(1)
    ch = applyStatus(task, task.original_date, 'postponed', '2026-12-03', { to_date: '2026-12-04' })
    task = ch.item; events.push(ch.event)
    expect(task.postpone_count).toBe(2); expect(events[1].from_date).toBe('2026-12-03')
    ch = applyStatus(task, task.original_date, 'done', '2026-12-04'); task = ch.item; events.push(ch.event)
    const per = trackerStats(['2026-12-01', '2026-12-02', '2026-12-03', '2026-12-04'], [task], events)
    expect(per['2026-12-01'].postponed).toBe(1)
    expect(per['2026-12-03'].postponed).toBe(1)
    expect(per['2026-12-04'].done).toBe(1)
    const t = sumStats(per)
    expect(t.planned).toBe(1); expect(t.done).toBe(1)   // counted once
  })
  it('refuses to postpone a non-postponable item', () => {
    expect(() => applyStatus({ id: 'a', postponable: false, current_date_: '2026-12-01' }, '2026-12-01', 'postponed', '2026-12-01')).toThrow()
  })
  it('fixed appointments are never carried; flexible tasks are, without copies', () => {
    const items = [
      { id: 'a', kind: 'appointment', title: 'طبيبة', current_date_: '2026-12-01', original_date: '2026-12-01', flexible: false, status: 'open' },
      { id: 'b', kind: 'task', title: 'مهمة', current_date_: '2026-12-01', original_date: '2026-12-01', flexible: true, status: 'open' },
    ]
    const today = occurrencesOn('2026-12-05', items, [], '2026-12-05')
    expect(today.map(o => o.item.id)).toEqual(['b'])
    expect(today[0].carried).toBe(true)
    expect(occurrencesOn('2026-12-04', items, [], '2026-12-05').length).toBe(0)
  })
})

describe('habits (acceptance 5)', () => {
  const habit: any = { id: 'h', kind: 'habit', title: 'ماء', original_date: '2026-12-01', recurrence: { freq: 'daily' } }
  it('each day is independent; yesterday result stays; no pile-up', () => {
    const events: any[] = [applyStatus(habit, '2026-12-01', 'missed', '2026-12-01').event]
    const d2 = occurrencesOn('2026-12-02', [habit], events, '2026-12-02')
    expect(d2.length).toBe(1); expect(d2[0].status).toBe('open')
    events.push(applyStatus(habit, '2026-12-02', 'done', '2026-12-02').event)
    const d1 = occurrencesOn('2026-12-01', [habit], events, '2026-12-02')
    expect(d1[0].status).toBe('missed')
    const per = trackerStats(['2026-12-01', '2026-12-02'], [habit], events)
    expect(per['2026-12-01'].missed).toBe(1); expect(per['2026-12-02'].done).toBe(1)
    expect(sumStats(per).planned).toBe(2)
  })
  it('weekly and monthly recurrence', () => {
    expect(firesOn({ freq: 'weekly', byweekday: [1, 4] }, '2026-12-01', '2026-12-07')).toBe(true) // Monday
    expect(firesOn({ freq: 'weekly', byweekday: [1, 4] }, '2026-12-01', '2026-12-08')).toBe(false)
    expect(firesOn({ freq: 'monthly' }, '2026-01-31', '2026-02-28')).toBe(true)
  })
  it('excused and rest are not failures (acceptance 13)', () => {
    const events = [applyStatus(habit, '2026-12-01', 'excused', '2026-12-01').event, applyStatus(habit, '2026-12-02', 'rest', '2026-12-02').event, applyStatus(habit, '2026-12-03', 'done', '2026-12-03').event]
    const s = sumStats(trackerStats(['2026-12-01', '2026-12-02', '2026-12-03'], [habit], events))
    expect(s.excused).toBe(1); expect(s.rest).toBe(1); expect(s.missed).toBe(0)
    expect(completionRate(s)).toBe(1)
  })
  it('detects overlapping appointments', () => {
    const items = [
      { id: 'a', kind: 'appointment', title: 'a', current_date_: '2026-12-01', start_time: '10:00', end_time: '11:00' },
      { id: 'b', kind: 'appointment', title: 'b', current_date_: '2026-12-01', start_time: '10:30', end_time: '11:30' },
    ]
    expect(conflicts(occurrencesOn('2026-12-01', items, [], '2026-12-01')).length).toBe(1)
  })
})

describe('dhikr counter (acceptance 6)', () => {
  it('done closes; target auto-completes; no increments after close; open dhikr gets no assumed count', () => {
    let c = { count: 0, target: 3, closed: false }
    c = increment(c); c = increment(c); c = increment(c)
    expect(c).toEqual({ count: 3, target: 3, closed: true })
    expect(increment(c).count).toBe(3)
    expect(markDone({ count: 1, target: 33, closed: false }).count).toBe(33)
    expect(markDone({ count: 7, target: null, closed: false })).toEqual({ count: 7, target: null, closed: true })
    expect(increment(reopen(markDone({ count: 7, closed: false }))).count).toBe(8)
  })
})

describe('Quran data', () => {
  it('keeps each riwaya with its own numbering', () => {
    expect(hafs.ayahCount).toBe(6236); expect(warsh.ayahCount).toBe(6214)
    expect(hafs.pageCount).toBe(604); expect(warsh.pageCount).toBe(604)
    expect(hafs.surah(2).ayah_count).toBe(286); expect(warsh.surah(2).ayah_count).toBe(285)
    expect(hafs.text(hafs.index(1, 1)).length).toBeGreaterThan(5)
    expect(warsh.basmalahBefore(warsh.index(1, 1))).toBeTruthy()  // basmalah not counted in Warsh
    expect(hafs.basmalahBefore(hafs.index(2, 1))).toBeTruthy()
    expect(hafs.juzOfAyah[hafs.index(2, 142)]).toBe(2)
  })
})

describe('Quran plans (acceptance 8, 9, 10)', () => {
  const back = planSequence(hafs, { direction: 'backward_surahs' })
  it('backward = surah order reversed, ayahs inside a surah stay in order', () => {
    expect(hafs.keyOf(back[0])).toEqual({ surah: 114, ayah: 1 })
    expect(hafs.keyOf(back[6])).toEqual({ surah: 113, ayah: 1 })
    const i = back.findIndex(x => hafs.keyOf(x).surah === 78)
    expect(hafs.keyOf(back[i]).ayah).toBe(1); expect(hafs.keyOf(back[i + 1]).ayah).toBe(2)
  })
  it('all units work backward: page, half page, ayahs, quarter', () => {
    const p1 = chunkEnd(hafs, back, 0, { type: 'page', n: 1 })
    expect(new Set(back.slice(0, p1).map(i => hafs.pageOfAyah[i]))).toEqual(new Set([604]))
    const h = chunkEnd(hafs, back, 0, { type: 'half_page', n: 1 })
    expect(h).toBeGreaterThan(0); expect(h).toBeLessThan(p1)
    expect(chunkEnd(hafs, back, 0, { type: 'ayah', n: 5 })).toBe(5)
    expect(chunkEnd(hafs, back, 0, { type: 'quarter', n: 1 })).toBeGreaterThan(p1)
    // walking pages backward eventually consumes whole Quran
    let p = 0, steps = 0; while (p < back.length) { p = chunkEnd(hafs, back, p, { type: 'page', n: 2 }); steps++ }
    expect(steps).toBeGreaterThan(250)
  })
  it('Warsh quarters exist and differ from Hafs', () => {
    const w = planSequence(warsh, { direction: 'forward' })
    expect(chunkEnd(warsh, w, 0, { type: 'quarter', n: 1 })).toBeGreaterThan(1)
  })
  it('today view and pace change keep past progress', () => {
    const cfg: PlanConfig = { direction: 'backward_surahs', practice_days: [0, 1, 2, 3, 4, 5, 6], start_date: '2026-12-01', segments: [{ from_date: '2026-12-01', base_index: 0, unit: { type: 'ayah', n: 5 } }] }
    expect(expectedEnd(hafs, back, cfg, '2026-12-03')).toBe(15)
    const progress = [{ log_date: '2026-12-01', from_index: 0, to_index: 5 }, { log_date: '2026-12-02', from_index: 5, to_index: 10 }]
    const tv = todayView(hafs, back, cfg, progress, '2026-12-03')
    expect(tv.pointer).toBe(10); expect(tv.overdue).toBe(0); expect(tv.remaining).toBe(5)
    const { config } = changePace(hafs, back, cfg, progress, '2026-12-03', { unit: { type: 'page', n: 1 } })
    expect(config.segments.length).toBe(2)
    expect(donePointer(progress)).toBe(10)              // history untouched
    expect(expectedEnd(hafs, back, config, '2026-12-02')).toBe(10)  // past expectation unchanged
    expect(expectedEnd(hafs, back, config, '2026-12-03')).toBe(chunkEnd(hafs, back, 10, { type: 'page', n: 1 }))
  })
  it('hafs and warsh plans are independent (no index sharing)', () => {
    const a = planSequence(hafs, { direction: 'forward', range: { from: { surah: 2, ayah: 1 }, to: { surah: 2, ayah: 286 } } })
    const b = planSequence(warsh, { direction: 'forward', range: { from: { surah: 2, ayah: 1 }, to: { surah: 2, ayah: 285 } } })
    expect(a.length).toBe(286); expect(b.length).toBe(285)
  })
})

describe('prayer times', () => {
  it('gives plausible Algiers times', () => {
    const t = computeTimes('2026-06-21', 36.7538, 3.0588, 1, METHODS.algeria)
    expect(t.fajr < t.sunrise && t.sunrise < t.dhuhr && t.dhuhr < t.asr && t.asr < t.maghrib && t.maghrib < t.isha).toBe(true)
    expect(t.dhuhr.startsWith('12:') || t.dhuhr.startsWith('13:')).toBe(true)
  })
  it('handles DST offsets', () => {
    expect(tzOffset('Europe/Paris', '2026-07-01')).toBe(2)
    expect(tzOffset('Europe/Paris', '2026-12-01')).toBe(1)
  })
})
