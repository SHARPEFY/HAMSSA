// Prayer-anchored time: a task can live "after Asr" instead of "at 15:00" — its clock time moves with the
// prayer times every day and every season. Pure; resolved on the device from the saved location.
import { toMin } from './dates'
import type { PrayerTimes } from './prayer'
import type { Row } from './tables'

export const ANCHORS = ['before_fajr', 'after_fajr', 'duha', 'before_dhuhr', 'after_dhuhr', 'after_asr', 'before_maghrib', 'after_maghrib', 'after_isha'] as const
export type AnchorKey = typeof ANCHORS[number]
export interface Anchor { p: AnchorKey; off?: number }

// base prayer + default offset (minutes)
const BASE: Record<AnchorKey, [keyof PrayerTimes, number]> = {
  before_fajr: ['fajr', -30], after_fajr: ['fajr', 20], duha: ['sunrise', 20], before_dhuhr: ['dhuhr', -30], after_dhuhr: ['dhuhr', 15],
  after_asr: ['asr', 15], before_maghrib: ['maghrib', -40], after_maghrib: ['maghrib', 15], after_isha: ['isha', 20],
}
const hhmm = (m: number) => { m = ((Math.round(m) % 1440) + 1440) % 1440; return `${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}` }

/** Clock time of an anchor on a given day ("HH:MM"), or null without prayer times. */
export function resolveAnchor(a: Anchor | null | undefined, times: PrayerTimes | null | undefined): string | null {
  if (!a || !times || !BASE[a.p]) return null
  const [k, def] = BASE[a.p]
  const base = toMin(times[k] as string)
  return base === null ? null : hhmm(base + (typeof a.off === 'number' ? a.off : def))
}

/** Items with anchored times resolved for `date` (copies; originals untouched). End time keeps the same duration. */
export function resolveItems(items: Row[], times: PrayerTimes | null | undefined): Row[] {
  if (!times) return items
  return items.map(it => {
    if (!it.anchor) return it
    const start = resolveAnchor(it.anchor, times)
    if (!start) return it
    const dur = it.duration_min ?? (toMin(it.end_time) !== null && toMin(it.start_time) !== null ? toMin(it.end_time)! - toMin(it.start_time)! : null)
    return { ...it, start_time: start, end_time: dur && dur > 0 ? hhmm(toMin(start)! + dur) : null, anchored: true }
  })
}

/** The day's windows between prayers (for a day view organised by prayer, not by hours). */
export const WINDOWS = ['night_end', 'fajr', 'duha', 'dhuhr', 'asr', 'maghrib', 'isha'] as const
export type WindowKey = typeof WINDOWS[number]
export function windowOf(time: string | null | undefined, times: PrayerTimes): WindowKey | null {
  const m = toMin(time)
  if (m === null) return null
  const f = toMin(times.fajr)!, s = toMin(times.sunrise)!, d = toMin(times.dhuhr)!, a = toMin(times.asr)!, mg = toMin(times.maghrib)!, i = toMin(times.isha)!
  if (m < f) return 'night_end'
  if (m < s) return 'fajr'
  if (m < d) return 'duha'
  if (m < a) return 'dhuhr'
  if (m < mg) return 'asr'
  if (m < i) return 'maghrib'
  return 'isha'
}
/** Start time of each window (to print "🕌 Asr 14:58" as a section header). */
export function windowStart(w: WindowKey, times: PrayerTimes): string {
  return ({ night_end: '00:00', fajr: times.fajr, duha: times.sunrise, dhuhr: times.dhuhr, asr: times.asr, maghrib: times.maghrib, isha: times.isha } as Record<WindowKey, string>)[w]
}
