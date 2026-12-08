// Women's health — cycle, ovulation, trying to conceive, pregnancy, postpartum. Pure, on-device.
// Every estimate is an ESTIMATE from her own records (never contraception, never a diagnosis); the UI says so.
import { addDays, diffDays } from './dates'
import type { Row } from './tables'

const live = (r: Row) => !r.deleted_at
export const LUTEAL = 14            // average luteal phase length (days)

/** First day of each period (a period day not preceded by a period day within 2 days). */
export function periodStarts(cycle: Row[]): string[] {
  const days = [...new Set(cycle.filter(c => live(c) && c.flow === 'period').map(c => c.log_date as string))].sort()
  const set = new Set(days)
  return days.filter(d => !set.has(addDays(d, -1)) && !set.has(addDays(d, -2)))
}
/** Length (days) of each logged period. */
export function periodLengths(cycle: Row[]): number[] {
  const set = new Set(cycle.filter(c => live(c) && c.flow === 'period').map(c => c.log_date as string))
  return periodStarts(cycle).map(s => { let n = 0; while (set.has(addDays(s, n)) || set.has(addDays(s, n + 1))) n++; return Math.max(1, n) })
}
const median = (a: number[]) => { const s = [...a].sort((x, y) => x - y); const m = Math.floor(s.length / 2); return s.length % 2 ? s[m] : Math.round((s[m - 1] + s[m]) / 2) }

export interface CycleStats { starts: string[]; lengths: number[]; avg: number | null; periodLen: number; irregular: boolean; spread: number | null; count: number }
export function cycleStats(cycle: Row[], fallbackLen?: number): CycleStats {
  const starts = periodStarts(cycle)
  const lengths = starts.slice(1).map((s, i) => diffDays(starts[i], s)).filter(g => g >= 15 && g <= 60).slice(-8)
  const avg = lengths.length >= 2 ? median(lengths) : (fallbackLen || (lengths.length === 1 ? lengths[0] : null))
  const pl = periodLengths(cycle).slice(-6)
  const spread = lengths.length >= 3 ? Math.max(...lengths) - Math.min(...lengths) : null
  return { starts, lengths, avg, periodLen: pl.length ? median(pl) : 5, irregular: (spread !== null && spread > 9) || lengths.some(l => l < 21 || l > 35), spread, count: lengths.length }
}

export interface Prediction { start: string; end: string; ovulation: string; fertileFrom: string; fertileTo: string }
/** Next `n` cycles from the last start: ovulation ≈ next start − 14; fertile window = ovulation −5 … +1. */
export function predict(stats: CycleStats, n = 3): Prediction[] {
  if (!stats.avg || !stats.starts.length) return []
  const out: Prediction[] = []
  let s = stats.starts[stats.starts.length - 1]          // current cycle first, then the next n
  for (let i = 0; i <= n; i++) {
    const ov = addDays(s, stats.avg - LUTEAL)
    out.push({ start: s, end: addDays(s, stats.periodLen - 1), ovulation: ov, fertileFrom: addDays(ov, -5), fertileTo: addDays(ov, 1) })
    s = addDays(s, stats.avg)
  }
  return out
}
export type Phase = 'period' | 'predicted_period' | 'fertile' | 'ovulation' | 'follicular' | 'luteal' | 'unknown'
/** Phase of a date + cycle day (1 = first day of period). */
export function phaseOf(date: string, stats: CycleStats, logged: Set<string>): { phase: Phase; day: number | null; nextPeriod: string | null } {
  if (logged.has(date)) { const s = [...stats.starts].reverse().find(x => x <= date); return { phase: 'period', day: s ? diffDays(s, date) + 1 : 1, nextPeriod: stats.avg && s ? addDays(s, stats.avg) : null } }
  const preds = predict(stats, 6)
  for (const p of preds) {
    const nextStart = addDays(p.start, stats.avg!)
    if (date >= p.start && date < nextStart) {
      const day = diffDays(p.start, date) + 1
      const isPast = p.start === stats.starts[stats.starts.length - 1]
      const phase: Phase = !isPast && date <= p.end ? 'predicted_period' : date === p.ovulation ? 'ovulation' : date >= p.fertileFrom && date <= p.fertileTo ? 'fertile' : date < p.fertileFrom ? 'follicular' : 'luteal'
      return { phase, day, nextPeriod: nextStart }
    }
  }
  return { phase: 'unknown', day: null, nextPeriod: null }
}

/** Basal temperature shift: first day of 3 temps ≥ 0.2°C above the max of the previous 6 → ovulation likely the day before. */
export function bbtShift(cycle: Row[], from: string): string | null {
  const t = cycle.filter(c => live(c) && c.log_date >= from && c.bbt).map(c => ({ d: c.log_date as string, v: Number(c.bbt) })).sort((a, b) => a.d.localeCompare(b.d))
  for (let i = 6; i + 2 < t.length; i++) {
    const base = Math.max(...t.slice(i - 6, i).map(x => x.v))
    if (t[i].v >= base + 0.2 && t[i + 1].v >= base + 0.2 && t[i + 2].v >= base + 0.2) return addDays(t[i].d, -1)
  }
  return null
}

// ───────────── pregnancy ─────────────
export const dueFromLmp = (lmp: string) => addDays(lmp, 280)
export const lmpFromDue = (due: string) => addDays(due, -280)
export function gestation(lmp: string, today: string) {
  const days = Math.max(0, diffDays(lmp, today))
  const weeks = Math.floor(days / 7)
  return { days, weeks, rem: days % 7, trimester: weeks < 14 ? 1 : weeks < 28 ? 2 : 3, daysLeft: diffDays(today, dueFromLmp(lmp)), progress: Math.min(1, days / 280) }
}
/** Usual check-ups by week (to discuss with her doctor/midwife — practices vary by country). */
export const PREG_CHECKS: { from: number; to: number; k: string }[] = [
  { from: 6, to: 10, k: 'pc_first_visit' }, { from: 11, to: 14, k: 'pc_t1_scan' }, { from: 20, to: 22, k: 'pc_morpho' },
  { from: 24, to: 28, k: 'pc_glucose' }, { from: 30, to: 34, k: 'pc_t3_scan' }, { from: 36, to: 40, k: 'pc_weekly' },
]
/** Contractions: average interval/duration of the last hour (both in seconds). */
export function contractionStats(list: { start: number; end: number }[], now = Date.now()) {
  const last = list.filter(c => c.start >= now - 3600_000)
  if (last.length < 2) return null
  const intervals = last.slice(1).map((c, i) => (c.start - last[i].start) / 1000)
  const durations = last.map(c => (c.end - c.start) / 1000)
  const avg = (a: number[]) => Math.round(a.reduce((x, y) => x + y, 0) / a.length)
  const interval = avg(intervals), duration = avg(durations)
  return { count: last.length, interval, duration, rule511: interval <= 300 && duration >= 60 && last.length >= 6 }
}
// ───────────── postpartum ─────────────
export const NIFAS_MAX = 40
export function postpartum(birth: string, today: string) { const d = diffDays(birth, today); return { day: d + 1, weeks: Math.floor(d / 7), checkup: d >= 35 && d <= 56 } }
/** Next breast to offer (alternate from the last feed). */
export const nextSide = (feeds: Row[]) => { const l = [...feeds].filter(live).sort((a, b) => String(b.at).localeCompare(String(a.at)))[0]; return l?.side === 'left' ? 'right' : l?.side === 'right' ? 'left' : null }
