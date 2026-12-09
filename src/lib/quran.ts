// Quran model built from the KFGQPC-derived quran-text dataset (one file per riwaya).
// Each riwaya keeps ITS OWN numbering, pages, juz, hizb and quarter divisions. Nothing is shared by index.
import { addDays, diffDays, weekday } from './dates'

export type Riwaya = 'hafs' | 'warsh'
export interface SurahMeta { number: number; name_ar: string; name_en: string; ayah_count: number; first_ayah: number; revelation: string; has_basmalah: boolean }
export interface MushafData {
  mushaf: { key: string; name_ar: string }
  words: string[]
  ayah_starts: number[]; surah_starts: number[]; page_starts: number[]; juz_starts: number[]; hizb_starts: number[]
  rubu_al_hizb_starts?: number[]; thumn_starts?: number[]
  surahs: SurahMeta[]
  marks?: [number, number][]; mark_types?: { kind: string; side: string; sign: string }[]
}

export class Mushaf {
  readonly riwaya: Riwaya
  readonly ayahCount: number
  readonly pageCount: number
  readonly surahOfAyah: Int16Array
  readonly pageOfAyah: Int16Array
  readonly juzOfAyah: Int8Array
  readonly hizbOfAyah: Int8Array
  readonly quarterOfAyah: Int16Array   // rubʿ al-hizb (Hafs: 240). Warsh's mushaf uses 8 thumns/hizb → quarter = pair of thumns.
  readonly halfPageOfAyah: Int16Array
  constructor(public d: MushafData) {
    this.riwaya = d.mushaf.key as Riwaya
    const n = d.ayah_starts.length
    this.ayahCount = n
    this.pageCount = d.page_starts.length
    this.surahOfAyah = new Int16Array(n); this.pageOfAyah = new Int16Array(n); this.juzOfAyah = new Int8Array(n)
    this.hizbOfAyah = new Int8Array(n); this.quarterOfAyah = new Int16Array(n); this.halfPageOfAyah = new Int16Array(n)
    const quarters = d.rubu_al_hizb_starts ?? (d.thumn_starts ? d.thumn_starts.filter((_, i) => i % 2 === 0) : d.hizb_starts)
    const locate = (starts: number[], pos: number) => { let lo = 0, hi = starts.length - 1; while (lo < hi) { const mid = (lo + hi + 1) >> 1; if (starts[mid] <= pos) lo = mid; else hi = mid - 1 } return lo }
    for (const s of d.surahs) for (let k = 0; k < s.ayah_count; k++) this.surahOfAyah[s.first_ayah + k] = s.number
    for (let i = 0; i < n; i++) {
      const pos = d.ayah_starts[i]
      const p = locate(d.page_starts, pos)
      this.pageOfAyah[i] = p + 1
      this.juzOfAyah[i] = locate(d.juz_starts, pos) + 1
      this.hizbOfAyah[i] = locate(d.hizb_starts, pos) + 1
      this.quarterOfAyah[i] = locate(quarters, pos) + 1
      const pStart = d.page_starts[p], pEnd = d.page_starts[p + 1] ?? d.words.length
      this.halfPageOfAyah[i] = (p + 1) * 2 + (pos >= pStart + (pEnd - pStart) / 2 ? 1 : 0)
    }
  }
  surah(n: number) { return this.d.surahs[n - 1] }
  index(surah: number, ayah: number) { const s = this.surah(surah); if (!s || ayah < 1 || ayah > s.ayah_count) throw new RangeError(`${surah}:${ayah}`); return s.first_ayah + ayah - 1 }
  keyOf(i: number) { const s = this.surahOfAyah[i]; return { surah: s, ayah: i - this.surah(s).first_ayah + 1 } }
  words(i: number) { const a = this.d.ayah_starts[i], b = this.d.ayah_starts[i + 1] ?? this.d.words.length; return this.d.words.slice(a, b) }
  text(i: number) { return this.words(i).join(' ') }
  ayahsOnPage(p: number) { const out: number[] = []; for (let i = 0; i < this.ayahCount; i++) if (this.pageOfAyah[i] === p) out.push(i); return out }
  firstAyahOfPage(p: number) { for (let i = 0; i < this.ayahCount; i++) if (this.pageOfAyah[i] >= p) return i; return this.ayahCount - 1 }
  firstAyahOf(kind: 'juz' | 'hizb' | 'quarter', n: number) {
    const arr = kind === 'juz' ? this.juzOfAyah : kind === 'hizb' ? this.hizbOfAyah : this.quarterOfAyah
    for (let i = 0; i < this.ayahCount; i++) if (arr[i] >= n) return i
    return 0
  }
  /** Basmalah words printed before a surah (not counted as an ayah except Al-Fatiha in Hafs). */
  basmalahBefore(i: number): string | null {
    const s = this.surah(this.surahOfAyah[i])
    if (s.first_ayah !== i) return null
    const sStart = this.d.surah_starts[s.number - 1], aStart = this.d.ayah_starts[i]
    if (aStart > sStart) return this.d.words.slice(sStart, aStart).join(' ')
    // The dataset stores the basmalah once (Al-Fatiha); it is printed as a header above every other surah except At-Tawbah.
    if (s.number !== 1 && s.has_basmalah) return this.d.words.slice(0, 4).join(' ')
    return null
  }
}

