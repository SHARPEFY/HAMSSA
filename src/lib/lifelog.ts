// «سجلّ حياتي»: everything she did on a day, from every part of life, in time order. Pure → testable.
import type { Row } from './tables'

export interface LogEntry {
  id: string; table: string; field: 'done_at' | 'created_at_local' | 'started_at' | 'ended_at'
  at: string | null          // ISO moment (null = day known, time unknown)
  icon: string; key: string; vars?: Record<string, string | number>
  domain: string             // where it lives (for the world badge and the link)
}
export interface LogData {
  items: Row[]; events: Row[]; prayers: Row[]; quran: Row[]; plans: Row[]; tx: Row[]
  moods: Row[]; journal: Row[]; health: Row[]; captures: Row[]
}

const alive = (r: Row) => !r.deleted_at
const when = (r: Row) => (r.done_at || r.created_at_local || null) as string | null
const PRAYERS = ['fajr', 'dhuhr', 'asr', 'maghrib', 'isha']
const REC_ICON: Record<string, [string, string]> = {
  contact: ['📞', 'family'], session: ['⏱️', 'work'], feed: ['🍼', 'health'], kicks: ['👣', 'health'], measure: ['📏', 'kids'],
  grade: ['📝', 'learning'], kprayer: ['🕌', 'kids'], need: ['🫶', 'hamasat'], restore: ['🌱', 'hamasat'], star: ['⭐', 'kids'], clean: ['🧽', 'home'], meter: ['🔢', 'home'], knote: ['📝', 'learning'], recital: ['🎙️', 'worship'],
}

export function logEntries(date: string, d: LogData): LogEntry[] {
  const out: LogEntry[] = []
  const items = new Map(d.items.map(i => [i.id, i]))
  // tasks, appointments, habits marked done on that day
  for (const e of d.events) if (alive(e) && e.event === 'done' && (e.at_date || e.occurrence_date) === date) {
    const it = items.get(e.item_id); if (!it) continue
    out.push({ id: e.id, table: 'item_events', field: 'done_at', at: when(e), icon: it.icon || (it.recurrence ? '🔁' : '✓'), key: 'lg_done', vars: { t: it.title }, domain: it.domain || 'general' })
  }
  for (const p of d.prayers) if (alive(p) && p.log_date === date && p.status === 'done') {
    const fast = p.prayer_key === 'fast'
    out.push({ id: p.id, table: 'prayer_logs', field: 'done_at', at: when(p), icon: fast ? '🌙' : '🕌', key: fast ? 'lg_fast' : PRAYERS.includes(p.prayer_key) ? 'lg_prayer' : 'lg_sunnah', vars: { p: p.prayer_key }, domain: 'worship' })
  }
  for (const q of d.quran) if (alive(q) && q.log_date === date) {
    const plan = d.plans.find(x => x.id === q.plan_id)
    if (q.review_page) { out.push({ id: q.id, table: 'quran_progress', field: 'created_at_local', at: when(q), icon: q.grade === 'solid' ? '✅' : q.grade === 'slips' ? '〰️' : '🔁', key: 'lg_hifz_review', vars: { t: plan?.title || '', pg: q.review_page }, domain: 'worship' }); continue }
    out.push({ id: q.id, table: 'quran_progress', field: 'created_at_local', at: when(q), icon: '📗', key: 'lg_quran', vars: { t: plan?.title || '', n: Math.max(0, Number(q.to_index) - Number(q.from_index)) }, domain: 'worship' })
  }
  for (const x of d.tx) if (alive(x) && x.tx_date === date)
    out.push({ id: x.id, table: 'transactions', field: 'created_at_local', at: when(x), icon: x.direction === 'in' ? '💵' : '💳', key: x.direction === 'in' ? 'lg_income' : 'lg_expense', vars: { a: x.amount, c: x.currency || '', t: x.note || x.category || '' }, domain: 'budget' })
  for (const m of d.moods) if (alive(m) && m.log_date === date)
    out.push({ id: m.id, table: 'moods', field: 'created_at_local', at: when(m), icon: '💗', key: 'lg_mood', vars: { f: (m.feelings || []).join('، ') }, domain: 'hamasat' })
  for (const j of d.journal) if (alive(j) && String(j.entry_at || '').slice(0, 10) === date && j.body)
    out.push({ id: j.id, table: 'journal_entries', field: 'created_at_local', at: when(j), icon: '✍️', key: j.kind === 'gratitude' ? 'lg_gratitude' : 'lg_journal', domain: 'hamasat' })
  for (const h of d.health) if (alive(h) && h.log_date === date)
    out.push({ id: h.id, table: 'health_logs', field: 'created_at_local', at: when(h), icon: '🌿', key: 'lg_health', vars: { k: h.kind, v: h.value ?? '' }, domain: 'health' })
  for (const r of d.items) if (alive(r) && r.kind === 'note' && r.rec === 'pause') {
    if (String(r.started_at || '').slice(0, 10) === date) out.push({ id: r.id, table: 'items', field: 'started_at' as any, at: r.started_at, icon: '🌫️', key: 'lg_pause_start', vars: { t: r.title || '' }, domain: r.part || 'hamasat' })
    if (r.ended_at && String(r.ended_at).slice(0, 10) === date) out.push({ id: r.id + ':end', table: 'items', field: 'ended_at' as any, at: r.ended_at, icon: '🌱', key: 'lg_pause_back', vars: { t: r.title || '' }, domain: r.part || 'hamasat' })
  }
  for (const r of d.items) if (alive(r) && r.kind === 'note' && REC_ICON[r.rec] && (r.current_date_ || String(r.created_at_local || '').slice(0, 10)) === date) {
    const [icon, domain] = REC_ICON[r.rec]
    out.push({ id: r.id, table: 'items', field: 'created_at_local', at: when(r), icon, key: 'lg_rec_' + r.rec, vars: { t: r.title || '', n: r.minutes || r.points || r.value || '' }, domain: r.domain || domain })
  }
  for (const c of d.captures) if (alive(c) && c.captured_on === date)
    out.push({ id: c.id, table: 'captures', field: 'created_at_local', at: when(c), icon: '💡', key: 'lg_idea', vars: { t: String(c.body || '').slice(0, 60) }, domain: 'paths' })
  return out.sort((a, b) => (a.at || '9').localeCompare(b.at || '9'))
}

