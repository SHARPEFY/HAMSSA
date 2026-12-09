// Family, kids and home engines — pure, on-device.
import { addDays, diffDays } from './dates'
import { toHijri } from './hijri'
import type { Row } from './tables'

// ───────────── connection compass (صلة) ─────────────
/** Warmth 1 → 0 as days since last contact approach / pass the rhythm the user chose for that person. */
export function warmth(lastContact: string | null | undefined, rhythmDays: number, today: string): { days: number | null; warmth: number; overdue: number } {
  if (!rhythmDays || rhythmDays <= 0) return { days: lastContact ? diffDays(lastContact, today) : null, warmth: 1, overdue: 0 }
  if (!lastContact) return { days: null, warmth: 0, overdue: rhythmDays }
  const days = Math.max(0, diffDays(lastContact, today))
  return { days, warmth: Math.max(0, Math.min(1, 1 - days / (rhythmDays * 1.5))), overdue: Math.max(0, days - rhythmDays) }
}
export const lastContactOf = (personId: string, contacts: Row[]) =>
  contacts.filter(c => !c.deleted_at && c.person_id === personId).map(c => c.current_date_ as string).sort().pop() || null

// ───────────── yearly dates in either calendar ─────────────
export interface YearlyDate { id: string; person_id?: string; title: string; cal: 'g' | 'h'; month: number; day: number; year?: number }
/** Next Gregorian date (≥ from) of a yearly date kept in the Gregorian or the Hijri calendar. */
export function nextOccurrence(y: YearlyDate, from: string, hijriOffset = 0): string | null {
  if (y.cal === 'g') {
    for (let k = 0; k < 2; k++) {
      const yr = Number(from.slice(0, 4)) + k
      let d = `${yr}-${String(y.month).padStart(2, '0')}-${String(y.day).padStart(2, '0')}`
      if (y.month === 2 && y.day === 29 && !(yr % 4 === 0 && (yr % 100 !== 0 || yr % 400 === 0))) d = `${yr}-02-28`
      if (d >= from) return d
    }
    return null
  }
  for (let i = 0; i < 400; i++) { const d = addDays(from, i); const h = toHijri(d, hijriOffset); if (h && h.m === y.month && (h.d === y.day || (y.day === 30 && h.d === 29 && toHijri(addDays(d, 1), hijriOffset)?.d === 1))) return d }
  return null
}
export function upcomingDates(list: YearlyDate[], today: string, within = 30, hijriOffset = 0) {
  return list.map(y => ({ y, date: nextOccurrence(y, today, hijriOffset) })).filter(x => x.date && diffDays(today, x.date) <= within)
    .map(x => ({ ...x, inDays: diffDays(today, x.date!), age: x.y.year ? (x.y.cal === 'g' ? Number(x.date!.slice(0, 4)) - x.y.year : (toHijri(x.date!, hijriOffset)?.y || 0) - x.y.year) : null }))
    .sort((a, b) => a.inDays - b.inDays)
}

// ───────────── kids ─────────────
/** Age in years and months from a birth date. */
export function ageOf(birth: string | undefined, today: string) {
  if (!birth) return null
  let m = (Number(today.slice(0, 4)) - Number(birth.slice(0, 4))) * 12 + Number(today.slice(5, 7)) - Number(birth.slice(5, 7))
  if (Number(today.slice(8)) < Number(birth.slice(8))) m--
  return { y: Math.floor(m / 12), m: m % 12 }
}
export const stars = (log: Row[], childId: string) => log.filter(r => !r.deleted_at && r.person_id === childId).reduce((s, r) => s + Number(r.points || 0), 0)

// ───────────── home zones ─────────────
/** Freshness of a zone 1 → 0 over its cleaning cadence. */
export function freshness(lastDone: string | null | undefined, cadenceDays: number, today: string) {
  if (!lastDone) return 0
  return Math.max(0, Math.min(1, 1 - diffDays(lastDone, today) / Math.max(1, cadenceDays)))
}
/** Power clean: the stalest zones that fit in `minutes` (greedy by staleness). */
export function powerClean(zones: { id: string; minutes: number; fresh: number }[], minutes: number) {
  const out: typeof zones = []; let left = minutes
  for (const z of [...zones].sort((a, b) => a.fresh - b.fresh)) { if (z.fresh >= 0.8) break; if (z.minutes <= left) { out.push(z); left -= z.minutes } }
  return out
}
/** Fair share: who did how many chores (by minutes) in the period. */
export function choreShare(log: Row[], from: string) {
  const m: Record<string, number> = {}
  for (const r of log) if (!r.deleted_at && (r.current_date_ || '') >= from) { const k = r.person_id || 'me'; m[k] = (m[k] || 0) + Number(r.minutes || 0) }
  return m
}
/** Pantry items at or below their minimum, not already on the shopping list. */
export const lowStock = (pantry: Row[], shopping: Row[]) => pantry.filter(p => !p.deleted_at && p.min_qty != null && Number(p.qty || 0) <= Number(p.min_qty) && !shopping.some(s => !s.deleted_at && !s.checked && String(s.name).trim() === String(p.name).trim()))
/** Days until a warranty ends (negative = expired). */
export const warrantyLeft = (a: Row, today: string) => (a.warranty_until ? diffDays(today, a.warranty_until) : null)

