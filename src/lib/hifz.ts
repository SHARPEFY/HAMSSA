// Hifz review engine (for her, and for each child): new memorization comes from the plan pointer;
// review is two layers by page — near (memorized in the last 7 days, every day) and far (spaced by how well she knows each page).
import { addDays, diffDays } from './dates'
import { review, type Grade } from './learn'

export interface PageState { ease?: number; interval?: number; reps?: number; lapses?: number; due?: string; last?: string }
export interface HifzDay { near: number[]; far: number[]; weak: number[] }

/** Pages memorized, each with the day it was first memorized. `pageOf(i)` = page of the i-th ayah of the plan sequence. */
export function memorizedPages(progress: { from_index: number; to_index: number; log_date: string; deleted_at?: string | null }[], pageOf: (i: number) => number, prior: number[] = []) {
  const first = new Map<number, string>()
  for (const p of prior) first.set(p, '0000-00-00')
  for (const r of [...progress].filter(r => !r.deleted_at).sort((a, b) => a.log_date.localeCompare(b.log_date)))
    for (let i = r.from_index; i < r.to_index; i++) { const pg = pageOf(i); if (!first.has(pg)) first.set(pg, r.log_date) }
  return first
}

/** Today's review: all pages from the last 7 days (near) + due pages (far), weakest first, capped per day; never piles up. */
export function hifzDay(mem: Map<number, string>, state: Record<string, PageState>, today: string, farPerDay = 5, nearDays = 7): HifzDay {
  const near: number[] = [], candidates: { p: number; score: number }[] = []
  for (const [p, d] of mem) {
    if (d !== '0000-00-00' && diffDays(d, today) < nearDays && d < today) { near.push(p); continue }
    if (d === today) continue
    const s = state[p] || {}
    const due = s.due || (d === '0000-00-00' ? today : addDays(d, nearDays))
    if (due <= today) candidates.push({ p, score: (s.lapses || 0) * 10 + diffDays(due, today) + (2.5 - (s.ease ?? 2.5)) * 20 })
  }
  candidates.sort((a, b) => b.score - a.score || a.p - b.p)
  const far = candidates.slice(0, farPerDay).map(c => c.p).sort((a, b) => a - b)
  const weak = Object.entries(state).filter(([, s]) => (s.lapses || 0) >= 2 || (s.ease ?? 2.5) < 1.8).map(([p]) => Number(p)).filter(p => mem.has(p))
  return { near: near.sort((a, b) => a - b), far, weak }
}

/** After reciting a page: أتقنت → good, أخطأت قليلاً → hard, نسيت → again. */
export const GRADES: Record<'solid' | 'slips' | 'forgot', Grade> = { solid: 'good', slips: 'hard', forgot: 'again' }
export function gradePage(s: PageState | undefined, g: keyof typeof GRADES, today: string): PageState {
  return { ...review(s || {}, GRADES[g], today), last: today }
}

/** Page states rebuilt from the review log, in date order — so a review can be edited, added late or deleted. */
export function rebuildReview(rows: { review_page?: number | null; grade?: string | null; log_date: string; deleted_at?: string | null }[], base: Record<string, PageState> = {}) {
  const out: Record<string, PageState> = { ...base }
  for (const r of [...rows].filter(r => r.review_page && r.grade && !r.deleted_at).sort((a, b) => a.log_date.localeCompare(b.log_date)))
    out[r.review_page!] = gradePage(out[r.review_page!], r.grade as keyof typeof GRADES, r.log_date)
  return out
}
