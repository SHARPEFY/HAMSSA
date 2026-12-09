// «محفوظي»: the mushaf map of what is memorized (for her and each child), by juz / hizb / thumn / surah / page.
// Each riwaya keeps its own pages and divisions; the map stores page numbers of that riwaya.
import type { Mushaf } from './quran'

export const JUZ_NAMES = ['الم', 'سيقول', 'تلك الرسل', 'لن تنالوا', 'والمحصنات', 'لا يحب الله', 'وإذا سمعوا', 'ولو أننا', 'قال الملأ', 'واعلموا',
  'يعتذرون', 'وما من دابة', 'وما أبرئ', 'ربما', 'سبحان', 'قال ألم', 'اقترب', 'قد أفلح', 'وقال الذين', 'أمّن خلق',
  'اتل ما أوحي', 'ومن يقنت', 'وما لي', 'فمن أظلم', 'إليه يرد', 'حم', 'قال فما خطبكم', 'قد سمع', 'تبارك', 'عمّ'] as const

export type PageState = 'solid' | 'weak' | 'learning'
export interface MemoPage { s: PageState; since?: string | null; src?: 'prior' | 'plan' | 'manual' }
export type MemoMap = Record<string, MemoPage>          // page number (as string) → state

export type DivKind = 'juz' | 'hizb' | 'thumn' | 'surah' | 'page'
/** Pages covered by a division (inclusive). Thumn exists in the Warsh data; for Hafs we use rubʿ (quarter). */
export function pagesOf(m: Mushaf, kind: DivKind, n: number, to?: number): number[] {
  const set = new Set<number>()
  const last = to ?? n
  for (let i = 0; i < m.ayahCount; i++) {
    const v = kind === 'juz' ? m.juzOfAyah[i] : kind === 'hizb' ? m.hizbOfAyah[i] : kind === 'thumn' ? thumnOf(m, i) : kind === 'surah' ? m.surahOfAyah[i] : m.pageOfAyah[i]
    if (v >= Math.min(n, last) && v <= Math.max(n, last)) set.add(m.pageOfAyah[i])
  }
  return [...set].sort((a, b) => a - b)
}
/** Thumn (1/8 hizb) index of an ayah when the riwaya provides it; otherwise the quarter. */
export function thumnOf(m: Mushaf, i: number): number {
  const ts = (m.d as any).thumn_starts as number[] | undefined
  if (!ts) return m.quarterOfAyah[i]
  const pos = m.d.ayah_starts[i]; let lo = 0, hi = ts.length - 1
  while (lo < hi) { const mid = (lo + hi + 1) >> 1; if (ts[mid] <= pos) lo = mid; else hi = mid - 1 }
  return lo + 1
}
export const thumnCount = (m: Mushaf) => ((m.d as any).thumn_starts as number[] | undefined)?.length ?? (m.d.rubu_al_hizb_starts?.length ?? 240)

/** Mark pages with a state (or clear them with null). Existing «since» dates are kept unless a new one is given. */
export function markPages(map: MemoMap, pages: number[], s: PageState | null, since?: string | null, src: MemoPage['src'] = 'manual'): MemoMap {
  const out = { ...map }
  for (const p of pages) { if (s === null) delete out[p]; else out[p] = { s, since: since ?? out[p]?.since ?? null, src: out[p]?.src === 'prior' && src === 'manual' ? 'prior' : src } }
  return out
}
/** Share of a division's pages in each state. */
export function coverage(map: MemoMap, pages: number[]) {
  const c = { solid: 0, weak: 0, learning: 0, none: 0, total: pages.length }
  for (const p of pages) { const s = map[p]?.s; if (s) c[s]++; else c.none++ }
  return { ...c, memorized: c.solid + c.weak, pct: pages.length ? Math.round(((c.solid + c.weak) / pages.length) * 100) : 0 }
}
/** The overall state of a division, for its colour on the map. */
export function divState(map: MemoMap, pages: number[]): PageState | 'none' | 'partial' {
  const c = coverage(map, pages)
  if (!c.total || c.none === c.total) return 'none'
  if (c.solid === c.total) return 'solid'
  if (c.solid + c.weak === c.total) return 'weak'
  if (c.learning + c.solid + c.weak === c.total && c.learning) return 'learning'
  return 'partial'
}
/** Cumulative memorized pages over time (for the progress chart). Pages without a date count from the start. */
export function growth(map: MemoMap): { date: string; pages: number }[] {
  const dated = Object.values(map).filter(v => v.s !== 'learning')
  const undated = dated.filter(v => !v.since).length
  const byDay = new Map<string, number>()
  for (const v of dated) if (v.since) byDay.set(v.since, (byDay.get(v.since) || 0) + 1)
  let acc = undated
  return [...byDay.entries()].sort(([a], [b]) => a.localeCompare(b)).map(([date, n]) => ({ date, pages: (acc += n) }))
}