// ───────────── directory & appointments ─────────────
/** Maps link for an address (Apple Maps on iPhone/iPad/Mac, Google Maps elsewhere). */
export function mapsUrl(address: string, apple = false) {
  const q = encodeURIComponent(address.trim())
  return apple ? `https://maps.apple.com/?q=${q}` : `https://www.google.com/maps/search/?api=1&query=${q}`
}
/** Phone link with spaces/dashes removed. */
export const telUrl = (phone: string) => 'tel:' + String(phone).replace(/[^\d+]/g, '')
/** What to bring, by kind of care (the user can tick, add or remove). */
export const BRING: Record<string, string[]> = {
  doctor: ['br_id', 'br_insurance', 'br_meds_list', 'br_previous', 'br_questions'],
  specialist: ['br_id', 'br_insurance', 'br_referral', 'br_previous', 'br_meds_list', 'br_questions'],
  dentist: ['br_id', 'br_insurance', 'br_xray'],
  lab: ['br_id', 'br_insurance', 'br_prescription', 'br_fasting'],
  imaging: ['br_id', 'br_insurance', 'br_prescription', 'br_previous_images'],
  hospital: ['br_id', 'br_insurance', 'br_previous', 'br_meds_list', 'br_comfort'],
  pediatrician: ['br_health_book', 'br_insurance', 'br_previous', 'br_questions', 'br_kid_comfort'],
}
/** Time to leave = start − travel − margin (10 min). */
export function leaveAt(start: string | null | undefined, travelMin: number | null | undefined) {
  if (!start || !travelMin) return null
  const [h, m] = start.split(':').map(Number); let x = h * 60 + m - Number(travelMin) - 10
  x = (x + 1440) % 1440
  return `${String(Math.floor(x / 60)).padStart(2, '0')}:${String(x % 60).padStart(2, '0')}`
}
/** Consumption between consecutive meter readings (per day, to compare periods of different length). */
export function consumption(readings: { date: string; value: number }[]) {
  const r = [...readings].sort((a, b) => a.date.localeCompare(b.date))
  return r.slice(1).map((x, i) => { const days = Math.max(1, diffDays(r[i].date, x.date)); const used = x.value - r[i].value; return { from: r[i].date, to: x.date, used, perDay: Math.round((used / days) * 100) / 100 } })
}

// ───────────── relations & living arrangements ─────────────
export const RELATIONS = ['mother', 'father', 'husband', 'son', 'daughter', 'sister', 'brother', 'grandmother', 'grandfather', 'relative', 'friend', 'other'] as const
export const isChild = (rel?: string) => rel === 'son' || rel === 'daughter' || rel === 'child'
export const isParent = (rel?: string) => rel === 'mother' || rel === 'father' || rel === 'parent'
export const isPartner = (rel?: string) => rel === 'husband' || rel === 'partner'
/** where: with_me (same home — always in touch, no reminders) · own_home · other_parent (child) · with_other */
export const LIVING = ['with_me', 'own_home', 'other_parent', 'with_other'] as const
type P = Record<string, any>
export function livingOf(p: P) {
  if (p.living) return p.living
  return isChild(p.relation) || isPartner(p.relation) ? 'with_me' : 'own_home'
}
/** Contact reminders make sense only for people who do not live with her. */
export const tracksContact = (p: P) => livingOf(p) !== 'with_me'
/** For a child living with the other parent: is the child with her on this date? (custody weekdays) */
export function withMeOn(p: P, weekdayNum: number) {
  const l = livingOf(p)
  if (l === 'with_me') return true
  if (l === 'other_parent') return (p.custody_days || []).includes(weekdayNum)
  return false
}
/** Which part of «بيتي» a person belongs to: kids → parents → relatives (incl. husband) → friends. */
export function groupOf(p: P): 'kids' | 'parents' | 'relatives' | 'friends' {
  if (isChild(p.relation)) return 'kids'
  if (isParent(p.relation)) return 'parents'
  if (p.relation === 'friend') return 'friends'
  return 'relatives'
}
export const ICON_FOR: Record<string, string> = { mother: '👩', father: '👨', husband: '🤵', son: '👦', daughter: '👧', sister: '👩', brother: '👨', grandmother: '👵', grandfather: '👴', relative: '🧑', friend: '🫶', other: '👤', child: '🧒', parent: '🧓', partner: '🤵' }
