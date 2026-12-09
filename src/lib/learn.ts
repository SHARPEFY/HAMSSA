// Work & study engines — pure, on-device: spaced repetition, reverse exam planning, weighted grades,
// golden hours, prayer-aware focus, time & earnings per project, OKR progress.
import { addDays, diffDays, toMin, weekday } from './dates'
import type { PrayerTimes } from './prayer'
import type { Row } from './tables'

// ───────────── spaced repetition (SM-2, 4 buttons) ─────────────
export type Grade = 'again' | 'hard' | 'good' | 'easy'
const Q: Record<Grade, number> = { again: 1, hard: 3, good: 4, easy: 5 }
export interface CardState { ease?: number; interval?: number; reps?: number; due?: string; lapses?: number }
export function review(c: CardState, g: Grade, today: string): Required<CardState> {
  const q = Q[g]
  let ease = c.ease ?? 2.5, reps = c.reps ?? 0, interval = c.interval ?? 0, lapses = c.lapses ?? 0
  if (q < 3) { reps = 0; interval = 1; lapses++ }
  else {
    reps++
    interval = reps === 1 ? 1 : reps === 2 ? (g === 'easy' ? 4 : 3) : Math.round(interval * ease * (g === 'hard' ? 0.8 : g === 'easy' ? 1.3 : 1))
  }
  ease = Math.max(1.3, ease + (0.1 - (5 - q) * (0.08 + (5 - q) * 0.02)))
  return { ease: Math.round(ease * 100) / 100, interval, reps, lapses, due: addDays(today, interval) }
}
export const isDue = (c: Row, today: string) => !c.deleted_at && (!c.due || c.due <= today)
/** Preview of the next interval for each button (shown on the buttons). */
export const previews = (c: CardState, today: string) => (['again', 'hard', 'good', 'easy'] as Grade[]).map(g => ({ g, days: review(c, g, today).interval }))

// ───────────── reverse exam planner ─────────────
export interface PlanDay { date: string; learn: string[]; review: string[] }
/**
 * From today to the exam: learn each unit once (heavier units get more days), revisit each one 1, 3 and 7 days
 * later (spaced), keep the last `finalDays` before the exam for full review, and skip a rest weekday if asked.
 */
export function examPlan(units: { id: string; weight?: number }[], from: string, exam: string, opts: { finalDays?: number; restWeekday?: number | null } = {}): PlanDay[] {
  const finalDays = opts.finalDays ?? 2
  const all: string[] = []
  for (let d = from; d < exam; d = addDays(d, 1)) if (opts.restWeekday == null || weekday(d) !== opts.restWeekday) all.push(d)
  if (!all.length || !units.length) return []
  const learnDays = all.slice(0, Math.max(1, all.length - finalDays))
  const plan = new Map(all.map(d => [d, { date: d, learn: [] as string[], review: [] as string[] }]))
  // distribute by weight
  const total = units.reduce((s, u) => s + (u.weight || 1), 0)
  let cursor = 0, acc = 0
  units.forEach(u => {
    acc += (u.weight || 1)
    const end = Math.min(learnDays.length - 1, Math.max(cursor, Math.ceil((acc / total) * learnDays.length) - 1))
    for (let i = cursor; i <= end; i++) plan.get(learnDays[i])!.learn.push(u.id)
    const learntOn = learnDays[end]
    for (const gap of [1, 3, 7]) { const r = addDays(learntOn, gap); if (plan.has(r) && r < all[all.length - finalDays] ) plan.get(r)!.review.push(u.id) }
    cursor = Math.min(learnDays.length - 1, end + 1)
  })
  for (const d of all.slice(-finalDays)) plan.get(d)!.review.push(...units.map(u => u.id))
  return [...plan.values()].filter(p => p.learn.length || p.review.length)
}

// ───────────── grades with coefficients (works for /20, /100, GPA-like) ─────────────
export interface GradeRow { value: number | null; max: number; coef: number }
/** Weighted average normalised to `scale` (default 20). Ignores rows without a value. */
export function weightedAverage(rows: GradeRow[], scale = 20) {
  const r = rows.filter(x => x.value !== null && x.max > 0 && x.coef > 0)
  const c = r.reduce((s, x) => s + x.coef, 0)
  return c ? Math.round((r.reduce((s, x) => s + (x.value! / x.max) * scale * x.coef, 0) / c) * 100) / 100 : null
}
/** Score needed (on `scale`) on the remaining coefficient to reach `target`. */
export function neededFor(rows: GradeRow[], remainingCoef: number, target: number, scale = 20) {
  const r = rows.filter(x => x.value !== null && x.max > 0 && x.coef > 0)
  const c = r.reduce((s, x) => s + x.coef, 0)
  const have = r.reduce((s, x) => s + (x.value! / x.max) * scale * x.coef, 0)
  if (remainingCoef <= 0) return null
  return Math.round(((target * (c + remainingCoef) - have) / remainingCoef) * 100) / 100
}

