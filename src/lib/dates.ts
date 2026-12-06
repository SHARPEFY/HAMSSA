// Dates are local calendar dates "YYYY-MM-DD" (the user's chosen timezone); times are "HH:MM".
// Pure string/UTC arithmetic → no DST drift when adding days.

export function ymd(d: Date): string {
  return `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, '0')}-${String(d.getUTCDate()).padStart(2, '0')}`
}
export function parse(s: string): Date { const [y, m, d] = s.split('-').map(Number); return new Date(Date.UTC(y, m - 1, d)) }
export function addDays(s: string, n: number) { const d = parse(s); d.setUTCDate(d.getUTCDate() + n); return ymd(d) }
export function addMonths(s: string, n: number) {
  const d = parse(s); const day = d.getUTCDate()
  d.setUTCDate(1); d.setUTCMonth(d.getUTCMonth() + n)
  const last = new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth() + 1, 0)).getUTCDate()
  d.setUTCDate(Math.min(day, last)); return ymd(d)
}
export function weekday(s: string) { return parse(s).getUTCDay() } // 0 = Sunday
export function diffDays(a: string, b: string) { return Math.round((parse(b).getTime() - parse(a).getTime()) / 86400000) }
export function monthKey(s: string) { return s.slice(0, 7) }
export function monthDays(key: string): string[] {
  const [y, m] = key.split('-').map(Number)
  const n = new Date(Date.UTC(y, m, 0)).getUTCDate()
  return Array.from({ length: n }, (_, i) => `${key}-${String(i + 1).padStart(2, '0')}`)
}
/** Week starts on Saturday by default (common in Algeria); configurable. */
export function weekStart(s: string, startDay = 6) { const w = weekday(s); return addDays(s, -((w - startDay + 7) % 7)) }
export function weekDays(s: string, startDay = 6) { const a = weekStart(s, startDay); return Array.from({ length: 7 }, (_, i) => addDays(a, i)) }
export function weekKey(s: string, startDay = 6) { return 'W' + weekStart(s, startDay) }
export function range(a: string, b: string) { const out: string[] = []; for (let d = a; d <= b; d = addDays(d, 1)) out.push(d); return out }

/** Today in an IANA timezone (handles DST via Intl). */
export function todayIn(tz: string, now = new Date()): string {
  try {
    const p = new Intl.DateTimeFormat('en-CA', { timeZone: tz, year: 'numeric', month: '2-digit', day: '2-digit' }).format(now)
    return p
  } catch { return ymd(new Date(Date.UTC(now.getFullYear(), now.getMonth(), now.getDate()))) }
}
export function nowTimeIn(tz: string, now = new Date()): string {
  try { return new Intl.DateTimeFormat('en-GB', { timeZone: tz, hour: '2-digit', minute: '2-digit', hour12: false }).format(now) }
  catch { return `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}` }
}
export function toMin(t?: string | null) { if (!t) return null; const [h, m] = t.split(':').map(Number); return h * 60 + m }