const cache: Partial<Record<Riwaya, Promise<Mushaf>>> = {}
export function loadMushaf(r: Riwaya, base = (((import.meta as any).env?.BASE_URL as string) ?? '/') + 'quran/'): Promise<Mushaf> {
  return (cache[r] ??= fetch(`${base}${r}.json`).then(x => { if (!x.ok) throw new Error('quran data'); return x.json() }).then(d => new Mushaf(d)))
}

// ───────────── plans ─────────────
export type Track = 'wird' | 'hifz' | 'review' | 'tadabbur'
export type Direction = 'forward' | 'backward_surahs' | 'custom'
export type UnitType = 'ayah' | 'half_page' | 'page' | 'quarter' | 'hizb' | 'juz'
export interface Unit { type: UnitType; n: number }
export const UNIT_PRESETS: Record<string, Unit> = {
  ayah1: { type: 'ayah', n: 1 }, ayah5: { type: 'ayah', n: 5 }, half_page: { type: 'half_page', n: 1 },
  page1: { type: 'page', n: 1 }, page2: { type: 'page', n: 2 }, quarter: { type: 'quarter', n: 1 },
  hizb: { type: 'hizb', n: 1 }, juz: { type: 'juz', n: 1 },
}
export interface Segment { from_date: string; base_index: number; unit?: Unit; target_date?: string }
export interface PlanConfig {
  direction: Direction
  range?: { from: { surah: number; ayah: number }; to: { surah: number; ayah: number } } // custom or limits
  practice_days: number[]       // weekdays 0..6
  start_date: string
  segments: Segment[]           // pace history: changing pace appends a segment, never rewrites the past
}

/** Ordered ayah indices for a plan. Backward = surah order reversed, ayahs inside each surah stay in order. */
export function planSequence(m: Mushaf, cfg: Pick<PlanConfig, 'direction' | 'range'> & { skip_surahs?: number[] | null }): number[] {
  let from = 0, to = m.ayahCount - 1
  if (cfg.range) { from = m.index(cfg.range.from.surah, cfg.range.from.ayah); to = m.index(cfg.range.to.surah, cfg.range.to.ayah) }
  const lo = Math.min(from, to), hi = Math.max(from, to)
  const skip = new Set(cfg.skip_surahs || [])   // surahs already memorized before (or outside) the plan
  if (cfg.direction !== 'backward_surahs') { const out: number[] = []; for (let i = lo; i <= hi; i++) if (!skip.has(m.surahOfAyah[i])) out.push(i); return out }
  const bySurah = new Map<number, number[]>()
  for (let i = lo; i <= hi; i++) { const s = m.surahOfAyah[i]; if (skip.has(s)) continue; if (!bySurah.has(s)) bySurah.set(s, []); bySurah.get(s)!.push(i) }
  return [...bySurah.keys()].sort((a, b) => b - a).flatMap(s => bySurah.get(s)!)
}

function unitKey(m: Mushaf, t: UnitType, i: number) {
  switch (t) {
    case 'half_page': return m.halfPageOfAyah[i]
    case 'page': return m.pageOfAyah[i]
    case 'quarter': return m.quarterOfAyah[i]
    case 'hizb': return m.hizbOfAyah[i]
    case 'juz': return m.juzOfAyah[i]
    default: return i
  }
}