// ───────────── focus ─────────────
/** Golden hours: average focus quality per starting hour (needs ≥2 sessions in that hour). */
export function goldenHours(sessions: Row[]) {
  const by: Record<number, { q: number; n: number; min: number }> = {}
  for (const s of sessions) {
    if (s.deleted_at || !s.start_time) continue
    const h = Math.floor(toMin(s.start_time)! / 60)
    const b = (by[h] ||= { q: 0, n: 0, min: 0 }); b.q += Number(s.quality || 3); b.n++; b.min += Number(s.minutes || 0)
  }
  return Object.entries(by).filter(([, b]) => b.n >= 2).map(([h, b]) => ({ hour: Number(h), avg: Math.round((b.q / b.n) * 10) / 10, sessions: b.n, minutes: b.min }))
    .sort((a, b) => b.avg - a.avg || b.minutes - a.minutes)
}
/** Minutes until the next prayer from `nowMin` (null if none left today). */
export function minutesToNextPrayer(nowMin: number, t: PrayerTimes | null) {
  if (!t) return null
  const list = [t.fajr, t.dhuhr, t.asr, t.maghrib, t.isha].map(x => toMin(x)!).filter(m => m > nowMin)
  return list.length ? list[0] - nowMin : null
}
/** Suggest a session length that ends before the adhan (≥ 10 min), else the planned length. */
export function fitSession(planned: number, toPrayer: number | null) {
  if (toPrayer === null || toPrayer - 3 >= planned) return { minutes: planned, cut: false }
  return { minutes: Math.max(10, toPrayer - 3), cut: true }
}
/** Minutes and earnings per project since `from`. */
export function timeByProject(sessions: Row[], projects: Row[], from: string) {
  const out = new Map<string, { minutes: number; earnings: number }>()
  for (const s of sessions) {
    if (s.deleted_at || (s.current_date_ || '') < from) continue
    const k = s.parent_id || 'none'; const p = projects.find(x => x.id === k)
    const b = out.get(k) || { minutes: 0, earnings: 0 }; b.minutes += Number(s.minutes || 0)
    b.earnings = p?.rate ? Math.round((b.minutes / 60) * Number(p.rate) * 100) / 100 : 0
    out.set(k, b)
  }
  return out
}
/** Days of study in a row (any session or card review), ending today or yesterday. */
export function studyStreak(days: Set<string>, today: string) { let n = 0, d = days.has(today) ? today : addDays(today, -1); while (days.has(d)) { n++; d = addDays(d, -1) } return n }

// ───────────── goals (OKR) ─────────────
export const krProgress = (kr: Row) => { const s = Number(kr.start || 0), t = Number(kr.target || 0), c = Number(kr.current ?? s); return t === s ? (c >= t ? 1 : 0) : Math.max(0, Math.min(1, (c - s) / (t - s))) }
export const daysLeft = (d: string | undefined, today: string) => (d ? diffDays(today, d) : null)

// ───────────── linked notes ─────────────
/** [[Title]] links inside a note body. */
export const noteLinks = (body: string) => [...String(body || '').matchAll(/\[\[([^\]]{1,80})\]\]/g)].map(m => m[1].trim())
export const backlinks = (title: string, notes: Row[]) => notes.filter(n => !n.deleted_at && noteLinks(n.body).some(l => l.toLowerCase() === String(title).toLowerCase()))

// ───────────── project health (never let a deadline surprise you) ─────────────
export type Health = 'done' | 'on_track' | 'at_risk' | 'late' | 'no_plan' | 'idle'
/**
 * on_track / at_risk by comparing real progress (done tasks) with time elapsed between start and deadline;
 * late if the deadline passed; no_plan if it has a deadline but no tasks; idle if active with no activity for 14 days.
 */
export function projectHealth(p: Row, tasks: Row[], today: string, lastActivity?: string | null): { h: Health; progress: number; expected: number | null } {
  const live = tasks.filter(t => !t.deleted_at && t.status !== 'cancelled')
  const done = live.filter(t => t.status === 'done').length
  const progress = live.length ? done / live.length : 0
  if (p.status === 'done') return { h: 'done', progress: 1, expected: null }
  if (p.deadline && today > p.deadline) return { h: 'late', progress, expected: 1 }
  if (p.deadline && !live.length) return { h: 'no_plan', progress, expected: null }
  let expected: number | null = null
  if (p.deadline) {
    const start = p.start || String(p.created_at || today).slice(0, 10)
    const total = Math.max(1, diffDays(start, p.deadline)), gone = Math.max(0, diffDays(start, today))
    expected = Math.min(1, gone / total)
    if (progress + 0.15 < expected) return { h: 'at_risk', progress, expected }
  }
  const begun = p.start || String(p.created_at || '').slice(0, 10) || today
  if (p.status === 'active' && lastActivity && diffDays(lastActivity, today) > 14 && diffDays(begun, today) > 14) return { h: 'idle', progress, expected }
  return { h: 'on_track', progress, expected }
}