/** How "full" each day was (used by the calendar dots and by stagnation detection). */
export function activityByDay(days: string[], d: LogData): Record<string, number> {
  return Object.fromEntries(days.map(day => [day, logEntries(day, d).filter(e => e.key !== 'lg_idea').length]))
}

/** ISO → "HH:MM" in her time zone. */
export function clock(iso: string | null, tz: string) {
  if (!iso) return ''
  try { return new Intl.DateTimeFormat('en-GB', { hour: '2-digit', minute: '2-digit', hour12: false, timeZone: tz }).format(new Date(iso)) } catch { return iso.slice(11, 16) }
}
/** A day + "HH:MM" in her time zone → ISO (for editing a moment). */
export function isoAt(date: string, hhmm: string, tz: string) {
  const guess = new Date(`${date}T${hhmm}:00Z`)
  const shown = clock(guess.toISOString(), tz)
  const [h1, m1] = shown.split(':').map(Number), [h2, m2] = hhmm.split(':').map(Number)
  let diff = (h1 * 60 + m1) - (h2 * 60 + m2)
  if (diff > 720) diff -= 1440; if (diff < -720) diff += 1440
  return new Date(guess.getTime() - diff * 60000).toISOString()
}

// ───────────── «التوقّف والعودة»: the same stop, whatever its name (fatigue of faith, burnout, low mood) ─────────────
export interface Pause { from: string; to: string; days: number; manual?: boolean; note?: string; ongoing?: boolean }
/** Low days = clearly below her own usual rhythm (or a very low mood); a pause = 3+ low days in a row (1 gap allowed). */
export function detectPauses(days: string[], activity: Record<string, number>, lowMood: Set<string>, manual: { from: string; to?: string | null; note?: string }[] = [], today?: string): Pause[] {
  const vals = days.map(d => activity[d] || 0).filter(v => v > 0).sort((a, b) => a - b)
  const usual = vals.length ? vals[Math.floor(vals.length / 2)] : 0
  const low = (d: string) => (usual >= 3 && (activity[d] || 0) < usual * 0.35) || lowMood.has(d)
  const out: Pause[] = []
  let start: string | null = null, last: string | null = null, gap = 0, count = 0
  const close = () => { if (start && last && count >= 3) out.push({ from: start, to: last, days: count }); start = null; last = null; gap = 0; count = 0 }
  for (const d of days) {
    if (today && d > today) break
    if (low(d)) { if (!start) start = d; last = d; count++; gap = 0 }
    else if (start && gap === 0) { gap = 1 } else close()
  }
  close()
  if (out.length && today && out[out.length - 1].to >= days[Math.max(0, days.indexOf(today) - 1)]) out[out.length - 1].ongoing = true
  for (const m of manual) out.push({ from: m.from, to: m.to || today || m.from, days: 0, manual: true, note: m.note, ongoing: !m.to })
  return out.sort((a, b) => a.from.localeCompare(b.from))
}
export const inPause = (date: string, pauses: Pause[]) => pauses.some(p => date >= p.from && date <= p.to)
