// Agenda engine: one logical source (items + bills + debts + meal plans + Quran plans), many views.
// Occurrences are COMPUTED for a date range — never stored as copies.
import { addDays, addMonths, diffDays, parse, toMin, weekday } from './dates'
import type { Row } from './tables'
import { resolveItems } from './anchors'
import type { PrayerTimes } from './prayer'

/** Prayer times per date, used to resolve prayer-anchored items (set once by the app from the saved location). */
export type TimesFn = (date: string) => PrayerTimes | null
let defaultTimes: TimesFn | null = null
export function setAnchorTimes(fn: TimesFn | null) { defaultTimes = fn }

export interface Recurrence { freq: 'daily' | 'weekly' | 'monthly'; interval?: number; byweekday?: number[]; until?: string | null }
export type EventKind = 'done' | 'postponed' | 'missed' | 'help' | 'excused' | 'rest' | 'cancelled' | 'reopened' | 'carried'

export interface Occurrence {
  item: Row
  date: string               // date this occurrence appears on
  occurrenceDate: string     // identity of the occurrence (habit day / original due day)
  status: 'open' | EventKind
  carried?: boolean          // flexible task shown after its date
  overdueDays?: number
}

/** Does a recurring rule fire on `date`? Anchor = item.original_date. */
export function firesOn(rule: Recurrence, anchor: string, date: string): boolean {
  if (date < anchor) return false
  if (rule.until && date > rule.until) return false
  const iv = Math.max(1, rule.interval || 1)
  if (rule.freq === 'daily') return diffDays(anchor, date) % iv === 0
  if (rule.freq === 'weekly') {
    const days = rule.byweekday?.length ? rule.byweekday : [weekday(anchor)]
    if (!days.includes(weekday(date))) return false
    const weeks = Math.floor(diffDays(anchor, date) / 7)
    return weeks % iv === 0
  }
  // monthly: same day-of-month (clamped to month end)
  const a = parse(anchor), d = parse(date)
  const months = (d.getUTCFullYear() - a.getUTCFullYear()) * 12 + d.getUTCMonth() - a.getUTCMonth()
  if (months < 0 || months % iv !== 0) return false
  return addMonths(anchor, months) === date
}

/** Latest event per (item, occurrenceDate). Events are append-only; the newest one wins for display. */
export function latestEvents(events: Row[]) {
  const m = new Map<string, Row>()
  for (const e of events) {
    if (e.deleted_at) continue
    const k = `${e.item_id}|${e.occurrence_date}`
    const cur = m.get(k)
    if (!cur || (e.created_at_local || e.created_at || '') >= (cur.created_at_local || cur.created_at || '')) m.set(k, e)
  }
  return m
}

/**
 * Occurrences visible on a given day.
 *  - habits/routines: one independent occurrence per firing day; a missed day stays on its own day (never piles up).
 *  - fixed appointments: only on their date, never carried.
 *  - flexible tasks: on their current date; if open and in the past and auto-carry is on, shown on today as "carried".
 */
export function occurrencesOn(date: string, items: Row[], events: Row[], today: string, autoCarry = true, timesFn: TimesFn | null = defaultTimes): Occurrence[] {
  if (timesFn && items.some(i => i.anchor)) items = resolveItems(items, timesFn(date))
  const latest = latestEvents(events)
  const out: Occurrence[] = []
  for (const it of items) {
    if (it.deleted_at || it.kind === 'project' || it.kind === 'note') continue
    if (it.recurrence) {
      const anchor = it.original_date || it.current_date_
      if (!anchor || !firesOn(it.recurrence, anchor, date)) continue
      const ev = latest.get(`${it.id}|${date}`)
      out.push({ item: it, date, occurrenceDate: date, status: (ev?.event as EventKind) || 'open' })
      continue
    }
    const due = it.current_date_
    if (!due) continue
    const occ = it.original_date || due
    const ev = latest.get(`${it.id}|${occ}`)
    const status: Occurrence['status'] = it.status === 'done' ? 'done' : it.status === 'cancelled' ? 'cancelled' : 'open'
    const visible = status === 'open' && ['missed','excused','rest','help'].includes(ev?.event) ? ev!.event as EventKind : status
    if (due === date) { out.push({ item: it, date, occurrenceDate: occ, status: visible }); continue }
    if (autoCarry && it.flexible !== false && it.kind !== 'appointment' && (visible === 'open' || visible === 'help') && due < today && date === today) {
      out.push({ item: it, date, occurrenceDate: occ, status: 'open', carried: true, overdueDays: diffDays(due, today) })
    }
  }
  return out.sort(compareOcc)
}

const PRI: Record<string, number> = { critical: 0, important: 1, normal: 2, low: 3 }
export function compareOcc(a: Occurrence, b: Occurrence) {
  const ta = toMin(a.item.start_time), tb = toMin(b.item.start_time)
  if (ta !== null && tb !== null && ta !== tb) return ta - tb
  if (ta !== null && tb === null) return -1
  if (ta === null && tb !== null) return 1
  return (PRI[a.item.priority] ?? 2) - (PRI[b.item.priority] ?? 2)
}

