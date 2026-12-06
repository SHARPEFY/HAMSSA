// Ramadan mode — pure helpers (dates from the Umm al-Qura calendar + the user's ±days offset).
import { addDays, diffDays } from './dates'
import { toHijri } from './hijri'

export type RamadanPhase = 'before' | 'prep' | 'ramadan' | 'eid' | 'after'
export interface RamadanInfo { phase: RamadanPhase; hYear: number; days: string[]; eid: string; day: number | null; daysLeft: number }

const cache = new Map<string, string[]>()
/** Gregorian dates of Ramadan for Hijri year `hy`, found by scanning around an anchor date. */
export function ramadanDates(hy: number, anchor: string, off = 0): string[] {
  const k = `${hy}|${off}`
  if (cache.has(k)) return cache.get(k)!
  const h = toHijri(anchor, off)
  if (!h) return []
  // rough distance (in days) from anchor to 1 Ramadan of hy, then scan ±20 days
  const approx = Math.round(((hy - h.y) * 12 + (9 - h.m)) * 29.53 - (h.d - 1))
  const out: string[] = []
  for (let i = approx - 20; i <= approx + 50; i++) {
    const d = addDays(anchor, i); const x = toHijri(d, off)
    if (x && x.y === hy && x.m === 9) out.push(d)
    else if (out.length) break
  }
  cache.set(k, out)
  return out
}

/** Where `date` sits relative to this year's (or the next) Ramadan. */
export function ramadanInfo(date: string, off = 0): RamadanInfo | null {
  const h = toHijri(date, off)
  if (!h) return null
  const hy = h.m <= 9 ? h.y : (h.m === 10 && h.d <= 3 ? h.y : h.y + 1)
  const days = ramadanDates(hy, date, off)
  if (!days.length) return null
  const eid = addDays(days[days.length - 1], 1)
  const idx = days.indexOf(date)
  if (idx >= 0) return { phase: 'ramadan', hYear: hy, days, eid, day: idx + 1, daysLeft: days.length - idx - 1 }
  if (date >= eid && diffDays(eid, date) <= 2) return { phase: 'eid', hYear: hy, days, eid, day: null, daysLeft: 0 }
  const left = diffDays(date, days[0])
  return { phase: left <= 30 ? 'prep' : 'before', hYear: hy, days, eid, day: null, daysLeft: left }
}

/** Odd nights of the last ten: night N begins at maghrib of the day before Ramadan day N. */
export function oddNights(days: string[]) {
  return [21, 23, 25, 27, 29].filter(n => n <= days.length).map(n => ({ n, eve: days[n - 2] }))
}

/** Khatma pace: how many ayat should be read by the end of `dayN` for `khatmas` complete readings. */
export function khatmaTarget(totalAyat: number, khatmas: number, daysInMonth: number, dayN: number) {
  return Math.round((totalAyat * khatmas * Math.min(dayN, daysInMonth)) / daysInMonth)
}
/** Pages per prayer (5 prayers/day) for `khatmas` readings over the month. */
export const pagesPerPrayer = (khatmas: number, days: number, pages = 604) => Math.ceil((pages * khatmas) / (days * 5))

/** SVG path of the lit part of a moon of radius r centred at (r, r), illuminated fraction f ∈ [0,1]. */
export function moonPath(f: number, r = 12) {
  f = Math.max(0, Math.min(1, f))
  if (f >= 0.999) return `M ${r} 0 A ${r} ${r} 0 1 1 ${r} ${2 * r} A ${r} ${r} 0 1 1 ${r} 0 Z`
  if (f <= 0.001) return ''
  const rx = Math.abs(1 - 2 * f) * r
  return `M ${r} 0 A ${r} ${r} 0 0 1 ${r} ${2 * r} A ${rx} ${r} 0 0 ${f < 0.5 ? 0 : 1} ${r} 0 Z`
}

/** Daily Ramadan deeds. 'auto' ones are also detected from records elsewhere in the app. */
export const DEEDS = ['fast', 'taraweeh', 'quran', 'adhkar', 'iftar_dua', 'sadaqa', 'tafteer', 'rahim', 'qiyam'] as const
export type Deed = typeof DEEDS[number]
/** When the user is excused from fasting/prayer: worship that stays open to her. */
export const EXCUSED_DEEDS = ['adhkar', 'iftar_dua', 'sadaqa', 'tafteer', 'rahim', 'listen', 'learn'] as const

export function dayScore(done: Record<string, boolean>, excused: boolean) {
  const list: readonly string[] = excused ? EXCUSED_DEEDS : DEEDS
  const n = list.filter(k => done[k]).length
  return list.length ? n / list.length : 0
}
