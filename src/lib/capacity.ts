// "ميزان الأيام": how full a day is (load) versus how much the person can carry that day (capacity).
// Capacity bends with HER life — fasting, the expected days of her period, her usual energy on that weekday,
// last night's sleep. Everything is computed on the device from her own records; reasons are always shown.
import { addDays, diffDays, toMin, weekday } from './dates'
import { fastingInfo } from './hijri'
import type { Occurrence } from './agenda'
import type { Row } from './tables'

export interface DayBalance { load: number; cap: number; ratio: number; level: 'light' | 'ok' | 'full' | 'over'; reasons: { k: string; v?: any }[] }

/** Minutes a day's open occurrences ask for (duration if known; defaults by kind). */
export function dayLoad(occs: Occurrence[]): number {
  let m = 0
  for (const o of occs) {
    if (o.status === 'cancelled' || o.status === 'excused' || o.status === 'rest') continue
    const it = o.item
    const s = toMin(it.start_time), e = toMin(it.end_time)
    const dur = it.duration_min ?? (s !== null && e !== null && e > s ? e - s : it.kind === 'appointment' ? 60 : it.recurrence ? 15 : 30)
    m += dur * (it.priority === 'critical' ? 1.2 : 1)
  }
  return Math.round(m)
}

/** Predicted period days from the user's own logged period starts (average cycle; needs ≥2 cycles). */
export function predictedPeriodDays(cycleDays: Row[], from: string, to: string): Set<string> {
  const period = cycleDays.filter(c => !c.deleted_at && c.flow === 'period').map(c => c.log_date as string).sort()
  const set = new Set(period)
  const starts = period.filter(d => !set.has(addDays(d, -1)) && !set.has(addDays(d, -2)))
  const out = new Set<string>()
  if (starts.length < 3) return out
  const gaps = starts.slice(1).map((d, i) => diffDays(starts[i], d)).filter(g => g >= 20 && g <= 45)
  if (gaps.length < 2) return out
  const avg = Math.round(gaps.reduce((a, b) => a + b, 0) / gaps.length)
  let next = addDays(starts[starts.length - 1], avg)
  for (let guard = 0; next <= to && guard < 24; guard++, next = addDays(next, avg)) {
    for (let i = 0; i < 3; i++) { const d = addDays(next, i); if (d >= from && d <= to) out.add(d) }
  }
  return out
}

export interface CapacityCtx { base: number; hijriOffset: number; fasts: Set<string>; period: Set<string>; energyByWeekday: Record<number, number>; sleep: Record<string, number> }

/** Build context once for a range (cheap per-day lookups afterwards). */
export function capacityContext(p: { profile: Row; moods: Row[]; cycle: Row[]; prayers: Row[]; health: Row[]; from: string; to: string; today: string; useCycle: boolean }): CapacityCtx {
  const since = addDays(p.today, -70)
  const en: Record<number, number[]> = {}
  for (const m of p.moods) if (!m.deleted_at && m.log_date >= since && Number(m.energy) > 0) (en[weekday(m.log_date)] ||= []).push(Number(m.energy))
  const energyByWeekday: Record<number, number> = {}
  for (const [w, list] of Object.entries(en)) if (list.length >= 3) energyByWeekday[Number(w)] = list.reduce((a, b) => a + b, 0) / list.length
  const sleep: Record<string, number> = {}
  for (const h of p.health) if (!h.deleted_at && h.kind === 'sleep' && h.value != null) sleep[h.log_date] = Number(h.value)
  return {
    base: Number(p.profile.daily_capacity_min || 240), hijriOffset: Number(p.profile.hijri_offset || 0),
    fasts: new Set(p.prayers.filter(x => !x.deleted_at && x.prayer_key === 'fast' && x.status === 'done').map(x => x.log_date)),
    period: p.useCycle ? predictedPeriodDays(p.cycle, p.from, p.to) : new Set(), energyByWeekday, sleep,
  }
}

export function dayCapacity(date: string, ctx: CapacityCtx): { cap: number; reasons: { k: string; v?: any }[] } {
  let cap = ctx.base; const reasons: { k: string; v?: any }[] = []
  const f = fastingInfo(date, ctx.hijriOffset)
  if (ctx.fasts.has(date) || f.some(r => r.key === 'ramadan')) { cap *= 0.8; reasons.push({ k: 'cap_fasting' }) }
  if (ctx.period.has(date)) { cap *= 0.75; reasons.push({ k: 'cap_period' }) }
  const e = ctx.energyByWeekday[weekday(date)]
  if (e !== undefined && e <= 2.6) { cap *= 0.85; reasons.push({ k: 'cap_low_energy_day', v: { e: Math.round(e * 10) / 10 } }) }
  else if (e !== undefined && e >= 4) { cap *= 1.1; reasons.push({ k: 'cap_high_energy_day' }) }
  const s = ctx.sleep[addDays(date, -1)] ?? ctx.sleep[date]
  if (s !== undefined && s > 0 && s < 6) { cap *= 0.85; reasons.push({ k: 'cap_short_sleep', v: { h: s } }) }
  return { cap: Math.round(cap), reasons }
}

export function balance(occs: Occurrence[], date: string, ctx: CapacityCtx): DayBalance {
  const load = dayLoad(occs), { cap, reasons } = dayCapacity(date, ctx)
  const ratio = cap ? load / cap : 0
  return { load, cap, ratio, level: ratio < 0.5 ? 'light' : ratio <= 0.9 ? 'ok' : ratio <= 1.1 ? 'full' : 'over', reasons }
}

export interface Move { item: Row; from: string; to: string; minutes: number }
/**
 * Gentle rebalance: from overloaded days (≥ today), move flexible, postponable, non-critical one-off tasks
 * (never appointments, habits, or items with a fixed clock time) to the lightest later day in the range.
 */
export function proposeRebalance(days: string[], occByDay: Record<string, Occurrence[]>, ctx: CapacityCtx, today: string): Move[] {
  const range = days.filter(d => d >= today)
  const load: Record<string, number> = {}, cap: Record<string, number> = {}
  for (const d of range) { load[d] = dayLoad(occByDay[d] || []); cap[d] = dayCapacity(d, ctx).cap }
  const moves: Move[] = []
  for (const d of range) {
    const movable = (occByDay[d] || []).filter(o => o.status === 'open' && !o.item.recurrence && o.item.kind !== 'appointment' && o.item.flexible !== false
      && o.item.postponable !== false && o.item.priority !== 'critical' && !o.item.start_time && !o.carried)
      .sort((a, b) => (b.item.priority === 'low' ? 1 : 0) - (a.item.priority === 'low' ? 1 : 0))
    for (const o of movable) {
      if (load[d] <= cap[d] * 1.0) break
      const mins = dayLoad([o])
      const target = range.filter(x => x > d && load[x] + mins <= cap[x] * 0.9).sort((a, b) => load[a] / cap[a] - load[b] / cap[b])[0]
      if (!target) continue
      moves.push({ item: o.item, from: d, to: target, minutes: mins })
      load[d] -= mins; load[target] += mins
    }
  }
  return moves
}
