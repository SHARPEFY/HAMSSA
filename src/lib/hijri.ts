// Hijri calendar (Umm al-Qura via the browser's Intl) + fasting calendar.
// Local moon sighting can differ by a day or two (e.g. Algeria, Morocco): the user sets an offset in settings.
import { addDays, weekday } from './dates'

export interface Hijri { y: number; m: number; d: number }

const fmt = (() => {
  for (const cal of ['islamic-umalqura', 'islamic-civil', 'islamic']) {
    try {
      const f = new Intl.DateTimeFormat(`en-u-ca-${cal}`, { timeZone: 'UTC', day: 'numeric', month: 'numeric', year: 'numeric' })
      if (f.resolvedOptions().calendar.startsWith('islamic')) return f
    } catch { /* try next */ }
  }
  return null
})()

/** Gregorian "YYYY-MM-DD" → Hijri, shifted by `offset` days (moon-sighting adjustment). */
export function toHijri(date: string, offset = 0): Hijri | null {
  if (!fmt) return null
  const d = addDays(date, offset)
  const parts = fmt.formatToParts(new Date(d + 'T12:00:00Z'))
  const get = (t: string) => Number(parts.find(p => p.type === t)?.value)
  const y = get('year'), m = get('month'), day = get('day')
  return y && m && day ? { y, m, d: day } : null
}

export const HIJRI_MONTHS_AR = ['محرّم', 'صفر', 'ربيع الأول', 'ربيع الآخر', 'جمادى الأولى', 'جمادى الآخرة', 'رجب', 'شعبان', 'رمضان', 'شوّال', 'ذو القعدة', 'ذو الحجة']
export const HIJRI_MONTHS_FR = ['Muharram', 'Safar', 'Rabi‘ I', 'Rabi‘ II', 'Joumada I', 'Joumada II', 'Rajab', 'Cha‘ban', 'Ramadan', 'Chawwal', 'Dhou al-Qi‘da', 'Dhou al-Hijja']
export function hijriLabel(h: Hijri | null, lang: 'ar' | 'fr', withYear = true) {
  if (!h) return ''
  const m = (lang === 'fr' ? HIJRI_MONTHS_FR : HIJRI_MONTHS_AR)[h.m - 1]
  return `${h.d} ${m}${withYear ? ' ' + h.y + (lang === 'fr' ? ' H' : 'هـ') : ''}`
}

export type FastKind = 'obligatory' | 'sunnah' | 'forbidden'
export interface FastReason { key: string; kind: FastKind; ref: string }

/**
 * What the day is, for fasting. Information only: the app never decides for the user.
 * References are kept with each rule (see docs/CONTENT_REVIEW.md).
 */
export function fastingInfo(date: string, offset = 0): FastReason[] {
  const h = toHijri(date, offset)
  if (!h) return []
  const out: FastReason[] = []
  const wd = weekday(date)
  // forbidden first
  if (h.m === 10 && h.d === 1) return [{ key: 'eid_fitr', kind: 'forbidden', ref: 'البخاري 1990، مسلم 1137' }]
  if (h.m === 12 && h.d === 10) return [{ key: 'eid_adha', kind: 'forbidden', ref: 'البخاري 1990، مسلم 1137' }]
  if (h.m === 12 && h.d >= 11 && h.d <= 13) return [{ key: 'tashreeq', kind: 'forbidden', ref: 'مسلم 1141' }]
  if (h.m === 9) out.push({ key: 'ramadan', kind: 'obligatory', ref: 'البقرة 183-185' })
  if (h.m === 12 && h.d === 9) out.push({ key: 'arafah', kind: 'sunnah', ref: 'مسلم 1162' })
  else if (h.m === 12 && h.d <= 8) out.push({ key: 'dhul_hijjah_10', kind: 'sunnah', ref: 'البخاري 969 (فضل العمل في العشر)' })
  if (h.m === 1 && h.d === 10) out.push({ key: 'ashura', kind: 'sunnah', ref: 'مسلم 1162' })
  if (h.m === 1 && h.d === 9) out.push({ key: 'tasua', kind: 'sunnah', ref: 'مسلم 1134' })
  if (h.m === 10 && h.d >= 2) out.push({ key: 'shawwal_six', kind: 'sunnah', ref: 'مسلم 1164' })
  if (h.m !== 9 && h.d >= 13 && h.d <= 15) out.push({ key: 'white_days', kind: 'sunnah', ref: 'الترمذي 761، النسائي 2424' })
  if (h.m !== 9 && (wd === 1 || wd === 4)) out.push({ key: wd === 1 ? 'monday' : 'thursday', kind: 'sunnah', ref: 'الترمذي 747' })
  if (h.m === 1 && !out.some(r => r.key === 'ashura' || r.key === 'tasua')) out.push({ key: 'muharram', kind: 'sunnah', ref: 'مسلم 1163' })
  if (h.m === 8) out.push({ key: 'shaaban', kind: 'sunnah', ref: 'البخاري 1969، مسلم 1156' })
  return out
}

export const FAST_TYPES = ['ramadan', 'nafl', 'qada', 'kaffara', 'nadhr'] as const
export type FastType = typeof FAST_TYPES[number]

/** Ramadan days not fasted (excused/missed) minus qada fasts done, plus any manual carry-over. */
export function qadaBalance(logs: { log_date: string; status: string; fast_type?: string; deleted_at?: string | null }[], offset = 0, carry = 0) {
  let owed = carry, made = 0
  for (const l of logs) {
    if (l.deleted_at) continue
    const h = toHijri(l.log_date, offset)
    const isRamadan = h?.m === 9
    if (isRamadan && (l.status === 'excused' || l.status === 'missed')) owed++
    if (l.status === 'done' && l.fast_type === 'qada') made++
  }
  return { owed, made, remaining: Math.max(0, owed - made) }
}

/** Upcoming notable fasting days in the next `days` days (for the planner). */
export function upcomingFasts(from: string, days = 40, offset = 0) {
  const out: { date: string; reasons: FastReason[] }[] = []
  for (let i = 0; i < days; i++) {
    const d = addDays(from, i)
    const r = fastingInfo(d, offset).filter(x => x.key !== 'monday' && x.key !== 'thursday' && x.key !== 'muharram' && x.key !== 'shaaban' && x.key !== 'shawwal_six' && x.key !== 'dhul_hijjah_10' || x.kind === 'forbidden')
    if (r.length) out.push({ date: d, reasons: r })
  }
  return out
}