/** Overlapping timed appointments/tasks on the same day. */
export function conflicts(occs: Occurrence[]): [Occurrence, Occurrence][] {
  const timed = occs.filter(o => o.item.start_time && o.status !== 'cancelled')
  const out: [Occurrence, Occurrence][] = []
  for (let i = 0; i < timed.length; i++) for (let j = i + 1; j < timed.length; j++) {
    const a = timed[i], b = timed[j]
    const as = toMin(a.item.start_time)!, ae = toMin(a.item.end_time) ?? as + 30
    const bs = toMin(b.item.start_time)!, be = toMin(b.item.end_time) ?? bs + 30
    if (as < be && bs < ae) out.push([a, b])
  }
  return out
}

// ───────────── status changes (pure: return the rows to save) ─────────────
export interface StatusChange { item?: Row; event: Row }

/**
 * Record a one-tap status. Rules:
 *  - postponing keeps original_date, sets current_date_, increments postpone_count, logs from→to on the day it happened.
 *  - completing later never erases the earlier day's events; the item is counted once (by the 'done' event).
 *  - habits: status is per occurrence day via events only.
 */
export function applyStatus(it: Row, occurrenceDate: string, event: EventKind, atDate: string, extra: Record<string, any> = {}): StatusChange {
  const ev: Row = {
    id: crypto.randomUUID(), item_id: it.id, occurrence_date: occurrenceDate, event, at_date: atDate,
    created_at_local: new Date().toISOString(), ...extra,
  }
  if (it.recurrence) return { event: ev }
  const item: Row = { ...it }
  if (event === 'done') item.status = 'done'
  else if (event === 'cancelled') item.status = 'cancelled'
  else if (event === 'reopened') item.status = 'open'
  else if (event === 'postponed') {
    if (it.postponable === false) throw new Error('not postponable')
    const to = extra.to_date || addDays(atDate, 1)
    ev.from_date = it.current_date_; ev.to_date = to
    item.current_date_ = to
    item.original_date = it.original_date || it.current_date_
    item.postpone_count = (it.postpone_count || 0) + 1
  }
  return { item, event: ev }
}

/** "Help me" — reasons and practical suggestions. */
export const HELP_REASONS = ['tired', 'too_big', 'unclear', 'no_time', 'waiting', 'private'] as const
export function helpSuggestions(reason: typeof HELP_REASONS[number]): string[] {
  switch (reason) {
    case 'tired': return ['lighten', 'reschedule', 'rest']
    case 'too_big': return ['split', 'lighten']
    case 'unclear': return ['clarify', 'split']
    case 'no_time': return ['reschedule', 'lighten']
    case 'waiting': return ['ask_help', 'reschedule']
    default: return ['reschedule', 'lighten']
  }
}

// ───────────── tracker ─────────────
export interface DayStats { planned: number; done: number; postponed: number; missed: number; excused: number; rest: number; cancelled: number; unlogged: number }

/**
 * Stats for a set of days, built only from records (so every number can be drilled into).
 * A postponed-then-done task counts 'postponed' on the day it was postponed and 'done' on the day it was done,
 * and is counted ONCE as planned (on its original date).
 */
export function trackerStats(days: string[], items: Row[], events: Row[], filter?: (it: Row) => boolean) {
  const its = items.filter(i => !i.deleted_at && (!filter || filter(i)))
  const ids = new Set(its.map(i => i.id))
  const per: Record<string, DayStats & { records: Row[] }> = {}
  const blank = (): DayStats & { records: Row[] } => ({ planned: 0, done: 0, postponed: 0, missed: 0, excused: 0, rest: 0, cancelled: 0, unlogged: 0, records: [] })
  for (const d of days) per[d] = blank()
  const daySet = new Set(days)
  // planned: habit firings + single items on their ORIGINAL date
  for (const it of its) {
    if (it.recurrence) {
      for (const d of days) if (firesOn(it.recurrence, it.original_date || it.current_date_, d)) per[d].planned++
    } else {
      const od = it.original_date || it.current_date_
      if (od && daySet.has(od) && (it.kind === 'task' || it.kind === 'appointment' || it.kind === 'step' || it.kind === 'study')) per[od].planned++
    }
  }
  const evs = events.filter(e => !e.deleted_at && ids.has(e.item_id))
  // For habits, only the latest event per occurrence counts (corrections replace); for single items, each event on its day.
  const latest = latestEvents(evs)
  for (const e of evs) {
    const it = its.find(i => i.id === e.item_id)!
    if (it.recurrence && latest.get(`${e.item_id}|${e.occurrence_date}`) !== e) continue
    const d = e.at_date
    if (!daySet.has(d)) continue
    const s = per[d]
    if (!it.recurrence && e.event === 'done' && latest.get(`${e.item_id}|${e.occurrence_date}`) !== e) { s.records.push(e); continue }
    if (e.event in s) (s as any)[e.event]++
    s.records.push(e)
  }
  for (const d of days) {
    const s = per[d]
    s.unlogged = Math.max(0, s.planned - s.done - s.missed - s.excused - s.rest - s.cancelled - s.postponed)
  }
  return per
}

export function sumStats(per: Record<string, DayStats>): DayStats {
  const t: DayStats = { planned: 0, done: 0, postponed: 0, missed: 0, excused: 0, rest: 0, cancelled: 0, unlogged: 0 }
  for (const s of Object.values(per)) for (const k of Object.keys(t) as (keyof DayStats)[]) t[k] += s[k]
  return t
}

/** Completion rate that excludes excused/rest days from the denominator (excused ≠ failure). */
export function completionRate(s: DayStats) {
  const denom = s.planned - s.excused - s.rest - s.cancelled
  return denom > 0 ? Math.min(1, s.done / denom) : null
}