/** End (exclusive) of one chunk of `unit` starting at sequence position p. Works for every unit in every direction. */
export function chunkEnd(m: Mushaf, seq: number[], p: number, unit: Unit): number {
  if (p >= seq.length) return seq.length
  if (unit.type === 'ayah') return Math.min(seq.length, p + Math.max(1, Math.round(unit.n)))
  let runs = 0, prev: number | null = null, q = p
  while (q < seq.length) {
    const k = unitKey(m, unit.type, seq[q])
    if (k !== prev) { runs++; if (runs > unit.n) break; prev = k }
    q++
  }
  return q
}

export function practiceDaysBetween(a: string, b: string, days: number[]) {
  // count practice days in [a, b] inclusive
  if (b < a) return 0
  let n = 0
  for (let d = a; d <= b; d = addDays(d, 1)) if (days.includes(weekday(d))) n++
  return n
}

/** Expected sequence position at END of `date` according to the pace segments. */
export function expectedEnd(m: Mushaf, seq: number[], cfg: PlanConfig, date: string): number {
  const segs = [...cfg.segments].sort((a, b) => a.from_date.localeCompare(b.from_date))
  let active: Segment | null = null
  for (const s of segs) if (s.from_date <= date) active = s
  if (!active) return 0
  const days = practiceDaysBetween(active.from_date, date, cfg.practice_days)
  if (active.target_date) {
    const total = practiceDaysBetween(active.from_date, active.target_date, cfg.practice_days)
    if (total <= 0) return seq.length
    return Math.min(seq.length, active.base_index + Math.round(((seq.length - active.base_index) * Math.min(days, total)) / total))
  }
  let p = active.base_index
  for (let k = 0; k < days && p < seq.length; k++) p = chunkEnd(m, seq, p, active.unit!)
  return p
}

/** Highest confirmed position = contiguous completion from the start of the sequence. */
export function donePointer(progress: { from_index: number; to_index: number; deleted_at?: string | null }[]) {
  const segs = progress.filter(p => !p.deleted_at).map(p => [p.from_index, p.to_index] as const).sort((a, b) => a[0] - b[0])
  let ptr = 0
  for (const [a, b] of segs) { if (a <= ptr) ptr = Math.max(ptr, b) }
  return ptr
}

export interface TodayView { requiredFrom: number; requiredTo: number; doneToday: number; remaining: number; overdue: number; pointer: number; finished: boolean; isPracticeDay: boolean }
export function todayView(m: Mushaf, seq: number[], cfg: PlanConfig, progress: any[], today: string): TodayView {
  const pointer = donePointer(progress)
  const isPracticeDay = cfg.practice_days.includes(weekday(today))
  const endYesterday = expectedEnd(m, seq, cfg, addDays(today, -1))
  const endToday = expectedEnd(m, seq, cfg, today)
  const doneToday = progress.filter(p => !p.deleted_at && p.log_date === today).reduce((s, p) => s + (p.to_index - p.from_index), 0)
  const requiredFrom = Math.max(endYesterday, Math.min(pointer, endToday))
  return {
    requiredFrom: endYesterday, requiredTo: endToday, doneToday,
    remaining: Math.max(0, endToday - Math.max(pointer, requiredFrom)),
    overdue: Math.max(0, endYesterday - pointer),
    pointer, finished: pointer >= seq.length, isPracticeDay,
  }
}

/** Change pace without losing history: new segment starts today from the CURRENT done pointer. Returns preview too. */
export function changePace(m: Mushaf, seq: number[], cfg: PlanConfig, progress: any[], today: string, next: { unit?: Unit; target_date?: string }) {
  const base = donePointer(progress)
  const segments = [...cfg.segments.filter(s => s.from_date < today), { from_date: today, base_index: base, ...next }]
  const updated: PlanConfig = { ...cfg, segments }
  return { config: updated, preview: estimateFinish(m, seq, updated, today) }
}

export function estimateFinish(m: Mushaf, seq: number[], cfg: PlanConfig, from: string): string | null {
  let d = from
  for (let k = 0; k < 365 * 20; k++) { if (expectedEnd(m, seq, cfg, d) >= seq.length) return d; d = addDays(d, 1) }
  return null
}

export function describeRange(m: Mushaf, seq: number[], a: number, b: number) {
  if (b <= a) return null
  const s = m.keyOf(seq[a]), e = m.keyOf(seq[b - 1])
  return { from: s, to: e, ayahs: b - a, pageFrom: m.pageOfAyah[seq[a]], pageTo: m.pageOfAyah[seq[b - 1]] }
}
export { diffDays }
